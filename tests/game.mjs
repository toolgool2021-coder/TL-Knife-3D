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
  game.update(2, true);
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
    tick(0.66 / 0.7);
    assert(gun.prop.position.distanceTo(gun.grip) > 0.44);
    assert(gun.open > 0.9);
    if (count === 1) {
      assert(!gun.ready());
      tick(0.12);
    } else tick(0.78 / 0.7);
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
        assert(right.mount.position.distanceTo(gun.prop.position) < 0.19);
        assert(left.mount.position.distanceTo(gun.prop.position) < 1.2);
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
test("Bomb drops, can be picked up and armed, then must be defended", () => {
  const { game, player, shoot, events } = fixture();
  game.setMode("bomb");
  game.update(0.01, true);
  const o = game.objective;
  assert(o.carrier);
  shoot();
  assert.equal(o.stage, "drop");
  player.p.copy(o.core.position).setY(0);
  game.update(0.01, true);
  assert.equal(o.stage, "carry");
  player.p.copy(o.sites[0].position);
  o.update(1, game, true);
  o.update(0.01, game, false);
  assert.equal(o.progress, 0);
  o.update(1.55, game, true);
  assert.equal(o.stage, "defend");
  game.clear();
  o.update(16.1, game, false);
  assert(events.includes("win"));
  game.reset();
  o.stage = "defend";
  o.site = o.sites[0];
  game.bots[0].root.visible = true;
  game.bots[0].p.copy(o.core.position);
  o.update(4.1, game, false);
  assert(events.includes("defeat"));
});
