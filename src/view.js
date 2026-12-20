import * as T from "./vendor/three.js";
import { Longarm } from "./longarm.js";
import { Deagle } from "./deagle.js";
import { Trail } from "./trail.js";
import { Ribbon } from "./ribbon.js";
import { hand } from "./hands.js";
import { poseKnives } from "./knife-pose.js";
import { RelayView } from "./relay.js";
import { itemModel } from "./equipment.js";
import { weapon, batchRigid } from "./models.js";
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
  constructor(renderer) {
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(54, 1, 0.025, 12);
    this.env = reflections(renderer);
    this.scene.environment = this.env.texture;
    this.scene.add(new T.HemisphereLight(0xffeed9, 0x778991, 1.7));
    const key = new T.DirectionalLight(0xffedcd, 2.5);
    key.position.set(-2, 4, 3);
    this.scene.add(key);
    this.ribbon = new Ribbon(this.scene);
    this.offhandTrail = new Trail(this.scene);
    this.right = hand(this.scene, -1);
    this.left = hand(this.scene, 1);
    this.relay = new RelayView(this.scene);
    this.locomotion = new Locomotion();
    this.cache = new Map();
    this.clock =
      this.phase =
      this.swayX =
      this.swayY =
      this.dip =
      this.dipV =
      this.bob =
      this.lean =
        0;
    this.lastGround = true;
    this.offset = 0;
    this.poseBlend = 0;

    this.pending = null;
  }
  select(d) {
    if (!this.model) {
      this.swap(d);
      return;
    }
    this.pending = d;
  }
  swap(d) {
    this.fan = 0;
    this.ribbon.samples.length = 0;
    this.offhandTrail.update(this.clock, null);
    this.anim?.dispose();
    this.model?.prop.removeFromParent();
    this.twin?.prop.removeFromParent();
    this.data = d;
    this.ribbon.tint(d.color);
    if (d.capacity) {
      const id = d.type === "deagle" && this.solar ? "solar" : d.type;
      if (!this.cache.has(id)) {
        this.cache.set(
          id,
          d.type === "deagle"
            ? new Deagle(this.scene, this.solar)
            : new Longarm(this.scene, d),
        );
        batchRigid(this.cache.get(id).prop);
      }
      this.gun = this.cache.get(id);
      if (!this.gun.prop.parent) this.scene.add(this.gun.prop);
      this.model = this.gun;
      this.gun.reset();
      this.gun.prop.visible = true;
      this.anim = null;
      return;
    }
    this.left.mount.visible = true;
    if (d.grenade) {
      if (!this.cache.has(d.type)) {
        const prop = itemModel(d);
        this.right.socket.add(prop);
        prop.scale.setScalar(1.17);
        this.cache.set(d.type, { prop });
      }
      this.model = this.cache.get(d.type);
      if (!this.model.prop.parent) this.right.socket.add(this.model.prop);
      this.model.prop.visible = true;
      this.anim = new Animator("classic");
      return;
    }
    if (!this.cache.has(d.type))
      this.cache.set(d.type, weapon(this.right.socket, d));
    this.model = this.cache.get(d.type);
    if (!this.model.prop.parent) this.right.socket.add(this.model.prop);
    this.model.prop.visible = true;
    if (d.type === "pair") {
      this.twin ??= weapon(this.left.socket, d);
      if (!this.twin.prop.parent) this.left.socket.add(this.twin.prop);
      this.twin.prop.visible = true;
    }
    this.anim = new Animator(d.type, { play: (cue) => this.onCue?.(cue) });
  }
  play(name) {
    if (!this.pending) return (this.anim || this.gun).play(name);
  }
  update(
    dt,
    {
      speed,
      ground,
      vY,
      crouch,
      sprint,
      inputTime = dt,
      dx,
      dy,
      motion,
      fov,
      aspect,
      scoped = false,
      preview = false,
      objectiveAction = null,
    },
  ) {
    this.ribbon.star.visible = false;
    this.clock += dt;
    this.phase += dt * speed * 1.15;

    const smooth = 1 - Math.exp(-dt * 10),
      smoothFast = 1 - Math.exp(-inputTime * 18);
    if (this.pending === this.data) this.pending = null;
    this.offset +=
      ((this.pending ? 1 : 0) - this.offset) * (1 - Math.exp(-dt * 22));
    if (this.pending && this.offset > 0.92) {
      this.swap(this.pending);
      this.pending = null;
    }
    // A scope replaces the first-person layer. Do not skin two hidden
    // hands, but do finish the action clock so the next shot stays ready.
    if (scoped && !this.anim && !this.pending) {
      this.lastGround = ground;
      if (this.gun.action === "Fire") {
        this.gun.t += dt;
        if (this.gun.t >= this.data.interval) this.gun.action = "";
      }
      this.ribbon.update(dt, null, 0);
      return;
    }
    if (ground && !this.lastGround) this.dipV -= 1.45;
    this.lastGround = ground;
    // Exact critically damped spring. Euler overshoots on long mobile frames.
    const decay = Math.exp(-13 * dt),
      impulse = this.dipV + 13 * this.dip;
    this.dip = (this.dip + impulse * dt) * decay;
    this.dipV = (this.dipV - 13 * impulse * dt) * decay;
    this.swayX +=
      (T.MathUtils.clamp(dx * 1.5, -0.1, 0.1) - this.swayX) * smoothFast;
    this.swayY +=
      (T.MathUtils.clamp(dy, -0.07, 0.07) - this.swayY) * smoothFast;
    this.bob += ((ground ? Math.min(1, speed / 8) : 0) - this.bob) * smooth;
    this.lean += ((sprint && speed > 5 ? 1 : 0) - this.lean) * smooth;
    const loc = this.locomotion.update(dt, ground, vY, crouch, sprint, speed);
    const p = this.anim?.update(dt, speed < 0.3, motion),
      paired = this.data.type === "pair";
    const breathing = motion ? Math.sin(this.clock * 1.65) * 0.009 : 0;
    const camAspect = Math.max(0.7, aspect);
    this.camera.aspect = aspect;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
    const z = -1.14 * Math.max(1, 1.25 / camAspect);
    this.relay.root.visible = false;
    this.model.prop.visible = !objectiveAction;
    if (this.twin) this.twin.prop.visible = paired && !objectiveAction;
    if (objectiveAction) {
      this.ribbon.update(dt, null, 0, 0);
      this.offhandTrail.update(this.clock, null);
      this.relay.pose(objectiveAction, this.right, this.left, z, this.clock);
      return;
    }
    if (!this.anim) {
      const prev = this.gun.t;
      this.gun.update(dt, this.right, this.left, {
        x: this.swayX + Math.sin(this.phase) * this.bob * 0.022,
        y:
          breathing +
          this.dip +
          this.swayY +
          loc.drop * 0.7 +
          Math.cos(this.phase * 2) * this.bob * 0.012 -
          this.offset * 0.62,
        display: preview ? Math.min(2.15, aspect) : 0,
        clock: motion ? this.clock : 0,
        z,
        bank:
          loc.bank * 0.73 +
          this.swayX +
          0.021 * this.bob * Math.sin(this.phase),
        pitch: loc.pitch * 0.4,
      });
      const { action, t, prop } = this.gun;
      const pistol = this.data.type === "deagle";
      if (action === "Trick") {
        for (const [at, cue] of [
          [pistol ? 0.28 : 0.54, "toss"],
          [pistol ? 1.04 : 1.86, "catch"],
        ]) {
          if (prev < at && t >= at) this.onCue?.(cue);
        }
      }
      if (motion && action === "Inspect")
        this.ribbon.glint(
          prop,
          t,
          pistol ? 0.21 : 0.67,
          pistol ? 0.615 : 1.66,
          this.gun.tip || 0.63,
          0.36,
        );
      const spinning =
        (action === "Trick" &&
          (pistol ? t > 0.28 && t < 1.04 : t > 0.54 && t < 1.92)) ||
        (pistol && action === "Inspect" && t > 0.68 && t < 1.32);
      this.ribbon.update(
        dt,
        motion && spinning ? prop : null,
        this.gun.tip || 0.63,
        0.325,
      );
      return;
    }
    if (!this.data.grenade) {
      poseKnives(this, p, {
        z,
        loc,
        breathing,
        vY,
        crouch,
        preview,
        motion,
        dt,
      });
      return;
    }
    for (const [h, sign] of [
      [this.right, 1],
      [this.left, -1],
    ]) {
      h.mount.position.set(
        sign * (0.42 - p.inward * 0.52) + this.swayX,
        -0.44 +
          p.lift * 0.68 +
          this.swayY +
          this.dip +
          loc.drop -
          this.offset * 0.61,
        z - 0.14,
      );
      h.mount.rotation.set(
        -0.94 + p.tilt * 0.4,
        -sign * 0.54,
        sign * (p.roll * 0.51 - 0.26),
      );
      h.pose(sign === 1 ? p.open * 0.7 : 0.52, sign < 0);
    }
    this.model.prop.rotation.z = p.spin;
    this.model.prop.position.set(0.055, p.toss, -0.01);
    this.ribbon.update(dt, null, 0, 0);
  }
  frameBlade() {
    const [length, height] = this.data.stations.at(-1);
    const tip = this.model.pivot.localToWorld(new T.Vector3(length, height, 0));
    const slope = Math.tan((this.camera.fov * Math.PI) / 360);
    const halfHeight = -slope * tip.z;
    const margin = (v) => v * T.MathUtils.smoothstep(v, 0, 0.15);
    const dx = margin(Math.abs(tip.x) - 0.85 * halfHeight * this.camera.aspect);
    const dy = margin(Math.abs(tip.y) - 0.81 * halfHeight);
    if (!dx && !dy) return;
    const hand = this.right;
    hand.mount.position.x -= Math.sign(tip.x) * dx * 0.57;
    hand.mount.position.y -= Math.sign(tip.y) * dy * 0.57;
    hand.mount.position.z -=
      (Math.max(dy, dx / this.camera.aspect) * 0.43) / slope;
    hand.bend();
  }
  render(renderer) {
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
  }
}
