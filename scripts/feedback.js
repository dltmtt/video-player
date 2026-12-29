import { preferences } from "./config.js";
import { actionFeedback, hudFeedback, hudIcon, hudLabel } from "./dom.js";

let actionFeedbackAnimation;
let hudTimeout;
let hudAnimation;
let hudPersistent = false;

// Flash an icon over the video to confirm an action
export function showFeedback(icon, horizontalPosition = 1 / 2) {
  actionFeedback.textContent = icon;
  actionFeedback.style.left = `${horizontalPosition * 100}%`;
  actionFeedback.hidden = false;

  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  actionFeedbackAnimation?.cancel();
  actionFeedbackAnimation = actionFeedback.animate(
    [
      { opacity: 1, scale: reduceMotion ? 1 : 0.8 },
      { opacity: 0, scale: reduceMotion ? 1 : 1.5 },
    ],
    { duration: preferences.actionFeedbackDuration, easing: "ease-out" },
  );
  actionFeedbackAnimation.onfinish = () => {
    actionFeedback.hidden = true;
  };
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
