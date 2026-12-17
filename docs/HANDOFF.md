# MogCraft / MogLauncher — Engineering Handoff

> Written for whoever (human or AI) picks this up next. Everything below is
> current as of the latest commit on `main`. Read this first, then `README.md`.

## 1. What this is

**MogCraft** is an ecosystem: **MogLauncher** (a desktop Minecraft: Java Edition
launcher, Windows + macOS) plus a curated in-game stack — the **Performance Lab**
(Fabric optimization mods, Iris shaders, tuned JVM/`options.txt`) and the
**Ironbound** max-FPS Performance Lab tier. (A first-party vein-mining Fabric mod also
lives in the repo, but its page is hidden from the UI - see section 5.) Android
(FoldCraftLauncher-style) is a future step; the repo currently ships desktop only.

- Repository: <https://github.com/sdcardd12-cell/moglauncher> (public, branch `main`)
- App identifier: `craft.mog.launcher`
- Stack: Tauri 2 (Rust) + React 19 + TypeScript + Tailwind v4 + Vite 8
- Desktop base: MIT fork of Amethyst Launcher (`0fcd7dc`), attribution kept in
  `LICENSE` + `NOTICE`. All MogCraft branding, UI, Ironbound and Performance Lab
  code are original.
- Legal stance: official Mojang APIs/assets only, legitimate accounts only, no
  piracy/cracked online play. Offline mode is for singleplayer/LAN/offline
  servers with a legally owned copy.

## 2. Repository map

```
src/                      React frontend
  main.tsx                Loads tauri-bridge when __TAURI_INTERNALS__ exists, else demo-bridge
  App.tsx                 Shell: legal gate, accounts, play/stop, download tracking, page routing
  components/             PlayPage, LibraryPage, InstancePage, BrowsePage, MiningPage,
                          PerformancePage, SkinsPage, SettingsPage, Sidebar, BottomBar,
                          AccountModal, LogPanel, SkinViewer3D, ...
  lib/
    tauri-bridge.ts       Real IPC bridge (invoke)
    demo-bridge.ts        Browser demo: in-memory + localStorage (`mog.demo.v3`) fake backend
    performance.ts        Performance presets, planner, PERFORMANCE_MODS, stackForPreset()
    mining.ts             Ironbound defaults, clamps, vein simulator (estimateVein)
    legal.ts              Terms/Privacy text + LEGAL_VERSION (keep in sync with types.rs)
    appearance.ts         Theme/accent/zoom/reduced-motion
shared/ipc-types.ts       Types mirrored in src-tauri/src/types.rs
src-tauri/src/
  main.rs                 Entry point + invoke handler; `--playtest` headless branch
  playtest.rs             Headless install+launch harness (dev/QA only, not in UI)
  commands.rs             All #[tauri::command] handlers
  db.rs                   SQLite (settings, profiles, accounts) in app data dir
  types.rs                Serde types + LEGAL_VERSION
  services/
    launcher.rs           install_and_launch orchestration + LaunchCallbacks
    mc_launch.rs          From-scratch launch engine (libraries, natives, assets, args)
    java_manager.rs       Mojang Java runtime downloader + system Java detection
    versions.rs           Version manifest / vanilla install
    fabric_installer.rs   Fabric loader install (meta API)
    forge_installer.rs    Forge installer download + run
    profiles.rs           Per-(loader, version) profile directories + per-instance settings
    instance_tweaks.rs    Writes config/iris.properties + graphics keys in options.txt
    mining.rs             Ironbound config install/sync into Fabric profiles
    modrinth.rs / curseforge.rs / content_installer.rs   Browse + installs (mods,
                          resource packs, shaders -> shaderpacks/, modpacks, worlds)
    auth.rs               Microsoft OAuth device/browser flow + offline login
    skin_manager.rs / custom_skin_loader.rs   Skins + offline skin support
    discord_rpc.rs        Optional Rich Presence (off by default)
    ...
  resources/ironbound/    Bundled ironbound-0.1.0.jar (copied into Fabric profiles)
mods/ironbound/           Fabric 1.21.1 source of the Ironbound mod
docs/                     screenshots/, HANDOFF.md
.github/workflows/release.yml   Tag `v*` or manual dispatch -> Windows NSIS + macOS DMG
```

