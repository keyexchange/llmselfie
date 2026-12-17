import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { DownloadJob, ModelEntry } from './types.js';

export class DownloadManager extends EventEmitter {
  private jobs = new Map<string, DownloadJob>();
  private controllers = new Map<string, AbortController>();

  public listJobs(): DownloadJob[] {
    return Array.from(this.jobs.values()).sort((a, b) =>
      b.startedAt.localeCompare(a.startedAt)
    );
  }

  public getJob(id: string): DownloadJob | undefined {
    return this.jobs.get(id);
  }

  public cancelJob(id: string): boolean {
    const controller = this.controllers.get(id);
    const job = this.jobs.get(id);
    if (!controller || !job) return false;
    controller.abort();
    job.status = 'cancelled';
    job.updatedAt = new Date().toISOString();
    this.emit('update', { ...job });
    this.controllers.delete(id);
    return true;
  }

  public startDownload(model: ModelEntry, customBaseDir?: string): DownloadJob {
    // If an active download for this model is already running, return it
    for (const existing of this.jobs.values()) {
      if (existing.modelId === model.id && (existing.status === 'downloading' || existing.status === 'queued')) {
        return existing;
      }
    }

    const baseDir = customBaseDir || path.join(os.homedir(), '.lmstudio', 'models');
    const safeSegments = model.repoId.split('/').filter((s) => s && s !== '..' && s !== '.');
    const destinationDir = path.join(baseDir, ...safeSegments);

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const estimatedTotalBytes = Math.round(model.downloadSizeGb * 1024 ** 3);

    const job: DownloadJob = {
      id,
      modelId: model.id,
      modelName: model.name,
      status: 'queued',
      currentShardIndex: 0,
      totalShards: model.shards.length,
      currentShardName: model.shards[0]?.filename ?? model.primaryFile,
      bytesDownloaded: 0,
      totalBytes: estimatedTotalBytes,
      percent: 0,
      speedMbps: 0,
      etaSeconds: null,
      destinationDir,
      startedAt: now,
      updatedAt: now,
    };

    const controller = new AbortController();
    this.jobs.set(id, job);
    this.controllers.set(id, controller);
    this.emit('update', { ...job });

    void this.runDownload(job, model, controller.signal);
    return job;
  }

  private async resolveShardUrl(
    repoId: string,
    expectedFilename: string,
    signal: AbortSignal
  ): Promise<{ url: string; filename: string }> {
    const directUrl = `https://huggingface.co/${repoId}/resolve/main/${encodeURIComponent(expectedFilename)}?download=true`;
    try {
      const head = await fetch(directUrl, { method: 'HEAD', redirect: 'follow', signal });
      if (head.ok) {
        return { url: directUrl, filename: expectedFilename };
      }
    } catch {
      // Fall through to HF Hub tree lookup
    }

    // Fallback: query HF API tree for case-insensitive or quant-matching GGUF filename
    const treeUrl = `https://huggingface.co/api/models/${repoId}/tree/main`;
    const treeRes = await fetch(treeUrl, { signal });
    if (treeRes.ok) {
      const entries = (await treeRes.json()) as Array<{ path?: string; type?: string }>;
      const ggufs = entries
        .filter((e) => e.type === 'file' && typeof e.path === 'string' && e.path.toLowerCase().endsWith('.gguf'))
        .map((e) => e.path as string);

      const exactCi = ggufs.find((f) => f.toLowerCase() === expectedFilename.toLowerCase());
      if (exactCi) {
        return {
          url: `https://huggingface.co/${repoId}/resolve/main/${encodeURIComponent(exactCi)}?download=true`,
          filename: exactCi,
        };
      }

      // Match by quant tag (e.g. Q4_K_M or IQ3_XXS)
      const quantMatch = expectedFilename.match(/(IQ\d_[A-Z]+|Q\d_K_[A-Z]+|Q\d_K)/i)?.[1];
      if (quantMatch) {
        const candidate = ggufs.find((f) => f.toLowerCase().includes(quantMatch.toLowerCase()));
        if (candidate) {
          return {
            url: `https://huggingface.co/${repoId}/resolve/main/${encodeURIComponent(candidate)}?download=true`,
            filename: candidate,
          };
        }
      }
    }

    return { url: directUrl, filename: expectedFilename };
  }

