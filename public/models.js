// Hình khối: nhân vật, đồ đeo, xúc xắc, nhà ba miền, sa bàn. Ghép từ khối đơn giản, tô màu theo đỉnh, viền mực.
import * as THREE from 'three';
import { mergeGeometries } from './BufferGeometryUtils.js';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';
import { TEAM, INK, GOLD, paintDie } from './paint.js';
import { itemOf } from './shop.js';
import { still } from './ui.js';

const PI = Math.PI;
export { still };
const steps = new THREE.DataTexture(new Uint8Array([120, 196, 255]), 3, 1, THREE.RedFormat);
steps.needsUpdate = true;
export const toon = props => new THREE.MeshToonMaterial({ gradientMap: steps, ...props });
const painted = toon({ vertexColors: true });
export const inkM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

export const SPH = new THREE.SphereGeometry(1, 22, 16), BEAD = new THREE.SphereGeometry(1, 10, 8);
const flat = geo => { const g = geo.toNonIndexed(); g.computeVertexNormals(); return g; };
const soft = geo => { geo.userData.soft = true; return geo; }; // khối không nằm giữa gốc toạ độ, viền đi theo pháp tuyến
export const CYL = new THREE.CylinderGeometry(1, 1, 1, 18), OCT = flat(new THREE.CylinderGeometry(1, 1, 1, 8));
export const CONE = new THREE.ConeGeometry(1, 1, 24), HIP = flat(new THREE.ConeGeometry(0.7071, 1, 4).rotateY(PI / 4)), BOX = new THREE.BoxGeometry();
export const ROCK = new THREE.IcosahedronGeometry(1, 0);
export const GABLE = flat(new THREE.CylinderGeometry(1, 1, 1, 3).rotateX(PI / 2).rotateZ(PI).scale(0.5774, 0.6667, 1).translate(0, -0.1667, 0)); // mái dốc, đỉnh hướng lên
export const HOOP = (r, t, arc) => soft(new THREE.TorusGeometry(r, t, 8, 28, arc));
const RING = (r, t) => soft(new THREE.TorusGeometry(r, t, 8, 28).rotateX(PI / 2));
export const TUBE = (r, ...pts) => soft(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 12, r, 8));

// Mỗi khối: [hình, màu, vị trí, kích thước, góc xoay, độ dày viền]. Gộp hết thành một lưới màu và một lưới viền.
export function bake(parts) {
  const fill = [], edge = [], cuts = [0, 0], color = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3();
  for (const [geo, c, p, s = [1, 1, 1], r = [0, 0, 0], line = 0.035] of parts) {
    q.setFromEuler(new THREE.Euler(...r));
    const plain = geo.index ? geo.toNonIndexed() : geo.clone();
    const n = plain.attributes.position.count, rgb = new Float32Array(n * 3);
    color.set(c);
    for (let i = 0; i < n; i++) color.toArray(rgb, i * 3);
    fill.push(plain.clone().applyMatrix4(m.compose(v.set(...p), q, new THREE.Vector3(...s))).setAttribute('color', new THREE.BufferAttribute(rgb, 3)));
    cuts.push(cuts.at(-2) + n, cuts.at(-1) + (line ? n : 0)); // số đỉnh tới hết khối này, để công trình hiện dần từng khối lúc xây
    if (!line) continue;
    if (geo.userData.soft) {
      const e = plain.applyMatrix4(m), { position, normal } = e.attributes;
      for (let i = 0; i < n; i++) position.setXYZ(i, position.getX(i) + normal.getX(i) * line, position.getY(i) + normal.getY(i) * line, position.getZ(i) + normal.getZ(i) * line);
      edge.push(e);
      continue;
    }
    // viền dày đều: cộng thêm theo từng trục thay vì nhân, để khối mỏng không phình to
    geo.computeBoundingBox();
    const half = geo.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(0.5);
    const grown = s.map((x, i) => x + line / half.getComponent(i));
    edge.push(plain.applyMatrix4(m.compose(v.set(...p), q, new THREE.Vector3(...grown))));
  }
  const g = new THREE.Group(), body = new THREE.Mesh(mergeGeometries(fill), painted);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  if (edge.length) g.add(new THREE.Mesh(mergeGeometries(edge), inkM));
  g.userData.cuts = cuts;
  return g;
}

/* Nhân vật: mỗi con có thân, đầu, đồ đội đầu riêng (own) và lưng sâu bao nhiêu (depth) để đồ đeo nằm sát */
export const both = f => [-1, 1].flatMap(f);
const eyes = (y = 0.05, z = 0.37, x = 0.17) => both(k => [
  [SPH, INK, [k * x, y, z], [0.068, 0.098, 0.05], undefined, 0],
  [BEAD, '#fff', [k * x + 0.022, y + 0.038, z + 0.045], [0.026, 0.032, 0.012], undefined, 0],
]);
const cheeks = (y = -0.09, z = 0.33, x = 0.3) => both(k => [[BEAD, '#ff8f8a', [k * x, y, z], [0.075, 0.045, 0.03], [0, k * 0.6, 0], 0]]);
const feet = c => both(k => [[SPH, c, [k * 0.17, 0.09, 0.05], [0.15, 0.1, 0.19]]]);
export const around = (n, f) => Array.from({ length: n }, (_, i) => f(Math.sin(i / n * 2 * PI), Math.cos(i / n * 2 * PI), i, i / n * 2 * PI));
export const TAPER = new THREE.CylinderGeometry(1, 0.7, 1, 18);
const petals = (n, r, y, s, tilt, c) => around(n, (x, z, i, a) => [SPH, c, [x * r, y, z * r], [s * 0.55, s, s * 0.3], [tilt * z, 0, tilt * -x], 0.022]);
const belly = (c, line) => [[SPH, c, [0, 0.36, 0.12], [0.23, 0.27, 0.23], undefined, 0], ...[0.25, 0.33, 0.41].map(y => { // vạch ôm theo bụng
  const w = 0.236 * Math.sqrt(1 - ((y - 0.36) / 0.27) ** 2);
  return [SPH, line, [0, y, 0.12], [w, 0.01, w], undefined, 0];
})];
const spine = (c, w, l) => [0.95, 1.35, 1.75, 2.15].map(a => [CONE, c, [0, Math.cos(a) * 0.44, Math.sin(a) * -0.44], [w, l, w * 0.7], [-a, 0, 0]]); // gai sau gáy
const plaid = i => (i % 2 ? '#2d2733' : '#fff');

