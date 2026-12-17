//! Remote configuration hook for optional self-hosted deployments.
//!
//! MogLauncher ships local-first: this module performs no network requests
//! and collects no telemetry. A fork that sets `config::ADMIN_API_BASE` can
//! opt into announcement and maintenance notices from its own endpoint.

use super::config::admin_api_url;
use super::net;
use crate::types::RemoteConfig;
use std::sync::Mutex;
use std::time::{Duration, Instant};

/// Matches the endpoint's own CDN cache, so polling faster gains nothing.
const CACHE_TTL: Duration = Duration::from_secs(60);

static CACHE: Mutex<Option<(Instant, RemoteConfig)>> = Mutex::new(None);

/// The current remote config. Cached for a minute; when the endpoint can't
/// be reached the last good copy is served, or the default (nothing shown,
/// no maintenance) when none is configured.
pub async fn get_config() -> RemoteConfig {
    let Some(url) = admin_api_url("config") else { return RemoteConfig::default() };

    let cached = CACHE.lock().unwrap().clone();
    if let Some((fetched_at, config)) = &cached {
        if fetched_at.elapsed() < CACHE_TTL {
            return config.clone();
        }
    }

    let fetched = async { net::client().get(&url).send().await?.error_for_status()?.json::<RemoteConfig>().await }.await;
    match fetched {
        Ok(config) => {
            *CACHE.lock().unwrap() = Some((Instant::now(), config.clone()));
            config
        }
        Err(_) => cached.map(|(_, config)| config).unwrap_or_default(),
    }
}
