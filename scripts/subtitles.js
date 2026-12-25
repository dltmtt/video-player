import { subtitlePicker, subtitlesBtn, video } from "./dom.js";
import { state } from "./state.js";
import { getVideo, updateVideo } from "./storage.js";
import { removeExtension } from "./utils.js";

// SUBTITLES
let currentTrackUrl = null;

export function isSubtitleFile(file) {
  if (!file) return false;
  const name = file.name ?? "";
  const type = file.type?.toLowerCase() ?? "";
  return /\.(srt|vtt)$/i.test(name) || type === "text/vtt" || type === "application/x-subrip";
}

function srtToVtt(srtText) {
  let vtt = srtText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  vtt = vtt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return `WEBVTT\n\n${vtt}`;
}

export function clearSubtitles() {
  if (currentTrackUrl) {
    URL.revokeObjectURL(currentTrackUrl);
    currentTrackUrl = null;
  }
  for (const track of video.querySelectorAll("track")) {
    track.remove();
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
  // Setting "disabled" on a new track changes nothing, so Chrome treats it as not
  // configured and may turn it on if the previous video's subtitles were showing
  track.track.mode = "hidden";
  track.track.mode = showing ? "showing" : "disabled";

  updateSubtitlesBtnState();
}

async function readSubtitleFile(file) {
  const text = await file.text();
  const isVtt = file.name.toLowerCase().endsWith(".vtt") || text.trim().startsWith("WEBVTT");
  return { vtt: isVtt ? text : srtToVtt(text), label: removeExtension(file.name) };
}

export async function restoreSubtitles() {
  const id = state.videoId;
  const saved = await getVideo(id);
  const subtitles = saved?.subtitles;

  // Another video or subtitle file may have been loaded in the meantime
  if (!subtitles || id !== state.videoId || currentTrackUrl) return;
  showSubtitles(subtitles.vtt, subtitles.label, saved?.subtitlesShowing ?? true);
}

export async function loadSubtitleFile(file) {
  if (!file) return;

  clearSubtitles();
  const id = state.videoId;

  try {
    const subtitles = await readSubtitleFile(file);
    // Don't attach these subtitles to a video opened in the meantime
    if (id !== state.videoId) return;

    showSubtitles(subtitles.vtt, subtitles.label, true);
    // Nothing to store them with before a video is opened
    if (id) await updateVideo(id, { subtitles, subtitlesShowing: true });
  } catch (err) {
    console.error("Failed to load subtitle file:", err);
  }
}

export async function pickSubtitleFile() {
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
    subtitlePicker.click();
  }
}

export function toggleSubtitles() {
  const tracks = [...video.textTracks];
  if (tracks.length === 0) {
    pickSubtitleFile();
    return;
  }

  const anyShowing = tracks.some((t) => t.mode === "showing");
  for (const track of tracks) {
    track.mode = anyShowing ? "disabled" : "showing";
  }
  if (state.videoId) updateVideo(state.videoId, { subtitlesShowing: !anyShowing });

  updateSubtitlesBtnState();
}

function updateSubtitlesBtnState() {
  const tracks = [...video.textTracks];
  const hasShowingTrack = tracks.some((t) => t.mode === "showing");
  const hasAnyTrack = tracks.length > 0;

  if (hasShowingTrack) {
    subtitlesBtn.textContent = "subtitles";
    subtitlesBtn.dataset.active = "true";
    subtitlesBtn.setAttribute("aria-label", "Disable subtitles");
    subtitlesBtn.title = "Subtitles on (Click to disable, right-click to load file)";
  } else {
    subtitlesBtn.textContent = "subtitles_off";
    delete subtitlesBtn.dataset.active;
    if (hasAnyTrack) {
      subtitlesBtn.setAttribute("aria-label", "Enable subtitles");
      subtitlesBtn.title = "Subtitles off (Click to enable, right-click to load file)";
    } else {
      subtitlesBtn.setAttribute("aria-label", "Load subtitles");
      subtitlesBtn.title = "Load subtitles (Click or press V)";
    }
  }
}

// Subtitles
subtitlesBtn.onclick = toggleSubtitles;
subtitlesBtn.oncontextmenu = (e) => {
  e.preventDefault();
  pickSubtitleFile();
};

subtitlePicker.addEventListener("change", async () => {
  const [file] = subtitlePicker.files;
  if (file) {
    await loadSubtitleFile(file);
    subtitlePicker.value = "";
  }
});

for (const event of ["change", "addtrack", "removetrack"]) {
  video.textTracks.addEventListener(event, updateSubtitlesBtnState);
}
