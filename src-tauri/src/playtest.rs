//! Headless playtest harness: drives the real install + launch pipeline
//! (`services::launcher::install_and_launch`) without opening the Tauri window.
//!
//! Used to verify that MogLauncher can genuinely install Java, Minecraft,
//! Fabric and mods, then start the game and print its log - see
//! `docs/HANDOFF.md` for the commands. Not shipped in any menu; it only runs
//! when the binary is invoked as `moglauncher --playtest ...`.

use crate::db::{self, Db};
use crate::services::launcher::{self, LaunchCallbacks, RunningGame};
use crate::types::{LoaderType, ProgressPayload};
use anyhow::{anyhow, Context, Result};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

struct Options {
    dir: PathBuf,
    version: String,
    loader: LoaderType,
    user: String,
    ram_mb: i64,
    seconds: u64,
    /// Selects this Iris shader pack in the profile before launching.
    shader: Option<String>,
    /// Applies this Performance Lab graphics preset to the profile's options.txt.
    graphics: Option<String>,
    /// `singleplayer:<level>` or `multiplayer:<host[:port]>` quick play.
    quick_play: Option<String>,
    /// Overrides the launcher JVM args (what Performance Lab presets write).
    jvm_args: Option<String>,
}

fn usage() -> &'static str {
    "Usage: moglauncher --playtest --dir <app-data-dir> [--version 1.21.1] [--loader fabric|vanilla|forge] [--user MogTester] [--ram 2048] [--seconds 40] [--shader <pack.zip>] [--graphics potato|balanced|turbo|cinematic] [--quick-play singleplayer:<level>|multiplayer:<host>] [--jvm-args \"<flags>\"]"
}

fn parse_args(args: &[String]) -> Result<Options> {
    let mut opts = Options {
        dir: PathBuf::new(),
        version: "1.21.1".into(),
        loader: LoaderType::Fabric,
        user: "MogTester".into(),
        ram_mb: 2048,
        seconds: 40,
        shader: None,
        graphics: None,
        quick_play: None,
        jvm_args: None,
    };
    let mut i = 0;
    while i < args.len() {
        let key = args[i].as_str();
        let mut value = || -> Result<String> {
            i += 1;
            args.get(i).cloned().ok_or_else(|| anyhow!("Missing value for {key}.\n{}", usage()))
        };
        match key {
            "--dir" => opts.dir = PathBuf::from(value()?),
            "--version" => opts.version = value()?,
            "--loader" => {
                opts.loader = match value()?.as_str() {
                    "fabric" => LoaderType::Fabric,
                    "vanilla" => LoaderType::Vanilla,
                    "forge" => LoaderType::Forge,
                    other => return Err(anyhow!("Unknown loader {other}.\n{}", usage())),
                }
            }
            "--user" => opts.user = value()?,
            "--ram" => opts.ram_mb = value()?.parse().context("--ram expects a number")?,
            "--seconds" => opts.seconds = value()?.parse().context("--seconds expects a number")?,
            "--shader" => opts.shader = Some(value()?),
            "--graphics" => opts.graphics = Some(value()?),
            "--quick-play" => opts.quick_play = Some(value()?),
            "--jvm-args" => opts.jvm_args = Some(value()?),
            "-h" | "--help" => return Err(anyhow!("{}", usage())),
            other => return Err(anyhow!("Unknown argument {other}.\n{}", usage())),
        }
        i += 1;
    }
    if opts.dir.as_os_str().is_empty() {
        return Err(anyhow!("--dir is required.\n{}", usage()));
    }
    Ok(opts)
}

struct ConsoleCallbacks {
    closed: Arc<AtomicBool>,
    exit_code: Arc<Mutex<Option<i32>>>,
    last_progress: Arc<Mutex<(String, i64)>>,
}

impl LaunchCallbacks for ConsoleCallbacks {
    fn on_status(&mut self, status: &str) {
        println!("[status] {status}");
    }

    fn on_progress(&mut self, progress: ProgressPayload) {
        // Print every 10% per phase so the output stays readable.
        let step = (progress.total / 10).max(1);
        let mut last = self.last_progress.lock().unwrap();
        let changed_phase = last.0 != progress.phase;
        if changed_phase || progress.task >= progress.total || progress.task - last.1 >= step {
            println!("[progress] {} {}/{}", progress.phase, progress.task, progress.total.max(0));
            *last = (progress.phase, progress.task);
        }
    }

    fn on_log(&mut self, line: &str) {
        println!("[game] {line}");
    }

    fn on_close(&mut self, code: i32) {
        println!("[game] process exited with code {code}");
        *self.exit_code.lock().unwrap() = Some(code);
        self.closed.store(true, Ordering::SeqCst);
    }

    fn on_session_end(&mut self, profile_id: &str, played_ms: i64) {
        println!("[session] {profile_id} ran for {played_ms} ms");
    }
}

