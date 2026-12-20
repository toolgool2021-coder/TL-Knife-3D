import * as T from "./vendor/three.js";
import { group, mesh, mat } from "./models.js";

const url = (name) => new URL("./assets/" + name, import.meta.url);
const [data, bytes] = await Promise.all([
  fetch(url("glove.json")).then((r) => r.json()),
  fetch(url("glove.bin")).then((r) => r.arrayBuffer()),
]);
const rest = data.joints.map((v) => new T.Vector3(...v));
const geometry = new T.BufferGeometry();
let offset = 0;
function attribute(name, ArrayType, width, count = data.vertices) {
  const buffer = new ArrayType(bytes, offset, count * width);
  offset += buffer.byteLength;
  const attr = new T.BufferAttribute(buffer, width);
  if (name) geometry.setAttribute(name, attr);
  else geometry.setIndex(attr);
}
attribute("position", Float32Array, 3);
attribute("normal", Float32Array, 3);
attribute("uv", Float32Array, 2);
attribute("skinIndex", Uint8Array, 4);
attribute("skinWeight", Float32Array, 4);
attribute(null, Uint16Array, 1, data.triangles * 3);

function textile() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d");
  const pixels = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 256; x++) {
      const weave = (((x + y) >> 1) % 3 === 0 ? 18 : 0) + ((x ^ y) & 3) * 3;
      pixels.data.set(
        [172 + weave, 172 + weave, 172 + weave, 255],
        (y * 256 + x) * 4,
      );
    }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(c);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.set(3, 3);
  map.anisotropy = 4;
  return map;
}
const weave = textile(),
  glove = mat("#555a53", 0.88, 0.02);
glove.map = weave;
glove.bumpMap = weave;
glove.bumpScale = 0.0012;
const patch = new T.Color("#52627b"),
  palmColor = new T.Color("#212734"),
  colors = [];
