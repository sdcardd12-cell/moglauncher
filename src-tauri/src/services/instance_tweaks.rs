//! Small per-instance config files the launcher writes on the player's
//! behalf. Right now that means selecting the active Iris shader pack so the
//! Cinematic Performance Lab stack looks right on its very first launch.

use anyhow::{bail, Context, Result};
use std::collections::BTreeMap;
use std::path::Path;

const IRIS_CONFIG: &str = "config/iris.properties";
const IRIS_COMMENT: &str = "MogLauncher: Iris shader configuration. Edited in-game from Video Settings > Shader Packs.";

/// Minimal `.properties` reader (the subset Iris writes: `key=value` lines,
/// `#` comments, blank lines). Unknown keys are preserved so we never clobber
/// settings another Iris version added.
fn parse_properties(raw: &str) -> BTreeMap<String, String> {
    let mut map = BTreeMap::new();
    for line in raw.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') || trimmed.starts_with('!') {
            continue;
        }
        let (key, value) = match trimmed.split_once('=') {
            Some((k, v)) => (k.trim(), v.trim()),
            None => match trimmed.split_once(':') {
                Some((k, v)) => (k.trim(), v.trim()),
                None => continue,
            },
        };
        if !key.is_empty() {
            map.insert(key.to_string(), value.to_string());
        }
    }
    map
}

fn serialize_properties(map: &BTreeMap<String, String>) -> String {
    let mut out = format!("#{}\n", IRIS_COMMENT);
    for (key, value) in map {
        out.push_str(key);
        out.push('=');
        out.push_str(value);
        out.push('\n');
    }
    out
}

/// Points Iris at `filename` inside the instance's `shaderpacks/` folder.
/// Passing `None` (or an empty name) turns custom shaders off. The pack file
/// itself is downloaded by the stack installer; this only flips the config.
pub fn set_iris_shader(profile_dir: &Path, filename: Option<&str>) -> Result<()> {
    let chosen = filename.map(str::trim).filter(|name| !name.is_empty());
    if let Some(name) = chosen {
        if name.contains('/') || name.contains('\\') || name.contains("..") {
            bail!("Invalid shader pack name: {name}");
        }
    }

    let path = profile_dir.join(IRIS_CONFIG);
    let mut props = std::fs::read_to_string(&path)
        .map(|raw| parse_properties(&raw))
        .unwrap_or_default();

    match chosen {
        Some(name) => {
            props.insert("shaderPack".into(), name.to_string());
            props.insert("enableShaders".into(), "true".into());
        }
        None => {
            props.insert("shaderPack".into(), String::new());
            props.insert("enableShaders".into(), "false".into());
        }
    }
    props.entry("allowUnknownShaders".into()).or_insert_with(|| "false".into());
    props.entry("enableDebugOptions".into()).or_insert_with(|| "false".into());
    props.entry("disableUpdateMessage".into()).or_insert_with(|| "false".into());
    props.entry("maxShadowRenderDistance".into()).or_insert_with(|| "32".into());
    props.entry("colorSpace".into()).or_insert_with(|| "SRGB".into());

    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .with_context(|| format!("Could not create {}", parent.display()))?;
    }
    std::fs::write(&path, serialize_properties(&props))
        .with_context(|| format!("Could not write {}", path.display()))?;
    Ok(())
}

const OPTIONS_FILE: &str = "options.txt";

