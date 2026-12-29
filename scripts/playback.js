import { preferences } from "./config.js";
import {
  forwardBtn,
  fullscreenBtn,
  moreForwardBtn,
  morePipBtn,
  morePopup,
  moreReplayBtn,
  moreZoomBtn,
  moreZoomLabel,
  pipBtn,
  playBtn,
  player,
  replayBtn,
  speedBtn,
  speedControls,
  speedDecreaseBtn,
  speedIncreaseBtn,
  speedPopup,
  speedPresets,
  video,
  zoomBtn,
} from "./dom.js";
import { hideHud, showFeedback, showHud, showSkipFeedback } from "./feedback.js";
import { updateTimeIndicator, updateTimeline } from "./timeline.js";
import { clamp, formatSpeed } from "./utils.js";

// PLAYBACK

// Play/pause
playBtn.onclick = togglePlay;

video.onpause = () => {
  playBtn.textContent = "play_arrow";
};
video.onplay = () => {
  playBtn.textContent = "pause";
};

video.addEventListener("emptied", () => {
  // Needed when another video is loaded while the current one is playing
  playBtn.textContent = "play_arrow";
});

export function togglePlayback() {
  if (video.paused) {
    video.play();
  } else {
    video.pause();
  }
}

export function showPlaybackFeedback() {
  showFeedback(video.paused ? "pause" : "play_arrow");
}

export function togglePlay() {
  togglePlayback();
  showPlaybackFeedback();
}

// Skip
replayBtn.onclick = replay;
forwardBtn.onclick = forward;
moreReplayBtn.onclick = replay;
moreForwardBtn.onclick = forward;

export function replay() {
  video.currentTime = Math.max(video.currentTime - preferences.timeSkip, 0);
  updateTimeline();
  showSkipFeedback(-preferences.timeSkip);
}

export function forward() {
  video.currentTime = Math.min(video.currentTime + preferences.timeSkip, video.duration);
  updateTimeline();
  showSkipFeedback(preferences.timeSkip);
}

// Frame by frame
// Browsers don't expose the frame rate: measure it from the frames shown during
// playback, assuming 30 fps until then
const DEFAULT_FRAME_DURATION = 1 / 30;
let frameDuration = DEFAULT_FRAME_DURATION;
let lastFrame = null;

function measureFrame(_now, frame) {
  // Only consecutive frames during playback, at normal speed or slower. The
  // callback also runs after seeking while paused, keeping lastFrame current
  if (
    lastFrame &&
    frame.presentedFrames - lastFrame.presentedFrames === 1 &&
    !video.paused &&
    video.playbackRate <= 1 &&
    !video.seeking
  ) {
    const duration = frame.mediaTime - lastFrame.mediaTime;
    // The shortest one, in case a frame was skipped
    if (duration > 0 && (frameDuration === DEFAULT_FRAME_DURATION || duration < frameDuration)) {
      frameDuration = duration;
    }
  }
  lastFrame = frame;
  video.requestVideoFrameCallback(measureFrame);
}

if ("requestVideoFrameCallback" in HTMLVideoElement.prototype) {
  video.addEventListener("loadstart", () => {
    frameDuration = DEFAULT_FRAME_DURATION;
    lastFrame = null;
  });
  video.requestVideoFrameCallback(measureFrame);
}

// Pauses, then shows the previous (-1) or next (1) frame
let stepTarget;
export function stepFrame(direction) {
  video.pause();
  // Start from the frame on screen, or from the one still being sought when the
  // key repeats quickly
  const current =
    video.seeking && stepTarget !== undefined
      ? stepTarget - frameDuration / 2
      : (lastFrame?.mediaTime ?? video.currentTime);
  // Aim at the middle of the frame: its edges can round to the neighboring one
  stepTarget = clamp(0, current + (direction + 0.5) * frameDuration, video.duration);
  video.currentTime = stepTarget;
  showHud(direction > 0 ? "+1 frame" : "-1 frame", {
    icon: direction > 0 ? "skip_next" : "skip_previous",
  });
}

// Speed
function updateSpeedControls() {
  const rate = video.playbackRate;
  speedBtn.textContent = formatSpeed(rate);
  if (Math.abs(rate - 1) > 0.001) {
    speedBtn.dataset.active = "true";
  } else {
    delete speedBtn.dataset.active;
  }
  speedControls.value = rate.toFixed(2);
  for (const btn of speedPresets.querySelectorAll("button[data-speed]")) {
    const active = Math.abs(Number(btn.dataset.speed) - rate) < 0.005;
    btn.setAttribute("aria-pressed", String(active));
  }
}

export function setPlaybackRate(rate, { announce = true } = {}) {
  const clamped = clamp(0.1, Math.round(Number(rate) * 100) / 100, 16);
  video.playbackRate = clamped;
  updateSpeedControls();
  if (announce) {
    showHud(formatSpeed(clamped), { icon: "speed" });
  }
}

export function stepPlaybackRate(direction) {
  setPlaybackRate(video.playbackRate + direction * 0.1);
}

video.onratechange = () => {
  updateSpeedControls();
  updateTimeIndicator();
};

speedControls.onchange = () => {
  const parsed = Number.parseFloat(speedControls.value);
  setPlaybackRate(Number.isFinite(parsed) ? parsed : video.playbackRate);
};

speedControls.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    if (e.isComposing || e.keyCode === 229) return;
    speedControls.dispatchEvent(new Event("change"));
    speedControls.blur();
    speedPopup.hidePopover?.();
  }
});

