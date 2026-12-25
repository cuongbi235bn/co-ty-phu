// Máy chơi: nhìn ván như một người chơi, trả về một thao tác cho act(), hoặc null nếu chưa cần làm gì.
import { BOARD, JAIL_FEE, SPOTS, boardOf, moneyed, noSpot, KHE, owned, rent, cityRent, groupOf, hasHouses, buildError, takeCost, takeError } from './public/board.js';

const best = (list, score) => list.reduce((a, b) => (a === undefined || score(b) > score(a) ? b : a), undefined);

// Tiền giữ lại phòng khi ghé phải ô đắt của đối thủ.
function reserve(g, p) {
  const threats = Object.keys(g.props).map(Number).filter(i => g.props[i].owner && g.props[i].owner !== p.id && !g.props[i].mort);
  return Math.min(500, Math.max(80, ...threats.map(i => rent(g, i) * 0.6)));
}

// Giá trị một ô với p: cao hơn giá gốc khi giúp p gần đủ bộ, hoặc khi chặn được người sắp đủ bộ.
function value(g, p, i) {
  const rest = groupOf(i).filter(k => k !== i), mine = rest.filter(k => g.props[k].owner === p.id).length;
  const blocks = g.players.some(o => o !== p && rest.every(k => g.props[k].owner === o.id));
  return BOARD[i].price * (1 + 0.9 * mine / rest.length + (blocks ? 0.4 : 0)) * (g.props[i].mort ? 0.5 : 1);
}

function fair(g, p, t) {
  const from = g.players.find(o => o.id === t.from), sum = (list, f) => list.reduce((n, i) => n + f(i), 0);
  const gives = i => value(g, p, i) * (groupOf(i).every(k => k === i || g.props[k].owner === from.id) ? 1.3 : 1); // đưa ô chốt bộ thì phải được trả thêm
  return t.giveCash + sum(t.give, i => value(g, p, i)) >= t.getCash + sum(t.get, gives);
}

// Còn thiếu đúng một ô là đủ bộ thì hỏi mua ô đó.
function wish(g, p, spare) {
  if (!g.settings.trade || g.round - (p.asked ?? -9) < 4) return null;
  for (const i of Object.keys(g.props).map(Number)) {
    const { owner, mort } = g.props[i];
    if (!BOARD[i].house || !owner || owner === p.id || mort || hasHouses(g, i)) continue;
    if (!groupOf(i).every(k => k === i || g.props[k].owner === p.id)) continue;
    const giveCash = Math.floor(Math.min(spare, BOARD[i].price * 2) / 10) * 10;
    if (giveCash >= BOARD[i].price * 1.3) return ['offer', { to: owner, give: [], get: [i], giveCash, getCash: 0 }];
  }
  return null;
}

function raise(g, p) { // đất lẻ bán trước, rồi tới nhà, cuối cùng mới đụng tới bộ đất
  const mine = owned(g, p.id), cheap = i => -value(g, p, i);
  const free = mine.filter(i => !g.props[i].mort && !hasHouses(g, i));
  const loose = best(free.filter(i => !groupOf(i).every(k => g.props[k].owner === p.id)), cheap);
  if (loose !== undefined) return ['dropLand', { pos: loose }];
  const built = best(mine.filter(i => g.props[i].houses), i => g.props[i].houses * 1000 - cityRent(i, g.props[i].houses));
  if (built !== undefined) return ['sellHouse', { pos: built }];
  const last = best(free, cheap);
  return last === undefined ? ['quit'] : ['dropLand', { pos: last }];
}

const safe = (g, p, i) => !g.props[i]?.owner || g.props[i].owner === p.id || g.props[i].mort || rent(g, i) < 60;

