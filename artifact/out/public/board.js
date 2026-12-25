// Dữ liệu bàn cờ và các phép tính chỉ đọc, dùng chung cho server và trình duyệt.
import { MAPS } from './maps.js';
export { MAPS };

const city = (name, group, price, house, region, mark) => ({ type: 'city', name, group, price, house, region, mark }); // mark: biểu tượng dựng xong ở cấp 5
const spot = (name, region) => ({ type: 'spot', name, group: 'spot', price: 200, region });
const util = name => ({ type: 'util', name, group: 'util', price: 150 });
const chance = { type: 'card', deck: 'coHoi', name: 'Cơ hội' };
const fate = { type: 'card', deck: 'khiVan', name: 'Khí vận' };

export const BOARD = [
  { type: 'go', name: 'Xuất phát' },
  city('Cà Mau', 0, 60, 50, 'nam', 'Mũi Cà Mau'), fate, city('Bạc Liêu', 0, 60, 50, 'nam', 'Điện gió Bạc Liêu'),
  { type: 'tax', name: 'Thuế thu nhập', amount: 200 },
  spot('Phú Quốc', 'nam'),
  city('Bến Tre', 1, 100, 50, 'nam', 'Trái dừa khổng lồ'), chance, city('Mỹ Tho', 1, 100, 50, 'nam', 'Chùa Vĩnh Tràng'), city('Cần Thơ', 1, 120, 50, 'nam', 'Cầu Cần Thơ'),
  { type: 'jail', name: 'Trại giam' },
  city('Kon Tum', 2, 140, 100, 'trung', 'Nhà rông Kon Tum'), util('Điện lực'), city('Pleiku', 2, 140, 100, 'trung', 'Cồng chiêng Pleiku'), city('Đà Lạt', 2, 160, 100, 'trung', 'Ga Đà Lạt'),
  spot('Côn Đảo', 'nam'),
  city('Tuy Hòa', 3, 180, 100, 'trung', 'Tháp Nhạn'), fate, city('Quy Nhơn', 3, 180, 100, 'trung', 'Tháp Đôi'), city('Nha Trang', 3, 200, 100, 'trung', 'Tháp Trầm Hương'),
  { type: 'rest', name: 'Nghỉ mát', festivalName: 'Lễ hội' },
  city('Hà Giang', 4, 220, 150, 'bac', 'Cột cờ Lũng Cú'), chance, city('Sa Pa', 4, 220, 150, 'bac', 'Nhà thờ đá Sa Pa'), city('Ninh Bình', 4, 240, 150, 'bac', 'Tràng An'),
  spot('Phong Nha', 'trung'),
  city('Huế', 5, 260, 150, 'trung', 'Ngọ Môn'), city('Hội An', 5, 260, 150, 'trung', 'Chùa Cầu'), util('Cấp nước'), city('Đà Nẵng', 5, 280, 150, 'trung', 'Cầu Rồng'),
  { type: 'arrest', name: 'Vào tù', festivalName: 'Bến xe' },
  city('Bắc Ninh', 6, 300, 200, 'bac', 'Đình Đình Bảng'), city('Hải Phòng', 6, 300, 200, 'bac', 'Cảng Hải Phòng'), fate, city('Hạ Long', 6, 320, 200, 'bac', 'Vịnh Hạ Long'),
  spot('Fansipan', 'bac'), chance,
  city('Sài Gòn', 7, 350, 200, 'nam', 'Landmark 81'), { type: 'tax', name: 'Thuế xa xỉ', amount: 100 }, city('Hà Nội', 7, 400, 200, 'bac', 'Khuê Văn Các'),
];

export const REGIONS = MAPS.viet.regions;
// Bàn của từng bản đồ: cùng giá và bộ màu với BOARD, chỉ khác tên, vùng (area là tên vùng) và biểu tượng
const BOARDS = Object.fromEntries(Object.entries(MAPS).map(([id, m]) => [id, BOARD.map((s, i) => { const q = { ...s, ...m.squares[i] }; return { ...q, area: m.regions[q.region] }; })]));
export const mapOf = settings => settings?.map ?? 'viet'; // ván lưu từ trước khi có nhiều bản đồ thì không có map
export const boardOf = settings => BOARDS[mapOf(settings)];
export const trickOf = settings => (settings.trick === false ? null : mapOf(settings)); // bản đồ có trò riêng đang bật; ván lưu từ trước khi có nút tắt thì không có trick
export const JAIL = 10;
export const JAIL_FEE = 50;
export const GO_MONEY = 200;
export const MAX_PLAYERS = 6; // đông hơn thì chờ lượt quá lâu, và mic nối từng cặp không kham nổi
export const SPOTS = [5, 15, 25, 35]; // ở Nhật Bản đây cũng là bốn ga tàu

