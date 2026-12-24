import test from 'node:test';
import assert from 'node:assert/strict';
import { starter, tidy } from '../public/shop.js';

test('hồ sơ lạ được lọc sạch', () => {
  for (const bad of [null, 5, 'x', [], { owned: 'vuongmien', gear: null, stats: 7, daily: [] }]) assert.equal(tidy(bad).coins >= 0, true);
  const u = tidy({ name: 'x'.repeat(99), coins: -5, owned: ['__proto__', 'dieu'], gear: { figure: 'rong', hat: 'dieu', back: 'dieu' }, stats: { games: 1e300, wins: '9' }, title: 'typhu', daily: { got: ['login', 'hack'] }, la: 1 });
  assert.deepEqual([u.name.length, u.coins, u.owned, u.gear.back, u.gear.hat, u.stats.games, u.stats.wins, u.title, u.daily.got, 'la' in u], [14, 0, ['dieu'], 'dieu', 'goc', 0, 0, null, ['login'], false]);
  assert.notEqual(u.gear.figure, 'rong');
  const mine = { ...starter(), name: 'Tí', coins: 340, owned: ['cua'] };
  assert.deepEqual(tidy(mine), mine);
});

// Đường truyền giả: ai vào cùng tên phòng thì nghe nhau, mỗi tin tối đa 4 KB, cứ 7 tin thì rơi 1.
const air = new Map();
let sent = 0, biggest = 0;
function claudeOf(peer) {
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
  return { use: async name => (name === 'room' ? { join, onConnection: fn => setTimeout(() => fn(true)) } : null) };
}
globalThis.document = { body: { dataset: {} } };
async function open(name) {
  globalThis.claude = claudeOf(name);
  await import(`./net.js?${name}`);
  const s = globalThis.io(), p = { ask: (ev, d = {}) => new Promise(r => s.emit(ev, d, r)), log: [] };
  s.on('me', ({ user }) => { p.me = user; });
  s.on('state', x => { p.state = x; });
  for (const ev of ['connect', 'disconnect', 'replaced']) s.on(ev, () => p.log.push(ev));
  await until(() => p.log.includes('connect'));
  return p;
}
async function until(ok, ms = 12000) {
  for (const end = Date.now() + ms; !ok();) { if (Date.now() > end) throw new Error(`Hết giờ chờ ${ok}`); await new Promise(r => setTimeout(r, 20)); }
}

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
  assert.ok(biggest > 1200, 'phải có tin dài để thử việc cắt mẩu');
});
