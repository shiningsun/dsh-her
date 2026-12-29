# Windows Support (released in 0.3.0; downloads fixed in 0.3.1; download-manager support in 0.3.2)

> Previously, only part of the Windows code had been written, and it had never run: the plugin could be installed into the Windows version of dsh, but it did not install the body for Windows, so she could not appear. This round fills in the missing pieces, with GitHub's Windows machines automatically building the package and testing startup. Actual rendering, wallpaper integration, and microphone behavior still need to be tested on your Win11 machine.

## What Changed

| Area | Change |
|---|---|
| Body packaging (`body/scripts/package.mjs`) | Package on Windows: rename the Electron folder to `dsh-her` and `electron.exe` to `dsh-her.exe`; place the body code in `resources\app` and include koffi (Windows version) for the wallpaper layer; put `ffmpeg.exe` in `resources`; use rcedit to set the name to "Her" and add the icon; create `dsh-her-body-<版本>-win32-x64.zip` |
| Icon | A purple circle with a white heart, drawn in code (`body/shared/icon.ts`, `body/scripts/ico.mjs`); there are no image files in the repository. The Windows tray previously had an empty (invisible) icon and now uses this one; the exe uses it too |
| ffmpeg | Windows uses BtbN's **LGPL** static build 8.1, verified against the checksums in its release after download |
| Plugin downloading and installing the body (`src/dsh/body-install.ts`) | On Windows, extract the zip with the operating system's built-in `tar.exe` and start `dsh-her\dsh-her.exe`; if files from an old version are locked, leave them in place and delete them next time |
| Extraction | Always use `C:\Windows\System32\tar.exe`: on machines with Git installed, `tar` in PATH is GNU tar, which interprets `C:\…` as a remote address and fails (affecting the speech-recognition model, uv, and the body) |
| Body startup | Do not display a black console window (`windowsHide`) |
| `--smoke` | Added a check switch to the body: start normally, print one line once the window has loaded, then exit (exit code 1 on failure) |
| Automated checks (`.github/workflows/ci.yml`) | On every push: run the plugin's type checks and unit tests on Linux, Windows, and macOS; verify that Windows' built-in tar can extract `.tar.bz2` (the speech-recognition model uses this format); build and extract the body package on Windows and start it once with `--smoke`; retain the package as a build artifact |

**Local Ming** uses the audio.cpp version on x64 Windows (see [Ming Cross-Platform](Ming跨平台.md)): after installation, it automatically benchmarks the GPU (Vulkan) against the CPU and selects the faster option. Users with an NVIDIA GPU can also download and try the CUDA version. Windows on ARM is not currently supported. Cloning a voice uses ffmpeg to read recordings (the desktop version includes it).

## Networking: When GitHub Is Unreachable (0.3.1)

The first "Download and Install Body" attempt on Win11 reported `fetch failed`: the plugin's network connection to GitHub was dropping. There are two common causes: the computer relies on proxy software (such as Clash) to access GitHub, and the browser uses the system proxy while the Node fetch used by the plugin ignores it; or the direct connection to GitHub's download servers is reset. The changes are:

