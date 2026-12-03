// Module I: the rules the meta screens follow (buying, equipping, wearing, travelling). No DOM here, so the tests can run them.
// Prices, purchases and the gift from Name-beads come from progress.ts. These rules supply the screens' refusal reasons.
// Every mutation takes a draft Progress, so the screens call these inside progress.change(...).
import { type Progress, RULES, buy, priceOf, turnInBeads } from '../../game/progress.ts';

export type Refusal = 'unknown' | 'kauri' | 'iron' | 'owned' | 'notowned' | 'unavailable' | 'nowhere' | 'same' | 'beads';
export type Verdict = { ok: true } | { ok: false; why: Refusal };
const OK: Verdict = { ok: true };
const no = (why: Refusal): Verdict => ({ ok: false, why });

/** Name-beads given for one life gift at the Ash-Reader (module B: three beads make one tenth more life). */
export const BEADS_PER_LIFE = RULES.beadsPerLifeTenth;

/** Fire arts are bought once. Blade and flask upgrades stack. */
export function isOwned(p: Readonly<Progress>, id: string): boolean {
  return id.startsWith('spell:') && p.spells.includes(id.slice('spell:'.length));
}

/** Can this buy go through? Checked in the order a player reads them: owned, sold at all, then the purse. */
export function checkBuy(p: Readonly<Progress>, id: string): Verdict {
  if (isOwned(p, id)) return no('owned');
  const c = priceOf(id, p as Progress);
  if (!c) return no('unknown');
  if (p.kauri < c.kauri) return no('kauri');
  if (p.iron < c.iron) return no('iron');
  return OK;
}

/** Buy on a draft: module B takes the price and applies the effect. Refused drafts are left untouched. */
export function applyBuy(p: Progress, id: string): Verdict {
  const v = checkBuy(p, id);
  if (!v.ok) return v;
  return buy(p, id).ok ? OK : no('unknown');
}

/** Put a carried spell in slot 0 (first) or 1 (second). A spell already in the other slot moves over: two slots never hold the same art. */
export function equipSpell(p: Progress, slot: 0 | 1, id: string): Verdict {
  if (!p.spells.includes(id)) return no('notowned');
  const e: [string, string] = [...p.equipped];
  if (e[1 - slot] === id) e[1 - slot] = e[slot];
  e[slot] = id; p.equipped = e;
  return OK;
}

/** Saved charms remain in the inventory until the game supports their effects. */
export function checkWear(p: Readonly<Progress>, id: string): Verdict {
  return no(p.charms.includes(id) ? 'unavailable' : 'notowned');
}

export function wear(p: Progress, id: string): Verdict {
  return checkWear(p, id);
}

export function takeOff(p: Progress, id: string): Verdict {
  p.worn = p.worn.filter(x => x !== id);
  return OK;
}

/** Travel to a lit shrine. Unlit shrines are refused. */
export function checkTravel(p: Readonly<Progress>, shrine: string, region: string): Verdict {
  if (!p.shrines.includes(shrine)) return no('nowhere');
  if (p.at.shrine === shrine && p.at.region === region) return no('same');
  return OK;
}

export function travel(p: Progress, shrine: string, region: string): Verdict {
  const v = checkTravel(p, shrine, region);
  if (v.ok) p.at = { region, shrine };
  return v;
}

/** Three Name-beads for one life gift: module B's turnInBeads does the taking and the giving. */
export function giveBeads(p: Progress): Verdict {
  if (p.beads < BEADS_PER_LIFE) return no('beads');
  return turnInBeads(p) ? OK : no('beads');
}
