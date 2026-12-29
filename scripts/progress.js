import { preferences } from "./config.js";
import { timeIndicatorToggle, video } from "./dom.js";
import { getBasePlaybackRate } from "./playback.js";
import { state } from "./state.js";
import { getVideo, updateVideo } from "./storage.js";
import { updateTimeline } from "./timeline.js";

// SAVED PROGRESS
const THUMBNAIL_WIDTH = 320;
let lastProgressSave = 0;
// The video whose saved progress was applied: until then, saving would overwrite
// it with the start of the video
let restoredId;

video.addEventListener("loadedmetadata", async () => {
  const id = state.videoId;
  const saved = await getVideo(id);
  // Another video may have been opened in the meantime
  if (id !== state.videoId) return;

  if (saved?.time !== undefined) {
    video.currentTime = saved.time;
    video.playbackRate = saved.playbackRate;
    timeIndicatorToggle.dataset.state = saved.timeIndicator;
  }
  updateTimeline();
  restoredId = id;

  // Save right away, to add the video to the continue watching list. Its
  // thumbnail is only there once the frame is loaded, after seeking if resuming
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) await once(video, "loadeddata");
  if (video.seeking) await once(video, "seeked");
  if (id === state.videoId) saveProgress();
});

function once(target, event) {
  return new Promise((resolve) => target.addEventListener(event, resolve, { once: true }));
}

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
  if (video.ended || !restoredId || restoredId !== state.videoId) return Promise.resolve();

  // Everything is read before saving: another video may be opened right after
  const saved = updateVideo(state.videoId, {
    name: state.currentVideo.name,
    handle: state.currentVideo.handle,
    // Set when the video was opened from a folder, to go on with the next one
    folder: state.currentVideo.playlist?.folder,
    time: video.currentTime,
    duration: video.duration,
    playbackRate: getBasePlaybackRate(),
    timeIndicator: timeIndicatorToggle.dataset.state,
    // Only shown in the list, which needs a handle to reopen the video
    thumbnail: state.currentVideo.handle ? captureThumbnail() : undefined,
    listed: true,
  });
  lastProgressSave = Date.now();
  return saved;
}

// A finished video starts over next time, and has nothing left to continue
video.addEventListener("ended", () => {
  updateVideo(state.videoId, { time: 0, listed: false });
});

function captureThumbnail() {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
    return undefined;
  }

  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = (THUMBNAIL_WIDTH * video.videoHeight) / video.videoWidth;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}
