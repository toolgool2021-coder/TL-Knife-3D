import test from "node:test";
import assert from "node:assert/strict";
import { Scene, Object3D } from "../src/vendor/three.js";
import { collection, firearms } from "../src/catalog.js";
import { Animator } from "../src/motion.js";
import { gestureState } from "../src/knife-pose.js";
import { Deagle } from "../src/deagle.js";
import { Longarm } from "../src/longarm.js";
import { reloadCues, reloadPose } from "../src/handling.js";

const blades = collection.filter((d) => !d.capacity);
test("All blades have distinct attack, trick and inspection paths at equal phase", () => {
  for (const name of ["Slash", "Trick", "Inspect"]) {
    const paths = new Set();
    for (const { type } of blades) {
      const a = new Animator(type);
      a.update(0.5, false, true);
      assert.ok(a.play(name));
      const path = [];
      for (let i = 1; i <= 20; i++) {
        const p = a.update(a.action.getClip().duration / 20, false, true);
        const m = gestureState(type, p, name, i / 20, false);
        for (const value of [
          m.x,
          m.y,
          m.z,
          m.axial,
          m.fan,
          m.roll,
          m.tilt,
          m.turn,
          m.bank,
          p.lift,
          p.turn,
          p.toss,
        ]) {
          assert(Number.isFinite(value), type);
          path.push(value.toFixed(3));
        }
      }
      paths.add(path.join(","));
      a.dispose();
    }
    assert.equal(paths.size, 20, name);
  }
});
test("Interrupting a flourish returns each blade to a closed grip before the strike", () => {
  for (const { type } of blades) {
    const a = new Animator(type);
    a.update(0.5, false, true);
    for (const name of ["Trick", "Inspect", "Trick"]) {
      assert.ok(a.play(name), type);
      const t = a.action.getClip().duration * 0.49;
      a.update(t, false, true);
      assert.equal(a.ready(), false);
      a.update(0.07, false, true);
      assert.equal(a.ready(), false);
      const p = a.update(0.06, false, true);
      assert(a.ready());
      assert.equal(Math.abs(p.open) + Math.abs(p.toss) + Math.abs(p.spin), 0);
      assert(a.play("Slash"));
      a.update(0.5, false, true);
    }
    a.dispose();
  }
});
test("Weapon poses follow nine different paths and always settle back on their sockets", () => {
  const hand = () => ({ mount: new Object3D(), pose() {} });
  const input = {
    x: 0,
    y: 0,
    z: -1.14,
    bank: 0,
    pitch: 0,
    display: 0,
    clock: 0,
  };
  for (const action of ["Fire", "Trick", "Inspect", "Reload"]) {
    const paths = new Set();
    for (const d of firearms) {
      const scene = new Scene(),
        gun = d.type === "deagle" ? new Deagle(scene) : new Longarm(scene, d);
      const right = hand(),
        left = hand();
      const tick = (dt) => gun.update(dt, right, left, input);
      tick(0);
      const pos = gun.prop.position.clone(),
        rot = gun.prop.quaternion.clone();
      const path = [];
      assert(gun.play(action));
      // Sample equal fractions of each gesture to distinguish choreography
      // from merely playing the same animation at a different speed.
      tick(0.001);
      const length =
        action === "Reload"
          ? d.reloadTime
          : action === "Fire"
            ? d.interval
            : ((d.type === "deagle"
                ? action === "Trick"
                  ? 1.39
                  : 1.93
                : action === "Trick"
                  ? 2.78
                  : 3.46) *
                0.001) /
              gun.t;
      for (let i = 0; i < 45; i++) {
        tick(length / 45);
        for (const m of [gun.prop, gun.mag, left.mount]) {
          for (const v of [
            ...m.position.toArray(),
            ...m.quaternion.toArray(),
          ]) {
            assert(Number.isFinite(v), d.type);
            path.push(v.toFixed(3));
          }
        }
      }
      assert.equal(gun.action, "", d.type + " " + action);
      assert(gun.prop.position.distanceTo(pos) < 0.0001, d.type + " " + action);
      assert(gun.prop.quaternion.angleTo(rot) < 0.0001, d.type + " " + action);
      paths.add(path.join(","));
    }
    assert.equal(paths.size, 9, action);
  }
});
test("Every reload sound lines up with the moving parts", () => {
  for (const { type } of firearms) {
    const [[out], [low], [seat], [rack]] = reloadCues[type];
    assert.equal(reloadPose(out, type).travel, 0);
    assert.equal(reloadPose(low, type).travel, 1);
    assert.equal(reloadPose(seat, type).travel, 0);
    assert.equal(reloadPose(rack, type).rack, 1);
    assert.equal(reloadPose(1, type).reach, 0);
  }
});
