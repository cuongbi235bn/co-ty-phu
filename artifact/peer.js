// Bản web: dựng claude.use('room') bằng PeerJS để net.js chạy y như trên artifact, người chơi không cần tài khoản.
// Chủ phòng giữ một địa chỉ cố định theo mã phòng, mỗi khách nối thẳng tới đó.
// shortcut: hai máy tìm nhau qua máy chủ miễn phí của PeerJS, nó sập thì không vào phòng được. Đông người chơi thì tự dựng peerjs-server.
// Kết nối WebRTC đầu tiên khiến Chrome dò bộ mã hóa video của máy, có máy đứng hình 6 giây. Hỏi trước ở đây thì nó dò ngầm, xong mới nạp PeerJS (nạp là tạo kết nối ngay).
const warm = globalThis.navigator?.mediaCapabilities?.encodingInfo({ type: 'webrtc', video: { contentType: 'video/VP8', width: 640, height: 480, bitrate: 1e6, framerate: 30 } }).catch(() => {});

async function join(name) {
  await warm;
  if (!globalThis.Peer) await import('./peerjs.min.js');
  const { Peer } = globalThis;
  // Khác mạng thì thường phải đi qua máy chủ trung chuyển, mà máy chủ mặc định của PeerJS đã ngừng. Trang không có api/turn.js thì vẫn nối thẳng như cũ.
  const ice = await fetch('/api/turn', { signal: AbortSignal.timeout(5000) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const hub = `cotyphu-${name}`, topics = [], watch = [], links = new Map();
  let id = `${hub}-${crypto.randomUUID()}`, hosting = false, gone = false, peer, dialed = 0;
  const card = p => ({ peer: p, by: null, isMe: p === id, sameTab: p === id, presence: p === hub ? { chu: true } : {} });
  const peers = () => [id, ...links.keys()].map(card);
  const tell = change => watch.forEach(fn => fn({ joined: [], left: [], ...change, peers: peers() }));
  function wire(c) {
    c.on('open', () => { links.set(c.peer, c); tell({ joined: [card(c.peer)] }); });
    c.on('data', m => topics.forEach(([topic, fn]) => topic === m?.topic && fn({ ...card(c.peer), data: m.data })));
    c.on('error', () => c.close());
    c.on('close', () => {
      if (!hosting) dialed = 0;
      if (links.get(c.peer) !== c) return;
      links.delete(c.peer);
      tell({ left: [card(c.peer)] });
    });
  }
  function dial() { // khách gọi lại tới khi gặp chủ phòng, kể cả khi chủ phòng vừa tải lại trang
    if (hosting || links.has(hub) || !peer.open || Date.now() - dialed < 8000) return;
    dialed = Date.now();
    wire(peer.connect(hub, { reliable: true, serialization: 'json' }));
  }
  function open() {
    if (gone) return;
    const p = peer = new Peer(id, ice ? { config: ice } : {});
    p.on('open', dial);
    p.on('connection', c => (hosting ? wire(c) : c.close()));
    p.on('error', e => { if (e.type === 'peer-unavailable') dialed = 0; });
    p.on('disconnected', () => setTimeout(() => { if (!gone && !p.destroyed && p.disconnected) p.reconnect(); }, 1500));
    p.on('close', () => setTimeout(open, 1500)); // địa chỉ cũ chưa được trả, hoặc mất mạng ngay từ đầu
  }
  const bye = () => peer?.destroy(); // đóng tab thì báo ngay cho đầu kia
  const timer = setInterval(() => peer && dial(), 1000);
  addEventListener('pagehide', bye);
  setTimeout(open); // chờ net.js nói mình là chủ phòng hay khách
  return {
    patience: 15000, // mạng di động có thể mất vài giây mới nối được
    peers,
    async emit(topic, data) { for (const c of links.values()) if (c.open) c.send({ topic, data }); },
    on: (topic, fn) => topics.push([topic, fn]),
    async presence({ chu }) { if (chu) { hosting = true; id = hub; } },
    onPeers(fn) { watch.push(fn); setTimeout(() => fn({ peers: peers(), joined: peers(), left: [] })); },
    async leave() { gone = true; clearInterval(timer); removeEventListener('pagehide', bye); bye(); },
  };
}
globalThis.claude = { use: async name => (name === 'room' ? { join, onConnection: fn => setTimeout(() => fn(true)) } : null) };
