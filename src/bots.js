import * as T from "./vendor/three.js";

const count = 10,
  respawn = 2.8,
  patrolRate = 0.77;
const floor = new T.Plane(new T.Vector3(0, 1, 0));
const up = new T.Vector3(0, 1, 0);
const zero = new T.Vector2();

// Each route is a straight segment with clearance for the whole stride.
// At the gates one sentry walks towards the player, the others strafe.
function patrols(walls, limit) {
  const routes = [];
  function lane(x, z, dx, dz) {
    const w = Math.abs(dx) + 0.7,
      d = Math.abs(dz) + 0.7;
    const span = new T.Box3(
      new T.Vector3(x - w, 0.01, z - d),
      new T.Vector3(x + w, 2.1, z + d),
    );
    if (walls.some((wall) => wall.intersectsBox(span))) return;
    if (routes.some((r) => r.span.intersectsBox(span))) return;
    routes.push({ x, z, dx, dz, span, occupied: false });
  }
  lane(0, 16, 0, 2.5);
  lane(-2.8, 20, 0.8, 0);
  lane(5.6, 18.5, 1.9, 0);
  const span = Math.floor(limit / 16) * 16;
  for (let x = -span; x <= span; x += 16) {
    for (let z = -span; z <= span; z += 16) {
      lane(x, z, 3, 0);
      lane(x, z, 0, 3);
    }
  }
  return routes;
}

function patrol(bot, dt, player, walls) {
  const { x, z, dx, dz } = bot.route;
  bot.phase += dt * patrolRate;
  bot.step += dt * (3.6 + 5.8 * Math.abs(Math.cos(bot.phase)));
  bot.x = x + dx * Math.sin(bot.phase);
  bot.z = z + dz * Math.sin(bot.phase);
  const rx = bot.x - player.x,
    rz = bot.z - player.z;
  const distance = Math.hypot(rx, rz);
  // Keep one dodge direction for the whole pass, even as the player crosses the lane.
  if (distance >= 1.65) bot.dodge = null;
  else {
    const across = Math.abs(rz) >= Math.abs(rx);
    bot.dodge ??= across ? [Math.sign(rx) || 1, 0] : [0, Math.sign(rz) || 1];
    const stride = 0.98 * (1 - T.MathUtils.smoothstep(distance, 0.6, 1.65));
    const step = new T.Vector3(
      bot.x + bot.dodge[0] * stride,
      1,
      bot.z + bot.dodge[1] * stride,
    );
    if (!walls.some((wall) => wall.distanceToPoint(step) < 0.7)) {
      bot.x = step.x;
      bot.z = step.z;
    }
  }
  bot.yaw = Math.atan2(player.x - bot.x, player.z - bot.z);
}

