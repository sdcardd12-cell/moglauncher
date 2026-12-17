import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BatteryLow,
  Check,
  CheckCircle2,
  ChevronDown,
  Clipboard,
  Flame,
  Cpu,
  Gauge,
  Info,
  Layers,
  Loader2,
  MemoryStick,
  Monitor,
  Package,
  Play,
  RotateCcw,
  Sparkles,
  XCircle,
  Zap,
} from "lucide-react";
import type { JavaInfo, MogSettings, Profile } from "../types/global";
import {
  formatMb,
  inferPreset,
  PERFORMANCE_PRESETS,
  planForPreset,
  PRESET_BY_ID,
  stackForPreset,
  type PresetId,
} from "../lib/performance";
import type { Page } from "./Sidebar";

interface PerformancePageProps {
  profiles: Profile[];
  settings: MogSettings;
  onSave: (partial: Partial<MogSettings>) => Promise<MogSettings>;
  onProfilesChanged: () => Promise<void> | void;
  onNavigate?: (page: Page) => void;
}

const PRESET_ICONS: Record<PresetId, typeof Gauge> = {
  potato: BatteryLow,
  balanced: Gauge,
  turbo: Zap,
  cinematic: Sparkles,
  ironbound: Flame,
};

type StackState = "idle" | "installing" | "done" | "skipped" | "error";

interface StackRow {
  slug: string;
  state: StackState;
  detail?: string;
}

