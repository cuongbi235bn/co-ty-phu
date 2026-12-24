// Thế giới 3D: bàn cờ, quân cờ, xúc xắc, hạt hiệu ứng, chữ nổ và máy quay. Không biết luật chơi.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';
import { BOARD, boardOf, mapOf } from './board.js';
import { TEAM, INK, GOLD, HALF, L, center, size, squareAt, layout, isFlat, paintBoard, paintGround, paintDrum } from './paint.js';
import { still, toon, inkM, figure, pose, die, dressDie, canvasTexture, landscape, boat, lantern, gate, cage, bus } from './models.js';
import { landmark, landOf, airOf, shownMap, showMap, kept, stars, scaffold, hammer } from './landmarks.js';
import { nhat } from './nhat.js';
import { anh } from './anh.js';
import { gioi } from './thegioi.js';
import { tricks } from './trick.js';
import { particles, pulses, ribbon, trailOf } from './particles.js';
import { person, scenery } from './studio.js';
import { itemOf } from './shop.js';
import { tuner } from './quality.js';
import { sfx } from './sound.js';
import { stage, point, lettering, icon, star } from './ui.js';

const Q = Math.PI / 2, UP = new THREE.Vector3(0, 1, 0), TOP = 0.3, DRUM = 0.5;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const spot = (i, y = TOP) => { const [x, z] = center(i); return V(x, y, z); };
const lane = i => { const [x, z] = i % 10 ? layout(i).stand : center(i); return V(x, TOP, z); }; // đường đi của quân cờ, vòng ngoài các công trình

const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 300);
let W = 1, H = 1, R, table, print, printCanvas, tiles, dice = [], heroes, hangLantern, marks, hover, goal, ring, jail, festive = [], decor, trick, shown = [6, 6];
const medalMaps = [], tokens = new Map(), plots = BOARD.map(() => ({}));

