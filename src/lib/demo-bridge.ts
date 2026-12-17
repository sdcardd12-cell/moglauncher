/**
 * Browser preview bridge (`npm run dev:web`).
 *
 * Tauri's `invoke` only exists inside the desktop shell. So the UI can be
 * developed, tested and screenshotted in an ordinary browser, this module
 * installs a `window.mog` that behaves like the Rust backend: state persists
 * in localStorage, the Modrinth catalogue is a small built-in fixture, and
 * the Ironbound / Performance flows work end to end without touching disk.
 *
 * It is only loaded when `__TAURI_INTERNALS__` is missing (see `main.tsx`).
 */
import type { MogApi } from "../types/global";
import type {
  Account,
  AppInfo,
  BrowseCategory,
  BrowseSearchFilters,
  BrowseSource,
  ContentItem,
  ContentKind,
  DownloadProgressPayload,
  FileItem,
  IronboundConfig,
  IronboundStatus,
  LaunchBehavior,
  LoaderType,
  ModrinthSearchPage,
  ModrinthSearchResult,
  ModrinthVersion,
  MogSettings,
  Profile,
  ProfileSettingsPatch,
  QuickPlayTarget,
  ServerConfig,
  ServerPingResult,
  StorageUsage,
  ThemeName,
  VersionEntry,
  WorldEntry,
} from "../../shared/ipc-types";
import { clampConfig, DEFAULT_IRONBOUND_CONFIG, IRONBOUND_MC_VERSION, IRONBOUND_VERSION } from "./ironbound";
import { LEGAL_VERSION } from "./legal";

const STORAGE_KEY = "mog.demo.v3";
const APP_VERSION = "0.1.0";
const CHANNEL = "Forge";

