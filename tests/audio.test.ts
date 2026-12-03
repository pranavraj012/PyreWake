import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { LIST } from '../src/audio/tracks.ts';
import { MUSIC, dangerDuck } from '../src/audio/score.ts';

const music = (n: string) => fileURLToPath(new URL(`../public/music/${n}.mp3`, import.meta.url));

describe('world audio (module K)', () => {
  it('every recorded piece in the track list has its file in public/music', () => {
    for (const n of Object.keys(LIST)) expect(existsSync(music(n)), n).toBe(true);
  });

  it('every mood that names a recorded piece names one the track list knows', () => {
    for (const [mood, m] of Object.entries(MUSIC)) if (m) for (const n of ([] as string[]).concat(m[0])) expect(LIST[n as keyof typeof LIST], mood).toBeDefined();
  });

  it('the region and hub moods are driven by their own pieces', () => {
    expect(MUSIC.region?.[0]).toBe('region');
    expect(MUSIC.hub?.[0]).toBe('hub');
  });

  it('the new chapter has three distinct licensed files with loop points inside the decoded audio', () => {
    const credits = JSON.parse(readFileSync(new URL('../public/music/chapter-credits.json', import.meta.url), 'utf8'));
    const hashes = new Set<string>();
    for (const n of ['burning', 'unburned', 'procession'] as const) {
      const row = credits.find((r: { id: string }) => r.id === n);
      expect(MUSIC[n]?.[0]).toBe(n);
      expect(row.licence).toBe('CC0-1.0');
      const hash = createHash('sha256').update(readFileSync(music(n))).digest('hex');
      expect(hash).toBe(row.shippedSha256); hashes.add(hash);
      expect(LIST[n].end).toBeLessThan(row.duration);
      expect(LIST[n].from).toBeLessThan(LIST[n].end - LIST[n].xf);
      expect(LIST[n].xf).toBeGreaterThan(0);
    }
    expect(hashes.size).toBe(3);
    expect(MUSIC.burning![1]).toBeLessThan(MUSIC.unburned![1]);
    expect(MUSIC.procession![1]).toBeGreaterThan(MUSIC.unburned![1]);
  });

  it('danger leaves the piece untouched when off, and drops it at most by under half', () => {
    expect(dangerDuck(0)).toBe(1);
    expect(dangerDuck(1)).toBeCloseTo(0.55, 5);
    expect(dangerDuck(-3)).toBe(1);
    expect(dangerDuck(9)).toBeCloseTo(0.55, 5);
  });
});
