import { describe, expect, it } from 'vitest';
import { recordCampaignVictory, unlockedReplays } from '../src/game/campaign.ts';
import { fresh } from '../src/game/progress.ts';
import { readFile } from '../src/game/save.ts';

describe('campaign victories and replays', () => {
  it('advances each checkpoint once, then records the completed journey', () => {
    const slot = fresh();
    expect(recordCampaignVictory(slot, 'king')).toBe(true);
    expect(slot.at).toEqual({ region: 'ghats', shrine: '' });
    expect(recordCampaignVictory(slot, 'river')).toBe(true);
    expect(slot.at).toEqual({ region: 'ghats', shrine: 'ghats-lantern-shrine' });
    expect(slot.shrines).toContain('ghats-lantern-shrine');
    expect(recordCampaignVictory(slot, 'king')).toBe(false);
    expect(slot.at.shrine).toBe('ghats-lantern-shrine');
    expect(recordCampaignVictory(slot, 'hours')).toBe(true);
    expect(slot.at.region).toBe('hub');
    expect(slot.flags['campaign:complete']).toBe(true);
    expect(slot.burned).toEqual(['king', 'river', 'hours']);
  });

  it('unlocks rematches across occupied slots', () => {
    const { file } = readFile(null);
    const first = fresh(), second = fresh();
    recordCampaignVictory(first, 'king');
    recordCampaignVictory(second, 'river');
    file.slots[0] = first;
    file.slots[1] = second;
    expect(unlockedReplays(file)).toEqual(new Set(['king', 'river']));
  });
});
