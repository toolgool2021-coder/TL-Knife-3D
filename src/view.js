import * as T from "./vendor/three.js";
import { hand } from "./hands.js";
import { Trail } from "./trail.js";
import { Pistol } from "./gun-motion.js";
import { group, weapon } from "./models.js";
import { Animator, Locomotion } from "./motion.js";
function reflections(renderer) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  ["#fff3dd", "#a2c2d3", "#394047", "#a89578", "#6c5649"].forEach((v, i) =>
    g.addColorStop(i / 4, v),
  );
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = "#fff";
  ctx.fillRect(35, 35, 95, 76);
  ctx.fillRect(320, 55, 43, 68);
  const tex = new T.CanvasTexture(c);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.colorSpace = T.SRGBColorSpace;
  const gen = new T.PMREMGenerator(renderer),
    target = gen.fromEquirectangular(tex);
  tex.dispose();
  gen.dispose();
  return target;
}
export class View {
  constructor(renderer, sound) {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(54, 1, 0.025, 12);
    this.env = reflections(renderer);
    this.scene.environment = this.env.texture;
    this.scene.add(new T.HemisphereLight(0xffeed9, 0x778991, 1.7));
    const key = new T.DirectionalLight(0xffedcd, 2.5);
    key.position.set(-2, 4, 3);
    this.scene.add(key);
    const rim = new T.DirectionalLight(0xaeedff, 1.8);
    rim.position.set(3, 2, -4);
    this.scene.add(rim);
    this.rig = group(this.scene);
    this.trail = new Trail(this.scene);
    this.right = hand(this.rig, -1);
    this.left = hand(this.rig, 1);
    this.gun = new Pistol(this.rig, sound);
    this.sound = sound;
    this.locomotion = new Locomotion();
    this.cache = new Map();
    this.clock =
      this.phase =
      this.swayX =
      this.swayY =
      this.dip =
      this.dipV =
        0;
    this.bob = this.lean = this.offset = 0;
    this.pending = null;
    this.queued = null;
  }
  select(d) {
    this.queued = null;
    this.pending = d === this.data ? null : d;
  }
  preview(d) {
    this.queued = this.pending = null;
    this.offset = 0;
    this.swap(d);
    if (this.pistol) this.gun.update(0.5, this.right, this.left, 0);
    else this.anim.update(0.5, false, false);
  }
  swap(d) {
    this.anim?.dispose();
    this.anim = null;
    if (this.model) this.model.prop.visible = false;
    if (this.twin) this.twin.prop.visible = false;
    this.trail.update(this.clock, null);
    this.data = d;
    this.pistol = d.type === "deagle";
    this.gun.rig.visible = this.pistol;
    const parent = this.pistol ? this.gun.rig : this.rig;
    parent.add(this.right.mount, this.left.mount);
    const reverseGrip = ["ring", "talon", "skeleton"].includes(d.type);
    this.right.palm.rotation.y = reverseGrip ? Math.PI : 0;
    this.sound.play("equip");
    if (this.pistol) {
      this.gun.play("Equip");
      return;
    }
    if (!this.cache.has(d.type))
      this.cache.set(d.type, weapon(this.right.socket, d));
    this.model = this.cache.get(d.type);
    this.model.prop.visible = true;
    if (d.type === "pair") {
      this.twin ??= weapon(this.left.socket, d);
      this.twin.prop.visible = true;
    }
    const [x, y] = d.stations.at(-1);
    this.tip = d.type === "m9" ? [0.86, 0.012, 0] : [x, y, 0];
    this.anim = new Animator(d.type, this.sound);
  }
  play(name) {
    if (
      this.pending ||
      (this.pistol && ["Equip", "Fire"].includes(this.gun.action)) ||
      this.anim?.equipping
    ) {
      this.queued = name;
      return;
    }
    if (this.pistol) this.gun.play(name);
    else if (name !== "Reload") this.anim.play(name);
  }
  get performing() {
    if (this.pistol)
      return ["Trick", "Double", "Inspect"].includes(this.gun.action);
    return (
      this.anim.action.isRunning() &&
      /^(Trick|Inspect)/.test(this.anim.action.getClip().name)
    );
  }
  attack() {
    if (this.pending) return false;
    if (this.pistol && !this.gun.ammo) {
      if (this.gun.play("Reload")) this.sound.play("empty");
      return false;
    }
    return this.pistol ? this.gun.play("Fire") : this.anim.play("Slash");
  }
  land() {
    this.dipV -= 1.15;
  }
  update(
    dt,
    { speed, ground, vY, crouch, sprint, dx, dy, motion, fov, aspect },
  ) {
    this.clock += dt;
    this.phase += dt * Math.min(speed, 10) * 1.15;
    const smooth = 1 - Math.exp(-dt * 10),
      smoothFast = 1 - Math.exp(-dt * 18);
    this.offset +=
      ((this.pending ? 1 : 0) - this.offset) * (1 - Math.exp(-dt * 24));
    if (this.pending && this.offset > 0.9) {
      this.swap(this.pending);
      this.pending = null;
    }
    if (this.queued) {
      const next = this.queued;
      this.queued = null;
      this.play(next);
    }
    // Exact critically damped spring. Euler overshoots on long mobile frames.
    const decay = Math.exp(-13 * dt),
      impulse = this.dipV + 13 * this.dip;
    this.dip = (this.dip + impulse * dt) * decay;
    this.dipV = (this.dipV - 13 * impulse * dt) * decay;
    this.swayX +=
      (T.MathUtils.clamp(dx * 1.5, -0.065, 0.065) - this.swayX) * smoothFast;
    this.swayY +=
      (T.MathUtils.clamp(dy, -0.055, 0.055) - this.swayY) * smoothFast;
    this.bob += ((ground ? Math.min(1, speed / 8) : 0) - this.bob) * smooth;
    this.lean += ((sprint && speed > 5 ? 1 : 0) - this.lean) * smooth;
    const loc = this.locomotion.update(dt, ground, vY, crouch, sprint, speed);
    const breathing = motion ? Math.sin(this.clock * 1.65) * 0.007 : 0;
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    const portrait = Math.max(1, 1.18 / aspect);
    const z =
      (1.36 * portrait * Math.tan((54 * Math.PI) / 360)) /
      Math.tan((fov * Math.PI) / 360);
    this.rig.position.set(
      this.swayX +
        Math.sin(this.phase) * this.bob * 0.018 -
        (this.pistol ? Math.min(0.17, (portrait - 1) * 0.12) : 0),
      breathing +
        Math.cos(this.phase * 2) * this.bob * 0.012 +
        loc.drop * 0.7 +
        this.dip +
        this.swayY -
        this.offset * 0.88 -
        (portrait - 1) * 0.45,
      -z,
    );
    if (this.pistol) {
      this.gun.update(
        dt,
        this.right,
        this.left,
        loc.bank * 0.45 + this.lean * 0.06,
      );
      this.trail.update(
        this.clock,
        motion && this.gun.flying && this.gun.model.muzzle,
        [0, 0, 0],
        true,
      );
      return;
    }
    const p = this.anim.update(dt, speed < 0.3 && ground, motion),
      paired = this.data.type === "pair";
    const { type } = this.data;
    const { action } = this.anim;
    const clip = action.getClip();
    const time = action.time / clip.duration;
    const stunt = clip.name.startsWith("Trick")
      ? T.MathUtils.smoothstep(time, 0, 0.24) -
        T.MathUtils.smoothstep(time, 0.76, 0.99)
      : 0;
    const ring = ["ring", "talon", "skeleton"].includes(type) ? stunt : 0;
    const foldable = ["butterfly", "stiletto", "flip", "navaja"].includes(type);
    const narrow = T.MathUtils.clamp((1.6 - aspect) * 2.2, 0, 1);
    const lateral =
      0.505 - 0.26 * ring - (0.095 + (0.185 - ring * 0.07) * narrow) * stunt;
    const extend = 1.52 * ring + (foldable || paired ? 0.32 * stunt : 0);
    for (const [h, sign] of [
      [this.right, 1],
      [this.left, -1],
    ]) {
      const main = sign === 1,
        armed = main || paired;
      const k = main ? 0.76 : paired ? 0.65 : 0.14;
      const shift = armed ? p.inward * k : p.support * 0.085;
      h.mount.position.set(
        sign * ((armed ? lateral : 0.605) - shift),
        (armed ? -0.437 - 0.022 * ring : -0.51) + p.lift * k,
        (armed ? -extend : -0.14) - p.toss * k * 0.54,
      );
      h.mount.rotation.set(
        (armed ? -0.07 : -0.88) +
          loc.pitch * 0.65 +
          p.tilt * k +
          T.MathUtils.clamp(vY * 0.011, -0.1, 0.095),
        sign * (armed ? -1.04 + p.toss * 0.66 + ring * 0.62 : 0.45) +
          p.turn * k * sign * 0.77,
        sign *
          ((armed ? -0.235 : -0.58) +
            p.roll * k * 0.72 -
            loc.bank * 0.55 -
            this.lean * 0.1) +
          (main ? 0 : p.support * 0.22),
        "XYZ",
      );
      h.pose(
        armed ? T.MathUtils.clamp(p.open, 0, 0.88) : 0.61 + p.support * 0.15,
        !armed,
      );
    }
    const spin = p.spin,
      model = this.model,
      t = this.data.type;
    const anchor =
      t === "ring" || t === "talon"
        ? [-0.27, 0.115]
        : t === "skeleton"
          ? [-0.16, 0]
          : [0, 0];
    model.prop.rotation.z = spin;
    const ringGrip = t === "ring" || t === "talon",
      skeleton = t === "skeleton";
    const seatX = ringGrip ? 0.15 : skeleton ? 0.04 : 0,
      seatY = ringGrip ? -0.08 : 0;
    model.prop.position.set(
      anchor[0] + seatX,
      anchor[1] + seatY,
      ringGrip || skeleton ? 0.183 : t === "butterfly" ? -0.043 : -0.018,
    );
    if (p.toss && !paired) {
      // Orbit the centre of the knife, keeping the long end inside the frame.
      const pivot = t === "butterfly" ? 0.26 : 0.32;
      model.prop.position.x += pivot * (1 - Math.cos(spin));
      model.prop.position.y -= pivot * Math.sin(spin);
      // Travel in camera space so the throw remains vertical when the wrist tips.
      const world = this.right.mount.quaternion;
      const lift = new T.Vector3(-0.12, 0.8, -1.5).multiplyScalar(p.toss);
      lift.applyQuaternion(world.clone().invert());
      lift.x *= -1;
      model.prop.position.add(lift);
    }
    model.body.position.set(-anchor[0], -anchor[1], 0);
    if (t === "butterfly") {
      const fold = -p.hinge * 2.85;
      model.arms[0].rotation.z = fold;
      model.body.rotation.z = -fold;
      // Rotate the blade and loose handle about the held handle's pin.
      const x = model.pivot.position.x,
        y = model.arms[0].position.y;
      model.body.position.set(
        x - x * Math.cos(fold) - y * Math.sin(fold),
        y + x * Math.sin(fold) - y * Math.cos(fold),
        0,
      );
      model.arms[1].rotation.z = p.hinge * 2.81 + 0.34 * Math.sin(spin);
    }
    if (["navaja", "flip", "stiletto"].includes(t))
      model.pivot.rotation.z = p.hinge * 2.9;
    if (paired) {
      this.twin.prop.position.y = p.toss;
      this.twin.prop.rotation.y = -p.support * 0.48;
      this.twin.prop.rotation.z = p.roll * 0.45 + spin;
    }
    const streak = stunt || (clip.name === "Slash" && action.isRunning());
    this.trail.update(this.clock, motion && streak && model.pivot, this.tip);
  }
  render(renderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
