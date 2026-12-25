import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newGame, act, timeout, cleanSettings, RuleError } from './game.js';
import { decide } from './bot.js';
import { openStore } from './store.js';
import { openRooms } from './rooms.js';
import { BOARD, MAX_PLAYERS, PRESETS, REGIONS, SETTINGS } from './public/board.js';
import { ITEMS, SLOTS, STREAK, LEVEL_COINS, TITLE_COINS, TOGETHER, GUESS_BETS, GUESS_RATE, MIN_ROUNDS, starter, wear, claim, streak, missions, finishGame, level, itemOf, tidy, merge, owed, reward } from './public/shop.js';
import { cutLine } from './public/ui.js';
import { MAPS } from './public/maps.js';
import { CANH } from './public/canh.js';

const denied = (p, re) => assert.rejects(p, e => e instanceof RuleError && re.test(e.message));

const mixed = () => Object.fromEntries(Object.entries(SETTINGS).map(([k, { opts }]) => [k, opts[Math.floor(Math.random() * opts.length)][0]]));
for (const preset of ['nhanh', 'coDien', 'luật trộn']) {
  test(`4 và 6 máy chơi 60 ván ${preset} tới hết, không đi sai luật`, () => {
    for (let n = 0; n < 60; n++) {
      const g = newGame(Array.from({ length: n % 2 ? MAX_PLAYERS : 4 }, (_, t) => ({ id: `p${t}`, name: `P${t}`, token: t })), cleanSettings(PRESETS[preset] ?? { ...mixed(), rounds: 50 }));
      for (let k = 0; g.phase !== 'over'; k++) {
        assert.ok(k < 30_000, `ván không kết thúc, đang ở ${g.phase}`);
        const ready = g.players.flatMap(p => { const m = decide(g, p.id); return m ? [[p.id, ...m]] : []; });
        if (ready.length) act(g, ...ready[Math.floor(Math.random() * ready.length)]); else timeout(g);
      }
    }
  });
}

test('chủ phòng rời app gửi link rồi quay lại vẫn còn phòng; ván dừng đồng hồ khi không còn ai', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const s = openStore(':memory:'), { rooms, connect } = openRooms(s);
  const plug = uid => {
    const on = {}, socket = { data: { uid }, on: (e, fn) => { on[e] = fn; }, emit() {} };
    connect(socket);
    return { drop: () => on.disconnect(), ask: (e, d) => new Promise(done => on[e](d, done)) };
  };
  const { uid } = s.guest(), a = plug(uid), { code, secret } = await a.ask('create', { name: 'An', bots: true });
  a.drop();
  t.mock.timers.tick(2 * 60_000);
  const b = plug(uid);
  assert.ok((await b.ask('join', { code, secret })).ok);
  assert.ok((await b.ask('start')).ok);
  const { endsAt } = rooms.get(code).game;
  b.drop();
  t.mock.timers.tick(5 * 60_000);
  const c = plug(uid);
  assert.ok((await c.ask('join', { code, secret })).ok);
  assert.equal(rooms.get(code).game.endsAt, endsAt + 5 * 60_000);
  c.drop();
  t.mock.timers.tick(10 * 60_000);
  assert.equal(rooms.size, 0);
  s.close();
});

test('máy mua lại đất khi có lợi và còn dư tiền, không thì bỏ qua', () => {
  const pick = (cash, houses, ...mine) => {
    const g = newGame([{ id: 'a', name: 'A' }, { id: 'm', name: 'M', bot: true }], cleanSettings(PRESETS.nhanh)), m = g.players.find(p => p.id === 'm');
    Object.assign(g, { phase: 'takeover', turn: g.players.indexOf(m), landed: 6 });
    Object.assign(m, { pos: 6, cash });
    Object.assign(g.props[6], { owner: 'a', houses });
    for (const i of mine) g.props[i].owner = 'm';
    return decide(g, 'm')[0];
  };
  assert.equal(pick(1500, 3), 'take');
  assert.equal(pick(1500, 0, 8), 'take');
  assert.equal(pick(1500, 0), 'pass');
  assert.equal(pick(550, 3), 'pass');
});

test('chỉ còn máy thì ván kết thúc', () => {
  const g = newGame([{ id: 'a', name: 'A' }, { id: 'm1', name: 'M1', bot: true }, { id: 'm2', name: 'M2', bot: true }], cleanSettings(PRESETS.coDien));
  act(g, 'a', 'quit');
  assert.equal(g.phase, 'over');
  assert.notEqual(g.winner.id, 'a');
});

test('máy không bán ô chốt bộ với giá gốc', () => {
  const g = newGame([{ id: 'a', name: 'A' }, { id: 'm', name: 'M', bot: true }], cleanSettings(PRESETS.coDien));
  const [x, y] = BOARD.flatMap((s, i) => (s.group === 0 ? [i] : []));
  g.props[x].owner = 'a'; g.props[y].owner = 'm';
  act(g, 'a', 'offer', { to: 'm', give: [], get: [y], giveCash: 60, getCash: 0 });
  assert.equal(decide(g, 'm')[1].yes, false);
  act(g, 'a', 'offer', { to: 'm', give: [], get: [y], giveCash: 200, getCash: 0 });
  assert.equal(decide(g, 'm')[1].yes, true);
});

