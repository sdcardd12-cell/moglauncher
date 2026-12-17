import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Flame,
  Gem,
  Info,
  Layers,
  Loader2,
  Magnet,
  Pickaxe,
  Plus,
  RotateCcw,
  Save,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { IronboundConfig, IronboundStatus, Profile } from "../types/global";
import {
  clampConfig,
  DEFAULT_IRONBOUND_CONFIG,
  estimateVein,
  IRONBOUND_LIMITS,
  IRONBOUND_MC_VERSION,
  IRONBOUND_VERSION,
  type OreCell,
  type VeinEstimate,
} from "../lib/ironbound";
import type { Page } from "./Sidebar";

interface MiningPageProps {
  profiles: Profile[];
  onProfilesChanged: () => Promise<void> | void;
  onNavigate?: (page: Page) => void;
}

/* ----------------------------------------------------------- simulator */

const SIM_COLS = 8;
const SIM_ROWS = 5;
const SIM_GRID: OreCell[] = [
  "empty", "empty", "stone", "stone", "empty", "empty", "empty", "empty",
  "empty", "iron", "iron", "stone", "empty", "stone", "empty", "empty",
  "stone", "iron", "iron", "iron", "stone", "deepslate_iron", "deepslate_iron", "empty",
  "stone", "stone", "iron", "stone", "stone", "deepslate_iron", "deepslate_iron", "deepslate_iron",
  "empty", "stone", "stone", "empty", "empty", "stone", "deepslate_iron", "stone",
];

