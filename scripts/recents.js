// RECENTLY WATCHED
// Kept in IndexedDB because it can store thumbnails and, in Chromium, file
// handles, which allow reopening a video without picking it again
// Reopening a video requires the File System Access API (Chromium only), so the
// list is not offered elsewhere
const RECENTS_SUPPORTED = "showOpenFilePicker" in window;
const RECENTS_LIMIT = 8;
const RECENTS_MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const THUMBNAIL_WIDTH = 320;

const recentsSection = document.querySelector("#recents");
const recentsList = document.querySelector("#recents-list");

function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const recentsDatabase = (() => {
  const request = indexedDB.open("video-player", 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("recents", { keyPath: "id" });
  };
  return promisify(request);
})();

async function recentsStore(mode) {
  const database = await recentsDatabase;
  return database.transaction("recents", mode).objectStore("recents");
}

async function deleteRecent(id) {
  await promisify((await recentsStore("readwrite")).delete(id));
}

function captureThumbnail() {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return undefined;
  if (!video.videoWidth) return undefined;

  const canvas = document.createElement("canvas");
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = (THUMBNAIL_WIDTH * video.videoHeight) / video.videoWidth;
  canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}

async function saveRecent() {
  if (!RECENTS_SUPPORTED || !currentVideo?.handle) return;
  if (video.readyState < HTMLMediaElement.HAVE_METADATA) return;

  // Read everything before the first "await": another video may be loaded next
  const entry = {
    id: localStorageKey,
    name: currentVideo.name,
    handle: currentVideo.handle,
    time: video.currentTime,
    duration: video.duration,
    thumbnail: captureThumbnail(),
    lastOpened: Date.now(),
  };

  const store = await recentsStore("readwrite");
  const previous = await promisify(store.get(entry.id));
  entry.thumbnail ??= previous?.thumbnail;
  await promisify(store.put(entry));
}

async function openRecent(entry) {
  try {
    const options = { mode: "read" };
    if (
      entry.handle.queryPermission &&
      (await entry.handle.queryPermission(options)) !== "granted" &&
      (await entry.handle.requestPermission(options)) !== "granted"
    ) {
      return;
    }
    // Fails if the file was moved or deleted
    await entry.handle.getFile();
  } catch (err) {
    if (err.name !== "NotFoundError") {
      console.error(err);
      return;
    }
    message.textContent = `“${entry.name}” was moved or deleted`;
    await deleteRecent(entry.id);
    await renderRecents();
    return;
  }

  showLoadingScreen();
  await manageFileHandle(entry.handle);
}

function createRecentItem(entry) {
  const item = document.createElement("li");

  const openBtn = document.createElement("button");
  openBtn.type = "button";
  openBtn.className = "recent-open";
  openBtn.title = entry.name;
  openBtn.onclick = () => openRecent(entry);

  const thumbnail = document.createElement("img");
  thumbnail.alt = "";
  if (entry.thumbnail) thumbnail.src = entry.thumbnail;

  const progress = document.createElement("progress");
  progress.max = entry.duration;
  progress.value = entry.time;

  const name = document.createElement("span");
  name.textContent = entry.name;

  openBtn.append(thumbnail, progress, name);

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "recent-remove material-symbols-rounded";
  removeBtn.textContent = "close";
  removeBtn.title = "Remove from the list";
  removeBtn.setAttribute("aria-label", `Remove ${entry.name} from the list`);
  removeBtn.onclick = async () => {
    await deleteRecent(entry.id);
    await renderRecents();
  };

  item.append(openBtn, removeBtn);
  return item;
}

async function renderRecents() {
  const entries = await promisify((await recentsStore("readonly")).getAll());
  entries.sort((a, b) => b.lastOpened - a.lastOpened);

  const isRecent = (entry, index) =>
    index < RECENTS_LIMIT && Date.now() - entry.lastOpened < RECENTS_MAX_AGE;
  const recents = entries.filter(isRecent);
  for (const entry of entries) {
    if (!recents.includes(entry)) await deleteRecent(entry.id);
  }

  recentsList.replaceChildren(...recents.map(createRecentItem));
  recentsSection.hidden = recents.length === 0;
}

video.addEventListener("loadeddata", () => {
  saveRecent();
  // When resuming, the frame to capture is only there after the seek
  if (video.seeking) {
    video.addEventListener("seeked", saveRecent, { once: true });
  }
});
video.addEventListener("ended", saveRecent);
// Show the start screen once its layout is final, or after a moment if reading
// the list takes too long or fails
function showStartScreen() {
  delete document.querySelector("#drag-panel").dataset.loading;
}

if (RECENTS_SUPPORTED) {
  setTimeout(showStartScreen, 500);
  renderRecents().finally(showStartScreen);
} else {
  showStartScreen();
}
