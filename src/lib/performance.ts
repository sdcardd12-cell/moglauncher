import type { LaunchBehavior } from "../../shared/ipc-types";

export type PresetId = "potato" | "balanced" | "turbo" | "cinematic" | "ironbound";

export interface PerformancePreset {
  id: PresetId;
  name: string;
  kicker: string;
  description: string;
  /** Share of physical RAM the heap aims for before clamps. */
  ramShare: number;
  /** Nominal heap bounds in MB; the planner clamps to the actual machine. */
  ramMin: number;
  ramMax: number;
  width: number;
  height: number;
  fullscreen: boolean;
  launchBehavior: LaunchBehavior;
  jvmArgs: string;
  /** Short human summary of the trade-off. */
  tradeoff: string;
  bullets: string[];
  /** Which mods in PERFORMANCE_MODS this preset recommends installing. */
  tiers: ModTier[];
  /** Whether the stack also installs and selects a shader pack (Iris). */
  shaders: boolean;
}

export type ModTier = "essential" | "visual";
export type ModProjectType = "mod" | "shader";

export const PERFORMANCE_PRESETS: PerformancePreset[] = [
  {
    id: "potato",
    name: "Potato",
    kicker: "Rescue old hardware",
    description:
      "For integrated graphics, 4-8 GB laptops and anything that has ever thermal-throttled while loading a world. Small heap, quick GC pauses, a 960x540 window and the leanest mod stack.",
    ramShare: 0.25,
    ramMin: 1024,
    ramMax: 2048,
    width: 960,
    height: 540,
    fullscreen: false,
    launchBehavior: "minimize",
    jvmArgs:
      "-XX:+UseG1GC -XX:MaxGCPauseMillis=60 -XX:G1HeapRegionSize=8M -XX:+DisableExplicitGC -XX:+ParallelRefProcEnabled",
    tradeoff: "Lowest memory and GPU load · 4-chunk render distance",
    bullets: [
      "2 GB heap ceiling (less on 4 GB machines)",
      "960 × 540 window - 1.8x fewer pixels than 720p",
      "GC pauses capped at 60 ms",
      "In-game: fast graphics, 4-chunk view, minimal particles, 60 FPS cap",
      "Minimises the launcher while you play",
    ],
    tiers: ["essential"],
    shaders: false,
  },
  {
    id: "balanced",
    name: "Balanced",
    kicker: "The default for most PCs",
    description:
      "The sweet spot for 8-16 GB machines with a discrete GPU or a modern iGPU. Enough heap for Sodium + a handful of mods, a crisp 720p window and G1 tuned for Minecraft's bursty allocations.",
    ramShare: 0.28,
    ramMin: 2048,
    ramMax: 4096,
    width: 1280,
    height: 720,
    fullscreen: false,
    launchBehavior: "keep",
    jvmArgs:
      "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=50 -XX:G1NewSizePercent=20 -XX:G1ReservePercent=20 -XX:G1HeapRegionSize=16M -XX:MaxTenuringThreshold=1 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem",
    tradeoff: "Great frame times and memory headroom · minimal compromise",
    bullets: [
      "2-4 GB heap sized to your RAM",
      "1280 × 720 window",
      "G1 tuned for 50 ms pauses and fewer full GCs",
      "In-game: fancy graphics, 8-chunk view, 120 FPS cap",
      "Full essential performance stack + Fabric API",
    ],
    tiers: ["essential"],
    shaders: false,
  },
  {
    id: "turbo",
    name: "Turbo",
    kicker: "High refresh, high frames",
    description:
      "For 144 Hz monitors and 12-32 GB systems. Gives the JVM a larger young generation so chunk-gen spikes don't turn into frame drops, and launches fullscreen at 1080p.",
    ramShare: 0.3,
    ramMin: 3072,
    ramMax: 6144,
    width: 1920,
    height: 1080,
    fullscreen: true,
    launchBehavior: "keep",
    jvmArgs:
      "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=40 -XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=40 -XX:G1HeapRegionSize=16M -XX:G1ReservePercent=15 -XX:MaxTenuringThreshold=1 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:+AlwaysPreTouch",
    tradeoff: "Smoother chunk loading · wants 12 GB+ of system RAM",
    bullets: [
      "3-6 GB heap with a bigger young generation",
      "1920 × 1080 fullscreen",
      "40 ms pause target + pre-touched heap",
      "In-game: 12-chunk view, all particles, 260 FPS cap, V-sync off",
      "Iris included - pick any shader pack in game",
    ],
    tiers: ["essential", "visual"],
    shaders: false,
  },
  {
    id: "cinematic",
    name: "Cinematic",
    kicker: "Shaders without the stutter",
    description:
      "For 16 GB+ machines and a dedicated GPU. Largest heap and region size for heavy shader packs, Distant Horizons and high-resolution resource packs - still capped so the OS keeps breathing room.",
    ramShare: 0.36,
    ramMin: 4096,
    ramMax: 8192,
    width: 2560,
    height: 1440,
    fullscreen: true,
    launchBehavior: "keep",
    jvmArgs:
      "-XX:+UseG1GC -XX:+ParallelRefProcEnabled -XX:MaxGCPauseMillis=35 -XX:G1NewSizePercent=35 -XX:G1MaxNewSizePercent=50 -XX:G1HeapRegionSize=32M -XX:G1ReservePercent=15 -XX:MaxTenuringThreshold=1 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:+AlwaysPreTouch",
    tradeoff: "Highest visual ceiling · 16-chunk view, shadows and AO on",
    bullets: [
      "Up to 8 GB heap, leaving 2 GB+ to the OS",
      "2560 × 1440 fullscreen",
      "35 ms pause target with larger G1 regions",
      "Iris + a shader pack installed and enabled (lightweight pack on 8 GB machines)",
      "In-game: 16-chunk view, fancy graphics, shadows + smooth lighting, 120 FPS cap",
    ],
    tiers: ["essential", "visual"],
    shaders: true,
  },
  {
    id: "ironbound",
    name: "Ironbound",
    kicker: "Maximum frames",
    description:
      "Our own max-FPS variant: for competitive play, PvP and anyone who wants the frame counter maxed. The leanest heap that still avoids stutter, small G1 regions for the shortest pauses, and every in-game visual knob that costs frames turned off. Essential mods only - no shaders.",
    ramShare: 0.25,
    ramMin: 2048,
    ramMax: 3072,
    width: 1280,
    height: 720,
    fullscreen: false,
    launchBehavior: "minimize",
    jvmArgs:
      "-XX:+UseG1GC -XX:MaxGCPauseMillis=30 -XX:G1NewSizePercent=30 -XX:G1MaxNewSizePercent=45 -XX:G1HeapRegionSize=4M -XX:G1ReservePercent=20 -XX:MaxTenuringThreshold=1 -XX:SurvivorRatio=32 -XX:+PerfDisableSharedMem -XX:+AlwaysPreTouch",
    tradeoff: "Maximum FPS and lowest latency · visuals cut to the bone",
    bullets: [
      "2-3 GB heap, 4 MB G1 regions, 30 ms pause target",
      "1280 × 720 window - fewer pixels, more frames",
      "In-game: fast graphics, 6-chunk view, no particles, shadows or mipmaps, FPS uncapped",
      "Essential mods only - Iris and shader packs left out",
      "Minimises the launcher while you play",
    ],
    tiers: ["essential"],
    shaders: false,
  },
];

