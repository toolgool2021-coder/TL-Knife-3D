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
  });
  b.rig.rotation.y = ally ? Math.PI : 0;
}

function perceive(b, g) {
  let best = null,
    score = Infinity;
  eye.copy(b.p).y = 1.59;
  const check = (actor, player) => {
    const d = distance(actor.p, b.p);
    if (d > 43) return;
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
    b.seen = best.p.clone();
    b.searchUntil = g.time + 3;
  }
  b.focus = best;
}

function plan(b, g) {
  const o = g.objective,
    bomb = g.mode === "bomb",
    attacks = o.isAttacker(b);
  const hunting = b.seen && b.searchUntil > g.time;
  const d = b.focus ? distance(b.p, b.focus.p) : Infinity;
  const slot = b.id % 4;
  b.priority = false;
  // Only one teammate at a time handles the objective.
  if (bomb) {
    if (o.stage === "drop" && attacks && o.runner === b) {
      b.mode = "retrieve";
      b.priority = true;
      return o.core.position;
    }
    if (o.stage === "carry" && o.carrier === b) {
      b.mode = "deliver";
      b.priority = true;
      return o.destination.position;
    }
    if (o.stage === "defend" && !attacks && o.runner === b) {
      b.mode = "disable";
      b.priority = true;
      return o.core.position;
    }
    if (o.stage === "defend" && !attacks && !b.focus) {
      b.mode = "retake";
      return o.site.position;
    }
  }
  if (b.focus) {
    const target = b.focus.p;
    const dist = Math.max(d, 0.01),
      dx = (b.p.x - target.x) / dist,
      dz = (b.p.z - target.z) / dist;
    const side = Math.sin(g.time * 1.71 + slot * 2.1) > 0 ? 1 : -1;
    const spacing = b.hp < 60 ? 12 : 6 + slot;
    if (b.hp < 60 && b.attack > 1.2) {
      const cover = g.cover.find(
        (c) =>
          distance(c, b.p) < 7 &&
          !g.clearPath(sight.copy(target).setY(1.25), eye.copy(c).setY(1.25)),
      );
      if (cover) {
        b.mode = "cover";
        return cover;
      }
    }
    b.mode = d > spacing + 2 ? "close" : d < spacing - 2 ? "retreat" : "strafe";
    // Approach directly from outside the engagement radius. Strafe only
    // after reaching it, so the group does not weave on the way in.
    if (b.mode === "close") return target;
    return new T.Vector3(
      target.x + dx * spacing + dz * side * 2.3,
      0,
      target.z + dz * spacing - dx * side * 2.3,
    );
  }
  if (hunting) {
    b.mode = "search";
    return b.seen;
  }
  if (bomb) {
    if (attacks && o.stage !== "defend") {
      b.mode = "escort";
      const follow =
        o.carrier === g.player ? g.player.p : o.destination.position;
      return new T.Vector3(
        follow.x + (slot % 2 ? 2.9 : -2.9),
        0,
        follow.z + 2.6 * Math.cos(b.id),
      );
    }
    const point = (o.site || o.sites[slot % 2]).position;
    b.mode = "guard";
    return new T.Vector3(
      point.x + Math.sin(slot * 2.1) * 3.5,
      0,
      point.z + Math.cos(slot * 2.1) * 3.5,
    );
  }
  b.mode = "pursue";
  return g.player.p;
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
    b.goal = goal.clone();
    b.path = g.nav.next(b.p, goal).clone();
    b.think = 0.14 + 0.019 * (b.id % 4);
  }
  if (b.focus && (b.focus === g.player ? g.hp <= 0 : !b.focus.root.visible))
    b.focus = null;
  const target = b.focus?.p || b.path;
  if (!target) return;
  const yaw = Math.atan2(target.x - b.p.x, target.z - b.p.z);
  const diff = yaw - b.rig.rotation.y;
  b.rig.rotation.y +=
    Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-dt * 10));
  b.attack = Math.max(0, b.attack - dt);
  const stationary = b.priority && distance(b.p, b.goal) < 1.08;
  const stride = b.velocity.copy(b.path).sub(b.p);
  stride.y = 0;
  const speed =
    g.mode === "bomb"
      ? b.priority
        ? 4.85
        : 3.98
      : Math.min(5, 2.07 + g.wave * 0.24);
  const walk =
    stationary ||
    stride.length() < 0.12 ||
    (b.focus && b.attack < 0.35 && !b.priority)
      ? 0
      : 1;
  stride.normalize().multiplyScalar(walk);
  // Yield to teammates at corners and keep the player's lane clear.
  for (const actor of [g.player, ...g.bots]) {
    if (actor === b || (actor.root && !actor.root.visible)) continue;
    const d = distance(b.p, actor.p);
    if (d < 1.78 && !stationary) {
      const push =
        ((1.78 - d) * (actor === g.player ? 2 : 1)) / Math.max(0.08, d);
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
      ? 1.26 + 0.52 * Math.random()
      : Math.max(1.37, 2.72 - g.wave * 0.12) + 0.43 * Math.random();
  g.emit("bolt");
}
