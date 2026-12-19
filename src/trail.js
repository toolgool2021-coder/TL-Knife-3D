import * as T from "./vendor/three.js";

// A short strip swept by the tip in view space. Distance and time cutoffs
// prevent long streaks across skipped frames and weapon changes.
const samples = 24,
  life = 0.095;
export class Trail {
  constructor(scene) {
    const geo = new T.BufferGeometry(),
      indices = [];
    this.points = new T.BufferAttribute(new Float32Array(6 * samples), 3);
    this.colors = new T.BufferAttribute(new Float32Array(8 * samples), 4);
    for (let i = 2; i < samples * 2; i += 2) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    geo.setIndex(indices);
    geo.setAttribute("position", this.points);
    geo.setAttribute("color", this.colors);
    this.mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        vertexColors: true,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.frames = Array.from({ length: samples }, () => ({
      tip: new T.Vector3(),
      inner: new T.Vector3(),
      time: 0,
    }));
    this.length = 0;
  }
  update(clock, pivot, tip, gun = false) {
    if (!pivot) {
      this.length = 0;
      this.mesh.visible = false;
      return;
    }
    const current = this.frames.pop();
    current.time = clock;
    current.tip.set(...tip);
    current.inner.copy(current.tip);
    if (gun) current.inner.z += 0.085;
    else current.inner.multiplyScalar(0.83);
    pivot.localToWorld(current.tip);
    pivot.localToWorld(current.inner);
    if (this.length && current.tip.distanceTo(this.frames[0].tip) > 0.52) this.length = 0;
    this.frames.unshift(current);
    this.length = Math.min(samples, this.length + 1);
    while (this.length > 1 && clock - this.frames[this.length - 1].time >= life) this.length--;
    this.mesh.visible = this.length > 1;
    for (let i = 0; i < this.length; i++) {
      const { time, tip, inner } = this.frames[i],
        j = i * 2;
      this.points.setXYZ(j, tip.x, tip.y, tip.z);
      this.points.setXYZ(j + 1, inner.x, inner.y, inner.z);
      const alpha = 0.49 * (1 - (clock - time) / life) ** 2;
      this.colors.setXYZW(j, 0.46, 1, 0.97, alpha);
      this.colors.setXYZW(j + 1, 0.05, 0.56, 0.66, 0);
    }
    this.points.needsUpdate = this.colors.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, 6 * (this.length - 1));
  }
}
