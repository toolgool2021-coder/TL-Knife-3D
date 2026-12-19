// Kick begins after the shot and never changes that shot.
// Side drift has a repeatable shape and settles independently of frame rate.
export class Recoil {
  constructor() {
    this.clear();
  }
  clear() {
    this.pitch = this.yaw = this.index = 0;
    this.since = Infinity;
  }
  update(dt) {
    this.since += dt;
    this.pitch *= Math.exp(-dt * 5.8);
    this.yaw *= Math.exp(-dt * 7.2);
  }
  impulse(weapon, player, aim, strength) {
    if (strength <= 0) {
      this.clear();
      return;
    }
    if (this.since > Math.max(0.32, weapon.interval * 1.8)) this.index = 0;
    this.since = 0;
    const movement = !player.ground
      ? 1.62
      : player.crouching
        ? 0.72
        : 1 + Math.min(0.35, (player.speed || 0) * 0.04);
    const response =
      ((0.005 + Math.min(100, weapon.damage) * 0.000107) *
        movement *
        (aim ? 0.69 : 1) *
        strength) /
      100;
    const t = this.index++;
    this.pitch = Math.min(
      0.045,
      this.pitch + response * (1 + Math.min(t, 6) * 0.062),
    );
    this.yaw = Math.max(
      -0.013,
      Math.min(
        0.013,
        this.yaw + response * 0.48 * Math.sin(t * 0.86) * Math.min(1, t * 0.25),
      ),
    );
  }
}

// The optional cone is independent of the view kick. Use angular units so
// changing aspect ratio or resolution cannot change the shot distribution.
export function cone(player, weapon, aimed, amount) {
  if (!amount) return 0;
  const pace = Math.min(1, (player.speed || 0) / 10.5);
  const moving = player.ground
    ? player.crouching
      ? 0.12 + 0.24 * pace
      : 0.3 + 0.7 * pace
    : 1.55;
  return (
    (0.009 *
      moving *
      (aimed ? 0.55 : 1) *
      (weapon.type === "atlas" ? 1.13 : 1) *
      amount) /
    100
  );
}
export function applySpread(
  direction,
  quaternion,
  radius,
  random = Math.random,
) {
  if (!radius) return direction;
  const angle = random() * 2 * Math.PI,
    r = Math.sqrt(random()) * radius;
  return direction
    .set(Math.cos(angle) * r, Math.sin(angle) * r, -1)
    .normalize()
    .applyQuaternion(quaternion);
}
