// Bản artifact không có server: trang của chủ phòng giữ ván.
// Tạo phòng hay chơi với máy thì rooms.js chạy ngay trong trang này. Vào phòng của bạn thì mọi thao tác gửi sang trang của chủ phòng qua room của Claude.
// File này đóng vai io() của Socket.IO, nên public/client.js chạy y như khi có server.
// shortcut: chủ phòng đóng trang thì cả phòng dừng, và ai trong phòng cũng nghe được mọi tin. Cần chặt hơn thì chạy bản có server.
import { openRooms, fail } from '../rooms.js';
import { starter, tidy, merge } from '../public/shop.js';
import { memo, toast } from '../public/ui.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const copy = x => (x === undefined ? x : JSON.parse(JSON.stringify(x))); // hai đầu không được dùng chung một object
const parse = text => { try { return JSON.parse(text); } catch { return null; } };
const { claude, accounts } = globalThis; // accounts: chỉ bản Vercel có, xem artifact/account.js
const use = async name => { try { return await claude?.use(name) ?? null; } catch { return null; } };
function bus() {
  const list = new Map();
  return { on: (ev, fn) => list.set(ev, [...list.get(ev) ?? [], fn]), fire: (ev, ...args) => list.get(ev)?.forEach(fn => fn(...args)) };
}

/* Tin dài hơn 4 KB thì cắt thành mẩu, đầu kia ghép lại */
const PART = 1200; // chữ tiếng Việt tới 3 byte, nên mỗi mẩu luôn dưới 4 KB
let packets = 0;
function cut(msg) {
  const text = JSON.stringify(msg), n = Math.ceil(text.length / PART), id = ++packets;
  return Array.from({ length: n }, (_, k) => ({ id, k, n, s: text.slice(k * PART, (k + 1) * PART) }));
}
function joiner() { // trả về tin khi đủ mẩu. Gửi lại mẩu cũ thì bù chỗ rơi, còn tin đã nhận thì bỏ qua
  const box = new Map();
  return (peer, part) => {
    const { id, k, n, s } = part ?? {};
    if (!(Number.isInteger(k) && k >= 0 && k < n && n <= 60 && typeof s === 'string')) return null;
    const key = `${peer} ${id}`;
    if (!box.has(key)) { box.set(key, []); if (box.size > 200) box.delete(box.keys().next().value); }
    const parts = box.get(key);
    if (!parts) return null;
    parts[k] = s;
    if (parts.filter(x => x !== undefined).length < n) return null;
    box.set(key, null);
    return parse(parts.join(''));
  };
}
const post = (line, topic, parts) => Promise.all(parts.map(p => line.emit(topic, p)));
const doorOf = code => `phong-${code.toLowerCase()}`;