/* ------------------------------------------------------------------ helpers */

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function offlineUuid(name: string): string {
  let hash = 0x811c9dc5;
  const input = `OfflinePlayer:${name}`;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  let out = "";
  let state = hash || 0x12345678;
  for (let i = 0; i < 32; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    out += "0123456789abcdef"[(state >>> 28) & 0xf];
  }
  return out;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function baseGameDirectory(): string {
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "C:\\Users\\Player\\AppData\\Roaming\\craft.mog.launcher\\minecraft";
  if (/Mac/i.test(ua)) return "/Users/player/Library/Application Support/craft.mog.launcher/minecraft";
  return "/home/player/.local/share/craft.mog.launcher/minecraft";
}

/* ----------------------------------------------------------- seeded fixtures */

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

interface CatalogProject {
  id: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  category: BrowseCategory;
  downloads: number;
  follows: number;
  color: number;
  categories: string[];
  modifiedDaysAgo: number;
  /** Fabric build version string for 1.21.1, used by the Performance Lab. */
  build?: string;
  sizeKb?: number;
}

const CATALOG: CatalogProject[] = [
  {
    id: "aANgFDaU",
    slug: "sodium",
    title: "Sodium",
    description: "The fastest and most compatible rendering optimization mod for Minecraft. Rewrites chunk rendering for huge FPS gains.",
    author: "CaffeineMC",
    category: "mod",
    downloads: 182_400_000,
    follows: 31_200,
    color: 0x38bdf8,
    categories: ["fabric", "quilt", "optimization"],
    modifiedDaysAgo: 2,
    build: "0.6.13+mc1.21.1",
    sizeKb: 1024,
  },
  {
    id: "gvQqBUqZ",
    slug: "lithium",
    title: "Lithium",
    description: "No-compromises game logic and server optimization mod: ticks, entity physics and block updates, without changing vanilla behavior.",
    author: "CaffeineMC",
    category: "mod",
    downloads: 94_100_000,
    follows: 19_800,
    color: 0xa78bfa,
    categories: ["fabric", "quilt", "optimization"],
    modifiedDaysAgo: 4,
    build: "0.14.7+mc1.21.1",
    sizeKb: 712,
  },
  {
    id: "uXXizFIs",
    slug: "ferrite-core",
    title: "FerriteCore",
    description: "Memory usage optimizations for Minecraft: cuts redundant object overhead in block states, models and textures.",
    author: "malte0811",
    category: "mod",
    downloads: 61_300_000,
    follows: 11_400,
    color: 0xf472b6,
    categories: ["fabric", "forge", "neoforge", "optimization"],
    modifiedDaysAgo: 11,
    build: "7.0.2",
    sizeKb: 188,
  },
  {
    id: "5ZwdcRci",
    slug: "immediatelyfast",
    title: "ImmediatelyFast",
    description: "Batches immediate-mode rendering for GUIs, text and entities, dramatically improving FPS when many HUD elements are visible.",
    author: "RaphiMC",
    category: "mod",
    downloads: 48_900_000,
    follows: 8_700,
    color: 0xfacc15,
    categories: ["fabric", "quilt", "optimization"],
    modifiedDaysAgo: 6,
    build: "1.5.4+1.21.1",
    sizeKb: 422,
  },
  {
    id: "NNAgCjsB",
    slug: "entityculling",
    title: "EntityCulling",
    description: "Uses async path-tracing to skip rendering entities and block entities you cannot see. Free frames in caves and crowded servers.",
    author: "tr7zw",
    category: "mod",
    downloads: 73_800_000,
    follows: 13_100,
    color: 0x34d399,
    categories: ["fabric", "forge", "neoforge", "optimization"],
    modifiedDaysAgo: 8,
    build: "1.6.6",
    sizeKb: 296,
  },
  {
    id: "nmDcB62a",
    slug: "modernfix",
    title: "ModernFix",
    description: "All-in-one mod that improves performance, reduces memory usage and speeds up loading times, while fixing several Fabric rough edges.",
    author: "embeddedt",
    category: "mod",
    downloads: 39_200_000,
    follows: 6_300,
    color: 0xfb923c,
    categories: ["fabric", "forge", "neoforge", "optimization"],
    modifiedDaysAgo: 3,
    build: "5.19.4+mc1.21.1",
    sizeKb: 954,
  },
  {
    id: "YL57xq9U",
    slug: "iris",
    title: "Iris Shaders",
    description: "A modern shaders mod intended to be compatible with existing OptiFine shader packs. Runs on top of Sodium with far better frame times.",
    author: "IrisShaders",
    category: "mod",
    downloads: 88_600_000,
    follows: 17_900,
    color: 0xf59e0b,
    categories: ["fabric", "quilt", "neoforge", "shaders"],
    modifiedDaysAgo: 5,
    build: "1.8.1+mc1.21.1",
    sizeKb: 2_280,
  },
  {
    id: "5uyLAeYv",
    slug: "sodium-extra",
    title: "Sodium Extra",
    description: "Adds the visual toggles Sodium leaves out: fog, particles, animations, clouds and more, so every setup can be tuned.",
    author: "FlashyReese",
    category: "mod",
    downloads: 41_500_000,
    follows: 7_200,
    color: 0x60a5fa,
    categories: ["fabric", "quilt", "optimization"],
    modifiedDaysAgo: 9,
    build: "0.6.1+mc1.21.1",
    sizeKb: 318,
  },
  {
    id: "P7dR8mSH",
    slug: "fabric-api",
    title: "Fabric API",
    description: "Lightweight and modular API providing common hooks and intercompatibility measures used by most Fabric mods.",
    author: "FabricMC",
    category: "mod",
    downloads: 312_000_000,
    follows: 42_000,
    color: 0xd6b98a,
    categories: ["fabric", "quilt", "library"],
    modifiedDaysAgo: 1,
    build: "0.115.1+1.21.1",
    sizeKb: 2_050,
  },
  {
    id: "mOgUt4GM",
    slug: "modmenu",
    title: "Mod Menu",
    description: "Adds a screen to view the mods installed and configure them from the title screen. Essential companion for Fabric setups.",
    author: "Prospector",
    category: "mod",
    downloads: 126_000_000,
    follows: 21_000,
    color: 0x818cf8,
    categories: ["fabric", "quilt", "utility"],
    modifiedDaysAgo: 7,
    build: "11.0.3",
    sizeKb: 214,
  },
  {
    id: "XaDC51sE",
    slug: "distant-horizons",
    title: "Distant Horizons",
    description: "Lets you see the world beyond the normal render distance with Level-of-Detail terrain, for huge vistas at a fraction of the cost.",
    author: "jeseibel",
    category: "mod",
    downloads: 18_400_000,
    follows: 4_900,
    color: 0x22d3ee,
    categories: ["fabric", "neoforge", "visual"],
    modifiedDaysAgo: 12,
    build: "2.3.4-b",
    sizeKb: 3_640,
  },
  {
    id: "9eGKb6K1",
    slug: "simple-voice-chat",
    title: "Simple Voice Chat",
    description: "A working voice chat mod for proximity chat, group chats and more on Fabric, Forge and NeoForge servers.",
    author: "henkelmax",
    category: "mod",
    downloads: 34_900_000,
    follows: 5_800,
    color: 0x4ade80,
    categories: ["fabric", "forge", "neoforge", "social"],
    modifiedDaysAgo: 4,
    build: "2.5.28",
    sizeKb: 4_120,
  },
  {
    id: "nBjCZFsg",
    slug: "xaeros-minimap",
    title: "Xaero's Minimap",
    description: "A clean, fast minimap with waypoints, entity radar and cave mode. Works in singleplayer and on servers.",
    author: "xaero96",
    category: "mod",
    downloads: 57_200_000,
    follows: 9_400,
    color: 0xf87171,
    categories: ["fabric", "forge", "utility"],
    modifiedDaysAgo: 6,
    build: "25.2.0",
    sizeKb: 1_840,
  },
  {
    id: "1KVo5zza",
    slug: "fabulously-optimized",
    title: "Fabulously Optimized",
    description: "A simple Fabric modpack with all the performance and quality-of-life mods you need, preconfigured and ready to play.",
    author: "Robotkoer",
    category: "modpack",
    downloads: 26_800_000,
    follows: 8_900,
    color: 0xfbbf24,
    categories: ["fabric", "quilt", "optimization"],
    modifiedDaysAgo: 2,
  },
  {
    id: "sPvQZk3L",
    slug: "simply-optimized",
    title: "Simply Optimized",
    description: "A minimal Fabric modpack focused purely on FPS and load times. No content changes, just the best performance mods tuned together.",
    author: "SO-Community",
    category: "modpack",
    downloads: 9_700_000,
    follows: 3_100,
    color: 0x38bdf8,
    categories: ["fabric", "optimization"],
    modifiedDaysAgo: 5,
  },
  {
    id: "sh2mk3uP",
    slug: "makeup-ultra-fast-shaders",
    title: "MakeUp Ultra Fast Shaders",
    description: "A featherweight shader pack for integrated graphics: soft shadows, waving plants and warm light at a fraction of the GPU cost.",
    author: "EnderNon",
    category: "shader",
    downloads: 18_900_000,
    follows: 5_400,
    color: 0xfda4af,
    categories: ["iris", "optifine", "shaders", "low-end"],
    modifiedDaysAgo: 21,
  },
  {
    id: "sh1rr1eP",
    slug: "complementary-reimagined",
    title: "Complementary Shaders - Reimagined",
    description: "A well-balanced shader pack with clean lighting, soft shadows and great performance. Recommended for Cinematic setups.",
    author: "EminGT",
    category: "shader",
    downloads: 44_300_000,
    follows: 12_700,
    color: 0xfb923c,
    categories: ["iris", "optifine", "shaders"],
    modifiedDaysAgo: 14,
  },
  {
    id: "rp4k1n3S",
    slug: "fresh-animations",
    title: "Fresh Animations",
    description: "Makes Minecraft mobs feel alive with expressive, smooth animations while keeping the vanilla art style.",
    author: "FreshLX",
    category: "resourcepack",
    downloads: 23_100_000,
    follows: 10_200,
    color: 0x4ade80,
    categories: ["realistic", "entities"],
    modifiedDaysAgo: 16,
  },
  {
    id: "dp7c0u1N",
    slug: "terralith",
    title: "Terralith",
    description: "Overhauls the overworld with over 85 new biomes built from vanilla blocks - dramatic terrain that still feels like Minecraft.",
    author: "Stardust Labs",
    category: "datapack",
    downloads: 31_200_000,
    follows: 11_600,
    color: 0x2dd4bf,
    categories: ["worldgen", "adventure"],
    modifiedDaysAgo: 10,
  },
];

const PROJECT_INDEX = new Map(CATALOG.map((p) => [p.slug, p]));

function buildVersions(project: CatalogProject): ModrinthVersion[] {
  const today = Date.now();
  if (project.build) {
    const loaderList = project.categories.includes("fabric") ? ["fabric", "quilt"] : ["fabric"];
    return [
      {
        id: `${project.id}-v2`,
        name: `${project.title} ${project.build}`,
        versionNumber: project.build,
        versionType: "release",
        datePublished: new Date(today - project.modifiedDaysAgo * DAY).toISOString(),
        downloads: Math.round(project.downloads * 0.08),
        gameVersions: ["1.21.1", "1.21", "1.20.6", "1.20.1"],
        loaders: loaderList,
        files: [
          {
            url: `https://cdn.modrinth.com/data/${project.id}/versions/demo/${project.slug}-${project.build}.jar`,
            filename: `${project.slug}-${project.build}.jar`,
            primary: true,
            size: (project.sizeKb ?? 500) * 1024,
          },
        ],
      },
      {
        id: `${project.id}-v1`,
        name: `${project.title} ${project.build} (1.20.1)`,
        versionNumber: `${project.build}-legacy`,
        versionType: "beta",
        datePublished: new Date(today - (project.modifiedDaysAgo + 60) * DAY).toISOString(),
        downloads: Math.round(project.downloads * 0.02),
        gameVersions: ["1.20.1", "1.20"],
        loaders: loaderList,
        files: [
          {
            url: `https://cdn.modrinth.com/data/${project.id}/versions/demo/legacy/${project.slug}-legacy.jar`,
            filename: `${project.slug}-legacy.jar`,
            primary: true,
            size: (project.sizeKb ?? 500) * 1024,
          },
        ],
      },
    ];
  }
  return [
    {
      id: `${project.id}-v1`,
      name: `${project.title} 1.0`,
      versionNumber: project.category === "modpack" ? "1.4.2" : project.category === "shader" ? "r5.3" : "1.21.x-1.0",
      versionType: "release",
      datePublished: new Date(today - project.modifiedDaysAgo * DAY).toISOString(),
      downloads: Math.round(project.downloads * 0.05),
      gameVersions: ["1.21.1", "1.21.4", "1.20.1"],
      loaders: ["fabric", "iris", "minecraft"],
      files: [
        {
          url: `https://cdn.modrinth.com/data/${project.id}/versions/demo/${project.slug}-1.0.zip`,
          filename: `${project.slug}-1.0.zip`,
          primary: true,
          size: 1_250 * 1024,
        },
      ],
    },
  ];
}

const POPULAR_RELEASES = [
  "1.21.6",
  "1.21.5",
  "1.21.4",
  "1.21.1",
  "1.20.6",
  "1.20.4",
  "1.20.1",
  "1.19.4",
  "1.18.2",
  "1.16.5",
  "1.12.2",
  "1.8.9",
];

/* -------------------------------------------------------------------- state */

interface InstalledEntry {
  filename: string;
  sizeKb: number;
  enabled: boolean;
  installedAt: number;
}

interface MiningState {
  installed: boolean;
  config: IronboundConfig;
}

interface DemoState {
  settings: MogSettings;
  profiles: Profile[];
  installed: Record<string, Partial<Record<BrowseCategory, InstalledEntry[]>>>;
  mining: Record<string, MiningState>;
  /** Instance id -> active Iris shader pack filename. */
  activeShader?: Record<string, string>;
  /** Instance id -> last Performance Lab graphics preset applied. */
  graphics?: Record<string, string>;
}

function defaultSettings(): MogSettings {
  const now = Date.now();
  const account: Account = {
    name: "MogMiner",
    uuid: offlineUuid("MogMiner"),
    accessToken: "0",
    authMode: "offline",
    lastUsedAt: now,
  };
  let theme: ThemeName = "dark";
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "dark" || saved === "light" || saved === "blue" || saved === "green") theme = saved;
  } catch {
    /* ignore */
  }
  const servers: ServerConfig[] = [
    { id: "srv-mog", name: "MogCraft SMP", address: "play.mogcraft.example", isPrimary: true, loader: "fabric", version: "1.21.1" },
    { id: "srv-build", name: "Builders' Guild", address: "build.mogcraft.example", isPrimary: false, loader: "vanilla", version: "1.21.4" },
  ];
  return {
    authMode: "offline",
    offlineUsername: "MogMiner",
    account,
    accounts: [account],
    gameDirectory: baseGameDirectory(),
    selectedVersion: "1.21.1",
    selectedLoader: "fabric",
    javaPath: "",
    ramMinMb: 1024,
    ramMaxMb: 3072,
    jvmArgs: "",
    showSnapshots: false,
    showOldVersions: false,
    windowWidth: 1280,
    windowHeight: 720,
    servers,
    newsFeedUrl: null,
    theme,
    discordRpcEnabled: false,
    termsAcceptedVersion: LEGAL_VERSION,
    termsAcceptedAt: now - 12 * DAY,
    customResolution: true,
    fullscreen: false,
    launchBehavior: "minimize",
    reduceMotion: false,
    uiScale: 100,
    accentColor: null,
  };
}

