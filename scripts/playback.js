import { preferences } from "./config.js";
import {
  forwardBtn,
  fullscreenBtn,
  pipBtn,
  playBtn,
  player,
  replayBtn,
  speedControls,
  video,
  zoomBtn,
} from "./dom.js";
import { showFeedback } from "./feedback.js";
import { updateTimeIndicator } from "./timeline.js";
import { clamp } from "./utils.js";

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

export function replay() {
  video.currentTime = Math.max(video.currentTime - preferences.timeSkip, 0);
  showFeedback("replay_10", 1 / 6);
}

export function forward() {
  video.currentTime = Math.min(video.currentTime + preferences.timeSkip, video.duration);
  showFeedback("forward_10", 5 / 6);
}

// Speed
video.onratechange = () => {
  speedControls.value = video.playbackRate.toFixed(2);
  updateTimeIndicator();
};

speedControls.onchange = () => {
  // Caused by keyboard shortcuts
  speedControls.value = Number.parseFloat(speedControls.value).toFixed(2);
  video.playbackRate = clamp(0.1, speedControls.value, 16);
};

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

export function toggleZoom() {
  const zoomed = player.toggleAttribute("data-zoomed");
  zoomBtn.setAttribute("aria-pressed", zoomed);
  zoomBtn.textContent = zoomed ? "crop_free" : "zoom_out_map";
}

// Picture-in-Picture
// Not available in every browser, like Firefox
pipBtn.hidden = !document.pictureInPictureEnabled;
pipBtn.onclick = togglePictureInPicture;
video.addEventListener("enterpictureinpicture", () => pipBtn.setAttribute("aria-pressed", true));
video.addEventListener("leavepictureinpicture", () => pipBtn.setAttribute("aria-pressed", false));

export function togglePictureInPicture() {
  if (document.pictureInPictureElement) {
    document.exitPictureInPicture();
  } else {
    video.requestPictureInPicture();
  }
}
