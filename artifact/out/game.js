// Luật chơi. Không biết gì về mạng: server gọi act() khi người chơi bấm, timeout() khi hết giờ.
import { randomInt } from 'node:crypto';
import {
  BOARD, CARDS, SETTINGS, PRESETS, JAIL, JAIL_FEE, GO_MONEY, SPOTS, MAPS, trickOf, tide, moneyed, stampPrize, KHE, hoard,
  owned, rent, worth, hasHouses, buildError, buildSites, takeCost, takeError, specialWin, noSpot, nextSpot, squareName, boardOf, cardText, groupOf,
} from './public/board.js';
import { GUESS_BETS, MIN_ROUNDS, canBet } from './public/shop.js';

export class RuleError extends Error {}
const no = msg => { throw new RuleError(msg); };

const AUCTION_SECONDS = 8;
const AWAY_SECONDS = 4; // đủ để mọi người xem hết hoạt ảnh một lượt

export const cleanSettings = raw => Object.fromEntries(Object.entries(SETTINGS).map(([key, { opts }]) =>
  [key, opts.some(([value]) => value === raw?.[key]) ? raw[key] : PRESETS.nhanh[key] ?? opts[0][0]]));

export function newGame(people, settings) {
  const first = randomInt(people.length);
  const g = {
    settings,
    players: [...people.slice(first), ...people.slice(0, first)].map(({ id, name, token, look, bot }) => ({
      id, name, token, look, bot: !!bot, hotels: 0, cash: settings.cash, pos: 0, jail: 0, free: 0, pass: 0, skip: false, bus: false, away: false, dead: false,
      ...(trickOf(settings) === 'gioi' && { stamps: [] }), // các châu đã đóng dấu trong hộ chiếu
    })),
    ...(trickOf(settings) === 'anh' && { robin: { pos: 11, bag: 0 } }), // xuất phát từ rừng Sherwood
    props: Object.fromEntries(BOARD.flatMap((s, i) => (s.price ? [[i, { owner: null, houses: 0, mort: false }]] : []))),
    turn: 0, round: 1, phase: 'roll', deadline: 0,
    endsAt: settings.minutes ? Date.now() + settings.minutes * 60_000 : null,
    dice: [1, 1], rolls: 0, doubles: 0, again: false,
    landed: null, builds: 0, claim: false, festival: null, card: null, drawn: { coHoi: [], khiVan: [] }, // id các thẻ đã rút, hết bộ mới xào lại
    debt: null, auction: null, trades: [], tradeId: 0,
    moves: [], log: [], winner: null, // log: câu chữ, thẻ vừa rút hoặc { turn, round } ở đầu mỗi lượt
  };
  touch(g);
  say(g, { turn: g.players[0].id, round: 1 });
  return g;
}

const ROBIN_TAKE = 30;
const cur = g => g.players[g.turn];
const byId = (g, id) => g.players.find(p => p.id === id);
const nameAt = (g, pos) => squareName(pos, g.settings);
const say = (g, text) => { g.log.push(text); if (g.log.length > 60) g.log.shift(); };

export function touch(g) {
  const seconds = g.phase === 'auction' ? AUCTION_SECONDS : cur(g).away ? AWAY_SECONDS : g.settings.turn;
  g.deadline = Date.now() + seconds * 1000;
}

function setPhase(g, phase) {
  if (g.phase === 'over') return;
  g.phase = phase;
  touch(g);
}

function finish(g, p, reason) {
  if (g.phase === 'over') return;
  Object.assign(g, { phase: 'over', winner: { id: p.id, reason }, auction: null, debt: null, trades: [] });
  say(g, `${p.name} thắng. ${reason}`);
}

const richest = g => g.players.filter(p => !p.dead).reduce((a, b) => (worth(g, b) > worth(g, a) ? b : a));

function checkWin(g) {
  const alive = g.players.filter(p => !p.dead);
  if (alive.length === 1) return finish(g, alive[0], 'Các đối thủ đều phá sản');
  if (alive.every(p => p.bot)) return finish(g, richest(g), 'Chỉ còn máy, tổng tài sản lớn nhất');
  if (!g.settings.special) return;
  for (const p of alive) {
    const reason = specialWin(g, p.id);
    if (reason) return finish(g, p, reason);
  }
}

