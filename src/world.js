import * as THREE from "./vendor/three.js";

function sky() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 512;
  const g = c.getContext("2d");
  const gradient = g.createLinearGradient(0, 70, 0, 256);
  gradient.addColorStop(0, "#2864a6");
  gradient.addColorStop(0.57, "#589fd3");
  gradient.addColorStop(0.84, "#9acede");
  gradient.addColorStop(1, "#ffe3bd");
  g.fillStyle = gradient;
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 1; i < 12; i++) {
    const y = 155 + 52 * Math.sin(4 * i);
    const haze = g.createLinearGradient(0, y - 16, 0, y + 3);
    haze.addColorStop(0, "#fffae9c0");
    haze.addColorStop(1, "#fff9de00");
    g.fillStyle = haze;
    g.beginPath();
    for (let j = -4; j <= 4; j++) {
      const x = 84 * i + 9 * j;
      g.moveTo(x, y);
      const radius = 9 - Math.abs(j) * 1.4 + 3 * Math.sin(i + j * 2);
      g.ellipse(x, y, 18, radius, 0, Math.PI, 2 * Math.PI);
    }
    g.fill();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

export function arena(scene) {
  scene.background = sky();
  const material = (color, roughness = 1, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const sand = material("#ab956f"),
    stone = material("#bca785"),
    stone2 = material("#d8c2a0"),
    plaster = material("#d4bea0"),
    roof = material("#a55b3b"),
    teal = material("#39736f"),
    wood = material("#69503c"),
    metal = material("#515b62", 0.4, 0.7),
    dark = material("#605d53");
  const solids = [],
    batches = new Map();
  function box(x, y, z, w, h, d, m, collision = true) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    o.updateMatrix();
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(o.matrix);
    if (collision) solids.push({ x, y, z, w, h, d });
    return o;
  }
  function wall(x, z, w, d, h = 10, m = plaster) {
    box(x, h / 2, z, w, h, d, m);
    box(x, h, z, w + 0.38, 0.28, d + 0.38, stone2, false);
    box(x, h - 0.35, z, w + 0.17, 0.18, d + 0.17, roof, false);
  }
  function building(x, z, w, d, h = 21) {
    box(x, h / 2, z, w, h, d, stone);
    box(x, h + 0.35, z, w + 0.8, 0.7, d + 0.8, roof, false);
    for (let side of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        box(
          x + i * (w / 3),
          h * 0.6,
          z + side * (d / 2 + 0.1),
          2.1,
          3.0,
          0.2,
          dark,
          false,
        );
        box(
          x + i * (w / 3),
          h * 0.6,
          z + side * (d / 2 + 0.25),
          1.5,
          2.5,
          0.3,
          wood,
          false,
        );
      }
  }
  function crate(x, z, s = 3) {
    box(x, s / 2, z, s, s, s, wood);
    for (let side of [-1, 1]) {
      box(
        x,
        s / 2,
        z + side * (s / 2 + 0.09),
        s * 0.85,
        0.16,
        0.13,
        stone2,
        false,
      );
      box(
        x + side * (s / 2 + 0.09),
        s / 2,
        z,
        0.13,
        0.16,
        s * 0.85,
        stone2,
        false,
      );
      box(x, s / 2 + side * s * 0.42, z, s * 0.9, 0.14, s * 0.9, metal, false);
    }
  }
  function arch(x, z, w = 11, h = 11, d = 4, axis = "x") {
    if (axis === "x") {
      box(x - w / 2 - 1, h / 2, z, 2, h, d, plaster);
      box(x + w / 2 + 1, h / 2, z, 2, h, d, plaster);
      box(x, h - 1, z, w + 4, 2, d, plaster);
    } else {
      box(x, h / 2, z - w / 2 - 1, d, h, 2, plaster);
      box(x, h / 2, z + w / 2 + 1, d, h, 2, plaster);
      box(x, h - 1, z, d, 2, w + 4, plaster);
    }
  }
  box(0, -0.825, 0, 220, 1.6, 220, sand, false);
  box(0, -0.35, 0, 175, 0.7, 175, stone, false);
  wall(0, -92, 186, 4, 20);
  wall(0, 92, 186, 4, 20);
  wall(-92, 0, 4, 186, 20);
  wall(92, 0, 4, 186, 20);
  [
    [-70, -66, 32, 30, 25],
    [-31, -71, 33, 21, 22],
    [60, -70, 46, 24, 22],
    [75, -12, 22, 34, 20],
    [-68, 40, 35, 40, 24],
    [59, 58, 44, 40, 24],
    [4, 74, 33, 18, 18],
    [-14, 31, 19, 29, 19],
  ].forEach((p) => building(...p));
  [
    [-39, -26, 4, 41, 11],
    [-46, 4, 20, 4, 10],
    [34, -28, 4, 38, 13],
    [47, 11, 29, 4, 13],
    [-20, -43, 19, 3, 11],
    [9, -48, 24, 3, 11],
    [-25, 48, 23, 3, 9],
    [23, 48, 28, 3, 9],
    [-51, 22, 3, 23, 13],
    [22, 17, 3, 29, 9],
    [67, 29, 3, 24, 12],
    [-2, -5, 3, 18, 9],
  ].forEach((p) => wall(...p));
  // The shaded facade and the parapet frame the starting lane.
  for (const z of [18.8, 23.4, 28, 32.6, 37.2, 41.8]) {
    box(-4.46, 4.6, z, 0.1, 2.6, 2.08, dark, false);
    for (const side of [-1, 1]) {
      box(-4.39, 4.6, z + side * 0.46, 0.12, 2.35, 0.86, teal, false);
      for (let i = 0; i < 8; i++)
        box(
          -4.31,
          3.65 + i * 0.27,
          z + side * 0.46,
          0.08,
          0.07,
          0.83,
          dark,
          false,
        );
      box(-4.37, 4.6 + side * 1.36, z, 0.34, 0.23, 2.45, stone2, false);
    }
    box(-4.28, 6.22, z, 0.68, 0.13, 2.62, roof, false);
  }
  for (let z = 3; z < 32; z += 5.6) {
    box(20.46, 4.5, z, 0.15, 9, 0.82, stone, false);
    box(20.46, 8.5, z, 0.35, 0.53, 1.14, stone2, false);
    box(20.46, 9.55, z, 0.28, 0.9, 0.92, stone2, false);
  }
  // Rooftop silhouettes on the far side of the courtyard.
  for (const [x, h] of [
    [44, 8],
    [58, 5],
  ]) {
    box(x, 22 + h / 2, -60, 6, h, 6, plaster, false);
    box(x, 22 + h, -60, 6.7, 0.6, 6.7, stone2, false);
    box(x, 21.5 + h, -60, 6.2, 0.36, 6.2, roof, false);
    for (const dx of [-1.6, 0, 1.6])
      box(x + dx, 19.5 + h, -56.95, 0.82, 2.4, 0.11, dark, false);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.75, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      teal,
    );
    dome.position.set(x, 22.3 + h, -60);
    scene.add(dome);
    box(x, 25.5 + h, -60, 0.17, 1.48, 0.17, metal, false);
  }
  arch(-2, -24, 12, 12, 4);
  arch(-23, 1, 10, 9, 3, "z");
  arch(37, 34, 10, 10, 4);
  arch(-47, 64, 12, 10, 4);
  box(-6, 4, 4, 5, 8, 1.4, wood);
  box(6, 4, 4, 5, 8, 1.4, wood);
  box(-6, 4, 4.8, 0.2, 7.5, 0.4, metal, false);
  box(6, 4, 4.8, 0.2, 7.5, 0.4, metal, false);
  [
    [-44, -43, 4],
    [-37, -40, 3],
    [-59, 14, 3],
    [-54, 18, 2.6],
    [45, -34, 4],
    [50, -27, 3],
    [60, 39, 4],
    [57, 44, 3],
    [-11, 66, 3],
    [21, 60, 3],
    [2, -63, 3],
    [13, -65, 2.8],
    [24, 10, 3],
    [-30, 28, 3],
  ].forEach((p) => crate(...p));
  for (let i = 0; i < 6; i++) {
    box(-65 + i * 2.6, 0.35 + i * 0.42, -10, 2.6, 0.7 + i * 0.84, 12, stone2);
    box(49 - i * 2.5, 0.35 + i * 0.42, -48, 2.5, 0.7 + i * 0.84, 10, stone2);
  }
  box(-66, 1.5, 9, 12, 3, 9, stone);
  box(46, 1.5, -49, 9, 3, 13, stone);
  for (const [x, z] of [
    [-66, 9],
    [55, 38],
  ]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(6.2, 6.65, 56),
      new THREE.MeshBasicMaterial({ color: 0xc5754b, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.04, z);
    scene.add(ring);
  }
  for (const [x, z] of [
    [-52, -48],
    [-52, 29],
    [28, -48],
    [39, 44],
    [0, 43],
  ]) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.18, 7, 8),
      metal,
    );
    post.position.set(x, 3.5, z);
    scene.add(post);
  }
  for (const m of [sand, stone, plaster, wood]) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d"),
      im = g.createImageData(128, 128);
    let seed = 7123;
    for (let i = 0; i < 128 * 128; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v =
        201 +
        (seed >>> 27) +
        (m === wood ? Math.sin((i % 128) * 0.65) * 14 : 0);
      const x = i % 128,
        y = Math.floor(i / 128);
      const grain =
        (Math.sin((x * Math.PI) / 32 + 1.3 * Math.sin((y * Math.PI) / 32)) +
          Math.cos(((x + y) * Math.PI) / 16)) *
        3;
      const course = Math.floor(y / 32),
        joint = Math.min(y % 32, (x + (course % 2) * 32) % 64);
      const seams =
        m === stone ? (joint < 1.2 ? -42 : joint < 2.5 ? -12 : 0) : 0;
      const fleck = (m === plaster || m === sand) && seed >>> 24 < 15 ? -24 : 0;
      const column = Math.floor((x + (course % 2) * 32) / 64);
      const variation = Math.cos(course * 37 + column * Math.PI);
      const tone =
        v + grain + seams + fleck + (m === stone ? 11 * variation : 0);
      im.data.set([tone, tone - 2, tone - 4, 255], 4 * i);
    }
    g.putImageData(im, 0, 0);
    m.map = new THREE.CanvasTexture(c);
    m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
    m.bumpMap = m.map;
    m.bumpScale = 0.045;
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "varying float facadeHeight;\n" +
        shader.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
 facadeHeight=20.;
 #ifdef USE_INSTANCING
 vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
 if(instanceMatrix[1].y>8. && abs(normal.y)<.5) facadeHeight=wp.y;
 vMapUv=(abs(normal.y)>.5?wp.xz:abs(normal.x)>.5?wp.zy:wp.xy)*.32;
 vBumpMapUv=vMapUv;
 #endif`,
        );
      // Worn ochre paint follows the existing plaster and masonry grain.
      shader.fragmentShader =
        "varying float facadeHeight;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
 float wear = sampledDiffuseColor.r - .84;
 float band = 1. - smoothstep(1.06, 1.08, facadeHeight + wear);
 float trim = 1. - smoothstep(.028, .042, abs(facadeHeight - 1.17 + wear*.4));
 diffuseColor.rgb *= mix(vec3(1.), vec3(.73,.52,.42), max(band, trim));
 diffuseColor.rgb *= .64 + .36*smoothstep(0., .55, facadeHeight);`,
        );
    };
  }
  for (const [x, z] of [
    [-2, -24],
    [37, 34],
    [-47, 64],
  ]) {
    for (let i = 0; i < 15; i++) {
      const a = ((i + 0.5) * Math.PI) / 15,
        o = box(
          x + 6 * Math.cos(a),
          5 + 5 * Math.sin(a),
          z,
          1.42,
          1.9,
          4.15,
          stone2,
          false,
        );
      o.rotation.z = a - Math.PI / 2;
      o.updateMatrix();
    }
  }
  // Stepped coping and recessed courses on the long sun-facing wall.
  for (const [y, w, h, m] of [
    [0.46, 3.4, 0.92, stone],
    [1.03, 3.48, 0.16, stone2],
    [8.38, 3.24, 0.2, stone],
    [8.86, 3.54, 0.39, roof],
  ])
    box(22, y, 17, w, h, 29.25, m, false);
  for (let i = 0; i < 8; i++) {
    box(22, 4.3, 3 + i * 4, 3.43, 8, 0.68, stone, false);
    box(22, 7.96, 3 + i * 4, 3.62, 0.32, 0.9, stone2, false);
  }
  // Ironwork, plank joints and masonry at the central gate.
  for (const x of [-6, 6]) {
    for (let i = 1; i < 8; i++)
      box(x - 2.5 + i * 0.625, 4, 4.72, 0.035, 7.93, 0.06, dark, false);
    for (const y of [1.15, 4.05, 6.86]) {
      box(x, y, 4.78, 4.92, 0.24, 0.12, metal, false);
      for (const dx of [-2, -1, 0, 1, 2])
        box(x + dx, y, 4.88, 0.13, 0.13, 0.07, roof, false);
    }
    for (const sign of [-1, 1]) {
      box(x + sign * 2.68, 8.18, 4, 0.96, 0.27, 1.97, roof, false);
      box(x + sign * 2.68, 8.42, 4, 0.78, 0.23, 1.75, stone2, false);
      for (let i = 0; i < 9; i++)
        box(
          x + sign * 2.68,
          i * 0.9 + 0.45,
          4,
          0.62,
          0.85,
          1.66,
          stone2,
          false,
        );
    }
  }
  function marker(letter, x, y, z) {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#2b3936";
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = "#c6b69c";
    g.lineWidth = 5;
    g.strokeRect(6, 6, 244, 116);
    g.font = "bold 88px sans-serif";
    g.fillStyle = "#eed8ae";
    g.fillText(letter, 23, 96);
    if (letter === "A") {
      g.translate(354, 0);
      g.scale(-1, 1);
    }
    g.beginPath();
    g.moveTo(139, 49);
    g.lineTo(182, 49);
    g.lineTo(182, 32);
    g.lineTo(218, 63);
    g.lineTo(182, 94);
    g.lineTo(182, 76);
    g.lineTo(139, 76);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.7),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 }),
    );
    sign.position.set(x, y, z);
    scene.add(sign);
  }
  marker("B", 6, 5.4, 4.93);
  marker("A", -6, 5.4, 4.93);
  box(-39, 12, -23, 0.22, 3, 0.22, wood, false);
  for (const z of [3, -23]) {
    const front = z === 3;
    const x = front ? 21 : 34;
    box(x, 11, z, 0.22, 6, 0.22, wood, false);
    box(x, 13.15, z, 0.3, 0.23, 2.6, wood, false);
    for (let i = 0; i < 3; i++) {
      const line = new THREE.CatmullRomCurve3([
        new THREE.Vector3(front ? -5 : -39, 13, front ? 17 : z),
        new THREE.Vector3(5, 10.2 + i * 0.27, z + 0.7),
        new THREE.Vector3(x, 13.2, z - 0.8 + i * 0.8),
      ]);
      scene.add(
        new THREE.Mesh(new THREE.TubeGeometry(line, 18, 0.039, 5, false), dark),
      );
    }
  }
  for (const [m, matrices] of batches) {
    const batch = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      m,
      matrices.length,
    );
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    batch.castShadow = batch.receiveShadow = true;
    scene.add(batch);
  }
  // Baked contact shading under architectural masses.
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, "#311d13b0");
  grad.addColorStop(1, "#311d1300");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const footprints = solids.filter((s) => s.w > 3 && s.d > 3),
    ao = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(c),
        transparent: true,
        depthWrite: false,
      }),
      footprints.length,
    );
  footprints.forEach((s, i) => {
    const o = new THREE.Object3D();
    o.position.set(s.x, 0.018, s.z);
    o.rotation.x = -Math.PI / 2;
    o.scale.set(s.w + 5, s.d + 5, 1);
    o.updateMatrix();
    ao.setMatrixAt(i, o.matrix);
  });
  scene.add(ao);
  return solids;
}
