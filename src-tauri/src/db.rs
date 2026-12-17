//! Port of `electron/db.ts`. Same idea: a single `kv_store` table holding
//! JSON blobs under a small set of well-known keys ("settings", "profiles").

use crate::types::{Account, MogSettings, AuthMode, LoaderType, Profile};
use anyhow::Result;
use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct Db(pub Mutex<Connection>);

fn default_settings(app_data_dir: &PathBuf) -> MogSettings {
    MogSettings {
        auth_mode: AuthMode::Offline,
        offline_username: "Player".into(),
        account: None,
        game_directory: app_data_dir.join("minecraft").to_string_lossy().to_string(),
        selected_version: None,
        selected_loader: LoaderType::Vanilla,
        java_path: String::new(),
        ram_min_mb: 1024,
        ram_max_mb: 2048,
        jvm_args: String::new(),
        show_snapshots: false,
        show_old_versions: false,
        window_width: 1280,
        window_height: 720,
        // No community server is bundled: players add their own.
        servers: Vec::new(),
        accounts: Vec::new(),
        news_feed_url: None,
        theme: "dark".into(),
        // Off by default: no local Discord IPC until the player opts in.
        discord_rpc_enabled: false,
        terms_accepted_version: None,
        terms_accepted_at: None,
        custom_resolution: false,
        fullscreen: false,
        launch_behavior: "keep".into(),
        reduce_motion: false,
        ui_scale: 100,
        accent_color: None,
    }
}

fn now_ms() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

pub fn init_database(app_data_dir: &PathBuf) -> Result<Connection> {
    std::fs::create_dir_all(app_data_dir)?;
    let conn = Connection::open(app_data_dir.join("mog.db"))?;
    conn.pragma_update(None, "journal_mode", "WAL")?;
    conn.execute(
        "CREATE TABLE IF NOT EXISTS kv_store (key TEXT PRIMARY KEY, value TEXT NOT NULL)",
        [],
    )?;
    Ok(conn)
}

fn read_key_raw(conn: &Connection, key: &str) -> Option<String> {
    conn.query_row("SELECT value FROM kv_store WHERE key = ?1", [key], |row| {
        row.get::<_, String>(0)
    })
    .ok()
}

fn write_key_raw(conn: &Connection, key: &str, value: &str) -> Result<()> {
    conn.execute(
        "INSERT INTO kv_store (key, value) VALUES (?1, ?2) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![key, value],
    )?;
    Ok(())
}

pub fn get_settings(conn: &Connection, app_data_dir: &PathBuf) -> MogSettings {
    let fallback = default_settings(app_data_dir);
    match read_key_raw(conn, "settings") {
        Some(raw) => {
            // Merge stored partial settings over the defaults, same as the
            // TS `{ ...DEFAULT_SETTINGS, ...stored }` spread.
            let stored: serde_json::Value = match serde_json::from_str(&raw) {
                Ok(v) => v,
                Err(_) => return fallback,
            };
            let mut merged = serde_json::to_value(&fallback).unwrap();
            if let (Some(merged_obj), Some(stored_obj)) = (merged.as_object_mut(), stored.as_object()) {
                for (k, v) in stored_obj {
                    if !v.is_null() {
                        merged_obj.insert(k.clone(), v.clone());
                    }
                }
            }
            let mut settings: MogSettings = match serde_json::from_value(merged) {
                Ok(s) => s,
                Err(_) => return fallback,
            };
            // Settings written before the account switcher existed have a
            // signed-in `account` but no `accounts` list. Seed the list from
            // it so the first launch after updating shows that account
            // already saved instead of an empty switcher.
            if settings.accounts.is_empty() {
                if let Some(active) = settings.account.clone() {
                    settings.accounts.push(active);
                }
            }
            // Offline UUIDs are derived from the name, and older versions
            // derived them without the bits servers use - recompute them so
            // saved accounts match what offline-mode servers expect.
            for account in settings.account.iter_mut().chain(settings.accounts.iter_mut()) {
                if matches!(account.auth_mode, AuthMode::Offline) {
                    account.uuid = crate::services::auth::offline_uuid(&account.name);
                }
            }
            settings
        }
        None => fallback,
    }
}

