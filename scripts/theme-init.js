// Apply saved color-scheme override before first paint to avoid theme flicker
try {
  const saved = localStorage.getItem("tempo-color-scheme");
  if (saved === "light" || saved === "dark") {
    document.querySelector('meta[name="color-scheme"]').content = saved;
  }
} catch {
  // Storage may be unavailable in restricted contexts
}
