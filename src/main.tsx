import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { restoreAppearance } from "./lib/appearance";

restoreAppearance();

// Apply the last-used theme before first paint; App re-syncs from settings.
try {
  const saved = localStorage.getItem("theme");
  if (saved) document.documentElement.dataset.theme = saved;
} catch {
  /* ignore */
}

/**
 * Desktop builds get the real Tauri bridge. Plain browsers (dev previews,
 * screenshots, UI work) get the in-memory demo bridge instead, so the whole
 * interface is usable without the Rust shell.
 */
async function boot() {
  if ("__TAURI_INTERNALS__" in window) {
    await import("./lib/tauri-bridge");
  } else {
    const { installDemoBridge } = await import("./lib/demo-bridge");
    installDemoBridge();
  }

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void boot();
