//! Ironbound - MogCraft's first-party mining module.
//!
//! The gameplay lives in a Fabric mod (`mods/ironbound` in the repo, built to
//! `src-tauri/resources/ironbound/ironbound-<version>.jar`). This service is
//! the launcher side: it ships the jar into an instance's `mods/` folder and
//! keeps the per-instance `config/ironbound.json` in sync with the Mining
//! page. The mod reads that same JSON file when a world starts, so changing a
//! slider here changes the rules in game.

use crate::types::{LoaderType, Profile};
use anyhow::{anyhow, bail, Result};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

/// Keep in sync with `IRONBOUND_VERSION` in `src/lib/ironbound.ts` and
/// `mod_version` in `mods/ironbound/gradle.properties`.
pub const IRONBOUND_VERSION: &str = "0.1.0";
/// The Minecraft version Ironbound 0.1.x is built for.
pub const IRONBOUND_MC_VERSION: &str = "1.21.1";

/// Jar name inside `resources/ironbound/`, produced by the mod's Gradle build.
pub const IRONBOUND_JAR: &str = "ironbound-0.1.0.jar";

const CONFIG_DIR: &str = "config";
const CONFIG_FILE: &str = "ironbound.json";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct IronboundConfig {
    pub vein_mining: bool,
    pub max_vein_size: i64,
    pub durability_per_block: i64,
    pub deepslate_bonus_durability: i64,
    pub extra_iron_chance: i64,
    pub magnet_radius: i64,
    pub sneak_disables: bool,
}

impl Default for IronboundConfig {
    fn default() -> Self {
        Self {
            vein_mining: true,
            max_vein_size: 24,
            durability_per_block: 1,
            deepslate_bonus_durability: 1,
            extra_iron_chance: 15,
            magnet_radius: 4,
            sneak_disables: true,
        }
    }
}

impl IronboundConfig {
    /// Clamps every field to the range the Mining page exposes, so a hand
    /// edited file (or a stale UI) can never make the mod do something wild.
    pub fn clamped(self) -> Self {
        Self {
            vein_mining: self.vein_mining,
            max_vein_size: self.max_vein_size.clamp(2, 64),
            durability_per_block: self.durability_per_block.clamp(0, 4),
            deepslate_bonus_durability: self.deepslate_bonus_durability.clamp(0, 4),
            extra_iron_chance: self.extra_iron_chance.clamp(0, 100),
            magnet_radius: self.magnet_radius.clamp(0, 8),
            sneak_disables: self.sneak_disables,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IronboundStatus {
    pub profile_id: String,
    pub installed: bool,
    pub version: Option<String>,
    pub supported: bool,
    pub note: String,
    pub config: IronboundConfig,
}

fn profile_dir(game_directory: &Path, profile_id: &str) -> PathBuf {
    crate::services::profiles::profile_directory(game_directory, profile_id)
}

fn config_path(game_directory: &Path, profile_id: &str) -> PathBuf {
    profile_dir(game_directory, profile_id).join(CONFIG_DIR).join(CONFIG_FILE)
}

fn support(profile: &Profile) -> (bool, String) {
    if profile.loader == LoaderType::Fabric && profile.version == IRONBOUND_MC_VERSION {
        return (true, String::new());
    }
    (
        false,
        format!(
            "Ironbound {} is built for Fabric on Minecraft {}. This instance is {} {} - create or pick a Fabric {} instance to use it.",
            IRONBOUND_VERSION,
            IRONBOUND_MC_VERSION,
            profile.loader.label(),
            profile.version,
            IRONBOUND_MC_VERSION
        ),
    )
}

/// Version parsed out of an `ironbound-<version>.jar` filename.
fn jar_version(filename: &str) -> Option<String> {
    let stem = filename.strip_suffix(".jar")?;
    let rest = stem.strip_prefix("ironbound-")?;
    if rest.is_empty() {
        None
    } else {
        Some(rest.to_string())
    }
}

/// Every Ironbound jar in the instance's mods folder (enabled or disabled),
/// as `(path, version)`.
fn installed_jars(mods_dir: &Path) -> Vec<(PathBuf, String)> {
    let Ok(entries) = std::fs::read_dir(mods_dir) else { return Vec::new() };
    let mut found: Vec<(PathBuf, String)> = entries
        .filter_map(|e| e.ok())
        .filter(|e| e.file_type().map(|t| t.is_file()).unwrap_or(false))
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            let enabled_name = name.strip_suffix(".disabled").unwrap_or(&name);
            let version = jar_version(enabled_name)?;
            Some((e.path(), version))
        })
        .collect();
    found.sort_by(|a, b| a.0.cmp(&b.0));
    found
}

pub fn read_config(game_directory: &Path, profile_id: &str) -> IronboundConfig {
    let raw = match std::fs::read_to_string(config_path(game_directory, profile_id)) {
        Ok(raw) => raw,
        Err(_) => return IronboundConfig::default(),
    };
    serde_json::from_str::<IronboundConfig>(&raw)
        .map(IronboundConfig::clamped)
        .unwrap_or_default()
}

pub fn write_config(game_directory: &Path, profile_id: &str, config: IronboundConfig) -> Result<IronboundConfig> {
    let clamped = config.clamped();
    let path = config_path(game_directory, profile_id);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let mut json = serde_json::to_string_pretty(&clamped)?;
    json.push('\n');
    std::fs::write(&path, json)?;
    Ok(clamped)
}

pub fn status(game_directory: &Path, profile: &Profile) -> IronboundStatus {
    let (supported, note) = support(profile);
    let mods_dir = profile_dir(game_directory, &profile.id).join("mods");
    let jars = installed_jars(&mods_dir);
    let enabled = jars
        .iter()
        .find(|(path, _)| !path.to_string_lossy().ends_with(".disabled"))
        .or_else(|| jars.first());
    IronboundStatus {
        profile_id: profile.id.clone(),
        installed: enabled.is_some(),
        version: enabled.map(|(_, v)| v.clone()),
        supported,
        note,
        config: read_config(game_directory, &profile.id),
    }
}

/// Where the jar shipped with the launcher can live. Release bundles and dev
/// runs put it in different spots, so check each in turn.
fn bundled_jar(resource_dir: Option<&Path>) -> Option<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Some(dir) = resource_dir {
        candidates.push(dir.join("resources").join("ironbound").join(IRONBOUND_JAR));
        candidates.push(dir.join("ironbound").join(IRONBOUND_JAR));
        candidates.push(dir.join("_up_").join("resources").join("ironbound").join(IRONBOUND_JAR));
    }
    candidates.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("resources").join("ironbound").join(IRONBOUND_JAR));
    candidates.into_iter().find(|p| p.is_file())
}

