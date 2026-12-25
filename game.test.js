import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, act, timeout, applyRoll, playCard, draw, cleanSettings, RuleError } from './game.js';
import { BOARD, CARDS, PRESETS, SETTINGS, SPOTS, owned, rent, worth, buildError } from './public/board.js';
import { ART, SCENE } from './public/cards.js';

const start = (preset, n = 2, extra = {}) => {
  const g = newGame(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, token: i })), cleanSettings({ ...PRESETS[preset], ...extra }));
  return [g, ...g.players];
};
const give = (g, p, ...list) => list.forEach(i => { g.props[i].owner = p.id; });
const denied = (fn, re) => assert.throws(fn, e => e instanceof RuleError && re.test(e.message));

test('cài đặt lạ bị thay bằng mặc định', () => {
  assert.equal(cleanSettings({ cash: 999999, auction: 'x' }).cash, 1500);
  assert.deepEqual(cleanSettings(null), cleanSettings(PRESETS.nhanh));
});

test('mua đất, trả tiền thuê, đủ bộ thì gấp đôi', () => {
  const [g, a, b] = start('coDien');
  applyRoll(g, [1, 2]);
  act(g, a.id, 'buy');
  assert.equal(a.cash, 1440);
  assert.equal(g.players[g.turn], b);
  applyRoll(g, [1, 2]);
  assert.equal(b.cash, 1498);
  give(g, a, 1);
  assert.equal(rent(g, 3), 4);
});

test('không đi thay lượt người khác, dữ liệu bậy bị chặn', () => {
  const [g, a, b] = start('coDien');
  denied(() => act(g, b.id, 'roll'), /lượt/);
  denied(() => act(g, a.id, 'constructor'), /hợp lệ/);
  denied(() => act(g, a.id, 'sellHouse', { pos: '__proto__' }), /đất của bạn/);
  denied(() => act(g, a.id, 'offer', { to: b.id, give: [1], get: [], giveCash: -5, getCash: 0 }), /hợp lệ/);
  denied(() => act(g, a.id, 'offer', { to: b.id, give: [1], get: [], giveCash: 0, getCash: 0 }), /đổi chủ/);
});

test('cổ điển: xây theo bộ và xây đều', () => {
  const [g, a] = start('coDien');
  give(g, a, 1);
  denied(() => act(g, a.id, 'build', { pos: 1 }), /đủ bộ/);
  give(g, a, 3);
  act(g, a.id, 'build', { pos: 1 });
  denied(() => act(g, a.id, 'build', { pos: 1 }), /đều/);
  denied(() => act(g, a.id, 'dropLand', { pos: 3 }), /bán hết nhà/);
});

test('nhanh: ghé đất mình xây tối đa 3 cấp', () => {
  const [g, a] = start('nhanh');
  applyRoll(g, [1, 2]);
  act(g, a.id, 'buy');
  for (let i = 0; i < 3; i++) act(g, a.id, 'build', { pos: 3 });
  denied(() => act(g, a.id, 'build', { pos: 3 }), /3 cấp/);
  act(g, a.id, 'end');
  assert.notEqual(g.players[g.turn], a);
});

test('mua lại đất: trả tiền thuê xong mới hỏi, giá gấp đôi, giữ nhà và xây tiếp được ngay', () => {
  const [g, a, b] = start('nhanh');
  give(g, b, 3);
  g.props[3].houses = 3;
  applyRoll(g, [1, 2]);
  assert.deepEqual([g.phase, a.cash, b.cash], ['takeover', 1428, 1572]);
  denied(() => act(g, b.id, 'take'), /lượt/);
  act(g, a.id, 'take');
  assert.deepEqual([a.cash, b.cash, g.props[3].owner, g.props[3].houses], [1008, 1992, a.id, 3]);
  act(g, a.id, 'build', { pos: 3, level: 5 });
  assert.equal(g.props[3].houses, 5);
});