function batch(scene, geometry, material, capacity) {
  const mesh = new T.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

// Pose a single skeleton and copy its plate transforms into the shared draw call.
function armor() {
  const parts = [];
  function joint(parent, x, y, z) {
    const node = new T.Object3D();
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  function plate(parent, color, x, y, z, w, h, d, roll = 0) {
    const node = joint(parent, x, y, z);
    node.scale.set(w, h, d);
    node.rotation.z = roll;
    parts.push({ node, color: new T.Color(color), head: parent === head });
  }
  const shell = 0x26303f,
    carbon = 0x10151e,
    steel = 0x526274;
  const red = 0xee300e,
    stripe = 0xffedd8,
    light = new T.Color(8, 2.5, 0.08);
  const root = new T.Object3D();
  const chest = joint(root, 0, 0.16, 0);
  const head = joint(chest, 0, 0.72, 0.02);
  plate(root, shell, 0, 0.04, 0, 0.48, 0.23, 0.33);
  plate(chest, carbon, 0, 0.18, 0, 0.44, 0.61, 0.32);
  plate(chest, shell, 0, 0.34, 0, 0.63, 0.38, 0.4);
  plate(chest, steel, 0, 0.09, 0.15, 0.35, 0.09, 0.1);
  plate(chest, red, 0, 0.33, -0.2, 0.4, 0.33, 0.1);
  plate(chest, light, 0, 0.3, 0.22, 0.092, 0.092, 0.04, Math.PI / 4);
  plate(head, carbon, 0, 0, 0, 0.37, 0.35, 0.37);
  plate(head, red, 0, 0.102, 0, 0.4, 0.17, 0.39);
  plate(head, shell, 0, -0.11, 0.115, 0.24, 0.13, 0.21);
  plate(head, light, 0, -0.003, 0.185, 0.31, 0.058, 0.047);

  const limbs = [-1, 1].map((s) => {
    plate(head, steel, s * 0.19, -0.03, 0, 0.074, 0.18, 0.17);
    plate(head, stripe, s * 0.14, 0.122, 0.174, 0.025, 0.093, 0.044, -s * 0.31);
    plate(chest, red, s * 0.166, 0.38, 0.19, 0.26, 0.16, 0.09, s * 0.31);
    plate(chest, steel, s * 0.166, 0.25, 0.204, 0.183, 0.041, 0.038, s * 0.31);
    const arm = joint(chest, s * 0.375, 0.39, 0);
    const elbow = joint(arm, 0, -0.32, 0);
    plate(arm, carbon, 0, -0.15, 0, 0.17, 0.4, 0.19);
    plate(arm, red, s * 0.014, -0.035, 0, 0.23, 0.24, 0.35, -s * 0.18);
    plate(arm, stripe, 0, -0.176, 0, 0.19, 0.045, 0.22);
    plate(elbow, shell, 0, -0.153, 0.01, 0.2, 0.31, 0.23);
    plate(elbow, steel, 0, -0.181, 0.119, 0.13, 0.153, 0.057);
    plate(elbow, carbon, 0, -0.35, 0.02, 0.165, 0.185, 0.19);
    const hip = joint(root, s * 0.152, 0, 0);
    const knee = joint(hip, 0, -0.41, 0);
    const foot = joint(knee, 0, -0.41, 0);
    plate(hip, shell, 0, -0.18, 0, 0.243, 0.43, 0.29);
    plate(knee, carbon, 0, -0.16, -0.02, 0.204, 0.48, 0.21);
    plate(knee, red, 0, -0.04, 0.08, 0.214, 0.193, 0.141);
    plate(knee, steel, 0, -0.21, 0.069, 0.146, 0.208, 0.1);
    plate(foot, carbon, 0, 0, 0.04, 0.25, 0.18, 0.392);
    return { s, arm, elbow, hip, knee, foot };
  });
  function pose(bot, yaw, fall) {
    const speed = patrolRate * Math.cos(bot.phase);
    const vx = speed * bot.route.dx,
      vz = speed * bot.route.dz;
    const side = vx * Math.cos(yaw) - vz * Math.sin(yaw);
    const forward = vx * Math.sin(yaw) + vz * Math.cos(yaw);
    const activity = Math.min(1, Math.hypot(vx, vz));
    const height = 0.875 + 0.013 * Math.cos(bot.step * 2) * activity;
    root.position.set(bot.x, height - fall * 0.6, bot.z);
    root.rotation.set(-fall * 1.46, yaw, 0, "YXZ");
    chest.rotation.x = 0.09 - 0.38 * bot.flash + fall * 0.16;
    chest.rotation.y = 0.12 * Math.sin(bot.step);
    head.rotation.y = -chest.rotation.y;
    for (const { s, arm, elbow, hip, knee, foot } of limbs) {
      const swing = s * Math.sin(bot.step);
      // Solve a two-link leg towards the stride along the route, keeping the sole level.
      const x = s * 0.075 + side * swing * 0.041;
      const y =
        height - 0.09 - 0.116 * activity * Math.max(0, s * Math.cos(bot.step));
      const z = forward * swing * 0.104;
      const bend = Math.acos(Math.min(1, Math.hypot(x, y, z) / 0.82));
      hip.rotation.set(
        -Math.atan2(z, Math.hypot(x, y)) - bend,
        0,
        Math.atan2(x, y),
        "ZXY",
      );
      knee.rotation.x = 2 * bend;
      foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
      arm.rotation.set(0.19 * swing * forward, 0, s * (0.13 + fall * 0.76));
      elbow.rotation.set(-0.95 - 0.22 * swing, -s * 0.55, 0);
    }
    root.updateMatrixWorld();
    head.getWorldPosition(bot.helmet);
  }
  return { parts, pose };
}

function shadowMap() {
  const data = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const r = Math.hypot((i % 32) - 15.5, (i >> 5) - 15.5);
    data.set([38, 24, 18, 190 * Math.max(0, 1 - r / 16)], i * 4);
  }
  const tex = new T.DataTexture(data, 32, 32);
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

class Sparks {
  constructor(scene) {
    this.items = [];
    this.mesh = batch(
      scene,
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ toneMapped: false }),
      48,
    );
    this.mesh.count = 0;
    this.transform = new T.Object3D();
    this.direction = new T.Vector3();
    this.color = new T.Color();
  }
  burst(point, amount) {
    for (let i = 0; i < amount && this.items.length < 48; i++) {
      const v = new T.Vector3()
        .randomDirection()
        .multiplyScalar(2 + Math.random() * 5);
      v.y += 2;
      this.items.push({
        p: point.clone(),
        v,
        life: 0.22 + Math.random() * 0.22,
      });
    }
  }
  update(dt) {
    const { items, transform, mesh, color, direction } = this;
    if (!items.length) return;
    mesh.count = 0;
    for (let i = items.length - 1; i >= 0; i--) {
      const s = items[i];
      s.life -= dt;
      s.v.y -= 16 * dt;
      s.p.addScaledVector(s.v, dt);
      if (s.life <= 0 || s.p.y < 0) {
        items.splice(i, 1);
        continue;
      }
      transform.position.copy(s.p);
      transform.quaternion.setFromUnitVectors(
        up,
        direction.copy(s.v).normalize(),
      );
      transform.scale
        .set(0.021, 0.13, 0.021)
        .multiplyScalar(Math.min(1, s.life * 6));
      transform.updateMatrix();
      mesh.setColorAt(mesh.count, color.setRGB(1, 2.1 * s.life, s.life * 0.5));
      mesh.setMatrixAt(mesh.count++, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

export class Bots {
  constructor(scene, solids, limit = 89) {
    this.walls = solids.map(({ x, y, z, w, h, d }) =>
      new T.Box3().setFromCenterAndSize(
        new T.Vector3(x, y, z),
        new T.Vector3(w, h, d),
      ),
    );
    this.routes = patrols(this.walls, limit);
    this.rig = armor();
    const outline = new T.Shape(
      [
        [-0.42, -0.27],
        [-0.27, -0.42],
        [0.27, -0.42],
        [0.42, -0.27],
        [0.42, 0.27],
        [0.27, 0.42],
        [-0.27, 0.42],
        [-0.42, 0.27],
      ].map(([x, y]) => new T.Vector2(x, y)),
    );
    const plate = new T.ExtrudeGeometry(outline, {
      depth: 0.84,
      bevelSegments: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    }).center();
    this.armor = batch(
      scene,
      plate,
      new T.MeshStandardMaterial({ roughness: 0.48, metalness: 0.27 }),
      this.rig.parts.length * count,
    );
    this.shadows = batch(
      scene,
      new T.PlaneGeometry(1.85, 1.3),
      new T.MeshBasicMaterial({
        map: shadowMap(),
        transparent: true,
        depthWrite: false,
      }),
      count,
    );
    const arrow = new T.Shape();
    arrow
      .moveTo(-0.18, 0.12)
      .lineTo(0, 0.05)
      .lineTo(0.18, 0.12)
      .lineTo(0.18, 0.01)
      .lineTo(0, -0.09)
      .lineTo(-0.18, 0.01);
    this.markers = batch(
      scene,
      new T.ShapeGeometry(arrow),
      new T.MeshBasicMaterial({
        color: 0xff3419,
        side: T.DoubleSide,
        toneMapped: false,
      }),
      count,
    );
    this.sparks = new Sparks(scene);
    this.drawn = [];
    this.transform = new T.Object3D();
    this.tint = new T.Color();
    this.bots = Array.from({ length: count }, (_, i) => ({
      route: null,
      helmet: new T.Vector3(),
      phase: i * 1.29,
      step: i * 0.9,
      hp: 0,
      age: respawn,
      flash: 0,
    }));
    this.update(0, { p: new T.Vector3(0, 0, 29) });
  }

  positions() {
    return this.bots.filter((b) => b.hp).map(({ x, z }) => ({ x, z }));
  }

  spawn(bot, p, yaw) {
    // Targets are laid out before practice begins. Replacements must enter from out of sight.
    let next = null,
      closest = Infinity;
    for (const r of this.routes) {
      if (r.occupied && r !== bot.route) continue;
      const d = Math.hypot(p.x - r.x, p.z - r.z);
      if (d < 5 || d >= closest) continue;
      if (bot.route) {
        const back = (r.x - p.x) * Math.sin(yaw) + (r.z - p.z) * Math.cos(yaw);
        if (d < 14 + Math.hypot(r.dx, r.dz) || back < 4) continue;
      }
      next = r;
      closest = d;
    }
    if (!next) return;
    if (bot.route) bot.route.occupied = false;
    bot.route = next;
    bot.route.occupied = true;
    bot.hp = 2;
    bot.age = bot.flash = 0;
  }

  update(dt, { p, yaw = 0 }) {
    const { armor, shadows, markers, rig, drawn, transform, tint } = this;
    drawn.length = armor.count = markers.count = shadows.count = 0;
    for (const bot of this.bots) {
      bot.age += dt;
      bot.flash = Math.max(0, bot.flash - dt * 6);
      if (!bot.hp && bot.age >= respawn) this.spawn(bot, p, yaw);
      if (!bot.route || (!bot.hp && bot.age > 0.8)) continue;
      if (bot.hp) patrol(bot, dt, p, this.walls);
      const fall = bot.hp ? 0 : T.MathUtils.smoothstep(bot.age, 0, 0.5);
      const scale = bot.hp
        ? 1
        : 1 - T.MathUtils.smoothstep(bot.age, 0.55, 0.81);
      rig.pose(bot, bot.yaw, fall);
      drawn.push(bot);
      for (const part of rig.parts) {
        const m = part.node.matrixWorld;
        if (scale !== 1) m.scale(transform.scale.setScalar(scale));
        tint.copy(part.color).addScalar(bot.flash * 0.75);
        armor.setColorAt(armor.count, tint);
        armor.setMatrixAt(armor.count++, m);
      }
      transform.position.set(bot.x, 0.025, bot.z);
      transform.rotation.set(-Math.PI / 2, 0, 0);
      transform.scale.setScalar(scale);
      transform.updateMatrix();
      shadows.setMatrixAt(shadows.count++, transform.matrix);
      if (bot.hp) {
        transform.position.y = 2.2;
        transform.rotation.set(0, bot.yaw, 0);
        transform.scale.setScalar(
          T.MathUtils.clamp(Math.hypot(bot.x - p.x, bot.z - p.z) / 15, 1, 2.5),
        );
        transform.updateMatrix();
        markers.setMatrixAt(markers.count++, transform.matrix);
      }
    }
    for (const batch of [armor, shadows, markers])
      batch.instanceMatrix.needsUpdate = true;
    if (armor.instanceColor) armor.instanceColor.needsUpdate = true;
    armor.boundingSphere = null;
    this.sparks.update(dt);
  }

  shoot(camera, melee = false, direction = null) {
    camera.updateMatrixWorld();
    const raycaster = new T.Raycaster(),
      point = new T.Vector3();
    raycaster.setFromCamera(zero, camera);
    if (direction) raycaster.ray.direction.copy(direction);
    let limit = melee ? 2.35 : camera.far;
    const impact = new T.Vector3();
    let blocked = false;
    const constrain = (hit) => {
      if (!hit || hit.distanceTo(raycaster.ray.origin) > limit) return;
      blocked = true;
      limit = hit.distanceTo(raycaster.ray.origin);
      impact.copy(hit);
    };
    constrain(raycaster.ray.intersectPlane(floor, point));
    for (const wall of this.walls)
      constrain(raycaster.ray.intersectBox(wall, point));
    raycaster.far = limit;
    // Use the same animated triangles as the renderer, including swinging limbs.
    const n = this.rig.parts.length;
    const nearest = raycaster
      .intersectObject(this.armor)
      .find((h) => this.drawn[Math.floor(h.instanceId / n)]?.hp);
    let bot = nearest && this.drawn[Math.floor(nearest.instanceId / n)];
    let headshot =
      !!nearest && !melee && this.rig.parts[nearest.instanceId % n].head;
    if (nearest) {
      limit = nearest.distance;
      impact.copy(nearest.point);
    }
    // Thin cap above the bevelled plates. Respect any closer armour or wall.
    if (!melee) {
      const cap = new T.Box3(),
        size = new T.Vector3(0.45, 0.15, 0.44);
      for (const b of this.drawn) {
        if (!b.hp) continue;
        cap
          .setFromCenterAndSize(b.helmet, size)
          .translate(new T.Vector3(0, 0.184, 0));
        if (!raycaster.ray.intersectBox(cap, point)) continue;
        const d = point.distanceTo(raycaster.ray.origin);
        if (d >= limit) continue;
        limit = d;
        bot = b;
        headshot = true;
        impact.copy(point);
      }
    }
    if (bot) {
      bot.hp = melee || headshot ? 0 : bot.hp - 1;
      bot.flash = 1;
      bot.age = 0;
      this.sparks.burst(impact, bot.hp ? 10 : 28);
      // Show the impact and hide the marker in the same frame as the muzzle flash.
      this.update(0, { p: camera.position });
      return { hit: true, killed: !bot.hp, headshot };
    }
    if (blocked) {
      this.sparks.burst(impact, 6);
      this.sparks.update(0);
    }
    return { hit: false, killed: false, headshot: false };
  }
}
