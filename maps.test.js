import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD, CARDS, MAPS, PRESETS, SETTINGS, SPOTS, boardOf, cardText, hoard, rent, squareName, tide } from './public/board.js';
import { RuleError, act, applyRoll, cleanSettings, newGame, timeout } from './game.js';
import { decide } from './bot.js';

const cards = Object.values(CARDS).flat();

for (const [id, map] of Object.entries(MAPS)) test(`bàn ${map.name} đủ tên, vùng và biểu tượng, giữ nguyên giá`, () => {
  const board = boardOf({ map: id }), lands = board.filter(s => s.price && s.type !== 'util');
  assert.equal(board.length, 40);
  assert.ok(board[map.cover].house);
  assert.equal(new Set(lands.map(s => s.name)).size, lands.length, 'tên bị trùng');
  board.forEach((s, i) => {
    for (const key of ['type', 'price', 'house', 'group']) assert.equal(s[key], BOARD[i][key]);
    if (s.price && s.type !== 'util') assert.ok(s.name && s.area, `ô ${i} thiếu tên hoặc vùng`);
    if (s.house) assert.ok(s.mark, `ô ${i} thiếu tên công trình`);
    if (id !== 'viet' && s.house) assert.ok(map.squares[i], `ô ${i} còn tên của bàn ba miền`);
  });
  for (const card of Object.keys(map.cards)) assert.ok(cards.some(c => c.id === card), `không có thẻ ${card}`);
});

test('chọn bản đồ đi vào tên ô và chữ trên thẻ, thiếu hay sai thì về bàn ba miền', () => {
  assert.equal(cleanSettings({ map: 'nhat' }).map, 'nhat');
  assert.equal(cleanSettings({ map: 'sao hoa' }).map, 'viet');
  assert.equal(cleanSettings(null).map, SETTINGS.map.opts[0][0]);
  assert.equal(squareName(39, { map: 'nhat' }), 'Tokyo');
  assert.equal(squareName(39, {}), BOARD[39].name); // ván lưu từ trước
  const id = Object.keys(MAPS.gioi.cards)[0], card = cards.find(c => c.id === id);
  assert.notEqual(cardText(card, { map: 'gioi' }), card.text);
  assert.equal(cardText(card, {}), card.text);
  assert.equal(newGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], cleanSettings({ map: 'anh' })).settings.map, 'anh');
});

/* Trò riêng của từng bản đồ */
const start = (map, extra) => { const g = newGame(['a', 'b', 'c'].map(id => ({ id, name: id.toUpperCase() })), cleanSettings({ ...PRESETS.nhanh, map, ...extra })); return [g, ...g.players]; };
const denied = (fn, re) => assert.throws(fn, e => e instanceof RuleError && re.test(e.message));

test('mỗi bản đồ có một trò riêng, không trùng nhau', () => {
  const tricks = Object.values(MAPS).map(m => m.trick);
  assert.ok(tricks.every(t => t.icon && t.name && t.text));
  assert.equal(new Set(tricks.map(t => t.name)).size, tricks.length);
});

test('Ba miền: ngập thì khỏi trả tiền thuê, vòng sau phù sa thì gấp đôi, lần lượt cả ba miền', () => {
  const [g, a, b] = start('viet');
  const at = round => { g.round = round; const { region, state } = tide(g); return `${region} ${state}`; };
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(at), ['nam sap', 'nam sap', 'nam ngap', 'nam phusa', 'trung sap', 'trung ngap', 'trung phusa', 'bac sap', 'bac ngap', 'bac phusa', 'nam sap', 'nam ngap']);
  g.props[3].owner = b.id; g.props[11].owner = b.id;
  const dry = (g.round = 1, rent(g, 3)), other = rent(g, 11);
  g.round = 4;
  assert.deepEqual([rent(g, 3), rent(g, 11)], [dry * 2, other]);
  g.round = 3;
  a.pass = 1;
  applyRoll(g, [1, 2]);
  assert.deepEqual([rent(g, 3), a.cash, b.cash, a.pass], [0, 1500, 1500, 1]); // vé miễn thuê không bị phí
  assert.equal(tide(start('nhat')[0]), null);
});