test('mua lại đất: bỏ qua hoặc hết giờ thì thôi, ra đôi vẫn được đổ tiếp', () => {
  for (const skip of [(g, a) => act(g, a.id, 'pass'), g => timeout(g)]) {
    const [g, a, b] = start('nhanh');
    give(g, b, 6);
    applyRoll(g, [3, 3]);
    assert.equal(g.phase, 'takeover');
    skip(g, a);
    assert.deepEqual([g.phase, g.players[g.turn], g.props[6].owner], ['roll', a, b.id]);
  }
});

test('mua lại đất: chỉ hỏi khi mua được', () => {
  const asked = (dice, pos, houses, extra, setup = () => {}, preset = 'nhanh') => {
    const [g, a, b] = start(preset, 2, extra);
    give(g, b, pos);
    g.props[pos].houses = houses;
    setup(g, a, b);
    applyRoll(g, dice);
    return g.phase === 'takeover';
  };
  assert.ok(asked([1, 2], 3, 4));
  assert.ok(asked([1, 2], 3, 0, {}, (g, a) => { a.pass = 1; })); // được miễn tiền thuê vẫn mua lại được
  assert.ok(!asked([1, 2], 3, 5)); // đã có biểu tượng
  assert.ok(!asked([2, 3], 5, 0)); // điểm du lịch
  assert.ok(!asked([1, 2], 3, 3, {}, (g, a) => { a.cash = 400; }));
  assert.ok(!asked([1, 2], 3, 0, { takeover: false }));
  assert.ok(!asked([1, 2], 3, 0, {}, undefined, 'coDien'));
  assert.ok(asked([1, 2], 3, 0, { takeover: true }, undefined, 'coDien'));
  assert.ok(!asked([1, 2], 3, 0, { takeover: true }, (g, a, b) => { give(g, b, 1); g.props[1].houses = 1; }, 'coDien')); // xây theo bộ thì không xé lẻ bộ đã có nhà
});

test('mua lại đất: đất vừa đấu giá xong hoặc vừa đổi chủ thì không mua lại được', () => {
  const [g, a, b] = start('coDien', 2, { takeover: true });
  applyRoll(g, [1, 2]);
  act(g, a.id, 'pass');
  act(g, b.id, 'bid', { amount: 10 });
  timeout(g);
  assert.deepEqual([g.props[3].owner, g.phase, g.players[g.turn]], [b.id, 'roll', b]);
  const [h, c, d] = start('nhanh');
  give(h, d, 3);
  applyRoll(h, [1, 2]);
  h.props[3].owner = null;
  denied(() => act(h, c.id, 'take'), /Không mua lại/);
  act(h, c.id, 'pass');
  assert.equal(h.players[h.turn], d);
});

test('xong công trình cấp 5 thì báo để máy chờ cảnh khánh thành, cấp thấp hơn thì không', () => {
  const [g, a] = start('coDien');
  give(g, a, 1); give(g, a, 3);
  a.cash = 9000;
  act(g, a.id, 'build', { pos: 1, level: 4 });
  assert.deepEqual(g.moves, []);
  act(g, a.id, 'build', { pos: 1, level: 5 });
  assert.deepEqual(g.moves.map(m => m.done).sort(), [1, 3]);
});

test('xây thẳng lên cấp muốn có, trả tiền một lần', () => {
  const [g, a] = start('nhanh');
  applyRoll(g, [1, 2]);
  act(g, a.id, 'buy');
  const cash = a.cash;
  for (const level of [0, -1, 6, 1.5, '2', null]) denied(() => act(g, a.id, 'build', { pos: 3, level }), /hợp lệ/);
  denied(() => act(g, a.id, 'build', { pos: 3, level: 4 }), /3 cấp/);
  act(g, a.id, 'build', { pos: 3, level: 2 });
  assert.deepEqual([g.props[3].houses, a.cash], [2, cash - 100]);
  denied(() => act(g, a.id, 'build', { pos: 3, level: 4 }), /3 cấp/); // đã dùng 2 trên 3 cấp của lần ghé
  act(g, a.id, 'build', { pos: 3, level: 3 });
  assert.deepEqual([g.props[3].houses, a.cash], [3, cash - 150]);

  const [c, b] = start('coDien'); // theo bộ thì cả bộ cùng lên, ô thấp hơn trả nhiều hơn
  give(c, b, 1);
  denied(() => act(c, b.id, 'build', { pos: 1, level: 2 }), /đủ bộ/);
  give(c, b, 3);
  act(c, b.id, 'build', { pos: 1 });
  b.cash = 440;
  denied(() => act(c, b.id, 'build', { pos: 3, level: 5 }), /đủ tiền/);
  assert.deepEqual([c.props[1].houses, c.props[3].houses, b.cash], [1, 0, 440]);
  b.cash = 450;
  act(c, b.id, 'build', { pos: 3, level: 5 });
  assert.deepEqual([c.props[1].houses, c.props[3].houses, b.cash, b.hotels], [5, 5, 0, 2]);
});

