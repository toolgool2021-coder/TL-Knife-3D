import { Box3, Ray, Vector3 } from "./vendor/three.js";
import { drone, bolt, Sparks } from "./drones.js";
import { RELOAD } from "./deagle.js";

const vec = (...args) => new Vector3(...args);
import { firearms, pistol } from "./catalog.js";
import { Objective } from "./objective.js";
export const ladder = [pistol, ...firearms.slice(1), null];
const step = vec(),
  offset = vec(),
  aim = vec(),
  hit = vec(),
  bounds = new Box3();
const head = vec(0.7, 0.56, 0.68),
  body = vec(1.17, 1.03, 0.76);

export class Combat {
  constructor(scene, player, emit) {
    this.player = player;
    this.emit = emit;
    this.boxes = player.solids.map(({ x, y, z, w, h, d }) =>
      new Box3().setFromCenterAndSize(vec(x, y, z), vec(w, h, d)),
    );
    this.ray = new Ray();
    this.bots = Array.from({ length: 7 }, (_, id) =>
      Object.assign(drone(scene), { id }),
    );
    this.bolts = Array.from({ length: 20 }, () => bolt(scene));
    this.fx = new Sparks(scene);
    this.time = 0;
    this.mode = "waves";
    this.weapon = pistol;
    this.objective = new Objective(scene);
    this.reset();
  }
  reset() {
    this.hp = 100;
    this.roundWon = false;
    this.objective.reset(this.mode === "bomb");
    this.reserve = new Map();
    this.ammo = this.weapon.capacity;
    this.advance = 0;
    this.wave =
      this.kills =
      this.cooldown =
      this.reload =
      this.dead =
      this.wait =
      this.alive =
        0;
    this.clear();
  }
  equip(data) {
    this.reload = 0;
    if (!data.capacity) return;
    this.reserve.set(this.weapon.type, this.ammo);
    this.weapon = data;
    this.ammo = this.reserve.get(data.type) ?? data.capacity;
  }
  setMode(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.setEnabled(mode !== "practice");
    this.reset();
  }
  finish(win, reason) {
    if (this.dead) return;
    this.dead = win ? 3 : 2.2;
    this.roundWon = win;
    this.clear();
    this.emit(win ? "win" : "defeat", reason);
  }
  clear() {
    for (const b of [...this.bots, ...this.bolts]) b.root.visible = false;
    this.alive = 0;
  }
  setEnabled(value) {
    if (value === this.enabled) return;
    this.enabled = value;
    this.clear();
    this.wave = this.wait = this.dead = 0;
    this.hp = 100;
  }
  // Same solid volumes for sight, projectiles and player hits.
  wallDistance(ray, limit) {
    if (ray.direction.y < 0)
      limit = Math.min(limit, -ray.origin.y / ray.direction.y);
    for (const box of this.boxes) {
      if (ray.intersectBox(box, hit))
        limit = Math.min(limit, ray.origin.distanceTo(hit));
    }
    return limit;
  }
  clearPath(from, to) {
    const length = step.subVectors(to, from).length();
    this.ray.set(from, step.normalize());
    return this.wallDistance(this.ray, length) >= length;
  }
  open(x, z, skip) {
    if (Math.max(Math.abs(x), Math.abs(z)) > 89) return false;
    if (
      this.boxes.some(
        ({ min, max }) =>
          min.y < 2.12 &&
          x > min.x - 0.7 &&
          x < max.x + 0.7 &&
          z > min.z - 0.7 &&
          z < max.z + 0.7,
      )
    )
      return false;
    return !this.bots.some(
      (b) =>
        b !== skip &&
        b.root.visible &&
        (b.p.x - x) ** 2 + (b.p.z - z) ** 2 < 1.84,
    );
  }
  spawn(b) {
    const { p, yaw, height } = this.player;
    const eye = vec(p.x, p.y + height, p.z);
    for (let i = 0; i < 46; i++) {
      const angle =
        yaw +
        (i === 0
          ? [0, -0.56, 0.227, -1.09, 1.25, -1.54, 1.56][b.id]
          : (Math.random() - 0.5) * Math.min(6.28, 2 + i * 0.34));
      const dist =
        i === 0 ? [12, 11, 16, 14, 12, 15, 13][b.id] : 6 + Math.random() * 14;
      const x = p.x - Math.sin(angle) * dist,
        z = p.z - Math.cos(angle) * dist;
      if (!this.open(x, z, b) || !this.clearPath(vec(x, 1.62, z), eye))
        continue;
      b.p.set(x, 0, z);
      b.root.visible = true;
      b.lost = b.age = b.reaction = 0;
      b.attack = 3.1 + b.id * 0.66;
      b.rig.rotation.y = Math.atan2(p.x - x, p.z - z);
      this.fx.burst(vec(x, 0.94, z), 9, true);
      return true;
    }
    return false;
  }
  nextWave() {
    const n = Math.min(7, 3 + Math.floor((this.wave + 1) / 2));
    for (const b of this.bots.slice(0, n)) {
      b.hp = 100;
      if (this.spawn(b)) this.alive++;
    }
    if (!this.alive) {
      this.wait = 0.5;
      return;
    }
    this.hp = Math.min(100, this.hp + 20);
    this.emit("wave", ++this.wave);
  }
  beginReload() {
    if (
      this.dead ||
      this.reload ||
      this.ammo === this.weapon.capacity ||
      this.cooldown > 0
    )
      return false;
    this.reload = RELOAD;
    this.emit("reload");
    return true;
  }
  attack(gun, origin, direction, practice = null) {
    if (this.dead || this.advance > 0 || this.cooldown > 0 || this.reload > 0)
      return false;
    if (gun && !this.ammo) {
      this.beginReload();
      return false;
    }
    if (gun) this.ammo--;
    this.cooldown = gun ? this.weapon.interval : 0.407;
    this.emit(gun ? "fire" : "slash");
    if (practice) {
      const { hit, killed, headshot } = practice.shoot(!gun);
      if (killed) this.kills++;
      if (hit) this.emit(killed ? (headshot ? "critical" : "kill") : "hit");
      return true;
    }
    const ray = this.ray.set(origin, direction);
    const shotgun = gun && this.weapon.type === "nova";
    const range = gun ? (shotgun ? 23 : 165) : 2.5;
    let distance = this.wallDistance(ray, range),
      target,
      critical = false;
    for (const b of this.bots) {
      if (!b.root.visible) continue;
      for (const high of [true, false]) {
        offset.copy(b.p);
        offset.y = b.rig.position.y + (high ? 1.785 : 1.004);
        bounds.setFromCenterAndSize(offset, high ? head : body);
        if (!gun) bounds.expandByScalar(0.16);
        if (shotgun && !high)
          bounds.expandByScalar(Math.min(0.57, 0.041 * b.p.distanceTo(origin)));
        if (!ray.intersectBox(bounds, hit)) continue;
        const d = origin.distanceTo(hit);
        if (d < distance) {
          distance = d;
          critical = high;
          target = b;
        }
      }
    }
    ray.at(Math.max(0, distance - 0.035), hit);
    if (!target) {
      if (gun && distance < range) this.fx.burst(hit, 6);
      return true;
    }
    const damage = shotgun && distance > 12 ? 55 : this.weapon.damage;
    target.hp -= !gun ? 100 : critical ? Math.max(55, damage * 2) : damage;
    target.reaction = 1;
    const kill = target.hp <= 0;
    this.fx.burst(hit, kill ? 34 : 11);
    if (kill) {
      target.root.visible = false;
      this.kills++;
      this.objective.drop(target);
      if (this.mode === "race") this.advance = 0.22;
      if (!--this.alive) this.wait = 2.1;
    }
    this.emit(!kill ? "hit" : critical && gun ? "critical" : "kill");
    return true;
  }
  updateDrone(b, dt) {
    const { p, height } = this.player;
    b.age += dt;
    const defusing = this.objective.stage === "defend" && b.id % 2 === 0;
    const goal = defusing ? this.objective.core.position : p;
    const dx = goal.x - b.p.x,
      dz = goal.z - b.p.z,
      d = Math.max(0.001, Math.hypot(dx, dz));
    b.rig.rotation.y = Math.atan2(p.x - b.p.x, p.z - b.p.z);
    offset.set(b.p.x, 1.09, b.p.z);
    aim.set(p.x, p.y + height * 0.66, p.z);
    const sees = offset.distanceTo(aim) < 38 && this.clearPath(offset, aim);
    b.lost = sees ? 0 : b.lost + dt;
    if (b.lost > 4) {
      if (this.spawn(b)) return;
      b.lost = 3.5;
    }
    b.reaction = Math.max(0, b.reaction - dt * 5);
    b.attack = Math.max(0, b.attack - dt);
    const movement = b.age < 1.35 || b.attack < 0.69 ? 0 : 1 - b.reaction;
    const speed = movement * dt * Math.min(4.3, 1.86 + this.wave * 0.18);
    const chase = defusing ? (d > 1 ? 1 : 0) : d > 3 ? 1 : d < 1.55 ? -1 : 0;
    const strafe = defusing ? 0 : Math.sin(b.age * 1.88 + b.id * 2) * 0.73;
    const x = b.p.x + ((chase * dx + strafe * dz) / d) * speed,
      z = b.p.z + ((chase * dz - strafe * dx) / d) * speed;
    if (this.open(x, b.p.z, b)) b.p.x = x;
    if (this.open(b.p.x, z, b)) b.p.z = z;
    b.animate(this.time, movement);
    if (sees && b.attack <= 0) {
      const orb = this.bolts.find((o) => !o.root.visible);
      if (!orb) return;
      orb.root.visible = true;
      orb.age = 0;
      // Spawn the pulse at the animated emitter, without crossing a wall.
      b.charge.getWorldPosition(orb.p);
      if (!this.clearPath(offset, orb.p)) orb.p.copy(offset);
      orb.root.lookAt(aim);
      orb.velocity
        .subVectors(aim, offset)
        .normalize()
        .multiplyScalar(Math.min(13, 8 + this.wave * 0.44));
      b.attack = Math.max(1.72, 3.45 - this.wave * 0.17) + Math.random() * 0.52;
      this.emit("bolt");
    }
  }
  updateBolt(o, dt) {
    const { p, height } = this.player;
    o.age += dt;
    // Sweep the segment so a long render frame cannot tunnel through cover.
    const length = o.velocity.length() * dt;
    this.ray.set(o.p, step.copy(o.velocity).normalize());
    const wall = this.wallDistance(this.ray, length);
    bounds.min.set(p.x - 0.4, p.y, p.z - 0.4);
    bounds.max.set(p.x + 0.4, p.y + height + 0.07, p.z + 0.4);
    if (
      bounds.containsPoint(o.p) ||
      (this.ray.intersectBox(bounds, hit) && hit.distanceTo(o.p) <= wall)
    ) {
      o.root.visible = false;
      this.hp = Math.max(0, this.hp - 14);
      this.emit("hurt");
      if (!this.hp) {
        this.finish(false, "Броня разрушена");
      }
    } else {
      this.ray.at(wall, o.p);
      if (wall < length || o.age > 5) {
        o.root.visible = false;
        this.fx.burst(o.p, 5);
      }
    }
  }
  update(dt, gun, use = false) {
    this.time += dt;
    this.fx.update(dt);
    if (this.dead) {
      this.dead -= dt;
      if (this.dead <= 0) {
        this.reset();
        this.emit("respawn");
      }
      return;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.reload) {
      this.reload = Math.max(0, this.reload - dt);
      if (!this.reload) this.ammo = this.weapon.capacity;
    }
    if (gun && !this.ammo) this.beginReload();
    if (!this.enabled) return;
    if (this.advance > 0 && (this.advance -= dt) <= 0) {
      if (this.kills === ladder.length)
        return this.finish(true, "Гонка завершена");
      this.emit("advance", ladder[this.kills]);
    }
    if (!this.alive && (this.wait -= dt) <= 0) this.nextWave();
    this.objective.update(dt, this, use);
    for (const b of this.bots) if (b.root.visible) this.updateDrone(b, dt);
    for (const o of this.bolts) if (o.root.visible) this.updateBolt(o, dt);
  }
}
