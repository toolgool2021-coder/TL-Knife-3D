import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Scene } from "../src/vendor/three.js";
import { Bots } from "../src/bots.js";

function setup(solids = []) {
  const bots = new Bots(new Scene(), solids);
  const camera = new PerspectiveCamera(77, 16 / 9, 0.06, 420);
  camera.position.set(0, 1.78, 29);
  const tick = (dt) => bots.update(dt, { p: camera.position });
  const sentry = () =>
    bots.positions().find(({ x, z }) => x === 0 && z > 13 && z < 19);
  return { bots, camera, tick, sentry };
}

test("the opening sightline gives one headshot, then a delay before respawn", () => {
  const { bots, camera, tick, sentry } = setup();
  const start = sentry();
  tick(0.8);
  assert.notDeepEqual(sentry(), start);
  assert.deepEqual(bots.shoot(camera), {
    hit: true,
    killed: true,
    headshot: true,
  });
  assert.equal(sentry(), undefined);
  tick(0.08);
  assert.equal(bots.shoot(camera).hit, false);
  tick(2);
  assert.equal(sentry(), undefined);
  tick(0.8);
  assert.equal(sentry(), undefined);
  assert.equal(bots.positions().length, 10);
  assert.equal(bots.shoot(camera).hit, false);
  assert(bots.positions().some(({ z }) => z > 43));
});

test("armor takes two hits and a knife strike needs close range", () => {
  const { bots, camera, tick, sentry } = setup();
  camera.position.y = 1.3;
  assert.equal(bots.shoot(camera, true).hit, false);
  assert.deepEqual(bots.shoot(camera), {
    hit: true,
    killed: false,
    headshot: false,
  });
  tick(0.35);
  assert.deepEqual(bots.shoot(camera), {
    hit: true,
    killed: true,
    headshot: false,
  });
  const next = setup();
  next.camera.position.z = next.sentry().z + 2;
  next.tick(0);
  assert.equal(next.bots.shoot(next.camera, true).killed, true);
});

test("a wall blocks the shot, even when the target is moving", () => {
  const { bots, camera, tick, sentry } = setup([
    { x: 0, y: 1.5, z: 24, w: 3, h: 3, d: 1 },
  ]);
  tick(0.6);
  assert.ok(sentry());
  assert.equal(bots.shoot(camera).hit, false);
  camera.position.z = 22;
  assert.equal(bots.shoot(camera).headshot, true);
});

test("patrol routes avoid obstacles, including between their endpoints", () => {
  const { bots, tick, sentry } = setup([
    { x: 0, y: 1.5, z: 16, w: 1, h: 3, d: 0.4 },
  ]);
  for (let i = 0; i < 50; i++) {
    tick(0.2);
    assert.equal(sentry(), undefined);
    assert.ok(
      bots
        .positions()
        .every(({ x, z }) => Math.abs(x) > 1 || Math.abs(z - 16) > 0.7),
    );
  }
});

test("the central sentry steps aside as the player runs through the gate", () => {
  const { bots, camera, tick } = setup();
  for (let i = 0; i < 75; i++) {
    camera.position.z -= 0.25;
    tick(1 / 60);
    for (const { x, z } of bots.positions())
      assert.ok(Math.hypot(x, z - camera.position.z) > 0.85);
  }
});

test("The very top of a practice helmet counts but a shot above it misses", () => {
  const { camera, bots } = setup();
  camera.position.y = 2.075;
  assert.equal(bots.shoot(camera).hit, false);
  camera.position.y = 1.978;
  assert.equal(bots.shoot(camera).headshot, true);
});