function Toast({ message }: { message: { kind: "ok" | "error"; text: string } }) {
  return (
    <p
      className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-[12px] leading-relaxed ${
        message.kind === "ok"
          ? "border-verdant/25 bg-verdant/8 text-verdant"
          : "border-red-400/25 bg-red-400/8 text-red-300"
      }`}
    >
      {message.kind === "ok" ? (
        <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
      ) : (
        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
      )}
      {message.text}
    </p>
  );
}

export default function PerformancePage({
  profiles,
  settings,
  onSave,
  onProfilesChanged,
  onNavigate,
}: PerformancePageProps) {
  const [totalMemoryMb, setTotalMemoryMb] = useState<number | null>(null);
  const [java, setJava] = useState<JavaInfo | null>(null);
  const [javaError, setJavaError] = useState(false);
  const [presetId, setPresetId] = useState<PresetId>(() => inferPreset(settings.ramMaxMb, settings.ramMinMb, settings.jvmArgs) ?? "balanced");
  const [target, setTarget] = useState<string>("global");
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  // Stack installer state
  const stackProfiles = useMemo(
    () => profiles.filter((p) => p.loader === "fabric").sort((a, b) => Number(b.installed) - Number(a.installed)),
    [profiles],
  );
  const [stackProfileId, setStackProfileId] = useState<string>(() => stackProfiles[0]?.id ?? "");
  const [stackRows, setStackRows] = useState<Record<string, StackRow>>({});
  const [stackBusy, setStackBusy] = useState(false);
  const [stackMessage, setStackMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const stackRun = useRef(0);

  useEffect(() => {
    let cancelled = false;
    window.mog.system
      .totalMemoryMb()
      .then((mb) => {
        if (!cancelled) setTotalMemoryMb(mb > 0 ? mb : 8192);
      })
      .catch(() => {
        if (!cancelled) setTotalMemoryMb(8192);
      });
    window.mog.system
      .javaInfo(settings.javaPath)
      .then((info) => {
        if (!cancelled) setJava(info);
      })
      .catch(() => {
        if (!cancelled) setJavaError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [settings.javaPath]);

  // Keep stack profile pointing at something valid as instances are added.
  useEffect(() => {
    if (stackProfileId && stackProfiles.some((p) => p.id === stackProfileId)) return;
    setStackProfileId(stackProfiles[0]?.id ?? "");
  }, [stackProfiles, stackProfileId]);

  const total = totalMemoryMb ?? 8192;
  const plan = useMemo(() => planForPreset(presetId, total), [presetId, total]);
  const preset = PRESET_BY_ID[presetId];
  const activePreset = useMemo(
    () => inferPreset(settings.ramMaxMb, settings.ramMinMb, settings.jvmArgs),
    [settings.ramMaxMb, settings.ramMinMb, settings.jvmArgs],
  );
  const targetProfile = target === "global" ? null : profiles.find((p) => p.id === target) ?? null;
  const stackProfile = stackProfiles.find((p) => p.id === stackProfileId) ?? null;

  const stackMods = useMemo(() => stackForPreset(preset.id, total), [preset.id, total]);
  const stackDone = stackMods.filter((m) => {
    const s = stackRows[m.slug]?.state;
    return s === "done" || s === "skipped";
  }).length;
  const stackFailed = stackMods.filter((m) => stackRows[m.slug]?.state === "error").length;

  const applyPlan = useCallback(async () => {
    setApplying(true);
    setMessage(null);
    try {
      // In-game graphics (render distance, particles, shadows, mipmaps, FPS
      // cap...) live in the instance's options.txt. The chosen instance gets
      // them; for launcher-wide defaults the stack's Fabric instance does.
      const graphicsProfile = targetProfile ?? stackProfile;
      let graphicsNote = "";
      if (graphicsProfile) {
        try {
          await window.mog.instance.applyGraphics(graphicsProfile.id, preset.id);
          graphicsNote = ` In-game graphics tuned for ${preset.name} in ${graphicsProfile.name} - keybinds and other options are kept.`;
        } catch (e) {
          graphicsNote = ` Couldn't tune in-game graphics: ${e instanceof Error ? e.message : String(e)}`;
        }
      } else {
        graphicsNote = " Install the stack on a Fabric instance to also tune its in-game graphics.";
      }
      if (targetProfile) {
        await window.mog.instance.updateSettings(targetProfile.id, {
          ramMinMb: plan.ramMinMb,
          ramMaxMb: plan.ramMaxMb,
          jvmArgs: plan.jvmArgs,
        });
        await onProfilesChanged();
        setMessage({
          kind: "ok",
          text: `${preset.name} heap + JVM flags applied to ${targetProfile.name}. Window size and fullscreen stay on the launcher defaults.${graphicsNote}`,
        });
      } else {
        await onSave({
          ramMinMb: plan.ramMinMb,
          ramMaxMb: plan.ramMaxMb,
          jvmArgs: plan.jvmArgs,
          windowWidth: plan.width,
          windowHeight: plan.height,
          customResolution: true,
          fullscreen: plan.fullscreen,
          launchBehavior: plan.launchBehavior,
        });
        setMessage({
          kind: "ok",
          text: `${preset.name} applied to launcher defaults: ${formatMb(plan.ramMaxMb)} heap, ${plan.width} × ${plan.height}${plan.fullscreen ? " fullscreen" : " windowed"}.${graphicsNote}`,
        });
      }
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      setApplying(false);
    }
  }, [targetProfile, stackProfile, plan, preset.id, preset.name, onSave, onProfilesChanged]);

  const installStack = useCallback(async () => {
    if (!stackProfile) {
      setStackMessage({ kind: "error", text: "Pick a Fabric instance first." });
      return;
    }
    const runId = ++stackRun.current;
    setStackBusy(true);
    setStackMessage(null);
    setStackRows(Object.fromEntries(stackMods.map((m) => [m.slug, { slug: m.slug, state: "idle" as StackState }])));

    const setRow = (slug: string, patch: Partial<StackRow>) => {
      if (stackRun.current !== runId) return;
      setStackRows((prev) => ({
        ...prev,
        [slug]: { ...(prev[slug] ?? { slug, state: "idle" as StackState }), ...patch },
      }));
    };

    try {
      const installedBefore = await Promise.all([
        window.mog.browse.listInstalled(stackProfile.id, "mod").catch(() => [] as { filename: string }[]),
        window.mog.browse.listInstalled(stackProfile.id, "shader").catch(() => [] as { filename: string }[]),
      ]);
      const installedNames = new Set(installedBefore.flat().map((f) => f.filename));
      let okCount = 0;
      let skipCount = 0;

      for (const mod of stackMods) {
        if (stackRun.current !== runId) return;
        const isShader = mod.projectType === "shader";
        const category = isShader ? "shader" : "mod";
        const wantedLoaders = isShader ? ["iris", "optifine"] : ["fabric"];
        const loaderLabel = isShader ? "Iris" : "Fabric";
        setRow(mod.slug, { state: "installing", detail: "Resolving on Modrinth…" });
        try {
          const page = await window.mog.browse.search(
            mod.slug,
            category,
            0,
            { gameVersion: stackProfile.version, loader: isShader ? "iris" : "fabric", sort: "downloads" },
            "modrinth",
          );
          if (stackRun.current !== runId) return;
          const project =
            page.results.find((r) => r.slug.toLowerCase() === mod.slug.toLowerCase()) ??
            page.results.find((r) => r.title.toLowerCase() === mod.name.toLowerCase()) ??
            page.results[0];
          if (!project) throw new Error("No Modrinth project matched this slug.");

          setRow(mod.slug, {
            state: "installing",
            detail: isShader ? `Finding a ${loaderLabel} shader pack…` : `Finding a ${loaderLabel} ${stackProfile.version} build…`,
          });
          const versions = await window.mog.browse.getVersions(project.id, "modrinth");
          if (stackRun.current !== runId) return;
          const compatible = versions
            .filter(
              (v) =>
                v.gameVersions.includes(stackProfile.version) &&
                v.loaders.some((l) => wantedLoaders.includes(l)),
            )
            .sort((a, b) => {
              const typeRank = (t: string) => (t === "release" ? 2 : t === "beta" ? 1 : 0);
              const byType = typeRank(b.versionType) - typeRank(a.versionType);
              return byType !== 0 ? byType : Date.parse(b.datePublished) - Date.parse(a.datePublished);
            });
          const chosen = compatible[0];
          if (!chosen) {
            throw new Error(
              isShader
                ? `No Iris-compatible build published for this shader yet.`
                : `No Fabric ${stackProfile.version} build published yet.`,
            );
          }
          const file = chosen.files.find((f) => f.primary) ?? chosen.files[0];
          if (!file) throw new Error("Release has no downloadable file.");
          if (installedNames.has(file.filename)) {
            if (isShader) {
              await window.mog.instance.setShader(stackProfile.id, file.filename).catch(() => {});
            }
            setRow(mod.slug, { state: "skipped", detail: `${chosen.versionNumber} is already in this instance.` });
            skipCount += 1;
            continue;
          }

          setRow(mod.slug, { state: "installing", detail: `Downloading ${chosen.versionNumber}…` });
          await window.mog.browse.installFile(
            stackProfile.id,
            category,
            file.url,
            file.filename,
            `perf-${mod.slug}`,
          );
          if (isShader) {
            // Cinematic ships to look good on first launch: point Iris at the
            // pack we just installed instead of making the player dig through
            // Video Settings first.
            await window.mog.instance.setShader(stackProfile.id, file.filename).catch(() => {});
          }
          installedNames.add(file.filename);
          okCount += 1;
          setRow(mod.slug, {
            state: "done",
            detail: isShader ? `${chosen.versionNumber} installed & enabled.` : `${chosen.versionNumber} installed.`,
          });
        } catch (e) {
          if (stackRun.current !== runId) return;
          setRow(mod.slug, {
            state: "error",
            detail: e instanceof Error ? e.message : String(e),
          });
        }
      }

      if (stackRun.current !== runId) return;
      await onProfilesChanged();
      setStackMessage({
        kind: okCount > 0 ? "ok" : "error",
        text:
          okCount > 0
            ? `Installed ${okCount} item${okCount === 1 ? "" : "s"} into ${stackProfile.name}${skipCount ? ` · ${skipCount} already present` : ""}. They load with your next game start.`
            : skipCount > 0 && skipCount === stackMods.length
              ? `Everything in the ${preset.name} stack is already installed in ${stackProfile.name}.`
              : "Nothing could be installed. Check the row details or try another instance.",
      });
    } catch (e) {
      if (stackRun.current !== runId) return;
      setStackMessage({ kind: "error", text: e instanceof Error ? e.message : String(e) });
    } finally {
      if (stackRun.current === runId) setStackBusy(false);
    }
  }, [stackProfile, stackMods, preset.name, onProfilesChanged]);

  const resetStack = () => {
    stackRun.current += 1;
    setStackBusy(false);
    setStackRows({});
    setStackMessage(null);
  };

  const copyArgs = async () => {
    try {
      await navigator.clipboard.writeText(plan.jvmArgs);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard may be unavailable in preview */
    }
  };

  const description = totalMemoryMb === null ? "Reading your hardware…" : `${formatMb(total)} physical memory detected`;

  return (
    <div className="min-h-full p-6">
      <div className="mx-auto max-w-[1160px] pb-4">
        {/* Header */}
        <motion.header
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="relative overflow-hidden rounded-3xl border border-border bg-bg-card p-7 mog-hero-frame"
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(75% 130% at 92% 0%, color-mix(in srgb, var(--color-accent) 20%, transparent) 0%, transparent 58%), linear-gradient(135deg, #16130f 0%, #0f1217 58%)",
            }}
          />
          <div aria-hidden className="mog-grid pointer-events-none absolute inset-0 opacity-[0.13]" />
          <div className="relative flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-[600px]">
              <span className="mog-chip border-accent/30 bg-accent/10 text-accent">
                <Gauge size={11} /> Performance Lab
              </span>
              <h1 className="mt-4 text-[32px] font-extrabold leading-none tracking-[-0.02em] text-zinc-50">
                More frames. <span className="text-accent">Fewer excuses.</span>
              </h1>
              <p className="mt-3 max-w-[58ch] text-sm leading-relaxed text-zinc-400">
                One click tunes the JVM, game window and Fabric mod stack together. Pick the tier that matches
                your machine - every value is sized against your real RAM, never copied blindly.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <div className="rounded-2xl border border-border bg-bg-elevated/80 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                  <MemoryStick size={11} /> System RAM
                </p>
                <p className="mt-1 text-lg font-extrabold text-zinc-50">
                  {totalMemoryMb === null ? "…" : formatMb(total)}
                </p>
                <p className="text-[10px] text-zinc-600">{description}</p>
              </div>
              <div className="rounded-2xl border border-border bg-bg-elevated/80 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                  <Cpu size={11} /> Java runtime
                </p>
                <p className="mt-1 text-lg font-extrabold text-zinc-50">
                  {java ? java.version.split(".").slice(0, 2).join(".") : javaError ? "Not found" : "…"}
                </p>
                <p className="max-w-[160px] truncate text-[10px] text-zinc-600">
                  {java ? java.details || java.path : "Set a Java path in Settings"}
                </p>
              </div>
              <div className="rounded-2xl border border-accent/25 bg-accent/8 px-4 py-3">
                <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-accent/80">
                  <CheckCircle2 size={11} /> Active profile
                </p>
                <p className="mt-1 text-lg font-extrabold text-zinc-50">
                  {activePreset ? PRESET_BY_ID[activePreset].name : "Custom"}
                </p>
                <p className="text-[10px] text-zinc-600">{formatMb(settings.ramMaxMb)} heap now</p>
              </div>
            </div>
          </div>
        </motion.header>

        {/* Presets */}
        <section className="mt-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              <Layers size={13} className="text-accent" /> Choose a tier
            </h2>
            <span className="text-[11px] text-zinc-600">Tuned for {totalMemoryMb === null ? "your PC" : formatMb(total) + " RAM"}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {PERFORMANCE_PRESETS.map((p) => {
              const Icon = PRESET_ICONS[p.id];
              const active = p.id === presetId;
              const pPlan = planForPreset(p.id, total);
              return (
                <button
                  key={p.id}
                  onClick={() => {
                    setPresetId(p.id);
                    setMessage(null);
                    resetStack();
                  }}
                  className={`group relative overflow-hidden rounded-2xl border p-4 text-left transition-all ${
                    active
                      ? "border-accent/60 bg-bg-card shadow-[0_18px_40px_-24px_color-mix(in_srgb,var(--color-accent)_80%,transparent)]"
                      : "border-border bg-bg-card/70 hover:border-border-light hover:bg-bg-card"
                  }`}
                >
                  {active && (
                    <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-accent via-amber-300 to-verdant" />
                  )}
                  <div className="flex items-start justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                        active ? "bg-accent text-accent-fg" : "bg-bg-elevated text-zinc-400 group-hover:text-accent"
                      }`}
                    >
                      <Icon size={18} />
                    </span>
                    <span className="flex items-center gap-1">
                      {activePreset === p.id && !active && (
                        <span className="rounded-full bg-verdant/12 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-verdant">
                          Active
                        </span>
                      )}
                      {active && <Check size={15} className="text-accent" />}
                    </span>
                  </div>
                  <p className="mt-3 text-[15px] font-extrabold text-zinc-50">{p.name}</p>
                  <p className="text-[11px] font-semibold text-accent/80">{p.kicker}</p>
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-zinc-500">
                    <span className="rounded-md bg-bg-elevated px-2 py-1 font-bold text-zinc-300">{formatMb(pPlan.ramMaxMb)}</span>
                    <span>{p.width}×{p.height}</span>
                    <span>·</span>
                    <span>{pPlan.fullscreen ? "Fullscreen" : "Windowed"}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected preset detail + plan */}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
          <section className="rounded-3xl border border-border bg-bg-card p-5">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/12 text-accent">
                {(() => {
                  const Icon = PRESET_ICONS[preset.id];
                  return <Icon size={20} />;
                })()}
              </span>
              <div>
                <h2 className="text-xl font-extrabold text-zinc-50">{preset.name}</h2>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent/80">{preset.kicker}</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">{preset.description}</p>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {preset.bullets.map((b) => (
                <div key={b} className="flex items-start gap-2 rounded-xl border border-border bg-bg-elevated/50 px-3 py-2.5 text-[12px] leading-snug text-zinc-300">
                  <Check size={13} className="mt-0.5 shrink-0 text-verdant" />
                  {b}
                </div>
              ))}
            </div>

            {preset.shaders && total <= 8192 && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2.5 text-[11px] leading-relaxed text-amber-300">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                Shader packs are the heaviest thing here, and this machine reports {formatMb(total)} of RAM - likely
                integrated graphics. Cinematic installs the lightweight MakeUp Ultra Fast pack here instead of the
                heavier Complementary Reimagined. If the game still stutters or the screen freezes, fall back to
                Turbo - Iris stays installed with shaders off.
              </p>
            )}

            {totalMemoryMb !== null && plan.ramMaxMb < preset.ramMax && (
              <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/8 px-3 py-2.5 text-[11px] leading-relaxed text-amber-300">
                <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                {preset.name} normally tops out at {formatMb(preset.ramMax)}. This machine has {formatMb(total)}, so the planner
                caps the heap at {formatMb(plan.ramMaxMb)} to keep {formatMb(Math.max(0, total - plan.ramMaxMb))} free for the OS and background apps.
              </p>
            )}

            <div className="mt-5 rounded-2xl border border-border bg-[#0b0d12] p-4">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-600">JVM flags · {preset.name}</p>
                <button
                  onClick={copyArgs}
                  className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-500 transition-colors hover:text-accent"
                >
                  {copied ? <Check size={12} className="text-verdant" /> : <Clipboard size={12} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
              <code className="mt-2.5 block whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-zinc-400">
                {plan.jvmArgs}
              </code>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-elevated/50 px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">Current launcher defaults</p>
                <p className="mt-1 text-[12px] font-semibold text-zinc-300">
                  {formatMb(settings.ramMinMb)} – {formatMb(settings.ramMaxMb)} heap · {settings.windowWidth}×{settings.windowHeight}
                  {settings.fullscreen ? " fullscreen" : " windowed"}
                </p>
              </div>
              <span className="rounded-full border border-border bg-bg-card px-2.5 py-1 text-[10px] font-bold text-zinc-400">
                {activePreset ? PRESET_BY_ID[activePreset].name : "Custom"} active
              </span>
            </div>
          </section>

          <section className="rounded-3xl border border-border bg-bg-card p-5 lg:sticky lg:top-0">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Play size={13} className="text-accent" /> Launch plan
              </h2>
              <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-verdant">
                <span className="h-1.5 w-1.5 rounded-full bg-verdant" /> Sized live
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {[
                { icon: MemoryStick, label: "Max heap (-Xmx)", value: formatMb(plan.ramMaxMb), note: `min ${formatMb(plan.ramMinMb)}` },
                { icon: Monitor, label: "Game window", value: `${plan.width} × ${plan.height}`, note: plan.fullscreen ? "Fullscreen" : "Windowed" },
                { icon: Gauge, label: "GC pause target", value: `${/MaxGCPauseMillis=(\d+)/.exec(plan.jvmArgs)?.[1] ?? "—"} ms`, note: "G1GC" },
                { icon: Layers, label: "On launch", value: plan.launchBehavior === "keep" ? "Keep open" : plan.launchBehavior === "minimize" ? "Minimise" : "Hide", note: "Launcher window" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl border border-border bg-bg-elevated/60 px-3.5 py-3">
                  <p className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-600">
                    <item.icon size={11} className="text-accent" /> {item.label}
                  </p>
                  <p className="mt-1.5 text-[17px] font-extrabold leading-tight text-zinc-50">{item.value}</p>
                  <p className="mt-0.5 text-[10px] text-zinc-600">{item.note}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 rounded-2xl border border-border bg-bg-elevated/60 p-3.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-600">Safe ceiling for this machine</p>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-bg-card">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-verdant via-accent to-amber-300 transition-[width] duration-500"
                  style={{ width: `${Math.min(100, Math.round((plan.ramMaxMb / Math.max(1, plan.safeCeilingMb)) * 100))}%` }}
                />
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">
                Planned heap is {formatMb(plan.ramMaxMb)} of a {formatMb(plan.safeCeilingMb)} safe ceiling
                ({totalMemoryMb === null ? "detecting RAM" : `${Math.round((plan.ramMaxMb / total) * 100)}% of physical RAM`}). The ceiling always leaves room for the OS.
              </p>
            </div>

            <label className="mt-4 block text-[11px] font-semibold text-zinc-500">Apply to</label>
            <div className="relative mt-1.5">
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-border-light bg-bg-elevated pl-3.5 pr-9 text-sm font-semibold text-zinc-100 outline-none transition-colors focus:border-accent"
              >
                <option value="global">Launcher defaults · every instance without overrides</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    Instance: {p.name} · RAM + JVM only
                  </option>
                ))}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            </div>

            <button
              onClick={applyPlan}
              disabled={applying}
              className="pixel-button mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-extrabold text-accent-fg hover:bg-accent-hover disabled:opacity-60"
            >
              {applying ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
              {applying ? "Applying…" : `Apply ${preset.name}`}
            </button>
            <p className="mt-2.5 text-center text-[11px] leading-relaxed text-zinc-600">
              {target === "global"
                ? "Writes heap, JVM flags, window size, fullscreen and launch behaviour."
                : "Writes heap and JVM flags as an override on that instance."}
            </p>
            {message && (
              <div className="mt-3">
                <Toast message={message} />
              </div>
            )}
          </section>
        </div>

        {/* Recommended mod stack */}
        <section className="mt-5 rounded-3xl border border-border bg-bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-[620px]">
              <h2 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                <Package size={13} className="text-accent" /> {preset.name} mod stack
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                These are the Fabric mods that do the heavy lifting behind a {preset.name} setup. The launcher resolves each
                slug live on Modrinth and installs the newest stable build that matches the instance&apos;s Minecraft version.
                {preset.shaders
                  ? " Cinematic also installs Complementary Reimagined and switches Iris to it, so the first launch already has realistic lighting, shadows and water."
                  : ""}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {stackProfiles.length > 0 ? (
                <div className="relative">
                  <select
                    value={stackProfileId}
                    onChange={(e) => {
                      setStackProfileId(e.target.value);
                      resetStack();
                    }}
                    disabled={stackBusy}
                    className="h-10 max-w-[260px] appearance-none rounded-xl border border-border-light bg-bg-elevated pl-3.5 pr-9 text-xs font-semibold text-zinc-100 outline-none focus:border-accent disabled:opacity-60"
                  >
                    {stackProfiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · Fabric {p.version} {p.installed ? "" : "(not installed)"}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500" />
                </div>
              ) : (
                <span className="rounded-xl border border-dashed border-border px-3 py-2 text-[11px] text-zinc-500">
                  Create a Fabric instance in Library to install mods
                </span>
              )}
              <button
                onClick={installStack}
                disabled={stackBusy || !stackProfile}
                className="pixel-button flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-xs font-extrabold text-accent-fg hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {stackBusy ? <Loader2 size={14} className="animate-spin" /> : <Zap size={14} />}
                {stackBusy ? `Installing ${stackDone + 1 > stackMods.length ? stackMods.length : stackDone + 1}/${stackMods.length}…` : `Install ${preset.name} stack`}
              </button>
              {Object.keys(stackRows).length > 0 && !stackBusy && (
                <button
                  onClick={resetStack}
                  title="Clear installer results"
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-border-light text-zinc-500 transition-colors hover:border-accent/50 hover:text-accent"
                >
                  <RotateCcw size={14} />
                </button>
              )}
            </div>
          </div>

          {stackMessage && (
            <div className="mt-4">
              <Toast message={stackMessage} />
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stackMods.map((mod) => {
              const row = stackRows[mod.slug];
              const state = row?.state ?? "idle";
              return (
                <div
                  key={mod.slug}
                  className={`flex flex-col rounded-2xl border p-3.5 transition-colors ${
                    state === "error"
                      ? "border-red-400/35 bg-red-400/5"
                      : state === "done" || state === "skipped"
                        ? "border-verdant/30 bg-verdant/5"
                        : state === "installing"
                          ? "border-accent/45 bg-accent/5"
                          : "border-border bg-bg-elevated/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-[13px] font-black"
                      style={{ backgroundColor: `${mod.tint}1f`, color: mod.tint }}
                    >
                      {mod.name.slice(0, 1)}
                    </span>
                    <span className="rounded-md bg-bg-card px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-zinc-500">
                      {mod.role}
                    </span>
                  </div>
                  <p className="mt-3 text-[14px] font-extrabold text-zinc-50">{mod.name}</p>
                  <p className="mt-1 flex-1 text-[11px] leading-relaxed text-zinc-500">{mod.why}</p>
                  <div className="mt-3 border-t border-border/70 pt-2.5 text-[11px]">
                    {state === "idle" && (
                      <span className="flex items-center gap-1.5 font-semibold text-zinc-500">
                        <span className="h-1.5 w-1.5 rounded-full bg-zinc-600" /> modrinth.com/{mod.projectType === "shader" ? "shader" : "mod"}/{mod.slug}
                      </span>
                    )}
                    {state === "installing" && (
                      <span className="flex items-start gap-1.5 font-semibold text-accent">
                        <Loader2 size={12} className="mt-0.5 shrink-0 animate-spin" /> {row?.detail ?? "Installing…"}
                      </span>
                    )}
                    {state === "done" && (
                      <span className="flex items-start gap-1.5 font-semibold text-verdant">
                        <CheckCircle2 size={12} className="mt-0.5 shrink-0" /> {row?.detail}
                      </span>
                    )}
                    {state === "skipped" && (
                      <span className="flex items-start gap-1.5 font-semibold text-verdant/80">
                        <Check size={12} className="mt-0.5 shrink-0" /> {row?.detail}
                      </span>
                    )}
                    {state === "error" && (
                      <span className="flex items-start gap-1.5 font-semibold text-red-300">
                        <XCircle size={12} className="mt-0.5 shrink-0" /> {row?.detail}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-elevated/40 px-4 py-3">
            <p className="flex max-w-[680px] items-start gap-2 text-[11px] leading-relaxed text-zinc-500">
              <Info size={13} className="mt-0.5 shrink-0 text-zinc-600" />
              {stackFailed > 0
                ? `${stackFailed} mod${stackFailed === 1 ? "" : "s"} could not be installed. The red cards explain why - often a mod simply has no build for this exact Minecraft version yet.`
                : "Mods install into the selected instance's mods folder and shader packs into shaderpacks. Mojang's official launcher is never modified. Modrinth is not affiliated with MogCraft."}
            </p>
            {onNavigate && (
              <button
                onClick={() => onNavigate("browse")}
                className="flex items-center gap-1.5 text-xs font-bold text-accent transition-opacity hover:opacity-80"
              >
                Open full Browse <ArrowRight size={12} />
              </button>
            )}
          </div>
        </section>

        {/* Honest footnote */}
        <section className="mt-5 flex items-start gap-3 rounded-2xl border border-border bg-bg-elevated/30 px-4 py-3.5 text-[11px] leading-relaxed text-zinc-500">
          <Cpu size={15} className="mt-0.5 shrink-0 text-zinc-600" />
          <p>
            <span className="font-bold text-zinc-300">No magic numbers:</span> frame rate is still bounded by your CPU and GPU.
            Performance Lab removes avoidable bottlenecks - chunk rendering overhead, excess heap pressure, bad GC pauses and default
            settings that ask too much of weak hardware. Pair a tier with the matching render distance in-game, and close heavy apps
            before launching on 8 GB machines.
          </p>
        </section>
      </div>
    </div>
  );
}
