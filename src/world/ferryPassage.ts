import type { BossId } from '../bosses/index.ts';

/** Once a boss falls, this exit carries a campaign onward. Rematches live at the title. */
export function gateDestination(gate: string, burned: readonly string[]): BossId | 'ghats' | 'hill-road' | 'hub' | null {
  if (gate === 'ember') return burned.includes('ember') ? 'hub' : 'ember';
  if (gate === 'unburned') return burned.includes('unburned') ? 'hub' : 'unburned';
  if (gate === 'hours') return burned.includes('hours') ? 'hub' : 'hours';
  if (gate === 'river') return burned.includes('river') ? 'hill-road' : 'river';
  if (gate === 'king') return burned.includes('king') ? 'ghats' : 'king';
  return null;
}
