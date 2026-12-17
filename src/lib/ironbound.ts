import type { IronboundConfig } from "../../shared/ipc-types";

/** Must match the mod version in mods/ironbound/gradle.properties. */
export const IRONBOUND_VERSION = "0.1.0";
/** The Minecraft version Ironbound 0.1.x is compiled and tested against. */
export const IRONBOUND_MC_VERSION = "1.21.1";
/** File the Fabric mod reads from `<instance>/config/ironbound.json`. */
export const IRONBOUND_CONFIG_FILE = "ironbound.json";

export const DEFAULT_IRONBOUND_CONFIG: IronboundConfig = {
  veinMining: true,
  maxVeinSize: 24,
  durabilityPerBlock: 1,
  deepslateBonusDurability: 1,
  extraIronChance: 15,
  magnetRadius: 4,
  sneakDisables: true,
};

export const IRONBOUND_LIMITS = {
  maxVeinSize: { min: 2, max: 64, step: 1, unit: "blocks" },
  durabilityPerBlock: { min: 0, max: 4, step: 1, unit: "durability" },
  deepslateBonusDurability: { min: 0, max: 4, step: 1, unit: "durability" },
  extraIronChance: { min: 0, max: 100, step: 5, unit: "%" },
  magnetRadius: { min: 0, max: 8, step: 1, unit: "blocks" },
} as const;

export function clampConfig(config: IronboundConfig): IronboundConfig {
  const clamp = (value: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(Number.isFinite(value) ? value : min)));
  return {
    veinMining: Boolean(config.veinMining),
    sneakDisables: Boolean(config.sneakDisables),
    maxVeinSize: clamp(config.maxVeinSize, IRONBOUND_LIMITS.maxVeinSize.min, IRONBOUND_LIMITS.maxVeinSize.max),
    durabilityPerBlock: clamp(
      config.durabilityPerBlock,
      IRONBOUND_LIMITS.durabilityPerBlock.min,
      IRONBOUND_LIMITS.durabilityPerBlock.max,
    ),
    deepslateBonusDurability: clamp(
      config.deepslateBonusDurability,
      IRONBOUND_LIMITS.deepslateBonusDurability.min,
      IRONBOUND_LIMITS.deepslateBonusDurability.max,
    ),
    extraIronChance: clamp(
      config.extraIronChance,
      IRONBOUND_LIMITS.extraIronChance.min,
      IRONBOUND_LIMITS.extraIronChance.max,
    ),
    magnetRadius: clamp(config.magnetRadius, IRONBOUND_LIMITS.magnetRadius.min, IRONBOUND_LIMITS.magnetRadius.max),
  };
}

export type OreCell = "empty" | "stone" | "iron" | "deepslate_iron";

export interface VeinEstimate {
  /** Indices of the blocks a single strike would break, in BFS order. */
  blocks: number[];
  deepslateBlocks: number;
  /** Total durability spent, including the 1 point for the block you hit. */
  durabilityCost: number;
  /** Expected raw iron dropped (extra ore chance averaged in). */
  rawIron: number;
  /** How much of the vein was left behind by the size cap. */
  leftover: number;
}

/**
 * Mirrors Ironbound's server-side vein walk so the preview on the Mining
 * page shows exactly what a given config will do: 4-neighbour flood fill,
 * capped at maxVeinSize, with deepslate costing extra durability.
 */
export function estimateVein(
  cells: OreCell[],
  startIndex: number,
  cols: number,
  config: IronboundConfig,
  sneaking = false,
): VeinEstimate {
  const start = cells[startIndex];
  const empty: VeinEstimate = {
    blocks: [],
    deepslateBlocks: 0,
    durabilityCost: 0,
    rawIron: 0,
    leftover: 0,
  };
  if (start !== "iron" && start !== "deepslate_iron") return empty;
  const cfg = clampConfig(config);
  if (!cfg.veinMining || (sneaking && cfg.sneakDisables)) {
    const deepslate = start === "deepslate_iron" ? 1 : 0;
    return {
      blocks: [startIndex],
      deepslateBlocks: deepslate,
      durabilityCost: 1 + deepslate * cfg.deepslateBonusDurability,
      rawIron: 1 + cfg.extraIronChance / 100,
      leftover: 0,
    };
  }

  const rows = Math.floor(cells.length / cols);
  const seen = new Set<number>([startIndex]);
  const queue: number[] = [startIndex];
  const blocks: number[] = [];
  let deepslateBlocks = 0;

  while (queue.length > 0 && blocks.length < cfg.maxVeinSize) {
    const index = queue.shift()!;
    blocks.push(index);
    if (cells[index] === "deepslate_iron") deepslateBlocks += 1;
    const x = index % cols;
    const y = Math.floor(index / cols);
    const neighbours = [
      x > 0 ? index - 1 : -1,
      x < cols - 1 ? index + 1 : -1,
      y > 0 ? index - cols : -1,
      y < rows - 1 ? index + cols : -1,
    ];
    for (const n of neighbours) {
      if (n < 0 || seen.has(n)) continue;
      const kind = cells[n];
      if (kind !== "iron" && kind !== "deepslate_iron") continue;
      seen.add(n);
      queue.push(n);
    }
  }

  // Count any ore still connected outside the cap so the UI can explain the
  // leftover rather than silently under-reporting the vein.
  let leftover = 0;
  const reachable = new Set<number>(seen);
  while (queue.length > 0) {
    const index = queue.shift()!;
    leftover += 1;
    const x = index % cols;
    const y = Math.floor(index / cols);
    for (const n of [
      x > 0 ? index - 1 : -1,
      x < cols - 1 ? index + 1 : -1,
      y > 0 ? index - cols : -1,
      y < rows - 1 ? index + cols : -1,
    ]) {
      if (n < 0 || reachable.has(n)) continue;
      const kind = cells[n];
      if (kind !== "iron" && kind !== "deepslate_iron") continue;
      reachable.add(n);
      queue.push(n);
    }
  }

  const extraBlocks = Math.max(0, blocks.length - 1);
  return {
    blocks,
    deepslateBlocks,
    durabilityCost: 1 + extraBlocks * cfg.durabilityPerBlock + deepslateBlocks * cfg.deepslateBonusDurability,
    rawIron: blocks.length * (1 + cfg.extraIronChance / 100),
    leftover,
  };
}
