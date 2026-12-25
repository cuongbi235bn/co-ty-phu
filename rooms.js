// Phòng chơi: ai ngồi đâu, tới lượt ai, máy nghĩ gì. Không biết mạng nào đang chở tin:
// server.js nối nó với Socket.IO, còn trang artifact cho nó chạy ngay trong trình duyệt của chủ phòng.
// Mỗi kết nối (socket) chỉ cần data, on() và emit(). store cần get(uid) và change(uid, fn).
import { randomInt, randomUUID } from 'node:crypto';
import { newGame, act, timeout, touch, cleanSettings, RuleError } from './game.js';
import { decide } from './bot.js';
import { MAX_PLAYERS, boardOf, owned, worth } from './public/board.js';
import { ITEMS, SLOTS, TITLES, MIN_ROUNDS, TOGETHER, GUESS_BETS, GUESS_RATE, MAX_FRIENDS, isFriend, wear, claim, owed, newDay, level, progress, titleName, finishGame } from './public/shop.js';

const MAX_ROOMS = 1000;
const LOBBY_GRACE = 3 * 60_000; // đủ lâu để chủ phòng chuyển sang app khác gửi link rồi quay lại mà không mất phòng
const EMPTY_ROOM = 10 * 60_000; // phòng không còn ai thì xóa
const QUIET = new Set(['chat', 'mic', 'voice', 'friend', 'invite']); // những việc không được đặt lại giờ của máy
export const fail = msg => { throw new RuleError(msg); };
export const cleanName = raw => {
  const name = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, 14) : '';
  return name || fail('Nhập tên của bạn');
};
const online = room => room.players.filter(p => p.socket); // chỉ tính người thật
const humans = room => room.players.filter(p => !p.bot);
const hostOf = room => online(room)[0] ?? humans(room)[0];

