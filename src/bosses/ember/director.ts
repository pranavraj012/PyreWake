import type { Parts, WireKit } from '../../game/fightPage.ts';
import { sound } from '../../audio/sound.ts';
import type { Ember } from './ember.ts';
import { V } from './geometry.ts';

export function directEmber({ dir, hud, fx, moment }: Pick<WireKit<Parts>, 'dir' | 'hud' | 'fx' | 'moment'>, boss: Ember) {
  let taught = new Set<string>();
  let last = boss.mode;
  dir.moods = { echoes: 'pall', hearth: 'procession' };
  dir.ambient = fight => {
    const quiet = fight.phase === 'won', exposed = fight.round === 2 && !quiet;
    sound.bed('wind', quiet ? .54 : .24);
    sound.bed('fireBed', quiet ? .038 : exposed ? .57 : .38);
    sound.bed('storm', exposed ? .18 : 0);
  };
  dir.zoneFx = (zone, t) => {
    const base = V(zone.x, .06, zone.z), a = zone.yaw;
    if (zone.mode === 'crossing') {
      for (let i = 0; i < 8; i++) {
        const d = (i + .38) / 8 * zone.len, p = base.clone().add(V(Math.sin(a) * d, 0, Math.cos(a) * d));
        fx.bursts.add('fire', p, 1.6 + (i % 3) * .38, .39, t + i * .013);
        fx.sparks.emit(p, V(0, 1, 0), 6, 2.3, 1.3, -.8, t + i * .013);
      }
      dir.court.ruin.scar(1, zone.x, zone.z, .65, zone.yaw, zone.len, .64);
    } else if (zone.mode === 'vigil') {
      fx.bursts.add('ground', base, zone.r * 2, .58, t, 0, 1.08, .51, .20);
      fx.sparks.emit(base, V(0, 1, 0), 24, 2.8, 1.35, -.85, t);
      dir.court.ruin.scar(2, zone.x, zone.z, zone.r * .64, 0, 0, .8);
    } else if (zone.mode === 'eclipse') {
      const inner = zone.inner ?? 0;
      for (let i = 0; i < 11; i++) {
        const angle = i * 2.39996, r = inner + (zone.r - inner) * (.13 + .72 * (i % 5) / 4);
        const p = base.clone().add(V(Math.sin(angle) * r, .15, Math.cos(angle) * r));
        fx.bursts.add('fire', p, 1.48, .6, t + .026 * (i % 3));
        fx.sparks.emit(p, V(0, 1, 0), 7, 2.4, 1.4, -.7, t);
      }
    } else if (zone.mode === 'spindle') {
      const radius = zone.len * .56;
      for (let i = 0; i < 6; i++) {
        const u = i / 6, angle = a + u * (zone.spin ?? 0), p = base.clone().add(V(Math.sin(angle) * radius, 0, Math.cos(angle) * radius));
        fx.sparks.emit(p, V(0, 1, 0), 8, 2.2, 1.5, -.8, t + u * (zone.dur ?? 0));
      }
    } else return false;
    sound.play(zone.mode === 'vigil' ? 'flare' : 'fireRun', { x: zone.x, z: zone.z, gain: .65, wet: .48 });
    dir.cam.trauma = Math.max(dir.cam.trauma, .27);
    return true;
  };
  dir.extra = (e, t) => {
    const p = V(e.x ?? boss.x, 1.4, e.z ?? boss.z);
    if (e.e === 'quenchOpen') {
      sound.play('crackStone', { gain: .78, wet: .52 });
      fx.sparks.emit(p, V(0, .5, 1), 14, 2.1, 1.5, -.68, t);
    } else if (e.e === 'quenchHit') {
      moment.kick(.34);
      sound.play('ritesCut', { gain: .77, wet: .52 });
      fx.bursts.add('fire', p, 2.3, .54, t);
      fx.sparks.emit(p, V(0, .45, -1), 29, 3.1, 1.4, -.75, t);
    } else if (e.e === 'drawCatch') {
      sound.play('vanish', { gain: .64, wet: .72 });
    } else if (e.e === 'drawImpact') {
      p.y = .16;
      moment.kick(.60);
      sound.play('thud', { x: p.x, z: p.z, gain: .86, wet: .51 });
      fx.puffs.emit(p, 11, 2.0, .85, t);
      fx.sparks.emit(p, V(0, 1, 0), 16, 3.1, 1.4, -.9, t);
    }
  };
  return {
    reset() { taught = new Set(); last = boss.mode; },
    teach() {
      if (boss.form === 1) hud.say('The fire wears four memories', 4.05, 'place', 'Watch the weapon it takes up.');
      else hud.say('The heart has opened', 4.05, 'place', 'Stay close inside the marked ring. Strike the heart when it vents.');
    },
    step(time: number) {
      if (boss.mode === last) return;
      last = boss.mode;
      if (last !== 'vent' || taught.has(last)) return;
      taught.add(last);
      hud.callout('Strike the exposed heart');
      sound.play('embersUp', { x: boss.x, z: boss.z, gain: .55, rate: .82 });
      fx.sparks.emit(V(boss.x, 2.33, boss.z), V(0, 1, 0), 13, 1.2, 1.55, -.72, time);
    },
  };
}
