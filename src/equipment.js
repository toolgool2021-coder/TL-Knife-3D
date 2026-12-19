import * as T from "./vendor/three.js";
import { group, mesh, mat } from "./models.js";
import { firearms, pistol, grenades } from "./catalog.js";

const unit = new T.BoxGeometry(),
  sphere = new T.IcosahedronGeometry(1, 2),
  ring = new T.RingGeometry(0.44, 0.48, 40),
  bodyMat = mat("#293447", 0.34, 0.75),
  steel = mat("#c1cfe4", 0.28, 0.8);
const markers = new Map(),
  models = new Map(),
  segment = new T.Line3(),
  closest = new T.Vector3();
const v = (...args) => new T.Vector3(...args);
const glow = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
export function itemModel(d) {
  if (!models.has(d)) {
    const root = new T.Group(),
      light = glow(d.color);
    if (d.grenade) {
      const cylinder = (r, h, x, m) => {
        const o = mesh(root, new T.CylinderGeometry(r, r, h, 12), m);
        o.rotation.z = Math.PI / 2;
        o.position.x = x;
      };
      cylinder(0.088, 0.27, 0, bodyMat);
      for (const i of [-1, 1]) {
        cylinder(0.096, 0.024, 0.119 * i, steel);
        cylinder(0.092, 0.022, 0.089 * i, light);
      }
      cylinder(0.065, 0.051, 0.155, bodyMat);
      cylinder(0.052, 0.033, 0.191, light);
      for (let i = 0; i < 8; i++) {
        const stripe = group(root);
        stripe.rotation.x = (i * Math.PI) / 4;
        const bar = mesh(stripe, unit, i % 2 ? steel : light);
        bar.scale.set(0.082, 0.009, 0.018);
        bar.position.y = 0.086;
      }
      const hoop = mesh(root, new T.TorusGeometry(0.046, 0.007, 7, 18), steel);
      hoop.position.set(0.171, 0.095, 0);
    } else {
      const block = (x, y, w, h, m = bodyMat) => {
        const o = mesh(root, unit, m);
        o.position.set(x, y, 0);
        o.scale.set(w, h, 0.116);
        return o;
      };
      block(-0.11, -0.091, 0.13, 0.23).rotation.z = -0.2;
      block(0, 0.045, 0.46, 0.14);
      block(0, 0.1, 0.46, 0.044, light);
      if (d !== pistol) {
        block(-0.34, 0.01, 0.29, 0.109, steel);
        block(0.19, -0.094, 0.124, 0.225).rotation.z = 0.19;
        block(0.336, 0.049, 0.205, 0.124, light);
        block(0.527, 0.053, 0.23, 0.054);
        if (d.zoom > 2) block(0, 0.19, 0.33, 0.091);
      }
    }
    models.set(d, root);
  }
  return models.get(d).clone();
}
// A pickup has no animated parts. Bake the detail meshes into a shared,
// vertex-coloured buffer per item type. Only its outer transform changes.
const groundModels = new Map(),
  groundMaterial = mat("#ffffff", 0.45, 0.35);
groundMaterial.vertexColors = true;
function groundItem(d) {
  if (!groundModels.has(d)) {
    const model = itemModel(d);
    model.updateMatrixWorld(true);
    const pos = [],
      norm = [],
      rgb = [],
      point = new T.Vector3(),
      matrix = new T.Matrix3();
    model.traverse((child) => {
      if (!child.isMesh) return;
      const { attributes, index } = child.geometry;
      const { color } = child.material;
      matrix.getNormalMatrix(child.matrixWorld);
      for (let i = 0; i < (index || attributes.position).count; i++) {
        const j = index ? index.getX(i) : i;
        point
          .fromBufferAttribute(attributes.position, j)
          .applyMatrix4(child.matrixWorld);
        pos.push(point.x, point.y, point.z);
        point
          .fromBufferAttribute(attributes.normal, j)
          .applyNormalMatrix(matrix);
        norm.push(point.x, point.y, point.z);
        rgb.push(color.r, color.g, color.b);
      }
    });
    const geometry = new T.BufferGeometry();
    for (const [name, array] of [
      ["position", pos],
      ["normal", norm],
      ["color", rgb],
    ])
      geometry.setAttribute(name, new T.Float32BufferAttribute(array, 3));
    groundModels.set(d, geometry);
  }
  return new T.Mesh(groundModels.get(d), groundMaterial);
}
export const groundLimit = 24;
export const slotOf = (d) =>
  d?.grenade ? 4 : d === pistol ? 2 : d?.capacity ? 1 : 3;
