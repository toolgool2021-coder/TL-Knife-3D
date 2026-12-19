import test from "node:test";
import assert from "node:assert/strict";
import { Player } from "../src/player.js";

const forward = { forward: 1, side: 0 };
const hopping = { ...forward, jump: true };
const still = { forward: 0, side: 0 };

function advance(player, input, ticks = 1) {
  for (let i = 0; i < ticks; i++) player.tick(1 / 120, input);
}

function hop(player, input = hopping) {
  advance(player, input);
  assert.ok(!player.ground);
  for (let i = 0; i < 120 && !player.ground; i++) advance(player, input);
  assert.ok(player.ground);
  return player.speed;
}

test("holding jump and forward builds a capped chain and releasing resets it", () => {
  const p = new Player([]);
  let previous = 0;
  for (let count = 1; count <= 12; count++) {
    const speed = hop(p);
    assert.equal(p.hops, count);
    assert.ok(speed <= 19);
    if (previous < 19) assert.ok(speed > previous);
    previous = speed;
  }
  assert.equal(p.speed, 19);
  advance(p, forward, 120);
  assert.equal(p.hops, 0);
  assert.equal(p.speed, 7.5);
  advance(p, hopping);
  assert.equal(p.hops, 1);
});

test("a quick tap buffers just before landing, an early tap or released hold expires", () => {
  for (const press of ["late", "early", "held"]) {
    const p = new Player([]);
    advance(p, hopping);
    advance(p, press === "held" ? hopping : forward, 30);
    if (press === "early") advance(p, hopping);
    for (let i = 0; i < 60 && p.p.y > 0.35; i++)
      advance(p, press === "held" ? hopping : forward);
    assert.ok(p.v.y < 0 && !p.ground);
    if (press === "late") advance(p, hopping);
    advance(p, forward, 10);
    assert.equal(p.ground, press !== "late");
    if (press === "late") assert.equal(p.hops, 2);
    advance(p, forward, 120);
    assert.ok(p.ground);
    assert.equal(p.hops, 0);
  }
});

test("air strafing redirects momentum and respects the speed limit", () => {
  const p = new Player([]);
  for (let i = 0; i < 8; i++) hop(p);
  const before = p.speed;
  advance(p, { forward: 0, side: 1, jump: true }, 60);
  assert.ok(p.v.x > 10 && p.v.z < 0);
  assert.ok(Math.abs(p.speed - before) < 1e-8);
  assert.ok(!p.ground);
});

test("stick strength scales gains and stationary, slow or crouched jumps do not stack", () => {
  const a = new Player([]),
    b = new Player([]);
  for (let i = 0; i < 3; i++) {
    const full = hop(a);
    const half = hop(b, { ...hopping, forward: 0.5 });
    assert.equal(half, full / 2);
  }
  for (const input of [still, { ...forward, walk: true }, { ...forward, duck: true }]) {
    const p = new Player([]);
    for (let i = 0; i < 3; i++) {
      assert.ok(hop(p, { ...input, jump: true }) <= 3.2);
      assert.equal(p.hops, 0);
    }
  }
});

test("a wall stops even a fast chain and a low ceiling cannot farm hops", () => {
  const wall = { x: 0, y: 3, z: -40, w: 10, h: 6, d: 0.2 };
  const p = new Player([wall]);
  advance(p, hopping, 840);
  assert.ok(p.p.z >= wall.z + wall.d / 2 + 0.37);
  assert.equal(p.speed, 0);
  assert.equal(p.hops, 0);

  const under = new Player([{ x: 0, y: 2, z: 29, w: 10, h: 0.4, d: 30 }]);
  advance(under, hopping, 120);
  assert.ok(under.ground);
  assert.equal(under.hops, 0);
});