test('mua đồ: trừ xu một lần, thiếu xu hoặc chưa mua thì không mặc được', () => {
  const u = starter();
  assert.match(wear(u, 'dieu', false), /chưa có/);
  assert.equal(wear(u, 'dieu', true), null);
  assert.equal(wear(u, 'dieu', true), null);
  assert.deepEqual([u.coins, u.owned, u.gear.back], [370, ['dieu'], 'dieu']);
  assert.match(wear(u, 'vuongmien', true), /thiếu 30 xu/);
  assert.equal(wear(u, 'khong', false), null);
  assert.equal(u.gear.back, 'khong');
  assert.match(wear(u, 'constructor', true), /Không có/);
  for (const slot of Object.keys(SLOTS)) assert.equal(itemOf(starter().gear[slot]).slot, slot);
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  for (const i of ITEMS) assert.ok(REGIONS[i.region] || MAPS[i.region], `${i.id} không thuộc kệ nào nên không hiện trong cửa hàng`);
  for (const map of Object.keys(MAPS)) for (const slot of Object.keys(SLOTS)) assert.ok(ITEMS.some(i => i.slot === slot && (i.region === map || (map === 'viet' && REGIONS[i.region]))), `kệ ${map} thiếu ${slot}`);
  assert.equal(itemOf(starter().gear.figure).price, 0);
});

const JSM = { './BufferGeometryUtils.js': 'utils/BufferGeometryUtils.js', './RoundedBoxGeometry.js': 'geometries/RoundedBoxGeometry.js' }; // server.js phục vụ hai file này từ gói three
test('món nào bán cũng có hình 3D', async () => {
  const hooks = registerHooks({ resolve: (name, from, next) => next(JSM[name] ? `three/examples/jsm/${JSM[name]}` : name, from) });
  const { figure, gear, pose } = await import('./public/models.js');
  hooks.deregister();
  for (const { id, slot, price } of ITEMS) {
    if (slot === 'figure') pose(figure({ figure: id, hat: 'goc', back: 'khong' }, 0), 1);
    else if ((slot === 'hat' || slot === 'back') && price) assert.ok(gear(id).children.length, id);
  }
});
test('phông nền nào bán cũng có tranh, đặt đúng kệ của nơi trong tranh', () => {
  const sold = ITEMS.filter(i => i.slot === 'canh' && i.price);
  assert.deepEqual(sold.map(i => i.id).sort(), Object.keys(CANH).sort());
  for (const { id, region } of sold) { const [map, pos] = CANH[id].o; assert.ok(BOARD[pos].price && region === (map === 'viet' ? BOARD[pos].region : map), id); }
});
test('hồ sơ có từ trước khi có phông nền thì được phông mặc định', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ctp-')), file = join(dir, 'a.sqlite');
  let s = openStore(file);
  const { uid } = s.guest();
  s.change(uid, u => { delete u.gear.canh; });
  s.close();
  s = openStore(file);
  assert.equal(s.get(uid).gear.canh, 'tianang');
  s.close();
  rmSync(dir, { recursive: true, force: true });
  const old = starter();
  delete old.gear.canh;
  assert.equal(tidy(old).gear.canh, 'tianang');
});

test('có chủ thì công trình nào, cấp nào cũng mang màu chủ', async () => {
  const hooks = registerHooks({ resolve: (name, from, next) => next(JSM[name] ? `three/examples/jsm/${JSM[name]}` : name, from) });
  const { landmark } = await import('./public/landmarks.js'), { TEAM } = await import('./public/paint.js'), { Color } = await import('three');
  for (const f of ['nhat', 'anh', 'thegioi', 'cotich']) await import(`./public/${f}.js`);
  hooks.deregister();
  const ink = new Color(TEAM[1]), painted = (i, n, team, map) => { // số đỉnh tô đúng màu của người chơi 1, bare để không tính viền nền đất
    const { array } = landmark(i, n, team, true, map).body.children[0].geometry.attributes.color;
    let k = 0;
    for (let j = 0; j < array.length; j += 3) if (['r', 'g', 'b'].every((c, x) => Math.abs(array[j + x] - ink[c]) < 1e-4)) k++;
    return k;
  };
  for (const map of Object.keys(MAPS)) BOARD.forEach((s, i) => {
    if (s.price) for (const n of s.house ? [1, 2, 3, 4, 5] : [1]) assert.ok(painted(i, n, 1, map) > painted(i, n, null, map), `${map} ô ${i} cấp ${n}`);
  });
});

