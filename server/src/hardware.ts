import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { RuntimeProbe, SystemProfile } from './types.js';

const execFileAsync = promisify(execFile);

async function runQuiet(cmd: string, args: string[], timeoutMs = 2500): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(cmd, args, { timeout: timeoutMs });
    return stdout.trim();
  } catch {
    return null;
  }
}

async function probeHttpJson<T>(url: string, timeoutMs = 1500): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function probeHttpOk(url: string, timeoutMs = 1500): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function getFreeDiskGb(targetDir: string): Promise<number> {
  const out = await runQuiet('df', ['-k', targetDir]);
  if (!out) return 0;
  const lines = out.split('\n');
  if (lines.length < 2) return 0;
  const cols = lines[1].trim().split(/\s+/);
  // POSIX df -k: Filesystem 1024-blocks Used Available Capacity ...
  const availKb = Number(cols[3]);
  if (!Number.isFinite(availKb)) return 0;
  return Number((availKb / (1024 * 1024)).toFixed(1));
}

async function probeLmStudioBionic(homeDir: string): Promise<RuntimeProbe> {
  const endpointUrl = 'http://127.0.0.1:1234/v1';
  const appExists =
    fs.existsSync('/Applications/LM Studio.app') ||
    fs.existsSync(path.join(homeDir, 'Applications', 'LM Studio.app'));
  const lmsPathCandidates = [
    path.join(homeDir, '.lmstudio', 'bin', 'lms'),
    '/usr/local/bin/lms',
    '/opt/homebrew/bin/lms',
  ];
  const lmsPath = lmsPathCandidates.find((p) => fs.existsSync(p));
  const version = lmsPath ? (await runQuiet(lmsPath, ['version'])) ?? undefined : undefined;

  const modelsRes = await probeHttpJson<{ data?: Array<{ id: string }> }>(`${endpointUrl}/models`);
  const running = modelsRes !== null;
  const loadedModels = modelsRes?.data?.map((m) => m.id) ?? [];

  return {
    installed: appExists || Boolean(lmsPath),
    running,
    version,
    binaryPath: lmsPath ?? (appExists ? '/Applications/LM Studio.app' : undefined),
    endpointUrl,
    loadedModels,
  };
}

async function probeLlamaCpp(): Promise<RuntimeProbe> {
  const endpointUrl = 'http://127.0.0.1:8081/v1';
  const whichPath =
    (await runQuiet('which', ['llama-server'])) ||
    (['/opt/homebrew/bin/llama-server', '/usr/local/bin/llama-server'].find((p) =>
      fs.existsSync(p)
    ) ??
      null);
  const running = await probeHttpOk('http://127.0.0.1:8081/health');
  let loadedModels: string[] = [];
  if (running) {
    const modelsRes = await probeHttpJson<{ data?: Array<{ id: string }> }>(`${endpointUrl}/models`);
    loadedModels = modelsRes?.data?.map((m) => m.id) ?? [];
  }
  return {
    installed: Boolean(whichPath),
    running,
    binaryPath: whichPath ?? undefined,
    endpointUrl,
    loadedModels,
  };
}

async function probeOctopai(homeDir: string): Promise<RuntimeProbe> {
  const endpointUrl = 'http://127.0.0.1:8080';
  const candidates = [
    path.join(homeDir, 'Dev', 'octopai', 'target', 'release', 'octopai-node'),
    path.join(homeDir, 'octopai', 'target', 'release', 'octopai-node'),
    '/opt/octopai/bin/octopai-node',
    '/usr/local/bin/octopai-node',
    '/opt/homebrew/bin/octopai-node',
  ];
  const binaryPath = candidates.find((p) => fs.existsSync(p)) ?? (await runQuiet('which', ['octopai-node'])) ?? undefined;
  const running = await probeHttpOk(`${endpointUrl}/healthz`);
  const version = binaryPath ? (await runQuiet(binaryPath, ['--version'])) ?? undefined : undefined;
  return {
    installed: Boolean(binaryPath),
    running,
    version,
    binaryPath,
    endpointUrl,
  };
}

export async function inspectSystem(simulatedRamGb?: number): Promise<SystemProfile> {
  const homeDir = os.homedir();
  const lmStudioModelsDir = path.join(homeDir, '.lmstudio', 'models');
  const platform = process.platform;
  const arch = process.arch;

  const rawMemBytes = os.totalmem();
  const detectedRamGb = Math.max(4, Math.round(rawMemBytes / 1024 ** 3));
  const totalRamGb =
    simulatedRamGb && Number.isFinite(simulatedRamGb) && simulatedRamGb >= 8 && simulatedRamGb <= 512
      ? Math.round(simulatedRamGb)
      : detectedRamGb;

  const [chipRaw, macOsRaw, freeDiskGb, brewPath, lmStudioBionic, llamaCpp, octopai] =
    await Promise.all([
      platform === 'darwin' ? runQuiet('sysctl', ['-n', 'machdep.cpu.brand_string']) : Promise.resolve(null),
      platform === 'darwin' ? runQuiet('sw_vers', ['-productVersion']) : Promise.resolve(null),
      getFreeDiskGb(homeDir),
      runQuiet('which', ['brew']),
      probeLmStudioBionic(homeDir),
      probeLlamaCpp(),
      probeOctopai(homeDir),
    ]);

  const chipName = chipRaw || os.cpus()[0]?.model || `${arch} CPU`;
  const isAppleSilicon = platform === 'darwin' && (arch === 'arm64' || /Apple M\d/i.test(chipName));

  return {
    platform,
    arch,
    isAppleSilicon,
    chipName,
    cpuCores: os.cpus().length,
    totalRamGb,
    recommendedUsableRamGb: Number((totalRamGb * 0.72).toFixed(1)),
    freeDiskGb,
    macOsVersion: macOsRaw ? `macOS ${macOsRaw}` : `${platform} ${os.release()}`,
    hostname: os.hostname(),
    homeDir,
    lmStudioModelsDir,
    homebrewInstalled:
      Boolean(brewPath) || fs.existsSync('/opt/homebrew/bin/brew') || fs.existsSync('/usr/local/bin/brew'),
    runtimes: {
      lmStudioBionic,
      llamaCpp,
      octopai,
    },
    ...(simulatedRamGb ? { simulatedRamGb: totalRamGb } : {}),
  };
}
