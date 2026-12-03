import type { BossId } from '../bosses/index.ts';

/** During the campaign, victory at court opens the river road. Boarding the ferry always visits its owner. */
export function gateDestination(gate: string, burned: readonly string[]): BossId | 'ghats' {
  if (gate === 'river') return 'river';
  if (!burned.includes('king')) return 'king';
  return burned.includes('river') ? 'hours' : 'ghats';
}
