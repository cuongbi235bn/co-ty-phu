import {
  BOARD, MAPS, SETTINGS, PRESETS, JAIL_FEE, MAX_PLAYERS, SPOTS, KHE, noSpot, trickOf, tide, soaked, stampPrize,
  boardOf, mapOf, squareName, owned, rent, cityRent, worth, hasHouses, buildError, buildCost, takeCost, takeError, groupOf,
} from './board.js';
import * as World from './world.js';
import { CONTINENT } from './trick.js';
import { TEAM, GROUP } from './paint.js';
import { portrait, sight, machine, thumb, backdrop } from './studio.js';
import { itemOf, MIN_ROUNDS, GUESS_BETS, GUESS_RATE, canBet, isFriend } from './shop.js';
import * as Profile from './profile.js';
import * as Voice from './voice.js';
import { $, h, button, money, toast, icon, memo, sure, stage, tem, tems, tile, medal, facts, lettering, cutLine, rich, countTo, replay, flash, star, banner, cutin, flyCoins, still } from './ui.js';
import { sfx, unlock, isMuted, setMuted, isMusic, setMusic } from './sound.js';
import { settled, lift } from './intro.js';
import { scene, sprite, SCENE } from './cards.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

const face = p => h('span', { class: 'face' }, h('img', { src: portrait(p.look, p.token), alt: '' }));
const who = (p, text = p.name) => h('span', { class: 'who', style: team(p.token) }, face(p), h('strong', {}, text));
const team = token => `--c:${TEAM[token]}`;
let board = BOARD, chu = MAPS.viet.chu; // 40 ô và phông tên thành phố của bản đồ đang chơi
const LIGHT = [1, 2, 3, 5]; // nhóm màu sáng, chữ trên nền này phải là màu mực
const tint = i => (board[i].type === 'city' ? `--ten:"${chu[i][0].split(':')[0]}";--g:${GROUP[board[i].group]};--t:${LIGHT.includes(board[i].group) ? '#3a1a22' : '#fff8e6'}` : '--g:#bfe9e4');

$('logo').append(lettering('Cờ', 'nho'), lettering('Tỷ Phú'));
// Hai nút chọn kiểu chơi: nhân vật của bạn đứng cùng bạn bè hoặc đứng cạnh máy
function drawModes(gear) {
  const pic = (id, team) => h('img', { src: portrait({ figure: id, hat: 'goc', back: 'khong' }, team), alt: '' }), mine = h('img', { src: portrait(gear, 0), alt: '' });
  const [a, b] = ['rua', 'vit', 'heo'].filter(id => id !== gear.figure);
  $('create').replaceChildren(h('span', { class: 'art' }, mine, pic(a, 1), pic(b, 3)), lettering('Tạo phòng'));
  $('solo').replaceChildren(h('span', { class: 'art' }, mine.cloneNode(), h('img', { src: machine(), alt: '' })), lettering('Chơi với máy'));
}

/* Bàn 3D và âm thanh */
const ready = settled.then(() => World.initWorld($('world'), i => openCell(i))).catch(e => {
  console.error(e);
  $('load').querySelector('p').textContent = 'Trình duyệt này không mở được đồ họa 3D. Thử Chrome, Edge hoặc Safari bản mới nhé';
  $('load').classList.add('fail');
  return new Promise(() => {}); // không có bàn cờ thì dừng ở đây
});
function look() {
  const { w, h } = stage();
  if (document.body.dataset.screen !== 'game') return World.setView('home', w / h < 0.8 ? { l: 6, r: 6, t: h * 0.27, b: h * 0.4 } : { l: w * 0.4, r: 34, t: 30, b: 10 });
  const p = $('players'), a = $('talk'), gap = h <= 560 ? 3 : 12, left = p.offsetLeft + p.offsetWidth + gap, wide = p.offsetWidth < w / 2, top = wide ? 8 : p.offsetTop + p.offsetHeight + 4;
  World.setView('game', wide ? { l: left, r: w - a.offsetLeft + gap, t: gap, b: gap } : { l: 4, r: 4, t: top, b: h - a.offsetTop + 6 });
  const [x0, x1, y] = World.lawn(), size = Math.max(262, Math.min(340, (x1 - x0) * 0.86)); // bảng thao tác đứng trên bãi cỏ giữa bàn, dưới đĩa xúc xắc
  for (const [k, v] of Object.entries({ x: (x0 + x1 - size) / 2, y: h - y + 4, w: size, cao: y - 4 - top })) $('game').style.setProperty(`--${k}`, `${Math.round(v)}px`);
}
function screen(name) { document.body.dataset.screen = name; look(); lift(); }
ready.then(() => addEventListener('resize', look));
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, unlock, { once: true }); // trình duyệt chỉ cho phát tiếng sau khi người chơi bấm, chạm ngón tay thì phải tới pointerup
document.addEventListener('click', e => { if (e.target.closest('button') && !e.target.closest('#roll')) sfx('click'); });
function drawSound() {
  $('sound').querySelector('use').setAttribute('href', isMuted() ? '#i-tat' : '#i-loa');
  $('sound').classList.toggle('off', isMuted()); $('sound').setAttribute('aria-pressed', String(!isMuted()));
  $('music').classList.toggle('off', !isMusic() || isMuted()); $('music').setAttribute('aria-pressed', String(isMusic()));
}
$('sound').onclick = () => { setMuted(!isMuted()); drawSound(); Voice.mute(); };
$('music').onclick = () => { setMusic(!isMusic()); drawSound(); };
drawSound();
$('full').hidden = !document.fullscreenEnabled; // iPhone không cho trang web mở toàn màn hình
$('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Trình duyệt không cho mở toàn màn hình'));
document.addEventListener('fullscreenchange', () => { // thoát bằng phím Esc hay nút Back thì hình trên nút cũng đổi theo
  const on = !!document.fullscreenElement;
  $('full').querySelector('use').setAttribute('href', on ? '#i-hep' : '#i-rong'); $('full').setAttribute('aria-pressed', String(on));
});

/* Cài game ra màn hình chính */
let offer = null; // hộp cài của trình duyệt. Máy cài rồi hoặc không cài được thì không có
const apple = navigator.standalone === false && navigator.maxTouchPoints > 1 && self === top; // iPhone, iPad chưa mở từ icon. Nằm trong trang claude.ai thì không cài được
$('install').hidden = !apple || !!memo.get('ctp-da-cai');
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; });
addEventListener('appinstalled', () => { $('install').hidden = true; });
$('install').onclick = () => {
  if (offer) { $('install').hidden = true; return offer.prompt(); } // mỗi lần báo chỉ mở được một hộp, bấm Hủy thì chờ trình duyệt báo lại
  $('guest').hidden = !!Profile.me?.login || Profile.me?.gate === 'none';
  $('guide').showModal();
};
$('signUp').onclick = () => { $('guide').close(); Profile.signIn(true); };
$('installed').onclick = () => { memo.set('ctp-da-cai', '1'); $('install').hidden = true; $('guide').close(); }; // Safari không cho biết đã cài hay chưa

/* Kết nối */
const socket = io({ auth: done => done({ token: memo.get('ctp-ma') }) });
let seat = null, state = null, skew = 0;

const ask = (event, data = {}) => new Promise(done => socket.emit(event, data, done));
async function send(event, data) {
  const r = await ask(event, data);
  if (r.error) toast(r.error);
  return r;
}
let busy = false, focused = null;
function lock() { // khóa bảng thao tác trong lúc chờ, để bấm hai lần liền chỉ tính một
  if ($('act').contains(document.activeElement)) focused = document.activeElement.id;
  $('act').inert = true;
}
function unlockAct() {
  $('act').inert = busy;
  if (busy || !focused) return;
  if (document.activeElement === document.body) ($(focused) ?? $('act')).focus({ preventScroll: true });
  focused = null;
}
async function play(type, data) {
  lock();
  const r = await send('act', { type, data });
  if (r.error) unlockAct(); // làm được thì trạng thái mới sẽ mở khóa
  return r;
}
let sold = 0; // lần bấm bán gần nhất
function sell(type, pos) { // bấm dồn bán nhà thì được, nhưng nút bán đất hiện ra đúng chỗ đó thì phải ngừng tay nửa giây mới nhận
  const quick = Date.now() - sold < 500;
  sold = Date.now();
  return $('act').inert || (quick && type === 'dropLand') ? {} : play(type, { pos });
}
Profile.setup({ ask, send, team: () => state?.players.find(p => p.id === seat?.id)?.token ?? 0, room: () => (seat && state && !state.game ? state.players : null) });
Voice.setup({ ask });
socket.on('voice', d => Voice.hear(d).catch(console.error));
socket.on('me', async ({ user, token, late }) => {
  if (token) memo.set('ctp-ma', token);
  await ready;
  if (late) lift().then(() => { sfx('item'); toast(`+${late} xu quà hôm trước bạn quên nhận`, 5000); });
  const changed = JSON.stringify(Profile.me?.gear) !== JSON.stringify(user.gear), switched = Profile.me && Profile.me.login !== user.login, met = Profile.me?.friends.length !== user.friends.length;
  Profile.update(user);
  if (changed) { World.setHero(user.gear); drawModes(user.gear); }
  if (switched || (user.name && document.activeElement !== $('name'))) $('name').value = user.name;
  if (switched) save({ ...saved(), name: user.name }); // tên nhớ trên máy là của người trước
  if (document.body.dataset.screen === 'home') Profile.gate();
  if (met && seat && state && !state.game) renderLobby(); // nút Kết bạn đổi theo
  if (bet?.open && state?.game) askWinner(state.game, view().me);
});
socket.on('connect_error', e => { if (!socket.active) { toast(e.message); setTimeout(() => socket.connect(), 5000); } });

const saved = () => { try { return JSON.parse(memo.get('ctp')) ?? {}; } catch { return {}; } };
const save = data => memo.set('ctp', JSON.stringify(data));

// Link mời có dạng #phong-ABCDE. Artifact chỉ chuyển được phần sau dấu # nên không dùng ?phong=
const invited = () => /^#phong-([a-z]{5})$/i.exec(location.hash)?.[1].toUpperCase();
const inviteLink = () => `${window.GAME_URL ?? location.origin + location.pathname}#phong-${seat.code}`;
function showInvite() {
  $('homeForm').classList.toggle('invited', !!invited());
  if (invited()) $('code').value = invited();
}
addEventListener('hashchange', () => { if (!seat) showInvite(); });

