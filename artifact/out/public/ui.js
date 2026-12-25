// Vài hàm dựng giao diện dùng chung.
export const memo = { // trình duyệt chặn lưu trữ thì vẫn chơi được, chỉ không nhớ
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
export const still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // máy bật giảm chuyển động
export const $ = id => document.getElementById(id);
// Điện thoại cầm dọc thì style.css xoay cả trang nằm ngang lúc vào ván, nên cỡ màn và chỗ chạm phải tính theo trang đã xoay.
export const stage = () => ({ w: document.body.clientWidth, h: document.body.clientHeight });
export const point = e => (getComputedStyle(document.body).transform === 'none' ? [e.clientX, e.clientY] : [e.clientY, stage().h - e.clientX]);
export const money = n => `${n.toLocaleString('vi-VN')} tr`;

// Tên người chơi luôn đi qua textContent nên không chèn được HTML.
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (k.startsWith('on')) el[k] = v;
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  el.append(...kids.flat(Infinity).filter(x => x != null && x !== false));
  return el;
}
export const button = (id, label, onclick, props, ...more) => h('button', { id, type: 'button', onclick, ...props }, label, ...more);
export function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#${id}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}
/* Chữ dựng từng con, hai lớp chồng nhau: lớp sau là viền và độ dày, lớp trước là mặt chữ. Nhờ vậy viền chữ sau không đè lên mặt chữ trước */
export function lettering(text, cls = '') {
  const words = text.normalize('NFC').split(' ');
  const layer = name => { let i = 0; return h('span', { class: name }, words.flatMap((w, n) => [n ? ' ' : null, h('span', { class: 'w' }, [...w].map(c => h('i', { style: `--i:${i++}`, class: /[+−]/.test(c) && 'dau-tinh' }, c)))])); };
  return h('span', { class: `chu ${cls}`, role: 'img', 'aria-label': text }, layer('sau'), layer('truoc'));
}
// Tách tên người chơi đầu câu và số tiền trong câu để tô riêng: [tên, chữ, tiền, chữ, tiền, chữ...]
export function cutLine(text, names = []) {
  const name = names.filter(n => text.startsWith(`${n} `)).sort((a, b) => b.length - a.length)[0] ?? '';
  return [name, ...text.slice(name.length).split(/(\d[\d.]* tr(?!\p{L}))/u)];
}
export const rich = text => cutLine(text).slice(1).map((t, i) => (i % 2 ? h('b', { class: 'so' }, t) : t));

// Số chạy dần tới giá trị mới. Gọi lại với cùng giá trị thì không làm gì.
export function countTo(el, n, ms = 650, wait = 0) {
  const from = el.shown ?? n, t0 = performance.now() + wait, show = v => { el.shown = v; el.textContent = v.toLocaleString('vi-VN'); };
  if (el.goal === n) return;
  el.goal = n;
  if (still || document.hidden || from === n) return show(n);
  const step = now => {
    if (el.goal !== n) return;
    const k = Math.max(0, Math.min(1, (now - t0) / ms));
    show(Math.round(from + (n - from) * (1 - (1 - k) ** 3)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
export function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

/* Hình diễn một lần rồi tự dọn. Tab ẩn thì bỏ qua */
export function flash(el, ms, layer = 'cardPop') {
  if (document.hidden) return;
  $(layer).append(el);
  setTimeout(() => el.remove(), ms);
}
export const star = cls => { const s = icon('i-sao'); s.setAttribute('class', cls); return s; };
// Dải băng chạy ngang bàn: tới lượt mình, mở ván
export const banner = (text, img) => flash(h('div', { class: 'banner' }, h('span', { class: 'dai' }), star('mat'), img && h('img', { src: img, alt: '' }), lettering(text)), 1500);
// Khung truyện chen vào từ mép phải, học từ Mã Đáo
export const cutin = (text, imgs, color) => { if (!still) flash(h('div', { class: 'cutin', style: `--c:${color}` }, h('span', { class: 'net' }), h('div', {}, h('span', { class: 'slash' }), imgs.map(src => h('img', { src, alt: '' })), lettering(text))), 1300); };
// Xu bay từ quân cờ về thẻ người chơi. x, y tính theo trang như stage().
export function flyCoins([x, y], el, n) {
  if (still || document.hidden) return;
  const r = el.getBoundingClientRect(), [tx, ty] = point({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  for (let i = 0; i < n; i++) {
    const c = icon('i-xu'), a = Math.random() * 6.28, d = 26 + Math.random() * 34;
    c.setAttribute('class', 'flyer');
    $('pops').append(c);
    c.animate([
      { translate: `${x}px ${y}px`, scale: 0.3, easing: 'cubic-bezier(.2,.8,.4,1)' },
      { translate: `${x + Math.cos(a) * d}px ${y + Math.sin(a) * d}px`, scale: 1.15, offset: 0.38, easing: 'cubic-bezier(.6,-.1,.8,.6)' },
      { translate: `${tx}px ${ty}px`, scale: 0.6 },
    ], { duration: 620, delay: i * 45, fill: 'backwards' }).finished.then(() => c.remove());
  }
}
// Hộp hỏi thay cho confirm() và prompt(), hai hàm này bị chặn khi game nằm trong trang khác. Có link thì chỉ hiện link để chép.
export const sure = (text, yes, link, no = link ? 'Đóng' : 'Ở lại') => new Promise(done => {
  const box = h('dialog', { class: 'sure', 'aria-label': text, onclose: () => { document.body.append($('toast')); box.remove(); done(box.returnValue === 'yes'); } },
    h('div', { class: 'body' }, h('div', { class: 'say' }, tile(link ? 'link' : 'hoi'), h('p', {}, text)), link && h('input', { value: link, readonly: true, 'aria-label': 'Link mời', onfocus: e => e.target.select() }),
      h('div', { class: 'row' }, button('no', no, () => box.close()), yes && button('yes', yes, () => box.close('yes'), { class: 'primary' }))));
  document.body.append(box);
  box.showModal();
});
export function toast(text, ms = 3000) {
  const el = $('toast');
  el.textContent = text;
  (document.querySelector('dialog[open]') ?? document.body).append(el); // hộp thoại nằm trên mọi thứ, nên thông báo phải vào trong nó
  el.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('on'), ms);
}

/* Mỗi thông tin là một khối riêng có hình, không nối thành dòng chữ ngăn bằng dấu phẩy. Hình là các symbol "v-" trong index.html */
export const tem = (id, text, tone = '') => h('span', { class: `tem ${tone}`, title: text }, icon(`v-${id}`), h('span', {}, text));
export const tems = (...list) => h('div', { class: 'tems' }, list.filter(Boolean));
export const tile = id => h('span', { class: 'tile' }, icon(`v-${id}`));
export const medal = n => h('span', { class: 'medal' }, icon('v-mai'), h('span', {}, h('small', {}, 'Cấp '), h('b', {}, n)));
export const facts = list => h('dl', { class: 'facts' }, list.map(([id, label, value, tone]) => h('div', { class: tone }, h('dt', {}, icon(`v-${id}`), label), h('dd', {}, value))));
