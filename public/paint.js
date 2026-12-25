// Tranh in trên mặt bàn. Đơn vị vẽ trùng toạ độ x, z của bàn 3D, gốc ở giữa bàn.
import { BOARD, boardOf, squareName } from './board.js';

export const TEAM = ['#e2402f', '#2f7fe0', '#f6a51a', '#2c9f58', '#6a35b0', '#ff9fd0'];
export const GROUP = ['#9c5a33', '#55bde6', '#ea5c9f', '#f28a22', '#dc3b34', '#f6c51d', '#2f9f59', '#4b55c9'];
export const INK = '#3a1a22', GOLD = '#ffc63a', PAPER = '#fff8e6', EDGE = '#a89c92'; // EDGE: viền ô chưa có chủ, xám trung tính để không lẫn với màu người chơi nào
const TAU = Math.PI * 2;

/* Vị trí ô: ô 0 ở góc dưới bên phải, đi theo chiều kim đồng hồ */
export const W = 1.9, L = 3.3, HALF = L + 4.5 * W, MAT = 15.5; // MAT: nửa cạnh tấm trải, bàn cờ che tới 12.9 nên chỉ lộ vành ngoài
const side = i => Math.floor(i / 10);
export const INWARD = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function center(i) {
  const k = i % 10, a = k ? HALF - L - W * (k - 0.5) : HALF - L / 2, b = HALF - L / 2;
  return [[a, b], [-b, a], [-a, -b], [b, -a]][side(i)];
}
export const size = i => (i % 10 === 0 ? [L, L] : side(i) % 2 ? [L, W] : [W, L]);
// Chỗ đứng của quân thứ n khi có count quân chung một ô: tới bốn quân thì hai cột, đông hơn thì ba cột
export function foot(i, n, count, jailed) {
  const [x, z] = i % 10 ? layout(i).stand : center(i), many = count > 4, col = n % 3 - 1, row = Math.floor(n / 3);
  if (jailed) return many ? [x - 0.38 + col * 0.55, z - 0.83 + row * 0.56] : [x - 0.38 + (n - (count - 1) / 2) * 0.5, z - 0.55]; // trong lồng
  if (i === 10) return [many ? x + (n - (count - 1) / 2) * 0.5 : x - 0.85 + n * 0.57, z + 0.85]; // ghé thăm, đứng ngoài lồng
  if (many && isFlat(i)) return [x + (n % 2 ? 0.36 : -0.36), z + (Math.floor(n / 2) - 1) * 0.58]; // ô nằm ngang hẹp bề ngang nên hai cột ba hàng
  if (many) return i % 10 ? [x + col * 0.6, z - 0.12 + row * 0.62] : [x + col * 0.9, z - 0.35 + row];
  const wide = i % 10 === 0 ? 0.62 : isFlat(i) ? 0.36 : 0.42, side = n % 2 ? wide : -wide;
  if (i % 10) return [x + (count > 1 ? side : 0), z + (count > 2 ? (n < 2 ? -0.12 : 0.55) : 0)];
  return count === 1 ? [x, z + 0.25] : [x + side, z + (count > 2 ? (n < 2 ? -0.35 : 0.65) : 0.25)];
}
export function squareAt(x, z) {
  return BOARD.findIndex((_, i) => {
    const [cx, cz] = center(i), [w, d] = size(i);
    return Math.abs(x - cx) <= w / 2 && Math.abs(z - cz) <= d / 2;
  });
}
/* Bố cục một ô: cảnh có công trình, dải màu của bộ, rồi tên và giá. Ô dọc xếp từ trên xuống, ô ngang xếp từ phía sa bàn ra ngoài.
   plot và strip là [x, z, rộng, sâu]; stand là chỗ quân cờ đứng, price là chỗ ghi giá. */
export const isFlat = i => i % 10 > 0 && side(i) % 2 === 1;
export function layout(i) {
  const [x, z] = center(i), dir = INWARD[side(i)][0], out = x - dir * 0.89;
  return isFlat(i)
    ? { plot: [x + dir * 0.78, z, 1.5, 1.66], strip: [x - dir * 0.08, z, 0.22, 1.66], text: [out, z - 0.22, 1.22], price: [out, z + 0.6], stand: [out, z - 0.04] }
    : { plot: [x, z - 0.78, 1.66, 1.5], strip: [x, z + 0.09, 1.66, 0.24], text: [x, z + 0.72, 1.6], price: [x, z + 1.38], stand: [x, z + 0.62] };
}

