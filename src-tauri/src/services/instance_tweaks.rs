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
}
