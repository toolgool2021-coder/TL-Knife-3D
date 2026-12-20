import * as T from "./vendor/three.js";
const eye = new T.Vector3(),
  sight = new T.Vector3();
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export function startBot(b, p, ally, time) {
  b.p.copy(p);
  b.root.visible = true;
  b.setTeam(ally);
  Object.assign(b, {
    ally,
    fired: -1,
    hp: 100,
    reaction: 0,
    age: 0,
    stun: 0,
    focus: null,
    seen: null,
    searchUntil: 0,
    think: 0,
    attack: 1.75 + (b.id % 4) * 0.29,
    velocity: new T.Vector3(),
    path: null,
    goal: null,
    mode: "guard",
    birth: time,
    lane: b.id % 4,
    stuck: 0,
    reroute: 0,
    lastSpot: p.clone(),
    alertUntil: 0,
    anchor: null,
    flank: null,
    nextPeek: 0,
    reportUntil: 0,
    reportSite: null,
    searchPost: null,
    approach: new T.Vector3(),
    scan: null,
    coverUntil: 0,
    shelter: null,
  });
  b.rig.rotation.y = ally ? Math.PI : 0;
}

function perceive(b, g) {
  let best = null,
    score = Infinity;
  eye.copy(b.p).y = 1.59;
  const check = (actor, player) => {
    const d = distance(actor.p, b.p);
    if (d > 36) return;
    const forward =
      (Math.sin(b.rig.rotation.y) * (actor.p.x - b.p.x) +
        Math.cos(b.rig.rotation.y) * (actor.p.z - b.p.z)) /
      Math.max(d, 0.01);
    if (
      d > 7 &&
      forward < -0.12 &&
      actor !== b.focus &&
      b.reaction < 0.1 &&
      b.alertUntil < g.time
    )
      return;
    sight.copy(actor.p).y += player ? actor.height * 0.76 : 1.3;
    if (!g.canSee(eye, sight)) return;
    const rank =
      d +
      (player ? 0 : 1) -
      (actor === b.focus ? 4 : 0) -
      (actor === g.objective.carrier ? 3 : 0);
    if (rank < score) {
      best = actor;
      score = rank;
    }
  };
  if (!b.ally && g.hp > 0) check(g.player, true);
  if (g.mode === "bomb")
    for (const other of g.bots)
      if (other.root.visible && other.ally !== b.ally) check(other, false);
  if (best) {
    if (b.focus !== best) b.attack = Math.max(b.attack, 0.44);
    (b.seen ??= new T.Vector3()).copy(best.p);
    if (g.mode === "bomb" && best === g.objective.carrier) {
      // Only a confirmed sighting near a site can trigger a rotation.
      const [a, c] = g.objective.sites;
      const site =
        distance(a.position, b.seen) < distance(c.position, b.seen) ? a : c;
      if (distance(site.position, b.seen) < 16) {
        for (const mate of g.bots) {
          if (!mate.root.visible || mate.ally !== b.ally) continue;
          mate.reportSite = site;
          mate.reportUntil = g.time + 5.2;
        }
      }
    }
    b.searchUntil = g.time + 3;
    // Pass the last confirmed location, never a live track through walls.
    for (const mate of g.bots) {
      if (
        !mate.root.visible ||
        mate.ally !== b.ally ||
        mate.focus ||
        mate === b ||
        distance(mate.p, b.p) > 24
      )
        continue;
      (mate.seen ??= new T.Vector3()).copy(b.seen);
      mate.searchUntil = g.time + 2.6;
      mate.alertUntil = g.time + 1.2;
    }
  }
  b.focus = best;
}