/// `options.txt` lines that decide how the game looks and how hard it works
/// the GPU. Everything else in the file (keybinds, fov, language, resource
/// packs, ...) is left untouched.
fn graphics_values(preset: &str) -> Result<Vec<(&'static str, &'static str)>> {
    Ok(match preset {
        "potato" => vec![
            ("graphicsMode", "0"),
            ("renderDistance", "4"),
            ("simulationDistance", "5"),
            ("entityDistanceScaling", "0.5"),
            ("particles", "2"),
            ("ao", "false"),
            ("entityShadows", "false"),
            ("mipmapLevels", "2"),
            ("maxFps", "60"),
            ("enableVsync", "true"),
        ],
        "balanced" => vec![
            ("graphicsMode", "1"),
            ("renderDistance", "8"),
            ("simulationDistance", "8"),
            ("entityDistanceScaling", "1.0"),
            ("particles", "1"),
            ("ao", "true"),
            ("entityShadows", "true"),
            ("mipmapLevels", "4"),
            ("maxFps", "120"),
            ("enableVsync", "true"),
        ],
        "turbo" => vec![
            ("graphicsMode", "1"),
            ("renderDistance", "12"),
            ("simulationDistance", "10"),
            ("entityDistanceScaling", "1.0"),
            ("particles", "0"),
            ("ao", "true"),
            ("entityShadows", "true"),
            ("mipmapLevels", "4"),
            ("maxFps", "260"),
            ("enableVsync", "false"),
        ],
        "cinematic" => vec![
            ("graphicsMode", "1"),
            ("renderDistance", "16"),
            ("simulationDistance", "12"),
            ("entityDistanceScaling", "1.25"),
            ("particles", "0"),
            ("ao", "true"),
            ("entityShadows", "true"),
            ("mipmapLevels", "4"),
            ("maxFps", "120"),
            ("enableVsync", "true"),
        ],
        "ironbound" => vec![
            ("graphicsMode", "0"),
            ("renderDistance", "6"),
            ("simulationDistance", "6"),
            ("entityDistanceScaling", "0.5"),
            ("particles", "2"),
            ("ao", "false"),
            ("entityShadows", "false"),
            ("mipmapLevels", "0"),
            ("maxFps", "260"),
            ("enableVsync", "false"),
        ],
        other => bail!("Unknown performance preset: {other}"),
    })
}