const TITLE = document.title;
function enter({ code, id, secret }) {
  seat = { code, id, secret };
  $('toast').classList.remove('on');
  save({ name: $('name').value || saved().name, ...seat });
  location.hash = `phong-${code}`;
  Voice.again();
}
async function goHome() {
  Voice.leave();
  crew = []; drawMics();
  await ready;
  seat = state = read = null;
  World.clear();
  document.title = TITLE;
  $('meta').replaceChildren();
  screen('home');
  if (!$('logo').querySelector('img')) $('logo').append(...['nga', 'nga'].map(id => h('img', { src: thumb({ id, slot: 'dice' }), alt: '' })));
  showInvite();
  $('cell').close(); betDismissed = false; bet?.close();
  Profile.gate();
}

let first = true;
socket.on('connect', async () => {
  const { name } = saved(), { code, secret } = seat ?? saved(), back = first || seat; // bị cửa sổ khác thay chỗ thì không giành lại
  first = false;
  const link = invited();
  $('name').value ||= name ?? '';
  if (back && secret && (!link || link === code)) {
    const r = await ask('join', { code, secret, name: seat ? name : undefined }); // mất chỗ mà phòng còn thì vào lại như người mới
    if (r.ok) return enter(r);
    save({ name });
    if (seat) { toast(r.error); location.hash = ''; $('code').value = ''; }
  }
  goHome();
});
socket.on('disconnect', () => { if (seat) toast('Mất kết nối, đang vào lại', 1e9); });
socket.on('replaced', async () => { await goHome(); toast('Bạn đã mở ván này ở cửa sổ khác'); });

socket.on('invite', async ({ name, code }) => { // bạn bè mời vào phòng của họ
  if (seat) return;
  const text = `${name} mời bạn vào phòng ${code}`;
  sfx('item');
  if (document.querySelector('dialog.sure')) return toast(text); // đang hỏi việc khác thì không chồng thêm hộp
  if (!await sure(text, 'Vào phòng', null, 'Để sau') || seat) return;
  Profile.skipGate();
  for (const d of document.querySelectorAll('dialog[open]')) d.close();
  const r = await send('join', { name: $('name').value, code });
  if (r.ok) enter(r);
});

// Enter luôn kích hoạt nút đầu tiên; nếu đã có mã phòng thì ý người chơi là vào phòng đó.
$('homeForm').onkeydown = e => {
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT' || !$('code').value) return;
  e.preventDefault();
  $('homeForm').requestSubmit($('join'));
};
$('homeForm').onsubmit = async e => {
  e.preventDefault();
  const { value } = e.submitter, code = $('code').value.trim();
  if (value === 'join' && !code) { $('code').focus(); return toast('Nhập mã phòng bạn bè gửi'); }
  $('homeForm').inert = true;
  const r = await send(value === 'join' ? 'join' : 'create', { name: $('name').value, code, bots: value === 'solo' });
  $('homeForm').inert = false;
  if (r.ok) enter(r);
};
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(inviteLink()); toast('Đã chép link, gửi cho bạn bè nhé'); }
  catch { sure('Chép link này gửi cho bạn bè', null, inviteLink()); }
};
$('invite').onclick = () => Profile.openProfile('friend');
$('leave').onclick = async () => {
  const g = state?.game, me = g?.players.find(p => p.id === seat.id), over = !g || g.phase === 'over';
  if (!over && me?.dead && me.bet && !await sure(`Bạn đang cược ${me.bet} xu. Rời ván trước khi hết sẽ mất tiền cược này.`, 'Rời ván')) return;
  if (!over && !me?.dead && !await sure('Rời ván là bỏ hết tài sản và không vào lại được.', 'Rời ván')) return;
  if ((await send('leave')).ok) leave();
};
function leave() { save({ name: saved().name }); location.hash = ''; $('code').value = ''; goHome(); }

/* Nhận trạng thái: diễn nước đi trước, rồi mới vẽ lại */
let queue = Promise.resolve(), latest, same;
socket.on('state', s => {
  skew = Date.now() - s.now;
  if (s.code === seat?.code) { renderChat(s.chat ?? []); meet(s.players); }
  const old = same;
  same = JSON.stringify({ ...s, now: 0, chat: 0, players: s.players.map(p => ({ ...p, mic: 0 })), game: s.game && { ...s.game, moves: 0 } });
  if (state && same === old) return; // chỉ có lời nhắn mới hay có người bật mic thì không vẽ lại ván, kẻo mất nút đang giữ
  latest = s;
  queue = queue.then(() => show(s)).catch(console.error);
});

/* Mic và lời kết bạn */
let crew = []; // người trong phòng theo tin mới nhất
const asked = new Set(); // những lời kết bạn đã báo
function meet(players) {
  crew = players;
  Voice.tune(players, seat.id);
  drawMics();
  for (const p of players) if (p.asked?.includes(seat.id) && !asked.has(p.id)) { asked.add(p.id); sfx('item'); toast(`${p.name} muốn kết bạn với bạn`); }
}
function drawMics() {
  const on = Voice.isOn();
  for (const p of crew) for (const li of [plates.get(p.id), $('lobbyPlayers').children[p.token]]) li?.classList.toggle('mic', p.mic);
  $('mic').hidden = !on && !crew.some(p => !p.bot && p.id !== seat?.id); // chơi với máy thì không cần mic
  $('mic').querySelector('use').setAttribute('href', on ? '#i-mic' : '#i-mictat');
  $('mic').classList.toggle('off', !on); $('mic').setAttribute('aria-pressed', String(on));
}
$('mic').onclick = async () => { await Voice.toggle(); drawMics(); };
const micMark = () => h('span', { class: 'micon', role: 'img', 'aria-label': 'Đang bật mic' }, icon('i-mic'));

let seen = null; // tiền, lượt và thẻ đã diễn, để biết trạng thái mới khác gì

async function show(s) {
  await ready;
  if (!seat || s.code !== seat.code) return;
  const fresh = !state?.game;
  board = boardOf(s.settings); chu = MAPS[mapOf(s.settings)].chu;
  if (!s.game) { state = s; seen = null; renderLobby(); return; }
  if (fresh) { plates.clear(); buildBoard(s.game); World.seat(s.game.players, s.game.settings, seat.id); World.setDice(s.game.dice); }
  if (s.game.phase !== 'debt') $('act').classList.remove('no'); // trả xong nợ thì bảng lại tránh ra cho xem tiền bay
  busy = true; lock();
  await animate(s.game, fresh || !seen || s !== latest || document.hidden).catch(console.error);
  busy = false;
  if (seat?.code !== s.code) return; // đã rời phòng trong lúc diễn
  state = s;
  renderGame();
  unlockAct();
  if (fresh) screen('game'); else look();
  if (fresh && s.game.round === 1 && s.game.rolls === 0) { sfx('banner'); banner('Khởi hành!'); setTimeout(showTrick, 1450); }
  else if (turned) { turned = false; sfx('banner'); banner('Tới lượt bạn', portrait(view().me.look, view().me.token)); }
}
let turned = false; // vừa chuyển sang lượt mình
const remember = g => ({ rolls: g.rolls, round: g.round, turn: g.players[g.turn].id, over: g.phase === 'over', paid: !!g.rewards?.[seat.id],
  cash: new Map(g.players.map(p => [p.id, p.cash])), dead: new Set(g.players.filter(p => p.dead).map(p => p.id)), props: g.props });