test('ba lần đổ đôi vào tù, lần thứ ba không ra đôi thì nộp phạt', () => {
  const [g, a, b] = start('coDien');
  g.doubles = 2;
  applyRoll(g, [2, 2]);
  assert.deepEqual([a.pos, a.jail], [10, 1]);
  for (let i = 0; i < 3; i++) {
    g.turn = 0; g.phase = 'roll';
    applyRoll(g, [1, 2]);
  }
  assert.deepEqual([a.pos, a.jail, a.cash], [13, 0, 1450]);
  assert.ok(b);
});

test('đấu giá: người trả cao nhất được đất', () => {
  const [g, a, b] = start('coDien');
  applyRoll(g, [1, 2]);
  act(g, a.id, 'pass');
  act(g, b.id, 'bid', { amount: 20 });
  denied(() => act(g, a.id, 'bid', { amount: 20 }), /cao hơn/);
  denied(() => act(g, a.id, 'bid', { amount: 5000 }), /đủ tiền/);
  timeout(g);
  assert.equal(g.props[3].owner, b.id);
  assert.equal(b.cash, 1480);
});

test('đấu giá hết tiền thì đề nghị trao đổi cũ tự mất', () => {
  const [g, a, b] = start('coDien');
  give(g, a, 1);
  applyRoll(g, [1, 2]);
  act(g, a.id, 'pass');
  act(g, b.id, 'offer', { to: a.id, give: [], get: [1], giveCash: 1000, getCash: 0 });
  assert.equal(g.trades.length, 1);
  act(g, b.id, 'bid', { amount: 1400 });
  timeout(g);
  assert.equal(g.trades.length, 0);
});

test('trao đổi: đổi đất và tiền, đề nghị cũ tự mất', () => {
  const [g, a, b] = start('coDien');
  give(g, a, 1); give(g, b, 3);
  act(g, a.id, 'offer', { to: b.id, give: [1], get: [3], giveCash: 100, getCash: 0 });
  const { id } = g.trades[0];
  denied(() => act(g, 'x', 'answer', { id, yes: true }), /không còn/);
  act(g, b.id, 'answer', { id, yes: true });
  assert.deepEqual([g.props[1].owner, g.props[3].owner, a.cash, b.cash], [b.id, a.id, 1400, 1600]);
  denied(() => act(g, b.id, 'answer', { id, yes: true }), /không còn/);
});

test('trao đổi: trả giá lại thì lời mời cũ của bên kia mất, từ chối thì ghi nhật ký', () => {
  const [g, a, b] = start('coDien');
  give(g, a, 1); give(g, b, 3);
  act(g, a.id, 'offer', { to: b.id, give: [], get: [3], giveCash: 60, getCash: 0 });
  act(g, b.id, 'offer', { to: a.id, give: [3], get: [], giveCash: 0, getCash: 90 });
  assert.deepEqual(g.trades.map(t => t.from), [b.id]);
  act(g, a.id, 'answer', { id: g.trades[0].id, yes: false });
  assert.match(g.log.at(-1), new RegExp(`${a.name} từ chối đổi với ${b.name}`));
});