  private async runDownload(job: DownloadJob, model: ModelEntry, signal: AbortSignal): Promise<void> {
    try {
      fs.mkdirSync(job.destinationDir, { recursive: true });
      job.status = 'downloading';
      this.emit('update', { ...job });

      let completedPriorBytes = 0;
      const startTimeMs = Date.now();
      let sessionBytes = 0;

      for (let i = 0; i < model.shards.length; i++) {
        if (signal.aborted) return;
        const shard = model.shards[i];
        job.currentShardIndex = i + 1;
        job.currentShardName = shard.filename;

        const resolved = await this.resolveShardUrl(model.repoId, shard.filename, signal);
        const destFile = path.join(job.destinationDir, path.basename(resolved.filename));
        const partFile = `${destFile}.part`;

        // Skip if already fully downloaded
        if (fs.existsSync(destFile) && fs.statSync(destFile).size > 1024 * 1024) {
          completedPriorBytes += fs.statSync(destFile).size;
          job.bytesDownloaded = completedPriorBytes;
          job.percent = Math.min(99, Math.round((job.bytesDownloaded / Math.max(1, job.totalBytes)) * 100));
          job.updatedAt = new Date().toISOString();
          this.emit('update', { ...job });
          continue;
        }

        const existingPartBytes = fs.existsSync(partFile) ? fs.statSync(partFile).size : 0;
        const headers: Record<string, string> = {
          'User-Agent': 'LLMSelfie/1.0.0 (https://github.com/keyexchange/llmselfie)',
        };
        if (existingPartBytes > 0) {
          headers.Range = `bytes=${existingPartBytes}-`;
        }

        const res = await fetch(resolved.url, { headers, redirect: 'follow', signal });
        if (!res.ok && res.status !== 206) {
          throw new Error(`Hugging Face returned HTTP ${res.status} for ${resolved.filename}`);
        }

        const isResumed = res.status === 206;
        const contentLength = Number(res.headers.get('content-length') || 0);
        const shardTotal = isResumed ? existingPartBytes + contentLength : contentLength;

        if (shardTotal > 0 && model.shards.length === 1) {
          job.totalBytes = shardTotal;
        }

        const writeStream = fs.createWriteStream(partFile, {
          flags: isResumed ? 'a' : 'w',
        });

        let shardBytes = isResumed ? existingPartBytes : 0;
        let lastEmitMs = 0;

        if (!res.body) {
          throw new Error(`Empty response body for ${resolved.filename}`);
        }

        const nodeReadable = Readable.fromWeb(res.body as unknown as import('node:stream/web').ReadableStream);

        await new Promise<void>((resolve, reject) => {
          const onAbort = () => {
            nodeReadable.destroy();
            writeStream.destroy();
            reject(new Error('Download cancelled'));
          };
          signal.addEventListener('abort', onAbort, { once: true });

          nodeReadable.on('data', (chunk: Buffer) => {
            shardBytes += chunk.length;
            sessionBytes += chunk.length;
            const nowMs = Date.now();
            if (nowMs - lastEmitMs >= 300) {
              lastEmitMs = nowMs;
              const elapsedSec = Math.max(0.2, (nowMs - startTimeMs) / 1000);
              const bytesPerSec = sessionBytes / elapsedSec;
              job.bytesDownloaded = completedPriorBytes + shardBytes;
              job.totalBytes = Math.max(job.totalBytes, job.bytesDownloaded);
              job.percent = Math.min(99, Math.round((job.bytesDownloaded / Math.max(1, job.totalBytes)) * 100));
              job.speedMbps = Number((bytesPerSec / (1024 * 1024)).toFixed(1));
              const remaining = Math.max(0, job.totalBytes - job.bytesDownloaded);
              job.etaSeconds = bytesPerSec > 0 ? Math.round(remaining / bytesPerSec) : null;
              job.updatedAt = new Date().toISOString();
              this.emit('update', { ...job });
            }
          });

          nodeReadable.on('error', (err) => {
            signal.removeEventListener('abort', onAbort);
            writeStream.destroy();
            reject(err);
          });

          writeStream.on('error', (err) => {
            signal.removeEventListener('abort', onAbort);
            nodeReadable.destroy();
            reject(err);
          });

          writeStream.on('finish', () => {
            signal.removeEventListener('abort', onAbort);
            resolve();
          });

          nodeReadable.pipe(writeStream);
        });

        fs.renameSync(partFile, destFile);
        completedPriorBytes += shardBytes;
      }

      job.status = 'verifying';
      job.updatedAt = new Date().toISOString();
      this.emit('update', { ...job });

      job.status = 'completed';
      job.percent = 100;
      job.etaSeconds = 0;
      job.updatedAt = new Date().toISOString();
      this.emit('update', { ...job });
    } catch (err) {
      if (signal.aborted) {
        job.status = 'cancelled';
      } else {
        job.status = 'error';
        job.error = err instanceof Error ? err.message : String(err);
      }
      job.updatedAt = new Date().toISOString();
      this.emit('update', { ...job });
    } finally {
      this.controllers.delete(job.id);
    }
  }
}
