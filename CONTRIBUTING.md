# Contributing to MogLauncher

Thanks for taking the time to contribute! Bug reports, feature ideas, docs fixes
and code are all welcome.

## Reporting bugs and requesting features

- Search existing issues first so we don't duplicate work.
- Include the details needed to reproduce a problem: launcher version, operating
  system, Minecraft version, mod loader, and relevant logs.
- For security problems, **do not open a public issue** - see [SECURITY.md](SECURITY.md).

## Ground rules

- **Stay legal and clean.** Only use official Mojang/Microsoft APIs and assets.
  No piracy, no cracked online play, no bundling third-party client IDs or
  proprietary assets. Do not add third-party admin services or telemetry.
- **Keep attribution.** MogLauncher is MIT-licensed and forked from Amethyst
  Launcher; preserve the notices in [LICENSE](LICENSE) and [NOTICE](NOTICE).
- **Keep the IPC contract in sync.** If you add or change a command, update
  `shared/ipc-types.ts`, `src/types/global.d.ts`, `src/lib/tauri-bridge.ts`,
  `src/lib/demo-bridge.ts` and the Rust mirror in `src-tauri/src/types.rs` /
  `commands.rs`.

## Development workflow

```bash
npm install
npm run dev:web        # browser preview with the demo bridge
npm run dev            # full desktop app (Tauri)
npm run typecheck
npm run build:vite
```

- Frontend: React 19 + TypeScript + Tailwind CSS 4 + Framer Motion. Follow the
  existing component and theme-variable patterns in `src/index.css`.
- Backend: Rust + Tauri 2 under `src-tauri/src`. Run `cargo test` and
  `cargo check` there when you have a Rust toolchain.
- Ironbound mod: Fabric 1.21.1 source under `mods/ironbound/` (JDK 21 + Gradle).
  If you bump the mod version, keep `IRONBOUND_VERSION` in `src/lib/ironbound.ts`,
  `src-tauri/src/services/mining.rs` and `mods/ironbound/gradle.properties` aligned,
  and replace the bundled jar in `src-tauri/resources/ironbound/`.

## Pull requests

- Keep changes focused; one feature or fix per PR.
- Describe what changed and how you tested it (screenshots welcome for UI work).
- By contributing, you agree your changes are released under the MIT License.
