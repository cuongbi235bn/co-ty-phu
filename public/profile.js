// Hồ sơ, tủ đồ và cửa hàng. Nhận hồ sơ từ server, gửi yêu cầu qua send() mà client.js đưa vào.
import { REGIONS } from './board.js';
import { SLOTS, ITEMS, itemOf, has, missions, level, TITLES, progress, titleName } from './shop.js';
import { portrait, thumb, tryOn } from './studio.js';
import { sfx } from './sound.js';
import { h, $, button, toast, icon, money, memo, tem, tems, tile, medal, facts, lettering } from './ui.js';
import { lift } from './intro.js';

export let me = null;
let ask, send, team = () => 0;
let slot = 'figure', picked = null, onlyMine = false, page = 'gift';

const coins = n => h('span', { class: 'xu' }, icon('i-xu'), n.toLocaleString('vi-VN'));
const ready = () => missions(me).filter(m => m.count >= m.goal && !m.got).length;

export function setup(options) { ({ ask, send, team } = options); }
export function update(user) {
  if (me?.login && !user.login) bye = 'Đã đăng xuất. Đăng nhập lại hoặc chơi khách nhé';
  me = user;
  if (me.login && $('gate').open) $('gate').close();
  $('sign').hidden = me.gate === 'none';
  $('sign').textContent = me.login ? 'Tài khoản' : 'Đăng nhập';
  $('sign').classList.toggle('in', !!me.login);
  const { level: lv, xp, need } = level(me.stats);
  $('meFace').src = portrait(me.gear, team());
  $('meName').textContent = me.name || 'Khách';
  $('meLevel').replaceChildren(tem('mai', `Cấp ${lv}`, 'gold'), bar(xp, need, 'Kinh nghiệm'));
  $('meGift').hidden = !ready();
  $('openMe').setAttribute('aria-label', `Hồ sơ của ${me.name || 'bạn'}, cấp ${lv}${ready() ? `, có ${ready()} quà chưa nhận` : ''}`);
  $('purse').replaceChildren(coins(me.coins));
  $('openShop').setAttribute('aria-label', `Cửa hàng, bạn có ${me.coins} xu`);
  if ($('shop').open) drawShop();
  if ($('profile').open) drawProfile();
}
function redraw(draw) { // vẽ lại mà không mất chỗ đang bấm và chỗ đang cuộn
  const id = document.activeElement?.id, top = document.querySelector('.scroll')?.scrollTop;
  draw();
  if (id) $(id)?.focus({ preventScroll: true });
  const list = document.querySelector('dialog[open] .scroll');
  if (list && top) list.scrollTop = top;
}

/* Cửa hàng và tủ đồ */
const SLOT = { figure: 'nguoi', hat: 'non', back: 'gui', dice: 'xx', trail: 'lap' };
export function openShop(mine = false) {
  onlyMine = mine === true;
  picked = me.gear[slot];
  drawShop();
  $('shop').showModal();
}
function choose(id) { picked = id; drawShop(); }
const drawShop = () => redraw(() => {
  const look = { ...me.gear, [slot]: picked }, now = itemOf(picked), mine = has(me, now), on = me.gear[slot] === picked, short = now.price - me.coins;
  tryOn($('model'), look, team(), slot);
  $('shopCoins').replaceChildren(coins(me.coins));
  $('shopMode').replaceChildren(...[[false, 'tiem', 'Cửa hàng'], [true, 'ao', 'Tủ đồ']].map(([v, id, text]) =>
    button(`mode-${v}`, [icon(`v-${id}`), text], () => { onlyMine = v; picked = me.gear[slot]; drawShop(); }, { 'aria-pressed': String(onlyMine === v) })));
  $('slots').replaceChildren(...Object.entries(SLOTS).map(([k, text]) =>
    button(`slot-${k}`, [icon(`v-${SLOT[k]}`), text], () => { slot = k; picked = me.gear[k]; drawShop(); }, { 'aria-pressed': String(slot === k) })));
  const list = ITEMS.filter(i => i.slot === slot && (!onlyMine || has(me, i))), card = i => {
    const own = has(me, i), worn = me.gear[slot] === i.id;
    return button(`item-${i.id}`, h('img', { src: thumb(i, me.gear, team()), alt: '' }), () => choose(i.id), { class: worn ? 'worn' : '', 'aria-pressed': String(picked === i.id) },
      h('strong', {}, i.name), worn ? tem('dung', 'Đang dùng', 'green') : own ? tem('ao', 'Đã có') : h('span', { class: 'tem gold' }, coins(i.price)));
  };
  $('goods').replaceChildren(...(slot !== 'figure' ? list.map(card) : Object.entries(REGIONS).flatMap(([k, text]) => {
    const some = list.filter(i => i.region === k);
    return some.length ? [h('h3', {}, icon('v-dat'), text), ...some.map(card)] : [];
  })));
  $('itemInfo').replaceChildren(h('strong', {}, now.name), h('p', {}, now.desc));
  $('take').replaceChildren(...[on ? [icon('v-dung'), 'Đang dùng'] : mine ? 'Dùng món này' : short > 0 ? `Còn thiếu ${short} xu` : ['Mua ', coins(now.price)]].flat());
  $('take').disabled = on || (!mine && short > 0);
  $('take').onclick = async () => {
    const r = await send(mine ? 'wear' : 'buy', { id: picked });
    if (r.ok) { sfx(mine ? 'pop' : 'item'); if (!mine) toast(`Đã mua ${now.name}`); }
  };
});

