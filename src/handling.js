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
export function reloadPose(t) {
  const peak = (a, b, c) => s(t, a, b) - s(t, b, c);
  const lift = s(t, 0, 0.21) - s(t, 0.82, 1);
  const reach = s(t, 0.02, 0.19) - s(t, 0.72, 0.93);
  const out = s(t, 0.18, 0.49),
    incoming = s(t, 0.49, 0.715);
  const seat = peak(0.68, 0.73, 0.81),
    rack = peak(0.76, 0.824, 0.885);
  return {
    lift,
    reach,
    travel: out - incoming,
    seat,
    rack,
    twist: peak(0.2, 0.43, 0.69),
    dip: peak(0.84, 0.9, 1),
  };
}