async function perform(g) {
  const { cash } = seen;
  if (g.rolls !== seen.rolls) await World.rollDice(seen.turn, g.dice);
  const bank = (id, n) => { cash.set(id, cash.get(id) + n); const el = plates.get(id)?.querySelector('.cash'); if (el) countTo(el, cash.get(id)); };
  const pic = id => { const p = g.players.find(x => x.id === id); return portrait(p.look, p.token); };
  const fly = ({ id, to }) => World.fly(id, to, to === 10 && g.players.find(p => p.id === id).jail > 0);
  for (let i = 0; i < g.moves.length; i++) {
    const { card, id, to, walk, train, robin, from: payer, amount, loot, stamps, khe, n, done, took } = g.moves[i];
    if (done !== undefined || took !== undefined) continue; // công trình cấp 5 diễn trong setLand, mua lại đất diễn trong pay
    if (card) { await drawCard(card); continue; }
    if (train) { await World.train(id, to); continue; }
    if (robin !== undefined) { if (amount) bank(payer, -amount); await World.robinTo(robin, payer, amount); continue; }
    if (loot) {
      sfx('banner'); banner(loot > 0 ? `Ôm túi vàng ${money(loot)}!` : `Robin Hood lấy ${money(-loot)}!`, pic(id));
      await World.loot(id, loot); bank(id, loot); await sleep(500);
      continue;
    }
    if (stamps) {
      await World.stamp(id, stamps.at(-1), amount); bank(id, amount);
      if (id === seat.id) { passport(stamps, amount); await sleep(1700); }
      if (stamps.length === 5) { sfx('win'); banner('Đủ năm châu!', pic(id)); await sleep(900); }
      continue;
    }
    if (khe) { // ra đảo vàng, nhặt, chở về hoặc rơi xuống biển
      await World.island(id, khe, amount, n);
      if (khe === 've') { bank(id, amount); banner(`Mang về ${money(amount)}!`, pic(id)); await sleep(600); }
      if (khe === 'roi') { banner('Rơi xuống biển!', pic(id)); await sleep(600); }
      continue;
    }
    const from = World.whereIs(id);
    if (walk) await World.walk(id, to); else { // thẻ dời nhiều quân một lúc thì các quân bay cùng nhau
      const flock = [g.moves[i]];
      for (let m; (m = g.moves[i + 1]) && m.to !== undefined && !m.train && !m.walk && !flock.some(f => f.id === m.id); i++) flock.push(m);
      await Promise.all(flock.map(fly));
    }
    if (walk && to < from) { World.pop('+200', id, 'plus'); sfx('item'); cash.set(id, cash.get(id) + 200); }
  }
  await pay(g, cash);
  for (const p of g.players) if (p.dead && !seen.dead.has(p.id)) await World.bust(p.id);
  const won = g.phase !== 'over' && g.rewards?.[seat?.id]?.xu; // phá sản sớm thì có xu ngay, không phải ngồi chờ hết ván
  if (won && !seen.paid) { sfx('item'); toast(`+${won} xu. Bạn xem tiếp hoặc rời phòng đều được`, 5000); }
}
async function animate(g, skip) {
  if (skip) World.setDice(g.dice);
  else await perform(g).catch(console.error); // hoạt ảnh lỗi thì vẫn phải đặt quân và đất đúng chỗ, không được kẹt ván
  if (!seat) return;
  World.putTokens(g.players);
  await World.setLand(g, skip);
  if (!seat) return;
  const sale = !skip && !g.auction && state.game.auction, w = sale && g.players.find(p => p.id === g.props[sale.pos].owner);
  if (w && w.id !== seat.id) { sfx('stamp'); banner('Chốt giá!', portrait(w.look, w.token)); await sleep(1100); } // mình trúng thì đã có sổ đỏ
  if (!skip) deals(g);
  const wave = !skip && g.round !== seen.round && tide(g);
  if (wave && wave.state !== 'sap') { banner(`${MAPS.viet.regions[wave.region]} ${wave.state === 'ngap' ? 'ngập nước!' : 'đầy phù sa!'}`); await sleep(1500); }
  World.active(g.phase === 'over' ? null : g.players[g.turn].id);
  if (g.phase === 'over' && !seen?.over) {
    World.mood(g.winner.id, 'happy');
    if (!skip) { sfx('win'); World.confettiRain(); }
  } else if (!skip && g.players[g.turn].id === seat.id && seen.turn !== seat.id) turned = true;
  seen = remember(g);
}
async function pay(g, cash) {
  const diff = g.players.map(p => [p.id, p.cash - cash.get(p.id)]).filter(([, n]) => n);
  if (!diff.length) return;
  const out = diff.filter(([, n]) => n < 0), into = diff.filter(([, n]) => n > 0);
  const bought = Object.entries(g.props).some(([i, q]) => q.owner !== seen.props[i].owner || q.houses > seen.props[i].houses);
  const tell = list => list.forEach(([id, n]) => {
    World.pop(`${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('vi-VN')}`, id, n > 0 ? 'plus' : 'minus');
    const el = plates.get(id)?.querySelector('.cash');
    if (!el) return;
    const cashNow = cash.get(id) + n, count = Math.min(9, 3 + Math.floor(n / 60));
    if (n > 0) { flyCoins(World.screenOf(id), el, count); for (let i = 0; i < Math.min(5, count); i++) setTimeout(sfx, 560 + i * 70, 'coin', i); }
    countTo(el, cashNow, 600, n > 0 ? 520 : 0);
    setTimeout(() => { const li = el.closest('li'); if (li) replay(li, n > 0 ? 'gain' : 'lose'); }, n > 0 ? 560 : 0);
  });
  const [a, b] = [out[0], into[0]].map(x => x && g.players.find(p => p.id === x[0]));
  if (g.moves.some(m => m.took !== undefined)) cutin('Mua lại!', [portrait(a.look, a.token), portrait(b.look, b.token)], TEAM[a.token]);
  else if (out.length === 1 && into.length === 1 && -out[0][1] >= (a.id === seat.id || b.id === seat.id ? 60 : 200)) { // tiền thuê lớn thì chen khung truyện
    cutin(`Trả ${(-out[0][1]).toLocaleString('vi-VN')}!`, [portrait(a.look, a.token), portrait(b.look, b.token)], TEAM[b.token]);
  }
  if (!out.length && g.rolls === seen.rolls && g.phase === state.game.phase) return tell(into); // tự bán nhà, cầm cố: không chờ xu bay để bán tiếp được ngay
  tell(out); // người nhận chỉ hiện số khi tiền bay tới nơi
  if (into.length && out.length) await Promise.all(out.flatMap(([a]) => into.map(([b]) => World.coins(a, b))));
  else await Promise.all(diff.map(([id, n]) => (n > 0 ? World.coins(null, id) : World.coins(id, null, !bought))));
  tell(into);
}
// Vừa mua được đất: sổ đỏ của mình bay ra, đóng dấu. Vừa đủ bộ màu thì cả bộ sáng lên
function deals(g) {
  const fresh = Object.keys(g.props).map(Number).filter(i => g.props[i].owner && g.props[i].owner !== seen.props[i].owner);
  for (const group of new Set(fresh.map(i => board[i].group))) {
    const list = groupOf(fresh.find(i => board[i].group === group)), { owner } = g.props[list[0]];
    if (!list.every(i => g.props[i].owner === owner)) continue;
    const p = g.players.find(x => x.id === owner);
    setTimeout(() => {
      sfx('six'); World.pop('Đủ bộ!', owner, 'big');
      list.forEach((i, n) => setTimeout(World.light, n * 130, i, TEAM[p.token], 900));
    }, 700);
  }
  const mine = fresh.filter(i => g.props[i].owner === seat.id);
  if (mine.length !== 1) return;
  const s = board[mine[0]], { look, token } = g.players.find(p => p.id === seat.id);
  setTimeout(sfx, 420, 'stamp');
  flash(h('div', { class: 'sodo' }, star('mat'), lettering('Sổ đỏ'), h('div', { class: s.region ?? '', style: tint(mine[0]) }, h('h2', {}, s.name), h('small', {}, s.area ?? 'Tiện ích')),
    h('p', {}, 'Giá ', h('b', {}, money(g.moves.find(m => m.took === mine[0])?.amount ?? s.price))), h('span', { class: 'dau', style: team(token) }, h('img', { src: portrait(look, token), alt: '' }), 'Chủ mới')), 1900);
}
sprite();
// Hộ chiếu của mình. Có tiền thưởng: dấu của châu lục vừa tới đóng xuống rồi tự cất. Không có: mở ra xem, bấm vào đâu cũng cất
function passport(stamps, amount) {
  const el = h('div', { class: amount ? 'hochieu' : 'hochieu xem' }, lettering('Hộ chiếu'), h('div', {}, Object.entries(MAPS.gioi.regions).map(([id, name]) =>
    h('span', { class: amount && id === stamps.at(-1) ? 'moi' : stamps.includes(id) ? 'co' : '', title: `${name}: ${stamps.includes(id) ? 'đã' : 'chưa'} đóng dấu`, style: `--c:${CONTINENT[id]}` }, icon('v-bay'), name))),
    amount ? h('p', { class: 'ketqua' }, lettering(`+${money(amount)}`)) : h('p', { role: 'status' }, rich(MAPS.gioi.trick.text)));
  if (amount) { setTimeout(sfx, 330, 'stamp'); return flash(el, 2300); }
  sfx('box', 1);
  $('cardPop').replaceChildren(el);
  setTimeout(() => addEventListener('click', e => { // bấm lại đúng nút hộ chiếu thì chỉ cất, không mở lại
    if (el.isConnected && e.target.closest('#trick')) e.stopPropagation();
    el.remove();
  }, { once: true, capture: true }));
}
// Thẻ giới thiệu trò riêng của bản đồ: hiện lúc mở ván và khi bấm tem trên thanh đầu, bấm vào đâu cũng tắt
const SKY = { viet: '#2f8fc4', nhat: '#d6557f', anh: '#2f9450', gioi: '#2b4f9e', cotich: '#5a3f9e' };
function showTrick() {
  const map = state?.game && trickOf(state.game.settings);
  if (!map) return;
  const { name, text } = MAPS[map].trick;
  drawCard({ id: `tro-${map}`, title: name, text, color: SKY[map] });
  addEventListener('pointerdown', () => document.querySelector('.the.lau')?.parentNode.replaceChildren(), { once: true });
}
async function drawCard({ deck, id, text, out, bad, title, color }) {
  const [tieng, dang] = SCENE[id] ?? [], co = deck === 'coHoi';
  const el = h('div', { class: title ? 'the lau' : 'the', style: `--k:${color ?? (co ? '#f08a22' : '#d93226')}` }, h('div', { class: 'lung' }, star('mat')),
    h('div', { class: 'ruot' }, lettering(title ?? (co ? 'Cơ hội' : 'Khí vận')), h('div', { class: 'tranh' }, star('mat'), h('div', { class: dang }, icon(`t-${id}`))), h('p', {}, rich(text))),
    out && h('div', { class: bad ? 'ketqua xau' : 'ketqua' }, lettering(out)));
  $('cardPop').replaceChildren(el);
  sfx('box', 1);
  setTimeout(() => { // thẻ lật xong thì cảnh riêng của thẻ mới diễn
    if (!el.isConnected || document.hidden) return;
    if (tieng) sfx(tieng);
    if (still) return;
    const [sau, truoc] = scene(id, World.shake);
    el.before(sau); el.after(truoc);
  }, 620);
  if (out) setTimeout(sfx, 1500, bad ? 'no' : 'stamp');
  setTimeout(() => { if (el.isConnected) $('cardPop').replaceChildren(); }, title ? 6000 : 3100);
  await sleep(2300);
}

/* 40 ô ẩn dưới bàn 3D, để dùng được bằng bàn phím và trình đọc màn hình */
const cells = [];
function buildBoard(g) {
  cells.length = 0;
  cells.push(...board.map((_, i) => h('button', { type: 'button', onclick: () => openCell(i), onfocus: () => World.setHover(i), onblur: () => World.setHover(-1) }, squareName(i, g.settings))));
  $('cells').replaceChildren(...cells);
}

