import test from "node:test";
import assert from "node:assert/strict";
import { Object3D, Scene, Vector3 } from "../src/vendor/three.js";
import { Player } from "../src/player.js";
import { Combat } from "../src/combat.js";
import { Animator } from "../src/motion.js";
import { collection } from "../src/catalog.js";
import { Deagle, RELOAD } from "../src/deagle.js";

function fixture(solids = []) {
  const player = new Player(solids);
  const events = [];
  const game = new Combat(new Scene(), player, (e) => events.push(e));
  game.setEnabled(true);
  game.update(0.016, true);
  // Fixed targets for ray and damage tests. Real deployment is tested on each map.
  [
    [0, 17],
    [6, 19],
    [-3.4, 14],
  ].forEach(([x, z], i) => game.bots[i].p.set(x, 0, z));
  const eye = new Vector3(0, 1.78, 29);
  const shoot = (dir = new Vector3(0, 0, -1), gun = true) =>
    game.attack(gun, eye, dir);
  return { game, events, shoot, eye, player };
}
test("Continuous hopping, air steering, speed cap and recovery", () => {
  const p = new Player([]);
  const move = (ticks, forward, jump, side = 0) => {
    for (let n = 0; n < ticks; n++) p.tick(1 / 120, { forward, side, jump });
  };
  move(1, 1, true);
  const initial = p.speed;
  assert(initial > 6 && !p.ground);
  move(190, 1, true);
  assert(p.hops >= 3 && p.speed > initial + 2);
  move(10, 0, true, 1);
  assert(p.v.x > 0 && p.v.z < 0);
  move(1400, 1, true);
  assert(p.speed <= 19.001 && p.speed >= 18);
  move(270, 0, false);
  assert(p.ground && !p.hops && !p.speed);
});
test("A tap just before touchdown is buffered once", () => {
  const p = new Player([]);
  p.tick(1 / 120, { forward: 1, side: 0, jump: true });
  for (let k = 1; k < 162; k++) {
    p.tick(1 / 120, { forward: 1, side: 0, jump: k === 75 });
    if (k === 89) assert.equal(p.hops, 2);
  }
  assert(p.ground);
});
test("First wave, critical hit, cooldown, reload and wave progression", () => {
  const { game, events, shoot, eye } = fixture();
  assert.equal(game.alive, 3);
  assert(shoot());
  assert(events.includes("critical"));
  assert(!shoot());
  assert.equal(game.ammo, 6);
  game.update(0.4, true);
  assert(game.beginReload());
  assert(!shoot());
  game.update(RELOAD, true);
  assert.equal(game.ammo, 7);
  for (const b of game.bots.filter((o) => o.root.visible)) {
    shoot(
      b.p
        .clone()
        .add(new Vector3(0, 1.78, 0))
        .sub(eye)
        .normalize(),
    );
    game.update(0.35, true);
  }
  assert.equal(game.kills, 3);
  game.update(4.1, true);
  assert.equal(game.wave, 2);
  assert.equal(game.alive, 4);
});
test("A solid blocks player hits and energy bolts", () => {
  const { game, shoot, eye } = fixture([
    { x: 0, y: 2, z: 24, w: 4, h: 4, d: 1 },
  ]);
  game.clear();
  const b = game.bots[0];
  b.p.set(0, 0, 18);
  b.root.visible = true;
  b.hp = 100;
  shoot();
  assert.equal(b.hp, 100);
  const orb = game.bolts[0];
  orb.root.visible = true;
  orb.p.set(0, 1, 19);
  orb.velocity.set(0, 0, 12);
  game.updateBolt(orb, 1);
  assert.equal(game.hp, 100);
  assert(!orb.root.visible);
  assert(!game.clearPath(eye, b.p));
});
test("Body hits, close range, automatic reload and free mode", () => {
  const { game, shoot, events, eye } = fixture();
  const b = game.bots[0];
  const center = b.p
    .clone()
    .add(new Vector3(0, 1.05, 0))
    .sub(eye)
    .normalize();
  shoot(center);
  assert.equal(b.hp, 45);
  assert(events.includes("hit"));
  game.update(0.4, true);
  shoot(center);
  assert(!b.root.visible);
  game.update(0.4, true);
  const next = game.bots[1];
  next.p.set(0, 0, 25);
  shoot(undefined, false);
  assert(next.root.visible);
  game.update(0.45, true);
  next.p.set(0, 0, 27);
  shoot(undefined, false);
  assert(!next.root.visible);
  game.setEnabled(false);
  game.ammo = 1;
  game.update(0.5, true);
  shoot();
  game.update(0.5, true);
  assert(game.reload > 0);
  game.update(RELOAD, true);
  assert.equal(game.ammo, 7);
  assert.equal(game.alive, 0);
});
test("An idle player can lose and gets a fresh round", () => {
  const { game, events } = fixture();
  for (let i = 0; i < 2400 && !game.dead; i++) game.update(1 / 60, true);
  assert(events.includes("defeat"));
  assert(!game.hp && !game.alive);
  game.update(2.4, true);
  assert.equal(game.hp, 100);
  assert(events.includes("respawn"));
});
test("All knife gestures settle without a discontinuity", () => {
  for (const item of collection) {
    const a = new Animator(item.type);
    a.update(1, false, false);
    for (const gesture of ["Trick", "Trick", "Trick", "Inspect", "Slash"]) {
      assert(a.play(gesture));
      let angle = 0;
      for (let n = 0; n < 240; n++) {
        const v = a.update(1 / 60, false, false);
        assert(Number.isFinite(v.spin));
        assert(Math.abs(Math.sin((v.spin - angle) / 2)) < 0.4, item.name);
        angle = v.spin;
      }
      assert(Math.abs(Math.sin(angle / 2)) < 0.001);
    }
    a.dispose();
  }
});