/* Hồ sơ: luôn có một bản trên trình duyệt, đăng nhập thì thêm một bản riêng tư theo tài khoản */
const users = new Map(); // 'me' là chủ trang này, còn lại là khách đang ngồi ở phòng mình mở
let at = 0, book = null, cloud = null, writing = false, todo = null, hurry = null; // book: chỗ cất hồ sơ của tài khoản. cloud: chính nó, lúc đang đăng nhập. hurry(): ghi ngay, không chờ gộp nữa
const store = {
  get: uid => ({
    ...users.get(uid), login: cloud ? cloud.login ?? 'Claude' : null, // cổng vào game trong public/profile.js đọc login và gate
    ...!accounts && { gate: book ? 'claude' : 'none', place: cloud ? 'Xu, đồ và danh hiệu được lưu riêng theo tài khoản Claude của bạn. Mở game ở máy khác vẫn còn.' : 'Xu, đồ và danh hiệu đang lưu trên trình duyệt này.' },
  }),
  change(uid, fn) {
    const user = users.get(uid) ?? starter(), result = fn(user);
    if (uid === 'me') save();
    return result;
  },
};
function keep(time) { at = time; memo.set('ctp-hoso', JSON.stringify({ at, user: users.get('me') })); openBox(); }
function save() { keep(Date.now()); push(); }
async function push() { // mỗi lúc chỉ ghi một lần
  if (!cloud) return;
  todo = { at, user: copy(users.get('me')) }; // chép ngay lúc này, để đăng xuất giữa chừng không ghi nhầm hồ sơ khách lên tài khoản
  if (writing) return;
  const to = cloud;
  writing = true;
  while (todo) {
    if (to.pause) await Promise.race([wait(to.pause), new Promise(r => { hurry = r; })]);
    const it = todo;
    todo = null;
    const newer = await to.set(it).catch(() => {}); // người chỉ được xem hoặc rớt mạng thì không ghi được, vẫn còn bản trên trình duyệt
    if (!newer?.user) continue;
    if (todo) todo.user = merge(it.user, todo.user, newer.user); // trong lúc chờ ghi mà chơi tiếp thì phần đó cũng gộp vào
    if (cloud === to) { users.set('me', merge(it.user, users.get('me'), newer.user)); keep(todo?.at ?? newer.at); sendMe(); }
  }
  writing = false;
}
async function openCloud() {
  if (accounts) {
    if (!(book = accounts.kept())) return;
    try { await signIn(); } catch (e) { if (e.lost) signOut(); else cloud = book; } // rớt mạng thì vẫn chơi bằng bản trên trình duyệt, lần ghi sau sẽ khớp lại
    return sendMe();
  }
  const [db, user] = await Promise.all([use('db'), use('user')]), id = await user?.id();
  if (!db || !id) return;
  book = db.doc(`data/users/${id}/hoso`);
  try { if (!memo.get('ctp-ra')) await signIn(); } finally { sendMe(); }
}
// shortcut: lúc mở trang thì lấy bản mới hơn chứ không gộp. Máy này còn phần chưa kịp lưu mà máy kia lưu sau thì phần đó mất.
async function signIn(asked) { // asked: 'login' hoặc 'register' nếu người chơi vừa bấm. Đăng nhập thì hồ sơ khách được cất riêng chứ không gộp
  for (let i = 0; writing && i < 60; i++) await wait(50); // vừa đăng xuất xong thì chờ ghi nốt
  const snap = await book.get();
  if (snap.metadata?.fromCache) fail('Chưa đọc được hồ sơ trên Claude, thử lại nhé'); // chưa chắc là bản mới nhất, ghi đè thì có thể mất đồ
  const kept = snap.exists ? snap.data() : null, old = kept && tidy(kept.user), mine = users.get('me');
  const ahead = old ? old.stats.games - mine.stats.games || kept.at - at : -1;
  cloud = book;
  memo.set('ctp-ra', '');
  if (asked) memo.set('ctp-hoso-khach', old && asked !== 'register' ? JSON.stringify(mine) : ''); // tài khoản mới thì nhận luôn hồ sơ khách
  if (old && (asked || ahead > 0)) { users.set('me', old); keep(kept.at); } else if (at && ahead < 0) push();
}
function signOut() {
  cloud = null;
  accounts?.leave();
  hurry?.();
  memo.set('ctp-ra', '1');
  users.set('me', tidy(parse(memo.get('ctp-hoso-khach')) ?? starter()));
  save();
}

/* Phía client.js */
const page = bus();
const tell = (ev, data) => { const d = copy(data); queueMicrotask(() => page.fire(ev, d)); };
const sendMe = () => tell('me', { user: store.get('me') });
const near = { data: { uid: 'me' }, ...bus(), emit: tell };
let hub, far = null;
const codeOf = d => String(d?.code ?? '').trim().toUpperCase();
const socket = {
  active: true, connect() {}, on: page.on,
  emit(ev, data, done = () => {}) {
    const ack = r => done(copy(r)), here = hub.rooms.has(codeOf(data));
    if (far && ['login', 'register', 'logout'].includes(ev)) return ack({ error: 'Bạn đang ở trong một phòng' });
    if (ev === 'invite') return void invite(data, ack);
    if (ev === 'join' && !here) return void goFar(data, ack);
    if (ev === 'join') hang();
    if (far) far.ask(ev, data, ack); else near.fire(ev, copy(data), ack);
  },
};
globalThis.io = () => { setTimeout(start); return socket; }; // chờ client.js gắn xong các on()

