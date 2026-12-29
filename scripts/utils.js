export function clamp(min, value, max) {
  return Math.min(Math.max(value, min), max);
}

const durationFormat =
  "DurationFormat" in Intl
    ? new Intl.DurationFormat("en", {
        style: "digital",
        hours: "numeric",
        hoursDisplay: "auto",
        minutes: "2-digit",
        seconds: "2-digit",
      })
    : null;

// Convert seconds to time in format (h:)mm:ss
export function secondsToTime(seconds) {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (durationFormat) {
    return durationFormat.format({ hours, minutes, seconds: secs });
  }
  const mm = String(minutes).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function millisecondsToTimeOfDay(milliseconds) {
  return new Date(milliseconds).toLocaleTimeString([], {
    timeStyle: "short",
  });
}

export async function computeFileSignature(
  file,
  chunkSize = 1024 * 1024, // 1 MB
  algorithm = "SHA-1", // Prefer speed over security
) {
  // Get the first and last chunk of the file
  const firstPart = file.slice(0, chunkSize);
  const lastPart = file.slice(-chunkSize);

  // Read the file chunks as array buffers
  const chunksData = await Promise.all([firstPart.arrayBuffer(), lastPart.arrayBuffer()]);

  // Create a buffer for the file size
  const sizeBuffer = new ArrayBuffer(8);
  new DataView(sizeBuffer).setBigUint64(0, BigInt(file.size));

  // Concatenate the array buffers and the file size buffer
  const combined = new Uint8Array(
    chunksData[0].byteLength + chunksData[1].byteLength + sizeBuffer.byteLength,
  );
  combined.set(new Uint8Array(chunksData[0]), 0);
  combined.set(new Uint8Array(chunksData[1]), chunksData[0].byteLength);
  combined.set(new Uint8Array(sizeBuffer), chunksData[0].byteLength + chunksData[1].byteLength);

  // Hash the combined buffer
  const hash = await crypto.subtle.digest(algorithm, combined);

  // Convert the hash to a hex string
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// "Episode 1.mp4" → "Episode 1"
export function removeExtension(fileName) {
  return fileName.replace(/\.[^.]+$/, "");
}

// 1 → "1×", 1.25 → "1.25×", 1.8 → "1.8×"
export function formatSpeed(rate) {
  return `${Number(Number(rate).toFixed(2))}×`;
}

// 900 → "15m left", 3720 → "1h 2m left", 42 → "42s left"
export function formatRemaining(seconds) {
  const total = Math.max(0, Math.round(seconds));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m left`;
  if (minutes > 0) return `${minutes}m left`;
  return `${total}s left`;
}

// Capture the current video frame as a JPEG data URL
export function captureVideoFrame(video, maxWidth, quality = 0.7) {
  if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
    return null;
  }
  try {
    const width = Math.min(video.videoWidth, maxWidth);
    const height = Math.round((width * video.videoHeight) / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(video, 0, 0, width, height);
    return { dataUrl: canvas.toDataURL("image/jpeg", quality), width, height };
  } catch {
    return null;
  }
}

// Run a DOM state swap inside a View Transition when supported and allowed
export function transitionView(update) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (document.startViewTransition && !reduceMotion) {
    document.startViewTransition(update);
  } else {
    update();
  }
}

let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay();
}

// Wire animated top-layer exit + Safari backdrop light-dismiss for a <dialog>
export function setupDialog(dialog, closeBtn) {
  async function close() {
    if (!dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((animation) => animation.finished)),
          new Promise((resolve) => setTimeout(resolve, 2000)),
        ]);
      }
      if (!dialog.hasAttribute("data-closing")) return;
      dialog.removeAttribute("data-closing");
    }
    dialog.close();
  }

  function open() {
    if (dialog.open) return;
    dialog.removeAttribute("data-closing");
    dialog.showModal();
    // Rather than the close button, which would look highlighted
    dialog.focus();
  }

  function toggle() {
    if (dialog.open) {
      close();
    } else {
      open();
    }
  }

  closeBtn?.addEventListener("click", close);

  dialog.addEventListener("cancel", (e) => {
    if (!supportsTopLayerExit()) {
      e.preventDefault();
      close();
    }
  });

  // Fallback for Safari, which doesn't support closedby="any" yet
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (e) => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= e.clientY &&
        e.clientY <= rect.bottom &&
        rect.left <= e.clientX &&
        e.clientX <= rect.right;
      if (!inside) close();
    });
  }

  return { open, close, toggle };
}

// Dropped and picked files come as files, or as handles in Chromium
export async function toFile(fileOrHandle) {
  return "getFile" in fileOrHandle ? fileOrHandle.getFile() : fileOrHandle;
}