/* Nét cơ bản */
export function path(c, d, fill, stroke = 0, color = INK) {
  const p = new Path2D(d);
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (stroke) { c.strokeStyle = color; c.lineWidth = stroke; c.stroke(p); }
}
export function dot(c, x, y, r, fill, stroke = 0, color = INK) {
  c.beginPath(); c.arc(x, y, r, 0, TAU);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = color; c.lineWidth = stroke; c.stroke(); }
}
export function at(c, x, y, s, draw) { c.save(); c.translate(x, y); c.scale(s, s); draw(); c.restore(); }
export function around(c, n, draw) { c.save(); for (let i = 0; i < n; i++) { draw(i); c.rotate(TAU / n); } c.restore(); }
// Chữ vẽ ở cỡ lớn rồi thu lại, vì trình duyệt dàn chữ dưới 1 px không chuẩn.
function text(c, str, x, y, s, color, maxW = 9) {
  at(c, x, y, 0.01, () => {
    c.font = `800 ${s * 108}px Phudu, system-ui, sans-serif`;
    const k = Math.min(1, maxW * 100 / c.measureText(str).width);
    c.scale(k, Math.sqrt(k)); // chữ dài thì bóp ngang là chính, thu cao ít thôi cho dễ đọc
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = color; c.fillText(str, 0, s * 37);
  });
}

/* Biểu tượng trên lưới 24 x 24 */
const ICON = {
  tax: c => { path(c, 'M5 2v20l2.300-1.800L9.700 22 12 20.200l2.300 1.800 2.400-1.800L19 22V2z', '#fff', 1.6); path(c, 'M8.500 7h7M8.500 11h7M8.500 15h4', null, 1.6, '#c98a4b'); },
  khiVan: c => { path(c, 'M6.500 2h11a1.500 1.500 0 0 1 1.500 1.500v17a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 20.500v-17A1.500 1.500 0 0 1 6.500 2z', '#e2352c', 1.6); path(c, 'M5 6c4 4.500 10 4.500 14 0', null, 1.4, '#ffd15a'); dot(c, 12, 13.500, 3, '#ffd15a', 1.2); path(c, 'M11 12.500h2v2h-2z', '#e2352c'); },
  vong: c => { path(c, 'M3 4v17M21 4v17', null, 2.4); path(c, 'M3 8c4 9 14 9 18 0-2 12-16 12-18 0z', '#f28a22', 1.4); },
  coi: c => { path(c, 'M3 9h12v3a6 6 0 1 1-10.500 4z', '#ffc63a', 1.6); path(c, 'M15 9h6v3h-6z', '#ffc63a', 1.6); dot(c, 10, 14.500, 2, INK); },
};
const icon = (c, name, x, z, s) => at(c, x - s / 2, z - s / 2, s / 24, () => ICON[name](c));

