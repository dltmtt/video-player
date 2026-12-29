import { preferences } from "./config.js";
import { muteBtn, video, volumeBar, volumeControl, volumePercentage } from "./dom.js";
import { showHud } from "./feedback.js";
import { clamp } from "./utils.js";

let volumeFeedbackTimeout;

// Volume (0–100% in 5% steps on bottom half, 100–300% boost in 10% steps on top half)
// Every "video-player_" entry is the saved state of one video, so use another key
const VOLUME_STORAGE_KEY = "video-player-volume";
const SLIDER_MID = 20;
const SLIDER_MAX = 40;

function sliderToVolume(sliderValue) {
  if (sliderValue <= SLIDER_MID) {
    return Number((sliderValue * 0.05).toFixed(2));
  }
  return Number((1 + (sliderValue - SLIDER_MID) * 0.1).toFixed(2));
}

function volumeToSlider(level) {
  if (level <= 1) {
    return Math.round(level / 0.05);
  }
  return Math.round(SLIDER_MID + (level - 1) / 0.1);
}

// Lazy Web Audio graph for boosting above 100% with soft limiting
let audioContext;
let sourceNode;
let gainNode;
let compressorNode;
let internalVolumeChange = false;

function ensureAudioGraph() {
  if (audioContext) return true;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    audioContext = new AudioCtx();
    sourceNode = audioContext.createMediaElementSource(video);
    gainNode = audioContext.createGain();
    compressorNode = audioContext.createDynamicsCompressor();
    compressorNode.threshold.value = -2;
    compressorNode.knee.value = 6;
    compressorNode.ratio.value = 1;
    compressorNode.attack.value = 0.003;
    compressorNode.release.value = 0.1;

    sourceNode.connect(gainNode);
    gainNode.connect(compressorNode);
    compressorNode.connect(audioContext.destination);
    return true;
  } catch {
    audioContext = undefined;
    return false;
  }
}

function applyAudioGain() {
  const needsBoost = !video.muted && volumeLevel > 1;
  if (needsBoost && !ensureAudioGraph()) return;
  if (!audioContext) return;

  if (audioContext.state === "suspended" && !video.paused) {
    audioContext.resume().catch(() => {});
  }
  gainNode.gain.value = video.muted ? 0 : volumeLevel > 1 ? volumeLevel : 1;
  compressorNode.ratio.value = needsBoost ? 12 : 1;
}

function saveVolume() {
  localStorage.setItem(
    VOLUME_STORAGE_KEY,
    JSON.stringify({ volume: volumeLevel, muted: video.muted }),
  );
}

let volumeLevel = 1;
const savedVolume = JSON.parse(localStorage.getItem(VOLUME_STORAGE_KEY));
if (savedVolume) {
  volumeLevel = clamp(0, Number(savedVolume.volume) || 0, preferences.maxVolume);
  internalVolumeChange = true;
  video.volume = Math.min(volumeLevel, 1);
  video.muted = Boolean(savedVolume.muted);
  internalVolumeChange = false;
}
updateVolumeControls();

// Don't create AudioContext before a user gesture: attach/resume on play or interaction
video.addEventListener("play", applyAudioGain);
for (const event of ["pointerdown", "keydown"]) {
  document.addEventListener(event, () => {
    if (audioContext?.state === "suspended") {
      audioContext.resume().catch(() => {});
    }
  });
}

muteBtn.onclick = toggleMute;
volumeBar.oninput = () => setVolume(sliderToVolume(volumeBar.valueAsNumber));
// Keep the arrow keys bound to the shortcuts, like for the progress bar
volumeBar.onfocus = () => volumeBar.blur();

video.onvolumechange = () => {
  // Sync external OS/PiP lowering without clobbering a boosted volumeLevel > 1
  if (!internalVolumeChange && video.volume < 1) {
    volumeLevel = video.volume;
  }
  applyAudioGain();
  updateVolumeControls();
  saveVolume();
};

export function setVolume(level) {
  volumeLevel = clamp(0, Math.round(level * 100) / 100, preferences.maxVolume);
  internalVolumeChange = true;
  video.volume = Math.min(volumeLevel, 1);
  video.muted = volumeLevel === 0;
  internalVolumeChange = false;

  applyAudioGain();
  updateVolumeControls();
  saveVolume();
}

export function stepVolume(direction) {
  const current = video.muted ? 0 : volumeToSlider(volumeLevel);
  const next = clamp(0, current + direction, SLIDER_MAX);
  setVolume(sliderToVolume(next));
}

export function toggleMute() {
  internalVolumeChange = true;
  if (video.muted || volumeLevel === 0) {
    video.muted = false;
    // Unmuting at zero volume would still be silent
    if (volumeLevel === 0) volumeLevel = 0.5;
    video.volume = Math.min(volumeLevel, 1);
  } else {
    video.muted = true;
  }
  internalVolumeChange = false;

  applyAudioGain();
  updateVolumeControls();
  saveVolume();
}

// Show the slider for a moment, as feedback for keyboard shortcuts
export function showVolumeFeedback() {
  clearTimeout(volumeFeedbackTimeout);
  volumeControl.dataset.visible = "true";
  volumeFeedbackTimeout = setTimeout(() => {
    delete volumeControl.dataset.visible;
  }, preferences.volumeFeedbackDuration);

  const effective = video.muted ? 0 : volumeLevel;
  const percent = Math.round(effective * 100);
  const boosted = effective > 1;
  showHud(
    effective === 0 ? "Muted" : boosted ? `${percent}% boost` : `${percent}%`,
    { icon: muteBtn.textContent.trim() },
  );
}

function updateVolumeControls() {
  const effective = video.muted ? 0 : volumeLevel;
  const sliderVal = volumeToSlider(effective);
  const totalPercent = (sliderVal / SLIDER_MAX) * 100;
  const normalPercent = Math.min(totalPercent, 50);
  const percent = Math.round(effective * 100);
  const boosted = effective > 1;

  volumeBar.value = sliderVal;
  volumeBar.style.setProperty("--volume", `${totalPercent}%`);
  volumeBar.style.setProperty("--volume-normal", `${normalPercent}%`);
  volumeBar.setAttribute("aria-valuetext", boosted ? `${percent}% (boosted)` : `${percent}%`);
  volumePercentage.value = `${percent}%`;

  if (boosted) {
    volumeControl.dataset.boosted = "true";
  } else {
    delete volumeControl.dataset.boosted;
  }

  if (effective === 0) {
    muteBtn.textContent = "volume_off";
  } else {
    muteBtn.textContent = effective < 0.5 ? "volume_down" : "volume_up";
  }
  const label = effective === 0 ? "Unmute" : "Mute";
  muteBtn.setAttribute("aria-label", label);
  muteBtn.title = `${label} (M)`;
}