- **Use the system proxy**: in the DSH desktop app, downloads use Electron's networking stack, which follows the system proxy just like the browser. The command-line version of dsh still uses Node's fetch.
- **Automatically switch mirrors**: when GitHub is unreachable, try the mirrors in `body.mirrors` in order (defaults: `https://ghfast.top/` and `https://gh-proxy.com/`; these can be changed in the plugin settings, and clearing the list uses GitHub only). This applies to the body zip, speech-recognition model, uv, and Ming models.
- **Mirrors are untrusted, so verify every file**: every file downloaded through a mirror is checked against a previously known size and SHA-256 (this version also adds checksums for the speech-recognition model). The `body-latest.json` used for verification is read only from GitHub itself, never through a mirror. If GitHub is unreadable, use the copy embedded in the npm package at publication time (`lib/body-release.json`, obtained from this version's GitHub Release before publication by `scripts/embed-body-release.mjs`); npm has mirrors in mainland China and remains accessible.
- **Human-readable errors**: for example, "Could not connect to github.com (the connection was refused or reset). If you normally access GitHub through a proxy, enable 'System Proxy' in your proxy software and try again…", instead of `fetch failed`.

## Slow Downloads: Use a Download Manager (0.3.2)

The "Her" page now has two buttons: "Direct Download and Install" and "Download with a Download Manager". A direct download can also be canceled, or you can click "Too slow? Switch to a download manager".

1. **Copy a download link**: one for the original GitHub address and one for each mirror. Paste them into Xunlei, IDM, or a browser and use whichever is fastest.
2. **Place the file in the folder**: `%USERPROFILE%\.dsh-her\body\download` (Mac: `~/.dsh-her/body/download`), without extracting it. The page has "Copy Path" and "Open Folder" buttons. It does not matter if the download manager renames the file; it can be recognized by its size.
3. **Click "Install Downloaded File"**: the page checks every 3 seconds whether the file has arrived and displays "Not complete yet" until the download finishes. The plugin verifies its size and SHA-256, extracts it, and starts automatically. A file that fails verification is neither installed nor deleted.

No manual launch is needed: dsh will start her automatically from then on. The installed program is at `%USERPROFILE%\.dsh-her\body\<版本>\dsh-her\dsh-her.exe`; you can also run it directly if you want to open it manually.

## Versions and Updates at the Top of the Page (0.3.2)

The top row of the "Her" page shows the plugin and body versions, together with "Check for Updates":

- **The plugin** uses dshmarket's public update API (`/dsh-market/api/v1`): it handles checking, updating, progress, and failure reasons, verifies that the installed version is correct, and rolls back if it is not. It prompts for a restart after an update.
- **Without dshmarket**: the brain queries npm itself (or npmmirror if npm is unreachable) and, if a newer version exists, displays the command to run: `dsh plugin add dsh-her@latest`.
- **The body**: downloads, verifies, and installs in the background, then displays "Restart Body".
- **Plugins linked to a code repository** (development): display "Development Build" and are not updated.

## Including the Windows Version in a Release

1. After pushing, wait for the GitHub Actions `ci` run to finish and download the artifacts from `body-windows` (the zip and its `body-latest.json`).
2. On a Mac, run `npm run package` as usual to build the Mac version.
3. Merge the `assets` arrays from the two `body-latest.json` files (for the same version number), and upload the merged file together with both zips to the Release.

## What to Test on Your Win11 Machine

Install the Windows version of the DSH desktop app first, then install the `dsh-her` plugin (after a version containing the Windows body has been released), and then:

| # | What to test | How to verify it |
|---|---|---|
| 1 | "Her" page → Download and Install Body | Progress completes and the body starts automatically; a purple heart icon appears in the lower-right system tray |
| 2 | She appears on the desktop | The background is transparent and she can be dragged; clicks on her register, while clicks on transparent areas pass through to the window behind |
| 3 | Microphone | Press Ctrl+Alt+Space and speak; "Recently Heard" appears under "Her → Overview". If she cannot hear you: Settings → Privacy & security → Microphone → Let desktop apps access your microphone |
| 4 | First time hearing you | The recognition model (approximately 170 MB) downloads and extracts automatically, after which recognition works |
| 5 | Edge voice | Speech components are prepared automatically on first use (one or two minutes), after which she can speak |
| 6 | Live in Wallpaper | Switch through "Overview" or the tray menu; the wallpaper should fill the primary screen and sit behind the desktop icons. If attachment fails, the wallpaper is hidden; click "Retry" in "Overview". Desktop pets that are already enabled can still be shown on their own |
| 7 | Import appearance assets | Import succeeds (using the ffmpeg.exe included in the package) |
| 8 | Appearance Workshop → Open Folder | Opens in File Explorer |
| 9 | Update and restart the body | "Check for Updates" and "Restart Body" on the "Her" page work |
| 10 | In Task Manager | The process name is dsh-her, the description is "Her", and the icon is the purple heart |

If any item fails, send me the message shown on the "Her" page and the logs in `%USERPROFILE%\.dsh-her\logs`.

## Not Yet Done

- Code signing: an unsigned exe downloaded through a browser is blocked by SmartScreen; files downloaded by the plugin itself do not carry the "Mark of the Web" and generally are not blocked, but this needs confirmation on Win11.
- Body packages for Windows ARM and Linux.
- Local Ming (audio.cpp version).