test('quà ngày nhận một lần, sang ngày mới thì nhận lại', () => {
  const u = starter();
  assert.equal(claim(u, 'login'), null);
  assert.match(claim(u, 'login'), /nhận rồi/);
  assert.match(claim(u, 'win'), /Chưa làm xong/);
  const r = { solo: false, worth: 2000, gain: 500, hotels: 1, regions: 3, classic: true };
  assert.deepEqual(finishGame(u, { ...r, won: true }), { xu: 120 + 2 * TITLE_COINS, level: null, titles: ['Phú hộ', 'Trùm ba miền'] });
  assert.equal(finishGame(u, { ...r, won: false, solo: true }).xu, 30);
  assert.equal(claim(u, 'win'), null);
  const coins = 600 + 100 + 150 + 60 + 2 * TITLE_COINS;
  assert.equal(u.coins, coins);
  assert.deepEqual(u.stats, { games: 2, wins: 1, hotels: 2, best: 2000, gain: 500, quick: 0, classic: 1, regions: 1 });
  u.daily.day--;
  assert.deepEqual(missions(u).map(m => [m.count, m.got]), [[1, false], [0, false], [0, false], [0, false]]);
  assert.equal(owed(u), 40); // hôm trước chơi xong một ván mà quên bấm nhận
  assert.equal(claim(u, 'login'), null);
  assert.deepEqual([u.coins, owed(u)], [coins + 40 + 100, 0]);
  assert.deepEqual(level({ games: 4, wins: 0 }), { level: 2, xp: 0, need: 250 });
});

test('điểm danh bảy ngày liền thì được tặng Nguyệt Phượng, nghỉ một ngày thì đếm lại', () => {
  const u = starter(), sleep = days => { u.daily.day -= days; u.streak.day -= days; }, come = n => { for (let i = 0; i < n; i++) { assert.equal(claim(u, 'login'), null); sleep(1); } };
  u.coins = 500;
  assert.match(wear(u, STREAK.item, true), /không bán/);
  come(6);
  assert.equal(streak(u), 6);
  sleep(1);
  assert.equal(streak(u), 0);
  come(6);
  assert.match(wear(u, STREAK.item, false), /chưa có/);
  assert.equal(claim(u, 'login'), null);
  assert.match(claim(u, 'login'), /nhận rồi/);
  assert.deepEqual([streak(u), u.owned, wear(u, STREAK.item, false)], [7, [STREAK.item], null]);
  assert.deepEqual(tidy(JSON.parse(JSON.stringify(u))), u);
  sleep(1); come(6);
  const { coins } = u;
  come(1); // đủ tuần thứ hai: có Nguyệt Phượng rồi thì được xu
  assert.deepEqual([u.owned, u.coins - coins], [[STREAK.item], 100 + STREAK.coins]);
  const old = starter(); // hồ sơ lưu từ trước khi có chuỗi ngày
  delete old.streak;
  assert.equal(claim(old, 'login'), null);
  assert.equal(streak(old), 1);
});

test('tài khoản: đăng ký giữ đồ khách, đăng nhập lại đúng hồ sơ, sai mật khẩu bị chặn', async () => {
  const s = openStore(':memory:'), a = s.guest();
  s.change(a.uid, u => { u.coins = 77; });
  await denied(s.register(a.uid, 'a b', 'matkhau123'), /3 tới 20/);
  await denied(s.register(a.uid, 'minh.anh', 'ngan'), /8 ký tự/);
  await s.register(a.uid, 'Minh.Anh', 'matkhau123');
  await denied(s.register(a.uid, 'ten.khac', 'matkhau123'), /có tài khoản rồi/);
  const b = s.guest();
  await denied(s.register(b.uid, 'minh.anh', 'matkhau123'), /có người dùng/);
  await denied(s.login('minh.anh', 'sai-mat-khau'), /Sai tên/);
  await denied(s.login('khong.co', 'matkhau123'), /Sai tên/);
  const again = await s.login('minh.anh', 'matkhau123');
  assert.equal(again.uid, a.uid);
  assert.equal(s.resume(again.token), a.uid);
  assert.equal(s.get(a.uid).coins, 77);
  assert.equal(s.get(a.uid).hash, undefined);
  s.logout(again.token);
  assert.equal(s.resume(again.token), null);
  assert.deepEqual(s.back(b.token), { uid: b.uid, token: b.token }); // đăng xuất thì về đúng hồ sơ khách cũ
  const fresh = s.back(a.token); // mã của một tài khoản thì không được coi là khách
  assert.ok(fresh.uid !== a.uid && !s.get(fresh.uid).login);
  assert.notEqual(s.back(undefined).uid, fresh.uid);
  s.logout(b.token); s.logout(a.token); s.clean();
  assert.equal(s.get(a.uid).login, 'minh.anh'); // tài khoản còn dù hết phiên, khách hết phiên thì xóa
  assert.throws(() => s.get(b.uid));
  s.close();
});

