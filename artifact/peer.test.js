import test from 'node:test';
import assert from 'node:assert/strict';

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
  constructor(id) {
    super(); this.id = id;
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
