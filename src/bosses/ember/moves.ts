import type { Strike } from '../../boss/strike.ts';

interface Move {
  strike: Strike;
  duration: number;
  range: number;
}

export const ECHO_CYCLE = ['crown', 'crossing', 'vigil', 'procession'] as const;
export type Echo = typeof ECHO_CYCLE[number];
export const EMBER_MOVES: Record<string, Move> = {
  crown: { range: 4.8, duration: 2.24, strike: { kind: 'white', cue: .36, t: [1.04, 1.19], dmg: 15, mark: 'cleaver', arc: [4.8, 106], low: true } },
  crossing: { range: 13, duration: 2.60, strike: { kind: 'ground', cue: .43, t: [1.54, 1.68], dmg: 18, mark: 'cleaver', down: true, zones: [{ shape: 'line', at: 'self', len: 13.8, half: 1.24, delay: 1.13 }] } },
  vigil: { range: 16, duration: 2.72, strike: { kind: 'ground', cue: .46, t: [1.59, 1.73], dmg: 18, mark: 'head', zones: [{ shape: 'circle', at: 'mark', r: 2.95, delay: 1.15 }] } },
  procession: { range: 6.2, duration: 2.46, strike: { kind: 'red', cue: .43, t: [1.17, 1.36], dmg: 22, mark: 'handL', box: [5.65, 1.07], down: true } },
  fan: { range: 5.7, duration: 2.18, strike: { kind: 'white', cue: .38, t: [1.03, 1.2], dmg: 17, mark: 'cleaver', arc: [5.8, 116] } },
  eclipse: { range: 13, duration: 2.35, strike: { kind: 'ground', cue: .46, t: [1.59, 1.75], dmg: 20, mark: 'head', zones: [{ shape: 'circle', at: 'self', r: 10.4, inner: 3.15, delay: 1.15 }] } },
  spindle: { range: 14, duration: 3.09, strike: { kind: 'ground', cue: .43, t: [1.34, 1.47], dmg: 18, mark: 'cleaver', zones: [{ shape: 'sweep', at: 'self', yaw: -.7, len: 14, half: .90, inner: 2.25, delay: .93, spin: 1.4, dur: .85 }] } },
  draw: { range: 5.3, duration: 2.69, strike: { kind: 'red', cue: .52, t: [1.24, 1.41], dmg: 0, mark: 'handL', box: [5.25, 1.02], seize: 'draw' } },
};

export const ease = (from: number, to: number, at: number) => {
  const u = Math.max(0, Math.min(1, (at - from) / (to - from)));
  return u * u * (3 - 2 * u);
};
