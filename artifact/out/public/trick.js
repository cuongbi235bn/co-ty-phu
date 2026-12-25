// Hình 3D cho trò riêng của từng bản đồ (MAPS[...].trick): nước dâng ở Ba miền, tàu Shinkansen ở Nhật Bản,
// Robin Hood ở nước Anh, máy bay đóng dấu hộ chiếu ở World Tour, chim thần chở ra đảo vàng ở Cổ tích. Luật nằm ở game.js, world.js đưa vào các hàm dựng cảnh dùng chung.
import * as THREE from 'three';
import { BOARD, SPOTS, boardOf, tide } from './board.js';
import { TEAM, INK, GOLD, HALF, center, size, squareAt, layout } from './paint.js';
import { still, SPH, BEAD, CYL, CONE, BOX, HOOP, TUBE, TAPER, bake, both, around, toon, figure, pose, boat, canvasTexture } from './models.js';
import { torii, bullet } from './nhat.js';
import { plane } from './thegioi.js';
import { ISLE } from './cotich.js';
import { icon } from './ui.js';
import { sfx } from './sound.js';

const PI = Math.PI, TOP = 0.3;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = k => k * k * (3 - 2 * k), mod = (a, n) => ((a % n) + n) % n;
const thick = parts => parts.map(p => { p[5] = (p[5] ?? 0.02) && 0.03; return p; }); // phóng to thì viền cũng đậm lên

/* Ba miền: nước, lúa, Thủy Tinh và Sơn Tinh */
const WATER = 0.42; // mực nước lúc dâng hết
function flood(tiles, map) { // một khối nước liền cho cả miền, chỉ dựng vách ở mép ngoài
  const pos = [], uv = [], idx = [];
  const quad = (...list) => {
    const n = pos.length / 3;
    for (const [x, y, z] of list) { pos.push(x, y, z); uv.push(x / 2.6, (z - y) / 2.6); }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (const i of tiles) {
    const [x, z] = center(i), [w, d] = size(i), a = w / 2, b = d / 2;
    quad([x - a, 1, z - b], [x - a, 1, z + b], [x + a, 1, z + b], [x + a, 1, z - b]);
    for (const [u, v] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      if (tiles.includes(squareAt(x + u * (a + 0.1), z + v * (b + 0.1)))) continue;
      const half = v ? a : b, cx = x + u * a, cz = z + v * b, rx = v * half, rz = -u * half;
      quad([cx - rx, 1, cz - rz], [cx - rx, 0, cz - rz], [cx + rx, 0, cz + rz], [cx + rx, 1, cz + rz]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.52, depthWrite: false }));
  m.renderOrder = 3;
  return m;
}
const BLADE = new THREE.ConeGeometry(1, 1, 4);
const rice = tiles => bake(tiles.flatMap(i => { // bụi lúa chín quanh mép ô, chừa tên và giá
  const [x, z] = center(i), [w, d] = size(i), wide = w > d;
  return [[-1, -0.94], [-1, -0.5], [-1, 0.94], [1, -0.94], [1, -0.5], [1, 0.94]].flatMap(([a, b], n) => {
    const far = b * Math.sign(wide ? x : 1), px = x + (wide ? far * (w / 2 - 0.12) : a * (w / 2 - 0.12)), pz = z + (wide ? a * (d / 2 - 0.12) : far * (d / 2 - 0.12));
    return [...[-1, 0, 1].map(k => [BLADE, k ? '#58b04a' : '#7cc94f', [px + k * 0.11, 0.27, pz], [0.08, 0.56, 0.08], [0, n, k * -0.35], 0.018]), ...[-1, 1].map(k => [BEAD, GOLD, [px + k * 0.1, 0.6, pz], [0.09, 0.17, 0.09], [0, 0, k * -0.6], 0.02])];
  });
}));
const SEAT = { nam: [-7.4, 5.7], trung: [-7.2, -0.9], bac: [6.2, -6.4] }; // chỗ hai vị thần đứng, sát miền đang có chuyện

/* Nhật Bản: đường ray chạy trên khung bàn, mỗi cạnh một ga ở đúng ô điểm du lịch */
const EDGE = HALF + 0.5, BEND = 1.6, LINE = EDGE - BEND, ARC = PI / 2 * BEND, LAP = 4 * (2 * LINE + ARC), BED = 0.56, CARS = 4, GAP = 1.5;
function rail(s) { // s: quãng đường từ ga ở ô 5, đi cùng chiều quân cờ. Trả về [x, z, góc quay]
  const quarter = LAP / 4, q = Math.floor(mod(s, LAP) / quarter), u = mod(s, quarter), f = (u - LINE) / BEND;
  let x, z, hx, hz;
  if (u < LINE) [x, z, hx, hz] = [-u, EDGE, -1, 0];
  else if (u < LINE + ARC) [x, z, hx, hz] = [-LINE - BEND * Math.sin(f), LINE + BEND * Math.cos(f), -Math.cos(f), -Math.sin(f)];
  else [x, z, hx, hz] = [-EDGE, LINE - (u - LINE - ARC), 0, -1];
  for (let i = 0; i < q; i++) [x, z, hx, hz] = [-z, x, -hz, hx];
  return [x, z, Math.atan2(-hz, hx)];
}
class Track extends THREE.Curve {
  constructor(side) { super(); this.side = side; }
  getPoint(k, out = V()) { const [x, z, a] = rail(k * LAP); return out.set(x + Math.sin(a) * this.side, BED + 0.09, z + Math.cos(a) * this.side); }
}
function railway() {
  const g = new THREE.Group(), n = 220, bed = new THREE.InstancedMesh(new THREE.BoxGeometry(LAP / n + 0.05, 0.2, 0.64), toon({}), n), m = new THREE.Matrix4(), turn = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const [x, z, a] = rail(i * LAP / n);
    bed.setMatrixAt(i, m.compose(V(x, BED - 0.06, z), turn.setFromAxisAngle(V(0, 1, 0), a), V(1, 1, 1)));
    bed.setColorAt(i, new THREE.Color(i % 2 ? '#8a7f86' : '#d3c6ae'));
  }
  bed.receiveShadow = true; g.add(bed);
  for (const side of [-0.16, 0.16]) g.add(new THREE.Mesh(new THREE.TubeGeometry(new Track(side), 320, 0.035, 5, true), toon({ color: '#5d6478' })));
  SPOTS.forEach((_, q) => { for (const off of [-0.95, 0.95]) { const [x, z, a] = rail(q * LAP / 4 + off), t = bake(thick(torii(0, 0, 1.55, 0, '#e2402f', '#e2402f'))); t.position.set(x, 0.4, z); t.rotation.y = a + PI / 2; t.scale.set(1, 0.8, 2.6); g.add(t); } });
  return g;
}
function shinkansen() {
  const mid = () => [[BOX, '#fff', [0, 0.27, 0], [1.4, 0.34, 0.38]], [BOX, '#2f62c4', [0, 0.23, 0], [1.42, 0.07, 0.39], undefined, 0], [BOX, '#8d99a6', [0, 0.08, 0], [1.3, 0.07, 0.3], undefined, 0], ...[-0.48, -0.16, 0.16, 0.48].flatMap(x => both(k => [[BOX, '#3a4a6a', [x, 0.35, k * 0.192], [0.17, 0.09, 0.01], undefined, 0]]))];
  return Array.from({ length: CARS }, (_, i) => { const c = new THREE.Group(), body = bake(i % (CARS - 1) ? mid() : thick(bullet(2.2))); body.rotation.y = i === CARS - 1 ? PI : 0; body.scale.set(1, 1.3, 1.3); c.add(body); return c; });
}

