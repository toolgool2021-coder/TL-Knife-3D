import * as T from "./vendor/three.js";

// Direction across the palm and wrist-to-knuckle axis in camera space.
// A blade sits across the curled fingers. The wrist and the free-hanging
// handle have separate pivots, even during a multi-turn trick.
const v = (...xyz) => new T.Vector3(...xyz);
function grip(across, along) {
  const x = v(...across).normalize(),
    z = x
      .clone()
      .cross(v(...along))
      .normalize();
  return new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(x, z.clone().cross(x), z),
  );
}
const neutral = grip([0.84, -0.36, -0.39], [-0.15, 0.67, -0.76]);
const guard = grip([0.73, -0.24, 0.61], [0.36, 0.62, -0.73]);
const present = grip([0.96, -0.15, -0.03], [0.07, 0.79, -0.62]);
const flipPlane = grip([0.97, -0.11, 0.18], [-0.05, 0.73, -0.69]);
const temp = new T.Quaternion(),
  euler = new T.Euler(),
  offset = v(),
  tau = Math.PI * 2;
const smooth = T.MathUtils.smoothstep;
const curve = (t, a, b, c, d) => smooth(t, a, b) - smooth(t, c, d);

// Stroke, swing width, rise, reach, wrist angle, flourish and roll polarity.
// Reach is along the camera's depth axis. These also drive the off hand.
const styles = {
  butterfly: ["flick", 0.42, -0.12, 0.38, 0.46, "fan", 1],
  ring: ["hook", 0.55, 0.23, 0.26, -0.24, "ring", -1],
  m9: ["drive", 0.25, 0.19, 0.71, 0.48, "pendulum", 1],
  bayonet: ["drive", 0.18, 0.12, 0.82, -0.23, "axial", -1],
  skeleton: ["flick", 0.49, 0.06, 0.38, 0.18, "ring", 1],
  talon: ["hook", 0.61, -0.23, 0.39, -0.44, "halo", 1],
  flip: ["flick", 0.38, 0.22, 0.44, 0.32, "snap", -1],
  gut: ["hook", 0.48, 0.15, 0.3, 0.12, "scoop", 1],
  huntsman: ["chop", 0.34, -0.26, 0.55, 0.67, "halo", -1],
  bowie: ["chop", 0.53, -0.13, 0.48, 0.42, "pendulum", -1],
  stiletto: ["drive", 0.12, 0.08, 0.66, 0.29, "snap", 1],
  ursus: ["sweep", 0.47, -0.09, 0.42, 0.21, "axial", 1],
  navaja: ["flick", 0.36, -0.21, 0.31, -0.15, "scoop", -1],
  pair: ["cross", 0.42, 0.13, 0.48, 0.31, "mirror", -1],
  classic: ["sweep", 0.56, 0.12, 0.41, 0.39, "scoop", 1],
  kukri: ["chop", 0.61, -0.19, 0.4, 0.65, "arc", 1],
  tanto: ["drive", 0.31, -0.07, 0.65, 0.51, "arc", -1],
  harpoon: ["sweep", 0.48, 0.23, 0.54, -0.17, "pendulum", 1],
  crescent: ["hook", 0.55, -0.09, 0.34, -0.25, "halo", -1],
  kite: ["cross", 0.49, 0.23, 0.45, 0.17, "axial", -1],
};

