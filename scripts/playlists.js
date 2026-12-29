import { preferences } from "./config.js";
import {
  folderPicker,
  message,
  nextBtn,
  playlistBadge,
  playlistChevron,
  playlistHeader,
  playlistList,
  playlistPopup,
  previousBtn,
  titleBtn,
  upNext,
  upNextCancel,
  upNextName,
  upNextPlay,
  upNextSeconds,
  video,
} from "./dom.js";
import { showFeedback } from "./feedback.js";
import { isVideoFile, openVideo } from "./files.js";
import { loadSubtitleFile } from "./subtitles.js";
import { state } from "./state.js";
import { getAllVideos, updateVideo } from "./storage.js";
import { isSubtitleFile } from "./subtitles.js";
import { computeFileSignature, removeExtension, toFile } from "./utils.js";

// PLAYLISTS
// Several videos, from a folder or dropped or picked together, play in order
// like episodes. The playlist of the current video is
// { folder, files, subtitles, index }: files are the videos and subtitles the
// subtitle files, as files or handles. Only folders have a folder handle, to
// reopen them from the continue watching list

// "Episode 2" before "Episode 10"
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function createPlaylist(items) {
  // macOS leaves hidden "._Episode 1.mp4" companion files on external drives
  const visible = items.filter((item) => !item.name.startsWith("."));
  const files = visible.filter(isVideoFile).sort((a, b) => collator.compare(a.name, b.name));
  const subtitles = visible.filter(isSubtitleFile);
  return { files, subtitles };
}

export async function listFolder(folder) {
  const handles = [];
  for await (const handle of folder.values()) {
    // macOS leaves hidden "._Episode 1.mp4" companion files on external drives
    if (handle.kind === "file" && !handle.name.startsWith(".")) handles.push(handle);
  }
  return { ...createPlaylist(handles), folder };
}

// Opens dropped or picked files: several videos play one after the other, each
// with the subtitles named like it. A single video gets any subtitles given
export async function openFiles(items) {
  const { files, subtitles } = createPlaylist(items);
  if (files.length > 1) {
    await openVideo(files[0], { files, subtitles, index: 0 });
    return;
  }
  if (files.length === 1) await openVideo(files[0]);
  if (subtitles.length > 0) await loadSubtitleFile(await toFile(subtitles[0]));
}

export async function openFolder(folder) {
  const playlist = await listFolder(folder);
  if (playlist.files.length === 0) {
    // The message is on the start screen, the feedback on the player
    message.textContent = `No videos in “${folder.name}”`;
    showFeedback("folder_off");
    return;
  }

  // Pick up where the folder was left, or start from the beginning
  const latest = await latestInFolder(folder);
  const index = Math.max(
    playlist.files.findIndex((file) => file.name === latest?.handle.name),
    0,
  );
  await openVideo(playlist.files[index], { ...playlist, index });
}

// The most recent video of the folder still in the continue watching list
async function latestInFolder(folder) {
  let latest;
  for (const record of await getAllVideos()) {
    if (
      record.listed &&
      record.folder &&
      (!latest || record.lastOpened > latest.lastOpened) &&
      (await record.folder.isSameEntry(folder))
    ) {
      latest = record;
    }
  }
  return latest;
}

export async function playEpisode(offset) {
  const playlist = state.currentVideo?.playlist;
  const index = playlist?.index + offset;
  const file = playlist?.files[index];
  if (!file) return;

  cancelCountdown();
  await openVideo(file, { ...playlist, index });
  video.play();
  showFeedback(offset > 0 ? "skip_next" : "skip_previous");
}

previousBtn.onclick = () => playEpisode(-1);
nextBtn.onclick = () => playEpisode(1);

// The buttons only show up when playing a playlist
video.addEventListener("loadstart", () => {
  const playlist = state.currentVideo.playlist;
  previousBtn.hidden = nextBtn.hidden = !playlist;
  if (!playlist) {
    titleBtn.disabled = true;
    titleBtn.removeAttribute("popovertarget");
    playlistBadge.hidden = true;
    playlistChevron.hidden = true;
    return;
  }
  previousBtn.disabled = playlist.index === 0;
  nextBtn.disabled = playlist.index === playlist.files.length - 1;
  titleBtn.disabled = false;
  titleBtn.setAttribute("popovertarget", "playlist-popup");
  playlistBadge.textContent = `${playlist.index + 1} / ${playlist.files.length}`;
  playlistBadge.hidden = false;
  playlistChevron.hidden = false;
});