test('nợ: bán đất trả nợ, không đủ thì phá sản và chủ nợ nhận đất', () => {
  const [g, a, b] = start('coDien');
  give(g, a, 1, 5); give(g, b, 37, 39);
  g.props[39].houses = 5;
  a.pos = 36; a.cash = 50;
  applyRoll(g, [1, 2]);
  assert.equal(g.phase, 'debt');
  act(g, a.id, 'dropLand', { pos: 5 });
  assert.equal(a.cash, 150);
  timeout(g);
  assert.ok(a.dead);
  assert.equal(g.winner.id, b.id);
  assert.deepEqual([g.props[5].owner, g.props[5].mort], [b.id, true]);
  assert.equal(b.cash, 1500 + 150 + 30);
});

test('nhanh: lễ hội nhân đôi, bến xe đi ô tùy chọn, đủ 4 điểm du lịch thắng', () => {
  const [g, a, b] = start('nhanh');
  give(g, a, 5, 15, 25);
  a.pos = 17;
  applyRoll(g, [1, 2]);
  assert.equal(g.phase, 'festival');
  act(g, a.id, 'festival', { pos: 5 });
  assert.equal(rent(g, 5), 200);
  b.pos = 27;
  applyRoll(g, [1, 2]);
  assert.ok(b.bus);
  a.bus = true;
  act(g, a.id, 'travel', { pos: 35 });
  act(g, a.id, 'buy');
  assert.equal(g.winner.id, a.id);
});

test('thẻ lì xì không làm người khác âm tiền', () => {
  const [g, a, b] = start('nhanh');
  b.cash = 10;
  playCard(g, 'khiVan', { text: '', each: 30 });
  assert.deepEqual([a.cash, b.cash], [1510, 0]);
});

test('người vắng mặt được máy đi thay, quay lại thì có đủ giờ', () => {
  const [g, a] = start('nhanh');
  timeout(g);
  assert.ok(a.away);
  g.turn = 0; g.phase = 'roll';
  act(g, a.id, 'back');
  assert.ok(!a.away && g.deadline - Date.now() > 20_000);
});

test('thẻ dẫn tới ô rút thẻ khác thì cả hai thẻ đều được diễn, đúng thứ tự', () => {
  const [g, a] = start('coDien');
  a.pos = 36;
  playCard(g, 'coHoi', CARDS.coHoi.find(c => c.back));
  assert.equal(g.moves[0].card.deck, 'coHoi');
  assert.equal(g.moves[1].to, 33);
  assert.equal(g.moves[2].card.deck, 'khiVan');
});

const card = id => Object.entries(CARDS).flatMap(([deck, list]) => list.filter(c => c.id === id).map(c => [deck, c]))[0];
const use = (g, id) => playCard(g, ...card(id));

