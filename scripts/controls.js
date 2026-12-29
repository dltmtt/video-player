import { preferences } from "./config.js";
import {
  controls,
  expandControlsBtn,
  pinBtn,
  player,
  playlistPopup,
  speedPopup,
  subtitlesPopup,
  topBar,
  video,
  videoScreen,
} from "./dom.js";

// CONTROLS VISIBILITY
let controlsHideTimeout;
let expandHoverTimeout;
let controlsExpandPinned = false;
let suppressHoverExpand = false;

// In fullscreen, the controls hide after a moment without activity (see the CSS)
for (const event of ["pointermove", "pointerdown", "keydown"]) {
  document.addEventListener(event, showControls);
}
document.addEventListener("fullscreenchange", showControls);
speedPopup.addEventListener("toggle", showControls);
playlistPopup.addEventListener("toggle", showControls);
subtitlesPopup.addEventListener("toggle", showControls);
video.addEventListener("play", showControls);
video.addEventListener("pause", showControls);
video.addEventListener("emptied", () => setControlsExpanded(false));

function setControlsExpanded(expanded, { pinned = false } = {}) {
  clearTimeout(expandHoverTimeout);
  expandHoverTimeout = undefined;
  controlsExpandPinned = expanded && pinned;
  if (expanded) {
    controls.dataset.expanded = "true";
  } else {
    delete controls.dataset.expanded;
  }
  if (controlsExpandPinned) {
    controls.dataset.expandedPinned = "true";
  } else {
    delete controls.dataset.expandedPinned;
  }
  expandControlsBtn.setAttribute("aria-expanded", String(expanded));
  expandControlsBtn.textContent = expanded ? "chevron_right" : "chevron_left";
  const label = !expanded
    ? "More controls"
    : controlsExpandPinned
      ? "Fewer controls"
      : "Keep controls open";
  expandControlsBtn.setAttribute("aria-label", label);
  expandControlsBtn.title = label;
}

expandControlsBtn.addEventListener("pointerenter", (e) => {
  if (e.pointerType !== "mouse" || suppressHoverExpand) return;
  if (controls.dataset.expanded !== "true") {
    setControlsExpanded(true, { pinned: false });
    showControls();
  }
});

expandControlsBtn.addEventListener("pointerleave", () => {
  suppressHoverExpand = false;
});

controls.addEventListener("pointerenter", () => {
  clearTimeout(expandHoverTimeout);
  expandHoverTimeout = undefined;
});

controls.addEventListener("pointerleave", (e) => {
  suppressHoverExpand = false;
  if (
    e.pointerType !== "mouse" ||
    controls.dataset.expanded !== "true" ||
    controlsExpandPinned
  ) {
    return;
  }
  expandHoverTimeout = setTimeout(() => {
    expandHoverTimeout = undefined;
    if (!controlsExpandPinned) {
      setControlsExpanded(false);
    }
  }, 240);
});

expandControlsBtn.addEventListener("click", () => {
  if (controlsExpandPinned) {
    suppressHoverExpand = true;
    setControlsExpanded(false);
  } else {
    setControlsExpanded(true, { pinned: true });
  }
  showControls();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && controls.dataset.expanded === "true") {
    setControlsExpanded(false);
    showControls();
  }
});

export function showControls() {
  delete player.dataset.idle;
  clearTimeout(controlsHideTimeout);
  controlsHideTimeout = setTimeout(hideControls, preferences.controlsHideDelay);
}

function hideControls() {
  // Stay while paused, or while the controls, top bar, or a popover are being used
  if (
    video.paused ||
    controls.matches(":hover, :has(:focus-visible), :has(:popover-open)") ||
    topBar.matches(":hover, :has(:focus-visible)") ||
    videoScreen.matches(":has(:popover-open)")
  ) {
    return;
  }
  if (!controlsExpandPinned || document.fullscreenElement) {
    setControlsExpanded(false);
  }
  player.dataset.idle = "true";
}

// Whether the controls stay on screen in fullscreen instead of hiding
const PIN_STORAGE_KEY = "video-player-pin-controls";

setControlsPinned(localStorage.getItem(PIN_STORAGE_KEY) === "true");
pinBtn.onclick = toggleControlsPin;
function toggleControlsPin() {
  const pinned = !("pinned" in player.dataset);
  localStorage.setItem(PIN_STORAGE_KEY, pinned);

  // The video makes room for pinned controls: slide instead of jumping
  const from = getComputedStyle(videoScreen).marginBottom;
  setControlsPinned(pinned);
  const to = getComputedStyle(videoScreen).marginBottom;

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    refreshSubtitles();
    showControls();
    return;
  }

  const animation = videoScreen.animate([{ marginBottom: from }, { marginBottom: to }], {
    duration: 250,
    easing: "ease-in-out",
  });
  // Chrome only lays the current subtitle out again when it's shown anew
  animation.onfinish = refreshSubtitles;
  showControls();
}

function refreshSubtitles() {
  for (const track of video.textTracks) {
    if (track.mode !== "showing") continue;
    track.mode = "hidden";
    requestAnimationFrame(() => {
      track.mode = "showing";
    });
  }
}

function setControlsPinned(pinned) {
  player.toggleAttribute("data-pinned", pinned);
  pinBtn.setAttribute("aria-pressed", pinned);
}
