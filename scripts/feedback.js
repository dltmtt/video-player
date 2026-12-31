import { preferences } from "./config.js";
import {
  actionFeedback,
  hudFeedback,
  hudIcon,
  hudLabel,
  progressBar,
  seekSkipBadge,
  skipFeedback,
  video,
} from "./dom.js";
import { clamp } from "./utils.js";

let actionFeedbackAnimation;
let skipTimeout;
let skipAnimation;
let skipBadgeAnimation;
let skipDirection = 0;
let skipAccumulated = 0;
let seekBadgeMode = null;
let hudTimeout;
let hudAnimation;
let hudPersistent = false;

// Flash a calm, readable icon over the center of the video
export function showFeedback(icon, horizontalPosition = 1 / 2) {
  actionFeedback.textContent = icon;
  actionFeedback.style.left = `${horizontalPosition * 100}%`;
  actionFeedback.hidden = false;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  actionFeedbackAnimation?.cancel();
  actionFeedbackAnimation = actionFeedback.animate(
    [
      { opacity: 0, scale: reduceMotion ? 1 : 0.92, offset: 0 },
      { opacity: 1, scale: 1, offset: 0.14 },
      { opacity: 1, scale: 1, offset: 0.68 },
      { opacity: 0, scale: 1, offset: 1 },
    ],
    { duration: 750, easing: "ease-out" },
  );
  actionFeedbackAnimation.onfinish = () => {
    actionFeedback.hidden = true;
  };
}

export function hideSkipFeedback() {
  clearTimeout(skipTimeout);
  skipTimeout = undefined;
  skipAnimation?.cancel();
  skipBadgeAnimation?.cancel();
  skipAnimation = undefined;
  skipBadgeAnimation = undefined;
  skipFeedback.hidden = true;
  seekSkipBadge.hidden = true;
  skipFeedback.style.opacity = "";
  seekSkipBadge.style.opacity = "";
  delete progressBar.dataset.skipping;
  skipDirection = 0;
  skipAccumulated = 0;
  seekBadgeMode = null;
}

function positionSeekBadge() {
  const rect = progressBar.getBoundingClientRect();
  if (rect.width <= 0) return;
  const thumbSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
  const ratio =
    Number.isFinite(video.duration) && video.duration > 0
      ? clamp(0, video.currentTime / video.duration, 1)
      : 0;
  const thumbX = thumbSize / 2 + ratio * Math.max(0, rect.width - thumbSize);
  const half = seekSkipBadge.offsetWidth / 2;
  seekSkipBadge.style.left = `${clamp(half + 2, thumbX, Math.max(half + 2, rect.width - half - 2))}px`;
}

function dismissSeekBadge() {
  clearTimeout(skipTimeout);
  skipTimeout = undefined;
  skipAnimation?.cancel();
  skipBadgeAnimation?.cancel();
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Reveal the native circular thumb underneath BEFORE shrinking the pill away
  delete progressBar.dataset.skipping;
  if (!skipFeedback.hidden) {
    skipAnimation = skipFeedback.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 180, easing: "ease-out" },
    );
  }
  skipBadgeAnimation = seekSkipBadge.animate(
    reduceMotion
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { opacity: 1, scale: "1 1", offset: 0 },
          { opacity: 1, scale: "0.38 0.73", offset: 0.7 },
          { opacity: 0, scale: "0.35 0.73", offset: 1 },
        ],
    { duration: 180, easing: "ease-in-out" },
  );
  skipBadgeAnimation.onfinish = hideSkipFeedback;
}

for (const event of ["timeupdate", "seeked"]) {
  video.addEventListener(event, () => {
    if (seekBadgeMode === "speed" && !seekSkipBadge.hidden) {
      positionSeekBadge();
    }
  });
}

