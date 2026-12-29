import {
  continueWatchingList,
  continueWatchingSection,
  dragPanel,
  message,
} from "./dom.js";
import { openVideo } from "./files.js";
import { listFolder } from "./playlists.js";
import { getAllVideos, updateVideo } from "./storage.js";

// CONTINUE WATCHING
// Videos started but not finished: the saved videos that are "listed" (see
// storage.js). Reopening one needs its file handle, from the File System
// Access API (Chromium only), so the list is not offered elsewhere
const SUPPORTED = "showOpenFilePicker" in window;
const LIST_LIMIT = 8;

// Hides a video from the list, keeping its progress
async function unlist(id) {
  await updateVideo(id, { listed: false });
  await renderList();
}

async function openEntry(entry) {
  // Access to a folder covers the videos in it, so only one prompt is needed
  const permissionTarget = entry.folder ?? entry.handle;
  try {
    const options = { mode: "read" };
    if (
      (await permissionTarget.queryPermission(options)) !== "granted" &&
      (await permissionTarget.requestPermission(options)) !== "granted"
    ) {
      return;
    }

    // Both fail if the file or folder was moved or deleted
    let playlist = null;
    if (entry.folder) {
      const contents = await listFolder(entry.folder);
      const index = contents.files.findIndex((file) => file.name === entry.handle.name);
      if (index !== -1) playlist = { ...contents, index };
    }
    await entry.handle.getFile();

    await openVideo(entry.handle, playlist);
  } catch (err) {
    if (err.name !== "NotFoundError") {
      console.error(err);
      return;
    }
    message.textContent = `“${entry.name}” was moved or deleted`;
    await unlist(entry.id);
  }
}

function formatRemaining(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m left`;
  return `${total}s left`;
}

function createListItem(entry) {
  const item = document.createElement("li");

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "continue-open";
  openBtn.title = entry.folder ? `${entry.folder.name} / ${entry.name}` : entry.name;
  openBtn.onclick = () => openEntry(entry);

  const thumbWrap = document.createElement("div");
  thumbWrap.className = "continue-thumb";

  const thumbnail = document.createElement("img");
  thumbnail.alt = "";
  if (entry.thumbnail) thumbnail.src = entry.thumbnail;
  thumbWrap.append(thumbnail);

  if (entry.duration > 0 && entry.time > 0 && entry.time < entry.duration) {
    const remaining = document.createElement("span");
    remaining.className = "continue-remaining mono";
    remaining.textContent = formatRemaining(entry.duration - entry.time);
    thumbWrap.append(remaining);
  }

  // Empty for the next video of a folder, not played yet
  const progress = document.createElement("progress");
  progress.value = entry.time ?? 0;
  if (entry.duration) progress.max = entry.duration;

  const meta = document.createElement("div");
  meta.className = "continue-meta";

  if (entry.folder) {
    const folder = document.createElement("span");
    folder.className = "continue-folder";
    folder.textContent = entry.folder.name;
    meta.append(folder);
  }

  const name = document.createElement("span");
  name.className = "continue-name";
  name.textContent = entry.name;
  meta.append(name);

  openBtn.append(thumbWrap, progress, meta);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "continue-remove material-symbols-rounded";
  removeBtn.textContent = "close";
  removeBtn.title = "Remove from the list";
  removeBtn.setAttribute("aria-label", `Remove ${entry.name} from the list`);
  removeBtn.onclick = () => unlist(entry.id);

  item.append(openBtn, removeBtn);
  return item;
}

export async function refreshContinueWatching() {
  if (SUPPORTED) await renderList();
}

async function renderList() {
  const entries = (await getAllVideos())
    .filter((record) => record.listed && record.handle)
    .sort((a, b) => b.lastOpened - a.lastOpened)
    .slice(0, LIST_LIMIT);

  continueWatchingList.replaceChildren(...entries.map(createListItem));
  continueWatchingSection.hidden = entries.length === 0;
}

// Show the start screen once its layout is final, or after a moment if reading
// the list takes too long or fails
function showStartScreen() {
  delete dragPanel.dataset.loading;
}

if (SUPPORTED) {
  setTimeout(showStartScreen, 500);
  renderList().finally(showStartScreen);
} else {
  showStartScreen();
}
