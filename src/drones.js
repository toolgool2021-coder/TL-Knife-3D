import * as T from "./vendor/three.js";
import { group, mat, mesh } from "./models.js";

const alloy = mat("#303344", 0.38, 0.65),
  trim = mat("#181c2a"),
  shell = mat("#f14119", 0.35, 0.31),
  light = new T.MeshBasicMaterial({ color: 0xffdf83, toneMapped: false }),
  neon = new T.MeshBasicMaterial({ color: 0xff421b, toneMapped: false }),
  intact = mat("#f5dfbe", 0.4, 0.42),
  unit = new T.BoxGeometry(),
  ball = new T.IcosahedronGeometry(1, 1);
const shadowGeometry = new T.CircleGeometry(0.72, 24);
const shadowPaint = new T.MeshBasicMaterial({
  color: 0x190f1d,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});
// Each joint is a transform, with one shared bevelled shape for every plate.
const hull = new T.ExtrudeGeometry(
  new T.Shape(
    [
      [-0.32, -0.48],
      [0.32, -0.48],
      [0.48, -0.32],
      [0.48, 0.32],
      [0.32, 0.48],
      [-0.32, 0.48],
      [-0.48, 0.32],
      [-0.48, -0.32],
    ].map(([x, y]) => new T.Vector2(x, y)),
  ),
  {
    depth: 0.96,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 1,
  },
).translate(0, 0, -0.48);
function armor(parent, m, x, y, z, w, h, d) {
  const o = mesh(parent, hull, m);
  o.scale.set(w + 0.027, h + 0.027, d + 0.03);
  o.position.set(x, y, z);
  return o;
}

