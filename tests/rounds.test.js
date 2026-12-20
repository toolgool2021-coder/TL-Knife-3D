import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Vector3, Quaternion } from "../src/vendor/three.js";
import { Combat } from "../src/combat.js";
import { Player } from "../src/player.js";
import { maps, buildMap } from "../src/arenas.js";
import { collection, firearms, grenades } from "../src/catalog.js";
import { groundLimit } from "../src/equipment.js";
import { cone, applySpread, Recoil } from "../src/recoil.js";
import { Animator } from "../src/motion.js";

// The arena's canvas textures are not needed to exercise its solid walls.
const ctx = new Proxy(
  {},
  { get: (_, key) => (key === "data" ? ctx : () => ctx) },
);
globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
function arena(id = "dust", feedback = () => {}) {
  const player = new Player(buildMap(id).solids);
  return new Combat(new Scene(), player, feedback, maps[id]);
}
for (const id of Object.keys(maps)) {
  test(
    id + " conceals successive waves and both teams' enemy deployments",
    () => {
      const g = arena(id),
        p = g.player;
      function check(count, range) {
        const bots = g.bots.filter((b) => b.root.visible);
        assert.equal(bots.length, count);
        const eye = p.p.clone().setY(p.height);
        for (const b of bots) {
          const d = b.p.distanceTo(p.p);
          assert(d >= (b.ally ? 7 : range));
          if (b.ally) continue;
          for (const y of [0.3, 1.6, 2.13])
            assert(!g.clearPath(eye, b.p.clone().setY(y)));
        }
      }
      g.setMode("waves");
      for (let i = 0; i < 9; i++) {
        g.clear();
        p.yaw += 0.8;
        if (i === 3 || i === 6)
          p.p.copy(g.objective.sites[i / 3 - 1].position).setY(0);
        g.nextWave();
        check(Math.min(7, 3 + Math.floor((i + 1) / 2)), 26);
      }
      g.setMode("bomb");
      g.update(0.01, true);
      check(7, 32);
      g.update(0.29, true);
      assert.equal(g.bots.filter((b) => b.mode === "guard").length, 4);
      assert(g.bots.some((b) => b.mode === "escort"));
      g.score = [0, 1];
      g.reset(true);
      g.update(0.01, true);
      check(7, 32);
      g.update(0.29, true);
      assert.equal(g.bots[0].mode, "deliver");
      assert.equal(g.bots[0], g.objective.carrier);
    },
  );
}
test("Accuracy follows stance immediately, and zero spread leaves the centre ray unchanged", () => {
  const p = new Player([]),
    q = new Quaternion(),
    gun = firearms[1];
  const shot = () => cone(p, gun, false, 100);
  const standing = shot();
  p.tick(1 / 120, { forward: 0, side: 0, duck: true });
  assert(p.height > 1.38 && shot() < standing);
  const crouch = shot();
  p.crouching = false;
  p.speed = 10.5;
  const run = shot();
  p.ground = false;
  assert(crouch < standing && standing < run && run < shot());
  const center = new Vector3(0, 0, -1);
  assert.deepEqual(
    applySpread(center.clone(), q, cone(p, gun, false, 0), () =>
      assert.fail("Zero spread used randomness"),
    ),
    center,
  );
  assert(cone(p, gun, true, 50) < shot() * 0.5);
  const kick = new Recoil();
  kick.impulse(gun, p, false, 45);
  assert(kick.pitch > 0);
  kick.impulse(gun, p, false, 0);
  assert.equal(kick.pitch, 0);
});
test("The raised crown follows the robot when its body tilts", () => {
  for (const tilt of [0, 0.23, -0.2]) {
    const g = arena();
    g.setMode("waves");
    g.update(0.016, true);
    const b = g.bots[0];
    b.p.set(0, 0, 25);
    b.body.rotation.x = tilt;
    const point = b.body.localToWorld(new Vector3(0, 2.086, 0));
    const origin = g.player.p.clone().setY(1.78);
    assert(g.attack(true, origin, point.sub(origin).normalize()));
    assert(!b.root.visible);
  }
});
test("Dropped items are bounded and share one mesh and a marker", () => {
  const g = arena();
  const gear = g.gear;
  const kinds = [...firearms, ...grenades];
  for (let i = 0; i < 600; i++)
    gear.spawn(kinds[i % kinds.length], g.player.p, i);
  assert.equal(gear.items.length, groundLimit);
  assert.equal(gear.root.children.length, groundLimit);
  assert.equal(gear.items[0].ammo, 600 - groundLimit);
  assert.equal(
    new Set(gear.items.map((item) => item.model.geometry)).size,
    kinds.length,
  );
  for (const { root, model } of gear.items) {
    assert.equal(root.children.length, 2);
    assert(model.isMesh && model.children.length === 0);
  }
  gear.items[0].root.position.z -= 48;
  gear.update(0.1);
  assert.equal(gear.items[0].root.visible, false);
  gear.reset();
  assert.equal(gear.root.children.length, 0);
});
test("All nine reloads commit exactly at the last frame, and switches stop further sounds", () => {
  const events = [],
    g = arena("dust", (event) => events.push(event));
  g.setMode("practice");
  for (const d of firearms) {
    g.equip(d);
    g.ammo = 1;
    assert(g.beginReload());
    events.length = 0;
    g.update(d.reloadTime - 0.002, true);
    assert.equal(g.ammo, 1);
    assert.deepEqual(events, ["magOut", "toss", "magIn", "rack"]);
    g.update(0.003, true);
    assert.equal(g.ammo, d.capacity);
    g.ammo = 1;
    g.beginReload();
    g.update(0.05, true);
    g.equip(collection[0]);
    events.length = 0;
    g.update(3, false);
    assert.equal(g.ammo, 1);
    assert.equal(events.length, 0);
  }
  assert.deepEqual(
    firearms.filter((d) => !d.sight).map((d) => d.type),
    ["deagle", "ak"],
  );
  for (const d of firearms) assert.equal(!!d.sight, d.zoom > 1);
});
test("Each blade has a distinct trick and inspection, including the return to rest", () => {
  for (const name of ["Trick", "Inspect"]) {
    const poses = new Set();
    for (const d of collection) {
      const anim = new Animator(d.type);
      anim.update(1, false, false);
      anim.play(name);
      const duration = anim.action.getClip().duration;
      const path = [];
      for (let i = 0; i < 10; i++) {
        const p = anim.update(duration / 10, false, false);
        path.push(
          [p.inward, p.bank, p.travel, p.turn, p.toss, p.hinge].map((n) =>
            n.toFixed(3),
          ),
        );
      }
      poses.add(JSON.stringify(path));
      const end = anim.update(0.05, false, false);
      for (const k of [
        "open",
        "toss",
        "hinge",
        "travel",
        "bank",
        "lift",
        "roll",
      ])
        assert(Math.abs(end[k]) < 1e-4, d.type + " " + k);
      anim.dispose();
    }
    assert.equal(poses.size, 20);
  }
});

test("A confirmed sighting calls one extra defender and the report expires", () => {
  const g = arena();
  g.setMode("bomb");
  g.update(0.01, true);
  const [spotter, sentry, , support] = g.bots;
  const a = g.objective.sites[0].position;
  g.player.p.copy(a).setY(0);
  spotter.p.copy(g.player.p);
  spotter.p.z -= 2;
  const canSee = g.canSee.bind(g);
  g.canSee = (eye, point) =>
    eye.distanceTo(spotter.p) < 3 && point.distanceTo(g.player.p) < 2;
  g.update(0.32, true);
  assert.equal(spotter.focus, g.player);
  assert.equal(sentry.mode, "guard");
  assert.equal(support.mode, "reinforce");
  const sighting = spotter.seen.clone();
  g.canSee = () => false;
  g.player.p.z += 8;
  g.update(0.32, true);
  assert(spotter.seen.equals(sighting));
  g.update(5.3, true);
  assert.equal(support.mode, "guard");
  g.canSee = canSee;
});