/* Cổ tích: chim thần đầu quay về +z, hai cánh vỗ quanh vai */
function phoenix() {
  const root = new THREE.Group(), R = '#e8452f', Y = '#ffc63a', B = '#2f8fe0', G = '#2fae7a';
  root.add(bake([
    [SPH, R, [0, 0.5, 0], [0.36, 0.33, 0.52]], [SPH, '#ffe08a', [0, 0.43, 0.2], [0.27, 0.25, 0.34], undefined, 0], [TAPER, R, [0, 0.8, 0.42], [0.2, 0.46, 0.2], [0.35, 0, 0]], [SPH, R, [0, 1.06, 0.5], [0.24, 0.23, 0.24]],
    [CONE, '#ff8a1f', [0, 1.02, 0.78], [0.09, 0.26, 0.08], [PI / 2 + 0.15, 0, 0], 0.016], [CYL, Y, [0, 0.8, 0.43], [0.215, 0.08, 0.215], [0.35, 0, 0], 0.016],
    ...both(k => [[SPH, '#fff', [k * 0.13, 1.1, 0.67], [0.075, 0.085, 0.05], undefined, 0.012], [BEAD, INK, [k * 0.14, 1.1, 0.715], [0.04, 0.05, 0.02], undefined, 0], [CYL, '#ff8a1f', [k * 0.15, 0.1, 0.02], [0.03, 0.22, 0.03], undefined, 0.012], [SPH, '#ff8a1f', [k * 0.15, 0.02, 0.08], [0.07, 0.03, 0.11], undefined, 0.012]]),
    ...[-1, 0, 1].flatMap(k => [[SPH, [B, Y, G][k + 1], [k * 0.12, 1.38 - Math.abs(k) * 0.05, 0.36], [0.045, 0.19, 0.045], [-0.4, 0, k * -0.35], 0.014], [BEAD, '#fff3c0', [k * 0.17, 1.55 - Math.abs(k) * 0.06, 0.29], [0.055, 0.055, 0.055], undefined, 0.012]]),
    ...[-2, -1, 0, 1, 2].flatMap(k => { const c = [B, G, Y, G, B][k + 2], w = k * 0.24, l = 1.5 - Math.abs(k) * 0.14; return [[TUBE(0.075, [w * 0.3, 0.52, -0.36], [w, 0.72, -0.8], [w * 1.7, 0.56, -l]), c, [0, 0, 0], undefined, undefined, 0.02], [SPH, c, [w * 1.75, 0.53, -l - 0.08], [0.17, 0.055, 0.22], undefined, 0.02], [SPH, '#fff3c0', [w * 1.75, 0.57, -l - 0.08], [0.09, 0.04, 0.12], undefined, 0], [SPH, R, [w * 1.75, 0.6, -l - 0.08], [0.045, 0.03, 0.06], undefined, 0]]; }), // lông đuôi có mắt như công
  ]));
  root.wings = [-1, 1].map(k => {
    const w = new THREE.Group(); w.position.set(k * 0.26, 0.66, 0.06);
    w.add(bake([[SPH, R, [k * 0.36, 0, 0], [0.42, 0.075, 0.3]], [SPH, Y, [k * 0.34, 0.05, 0.06], [0.28, 0.05, 0.17], undefined, 0], ...[0, 1, 2, 3].map(i => [SPH, [B, G, Y, R][i], [k * (0.92 - i * 0.17), -0.01, -0.02 - i * 0.12], [0.34 - i * 0.03, 0.045, 0.1], [0, k * (0.15 + i * 0.28), 0], 0.018])]));
    root.add(w); return w;
  });
  return root;
}
const purseOf = () => bake([[SPH, '#c98a4e', [0, 0.02, 0], [0.34, 0.32, 0.28]], [TAPER, '#c98a4e', [0, 0.38, 0], [0.18, 0.2, 0.16]], [CYL, '#d8322c', [0, 0.29, 0], [0.16, 0.05, 0.15]], [CYL, GOLD, [0, 0.03, 0.27], [0.15, 0.05, 0.15], [PI / 2, 0, 0], 0.02], ...[-0.09, 0.09].map(x => [CYL, GOLD, [x, 0.5, 0], [0.1, 0.04, 0.1], [1, 0, x * 4], 0.016])]); // túi vàng, Robin Hood cũng đeo

