import { Vector3, MathUtils } from "./vendor/three.js";

const JUMP_BUFFER = 0.105;
const CHAIN_WINDOW = 0.09;
const HOP_GAIN = 1.8;
const MAX_SPEED = 19;

export class Player {
  constructor(solids) {
    this.solids = solids;
    this.p = new Vector3(0, 0, 29);
    this.v = new Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.ground = true;
    this.height = 1.78;
    this.wish = new Vector3();
    this.speed = 0;
    this.crouching = false;
    this.hops = 0;
    this.jumpBuffer = 0;
    this.jumpHeld = false;
    this.timeOnGround = 0;
    this.step = 0;
    this.impact = 0;
  }
  overlap(s, x, z) {
    return (
      Math.abs(x - s.x) < s.w / 2 + 0.37 && Math.abs(z - s.z) < s.d / 2 + 0.37
    );
  }
  blocked(x, y, z, h) {
    return this.solids.some(
      (s) =>
        this.overlap(s, x, z) &&
        y < s.y + s.h / 2 - 0.001 &&
        y + h > s.y - s.h / 2 + 0.001,
    );
  }
  tick(dt, input) {
    const { v, p } = this;
    this.crouching = !!input.duck || this.blocked(p.x, p.y, p.z, 1.78);
    const target = input.duck ? 1.12 : 1.78,
      next = MathUtils.damp(this.height, target, 15, dt);
    if (next < this.height || !this.blocked(p.x, p.y, p.z, next))
      this.height = next;
    const forward = input.forward,
      side = input.side;
    const dir = this.wish.set(
      -Math.sin(this.yaw) * forward + Math.cos(this.yaw) * side,
      0,
      -Math.cos(this.yaw) * forward - Math.sin(this.yaw) * side,
    );
    const magnitude = Math.min(1, dir.length());
    dir.normalize();
    // Buffer taps, but don't schedule an extra hop when a held key is released.
    this.jumpBuffer =
      input.jump && !this.jumpHeld
        ? JUMP_BUFFER
        : Math.max(0, this.jumpBuffer - dt);
    this.jumpHeld = input.jump;
    if (this.ground) {
      this.timeOnGround += dt;
      if (this.timeOnGround > CHAIN_WINDOW) this.hops = 0;
    }
    if (
      this.ground &&
      (input.jump || this.jumpBuffer > 0) &&
      !this.blocked(p.x, p.y + 0.12, p.z, this.height)
    ) {
      this.jumpBuffer = 0;
      this.hops =
        !input.duck && !input.walk && (magnitude > 0.1 || this.speed > 1)
          ? this.hops + 1
          : 0;
      // A first hop from rest has a short launch impulse. Chain steering
      // and the analog speed cap are applied by the air controller below.
      if (this.hops === 1 && this.speed < 1)
        v.addScaledVector(dir, 6.65 * magnitude);
      v.y = 7.35;
      this.ground = false;
    }
    const pace = input.duck ? 2.8 : input.walk ? 3.2 : input.run ? 10.5 : 7.5;
    const speed = Math.hypot(v.x, v.z);
    if (this.ground) {
      const k = speed
        ? Math.max(0, 1 - (Math.max(2.5, speed) * 6.6 * dt) / speed)
        : 0;
      v.x *= k;
      v.z *= k;
      const target = pace * magnitude;
      const a = MathUtils.clamp(target - v.dot(dir), 0, 12 * target * dt);
      v.addScaledVector(dir, a);
    } else if (magnitude) {
      const projection = v.dot(dir);
      // Turn into a forward strafe without losing momentum or snapping backwards.
      if (projection > 0) {
        const steer =
          ((1 - Math.exp(-5 * dt * magnitude)) * projection) / speed;
        v.x += (dir.x * speed - v.x) * steer;
        v.z += (dir.z * speed - v.z) * steer;
        const scale = speed / Math.hypot(v.x, v.z);
        v.x *= scale;
        v.z *= scale;
      }
      // A sideways strafe adds only its missing component. Chained jumps can
      // also build speed in a straight line, including with an analog stick.
      const strafe = 3.2 * magnitude - v.dot(dir);
      const boost =
        this.hops && !input.walk && !input.duck
          ? Math.min(MAX_SPEED, pace + (this.hops - 1) * HOP_GAIN) * magnitude -
            speed
          : 0;
      const a = MathUtils.clamp(
        Math.max(strafe, boost),
        0,
        22.4 * magnitude * dt,
      );
      v.addScaledVector(dir, a);
    }
    const hs = Math.hypot(v.x, v.z);
    if (hs > MAX_SPEED) {
      v.x *= MAX_SPEED / hs;
      v.z *= MAX_SPEED / hs;
    }
    for (const axis of ["x", "z"]) {
      const old = p[axis];
      p[axis] += v[axis] * dt;
      if (this.blocked(p.x, p.y, p.z, this.height)) {
        if (this.ground && !this.blocked(p.x, p.y + 0.46, p.z, this.height))
          p.y += 0.46;
        else {
          p[axis] = old;
          v[axis] = 0;
        }
      }
    }
    let floor = 0,
      ceiling = Infinity;
    for (const s of this.solids) {
      if (!this.overlap(s, p.x, p.z)) continue;
      const top = s.y + s.h / 2,
        bottom = s.y - s.h / 2;
      if (top <= p.y + 0.001) floor = Math.max(floor, top);
      if (bottom >= p.y + this.height - 0.001)
        ceiling = Math.min(ceiling, bottom);
    }
    v.y -= 22 * dt;
    p.y += v.y * dt;
    if (p.y + this.height > ceiling) {
      p.y = ceiling - this.height;
      v.y = Math.min(0, v.y);
    }
    if (p.y <= floor) {
      if (!this.ground) {
        this.impact = Math.min(0.12, -v.y * 0.01);
        this.timeOnGround = 0;
      }
      p.y = floor;
      v.y = 0;
      this.ground = true;
    } else this.ground = false;
    this.speed = Math.hypot(v.x, v.z);
    if (this.speed === 0 || (this.ground && this.speed < 0.1)) this.hops = 0;
    this.step += this.speed * dt;
    this.impact *= Math.exp(-dt * 13);
  }
}
