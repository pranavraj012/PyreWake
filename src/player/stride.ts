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

// Integrate a smooth acceleration and braking ramp. The swing foot leaves and arrives at rest
// in world space, with a long, even pass under the body between the two.
function swingTravel(t: number, ramp: number) {
  const edge = Math.min(t, 1 - t);
  if (edge >= ramp) return (t - ramp / 2) / (1 - ramp);
  const u = edge / ramp, d = ramp * u ** 3 * (1 - u / 2) / (1 - ramp);
  return t < 0.5 ? d : 1 - d;
}

export class Stride {
  /** Left contact at 0, right contact at 0.5. */
  phase = 0;
  /** Share of the cycle a foot is down, for the body to time itself by. */
  duty = 0.61;
  private cycle = 1;
  readonly pos = [V(), V()];
  readonly pitch = [0, 0];
  readonly yaw = [0, 0];
  readonly landed: number[] = [];
  readonly contact = [V(), V()];
  private readonly plant = [V(), V()];
  private readonly from = [V(), V()];
  private readonly destination = [V(), V()];
  private readonly heading = [0, 0];
  private readonly fromHeading = [0, 0];
  private readonly fromPitch = [0, 0];
  private readonly swingStart = [0, 0];
  private readonly down = [true, true];
  private readonly entering = [false, false];
  private readonly inv = new THREE.Matrix4();
  private readonly local = V();
  private readonly travel = V();
  private readonly target = V();
  private readonly rolled = V();

  get stance() { return this.down; }

  advance(dt: number, speed: number, run: number, sprint: number, start?: number) {
    this.cycle = mix(1.18 * Math.sqrt(clamp(speed / 1.75, 0.12, 2)), 1.60, run) + 0.20 * sprint;
    const step = dt * this.cycle, duty = mix(0.61, 0.31, run) - 0.035 * sprint;
    if (start !== undefined) {
      this.phase = start;
      this.duty = duty;
    }
    // A changing pace cannot move the toe-off boundary faster than either leg.
    this.duty += clamp(duty - this.duty, -step * 0.55, step * 0.55);
    this.phase = (this.phase + step) % 1;
  }

  adopt(at: THREE.Vector3[], heading: [number, number], pitch: [number, number], groundY: number) {
    for (let i = 0; i < 2; i++) {
      const u = (this.phase + i * 0.5) % 1;
      this.plant[i].copy(at[i]);
      this.pos[i].copy(at[i]);
      this.heading[i] = heading[i];
      this.pitch[i] = pitch[i];
      this.down[i] = u < this.duty;
      this.entering[i] = this.down[i];
      // This boot may already be rolled and carrying weight when a clip or an idle pose hands it over.
      this.roll(this.rolled, at[i], pitch[i], heading[i]).sub(at[i]);
      this.plant[i].sub(this.rolled).y = groundY + ANKLE;
      this.from[i].copy(at[i]);
      this.destination[i].copy(at[i]);
      this.fromHeading[i] = this.heading[i];
      this.fromPitch[i] = this.pitch[i];
      this.swingStart[i] = Math.max(0, (u - this.duty) / (1 - this.duty));
    }
  }

  /** Move existing contacts with the animation workbench's wraparound. */
  translate(dx: number, dz: number) {
    for (const point of [...this.plant, ...this.from, ...this.destination, ...this.pos, ...this.contact]) {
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
    const cycle = this.cycle, duty = this.duty;
    const length = speed * duty / cycle, front = length * mix(0.445, 0.425, run);
    const width = mix(SIDE, 0.085, run) + guard * 0.025;
    const forward = clamp(f.z, -1, 1), rollStrength = 1 - 0.65 * guard;
    const strike = -mix(15, 7 - 3 * spr, run) * forward * rollStrength;
    const toe = mix(32, 47 + 3 * spr, run) * forward * rollStrength;
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1, u = (this.phase + i * 0.5) % 1;
      const goalYaw = rootYaw + (side * mix(6, 3, run) + f.x * mix(15, 7, run)) * DEG;
      const pos = this.pos[i];
      const ground = groundY + ANKLE;
      const want = this.target.set(width * side + front * f.x, ANKLE, front * f.z).applyMatrix4(root);
      if (u < duty) {
        const plant = this.plant[i];
        if (!this.down[i]) {
          plant.copy(this.destination[i]);
          this.landed.push(i);
          const pivot = pivotFor(strike);
          this.contact[i].set(plant.x + pivot * Math.sin(this.heading[i]), groundY, plant.z + pivot * Math.cos(this.heading[i]));
          this.down[i] = true;
          this.entering[i] = false;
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
        this.pitch[i] = this.entering[i]
          ? this.fromPitch[i] * (1 - smooth(k, 0.42, 0.7)) + toe * smooth(k, 0.62, 1)
          : strike * (1 - smooth(k, 0, 0.26)) + toe * smooth(k, 0.52, 1);
        this.roll(pos, plant, this.pitch[i], this.heading[i]);
        if (this.entering[i]) pos.y = Math.max(pos.y, mix(this.from[i].y, pos.y, smooth(k, 0.42, 0.74)));
      } else {
        const leaving = this.down[i];
        if (leaving) {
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
        const dest = this.destination[i];
        if (leaving) dest.copy(want);
        else dest.lerp(want, -Math.expm1(-dt * mix(13, 34, t)));
        const yaw = this.heading[i] = this.fromHeading[i] + wrap(goalYaw - this.fromHeading[i]) * smooth(t, 0, 0.76);
        this.roll(this.rolled, dest, strike, yaw);
        // The heel folds early, passes the standing shin, then lowers as the knee opens for contact.
        const arc = 16 * t * t * (1 - t) ** 2 * (1 + mix(0.35, 0.95, run) * (1 - 2 * t));
        const lift = mix(0.066, 0.31 + 0.085 * spr, run) * (1 - guard * 0.35) * smooth(speed, 0, 1.25);
        // Fold the heel back after release and let the shin reach forward late.
        // Follow the arc between contacts even when the motor turns mid-swing.
        const recovery = 16 * t * t * (1 - t) ** 2 * (2 * t - 1);
        const swing = swingTravel(t, mix(0.31, 0.19, run)) + recovery * run * (0.061 + 0.009 * spr);
        pos.lerpVectors(this.from[i], this.rolled, swing);
        const kick = mix(28, 72 + 7 * spr, run) * forward * (1 - guard * 0.65);
        this.pitch[i] = t < 0.27 ? mix(this.fromPitch[i], kick, smooth(t, 0, 0.27)) : mix(kick, strike, smooth(t, 0.27, 0.93));
        pos.y = Math.max(ground + soleRise(this.pitch[i] * DEG), mix(this.from[i].y, this.rolled.y, smooth(t, 0, 1)) + arc * lift);
      }
      this.yaw[i] = wrap(this.heading[i] - rootYaw) / DEG;
      (i === 0 ? L : R).copy(pos).applyMatrix4(this.inv);
    }
  }
}
