import { preferences } from "./config.js";
import { actionFeedback, hudFeedback, hudIcon, hudLabel, skipFeedback, skipSeconds } from "./dom.js";

let actionFeedbackAnimation;
let skipTimeout;
let skipAnimation;
let skipDirection = 0;
let skipAccumulated = 0;
let hudTimeout;
let hudAnimation;
let hudPersistent = false;

// Flash a crisp YouTube-style icon over the center of the video
export function showFeedback(icon, horizontalPosition = 1 / 2) {
  actionFeedback.textContent = icon;
  actionFeedback.style.left = `${horizontalPosition * 100}%`;
  actionFeedback.hidden = false;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  actionFeedbackAnimation?.cancel();
  actionFeedbackAnimation = actionFeedback.animate(
    [
      { opacity: 0, scale: reduceMotion ? 1 : 0.72, offset: 0 },
      { opacity: 0.92, scale: 1, offset: 0.22 },
      { opacity: 0.88, scale: reduceMotion ? 1 : 1.04, offset: 0.6 },
      { opacity: 0, scale: reduceMotion ? 1 : 1.18, offset: 1 },
    ],
    { duration: 440, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
  );
  actionFeedbackAnimation.onfinish = () => {
    actionFeedback.hidden = true;
  };
}

// Show an accumulating side skip ripple (e.g. -10s → -20s → -30s)
export function showSkipFeedback(deltaSeconds) {
  const direction = deltaSeconds < 0 ? -1 : 1;
  const nowVisible = !skipFeedback.hidden;

  if (nowVisible && skipDirection === direction) {
    skipAccumulated += deltaSeconds;
  } else {
    skipDirection = direction;
    skipAccumulated = deltaSeconds;
  }

  skipFeedback.dataset.side = direction < 0 ? "left" : "right";
  const sign = skipAccumulated < 0 ? "−" : "+";
  skipSeconds.textContent = `${sign}${Math.abs(skipAccumulated)}s`;

  const chevron = direction < 0 ? "chevron_left" : "chevron_right";
  for (const el of skipFeedback.querySelectorAll(".skip-chevrons span")) {
    el.textContent = chevron;
  }

  skipFeedback.hidden = false;
  // Restart chevron wave animation on repeated skips
  skipFeedback.classList.remove("skip-pulse");
  void skipFeedback.offsetWidth;
  skipFeedback.classList.add("skip-pulse");

  clearTimeout(skipTimeout);
  skipAnimation?.cancel();
  skipFeedback.style.opacity = "1";

  skipTimeout = setTimeout(() => {
    skipTimeout = undefined;
    skipAnimation = skipFeedback.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 220, easing: "ease-out" },
    );
    skipAnimation.onfinish = () => {
      skipAnimation = undefined;
      skipFeedback.hidden = true;
      skipFeedback.style.opacity = "";
      skipDirection = 0;
      skipAccumulated = 0;
    };
  }, 520);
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
