# Design: Local Ming Voices (2026-10-31; implemented)

> See [Ming Speech Research](Ming语音调研.md) for background and measurements. The decisions in §8 have been finalized (following the recommendations); §11 contains post-implementation measurements.

## 0. In One Sentence

Add a third voice source alongside Edge and Bailian: **Local Ming**.
- Offline, free, emotionally expressive, and able to create "a voice of her own" from a one-sentence description.
- Available only on Apple silicon Macs, and installed only after the user clicks to confirm.
- Approximately 2 GB to download initially and about 2 GB of memory while running.
- Not the default; Edge remains the default.

## 1. What the User Sees

On the "Her" page → Settings → Voice:

1. A new voice-source group, "**Local Ming** (offline, free, emotionally expressive; Apple silicon only; approximately 2 GB to download and 2 GB of memory)".
   - On Intel Macs and Windows, this group is grayed out and explains why.
   - It can be installed on a Mac with 8 GB of memory, but displays a warning that "Performance may be slow".
2. Before installation, there is only one button: "Install Local Voice". Clicking it:
   - Shows progress: set up runtime → download model → load → speak a test sentence;
   - Automatically speaks a sample sentence once installation completes.
3. After installation, two types of voices are available:
   - **Built-in voices**: 6 adult female voices suited to her: 灵风信, 灵雨汐, 灵梦, 灵恬, 灵小汐, and 灵小芸 (each name is followed by a short description, as in the Edge list). 灵婉 is listed as a young girl in the official voice table and is not included.
   - **My Voices**: created with the two buttons "Design a Voice" and "Clone a Voice"; see §4.
4. Two additional options:
   - An "Emotion" toggle (on by default): her voice changes when she is happy or sad.
   - "Speed First / Quality First" (default to be decided after you hear the samples; see §8).
5. An "Uninstall Local Voice" button: deletes the environment and model, freeing approximately 2 GB.

**After switching to a Ming voice**, the existing prewritten lines were recorded with the old voice. Following the rule in [Voice Plan](语音方案.md) §4, the user is asked, "Regenerate them?"

## 2. Installation (Same uv Approach as Edge)

- **Python environment**: use the existing uv (pinned version and verified) to create `<home>/ming/env` with Python 3.12.
  - Install `mlx-audio` **from a lock file**: keep `python/ming-requirements.txt` in the repository, generate it with `uv pip compile --generate-hashes`, and pin every package's version and checksum.
  - mlx-audio 0.6.0 and earlier mispronounce characters; only the locked version has been tested.
  - Delete uv's download cache after installation (measured cache size: 459 MB).
- **Model**: `mlx-community/Ming-3.0-tts-0.5B-8bit`, **pinned to a specific commit**; verify each file's SHA-256 after download and place it in `<home>/ming/model`.
  - Access to Hugging Face may be slow in mainland China; see §8, item 4.
- **Uninstallation**: delete the entire `<home>/ming` folder. Nothing is written anywhere else, and the operating system is not modified.
- **Installation failure**: retain completed downloads and resume them next time. The page identifies the step that failed.

## 3. Runtime: A Small Resident Process

- Add a Python script of a few dozen lines, `python/ming_worker.py`, to the repository; the plugin starts it with the Python from `<home>/ming/env` (`-I`).
- Communication: one JSON object per line over stdin and stdout.
  - Request: `{"id", "text", "voice" or "ref" (reference recording and its transcript), "emotion"?, "steps"?}`.
  - Response: `{"id", "ok", "pcm16"(base64), "sampleRate": 44100, "ms"}`.
  - The TypeScript side wraps this as WAV, just like CosyVoice.
- Synthesize only one sentence at a time. The speech queue requests 3 sentences concurrently, so they can simply queue inside the process because the GPU also processes only one sentence at a time.
- **Loading and warm-up**: start when Ming is selected or the body connects; after loading, silently speak "嗯。" to warm up (the first sentence after loading took 4.9 seconds in testing, versus 1.5–3 seconds thereafter).
- **Save memory**: stop the process after an extended period without speech.
  - Restart it as soon as you start speaking (the existing `warm()` runs while recognizing your speech).
  - Restarting and warming up take about 8 seconds, so see §8, item 3 for "how long is extended".
- **Process crash**: restart automatically once. If it crashes again, mark the status as "Error" and handle it as described in §8, item 2.
- Put the new code in `voice/ming.ts` (alongside `edge.ts` and `cosyvoice.ts`), and add a `ming` service to `core/voices.ts`.

## 4. "My Voices": Design Once, Then Fix the Voice Through Cloning

The same description produces a slightly different voice each time (two test runs already differed), so descriptions cannot be used to synthesize every sentence. The workflow is:

