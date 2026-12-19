import * as T from "./vendor/three.js";
// A pose encodes staging, wrist attitude, prop travel and articulation independently.
const channels = [
  "inward",
  "lift",
  "roll",
  "turn",
  "tilt",
  "spin",
  "toss",
  "open",
  "hinge",
  "support",
];
const poses = {
  rest: [],
  show: [0.23, 0.17, 0.23, -0.58, 0.17, 0, 0, 0.12, 0, 0.28],
  reverse: [0.18, 0.19, -0.18, 0.91, -0.24, 0, 0, 0.08, 0, 0.43],
  balance: [0.25, 0.22, 0.45, -0.12, 0.43, 0, 0.018, 0.26, 0, 0.52],
  low: [0.02, -0.08, -0.43, 0.3, -0.27, 0, 0, 0, 0, -0.15],
  curl: [0.12, 0.12, 0.63, -0.48, -0.26, -1.55, 0, 0.66, 0.97, 0.13],
  fan: [0.16, 0.22, -0.36, 0.35, 0.11, -3.42, 0, 0.82, 0.1, 0.26],
  catch: [0.07, 0.04, 0.24, -0.13, -0.12, -6.28, 0, 0.06, 0, 0.15],
  orbit: [0.17, 0.18, -0.55, -0.22, 0.18, -4.75, 0, 0.78, 0, 0.33],
  loft: [0.1, 0.08, -0.4, 0.22, -0.18, -2.6, 0.32, 0.94, 0, 0.55],
  float: [0.14, 0.13, 0.22, -0.49, 0.19, -4.65, 0.28, 1, 0, 0.64],
  shut: [0.09, 0.08, 0.44, 0.26, 0.22, 0, 0, 0.31, 1, 0.25],
  snap: [0.17, 0.18, -0.48, -0.33, 0.06, 0, 0, 0.52, 0.43, 0.41],
  reach: [0.22, 0.07, 0.61, 0.35, 0.32, 0, 0, 0.18, 0, 0.9],
  cross: [0.28, 0.21, -0.71, -0.31, 0.07, 0, 0, 0.11, 0, 1],
  point: [0.1, 0.17, 0.82, 0.43, -0.15, 0, 0, 0.09, 0, -0.3],
  flat: [0.24, 0.14, -0.14, -1.19, 0.38, 0, 0, 0.07, 0, 0.54],
  dip: [0.04, -0.04, 0.47, 0.17, -0.35, 0, 0, 0.11, 0, 0.21],
};
const inspections = {
  butterfly: ["shut snap show reverse", "curl fan orbit catch shut snap"],
  ring: ["balance show flat reverse", "reach curl fan orbit catch"],
  m9: ["reach flat show balance", "reach balance loft float catch"],
  bayonet: ["point show reverse", "flat dip loft float catch"],
  skeleton: ["flat balance reach", "balance curl orbit catch"],
  talon: ["reverse flat point", "flat fan orbit catch"],
  flip: ["shut snap flat", "reverse shut snap reach"],
  gut: ["point flat reach", "reach reverse point flat"],
  huntsman: ["reach point reverse", "low balance cross reverse"],
  bowie: ["low reach flat balance", "dip reach loft float catch"],
  stiletto: ["shut point flat", "reach shut point balance"],
  ursus: ["flat reverse balance", "reverse dip loft float catch"],
  navaja: ["shut show reverse", "balance shut snap reverse"],
  pair: ["cross reverse reach", "reach cross low balance cross"],
  classic: ["balance flat reverse", "reverse reach loft catch"],
  kukri: ["low flat balance point", "balance dip cross reverse reach"],
};