function CellFace({ kind }: { kind: OreCell }) {
  if (kind === "empty") {
    return <div className="h-full w-full rounded-[5px] border border-dashed border-border/40 bg-black/10" />;
  }
  if (kind === "stone") {
    return (
      <div className="relative h-full w-full overflow-hidden rounded-[5px] border border-black/40 bg-[#3b4250] shadow-[inset_0_2px_0_rgba(255,255,255,0.08),inset_0_-3px_0_rgba(0,0,0,0.25)]">
        <span className="absolute left-[18%] top-[22%] h-[18%] w-[22%] rounded-[2px] bg-black/20" />
        <span className="absolute right-[16%] bottom-[20%] h-[16%] w-[20%] rounded-[2px] bg-white/5" />
      </div>
    );
  }
  const deepslate = kind === "deepslate_iron";
  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-[5px] border shadow-[inset_0_2px_0_rgba(255,255,255,0.1),inset_0_-3px_0_rgba(0,0,0,0.3)] ${
        deepslate ? "border-black/50 bg-[#2a2e38]" : "border-black/45 bg-[#4b5362]"
      }`}
    >
      {deepslate && <span className="absolute inset-x-0 top-0 h-1/3 bg-[#343a46]" />}
      {/* Raw iron flecks - warmer on stone, cooler on deepslate */}
      <span
        className={`absolute left-[16%] top-[20%] h-[24%] w-[26%] rounded-[2px] ${
          deepslate ? "bg-[#d8b48c]" : "bg-[#e8c39b]"
        }`}
      />
      <span className="absolute right-[14%] top-[38%] h-[22%] w-[22%] rounded-[2px] bg-[#c99a6b]" />
      <span className="absolute left-[34%] bottom-[14%] h-[20%] w-[24%] rounded-[2px] bg-[#f1d3b0]" />
    </div>
  );
}

function VeinSimulator({ config }: { config: IronboundConfig }) {
  const [run, setRun] = useState<{ result: VeinEstimate; start: number; sneaking: boolean; id: number } | null>(null);
  const [sneaking, setSneaking] = useState(false);

  function strike(index: number) {
    if (SIM_GRID[index] !== "iron" && SIM_GRID[index] !== "deepslate_iron") return;
    const result = estimateVein(SIM_GRID, index, SIM_COLS, config, sneaking);
    setRun({ result, start: index, sneaking, id: Date.now() });
  }

  const brokenOrder = useMemo(() => {
    const map = new Map<number, number>();
    run?.result.blocks.forEach((index, order) => map.set(index, order));
    return map;
  }, [run]);

  const result = run?.result ?? null;

  return (
    <div className="rounded-2xl border border-border bg-bg-elevated/60 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">Ore vein simulator</p>
          <p className="mt-0.5 text-[11px] text-zinc-600">Click an ore block to strike it with an iron pickaxe.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-bg-card px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:text-zinc-200">
            <input
              type="checkbox"
              checked={sneaking}
              onChange={(e) => setSneaking(e.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            Sneaking
          </label>
          <button
            onClick={() => setRun(null)}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-bg-card px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-accent/50 hover:text-accent"
          >
            <RotateCcw size={11} /> Reset
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div
          key={run?.id ?? "idle"}
          className="grid gap-1.5 rounded-xl border border-border bg-[#0c0f14] p-3"
          style={{ gridTemplateColumns: `repeat(${SIM_COLS}, minmax(0, 1fr))` }}
        >
          {SIM_GRID.map((kind, index) => {
            const order = brokenOrder.get(index);
            const breaking = order !== undefined && run && (config.veinMining && !(run.sneaking && config.sneakDisables));
            const isStart = run?.start === index;
            if (breaking && order !== undefined) {
              return (
                <button
                  key={index}
                  onClick={() => strike(index)}
                  className="ore-shatter relative aspect-square rounded-[5px]"
                  style={{ ["--delay" as string]: `${order * 55}ms` }}
                  aria-label="Ore block hit by the vein strike"
                >
                  <CellFace kind={kind} />
                  {isStart && (
                    <span className="absolute -right-1 -top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[8px] font-black text-accent-fg">
                      1
                    </span>
                  )}
                </button>
              );
            }
            const clickable = kind === "iron" || kind === "deepslate_iron";
            return (
              <button
                key={index}
                disabled={!clickable}
                onClick={() => strike(index)}
                title={
                  clickable
                    ? kind === "deepslate_iron"
                      ? "Deepslate iron ore - click to strike"
                      : "Iron ore - click to strike"
                    : undefined
                }
                className={`relative aspect-square rounded-[5px] transition-transform ${
                  clickable ? "cursor-pointer hover:-translate-y-0.5 hover:brightness-125" : "cursor-default"
                }`}
              >
                <CellFace kind={clickable ? kind : kind === "empty" ? "empty" : "stone"} />
              </button>
            );
          })}
        </div>

        <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-bg-card p-3.5">
          {result ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-bg-elevated px-3 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Blocks</p>
                  <p className="mt-0.5 text-lg font-extrabold text-zinc-50">{result.blocks.length}</p>
                </div>
                <div className="rounded-lg bg-bg-elevated px-3 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Raw iron</p>
                  <p className="mt-0.5 text-lg font-extrabold text-amber-400">
                    {result.rawIron % 1 === 0 ? result.rawIron : result.rawIron.toFixed(1)}
                  </p>
                </div>
                <div className="rounded-lg bg-bg-elevated px-3 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Durability</p>
                  <p className="mt-0.5 text-lg font-extrabold text-rose-400">-{result.durabilityCost}</p>
                </div>
                <div className="rounded-lg bg-bg-elevated px-3 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Deepslate</p>
                  <p className="mt-0.5 text-lg font-extrabold text-zinc-200">{result.deepslateBlocks}</p>
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-500">
                {!config.veinMining
                  ? "Vein mining is off, so only the block you struck broke."
                  : run?.sneaking && config.sneakDisables
                    ? "Sneaking disables vein mining - one clean block, one durability."
                    : result.leftover > 0
                      ? `The size cap stopped the chain early, leaving ${result.leftover} connected ore block${result.leftover === 1 ? "" : "s"} in the vein.`
                      : `The whole vein chained. ${result.deepslateBlocks > 0 ? `Deepslate added +${result.deepslateBlocks * config.deepslateBonusDurability} durability.` : "Stone-hosted ore carries no deepslate tax."}`}
              </p>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Pickaxe size={20} />
              </span>
              <p className="mt-3 text-sm font-bold text-zinc-200">Strike a vein</p>
              <p className="mt-1 max-w-[24ch] text-[11px] leading-relaxed text-zinc-500">
                Left cluster is stone iron, right cluster is deepslate iron. Click either to watch the config in action.
              </p>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-border/70 pt-2.5 text-[10px] uppercase tracking-[0.14em] text-zinc-600">
            <span>Iron pickaxe · 250 durability</span>
            <span className="flex items-center gap-1 text-verdant">
              <span className="h-1.5 w-1.5 rounded-full bg-verdant" /> Live model
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- controls */

function SliderRow({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <div className={disabled ? "opacity-45" : ""}>
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-[13px] font-bold text-zinc-100">{label}</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{hint}</p>
        </div>
        <span className="shrink-0 rounded-lg border border-border bg-bg-elevated px-2.5 py-1 text-xs font-bold tabular-nums text-accent">
          {value}
          {unit === "%" ? "%" : ` ${unit}`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="settings-range mt-3 w-full"
        style={{ ["--fill" as string]: `${fill}%` }}
      />
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-[13px] font-bold text-zinc-100">{label}</span>
        <span className="mt-0.5 block text-[11px] leading-relaxed text-zinc-500">{hint}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked ? "border-accent/60 bg-accent/80" : "border-border-light bg-bg-elevated"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all ${
            checked ? "left-[22px]" : "left-0.5"
          }`}
          style={{ height: 18, width: 18 }}
        />
      </button>
    </label>
  );
}

