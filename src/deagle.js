import * as T from "./vendor/three.js";
import { group, mesh, mat, plate } from "./models.js";

import { deagle as solarFlare } from "./solar.js";
import { flashMap } from "./gun-motion.js";
import { pistol } from "./catalog.js";
import { alignHand, reloadPose } from "./handling.js";
export const RELOAD = pistol.reloadTime;
const Z = new T.Vector3(0, 0, 1),
  X = new T.Vector3(1, 0, 0);
const turn = Math.PI * 2;
const ease = T.MathUtils.smoothstep;
const pulse = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));

function build(scene) {
  const prop = group(scene),
    slide = group(prop),
    mag = group(prop);
  const black = mat("#141828", 0.41, 0.52),
    steel = mat("#424e6c", 0.24, 0.8),
    blue = mat("#255dd3", 0.23, 0.59),
    violet = mat("#7922cf", 0.26, 0.6),
    gold = mat("#ffc473", 0.25, 0.74),
    rubber = mat("#171920", 0.9, 0.06),
    cyan = mat("#35ddff", 0.16, 0.45);
  cyan.emissive.set("#057493");
  const light = new T.MeshBasicMaterial({ color: 0x83fff9, toneMapped: false });
  function block(parent, m, x, y, z, w, h, d, angle = 0) {
    const part = mesh(parent, new T.BoxGeometry(w, h, d), m);
    part.position.set(x, y, z);
    part.rotation.z = angle;
    return part;
  }
  function pin(parent, m, x, y, z, r, d) {
    const part = mesh(parent, new T.CylinderGeometry(r, r, d, 16), m);
    part.rotation.x = Math.PI / 2;
    part.position.set(x, y, z);
  }
  // Faceted spine with a tapered, polished top.
  function rail(parent, m, x, end, y, h, r) {
    const outline = [
      [r * 0.66, 0],
      [r, 0.018],
      [r, h * 0.62],
      [r * 0.58, h],
      [-r * 0.58, h],
      [-r, h * 0.62],
      [-r, 0.018],
      [-r * 0.66, 0],
    ];
    const geo = new T.ExtrudeGeometry(
      new T.Shape(outline.map(([u, v]) => new T.Vector2(u, v))),
      {
        depth: end - x,
        bevelEnabled: true,
        bevelThickness: 0.004,
        bevelSize: 0.003,
        bevelSegments: 2,
      },
    );
    const part = mesh(parent, geo, m);
    part.rotation.y = Math.PI / 2;
    part.position.set(x, y, 0);
  }
  plate(
    prop,
    [
      [-0.17, 0.195],
      [-0.16, 0.163],
      [-0.101, 0.127],
      [-0.153, -0.189],
      [0.04, -0.189],
      [0.099, 0.128],
      [0.2, 0.14],
      [0.224, 0.17],
      [0.47, 0.18],
      [0.506, 0.239],
      [-0.152, 0.239],
    ],
    0.122,
    steel,
  );
  plate(
    prop,
    [
      [-0.095, 0.118],
      [-0.15, -0.181],
      [0.036, -0.181],
      [0.088, 0.118],
    ],
    0.139,
    rubber,
  );
  block(mag, black, -0.041, -0.057, 0, 0.148, 0.301, 0.108, -0.18);
  block(mag, black, -0.064, -0.212, 0, 0.222, 0.045, 0.153);
  block(mag, gold, -0.064, -0.198, 0, 0.216, 0.009, 0.155);
  plate(
    prop,
    [
      [0.062, 0.028],
      [0.202, 0.027],
      [0.234, 0.056],
      [0.224, 0.152],
      [0.207, 0.151],
      [0.209, 0.06],
      [0.19, 0.043],
      [0.063, 0.047],
    ],
    0.047,
    black,
  );
  plate(
    prop,
    [
      [0.125, 0.139],
      [0.129, 0.112],
      [0.147, 0.084],
      [0.134, 0.087],
      [0.109, 0.117],
      [0.108, 0.141],
    ],
    0.022,
    gold,
  );
  rail(slide, black, -0.167, 0.283, 0.229, 0.158, 0.085);
  rail(slide, blue, -0.165, 0.107, 0.246, 0.147, 0.086);
  rail(prop, blue, 0.284, 0.64, 0.234, 0.149, 0.082);
  rail(prop, black, 0.276, 0.621, 0.379, 0.022, 0.041);
  block(prop, steel, 0.45, 0.247, 0, 0.333, 0.018, 0.176);
  block(slide, gold, 0.185, 0.384, 0, 0.117, 0.012, 0.092);
  block(prop, black, 0.58, 0.416, 0, 0.045, 0.037, 0.026);
  block(prop, light, 0.556, 0.421, 0, 0.003, 0.02, 0.014);
  block(slide, steel, -0.134, 0.389, 0, 0.059, 0.02, 0.17);
  block(slide, black, -0.171, 0.282, 0, 0.038, 0.082, 0.046, -0.28);
  for (const s of [-1, 1]) {
    block(slide, black, -0.136, 0.409, s * 0.061, 0.05, 0.045, 0.049);
    block(slide, light, -0.162, 0.416, s * 0.052, 0.004, 0.011, 0.013);
    block(slide, violet, -0.063, 0.29, s * 0.09, 0.185, 0.075, 0.005);
    for (let i = 0; i < 7; i++)
      block(
        slide,
        i === 6 ? cyan : black,
        -0.131 + 0.024 * i,
        0.29,
        s * 0.094,
        0.011,
        0.079,
        0.007,
        -0.32,
      );
    block(slide, cyan, 0.193, 0.299, s * 0.089, 0.144, 0.007, 0.004);
    block(slide, steel, -0.181, 0.32, s * 0.063, 0.032, 0.069, 0.018, -0.24);
    block(prop, gold, 0.024, 0.192, s * 0.078, 0.182, 0.026, 0.024, 0.1);
    pin(prop, black, 0.085, 0.195, s * 0.093, 0.014, 0.012);
    pin(prop, gold, -0.034, -0.031, s * 0.081, 0.04, 0.009);
    pin(prop, black, -0.034, -0.031, s * 0.087, 0.031, 0.007);
    for (let i = 0; i < 9; i++)
      block(
        prop,
        i === 0 ? gold : black,
        0.312 + i * 0.037,
        0.299,
        s * 0.086,
        0.014,
        0.077,
        0.005,
        -0.44,
      );
    for (let i = 0; i < 3; i++) {
      block(
        prop,
        [violet, blue, cyan][i],
        0.397 + i * 0.05,
        0.299,
        s * 0.09,
        0.039,
        0.081,
        0.005,
        -0.44,
      );
      block(prop, steel, 0.366 + i * 0.073, 0.405, 0, 0.031, 0.012, 0.1);
    }
    block(prop, cyan, 0.448, 0.218, s * 0.071, 0.113, 0.007, 0.004);
  }
  const muzzle = group(prop, 0.65, 0.314, 0);
  const bore = mesh(muzzle, new T.TorusGeometry(0.045, 0.01, 8, 24), gold);
  bore.rotation.y = Math.PI / 2;
  const flash = makeFlash(muzzle);
  return { prop, mag, slide, flash };
}
function makeFlash(muzzle) {
  const flash = group(muzzle);
  if (typeof document !== "undefined") {
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: flashMap(),
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    flare.scale.set(0.48, 0.48, 0.48);
    flash.add(flare);
  }
  const fire = new T.MeshBasicMaterial({ color: 0xffde8a, toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const spike = mesh(flash, new T.OctahedronGeometry(1), fire);
    spike.scale.set(0.19, 0.046, 0.04);
    spike.position.x = 0.08;
    spike.rotation.set(i * 1.257, 0, i === 0 ? 0 : 0.76);
  }
  const glow = new T.PointLight(0xff9841, 1.8, 1.55);
  flash.add(glow);
  return flash;
}
function buildSolar(scene) {
  const prop = group(scene);
  const model = solarFlare(prop);
  model.prop.rotation.y = -Math.PI / 2;
  model.prop.position.y = 0.018;
  return {
    prop,
    mag: model.magazine,
    slide: model.slide,
    flash: makeFlash(model.muzzle),
  };
}

// Keep the palm on the grip while the slide, magazine and thrown prop move independently.
export class Deagle {
  constructor(scene, solar = false) {
    this.solar = solar;
    Object.assign(this, solar ? buildSolar(scene) : build(scene));
    this.prop.scale.setScalar(0.88);
    this.base = new T.Quaternion();
    this.pivot = new T.Vector3();
    this.grip = new T.Vector3();
    this.from = {
      wrist: new T.Quaternion(),
      rotation: new T.Quaternion(),
      grip: new T.Vector3(),
      position: new T.Vector3(),
      open: 0,
    };
    this.reset();
  }
  reset() {
    this.action = "";
    this.t = 0;
    this.direction = 1;
    this.support = 0;
  }
  // A fire request during a flourish pulls the prop back into the palm
  // along the shortest rotation before the shot is allowed to start.
  ready() {
    if (this.action === "Inspect" || this.action === "Trick") {
      this.from.wrist.copy(this.base);
      this.from.rotation.copy(this.prop.quaternion);
      this.from.position.copy(this.prop.position);
      this.from.grip.copy(this.grip);
      this.from.open = this.open;
      this.t = 0;
      this.action = "Recover";
    }
    return this.action !== "Recover";
  }
  play(action) {
    if (
      this.action &&
      (this.action === "Reload" || !["Fire", "Reload"].includes(action))
    )
      return false;
    this.t = 0;
    this.action = action;
    if (action === "Trick") this.direction *= -1;
    return true;
  }
  update(dt, right, left, { x, y, z, bank, pitch, display, clock }) {
    this.t +=
      dt *
      (this.action === "Trick" ? 1.04 : this.action === "Inspect" ? 0.96 : 1);
    const t = this.t;
    const inspect = this.action === "Inspect",
      trick = this.action === "Trick",
      reload = this.action === "Reload",
      shot = this.action === "Fire";
    const present = display
      ? 1 + 0.084 * Math.sin(clock * 1.48)
      : inspect
        ? pulse(t, 0, 0.45, 1.42, 1.93)
        : 0;
    const show = trick ? pulse(t, 0, 0.28, 1.04, 1.39) : 0;
    const motion = reloadPose(reload ? t / RELOAD : 0);
    const swap = motion.lift,
      mag = motion.travel;
    const flourish = trick && this.direction > 0;
    const cross = flourish ? pulse(t, 0.13, 0.61, 0.69, 1.23) : 0;
    const u = trick ? T.MathUtils.clamp((t - 0.28) / 0.76, 0, 1) : 0;
    const arc = 4 * u * (1 - u),
      flick = trick ? pulse(t, 0.02, 0.154, 0.154, 0.315) : 0;
    const catchDip = trick ? pulse(t, 0.98, 1.12, 1.12, 1.39) : 0;
    const settle = shot ? pulse(t, 0.071, 0.147, 0.159, 0.309) : 0;
    const kick = shot ? pulse(t, 0, 0.052, 0.054, 0.216) - 0.18 * settle : 0;
    const check = inspect ? pulse(t, 1.21, 1.476, 1.53, 1.87) : 0;
    const twirl = inspect ? ease(t, 0.63, 1.36) : 0;
    const spin = turn * (this.direction * (flourish ? 1 : 2) * u - twirl);
    let open = trick
      ? pulse(t, 0.23, 0.41, 0.9, 1.07)
      : inspect
        ? pulse(t, 0.62, 0.79, 1.23, 1.37) * 0.63
        : 0;
    this.base
      .setFromEuler(
        new T.Euler(
          pitch,
          1.84 + present * 0.88 + show * 0.86 + swap * 0.46,
          0,
          "YXZ",
        ),
      )
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          X,
          bank -
            0.022 +
            present * 0.39 +
            0.43 * check -
            0.091 * settle +
            swap * 0.47 +
            0.16 * show +
            0.32 * motion.twist -
            0.21 * motion.rack,
        ),
      )
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          Z,
          0.042 +
            kick * 0.31 +
            swap * 0.23 +
            0.09 * motion.seat -
            0.078 * motion.dip +
            present * 0.09 +
            0.22 * check -
            flick * 0.15 -
            catchDip * 0.13,
        ),
      );
    this.grip.set(
      x + 0.329 - 0.095 * show - 0.097 * present - 0.044 * swap - 0.172 * cross,
      y -
        0.413 +
        0.103 * show -
        0.084 * flick -
        0.08 * catchDip +
        0.069 * present +
        0.103 * Math.sin(twirl * Math.PI) +
        0.222 * swap +
        0.022 * motion.seat +
        0.027 * kick +
        0.051 * motion.seat -
        0.046 * settle,
      z -
        0.158 +
        0.115 * kick -
        0.065 * present -
        0.102 * Math.sin(twirl * Math.PI),
    );
    if (display) {
      this.grip.set(
        0.29 * display,
        y - 0.214 + Math.sin(clock * 1.3) * 0.022,
        z + 0.116,
      );
      this.base.multiply(
        new T.Quaternion().setFromAxisAngle(
          Z,
          0.12 + 0.052 * Math.sin(clock * 1.16),
        ),
      );
    }
    const recover = this.action === "Recover" ? 1 - ease(t, 0, 0.112) : 0;
    if (recover) {
      this.base.slerp(this.from.wrist, recover);
      this.grip.lerp(this.from.grip, recover);
      open = this.from.open * recover;
    }
    this.open = open;
    right.mount.quaternion
      .copy(this.base)
      .multiply(new T.Quaternion().setFromAxisAngle(Z, -Math.PI / 2));
    right.mount.position
      .set(-0.105, -0.026, 0.076)
      .applyQuaternion(this.base)
      .add(this.grip);
    alignHand(right.mount, -1, 0.44, Math.max(0, 1 - present));
    right.pose(open, false, true);
    this.prop.quaternion
      .copy(this.base)
      .multiply(new T.Quaternion().setFromAxisAngle(Z, spin))
      .multiply(
        new T.Quaternion().setFromAxisAngle(X, arc * 0.57 * this.direction),
      );
    if (flourish) this.prop.rotateY(turn * ease(u, 0, 1));
    this.pivot
      .set(0.14, inspect ? 0.122 : 0.198, 0)
      .multiplyScalar(this.prop.scale.x);
    this.prop.position
      .copy(this.pivot)
      .applyQuaternion(this.base)
      .add(this.grip)
      .sub(this.pivot.applyQuaternion(this.prop.quaternion));
    this.prop.position.y += (flourish ? 0.52 : 0.39) * arc;
    this.prop.position.z -= 0.5 * arc;
    this.prop.position.x -= 0.09 * arc;
    if (recover) {
      this.prop.position.lerp(this.from.position, recover);
      this.prop.quaternion.slerp(this.from.rotation, recover);
    } else if (this.action === "Recover") this.action = "";
    this.slide.position[this.solar ? "z" : "x"] = shot
      ? (this.solar ? -1 : 1) * -0.095 * pulse(t, 0, 0.04, 0.04, 0.168)
      : (this.solar ? 1 : -1) * 0.099 * motion.rack;
    this.mag.position.set(
      this.solar ? 0 : -0.061 * mag,
      -0.82 * mag + 0.017 * motion.seat,
      this.solar ? 0.061 * mag : 0,
    );
    const lateral =
      motion.twist * (0.135 - 0.27 * ease(t / RELOAD, 0.4, 0.57)) * mag;
    if (this.solar) this.mag.position.x += lateral;
    else this.mag.position.z += lateral;
    this.mag.rotation.z = mag * 0.12;
    this.flash.visible = shot && t < 0.068;
    if (this.flash.visible) this.flash.scale.setScalar(1.5 - 14 * t);
    const freeHand = inspect || trick || !!display || this.action === "Recover";
    this.support = T.MathUtils.damp(this.support, freeHand ? 0 : 1, 16, dt);
    const reach = motion.reach;
    const release = 1 - this.support;
    left.mount.visible = release < 0.993;
    if (left.mount.visible) {
      left.mount.position
        .set(
          -0.119 + 0.064 * reach - 0.061 * mag,
          -0.084 - 0.19 * reach - 0.72 * mag + 0.017 * motion.seat,
          -0.158 + lateral * 0.88,
        )
        .applyQuaternion(this.base)
        .add(this.grip);
      left.mount.position.x -= 0.34 * release;
      left.mount.position.y -= 0.49 * release;
      left.mount.quaternion
        .copy(this.base)
        .multiply(new T.Quaternion().setFromAxisAngle(Z, -1.15 + reach * 0.42))
        .multiply(
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI),
        );
      alignHand(left.mount, 1, 0.52, this.support);
      left.pose(0.04 + 0.24 * release + 0.28 * Math.sin(Math.PI * reach));
    }
    if (t >= (trick ? 1.39 : inspect ? 1.93 : reload ? RELOAD : 0.32))
      this.action = "";
  }
}