/* Hoa văn các bản đồ khác: [độ dài một nhịp, cách vẽ một nhịp] */
const MOTIF = {
  jbac: [0.46, (c, l) => { around(c, 6, () => path(c, 'M0 0V-.22M0-.14l-.06-.05M0-.14l.06-.05', null, 0.045, l)); }], // hoa tuyết
  jdong: [0.4, (c, l) => { for (const r of [0.2, 0.12]) path(c, `M${-r} .2a${r} ${r} 0 0 1 ${r * 2} 0`, null, 0.05, l); for (const x of [-0.2, 0.2]) path(c, `M${x - 0.2} .02a.2 .2 0 0 1 .4 0`, null, 0.05, l); }], // sóng xanh
  jtay: [0.44, (c, l) => { around(c, 5, () => dot(c, 0, -0.11, 0.085, l)); }], // hoa anh đào
  abac: [0.5, (c, l, d) => { c.fillStyle = d; c.fillRect(-0.25, -0.31, 0.24, 0.62); c.fillRect(-0.25, -0.12, 0.5, 0.24); path(c, 'M.12-.31V.31M-.25 .2H.25M-.25-.2H.25', null, 0.035, l); }], // vải len kẻ
  agiua: [0.44, (c, l, d) => { path(c, 'M0-.26L.2 0 0 .26-.2 0z', d); path(c, 'M-.22-.28L.22 .28M.22-.28L-.22 .28', null, 0.035, l); }], // quả trám
  anam: [0.62, (c, l, d) => { path(c, 'M-.31-.31h.24L.31 .31H.07z', d); path(c, 'M-.19-.31L.19 .31', null, 0.06, l); }], // sọc chéo
  wa: [0.42, (c, l) => path(c, 'M-.21 .15H.13V-.15H-.09V.03H.04', null, 0.05, l)],
  wau: [0.42, (c, l) => { path(c, 'M-.21 .2A.21 .3 0 0 1 .21 .2', null, 0.055, l); dot(c, 0, 0.1, 0.055, l); }],
  wmy: [0.4, (c, l, d) => { path(c, 'M-.2 .3v-.1h.07V.08h.07V-.06H.06V.08h.07V.2H.2v.1z', l); path(c, 'M-.2-.31h.4L0-.14z', d); }],
  wphi: [0.4, (c, l, d) => { path(c, 'M-.2 .12L0-.14.2 .12', null, 0.08, l); path(c, 'M-.2 .31L0 .1.2 .31z', d); }],
  cque: [0.46, (c, l, d) => { for (const y of [-0.16, 0.16]) path(c, `M-.23 ${y}H.23M0 ${y}V${y - 0.3}`, null, 0.05, d); around(c, 5, () => path(c, 'M0 0C-.09-.08-.07-.2 0-.25.07-.2.09-.08 0 0z', l)); }], // phên tre, lát khế
  crung: [0.44, (c, l, d) => { path(c, 'M0 .3C-.2 .1-.16-.16 0-.3.16-.16.2 .1 0 .3z', d); path(c, 'M0 .28V-.24M0 .1l.12-.12M0 .1l-.12-.12M0-.06l.09-.1M0-.06l-.09-.1', null, 0.045, l); }], // lá rừng
  cnuoc: [0.44, (c, l) => { path(c, 'M-.22 .22c.12 0 .2-.08.2-.18a.13 .13 0 1 0-.2 .1M.22 .22c-.1 0-.18-.04-.22-.1', null, 0.05, l); dot(c, 0.1, -0.2, 0.045, l); }], // sóng cuộn
  cdo: [0.44, (c, l, d) => { path(c, 'M-.2 .31V.02L0-.18 .2 .02V.31z', d); path(c, 'M-.22 .04C-.1 0-.06-.1 0-.24 .06-.1.1 0 .22 .04M-.1 .31V.12H.1V.31', null, 0.05, l); }], // mái đình
  ctroi: [0.5, (c, l) => { path(c, 'M-.2 .16a.1 .1 0 0 1 .03-.2.14 .14 0 0 1 .26-.06.11 .11 0 0 1 .1 .26z', l); dot(c, 0.2, -0.2, 0.035, l); }], // mây
  wuc: [0.4, (c, l) => { dot(c, 0, 0, 0.06, l); around(c, 8, () => dot(c, 0, -0.16, 0.032, l)); }],
};
/* Hoa văn từng miền trên dải màu: thổ cẩm, sóng biển, khăn rằn */
function pattern(c, region, w, h) {
  const light = 'rgba(255,255,255,.62)', dark = 'rgba(40,10,20,.2)';
  if (MOTIF[region]) {
    const [step, draw] = MOTIF[region];
    c.lineCap = 'round';
    for (let x = -w / 2 + step / 2; x < w / 2 + step; x += step) at(c, x, 0, 1, () => draw(c, light, dark));
    return;
  }
  if (region === 'bac') {
    for (let x = -w / 2; x < w / 2; x += 0.38) {
      path(c, `M${x} 0l.19-.17.19.17-.19.17z`, light);
      path(c, `M${x - 0.19} ${-h / 2}h.38l-.19.14zM${x - 0.19} ${h / 2}h.38l-.19-.14z`, dark);
    }
  } else if (region === 'trung') {
    c.lineCap = 'round';
    for (const y of [-0.12, 0.13]) for (let x = -w / 2; x < w / 2; x += 0.4) path(c, `M${x} ${y + 0.07}q.1-.17.2 0t.2 0`, null, 0.065, light);
  } else {
    c.fillStyle = dark;
    for (let x = -w / 2, i = 0; x < w / 2; x += 0.155, i++) for (let y = -h / 2, j = 0; y < h / 2; y += 0.155, j++) if ((i + j) % 2) c.fillRect(x, y, 0.155, 0.155);
    c.fillStyle = light;
    c.fillRect(-w / 2, -0.035, w, 0.07);
  }
}

const CORNER = { 0: ['#e2402f', '#fff3cf'], 10: ['#cfc4d6', INK], 20: ['#ffd257', INK], 30: ['#8fdccb', INK] };

