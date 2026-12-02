// A staged moment is ended by the boss's own mode (the page's `before` hook checks `sim.mode !== 'grip'`), so the sim must leave 'grip' on its own clock,
// even when the boss's clip finishes first. The hurl once stayed on for the rest of the fight because only the 'released' cue could end it.
import { describe, expect, it } from 'vitest';
import { Fight } from '../src/combat/fight.ts';
import { Sister } from '../src/bosses/hours/sister.ts';
import { HoursBrain } from '../src/bosses/hours/brain.ts';
import { HOURS_CLIPS as C } from '../src/bosses/hours/clips.ts';
import { Motor } from '../src/player/motor.ts';

const DT = 1 / 60;

describe('a staged moment cannot outlive the boss mode that started it', () => {
  it('the Sister leaves the grip once its clip has run out, so the hurl can end', () => {
    const f = new Fight(new Motor(), new Sister(), new HoursBrain());
    f.passive = true;
    const k = f.boss as Sister;
    k.x = 0; k.z = -4; k.yaw = 0;
    f.m.x = 0; f.m.z = -2; f.m.yaw = Math.PI; f.invuln = 0;
    k.set('grip');
    expect(k.mode).toBe('grip');
    const dur = C.grip.dur;
    // step until the clock has run past the clip; the sim's own grip timer ends the mode (and resets its clock) before that
    let elapsed = 0, left = false;
    while (elapsed <= dur + 0.5) {
      f.invuln = 0;
      f.step(DT, 0, 0, []);
      elapsed += DT;
      if (k.mode !== 'grip') { left = true; break; }
    }
    expect(left).toBe(true);
    expect(elapsed).toBeLessThanOrEqual(dur + 0.1);
  });
});
