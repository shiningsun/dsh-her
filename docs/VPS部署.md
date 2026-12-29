# Using dsh-her on a VPS (No Desktop)

On a VPS, she lives in dsh's web page: her brain runs on the VPS, and you can open that page on any device (computer or phone). She appears on the page, and her voice plays through that device. You do not need to install the desktop application (the "body"), and the "Her" page will not ask you to install it.

The same applies whenever you open the page from another device, even if dsh is running on Windows or Mac.

## 1. Install

```bash
npm i -g pnpm @deepseek-ai/dsh@latest
```

```bash
dsh plugin --profile web add dsh-her
```

Do not omit `@latest`: dsh currently publishes only prereleases, and npm reports that the package cannot be found if you specify only the package name. Node.js 22.18 or newer is required. dsh uses pnpm to install plugins, so install pnpm as well. This profile must include the dsh web interface (`@deepseek-ai/dsh-web-app`, which the `web` profile includes by default).

## 2. Open the Web Page: Three Options

**A. SSH tunnel (the simplest option; recommended to start with).** dsh listens only on the local machine, so you do not need to open a port or configure certificates. The microphone also works because browsers treat localhost as a secure address.

On the VPS:

```bash
dsh --profile web --no-open --port 3000
```

On your own computer:

```bash
ssh -L 3000:127.0.0.1:3000 你的VPS
```

Then open the token-bearing address printed by dsh in your own computer's browser.

**B. Let dsh configure HTTPS itself.** If you have a domain name and certificate:

```bash
dsh --profile web --no-open --host 203.0.113.7 --port 8443 --tls-cert /path/fullchain.pem --tls-key /path/privkey.pem --public-url https://her.example.com:8443 --trusted-host her.example.com:8443
```

Set `--host` to the specific IP address assigned to this machine's network interface (replace the example `203.0.113.7`); dsh does not accept `0.0.0.0`. The private key must not be password-protected.

**C. Put it behind a reverse proxy (Caddy or Nginx).** dsh listens only on the local machine, while the proxy handles HTTPS; pass `--public-url` and `--trusted-host`. Disable response buffering in the proxy, otherwise her long-lived connection (SSE) will stall. Also increase the request-body size limit for large video uploads. For Nginx:

```nginx
proxy_buffering off;
proxy_read_timeout 1d;
client_max_body_size 2g;
```

**Exposing a public port directly over HTTP only:** she can appear, exchange text, and produce audio, but the browser will not grant microphone access, so "Talk to her" on the page is grayed out. This is not recommended because the access token is also transmitted in plaintext.

## 3. Her Appearance

Videos are not generated on the VPS. Generate them on your own computer and upload them:

- **Orchestration → Appearance → Upload Asset Folder**: upload a folder of clips named according to the rules (`stand_idle_01.mp4`, `stand_talk_01.mp4`, etc.). She switches to the new appearance after the brain imports it. Uploading a folder with the same name again replaces it.
- **Appearance Workshop**: each card accepts reference images, photos, and clips. Select the character region on the page, then import.

Importing requires ffmpeg. Install it if necessary:

```bash
sudo apt install ffmpeg
```

A clip is downloaded the first time it is viewed, then cached by the browser for a long time; the same file is not downloaded again. Reimporting gives it a new address.

## 4. Voices

| Voice | Does it work on a VPS? |
|---|---|
| Edge | Yes. Its components are installed automatically on first use; an incomplete Python or venv installation is not a problem because it falls back to uv. Microsoft sometimes restricts VPS IP addresses; if there is no audio, try Bailian |
| Bailian | Yes; an API key is required |
| Local Ming | It can be installed on x64 Linux (the audio.cpp version; see [Ming Cross-Platform](Ming跨平台.md)), but a VPS has no GPU and must use the CPU, which will probably be very slow. After installation, the Settings page shows how many seconds an utterance takes and recommends continuing with Edge if it is too slow |

Browsers do not let web pages play audio automatically. You must click the page once before first use; you will see "🔊 Click once to enable sound".

## 5. Things to Know

- **Closing the web page makes her disappear**; her brain keeps running.
- **Only one tab can have her at a time**: a newly opened tab takes over, and the old tab displays a "Her" button that you can click to take her back.
- **Speech recognition** runs on the VPS, and the model is downloaded on first use. A VPS with little memory may not be able to run it; in that case, use text input.
