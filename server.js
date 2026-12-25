import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { join, extname } from 'node:path';
import { Server } from 'socket.io';
import { RuleError } from './game.js';
import { limit } from './auth.js';
import { openRooms, cleanName, fail } from './rooms.js';
import { openStore } from './store.js';
import { isFriend } from './public/shop.js';

const PUBLIC = join(import.meta.dirname, 'public');
const THREE = join(import.meta.dirname, 'node_modules/three');
// Chỉ phục vụ đúng các file này nên không lộ file khác.
const FILES = new Map([
  ...readdirSync(PUBLIC).map(name => [name, join(PUBLIC, name)]),
  ['three.js', join(THREE, 'build/three.module.min.js')],
  ['RoundedBoxGeometry.js', join(THREE, 'examples/jsm/geometries/RoundedBoxGeometry.js')],
  ['BufferGeometryUtils.js', join(THREE, 'examples/jsm/utils/BufferGeometryUtils.js')],
]);
const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const zip = promisify(gzip);
const http = createServer(async (req, res) => {
  const name = req.url.split('?')[0].slice(1) || 'index.html';
  if (!FILES.has(name)) return res.writeHead(404).end('Không tìm thấy');
  try {
    const file = FILES.get(name), small = /\bgzip\b/.test(req.headers['accept-encoding']);
    const body = small ? await zip(await readFile(file)) : await readFile(file);
    const cache = file.startsWith(THREE) ? 'max-age=604800' : 'no-cache'; // Three.js nặng 670 KB và không đổi
    res.writeHead(200, { 'Content-Type': `${MIME[extname(name)]}; charset=utf-8`, 'Cache-Control': cache, Vary: 'Accept-Encoding', ...(small && { 'Content-Encoding': 'gzip' }) }).end(body);
  } catch (e) {
    console.error(e);
    res.writeHead(500).end();
  }
});

const io = new Server(http, { maxHttpBufferSize: 10_000 });
const store = openStore(process.env.DB_PATH || join(import.meta.dirname, 'cotyphu.sqlite'));
store.clean();
setInterval(store.clean, 3600_000).unref();

// shortcut: phòng chỉ nằm trong RAM, server khởi động lại là mất ván. Cần giữ ván qua lần deploy thì lưu ra SQLite.
const { connect } = openRooms(store);

// shortcut: đếm theo địa chỉ kết nối trực tiếp, đặt server sau proxy thì cả làng chung một hạn mức. Khi đó đọc IP từ header của proxy.
const slow = (socket, kind, max, minutes) => limit(kind + socket.handshake.address, max, minutes);

// Mỗi kết nối gắn với một hồ sơ. Máy mới vào thì được tạo hồ sơ khách.
io.use((socket, next) => {
  try {
    const uid = store.resume(socket.handshake.auth.token);
    if (uid) socket.data.uid = uid;
    else { slow(socket, 'guest', 60, 10); Object.assign(socket.data, store.guest()); }
    next();
  } catch (e) { next(e instanceof RuleError ? e : new Error('Máy chủ gặp lỗi, thử lại nhé')); }
});

io.on('connection', socket => {
  const { on, free, sendMe } = connect(socket);
  const switchTo = ({ uid, token }) => { socket.data.uid = uid; sendMe(socket, token); };
  on('register', async ({ login, password, name }) => {
    slow(socket, 'auth', 20, 15);
    const { uid } = socket.data, called = cleanName(name);
    await store.register(uid, login, password);
    store.change(uid, user => { user.name = called; });
    sendMe(socket);
  });
  on('login', async ({ login, password }) => {
    free();
    slow(socket, 'auth', 20, 15);
    const session = await store.login(login, password);
    free(); // có thể đã vào phòng trong lúc chờ băm mật khẩu
    switchTo(session);
  });
  on('invite', ({ ma }) => { // mời bạn đang mở game vào phòng mình đang ngồi
    const { uid, room } = socket.data, me = store.get(uid), friend = me.friends.find(f => f.ma === ma) ?? fail('Người này không có trong danh sách bạn');
    if (!room) fail('Bạn chưa vào phòng');
    slow(socket, 'invite', 60, 10);
    const theirs = [...io.sockets.sockets.values()].filter(s => { const u = store.get(s.data.uid); return u.ma === ma && isFriend(u, me.ma); });
    if (!theirs.length) fail(`${friend.name} chưa mở game, gửi link mời nhé`);
    if (theirs.some(s => s.data.room)) fail(`${friend.name} đang ở trong phòng khác`);
    for (const s of theirs) s.emit('invite', { name: me.name, code: room.code });
  });
  on('logout', ({ token, guest }) => { free(); slow(socket, 'guest', 60, 10); store.logout(token); switchTo(store.back(guest)); });
});

const port = process.env.PORT || 3210;
http.listen(port, () => console.log(`Mở http://localhost:${port}`));