// Xử lý xong ô vừa ghé: đổ tiếp nếu ra đôi, dừng lại nếu còn xây được, không thì qua lượt.
function settle(g) {
  if (g.phase === 'over') return;
  g.debt = null;
  const p = cur(g);
  if (p.dead) return nextTurn(g);
  if (g.claim) {
    g.claim = false;
    if (!takeError(g, p, g.landed)) return setPhase(g, 'takeover');
  }
  if (trickOf(g.settings) === 'nhat' && SPOTS.includes(g.landed) && !g.rode) return setPhase(g, 'train');
  if (trickOf(g.settings) === 'cotich' && SPOTS.includes(g.landed) && !g.rode) { g.khe = { n: 0, bag: 0, gold: hoard(g, p.id) }; return setPhase(g, 'khe'); }
  if (g.again) return setPhase(g, 'roll');
  if (owned(g, p.id).some(i => !buildError(g, p, i))) return setPhase(g, 'end');
  nextTurn(g);
}

function nextTurn(g) {
  if (g.phase === 'over') return;
  let i = g.turn;
  do i = (i + 1) % g.players.length; while (g.players[i].dead);
  const wrapped = i <= g.turn;
  if (g.endsAt && Date.now() >= g.endsAt) return finish(g, richest(g), 'Hết giờ, tổng tài sản lớn nhất');
  if (wrapped && g.settings.rounds && g.round >= g.settings.rounds) return finish(g, richest(g), 'Hết số vòng, tổng tài sản lớn nhất');
  if (wrapped) g.round++;
  Object.assign(g, { turn: i, doubles: 0, again: false, rode: false, spotBought: false, khe: null, landed: null, debt: null, card: null });
  say(g, { turn: cur(g).id, round: g.round });
  if (wrapped) newRound(g);
  if (cur(g).skip) {
    cur(g).skip = false;
    say(g, `${cur(g).name} nghỉ lượt này`);
    return nextTurn(g);
  }
  setPhase(g, 'roll');
}

/* Trò riêng của từng bản đồ, lời giới thiệu nằm ở MAPS[...].trick */
function newRound(g) {
  const t = tide(g), r = g.robin;
  if (t?.state === 'ngap') say(g, `Thủy Tinh dâng nước ngập ${MAPS.viet.regions[t.region]}`);
  if (t?.state === 'phusa') say(g, `Sơn Tinh đuổi nước đi, ${MAPS.viet.regions[t.region]} đầy phù sa`);
  if (!r) return;
  const rich = moneyed(g), n = Math.min(rich?.cash ?? 0, ROBIN_TAKE);
  if (n) { rich.cash -= n; r.bag += n; }
  r.pos = (r.pos + randomInt(1, 7)) % BOARD.length;
  g.moves.push({ robin: r.pos, from: n ? rich.id : null, amount: n });
  say(g, `Robin Hood ${n ? `lấy ${n} tr của ${rich.name} rồi ` : ''}tới ${nameAt(g, r.pos)}`);
  for (const p of g.players.filter(p => !p.dead).sort((a, b) => a.cash - b.cash)) meetRobin(g, p); // đông người thì người nghèo nhất gặp trước
}
function meetRobin(g, p) {
  const r = g.robin;
  if (r?.pos !== p.pos || p.jail) return;
  const rich = moneyed(g) === p, n = rich ? -Math.floor(p.cash * 0.1) : r.bag;
  if (!n) return;
  p.cash += n;
  r.bag = rich ? r.bag - n : 0;
  g.moves.push({ loot: n, id: p.id });
  say(g, rich ? `${p.name} giàu nhất bàn, gặp Robin Hood nên mất ${-n} tr` : `${p.name} gặp Robin Hood, ôm cả túi vàng ${n} tr`);
}
function leaveIsland(g, p, out) { // rời đảo vàng: chim chở về hoặc rơi xuống biển
  g.moves.push({ khe: out, id: p.id, amount: g.khe.bag });
  Object.assign(g, { khe: null, rode: true });
  settle(g);
}
function stampPassport(g, p) {
  const { region, area } = boardOf(g.settings)[p.pos];
  if (!p.stamps || !region || p.stamps.includes(region)) return;
  p.stamps.push(region);
  const amount = stampPrize(p.stamps.length);
  p.cash += amount;
  g.moves.push({ stamps: [...p.stamps], id: p.id, amount });
  say(g, `${p.name} đóng dấu ${area}, nhận ${amount} tr`);
  if (p.stamps.length < Object.keys(MAPS.gioi.regions).length) return;
  p.stamps = [];
  say(g, `${p.name} đi đủ năm châu, được cấp hộ chiếu mới`);
}

