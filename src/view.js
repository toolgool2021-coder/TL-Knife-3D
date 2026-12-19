import * as T from "./vendor/three.js";
import { Longarm } from "./longarm.js";
import { Deagle } from "./deagle.js";
import { Trail } from "./trail.js";
import { Ribbon } from "./ribbon.js";
import { hand } from "./hands.js";
import { alignHand } from "./handling.js";
import { RelayView } from "./relay.js";
import { itemModel } from "./equipment.js";
import { weapon } from "./models.js";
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
    this.ribbon.samples.length = 0;
    this.offhandTrail.update(this.clock, null);
    this.anim?.dispose();
    if (this.model) this.model.prop.visible = false;
    if (this.twin) this.twin.prop.visible = false;
    this.data = d;
    this.ribbon.tint(d.color);
    if (d.capacity) {
      const id = d.type === "deagle" && this.solar ? "solar" : d.type;
      if (!this.cache.has(id))
        this.cache.set(
          id,
          d.type === "deagle"
            ? new Deagle(this.scene, this.solar)
            : new Longarm(this.scene, d),
        );
      this.gun = this.cache.get(id);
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
      this.model.prop.visible = true;
      this.anim = new Animator("classic");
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
      dx,
      dy,
      motion,
      fov,
      aspect,
      preview = false,
      objectiveAction = null,
    },
  ) {
    this.clock += dt;
    this.phase += dt * speed * 1.15;

    const smooth = 1 - Math.exp(-dt * 10),
      smoothFast = 1 - Math.exp(-dt * 18);
    if (this.pending === this.data) this.pending = null;
    this.offset +=
      ((this.pending ? 1 : 0) - this.offset) * (1 - Math.exp(-dt * 22));
    if (this.pending && this.offset > 0.92) {
      this.swap(this.pending);
      this.pending = null;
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
    const clip = this.anim?.action.getClip();
    const phase = clip ? this.anim.action.time / clip.duration : 0;
    const flourish =
      clip?.name.startsWith("Trick") || clip?.name === "Inspect Rare";
    const stage = flourish
      ? T.MathUtils.smoothstep(phase, 0, 0.19) *
        (1 - T.MathUtils.smoothstep(phase, 0.77, 1))
      : 0;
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
    for (const [h, sign] of [
      [this.right, 1],
      [this.left, -1],
    ]) {
      const main = sign === 1,
        k = main ? 0.72 : paired ? 0.67 : 0.12,
        shift = main ? p.inward : paired ? p.inward * 0.76 : p.support * 0.095;
      h.mount.position.set(
        sign * ((main ? 0.423 : 0.488) - shift * 0.62) +
          this.swayX +
          Math.sin(this.phase) * this.bob * 0.019,
        (main ? -0.423 : paired ? -0.426 : -0.51) +
          p.lift * k +
          breathing +
          Math.cos(this.phase * 2) * this.bob * 0.014 +
          loc.drop +
          this.dip +
          this.swayY -
          this.offset * 0.55 +
          (crouch ? 0.025 : 0),
        z + (main ? -0.07 : -0.12),
      );
      h.mount.rotation.set(
        -0.27 +
          (main || paired ? 0 : -0.52) +
          loc.pitch +
          p.tilt * k +
          T.MathUtils.clamp(vY * 0.014, -0.14, 0.12),
        sign * (main ? -1.05 : 0.55) + p.turn * k * sign * 0.65,
        sign * (-0.35 + p.roll * k * 0.7 - loc.bank - this.lean * 0.2) +
          (main ? 0 : p.support * 0.26),
      );
      if (main || paired) {
        const spinPose = Math.max(
          stage,
          T.MathUtils.smoothstep(p.open, 0.12, 0.66),
          p.hinge * 0.83,
        );
        h.mount.position.x -= sign * p.travel;
        h.mount.rotation.y += (sign * -0.34 - h.mount.rotation.y) * spinPose;
        h.mount.position.z -= spinPose * 0.498;
        h.mount.position.x -= sign * 0.046 * spinPose;
        h.mount.position.y += spinPose * 0.137;
        h.mount.rotateX(-0.39 + 0.38 * spinPose);
      } else h.mount.rotateX(-0.13);
      if (main && this.data.type === "m9") {
        // Leave space for the pommel above the lower-right HUD.
        h.mount.position.x -= 0.055;
        h.mount.position.z -= 0.102;
      }
      if (preview && main) {
        h.mount.position.x += 0.18;
        h.mount.position.y += 0.16;
        h.mount.rotation.y = -0.39;
      }

      if (!preview) {
        const unwind = Math.max(stage, p.open, p.hinge);
        alignHand(
          h.mount,
          -sign,
          main || paired ? 0.71 : 0.39,
          Math.max(0, 1 - unwind),
        );
      }
      h.pose(
        main
          ? Math.max(0, Math.min(0.8, p.open * 0.65))
          : paired
            ? p.open * 0.55
            : 0.61 + p.support * 0.08,
        !main && !paired,
      );
    }
    if (this.data.grenade) {
      this.model.prop.rotation.z = p.spin;
      this.model.prop.position.set(0.055, p.toss, -0.01);
      this.ribbon.update(dt, null, 0, 0);
      return;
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
    model.prop.rotation.set(0, p.bank, spin, "YZX");
    const ringGrip = t === "ring" || t === "talon",
      skeleton = t === "skeleton";
    const seatX = ringGrip ? 0.15 : skeleton ? 0.04 : 0,
      seatY = ringGrip ? -0.08 : 0;
    model.prop.position.set(anchor[0] + seatX, anchor[1] + seatY, 0);
    // Convert lift from camera coordinates, independent of wrist roll.
    if (p.toss > 0) {
      const offset = new T.Vector3(
        -0.24 * p.toss,
        1.27 * p.toss,
        -1.07 * p.toss,
      ).applyQuaternion(this.right.mount.quaternion.clone().invert());
      offset.x *= -1;
      model.prop.position.add(offset);
    }
    model.body.position.set(-anchor[0], -anchor[1], 0);
    if (t === "butterfly") {
      const fold = p.hinge * 2.85;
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
      model.arms[1].rotation.z = -p.hinge * 2.81 + 0.34 * Math.sin(spin);
    }
    if (["navaja", "flip", "stiletto"].includes(t))
      model.pivot.rotation.z = p.hinge * 2.9;
    const slash =
      this.anim.action.getClip().name === "Slash" &&
      this.anim.action.isRunning();
    // Center the moving silhouette at the edges of a spin. Split the
    // correction between reach and height to avoid locking a tip to the edge.
    if (!slash && this.offset < 0.01 && !preview) this.frameBlade();
    this.ribbon.update(
      dt,
      motion && (slash || p.open > 0.31) ? model.pivot : null,
      this.data.stations.at(-1)[0],
      this.data.stations.at(-1)[1],
    );
    if (paired) {
      this.twin.prop.rotation.y = -p.support * 0.48 - p.bank;
      this.twin.prop.position.y = p.toss * 0.72;
      this.twin.prop.rotation.z = p.roll * 0.45 - spin;
      this.offhandTrail.update(
        this.clock,
        motion && (slash || stage > 0.23) ? this.twin.pivot : null,
        [this.data.stations.at(-1)[0], 0, 0],
      );
    }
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