const SHAPES = {
  trau: {
    skin: '#8d7384', depth: 0.3,
    body: c => [[SPH, '#8d7384', [0, 0.4, 0], [0.35, 0.36, 0.3]], [SPH, c, [0, 0.46, 0], [0.375, 0.29, 0.325]], ...[0.56, 0.42].map(y => [BEAD, GOLD, [0, y, 0.32], [0.04, 0.04, 0.03], undefined, 0]), ...feet('#4d3a48')],
    head: [
      [SPH, '#8d7384', [0, 0, 0], [0.47, 0.42, 0.42]], [SPH, '#f0cdb6', [0, -0.17, 0.27], [0.34, 0.22, 0.24]],
      ...both(k => [
        [BEAD, INK, [k * 0.12, -0.12, 0.49], [0.034, 0.045, 0.02], undefined, 0],
        [SPH, '#8d7384', [k * 0.52, 0.02, -0.04], [0.2, 0.1, 0.08], [0, 0, k * -0.3]],
        [TUBE(0.075, [k * 0.3, 0.2, -0.02], [k * 0.6, 0.24, -0.04], [k * 0.76, 0.46, -0.05], [k * 0.66, 0.72, -0.02]), '#ffedc8', [0, 0, 0]],
        [BEAD, '#ffedc8', [k * 0.66, 0.72, -0.02], [0.075, 0.09, 0.075]],
      ]),
      [HOOP(0.085, 0.024), GOLD, [0, -0.29, 0.5], [1, 1, 1], undefined, 0.014], ...cheeks(-0.05, 0.31, 0.35),
    ],
    own: [[CONE, '#f8dfa2', [0, 0.52, -0.04], [0.54, 0.36, 0.54]], [RING(0.36, 0.013), '#c98f45', [0, 0.47, -0.04], undefined, undefined, 0], [RING(0.18, 0.013), '#c98f45', [0, 0.585, -0.04], undefined, undefined, 0]],
    eyes: eyes(0.08, 0.37, 0.19),
  },
  voi: {
    skin: '#94b6e4', depth: 0.34,
    body: c => [[SPH, '#94b6e4', [0, 0.4, 0], [0.37, 0.37, 0.32]], [SPH, c, [0, 0.45, 0], [0.39, 0.29, 0.34]], [RING(0.36, 0.035), '#fff0c0', [0, 0.34, 0], undefined, undefined, 0.015],
      ...feet('#7f9fcf'), ...both(k => [[BEAD, '#fff', [k * 0.17, 0.07, 0.23], [0.09, 0.045, 0.03], undefined, 0]])],
    head: [
      [SPH, '#94b6e4', [0, 0, 0], [0.47, 0.43, 0.41]],
      ...both(k => [
        [SPH, '#94b6e4', [k * 0.62, 0.02, -0.08], [0.32, 0.38, 0.07], [0, k * -0.35, k * -0.1]],
        [SPH, '#ffc4c4', [k * 0.62, 0, -0.03], [0.21, 0.27, 0.06], [0, k * -0.35, k * -0.1], 0],
        [CONE, '#fff6dd', [k * 0.18, -0.29, 0.37], [0.045, 0.18, 0.045], [2.5, 0, k * 0.2]],
      ]),
      [TUBE(0.115, [0, -0.06, 0.36], [0, -0.2, 0.52], [0, -0.35, 0.6], [0, -0.38, 0.75], [0, -0.26, 0.84]), '#94b6e4', [0, 0, 0]],
      [SPH, '#ffc4c4', [0, -0.25, 0.85], [0.1, 0.085, 0.07]], ...cheeks(-0.08, 0.34, 0.29),
    ],
    own: [[RING(0.4, 0.065), '#d8322c', [0, 0.22, 0], [1, 1.2, 0.96]], ...around(14, (x, z, i) => [BEAD, i % 2 ? '#ffd23f' : '#fff', [x * 0.455, 0.22, z * 0.44], [0.036, 0.045, 0.036], undefined, 0])],
    eyes: eyes(0.03, 0.38, 0.19),
  },
  vit: {
    skin: '#ffd54a', depth: 0.36,
    body: c => [[SPH, '#ffd54a', [0, 0.41, 0], [0.38, 0.36, 0.35]], [SPH, c, [0, 0.41, -0.02], [0.4, 0.26, 0.355]], [SPH, '#fff6d8', [0, 0.38, 0.13], [0.25, 0.28, 0.25], undefined, 0], [CONE, '#ffd54a', [0, 0.36, -0.4], [0.13, 0.26, 0.1], [-0.9, 0, 0]],
      ...around(18, (x, z, i, a) => [BOX, plaid(i), [x * 0.31, 0.7, z * 0.31], [0.12, 0.14, 0.09], [0, a, 0], 0.02]),
      ...[0, 1, 2].flatMap(i => [0, 1].map(j => [BOX, plaid(i + j), [0.1 + j * 0.1, 0.6 - i * 0.1, 0.38], [0.1, 0.1, 0.05], undefined, 0.018])),
      ...both(k => [[SPH, '#ff8a1f', [k * 0.17, 0.05, 0.1], [0.15, 0.055, 0.21]]])],
    head: [
      [SPH, '#ffd54a', [0, 0, 0], [0.45, 0.43, 0.42]],
      [SPH, '#ff8a1f', [0, -0.08, 0.44], [0.235, 0.07, 0.2]], [SPH, '#e06a10', [0, -0.15, 0.39], [0.17, 0.055, 0.15]], ...cheeks(-0.05, 0.32, 0.31),
    ],
    own: [-0.5, 0, 0.5].map(k => [SPH, '#ffd54a', [k * 0.16, 0.48 - Math.abs(k) * 0.1, -0.02], [0.055, 0.16, 0.055], [-0.3, 0, -k]]),
    eyes: eyes(0.09, 0.37, 0.18),
  },
  rua: {
    skin: '#a9da72', depth: 0.46,
    body: c => [[SPH, '#a9da72', [0, 0.4, 0], [0.33, 0.34, 0.27]], [SPH, '#fff0c4', [0, 0.4, 0.09], [0.27, 0.31, 0.22], undefined, 0], [SPH, c, [0, 0.5, -0.17], [0.47, 0.47, 0.3]], [HOOP(0.43, 0.055), '#ffe7a3', [0, 0.49, -0.06], [1, 1.02, 1]],
      ...[[0, 0.56], [-0.22, 0.66], [0.22, 0.66], [-0.2, 0.36], [0.2, 0.36]].map(([x, y]) => [BEAD, '#fff0c4', [x, y, -0.41], [0.1, 0.1, 0.05], undefined, 0]), ...feet('#8cc257')],
    head: [
      [SPH, '#a9da72', [0, 0, 0], [0.45, 0.42, 0.41]], [HOOP(0.075, 0.016, PI), INK, [0, -0.1, 0.4], [1, 1, 1], [0.15, 0, PI], 0], ...cheeks(-0.09, 0.33, 0.29),
    ],
    own: [...[[0.4, 0.2, 0.08], [0.37, 0.31, 0.075], [0.31, 0.41, 0.07]].map(([r, y, t]) => [RING(r, t), '#263a72', [0, y, -0.03]]), [SPH, '#263a72', [0, 0.4, -0.03], [0.28, 0.08, 0.28]], [BEAD, GOLD, [0, 0.25, 0.43], [0.06, 0.07, 0.035], undefined, 0.018]],
    eyes: eyes(0.03, 0.38, 0.17),
  },
  ga: {
    skin: '#e8862a', depth: 0.32,
    body: c => [[SPH, '#fff1d0', [0, 0.41, 0], [0.37, 0.36, 0.34]], [SPH, c, [0, 0.4, -0.02], [0.39, 0.25, 0.345]], [SPH, '#fff1d0', [0, 0.4, 0.13], [0.23, 0.27, 0.24], undefined, 0],
      ...[[0, 0.44], [-0.09, 0.35], [0.09, 0.35]].map(([x, y]) => [BEAD, '#e2352c', [x, y, 0.36], [0.035, 0.05, 0.02], undefined, 0]), ...both(k => [[SPH, '#f2b21f', [k * 0.17, 0.05, 0.1], [0.14, 0.05, 0.2]]])],
    rear: [-2, -1, 0, 1, 2].map(k => [TUBE(0.085, [k * 0.05, 0.4, -0.26], [k * 0.16, 0.85, -0.5], [k * 0.3, 1.22, -0.56], [k * 0.42, 1.3 - Math.abs(k) * 0.12, -0.78]), ['#2c9f58', '#e2352c', '#ffc63a'][Math.abs(k)], [0, 0, 0]]),
    head: [
      [SPH, '#f7b744', [0, 0, 0], [0.45, 0.42, 0.41]], [SPH, '#e8862a', [0, -0.3, -0.02], [0.37, 0.14, 0.33]],
      [CONE, '#ff8a1f', [0, -0.05, 0.5], [0.11, 0.24, 0.085], [PI / 2, 0, 0]], ...both(k => [[SPH, '#e2352c', [k * 0.065, -0.22, 0.42], [0.06, 0.11, 0.05]]]), ...cheeks(-0.05, 0.33, 0.3),
    ],
    own: [[0.48, 0.17, 0.12], [0.54, 0, 0.16], [0.49, -0.17, 0.12]].map(([y, z, s]) => [SPH, '#e2352c', [0, y, z], [0.075, s, 0.11]]),
    eyes: eyes(0.09, 0.36, 0.19),
  },
  cop: {
    skin: '#f59b34', depth: 0.32,
    body: c => [[SPH, '#f59b34', [0, 0.4, 0], [0.36, 0.36, 0.32]], [SPH, c, [0, 0.45, -0.01], [0.38, 0.28, 0.335]], [SPH, '#fff3d6', [0, 0.36, 0.12], [0.22, 0.26, 0.23], undefined, 0],
      [TUBE(0.07, [0.1, 0.2, -0.24], [0.42, 0.16, -0.34], [0.62, 0.34, -0.3], [0.6, 0.6, -0.26]), '#f59b34', [0, 0, 0]], [BEAD, INK, [0.6, 0.62, -0.26], [0.09, 0.11, 0.09]], ...feet('#f59b34')],
    head: [
      [SPH, '#f59b34', [0, 0, 0], [0.47, 0.42, 0.41]],
      ...both(k => [
        [SPH, '#f59b34', [k * 0.37, 0.31, -0.04], [0.14, 0.14, 0.08], [0, 0, k * -0.4]], [SPH, '#fff3d6', [k * 0.375, 0.31, 0.02], [0.08, 0.08, 0.04], undefined, 0],
        [SPH, '#fff3d6', [k * 0.11, -0.15, 0.35], [0.15, 0.115, 0.12]],
        ...[0.1, 0, -0.1].map(y => [SPH, INK, [k * 0.445, y, 0.13], [0.035, 0.022, 0.12], [0, k * -0.25, 0], 0]),
      ]),
      [BEAD, INK, [0, -0.07, 0.46], [0.07, 0.045, 0.04], undefined, 0],
      ...[[0.2, 0.365, 0.075], [0.275, 0.315, 0.06], [0.345, 0.24, 0.085]].map(([y, z, w]) => [BEAD, INK, [0, y, z], [w, 0.02, 0.025], undefined, 0]), [BEAD, INK, [0, 0.27, 0.318], [0.02, 0.1, 0.025], [-0.65, 0, 0], 0],
      ...cheeks(-0.1, 0.32, 0.32),
    ],
    own: [[0, 0.54, 0.22, '#e2352c'], [-0.15, 0.47, 0.17, '#ff8a1f'], [0.15, 0.47, 0.17, '#ff8a1f']].map(([x, y, s, c]) => [CONE, c, [x, y, -0.08], [s * 0.5, s * 1.5, s * 0.5], [-0.25, 0, x * -2.6]]),
    eyes: eyes(0.06, 0.37, 0.19),
  },
  vooc: {
    skin: '#8d899b', depth: 0.32,
    arm: [[SPH, '#8d899b', [0, -0.08, 0], [0.1, 0.16, 0.1]], [SPH, '#fff6ea', [0, -0.26, 0], [0.095, 0.12, 0.1]]],
    body: c => [[SPH, '#8d899b', [0, 0.41, 0], [0.35, 0.35, 0.31]], [SPH, c, [0, 0.47, 0], [0.375, 0.27, 0.33]], ...both(k => [[SPH, '#9c3b2c', [k * 0.18, 0.18, 0.03], [0.17, 0.14, 0.18]]]),
      [TUBE(0.055, [0, 0.22, -0.26], [0.34, 0.12, -0.4], [0.64, 0.3, -0.38], [0.62, 0.66, -0.32], [0.42, 0.72, -0.3]), '#fff6ea', [0, 0, 0]], [SPH, '#fff6ea', [0.42, 0.72, -0.3], [0.09, 0.09, 0.09]], ...feet('#3a3346')],
    head: [
      ...both(k => [[SPH, '#8d899b', [k * 0.45, 0.06, -0.05], [0.11, 0.13, 0.07]], ...[0, 1, 2].map(i => [CONE, '#fff6ea', [k * (0.45 - i * 0.07), -0.1 - i * 0.11, 0.1], [0.1, 0.34, 0.08], [0, 0, k * -(1.7 + i * 0.34)]])]),
      [SPH, '#8d899b', [0, 0, 0], [0.45, 0.42, 0.4]], [SPH, '#fff6ea', [0, -0.33, 0.18], [0.2, 0.17, 0.17]],
      [SPH, '#3a3346', [0, 0.14, 0.1], [0.4, 0.23, 0.325]], [SPH, '#f8b268', [0, -0.04, 0.14], [0.35, 0.29, 0.3], undefined, 0],
      [SPH, '#fff1df', [0, -0.17, 0.37], [0.15, 0.095, 0.1], undefined, 0.02], ...both(k => [[BEAD, INK, [k * 0.035, -0.13, 0.465], [0.014, 0.018, 0.012], undefined, 0]]), ...cheeks(-0.1, 0.38, 0.23),
    ],
    own: [[SPH, '#f1cf86', [0, 0.36, -0.03], [0.34, 0.24, 0.33]], [CYL, '#f1cf86', [0, 0.32, -0.03], [0.62, 0.045, 0.58], [-0.1, 0, 0]], [RING(0.35, 0.04), '#2f7fe0', [0, 0.38, -0.03], undefined, undefined, 0.012]],
    eyes: eyes(0, 0.4, 0.16),
  },
  cuu: {
    skin: '#f0c79c', depth: 0.4,
    body: c => [[SPH, '#fffaf0', [0, 0.42, 0], [0.36, 0.36, 0.33]], ...around(11, (x, z) => [SPH, '#fffaf0', [x * 0.3, 0.3, z * 0.28], [0.16, 0.16, 0.16]]), ...around(9, (x, z) => [SPH, '#fffaf0', [x * 0.24, 0.68, z * 0.22], [0.13, 0.11, 0.13]]),
      [SPH, c, [0, 0.49, 0], [0.43, 0.17, 0.41]], [SPH, '#fffaf0', [0, 0.36, -0.44], [0.12, 0.12, 0.1]], ...feet('#6b4a43')],
    head: [
      ...both(k => [[SPH, '#f0c79c', [k * 0.55, -0.04, 0.02], [0.21, 0.1, 0.075], [0, k * 0.2, k * -0.45]], [SPH, '#ffaba4', [k * 0.56, -0.04, 0.07], [0.13, 0.055, 0.04], [0, k * 0.2, k * -0.45], 0]]),
      [SPH, '#f0c79c', [0, -0.02, 0.05], [0.4, 0.4, 0.37]], [SPH, '#fffaf0', [0, 0.06, -0.14], [0.45, 0.4, 0.33]],
      ...around(9, (x, z) => [SPH, '#fffaf0', [x * 0.3, 0.27, z * 0.24 - 0.02], [0.17, 0.15, 0.16]]), [SPH, '#fffaf0', [0, 0.32, -0.02], [0.26, 0.17, 0.24], undefined, 0],
      [SPH, '#ffdcb8', [0, -0.18, 0.35], [0.19, 0.13, 0.12], undefined, 0.02], [BEAD, '#6b4a43', [0, -0.13, 0.465], [0.06, 0.04, 0.03], undefined, 0], ...cheeks(-0.1, 0.36, 0.28),
    ],
    own: [[RING(0.43, 0.075), '#fff6e2', [0, 0.27, -0.03], [1, 1.1, 0.95]], ...around(16, (x, z, i, a) => [BOX, i % 2 ? '#d8322c' : '#2b2f7a', [x * 0.5, 0.27, z * 0.475 - 0.03], [0.1, 0.075, 0.035], [0, a, 0], 0]),
      ...both(k => [[BOX, '#fff6e2', [k * 0.51, 0.06, -0.12], [0.05, 0.36, 0.17], [0, 0, k * 0.1]], [BOX, '#d8322c', [k * 0.53, -0.2, -0.12], [0.06, 0.18, 0.17], [0, 0, k * 0.1]]])],
    eyes: eyes(0.03, 0.385, 0.17),
  },
  rong: {
    skin: '#f3faff', depth: 0.34,
    body: c => [[SPH, '#f3faff', [0, 0.4, 0], [0.36, 0.36, 0.32]], [SPH, c, [0, 0.46, -0.01], [0.38, 0.28, 0.335]], ...belly('#fff3d0', '#2f62c4'),
      [TUBE(0.09, [0, 0.24, -0.22], [-0.32, 0.14, -0.4], [-0.62, 0.26, -0.36], [-0.68, 0.56, -0.3]), '#f3faff', [0, 0, 0]], ...[[-0.68, 0.72, 0], [-0.56, 0.66, -0.7], [-0.8, 0.66, 0.7]].map(([x, y, r]) => [CONE, '#2f62c4', [x, y, -0.29], [0.08, 0.32, 0.07], [0, 0, r]]), ...feet('#2f62c4')],
    head: [
      ...both(k => [
        [TUBE(0.05, [k * 0.2, 0.3, -0.04], [k * 0.3, 0.55, -0.1], [k * 0.5, 0.72, -0.16]), GOLD, [0, 0, 0]], [TUBE(0.04, [k * 0.31, 0.54, -0.1], [k * 0.26, 0.68, -0.08], [k * 0.27, 0.8, -0.08]), GOLD, [0, 0, 0]], [BEAD, GOLD, [k * 0.5, 0.72, -0.16], [0.055, 0.055, 0.055]], [BEAD, GOLD, [k * 0.27, 0.8, -0.08], [0.045, 0.045, 0.045]],
        ...[0, 1, 2, 3].map(i => [CONE, i % 2 ? '#5b93e6' : '#2f62c4', [k * (0.45 - i * 0.03), 0.16 - i * 0.14, -0.1], [0.1, 0.42, 0.09], [0, 0, k * -(1.05 + i * 0.32)]]),
      ]),
      ...spine('#2f62c4', 0.15, 0.36), [SPH, '#f3faff', [0, 0, 0], [0.45, 0.41, 0.41]], [SPH, '#f3faff', [0, -0.14, 0.32], [0.29, 0.17, 0.24]], ...both(k => [
        [SPH, '#2f62c4', [k * 0.1, -0.05, 0.51], [0.05, 0.042, 0.05], undefined, 0.018], [SPH, '#2f62c4', [k * 0.19, 0.225, 0.325], [0.11, 0.035, 0.05], [0, k * 0.35, k * -0.12], 0],
        [TUBE(0.022, [k * 0.22, -0.13, 0.46], [k * 0.42, -0.2, 0.52], [k * 0.58, -0.08, 0.46], [k * 0.7, -0.14, 0.4]), GOLD, [0, 0, 0], undefined, undefined, 0.016], [BEAD, GOLD, [k * 0.7, -0.14, 0.4], [0.032, 0.032, 0.032], undefined, 0.016], [CONE, '#fff', [k * 0.15, -0.29, 0.44], [0.035, 0.1, 0.035], [PI, 0, 0], 0.014],
      ]), ...cheeks(-0.05, 0.33, 0.34),
      ...[[0, 0.29, 0.29], [-0.08, 0.31, 0.25], [0.08, 0.31, 0.25]].map(([x, y, z]) => [BEAD, '#2f62c4', [x, y, z], [0.04, 0.05, 0.03], undefined, 0]),
    ],
    own: [[SPH, '#e2352c', [0, 0.56, -0.02], [0.13, 0.13, 0.13]], [BEAD, '#ffd9c9', [-0.04, 0.6, 0.09], [0.035, 0.035, 0.02], undefined, 0], ...[[0, 0.76, 0.24], [-0.1, 0.69, 0.19], [0.1, 0.69, 0.19]].map(([x, y, l]) => [CONE, GOLD, [x, y, -0.05], [0.06, l, 0.06], [0, 0, x * -4], 0.022]), [CYL, GOLD, [0, 0.43, -0.02], [0.15, 0.06, 0.15]]],
    eyes: eyes(0.08, 0.38, 0.18),
  },
  heo: {
    skin: '#ff9db2', depth: 0.36,
    body: c => [[SPH, '#ff9db2', [0, 0.41, 0], [0.41, 0.37, 0.36]], [SPH, c, [0, 0.47, -0.01], [0.425, 0.27, 0.37]], [SPH, '#ffd3da', [0, 0.36, 0.14], [0.26, 0.27, 0.25], undefined, 0],
      ...around(5, (x, z) => [BEAD, GOLD, [x * 0.08, 0.37 + z * 0.08, 0.39 - Math.abs(z) * 0.01], [0.05, 0.05, 0.02], undefined, 0]), [BEAD, '#e2352c', [0, 0.37, 0.405], [0.04, 0.04, 0.02], undefined, 0],
      ...both(k => [[SPH, '#2c9f58', [k * 0.15, 0.27, 0.365], [0.07, 0.03, 0.02], [0, 0, k * 0.6], 0]]),
      [TUBE(0.035, [0, 0.42, -0.34], [0.1, 0.52, -0.42], [0, 0.6, -0.47], [-0.08, 0.5, -0.5], [0.04, 0.46, -0.56]), '#ff9db2', [0, 0, 0], undefined, undefined, 0.025], [BEAD, '#ff9db2', [0.04, 0.46, -0.56], [0.04, 0.04, 0.04], undefined, 0.025], ...feet('#e2647f')],
    head: [
      ...both(k => [[CONE, '#ff9db2', [k * 0.34, 0.33, 0], [0.17, 0.32, 0.08], [0.35, 0, k * -0.55]], [CONE, '#e2647f', [k * 0.335, 0.31, 0.06], [0.09, 0.2, 0.04], [0.35, 0, k * -0.55], 0]]),
      [SPH, '#ff9db2', [0, 0, 0], [0.47, 0.42, 0.42]], [CYL, '#ff7e99', [0, -0.11, 0.43], [0.18, 0.13, 0.135], [PI / 2, 0, 0]], ...both(k => [[BEAD, '#8c2f48', [k * 0.065, -0.11, 0.5], [0.03, 0.05, 0.02], undefined, 0]]),
      [HOOP(0.07, 0.015, PI), INK, [0, -0.27, 0.35], [1, 1, 1], [0.5, 0, PI], 0], ...cheeks(-0.08, 0.32, 0.33),
    ],
    own: [[BOX, '#8c2f48', [0, 0.41, -0.02], [0.44, 0.05, 0.12], undefined, 0.02], [CYL, GOLD, [0, 0.55, -0.02], [0.21, 0.06, 0.21], [PI / 2, 0, 0]], [HOOP(0.16, 0.016), '#c98f1f', [0, 0.55, 0.012], undefined, undefined, 0], [BOX, '#c98f1f', [0, 0.57, 0.012], [0.09, 0.09, 0.02], undefined, 0]],
    eyes: eyes(0.08, 0.38, 0.2),
  },
  cua: {
    skin: '#f2603a', depth: 0.32,
    hold: 1.95, // giơ càng
    arm: [[SPH, '#f2603a', [0, -0.12, 0], [0.075, 0.18, 0.075]], [SPH, '#f2603a', [0, -0.35, 0], [0.17, 0.16, 0.13]],
      ...[[0.1, 0.085, 0.17, 0.2], [-0.1, 0.06, 0.13, -0.3]].flatMap(([x, w, l, a]) => [[SPH, '#f2603a', [x, -0.4 - l * 0.7, 0], [w, l, 0.085], [0, 0, a]], [CONE, '#ffe9c9', [x * 0.72, -0.4 - l * 1.75, 0], [w * 0.62, l, 0.055], [PI, 0, x * -3]]])],
    body: c => [[SPH, '#f2603a', [0, 0.4, 0], [0.38, 0.33, 0.31]], [SPH, c, [0, 0.46, -0.01], [0.4, 0.26, 0.33]], [RING(0.385, 0.032), '#ffe9c9', [0, 0.37, -0.01], [1, 1, 0.83], undefined, 0.015], ...belly('#ffe9c9', '#f0b98a'),
      ...both(k => [0, 1, 2].flatMap(i => [[TUBE(0.045, [k * 0.28, 0.32, 0.08 - i * 0.14], [k * 0.52, 0.36, 0.06 - i * 0.17], [k * 0.64, 0.15, 0.05 - i * 0.2]), '#d9482a', [0, 0, 0], undefined, undefined, 0.024], [CONE, '#ffe9c9', [k * 0.665, 0.08, 0.045 - i * 0.2], [0.05, 0.17, 0.05], [PI, 0, k * 0.35], 0.02]])), ...feet('#d9482a')],
    head: [
      ...both(k => [0, 1, 2].map(i => [CONE, '#ffd9a8', [k * (0.54 - i * 0.05), 0.02 + i * 0.13, 0.02], [0.05, 0.16, 0.05], [0, 0, k * -(1.5 - i * 0.35)]])),
      [SPH, '#f2603a', [0, 0, 0], [0.54, 0.4, 0.42]], [SPH, '#ffe9c9', [0, -0.18, 0.14], [0.38, 0.2, 0.28], undefined, 0], ...[[0.36, 0.2, 0.24, 0.05], [-0.34, 0.24, 0.21, 0.04], [0.26, 0.29, 0.21, 0.03]].map(([x, y, z, r]) => [BEAD, '#ffb08a', [x, y, z], [r, r, 0.02], undefined, 0]),
      [HOOP(0.085, 0.017, PI), INK, [0, -0.12, 0.415], [1, 1, 1], [0.2, 0, PI], 0], ...cheeks(-0.06, 0.35, 0.35),
    ],
    own: [[TAPER, '#35b5a6', [0, 0.31, -0.03], [0.64, 0.17, 0.6], [PI, 0, 0]], [SPH, '#35b5a6', [0, 0.39, -0.03], [0.39, 0.27, 0.37]], [RING(0.395, 0.03), '#ffe9c9', [0, 0.42, -0.03], [1, 1, 0.95], undefined, 0]],
    eyes: eyes(0.07, 0.4, 0.18),
  },
  sau: {
    skin: '#4f9a5c', depth: 0.38,
    body: c => [[SPH, '#4f9a5c', [0, 0.4, 0], [0.36, 0.36, 0.32]], [SPH, c, [0, 0.46, -0.01], [0.38, 0.28, 0.335]], [RING(0.365, 0.03), '#f4eab8', [0, 0.36, -0.01], [1, 1, 0.86], undefined, 0.015], ...belly('#f4eab8', '#d3c98a'),
      ...[[0.1, -0.32, 0.2, 0.2], [0.28, -0.44, 0.16, 0.17], [0.46, -0.48, 0.13, 0.13], [0.62, -0.46, 0.14, 0.1], [0.74, -0.4, 0.17, 0.07]].flatMap(([x, z, y, r]) => [[SPH, '#4f9a5c', [x, y, z], [r * 1.25, r, r]], [CONE, '#2f6b45', [x, y + r + 0.05, z], [0.06, 0.16, 0.05]]]), ...feet('#3f8049')],
    head: [
      ...spine('#2f6b45', 0.09, 0.2),
      [SPH, '#4f9a5c', [0, 0, 0], [0.45, 0.41, 0.41]], [SPH, '#f4eab8', [0, -0.24, 0.36], [0.24, 0.08, 0.32]], ...both(k => [0, 1, 2].map(i => [CONE, '#fff', [k * (0.235 - i * 0.035), -0.21, 0.4 + i * 0.12], [0.04, 0.12, 0.04], [PI, 0, 0], 0.014])),
      [SPH, '#4f9a5c', [0, -0.12, 0.4], [0.27, 0.115, 0.36]], ...both(k => [[SPH, '#4f9a5c', [k * 0.09, -0.03, 0.67], [0.065, 0.055, 0.06], undefined, 0.022], [BEAD, INK, [k * 0.09, -0.02, 0.725], [0.022, 0.018, 0.012], undefined, 0], [SPH, '#4f9a5c', [k * 0.2, 0.17, 0.25], [0.15, 0.13, 0.13]]]), ...cheeks(-0.07, 0.33, 0.35),
    ],
    own: [...[[-0.2, 0.05], [0.2, 0.06], [0, -0.24]].map(([x, z]) => [CYL, '#58bd62', [x, 0.42, z], [0.21, 0.035, 0.19], [z * 0.5, 0, x * -0.8]]), ...[[0.5, 0.15], [0.62, 0.12], [0.73, 0.085]].flatMap(([y, r]) => petals(6, r * 0.72, y, r * 0.9, 0.7, '#b48cf0')), [CYL, '#58bd62', [0, 0.52, 0], [0.05, 0.3, 0.05], undefined, 0], [BEAD, GOLD, [0, 0.62, 0.16], [0.035, 0.05, 0.02], undefined, 0]],
    eyes: eyes(0.09, 0.37, 0.19),
  },
};
export const KITE = flat(new THREE.CylinderGeometry(1, 1, 1, 4).rotateX(PI / 2));
// Đồ mua trong cửa hàng. Đồ đội tính từ tâm đầu, đồ lưng tính từ mặt lưng.
const GEAR = {
  khanran: () => [...[[0.18, 0.425, 0], [0.31, 0.36, 1]].flatMap(([y, r, odd]) => around(18, (x, z, i, a) => [BOX, plaid(i + odd), [x * r, y, z * r * 0.96], [r * 0.37, 0.145, 0.09], [0, a, 0], 0.02])),
    ...[0, 1, 2].flatMap(i => [0, 1].map(j => [BOX, plaid(i + j), [0.47 + i * 0.05, 0.13 - i * 0.1, 0.02 + j * 0.1], [0.06, 0.1, 0.1], [0, 0, 0.3], 0.018]))],
  quaithao: () => [[CYL, '#f6dfa4', [0, 0.45, -0.08], [0.68, 0.1, 0.68], [-0.16, 0, 0]], [RING(0.68, 0.035), '#a8743a', [0, 0.45, -0.08], [1, 1, 1], [-0.16, 0, 0], 0.015],
    ...[0.5, 0.32].map(r => [RING(r, 0.012), '#c98f45', [0, 0.505, -0.09], undefined, [-0.16, 0, 0], 0]), [CYL, '#d8322c', [0, 0.51, -0.09], [0.14, 0.03, 0.14], [-0.16, 0, 0], 0],
    ...both(k => [[TUBE(0.028, [k * 0.58, 0.42, 0], [k * 0.56, 0.1, 0.1], [k * 0.46, -0.2, 0.14]), '#d8322c', [0, 0, 0], undefined, undefined, 0.016], [CONE, '#d8322c', [k * 0.45, -0.3, 0.15], [0.07, 0.24, 0.07]], [BEAD, GOLD, [k * 0.46, -0.18, 0.14], [0.05, 0.05, 0.05], undefined, 0.016]])],
  senhong: () => [[CYL, '#3f9a5a', [0, 0.41, -0.02], [0.33, 0.04, 0.33]], ...petals(9, 0.25, 0.52, 0.2, 0.85, '#ff8fb5'), ...petals(7, 0.13, 0.6, 0.2, 0.4, '#ffc2d6'), [CYL, '#ffd34f', [0, 0.6, 0], [0.09, 0.14, 0.09], undefined, 0.02]],
  canhchuon: () => [[SPH, '#2b2230', [0, 0.25, -0.03], [0.44, 0.27, 0.41]], [SPH, '#2b2230', [0, 0.47, -0.17], [0.27, 0.26, 0.2]], [RING(0.41, 0.028), GOLD, [0, 0.2, -0.02], [1, 1, 0.97], undefined, 0.014],
    ...both(k => [[SPH, '#2b2230', [k * 0.74, 0.32, -0.14], [0.34, 0.09, 0.03], [0, 0, k * 0.12]], [SPH, GOLD, [k * 0.76, 0.322, -0.125], [0.24, 0.045, 0.03], [0, 0, k * 0.12], 0]]), [BEAD, GOLD, [0, 0.31, 0.39], [0.09, 0.09, 0.04]], [BEAD, '#e2352c', [0, 0.31, 0.43], [0.045, 0.045, 0.03], undefined, 0]],
  vuongmien: () => [[SPH, '#c22a3a', [0, 0.42, -0.02], [0.28, 0.2, 0.28]], [RING(0.34, 0.07), GOLD, [0, 0.36, -0.02]],
    ...around(8, (x, z, i) => [CONE, GOLD, [x * 0.35, 0.53, z * 0.35 - 0.02], [0.085, 0.27, 0.085]]), ...around(8, (x, z, i) => [BEAD, i % 2 ? '#e2352c' : '#2f9f8f', [x * 0.41, 0.36, z * 0.41 - 0.02], [0.05, 0.055, 0.05], undefined, 0.014]), ...around(8, (x, z) => [BEAD, '#fff6d8', [x * 0.35, 0.68, z * 0.35 - 0.02], [0.045, 0.045, 0.045], undefined, 0.016])],
  gui: () => [[TAPER, '#d9a35a', [0, 0.66, -0.36], [0.4, 0.66, 0.32]], ...[[0.98, 0.4], [0.72, 0.37], [0.46, 0.325]].map(([y, r]) => [RING(r, 0.03), '#8a5a2e', [0, y, -0.36], [1, 1, 0.8], undefined, 0.014]),
    ...[[-0.2, 0.1], [0.02, -0.08], [0.2, 0.06]].map(([x, z]) => [SPH, '#ffd34f', [x, 1.12, -0.38 + z], [0.09, 0.22, 0.09], [0, 0, -x]]), ...[[-0.3, 0], [0.31, -0.05], [0.1, 0.13], [-0.08, 0.14]].map(([x, z]) => [BEAD, '#c22a2a', [x, 1.02, -0.36 + z], [0.08, 0.08, 0.08], undefined, 0.018]),
    ...both(k => [[SPH, '#4f9d5c', [k * 0.12, 1.26, -0.42], [0.05, 0.17, 0.03], [0, 0, k * -0.5]]])],
  dieu: () => [[KITE, '#e2352c', [0, 0.98, -0.16], [0.86, 0.7, 0.04]], [KITE, '#ffc63a', [0, 0.98, -0.16], [0.56, 0.46, 0.09], undefined, 0], [KITE, '#e2352c', [0, 0.98, -0.16], [0.27, 0.22, 0.11], undefined, 0],
    ...both(k => [[TUBE(0.04, [k * 0.06, 0.3, -0.16], [k * 0.22, 0.14, -0.26], [k * 0.36, 0.24, -0.34], [k * 0.56, 0.1, -0.4]), k > 0 ? '#ffc63a' : '#2c9f58', [0, 0, 0], undefined, undefined, 0.02]])],
  canhco: () => both(k => [[0.95, 0.62], [0.55, 0.72], [0.15, 0.66], [-0.22, 0.52]].map(([a, l], i) => [SPH, i % 2 ? '#dcebf3' : '#ffffff', [k * (0.1 + Math.cos(a) * l * 0.72), 0.62 + Math.sin(a) * l * 0.72, -0.08 - i * 0.035], [l * 0.62, 0.125, 0.045], [0, 0, k * a]])),
  baoho: () => [[SPH, '#ffc21f', [0, 0.27, -0.02], [0.47, 0.32, 0.45]], [CYL, '#ffc21f', [0, 0.24, 0.05], [0.53, 0.05, 0.55]], [BOX, '#ff8a1f', [0, 0.55, -0.02], [0.1, 0.09, 0.6]]], // thợ xây đội, không bán
  baovang: () => [[SPH, '#c98a4e', [0.26, 0.72, -0.36], [0.46, 0.46, 0.38]], [TAPER, '#c98a4e', [0.3, 1.2, -0.36], [0.24, 0.2, 0.22]], [RING(0.19, 0.045), '#d8322c', [0.3, 1.11, -0.36]],
    ...[[0.2, 1.33, -0.32, 0.5], [0.4, 1.34, -0.36, -0.5], [0.3, 1.4, -0.42, 0.1], [0.62, 1.02, -0.2, 0.9], [0.02, 1.1, -0.2, -0.6]].map(([x, y, z, r]) => [CYL, GOLD, [x, y, z], [0.12, 0.05, 0.12], [PI / 2 - 0.4, 0, r], 0.02])],
};

