// The Ferryman's drag, as the page stages it. Stage 0 is the hook landing. Letterboxed throughout.
//   0 - 0.6    the contact, from outside: low and beside the hero, the hook in his chest and the chain running taut to the Ferryman's hand
//   0.6 - 3.6  first person: the hero's own eyes. He is dragged down (the view falls and tilts, the water climbs the glass), slammed under at 1.7,
//              and lies on the bed looking up at the boat and the man over him, the surface a wobbling roof
//   3.6 - 5.2  heaved: the eye rises, the water drains off the lens, and he stands again; then the follow camera takes over (Moment eases it)
// The times are the drag's own (river.ts DRAG); the page paints the water by dragWater() and rises bubbles while he is under.
import type { MomentSpec } from '../../game/moment.ts';
import type { Motor } from '../../player/motor.ts';
import { DRAG, DRAG_BEATS, type River } from './river.ts';

const E = (a: number, b: number, t: number) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const EYE = 1.55, BED = 0.1;

/** How much of the view is water: 0 dry, 1 under. It climbs from the bottom while he is dragged, holds, and drains off after the heave. */
export function dragWater(stage: number) { return E(DRAG_BEATS.fp + 0.25, DRAG.dmg, stage) * (1 - E(DRAG.heave + 0.15, DRAG.heave + 1.0, stage)); }
/** Under the surface (the bubbles, the green wash). */
export function dragUnder(stage: number) { return E(DRAG.dmg - 0.2, DRAG.dmg + 0.3, stage) * (1 - E(DRAG.heave, DRAG.heave + 0.7, stage)); }

/** The hero's own eye from the cut (stage `fp`) to the end, and where it looks; returns the field of view. The hero is at (hx, hz), the boss at (bx, bz). */
export function dragEye(t: number, hx: number, hz: number, bx: number, bz: number, eye: { set(x: number, y: number, z: number): unknown }, at: { set(x: number, y: number, z: number): unknown }) {
  const dx = bx - hx, dz = bz - hz, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sx = -uz, sz = ux;
  const fall = E(DRAG_BEATS.fp, DRAG.dmg - 0.05, t), down = fall * fall, rise = E(DRAG.heave, DRAG.heave + 1.1, t), up = 1 - (1 - rise) * (1 - rise), held = down * (1 - up);
  const bob = 0.012 * Math.sin(t * 6.1) * held, sway = 0.07 * Math.sin(t * 1.4) * held;
  // the eye is never at the hook: from the cut it stands a little back and to one side, so the chain is a line running away from it to his hand, never links at the lens.
  // It falls to the bed lying farther back, creeps back through the hold (with one tug toward him), and is carried well back as he is heaved up, so the end is him looming over a level view.
  const lean = E(DRAG_BEATS.fp, DRAG_BEATS.fp + 0.2, t), drift = E(DRAG.dmg, DRAG.heave, t) * held, tug = 0.3 * Math.sin(Math.PI * E(2.45, 2.95, t)) * held;
  const back = (0.55 * lean + 0.3 * held + 0.35 * drift - tug) * (1 - up) + 1.4 * up, aside = 0.6 * lean * (1 - up) + sway;
  eye.set(hx - ux * back + sx * aside, EYE - (EYE - BED) * held + bob, hz - uz * back + sz * aside);
  // the look: at the man; as he drops it goes up to him against the surface; as he rises, back to level, his head and shoulders above the horizon
  const lookY = 1.35 + 1.15 * held + 0.95 * up * (1 - held);
  at.set(bx + sx * 0.3 * Math.sin(t * 1.1) * held, lookY, bz + sz * 0.3 * Math.sin(t * 1.1) * held);
  return 68 + 18 * held - 6 * up + 4 * drift;
}

/** The drag's shot on the boss's clock. */
export function dragSpec(sim: River, m: Motor): MomentSpec {
  const first = (t: number) => t >= DRAG_BEATS.fp;
  const spec: MomentSpec = {
    // the hero's own body is out of the lens from the cut to his eyes, and the cut is hard (no sweep through him)
    get first() { return first(sim.stage); },
    snap: true, // both cuts are hard: onto the contact, then into his eyes
    frame: (t, eye, at) => {
      const hx = m.x, hz = m.z, bx = sim.x, bz = sim.z, dx = bx - hx, dz = bz - hz, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, sx = -uz, sz = ux;
      if (!first(t)) { // the contact: beside him, knee-high, the boss looming over the far side of the hero, the chain across the frame
        const mid = Math.min(d * 0.5, 2.2), k = E(0, DRAG_BEATS.fp, t);
        eye.set(hx + ux * (mid - 0.2) + sx * (2.7 + 0.12 * d) - ux * 0.5 * k, 0.5 + 0.25 * k, hz + uz * (mid - 0.2) + sz * (2.7 + 0.12 * d) - uz * 0.5 * k);
        at.set(hx + ux * mid * 0.8, 1.55 + 0.1 * k, hz + uz * mid * 0.8);
        return 50 - 4 * k;
      }
      return dragEye(t, hx, hz, bx, bz, eye, at);
    },
    // the drop throws the view over on its side, then it settles into a slow, sick roll under the water
    roll: t => {
      if (t < DRAG_BEATS.fp) return 0;
      const held = E(DRAG_BEATS.fp, DRAG.dmg - 0.05, t) * (1 - E(DRAG.heave, DRAG.heave + 1.1, t));
      return 0.34 * Math.sin(Math.PI * E(DRAG_BEATS.fp, DRAG.dmg, t)) * (1 - E(DRAG.heave, DRAG.heave + 0.5, t)) + 0.05 * Math.sin(t * 2.3) * held;
    },
    // the plunge is slowed for a beat, and so is the heave; the rest runs at its own speed
    rate: t => 1 - 0.5 * E(DRAG.dmg - 0.25, DRAG.dmg - 0.1, t) * (1 - E(DRAG.dmg + 0.25, DRAG.dmg + 0.5, t)) - 0.3 * E(DRAG.heave - 0.1, DRAG.heave, t) * (1 - E(DRAG.heave + 0.3, DRAG.heave + 0.5, t)),
    letterbox: true,
  };
  return spec;
}