test("A thrown Deagle separates from its grip, is caught and can fire", () => {
  const gun = new Deagle(new Scene());
  const right = { mount: new Object3D(), pose() {} },
    left = { mount: new Object3D(), pose() {} };
  const tick = (dt) =>
    gun.update(dt, right, left, {
      x: 0,
      y: 0,
      z: -1.14,
      bank: 0,
      pitch: 0,
      display: 0,
      clock: 0,
    });
  tick(0);
  const rest = gun.prop.position.clone();
  for (let count = 0; count < 2; count++) {
    assert(gun.play("Trick"));
    tick(0.66 / 0.91);
    assert(gun.prop.position.distanceTo(gun.grip) > 0.44);
    assert(gun.open > 0.9);
    if (count === 1) {
      assert(!gun.ready());
      tick(0.12);
    } else tick(0.78 / 0.91);
    assert(gun.ready());
    assert(gun.prop.position.distanceTo(rest) < 0.001);
    assert.equal(gun.open, 0);
  }
  assert(gun.play("Fire"));
  tick(0.037);
  assert(gun.flash.visible && gun.slide.position.x < 0);
  tick(0.35);
  assert(!gun.flash.visible);
  assert(gun.prop.position.distanceTo(rest) < 0.001);
});

import { firearms } from "../src/catalog.js";
import { Longarm } from "../src/longarm.js";
import { ladder } from "../src/combat.js";

