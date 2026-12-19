import test from "node:test";
import assert from "node:assert/strict";
import { collection, pistol } from "../src/catalog.js";
import { Animator } from "../src/motion.js";

test("each knife alternates full rotations and settles into the grip", () => {
  for (const { type } of collection.filter((d) => d !== pistol)) {
    const cues = [];
    const anim = new Animator(type, { play: (cue) => cues.push(cue) });
    anim.update(0.4, false, false);
    for (const turns of [-1, 2]) {
      assert.ok(anim.play("Trick"), type);
      const length = anim.action.getClip().duration;
      const mid = anim.update(length * 0.49, false, false);
      assert.ok(Math.abs(mid.spin - turns * Math.PI) < 1e-5, type);
      assert.ok(mid.open > 0.3);
      assert.equal(anim.play("Slash"), false);
      const end = anim.update(length * 0.52, false, false);
      assert.ok(Math.abs(end.spin - 2 * turns * Math.PI) < 1e-5);
      for (const key of ["open", "hinge", "toss", "inward", "lift", "roll", "turn", "tilt"])
        assert.ok(Math.abs(end[key]) < 1e-5, type + " " + key);
    }
    assert.deepEqual(cues, ["toss", "catch", "toss", "catch"]);
    assert.ok(anim.play("Slash"));
    anim.dispose();
  }
});