function mesh(geo, mat, p = V(), parent = scene) {
  const o = new THREE.Mesh(geo, mat);
  o.position.copy(p); o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
function outline(o, k = 1.03) { const l = new THREE.Mesh(o.geometry, inkM); l.scale.setScalar(k); o.add(l); return o; }

/* Mặt bàn gỗ trải chiếu cói. Vân gỗ luôn nằm ngang màn hình, ở sảnh thì mép sau lộ ra để thấy cảnh biển */
const FLOOR = -1.68;
function buildTable() {
  const wood = canvasTexture(1024, (c, w) => {
    ['#a9703c', '#a26a38', '#af7641', '#a56d3a'].forEach((color, i) => {
      const y = i * w / 4;
      c.fillStyle = color; c.fillRect(0, y, w, w / 4);
      c.strokeStyle = '#834f29'; c.lineWidth = 3; c.globalAlpha = 0.4;
      for (let n = 1; n < 5; n++) { const g = y + n * w / 20 + (n * i % 3) * 6; c.beginPath(); c.moveTo(0, g); c.bezierCurveTo(w * 0.3, g - 14, w * 0.6, g + 16, w, g); c.stroke(); }
      c.globalAlpha = 1; c.fillStyle = '#6f3f20'; c.fillRect(0, y, w, 7); c.fillRect((i * 0.37 + 0.2) % 1 * w, y, 7, w / 4);
    });
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(7, 7);
  const straw = canvasTexture(1024, (c, w) => {
    c.fillStyle = '#f0dca2'; c.fillRect(0, 0, w, w);
    c.fillStyle = '#dcc07c'; for (let i = 0; i < w; i += 8) c.fillRect(0, i, w, 2);
    const band = (at, thick, color) => { c.strokeStyle = color; c.lineWidth = thick; c.strokeRect(at, at, w - 2 * at, w - 2 * at); };
    band(5, 10, INK); band(24, 22, '#c8402f'); band(66, 5, '#c8402f');
    c.fillStyle = '#2f8a63';
    for (let k = 0; k < 4; k++) { // hoa văn quả trám dọc bốn cạnh
      for (let x = 51; x < w - 50; x += 21.95) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 8, 50); c.lineTo(x, 60); c.lineTo(x - 8, 50); c.fill(); }
      c.translate(w, 0); c.rotate(Q);
    }
  });
  table = new THREE.Group(); scene.add(table);
  mesh(new THREE.PlaneGeometry(224, 224).rotateX(-Q), toon({ map: wood }), V(0, FLOOR, 112), table).castShadow = false;
  mesh(new THREE.BoxGeometry(224, 0.7, 0.8), toon({ color: '#8a4d26' }), V(0, FLOOR, 0), table);
  mesh(new THREE.BoxGeometry(224, 0.94, 1.04), inkM, V(0, FLOOR, 0), table).castShadow = false;
  mesh(new THREE.PlaneGeometry(31, 31).rotateX(-Q), toon({ map: straw }), V(0, FLOOR + 0.02, 0)).castShadow = false;
}

// Cảnh in trên mặt ô: vùng đất và ảnh biểu tượng, chụp một lần từ chính mô hình cấp 5
const views = {};
const viewOf = i => (views[shownMap + i] ??= { land: landOf(i), img: BOARD[i].house && canvasOf(scenery(i, true)) });
const canvasOf = img => { const c = document.createElement('canvas'); c.width = c.height = img.width; c.getContext('2d').drawImage(img, 0, 0); return c; };

/* Đồ bày riêng của từng bản đồ: sa bàn, thuyền, khay xúc xắc, cổng Xuất phát, xe ở góc, cảnh điểm du lịch. Dựng một lần rồi giữ lại */
const DECOR = {
  viet: { ground: paintGround, drum: paintDrum, land: landscape, gate, turn: Q, ride: bus, boats: () => [[boat('#ffb52e'), -1.6, 6.3, 0.5], [boat('#e2402f'), 0.2, 7.5, -0.35], [boat('#7cc04f'), 0.9, 4.2, 0.2]] },
  nhat, anh, gioi,
}, decors = {};
const at = (g, i, dx, dz, r = 0, s = 1, parent = scene) => { const [x, z] = center(i); g.position.set(x + dx, TOP, z + dz); g.rotation.y = r; g.scale.setScalar(s); parent.add(g); return g; };
function furnish({ land, boats, drum, gate, turn, ride }) {
  const root = new THREE.Group(), ground = land(), sights = [];
  ground.position.y = 0.06; root.add(ground);
  mesh(new THREE.CircleGeometry(2.42, 48).rotateX(-Q), toon({ map: canvasTexture(768, drum) }), V(0, DRUM, 0), root).castShadow = false;
  at(gate(), 0, 0, -0.78, turn, 0.66, root);
  BOARD.forEach((s, i) => { if (s.price && !s.house) root.add(sights[i] = raise(i, 1, null)); });
  return { root, sights, ride: at(ride(), 30, 0, -0.35, 0, 1.1, root), boats: boats().map(([b, x, z, a = 0, y = 0.12]) => { b.position.set(x, y, z); b.rotation.y = a; b.userData.y = y; root.add(b); return b; }) };
}
function spread(map, settings) { // bày bản đồ lên bàn và in lại mặt bàn
  showMap(map);
  if (decor) scene.remove(decor.root);
  decor = decors[map] ??= furnish(DECOR[map]);
  scene.add(decor.root);
  plots.forEach((p, i) => { p.sight = decor.sights[i]; });
  festive[1] = decor.ride;
  paintBoard(printCanvas, settings, viewOf, DECOR[map].ground); print.needsUpdate = true;
  trick.show(map);
}

/* Dựng bàn cờ */
function buildBoard() {
  const edge = HALF + 0.95, red = toon({ color: '#b5281f' }), gold = toon({ color: GOLD });
  outline(mesh(new RoundedBoxGeometry(edge * 2, 0.9, edge * 2, 3, 0.2), toon({ color: '#7c1a1b' }), V(0, -0.46, 0)), 1.006);
  outline(mesh(new RoundedBoxGeometry(edge * 2 - 0.5, 0.5, edge * 2 - 0.5, 2, 0.14), toon({ color: '#d99a2b' }), V(0, -1.1, 0)), 1.006);
  outline(mesh(new RoundedBoxGeometry(edge * 2 + 0.2, 0.36, edge * 2 + 0.2, 2, 0.16), toon({ color: '#5b1418' }), V(0, -1.5, 0)), 1.006);
  for (let s = 0; s < 4; s++) {
    const g = new THREE.Group(); g.rotation.y = s * Q; scene.add(g);
    mesh(new THREE.BoxGeometry(edge * 2 - 0.9, 0.42, 0.78), red, V(0, 0.2, HALF + 0.5), g);
    mesh(new THREE.BoxGeometry(edge * 2 - 1.9, 0.03, 0.09), gold, V(0, 0.42, HALF + 0.5), g).castShadow = false;
    mesh(new THREE.BoxGeometry(2 * (HALF - L), 0.36, 0.1), gold, V(0, 0.17, HALF - L), g);
    outline(mesh(new RoundedBoxGeometry(1.06, 0.62, 1.06, 2, 0.1), gold, V(HALF + 0.5, 0.2, HALF + 0.5), g), 1.05);
    mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.05, 20), red, V(HALF + 0.5, 0.52, HALF + 0.5), g).castShadow = false;
  }
  // 40 ô: khối gạch đổi màu theo chủ, tranh in nằm lọt trong mặt gạch
  tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(1, TOP, 1, 2, 0.035).translate(0, TOP / 2, 0), toon({}), 40);
  tiles.receiveShadow = true;
  scene.add(tiles);
  const pos = [], uv = [], idx = [], m = new THREE.Matrix4();
  const quad = (x, z, w, d, y) => {
    const n = pos.length / 3;
    for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      const px = x + a * w / 2, pz = z + b * d / 2;
      pos.push(px, y, pz); uv.push((px + HALF) / (2 * HALF), 1 - (pz + HALF) / (2 * HALF));
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  BOARD.forEach((_, i) => {
    const [x, z] = center(i), [w, d] = size(i);
    tiles.setMatrixAt(i, m.compose(V(x, 0, z), new THREE.Quaternion(), V(w - 0.06, 1, d - 0.06)));
    tiles.setColorAt(i, new THREE.Color('#ffeec9'));
    quad(x, z, w - 0.24, d - 0.24, TOP + 0.004);
  });
  quad(0, 0, 2 * (HALF - L), 2 * (HALF - L), 0.06);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  printCanvas = document.createElement('canvas');
  printCanvas.width = printCanvas.height = Math.min(innerWidth < 800 ? 2048 : 3072, R.capabilities.maxTextureSize);
  print = new THREE.CanvasTexture(printCanvas);
  print.colorSpace = THREE.SRGBColorSpace; print.anisotropy = 8;
  mesh(geo, toon({ map: print })).castShadow = false;

  outline(mesh(new THREE.CylinderGeometry(2.5, 2.7, 0.44, 48), toon({ color: '#b4651f' }), V(0, 0.27, 0)), 1.02);

  jail = at(cage(), 10, -0.38, -0.55);
  const lamp = at(lantern(), 20, 0, -0.1, 0, 1.25); lamp.position.y = 1.4;
  festive = [lamp];

  dice = [0, 1].map(i => { const d = die('nga'); d.position.set(i ? 0.85 : -0.85, DRUM + 0.5, i ? -0.25 : 0.3); scene.add(d); return d; });

  heroes = new THREE.Group(); scene.add(heroes);
  heroes.rotation.y = 0.56;

  const frame = canvasTexture(256, (c, w) => {
    c.lineJoin = 'round';
    for (const [lw, color] of [[34, INK], [20, '#fff']]) { c.lineWidth = lw; c.strokeStyle = color; c.strokeRect(22, 22, w - 44, w - 44); }
  });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Q), sheet = color => new THREE.MeshBasicMaterial({ map: frame, color, transparent: true, depthWrite: false });
  marks = new THREE.InstancedMesh(plane, sheet('#ffd21f'), 40); marks.count = 0; marks.frustumCulled = false; scene.add(marks);
  hover = new THREE.Mesh(plane, sheet('#ffffff')); hover.visible = false; scene.add(hover);
  goal = new THREE.Mesh(plane, sheet('#ffffff')); goal.visible = false; goal.renderOrder = 4; scene.add(goal);
  ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 36).rotateX(-Q), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })); ring.visible = false; scene.add(ring);
  hangLantern = lantern(); hangLantern.visible = false; scene.add(hangLantern);
  trick = tricks({ scene, tokens, lane, tween, emit, pulse, light, shake, pop, follow, settle, coins, project, watch: id => (phone() ? close(0, 0, 1.18) : follow(id)), trail: (p, team) => { if (loud()) scarf.add(p, team); } });
}

/* Hoạt ảnh. Tab ẩn thì trình duyệt ngừng vẽ, nên cho xong ngay để ván không treo */
const anims = new Set();
const ease = k => k * k * (3 - 2 * k);
export const tween = (ms, f = () => {}) => new Promise(done => {
  if (document.hidden) { f(1); return done(); }
  anims.add({ t0: performance.now(), ms, f, done });
});
function stepAnims(now) {
  for (const a of anims) {
    const k = Math.max(0, Math.min(1, (now - a.t0) / a.ms));
    a.f(k);
    if (k === 1) { anims.delete(a); a.done(); }
  }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const a of anims) { anims.delete(a); a.f(1); a.done(); } });

/* Hạt hiệu ứng */
const fx = particles(scene, 1200), CONFETTI = ['#e2402f', '#ffc63a', '#2f7fe0', '#2c9f58', '#ff8fb0', '#ffffff'];
const emit = (p, look) => { if (!document.hidden && !still) fx.emit(p, look); };
const puff = (p, n = 8) => emit(p, { n, spread: 2, up: 0.8, life: 0.6, s: 0.42, g: 1, r: 0.3 });
const sparks = (p, n = 14) => emit(p, { n, spread: 5, up: 4, life: 0.85, s: 0.7, g: -9, colors: [GOLD, '#fff', '#ff9d1f'], shape: 1 });
const confetti = (p, n = 50) => emit(p, { n, spread: 6, up: 7, life: 2, s: 0.3, g: -6, colors: CONFETTI, shape: 2, r: 0.4 });
export async function confettiRain() {
  for (let i = 0; i < 8; i++) { emit(V(rand(-9, 9), 10, rand(-8, 8)), { n: 55, spread: 4, up: 1, life: 2.4, s: 0.32, g: -5, colors: CONFETTI, shape: 2, r: 2 }); await tween(230); }
}

