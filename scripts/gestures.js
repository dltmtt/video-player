import { preferences } from "./config.js";
import { video } from "./dom.js";
import {
  forward,
  replay,
  showPlaybackFeedback,
  toggleFullScreen,
  togglePlay,
  togglePlayback,
} from "./playback.js";

// CLICKS AND TAPS ON THE VIDEO
let lastPointerType;
let lastTap = { zone: null, time: 0 };
let singleTapTimeout;
let clickFeedbackTimeout;

video.addEventListener("pointerdown", (e) => {
  lastPointerType = e.pointerType;
});
video.onclick = (e) => {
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