export const PRESET_BY_ID: Record<PresetId, PerformancePreset> = Object.fromEntries(
  PERFORMANCE_PRESETS.map((p) => [p.id, p]),
) as Record<PresetId, PerformancePreset>;

export interface ModRecommendation {
  slug: string;
  name: string;
  role: string;
  why: string;
  tier: ModTier;
  /** Modrinth project type; shader packs install into `shaderpacks/` and use
   *  the `iris` loader instead of `fabric`. Defaults to "mod". */
  projectType?: ModProjectType;
  /** Shader packs only: which machines the pack suits. "low" survives
   *  integrated graphics (8 GB or less), "high" wants a dedicated GPU.
   *  Verified on an Intel Iris Plus 640: Complementary reset the driver,
   *  MakeUp Ultra Fast ran a full 2-minute session. */
  hardware?: "low" | "high";
  /** Tailwind-friendly accent for the card glyph. */
  tint: string;
}

/**
 * Curated Modrinth projects. Slugs are the stable Modrinth project slugs -
 * installs resolve them live so the newest 1.21.x build is always picked.
 * Order matters: dependencies (Fabric API -> everything, Sodium -> Iris and
 * Sodium Extra) come first so the instance is never left half-wired.
 */
export const PERFORMANCE_MODS: ModRecommendation[] = [
  {
    slug: "fabric-api",
    name: "Fabric API",
    role: "Foundation",
    why: "The shared hooks every Fabric mod builds on. EntityCulling and most mods you add later won't load without it.",
    tier: "essential",
    tint: "#dbb68f",
  },
  {
    slug: "sodium",
    name: "Sodium",
    role: "Renderer",
    why: "Rewrites chunk rendering and batching. The single biggest FPS gain on almost every GPU, especially integrated graphics.",
    tier: "essential",
    tint: "#38bdf8",
  },
  {
    slug: "lithium",
    name: "Lithium",
    role: "Game logic",
    why: "Optimises ticks, entity physics and block updates without changing vanilla behaviour. Faster worlds on the CPU side.",
    tier: "essential",
    tint: "#a78bfa",
  },
  {
    slug: "ferrite-core",
    name: "FerriteCore",
    role: "Memory",
    why: "Cuts redundant object overhead in block states, models and textures - lower RAM use and often fewer GC pauses.",
    tier: "essential",
    tint: "#f472b6",
  },
  {
    slug: "immediatelyfast",
    name: "ImmediatelyFast",
    role: "HUD & UI",
    why: "Batches immediate-mode rendering for GUIs, text and entities. Helps most when lots of nametags or HUD elements are on screen.",
    tier: "essential",
    tint: "#facc15",
  },
  {
    slug: "entityculling",
    name: "EntityCulling",
    role: "Visibility",
    why: "Skips rendering entities hidden behind blocks, using async raycasts. Free frames in caves, villages and busy servers.",
    tier: "essential",
    tint: "#34d399",
  },
  {
    slug: "modernfix",
    name: "ModernFix",
    role: "Load times",
    why: "Speeds up startup, trims memory held by models and fixes several Fabric rough edges. A quiet quality-of-life win.",
    tier: "essential",
    tint: "#fb923c",
  },
  {
    slug: "iris",
    name: "Iris Shaders",
    role: "Shaders",
    why: "Loads OptiFine-style shader packs on top of Sodium with far better frame times. Needed for the Cinematic preset.",
    tier: "visual",
    tint: "#f59e0b",
  },
  {
    slug: "sodium-extra",
    name: "Sodium Extra",
    role: "Visual controls",
    why: "Exposes the visual toggles Sodium leaves out - fog, particles, animations, clouds - so potato and cinematic setups can both be tuned.",
    tier: "visual",
    tint: "#60a5fa",
  },
  {
    slug: "complementary-reimagined",
    name: "Complementary Reimagined",
    role: "Shader pack",
    why: "The realistic shader pack Cinematic enables on capable GPUs: soft shadows, water reflections, atmospheric fog and bloom - while staying one of the best-optimised packs for Iris.",
    tier: "visual",
    projectType: "shader",
    hardware: "high",
    tint: "#fbbf24",
  },
  {
    slug: "makeup-ultra-fast-shaders",
    name: "MakeUp Ultra Fast",
    role: "Shader pack",
    why: "The lightweight pack Cinematic picks on 8 GB machines: soft shadows, waving plants and warm lighting at a fraction of the GPU cost - verified to run on Intel integrated graphics where heavier packs reset the driver.",
    tier: "visual",
    projectType: "shader",
    hardware: "low",
    tint: "#fda4af",
  },
];

