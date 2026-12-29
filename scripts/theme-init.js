// Apply saved color-scheme override before first paint to avoid theme flicker
try {
  const saved = localStorage.getItem("tempo-color-scheme");
  if (saved === "light" || saved === "dark") {
    document.querySelector('meta[name="color-scheme"]').content = saved;
    const lightMeta = document.querySelector("#theme-color-light");
    const darkMeta = document.querySelector("#theme-color-dark");
    if (lightMeta && darkMeta) {
      lightMeta.media = saved === "light" ? "all" : "not all";
      darkMeta.media = saved === "dark" ? "all" : "not all";
    }
  }
} catch {
  // Storage may be unavailable in restricted contexts
}