/* Hồ sơ */
export function openProfile(to) {
  page = to ?? (ready() || me.login ? 'gift' : page);
  drawProfile();
  $('profile').showModal();
}
const bar = (n, goal, label, text) => h('div', { class: `bar${text ? ' told' : ''}`, role: 'progressbar', 'aria-label': label, 'aria-valuenow': n, 'aria-valuemax': goal, style: `--p:${n / goal}` }, text && h('span', {}, text));
const TASK = { login: 'dung', play: 'xx', win: 'cup', three: 'vong' };
const TITLE = { dantinh: 'xx', phuho: 'tien', bamien: 'dat', khachsan: 'ks', daigia: 'set', haluat: 'cuon', typhu: 'vuong' };
const PAGES = {
  gift: ['qua', 'Quà hôm nay', () => missions(me).map(m => h('div', { class: 'task' }, tile(TASK[m.id]), h('div', {}, h('strong', {}, m.name), bar(m.count, m.goal, m.name, `${m.count}/${m.goal}`)),
    button(`claim-${m.id}`, m.got ? [icon('v-dung'), 'Đã nhận'] : coins(m.coins), async () => { if ((await send('claim', { id: m.id })).ok) sfx('item'); },
      { class: 'primary', disabled: m.got || m.count < m.goal, 'aria-label': m.got ? `${m.name}, đã nhận` : `Nhận ${m.coins} xu: ${m.name}` })))
    .concat(h('h3', {}, icon('i-xu'), 'Xu sau mỗi ván'), facts([['nguoi', 'Chơi với bạn bè', coins(60)], ['cup', 'Thắng bạn bè', coins(120)], ['may', 'Chơi với máy', coins(30)], ['cup', 'Thắng máy', coins(60)]]))],
  title: ['sao', 'Danh hiệu', () => TITLES.map(t => {
    const n = progress(me.stats, t), open = n >= t.goal, on = me.title === t.id;
    return h('div', { class: `task${open ? '' : ' shut'}${on ? ' on' : ''}` }, tile(TITLE[t.id]), h('div', {}, h('strong', {}, t.name), h('p', {}, t.how), !open && bar(n, t.goal, t.name, `${n.toLocaleString('vi-VN')}/${t.goal.toLocaleString('vi-VN')}`)),
      !open ? tem('khoa', 'Chưa mở', 'grey') : button(`title-${t.id}`, on ? 'Gỡ xuống' : 'Đeo', () => send('title', { id: on ? null : t.id }), { class: on ? '' : 'primary' }));
  })],
  account: ['khoa', 'Tài khoản', () => [
    h('div', { class: 'say' }, tile('nguoi'), h('p', {}, me.place ?? (me.login ? [h('strong', {}, me.login), h('br'), 'Đăng nhập ở máy khác bằng tên này là có đủ xu, đồ và danh hiệu.'] : 'Bạn đang chơi khách, hồ sơ nằm trên trình duyệt này. Có tài khoản thì sang máy khác vẫn còn xu và đồ.'))),
    me.login ? button('logout', [icon('i-ra'), 'Đăng xuất'], async () => { if ((await send('logout', { token: memo.get('ctp-ma'), guest: memo.get('ctp-khach') })).ok) $('profile').close(); })
      : me.gate !== 'none' && button('toGate', 'Đăng nhập', signIn, { class: 'primary' }),
  ].filter(Boolean)],
};
const drawProfile = () => redraw(() => {
  const { games, wins } = me.stats, { level: lv, xp, need } = level(me.stats);
  $('who').replaceChildren(h('div', { class: 'scene' }, h('img', { src: portrait(me.gear, team()), alt: '' }), medal(lv)),
    h('div', {}, h('strong', {}, me.name || 'Khách'), tems(me.title ? tem('sao', titleName(me.title), 'gold') : tem('sao', 'Chưa đeo danh hiệu', 'grey')), bar(xp, need, 'Kinh nghiệm', `${xp}/${need}`)));
  $('stats').replaceChildren(...[facts([['xx', 'Đã chơi', games], ['cup', 'Thắng', wins], ['ks', 'Công trình cấp 5', me.stats.hotels], ['tien', 'Tài sản cao nhất', money(me.stats.best)]])]);
  $('pages').replaceChildren(...Object.entries(PAGES).map(([k, [id, text]]) => button(`page-${k}`, [icon(`v-${id}`), text], () => { page = k; drawProfile(); }, { 'aria-pressed': String(page === k) })));
  $('page').replaceChildren(...PAGES[page][2]());
});

