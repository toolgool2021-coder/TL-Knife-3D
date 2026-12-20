import * as T from "./vendor/three.js";

// A short history of the moving tip in view space. Distance and age both
// attenuate the ribbon so a resting weapon leaves no luminous smudge.
export class Ribbon {
  constructor(scene) {
    // A single fading reflection that travels down the presented edge.
    const n = 64,
      data = new Uint8Array(n * n * 4);
    for (let i = 0; i < n * n; i++) {
      const x = Math.abs((((i % n) + 0.5) / n) * 2 - 1),
        y = Math.abs(((Math.floor(i / n) + 0.5) / n) * 2 - 1);
      const glow = Math.exp(-8 * Math.hypot(x, y));
      const spikes = Math.exp(-45 * Math.min(x, y)) * (1 - Math.max(x, y)) ** 2;
      data.set([255, 255, 255, 255 * Math.min(1, glow + spikes)], i * 4);
    }
    const map = new T.DataTexture(data, n, n);
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    this.star = new T.Sprite(
      new T.SpriteMaterial({
        map,
        depthWrite: false,
        depthTest: false,
        blending: T.AdditiveBlending,
        toneMapped: false,
      }),
    );
    this.star.visible = false;
    scene.add(this.star);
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
    this.tint("#47dfff");
    // A single draw call for tiny light streaks shed by the tip.
    this.flakes = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({
        transparent: true,
        opacity: 0.83,
        blending: T.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
      20,
    );
    this.flakes.frustumCulled = false;
    this.flakes.count = 0;
    this.point = new T.Object3D();
    scene.add(this.flakes);
  }
  glint(object, t, start, end, x, y) {
    if (t <= start || t >= end) return;
    const u = (t - start) / (end - start),
      a = Math.sin(Math.PI * u);
    this.star.visible = true;
    object.localToWorld(
      this.star.position.set(x * (0.34 + 0.64 * u), y * u, 0),
    );
    this.star.material.opacity = a;
    this.star.material.rotation = 0.58 * u;
    this.star.scale.set(0.36 * a, 0.23 * a, 1);
  }
  tint(color) {
    this.hue = new T.Color(color).lerp(new T.Color(0xffffff), 0.12);
    this.hue.multiplyScalar(1 / Math.max(this.hue.r, this.hue.g, this.hue.b));
    this.tail = this.hue.clone().offsetHSL(0.12, 0.1, -0.09);
    this.flakes?.material.color
      .copy(this.hue)
      .lerp(new T.Color(0xffffff), 0.38);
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
    this.flakes.count = 0;
    if (!this.mesh.visible) return;
    for (const [i, { age, tip, root }] of samples.entries()) {
      const a = (1 - age / 0.118) ** 2 * 0.64;
      this.points.setXYZ(2 * i, tip.x, tip.y, tip.z);
      this.points.setXYZ(2 * i + 1, root.x, root.y, root.z);
      const { hue, tail, point, flakes } = this;
      this.colors.setXYZ(2 * i, a * hue.r, a * hue.g, a * hue.b);
      this.colors.setXYZ(
        2 * i + 1,
        a * 0.45 * tail.r,
        a * 0.45 * tail.g,
        a * 0.45 * tail.b,
      );
      if (
        !i ||
        flakes.count >= 20 ||
        samples[i - 1].tip.distanceTo(tip) < 0.024
      )
        continue;
      const seed = 17 * tip.x + 37 * tip.y;
      for (const sign of [1, -1]) {
        point.position.copy(tip);
        point.position.x += sign * age * 1.52 * Math.cos(seed);
        point.position.y += sign * age * 1.26 * Math.sin(seed) - age * age * 3;
        point.rotation.z = seed;
        point.scale.set(0.032 * a, 0.008 * a, 0.008 * a);
        point.updateMatrix();
        flakes.setMatrixAt(flakes.count++, point.matrix);
      }
    }
    this.flakes.instanceMatrix.needsUpdate = true;
    this.geo.setDrawRange(0, (samples.length - 1) * 6);
    this.points.needsUpdate = this.colors.needsUpdate = true;
  }
}