/// Saves `account` into the settings' account list (replacing any earlier
/// entry for the same player) and makes it the active one. This is the only
/// path that should ever write `settings.account`, so the active account and
/// the saved list can't drift apart.
pub fn save_account(conn: &Connection, app_data_dir: &PathBuf, mut account: Account) -> Result<MogSettings> {
    let mut settings = get_settings(conn, app_data_dir);
    account.last_used_at = Some(now_ms());

    match settings.accounts.iter_mut().find(|a| a.same_as(&account)) {
        Some(existing) => *existing = account.clone(),
        None => settings.accounts.push(account.clone()),
    }

    settings.auth_mode = account.auth_mode;
    if matches!(account.auth_mode, AuthMode::Offline) {
        // Keeps the offline sign-in form pre-filled with the last name used.
        settings.offline_username = account.name.clone();
    }
    settings.account = Some(account);
    save_settings(conn, &settings)?;
    Ok(settings)
}

/// Drops a saved account. If it was the active one, the next most recently
/// used account takes over; if it was the last one, the install is left
/// signed out and the app re-opens the sign-in screen.
pub fn remove_account(
    conn: &Connection,
    app_data_dir: &PathBuf,
    uuid: &str,
    auth_mode: AuthMode,
) -> Result<MogSettings> {
    let mut settings = get_settings(conn, app_data_dir);
    settings.accounts.retain(|a| !(a.uuid == uuid && a.auth_mode == auth_mode));

    let removed_active = settings
        .account
        .as_ref()
        .is_some_and(|a| a.uuid == uuid && a.auth_mode == auth_mode);
    if removed_active {
        settings.account = settings
            .accounts
            .iter()
            .max_by_key(|a| a.last_used_at.unwrap_or(0))
            .cloned();
        if let Some(next) = &settings.account {
            settings.auth_mode = next.auth_mode;
            if matches!(next.auth_mode, AuthMode::Offline) {
                settings.offline_username = next.name.clone();
            }
        }
    }

    save_settings(conn, &settings)?;
    Ok(settings)
}

/// Looks up a saved account without making it active - used by the refresh
/// path, which wants the stored refresh token before it touches anything.
pub fn find_account(settings: &MogSettings, uuid: &str, auth_mode: AuthMode) -> Option<Account> {
    settings
        .accounts
        .iter()
        .find(|a| a.uuid == uuid && a.auth_mode == auth_mode)
        .cloned()
}

pub fn save_settings(conn: &Connection, settings: &MogSettings) -> Result<()> {
    write_key_raw(conn, "settings", &serde_json::to_string(settings)?)
}

pub fn update_settings(
    conn: &Connection,
    app_data_dir: &PathBuf,
    partial: serde_json::Value,
) -> Result<MogSettings> {
    let current = get_settings(conn, app_data_dir);
    let mut merged = serde_json::to_value(&current)?;
    if let (Some(merged_obj), Some(partial_obj)) = (merged.as_object_mut(), partial.as_object()) {
        for (k, v) in partial_obj {
            merged_obj.insert(k.clone(), v.clone());
        }
    }
    let settings: MogSettings = serde_json::from_value(merged)?;
    save_settings(conn, &settings)?;
    Ok(settings)
}

pub fn get_profiles(conn: &Connection) -> Vec<Profile> {
    match read_key_raw(conn, "profiles") {
        Some(raw) => serde_json::from_str(&raw).unwrap_or_default(),
        None => Vec::new(),
    }
}

pub fn save_profiles(conn: &Connection, profiles: &[Profile]) -> Result<()> {
    write_key_raw(conn, "profiles", &serde_json::to_string(profiles)?)
}