/* Cổng vào game, theo Sói Ơi: đăng nhập, đăng ký hoặc chơi khách. Chọn chơi khách thì trong tab này không hỏi lại */
const form = $('gateForm');
let guest = false, bye = '';
try { guest = sessionStorage.getItem('ctp-cong') === 'khach'; } catch {}
function setGuest(on) { guest = on; try { sessionStorage.setItem('ctp-cong', on ? 'khach' : ''); } catch {} }
export async function gate() { // me.gate do net.js đặt: 'claude' là bản artifact, 'none' là bản không có chỗ giữ tài khoản
  const { classList } = document.body, needed = () => me && !me.login && me.gate !== 'none' && !guest;
  if (!needed() || classList.contains('gated')) return;
  classList.add('gated'); // giấu sảnh trước khi màn chờ kéo lên
  await lift();
  if (!needed()) return classList.remove('gated');
  form.dataset.gate = me.gate ?? '';
  register(false);
  $('called').value = me.name || $('name').value;
  $('gateSay').textContent = bye;
  bye = '';
  $('gate').showModal();
}
function signIn() { setGuest(false); $('profile').close(); gate(); }
function register(on) {
  form.classList.toggle('new', on);
  $('tabIn').setAttribute('aria-pressed', String(!on));
  $('tabUp').setAttribute('aria-pressed', String(on));
  $('called').disabled = !on;
  $('password').autocomplete = on ? 'new-password' : 'current-password';
  $('gateGo').textContent = on ? 'Tạo tài khoản' : 'Vào chơi';
  $('gateSay').textContent = '';
}
function peek(on) {
  $('password').type = on ? 'text' : 'password';
  $('peek').setAttribute('aria-pressed', String(on));
  $('peek').setAttribute('aria-label', on ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
}
async function enter(kind, data) {
  const old = memo.get('ctp-ma');
  form.inert = true;
  $('gateSay').textContent = '';
  const r = await ask(kind, data);
  form.inert = false;
  if (r.error) { $('gateSay').textContent = r.error; return; }
  if (kind === 'login' && old) memo.set('ctp-khach', old); // đăng xuất thì về lại hồ sơ khách này
  toast(kind === 'login' ? `Chào mừng trở lại, ${me.name || 'bạn'}!` : 'Đã tạo tài khoản, xu và đồ được giữ nguyên');
}
$('gate').querySelector('h1').append(lettering('Cờ', 'nho'), lettering('Tỷ Phú'));
$('tabIn').onclick = () => register(false);
$('tabUp').onclick = () => register(true);
$('peek').onclick = () => peek($('password').type === 'password');
$('viaClaude').onclick = () => enter('login');
$('asGuest').onclick = () => $('gate').close();
form.onsubmit = e => {
  e.preventDefault();
  enter(form.classList.contains('new') ? 'register' : 'login', { login: $('login').value, password: $('password').value, name: $('called').value });
};
$('gate').onclose = () => { // bấm Chơi khách, phím Esc, hoặc vừa đăng nhập xong
  setGuest(!me.login);
  document.body.classList.remove('gated');
  document.body.append($('toast'));
  form.reset();
  peek(false);
};
$('sign').onclick = () => (me.login ? openProfile('account') : signIn());
$('openMe').onclick = () => openProfile();
$('openShop').onclick = () => openShop();
$('wardrobe').onclick = () => { $('profile').close(); openShop(true); };