/* Phòng chờ */
function renderLobby() {
  $('meta').replaceChildren();
  document.title = TITLE;
  World.clear(mapOf(state.settings));
  screen('lobby');
  $('cell').close();
  if (Profile.me) Profile.update(Profile.me); // màu áo đổi theo chỗ ngồi
  const { players, host, settings, code } = state, isHost = host === seat.id;
  $('lobbyCode').replaceChildren(...[...code].map(c => h('b', {}, c)));
  $('lobbyCount').textContent = `${players.length}/${MAX_PLAYERS}`;
  $('lobbyPlayers').replaceChildren(...Array.from({ length: MAX_PLAYERS }, (_, t) => {
    const p = players.find(x => x.token === t), scene = (look, alt, ...more) => h('div', { class: 'scene', style: backdrop(look.canh, 'wide') }, h('img', { src: portrait(look, t), alt }), more);
    if (!p) return h('li', { class: 'empty', style: team(t) }, scene({ figure: ['trau', 'voi', 'vit', 'rua', 'ga', 'cua'][t], hat: 'goc', back: 'khong' }, ''), h('strong', {}, 'Còn trống'),
      h('div', { class: 'under' }, tems(tem('cat', 'Chờ người vào')), isHost && button(`bot-${t}`, [icon('v-them'), 'Thêm máy'], () => send('bot'))));
    const mine = p.id === seat.id, owner = p.id === host, other = !mine && !p.bot, friend = other && isFriend(Profile.me, p.ma);
    const bond = other && !friend && p.online && (players.find(x => x.id === seat.id)?.asked?.includes(p.id) ? tem('cat', 'Chờ đồng ý kết bạn')
      : button(`ban-${t}`, [icon('v-them'), p.asked?.includes(seat.id) ? 'Đồng ý kết bạn' : 'Kết bạn'], () => send('friend', { id: p.id }), { class: p.asked?.includes(seat.id) ? 'primary' : '' }));
    return h('li', { class: [mine && 'mine', !p.online && 'off'].filter(Boolean).join(' '), style: team(t) },
      scene(p.look, itemOf(p.look.figure).name, !p.bot && medal(p.level), p.title && !p.bot && h('em', {}, icon('v-sao'), p.title), micMark()),
      h('strong', {}, p.name),
      h('div', { class: 'under' }, tems(owner && tem('vuong', 'Chủ phòng', 'gold'), mine && tem('nguoi', 'Bạn', 'mine'), p.bot && tem('may', 'Máy', 'blue'),
        !p.online ? tem('mat', 'Mất mạng', 'red') : !owner && !mine && !p.bot && tem('dung', 'Đã vào', 'green'), friend && tem('sao', 'Bạn bè', 'gold')), bond,
        mine && button('dress', [icon('v-ao'), 'Thay đồ'], () => Profile.openShop(true)), p.bot && isHost && button(`bot-${t}`, [icon('v-bot'), 'Bỏ máy'], () => send('bot', { remove: p.id }))));
  }));
  const count = players.filter(p => p.online).length;
  keepFocus(() => {
    $('lobbyActions').replaceChildren(
      h('p', { class: 'note' }, count < 2 ? isHost ? [icon('v-link'), 'Mời bạn bè bằng link hoặc thêm máy vào chỗ trống'] : [icon('v-nguoi'), 'Cần ít nhất 2 người'] : isHost ? '' : [icon('v-cat'), 'Chờ chủ phòng bắt đầu']),
      button('leaveLobby', [icon('i-ra'), 'Rời phòng'], async () => { if ((await send('leave')).ok) leave(); }),
      isHost ? button('start', [icon('v-xx'), 'Bắt đầu'], () => send('start'), { class: 'primary', disabled: count < 2 }) : '');
    renderSettings(settings, isHost);
  });
  drawMics();
}
const RULE = { build: 'nha', minutes: 'gio', rounds: 'vong', turn: 'cat', cash: 'tien', special: 'cup', festival: 'den', takeover: 'co', auction: 'bua', trade: 'doi', mortgage: 'khoa' };
function renderSettings(settings, isHost) {
  const change = patch => send('settings', { ...settings, ...patch });
  const pitch = {
    nhanh: ['set', tem('gio', `${PRESETS.nhanh.minutes} phút`), tem('vong', `${PRESETS.nhanh.rounds} vòng`), tem('co', 'Mua lại đất')],
    coDien: ['cuon', tem('bua', 'Đấu giá'), tem('doi', 'Trao đổi'), tem('khoa', 'Cầm cố')],
  };
  const { icon: pic, name, text } = MAPS[mapOf(settings)].trick;
  const rows = Object.entries({ ...SETTINGS, trick: { ...SETTINGS.trick, label: name, hint: text } }).filter(([key]) => key !== 'map').map(([key, { label, hint, opts }]) => {
    const id = `set-${key}`;
    const input = typeof opts[0][0] === 'boolean'
      ? h('input', { id, type: 'checkbox', checked: settings[key] ?? true, disabled: !isHost, onchange: e => change({ [key]: e.target.checked }) })
      : h('select', { id, disabled: !isHost, onchange: e => change({ [key]: opts[e.target.selectedIndex][0] }) },
        opts.map(([value, text]) => h('option', { selected: value === settings[key] }, text)));
    return h('label', { class: 'setting', for: id }, tile(RULE[key] ?? pic), h('span', {}, label, hint && h('small', {}, hint)), input);
  });
  $('maps').replaceChildren(...Object.entries(MAPS).map(([id, m]) => button(`map-${id}`, [h('img', { src: sight(m.cover, 5, id), alt: '' }), h('span', {}, m.name)], () => change({ map: id }), {
    'aria-pressed': String(id === mapOf(settings)), disabled: !isHost,
  })));
  $('settings').replaceChildren(
    h('div', { class: 'presets' }, Object.entries(PRESETS).map(([key, p]) =>
      button(`preset-${key}`, [tile(pitch[key][0]), h('span', {}, p.name), tems(...pitch[key].slice(1))], () => change(p), {
        'aria-pressed': String(Object.keys(SETTINGS).every(k => !(k in p) || settings[k] === p[k])), disabled: !isHost,
      }))),
    h('div', { class: 'rules' }, rows));
}
function keepFocus(draw) {
  const id = document.activeElement?.id;
  draw();
  if (id) $(id)?.focus();
}

/* Ván chơi */
const view = () => {
  const g = state.game, me = g.players.find(p => p.id === seat.id), current = g.players[g.turn];
  return { g, me, current, mine: current === me && !me.dead };
};

// Nút trong suốt phủ lên bảng người chơi và dải báo lượt, bấm là mở thẻ tài sản của người đó
const seeOwner = p => h('button', { type: 'button', class: 'mo', onclick: () => openOwner(p.id), 'aria-label': `Xem tài sản của ${p.name}` });
// Những thứ người chơi đang giữ hoặc đang chịu
const held = p => [p.jail && tem('tu', 'Trong tù', 'grey'), p.bus && tem('xe', 'Vé xe', 'green'), p.free > 0 && tem('giay', p.free > 1 ? `Bảo lãnh ×${p.free}` : 'Bảo lãnh'), p.pass > 0 && tem('nha', p.pass > 1 ? `Miễn thuê ×${p.pass}` : 'Miễn thuê', 'gold'), p.skip && tem('cat', 'Nghỉ lượt', 'red')].filter(Boolean);
const plates = new Map(); // thẻ của từng người giữ nguyên qua các lần vẽ, để hoạt ảnh trên thẻ không bị cắt
function plateOf(p) {
  if (!plates.has(p.id)) plates.set(p.id, h('li', { style: team(p.token) }, seeOwner(p), h('div', { class: 'pic' }, face(p), p.id === seat.id && tem('nguoi', 'Bạn', 'mine'), micMark()), h('div', {}, h('strong', {}, p.name),
    h('div', { class: 'money' }, h('b', {}, h('span', { class: 'cash' }), h('span', { class: 'unit' }, ' tr')), h('small', { class: 'asset', title: 'Tổng tài sản' })), h('div', { class: 'tems' }))));
  return plates.get(p.id);
}
/* Trò riêng của bản đồ: tem trên thanh đầu và tem trong thẻ ô đất */
const WET = { ngap: ['đang ngập', 'Đang ngập, miễn tiền thuê', 'blue'], phusa: ['phù sa ×2', 'Phù sa, tiền thuê ×2', 'green'], sap: ['sắp ngập', 'Sắp ngập', ''] };
function trickTem(g) {
  if (!trickOf(g.settings)) return null;
  const { icon: pic, name, text } = MAPS[mapOf(g.settings)].trick, t = tide(g);
  const [label, tone] = t ? [`${MAPS.viet.regions[t.region]} ${WET[t.state][0]}`, WET[t.state][2]] : g.robin ? [`Túi vàng ${money(g.robin.bag)}`, 'gold'] : [name, 'blue'];
  return button('trick', [icon(`v-${pic}`), h('span', {}, label)], () => (view().me.stamps ? passport(view().me.stamps) : showTrick()), { class: `tem ${tone}`, title: name, 'aria-label': `${label}. ${name}: ${text}` });
}
const quirks = (g, me, i) => {
  const wet = soaked(g, i), { region } = board[i];
  return [wet && tem('nuoc', WET[wet][1], WET[wet][2]), trickOf(g.settings) === 'nhat' && SPOTS.includes(i) && tem('tau', 'Ga Shinkansen', 'blue'), trickOf(g.settings) === 'cotich' && SPOTS.includes(i) && tem('khe', 'Chim thần đón', 'gold'), g.robin?.pos === i && tem('tui', `Robin Hood giữ ${money(g.robin.bag)}`, 'gold'),
    me.stamps && region && !me.stamps.includes(region) && tem('dau', `Dấu mới +${money(stampPrize(me.stamps.length + 1))}`, 'green')];
};
const byGroup = (a, b) => String(board[a].group).localeCompare(String(board[b].group)) || a - b;

function renderGame() {
  const { g, me, mine } = view();
  const left = g.endsAt && Math.max(0, Math.ceil((g.endsAt + skew - Date.now()) / 60_000));
  keepFocus(() => $('meta').replaceChildren(...[tem('vong', `Vòng ${g.round}${g.settings.rounds ? `/${g.settings.rounds}` : ''}`), g.endsAt && tem('gio', `Còn ${left} phút`), trickTem(g)].filter(Boolean)));

  cells.forEach((el, i) => {
    const q = g.props[i];
    if (!q) return;
    const owner = g.players.find(p => p.id === q.owner);
    el.setAttribute('aria-label', [board[i].name, money(board[i].price), owner && `của ${owner.name}`,
      q.houses && `công trình cấp ${q.houses}`, q.mort && 'đang cầm cố', g.festival === i && 'có lễ hội'].filter(Boolean).join(', '));
  });

  document.title = g.phase !== 'over' && mine ? `Tới lượt bạn · ${TITLE}` : TITLE;
  if (g.phase === 'over') swap = null;
  World.setMarks(!mine ? [] : g.phase === 'festival' ? owned(g, me.id) : g.phase === 'train' ? SPOTS.filter(i => i !== me.pos) : g.phase === 'roll' && me.bus && !me.jail ? board.map((_, i) => i).filter(i => i !== me.pos) : []);
  const list = g.players.map(plateOf);
  if (list.some((li, i) => $('players').children[i] !== li)) $('players').replaceChildren(...list);
  g.players.forEach((p, i) => {
    const li = list[i], online = state.players.find(x => x.id === p.id)?.online;
    li.classList.toggle('turn', i === g.turn && g.phase !== 'over');
    li.classList.toggle('dead', p.dead);
    countTo(li.querySelector('.cash'), p.cash);
    li.querySelector('.asset').replaceChildren(icon('v-ks'), worth(g, p).toLocaleString('vi-VN'));
    li.querySelector('.tems').replaceChildren(...[me.guess === p.id && tem('cup', me.bet ? `Cược ${me.bet} xu` : 'Bạn đoán', 'gold'), ...(p.dead ? [tem('vo', 'Phá sản')] : [!online ? tem('mat', 'Mất mạng', 'red') : p.away && tem('may', 'Máy đi thay', 'blue'), ...held(p)])].filter(Boolean));
  });

  drawMics();
  keepFocus(() => { renderAct(); renderTrades(); });
  fill('log', story(g, me));
  askWinner(g, me);
  if ($('cell').open) fillCell();
}

