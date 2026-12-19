// INDEXEDDB
// For what doesn't fit in localStorage: recent videos and their subtitles
function promisify(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const databasePromise = (() => {
  const request = indexedDB.open("video-player", 2);
  request.onupgradeneeded = () => {
    for (const name of ["recents", "subtitles"]) {
      if (!request.result.objectStoreNames.contains(name)) {
        request.result.createObjectStore(name, { keyPath: "id" });
      }
    }
  };
  return promisify(request).then((database) => {
    // Don't block the upgrade when a newer version is opened in another tab
    database.onversionchange = () => database.close();
    return database;
  });
})();

// oxlint-disable-next-line no-unused-vars -- used by the other scripts
async function databaseStore(name, mode = "readonly") {
  const database = await databasePromise;
  return database.transaction(name, mode).objectStore(name);
}
