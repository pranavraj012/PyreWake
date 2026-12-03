import type { BossId } from '../bosses/index.ts';

/** Campaign gates advance through the chapters. Rematches are started at the title. */
export function gateDestination(gate: string, burned: readonly string[]): BossId | 'ghats' | null {
  if (gate === 'river' && !burned.includes('river')) return 'river';
  if (!burned.includes('king')) return 'king';
  if (!burned.includes('river')) return 'ghats';
  return burned.includes('hours') ? null : 'hours';
}
