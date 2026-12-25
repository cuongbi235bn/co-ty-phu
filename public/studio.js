// Phòng chụp: ảnh chân dung, ảnh món đồ trong cửa hàng, và phòng thử đồ 3D.
import * as THREE from 'three';
import { figure, gear, die, dressDie, pose, toon, still, robot } from './models.js';
import { landmark, shownMap } from './landmarks.js';
import { particles, trailOf } from './particles.js';
import { itemOf } from './shop.js';
import { CANH, paintCanh } from './canh.js';
import { point } from './ui.js';

const FOV = 24;
function lit(options) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, ...options }), s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 1.6);
  sun.position.set(-1.5, 4, 2.5);
  s.add(new THREE.HemisphereLight('#fff', '#ffdcb8', 2), sun);
  return { r, s, c: new THREE.PerspectiveCamera(FOV, 1, 0.1, 40) };
}
let photo;
function shoot(obj, from, at, size = 256) {
  photo ??= lit({ preserveDrawingBuffer: true });
  const { r, s, c } = photo;
  if (r.domElement.width !== size) r.setSize(size, size, false);
  c.position.copy(from); c.lookAt(at);
  s.add(obj); r.render(s, c); s.remove(obj);
  return r.domElement;
}
const pose3 = obj => shoot(obj, new THREE.Vector3(0.55, 1.5, 4.6), new THREE.Vector3(0.02, 1.08, 0));
export const person = (look, team) => pose3(figure(look, team));

const album = new Map();
const keep = (key, take, ...kind) => { if (!album.has(key)) album.set(key, take().toDataURL(...kind)); return album.get(key); };
export const portrait = (look, team) => keep(`${look.figure} ${look.hat} ${look.back} ${team}`, () => person(look, team));

export const machine = () => keep('may', () => pose3(robot()));

const plain = { hat: 'goc', back: 'khong' };
export function thumb({ id, slot }, look, team) {
  const body = slot === 'figure' ? id : id === 'goc' || id === 'khong' ? look.figure : null; // món mặc định thì chụp cả người
  return keep(body ? `${body} ${team}` : id, () => {
    let obj;
    if (slot === 'trail') {
      const fx = particles(obj = new THREE.Group(), 40), t = trailOf(itemOf(id));
      fx.scale(256, FOV);
      fx.emit(new THREE.Vector3(), { ...t, n: 16, spread: 2.4, up: 1.4, life: 2, r: 0.5, s: t.s * 1.2 }); fx.step(0.25);
      return shoot(obj, new THREE.Vector3(0, 0.6, 4.2), new THREE.Vector3(0, 0.2, 0));
    }
    if (body) obj = figure({ ...plain, figure: body }, team);
    else if (slot === 'dice') { obj = die(id); obj.rotation.set(0.1, 0.5, 0); } else obj = gear(id);
    return frame(obj, 2.2, 0.25, 0.42);
  });
}
function frame(obj, far, x, y) { // lùi máy vừa đủ để món đồ nằm gọn trong ảnh
  const box = new THREE.Box3().setFromObject(obj), at = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3()).length() * far;
  return shoot(obj, at.clone().add(new THREE.Vector3(x, y, 1).setLength(d)), at);
}
// Ảnh công trình của một ô: bare để in lên mặt ô, còn lại dùng trong thẻ đất
export const scenery = (i, bare) => frame(landmark(i, 5, -1, bare), bare ? 1.72 : 1.95, 0.12, 0.5);
export const sight = (i, n, map = shownMap) => keep(`o${map}${i} ${n}`, () => frame(landmark(i, n, -1, false, map), 2.15, 0.2, 0.62));

// Phông nền dưới dạng nền CSS. shape: 'wide' hoặc 'tall'. Phông mặc định và chỗ trống thì không có, style.css vẽ tia nắng
export const backdrop = (id, shape) => (Object.hasOwn(CANH, id) ? `--canh:url(${keep(`canh ${id} ${shape}`, () => paintCanh(id, shape, ([map, i]) => {
  const obj = landmark(i, 5, -1, true, map).body, box = new THREE.Box3().setFromObject(obj), at = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), d = size.length() * 2.4;
  return { img: shoot(obj, at.clone().add(new THREE.Vector3(0.1, 0.16, 1).setLength(d)), at, 640), v: 2 * d * Math.tan(FOV * Math.PI / 360), h: size.y };
}), 'image/jpeg', 0.9)})` : '');

/* Phòng thử đồ: kéo để xoay */
let room;
function open(canvas) {
  const { r, s, c } = lit({ canvas }), fx = particles(s, 200), pivot = new THREE.Group(), dice = [die('nga'), die('nga')];
  r.setPixelRatio(Math.min(2, devicePixelRatio));
  const base = (y, rad, h, color) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 56), toon({ color })); m.position.y = y; s.add(m); };
  base(-0.24, 1.2, 0.16, '#8a1c1c'); base(-0.12, 1.24, 0.1, '#ffc63a'); base(-0.035, 1.14, 0.07, '#ffedc4');
  dice.forEach((d, i) => { d.scale.setScalar(0.42); d.position.set(i ? 0.78 : -0.78, 0.26, 0.62); });
  s.add(pivot, ...dice);
  let f, slot, trail, spin = 0, grip = null, raf = 0, last = 0, hop = 0, size = '';
  canvas.onpointerdown = e => { [grip] = point(e); canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (grip !== null) { const [x] = point(e); spin += (x - grip) * 0.014; grip = x; } };
  canvas.onlostpointercapture = () => { grip = null; };
  function draw(now) {
    raf = 0;
    if (!canvas.closest('dialog').open) return;
    raf = requestAnimationFrame(draw);
    const w = canvas.clientWidth, h = canvas.clientHeight, t = now / 1000, dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!w || !h) return;
    if (size !== `${w} ${h}`) {
      size = `${w} ${h}`;
      r.setSize(w, h, false); fx.scale(h * r.getPixelRatio(), FOV);
      c.aspect = w / h; c.updateProjectionMatrix();
      const d = 6.6 * Math.max(1, 1.02 / c.aspect);
      c.position.set(0, d * 0.32, d); c.lookAt(0, 0.86, 0);
    }
    pivot.rotation.y = spin + (still ? 0 : Math.sin(t * 0.9) * 0.28);
    const run = slot === 'trail' && !still, k = t * 2.2 % 1;
    f.mood = run ? 'run' : 'idle';
    pose(f, t);
    f.position.y = run ? 4 * k * (1 - k) * 0.42 : 0;
    if (run && k < hop) fx.emit(new THREE.Vector3(0, 0.1, 0), { ...trail, r: 0.5 });
    hop = k;
    dice.forEach((d, i) => { d.visible = slot === 'dice'; if (!still) d.rotation.set(t * (i ? 0.8 : 0.6), t * (i ? -0.9 : 0.7), 0); });
    fx.step(dt); r.render(s, c);
  }
  return (look, team, on) => {
    if (slot !== on) spin = on === 'back' ? 2.5 : 0.35;
    slot = on; trail = trailOf(itemOf(look.trail));
    pivot.clear(); pivot.add(f = figure(look, team));
    dice.forEach(d => dressDie(d, look.dice));
    if (!raf) raf = requestAnimationFrame(draw);
  };
}
export function tryOn(canvas, look, team, slot) { (room ??= open(canvas))(look, team, slot); }