/* Cảnh nền của từng vùng đất: trời trên, trời dưới, rặng xa, mặt đất */
const LAND = {
  nuoc: ['#5cc4e4', '#e2f8ee', '#4fae6d', '#46bfd2'], bien: ['#4fb6e8', '#fdf1c9', '#2aa5c4', '#f2dca0'], nui: ['#7dbbe6', '#eef8e6', '#5c9f86', '#9ccc62'],
  doi: ['#f59e5b', '#ffe9b4', '#5f9f74', '#d79a62'], pho: ['#ffb765', '#fff0c6', '#d98e63', '#ead9b2'],
  tuyet: ['#86bfea', '#f3f9ff', '#a4bfda', '#eef6fc'], samac: ['#ffab57', '#fff0c2', '#d99a5e', '#ecc987'], co: ['#83c3ea', '#f6fae2', '#5fa565', '#8fcb6b'],
};
function scene(c, land, w, h) {
  const [top, low, far, soil] = LAND[land], g = c.createLinearGradient(0, -h / 2, 0, h * 0.2), line = h * 0.16;
  g.addColorStop(0, top); g.addColorStop(1, low);
  c.fillStyle = g; c.fillRect(-w / 2, -h / 2, w, h);
  at(c, w * 0.2, -h * 0.16, 1, () => { around(c, 14, () => path(c, 'M0 0-.09-1.600h.18z', 'rgba(255,255,255,.3)')); dot(c, 0, 0, 0.2, '#fff6cf'); });
  for (const [x, y, s] of [[-w * 0.3, -h * 0.34, 1], [w * 0.36, -h * 0.4, 0.7]]) at(c, x, y, s, () => path(c, 'M-.24 .05a.09.09 0 0 1 .06-.15.13.13 0 0 1 .24-.03.1.1 0 0 1 .14.18z', '#fff'));
  if (land === 'bien') { c.fillStyle = far; c.fillRect(-w / 2, 0, w, h); path(c, `M${-w / 2} .1h.3M-.2 .06h.3M.3 .12h.3`, null, 0.025, '#d8f6f4'); }
  else path(c, land === 'nui' ? `M${-w / 2} ${line}V-.02L-.62-.2-.4 .02-.16-.3 .1-.02 .34-.24 .62 0 ${w / 2}-.14V${line}z` : land === 'pho' ? `M${-w / 2} ${line}V0h.16v-.12h.2v.1h.18v-.2h.16v.24h.2v-.14h.22v.1h.2v-.18H${w / 2}V${line}z` : `M${-w / 2} ${line}V-.02q.2-.16.42-.04.2-.18.44 0 .2-.14.42 0 .22-.14.5.02V${line}z`, far, 0.02, 'rgba(58,26,34,.35)');
  path(c, `M${-w / 2} ${line}q${w / 4}-.08 ${w / 2} 0t${w / 2} 0V${h / 2}H${-w / 2}z`, soil, 0.025, 'rgba(58,26,34,.4)');
  if (land === 'nuoc') path(c, `M-.6 .34h.24M-.05 .46h.22M.36 .3h.22`, null, 0.03, '#d8f6f4');
  if (land === 'nui' || land === 'doi') path(c, 'M-.6 .4l-.04-.08M-.6 .4l.04-.09M.5 .46l-.04-.08M.5 .46l.04-.09M.1 .52l-.04-.08M.1 .52l.04-.09', null, 0.025, '#5f8f46');
}
// Thành phố chưa xây chỉ là nét ký họa chì trên giấy, để nhà 3D và màu chủ đất nổi lên. luminosity lấy sáng tối của ảnh, bỏ hết màu
function sketch(c, img, w, h) {
  c.fillStyle = '#efe5d0'; c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'luminosity'; c.globalAlpha = 0.34; // nằm trong save và restore của paintTile
  c.drawImage(img, -0.85, -0.85, 1.7, 1.7);
}
// Ô thẻ và ô thuế: nắng quay sau một hình lớn
function poster(c, pic, w, h, [deep, light]) {
  c.fillStyle = deep; c.fillRect(-w / 2, -h / 2, w, h);
  around(c, 12, () => path(c, 'M0 0-.22-1.800h.44z', light));
  dot(c, 0, 0, 0.5, '#fff6da', 0.045);
  if (pic) icon(c, pic, 0, 0, 0.8);
  else { c.lineJoin = 'round'; at(c, 0, 0.01, 0.01, () => { c.font = '900 84px Phudu, system-ui, sans-serif'; c.textAlign = 'center'; c.lineWidth = 13; c.strokeStyle = INK; c.strokeText('?', 0, 30); c.fillStyle = '#ffb21f'; c.fillText('?', 0, 30); }); }
}
const POSTER = { coHoi: [null, ['#f08a22', '#ffa940']], khiVan: ['khiVan', ['#d93226', '#ee5a45']], tax: ['tax', ['#7d6a9c', '#9583b4']] };