1. Enter a one-sentence description. By default, build it from the age and temperament in the Appearance Workshop character card, for example, "a young woman in her twenties with a gentle, sweet, slightly languid voice"; it can be edited.
2. Click "Generate 3 to Try": generate each candidate once using the same fixed sample sentence, and let the user play them individually.
3. Select one, give it a name, and save it as `<home>/voices/ming/<id>.wav` plus `<id>.json` (description, sample-sentence text, and creation time).
4. Use **cloning** for all subsequent speech: the reference recording plus its transcript. In testing, cloned speech contained all the correct characters and could also express emotion.

Alternatively, **clone from a recording**: upload a 5–15 second recording and enter the words spoken in it.
- The user must select "This is my own voice, or I have permission to use it".
- The recording remains on the local machine and is not uploaded anywhere.
- As with appearances: do not create voices of celebrities or other real people.

## 5. Emotion and Small Vocalizations

- **Emotion**: the brain already tags every sentence with an emotion (〔开心〕, 〔难过〕, etc.; see `core/cues.ts`), so include that tag during synthesis:

  | Her emotion | Built-in voices with emotional variants (灵风信, 灵雨汐) | Other built-in voices and My Voices |
  |---|---|---|
  | Happy | `灵风信_高兴` | `emotion: 高兴` |
  | Sad | `_悲伤` | `悲伤` |
  | Angry | `_生气` | `生气` |
  | Surprised | `_惊讶` (if available) | `惊讶` |
  | Shy, pouting, sleepy, other | `_中性` | None |

  - Emotion must be included in the short-phrase cache key.
  - With the "Emotion" toggle off, always use neutral.
- **Sighs and laughter**: Ming recognizes markers such as `[Sigh]`, `[Laughter]`, `[Breathing]`, and `[Uhm]`.
  - Only when using Ming, teach her prompt two additional tags, 〔叹气〕 and 〔笑〕 (at most one per reply), and replace them with the corresponding markers before synthesis.
  - As before, they are not displayed in subtitles.
  - Testing showed that a sigh masks the immediately adjacent character, so place the marker at the beginning or end of a sentence, never in the middle.

## 6. Normalize Numbers and Symbols to Chinese Characters Before Synthesis

The MLX version has no text normalization; in testing, "2个小时" was spoken as "二个小时". Add `spokenNumbers()` in `core/`, used only before Ming synthesis:

- Read `2个`, `2位`, and `2点` as "两"; read `3点15分` as "三点十五分";
- Read `2026年` digit by digit as "二零二六年"; also read long digit strings such as phone numbers and verification codes digit by digit;
- Read the percentage `30%` as "百分之三十" and the decimal `1.5` as "一点五";
- Read `~` as "到" and `℃` as "度"; support for a few common symbols is sufficient.

This function has complete unit tests using precisely the cases above.

## 7. Speed

- Measured on M1 Pro: 12 characters in 1.5 seconds and 25 characters in 2.3–3.4 seconds, comparable to Edge (approximately 2.5 seconds).
- The speech queue synthesizes later sentences ahead of time, so only the first sentence of each reply actually requires waiting.
- **Split an overly long first sentence**: only with Ming, if the first sentence of a reply exceeds 24 characters, split it into two at the first comma.
  - This lets her start speaking the first half in about 1.5 seconds.
  - Subtitles remain joined.
- Do not use mlx-audio's "segmented output" (`stream=True`). It merely splits every 24 characters, equivalent to the approach above, and testing found one recognition error at a split.

## 8. Decisions (2026-10-31, Following Recommendations)

1. **Which voice is the default, and whether to default to speed or quality**: decide after hearing the samples.
   - Speed First uses 5 steps: 25 characters in about 1.7 seconds; Quality First uses 10 steps: about 2.9 seconds.
   - My recommendation is to default to 10 steps initially and change it if you find it slow.
2. **What to do when Ming fails or is not yet installed**:
   - (a) Display that sentence as text only;
   - (b) Temporarily use Edge, causing an abrupt voice change.
   - I prefer (a), with a message: "The local voice encountered an error. Click here to restart".
3. **How long to wait without speech before stopping the process and freeing 2 GB of memory**:
   - I recommend 30 minutes;
   - Use 10 minutes on Macs with 16 GB of memory or less;
   - Offer a "Keep Running" option.
4. **Slow model downloads in mainland China**:
   - (a) Download only from Hugging Face;
   - (b) Try Hugging Face first, and if it is too slow, download the official original model from ModelScope and convert it locally to MLX 8-bit format (approximately 1 GB of additional downloading, several more minutes of waiting, and another round of testing required);
   - (c) Host the converted model ourselves on GitHub Release. The model is MIT-licensed, so this is permitted, but it does not count as "code": include it only as a Release asset, not in the git repository, just like the body program.

   I prefer (c), which is the most worry-free option.
