// Hình vẽ và cảnh diễn riêng của từng thẻ Cơ hội, Khí vận. Khóa là id thẻ trong CARDS (board.js); vài hình không phải thẻ là đạo cụ trong cảnh.
import { h, icon, stage } from './ui.js';

/* Nét vẽ, khung 48x48 */
const K = '#3a1a22', R = '#e2402f', Y = '#ffc63a', G = '#4aa867', L = '#8fd06f', B = '#4fb8e6', C = '#cfeefa', W = '#fffaf0', N = '#b9783f', D = '#6b3a1f', T = '#2fa58f', P = '#ff8fb5', S = '#cdbfae', O = '#f08a22', M = '#33405e';
const p = (d, f = 'none', more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
const l = (d, color = K, w = 2, dash) => p(d, 'none', `stroke="${color}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}`);
const dl = (d, color, w = 2.4) => l(d, K, w + 3) + l(d, color, w); // nét màu có viền mực
const e = (x, y, rx, ry, f = 'none') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
const c = (x, y, r, f) => e(x, y, r, r, f);
const r = (x, y, w, hh, rx, f = 'none') => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="${rx}" fill="${f}"/>`;
const g = (t, ...kids) => `<g transform="${t}">${kids.join('')}</g>`;
const nghieng = (a, ...kids) => g(`rotate(${a} 24 24)`, ...kids);
const txt = (x, y, s, size, f = K) => `<text x="${x}" y="${y}" font-family="Phudu, sans-serif" font-weight="900" font-size="${size}" text-anchor="middle" fill="${f}" stroke="none">${s}</text>`;
const mat = (x, y) => c(x, y, 0.9, K);
const tim = (x, y, k = 1, f = R) => g(`translate(${x} ${y}) scale(${k})`, p('M0 9C-12 1-9-8-4-8-1-8 0-5 0-4 0-5 1-8 4-8 9-8 12 1 0 9z', f));
const may = (f = W) => p('M10 39a8 8 0 0 1 0-16 11 11 0 0 1 21-4 9 9 0 0 1 9 20z', f);
const lua = p('M24 3c2 8 12 12 12 24a12 13 0 0 1-24 0c0-6 4-8 5-13 3 2 4 4 4 7 3-4 4-10 3-18z', O) + p('M24 21c1 5 6 7 6 12a6 6 0 0 1-12 0c0-5 4-7 6-12z', Y, 'stroke-width="1.6"');
const oto = f => p('M4 32v-7l7-2 6-8h14l7 9 6 2v6z', f) + p('M15 22l4-4h4v4zM27 18h3l4 5h-7z', C, 'stroke-width="1.6"') + c(13, 32, 4.5, S) + c(35, 32, 4.5, S);
const xemay = c(11, 34, 7, S) + c(37, 34, 7, S) + p('M9 32l6-11h11l4 6 5-13h6l-1 3h-2l4 13-9 4H16z', R) + p('M12 18h14v4H12z', D) + c(39, 18, 2.8, Y);
const xich = c(24, 24, 8) + `<circle cx="24" cy="24" r="8" fill="none" stroke="${K}" stroke-width="8"/><circle cx="24" cy="24" r="8" fill="none" stroke="${S}" stroke-width="4"/>`;
const nhan = x => `<circle cx="${x}" cy="31" r="9" fill="none" stroke="${K}" stroke-width="7"/><circle cx="${x}" cy="31" r="9" fill="none" stroke="${Y}" stroke-width="3.2"/>`;
const vay = [...Array(17).keys()].map(i => { const a = i * 2 * Math.PI / 17, b = a + Math.PI / 17, at = (q, t) => `${(24 + q * Math.cos(t)).toFixed(1)} ${(27 + q * Math.sin(t)).toFixed(1)}`; return `${i ? 'L' : 'M'}${at(19, a)}L${at(14, b)}`; }).join('');
const phaohoa = [...Array(12).keys()].map(i => { const a = i * Math.PI / 6, q = i % 2 ? 15 : 20, u = [24 + 8 * Math.cos(a), 24 + 8 * Math.sin(a), 24 + q * Math.cos(a), 24 + q * Math.sin(a)].map(n => n.toFixed(1)); return dl(`M${u[0]} ${u[1]}L${u[2]} ${u[3]}`, [R, Y, T][i % 3]); }).join('');

export const ART = {
  veso: nghieng(-10, r(4, 13, 40, 22, 3, Y), l('M34 14v20', K, 1.8, '2 3.500'), r(8, 17, 22, 6, 1.5, R), txt(19, 32.5, '6868', 9.5)),
  saurieng: p('M22 4h5l-1 9h-4z', N) + p(`${vay}z`, '#9bb83a') + p('M24 17c8 3 8 16 1 20-7-3-8-15-1-20z', '#ffe27a') + e(24.5, 27, 2.5, 5, '#ffd04a'),
  livestream: r(12, 3, 24, 42, 5, M) + r(15, 8, 18, 30, 2, C) + p('M21 17l8 5.500-8 5.500z', R) + l('M22 41.500h4', W) + tim(38, 11, 0.75) + tim(9, 25, 0.55, P),
  sotdat: p('M3 37l21-7 21 7-21 8z', L) + g('translate(5 -1) scale(.8)', lua),
  caove: r(4, 8, 33, 31, 3, T) + txt(20.5, 18, 'CÀO', 8, W) + r(9, 22, 23, 11, 2, S) + l('M12 30l6-6M17 31l8-8M24 31l5-5', W, 2) + c(37, 34, 8.5, Y) + r(34, 31, 6, 6, 0.6, W),
  hoadang: p('M24 3c4 4 4 8 0 11-4-3-4-7 0-11z', Y) + p('M8 21c8-1 13 4 15 15-9 1-15-5-15-15z', P) + p('M40 21c-8-1-13 4-15 15 9 1 15-5 15-15z', P) + p('M24 13c7 6 8 15 0 24-8-9-7-18 0-24z', '#ffb9d0') + l('M3 42c4-3 7-3 10.500 0s7 3 10.500 0 7-3 10.500 0 7 3 10.500 0', B, 3),
  sanmay: c(36, 11, 6, Y) + p('M2 40L17 11l8 13 5-6 16 22z', '#5b9a7a') + p('M17 11l-5 9 5 3 4-3 2 1z', W) + g('translate(-3 17) scale(.62)', may()) + g('translate(20 19) scale(.62)', may()),
  maybay: nghieng(-14, p('M2 26l6-1 6 4h7L13 12h7l14 16h7c5 0 6 3 4 5-2 2-5 2-9 2H14C7 35 4 31 2 26z', W), p('M2 26l-1-12h5l8 15z', R), p('M21 32h10L19 44h-5z', R), l('M36 31h.01M31 31h.01', B, 3)),
  tauhoa: r(3, 11, 19, 23, 2, R) + r(7, 15, 11, 8, 1, C) + p('M30 20V9h8v11z', D) + r(20, 19, 21, 15, 3, T) + p('M41 23h2a4 4 0 0 1 0 8h-2z', Y) + l('M27 19v15', K, 1.8) + c(11, 37, 5, S) + c(24, 38, 4, S) + c(35, 38, 4, S),
  phuot: xemay + r(9, 5, 12, 13, 4, G) + r(12, 10, 6, 5, 1, Y),
  xedap: c(11, 33, 8.5, '#fffaf088') + c(37, 33, 8.5, '#fffaf088') + dl('M11 33l7-15h14l5 15M18 18l6 15H11M24 33l8-15M14 17h7M32 18v-6h5', R) + r(33, 5, 11, 8, 2, Y),
  quenvi: p('M5 19c0-5 2-7 7-7h24v8z', D) + r(4, 17, 36, 25, 4, N) + r(29, 25, 14, 9, 3, Y) + c(34, 29.5, 1.2, K) + nghieng(8, txt(40, 14, '?', 19, K), txt(39.500, 13.500, '?', 17, R)),
  xeom: p('M6 26a18 17 0 0 1 36 0v4H6z', G) + p('M25 17h15c3 4 3 9 2 13H27z', C) + l('M13 14c3-3 6-4 10-4', L, 2.4) + p('M2 36h12v-4l9 6.500-9 6.500v-4H2z', Y) + p('M46 36H34v-4l-9 6.500 9 6.500v-4h12z', T),
  ketxe: g('translate(-3 -9) scale(.78)', oto(R)) + g('translate(12 1) scale(.78)', oto(Y)) + g('translate(-4 13) scale(.78)', oto(B)),
  vexe: r(2, 9, 44, 26, 5, T) + r(6, 13, 9, 9, 1.5, C) + r(17, 13, 9, 9, 1.5, C) + r(28, 13, 14, 9, 1.5, C) + l('M4 27h40', Y, 2.6) + c(12, 36, 5, S) + c(35, 36, 5, S),
  caphe: p('M12 13h24l-3 31H15z', '#e8fbff') + p('M13.300 21h21.400l-1.700 15H14.900z', D, 'stroke="none"') + p('M14.800 34h18.400l-.8 8.500H15.700z', '#f3dcb0', 'stroke="none"') + r(16, 17, 8, 8, 2, W) + r(25, 20, 7, 7, 2, W) + p('M12 13h24l-3 31H15z') + dl('M27 17l5-14', R),
  anoc: p('M3 41c0-6 6-8 9-4h26c5 0 6 4 6 5H5z', '#f3dcb0') + l('M8 35l-4-8M12 34l-1-8', K, 2.2) + c(27, 24, 14.5, '#d99a52') + l('M27 24c0-3 5-3 5 1s-7 6-10 1 3-12 10-10 8 12 1 17', K, 2.2),
  thoxay: r(3, 34, 20, 10, 1, R) + r(25, 34, 20, 10, 1, R) + p('M9 25a15 15 0 0 1 30 0z', Y) + p('M20 11h8v14h-8z', O) + r(5, 24, 38, 6, 3, Y),
  bao: l('M9 37l-3 8M40 35l-3 8M17 39l-2 6', B, 3) + g('translate(0 -7)', may('#8ea4ba')) + p('M27 24l-10 11h7l-3 11 13-15h-8l5-7z', Y),
  locxoay: p('M4 9h40c-2 6-7 8-9 10-4 3-3 6-7 9-3 3-1 9-5 17 0-7-1-11-3-14-3-5-13-9-16-22z', '#d6dfe6') + e(24, 9, 20, 4.5, W) + l('M9 18c9 3 21 3 27-1M15 25c5 2 11 2 16-1M20 33c2 1 4 1 6 0', '#7d8c9c', 2.2),
  chutro: p('M20 24l5-5 19 19-5 5-4-4-3 3-5-5 2-3z', Y) + c(15, 15, 11, Y) + c(13, 13, 4, W) + p('M30 13l7-7 7 7v7H30z', R) + r(35, 14, 4, 6, 0, W),
  luatsu: l('M10 12L4 27M10 12l6 15M38 12l-6 15M38 12l6 15', K, 1.8) + dl('M24 7v32M9 12h30', Y) + p('M2 27h16a8 7 0 0 1-16 0z', Y) + p('M30 27h16a8 7 0 0 1-16 0z', Y) + p('M13 44l3-6h16l3 6z', N) + c(24, 7, 3, R),
  dendo: r(20, 38, 8, 8, 0, S) + r(13, 2, 22, 37, 6, '#47525e') + c(24, 10, 5, R) + c(24, 20.5, 5, '#8a7238') + c(24, 31, 5, '#35604a') + l('M22 8c1-1 2-1 3-1', W, 1.8),
  thanhtra: p('M4 18C10 9 18 6 24 6s14 3 20 12l-6 9H10z', '#4f9a5b') + p('M10 26h28v7H10z', R) + p('M9 33h30c2 5-6 10-15 10S7 38 9 33z', '#2c3440') + g('translate(12.500 5) scale(.96)', p('M12 2.300l3 6.100 6.700 1-4.900 4.700 1.200 6.700-6-3.200-6 3.200 1.200-6.700-4.900-4.700 6.700-1z', Y, 'stroke-width="1.6"')),
  hanglau: g('translate(-11 3)', xich) + g('translate(11 3)', xich) + r(20.5, 23, 7, 8, 2, S) + p('M8 12l3-6h6l3 6zM28 12l3-6h6l3 6z', S),

  lixi: r(15, 1, 18, 20, 1.5, L) + nghieng(-6, r(10, 9, 28, 36, 3, R), p('M10 13c7 9 21 9 28 0'), c(24, 29, 6.5, Y), txt(24, 33, 'LỘC', 7)),
  banhchung: r(5, 5, 38, 38, 4, G) + r(10, 10, 28, 28, 2, L) + dl('M17 5v38M31 5v38M5 17h38M5 31h38', '#f3dc9b', 2),
  bunbo: l('M14 12c-3-3 2-4 0-8M22 11c-3-3 2-4 0-8', S, 2.4) + dl('M31 19L44 4M26 19L37 3', N, 1.8) + p('M3 22h42c0 13-8 21-21 21S3 35 3 22z', R) + e(24, 22, 21, 6, O) + l('M9 22c3 2 5-2 8 0s5 2 8 0 5-2 8 0', W, 2.4) + e(33, 21, 4, 2, D) + e(17, 19.5, 3, 1.5, G) + l('M12 35c3 2 6 2 8-1M28 34c2 3 5 3 8 1', Y, 2.2),
  chonoi: dl('M41 30V6', N) + c(41, 7, 4, Y) + c(14, 24, 6, G) + c(33, 24, 5.5, R) + c(24, 21, 7, O) + p('M1 28c11 5 35 5 46 0-3 9-8 13-13 13H14C9 41 4 37 1 28z', N) + c(39, 33, 1.6, W),
  capga: l('M20 37v7M28 37v7M16 44h6M24 44h6', O, 2.6) + p('M6 12c3 11 8 9 14 9 5 0 6-5 7-10 1-5 10-5 10 2l6 3-6 3c2 13-6 20-14 20C10 39 3 28 6 12z', O) + p('M27 9c-1-6 4-6 4-2 2-5 6-3 5 2z', R) + mat(33, 13) + p('M15 26c6-3 11 0 11 4-3 5-10 4-11-4z', R) + c(36, 21, 2.2, R),
  heodat: c(24, 7, 5.5, Y) + l('M6 24c-4-1-4-6-1-6', K, 2.4) + r(12, 34, 8, 10, 2, P) + r(28, 34, 8, 10, 2, P) + e(24, 27, 18, 13, P) + p('M31 17l8-7 1 11z', P) + e(41, 28, 4, 5, '#ff6f9c') + l('M18 17h11', K, 3.2) + mat(35, 24) + l('M40.500 27v2', K, 1.8),
  baucua: e(24, 38, 22, 7, W) + p('M8 36a16 20 0 0 1 32 0c-6 4-26 4-32 0z', R) + p('M17 11h14l-3 6h-8z', Y) + p('M24 21c3 0 4 3 2 5 4 2 3 8-2 8s-6-6-2-8c-2-2-1-5 2-5z', Y, 'stroke-width="1.6"'),
  trano: p('M14 4h20l-4 9H18z', N) + p('M18 13h12c10 8 13 16 12 24-1 5-4 7-9 7H15c-5 0-8-2-9-7-1-8 2-16 12-24z', N) + dl('M17 13.500h14', R, 2) + c(24, 29, 8, Y) + r(21, 26, 6, 6, 0.6, W),
  lalanh: p('M24 45C5 37 4 14 9 3c15 4 25 17 15 42z', G) + p('M24 45C19 26 30 13 44 11c2 15-4 28-20 34z', L) + l('M12 9c8 9 12 20 12 34M39 16c-8 8-13 17-15 27', K, 1.6) + tim(30, 26, 0.7),
  suadinh: r(10, 25, 28, 17, 0, '#ffe9b8') + l('M17 26v15M31 26v15', D, 3) + r(20, 30, 8, 12, 0, N) + p('M1 21c6-1 8-5 10-11h26c2 6 4 10 10 11-2 4-5 5-9 5H10c-4 0-7-1-9-5z', R) + p('M9 10c2-3 0-6-3-8 7 0 10 4 12 5h12c2-1 5-5 12-5-3 2-5 5-3 8z', Y) + r(5, 41, 38, 5, 1, S),
  trangnguyen: p('M1 26c0-5 9-6 14-3v7c-6 4-14 1-14-4z', M) + p('M47 26c0-5-9-6-14-3v7c6 4 14 1 14-4z', M) + p('M12 34c-1-11 2-16 5-17-1-8 2-13 7-13s8 5 7 13c3 1 6 6 5 17z', M) + r(11, 32, 26, 8, 3, Y) + c(24, 23, 4, R),
  damcuoi: nhan(17) + nhan(31) + p('M22 24c2 3 2 10 0 14', 'none', `stroke="${Y}" stroke-width="3.2"`) + tim(24, 11, 0.95),
  trieucuong: g('translate(3 -6) scale(.9)', xemay) + p('M-2 31c4-4 8-4 12.500 0s8.500 4 13 0 8.500-4 13 0 8.500 4 13 0v18H-2z', B) + l('M6 40c3-2 5-2 8 0M28 41c3-2 5-2 8 0', W, 2.2),
  hocphi: r(8, 38, 32, 8, 2, R) + l('M12 42h20', W, 2) + p('M11 20v11c7 7 19 7 26 0V20l-13 6z', M) + p('M24 5l22 11-22 11L2 16z', M) + dl('M42 18v12', Y, 2) + c(42, 32, 2.6, Y),
  mocvi: p('M15 25C6 25 1 17 2 6c4 5 7 4 10 6 4 2 6 6 6 9z', W) + p('M33 25c9 0 14-8 13-19-4 5-7 4-10 6-4 2-6 6-6 9z', W) + p('M12 21l2-6h18l3 6z', L) + r(10, 20, 28, 22, 4, N) + r(28, 27, 12, 8, 2.5, Y) + c(32, 31, 1.1, K),
  manhdat: p('M2 34v5l22 8 22-8v-5z', D) + p('M2 34l22-9 22 9-22 8z', L) + dl('M22 34V7', N) + p('M22 5h20l-5 6 5 6H22z', R) + p('M10 33c-4-1-5-5-4-8 4 0 6 3 4 8zM10 33c0-4 3-6 7-5 0 4-3 6-7 5z', G, 'stroke-width="1.6"'),
  mualan: c(5, 15, 4.5, Y) + c(43, 15, 4.5, Y) + p('M5 23C5 10 13 5 24 5s19 5 19 18-6 22-19 22S5 36 5 23z', R) + p('M20 7l4-7 4 7z', Y) + p('M8 18c4-7 10-6 14-1M40 18c-4-7-10-6-14-1', 'none', `stroke="${W}" stroke-width="3.6"`) + c(15, 21, 5, W) + c(33, 21, 5, W) + c(16, 21, 2, K) + c(32, 21, 2, K) + e(24, 27, 5, 3.5, Y) + p('M9 32c9 4 21 4 30 0 0 7-6 10-15 10S9 39 9 32z', W) + l('M18 35v6M24 36v6M30 35v6', K, 1.8),
  moi: r(1, 29, 46, 15, 7, N) + e(41, 36.500, 4, 5.500, '#e8c08a') + e(12, 33, 4, 2.500, D) + e(28, 39, 4.500, 2.500, D) + l('M14 25l-3 5M20 26v4M27 25l3 5', K, 2) + e(14, 20, 9, 6.5, '#f3dcb0') + e(25, 20, 5, 5, '#f3dcb0') + c(33, 18, 5.5, O) + mat(35, 17) + l('M36 13l4-5M38 15l6-3', K, 2),
  giaothua: phaohoa + c(24, 24, 4.500, W),
  cachep: p('M14 24C9 15 5 12 1 12c3 6 3 18 0 24 4 0 8-3 13-12z', R) + p('M20 15c2-8 9-10 15-9-2 3-2 6-3 9z', R) + p('M11 24C17 11 33 10 45 22c1 1 1 3 0 4C33 38 17 37 11 24z', O) + l('M20 19c3 3 3 7 0 10M26 17c4 4 4 10 0 14', K, 1.8) + c(37, 21, 2.6, W) + mat(37.500, 21) + l('M43 28c2 3 1 6-2 7', K, 1.8),
  thayboi: c(24, 24, 20, Y) + c(24, 24, 15, W) + l('M24 11v2M24 35v2M11 24h2M35 24h2', K, 2.4) + nghieng(22, p('M24 12l5 12H19z', S), p('M24 37l5-13H19z', R)) + c(24, 24, 2.2, Y),
  angio: l('M17 13c-3-3 2-4 0-8M31 13c-3-3 2-4 0-8', S, 2.4) + e(24, 33, 23, 12, N) + e(24, 31, 20, 9, Y) + p('M7 27h13c0 5-2 7-6.500 7S7 32 7 27z', W) + p('M28 27h13c0 5-2 7-6.500 7S28 32 28 27z', W) + p('M8 27c1-6 10-6 11 0zM29 27c1-6 10-6 11 0z', W) + p('M17 22c0-6 14-6 14 0 0 5-14 5-14 0z', O) + l('M20 38h9', K, 2),
  ngunuong: r(2, 32, 44, 9, 2, N) + l('M6 41v4M42 41v4', K, 3) + r(3, 20, 17, 12, 4, W) + c(14, 20, 7, '#ffe0bd') + l('M10 20c1 1 2 1 3 0M16 20c1 1 2 1 3 0', K, 1.6) + p('M19 33c-1-11 4-14 13-14 9 0 14 4 14 14z', R) + txt(29, 13, 'Z', 14) + txt(40, 9, 'Z', 10),
  ongba: l('M18 9c-3-3 2-4 0-8M30 9c-3-3 2-4 0-8', S, 2.2) + dl('M17 26V12M24 26V8M31 26V12', R, 1.6) + p('M8 28h32c1 8-4 13-8 14l2 4H14l2-4c-4-1-9-6-8-14z', Y) + r(5, 24, 38, 6, 3, Y) + c(24, 35, 3.500, R),
  danhbac: nghieng(-16, r(7, 9, 21, 31, 3, W), tim(17.5, 25, 0.9)) + nghieng(14, r(21, 9, 21, 31, 3, W), p('M31.500 16c8 6 9 14 2 13l2 5h-7l2-5c-7 1-6-7 1-13z', M)),

  /* Đạo cụ */
  tim: tim(24, 24, 2), lua, may: may(), oto: oto(B), otodo: oto(R), otovang: oto(Y),
  toa: r(2, 12, 44, 22, 3, R) + r(7, 16, 9, 8, 1, C) + r(20, 16, 9, 8, 1, C) + r(33, 16, 9, 8, 1, C) + l('M4 29h40', Y, 2.6) + c(13, 37, 4.500, S) + c(35, 37, 4.500, S),
  la: p('M6 42C4 18 18 6 43 5c0 26-13 38-37 37z', L) + l('M6 42L31 17', K, 2), giot: dl('M30 4L18 44', B, 3), ton: p('M4 14l40-8v24L4 40z', S) + l('M12 13v24M20 11v24M28 10v23M36 8v23', K, 1.8),
  da: r(8, 8, 32, 32, 8, '#e8fbff') + l('M15 22v-5a3 3 0 0 1 3-3h5', B, 3), xoan: l('M25 25c0-4 7-4 7 1s-9 9-14 2 2-18 14-15 13 20 0 26-26-3-26-16', T, 4),
  gach: r(2, 14, 44, 20, 2, '#d9603b') + l('M9 21h10M27 27h12', '#f3a27f', 2.4), ngoi: p('M4 12c13-5 27-5 40 0v14c0 12-40 12-40 0z', R) + l('M12 19c8-2 16-2 24 0', '#ff9a86', 2.4),
  thung: r(6, 10, 36, 32, 2, N) + l('M6 20h36M18 10v32M30 10v32', K, 1.8), khoi: g('translate(2 -2)', may('#fffaf0cc')), long: p('M8 42C6 22 20 6 40 6c2 16-8 30-28 30z', W) + l('M8 42L32 16', K, 1.8),
  dao: [0, 72, 144, 216, 288].map(a => nghieng(a, e(24, 13, 8, 9, P))).join('') + c(24, 24, 5, Y), dep: nghieng(24, r(15, 4, 18, 40, 9, T), l('M17 22l7-8 7 8', W, 3.600)),
  chen: p('M10 23c3-12 25-12 28 0z', W) + p('M5 23h38c0 12-7 18-19 18S5 35 5 23z', C) + l('M11 30c8 4 18 4 26 0', B, 2.6), z: txt(24, 40, 'Z', 46) + txt(24, 38, 'Z', 40, C),
  'tro-viet': p('M3 38L17 7l8 13 6-8 14 26z', '#5b9a7a') + p('M17 7l-6 12 6 3 4-3 3 0z', W) + p('M1 47V35c6 0 6-9 14-9 9 0 12 7 7 10 8 2 10-6 16-6 4 0 6 3 9 3v14z', B) + l('M7 41c3-2 5-2 8 0s5 2 8 0 5-2 8 0 5 2 8 0', W),
  'tro-nhat': p('M2 37V21c0-7 7-11 17-11 15 0 27 12 27 21 0 4-3 6-8 6z', W) + p('M2 28h43.500c1 6-3 9-7.500 9H2z', '#2f62c4') + p('M27 12.500c7 3 11 7 13 11.500H27z', C) + r(6, 16, 6, 7, 1.500, C) + r(16, 16, 6, 7, 1.500, C) + c(39, 31, 2, Y) + l('M1 42h46', K, 3.4),
  'tro-anh': p('M13 45C4 37 8 25 17 21h14c9 4 13 16 4 24z', N) + p('M17 21l-3-6h20l-3 6z', '#d9a35a') + r(15, 19.500, 18, 4, 2, R) + c(24, 34, 7, Y) + txt(24, 37.500, 'tr', 9) + p('M3 14C10 1 30-1 45 9 34 16 16 18 3 14z', '#2f9450') + p('M30 6c1-5 7-6 12-5 0 5-6 8-12 5z', R),
  'tro-gioi': nghieng(-7, r(9, 2, 30, 44, 4, '#2b4f9e'), c(24, 20, 10, C), p('M24 10c-6 5-6 15 0 20 6-5 6-15 0-20zM14 20h20'), txt(24, 41, 'HỘ CHIẾU', 6, Y)),
  chimthan: p('M20 27C10 30 4 38 2 45 9 44 11 42 13 39c0 3-1 5-2 7 8-3 12-9 14-15z', B) + p('M18 26C10 24 4 26 1 31c6 0 9 1 13 4z', Y) + p('M17 21C15 10 20 3 29 1c1 6 1 10 0 13 4 2 5 6 4 10-2 7-13 9-16 0z', R) + p('M20 25c4 6 12 5 16-1 3-5 2-9 3-12 0-4-3-6-6-5-5 1-4 6-7 9-3 2-7 4-6 9z', R) + p('M39 11l7 3-7 2z', O) + p('M22 20C20 13 23 7 28 5c1 4 0 9-2 13z', Y) + c(35, 11.500, 1.500, K) + p('M31 7c-1-3 0-5 2-6 0 2 1 3 2 5zM35 6c1-3 3-4 5-3-1 1-1 3-2 4z', G),
  'tro-cotich': p('M1 45V37c5-2 8 2 12 0s8 2 12 0 8 2 12 0 7 2 10 0v8z', B) + p('M9 38c2-6 8-9 15-9s13 3 15 9z', Y) + p('M17 31c3-3 11-3 14 0z', '#fff3b0', 'stroke-width="1.6"') + g('translate(9 1) scale(.66)', p('M20 27C10 30 4 38 2 45 9 44 11 42 13 39c0 3-1 5-2 7 8-3 12-9 14-15z', '#2f8fe0'), p('M18 26C10 24 4 26 1 31c6 0 9 1 13 4z', G), p('M20 25c4 6 12 5 16-1 3-5 2-9 3-12 0-4-3-6-6-5-5 1-4 6-7 9-3 2-7 4-6 9z', R), p('M17 21C15 10 20 3 29 1c1 6 1 10 0 13 4 2 5 6 4 10-2 7-13 9-16 0z', R), p('M22 20C20 13 23 7 28 5c1 4 0 9-2 13z', Y), p('M39 11l7 3-7 2z', O), c(35, 11.5, 1.6, K)),
  mam: dl('M24 46V24', G) + p('M24 26C10 26 6 16 7 8c12 0 18 7 17 18z', L) + p('M24 26c0-10 7-15 17-14 0 9-6 15-17 14z', G),
  kien: l('M18 24L8 18M18 28L6 30M19 33L9 42M30 24l10-6M30 28l12 2M29 33l10 9M21 9l-4-7M27 9l4-7', K, 2.4) + e(24, 35, 7.500, 10.500, '#f3dcb0') + c(24, 21, 5, '#f3dcb0') + c(24, 12, 5.500, O),
};
export function sprite() {
  document.body.prepend(h('div', { hidden: true, id: 'tranh' })); // hidden là display none, <use> vẫn lấy được hình
  document.getElementById('tranh').innerHTML = `<svg>${Object.entries(ART).map(([k, v]) => `<symbol id="t-${k}" viewBox="-1 -1 50 50" fill="none" stroke="${K}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join('')}</svg>`;
}

/* Cảnh diễn. Mỗi hàm là một kiểu chuyển động, nhận s = { sau, truoc: lớp sau và trước thẻ, w, h, u: cạnh ngắn, rung } */
const rand = (a, b) => a + Math.random() * (b - a), one = list => list[Math.random() * list.length | 0], range = n => [...Array(n).keys()];
const at = (x, y, a = 0, k = 1, more) => ({ transform: `translate(${x}px, ${y}px) rotate(${a}deg) scale(${k})`, ...more });
function put(box, name, size) {
  const el = icon(name.includes('-') ? name : `t-${name}`);
  el.style.cssText = `width:${size}px;height:${size}px;margin:${-size / 2}px`;
  box.append(el);
  return el;
}
const run = (el, frames, duration, delay = 0, easing = 'linear') => el.animate(frames, { duration, delay, easing, fill: 'both' });
const tam = (box, cls, style = '') => { const el = h('div', { class: cls, style }); box.append(el); return el; };

const MOVES = {
  mua(s, props, { n = 22, to = 0.12, xien = 0, nay, nhanh = 1 }) { // rơi từ trên xuống. nay: chạm đất thì nảy lên
    for (const i of range(n)) {
      const size = s.u * to * rand(0.75, 1.2), x = (i + rand(0, 1)) / n * s.w, a = rand(-200, 200), san = s.h - size * 0.45, d = rand(-40, 40);
      run(put(s.sau, one(props), size), nay ? [at(x, -size, 0, 1, { easing: 'cubic-bezier(.5,0,.9,.6)' }), at(x + d, san, a, 1, { offset: 0.5, easing: 'cubic-bezier(.1,.6,.5,1)' }), at(x + d * 1.5, san - s.u * 0.2, a * 1.3, 1, { offset: 0.72, easing: 'cubic-bezier(.5,0,.9,.6)' }), at(x + d * 2, san, a * 1.6)]
        : [at(x + xien, -size, xien ? 12 : 0), at(x + d - xien, s.h + size, xien ? 12 : a)], (nay ? 1100 : rand(950, 1500)) / nhanh, rand(0, 750));
    }
  },
  no(s, props, { n = 20, to = 0.13, x = s.w / 2, y = s.h / 2, sau = 0 }) { // bung ra từ giữa thẻ
    for (const i of range(n)) {
      const a = (i + rand(0, 0.8)) / n * 6.28, d = s.w * rand(0.24, 0.5), size = s.u * to * rand(0.8, 1.2), tx = x + Math.cos(a) * d, ty = y + Math.sin(a) * d * 0.62;
      run(put(s.sau, one(props), size), [at(x, y, 0, 0.2, { easing: 'cubic-bezier(.1,.8,.4,1)' }), at(tx, ty, rand(-90, 90), 1.1, { offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.6)' }), at(tx + (tx - x) * 0.15, s.h + size, rand(-300, 300))], rand(1200, 1700), sau + rand(0, 160));
    }
  },
  vao(s, props, { n = 18, to = 0.13, x = s.w / 2, y = s.h / 2 }) { // từ bốn phía bay về một chỗ
    for (const i of range(n)) {
      const a = (i + rand(0, 0.8)) / n * 6.28;
      run(put(s.sau, props[i % props.length], s.u * to * rand(0.85, 1.2)), [at(s.w / 2 + Math.cos(a) * s.w * 0.62, s.h / 2 + Math.sin(a) * s.w * 0.5, rand(-200, 200)), at(x, y, 0, 0.35)], 760, i * 55, 'cubic-bezier(.5,-.1,.8,.7)');
    }
  },
  ngang(s, props, { n = 1, to = 0.36, y = 0.8, chieu = 1, cach = 0.9, ms = 1700, nhun = 0.02, buoc = 9, dung }) { // chạy ngang màn. dung: dồn lại nối đuôi nhau, không chạy tiếp
    const size = s.u * to;
    for (const i of range(n)) {
      const el = put(s.sau, props[Math.min(i, props.length - 1)], size), dich = s.w / 2 + ((n - 1) / 2 - i) * size * cach, lat = chieu < 0 ? ' scaleX(-1)' : '';
      const frames = dung ? [at(-size, s.h * y, 0, 1, { easing: 'cubic-bezier(.2,.7,.4,1)' }), at(dich, s.h * y, 0, 1, { offset: 0.5 }), at(dich - 9, s.h * y, -3, 1, { offset: 0.56 }), at(dich + 5, s.h * y, 2, 1, { offset: 0.64 }), at(dich, s.h * y)]
        : range(buoc * 2 + 1).map(k => { const q = -size + k / buoc / 2 * (s.w + size * 2); return at(chieu > 0 ? q : s.w - q, s.h * y - (k % 2) * nhun * s.h, k % 2 ? -3 : 2); });
      if (lat) for (const f of frames) f.transform += lat;
      run(el, frames, ms, i * ms * size * cach / (s.w + size * 2) * (dung ? 1.6 : 1));
    }
  },
  bay(s, [chinh, ...duoi], { to = 0.42, ms = 1500, n = 10, vay = 0 }) { // bay chéo lên trời, để lại vệt phía sau
    const size = s.u * to, path = k => [-size + k * (s.w + size * 2), s.h * (0.92 - 1.05 * k ** 1.5)];
    for (const i of range(duoi.length && n)) { const [x, y] = path((i + 1) / (n + 1)); run(put(s.sau, one(duoi), size * rand(0.25, 0.45)), [at(x, y, 0, 0), at(x, y, rand(-40, 40), 1, { offset: 0.3 }), at(x - 20, y + rand(10, 60), rand(-90, 90), 0)], 900, (i + 1) / (n + 1) * ms); }
    run(put(s.sau, chinh, size), range(13).map(k => at(...path(k / 12), -6 - k + (k % 2 ? vay : -vay))), ms);
  },
  loc(s, props, { n = 16, to = 0.12, vong = 1.6, ms = 1900, lon }) { // cuốn xoáy vào giữa. lon: có cột lốc chạy qua màn
    const giua = k => (lon ? s.w * (0.12 + 0.76 * k) : s.w / 2);
    if (lon) run(put(s.sau, lon, s.u * 0.85), range(13).map(k => at(giua(k / 12), s.h * 0.55, k % 2 ? 7 : -7, k % 2 ? 1 : 1.05)), ms);
    for (const i of range(n)) {
      const a = i / n * 6.28, d = rand(0.7, 1.1), y0 = rand(0.3, 0.75);
      run(put(i % 2 ? s.truoc : s.sau, props[i % props.length], s.u * to * rand(0.8, 1.3)), range(17).map(k => {
        const q = k / 16, t = a + q * vong * 6.28, r1 = s.u * d * (lon ? 0.5 : 0.95 - 0.7 * q);
        return at(giua(q) + Math.cos(t) * r1, s.h * (lon ? y0 : 0.5) + Math.sin(t) * r1 * (lon ? 0.3 : 0.7), q * 700, lon ? 1 : 1.1 - q * 0.6);
      }), ms);
    }
  },
  nuoc(s, props, { cao = 0.4, n = 4, to = 0.2 }) { // nước dâng, đồ nổi lềnh bềnh
    run(tam(s.sau, 'nuoc', `height:${cao * 100}%`), [{ translate: '0 110%' }, { translate: '-60px 0', offset: 0.45 }, { translate: '-130px 4%' }], 2200, 0, 'ease-out');
    for (const i of range(n)) { const x = (i + 0.5) / n * s.w, y = s.h * (1 - cao); run(put(s.sau, props[i % props.length], s.u * to), range(9).map(k => at(x - k * 6, y + Math.max(0, 3 - k) * s.h * cao * 0.36 + (k % 2 ? 6 : -6), k % 2 ? 9 : -9)), 2200); }
    s.sau.append(s.sau.querySelector('.nuoc')); // mặt nước che phần chìm
  },
  dong(s, [ten], { to = 0.42, x = 1, xoay = 0, lac = 6 }) { // món lớn giáng xuống cạnh thẻ
    const px = s.w / 2 + x * Math.min(s.w * 0.29, 240), py = s.h * (s.w < s.h ? 0.82 : 0.68); // màn dọc thì đặt thấp xuống để không che chữ trên thẻ
    run(put(s.truoc, ten, s.u * to), [at(px, py - s.h * 0.2, 20, 3, { opacity: 0, easing: 'cubic-bezier(.6,0,.9,.5)' }), at(px, py, -8, 0.92, { opacity: 1, offset: 0.16 }), at(px, py, -8 + xoay / 2 + lac, 1.06, { offset: 0.26 }), at(px, py, -8 + xoay * 0.8 - lac, 1, { offset: 0.5 }), at(px, py, -8 + xoay)], 1700);
    setTimeout(s.rung, 270, 0.4);
  },
  phao(s, _, { n = 6 }) { // pháo hoa nổ trên trời
    for (const i of range(n)) {
      const x = s.w * ((i * 0.38 + 0.12) % 1), y = s.h * rand(0.14, 0.5), color = [R, Y, T, P, B][i % 5], d = s.u * rand(0.2, 0.34);
      run(put(s.sau, 'giaothua', d), [at(x, y, 0, 0), at(x, y, 20, 1.3, { offset: 0.4 }), at(x, y, 30, 1.5, { opacity: 0 })], 700, i * 270);
      for (const k of range(14)) { const a = k / 14 * 6.28; run(tam(s.sau, 'tia', `background:${color}`), [at(x, y, a * 57.3, 0), at(x + Math.cos(a) * d, y + Math.sin(a) * d, a * 57.3, 1, { offset: 0.5 }), at(x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * 1.25 + 26, a * 57.3, 0)], 950, i * 270, 'cubic-bezier(.1,.7,.4,1)'); }
    }
  },
  tha(s, props, { n = 14, to = 0.15, ms = 2100 }) { // thả trôi từ dưới lên
    for (const i of range(n)) { const x = (i + rand(0.1, 0.9)) / n * s.w, size = s.u * to * rand(0.7, 1.3); run(put(s.sau, one(props), size), range(6).map(k => at(x + (k % 2 ? 14 : -14), s.h + size - k / 5 * (s.h * rand(0.95, 1.05) + size * 2), k % 2 ? 9 : -9)), ms * rand(0.75, 1), rand(0, 500)); }
  },
  dem(s) { run(tam(s.sau, 'dem'), [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], 2400); }, // trời tối lại
  quet(s, colors, { n = 5, ms = 230 }) { // đèn chớp quanh mép màn
    colors.forEach((color, i) => { const el = tam(s.sau, 'quet', `--q:${color}`); el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: ms * colors.length, delay: i * ms, iterations: n, fill: 'both' }); });
  },
  cao(s) { // đồng xu cào qua cào lại trên thẻ, bụi bạc rơi xuống
    const x = s.w / 2, y = s.h * 0.56, d = s.u * 0.26;
    run(put(s.truoc, 'i-xu', s.u * 0.17), [...range(9).map(k => at(x + (k % 2 ? d : -d), y - d * 0.5 + k * d * 0.13, k % 2 ? 40 : -40, 1, { offset: k / 11 })), at(x + d * 2, s.h * 1.2, 300)], 1300);
    for (const i of range(26)) { const q = rand(-d, d); run(tam(s.truoc, 'vun'), [at(x + q, y + rand(-d, d) * 0.5, 0, 0), at(x + q, y, 0, 1, { offset: 0.05 }), at(x + q * 1.5, s.h, rand(-500, 500))], 800, i * 38, 'ease-in'); }
  },
  may(s, props, { n = 12 }) { // mây ùa vào che kín rồi tản ra
    for (const i of range(n)) { const ben = i % 2 ? 1 : -1, y = (i + 0.5) / n * s.h, size = s.u * rand(0.5, 0.75), ngoai = s.w / 2 + ben * (s.w / 2 + size), trong = s.w / 2 + ben * s.w * rand(0.14, 0.38); run(put(i % 3 ? s.sau : s.truoc, one(props), size), [at(ngoai, y), at(trong, y, 0, 1.1, { offset: 0.4 }), at(trong + ben * 14, y, 0, 1.1, { offset: 0.55 }), at(ngoai, y)], 2200, i * 20, 'ease-in-out'); }
  },
  xay(s, props, { hang = 2, to = 0.17 }) { // gạch rơi xuống xếp thành hàng
    const size = s.u * to, cot = Math.ceil(s.w / size) + 1;
    for (const k of range(hang)) for (const i of range(cot)) { const x = (i + (k % 2) / 2) * size * 0.96, y = s.h - size * (0.24 + k * 0.42); run(put(s.sau, one(props), size), [at(x, y - s.h * 0.8, rand(-60, 60), 1, { opacity: 0, easing: 'cubic-bezier(.6,0,.9,.5)' }), at(x, y, 0, 1.08, { opacity: 1, offset: 0.7 }), at(x, y)], 460, k * 420 + Math.abs(i - cot / 2) * 50); }
    for (const k of range(hang)) setTimeout(s.rung, 320 + k * 420, 0.25);
  },
  vo(s, [ten, ...trong], { n = 22 }) { // món lớn rung lên rồi vỡ tung
    const x = s.w / 2 - Math.min(s.w * 0.27, 230), y = s.h * 0.6;
    run(put(s.truoc, ten, s.u * 0.44), [at(x, y, 0, 0), at(x, y, 0, 1.15, { offset: 0.2 }), ...range(8).map(k => at(x + (k % 2 ? 9 : -9), y, k % 2 ? 9 : -9, 1 + k * 0.03, { offset: 0.3 + k * 0.08 })), at(x, y, 0, 1.6, { opacity: 0 })], 950);
    MOVES.no(s, trong, { n, x, y, sau: 860 });
    setTimeout(s.rung, 860, 0.45);
  },
  moc(s, props, { n = 11, to = 0.3 }) { // cây mọc lên từ mép dưới
    for (const i of range(n)) { const el = put(s.sau, props[i % props.length], s.u * to * rand(0.7, 1.15)); el.style.transformOrigin = '50% 100%'; const x = (i + 0.5) / n * s.w, y = s.h - s.u * to * 0.4; run(el, [at(x, y, 0, 0), at(x, y, 8, 1.25, { offset: 0.35 }), at(x, y, -6, 0.95, { offset: 0.5 }), at(x, y, 4, 1, { offset: 0.7 }), at(x, y)], 1300, Math.abs(i - n / 2) * 90); }
  },
  bo(s, props, { n = 12, to = 0.11 }) { // bò lổm ngổm qua mặt thẻ
    for (const i of range(n)) {
      const x0 = i % 2 ? -40 : s.w + 40, y0 = rand(0.1, 0.9) * s.h, x1 = s.w / 2 + rand(-0.12, 0.12) * s.w, y1 = rand(0.25, 0.8) * s.h, x2 = s.w - x0, y2 = rand(0, 1) * s.h, huong = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax) * 57.3 + 90;
      const a = huong(x0, y0, x1, y1), b = a + ((huong(x1, y1, x2, y2) - a + 540) % 360) - 180;
      run(put(s.truoc, one(props), s.u * to * rand(0.8, 1.3)), range(17).map(k => { const q = k / 8 - (k > 8 ? 1 : 0), v = k % 2 ? 7 : -7; return k <= 8 ? at(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, a + v) : at(x1 + (x2 - x1) * q, y1 + (y2 - y1) * q, b + v); }), 2200, rand(0, 250));
    }
  },
};

// Mỗi thẻ: [tiếng, dáng của hình trên thẻ, ...các chuyển động]
export const SCENE = {
  // Thẻ giới thiệu trò riêng của bản đồ, hiện lúc mở ván
  'tro-viet': ['nuoc', 'lac', ['nuoc', ['chonoi'], { cao: 0.42, n: 4, to: 0.24 }]],
  'tro-nhat': ['chuong', 'troi', ['ngang', ['tro-nhat'], { to: 0.5, y: 0.8, ms: 1500, nhun: 0 }], ['mua', ['dao'], { n: 18, to: 0.07, xien: -160 }]],
  'tro-anh': ['home', 'nay', ['mua', ['i-xu', 'la'], { n: 26, to: 0.09, nay: true }]],
  'tro-gioi': ['rocket', 'troi', ['bay', ['maybay', 'khoi'], { to: 0.42 }], ['tha', ['v-dau', 'v-dat'], { n: 14, to: 0.11 }]],
  'tro-cotich': ['chim', 'troi', ['bay', ['chimthan', 'may'], { to: 0.42 }], ['tha', ['v-khe', 'i-xu'], { n: 18, to: 0.1 }]],
  veso: ['six', 'nay', ['mua', ['veso', 'i-xu'], { n: 26 }], ['phao', [], { n: 3 }]],
  saurieng: ['land', 'nay', ['mua', ['saurieng'], { n: 13, to: 0.2, nay: true }]],
  livestream: ['bubble', 'lac', ['tha', ['tim', 'tim', 'livestream'], { n: 20, to: 0.12, ms: 1700 }]],
  sotdat: ['rocket', 'lac', ['tha', ['lua'], { n: 24, to: 0.2, ms: 1200 }], ['quet', [O], { n: 4, ms: 420 }]],
  caove: ['rattle', 'lac', ['cao', []]],
  hoadang: ['ice', 'troi', ['dem', []], ['tha', ['hoadang'], { n: 13, to: 0.2, ms: 2300 }]],
  sanmay: ['whoosh', 'troi', ['may', ['may']]],
  maybay: ['rocket', 'troi', ['bay', ['maybay', 'khoi'], { to: 0.5 }]],
  tauhoa: ['coi', 'lac', ['ngang', ['tauhoa', 'toa'], { n: 5, to: 0.34, y: 0.84, cach: 0.94, ms: 2300, nhun: 0.008 }]],
  phuot: ['kick', 'lac', ['ngang', ['phuot'], { n: 3, to: 0.32, y: 0.84, cach: 1.5, ms: 1700, nhun: 0.05 }], ['ngang', ['la'], { n: 5, to: 0.08, y: 0.62, cach: 4, ms: 1200, nhun: 0.09 }]],
  xedap: ['chuong', 'lac', ['ngang', ['xedap'], { to: 0.42, ms: 2100, nhun: 0.015 }], ['mua', ['la', 'dao'], { n: 16, to: 0.07, xien: -160 }]],
  quenvi: ['slip', 'lac', ['no', ['v-hoi'], { n: 12, to: 0.13 }], ['ngang', ['quenvi'], { chieu: -1, to: 0.3, ms: 1900, nhun: 0.1 }]],
  xeom: ['toss', 'xoay', ['ngang', ['phuot'], { y: 0.86, to: 0.34, ms: 1500 }], ['ngang', ['xeom'], { y: 0.2, to: 0.3, chieu: -1, ms: 1500, nhun: 0.05 }]],
  ketxe: ['coi', 'lac', ['ngang', ['otodo', 'oto', 'otovang', 'otodo', 'oto', 'otovang', 'phuot'], { n: 7, to: 0.3, y: 0.86, cach: 0.93, ms: 1900, dung: true }], ['tha', ['khoi'], { n: 9, to: 0.16 }]],
  vexe: ['coi', 'troi', ['ngang', ['vexe'], { to: 0.62, y: 0.74, ms: 2200, nhun: 0.015 }], ['mua', ['v-sao'], { n: 10, to: 0.07 }]],
  caphe: ['ice', 'lac', ['dong', ['caphe'], { to: 0.55 }], ['no', ['da'], { n: 16, to: 0.11 }]],
  anoc: ['dizzy', 'xoay', ['loc', ['xoan', 'anoc'], { n: 12, to: 0.14 }]],
  thoxay: ['bonk', 'nay', ['xay', ['gach'], { hang: 3 }]],
  bao: ['sam', 'lac', ['quet', ['#ffffff'], { n: 3, ms: 520 }], ['mua', ['giot'], { n: 34, to: 0.09, xien: 130, nhanh: 1.9 }], ['bay', ['ton', 'la', 'giot'], { to: 0.4, vay: 25 }]],
  locxoay: ['sam', 'xoay', ['loc', ['v-nha', 'la', 'ton', 'gach', 'v-nha'], { lon: 'locxoay', n: 18, vong: 3 }]],
  chutro: ['item', 'xoay', ['dong', ['chutro'], { xoay: 360 }], ['mua', ['v-nha'], { n: 9, to: 0.1, nay: true }]],
  luatsu: ['stamp', 'lac', ['dong', ['v-giay'], { to: 0.42 }], ['dong', ['luatsu'], { to: 0.4, x: -1 }]],
  dendo: ['hu', 'lac', ['quet', [R, Y], { n: 3, ms: 340 }], ['ngang', ['dendo'], { y: 0.3, to: 0.3, ms: 2300, nhun: 0 }]],
  thanhtra: ['hu', 'lac', ['quet', [B, R], { n: 4, ms: 240 }], ['dong', ['thanhtra'], { to: 0.45, x: -1 }]],
  hanglau: ['bonk', 'lac', ['mua', ['thung'], { n: 10, to: 0.18, nay: true }], ['dong', ['hanglau'], { to: 0.45 }]],

  lixi: ['six', 'nay', ['no', ['lixi', 'lixi', 'i-xu'], { n: 22, to: 0.15 }], ['mua', ['dao'], { n: 14, to: 0.07 }]],
  banhchung: ['pop', 'nay', ['mua', ['banhchung'], { n: 12, to: 0.17, nay: true }], ['mua', ['la'], { n: 10, to: 0.08 }]],
  bunbo: ['bubble', 'troi', ['tha', ['khoi'], { n: 12, to: 0.22 }], ['dong', ['bunbo'], { to: 0.52, lac: 3 }]],
  chonoi: ['nuoc', 'troi', ['nuoc', ['chonoi'], { cao: 0.26, n: 3, to: 0.36 }]],
  capga: ['ga', 'nay', ['ngang', ['capga'], { n: 2, to: 0.32, y: 0.82, cach: 1.2, ms: 2100, nhun: 0.12, buoc: 6 }], ['mua', ['long'], { n: 14, to: 0.08 }]],
  heodat: ['crack', 'lac', ['vo', ['heodat', 'i-xu', 'i-xu', 'v-tien'], { n: 26 }]],
  baucua: ['dice', 'lac', ['vo', ['baucua', 'v-xx'], { n: 9 }]],
  trano: ['coin', 'nay', ['vao', ['i-xu', 'v-tien', 'trano'], { n: 22 }]],
  lalanh: ['chuong', 'troi', ['loc', ['la', 'lalanh', 'tim'], { n: 15, vong: 1 }]],
  suadinh: ['bonk', 'nay', ['xay', ['ngoi'], { hang: 2, to: 0.2 }], ['dong', ['suadinh'], { to: 0.5 }]],
  trangnguyen: ['home', 'nay', ['no', ['trangnguyen', 'v-cuon', 'v-cup'], { n: 15, to: 0.16 }], ['phao', [], { n: 5 }]],
  damcuoi: ['double', 'troi', ['tha', ['tim', 'damcuoi', 'dao'], { n: 18, to: 0.14 }], ['quet', [P], { n: 3, ms: 600 }]],
  trieucuong: ['nuoc', 'troi', ['nuoc', ['trieucuong', 'dep', 'v-gui', 'dep', 'chen'], { cao: 0.6, n: 5, to: 0.24 }]],
  hocphi: ['no', 'lac', ['mua', ['v-cuon', 'hocphi'], { n: 14, to: 0.13, nay: true }], ['mua', ['v-tien'], { n: 8, to: 0.1 }]],
  mocvi: ['flight', 'troi', ['bay', ['mocvi', 'i-xu', 'v-tien'], { to: 0.42, n: 14, vay: 14 }]],
  manhdat: ['pop', 'nay', ['moc', ['mam', 'mam', 'manhdat'], {}]],
  mualan: ['trong', 'nay', ['ngang', ['mualan'], { n: 2, to: 0.42, y: 0.74, cach: 1.3, ms: 2200, nhun: 0.2, buoc: 5 }], ['mua', ['dao', 'i-xu'], { n: 16, to: 0.07 }]],
  moi: ['crack', 'lac', ['bo', ['kien'], { n: 15 }]],
  giaothua: ['phao', 'nay', ['dem', []], ['phao', [], { n: 8 }]],
  cachep: ['flight', 'troi', ['nuoc', [], { cao: 0.22, n: 0 }], ['bay', ['cachep', 'giot', 'may'], { to: 0.5, ms: 1700, vay: 10 }]],
  thayboi: ['ice', 'xoay', ['dem', []], ['loc', ['v-sao', 'v-lap'], { n: 16, to: 0.1, vong: 1.2 }]],
  angio: ['double', 'troi', ['vao', ['chen', 'v-nguoi', 'angio'], { n: 16, to: 0.17 }]],
  ngunuong: ['dizzy', 'troi', ['dem', []], ['tha', ['z'], { n: 13, to: 0.17, ms: 2400 }]],
  ongba: ['chuong', 'troi', ['quet', [Y], { n: 2, ms: 1000 }], ['tha', ['khoi'], { n: 15, to: 0.26, ms: 2400 }]],
  danhbac: ['hu', 'xoay', ['no', ['danhbac', 'v-xx', 'v-tien'], { n: 18, to: 0.15 }], ['quet', [B, R], { n: 3, ms: 240 }]],
};
export function scene(id, rung) { // trả về [lớp sau thẻ, lớp trước thẻ]
  const lop = ['sau', 'truoc'].map(k => h('div', { class: `canh ${k}` })), { w, h: cao } = stage();
  for (const [move, props, opts] of (SCENE[id] ?? []).slice(2)) MOVES[move]({ sau: lop[0], truoc: lop[1], w, h: cao, u: Math.min(w, cao), rung }, props, opts ?? {});
  return lop;
}
