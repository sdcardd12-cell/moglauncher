import {
  Play,
  Compass,
  Palette,
  Settings as SettingsIcon,
  Terminal,
  Library,
  Pickaxe,
  Gauge,
  ArrowUpRight,
  Flame,
} from "lucide-react";

export type Page = "play" | "library" | "browse" | "mining" | "performance" | "skins" | "settings";

const NAV_SECTIONS: {
  label: string;
  items: { id: Page; label: string; icon: typeof Play; badge?: string }[];
}[] = [
  {
    label: "Play",
    items: [
      { id: "play", label: "Home", icon: Play },
      { id: "library", label: "Library", icon: Library },
      { id: "browse", label: "Browse", icon: Compass },
    ],
  },
  {
    label: "MogCraft",
    items: [
      { id: "mining", label: "Ironbound", icon: Pickaxe, badge: "NEW" },
      { id: "performance", label: "Performance", icon: Gauge },
      { id: "skins", label: "Skins", icon: Palette },
    ],
  },
];

interface SidebarProps {
  currentPage: Page;
  onNavigate: (page: Page) => void;
  logsOpen: boolean;
  onToggleLogs: () => void;
}

export default function Sidebar({ currentPage, onNavigate, logsOpen, onToggleLogs }: SidebarProps) {
  return (
    <aside className="flex w-[216px] shrink-0 flex-col bg-bg-sidebar px-3 pb-3 pt-4">
      <div className="flex-1 overflow-y-auto pr-0.5">
        {NAV_SECTIONS.map((section, sectionIndex) => (
          <div key={section.label} className={sectionIndex === 0 ? "" : "mt-6"}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-zinc-600">
              {section.label}
            </p>
            <nav className="flex flex-col gap-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    title={item.label}
                    onClick={() => onNavigate(item.id)}
                    className={`group relative flex h-10 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-semibold transition-all ${
                      active
                        ? "bg-accent/12 text-accent shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--color-accent)_22%,transparent)]"
                        : "text-zinc-400 hover:bg-bg-card hover:text-zinc-100"
                    }`}
                  >
                    {active && (
                      <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent" />
                    )}
                    <Icon
                      size={17}
                      className={active ? "text-accent" : "text-zinc-500 transition-colors group-hover:text-zinc-200"}
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className="rounded-md bg-accent/15 px-1.5 py-0.5 text-[8px] font-extrabold tracking-[0.12em] text-accent">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        ))}

        {/* Ironbound field note */}
        <button
          onClick={() => onNavigate("mining")}
          className="group relative mt-6 block w-full overflow-hidden rounded-2xl border border-accent/25 bg-bg-card p-3.5 text-left transition-colors hover:border-accent/50"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--color-accent) 16%, var(--color-bg-card)) 0%, var(--color-bg-card) 55%, color-mix(in srgb, var(--color-accent) 6%, var(--color-bg-card)) 100%)",
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-accent/20 blur-2xl"
          />
          <div className="relative flex items-center justify-between">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <Flame size={15} />
            </span>
            <ArrowUpRight
              size={14}
              className="text-zinc-600 transition-colors group-hover:text-accent"
            />
          </div>
          <p className="relative mt-3 text-[10px] font-bold uppercase tracking-[0.18em] text-accent">
            First-party module
          </p>
          <p className="relative mt-1 font-pixel text-[10px] leading-relaxed text-zinc-100">
            Ironbound
          </p>
          <p className="relative mt-1.5 text-[11px] leading-relaxed text-zinc-500">
            Vein mining, smarter iron and a deeper mining loop.
          </p>
        </button>
      </div>

      <div className="mt-3 border-t border-border/70 pt-2">
        <button
          title="Settings"
          onClick={() => onNavigate("settings")}
          className={`flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[12px] font-semibold transition-colors ${
            currentPage === "settings"
              ? "bg-bg-card-hover text-accent"
              : "text-zinc-500 hover:bg-bg-card hover:text-zinc-200"
          }`}
        >
          <SettingsIcon size={15} />
          <span className="flex-1 text-left">Settings</span>
          <span className="mog-kbd">SET</span>
        </button>
        <button
          title="Game logs"
          onClick={onToggleLogs}
          className={`flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[12px] font-semibold transition-colors ${
            logsOpen ? "bg-bg-card-hover text-accent" : "text-zinc-500 hover:bg-bg-card hover:text-zinc-200"
          }`}
        >
          <Terminal size={15} />
          <span className="flex-1 text-left">Live logs</span>
          <span className="mog-kbd">LOG</span>
        </button>
        <div className="mt-1 flex items-center justify-between px-3 py-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-zinc-600">
            v0.1.0 · Forge
          </span>
          <span className="flex items-center gap-1.5 text-[10px] text-zinc-600">
            <span className="h-1.5 w-1.5 rounded-full bg-verdant" />
            Local-first
          </span>
        </div>
      </div>
    </aside>
  );
}
