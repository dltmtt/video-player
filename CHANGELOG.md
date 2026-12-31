# Changelog

All notable changes to Tempo are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Starting with version **2.0.0**, this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Picture-in-Picture overlay artwork with an ambient blurred video-frame backdrop, live play/pause illustration, video title, and a **Return to tab** button.
- Up/down stepper arrows beside the playback speed indicator for `±0.1×` adjustments.
- `2.5×` speed preset in the playback speed popover, placing `1×` in a symmetric 2×4 grid.
- Chrome Web Store and Microsoft Edge Add-ons marketing kit (`images/store/`), including screenshots, promotional tiles, store icons, and a demo video.

### Changed
- Simplified the playback speed popover to presets only (removing the redundant `−`/`+` custom input row now handled by the inline speed arrows).
- Replaced the persistent top HUD pill during hold-`Space` `2×` speed with a brief pill on the seek bar thumb that follows playback and dismisses automatically or on early release.
- Updated `README.md`, PWA manifest screenshots (`app.webmanifest`), narrow mobile screenshots, and the Open Graph preview image (`images/og-image.png`) to use the new marketing visuals instead of the blue test frames.

### Fixed
- Prevented the keyboard shortcuts dialog (`?`) and What’s New dialog from collapsing into a single column or losing spacing during their close transition.
- Aligned the seek bar’s filled track with the center of the circular thumb (and hid it at `0%`) so the rectangular track end no longer peeks past or detaches from the dot.

## [2.0.0] — 2026-12-29

### Added
- Rebranded to **Tempo — Video Player**, designed for lectures, courses, and everyday videos.
- Clean start screen with an **Auto / Light / Dark** theme switcher (no flicker) and richer Continue Watching cards (time remaining badge, folder label, hover remove button).
- Unified top overlay bar showing Back to start, video title (with playlist badge when in a folder or playlist), and Shortcuts (`?` icon) on all viewports, hiding automatically during playback.
- Single-row bottom controls at narrow desktop widths, expanding secondary actions inline inside the bar on hover or click of the chevron toggle (`‹` / `›`) while keeping primary controls visible.
- Playlist popover when clicking the title in a folder or multi-file playlist, showing episode thumbnails, progress bars, metadata, and one-click jumping.
- Multi-track subtitle switcher popover (choose any matched folder track, turn subtitles off, or load an external file) and subtitle timing sync delay (`G` / `H` for `−0.25s` / `+0.25s`), persisted per video.
- Accumulating side skip ripple animations and seek-bar thumb morphing into an accumulating skip-seconds pill (`−10s` / `−20s` / `+30s`).
- `0`–`9` keyboard shortcuts to jump to 0%–90% of the video.
- Non-blocking **What’s new** update banner and dialog on extension/PWA updates.
- Automated tag-based release workflow (`.github/workflows/release.yml`) for GitHub Releases, Chrome Web Store API v2, and Microsoft Edge Add-ons Publish API v1.1.

### Changed
- Paired `system-ui` for UI text and subtitles with `JetBrains Mono` for timecodes, speed, volume percentages, and shortcut badges.
- Unified surface, border, radius, and overlay tokens across the app.
- Removed the persistent background highlight on the playback speed button when speed differs from `1×`, and kept the volume button icon neutral when audio boost is active.
- Calmer, longer-lasting center feedback icon and dim/blur in-player drag-and-drop overlay.
- Moved the keyboard shortcuts dialog outside the player container so it can be opened directly from the welcome screen.

## [1.7.0] — 2026-12-29

### Added
- Rich top-center HUD status pills for playback speed, volume, zoom, subtitles, and frame stepping (supporting both transient and persistent states).
- Audio boost up to 300% using the Web Audio API with soft limiting and a piecewise vertical slider (`100%` midpoint indicator and amber boost coloring).
- Playback speed popover with one-tap presets (`0.5×` to `2×`) and custom `−`/`+` stepper controls.
- Hold `Space` or press and hold on the video for temporary `2×` speed (restoring the previous speed and play/pause state on release without overwriting saved progress).
- Horizontal swipe-to-scrub gesture on touch screens with live timeline/frame preview and time delta HUD pill.
- Auto-hiding mobile top bar and Touch gestures section in the shortcuts dialog.

### Changed
- Switched the playback speed control to a borderless flat pill button.
- Modernized dark mode (`light-dark()`), dialog open/exit transitions, accessibility attributes, and `Intl.DurationFormat` formatting.

## [1.6.0] — 2026-12-28

### Added
- Global Media Controls and OS Now Playing integration (artwork, scrubbing, and video name in the window title).
- Screen Wake Lock support to keep the display awake while playing.
- Open Graph sharing metadata and preview image.
- Updated PWA manifest, theme colors, and light/dark screenshots for wide and narrow viewports.
- Polished narrow and mobile control layouts.

## [1.5.0] — 2026-12-19

### Added
- Folders and multi-file playlists with numeric sorting, previous/next controls, dotfile filtering, and an Up Next countdown.
- Auto-matching subtitles by video name and preferred browser languages (`.srt` / `.vtt`, including SDH/forced ranking).
- IndexedDB storage for all per-video state (progress, subtitles, thumbnails, folder handles) and the **Continue watching** list on the start screen.
- Keyboard shortcuts dialog (`?`).
- Frame-by-frame stepping (`,` and `.`).
- Picture-in-Picture button.
- Support for `.mov`, `.m4v`, and `.mkv` in PWA file handlers.
- Split codebase into native ES modules and improved service worker cache versioning.
- Seek bar frame preview, volume/mute controls, double-tap to skip with animated action icons, auto-hiding controls in fullscreen with pin toggle, and simplified phone controls.

## [Earlier Milestones] — 2024-08 to 2026-08

- **2026-08-08:** Added `.srt` / `.vtt` subtitle support and extension-environment guards.
- **2025-04 to 2025-07:** Switched video hashing to fast first/last chunk + fixed 8-byte file size signatures; streamlined SVG icons; wired media track/slide keys.
- **2024-11 to 2024-12:** Added Chrome extension manifest and support; namespaced storage keys.
- **2024-10:** Added estimated finish time indicator, keyboard accessibility improvements, offline caching fixes, and Biome formatting.
- **2024-08-23:** Initial commit.

[Unreleased]: https://github.com/dltmtt/tempo-video-player/compare/v2.0.0...HEAD
[2.0.0]: https://github.com/dltmtt/tempo-video-player/releases/tag/v2.0.0