function paintTile(c, i, settings, look) {
  const s = boardOf(settings)[i], [cx, cz] = center(i), [w, d] = size(i), name = squareName(i, settings);
  c.fillStyle = CORNER[i]?.[0] ?? { card: s.deck === 'coHoi' ? '#ffe3b0' : '#ffd9d0', tax: '#e9e0f1' }[s.type] ?? PAPER;
  c.fillRect(cx - w / 2, cz - d / 2, w, d);
  if (i % 10 === 0) {
    const [, color] = CORNER[i], pic = { 20: settings.festival ? null : 'vong', 30: settings.festival ? null : 'coi' }[i];
    if (pic) icon(c, pic, cx, cz - 0.42, 1.25);
    if (i === 0) { // mũi tên Xuất phát chỉ hướng đi
      path(c, `M${cx + 0.95} ${cz - 0.24}h-1.15v-.34l-.8.58.8.58v-.34h1.15z`, GOLD, 0.09);
      text(c, 'Nhận 200', cx, cz + 1.06, 0.4, GOLD);
    }
    text(c, name, cx, cz + (i ? 1.02 : 0.64), 0.52, color, w - 0.3);
    return;
  }
  const { plot: [px, pz, pw, ph], strip: [sx, sz, sw, sh], text: [tx, tz, max], price } = layout(i), flat = isFlat(i), cost = s.price ?? s.amount;
  c.save(); c.translate(px, pz); c.beginPath(); c.rect(-pw / 2, -ph / 2, pw, ph); c.clip();
  if (s.type === 'city') sketch(c, look(i).img, pw, ph); else if (s.price) scene(c, look(i).land, pw, ph); else poster(c, POSTER[s.deck ?? s.type][0], pw, ph, POSTER[s.deck ?? s.type][1]);
  c.restore();
  // dải màu của bộ có hoa văn miền, kẻ mực hai bên
  c.save(); c.translate(sx, sz); if (flat) c.rotate(Math.PI / 2);
  c.beginPath(); c.rect(-0.83, -0.12, 1.66, 0.24); c.clip();
  c.fillStyle = s.type === 'city' ? GROUP[s.group] : s.price ? '#8fd6cf' : POSTER[s.deck ?? s.type][1][0]; c.fillRect(-1, -0.2, 2, 0.4);
  if (s.region) { c.scale(0.4, 0.4); pattern(c, s.region, 4.4, 0.62); }
  c.restore();
  c.fillStyle = INK;
  if (flat) for (const k of [-1, 1]) c.fillRect(sx + k * sw / 2 - 0.02, sz - sh / 2, 0.04, sh); else for (const k of [-1, 1]) c.fillRect(sx - sw / 2, sz + k * sh / 2 - 0.02, sw, 0.04);
  // tên hai dòng, chữ ngắn thì một dòng
  const words = name.split(' '), lines = words.length < 2 || (!flat && name.length < 8 && s.type !== 'city') ? [name] : [words[0], words.slice(1).join(' ')], y = tz + (cost ? 0 : 0.24);
  lines.forEach((t, n) => text(c, t, tx, y + (n - (lines.length - 1) / 2) * 0.48, lines.length > 1 ? 0.5 : 0.62, INK, max));
  if (cost) text(c, cost, price[0], price[1], 0.34, '#a8502b');
}

/* Sa bàn giữa: ruộng bậc thang ở trên, sông chảy hình chữ S, đồng bằng ở dưới */
export const RIVER = [[-0.8, -8.8], [0.4, -6.1], [3.5, -4], [4.7, -0.7], [3.4, 2.7], [-0.6, 4.7], [-1.7, 6.6], [0.6, 8.8]];
export function river(c, grow, color, pts = RIVER) {
  // vẽ từng đoạn ngắn để lòng sông rộng dần về phía Nam
  const n = 90, p = t => {
    const f = t * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f)), u = f - i;
    const q = k => pts[Math.max(0, Math.min(pts.length - 1, i + k))];
    return [0, 1].map(j => 0.5 * (2 * q(0)[j] + (q(1)[j] - q(-1)[j]) * u + (2 * q(-1)[j] - 5 * q(0)[j] + 4 * q(1)[j] - q(2)[j]) * u * u + (3 * q(0)[j] - q(-1)[j] - 3 * q(1)[j] + q(2)[j]) * u ** 3));
  };
  c.lineCap = 'round'; c.strokeStyle = color;
  for (let i = 0; i < n; i++) {
    c.beginPath(); c.moveTo(...p(i / n)); c.lineTo(...p((i + 1) / n));
    c.lineWidth = 0.9 + 2.3 * (i / n) ** 1.7 + grow; c.stroke();
  }
}
export function seeded(seed) { return () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296; }