const cache = new Map();
export function cached(key, parts) {
  if (!cache.has(key)) cache.set(key, bake(parts()));
  return cache.get(key).clone();
}
export const gear = id => cached(id, GEAR[id]);
export function figure({ figure: id, hat, back }, team) {
  const s = SHAPES[id], root = new THREE.Group(), inn = new THREE.Group(), top = cached(`h${id}`, () => s.head), gaze = cached(`e${id}`, () => s.eyes);
  top.position.y = id === 'rua' ? 1.02 : 1.04;
  top.add(gaze, GEAR[hat] ? gear(hat) : cached(`o${id}`, () => s.own));
  const arms = [-1, 1].map(k => {
    const a = cached(`a${id}`, () => s.arm ?? [[SPH, s.skin, [0, -0.14, 0], [0.095, 0.2, 0.1]]]);
    a.position.set(k * 0.33, 0.6, 0.05);
    a.rotation.z = k * (s.hold ?? 0.5);
    return a;
  });
  inn.add(cached(`b${id}${team}`, () => s.body(TEAM[team])), top, ...arms);
  if (GEAR[back]) { const b = gear(back); b.position.z = -s.depth; inn.add(b); } else if (s.rear) inn.add(cached(`r${id}`, () => s.rear));
  root.add(inn);
  return Object.assign(root, { inn, head: top, eyes: gaze, arms, hold: s.hold ?? 0, mood: 'idle', offset: team * 1.7 });
}
export function pose(f, t) {
  const c = still ? 0 : t * 2.4 + f.offset, beat = Math.sin(c), happy = f.mood === 'happy' && !still ? Math.abs(Math.sin(c * 1.5)) : 0, run = f.mood === 'run' ? 1 : 0;
  f.inn.position.y = happy * 0.28;
  f.inn.rotation.x = f.lean ?? 0;
  f.head.rotation.set(0.03 * beat, 0.12 * Math.sin(c * 0.45), 0.05 * Math.sin(c * 0.6));
  f.head.position.y = (f.head.userData.y ??= f.head.position.y) + 0.018 * beat;
  f.arms.forEach((a, i) => { const k = i ? 1 : -1; a.rotation.z = k * (Math.max(f.hold, 0.45 + run * 1.7 + happy * 2) + 0.08 * beat); });
  f.eyes.scale.y = Math.sin(c * 0.8) > 0.985 ? 0.12 : 1;
  f.eyes.position.y = f.eyes.scale.y < 1 ? 0.04 : 0;
}

