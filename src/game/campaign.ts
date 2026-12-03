import type { BossId } from '../bosses/index.ts';
import { defaultStore, readFile, SAVE_KEY, type SaveFile } from './save.ts';
import type { Progress } from './progress.ts';

export function campaignSaves(): SaveFile {
  try { return readFile(defaultStore()?.getItem(SAVE_KEY) ?? null).file; }
  catch { return readFile(null).file; }
}

export function unlockedReplays(file: SaveFile): Set<string> {
  return new Set(file.slots.flatMap(slot => slot?.burned ?? []));
}

export function recordCampaignVictory(p: Progress, boss: BossId): boolean {
  if (p.burned.includes(boss)) return false;
  p.burned.push(boss);
  if (boss === 'king') p.at = { region: 'ghats', shrine: '' };
  if (boss === 'river') {
    p.at = { region: 'ghats', shrine: 'ghats-lantern-shrine' };
    if (!p.shrines.includes(p.at.shrine)) p.shrines.push(p.at.shrine);
  }
  if (boss === 'hours') {
    p.flags['campaign:complete'] = true;
    p.at = { region: 'hub', shrine: '' };
  }
  return true;
}
