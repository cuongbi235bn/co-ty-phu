import test from 'node:test';
import assert from 'node:assert/strict';
import { BlobPreconditionFailedError } from '@vercel/blob';
import { starter, tidy, claim, ITEMS } from '../public/shop.js';
import { open as openAccounts } from '../api/account.js';

test('hồ sơ lạ được lọc sạch', () => {
  for (const bad of [null, 5, 'x', [], { owned: 'vuongmien', gear: null, stats: 7, daily: [] }]) assert.equal(tidy(bad).coins >= 0, true);
  const u = tidy({ name: 'x'.repeat(99), coins: -5, owned: ['__proto__', 'dieu'], gear: { figure: 'rong', hat: 'dieu', back: 'dieu' }, stats: { games: 1e300, wins: '9' }, title: 'typhu', daily: { got: ['login', 'hack'] }, la: 1 });
  assert.deepEqual([u.name.length, u.coins, u.owned, u.gear.back, u.gear.hat, u.stats.games, u.stats.wins, u.title, u.daily.got, 'la' in u], [14, 0, ['dieu'], 'dieu', 'goc', 0, 0, null, ['login'], false]);
  assert.notEqual(u.gear.figure, 'rong');
  const ban = { ma: starter().ma, name: 'Bình', figure: 'voi' };
  assert.deepEqual(tidy({ friends: [ban, { ...ban, ma: '../x' }, { ...ban, figure: 'dieu' }, { ...ban, name: 5 }, null, { ...ban, name: 'y'.repeat(99), la: 1 }] }).friends, [ban, { ...ban, name: 'y'.repeat(14) }]);
  const full = tidy({ ...starter(), owned: ITEMS.map(i => i.id), friends: Array(99).fill({ ...ban, name: 'Ỷ'.repeat(14) }) });
  assert.ok(full.friends.length === 50 && JSON.stringify(full).length < 9000); // api/account.js nhận tối đa 10.000 ký tự
  const mine = { ...starter(), name: 'Tí', coins: 340, owned: ['cua'], friends: [ban] };
  assert.deepEqual(tidy(mine), mine);
});

// Đường truyền giả: ai vào cùng tên phòng thì nghe nhau, mỗi tin tối đa 4 KB, cứ 7 tin thì rơi 1.
const air = new Map();
let sent = 0, biggest = 0;
function claudeOf(peer, more) {
  const join = async name => {
    const room = air.get(name) ?? air.set(name, new Map()).get(name), on = [], watch = [];
    const peers = () => [...room.values()].map(x => ({ peer: x.peer, sameTab: x.peer === peer, isMe: x.peer === peer, by: x.peer, presence: x.presence }));
    const it = { peer, presence: {}, on, tell: change => watch.forEach(fn => fn({ joined: [], left: [], ...change, peers: peers() })), peers };
    const all = change => setTimeout(() => room.forEach(x => x.tell(change)));
    room.set(peer, it); all({});
    return {
      peers,
      async emit(topic, data) {
        const size = new TextEncoder().encode(JSON.stringify(data)).length;
        biggest = Math.max(biggest, size);
        assert.ok(size <= 4096);
        if (++sent % 7 === 0) return;
        const text = JSON.stringify(data);
        room.forEach(x => setTimeout(() => x.on.forEach(([t, fn]) => t === topic && fn({ peer, sameTab: x.peer === peer, isMe: x.peer === peer, by: peer, data: JSON.parse(text) }))));
      },
      on: (topic, fn) => on.push([topic, fn]),
      async presence(p) { Object.assign(it.presence, p); all({}); },
      onPeers: fn => { watch.push(fn); setTimeout(() => fn({ peers: peers(), joined: peers(), left: [] })); },
      async leave() { room.delete(peer); all({ left: [{ peer }] }); },
    };
  };
  return { use: async name => (name === 'room' ? { join, onConnection: fn => setTimeout(() => fn(true)) } : more?.[name] ?? null) };
}
globalThis.document = { body: { dataset: {} }, addEventListener: (ev, fn) => { document.leave = fn; } };
async function open(name, more) {
  globalThis.claude = claudeOf(name, more);
  await import(`./net.js?${name}`);
  const s = globalThis.io(), p = { ask: (ev, d = {}) => new Promise(r => s.emit(ev, d, r)), log: [] };
  s.on('me', ({ user }) => { p.me = user; });
  s.on('state', x => { p.state = x; });
  for (const ev of ['invite', 'voice']) s.on(ev, x => { p[ev] = x; });
  for (const ev of ['connect', 'disconnect', 'replaced']) s.on(ev, () => p.log.push(ev));
  await until(() => p.log.includes('connect'));
  return p;
}
async function until(ok, ms = 12000) {
  for (const end = Date.now() + ms; !ok();) { if (Date.now() > end) throw new Error(`Hết giờ chờ ${ok}`); await new Promise(r => setTimeout(r, 20)); }
}

