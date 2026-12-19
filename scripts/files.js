import {
  dragPanel,
  dropOverlay,
  droppableElements,
  fileName,
  filePicker,
  message,
  player,
  previewVideo,
  video,
  videoPicker,
} from "./dom.js";
import { forward, replay } from "./playback.js";
import { LOCAL_STORAGE_NAMESPACE, saveProgress } from "./progress.js";
import { hideSeekPreview } from "./seek-preview.js";
import { state } from "./state.js";
import { clearSubtitles, isSubtitleFile, loadSubtitleFile, restoreSubtitles } from "./subtitles.js";
import { computeFileSignature } from "./utils.js";

// OPENING FILES
function isVideoFile(file) {
  if (!file) return false;
  const name = file.name ? file.name.toLowerCase() : "";
  const type = file.type ? file.type.toLowerCase() : "";
  return type.startsWith("video/") || /\.(mp4|mkv|webm|avi|mov|wmv|flv|m4v|ogv)$/i.test(name);
}

for (const droppable of droppableElements) {
  droppable.addEventListener("dragenter", (_e) => {
    droppable.dataset.fileHover = true;
    dropOverlay.hidden = false;
  });
}

dropOverlay.addEventListener("dragover", (e) => e.preventDefault());

dropOverlay.addEventListener("drop", async (e) => {
  e.preventDefault();

  const fileHandles = [];
  const files = [];

  if (e.dataTransfer.items) {
    for (const item of e.dataTransfer.items) {
      if (item.kind === "file") {
        if ("getAsFileSystemHandle" in item) {
          try {
            const handle = await item.getAsFileSystemHandle();
            if (handle) fileHandles.push(handle);
          } catch {
            const f = item.getAsFile();
            if (f) files.push(f);
          }
        } else {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
    }
  } else if (e.dataTransfer.files) {
    files.push(...e.dataTransfer.files);
  }

  const allItems = [];
  for (const handle of fileHandles) {
    if (handle.kind === "file") {
      const file = await handle.getFile();
      allItems.push({ file, handle });
    }
  }
  for (const file of files) {
    allItems.push({ file, handle: null });
  }

  const videoItem = allItems.find((i) => isVideoFile(i.file));
  const subtitleItem = allItems.find((i) => isSubtitleFile(i.file));

  if (videoItem) {
    if (!video.src) {
      showLoadingScreen();
    }
    await manageFileHandle(videoItem.handle || videoItem.file);
  }

  if (subtitleItem) {
    await loadSubtitleFile(subtitleItem.file);
  } else if (!videoItem && allItems.length > 0) {
    const first = allItems[0];
    if (isSubtitleFile(first.file)) {
      await loadSubtitleFile(first.file);
    } else {
      if (!video.src) showLoadingScreen();
      await manageFileHandle(first.handle || first.file);
    }
  }

  handleDragEnd();
});

dropOverlay.addEventListener("dragleave", handleDragEnd);

function handleDragEnd() {
  dropOverlay.hidden = true;
  for (const droppable of droppableElements) {
    delete droppable.dataset.fileHover;
  }
}

// FILE INPUT
filePicker?.addEventListener("click", async () => {
  // Firefox and Safari don't support the File System Access API
  if (!("showOpenFilePicker" in window)) {
    videoPicker.click();
    return;
  }

  try {
    const [fileHandle] = await window.showOpenFilePicker({
      excludeAcceptAllOption: true,
      types: [
        {
          description: "Videos",
          accept: {
            "video/*": [], // Chrome uses the MIME type, not the file extensions
          },
        },
      ],
      multiple: false,
    });

    showLoadingScreen();

    manageFileHandle(fileHandle);
  } catch (err) {
    // Cancelling the picker is expected, anything else isn't
    if (err.name !== "AbortError") console.error(err);
  }
});

videoPicker.addEventListener("change", () => {
  const [file] = videoPicker.files;
  if (file) {
    showLoadingScreen();
    manageFileHandle(file);
  }
});

// FILE HANDLING
export function showLoadingScreen() {
  message.textContent = "Loading…";
  filePicker?.remove();
  document.querySelector("#recents")?.remove();
}

export async function manageFileHandle(fileHandle) {
  const file = fileHandle.getFile ? await fileHandle.getFile() : fileHandle;

  // Display the file name without the extension
  fileName.textContent = file.name.replace(/\.[^.]+$/, "");

  if (video.src) {
    saveProgress();
    URL.revokeObjectURL(video.src);
    clearSubtitles();
  }

  // Don't change the order of these two lines! Otherwise, the loadedmetadata event
  // fires before a new hash is computed and if I drag 'n' drop another video, the
  // previous video's state is restored instead of the new one's
  state.storageKey = `${LOCAL_STORAGE_NAMESPACE}${await computeFileSignature(file)}`;
  video.src = URL.createObjectURL(file);
  state.currentVideo = {
    name: file.name.replace(/\.[^.]+$/, ""),
    handle: fileHandle.getFile ? fileHandle : undefined,
  };
  hideSeekPreview();
  previewVideo.src = video.src;
  restoreSubtitles();

  // Update the media session on first play
  video.addEventListener(
    "seeked",
    () => {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: fileName.textContent,
      });
    },
    { once: true },
  );

  // Bind the global media controls to the video
  const mediaActions = {
    seekbackward: replay,
    previoustrack: replay,
    previousslide: replay,
    seekforward: forward,
    nexttrack: forward,
    nextslide: forward,
  };
  for (const [action, handler] of Object.entries(mediaActions)) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Some browsers throw on actions they don't know about
    }
  }

  // If the fonts are not loaded in 100ms, show the player anyway
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  Promise.race([document.fonts.ready, wait(100)]).then(() => {
    if (document.startViewTransition) {
      document.startViewTransition(showPlayer);
    } else {
      showPlayer();
    }
  });

  function showPlayer() {
    dragPanel.hidden = true;
    player.hidden = false;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.launchQueue?.setConsumer((launchParams) => {
    if (launchParams.files?.length) {
      const file = launchParams.files[0];
      showLoadingScreen();
      manageFileHandle(file);
    }
  });
});