/** The subset of PERFORMANCE_MODS a preset installs. Shader packs only ride
 *  along when the preset opts into shaders (Cinematic), and the pack is
 *  chosen for the machine: lightweight on 8 GB / integrated graphics, the
 *  full pack on bigger systems. Unknown RAM keeps the full pack. */
export function stackForPreset(presetId: PresetId, totalMemoryMb?: number): ModRecommendation[] {
  const preset = PRESET_BY_ID[presetId];
  const lowEnd = totalMemoryMb !== undefined && totalMemoryMb > 0 && totalMemoryMb <= 8192;
  return PERFORMANCE_MODS.filter((m) => {
    if (!preset.tiers.includes(m.tier)) return false;
    if (m.projectType !== "shader") return true;
    if (!preset.shaders) return false;
    if (!m.hardware) return true;
    return lowEnd ? m.hardware === "low" : m.hardware === "high";
  });
}

export interface PerformancePlan {
  preset: PresetId;
  ramMinMb: number;
  ramMaxMb: number;
  jvmArgs: string;
  width: number;
  height: number;
  fullscreen: boolean;
  launchBehavior: LaunchBehavior;
  /** Max heap this machine should ever hand to Minecraft. */
  safeCeilingMb: number;
}

function roundTo256(mb: number): number {
  return Math.max(512, Math.round(mb / 256) * 256);
}

