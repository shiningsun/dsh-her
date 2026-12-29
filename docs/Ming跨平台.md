# Design: Local Ming on Mac, Windows, and Linux (discussion draft, 2026-10-31; implemented 2026-11-13)

> Continues [Local Ming Voice Design](Ming本地声音设计.md). Originally, only Apple silicon Macs were supported (MLX). This document explains how to support Windows, Linux, and Intel Macs as well. §1–§5 are the original discussion draft; §6 onward covers the implementation and measurements on M1 Pro.

## 1. Runtime: audio.cpp

[audio.cpp](https://github.com/0xShug0/audio.cpp) is a pure C++ speech-inference program (based on ggml, Apache-2.0 licensed).

- **Already supports Ming-3.0-tts-0.5B** (`ming3_tts`): speech, cloning, voice design, and emotion control, as well as streaming output.
- **No Python required**, which is simpler than our current Mac approach (uv plus a Python environment of approximately 450 MB).
- **Includes an HTTP server** (`audiocpp_server`, `POST /v1/audio/speech`), used much like our current resident process.
- **The author publishes prebuilt programs for every platform** (v0.9.3, 2026-10-26):

| Platform | Available backends | Package size |
|---|---|---|
| macOS Apple silicon / Intel | Metal (also includes CPU) | 34–36 MB |
| Windows x64 | CPU, Vulkan, CUDA 12.4 / 13.3 | CPU 30 MB, Vulkan 82 MB, CUDA 277–465 MB, plus 575–607 MB of CUDA runtime libraries |
| Ubuntu x64 | CPU, Vulkan, CUDA 12.8 (marked for Colab) | CPU 57 MB, Vulkan 99 MB, CUDA 228 MB plus 787 MB of runtime libraries |
| Windows / Linux AMD ROCm | Beta | 280–700 MB |

- **Model**: use `audio-cpp/Ming-3.0-TTS-0.5B-GGUF` in GGUF format; the 8-bit version is 1.74 GB. The weights remain MIT-licensed, so we can host a copy on our own GitHub Release just like the current MLX model.
- **Speed**: the author's measurements on RTX 5090 show synthesis taking 0.17 times the audio duration, 3.9 times faster than official Python, with approximately 1.9 GB VRAM usage.

## 2. Unknowns (Critical to the Decision)

1. **CPU speed**: the Ming documentation has no CPU figures. If a sentence takes more than 5 seconds on CPU, computers without a GPU should not use it.
2. **Whether Ming runs with Metal on Mac**: the Ming documentation lists only CUDA, Vulkan, and CPU. If Metal does not work, Intel Macs can use only CPU.
3. **Vulkan speed**: one 82 MB Vulkan package can cover NVIDIA, AMD, and Intel GPUs, whereas CUDA requires almost 1 GB of downloads. The difference between them determines the default for NVIDIA GPUs.
4. **Feature parity**: Chinese built-in voices (灵风信, etc.), emotional voice variants, simultaneous emotion and speech-rate control, cloning, and design.
5. **Number pronunciation**: audio.cpp also has no text normalization, so our `spokenNumbers()` must still run first. This is already known and is not an open question.

Items 1, 2, and 4 can be tested first on your M1 Pro (CPU and Metal); item 3 requires a Windows or Linux machine with a GPU.

## 3. Proposed Design (Finalize Details After Testing)

**What each platform uses**:

| Computer | Runtime | Notes |
|---|---|---|
| Apple silicon Mac | Current MLX (tested: 2.4–2.6 seconds per sentence) | If audio.cpp Metal is faster, standardize on audio.cpp and eliminate one Python dependency |
| Intel Mac | audio.cpp (Metal or CPU) | Depends on measured speed |
| Windows or Linux with an NVIDIA GPU | audio.cpp: Vulkan by default, CUDA for the "Faster" option | CUDA requires approximately 1 GB of additional downloads |
| Windows or Linux with an AMD or Intel GPU | audio.cpp Vulkan | |
| No usable GPU | audio.cpp CPU | If the CPU is too slow, display "Local voices will be slow on this computer" and recommend continuing with Edge |
| Windows ARM, Linux ARM | Not currently supported | The author does not publish packages for these platforms |

**Self-check during installation**:
- Download the package for the platform and the model first;
- Synthesize one sentence with every available backend, record the time, and automatically select the fastest;
- Show the selection on the Settings page (for example, "GPU (Vulkan), approximately 0.8 seconds per sentence"), with a manual override;
- Tell the user directly if it is too slow.

This avoids detecting GPU models ourselves and is resilient to GPU-driver problems.

**Code changes**:
- Split `MingVoice` into two engines: `mlx` (the current Python resident process) and `audiocpp` (a resident `audiocpp_server` process communicating over local HTTP).
- The layers above require no changes: Settings page, My Voices (design and cloning), emotion, sighs and laughter, and number pronunciation.
- Pin versions and SHA-256 values for both packages and models, and verify them after download before use, as we do now.
- Download program packages from the author's GitHub Release, and try our Release first for the model.

## 4. Test Plan

| What to test | Where |
|---|---|
| CPU and Metal speed, and feature parity | Your M1 Pro (approximately 1.8 GB of downloads; see below) |
| Installation and speaking one sentence on Windows and Linux (CPU) | GitHub Actions Windows and Ubuntu machines, automatically on every commit (no GPU, so CPU only) |
| Vulkan and CUDA speed and stability | Requires a Windows or Linux computer with a GPU: do you have one? If not, rely on the self-check results initially and wait for user feedback |

**One more thing**: voices alone are not enough on Windows and Linux. Her "body" (the Electron program) currently has only a Mac package as well. To make it truly available to Windows and Linux users, Windows and Linux body packages must also be built (already an item in M6).

## 5. Next Steps

Test audio.cpp on your Mac first; this requires downloading:
- `audio-v0.9.3-bin-macos-arm64-metal.tar.gz` (34 MB, author's GitHub Release);
- `ming-3.0-tts-0.5b-q8_0.gguf` (1.74 GB, Hugging Face).

Put both in a temporary folder and delete them after testing. Test:
- Metal and CPU speed;
- Whether Chinese built-in voices, emotion, cloning, and design work;
- Server mode and streaming output, to see whether speech can start earlier than with MLX.

## 6. Implementation (2026-11-13)

Uses audio.cpp **v0.9.4** (2026-11-05, one release newer than v0.9.3 in the discussion draft).

| File | Purpose |
|---|---|
| `src/voice/audiocpp-release.ts` | Which package to download for each computer type, with hard-coded sizes and SHA-256 values (the checksums supplied with the author's Release); the GGUF model has a pinned Hugging Face commit and SHA-256 |
| `src/voice/ming-audiocpp.ts` | audio.cpp engine: installation, self-check to select the fastest backend, resident `audiocpp_server`, and sentence-by-sentence synthesis over local HTTP; request construction (pure functions, with tests) |
| `src/voice/ming-mlx.ts` | Original MLX engine, moved out of `ming.ts` with no behavior changes |
| `src/voice/ming-engine.ts` | Interface shared by the two engines |
| `src/voice/ming.ts` | `MingVoice`: selects an engine based on the computer; queuing, stopping when idle, and stopping after consecutive errors are shared by both engines |
| `src/client/MingVoice.tsx` | Settings page: displays "Using CPU, approximately 2.5 seconds per sentence", allows switching backends and rerunning the test; adds "Try CUDA Version" when an NVIDIA GPU is present |
| `src/voice/ming-voices.ts` | Reading recordings for cloning: afconvert on Mac, ffmpeg on other operating systems (included with her desktop version; otherwise download the verified copy) |

**What each computer uses** (`mingEngine()`):

| Computer | Engine | Packages downloaded |
|---|---|---|
| Apple silicon, macOS 14 or later | MLX (unchanged; measured faster than audio.cpp, see §7) | — |
| Apple silicon, macOS 13 or earlier; Intel Mac | audio.cpp | `macos-arm64-metal` / `macos-x64-metal` (37–39 MB, supports both Metal and CPU) |
| Windows x64 | audio.cpp | Download `windows-x64-vulkan` first (84 MB, supports both Vulkan and CPU); if neither works, download `cpu` (32 MB), then `cpu-portable` (no AVX, slow) if necessary. With an NVIDIA GPU, the user can click "Try CUDA Version": `cuda13.3` plus runtime libraries, approximately 855 MB total |
| Linux x64 | audio.cpp | Download `ubuntu-x64-vulkan-portable` first (88 MB); if it fails, download `cpu-portable` (70 MB). The CUDA version is `cuda12.8-colab` plus runtime libraries, approximately 1 GB |
| Windows ARM, Linux ARM | Unsupported; explained on the Settings page | The author does not publish packages for these platforms |

- Linux uses the "portable" packages: they select the instruction set based on the CPU at startup. Non-portable packages are compiled for the CI machine's CPU and may crash immediately on other CPUs. Windows "portable" omits AVX entirely and is very slow, so it is only a last resort.
- CUDA 13.3 is used instead of 12.4: the 12.4 package does not contain GPU code for the RTX 50 series (Blackwell). If the driver is too old, the CUDA self-check fails and the Settings page explains why, without affecting continued Vulkan or CPU use.
- For the model `ming-3.0-tts-0.5b-q8_0.gguf` (1,742,280,896 bytes), try our own Release `ming-gguf-1` first, then Hugging Face, then hf-mirror.com; the checksum is authoritative. **`ming-gguf-1` has not been uploaded yet**, so it currently returns 404 before downloading from Hugging Face (one warn line in the log; installation is unaffected).
- During development, set `DSH_HER_MING_ENGINE=audiocpp` to make Apple silicon Macs use audio.cpp too.

**Self-check**: after installation, run every available backend once: start, load, and speak "嗯。" to warm up, then speak the same sentence (16 characters) twice and keep the faster time. Save the fastest choice in `<home>/ming/audiocpp/choice.json`. If a sentence takes more than 5 seconds, the Settings page displays "Relatively slow; continuing with Edge is recommended". If no backend works, report an error that lists the reason for each backend.

**Request construction** (same as MLX; unit tests compare it with mlx-audio's own `ming3_instruction` and confirm byte-for-byte equality):

| Used for her speech | Sent to audio.cpp |
|---|---|
| Built-in voice (with or without emotion and speech rate) | `template_name: freeform`; `instruct` is Ming's control string (emotion, speech rate, and IP together); `zero_speaker_embedding: true`. audio.cpp's `ip` template does not allow simultaneous emotion, so it is not used |
| My Voices (cloning) | `voice_ref` provides the recording path and `reference_text` the words spoken in it; when emotion is present, `instruct` is a control string containing only emotion and speech rate |
| Voice design | `template_name: freeform`; `instruct` is the description itself; `zero_speaker_embedding: true` (MLX does the same). audio.cpp's own `voice_design` template generates until the context is exhausted and then trims silence, taking 26 seconds per run, so it is not used |

audio.cpp's flow matching is fixed at 10 steps, with no configurable step count, so the audio.cpp Settings page does not display "Speed First / Quality First".

## 7. Measurements (2026-11-13, M1 Pro 10-core CPU, 16 GB)

The complete installation process was run on this Mac (download, verification, extraction, and self-check), followed by tests of all three execution methods. After each sentence was synthesized, SenseVoice transcribed it back for character comparison.

**Installation**: the model download from Hugging Face took about 7 minutes (our Release on GitHub does not exist yet, so it returns 404 first), the program package took 4 seconds, and the self-check took 19–25 seconds. Disk usage: 1.6 GB model and 92 MB program.

**Speed** (milliseconds; every sentence measured after warm-up):

| | audio.cpp Metal | audio.cpp CPU (8 threads) | MLX (currently used) |
|---|---|---|---|
| Startup plus warm-up | 16,389 | 2,244 | 2,704 |
| 12 characters, three runs | 2,954 / 2,914 / 2,880 | 2,256 / 1,961 / 1,476 | 1,553 / 1,547 / 1,305 |
| 28 characters, three runs | 8,787 / 6,743 / 6,377 | 4,984 / 6,735 / 7,016 | 4,408 / 4,930 / 5,232 |
| Design a voice (one run, 28 characters) | 26–33 seconds (template before modification) | 4.8–7.0 seconds (after changing to freeform) | 3.3–3.5 seconds |
| Cloning (first / with emotion) | 3,036 / 2,450 | 2,702 / 2,118 (5,271 for the first run of another round) | 2,503 / 538 (error; see below) |
| Self-check sentence (faster of two runs) | 4,117 | 2,537 | — |

Conclusions:
- **Continue using MLX on Apple silicon**: MLX is fastest; audio.cpp CPU is about 30% slower than MLX.
- **On M1 Pro, audio.cpp Metal is slower than its own CPU**, and loading alone takes 16 seconds. The self-check must therefore measure actual performance rather than assuming "use the GPU if one exists". The first self-check version ran only once and selected Metal (2,955 versus 3,044, within the margin of error); after changing it to take the faster of two runs, it selected CPU.
- An ordinary CPU on Windows or Linux (slower than M1 Pro) will probably take about 3–5 seconds per sentence, close to the "too slow" threshold; computers with GPUs need Vulkan or CUDA, which must be tested on a GPU machine (§8).

**Features** (all three execution methods produced the same results, with every character correctly recognized):

| Item | Result |
|---|---|
| Built-in voices (灵小芸, 灵风信_中性) | Correct |
| Emotional variant (灵风信_高兴) | Correct |
| Built-in voice + emotion + speech rate (灵梦, sad, slow) | Correct (freeform control string) |
| 〔笑〕 and 〔叹气〕 (`[Laughter]`, `[Sigh]`) | Correct; the sigh is recognized as "唉", same as MLX |
| Numbers (already converted to Chinese characters with `spokenNumbers()`) | "两个小时、三点十五分、百分之三十" are all correct |
| Design 3 candidates (seeds 11, 22, 33) | All speak with the correct characters ("小鲸" recognized as "小金" is a homophone) |
| Clone a designed voice, clone + emotion | Correct. Also discovered that MLX's "clone + happy" sentence produced only 0.3 seconds of silence; audio.cpp does not have this problem. The MLX issue will be investigated separately |

After testing, the downloaded programs and model were deleted from the temporary folder.

## 8. Not Yet Verified (Requires a Windows or Linux GPU Computer)

- **Perform a real installation on Windows**: extract the zip using the operating system's built-in `tar.exe` (the same method as the speech-recognition model; CI has already verified that it can read zip); `audiocpp_server.exe` starts and recognizes `--no-ui`; the model can be read when the path contains a Chinese username.
- **Vulkan speed and stability**: ideally test one machine each with NVIDIA, AMD, and Intel integrated graphics.
- **CUDA**: whether the 13.3 runtime libraries are found when placed beside the program; whether errors caused by an old driver are intelligible. The directory structure produced by extracting the Linux CUDA runtime libraries has not been inspected (the code adds every directory containing `.so` to `LD_LIBRARY_PATH`).
- **Windows without a Vulkan driver** (virtual machine): the Vulkan package should fail to start, then automatically switch to downloading the CPU package.
- **Speed on an ordinary x64 CPU**: determines how often the "too slow" warning appears.
- **CI**: a step could be added to GitHub Actions' Windows and Ubuntu machines to "download the CPU package and model, then speak one sentence", but each run would download 1.8 GB, so running it only when manually triggered is recommended; it has not been added.
- **Reading m4a for cloning on Windows**: uses ffmpeg and has not been tested on Windows.
- **`ming-gguf-1` Release**: uploading the model will make downloads much faster in mainland China (currently it returns 404 before going to Hugging Face).

## 0.8.5: Windows Temporarily Unavailable

The audio.cpp engine has been merged into main but has not been tested on Windows, so Local Ming is temporarily marked "Not currently available" on Windows: its Ming row under "Voice" is grayed out, and the brain does not install it. Mac (MLX, with audio.cpp on Intel Mac) and x64 Linux remain unchanged.

To try it on Windows, set `DSH_HER_MING_ENGINE=audiocpp` before starting DSH, and the Ming row becomes available. Once real-machine testing passes, simply remove the Windows line from `mingEngine()` in `src/voice/ming.ts`.
