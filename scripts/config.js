export const APP_VERSION = "2.0.0";

export const RELEASE_NOTES = [
  {
    version: "2.0.0",
    date: "2026-12-29",
    highlights: [
      "Rebranded to Tempo with a redesigned welcome screen, dropzone card, and theme toggle.",
      "Paired system-ui with JetBrains Mono for timecodes, speed, and shortcuts.",
      "Unified top hover overlay bar with video title, open button, and shortcuts — keeping controls on a single row at narrow widths with a More menu.",
      "Added a playlist/episode popover (click the title in a folder or playlist) with per-episode progress bars.",
      "Added a multi-track subtitle switcher and subtitle sync delay (G/H for ±0.25s).",
      "Upgraded center play/pause and accumulating side skip animations, plus 0–9 jump-to-percent shortcuts.",
      "Added a quieter speed button without persistent background highlight at non-1× speeds.",
    ],
  },
];

export const preferences = {
  speed: 1.8,
  holdSpeed: 2,
  holdSpeedDelay: 300,
  timeSkip: 10,
  volumeStep: 0.05,
  maxVolume: 3,
  volumeFeedbackDuration: 1000,
  progressSaveInterval: 5000,
  doubleTapDelay: 300,
  actionFeedbackDuration: 500,
  hudFeedbackDuration: 1200,
  controlsHideDelay: 3000,
  // Seconds before the next video of a folder starts (0 to start it right away)
  nextVideoCountdown: 10,
  // Saved progress, subtitles and continue watching entries are deleted after
  // this long without opening the video
  maxAge: 30 * 24 * 60 * 60 * 1000,
};
