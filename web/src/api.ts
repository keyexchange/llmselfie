import type { DownloadJob, EvaluatedModel, RuntimeChoice, SystemProfile } from './types';

export async function fetchSystem(simulateRamGb?: number): Promise<SystemProfile> {
  const qs = simulateRamGb ? `?simulateRamGb=${simulateRamGb}` : '';
  const res = await fetch(`/api/system${qs}`);
  if (!res.ok) throw new Error('Failed to inspect Mac hardware.');
  return (await res.json()) as SystemProfile;
}

export async function fetchModels(simulateRamGb?: number): Promise<{
  totalRamGb: number;
  recommendedUsableRamGb: number;
  models: EvaluatedModel[];
}> {
  const qs = simulateRamGb ? `?simulateRamGb=${simulateRamGb}` : '';
  const res = await fetch(`/api/models${qs}`);
  if (!res.ok) throw new Error('Failed to load model recommendations.');
  return (await res.json()) as {
    totalRamGb: number;
    recommendedUsableRamGb: number;
    models: EvaluatedModel[];
  };
}

export async function startModelDownload(modelId: string): Promise<DownloadJob> {
  const res = await fetch('/api/downloads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ modelId }),
  });
  const data = (await res.json()) as { job?: DownloadJob; error?: string };
  if (!res.ok || !data.job) throw new Error(data.error || 'Could not start download.');
  return data.job;
}

export async function cancelModelDownload(jobId: string): Promise<void> {
  await fetch(`/api/downloads/${encodeURIComponent(jobId)}/cancel`, { method: 'POST' });
}

export async function installRuntime(runtime: RuntimeChoice) {
  const res = await fetch('/api/runtime/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ runtime }),
  });
  return (await res.json()) as { ok: boolean; message: string; details?: string };
}

export async function startRuntimeServer(runtime: RuntimeChoice, modelId?: string) {
  const res = await fetch('/api/runtime/start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ runtime, modelId }),
  });
  return (await res.json()) as { ok: boolean; message: string; details?: string; endpointUrl?: string };
}

export async function configureOctopai(runtime: RuntimeChoice, modelId: string) {
  const res = await fetch('/api/octopai/configure', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ runtime, modelId }),
  });
  return (await res.json()) as {
    ok: boolean;
    message: string;
    details?: string;
    configPath?: string;
    endpointUrl?: string;
  };
}

export async function sendTestPrompt(endpointUrl: string, prompt: string, modelId?: string) {
  const res = await fetch('/api/test-prompt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ endpointUrl, prompt, modelId }),
  });
  return (await res.json()) as {
    ok: boolean;
    reply?: string;
    latencyMs: number;
    modelUsed?: string;
    error?: string;
  };
}