function formatPlaylistRemaining(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m left`;
  return `${total}s left`;
}

async function renderPlaylistPopover() {
  const playlist = state.currentVideo?.playlist;
  if (!playlist) return;

  const headerTitle = document.createElement("span");
  headerTitle.textContent = playlist.folder ? playlist.folder.name : "Playlist";
  const headerCount = document.createElement("span");
  headerCount.className = "playlist-count mono";
  headerCount.textContent = `${playlist.index + 1} / ${playlist.files.length}`;
  playlistHeader.replaceChildren(headerTitle, headerCount);

  const savedByName = new Map();
  for (const record of await getAllVideos()) {
    if (record.duration > 0 && record.time > 0) {
      if (playlist.folder && record.folder) {
        try {
          if (await record.folder.isSameEntry(playlist.folder)) {
            savedByName.set(record.name, record);
          }
        } catch {
          // Ignore stale folder handles
        }
      } else if (!playlist.folder && !record.folder) {
        savedByName.set(record.name, record);
      }
    }
  }

  const items = playlist.files.map((file, i) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "playlist-item";
    const name = removeExtension(file.name);
    const isCurrent = i === playlist.index;
    if (isCurrent) btn.setAttribute("aria-current", "true");

    const saved = savedByName.get(name);

    const thumb = document.createElement("div");
    thumb.className = "playlist-thumb";
    if (saved?.thumbnail) {
      const img = document.createElement("img");
      img.src = saved.thumbnail;
      img.alt = "";
      thumb.append(img);
    } else {
      const num = document.createElement("span");
      num.className = "playlist-thumb-index mono";
      num.textContent = String(i + 1).padStart(2, "0");
      thumb.append(num);
    }

    if (isCurrent) {
      const badge = document.createElement("span");
      badge.className = "playlist-playing-badge material-symbols-rounded";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "play_arrow";
      thumb.append(badge);
    }

    if (saved) {
      const progress = document.createElement("progress");
      progress.value = saved.time;
      progress.max = saved.duration;
      thumb.append(progress);
    }

    const info = document.createElement("div");
    info.className = "playlist-item-info";

    const label = document.createElement("span");
    label.className = "playlist-item-name";
    label.textContent = name;

    const meta = document.createElement("span");
    meta.className = "playlist-item-meta";
    if (isCurrent) {
      meta.textContent = "Now playing";
    } else if (saved && saved.time < saved.duration) {
      meta.textContent = formatPlaylistRemaining(saved.duration - saved.time);
    } else if (i === playlist.index + 1) {
      meta.textContent = "Up next";
    } else {
      meta.textContent = `Video ${i + 1}`;
    }

    info.append(label, meta);
    btn.append(thumb, info);
    btn.onclick = () => {
      playlistPopup.hidePopover?.();
      if (!isCurrent) playEpisode(i - playlist.index);
    };

    li.append(btn);
    return li;
  });

  playlistList.replaceChildren(...items);
}

playlistPopup.addEventListener("beforetoggle", (e) => {
  if (e.newState === "open") {
    renderPlaylistPopover().then(() => {
      playlistList.querySelector('[aria-current="true"]')?.scrollIntoView({
        block: "nearest",
      });
    });
  }
});

// UP NEXT
// When a video ends, the next one starts after a countdown
let countdownInterval;

video.addEventListener("ended", async () => {
  const playlist = state.currentVideo.playlist;
  const next = playlist?.files[playlist.index + 1];
  if (!next) return;

  startCountdown(next);

  // Add the next video to the continue watching list already, in case the
  // countdown is cancelled or the app is closed: a folder then resumes from it.
  // The list needs a handle to reopen it (not a file, which would be stored whole)
  if (!("getFile" in next)) return;
  const id = await computeFileSignature(await next.getFile());
  await updateVideo(id, {
    name: removeExtension(next.name),
    handle: next,
    folder: playlist.folder,
    listed: true,
  });
});

function startCountdown(next) {
  let seconds = preferences.nextVideoCountdown;
  if (seconds <= 0) {
    playEpisode(1);
    return;
  }

  upNextName.textContent = removeExtension(next.name);
  upNextSeconds.textContent = `${seconds} s`;
  upNext.style.setProperty("--countdown", `${seconds}s`);
  upNext.hidden = false;

  countdownInterval = setInterval(() => {
    seconds -= 1;
    upNextSeconds.textContent = `${seconds} s`;
    if (seconds === 0) playEpisode(1);
  }, 1000);
}

function cancelCountdown() {
  clearInterval(countdownInterval);
  upNext.hidden = true;
}

upNextPlay.onclick = () => playEpisode(1);
upNextCancel.onclick = cancelCountdown;
// Watching this video again, or opening another one, cancels it too
for (const event of ["play", "seeking", "loadstart"]) {
  video.addEventListener(event, cancelCountdown);
}

// FOLDER PICKER
// Firefox and Safari can't list a folder's files
if ("showDirectoryPicker" in window) {
  folderPicker.hidden = false;
  folderPicker.onclick = async () => {
    try {
      await openFolder(await window.showDirectoryPicker({ id: "videos" }));
    } catch (err) {
      // Cancelling the picker is expected, anything else isn't
      if (err.name !== "AbortError") console.error(err);
    }
  };
}
