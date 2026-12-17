# LLMSelfie

> **One-click macOS setup wizard for self-hosting abliterated local LLMs with LM Studio Bionic, llama.cpp Metal, and OctopAI.**

LLMSelfie makes private, uncensored local AI effortless on Apple Silicon Macs. Instead of wrestling with terminal flags, split GGUF files, memory math, or config files, a non-technical user opens a clean browser wizard that scans their Mac's Unified Memory, explains every model's speed-vs-quality trade-off in plain English, downloads the right GGUF weights directly into LM Studio Bionic, and wires everything into [OctopAI](https://github.com/keyexchange/octopai).

---

## Quick Start (One Line on macOS)

Open **Terminal** on your Mac and paste:

```bash
curl -fsSL https://raw.githubusercontent.com/keyexchange/llmselfie/main/install.sh | bash
```

Or clone the repository and **double-click `Launch LLMSelfie.command`** in Finder.

The wizard starts locally at `http://127.0.0.1:4310` and opens automatically in your browser. Nothing leaves your Mac.

---

## What LLMSelfie Automates

1. **Apple Silicon Hardware Scan:** Reads your exact chip (`M1`/`M2`/`M3`/`M4`), Unified Memory, free storage, and currently installed runtimes (LM Studio Bionic, `llama.cpp`, and `octopai-node`). Includes a RAM tier previewer so you can compare 8 GB, 16 GB, 24 GB+, 36 GB, and 64 GB recommendations side by side.
2. **RAM-Aware Abliterated Model Advisor:** Recommends uncensored / abliterated GGUF models that actually fit your Mac's memory budget (keeping ~28% headroom for macOS and OctopAI) and clearly explains the cost-benefit trade-offs (tokens/sec, reasoning depth, battery/fan impact, and download size).
3. **One-Click Runtime Setup:** Installs and starts **LM Studio Bionic** (`http://127.0.0.1:1234/v1`) or the lightweight **`llama.cpp` Metal fallback** (`http://127.0.0.1:8081/v1`) via Homebrew.
4. **Resumable Split-GGUF Downloader:** Streams byte-accurate download progress over Server-Sent Events (SSE), automatically fetches multi-part split GGUF shards, resumes interrupted downloads, and places files directly into `~/.lmstudio/models/` so LM Studio Bionic discovers them immediately.
5. **Automatic OctopAI Wiring & Live Check:** Generates `~/.llmselfie/octopai_bionic.toml` with `allow_private_upstreams = true` and a ready-to-use `openai_compat` provider preset, then lets you send a live test prompt to verify your local model before launching OctopAI Studio.

---

## Recommended Abliterated & Uncensored Models by Mac RAM

| Mac Unified Memory | Top Pick | Repo & Quantization | Download | Peak RAM | Trade-Off Summary |
|---|---|---|---|---|---|
| **24 GB+ RAM** (M2/M3/M4 Pro/Max) | **Qwen4 35B-A3B (GSQ-RCO IQ3_XXS)** | [`ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF`](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) (`00001-of-00002.gguf` + `00002-of-00002.gguf`) | ~17.14 GB (2 files) | ~19.2 GB | **Flagship pick for 24 GB+.** Sparse 35B MoE with only 3B active parameters per token: 35B-class intelligence at 40-65 tok/s, optimized via GSQ-RCO. |
| **16 GB RAM** (MacBook Pro M-series) | **Qwen3.5 9B Abliterated (Q4_K_M)** | [`lukey03/Qwen3.5-9B-abliterated-GGUF`](https://huggingface.co/lukey03/Qwen3.5-9B-abliterated-GGUF) | ~5.6 GB | ~8.2 GB | **Best overall for 16 GB.** Snappy 32-48 tok/s with ~7.8 GB free for macOS, browser tabs, and OctopAI. |
| **16 GB RAM** (Creative / Writing) | **Gemma 4 12B Instruct Abliterated (Q4_K_M)** | [`mradermacher/gemma-4-12B-it-abliterated-uncensored-GGUF`](https://huggingface.co/mradermacher/gemma-4-12B-it-abliterated-uncensored-GGUF) | ~7.5 GB | ~10.6 GB | Richer prose and nuance on 16 GB, trading ~30% speed for stronger writing quality. |
| **16 GB RAM** (Max Reasoning, Tight) | **Qwen3 14B Abliterated (Q4_K_M)** | [`richardyoung/Qwen3-14B-abliterated-GGUF`](https://huggingface.co/richardyoung/Qwen3-14B-abliterated-GGUF) | ~9.0 GB | ~12.2 GB | Strongest dense reasoning under 16 GB; close heavy browser tabs while running. |
| **8 GB - 16 GB RAM** (Battery Saver) | **Llama 3.1 8B Instruct Abliterated (Q4_K_M)** | [`mlabonne/Meta-Llama-3.1-8B-Instruct-abliterated-GGUF`](https://huggingface.co/mlabonne/Meta-Llama-3.1-8B-Instruct-abliterated-GGUF) | ~4.92 GB | ~7.1 GB | Fastest replies (45-65 tok/s), silent fans, and ideal for unplugged travel or 8 GB Macs. |

---

## Security & Architecture

- **Loopback-only binding:** The local wizard API binds strictly to `127.0.0.1:4310` and blocks cross-origin mutating requests.
- **No shell injection:** All system inspection and Homebrew/runtime commands use parameterized `execFile` / `spawn` calls.
- **SSRF protection:** Live test prompts only permit `127.0.0.1` / `localhost` inference endpoints.
- **Zero telemetry:** No analytics, no cloud keys required, and no third-party tracking.

### Repository Layout

```text
llmselfie/
├── install.sh                 # One-line macOS curl installer
├── Launch LLMSelfie.command   # Double-clickable macOS Finder launcher
├── scripts/uninstall.sh       # Clean uninstall (preserves downloaded models)
├── server/                    # TypeScript + Express loopback API, HF downloader, Mac profiler
└── web/                       # React 19 + Vite Setup Wizard UI (light & dark themes)
```

---

## Development

```bash
npm install
npm run dev         # Starts API on :4310 and Vite dev server on :4311
npm run typecheck   # Type-checks both server and web workspaces
npm test            # Runs Vitest unit suites
npm run build       # Builds production SPA and server bundle
```

## License

Apache License 2.0. Part of the [KeyExchange.org](https://github.com/keyexchange) open-source ecosystem.