export function openRooms(store, changed = () => {}) { // changed(): có phòng vừa đổi hoặc vừa đóng
  const rooms = new Map();

  /* Hồ sơ gắn với chỗ ngồi */
  const card = user => ({ ma: user.ma, look: user.gear, title: titleName(user.title), level: level(user.stats).level });
  function sendMe(socket, token) {
    const { uid } = socket.data, late = owed(store.get(uid)); // late: xu hôm trước quên nhận, vừa cộng xong
    if (late) store.change(uid, newDay);
    socket.emit('me', { user: store.get(uid), token, late });
  }
  function payOut(room) { // mỗi người được cộng xu một lần: lúc phá sản, để rời phòng sớm vẫn có xu, hoặc lúc ván xong
    const g = room.game;
    if (!g) return;
    g.rewards ??= {};
    if (g.round >= MIN_ROUNDS) {
      for (const { id, uid, socket } of humans(room)) {
        const p = g.players.find(x => x.id === id), land = owned(g, id);
        if (id in g.rewards || !(p.dead || g.phase === 'over')) continue;
        g.rewards[id] = null;
        if (p.away) continue; // bỏ máy đi thay tới cuối thì không có thưởng
        const solo = !g.players.some(o => o !== p && !o.bot && (o.left ?? TOGETHER) >= TOGETHER);
        g.rewards[id] = store.change(uid, user => finishGame(user, {
          won: g.winner?.id === id, solo, duel: g.players.length < 3, worth: worth(g, p), gain: worth(g, p) - g.settings.cash, hotels: p.hotels, classic: g.settings.build === 'set',
          regions: new Set(land.map(i => boardOf(g.settings)[i].region).filter(Boolean)).size,
        }));
        if (socket) sendMe(socket);
      }
    }
    if (g.phase !== 'over') return;
    g.bets ??= {};
    for (const { id, uid, socket } of humans(room)) { // hết ván thì tất toán tiền cược thật, kể cả ván ngắn
      const p = g.players.find(x => x.id === id);
      if (!p?.guess || !p.bet || id in g.bets) continue;
      const back = !!p.voided || g.players.some(o => o !== p && !o.bot && !o.dead && o.away); // có người bỏ ván thì trả lại tiền cược
      const won = !back && p.guess === g.winner.id, payout = back ? p.bet : won ? p.bet * GUESS_RATE : 0;
      if (payout) store.change(uid, user => { user.coins += payout; });
      g.bets[id] = { amount: p.bet, won, back, payout };
      if (socket) sendMe(socket);
    }
  }

  /* Máy chơi */
  const BOT_NAMES = ['Cô Ba', 'Chú Tư', 'Bé Na', 'Anh Hai', 'Dì Út', 'Cậu Tí', 'Bà Năm', 'Ông Sáu'];
  const pick = list => list[randomInt(list.length)];
  function addBot(room) {
    const name = pick(BOT_NAMES.filter(n => !room.players.some(p => p.name === n)));
    const used = room.players.map(p => p.look.figure);
    const look = Object.fromEntries(Object.keys(SLOTS).map(slot => [slot, pick(ITEMS.filter(i => i.slot === slot && i.price < Infinity && !used.includes(i.id))).id]));
    addPlayer(room, { name, bot: true, look, title: 'Máy' });
  }
  // Thời gian trình duyệt cần để diễn xong nước vừa rồi, để máy không đi chồng lên hoạt ảnh.
  const showTime = g => g.moves.reduce((ms, m) => ms + (m.card ? 2300 : m.done !== undefined ? 4400 : m.train ? 3600 : m.walk ? 2000 : m.robin !== undefined ? 1600 : m.loot || m.stamps ? 1500 : m.khe ? (m.khe === 'nhat' ? 500 : 2300) : 1050), 1800);
  function think(room) {
    const g = room.game;
    const ready = room.players.flatMap(p => { const move = p.bot && decide(g, p.id); return move ? [[p.id, ...move]] : []; });
    if (!ready.length) return;
    const [id, type, data] = pick(ready);
    room.thinking = setTimeout(() => {
      try { act(g, id, type, data); } catch (e) { console.error('Máy đi sai', type, data, e); timeout(g); }
      sync(room);
    }, Math.max(0, room.busy - Date.now()) + 600 + randomInt(500));
  }

  function share(room) { // gửi trạng thái cho cả phòng
    const g = room.game;
    const state = {
      code: room.code, now: Date.now(), settings: room.settings, host: hostOf(room)?.id, game: g, chat: room.chat,
      players: room.players.map(({ id, ma, name, token, look, title, level, bot, socket, asked, mic }) => ({ id, ma, name, token, look, title, level, asked, mic: !!(socket && mic), bot: !!bot, online: !!(socket || bot) })),
    };
    for (const p of online(room)) p.socket.emit('state', state);
    if (g) g.moves = []; // nước đi chỉ gửi một lần để khỏi diễn lại
    changed();
  }
  function sync(room) {
    clearTimeout(room.timer);
    clearTimeout(room.thinking);
    clearTimeout(room.gc);
    const g = room.game;
    payOut(room);
    if (g?.moves.length) room.busy = Date.now() + showTime(g);
    if (!online(room).length) {
      room.idle ??= Date.now();
      room.gc = setTimeout(() => { rooms.delete(room.code); changed(); }, EMPTY_ROOM);
    } else if (g && g.phase !== 'over') {
      room.timer = setTimeout(() => { timeout(g); sync(room); }, Math.max(0, g.deadline - Date.now()));
      think(room);
    }
    share(room);
  }

  function remove(room, p) {
    room.players = room.players.filter(x => x !== p);
    if (humans(room).length) return sync(room);
    clearTimeout(room.timer);
    clearTimeout(room.thinking);
    clearTimeout(room.gc);
    rooms.delete(room.code);
    changed();
  }

  function newCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code;
    do code = Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join(''); while (rooms.has(code));
    return code;
  }

  function unseat(socket) {
    delete socket.data.room;
    delete socket.data.player;
  }
  function sit(socket, room, p) {
    if (p.socket) { p.socket.emit('replaced'); unseat(p.socket); }
    clearTimeout(p.gone);
    if (room.game && !online(room).length) { // ván tạm dừng khi không còn ai, giờ chạy tiếp
      touch(room.game);
      if (room.game.endsAt && room.idle) room.game.endsAt += Date.now() - room.idle;
    }
    room.idle = null;
    p.socket = socket;
    p.uid = socket.data.uid;
    p.mic = false;
    Object.assign(socket.data, { room, player: p });
    return { code: room.code, id: p.id, secret: p.secret };
  }

  function addPlayer(room, who) {
    const token = [...Array(MAX_PLAYERS).keys()].find(t => !room.players.some(p => p.token === t)); // hình quân cờ
    const p = { id: randomUUID(), secret: randomUUID(), token, socket: null, ...who };
    room.players.push(p);
    return p;
  }

  function connect(socket) {
    sendMe(socket, socket.data.token); // chỉ kèm mã phiên khi vừa tạo hồ sơ mới
    delete socket.data.token;
    const on = (event, fn) => socket.on(event, async (data, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        reply({ ok: true, ...await fn(data && typeof data === 'object' ? data : {}) });
      } catch (e) {
        if (!(e instanceof RuleError)) console.error(e);
        reply({ error: e instanceof RuleError ? e.message : 'Máy chủ gặp lỗi, thử lại nhé' });
      }
      const { room, player } = socket.data;
      if (!QUIET.has(event) && room && player.socket === socket) sync(room);
    });
    const seat = () => {
      const { room, player } = socket.data;
      if (!room || player.socket !== socket) fail('Bạn chưa vào phòng');
      return { room, player };
    };
    const asHost = () => {
      const { room, player } = seat();
      if (hostOf(room) !== player) fail('Chỉ chủ phòng làm được');
      return room;
    };

    const free = () => { if (socket.data.room) fail('Bạn đang ở trong một phòng'); };
    // Đặt tên cho hồ sơ rồi trả về thông tin để ngồi vào phòng.
    const guestCard = raw => {
      const { uid } = socket.data, name = cleanName(raw);
      store.change(uid, user => { user.name = name; });
      sendMe(socket);
      return { uid, name, ...card(store.get(uid)) };
    };

    const edit = fn => { // sửa hồ sơ, đang ở phòng chờ thì chỗ ngồi đổi theo
      const { uid, room, player } = socket.data, error = store.change(uid, fn);
      if (error) fail(error);
      sendMe(socket);
      if (room && !room.game) Object.assign(player, card(store.get(uid)));
    };
    on('buy', ({ id }) => edit(user => wear(user, id, true)));
    on('wear', ({ id }) => edit(user => wear(user, id, false)));
    on('claim', ({ id }) => edit(user => claim(user, id)));
    on('title', ({ id }) => edit(user => {
      const t = TITLES.find(x => x.id === id);
      if (id !== null && !(t && progress(user.stats, t) >= t.goal)) return 'Chưa mở khóa danh hiệu này';
      user.title = id;
      return null;
    }));

    on('create', ({ name, bots }) => {
      free();
      if (rooms.size >= MAX_ROOMS) fail('Máy chủ đang đầy, thử lại sau');
      const me = guestCard(name);
      const room = { code: newCode(), players: [], settings: cleanSettings(null), game: null, chat: [], busy: 0 };
      rooms.set(room.code, room);
      const seated = sit(socket, room, addPlayer(room, me));
      if (bots) while (room.players.length < 4) addBot(room); // chơi nhanh thì ba máy là đủ, chờ lượt cho đỡ lâu
      return seated;
    });

    on('join', ({ code, name, secret }) => {
      free();
      const room = rooms.get(String(code).trim().toUpperCase()) ?? fail('Không tìm thấy phòng này');
      const old = typeof secret === 'string' && room.players.find(p => p.secret === secret);
      if (old) {
        const seated = sit(socket, room, old);
        const me = room.game?.players.find(p => p.id === old.id);
        if (me?.away && !me.dead && room.game.phase !== 'over') act(room.game, old.id, 'back');
        return seated;
      }
      if (room.game) fail('Ván đang chơi, đợi ván sau nhé');
      if (room.players.some(p => p.uid === socket.data.uid)) fail('Tài khoản này đang ở trong phòng rồi');
      if (humans(room).length >= MAX_PLAYERS) fail('Phòng đã đủ người');
      const me = guestCard(name);
      if (room.players.length >= MAX_PLAYERS) room.players.splice(room.players.findLastIndex(p => p.bot), 1); // người thật vào thì một máy nhường chỗ
      return sit(socket, room, addPlayer(room, me));
    });

    on('bot', ({ remove: id }) => {
      const room = asHost();
      if (room.game) fail('Ván đã bắt đầu');
      if (id) room.players = room.players.filter(p => !(p.bot && p.id === id));
      else if (room.players.length >= MAX_PLAYERS) fail('Phòng đã đủ người');
      else addBot(room);
    });

    on('settings', data => {
      const room = asHost();
      if (room.game) fail('Ván đang chơi, không đổi luật được');
      room.settings = cleanSettings(data);
    });

    on('start', () => {
      const room = asHost();
      if (room.game) fail('Ván đã bắt đầu');
      const ready = room.players.filter(p => p.socket || p.bot);
      if (ready.length < 2) fail('Cần ít nhất 2 người, thêm máy cũng được');
      room.players.forEach(p => clearTimeout(p.gone));
      room.players = ready;
      room.game = newGame(room.players, room.settings);
      room.busy = Date.now() + 7000; // chờ mọi người dựng xong bàn cờ và đọc thẻ giới thiệu trò riêng của bản đồ
    });

    on('act', ({ type, data }) => {
      const { room, player } = seat(), g = room.game ?? fail('Ván chưa bắt đầu');
      if (type === 'guess') {
        const amount = data?.amount;
        if (!GUESS_BETS.includes(amount)) fail('Chọn mức cược hợp lệ');
        if (store.get(player.uid).coins < amount) fail(`Bạn không đủ ${amount} xu để đặt cược`);
        act(g, player.id, type, data);
        store.change(player.uid, user => { user.coins -= amount; });
        sendMe(socket);
        return;
      }
      act(g, player.id, type, data);
    });

    on('chat', ({ text }) => {
      const { room, player } = seat(), now = Date.now();
      const said = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
      if (!room.game) fail('Ván chưa bắt đầu');
      if (!said) fail('Nhập lời muốn nhắn');
      if (now - (player.said ?? 0) < 700) fail('Nhắn chậm lại chút nhé');
      player.said = now;
      room.chat.push({ n: (room.chat.at(-1)?.n ?? 0) + 1, id: player.id, name: player.name, token: player.token, text: said });
      if (room.chat.length > 30) room.chat.shift();
      share(room);
    });

    /* Bạn bè: một người ngỏ lời, người kia bấm lại thì hai bên có nhau trong danh sách */
    on('friend', ({ id }) => {
      const { room, player } = seat(), other = online(room).find(p => p.id === id && p !== player) ?? fail('Người này không còn trong phòng');
      const pair = [player, other], [me, them] = pair.map(p => store.get(p.uid));
      if (isFriend(me, them.ma)) return;
      if (!other.asked?.includes(player.id) && !isFriend(them, me.ma)) {
        player.asked = [...new Set(player.asked).add(id)];
        return share(room);
      }
      if ([me, them].some(u => u.friends.length >= MAX_FRIENDS)) fail(`Mỗi người chỉ có tối đa ${MAX_FRIENDS} bạn`);
      for (const [p, f] of [[player, them], [other, me]]) {
        store.change(p.uid, user => { if (!isFriend(user, f.ma)) user.friends.push({ ma: f.ma, name: f.name, figure: f.gear.figure }); });
        sendMe(p.socket);
        p.asked = p.asked?.filter(x => !pair.some(q => q.id === x));
      }
      share(room);
    });
    on('unfriend', ({ ma }) => edit(user => { user.friends = user.friends.filter(f => f.ma !== ma); }));

    /* Mic: ở đây chỉ báo ai đang bật và chuyển hộ lời bắt tay, tiếng nói đi thẳng giữa các máy (public/voice.js) */
    on('mic', ({ on }) => {
      const { room, player } = seat();
      player.mic = on === true;
      share(room);
    });
    on('voice', ({ to, type, sdp }) => {
      const { room, player } = seat(), other = online(room).find(p => p.id === to && p !== player);
      if (!other || !['offer', 'answer'].includes(type) || typeof sdp !== 'string' || sdp.length > 9000) fail('Chưa nối được tiếng');
      other.socket.emit('voice', { from: player.id, type, sdp });
    });

    on('lobby', () => {
      const room = asHost();
      if (room.game?.phase !== 'over') fail('Ván chưa kết thúc');
      room.game = null;
      room.players = room.players.filter(p => p.socket || p.bot);
      for (const p of online(room)) Object.assign(p, card(store.get(p.uid))); // cấp, danh hiệu vừa lên
    });

    on('leave', () => {
      const { room, player } = seat();
      const me = room.game?.players.find(p => p.id === player.id);
      if (me && !me.dead && room.game.phase !== 'over') act(room.game, player.id, 'quit');
      player.socket = null;
      unseat(socket);
      remove(room, player);
    });

    socket.on('disconnect', () => {
      const { room, player } = socket.data;
      if (!room || player.socket !== socket) return;
      player.socket = null;
      if (!room.game) player.gone = setTimeout(() => { if (!room.game) remove(room, player); }, LOBBY_GRACE);
      sync(room);
    });
    return { on, free, sendMe };
  }

  // Cất một phòng thành dữ liệu thường, rồi mở lại sau khi tải lại trang.
  const pack = ({ code, settings, game, chat, players }) => ({ code, settings, game, chat, players: players.map(({ socket, gone, ...p }) => p) });
  const restore = room => rooms.set(room.code, { chat: [], ...room, busy: 0, players: room.players.map(p => ({ ...p, socket: null })) });
  return { rooms, connect, pack, restore };
}
