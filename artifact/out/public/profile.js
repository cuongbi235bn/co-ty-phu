// Hồ sơ, tủ đồ và cửa hàng. Nhận hồ sơ từ server, gửi yêu cầu qua send() mà client.js đưa vào.
import { MAPS } from './maps.js';
import { SLOTS, ITEMS, STREAK, LEVEL_COINS, TITLE_COINS, itemOf, has, missions, streak, level, reward, TITLES, progress, titleName } from './shop.js';
import { portrait, thumb, tryOn, backdrop } from './studio.js';
import { sfx } from './sound.js';
import { h, $, stage, button, toast, icon, money, memo, sure, tem, tems, tile, medal, facts, lettering } from './ui.js';
import { lift } from './intro.js';

export let me = null;
let ask, send, team = () => 0, room = () => null; // room(): người trong phòng chờ, null là không ở phòng chờ
let slot = 'figure', picked = null, onlyMine = false, page = 'gift';

const coins = n => h('span', { class: 'xu' }, icon('i-xu'), n.toLocaleString('vi-VN'));
const ready = () => missions(me).filter(m => m.count >= m.goal && !m.got).length;

export function setup(options) { ({ ask, send, team, room } = options); }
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

/* Cửa hàng và tủ đồ. Đồ xếp theo kệ: ba miền có kệ riêng cho nhân vật, còn lại mỗi bản đồ một kệ */
const SHELVES = [...Object.entries(MAPS.viet.regions).map(([k, text]) => [k, 'dat', text]), ...Object.entries(MAPS).map(([k, m]) => [k, m.trick.icon, m.name])];
const SLOT = { figure: 'nguoi', hat: 'non', back: 'gui', dice: 'xx', trail: 'lap', canh: 'nui' };
export function openShop(mine = false) {
  onlyMine = mine === true;
  picked = me.gear[slot];
  drawShop();
  $('shop').showModal();
}
function choose(id) { picked = id; drawShop(); }
let round = 0;
function develop(shots) { // món chưa có ảnh thì chụp dần qua từng khung hình, để mở cửa hàng không bị khựng
  const mine = ++round, run = () => {
    if (mine !== round) return;
    for (const t = performance.now(); shots.length && performance.now() - t < 12;) shots.shift()();
    if (shots.length) requestAnimationFrame(run);
  };
  run();
}
const drawShop = () => redraw(() => {
  const look = { ...me.gear, [slot]: picked }, now = itemOf(picked), mine = has(me, now), on = me.gear[slot] === picked, gift = !mine && now.price === Infinity, short = gift ? 0 : now.price - me.coins;
  tryOn($('model'), look, team(), slot);
  const fit = $('model').parentElement;
  fit.setAttribute('style', backdrop(look.canh, stage().w < stage().h * 0.8 ? 'wide' : 'tall')); // điện thoại dọc thì khung thử đồ nằm ngang
  fit.classList.toggle('phongnen', slot === 'canh');
  $('shopCoins').replaceChildren(coins(me.coins));
  $('shopMode').replaceChildren(...[[false, 'tiem', 'Cửa hàng'], [true, 'ao', 'Tủ đồ']].map(([v, id, text]) =>
    button(`mode-${v}`, [icon(`v-${id}`), text], () => { onlyMine = v; picked = me.gear[slot]; drawShop(); }, { 'aria-pressed': String(onlyMine === v) })));
  $('slots').replaceChildren(...Object.entries(SLOTS).map(([k, text]) =>
    button(`slot-${k}`, [icon(`v-${SLOT[k]}`), text], () => { slot = k; picked = me.gear[k]; drawShop(); }, { 'aria-pressed': String(slot === k) })));
  const list = ITEMS.filter(i => i.slot === slot && (!onlyMine || has(me, i))), shots = [], card = i => {
    const own = has(me, i), worn = me.gear[slot] === i.id, img = slot === 'canh' ? h('span', { class: 'scene' }) : h('img', { alt: '' });
    shots.push(() => { if (slot === 'canh') img.setAttribute('style', backdrop(i.id, 'tall')); else img.src = thumb(i, me.gear, team()); });
    return button(`item-${i.id}`, img, () => choose(i.id), { class: worn ? 'worn' : '', 'aria-pressed': String(picked === i.id) },
      h('strong', {}, i.name), worn ? tem('dung', 'Đang dùng', 'green') : own ? tem('ao', 'Đã có') : i.price === Infinity ? tem('qua', `Quà ${STREAK.days} ngày`, 'gold') : h('span', { class: 'tem gold' }, coins(i.price)));
  };
  $('goods').replaceChildren(...SHELVES.flatMap(([k, id, text]) => {
    const some = list.filter(i => i.region === k);
    return some.length ? h('section', { class: some.length < 3 ? 'it' : '', style: `--n:${some.length}` }, h('h3', {}, icon(`v-${id}`), text), some.map(card)) : [];
  }));
  develop(shots);
  $('itemInfo').replaceChildren(h('strong', {}, now.name));
  $('take').replaceChildren(...[on ? [icon('v-dung'), 'Đang dùng'] : mine ? 'Dùng món này' : gift ? [icon('v-qua'), 'Xem điểm danh'] : short > 0 ? `Còn thiếu ${short} xu` : ['Mua ', coins(now.price)]].flat());
  $('take').disabled = on || (!mine && short > 0);
  $('take').onclick = async () => {
    if (gift) { $('shop').close(); return openProfile('gift'); }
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
async function invite(f, b) { // bản Vercel phải đi tìm người kia nên có thể mất vài giây
  b.disabled = true;
  b.textContent = 'Đang mời';
  if ((await send('invite', { ma: f.ma })).ok) toast(`Đã mời ${f.name}`);
  if ($('profile').open) drawProfile();
}
function showGift(mine) { // sang phòng thử đồ ngắm món quà của chuỗi điểm danh
  $('profile').close();
  slot = itemOf(STREAK.item).slot;
  openShop(mine);
  choose(STREAK.item);
  $(`item-${STREAK.item}`)?.scrollIntoView({ block: 'center' });
}
function week() { // bảy đồng tiền sáng dần theo số ngày điểm danh liền
  const gift = itemOf(STREAK.item), mine = has(me, gift), days = streak(me), n = days % STREAK.days || (days && missions(me)[0].got ? STREAK.days : 0);
  return h('div', { class: 'tuan' }, h('div', { class: 'scene' }, h('img', { src: portrait({ figure: gift.id, hat: 'goc', back: 'khong' }, team()), alt: '' })),
    h('div', {}, h('strong', {}, gift.name), h('p', {}, mine ? [`Cứ đủ ${STREAK.days} ngày liền nữa là được `, coins(STREAK.coins)] : `Điểm danh đủ ${STREAK.days} ngày liền là được tặng, nghỉ một ngày thì đếm lại.`),
      h('div', { class: 'ngay', role: 'img', 'aria-label': `Đã điểm danh ${n} trên ${STREAK.days} ngày` }, Array.from({ length: STREAK.days }, (_, i) => h('span', { class: i < n ? 'sang' : '' }, icon(i === STREAK.days - 1 ? 'v-qua' : 'i-xu'), h('b', {}, i + 1))))),
    button('ngam', mine ? 'Tủ đồ' : 'Ngắm thử', () => showGift(mine)));
}
async function take(id) {
  const had = has(me, itemOf(STREAK.item));
  if (!(await send('claim', { id })).ok) return;
  if (had && id === 'login' && streak(me) % STREAK.days === 0) toast(`Đủ ${STREAK.days} ngày liền, thêm ${STREAK.coins} xu`, 5000);
  if (had || !has(me, itemOf(STREAK.item))) return sfx('item');
  showGift(true);
  sfx('win');
  toast(`Đủ ${STREAK.days} ngày! ${itemOf(STREAK.item).name} là của bạn`, 5000);
}
const PAGES = {
  gift: ['qua', 'Quà hôm nay', () => [week()].concat(missions(me).map(m => h('div', { class: 'task' }, tile(TASK[m.id]), h('div', {}, h('strong', {}, m.name), bar(m.count, m.goal, m.name, `${m.count}/${m.goal}`)),
    button(`claim-${m.id}`, m.got ? [icon('v-dung'), 'Đã nhận'] : coins(m.coins), () => take(m.id),
      { class: 'primary', disabled: m.got || m.count < m.goal, 'aria-label': m.got ? `${m.name}, đã nhận` : `Nhận ${m.coins} xu: ${m.name}` }))))
    .concat(h('h3', {}, icon('i-xu'), 'Xu sau mỗi ván'), facts([['nguoi', 'Chơi với bạn bè', {}], ['cup', 'Thắng bạn bè', { won: true }], ['mai', 'Lên một cấp', LEVEL_COINS], ['may', 'Chơi với máy', { solo: true }], ['cup', 'Thắng máy', { won: true, solo: true }], ['may', 'Chỉ đấu một máy', 'Một nửa']]
      .map(([id, text, v]) => [id, text, typeof v === 'string' ? v : coins(typeof v === 'number' ? v : reward(v))])))],
  title: ['sao', 'Danh hiệu', () => TITLES.map(t => {
    const n = progress(me.stats, t), open = n >= t.goal, on = me.title === t.id;
    return h('div', { class: `task${open ? '' : ' shut'}${on ? ' on' : ''}` }, tile(TITLE[t.id]), h('div', {}, h('strong', {}, t.name), h('p', {}, t.how), !open && bar(n, t.goal, t.name, `${n.toLocaleString('vi-VN')}/${t.goal.toLocaleString('vi-VN')}`)),
      !open ? h('span', { class: 'tem gold', title: `Mở được thì có ${TITLE_COINS} xu` }, coins(TITLE_COINS)) : button(`title-${t.id}`, on ? 'Gỡ xuống' : 'Đeo', () => send('title', { id: on ? null : t.id }), { class: on ? '' : 'primary' }));
  })],
  friend: ['nguoi', 'Bạn bè', () => (me.friends.length ? me.friends.map(f => h('div', { class: 'task' },
    h('span', { class: 'face' }, h('img', { src: portrait({ figure: f.figure, hat: 'goc', back: 'khong' }, 0), alt: '' })), h('strong', {}, f.name),
    h('div', { class: 'ban' }, room() && (room().some(p => p.ma === f.ma) ? tem('dung', 'Đang ở đây', 'green') : button(`moi-${f.ma}`, 'Mời', e => invite(f, e.currentTarget), { class: 'primary', 'aria-label': `Mời ${f.name} vào phòng` })),
      button(`xoa-${f.ma}`, icon('i-dong'), async () => { if (await sure(`Xóa ${f.name} khỏi danh sách bạn bè?`, 'Xóa', null, 'Giữ lại')) send('unfriend', { ma: f.ma }); }, { class: 'ic', 'aria-label': `Xóa ${f.name}` }))))
    : [h('div', { class: 'say' }, tile('nguoi'), h('p', {}, 'Chưa có bạn nào. Lần đầu gửi link rủ vào phòng, rồi bấm Kết bạn ở chỗ ngồi của người đó. Lần sau mời thẳng từ đây.'))])],
  account: ['khoa', 'Tài khoản', () => [
    h('div', { class: 'say' }, tile('nguoi'), h('p', {}, me.place ?? (me.login ? [h('strong', {}, me.login), h('br'), 'Đăng nhập ở máy khác bằng tên này là có đủ xu, đồ và danh hiệu.'] : 'Bạn đang chơi khách, hồ sơ nằm trên trình duyệt này. Có tài khoản thì sang máy khác vẫn còn xu và đồ.'))),
    me.login ? button('logout', [icon('i-ra'), 'Đăng xuất'], async () => { if ((await send('logout', { token: memo.get('ctp-ma'), guest: memo.get('ctp-khach') })).ok) $('profile').close(); })
      : me.gate !== 'none' && button('toGate', 'Đăng nhập', signIn, { class: 'primary' }),
  ].filter(Boolean)],
};
const drawProfile = () => redraw(() => {
  const { games, wins } = me.stats, { level: lv, xp, need } = level(me.stats);
  $('who').replaceChildren(h('div', { class: 'scene', style: backdrop(me.gear.canh, 'tall') }, h('img', { src: portrait(me.gear, team()), alt: '' }), medal(lv)),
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
export const skipGate = () => { if (!me.login) setGuest(true); }; // nhận lời mời vào thẳng phòng thì cổng không được bật ra đè lên
export async function gate(up) { // me.gate do net.js đặt: 'claude' là bản artifact, 'none' là bản không có chỗ giữ tài khoản
  const { classList } = document.body, needed = () => me && !me.login && me.gate !== 'none' && !guest;
  if (!needed() || classList.contains('gated')) return;
  classList.add('gated'); // giấu sảnh trước khi màn chờ kéo lên
  await lift();
  if (!needed()) return classList.remove('gated');
  form.dataset.gate = me.gate ?? '';
  register(up === true);
  $('called').value = me.name || $('name').value;
  $('gateSay').textContent = bye;
  bye = '';
  $('gate').showModal();
}
export function signIn(up) { setGuest(false); $('profile').close(); gate(up); }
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
