import { subtitlePicker, subtitlesBtn, video } from "./dom.js";
import { state } from "./state.js";
import { databaseStore, promisify } from "./storage.js";

// SUBTITLES
let currentTrackUrl = null;

export function isSubtitleFile(file) {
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

export function clearSubtitles() {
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
  const id = state.storageKey;
  const store = await databaseStore("subtitles", "readwrite");
  const previous = await promisify(store.get(id));
  if (!previous && !changes.vtt) return;
  await promisify(store.put({ ...previous, ...changes, id, lastOpened: Date.now() }));
}

export async function restoreSubtitles() {
  const id = state.storageKey;
  const saved = await promisify((await databaseStore("subtitles")).get(id));
  // Another video or subtitle file may have been loaded in the meantime
  if (!saved || id !== state.storageKey || currentTrackUrl) return;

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

export async function loadSubtitleFile(file) {
  if (!file) return;

  clearSubtitles();

  try {
    const text = await file.text();
    let vttContent;
    if (file.name.toLowerCase().endsWith(".vtt") || text.trim().startsWith("WEBVTT")) {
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
    subtitlePicker?.click();
  }
}

export function toggleSubtitles() {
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

export function updateSubtitlesBtnState() {
  if (!subtitlesBtn) return;
  const tracks = video.textTracks;
  const hasShowingTrack = tracks && Array.from(tracks).some((t) => t.mode === "showing");
  const hasAnyTrack = tracks && tracks.length > 0;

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

forgetOldSubtitles();