// Mỗi thẻ có đúng một hiệu ứng, luật nằm ở playCard trong game.js, hình và cảnh diễn nằm ở cards.js theo id.
export const CARDS = {
  coHoi: [
    { id: 'veso', text: 'Chèn ơi, trúng vé số chiều thứ Bảy! Nhận 150 tr', cash: 150 },
    { id: 'saurieng', text: 'Sầu riêng trúng mùa, thương lái cân hết vườn. Nhận 100 tr', cash: 100 },
    { id: 'livestream', text: 'Livestream bán đồ si đông nghẹt, mỗi người ủng hộ bạn 25 tr', each: 25 },
    { id: 'sotdat', text: 'Sốt đất! Mỗi ô bạn đang có nhận 20 tr', perLand: 20 },
    { id: 'caove', text: 'Cào thử một tờ vé số', lucky: [0, 50, 100, 300] },
    { id: 'hoadang', text: 'Mô rứa hè? Đi Hội An thả đèn hoa đăng', to: 27 },
    { id: 'sanmay', text: 'Lên Đà Lạt săn mây, nhớ mang áo ấm', to: 14 },
    { id: 'maybay', text: 'Có việc gấp, bay ra Hà Nội ngay', to: 39, fly: true },
    { id: 'tauhoa', text: 'Tàu Thống Nhất vừa vào ga. Về Xuất phát', to: 0 },
    { id: 'phuot', text: 'Rủ nhau đi phượt tới điểm du lịch kế tiếp', nextSpot: true },
    { id: 'xedap', text: 'Gió xuôi, đạp xe thêm 4 ô', ahead: 4 },
    { id: 'quenvi', text: 'Quên ví ở nhà, quay lại 3 ô', back: 3 },
    { id: 'xeom', text: 'Bắt nhầm xe ôm, đổi chỗ với đối thủ giàu nhất', swap: true },
    { id: 'ketxe', text: 'Kẹt xe ngã tư Hàng Xanh, mọi người khác lùi 2 ô', jam: 2 },
    { id: 'vexe', text: 'Săn được vé xe giường nằm. Lượt sau tới ô nào cũng được', bus: true },
    { id: 'caphe', text: 'Làm ly cà phê sữa đá, tỉnh như sáo. Đổ thêm một lượt', again: true },
    { id: 'anoc', text: 'Ăn ốc vỉa hè đau bụng, nghỉ lượt sau', skip: true },
    { id: 'thoxay', text: 'Thợ xây làm tặng một cấp nhà. Chưa có chỗ xây thì nhận 50 tr', house: 50 },
    { id: 'bao', text: 'Bão vô, nhà bay mất mái tôn. Sửa mỗi nhà 25 tr, mỗi công trình cấp 5 trả 100 tr', repair: true },
    { id: 'locxoay', text: 'Lốc xoáy quét ngang bàn, ai có nhà cũng sập một cấp', wreck: 'all' },
    { id: 'chutro', text: 'Quen chủ trọ, lần tới ghé đất người khác khỏi trả tiền', pass: true },
    { id: 'luatsu', text: 'Có luật sư quen, được giấy bảo lãnh. Dùng để ra tù một lần', free: true },
    { id: 'dendo', text: 'Vượt đèn đỏ ngã tư, nộp phạt 50 tr', cash: -50 },
    { id: 'thanhtra', text: 'Thanh tra bất ngờ, người giàu nhất bàn vào trại giam', arrest: true },
    { id: 'hanglau', text: 'Buôn hàng lậu bị bắt quả tang. Vào trại giam', jail: true },
  ],
  khiVan: [
    { id: 'lixi', text: 'Tết đến, mỗi người lì xì cho bạn 30 tr', each: 30 },
    { id: 'banhchung', text: 'Gói bánh chưng bán Tết, khách đặt kín lịch. Nhận 100 tr', cash: 100 },
    { id: 'bunbo', text: 'Quán bún bò của mệ lên truyền hình. Nhận 80 tr', cash: 80 },
    { id: 'chonoi', text: 'Ghe chở trái cây cập chợ nổi, bán sạch trong buổi sáng. Nhận 60 tr', cash: 60 },
    { id: 'capga', text: 'Họ hàng ngoài quê gửi biếu cặp gà. Nhận 40 tr', cash: 40 },
    { id: 'heodat', text: 'Đập heo đất, nhận thêm 10% tiền đang có, nhiều nhất 200 tr', share: 0.1 },
    { id: 'baucua', text: 'Lắc bầu cua đầu năm', lucky: [-50, 50, 100, 200] },
    { id: 'trano', text: 'Đối thủ nhiều tiền nhất trả nợ cũ cho bạn 80 tr', debtor: 80 },
    { id: 'lalanh', text: 'Lá lành đùm lá rách, người ít tiền nhất nhận 120 tr', poorest: 120 },
    { id: 'suadinh', text: 'Đình làng sửa mái, người nhiều tiền nhất góp 100 tr', richest: 100 },
    { id: 'trangnguyen', text: 'Đậu trạng nguyên, khao cả làng. Đưa mỗi người 20 tr', treat: 20 },
    { id: 'damcuoi', text: 'Đám cưới liên miên cả tháng, tiền mừng hết 100 tr', cash: -100 },
    { id: 'trieucuong', text: 'Triều cường ngập xe, sửa máy hết 60 tr', cash: -60 },
    { id: 'hocphi', text: 'Đóng học phí cho con hết 80 tr', cash: -80 },
    { id: 'mocvi', text: 'Bị móc ví ngoài chợ, mất 10% tiền đang có', share: -0.1 },
    { id: 'manhdat', text: 'Ông ngoại cho mảnh đất, nhận ô rẻ nhất chưa có chủ. Hết đất thì nhận 100 tr', land: 100 },
    { id: 'mualan', text: 'Đoàn lân về múa, mở lễ hội ở ô thu tiền cao nhất của bạn. Chưa có đất thì nhận 50 tr', fest: 50 },
    { id: 'moi', text: 'Mối ăn cột, ô nhiều nhà nhất của bạn sập một cấp', wreck: 'mine' },
    { id: 'giaothua', text: 'Giao thừa rồi, về Xuất phát đón năm mới', to: 0 },
    { id: 'cachep', text: 'Cưỡi cá chép chầu trời, bay thẳng lên Fansipan', to: 35, fly: true },
    { id: 'thayboi', text: 'Thầy bói bảo xuất hành hướng Nam, xuống Cần Thơ', to: 9 },
    { id: 'angio', text: 'Nhà có giỗ, mọi người kéo hết tới ô của bạn', gather: true },
    { id: 'ngunuong', text: 'Ngủ nướng mùng Một, nghỉ lượt sau', skip: true },
    { id: 'ongba', text: 'Ông bà phù hộ, được giấy bảo lãnh. Dùng để ra tù một lần', free: true },
    { id: 'danhbac', text: 'Đánh bạc bị bắt. Vào trại giam', jail: true },
  ],
};