## 3. Local-first configuration

No telemetry, no admin backend, no launcher accounts, no self-updater. Optional
IDs come from build-time env vars (never commit real values):

| Variable | Purpose |
| --- | --- |
| `MOG_MS_CLIENT_ID` | Azure public client id for Microsoft sign-in. Unset = offline only (clear error message). |
| `MOG_DISCORD_CLIENT_ID` | Discord app id for Rich Presence (off unless set). |
| `CURSEFORGE_API_KEY` | Official CurseForge API key (falls back to public mirror). |

In GitHub Actions these map to repo variables `MOG_MS_CLIENT_ID`,
`MOG_DISCORD_CLIENT_ID` and secret `CURSEFORGE_API_KEY`. Defaults (servers,
news, social links) are empty.

## 4. Performance Lab — how "faster and better looking" actually works

1. **Preset cards** (Potato / Balanced / Turbo / Cinematic / Ironbound) -> `planForPreset()`
   in `src/lib/performance.ts` computes heap bounds from real RAM, a safe
   ceiling (leaves >= 2 GB / 38% to the OS), window size, fullscreen, launch
   behavior and tuned G1 flags.
2. **Apply plan** writes launcher defaults (or a single instance's overrides via
   `instance_update_settings`) **and** calls `instance_apply_graphics`, which
   merges render distance, graphics mode, particles, smooth lighting, entity
   shadows, mipmaps, FPS cap and V-sync into the instance's `options.txt`
   without touching keybinds/other options. It targets the chosen instance, or
   the stack's Fabric instance when applying launcher-wide defaults.
3. **Install stack** resolves each slug live on Modrinth and installs the newest
   stable build matching the instance's MC version + loader:
   - All presets: Fabric API, Sodium, Lithium, FerriteCore, ImmediatelyFast,
     EntityCulling, ModernFix.
   - Turbo + Cinematic add: Iris, Sodium Extra. Cinematic also installs a
     shader pack into `shaderpacks/` - **MakeUp Ultra Fast** on machines with
     8 GB or less, **Complementary Reimagined** otherwise - and calls
     `instance_set_shader` to write `config/iris.properties`
     (`shaderPack=<file>`, `enableShaders=true`), so the first launch already
     renders with shaders.
4. **Ironbound**: `commands::mining_install` copies the bundled
   `ironbound-0.1.0.jar` into the instance's `mods/` folder and writes the
   per-instance `config/ironbound.json` (`services/mining.rs`);
   `mining_save_config` keeps the config in sync, `mining_uninstall` removes
   the jars. The mod re-reads the JSON when its mtime changes and clamps values
   the same way the launcher does.

Honesty note (keep it): no launcher can promise a fixed FPS multiplier; copy
in the UI/README says gains depend on hardware.

## 5. Ironbound mining mod (parked)

The name **Ironbound** now belongs to the max-FPS Performance Lab tier. The old
vein-mining module is hidden from the UI (sidebar entry, page and promo card
removed) but its code, commands, tests and bundled jar stay in the repo - bring
it back by re-adding a nav entry and the `<PageSlot>` in `App.tsx`.

- Source `mods/ironbound/` (Fabric 1.21.1, `fabric.mod.json` id `ironbound`,
  version 0.1.0). Build with JDK 21 + Gradle 8.x:
  `cd mods/ironbound && gradle build --no-daemon`, then copy
  `build/libs/ironbound-0.1.0.jar` to `src-tauri/resources/ironbound/`.
- Prebuilt JAR is committed so CI builds need no JDK. Both `mining.rs` and the
  mod read the same JSON keys and clamp ranges identically.
