import { previewTime, previewVideo, progressBar, seekPreview, video } from "./dom.js";
import { hideSkipFeedback } from "./feedback.js";
import { clamp, secondsToTime } from "./utils.js";

let previewTarget = 0;

// Preview the frame under the pointer while hovering over the progress bar
progressBar.addEventListener("pointermove", showSeekPreview);
progressBar.addEventListener("pointerleave", hideSeekPreview);
progressBar.addEventListener("pointercancel", hideSeekPreview);
previewVideo.addEventListener("loadedmetadata", seekPreviewVideo);
previewVideo.addEventListener("seeked", seekPreviewVideo);

function showSeekPreview(e) {
  if (!Number.isFinite(video.duration)) return;

  const rect = progressBar.getBoundingClientRect();
  // The center of the thumb never reaches the very edges of the bar
  const thumbSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const x = e.clientX - rect.left;
  const ratio = clamp(0, (x - thumbSize / 2) / (rect.width - thumbSize), 1);

  showSeekPreviewAt(ratio * video.duration, x);
}

export function showSeekPreviewAt(targetTime, xPosition) {
  if (!Number.isFinite(video.duration)) return;

  const rect = progressBar.getBoundingClientRect();
  previewTarget = clamp(0, targetTime, video.duration);
  previewTime.textContent = secondsToTime(previewTarget);
  hideSkipFeedback();
  seekPreview.hidden = false;

  // Keep the preview inside the window
  const half = seekPreview.offsetWidth / 2;
  seekPreview.style.left = `${clamp(half, xPosition, rect.width - half)}px`;

  seekPreviewVideo();
}

export function hideSeekPreview() {
  seekPreview.hidden = true;
}

function seekPreviewVideo() {
  // One seek at a time, otherwise fast pointer moves keep cancelling each other
  if (
    previewVideo.seeking ||
    previewVideo.readyState < HTMLMediaElement.HAVE_METADATA ||
    Math.abs(previewVideo.currentTime - previewTarget) < 0.5
  ) {
    return;
  }
  previewVideo.currentTime = previewTarget;
}
