export type RamFit = 'optimal' | 'recommended' | 'tight' | 'incompatible';
export type RuntimeChoice = 'lm-studio-bionic' | 'llama-cpp';

export interface ModelShard {
  filename: string;
  sizeGb: number;
  required: boolean;
}

export interface ModelTradeoffs {
  speedScore: number;
  qualityScore: number;
  batteryScore: number;
  uncensoredFidelity: number;
  tokensPerSecM3: string;
  contextWindow: string;
  architecture: string;
  quantization: string;
  pros: string[];
  cons: string[];
  bestFor: string;
  costBenefitSummary: string;
}

export interface EvaluatedModel {
  id: string;
  name: string;
  family: string;
  tagline: string;
  badge?: string;
  repoId: string;
  huggingFaceUrl: string;
  primaryFile: string;
  shards: ModelShard[];
  downloadSizeGb: number;
  estimatedPeakRamGb: number;
  minRamGb: number;
  recommendedRamGb: number;
  isAbliterated: boolean;
  isFlagship24GbPlus?: boolean;
  lmStudioHandle: string;
  tradeoffs: ModelTradeoffs;
  fit: RamFit;
  fitLabel: string;
  fitReason: string;
  ramUsagePercent: number;
  headroomGb: number;
  isTopPickForSystem: boolean;
  installedLocally: boolean;
  localPath?: string;
}

export interface RuntimeProbe {
  installed: boolean;
  running: boolean;
  version?: string;
  binaryPath?: string;
  endpointUrl: string;
  loadedModels?: string[];
}

export interface SystemProfile {
  platform: string;
  arch: string;
  isAppleSilicon: boolean;
  chipName: string;
  cpuCores: number;
  totalRamGb: number;
  recommendedUsableRamGb: number;
  freeDiskGb: number;
  macOsVersion: string;
  hostname: string;
  homeDir: string;
  lmStudioModelsDir: string;
  homebrewInstalled: boolean;
  runtimes: {
    lmStudioBionic: RuntimeProbe;
    llamaCpp: RuntimeProbe;
    octopai: RuntimeProbe;
  };
  simulatedRamGb?: number;
}

export interface DownloadJob {
  id: string;
  modelId: string;
  modelName: string;
  status: 'queued' | 'downloading' | 'verifying' | 'completed' | 'cancelled' | 'error';
  currentShardIndex: number;
  totalShards: number;
  currentShardName: string;
  bytesDownloaded: number;
  totalBytes: number;
  percent: number;
  speedMbps: number;
  etaSeconds: number | null;
  destinationDir: string;
  error?: string;
  startedAt: string;
  updatedAt: string;
}