export class Equipment {
  constructor(scene, g) {
    this.root = group(scene);
    this.g = g;
    this.reset();
  }
  reset() {
    this.effects?.forEach((e) => e.material.dispose());
    this.root.clear();
    this.items = [];
    this.flying = [];
    this.effects = [];
    this.slots = { 2: pistol };
    this.counts = { burst: 0, smoke: 0, emp: 0 };
    this.armor = 0;
    this.kit = false;
    this.buyRemaining = 15;
    this.unspent = true;
    this.lastThrow = 0;
  }
  owned(d) {
    if (d.grenade) return this.counts[d.type];
    if (d.capacity) return this.slots[slotOf(d)] === d;
    return !!this[d.type];
  }
  canBuy(d) {
    const g = this.g;
    if (g.dead || !g.hp || g.mode === "race") return false;
    if (d.type === "kit" && (g.mode !== "bomb" || g.objective.attackSide))
      return false;
    if (this.owned(d) && (!d.grenade || this.owned(d) >= 2)) return false;
    return (
      g.mode === "practice" || (this.buyRemaining > 0 && g.cash >= d.price)
    );
  }
  buy(d) {
    if (!this.canBuy(d)) return false;
    if (this.g.mode !== "practice") this.g.cash -= d.price;
    this.unspent = false;
    if (d.capacity) this.take(d, d.capacity);
    else if (d.grenade) this.counts[d.type]++;
    else if (d.type === "kit") this.kit = true;
    else this.armor = 50;
    return true;
  }
  take(d, ammo) {
    const slot = slotOf(d);
    if (this.slots[slot]) this.discard(this.slots[slot]);
    this.slots[slot] = d;
    this.g.reserve.set(d.type, ammo);
    if (this.g.weapon === d) this.g.ammo = ammo;
  }
  discard(d) {
    if (!this.owned(d) || this.g.mode === "race" || this.g.dead || !this.g.hp)
      return false;
    const g = this.g,
      p = g.player;
    if (d.grenade) this.counts[d.type]--;
    else delete this.slots[slotOf(d)];
    const start = p.p.clone().add(v(0, 0.46, 0)),
      dest = start
        .clone()
        .add(v(-Math.sin(p.yaw), 0, -Math.cos(p.yaw)).multiplyScalar(1.55));
    this.spawn(
      d,
      g.clearPath(start, dest) ? dest : start,
      d === g.weapon ? g.ammo : g.reserve.get(d.type),
    );
    g.emit("drop");
    return true;
  }
  spawn(d, pos, ammo = d.capacity) {
    if (this.items.length >= groundLimit)
      this.root.remove(this.items.shift().root);
    let floor = 0;
    for (const box of this.g.boxes) {
      if (
        box.max.y <= pos.y &&
        pos.x >= box.min.x &&
        pos.x <= box.max.x &&
        pos.z >= box.min.z &&
        pos.z <= box.max.z
      )
        floor = Math.max(floor, box.max.y);
    }
    const root = group(this.root, pos.x, floor + 0.05, pos.z);
    const model = groundItem(d);
    root.add(model);
    if (d.grenade) model.scale.setScalar(1.53);
    if (!markers.has(d)) markers.set(d, glow(d.color));
    const marker = mesh(root, ring, markers.get(d));
    marker.rotation.x = -Math.PI / 2;
    this.items.push({ d, ammo, root, model });
  }
  loot(b) {
    if (this.g.mode === "race") return;
    const loot = [...firearms, ...grenades, ...grenades];
    const d = loot[(b.id * 5 + this.g.wave * 2) % loot.length];
    this.spawn(d, b.p);
  }
  nearby() {
    const g = this.g,
      p = g.player;
    let best,
      dist = 2.38;
    if (!g.hp || g.dead) return;
    const from = p.p.clone().add(v(0, 0.42, 0));
    const to = v();
    for (const item of this.items) {
      if (item.root.position.distanceToSquared(p.p) > 9) continue;
      to.copy(item.root.position);
      to.y += 0.39;
      const d = from.distanceTo(to);
      if (
        d >= dist ||
        !g.clearPath(from, to) ||
        (item.d.grenade && this.owned(item.d) >= 2)
      )
        continue;
      best = item;
      dist = d;
    }
    return best;
  }
  pickup() {
    const item = this.nearby();
    if (!item) return;
    this.root.remove(item.root);
    this.items.splice(this.items.indexOf(item), 1);
    if (item.d.grenade) this.counts[item.d.type]++;
    else this.take(item.d, item.ammo);
    this.g.emit("catch");
    return item.d;
  }
  launch(d, from, dir) {
    if (
      !d?.grenade ||
      !this.owned(d) ||
      this.lastThrow > 0 ||
      !this.g.hp ||
      this.g.dead
    )
      return false;
    this.counts[d.type]--;
    this.lastThrow = 0.6;
    const model = itemModel(d);
    this.root.add(model);
    model.position.copy(from);
    const velocity = dir.clone().multiplyScalar(16);
    velocity.y += 3.8;
    this.flying.push({ model, d, velocity, life: 1.22 });
    this.g.emit("toss");
    return true;
  }
  blocks(a, b) {
    segment.set(a, b);
    return this.effects.some(
      (e) =>
        e.type === "smoke" &&
        segment
          .closestPointToPoint(e.root.position, true, closest)
          .distanceTo(e.root.position) <
          3.6 * e.root.scale.x,
    );
  }
  blast(pos, type) {
    const g = this.g,
      smoke = type === "smoke",
      emp = type === "emp",
      core = type === "core";
    const root = group(this.root, pos.x, pos.y, pos.z);
    const material = new T.MeshBasicMaterial({
      color: smoke ? 0x8191a4 : emp ? 0x44eaff : 0xff9e3d,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      side: T.DoubleSide,
      blending: smoke ? T.NormalBlending : T.AdditiveBlending,
    });
    if (smoke) {
      root.position.y += 1.22;
      for (let i = 0; i < 10; i++) {
        const puff = mesh(root, sphere, material);
        puff.position.set(
          Math.cos(i * 2.4) * 1.4,
          0.52 * Math.sin(i * 2),
          Math.sin(i * 2.4) * 1.4,
        );
        puff.scale.setScalar(2.2 + 0.42 * Math.sin(i));
      }
    } else {
      mesh(root, sphere, material);
      const wave = mesh(root, ring, material);
      wave.scale.setScalar(3.8);
      wave.rotation.x = -Math.PI / 2;
      g.fx.burst(pos, core ? 112 : 60, emp);
    }
    root.scale.setScalar(0.01);
    this.effects.push({
      root,
      material,
      type,
      age: 0,
      life: smoke ? 8 : core ? 1.3 : 0.65,
    });
    g.emit(type, pos.distanceTo(g.player.p));
    if (core || smoke) return;
    for (const b of g.bots) {
      if (!b.root.visible || b.ally) continue;
      const center = b.p.clone().add(v(0, 1, 0)),
        dist = center.distanceTo(pos);
      if (dist > (emp ? 8 : 6.5) || !g.clearPath(pos, center)) continue;
      if (emp) {
        b.stun = 3;
        b.focus = null;
        b.reaction = 1;
      } else g.damageBot(b, Math.round(152 - 22 * dist), true, false, center);
    }
  }
  update(dt) {
    this.buyRemaining = Math.max(0, this.buyRemaining - dt);
    this.lastThrow = Math.max(0, this.lastThrow - dt);
    if (this.lastDisplayTime !== this.g.time) {
      this.lastDisplayTime = this.g.time;
      const height = 0.37 + 0.061 * Math.sin(this.g.time * 3);
      for (const item of this.items) {
        const squared = item.root.position.distanceToSquared(this.g.player.p);
        item.root.visible = squared < 42 * 42;
        item.model.visible = squared < 26 * 26;
        if (!item.model.visible) continue;
        item.model.rotation.y = this.g.time * 1.44;
        item.model.position.y = height;
      }
    }
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const { velocity, model, d } = this.flying[i],
        p = model.position;
      velocity.y -= 18 * dt;
      for (const axis of ["x", "y", "z"]) {
        const next = p.clone();
        next[axis] += velocity[axis] * dt;
        if (
          next.y < 0.19 ||
          Math.abs(next[axis]) > this.g.map.limit ||
          this.g.boxes.some((box) => box.distanceToPoint(next) < 0.15)
        ) {
          velocity[axis] *= -0.45;
          velocity.multiplyScalar(0.88);
        } else p.copy(next);
      }
      model.rotation.z += dt * 11;
      if ((this.flying[i].life -= dt) <= 0) {
        this.root.remove(model);
        this.flying.splice(i, 1);
        this.blast(p, d.type);
      }
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i],
        t = (e.age += dt) / e.life,
        smoke = e.type === "smoke";
      if (t >= 1) {
        this.root.remove(e.root);
        e.material.dispose();
        this.effects.splice(i, 1);
        continue;
      }
      e.root.rotation.y += dt * 0.25;
      e.root.scale.setScalar(
        smoke
          ? Math.min(1, t * 13, (1 - t) * 6)
          : (e.type === "core" ? 9 : 3.8) * (1 - (1 - t) ** 4),
      );
      e.material.opacity = smoke
        ? 0.61 * Math.min(1, (1 - t) * 6)
        : 0.66 * (1 - t) ** 2;
    }
  }
}
