import { MathUtils } from "./vendor/three.js";
const s = MathUtils.smoothstep,
  tau = 2 * Math.PI;

// Motion in model space. Return to the exact neutral transform before
// the next automatic shot, independently of the render rate.
export function firearmPose(type, action, t, interval, flip, flourish, motion) {
  let rise = 0,
    back = 0,
    bank = 0,
    sweep = 0,
    slide = 0,
    support = 0,
    lift = 0;
  let spin = 0,
    tilt = 0,
    turn = 0;
  if (action === "Fire") {
    const u = t / interval;
    const beat = (a, b, c) => s(u, a, b) - s(u, b, c);
    const recoil = beat(
      0,
      Math.min(0.26, 0.046 / interval),
      Math.min(0.88, 0.32 / interval),
    );
    const rebound = beat(0.36, 0.66, 1);
    slide = -0.074 * recoil;
    switch (type) {
      case "ak":
        rise = 0.104 * recoil - 0.016 * rebound;
        back = 0.094 * recoil;
        bank = -0.082 * recoil;
        sweep = 0.034 * rebound;
        break;
      case "m4":
        rise = 0.044 * recoil;
        back = 0.072 * recoil - 0.014 * rebound;
        bank = 0.032 * rebound;
        break;
      case "pulse":
        rise = 0.037 * recoil + 0.021 * rebound;
        back = 0.056 * recoil;
        sweep = 0.015 * (recoil - rebound);
        break;
      case "vortex":
        rise = 0.028 * recoil;
        bank = 0.064 * (recoil - rebound);
        back = 0.044 * recoil;
        break;
      case "nova":
        rise = 0.213 * recoil - 0.059 * rebound;
        back = 0.17 * recoil;
        bank = 0.192 * rebound;
        slide = -0.187 * beat(0.24, 0.53, 0.78);
        lift = 0.038 * recoil;
        break;
      case "lynx":
        rise = 0.142 * recoil;
        back = 0.196 * recoil;
        bank = -0.251 * rebound;
        slide = -0.136 * beat(0.27, 0.55, 0.82);
        sweep = -0.067 * rebound;
        break;
      case "atlas":
        rise = 0.049 * recoil;
        back = 0.054 * recoil + 0.031 * rebound;
        lift = -0.033 * rebound;
        bank = 0.038 * recoil;
        break;
      case "ion":
        rise = 0.087 * recoil;
        back = 0.116 * recoil;
        lift = 0.042 * beat(0, 0.3, 0.68);
        bank = -0.082 * rebound;
        break;
    }
  }
  if (action === "Inspect") {
    const pose = (a, b, c, d) => s(t, a, b) - s(t, c, d);
    const near = pose(0.13, 0.71, 1.13, 1.89),
      far = pose(1.15, 1.86, 2.31, 3.1);
    switch (type) {
      case "ak":
        support = -0.28 * near;
        rise = 0.24 * near - 0.17 * far;
        bank = 0.42 * far;
        sweep = 0.31 * far;
        break;
      case "m4":
        bank = -0.61 * near;
        back = 0.24 * far;
        sweep = 0.44 * near - 0.17 * far;
        support = 0.11 * far;
        break;
      case "pulse":
        rise = 0.29 * near;
        bank = 0.82 * near - 0.32 * far;
        support = -0.23 * far;
        lift = 0.068 * far;
        break;
      case "vortex":
        bank = 0.83 * far;
        lift = -0.122 * far;
        sweep = 0.52 * near;
        back = 0.184 * near;
        break;
      case "nova":
        slide = -0.147 * pose(0.84, 1.22, 1.34, 1.64);
        bank = -0.54 * far;
        rise = 0.31 * far;
        break;
      case "lynx":
        sweep = -0.58 * near + 0.205 * far;
        lift = 0.078 * near;
        back = -0.18 * far;
        support = -0.16 * far;
        break;
      case "atlas":
        bank = 0.49 * near;
        support = -0.31 * near;
        lift = -0.09 * near;
        rise = 0.25 * far;
        back = -0.12 * far;
        break;
      case "ion":
        bank = -0.53 * near + 0.72 * far;
        sweep = 0.255 * far;
        rise = 0.195 * near;
        back = 0.16 * near;
        break;
    }
  }
  if (action === "Trick") {
    const arc = 4 * flip * (1 - flip),
      orbit = Math.sin(tau * flip);
    switch (type) {
      case "ak":
        spin = tau * flip;
        tilt = 0.52 * orbit;
        rise = 0.23 * flourish;
        break;
      case "m4":
        spin = -tau * flip;
        turn = -0.74 * arc;
        lift = 0.12 * flourish;
        break;
      case "pulse":
        spin = tau * flip;
        turn = -tau * flip;
        sweep = 0.31 * flourish;
        break;
      case "vortex":
        turn = tau * flip;
        tilt = -0.45 * arc;
        rise = -0.23 * flourish;
        break;
      case "nova":
        spin = -tau * flip;
        tilt = 0.68 * arc;
        slide = -0.14 * s(t, 1.85, 2.08) * (1 - s(t, 2.09, 2.39));
        break;
      case "lynx":
        spin = tau * flip;
        turn = 0.57 * orbit;
        tilt = -0.3 * arc;
        bank = 0.32 * flourish;
        break;
      case "atlas":
        turn = -0.87 * arc;
        tilt = 0.41 * orbit;
        spin = 1.18 * arc;
        lift = -0.073 * flourish;
        break;
      case "ion":
        spin = -tau * flip;
        turn = 0.53 * arc;
        tilt = 0.54 * orbit;
        back = 0.13 * flourish;
        break;
    }
  }
  if (action === "Reload") {
    const { seat, rack, travel, twist, change } = motion;
    switch (type) {
      case "ak":
        rise = 0.174 * twist;
        sweep = -0.21 * travel;
        bank = -0.34 * rack;
        break;
      case "m4":
        lift = 0.08 * seat;
        bank = -0.29 * change * travel;
        sweep = 0.16 * rack;
        break;
      case "pulse":
        bank = 0.47 * twist;
        rise = 0.121 * seat;
        lift = 0.052 * rack;
        break;
      case "vortex":
        lift = -0.145 * twist - 0.049 * seat;
        rise = -0.15 * travel;
        bank = -0.48 * twist;
        break;
      case "nova":
        sweep = 0.27 * travel;
        bank = 0.27 * rack;
        rise = -0.134 * rack;
        break;
      case "lynx":
        rise = 0.153 * travel;
        back = -0.16 * twist;
        bank = -0.39 * rack;
        break;
      case "atlas":
        lift = -0.063 * travel;
        rise = 0.197 * seat;
        bank = -0.29 * twist;
        back = 0.089 * rack;
        break;
      case "ion":
        bank = -0.39 * travel;
        lift = 0.074 * twist;
        back = -0.137 * rack;
        break;
    }
  }
  return { rise, back, bank, sweep, slide, support, lift, spin, turn, tilt };
}
