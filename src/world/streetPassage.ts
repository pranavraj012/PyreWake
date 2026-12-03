import type { Progress } from '../game/progress.ts';
import type { Exit } from './reach.ts';

/** Story gates survive rest and reload; a cleared boss never traps the return journey. */
export function streetPassageLock(exit: Pick<Exit, 'id' | 'boss'>, p: Pick<Progress, 'burned' | 'flags'>): 'hours' | 'herald' | null {
  if (exit.id === 'to-burning-street' && !p.burned.includes('hours')) return 'hours';
  if (exit.boss === 'unburned' && !p.flags['street-herald'] && !p.burned.includes('unburned')) return 'herald';
  return null;
}
