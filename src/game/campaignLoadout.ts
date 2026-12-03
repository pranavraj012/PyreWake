import { D } from '../combat/difficulty.ts';
import type { FightVitals } from '../combat/fight.ts';
import { sane, type SpellId } from '../combat/spells.ts';
import type { Motor } from '../player/motor.ts';
import { KHANDA } from '../weapons/khanda.ts';
import type { Weapon } from '../weapons/weapon.ts';
import { flaskCapacity, progress, stats, type Progress } from './progress.ts';

/** A null campaign is practice/replay: its equipment stays independent of saved progression. */
export function campaignLoadout(p: Readonly<Progress> | null): { weapon: Weapon; spells?: [SpellId, SpellId]; vitals?: FightVitals } {
  if (!p) return { weapon: KHANDA };
  const bonuses = stats(p);
  return {
    weapon: { ...KHANDA, damage: KHANDA.damage * bonuses.damage },
    spells: [...sane(p.equipped)],
    vitals: { maxHp: Math.round(D.hp * bonuses.life), heals: flaskCapacity(p), heal: D.heal * bonuses.flaskHeal, rekindle: D.flame * bonuses.life },
  };
}

/** Exploration purchases and inventory changes take effect without reloading the reach. */
export function watchCampaignMotor(m: Motor, changed: () => void = () => {}): () => void {
  const apply = (p: Readonly<Progress>) => {
    const loadout = campaignLoadout(p);
    m.weapon = loadout.weapon;
    m.spells = loadout.spells!;
    changed();
  };
  apply(progress.get());
  return progress.on(apply);
}