// Vòng sóng dưới chân, ô sáng lên, và dải ruy băng theo màu người chơi
const wave = canvasTexture(256, (c, w) => {
  c.translate(w / 2, w / 2); c.strokeStyle = '#fff';
  for (const [r, lw, dash] of [[110, 13, []], [92, 6, [15, 17]]]) { c.setLineDash(dash); c.lineWidth = lw; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
});
const lit = canvasTexture(128, (c, w) => { c.fillStyle = '#ffffff9c'; c.fillRect(0, 0, w, w); c.strokeStyle = '#fff'; c.lineWidth = 16; c.strokeRect(8, 8, w - 16, w - 16); });
const ground = pulses(scene), scarf = ribbon(scene, cam, TEAM.map(color => canvasTexture(128, (c, w) => {
  [color, color, '#fff', color, color].forEach((f, i) => { c.fillStyle = f; c.fillRect(i * w / 5, 0, w / 5 + 1, w); });
  c.globalCompositeOperation = 'destination-in';
  const g = c.createLinearGradient(0, 0, 0, w); g.addColorStop(0, '#fff'); g.addColorStop(1, '#fff0');
  c.fillStyle = g; c.fillRect(0, 0, w, w);
})));
const loud = () => !still && !document.hidden;
const pulse = (p, color, w = 2.6, ms) => { if (loud()) ground.emit(wave, V(p.x, (p.y || TOP) + 0.05, p.z), color, w, w, ms); };
export function light(i, color = '#fff', ms = 460) { const [w, d] = size(i); if (loud()) ground.emit(lit, spot(i, TOP + 0.03), color, w, d, ms, 0.12); }

/* Chữ nổ */
const pv = V();
function project(p) { pv.copy(p).project(cam); return [(pv.x + 1) / 2 * W, (1 - pv.y) / 2 * H]; }
export const screenOf = id => project(tokens.get(id).obj.position.clone().setY(1.6));
export function pop(text, where, cls = '') {
  if (document.hidden) return;
  const el = document.createElement('div'), box = document.getElementById('pops');
  const [x, y] = project(typeof where === 'object' ? where : tokens.has(where) ? tokens.get(where).obj.position.clone().setY(2.4) : V(0, 2.6, 0));
  el.className = `pop ${cls}`;
  if (cls === 'big') el.append(star('mat'));
  if (cls === 'plus' || cls === 'minus') el.append(icon('i-xu'));
  el.append(lettering(text));
  el.style.setProperty('--r', `${rand(-6, 6)}deg`);
  box.append(el);
  const half = el.offsetWidth / 2 + 12;
  el.style.left = `${Math.max(half, Math.min(W - half, x))}px`;
  el.style.top = `${Math.max(70, Math.min(H - 90, y))}px`;
  for (const old of box.querySelectorAll('.pop')) if (old !== el && Math.abs(old.offsetLeft - el.offsetLeft) < half && Math.abs(old.offsetTop - el.offsetTop) < 60) old.remove(); // chữ mới không đè lên chữ cũ
  setTimeout(() => el.remove(), 1500);
}

/* Quân cờ */
export function setHero(look) { // sảnh: nhân vật của bạn đứng trước, ba con khác đứng cùng
  const rest = ['trau', 'voi', 'vit', 'rua'].filter(id => id !== look.figure).slice(0, 3).map(id => ({ figure: id, hat: 'goc', back: 'khong' }));
  heroes.clear();
  [[-0.55, 1.3, 0.1], [-2.4, 0, 0.3], [2.75, 0, -0.3], [1.2, 0.9, -0.1]].forEach(([x, z, r], i) => {
    const f = figure(i ? rest[i - 1] : look, i);
    f.position.set(x, DRUM, z); f.rotation.y = r; f.scale.setScalar(i ? 2.1 : 2.5); f.mood = 'happy';
    heroes.add(f);
  });
}
function medal(look, team) {
  const img = person(look, team);
  return canvasTexture(256, (c, w) => {
    c.fillStyle = TEAM[team]; c.fillRect(0, 0, w, w);
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.4, 0, 7); c.fillStyle = '#fff4d6'; c.fill();
    c.lineWidth = 7; c.strokeStyle = INK; c.stroke();
    c.clip(); c.drawImage(img, w * 0.1, w * 0.13, w * 0.8, w * 0.8);
  });
}
const FULL = 0.95;
function stand(i, n, count, jailed) {
  const { x, z } = lane(i), wide = i % 10 === 0 ? 0.62 : isFlat(i) ? 0.36 : 0.42;
  if (jailed) return V(x - 0.38 + (n - (count - 1) / 2) * 0.5, TOP + 0.08, z - 0.55); // trong lồng
  if (i === 10) return V(x - 0.85 + n * 0.57, TOP, z + 0.85); // ghé thăm, đứng ngoài lồng
  if (i % 10) return V(x + (count > 1 ? (n % 2 ? wide : -wide) : 0), TOP, z + (count > 2 ? (n < 2 ? -0.12 : 0.55) : 0));
  if (count === 1) return V(x, TOP, z + 0.25);
  return V(x + (n % 2 ? wide : -wide), TOP, z + (count > 2 ? (n < 2 ? -0.35 : 0.65) : 0.25));
}
function settle(ms = 220) {
  const spots = new Map();
  for (const t of tokens.values()) if (t.obj.visible) { const key = `${t.at}${t.jail}`; spots.set(key, [...(spots.get(key) ?? []), t]); }
  for (const list of spots.values()) list.forEach((t, n) => {
    const from = t.obj.position.clone(), to = stand(t.at, n, list.length, t.jail), s0 = t.obj.scale.x, s1 = list.length > 1 || t.at === 10 ? 0.66 : FULL, r0 = t.obj.rotation.y;
    if (!ms) { t.obj.position.copy(to); t.obj.scale.setScalar(s1); t.obj.rotation.y = 0; return; }
    tween(ms, k => { t.obj.position.lerpVectors(from, to, ease(k)); t.obj.scale.setScalar(s0 + (s1 - s0) * k); t.obj.rotation.y = r0 * (1 - k); });
  });
}
export function seat(players, settings) {
  for (const t of tokens.values()) scene.remove(t.obj);
  tokens.clear();
  for (const p of players) {
    const obj = figure(p.look, p.token);
    medalMaps[p.token]?.dispose();
    medalMaps[p.token] = medal(p.look, p.token);
    obj.lean = -0.32; // ngả người ra sau để người nhìn từ trên xuống vẫn thấy mặt
    scene.add(obj);
    tokens.set(p.id, { obj, at: p.pos, team: p.token, jail: p.jail > 0, look: p.look });
  }
  spread(mapOf(settings), settings);
  festive.forEach(o => { o.visible = settings.festival; });
  plots.forEach((_, i) => own(i, { owner: null, houses: 0 }, null, true));
  settle(0);
}
export function clear(map = 'viet') { // rời ván: dọn quân, nhà và đèn để sảnh không còn dấu ván cũ. Phòng chờ thì bày sẵn bản đồ sắp chơi
  if (!tokens.size && map === shownMap) return;
  seat([], { festival: true, map });
  active(null); setMarks([]); setHover(-1);
  hangLantern.visible = false;
}
export function putTokens(players) {
  let moved = false;
  for (const p of players) {
    const t = tokens.get(p.id);
    if (t.at === p.pos && t.obj.visible !== p.dead && t.jail === p.jail > 0) continue;
    Object.assign(t, { at: p.pos, jail: p.jail > 0 }); t.obj.visible = !p.dead; moved = true;
  }
  if (moved) settle();
}
const squash = (o, k) => { const y = 1 - 0.28 * k; o.inn.scale.set(1 / Math.sqrt(y), y, 1 / Math.sqrt(y)); };
export async function walk(id, to) {
  const t = tokens.get(id), far = (to - t.at + 40) % 40, ms = Math.min(190, 1900 / (far || 1));
  t.obj.mood = 'run'; t.jail = false; follow(id); aim(to, TEAM[t.team]);
  for (let n = 0; t.at !== to; n++) {
    count(id, far - n);
    const a = t.obj.position.clone(), next = (t.at + 1) % 40, b = lane(next), s0 = t.obj.scale.x;
    const r0 = t.obj.rotation.y, turn = Math.atan2(Math.sin(Math.atan2(b.x - a.x, b.z - a.z) - r0), Math.cos(Math.atan2(b.x - a.x, b.z - a.z) - r0));
    await tween(ms, k => {
      t.obj.position.lerpVectors(a, b, k); t.obj.position.y += 4 * k * (1 - k) * 0.75;
      t.obj.scale.setScalar(s0 + (FULL - s0) * k);
      t.obj.rotation.y = r0 + turn * Math.min(1, k * 2);
      squash(t.obj, k > 0.8 ? Math.sin((k - 0.8) * 5 * Math.PI) * 0.8 : -0.3 * Math.sin(Math.PI * k));
      if (loud()) scarf.add(t.obj.position, t.team);
    });
    t.at = next;
    sfx('hop', n); emit(b, trailOf(itemOf(t.look.trail))); light(next, TEAM[t.team]);
  }
  count(null); aim(-1); jolt(to); pulse(t.obj.position, TEAM[t.team], 4.2, 620); shake(0.1);
  t.obj.mood = 'idle'; t.obj.inn.scale.setScalar(1);
  sparks(t.obj.position, 5); settle(); follow(null);
  await tween(260);
}
export async function fly(id, to, jailed) { // bị bắt hoặc đi lùi: bay vòng cung tới thẳng ô đích
  const t = tokens.get(id), a = t.obj.position.clone(), b = lane(to);
  sfx('flight', 0.8); follow(id); t.obj.mood = 'run';
  await tween(780, k => {
    t.obj.position.lerpVectors(a, b, ease(k)); t.obj.position.y += 4 * k * (1 - k) * 4;
    t.obj.inn.rotation.y = still ? 0 : ease(k) * Math.PI * 4;
    if (loud()) scarf.add(t.obj.position, t.team);
    if (jailed && !still) jail.position.y = TOP + ease(Math.min(1, k * 1.6)) * 4;
  });
  t.obj.inn.rotation.y = 0; t.at = to; t.jail = jailed; t.obj.mood = 'idle';
  sfx('land'); puff(b, 14); pulse(b, TEAM[t.team], 4.6, 620); light(to, TEAM[t.team]); shake(0.35); settle();
  if (jailed) { // chuồng sập xuống
    await tween(150, k => { jail.position.y = TOP + (1 - k * k) * (still ? 0 : 4); });
    sfx('bonk'); shake(0.5); puff(b, 16); pop('VÀO TÙ!', id, 'bad');
  }
  follow(null);
  await tween(260);
}
export const whereIs = id => tokens.get(id).at;
export function mood(id, m) { const t = tokens.get(id); if (t) t.obj.mood = m; }
export function active(id) {
  ring.visible = tokens.has(id);
  ring.userData.id = id;
  if (ring.visible) ring.material.color.set(TEAM[tokens.get(id).team]);
}
export async function bust(id) {
  const { obj } = tokens.get(id);
  sfx('slip'); pop('PHÁ SẢN!', id, 'bad'); puff(obj.position, 16); pulse(obj.position, '#c22735', 5, 700); shake(0.3);
  await tween(800, k => { obj.inn.rotation.z = ease(Math.min(1, k * 2)) * Q; if (k > 0.6) obj.position.y = TOP - (k - 0.6) * 4; });
  obj.visible = false; obj.inn.rotation.z = 0; settle();
}

