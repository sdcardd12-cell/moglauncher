//! Optional news feed and social links (see `config.rs`). Both return empty
//! data unless a self-hosted feed is configured at build time.

use super::config::{self, NEWS_FEED_URL};
use super::net;
use crate::types::{NewsItem, SocialLinks};

fn is_configured(url: &str) -> bool {
    !url.is_empty() && !url.starts_with("PUT_YOUR")
}

/// Reads the configured JSON feed. `override_url` is an optional per-user
/// feed URL; when both are empty this returns an empty list.
pub async fn get_news(override_url: Option<&str>) -> Vec<NewsItem> {
    let url = override_url
        .filter(|u| is_configured(u))
        .map(str::to_string)
        .unwrap_or_else(|| NEWS_FEED_URL.to_string());
    if !is_configured(&url) {
        return Vec::new();
    }
    let Ok(resp) = net::client().get(&url).send().await else { return Vec::new() };
    if !resp.status().is_success() {
        return Vec::new();
    }
    resp.json::<Vec<NewsItem>>().await.unwrap_or_default()
}

/// Compiled-in social links; every field is empty unless configured.
pub fn get_social_links() -> SocialLinks {
    config::social_links()
}
