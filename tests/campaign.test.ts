import { describe, expect, it } from 'vitest';
import { campaignComplete, recordCampaignVictory, unlockedReplays } from '../src/game/campaign.ts';
import { fresh } from '../src/game/progress.ts';
import { encodeFile, readFile } from '../src/game/save.ts';
import { REGIONS } from '../src/ui/meta/metaScript.ts';
import { HILL_ROAD } from '../src/world/regions/hillRoad.ts';
import { BURNING_STREET } from '../src/world/regions/burningStreet.ts';
import { HUB } from '../src/world/regions/hub.ts';
import { gateDestination } from '../src/world/ferryPassage.ts';

describe('campaign victories and replays', () => {
  it('lists the Hill Road and home shrines under their saved region IDs', () => {
    for (const region of [HILL_ROAD, BURNING_STREET, HUB]) {
      expect(Object.values(region.reaches).some(r => r.entities.some(e => e.kind === 'shrine'))).toBe(true);
      expect(REGIONS[region.id]).toBeTruthy();
    }
  });
  it('advances each checkpoint once without calling four pyres the end of the campaign', () => {
    const slot = fresh();
    expect(recordCampaignVictory(slot, 'king')).toBe(true);
    expect(slot.at).toEqual({ region: 'ghats', shrine: '' });
    expect(recordCampaignVictory(slot, 'river')).toBe(true);
    expect(slot.at).toEqual({ region: 'hill-road', shrine: '' });
    expect(recordCampaignVictory(slot, 'king')).toBe(false);
    expect(slot.at.region).toBe('hill-road');
    expect(recordCampaignVictory(slot, 'hours')).toBe(true);
    expect(slot.at.region).toBe('hub');
    expect(slot.flags['campaign:complete']).not.toBe(true);
    expect(slot.burned).toEqual(['king', 'river', 'hours']);
    expect(recordCampaignVictory(slot, 'unburned')).toBe(true);
    expect(slot.at.region).toBe('hub');
    expect(campaignComplete(slot)).toBe(false);
    expect(gateDestination('unburned', slot.burned)).toBe('hub');
    expect(recordCampaignVictory(slot, 'unburned')).toBe(false);
    expect(slot.burned).toEqual(['king', 'river', 'hours', 'unburned']);
  });

  it('keeps an old three-boss save playable and its inventory intact', () => {
    const slot = fresh(); slot.burned = ['king', 'river', 'hours'];
    slot.flags['campaign:complete'] = true; slot.kauri = 83; slot.iron = 4;
    slot.at = { region: 'hub', shrine: 'hub-pyre' };
    const { file } = readFile(null); file.slots[0] = slot;
    const loaded = readFile(encodeFile(file)).file.slots[0]!;
    expect(campaignComplete(loaded)).toBe(false);
    expect(loaded.at).toEqual(slot.at); expect(loaded.kauri).toBe(83); expect(loaded.iron).toBe(4);
    recordCampaignVictory(loaded, 'unburned');
    expect(loaded.flags['campaign:complete']).toBeUndefined();
    expect(loaded.kauri).toBe(83); expect(loaded.iron).toBe(4);
    expect(gateDestination('unburned', [])).toBe('unburned');
    expect(gateDestination('unknown', [])).toBeNull();
  });

  it('finishes only at the fifth release and preserves the completed save across reloads', () => {
    const slot = fresh(); slot.kauri = 277; slot.weapon.level = 6; slot.equipped = ['ashstep','sunder'];
    for (const boss of ['king','river','hours','unburned'] as const) recordCampaignVictory(slot,boss);
    expect(campaignComplete(slot)).toBe(false);
    recordCampaignVictory(slot,'ember');
    expect(campaignComplete(slot)).toBe(true); expect(slot.flags['campaign:complete']).toBe(true);
    expect(slot.at).toEqual({region:'hub',shrine:''});
    const {file} = readFile(null); file.slots[0] = slot;
    const restored = readFile(encodeFile(file)).file.slots[0]!;
    expect(restored).toEqual(slot); expect(recordCampaignVictory(restored,'ember')).toBe(false);
    expect(restored.kauri).toBe(277); expect(restored.equipped).toEqual(['ashstep','sunder']);
    expect(gateDestination('ember',restored.burned)).toBe('hub');
  });
  it('never calls an isolated final-boss practice victory a completed campaign', () => {
    const slot = fresh(); recordCampaignVictory(slot,'ember');
    expect(campaignComplete(slot)).toBe(false); expect(slot.flags['campaign:complete']).toBeUndefined();
    slot.flags['campaign:complete'] = true; recordCampaignVictory(slot,'ember');
    expect(slot.flags['campaign:complete']).toBeUndefined();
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