test('Nhật Bản: tới ga thì đi tàu được đúng một chuyến, không nhận tiền qua Xuất phát, hết giờ thì ở lại', () => {
  const [g, a, b] = start('nhat');
  a.pos = 32;
  applyRoll(g, [1, 2]);
  assert.equal(g.phase, 'buy');
  act(g, a.id, 'buy');
  assert.equal(g.phase, 'train');
  denied(() => act(g, b.id, 'ride', { pos: 5 }), /lượt/);
  for (const pos of [35, 6, '5', undefined]) denied(() => act(g, a.id, 'ride', { pos }), /ga khác/);
  act(g, a.id, 'ride', { pos: 5 });
  assert.deepEqual([a.pos, a.cash, g.props[5].owner], [5, 1300, null]); // đã mua ga 35 nên không mua thêm
  assert.equal(g.players[g.turn], b);
  g.props[5].owner = a.id;
  b.pos = 1;
  applyRoll(g, [2, 2]); // ra đôi, trả tiền thuê ở ga của A
  assert.equal(g.phase, 'train');
  timeout(g);
  assert.deepEqual([g.phase, g.players[g.turn], b.pos], ['roll', b, 5]); // vẫn còn lượt đổ thêm
  const [v, x] = start('viet');
  x.pos = 2;
  applyRoll(v, [1, 2]);
  act(v, x.id, 'buy');
  assert.notEqual(v.phase, 'train');
});

test('Nhật Bản: mỗi lượt chỉ mua được một ga, kể cả khi ra đôi hoặc mua qua đấu giá, lượt sau lại mua được', () => {
  const [g, a, b, c] = start('nhat');
  a.pos = 3;
  applyRoll(g, [1, 1]);
  act(g, a.id, 'buy');
  act(g, a.id, 'stay');
  applyRoll(g, [5, 5]); // vẫn trong lượt đó, tới ga 15
  assert.deepEqual([a.pos, g.phase, g.props[15].owner], [15, 'train', null]);
  act(g, a.id, 'stay');
  applyRoll(g, [1, 2]); // ga không chặn việc mua đất thường
  if (g.phase === 'buy') act(g, a.id, 'pass');
  assert.equal(g.players[g.turn], b);
  b.pos = 2;
  applyRoll(g, [1, 2]); // ga của A: trả tiền thuê rồi đi tàu tới ga trống vẫn mua được
  act(g, b.id, 'ride', { pos: 25 });
  act(g, b.id, 'buy');
  assert.equal(g.props[25].owner, b.id);
  g.turn = 2; g.phase = 'end';
  act(g, c.id, 'end');
  a.pos = 32;
  applyRoll(g, [1, 2]);
  assert.equal(g.phase, 'buy'); // sang lượt mới

  const [d, x, y] = start('nhat', { auction: true });
  x.pos = 2;
  applyRoll(d, [1, 2]);
  act(d, x.id, 'pass');
  act(d, x.id, 'bid', { amount: 10 });
  timeout(d);
  assert.deepEqual([d.props[5].owner, d.phase], [x.id, 'train']);
  assert.equal(decide(d, x.id)[0], 'stay'); // máy không đi tàu chỉ để mua ga nữa
  act(d, x.id, 'ride', { pos: 15 });
  assert.deepEqual([d.props[15].owner, d.players[d.turn]], [null, y]);
});

test('Nước Anh: thuế vào túi Robin Hood, người giàu nhất gặp thì mất 10%, người khác gặp thì ôm cả túi', () => {
  const [g, a, b, c] = start('anh');
  g.robin.pos = 20;
  applyRoll(g, [1, 3]); // thuế thu nhập
  assert.deepEqual([a.cash, g.robin.bag], [1300, 200]);
  g.robin.pos = 3; b.cash = 1600;
  applyRoll(g, [1, 2]);
  assert.deepEqual([b.cash, g.robin.bag], [1440, 360]);
  act(g, b.id, 'pass');
  g.robin.pos = 7 + 3; c.cash = 1000; c.pos = 3;
  applyRoll(g, [3, 4]);
  assert.deepEqual([c.cash, g.robin.bag > 0], [1360, true]); // sang vòng mới nên túi lại có tiền
  assert.equal(g.players.reduce((n, p) => n + p.cash, g.robin.bag), 1300 + 1440 + 1000 + 360);
});

