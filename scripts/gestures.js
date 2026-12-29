import { preferences } from "./config.js";
import { showControls } from "./controls.js";
import { progressBar, video } from "./dom.js";
import { hideHud, showHud } from "./feedback.js";
import {
  forward,
  isHoldSpeedActive,
  replay,
  showPlaybackFeedback,
  startHoldSpeed,
  stopHoldSpeed,
  toggleFullScreen,
  togglePlay,
  togglePlayback,
} from "./playback.js";
import { hideSeekPreview, showSeekPreviewAt } from "./seek-preview.js";
import { previewTimelineAt, updateTimeline } from "./timeline.js";
import { clamp, secondsToTime } from "./utils.js";

// CLICKS, TAPS, HOLD-TO-SPEED-UP, AND SWIPE-TO-SCRUB ON THE VIDEO
const HOLD_MOVE_THRESHOLD = 12;
const SCRUB_START_THRESHOLD = 18;
const EDGE_GUARD_PX = 24;
const MAX_SCRUB_SPAN_SECONDS = 120;

let lastPointerType;
let lastTap = { zone: null, time: 0 };
let singleTapTimeout;
let clickFeedbackTimeout;

const activeTouchIds = new Set();
let pointerHoldTimer;
let holdPointerId = null;
let holdStartX = 0;
let holdStartY = 0;
let holdTriggered = false;
let scrubState = null;
let suppressClick = false;
let suppressClickTimeout;

function markSuppressClick() {
  suppressClick = true;
  clearTimeout(suppressClickTimeout);
  suppressClickTimeout = setTimeout(() => {
    suppressClick = false;
  }, 150);
}

function clearPointerHold() {
  clearTimeout(pointerHoldTimer);
  pointerHoldTimer = undefined;
  holdPointerId = null;
}

function cancelScrub() {
  if (!scrubState) return;
  scrubState = null;
  updateTimeline();
  hideSeekPreview();
  hideHud();
}

video.addEventListener("pointerdown", (e) => {
  lastPointerType = e.pointerType;
  if (e.pointerType === "touch") {
    activeTouchIds.add(e.pointerId);
    if (activeTouchIds.size > 1) {
      clearPointerHold();
      holdTriggered = false;
      stopHoldSpeed();
      cancelScrub();
      return;
    }
  }

  if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;

  // Leave screen edges free for OS back-swipe gestures
  if (
    e.pointerType === "touch" &&
    (e.clientX < EDGE_GUARD_PX || e.clientX > window.innerWidth - EDGE_GUARD_PX)
  ) {
    return;
  }

  clearPointerHold();
  holdPointerId = e.pointerId;
  holdStartX = e.clientX;
  holdStartY = e.clientY;
  holdTriggered = false;

  pointerHoldTimer = setTimeout(() => {
    pointerHoldTimer = undefined;
    holdTriggered = true;
    clearTimeout(singleTapTimeout);
    clearTimeout(clickFeedbackTimeout);
    startHoldSpeed();
  }, preferences.holdSpeedDelay);
});

