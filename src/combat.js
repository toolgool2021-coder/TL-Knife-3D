import { Box3, Ray, Vector3 } from "./vendor/three.js";
import { drone, bolt, Sparks } from "./drones.js";
import { RELOAD } from "./deagle.js";

import { maps } from "./arenas.js";
import { Navigation } from "./navigation.js";
import { Equipment } from "./equipment.js";
import { startBot, think } from "./ai.js";
import { Player } from "./player.js";

import { firearms, pistol } from "./catalog.js";
import { Objective } from "./objective.js";
const vec = (...args) => new Vector3(...args);
export const ladder = [pistol, ...firearms.slice(1), null];
const step = vec(),
  offset = vec(),
  hit = vec(),
  bounds = new Box3();
const head = vec(0.7, 0.56, 0.68),
  body = vec(1.17, 1.03, 0.76);

export class Combat {
  constructor(scene, player, emit, map = maps.dust) {
    this.map = map;
    this.nav = new Navigation(player.solids, map.limit);
    this.cover = player.solids
      .filter((s) => s.h > 1.6 && s.y - s.h / 2 < 1)
      .flatMap((s) =>
        [-1, 1].flatMap((sign) => [
          vec(s.x + sign * (s.w / 2 + 1.5), 0, s.z),
          vec(s.x, 0, s.z + sign * (s.d / 2 + 1.5)),
        ]),
      )
      .filter((p) => this.nav.free[this.nav.index(p)]);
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
    this.objective = new Objective(scene, map);
    this.gear = new Equipment(scene, this);
    this.reset();
  }
  reset(continuing = false) {
    this.clear();
    if (!continuing) {
      this.score = [0, 0];
      this.kills = 0;
      this.cash = 2000;
    } else
      this.cash = Math.min(6000, this.cash + (this.roundWon ? 1750 : 1450));
    this.round = 1 + this.score[0] + this.score[1];
    this.hp = 100;
    this.roundWon = this.matchOver = false;
    this.objective.reset(this.mode === "bomb", this);
    this.gear.reset();
    this.reserve = new Map();
    this.weapon = pistol;
    this.ammo = pistol.capacity;
    this.wave =
      this.advance =
      this.cooldown =
      this.reload =
      this.dead =
      this.wait =
        0;
    Object.assign(this.player, new Player(this.player.solids));
    if (this.mode === "bomb" && !this.objective.attackSide) {
      const [x, z] = this.map.defense;
      this.player.p.set(x, 0, z);
      this.player.yaw = Math.PI;
    }
  }
  equip(data) {
    this.reload = 0;
    if (!data.capacity) return;
    this.reserve.set(this.weapon.type, this.ammo);
    this.weapon = data;
    this.ammo = this.reserve.get(data.type) ?? data.capacity;
  }
  setMode(mode) {
    this.mode = mode;
    this.setEnabled(mode !== "practice");
    this.reset();
  }
  finish(win, reason) {
    if (this.dead) return;
    if (this.mode === "bomb") {
      this.score[win ? 0 : 1]++;
      this.matchOver = this.score.some((n) => n >= 3);
    }
    this.dead = this.matchOver ? 5 : win ? 3 : 2.2;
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
    if (length < 1e-6) return true;
    this.ray.set(from, step.normalize());
    return this.wallDistance(this.ray, length) >= length;
  }
  canSee(from, to) {
    return !this.gear.blocks(from, to) && this.clearPath(from, to);
  }
  open(x, z, skip) {
    if (Math.max(Math.abs(x), Math.abs(z)) > this.map.limit) return false;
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
  spawn(b, x, z, ally = false) {
    const pos = vec(x, 0, z),
      field = this.nav.field(this.player.p);
    for (let i = 0; i < 72; i++) {
      const r = Math.sqrt(i) * 1.55;
      const candidate = vec(
        x + Math.cos(i * 2.4) * r,
        0,
        z + Math.sin(i * 2.4) * r,
      );
      const id = this.nav.closest(candidate);
      if (field[id] < 0) continue;
      pos.copy(i === 0 && this.open(x, z, b) ? candidate : this.nav.point(id));
      if (
        !this.open(pos.x, pos.z, b) ||
        pos.distanceTo(this.player.p) < (ally ? 1.8 : 5.9)
      )
        continue;
      startBot(b, pos, ally, this.time);
      b.rig.rotation.y =
        Math.atan2(this.player.p.x - pos.x, this.player.p.z - pos.z) +
        (ally ? Math.PI : 0);
      if (!ally) this.alive++;
      this.fx.burst(pos.clone().setY(0.94), 9, true);
      return true;
    }
    return false;
  }
  teams() {
    this.wave = this.round;
    for (const b of this.bots) {
      const ally = b.id >= 4;
      const [x, z] =
        ally === this.objective.attackSide ? this.map.base : this.map.defense;
      const i = b.id % 4;
      this.spawn(
        b,
        x + [2.6, -2.6, 5.2, 0][i],
        z + (i === 3 ? 0 : 2.45) * (z > 0 ? -1 : 1),
        ally,
      );
    }
    this.emit("round", this.round);
  }
  nextWave() {
    const n = Math.min(7, 3 + Math.floor((this.wave + 1) / 2));
    const p = this.player.p,
      eye = p.clone().add(vec(0, this.player.height, 0));
    for (const b of this.bots.slice(0, n)) {
      if (!this.wave) {
        this.spawn(
          b,
          ...[
            [0, 17],
            [6, 19],
            [-3.4, 14],
          ][b.id],
        );
        continue;
      }
      const angle = b.id * 2.4 + this.wave;
      for (let i = 0; i < 24; i++) {
        const a = angle + i * 0.54,
          dist = 15 + (i % 8);
        const q = this.nav.point(
          this.nav.closest(
            vec(p.x + Math.cos(a) * dist, 0, p.z + Math.sin(a) * dist),
          ),
        );
        if (i < 15 && this.canSee(eye, q.clone().setY(1.6))) continue;
        if (this.spawn(b, q.x, q.z)) break;
      }
    }
    if (!this.alive) {
      this.wait = 0.5;
      return;
    }
    if (this.wave && this.mode === "waves") {
      this.cash = Math.min(6000, this.cash + 450);
      this.gear.buyRemaining = 10;
    }
    this.hp = Math.min(100, this.hp + 20);
    this.emit("wave", ++this.wave);
  }
  beginReload() {
    if (
      this.dead ||
      !this.hp ||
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
    if (
      !this.hp ||
      this.dead ||
      this.advance > 0 ||
      this.cooldown > 0 ||
      this.reload > 0
    )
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
      if (!b.root.visible || b.ally) continue;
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
    this.damageBot(
      target,
      !gun ? 100 : critical ? Math.max(55, damage * 2) : damage,
      true,
      critical && gun,
      hit,
    );
    return true;
  }
  damageBot(b, amount, credit = false, critical = false, at = b.p) {
    if (!b.root.visible) return;
    b.hp -= amount;
    b.reaction = 1;
    const kill = b.hp <= 0;
    this.fx.burst(at, kill ? 34 : 11, b.ally);
    if (kill) {
      b.root.visible = false;
      this.objective.drop(b);
      this.gear.loot(b);
      if (credit) {
        this.kills++;
        this.cash = Math.min(6000, this.cash + 150);
        if (this.mode === "race") this.advance = 0.22;
      }
      if (!b.ally && !--this.alive) this.wait = 2.1;
    }
    if (credit) this.emit(!kill ? "hit" : critical ? "critical" : "kill");
  }
  hurt(amount) {
    const absorbed = Math.min(this.gear.armor, Math.ceil(amount * 0.62));
    this.gear.armor -= absorbed;
    this.hp = Math.max(0, this.hp - amount + absorbed);
    this.emit("hurt");
    if (!this.hp) {
      this.objective.drop(this.player);
      if (this.mode !== "bomb") this.finish(false, "Броня разрушена");
      else this.emit("spectate");
    }
  }
  updateBolt(o, dt) {
    o.age += dt;
    const length = o.velocity.length() * dt;
    this.ray.set(o.p, step.copy(o.velocity).normalize());
    let distance = this.wallDistance(this.ray, length),
      victim = null;
    const test = (actor, r, h) => {
      const p = actor.p;
      bounds.min.set(p.x - r, p.y, p.z - r);
      bounds.max.set(p.x + r, p.y + h, p.z + r);
      if (bounds.containsPoint(o.p)) {
        victim = actor;
        distance = 0;
      } else if (
        this.ray.intersectBox(bounds, hit) &&
        hit.distanceTo(o.p) <= distance
      ) {
        victim = actor;
        distance = hit.distanceTo(o.p);
      }
    };
    if (!o.ally && this.hp) test(this.player, 0.4, this.player.height + 0.07);
    if (this.mode === "bomb")
      for (const b of this.bots)
        if (b.root.visible && b.ally !== o.ally) test(b, 0.49, 2.06);
    this.ray.at(distance, o.p);
    if (victim || distance < length || o.age > 5) {
      o.root.visible = false;
      if (victim === this.player) this.hurt(14);
      else if (victim) this.damageBot(victim, 22, false, false, o.p);
      else this.fx.burst(o.p, 5);
    }
  }
  update(dt, gun, use = false) {
    this.time += dt;
    this.fx.update(dt);
    if (this.dead) {
      this.gear.update(dt);
      this.dead -= dt;
      if (this.dead <= 0) {
        this.reset(this.mode === "bomb" && !this.matchOver);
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
    if (this.advance > 0 && (this.advance -= dt) <= 0) {
      if (this.kills === ladder.length)
        return this.finish(true, "Гонка завершена");
      this.emit("advance", ladder[this.kills]);
    }
    if (this.enabled) {
      if (this.mode === "bomb") {
        if (!this.wave) this.teams();
      } else if (!this.alive && (this.wait -= dt) <= 0) this.nextWave();
    }
    // Keep projectiles and AI independent of the rendering frame rate.
    const steps = Math.max(1, Math.ceil(dt * 40)),
      h = dt / steps;
    for (let i = 0; i < steps && !this.dead; i++) {
      this.gear.update(h);
      if (!this.enabled) continue;
      this.objective.update(h, this, use);
      for (const b of this.bots) if (b.root.visible) think(b, this, h);
      for (const o of this.bolts) if (o.root.visible) this.updateBolt(o, h);
    }
  }
}
