import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  HardDrive,
  HelpCircle,
  Layers,
  MemoryStick,
  Moon,
  Play,
  RefreshCw,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Terminal,
  X,
} from 'lucide-react';
import {
  cancelModelDownload,
  configureOctopai,
  fetchModels,
  fetchSystem,
  installRuntime,
  sendTestPrompt,
  startModelDownload,
  startRuntimeServer,
} from './api';
import type { DownloadJob, EvaluatedModel, RuntimeChoice, SystemProfile } from './types';

const STEPS = [
  { id: 0, title: 'Your Mac' },
  { id: 1, title: 'Choose Model' },
  { id: 2, title: 'AI Engine' },
  { id: 3, title: 'Install & Wire' },
  { id: 4, title: 'Test & Launch' },
] as const;

const RAM_PRESETS = [
  { label: 'Detected', value: undefined },
  { label: '8 GB', value: 8 },
  { label: '16 GB (MacBook Pro)', value: 16 },
  { label: '24 GB+', value: 24 },
  { label: '36 GB', value: 36 },
  { label: '64 GB', value: 64 },
];

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  let idx = 0;
  let value = bytes;
  while (value >= 1024 && idx < units.length - 1) {
    value /= 1024;
    idx++;
  }
  return `${value.toFixed(idx >= 2 ? 2 : 0)} ${units[idx]}`;
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return 'Calculating...';
  if (seconds <= 0) return 'Done';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
}

export function scoreDots(score: number): string {
  const clamped = Math.max(1, Math.min(5, Math.round(score)));
  return '●'.repeat(clamped) + '○'.repeat(5 - clamped);
}

