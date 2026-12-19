import * as T from "./vendor/three.js";

// A short history of the moving tip in view space. Distance and age both
// attenuate the ribbon so a resting weapon leaves no luminous smudge.
export class Ribbon {
  constructor(scene) {
    this.samples = [];
    this.geo = new T.BufferGeometry();
    this.points = new T.BufferAttribute(new Float32Array(24 * 6), 3);
    this.colors = new T.BufferAttribute(new Float32Array(24 * 6), 3);
    this.geo.setAttribute("position", this.points);
    this.geo.setAttribute("color", this.colors);
    const indices = [];
    for (let i = 2; i < 48; i += 2)
      indices.push(i - 2, i - 1, i, i - 1, i + 1, i);
    this.geo.setIndex(indices);
    this.mesh = new T.Mesh(
      this.geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.AdditiveBlending,
        opacity: 0.51,
        side: T.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  update(dt, object, x, y = 0) {
    const samples = this.samples;
    if (!object && dt === 0) samples.length = 0;
    for (const p of samples) p.age += dt;
    while (samples.length && samples.at(-1).age > 0.118) samples.pop();
    if (object && dt > 0) {
      const tip = object.localToWorld(new T.Vector3(x, y, 0));
      const root = object.localToWorld(new T.Vector3(x - 0.145, y, 0));
      samples.unshift({ age: 0, tip, root });
      if (samples.length > 24) samples.pop();
    }
    this.mesh.visible = samples.length > 1;
    if (!this.mesh.visible) return;
    for (const [i, { age, tip, root }] of samples.entries()) {
      const a = (1 - age / 0.118) ** 2 * 0.64;
      this.points.setXYZ(2 * i, tip.x, tip.y, tip.z);
      this.points.setXYZ(2 * i + 1, root.x, root.y, root.z);
      this.colors.setXYZ(2 * i, a * 0.15, a * 0.89, a);
      this.colors.setXYZ(2 * i + 1, a * 0.22, 0, a * 0.48);
    }
    this.geo.setDrawRange(0, (samples.length - 1) * 6);
    this.points.needsUpdate = this.colors.needsUpdate = true;
  }
}
