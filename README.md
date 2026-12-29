<div align="center">

# 🐳 dsh-her

**A body engine for AI companions** · Living in your wallpaper, on your desktop, and on the web and mobile<br>
She talks, listens, speaks first, and remembers you

*A body engine for AI desktop companions — a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin.*

[![npm](https://img.shields.io/npm/v/dsh-her?color=2b6cb0&label=npm&logo=npm)](https://www.npmjs.com/package/dsh-her)
[![Downloads](https://img.shields.io/npm/dm/dsh-her?color=2b6cb0&label=downloads)](https://www.npmjs.com/package/dsh-her)
[![dsh-pick](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/AIcivilization/dsh-pick/catalog/badge/dsh-her.json)](https://github.com/AIcivilization/dsh-pick)
[![Platforms](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Web-0f766e)](#installation)
[![License: MIT](https://img.shields.io/github/license/AIcivilization/dsh-her?color=64748b)](https://github.com/AIcivilization/dsh-her/blob/main/LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/AIcivilization/dsh-her?style=social)](https://github.com/AIcivilization/dsh-her/stargazers)

[User Guide](https://github.com/AIcivilization/dsh-her/blob/main/docs/使用说明.md) · [Project Website](https://aicivilization.github.io/dsh-her/) · [Report an Issue](https://github.com/AIcivilization/dsh-her/issues) · Enjoying the project? Give it a ⭐

</div>

## Default Design Packs · Tinglan, Xiyin, and Little Whale

[![Demo of Tinglan's and Xiyin's desktop pets, chat avatars, and live wallpapers](https://aicivilization.github.io/dsh-her/designs/dsh-her-tinglan-xiyin.jpg)](https://aicivilization.github.io/dsh-her/#designs)

**[Watch the 21.5-second demo](https://aicivilization.github.io/dsh-her/#designs)** · [Download MP4](https://aicivilization.github.io/dsh-her/designs/dsh-her-tinglan-xiyin.mp4)

The first time you open **Her**, pick a character you like and you are ready to go. You can tick several packs and choose who is used first. You can also import your own ZIP, or choose "Skip for now; I'll make my own later". After skipping, start from scratch in **Create Appearance**, or come back any time under **Design Packs → Default Design Packs**.

| Design pack | Style | Download |
| --- | --- | --- |
| Tinglan | Realistic style: listening to the sea by a window, boat lights under the moon | [ZIP · 37.2 MB](https://github.com/AIcivilization/dsh-her/releases/download/v0.11.0/tinglan-whale-1.0.1.zip) |
| Xiyin | Anime style: listening to the tide by a lighthouse, paper boats at sunset | [ZIP · 23.3 MB](https://github.com/AIcivilization/dsh-her/releases/download/v0.11.0/xiyin-tide-1.0.0.zip) |
| Little Whale · **Community edition** | The classic Whale Girl: seaside duty, meals served hot | [ZIP · 11.5 MB](https://github.com/AIcivilization/dsh-her/releases/download/design-whale-maid-community-v1.0.0/whale-maid-community-1.0.0.zip) |

All three include a transparent desktop pet, chat avatars, three wallpapers, an opening animation, a skin, three-view sheets, and a persona. Tinglan and Xiyin use live wallpapers; Little Whale uses static illustrations. On first launch only the ticked packs are downloaded; the others can be installed later under **Her → Design Packs → Default Design Packs**. A downloaded ZIP can be imported directly without unpacking.

**Little Whale · Classic Whale Girl community edition** is an unofficial fan work. The original character "溟月" (Mingyue) was created by [上善无形](https://www.bilibili.com/opus/1231977657712771073), and the maid version was designed by [ZipZipPipe](https://space.bilibili.com/4168597). The animation and motion prompts come from PC2005-cloud's [https://github.com/PC2005-cloud/dsh-pet](https://github.com/PC2005-cloud/dsh-pet). [AIcivilization](https://github.com/AIcivilization/dsh-her) adapted the scene choreography, kept the original 12 animation clips, and added AI-assisted wallpapers, three-view sheets, a skin, and pixel backgrounds. Licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans): attribution, non-commercial use, share-alike. When sharing publicly, please keep the original project link, the credits, and a note of what changed. The [full sources and license text](https://aicivilization.github.io/dsh-her/designs/whale-maid-community-credits.txt) are also included in the ZIP's `README.md`.

**Tinglan, Xiyin, and the demo video** were created by AIcivilization. For personal use only; please keep the credits, and do not redistribute without permission. The plugin source code is MIT licensed.

## What She Can Do

- 🏠 **Live almost anywhere**: in your wallpaper, on your desktop, or inside the DSH web app. You can also find her by opening the DSH web app on your phone.
- 🎙️ **Chat by voice**: press a shortcut and speak; your message is sent automatically when you finish. You can interrupt her simply by speaking while she is talking.
- 💬 **Speak first**: she can greet you when you return to your computer or remind you when something is approaching. She stays quiet when needed and does not disturb you at night.
- 🫧 **Respond to touch**: click her for an immediate reaction, or press and hold to pat her head.
- 📒 **Remember you**: she remembers what you tell her, with memories stored only on your own computer.
- 🎭 **Support multiple characters**: each has its own persona, voice, and appearance. Paste a persona card to get started.
- 🌐 **Chinese and English settings**: switch the settings page between 中文 and English with the persistent **语言 / Language** selector.
- 🧰 **Configurable tool allowlist**: search and check exact DSH tool names under **Her → System → Tools**, such as `web_fetch` and `web_search`, while leaving shell, filesystem, and other global tools denied by default.
- 🎨 **Customize her appearance**: six starter templates and asset guides, plus installable skins, opening animations, and community design packs.
- 👾 **Create pixel art and stickers**: turn photos or videos—including green-screen footage—into animated pixel art and export GIFs as WeChat stickers. You can also roll dice or describe an idea to the AI, then use the result as an opening animation or DSH conversation background.

## Installation

Search for `dsh-her` on DSH's Plugins page and install it. The first launch opens the character picker; you can also click **Her** in DSH's left sidebar to get there. The desktop pet works without configuring a model first; chatting needs a working model.

DSH 0.2.x, 0.3.x (from 0.3.0-rc.1), and 0.4.x are supported. When using [dsh 0.4.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.4.0-rc.1) or another 0.4.x version, update `dsh-her` to **0.11.3** or later, then restart dsh.

DSH Desktop ships its own runtime. With the CLI, dsh 0.2.3-alpha.2 and later require Node.js 24.22.3 (later 24.x versions are fine) or 26.13.1 and later.

- **DSH version**: she lives inside the DSH web app.
- **DSH + Desktop version** (the default on macOS and Windows): an additional desktop application lets her float above your windows or live in your wallpaper. DSH downloads and installs it automatically after startup; the download is approximately 150 MB on macOS and 210 MB on Windows. If you only want the DSH version, click **DSH only** on the **Her** page.

Talk to her: **⌃⌥Space** (Windows: **Ctrl+Alt+Space**). Open the conversation bar: **⌃⌥Enter** (Windows: **Ctrl+Alt+Enter**).

## Privacy

No usage data is collected. Memories and settings are stored on your own computer, and API keys are stored in the system keychain. The default design packs' cover images load from the project website; a pack's ZIP is downloaded only after you select and confirm it. Downloads are verified by file size and SHA-256.

## Get Involved

Share the skins, appearances, pixel animations, and pixel stickers you create: [how to make and share them](https://github.com/AIcivilization/dsh-her/blob/main/CONTRIBUTING.md) · [submit your work](https://github.com/AIcivilization/dsh-her/issues/new?template=design-pack.yml) · [community gallery](https://aicivilization.github.io/dsh-her/#works).

## Acknowledgements

- [@wazgii](https://github.com/wazgii): identified two voice playback issues—short proactive messages had no audio, and two sentences could play simultaneously—diagnosed their causes step by step, and proposed fixes ([#1](https://github.com/AIcivilization/dsh-her/issues/1)).

---

[User Guide](https://github.com/AIcivilization/dsh-her/blob/main/docs/使用说明.md) · [Get Involved](https://github.com/AIcivilization/dsh-her/blob/main/CONTRIBUTING.md) · MIT License
