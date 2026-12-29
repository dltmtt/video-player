import {
  subtitleDelayDown,
  subtitleDelayReset,
  subtitleDelayUp,
  subtitleLoadBtn,
  subtitlePicker,
  subtitlesBtn,
  subtitlesPopup,
  subtitleSync,
  subtitleTracks,
  video,
} from "./dom.js";
import { showHud } from "./feedback.js";
import { state } from "./state.js";
import { getVideo, updateVideo } from "./storage.js";
import { removeExtension, toFile } from "./utils.js";

// SUBTITLES
let currentTrackUrl = null;
let currentRawVtt = null;
let currentLabel = "";
let currentSourceKey = "off"; // "off", "custom", or playlist subtitle filename
let currentCustomSubtitles = null;
let subtitleOffset = 0;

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

function parseTimestamp(ts) {
  const parts = ts.split(":").map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  return parts[0] * 60 + parts[1];
}

function formatTimestamp(seconds) {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const whole = Math.floor(secs);
  const ms = Math.round((secs - whole) * 1000);
  const adjSecs = ms === 1000 ? whole + 1 : whole;
  const adjMs = ms === 1000 ? 0 : ms;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(adjSecs).padStart(2, "0")}.${String(adjMs).padStart(3, "0")}`;
}

function shiftVtt(vtt, offsetSeconds) {
  if (!offsetSeconds) return vtt;
  return vtt.replace(
    /^((?:\d{2}:)?\d{2}:\d{2}\.\d{3})(\s+-->\s+)((?:\d{2}:)?\d{2}:\d{2}\.\d{3})/gm,
    (_match, start, arrow, end) =>
      `${formatTimestamp(parseTimestamp(start) + offsetSeconds)}${arrow}${formatTimestamp(parseTimestamp(end) + offsetSeconds)}`,
  );
}

function clearTrackElement() {
  if (currentTrackUrl) {
    URL.revokeObjectURL(currentTrackUrl);
    currentTrackUrl = null;
  }
  for (const track of video.querySelectorAll("track")) {
    track.remove();
  }
}

export function clearSubtitles() {
  clearTrackElement();
  currentRawVtt = null;
  currentLabel = "";
  currentSourceKey = "off";
  currentCustomSubtitles = null;
  subtitleOffset = 0;
  updateSubtitlesBtnState();
  updateSyncUI();
}

function mountTrack(vtt, label, showing) {
  clearTrackElement();
  const shifted = shiftVtt(vtt, subtitleOffset);
  currentTrackUrl = URL.createObjectURL(new Blob([shifted], { type: "text/vtt" }));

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
  updateSyncUI();
}

function showSubtitles(vtt, label, showing, sourceKey = "custom") {
  currentRawVtt = vtt;
  currentLabel = label;
  currentSourceKey = showing ? sourceKey : "off";
  mountTrack(vtt, label, showing);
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

function formatSubtitleLabel(fileName, videoName) {
  const stem = removeExtension(fileName);
  if (stem.toLowerCase() === videoName.toLowerCase()) return "Default";

  const suffix = stem.slice(videoName.length + 1);
  const match = suffix.match(LANGUAGE_SUFFIX);
  if (!match) return stem;

  const [, language, flags] = match;
  let displayLang = language;
  try {
    displayLang = languageNames.of(new Intl.Locale(language).language) ?? language;
  } catch {
    // Leave raw suffix if Intl cannot parse it
  }
  const flagLabels = [];
  if (/sdh/i.test(flags)) flagLabels.push("SDH");
  if (/cc/i.test(flags)) flagLabels.push("CC");
  if (/hi/i.test(flags)) flagLabels.push("HI");
  if (/forced/i.test(flags)) flagLabels.push("Forced");
  return flagLabels.length ? `${displayLang} (${flagLabels.join(", ")})` : displayLang;
}

function findAllPlaylistSubtitles({ playlist, name } = {}, languages = navigator.languages ?? []) {
  if (!playlist?.subtitles?.length || !name) return [];
  const videoName = name.toLowerCase();
  const preferredLanguages = languages.map((tag) => new Intl.Locale(tag).language);

  const matches = [];
  for (const subtitleFile of playlist.subtitles) {
    const rank =
      removeExtension(subtitleFile.name).toLowerCase() === videoName
        ? -1
        : suffixRank(subtitleFile.name, videoName, preferredLanguages);
    if (rank === undefined) continue;
    matches.push({
      file: subtitleFile,
      rank,
      label: formatSubtitleLabel(subtitleFile.name, name),
    });
  }
  return matches.sort((a, b) => a.rank - b.rank || a.file.name.localeCompare(b.file.name));
}

// Subtitles loaded by hand are stored, and come before the ones in the playlist
export async function restoreSubtitles() {
  const id = state.videoId;
  const saved = await getVideo(id);
  subtitleOffset = Number(saved?.subtitleOffset) || 0;

  let subtitles = saved?.subtitles;
  let sourceKey = "custom";
  if (subtitles) {
    currentCustomSubtitles = subtitles;
  } else {
    const [best] = findAllPlaylistSubtitles(state.currentVideo);
    if (best) {
      try {
        subtitles = await readSubtitleFile(await toFile(best.file));
        subtitles.label = best.label;
        sourceKey = best.file.name;
      } catch (err) {
        console.error("Failed to read playlist subtitle file:", err);
      }
    }
  }

  // Another video or subtitle file may have been loaded in the meantime
  if (!subtitles || id !== state.videoId || currentTrackUrl) {
    updateSyncUI();
    return;
  }
  showSubtitles(subtitles.vtt, subtitles.label, saved?.subtitlesShowing ?? true, sourceKey);
}

export async function loadSubtitleFile(file) {
  if (!file) return;

  clearTrackElement();
  const id = state.videoId;

  try {
    const subtitles = await readSubtitleFile(file);
    // Don't attach these subtitles to a video opened in the meantime
    if (id !== state.videoId) return;

    currentCustomSubtitles = subtitles;
    showSubtitles(subtitles.vtt, subtitles.label, true, "custom");
    showHud(`Subtitles: ${subtitles.label}`, { icon: "subtitles" });
    // Nothing to store them with before a video is opened
    if (id) await updateVideo(id, { subtitles, subtitlesShowing: true });
  } catch (err) {
    console.error("Failed to load subtitle file:", err);
  }
}

async function selectPlaylistSubtitle(match) {
  const id = state.videoId;
  try {
    const subtitles = await readSubtitleFile(await toFile(match.file));
    if (id !== state.videoId) return;
    showSubtitles(subtitles.vtt, match.label, true, match.file.name);
    showHud(`Subtitles: ${match.label}`, { icon: "subtitles" });
    if (id) await updateVideo(id, { subtitlesShowing: true });
  } catch (err) {
    console.error("Failed to load playlist subtitle:", err);
  }
}

function disableSubtitles() {
  for (const track of video.textTracks) {
    track.mode = "disabled";
  }
  currentSourceKey = "off";
  if (state.videoId) updateVideo(state.videoId, { subtitlesShowing: false });
  showHud("Subtitles off", { icon: "subtitles_off" });
  updateSubtitlesBtnState();
  updateSyncUI();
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
  if (!anyShowing && currentTrackUrl) {
    currentSourceKey = currentCustomSubtitles && currentLabel === currentCustomSubtitles.label
      ? "custom"
      : currentSourceKey === "off"
        ? findAllPlaylistSubtitles(state.currentVideo)[0]?.file.name ?? "custom"
        : currentSourceKey;
  } else if (anyShowing) {
    currentSourceKey = "off";
  }
  if (state.videoId) updateVideo(state.videoId, { subtitlesShowing: !anyShowing });
  showHud(anyShowing ? "Subtitles off" : "Subtitles on", {
    icon: anyShowing ? "subtitles_off" : "subtitles",
  });

  updateSubtitlesBtnState();
  updateSyncUI();
}

function formatOffset(seconds) {
  if (Math.abs(seconds) < 0.001) return "0.00s";
  const sign = seconds > 0 ? "+" : "−";
  return `${sign}${Math.abs(seconds).toFixed(2)}s`;
}

function updateSyncUI() {
  const hasTrack = Boolean(currentRawVtt);
  subtitleSync.hidden = !hasTrack;
  subtitleDelayReset.textContent = formatOffset(subtitleOffset);
}

export function adjustSubtitleOffset(deltaSeconds) {
  if (!currentRawVtt) return;
  subtitleOffset = Math.round((subtitleOffset + deltaSeconds) * 100) / 100;
  const showing = [...video.textTracks].some((t) => t.mode === "showing");
  mountTrack(currentRawVtt, currentLabel, showing);
  if (state.videoId) updateVideo(state.videoId, { subtitleOffset });
  showHud(
    Math.abs(subtitleOffset) < 0.001
      ? "Subtitles synced"
      : `Subtitles ${formatOffset(subtitleOffset)}`,
    { icon: "subtitles" },
  );
}

export function resetSubtitleOffset() {
  if (!currentRawVtt) return;
  subtitleOffset = 0;
  const showing = [...video.textTracks].some((t) => t.mode === "showing");
  mountTrack(currentRawVtt, currentLabel, showing);
  if (state.videoId) updateVideo(state.videoId, { subtitleOffset: 0 });
  showHud("Subtitles synced", { icon: "subtitles" });
}

function renderSubtitleMenu() {
  const buttons = [];
  const anyShowing = [...video.textTracks].some((t) => t.mode === "showing");

  const offBtn = document.createElement("button");
  offBtn.type = "button";
  offBtn.textContent = "Off";
  offBtn.setAttribute("aria-pressed", String(!anyShowing));
  offBtn.onclick = () => {
    disableSubtitles();
    subtitlesPopup.hidePopover?.();
  };
  buttons.push(offBtn);

  const matches = findAllPlaylistSubtitles(state.currentVideo);
  for (const match of matches) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = match.label;
    btn.setAttribute("aria-pressed", String(anyShowing && currentSourceKey === match.file.name));
    btn.onclick = () => {
      selectPlaylistSubtitle(match);
      subtitlesPopup.hidePopover?.();
    };
    buttons.push(btn);
  }

  if (currentCustomSubtitles) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = currentCustomSubtitles.label;
    btn.setAttribute("aria-pressed", String(anyShowing && currentSourceKey === "custom"));
    btn.onclick = () => {
      showSubtitles(currentCustomSubtitles.vtt, currentCustomSubtitles.label, true, "custom");
      if (state.videoId) updateVideo(state.videoId, { subtitlesShowing: true });
      showHud(`Subtitles: ${currentCustomSubtitles.label}`, { icon: "subtitles" });
      subtitlesPopup.hidePopover?.();
    };
    buttons.push(btn);
  }

  subtitleTracks.replaceChildren(...buttons);
  updateSyncUI();
}

function updateSubtitlesBtnState() {
  const tracks = [...video.textTracks];
  const hasShowingTrack = tracks.some((t) => t.mode === "showing");
  const hasAnyTrack = tracks.length > 0;

  if (hasShowingTrack) {
    subtitlesBtn.textContent = "subtitles";
    subtitlesBtn.dataset.active = "true";
    subtitlesBtn.setAttribute("aria-label", "Subtitles menu (on)");
    subtitlesBtn.title = "Subtitles on (click for tracks & sync, V to toggle)";
  } else {
    subtitlesBtn.textContent = "subtitles_off";
    delete subtitlesBtn.dataset.active;
    if (hasAnyTrack) {
      subtitlesBtn.setAttribute("aria-label", "Subtitles menu (off)");
      subtitlesBtn.title = "Subtitles off (click for tracks & sync, V to toggle)";
    } else {
      subtitlesBtn.setAttribute("aria-label", "Subtitles menu");
      subtitlesBtn.title = "Subtitles (click to load, right-click for file picker)";
    }
  }
}

// Right-click still jumps straight to the file picker
subtitlesBtn.oncontextmenu = (e) => {
  e.preventDefault();
  pickSubtitleFile();
};

subtitlesPopup.addEventListener("beforetoggle", (e) => {
  if (e.newState === "open") renderSubtitleMenu();
});

subtitleDelayDown.onclick = () => adjustSubtitleOffset(-0.25);
subtitleDelayUp.onclick = () => adjustSubtitleOffset(0.25);
subtitleDelayReset.onclick = resetSubtitleOffset;
subtitleLoadBtn.onclick = () => {
  subtitlesPopup.hidePopover?.();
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