function defaultProfiles(): Profile[] {
  const now = Date.now();
  return [
    {
      id: "fabric-1.21.1",
      name: "Ironbound Survival",
      loader: "fabric",
      version: "1.21.1",
      createdAt: now - 26 * DAY,
      lastPlayedAt: now - 5 * HOUR,
      ramMinMb: null,
      ramMaxMb: null,
      jvmArgs: null,
      installed: true,
      playtimeMs: 63_120_000,
      javaPath: null,
    },
    {
      id: "vanilla-1.21.4",
      name: "Vanilla 1.21.4",
      loader: "vanilla",
      version: "1.21.4",
      createdAt: now - 18 * DAY,
      lastPlayedAt: now - 2 * DAY,
      ramMinMb: 1024,
      ramMaxMb: 2048,
      jvmArgs: null,
      installed: true,
      playtimeMs: 12_600_000,
      javaPath: null,
    },
    {
      id: "fabric-1.20.1",
      name: "Fabric 1.20.1",
      loader: "fabric",
      version: "1.20.1",
      createdAt: now - 9 * DAY,
      lastPlayedAt: null,
      ramMinMb: null,
      ramMaxMb: null,
      jvmArgs: null,
      installed: false,
      playtimeMs: 0,
      javaPath: null,
    },
  ];
}