/* Khách: nói chuyện với trang của chủ phòng */
let known = null; // hồ sơ của mình mà chủ phòng đang giữ
function hang() { far?.line.leave(); far = null; }
async function goFar(data, ack) {
  const code = codeOf(data);
  try {
    if (!/^[A-Z]{5}$/.test(code)) throw new Error('Không tìm thấy phòng này');
    if (far?.code !== code) { hang(); far = await dial(code); }
  } catch (e) { return ack({ error: e.message }); }
  known = copy(users.get('me'));
  far.ask('join', { ...data, code, user: known }, r => { if (r.error) hang(); ack(r); });
}
async function dial(code) {
  const net = await Promise.race([room, wait(8000)]);
  if (!net) throw new Error('Chưa kết nối được với người khác. Đăng nhập Claude rồi tải lại trang nhé');
  const line = await net.join(doorOf(code)).catch(() => { throw new Error('Chưa vào được phòng, thử lại nhé'); });
  const asks = new Map(), got = joiner();
  let n = 0, host = null, inside = null, missed = null, lost = false, found;
  const seen = new Promise(r => { found = r; });
  const drop = () => { if (inside) { inside = null; lost = true; page.fire('disconnect'); } };
  const back = () => { if (lost && host) { lost = false; page.fire('connect'); } };
  line.onPeers(({ peers }) => {
    if (host && peers.some(p => p.peer === host)) return;
    if (host) drop();
    host = peers.find(p => p.presence?.chu === true && !p.sameTab)?.peer ?? null;
    if (host) { found(); back(); }
  });
  line.on('tin', m => {
    if (m.peer !== host) return;
    const q = got(m.peer, m.data);
    if (!q || (q.to && q.to !== line.peers().find(p => p.sameTab)?.peer)) return;
    if (q.n) asks.get(q.n)?.(q.d);
    else if (q.ev === 'me') { const it = tidy(q.d?.user); users.set('me', merge(known, users.get('me'), it)); known = it; save(); sendMe(); }
    else if (q.ev === 'replaced') { hang(); page.fire('replaced'); }
    else if (q.ev === 'voice') page.fire('voice', q.d);
    else if (q.ev === 'state' && !inside) missed = q.d;
    else if (q.ev === 'lost' || !q.d?.players?.find(p => p.id === inside)?.online) { drop(); back(); } // chủ phòng tưởng mình đã rời thì vào lại
    else page.fire('state', q.d);
  });
  await Promise.race([seen, wait(line.patience ?? 6000)]);
  if (!host) { line.leave(); throw new Error('Không thấy phòng này. Chủ phòng phải đang mở game. Vẫn không được thì đổi giữa Wi-Fi và 4G rồi thử lại nhé'); }
  return {
    code, line,
    ask(ev, data, ack) {
      if (!host) { if (ev === 'leave') hang(); return ack(ev === 'leave' ? { ok: true } : { error: 'Chủ phòng đang mất kết nối, đợi chút nhé' }); }
      const id = ++n;
      let tries = 7, timer;
      const end = r => { clearTimeout(timer); if (asks.delete(id)) ack(r); };
      const send = () => { // tin có thể rơi nên gửi lại, chủ phòng nhận ra số id nên không làm hai lần
        if (!tries--) return end({ error: 'Chủ phòng không trả lời, thử lại nhé' });
        timer = setTimeout(send, 1200);
        post(line, 'xin', cut({ n: id, ev, d: data })).catch(e => { if (e.code === 'not_permitted') end({ error: 'Bạn mới chỉ được xem. Nhờ chủ trang cho quyền Contributor để chơi chung' }); });
      };
      asks.set(id, r => {
        if (ev === 'leave' && r?.ok) hang();
        if (ev === 'join' && r?.ok) {
          inside = r.id;
          if (missed?.players?.find(p => p.id === inside)?.online) { const s = missed; setTimeout(() => page.fire('state', s)); }
          missed = null;
        }
        end(r ?? { error: 'Thử lại nhé' });
      });
      send();
    },
  };
}

/* Chủ phòng: mỗi phòng đang mở có một cửa cho khách vào */
const GUEST = new Set(['join', 'leave', 'buy', 'wear', 'claim', 'title', 'bot', 'settings', 'start', 'act', 'chat', 'lobby', 'friend', 'unfriend', 'mic', 'voice']);
const doors = new Map();
async function openDoor(net, code) {
  const door = { socks: new Map() }, got = joiner();
  doors.set(code, door);
  const fail = e => { if (!door.failed) toast(e.code === 'not_permitted' ? 'Bạn chỉ được xem trang này nên chưa mời người khác vào phòng được' : 'Phòng này chưa mời bạn bè được, tải lại trang để thử lại'); door.failed = true; };
  let line;
  try { line = await net.join(doorOf(code)); } catch (e) { return fail(e); }
  if (doors.get(code) !== door) return line.leave();
  door.line = line;
  const send = parts => post(line, 'tin', parts).catch(fail);
  let last = null, shown = null;
  const share = state => { if (shown !== state) { shown = state; send(last = cut({ ev: 'state', d: state })); } }; // rooms.js gọi một lần cho mỗi khách, gửi chung một tin là đủ
  const beat = setInterval(() => { if (last && door.socks.size) send(last); }, 2500); // bù cho tin bị rơi
  door.close = () => { clearInterval(beat); line.leave(); };
  line.presence({ chu: true });
  line.onPeers(({ left }) => { for (const { peer } of left) { const s = door.socks.get(peer); door.socks.delete(peer); s?.fire('disconnect'); } });
  line.on('xin', m => {
    if (m.sameTab) return;
    const q = got(m.peer, m.data), to = m.peer;
    if (!q || !GUEST.has(q.ev)) return;
    let s = door.socks.get(to);
    if (!s && q.ev !== 'join') return send(cut({ to, ev: 'lost' }));
    if (!s) {
      const uid = m.isMe ? 'me' : `@${m.by ?? m.peer}`, mine = tidy(q.d?.user), old = users.get(uid);
      if (!m.isMe && !(old?.stats.games > mine.stats.games)) users.set(uid, mine); // vừa rớt mạng lúc hết ván thì bản ở đây mới hơn
      s = { data: { uid }, done: new Map(), ...bus(), emit: (ev, d) => (ev === 'state' ? share(d) : send(cut({ to, ev, d }))) };
      door.socks.set(to, s);
      hub.connect(s);
    }
    if (s.done.has(q.n)) return s.done.get(q.n) && send(cut({ to, n: q.n, d: s.done.get(q.n) }));
    s.done.set(q.n, null);
    s.fire(q.ev, q.ev === 'join' ? { ...q.d, code } : q.d, r => { s.done.set(q.n, r); send(cut({ to, n: q.n, d: r })); });
  });
}
let ready = null;
function changed() {
  try { sessionStorage.setItem('ctp-phong', JSON.stringify([...hub.rooms.values()].map(hub.pack))); } catch {} // tải lại trang thì mở lại ván
  if (!ready) return;
  for (const code of hub.rooms.keys()) if (!doors.has(code)) openDoor(ready, code);
  for (const [code, door] of doors) if (!hub.rooms.has(code)) { doors.delete(code); door.close?.(); }
}