function ride(g, p, spare) { // có vé xe: tới ô đáng mua nhất, không thì về xây thành phố của mình
  const bag = g.robin?.bag >= 150 && moneyed(g) !== p && g.robin.pos; // túi vàng hoặc dấu hộ chiếu lớn thì đi lấy trước
  if (Number.isInteger(bag) && bag !== p.pos && safe(g, p, bag)) return ['travel', { pos: bag }];
  const stamp = p.stamps?.length > 2 && boardOf(g.settings).findIndex((s, i) => s.region && !p.stamps.includes(s.region) && i !== p.pos && safe(g, p, i));
  if (stamp > 0) return ['travel', { pos: stamp }];
  const buy = best(Object.keys(g.props).map(Number).filter(i => !g.props[i].owner && BOARD[i].price <= spare), i => value(g, p, i));
  if (buy !== undefined && buy !== p.pos) return ['travel', { pos: buy }];
  const grow = g.settings.build === 'land' && best(owned(g, p.id).filter(i => i !== p.pos && BOARD[i].house <= spare && g.props[i].houses < 5), i => cityRent(i, 5));
  return Number.isInteger(grow) ? ['travel', { pos: grow }] : null;
}

export function decide(g, id) {
  const p = g.players.find(x => x.id === id);
  if (g.phase === 'over' || p.dead) return null;
  if (g.phase === 'auction') {
    const { pos, bid, bidder } = g.auction, amount = bid + Math.max(10, Math.round(BOARD[pos].price / 100) * 10);
    return bidder !== id && amount <= Math.min(value(g, p, pos) * 0.95, p.cash - 60) ? ['bid', { amount }] : null;
  }
  const deal = g.trades.find(t => t.to === id);
  if (deal) return ['answer', { id: deal.id, yes: fair(g, p, deal) }];
  if (g.players[g.turn] !== p) return null;

  const mine = owned(g, id), spare = p.cash - reserve(g, p);
  const site = best(mine.filter(i => !buildError(g, p, i) && BOARD[i].house <= spare), i => cityRent(i, g.props[i].houses + 1) - cityRent(i, g.props[i].houses));
  const build = site !== undefined && ['build', { pos: site }];
  switch (g.phase) {
    case 'buy': return [p.cash >= BOARD[p.pos].price && (BOARD[p.pos].price <= spare || value(g, p, p.pos) > BOARD[p.pos].price * 1.3) ? 'buy' : 'pass'];
    case 'takeover': { // giá gấp đôi nên chỉ mua khi thêm ô cho bộ của mình, phá bộ của chủ cũ, hoặc nhà đã cao
      const { owner, houses } = g.props[p.pos], rest = groupOf(p.pos).filter(k => k !== p.pos);
      const good = houses > 1 || rest.some(k => g.props[k].owner === id) || rest.every(k => g.props[k].owner === owner);
      return [good && !takeError(g, p, p.pos) && takeCost(g, p.pos) <= spare ? 'take' : 'pass'];
    }
    case 'debt': return raise(g, p);
    case 'festival': return ['festival', { pos: best(mine, i => (g.props[i].mort ? 0 : rent(g, i))) }];
    case 'train': { // sang ga còn mua được, hoặc né đoạn đường phía trước nhiều nhà của đối thủ
      const toll = i => (g.props[i]?.owner && g.props[i].owner !== id && !g.props[i].mort ? rent(g, i) : 0);
      const ahead = i => [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].reduce((sum, n) => sum + toll((i + n) % BOARD.length) * (6 - Math.abs(7 - n)) / 36, 0);
      const stop = best(SPOTS, i => (i === p.pos ? 20 : !noSpot(g) && !g.props[i].owner && BOARD[i].price <= spare ? value(g, p, i) : -toll(i)) - ahead(i));
      return stop === p.pos ? ['stay'] : ['ride', { pos: stop }];
    }
    case 'khe': { // nhặt tiếp khi phần được thêm còn lớn hơn phần dễ mất
      const { n, bag, gold } = g.khe;
      return [(bag + gold[n]) * (100 - KHE[n][1]) > bag * 100 ? 'pick' : 'home'];
    }
    case 'end': return build || ['end'];
    default: {
      if (p.jail) return p.free ? ['useFree'] : spare > 300 + JAIL_FEE ? ['bail'] : ['roll'];
      const back = mine.find(i => g.props[i].mort && BOARD[i].price * 0.55 < spare - 100);
      return build || (back !== undefined && ['redeem', { pos: back }]) || wish(g, p, spare) || (p.bus && ride(g, p, spare)) || ['roll'];
    }
  }
}
