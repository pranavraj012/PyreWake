// Measures what the eye complains about: sliding feet, popping joints, feet through the floor, stretched limbs.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Motor } from '../src/player/motor.ts';
import { KHANDA } from '../src/weapons/khanda.ts';
import { KING_MODES, type KingMode } from '../src/bosses/king/king.ts';
import { Bursts } from '../src/render/impact.ts';
import { PlayerView } from '../src/player/view.ts';
import { IX } from '../src/anim/pose.ts';
import { HUMAN_SPEC } from '../src/anim/body.ts';
import { KingView } from '../src/bosses/king/kingView.ts';
import { Mourner } from '../src/foes/ashfields/mourner.ts';
import { MournerView } from '../src/foes/ashfields/mournerView.ts';
import { Puffs, Sparks } from '../src/render/fx.ts';

const FX = () => ({ sparks: new Sparks(50, 1), gore: new Sparks(50, 1, true), puffs: new Puffs(), bursts: new Bursts() });
const DT = 1 / 60, geo = () => { const g = new THREE.BoxGeometry(); const n = g.attributes.position.count; g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).fill(0.25), 4)); return g; };
const mat = new THREE.MeshBasicMaterial(), depth = { skin: mat, still: mat };
const make = () => { const scene = new THREE.Scene(), fx = FX(); const m = new Motor(); m.arena = 1e6; return { m, v: new PlayerView(scene, geo(), geo(), geo(), mat, mat, depth, fx, 1, KHANDA) }; };
const ankle = (v: PlayerView, S: string) => v.rig.bones[v.rig.i('foot.' + S)].getWorldPosition(new THREE.Vector3());