// Một ô đất: dải màu của bộ, trên dải là cấp công trình, ổ khóa cầm cố hoặc hình của ô
const mark = i => {
  const s = board[i], { houses, mort } = state.game.props[i];
  return mort ? icon('v-khoa') : houses ? [icon('v-nha'), houses] : s.type === 'spot' ? icon('v-nui') : s.type === 'util' && icon(s.name === 'Điện lực' ? 'v-set' : 'v-nuoc');
};
const plot = (i, ...more) => [h('i', { style: tint(i) }, mark(i)), h('span', {}, board[i].name, more)];
const chip = (i, prefix, onclick, what, price) => button(`${prefix}-${i}`, [...plot(i, what && h('small', {}, what)), price && h('b', {}, price, h('span', { class: 'unit' }, ' tr'))],
  onclick, { class: `chip${price ? ' wide' : ''}${state.game.props[i].mort ? ' mort' : ''}` });
const about = (i, ...more) => tems(...more, board[i].region && tem('dat', board[i].area), board[i].type === 'spot' && tem('nui', 'Du lịch'), board[i].type === 'util' && tem('set', 'Tiện ích'));
const spotRent = n => 25 * 2 ** (n - 1);
const UTIL = [['set', 'Có 1 tiện ích', '×4'], ['nuoc', 'Có cả hai', '×10']];

