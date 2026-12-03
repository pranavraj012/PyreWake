import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SaveFile } from '../src/game/save.ts';

const prior = ['king', 'river', 'hours', 'unburned'];
let save: typeof import('../src/game/save.ts');
let state: typeof import('../src/game/progress.ts');
let battle: typeof import('../src/world/bossReturn.ts');

beforeEach(async () => {
  vi.resetModules();
  save = await import('../src/game/save.ts');
  state = await import('../src/game/progress.ts');
  battle = await import('../src/world/bossReturn.ts');
});
afterEach(() => vi.unstubAllGlobals());

function storeFile(file: SaveFile) {
  const rows = new Map([[save.SAVE_KEY, save.encodeFile(file)]]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => rows.set(key, value),
    removeItem: (key: string) => rows.delete(key),
  });
  return () => save.readFile(rows.get(save.SAVE_KEY) ?? null).file;
}

describe('entering the First Ember campaign fight', () => {
  it('enrolls a new fight page using the active saved releases and records the final victory there', () => {
    const { file } = save.readFile(null);
    file.active = 2;
    file.slots[2] = { ...state.fresh(), burned: [...prior], at: { region: 'into-pyre', shrine: 'ember-heart-shrine' } };
    const read = storeFile(file);
    expect(state.progress.get().burned).toEqual([]);

    const campaign = battle.campaignBattle(new URLSearchParams('boss=5&from=into-pyre'), 'ember');
    expect(campaign?.retreatLabel).toBe('Return to the Heart Vault');
    expect(campaign?.onwardLabel).toBe('See the dawn');
    expect(state.progress.get().burned).toEqual(prior);
    campaign!.won();

    const persisted = read();
    expect(persisted.slots[2]?.burned).toEqual([...prior, 'ember']);
    expect(persisted.slots[2]?.flags['campaign:complete']).toBe(true);
    expect(persisted.slots[0]).toBeNull();
  });

  it('rejects entry when the active save lacks a release even if another slot and memory have all four', () => {
    const { file } = save.readFile(null);
    file.active = 1;
    file.slots[0] = { ...state.fresh(), burned: [...prior] };
    file.slots[1] = { ...state.fresh(), burned: ['king', 'hours', 'unburned'] };
    const read = storeFile(file);
    state.replaceProgress({ ...state.fresh(), burned: [...prior] });

    expect(battle.campaignBattle(new URLSearchParams('boss=5&from=into-pyre'), 'ember')).toBeNull();
    expect(read()).toEqual(file);
  });

  it('keeps replay and a wrong region out of the campaign even with an eligible save', () => {
    const { file } = save.readFile(null);
    file.slots[0] = { ...state.fresh(), burned: [...prior] };
    const read = storeFile(file);

    expect(battle.campaignBattle(new URLSearchParams('boss=5&from=ashfields'), 'ember')).toBeNull();
    expect(battle.campaignBattle(new URLSearchParams('boss=5&from=into-pyre&replay'), 'ember')).toBeNull();
    expect(read()).toEqual(file);
  });
});