describe('player motion', () => {
  it('seeds the first stride at the hero after a relocation into motion', () => {
    const { m, v } = make();
    v.update(DT, m, 0);
    m.revive(31, -25, 0);
    v.reset();
    m.speed = 4;
    m.step(DT, 0, 1, []);
    v.update(DT, m, DT);
    for (const p of v.footing.world) expect(Math.hypot(p.x - m.x, p.z - m.z)).toBeLessThan(0.35);
  });
  it('keeps the outgoing idle foot angle on the first step', () => {
    const { m, v } = make();
    v.update(DT, m, 0);
    const yaw = v.pose[IX.frw];
    m.step(DT, 0, -1, []);
    v.update(DT, m, DT);
    expect(Math.abs(v.pose[IX.frw] - yaw)).toBeLessThan(20);
  });
  it('rolls the soles through contact without sinking the heel or popping the ankle', () => {
    const { m, v } = make();
    const prev = ['L', 'R'].map(() => new THREE.Vector3());
    let lowestSole = Infinity, worstLift = 0;
    for (let i = 0; i < 180; i++) {
      m.step(DT, 0, -0.4, []);
      v.update(DT, m, i * DT);
      for (const [k, side] of ['L', 'R'].entries()) {
        const boot = v.rig.bones[v.rig.i('foot.' + side)];
        const p = ankle(v, side);
        if (i > 30) {
          const heel = boot.localToWorld(new THREE.Vector3(0, -0.086, -0.064)).y;
          const toe = boot.localToWorld(new THREE.Vector3(0, -0.086, 0.205)).y;
          lowestSole = Math.min(lowestSole, heel, toe);
          worstLift = Math.max(worstLift, Math.abs(p.y - prev[k].y));
        }
        prev[k].copy(p);
      }
    }
    expect(lowestSole).toBeGreaterThan(-0.007);
    expect(worstLift).toBeLessThan(0.042);
  });
  it('settles both feet after braking out of a running turn', () => {
    const { m, v } = make();
    const prev = ['L', 'R'].map(() => new THREE.Vector3());
    let worstStep = 0;
    for (let i = 0; i < 145; i++) {
      m.step(DT, i >= 76 && i < 94 ? 1 : 0, i < 76 ? -1 : 0, []);
      v.update(DT, m, i * DT);
      for (const [j, side] of ['L', 'R'].entries()) {
        const p = ankle(v, side);
        if (i >= 76) worstStep = Math.max(worstStep, p.distanceTo(prev[j]));
        prev[j].copy(p);
      }
    }
    expect(worstStep).toBeLessThan(0.21);
    const stance = [new THREE.Vector3(), new THREE.Vector3()];
    v.body.footTargets(v.pose, stance[0], stance[1]);
    for (const [j, p] of prev.entries()) {
      expect(p.y).toBeCloseTo(HUMAN_SPEC.ankle, 2);
      expect(p.distanceTo(stance[j].applyMatrix4(v.group.matrixWorld))).toBeLessThan(0.13);
    }
  });
  it('stops cycling steps when a wall cancels the requested travel', () => {
    const { m, v } = make();
    const stop = m.z - 2;
    for (let i = 0; i < 120; i++) {
      m.step(DT, 0, -1, []);
      m.z = Math.max(stop, m.z);
      v.update(DT, m, i * DT);
      if (i === 80) v.steps = 0;
    }
    expect(m.speed).toBeGreaterThan(4);
    expect(v.steps).toBe(0);
  });
  it('carries a raised foot into the first frames of a running hit reaction', () => {
    const { m, v } = make();
    let frame = 0;
    do {
      m.step(DT, 0, -1, []);
      v.update(DT, m, frame++ * DT);
    } while ((m.speed < 6.5 || v.stride.pitch[0] < 62) && frame < 180);
    expect(frame).toBeLessThan(180);
    const pitch = v.pose[IX.flp];
    m.hurt(m.yaw, false);
    m.step(DT, 0, 0, []);
    v.update(DT, m, frame * DT);
    expect(m.clip?.name).toBe('hurt');
    expect(pitch - v.pose[IX.flp]).toBeLessThan(40);
  });
  for (const [name, stick] of [['walk', 0.4], ['run', 0.9], ['sprint', 1]] as const) it(`${name}: planted feet do not slide`, () => {
    const { m, v } = make(); let t = 0, worst = 0, sum = 0, n = 0; const prev = [new THREE.Vector3(), new THREE.Vector3()], was = [false, false];
    for (let i = 0; i < 420; i++) {
      m.step(DT, 0, -stick, []); t += DT; v.update(DT, m, t);
      ['L', 'R'].forEach((S, k) => {
        const a = ankle(v, S), st = v.stride.stance[k] && v.stride.pitch[k] <= 0; // heel still down
        if (i > 150 && st && was[k]) { const d = Math.hypot(a.x - prev[k].x, a.z - prev[k].z); worst = Math.max(worst, d); sum += d; n++; }
        prev[k].copy(a); was[k] = st; expect(a.y).toBeGreaterThan(0.02);
      });
    }
    expect(n).toBeGreaterThan(20); expect(sum / n).toBeLessThan(0.006); expect(worst).toBeLessThan(0.03);
  });
  it('the free hand drives forward above its return path at run and sprint', () => {
    for (const stick of [0.9, 1]) {
      const { m, v } = make();
      const shoulder = v.rig.i('upperArm.L'), wrist = v.rig.i('hand.L');
      const hand = new THREE.Vector3(), prev = new THREE.Vector3();
      const rising: number[] = [], returning: number[] = [];
      // Compare the two passages through the same point ahead of the shoulder.
      for (let frame = 0; frame < 240; frame++) {
        m.step(DT, 0, -stick, []);
        v.update(DT, m, frame * DT);
        hand.subVectors(v.rig.pos[wrist], v.rig.pos[shoulder]);
        const z = 0.06;
        if (frame > 100 && (prev.z < z) !== (hand.z < z)) {
          const height = THREE.MathUtils.lerp(prev.y, hand.y, (z - prev.z) / (hand.z - prev.z));
          (hand.z > prev.z ? rising : returning).push(height);
        }
        prev.copy(hand);
      }
      expect(Math.min(rising.length, returning.length)).toBeGreaterThan(2);
      expect(Math.min(...rising) - Math.max(...returning)).toBeGreaterThan(0.065);
    }
  });
  it('carries the sword by the hip without forcing the wrist at run and sprint', () => {
    for (const stick of [0.9, 1]) {
      const { m, v } = make(), origin = new THREE.Vector3(), tip = new THREE.Vector3();
      const hand = new THREE.Vector3(), blade = new THREE.Vector3(), forearm = new THREE.Vector3();
      const r = v.rig, hip = r.i('hips'), elbow = r.i('foreArm.R'), wrist = r.i('hand.R');
      for (let frame = 0; frame < 240; frame++) {
        m.step(DT, 0, -stick, []);
        v.update(DT, m, frame * DT);
        if (frame < 120) continue;
        v.group.worldToLocal(v.weapon.getWorldPosition(origin));
        hand.copy(origin).sub(r.pos[hip]);
        expect(hand.z).toBeLessThan(0.2);
        expect(hand.x).toBeLessThan(-0.24);
        blade.subVectors(v.group.worldToLocal(tip.copy(v.tip)), origin).normalize();
        forearm.subVectors(r.pos[wrist], r.pos[elbow]).normalize();
        expect(Math.abs(forearm.dot(blade))).toBeLessThan(0.44);
        expect(blade.z).toBeLessThan(-0.7);
        expect(v.tip.y - v.groundY).toBeGreaterThan(0.22);
      }
    }
  });
  it('walks in continuous support and keeps a distinct loaded step and flight at running speeds', () => {
    for (const [stick, minSupport, maxSupport] of [[0.4, 0.99, 1], [0.9, 0.56, 0.72], [1, 0.50, 0.61]]) {
      const { m, v } = make(), pivot = new THREE.Vector3();
      let supported = 0, measured = 0;
      for (let frame = 0; frame < 360; frame++) {
        m.step(DT, 0, -stick, []);
        v.update(DT, m, frame * DT);
        if (frame < 120) continue;
        let weightOnGround = false;
        for (const [i, side] of ['L', 'R'].entries()) {
          if (!v.stride.stance[i]) continue;
          const boot = v.rig.bones[v.rig.i('foot.' + side)];
          pivot.set(0, -0.09, v.stride.pitch[i] < 0 ? -0.07 : 0.205);
          if (Math.abs(boot.localToWorld(pivot).y - v.groundY) < 0.006) weightOnGround = true;
        }
        supported += Number(weightOnGround);
        measured++;
      }
      expect(supported / measured).toBeGreaterThanOrEqual(minSupport);
      expect(supported / measured).toBeLessThanOrEqual(maxSupport);
    }
  });
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) it(`guard step at ${Math.round(a * 57)} deg: planted feet do not slide`, () => {
    const { m, v } = make(); m.guardHeld = true; let t = 0, sum = 0, n = 0; const prev = [new THREE.Vector3(), new THREE.Vector3()], was = [false, false];
    for (let i = 0; i < 240; i++) { m.step(DT, Math.sin(m.yaw + a), Math.cos(m.yaw + a), []); t += DT; v.update(DT, m, t); ['L', 'R'].forEach((S, k) => { const q = ankle(v, S), st = v.stride.stance[k] && v.stride.pitch[k] <= 0; if (i > 90 && st && was[k]) { sum += Math.hypot(q.x - prev[k].x, q.z - prev[k].z); n++; } prev[k].copy(q); was[k] = st; }); }
    expect(n).toBeGreaterThan(20); expect(sum / n).toBeLessThan(0.008);
  });
  it('the hands never go inside the body: walking, running, turning, and in every move', () => {
    const inside = (v: PlayerView) => { let worst = 9; for (const S of ['L', 'R']) { const h = v.rig.bones[v.rig.i('hand.' + S)].getWorldPosition(new THREE.Vector3()); for (const [bone, c, rad] of v.body.spec.torso!) { const b = v.rig.bones[v.rig.i(bone)], rest = v.rig.rest[v.rig.i(bone)], l = b.worldToLocal(h.clone()).sub(new THREE.Vector3(c[0] - rest.x, c[1] - rest.y, c[2] - rest.z)); worst = Math.min(worst, Math.hypot(l.x / (rad[0] + 0.03), l.y / (rad[1] + 0.03), l.z / (rad[2] + 0.03))); } } return worst; };
    const { m, v } = make(); let t = 0, worst = 9, at = '';
    for (let i = 0; i < 600; i++) { const a = Math.floor(i / 60) * 1.7, k = i % 120 < 60 ? 1 : 0.4; m.step(DT, Math.sin(a) * k, Math.cos(a) * k, []); t += DT; v.update(DT, m, t); const w = inside(v); if (w < worst) { worst = w; at = 'move ' + i; } }
    for (const n of Object.keys(KHANDA.clips)) { m.revive(0, 0, 0); v.reset(); m.begin(n); for (let i = 0; i < KHANDA.clips[n].dur * 60 && m.clip; i++) { m.step(DT, 0, 0, []); t += DT; v.update(DT, m, t); const w = inside(v); if (w < worst) { worst = w; at = n + ' ' + m.t.toFixed(2); } } }
    expect(worst, at).toBeGreaterThanOrEqual(0.97);
  });
  it('the wrists stay within what a wrist can do: walking, running, turning, and in every move', () => {
    const A = HUMAN_SPEC.armDir, bend = (v: PlayerView) => { let worst = 0; for (const [S, d] of [['R', new THREE.Vector3(-A[0], A[1], A[2])], ['L', new THREE.Vector3(A[0], A[1], A[2])]] as const) { const r = v.rig, f = r.pos[r.i('hand.' + S)].clone().sub(r.pos[r.i('foreArm.' + S)]).normalize(), a = d.clone().applyQuaternion(r.rot[r.i('hand.' + S)]); worst = Math.max(worst, Math.acos(Math.max(-1, Math.min(1, f.dot(a)))) * 57.3); } return worst; };
    const { m, v } = make(); let t = 0, worst = 0, at = '';
    for (let i = 0; i < 600; i++) { const a = Math.floor(i / 60) * 1.7, k = i % 120 < 60 ? 1 : 0.4; m.step(DT, Math.sin(a) * k, Math.cos(a) * k, []); t += DT; v.update(DT, m, t); const w = bend(v); if (w > worst) { worst = w; at = 'move ' + i; } }
    for (const n of Object.keys(KHANDA.clips)) { m.revive(0, 0, 0); v.reset(); m.begin(n); for (let i = 0; i < KHANDA.clips[n].dur * 60 && m.clip; i++) { m.step(DT, 0, 0, []); t += DT; v.update(DT, m, t); const w = bend(v); if (w > worst) { worst = w; at = n + ' ' + m.t.toFixed(2); } } }
    expect(worst, at).toBeLessThan(40);
  });
  it('the wrists never wring: the hand turns no more than a forearm can carry on to it', () => {
    const twist = (v: PlayerView) => { let worst = 0; for (const S of ['R', 'L']) { const r = v.rig, fa = r.i('foreArm.' + S), hd = r.i('hand.' + S), ax = r.rest[hd].clone().sub(r.rest[fa]).normalize(), rel = r.rot[fa].clone().invert().multiply(r.rot[hd]), d = new THREE.Vector3(rel.x, rel.y, rel.z).dot(ax), ang = 2 * Math.atan2(Math.abs(d), Math.abs(rel.w)) * 57.3; worst = Math.max(worst, ang); } return worst; };
    const { m, v } = make(); let t = 0, worst = 0, at = '';
    for (let i = 0; i < 600; i++) { const a = Math.floor(i / 60) * 1.7; m.step(DT, Math.sin(a), Math.cos(a), []); t += DT; v.update(DT, m, t); const w = twist(v); if (w > worst) { worst = w; at = 'move ' + i; } }
    for (const n of Object.keys(KHANDA.clips)) { m.revive(0, 0, 0); v.reset(); m.begin(n); for (let i = 0; i < KHANDA.clips[n].dur * 60 && m.clip; i++) { m.step(DT, 0, 0, []); t += DT; v.update(DT, m, t); const w = twist(v); if (w > worst) { worst = w; at = n + ' ' + m.t.toFixed(2); } } }
    expect(worst, at).toBeLessThan(70);
  });
  it('turning hard while running does not tear the legs', () => {
    const { m, v } = make(); let t = 0; const rest = v.rig.rest[v.rig.i('thigh.L')].distanceTo(v.rig.rest[v.rig.i('shin.L')]);
    for (let i = 0; i < 400; i++) { const a = Math.floor(i / 40) * 2.1; m.step(DT, Math.sin(a), Math.cos(a), []); t += DT; v.update(DT, m, t); expect(v.rig.pos[v.rig.i('thigh.L')].distanceTo(v.rig.pos[v.rig.i('shin.L')])).toBeCloseTo(rest, 3); for (const q of v.rig.rot) expect(Number.isFinite(q.w)).toBe(true); }
  });
  it('transitions never pop', () => {
    const { m, v } = make(); let t = 0; const prev = new THREE.Vector3(), q0 = new THREE.Quaternion(); let prevClip = ''; let since = 9, lastStart = 0, lastFree = true, worstStrike = 0, worstHip = 0, worstSpine = 0, worstName = '', hipName = '', strikeName = '';
    const tap = (a: string) => [{ a, up: false }, { a, up: true }];
    for (let i = 0; i < 900; i++) {
      const ev = i % 97 === 40 ? tap('dodge') : i % 7 === 0 && i % 300 < 200 ? tap('attack') : []; m.step(DT, i % 250 < 60 ? 1 : 0, i % 250 < 60 ? 0.2 : 0, ev); t += DT; v.update(DT, m, t);
      const hip = v.rig.pos[0].clone(), q = v.rig.rot[v.rig.i('chest')].clone();
      if (m.started !== lastStart || (m.state === 'free') !== lastFree) { since = 0; lastStart = m.started; lastFree = m.state === 'free'; } else since++;
      if (i > 5) { const dh = hip.distanceTo(prev), dq = q.angleTo(q0) * 57.3; if (dh > worstHip) { worstHip = dh; hipName = (m.clip?.name ?? 'loco') + '@' + m.t.toFixed(2); } if (dq > worstStrike) { worstStrike = dq; strikeName = (m.clip?.name ?? 'loco') + '@' + m.t.toFixed(2); } if (since < 5 && dq > worstSpine) { worstSpine = dq; worstName = (m.clip?.name ?? 'loco') + '@' + m.t.toFixed(3) + ' frame ' + since + ' step ' + i + ' from ' + prevClip; } }
      prev.copy(hip); q0.copy(q); if (m.started === lastStart && since > 5) prevClip = m.clip?.name ?? 'loco';
    }
    expect(worstHip, 'hip jump per frame (m) in ' + hipName).toBeLessThan(0.16); expect(worstSpine, 'chest turn per frame (deg) in ' + worstName).toBeLessThan(20);
    expect(worstStrike, 'fastest authored strike (deg/frame) in ' + strikeName).toBeLessThan(32);
  });
  it('drives the free hand ahead of the sword at the apex and opens it again before landing', () => {
    const { m, v } = make();
    const left = v.rig.i('hand.L'), right = v.rig.i('hand.R');
    const step = () => { m.step(DT, 0, 0, []); v.update(DT, m, time += DT); };
    let time = 0;
    for (let i = 0; i < 12; i++) step();
    m.step(DT, 0, 0, [{ a: 'jump', up: false }]); v.update(DT, m, time += DT);
    const launchWrist = v.rig.local[left].clone();
    for (let i = 0; i < 60 && m.vy > 0; i++) step();
    expect(m.clip?.name).toBe('jump');
    const apex = v.rig.pos[left].clone();
    expect(apex.z - v.rig.pos[right].z).toBeGreaterThan(0.2);
    expect(launchWrist.angleTo(v.rig.local[left])).toBeGreaterThan(0.13);
    for (let i = 0; i < 60 && m.clip?.name === 'jump'; i++) step();
    expect(m.clip?.name).toBe('land');
    expect(v.rig.pos[left].x - apex.x).toBeGreaterThan(0.16);
  });
  it('the blade reaches out at contact in every attack', () => {
    for (const n of [...KHANDA.chains.flat().filter(n => n !== 'alt4'), 'heavy', 'riposteA', ...KHANDA.finishers.slice(0, 3)]) {
      const { m, v } = make(); let t = 0; for (let i = 0; i < 30; i++) { m.step(DT, 0, 0, []); v.update(DT, m, t += DT); }
      (m as never as { begin(n: string): void }).begin(n); let best = 0; const x0 = m.x, z0 = m.z;
      for (let i = 0; i < 60; i++) { m.step(DT, 0, 0, []); v.update(DT, m, t += DT); if (m.clip?.name === n && m.clip.hit && m.t >= m.clip.hit[0] && m.t <= m.clip.hit[1]) best = Math.max(best, Math.hypot(v.tip.x - m.x, v.tip.z - m.z)); }
      expect(best, n).toBeGreaterThan(1.35); void x0; void z0;
    }
  });
  it('roots the fire-dodge eye trail at the left cornea as the head turns', () => {
    const { m, v } = make(), head = v.rig.bones[v.rig.i('head')];
    let t = 0;
    m.revive(2, -3, 0.93);
    for (let i = 0; i < 12; i++) {
      m.step(DT, 0, 0, []);
      v.update(DT, m, t += DT);
    }
    m.step(DT, 0, 0, [{ a: 'dodge', up: false }]);
    v.update(DT, m, t += DT);
    expect(m.clip?.name).toBe('dodgeB');
    const eyeTrail = v.eye.mesh;
    expect(eyeTrail.visible).toBe(true);
    const positions = eyeTrail.geometry.getAttribute('position');
    const origin = new THREE.Vector3().fromBufferAttribute(positions, 0).lerp(new THREE.Vector3().fromBufferAttribute(positions, 1), 0.5);
    const cornea = head.localToWorld(new THREE.Vector3(0.0292, 0.0779, 0.0875));
    expect(origin.distanceTo(cornea)).toBeLessThan(0.003);
  });
});

