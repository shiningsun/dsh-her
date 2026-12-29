# Video Body: Electron Implementation Notes (P1)

---

## 1. Application Form

- **Independent desktop application**: "dsh-her Body". Packaged with electron-builder, approximately 100–150 MB.
- **Installation**: downloaded with one click from the wizard when the plugin is first enabled (downloaded from GitHub Releases and verified against sha256); manual download and installation are also supported.
- **Startup**: when the plugin starts, it launches the body if it is not running. **The body does not exit when dsh shuts down**; she goes to sleep and waits for dsh to return. Optional "Launch at Login" support.
- **Versions**: the body and brain verify their protocol version numbers. If the body is too old, the wizard offers a one-click update.

---

## 2. Three Window Modes

| Mode | macOS | Windows | Can you click her? |
|---|---|---|---|
| **Always on Top (Desktop Pet)** | Transparent, frameless window using `setAlwaysOnTop(true, 'floating')`, visible in all desktop spaces | Transparent, frameless, always-on-top window | ✅ |
| **Lives in the Wallpaper** | **Electron's built-in `type: 'desktop'` window**: sits at the desktop level below the icons, with no native plugin required | **WorkerW approach**: attach the window below the window layer behind the desktop icons. Uses `koffi` to call user32 directly, so no native module needs to be compiled. Must accommodate the window-structure changes in Windows 11 24H2; Lively Wallpaper already supports 24H2 and can be used as a reference (it is GPL-licensed, so only its approach is consulted, not its code) | ❌ (the wallpaper layer cannot receive mouse input) |
| **Regular Window** | Regular window | Regular window | ✅ (used for debugging and as a fallback) |

**The wallpaper layer is visible but not clickable on both operating systems**, so interaction is designed as follows:
- Global shortcut (default `⌃⌥Space` / `Ctrl+Alt+Space`, configurable; `Alt+Space` opens the system window menu on Windows and cannot be used): press once to say one message. Electron global shortcuts do not detect key release, so they cannot support "hold to talk".
- Menu bar / tray icon: call her, mute her, and switch modes.
- Typing: the wallpaper window cannot receive keyboard input, so "Type to Her" in the menu opens a separate small input field. She remains in the wallpaper with the same placement (changed 2026-11-01; previously, this switched to always-on-top mode and did not switch back).

On Windows, the wallpaper window is shown only after confirming that it has been attached behind the desktop icons. If attachment fails, the wallpaper window stays hidden, while voice and any desktop pets that are already enabled keep working. "Retry" in "Overview" searches for the desktop layer again.

---

## 3. Click-Through (Always-on-Top Mode)

- The window ignores the mouse by default: `setIgnoreMouseEvents(true, { forward: true })`, allowing clicks to pass through while still receiving mouse-move events.
- As the mouse moves, use the click mask precomputed during import to determine whether the pointer is over her:
  - Over her: disable click-through so she can be clicked and dragged.
  - Away from her: re-enable click-through.
- **No screen-recording permission is required**. her-mac previously depended on that permission, but it is no longer needed.

---

## 4. Playback

- Two `<video>` elements play alternately. Use `requestVideoFrameCallback` to align hard cuts to frame boundaries, and CSS opacity transitions for crossfades.
- Desktop-pet packs are converted during import to "vertically stacked H.264" (color on top, mask on the bottom). After hardware decoding, WebGL composites the result; no chroma keying is performed at runtime. M0 measurements showed approximately 40% lower CPU usage than VP9 transparent video.
- Audio: Web Audio plays each sentence and calculates its volume for avatars that need lip sync.
- Subtitles: displayed near the top of her head in desktop-pet mode; displayed within the wallpaper layer in wallpaper mode, at the position reserved in the asset (for example, vertically centered on the left).

---

## 5. Power Savings

- **Lower the frame rate while idle**: the source video runs at 16–24 fps, and the UI layer is not redrawn when nothing changes.
- **Pause automatically**: pause when a full-screen app is detected, the screen is locked, the display sleeps, or another window completely covers the wallpaper.
- **On laptop battery power**: freeze on one frame after a long period without interaction, then resume when interaction occurs.
- **Target**: idle CPU usage below 3% on Apple Silicon. This number must be measured in P0.

---

## 6. Microphone

- The default is **press the shortcut once to say one message** (stops automatically when you finish); this can be switched to "Always Listening".
- While the microphone is on, indicators appear both in the tray icon and next to her.
- macOS: declare the microphone usage purpose in Info.plist; **the signature must remain stable**, or macOS will not remember previously granted microphone permission (a problem her-mac encountered).

---

## 7. Signing and Distribution

- **macOS**: sign with a Developer ID and notarize; otherwise, the operating system blocks the app when the user double-clicks it.
- **Windows**: unsigned in P1, so users will see SmartScreen's "Unknown Publisher" warning; explain this in advance in the wizard and add code signing later.

---

## 8. Multiple Displays and Characters

- Each character has one window, which can be placed on any display; positions are remembered separately for each display.
- When display scaling (DPI) changes, realign her standing position using `foot` (the position of her feet).
