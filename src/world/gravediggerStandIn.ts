// TEMP until GravediggerView: the Gravedigger's picture is a scaled-up MournerView driven from his sim through this adapter. The real view
// (src/foes/ashfields/gravediggerView.ts) replaces `standInView` in src/explore.ts (viewOf) with one line. Rendering glue only; no rules here.
import type * as THREE from 'three';
import { MournerView, type MatFactory } from '../foes/ashfields/views.ts';
import type { Gravedigger } from '../foes/ashfields/gravedigger.ts';
import type { Mourner } from '../foes/ashfields/mourner.ts';

/** The Gravedigger's modes in the Mourner's words: any attack swipes, the Bury grabs, a stuck or ridden spade stands. */
const WORD: Record<string, string> = { sweep: 'swipe', cut: 'swipe', shovel: 'swipe', heave: 'swipe', bury: 'grab', approach: 'approach' };

/** A Mourner-shaped window onto the sim. */
export function mournerOf(g: Gravedigger): Mourner {
  return new Proxy(g, {
    get(t, k) {
      if (k === 'mode') return WORD[t.mode] ?? (t.dead ? 'dead' : 'idle');
      const v = Reflect.get(t, k, t);
      return typeof v === 'function' ? v.bind(t) : v;
    },
  }) as unknown as Mourner;
}

/** TEMP until GravediggerView: a big Mourner. */
export function standInView(scene: THREE.Scene, geo: THREE.BufferGeometry, lo: THREE.BufferGeometry, mat: MatFactory, g: Gravedigger): MournerView {
  const v = new MournerView(scene, geo, lo, mat, mournerOf(g));
  v.group.scale.setScalar(1.45);
  return v;
}