const yesNo = [[true, 'Bật'], [false, 'Tắt']];
export const SETTINGS = {
  map: { label: 'Bản đồ', opts: Object.entries(MAPS).map(([id, m]) => [id, m.name]) },
  trick: { opts: yesNo }, // tên và lời giới thiệu lấy theo bản đồ, ở MAPS[...].trick
  build: { label: 'Xây nhà', opts: [['land', 'Khi ghé đất mình'], ['set', 'Khi đủ bộ màu']] },
  minutes: { label: 'Thời gian ván', opts: [[0, 'Không giới hạn'], [25, '25 phút'], [45, '45 phút'], [90, '90 phút']] },
  rounds: { label: 'Số vòng', opts: [[0, 'Không giới hạn'], [20, '20 vòng'], [30, '30 vòng'], [50, '50 vòng']] },
  turn: { label: 'Giờ mỗi lượt', opts: [[20, '20 giây'], [30, '30 giây'], [45, '45 giây'], [90, '90 giây']] },
  cash: { label: 'Tiền ban đầu', opts: Array.from({ length: 19 }, (_, i) => 1000 + i * 500).map(n => [n, `${n.toLocaleString('vi-VN')} tr`]) },
  special: { label: 'Thắng nhanh', hint: 'Đủ 3 bộ màu, đủ 4 điểm du lịch, hoặc đủ thành phố một cạnh', opts: yesNo },
  festival: { label: 'Lễ hội và Bến xe', hint: 'Thay cho ô Nghỉ mát và Vào tù', opts: yesNo },
  auction: { label: 'Đấu giá', hint: 'Đất không ai mua sẽ được đem đấu giá', opts: yesNo },
  trade: { label: 'Trao đổi', hint: 'Đổi đất và tiền giữa người chơi', opts: yesNo },
  takeover: { label: 'Mua lại đất', hint: 'Trả tiền thuê xong được mua luôn thành phố đó với giá gấp đôi, trừ khi đã có biểu tượng', opts: yesNo },
  mortgage: { label: 'Cầm cố', hint: 'Cầm đất lấy tiền rồi chuộc lại', opts: yesNo },
};
export const PRESETS = {
  nhanh: { name: 'Nhanh', build: 'land', minutes: 25, rounds: 30, turn: 30, cash: 1500, special: true, festival: true, takeover: true, auction: false, trade: false, mortgage: false },
  coDien: { name: 'Cổ điển', build: 'set', minutes: 0, rounds: 0, turn: 45, cash: 1500, special: false, festival: false, takeover: false, auction: true, trade: true, mortgage: true },
};