function defaultState(): DemoState {
  return {
    settings: defaultSettings(),
    profiles: defaultProfiles(),
    installed: {
      "fabric-1.21.1": {
        mod: [
          { filename: "sodium-0.6.13+mc1.21.1.jar", sizeKb: 1024, enabled: true, installedAt: Date.now() - 3 * DAY },
          { filename: "lithium-0.14.7+mc1.21.1.jar", sizeKb: 712, enabled: true, installedAt: Date.now() - 3 * DAY },
        ],
      },
    },
    mining: {
      "fabric-1.21.1": { installed: true, config: { ...DEFAULT_IRONBOUND_CONFIG } },
    },
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemoState>;
      const base = defaultState();
      const settings = { ...base.settings, ...(parsed.settings ?? {}) };
      // Always keep the demo usable after a schema tweak: legal version is
      // taken from the running build so the consent screen doesn't block.
      settings.termsAcceptedVersion = LEGAL_VERSION;
      if (!settings.accounts?.length) {
        settings.accounts = base.settings.accounts;
        settings.account = base.settings.account;
      }
      return {
        settings,
        profiles: Array.isArray(parsed.profiles) ? parsed.profiles : base.profiles,
        installed: parsed.installed ?? base.installed,
        mining: parsed.mining ?? base.mining,
      };
    }
  } catch {
    /* corrupted storage falls through to defaults */
  }
  return defaultState();
}

let state: DemoState = loadState();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full / blocked - state still lives for this page load */
  }
}

function touchSettings(mutator: (draft: MogSettings) => void): MogSettings {
  mutator(state.settings);
  persist();
  return clone(state.settings);
}

function profileById(id: string): Profile {
  const found = state.profiles.find((p) => p.id === id);
  if (!found) throw new Error(`No instance with id ${id}.`);
  return found;
}

function profileName(loader: LoaderType, version: string): string {
  return `${loader === "vanilla" ? "Vanilla" : loader === "fabric" ? "Fabric" : "Forge"} ${version}`;
}

function ensureProfilesForVersion(version: string) {
  for (const loader of ["vanilla", "fabric", "forge"] as LoaderType[]) {
    const id = `${loader}-${slugify(version)}`;
    if (!state.profiles.some((p) => p.id === id)) {
      state.profiles.push({
        id,
        name: profileName(loader, version),
        loader,
        version,
        createdAt: Date.now(),
        lastPlayedAt: null,
        ramMinMb: null,
        ramMaxMb: null,
        jvmArgs: null,
        installed: false,
        playtimeMs: 0,
        javaPath: null,
      });
    }
  }
}

/* ----------------------------------------------------------------- listeners */

type Listener<T> = (payload: T) => void;

function channel<T>() {
  const listeners = new Set<Listener<T>>();
  return {
    on(listener: Listener<T>) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    emit(payload: T) {
      listeners.forEach((listener) => {
        try {
          listener(payload);
        } catch (err) {
          console.error("[demo-bridge] listener failed", err);
        }
      });
    },
  };
}

const playStatus = channel<string>();
const playProgress = channel<{ phase: string; task: number; total: number }>();
const playLog = channel<string>();
const playClose = channel<number>();
const downloadProgress = channel<DownloadProgressPayload>();
const installStatus = channel<string>();
let demoGameRunning = false;

async function runDemoDownload(taskId: string, filename: string, sizeKb: number) {
  const steps = 6;
  for (let step = 1; step <= steps; step += 1) {
    downloadProgress.emit({
      taskId,
      status: step === 1 ? `Downloading ${filename}...` : `Downloading ${filename} (${Math.round((step / steps) * 100)}%)`,
      done: Math.round((sizeKb * 1024 * step) / steps),
      total: sizeKb * 1024,
      unit: "bytes",
    });
    await sleep(90);
  }
  installStatus.emit(`Installed ${filename}`);
}

/* ------------------------------------------------------------------ catalogue */

function toSearchResult(project: CatalogProject, source: BrowseSource): ModrinthSearchResult {
  const path =
    project.category === "modpack" ? "modpack" : project.category === "mod" ? "mod" : `resourcepack`;
  const pageUrl =
    source === "curseforge"
      ? `https://www.curseforge.com/minecraft/${project.category === "mod" ? "mc-mods" : project.category === "modpack" ? "modpacks" : project.category === "shader" ? "shaders" : "texture-packs"}/${project.slug}`
      : `https://modrinth.com/${path}/${project.slug}`;
  return {
    id: project.id,
    source,
    pageUrl,
    slug: project.slug,
    title: project.title,
    description: project.description,
    iconUrl: null,
    downloads: project.downloads,
    author: project.author,
    category: project.category,
    follows: project.follows,
    dateModified: new Date(Date.now() - project.modifiedDaysAgo * DAY).toISOString(),
    categories: project.categories,
    latestGameVersion: "1.21.1",
    featuredImage: null,
    color: project.color,
  };
}