function browser(t) { // localStorage giả, trả về để đổi máy hoặc xem bên trong
  const kept = new Map(), before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } });
  t.after(() => { delete globalThis.localStorage; if (before) Object.defineProperty(globalThis, 'localStorage', before); });
  return kept;
}
function shelf() { // Vercel Blob giả: không cho tạo đè, đọc thì trả etag dạng W/"1" còn lúc ghi chỉ nhận "1", y như kho thật
  const files = new Map();
  let n = 0;
  return {
    files, writes: 0,
    async get(path, { access, useCache }) {
      assert.deepEqual([access, useCache], ['private', false]);
      const f = files.get(path);
      return f ? { stream: f.text, blob: { etag: `W/${f.etag}` } } : null;
    },
    async put(path, text, { access, ifMatch, allowOverwrite }) {
      assert.equal(access, 'private');
      await this.before?.();
      if (ifMatch ? files.get(path)?.etag !== ifMatch : allowOverwrite !== false || files.has(path)) throw ifMatch ? new BlobPreconditionFailedError() : new Error('This blob already exists');
      this.writes++;
      files.set(path, { text, etag: `"${++n}"` });
    },
  };
}
const asker = blob => { const run = openAccounts(blob); return async (act, data, ip = '1.1.1.1') => { const r = await run(new Request('http://x/api/account', { method: 'POST', headers: { 'x-real-ip': ip }, body: JSON.stringify({ act, ...data }) })); return { status: r.status, ...await r.json() }; }; };

test('API tài khoản: đăng ký, đăng nhập, lưu, và những chỗ phải từ chối', async () => {
  const blob = shelf(), ask = asker(blob), password = 'matkhau123', who = { login: 'Minh.Anh', password, name: ' Tí ', user: { ...starter(), coins: 340, la: 1 } };
  assert.match((await ask('register', { ...who, login: '../x' })).error, /3 tới 20/);
  assert.match((await ask('register', { ...who, password: 'ngan' })).error, /8 ký tự/);
  assert.match((await ask('register', { ...who, name: ' ' })).error, /Nhập tên/);
  assert.equal(blob.files.size, 0);
  const a = await ask('register', who);
  assert.deepEqual([a.status, a.user.name, a.user.coins, 'la' in a.user, Object.keys(a).sort().join()], [200, 'Tí', 340, false, 'at,status,token,user']); // không lộ muối, băm và khóa
  assert.deepEqual([...blob.files.keys()], ['tai-khoan/minh.anh.json']);
  assert.ok(!blob.files.get('tai-khoan/minh.anh.json').text.includes(password));
  assert.match((await ask('register', who)).error, /có người dùng/);
  assert.match((await ask('login', { login: 'minh.anh', password: 'sai-mat-khau' })).error, /Sai tên/);
  assert.match((await ask('login', { login: 'khong.co', password })).error, /Sai tên/);
  const writes = blob.writes, b = await ask('login', { login: 'MINH.ANH', password });
  assert.deepEqual([b.user.coins, (await ask('open', { token: b.token })).user.name, blob.writes], [340, 'Tí', writes]); // vào lại không tốn lượt ghi
  const [login, until, mark] = b.token.split(':');
  for (const token of [null, '', 'x', `${login}:${until}:${'0'.repeat(64)}`, `${login}:${+until + 1}:${mark}`, `${login}:1:${mark}`, `khong.co:${until}:${mark}`]) assert.equal((await ask('save', { token, at: 1, user: starter() })).status, 401);
  const played = { ...a.user, stats: { ...a.user.stats, games: 3 } };
  assert.equal((await ask('save', { token: a.token, at: Date.now(), user: played })).user, undefined);
  assert.equal((await ask('save', { token: b.token, at: Date.now() + 1e9, user: a.user })).user.stats.games, 3); // máy chơi ít ván hơn không được ghi đè
  const seenAt = (await ask('open', { token: a.token })).at, richer = { ...played, coins: 700 }, first = await ask('save', { token: a.token, at: 1, from: seenAt, user: richer });
  assert.ok(first.at > seenAt && !first.user);
  assert.equal((await ask('save', { token: b.token, at: Date.now() + 1e9, from: seenAt, user: { ...played, stats: { ...played.stats, games: 9 } } })).user.coins, 700); // dựa vào bản cũ thì không được đè, dù giờ mới hơn và nhiều ván hơn
  let clash = 1;
  blob.before = async () => { if (clash) { clash = 0; await ask('save', { token: b.token, at: Date.now(), user: { ...played, stats: { ...played.stats, games: 5 } } }); } }; // máy kia ghi chen vào giữa
  assert.equal((await ask('save', { token: a.token, at: Date.now(), user: { ...played, stats: { ...played.stats, games: 4 } } })).user.stats.games, 5);
  blob.before = null;
  const two = await Promise.all(['A', 'B'].map(name => ask('register', { ...who, login: 'trung.ten', name }, '2.2.2.2'))); // cùng tên cùng lúc thì chỉ một người được
  assert.deepEqual(two.map(r => r.status).sort(), [200, 400]);
  assert.equal((await ask('login', { login: 'trung.ten', password })).user.name, two.find(r => r.user).user.name);
  assert.equal((await ask('constructor')).status, 400);
  let last;
  for (let i = 0; i < 21; i++) last = await ask('login', { login: 'x' }, '3.3.3.3');
  assert.match(last.error, /nhiều lần/);
});