export function gestureState(type, p, name, t, even) {
  const [cut, width, rise, depth, cant, style, polarity] = styles[type];
  const trick = name.startsWith("Trick"),
    inspect = name.startsWith("Inspect");
  const part = name === "Trick Combo" ? (t < 0.5 ? t * 2 : t * 2 - 1) : t;
  const direction =
    polarity *
    (name === "Trick Alternate" || (name === "Trick Combo" && t >= 0.5)
      ? -1
      : 1);
  const stage = trick ? curve(t, 0, 0.18, 0.8, 1) : 0;
  const show = inspect ? curve(t, 0, 0.17, 0.81, 1) : 0;
  const air = trick ? smooth(part, 0.22, 0.76) : 0;
  const wave = Math.sin(air * Math.PI),
    orbit = Math.sin(air * tau);
  let x = 0,
    y = 0,
    z = 0,
    roll = 0,
    tilt = 0,
    turn = 0,
    axial = 0,
    bank = 0,
    spin = 0,
    release = 0,
    fan = 0;
  let strike = 0;
  if (name === "Slash") {
    const wind = curve(t, 0, 0.15, 0.15, 0.38),
      stroke = curve(t, 0.135, 0.46, 0.49, 1);
    const hit = curve(t, 0.18, 0.36, 0.37, 0.77);
    const back = even ? -1 : 1;
    strike = hit;
    // Alternate a follow-through with a returning cut, pivoting from the elbow.
    x = 0.11 * wind - width * stroke * (even ? 0.72 : 1);
    y = 0.045 * wind + rise * back * stroke + 0.16 * hit;
    z = 0.06 * wind - depth * stroke;
    roll = back * (0.4 * wind - (0.6 + cant * 0.45) * stroke);
    tilt = 0.22 * wind - 0.35 * hit;
    turn = 0.45 * wind - 0.48 * stroke;
    switch (cut) {
      case "drive":
        turn += 1.42 * stroke;
        roll *= 0.35;
        tilt -= 0.29 * stroke;
        break;
      case "hook":
        x -= 0.12 * hit;
        y += 0.105 * stroke;
        roll -= 0.63 * stroke;
        turn -= 0.42 * hit;
        break;
      case "chop":
        y += 0.22 * wind + 0.13 * stroke;
        roll += 0.35 * wind;
        tilt -= 0.57 * stroke;
        break;
      case "flick":
        roll += 0.46 * wind - 0.22 * hit;
        turn += 0.43 * hit;
        break;
      case "cross":
        x -= 0.14 * hit;
        roll *= 1.32;
        turn += 0.69 * stroke;
        break;
      case "sweep":
        x -= 0.09 * stroke;
        turn += 0.65 * hit;
        y += 0.09 * stroke;
        break;
    }
  } else if (trick) {
    const load = curve(part, 0, 0.135, 0.135, 0.27);
    const settle = curve(part, 0.7, 0.798, 0.798, 0.97);
    x = -0.048 * stage - p.travel * 0.68 + 0.042 * load;
    y = 0.116 * stage - 0.074 * load - 0.067 * settle;
    z = -0.45 * stage - 0.17 * wave;
    tilt = 0.33 * load - 0.2 * settle;
    roll = direction * (0.39 * load - 0.34 * settle);
    turn = 0.18 * orbit * direction;
    // Each flourish has a distinct centre of rotation and a different catch.
    switch (style) {
      case "fan":
        fan =
          curve(part, 0.036, 0.18, 0.24, 0.405) +
          0.81 * curve(part, 0.47, 0.655, 0.66, 0.812);
        bank = 0.59 * direction * orbit;
        axial = 0.68 * wave * direction;
        x -= 0.099 * orbit;
        y += 0.048 * orbit;
        break;
      case "ring":
        roll += direction * 0.46 * orbit;
        y += 0.09 * wave;
        turn += 0.53 * wave;
        break;
      case "halo":
        bank = direction * 1.24 * wave;
        x -= 0.18 * orbit;
        y += 0.075 * wave;
        break;
      case "axial":
        axial = direction * tau * air;
        bank = 0.21 * orbit;
        z -= 0.16 * wave;
        break;
      case "pendulum":
        x += 0.22 * direction * orbit;
        roll += 0.36 * orbit;
        tilt += 0.41 * wave;
        break;
      case "snap":
        bank = 0.9 * orbit * direction;
        release = 0.25 * wave;
        tilt -= 0.22 * wave;
        break;
      case "scoop":
        axial = 0.93 * orbit * direction;
        y -= 0.075 * orbit;
        x -= 0.075 * wave;
        break;
      case "mirror":
        x += 0.13 * orbit;
        bank = 0.72 * wave;
        break;
      case "arc":
        axial = direction * tau * air;
        x -= 0.16 * orbit;
        bank = -0.65 * orbit;
        break;
    }
    spin = p.spin;
  } else if (inspect) {
    const reveal = curve(t, 0.14, 0.36, 0.46, 0.72);
    turn = polarity * (cant * 0.37 * show - 0.54 * reveal);
    roll = 0.25 * show + 0.14 * polarity * reveal;
    x = -0.105 * show;
    y = 0.095 * show;
    z = -0.156 * show;
    tilt = 0.33 * reveal;
    // Change the presentation plane to expose each profile or hinge.
    const counter = curve(t, 0.48, 0.665, 0.715, 0.9);
    switch (style) {
      case "fan":
        bank = 0.39 * reveal;
        roll += 0.24 * counter;
        break;
      case "ring":
        bank = -0.46 * counter;
        tilt -= 0.68 * reveal;
        break;
      case "halo":
        axial = 0.75 * counter;
        turn -= 0.34 * counter;
        break;
      case "axial":
        axial = 1.15 * reveal - 0.62 * counter;
        break;
      case "pendulum":
        roll += 0.38 * reveal - 0.27 * counter;
        z -= 0.23 * counter;
        break;
      case "snap":
        tilt += 0.48 * counter;
        bank = 0.25 * reveal;
        break;
      case "scoop":
        roll += 0.49 * counter;
        x += 0.16 * counter;
        break;
      case "mirror":
        turn -= 0.76 * reveal;
        roll -= 0.35 * counter;
        break;
      case "arc":
        turn += 0.72 * counter;
        bank = 0.43 * reveal;
        break;
    }
    spin = p.spin;
    if (type === "butterfly")
      fan =
        curve(t, 0.025, 0.14, 0.2, 0.31) +
        0.7 * curve(t, 0.69, 0.78, 0.78, 0.9);
  }
  return {
    stage,
    show,
    strike,
    x,
    y,
    z,
    roll,
    tilt,
    turn,
    axial,
    bank,
    spin,
    release,
    fan,
  };
}