/* Xúc xắc */
const FACE = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-Q, 0, 0], 5: [Q, 0, 0], 3: [0, 0, Q], 4: [0, 0, -Q] };
const faceUp = (n, a) => new THREE.Quaternion().setFromAxisAngle(UP, a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...FACE[n])));
export function setDice(pair) { shown = pair; dice.forEach((d, i) => d.quaternion.copy(faceUp(pair[i], i ? -0.35 : 0.3))); }
export async function rollDice(id, pair) {
  const start = held ? dice.map(d => d.position.clone()) : dice.map(() => tokens.get(id).obj.position.clone().setY(3)); // đang lắc trong tay thì ném luôn từ đó
  held = 0; shown = pair; close(0, 0, 0.78);
  const axis = dice.map(() => V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize()), spin = new THREE.Quaternion();
  const end = [V(-0.85, DRUM + 0.5, 0.3), V(0.85, DRUM + 0.5, -0.25)], q = pair.map((n, i) => faceUp(n, i ? -0.35 : 0.3));
  dice.forEach(d => dressDie(d, tokens.get(id).look.dice));
  sfx('dice', 0.85);
  await tween(780, k => dice.forEach((d, i) => {
    d.position.lerpVectors(start[i], end[i], 1 - (1 - k) ** 2);
    d.position.y = end[i].y + 3.2 * Math.abs(Math.cos(k * Math.PI * 2.5)) * (1 - k) ** 2;
    d.quaternion.multiplyQuaternions(spin.setFromAxisAngle(axis[i], (1 - k) ** 2 * 18), q[i]);
  }));
  const same = pair[0] === pair[1], { team } = tokens.get(id);
  end.forEach(p => { puff(p, 5); pulse(V(p.x, DRUM, p.z), same ? GOLD : TEAM[team], same ? 4.4 : 3, 520); });
  shake(same ? 0.3 : 0.14); follow(null);
  if (same) { sfx('six'); sparks(V(0, 1.4, 0), 26); }
  pop(same ? `Ra đôi ${pair[0]}!` : String(pair[0] + pair[1]), V(0, 2, 0), same ? 'big' : 'sum');
  await tween(same ? 420 : 240);
}

