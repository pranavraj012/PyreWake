import { BOSS, type Progress } from '../game/progress.ts';
import type { Exit } from './reach.ts';

export const EMBER_PREREQUISITES = [BOSS.king, BOSS.ferryman, BOSS.sister, BOSS.unburned] as const;

/** Both the south road and the final boss gate require the four earlier releases. */
export function emberPassageLock(exit: Pick<Exit, 'id' | 'boss'>, p: Pick<Progress, 'burned'>): boolean {
  return (exit.id === 'to-into-pyre' || exit.boss === BOSS.ember) && EMBER_PREREQUISITES.some(boss => !p.burned.includes(boss));
}
