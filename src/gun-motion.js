import * as T from "./vendor/three.js";
import { deagle } from "./solar.js";
import { group, mat, mesh } from "./models.js";

const smooth = T.MathUtils.smoothstep;
const turn = Math.PI * 2;
export const capacity = 7;

export function flashMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d");
  const glow = g.createRadialGradient(64, 64, 0, 64, 64, 63);
  glow.addColorStop(0, "#fffdef");
  glow.addColorStop(0.19, "#ffe395");
  glow.addColorStop(0.4, "#ff9a26a0");
  glow.addColorStop(1, "#ff521000");
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  g.translate(64, 64);
  g.fillStyle = "#fffacc";
  for (let i = 0; i < 11; i++) {
    g.rotate(2.4);
    g.beginPath();
    g.moveTo(-5, 0);
    g.lineTo(0, 22 + ((i * 17) % 41));
    g.lineTo(5, 0);
    g.fill();
  }
  return new T.CanvasTexture(canvas);
}

const duration = {
  Equip: 0.45,
  Inspect: 2.18,
  Trick: 1.32,
  Double: 1.59,
  Fire: 0.29,
  Reload: 0.92,
};

// All three objects share the wrist pivot. Only the prop leaves it in flight.
export class Pistol {
  constructor(parent, sound) {
    this.sound = sound;
    this.rig = group(parent);
    this.model = deagle(this.rig);
    this.ammo = capacity;
    this.double = false;
    this.flash = new T.Sprite(
      new T.SpriteMaterial({
        map: flashMap(),
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.model.muzzle.add(this.flash);
    this.light = new T.PointLight(0xffac42, 0, 1.5);
    this.model.muzzle.add(this.light);
    this.shell = mesh(
      this.rig,
      new T.CylinderGeometry(0.017, 0.017, 0.057, 10),
      mat(0xffc663, 0.24, 0.74),
    );
  }
  play(name) {
    if (name === "Reload" && this.ammo === capacity) return false;
    if (name === "Fire" && !this.ammo) return false;
    if (name !== "Equip" && this.action) {
      if (name !== "Fire" && name !== "Reload") return false;
      if (this.action !== "Inspect") return false;
      // Ease out of inspection into a shot without snapping across the screen.
      this.exitInspect = this.inspect;
    }
    if (name === "Trick") {
      if (this.double) name = "Double";
      this.double = !this.double;
    }
    if (name === "Equip") this.exitInspect = 0;
    if (name === "Fire") {
      this.ammo--;
      this.flash.material.rotation = Math.random() * turn;
      this.sound.play("fire");
    }
    if (name === "Reload") this.sound.play("reload");
    this.action = name;
    this.elapsed = 0;
    return true;
  }
  update(dt, right, left, bank) {
    const { rig, model, action } = this;
    const prev = this.elapsed;
    this.elapsed += action === "Fire" && prev === 0 ? Math.min(dt, 0.045) : dt;
    const t = action ? Math.min(1, this.elapsed / duration[action]) : 0;
    const fired = action === "Fire",
      reload = action === "Reload",
      trick = action === "Trick" || action === "Double";
    const enter = action === "Equip" ? 1 - smooth(t, 0, 0.92) : 0;
    this.exitInspect *= Math.exp(-dt * 26);
    const inspect = (this.inspect =
      action === "Inspect" ? smooth(t, 0, 0.27) - smooth(t, 0.74, 1) : this.exitInspect);
    const show = inspect * Math.sin(turn * (t - 0.1));
    const twist = reload ? smooth(t, 0, 0.25) - smooth(t, 0.65, 1) : 0;
    const kick = fired ? Math.sin(Math.PI * t ** 0.53) * (1 - t) ** 2 : 0;
    const wind = trick ? Math.sin(Math.PI * smooth(t, 0, 0.21)) : 0;
    const fling = trick ? smooth(t, 0.08, 0.26) - smooth(t, 0.71, 0.97) : 0;
    const air = trick ? T.MathUtils.clamp((t - 0.22) / 0.54, 0, 1) : 0;
    const arc = 4 * air * (1 - air);
    this.flying = arc > 0;
    const catchDip = trick ? Math.sin(Math.PI * smooth(t, 0.76, 0.94)) : 0;
    const open = smooth(air, 0, 0.15) - smooth(air, 0.85, 1);
    if (trick) {
      if (prev < 0.22 * duration[action] && t >= 0.22) this.sound.play("toss");
      if (prev < 0.76 * duration[action] && t >= 0.76) this.sound.play("catch");
    }
    rig.position.set(
      0.383 - 0.143 * inspect - 0.12 * fling + 0.04 * kick,
      -0.49 +
        0.19 * inspect +
        0.1 * twist +
        0.1 * fling -
        0.13 * wind -
        0.12 * arc -
        0.072 * catchDip +
        0.095 * kick -
        0.22 * enter,
      0.02 + 0.09 * inspect - 0.1 * fling + 0.13 * kick,
    );
    rig.rotation.set(
      0.04 + 0.46 * kick - 0.26 * wind + 0.1 * show - 0.29 * enter + twist * 0.19,
      0.29 + 1.04 * inspect + 0.19 * show + 0.47 * twist + 0.4 * fling,
      -0.045 - 0.12 * kick + 0.54 * twist - 0.19 * show + 0.36 * enter - bank,
      "YXZ",
    );

    // Move the centre of mass along a parabola and rotate around it.
    // The inverse translations cancel exactly at both contact frames.
    const angle = action === "Double" ? -turn * 2 * air : turn * air;
    model.body.position.set(0, -0.14, 0.24);
    model.prop.rotation.set(angle, 0.67 * arc, -0.28 * arc, "YZX");
    model.prop.position.set(0, 0.14, -0.24);
    model.prop.position.x -= 0.08 * arc;
    model.prop.position.y += 0.63 * arc;
    model.prop.position.z -= 0.34 * arc;
    const drop = reload ? smooth(t, 0.14, 0.39) - smooth(t, 0.43, 0.7) : 0;
    model.magazine.position.set(0, -0.48 * drop, 0.09 * drop);
    model.slide.position.z = fired
      ? 0.112 * (1 - smooth(t, 0.12, 0.48))
      : reload
        ? 0.105 * (smooth(t, 0.63, 0.73) - smooth(t, 0.73, 0.84))
        : 0;
    const flash = fired ? (prev === 0 ? 1 : 1 - smooth(t, 0.03, 0.3)) : 0;
    this.flash.visible = flash > 0;
    this.flash.scale.setScalar(0.62 * flash);
    this.light.intensity = 0.73 * flash;
    this.shell.visible = fired;
    if (fired) {
      this.shell.position.set(0.1 + 1.25 * t, 0.29 + 1.54 * t - 2.8 * t * t, 0.4 * t);
      this.shell.rotation.set(t * 11, 0, t * 9);
    }

    // A thumb-forward grip. Peel the support hand away before the release.
    const free = Math.max(inspect, fling, twist, enter);
    right.mount.position.set(0.097, -0.01, 0.123);
    right.mount.rotation.set(0.16 - open * 0.46, Math.PI / 2, -Math.PI / 2, "YXZ");
    right.pose(0.04 + open * 0.88, false, true);
    left.mount.position.set(
      -0.128 - 0.4 * free,
      -0.06 - 0.32 * free - 0.48 * inspect,
      0.068 - 0.16 * free,
    );
    left.mount.rotation.set(0.25, -1.38 + free * 1.6, 1.36 - free * 0.72, "YXZ");
    left.pose(0.08 + 0.52 * free, true);
    if (t === 1) {
      if (reload) this.ammo = capacity;
      this.action = null;
    }
  }
}