// Giữ nút đổ thì xúc xắc nhấc lên và lắc trên mặt trống, buông ra mới ném
let held = 0;
export function holdDice(on) {
  if (still || on === !!held) return;
  held = on ? performance.now() : 0;
  if (on) return close(0, 0, 0.78);
  const from = dice.map(d => [d.position.clone(), d.quaternion.clone()]); // buông ngoài nút thì đặt lại chỗ cũ
  follow(null);
  tween(240, k => { if (!held) dice.forEach((d, i) => { d.position.lerpVectors(from[i][0], V(i ? 0.85 : -0.85, DRUM + 0.5, i ? -0.25 : 0.3), ease(k)); d.quaternion.slerpQuaternions(from[i][1], faceUp(shown[i], i ? -0.35 : 0.3), ease(k)); }); });
}
function shakeDice(now) {
  const up = Math.min(1, (now - held) / 160), t = (now - held) / 1000 * 19;
  dice.forEach((d, i) => {
    d.position.set((i ? 0.7 : -0.7) + Math.sin(t) * 0.42, DRUM + 0.5 + up * (1.5 + Math.abs(Math.sin(t + i * 1.4)) * 0.6), Math.cos(t * 0.8) * 0.24);
    d.rotation.set(t * 0.9 + i, t * 0.6, t * (i ? -0.5 : 0.5));
  });
}

/* Đất và công trình */
const medalGeo = new THREE.CylinderGeometry(0.28, 0.31, 0.12, 28), medalTop = new THREE.CircleGeometry(0.26, 28).rotateX(-Q);
const drop = (o, y, big) => tween(420, k => { const b = k < 0.6 ? 1 - (k / 0.6) ** 2 : Math.sin((k - 0.6) / 0.4 * Math.PI) * 0.12; o.position.y = y + b * big; });
const standing = i => plots[i].house ?? plots[i].sight; // nhà xây lên, hoặc cảnh có sẵn ở điểm du lịch và tiện ích
function raise(i, n, team) { // đặt công trình cấp n vào khu đất của ô
  const { plot: [x, z], strip: [sx, sz] } = layout(i), flat = isFlat(i), root = new THREE.Group(), site = landmark(i, n, team);
  site.scale.setScalar(root.size = 1.12); site.position.set(x + (flat ? Math.sign(-x) * 0.15 : 0), TOP, z); // ô ngang thì lấn một chút vào sa bàn
  root.site = site; root.add(site);
  if (BOARD[i].house) { root.stars = stars(n, flat); root.stars.position.set(sx, TOP, sz); root.add(root.stars); }
  root.box = new THREE.Box3().setFromObject(site);
  scene.add(root);
  reveal(site);
  return root;
}
// Chỉ vẽ k khối đầu tiên của công trình, bỏ trống k là vẽ hết
const reveal = ({ body, live }, k) => {
  body.children.forEach((m, j) => m.geometry.setDrawRange(0, k === undefined ? Infinity : body.userData.cuts[k * 2 + j]));
  live.forEach(([o]) => { o.visible = k === undefined; });
};
const jolt = i => { const o = standing(i); if (o && !plots[i].job && !still) tween(520, k => { o.site.scale.y = o.size * (1 + Math.sin(k * Math.PI * 4) * 0.16 * (1 - k)); }); }; // có người ghé thì công trình nhún chào

