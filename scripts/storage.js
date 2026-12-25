import { preferences } from "./config.js";

// INDEXEDDB
// One record per video, keyed by its signature (see computeFileSignature):
// { id, name, lastOpened,
//   time, duration, playbackRate, timeIndicator,   progress and player state
//   subtitles: { vtt, label }, subtitlesShowing,
//   handle, folder, thumbnail, listed }             continue watching list
// Global preferences, like the volume, stay in localStorage: they are read
// synchronously at startup, so the controls never show a wrong state
export function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const databasePromise = (() => {
  const request = indexedDB.open("video-player", 4);
  request.onupgradeneeded = () => {
    const database = request.result;
    // Earlier versions spread the same data over these stores and localStorage
    for (const name of ["recents", "continue-watching", "subtitles"]) {
      if (database.objectStoreNames.contains(name)) database.deleteObjectStore(name);
    }
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("video-player_")) localStorage.removeItem(key);
    }
    database.createObjectStore("videos", { keyPath: "id" });
  };
  return promisify(request).then((database) => {
    // Don't block the upgrade when a newer version is opened in another tab
    database.onversionchange = () => database.close();
    return database;
  });
})();

async function videosStore(mode = "readonly") {
  const database = await databasePromise;
  return database.transaction("videos", mode).objectStore("videos");
}

export async function getVideo(id) {
  return promisify((await videosStore()).get(id));
}

export async function getAllVideos() {
  return promisify((await videosStore()).getAll());
}

// Merges the changes into the video's record, creating it if needed. Undefined
// values leave the stored ones alone, e.g. the handle of a video now opened
// without one
export async function updateVideo(id, changes) {
  const store = await videosStore("readwrite");
  const previous = await promisify(store.get(id));
  const defined = Object.entries(changes).filter(([, value]) => value !== undefined);
  await promisify(
    store.put({ ...previous, ...Object.fromEntries(defined), id, lastOpened: Date.now() }),
  );
}

// Forget the videos not opened for a while
(async () => {
  const store = await videosStore("readwrite");
  for (const record of await promisify(store.getAll())) {
    if (Date.now() - record.lastOpened > preferences.maxAge) store.delete(record.id);
  }
})();
