import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { evaluateModelsForRam, getModelById } from './catalog.js';
import { DownloadManager } from './downloader.js';
import { inspectSystem } from './hardware.js';
import {
  installRuntime,
  startLocalServer,
  testLocalCompletion,
  writeOctopaiPipelineConfig,
} from './pipeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const downloadSchema = z.object({
  modelId: z.string().min(1).max(128),
});

const runtimeActionSchema = z.object({
  runtime: z.enum(['lm-studio-bionic', 'llama-cpp']),
  modelId: z.string().min(1).max(128).optional(),
});

const octopaiConfigSchema = z.object({
  runtime: z.enum(['lm-studio-bionic', 'llama-cpp']),
  modelId: z.string().min(1).max(128),
});

const testPromptSchema = z.object({
  endpointUrl: z.string().url(),
  prompt: z.string().min(1).max(1000),
  modelId: z.string().max(256).optional(),
});

export function createApp(downloadManager = new DownloadManager()) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Enterprise security headers + strict loopback Origin check on mutating requests
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
    );

    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      const origin = req.headers.origin;
      if (origin) {
        try {
          const parsed = new URL(origin);
          if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
            res.status(403).json({ error: 'Cross-origin writes are blocked for security.' });
            return;
          }
        } catch {
          res.status(403).json({ error: 'Invalid Origin header.' });
          return;
        }
      }
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'llmselfie', version: '1.0.0' });
  });

  app.get('/api/system', async (req, res) => {
    const simParam = req.query.simulateRamGb ? Number(req.query.simulateRamGb) : undefined;
    const profile = await inspectSystem(simParam);
    res.json(profile);
  });

  app.get('/api/models', async (req, res) => {
    const simParam = req.query.simulateRamGb ? Number(req.query.simulateRamGb) : undefined;
    const profile = await inspectSystem(simParam);
    const models = evaluateModelsForRam(profile.totalRamGb, profile.lmStudioModelsDir);
    res.json({
      totalRamGb: profile.totalRamGb,
      recommendedUsableRamGb: profile.recommendedUsableRamGb,
      models,
    });
  });

  app.get('/api/downloads', (_req, res) => {
    res.json({ jobs: downloadManager.listJobs() });
  });

  app.post('/api/downloads', (req, res) => {
    const parsed = downloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid modelId.', issues: parsed.error.issues });
      return;
    }
    const model = getModelById(parsed.data.modelId);
    if (!model) {
      res.status(404).json({ error: 'Model not found in catalog.' });
      return;
    }
    const job = downloadManager.startDownload(model);
    res.status(202).json({ job });
  });

  app.post('/api/downloads/:id/cancel', (req, res) => {
    const cancelled = downloadManager.cancelJob(req.params.id);
    if (!cancelled) {
      res.status(404).json({ error: 'Active download job not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Live SSE progress stream for downloads
  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'snapshot', jobs: downloadManager.listJobs() })}\n\n`);

    const onUpdate = (job: unknown) => {
      res.write(`data: ${JSON.stringify({ type: 'download', job })}\n\n`);
    };

    const heartbeat = setInterval(() => {
      res.write(`: keepalive\n\n`);
    }, 20_000);

    downloadManager.on('update', onUpdate);
    req.on('close', () => {
      clearInterval(heartbeat);
      downloadManager.off('update', onUpdate);
    });
  });

  app.post('/api/runtime/install', async (req, res) => {
    const parsed = runtimeActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid runtime selection.' });
      return;
    }
    const result = await installRuntime(parsed.data.runtime);
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/runtime/start', async (req, res) => {
    const parsed = runtimeActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid runtime selection.' });
      return;
    }
    const model = parsed.data.modelId ? getModelById(parsed.data.modelId) : undefined;
    const result = await startLocalServer(parsed.data.runtime, model);
    res.status(result.ok ? 200 : 400).json(result);
  });

  app.post('/api/octopai/configure', async (req, res) => {
    const parsed = octopaiConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid OctopAI configuration request.' });
      return;
    }
    const model = getModelById(parsed.data.modelId);
    if (!model) {
      res.status(404).json({ error: 'Model not found.' });
      return;
    }
    const result = await writeOctopaiPipelineConfig(parsed.data.runtime, model);
    res.json(result);
  });

  app.post('/api/test-prompt', async (req, res) => {
    const parsed = testPromptSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid test prompt payload.' });
      return;
    }
    const result = await testLocalCompletion(
      parsed.data.endpointUrl,
      parsed.data.prompt,
      parsed.data.modelId
    );
    res.status(result.ok ? 200 : 502).json(result);
  });

  // Serve built React SPA when present
  const webDistDir = path.resolve(__dirname, '..', '..', 'web', 'dist');
  if (fs.existsSync(webDistDir)) {
    app.use(express.static(webDistDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(webDistDir, 'index.html'));
    });
  }

  return app;
}