pub fn install(
    game_directory: &Path,
    profile: &Profile,
    resource_dir: Option<&Path>,
) -> Result<IronboundStatus> {
    let (supported, note) = support(profile);
    if !supported {
        bail!(note);
    }
    let source = bundled_jar(resource_dir).ok_or_else(|| {
        anyhow!(
            "This MogLauncher build doesn't include the Ironbound jar (expected resources/ironbound/{}).",
            IRONBOUND_JAR
        )
    })?;

    let dir = profile_dir(game_directory, &profile.id);
    let mods_dir = dir.join("mods");
    std::fs::create_dir_all(&mods_dir)?;

    // Replace any older Ironbound build so two copies never fight in Fabric.
    for (path, _) in installed_jars(&mods_dir) {
        std::fs::remove_file(path)?;
    }
    std::fs::copy(&source, mods_dir.join(IRONBOUND_JAR))?;

    // Make sure the mod has a config file to read on first start, without
    // overwriting tuning the player already saved from the Mining page.
    let cfg_path = config_path(game_directory, &profile.id);
    if !cfg_path.exists() {
        write_config(game_directory, &profile.id, IronboundConfig::default())?;
    }

    Ok(status(game_directory, profile))
}

pub fn uninstall(game_directory: &Path, profile: &Profile) -> Result<IronboundStatus> {
    let mods_dir = profile_dir(game_directory, &profile.id).join("mods");
    for (path, _) in installed_jars(&mods_dir) {
        std::fs::remove_file(path)?;
    }
    Ok(status(game_directory, profile))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn profile(loader: LoaderType, version: &str) -> Profile {
        Profile {
            id: format!("{}-{}", loader.as_str(), version),
            name: format!("{} {}", loader.label(), version),
            loader,
            version: version.to_string(),
            created_at: 0,
            last_played_at: None,
            ram_min_mb: None,
            ram_max_mb: None,
            jvm_args: None,
            installed: false,
            playtime_ms: 0,
            java_path: None,
        }
    }

    #[test]
    fn clamps_out_of_range_values() {
        let wild = IronboundConfig {
            max_vein_size: 999,
            durability_per_block: -4,
            deepslate_bonus_durability: 12,
            extra_iron_chance: 250,
            magnet_radius: 30,
            ..IronboundConfig::default()
        }
        .clamped();
        assert_eq!(wild.max_vein_size, 64);
        assert_eq!(wild.durability_per_block, 0);
        assert_eq!(wild.deepslate_bonus_durability, 4);
        assert_eq!(wild.extra_iron_chance, 100);
        assert_eq!(wild.magnet_radius, 8);
    }

    #[test]
    fn only_fabric_1_21_1_is_supported() {
        let ok = profile(LoaderType::Fabric, "1.21.1");
        assert!(support(&ok).0);
        let wrong_version = profile(LoaderType::Fabric, "1.20.1");
        assert!(!support(&wrong_version).0);
        assert!(support(&wrong_version).1.contains("Fabric 1.21.1"));
        let forge = profile(LoaderType::Forge, "1.21.1");
        assert!(!support(&forge).0);
    }

    #[test]
    fn parses_jar_versions() {
        assert_eq!(jar_version("ironbound-0.1.0.jar").as_deref(), Some("0.1.0"));
        assert_eq!(jar_version("ironbound-0.2.0.jar"), Some("0.2.0".into()));
        assert_eq!(jar_version("ironbound-.jar"), None);
        assert_eq!(jar_version("sodium-0.6.jar"), None);
    }

    #[test]
    fn config_round_trips_on_disk() {
        let dir = std::env::temp_dir().join(format!("mog-mining-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        assert_eq!(read_config(&dir, "fabric-1.21.1"), IronboundConfig::default());
        let custom = IronboundConfig { max_vein_size: 40, extra_iron_chance: 30, ..IronboundConfig::default() };
        let saved = write_config(&dir, "fabric-1.21.1", custom.clone()).unwrap();
        assert_eq!(saved, custom);
        let on_disk = read_config(&dir, "fabric-1.21.1");
        assert_eq!(on_disk, custom);
        let text = std::fs::read_to_string(config_path(&dir, "fabric-1.21.1")).unwrap();
        assert!(text.contains("\"maxVeinSize\": 40"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
