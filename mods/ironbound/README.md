# Ironbound (Fabric mod)

The in-game half of MogCraft's **Ironbound** mining module. MogLauncher deploys
`ironbound-0.1.0.jar` into a Fabric 1.21.1 instance's `mods/` folder and writes
the tuning to `config/ironbound.json`; the mod reads that file whenever it
changes, so the Mining page sliders take effect without restarting.

## What it does

- **Vein mining** — breaking an ore breaks the connected vein of the same ore
  family (6-neighbour flood fill, `iron_ore` + `deepslate_iron_ore` count as one
  family, capped at `maxVeinSize` total blocks including the first).
- **Honest durability** — each extra block costs `durabilityPerBlock` durability
  plus `deepslateBonusDurability` when it is a deepslate variant. The chain
  stops before a swing that would break the tool. Creative mode is free.
- **Extra iron yield** — iron veins have an `extraIronChance`% chance per extra
  block to drop a bonus raw iron.
- **Ore magnet** — drops within `magnetRadius` blocks of the player drift in.
- **Sneak to disable** — with `sneakDisables` on, mining while sneaking breaks
  a single block as usual.
- Drops use the tool's real enchantments (Fortune, Silk Touch), and blocks
  without a suitable pickaxe (or bare hands) don't trigger the chain.

## Config file

`config/ironbound.json` (written by MogLauncher; missing file = defaults):

```json
{
  "veinMining": true,
  "maxVeinSize": 24,
  "durabilityPerBlock": 1,
  "deepslateBonusDurability": 1,
  "extraIronChance": 15,
  "magnetRadius": 4,
  "sneakDisables": true
}
```

Ranges are clamped in-game to the same limits as the launcher: vein size 2–64,
durability 0–4, extra iron 0–100, magnet 0–8.

## Requirements

- Minecraft **1.21.1**
- Fabric Loader 0.16+
- Fabric API (the mod uses `PlayerBlockBreakEvents`)
- Java 21

## Building

```bash
# from mods/ironbound, with JDK 21 and Gradle 8.x installed
gradle build --no-daemon
cp build/libs/ironbound-0.1.0.jar ../../src-tauri/resources/ironbound/
```

If you bump the version, update `mod_version` in `gradle.properties`, the
`ironbound-<version>.jar` name in `src-tauri/src/services/mining.rs`
(`IRONBOUND_JAR`), and `IRONBOUND_VERSION` in both `mining.rs` and
`src/lib/ironbound.ts`.

## License

MIT — part of MogCraft / MogLauncher.
