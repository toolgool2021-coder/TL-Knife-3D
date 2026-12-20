import test from "node:test";
import assert from "node:assert/strict";
import { Scene, PerspectiveCamera } from "../src/vendor/three.js";
import { drone, squad } from "../src/drones.js";
import { Navigation } from "../src/navigation.js";
test("Seven robots, status lights and shadows fit in five reusable batches", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(72, 1, 0.02, 100);
  const bots = Array.from({ length: 7 }, (_, id) => {
    const b = Object.assign(drone(), {
      id,
      stun: id % 2,
      hp: 100,
      attack: 0.3,
      reaction: 0,
      fired: 0,
    });
    b.setTeam(id % 2);
    b.root.visible = true;
    b.p.set(id - 3, 0, -12);
    b.animate(1, 1);
    return b;
  });
  const render = squad(scene, bots);
  render(camera);
  assert.equal(scene.children.length, 5);
  let rendered = 0;
  for (const mesh of scene.children) {
    assert(mesh.isInstancedMesh && mesh.count > 0);
    assert(mesh.count <= mesh.instanceMatrix.count);
    rendered += mesh.count;
  }
  assert(rendered > 7 * 30);
  camera.rotation.y = Math.PI;
  render(camera);
  assert(scene.children.every((m) => m.count === 0 && !m.visible));
  camera.rotation.y = 0;
  bots.forEach((b) => (b.root.visible = false));
  render(camera);
  assert(scene.children.every((m) => m.count === 0));
});
test("Short AI steps avoid filling the map, and routes do not cut corners", () => {
  const nav = new Navigation([{ x: 0, y: 1, z: 0, w: 1, h: 2, d: 1 }], 32);
  const from = { x: 0, z: 5 },
    to = { x: 3, z: 5 };
  assert.equal(nav.next(from, to), to);
  assert.equal(nav.fields.size, 0);
  assert(!nav.direct(from, { x: 0, z: -5 }));
  assert(!nav.direct({ x: 1.25, z: 2.5 }, { x: 2.5, z: 1.25 }));
  for (let i = 0; i < 37; i++) nav.field({ x: i - 19, z: -10 });
  assert.equal(nav.fields.size, 16);
});
