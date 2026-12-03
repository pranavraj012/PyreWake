// The Gravedigger's moves and every timing the view, the page and the cutscenes read. Data only; no rendering imports.
import type { Strike } from '../../boss/strike.ts';
import type { Attack, FoeSpec } from '../foe.ts';

/** Life is about 14 light blows (13 each; a stuck spade takes 1.5x, so 10 to 12 landed in practice); a stuck spade takes 1.5x. Drops Pyre-iron and a lot of Kauri. */
export const GRAVEDIGGER: FoeSpec = { kind: 'gravedigger', life: 180, r: 0.8, speed: 2.4, reach: 1.9, kauri: 150, iron: 2, cooldown: 1.1, stagger: 1.0 };
export const NAME = 'The Gravedigger';

/** Spade Sweep: white, cue lead 0.5 s, a wide waist-high arc (radius from his centre, half-angle degrees). */
export const SWEEP: Strike = { kind: 'white', cue: 0.2, t: [0.7, 0.88], dmg: 16, mark: 'cleaver', arc: [3.3, 78] };
/** Grave Cut: red, cue lead 0.6 s, the spade high overhead then straight down in front of him. */
export const CUT: Strike = { kind: 'red', cue: 0.3, t: [0.9, 1.06], dmg: 28, down: true, mark: 'cleaver', box: [3.2, 1.0] };
/** Shovelful: white, cue lead 0.5 s, a cone out to 8 m; it does not reach inside SHOVEL_MIN. Small damage, blinds. */
export const SHOVEL: Strike = { kind: 'white', cue: 0.2, t: [0.7, 0.9], dmg: 6, mark: 'cleaver', arc: [8, 24] };
export const SHOVEL_MIN = 3;
/** Bury, the wind-up: red, cue lead 0.8 s. When the strike connects (always, the first time) the staged Bury begins. */
export const HEAVE: Strike = { kind: 'red', cue: 0.2, t: [1.0, 1.15], dmg: 40, down: true, mark: 'cleaver', box: [3.2, 1.2], seize: 'bury' };

export const SWEEP_ATTACK: Attack = { name: 'sweep', dur: 1.5, strikes: [SWEEP] };
export const CUT_ATTACK: Attack = { name: 'cut', dur: 1.9, strikes: [CUT] };
export const SHOVEL_ATTACK: Attack = { name: 'shovel', dur: 1.5, strikes: [SHOVEL] };
export const HEAVE_ATTACK: Attack = { name: 'heave', dur: 2.0, strikes: [HEAVE] };

/** Where the Grave Cut lands, metres in front of his centre. */
export const CUT_AT = 2.7;
/** After a missed Grave Cut: seconds the spade stays stuck (he is exposed), and the damage multiplier then. */
export const STUCK = 1.2, EXPOSED_BONUS = 1.5;
/** Blind value set by a Shovelful that hits (seconds, counts down). */
export const BLIND = 1.0;

/** Holes: radius (m), seconds to fill, how many may stand, the trip cooldown (s). */
export const HOLE = { r: 1.05, life: 20, cap: 7, tripCd: 2.5 };

/** The staged Bury, in the stage clock (s). The hero is held at his feet; mashing attack in [pit, free) counts; damage lands at free. */
export const BURY = { sink: 0.6, pit: 1.1, free: 3.4, len: 4.5, dmg: 40, halved: 20, mash: 6, reach: 1.3 };
/** The hero's reward, "Into His Own Grave": starts at ride(); he is helpless; damage lands at hit. */
export const RIDE = { leap: 0.5, hit: 1.6, len: 3.0, dmg: 30 };

const ease = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How deep the hero stands in the pit at stage time t: 0 on the surface, 1 waist-deep; rises over [sink, pit], holds, bursts out over [free, free + 0.4]. */
export function heroSink(t: number): number { return ease(BURY.sink, BURY.pit, t) * (1 - ease(BURY.free, BURY.free + 0.4, t)); }
