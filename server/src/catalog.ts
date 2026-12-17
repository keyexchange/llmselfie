import fs from 'node:fs';
import path from 'node:path';
import type { EvaluatedModel, ModelEntry, RamFit } from './types.js';

/**
 * Curated catalog of abliterated and uncensored GGUF models tuned for Apple Silicon.
 * Split GGUF repositories list every required shard so downloads and LM Studio / llama.cpp
 * loading work automatically with zero manual file management.
 */
export const MODEL_CATALOG: ModelEntry[] = [
  {
    id: 'qwen4-35b-a3b-gsq-rco-iq3-xxs',
    name: 'Qwen4 35B-A3B (GSQ-RCO IQ3_XXS)',
    family: 'Qwen4 MoE',
    tagline: 'Flagship uncensored 35B Mixture-of-Experts with only 3B active parameters per token.',
    badge: 'Flagship for 24GB+ RAM',
    repoId: 'ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF',
    huggingFaceUrl: 'https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF',
    primaryFile: 'Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf',
    shards: [
      {
        filename: 'Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf',
        sizeGb: 15.54,
        required: true,
      },
      {
        filename: 'Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00002-of-00002.gguf',
        sizeGb: 1.6,
        required: true,
      },
    ],
    downloadSizeGb: 17.14,
    estimatedPeakRamGb: 19.2,
    minRamGb: 24,
    recommendedRamGb: 24,
    isAbliterated: true,
    isFlagship24GbPlus: true,
    lmStudioHandle: 'ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF',
    tradeoffs: {
      speedScore: 5,
      qualityScore: 5,
      batteryScore: 3,
      uncensoredFidelity: 5,
      tokensPerSecM3: '40–65 tok/s',
      contextWindow: '128K–1M (hybrid attention)',
      architecture: '35B Sparse MoE (3B active)',
      quantization: 'GSQ-RCO IQ3_XXS (split 2-file GGUF)',
      pros: [
        '35B-class reasoning quality at 3B-class generation speed',
        'GSQ-RCO optimization preserves accuracy far better than standard 3-bit quantizations',
        'Uncensored output without refusal loops or quality collapse',
        'Includes Multi-Token Prediction (MTP) heads for fast speculative decoding',
      ],
      cons: [
        'Requires 24GB+ Unified Memory; will swap heavily on 16GB Macs',
        'Two-part split GGUF (~17.1 GB total download)',
      ],
      bestFor: '24GB, 32GB, 36GB, and 64GB+ Apple Silicon Macs wanting maximum intelligence and speed.',
      costBenefitSummary:
        'Unmatched quality-per-second on 24GB+ Macs. Because only 3B parameters fire per token, it feels as fast as a small model while reasoning like a 35B powerhouse.',
    },
  },
  {
    id: 'qwen35-9b-abliterated-q4km',
    name: 'Qwen3.5 9B Abliterated (Q4_K_M)',
    family: 'Qwen3.5',
    tagline: 'Best all-around abliterated daily driver for 16GB MacBook Pros.',
    badge: 'Best Overall for 16GB',
    repoId: 'lukey03/Qwen3.5-9B-abliterated-GGUF',
    huggingFaceUrl: 'https://huggingface.co/lukey03/Qwen3.5-9B-abliterated-GGUF',
    primaryFile: 'Qwen3.5-9B-abliterated-Q4_K_M.gguf',
    shards: [
      {
        filename: 'Qwen3.5-9B-abliterated-Q4_K_M.gguf',
        sizeGb: 5.6,
        required: true,
      },
    ],
    downloadSizeGb: 5.6,
    estimatedPeakRamGb: 8.2,
    minRamGb: 12,
    recommendedRamGb: 16,
    isAbliterated: true,
    lmStudioHandle: 'lukey03/Qwen3.5-9B-abliterated-GGUF',
    tradeoffs: {
      speedScore: 4,
      qualityScore: 4,
      batteryScore: 4,
      uncensoredFidelity: 5,
      tokensPerSecM3: '32–48 tok/s',
      contextWindow: '32K–128K',
      architecture: '9B Dense Transformer',
      quantization: 'Q4_K_M (4-bit medium)',
      pros: [
        'Leaves ~7.8 GB of RAM free on a 16GB MacBook Pro for macOS, browser tabs, and OctopAI',
        'Crisp instruction following, coding, and tool-use reliability',
        'Clean orthogonalized abliteration with minimal personality drift',
        'Fast 5.6 GB single-file download',
      ],
      cons: [
        'Slightly less world knowledge than 14B or 35B MoE models',
        'Very long contexts (>32K) increase RAM usage',
      ],
      bestFor: '16GB M1/M2/M3/M4 MacBook Pros running OctopAI + LM Studio Bionic alongside normal daily apps.',
      costBenefitSummary:
        'The sweet spot for 16GB Macs. You get strong reasoning and fast replies without ever triggering macOS memory pressure or fan noise.',
    },
  },
  {
    id: 'gemma4-12b-abliterated-q4km',
    name: 'Gemma 4 12B Instruct Abliterated (Q4_K_M)',
    family: 'Gemma 4',
    tagline: 'Richer prose, brainstorming, and nuance that still fits comfortably on 16GB.',
    badge: 'Best Writing for 16GB',
    repoId: 'mradermacher/gemma-4-12B-it-abliterated-uncensored-GGUF',
    huggingFaceUrl: 'https://huggingface.co/mradermacher/gemma-4-12B-it-abliterated-uncensored-GGUF',
    primaryFile: 'gemma-4-12B-it-abliterated-uncensored.Q4_K_M.gguf',
    shards: [
      {
        filename: 'gemma-4-12B-it-abliterated-uncensored.Q4_K_M.gguf',
        sizeGb: 7.5,
        required: true,
      },
    ],
    downloadSizeGb: 7.5,
    estimatedPeakRamGb: 10.6,
    minRamGb: 16,
    recommendedRamGb: 16,
    isAbliterated: true,
    lmStudioHandle: 'mradermacher/gemma-4-12B-it-abliterated-uncensored-GGUF',
    tradeoffs: {
      speedScore: 3,
      qualityScore: 4,
      batteryScore: 3,
      uncensoredFidelity: 5,
      tokensPerSecM3: '22–34 tok/s',
      contextWindow: '32K–128K',
      architecture: '12B Dense Transformer',
      quantization: 'Q4_K_M (4-bit medium)',
      pros: [
        'Noticeably warmer, more natural prose and creative depth than 8B–9B models',
        'Fits in 16GB Unified Memory with ~5.4 GB left for macOS + OctopAI',
        'Single-file GGUF with reliable chat templating',
      ],
      cons: [
        'Roughly 30% slower than 9B models on base M1/M2 chips',
        'Keep heavy apps (Chrome with 50 tabs, Docker) light when using long context',
      ],
      bestFor: 'Creative writing, research synthesis, and open-ended conversation on a 16GB Mac.',
      costBenefitSummary:
        'Trades a modest drop in token speed and multitasking headroom for noticeably richer writing quality and nuance.',
    },
  },
  {
    id: 'qwen3-14b-abliterated-q4km',
    name: 'Qwen3 14B Abliterated (Q4_K_M)',
    family: 'Qwen3',
    tagline: 'Maximum dense reasoning power you can squeeze onto a 16GB MacBook Pro.',
    badge: 'Max Reasoning (Tight 16GB)',
    repoId: 'richardyoung/Qwen3-14B-abliterated-GGUF',
    huggingFaceUrl: 'https://huggingface.co/richardyoung/Qwen3-14B-abliterated-GGUF',
    primaryFile: 'Qwen3-14B-abliterated-Q4_K_M.gguf',
    shards: [
      {
        filename: 'Qwen3-14B-abliterated-Q4_K_M.gguf',
        sizeGb: 9.0,
        required: true,
      },
    ],
    downloadSizeGb: 9.0,
    estimatedPeakRamGb: 12.2,
    minRamGb: 16,
    recommendedRamGb: 24,
    isAbliterated: true,
    lmStudioHandle: 'richardyoung/Qwen3-14B-abliterated-GGUF',
    tradeoffs: {
      speedScore: 3,
      qualityScore: 5,
      batteryScore: 2,
      uncensoredFidelity: 5,
      tokensPerSecM3: '16–26 tok/s',
      contextWindow: '16K–32K (8K advised on 16GB)',
      architecture: '14B Dense Transformer',
      quantization: 'Q4_K_M (4-bit medium)',
      pros: [
        'Strongest dense analytical, legal, and coding reasoning under 16GB',
        'Excellent structured JSON and agent tool calling for OctopAI',
      ],
      cons: [
        'Tight fit on 16GB (~3.8 GB headroom); close heavy apps during long sessions',
        'Higher battery draw and warmer chassis on thin MacBooks',
      ],
      bestFor: 'Complex reasoning and coding on 16GB (dedicated sessions) or effortless daily use on 24GB Macs.',
      costBenefitSummary:
        'Top-tier dense intelligence on 16GB, at the cost of slower generation and tighter multitasking headroom.',
    },
  },
  {
    id: 'llama31-8b-abliterated-q4km',
    name: 'Llama 3.1 8B Instruct Abliterated (Q4_K_M)',
    family: 'Llama 3.1',
    tagline: 'Ultra-fast, cool-running classic that works even on 8GB Macs or heavy multitasking.',
    badge: 'Fastest & Battery Saver',
    repoId: 'mlabonne/Meta-Llama-3.1-8B-Instruct-abliterated-GGUF',
    huggingFaceUrl: 'https://huggingface.co/mlabonne/Meta-Llama-3.1-8B-Instruct-abliterated-GGUF',
    primaryFile: 'meta-llama-3.1-8b-instruct-abliterated.Q4_K_M.gguf',
    shards: [
      {
        filename: 'meta-llama-3.1-8b-instruct-abliterated.Q4_K_M.gguf',
        sizeGb: 4.92,
        required: true,
      },
    ],
    downloadSizeGb: 4.92,
    estimatedPeakRamGb: 7.1,
    minRamGb: 8,
    recommendedRamGb: 16,
    isAbliterated: true,
    lmStudioHandle: 'mlabonne/Meta-Llama-3.1-8B-Instruct-abliterated-GGUF',
    tradeoffs: {
      speedScore: 5,
      qualityScore: 3,
      batteryScore: 5,
      uncensoredFidelity: 5,
      tokensPerSecM3: '45–65 tok/s',
      contextWindow: '32K–128K',
      architecture: '8B Dense Transformer',
      quantization: 'Q4_K_M (4-bit medium)',
      pros: [
        'Instantaneous responses with minimal battery drain and silent fans',
        'Leaves nearly 9 GB free on a 16GB MacBook Pro',
        'Battle-tested abliteration by Maxime Labonne',
      ],
      cons: [
        'Less capable on multi-step logic or complex coding than Qwen3.5 9B or Gemma 4 12B',
      ],
      bestFor: '8GB Macs, unplugged travel sessions on 16GB MacBooks, or ultra-snappy OctopAI routing.',
      costBenefitSummary:
        'Maximum speed, smallest download, and longest battery life in exchange for simpler reasoning depth.',
    },
  },
];

