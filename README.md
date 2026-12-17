<div align="center">

<img src="src-tauri/icons/128x128@2x.png" alt="MogLauncher" width="120" />

# MogLauncher

**MogCraft's fast, sharp launcher for Minecraft: Java Edition — Rust + Tauri 2 + React.**

[![License: MIT](https://img.shields.io/badge/license-MIT-ff8a1f?style=flat-square)](LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%C2%B7%20macOS%20%C2%B7%20Android%20(planned)-4ade80?style=flat-square)](#-building-from-source)
[![Local-first](https://img.shields.io/badge/telemetry-none-4ade80?style=flat-square)](NOTICE)

[Features](#-features) · [Performance Lab](#-performance-lab) · [Building](#%EF%B8%8F-building-from-source) · [Contributing](CONTRIBUTING.md)

</div>

---

MogLauncher is the desktop launcher at the heart of the **MogCraft** ecosystem. It is a
local-first, MIT-licensed fork of [Amethyst Launcher](https://github.com/3aiya/amethyst-launcher)
with a rebuilt visual identity and a first-party **Performance Lab** on top, which
turns a machine's real RAM and Java runtime into a concrete launch plan, in-game
graphics profile and mod stack - including **Ironbound**, our max-FPS tier.

## ✨ Features

- 🎮 **One-click play** — Vanilla, Fabric and Forge, each in its own isolated instance.
- 📚 **Instance library** — rename, configure, and relaunch instantly. Manage mods,
  worlds, screenshots and files per instance.
- 🔍 **Content browser** — search and install mods, modpacks, resource packs, shaders
  and datapacks from Modrinth and CurseForge.
- ⚡ **Performance Lab** — five presets (Potato, Balanced, Turbo, Cinematic, Ironbound)
  that plan heap size, JVM flags, resolution, fullscreen and launch behaviour against the
  RAM your machine actually has, tune the in-game graphics settings, and install the
  matching Fabric optimization stack from Modrinth. **Ironbound** is our max-FPS tier:
  small G1 regions, fast graphics, no shaders.
- 🖼️ **Skins** — 3D skin viewer, uploads, offline copies and capes.
- 🎨 **Theming** — Ember (default), Daylight, Frost and Verdant themes, custom accent
  colour, UI scale and reduced motion.
- 🔒 **Local-first** — no telemetry, no analytics, no remote admin service, no hidden
  self-updater. Microsoft sign-in talks directly to Microsoft; offline mode works for
  singleplayer and servers that allow it.
- 📦 **Clean importing** — bring instances over from other launchers.

## ⚡ Performance Lab

Pick a preset card; the lab computes a plan from your detected RAM and Java runtime:

- **Potato** — lowest heap, minimum overhead, render distance down, performance mods.
- **Balanced** — default sweet spot for 8 GB machines.
- **Turbo** — more heap, aggressive JVM flags, optimized Fabric stack.
- **Cinematic** — largest heap, shaders (Iris) and visual mods enabled.
- **Ironbound** — maximum FPS: leanest heap, short GC pauses, smallest view, no shaders.

Apply the plan to the global defaults or override a single instance. Applying a plan
also writes a matching in-game graphics profile into the instance's `options.txt`
(render distance, graphics mode, particles, smooth lighting, entity shadows, mipmaps,
FPS cap, V-sync) while keeping keybinds and other options untouched.

The mod stack is resolved live from Modrinth and installed into the chosen Fabric
instance: **Fabric API, Sodium, Lithium, FerriteCore, ImmediatelyFast, EntityCulling,
ModernFix** (all presets), plus **Iris, Sodium Extra** and the **Complementary Reimagined**
shader pack for the visual presets. Cinematic also points Iris at the shader pack in
`config/iris.properties`, so the first launch already has shaders enabled.

> Performance gains depend on your hardware. MogCraft optimizes aggressively and
> installs the best-known mods, but no launcher can promise a fixed multiplier.

## 🖼 Screenshots

| Home | Performance Lab |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Performance Lab](docs/screenshots/performance.png) |
| **Settings** | |
| ![Settings](docs/screenshots/settings.png) | |

## 🚀 Getting started

Download the latest installer from the releases page (Windows `.exe` via NSIS, macOS
`.dmg`), or build from source below.

- **Offline mode** works immediately for singleplayer.
- **Microsoft sign-in** requires your own Azure app ID at build time (see below);
  no third-party client ID is bundled.

## 🛠️ Building from source

### Prerequisites

- Node.js 20+ and npm
- Rust stable (`rustup`)
- Platform prerequisites for Tauri 2 (WebView2 on Windows, Xcode CLT on macOS, WebKitGTK on Linux)

### Run the launcher (desktop)

```bash
npm install
npm run dev            # tauri dev
npm run build          # tauri build -> installers in src-tauri/target/release/bundle
```

### Preview the UI in a browser

The whole interface runs in an ordinary browser without the Rust shell, backed by an
in-memory demo bridge (`src/lib/demo-bridge.ts`) when `__TAURI_INTERNALS__` is absent:

```bash
npm run dev:web        # or: npm run dev:vite
npm run typecheck
npm run build:vite
```

### Build-time environment variables

| Variable | Purpose |
| --- | --- |
| `MOG_MS_CLIENT_ID` | Azure application (public client) id for Microsoft sign-in |
| `MOG_DISCORD_CLIENT_ID` | Discord application id for Rich Presence (off unless set) |
| `CURSEFORGE_API_KEY` | Official CurseForge API key (falls back to public mirror) |

## 📁 Project layout

```
src/                  React + TypeScript frontend
  components/         Pages and UI (Play, Library, Browse, Mining, Performance, Skins, Settings)
  lib/                Bridges (Tauri + browser demo), performance, legal, appearance
shared/ipc-types.ts   Shared IPC contract mirrored in src-tauri/src/types.rs
src-tauri/            Rust backend (Tauri 2): launcher core, commands, services
  src/services/       mining.rs, profiles.rs, modrinth.rs, auth.rs, config.rs, ...
docs/HANDOFF.md       Engineering handoff: architecture, commands, playtest harness, roadmap
.github/workflows/    Release builds for Windows and macOS
```

### Headless playtest

The Rust binary can install and launch the real game (Java, vanilla, Fabric,
mods) without opening the launcher window, which is how each release is smoke
tested before shipping:

```bash
cd src-tauri && cargo build
./target/debug/moglauncher --playtest --dir /tmp/mog-playtest --version 1.21.1 --loader fabric --seconds 60
```

See [docs/HANDOFF.md](docs/HANDOFF.md) for the full engineering handoff.

## 🤝 Credits & license

MogLauncher is **MIT** licensed — see [LICENSE](LICENSE) and [NOTICE](NOTICE). It is
forked from MIT-licensed Amethyst Launcher (`0fcd7dc`); the original copyright notice is
preserved. All MogCraft branding, artwork and Performance Lab code are
original work. Not affiliated with Mojang AB or Microsoft.