const liquid = (g, p) => owned(g, p.id).reduce((sum, i) =>
  sum + g.props[i].houses * (BOARD[i].house ?? 0) / 2 + (g.props[i].mort ? 0 : BOARD[i].price / 2), p.cash);

function pay(g, p, amount, to) {
  p.cash -= amount;
  if (to) byId(g, to).cash += amount;
  else if (g.robin) g.robin.bag += amount; // thuế và tiền phạt vào túi Robin Hood
  say(g, `${p.name} trả ${amount} tr${to ? ` cho ${byId(g, to).name}` : ''}`);
}

function owe(g, amount, to) {
  const p = cur(g);
  if (p.cash >= amount) { pay(g, p, amount, to); return settle(g); }
  // Khi được trao đổi, người chơi còn có thể xoay tiền từ người khác nên chưa phá sản ngay.
  if (!g.settings.trade && liquid(g, p) < amount) return bankrupt(g, p, to);
  g.debt = { amount, to };
  say(g, `${p.name} thiếu tiền, cần ${amount} tr`);
  setPhase(g, 'debt');
}

function tryDebt(g) {
  if (g.phase !== 'debt' || cur(g).cash < g.debt.amount) return;
  pay(g, cur(g), g.debt.amount, g.debt.to);
  settle(g);
}

function bankrupt(g, p, to) {
  const heir = to && byId(g, to);
  say(g, `${p.name} phá sản`);
  for (const i of owned(g, p.id)) {
    const q = g.props[i];
    if (heir) p.cash += q.houses * (BOARD[i].house ?? 0) / 2;
    g.props[i] = { owner: heir ? heir.id : null, houses: 0, mort: heir ? q.mort : false };
  }
  if (heir) { heir.cash += p.cash; heir.free += p.free; }
  Object.assign(p, { cash: 0, free: 0, pass: 0, skip: false, bus: false, jail: 0, dead: true });
  if (g.debt?.to === p.id) g.debt.to = null;
  if (g.auction?.bidder === p.id) Object.assign(g.auction, { bid: 0, bidder: null });
  checkWin(g);
  if (cur(g) === p && g.phase !== 'auction') nextTurn(g);
}

function goJail(g) {
  const p = cur(g);
  Object.assign(p, { pos: JAIL, jail: 1 });
  Object.assign(g, { again: false, landed: null });
  g.moves.push({ id: p.id, to: JAIL, walk: false });
  say(g, `${p.name} vào trại giam`);
  settle(g);
}

function go(g, pos, walk = true, train = false) {
  const p = cur(g);
  if (walk && pos < p.pos) { p.cash += GO_MONEY; say(g, `${p.name} qua Xuất phát, nhận ${GO_MONEY} tr`); }
  p.pos = pos;
  g.moves.push({ id: p.id, to: pos, walk, ...(train && { train }) });
  land(g);
}

function land(g) {
  const p = cur(g), s = BOARD[p.pos], q = g.props[p.pos], set = g.settings;
  Object.assign(g, { landed: p.pos, builds: 3, claim: !!q?.owner }); // claim: ghé đất đã có chủ thì được hỏi mua lại một lần
  say(g, `${p.name} tới ${squareName(p.pos, set)}`);
  meetRobin(g, p);
  stampPassport(g, p);
  if (q) {
    if (q.owner === null) {
      if (noSpot(g) && SPOTS.includes(p.pos)) { say(g, `${p.name} đã mua một ga trong lượt này nên không mua thêm`); return settle(g); }
      const canRaise = set.auction || set.mortgage || set.trade;
      return p.cash < s.price && !canRaise ? settle(g) : setPhase(g, 'buy');
    }
    if (q.owner === p.id || q.mort) return settle(g);
    if (!rent(g, p.pos)) { say(g, `${p.name} khỏi trả tiền thuê vì đất đang ngập`); return settle(g); }
    if (p.pass) { p.pass--; say(g, `${p.name} được miễn tiền thuê`); return settle(g); }
    return owe(g, rent(g, p.pos), q.owner);
  }
  if (s.type === 'tax') return owe(g, s.amount, null);
  if (s.type === 'card') return playCard(g, s.deck, draw(g, s.deck));
  if (s.type === 'rest' && set.festival && owned(g, p.id).length) return setPhase(g, 'festival');
  if (s.type === 'arrest') {
    if (!set.festival) return goJail(g);
    p.bus = true;
  }
  settle(g);
}

