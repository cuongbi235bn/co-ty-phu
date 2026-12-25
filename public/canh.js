// Phông nền sau lưng nhân vật. Trời, núi, nước vẽ bằng canvas; công trình là ảnh chụp mô hình 3D của chính ô đó trên bàn cờ, studio.js chụp rồi đưa vào.
// Đơn vị: cả tranh cao 100, gốc ở giữa đường chân trời. W là nửa bề ngang, T là phần trời, B là phần đất.
import { path, dot, at, around, seeded, INK } from './paint.js';

const lin = (c, y0, y1, colors) => { const g = c.createLinearGradient(0, y0, 0, y1); colors.forEach((k, i) => g.addColorStop(i / (colors.length - 1), k)); return g; };
const fill = (c, W, y0, y1, colors) => { c.fillStyle = lin(c, y0, y1, colors); c.fillRect(-W, y0, 2 * W, y1 - y0); };
function glow(c, x, y, r, color) { // color phải là #rrggbb
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, `${color}00`);
  c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
const strew = (n, seed, draw) => { const r = seeded(seed); for (let i = 0; i < n; i++) draw(r, i); };

/* Trời */
const sun = (c, x, y, r, color = '#fff3c4') => { at(c, x, y, 1, () => around(c, 14, () => path(c, `M0 0L-7-170H7z`, '#ffffff1f'))); glow(c, x, y, r * 3.2, color); dot(c, x, y, r, color); };
const moon = (c, x, y, r) => { glow(c, x, y, r * 3.4, '#fff0b8'); dot(c, x, y, r, '#fff6d6'); for (const [a, b, s] of [[-0.3, -0.25, 0.2], [0.35, 0.1, 0.26], [-0.15, 0.45, 0.14]]) dot(c, x + a * r, y + b * r, s * r, '#f0dca0'); };
const stars = (c, W, T, n, seed = 3) => strew(n, seed, r => dot(c, (r() * 2 - 1) * W, -T + r() * T * 0.75, 0.3 + r() * 0.5, '#fffbe0'));
const cloud = (c, color, ...list) => { for (const [x, y, s] of list) at(c, x, y, s / 100, () => { c.translate(-120, -60); path(c, 'M0 60Q4 40 34 42Q42 14 78 20Q96-8 136 2Q170 8 174 34Q206 26 216 48Q240 46 246 60Z', color); }); };
// Rặng núi chạy hết bề ngang. round: đỉnh tròn như núi đá vôi và đồi, không thì đỉnh nhọn
function ridge(c, W, h, step, color, seed, round) {
  const r = seeded(seed);
  let d = `M${-W - step} 3V0`;
  for (let x = -W - step * (0.3 + r() * 0.7); x < W + step; x += step) {
    const y = h * (0.5 + r() * 0.5);
    d += round ? `L${x} 0C${x + step * 0.08} ${-y * 1.3} ${x + step * 0.92} ${-y * 1.3} ${x + step} 0` : `L${x + step / 2} ${-y}L${x + step} ${-y * 0.35}`;
  }
  path(c, `${d}L${W + 2 * step} 3z`, color);
}
// Phố xa: nhà cao thấp, lit là màu cửa sổ sáng đèn
function city(c, W, h, color, lit, seed) {
  const r = seeded(seed);
  for (let x = -W; x < W;) {
    const w = 5 + r() * 7, y = h * (0.35 + r() * 0.65);
    c.fillStyle = color; c.fillRect(x, -y, w + 0.3, y + 2);
    if (lit) for (let a = x + 1.2; a < x + w - 1.4; a += 2.2) for (let b = -y + 2; b < -2; b += 3) if (r() < 0.55) { c.fillStyle = lit; c.fillRect(a, b, 1.1, 1.5); }
    x += w;
  }
}
const mist = (c, W, color, ...ys) => { for (const y of ys) { c.fillStyle = lin(c, y - 7, y + 7, [`${color}00`, `${color}c0`, `${color}00`]); c.fillRect(-W, y - 7, 2 * W, 14); } };