- Features: vein mining with max blocks cap, durability rules, sneak disables,
  extra iron chance, magnet radius. Frontend simulator in `src/lib/mining.ts`.

## 6. Commands

```bash
# Frontend
npm install
npm run typecheck
npm run build:vite
npm run preview        # http://localhost:4173 browser demo (demo-bridge)

# Desktop dev / release
npm run dev            # tauri dev
npm run build          # tauri build -> installers in src-tauri/target/release/bundle

# Rust checks
cd src-tauri && cargo check && cargo test
```

### Headless real-game playtest (`--playtest`)

`src-tauri/src/playtest.rs` drives the real `services::launcher::install_and_launch`
without the Tauri window, using a throwaway app-data dir so your real launcher
profile is untouched:

```bash
cd src-tauri && cargo build
./target/debug/moglauncher --playtest --dir /tmp/mog-playtest --version 1.21.1 --loader fabric --user MogTester --ram 2048 --seconds 60
```

It installs Java + vanilla + Fabric, spawns Minecraft with an offline account,
streams `[status]`, `[progress]`, `[game]` log lines, then stops the game after
`--seconds` and prints `still_running_after_...`. Add mods to
`<dir>/minecraft/profiles/fabric-1.21.1/mods/` before a rerun to test them.

### Browser (demo) verification

Playwright + system Chrome:

```bash
NODE_PATH=~/.npm-global/lib/node_modules node script.cjs
# chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
```

Demo data lives in `localStorage["mog.demo.v3"]`; clear it to reset. Note the
production CSP forbids `eval`, so `page.waitForFunction` with a string fails —
poll with `locator`/`waitForTimeout` instead.

## 7. Release / CI notes

- Workflow `.github/workflows/release.yml`: push tag `v*` or dispatch manually.
  Builds Windows NSIS `.exe` and macOS `.dmg` via `tauri-action` and drafts a
  GitHub release. Tauri CLI enforces that NPM `@tauri-apps/*` packages and Rust
  `tauri*` crates share the same major.minor (`2.13.x` currently) — update both
  together with `cargo update -p tauri ...` when bumping.
- Pushing from a machine with flaky HTTP/2: use
  `git -c http.version=HTTP/1.1 -c http.postBuffer=104857600 push <url>`.
- Never store a PAT in `.git/config` or the repo; pass it per-command or use a
  credential helper / `gh auth login`. If a token was ever pasted in chat,
  rotate it after use.

## 8. Playtest results

Real-game runs of the debug build (`--playtest`) on the Intel i5 / 8 GB macOS dev
machine, 18 Dec 2026:

1. **Vanilla + Fabric 1.21.1** (offline user `MogTester`, 1792 MB heap): the
   launcher downloaded the Mojang Java 21 runtime (141 files), 71 libraries and
   3913 assets, installed the Fabric loader, started Minecraft, reached the
   title screen, ran 180 s and exited cleanly (`process exited with code 0`).
   Only 3 benign warnings (no errors).
2. **Modded 1.21.1** with the Performance Lab stack + Ironbound + shaders:
   `fabric-api 0.116.19`, `sodium 0.8.15`, `lithium 0.15.4`, `ferritecore 7.0.3`,
   `immediatelyfast 1.6.15`, `entityculling 1.12.3`, `modernfix 5.25.1`,
   `iris 1.8.14-beta.1`, `sodium-extra 0.9.7`, `ironbound 0.1.0` — 69 mods total,
   zero conflicts. Complementary Reimagined r5.10.1 was selected in
   `iris.properties` and its shader programs compiled/linked on the Intel Iris
   Plus 640 iGPU; title screen in ~40 s; 240 s run; clean exit 0.
   - Known cosmetic warnings: the multi-version shader pack logs unresolved
     uniforms (`BIOME_PALE_GARDEN`, `BIOME_SULFUR_CAVES`, `BIOME_ICE_CAVES`,
     `endFlashIntensity`) on 1.21.1, where those exist only in newer Minecraft
     versions. Iris continues and renders; not a launcher bug.