export function poseKnives(view, p, ctx) {
  const { z, loc, breathing, vY, crouch, preview, motion, dt } = ctx;
  const { anim, model, data, right, left } = view;
  const clip = anim.action.getClip(),
    name = clip.name,
    t = anim.action.time / clip.duration;
  const type = data.type,
    pair = type === "pair",
    slash = name === "Slash" && anim.action.isRunning();
  const m = gestureState(type, p, name, t, anim.strokes % 2 === 0);
  if (p.recoverWeight < 1) {
    m.axial = Math.atan2(Math.sin(m.axial), Math.cos(m.axial));
    for (const k in m) if (k !== "spin") m[k] *= p.recoverWeight;
  }
  const flourish = m.stage || (name === "Inspect Rare" && m.show);
  const pivotGrip = type === "ring" || type === "talon",
    loop = type === "skeleton";
  const length = data.stations.at(-1)[0];
  const seat =
    type === "butterfly" ? 0.024 : pivotGrip ? 0.13 : loop ? 0.055 : 0;
  const contact =
    type === "butterfly" ? 0.063 : pivotGrip ? 0.12 : loop ? 0.063 : 0.093;
  const arc = type === "butterfly" ? m.fan : p.hinge;
  const rightCut = pair && anim.strokes % 2 === 0 ? 0.38 : 1;
  for (const [h, side] of [
    [right, 1],
    [left, -1],
  ]) {
    const holding = side > 0 || pair,
      hand = h.mount;
    const power = !slash ? 1 : side > 0 ? rightCut : rightCut === 1 ? 0.38 : 1;
    const intensity = holding ? power : 0;
    const push = holding ? (slash ? 0 : 0.56 * p.inward) : 0.15 * p.support;
    hand.position.set(
      side * ((holding ? 0.447 : 0.48) - push + m.x * intensity) +
        view.swayX +
        Math.sin(view.phase) * view.bob * 0.016,
      (holding ? -0.426 : -0.475) +
        intensity * (m.y + (slash ? 0 : p.lift * 0.63)) +
        (!holding ? 0.055 * p.support - 0.072 * m.strike : 0) +
        breathing +
        loc.drop +
        view.dip +
        view.swayY +
        Math.cos(2 * view.phase) * view.bob * 0.013 -
        view.offset * 0.61 +
        (crouch ? 0.022 : 0),
      z -
        (holding ? 0.095 : 0.155) +
        m.z * intensity -
        0.11 * Math.max(0, length - 0.72),
    );
    if (holding) {
      hand.quaternion
        .copy(neutral)
        .slerp(present, m.show * 0.94)
        .slerp(flipPlane, m.stage);
      temp.setFromEuler(
        euler.set(
          loc.pitch +
            (slash ? 0 : p.tilt * 0.39) +
            m.tilt * power +
            T.MathUtils.clamp(vY * 0.012, -0.14, 0.12),
          (slash ? 0 : p.turn * 0.35) + m.turn * power,
          (slash ? 0 : p.roll * 0.47) +
            m.roll * power -
            loc.bank -
            view.lean * 0.13,
          "ZXY",
        ),
      );
      hand.quaternion.premultiply(temp);
      if (side < 0) {
        hand.quaternion.y *= -1;
        hand.quaternion.z *= -1;
      }
      if (preview && side === 1) {
        hand.position.x += 0.23;
        hand.position.y += 0.17;
        hand.quaternion.slerp(present, 0.76);
      }
    } else {
      hand.quaternion.copy(guard);
      hand.rotateX(-0.16 + 0.21 * p.support);
      hand.rotateZ(-0.08 * view.lean - 0.09 * m.strike);
    }
    const loosen = holding
      ? Math.min(0.95, p.open * 0.78 + m.release + 0.29 * m.fan)
      : 0.48 + 0.13 * p.support;
    h.pose(
      loosen,
      !holding,
      false,
      holding && type === "butterfly" ? m.fan : 0,
    );
  }

  function attach(obj, h, side) {
    const anchor = pivotGrip
      ? -0.27
      : loop
        ? -0.16
        : type === "butterfly"
          ? -0.073
          : 0;
    const y = pivotGrip ? 0.115 : 0;
    const angle = side * m.spin;
    obj.prop.scale.setScalar(0.87);
    obj.prop.rotation.set(
      side * m.axial,
      side * (m.bank + p.bank * 0.65),
      angle,
      "YZX",
    );
    const opening = smooth(p.open, 0.07, 0.61);
    // A roll follows the finger ring. In flight the pivot moves towards
    // the centre of mass and the hand opens beneath it.
    const center = anchor + opening * (pivotGrip || loop ? 0 : 0.137);
    obj.body.position.set(-center, -y, 0);
    obj.prop.position.set(
      (center + seat) * 0.87,
      y * 0.87 - (pivotGrip ? 0.077 : 0),
      0.087 - contact,
    );
    if (p.toss > 0) {
      offset
        .set(-0.23 * p.toss * side, 1.19 * p.toss, -1.15 * p.toss)
        .applyQuaternion(temp.copy(h.mount.quaternion).invert());
      offset.x *= -side;
      obj.prop.position.add(offset);
    }
    if (type === "butterfly") {
      const fold = arc * 2.9;
      const free = arc * 2.78 + Math.sin(angle) * 0.53;
      const [held, other] = obj.arms;
      const x = obj.pivot.position.x,
        a = held.position.y;
      // Rotate the blade and the opposite handle around the fixed pin.
      obj.body.rotation.z = -fold;
      obj.body.position.x += x - x * Math.cos(fold) - a * Math.sin(fold);
      obj.body.position.y += a + x * Math.sin(fold) - a * Math.cos(fold);
      held.rotation.z = fold;
      other.rotation.z = -free;
    } else if (["navaja", "flip", "stiletto"].includes(type))
      obj.pivot.rotation.z = arc * 2.93;
  }
  if (type === "butterfly" && m.fan > 0.72 && view.fan < 0.72)
    view.onCue?.("hinge");
  view.fan = m.fan;
  attach(model, right, 1);
  if (pair) attach(view.twin, left, -1);
  if (!slash && view.offset < 0.01 && !preview) view.frameBlade();
  view.ribbon.update(
    dt,
    motion && (slash || p.open > 0.29 || m.fan > 0.04) ? model.pivot : null,
    length,
    data.stations.at(-1)[1],
  );
  if (motion && m.show > 0.2)
    view.ribbon.glint(
      model.pivot,
      t,
      0.24,
      0.58,
      length,
      data.stations.at(-1)[1],
    );
  const stream = motion && (slash || flourish > 0.1 || m.fan > 0.04);
  if (pair)
    view.offhandTrail.update(view.clock, stream ? view.twin.pivot : null, [
      length,
      0,
      0,
    ]);
  else if (type === "butterfly")
    view.offhandTrail.update(
      view.clock,
      stream ? model.arms[1] : null,
      [-0.54, 0.035, 0],
    );
}