function clip(name, words, duration) {
  const frames = ["rest", ...words.split(" "), "rest"];
  const times = frames.map((_, i) => {
    if (!i) return 0;
    if (i === frames.length - 1) return duration;
    if (frames.length === 3) return duration / 2;
    return duration * (0.13 + ((i - 1) * 0.66) / (frames.length - 3));
  });
  const tracks = channels.map((c, j) => {
    const values = frames.map((p) => poses[p][j] || 0);
    if (c === "spin") {
      for (let i = 1; i < values.length; i++) {
        if (values[i - 1] < -3 && !values[i]) values[i] = -2 * Math.PI;
      }
    }
    return new T.NumberKeyframeTrack(
      "." + c,
      times,
      values,
      T.InterpolateSmooth,
    );
  });
  return new T.AnimationClip(name, duration, tracks);
}
export class Animator {
  constructor(type, sound = { play() {} }) {
    this.type = type;
    this.sound = sound;
    this.node = new T.Object3D();
    channels.forEach((k) => (this.node[k] = 0));
    this.mixer = new T.AnimationMixer(this.node);
    const [inspect, rare] = inspections[type];
    this.clips = {
      Equip: clip("Equip", "low dip", 0.35),
      Inspect: clip("Inspect", inspect, 3.64),
      "Inspect Rare": clip("Inspect Rare", rare, 4.31),
      Trick: clip("Trick", "low reach balance dip", 1.87),
      "Trick Alternate": clip(
        "Trick Alternate",
        "dip show reach balance low",
        2.27,
      ),
      "Idle Variant": clip("Idle Variant", "show", 3.1),
    };
    this.clips["Inspect Alternate"] = clip(
      "Inspect Alternate",
      inspect.split(" ").reverse().join(" "),
      3.79,
    );
    this.clips["Idle Drift"] = clip(
      "Idle Drift",
      type === "bayonet" ? "reverse" : type === "m9" ? "balance" : "dip",
      2.9,
    );
    this.clips["Trick Combo"] = clip(
      "Trick Combo",
      "dip show balance reach reverse point dip",
      3.61,
    );
    this.clips.Slash = clip("Slash", "point cross low", 0.44);
    for (const clip of Object.values(this.clips))
      if (clip.name.startsWith("Trick"))
        clip.lift = clip.tracks[1].createInterpolant();
    this.idles = this.time = this.count = this.tricks = 0;
    this.play("Equip");
  }
  get equipping() {
    return this.action.getClip().name === "Equip" && this.action.isRunning();
  }
  play(name) {
    if (
      this.action?.isRunning() &&
      !this.action.getClip().name.startsWith("Idle")
    )
      return false;
    if (name === "Trick") {
      this.tricks++;
      if (this.tricks % 3 === 2) name = "Trick Alternate";
      if (this.tricks % 3 === 0) name = "Trick Combo";
    }
    if (name === "Slash") this.sound.play("slash");
    if (name === "Inspect") {
      this.count++;
      if (this.count % 5 === 0) name = "Inspect Rare";
      else if (this.count % 2 === 0) name = "Inspect Alternate";
    }
    const a = this.mixer.clipAction(this.clips[name]);
    a.reset().setLoop(T.LoopOnce, 1);
    a.clampWhenFinished = true;
    if (this.action && this.action !== a && this.action.isRunning())
      a.crossFadeFrom(this.action, 0.19, false);
    else if (this.action && this.action !== a) this.action.stop();
    a.play();
    this.action = a;
    this.time = 0;
    return true;
  }
  update(dt, idle, enabled) {
    const prev = this.action.time;
    this.mixer.update(dt);
    const { name, duration } = this.action.getClip();
    if (name.startsWith("Trick")) {
      const t = this.action.time / duration,
        p = this.node;
      const smooth = T.MathUtils.smoothstep;
      const loop = ["ring", "talon", "skeleton"].includes(this.type);
      const fan = this.type === "butterfly";
      const second = name === "Trick Alternate";
      const combo = name === "Trick Combo",
        phase = combo ? (t < 0.5 ? t * 2 : t * 2 - 1) : t;
      const air = T.MathUtils.clamp((phase - 0.22) / 0.54, 0, 1);
      const reach = smooth(air, 0, 0.17) - smooth(air, 0.83, 1);
      const arc = 4 * air * (1 - air);
      const catchDip = Math.sin(Math.PI * smooth(phase, 0.76, 0.94));
      // Spin under a finger on ring handles, or release for a free flip.
      p.spin =
        (second || (combo && t >= 0.5) ? 4 : -2) *
        Math.PI *
        (loop ? smooth(air, 0, 1) : air);
      if (combo && t >= 0.5) p.spin -= Math.PI * 2;
      p.toss = loop ? 0 : arc * (fan && !second ? 0.37 : 0.42);
      if (t < 1)
        p.lift =
          (loop ? 0.1 : -0.08) * arc -
          0.077 * catchDip +
          this.action.getClip().lift.evaluate(this.action.time)[0];
      p.open = reach * (loop ? 0.4 : 0.8);
      if (fan) {
        p.hinge =
          0.94 * (smooth(t, 0.03, 0.2) - smooth(t, 0.23, 0.41)) +
          0.65 * (smooth(t, 0.5, 0.68) - smooth(t, 0.68, 0.81));
      } else if (["flip", "navaja", "stiletto"].includes(this.type)) {
        p.hinge = smooth(t, 0.07, 0.24) - smooth(t, 0.55, 0.75);
      }
      if (prev < 0.22 * duration && t >= 0.22) this.sound.play("toss");
      if (prev < 0.76 * duration && t >= 0.76) this.sound.play("catch");
    }
    this.time = idle ? this.time + dt : 0;
    if (enabled && this.time > 8 && !this.action.isRunning())
      this.play(++this.idles % 2 ? "Idle Variant" : "Idle Drift");
    return this.node;
  }
  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.node);
  }
}

// Locomotion and gestures use separate mixers so a landing can overlap an inspect.
export class Locomotion {
  constructor() {
    this.node = new T.Object3D();
    this.node.drop = 0;
    this.node.bank = 0;
    this.node.pitch = 0;
    this.mixer = new T.AnimationMixer(this.node);
    this.actions = {};
    const profiles = {
      Idle: [0, 0, 0],
      Walk: [-0.012, 0.035, 0.025],
      Sprint: [-0.045, 0.27, 0.1],
      Jump: [0.052, -0.09, -0.12],
      Airborne: [0.028, -0.045, -0.06],
      Landing: [-0.054, 0.06, 0.11],
      Crouch: [0.035, -0.06, 0.08],
    };
    for (const [name, v] of Object.entries(profiles)) {
      const tracks = ["drop", "bank", "pitch"].map(
        (k, j) => new T.NumberKeyframeTrack("." + k, [0, 1], [v[j], v[j]]),
      );
      this.actions[name] = this.mixer.clipAction(
        new T.AnimationClip(name, 1, tracks),
      );
    }
    this.name = "Idle";
    this.actions.Idle.play();
    this.hold = 0;
    this.grounded = true;
  }
  update(dt, ground, vy, crouch, sprint, speed) {
    if (ground && !this.grounded) this.hold = 0.18;
    this.grounded = ground;
    this.hold = Math.max(0, this.hold - dt);
    const name = !ground
      ? vy > 3
        ? "Jump"
        : "Airborne"
      : this.hold
        ? "Landing"
        : crouch
          ? "Crouch"
          : speed < 0.2
            ? "Idle"
            : sprint
              ? "Sprint"
              : "Walk";
    if (name !== this.name) {
      const prev = this.actions[this.name],
        next = this.actions[name];
      next.reset().play().crossFadeFrom(prev, 0.16, false);
      this.name = name;
    }
    this.mixer.update(dt);
    return this.node;
  }
}
