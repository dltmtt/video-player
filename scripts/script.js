const preferences = {
  speed: 1.8,
  timeSkip: 10,
  volumeStep: 0.05,
  volumeFeedbackDuration: 1000,
  progressSaveInterval: 5000,
  doubleTapDelay: 300,
  actionFeedbackDuration: 500,
  controlsHideDelay: 3000,
};

// SERVICE WORKER
navigator.serviceWorker.register("service-worker.js");

// The start screen has no icons: load their font now so it gets cached for offline use
document.fonts.load('1em "Material Symbols Rounded"');

// HTML ELEMENTS
const dragPanel = document.querySelector("#drag-panel");
const dropOverlay = document.querySelector("#drop-overlay");
const droppableElements = document.querySelectorAll(".droppable");
const message = document.querySelector("#message");
const fileName = document.querySelector("#file-name");
const video = document.querySelector("video");
const actionFeedback = document.querySelector("#action-feedback");

const filePicker = document.querySelector("#file-picker");
const videoPicker = document.querySelector("#video-picker");

const player = document.querySelector("#player");
const playBtn = document.querySelector("#play-btn");
const fullscreenBtn = document.querySelector("#fullscreen-btn");
const zoomBtn = document.querySelector("#zoom-btn");
const speedControls = document.querySelector("#speed-controls");
const controls = document.querySelector("#controls");
const videoScreen = document.querySelector("#screen");
const pinBtn = document.querySelector("#pin-btn");
const volumeControl = document.querySelector("#volume-control");
const muteBtn = document.querySelector("#mute-btn");
const volumeBar = document.querySelector("#volume-bar");
const volumePercentage = document.querySelector("#volume-percentage");
const subtitlesBtn = document.querySelector("#subtitles-btn");
const subtitlePicker = document.querySelector("#subtitle-picker");

const progressBar = document.querySelector("#video-bar");
const timeIndicatorToggle = document.querySelector("#time-indicator-toggle");
const timeIndicator = document.querySelector("#time-indicator");
const replayBtn = document.querySelector("#replay-btn");
const forwardBtn = document.querySelector("#forward-btn");
const durationOrFinishAt = document.querySelector("#duration-or-finish-at");

const seekPreview = document.querySelector("#seek-preview");
const previewVideo = document.querySelector("#preview-video");
const previewTime = document.querySelector("#preview-time");

let currentTrackUrl = null;
let previewTarget = 0;
let volumeFeedbackTimeout;
let lastProgressSave = 0;
// Name and file handle (if any) of the loaded video
// oxlint-disable-next-line no-unused-vars -- read by recents.js
let currentVideo = null;
let lastPointerType;
let lastTap = { zone: null, time: 0 };
let singleTapTimeout;
let clickFeedbackTimeout;
let actionFeedbackAnimation;
let controlsHideTimeout;

// SUBTITLE & FILE HELPER FUNCTIONS
function isVideoFile(file) {
  if (!file) return false;
  const name = file.name ? file.name.toLowerCase() : "";
  const type = file.type ? file.type.toLowerCase() : "";
  return (
    type.startsWith("video/") ||
    /\.(mp4|mkv|webm|avi|mov|wmv|flv|m4v|ogv)$/i.test(name)
  );
}

function isSubtitleFile(file) {
  if (!file) return false;
  const name = file.name ? file.name.toLowerCase() : "";
  const type = file.type ? file.type.toLowerCase() : "";
  return (
    name.endsWith(".vtt") ||
    name.endsWith(".srt") ||
    type === "text/vtt" ||
    type === "application/x-subrip"
  );
}

