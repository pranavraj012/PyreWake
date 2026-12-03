import type { Boss, BossBrain } from '../../boss/boss.ts';
import { D } from '../../combat/difficulty.ts';
import type { Ember } from './ember.ts';
import { ECHO_CYCLE, EMBER_MOVES } from './moves.ts';

const HEART_CYCLE = ['fan', 'eclipse', 'draw', 'spindle'] as const;

/** Read the current distance before spending the next beat of a repeating phrase. */
export class EmberBrain implements BossBrain {
  temper = 1;
  seen = new Set<string>();
  style = 'echoes';
  began: string | null = null;
  private beat = 0;
  private rest = 1.12;
  private changed = true;

  reset(form: 1 | 2) {
    this.beat = 0;
    this.rest = 1.12;
    this.style = form === 1 ? 'echoes' : 'hearth';
    this.changed = true;
  }

  struck() { return false; }
  broken() { this.rest = Math.max(this.rest, .84); }
  hurt() { this.rest = Math.max(this.rest, 1.1); }
  drop() { this.broken(); }

  step(dt: number, body: Boss, px: number, pz: number, _hits: number, fraction: number) {
    const boss = body as Ember;
    this.began = this.changed ? this.style : null;
    this.changed = false;
    if (boss.staging || boss.reward || (boss.mode !== 'idle' && boss.mode !== 'advance')) return;
    this.rest -= dt;
    if (this.rest > 0) return;
    const moves = boss.form === 1 ? ECHO_CYCLE : HEART_CYCLE;
    const next = moves[this.beat % moves.length];
    const x = px - boss.x, z = pz - boss.z;
    if (Math.hypot(x, z) > EMBER_MOVES[next].range || Math.abs(boss.turn(dt * 2, Math.atan2(x, z))) > .32) {
      if (boss.mode !== 'advance') boss.set('advance');
      return;
    }
    boss.set(next);
    this.beat++;
    this.rest = (boss.form === 1 ? .61 : .42) * D.temper[this.temper].rest + (fraction > .55 ? .13 : 0);
  }
}
