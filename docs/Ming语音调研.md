# Research: Local Deployment of Ming-3.0-tts (2026-10-31)

> Not yet integrated into the plugin. Except for the "Local Measurements" section, all figures come from the official project or the port authors.

## What It Is

- A speech-synthesis model open-sourced by Ant's inclusionAI in October 2026 under the **MIT license** (commercial use is permitted, and download addresses can be distributed with the plugin).
- Two versions:
  - **0.5B**: a conventional small model based on Qwen2.5-0.5B.
  - **tiny**: MoE, with 7.9B total parameters and 1.3B active per run. Its Chinese quality is comparable to 0.5B, and it supports multi-speaker podcasts.
- Supports Chinese and English, plus German, Spanish, French, Korean, and Japanese; it can also speak Sichuanese and Cantonese. Outputs 44.1 kHz mono audio.
- Chinese character error rate of 0.80% (seed-tts-eval); ranked first for "controllable voice" among open-source models on Artificial Analysis.
- The features most useful for her:
  - **Cloning**: provide a short reference recording and its transcript, then use that voice to say anything.
  - **Voice design**: describe a voice in one sentence ("a gentle, slightly languid female voice in her twenties"), with no reference recording required.
  - **Built-in voices**: for example, 灵小柔 and 灵楷.
  - **Emotion, speech rate, pitch, and volume**: independently controllable.
  - **14 types of inline text markers**: sighing, laughing, coughing, hesitation, surprise, etc.; for example, `[Sigh] 雨还没停。`.

## The Official Code Does Not Run Directly on Mac

- It has been officially tested only on NVIDIA H800 and H20, with torch 2.6, CUDA 12.4, and transformers 4.46.3 pinned.
- The code defaults to `cuda:0`, hard-codes `autocast` to cuda in 3 places, and does not mention Mac.
- It is suitable for Windows or Linux users with an NVIDIA GPU, but not for our primary users.

## Three Ways to Run It on a User's Computer

| Approach | Platform | Size / memory | Speed (RTF; lower is faster) | Status |
|---|---|---|---|---|
| **MLX**: `mlx-audio` ≥ 0.6.1 plus `mlx-community/Ming-3.0-tts-0.5B-8bit` | Apple silicon Mac only | 1.6 GB model, 2.2 GB peak runtime memory | 0.39 on M4 Pro | Works: cloning, built-in voices, voice design (`--instruct`), and emotion are supported. Has an OpenAI-compatible server mode, `mlx_audio.server`. See disadvantages below |
| **audio.cpp**: GGUF, `audio-cpp/Ming-3.0-TTS-0.5B-GGUF` | Primarily NVIDIA; Metal is not mentioned | q8 1.74 GB, approximately 1.9 GB VRAM | 0.17 on RTX 5090 (3.9× faster than official Python) | No Python required. Suitable for a future Windows version |
| **ONNX**: `onnx-community/Ming-3.0-tts-0.5B-ONNX` | Theoretically any platform (we already use onnxruntime) | Not specified | Not tested | Export only; the author explicitly marks it `EXPORTED_NOT_VALIDATED`. Prompt assembly, flow matching, and stopping logic would all have to be implemented ourselves, so it is not under consideration now |

Known issues with the MLX version (documented by the port authors):

- Text normalization has not been ported, so numbers must first be written as Chinese characters ("3 点"→"三点"). We can handle this step ourselves in Node.
- It occasionally fails to stop, leaving some low-level noise at the end. Trailing silence must be trimmed, and a different random seed used to retry if necessary.
- Cloning uses only the reference recording and transcript; speaker embeddings are not yet used. Similarity may be slightly lower than in the official version.

## What Integration into dsh-her Would Look Like

There are currently three voice options: local kokoro (sherpa-onnx; fast but mediocre-sounding), Edge (requires networking and is not an official API), and Bailian CosyVoice (cloud, requires a key). Ming could be a fourth: **local, offline, free, cloneable, and emotional**, available only on Apple silicon Macs.

Recommended approach (for discussion first; no immediate implementation):

1. **Installation**: as with Edge, use the existing uv (pinned version and verified) to create an isolated Python environment at `<home>/ming` and install a pinned version of `mlx-audio`.
   - Download the model from Hugging Face, or from ModelScope in mainland China.
   - Install only after a click in Settings, with a clear notice: "Approximately 2 GB to download and 2 GB of memory required." Delete this folder to uninstall.
2. **Resident process**: it cannot start once per sentence like Edge because loading the model takes several seconds.
   - Start a resident Python process, load the model only once, and exchange sentences as one JSON object per line over stdin/stdout.
   - Alternatively, use `mlx_audio.server` directly. However, whether its HTTP API accepts cloning and emotion parameters still needs confirmation, so a small custom script of a few dozen lines is preferred.