export function evaluateModelsForRam(
  totalRamGb: number,
  lmStudioModelsDir?: string
): EvaluatedModel[] {
  // macOS reserves ~25% of unified memory for the OS + WindowServer + Metal buffers;
  // on 24GB+ machines Metal can wire up to ~75-80% cleanly.
  const evaluated = MODEL_CATALOG.map((model) => {
    const headroomGb = Number((totalRamGb - model.estimatedPeakRamGb).toFixed(1));
    const ramUsagePercent = Math.min(100, Math.round((model.estimatedPeakRamGb / totalRamGb) * 100));

    let fit: RamFit;
    let fitLabel: string;
    let fitReason: string;

    if (totalRamGb < model.minRamGb || headroomGb < 0.8) {
      fit = 'incompatible';
      fitLabel = `Needs ${model.minRamGb}GB+ RAM`;
      fitReason = `Needs ~${model.estimatedPeakRamGb} GB peak memory. On ${totalRamGb}GB Unified Memory it would spill to SSD swap and become very slow.`;
    } else if (headroomGb >= 4.5 && totalRamGb >= model.recommendedRamGb) {
      fit = 'optimal';
      fitLabel = 'Optimal Fit';
      fitReason = `Uses ~${model.estimatedPeakRamGb} GB of your ${totalRamGb}GB RAM, leaving ${headroomGb} GB free for macOS, apps, and OctopAI.`;
    } else if (headroomGb >= 3.0) {
      fit = 'recommended';
      fitLabel = 'Great Fit';
      fitReason = `Runs smoothly in Metal GPU memory with ${headroomGb} GB of headroom for everyday apps.`;
    } else {
      fit = 'tight';
      fitLabel = 'Tight Fit';
      fitReason = `Fits in ${totalRamGb}GB RAM (${headroomGb} GB headroom), but close heavy browser tabs or keep context at 8K for best speed.`;
    }

    let installedLocally = false;
    let localPath: string | undefined;
    if (lmStudioModelsDir) {
      const candidateDir = path.join(lmStudioModelsDir, ...model.repoId.split('/'));
      const allShardsExist = model.shards.every((s) =>
        fs.existsSync(path.join(candidateDir, s.filename))
      );
      if (allShardsExist) {
        installedLocally = true;
        localPath = path.join(candidateDir, model.primaryFile);
      }
    }

    const isTopPickForSystem =
      totalRamGb >= 24
        ? Boolean(model.isFlagship24GbPlus)
        : totalRamGb >= 16
          ? model.id === 'qwen35-9b-abliterated-q4km'
          : model.id === 'llama31-8b-abliterated-q4km';

    return {
      ...model,
      fit,
      fitLabel,
      fitReason,
      ramUsagePercent,
      headroomGb,
      isTopPickForSystem,
      installedLocally,
      localPath,
    };
  });

  // Sort: top pick first, then optimal -> recommended -> tight -> incompatible
  const rank: Record<RamFit, number> = {
    optimal: 0,
    recommended: 1,
    tight: 2,
    incompatible: 3,
  };

  return evaluated.sort((a, b) => {
    if (a.isTopPickForSystem !== b.isTopPickForSystem) {
      return a.isTopPickForSystem ? -1 : 1;
    }
    return rank[a.fit] - rank[b.fit];
  });
}

export function getModelById(id: string): ModelEntry | undefined {
  return MODEL_CATALOG.find((m) => m.id === id);
}