export const squareName = (pos, settings) => { const s = boardOf(settings)[pos]; return (settings.festival && s.festivalName) || s.name; };
export const cardText = (card, settings) => MAPS[mapOf(settings)].cards[card.id] ?? card.text;
export const groupOf = pos => BOARD.flatMap((s, i) => (s.price && s.group === BOARD[pos].group ? [i] : []));
export const owned = (g, id) => Object.keys(g.props).map(Number).filter(i => g.props[i].owner === id);
const hasAll = (g, id, list) => list.every(i => g.props[i].owner === id);

// Bàn Ba miền: ba vòng một nhịp. Vòng 3 miền Nam ngập, vòng 4 có phù sa, vòng 5 nghỉ, vòng 6 tới miền Trung...
export function tide(g) { // state: 'ngap', 'phusa', hoặc 'sap' là miền sắp ngập
  if (trickOf(g.settings) !== 'viet') return null;
  const beat = g.round < 3 ? 2 : g.round % 3, n = Math.floor(g.round / 3) - (beat < 2 ? 1 : 0);
  return { region: ['nam', 'trung', 'bac'][n % 3], state: ['ngap', 'phusa', 'sap'][beat] };
}
export const soaked = (g, pos) => { const t = tide(g); return t && t.region === BOARD[pos].region ? t.state : null; };
// Bàn Nước Anh: người giàu nhất trong mắt Robin Hood, bằng tiền nhau thì không ai
export const moneyed = g => { const [a, b] = g.players.filter(p => !p.dead).sort((x, y) => y.cash - x.cash); return a.cash > (b?.cash ?? 0) ? a : null; };
// Bàn World Tour: tiền thưởng của dấu thứ n trong hộ chiếu
export const stampPrize = n => 20 * 2 ** (n - 1);
// Bàn Cổ tích: ra đảo vàng, mỗi lần nhặt là [mấy phần 30 của kho vàng, phần trăm bị nặng túi rơi xuống biển]
export const KHE = [[2, 0], [3, 10], [5, 25], [8, 40], [12, 55]];
// Kho vàng ít nhất bằng tiền ban đầu, về sau gấp ba tiền thuê đắt nhất của đối thủ, để cuối ván vẫn đáng tham: nhặt ba lần là đủ trả ô đó. Trả về số vàng của từng lần nhặt
export const hoard = (g, id) => {
  const top = Math.max(g.settings.cash, 3 * Math.max(...Object.keys(g.props).map(i => (g.props[i].owner !== id && g.props[i].owner && !g.props[i].mort ? rent(g, +i) : 0))));
  return KHE.map(([part]) => Math.round(top * part / 300) * 10);
};

// Tiền thuê nhà = giá gốc nhân hệ số theo cấp nhà, cấp 5 là biểu tượng của thành phố.
const HOUSE_RENT = [1, 5, 14, 36, 48, 60];
export const cityRent = (pos, houses) => (BOARD[pos].price / 10 - 4) * HOUSE_RENT[houses];

export function rent(g, pos) {
  const { owner, houses } = g.props[pos];
  const group = groupOf(pos);
  const count = group.filter(i => g.props[i].owner === owner).length;
  let r;
  if (BOARD[pos].type === 'spot') r = 25 * 2 ** (count - 1);
  else if (BOARD[pos].type === 'util') r = (g.dice[0] + g.dice[1]) * (count === 2 ? 10 : 4);
  else r = cityRent(pos, houses) * (houses === 0 && count === group.length ? 2 : 1);
  const wet = soaked(g, pos);
  return r * (g.festival === pos ? 2 : 1) * (wet === 'phusa' ? 2 : wet === 'ngap' ? 0 : 1);
}

