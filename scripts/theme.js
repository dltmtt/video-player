import { themeSwitcher } from "./dom.js";

// Three-state color-scheme selector: Auto (follow system), Light, or Dark
const STORAGE_KEY = "tempo-color-scheme";
const meta = document.querySelector('meta[name="color-scheme"]');
const lightThemeMeta = document.querySelector("#theme-color-light");
const darkThemeMeta = document.querySelector("#theme-color-dark");

function getStoredMode() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === "light" || val === "dark" ? val : "auto";
  } catch {
    return "auto";
  }
}

function applyMode(mode) {
  meta.content = mode === "auto" ? "light dark" : mode;
  if (lightThemeMeta && darkThemeMeta) {
    if (mode === "auto") {
      lightThemeMeta.media = "(prefers-color-scheme: light)";
      darkThemeMeta.media = "(prefers-color-scheme: dark)";
    } else {
      lightThemeMeta.media = mode === "light" ? "all" : "not all";
      darkThemeMeta.media = mode === "dark" ? "all" : "not all";
    }
  }
  updateButtons(mode);
}

function updateButtons(activeMode) {
  if (!themeSwitcher) return;
  for (const btn of themeSwitcher.querySelectorAll("button[data-theme]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.theme === activeMode));
  }
}

themeSwitcher?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-theme]");
  if (!btn) return;
  const mode = btn.dataset.theme;

  try {
    if (mode === "auto") {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, mode);
    }
  } catch {
    // Still apply for this session if storage is blocked
  }

  applyMode(mode);
});

window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY) applyMode(getStoredMode());
});

applyMode(getStoredMode());