video.addEventListener("pointermove", (e) => {
  if (e.pointerId !== holdPointerId && e.pointerId !== scrubState?.pointerId) return;

  const dx = e.clientX - holdStartX;
  const dy = e.clientY - holdStartY;

  if (pointerHoldTimer && Math.hypot(dx, dy) > HOLD_MOVE_THRESHOLD) {
    clearPointerHold();
  }

  if (
    e.pointerType === "touch" &&
    activeTouchIds.size === 1 &&
    !holdTriggered &&
    !isHoldSpeedActive() &&
    Number.isFinite(video.duration) &&
    video.duration > 0
  ) {
    if (!scrubState) {
      if (Math.abs(dx) > SCRUB_START_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.4) {
        scrubState = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startTime: video.currentTime,
          targetTime: video.currentTime,
        };
        clearPointerHold();
        clearTimeout(singleTapTimeout);
        clearTimeout(clickFeedbackTimeout);
        video.setPointerCapture?.(e.pointerId);
      } else {
        return;
      }
    }

    const rect = video.getBoundingClientRect();
    const scrubSpan = Math.min(video.duration, MAX_SCRUB_SPAN_SECONDS);
    const scrubDx = e.clientX - scrubState.startX;
    const target = clamp(
      0,
      scrubState.startTime + (scrubDx / rect.width) * scrubSpan,
      video.duration,
    );
    scrubState.targetTime = target;

    const delta = Math.round(target - scrubState.startTime);
    const sign = delta >= 0 ? "+" : "-";
    showControls();
    previewTimelineAt(target);
    showSeekPreviewAt(target, (target / video.duration) * progressBar.clientWidth);
    showHud(`${secondsToTime(target)} (${sign}${secondsToTime(Math.abs(delta))})`, {
      icon: delta >= 0 ? "fast_forward" : "fast_rewind",
      persistent: true,
    });
  }
});

function handlePointerEnd(e) {
  if (e.pointerType === "touch") {
    activeTouchIds.delete(e.pointerId);
  }

  if (scrubState && e.pointerId === scrubState.pointerId) {
    const target = scrubState.targetTime;
    scrubState = null;
    if (e.type === "pointerup") {
      video.currentTime = target;
    } else {
      updateTimeline();
    }
    hideSeekPreview();
    hideHud();
    markSuppressClick();
  }

  if (e.pointerId !== holdPointerId) return;
  clearPointerHold();
  if (holdTriggered) {
    holdTriggered = false;
    stopHoldSpeed();
    markSuppressClick();
  }
}

video.addEventListener("pointerup", handlePointerEnd);
video.addEventListener("pointercancel", handlePointerEnd);

video.addEventListener("contextmenu", (e) => {
  if (lastPointerType === "touch" || isHoldSpeedActive()) {
    e.preventDefault();
  }
});

video.onclick = (e) => {
  if (suppressClick) {
    suppressClick = false;
    clearTimeout(suppressClickTimeout);
    return;
  }
  if (lastPointerType === "touch") {
    handleTap(e);
  } else {
    handleClick(e);
  }
};

video.addEventListener("dblclick", () => {
  // Taps are handled by handleTap: browsers don't reliably fire this for them
  if (lastPointerType !== "touch") toggleFullScreen();
});

function handleClick(e) {
  togglePlayback();
  clearTimeout(clickFeedbackTimeout);

  // Only show the icon once it's clear this isn't a double click, which undoes
  // the first toggle and goes fullscreen instead
  if (e.detail === 1) {
    clickFeedbackTimeout = setTimeout(showPlaybackFeedback, preferences.doubleTapDelay);
  }
}

// Which third of the video was tapped
function tapZone(e) {
  const rect = video.getBoundingClientRect();
  const position = (e.clientX - rect.left) / rect.width;
  if (position < 1 / 3) return "left";
  if (position > 2 / 3) return "right";
  return "middle";
}

function handleTap(e) {
  const zone = tapZone(e);
  const isRepeated =
    zone === lastTap.zone && e.timeStamp - lastTap.time < preferences.doubleTapDelay;
  lastTap = { zone, time: e.timeStamp };

  clearTimeout(singleTapTimeout);
  clearTimeout(clickFeedbackTimeout);

  if (zone === "middle") {
    togglePlayback();
    if (isRepeated) {
      // The second toggle restored the playback state
      lastTap.zone = null;
      toggleFullScreen();
    } else {
      clickFeedbackTimeout = setTimeout(showPlaybackFeedback, preferences.doubleTapDelay);
    }
  } else if (!isRepeated) {
    // Wait to see whether this is the first half of a double tap
    singleTapTimeout = setTimeout(togglePlay, preferences.doubleTapDelay);
  } else if (zone === "left") {
    // Every further quick tap on the same side skips again
    replay();
  } else {
    forward();
  }
}