for (let i = 0; i < data.vertices; i++) {
  const z = geometry.attributes.normal.getZ(i),
    y = geometry.attributes.position.getY(i);
  const blend =
    T.MathUtils.smoothstep(z, -0.2, 0.65) *
    T.MathUtils.smoothstep(y, -0.15, -0.08);
  colors.push(...palmColor.clone().lerp(patch, blend).toArray());
}
geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
glove.color.set("#ddddda");
glove.vertexColors = true;
// The stitched panels use bind-pose coordinates, so their edges deform with the glove.
glove.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 glovePoint; varying float backFacing;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n glovePoint=position;backFacing=normal.z;",
    );
  shader.fragmentShader =
    "varying vec3 glovePoint; varying float backFacing;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
 vec2 panelPoint=glovePoint.xy;
 float seam=panelPoint.y-(.045-.32*abs(panelPoint.x)+.009*cos(panelPoint.x*39.));
 float back=smoothstep(-.1,.6,backFacing);
 float reinforcement=smoothstep(-.002,.002,seam)*(1.-smoothstep(.18,.25,panelPoint.y));
 diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.49,.50),reinforcement*back);
 float stitches=(1.-smoothstep(.0009,.0025,abs(seam+.004)))*smoothstep(-.18,.22,cos(panelPoint.x*780.));
 diffuseColor.rgb+=vec3(.08,.24,.28)*stitches*back;
 float strap=1.-smoothstep(.019,.024,abs(panelPoint.y+.115+.09*panelPoint.x));
 diffuseColor.rgb*=1.-.53*strap;
 `,
    );
};

const canvas = mat("#374862", 0.96),
  cuff = mat("#151c28", 0.9);
canvas.map = weave;
canvas.bumpMap = weave;
canvas.bumpScale = 0.003;
// The cuff follows the wrist. The rest of the sleeve bends back towards
// the elbow, independently of the weapon's roll and the palm's orientation.
function sleeve(wrist, side) {
  const rings = [
    // distance, radii, material
    [0, 0.094, 0.072, 1],
    [0.02, 0.112, 0.091, 1],
    [0.032, 0.113, 0.092, 2],
    [0.078, 0.112, 0.095, 1],
    [0.091, 0.119, 0.098, 1],
    [0.106, 0.133, 0.112, 0],
    [0.14, 0.14, 0.117, 0],
    [0.17, 0.124, 0.105, 0],
    [0.21, 0.149, 0.13, 0],
    [0.27, 0.138, 0.125, 0],
    [0.45, 0.17, 0.146, 0],
    [0.86, 0.209, 0.181, 0],
  ];
  const n = 24,
    idx = [],
    uv = [],
    sections = [],
    geo = new T.BufferGeometry();
  for (const [i, [d, w, h, m]] of rings.entries()) {
    const points = [];
    for (let j = 0; j <= n; j++) {
      const a = (2 * Math.PI * j) / n,
        fold = i < 5 ? 1 : 1 + 0.045 * Math.cos(5 * a + i * 0.65);
      points.push(
        new T.Vector3(Math.cos(a) * w * fold, 0, Math.sin(a) * h * fold),
      );
      uv.push(j / n, d * 6);
      if (i && j) {
        const v = i * (n + 1) + j;
        idx.push(v - n - 2, v - n - 1, v, v - n - 2, v, v - 1);
      }
    }
    sections.push({ d, points });
    if (i) {
      const previous = geo.groups.at(-1);
      if (previous?.materialIndex === m) previous.count += n * 6;
      else geo.addGroup((i - 1) * n * 6, n * 6, m);
    }
  }
  const positions = new T.BufferAttribute(
    new Float32Array((uv.length / 2) * 3),
    3,
  );
  geo.setIndex(idx);
  geo.setAttribute("position", positions);
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const arm = mesh(wrist, geo, [canvas, cuff, mat("#3acbde", 0.43, 0.48)]);
  arm.frustumCulled = false;
  const axis = new T.Vector3(0, -1, 0),
    dir = new T.Vector3(),
    center = new T.Vector3(),
    v = new T.Vector3(),
    identity = new T.Quaternion(),
    q = new T.Quaternion(),
    bend = new T.Quaternion();
  return () => {
    const mount = wrist.parent;
    dir.set(
      -side * 0.77 - mount.position.x,
      -0.94 - mount.position.y,
      -0.38 - mount.position.z,
    );
    // The sleeve must leave the cuff along the palm axis. Let the elbow
    // travel during a flourish rather than folding the wrist into a corner.
    const reach = Math.max(1.02, dir.length() + 0.18);
    dir.normalize().applyQuaternion(q.copy(mount.quaternion).invert());
    dir.x *= side;
    const angle = axis.angleTo(dir);
    if (angle > 0.78)
      dir.applyQuaternion(
        q.setFromUnitVectors(dir, axis).slerp(identity, 0.78 / angle),
      );
    q.setFromUnitVectors(axis, dir);
    bend.copy(q);
    let index = 0;
    for (const { d, points } of sections) {
      const blend = T.MathUtils.smoothstep(d, 0, 0.26);
      q.identity().slerp(bend, blend);
      const along = d === 0.86 ? reach : d,
        straight = 0.113 * (1 - Math.exp(-d / 0.113));
      center
        .set(0.016, -0.096 - straight, 0.015)
        .addScaledVector(dir, along - straight);
      for (const point of points) {
        v.copy(point).applyQuaternion(q).add(center);
        positions.setXYZ(index++, v.x, v.y, v.z);
      }
    }
    positions.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
const chains = [
  [6, 7, 8, 9],
  [11, 12, 13, 14],
  [16, 17, 18, 19],
  [21, 22, 23, 24],
  [1, 2, 3, 4],
];
export function hand(scene, side) {
  const mount = group(scene),
    wrist = group(mount),
    palm = group(wrist),
    socket = group(wrist, 0, 0.123, -0.087);
  const bend = sleeve(wrist, side);
  const bones = rest.map(() => new T.Bone());
  for (let i = 0; i < bones.length; i++) {
    const parent = i === 0 ? -1 : [1, 5, 10, 15, 20].includes(i) ? 0 : i - 1;
    bones[i].position.copy(rest[i]);
    if (parent !== -1) {
      bones[i].position.sub(rest[parent]);
      bones[parent].add(bones[i]);
    }
  }
  const skin = new T.SkinnedMesh(geometry, glove);
  skin.add(bones[0]);
  skin.bind(new T.Skeleton(bones));
  skin.frustumCulled = false;
  palm.add(skin);
  wrist.scale.x = side;
  function fingerCurls(pistol) {
    return chains.map((chain, finger) => {
      let previous = new T.Quaternion();
      return chain.slice(0, -1).map((id, j) => {
        const natural = rest[chain[j + 1]].clone().sub(rest[id]).normalize();
        const targets =
          pistol && finger === 0
            ? [
                [-0.04, 0.99, -0.2],
                [0, -0.42, -0.92],
                [0, -0.9, 0.12],
              ]
            : pistol && finger === 4
              ? [
                  [0.28, 0.82, -0.63],
                  [-0.28, 0.89, -0.44],
                  [-0.66, 0.68, -0.11],
                ]
              : pistol
                ? [
                    [-0.04, 0.44, -0.9],
                    [-0.05, -0.9, -0.46],
                    [-0.03, -0.96, 0.11],
                  ]
                : finger === 4
                  ? [
                      [0.65, 0.6, -0.38],
                      [-0.32, 0.84, -0.38],
                      [-0.92, 0.24, -0.1],
                    ]
                  : [
                      [0.04, 0.49, -0.87],
                      [0.03, -0.94, -0.34],
                      [0, -0.8, 0.6],
                    ];
        const target = new T.Vector3(...targets[j]).normalize();
        const worldQ = new T.Quaternion().setFromUnitVectors(natural, target);
        const local = previous.clone().invert().multiply(worldQ);
        previous = worldQ;
        return { joint: bones[id], local };
      });
    });
  }
  const curls = fingerCurls(false),
    grip = fingerCurls(true);
  function pose(open, supporting = false, pistol = false, pinch = 0) {
    bend();
    const rotations = pistol ? grip : curls;
    for (const [i, chain] of rotations.entries())
      for (const { joint, local } of chain)
        joint.quaternion
          .identity()
          .slerp(
            local,
            1 -
              T.MathUtils.clamp(
                open * (pinch && [0, 4].includes(i) ? 1 - pinch * 0.84 : 1) +
                  (supporting ? [0.17, 0.06, -0.04, -0.13, 0.39][i] : 0),
                0,
                1,
              ) *
                0.82,
          );
  }
  pose(0);
  return { mount, wrist, palm, socket, pose, bend };
}
