// Entry point: each module wires up its own part of the page when imported
import "./continue-watching.js";
import "./controls.js";
import "./files.js";
import "./playlists.js";
import "./gestures.js";
import "./keyboard.js";
import "./media-session.js";
import "./playback.js";
import "./progress.js";
import "./seek-preview.js";
import "./subtitles.js";
import "./theme.js";
import "./timeline.js";
import "./volume.js";
import "./whats-new.js";

// SERVICE WORKER
navigator.serviceWorker.register("service-worker.js");

// The start screen has no icons: load their font now so it gets cached for offline use
document.fonts.load('1em "Material Symbols Rounded"');