/* Nước Anh: Robin Hood, dựng theo cùng khung với các con vật để dùng chung pose() */
function outlaw() {
  const root = new THREE.Group(), inn = new THREE.Group(), G = '#2f9450', D = '#1f6b3a', SKIN = '#ffd9b3', HAIR = '#a4572a', WOOD = '#7a4a2c';
  const head = bake([
    [SPH, SKIN, [0, 0, 0], [0.44, 0.41, 0.4]], [SPH, HAIR, [0, 0.05, -0.09], [0.47, 0.42, 0.38]], [HOOP(0.09, 0.018, PI), INK, [0, -0.13, 0.385], undefined, [0.1, 0, PI], 0], [CONE, HAIR, [0, -0.36, 0.3], [0.09, 0.16, 0.06], [PI, 0, 0], 0.014],
    ...both(k => [[SPH, HAIR, [k * 0.09, -0.09, 0.4], [0.1, 0.03, 0.03], [0, 0, k * -0.35], 0], [BEAD, '#ff8f8a', [k * 0.29, -0.09, 0.32], [0.07, 0.045, 0.03], [0, k * 0.6, 0], 0]]),
    [SPH, G, [0, 0.27, 0.03], [0.52, 0.09, 0.54], [0.12, 0, 0]], [CONE, G, [0, 0.27, 0.58], [0.2, 0.36, 0.07], [PI / 2, 0, 0]], [CONE, G, [0, 0.5, -0.12], [0.42, 0.5, 0.42], [-0.45, 0, 0]], [SPH, D, [0, 0.33, 0], [0.45, 0.05, 0.44], [0.05, 0, 0], 0],
    [SPH, '#e2402f', [0.4, 0.62, -0.14], [0.05, 0.36, 0.11], [-0.5, 0, -0.45]],
  ]);
  const eyes = bake(both(k => [[SPH, INK, [k * 0.16, 0.04, 0.37], [0.062, 0.09, 0.05], undefined, 0], [BEAD, '#fff', [k * 0.16 + 0.02, 0.075, 0.415], [0.024, 0.03, 0.012], undefined, 0]]));
  const arms = [-1, 1].map(k => { const a = bake([[SPH, G, [0, -0.14, 0], [0.1, 0.2, 0.1]], [BEAD, SKIN, [0, -0.32, 0], [0.075, 0.075, 0.075]]]); a.position.set(k * 0.33, 0.6, 0.05); return a; });
  head.position.y = 1.04; head.add(eyes);
  const sack = purseOf();
  sack.position.set(-0.56, 0.42, 0.12);
  inn.add(bake([
    [SPH, G, [0, 0.4, 0], [0.35, 0.36, 0.3]], [CYL, WOOD, [0, 0.33, 0], [0.355, 0.07, 0.305], undefined, 0.014], [BOX, GOLD, [0, 0.33, 0.31], [0.12, 0.1, 0.03], undefined, 0.012],
    ...around(9, (x, z, i, a) => [CONE, D, [x * 0.24, 0.62, z * 0.22], [0.1, 0.17, 0.05], [PI, a, 0], 0.014]), ...both(k => [[SPH, WOOD, [k * 0.17, 0.09, 0.05], [0.15, 0.1, 0.2]]]),
    [TAPER, WOOD, [0.2, 0.72, -0.34], [0.11, 0.5, 0.11], [0, 0, -0.35]], ...[-0.05, 0.03, 0.1].map(x => [CONE, '#fff', [0.32 + x, 1.06, -0.34], [0.045, 0.16, 0.03], [PI, 0, -0.35], 0.012]),
    [TUBE(0.035, [-0.42, 1.12, -0.36], [-0.68, 0.7, -0.38], [-0.62, 0.34, -0.38], [-0.2, 0.02, -0.36]), '#a8652f', [0, 0, 0], undefined, undefined, 0.016],
  ]), head, ...arms, sack);
  root.add(inn);
  return Object.assign(root, { inn, head, eyes, arms, sack, hold: 0, mood: 'idle', offset: 0.6, lean: -0.32 });
}
const den = i => { // chỗ Robin đứng: mép ngoài của ô, không giẫm lên quân cờ
  const [x, z] = center(i);
  if (i % 10 === 0) return V(x + 1.05, TOP, z + 1.05);
  const { stand: [sx], price: [, pz] } = layout(i), flat = size(i)[0] > size(i)[1];
  return flat ? V(sx - Math.sign(-x) * 0.42, TOP, pz) : V(x + 0.55, TOP, pz - 0.35);
};