5. **Whether to offer the tiny version** (MoE, higher memory usage): recommend not doing so initially; 0.5B is already accurate enough in testing.

Result: default to 10 steps (Speed First can be selected in Settings); on failure, display text only and provide a "Restart" button; stop after 10 minutes without speech (16 GB or less) or 30 minutes; host the model in GitHub Release `ming-model-1` (marked as a prerelease so it does not affect the body's latest), falling back to Hugging Face if that download fails; do not provide tiny.

## 9. Implementation Stages

| Stage | Work | What can be validated afterward |
|---|---|---|
| 1 | Lock file, installation, uninstallation, resident process, built-in voices, and voice selection and previews on the Settings page | Switch to 灵风信 in her-dev and hold a conversation. Record the wait for the first sentence of each reply |
| 2 | Emotion mapping, 〔叹气〕 and 〔笑〕, number pronunciation, and first-sentence splitting | Unit tests; audible differences between happy and sad sentences during chat |
| 3 | Design My Voices and clone from recordings | Design 3 candidates and select one; the same voice remains after a restart |
| 4 | Stop the process when idle, restart after errors, and warnings for Macs with less memory | Speech resumes when you start talking after shutdown; killing the process triggers automatic recovery |

Test each stage in her-dev after completing it, then record the results in `docs/语音方案.md`.

## 10. Out of Scope

- Windows and Intel Mac: already implemented using the audio.cpp version (2026-11-13); see [Ming Cross-Platform](Ming跨平台.md).
- True synthesis-while-playing (streaming): Ming synthesizes whole sentences, so this is impossible; splitting the first sentence is sufficient.
- Recognition continues to use SenseVoice; Ming is responsible only for speech.

## 11. Implementation and Measurements (2026-10-31, M1 Pro, her-dev)

**Code**

| File | Purpose |
|---|---|
| `python/ming-requirements.in`, `.txt` | mlx-audio 0.6.3 and its 38 dependencies, with pinned versions and checksums. mlx requires macOS 14 or later |
| `python/ming_worker.py` | Resident process: loads and warms up the model, then exchanges sentences as one JSON object per line |
| `src/voice/ming-model.ts` | Model version and the sizes and SHA-256 values of its 12 files; tries GitHub Release first, then Hugging Face |
| `src/voice/ming.ts` | Installation, uninstallation, startup, sentence-by-sentence queuing, stopping when idle, and stopping to await a restart after two consecutive errors |
| `src/voice/ming-voices.ts` | "My Voices" (designed and cloned), preview drafts, and settings; converts uploaded recordings to 44.1 kHz and trims leading and trailing silence |
| `src/voice/uv.ts` | uv downloading and execution extracted from Edge and shared by both |
| `src/core/spoken-numbers.ts` | Number pronunciation (§6) |
| `src/core/sounds.ts` | 〔叹气〕 and 〔笑〕 (§5) |
| `src/client/MingVoice.tsx` | "Local Ming" under Settings → Voice: installation, voice selection, design, cloning, settings, and uninstallation |

First-sentence splitting (§7) requires no new work: sentence segmentation already splits the first sentence at the first comma after 8 characters.

**Measurements**

| Item | Result |
|---|---|
| Click "Install Local Voice" on the page | Installation completed in about 3 minutes 40 seconds and occupied 1.9 GB; the model was downloaded from GitHub Release and all checksums passed |
| First preview (including loading and warm-up) | 9.7 seconds; subsequent sentences took 2.4–2.6 seconds |
| Numbers | Previewed "离开会还有2个小时，现在是3点15分，涨了30%"; recognized as "两个小时……三点十五分……百分之三十" |
| Cloning | Automatically transcribed the uploaded recording; saving was blocked unless "My own voice or authorized" was selected; previewing with the saved voice took 2.4 seconds |
| Design | Generated 3 candidates at once in 9.3 seconds total; speech worked normally after keeping one |
| Chat (灵风信) | She used 〔笑〕 herself; she started speaking 1.4 seconds after the first sentence's text appeared (7.8 seconds from sending the message, including 6.5 seconds for the large model) |
| Unit tests | 110 passed (new: number pronunciation, sighing and laughter, emotion mappings, My Voices, and platform detection) |

Not yet tested:
- Restarting when you start speaking after an idle shutdown;
- Automatic recovery after the process is killed;
- A Mac with 8 GB of memory;
- An actual upload of an m4a recorded on a phone with "Voice Memos" (the code converts it using macOS's built-in afconvert).
