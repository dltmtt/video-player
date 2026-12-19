import { preferences } from "./config.js";
import { timeIndicatorToggle, video } from "./dom.js";
import { saveRecent } from "./recents.js";
import { state } from "./state.js";
import { updateSubtitlesBtnState } from "./subtitles.js";
import { updateTimeline } from "./timeline.js";

// SAVED PROGRESS
export const LOCAL_STORAGE_NAMESPACE = "video-player_";
let lastProgressSave = 0;

video.addEventListener("loadedmetadata", () => {
  if (localStorage.getItem(state.storageKey)) {
    restoreFromLocalStorage();
  }
  updateTimeline();
});

// Save the progress whenever the page might go away. "beforeunload" isn't enough:
// mobile browsers often discard a page without firing it
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveProgress();
});
window.addEventListener("pagehide", saveProgress);
video.addEventListener("pause", saveProgress);

// Also save regularly during playback, in case the browser crashes
video.addEventListener("timeupdate", () => {
  if (!video.paused && Date.now() - lastProgressSave >= preferences.progressSaveInterval) {
    saveProgress();
  }
});

export function saveProgress() {
  // Without metadata the current time is 0, which would overwrite the saved one
  if (video.ended || video.readyState < HTMLMediaElement.HAVE_METADATA) return;

  updateLocalStorage();
  saveRecent();
  lastProgressSave = Date.now();
}

// CLEANUP
for (const key of Object.keys(localStorage)) {
  if (!key.startsWith(LOCAL_STORAGE_NAMESPACE)) continue;
  const entryDate = new Date(JSON.parse(localStorage.getItem(key)).lastOpened);
  if (entryDate < new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) {
    localStorage.removeItem(key);
  }
}

video.onended = () => {
  localStorage.removeItem(state.storageKey);
};

function updateLocalStorage() {
  const hasShowingTrack =
    video.textTracks && Array.from(video.textTracks).some((t) => t.mode === "showing");
  const saved = {
    timer: video.currentTime,
    playbackRate: video.playbackRate,
    lastOpened: Date.now(),
    timeIndicator: timeIndicatorToggle.dataset.state,
    subtitlesShowing: hasShowingTrack,
  };
  localStorage.setItem(state.storageKey, JSON.stringify(saved));
}

function restoreFromLocalStorage() {
  const saved = JSON.parse(localStorage.getItem(state.storageKey));
  video.currentTime = saved.timer;
  video.playbackRate = saved.playbackRate;
  if (saved.timeIndicator) {
    timeIndicatorToggle.dataset.state = saved.timeIndicator;
  }
  if (saved.subtitlesShowing !== undefined && video.textTracks && video.textTracks.length > 0) {
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = saved.subtitlesShowing ? "showing" : "disabled";
    }
    updateSubtitlesBtnState();
  }
}
