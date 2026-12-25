import { preferences } from "./config.js";
import { help, helpCloseBtn, player, speedControls, video } from "./dom.js";
import {
  forward,
  replay,
  stepFrame,
  toggleFullScreen,
  togglePictureInPicture,
  togglePlay,
  toggleZoom,
} from "./playback.js";
import { playEpisode } from "./playlists.js";
import { toggleSubtitles } from "./subtitles.js";
import { toggleTimeIndicator } from "./timeline.js";
import { setVolume, showVolumeFeedback, toggleMute } from "./volume.js";

// KEYBOARD SHORTCUTS
document.addEventListener("keydown", (e) => {
  // Leave the browser's and the system's shortcuts alone
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // The start screen keeps the native behavior, to navigate the continue watching list
  if (player.hidden) return;

  // The same with Caps Lock on
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  // Shift is needed for it on most keyboards, so it comes before the Shift shortcuts
  if (key === "?") {
    toggleHelp();
    return;
  }
  // The list of shortcuts handles its own keys, like Esc to close it
  if (help.open) return;

  // Switch videos in a folder
  if (e.shiftKey) {
    if (key === "n") playEpisode(1);
    if (key === "p") playEpisode(-1);
    return;
  }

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

// LIST OF SHORTCUTS
function toggleHelp() {
  if (help.open) {
    help.close();
  } else {
    help.showModal();
    // Rather than the close button, which would look highlighted
    help.focus();
  }
}

helpCloseBtn.onclick = () => help.close();