// Đồng cỏ có hoa làm nền sa bàn, chừa khay xúc xắc và dòng nước
export function meadow(c, greens, seed, water, blooms, n = 260) {
  const r = HALF - L, rnd = seeded(seed), g = c.createLinearGradient(0, -r, 0, r);
  greens.forEach((color, i) => g.addColorStop(i / (greens.length - 1), color));
  c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r);
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * 2 * r, z = (rnd() - 0.5) * 2 * r;
    if (Math.hypot(x, z) < 3 || water.some(([a, b]) => Math.hypot(a - x, b - z) < 2.1)) continue;
    if (i % 5) path(c, `M${x} ${z}l-.07-.16M${x} ${z}l.07-.17`, null, 0.045, '#5f9f51'); else dot(c, x, z, 0.065, blooms[i % 3]);
  }
}
export function paintGround(c) {
  const r = HALF - L, rnd = seeded(7);
  const g = c.createLinearGradient(0, -r, 0, r);
  g.addColorStop(0, '#7fc08a'); g.addColorStop(0.45, '#a4d374'); g.addColorStop(1, '#bfdc6a');
  c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r);
  // đường mức ruộng bậc thang
  for (let i = 0; i < 6; i++) {
    c.beginPath(); c.ellipse(-6.3, -2.9, 3.4 - i * 0.42, 2 - i * 0.26, -0.15, 0, TAU);
    c.fillStyle = i % 2 ? '#d6dc6b' : '#9ccc62'; c.fill();
  }
  // thửa ruộng miền Tây
  for (const [x, z, w, h, a] of [[-6.2, 6.6, 3, 1.5, 0.1], [5.6, 6.9, 3, 1.7, -0.12], [6.6, 3.6, 2, 1.7, 0.05]]) {
    c.save(); c.translate(x, z); c.rotate(a);
    c.fillStyle = '#e4d865'; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 0.15); c.fill();
    c.strokeStyle = '#b8b444'; c.lineWidth = 0.06; c.setLineDash([0.16, 0.12]);
    for (let y = -h / 2 + 0.2; y < h / 2; y += 0.24) { c.beginPath(); c.moveTo(-w / 2 + 0.15, y); c.lineTo(w / 2 - 0.15, y); c.stroke(); }
    c.setLineDash([]); c.restore();
  }
  // đường làng
  c.strokeStyle = '#f2dca0'; c.lineWidth = 0.55; c.lineCap = 'round';
  c.stroke(new Path2D('M-8.500 1.700C-6 1.400-5 .800-3 .900M8.500-.900H3M-4.600 5.200C-3.600 3.600-2.600 2.800-1.700 2.200'));
  river(c, 0.7, '#f0dc9c'); river(c, 0.22, '#e9fbf6'); river(c, 0, '#46bfd2');
  c.lineWidth = 0.055; c.strokeStyle = '#c9f3f2';
  for (const [x, z] of [[0.1, -6.7], [2.4, -4.7], [4.6, -2.2], [4.3, 1], [2.5, 3.4], [0.3, 4.6], [-1.3, 5.4], [-1.2, 7.3], [0.6, 7.2], [0.2, 8.1]]) c.stroke(new Path2D(`M${x - 0.35} ${z}q.18-.12.35 0t.35 0`));
  // cỏ và hoa
  for (let i = 0; i < 260; i++) {
    const x = (rnd() - 0.5) * 2 * r, z = (rnd() - 0.5) * 2 * r;
    if (Math.hypot(x, z) < 3 || RIVER.some(([a, b]) => Math.hypot(a - x, b - z) < 2.1)) continue;
    if (i % 5) path(c, `M${x} ${z}l-.07-.16M${x} ${z}l.07-.17`, null, 0.045, '#5f9f51');
    else dot(c, x, z, 0.065, ['#fff', '#ffd15a', '#ff9db4'][i % 3]);
  }
}

