import { describe, expect, it } from 'vitest';
import { recordCampaignVictory, unlockedReplays } from '../src/game/campaign.ts';
import { fresh } from '../src/game/progress.ts';
import { encodeFile, readFile } from '../src/game/save.ts';
import { REGIONS } from '../src/ui/meta/metaScript.ts';
import { HILL_ROAD } from '../src/world/regions/hillRoad.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { gateDestination } from '../src/world/ferryPassage.ts';

describe('campaign victories and replays', () => {
  it('lists the Hill Road and home shrines under their saved region IDs', () => {
    for (const region of [HILL_ROAD, HUB]) {
      expect(Object.values(region.reaches).some(r => r.entities.some(e => e.kind === 'shrine'))).toBe(true);
      expect(REGIONS[region.id]).toBeTruthy();
    }
  });
  it('advances each checkpoint once, then records the completed journey', () => {
    const slot = fresh();
    expect(recordCampaignVictory(slot, 'king')).toBe(true);
    expect(slot.at).toEqual({ region: 'ghats', shrine: '' });
    expect(recordCampaignVictory(slot, 'river')).toBe(true);
    expect(slot.at).toEqual({ region: 'hill-road', shrine: '' });
    expect(recordCampaignVictory(slot, 'king')).toBe(false);
    expect(slot.at.region).toBe('hill-road');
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

  it('keeps the Hill Road discoveries and loadout when the Sister is burned and the save reloads', () => {
    const slot = fresh();
    slot.burned = ['king', 'river'];
    slot.at = { region: 'hill-road', shrine: 'hill-sick-house-shrine' };
    slot.shrines = ['hill-sick-house-shrine'];
    slot.kauri = 137; slot.iron = 2; slot.beads = 1;
    slot.flags['taken:hill-overlook-kauri'] = true;
    slot.weapon.level = 4;
    slot.equipped = ['brand', 'sunder'];
    expect(gateDestination('hours', slot.burned)).toBe('hours');
    recordCampaignVictory(slot, 'hours');
    const { file } = readFile(null);
    file.slots[1] = slot; file.active = 1;
    const restored = readFile(encodeFile(file)).file;
    expect(restored.active).toBe(1);
    expect(restored.slots[1]).toEqual(slot);
    expect(restored.slots[0]).toBeNull();
    expect(gateDestination('hours', restored.slots[1]!.burned)).toBe('hub');
    expect(recordCampaignVictory(restored.slots[1]!, 'hours')).toBe(false);
    expect(restored.slots[1]!.kauri).toBe(137);
  });
});