describe('mourner motion', () => {
  it('plants a foot through the shamble while the other leg drags forward', () => {
    const m = new Mourner(0, 0);
    const v = new MournerView(new THREE.Scene(), geo(), geo(), () => mat, m);
    const prev = [new THREE.Vector3(), new THREE.Vector3()];
    let grounded = 0, slips = 0;
    for (let i = 0; i < 180; i++) {
      m.step(DT, { hx: 0, hz: 100, token: () => false });
      v.update(DT, i * DT, null);
      const feet = ['L', 'R'].map(side => v.bonePos('foot.' + side));
      if (i > 30) {
        for (const [j, p] of feet.entries()) {
          if (Math.max(p.y, prev[j].y) > 0.102) continue;
          grounded++;
          if (Math.hypot(p.x - prev[j].x, p.z - prev[j].z) > 0.003) slips++;
        }
      }
      feet.forEach((p, j) => prev[j].copy(p));
    }
    expect(grounded).toBeGreaterThan(90);
    expect(slips / grounded).toBeLessThan(0.23);
  });
});

describe('king motion', () => {
  const mk = () => { const scene = new THREE.Scene(); return new KingView(scene, geo(), geo(), geo(), mat, mat, mat, depth, FX()); };
  it('cycles every mode without NaN', () => { const k = mk(); let t = 0; for (const m of [...KING_MODES, ...KING_MODES].reverse() as KingMode[]) { k.sim.set(m); for (let i = 0; i < 200; i++) { k.drive(DT, Math.sin(t) * 3, 8, t += DT); for (const q of k.rig.rot) expect(Number.isFinite(q.w)).toBe(true); } } });
  it('hanging: the head settles within sword reach and above the floor', () => { const k = mk(); let t = 0; k.sim.set('hang'); let lo = 9, hi = 0; for (let i = 0; i < 600; i++) { k.drive(DT, 0, 8, t += DT); if (i > 120) { const y = k.hurt(new THREE.Vector3()).y; lo = Math.min(lo, y); hi = Math.max(hi, y); } } expect(lo).toBeGreaterThan(0.7); expect(hi).toBeLessThan(2.3); });
  it('crawl: planted hands and feet hold still', () => { const k = mk(); let t = 0, sum = 0, n = 0; k.sim.set('crawl'); const p = [0, 1, 2, 3].map(() => new THREE.Vector3()), w = [false, false, false, false]; for (let i = 0; i < 500; i++) { k.drive(DT, 0, 6, t += DT); k.gait4.stance.forEach((s, j) => { if (i > 120 && s && w[j]) { sum += k.gait4.pos[j].distanceTo(p[j]); n++; } p[j].copy(k.gait4.pos[j]); w[j] = s; }); } expect(sum / n).toBeLessThan(0.02); });
});
