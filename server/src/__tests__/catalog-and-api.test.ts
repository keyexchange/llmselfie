import { describe, expect, it } from 'vitest';
import { evaluateModelsForRam, MODEL_CATALOG } from '../catalog.js';
import { generateOctopaiConfigToml } from '../pipeline.js';

describe('LLMSelfie RAM Model Advisor', () => {
  it('recommends Qwen4-35B-A3B GSQ-RCO IQ3_XXS as top pick on 24GB+ Macs', () => {
    const models24 = evaluateModelsForRam(24);
    expect(models24[0].id).toBe('qwen4-35b-a3b-gsq-rco-iq3-xxs');
    expect(models24[0].isTopPickForSystem).toBe(true);
    expect(models24[0].fit).toBe('optimal');
    expect(models24[0].primaryFile).toBe('Qwen4-35B-A3B-GSQ-RCO-IQ3_XXS-00001-of-00002.gguf');
    expect(models24[0].shards).toHaveLength(2);
    expect(models24[0].repoId).toBe('ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF');
  });

  it('marks Qwen4-35B-A3B incompatible on 16GB Macs and picks Qwen3.5 9B Abliterated as top pick', () => {
    const models16 = evaluateModelsForRam(16);
    expect(models16[0].id).toBe('qwen35-9b-abliterated-q4km');
    expect(models16[0].isTopPickForSystem).toBe(true);
    expect(models16[0].fit).toBe('optimal');

    const qwen4 = models16.find((m) => m.id === 'qwen4-35b-a3b-gsq-rco-iq3-xxs');
    expect(qwen4?.fit).toBe('incompatible');
    expect(qwen4?.isTopPickForSystem).toBe(false);
  });

  it('recommends Llama 3.1 8B Abliterated on 8GB Macs', () => {
    const models8 = evaluateModelsForRam(8);
    expect(models8[0].id).toBe('llama31-8b-abliterated-q4km');
    expect(models8[0].isTopPickForSystem).toBe(true);
  });

  it('includes complete cost-benefit trade-off data for every catalog model', () => {
    for (const model of MODEL_CATALOG) {
      expect(model.tradeoffs.pros.length).toBeGreaterThan(0);
      expect(model.tradeoffs.cons.length).toBeGreaterThan(0);
      expect(model.tradeoffs.costBenefitSummary.length).toBeGreaterThan(20);
      expect(model.shards.length).toBeGreaterThan(0);
    }
  });
});

describe('OctopAI local pipeline config generator', () => {
  it('enables allow_private_upstreams = true so OctopAI can reach local LM Studio Bionic', () => {
    const toml = generateOctopaiConfigToml({
      runtime: 'lm-studio-bionic',
      endpointUrl: 'http://127.0.0.1:1234/v1',
      modelName: 'Qwen3.5 9B Abliterated (Q4_K_M)',
      dataDir: '/tmp/octopai-data',
    });

    expect(toml).toContain('allow_private_upstreams = true');
    expect(toml).toContain('http://127.0.0.1:1234/v1');
    expect(toml).toContain('bind = "127.0.0.1:8080"');
  });
});