// Keep the skeleton out of the main scene. Submit only visible instances,
// once per rendered frame regardless of the number of simulation steps.
export function squad(scene, actors) {
  const projection = new T.Matrix4(),
    frustum = new T.Frustum(),
    sphere = new T.Sphere(new T.Vector3(), 1.85);
  const batches = [];
  function batch(geometry, material, n) {
    const o = new T.InstancedMesh(geometry, material, actors.length * n);
    o.frustumCulled = false;
    o.count = 0;
    o.visible = false;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(o);
    scene.add(o);
    return o;
  }
  const plates = batch(hull, mat(0xffffff, 0.42, 0.36), 32),
    lamps = batch(hull, new T.MeshBasicMaterial(), 12),
    glows = batch(ball, new T.MeshBasicMaterial(), 1),
    shadows = batch(shadowGeometry, shadowPaint, 1),
    signs = batch(unit, new T.MeshBasicMaterial(), 3);
  const parts = actors.map((b) => {
    const entries = [];
    b.root.traverse((o) => {
      if (!o.isMesh) return;
      const dest =
        o.geometry === hull
          ? o.material.isMeshBasicMaterial
            ? lamps
            : plates
          : o.geometry === ball
            ? glows
            : o.geometry === unit
              ? signs
              : shadows;
      entries.push({ o, dest });
    });
    return entries;
  });
  return (camera) => {
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    for (const m of batches) m.count = 0;
    for (const actor of actors) {
      if (!actor.root.visible) continue;
      sphere.center.copy(actor.p);
      sphere.center.y += 1;
      if (!frustum.intersectsSphere(sphere)) continue;
      actor.root.updateMatrixWorld(true);
      for (const { o, dest } of parts[actor.id]) {
        if (!o.visible || !o.parent.visible) continue;
        dest.setMatrixAt(dest.count, o.matrixWorld);
        if (dest !== shadows) dest.setColorAt(dest.count, o.material.color);
        dest.count++;
      }
    }
    for (const m of batches) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
}
const friendly = mat("#189eec", 0.34, 0.3),
  friendlyLight = new T.MeshBasicMaterial({ color: 0x5cffff });
export function drone() {
  const root = new T.Group(),
    rig = group(root),
    body = group(rig),
    arms = [],
    legs = [];
  root.visible = false;
  const shadow = mesh(root, shadowGeometry, shadowPaint);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  armor(body, alloy, 0, 1.05, 0, 0.74, 0.73, 0.5);
  const chest = armor(body, intact, 0, 1.19, 0.18, 0.79, 0.38, 0.25);
  armor(body, trim, 0, 1.04, 0.291, 0.42, 0.33, 0.12);
  armor(body, neon, 0, 1.06, 0.37, 0.14, 0.14, 0.02).rotation.z = Math.PI / 4;
  armor(body, trim, 0, 0.67, 0, 0.5, 0.23, 0.36);
  armor(body, light, 0, 0.52, 0, 0.34, 0.044, 0.28);
  armor(body, shell, 0, 1.789, 0, 0.616, 0.49, 0.52);
  armor(body, trim, 0, 1.771, 0.249, 0.578, 0.27, 0.12);
  armor(body, neon, 0, 1.783, 0.32, 0.451, 0.075, 0.019);
  armor(body, light, 0, 1.781, 0.35, 0.215, 0.051, 0.014);
  for (const side of [-1, 1]) {
    const g = group(body, side * 0.524, 1.359, 0);
    arms.push(g);
    armor(g, alloy, 0, -0.256, 0, 0.243, 0.516, 0.319);
    armor(g, shell, 0, 0, 0.018, 0.338, 0.286, 0.41);
    armor(g, trim, 0, -0.486, 0.098, 0.261, 0.31, 0.438);
    armor(g, light, 0, -0.487, 0.325, 0.098, 0.096, 0.015);
    armor(g, neon, 0, -0.682, 0, 0.17, 0.053, 0.17);
    armor(body, alloy, 0.32 * side, 1.79, -0.011, 0.085, 0.232, 0.22);
  }
  for (const side of [-1, 1]) {
    const hip = group(rig, 0.178 * side, 0.632, 0);
    const knee = group(hip, 0, -0.266, 0);
    armor(hip, alloy, 0, -0.124, 0, 0.216, 0.234, 0.238);
    armor(knee, shell, 0, -0.076, 0.08, 0.172, 0.174, 0.181);
    armor(knee, trim, 0, -0.159, 0, 0.167, 0.219, 0.198);
    armor(knee, alloy, 0, -0.279, 0.077, 0.221, 0.102, 0.322);
    legs.push({ hip, knee });
  }
  const barrel = group(body, -0.41, 1.163, 0.476);
  armor(barrel, alloy, 0, 0, 0, 0.233, 0.235, 0.619);
  armor(barrel, trim, 0, 0.017, 0.351, 0.148, 0.154, 0.206);
  armor(barrel, light, 0, 0.017, 0.459, 0.085, 0.085, 0.016);
  const charge = mesh(barrel, ball, light);
  charge.position.set(0, 0.017, 0.531);
  const disabled = group(root, 0, 2.42, 0);
  for (let i = 0; i < 3; i++) {
    const mark = mesh(disabled, unit, friendlyLight);
    mark.position.set(
      0.39 * Math.cos(i * 2.094),
      0,
      0.39 * Math.sin(i * 2.094),
    );
    mark.scale.set(0.124, 0.124, 0.124);
    mark.rotation.z = Math.PI / 4;
  }
  disabled.visible = false;
  const armorParts = [],
    lights = [];
  body.traverse((node) => {
    if (node.material === shell) armorParts.push(node);
    if (node.material === neon) lights.push(node);
  });
  return {
    setTeam(ally) {
      charge.material = ally ? friendlyLight : light;
      for (const m of armorParts) m.material = ally ? friendly : shell;
      for (const m of lights) m.material = ally ? friendlyLight : neon;
    },
    root,
    p: root.position,
    rig,
    body,
    chest,
    arms,
    charge,
    shadow,
    animate(time, moving) {
      const stride = time * 8.3 + this.id;
      const bob = Math.sin(stride * 2) * 0.017 * moving;
      legs.forEach(({ hip, knee }, index) => {
        const swing = Math.sin(stride + index * Math.PI) * moving;
        hip.rotation.x = swing * 0.44 - 0.085;
        knee.rotation.x = 0.14 + Math.max(0, -swing) * 0.46;
      });
      disabled.visible = this.stun > 0;
      disabled.rotation.y = time * 5;
      disabled.position.y = 2.4 + 0.07 * Math.cos(time * 6);
      barrel.position.z =
        0.476 - 0.092 * Math.max(0, 1 - (time - this.fired) * 7);

      this.rig.position.y = bob;
      this.shadow.scale.setScalar(0.95 - bob * 1.7);
      this.arms.forEach(
        (arm, i) =>
          (arm.rotation.x = -0.76 + 0.13 * Math.sin(time * 4 + i * Math.PI)),
      );
      this.body.rotation.x = disabled.visible
        ? 0.22 + Math.sin(time * 40) * 0.07
        : this.reaction * -0.26 + moving * 0.083;
      this.chest.material =
        this.reaction > 0.25
          ? light
          : this.hp < 100
            ? this.ally
              ? friendly
              : shell
            : intact;
      this.charge.visible = !disabled.visible && this.attack < 0.69;
      this.charge.scale.setScalar(
        0.02 + Math.max(0, 0.69 - this.attack) * 0.35,
      );
    },
  };
}

const aura = (color) =>
  new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
const blue = aura(0x20dfff),
  red = aura(0xff360f);
export function bolt(scene) {
  const root = group(scene);
  root.visible = false;
  const center = mesh(root, ball, light),
    halo = mesh(root, ball, red);
  center.scale.set(0.097, 0.097, 0.23);
  halo.scale.set(0.149, 0.149, 0.35);
  return {
    root,
    p: root.position,
    velocity: new T.Vector3(),
    age: 0,
    setTeam(ally) {
      this.ally = ally;
      center.material = ally ? friendlyLight : light;
      halo.material = ally ? blue : red;
    },
  };
}

// One draw call, fixed capacity even under sustained fire.
export class Sparks {
  constructor(scene) {
    this.pool = Array.from({ length: 128 }, () => ({
      p: new T.Vector3(),
      v: new T.Vector3(),
      life: 0,
    }));
    this.next = 0;
    this.temp = new T.Object3D();
    this.inst = new T.InstancedMesh(
      unit,
      new T.MeshBasicMaterial({ toneMapped: false }),
      this.pool.length,
    );
    this.inst.frustumCulled = false;
    this.inst.count = 0;
    scene.add(this.inst);
  }
  burst(position, n, blue = false) {
    for (let i = 0; i < n; i++) {
      const s = this.pool[this.next++ % this.pool.length];
      s.p.copy(position);
      s.v.randomDirection().multiplyScalar(1 + Math.random() * 5);
      s.v.y += 1.45;
      s.life = 0.19 + Math.random() * 0.31;
      s.size = 0.023 + Math.random() * (n > 15 ? 0.104 : 0.034);
      s.tint = blue
        ? 0x55ddff
        : i % 4 === 0
          ? 0xff5121
          : i % 3 === 0
            ? 0x302d40
            : 0xffdb77;
    }
  }
  update(dt) {
    let count = 0;
    const o = this.temp;
    for (const s of this.pool) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.v.y -= 11 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.p.y < 0 || s.life <= 0) {
        s.life = 0;
        continue;
      }
      o.position.copy(s.p);
      o.rotation.set(s.life * 12, s.life * 5, s.v.x);
      o.scale.set(1, 2.9, 1).multiplyScalar(s.size * Math.min(1, s.life * 6));
      o.updateMatrix();
      this.inst.setMatrixAt(count, o.matrix);
      this.inst.setColorAt(count++, new T.Color(s.tint));
    }
    this.inst.count = count;
    if (count)
      this.inst.instanceMatrix.needsUpdate =
        this.inst.instanceColor.needsUpdate = true;
  }
}