/** Leave at least ~2 GB (or 35% on small machines) for the OS and everything else. */
export function safeCeilingMb(totalMemoryMb: number): number {
  const total = totalMemoryMb > 0 ? totalMemoryMb : 8192;
  const reserve = 2048;
  const ceiling = Math.max(1024, total - reserve);
  return roundTo256(Math.min(ceiling, Math.floor(total * 0.62)));
}

export function planForPreset(presetId: PresetId, totalMemoryMb: number): PerformancePlan {
  const preset = PRESET_BY_ID[presetId];
  const total = totalMemoryMb > 0 ? totalMemoryMb : 8192;
  const ceiling = safeCeilingMb(total);
  // Size to the machine directly: share first, then the preset's bounds and
  // the safe ceiling, rounded to a clean 256 MB step.
  const raw = Math.min(preset.ramMax, Math.max(preset.ramMin, total * preset.ramShare));
  const ramMax = roundTo256(Math.min(raw, ceiling));
  const ramMin = Math.min(ramMax, roundTo256(Math.min(1024, preset.ramMin, ramMax - 512)));
  return {
    preset: presetId,
    ramMinMb: Math.max(512, Math.min(ramMin, ramMax)),
    ramMaxMb: ramMax,
    jvmArgs: preset.jvmArgs,
    width: preset.width,
    height: preset.height,
    fullscreen: preset.fullscreen,
    launchBehavior: preset.launchBehavior,
    safeCeilingMb: ceiling,
  };
}

/** Matches a settings snapshot to the closest preset so the UI can highlight
 * whichever one the current heap + window most resemble. */
export function inferPreset(ramMaxMb: number, ramMinMb: number, jvmArgs: string): PresetId | null {
  const args = jvmArgs.trim();
  const exact = PERFORMANCE_PRESETS.find((p) => p.jvmArgs === args);
  if (exact) return exact.id;
  if (!args) return null;
  if (/G1HeapRegionSize=32M|G1NewSizePercent=35/.test(args) && ramMaxMb >= 4096) return "cinematic";
  if (/G1HeapRegionSize=4M/.test(args) && ramMaxMb <= 3072) return "ironbound";
  if (/G1MaxNewSizePercent=40|AlwaysPreTouch/.test(args) && ramMaxMb >= 3072) return "turbo";
  if (/G1ReservePercent=20/.test(args)) return "balanced";
  if (/DisableExplicitGC/.test(args) || ramMaxMb <= 2048) return "potato";
  void ramMinMb;
  return null;
}

export function formatMb(mb: number): string {
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  return `${mb} MB`;
}