// Morph the seek bar thumb into an accumulating skip-seconds pill + subtle side chevrons
export function showSkipFeedback(deltaSeconds) {
  const direction = deltaSeconds < 0 ? -1 : 1;
  const wasHidden = seekSkipBadge.hidden;
  const nowVisible = !wasHidden || !skipFeedback.hidden;

  if (seekBadgeMode === "skip" && nowVisible && skipDirection === direction) {
    skipAccumulated += deltaSeconds;
  } else {
    skipDirection = direction;
    skipAccumulated = deltaSeconds;
  }
  seekBadgeMode = "skip";

  skipFeedback.dataset.side = direction < 0 ? "left" : "right";
  const chevron = direction < 0 ? "chevron_left" : "chevron_right";
  for (const el of skipFeedback.querySelectorAll(".skip-chevrons span")) {
    el.textContent = chevron;
  }

  skipFeedback.hidden = false;
  // Restart chevron wave animation on repeated skips
  skipFeedback.classList.remove("skip-pulse");
  void skipFeedback.offsetWidth;
  skipFeedback.classList.add("skip-pulse");

  // Hide the native circular thumb and show the accumulating pill centered on the track
  progressBar.dataset.skipping = "true";
  seekSkipBadge.textContent =
    direction < 0 ? `−${Math.abs(skipAccumulated)}s` : `+${Math.abs(skipAccumulated)}s`;
  seekSkipBadge.hidden = false;

  positionSeekBadge();

  clearTimeout(skipTimeout);
  skipAnimation?.cancel();
  skipBadgeAnimation?.cancel();
  skipFeedback.style.opacity = "1";
  seekSkipBadge.style.opacity = "1";

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (wasHidden && !reduceMotion) {
    skipBadgeAnimation = seekSkipBadge.animate(
      [
        { opacity: 1, scale: "0.45 0.73" },
        { opacity: 1, scale: "1 1" },
      ],
      { duration: 130, easing: "ease-out" },
    );
  }

  skipTimeout = setTimeout(dismissSeekBadge, 900);
}

// Briefly morph the seek bar thumb into a speed pill (e.g. "2×") on hold-to-speed-up
export function showHoldSpeedFeedback(label) {
  const wasHidden = seekSkipBadge.hidden;

  clearTimeout(skipTimeout);
  skipTimeout = undefined;
  skipAnimation?.cancel();
  skipBadgeAnimation?.cancel();
  skipAnimation = undefined;
  skipBadgeAnimation = undefined;
  skipFeedback.hidden = true;
  skipFeedback.style.opacity = "";
  skipDirection = 0;
  skipAccumulated = 0;

  seekBadgeMode = "speed";
  progressBar.dataset.skipping = "true";
  seekSkipBadge.textContent = label;
  seekSkipBadge.style.opacity = "1";
  seekSkipBadge.hidden = false;

  positionSeekBadge();

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (wasHidden && !reduceMotion) {
    skipBadgeAnimation = seekSkipBadge.animate(
      [
        { opacity: 1, scale: "0.45 0.73" },
        { opacity: 1, scale: "1 1" },
      ],
      { duration: 130, easing: "ease-out" },
    );
  }

  skipTimeout = setTimeout(dismissSeekBadge, preferences.holdSpeedFeedbackDuration);
}

export function hideHoldSpeedFeedback() {
  if (seekBadgeMode !== "speed" || seekSkipBadge.hidden) return;
  dismissSeekBadge();
}

// Show a compact top-center status pill (transient or persistent)
export function showHud(
  text,
  { icon = "", persistent = false, duration = preferences.hudFeedbackDuration } = {},
) {
  // Don't let transient feedback clobber an active persistent state
  if (!persistent && hudPersistent) return;

  clearTimeout(hudTimeout);
  hudTimeout = undefined;
  hudAnimation?.cancel();
  hudAnimation = undefined;

  hudLabel.textContent = text;
  if (icon) {
    hudIcon.textContent = icon;
    hudIcon.hidden = false;
  } else {
    hudIcon.hidden = true;
  }

  hudPersistent = persistent;
  if (persistent) {
    hudFeedback.dataset.persistent = "true";
  } else {
    delete hudFeedback.dataset.persistent;
  }

  const wasHidden = hudFeedback.hidden;
  hudFeedback.hidden = false;

  if (wasHidden) {
    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    hudAnimation = hudFeedback.animate(
      [
        { opacity: 0, scale: reduceMotion ? 1 : 0.94 },
        { opacity: 1, scale: 1 },
      ],
      { duration: 150, easing: "ease-out" },
    );
    hudAnimation.onfinish = () => {
      hudAnimation = undefined;
    };
  }

  if (!persistent) {
    hudTimeout = setTimeout(() => {
      hudTimeout = undefined;
      fadeOutHud();
    }, duration);
  }
}

export function hideHud() {
  hudPersistent = false;
  delete hudFeedback.dataset.persistent;
  clearTimeout(hudTimeout);
  hudTimeout = undefined;
  if (!hudFeedback.hidden) {
    fadeOutHud();
  }
}

function fadeOutHud() {
  hudAnimation?.cancel();
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  hudAnimation = hudFeedback.animate(
    [
      { opacity: 1, scale: 1 },
      { opacity: 0, scale: reduceMotion ? 1 : 0.96 },
    ],
    { duration: 180, easing: "ease-in" },
  );
  hudAnimation.onfinish = () => {
    hudAnimation = undefined;
    hudFeedback.hidden = true;
  };
}
