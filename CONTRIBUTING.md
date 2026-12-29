# Get Involved with dsh-her

dsh-her is a **body engine**: it gives a character movement, speech, listening, initiative, and memory. The fun part is what you create with it:

- **Skins**: change the appearance of the entire DSH app.
- **Appearances and characters**: package a persona, three-view character sheet, animation assets, and choreography into a [design pack](docs/设计包格式.md).
- **Pixel animations and stickers**: turn photos and videos into animated pixel art, roll dice, or describe an idea to the AI; export the result as a GIF for WeChat.
- **Opening animations and prompts**: design how she makes her entrance, or share useful prompts for creating assets.

There is no need to introduce yourself or join a group first. When you have made something, simply share it.

## How to Create

1. Under **Her → Appearance → Asset Guide**, every asset has dimensions, rules, and a ready-to-copy prompt. For the formats, see [Design Pack Format](docs/设计包格式.md) and [Asset Specifications and Prompts](docs/素材规格与提示词.md).
2. Create pixel animations under **Her → Pixel Animations**: 🖼 use an image, 🎬 use a video, 🎲 roll the dice, or describe the scene you want to the AI. See [Pixel Workshop Design](docs/像素工坊设计.md) and [Pixel Export Design](docs/像素导出设计.md) for details.
3. Install your creation in your own copy of dsh-her and test it.

## How to Share

- **Design packs, skins, and appearances**: export a design pack from the settings page and host it in **your own** repository, release, or cloud drive, then tell the community through a [design submission](https://github.com/AIcivilization/dsh-her/issues/new?template=design-pack.yml). Outstanding work may be linked from the gallery on the [project website](https://aicivilization.github.io/dsh-her/).
- **Pixel animations and stickers**: the exported GIF contains the animation data, so you can send it directly to a friend. They can drag it into Pixel Workshop to open and continue editing it. Some websites recompress images and strip this embedded data; in that case, send the `.js` file instead. Use the same design submission form if you would like your work featured in the gallery.
- We only publish links and descriptions; images and videos are not added to this repository.

A few rules:

- Your work must be original, or you must have permission to share it. Do not use another person's character or artwork without authorization. Taking inspiration is fine; copying is not.
- State a license, such as CC BY 4.0 or CC BY-SA 4.0, so others know whether they may modify or redistribute your work.
- All characters must be adults and appropriately dressed.
- Obtain the person's consent before using a real person's face or voice.

## Problems and Ideas

- If something is difficult to use or stops working, [report an issue](https://github.com/AIcivilization/dsh-her/issues/new?template=bug.yml). Include your computer/platform, what you did, and what you observed.
- If there is something new you would like her to do, [suggest an idea](https://github.com/AIcivilization/dsh-her/issues/new?template=idea.yml).

## Code

The code is maintained by the project team. If you want to understand how she works or modify your own copy, see the [development guide](docs/开发.md) for setup and testing. For the project's overall structure—the brain in `src/` and the desktop body in `body/`—see the [Body Protocol](docs/身体协议.md) and [Product Definition](docs/产品定义.md).

Long-standing project rules: the repository contains code only; no data is collected; secrets never go into files; the desktop application connects only to the local machine; and interface text should be understandable to non-technical users.

## License

The code is released under this repository's [MIT License](LICENSE). You may choose your own license for the designs you create.
