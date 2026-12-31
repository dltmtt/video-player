export const APP_VERSION = "2.0.0";

export const RELEASE_NOTES = [
  {
    version: "2.0.0",
    date: "2026-12-29",
    highlights: [
      "Rebranded to Tempo with a clean start screen, Auto/Light/Dark theme switcher, and richer Continue watching cards.",
      "Paired system-ui with JetBrains Mono for timecodes, speed, and shortcuts.",
      "Unified top hover overlay bar with Back to start, title/playlist trigger, and shortcuts — keeping controls on a single row at narrow widths with an inline expand toggle.",
      "Added a playlist popover with thumbnails, progress bars, and episode metadata.",
      "Added a multi-track subtitle switcher and subtitle sync delay (G/H for ±0.25s).",
      "Calmer center feedback icon, accumulating skip pill on the seek bar, side skip ripples, and 0–9 jump-to-percent shortcuts.",
      "Quieter speed button without persistent highlight at non-1× speeds, and a dim/blur in-player drop overlay.",
    ],
  },
];

export const preferences = {
  speed: 1.8,
  holdSpeed: 2,
  holdSpeedDelay: 300,
  holdSpeedFeedbackDuration: 1000,
  timeSkip: 10,
  maxVolume: 3,
  volumeFeedbackDuration: 1000,
  progressSaveInterval: 5000,
  doubleTapDelay: 300,
  hudFeedbackDuration: 1200,
  controlsHideDelay: 3000,
  // Seconds before the next video of a folder starts (0 to start it right away)
  nextVideoCountdown: 10,
  // Saved progress, subtitles and continue watching entries are deleted after
  // this long without opening the video
  maxAge: 30 * 24 * 60 * 60 * 1000,
};
