import * as T from "./vendor/three.js";

const axis = new T.Vector3(0, 1, 0),
  forward = new T.Vector3(),
  line = new T.Vector3(),
  contact = new T.Vector3(),
  anchor = new T.Vector3(),
  rotation = new T.Quaternion(),
  identity = new T.Quaternion();

// Keep the palm's contact point on its socket, allowing the wrist to follow
// the elbow instead of taking the weapon's entire roll.
export function alignHand(mount, side, limit = 0.56, weight = 1) {
  if (!weight) return;
  const q = mount.quaternion,
    p = mount.position;
  contact.set(0, 0.124, -0.083);
  anchor.copy(contact).applyQuaternion(q).add(p);
  forward.copy(axis).applyQuaternion(q);
  line
    .set(-side * 0.77, -0.94, -0.38)
    .sub(p)
    .normalize()
    .negate();
  const angle = forward.angleTo(line);
  if (angle <= limit) return;
  rotation.setFromUnitVectors(forward, line);
  rotation.slerp(identity, 1 - weight * (1 - limit / angle));
  q.premultiply(rotation);
  p.copy(anchor).sub(contact.applyQuaternion(q));
}

const s = T.MathUtils.smoothstep;
// Normalised beats for both animation and audio. A heavy box hangs at
// the bottom of its arc longer than a slim top magazine.
const beats = {
  deagle: [0.18, 0.49, 0.72, 0.826],
  ak: [0.151, 0.422, 0.674, 0.855],
  m4: [0.19, 0.463, 0.63, 0.79],
  pulse: [0.14, 0.475, 0.743, 0.86],
  vortex: [0.215, 0.51, 0.69, 0.812],
  nova: [0.121, 0.376, 0.588, 0.79],
  atlas: [0.18, 0.546, 0.746, 0.87],
  lynx: [0.165, 0.424, 0.63, 0.84],
  ion: [0.21, 0.447, 0.683, 0.811],
};
const cues = ["magOut", "toss", "magIn", "rack"];
export const reloadCues = Object.fromEntries(
  Object.entries(beats).map(([name, times]) => [
    name,
    times.map((at, i) => [at, cues[i]]),
  ]),
);
export function reloadPose(t, type = "deagle") {
  const [release, low, hit, lock] = beats[type];
  const peak = (a, b, c) => s(t, a, b) - s(t, b, c);
  const travel = peak(release, low, hit);
  return {
    lift: s(t, 0, release + 0.04) - s(t, lock, 1),
    reach: s(t, 0.014, release) - s(t, hit, lock + 0.086),
    travel,
    seat: peak(hit - 0.051, hit + 0.008, hit + 0.074),
    rack: peak(hit + 0.037, lock, lock + 0.074),
    twist: peak(release, low - 0.05, hit),
    change: s(t, low - 0.087, low + 0.076),
    dip: peak(lock, lock + 0.062, 1),
  };
}