3. **In-world runs** (same modded instance, quick-play into a world generated
   by the official 1.21.1 server jar and copied into `saves/`):
   - Cinematic + Complementary Reimagined: world loaded (52 s) and rendered,
     then the **Intel iGPU driver hung** after ~60 s (`GPU hang occurred,
     CoreAnalytics returned false`) and the game exited cleanly (code 0).
   - Same pack at Potato settings (4-chunk view): still hung after ~70 s, so it
     is the shader pack on this old Intel driver, not the render distance.
   - Shaders off, Potato graphics: **120 s in-world, no hang**, clean exit.
   - MakeUp Ultra Fast 9.6b + Potato: **120 s in-world, no hang**, clean exit.
   Conclusion: on Intel Iris Plus 640-class iGPUs prefer lightweight packs
   (MakeUp Ultra Fast) or no shaders; Complementary Reimagined needs a
   dedicated GPU. Cinematic therefore auto-picks MakeUp Ultra Fast on 8 GB
   machines and shows a hint. Not a launcher bug either way.

Not yet exercised: actual gameplay input (mining, inventory, Ironbound vein
mining in-game) — that needs input automation or a Fabric GameTest. Suggested
next step: a GameTest for vein mining, or a manual check with `/give` + a
placed ore vein.

## 9. Known gaps / roadmap

- Microsoft sign-in only works in builds with `MOG_MS_CLIENT_ID` set.
- Full release installers are produced in GitHub Actions, not on the low-disk
  dev machine (8 GB RAM / small disk); local verification uses debug builds.
- Android client (FoldCraftLauncher-style) not started.
- Forge path exists (`forge_installer.rs`, `resolve_inherits_from`) but has had
  far less live testing than Fabric/vanilla — test a Forge instance (e.g.
  1.20.1) before advertising Forge heavily.
- Suggested next steps: real-world FPS benchmark with/without stack on a known
  world, shader pack compatibility sweep (BSL, Complementary Unbound, MakeUp),
  modpack (.mrpack) install end-to-end test, Forge live test, Windows VM smoke
  test of the NSIS installer, then Android exploration.
- **Ironbound rebrand (done, 18 Dec 2026)** - "Ironbound" now means the max-FPS
  tier in the Performance Lab, not the mining mod. The mining page is hidden
  from the UI at the owner's request; the code stays parked (section 5).
- **We3Bros (planned, hidden group panel)** - the owner and two friends run a
  35+ mod Cobblemon server on Aternos and want a private group area:
  - Secret unlock (a passphrase in Settings or a hidden gesture) reveals the
    panel; the rest of the app stays universal, no bro-y branding anywhere.
  - Mod sync: export an instance as a pinned pack (mods + exact versions +
    configs), share the file, friends import and the app verifies/fixes
    ("3 missing, 2 wrong versions, one-click repair"). Import exists today
    (`browse_import_modpack_from_file`); export is the missing half.
  - Server info card: address/version/loader + one-click quick play.
  - Chat: real chat needs a relay (breaks local-first); MVP is a read-only
    in-game chat feed parsed from the running game log + a group invite link.
- **Android APK** - not started. Tauri supports Android, but this UI is
  desktop-sized; a mobile layout plus a "Potato" tier for very weak devices is
  its own project (FoldCraftLauncher-style). Keep the Rust core, build a
  separate mobile frontend.

## 10. Cleanup notes

- Temp/scratch files live under
  `/private/var/folders/wp/2cvvrnh92_dbkr5qgdzqffn80000gn/T/opencode/` and are
  safe to delete.
- `src-tauri/target` is large; delete it when disk is tight (it is rebuilt).
- Playtest data dirs (e.g. `/tmp/mog-playtest`) can be deleted after runs.
