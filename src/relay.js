import * as T from "./vendor/three.js";
import { group, mesh, mat } from "./models.js";

const shell = mat("#182333", 0.41, 0.45),
  rail = mat("#697689", 0.32, 0.5);
const block = new T.BoxGeometry(),
  cell = new T.CylinderGeometry(0.13, 0.13, 0.53, 14);
const paint = (color) => new T.MeshBasicMaterial({ color, toneMapped: false });
const idle = paint(0x314056),
  white = paint(0xe6f8ff);

// The same animated game object is visible in hand and on the site.
export function relay(parent) {
  const root = group(parent),
    lamp = paint(0xffc152),
    bars = [];
  function box(x, y, z, w, h, d, m) {
    const part = mesh(root, block, m);
    part.position.set(x, y, z);
    part.scale.set(w, h, d);
    return part;
  }
  box(0, 0, 0, 1.13, 0.72, 0.29, shell);
  box(0, 0.014, 0.152, 0.77, 0.55, 0.042, rail);
  box(0, 0.027, 0.189, 0.718, 0.485, 0.042, mat("#07101b"));
  for (const s of [-1, 1]) {
    mesh(root, cell, rail).position.set(s * 0.497, 0, 0.084);
    for (const y of [-0.253, -0.18, 0.18, 0.253]) {
      const band = mesh(root, cell, Math.abs(y) > 0.2 ? shell : lamp);
      band.scale.set(1.036, 0.069, 1.036);
      band.position.set(s * 0.497, y, 0.084);
    }
    box(s * 0.492, 0, 0.223, 0.045, 0.24, 0.02, lamp);
    box(0, s * 0.337, 0, 0.93, 0.056, 0.35, rail);
  }
  for (let i = 0; i < 12; i++)
    bars.push(
      box(-0.291 + i * 0.053, -0.131, 0.221, 0.039, 0.064, 0.021, idle),
    );
  const digits = [];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.14 + (i > 1 ? 0.026 : -0.026);
    digits.push(
      [
        [0, 0.1],
        [0.05, 0.05],
        [0.05, -0.05],
        [0, -0.1],
        [-0.05, -0.05],
        [-0.05, 0.05],
        [0, 0],
      ].map(([a, b]) =>
        box(
          x + a,
          0.088 + b,
          0.221,
          a ? 0.019 : 0.091,
          a ? 0.085 : 0.019,
          0.02,
          white,
        ),
      ),
    );
  }
  for (const y of [0.052, 0.126]) box(0, y, 0.221, 0.026, 0.026, 0.02, lamp);
  const masks = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  function display(seconds, fraction, mode) {
    const n = Math.ceil(Math.max(0, seconds));
    const text = String(Math.floor(n / 60) * 100 + (n % 60)).padStart(4, "0");
    lamp.color.setHex(
      mode === "disable" ? 0x4ceaff : mode === "armed" ? 0xff4624 : 0xffbf31,
    );
    digits.forEach((digit, i) =>
      digit.forEach(
        (seg, j) => (seg.material = masks[text[i]] & (1 << j) ? lamp : idle),
      ),
    );
    bars.forEach(
      (bar, i) => (bar.material = i < Math.round(fraction * 12) ? lamp : idle),
    );
  }
  display(42, 0, "idle");
  return { root, display };
}

export class RelayView {
  constructor(scene) {
    Object.assign(this, relay(scene));
    this.root.scale.setScalar(0.49);
    this.root.visible = false;
  }
  pose(action, right, left, z, clock) {
    const { ratio, seconds, defusing } = action;
    const lift = T.MathUtils.smoothstep(ratio, 0, 0.14),
      lower = T.MathUtils.smoothstep(ratio, 0.86, 1);
    const tap = Math.sin(Math.PI * ratio * 6) ** 6;
    this.root.visible = true;
    this.display(seconds, ratio, defusing ? "disable" : "plant");
    this.root.position.set(
      -0.059,
      -0.66 + 0.48 * lift - 0.53 * lower,
      z - 0.16 * lower + 0.01 * Math.sin(clock * 4),
    );
    this.root.rotation.set(-0.32 - 0.29 * lower, -0.08, -0.06 - 0.04 * tap);
    left.mount.visible = true;
    left.mount.position
      .copy(this.root.position)
      .add(new T.Vector3(-0.295, -0.118, 0.067));
    left.mount.rotation.set(-0.81, 0.12, -0.16);
    left.pose(0.12);
    right.mount.position
      .copy(this.root.position)
      .add(
        new T.Vector3(
          0.269 - 0.052 * tap,
          -0.16 + 0.055 * tap,
          0.242 - 0.046 * tap,
        ),
      );
    right.mount.rotation.set(-0.98, -0.93, 0.51);
    right.pose(0.19, false, true);
  }
}