test("Every long arm keeps both sockets on the model and has an independent magazine", () => {
  const { game, shoot } = fixture();
  game.setMode("practice");
  for (const d of firearms.slice(1)) {
    game.equip(d);
    game.update(1, true);
    assert(shoot());
    assert.equal(game.ammo, d.capacity - 1);
    const gun = new Longarm(new Scene(), d);
    const right = { mount: new Object3D(), pose() {} },
      left = { mount: new Object3D(), pose() {} };
    for (const action of ["Trick", "Inspect", "Reload", "Fire"]) {
      assert(gun.play(action));
      for (let n = 0; n < 230; n++) {
        gun.update(1 / 60, right, left, {
          x: 0,
          y: 0,
          z: -1.14,
          bank: 0,
          pitch: 0,
          display: 0,
          clock: 0,
        });
        const separation = right.mount.position.distanceTo(gun.prop.position);
        const airborne = action === "Trick" && gun.t > 0.49 && gun.t < 1.98;
        assert(
          separation < (airborne ? 1.15 : 0.16),
          d.type + " " + action + " right " + separation,
        );
        if (airborne && Math.abs(gun.t - 1.205) < 0.02)
          assert(separation > 0.32);
        const leftDistance = left.mount.position.distanceTo(gun.prop.position);
        assert(
          leftDistance < 1.1,
          d.type + " " + action + " left " + leftDistance,
        );
      }
    }
  }
  game.equip(firearms[0]);
  assert.equal(game.ammo, 7);
  game.equip(firearms[1]);
  assert.equal(game.ammo, firearms[1].capacity - 1);
});
test("Race advances once per elimination and ends on the knife stage", () => {
  const { game, shoot, events } = fixture();
  game.setMode("race");
  for (const [i, d] of ladder.entries()) {
    if (d) game.equip(d);
    game.update(1, !!d);
    game.clear();
    const b = game.bots[0];
    b.hp = 1;
    b.root.visible = true;
    b.p.set(0, 0, 27);
    game.alive = 1;
    assert(shoot(undefined, !!d));
    game.update(0.3, !!d);
    assert.equal(game.kills, i + 1);
  }
  assert.equal(events.filter((e) => e === "advance").length, firearms.length);
  assert(events.includes("win"));
});
import { maps, buildMap } from "../src/arenas.js";
import { extras, grenades, pistol } from "../src/catalog.js";

