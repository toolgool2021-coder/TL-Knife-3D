import * as T from "./vendor/three.js";

export function skyline(scene, solids) {
  const sky = new T.Mesh(
    new T.SphereGeometry(320, 32, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 direction;
      void main() {
        direction=position;
        gl_Position=projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
      }`,
      fragmentShader: `
      varying vec3 direction;
      void main(){
        vec3 dir=normalize(direction);
        float h=max(0.,dir.y);
        vec3 color=mix(vec3(.97,.75,.54),vec3(.09,.36,.57),smoothstep(.01,.68,h));
        color=mix(color,vec3(.025,.14,.38),smoothstep(.62,1.,h));
        float sun=distance(dir,normalize(vec3(.49,.56,-1.)));
        color+=vec3(1.,.74,.38)*(.034/(.024+sun*sun*2.7)+.19*exp(-sun*6.));
        color+=vec3(1.,.91,.72)*(1.-smoothstep(.068,.072,sun));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);

  // Low-poly palm crowns and trunks, batched into a single mesh.
  const vertices = [],
    colors = [];
  function tri(a, b, c, color) {
    vertices.push(...a, ...b, ...c);
    const tint = new T.Color(color);
    for (let n = 0; n < 3; n++) colors.push(...tint.toArray());
  }
  for (const [x, y, z, r] of [
    [14, 13, 1, 5],
    [17.4, 10, 1.3, 4],
    [24, 16, 16, 6],
    [-8, 14, -5, 5],
    [-12, 17, -8, 6],
    [17, 16, 56, 5],
    [-46, 18, -4, 6],
    [49, 19, -38, 6],
  ]) {
    solids.push({ x: x - 0.94, y: y / 2, z, w: 0.87, h: y, d: 0.87 });
    for (let j = 0; j < 8; j++) {
      const point = (a, h, w) => [
        x + Math.cos(a) * w - (1 - h / y) * 1.26,
        h,
        z + Math.sin(a) * w,
      ];
      const a = (j * Math.PI) / 4,
        b = a + Math.PI / 4;
      tri(point(a, 0, 0.5), point(a, y, 0.27), point(b, 0, 0.5), "#76503a");
      tri(point(b, 0, 0.5), point(a, y, 0.27), point(b, y, 0.27), "#805e43");
    }
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4 + x;
      const reach = r * (0.73 + Math.sin(i * 2) * 0.26);
      const point = (t, u) => [
        x + Math.cos(a) * t * reach - Math.sin(a) * u,
        y +
          Math.sin(t * Math.PI) * 1.88 -
          t * ((i % 4) - 1) -
          Math.abs(u) * 0.76,
        z + Math.sin(a) * t * reach + Math.cos(a) * u,
      ];
      for (let j = 0; j < 11; j++) {
        const t = j / 11,
          w = 0.11 + 0.48 * Math.sin(Math.PI * t);
        for (const s of [-1, 1]) {
          const outer = point(t + 0.168, s * w),
            mid = point(t + 0.09, 0.09 * s);
          tri(point(t, 0), mid, outer, i % 2 ? "#304d40" : "#435a3c");
          tri(mid, point(t + 0.09, 0), outer, i % 2 ? "#687037" : "#77804b");
        }
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  scene.add(
    new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}