function srtToVtt(srtText) {
  let vtt = srtText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  vtt = vtt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${vtt}`;
}

function clearSubtitles() {
  if (currentTrackUrl) {
    URL.revokeObjectURL(currentTrackUrl);
    currentTrackUrl = null;
  }
  const tracks = video.querySelectorAll("track");
  for (const t of tracks) {
    t.remove();
  }
  updateSubtitlesBtnState();
}

function showSubtitles(vtt, label, showing) {
  clearSubtitles();
  currentTrackUrl = URL.createObjectURL(new Blob([vtt], { type: "text/vtt" }));

  const track = document.createElement("track");
  track.kind = "subtitles";
  track.label = label;
  track.srclang = "en";
  track.src = currentTrackUrl;
  track.default = showing;
  video.appendChild(track);
  track.track.mode = showing ? "showing" : "disabled";

  updateSubtitlesBtnState();
}

// Stores the subtitles of the current video, or updates what is stored
async function rememberSubtitles(changes) {
  if (!video.src) return;
  const id = localStorageKey;
  const store = await databaseStore("subtitles", "readwrite");
  const previous = await promisify(store.get(id));
  if (!previous && !changes.vtt) return;
  await promisify(
    store.put({ ...previous, ...changes, id, lastOpened: Date.now() }),
  );
}

async function restoreSubtitles() {
  const id = localStorageKey;
  const saved = await promisify((await databaseStore("subtitles")).get(id));
  // Another video or subtitle file may have been loaded in the meantime
  if (!saved || id !== localStorageKey || currentTrackUrl) return;

  showSubtitles(saved.vtt, saved.label, saved.showing);
  await rememberSubtitles({});
}

async function forgetOldSubtitles() {
  const store = await databaseStore("subtitles", "readwrite");
  for (const entry of await promisify(store.getAll())) {
    if (Date.now() - entry.lastOpened > 30 * 24 * 60 * 60 * 1000) {
      store.delete(entry.id);
    }
  }
}

async function loadSubtitleFile(file) {
  if (!file) return;

  clearSubtitles();

  try {
    const text = await file.text();
    let vttContent;
    if (
      file.name.toLowerCase().endsWith(".vtt") ||
      text.trim().startsWith("WEBVTT")
    ) {
      vttContent = text;
    } else {
      vttContent = srtToVtt(text);
    }

    const label = file.name.replace(/\.[^.]+$/, "");
    showSubtitles(vttContent, label, true);
    await rememberSubtitles({ vtt: vttContent, label, showing: true });
  } catch (err) {
    console.error("Failed to load subtitle file:", err);
  }
}

async function pickSubtitleFile() {
  if ("showOpenFilePicker" in window) {
    try {
      const [fileHandle] = await window.showOpenFilePicker({
        types: [
          {
            description: "Subtitles",
            accept: {
              "text/vtt": [".vtt"],
              "application/x-subrip": [".srt"],
              "text/plain": [".srt", ".vtt"],
            },
          },
        ],
        multiple: false,
      });
      const file = await fileHandle.getFile();
      await loadSubtitleFile(file);
    } catch (err) {
      // Cancelling the picker is expected, anything else isn't
      if (err.name !== "AbortError") console.error(err);
    }
  } else {
    subtitlePicker?.click();
  }
}

function toggleSubtitles() {
  const tracks = video.textTracks;
  if (!tracks || tracks.length === 0) {
    pickSubtitleFile();
    return;
  }

  const anyShowing = Array.from(tracks).some((t) => t.mode === "showing");

  for (let i = 0; i < tracks.length; i++) {
    tracks[i].mode = anyShowing ? "disabled" : "showing";
  }
  rememberSubtitles({ showing: !anyShowing });

  updateSubtitlesBtnState();
}

function updateSubtitlesBtnState() {
  if (!subtitlesBtn) return;
  const tracks = video.textTracks;
  const hasShowingTrack =
    tracks && Array.from(tracks).some((t) => t.mode === "showing");
  const hasAnyTrack = tracks && tracks.length > 0;

  if (hasShowingTrack) {
    subtitlesBtn.textContent = "subtitles";
    subtitlesBtn.dataset.active = "true";
    subtitlesBtn.setAttribute("aria-label", "Disable subtitles");
    subtitlesBtn.title =
      "Subtitles on (Click to disable, right-click to load file)";
  } else {
    subtitlesBtn.textContent = "subtitles_off";
    delete subtitlesBtn.dataset.active;
    if (hasAnyTrack) {
      subtitlesBtn.setAttribute("aria-label", "Enable subtitles");
      subtitlesBtn.title =
        "Subtitles off (Click to enable, right-click to load file)";
    } else {
      subtitlesBtn.setAttribute("aria-label", "Load subtitles");
      subtitlesBtn.title = "Load subtitles (Click or press V)";
    }
  }
}

// DRAG AND DROP
let localStorageKey;
const LOCAL_STORAGE_NAMESPACE = "video-player_";

for (const droppable of droppableElements) {
  droppable.addEventListener("dragenter", (_e) => {
    droppable.dataset.fileHover = true;
    dropOverlay.hidden = false;
  });
}

dropOverlay.addEventListener("dragover", (e) => e.preventDefault());

dropOverlay.addEventListener("drop", async (e) => {
  e.preventDefault();

  const fileHandles = [];
  const files = [];

  if (e.dataTransfer.items) {
    for (const item of e.dataTransfer.items) {
      if (item.kind === "file") {
        if ("getAsFileSystemHandle" in item) {
          try {
            const handle = await item.getAsFileSystemHandle();
            if (handle) fileHandles.push(handle);
          } catch {
            const f = item.getAsFile();
            if (f) files.push(f);
          }
        } else {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
  } else if (e.dataTransfer.files) {
    files.push(...e.dataTransfer.files);
  }

  const allItems = [];
  for (const handle of fileHandles) {
    if (handle.kind === "file") {
      const file = await handle.getFile();
      allItems.push({ file, handle });
    }
  }
  for (const file of files) {
    allItems.push({ file, handle: null });
  }

  const videoItem = allItems.find((i) => isVideoFile(i.file));
  const subtitleItem = allItems.find((i) => isSubtitleFile(i.file));

  if (videoItem) {
    if (!video.src) {
      showLoadingScreen();
    }
    await manageFileHandle(videoItem.handle || videoItem.file);
  }

  if (subtitleItem) {
    await loadSubtitleFile(subtitleItem.file);
  } else if (!videoItem && allItems.length > 0) {
    const first = allItems[0];
    if (isSubtitleFile(first.file)) {
      await loadSubtitleFile(first.file);
    } else {
      if (!video.src) showLoadingScreen();
      await manageFileHandle(first.handle || first.file);
    }
  }

  handleDragEnd();
});

dropOverlay.addEventListener("dragleave", handleDragEnd);

function handleDragEnd() {
  dropOverlay.hidden = true;
  for (const droppable of droppableElements) {
    delete droppable.dataset.fileHover;
  }
}

// FILE INPUT
filePicker?.addEventListener("click", async () => {
  // Firefox and Safari don't support the File System Access API
  if (!("showOpenFilePicker" in window)) {
    videoPicker.click();
    return;
  }

  try {
    const [fileHandle] = await window.showOpenFilePicker({
      excludeAcceptAllOption: true,
      types: [
        {
          description: "Videos",
          accept: {
            "video/*": [], // Chrome uses the MIME type, not the file extensions
          },
        },
      ],
      multiple: false,
    });

    showLoadingScreen();

    manageFileHandle(fileHandle);
  } catch (err) {
    // Cancelling the picker is expected, anything else isn't
    if (err.name !== "AbortError") console.error(err);
  }
});

videoPicker.addEventListener("change", () => {
  const [file] = videoPicker.files;
  if (file) {
    showLoadingScreen();
    manageFileHandle(file);
  }
});

// FILE HANDLING
function showLoadingScreen() {
  message.textContent = "Loading…";
  filePicker?.remove();
  document.querySelector("#recents")?.remove();
}

async function manageFileHandle(fileHandle) {
  const file = fileHandle.getFile ? await fileHandle.getFile() : fileHandle;

  // Display the file name without the extension
  fileName.textContent = file.name.replace(/\.[^.]+$/, "");

  if (video.src) {
    saveProgress();
    URL.revokeObjectURL(video.src);
    clearSubtitles();
  }

  // Don't change the order of these two lines! Otherwise, the loadedmetadata event
  // fires before a new hash is computed and if I drag 'n' drop another video, the
  // previous video's state is restored instead of the new one's
  localStorageKey = `${LOCAL_STORAGE_NAMESPACE}${await computeFileSignature(file)}`;
  video.src = URL.createObjectURL(file);
  currentVideo = {
    name: file.name.replace(/\.[^.]+$/, ""),
    handle: fileHandle.getFile ? fileHandle : undefined,
  };
  seekPreview.hidden = true;
  previewVideo.src = video.src;
  restoreSubtitles();

  // Update the media session on first play
  video.addEventListener(
    "seeked",
    () => {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: fileName.textContent,
      });
    },
    { once: true },
  );

  // Bind the global media controls to the video
  const mediaActions = {
    seekbackward: replay,
    previoustrack: replay,
    previousslide: replay,
    seekforward: forward,
    nexttrack: forward,
    nextslide: forward,
  };
  for (const [action, handler] of Object.entries(mediaActions)) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Some browsers throw on actions they don't know about
    }
  }

  // If the fonts are not loaded in 100ms, show the player anyway
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  Promise.race([document.fonts.ready, wait(100)]).then(() => {
    if (document.startViewTransition) {
      document.startViewTransition(showPlayer);
    } else {
      showPlayer();
    }
  });

  function showPlayer() {
    dragPanel.hidden = true;
    player.hidden = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.launchQueue?.setConsumer((launchParams) => {
    if (launchParams.files?.length) {
      const file = launchParams.files[0];
      showLoadingScreen();
      manageFileHandle(file);
    }
  });
});

// CONTROL PLAYBACK
// Play/pause
playBtn.onclick = togglePlay;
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
video.onpause = () => {
  playBtn.textContent = "play_arrow";
};
video.onplay = () => {
  playBtn.textContent = "pause";
};

// Fullscreen
fullscreenBtn.onclick = toggleFullScreen;
document.onfullscreenchange = () => {
  fullscreenBtn.textContent = document.fullscreenElement
    ? "fullscreen_exit"
    : "fullscreen";
  // Here rather than in toggleFullScreen, to also catch exiting with Esc
  showFeedback(document.fullscreenElement ? "fullscreen" : "fullscreen_exit");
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
    clickFeedbackTimeout = setTimeout(
      showPlaybackFeedback,
      preferences.doubleTapDelay,
    );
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
    zone === lastTap.zone &&
    e.timeStamp - lastTap.time < preferences.doubleTapDelay;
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
      clickFeedbackTimeout = setTimeout(
        showPlaybackFeedback,
        preferences.doubleTapDelay,
      );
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

// Flash an icon over the video to confirm an action
function showFeedback(icon, horizontalPosition = 1 / 2) {
  actionFeedback.textContent = icon;
  actionFeedback.style.left = `${horizontalPosition * 100}%`;
  actionFeedback.hidden = false;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  actionFeedbackAnimation?.cancel();
  actionFeedbackAnimation = actionFeedback.animate(
    [
      { opacity: 1, scale: reduceMotion ? 1 : 0.8 },
      { opacity: 0, scale: reduceMotion ? 1 : 1.5 },
    ],
    { duration: preferences.actionFeedbackDuration, easing: "ease-out" },
  );
  actionFeedbackAnimation.onfinish = () => {
    actionFeedback.hidden = true;
  };
}

// In fullscreen, the controls hide after a moment without activity (see the CSS)
for (const event of ["pointermove", "pointerdown", "keydown"]) {
  document.addEventListener(event, showControls);
}
document.addEventListener("fullscreenchange", showControls);
video.addEventListener("play", showControls);
video.addEventListener("pause", showControls);

function showControls() {
  delete player.dataset.idle;
  clearTimeout(controlsHideTimeout);
  controlsHideTimeout = setTimeout(hideControls, preferences.controlsHideDelay);
}

function hideControls() {
  // Stay while paused, or while the controls are being used
  if (video.paused || controls.matches(":hover, :has(:focus-visible)")) return;
  player.dataset.idle = "true";
}

// Whether the controls stay on screen in fullscreen instead of hiding
const PIN_STORAGE_KEY = "video-player-pin-controls";

setControlsPinned(localStorage.getItem(PIN_STORAGE_KEY) === "true");
pinBtn.onclick = toggleControlsPin;
function toggleControlsPin() {
  const pinned = !("pinned" in player.dataset);
  localStorage.setItem(PIN_STORAGE_KEY, pinned);

  // The video makes room for pinned controls: slide instead of jumping
  const from = getComputedStyle(videoScreen).marginBottom;
  setControlsPinned(pinned);
  const to = getComputedStyle(videoScreen).marginBottom;

  const animation = videoScreen.animate(
    [{ marginBottom: from }, { marginBottom: to }],
    { duration: 250, easing: "ease-in-out" },
  );
  // Chrome only lays the current subtitle out again when it's shown anew
  animation.onfinish = refreshSubtitles;
  showControls();
}

function refreshSubtitles() {
  for (const track of video.textTracks) {
    if (track.mode !== "showing") continue;
    track.mode = "hidden";
    requestAnimationFrame(() => {
      track.mode = "showing";
    });
  }
}

function setControlsPinned(pinned) {
  player.toggleAttribute("data-pinned", pinned);
  pinBtn.setAttribute("aria-pressed", pinned);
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

function setVolume(volume) {
  // Round to avoid floating point drift when stepping
  video.volume = clamp(0, Math.round(volume * 100) / 100, 1);
  video.muted = video.volume === 0;
}

function toggleMute() {
  if (video.muted || video.volume === 0) {
    video.muted = false;
    // Unmuting at zero volume would still be silent
    if (video.volume === 0) video.volume = 0.5;
  } else {
    video.muted = true;
  }
}

// Show the slider for a moment, as feedback for keyboard shortcuts
function showVolumeFeedback() {
  clearTimeout(volumeFeedbackTimeout);
  volumeControl.dataset.visible = "true";
  volumeFeedbackTimeout = setTimeout(() => {
    delete volumeControl.dataset.visible;
  }, preferences.volumeFeedbackDuration);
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

// Zoom
zoomBtn.onclick = toggleZoom;

// Subtitles
if (subtitlesBtn) {
  subtitlesBtn.onclick = toggleSubtitles;
  subtitlesBtn.oncontextmenu = (e) => {
    e.preventDefault();
    pickSubtitleFile();
  };
}

subtitlePicker?.addEventListener("change", async (e) => {
  if (e.target.files?.length) {
    await loadSubtitleFile(e.target.files[0]);
    subtitlePicker.value = "";
  }
});

if (video.textTracks) {
  video.textTracks.addEventListener("change", updateSubtitlesBtnState);
  video.textTracks.addEventListener("addtrack", updateSubtitlesBtnState);
  video.textTracks.addEventListener("removetrack", updateSubtitlesBtnState);
}

// TIME
video.addEventListener("loadedmetadata", () => {
  if (localStorage.getItem(localStorageKey)) {
    restoreFromLocalStorage();
  }

  updateProgressBarValue();
  updateProgressBarVisually();
  updateTimeIndicator();
});

video.addEventListener("timeupdate", () => {
  if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
    return;
  }

  updateProgressBarValue();
  updateProgressBarVisually();
  updateTimeIndicator();
});

// Seek to the point clicked on the progress bar
progressBar.addEventListener("input", () => {
  video.currentTime = (progressBar.valueAsNumber * video.duration) / 100;

  // Needed to show the time in real-time when the progress bar is dragged
  updateProgressBarVisually();
  updateTimeIndicator();
});

// Preview the frame under the pointer while hovering over the progress bar
progressBar.addEventListener("pointermove", showSeekPreview);
progressBar.addEventListener("pointerleave", hideSeekPreview);
progressBar.addEventListener("pointercancel", hideSeekPreview);
previewVideo.addEventListener("loadedmetadata", seekPreviewVideo);
previewVideo.addEventListener("seeked", seekPreviewVideo);

function showSeekPreview(e) {
  if (!Number.isFinite(video.duration)) return;

  const rect = progressBar.getBoundingClientRect();
  // The center of the thumb never reaches the very edges of the bar
  const thumbSize = Number.parseFloat(
    getComputedStyle(document.documentElement).fontSize,
  );
  const x = e.clientX - rect.left;
  const ratio = clamp(0, (x - thumbSize / 2) / (rect.width - thumbSize), 1);

  previewTarget = ratio * video.duration;
  previewTime.textContent = secondsToTime(previewTarget);
  seekPreview.hidden = false;

  // Keep the preview inside the window
  const half = seekPreview.offsetWidth / 2;
  seekPreview.style.left = `${clamp(half, x, rect.width - half)}px`;

  seekPreviewVideo();
}

function hideSeekPreview() {
  seekPreview.hidden = true;
}

function seekPreviewVideo() {
  // One seek at a time, otherwise fast pointer moves keep cancelling each other
  if (
    previewVideo.seeking ||
    previewVideo.readyState < HTMLMediaElement.HAVE_METADATA ||
    Math.abs(previewVideo.currentTime - previewTarget) < 0.5
  ) {
    return;
  }
  previewVideo.currentTime = previewTarget;
}

function updateProgressBarValue() {
  progressBar.valueAsNumber = (video.currentTime * 100) / video.duration;
}

function updateProgressBarVisually() {
  progressBar.style.setProperty("--progress", `${progressBar.valueAsNumber}%`);
}

function updateTimeIndicator() {
  if (timeIndicatorToggle.dataset.state === "default") {
    timeIndicator.textContent = secondsToTime(video.currentTime);
    durationOrFinishAt.textContent = secondsToTime(video.duration);
  } else {
    timeLeft = video.duration - video.currentTime;
    timeIndicator.textContent = `${secondsToTime(timeLeft)} left`;

    currentTime = Date.now();
    durationOrFinishAt.textContent = `Finish at ${millisecondsToTimeOfDay(currentTime + (timeLeft * 1000) / video.playbackRate)}`;
  }
}

// progressBar also has tabindex="-1"
progressBar.onfocus = () => {
  progressBar.blur();
};

replayBtn.onclick = replay;
forwardBtn.onclick = forward;

timeIndicatorToggle.addEventListener("click", toggleTimeIndicator);

video.addEventListener("emptied", () => {
  // Needed when another video is loaded while the current one is playing
  playBtn.textContent = "play_arrow";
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
  if (
    !video.paused &&
    Date.now() - lastProgressSave >= preferences.progressSaveInterval
  ) {
    saveProgress();
  }
});

function saveProgress() {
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
  localStorage.removeItem(localStorageKey);
};

forgetOldSubtitles();

// KEYBOARD SHORTCUTS
document.addEventListener("keydown", (e) => {
  // Ignore key presses when a modifier key is pressed
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
  // The start screen keeps the native behavior, to navigate the recent videos
  if (player.hidden) return;

  // Sometimes somehow when a button is pressed, an element is focused
  if (e.key !== " " && document.activeElement.tagName !== "INPUT") {
    document.activeElement.blur();
  }

  switch (e.key) {
    case " ": // Toggle play
    case "k":
      if (document.activeElement.tagName === "BUTTON") break;
      togglePlay();
      break;
    case "s": // Slow down
    case "S":
      speedControls.stepDown();
      speedControls.dispatchEvent(new Event("change"));
      break;
    case "d": // Speed up
    case "D":
      speedControls.stepUp();
      speedControls.dispatchEvent(new Event("change"));
      break;
    case "z": // Rewind
    case "Z":
    case "ArrowLeft":
      if (document.activeElement.tagName !== "INPUT") replay();
      break;
    case "x": // Advance
    case "X":
    case "ArrowRight":
      if (document.activeElement.tagName !== "INPUT") forward();
      break;
    case "ArrowUp": // Volume up
    case "ArrowDown": // Volume down
      // The speed input uses these keys itself
      if (document.activeElement.tagName === "INPUT") break;
      e.preventDefault();
      setVolume(
        (video.muted ? 0 : video.volume) +
          (e.key === "ArrowUp" ? 1 : -1) * preferences.volumeStep,
      );
      showVolumeFeedback();
      break;
    case "m": // Toggle mute
    case "M":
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
    case "V":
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
      if (
        document.activeElement.tagName !== "BUTTON" &&
        document.activeElement.tagName !== "INPUT"
      )
        toggleFullScreen();
  }
});

function togglePlayback() {
  if (video.paused) {
    video.play();
  } else {
    video.pause();
  }
}

function showPlaybackFeedback() {
  showFeedback(video.paused ? "pause" : "play_arrow");
}

function togglePlay() {
  togglePlayback();
  showPlaybackFeedback();
}

function clamp(min, value, max) {
  return Math.min(Math.max(value, min), max);
}

function replay() {
  video.currentTime = Math.max(video.currentTime - preferences.timeSkip, 0);
  showFeedback("replay_10", 1 / 6);
}

function forward() {
  video.currentTime = Math.min(
    video.currentTime + preferences.timeSkip,
    video.duration,
  );
  showFeedback("forward_10", 5 / 6);
}

function togglePictureInPicture() {
  if (document.pictureInPictureElement) {
    document.exitPictureInPicture();
  } else {
    video.requestPictureInPicture();
  }
}

function toggleFullScreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (player.requestFullscreen) {
    player.requestFullscreen();
  } else {
    // iPhones can only show the video itself fullscreen, with their own controls
    video.webkitEnterFullscreen?.();
  }
}

function toggleZoom() {
  if (zoomBtn.textContent.trim() === "zoom_out_map") {
    video.style.objectFit = "cover";
    zoomBtn.textContent = "crop_free";
  } else {
    video.style.objectFit = "contain";
    zoomBtn.textContent = "zoom_out_map";
  }
}

function toggleTimeIndicator() {
  if (timeIndicatorToggle.dataset.state === "default") {
    timeIndicatorToggle.dataset.state = "alternate";
  } else {
    timeIndicatorToggle.dataset.state = "default";
  }
  updateTimeIndicator();
}

// Convert seconds to time in format (h:)mm:ss
// Use https://tc39.es/proposal-temporal/docs/duration.html when available
function secondsToTime(seconds) {
  return new Date(seconds * 1000)
    .toISOString()
    .substring(seconds >= 3600 ? 12 : 14, 19);
}

function millisecondsToTimeOfDay(milliseconds) {
  return new Date(milliseconds).toLocaleTimeString([], {
    timeStyle: "short",
  });
}

// UTILITIES
async function computeFileSignature(
  file,
  chunkSize = 1024 * 1024, // 1 MB
  algorithm = "SHA-1", // Prefer speed over security
) {
  // Get the first and last chunk of the file
  const firstPart = file.slice(0, chunkSize);
  const lastPart = file.slice(-chunkSize);

  // Read the file chunks as array buffers
  const chunksData = await Promise.all([
    firstPart.arrayBuffer(),
    lastPart.arrayBuffer(),
  ]);

  // Create a buffer for the file size
  const sizeBuffer = new ArrayBuffer(8);
  new DataView(sizeBuffer).setBigUint64(0, BigInt(file.size));

  // Concatenate the array buffers and the file size buffer
  const combined = new Uint8Array(
    chunksData[0].byteLength + chunksData[1].byteLength + sizeBuffer.byteLength,
  );
  combined.set(new Uint8Array(chunksData[0]), 0);
  combined.set(new Uint8Array(chunksData[1]), chunksData[0].byteLength);
  combined.set(
    new Uint8Array(sizeBuffer),
    chunksData[0].byteLength + chunksData[1].byteLength,
  );

  // Hash the combined buffer
  const hash = await crypto.subtle.digest(algorithm, combined);

  // Convert the hash to a hex string
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function updateLocalStorage() {
  const hasShowingTrack =
    video.textTracks &&
    Array.from(video.textTracks).some((t) => t.mode === "showing");
  const state = {
    timer: video.currentTime,
    playbackRate: video.playbackRate,
    lastOpened: Date.now(),
    timeIndicator: timeIndicatorToggle.dataset.state,
    subtitlesShowing: hasShowingTrack,
  };
  localStorage.setItem(localStorageKey, JSON.stringify(state));
}

function restoreFromLocalStorage() {
  const state = JSON.parse(localStorage.getItem(localStorageKey));
  video.currentTime = state.timer;
  video.playbackRate = state.playbackRate;
  if (state.timeIndicator) {
    timeIndicatorToggle.dataset.state = state.timeIndicator;
  }
  if (
    state.subtitlesShowing !== undefined &&
    video.textTracks &&
    video.textTracks.length > 0
  ) {
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = state.subtitlesShowing
        ? "showing"
        : "disabled";
    }
    updateSubtitlesBtnState();
  }
}