test('bản Vercel: đăng ký giữ đồ, đăng xuất về hồ sơ khách, sang máy khác vẫn còn', async t => {
  const blob = shelf(), run = openAccounts(blob), phone = browser(t), { fetch } = globalThis;
  let offline = false;
  globalThis.fetch = async (url, init) => { if (offline) throw new TypeError('mất mạng'); return run(new Request(new URL(url, 'http://x'), init)); };
  t.after(() => { globalThis.fetch = fetch; delete globalThis.accounts; });
  const saved = () => JSON.parse(blob.files.get('tai-khoan/minh.json').text).user, start = async name => { await import(`./account.js?${name}`); return open(name); };
  const a = await start('v1');
  assert.deepEqual([a.me.login, 'gate' in a.me, a.me.coins], [null, false, 600]); // không có gate thì cổng hiện ô mật khẩu
  await a.ask('claim', { id: 'login' });
  const coins = a.me.coins;
  assert.ok(coins > 600);
  assert.match((await a.ask('login', { login: 'minh', password: 'matkhau123' })).error, /Sai tên/);
  assert.ok((await a.ask('register', { login: 'minh', password: 'matkhau123', name: 'Minh' })).ok);
  await until(() => a.me.login);
  assert.deepEqual([a.me.login, a.me.name, a.me.coins, saved().coins], ['minh', 'Minh', coins, coins]);
  assert.ok((await a.ask('buy', { id: 'dieu' })).ok);
  assert.ok((await a.ask('logout')).ok); // chưa tới giờ gộp mà đăng xuất thì vẫn lưu kịp
  await until(() => !a.me.login && saved().owned.includes('dieu'));
  assert.deepEqual([a.me.name, a.me.coins, a.me.owned], ['', 600, []]);
  const old = new Map(phone);
  phone.clear(); // máy khác
  const b = await start('v2');
  assert.ok((await b.ask('login', { login: 'minh', password: 'matkhau123' })).ok);
  await until(() => b.me.login);
  assert.deepEqual([b.me.name, b.me.owned], ['Minh', ['dieu']]);
  assert.ok(![...old, ...phone].some(([, v]) => v.includes('matkhau123')));
  const { writes } = blob;
  const c = await start('v3'); // tải lại trang thì vẫn đang đăng nhập, không ghi gì
  assert.deepEqual([c.me.login, c.me.owned, blob.writes], ['minh', ['dieu'], writes]);
  await c.ask('wear', { id: 'khong' });
  document.hidden = true;
  document.leave(); // rời trang thì lưu ngay
  await until(() => saved().gear.back === 'khong');
  offline = true;
  const d = await start('v4'); // rớt mạng thì vẫn là tài khoản đó, bằng bản trên trình duyệt
  assert.deepEqual([d.me.login, d.me.owned], ['minh', ['dieu']]);
  assert.match((await a.ask('login', { login: 'minh', password: 'matkhau123' })).error, /kiểm tra mạng/);
  offline = false;
  phone.set('ctp-the', 'minh:9999999999999:' + '0'.repeat(64)); // phiên hỏng thì về khách
  const e = await start('v5');
  assert.deepEqual([e.me.login, e.me.owned, phone.get('ctp-the')], [null, [], '']);
});