// Rút không trùng: phải ra hết cả bộ thì mới xào lại. Chỉ ghi thẻ đã ra, vì cả ván được gửi cho mọi người chơi.
export function draw(g, deck) {
  if (g.drawn[deck].length === CARDS[deck].length) g.drawn[deck] = [];
  const left = CARDS[deck].filter(c => !g.drawn[deck].includes(c.id)), c = left[randomInt(left.length)];
  g.drawn[deck].push(c.id);
  return c;
}

const top = (list, score) => list.reduce((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);

function addHouse(g, p, pos, levels = 1) {
  const n = g.props[pos].houses += levels;
  if (n === 5) { p.hotels++; g.moves.push({ done: pos }); } // báo cho phòng biết có cảnh khánh thành để máy chờ xem xong
  say(g, `${p.name} xây ${n === 5 ? `xong ${boardOf(g.settings)[pos].mark}` : `cấp ${n}`} ở ${nameAt(g, pos)}`);
}
function wreck(g, p) { // sập một cấp ở ô nhiều nhà nhất, nên xây theo bộ thì vẫn đều
  const pos = top(owned(g, p.id).filter(i => g.props[i].houses), i => g.props[i].houses * 1000 + BOARD[i].price);
  if (pos === undefined) return null;
  g.props[pos].houses--;
  say(g, `${p.name} sập một cấp nhà ở ${nameAt(g, pos)}`);
  return nameAt(g, pos);
}
function gift(g, from, to, amount) { // người đưa hết tiền thì đưa ít hơn, không phá sản
  const n = Math.min(from.cash, amount);
  from.cash -= n;
  to.cash += n;
}
function shift(g, p, pos) { // dời quân của người khác: không tính là ghé ô, không qua Xuất phát
  p.pos = pos;
  g.moves.push({ id: p.id, to: pos, walk: false });
}

export function playCard(g, deck, c) {
  const p = cur(g), alive = g.players.filter(o => !o.dead), others = alive.filter(o => o !== p), outside = others.filter(o => !o.jail);
  const text = cardText(c, g.settings), card = g.card = { deck, id: c.id, text };
  g.moves.push({ card }); // thẻ nằm giữa các nước đi, vì một thẻ có thể dẫn tới ô rút thẻ khác
  say(g, card); // kết quả đóng lên thẻ sau đó cũng vào nhật ký
  const out = (result, bad = false) => Object.assign(card, { out: result, bad }); // kết quả đóng dấu lên thẻ
  const cash = n => { p.cash += n; out(`+${n} tr`); };

  if (c.to !== undefined) return go(g, c.to, !c.fly);
  if (c.ahead) return go(g, (p.pos + c.ahead) % BOARD.length);
  if (c.back) return go(g, p.pos - c.back, false);
  if (c.nextSpot) return go(g, nextSpot(p.pos));
  if (c.jail) return goJail(g);
  if (c.repair) {
    const cost = owned(g, p.id).reduce((n, i) => n + (g.props[i].houses === 5 ? 100 : g.props[i].houses * 25), 0);
    out(cost ? `−${cost} tr` : 'Thoát nạn', cost > 0);
    return cost ? owe(g, cost, null) : settle(g);
  }
  if (c.cash < 0) return owe(g, -c.cash, null);
  if (c.lucky) {
    const n = c.lucky[randomInt(c.lucky.length)];
    if (n < 0) { out(`−${-n} tr`, true); return owe(g, -n, null); }
    if (n) cash(n); else out('Trượt rồi', true);
  }
  if (c.share < 0) {
    const n = Math.floor(p.cash * -c.share);
    p.cash -= n;
    out(`−${n} tr`, true);
  }
  if (c.arrest) {
    const o = top([p, ...outside], o => worth(g, o));
    out(o.name, true);
    if (o === p) return goJail(g);
    o.jail = 1;
    shift(g, o, JAIL);
    say(g, `${o.name} vào trại giam`);
  }
  if (c.swap) {
    const o = top(outside.filter(o => o.pos !== p.pos), o => worth(g, o));
    if (o) {
      const { pos } = o;
      out(o.name);
      shift(g, o, p.pos);
      say(g, `${p.name} đổi chỗ với ${o.name}`);
      return go(g, pos, false);
    }
    out('Không có ai');
  }

  if (c.cash) p.cash += c.cash;
  if (c.share > 0) cash(Math.min(200, Math.floor(p.cash * c.share)));
  if (c.perLand) cash(c.perLand * owned(g, p.id).length);
  if (c.free) p.free++;
  if (c.pass) p.pass++;
  if (c.bus) p.bus = true;
  if (c.skip) p.skip = true;
  if (c.again) g.again = true;
  if (c.each) for (const o of others) gift(g, o, p, c.each);
  if (c.treat) for (const o of others) gift(g, p, o, c.treat);
  if (c.debtor) { const o = top(others, o => o.cash); out(o.name); gift(g, o, p, c.debtor); }
  if (c.poorest) { const o = top(alive, o => -o.cash); out(o.name); o.cash += c.poorest; }
  if (c.richest) { const o = top(alive, o => o.cash); out(o.name, true); o.cash -= Math.min(o.cash, c.richest); }
  if (c.jam) for (const o of outside.filter(o => o.pos)) shift(g, o, Math.max(0, o.pos - c.jam)); // không lùi qua Xuất phát, để khỏi nhận thêm tiền
  if (c.gather) for (const o of outside.filter(o => o.pos !== p.pos)) shift(g, o, p.pos);
  if (c.wreck) {
    const hit = (c.wreck === 'all' ? alive : [p]).map(o => wreck(g, o)).filter(Boolean);
    out(hit.length > 1 ? `Sập ${hit.length} chỗ` : hit[0] ?? 'Thoát nạn', hit.length > 0);
  }
  if (c.house) { // coi như đang ghé ô đó và đủ tiền, để luật xây của phòng vẫn được giữ
    const pos = top(owned(g, p.id).filter(i => !buildError({ ...g, landed: i, builds: 1 }, { ...p, cash: Infinity }, i)), i => BOARD[i].price);
    if (pos === undefined) cash(c.house); else { out(nameAt(g, pos)); addHouse(g, p, pos); }
  }
  if (c.fest) {
    const pos = top(owned(g, p.id).filter(i => !g.props[i].mort && i !== g.festival), i => rent(g, i));
    if (pos === undefined) cash(c.fest); else { out(nameAt(g, pos)); g.festival = pos; say(g, `${p.name} mở lễ hội ở ${nameAt(g, pos)}, tiền thuê gấp đôi`); }
  }
  if (c.land) {
    const pos = top(Object.keys(g.props).map(Number).filter(i => !g.props[i].owner), i => -BOARD[i].price);
    if (pos === undefined) cash(c.land); else {
      out(nameAt(g, pos));
      g.props[pos] = { owner: p.id, houses: 0, mort: false };
      say(g, `${p.name} được cho ${nameAt(g, pos)}`);
      checkWin(g);
    }
  }
  settle(g);
}

export function applyRoll(g, [a, b]) {
  const p = cur(g), double = a === b, jailed = p.jail > 0;
  Object.assign(g, { dice: [a, b], rolls: g.rolls + 1, card: null, again: false, rode: false });
  p.bus = false;
  say(g, `${p.name} đổ ${a} và ${b}`);
  if (jailed && !double) {
    if (p.jail < 3) { p.jail++; say(g, `${p.name} chưa ra được trại giam`); return settle(g); }
    p.jail = 0;
    if (p.cash < JAIL_FEE) return owe(g, JAIL_FEE, null); // không đủ tiền phạt thì ra tù nhưng đứng yên lượt này
    pay(g, p, JAIL_FEE, null);
  }
  p.jail = 0;
  if (double && !jailed) {
    if (++g.doubles === 3) return goJail(g);
    g.again = true;
  }
  go(g, (p.pos + a + b) % BOARD.length);
}

function closeAuction(g) {
  const { pos, bid, bidder } = g.auction;
  g.auction = null;
  if (bidder) {
    const w = byId(g, bidder);
    w.cash -= bid;
    g.props[pos].owner = bidder;
    if (w === cur(g) && SPOTS.includes(pos)) g.spotBought = true;
    say(g, `${w.name} thắng đấu giá ${nameAt(g, pos)} với ${bid} tr`);
    checkWin(g);
  } else say(g, `Không ai đấu giá ${nameAt(g, pos)}`);
  settle(g);
}

function sellHouse(g, p, pos) {
  g.props[pos].houses--;
  p.cash += BOARD[pos].house / 2;
  say(g, `${p.name} bán một cấp nhà ở ${nameAt(g, pos)}`);
}

function dropLand(g, p, pos) {
  const q = g.props[pos];
  if (g.settings.mortgage) q.mort = true; else q.owner = null;
  p.cash += BOARD[pos].price / 2;
  say(g, `${p.name} ${g.settings.mortgage ? 'cầm cố' : 'bán'} ${nameAt(g, pos)}`);
}

// Trả nợ thay người vắng mặt: bán nhà trước, rồi tới đất rẻ nhất.
function autoRaise(g) {
  const p = cur(g), { amount, to } = g.debt;
  while (p.cash < amount) {
    const mine = owned(g, p.id);
    const built = mine.filter(i => g.props[i].houses).sort((a, b) => g.props[b].houses - g.props[a].houses)[0];
    const land = mine.filter(i => !g.props[i].mort).sort((a, b) => BOARD[a].price - BOARD[b].price)[0];
    if (built !== undefined) sellHouse(g, p, built);
    else if (land !== undefined) dropLand(g, p, land);
    else return bankrupt(g, p, to);
  }
  tryDebt(g);
}

// Có người bỏ ván thì kết quả không còn công bằng với ai đã đặt cược, rooms.js trả lại tiền
const voidBets = g => { for (const p of g.players) if (p.bet) p.voided = true; };

export function timeout(g) {
  if (g.phase === 'over') return;
  if (g.phase === 'auction') { closeAuction(g); return pruneTrades(g); } // người thắng có thể không còn đủ tiền cho đề nghị cũ
  const p = cur(g), here = !p.away;
  if (here) { say(g, `${p.name} hết giờ, máy đi thay`); p.left = g.round; } // left: vòng người này bỏ ván, để rooms.js biết ai thật sự chơi cùng
  p.away = true;
  if (g.phase === 'roll') applyRoll(g, rollDice());
  else if (g.phase === 'buy' || g.phase === 'takeover') ACTIONS.pass(g, p);
  else if (g.phase === 'debt') autoRaise(g);
  else if (g.phase === 'festival') settle(g);
  else if (g.phase === 'train') ACTIONS.stay(g, p);
  else if (g.phase === 'khe') ACTIONS.home(g, p);
  else nextTurn(g);
  if (!here && p.dead) voidBets(g);
  if (here && p.dead) Object.assign(p, { away: false, left: null }); // hết giờ đúng lúc trả nợ rồi phá sản thì vẫn là người chơi thật, không phải bỏ máy
  pruneTrades(g);
}

const rollDice = () => [randomInt(1, 7), randomInt(1, 7)];

function need(g, p, ...phases) {
  if (cur(g) !== p) no('Chưa tới lượt bạn');
  if (!phases.includes(g.phase)) no('Lúc này chưa làm được');
}
function needOwn(g, p, pos) {
  if (!Number.isInteger(pos) || g.props[pos]?.owner !== p.id) no('Đây không phải đất của bạn');
}

const goodList = l => Array.isArray(l) && l.length <= BOARD.length && new Set(l).size === l.length && l.every(Number.isInteger);
const goodCash = n => Number.isInteger(n) && n >= 0;

function tradeError(g, t) {
  const from = byId(g, t.from), to = byId(g, t.to);
  if (!from || !to || from === to || from.dead || to.dead) return 'Người chơi không hợp lệ';
  for (const [p, list, cash] of [[from, t.give, t.giveCash], [to, t.get, t.getCash]]) {
    if (list.some(i => g.props[i]?.owner !== p.id)) return 'Đất đã đổi chủ';
    if (list.some(i => hasHouses(g, i))) return 'Phải bán hết nhà trước khi trao đổi';
    if (p.cash < cash) return `${p.name} không đủ tiền`;
  }
  return null;
}
const pruneTrades = g => { g.trades = g.trades.filter(t => !tradeError(g, t)); };

const ACTIONS = {
  roll(g, p) { need(g, p, 'roll'); applyRoll(g, rollDice()); },
  bail(g, p) {
    need(g, p, 'roll');
    if (!p.jail) no('Bạn không ở trong tù');
    if (p.cash < JAIL_FEE) no('Không đủ tiền nộp phạt');
    pay(g, p, JAIL_FEE, null);
    p.jail = 0;
  },
  useFree(g, p) {
    need(g, p, 'roll');
    if (!p.jail || !p.free) no('Không dùng được giấy bảo lãnh');
    p.free--;
    p.jail = 0;
    say(g, `${p.name} dùng giấy bảo lãnh`);
  },
  travel(g, p, { pos }) {
    need(g, p, 'roll');
    if (!p.bus || p.jail) no('Bạn chưa có vé xe');
    if (!Number.isInteger(pos) || !BOARD[pos] || pos === p.pos) no('Chọn một ô khác');
    p.bus = false;
    Object.assign(g, { again: false, rode: false, card: null });
    go(g, pos);
  },
  ride(g, p, { pos }) { // tàu Shinkansen chạy thẳng, không ghé Xuất phát nên không nhận tiền qua ô
    need(g, p, 'train');
    if (!SPOTS.includes(pos) || pos === p.pos) no('Chọn một ga khác');
    g.rode = true;
    say(g, `${p.name} lên tàu Shinkansen`);
    go(g, pos, false, true);
  },
  stay(g, p) { need(g, p, 'train'); g.rode = true; settle(g); },
  pick(g, p) { // nhặt thêm vàng trên đảo
    need(g, p, 'khe');
    const { khe } = g, gold = khe.gold[khe.n];
    if (!khe.n) g.moves.push({ khe: 'di', id: p.id });
    if (randomInt(100) < KHE[khe.n][1]) {
      say(g, `${p.name} tham vàng nặng túi, rơi xuống biển mất ${khe.bag} tr`);
      return leaveIsland(g, p, 'roi');
    }
    khe.n++; khe.bag += gold;
    g.moves.push({ khe: 'nhat', id: p.id, amount: gold, n: khe.n });
    if (khe.n === KHE.length) return ACTIONS.home(g, p);
    touch(g);
  },
  home(g, p) {
    need(g, p, 'khe');
    if (!g.khe.n) { Object.assign(g, { khe: null, rode: true }); return settle(g); } // chưa ra đảo
    p.cash += g.khe.bag;
    say(g, `${p.name} ăn khế trả vàng, mang về ${g.khe.bag} tr`);
    leaveIsland(g, p, 've');
  },
  buy(g, p) {
    need(g, p, 'buy');
    const s = BOARD[p.pos];
    if (p.cash < s.price) no('Không đủ tiền mua');
    p.cash -= s.price;
    g.props[p.pos].owner = p.id;
    if (SPOTS.includes(p.pos)) g.spotBought = true;
    say(g, `${p.name} mua ${nameAt(g, p.pos)} giá ${s.price} tr`);
    checkWin(g);
    settle(g);
  },
  take(g, p) {
    need(g, p, 'takeover');
    const error = takeError(g, p, p.pos); // trong lúc hỏi, đất có thể đã đổi chủ
    if (error) no(error);
    const q = g.props[p.pos], amount = takeCost(g, p.pos), from = byId(g, q.owner);
    p.cash -= amount;
    from.cash += amount;
    q.owner = p.id;
    g.moves.push({ took: p.pos, amount });
    say(g, `${p.name} mua lại ${nameAt(g, p.pos)} của ${from.name} giá ${amount} tr`);
    checkWin(g);
    settle(g);
  },
  pass(g, p) {
    need(g, p, 'buy', 'takeover');
    if (g.phase === 'takeover' || !g.settings.auction) return settle(g);
    g.auction = { pos: p.pos, bid: 0, bidder: null };
    say(g, `Đấu giá ${nameAt(g, p.pos)}`);
    setPhase(g, 'auction');
  },
  bid(g, p, { amount }) {
    if (g.phase !== 'auction') no('Không có đấu giá');
    if (!Number.isInteger(amount) || amount <= g.auction.bid) no('Phải trả cao hơn giá hiện tại');
    if (amount > p.cash) no('Không đủ tiền');
    Object.assign(g.auction, { bid: amount, bidder: p.id });
    touch(g);
  },
  build(g, p, { pos, level }) {
    need(g, p, 'roll', 'end');
    needOwn(g, p, pos);
    const error = buildError(g, p, pos, level);
    if (error) no(error);
    for (const i of level ? buildSites(g, pos, level) : [pos]) {
      const n = level ? level - g.props[i].houses : 1;
      p.cash -= n * BOARD[i].house;
      g.builds -= n;
      addHouse(g, p, i, n);
    }
  },
  sellHouse(g, p, { pos }) {
    need(g, p, 'roll', 'buy', 'end', 'debt');
    needOwn(g, p, pos);
    const n = g.props[pos].houses;
    if (!n) no('Ô này không có nhà');
    if (g.settings.build === 'set' && groupOf(pos).some(i => g.props[i].houses > n)) no('Phải bán đều các ô trong bộ');
    sellHouse(g, p, pos);
    tryDebt(g);
  },
  dropLand(g, p, { pos }) {
    if (g.settings.mortgage) need(g, p, 'roll', 'buy', 'end', 'debt'); else need(g, p, 'debt');
    needOwn(g, p, pos);
    if (g.props[pos].mort) no('Đất này đã cầm cố');
    if (hasHouses(g, pos)) no('Phải bán hết nhà trước');
    dropLand(g, p, pos);
    tryDebt(g);
  },
  redeem(g, p, { pos }) {
    need(g, p, 'roll', 'end');
    needOwn(g, p, pos);
    const cost = Math.ceil(BOARD[pos].price * 0.55);
    if (!g.props[pos].mort) no('Đất này không bị cầm cố');
    if (p.cash < cost) no('Không đủ tiền chuộc');
    p.cash -= cost;
    g.props[pos].mort = false;
    say(g, `${p.name} chuộc ${nameAt(g, pos)}`);
  },
  festival(g, p, { pos }) {
    need(g, p, 'festival');
    needOwn(g, p, pos);
    g.festival = pos;
    say(g, `${p.name} mở lễ hội ở ${nameAt(g, pos)}, tiền thuê gấp đôi`);
    settle(g);
  },
  end(g, p) { need(g, p, 'end'); nextTurn(g); },
  offer(g, p, { to, give, get, giveCash, getCash }) {
    if (!g.settings.trade) no('Phòng này không cho trao đổi');
    if (!goodList(give) || !goodList(get) || !goodCash(giveCash) || !goodCash(getCash)) no('Đề nghị không hợp lệ');
    if (!give.length && !get.length) no('Chọn ít nhất một ô đất');
    const t = { id: ++g.tradeId, from: p.id, to, give, get, giveCash, getCash };
    const error = tradeError(g, t);
    if (error) no(error);
    p.asked = g.round;
    g.trades = [...g.trades.filter(x => x.from !== p.id && !(x.from === to && x.to === p.id)), t]; // mỗi người chỉ có một đề nghị đang chờ, trả giá lại thì lời mời của bên kia hết hiệu lực
  },
  answer(g, p, { id, yes }) {
    const t = g.trades.find(x => x.id === id && (x.to === p.id || (x.from === p.id && !yes)));
    if (!t) no('Đề nghị không còn nữa');
    if (yes && g.phase === 'auction') no('Chờ đấu giá xong đã');
    g.trades = g.trades.filter(x => x !== t);
    if (!yes && t.to === p.id) say(g, `${p.name} từ chối đổi với ${byId(g, t.from).name}`);
    if (!yes) return;
    const from = byId(g, t.from);
    from.cash += t.getCash - t.giveCash;
    p.cash += t.giveCash - t.getCash;
    for (const i of t.give) g.props[i].owner = p.id;
    for (const i of t.get) g.props[i].owner = from.id;
    say(g, `${from.name} và ${p.name} trao đổi xong`);
    checkWin(g);
    tryDebt(g);
    if (g.phase === 'festival' && !owned(g, cur(g).id).length) settle(g); // vừa đổi hết đất, không còn chỗ mở lễ hội
  },
  guess(g, p, { id, amount }) { // người đã phá sản đặt cược xu thật ai thắng, rooms.js trừ xu ngay và tất toán lúc hết ván
    if (!p.dead) no('Phá sản rồi mới được đặt cược');
    if (p.guess) no('Bạn đã đặt cược rồi');
    if (g.round < MIN_ROUNDS) no(`Từ vòng ${MIN_ROUNDS} mới được đặt cược`);
    if (!canBet(g, p)) no('Tự bỏ ván thì không được đặt cược');
    if (!GUESS_BETS.includes(amount)) no('Chọn mức cược hợp lệ');
    const o = byId(g, id);
    if (!o || o.dead) no('Chọn một người còn trong ván');
    p.guess = id;
    p.bet = amount;
    say(g, `${p.name} đặt ${amount} xu cho ${o.name} thắng`);
  },
  quit(g, p) { if (cur(g) !== p || g.phase !== 'debt') { p.left = g.round; voidBets(g); } bankrupt(g, p, cur(g) === p && g.phase === 'debt' ? g.debt.to : null); },
  back() {}, // chỉ để báo "tôi còn đây", act() lo phần còn lại
};

export function act(g, id, type, data) {
  if (g.phase === 'over') no('Ván đã kết thúc');
  const p = byId(g, id);
  if (!p || (p.dead && type !== 'guess')) no('Bạn không còn trong ván');
  if (!Object.hasOwn(ACTIONS, type)) no('Thao tác không hợp lệ');
  if (p.away) {
    p.away = false;
    p.left = null;
    if (cur(g) === p) touch(g);
  }
  ACTIONS[type](g, p, data && typeof data === 'object' ? data : {});
  pruneTrades(g);
}
