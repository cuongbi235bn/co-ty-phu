// Intro BeeStudio, chép từ Mã Đáo để các game cùng một thương hiệu. Con ong là chữ B: thân làm nét sổ, hai cánh làm hai bụng chữ.
// Nạp riêng trước client.js và chỉ cần hai file nhẹ, nên màn chạm hiện ngay trong lúc máy còn tải Three.js.
import { wake, intro } from './sound.js';
import { lettering } from './ui.js';
const svg = inner => `<svg viewBox="0 0 216 250" xmlns="http://www.w3.org/2000/svg" stroke="#44283a" stroke-width="12" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const wings = '<g fill="#fff8e3"><path d="M80 126V52Q96 32 132 32C170 32 188 54 184 82C180 112 146 126 80 126Z"/><path d="M80 126C156 122 206 136 206 174C206 206 176 220 140 220Q100 220 80 200Z"/></g><g fill="#9fdbe6" stroke="none"><path d="M112 104V66Q120 56 136 56C152 56 160 66 158 78C155 94 138 103 112 104Z"/><path d="M112 149C146 146 179 152 179 174C179 190 162 196 142 196Q122 196 112 184Z"/></g>';
const body = '<path d="M46 42C42 24 32 16 20 17M78 40C80 24 88 14 102 13" fill="none" stroke-width="9"/><g fill="#44283a" stroke="none"><circle cx="19" cy="17" r="9"/><circle cx="103" cy="13" r="9"/></g><path d="M48 218L61 240L74 218Z" fill="#44283a"/><rect x="20" y="36" width="82" height="190" rx="41" fill="#ffb52e"/><g fill="#44283a" stroke="none"><path d="M20 116Q61 130 102 116V140Q61 154 20 140Z"/><path d="M20 164Q61 178 102 164V187Q61 201 21 187Z"/><ellipse cx="46" cy="78" rx="7.5" ry="10"/><ellipse cx="77" cy="78" rx="7.5" ry="10"/></g><g fill="#fff" stroke="none"><circle cx="44" cy="74" r="3"/><circle cx="75" cy="74" r="3"/></g><path d="M54 94Q62 102 70 94" fill="none" stroke-width="5.5"/><g fill="#f0603f" stroke="none"><ellipse cx="36" cy="95" rx="6" ry="4.5"/><ellipse cx="87" cy="95" rx="6" ry="4.5"/></g>';
const comb = '<svg viewBox="0 0 120 144" aria-hidden="true" stroke="#44283a" stroke-width="7" stroke-linejoin="round"><path d="M60 18L112 48V108L60 138L8 108V48Z" fill="#a8301c"/><g><path d="M60 6L112 36V96L60 126L8 96V36Z" fill="#f0603f"/><path d="M19 88V42L60 18.5" fill="none" stroke="#ff9a78" stroke-linecap="round"/><path d="M46 42L86 66L46 90Z" fill="#fff8e3"/></g></svg>';

const load = document.getElementById('load'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seen, skip, begun = Promise.resolve();
try { seen = sessionStorage.getItem('ctp-intro'); sessionStorage.setItem('ctp-intro', '1'); } catch {} // mỗi tab chỉ phát một lần
const tapped = new Promise(r => { skip = r; });
const pause = ms => new Promise(r => setTimeout(r, ms)), until = ms => Promise.race([tapped, pause(ms)]);
if (!seen) { // trình duyệt chỉ cho phát tiếng sau một cú bấm, nên mời chạm trước rồi ong mới bay
  load.classList.add('goicham');
  load.insertAdjacentHTML('afterbegin', `<button id="chamvao" type="button">${comb}</button>`);
  const start = load.firstChild;
  start.append(lettering('Chạm để bắt đầu'));
  start.focus(); // bàn phím thì bấm Enter hoặc phím cách
  begun = new Promise(r => {
    start.onclick = () => { start.remove(); r(Promise.race([wake(), pause(500)])); }; // chờ loa bật lên cho tiếng khớp hình, quá nửa giây thì bay luôn
  }).then(fly);
}
function fly() {
  let start = performance.now();
  requestAnimationFrame(t => { start = t; }); // hoạt ảnh chỉ bắt đầu từ khung hình kế tiếp
  const play = late => intro(() => (load.classList.contains('lift') ? Infinity : late())); // màn đã kéo lên thì thôi
  load.classList.replace('goicham', 'intro');
  load.insertAdjacentHTML('afterbegin', `<div class="studio" role="img" aria-label="BeeStudio"><i class="bee"><i class="pose"><i class="wing">${svg(wings)}</i>${svg(body)}</i></i>${[...'eeStudio'].map((c, i) => `<b style="--i:${7 - i}">${c}</b>`).join('')}</div>`);
  play(still ? () => 1.5 : () => (performance.now() - start) / 1000);
  // Bấm để bỏ qua: hiện chữ đang dựng trước, kịp vẽ một khung rồi mới dựng. Tiếng thì nhảy tới đoạn ong đậu.
  const hurry = () => {
    if (load.classList.contains('intro') && !load.classList.contains('lift')) play(() => 1.5);
    load.classList.remove('intro'); setTimeout(skip, 60);
  };
  for (const e of ['pointerup', 'keydown']) addEventListener(e, hurry, { once: true }); // chạm ngón tay thì phải tới pointerup trình duyệt mới cho phát tiếng
}
const over = begun.then(() => until(seen ? 0 : still ? 1000 : 2700));

// Dựng bàn cờ làm máy đứng hình một lúc, nên chờ ong đậu và chữ đứng yên rồi mới dựng.
export const settled = begun.then(() => until(seen || still ? 60 : 2050));
export async function lift() {
  await over;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); // bàn cờ vẽ xong lần đầu rồi màn mới kéo lên, khỏi khựng
  load.onanimationend = e => { if (e.target === load) load.remove(); };
  load.classList.add('lift');
}