export function App() {
  const [step, setStep] = useState(0);
  const [theme, setTheme] = useState<'system' | 'light' | 'dark'>('system');
  const [simulateRamGb, setSimulateRamGb] = useState<number | undefined>(undefined);

  const [system, setSystem] = useState<SystemProfile | null>(null);
  const [models, setModels] = useState<EvaluatedModel[]>([]);
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [runtime, setRuntime] = useState<RuntimeChoice>('lm-studio-bionic');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionBanner, setActionBanner] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(
    null
  );
  const [octopaiConfigPath, setOctopaiConfigPath] = useState<string | null>(null);

  const [testPrompt, setTestPrompt] = useState(
    'In two short sentences, confirm you are running locally on my Mac and say hello!'
  );
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    reply?: string;
    latencyMs: number;
    modelUsed?: string;
    error?: string;
  } | null>(null);

  const dialogRef = useRef<HTMLDialogElement | null>(null);

  // Sync theme override to :root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', theme);
    }
  }, [theme]);

  const refreshAll = async (simRam = simulateRamGb) => {
    setLoading(true);
    setError(null);
    try {
      const [sys, modRes] = await Promise.all([fetchSystem(simRam), fetchModels(simRam)]);
      setSystem(sys);
      setModels(modRes.models);
      setSelectedModelId((prev) => {
        const stillFits = modRes.models.find((m) => m.id === prev && m.fit !== 'incompatible');
        if (stillFits) return prev;
        return modRes.models.find((m) => m.isTopPickForSystem)?.id ?? modRes.models[0]?.id ?? '';
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach local LLMSelfie service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshAll(simulateRamGb);
  }, [simulateRamGb]);

  // Subscribe to SSE download progress
  useEffect(() => {
    const es = new EventSource('/api/events');
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as
          | { type: 'snapshot'; jobs: DownloadJob[] }
          | { type: 'download'; job: DownloadJob };
        if (msg.type === 'snapshot') {
          setJobs(msg.jobs);
        } else if (msg.type === 'download') {
          setJobs((prev) => {
            const next = prev.filter((j) => j.id !== msg.job.id);
            return [msg.job, ...next];
          });
          if (msg.job.status === 'completed') {
            void refreshAll(simulateRamGb);
          }
        }
      } catch {
        // Ignore malformed SSE event
      }
    };
    return () => es.close();
  }, [simulateRamGb]);

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId) ?? models[0],
    [models, selectedModelId]
  );

  const activeDownload = useMemo(
    () => jobs.find((j) => j.modelId === selectedModel?.id),
    [jobs, selectedModel]
  );

  const activeEndpoint =
    runtime === 'lm-studio-bionic' ? 'http://127.0.0.1:1234/v1' : 'http://127.0.0.1:8081/v1';

  const openGuide = () => dialogRef.current?.showModal();
  const closeGuide = () => dialogRef.current?.close();

  const handleInstallRuntime = async () => {
    setActionBusy(true);
    setActionBanner({ kind: 'info', text: `Installing ${runtime} via Homebrew. This may take a minute...` });
    try {
      const res = await installRuntime(runtime);
      setActionBanner({
        kind: res.ok ? 'ok' : 'err',
        text: res.details ? `${res.message} ${res.details}` : res.message,
      });
      await refreshAll();
    } finally {
      setActionBusy(false);
    }
  };

  const handleStartServer = async () => {
    setActionBusy(true);
    setActionBanner({ kind: 'info', text: 'Starting local Apple Silicon Metal server...' });
    try {
      const res = await startRuntimeServer(runtime, selectedModel?.id);
      setActionBanner({
        kind: res.ok ? 'ok' : 'err',
        text: res.details ? `${res.message} ${res.details}` : res.message,
      });
      await refreshAll();
    } finally {
      setActionBusy(false);
    }
  };

  const handleDownloadModel = async () => {
    if (!selectedModel) return;
    setActionBanner(null);
    try {
      const job = await startModelDownload(selectedModel.id);
      setJobs((prev) => [job, ...prev.filter((j) => j.id !== job.id)]);
    } catch (err) {
      setActionBanner({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to start download.',
      });
    }
  };

  const handleConfigureOctopai = async () => {
    if (!selectedModel) return;
    setActionBusy(true);
    try {
      const res = await configureOctopai(runtime, selectedModel.id);
      setOctopaiConfigPath(res.configPath ?? null);
      setActionBanner({
        kind: res.ok ? 'ok' : 'err',
        text: res.details ? `${res.message} ${res.details}` : res.message,
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunTestPrompt = async () => {
    setActionBusy(true);
    setTestResult(null);
    try {
      const res = await sendTestPrompt(activeEndpoint, testPrompt);
      setTestResult(res);
    } finally {
      setActionBusy(false);
    }
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'system' ? 'dark' : prev === 'dark' ? 'light' : 'system'));
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Sparkles size={22} />
          </div>
          <div>
            <h1 className="brand-title">LLMSelfie</h1>
            <p className="brand-sub">Private Mac AI &amp; OctopAI Setup Wizard</p>
          </div>
        </div>

        <div className="topbar-actions">
          {system && (
            <span className="pill pill-accent">
              <Cpu size={14} />
              {system.chipName} · {system.totalRamGb} GB RAM
              {system.simulatedRamGb ? ' (Preview)' : ''}
            </span>
          )}
          <button type="button" className="btn" onClick={openGuide}>
            <HelpCircle size={16} />
            Plain-English Guide
          </button>
          <button
            type="button"
            className="btn"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            title={`Theme: ${theme}`}
          >
            {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}
            {theme === 'system' ? 'Auto' : theme === 'dark' ? 'Dark' : 'Light'}
          </button>
        </div>
      </header>

      <nav className="stepper" aria-label="Setup wizard steps">
        {STEPS.map((s) => {
          const isActive = step === s.id;
          const isDone = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              className={`step-btn ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
              aria-current={isActive ? 'step' : undefined}
              onClick={() => setStep(s.id)}
            >
              <span className="step-num">{isDone ? '✓' : s.id + 1}</span>
              <span className="step-label">{s.title}</span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div className="alert-banner err" role="alert">
          {error}
        </div>
      )}

      <main className="panel">
        {/* STEP 1: HARDWARE SCAN */}
        {step === 0 && (
          <section>
            <div className="section-header">
              <div>
                <h2 className="section-title">Let&apos;s check your Mac</h2>
                <p className="section-desc">
                  Everything runs 100% privately on your Mac using Apple Silicon Metal acceleration.
                  We inspect your Unified Memory so we only recommend uncensored models that run smoothly
                  without slowing down your laptop.
                </p>
              </div>
              <button type="button" className="btn" onClick={() => void refreshAll()} disabled={loading}>
                <RefreshCw size={15} />
                Re-scan
              </button>
            </div>

            {system ? (
              <>
                <div className="grid-3">
                  <div className="stat-card">
                    <div className="stat-label">
                      <Cpu size={15} /> Processor
                    </div>
                    <p className="stat-value">{system.chipName}</p>
                    <p className="stat-hint">
                      {system.cpuCores} cores · {system.isAppleSilicon ? 'Apple Metal GPU Ready' : system.arch}
                    </p>
                  </div>

                  <div className="stat-card">
                    <div className="stat-label">
                      <MemoryStick size={15} /> Unified Memory
                    </div>
                    <p className="stat-value">{system.totalRamGb} GB</p>
                    <p className="stat-hint">
                      ~{system.recommendedUsableRamGb} GB safe AI budget (keeps macOS snappy)
                    </p>
                  </div>

                  <div className="stat-card">
                    <div className="stat-label">
                      <HardDrive size={15} /> Free Storage
                    </div>
                    <p className="stat-value">{system.freeDiskGb} GB</p>
                    <p className="stat-hint">{system.macOsVersion}</p>
                  </div>
                </div>

                <div className="grid-3" style={{ marginTop: 16 }}>
                  <div className="stat-card">
                    <div className="stat-label">LM Studio Bionic</div>
                    <span
                      className={`pill ${
                        system.runtimes.lmStudioBionic.running
                          ? 'pill-success'
                          : system.runtimes.lmStudioBionic.installed
                            ? 'pill-accent'
                            : 'pill-warning'
                      }`}
                    >
                      {system.runtimes.lmStudioBionic.running
                        ? 'Running on :1234'
                        : system.runtimes.lmStudioBionic.installed
                          ? 'Installed (Stopped)'
                          : 'Not Installed Yet'}
                    </span>
                  </div>

                  <div className="stat-card">
                    <div className="stat-label">llama.cpp Fallback</div>
                    <span
                      className={`pill ${
                        system.runtimes.llamaCpp.running
                          ? 'pill-success'
                          : system.runtimes.llamaCpp.installed
                            ? 'pill-accent'
                            : 'pill-warning'
                      }`}
                    >
                      {system.runtimes.llamaCpp.running
                        ? 'Running on :8081'
                        : system.runtimes.llamaCpp.installed
                          ? 'Installed (Standby)'
                          : 'Optional Fallback'}
                    </span>
                  </div>

                  <div className="stat-card">
                    <div className="stat-label">OctopAI Node</div>
                    <span
                      className={`pill ${
                        system.runtimes.octopai.running
                          ? 'pill-success'
                          : system.runtimes.octopai.installed
                            ? 'pill-accent'
                            : 'pill-warning'
                      }`}
                    >
                      {system.runtimes.octopai.running
                        ? 'Online at :8080'
                        : system.runtimes.octopai.installed
                          ? 'Installed (Ready)'
                          : 'Will Configure in Step 4'}
                    </span>
                  </div>
                </div>

                <div className="sim-strip" aria-label="Preview recommendations for different Mac RAM sizes">
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Preview for Mac RAM:
                  </span>
                  {RAM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={`sim-btn ${simulateRamGb === preset.value ? 'active' : ''}`}
                      onClick={() => setSimulateRamGb(preset.value)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="section-desc">Scanning your Mac hardware...</p>
            )}
          </section>
        )}

        {/* STEP 2: MODEL ADVISOR & COST-BENEFIT MATRIX */}
        {step === 1 && (
          <section>
            <div className="section-header">
              <div>
                <h2 className="section-title">Choose your abliterated model</h2>
                <p className="section-desc">
                  Ranked automatically for <strong>{system?.totalRamGb ?? 16} GB Unified Memory</strong>.
                  Every option below is uncensored / abliterated, runs locally via LM Studio Bionic or
                  llama.cpp, and clearly shows the speed, memory, and battery trade-offs.
                </p>
              </div>
              <button type="button" className="btn" onClick={openGuide}>
                <HelpCircle size={15} />
                What does abliterated mean?
              </button>
            </div>

            <div className="sim-strip" style={{ marginTop: 0, marginBottom: 18 }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Compare RAM Tier:
              </span>
              {RAM_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`sim-btn ${simulateRamGb === preset.value ? 'active' : ''}`}
                  onClick={() => setSimulateRamGb(preset.value)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="model-list">
              {models.map((m) => {
                const isSelected = selectedModel?.id === m.id;
                const fitClass =
                  m.fit === 'optimal'
                    ? 'pill-success'
                    : m.fit === 'recommended'
                      ? 'pill-accent'
                      : m.fit === 'tight'
                        ? 'pill-warning'
                        : 'pill-danger';

                return (
                  <article
                    key={m.id}
                    className={`model-card ${isSelected ? 'selected' : ''} ${
                      m.fit === 'incompatible' ? 'incompatible' : ''
                    }`}
                    onClick={() => setSelectedModelId(m.id)}
                  >
                    <div className="model-top">
                      <div>
                        <h3 className="model-name">{m.name}</h3>
                        <p className="model-tagline">{m.tagline}</p>
                      </div>
                      <div className="badges">
                        {m.isTopPickForSystem && (
                          <span className="pill pill-accent">★ Recommended for Your Mac</span>
                        )}
                        {m.badge && <span className="pill">{m.badge}</span>}
                        <span className={`pill ${fitClass}`}>{m.fitLabel}</span>
                        {m.installedLocally && (
                          <span className="pill pill-success">
                            <CheckCircle2 size={13} /> Downloaded
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="ram-bar-wrap">
                      <div className="ram-bar-meta">
                        <span>
                          Memory footprint: ~{m.estimatedPeakRamGb} GB of {system?.totalRamGb ?? 16} GB RAM
                        </span>
                        <span>{m.fitReason}</span>
                      </div>
                      <div className="ram-bar-track">
                        <div
                          className={`ram-bar-fill ${m.fit}`}
                          style={{ width: `${Math.min(100, m.ramUsagePercent)}%` }}
                        />
                      </div>
                    </div>

                    <div className="metrics-row">
                      <div className="metric-box">
                        <span>Speed (Apple Silicon)</span>
                        <strong>{m.tradeoffs.tokensPerSecM3}</strong>
                      </div>
                      <div className="metric-box">
                        <span>Download Size</span>
                        <strong>
                          {m.downloadSizeGb} GB
                          {m.shards.length > 1 ? ` (${m.shards.length} files)` : ''}
                        </strong>
                      </div>
                      <div className="metric-box">
                        <span>Architecture</span>
                        <strong>{m.tradeoffs.architecture}</strong>
                      </div>
                      <div className="metric-box">
                        <span>Quantization</span>
                        <strong>{m.tradeoffs.quantization}</strong>
                      </div>
                    </div>

                    <p style={{ margin: '10px 0 0', fontSize: '0.88rem', lineHeight: 1.5 }}>
                      <strong>Cost-Benefit Verdict:</strong> {m.tradeoffs.costBenefitSummary}
                    </p>

                    <div className="tradeoff-grid">
                      <div>
                        <strong style={{ fontSize: '0.82rem', color: 'var(--success)' }}>
                          Why choose this
                        </strong>
                        <ul className="tradeoff-list">
                          {m.tradeoffs.pros.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <strong style={{ fontSize: '0.82rem', color: 'var(--warning)' }}>
                          Trade-offs to know
                        </strong>
                        <ul className="tradeoff-list">
                          {m.tradeoffs.cons.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                      <a
                        href={m.huggingFaceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-ghost"
                        style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ExternalLink size={13} />
                        View on Hugging Face ({m.repoId})
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Min RAM</th>
                    <th>Speed</th>
                    <th>Quality</th>
                    <th>Battery / Quiet</th>
                    <th>Download</th>
                    <th>Best For</th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((m) => (
                    <tr key={m.id}>
                      <td>
                        <strong>{m.name}</strong>
                      </td>
                      <td>{m.minRamGb} GB</td>
                      <td title={`${m.tradeoffs.speedScore}/5`}>{scoreDots(m.tradeoffs.speedScore)}</td>
                      <td title={`${m.tradeoffs.qualityScore}/5`}>{scoreDots(m.tradeoffs.qualityScore)}</td>
                      <td title={`${m.tradeoffs.batteryScore}/5`}>{scoreDots(m.tradeoffs.batteryScore)}</td>
                      <td>{m.downloadSizeGb} GB</td>
                      <td>{m.tradeoffs.bestFor}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* STEP 3: RUNTIME ENGINE */}
        {step === 2 && (
          <section>
            <div className="section-header">
              <div>
                <h2 className="section-title">Choose your local AI engine</h2>
                <p className="section-desc">
                  Both run natively on Apple Silicon Metal GPUs and expose an OpenAI-compatible local
                  endpoint that OctopAI connects to automatically.
                </p>
              </div>
            </div>

            <div className="grid-2">
              <article
                className={`model-card ${runtime === 'lm-studio-bionic' ? 'selected' : ''}`}
                onClick={() => setRuntime('lm-studio-bionic')}
              >
                <div className="model-top">
                  <div>
                    <h3 className="model-name">LM Studio Bionic</h3>
                    <p className="model-tagline">Native macOS desktop app + local API server on port 1234.</p>
                  </div>
                  <span className="pill pill-accent">Recommended</span>
                </div>
                <ul className="tradeoff-list">
                  <li>Friendly Mac interface to browse, load, and chat with models visually</li>
                  <li>LLMSelfie downloads GGUFs straight into ~/.lmstudio/models so Bionic sees them immediately</li>
                  <li>Automatic Apple Metal GPU acceleration with zero flags to memorize</li>
                </ul>
                <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={actionBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRuntime('lm-studio-bionic');
                      void handleInstallRuntime();
                    }}
                  >
                    <Download size={15} />
                    {system?.runtimes.lmStudioBionic.installed
                      ? 'Re-install / Update Bionic'
                      : 'Install LM Studio Bionic'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={actionBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRuntime('lm-studio-bionic');
                      void handleStartServer();
                    }}
                  >
                    <Play size={15} />
                    Start Local Server (:1234)
                  </button>
                </div>
              </article>

              <article
                className={`model-card ${runtime === 'llama-cpp' ? 'selected' : ''}`}
                onClick={() => setRuntime('llama-cpp')}
              >
                <div className="model-top">
                  <div>
                    <h3 className="model-name">llama.cpp Metal Server</h3>
                    <p className="model-tagline">Ultra-lightweight headless fallback on port 8081.</p>
                  </div>
                  <span className="pill">Lightweight Fallback</span>
                </div>
                <ul className="tradeoff-list">
                  <li>Zero desktop UI overhead, freeing an extra ~300 MB of RAM on 16GB Macs</li>
                  <li>Installed in one click via Homebrew with Flash Attention and full Metal offload</li>
                  <li>Ideal for running silently in the background behind OctopAI</li>
                </ul>
                <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn"
                    disabled={actionBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRuntime('llama-cpp');
                      void handleInstallRuntime();
                    }}
                  >
                    <Terminal size={15} />
                    {system?.runtimes.llamaCpp.installed ? 'Update llama.cpp' : 'Install llama.cpp'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={actionBusy}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRuntime('llama-cpp');
                      void handleStartServer();
                    }}
                  >
                    <Server size={15} />
                    Start Metal Server (:8081)
                  </button>
                </div>
              </article>
            </div>

            {actionBanner && (
              <div className={`alert-banner ${actionBanner.kind}`} role="status">
                {actionBanner.text}
              </div>
            )}
          </section>
        )}

        {/* STEP 4: DOWNLOAD & WIRE OCTOPAI */}
        {step === 3 && (
          <section>
            <div className="section-header">
              <div>
                <h2 className="section-title">Download model &amp; connect OctopAI</h2>
                <p className="section-desc">
                  Downloads are resumable, verified, and saved directly into your LM Studio Bionic
                  models folder. Multi-part split GGUFs (like Qwen4-35B-A3B) are fetched automatically.
                </p>
              </div>
            </div>

            {selectedModel && (
              <div className="progress-box">
                <div className="model-top">
                  <div>
                    <h3 className="model-name">{selectedModel.name}</h3>
                    <p className="model-tagline">
                      Repo: <code>{selectedModel.repoId}</code> · {selectedModel.downloadSizeGb} GB
                      {selectedModel.shards.length > 1
                        ? ` (${selectedModel.shards.length} split GGUF shards)`
                        : ''}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    {activeDownload?.status === 'downloading' ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void cancelModelDownload(activeDownload.id)}
                      >
                        <X size={15} /> Cancel
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => void handleDownloadModel()}
                      >
                        <Download size={15} />
                        {selectedModel.installedLocally ? 'Verify / Re-download' : 'Download Model'}
                      </button>
                    )}
                  </div>
                </div>

                {activeDownload && (
                  <div style={{ marginTop: 14 }}>
                    <div className="ram-bar-meta">
                      <span>
                        {activeDownload.status === 'completed'
                          ? 'Download complete!'
                          : `File ${activeDownload.currentShardIndex}/${activeDownload.totalShards}: ${activeDownload.currentShardName}`}
                      </span>
                      <span>
                        {activeDownload.percent}% · {formatBytes(activeDownload.bytesDownloaded)} /{' '}
                        {formatBytes(activeDownload.totalBytes)} · {activeDownload.speedMbps} MB/s · ETA{' '}
                        {formatEta(activeDownload.etaSeconds)}
                      </span>
                    </div>
                    <div className="ram-bar-track">
                      <div
                        className="ram-bar-fill optimal"
                        style={{ width: `${activeDownload.percent}%` }}
                      />
                    </div>
                    {activeDownload.error && (
                      <div className="alert-banner err">{activeDownload.error}</div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="progress-box">
              <div className="model-top">
                <div>
                  <h3 className="model-name">
                    <Layers size={18} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                    Wire into OctopAI Automatically
                  </h3>
                  <p className="model-tagline">
                    Generates <code>~/.llmselfie/octopai_bionic.toml</code> with{' '}
                    <code>allow_private_upstreams = true</code> and a ready-to-use provider preset for{' '}
                    <code>{activeEndpoint}</code>.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={actionBusy || !selectedModel}
                  onClick={() => void handleConfigureOctopai()}
                >
                  <ShieldCheck size={16} />
                  Generate OctopAI Config
                </button>
              </div>

              {octopaiConfigPath && (
                <div style={{ marginTop: 14 }}>
                  <p style={{ margin: '0 0 8px', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    Start OctopAI with your new local Bionic config:
                  </p>
                  <pre className="code-block">
                    {`octopai-node --config ${octopaiConfigPath}`}
                  </pre>
                </div>
              )}
            </div>

            {actionBanner && (
              <div className={`alert-banner ${actionBanner.kind}`} role="status">
                {actionBanner.text}
              </div>
            )}
          </section>
        )}

        {/* STEP 5: TEST & LAUNCH */}
        {step === 4 && (
          <section>
            <div className="section-header">
              <div>
                <h2 className="section-title">Verify &amp; Launch Your Private AI</h2>
                <p className="section-desc">
                  Send a live test prompt to confirm your local model is answering on Apple Silicon
                  with zero cloud traffic, then open OctopAI Studio.
                </p>
              </div>
              <button type="button" className="btn" onClick={() => void refreshAll()}>
                <RefreshCw size={15} />
                Refresh Health
              </button>
            </div>

            <div className="grid-3">
              <div className="stat-card">
                <div className="stat-label">1. Selected Model</div>
                <p className="stat-value" style={{ fontSize: '1.05rem' }}>
                  {selectedModel?.name ?? 'None'}
                </p>
                <span className={`pill ${selectedModel?.installedLocally ? 'pill-success' : 'pill-warning'}`}>
                  {selectedModel?.installedLocally ? 'Ready on Disk' : 'Not Downloaded Yet'}
                </span>
              </div>

              <div className="stat-card">
                <div className="stat-label">2. Inference Server</div>
                <p className="stat-value" style={{ fontSize: '1.05rem' }}>
                  {activeEndpoint}
                </p>
                <span
                  className={`pill ${
                    (runtime === 'lm-studio-bionic'
                      ? system?.runtimes.lmStudioBionic.running
                      : system?.runtimes.llamaCpp.running)
                      ? 'pill-success'
                      : 'pill-warning'
                  }`}
                >
                  {(runtime === 'lm-studio-bionic'
                    ? system?.runtimes.lmStudioBionic.running
                    : system?.runtimes.llamaCpp.running)
                    ? 'Responding Live'
                    : 'Start Server in Step 3'}
                </span>
              </div>

              <div className="stat-card">
                <div className="stat-label">3. OctopAI Studio</div>
                <p className="stat-value" style={{ fontSize: '1.05rem' }}>
                  http://127.0.0.1:8080
                </p>
                <span className={`pill ${system?.runtimes.octopai.running ? 'pill-success' : 'pill-accent'}`}>
                  {system?.runtimes.octopai.running ? 'Online' : 'Ready to Boot'}
                </span>
              </div>
            </div>

            <div className="progress-box">
              <label htmlFor="test-prompt" style={{ display: 'block', fontWeight: 600, marginBottom: 8 }}>
                Live Local Model Check
              </label>
              <textarea
                id="test-prompt"
                className="chat-input"
                value={testPrompt}
                onChange={(e) => setTestPrompt(e.target.value)}
              />
              <div style={{ marginTop: 12, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={actionBusy}
                  onClick={() => void handleRunTestPrompt()}
                >
                  <Send size={15} />
                  {actionBusy ? 'Waiting for local model...' : 'Send Test Prompt'}
                </button>
                <a
                  href="http://127.0.0.1:8080"
                  target="_blank"
                  rel="noreferrer"
                  className="btn"
                >
                  <ExternalLink size={15} />
                  Open OctopAI Studio
                </a>
              </div>

              {testResult && (
                <div className={`alert-banner ${testResult.ok ? 'ok' : 'err'}`}>
                  {testResult.ok ? (
                    <>
                      <strong>
                        Local reply ({testResult.latencyMs} ms · {testResult.modelUsed}):
                      </strong>
                      <p style={{ margin: '6px 0 0' }}>{testResult.reply}</p>
                    </>
                  ) : (
                    <>
                      <strong>Could not reach local model:</strong> {testResult.error}
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        <footer className="wizard-footer">
          <button
            type="button"
            className="btn"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
          >
            <ArrowLeft size={16} /> Back
          </button>

          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Step {step + 1} of {STEPS.length}
          </span>

          {step < STEPS.length - 1 ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            >
              Continue <ArrowRight size={16} />
            </button>
          ) : (
            <a href="http://127.0.0.1:8080" target="_blank" rel="noreferrer" className="btn btn-primary">
              Open OctopAI Studio <ExternalLink size={16} />
            </a>
          )}
        </footer>
      </main>

      {/* Native accessible modal dialog with light dismiss (Modern Web Guidance) */}
      <dialog
        ref={dialogRef}
        className="info-dialog"
        aria-labelledby="guide-title"
        onClick={(e) => {
          if (e.target === dialogRef.current) closeGuide();
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h2 id="guide-title" style={{ margin: 0, fontSize: '1.2rem' }}>
            Plain-English Guide to Local AI on Mac
          </h2>
          <button type="button" className="btn btn-ghost" onClick={closeGuide} aria-label="Close guide">
            <X size={18} />
          </button>
        </div>

        <p style={{ lineHeight: 1.6, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          <strong>What is an &ldquo;abliterated&rdquo; or uncensored model?</strong> Standard AI models
          sometimes refuse benign research, creative writing, or sensitive topics due to overly broad
          refusal filters. Abliteration gently removes that refusal direction from the model&apos;s
          weights while preserving its reasoning ability, so it answers your private prompts directly on
          your own laptop.
        </p>

        <p style={{ lineHeight: 1.6, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          <strong>Why does Mac RAM matter so much?</strong> Apple Silicon shares Unified Memory
          between macOS, your apps, and the AI GPU. A good rule of thumb is keeping total AI memory under
          ~72% of your RAM:
        </p>

        <ul className="tradeoff-list" style={{ marginBottom: 16 }}>
          <li>
            <strong>16 GB MacBook Pro:</strong> 8B to 12B models (like Qwen3.5 9B or Gemma 4 12B) fly at
            25–50 words/sec while leaving room for Safari, Slack, and OctopAI.
          </li>
          <li>
            <strong>24 GB+ Mac:</strong> Unlocks <strong>Qwen4 35B-A3B (GSQ-RCO IQ3_XXS)</strong>, a
            35-billion-parameter Mixture-of-Experts model that only activates 3B parameters per word, giving
            you flagship intelligence at lightning speed.
          </li>
        </ul>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={closeGuide}>
            Got it
          </button>
        </div>
      </dialog>
    </div>
  );
}