/* Mời bạn: ai đã có bạn thì mở sẵn một cửa mang mã bạn bè của mình, bạn mình tới đó gõ cửa */
// shortcut: chỉ tới được người đang mở game, và ai biết mã bạn bè của mình đều giả được tiếng gõ cửa. Cần chặt hơn thì chuyển lời mời qua máy chủ.
let box = null; // { ma, line }
function openBox() {
  const { ma, friends } = users.get('me'), want = friends.length ? ma : null;
  if (!ready || (box?.ma ?? null) === want) return;
  box?.line.then(line => line?.leave());
  box = want && { ma, line: ready.join(`ban-${ma}`).catch(() => null) };
  box?.line.then(line => {
    if (!line) return;
    const rung = new Set();
    line.presence({ chu: true });
    line.on('moi', ({ sameTab, data }) => {
      const friend = users.get('me').friends.find(f => f.ma === data?.ma), busy = !!(far || near.data.room);
      if (sameTab || !friend || !/^[A-Z]{5}$/.test(data.code)) return; // người lạ thì im lặng
      line.emit('dap', { n: data.n, busy }).catch(() => {});
      if (busy || rung.has(data.n)) return;
      rung.add(data.n);
      tell('invite', { name: friend.name, code: data.code });
    });
  });
}
async function invite({ ma }, ack) {
  const me = users.get('me'), friend = me.friends.find(f => f.ma === ma), code = far?.code ?? near.data.room?.code;
  if (!friend || !code) return ack({ error: 'Bạn chưa vào phòng' });
  const line = await ready?.join(`ban-${ma}`).catch(() => null);
  if (!line) return ack({ error: 'Chưa kết nối được với người khác, gửi link mời nhé' });
  const n = crypto.randomUUID(), knock = () => line.emit('moi', { n, ma: me.ma, code }).catch(() => {}), timer = setInterval(knock, 1000); // tin có thể rơi, và phải chờ nối xong
  const r = await Promise.race([new Promise(done => line.on('dap', ({ data }) => { if (data?.n === n) done(data); })), wait(10_000)]);
  clearInterval(timer);
  line.leave();
  ack(r ? r.busy ? { error: `${friend.name} đang ở trong phòng khác` } : { ok: true } : { error: `${friend.name} chưa mở game, gửi link mời nhé` });
}

const room = use('room');
async function start() {
  const kept = parse(memo.get('ctp-hoso'));
  at = kept?.at || 0;
  users.set('me', tidy(kept?.user ?? starter()));
  if (!kept) memo.set('ctp-hoso', JSON.stringify({ at, user: users.get('me') }));
  await Promise.race([openCloud().catch(console.error), wait(4000)]);
  hub = openRooms(store, changed);
  let old = null;
  try { old = parse(sessionStorage.getItem('ctp-phong')); } catch {}
  for (const r of old ?? []) hub.restore(r);
  const { on, free, sendMe: greet } = hub.connect(near); // greet: như sendMe, thêm quà hôm trước quên nhận
  const enter = async (act, data) => {
    free();
    if (accounts) { const mine = await accounts.enter(act, data); free(); book = mine; } // có thể đã vào phòng trong lúc chờ
    await signIn(act);
    greet(near);
  };
  on('login', ({ login, password }) => enter('login', { login, password }));
  if (accounts) {
    on('register', data => enter('register', { ...data, user: users.get('me') }));
    document.addEventListener('visibilitychange', () => { if (document.hidden) hurry?.(); }); // sắp rời trang thì lưu ngay
  }
  on('logout', () => { free(); signOut(); greet(near); });
  room.then(net => net?.onConnection(on => {
    document.body.dataset.net = on ? 'on' : 'off';
    if (on && !ready) { ready = net; changed(); openBox(); }
  }));
  page.fire('connect');
}