/* Xúc xắc */
export function canvasTexture(w, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = w;
  draw(c.getContext('2d'), w);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const dieGeo = new RoundedBoxGeometry(1, 1, 1, 4, 0.18), dieFaces = new Map();
export function dressDie(d, id) {
  if (!dieFaces.has(id)) dieFaces.set(id, [3, 4, 1, 6, 2, 5].map(n => toon({ map: canvasTexture(256, (c, w) => paintDie(c, w, n, itemOf(id))) })));
  d.material = dieFaces.get(id);
  return d;
}
export function die(id) {
  const edge = new THREE.Mesh(dieGeo, inkM), d = dressDie(new THREE.Mesh(dieGeo), id);
  edge.scale.setScalar(1.05);
  d.castShadow = d.receiveShadow = true;
  return d.add(edge);
}

/* Nhà trên sa bàn: miền Bắc nhà sàn, miền Trung phố cổ, miền Nam nhà vườn. Công trình trên từng ô nằm ở landmarks.js */
const wood = '#9b5f34', dark = '#5e3222';
const HOUSE = {
  bac: (c, x, s = 1) => [
    ...both(k => [-1, 1].map(j => [CYL, dark, [x + k * 0.34 * s, 0.14 * s, j * 0.26 * s], [0.055 * s, 0.28 * s, 0.055 * s], undefined, 0.02])),
    [BOX, wood, [x, 0.32 * s, 0], [0.92 * s, 0.09 * s, 0.76 * s]], [BOX, '#d79a55', [x, 0.52 * s, 0], [0.72 * s, 0.36 * s, 0.56 * s]],
    [BOX, dark, [x, 0.48 * s, 0.285 * s], [0.18 * s, 0.26 * s, 0.03], undefined, 0], [GABLE, c, [x, 0.94 * s, 0], [1.02 * s, 0.56 * s, 0.86 * s]],
  ],
  trung: (c, x, s = 1) => [
    [BOX, '#ffcb45', [x, 0.32 * s, 0], [0.78 * s, 0.64 * s, 0.62 * s]], [BOX, dark, [x, 0.24 * s, 0.315 * s], [0.26 * s, 0.44 * s, 0.03], undefined, 0],
    [BOX, '#fff3cf', [x, 0.6 * s, 0.02], [0.84 * s, 0.06 * s, 0.66 * s], undefined, 0], [GABLE, c, [x, 0.84 * s, 0], [1.08 * s, 0.42 * s, 0.84 * s]],
    ...both(k => [[BEAD, '#e2352c', [x + k * 0.27 * s, 0.44 * s, 0.38 * s], [0.07 * s, 0.085 * s, 0.07 * s], undefined, 0.016]]),
  ],
  nam: (c, x, s = 1) => [
    [BOX, '#fff5e2', [x, 0.29 * s, 0], [0.78 * s, 0.58 * s, 0.64 * s]], [BOX, '#2a9d95', [x, 0.22 * s, 0.325 * s], [0.2 * s, 0.4 * s, 0.03], undefined, 0],
    ...both(k => [[BOX, '#2a9d95', [x + k * 0.26 * s, 0.34 * s, 0.325 * s], [0.14 * s, 0.18 * s, 0.03], undefined, 0]]), [HIP, c, [x, 0.8 * s, 0], [1.12 * s, 0.46 * s, 0.98 * s]],
  ],
};
/* Sa bàn ba miền */
export const karst = (x, z, w, h, c = '#a9b8a4') => [
  [ROCK, c, [x, h * 0.36, z], [w, h * 0.62, w * 0.85], [0, x * 3, 0.06]], [SPH, '#5aa564', [x, h * 0.74, z], [w * 0.74, h * 0.3, w * 0.66]],
  [SPH, '#7cc06c', [x - w * 0.24, h * 0.88, z + w * 0.14], [w * 0.42, h * 0.16, w * 0.4], undefined, 0], [SPH, '#4d9159', [x + w * 0.6, h * 0.2, z + w * 0.4], [w * 0.44, h * 0.2, w * 0.4]],
];
export function palm(x, z, h, lean) {
  const top = [x + lean, h, z];
  return [
    [TUBE(0.085, [x, 0, z], [x + lean * 0.25, h * 0.4, z], [x + lean * 0.65, h * 0.78, z], top), '#b9824a', [0, 0, 0]],
    ...Array.from({ length: 7 }, (_, i) => {
      const a = i / 7 * 2 * PI;
      return [SPH, i % 2 ? '#3fa65a' : '#58bd62', [top[0] + Math.cos(a) * 0.46, h - 0.06, z + Math.sin(a) * 0.46], [0.54, 0.05, 0.15], [0, -a, -0.42]];
    }),
    ...both(k => [[BEAD, '#8a5a2e', [top[0] + k * 0.1, h - 0.12, z + 0.1], [0.1, 0.1, 0.1], undefined, 0.02]]),
  ];
}
export const tree = (x, z, s, c = '#4f9d5c') => [[CYL, dark, [x, 0.2 * s, z], [0.07 * s, 0.4 * s, 0.07 * s]], [SPH, c, [x, 0.68 * s, z], [0.4 * s, 0.42 * s, 0.4 * s]], [SPH, '#7cc06c', [x - 0.1 * s, 0.84 * s, z + 0.12 * s], [0.2 * s, 0.18 * s, 0.2 * s], undefined, 0]];
const scaled = (list, x, z, k = 1) => list.map(([g, c, p, s, r, o]) => [g, c, [p[0] * k + x, p[1] * k, p[2] * k + z], s?.map(v => v * k), r, o]);

function pagoda(x, z) { // tháp Thiên Mụ
  const out = [[OCT, '#e6d3b4', [x, 0.1, z], [0.95, 0.2, 0.95]]];
  for (let i = 0; i < 6; i++) {
    const r = 0.62 - i * 0.075, y = 0.42 + i * 0.44;
    out.push([OCT, '#e9a78a', [x, y, z], [r, 0.44, r]], [OCT, '#a5472f', [x, y + 0.2, z], [r + 0.13, 0.075, r + 0.13]], [BOX, dark, [x, y - 0.02, z + r * 0.93], [0.14, 0.22, 0.03], undefined, 0]);
  }
  return [...out, [OCT, '#a5472f', [x, 3.12, z], [0.2, 0.16, 0.2]], [BEAD, GOLD, [x, 3.32, z], [0.1, 0.16, 0.1]]];
}
export const bridge = () => [ // chùa Cầu, bắc ngang sông
  [BOX, '#b8493a', [0, 0.42, 0], [2.5, 0.16, 0.95]], ...both(k => [[BOX, '#d8c3a2', [k * 1.08, 0.18, 0], [0.4, 0.36, 0.9]]]), ...both(k => [-0.36, 0.36].map(z => [CYL, '#7f2f28', [k * 0.55, 0.78, z], [0.05, 0.62, 0.05], undefined, 0.02])),
  ...both(k => [-0.36, 0.36].map(z => [CYL, '#7f2f28', [k * 1.05, 0.78, z], [0.05, 0.62, 0.05], undefined, 0.02])),
  [GABLE, '#7b5a4b', [0, 1.3, 0], [1.25, 0.5, 2.7], [0, PI / 2, 0]], [GABLE, '#94705d', [0, 1.62, 0], [0.8, 0.4, 1.1], [0, PI / 2, 0]], [BEAD, GOLD, [0, 1.86, 0], [0.08, 0.1, 0.08], undefined, 0.02],
];
export const khueVanCac = () => [
  [BOX, '#dccbb0', [0, 0.1, 0], [1.5, 0.2, 1.5]], ...both(k => [-0.42, 0.42].map(z => [BOX, '#f3e6cf', [k * 0.42, 0.55, z], [0.2, 0.75, 0.2]])),
  [BOX, '#c5332b', [0, 1.2, 0], [1.05, 0.62, 1.05]], [CYL, '#ffe08a', [0, 1.2, 0.53], [0.21, 0.04, 0.21], [PI / 2, 0, 0], 0.02], [BOX, '#ffe08a', [0, 0.92, 0], [1.2, 0.07, 1.2], undefined, 0.02],
  [HIP, '#8c4a35', [0, 1.68, 0], [1.6, 0.36, 1.6]], [BOX, '#c5332b', [0, 1.88, 0], [0.6, 0.2, 0.6]], [HIP, '#8c4a35', [0, 2.12, 0], [1.02, 0.36, 1.02]],
];
export const benThanh = () => [ // chợ Bến Thành
  [BOX, '#ffe3a6', [0, 0.36, 0], [2.9, 0.72, 1.2]], [GABLE, '#c4573a', [0, 0.92, 0], [1.4, 0.42, 3.05], [0, PI / 2, 0]], ...[-1.1, -0.68, 0.68, 1.1].map(x => [BOX, dark, [x, 0.28, 0.61], [0.24, 0.42, 0.03], undefined, 0]),
  [BOX, '#ffedc4', [0, 0.86, 0.3], [0.78, 1.72, 0.78]], [BOX, dark, [0, 0.32, 0.7], [0.36, 0.56, 0.03], undefined, 0], [CYL, '#fff', [0, 1.36, 0.7], [0.22, 0.04, 0.22], [PI / 2, 0, 0], 0.025],
  [BOX, INK, [0.03, 1.4, 0.73], [0.03, 0.14, 0.02], [0, 0, -0.4], 0], [BOX, INK, [-0.04, 1.35, 0.73], [0.12, 0.03, 0.02], undefined, 0], [HIP, '#c4573a', [0, 1.92, 0.3], [1.06, 0.4, 1.06]],
];
const street = () => [0, 1, 2].flatMap(i => HOUSE.trung(['#a5563c', '#8f4a36', '#b8653f'][i], (i - 1) * 1.18, [1.2, 1.4, 1.15][i]));

const ground = () => bake([
  ...karst(-7.2, -6, 0.9, 2.2), ...karst(-5.4, -5.7, 1.15, 3.1), ...karst(-3.4, -6.1, 0.95, 2.2, '#b7c3b2'), ...karst(3.4, -6.7, 0.8, 1.6), ...karst(5.2, -5.9, 1.1, 2.9, '#b7c3b2'), ...karst(7.2, -6.2, 1, 2),
  ...[0, 1, 2].map(i => [CYL, i % 2 ? '#dbe070' : '#9fd067', [-6.6, 0.12 + i * 0.24, -3], [1.6 - i * 0.4, 0.24, 0.98 - i * 0.24]]),
  ...scaled(HOUSE.bac('#a9713f', 0, 1.15), -4.1, -3.5), ...scaled(HOUSE.bac('#a9713f', 0, 0.9), -6.6, -3).map(p => { p[2][1] += 0.7; return p; }),
  ...scaled(khueVanCac(), 6.7, -3.2, 0.95), ...tree(5.3, -3.6, 1), ...tree(7.9, -4.3, 0.9), ...tree(-2.7, -4.5, 1.1), ...tree(-1.9, -7.2, 0.9), ...tree(1.4, -7.5, 0.8),
  ...pagoda(-6.6, 0.7), ...tree(-7.8, 1.7, 1.1, '#3f8d6a'), ...tree(-5.3, 1.4, 0.9, '#3f8d6a'), ...tree(-7.8, -0.5, 1, '#3f8d6a'),
  ...scaled(bridge(), 4.7, -0.7), ...tree(7.7, 3.1, 0.8),
  ...scaled(benThanh(), -5.6, 4.9), ...palm(-7.9, 6.3, 1.9, 0.35), ...palm(-3.7, 7.5, 2.1, -0.4), ...palm(3.1, 6.2, 1.9, 0.4), ...palm(7.9, 5.5, 2.2, -0.45), ...palm(4.1, 7.8, 1.7, -0.3),
  ...scaled(HOUSE.nam('#c99348', 0, 1.35), 5.9, 5), ...tree(-3.4, 4.2, 0.9), ...tree(-7.8, 3.8, 0.9),
]);
export function landscape() {
  const all = ground(), old = bake(street()); // phố cổ quay mặt ra sông
  old.position.set(7.5, 0, 0.9);
  old.rotation.y = -PI / 2;
  return all.add(old);
}
export const boat = fruit => bake([
  [SPH, '#9b5f34', [0, 0.08, 0], [0.95, 0.2, 0.34]], [SPH, '#c98a4e', [0, 0.17, 0], [0.82, 0.1, 0.25], undefined, 0], [CYL, '#d8b06a', [-0.3, 0.28, 0], [0.3, 0.5, 0.26], [0, 0, PI / 2]],
  ...[[0.18, 0], [0.38, 0.08], [0.38, -0.09], [0.28, 0.02, 0.13], [0.56, 0]].map(([x, z, y = 0]) => [BEAD, fruit, [x, 0.27 + y, z], [0.11, 0.1, 0.1], undefined, 0.02]),
]);
export const lantern = () => bake([
  [SPH, '#e2352c', [0, 0, 0], [0.52, 0.42, 0.52]], ...both(k => [[CYL, GOLD, [0, k * 0.4, 0], [0.24, 0.11, 0.24]]]), [CYL, INK, [0, 0.58, 0], [0.025, 0.3, 0.025], undefined, 0], [CONE, GOLD, [0, -0.62, 0], [0.09, 0.36, 0.09], [PI, 0, 0], 0.02],
  ...Array.from({ length: 8 }, (_, i) => [TUBE(0.016, [Math.sin(i * PI / 4) * 0.2, 0.36, Math.cos(i * PI / 4) * 0.2], [Math.sin(i * PI / 4) * 0.54, 0, Math.cos(i * PI / 4) * 0.54], [Math.sin(i * PI / 4) * 0.2, -0.36, Math.cos(i * PI / 4) * 0.2]), '#ffd15a', [0, 0, 0], undefined, undefined, 0]),
]);
const SLAB = new RoundedBoxGeometry(1, 1, 1, 3, 0.24);
export const robot = () => bake([ // đối thủ máy trên nút "Chơi với máy", cao bằng các con vật
  [SLAB, '#a9d3e8', [0, 1.06, 0], [1, 0.78, 0.74]], [SLAB, '#33222e', [0, 1.05, 0.35], [0.78, 0.52, 0.12], undefined, 0],
  ...both(k => [
    [SPH, '#8ff5e4', [k * 0.18, 1.1, 0.41], [0.075, 0.105, 0.03], undefined, 0], [CYL, GOLD, [k * 0.53, 1.06, 0], [0.14, 0.12, 0.14], [0, 0, PI / 2]],
    [SPH, '#a9d3e8', [k * 0.45, 0.5, 0.06], [0.1, 0.2, 0.1], [0, 0, k * 0.7]], [SLAB, '#5b7f95', [k * 0.18, 0.08, 0.05], [0.26, 0.16, 0.36]],
  ]),
  [HOOP(0.09, 0.02, PI), '#8ff5e4', [0, 0.95, 0.41], undefined, [0, 0, PI], 0],
  [CYL, '#5b7f95', [0, 1.52, 0], [0.035, 0.2, 0.035]], [SPH, '#e2402f', [0, 1.68, 0], [0.105, 0.105, 0.105]],
  [SLAB, '#e2402f', [0, 0.42, 0], [0.74, 0.56, 0.54]], [CYL, GOLD, [0, 0.46, 0.28], [0.13, 0.05, 0.13], [PI / 2, 0, 0], 0.02],
]);
export const gate = () => bake([ // cổng làng ở ô Xuất phát, đi qua là nhận tiền
  ...both(k => [[BOX, '#d8322c', [0, 0.95, k * 1.12], [0.3, 1.9, 0.3]], [BOX, '#ffe7a3', [0, 0.12, k * 1.12], [0.44, 0.24, 0.44]]]),
  [BOX, GOLD, [0, 1.72, 0], [0.24, 0.32, 2.1]], [GABLE, '#2c8f63', [0, 2.12, 0], [0.86, 0.4, 3]], ...both(k => [[BEAD, GOLD, [0, 2.3, k * 1.45], [0.1, 0.16, 0.1]], [BEAD, '#e2352c', [0.05, 1.32, k * 0.55], [0.17, 0.21, 0.17]]]),
]);
export const cage = () => bake([
  [BOX, '#a99db4', [0, 0.04, 0], [1.9, 0.08, 1.5]], ...both(k => [-1, 1].map(j => [CYL, '#5d5364', [k * 0.9, 0.55, j * 0.7], [0.08, 1.1, 0.08]])),
  ...both(k => [-0.6, -0.3, 0, 0.3, 0.6].map(x => [CYL, '#d9d2e0', [x, 0.55, k * 0.7], [0.035, 1.05, 0.035], undefined, 0.02])), ...both(k => [-0.35, 0, 0.35].map(z => [CYL, '#d9d2e0', [k * 0.9, 0.55, z], [0.035, 1.05, 0.035], undefined, 0.02])),
  ...both(k => [[BOX, '#5d5364', [0, 1.12, k * 0.7], [1.98, 0.11, 0.13]], [BOX, '#5d5364', [k * 0.9, 1.12, 0], [0.13, 0.11, 1.5]]]),
]);
export const bus = () => bake([
  [BOX, '#2f9f8f', [0, 0.62, 0], [2.1, 0.78, 0.86]], [BOX, '#fff3d6', [0, 1.05, 0], [2, 0.16, 0.82]], [BOX, '#ffc63a', [0, 0.36, 0], [2.14, 0.12, 0.9], undefined, 0], ...[-0.7, -0.23, 0.24, 0.71].map(x => [BOX, '#dff6ff', [x, 0.76, 0.44], [0.36, 0.3, 0.02], undefined, 0.015]),
  ...both(k => [-0.4, 0.4].map(z => [CYL, '#3f3340', [k * 0.62, 0.22, z], [0.22, 0.14, 0.22], [PI / 2, 0, 0]])), [BOX, '#c98a4e', [-0.35, 1.24, 0], [0.6, 0.26, 0.5]], [BOX, '#e2402f', [0.4, 1.22, 0.02], [0.4, 0.22, 0.42]],
]);