test('Tách câu nhật ký để tô tên và tiền', () => {
  assert.deepEqual(cutLine('An Nhiên trả Bình 1.250 tr tiền thuê', ['An', 'An Nhiên', 'Bình']), ['An Nhiên', ' trả Bình ', '1.250 tr', ' tiền thuê']); // tên dài khớp trước tên ngắn
  assert.deepEqual(cutLine('Xây 2 trại ở Huế', ['Xâ']), ['', 'Xây 2 trại ở Huế']); // "2 trại" không phải tiền, "Xâ" chỉ là đầu chữ khác
});

test('chat: lọc lời nhắn, chặn gửi dồn, giữ 30 lời cuối, không làm máy nghĩ lại từ đầu', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const s = openStore(':memory:'), { rooms, connect } = openRooms(s), on = {}, sent = [];
  connect({ data: { uid: s.guest().uid }, on: (e, fn) => { on[e] = fn; }, emit: (e, d) => { if (e === 'state') sent.push(d); } });
  const ask = (e, d) => new Promise(done => on[e](d, done)), say = text => ask('chat', { text });
  assert.match((await say('chào')).error, /chưa vào phòng/);
  const { code } = await ask('create', { name: 'An', bots: true });
  assert.match((await say('chào')).error, /chưa bắt đầu/);
  await ask('start');
  const room = rooms.get(code), { thinking, timer } = room;
  for (const bad of ['', '   ', null, {}, 5]) assert.match((await say(bad)).error, /Nhập lời/);
  assert.ok((await say(` xin\n chào ${'x'.repeat(200)}`)).ok);
  assert.match((await say('nữa')).error, /chậm lại/);
  assert.equal(sent.at(-1).chat.at(-1).text.length, 100);
  assert.match(sent.at(-1).chat.at(-1).text, /^xin chào x+$/);
  assert.ok(room.thinking === thinking && room.timer === timer);
  for (let i = 0; i < 40; i++) { t.mock.timers.setTime(Date.now() + 1000); room.players[0].said = 0; await say(`lời ${i}`); }
  assert.deepEqual([room.chat.length, room.chat.at(-1).text, room.chat.at(-1).n], [30, 'lời 39', 41]);
  s.close();
});

test('kết bạn phải hai bên đồng ý; mic và lời bắt tay chỉ tới người cùng phòng', async () => {
  const s = openStore(':memory:'), { connect } = openRooms(s);
  const plug = () => {
    const on = {}, p = { uid: s.guest().uid, got: [], ask: (e, d) => new Promise(done => on[e](d, done)) };
    connect({ data: { uid: p.uid }, on: (e, fn) => { on[e] = fn; }, emit: (e, d) => { if (e === 'state') p.state = structuredClone(d); else p.got.push([e, d]); } });
    return p;
  };
  const [a, b, c] = [plug(), plug(), plug()], friends = p => s.get(p.uid).friends.map(f => f.name);
  assert.match((await a.ask('friend', { id: 'x' })).error, /chưa vào phòng/);
  const { code, id: idA } = await a.ask('create', { name: 'An' }), { id: idB } = await b.ask('join', { name: 'Bình', code });
  await c.ask('create', { name: 'Chi' });
  assert.match((await a.ask('friend', { id: idA })).error, /không còn trong phòng/); // không tự kết bạn với mình
  assert.match((await c.ask('friend', { id: idA })).error, /không còn trong phòng/);
  await a.ask('friend', { id: idB }); await a.ask('friend', { id: idB });
  assert.deepEqual([friends(a), friends(b), b.state.players[0].asked], [[], [], [idB]]);
  assert.ok((await b.ask('friend', { id: idA })).ok);
  assert.deepEqual([friends(a), friends(b), b.state.players[0].asked], [['Bình'], ['An'], []]);
  assert.equal(b.got.at(-1)[1].user.friends[0].ma, a.state.players[0].ma);
  assert.ok(!JSON.stringify(a.state).includes(b.uid));
  await a.ask('unfriend', { ma: s.get(b.uid).ma });
  assert.deepEqual([friends(a), friends(b)], [[], ['An']]);
  await a.ask('friend', { id: idB }); // bên kia vẫn còn giữ mình thì nhận lại luôn
  assert.deepEqual([friends(a), friends(b)], [['Bình'], ['An']]);

  await a.ask('mic', { on: true });
  assert.deepEqual(b.state.players.map(p => p.mic), [true, false]);
  assert.ok((await a.ask('voice', { to: idB, type: 'offer', sdp: 'v=0' })).ok);
  assert.deepEqual(b.got.at(-1), ['voice', { from: idA, type: 'offer', sdp: 'v=0' }]);
  for (const bad of [{ to: idB, type: 'offer', sdp: 'x'.repeat(9001) }, { to: idB, type: 'rollback', sdp: '' }, { to: idA, type: 'offer', sdp: '' }, { type: 'offer', sdp: '' }]) assert.match((await a.ask('voice', bad)).error, /Chưa nối/);
  assert.match((await c.ask('voice', { to: idB, type: 'offer', sdp: '' })).error, /Chưa nối/);
  for (const p of [a, b, c]) await p.ask('leave');
  s.close();
});