test("Bomb teams, drop, interrupted plant, explosion, side switch and kit", () => {
  const { game: g, player: p, events } = fixture();
  g.setMode("bomb");
  g.update(0.01, true);
  const o = g.objective;
  assert.equal(o.carrier, p);
  assert.equal(g.bots.filter((b) => b.ally && b.root.visible).length, 3);
  assert.equal(g.alive, 4);
  assert(!g.gear.buy(extras.at(-1)));
  assert(o.drop(p));
  assert.equal(o.stage, "drop");
  o.update(0.52, g, true);
  assert.equal(o.carrier, p);
  p.p.copy(o.sites[0].position);
  o.update(1, g, true);
  o.update(0.01, g, false);
  assert.equal(o.progress, 0);
  p.speed = 5;
  o.update(2, g, true);
  assert.equal(o.progress, 0);
  p.speed = 0;
  p.p.x += 0.72;
  o.update(1.6, g, true);
  assert(o.action && !o.action.defusing);
  o.update(1.21, g, true);
  assert.equal(o.core.position.x, p.p.x);
  assert.equal(o.timer, 42);
  assert.equal(o.stage, "defend");
  o.update(42.1, g, false);
  assert(events.includes("core") && events.includes("win"));
  assert.deepEqual(g.score, [1, 0]);
  g.update(3.1, true);
  g.update(0.01, true);
  assert.equal(o.attackSide, false);
  assert.equal(g.round, 2);
  assert.equal(o.carrier, g.bots[0]);
  assert(g.gear.buy(extras.at(-1)));
  const bot = o.carrier;
  bot.p.copy(o.destination.position);
  o.update(2.85, g, false);
  assert.equal(o.stage, "defend");
  p.p.copy(o.core.position).setY(0);
  o.update(1, g, true);
  o.update(0.1, g, false);
  assert.equal(o.disarm, 0);
  o.update(2.81, g, true);
  assert.deepEqual(g.score, [2, 0]);
  g.update(3.1, true);
  g.update(0.01, true);
  assert.equal(o.attackSide, true);
  for (let score = 3; score <= 5; score++) {
    g.finish(true, "");
    assert.equal(g.score[0], score);
    if (score < 5) {
      assert(!g.matchOver);
      g.update(3.1, true);
    }
  }
  assert(g.matchOver);
  g.update(5.1, true);
  assert.equal(g.round, 1);
  assert.deepEqual(g.score, [0, 0]);
});
test("A defending robot can disable the core even after all attackers die", () => {
  const { game: g, player: p, events } = fixture();
  g.setMode("bomb");
  g.update(0.01, true);
  const o = g.objective;
  p.p.copy(o.sites[0].position);
  o.update(2.85, g, true);
  g.hurt(120);
  for (const b of g.bots.filter((b) => b.ally)) g.damageBot(b, 100);
  assert(events.includes("spectate"));
  assert(!g.dead);
  g.bots[0].p.copy(o.site.position);
  o.update(0.1, g, false);
  o.update(5.7, g, false);
  assert(events.includes("defeat"));
});
test("Shop window, armor, swapping and picking up partial magazines", () => {
  const { game: g, shoot } = fixture(),
    gear = g.gear,
    ak = firearms[1],
    m4 = firearms[3];
  assert(gear.buy(ak));
  assert(!gear.buy(ak));
  assert.equal(g.cash, 2000 - ak.price);
  g.equip(ak);
  assert(shoot());
  assert.equal(g.ammo, 29);
  assert(gear.discard(ak));
  assert(!gear.slots[1]);
  assert(!gear.discard(ak));
  g.equip(pistol);
  assert.equal(g.ammo, 7);
  assert(gear.buy(m4));
  g.equip(m4);
  assert.equal(gear.pickup(), ak);
  g.equip(ak);
  assert.equal(g.ammo, 29);
  assert.equal(gear.nearby().d, m4);
  assert(gear.buy(extras[3]));
  g.hurt(14);
  assert(g.hp > 86 && gear.armor < 50);
  gear.buyRemaining = 0;
  g.cash = 6000;
  assert(!gear.buy(m4));
  assert(!gear.buy(grenades[0]));
  g.setMode("race");
  assert(!gear.buy(ak));
  assert(!gear.discard(pistol));
});
test("Grenades are finite, smoke blocks sight, cover stops pulses and EMP expires", () => {
  const { game: g, eye } = fixture([
    { x: 2, y: 1.5, z: 17, w: 0.6, h: 3, d: 5 },
  ]);
  const gear = g.gear,
    b = g.bots[0],
    c = g.bots[1];
  c.p.set(3.5, 0, 17);
  gear.blast(new Vector3(0, 1, 17), "emp");
  assert(b.stun > 0);
  assert.equal(c.stun, 0);
  gear.blast(new Vector3(0, 1, 17), "burst");
  assert(!b.root.visible);
  assert.equal(c.hp, 100);
  const target = new Vector3(0, 1.7, 7);
  assert(g.canSee(eye, target));
  assert(gear.buy(grenades[1]));
  assert(gear.launch(grenades[1], eye, new Vector3(0, 0, -1)));
  for (let i = 0; i < 60; i++) gear.update(0.025);
  assert.equal(gear.flying.length, 0);
  assert(!g.canSee(eye, target));
  assert(!gear.launch(grenades[1], eye, new Vector3(0, 0, -1)));
  gear.update(8.1);
  assert(g.canSee(eye, target));
  gear.blast(c.p, "emp");
  g.update(3.1, true);
  assert.equal(c.stun, 0);
});
for (const key of ["quay", "frost"]) {
  test(
    key +
      " has accessible spawns and bots can retrieve and plant without teleporting",
    () => {
      const { solids } = buildMap(key);
      const p = new Player(solids),
        g = new Combat(new Scene(), p, () => {}, maps[key]);
      g.setMode("bomb");
      g.update(0.01, true);
      const o = g.objective;
      assert.equal(g.bots.filter((b) => b.root.visible).length, 7);
      for (const site of o.sites) {
        assert(g.open(site.position.x, site.position.z));
        assert(g.nav.field(site.position)[g.nav.closest(p.p)] > 0);
      }
      o.drop(p);
      for (const b of g.bots) if (!b.ally) b.stun = 80;
      for (let i = 0; i < 900 && o.stage !== "defend"; i++) {
        const prev = g.bots.map((b) => b.p.clone());
        g.update(0.06, false);
        g.bots.forEach((b, j) => assert(b.p.distanceTo(prev[j]) < 0.35));
      }
      assert.equal(o.stage, "defend");
    },
  );
}
