import { Vector3 } from "./vendor/three.js";
import { startBot } from "./ai.js";

// Evaluate the actual final placement, including the outer edges of the body.
// Smoke never counts as permanent cover. Prefer a delayed entry to a visible pop.
export function concealed(g, p, ally = false) {
  const player = g.player,
    dx = p.x - player.p.x,
    dz = p.z - player.p.z;
  const dist = Math.hypot(dx, dz);
  if (dist < (ally ? 7 : g.mode === "bomb" ? 32 : 26)) return false;
  const behind =
    dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw) > 0.16 * dist;
  if ((ally || !g.boxes.length) && behind) return true;
  const eye = player.p.clone().add(new Vector3(0, player.height, 0));
  const sample = new Vector3();
  for (const edge of [0, -0.78, 0.78]) {
    for (const y of [1.55, 2.13, 0.28]) {
      sample.set(p.x + (edge * dz) / dist, y, p.z - (edge * dx) / dist);
      if (g.clearPath(eye, sample)) return false;
    }
  }
  return true;
}

// Rank reachable cells by walking distance and lane. All spawn positions
// of a wave are reserved before the first model is made visible.
export function deploy(g, count, teams = false) {
  const { player, nav, objective: o, map } = g,
    field = nav.field(player.p);
  const candidates = [[], []],
    reservations = [];
  const farBase = o.attackSide ? map.defense : map.base;
  for (let id = 0; id < field.length; id++) {
    if (field[id] < 0) continue;
    const p = nav.point(id),
      d = p.distanceTo(player.p);
    if (teams && d >= 7 && d <= 18) candidates[1].push({ p, score: d });
    if (d < (teams ? 32 : 26)) continue;
    const score = teams
      ? Math.hypot(p.x - farBase[0], p.z - farBase[1])
      : Math.abs(d - 32) + 0.28 * field[id];
    candidates[0].push({ p, score });
  }
  for (const list of candidates) list.sort((a, b) => a.score - b.score);
  const reserve = (b, ally) => {
    const list = candidates[+ally];
    let best,
      rank = Infinity;
    const heading = b.id * 2.4 + g.wave * 1.12 + g.round * 0.58;
    for (const c of list) {
      if (c.score > rank) break;
      const p = c.p;
      if (
        c.hide === false ||
        reservations.some((r) => r.p.distanceTo(p) < (teams ? 3.9 : 6))
      )
        continue;
      const angle = Math.atan2(p.z - player.p.z, p.x - player.p.x);
      const cost = c.score + (teams ? 0 : 9 * (1 - Math.cos(angle - heading)));
      if (cost >= rank) continue;
      c.hide ??= g.open(p.x, p.z, b) && concealed(g, p, ally);
      if (c.hide) {
        best = c;
        rank = cost;
      }
    }
    if (best) reservations.push({ b, p: best.p, ally });
  };
  for (const b of g.bots.slice(0, count)) reserve(b, teams && b.id >= 4);
  if (teams && reservations.length !== count) return false;
  for (const { b, p, ally } of reservations) {
    startBot(b, p, ally, g.time);
    b.rig.rotation.y = teams
      ? o.isAttacker(b)
        ? Math.PI
        : 0
      : Math.atan2(player.p.x - p.x, player.p.z - p.z);
    if (!ally) g.alive++;
  }
  return g.alive > 0;
}