3. **Her voice must remain consistent**: each voice-design generation produces a slightly different voice.
   - The approach is to "design" several candidates in Settings, let the user select a satisfactory one, and save it as a reference recording at `<home>/voice/ming-ref.wav`.
   - Use cloning thereafter. The built-in 灵小柔 can also be used directly.
   - Cloning a real person's voice requires their consent, following the same rule as appearances.
4. **Emotion follows the brain**: the brain already produces action cues such as happy, shy, and sleepy, which can readily be mapped to Ming's emotion parameters. The brain can insert markers such as sighs and laughter into replies at appropriate points.
5. **Latency**: it is not streaming; a complete sentence must be synthesized before playback.
   - At an RTF of 0.4–0.8 (M1 Pro should be slower than M4 Pro), a 3-second sentence takes 1.2–2.4 seconds to synthesize. This is comparable to Edge's current 2.5 seconds.
   - The speech queue already synthesizes the next sentence ahead of time, so this mainly affects the first sentence. The first sentence can be kept short.

## Local Measurements (2026-10-31, M1 Pro 32 GB, mlx-audio 0.6.3, `mlx-community/Ming-3.0-tts-0.5B-8bit`)

**Installation**:
- Creating the Python 3.12 environment with uv and installing mlx-audio took 23 seconds; the environment was 439 MB (plus a separate 459 MB download cache that can be deleted).
- Downloading the model took 88 seconds; it was 1.5 GB.

**Speed and memory**:

| Item | Result |
|---|---|
| Load model | 3.4 seconds |
| First sentence after loading | 4.9 seconds (warm-up; the resident process can simply speak a dummy sentence after loading) |
| Subsequent sentences: start of synthesis to playable audio | 12 characters: 1.5 seconds; 25 characters: 2.3–3.4 seconds; 55 characters: 5.3 seconds |
| RTF (synthesis time ÷ audio duration) | 0.57–0.66, slower than M4 Pro's 0.39 |
| Flow-matching steps 10 → 5 | RTF 0.35; 25 characters in 1.7 seconds; audio quality still needs a listening test |
| Segmented output for long sentences (`stream=True`, 24 characters per segment) | The first segment of a 55-character sentence was playable in 2.5 seconds (the full sentence took 6.1 seconds) |
| Memory | 1.6 GB after loading, 1.9 GB peak while speaking, 2.0 GB total process usage |

**Accuracy**: dsh-her's own recognition (SenseVoice) was used to transcribe 20 clips back to text for comparison.
- Almost entirely correct: built-in voices, voice design, cloning, and emotional cloning produced no incorrect characters.
- `灵恬` had one "别又"→"别有" substitution. The pronunciation is identical, so this may be a recognition error.
- Numbers are read digit by digit: "2个小时" is read as "二个小时", confirming that text normalization was not ported and that we must convert numbers to Chinese characters ourselves first.
- The sentence with `[Sigh]` added was recognized as "我还没停呢" (the original was "雨还没停呢"); the sigh may have masked "雨".
- The ending of the segmented long-sentence output was recognized as "什么都不行啊"; a listening test is needed to determine whether the segments join poorly.

**Voices**: tested `灵小柔`, `灵风信` (neutral, happy, sad), `灵雨汐`, `灵梦`, `灵恬`, `灵婉`, voice design, and cloning a designed voice; you will need to judge the perceived quality.
- The official voice table identifies the following as suitable for a "girlfriend" or "late-night chat": `灵风信`, `灵雨汐`, `灵梦`, `灵恬`, `灵婉`, and `灵小汐`.
- Of these, voices such as `灵风信` and `灵雨汐` include emotional variants (`_高兴`, `_悲伤`, `_生气`, etc.), which can map directly to the brain's action cues.

**Conclusion**: usable on M1 Pro.
- The wait per sentence is comparable to Edge (approximately 2.5 seconds), but no networking is required, more voices are available, and emotion is supported.
- The costs are an initial download of approximately 2 GB and a continuous 2 GB memory footprint while running.
- It is suitable as an optional "local high-quality voice", but not as the default.

**Still to do**:
- Listening comparisons and selection of a voice.
- Determine whether the audio quality at 5 steps is sufficient.
- Heat and power consumption during extended operation.
- Whether `tiny-4bit` is worth testing.
- Whether it works on a Mac with less memory (8 GB).

## Sources

- Official code: https://github.com/inclusionAI/Ming-3.0-tts
- Official model: https://huggingface.co/inclusionAI/Ming-3.0-tts-0.5B; ModelScope: https://modelscope.cn/models/inclusionAI/Ming-3.0-tts-0.5b
- MLX version: https://huggingface.co/mlx-community/Ming-3.0-tts-0.5B-8bit; mlx-audio: https://github.com/Blaizzy/mlx-audio
- GGUF version: https://huggingface.co/audio-cpp/Ming-3.0-TTS-0.5B-GGUF
- ONNX version: https://huggingface.co/onnx-community/Ming-3.0-tts-0.5B-ONNX