test('bản Vercel: hai máy cùng mở một tài khoản thì gộp lại, rớt mạng lúc vừa lưu xong thì không cộng hai lần', async t => {
  const blob = shelf(), run = openAccounts(blob), { fetch } = globalThis;
  browser(t);
  let lose = 0;
  globalThis.fetch = async (url, init) => { const r = await run(new Request(new URL(url, 'http://x'), init)); if (lose) { lose--; throw new TypeError('mất mạng'); } return r; };
  t.after(() => { globalThis.fetch = fetch; delete globalThis.accounts; });
  const start = async name => { await import(`./account.js?${name}`); const p = await open(name); p.flush = document.leave; return p; };
  const saved = () => JSON.parse(blob.files.get('tai-khoan/hai.may.json').text).user, wrote = async p => { const { writes } = blob; document.hidden = true; await until(() => { p.flush(); return blob.writes > writes; }); };
  const a = await start('m1');
  assert.ok((await a.ask('register', { login: 'hai.may', password: 'matkhau123', name: 'Tí' })).ok);
  const b = await start('m2');
  await until(() => a.me.login && b.me.login);
  await a.ask('claim', { id: 'login' });
  await a.ask('buy', { id: 'cuu' });
  await wrote(a);
  assert.deepEqual([saved().coins, saved().owned], [350, ['cuu']]);
  await b.ask('claim', { id: 'login' }); // trang này mở từ trước nên chưa biết máy kia đã điểm danh
  await b.ask('buy', { id: 'dieu' });
  await wrote(b);
  await until(() => b.me.owned.length === 2);
  assert.deepEqual([b.me.coins, saved().coins, saved().owned.sort(), saved().streak.n], [120, 120, ['cuu', 'dieu'], 1]);
  lose = 1;
  await b.ask('wear', { id: 'khong' });
  await wrote(b); // kho đã ghi mà máy không nhận được trả lời
  await until(() => !lose);
  await b.ask('wear', { id: 'trau' });
  await wrote(b);
  await until(() => saved().gear.figure === 'trau');
  assert.deepEqual([b.me.coins, saved().coins, saved().gear.back], [120, 120, 'khong']);
});

test('hồ sơ khách: quà hôm trước quên nhận được cộng lúc mở game', async t => {
  const kept = browser(t), u = starter();
  claim(u, 'login');
  Object.assign(u.daily, { day: u.daily.day - 1, games: 3, wins: 1 });
  kept.set('ctp-hoso', JSON.stringify({ at: 1, user: u }));
  const a = await open('quen');
  await until(() => a.me.coins === 700 + 40 + 60 + 80);
  assert.equal(JSON.parse(kept.get('ctp-hoso')).user.coins, 880);
});

