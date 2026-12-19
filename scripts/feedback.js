import { preferences } from "./config.js";
import { actionFeedback } from "./dom.js";

let actionFeedbackAnimation;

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