/* Thợ xây: ba bản nhỏ của chính nhân vật chủ đất, đội mũ bảo hộ, gõ búa tới tấp quanh giàn giáo trong lúc công trình mọc từng khối */
const POST = [[-0.98, 0.24], [-0.4, 0.76], [0.44, 0.76], [0.98, -0.02]], part = (k, a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
async function construct(i, old, team, hurry) {
  const p = plots[i], job = p.job = {}, root = p.house, { site, size } = root, { x, z } = site.position, big = p.level === 5;
  const total = site.body.userData.cuts.length / 2 - 1, from = kept(i, old, p.level), tall = root.box.max.y - TOP, ms = big ? 2700 : 1800, near = W / H < 0.8 || phone();
  const { look } = [...tokens.values()].find(t => t.team === team), poles = scaffold();
  const crew = still ? [] : POST.slice(1).map((_, j) => { const f = figure({ figure: look.figure, hat: 'baoho', back: 'khong' }, team); f.arms[1].add(hammer()); f.arms[0].rotation.z = -0.7; f.rotation.order = 'YXZ'; f.offset = j; root.add(f); return f; });
  poles.position.set(x, TOP, z); root.add(poles); root.stars.visible = false;
  if (!followed && !held) close(x * 0.82, z * (z < 0 ? 0.98 : 0.78), near ? 0.42 : 0.5); // hàng xa bị hất lên mép trên nên ngắm sâu hơn
  let hit = -1;
  const work = k => {
    if (p.job !== job) return; // cấp sau đã khởi công, tốp thợ này nghỉ
    const u = hurry ? 0.1 + k * 0.9 : k, up = ease(part(u, 0, 0.1)), done = part(u, 0.08, 0.84), off = part(u, 0.84, 1), beat = done * ms * 0.0085;
    poles.scale.set(size, Math.max(0.01, up * (1 - ease(off)) * (tall + 0.1)), size); poles.visible = off < 1;
    if (done < 1) reveal(site, from + Math.floor((total - from) * done)); else reveal(site);
    site.scale.y = size * (done < 1 ? 1 + Math.sin(beat * Math.PI * 2) * 0.025 : 1 + Math.sin(off * Math.PI * 2) * 0.2 * (1 - off));
    if (done < 1 && Math.floor(beat) !== hit) {
      hit = Math.floor(beat); sfx('hammer', hit);
      const at = V(x + rand(-0.7, 0.7), TOP + rand(0.1, 0.2 + tall * done), z + rand(0.1, 0.6));
      emit(at, { n: 3, spread: 1.6, up: 1, life: 0.5, s: 0.36, g: 0.6, r: 0.15, colors: ['#fff', '#f4e2c0'] });
      emit(at, { n: 3, spread: 3, up: 3.4, life: 0.7, s: 0.2, g: -11, colors: ['#c9673f', '#e08a5c', '#e0b04e'], shape: 2 });
      if (hit % 3 === 0) emit(at, { n: 3, spread: 3, up: 2, life: 0.35, s: 0.3, g: -4, colors: [GOLD, '#fff'], shape: 1 });
    }
    crew.forEach((f, j) => { // làm vài nhát rồi nhảy sang chỗ khác
      const lap = done * (big ? 5 : 3) + j / 3, n = Math.floor(lap), go = ease(part(lap - n, 0.72, 1)), a = POST[(n + j) % 4], b = POST[(n + j + 1) % 4], over = 4 * go * (1 - go), swing = Math.abs(Math.sin(beat * Math.PI + j * 1.1));
      f.position.set(x + (a[0] + (b[0] - a[0]) * go) * size, TOP + (1 - up) * 2.4 + over * (Math.abs(a[0] - b[0]) > 1 ? tall + 0.5 : 0.35) + (off ? Math.abs(Math.sin(off * Math.PI * 2)) * 0.3 : (1 - swing) * 0.05), z + (a[1] + (b[1] - a[1]) * go) * size);
      f.rotation.y = off ? 0 : Math.atan2(x - f.position.x, z - f.position.z) * 0.75;
      f.rotation.x = off ? 0 : swing * 0.22;
      f.scale.setScalar(0.46 * up);
      f.arms[1].rotation.set(off ? 0 : -2.7 + swing * 1.8, 0, off ? 2.7 : 0.25); f.arms[0].rotation.z = off ? -2.7 : -0.7;
    });
  };
  if (!still) await tween(ms, work); else { reveal(site); poles.visible = false; }
  if (p.job !== job) return;
  p.job = null; root.stars.visible = true; drop(root.stars, TOP, 2.4);
  const head = V(x, TOP + tall + 0.5, z);
  sfx(big ? 'home' : 'double', 0.8); puff(V(x, 0.6, z), big ? 26 : 14); sparks(V(x, 0.9, z), big ? 30 : 14); light(i, TEAM[team], 700);
  pulse(V(x, TOP, z), TEAM[team], big ? 6.4 : 3.8, 620); shake(big ? 0.35 : 0.14);
  pop(big ? `${boardOf({ map: shownMap })[i].mark}!` : `Cấp ${p.level}!`, head, big ? 'big' : 'sum');
  if (big) for (let n = 0; n < 3; n++) setTimeout(() => confetti(head.clone().add(V(rand(-1, 1), 0, rand(-0.5, 0.5))), 45), n * 260);
  await tween(big ? 1100 : 520, k => crew.forEach((f, j) => { f.position.y = TOP + Math.abs(Math.sin(k * Math.PI * (big ? 5 : 2.5) + j)) * 0.3; f.scale.setScalar(0.46 * (1 - ease(part(k, 0.75, 1)))); }));
  crew.forEach(f => root.remove(f)); root.remove(poles);
  if (!followed) follow(null);
}

let crews = 0; // còn tốp thợ nào đang làm thì bảng thao tác tránh ra cho thấy công trình
function own(i, q, team, quiet) {
  const p = plots[i], [x, z] = center(i), mort = !!q.mort;
  if (p.team !== team) {
    p.team = team;
    if (p.medal) scene.remove(p.medal);
    p.medal = null;
    tiles.setColorAt(i, new THREE.Color(team === null ? '#ffeec9' : TEAM[team])); tiles.instanceColor.needsUpdate = true;
    if (team !== null) {
      const [mx, mz] = layout(i).price;
      p.medal = outline(mesh(medalGeo, toon({ color: TEAM[team] }), V(mx, TOP + 0.06, mz)), 1.1);
      const face = new THREE.Mesh(medalTop, new THREE.MeshBasicMaterial({ map: medalMaps[team] })); face.position.y = 0.07; p.medal.add(face);
      if (!quiet) { sfx('item'); sparks(V(mx, 0.8, mz), 14); confetti(V(x, 1, z), 24); light(i, TEAM[team], 700); jolt(i); drop(p.medal, TOP + 0.06, 3).then(() => pulse(V(mx, TOP, mz), TEAM[team], 2.6)); }
    }
    if (p.house) scene.remove(p.house);
    p.level = 0; p.house = p.job = null;
  }
  if (p.level !== q.houses) {
    const old = p.level, hurry = !!p.job;
    if (p.house) scene.remove(p.house);
    p.level = q.houses; p.job = null;
    p.house = q.houses ? raise(i, q.houses, team) : null;
    if (!quiet && q.houses > old) {
      crews++; document.body.classList.add('xay');
      construct(i, old, team, hurry).finally(() => { if (!--crews) document.body.classList.remove('xay'); });
    }
    else if (!quiet) { const { plot: [px, pz] } = layout(i); sfx('crack'); puff(V(px, 0.6, pz), 18); shake(0.12); }
  }
  if (p.mort !== mort) {
    p.mort = mort;
    if (p.veil) scene.remove(p.veil);
    p.veil = null;
    if (mort) {
      const [w, d] = size(i);
      p.veil = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.1, d - 0.1).rotateX(-Q), new THREE.MeshBasicMaterial({ color: '#3a2a33', transparent: true, opacity: 0.6, depthWrite: false }));
      p.veil.position.set(x, TOP + 0.012, z); scene.add(p.veil);
    }
  }
}
// Diễn trò riêng của bản đồ: đi tàu (người, ga), Robin Hood đi (ô, lấy của ai, bao nhiêu), gặp Robin (người, tiền), đóng dấu (người, châu, tiền)
export const train = (...a) => trick.train(...a), robinTo = (...a) => trick.robinTo(...a), loot = (...a) => trick.loot(...a), stamp = (...a) => trick.stamp(...a);
export function setLand(g, quiet) {
  trick.sync(g, quiet);
  for (const [i, q] of Object.entries(g.props)) own(+i, q, q.owner ? g.players.find(p => p.id === q.owner).token : null, quiet);
  const was = hangLantern.visible && hangLantern.userData.at;
  hangLantern.visible = g.festival !== null;
  if (g.festival !== null && was !== g.festival) {
    const p = spot(g.festival);
    hangLantern.userData.at = g.festival; hangLantern.position.set(p.x, 2.7, p.z);
    if (!quiet) { sfx('box', 1); light(g.festival, GOLD, 900); pulse(p, GOLD, 5.4, 700); pop('Lễ hội x2!', p.clone().setY(2.4), 'big'); confetti(p, 70); if (!still) tween(420, k => hangLantern.scale.setScalar(k < 0.7 ? 1.25 * ease(k / 0.7) : 1.25 - 0.25 * (k - 0.7) / 0.3)); }
  }
}
const coinGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.09, 18), coinM = toon({ color: GOLD });
export async function coins(from, to, lost) { // tiền bay từ người trả sang người nhận, null là ngân hàng ở giữa bàn, cũng nhận một điểm trên bàn
  const at = id => (id?.isVector3 ? id.clone() : tokens.has(id) ? tokens.get(id).obj.position.clone().setY(1.2) : V(0, 1, 0)), a = at(from), b = at(to);
  if (lost) sfx('no'); else if (to) sfx('item');
  await Promise.all([0, 1, 2, 3, 4].map(async i => {
    const o = outline(mesh(coinGeo, coinM, a), 1.14);
    await tween(420 + i * 70, k => {
      const u = Math.max(0, (k * (420 + i * 70) - i * 70) / 420);
      o.position.lerpVectors(a, b, ease(u)); o.position.y += 4 * u * (1 - u) * 2.2; o.rotation.set(u * 9, 0, u * 5);
    });
    scene.remove(o);
  }));
  emit(b, { n: 8, spread: 2, up: 2, life: 0.6, s: 0.5, colors: [GOLD, '#fff'], shape: 1 }); if (to) pulse(b.setY(TOP), GOLD, 2.6);
}

