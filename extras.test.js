import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, timeout, cleanSettings, RuleError } from './game.js';
import { decide } from './bot.js';
import { openStore } from './store.js';
import { openRooms } from './rooms.js';
import { BOARD, PRESETS, REGIONS, SETTINGS } from './public/board.js';
import { ITEMS, SLOTS, starter, wear, claim, missions, finishGame, level, itemOf } from './public/shop.js';
import { cutLine } from './public/ui.js';

const denied = (p, re) => assert.rejects(p, e => e instanceof RuleError && re.test(e.message));

const mixed = () => Object.fromEntries(Object.entries(SETTINGS).map(([k, { opts }]) => [k, opts[Math.floor(Math.random() * opts.length)][0]]));
for (const preset of ['nhanh', 'coDien', 'luật trộn']) {
  test(`4 máy chơi 60 ván ${preset} tới hết, không đi sai luật`, () => {
    for (let n = 0; n < 60; n++) {
      const g = newGame([0, 1, 2, 3].map(t => ({ id: `p${t}`, name: `P${t}`, token: t })), cleanSettings(PRESETS[preset] ?? { ...mixed(), rounds: 50 }));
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
  for (const i of ITEMS.filter(i => i.slot === 'figure')) assert.ok(REGIONS[i.region], `${i.id} thiếu miền nên không hiện trong cửa hàng`);
  assert.equal(itemOf(starter().gear.figure).price, 0);
});

test('quà ngày nhận một lần, sang ngày mới thì nhận lại', () => {
  const u = starter();
  assert.equal(claim(u, 'login'), null);
  assert.match(claim(u, 'login'), /nhận rồi/);
  assert.match(claim(u, 'win'), /Chưa làm xong/);
  const r = { solo: false, worth: 2000, hotels: 1, regions: 3, classic: true };
  assert.equal(finishGame(u, { ...r, won: true }), 120);
  assert.equal(finishGame(u, { ...r, won: false, solo: true }), 30);
  assert.equal(claim(u, 'win'), null);
  assert.equal(u.coins, 600 + 100 + 150 + 60);
  assert.deepEqual(u.stats, { games: 2, wins: 1, hotels: 2, best: 2000, quick: 0, classic: 1, regions: 1 });
  u.daily.day--;
  assert.deepEqual(missions(u).map(m => [m.count, m.got]), [[1, false], [0, false], [0, false], [0, false]]);
  assert.deepEqual(level({ games: 4, wins: 0 }), { level: 2, xp: 0, need: 250 });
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