function searchCatalog(
  query: string,
  category: BrowseCategory,
  offset = 0,
  filters: BrowseSearchFilters = {},
  source: BrowseSource = "modrinth",
): ModrinthSearchPage {
  const q = query.trim().toLowerCase();
  let results = CATALOG.filter((p) => p.category === category);
  if (q) {
    const terms = q.split(/\s+/);
    results = results.filter((p) => {
      const haystack = `${p.title} ${p.slug} ${p.description} ${p.author} ${p.categories.join(" ")}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    });
  }
  if (filters.loader && (category === "mod" || category === "modpack")) {
    results = results.filter((p) => p.categories.includes(filters.loader!));
  }
  if (filters.gameVersion) {
    results = results.filter((p) => buildVersions(p).some((v) => v.gameVersions.includes(filters.gameVersion!)));
  }
  const sort = filters.sort ?? "relevance";
  if (sort === "downloads") results = [...results].sort((a, b) => b.downloads - a.downloads);
  else if (sort === "follows") results = [...results].sort((a, b) => b.follows - a.follows);
  else if (sort === "newest") results = [...results].sort((a, b) => a.modifiedDaysAgo - b.modifiedDaysAgo);
  else if (sort === "updated") results = [...results].sort((a, b) => a.modifiedDaysAgo - b.modifiedDaysAgo);
  const limit = 12;
  return {
    results: results.slice(offset, offset + limit).map((p) => toSearchResult(p, source)),
    totalHits: results.length,
    offset,
    limit,
  };
}

/* ------------------------------------------------------------------ mining */

function miningSupport(profile: Profile): { supported: boolean; note: string } {
  if (profile.loader === "fabric" && profile.version === IRONBOUND_MC_VERSION) {
    return { supported: true, note: "" };
  }
  const label = profile.loader === "vanilla" ? "Vanilla" : profile.loader === "fabric" ? "Fabric" : "Forge";
  return {
    supported: false,
    note: `Ironbound ${IRONBOUND_VERSION} is built for Fabric on Minecraft ${IRONBOUND_MC_VERSION}. This instance is ${label} ${profile.version} - create or pick a Fabric ${IRONBOUND_MC_VERSION} instance to use it.`,
  };
}

function miningStatus(profileId: string): IronboundStatus {
  const profile = profileById(profileId);
  const { supported, note } = miningSupport(profile);
  const entry = state.mining[profileId];
  return {
    profileId,
    installed: Boolean(entry?.installed),
    version: entry?.installed ? IRONBOUND_VERSION : null,
    supported,
    note,
    config: clampConfig(entry?.config ?? DEFAULT_IRONBOUND_CONFIG),
  };
}

/* -------------------------------------------------------------------- bridge */

function buildApi(): MogApi {
  const api: MogApi = {
    settings: {
      get: async () => clone(state.settings),
      update: async (partial) => touchSettings((draft) => Object.assign(draft, partial)),
    },
    auth: {
      loginOffline: async (username) => {
        const name = username.trim();
        if (!name) throw new Error("Enter a username first.");
        if (name.length > 16) throw new Error("Minecraft usernames are at most 16 characters.");
        const account: Account = {
          name,
          uuid: offlineUuid(name),
          accessToken: "0",
          authMode: "offline",
          lastUsedAt: Date.now(),
        };
        return touchSettings((draft) => {
          draft.authMode = "offline";
          draft.offlineUsername = name;
          draft.account = account;
          draft.accounts = [account, ...draft.accounts.filter((a) => !(a.uuid === account.uuid && a.authMode === "offline"))];
        });
      },
      loginMicrosoft: async () => {
        throw new Error(
          "Microsoft sign-in isn't configured in this preview build. The desktop app enables it when built with a MogCraft Azure client id - offline mode still works here.",
        );
      },
    },
    accounts: {
      list: async () =>
        clone([...state.settings.accounts].sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))),
      select: async (uuid, authMode) => {
        const target = state.settings.accounts.find((a) => a.uuid === uuid && a.authMode === authMode);
        if (!target) throw new Error("That account is no longer saved.");
        return touchSettings((draft) => {
          target.lastUsedAt = Date.now();
          draft.account = { ...target, lastUsedAt: target.lastUsedAt };
          draft.authMode = target.authMode;
          if (target.authMode === "offline") draft.offlineUsername = target.name;
        });
      },
      remove: async (uuid, authMode) => {
        return touchSettings((draft) => {
          draft.accounts = draft.accounts.filter((a) => !(a.uuid === uuid && a.authMode === authMode));
          if (draft.account && draft.account.uuid === uuid && draft.account.authMode === authMode) {
            const next = [...draft.accounts].sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))[0] ?? null;
            draft.account = next;
            if (next) {
              draft.authMode = next.authMode;
              if (next.authMode === "offline") draft.offlineUsername = next.name;
            }
          }
        });
      },
      refresh: async () => clone(state.settings),
    },
    versions: {
      list: async (showSnapshots, showOldVersions) => {
        const installed = new Set(state.profiles.filter((p) => p.installed).map((p) => p.version));
        const releases: VersionEntry[] = POPULAR_RELEASES.map((id, index) => ({
          id,
          type: "release",
          releaseTime: new Date(Date.UTC(2026, 5, 17) - index * 47 * DAY).toISOString(),
          installed: installed.has(id),
        }));
        if (showSnapshots) {
          releases.unshift({
            id: "25w46a",
            type: "snapshot",
            releaseTime: new Date(Date.now() - 2 * DAY).toISOString(),
            installed: false,
          });
        }
        if (showOldVersions) {
          releases.push(
            { id: "b1.7.3", type: "old_beta", releaseTime: "2011-07-08T00:00:00Z", installed: false },
            { id: "a1.2.6", type: "old_alpha", releaseTime: "2010-12-02T00:00:00Z", installed: false },
          );
        }
        return releases;
      },
    },
    servers: {
      list: async () => clone(state.settings.servers),
      ping: async (address): Promise<ServerPingResult> => {
        await sleep(180);
        return {
          online: true,
          players: { online: 37, max: 100 },
          motd: `§6MogCraft§r §7SMP §8· §a${address}`,
          pingMs: 24,
        };
      },
      add: async (entry) => {
        const server: ServerConfig = {
          ...entry,
          id: `srv-${Date.now().toString(36)}`,
          isPrimary: state.settings.servers.length === 0,
        };
        return clone(touchSettings((draft) => void (draft.servers = [...draft.servers, server])).servers);
      },
      remove: async (id) =>
        clone(touchSettings((draft) => void (draft.servers = draft.servers.filter((s) => s.id !== id))).servers),
      setPrimary: async (id) =>
        clone(
          touchSettings((draft) => {
            draft.servers = draft.servers.map((s) => ({ ...s, isPrimary: s.id === id }));
          }).servers,
        ),
    },
    worlds: { list: async () => [] },
    browse: {
      search: async (query, category, offset = 0, filters = {}, source = "modrinth") => {
        await sleep(140);
        return searchCatalog(query, category, offset, filters, source);
      },
      getVersions: async (projectId) => {
        await sleep(90);
        const project = CATALOG.find((p) => p.id === projectId) ?? CATALOG.find((p) => p.slug === projectId);
        return project ? buildVersions(project) : [];
      },
      installFile: async (profileId, category, fileUrl, filename, taskId) => {
        profileById(profileId);
        const sizeKb = Math.max(64, Math.round(fileUrl.length % 1800) + 96);
        if (taskId) await runDemoDownload(taskId, filename, sizeKb);
        else await sleep(250);
        const bucket = (state.installed[profileId] ??= {});
        const list = (bucket[category] ??= []);
        if (!list.some((entry) => entry.filename === filename)) {
          list.push({ filename, sizeKb, enabled: true, installedAt: Date.now() });
        }
        persist();
      },
      installModpack: async (_mrpackUrl, displayName, taskId) => {
        const name = displayName.trim() || "Modpack";
        const id = `modpack-${slugify(name)}-${Date.now().toString(36).slice(-4)}`;
        if (taskId) await runDemoDownload(taskId, `${slugify(name)}.mrpack`, 8400);
        state.profiles.push({
          id,
          name,
          loader: "fabric",
          version: "1.21.1",
          createdAt: Date.now(),
          lastPlayedAt: null,
          ramMinMb: null,
          ramMaxMb: null,
          jvmArgs: null,
          installed: true,
          playtimeMs: 0,
          javaPath: null,
        });
        persist();
        return { profileId: id, profileName: name };
      },
      importModpackFromFile: async (filePath, taskId) => {
        const base = filePath.split(/[\\/]/).pop()?.replace(/\.(mrpack|zip)$/i, "") || "Imported modpack";
        return api.browse.installModpack(filePath, base, taskId);
      },
      onInstallStatus: (cb) => installStatus.on(cb),
      onDownloadProgress: (cb) => downloadProgress.on(cb),
      listInstalled: async (profileId, category) =>
        (state.installed[profileId]?.[category] ?? []).map((entry) => ({ filename: entry.filename, sizeKb: entry.sizeKb })),
      removeInstalled: async (profileId, category, filename) => {
        const list = state.installed[profileId]?.[category];
        if (list) {
          state.installed[profileId]![category] = list.filter((entry) => entry.filename !== filename);
          persist();
        }
      },
    },
    importer: {
      // Browser preview: nothing exists on disk, so show one believable
      // instance per source to exercise the import UI end to end.
      scan: async (source) =>
        source === "minecraft"
          ? []
          : [
              {
                source,
                name: source === "prism" ? "Fabulously Optimized" : source === "modrinth" ? "Cobblemon" : "Survival 1.21",
                gameDir: `/Users/demo/${source}/instances/example`,
                minecraftVersion: "1.21.1",
                loader: "fabric",
                loaderLabel: "Fabric",
                loaderVersion: "0.16.9",
                modCount: source === "prism" ? 42 : 7,
                hasSaves: true,
                lastPlayedAt: Date.now() - 86400000,
                unsupportedReason: null,
              },
            ],
      importInstance: async (instance) => {
        const id = `import-${slugify(instance.name)}-${Date.now().toString(36).slice(-4)}`;
        state.profiles.push({
          id,
          name: instance.name,
          loader: instance.loader ?? "fabric",
          version: instance.minecraftVersion || "1.21.1",
          createdAt: Date.now(),
          lastPlayedAt: null,
          ramMinMb: null,
          ramMaxMb: null,
          jvmArgs: null,
          installed: false,
          playtimeMs: 0,
          javaPath: null,
        });
        persist();
        return { profileId: id, profileName: instance.name };
      },
    },
    news: {
      get: async () => [
        {
          title: "Ironbound 0.1 is live",
          body: "One strike, the whole vein. Ironbound adds connected-ore vein mining, honest durability wear, smarter iron yield and an ore magnet - with every number tunable from the new Ironbound tab.",
          date: new Date(Date.now() - 2 * DAY).toISOString(),
        },
        {
          title: "Performance Lab: four tiers, zero guesswork",
          body: "Potato, Balanced, Turbo and Cinematic now plan your heap, JVM flags, window size and Fabric mod stack against the RAM this machine actually has.",
          date: new Date(Date.now() - 5 * DAY).toISOString(),
        },
        {
          title: "MogLauncher Forge 0.1",
          body: "A faster, sharper launcher for Minecraft: Java Edition. Local-first, no telemetry, and built on the open-source Amethyst Launcher foundation.",
          date: new Date(Date.now() - 9 * DAY).toISOString(),
        },
      ],
      getSocialLinks: async () => ({ modrinth: "", discord: "", twitter: "", youtube: "", reddit: "" }),
    },
    remote: {
      getConfig: async () => ({
        socialLinks: null,
        announcement: "",
        announcementLevel: "",
        maintenance: false,
        maintenanceMessage: "",
      }),
    },
    shell: {
      openExternal: async (url) => {
        if (/^https?:\/\//i.test(url)) window.open(url, "_blank", "noopener,noreferrer");
      },
    },
    profiles: {
      list: async () => clone(state.profiles),
      create: async (loader, version) => {
        const id = `${loader}-${slugify(version)}`;
        const existing = state.profiles.find((p) => p.id === id);
        if (existing) return clone(existing);
        const created: Profile = {
          id,
          name: profileName(loader, version),
          loader,
          version,
          createdAt: Date.now(),
          lastPlayedAt: null,
          ramMinMb: null,
          ramMaxMb: null,
          jvmArgs: null,
          installed: false,
          playtimeMs: 0,
          javaPath: null,
        };
        state.profiles.push(created);
        persist();
        return clone(created);
      },
      rename: async (id, name) => {
        const profile = profileById(id);
        profile.name = name.trim() || profile.name;
        persist();
        return clone(state.profiles);
      },
      remove: async (id) => {
        state.profiles = state.profiles.filter((p) => p.id !== id);
        delete state.installed[id];
        delete state.mining[id];
        persist();
        return clone(state.profiles);
      },
      listMods: async (id) => {
        const profile = profileById(id);
        void profile;
        return [];
      },
      addMods: async () => [],
      removeMod: async () => [],
      toggleMod: async () => [],
      listSaves: async (id) => {
        profileById(id);
        return [
          {
            id: "world-1",
            name: "Ironwood Valley",
            lastPlayed: Date.now() - 7 * HOUR,
            gameMode: "survival",
            hardcore: false,
            versionName: "1.21.1",
            sizeBytes: 73_400_000,
          },
        ];
      },
      openFolder: async () => {},
      openSavesFolder: async () => {},
    },
    instance: {
      updateSettings: async (id, patch: ProfileSettingsPatch) => {
        const profile = profileById(id);
        if (patch.name !== undefined) profile.name = patch.name;
        if (patch.ramMinMb !== undefined) profile.ramMinMb = patch.ramMinMb;
        if (patch.ramMaxMb !== undefined) profile.ramMaxMb = patch.ramMaxMb;
        if (patch.jvmArgs !== undefined) profile.jvmArgs = patch.jvmArgs;
        if (patch.javaPath !== undefined) profile.javaPath = patch.javaPath;
        persist();
        return clone(profile);
      },
      setShader: async (id, filename) => {
        profileById(id);
        const active = (state.activeShader ??= {});
        if (filename) {
          if (filename.includes("/") || filename.includes("\\") || filename.includes("..")) {
            throw new Error(`Invalid shader pack name: ${filename}`);
          }
          active[id] = filename;
        } else {
          delete active[id];
        }
        persist();
      },
      applyGraphics: async (id, preset) => {
        profileById(id);
        if (!["potato", "balanced", "turbo", "cinematic", "ironbound"].includes(preset)) {
          throw new Error(`Unknown performance preset: ${preset}`);
        }
        (state.graphics ??= {})[id] = preset;
        persist();
        return ["graphicsMode", "renderDistance", "simulationDistance", "particles", "ao", "entityShadows", "mipmapLevels", "maxFps", "enableVsync"];
      },
      repair: async () => {
        await sleep(350);
      },
      stats: async (id) => {
        profileById(id);
        const mods = state.installed[id]?.mod?.length ?? 0;
        return {
          mods,
          resourcepacks: state.installed[id]?.resourcepack?.length ?? 0,
          shaderpacks: state.installed[id]?.shader?.length ?? 0,
          datapacks: state.installed[id]?.datapack?.length ?? 0,
          worlds: 1,
          screenshots: 0,
        };
      },
      diskUsage: async (id) => {
        profileById(id);
        return 486_000_000;
      },
      worldSizes: async (id) => {
        profileById(id);
        return { "world-1": 73_400_000 };
      },
      contentIconUrl: () => "",
      listContent: async (id, kind) => {
        profileById(id);
        const category: BrowseCategory | null =
          kind === "mods" ? "mod" : kind === "resourcepacks" ? "resourcepack" : kind === "shaderpacks" ? "shader" : null;
        if (!category) return [];
        const list = state.installed[id]?.[category] ?? [];
        return list.map<ContentItem>((entry) => {
          const slug = entry.filename.replace(/\.jar$/, "").replace(/-\d.*$/, "");
          const project = PROJECT_INDEX.get(slug);
          const modId = slug.split("-").slice(0, 2).join("-");
          return {
            path: entry.filename,
            filename: entry.filename,
            enabled: entry.enabled,
            isDirectory: false,
            sizeBytes: entry.sizeKb * 1024,
            modifiedAt: entry.installedAt,
            modId,
            title: project?.title ?? null,
            version: entry.filename.replace(/^.*?-(\d.*)\.jar$/, "$1") || null,
            description: project?.description ?? null,
            authors: project?.author ?? null,
            hasIcon: false,
            world: null,
          };
        });
      },
      toggleContent: async (id, path, enabled) => {
        const bucket = state.installed[id];
        if (bucket) {
          for (const list of Object.values(bucket)) {
            const entry = list?.find((item) => item.filename === path || item.filename.replace(/\.disabled$/, "") === path);
            if (entry) {
              entry.enabled = enabled;
              entry.filename = enabled ? entry.filename.replace(/\.disabled$/, "") : `${entry.filename.replace(/\.disabled$/, "")}.disabled`;
              persist();
              return entry.filename;
            }
          }
        }
        persist();
        return enabled ? path : `${path}.disabled`;
      },
      deletePaths: async (id, paths) => {
        const bucket = state.installed[id];
        if (bucket) {
          for (const [category, list] of Object.entries(bucket) as [BrowseCategory, InstalledEntry[]][]) {
            bucket[category] = list.filter((entry) => !paths.includes(entry.filename));
          }
        }
        persist();
      },
      addContent: async (id, kind, filePaths, world) => {
        void world;
        const category: BrowseCategory | null =
          kind === "mods" ? "mod" : kind === "resourcepacks" ? "resourcepack" : kind === "shaderpacks" ? "shader" : null;
        if (!category) return 0;
        const bucket = (state.installed[id] ??= {});
        const list = (bucket[category] ??= []);
        for (const filePath of filePaths) {
          const filename = filePath.split(/[\\/]/).pop() || filePath;
          list.push({ filename, sizeKb: 420, enabled: true, installedAt: Date.now() });
        }
        persist();
        return filePaths.length;
      },
      listFiles: async (id, path): Promise<FileItem[]> => {
        profileById(id);
        const now = Date.now();
        if (path) return [];
        return [
          { name: "config", path: "config", isDirectory: true, sizeBytes: null, modifiedAt: now - 2 * HOUR },
          { name: "logs", path: "logs", isDirectory: true, sizeBytes: null, modifiedAt: now - HOUR },
          { name: "mods", path: "mods", isDirectory: true, sizeBytes: null, modifiedAt: now - 3 * DAY },
          { name: "saves", path: "saves", isDirectory: true, sizeBytes: null, modifiedAt: now - 7 * HOUR },
          { name: "options.txt", path: "options.txt", isDirectory: false, sizeBytes: 4820, modifiedAt: now - 6 * HOUR },
        ];
      },
      openPath: async () => {},
      revealPath: async () => {},
      listScreenshots: async (id) => {
        profileById(id);
        return [];
      },
      screenshotUrl: () => "",
      listWorlds: async (id) => {
        profileById(id);
        return api.profiles.listSaves(id);
      },
      deleteWorld: async () => {},
      backupWorld: async (id, worldId) => {
        profileById(id);
        return `backups/${worldId}-backup.zip`;
      },
    },
    play: {
      installAndLaunch: async (versionId, loader, quickPlay?: QuickPlayTarget, profileId?: string) => {
        const loaderType = (loader as LoaderType) ?? "vanilla";
        const id = profileId ?? `${loaderType}-${slugify(versionId)}`;
        ensureProfilesForVersion(versionId);
        let profile = state.profiles.find((p) => p.id === id) ?? state.profiles.find((p) => p.loader === loaderType && p.version === versionId);
        if (profile) profileById(profile.id);
        else {
          profile = (await api.profiles.create(loaderType, versionId)) as Profile;
          profile = state.profiles.find((p) => p.id === profile!.id)!;
        }
        if (demoGameRunning) throw new Error("Minecraft is already running.");
        const target = profile;
        target.lastPlayedAt = Date.now();
        playProgress.emit({ phase: "java", task: 1, total: 4 });
        playStatus.emit("Checking Java runtime...");
        await sleep(260);
        playProgress.emit({ phase: "libraries", task: 2, total: 4 });
        playStatus.emit("Downloading libraries...");
        await sleep(320);
        playProgress.emit({ phase: "assets", task: 3, total: 4 });
        playStatus.emit("Downloading assets...");
        await sleep(320);
        playProgress.emit({ phase: "launch", task: 4, total: 4 });
        target.installed = true;
        persist();
        playLog.emit(`[demo] Launching Minecraft ${versionId} (${loaderType}) for ${state.settings.account?.name ?? "Player"}`);
        if (quickPlay) playLog.emit(`[demo] Quick play: ${quickPlay.type} -> ${quickPlay.target}`);
        playLog.emit("[demo] Sound engine started");
        playLog.emit("[demo] Created: 1024x512x4 minecraft:textures/atlas/blocks.png-atlas");
        playStatus.emit("Minecraft launched (preview mode).");
        demoGameRunning = true;
      },
      stop: async () => {
        if (!demoGameRunning) return false;
        demoGameRunning = false;
        playStatus.emit("Stopping Minecraft...");
        await sleep(300);
        playClose.emit(0);
        return true;
      },
      onStatus: (cb) => playStatus.on(cb),
      onProgress: (cb) => playProgress.on(cb),
      onLog: (cb) => playLog.on(cb),
      onClose: (cb) => playClose.on(cb),
    },
    mods: {
      list: async () => [],
      add: async () => [],
      remove: async () => [],
      toggle: async () => [],
      openFolder: async () => {},
    },
    skins: {
      upload: async () => {},
      uploadData: async () => {},
      lookup: async () => {
        throw new Error("Skin lookup uses Mojang's session servers - sign in with Microsoft in the desktop app.");
      },
      reset: async () => {},
      getOffline: async () => null,
      capes: async () => [],
      setCape: async () => null,
    },
    dialogs: {
      pickFiles: async () => [],
      pickFolder: async () => null,
      pickJava: async () => "/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home/bin/java",
      pickModpackFile: async () => null,
    },
    fs: {
      readFileBase64: async () => {
        throw new Error("File access is only available in the desktop app.");
      },
    },
    mining: {
      defaults: async () => clone(DEFAULT_IRONBOUND_CONFIG),
      status: async (profileId) => miningStatus(profileId),
      saveConfig: async (profileId, config) => {
        profileById(profileId);
        const clamped = clampConfig(config);
        const entry = (state.mining[profileId] ??= { installed: false, config: clamped });
        entry.config = clamped;
        persist();
        return clone(clamped);
      },
      install: async (profileId) => {
        const status = miningStatus(profileId);
        if (!status.supported) throw new Error(status.note);
        await sleep(420);
        const entry = (state.mining[profileId] ??= { installed: false, config: { ...DEFAULT_IRONBOUND_CONFIG } });
        entry.installed = true;
        persist();
        return miningStatus(profileId);
      },
      uninstall: async (profileId) => {
        profileById(profileId);
        const entry = state.mining[profileId];
        if (entry) entry.installed = false;
        persist();
        return miningStatus(profileId);
      },
    },
    system: {
      totalMemoryMb: async () => {
        const deviceMemory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
        // Browsers cap deviceMemory at 8 GB; treat it as a floor only.
        return deviceMemory ? Math.max(deviceMemory * 1024, 8192) : 8192;
      },
      appVersion: async () => APP_VERSION,
      appInfo: async (): Promise<AppInfo> => ({ version: APP_VERSION, channel: CHANNEL, license: "MIT" }),
      javaInfo: async () => ({
        path: "/Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home/bin/java",
        version: 'openjdk version "21.0.5" 2024-10-15',
        details: "Temurin-21.0.5+11 (build 21.0.5+11-LTS) · 64-Bit Server VM",
      }),
      storageUsage: async (): Promise<StorageUsage> => ({
        root: state.settings.gameDirectory,
        total: 5_840_000_000,
        entries: [
          { id: "profiles", bytes: 1_920_000_000 },
          { id: "assets", bytes: 1_480_000_000 },
          { id: "libraries", bytes: 890_000_000 },
          { id: "runtimes", bytes: 640_000_000 },
          { id: "versions", bytes: 520_000_000 },
          { id: "other", bytes: 390_000_000 },
        ],
      }),
      openFolder: async () => {},
    },
    window: {
      minimize: () => {},
      maximize: () => {},
      close: () => {},
    },
  };
  return api;
}

/** Installs the preview `window.mog` and returns it (handy for tests). */
export function installDemoBridge(): MogApi {
  const api = buildApi();
  window.mog = api;
  return api;
}

/** Test hook: wipe the persisted preview state. */
export function resetDemoState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  state = defaultState();
  demoGameRunning = false;
}

export type { LaunchBehavior };