/* Ô được chọn */
function lay(m, i, k = 1) { const [x, z] = center(i), [w, d] = size(i); return m.compose(V(x, TOP + 0.02, z), new THREE.Quaternion(), V((w + 0.1) * k, 1, (d + 0.1) * k)); }
export function setMarks(list) { const m = new THREE.Matrix4(); marks.count = list.length; list.forEach((i, n) => marks.setMatrixAt(n, lay(m, i))); marks.instanceMatrix.needsUpdate = true; }
// Ô sắp tới nhấp nháy theo màu người đang đi, và số bước còn lại nổi trên đầu quân cờ
function aim(i, color) { goal.visible = i >= 0; if (i >= 0) { const [x, z] = center(i); goal.position.set(x, TOP + 0.028, z); goal.userData.size = size(i); goal.material.color.set(color); } }
let counted = null;
const stepsLeft = document.getElementById('stepsLeft');
function count(id, n) { counted = id; stepsLeft.hidden = !id; if (id) stepsLeft.replaceChildren(lettering(String(n))); }
export function setHover(i) { hover.visible = i >= 0; if (i >= 0) { const [x, z] = center(i), [w, d] = size(i); hover.position.set(x, TOP + 0.025, z); hover.scale.set(w + 0.1, 1, d + 0.1); } }

/* Máy quay */
const C = { az: 0.5, el: 0.6, d: 60, x: 0, y: 0, lx: 0, lz: 0, zoom: 1, taz: 0.5, tel: 0.6, td: 60, ox: 0, oy: 0, tx: 0, tz: 0, tzoom: 1, ra: 0, tra: 0, back: 21, tback: 21, shake: 0, m: { l: 16, r: 16, t: 16, b: 16 }, mode: 'home', placed: false };
const probe = new THREE.PerspectiveCamera(32, 1, 1, 300);
const box = r => [-1, 1].flatMap(x => [-1, 1].flatMap(z => [-1.4, 0.4].map(y => V(x * r, y, z * r))));
const CORNERS = box(HALF + 1).concat(V(-5.4, 4.4, -6.9), V(4.7, 4.1, -6.9)), TILES = box(HALF + 0.1).filter(v => v.y > 0);
const phone = () => Math.min(W, H) <= 560;
const orbit = (el, az, d) => [d * Math.cos(el) * Math.sin(az), d * Math.sin(el), d * Math.cos(el) * Math.cos(az)];
function bounds(d) {
  probe.aspect = W / H; probe.updateProjectionMatrix();
  probe.position.set(...orbit(C.tel, C.taz, d)); probe.lookAt(0, 0, 0); probe.updateMatrixWorld();
  const p = (C.mode === 'game' && phone() ? TILES : CORNERS).map(v => v.clone().project(probe)), xs = p.map(v => v.x), ys = p.map(v => v.y);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}
function fit() {
  const w = W, h = H, { l, r, t, b } = C.m;
  let lo = 26, hi = 260;
  for (let i = 0; i < 18; i++) {
    const d = (lo + hi) / 2, [x0, x1, y0, y1] = bounds(d);
    if (x1 - x0 <= 2 * (w - l - r) / w && y1 - y0 <= 2 * Math.max(140, h - t - b) / h) hi = d; else lo = d;
  }
  const [x0, x1, y0, y1] = bounds(hi);
  Object.assign(C, { td: hi, ox: (r - l) / 2 + (x0 + x1) * w / 4, oy: (b - t) / 2 - (y0 + y1) * h / 4 });
}
export function setView(mode, m) {
  if (!heroes) return; // xoay máy lúc bàn chưa dựng xong, dựng xong client sẽ gọi lại
  if (stage().w !== W || stage().h !== H) resize();
  if (C.placed && C.mode === mode && Object.keys(m).every(k => C.m[k] === m[k])) return;
  Object.assign(C, { mode, m, tx: 0, tz: 0, tzoom: 1 });
  const tall = W / H < 0.8;
  if (mode === 'home') Object.assign(C, { taz: tall ? 0.5 : 0.56, tel: tall ? 0.46 : 0.32, tzoom: tall ? 0.8 : 0.82 }); // nhìn thấp để cảnh vịnh lộ ra sau bàn
  else Object.assign(C, { taz: 0, tel: phone() ? 1.2 : tall ? 1.12 : 0.93 }); // màn thấp thì nhìn dốc hơn, bàn mới cao hết màn
  Object.assign(C, { tra: C.taz, tback: mode === 'home' ? 21 : 60 });
  heroes.visible = mode === 'home'; dice.forEach(d => { d.visible = mode !== 'home'; });
  fit();
  if (mode === 'home') { // đặt đường chân trời của tranh nền ngay trên mép bàn
    bounds(C.td * C.tzoom);
    document.body.style.setProperty('--edge', `${(1 - V(-C.tback * Math.sin(C.taz), FLOOR, -C.tback * Math.cos(C.taz)).project(probe).y) / 2 * H - C.oy}px`);
  }
  if (!C.placed || still) Object.assign(C, { placed: true, az: C.taz, el: C.tel, d: C.td, x: C.ox, y: C.oy, ra: C.tra, back: C.tback });
}
// Bãi cỏ giữa bàn nằm ở đâu trên màn lúc máy quay đứng yên: [trái, phải, mép dưới]
export function lawn() {
  bounds(C.td);
  const n = HALF - L, [a, b] = [-n, n].map(x => V(x, TOP, n).project(probe));
  return [(1 + a.x) / 2 * W - C.ox, (1 + b.x) / 2 * W - C.ox, (1 - a.y) / 2 * H - C.oy];
}
// Máy quay ghé theo quân đang đi. Màn điện thoại và màn dọc thì ô rất nhỏ nên ghé sát hơn.
let followed = null;
function close(tx, tz, tzoom) { if (!still) { followed = null; Object.assign(C, { tx, tz, tzoom }); } }
function follow(id) {
  if (still) return;
  followed = id;
  if (!id) setTimeout(() => { if (!followed && !held) Object.assign(C, { tx: 0, tz: 0, tzoom: 1 }); }, 700);
}
export const shake = k => { if (!still) C.shake = Math.max(C.shake, k); };

let drag = null, tapped = false;
function bindInput(cv, onTile) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(UP, -TOP), hit = V();
  const pick = e => {
    if (C.mode !== 'game') return -1;
    const [x, y] = point(e);
    ndc.set(x / W * 2 - 1, 1 - y / H * 2);
    ray.setFromCamera(ndc, cam);
    let best = -1, far = Infinity; // công trình cao che ô phía sau, nên bấm trúng nhà thì tính là ô của nhà đó
    plots.forEach((_, i) => { const o = standing(i), d = o && ray.ray.intersectBox(o.box, hit) ? hit.distanceTo(cam.position) : Infinity; if (d < far) { best = i; far = d; } });
    if (best >= 0) return best;
    return ray.ray.intersectPlane(ground, hit) ? squareAt(hit.x, hit.z) : -1;
  };
  cv.onpointerdown = e => { if (C.mode === 'game') { cv.setPointerCapture(e.pointerId); const [x, y] = point(e); drag = { x, y, moved: 0, az: C.taz, el: C.tel }; } };
  cv.onpointermove = e => {
    if (!drag) { const i = pick(e); setHover(i); cv.style.cursor = i >= 0 ? 'pointer' : 'grab'; return; }
    const [x, y] = point(e), dx = x - drag.x, dy = y - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    if (drag.moved > 8) { C.taz = drag.az - Math.max(-0.7, Math.min(0.7, dx * 0.004)); C.tel = Math.max(0.55, Math.min(1.45, drag.el + dy * 0.003)); }
  };
  cv.onpointerup = cv.onpointercancel = () => { // thả tay thì bàn quay về góc cũ để chữ luôn thẳng
    if (!drag) return;
    tapped = drag.moved <= 8;
    C.taz = drag.az; C.tel = drag.el; drag = null;
  };
  // Mở ô ở click chứ không ở pointerup, kẻo cú click theo sau rơi trúng nút Đóng vừa hiện ra
  cv.onclick = e => { const i = tapped ? pick(e) : -1; if (i >= 0) onTile(i); };
  cv.onpointerleave = () => setHover(-1);
}

