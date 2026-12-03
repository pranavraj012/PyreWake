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

/** Old builds marked three bosses complete. The journey ends only when all five pyres burn. */
export function campaignComplete(p: Pick<Progress, 'burned'>): boolean {
  return ['king', 'river', 'hours', 'unburned', 'ember'].every(id => p.burned.includes(id));
}

export function recordCampaignVictory(p: Progress, boss: BossId): boolean {
  if (!campaignComplete(p)) delete p.flags['campaign:complete'];
  if (p.burned.includes(boss)) { if (campaignComplete(p)) p.flags['campaign:complete'] = true; return false; }
  p.burned.push(boss);
  if (boss === 'king') p.at = { region: 'ghats', shrine: '' };
  if (boss === 'river') p.at = { region: 'hill-road', shrine: '' };
  if (boss === 'hours' || boss === 'unburned' || boss === 'ember') {
    p.at = { region: 'hub', shrine: '' };
  }
  if (campaignComplete(p)) p.flags['campaign:complete'] = true;
  return true;
}
