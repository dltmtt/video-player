import {
  durationOrFinishAt,
  progressBar,
  timeIndicator,
  timeIndicatorToggle,
  video,
} from "./dom.js";
import { clamp, millisecondsToTimeOfDay, secondsToTime } from "./utils.js";

// PROGRESS BAR AND TIME

video.addEventListener("timeupdate", () => {
  if (video.readyState < HTMLMediaElement.HAVE_METADATA) {
    return;
  }

  updateTimeline();
});

// Seek to the point clicked on the progress bar
progressBar.addEventListener("input", () => {
  video.currentTime = (progressBar.valueAsNumber * video.duration) / 100;

  // Needed to show the time in real-time when the progress bar is dragged
  updateProgressBarVisually();
  updateTimeIndicator();
});

// progressBar also has tabindex="-1"
progressBar.onfocus = () => {
  progressBar.blur();
};

timeIndicatorToggle.addEventListener("click", toggleTimeIndicator);

export function updateTimeline() {
  updateProgressBarValue();
  updateProgressBarVisually();
  updateTimeIndicator();
}

export function previewTimelineAt(seconds) {
  if (!Number.isFinite(video.duration) || video.duration <= 0) return;
  const ratio = Math.min(Math.max(seconds / video.duration, 0), 1);
  progressBar.valueAsNumber = ratio * 100;
  updateProgressBarVisually();
  if (timeIndicatorToggle.dataset.state === "default") {
    timeIndicator.textContent = secondsToTime(seconds);
    durationOrFinishAt.textContent = secondsToTime(video.duration);
  } else {
    const timeLeft = video.duration - seconds;
    timeIndicator.textContent = `${secondsToTime(timeLeft)} left`;
    durationOrFinishAt.textContent = `Finish at ${millisecondsToTimeOfDay(Date.now() + (timeLeft * 1000) / video.playbackRate)}`;
  }
}

function updateProgressBarValue() {
  progressBar.valueAsNumber = (video.currentTime * 100) / video.duration;
}

function updateProgressBarVisually() {
  const ratio = Number.isFinite(progressBar.valueAsNumber)
    ? clamp(0, progressBar.valueAsNumber / 100, 1)
    : 0;
  progressBar.style.setProperty("--progress", String(ratio));
  progressBar.toggleAttribute("data-empty", ratio === 0);
}

export function updateTimeIndicator() {
  if (timeIndicatorToggle.dataset.state === "default") {
    timeIndicator.textContent = secondsToTime(video.currentTime);
    durationOrFinishAt.textContent = secondsToTime(video.duration);
  } else {
    const timeLeft = video.duration - video.currentTime;
    timeIndicator.textContent = `${secondsToTime(timeLeft)} left`;

    durationOrFinishAt.textContent = `Finish at ${millisecondsToTimeOfDay(Date.now() + (timeLeft * 1000) / video.playbackRate)}`;
  }
}

export function toggleTimeIndicator() {
  if (timeIndicatorToggle.dataset.state === "default") {
    timeIndicatorToggle.dataset.state = "alternate";
  } else {
    timeIndicatorToggle.dataset.state = "default";
  }
  updateTimeIndicator();
}