/* Vòng vẽ */
let last = performance.now(), odd = false;
const quality = tuner(() => resize());
setInterval(() => { const now = performance.now(); if (now - last > 300) stepAnims(now); }, 120); // khung hình bị hãm thì ván vẫn chạy
function frame(now) {
  requestAnimationFrame(frame);
  quality.tick(now - last);
  const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
  last = now;
  stepAnims(now); trick.step(t, dt); fx.step(dt); ground.step(dt); scarf.step(now);
  if (held) shakeDice(now);
  for (const { obj } of tokens.values()) pose(obj, t);
  if (heroes.visible) {
    heroes.children.forEach(f => pose(f, t));
    if (Math.random() < dt * 5) emit(V(rand(-16, 14), rand(6, 13), rand(-12, 10)), { n: 1, spread: 1.6, up: -0.5, life: 6, s: 0.42, g: -0.9, shape: 3, colors: ['#ffd23f', '#ff9db8', '#fff3f6'] }); // cánh mai, cánh đào bay qua sảnh
  }
  if (!still) {
    decor.boats.forEach((b, i) => { b.position.y = b.userData.y + Math.sin(t * 1.6 + i * 2) * 0.035; b.rotation.z = Math.sin(t * 1.3 + i) * 0.05; });
    plots.forEach((p, i) => {
      const o = standing(i);
      if (!o) return;
      for (const [part, move] of o.site.live) move(part, t);
      if (p.level === 5 && !p.job && Math.random() < dt * 2.4) { const [ax, ay, az, look] = airOf(i), { x, z } = o.site.position; emit(V(x + ax * o.size, TOP + ay, z + az * o.size), { n: 1, spread: 0.8, up: 1.2, life: 1.2, s: 0.24, g: -0.8, r: 0.25, ...look }); }
    });
    festive[0].rotation.y = hangLantern.rotation.y = t * 0.6;
    if (hangLantern.visible) { hangLantern.position.y = 2.7 + Math.sin(t * 2) * 0.12; if (Math.random() < dt * 5) emit(hangLantern.position, { n: 1, spread: 1, up: 0.5, life: 1, s: 0.45, g: -0.6, colors: [GOLD, '#fff'], shape: 1, r: 0.8 }); }
  }
  marks.material.opacity = still ? 1 : 0.7 + Math.sin(t * 5) * 0.3;
  if (goal.visible) { const k = still ? 0.1 : 0.12 + Math.sin(t * 9) * 0.12; goal.scale.set(goal.userData.size[0] + k, 1, goal.userData.size[1] + k); }
  const me = tokens.get(ring.userData.id);
  if (ring.visible && me) { ring.position.copy(me.obj.position).setY(TOP + 0.03); ring.scale.setScalar(me.obj.scale.x * (1 + (still ? 0 : Math.sin(t * 5) * 0.07))); ring.visible = me.obj.visible; }
  if (followed) { const p = tokens.get(followed)?.obj.position; if (p) Object.assign(C, W / H < 0.8 || phone() ? { tx: p.x * 0.62, tz: p.z * 0.62, tzoom: 0.58 } : { tx: p.x * 0.16, tz: p.z * 0.16, tzoom: 0.91 }); }
  const k = 1 - Math.exp(-dt * (drag ? 16 : 5));
  for (const [a, b] of [['az', 'taz'], ['el', 'tel'], ['d', 'td'], ['x', 'ox'], ['y', 'oy'], ['lx', 'tx'], ['lz', 'tz'], ['zoom', 'tzoom'], ['ra', 'tra'], ['back', 'tback']]) C[a] += (C[b] - C[a]) * k;
  table.rotation.y = C.ra; table.position.set(-C.back * Math.sin(C.ra), 0, -C.back * Math.cos(C.ra));
  C.shake *= Math.exp(-dt * 7);
  const [px, py, pz] = orbit(C.el, C.az, C.d * C.zoom);
  cam.position.set(px + C.lx + rand(-C.shake, C.shake) / 2, py + rand(-C.shake, C.shake) / 2, pz + C.lz);
  cam.lookAt(C.lx, 0, C.lz);
  cam.setViewOffset(W, H, C.x, C.y, W, H);
  if (counted) { const [x, y] = project(tokens.get(counted).obj.position.clone().setY(tokens.get(counted).obj.position.y + 2.5)); stepsLeft.style.translate = `${x}px ${y}px`; }
  odd = !odd; R.shadowMap.needsUpdate = odd || anims.size > 0;
  R.render(scene, cam);
}
function resize() {
  const { w, h } = stage(); W = w; H = h;
  R.setPixelRatio(Math.min(devicePixelRatio, w * h > 2e6 ? 1.5 : 2) * quality.q); R.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix();
  fx.scale(h * R.getPixelRatio(), cam.fov);
  if (C.placed) fit();
}
export async function initWorld(cv, onTile, settled) {
  R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  scene.add(new THREE.HemisphereLight('#fffdf6', '#ffd9b0', 1.75));
  const sun = new THREE.DirectionalLight('#fff6e6', 1.6); sun.position.set(-9, 27, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 2, far: 70 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun);
  // Dịch shader lần đầu đứng hình hơn một giây. Cho máy dịch ngầm từ lúc intro còn chạy, bằng khối mẫu mang đủ loại vật liệu của bàn cờ.
  const demo = new THREE.Group(), geo = new THREE.BoxGeometry(), many = new THREE.InstancedMesh(geo, toon({}), 1);
  many.setColorAt(0, new THREE.Color());
  demo.add(many, ...[toon({}), toon({ vertexColors: true }), toon({ map: new THREE.Texture() }), inkM].map(m => new THREE.Mesh(geo, m)));
  scene.add(demo); R.compile(scene, cam); scene.remove(demo);
  await Promise.all([settled, document.fonts.load('800 40px Phudu', 'Hạ Long ề 0').catch(() => {})]); // thiếu phông thì vẫn vẽ bằng phông hệ thống
  buildTable(); buildBoard(); bindInput(cv, onTile); resize(); setDice([6, 6]);
  spread('viet', { festival: true });
  addEventListener('resize', () => { quality.reset(); resize(); });
  requestAnimationFrame(frame);
}
