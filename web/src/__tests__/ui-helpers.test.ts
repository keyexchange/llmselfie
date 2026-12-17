import { describe, expect, it } from 'vitest';
import { formatBytes, formatEta, scoreDots } from '../App';

describe('LLMSelfie UI formatters', () => {
  it('formats byte sizes clearly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1024 * 1024 * 512)).toBe('512.00 MB');
    expect(formatBytes(1024 ** 3 * 5.6)).toBe('5.60 GB');
  });

  it('formats ETA seconds', () => {
    expect(formatEta(null)).toBe('Calculating...');
    expect(formatEta(0)).toBe('Done');
    expect(formatEta(45)).toBe('45s');
    expect(formatEta(125)).toBe('2m 5s');
  });

  it('renders 5-dot rating indicators', () => {
    expect(scoreDots(5)).toBe('●●●●●');
    expect(scoreDots(3)).toBe('●●●○○');
  });
});
