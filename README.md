# Tempo — Video Player

Tempo is a fast, private PWA and browser extension for watching lectures, courses, and everyday videos right in your browser. Everything stays on your device.

## Features

- **Auto / Light / Dark** theme switcher on the start screen
- Clean start screen with Continue watching cards (time remaining, folder label, thumbnails) and one-click resume (Chromium browsers)
- Open a folder or pick several videos at once to play them in order, with previous/next buttons, an Up Next countdown, and a **playlist popover** (click the title) with thumbnails and progress bars
- Subtitles & captions (`.vtt`, `.srt` via picker or drag-and-drop), remembered per video, auto-matched by name and browser language in playlists, with a **multi-track switcher** and **sync delay** (`G`/`H` for `−/+0.25s`)
- Frame preview when hovering the seek bar, plus swipe left/right on touch screens to scrub with live preview
- Volume control with **audio boost up to 300%** (remembered)
- **Playback speed popover** with one-tap presets and custom stepper (`0.1×` to `16×`), plus hold <kbd>Space</kbd> or press and hold the video for temporary `2×` speed
- Compact on-screen HUD status pills and accumulating side skip ripples (`−10s`/`+10s`)
- Frame-by-frame stepping (`,` and `.`), Picture-in-Picture, and zoom to fill
- Unified top overlay bar (Back to start, title/playlist, Shortcuts) and single-row controls with an inline expand toggle (`‹`/`›`) on narrow windows
- Global Media Controls & OS Now Playing integration (artwork, scrubbing, dynamic window title)
- Keeps the screen awake while playing
- Works offline and registers as a handler for video files

> Saved progress, subtitles, sync delays, and continue watching entries are stored locally in your browser only. When a video ends, it starts over next time and leaves the continue watching list. Entries not opened for 30 days are cleaned up automatically.

## Screenshots

![Tempo — Distraction-free video player](/images/store/screenshot-1-player.png)
![Tempo — Speed presets and 300% audio boost](/images/store/screenshot-2-speed-audio.png)
![Tempo — Folders as playlists and smart subtitles](/images/store/screenshot-3-playlists-subtitles.png)
![Tempo — Picture-in-Picture and keyboard shortcuts](/images/store/screenshot-4-pip-shortcuts.png)
![Tempo — Auto, Light & Dark themes and Continue Watching](/images/store/screenshot-5-start-themes.png)

## Versioning & Changelog

Starting with version **2.0.0**, this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html). See [CHANGELOG.md](CHANGELOG.md) for release notes and history.

## Usage

Drag and drop a video, folder, or subtitle file onto the start screen, or click `Choose file` / `Choose folder`. Several videos dropped or chosen together play in order, sorted numerically by name. Use the title bar (when in a playlist), previous/next buttons, <kbd>Shift</kbd>+<kbd>P</kbd>/<kbd>N</kbd>, or media keys to switch between videos.

Click the subtitles button to switch tracks, adjust sync delay, or load an external `.srt`/`.vtt` file (right-click it to jump straight to the file picker).

Alternatively, install the PWA, right-click a video file, select `Open With`, and choose **Tempo**.

## Keyboard shortcuts

|                          Key                           | Action                     |
| :----------------------------------------------------: | -------------------------- |
|            <kbd>Space</kbd><br><kbd>K</kbd>            | Toggle play/pause          |
|                 Hold <kbd>Space</kbd>                  | Temporary 2× speed         |
|                      <kbd>S</kbd>                      | Slow down by 0.1×          |
|                      <kbd>D</kbd>                      | Speed up by 0.1×           |
|           <kbd>Z</kbd><br><kbd>&larr;</kbd>            | Rewind 10 seconds          |
|           <kbd>X</kbd><br><kbd>&rarr;</kbd>            | Forward 10 seconds         |
|                    <kbd>0</kbd>–<kbd>9</kbd>           | Jump to 0%–90%             |
|             <kbd>,</kbd><br><kbd>.</kbd>             | Previous/next frame        |
|         <kbd>&uarr;</kbd><br><kbd>&darr;</kbd>         | Volume up/down (up to 300%) |
|                      <kbd>M</kbd>                      | Toggle mute                |
|                      <kbd>R</kbd>                      | Reset default speed        |
|                      <kbd>T</kbd>                      | Toggle time/remaining      |
|                      <kbd>A</kbd>                      | Set speed to 1.8×          |
|                      <kbd>V</kbd>                      | Toggle/load subtitles      |
|           <kbd>G</kbd><br><kbd>H</kbd>                 | Subtitle delay −/+0.25s    |
|                      <kbd>C</kbd>                      | Toggle video zoom          |
|                      <kbd>P</kbd>                      | Toggle PiP                 |
|            <kbd>F</kbd><br><kbd>Enter</kbd>            | Toggle fullscreen          |
|                <kbd>Shift</kbd>+<kbd>N</kbd>           | Next video                 |
|                <kbd>Shift</kbd>+<kbd>P</kbd>           | Previous video             |
|                      <kbd>?</kbd>                      | Show/hide shortcuts dialog |
