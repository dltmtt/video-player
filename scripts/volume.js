import { preferences } from "./config.js";
import { muteBtn, video, volumeBar, volumeControl, volumePercentage } from "./dom.js";
import { showHud } from "./feedback.js";
import { clamp } from "./utils.js";

let volumeFeedbackTimeout;

// Volume
// Every "video-player_" entry is the saved state of one video, so use another key
const VOLUME_STORAGE_KEY = "video-player-volume";

const savedVolume = JSON.parse(localStorage.getItem(VOLUME_STORAGE_KEY));
if (savedVolume) {
  video.volume = savedVolume.volume;
  video.muted = savedVolume.muted;
}
updateVolumeControls();

muteBtn.onclick = toggleMute;
volumeBar.oninput = () => setVolume(volumeBar.valueAsNumber);
// Keep the arrow keys bound to the shortcuts, like for the progress bar
volumeBar.onfocus = () => volumeBar.blur();

video.onvolumechange = () => {
  updateVolumeControls();
  localStorage.setItem(
    VOLUME_STORAGE_KEY,
    JSON.stringify({ volume: video.volume, muted: video.muted }),
  );
};

export function setVolume(volume) {
  // Round to avoid floating point drift when stepping
  video.volume = clamp(0, Math.round(volume * 100) / 100, 1);
  video.muted = video.volume === 0;
}

export function toggleMute() {
  if (video.muted || video.volume === 0) {
    video.muted = false;
    // Unmuting at zero volume would still be silent
    if (video.volume === 0) video.volume = 0.5;
  } else {
    video.muted = true;
  }
}

// Show the slider for a moment, as feedback for keyboard shortcuts
export function showVolumeFeedback() {
  clearTimeout(volumeFeedbackTimeout);
  volumeControl.dataset.visible = "true";
  volumeFeedbackTimeout = setTimeout(() => {
    delete volumeControl.dataset.visible;
  }, preferences.volumeFeedbackDuration);

  const muted = video.muted || video.volume === 0;
  showHud(muted ? "Muted" : `${Math.round(video.volume * 100)}%`, {
    icon: muteBtn.textContent.trim(),
  });
}

function updateVolumeControls() {
  const level = video.muted ? 0 : video.volume;

  volumeBar.value = level;
  volumeBar.style.setProperty("--volume", `${level * 100}%`);
  volumePercentage.value = Math.round(level * 100);

  if (level === 0) {
    muteBtn.textContent = "volume_off";
  } else {
    muteBtn.textContent = level < 0.5 ? "volume_down" : "volume_up";
  }
  const label = level === 0 ? "Unmute" : "Mute";
  muteBtn.setAttribute("aria-label", label);
  muteBtn.title = `${label} (M)`;
}