// Pick a reachable position near an objective. Cover facing a known contact
// is useful for a retreat, while a guard needs sight of the objective.
function post(b, g, center, angle, radius) {
  const near = new T.Vector3(
    center.x + Math.sin(angle) * radius,
    0,
    center.z + Math.cos(angle) * radius,
  );
  const field = g.nav.field(center);
  let pick = near,
    best = Infinity;
  for (let i = 0; i < 10; i++) {
    const a = angle + Math.ceil(i / 2) * 0.52 * (i % 2 ? 1 : -1);
    const id = g.nav.closest(
      new T.Vector3(
        center.x + Math.sin(a) * radius,
        0,
        center.z + Math.cos(a) * radius,
      ),
    );
    if (field[id] < 0) continue;
    const q = g.nav.point(id);
    const cost =
      distance(near, q) +
      (!g.clearPath(eye.copy(q).setY(1.55), sight.copy(center).setY(1.35))
        ? 12
        : 0) +
      (distance(q, center) < 2.8 ? 8 : 0);
    if (cost < best) {
      best = cost;
      pick = q;
    }
  }
  return pick;
}

function duty(b, g) {
  const o = g.objective,
    atk = o.isAttacker(b),
    i = b.lane;
  const runner =
    ((o.stage === "drop" && atk) || (o.stage === "defend" && !atk)) &&
    o.runner === b;
  const carrier = o.carrier === b;
  if (runner || carrier) {
    b.priority = true;
    b.mode = carrier ? "deliver" : atk ? "retrieve" : "disable";
    const goal = carrier ? o.destination.position : o.core.position;
    if (
      carrier &&
      b.focus &&
      distance(b.p, goal) > 6 &&
      b.hp < 50 &&
      o.timer > 18 &&
      g.time > b.nextPeek
    ) {
      b.nextPeek = g.time + 7;
      b.coverUntil = g.time + 1.25;
    }
    if (carrier && b.coverUntil > g.time) {
      b.mode = "regroup";
      return b.p;
    }
    return goal;
  }
  const planted = o.stage === "defend",
    lost = o.stage === "drop";
  let point =
    planted || lost
      ? o.core.position
      : atk
        ? o.destination.position
        : o.sites[i % 2].position;
  let role = planted
    ? atk
      ? "hold"
      : "retake"
    : lost
      ? atk
        ? "recover"
        : "deny"
      : atk
        ? i === 1
          ? "escort"
          : "advance"
        : "guard";
  // Keep a sentry at the other site. Only the second member of its
  // pair is free to rotate to a reported attack.
  if (
    role === "guard" &&
    i >= 2 &&
    b.reportUntil > g.time &&
    point !== b.reportSite.position
  ) {
    point = b.reportSite.position;
    role = "reinforce";
  }
  b.mode = role;
  if (role === "escort" && o.carrier) {
    point = o.carrier.p;
    if (distance(b.p, point) < 6 && distance(b.p, point) > 3) {
      b.scan = o.destination.position;
      return b.p;
    }
  }
  const key =
    role + ":" + Math.round(point.x / 3) + ":" + Math.round(point.z / 3);
  if (!b.anchor || b.anchorKey !== key) {
    const angle =
      role === "reinforce"
        ? i === 2
          ? 0
          : Math.PI
        : atk
          ? [-1.22, 2.6, 1.1, 0][i]
          : [2.3, -2.3, -1.1, 1.1][i];
    b.anchor = post(
      b,
      g,
      point,
      angle,
      role === "escort" ? 4.5 : 5 + (i % 2) * 2.3,
    );
    b.anchorKey = key;
  }
  if (role !== "escort" && distance(b.p, b.anchor) < 1.45) {
    // Watch entrances instead of turning our back to incoming players.
    const [x, z] = atk ? g.map.defense : g.map.base;
    const look = b.approach.set(x + (i % 2 ? 5 : -5), 0, z);
    b.scan =
      b.seen && g.time < b.searchUntil
        ? b.seen
        : (role === "hold" || role === "deny") && i < 2
          ? point
          : look;
    return b.p;
  }
  return b.anchor;
}