export const worth = (g, p) => owned(g, p.id).reduce((sum, i) => {
  const { houses, mort } = g.props[i];
  return sum + houses * (BOARD[i].house ?? 0) + BOARD[i].price / (mort ? 2 : 1);
}, p.cash);

// Đất còn nhà (hoặc cùng bộ còn nhà, khi xây theo bộ) thì chưa được bán, cầm hay đổi.
export const hasHouses = (g, pos) =>
  (g.settings.build === 'set' ? groupOf(pos) : [pos]).some(i => g.props[i].houses > 0);

// Xây thẳng lên một cấp: luật theo bộ thì cả bộ cùng lên cấp đó, nên vẫn đều.
export const buildSites = (g, pos, level) => (g.settings.build === 'set' ? groupOf(pos) : [pos]).filter(i => g.props[i].houses < level);
export const buildCost = (g, pos, level) => buildSites(g, pos, level).reduce((sum, i) => sum + (level - g.props[i].houses) * BOARD[i].house, 0);

// Trả về lý do không xây được, hoặc null nếu xây được. Không có level là xây thêm một cấp ở riêng ô này.
export function buildError(g, p, pos, level) {
  const s = BOARD[pos], q = g.props[pos];
  if (!s?.house || q.owner !== p.id) return 'Chỉ xây được trên thành phố của mình';
  if (q.houses === 5) return 'Ô này đã xây tới cấp cao nhất';
  if (q.mort) return 'Phải chuộc đất này trước khi xây';
  const jump = level !== undefined;
  if (jump && !(Number.isInteger(level) && level > q.houses && level <= 5)) return 'Cấp muốn xây không hợp lệ';
  if (g.settings.build === 'land') {
    if (g.landed !== pos) return 'Phải ghé vào ô này mới được xây';
    if (g.builds < (jump ? level - q.houses : 1)) return 'Mỗi lần ghé chỉ xây tối đa 3 cấp';
  } else {
    const group = groupOf(pos);
    if (!hasAll(g, p.id, group)) return 'Cần đủ bộ màu mới được xây';
    if (group.some(i => g.props[i].mort)) return 'Phải chuộc hết đất trong bộ mới được xây';
    if (!jump && group.some(i => g.props[i].houses < q.houses)) return 'Phải xây đều các ô trong bộ';
  }
  return p.cash < (jump ? buildCost(g, pos, level) : s.house) ? 'Không đủ tiền xây' : null;
}

// Mua lại thành phố của người khác: gấp đôi tiền đất và nhà, trả hết cho chủ cũ. Trả về lý do không mua được, hoặc null.
export const takeCost = (g, pos) => 2 * (BOARD[pos].price + g.props[pos].houses * BOARD[pos].house);
export function takeError(g, p, pos) {
  const q = g.props[pos];
  if (!g.settings.takeover || BOARD[pos]?.type !== 'city' || !q.owner || q.owner === p.id || q.mort) return 'Không mua lại được ô này';
  if (q.houses === 5) return 'Đã có biểu tượng thì không mua lại được';
  if (g.settings.build === 'set' && hasHouses(g, pos)) return 'Bộ đất này đã xây nhà nên không mua lại được';
  return p.cash < takeCost(g, pos) ? 'Không đủ tiền mua lại' : null;
}

export function specialWin(g, id) {
  if (hasAll(g, id, SPOTS)) return 'Sở hữu đủ 4 điểm du lịch';
  for (let side = 0; side < 4; side++) {
    const cities = BOARD.flatMap((s, i) => (s.type === 'city' && Math.floor(i / 10) === side ? [i] : []));
    if (hasAll(g, id, cities)) return 'Sở hữu đủ thành phố trên một cạnh';
  }
  const sets = [...Array(8).keys()].filter(n => hasAll(g, id, BOARD.flatMap((s, i) => (s.group === n ? [i] : []))));
  return sets.length >= 3 ? 'Sở hữu đủ 3 bộ màu' : null;
}

// Bàn Nhật Bản: mỗi lượt chỉ mua được một ga, không thì ghé ga hai lần là đủ bốn ga
export const noSpot = g => trickOf(g.settings) === 'nhat' && !!g.spotBought;
export const nextSpot = pos => SPOTS.find(i => i > pos) ?? SPOTS[0];
