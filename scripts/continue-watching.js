import {
  continueWatchingList,
  continueWatchingSection,
  dragPanel,
  message,
} from "./dom.js";
import { openVideo } from "./files.js";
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
  try {
    const options = { mode: "read" };
    if (
      (await entry.handle.queryPermission(options)) !== "granted" &&
      (await entry.handle.requestPermission(options)) !== "granted"
    ) {
      return;
    }

    // Fails if the file was moved or deleted
    await entry.handle.getFile();

    await openVideo(entry.handle);
  } catch (err) {
    if (err.name !== "NotFoundError") {
      console.error(err);
      return;
    }
    message.textContent = `“${entry.name}” was moved or deleted`;
    await unlist(entry.id);
  }
}

function createListItem(entry) {
  const item = document.createElement("li");

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "continue-open";
  openBtn.title = entry.name;
  openBtn.onclick = () => openEntry(entry);

  const thumbnail = document.createElement("img");
  thumbnail.alt = "";
  if (entry.thumbnail) thumbnail.src = entry.thumbnail;

  const progress = document.createElement("progress");
  progress.value = entry.time ?? 0;
  if (entry.duration) progress.max = entry.duration;

  const name = document.createElement("span");
  name.textContent = entry.name;

  openBtn.append(thumbnail, progress, name);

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