test('rút hết bộ mới gặp lại thẻ cũ', () => {
  const [g] = start('nhanh');
  for (const [deck, list] of Object.entries(CARDS)) {
    for (let n = 0; n < 2; n++) assert.equal(new Set(list.map(() => draw(g, deck).id)).size, list.length);
  }
  const ids = Object.values(CARDS).flat().map(c => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test('thẻ động tới người khác: đổi chỗ, kẹt xe, tụ về, bắt người giàu nhất', () => {
  let [g, a, b, c] = start('coDien', 3);
  a.pos = 7; b.pos = 20; c.pos = 1; b.cash = 3000;
  use(g, 'xeom');
  assert.deepEqual([a.pos, b.pos, a.cash], [20, 7, 1500]);
  [g, a, b, c] = start('coDien', 3);
  b.pos = 1; c.pos = 10; c.jail = 1;
  use(g, 'ketxe');
  assert.deepEqual([b.pos, c.pos], [0, 10]); // không lùi qua Xuất phát, người trong tù đứng yên
  [g, a, b, c] = start('coDien', 3);
  a.pos = 17; c.pos = 10; c.jail = 1;
  use(g, 'angio');
  assert.deepEqual([b.pos, c.pos], [17, 10]);
  [g, a, b, c] = start('coDien', 3);
  b.cash = 3000;
  use(g, 'thanhtra');
  assert.deepEqual([b.pos, b.jail, a.jail, g.players[g.turn]], [10, 1, 0, b]);
});

test('thẻ giữ lại: miễn tiền thuê một lần, nghỉ một lượt, vé xe, đổ thêm', () => {
  const [g, a, b] = start('coDien');
  give(g, b, 1, 3);
  a.pos = 38; a.pass = 1;
  applyRoll(g, [1, 2]);
  assert.deepEqual([a.pos, a.pass, a.cash], [1, 0, 1700]);
  g.turn = 0; g.phase = 'roll';
  use(g, 'anoc');
  assert.equal(g.players[g.turn], b);
  use(g, 'vexe');
  act(g, b.id, 'end');
  assert.ok(b.bus && !a.skip && g.players[g.turn] === b); // a nghỉ lượt nên lại tới b
  use(g, 'caphe');
  assert.deepEqual([g.phase, g.players[g.turn]], ['roll', b]);
});

test('thẻ nhà đất: xây tặng theo luật của phòng, sập nhà vẫn đều, cho đất, lễ hội', () => {
  let [g, a, b] = start('coDien');
  give(g, a, 37);
  use(g, 'thoxay');
  assert.deepEqual([a.cash, g.props[37].houses], [1550, 0]); // chưa đủ bộ thì nhận tiền
  g.turn = 0; give(g, a, 39); g.props[37].houses = 1;
  use(g, 'thoxay');
  assert.deepEqual([a.cash, g.props[39].houses], [1550, 1]);
  g.turn = 0; g.props[37].houses = 2; give(g, b, 1); g.props[1].houses = 1;
  use(g, 'locxoay');
  assert.deepEqual([g.props[37].houses, g.props[39].houses, g.props[1].houses], [1, 1, 0]);
  g.turn = 0;
  use(g, 'manhdat');
  assert.equal(g.props[3].owner, a.id);
  g.turn = 0;
  use(g, 'mualan');
  assert.equal(g.festival, 39);
  [g, a] = start('nhanh');
  give(g, a, 5, 15, 25);
  for (const i of [1, 3, 6, 8, 9, 11, 13, 12, 14, 16, 18, 19, 28]) g.props[i].owner = 'p1';
  use(g, 'manhdat');
  assert.equal(g.winner.id, a.id); // ô được cho là điểm du lịch thứ tư
});

test('thẻ tiền: không ai âm tiền, thua bầu cua mà hết tiền thì thành nợ', () => {
  const [g, a, b, c] = start('coDien', 3);
  a.cash = 30; b.cash = 900; c.cash = 10;
  use(g, 'trangnguyen');
  assert.equal(a.cash, 0);
  assert.equal(b.cash + c.cash, 940);
  g.turn = 0;
  use(g, 'lalanh');
  assert.equal(a.cash, 120);
  g.turn = 0;
  use(g, 'trano');
  assert.equal(a.cash, 200);
  g.turn = 0; a.cash = 20;
  playCard(g, 'khiVan', { id: 'baucua', text: '', lucky: [-50] });
  assert.deepEqual([g.phase, g.debt.amount], ['debt', 50]);
});

test('sang lượt người khác thì thẻ cũ không còn', () => {
  const [g] = start('nhanh');
  playCard(g, 'khiVan', { text: 'x', cash: 40 });
  assert.equal(g.card, null);
});

test('đất đang cầm cố thì không xây được, kể cả khi xây theo luật ghé đất', () => {
  const [g, a] = start('nhanh', 2, { mortgage: true });
  give(g, a, 3);
  g.props[3].mort = true;
  applyRoll(g, [1, 2]);
  assert.match(buildError(g, a, 3), /chuộc/);
});

test('đang chọn chỗ lễ hội mà đổi hết đất thì qua lượt, không đứng chờ', () => {
  const [g, a, b] = start('nhanh', 2, { trade: true });
  give(g, a, 1);
  act(g, a.id, 'offer', { to: b.id, give: [1], get: [], giveCash: 0, getCash: 50 });
  a.pos = 17;
  applyRoll(g, [1, 2]);
  assert.equal(g.phase, 'festival');
  act(g, b.id, 'answer', { id: g.trades[0].id, yes: true });
  assert.equal(g.players[g.turn], b);
});

// Chơi ngẫu nhiên nhiều ván, sau mỗi bước kiểm tra trạng thái vẫn hợp lệ.
for (const preset of ['nhanh', 'coDien', 'luật trộn']) {
  test(`giả lập 300 ván ${preset}`, () => {
    const pick = list => list[Math.floor(Math.random() * list.length)];
    const ends = {}, rounds = [];
    for (let n = 0; n < 300; n++) {
      const mixed = () => Object.fromEntries(Object.entries(SETTINGS).map(([k, { opts }]) => [k, pick(opts)[0]]));
      const [g] = start(preset, 2 + n % 3, { nhanh: {}, coDien: { rounds: 50 } }[preset] ?? { ...mixed(), rounds: 50 });
      let steps = 0;
      while (g.phase !== 'over') {
        assert.ok(++steps < 20_000, `ván không kết thúc, đang ở ${g.phase}`);
        const p = g.players[g.turn], mine = owned(g, p.id), any = pick(g.players);
        const tries = {
          roll: [['build', { pos: pick(mine) }], ['build', { pos: pick(mine), level: pick([1, 2, 3, 4, 5]) }], ['redeem', { pos: pick(mine) }], ['travel', { pos: pick([...BOARD.keys()]) }], ['roll'], ['roll']],
          buy: [['buy'], ['buy'], ['pass']],
          takeover: [['take'], ['pass']],
          auction: [['bid', { amount: (g.auction?.bid ?? 0) + 10 }]],
          debt: [['sellHouse', { pos: pick(mine) }], ['dropLand', { pos: pick(mine) }]],
          festival: [['festival', { pos: pick(mine) }]],
          train: [['ride', { pos: pick(SPOTS) }], ['stay']],
          khe: [['pick'], ['pick'], ['home']],
          end: [['build', { pos: pick(mine.filter(i => !buildError(g, p, i))) }], ['build', { pos: pick(mine), level: pick([1, 2, 3, 4, 5]) }], ['end']],
        }[g.phase];
        const roll = Math.random();
        try {
          if (roll < 0.0005) act(g, any.id, 'quit');
          else if (roll < 0.05) timeout(g);
          else if (roll < 0.1) act(g, any.id, 'offer', { to: pick(g.players).id, give: owned(g, any.id).slice(0, 1), get: [], giveCash: 0, getCash: 50 });
          else if (roll < 0.15 && g.trades.length) act(g, g.trades[0].to, 'answer', { id: g.trades[0].id, yes: Math.random() < 0.5 });
          else act(g, g.phase === 'auction' ? any.id : p.id, ...pick(tries));
        } catch (e) { if (!(e instanceof RuleError)) throw e; if (g.phase === 'auction' || g.phase === 'debt') timeout(g); }
        g.moves = [];
        for (const q of g.players) {
          assert.ok(Number.isInteger(q.cash) && q.cash >= 0, `tiền sai: ${q.cash}`);
          if (q.dead) assert.equal(owned(g, q.id).length, 0);
        }
        for (const q of Object.values(g.props)) assert.ok(q.houses >= 0 && q.houses <= 5 && !(q.mort && q.houses) && (q.owner || !q.houses));
        if (g.phase !== 'over') assert.ok(!g.players[g.turn].dead || g.phase === 'auction');
      }
      assert.ok(worth(g, g.players.find(p => p.id === g.winner.id)) >= 0);
      ends[g.winner.reason] = (ends[g.winner.reason] ?? 0) + 1;
      rounds.push(g.round);
    }
    assert.ok(Object.keys(ends).length > 1, 'ván nào cũng kết thúc giống nhau');
    console.log(preset, ends, 'số vòng trung vị', rounds.sort((a, b) => a - b)[150]);
  });
}

test('thẻ nào cũng có hình và cảnh diễn riêng', () => {
  for (const { id } of Object.values(CARDS).flat()) assert.ok(ART[id] && SCENE[id]?.length > 2, `${id} thiếu hình hoặc cảnh`);
});
