import { Vector3 } from "./vendor/three.js";

// A ground clearance grid, shared by the whole team. A flow field is computed
// once for a destination and reused by every agent approaching that area.
const cell = 1.25;
export class Navigation {
  constructor(solids, limit) {
    this.radius = Math.floor(limit / cell);
    const n = (this.size = 2 * this.radius + 1);
    this.free = new Uint8Array(n * n).fill(1);
    this.fields = new Map();
    this.queue = new Int32Array(n * n);
    for (const s of solids) {
      if (s.y - s.h / 2 > 2.15) continue;
      const x0 = Math.ceil((s.x - s.w / 2 - 0.84) / cell),
        x1 = Math.floor((s.x + s.w / 2 + 0.84) / cell);
      const z0 = Math.ceil((s.z - s.d / 2 - 0.84) / cell),
        z1 = Math.floor((s.z + s.d / 2 + 0.84) / cell);
      for (
        let z = Math.max(-this.radius, z0);
        z <= Math.min(this.radius, z1);
        z++
      )
        for (
          let x = Math.max(-this.radius, x0);
          x <= Math.min(this.radius, x1);
          x++
        )
          this.free[(z + this.radius) * n + x + this.radius] = 0;
    }
  }
  index({ x, z }) {
    const clamp = (v) =>
      Math.max(0, Math.min(this.size - 1, Math.round(v / cell) + this.radius));
    return clamp(z) * this.size + clamp(x);
  }
  point(i) {
    return new Vector3(
      ((i % this.size) - this.radius) * cell,
      0,
      (Math.floor(i / this.size) - this.radius) * cell,
    );
  }
  closest(p) {
    const i = this.index(p);
    if (this.free[i]) return i;
    const x = i % this.size,
      z = Math.floor(i / this.size);
    for (let r = 1; r < this.size; r++) {
      let best = -1,
        dist = Infinity;
      for (let a = -r; a <= r; a++)
        for (let b = -r; b <= r; b++) {
          if (
            Math.max(Math.abs(a), Math.abs(b)) !== r ||
            x + a < 0 ||
            x + a >= this.size ||
            z + b < 0 ||
            z + b >= this.size
          )
            continue;
          const k = i + b * this.size + a;
          if (this.free[k] && a * a + b * b < dist) {
            dist = a * a + b * b;
            best = k;
          }
        }
      if (best >= 0) return best;
    }
    return -1;
  }
  field(target) {
    const dest = this.closest(target),
      n = this.size;
    if (this.fields.has(dest)) return this.fields.get(dest);
    // Recycle the oldest field once the cache reaches its limit.
    let buffer;
    if (this.fields.size >= 16) {
      const oldest = this.fields.keys().next().value;
      buffer = this.fields.get(oldest);
      this.fields.delete(oldest);
    }
    const cost = (buffer ?? new Int32Array(n * n)).fill(-1),
      q = this.queue;
    let l = 0,
      h = 0;
    if (dest >= 0) {
      q[h++] = dest;
      cost[dest] = 0;
    }
    const visit = (i, d) => {
      if (this.free[i] && cost[i] < 0) {
        cost[i] = d;
        q[h++] = i;
      }
    };
    while (l < h) {
      const i = q[l++],
        x = i % n,
        d = cost[i] + 1;
      if (x > 0) visit(i - 1, d);
      if (x < n - 1) visit(i + 1, d);
      visit(i - n, d);
      visit(i + n, d);
    }
    this.fields.set(dest, cost);
    return cost;
  }
  // A short, clear lateral step should not flood the entire map.
  // Check both side cells on a diagonal to preserve corner clearance.
  direct(p, target) {
    const dx = target.x - p.x,
      dz = target.z - p.z;
    const length = Math.max(Math.abs(dx), Math.abs(dz));
    if (length > 14) return false;
    const steps = Math.ceil(length / (cell * 0.45));
    let prev = this.index(p);
    if (!this.free[prev]) return false;
    for (let j = 1; j <= steps; j++) {
      const next = this.index({
        x: p.x + (dx * j) / steps,
        z: p.z + (dz * j) / steps,
      });
      if (!this.free[next]) return false;
      const side = (next % this.size) - (prev % this.size);
      if (side && (!this.free[prev + side] || !this.free[next - side]))
        return false;
      prev = next;
    }
    return true;
  }
  next(p, target) {
    if (this.direct(p, target)) return target;
    const field = this.field(target),
      n = this.size;
    let i = this.closest(p);
    if (field[i] <= 0) return field[i] === 0 ? target : p;
    const x = i % n;
    let best = i,
      dist = Infinity;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const k = i + a + n * b;
        if (x + a < 0 || x + a >= n || !(field[k] >= 0) || field[k] >= field[i])
          continue;
        if (a && b && (!this.free[i + a] || !this.free[i + b * n])) continue;
        const score = field[k] + 0.003 * this.point(k).distanceTo(target);
        if (score < dist) {
          dist = score;
          best = k;
        }
      }
    return this.point(best);
  }
}
