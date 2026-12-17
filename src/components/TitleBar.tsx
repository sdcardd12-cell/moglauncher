import { Minus, Square, X } from "lucide-react";
import { DownloadsButton } from "./DownloadsPanel";
import { MogMark } from "./MogLogo";

export default function TitleBar() {
  return (
    <div
      className="titlebar-drag flex h-9 shrink-0 items-center justify-between border-b border-border/60 bg-bg-sidebar pl-3 select-none"
      onDoubleClick={() => window.mog.window.maximize()}
    >
      <div className="flex items-center gap-2.5">
        <MogMark size={20} />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-zinc-200">
          Mog<span className="text-accent">Launcher</span>
        </span>
        <span className="hidden rounded-full border border-border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500 sm:inline">
          Forge 0.1
        </span>
      </div>
      <div className="titlebar-no-drag flex h-full">
        <DownloadsButton />
        <button
          aria-label="Minimize"
          onClick={() => window.mog.window.minimize()}
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-bg-card-hover hover:text-zinc-100"
        >
          <Minus size={14} />
        </button>
        <button
          aria-label="Maximize"
          onClick={() => window.mog.window.maximize()}
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-bg-card-hover hover:text-zinc-100"
        >
          <Square size={11} />
        </button>
        <button
          aria-label="Close"
          onClick={() => window.mog.window.close()}
          className="flex h-full w-11 items-center justify-center text-zinc-400 transition-colors hover:bg-red-600 hover:text-white"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