// Bấm là đổ. Giữ nút thì xúc xắc lắc trên mặt trống tới khi buông tay
function rollButton() {
  let rolled = false;
  const drop = async () => { rolled = true; if ((await play('roll')).error) World.holdDice(false); };
  const lift = () => {
    World.holdDice(true); sfx('rattle');
    document.querySelector('.banner')?.remove(); // đổ nhanh thì dải "Tới lượt bạn" không che đĩa xúc xắc
    const beat = setInterval(sfx, 170, 'rattle'), end = () => {
      clearInterval(beat); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      setTimeout(() => { if (!rolled) World.holdDice(false); }, 80); // click tới sau pointerup
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
  };
  return button('roll', [h('span', {}, 'Đổ xúc xắc'), h('small', {}, 'Giữ để lắc')], drop, { class: 'primary', onpointerdown: lift, oncontextmenu: e => e.preventDefault() });
}
let bet = null, betDismissed = false, betAmount = GUESS_BETS[1]; // hộp mời đặt cược, bấm Thôi thì mở lại được bằng nút trong bảng
function reopenBet() {
  const { g, me } = view();
  betDismissed = false;
  askWinner(g, me);
}
function askWinner(g, me) {
  if (!me.dead) { bet = null; betDismissed = false; return; }
  if (!canBet(g, me)) { bet?.close(); return; }
  if (betDismissed) return;
  const coins = Profile.me?.coins ?? 0, afford = GUESS_BETS.filter(n => n <= coins);
  if (!afford.includes(betAmount)) betAmount = afford.at(-1) ?? GUESS_BETS[0];
  const broke = !afford.length, win = betAmount * GUESS_RATE;
  if (!bet) {
    const box = bet = h('dialog', { class: 'doan', 'aria-label': 'Đặt cược ai thắng', oncancel: () => { betDismissed = true; }, onclose: () => { document.body.append($('toast')); box.remove(); bet = null; } }, h('div'), $('toast')); // dòng "+60 xu" vừa hiện phải theo vào hộp, không thì bị che
    document.body.append(box);
    box.showModal();
  }
  const dismiss = () => { betDismissed = true; bet?.close(); };
  const pick = async p => {
    if ((await play('guess', { id: p.id, amount: betAmount })).ok) {
      bet?.close();
      toast(`Đã đặt ${betAmount} xu cho ${p.name}. Ở lại tới hết ván, thắng nhận ${win} xu (lãi +${win - betAmount})`, 5500);
    }
  };
  keepFocus(() => bet.firstChild.replaceChildren(
    h('div', { class: 'head' },
      h('h2', {}, icon('v-cup'), 'Đặt cược ai thắng'),
      h('p', { class: 'prize' }, 'Đang có', icon('i-xu'), h('b', {}, coins.toLocaleString('vi-VN')))),
    h('div', { class: 'muc' },
      h('div', { class: 'tiers', role: 'group', 'aria-label': 'Mức xu đặt cược' }, GUESS_BETS.map(n =>
        button(`muc-${n}`, [icon('i-xu'), n], () => { betAmount = n; askWinner(g, me); }, { 'aria-pressed': String(betAmount === n), disabled: n > coins }))),
      h('p', { class: 'note' }, broke ? `Cần tối thiểu ${GUESS_BETS[0]} xu để đặt cược` : `Đặt ${betAmount} xu · thắng nhận ${win} xu (lãi +${win - betAmount}), thua mất ${betAmount} xu`)),
    h('div', { class: 'body' }, g.players.filter(p => !p.dead).map(p => button(`doan-${p.id}`, [face(p), h('strong', {}, p.name), h('b', {}, money(worth(g, p)))], () => pick(p), { style: team(p.token), disabled: broke })),
      button('thoi', 'Thôi', dismiss))));
}
let ended = false; // bảng kết quả đã hiện, vẽ lại thì không diễn lần nữa
function renderEnd(g, me) {
  const w = g.players.find(p => p.id === g.winner.id), { xu, level, titles = [] } = g.rewards?.[me.id] ?? {}, placed = g.bets?.[me.id], host = state.host === seat.id;
  const betTem = placed && (placed.back ? tem('tien', `Có người bỏ ván, trả lại ${placed.amount} xu cược`, 'blue') : placed.won
    ? tem('cup', `Cược trúng +${placed.payout} xu (lãi +${placed.payout - placed.amount})`, 'gold')
    : tem('vo', `Cược trượt −${placed.amount} xu`, 'red'));
  const total = n => { const el = h('span'); el.shown = ended ? n : 0; countTo(el, n, 900, 900); return el; };
  $('act').replaceChildren(
    h('div', { class: 'champ', style: team(w.token) }, star('mat'), h('img', { src: portrait(w.look, w.token), alt: '' })),
    h('h2', { class: 'win' }, lettering(w === me ? 'Bạn thắng!' : `${w.name} thắng!`)),
    h('p', { class: 'note' }, g.winner.reason),
    h('ol', { class: 'rank' }, [...g.players].sort((a, b) => (b === w) - (a === w) || worth(g, b) - worth(g, a)).map((p, i) =>
      h('li', { style: `${team(p.token)};--i:${i}` }, h('b', {}, i + 1), face(p), h('strong', {}, p.name), h('b', { class: 'sum' }, p.dead ? 'Phá sản' : [total(worth(g, p)), ' tr'])))),
    g.rewards ? xu ? h('p', { class: 'prize' }, icon('i-xu'), h('b', {}, h('span', { class: 'dau-tinh' }, '+'), total(xu)), 'xu') : h('p', { class: 'note' }, g.round < MIN_ROUNDS ? `Ván dưới ${MIN_ROUNDS} vòng nên không tính xu thưởng` : 'Máy đi thay bạn tới hết ván nên không có xu thưởng') : '',
    betTem ? tems(betTem) : '',
    level || titles.length ? tems(level && tem('mai', `Lên cấp ${level}`, 'gold'), ...titles.map(t => tem('sao', t, 'gold'))) : '',
    host ? h('div', { class: 'row' }, button('again', 'Chơi ván mới', () => send('lobby'), { class: 'primary' })) : h('p', { class: 'note' }, 'Chờ chủ phòng mở ván mới'));
  $('act').classList.remove('xem', 'bung');
  if (!ended) replay($('act'), 'hien');
  ended = true;
}

function renderAct() {
  const { g, me, current, mine } = view(), s = board[me.pos];
  const out = [];
  const title = (text, id) => out.push(h('h2', {}, id && icon(`v-${id}`), text));
  const deed = (i, ...more) => out.push(h('div', { class: 'deed', style: tint(i) }, h('h2', {}, board[i].name), about(i, ...more)));
  const note = text => out.push(h('p', { class: 'note' }, text));
  const row = (...kids) => out.push(h('div', { class: 'row' }, kids));
  if (g.phase === 'over') return renderEnd(g, me);
  ended = false;
  if (g.phase === 'auction') {
    const { pos, bid, bidder } = g.auction, w = g.players.find(p => p.id === bidder);
    deed(pos, tem('bua', 'Đấu giá', 'gold'));
    out.push(h('div', { class: 'bid' }, w ? who(w, w === me ? 'Bạn trả' : w.name) : h('span', { class: 'who' }, tile('bua'), h('strong', {}, 'Chưa ai trả')), w && h('b', {}, money(bid))));
    if (!me.dead) out.push(h('div', { class: 'row bids' }, [10, 50, 100].map(n => button(`bid${n}`, `+${n}`, () => play('bid', { amount: bid + n }), { 'aria-label': `Trả ${money(bid + n)}`, disabled: bid + n > me.cash || w === me }))));
    out.push(facts([['tien', 'Giá gốc', money(board[pos].price)]]));
  } else if (!mine) {
    const [id, text] = { roll: ['xx', 'Chờ đổ xúc xắc'], buy: ['dat', `Đang xem ${board[current.pos].name}`], takeover: ['co', `Đang tính mua lại ${board[current.pos].name}`], debt: ['tien', 'Đang xoay tiền trả nợ'], festival: ['den', 'Đang chọn chỗ mở lễ hội'], train: ['tau', 'Đang chọn chuyến tàu'], khe: ['khe', g.khe?.n ? `Đang ôm ${money(g.khe.bag)} trên đảo` : 'Chim thần tới đón'], end: ['nha', 'Đang xây nhà'] }[g.phase];
    out.push(h('div', { class: 'whose', style: team(current.token) }, seeOwner(current), face(current), h('h2', {}, h('strong', {}, current.name), h('small', {}, icon(`v-${id}`), text))));
  } else if (g.phase === 'roll' && me.jail) {
    title('Trại giam', 'tu');
    note('Đổ ra đôi thì được thả');
    out.push(h('div', { class: 'tries', role: 'img', 'aria-label': `Lần thử ${me.jail} trên 3` }, [1, 2, 3].map(n => h('span', { class: n < me.jail ? 'gone' : n === me.jail ? 'on' : '' }, icon('v-xx'), `Lần ${n}`))));
    row(rollButton(),
      button('bail', [icon('v-tien'), `Nộp ${money(JAIL_FEE)}`], () => play('bail'), { disabled: me.cash < JAIL_FEE }),
      me.free > 0 && button('free', [icon('v-giay'), 'Dùng bảo lãnh'], () => play('useFree')));
  } else if (g.phase === 'roll') {
    title(!g.again ? 'Tới lượt bạn' : g.dice[0] === g.dice[1] ? 'Ra đôi! Đổ tiếp' : 'Được đổ thêm', 'xx');
    if (me.bus) out.push(h('p', { class: 'slip bus' }, icon('v-xe'), h('span', {}, 'Có vé xe: bấm vào ô muốn tới hoặc cứ đổ xúc xắc')));
    row(rollButton());
    buildRow(g, me, row, out);
  } else if (g.phase === 'buy') {
    deed(me.pos);
    note(s.type === 'util' ? 'Tiền thuê nhân theo số xúc xắc' : 'Tiền thuê sẽ thu');
    out.push(facts(s.type === 'city' ? [['dat', 'Đất trống', money(cityRent(me.pos, 0))], ['nha', 'Cấp 1', money(cityRent(me.pos, 1))], ['ks', 'Cấp 5', money(cityRent(me.pos, 5))]]
      : s.type === 'spot' ? [1, 2, 3, 4].map(n => ['nui', `Có ${n} điểm`, money(spotRent(n))]) : UTIL));
    row(button('buy', [icon('v-tien'), `Mua ${money(s.price)}`], () => play('buy'), { class: 'primary', disabled: me.cash < s.price }),
      button('pass', g.settings.auction ? [icon('v-bua'), 'Đem đấu giá'] : 'Bỏ qua', () => play('pass')));
  } else if (g.phase === 'takeover') {
    const { owner, houses } = g.props[me.pos], w = g.players.find(p => p.id === owner), cost = takeCost(g, me.pos), error = takeError(g, me, me.pos);
    deed(me.pos, w && who(w, `Của ${w.name}`));
    note(error ?? 'Trả giá gấp đôi là đất về tay bạn, chủ cũ không được từ chối');
    out.push(facts([['dat', 'Tiền đất', money(s.price)], houses > 0 && ['nha', `Nhà cấp ${houses}`, money(houses * s.house)], ['tien', 'Giá gấp đôi', money(cost), 'hot']].filter(Boolean)));
    row(button('take', [icon('v-tien'), `Mua lại ${money(cost)}`], () => play('take'), { class: 'primary', disabled: !!error }),
      button('pass', 'Bỏ qua', () => play('pass')));
  } else if (g.phase === 'debt') {
    const { amount, to } = g.debt, w = g.players.find(p => p.id === to);
    title('Thiếu tiền', 'tien');
    out.push(facts([['thue', w ? `Trả ${w.name}` : 'Phải trả', money(amount)], ['tien', 'Đang có', money(me.cash)], ['vo', 'Còn thiếu', money(amount - me.cash), 'hot']]));
    out.push(h('div', { class: 'chips' }, owned(g, me.id).flatMap(i => {
      const q = g.props[i], half = n => `+${n / 2}`;
      if (q.houses) return chip(i, 'sell', () => sell('sellHouse', i), 'Bán 1 cấp', half(board[i].house));
      if (q.mort || hasHouses(g, i)) return [];
      return chip(i, 'sell', () => sell('dropLand', i), g.settings.mortgage ? 'Cầm cố' : 'Bán đất', half(board[i].price));
    })));
    row(button('quit', [icon('v-vo'), 'Chịu phá sản'], async () => { if (await sure('Phá sản là thua ván này.', 'Chịu phá sản')) play('quit'); }));
  } else if (g.phase === 'train') {
    title(`Ga ${s.name}`, 'tau');
    note(noSpot(g) ? 'Đã mua một ga nên chỉ đi tàu' : 'Lên Shinkansen chạy thẳng sang ga khác');
    out.push(h('div', { class: 'chips' }, SPOTS.filter(i => i !== me.pos).map(i => {
      const { owner, mort } = g.props[i], p = g.players.find(x => x.id === owner);
      return chip(i, 'ga', () => play('ride', { pos: i }), !p ? 'Chưa có chủ' : p === me ? 'Ga của bạn' : mort ? 'Đang cầm cố' : `Của ${p.name}`, !p ? !noSpot(g) && board[i].price : p !== me && !mort && rent(g, i));
    })));
    row(button('stay', [icon('v-dung'), 'Ở lại ga'], () => play('stay')));
  } else if (g.phase === 'khe') {
    const { n, bag, gold } = g.khe, risk = KHE[n][1], so = x => x.toLocaleString('vi-VN');
    title(n ? `Trong túi có ${money(bag)}` : 'Chim thần tới đón', n ? 'tui' : 'khe');
    if (!n) note(`Kho vàng có ${money(gold.reduce((a, b) => a + b))}, dừng lúc nào thì mang về được chừng đó. Túi nặng dễ rơi xuống biển, rơi là mất hết`); // ra đảo rồi thì bảng gọn lại cho thấy đảo
    out.push(h('ol', { class: 'tries khe' }, KHE.map(([, risk], i) => h('li', { class: i < n ? 'gone' : i === n ? 'on' : '' }, icon(i < n ? 'v-tui' : 'v-khe'), h('b', {}, so(gold[i])), h('small', {}, i < n ? 'đã nhặt' : risk ? `rơi ${risk}%` : 'chắc ăn')))));
    row(button('pick', [icon('v-khe'), n ? `Nhặt +${so(gold[n])}` : 'Cưỡi chim ra đảo'], () => play('pick'), { class: n ? '' : 'primary', 'aria-label': n ? `Nhặt thêm ${money(gold[n])}, ${risk}% rơi xuống biển` : 'Cưỡi chim ra đảo vàng' }),
      n > 0 && button('ve', [icon('v-dung'), `Về với ${so(bag)}`], () => play('home'), { class: 'primary', 'aria-label': `Bay về, mang theo ${money(bag)}` }));
  } else if (g.phase === 'festival') {
    title('Mở lễ hội', 'den');
    note('Chọn một ô đất để nhân đôi tiền thuê');
    out.push(h('div', { class: 'chips' }, owned(g, me.id).map(i => chip(i, 'fest', () => play('festival', { pos: i })))));
  } else {
    title('Xây nhà', 'nha');
    buildRow(g, me, row, out);
    row(button('end', [icon('v-dung'), 'Xong lượt'], () => play('end'), { class: 'primary' }));
  }
  if (me.away && !me.dead) row(button('back', [icon('v-may'), 'Tôi quay lại chơi'], () => play('back'), { class: 'primary' }));
  if (canBet(g, me)) row(button('openBet', [icon('v-cup'), 'Đặt cược ai thắng'], reopenBet, { class: 'primary' }));
  out.push(h('span', { id: 'clock', role: 'timer', 'aria-label': 'Số giây còn lại' }));
  const list = $('act').querySelector('.chips'), at = [list?.scrollLeft, list?.scrollTop];
  $('act').replaceChildren(...out);
  $('act').classList.toggle('no', mine && g.phase === 'debt');
  const watch = !mine && g.phase !== 'auction', now = watch ? `xem ${g.turn}` : `${g.phase} ${g.turn} ${g.rolls}`;
  $('act').classList.toggle('xem', watch); // lượt người khác thì thu thành một dải nhỏ
  if (now !== shownAct) { shownAct = now; replay($('act'), 'bung'); }
  else $('act').querySelector('.chips')?.scrollTo(...at); // vẫn việc cũ thì danh sách đất đứng yên chỗ đang cuộn
  tick();
}
let shownAct = ''; // việc đang hỏi, đổi việc thì bảng mới bung ra
function buildRow(g, me, row, out) {
  const list = owned(g, me.id).filter(i => !buildError(g, me, i));
  const jumps = i => [1, 2, 3, 4, 5].filter(n => !buildError(g, me, i, n) && buildCost(g, i, n) > board[i].house); // không tính cấp mà nút xây một cấp đã làm được
  if (list.length) out.push(h('div', { class: 'chips' }, list.flatMap((i, k) => {
    const one = chip(i, 'build', () => play('build', { pos: i }), `Xây cấp ${g.props[i].houses + 1}`, board[i].house);
    if (g.settings.build === 'land') return [one, ...jumps(i).map(n => chip(i, `build${n}`, () => play('build', { pos: i, level: n }), `Xây cấp ${n}`, buildCost(g, i, n)))];
    const last = board[list[k + 1]]?.group !== board[i].group; // mỗi bộ một nút, đứng sau ô cuối của bộ
    return last && jumps(i).length ? [one, button(`cabo-${i}`, [h('i', { style: tint(i) }, icon('v-sao')), h('span', {}, 'Xây cả bộ', h('small', {}, 'Chọn cấp muốn xây'))], () => openCell(i), { class: 'chip wide' })] : one;
  })));
}
function climb(g, me, mine, i, n) { // nút phủ lên hình một cấp trong thẻ ô đất, bấm là xây thẳng tới đó
  if (!mine || !['roll', 'end'].includes(g.phase) || buildError(g, me, i, n)) return null;
  const all = g.settings.build === 'set', cost = buildCost(g, i, n);
  return button(`c-cap${n}`, tem('nha', `${all ? 'Cả bộ' : 'Xây'} ${cost.toLocaleString('vi-VN')}`, 'green'), async () => { if ((await play('build', { pos: i, level: n })).ok) $('cell').close(); },
    { class: 'len', 'aria-label': `${all ? 'Xây cả bộ' : 'Xây'} lên cấp ${n}, ${money(cost)}` });
}

let ticked = 0, span = {}; // span: mốc hết giờ đang đếm và số giây lúc bắt đầu, để vẽ vòng quanh đồng hồ
function tick() {
  const el = $('clock');
  if (!el || !state?.game) return;
  const s = Math.max(0, Math.ceil((state.game.deadline + skew - Date.now()) / 1000));
  el.textContent = s;
  if (span.end !== state.game.deadline) span = { end: state.game.deadline, full: s };
  el.style.setProperty('--p', s / (span.full || 1));
  el.classList.toggle('soon', s <= 5);
  if (s !== ticked && s > 0 && s <= 5 && view().mine) sfx('click'); // sắp hết giờ của mình
  ticked = s;
}
setInterval(tick, 500);

/* Khung bên phải: Tổng quan ghi diễn biến theo từng lượt, Chat để nhắn cả phòng */
const JOB = [[/^thắng\./, 'cup'], [/Robin Hood/, 'tui'], [/Thủy Tinh|Sơn Tinh|đang ngập/, 'nuoc'], [/Shinkansen|mua một ga/, 'tau'], [/khế|tham vàng/, 'khe'], [/đóng dấu|hộ chiếu/, 'dau'], [/^mua|^được cho/, 'dat'], [/^xây/, 'nha'], [/^sập/, 'set'], [/trại giam/, 'tu'], [/bảo lãnh|miễn/, 'giay'], [/lễ hội/, 'den'], [/đấu giá/i, 'bua'], [/đổi/, 'doi'], [/cầm cố|^chuộc/, 'khoa'], [/phá sản/, 'vo'], [/máy đi thay/, 'may'], [/nghỉ lượt/, 'cat'], [/^qua Xuất phát/, 'co'], [/^bán| tr\b/, 'tien']];
function story(g, me) {
  const names = g.players.map(p => p.name), out = [];
  let turn = null, box, chips, round;
  for (const x of g.log) {
    if (x.turn) {
      turn = g.players.find(p => p.id === x.turn);
      if (x.round !== round) out.push(h('li', { class: 'vong' }, `Vòng ${round = x.round}`));
      out.push(box = h('li', { class: 'luot', style: team(turn.token) }, h('header', {}, face(turn), h('strong', {}, turn.name))));
      continue;
    }
    if (!turn) continue; // đầu nhật ký đã trôi mất, đợi tới lượt kế
    if (x.id) { box.append(h('p', { class: 'the-rut' }, icon(`t-${x.id}`), h('span', {}, rich(x.text), x.out && h('b', { class: x.bad ? 'ket xau' : 'ket' }, x.out)))); continue; }
    const [name] = cutLine(x, names), text = x.slice(name.length).trim(), [, a, b] = /^đổ (\d) và (\d)$/.exec(text) ?? [], [, place] = /^tới (.+)$/.exec(text) ?? [];
    if (a) { box.append(chips = tems(tem('xx', `${a} + ${b}`, a === b && 'gold'))); continue; }
    if (place) { if (box.lastChild !== chips) box.append(chips = tems()); chips.append(tem('dat', place)); continue; }
    const own = name === turn.name, p = !own && g.players.find(o => o.name === name);
    box.append(h('p', { class: turn !== me && x.includes(me.name) && 'toi' }, icon(`v-${JOB.find(([re]) => re.test(text))?.[1] ?? 'sao'}`),
      h('span', {}, p && h('strong', { style: team(p.token) }, name, ' '), rich(own ? text[0].toUpperCase() + text.slice(1) : text))));
  }
  return out;
}
function fill(id, kids) { // đang cuộn lên đọc lại thì không kéo xuống cuối
  const el = $(id), end = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  el.replaceChildren(...kids);
  if (end) el.scrollTop = el.scrollHeight;
}
let read = null; // số của lời nhắn mới nhất đã đọc
function renderChat(list) {
  const last = list.at(-1)?.n ?? 0, open = !$('chat').hidden;
  read ??= last;
  if (last > (+$('chat').dataset.n || 0) && last > read && list.at(-1).id !== seat.id) { sfx('item'); if (!open) toast(`${list.at(-1).name}: ${list.at(-1).text}`); }
  $('chat').dataset.n = last;
  if (open) read = last;
  fill('chatList', list.length ? list.map(m => h('li', { style: team(m.token) }, h('b', {}, m.name), m.text)) : [h('li', { class: 'note' }, 'Chưa ai nhắn gì')]);
  const n = list.filter(m => m.n > read).length;
  $('unread').textContent = n; $('unread').hidden = !n;
}
function openTab(tab) { // 'log', 'chat', hoặc '' là ẩn hết
  for (const [id, key] of [['log', 'tabLog'], ['chat', 'tabChat']]) { $(id).hidden = id !== tab; $(key).setAttribute('aria-pressed', String(id === tab)); }
  memo.set('ctp-khung', tab);
  if (tab === 'chat') { read = +$('chat').dataset.n || 0; $('unread').hidden = true; }
  for (const id of ['log', 'chatList']) $(id).scrollTop = $(id).scrollHeight;
}
$('tabLog').onclick = () => openTab($('log').hidden ? 'log' : '');
$('tabChat').onclick = () => openTab($('chat').hidden ? 'chat' : '');
openTab(memo.get('ctp-khung') ?? 'log');
$('chatForm').onsubmit = async e => {
  e.preventDefault();
  const { value } = $('chatText');
  if (!value.trim()) return;
  $('chatText').value = '';
  if ((await send('chat', { text: value })).error) $('chatText').value ||= value; // gửi hụt thì trả lại chữ đã gõ
};
$('quick').replaceChildren(...['Nhanh lên nào', 'Đỉnh quá!', 'Đen thôi', 'Đổi đất không?', 'Cho xin tiền lẻ'].map((text, i) => button(`quick-${i}`, text, () => send('chat', { text }))));

// Một lời mời trao đổi, hiện ở cột bên và trong thẻ của ô đất có dính tới. prefix để mã nút không trùng nhau
function deal(t, prefix) {
  const { g, me } = view(), by = id => g.players.find(p => p.id === id), mine = t.to === me.id, id = `${prefix}${t.id}`;
  const bag = (who_, list, cash) => h('div', { class: 'bag' }, who(by(who_), who_ === me.id ? 'Bạn đưa' : `${by(who_).name} đưa`), h('div', { class: 'chips' },
    list.map(i => chip(i, id, () => openCell(i))), cash > 0 && tem('tien', money(cash), 'green'), !list.length && !cash && tem('hoi', 'Không gì cả')));
  const no = () => play('answer', { id: t.id, yes: false });
  return h('div', { class: 'deal' }, h('h3', {}, icon('v-doi'), mine ? 'Lời mời trao đổi' : 'Đang chờ trả lời'),
    bag(t.from, t.give, t.giveCash), bag(t.to, t.get, t.getCash),
    h('div', { class: 'row' }, mine
      ? [button(`yes-${id}`, 'Đồng ý', () => play('answer', { id: t.id, yes: true }), { class: 'primary' }), button(`no-${id}`, 'Từ chối', no),
        button(`re-${id}`, 'Trả giá', () => openCell([...t.get, ...t.give][0], { to: t.from, give: t.get, get: t.give, cash: t.getCash - t.giveCash }))]
      : button(`no-${id}`, 'Rút lại', no)));
}
let heard = 0; // lời mời mới nhất đã báo tiếng
function renderTrades() {
  const { g, me } = view(), list = g.trades.filter(t => t.to === me.id || t.from === me.id), last = Math.max(0, ...list.filter(t => t.to === me.id).map(t => t.id));
  if (last > heard) sfx('item');
  heard = last;
  $('trades').replaceChildren(...list.map(t => deal(t, 'b')));
}

/* Thông tin một ô */
let cellAt = 0, ownerAt = null, swap = null; // ownerAt: thẻ đang hiện tài sản của người này thay vì ô đất; swap: lời mời đang soạn trong thẻ { to, give, get, cash }, cash dương là mình bù thêm, âm là mình xin thêm
function openCell(i, draft = null, owner = null) {
  cellAt = i; swap = draft; ownerAt = owner;
  fillCell();
  if (!$('cell').open) { $('cell').showModal(); $('cell').focus(); }
  $('cell').scrollTop = 0;
}
const openOwner = id => openCell(cellAt, null, id);
$('cell').onclose = () => { swap = ownerAt = null; };
const closeOnBackdrop = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
for (const id of ['cell', 'shop', 'profile', 'guide']) $(id).onclick = closeOnBackdrop;
for (const el of document.querySelectorAll('dialog .shut-it')) el.onclick = () => el.closest('dialog').close();

const SIGN = { go: 'co', jail: 'tu', tax: 'thue', card: 'hoi', rest: 'nui', arrest: 'tu' }, FEST = { rest: 'den', arrest: 'xe' };
const INFO = {
  go: 'Mỗi lần đi qua nhận 200 tr', jail: 'Ghé thăm thì không sao. Bị bắt thì phải đổ ra đôi, nộp phạt 50 tr hoặc dùng giấy bảo lãnh',
  tax: 'Nộp thuế cho nhà nước', card: 'Rút một thẻ may rủi', rest: 'Nghỉ chân, không mất gì', arrest: 'Đi thẳng vào trại giam',
};
// Có đang đổi được ô này không: đất đã xây thì phải bán hết nhà trong bộ trước
const loose = (g, id) => owned(g, id).filter(i => !hasHouses(g, i)).sort(byGroup);
function fillCell() {
  if (ownerAt) return fillOwner();
  if (swap) return fillSwap();
  const { g, me, mine } = view(), i = cellAt, s = board[i], q = g.props[i], acts = [];
  const price = (id, text, cost) => [icon(`v-${id}`), h('span', {}, text), h('b', {}, cost)];
  const paid = g.phase === 'debt' && me.cash + s.house / 2 >= g.debt.amount; // bán thêm một cấp là đủ trả nợ
  const add = (id, label, type, props) => acts.push(button(id, label, async () => {
    const { ok } = await (['sellHouse', 'dropLand'].includes(type) ? sell(type, i) : play(type, { pos: i }));
    if (ok && type !== 'build' && (type !== 'sellHouse' || paid)) $('cell').close();
  }, props));
  if (mine && g.phase === 'roll' && me.bus && !me.jail && i !== me.pos) add('c-go', [icon('v-xe'), 'Đi xe tới đây'], 'travel', { class: 'primary' });
  if (mine && g.phase === 'train' && SPOTS.includes(i) && i !== me.pos) add('c-ride', [icon('v-tau'), 'Lên tàu tới đây'], 'ride', { class: 'primary' });
  let info, sign;
  if (q) {
    const owner = g.players.find(p => p.id === q.owner);
    sign = tems(owner && who(owner, owner === me ? 'Của bạn' : `Của ${owner.name}`), !owner && tem('dat', 'Chưa có chủ'), !owner && tem('tien', money(s.price), 'green'),
      q.mort && tem('khoa', 'Đang cầm cố', 'grey'), g.festival === i && tem('den', 'Lễ hội ×2', 'gold'), ...quirks(g, me, i));
    const set = groupOf(i), full = owner && set.every(k => g.props[k].owner === q.owner);
    const rows = s.type === 'spot' ? [1, 2, 3, 4].map(n => [Array.from({ length: n }, () => icon('v-nui')), `Có ${n} điểm`, spotRent(n), owner && !q.mort && groupOf(i).filter(k => g.props[k].owner === q.owner).length === n]) : [];
    info = [
      sign,
      s.type === 'city' && h('ol', { class: 'cap' }, [0, 1, 2, 3, 4, 5].map(n => h('li', { class: owner && !q.mort && q.houses === n ? 'now' : n < q.houses ? 'qua' : '' },
        h('img', { src: sight(i, n), alt: '' }), h('small', {}, n === 5 ? s.mark : n ? `Cấp ${n}` : 'Đất trống'), h('b', {}, money(cityRent(i, n))), climb(g, me, mine, i, n)))),
      rows.length > 0 && h('table', {}, h('tbody', {}, rows.map(([pic, t, r, now]) => h('tr', { class: now ? 'now' : '' }, h('td', {}, h('span', { class: 'pics' }, pic)), h('td', {}, t), h('td', {}, money(r)))))),
      s.type === 'util' && h('p', { class: 'note' }, 'Tiền thuê nhân theo số xúc xắc'), s.type === 'util' && facts(UTIL),
      (s.house || (owner && !q.mort && s.type !== 'util')) && facts([owner && !q.mort && ['tien', 'Ghé vào phải trả', money(rent(g, i)), 'hot'], s.house && ['nha', 'Xây mỗi cấp', money(s.house)]].filter(Boolean)),
      h('div', { class: 'bo' }, tem(full ? 'sao' : 'dat', full ? 'Đủ bộ' : `Bộ ${set.length} ô`, full ? 'gold' : ''), h('div', { class: 'chips' }, set.map(k => {
        const p = g.players.find(x => x.id === g.props[k].owner);
        return button(`bo-${k}`, [...plot(k), p && face(p)], () => openCell(k), { class: 'chip', 'aria-current': k === i ? 'true' : null, title: p ? `Của ${p.name}` : 'Chưa có chủ', style: p ? team(p.token) : '' });
      }))),
      s.house && !full && tem('sao', 'Đủ bộ thì tiền thuê đất trống ×2'),
    ];
    const offers = g.trades.filter(t => (t.to === me.id || t.from === me.id) && [...t.give, ...t.get].includes(i));
    if (offers.length) info.unshift(h('div', { class: 'loi' }, offers.map(t => deal(t, 'c'))));
    const others = g.players.filter(p => p !== me && !p.dead);
    if (owner && !me.dead && g.phase !== 'over' && others.length) {
      if (!g.settings.trade) info.push(tem('khoa', 'Phòng này tắt trao đổi', 'grey'));
      else if (hasHouses(g, i)) info.push(tem('khoa', 'Bán hết nhà trong bộ mới đổi được', 'grey'));
      else {
        const mineIt = owner === me, open = () => openCell(i, mineIt ? { to: others[0].id, give: [i], get: [], cash: -Math.min(s.price, others[0].cash) } : { to: owner.id, give: [], get: [i], cash: Math.min(s.price, me.cash) });
        acts.push(button('c-swap', [icon('v-doi'), mineIt ? 'Mời đổi, bán' : 'Hỏi mua, đổi'], open, { class: mineIt ? 'moi' : 'primary' }));
      }
    }
    if (mine && owner === me) {
      const manage = ['roll', 'buy', 'end', 'debt'].includes(g.phase), calm = ['roll', 'end'].includes(g.phase);
      const error = s.house && buildError(g, me, i);
      if (g.phase === 'festival') add('c-fest', [icon('v-den'), 'Mở lễ hội ở đây'], 'festival', { class: 'primary' });
      if (calm && s.house && q.houses < 5) {
        if (error) info.push(h('p', { class: 'note' }, error));
        else add('c-build', price('nha', q.houses === 4 ? `Xây ${s.mark}` : `Xây cấp ${q.houses + 1}`, money(s.house)), 'build', { class: 'primary' });
      }
      if (manage && q.houses) add('c-sell', price('nha', 'Bán 1 cấp', `+${money(s.house / 2)}`), 'sellHouse');
      if (!q.mort && !hasHouses(g, i) && (g.settings.mortgage ? manage : g.phase === 'debt')) add('c-drop', price('khoa', g.settings.mortgage ? 'Cầm cố' : 'Bán đất', `+${money(s.price / 2)}`), 'dropLand');
      if (q.mort && calm) add('c-redeem', price('khoa', 'Chuộc lại', money(Math.ceil(s.price * 0.55))), 'redeem');
    }
  } else {
    const text = g.settings.festival && s.type === 'rest' ? 'Chọn một ô đất của bạn để nhân đôi tiền thuê'
      : g.settings.festival && s.type === 'arrest' ? 'Lượt sau được đi thẳng tới ô bất kỳ' : INFO[s.type];
    info = [h('div', { class: 'say' }, tile((g.settings.festival && FEST[s.type]) || (s.deck === 'khiVan' ? 'lixi' : SIGN[s.type])), h('p', {}, text)), s.amount && facts([['tien', 'Phải nộp', money(s.amount), 'hot']]), tems(...quirks(g, me, i))];
  }
  const here = g.players.filter(p => p.pos === i && !p.dead);
  keepFocus(() => $('cell').replaceChildren(
    h('div', { class: 'head', style: s.type === 'city' ? tint(i) : '' }, h('h2', {}, squareName(i, g.settings)), q && about(i)),
    h('div', { class: 'body' }, info,
      here.length > 0 && h('div', { class: 'here' }, h('small', {}, 'Đang đứng đây'), h('div', { class: 'tems' }, here.map(p => who(p, p === me ? 'Bạn' : p.name)))),
      h('div', { class: 'stack' }, acts, button('c-close', 'Đóng', () => $('cell').close())))));
}

/* Thẻ tài sản của một người */
function fillOwner() {
  const { g, me } = view(), p = g.players.find(x => x.id === ownerAt), land = owned(g, p.id).sort(byGroup), total = worth(g, p), things = held(p);
  // Tiện ích thu theo số xúc xắc nên không so được với các ô khác
  const top = land.filter(i => !g.props[i].mort && board[i].type !== 'util').sort((a, b) => rent(g, b) - rent(g, a))[0], pay = top === undefined ? 0 : rent(g, top);
  const sets = [...new Set(land.map(i => board[i].group))].map(k => land.filter(i => board[i].group === k));
  keepFocus(() => $('cell').replaceChildren(
    h('div', { class: 'head', style: `--g:${TEAM[p.token]};--t:#fff8e3` }, h('h2', {}, face(p), p.name, p === me && tem('nguoi', 'Bạn', 'mine'), p.dead && tem('vo', 'Phá sản'))),
    h('div', { class: 'body' },
      h('div', { class: 'vi' },
        facts([['tien', 'Tiền mặt', money(p.cash)], ['nha', 'Đất và nhà', money(total - p.cash)], ['ks', 'Tài sản ròng', money(total), 'tong']]),
        pay > 0 && h('div', { class: 'here' }, h('small', {}, p === me ? 'Ô thu tiền nhiều nhất' : 'Ô nên né nhất'), chip(top, 'top', () => openCell(top), null, pay.toLocaleString('vi-VN'))),
        things.length > 0 && h('div', { class: 'here' }, h('small', {}, 'Đang giữ'), tems(...things)),
        p.stamps && h('div', { class: 'here' }, h('small', {}, `Hộ chiếu ${p.stamps.length}/5 châu`), tems(...Object.entries(MAPS.gioi.regions).map(([id, name]) => tem('dau', name, p.stamps.includes(id) ? 'green' : 'grey'))))),
      h('div', { class: 'dats' }, sets.map(list => {
        const miss = groupOf(list[0]).length - list.length;
        return h('div', { class: 'bo' }, tem(miss ? 'dat' : 'sao', miss ? `Thiếu ${miss} ô` : 'Đủ bộ', miss ? '' : 'gold'), h('div', { class: 'chips' }, list.map(i => chip(i, 'own', () => openCell(i)))));
      }), !land.length && tem('dat', 'Chưa có đất', 'grey'),
        g.settings.trade && land.length > 0 && !me.dead && g.phase !== 'over' && tem('doi', p === me ? 'Bấm ô đất để đổi, bán' : 'Bấm ô đất để hỏi mua', 'blue')),
      h('div', { class: 'stack' }, button('c-close', 'Đóng', () => $('cell').close())))));
}

/* Soạn lời mời trao đổi, ngay trong thẻ của ô đất */
function fillSwap() {
  const { g, me } = view(), i = cellAt, others = g.players.filter(p => p !== me && !p.dead), to = others.find(p => p.id === swap.to);
  if (!to || me.dead || !g.settings.trade) { swap = null; return fillCell(); }
  const lands = { give: loose(g, me.id), get: loose(g, to.id) };
  for (const side of ['give', 'get']) swap[side] = swap[side].filter(k => lands[side].includes(k)); // đất vừa đổi chủ hoặc vừa xây thì tự rời khỏi lời mời
  swap.cash = Math.max(-to.cash, Math.min(me.cash, swap.cash));
  const { give, get, cash } = swap, redraw = () => fillCell();
  const total = (list, extra) => list.reduce((n, k) => n + board[k].price, 0) + Math.max(0, extra);
  const closes = (p, list, k) => list.includes(k) && groupOf(k).every(x => g.props[x].owner === p.id ? !(p === me ? give : get).includes(x) : list.includes(x)); // nhận ô này là đủ bộ
  const bag = (p, side, extra) => h('div', { class: 'bag' }, h('div', { class: 'dau-tui' }, who(p, p === me ? 'Bạn đưa' : `${p.name} đưa`), tem('tien', money(total(swap[side], extra)), 'green')),
    h('div', { class: 'chips' }, lands[side].map(k => h('label', { class: 'chip tick' }, h('input', { type: 'checkbox', id: `${side}-${k}`, checked: swap[side].includes(k), onchange: e => { swap[side] = e.target.checked ? [...swap[side], k] : swap[side].filter(x => x !== k); redraw(); } }),
      plot(k, h('small', {}, closes(p === me ? to : me, swap[side], k) ? 'Đủ bộ!' : money(board[k].price)))))),
    !lands[side].length && tem('hoi', 'Không có đất đổi được', 'grey'));
  const step = n => button(`tien${n}`, `+${Math.abs(n)}`, () => { swap.cash += n; redraw(); }, { 'aria-label': `${n > 0 ? 'Bạn' : to.name} thêm ${money(Math.abs(n))}`, disabled: n > 0 ? cash >= me.cash : cash <= -to.cash });
  const sendIt = async () => {
    const r = await play('offer', { to: to.id, give, get, giveCash: Math.max(0, cash), getCash: Math.max(0, -cash) });
    if (r.ok) { $('cell').close(); toast(`Đã gửi lời mời cho ${to.name}`); }
  };
  keepFocus(() => $('cell').replaceChildren(
    h('div', { class: 'head', style: tint(i) }, h('h2', {}, icon('v-doi'), board[i].name), about(i)),
    h('div', { class: 'body doi' },
      others.length > 1 && g.props[i].owner === me.id && h('div', { class: 'partners', role: 'group', 'aria-label': 'Đổi với' }, others.map(p => button(`with-${p.id}`, who(p), () => { Object.assign(swap, { to: p.id, get: [] }); redraw(); }, { 'aria-pressed': String(p === to) }))),
      h('div', { class: 'sides' }, bag(me, 'give', cash), bag(to, 'get', -cash)),
      h('div', { class: 'gui' }, h('div', { class: 'bu' }, step(100), step(10), h('output', { class: cash > 0 ? 'ra' : cash < 0 ? 'vao' : '' }, h('small', {}, cash > 0 ? 'Bạn thêm' : cash < 0 ? `${to.name} thêm` : 'Tiền bù'), h('b', {}, money(Math.abs(cash)))), step(-10), step(-100)),
      h('div', { class: 'row' }, button('s-send', [icon('v-doi'), 'Gửi lời mời'], sendIt, { class: 'primary', disabled: !give.length && !get.length }), button('s-back', 'Quay lại', () => openCell(i)))))));
}