/// Writes the in-game graphics settings for a Performance Lab preset into the
/// instance's `options.txt`, preserving every other option. Returns the keys
/// that were written.
pub fn apply_graphics_preset(profile_dir: &Path, preset: &str) -> Result<Vec<String>> {
    let values = graphics_values(preset)?;
    let path = profile_dir.join(OPTIONS_FILE);
    let existing = std::fs::read_to_string(&path).unwrap_or_default();

    // Keep the original line order for keys we replace, append new ones at
    // the end - exactly how Minecraft itself rewrites the file.
    let mut remaining: BTreeMap<&str, &str> = values.iter().copied().collect();
    let mut lines: Vec<String> = Vec::new();
    let mut seen: std::collections::HashSet<&str> = std::collections::HashSet::new();
    for line in existing.lines() {
        let key = line.split_once(':').map(|(k, _)| k).unwrap_or(line);
        if let Some(value) = remaining.remove(key) {
            seen.insert(key);
            lines.push(format!("{key}:{value}"));
        } else {
            lines.push(line.to_string());
        }
    }
    for (key, value) in &values {
        if !seen.contains(key) {
            lines.push(format!("{key}:{value}"));
        }
    }
    let mut out = lines.join("\n");
    if !out.ends_with('\n') {
        out.push('\n');
    }

    std::fs::create_dir_all(profile_dir)
        .with_context(|| format!("Could not create {}", profile_dir.display()))?;
    std::fs::write(&path, out).with_context(|| format!("Could not write {}", path.display()))?;
    Ok(values.into_iter().map(|(k, _)| k.to_string()).collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_profile(tag: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("mog-iris-test-{tag}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[test]
    fn writes_iris_config_and_preserves_extra_keys() {
        let dir = temp_profile("select");
        let cfg = dir.join(IRIS_CONFIG);
        std::fs::create_dir_all(cfg.parent().unwrap()).unwrap();
        std::fs::write(&cfg, "# hand edited\nenableShaders=false\nshaderPack=\ncustomKey=keep-me\n").unwrap();

        set_iris_shader(&dir, Some("ComplementaryReimagined_r5.10.1.zip")).unwrap();
        let text = std::fs::read_to_string(&cfg).unwrap();
        assert!(text.contains("shaderPack=ComplementaryReimagined_r5.10.1.zip"));
        assert!(text.contains("enableShaders=true"));
        assert!(text.contains("customKey=keep-me"));
        assert!(text.contains("maxShadowRenderDistance=32"));
        assert!(!text.contains("shaderPack=\n"));

        // Turning shaders off keeps the rest of the file intact.
        set_iris_shader(&dir, None).unwrap();
        let text = std::fs::read_to_string(&cfg).unwrap();
        assert!(text.contains("enableShaders=false"));
        assert!(text.contains("shaderPack=\n"));
        assert!(text.contains("customKey=keep-me"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn creates_the_config_from_scratch() {
        let dir = temp_profile("fresh");
        set_iris_shader(&dir, Some("BSL_v10.1.9.zip")).unwrap();
        let props = parse_properties(&std::fs::read_to_string(dir.join(IRIS_CONFIG)).unwrap());
        assert_eq!(props.get("shaderPack").map(String::as_str), Some("BSL_v10.1.9.zip"));
        assert_eq!(props.get("enableShaders").map(String::as_str), Some("true"));
        assert_eq!(props.get("colorSpace").map(String::as_str), Some("SRGB"));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn rejects_path_traversal() {
        let dir = temp_profile("traversal");
        assert!(set_iris_shader(&dir, Some("../evil.zip")).is_err());
        assert!(set_iris_shader(&dir, Some("nested/pack.zip")).is_err());
        assert!(!dir.join(IRIS_CONFIG).exists());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn graphics_preset_merges_into_existing_options() {
        let dir = temp_profile("graphics");
        std::fs::write(
            dir.join(OPTIONS_FILE),
            "version:3955\nfov:0.25\nrenderDistance:8\nkey_key.jump:key.keyboard.space\n",
        )
        .unwrap();

        apply_graphics_preset(&dir, "potato").unwrap();
        let text = std::fs::read_to_string(dir.join(OPTIONS_FILE)).unwrap();
        assert!(text.contains("fov:0.25\n"), "unrelated options stay: {text}");
        assert!(text.contains("key_key.jump:key.keyboard.space\n"));
        assert!(text.contains("renderDistance:4\n"));
        assert!(!text.contains("renderDistance:8"));
        assert!(text.contains("particles:2\n"));
        assert!(text.contains("graphicsMode:0\n"));
        // Original order is kept for lines that were already there.
        let fov_at = text.find("fov:0.25").unwrap();
        let rd_at = text.find("renderDistance:4").unwrap();
        assert!(fov_at < rd_at, "order preserved: {text}");

        // A second apply with another preset overwrites cleanly.
        apply_graphics_preset(&dir, "cinematic").unwrap();
        let text = std::fs::read_to_string(dir.join(OPTIONS_FILE)).unwrap();
        assert_eq!(text.matches("renderDistance:").count(), 1);
        assert!(text.contains("renderDistance:16\n"));
        assert!(text.contains("particles:0\n"));
        assert!(text.contains("fov:0.25\n"));
        assert!(apply_graphics_preset(&dir, "nope").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn graphics_preset_creates_options_from_scratch() {
        let dir = temp_profile("graphics-fresh");
        let keys = apply_graphics_preset(&dir, "balanced").unwrap();
        assert!(keys.contains(&"ao".to_string()));
        let raw = std::fs::read_to_string(dir.join(OPTIONS_FILE)).unwrap();
        let props = parse_properties(&raw);
        assert_eq!(props.get("renderDistance").map(String::as_str), Some("8"));
        assert_eq!(props.get("graphicsMode").map(String::as_str), Some("1"));
        let _ = std::fs::remove_dir_all(&dir);
    }
}
