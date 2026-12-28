import { video } from "./dom.js";
import { forward, replay } from "./playback.js";
import { playEpisode } from "./playlists.js";
import { state } from "./state.js";
import { clamp } from "./utils.js";

// OS NOW PLAYING (MEDIA SESSION)
if ("mediaSession" in navigator) {
  const MAX_ARTWORK_WIDTH = 512;
  const fallbackArtwork = [
    {
      src: new URL("../icons/icon-180.png", import.meta.url).href,
      sizes: "180x180",
      type: "image/png",
    },
  ];
  let artworkUpdatedForSeek = false;

  function captureArtwork() {
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || !video.videoWidth) {
      return null;
    }
    try {
      const width = Math.min(video.videoWidth, MAX_ARTWORK_WIDTH);
      const height = Math.round((width * video.videoHeight) / video.videoWidth);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(video, 0, 0, width, height);
      return {
        src: canvas.toDataURL("image/jpeg", 0.8),
        sizes: `${width}x${height}`,
        type: "image/jpeg",
      };
    } catch {
      return null;
    }
  }

  function updateMetadata(useFrame = false) {
    if (!state.currentVideo) return;
    const frame = useFrame ? captureArtwork() : null;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: state.currentVideo.name,
      album: state.currentVideo.playlist?.folder?.name ?? "",
      artwork: frame ? [frame] : fallbackArtwork,
    });
  }

  function updatePositionState() {
    if (!("setPositionState" in navigator.mediaSession)) return;
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.playbackRate <= 0) {
      return;
    }
    try {
      navigator.mediaSession.setPositionState({
        duration: video.duration,
        playbackRate: video.playbackRate,
        position: clamp(0, video.currentTime, video.duration),
      });
    } catch {
      // Ignore transient invalid states while metadata is changing
    }
  }

  video.addEventListener("loadstart", () => {
    artworkUpdatedForSeek = false;
    updateMetadata(false);
  });
  video.addEventListener("loadeddata", () => updateMetadata(true));
  video.addEventListener("seeked", () => {
    updatePositionState();
    // Refresh artwork once after the initial resume seek instead of on every scrub
    if (!artworkUpdatedForSeek) {
      artworkUpdatedForSeek = true;
      updateMetadata(true);
    }
  });
  video.addEventListener("loadedmetadata", updatePositionState);
  video.addEventListener("durationchange", updatePositionState);
  video.addEventListener("ratechange", updatePositionState);
  video.addEventListener("play", () => {
    navigator.mediaSession.playbackState = "playing";
    updatePositionState();
  });
  video.addEventListener("pause", () => {
    navigator.mediaSession.playbackState = "paused";
    updatePositionState();
  });
  video.addEventListener("ended", () => {
    navigator.mediaSession.playbackState = "paused";
    updatePositionState();
  });
  video.addEventListener("emptied", () => {
    navigator.mediaSession.playbackState = "none";
    try {
      navigator.mediaSession.setPositionState();
    } catch {
      // Some browsers throw when clearing position state without metadata
    }
  });

  // In a playlist, track buttons switch videos; otherwise, like slide ones, they skip
  const mediaActions = {
    play: () => video.play(),
    pause: () => video.pause(),
    seekto: (details) => {
      if (details.seekTime === undefined || !Number.isFinite(video.duration)) return;
      const target = clamp(0, details.seekTime, video.duration);
      if (details.fastSeek && "fastSeek" in video) {
        video.fastSeek(target);
      } else {
        video.currentTime = target;
      }
      updatePositionState();
    },
    seekbackward: (details) => {
      if (details?.seekOffset) {
        video.currentTime = Math.max(video.currentTime - details.seekOffset, 0);
        updatePositionState();
      } else {
        replay();
      }
    },
    seekforward: (details) => {
      if (details?.seekOffset) {
        video.currentTime = Math.min(video.currentTime + details.seekOffset, video.duration);
        updatePositionState();
      } else {
        forward();
      }
    },
    previousslide: replay,
    nextslide: forward,
    previoustrack: () => (state.currentVideo?.playlist ? playEpisode(-1) : replay()),
    nexttrack: () => (state.currentVideo?.playlist ? playEpisode(1) : forward()),
  };
  for (const [action, handler] of Object.entries(mediaActions)) {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      // Some browsers throw on actions they don't know about
    }
  }
}
