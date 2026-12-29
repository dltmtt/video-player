import {
  backBtn,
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
import { refreshContinueWatching } from "./continue-watching.js";
import { stopHoldSpeed } from "./playback.js";
import { openFiles, openFolder } from "./playlists.js";
import { saveProgress } from "./progress.js";
import { hideSeekPreview } from "./seek-preview.js";
import { state } from "./state.js";
import { clearSubtitles, restoreSubtitles } from "./subtitles.js";
import { computeFileSignature, removeExtension, toFile } from "./utils.js";

// OPENING FILES
// Also used for folder entries, which only have a name
export function isVideoFile({ name, type = "" }) {
  return (
    type.startsWith("video/") ||
    /\.(3g2|3gp|avi|flv|m4v|mkv|mov|mp4|mpe?g|ogv|ts|webm|wmv)$/i.test(name)
  );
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
  handleDragEnd();

  // The dropped items can only be read right away, before the first "await"
  const dropped = [...e.dataTransfer.items]
    .filter((item) => item.kind === "file")
    .map((item) => ({
      file: item.getAsFile(),
      // The handle allows reopening the video from the continue watching list
      handle: item.getAsFileSystemHandle?.().catch(() => null),
    }));
  for (const item of dropped) item.handle = await item.handle;

  // Videos and subtitles come before a folder dropped with them
  const folder = dropped.find((item) => item.handle?.kind === "directory");
  const files = dropped
    .filter((item) => item.handle?.kind !== "directory")
    .map((item) => item.handle ?? item.file);

  if (files.length === 0 && folder) {
    await openFolder(folder.handle);
  } else {
    await openFiles(files);
  }
});

dropOverlay.addEventListener("dragleave", handleDragEnd);

function handleDragEnd() {
  dropOverlay.hidden = true;
  for (const droppable of droppableElements) {
    delete droppable.dataset.fileHover;
  }
}

// FILE INPUT
export async function pickVideoFiles() {
  // Firefox and Safari don't support the File System Access API
  if (!("showOpenFilePicker" in window)) {
    videoPicker.click();
    return;
  }

  // Several videos play one after the other, with their subtitles
  try {
    const fileHandles = await window.showOpenFilePicker({
      id: "videos",
      excludeAcceptAllOption: true,
      types: [
        {
          description: "Videos and subtitles",
          accept: {
            "video/*": [], // Chrome uses the MIME type, not the file extensions
            "text/vtt": [".vtt"],
            "application/x-subrip": [".srt"],
          },
        },
      ],
      multiple: true,
    });

    openFiles(fileHandles);
  } catch (err) {
    // Cancelling the picker is expected, anything else isn't
    if (err.name !== "AbortError") console.error(err);
  }
}

filePicker.addEventListener("click", pickVideoFiles);
backBtn.addEventListener("click", closeVideo);

videoPicker.addEventListener("change", () => {
  if (videoPicker.files.length > 0) openFiles([...videoPicker.files]);
});

// FILE HANDLING
// Opens a file or a file handle. The playlist is set when it comes with other
// videos (see playlists.js)
export async function openVideo(fileHandle, playlist = null) {
  message.textContent = "Loading…";

  const isHandle = "getFile" in fileHandle;
  const file = await toFile(fileHandle);
  const name = removeExtension(file.name);

  if (video.src) {
    saveProgress();
    URL.revokeObjectURL(video.src);
    clearSubtitles();
  }

  // Everything about the new video must be set before its source: otherwise,
  // its events can fire with the previous video's state
  state.videoId = await computeFileSignature(file);
  state.currentVideo = { name, handle: isHandle ? fileHandle : undefined, playlist };
  video.src = URL.createObjectURL(file);

  fileName.textContent = name;
  document.title = `${name} — Tempo`;
  hideSeekPreview();
  previewVideo.src = video.src;
  restoreSubtitles();

  // If the fonts are not loaded in 100ms, show the player anyway
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  Promise.race([document.fonts.ready, wait(100)]).then(() => {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !reduceMotion) {
      document.startViewTransition(showPlayer);
    } else {
      showPlayer();
    }
  });

  function showPlayer() {
    dragPanel.hidden = true;
    player.hidden = false;
    message.textContent = "Drop a video, folder, or subtitles";
  }
}

export async function closeVideo() {
  stopHoldSpeed();

  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
  }
  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture().catch(() => {});
  }

  if (video.src) {
    await saveProgress();
    video.pause();
    URL.revokeObjectURL(video.src);
    video.removeAttribute("src");
    video.load();
    previewVideo.removeAttribute("src");
    previewVideo.load();
    clearSubtitles();
  }

  hideSeekPreview();
  state.videoId = undefined;
  state.currentVideo = null;
  fileName.textContent = "";
  message.textContent = "Drop a video, folder, or subtitles";
  document.title = "Tempo — Video Player";
  await refreshContinueWatching();

  const showStart = () => {
    player.hidden = true;
    dragPanel.hidden = false;
  };
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (document.startViewTransition && !reduceMotion) {
    document.startViewTransition(showStart);
  } else {
    showStart();
  }
}

window.launchQueue?.setConsumer((launchParams) => {
  // Several files opened with the app play one after the other
  if (launchParams.files.length) openFiles(launchParams.files);
});
