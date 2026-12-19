import * as T from "./vendor/three.js";
import { group, mat, mesh } from "./models.js";

// Solar Flare. The origin stays inside the palm as the view model spins.
export function deagle(parent) {
  const prop = group(parent),
    body = group(prop),
    slide = group(body),
    magazine = group(body),
    muzzle = group(body, 0, 0.255, -0.73);
  const ink = 0x111724,
    rubber = 0x212838,
    steel = 0x3a4759,
    silver = 0xb8ccda,
    gold = 0xffb035,
    copper = 0xb2541b,
    ocean = 0x075469,
    teal = 0x00b6b3,
    light = 0x70fff1;

  // Bake detail colours and batch by moving part and surface finish.
  const alloy = mat(0xffffff, 0.28, 0.72),
    matte = mat(0xffffff, 0.72, 0.12),
    glow = new T.MeshBasicMaterial({ toneMapped: false });
  const batches = new Map();
  function add(node, geo, color) {
    const finish = color === light ? glow : color === rubber || color === ink ? matte : alloy;
    if (!batches.has(node)) batches.set(node, new Map());
    const parts = batches.get(node);
    if (!parts.has(finish)) parts.set(finish, { positions: [], normals: [], colors: [] });
    const { positions, normals, colors } = parts.get(finish);
    const { position, normal } = (geo.index ? geo.toNonIndexed() : geo).attributes;
    const rgb = new T.Color(color);
    positions.push(...position.array);
    normals.push(...normal.array);
    for (let i = 0; i < position.count; i++) colors.push(rgb.r, rgb.g, rgb.b);
  }
  function profile(points, depth, bevel, hole) {
    const path = (p) => p.map(([x, y]) => new T.Vector2(x, y));
    const shape = new T.Shape(path(points));
    if (hole) shape.holes.push(new T.Path(path(hole)));
    return new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * bevel,
      bevelEnabled: !!bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 1,
    }).translate(0, 0, bevel - depth / 2);
  }
  // Side silhouettes use (z, y) pairs. Both faces are visible during a toss.
  function side(node, color, width, points, bevel = 0, hole) {
    add(node, profile(points, width, bevel, hole).rotateY(-Math.PI / 2), color);
  }
  function box(node, color, w, h, d, x, y, z, tilt = 0) {
    add(node, new T.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), color);
  }
  function stud(node, color, r, w, y, z) {
    add(
      node,
      new T.CylinderGeometry(r, r, w, 24).rotateZ(Math.PI / 2).translate(0, y, z),
      color,
    );
  }

  // Raked grip, textured panels and a separate magazine with an amber rim.
  box(magazine, steel, 0.09, 0.33, 0.117, 0, -0.046, 0.009, -0.19);
  box(magazine, gold, 0.125, 0.013, 0.181, 0, -0.205, 0.039, -0.06);
  side(
    magazine,
    ink,
    0.136,
    [
      [-0.049, -0.211],
      [0.128, -0.201],
      [0.134, -0.221],
      [-0.055, -0.231],
    ],
    0.004,
  );
  side(
    body,
    steel,
    0.107,
    [
      [-0.122, 0.143],
      [-0.105, 0.045],
      [-0.044, -0.199],
      [0.121, -0.19],
      [0.066, 0.066],
      [0.069, 0.105],
      [0.138, 0.134],
      [0.153, 0.165],
    ],
    0.009,
  );
  side(
    body,
    rubber,
    0.123,
    [
      [-0.087, 0.1],
      [-0.027, -0.18],
      [0.099, -0.174],
      [0.04, 0.1],
    ],
    0.006,
  );
  for (let i = 0; i < 10; i++) {
    const z = 0.025 - 0.005 * i,
      y = -0.133 + i * 0.021;
    side(body, i === 3 ? gold : ink, 0.126, [
      [z - 0.043, y],
      [z - 0.04, y + 0.009],
      [z, y + 0.021],
      [z + 0.045, y + 0.009],
      [z + 0.047, y],
      [z, y + 0.012],
    ]);
  }
  for (const [y, z] of [
    [-0.153, 0.039],
    [0.082, -0.025],
  ]) {
    stud(body, gold, 0.013, 0.129, y, z);
    stud(body, ink, 0.007, 0.131, y, z);
  }

  side(
    body,
    steel,
    0.046,
    [
      [-0.293, 0.145],
      [-0.276, 0.046],
      [-0.246, 0.019],
      [-0.088, 0.019],
      [-0.071, 0.145],
    ],
    0.004,
    [
      [-0.261, 0.137],
      [-0.249, 0.063],
      [-0.234, 0.043],
      [-0.107, 0.043],
      [-0.115, 0.137],
    ],
  );
  side(
    body,
    gold,
    0.027,
    [
      [-0.185, 0.134],
      [-0.165, 0.095],
      [-0.172, 0.071],
      [-0.193, 0.058],
      [-0.163, 0.064],
      [-0.141, 0.089],
      [-0.139, 0.134],
    ],
    0.002,
  );
  side(
    body,
    steel,
    0.124,
    [
      [-0.507, 0.17],
      [-0.453, 0.118],
      [-0.122, 0.118],
      [-0.075, 0.094],
      [0.042, 0.094],
      [0.13, 0.138],
      [0.145, 0.17],
    ],
    0.006,
  );
  box(body, ink, 0.128, 0.008, 0.625, 0, 0.175, -0.186);
  side(body, gold, 0.127, [
    [-0.464, 0.158],
    [-0.442, 0.141],
    [-0.228, 0.141],
    [-0.205, 0.158],
  ]);
  for (let i = 0; i < 5; i++)
    box(body, ink, 0.13, 0.029, 0.014, 0, 0.146, -0.29 - i * 0.029, -0.55);

  // Faceted shroud and slide. The top ridge catches the environment highlights.
  function shell(node, color, start, end) {
    const section = [
      [-0.053, 0.183],
      [-0.068, 0.202],
      [-0.068, 0.273],
      [-0.035, 0.314],
      [0.035, 0.314],
      [0.068, 0.273],
      [0.068, 0.202],
      [0.053, 0.183],
    ];
    add(node, profile(section, end - start, 0.003).translate(0, 0, (start + end) / 2), color);
  }
  shell(body, steel, -0.724, -0.691);
  shell(body, gold, -0.691, -0.678);
  shell(body, ocean, -0.678, -0.247);
  shell(slide, steel, -0.245, 0.114);
  box(body, ink, 0.089, 0.109, 0.203, 0, 0.233, -0.174);
  box(body, silver, 0.068, 0.012, 0.203, 0, 0.287, -0.174);
  for (const [color, r, z] of [
    [gold, 0.045, -0.725],
    [ink, 0.033, -0.728],
  ]) {
    const ring = new T.CylinderGeometry(r, r, 0.004, 32);
    add(body, ring.rotateX(Math.PI / 2).translate(0, 0.255, z), color);
  }
  box(body, rubber, 0.097, 0.033, 0.22, 0, 0.17, -0.601);
  box(body, steel, 0.089, 0.032, 0.35, 0, 0.174, -0.324);
  box(body, ink, 0.064, 0.009, 0.43, 0, 0.32, -0.463);
  box(slide, ink, 0.064, 0.008, 0.344, 0, 0.32, -0.065);
  for (let i = 0; i < 7; i++)
    box(body, steel, 0.068, 0.007, 0.024, 0, 0.325, -0.297 - i * 0.049);
  for (const sign of [-1, 1]) {
    box(body, gold, 0.006, 0.006, 0.428, sign * 0.055, 0.294, -0.462);
    box(slide, copper, 0.006, 0.006, 0.35, sign * 0.055, 0.294, -0.068);
  }

  // Metallic inlays for the eclipse emblem and rays.
  side(body, teal, 0.144, [
    [-0.677, 0.202],
    [-0.6, 0.272],
    [-0.249, 0.272],
    [-0.249, 0.202],
  ]);
  for (const edge of [0.207, 0.267]) {
    const mid = (edge + 0.237) / 2;
    side(body, ocean, 0.145, [
      [-0.664, mid],
      [-0.463, edge],
      [-0.463, 0.237],
    ]);
    side(body, gold, 0.146, [
      [-0.675, edge],
      [-0.43, mid],
      [-0.459, 0.237],
    ]);
    side(body, ocean, 0.145, [
      [-0.25, edge],
      [-0.4, edge],
      [-0.438, 0.237],
    ]);
    side(body, gold, 0.146, [
      [-0.25, edge],
      [-0.25, mid],
      [-0.423, 0.237],
    ]);
  }
  stud(body, ink, 0.038, 0.147, 0.237, -0.439);
  stud(body, gold, 0.033, 0.149, 0.237, -0.439);
  stud(body, copper, 0.024, 0.151, 0.237, -0.439);
  stud(body, light, 0.013, 0.153, 0.237, -0.439);

  side(slide, ocean, 0.144, [
    [-0.244, 0.202],
    [-0.244, 0.272],
    [-0.061, 0.272],
    [-0.104, 0.202],
  ]);
  // Keep the TL monogram legible on both sides.
  const letters = [
    [
      [-20, 9],
      [-20, 5],
      [-14, 5],
      [-14, -9],
      [-9, -9],
      [-9, 5],
      [-3, 5],
      [-3, 9],
    ],
    [
      [0, 9],
      [0, -9],
      [15, -9],
      [15, -5],
      [5, -5],
      [5, 9],
    ],
  ];
  for (const sign of [-1, 1]) {
    for (const letter of letters) {
      const points = letter.map(([x, y]) => [
        -0.158 - sign * (x + 0.22 * y) * 0.002,
        0.237 + y * 0.002,
      ]);
      const badge = profile(points, 0.002, 0).rotateY(-Math.PI / 2);
      add(slide, badge.translate(sign * 0.0725, 0, 0), silver);
    }
  }
  for (let i = 0; i < 8; i++) {
    const z = -0.087 + i * 0.021;
    side(slide, i === 0 || i === 7 ? gold : ink, 0.146, [
      [z, 0.203],
      [z + 0.037, 0.271],
      [z + 0.049, 0.271],
      [z + 0.012, 0.203],
    ]);
  }
  stud(body, ink, 0.021, 0.139, 0.14, -0.059);
  stud(body, copper, 0.015, 0.145, 0.14, -0.059);
  box(body, gold, 0.147, 0.015, 0.064, 0, 0.143, -0.039, -0.1);
  stud(slide, ink, 0.024, 0.156, 0.218, 0.054);
  stud(slide, gold, 0.016, 0.16, 0.218, 0.054);
  box(slide, rubber, 0.162, 0.018, 0.062, 0, 0.217, 0.035, -0.13);

  // Stepped rear silhouette, bright sight markers and a ribbed hammer.
  box(body, ink, 0.021, 0.028, 0.045, 0, 0.338, -0.648);
  box(body, light, 0.011, 0.016, 0.003, 0, 0.339, -0.625);
  box(slide, ink, 0.115, 0.014, 0.06, 0, 0.322, 0.061);
  box(slide, rubber, 0.073, 0.093, 0.012, 0, 0.246, 0.116);
  for (const sign of [-1, 1]) {
    box(slide, ink, 0.039, 0.029, 0.053, sign * 0.036, 0.34, 0.064);
    box(slide, gold, 0.024, 0.019, 0.003, sign * 0.036, 0.34, 0.091);
    box(slide, light, 0.016, 0.011, 0.003, sign * 0.036, 0.34, 0.093);
    box(slide, teal, 0.009, 0.063, 0.006, sign * 0.049, 0.238, 0.115);
  }
  side(
    slide,
    steel,
    0.032,
    [
      [0.102, 0.191],
      [0.124, 0.205],
      [0.171, 0.267],
      [0.158, 0.277],
      [0.119, 0.254],
      [0.102, 0.25],
    ],
    0.003,
  );
  for (let i = 0; i < 4; i++)
    box(slide, gold, 0.036, 0.006, 0.011, 0, 0.22 + i * 0.013, 0.139 + i * 0.01, -0.52);

  for (const [node, parts] of batches) {
    for (const [finish, { positions, normals, colors }] of parts) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      finish.vertexColors = true;
      mesh(node, geo, finish);
    }
  }
  return { prop, body, slide, magazine, muzzle };
}
