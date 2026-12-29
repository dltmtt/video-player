import { preferences } from "./config.js";
import { help, helpBtn, helpCloseBtn, player, startHelpBtn, video, whatsNewDialog } from "./dom.js";
import { showHud } from "./feedback.js";
import { secondsToTime, setupDialog } from "./utils.js";
import {
  forward,
  isHoldSpeedActive,
  replay,
  setPlaybackRate,
  startHoldSpeed,
  stepFrame,
  stepPlaybackRate,
  stopHoldSpeed,
  toggleFullScreen,
  togglePictureInPicture,
  togglePlay,
  toggleZoom,
} from "./playback.js";
import { playEpisode } from "./playlists.js";
import { adjustSubtitleOffset, toggleSubtitles } from "./subtitles.js";
import { toggleTimeIndicator } from "./timeline.js";
import { showVolumeFeedback, stepVolume, toggleMute } from "./volume.js";

// KEYBOARD SHORTCUTS
let spaceHoldTimer;
let spaceHoldPending = false;

window.addEventListener("blur", () => {
  clearTimeout(spaceHoldTimer);
  spaceHoldTimer = undefined;
  spaceHoldPending = false;
});

document.addEventListener("keyup", (e) => {
  if (e.key !== " " || !spaceHoldPending) return;
  spaceHoldPending = false;
  clearTimeout(spaceHoldTimer);
  spaceHoldTimer = undefined;
  // A quick tap toggles play/pause; releasing a hold restores speed instead
  if (!stopHoldSpeed()) togglePlay();
});

document.addEventListener("keydown", (e) => {
  // Leave the browser's and the system's shortcuts alone
  if (e.ctrlKey || e.altKey || e.metaKey) return;

  // The same with Caps Lock on
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

  // Don't stack shortcuts on top of the What's New dialog
  if (whatsNewDialog.open) return;

  // Shift is needed for it on most keyboards, so it comes before the Shift shortcuts
  if (key === "?" && document.activeElement.tagName !== "INPUT") {
    toggleHelp();
    return;
  }
  // The list of shortcuts handles its own keys, like Esc to close it
  if (help.open) return;

  // The start screen keeps native behavior for navigating continue watching
  if (player.hidden) return;

  // Let inputs handle their own typing, arrows, and Enter (Esc still closes popovers)
  if (document.activeElement.tagName === "INPUT" && key !== "Escape") return;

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

  // Number keys 0-9 jump to 0%-90% of the video
  if (key >= "0" && key <= "9" && Number.isFinite(video.duration) && video.duration > 0) {
    const percent = Number(key) * 10;
    const target = (Number(key) / 10) * video.duration;
    video.currentTime = target;
    showHud(`${percent}% · ${secondsToTime(target)}`, { icon: "schedule" });
    return;
  }

  switch (key) {
    case " ": // Tap to toggle play, hold for temporary fast speed
      if (document.activeElement.tagName === "BUTTON") break;
      e.preventDefault();
      if (e.repeat || spaceHoldPending || isHoldSpeedActive()) break;
      spaceHoldPending = true;
      spaceHoldTimer = setTimeout(() => {
        spaceHoldTimer = undefined;
        startHoldSpeed();
      }, preferences.holdSpeedDelay);
      break;
    case "k":
      if (document.activeElement.tagName === "BUTTON") break;
      togglePlay();
      break;
    case "s": // Slow down
      stepPlaybackRate(-1);
      break;
    case "d": // Speed up
      stepPlaybackRate(1);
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
      stepVolume(e.key === "ArrowUp" ? 1 : -1);
      showVolumeFeedback();
      break;
    case "m": // Toggle mute
      toggleMute();
      showVolumeFeedback();
      break;
    case "r": // Reset speed
      setPlaybackRate(video.defaultPlaybackRate);
      break;
    case "t": // Toggle time indicator
      toggleTimeIndicator();
      break;
    case "a": // Preferred fast speed
      setPlaybackRate(preferences.speed);
      break;
    case "v": // Toggle subtitles
      toggleSubtitles();
      break;
    case "g": // Subtitles earlier
      adjustSubtitleOffset(-0.25);
      break;
    case "h": // Subtitles later
      adjustSubtitleOffset(0.25);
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
const { toggle: toggleHelp } = setupDialog(help, helpCloseBtn);
helpBtn.onclick = toggleHelp;
startHelpBtn?.addEventListener("click", toggleHelp);
