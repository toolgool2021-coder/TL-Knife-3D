import * as T from "./vendor/three.js";
import { arena } from "./world.js";
import { skyline } from "./sky.js";

export const maps = {
  dust: {
    title: "Dust Arena",
    sites: [
      [-13, 9],
      [14, 16],
    ],
    defense: [6, -11],
    base: [0, 29],
    limit: 89,
    tint: "#ffbd4a",
  },
  quay: {
    title: "Port Neon",
    sites: [
      [-18, 0],
      [18, -3],
    ],
    defense: [0, -29],
    base: [0, 29],
    limit: 35,
    tint: "#ff846d",
  },
  frost: {
    title: "Polar Lab",
    sites: [
      [-17, -9],
      [17, 8],
    ],
    defense: [0, -29],
    base: [0, 29],
    limit: 35,
    tint: "#66e8ff",
  },
};

// The two outposts have separate floor plans. Every structure added to the
// collision list is shared by navigation, the player and projectiles.
export function outpost(parent, polar) {
  const solids = [],
    batches = new Map();
  const steel = polar ? "#455a76" : "#273150",
    trim = polar ? "#abbcd4" : "#364667",
    accent = polar ? "#40e6ff" : "#ffac46",
    white = "#dbeffc";
  function box(x, y, z, w, h, d, color, solid = false, lit = false, rz = 0) {
    const key = (lit ? "!" : "") + color;
    if (!batches.has(key)) batches.set(key, []);
    const obj = new T.Object3D();
    obj.position.set(x, y, z);
    obj.rotation.z = rz;
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    batches.get(key).push(obj.matrix);
    if (solid) solids.push({ x, y, z, w, h, d });
  }
  box(0, -0.24, 0, 76, 0.48, 76, polar ? "#879eb4" : "#454463");
  for (let i = -36; i <= 36; i += 4) {
    box(i, 0.005, 0, 0.019, 0.01, 72, steel);
    box(0, 0.005, i, 72, 0.01, 0.019, steel);
    for (const s of [-1, 1]) {
      box(s * 36, 1.7, i, 1, 3.4, 4, steel, true);
      box(i, 1.7, s * 36, 4, 3.4, 1, steel, true);
      box(i, 3.45, s * 36, 3.6, 0.08, 1, accent, false, true);
      box(s * 36, 3.45, i, 1, 0.08, 3.6, accent, false, true);
      box(s * 3.6, 0.018, i, 0.105, 0.015, 2.85, polar ? white : accent);
    }
  }
  function container(x, z, w, d, h, tint) {
    const corrugation =
      "#" + new T.Color(tint).multiplyScalar(0.68).getHexString();
    box(x, h / 2, z, w, h, d, corrugation, true);
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) {
        box(
          x + (s * w) / 2,
          h / 2,
          z + (t * d) / 2,
          0.17,
          h + 0.08,
          0.17,
          steel,
        );
        box(
          x + (s * w) / 2,
          h / 2 + t * (h / 2 - 0.09),
          z,
          0.13,
          0.18,
          d,
          steel,
        );
        box(
          x,
          h / 2 + t * (h / 2 - 0.09),
          z + (s * d) / 2,
          w,
          0.18,
          0.13,
          steel,
        );
      }
      for (let j = 0.34; j < w - 0.22; j += 0.46)
        box(
          x - w / 2 + j,
          h / 2,
          z + (s * d) / 2,
          0.215,
          h - 0.34,
          0.089,
          tint,
        );
      for (let j = 0.34; j < d - 0.22; j += 0.46)
        box(
          x + (s * w) / 2,
          h / 2,
          z - d / 2 + j,
          0.089,
          h - 0.34,
          0.205,
          tint,
        );
      for (const t of [-1, 1]) {
        box(
          x + s * (w / 2 + 0.06),
          h / 2,
          z + t * d * 0.27,
          0.07,
          h - 0.16,
          0.094,
          trim,
        );
        box(
          x + s * (w / 2 + 0.13),
          h * 0.4,
          z + t * d * 0.27,
          0.08,
          0.1,
          0.57,
          white,
        );
        box(
          x + s * (w / 2 + 0.09),
          h - 0.64,
          z + t * d * 0.39,
          0.06,
          0.11,
          0.36,
          accent,
          false,
          true,
        );
      }
      box(
        x - w * 0.31,
        h * 0.75,
        z + s * (d / 2 + 0.059),
        w * 0.22,
        0.45,
        0.05,
        white,
      );
      box(
        x - w * 0.31,
        h * 0.67,
        z + s * (d / 2 + 0.059),
        w * 0.22,
        0.078,
        0.06,
        accent,
        false,
        true,
      );
    }
  }
  function lab(x, z, w, d, h) {
    box(x, h / 2, z, w, h, d, trim, true);
    for (const s of [-1, 1]) {
      for (const f of [0.12, 0.72]) {
        box(x, h * f, z, w + 0.19, 0.29, d + 0.19, steel);
        box(x, h * f + 0.19, z, w + 0.21, 0.061, d + 0.21, accent, false, true);
      }
      box(x, h * 0.56, z + (s * d) / 2, w - 0.65, h * 0.22, 0.11, "#203853");
      box(x + (s * w) / 2, h * 0.56, z, 0.11, h * 0.22, d - 0.65, "#203853");
      for (let i = 0.45; i < w; i += 2.2)
        box(
          x - w / 2 + i,
          h * 0.56,
          z + (s * d) / 2,
          0.112,
          h * 0.24,
          0.15,
          steel,
        );
      box(x, h, z, w + 0.45, 0.25, d + 0.45, white);
      box(x + (s * w) / 2, h * 0.46, z, 0.21, h * 0.92, 0.43, steel);
    }
  }
  if (polar) {
    for (const layout of [
      [0, 0, 12, 9, 7],
      [-13, 18, 8, 15, 9],
      [13, -18, 8, 15, 9],
      [-26, -3, 6, 27, 6],
      [26, 3, 6, 27, 6],
      [-14, -4, 8, 2, 3],
      [14, 3, 8, 2, 3],
      [10, 18, 2, 8, 4],
      [-10, -18, 2, 8, 4],
      [-20, -20, 7, 4, 4],
      [20, 20, 7, 4, 4],
    ])
      lab(...layout);
    for (const s of [-1, 1]) {
      for (const z of [-15, 15]) {
        box(0, 7.2, z, 19, 1, 2.8, steel, true);
        for (const x of [-8.7, 8.7]) box(x, 3.5, z, 1, 7, 2.6, trim, true);
        box(0, 6.65, z, 17, 0.14, 2.15, accent, false, true);
      }
      container(s * 4.7, s * 9, 3, 3, 2.4, "#ed8b30");
      container(s * 13, s * 12, 3, 3, 2.4, "#e27232");
      for (let i = 0; i < 10; i++) {
        const mountain = new T.Mesh(
          new T.ConeGeometry(17 + (i % 4), 23 + 9 * Math.cos(i * 3), 7),
          new T.MeshStandardMaterial({ color: "#bcd4ef", flatShading: true }),
        );
        const a = i * 0.314 + (s < 0 ? Math.PI : 0);
        mountain.position.set(61 * Math.sin(a), 3, 61 * Math.cos(a));
        parent.add(mountain);
      }
    }
  } else {
    const colors = ["#ae473a", "#257b8b", "#53548b", "#c06c29"];
    const layouts = [
      [-10, 22, 4, 14, 7],
      [11, 20, 5, 11, 4],
      [-16, -19, 12, 4, 4],
      [13, -22, 12, 4, 7],
      [-6, -7, 4, 13, 4],
      [6, -9, 4, 13, 7],
      [0, 6, 12, 4, 4],
      [22, 11, 12, 4, 4],
      [-23, 9, 12, 4, 7],
      [-26, -8, 4, 14, 4],
      [26, -9, 4, 14, 4],
      [-12, 2, 4, 5, 2.6],
      [15, 3, 4, 4, 2.6],
      [0, -21, 5, 5, 2.7],
    ];
    layouts.forEach((l, i) => container(...l, colors[i % 4]));
    for (const s of [-1, 1]) {
      const x = 25 * s,
        z = -23;
      for (const a of [-1, 1]) {
        box(x + a * 5, 10, z, 1.22, 20, 1.4, "#cf6242", true);
        box(x + a * 3.5, 14, z, 0.71, 13, 1, "#dc713c", false, false, a * 0.33);
      }
      box(x, 20, z, 32, 1.25, 2.5, "#de7033");
      for (let i = -15; i <= 15; i += 2)
        box(
          x + i,
          21.4,
          z,
          0.19,
          2,
          1,
          "#e27e44",
          false,
          false,
          i % 4 === 1 ? 0.56 : -0.56,
        );
      box(x, 22.25, z, 32, 0.24, 2, "#e8843d");
      for (let i = -15; i <= 15; i += 5)
        box(x + i, 22.66, z, 0.22, 0.48, 0.22, "#ff7759", false, true);
      box(x - s * 8, 18.25, z, 3.4, 2.2, 2.4, steel);
      box(x - s * 8, 18.5, z + 1.23, 2.7, 0.82, 0.08, accent, false, true);
      for (const a of [-1, 1])
        box(x - s * 13 + a, 15, z, 0.052, 9, 0.08, steel);
      box(x - s * 13, 10, z, 4.5, 2.3, 2, colors[1]);
      for (let i = 0; i < 12; i++) {
        const h = 6 + Math.abs(13 * Math.sin(i * 17.7));
        box(s * i * 5, h / 2, -50, 4.85, h, 6, steel);
        for (let j = 0; j < h - 1; j += 2)
          box(
            s * i * 5,
            j,
            -46.9,
            3,
            0.29,
            0.08,
            j % 3 ? accent : "#e875ba",
            false,
            true,
          );
      }
    }
  }
  // Direction stripes at both spawn exits.
  for (const sign of [-1, 1]) {
    for (const x of [-1, 1])
      for (let i = 0; i < 6; i++) {
        box(
          x * (1.45 + i * 0.24),
          0.018,
          sign * (23 + i * 0.32),
          0.36,
          0.018,
          0.22,
          accent,
          false,
          true,
        );
        box(
          x * (1.45 + i * 0.24),
          0.018,
          sign * (26 + i * 0.32),
          0.36,
          0.018,
          0.22,
          white,
        );
      }
  }
  for (const [key, matrices] of batches) {
    const paint = key.startsWith("!")
      ? new T.MeshBasicMaterial({ color: key.slice(1), toneMapped: false })
      : new T.MeshStandardMaterial({
          color: key,
          roughness: 0.66,
          metalness: 0.21,
        });
    const instances = new T.InstancedMesh(
      new T.BoxGeometry(),
      paint,
      matrices.length,
    );
    matrices.forEach((m, i) => instances.setMatrixAt(i, m));
    instances.castShadow = instances.receiveShadow = true;
    parent.add(instances);
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(160, 28, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { polar: { value: polar } },
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
      fragmentShader: `varying vec3 v;uniform bool polar;void main(){
      vec3 d=normalize(v);
      vec3 col=mix(polar?vec3(.69,.92,1.):vec3(1.,.37,.17),polar?vec3(.065,.21,.54):vec3(.044,.028,.185),smoothstep(-.08,.6,d.y));
      float s=distance(d,normalize(vec3(.25,.29,-1.)));
      col+=vec3(1.,.71,.41)*(.012/(s*s+.026)+.89*(1.-smoothstep(.10,.104,s)));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -2;
  parent.add(dome);
  return solids;
}

export function buildMap(key) {
  const root = new T.Group();
  let solids;
  if (key === "dust") {
    solids = arena(root);
    skyline(root, solids);
  } else solids = outpost(root, key === "frost");
  return { root, solids };
}