export function paintBoard(canvas, settings, look, ground) { // look(ô): vùng đất và ảnh biểu tượng của ô đó. ground: cách vẽ sa bàn giữa
  const c = canvas.getContext('2d'), k = canvas.width / (2 * HALF);
  c.setTransform(k, 0, 0, k, canvas.width / 2, canvas.width / 2);
  c.lineJoin = 'round';
  const r = HALF - L, shade = c.createLinearGradient(0, -r, 0, -r + 0.7);
  c.save(); c.beginPath(); c.rect(-r, -r, 2 * r, 2 * r); c.clip(); // sa bàn nằm lọt trong khung, bóng khung đổ ở mép trên
  ground(c);
  shade.addColorStop(0, 'rgba(40,20,20,.35)'); shade.addColorStop(1, 'rgba(40,20,20,0)');
  c.fillStyle = shade; c.fillRect(-r, -r, 2 * r, 0.7);
  c.restore();
  BOARD.forEach((_, i) => paintTile(c, i, settings, look));
}

/* Tấm trải dưới bàn cờ */
export function paintRug(canvas, draw) {
  canvas.width = 2048; // đặt lại cỡ thì nét vẽ của bản đồ trước mất sạch
  const c = canvas.getContext('2d'), k = 1024 / MAT;
  c.setTransform(k, 0, 0, k, 1024, 1024); c.lineJoin = 'round';
  draw(c);
}
export function paintMat(c) { // chiếu cói, hoa văn quả trám dọc bốn cạnh
  const w = 1024;
  c.scale(2 * MAT / w, 2 * MAT / w); c.translate(-w / 2, -w / 2); c.lineJoin = 'miter';
  c.fillStyle = '#f0dca2'; c.fillRect(0, 0, w, w);
  c.fillStyle = '#dcc07c'; for (let i = 0; i < w; i += 8) c.fillRect(0, i, w, 2);
  const band = (at, thick, color) => { c.strokeStyle = color; c.lineWidth = thick; c.strokeRect(at, at, w - 2 * at, w - 2 * at); };
  band(5, 10, INK); band(24, 22, '#c8402f'); band(66, 5, '#c8402f');
  c.fillStyle = '#2f8a63';
  for (let k = 0; k < 4; k++) {
    for (let x = 51; x < w - 50; x += 21.95) { c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 8, 50); c.lineTo(x, 60); c.lineTo(x - 8, 50); c.fill(); }
    c.translate(w, 0); c.rotate(Math.PI / 2);
  }
}

/* Mặt trống đồng làm khay đổ xúc xắc */
export function paintDrum(c, w) {
  c.translate(w / 2, w / 2); c.scale(w / 2, w / 2);
  const dark = '#8a4a1c', gold = '#f3bf55';
  dot(c, 0, 0, 1, '#b8691f'); dot(c, 0, 0, 0.97, gold);
  around(c, 48, () => path(c, 'M-.055-.955h.11l-.055.09z', dark));
  dot(c, 0, 0, 0.845, null, 0.012, dark);
  around(c, 36, () => { dot(c, 0, -0.79, 0.034, null, 0.012, dark); dot(c, 0, -0.79, 0.01, dark); });
  dot(c, 0, 0, 0.735, null, 0.012, dark);
  dot(c, 0, 0, 0.72, '#e2a53c');
  // chim lạc bay vòng quanh
  around(c, 9, () => path(c, 'M-.2-.6c.08-.02.12-.01.16.02l.05-.11c.03.05.04.09.03.13l.1.01-.09.03c-.02.05-.06.08-.12.09.01-.04.02-.06.01-.09-.05-.03-.09-.05-.14-.08z', dark));
  dot(c, 0, 0, 0.44, gold, 0.014, dark);
  around(c, 28, () => path(c, 'M0-.425v.05', null, 0.012, dark));
  dot(c, 0, 0, 0.36, '#e2a53c', 0.012, dark);
  around(c, 14, () => path(c, 'M-.05-.09 0-.34l.05.25z', '#fff0bd', 0.01, dark));
  dot(c, 0, 0, 0.11, '#fff0bd', 0.01, dark);
}