test('Đại gia tính tiền kiếm thêm: vốn nhiều không được sẵn, người đã đạt trước đó không mất', t => {
  const daigia = u => tidy({ ...u, title: 'daigia' }).title, end = { won: true, solo: true, hotels: 0, regions: 0, classic: false };
  const u = starter();
  finishGame(u, { ...end, worth: 10_100, gain: 100 });
  assert.equal(daigia(u), null);
  finishGame(u, { ...end, worth: 900, gain: -9100 });
  assert.deepEqual([u.stats.gain, u.stats.best], [100, 10_100]);
  finishGame(u, { ...end, worth: 5000, gain: 3500 });
  assert.equal(daigia(u), 'daigia');

  const dir = mkdtempSync(join(tmpdir(), 'ctp-')), file = join(dir, 'cu.sqlite');
  t.after(() => rmSync(dir, { recursive: true }));
  let s = openStore(file);
  const ids = [5000, 4999, 0].map(best => { const { uid } = s.guest(); s.change(uid, x => { x.stats.best = best; delete x.stats.gain; }); return uid; });
  assert.deepEqual(ids.map(id => daigia(s.get(id))), ['daigia', null, null]); // hồ sơ cũ gửi từ trình duyệt
  s.close();
  s = openStore(file);
  assert.deepEqual(ids.map(id => s.get(id).stats.gain), [3500, 3499, 0]);
  s.close();
});

test('hồ sơ có từ trước khi có bạn bè được cấp mã riêng, xu và đồ giữ nguyên', t => {
  const dir = mkdtempSync(join(tmpdir(), 'ctp-')), file = join(dir, 'cu.sqlite');
  t.after(() => rmSync(dir, { recursive: true }));
  let s = openStore(file);
  const ids = [s.guest().uid, s.guest().uid];
  for (const id of ids) s.change(id, u => { u.coins = 77; delete u.ma; delete u.friends; });
  s.close();
  s = openStore(file);
  const [a, b] = ids.map(id => s.get(id));
  assert.deepEqual([a.friends, a.coins, tidy(a).ma], [[], 77, a.ma]);
  assert.notEqual(a.ma, b.ma);
  s.close();
  s = openStore(file); // mở lại thì mã không đổi
  assert.equal(s.get(ids[0]).ma, a.ma);
  s.close();
});