function plan(b, g) {
  const bomb = g.mode === "bomb",
    slot = b.lane;
  b.priority = false;
  b.scan = null;
  const job = bomb ? duty(b, g) : null;
  if (b.priority) return job;
  const hunting = b.seen && b.searchUntil > g.time;
  if (b.shelter && b.coverUntil > g.time) {
    b.mode = "cover";
    return b.shelter;
  }
  if (b.focus) {
    const target = b.focus.p,
      dist = Math.max(distance(b.p, target), 0.01);
    const dx = (b.p.x - target.x) / dist,
      dz = (b.p.z - target.z) / dist;
    if (g.time > b.nextPeek && (b.hp < 65 || b.reaction > 0.15)) {
      b.nextPeek = g.time + 4;
      const safe = g.cover.filter(
        (c) =>
          distance(c, b.p) < 8 &&
          (!bomb || distance(c, job) < 10) &&
          !g.clearPath(sight.copy(target).setY(1.25), eye.copy(c).setY(1.25)),
      );
      if (safe.length) {
        b.shelter = safe.sort((a, c) => distance(a, b.p) - distance(c, b.p))[0];
        b.coverUntil = g.time + 1.7;
        b.mode = "cover";
        return b.shelter;
      }
    }
    // Holding an angle or backing up the carrier takes precedence over
    // pursuing a contact. Never abandon the zone just to chase the player.
    if (bomb && distance(b.p, job) > 4.2 && dist > 4) return job;
    const side = Math.sin(g.time * 0.93 + slot * 2.1) > 0 ? 1 : -1;
    const spacing = b.hp < 55 ? 14 : 8 + slot;
    const offset = bomb
      ? Math.max(-1.8, Math.min(2.2, spacing - dist))
      : spacing - dist;
    b.mode =
      dist < spacing - 2 ? "retreat" : dist > spacing + 2 ? "close" : "strafe";
    const flank =
      !bomb && dist > spacing + 2 ? (slot % 2 ? 6 : -6) : side * 2.4;
    return new T.Vector3(
      b.p.x + dx * offset + dz * flank,
      0,
      b.p.z + dz * offset - dx * flank,
    );
  }
  if (hunting && (!bomb || distance(job, b.seen) < 7)) {
    b.mode = "search";
    b.scan = b.seen;
    if (slot === 0 || bomb) return distance(b.p, b.seen) < 1.5 ? b.p : b.seen;
    if (!b.searchPost || distance(b.searchOrigin, b.seen) > 3.5) {
      b.searchOrigin = b.seen.clone();
      b.searchPost = post(b, g, b.seen, slot * 1.91, 4 + slot);
    }
    return b.searchPost;
  }
  if (bomb) return job;
  // Split a wave between side routes, then investigate the last approach.
  if (!b.flank || g.time > b.nextRoute || distance(b.p, b.flank) < 1.4) {
    b.flank = post(
      b,
      g,
      g.player.p,
      slot * 1.65 + g.wave * 0.4,
      b.age < 8 ? 11 : 4.5,
    );
    b.nextRoute = g.time + 5;
  }
  b.mode = "patrol";
  return b.flank;
}

