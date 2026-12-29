import { subtitlePicker, subtitlesBtn, video } from "./dom.js";
import { showHud } from "./feedback.js";
import { state } from "./state.js";
import { getVideo, updateVideo } from "./storage.js";
import { removeExtension, toFile } from "./utils.js";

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

// What may follow the video's name, as in "Episode 1.en.srt" or "Episode 1.pt-BR.sdh.srt"
const LANGUAGE_SUFFIX = /^([a-z]{2,}(?:-[a-z0-9]+)*)((?:\.(?:forced|sdh|cc|hi))*)$/i;

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

// The position in the browser's languages, which may be "en", "eng" or "English"
function languageRank(suffixLanguage, preferredLanguages) {
  const name = suffixLanguage.toLowerCase();
  let code;
  try {
    code = new Intl.Locale(name).language;
  } catch {
    // Too long for a language code: it can only be a full name
  }
  const rank = preferredLanguages.findIndex(
    (language) => language === code || languageNames.of(language).toLowerCase() === name,
  );
  return rank === -1 ? preferredLanguages.length : rank;
}

// Lower is better: the browser's languages in order, and complete subtitles over
// ones for the hearing impaired, over forced ones (which only cover foreign dialogue)
function suffixRank(fileName, videoName, preferredLanguages) {
  const stem = removeExtension(fileName).toLowerCase();
  if (!stem.startsWith(`${videoName}.`)) return undefined;

  const match = stem.slice(videoName.length + 1).match(LANGUAGE_SUFFIX);
  if (!match) return undefined;

  const [, language, flags] = match;
  const flagsRank = /forced/i.test(flags) ? 2 : flags ? 1 : 0;
  return languageRank(language, preferredLanguages) * 3 + flagsRank;
}

// In a playlist, the subtitles named like the video: "Episode 1.srt", or else the
// best "Episode 1.en.srt" using the browser's preferred languages
function findPlaylistSubtitles({ playlist, name } = {}, languages = navigator.languages ?? []) {
  if (!playlist?.subtitles?.length || !name) return undefined;
  const videoName = name.toLowerCase();
  const preferredLanguages = languages.map((tag) => new Intl.Locale(tag).language);

  let best;
  let bestRank = Number.POSITIVE_INFINITY;
  for (const subtitleFile of playlist.subtitles) {
    const rank =
      removeExtension(subtitleFile.name).toLowerCase() === videoName
        ? -1
        : suffixRank(subtitleFile.name, videoName, preferredLanguages);
    if (rank === undefined) continue;
    // Ties are broken by name, as the folder's order is arbitrary
    if (rank < bestRank || (rank === bestRank && subtitleFile.name < best.name)) {
      best = subtitleFile;
      bestRank = rank;
    }
  }
  return best;
}

// Subtitles loaded by hand are stored, and come before the ones in the playlist
export async function restoreSubtitles() {
  const id = state.videoId;
  const saved = await getVideo(id);
  let subtitles = saved?.subtitles;
  const playlistSubtitles = !subtitles && findPlaylistSubtitles(state.currentVideo);
  if (playlistSubtitles) {
    try {
      subtitles = await readSubtitleFile(await toFile(playlistSubtitles));
    } catch (err) {
      console.error("Failed to read playlist subtitle file:", err);
    }
  }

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
    showHud(`Subtitles: ${subtitles.label}`, { icon: "subtitles" });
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
  showHud(anyShowing ? "Subtitles off" : "Subtitles on", {
    icon: anyShowing ? "subtitles_off" : "subtitles",
  });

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

