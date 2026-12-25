import test from 'node:test';
import assert from 'node:assert/strict';
import { GET } from '../api/turn.js';

// PeerJS giả: đủ để thử việc tìm chủ phòng, gửi tin hai chiều và nối lại.
const net = new Map(), later = fn => setTimeout(fn);
class Bus { #list = []; on(ev, fn) { this.#list.push([ev, fn]); } fire(ev, x) { this.#list.forEach(([e, fn]) => e === ev && fn(x)); } }
class Conn extends Bus {
  constructor(peer) { super(); this.peer = peer; }
  send(m) { const text = JSON.stringify(m); later(() => this.other.fire('data', JSON.parse(text))); }
  close() { if (this.shut) return; this.shut = true; this.open = false; later(() => this.fire('close')); this.other?.close(); }
}
globalThis.Peer = class extends Bus {
  conns = [];
  constructor(id, options) {
    super(); this.id = id; Peer.options = options;
    later(() => { if (net.has(id)) { this.fire('error', { type: 'unavailable-id' }); return this.destroy(); } net.set(id, this); this.open = true; this.fire('open'); });
  }
  connect(id) {
    const a = new Conn(id), host = net.get(id);
    if (!host) { later(() => this.fire('error', { type: 'peer-unavailable' })); return a; }
    const b = new Conn(this.id); a.other = b; b.other = a;
    this.conns.push(a); host.conns.push(b);
    later(() => { host.fire('connection', b); a.open = b.open = true; b.fire('open'); a.fire('open'); });
    return a;
  }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.open = false; if (net.get(this.id) === this) net.delete(this.id); this.conns.forEach(c => c.close()); this.fire('close'); }
};
globalThis.addEventListener = globalThis.removeEventListener = () => {};
await import('./peer.js');
const until = async ok => { for (const end = Date.now() + 8000; !ok();) { assert.ok(Date.now() < end, `hết giờ chờ ${ok}`); await new Promise(r => setTimeout(r, 10)); } };

test('khách tìm được chủ phòng, nhắn hai chiều, chủ phòng tải lại trang thì tự nối lại', async () => {
  const room = await globalThis.claude.use('room');
  const host = async got => { const h = await room.join('phong-abcde'); h.presence({ chu: true }); h.on('xin', m => got.push(m)); return h; };
  const heard = [], again = [], guest = await room.join('phong-abcde'), news = [], seen = [];
  guest.on('tin', m => news.push(m.data));
  guest.onPeers(({ peers }) => seen.push(peers.some(p => p.presence.chu && !p.sameTab)));
  await new Promise(r => setTimeout(r, 50)); // khách bấm link trước khi chủ phòng quay lại game
  const h1 = await host(heard);
  await until(() => seen.at(-1));
  await guest.emit('xin', { n: 1 }); await h1.emit('tin', 'chào');
  await until(() => heard.length && news.length);
  assert.equal(heard[0].peer, guest.peers().find(p => p.sameTab).peer); // chủ phòng gọi khách bằng đúng tên khách tự biết
  assert.deepEqual([heard[0].data, heard[0].isMe, news], [{ n: 1 }, false, ['chào']]);
  await h1.leave();
  await until(() => !seen.at(-1));
  const h2 = await host(again);
  await until(() => seen.at(-1));
  await guest.emit('xin', { n: 2 });
  await until(() => again.length);
  await guest.leave();
  await until(() => h2.peers().length === 1);
  await h2.leave();
});

test('có khóa TURN thì đi qua máy chủ trung chuyển; thiếu khóa, Cloudflare lỗi hay gần hết mức miễn phí thì nối thẳng', async t => {
  const { fetch } = globalThis, { error } = console, iceServers = [{ urls: ['turn:turn.cloudflare.com:3478'], username: 'u', credential: 'p' }];
  const env = { TURN_KEY_ID: 'ma', TURN_KEY_API_TOKEN: 'bi-mat', CF_ACCOUNT_ID: 'tk', CF_ANALYTICS_TOKEN: 'bi-mat-2' };
  const usage = groups => ({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: groups }] } }, errors: null }), sent = gb => usage([{ sum: { egressBytes: gb * 1e9 } }]);
  let status = 201, stats = usage([]), asked = [];
  t.after(() => { Object.assign(globalThis, { fetch }); console.error = error; for (const k in env) delete process.env[k]; });
  console.error = () => {};
  globalThis.fetch = async (url, init) => {
    if (url === '/api/turn') return GET(new Request('http://x/api/turn', { headers: { 'x-real-ip': '1.1.1.1' } }));
    asked.push([url, init.headers.Authorization]);
    if (!url.endsWith('/graphql')) return Response.json({ iceServers }, { status });
    assert.match(JSON.parse(init.body).query, /accountTag: "tk".*date_geq: "\d{4}-\d\d-\d\d", date_leq: "\d{4}-\d\d-\d\d"/);
    return Response.json(stats);
  };
  const options = async () => { Peer.options = null; const line = await (await globalThis.claude.use('room')).join('phong-turnx'); await until(() => Peer.options); await line.leave(); return Peer.options; };
  const relay = { config: { iceServers } }, direct = {};
  const { CF_ANALYTICS_TOKEN, ...missing } = env;
  Object.assign(process.env, missing);
  assert.deepEqual([await options(), asked], [direct, []]); // chưa đọc được lượng đã dùng thì chưa cấp
  Object.assign(process.env, { CF_ANALYTICS_TOKEN });
  assert.deepEqual(await options(), relay); // tháng chưa dùng gì
  assert.deepEqual(asked.sort(), [['https://api.cloudflare.com/client/v4/graphql', 'Bearer bi-mat-2'], ['https://rtc.live.cloudflare.com/v1/turn/keys/ma/credentials/generate-ice-servers', 'Bearer bi-mat']]);
  assert.ok(!(await (await globalThis.fetch('/api/turn')).text()).includes('bi-mat'));
  for (const [it, want] of [[sent(899), relay], [sent(900), direct], [sent(5000), direct], [{ data: null, errors: [{ message: 'not authorized' }] }, direct], [{ data: { viewer: { accounts: [] } } }, direct]]) {
    stats = it;
    assert.deepEqual(await options(), want, JSON.stringify(it));
  }
  stats = sent(1);
  status = 500;
  assert.deepEqual(await options(), direct);
});