speedPresets.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-speed]");
  if (!btn) return;
  setPlaybackRate(Number(btn.dataset.speed));
  speedPopup.hidePopover?.();
});

speedDecreaseBtn.onclick = () => stepPlaybackRate(-1);
speedIncreaseBtn.onclick = () => stepPlaybackRate(1);

updateSpeedControls();

// Hold-to-speed-up
let holdSpeedState = null;

export function isHoldSpeedActive() {
  return holdSpeedState !== null;
}

export function getBasePlaybackRate() {
  return holdSpeedState ? holdSpeedState.previousRate : video.playbackRate;
}

export function startHoldSpeed() {
  if (holdSpeedState || !video.src || video.ended) return;

  const previousRate = video.playbackRate;
  const wasPaused = video.paused;
  const targetRate =
    previousRate < preferences.holdSpeed
      ? preferences.holdSpeed
      : clamp(0.1, Number((previousRate * 2).toFixed(2)), 16);

  holdSpeedState = { previousRate, wasPaused };
  video.playbackRate = targetRate;
  if (wasPaused) {
    video.play().catch(() => {});
  }
  showHud(formatSpeed(targetRate), { icon: "fast_forward", persistent: true });
}

export function stopHoldSpeed() {
  if (!holdSpeedState) return false;

  const { previousRate, wasPaused } = holdSpeedState;
  holdSpeedState = null;
  video.playbackRate = previousRate;
  if (wasPaused) {
    video.pause();
  }
  hideHud();
  return true;
}

window.addEventListener("blur", stopHoldSpeed);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") stopHoldSpeed();
});
video.addEventListener("loadstart", stopHoldSpeed);
video.addEventListener("ended", stopHoldSpeed);

// Fullscreen

fullscreenBtn.onclick = toggleFullScreen;
document.onfullscreenchange = () => {
  fullscreenBtn.textContent = document.fullscreenElement ? "fullscreen_exit" : "fullscreen";
  // Here rather than in toggleFullScreen, to also catch exiting with Esc
  showFeedback(document.fullscreenElement ? "fullscreen" : "fullscreen_exit");
};

export function toggleFullScreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (player.requestFullscreen) {
    player.requestFullscreen();
  } else {
    // iPhones can only show the video itself fullscreen, with their own controls
    video.webkitEnterFullscreen?.();
  }
}

// Zoom
zoomBtn.onclick = toggleZoom;
moreZoomBtn.onclick = () => {
  toggleZoom();
  morePopup.hidePopover?.();
};

export function toggleZoom() {
  const zoomed = player.toggleAttribute("data-zoomed");
  const icon = zoomed ? "crop_free" : "zoom_out_map";
  zoomBtn.setAttribute("aria-pressed", zoomed);
  zoomBtn.textContent = icon;
  moreZoomBtn.setAttribute("aria-pressed", zoomed);
  const moreIcon = moreZoomBtn.querySelector(".material-symbols-rounded");
  if (moreIcon) moreIcon.textContent = icon;
  moreZoomLabel.textContent = zoomed ? "Fit to screen" : "Zoom to fill";
  showHud(zoomed ? "Zoom: Fill" : "Zoom: Fit", { icon });
}

// Picture-in-Picture
// Not available in every browser, like Firefox
pipBtn.hidden = !document.pictureInPictureEnabled;
morePipBtn.hidden = !document.pictureInPictureEnabled;
pipBtn.onclick = togglePictureInPicture;
morePipBtn.onclick = () => {
  togglePictureInPicture();
  morePopup.hidePopover?.();
};
video.addEventListener("enterpictureinpicture", () => {
  pipBtn.setAttribute("aria-pressed", true);
  morePipBtn.setAttribute("aria-pressed", true);
});
video.addEventListener("leavepictureinpicture", () => {
  pipBtn.setAttribute("aria-pressed", false);
  morePipBtn.setAttribute("aria-pressed", false);
});

export function togglePictureInPicture() {
  if (document.pictureInPictureElement) {
    document.exitPictureInPicture();
  } else {
    video.requestPictureInPicture();
  }
}

// Screen Wake Lock
let wakeLock = null;
let wakeLockPending = false;

async function requestWakeLock() {
  if (
    !("wakeLock" in navigator) ||
    wakeLock ||
    wakeLockPending ||
    video.paused ||
    video.ended ||
    document.visibilityState !== "visible"
  ) {
    return;
  }

  wakeLockPending = true;
  try {
    const sentinel = await navigator.wakeLock.request("screen");
    if (video.paused || video.ended || document.visibilityState !== "visible") {
      await sentinel.release();
      return;
    }
    wakeLock = sentinel;
    sentinel.addEventListener("release", () => {
      if (wakeLock === sentinel) wakeLock = null;
    });
  } catch {
    // Low battery mode or browser policy may deny wake locks
  } finally {
    wakeLockPending = false;
  }
}

async function releaseWakeLock() {
  const sentinel = wakeLock;
  wakeLock = null;
  try {
    await sentinel?.release();
  } catch {
    // Already released
  }
}

video.addEventListener("play", requestWakeLock);
video.addEventListener("pause", releaseWakeLock);
video.addEventListener("ended", releaseWakeLock);
video.addEventListener("emptied", releaseWakeLock);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !video.paused && !video.ended) {
    requestWakeLock();
  }
});
