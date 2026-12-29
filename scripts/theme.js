import { themeBtn } from "./dom.js";

// Two-state color-scheme override following system preference by default
const STORAGE_KEY = "tempo-color-scheme";
const meta = document.querySelector('meta[name="color-scheme"]');
const darkQuery = matchMedia("(prefers-color-scheme: dark)");

function getStored() {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    return val === "light" || val === "dark" ? val : null;
  } catch {
    return null;
  }
}

function getSystemScheme() {
  return darkQuery.matches ? "dark" : "light";
}

function getRenderedScheme() {
  return getStored() ?? getSystemScheme();
}

function applyScheme(stored) {
  meta.content = stored ?? "light dark";
  updateButton();
}

function updateButton() {
  if (!themeBtn) return;
  const rendered = getRenderedScheme();
  const next = rendered === "dark" ? "light" : "dark";
  const icon = themeBtn.querySelector(".material-symbols-rounded");
  const label = themeBtn.querySelector(".theme-label");
  if (icon) icon.textContent = rendered === "dark" ? "light_mode" : "dark_mode";
  if (label) label.textContent = next === "light" ? "Light theme" : "Dark theme";
  themeBtn.setAttribute("aria-label", `Switch to ${next} theme`);
  themeBtn.title = getStored()
    ? `Theme pinned to ${rendered} (click to switch to ${next})`
    : `Following system theme (${rendered}) — click to switch to ${next}`;
}

function toggleTheme() {
  const target = getRenderedScheme() === "dark" ? "light" : "dark";
  const system = getSystemScheme();
  let stored = null;

  try {
    if (target === system) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, target);
      stored = target;
    }
  } catch {
    stored = target === system ? null : target;
  }

  applyScheme(stored);
}

themeBtn?.addEventListener("click", toggleTheme);
darkQuery.addEventListener("change", updateButton);
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY) applyScheme(getStored());
});

updateButton();