const PIPS = { 1: [[0.5, 0.5]], 2: [[0.27, 0.27], [0.73, 0.73]], 3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]], 4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]], 5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]], 6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]] };
// Hoa văn mặt xúc xắc, vẽ trên lưới 24 x 24
const DIE_FACE = {
  song: c => { for (let y = 5; y >= 0; y--) for (let x = -1; x < 5; x++) for (const [r, k] of [[4, '#5c8bd6'], [3.5, '#2450a4'], [2.2, '#3f6dc0'], [1.7, '#1d3f8a']]) dot(c, x * 6 + (y % 2 ? 6 : 3), 27 - y * 4.6, r, k); },
  soc: c => { c.globalAlpha = 0.62; for (const p of [2, 14]) { c.fillStyle = '#174a35'; c.fillRect(p, 0, 7, 24); c.fillRect(0, p, 24, 7); } c.globalAlpha = 1; path(c, 'M5.500 0v24M17.500 0v24M0 5.500h24M0 17.500h24', null, 0.6, '#ffd257'); path(c, 'M11.500 0v24M0 11.500h24', null, 0.5, '#fff6dc'); },
  dat: c => { path(c, 'M0 8h24M0 16h24M12 0v24M5 0q-4 12 0 24M19 0q4 12 0 24', null, 0.45, '#8fd2f5'); path(c, 'M2 3c4-3 8-1 9 1s-2 3-2 5-3 4-4 2-4-2-4-5zM14 9c3-3 7-2 8 1s-1 4-2 7-3 5-4 2-1-3-2-5-1-4 0-5zM4 17c2-1 5 0 5 2s-2 4-4 3-3-4-1-5z', '#6cc05e', 0.5, '#2f7f4a'); },
  trong: c => { for (const r of [11.4, 8.6]) dot(c, 12, 12, r, null, 0.5, '#8a4a1c'); at(c, 12, 12, 1, () => { around(c, 24, () => path(c, 'M-.7-11.200h1.400l-.7 1.700z', '#8a4a1c')); around(c, 7, () => path(c, 'M-2.600-6.700C-1.600-7.200-.9-7.100-.3-6.800L.4-8.200C.9-7.500 1-7 .9-6.500L2.500-6.300 1-5.800C.7-5.400.2-5.200-.7-5.200-.4-5.700-.5-6-.8-6.200-1.400-6.500-1.900-6.600-2.600-6.700z', '#8a4a1c')); dot(c, 0, 0, 5.300, '#eeb95a', 0.4, '#8a4a1c'); around(c, 12, () => path(c, 'M-.9-1.500L0-5l.9 3.500z', '#fff0bd', 0.25, '#8a4a1c')); }); },
  mua: c => ['#ff9db8', '#8fdccb', '#c0a9f2'].forEach((k, i) => { for (const p of [-24, 0, 24]) path(c, `M${p + i * 6} 0h6l24 24h-6z`, k); }),
};
// Hình thay cho chấm tròn, bán kính 1
const DIE_PIP = {
  dao: (c, k) => { around(c, 5, () => path(c, 'M0 0C-.75-.3-.62-1-.18-1.050L0-.86 .18-1.050C.62-1 .75-.3 0 0z', k)); around(c, 5, () => path(c, 'M0 0V-.42', null, 0.07, '#fff')); dot(c, 0, 0, 0.17, '#ffd34f'); },
  hong: (c, k) => { around(c, 5, () => dot(c, 0, -0.62, 0.44, k, 0.07, '#ffd9a0')); c.rotate(TAU / 10); around(c, 5, () => dot(c, 0, -0.34, 0.27, '#fff6ea')); dot(c, 0, 0, 0.2, '#ffd34f'); },
  khe: (c, k) => { c.lineJoin = 'round'; for (const [w, z] of [[0.86, '#7a4a12'], [0.62, k]]) { c.lineCap = 'round'; around(c, 5, () => path(c, 'M0 0V-.86', null, w, z)); } dot(c, 0, 0, 0.42, '#fff3b0'); around(c, 5, () => path(c, 'M0-.3V-.72', null, 0.1, '#fff3b0')); },
  sao: (c, k) => { c.lineJoin = 'round'; path(c, 'M0-1.150L.31-.43 1.090-.355.5.165.675.93 0 .53-.675.93-.5.165-1.090-.355-.31-.43z', k, 0.2, k); },
};
export function paintDie(c, w, n, { face, pip, one, nen, cham }) {
  c.fillStyle = face; c.fillRect(0, 0, w, w);
  if (nen) at(c, 0, 0, w / 24, () => DIE_FACE[nen](c));
  for (const [x, y] of PIPS[n]) {
    const color = n === 1 || n === 4 ? one : pip;
    if (cham) at(c, x * w, y * w, w * (n === 1 ? 0.22 : 0.115), () => DIE_PIP[cham](c, color));
    else dot(c, x * w, y * w, w * (n === 1 ? 0.17 : 0.1), color, nen && w * 0.022); // nền có hoa văn thì chấm phải có viền mới đếm được
  }
}