/* ------------------------------------------------------------------ page */

export default function MiningPage({ profiles, onProfilesChanged, onNavigate }: MiningPageProps) {
  const supported = useMemo(
    () => profiles.filter((p) => p.loader === "fabric" && p.version === IRONBOUND_MC_VERSION),
    [profiles],
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    const installed = supported.find((p) => p.installed);
    return (installed ?? supported[0])?.id ?? "";
  });
  const [status, setStatus] = useState<IronboundStatus | null>(null);
  const [config, setConfig] = useState<IronboundConfig>(DEFAULT_IRONBOUND_CONFIG);
  const [savedConfig, setSavedConfig] = useState<IronboundConfig>(DEFAULT_IRONBOUND_CONFIG);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<"install" | "uninstall" | "save" | "create" | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  // Keep a valid instance selected if profiles arrive/change after first paint.
  useEffect(() => {
    if (selectedId && supported.some((p) => p.id === selectedId)) return;
    const installed = supported.find((p) => p.installed);
    setSelectedId((installed ?? supported[0])?.id ?? "");
  }, [supported, selectedId]);

  const loadStatus = useCallback(async (id: string) => {
    if (!id) {
      setStatus(null);
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const next = await window.mog.mining.status(id);
      setStatus(next);
      setConfig(next.config);
      setSavedConfig(next.config);
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus(selectedId);
  }, [selectedId, loadStatus]);

  const dirty = JSON.stringify(clampConfig(config)) !== JSON.stringify(clampConfig(savedConfig));
  const selectedProfile = supported.find((p) => p.id === selectedId) ?? null;

  function patchConfig(patch: Partial<IronboundConfig>) {
    setConfig((prev) => clampConfig({ ...prev, ...patch }));
    setMessage(null);
  }

  async function handleCreateInstance() {
    setBusy("create");
    setMessage(null);
    try {
      const profile = await window.mog.profiles.create("fabric", IRONBOUND_MC_VERSION);
      await onProfilesChanged();
      setSelectedId(profile.id);
      setMessage({
        kind: "ok",
        text: `Created ${profile.name}. It installs on first launch or when you add Ironbound.`,
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleInstall() {
    if (!selectedId) return;
    setBusy("install");
    setMessage(null);
    try {
      // Persist pending tuning first so the newly copied jar starts with it.
      const saved = await window.mog.mining.saveConfig(selectedId, clampConfig(config));
      setSavedConfig(saved);
      const next = await window.mog.mining.install(selectedId);
      setStatus(next);
      setConfig(next.config);
      setSavedConfig(next.config);
      setMessage({ kind: "ok", text: `Ironbound ${IRONBOUND_VERSION} is ready. Launch ${selectedProfile?.name ?? "the instance"} to play.` });
      await onProfilesChanged();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleUninstall() {
    if (!selectedId) return;
    setBusy("uninstall");
    setMessage(null);
    try {
      const next = await window.mog.mining.uninstall(selectedId);
      setStatus(next);
      setMessage({ kind: "ok", text: "Ironbound removed from this instance. Your config was kept." });
      await onProfilesChanged();
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    if (!selectedId) return;
    setBusy("save");
    setMessage(null);
    try {
      const saved = await window.mog.mining.saveConfig(selectedId, clampConfig(config));
      setConfig(saved);
      setSavedConfig(saved);
      setMessage({
        kind: "ok",
        text: status?.installed
          ? "Saved to config/ironbound.json. It applies the next time you launch the game."
          : "Saved. Install Ironbound to use these settings in-game.",
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="min-h-full p-6">
      <div className="mx-auto max-w-[1120px] pb-4">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-3xl border border-accent/25 bg-bg-card p-7 mog-hero-frame"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(70% 130% at 88% 12%, rgba(255,138,31,0.28) 0%, transparent 58%), radial-gradient(60% 100% at 72% 100%, rgba(74,222,128,0.14) 0%, transparent 60%), linear-gradient(135deg, #17120d 0%, #101318 55%)",
            }}
          />
          <div aria-hidden className="mog-grid pointer-events-none absolute inset-0 opacity-[0.18]" />
          {/* Pixel ore stack */}
          <div aria-hidden className="pointer-events-none absolute right-8 top-1/2 hidden -translate-y-1/2 md:block">
            <div className="relative h-[150px] w-[190px]">
              <div className="absolute right-2 top-0 h-20 w-20 rotate-6 rounded-xl border border-emerald-300/30 bg-gradient-to-br from-[#2c5a4a] to-[#17352c] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8),inset_0_2px_0_rgba(255,255,255,0.12)]">
                <span className="absolute left-3 top-4 h-3.5 w-3.5 rounded-[3px] bg-emerald-300" />
                <span className="absolute right-4 top-9 h-4 w-4 rounded-[3px] bg-emerald-400" />
                <span className="absolute left-6 bottom-4 h-3 w-3 rounded-[3px] bg-emerald-200" />
                <span className="absolute right-5 bottom-3 h-2.5 w-2.5 rounded-[3px] bg-emerald-500" />
              </div>
              <div className="absolute left-4 top-10 h-24 w-24 -rotate-6 rounded-xl border border-orange-300/30 bg-gradient-to-br from-[#7a4216] to-[#3a1f0d] shadow-[0_22px_44px_-14px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(255,255,255,0.12)]">
                <span className="absolute left-4 top-5 h-4 w-4 rounded-[3px] bg-[#ffd7a8]" />
                <span className="absolute right-5 top-10 h-5 w-5 rounded-[3px] bg-[#f0b27a]" />
                <span className="absolute left-7 bottom-5 h-4 w-4 rounded-[3px] bg-[#ffe6c7]" />
                <span className="absolute right-6 bottom-4 h-3 w-3 rounded-[3px] bg-[#c98c54]" />
              </div>
              <div className="absolute bottom-1 left-1/2 h-3 w-36 -translate-x-1/2 rounded-full bg-black/50 blur-xl" />
            </div>
          </div>

          <div className="relative max-w-[590px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mog-chip border-accent/30 bg-accent/10 text-accent">
                <Flame size={11} /> First-party module
              </span>
              <span className="mog-chip">v{IRONBOUND_VERSION}</span>
              <span className="mog-chip">Fabric {IRONBOUND_MC_VERSION}</span>
            </div>
            <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.24em] text-accent">MogCraft mining overhaul</p>
            <h1 className="mt-2 font-pixel text-[26px] leading-tight text-zinc-50 sm:text-[30px]">IRONBOUND</h1>
            <p className="mt-4 max-w-[54ch] text-sm leading-relaxed text-zinc-400">
              One strike, the whole vein. One config, every rule. Ironbound rebuilds the mining loop around
              connected ore veins, honest tool wear, smarter iron yield and a subtle ore magnet - then lets
              you tune every number from here.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-[11px] text-zinc-500">
              <span className="flex items-center gap-1.5"><Shield size={13} className="text-accent" /> Server-side friendly</span>
              <span className="flex items-center gap-1.5"><Sparkles size={13} className="text-accent" /> Works with Fortune &amp; Silk Touch</span>
              <span className="flex items-center gap-1.5"><Layers size={13} className="text-accent" /> Per-instance config</span>
            </div>
          </div>
        </motion.section>

        {/* Deploy + simulator */}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="rounded-3xl border border-border bg-bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Download size={13} className="text-accent" /> Deploy to instance
              </h2>
              {status?.installed && (
                <span className="flex items-center gap-1.5 rounded-full bg-verdant/12 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-verdant">
                  <Check size={11} /> Installed
                </span>
              )}
            </div>

            {supported.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border p-5 text-center">
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                  <Pickaxe size={20} />
                </span>
                <p className="mt-3 text-sm font-bold text-zinc-100">No Fabric {IRONBOUND_MC_VERSION} instance yet</p>
                <p className="mx-auto mt-1 max-w-[36ch] text-xs leading-relaxed text-zinc-500">
                  Ironbound {IRONBOUND_VERSION} ships for Fabric on Minecraft {IRONBOUND_MC_VERSION}. Make an instance here and it
                  will be ready to install.
                </p>
                <button
                  onClick={handleCreateInstance}
                  disabled={busy !== null}
                  className="pixel-button mx-auto mt-4 flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-accent-fg hover:bg-accent-hover disabled:opacity-60"
                >
                  {busy === "create" ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  Create Fabric {IRONBOUND_MC_VERSION} instance
                </button>
                {onNavigate && (
                  <button
                    onClick={() => onNavigate("library")}
                    className="mt-3 block w-full text-[11px] font-semibold text-zinc-500 transition-colors hover:text-accent"
                  >
                    or manage instances in Library →
                  </button>
                )}
              </div>
            ) : (
              <>
                <label className="mt-4 block text-[11px] font-semibold text-zinc-500">Instance</label>
                <div className="relative mt-1.5">
                  <select
                    value={selectedId}
                    onChange={(e) => {
                      setSelectedId(e.target.value);
                      setMessage(null);
                    }}
                    className="h-11 w-full appearance-none rounded-xl border border-border-light bg-bg-elevated pl-3.5 pr-9 text-sm font-semibold text-zinc-100 outline-none transition-colors focus:border-accent"
                  >
                    {supported.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Fabric {p.version} {p.installed ? "· installed" : "· not installed yet"}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-border bg-bg-elevated/70 px-3 py-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Module</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs font-bold text-zinc-100">
                      {loading ? (
                        <Loader2 size={12} className="animate-spin text-zinc-500" />
                      ) : status?.installed ? (
                        <span className="h-2 w-2 rounded-full bg-verdant" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-zinc-600" />
                      )}
                      {status?.installed ? `v${status.version ?? IRONBOUND_VERSION}` : "Not installed"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-bg-elevated/70 px-3 py-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Loader</p>
                    <p className="mt-1 text-xs font-bold text-zinc-100">Fabric</p>
                  </div>
                  <div className="rounded-xl border border-border bg-bg-elevated/70 px-3 py-2.5">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">Config</p>
                    <p className="mt-1 text-xs font-bold text-zinc-100">Per instance</p>
                  </div>
                </div>

                {status && !status.supported && status.note && (
                  <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2.5 text-[11px] leading-relaxed text-amber-300">
                    <AlertTriangle size={13} className="mt-0.5 shrink-0" /> {status.note}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    onClick={handleInstall}
                    disabled={busy !== null || loading || status?.supported === false}
                    className="pixel-button flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-xs font-bold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy === "install" ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : status?.installed ? (
                      <RotateCcw size={14} />
                    ) : (
                      <Download size={14} />
                    )}
                    {status?.installed ? "Update / reinstall" : "Install Ironbound"}
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={busy !== null || loading || !dirty}
                    className="pixel-button flex h-10 items-center gap-2 rounded-xl border border-border-light bg-bg-elevated px-4 text-xs font-bold text-zinc-200 hover:border-accent/60 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy === "save" ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                    {dirty ? "Save config" : "Saved"}
                  </button>
                  {status?.installed && (
                    <button
                      onClick={handleUninstall}
                      disabled={busy !== null}
                      title="Remove Ironbound from this instance"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-light text-zinc-500 transition-colors hover:border-red-400/50 hover:text-red-400 disabled:opacity-50"
                    >
                      {busy === "uninstall" ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                    </button>
                  )}
                </div>

                <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-zinc-600">
                  <Info size={12} className="mt-0.5 shrink-0" />
                  Installs the bundled jar into this instance&apos;s <code className="text-zinc-400">mods/</code> folder and writes
                  tuning to <code className="text-zinc-400">config/ironbound.json</code>.
                </p>
              </>
            )}

            {message && (
              <p
                className={`mt-3 rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed ${
                  message.kind === "ok"
                    ? "border-verdant/25 bg-verdant/8 text-verdant"
                    : "border-red-400/25 bg-red-400/8 text-red-300"
                }`}
              >
                {message.text}
              </p>
            )}
          </section>

          <section>
            <VeinSimulator config={config} />
          </section>
        </div>

        {/* Tuning + loop */}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <section className="rounded-3xl border border-border bg-bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Sparkles size={13} className="text-accent" /> Tuning
              </h2>
              <button
                onClick={() => {
                  setConfig(DEFAULT_IRONBOUND_CONFIG);
                  setMessage(null);
                }}
                className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-accent"
              >
                <RotateCcw size={11} /> Reset to defaults
              </button>
            </div>

            <div className="mt-5 space-y-5">
              <div className="space-y-4 rounded-2xl border border-border bg-bg-elevated/50 p-4">
                <ToggleRow
                  label="Vein mining"
                  hint="Breaking one ore chains through every connected ore of the same type, up to the size cap."
                  checked={config.veinMining}
                  onChange={(v) => patchConfig({ veinMining: v })}
                />
                <div className="h-px bg-border" />
                <ToggleRow
                  label="Sneak to single-mine"
                  hint="Hold sneak while striking to disable the chain for that block - handy for precise branch mining."
                  checked={config.sneakDisables}
                  onChange={(v) => patchConfig({ sneakDisables: v })}
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <SliderRow
                  label="Maximum vein size"
                  hint="Hard stop for one chain. Larger veins cost proportionally more durability."
                  value={config.maxVeinSize}
                  {...IRONBOUND_LIMITS.maxVeinSize}
                  disabled={!config.veinMining}
                  onChange={(v) => patchConfig({ maxVeinSize: v })}
                />
                <SliderRow
                  label="Durability per extra block"
                  hint="Wear added for every block after the first. 1 = vanilla-like cost per ore."
                  value={config.durabilityPerBlock}
                  {...IRONBOUND_LIMITS.durabilityPerBlock}
                  disabled={!config.veinMining}
                  onChange={(v) => patchConfig({ durabilityPerBlock: v })}
                />
                <SliderRow
                  label="Deepslate tax"
                  hint="Extra durability for each deepslate ore block in the chain - deeper rock is tougher."
                  value={config.deepslateBonusDurability}
                  {...IRONBOUND_LIMITS.deepslateBonusDurability}
                  disabled={!config.veinMining}
                  onChange={(v) => patchConfig({ deepslateBonusDurability: v })}
                />
                <SliderRow
                  label="Bonus iron chance"
                  hint="Chance per mined iron ore to drop one extra raw iron. Works alongside Fortune."
                  value={config.extraIronChance}
                  {...IRONBOUND_LIMITS.extraIronChance}
                  onChange={(v) => patchConfig({ extraIronChance: v })}
                />
                <SliderRow
                  label="Ore magnet radius"
                  hint="Dropped ore items inside this radius glide toward you. 0 turns the magnet off."
                  value={config.magnetRadius}
                  {...IRONBOUND_LIMITS.magnetRadius}
                  onChange={(v) => patchConfig({ magnetRadius: v })}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <p className="text-[11px] text-zinc-600">
                  {dirty ? (
                    <span className="font-semibold text-amber-400">Unsaved tuning changes</span>
                  ) : savedConfig.veinMining ? (
                    "Config on disk matches this screen."
                  ) : (
                    "Vein mining is currently off."
                  )}
                </p>
                <button
                  onClick={handleSave}
                  disabled={busy !== null || loading || !dirty}
                  className="pixel-button flex h-10 items-center gap-2 rounded-xl bg-accent px-5 text-xs font-bold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy === "save" ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Save tuning
                </button>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-5">
            <section className="rounded-3xl border border-border bg-bg-card p-5">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Pickaxe size={13} className="text-accent" /> The mining loop
              </h2>
              <ol className="mt-4 space-y-4">
                {[
                  {
                    icon: Gem,
                    title: "Prospect",
                    text: "Find a vein in stone or deepslate. Deepslate ore is tougher and costs extra durability to chain.",
                  },
                  {
                    icon: Flame,
                    title: "Strike",
                    text: "Mine one ore with a pickaxe. Ironbound floods to connected ore of the same type and breaks the vein in sequence.",
                  },
                  {
                    icon: Shield,
                    title: "Spend durability",
                    text: "The tool pays for every block it breaks. When durability would run out, the chain stops safely instead of eating the tool.",
                  },
                  {
                    icon: Magnet,
                    title: "Haul",
                    text: "Bonus iron rolls per block, Fortune still applies, and drops inside the magnet radius drift straight to you.",
                  },
                ].map((step, i) => (
                  <li key={step.title} className="flex gap-3.5">
                    <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
                      <step.icon size={15} />
                      <span className="absolute -left-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-bg-card text-[9px] font-black text-zinc-500 ring-1 ring-border">
                        {i + 1}
                      </span>
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-zinc-100">{step.title}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="rounded-3xl border border-border bg-bg-elevated/50 p-5">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">Compatibility notes</h2>
              <ul className="mt-3 space-y-2 text-[11px] leading-relaxed text-zinc-500">
                <li className="flex gap-2"><Check size={12} className="mt-0.5 shrink-0 text-verdant" /> Works on singleplayer, LAN and dedicated Fabric servers (install the jar on the server too).</li>
                <li className="flex gap-2"><Check size={12} className="mt-0.5 shrink-0 text-verdant" /> Respects other mods&apos; ore tags - modded iron ore joins the chain.</li>
                <li className="flex gap-2"><Info size={12} className="mt-0.5 shrink-0 text-zinc-600" /> Built for Fabric {IRONBOUND_MC_VERSION}. Other loaders and versions are on the roadmap.</li>
              </ul>
              {onNavigate && (
                <button
                  onClick={() => onNavigate("browse")}
                  className="mt-4 flex items-center gap-1.5 text-xs font-bold text-accent transition-opacity hover:opacity-80"
                >
                  Browse more mods <ArrowRight size={12} />
                </button>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