test('tiếng intro khớp lúc từng chữ chạm đất, và im khi tắt tiếng hoặc màn đã kéo lên', async () => {
  const css = readFileSync(new URL('./public/style.css', import.meta.url), 'utf8');
  const [, dur, delay, gap] = css.match(/\.studio b\{[^}]*animation:drop ([\d.]+)s calc\(([\d.]+)s \+ var\(--i\)\*([\d.]+)s\)/), [, hit] = css.match(/@keyframes drop\{.*?(\d+)%\{transform:translateY\(0\)/);
  const starts = [], node = () => new Proxy(() => {}, { get: (_, k) => (k === 'start' ? t => starts.push(+t.toFixed(3)) : k === 'getChannelData' ? () => [] : k === 'then' ? undefined : node()), set: () => true, apply: () => node() });
  const saved = Object.fromEntries(['window', 'document', 'localStorage', 'AudioContext'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const set = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  class Fake { state = 'running'; currentTime = 0; sampleRate = 100; resume() { return Promise.resolve(); } }
  for (const k of ['createDynamicsCompressor', 'createGain', 'createStereoPanner', 'createDelay', 'createPeriodicWave', 'createBuffer', 'createOscillator', 'createBiquadFilter', 'createBufferSource']) Fake.prototype[k] = node;
  set('AudioContext', Fake); set('window', globalThis); set('localStorage', { getItem: () => null, setItem() {} }); set('document', { addEventListener() {}, hidden: false });
  try {
    const sound = await import('./public/sound.js');
    await sound.intro(() => 0);
    for (let i = 0; i < 8; i++) assert.ok(starts.some(t => Math.abs(t - 0.02 - (+delay + i * gap + dur * hit / 100)) < 0.02), `chữ thứ ${i + 1} không có tiếng`);
    starts.length = 0; await sound.intro(() => 1.5);
    assert.ok(starts.length > 5 && Math.min(...starts) < 0.1, 'bấm bỏ qua thì tới thẳng đoạn ong đậu');
    starts.length = 0; await sound.intro(() => Infinity); assert.equal(starts.length, 0);
    sound.setMuted(true); await sound.intro(() => 0); assert.equal(starts.length, 0);
  } finally { for (const [k, d] of Object.entries(saved)) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k]; }
});

test('lên cấp và mở danh hiệu được thưởng đúng một lần', () => {
  const u = starter(), end = { won: false, solo: true, worth: 0, gain: 0, hotels: 0, regions: 0, classic: false };
  const got = Array.from({ length: 6 }, () => finishGame(u, end));
  assert.deepEqual(got.map(r => [r.xu, r.level, r.titles.length]), [[30, null, 0], [30, null, 0], [30, null, 0], [30 + LEVEL_COINS, 2, 0], [30 + TITLE_COINS, null, 1], [30, null, 0]]);
  assert.deepEqual([{}, { won: true }, { solo: true }, { won: true, solo: true }, { solo: true, duel: true }, { won: true, solo: true, duel: true }, { duel: true }].map(reward), [60, 120, 30, 60, 15, 30, 60]);
});

test('xu cuối ván: phá sản sớm được trả ngay, bỏ ván thì không, rủ người vào cho có mặt không được giá bạn bè', async () => {
  async function play(bots, script) { // An mở phòng, Bình vào chơi cùng, thêm bots máy
    const s = openStore(':memory:'), { rooms, connect } = openRooms(s);
    const plug = () => {
      const on = {}, { uid } = s.guest(), socket = { data: { uid }, on: (e, fn) => { on[e] = fn; }, emit() {} };
      connect(socket);
      return { ask: (e, d) => new Promise(done => on[e](d, done)), xu: () => s.get(uid).coins - 600 - TITLE_COINS * s.get(uid).stats.wins, games: () => s.get(uid).stats.games }; // thắng ván đầu thì mở danh hiệu Phú hộ
    };
    const a = plug(), b = plug(), { code } = await a.ask('create', { name: 'An' });
    await b.ask('join', { code, name: 'Bình' });
    for (let i = 0; i < bots; i++) await a.ask('bot');
    await a.ask('start');
    const g = rooms.get(code).game, end = () => { for (const p of g.players) if (p.bot && !p.dead) act(g, p.id, 'quit'); return a.ask('settings'); };
    await script({ a, b, g, end, bust: name => { const p = g.players.find(p => p.name === name); Object.assign(g, { turn: g.players.indexOf(p), phase: 'debt', debt: { to: null, amount: 1 } }); return (name === 'An' ? a : b).ask('act', { type: 'quit' }); } });
    const out = [a.xu(), a.games(), b.xu(), b.games()];
    for (const p of [a, b]) await p.ask('leave');
    s.close();
    return out;
  }
  assert.deepEqual(await play(2, async ({ b, g, end, bust }) => { g.round = 7; await bust('Bình'); assert.equal(b.xu(), 60); await b.ask('leave'); await end(); }), [120, 1, 60, 1]);
  assert.deepEqual(await play(2, async ({ g, end, bust }) => { g.round = 7; await bust('Bình'); await end(); await end(); }), [120, 1, 60, 1]); // ngồi lại tới hết cũng chỉ một lần
  assert.deepEqual(await play(2, async ({ a, b, g, end }) => { // hết giờ lúc trả nợ rồi phá sản
    Object.assign(g, { round: 7, turn: g.players.findIndex(p => p.name === 'Bình'), phase: 'debt', debt: { to: null, amount: 99_999 } });
    timeout(g); await a.ask('settings'); assert.equal(b.xu(), 60); await end();
  }), [120, 1, 60, 1]);
  assert.deepEqual(await play(0, async ({ b, g }) => { g.round = 5; await b.ask('leave'); }), [30, 1, 0, 0]);
  assert.deepEqual(await play(0, async ({ b, g }) => { g.round = 12; await b.ask('leave'); }), [120, 1, 0, 0]); // chơi cùng đủ lâu rồi mới bỏ thì người ở lại không thiệt
  assert.deepEqual(await play(2, async ({ b, g, end }) => { await b.ask('leave'); g.round = 12; await end(); }), [60, 1, 0, 0]);
  assert.deepEqual(await play(0, async ({ b, g }) => { g.round = 4; await b.ask('leave'); }), [0, 0, 0, 0]);
  assert.deepEqual(await play(2, async ({ g, end }) => { // Bình treo máy từ đầu
    const p = g.players.find(p => p.name === 'Bình');
    g.turn = g.players.indexOf(p); timeout(g);
    Object.assign(p, { dead: true }); g.round = 12;
    await end();
  }), [60, 1, 0, 0]);
});

test('gộp hồ sơ khi hai máy cùng mở một tài khoản', () => {
  const end = { won: true, solo: false, worth: 900, gain: 100, hotels: 1, regions: 0, classic: false };
  const base = { ...tidy(starter()), name: 'Tí', friends: [{ ma: starter().ma, name: 'Cũ', figure: 'voi' }] }, two = fn => { const u = structuredClone(base); fn(u); return u; };
  assert.deepEqual(merge(base, base, base), base);
  const mine = two(u => { claim(u, 'login'); wear(u, 'dieu', true); wear(u, 'cuu', true); u.friends = []; });
  const theirs = two(u => { claim(u, 'login'); wear(u, 'dieu', true); finishGame(u, end); });
  assert.deepEqual([merge(base, mine, base), merge(base, base, theirs)], [tidy(mine), theirs]);
  const u = merge(base, mine, theirs);
  assert.equal(u.coins, 600 + 100 + 120 + TITLE_COINS - itemOf('dieu').price - itemOf('cuu').price); // điểm danh và mua diều ở cả hai máy chỉ tính một lần
  assert.deepEqual([u.owned.sort(), u.stats.games, u.daily.games, u.daily.got, u.streak.n, u.gear.figure, u.friends], [['cuu', 'dieu'], 1, 1, ['login'], 1, 'cuu', []]);
});

test('sửa thẳng số xu thì bị kéo về mức kiếm được, người chơi thật chăm nhất không mất xu nào', () => {
  assert.ok(tidy({ ...starter(), coins: 999_999 }).coins < 20_000);
  assert.equal(tidy({ ...starter(), coins: 999_999, owned: ITEMS.map(i => i.id) }).coins, 0);
  const u = starter(), end = { won: true, solo: false, worth: 9000, gain: 9000, hotels: 9, regions: 3, classic: true };
  for (let i = 0; i < 40; i++) finishGame(u, { ...end, classic: i % 2 > 0 });
  for (const m of missions(u)) assert.equal(claim(u, m.id), null);
  assert.equal(tidy(u).coins, u.coins);
  assert.equal(wear(u, 'rong', true), null);
  assert.equal(tidy(u).coins, u.coins);
  const lucky = starter(); // ván nào cũng phá sản mà cược trúng mức cao nhất
  for (let i = 0; i < 400; i++) lucky.coins += finishGame(lucky, { ...end, won: false }) && GUESS_BETS.at(-1) * (GUESS_RATE - 1);
  assert.equal(tidy(lucky).coins, lucky.coins);
});

test('phòng chứa sáu người, mỗi người một màu, người thứ bảy bị chặn; chơi nhanh với máy vẫn bốn người', async () => {
  const s = openStore(':memory:'), { rooms, connect } = openRooms(s), { TEAM } = await import('./public/paint.js');
  const plug = () => {
    const on = {}, { uid } = s.guest();
    connect({ data: { uid }, on: (e, fn) => { on[e] = fn; }, emit() {} });
    return (e, d) => new Promise(done => on[e](d, done));
  };
  const all = Array.from({ length: MAX_PLAYERS + 1 }, plug), { code } = await all[0]('create', { name: 'An' });
  for (const ask of all.slice(1, -1)) assert.ok((await ask('join', { name: 'Bạn', code })).ok);
  assert.match((await all.at(-1)('join', { name: 'Trễ', code })).error, /đủ người/);
  const { players } = rooms.get(code);
  assert.deepEqual([MAX_PLAYERS, players.length, new Set(players.map(p => TEAM[p.token])).size, players.every(p => TEAM[p.token])], [6, 6, 6, true]);
  assert.ok((await all[0]('start')).ok);
  const solo = await all.at(-1)('create', { name: 'Trễ', bots: true });
  assert.equal(rooms.get(solo.code).players.length, 4);
  for (const ask of all) await ask('leave');
  s.close();
});

test('phá sản thì được đặt cược xu thật ai thắng một lần, thắng nhận gấp đôi, thua mất tiền cược', async () => {
  const s = openStore(':memory:'), { rooms, connect } = openRooms(s);
  const plug = () => {
    const on = {}, { uid } = s.guest();
    connect({ data: { uid }, on: (e, fn) => { on[e] = fn; }, emit() {} });
    const ask = (e, d) => new Promise(done => on[e](d, done));
    return { uid, ask, act: (type, data) => ask('act', { type, data }), xu: () => s.get(uid).coins - 600 };
  };
  const bust = (p, g, id) => { Object.assign(g, { turn: g.players.findIndex(x => x.id === id), phase: 'debt', debt: { to: null, amount: 99_999 } }); return p.act('quit'); }; // phá sản thật, không phải tự bỏ ván
  const [a, b, c, d] = [plug(), plug(), plug(), plug()], { code, id: idA } = await a.ask('create', { name: 'An' });
  const [idB, idC, idD] = [(await b.ask('join', { name: 'Bình', code })).id, (await c.ask('join', { name: 'Chi', code })).id, (await d.ask('join', { name: 'Dũng', code })).id];
  await a.ask('start');
  const g = rooms.get(code).game;
  g.round = TOGETHER;
  assert.match((await a.act('guess', { id: idD, amount: GUESS_BETS[0] })).error, /[Pp]há sản/); // còn chơi thì chưa được đặt cược
  await bust(a, g, idA);
  assert.equal(a.xu(), 60); // thưởng phá sản sớm
  for (const bad of [undefined, 0, -20, 35, 999]) assert.match((await a.act('guess', { id: idD, amount: bad })).error, /mức cược/);
  for (const id of [idA, 'x', undefined]) assert.match((await a.act('guess', { id, amount: 50 })).error, /còn trong ván/);
  assert.equal(a.xu(), 60); // lỗi thì không mất xu
  s.change(a.uid, u => { u.coins = 30; });
  assert.match((await a.act('guess', { id: idD, amount: 50 })).error, /không đủ 50 xu/);
  assert.equal(s.get(a.uid).coins, 30);
  s.change(a.uid, u => { u.coins = 660; });
  assert.ok((await a.act('guess', { id: idD, amount: 100 })).ok);
  assert.equal(a.xu(), 60 - 100); // đặt là trừ xu thật ngay
  assert.match((await a.act('guess', { id: idC, amount: 20 })).error, /đã đặt cược/);
  assert.match((await a.act('roll')).error, /không còn trong ván/);
  await bust(b, g, idB);
  assert.ok((await b.act('guess', { id: idC, amount: 50 })).ok);
  assert.equal(b.xu(), 60 - 50);
  await bust(c, g, idC);
  assert.equal(g.winner.id, idD);
  await a.ask('settings'); // phòng báo lại lần nữa cũng không cộng thêm
  assert.deepEqual([a, b, c, d].map(p => p.xu()), [60 + 100 * (GUESS_RATE - 1), 60 - 50, 60, 120 + TITLE_COINS]);
  assert.deepEqual([idA, idB].map(id => g.bets[id]), [{ amount: 100, won: true, back: false, payout: 100 * GUESS_RATE }, { amount: 50, won: false, back: false, payout: 0 }]);
  for (const p of [a, b, c, d]) await p.ask('leave');

  // Thông đồng: tự bỏ ván thì không được cược, có người bỏ ván hoặc bỏ máy sau lúc đặt thì trả lại tiền
  for (const trick of ['bỏ ván', 'rời phòng', 'bỏ máy', 'bỏ máy rồi phá sản']) {
    const [e, f, h] = [plug(), plug(), plug()], { code, id: idE } = await e.ask('create', { name: 'Em' });
    const idF = (await f.ask('join', { name: 'Phương', code })).id, idH = (await h.ask('join', { name: 'Huy', code })).id;
    await e.ask('start');
    const g = rooms.get(code).game, turn = id => g.players.findIndex(p => p.id === id);
    await bust(e, g, idE);
    assert.match((await e.act('guess', { id: idF, amount: 200 })).error, /Từ vòng 5/);
    g.round = MIN_ROUNDS;
    assert.ok((await e.act('guess', { id: idF, amount: 200 })).ok);
    const { coins } = s.get(e.uid);
    if (trick === 'bỏ ván') { await h.act('quit'); assert.match((await h.act('guess', { id: idF, amount: 20 })).error, /kết thúc/); }
    if (trick === 'rời phòng') await h.ask('leave');
    if (trick.startsWith('bỏ máy')) { Object.assign(g, { turn: turn(idH), phase: 'roll' }); timeout(g); }
    if (trick === 'bỏ máy') { Object.assign(g, { turn: turn(idF), phase: 'end', round: g.settings.rounds, endsAt: 1 }); await f.act('end'); }
    if (trick === 'bỏ máy rồi phá sản') { Object.assign(g, { turn: turn(idH), phase: 'debt', debt: { to: null, amount: 99_999 } }); timeout(g); await e.ask('settings'); }
    assert.equal(g.phase, 'over', trick);
    assert.deepEqual([g.bets[idE], s.get(e.uid).coins - coins], [{ amount: 200, won: false, back: true, payout: 200 }, 200], trick);
    for (const p of [e, f, h]) await p.ask('leave');
  }
  const [k, l, m] = [plug(), plug(), plug()], r3 = await k.ask('create', { name: 'Kim' }), idL = (await l.ask('join', { name: 'Lan', code: r3.code })).id;
  await m.ask('join', { name: 'Mai', code: r3.code });
  await k.ask('start');
  rooms.get(r3.code).game.round = TOGETHER;
  await k.act('quit');
  assert.match((await k.act('guess', { id: idL, amount: 200 })).error, /Tự bỏ ván/);
  for (const p of [k, l, m]) await p.ask('leave');
  s.close();
});

test('mấy quân đứng chung một ô cũng không chồng lên nhau, không lọt ra ngoài ô', async () => {
  const { foot, center, size } = await import('./public/paint.js');
  for (let i = 0; i < 40; i++) for (const jailed of i === 10 ? [false, true] : [false]) for (let count = 1; count <= MAX_PLAYERS; count++) {
    const [cx, cz] = center(i), [w, d] = size(i), at = Array.from({ length: count }, (_, n) => foot(i, n, count, jailed));
    for (const [n, [x, z]] of at.entries()) {
      assert.ok(Math.abs(x - cx) < w / 2 && Math.abs(z - cz) < d / 2, `ô ${i}, quân ${n + 1}/${count} ra ngoài ô`);
      for (const [px, pz] of at.slice(0, n)) assert.ok(Math.hypot(x - px, z - pz) > 0.49, `ô ${i}, ${count} quân đứng chồng nhau`);
    }
  }
});