export const CONTINENT = { wa: '#f6a51a', wau: '#2f7fe0', wmy: '#e2402f', wphi: '#4a3440', wuc: '#2c9f58' };

export function tricks({ scene, tokens, lane, tween, emit, pulse, light, shake, pop, follow, settle, coins, project, trail, watch }) {
  const groups = Object.fromEntries(['viet', 'nhat', 'anh', 'gioi', 'cotich'].map(id => { const g = new THREE.Group(); g.visible = false; scene.add(g); return [id, g]; }));
  const built = new Set();
  let now = null;
  const hop = (t, q, s1 = t.obj.scale.x) => { const p = t.obj.position.clone(), s = t.obj.scale.x; sfx('toss'); return tween(300, k => { t.obj.position.lerpVectors(p, q, k); t.obj.position.y += 4 * k * (1 - k) * 1.1; t.obj.scale.setScalar(s + (s1 - s) * k); }); };

  let label, bag = 0; // nhãn số vàng trong túi: túi của Robin Hood, túi nhặt trên đảo vàng
  const fill = n => { bag = n; label.replaceChildren(icon('v-tui'), n.toLocaleString('vi-VN')); };
  function tag() {
    if (label) return;
    label = document.createElement('div'); label.className = 'tui-vang'; label.hidden = true;
    document.getElementById('pops').before(label);
  }
  const stick = p => { const [x, y] = project(p); label.style.translate = `${x}px ${y}px`; };

  /* Ba miền */
  const lands = {}, gods = {};
  let wet = null, waves;
  function makeViet() {
    waves = canvasTexture(256, (c, w) => {
      c.fillStyle = '#4fbfe8'; c.fillRect(0, 0, w, w);
      c.fillStyle = '#74d3f2'; for (const [x, y, a, b] of [[50, 60, 60, 16], [190, 30, 46, 12], [150, 150, 70, 18], [30, 200, 44, 12], [220, 225, 40, 11]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); }
      c.strokeStyle = '#eafcff'; c.lineWidth = 6; c.lineCap = 'round';
      for (const [x, y] of [[20, 90], [120, 40], [180, 110], [60, 160], [160, 205]]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 15, y - 13, x + 30, y); c.quadraticCurveTo(x + 45, y + 13, x + 60, y); c.stroke(); }
    });
    waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
    for (const region of ['nam', 'trung', 'bac']) {
      const tiles = BOARD.flatMap((s, i) => (s.region === region ? [i] : [])), water = flood(tiles, waves), crop = rice(tiles);
      const rafts = [1, 4, 7].map((n, k) => { const b = boat(['#ffb52e', '#e2402f', '#7cc04f'][k]), i = tiles[n % tiles.length]; b.position.copy(den(i)); b.rotation.y = n; b.scale.setScalar(0.6); return b; });
      crop.position.y = TOP; water.position.y = TOP;
      groups.viet.add(water, crop, ...rafts);
      lands[region] = { tiles, water, crop, rafts, wet: 0, ripe: 0 };
    }
    gods.ngap = figure({ figure: 'rong', hat: 'vuongmien', back: 'khong' }, 1); gods.phusa = figure({ figure: 'voi', hat: 'canhchuon', back: 'khong' }, 3);
    for (const f of Object.values(gods)) { f.up = 0; f.mood = 'happy'; f.lean = -0.25; f.scale.setScalar(1.75); groups.viet.add(f); }
  }
  const slide = (o, key, to, ms, more = () => {}) => { const from = o[key]; if (from === to) return; if (!ms) { o[key] = to; return; } tween(ms, k => { o[key] = from + (to - from) * ease(k); more(k); }); };
  function sea(g, quiet) {
    const t = tide(g), key = `${t.region} ${t.state}`;
    if (wet === key) return;
    wet = key;
    const ms = quiet || still ? 0 : 1500;
    for (const [region, l] of Object.entries(lands)) {
      const mine = region === t.region, { tiles } = l;
      slide(l, 'wet', mine && t.state === 'ngap' ? 1 : 0, ms, () => { if (Math.random() < 0.5) { const [x, z] = center(tiles[Math.random() * tiles.length | 0]); emit(V(x, TOP + WATER, z), { n: 5, spread: 2.4, up: 3, life: 0.7, s: 0.26, g: -9, colors: ['#fff', '#8fe0f7', '#4fbfe8'], r: 1.2 }); } });
      slide(l, 'ripe', mine && t.state === 'phusa' ? 1 : 0, ms * 0.7);
    }
    for (const [state, f] of Object.entries(gods)) {
      const on = t.state === state;
      if (on) { const [x, z] = SEAT[t.region]; f.position.set(x, 0, z); }
      slide(f, 'up', on ? 1 : 0, ms * 0.6);
    }
    if (!ms || t.state === 'sap') return;
    const { tiles } = lands[t.region];
    if (t.state === 'ngap') { sfx('nuoc'); shake(0.35); } else { sfx('trong'); tiles.forEach((i, n) => setTimeout(light, n * 60, i, '#b6f07a', 900)); shake(0.2); }
  }
  function stepViet(t) {
    waves.offset.set(t * 0.03, Math.sin(t * 0.5) * 0.06);
    for (const l of Object.values(lands)) {
      l.water.visible = l.wet > 0.01; l.crop.visible = l.ripe > 0.01;
      l.water.scale.y = l.wet * (WATER + (still ? 0 : Math.sin(t * 1.7) * 0.03));
      l.crop.scale.y = l.ripe * (1 + (still ? 0 : Math.sin(t * 2.6) * 0.06));
      l.rafts.forEach((b, i) => { b.visible = l.wet > 0.3; b.position.y = TOP + l.water.scale.y - 0.05; b.rotation.z = still ? 0 : Math.sin(t * 1.5 + i * 2) * 0.09; });
    }
    for (const f of Object.values(gods)) { f.visible = f.up > 0.01; if (f.visible) { pose(f, t); f.position.y = -2.4 * (1 - f.up); } }
  }

  /* Nhật Bản */
  let cars, at = 0, busy = false;
  const park = () => cars.forEach((c, i) => { const [x, z, a] = rail(at - i * GAP); c.position.set(x, BED + 0.05, z); c.rotation.y = a; });
  function makeNhat() { cars = shinkansen(); groups.nhat.add(railway(), ...cars); park(); }
  async function train(id, to) { // tàu tới đón, quân cờ nhảy lên nóc toa thứ hai, chạy tới ga rồi nhảy xuống
    const t = tokens.get(id), [a, b] = [t.at, to].map(i => SPOTS.indexOf(i) * LAP / 4 + GAP), legs = mod(b - a, LAP) / (LAP / 4), seat = () => cars[1].position.clone().setY(BED + 0.63);
    busy = true; watch(id);
    const come = Math.min(mod(a - at, LAP), LAP / 3), s0 = a - come;
    sfx('chuong');
    await tween(700, k => { at = s0 + come * (1 - (1 - k) ** 3); park(); });
    const size0 = t.obj.scale.x;
    await hop(t, seat(), 0.72);
    sfx('rocket'); t.obj.mood = 'happy'; shake(0.25);
    await tween(700 + legs * 420, k => {
      at = a + legs * LAP / 4 * ease(k); park();
      t.obj.position.copy(seat()); t.obj.rotation.y = cars[1].rotation.y + PI / 2;
      trail(t.obj.position, t.team);
      const tail = cars[CARS - 1].position;
      emit(V(tail.x, BED + 0.3, tail.z), { n: 2, spread: 1.4, up: 0.8, life: 0.6, s: 0.4, g: 0.5, r: 0.2, colors: ['#fff', '#dff4ff', '#ffb7cf'] });
    });
    await hop(t, lane(to), size0);
    t.at = to; t.jail = false; t.obj.mood = 'idle'; busy = false;
    sfx('land'); pulse(lane(to), TEAM[t.team], 4.4, 620); light(to, TEAM[t.team], 700); shake(0.18); settle(); follow(null);
    await tween(260);
  }

  /* Nước Anh */
  let robin, home = 11;
  function makeAnh() {
    robin = outlaw(); robin.scale.setScalar(0.95); groups.anh.add(robin); tag();
  }
  async function robinTo(to, from, amount) {
    if (amount) { pop(`−${amount}`, from, 'minus'); coins(from, robin.position.clone().setY(1.1)).then(() => fill(bag + amount)); await tween(450); }
    robin.mood = 'run';
    for (let n = 0; home !== to; n++) {
      const next = (home + 1) % BOARD.length, a = robin.position.clone(), b = den(next), face = Math.atan2(b.x - a.x, b.z - a.z);
      await tween(150, k => { robin.position.lerpVectors(a, b, k); robin.position.y += 4 * k * (1 - k) * 0.6; robin.rotation.y = face; });
      home = next; sfx('hop', n + 2); emit(b, { n: 4, spread: 1.6, up: 1, life: 0.7, s: 0.22, g: -2, shape: 3, colors: ['#58b04a', '#8fd06f'] });
    }
    robin.mood = 'idle'; robin.rotation.y = 0; pulse(robin.position, '#2f9450', 3);
  }
  async function loot(id, n) {
    const them = robin.position.clone().setY(1.2);
    robin.mood = 'happy';
    if (n > 0) { sfx('home', 0.7); shake(0.3); pulse(robin.position, GOLD, 6, 700); fill(0); await Promise.all([coins(them, id), tween(160).then(() => coins(them, id)), tween(320).then(() => coins(them, id))]); }
    else { sfx('slip'); shake(0.2); pop(`−${-n}`, id, 'minus'); await coins(id, them, true); fill(bag - n); }
    robin.mood = 'idle';
  }
  function stepAnh(t) {
    pose(robin, t);
    robin.sack.scale.setScalar(0.7 + Math.min(0.9, bag / 500));
    stick(robin.position.clone().setY(TOP));
  }

  /* World Tour: máy bay lượn quanh bàn, có dấu mới thì sà xuống chỗ quân cờ */
  let jet, swoop = 0, target = V();
  function makeGioi() { jet = bake(thick(plane(2.5, '#e2402f'))); jet.rotation.order = 'YXZ'; groups.gioi.add(jet); }
  async function stamp(id, region, amount) {
    const p = tokens.get(id).obj.position, color = CONTINENT[region];
    target = p.clone(); sfx('flight', 0.8);
    await tween(620, k => { swoop = ease(k); });
    sfx('stamp'); shake(0.3); pulse(p, color, 5, 700); pop(`+${amount}`, id, 'plus');
    boardOf({ map: 'gioi' }).forEach((s, i) => { if (s.region === region) light(i, color, 900); });
    emit(p.clone().setY(1.5), { n: 26, spread: 4, up: 4, life: 1.1, s: 0.3, g: -6, colors: [color, '#fff', GOLD], shape: 2 });
    tween(900, k => { swoop = 1 - ease(k); });
  }
  const orbit = t => V(Math.sin(-t) * 7.4, 3.6 + Math.sin(t * 3) * 0.25, Math.cos(-t) * 6.4);
  function stepGioi(t, dt) {
    const w = still ? 0.6 : t * 0.32, p = orbit(w), q = orbit(w + 0.05), low = target.clone().setY(2.6);
    jet.position.lerpVectors(p, low, swoop);
    jet.rotation.set(0.35 * (1 - swoop), Math.atan2(-(q.z - p.z), q.x - p.x), 0);
    if (Math.random() < dt * 9) emit(jet.position.clone(), { n: 1, spread: 0.2, up: 0, life: 1.1, s: 0.3, g: 0.1, colors: ['#fff'] });
  }

  /* Cổ tích: chim thần chở quân ra đảo vàng. Ở trên đảo thì t.isle là true, còn t.at vẫn là ô điểm du lịch */
  const NEST = V(ISLE[0] - 1.2, TOP, ISLE[1] - 0.7), SAND = V(ISLE[0] + 0.15, TOP, ISLE[1] + 0.3), SEA = V(2.6, -0.2, -4.9), RIDE = 0.98;
  let bird, purse, flap = 0, trip = 0, bearer = null;
  function makeCotich() {
    bird = phoenix(); bird.scale.setScalar(1.15); purse = purseOf(); purse.visible = false;
    groups.cotich.add(bird, purse); perch(); tag();
  }
  const perch = () => { trip++; flap = 0; bird.position.copy(NEST); bird.rotation.set(0, 0.35, 0); };
  const saddle = () => bird.position.clone().setY(bird.position.y + RIDE);
  function soar(to, ms, high, t) { // bay vòng cung tới chỗ to, t là quân đang cưỡi
    const my = ++trip, a = bird.position.clone(), r0 = bird.rotation.y, d = Math.atan2(to.x - a.x, to.z - a.z) - r0, turn = Math.atan2(Math.sin(d), Math.cos(d));
    flap = 1;
    return tween(ms, k => {
      if (my !== trip) return; // chuyến sau đã cất cánh
      bird.position.lerpVectors(a, to, ease(k)); bird.position.y += 4 * k * (1 - k) * high; bird.rotation.y = r0 + turn * Math.min(1, k * 4);
      if (t) { t.obj.position.copy(saddle()); t.obj.rotation.y = bird.rotation.y; trail(t.obj.position, t.team); }
      if (Math.random() < 0.6) emit(bird.position.clone().setY(bird.position.y + 0.5), { n: 1, spread: 0.6, up: 0.2, life: 1, s: 0.26, g: -0.6, shape: 3, colors: ['#ffc63a', '#e8452f', '#2f8fe0', '#2fae7a'] });
    });
  }
  const load = n => { purse.scale.setScalar(0.55 + n * 0.14); purse.visible = n > 0; }; // nhặt càng nhiều túi càng phình
  const ashore = t => { t.isle = true; t.obj.position.copy(SAND); t.obj.rotation.y = 0; bearer = t; };
  async function island(id, act, amount, n) {
    const t = tokens.get(id), o = t.obj, dock = lane(t.at);
    if (act === 'nhat') {
      const s0 = purse.visible ? purse.scale.x : 0.4;
      purse.visible = true; sfx('coin', n); setTimeout(sfx, 130, 'coin', n + 2); pop(`+${amount.toLocaleString('vi-VN')}`, id, 'plus');
      emit(SAND.clone(), { n: 8 + n * 5, spread: 2.6, up: 4, life: 0.8, s: 0.3, g: -10, r: 0.5, colors: [GOLD, '#fff3b0', '#ff9d1f'], shape: 1 });
      await tween(440, k => { o.position.y = TOP + Math.abs(Math.sin(k * PI * 2)) * 0.35; purse.scale.setScalar(s0 + (0.55 + n * 0.14 - s0) * k + Math.sin(k * PI) * 0.15); });
      return fill(bag + amount);
    }
    watch(id);
    if (act === 'di') {
      fill(0); load(0); t.isle = true; sfx('chim');
      await soar(dock, 620, 2.2); await hop(t, saddle()); o.mood = 'happy';
      sfx('flight', 0.8); await soar(NEST.clone(), 820, 3, t);
      flap = 0; await hop(t, SAND.clone()); ashore(t); follow(id); o.mood = 'idle'; label.hidden = false; // điện thoại nhìn gần lại lúc đang cân nhắc
      return pulse(SAND, GOLD, 3.4, 500);
    }
    sfx('chim'); await hop(t, saddle()); label.hidden = true;
    if (act === 'roi') { // túi nặng quá, quân và vàng rơi tõm xuống biển
      await soar(SEA.clone().setY(1.7), 620, 1.2, t); sfx('slip'); o.mood = 'run';
      const a = o.position.clone();
      await tween(420, k => { o.position.lerpVectors(a, SEA, k * k); o.inn.rotation.z = still ? 0 : k * 5; });
      sfx('nuoc'); shake(0.4); purse.visible = false; pop(`−${amount.toLocaleString('vi-VN')}`, id, 'minus');
      for (const colors of [['#fff', '#8fe0f7', '#4fbfe8'], [GOLD, '#fff3b0']]) emit(SEA.clone().setY(TOP), { n: 26, spread: 4, up: 6, life: 1, s: 0.34, g: -11, r: 0.4, colors });
      pulse(SEA.clone().setY(TOP), '#ffffff', 4.4, 700); o.inn.rotation.z = 0;
      await tween(420); await soar(SEA.clone().setY(-0.7), 260, 0, t);
    }
    sfx('flight', 0.8); await soar(dock, 780, 2.8, t); await hop(t, dock);
    if (act === 've') { purse.visible = false; sfx('home', 0.7); pop(`+${amount.toLocaleString('vi-VN')}`, id, 'plus'); emit(dock.clone().setY(1.2), { n: 30, spread: 4.5, up: 4.5, life: 1, s: 0.32, g: -9, colors: [GOLD, '#fff3b0', '#ff9d1f'], shape: 1 }); }
    else sfx('land');
    t.isle = false; bearer = null; o.mood = 'idle'; pulse(dock, act === 've' ? GOLD : '#4fbfe8', 5, 650); shake(0.2); settle(); follow(null);
    soar(NEST.clone(), 1100, 3).then(() => { if (!bearer) perch(); });
    await tween(260);
  }
  function stepCotich(t) {
    const beat = still ? 0.2 : flap ? Math.sin(t * 13) * 0.75 : 0.32 + Math.sin(t * 2) * 0.06; // đậu thì khép cánh, bay thì vỗ
    bird.wings.forEach((w, i) => { const k = i ? 1 : -1; w.rotation.set(0, flap ? 0 : k * 0.95, k * (flap ? beat : beat - 0.95)); });
    if (bearer || purse.visible) { const p = bearer?.obj.position; if (p) purse.position.set(p.x + 0.62, p.y + 0.14, p.z + 0.12); }
    if (!label.hidden) stick(purse.position.clone().setY(TOP - 0.1));
  }

  const make = { viet: makeViet, nhat: makeNhat, anh: makeAnh, gioi: makeGioi, cotich: makeCotich }, step = { viet: stepViet, anh: stepAnh, gioi: stepGioi, cotich: stepCotich };
  return {
    train, robinTo, loot, stamp, island,
    show(map) { // bày trò của bản đồ lên bàn, về trạng thái đầu ván; null là phòng tắt trò
      if (map && !built.has(map)) { built.add(map); make[map](); }
      now = map; wet = null; swoop = 0;
      for (const [id, g] of Object.entries(groups)) g.visible = id === map;
      for (const l of Object.values(lands)) l.wet = l.ripe = 0;
      for (const f of Object.values(gods)) f.up = 0;
      if (label) { fill(0); label.hidden = true; }
      if (robin) { home = 11; robin.position.copy(den(home)); robin.rotation.y = 0; }
      if (bird) { perch(); load(0); bearer = null; }
    },
    sync(g, quiet) { // đặt mọi thứ đúng theo ván, quiet là không diễn
      if (now === 'viet') sea(g, quiet);
      if (now === 'anh') {
        label.hidden = robin.visible = false;
        if (!g.robin) return;
        label.hidden = false; robin.visible = true;
        if (home !== g.robin.pos) { home = g.robin.pos; robin.position.copy(den(home)); }
        fill(g.robin.bag);
      }
      if (now === 'cotich') {
        const id = g.khe?.n ? g.players[g.turn].id : null;
        for (const [who, t] of tokens) {
          if (who === id && !t.isle) { ashore(t); follow(id); } // vào lại ván lúc đang ở trên đảo
          if (who !== id && t.isle) { t.isle = false; bearer = null; perch(); settle(0); follow(null); }
        }
        load(g.khe?.n ?? 0); fill(g.khe?.bag ?? 0); label.hidden = !id;
      }
    },
    step(t, dt) {
      if (now === 'nhat' && !busy && !still) { at += dt * 2.4; park(); }
      step[now]?.(t, dt);
    },
  };
}