/* Đất và nước */
const ripples = (c, W, B, color, seed = 5) => { c.lineCap = 'round'; strew(26, seed, r => { const y = 2 + r() * (B - 3), l = 2 + y * 0.28; path(c, `M${(r() * 2 - 1) * W} ${y}q${l / 2} -.9 ${l} 0t${l} 0`, null, 0.4 + y * 0.018, color); }); };
const grass = (c, W, B, color, n = 60, seed = 9) => { c.lineCap = 'round'; strew(n, seed, r => { const x = (r() * 2 - 1) * W, y = 4 + r() * (B - 4), s = 1 + y * 0.07; path(c, `M${x} ${y}l${-s * 0.7} ${-s * 1.5}M${x} ${y}l${s * 0.2} ${-s * 1.9}M${x} ${y}l${s} ${-s * 1.3}`, null, 0.5, color); }); };
const blooms = (c, W, B, colors, n, seed = 11, from = 6) => strew(n, seed, (r, i) => { // hoa xếp từ xa tới gần, càng gần càng to
  const y = from + (B - from) * (i / n) ** 0.8, x = (r() * 2 - 1) * W, s = 0.7 + y * 0.055;
  path(c, `M${x} ${y}v${s * 2.4}`, null, 0.45, '#4f8f4a');
  at(c, x, y, s, () => { around(c, 5, () => dot(c, 0, -0.75, 0.62, colors[i % colors.length])); dot(c, 0, 0, 0.42, '#ffe27a'); });
});
const lotus = (c, x, y, s) => at(c, x, y, s, () => {
  path(c, 'M-9 3a9 2.600 0 1 0 18 0a9 2.600 0 1 0-18 0', '#3f9a68', 0.5);
  for (const [a, k] of [[-62, '#f58ab0'], [62, '#f58ab0'], [-34, '#ff9fc0'], [34, '#ff9fc0'], [0, '#ffc6da']]) { c.save(); c.rotate(a * Math.PI / 180); path(c, 'M0 2C-3.400-1-2.600-6 0-9C2.600-6 3.400-1 0 2z', k, 0.5); c.restore(); }
});

/* Đồ treo ở gần */
const lantern = (c, x, y, s, color) => {
  glow(c, x, y, s * 2.6, '#ffc25a');
  at(c, x, y, s / 10, () => {
    path(c, 'M0-19V-9', null, 0.9); path(c, 'M0 9V18M-1.800 9v6.500M1.800 9v6.500', null, 0.8, '#ffc63a');
    c.beginPath(); c.ellipse(0, 0, 9.5, 8, 0, 0, 7); c.fillStyle = color; c.fill(); c.strokeStyle = INK; c.lineWidth = 1; c.stroke();
    path(c, 'M-3.500-7.300C-7-3-7 3-3.500 7.300M3.500-7.300C7-3 7 3 3.500 7.300M0-8V8', null, 0.6, '#3a1a2270');
    path(c, 'M-4-9.500h8v2.200h-8zM-4 7.300h8v2.200h-8z', '#ffc63a', 0.8);
  });
};
function string(c, W, y, sag, n, size) { // một dây đèn lồng võng xuống giữa
  const colors = ['#e2402f', '#ffb52e', '#f07a9c', '#2fa58f', '#8a5fd0'], p = t => [-W * 1.05 + t * W * 2.1, y + 4 * sag * t * (1 - t)];
  path(c, `M${p(0)}Q0 ${y + 2 * sag} ${p(1)}`, null, 0.7);
  for (let i = 0; i < n; i++) { const [a, b] = p((i + 0.5) / n); lantern(c, a, b + size * 1.9, size, colors[i % 5]); }
}
const blossom = (c, x, y, s, color = '#ffb3cc') => at(c, x, y, s, () => { around(c, 5, () => path(c, 'M0 0C-.75-.3-.62-1-.18-1.050L0-.86 .18-1.050C.62-1 .75-.3 0 0z', color, 0.09, '#d9608c')); dot(c, 0, 0, 0.2, '#ffd34f'); });
const near = W => (W < 50 ? 0.62 : 1); // khung hẹp thì đồ treo ở góc phải nhỏ lại, kẻo che công trình
function branch(c, x, y, k, flip, seed) { // cành hoa anh đào chìa vào từ góc trên
  c.save(); c.translate(x, y); c.scale(k * flip, k); c.lineCap = 'round';
  for (const [w, color] of [[3.4, INK], [2.2, '#7a4a35']]) path(c, 'M-4-4C10 2 20 3 40 14M12 1C18 10 22 13 25 24M26 7C34 5 40 5 47 2', null, w, color);
  strew(34, seed, (r, i) => { const t = r(), [a, b] = [[t * 42 - 2, t * 15 - 3], [12 + t * 14, t * 25], [26 + t * 22, 7 - t * 5]][i % 3]; blossom(c, a + r() * 7 - 3.5, b + r() * 7 - 3.5, 2.6 + r() * 1.5, ['#ffb3cc', '#ffd0de', '#ff94b8'][i % 3]); });
  c.restore();
}
const petals = (c, W, T, B, color, n = 16, seed = 21) => strew(n, seed, r => at(c, (r() * 2 - 1) * W, -T * 0.7 + r() * (T * 0.7 + B * 0.8), 1 + r() * 0.9, () => { c.rotate(r() * 6); path(c, 'M0-1.500C1.300-.6 1.100.9 0 1.500C-1.100.9-1.300-.6 0-1.500z', color, 0.18, '#3a1a2250'); }));
const frond = (c, x, y, k, flip) => { // tàu dừa rủ từ góc trên
  c.save(); c.translate(x, y); c.scale(k * flip, k); c.lineCap = 'round';
  for (const a of [-0.35, 0.1, 0.55]) { c.save(); c.rotate(a); path(c, 'M0 0C12-5 28-3 40 9C36 7 34 8 33 10C31 5 28 5 27 8C25 3 22 3 21 6C18 1 15 1 14 4C10 0 5 0 0 0z', ['#2f8a52', '#3fa362', '#58b86a'][Math.round(a * 2 + 0.7)], 0.7); path(c, 'M1-.4C13-3.500 26-1 38 7.500', null, 0.5, '#1f6b45'); c.restore(); }
  c.restore();
};
const lamp = (c, x, y, k) => { glow(c, x, y - 37 * k, 17 * k, '#ffd77a'); at(c, x, y, k, () => { path(c, 'M-1.200 0V-31H1.200V0z', '#2f3a44', 0.7); path(c, 'M-3.500 1h7l-1.300-4h-4.400z', '#2f3a44', 0.7); path(c, 'M-3-31h6l1.700-9h-9.400z', '#ffe9a0', 0.8); path(c, 'M-5.500-40h11L0-45z', '#2f3a44', 0.8); }); };
const bird = (c, x, y, s, color = INK) => path(c, `M${x - 3 * s} ${y - s}q${1.7 * s} ${-1.4 * s} ${3 * s} ${s}q${1.3 * s} ${-2.4 * s} ${3 * s} ${-s}`, null, 0.55 * s, color);