test('đăng nhập bằng Claude: đăng xuất thì về hồ sơ khách, hai hồ sơ không lẫn nhau', async t => {
  const path = 'data/users/u1/hoso', docs = new Map([[path, { at: 1, user: { ...starter(), name: 'Tí', coins: 340 } }]]);
  browser(t);
  const db = { doc: p => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p), metadata: {} }), set: async d => { docs.set(p, d); } }) };
  const a = await open('claude', { db, user: { id: async () => 'u1' } });
  await until(() => a.me?.login === 'Claude');
  assert.deepEqual([a.me.name, a.me.coins], ['Tí', 340]);
  assert.ok((await a.ask('logout')).ok);
  await until(() => !a.me.login);
  assert.deepEqual([a.me.gate, a.me.name, a.me.coins], ['claude', '', 600]);
  assert.ok((await a.ask('claim', { id: 'login' })).ok); // khách nhận quà thì tài khoản không đổi
  await until(() => a.me.coins > 600);
  const guest = a.me.coins;
  assert.equal(docs.get(path).user.coins, 340);
  assert.ok((await a.ask('login')).ok);
  await until(() => a.me.login);
  assert.deepEqual([a.me.name, a.me.coins], ['Tí', 340]);
  await a.ask('logout');
  await until(() => !a.me.login);
  assert.equal(a.me.coins, guest);
  docs.clear(); // tài khoản chưa có hồ sơ thì nhận luôn hồ sơ khách
  await a.ask('login');
  await until(() => docs.get(path)?.user.coins === guest);
  await a.ask('logout');
  await until(() => !a.me.login);
  assert.equal(a.me.coins, 600);
  assert.equal(docs.get(path).user.coins, guest);
});

test('hai trang chơi chung không cần server, tin rơi vẫn bù được', async () => {
  const a = await open('chu'), b = await open('khach');
  assert.match((await b.ask('join', { name: 'B', code: 'ZZZZZ' })).error, /Không thấy phòng/);
  const { code, id } = await a.ask('create', { name: 'An' });
  const seat = await b.ask('join', { name: 'Bình', code });
  assert.ok(seat.ok);
  await until(() => a.state?.players.length === 2 && b.state?.players.length === 2);
  assert.equal(b.me.name, 'Bình');
  assert.equal((await b.ask('start')).error, 'Chỉ chủ phòng làm được');
  assert.ok((await b.ask('buy', { id: 'domdom' })).ok); // mua ở phòng của bạn thì đồ về hồ sơ của mình
  await until(() => b.me.owned.includes('domdom'));
  assert.ok((await a.ask('voice', { to: seat.id, type: 'offer', sdp: 'v=0' })).ok);
  assert.ok((await b.ask('friend', { id })).ok && (await a.ask('friend', { id: seat.id })).ok);
  await until(() => a.me.friends[0]?.name === 'Bình' && b.me.friends[0]?.name === 'An');
  assert.ok((await a.ask('start')).ok);
  await until(() => a.state.game && b.state.game);
  assert.ok((await b.ask('chat', { text: '  chào   An ' })).ok); // lời nhắn đi qua đường truyền hay rơi tin
  await until(() => [a, b].every(p => p.state.chat.at(-1)?.text === 'chào An'));
  for (let n = 0; n < 6; n++) {
    const g = a.state.game, turn = g.players[g.turn].id, p = turn === id ? a : b, rolls = g.rolls;
    const move = { roll: 'roll', buy: 'pass', end: 'end' }[g.phase];
    if (!move) break;
    assert.ok((await p.ask('act', { type: move })).ok);
    await until(() => a.state.game !== g && JSON.stringify(b.state.game.log) === JSON.stringify(a.state.game.log));
    assert.ok(a.state.game.rolls >= rolls);
  }
  assert.ok((await b.ask('leave')).ok);
  await until(() => a.state.game.phase === 'over');
  assert.equal(a.state.game.winner.id, id);
  assert.ok((await a.ask('leave')).ok); // phòng đóng thì mọi đồng hồ cũng tắt
  assert.match((await b.ask('invite', { ma: a.me.ma })).error, /chưa vào phòng/);
  const { code: next } = await b.ask('create', { name: 'Bình' });
  assert.ok((await b.ask('invite', { ma: a.me.ma })).ok); // lần sau mời thẳng, không cần link
  await until(() => a.invite);
  assert.deepEqual(a.invite, { name: 'Bình', code: next });
  assert.ok((await a.ask('join', { name: 'An', code: next })).ok);
  assert.ok((await b.ask('voice', { to: (await until(() => b.state.players[1]), b.state.players[1].id), type: 'offer', sdp: 'v=0' })).ok);
  await a.ask('unfriend', { ma: b.me.ma });
  await until(() => !a.me.friends.length);
  await a.ask('leave');
  assert.match((await b.ask('invite', { ma: a.me.ma })).error, /chưa mở game/); // đã xóa bạn thì không gọi tới được nữa
  assert.ok((await b.ask('leave')).ok);
  assert.ok(biggest > 1200, 'phải có tin dài để thử việc cắt mẩu');
});
