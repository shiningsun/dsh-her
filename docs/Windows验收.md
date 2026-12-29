# Windows Acceptance Testing

Almost all competing products' users are on Windows, yet Windows is where we have done the least validation. Automated checks (CI) can prove only that the application builds, starts, and passes unit tests. The following checks must be performed on a physical machine.

Use a Win11 machine without a development environment if possible: no Node, Git, or ffmpeg installed. Record whether each item passes or fails, and take a screenshot of every failure.

## 1. Installation

- [ ] Search for `dsh-her` on the dsh desktop app's Plugins page and install it, then quit dsh completely and reopen it.
- [ ] Open "Her" in the sidebar. The wizard opens automatically, and all checks in the first step are green (except the model check; you must configure the model yourself).
- [ ] Click "Download and Install Body" and verify that the progress bar advances. Disable the proxy and try again; it should switch to a mirror or display an intelligible message.
- [ ] The body starts automatically after installation, and she (or a circular placeholder) appears at the lower right, with an icon in the system tray.
- [ ] If Windows displays an "Unknown publisher" prompt, record its exact wording and what you clicked.

## 2. Speech

- [ ] Double-click her to open the input box, type and send a message, and verify that she answers aloud and text appears in the speech bubble.
- [ ] Press Ctrl+Alt+Space and say something; she hears it and answers. The first use downloads the recognition model (approximately 170 MB).
- [ ] Start speaking while she is talking; she stops immediately.
- [ ] When using speakers (without headphones), she does not mistake her own voice for your speech.

## 3. Appearance

- [ ] Upload a reference image and a clip in Appearance Workshop, import them successfully, and verify that she adopts the new appearance.
- [ ] Use the right-click menu to switch between Always on Top, Live in Wallpaper, and Normal Window.
- [ ] Turn on only "In Wallpaper" in "Overview", then turn it off and on again repeatedly. The scene fills the primary screen, the desktop icons stay in front, the current application keeps focus, and no separate window pops up.
- [ ] When "On Desktop" is also turned on, only the desktop pet floats in front. Toggling "In dsh" on its own does not affect the desktop wallpaper.
- [ ] When Windows cannot attach the wallpaper, "Overview" prompts you to retry, and the wallpaper never turns into a floating window. After recovery, click "Retry" to show the wallpaper; the existing desktop-pet settings are preserved.
- [ ] Desktop icons remain clickable while she lives in the wallpaper. **The system's original wallpaper must never be replaced.**
- [ ] While she lives in the wallpaper, type through the tray menu and verify that she does not jump back to Always on Top.
- [ ] On high-DPI displays (150% and 200% scaling) and dual-monitor setups, her position and size remain correct and dragging does not drift.

## 4. New Features in This Round

- [ ] Finish the wizard, remain silent, and move the mouse; she initiates a greeting after about one minute.
- [ ] Click her head or body; she immediately moves and plays a short sound. Click again after 8 seconds; she says a line consistent with her persona.
- [ ] Press and hold without moving for 1 second; she shakes. Dragging changes only her position and produces no speech.
- [ ] Double-clicking opens only the input box; she does not speak.
- [ ] Return from the lock screen after more than 30 minutes; she says something (unless she has already done so 3 times today, in which case the Settings page explains why).
- [ ] Select "Focus for a While" in the tray menu; the Settings page shows that focus mode is active. Clear it and verify that normal behavior resumes.
- [ ] Settings → Persona: paste a persona card, verify that it is split into a name and persona, try chatting, then save.
- [ ] Settings → Proactive Speech: adjust the frequency and quiet hours, then click "Make her say something now".

## 5. Extended Use

- [ ] Leave her running for one hour. Check CPU and memory usage in Task Manager and record the values.
- [ ] After sleep and wake, she is still present and can still speak.
- [ ] Note whether she interrupts full-screen games or video conferences (she cannot detect that another application is full-screen, so focus mode must be used).
- [ ] After the plugin is uninstalled, the body exits and the system wallpaper remains unchanged.