test('Cổ tích: ra đảo nhặt vàng, dừng thì mang về, rơi thì mất hết phần đang ôm, ra đôi vẫn đổ tiếp', () => {
  const visit = (extra, dice = [1, 2]) => { const [g, a, b] = start('cotich', extra); a.pos = 5 - dice[0] - dice[1]; if (a.pos < 0) a.pos += 40; g.props[5].owner = a.id; applyRoll(g, dice); return [g, a, b]; };
  const [g, a, b] = visit();
  assert.deepEqual([g.phase, g.khe], ['khe', { n: 0, bag: 0, gold: [100, 150, 250, 400, 600] }]);
  denied(() => act(g, b.id, 'pick'), /lượt/);
  assert.equal(decide(g, a.id)[0], 'pick');
  act(g, a.id, 'pick'); // lần đầu không bao giờ rơi
  assert.deepEqual([g.khe.bag, a.cash, g.phase], [100, 1500, 'khe']);
  act(g, a.id, 'home');
  assert.deepEqual([a.cash, g.khe, g.players[g.turn]], [1600, null, b]);
  denied(() => act(g, a.id, 'pick'), /lượt/);

  const ends = new Set();
  for (let k = 0; ends.size < 2; k++) { // lần nhặt thứ năm: hoặc rơi mất hết, hoặc chim tự chở về với cả túi
    assert.ok(k < 1000);
    const [h, x] = visit();
    Object.assign(h.khe, { n: 4, bag: 900 });
    act(h, x.id, 'pick');
    assert.equal(h.khe, null);
    ends.add(x.cash);
  }
  assert.deepEqual([...ends].sort(), [1500, 3000]);

  const [d, x] = visit({}, [1, 1]);
  timeout(d); // hết giờ khi chưa ra đảo thì ở lại
  assert.deepEqual([d.phase, d.players[d.turn], x.cash], ['roll', x, 1500]);
  const [m, y] = visit();
  for (const [n, bag, move] of [[3, 500, 'pick'], [4, 900, 'home']]) { Object.assign(m.khe, { n, bag }); assert.equal(decide(m, y.id)[0], move); }
  timeout(m); // hết giờ giữa chừng thì mang về phần đã nhặt
  assert.equal(y.cash, 2400);
  const top = who => { const [q, z, t] = start('cotich'); q.props[39] = { owner: [z, t][who].id, houses: 5, mort: false }; return [hoard(q, z.id).reduce((s, x) => s + x), rent(q, 39)]; };
  assert.equal(top(0)[0], 1500); // đất đắt của chính mình thì không tính
  const [all, toll] = top(1);
  assert.ok(Math.abs(all - 3 * toll) <= 25, `${all} so với tiền thuê ${toll}`);
  assert.notEqual(visit({ trick: false })[0].phase, 'khe');
});

test('tắt trò riêng thì bàn nào cũng chơi như thường, phòng cũ chưa có nút này thì vẫn bật', () => {
  assert.equal(cleanSettings(null).trick, true);
  const [v] = start('viet', { trick: false });
  v.round = 3;
  assert.equal(tide(v), null);
  const [n, a] = start('nhat', { trick: false });
  a.pos = 2;
  applyRoll(n, [1, 2]);
  act(n, a.id, 'buy');
  assert.notEqual(n.phase, 'train');
  assert.equal(start('anh', { trick: false })[0].robin, undefined);
  assert.equal(start('gioi', { trick: false })[1].stamps, undefined);
  delete v.settings.trick;
  assert.equal(tide(v).state, 'ngap');
});

test('World Tour: dấu mới được thưởng gấp đôi dấu trước, châu cũ không có thưởng, đủ năm châu thì đổi hộ chiếu', () => {
  const [g, a] = start('gioi'), cash = a.cash, got = [];
  for (const pos of [1, 3, 5, 13, 16, 29]) { // Phi, Phi, Á, Âu, Mỹ, Úc
    Object.assign(g, { turn: 0, phase: 'roll' });
    Object.assign(a, { pos: pos - 3, bus: false, jail: 0 });
    if (pos < 3) a.pos += 40;
    const before = a.cash;
    applyRoll(g, [1, 2]);
    got.push(a.cash - before - (pos < 3 ? 200 : 0));
  }
  assert.deepEqual(got, [20, 0, 40, 80, 160, 320]);
  assert.deepEqual([a.stamps, a.cash], [[], cash + 620 + 200]);
});

for (const map of Object.keys(MAPS)) for (const preset of ['nhanh', 'coDien']) test(`4 máy chơi 25 ván ${preset} trên bàn ${MAPS[map].name} tới hết`, () => {
  for (let n = 0; n < 25; n++) {
    const g = newGame([0, 1, 2, 3].map(t => ({ id: `p${t}`, name: `P${t}`, token: t })), cleanSettings({ ...PRESETS[preset], rounds: 30, map }));
    for (let k = 0; g.phase !== 'over'; k++) {
      assert.ok(k < 30_000, `ván không kết thúc, đang ở ${g.phase}`);
      const ready = g.players.flatMap(p => { const m = decide(g, p.id); return m ? [[p.id, ...m]] : []; });
      if (ready.length) act(g, ...ready[Math.floor(Math.random() * ready.length)]); else timeout(g);
    }
  }
});
