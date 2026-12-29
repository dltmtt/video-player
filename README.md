# Player for local videos

This video player is a PWA that allows you to watch local videos in your browser. It supports the following features:

- Light/dark theme (following system preferences)
- Subtitles & captions support (`.vtt`, `.srt` files via file picker or drag-and-drop), remembered for each video. In a folder or playlist, `Episode 1.srt` or `Episode 1.en.srt` is loaded automatically (with the browser's language preferred)
- Continue watching from where you left off[^1]
- Continue watching list on the start screen, to resume an unfinished video in one click (Chromium browsers only)
- Open a folder to watch its videos in order, like episodes: the next one starts after a short countdown, subtitles named like the videos are loaded automatically, and reopening the folder resumes where you left off (Chromium browsers only)
- Drop or choose several videos at once to play them in the same way, one after the other, each with the subtitles named like it
- Frame preview and time when hovering over the seek bar
- Volume (with audio boost up to 300%) and playback speed (0.1x to 16x) popover with presets and custom stepper, with the volume remembered
- Picture-in-Picture and zoom to fill the screen
- [Keyboard shortcuts](#keyboard-shortcuts)
- Global Media Controls & OS Now Playing integration (artwork, scrubbing, and video name in the window title)
- Keeps the screen awake while playing
- On-screen HUD status pills for speed, volume, zoom, subtitles, and frame stepping
- Controls and pointer hide automatically in fullscreen; pin the controls to keep them on screen
- Click the video to play/pause and double-click it for fullscreen (on touch screens, tap or double-tap its center)
- Hold <kbd>Space</kbd> or press and hold the video for temporary 2× speed
- Double-tap the left or right side of the video to skip 10 seconds on touch screens
- Swipe left or right on the video to scrub the timeline with live preview on touch screens
- Simplified controls and an auto-hiding top bar on phones
- Works offline
- Register as a handler for video files

[^1]: Everything is saved in your browser only, and is lost if you clear its data. When a video ends, it starts over next time and leaves the continue watching list. Everything saved about a video is deleted when it hasn't been opened for 30 days.

## Screenshots

![Selection screen (light)](/images/screenshots/selection_screen_light.png)
![Selection screen (dark)](/images/screenshots/selection_screen_dark.png)
![Video screen (light)](/images/screenshots/video_screen_light.png)
![Video screen (dark)](/images/screenshots/video_screen_dark.png)

## Usage

To open a video, drag and drop it onto the app or click on the `Choose file` button. To watch a folder of videos in order, drop the folder or click on `Choose folder`; Several videos dropped or chosen together play the same way, sorted by name. The previous/next buttons, <kbd>Shift</kbd>+<kbd>P</kbd>/<kbd>N</kbd> and the media keys switch between the videos. Subtitle files (`.vtt` or `.srt`) can also be dropped directly onto the player or loaded via the subtitles button (right-click it to load a different file).
If another video is opened, its state will be saved and the dragged video will replace the current one.

Alternatively, install the PWA, right click on the video you want to open, select `Open With` and choose this app.
You can also register this app as the default handler for video files by right clicking on a video file, selecting `Get Info`, scrolling down to `Open with`, selecting this app and clicking on `Change All...`.

> Note: In order for Picture-in-Picture (PiP) to work, Chrome must be opened (launching only this PWA won't work). I guess it's a bug in Chrome..

### Keyboard shortcuts

The following keyboard shortcuts are supported:

|                          Key                           | Action                |
| :----------------------------------------------------: | --------------------- |
|            <kbd>Space</kbd><br><kbd>K</kbd>            | Toggle play/pause     |
|                 Hold <kbd>Space</kbd>                  | Temporary 2× speed    |
|                      <kbd>S</kbd>                      | Slow down by 0.1x     |
|                      <kbd>D</kbd>                      | Speed up by 0.1x      |
|           <kbd>Z</kbd><br><kbd>&larr;</kbd>            | Rewind 10 seconds     |
|           <kbd>X</kbd><br><kbd>&rarr;</kbd>            | Forward 10 seconds    |
|                    <kbd>0</kbd>–<kbd>9</kbd>           | Jump to 0%–90%        |
|             <kbd>,</kbd><br><kbd>.</kbd>             | Previous/next frame (pauses the video) |
|         <kbd>&uarr;</kbd><br><kbd>&darr;</kbd>         | Volume up/down (up to 300%) |
|                      <kbd>M</kbd>                      | Toggle mute           |
|                      <kbd>R</kbd>                      | Reset default speed   |
|                      <kbd>T</kbd>                      | Toggle time/remaining |
|                      <kbd>A</kbd>                      | Set speed to 1.8x     |
|                      <kbd>V</kbd>                      | Toggle/load subtitles |
|           <kbd>G</kbd><br><kbd>H</kbd>                 | Subtitle delay −/+0.25s |
|                      <kbd>C</kbd>                      | Toggle video zoom     |
|                      <kbd>P</kbd>                      | Toggle PiP            |
|            <kbd>F</kbd><br><kbd>Enter</kbd>            | Toggle fullscreen     |
|                <kbd>Shift</kbd>+<kbd>N</kbd>                | Next video            |
|                <kbd>Shift</kbd>+<kbd>P</kbd>                | Previous video        |
|                      <kbd>?</kbd>                      | Show/hide the list of shortcuts |

