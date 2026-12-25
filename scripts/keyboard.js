import { preferences } from "./config.js";
import { player, speedControls, video } from "./dom.js";
import {
  forward,
  replay,
  stepFrame,
  toggleFullScreen,
  togglePictureInPicture,
  togglePlay,
  toggleZoom,
} from "./playback.js";
import { toggleSubtitles } from "./subtitles.js";
import { toggleTimeIndicator } from "./timeline.js";
import { setVolume, showVolumeFeedback, toggleMute } from "./volume.js";

// KEYBOARD SHORTCUTS
document.addEventListener("keydown", (e) => {
  // Leave the browser's and the system's shortcuts alone
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  // The start screen keeps the native behavior, to navigate the recent videos
  if (player.hidden) return;

  // The same with Caps Lock on
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  // Sometimes somehow when a button is pressed, an element is focused
  if (e.key !== " " && document.activeElement.tagName !== "INPUT") {
    document.activeElement.blur();
  }

  switch (key) {
    case " ": // Toggle play
    case "k":
      if (document.activeElement.tagName === "BUTTON") break;
      togglePlay();
      break;
    case "s": // Slow down
      speedControls.stepDown();
      speedControls.dispatchEvent(new Event("change"));
      break;
    case "d": // Speed up
      speedControls.stepUp();
      speedControls.dispatchEvent(new Event("change"));
      break;
    case "z": // Rewind
    case "ArrowLeft":
      if (document.activeElement.tagName !== "INPUT") replay();
      break;
    case "x": // Advance
    case "ArrowRight":
      if (document.activeElement.tagName !== "INPUT") forward();
      break;
    case ",": // Previous frame
    case ".": // Next frame
      // Also typed in the speed input
      if (document.activeElement.tagName !== "INPUT") stepFrame(key === "," ? -1 : 1);
      break;
    case "ArrowUp": // Volume up
    case "ArrowDown": // Volume down
      // The speed input uses these keys itself
      if (document.activeElement.tagName === "INPUT") break;
      e.preventDefault();
      setVolume(
        (video.muted ? 0 : video.volume) + (e.key === "ArrowUp" ? 1 : -1) * preferences.volumeStep,
      );
      showVolumeFeedback();
      break;
    case "m": // Toggle mute
      toggleMute();
      showVolumeFeedback();
      break;
    case "r": // Reset speed
      video.playbackRate = video.defaultPlaybackRate;
      break;
    case "t": // Toggle time indicator
      toggleTimeIndicator();
      break;
    case "a": // Preferred fast speed
      video.playbackRate = preferences.speed;
      break;
    case "v": // Toggle subtitles
      toggleSubtitles();
      break;
    case "c": // Toggle zoom
      toggleZoom();
      break;
    case "p": // Toggle PiP
      togglePictureInPicture();
      break;
    case "f":
    case "Enter":
      if (document.activeElement.tagName !== "BUTTON" && document.activeElement.tagName !== "INPUT")
        toggleFullScreen();
  }
});

