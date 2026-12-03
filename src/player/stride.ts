// The hero's legs on the move. A stance locks to the ground, and a swing reaches for the next contact in world space.
import * as THREE from 'three';

const V = () => new THREE.Vector3(), clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp, DEG = Math.PI / 180;
const smooth = THREE.MathUtils.smoothstep;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const ANKLE = 0.09, SIDE = 0.1;
// Heel and toe edge of the forged boot's sole, measured from the ankle.
const HEEL = -0.07, TOE = 0.205;
const pivotFor = (pitch: number) => pitch < 0 ? HEEL : TOE;
const soleRise = (pitch: number) => pivotFor(pitch) * Math.sin(pitch) + ANKLE * (Math.cos(pitch) - 1);

export class Stride {
  /** Left contact at 0, right contact at 0.5. */
  phase = 0;
  /** Share of the cycle a foot is down, for the body to time itself by. */
  duty = 0.58;
  readonly pos = [V(), V()];
  readonly pitch = [0, 0];
  readonly yaw = [0, 0];
  readonly landed: number[] = [];
  readonly contact = [V(), V()];
  private readonly plant = [V(), V()];
  private readonly from = [V(), V()];
  private readonly heading = [0, 0];
  private readonly fromHeading = [0, 0];
  private readonly fromPitch = [0, 0];
  private readonly swingStart = [0, 0];
  private readonly down = [true, true];
  private readonly inv = new THREE.Matrix4();
  private readonly local = V();
  private readonly travel = V();
  private readonly target = V();
  private readonly rolled = V();

  get stance() { return this.down; }

  reset(at: THREE.Vector3[], phase: number, heading: [number, number], pitch: [number, number], pace: number) {
    this.phase = phase;
    this.duty = mix(0.58, 0.2, pace);
    const stepHeight = this.duty > 0.5 ? 0.07 : 0.1;
    for (let i = 0; i < 2; i++) {
      const u = (phase + i * 0.5) % 1;
      this.plant[i].copy(at[i]);
      this.pos[i].copy(at[i]);
      this.heading[i] = heading[i];
      this.pitch[i] = pitch[i];
      this.down[i] = u < this.duty && Math.abs(at[i].y - at[1 - i].y) < stepHeight;
      this.from[i].copy(at[i]);
      this.fromHeading[i] = this.heading[i];
      this.fromPitch[i] = this.pitch[i];
      this.swingStart[i] = Math.max(0, (u - this.duty) / (1 - this.duty));
    }
  }

  /** Move existing contacts with the animation workbench's wraparound. */
  translate(dx: number, dz: number) {
    for (const point of [...this.plant, ...this.from, ...this.pos, ...this.contact]) {
      point.x += dx;
      point.z += dz;
    }
  }

  private roll(out: THREE.Vector3, ankle: THREE.Vector3, pitch: number, yaw: number) {
    const p = pitch * DEG, pivot = pivotFor(p);
    const z = pivot * (1 - Math.cos(p)) + ANKLE * Math.sin(p);
    return out.set(ankle.x + z * Math.sin(yaw), ankle.y + soleRise(p), ankle.z + z * Math.cos(yaw));
  }