export function think(b, g, dt) {
  b.age += dt;
  b.reaction = Math.max(0, b.reaction - dt * 5);
  b.stun = Math.max(0, b.stun - dt);
  b.think -= dt;
  const readyAt = g.mode === "bomb" ? 0.25 : g.wave === 1 ? 2 : 1.35;
  if (b.stun || b.age < readyAt) {
    b.attack = Math.max(0.63, b.attack);
    b.animate(g.time, 0);
    return;
  }
  if (b.think <= 0) {
    perceive(b, g);
    const goal = plan(b, g);
    (b.goal ??= new T.Vector3()).copy(goal);
    (b.path ??= new T.Vector3()).copy(g.nav.next(b.p, goal));
    if (distance(b.p, b.lastSpot) < 0.065 && distance(b.p, goal) > 1.3)
      b.stuck += 0.18;
    else b.stuck = 0;
    b.lastSpot.copy(b.p);
    if (b.stuck > 0.72) {
      b.stuck = 0;
      b.detour = post(b, g, b.p, b.id * 2.4 + g.time, 2.85);
      b.reroute = g.time + 0.74;
    }
    if (b.reroute > g.time) b.path.copy(g.nav.next(b.p, b.detour));
    b.think = 0.14 + 0.019 * (b.id % 4);
  }
  if (b.focus && (b.focus === g.player ? g.hp <= 0 : !b.focus.root.visible))
    b.focus = null;
  const target = b.focus?.p || b.scan || b.path;
  if (!target) return;
  const yaw =
    Math.atan2(target.x - b.p.x, target.z - b.p.z) +
    (b.scan && !b.focus
      ? Math.sin(g.time * 0.78 + b.id) * (b.scan === b.seen ? 0.28 : 0.94)
      : 0);
  const diff = yaw - b.rig.rotation.y;
  b.rig.rotation.y +=
    Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 10));
  b.attack = Math.max(0, b.attack - dt);
  const stationary = b.priority && distance(b.p, b.goal) < 1.08;
  const stride = b.velocity.copy(b.path).sub(b.p);
  stride.y = 0;
  const speed =
    g.mode === "bomb"
      ? b.mode === "disable"
        ? 3.8
        : b.priority
          ? 2.32
          : 2.75
      : Math.min(4.2, 2.18 + g.wave * 0.19);
  const walk =
    stationary ||
    stride.length() < 0.12 ||
    (b.focus && b.attack < 0.35 && !b.priority)
      ? 0
      : 1;
  stride.normalize().multiplyScalar(walk);
  // Yield to teammates at corners and keep the player's lane clear.
  for (const actor of [g.player, ...g.bots]) {
    if (
      actor === b ||
      (actor.root && !actor.root.visible) ||
      (actor === g.player && !g.hp)
    )
      continue;
    const d = distance(b.p, actor.p);
    const clearance =
      actor === g.player && b.priority
        ? 1.22
        : actor === g.player && b.ally
          ? 3.35
          : 1.94;
    if (d < clearance && !stationary) {
      const push =
        ((clearance - d) *
          (actor === g.player ? 1.65 : b.priority ? 0.24 : 1)) /
        Math.max(0.08, d);
      stride.x += (b.p.x - actor.p.x) * push;
      stride.z += (b.p.z - actor.p.z) * push;
    }
  }
  stride.clampLength(0, 1).multiplyScalar(speed * dt * (1 - b.reaction * 0.78));
  if (g.open(b.p.x + stride.x, b.p.z, b)) b.p.x += stride.x;
  if (g.open(b.p.x, b.p.z + stride.z, b)) b.p.z += stride.z;
  b.animate(g.time, walk);
  if (
    !b.focus ||
    b.attack > 0 ||
    stationary ||
    Math.abs(Math.sin(diff * 0.5)) > 0.24
  )
    return;
  eye.copy(b.p).y = 1.35;
  sight.copy(b.focus.p).y +=
    b.focus === g.player ? g.player.height * 0.69 : 1.21;
  if (!g.canSee(eye, sight)) return;
  const orb = g.bolts.find((o) => !o.root.visible);
  if (!orb) return;
  b.charge.getWorldPosition(orb.p);
  if (!g.clearPath(eye, orb.p)) orb.p.copy(eye);
  orb.setTeam(b.ally);
  b.fired = g.time;
  orb.root.visible = true;
  orb.age = 0;
  orb.root.lookAt(sight);
  orb.velocity
    .subVectors(sight, orb.p)
    .normalize()
    .multiplyScalar(g.mode === "bomb" ? 19 : Math.min(15, 10 + g.wave * 0.51));
  b.attack =
    g.mode === "bomb"
      ? 1.83 + 0.77 * Math.random()
      : Math.max(1.37, 2.72 - g.wave * 0.12) + 0.43 * Math.random();
  g.emit("bolt");
}
