import { firearmPose } from "./gun-pose.js";
import * as T from "./vendor/three.js";
import { group, mesh, mat, plate } from "./models.js";
import { alignHand, reloadPose } from "./handling.js";

const smooth = T.MathUtils.smoothstep;
const envelope = (t, a, b, c, d) => smooth(t, a, b) * (1 - smooth(t, c, d));
const X = new T.Vector3(1, 0, 0),
  Z = new T.Vector3(0, 0, 1);
const rightGrip = new T.Quaternion().setFromAxisAngle(Z, -Math.PI / 2);
const cradle = new T.Quaternion()
  .setFromEuler(new T.Euler(-0.84, 0, -1.13))
  .multiply(
    new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI),
  );
const metal = mat("#333e55", 0.27, 0.72),
  black = mat("#151926", 0.53, 0.49),
  rubber = mat("#20202a", 0.84),
  gold = mat("#f9c05d", 0.25, 0.78),
  edge = mat("#939caf", 0.27, 0.87);
const emitter = new T.MeshBasicMaterial({ color: 0x9bffea, toneMapped: false });
function box(parent, material, x, y, z, w, h, d, rot = 0) {
  const m = mesh(parent, new T.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  m.rotation.z = rot;
  return m;
}
function tube(parent, material, x, y, z, r, length, axis = "x") {
  const m = mesh(parent, new T.CylinderGeometry(r, r, length, 16), material);
  m.position.set(x, y, z);
  if (axis === "x") m.rotation.z = Math.PI / 2;
  if (axis === "z") m.rotation.x = Math.PI / 2;
  return m;
}
function build(scene, d) {
  const prop = group(scene),
    mag = group(prop),
    bolt = group(prop);
  const t = d.type,
    paint = mat(d.color, 0.28, 0.54),
    stripe = mat(d.color, 0.36, 0.32);
  stripe.emissive.set(d.color).multiplyScalar(0.26);
  const compact = t === "pulse" || t === "vortex",
    scoped = d.sight === "optic",
    heavy = t === "atlas";
  const front = compact ? 0.932 : scoped ? 1.477 : heavy ? 1.255 : 1.168;
  const tip =
    front + (scoped ? 0.76 : compact ? 0.19 : t === "ak" ? 0.56 : 0.425);
  const hand = compact ? 0.71 : scoped ? 0.974 : 0.851;
  // Body, fluted grip and shoulder pad. Local +X follows the long axis.
  plate(
    prop,
    [
      [-0.11, 0.18],
      [-0.143, -0.185],
      [0.026, -0.193],
      [0.085, 0.131],
      [0.15, 0.169],
      [0.11, 0.235],
    ],
    0.121,
    rubber,
  );
  plate(
    prop,
    [
      [-0.23, 0.202],
      [-0.21, 0.371],
      [0.39, 0.371],
      [0.612, 0.318],
      [0.564, 0.162],
      [0.125, 0.119],
      [-0.083, 0.155],
    ],
    0.174,
    black,
  );
  plate(
    prop,
    [
      [-0.207, 0.254],
      [-0.149, 0.401],
      [0.495, 0.401],
      [0.592, 0.316],
      [0.572, 0.262],
    ],
    0.19,
    paint,
  );
  plate(
    prop,
    [
      [-0.215, 0.218],
      [-0.486, 0.15],
      [-0.546, 0.016],
      [-0.61, 0.024],
      [-0.623, 0.334],
      [-0.2, 0.329],
    ],
    0.155,
    compact ? black : metal,
  );
  box(prop, rubber, -0.623, 0.169, 0, 0.065, 0.37, 0.191, 0.03);
  box(prop, paint, -0.405, 0.339, 0, 0.34, 0.056, 0.181);
  box(prop, black, 0.145, 0.071, 0, 0.141, 0.025, 0.064);
  box(prop, black, 0.224, 0.111, 0, 0.024, 0.095, 0.064);
  box(prop, gold, 0.126, 0.122, 0, 0.026, 0.076, 0.024, -0.22);
  box(bolt, metal, 0.133, 0.326, 0, 0.33, 0.102, 0.205);
  box(bolt, gold, 0.093, 0.326, -0.12, 0.094, 0.023, 0.05);
  for (const side of [-1, 1]) {
    tube(prop, edge, -0.099, 0.301, side * 0.104, 0.022, 0.017, "z");
    tube(prop, metal, 0.254, 0.198, side * 0.097, 0.022, 0.016, "z");
    for (let i = 0; i < 4; i++)
      box(
        prop,
        i === 3 ? gold : metal,
        0.37 + i * 0.041,
        0.324,
        side * 0.106,
        0.021,
        0.11,
        0.009,
        -0.32,
      );
    box(prop, stripe, 0.207, 0.225, side * 0.099, 0.424, 0.012, 0.009);
  }
  const span = front - 0.54,
    mid = (front + 0.54) / 2;
  box(prop, black, mid, 0.277, 0, span, 0.199, 0.161);
  plate(
    prop,
    [
      [0.565, 0.191],
      [front - 0.034, 0.191],
      [front, 0.246],
      [front - 0.024, 0.317],
      [0.569, 0.32],
    ],
    0.18,
    t === "pulse" ? black : paint,
  );
  tube(
    prop,
    metal,
    (front + tip) / 2,
    0.302,
    0,
    t === "nova" ? 0.077 : 0.047,
    tip - front + 0.07,
  );
  tube(prop, black, tip - 0.068, 0.302, 0, 0.072, 0.192);
  tube(prop, paint, tip - 0.163, 0.302, 0, 0.068, 0.038);
  tube(prop, gold, tip + 0.018, 0.302, 0, 0.073, 0.012);
  for (let i = 0; i < 6; i++)
    box(
      prop,
      black,
      0.604 + ((span - 0.1) * i) / 5,
      0.276,
      0,
      0.026,
      0.063,
      0.201,
      -0.19,
    );
  if (t === "ak") {
    tube(prop, metal, 0.162, 0.4, 0, 0.087, 0.68);
    tube(prop, black, 0.94, 0.405, 0, 0.048, 0.736);
    tube(prop, paint, 0.858, 0.405, 0, 0.068, 0.524);
    box(prop, metal, 1.32, 0.357, 0, 0.075, 0.226, 0.107, -0.41);
    box(prop, black, tip - 0.242, 0.386, 0, 0.043, 0.228, 0.043);
    box(prop, emitter, tip - 0.266, 0.481, 0, 0.007, 0.032, 0.022);
    plate(
      mag,
      [
        [0.294, 0.17],
        [0.56, 0.17],
        [0.578, -0.077],
        [0.677, -0.326],
        [0.466, -0.403],
        [0.341, -0.135],
      ],
      0.141,
      metal,
    );
    for (let i = 0; i < 4; i++) {
      const x = 0.347 + i * 0.048;
      box(mag, black, x, 0.008, 0, 0.022, 0.244, 0.159, 0.14);
      box(
        mag,
        i === 3 ? paint : black,
        x + 0.066,
        -0.22,
        0,
        0.022,
        0.23,
        0.16,
        0.41,
      );
    }
    box(mag, paint, 0.555, -0.327, 0, 0.237, 0.057, 0.163, 0.35);
  } else {
    box(prop, metal, mid, 0.378, 0, span, 0.048, 0.14);
    if (t === "vortex") {
      plate(
        prop,
        [
          [-0.336, 0.311],
          [-0.381, 0.035],
          [-0.164, -0.106],
          [0.073, -0.107],
          [0.329, 0.154],
          [0.415, 0.294],
        ],
        0.152,
        paint,
        [[0.002, 0.022, 0.087]],
      );
      box(mag, paint, 0.236, 0.439, 0, 1.01, 0.072, 0.119);
      box(mag, black, 0.016, 0.453, 0, 0.33, 0.057, 0.125);
    } else if (t === "pulse") {
      tube(mag, metal, 0.523, 0.121, 0, 0.085, 0.55);
      for (let i = 0; i < 6; i++)
        tube(mag, paint, 0.296 + i * 0.08, 0.121, 0, 0.089, 0.026);
    } else if (heavy) {
      box(mag, metal, 0.384, -0.011, 0, 0.377, 0.337, 0.39);
      box(mag, paint, 0.384, -0.115, 0, 0.401, 0.063, 0.399);
      for (let i = 0; i < 7; i++)
        tube(prop, gold, 0.26 + i * 0.047, 0.242, -0.148, 0.023, 0.187, "z");
      box(prop, metal, 0.314, 0.478, 0, 0.49, 0.06, 0.099);
      for (const x of [0.086, 0.52])
        box(prop, black, x, 0.435, 0, 0.05, 0.116, 0.11);
    } else {
      const h = t === "lynx" ? 0.194 : t === "nova" ? 0.255 : 0.409;
      box(mag, metal, 0.404, 0.17 - h / 2, 0, 0.211, h, 0.144, 0.074);
      box(mag, paint, 0.408, 0.18 - h, 0, 0.23, 0.052, 0.157, 0.074);
      for (let i = 0; i < 4; i++)
        box(
          mag,
          black,
          0.343 + 0.047 * i,
          0.165 - h / 2,
          0,
          0.022,
          h * 0.68,
          0.156,
          0.074,
        );
    }
    if (t === "nova") {
      tube(prop, black, 1.13, 0.194, 0, 0.068, 0.762);
      box(bolt, paint, 0.88, 0.19, 0, 0.373, 0.122, 0.213);
    }
    if (t === "m4") tube(prop, rubber, tip - 0.052, 0.302, 0, 0.082, 0.36);
    const railY = t === "vortex" ? 0.506 : heavy ? 0.533 : 0.424;
    box(prop, black, 0.208, railY, 0, 0.773, 0.056, 0.127);
    for (let i = 0; i < 13; i++)
      box(
        prop,
        metal,
        -0.144 + i * 0.059,
        railY + 0.04,
        0,
        0.028,
        0.031,
        0.121,
      );
    if (scoped) {
      const r = t === "lynx" ? 0.111 : 0.079;
      for (const x of [0.031, 0.366])
        box(prop, black, x, 0.517, 0, 0.063, 0.141, 0.091);
      tube(prop, metal, 0.164, 0.602, 0, r * 0.74, 0.73);
      for (const x of [-0.163, 0.495]) {
        tube(prop, black, x, 0.602, 0, r, 0.231);
        tube(prop, paint, x, 0.602, 0, r + 0.005, 0.047);
      }
      tube(prop, paint, -0.282, 0.602, 0, r * 0.86, 0.012);
      tube(prop, mat("#092e42", 0.13, 0.65), -0.291, 0.602, 0, r * 0.78, 0.012);
      tube(prop, emitter, -0.302, 0.637, -0.022, r * 0.087, 0.01);
      tube(prop, metal, 0.17, 0.691, 0, 0.066, 0.081, "y");
      tube(prop, gold, 0.17, 0.729, 0, 0.067, 0.009, "y");
    } else {
      box(prop, black, 0.079, railY + 0.054, 0, 0.205, 0.072, 0.18);
      for (const s of [-1, 1])
        box(prop, metal, 0.079, railY + 0.127, s * 0.079, 0.093, 0.157, 0.023);
      box(prop, metal, 0.079, railY + 0.203, 0, 0.1, 0.019, 0.174);
      box(prop, emitter, 0.077, railY + 0.127, 0, 0.015, 0.014, 0.014);
    }
  }
  const flash = group(prop, tip + 0.042, 0.302, 0);
  const glow = new T.MeshBasicMaterial({ color: 0xffd676, toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const m = mesh(flash, new T.OctahedronGeometry(), glow);
    m.scale.set(0.21, 0.042, 0.048);
    m.rotation.set(i * 1.25, 0, i ? 0.67 : 0);
  }
  return { prop, mag, bolt, flash, tip, hand };
}

// Individual balance, display side, roll, reload cant and the magazine's arc
// are expressed in the model's local frame. The same poses drive both hands.
const choreography = {
  ak: {
    pace: 1.26,
    arc: 0.24,
    axis: 0.28,
    yaw: 0.62,
    roll: 0.48,
    cant: 0.42,
    pull: 0.29,
    rock: 0.36,
  },
  m4: {
    pace: 1.34,
    arc: 0.19,
    axis: -0.21,
    yaw: 0.74,
    roll: -0.64,
    cant: 0.29,
    pull: -0.05,
    rock: -0.09,
  },
  pulse: {
    pace: 1.49,
    arc: 0.29,
    axis: 0.69,
    yaw: 0.48,
    roll: 0.88,
    cant: 0.58,
    pull: 0.44,
    rock: -0.21,
  },
  vortex: {
    pace: 1.43,
    arc: 0.34,
    axis: -0.53,
    yaw: 0.71,
    roll: -0.45,
    cant: -0.65,
    pull: -0.51,
    rock: 0.22,
  },
  nova: {
    pace: 1.19,
    arc: 0.21,
    axis: -0.34,
    yaw: 0.54,
    roll: 0.66,
    cant: 0.37,
    pull: 0.12,
    rock: -0.31,
  },
  lynx: {
    pace: 1.13,
    arc: 0.135,
    axis: 0.14,
    yaw: 0.81,
    roll: -0.28,
    cant: 0.26,
    pull: -0.14,
    rock: 0.13,
  },
  atlas: {
    pace: 1.09,
    arc: 0.12,
    axis: -0.09,
    yaw: 0.59,
    roll: 0.31,
    cant: 0.61,
    pull: 0.03,
    rock: 0.24,
  },
  ion: {
    pace: 1.22,
    arc: 0.2,
    axis: 0.44,
    yaw: 0.77,
    roll: -0.55,
    cant: 0.51,
    pull: -0.19,
    rock: -0.19,
  },
};
export class Longarm {
  constructor(scene, data) {
    Object.assign(this, build(scene, data));
    this.data = data;
    this.prop.scale.setScalar(0.86);
    this.palmPos = new T.Vector3();
    this.palmRot = new T.Quaternion();
    this.free = 0;
    this.reset();
  }
  reset() {
    this.t = 0;
    this.action = "";
    this.reverse = 1;
  }
  ready() {
    if (["Trick", "Inspect"].includes(this.action)) {
      this.action = "Recover";
      this.fromPos = this.prop.position.clone();
      this.fromRot = this.prop.quaternion.clone();
      this.fromPalmPos = this.palmPos.clone();
      this.fromPalmRot = this.palmRot.clone();
      this.fromFree = this.free;
      this.t = 0;
    }
    return this.action !== "Recover";
  }
  play(action) {
    if (this.action && !["Fire", "Reload"].includes(action)) return false;
    this.t = 0;
    this.action = action;
    if (action === "Trick") this.reverse *= -1;
    return true;
  }
  update(dt, right, left, { x, y, z, bank, pitch, display, clock }) {
    const d = this.data,
      style = choreography[d.type];
    const trick = this.action === "Trick",
      inspect = this.action === "Inspect",
      fire = this.action === "Fire",
      reload = this.action === "Reload";
    const t = (this.t += dt * (trick || inspect ? style.pace : 1));
    const turn = trick ? envelope(t, 0, 0.62, 1.96, 2.78) : 0;
    const spin = trick ? smooth(t, 0.51, 2.04) : 0;
    const show = display ? 1 : inspect ? envelope(t, 0, 0.74, 2.56, 3.46) : 0;
    const motion = reloadPose(reload ? t / d.reloadTime : 0, d.type);
    const tilt = motion.lift,
      mag = motion.travel;
    const toss = trick && this.reverse < 0;
    let free = toss ? envelope(t, 0.49, 0.78, 1.62, 1.98) : 0;
    const flip = toss ? smooth(t, 0.56, 1.85) : 0;
    const arc = 4 * flip * (1 - flip);
    const look = inspect ? envelope(t, 0.45, 1.2, 1.38, 2.45) : 0;
    const flourish = trick ? Math.sin(spin * 2 * Math.PI) : 0;
    const catchDip = toss ? envelope(t, 1.7, 1.94, 1.98, 2.34) : 0;
    const pose = firearmPose(
      d.type,
      this.action,
      t,
      d.interval,
      flip,
      flourish,
      motion,
    );
    const roll =
      pose.bank +
      show *
        (display
          ? 0.12 * Math.sin(clock * 1.7)
          : style.roll * Math.sin(2.56 * t)) +
      style.cant * tilt +
      style.rock * motion.twist +
      (toss ? 0.19 : 0.53 + style.axis * 0.42) * this.reverse * flourish;
    const q = this.prop.quaternion,
      pos = this.prop.position;
    const scale = this.prop.scale.x;
    q.setFromEuler(
      new T.Euler(
        pitch * 0.33,
        1.762 +
          pose.sweep +
          show * (display ? 0.62 : style.yaw) +
          turn * (0.61 + style.axis * 0.24) +
          tilt * (0.39 + 0.33 * style.rock) +
          look * style.axis * 0.43,
        0,
        "YXZ",
      ),
    );
    q.multiply(new T.Quaternion().setFromAxisAngle(X, bank - 0.025 + roll));
    q.multiply(
      new T.Quaternion().setFromAxisAngle(
        Z,
        0.027 +
          pose.rise +
          0.174 * tilt +
          0.073 * motion.seat -
          0.049 * motion.dip +
          show * 0.095 +
          0.12 * turn +
          look * style.roll * 0.19 +
          flourish * style.axis * 0.27,
      ),
    );
    pos.set(
      x +
        0.397 +
        show * 0.17 +
        0.075 * turn -
        0.046 * tilt +
        look * style.axis * 0.16 +
        flourish * style.axis * 0.23,
      y -
        0.513 +
        show * 0.121 +
        turn * 0.194 +
        tilt * 0.234 -
        0.064 * catchDip +
        0.07 * look -
        0.046 * motion.dip +
        0.038 * motion.seat +
        pose.lift,
      z - 0.312 - show * 0.142 + 0.105 * look - turn * 0.41 + pose.back,
    );
    if (display) pos.set(display * 0.349, y - 0.27, z - 0.225);
    // Recover the wrists separately from the airborne model so they
    // never inherit the rotation or displacement of the spinning prop.
    const recovery = this.action === "Recover" ? 1 - smooth(t, 0, 0.133) : 0;
    if (recovery) {
      q.slerp(this.fromPalmRot, recovery);
      pos.lerp(this.fromPalmPos, recovery);
      free = this.fromFree * recovery;
    } else if (this.action === "Recover") this.action = "";
    this.palmPos.copy(pos);
    this.palmRot.copy(q);
    this.free = free;
    // Take both hands off the prop during the aerial roll.
    const palmQ = q.clone();
    right.mount.quaternion.copy(q).multiply(rightGrip);
    right.mount.position.set(-0.112, -0.029, 0.076).applyQuaternion(q).add(pos);
    right.mount.position.y -= 0.093 * free;
    alignHand(right.mount, -1, 0.48, 1 - show);
    right.pose(0.72 * free, false, true);
    const top = d.type === "vortex",
      drum = d.type === "pulse",
      belt = d.type === "atlas";
    const magOffset = top ? 0.62 : drum ? -0.54 : belt ? -0.85 : -0.78;
    const drift = (0.11 - 0.38 * motion.change) * mag;
    this.mag.position.set(
      style.pull * mag,
      magOffset * mag + (top ? -0.017 : 0.017) * motion.seat,
      drift,
    );
    this.mag.rotation.set(
      (drum ? 0.83 : belt ? -0.45 : top ? 0.41 : 0) * motion.twist,
      (top ? -0.55 : d.type === "lynx" ? 0.32 : 0) * mag,
      motion.twist * style.rock,
    );
    if (d.type === "ak") this.mag.position.x += 0.16 * motion.twist;
    if (top) this.mag.position.z += 0.21 * mag;

    this.bolt.position.x =
      pose.slide - motion.rack * (d.type === "nova" ? 0.25 : 0.13);
    this.flash.visible = fire && t < 0.05;
    left.mount.visible = true;
    const reach = motion.reach;
    const grip = new T.Vector3(
      this.hand + pose.support + (d.type === "nova" ? this.bolt.position.x : 0),
      d.type === "nova" ? 0.185 : 0.237,
      -0.01,
    );
    const hold = new T.Vector3(
      top ? 0.25 : drum ? 0.55 : 0.414,
      top ? 0.44 : drum ? 0.115 : belt ? -0.037 : -0.093,
      0,
    );
    hold.applyQuaternion(this.mag.quaternion).add(this.mag.position);
    grip.lerp(hold, reach).multiplyScalar(scale);
    const cradleQ = cradle.clone();
    cradleQ.slerp(
      new T.Quaternion()
        .setFromAxisAngle(Z, -1.11)
        .multiply(
          new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI),
        ),
      reach,
    );
    left.mount.quaternion.copy(palmQ).multiply(cradleQ);
    const anchor = new T.Vector3(0, 0.124, -0.083).applyQuaternion(
      left.mount.quaternion,
    );
    left.mount.position.copy(grip).applyQuaternion(palmQ).add(pos).sub(anchor);
    left.mount.position.y -= free * 0.076;
    alignHand(left.mount, 1, 0.68, 0.68 * (1 - show));
    left.pose(0.14 + 0.41 * Math.sin(reach * Math.PI) + 0.66 * free);
    if (toss) {
      const pivot = new T.Vector3(0.196, 0.208, 0).multiplyScalar(scale);
      const center = pivot.clone().applyQuaternion(q);
      this.prop.rotateY(pose.turn);
      this.prop.rotateZ(pose.tilt);
      this.prop.rotateX(pose.spin);
      pos.add(center).sub(pivot.applyQuaternion(q));
      pos.y += arc * style.arc;
      pos.z -= arc * (top ? 0.225 : 0.353);
      pos.x += arc * (style.axis * 0.245 - 0.08);
    }
    if (recovery) {
      q.slerp(this.fromRot, recovery);
      pos.lerp(this.fromPos, recovery);
      return;
    }
    if (
      t >= (trick ? 2.78 : inspect ? 3.46 : reload ? d.reloadTime : d.interval)
    )
      this.action = "";
  }
}