  /** World velocity predicts where the swinging foot can land. L and R come back in character space. */
  update(dt: number, vel: THREE.Vector3, root: THREE.Matrix4, run: number, spr: number, L: THREE.Vector3, R: THREE.Vector3, groundY = 0, guard = 0) {
    this.inv.copy(root).invert();
    this.landed.length = 0;
    const speed = Math.hypot(vel.x, vel.z), f = this.travel.set(vel.x, 0, vel.z).transformDirection(this.inv);
    f.y = 0;
    f.normalize();
    const rootYaw = Math.atan2(root.elements[8], root.elements[10]);
    const cycle = mix(1.28 * Math.sqrt(clamp(speed / 1.75, 0.12, 2)), 1.5, run) + 0.25 * spr;
    const advance = dt * cycle;
    const oldDuty = this.duty, wantDuty = mix(0.58, 0.2, run) - 0.02 * spr;
    // Changing paces must not flip a swinging foot into stance before it finishes its arc.
    const duty = this.duty += clamp(wantDuty - oldDuty, -advance * 0.65, advance * 0.65);
    const length = speed * duty / cycle, front = length * mix(0.42, 0.36, run);
    const width = mix(SIDE, 0.076, run) + guard * 0.025;
    const strike = -mix(14, 7, run) * (1 - 0.55 * guard);
    const toe = mix(34, 46, run) * (1 - 0.45 * guard);
    const oldPhase = this.phase;
    this.phase = (oldPhase + advance) % 1;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1, u = (this.phase + i * 0.5) % 1;
      const goalYaw = rootYaw + (side * mix(6, 3, run) + f.x * mix(15, 7, run)) * DEG;
      const pos = this.pos[i];
      const ground = groundY + ANKLE;
      const want = this.target.set(width * side + front * f.x, ANKLE, front * f.z).applyMatrix4(root);
      if (u < duty) {
        const plant = this.plant[i];
        if (!this.down[i]) {
          // Evaluate the destination at the crossing rather than pinning the previous frame's airborne sample.
          plant.copy(want).addScaledVector(vel, -u / cycle);
          this.heading[i] = goalYaw;
          this.landed.push(i);
          this.contact[i].set(plant.x + HEEL * Math.sin(goalYaw), groundY, plant.z + HEEL * Math.cos(goalYaw));
          this.down[i] = true;
        }
        plant.y = ground;
        const k = u / duty;
        const local = this.local.copy(plant).applyMatrix4(this.inv);
        const ahead = front - length * k;
        const dx = local.x - (width * side + ahead * f.x), dz = local.z - ahead * f.z;
        const stretch = Math.hypot(dx, dz);
        // At a hard pivot the old contact can become unreachable. Release only the part outside the leg's range.
        if (stretch > 0.28) {
          const correction = 1 - 0.28 / stretch;
          local.x -= dx * correction;
          local.z -= dz * correction;
          plant.copy(local).applyMatrix4(root);
          plant.y = ground;
        }
        this.pitch[i] = strike * (1 - smooth(k, 0, 0.23)) + toe * smooth(k, 0.52, 1);
        this.roll(pos, plant, this.pitch[i], this.heading[i]);
      } else {
        if (this.down[i]) {
          this.from[i].copy(pos);
          this.fromHeading[i] = this.heading[i];
          this.fromPitch[i] = this.pitch[i];
          this.swingStart[i] = 0;
          this.down[i] = false;
        }
        const raw = (u - duty) / (1 - duty);
        const t = clamp((raw - this.swingStart[i]) / (1 - this.swingStart[i]), 0, 1);
        // The foot leaves its world contact before following the moving body. Near touchdown the reach settles under the hip.
        want.addScaledVector(vel, (1 - u) / cycle).setY(ground);
        const yaw = this.heading[i] = this.fromHeading[i] + wrap(goalYaw - this.fromHeading[i]) * smooth(t, 0, 0.76);
        this.roll(this.rolled, want, strike, yaw);
        const arc = mix(Math.sin(Math.PI * t) ** 1.3, Math.sin(Math.PI * t ** 0.82), run);
        const lift = mix(0.075, 0.23 + 0.08 * spr, run) * (1 - guard * 0.25) * smooth(speed, 0, 1.25);
        const swing = mix(smooth(t, 0, 1), smooth(t, 0.06, 0.92), run);
        pos.lerpVectors(this.from[i], this.rolled, swing);
        const kick = mix(20, 76, run) * (1 - guard * 0.5);
        this.pitch[i] = t < 0.32 ? mix(this.fromPitch[i], kick, smooth(t, 0, 0.32)) : mix(kick, strike, smooth(t, 0.32, 1));
        pos.y = Math.max(ground + soleRise(this.pitch[i] * DEG), mix(this.from[i].y, this.rolled.y, smooth(t, 0, 1)) + arc * lift);
      }
      this.yaw[i] = wrap(this.heading[i] - rootYaw) / DEG;
      (i === 0 ? L : R).copy(pos).applyMatrix4(this.inv);
    }
  }
}
