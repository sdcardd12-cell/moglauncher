//! Build-time configuration for optional MogCraft services.
//!
//! Everything here is off by default. MogLauncher is local-first: with the
//! defaults below it sends no telemetry, shows no remote announcements and
//! reads no remote news feed. Forks and official builds can opt in by
//! editing these constants or setting the build-time environment variables.

use crate::types::SocialLinks;

// ---- Discord Rich Presence ------------------------------------------------
// Discord Rich Presence stays off until a MogCraft Discord application id
// is supplied at build time: `MOG_DISCORD_CLIENT_ID=... npm run tauri build`.
const DISCORD_CLIENT_ID: &str = match option_env!("MOG_DISCORD_CLIENT_ID") {
    Some(id) => id,
    None => "",
};
pub const DISCORD_LARGE_IMAGE_KEY: &str = "mog_logo";
pub const DISCORD_LARGE_IMAGE_TEXT: &str = "MogLauncher";

// ---- News feed ------------------------------------------------------------
/// Optional JSON feed for the home page: a list of
/// `{ "title": "...", "body": "...", "date": "2026-07-01", "url": "..." }`.
/// Empty by default, which hides the News section entirely.
pub const NEWS_FEED_URL: &str = "";

pub fn social_links() -> SocialLinks {
    SocialLinks {
        modrinth: String::new(),
        discord: String::new(),
        twitter: String::new(),
        youtube: String::new(),
        reddit: String::new(),
    }
}

// ---- Remote announcements / telemetry --------------------------------------
/// Optional self-hosted control endpoint. Deliberately disabled: this fork
/// ships with no third-party admin service and no usage telemetry.
pub const ADMIN_API_BASE: &str = "";

/// `ADMIN_API_BASE/<path>`, or `None` when no endpoint is configured.
pub fn admin_api_url(path: &str) -> Option<String> {
    if ADMIN_API_BASE.is_empty() || ADMIN_API_BASE.starts_with("PUT_YOUR") {
        return None;
    }
    Some(format!("{}/{path}", ADMIN_API_BASE.trim_end_matches('/')))
}

// ---- CurseForge -------------------------------------------------------------
/// CurseForge's official API needs a key from https://console.curseforge.com.
/// It is read at build time from the `CURSEFORGE_API_KEY` environment
/// variable and is never committed. Without one, Browse goes through the
/// public `api.curse.tools` mirror, which serves the same v1 API without a key.
const CURSEFORGE_API_KEY: Option<&str> = option_env!("CURSEFORGE_API_KEY");

const CURSEFORGE_OFFICIAL_API: &str = "https://api.curseforge.com/v1";
const CURSEFORGE_PROXY_API: &str = "https://api.curse.tools/v1";

/// Base URL of the CurseForge v1 API plus the key to send with it, if any.
pub fn curseforge_api() -> (&'static str, Option<&'static str>) {
    let key = CURSEFORGE_API_KEY.filter(|k| !k.trim().is_empty());
    match key {
        Some(key) => (CURSEFORGE_OFFICIAL_API, Some(key)),
        None => (CURSEFORGE_PROXY_API, None),
    }
}

/// Discord application id, or `None` when Rich Presence isn't configured.
pub fn discord_client_id() -> Option<&'static str> {
    let id = DISCORD_CLIENT_ID.trim();
    if id.is_empty() || id.starts_with("PUT_YOUR") {
        None
    } else {
        Some(DISCORD_CLIENT_ID)
    }
}