pub fn run(args: &[String]) -> Result<()> {
    let opts = parse_args(args)?;
    let rt = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()
        .context("could not start the async runtime")?;
    rt.block_on(run_async(opts))
}

async fn run_async(opts: Options) -> Result<()> {
    std::fs::create_dir_all(&opts.dir)?;
    let conn = db::init_database(&opts.dir)?;
    let db = Db(Mutex::new(conn));

    // Reuse the exact same account + settings code paths as the real app.
    let account = crate::services::auth::offline_login(&opts.user)?;
    let settings = {
        let conn = db.0.lock().unwrap();
        let mut settings = db::save_account(&conn, &opts.dir, account)?;
        let game_dir = opts.dir.join("minecraft");
        let mut changed = false;
        if settings.game_directory != game_dir.to_string_lossy() {
            settings.game_directory = game_dir.to_string_lossy().to_string();
            changed = true;
        }
        if settings.ram_max_mb != opts.ram_mb {
            settings.ram_max_mb = opts.ram_mb;
            settings.ram_min_mb = settings.ram_min_mb.min(opts.ram_mb);
            changed = true;
        }
        if let Some(args) = &opts.jvm_args {
            settings.jvm_args = args.clone();
            changed = true;
        }
        if changed {
            db::save_settings(&conn, &settings)?;
        }
        settings
    };

    println!(
        "[playtest] data dir: {}",
        opts.dir.display()
    );
    println!(
        "[playtest] installing + launching {} ({}), offline user {:?}, {} MB max heap",
        opts.version,
        opts.loader.as_str(),
        opts.user,
        opts.ram_mb
    );

    let running = RunningGame::default();
    let closed = Arc::new(AtomicBool::new(false));
    let exit_code = Arc::new(Mutex::new(None));
    let callbacks = Box::new(ConsoleCallbacks {
        closed: closed.clone(),
        exit_code: exit_code.clone(),
        last_progress: Arc::new(Mutex::new((String::new(), -1))),
    });

    // Same profile id the launcher derives: `<loader>-<version>`.
    let game_dir = PathBuf::from(&settings.game_directory);
    let profile_dir = crate::services::profiles::profile_directory(
        &game_dir,
        &crate::services::profiles::profile_id(opts.loader, &opts.version),
    );
    if let Some(shader) = opts.shader.as_deref() {
        crate::services::instance_tweaks::set_iris_shader(&profile_dir, Some(shader))?;
        println!("[playtest] Iris shader pack selected: {shader}");
    }
    if let Some(preset) = opts.graphics.as_deref() {
        let keys = crate::services::instance_tweaks::apply_graphics_preset(&profile_dir, preset)?;
        println!("[playtest] graphics preset {preset} applied ({} keys)", keys.len());
    }
    let quick_play = match opts.quick_play.as_deref() {
        Some(spec) => {
            let (kind, target) = spec
                .split_once(':')
                .ok_or_else(|| anyhow!("--quick-play expects singleplayer:<level> or multiplayer:<host>"))?;
            let kind = match kind {
                "singleplayer" => crate::types::QuickPlayType::Singleplayer,
                "multiplayer" => crate::types::QuickPlayType::Multiplayer,
                other => return Err(anyhow!("Unknown quick play type {other}")),
            };
            Some(crate::types::QuickPlayTarget { kind, target: target.to_string() })
        }
        None => None,
    };

    let started = Instant::now();
    launcher::install_and_launch(
        &db,
        &running,
        &settings,
        &opts.version,
        opts.loader,
        None,
        callbacks,
        quick_play,
        false,
    )
    .await
    .context("install_and_launch failed")?;

    println!(
        "[playtest] launch call returned after {:.1}s; letting the game run up to {}s",
        started.elapsed().as_secs_f32(),
        opts.seconds
    );

    let deadline = Instant::now() + Duration::from_secs(opts.seconds);
    let mut last_alive_check = Instant::now();
    while Instant::now() < deadline && !closed.load(Ordering::SeqCst) {
        if last_alive_check.elapsed() >= Duration::from_secs(2) {
            last_alive_check = Instant::now();
            if !launcher::is_game_running(&running).await {
                break;
            }
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }

    let still_running = launcher::is_game_running(&running).await && !closed.load(Ordering::SeqCst);
    if still_running {
        println!("[playtest] game is still running - stopping it cleanly");
        launcher::stop_game(&running).await;
    }
    // Give pump_output a moment to deliver the close event.
    tokio::time::sleep(Duration::from_millis(600)).await;

    println!(
        "[playtest] finished: still_running_after_{}s={}, early_exit={:?}, elapsed={:.1}s",
        opts.seconds,
        still_running,
        *exit_code.lock().unwrap(),
        started.elapsed().as_secs_f32()
    );
    Ok(())
}