/* o: [bản đồ, ô] của công trình. soi: có bóng nước.
   nho: thu nhỏ công trình cao quá khung. troi và dat là màu từ trên xuống; sau(c, W, T, B) vẽ phía sau công trình, truoc(...) vẽ đè phía trước. */
export const CANH = {
  halong: { o: ['viet', 34], soi: 1, troi: ['#3f9fd4', '#a5dfe9', '#fff1cd'], dat: ['#7fd8dc', '#2b9fb8', '#1c7f9c'],
    sau: (c, W, T) => { sun(c, W * 0.5, -T * 0.66, 6); cloud(c, '#ffffffd0', [-W * 0.1, -T * 0.78, 14], [W * 0.92, -T * 0.42, 11]); ridge(c, W, 24, 15, '#a9cfd0', 4, 1); ridge(c, W, 36, 21, '#74aea8', 8, 1); ridge(c, W, 13, 12, '#4c9488', 2, 1); },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#d8f6f4'); for (const [x, y, s] of [[0.16, 0.6, 1.1], [0.27, 0.7, 0.8], [0.72, 0.62, 1]]) bird(c, W * x, -T * y, s, '#fff'); } },
  hagiang: { o: ['viet', 21], troi: ['#4f9fdc', '#bfe3f2', '#f6f5e0'], dat: ['#a8cf7c', '#79b066', '#5f9a58'],
    sau: (c, W, T) => { sun(c, -W * 0.2, -T * 0.8, 5); cloud(c, '#fff', [W * 0.45, -T * 0.72, 15], [-W * 0.8, -T * 0.8, 10]); ridge(c, W, 46, 40, '#a3bfd6', 5); ridge(c, W, 34, 32, '#7ba3b0', 12); ridge(c, W, 20, 27, '#5f9a7c', 7); },
    truoc: (c, W, T, B) => blooms(c, W, B, ['#ff9dc4', '#f7c4dc', '#d86fa8', '#fff'], 130) },
  hanoi: { o: ['viet', 39], troi: ['#e8823c', '#ffc46a', '#fff0c0'], dat: ['#f0d9a4', '#dcb87c', '#c79a62'],
    sau: (c, W, T) => { sun(c, W * 0.42, -T * 0.42, 9, '#fff6cf'); cloud(c, '#fff3d6b0', [-W * 0.3, -T * 0.78, 13]); city(c, W, 18, '#e0a468', '', 6); ridge(c, W, 17, 18, '#d98a3c', 3, 1); ridge(c, W, 10, 13, '#c4652c', 9, 1); },
    truoc: (c, W, T, B) => { path(c, `M${-W} ${B * 0.45}H${W}M${-W} ${B * 0.8}H${W}`, null, 0.5, '#a8774a80'); for (let x = -5; x < 6; x++) path(c, `M${x * W * 0.12} 2L${x * W * 0.34} ${B}`, null, 0.5, '#a8774a80'); petals(c, W, T, B, '#ffb52e', 22, 4); petals(c, W, T, B, '#e2522f', 12, 17); } },
  hoian: { o: ['viet', 27], soi: 1, troi: ['#141a4a', '#4a2f78', '#d9688a'], dat: ['#5a3f86', '#2f2a68', '#1a1c4c'],
    sau: (c, W, T) => { stars(c, W, T, 46); moon(c, W * 0.55, -T * 0.42, 7); city(c, W, 15, '#33265e', '#ffcf6a', 4); },
    truoc: (c, W, T, B) => {
      ripples(c, W, B, '#ffb86a90');
      strew(13, 8, (r, i) => { const x = (r() * 2 - 1) * W, y = 6 + r() * (B - 10), s = 0.8 + y * 0.03; glow(c, x, y, 7 * s, '#ffb04a'); at(c, x, y, s, () => { path(c, 'M-3 1h6l-1.200 2h-3.600z', ['#ff8fb0', '#ffd15a', '#ff6a4d'][i % 3], 0.4); path(c, 'M0 1c-1.600-1.600-.6-2.600 0-4 .6 1.400 1.600 2.400 0 4z', '#fff3b0'); }); });
      string(c, W, -T + 1, T * 0.1, Math.round(W / 9), 5);
    } },
  hue: { o: ['viet', 26], soi: 1, troi: ['#5a3d94', '#c878b4', '#ffd9b4'], dat: ['#d9a3c4', '#8a6fb4', '#574a94'],
    sau: (c, W, T) => { sun(c, W * 0.5, -T * 0.26, 8, '#ffe9b8'); cloud(c, '#ffd3e0b0', [-W * 0.2, -T * 0.72, 15], [W * 0.7, -T * 0.66, 11]); ridge(c, W, 22, 46, '#a878b8', 6, 1); ridge(c, W, 13, 30, '#7a5a9c', 13, 1); },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#ffe3ee90'); lotus(c, W * 0.6, B * 0.42, 1.05); lotus(c, W * 0.86, B * 0.72, 1.4); lotus(c, -W * 0.82, B * 0.78, 1.3); lotus(c, -W * 0.45, B * 0.6, 0.9); } },
  chonoi: { o: ['viet', 9], soi: 1, troi: ['#f58a4a', '#ffc56e', '#fff0b8'], dat: ['#ffd58a', '#d9945a', '#a8683f'],
    sau: (c, W, T) => { sun(c, W * 0.4, -10, 12, '#fff3b0'); cloud(c, '#ffe6bcb0', [-W * 0.5, -T * 0.74, 14], [W * 0.75, -T * 0.6, 10]); ridge(c, W, 12, 17, '#c98a4e', 3, 1); ridge(c, W, 8, 11, '#8f7a45', 10, 1); },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#fff0c0b0'); for (const [x, y, s] of [[0.1, 0.62, 0.9], [0.2, 0.7, 1.1]]) bird(c, W * x, -T * y, s); frond(c, W * 1.02, -T - 2, near(W), -1); } },
  saigon: { o: ['viet', 37], troi: ['#272a68', '#b04a86', '#ffa869'], dat: ['#6a4a72', '#463560', '#2f2749'],
    sau: (c, W, T) => { stars(c, W, T * 0.6, 20); glow(c, 0, 0, W * 0.9, '#ffb06a'); city(c, W, 46, '#5c3f78', '#ffcf7a', 15); city(c, W, 28, '#3d2d5c', '#ffe08a', 23); },
    truoc: (c, W, T, B) => { c.lineCap = 'round'; for (const [y, k, n] of [[B * 0.42, '#ff5a4a', 7], [B * 0.62, '#ffe39a', 9], [B * 0.84, '#ff5a4a', 6]]) strew(n, Math.round(y * 7), r => { const x = (r() * 2 - 1) * W, l = 10 + r() * 16; path(c, `M${x} ${y}h${l}`, null, 1.1, `${k}b0`); glow(c, x + l, y, 3.4, k); }); } },

  phusi: { o: ['nhat', 35], troi: ['#3f94dc', '#a9dcf2', '#fff2ec'], dat: ['#a9d884', '#83bf6a', '#64a659'],
    sau: (c, W, T) => { cloud(c, '#fff', [W * 0.5, -T * 0.5, 17], [-W * 0.86, -T * 0.32, 12]); ridge(c, W, 14, 34, '#a8cfd6', 6, 1); ridge(c, W, 9, 15, '#f7b3cb', 3, 1); ridge(c, W, 5, 11, '#ff94b8', 8, 1); },
    truoc: (c, W, T, B) => { grass(c, W, B, '#4f8f4a', 40); branch(c, W + 2, -T - 1, near(W), -1, 5); petals(c, W, T, B, '#ffb3cc', 26); } },
  torii: { o: ['nhat', 21], soi: 1, troi: ['#c4323a', '#ff7f4a', '#ffd98a'], dat: ['#ffb56a', '#d9605a', '#8f3a5a'],
    sau: (c, W, T) => { glow(c, W * 0.42, -T * 0.4, 44, '#fff0b0'); dot(c, W * 0.42, -T * 0.4, 17, '#fff2c0'); cloud(c, '#ffd0a0a0', [W * 0.72, -T * 0.42, 14], [-W * 0.3, -T * 0.78, 12]); ridge(c, W, 17, 42, '#b04a5c', 6, 1); ridge(c, W, 9, 28, '#8a3450', 14, 1); },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#ffe6b0c0'); for (const [x, y, s] of [[0.1, 0.52, 1.3], [0.2, 0.62, 1], [0.03, 0.66, 0.8]]) bird(c, W * x, -T * y, s); } },
  dotonbori: { o: ['nhat', 29], soi: 1, troi: ['#120f38', '#45206e', '#b8407e'], dat: ['#5a2a78', '#2a1c58', '#15123c'],
    sau: (c, W, T) => {
      city(c, W, 52, '#2c1d58', '#ff9fd0', 5); city(c, W, 34, '#1d1644', '#8fe6ff', 12);
      strew(9, 6, (r, i) => { const x = (r() * 2 - 1) * W, y = -12 - r() * 32, k = ['#ff4f8b', '#3fe0ff', '#ffd23a', '#7dff9a'][i % 4]; glow(c, x, y, 11, k); c.beginPath(); c.roundRect(x - 2.6, y - 6, 5.2, 12, 1.2); c.fillStyle = '#1a1238'; c.fill(); c.strokeStyle = k; c.lineWidth = 0.9; c.stroke(); path(c, `M${x - 1.2} ${y - 3}h2.400M${x - 1.2} ${y}h2.400M${x - 1.2} ${y + 3}h2.400`, null, 0.8, k); });
    },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#ff7fc090', 5); ripples(c, W, B, '#6fe6ff80', 14); string(c, W, -T, T * 0.06, Math.round(W / 8), 4.4); } },

  bigben: { o: ['anh', 37], troi: ['#5f7f94', '#a9bfc4', '#f0e8cf'], dat: ['#a3a59c', '#7f857f', '#646c6a'],
    sau: (c, W, T) => { glow(c, W * 0.45, -T * 0.46, 34, '#fff3c8'); dot(c, W * 0.45, -T * 0.46, 7, '#fffbe6'); cloud(c, '#dfe6e4b0', [-W * 0.2, -T * 0.7, 17], [W * 0.7, -T * 0.56, 15]); city(c, W, 26, '#93a8ac', '', 9); mist(c, W, '#e6e8de', -9); city(c, W, 14, '#75898c', '#ffe6a0', 17); },
    truoc: (c, W, T, B) => { for (let y = B * 0.4, i = 0; y < B; y += 5, i++) for (let x = -W - 4 + (i % 2) * 5; x < W; x += 10) path(c, `M${x} ${y}q4.500-2.400 9 0`, null, 0.6, '#4f585870'); lamp(c, W * 0.62, B * 0.42, 1); lamp(c, W * 0.9, B * 0.2, 0.7); mist(c, W, '#eef0e6', 3); } },
  stonehenge: { o: ['anh', 5], troi: ['#6d86cc', '#f0a49a', '#ffe6a4'], dat: ['#b8cf6a', '#7fae58', '#5b9150'],
    sau: (c, W, T) => { sun(c, W * 0.3, -7, 10, '#fff4bc'); cloud(c, '#ffd9ccc0', [-W * 0.4, -T * 0.7, 16], [W * 0.8, -T * 0.6, 13]); ridge(c, W, 9, 54, '#a3b06a', 5, 1); },
    truoc: (c, W, T, B) => { grass(c, W, B, '#3f7a44', 90); blooms(c, W, B, ['#fff', '#e2402f'], 22, 31, 10); } },
  lochness: { o: ['anh', 35], soi: 1, troi: ['#12294a', '#3a7288', '#b4d9c8'], dat: ['#7fb8b4', '#2f6a7c', '#173f58'],
    sau: (c, W, T) => { stars(c, W, T, 30); moon(c, W * 0.5, -T * 0.6, 7); ridge(c, W, 36, 50, '#4f8590', 5); ridge(c, W, 22, 36, '#35656e', 11); mist(c, W, '#d3e8dc', -3); },
    truoc: (c, W, T, B) => { ripples(c, W, B, '#d3f0e4a0'); mist(c, W, '#d3e8dc', B * 0.2); } },

  giza: { o: ['gioi', 11], troi: ['#e8603a', '#ffa552', '#ffe49c'], dat: ['#f7cf84', '#e6ac5c', '#cf8a45'],
    sau: (c, W, T) => { sun(c, W * 0.44, -T * 0.34, 13, '#fff2b4'); path(c, `M${W * 0.5} 2L${W * 0.5 + 21} -20L${W * 0.5 + 42} 2z`, '#d98a4e'); path(c, `M${W * 0.5 + 21}-20L${W * 0.5 + 27} 2H${W * 0.5 + 42}z`, '#b86a3c'); ridge(c, W, 7, 48, '#eeb066', 6, 1); },
    truoc: (c, W, T, B) => { for (const [y, h, k] of [[B * 0.5, 6, '#efbd70'], [B * 0.8, 7, '#dd9f54']]) path(c, `M${-W} ${y}q${W / 2} ${-h} ${W} 0t${W} 0V${B}H${-W}z`, k, 0.4, '#a8652f70'); for (const [x, y, s] of [[0.08, 0.7, 1], [0.18, 0.64, 1.2]]) bird(c, W * x, -T * y, s); } },
  cucquang: { o: ['gioi', 14], troi: ['#07152f', '#0f3a56', '#2f7f86'], dat: ['#e3f3fa', '#b4d8ea', '#86b8d6'],
    sau: (c, W, T) => {
      stars(c, W, T, 60);
      for (const [y, h, k, s] of [[-T * 0.42, 26, '#4fe8a8', 2], [-T * 0.56, 30, '#5fd0f0', 7], [-T * 0.34, 20, '#b88af0', 12]]) for (let x = -W; x < W; x += 1.2) { const b = y + Math.sin(x * 0.07 + s) * 8 + Math.sin(x * 0.17 + s) * 3, u = h * (0.7 + 0.3 * Math.sin(x * 0.5 + s)); c.fillStyle = lin(c, b - u, b, [`${k}00`, `${k}70`, `${k}00`]); c.fillRect(x, b - u, 1.3, u); }
      ridge(c, W, 24, 34, '#4a7f9c', 5); ridge(c, W, 13, 24, '#8fbcd2', 9);
    },
    truoc: (c, W, T, B) => { path(c, `M${-W} ${B * 0.7}q${W * 0.5}-7 ${W} 0t${W} 0V${B}H${-W}z`, '#f3faff'); strew(34, 5, r => dot(c, (r() * 2 - 1) * W, -T + r() * 98, 0.5 + r() * 0.8, '#fff')); } },
  paris: { o: ['gioi', 37], troi: ['#7a68c4', '#f29abf', '#ffe0bc'], dat: ['#e8c8b4', '#c99fa4', '#a87f94'],
    sau: (c, W, T) => { sun(c, W * 0.36, -T * 0.3, 8, '#fff0c4'); cloud(c, '#ffe0ecc0', [-W * 0.1, -T * 0.76, 15], [W * 0.8, -T * 0.66, 13]); city(c, W, 24, '#c98ab4', '', 8); city(c, W, 15, '#a86f9f', '#ffe6a0', 19); },
    truoc: (c, W, T, B) => { blooms(c, W, B, ['#ff6f91', '#fff', '#c79af0'], 60, 7, B * 0.4); lamp(c, W * 0.74, B * 0.4, 0.95); petals(c, W, T, B, '#ff8fb5', 14); } },
  maldives: { o: ['gioi', 5], soi: 1, troi: ['#1f9fe0', '#8fdff0', '#f0fff4'], dat: ['#6fe6dc', '#2fc4cc', '#f5e2ac'],
    sau: (c, W, T) => { sun(c, W * 0.3, -T * 0.74, 6); cloud(c, '#fff', [W * 0.66, -T * 0.3, 16], [-W * 0.5, -T * 0.74, 12]); fill(c, W, -5, 1, ['#1f8fc4', '#3fb8d4']); },
    truoc: (c, W, T, B) => { ripples(c, W, B * 0.7, '#ffffffc0'); frond(c, W * 1.02, -T - 2, near(W), -1); } },

  cungtrang: { o: ['cotich', 37], nho: 0.8, troi: ['#1c1650', '#4a3a94', '#a889d0'], dat: ['#e6dcf0', '#b9a9d8', '#8a78b8'],
    sau: (c, W, T) => { stars(c, W, T, 60); const x = -W * 0.08; glow(c, x, -T * 0.42, 62, '#fff0b8'); dot(c, x, -T * 0.42, 27, '#fff4cc'); for (const [a, b, s] of [[-0.45, -0.35, 0.16], [0.45, 0.2, 0.2], [0.2, -0.55, 0.1], [-0.2, 0.55, 0.13]]) dot(c, x + a * 27, -T * 0.42 + b * 27, s * 27, '#f0dca0'); cloud(c, '#cdb8f0b0', [W * 0.6, -T * 0.62, 15], [-W * 0.84, -T * 0.3, 14]); ridge(c, W, 9, 36, '#8f7cc0', 4, 1); },
    truoc: (c, W, T, B) => { for (const [x, y, s] of [[0.5, 0.45, 5], [0.78, 0.72, 7], [-0.86, 0.7, 6], [0.2, 0.82, 4]]) { c.beginPath(); c.ellipse(W * x, B * y, s, s * 0.32, 0, 0, 7); c.fillStyle = '#7f6cae'; c.fill(); c.strokeStyle = '#5a4a88'; c.lineWidth = 0.5; c.stroke(); } petals(c, W, T, B, '#ffd35a', 26, 6); } },
  thuycung: { o: ['cotich', 29], troi: ['#0c4a8c', '#1f93bc', '#8fe6da'], dat: ['#f0e0ac', '#cdb884', '#8f9a86'],
    sau: (c, W, T) => {
      at(c, W * 0.1, -T - 10, 1, () => { for (const a of [-0.75, -0.42, -0.1, 0.24, 0.6]) { c.save(); c.rotate(a); path(c, 'M-2 0H2L12 130H-12z', '#ffffff1c'); c.restore(); } });
      ridge(c, W, 24, 26, '#2f86a8', 6, 1); ridge(c, W, 13, 17, '#256f94', 11, 1);
      strew(Math.round(W / 9), 5, (r, i) => { const x = (r() * 2 - 1) * W, s = 0.7 + r() * 0.7, k = ['#ff7f8f', '#ffb052', '#c98af0'][i % 3]; c.lineCap = 'round'; for (const [w, z] of [[3.6, INK], [2.4, k]]) path(c, `M${x} 2v${-11 * s}m0 ${5 * s}l${-5 * s} ${-5 * s}v${-4 * s}m${5 * s} ${6 * s}l${5 * s} ${-5 * s}v${-5 * s}`, null, w * s, z); });
    },
    truoc: (c, W, T, B) => {
      strew(Math.round(W / 8), 13, (r, i) => { const x = (r() * 2 - 1) * W, y = -T * (0.3 + r() * 0.55), s = (0.8 + r() * 0.7) * (r() < 0.5 ? 1 : -1); c.save(); c.translate(x, y); c.scale(s, Math.abs(s)); path(c, 'M-4 0C-2-3.200 3-3.200 5 0 3 3.200-2 3.200-4 0L-7.500-2.600V2.600z', ['#ff9a3a', '#ffe06a', '#ff7f9c'][i % 3], 0.7); dot(c, 3, -0.5, 0.55, INK); c.restore(); });
      strew(22, 17, r => { const x = (r() * 2 - 1) * W, y = B * 0.5 - r() * (T + B * 0.3), q = 0.6 + r() * 1.6; dot(c, x, y, q, '#ffffff40', 0.3, '#ffffffd0'); });
      for (const [x, k] of [[-0.95, 1.1], [-0.84, 0.8], [0.8, 0.9], [0.93, 1.3]]) at(c, W * x, B, k, () => { for (const [w, z] of [[4, INK], [2.8, '#3fae6a']]) path(c, 'M0 0C-6-9 6-16 0-26S4-38 1-44M5 0C10-8 2-14 7-24', null, w, z); });
    } },
  thiendinh: { o: ['cotich', 39], troi: ['#f08a4a', '#ffc96a', '#fff3cc'], dat: ['#fffaf0', '#ffe3c0', '#f7bf9a'],
    sau: (c, W, T) => { sun(c, -W * 0.1, -T * 0.5, 17, '#fff6cf'); cloud(c, '#fff3dcd0', [W * 0.55, -T * 0.6, 17], [-W * 0.86, -T * 0.52, 14], [W * 0.95, -T * 0.24, 15]); for (let i = -4; i < 5; i++) cloud(c, i % 2 ? '#ffd9a8' : '#ffe8c4', [i * W * 0.27, 1, 20 + (i & 3) * 4]); },
    truoc: (c, W, T, B) => { for (const [y, s, k] of [[B * 0.42, 15, '#fff'], [B * 0.74, 20, '#fff6e8'], [B * 1.02, 26, '#ffe9d0']]) { c.fillStyle = k; c.fillRect(-W, y - 0.4, 2 * W, B); for (let i = -3; i < 4; i++) cloud(c, k, [(i + (y > B ? 0.5 : 0) + (s === 20 ? 0.25 : 0)) * W * 0.4 + W * 0.12, y, s]); } for (const [x, y, s] of [[0.32, 0.72, 1.4], [0.5, 0.82, 1.1], [-0.72, 0.78, 1.2]]) bird(c, W * x, -T * y, s, '#fff'); } },
};

const LOOK = { wide: [660, 380, 60], tall: [480, 740, 50] }; // [rộng, cao, phần trời], theo khung ngang ở phòng chờ và khung dọc ở phòng thử đồ
// shoot([bản đồ, ô]) trả về ảnh công trình cùng số đo thật: v là cạnh ảnh, h là chiều cao công trình
export function paintCanh(id, shape, shoot) {
  const { o, soi, nho = 1, troi, dat, sau, truoc } = CANH[id], [w, h, T] = LOOK[shape], canvas = Object.assign(document.createElement('canvas'), { width: w, height: h }), c = canvas.getContext('2d');
  const k = h / 100, W = w / k / 2, B = 100 - T, wide = shape === 'wide', size = (wide ? 50 : 40) * nho, x = wide ? -W * 0.56 : 0, y = wide ? 13 : 7;
  c.setTransform(k, 0, 0, k, w / 2, T * k); c.lineJoin = 'round';
  fill(c, W, -T, 1, troi);
  sau(c, W, T, B);
  fill(c, W, 0, B, dat);
  const { img, v, h: tall } = shoot(o), s = v * size, up = tall * size / 2;
  if (soi) { c.save(); c.globalAlpha = 0.28; c.translate(x, y); c.scale(1, -0.7); c.drawImage(img, -s / 2, -s / 2 - up, s, s); c.restore(); }
  c.drawImage(img, x - s / 2, y - s / 2 - up, s, s);
  truoc(c, W, T, B);
  return canvas;
}
