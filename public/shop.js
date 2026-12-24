// Danh mục đồ, quà ngày, danh hiệu và cách tính xu. Dùng chung cho server và trình duyệt. Đồ chỉ để đẹp, không đổi luật chơi.
export const SLOTS = { figure: 'Nhân vật', hat: 'Đội đầu', back: 'Đeo lưng', dice: 'Xúc xắc', trail: 'Vệt bước' };
const item = (id, slot, name, price, desc, extra) => ({ id, slot, name, price, desc, ...extra });
export const ITEMS = [
  item('trau', 'figure', 'Trâu', 0, 'Đội nón lá, đeo khoen mũi vàng', { region: 'bac' }),
  item('voi', 'figure', 'Voi', 0, 'Voi Tây Nguyên quấn băng thổ cẩm', { region: 'trung' }),
  item('vit', 'figure', 'Vịt', 0, 'Vịt miền Tây quàng khăn rằn', { region: 'nam' }),
  item('rua', 'figure', 'Rùa', 0, 'Rùa Hồ Gươm đội khăn xếp', { region: 'bac' }),
  item('ga', 'figure', 'Gà Đông Hồ', 450, 'Bước ra từ tranh Đông Hồ, đuôi ba màu', { region: 'bac' }),
  item('cop', 'figure', 'Cọp Hàng Trống', 600, 'Vằn đen trên trán như trong tranh Ngũ Hổ', { region: 'bac' }),
  item('cuu', 'figure', 'Cừu Phan Rang', 350, 'Quấn khăn Chăm tua đỏ, lông xốp như mây', { region: 'trung' }),
  item('vooc', 'figure', 'Voọc Sơn Trà', 450, 'Voọc chà vá chân nâu, mặt cam râu trắng', { region: 'trung' }),
  item('rong', 'figure', 'Rồng Huế', 800, 'Rồng men lam bước ra từ bình sứ, đội ngọc lửa', { region: 'trung' }),
  item('cua', 'figure', 'Cua Cà Mau', 400, 'Hai càng to, đội mũ tai bèo', { region: 'nam' }),
  item('sau', 'figure', 'Sấu U Minh', 500, 'Nấp dưới khóm lục bình tím', { region: 'nam' }),
  item('heo', 'figure', 'Heo đất Lái Thiêu', 550, 'Heo đất vẽ hoa, đồng tiền kẹt trên khe', { region: 'nam' }),
  item('goc', 'hat', 'Nguyên bản', 0, 'Đồ đội đầu riêng của từng con vật'),
  item('khanran', 'hat', 'Khăn rằn', 180, 'Quấn ngang đầu kiểu Nam Bộ'),
  item('quaithao', 'hat', 'Nón quai thao', 240, 'Nón của liền chị quan họ, có tua đỏ'),
  item('senhong', 'hat', 'Hoa sen', 260, 'Một bông sen hồng nở trên đầu'),
  item('canhchuon', 'hat', 'Mũ cánh chuồn', 320, 'Mũ quan trạng vinh quy'),
  item('vuongmien', 'hat', 'Vương miện', 400, 'Vàng ròng đính ngọc đỏ'),
  item('khong', 'back', 'Không đeo', 0, 'Để lưng trống cho nhẹ'),
  item('gui', 'back', 'Gùi Tây Nguyên', 200, 'Gùi tre đựng đầy ngô và cà phê'),
  item('dieu', 'back', 'Cánh diều', 230, 'Diều giấy đỏ vàng sau lưng'),
  item('canhco', 'back', 'Cánh cò', 300, 'Đôi cánh cò trắng'),
  item('baovang', 'back', 'Bao vàng', 350, 'Đầy tới mức đồng tiền trào ra ngoài'),
  item('nga', 'dice', 'Trắng ngà', 0, 'Xúc xắc thường', { face: '#fffaf0', pip: '#3a1a22', one: '#e2352c' }),
  item('gom', 'dice', 'Gốm Bát Tràng', 140, 'Men trắng, chấm xanh lam', { face: '#f4fbff', pip: '#1f5fbf', one: '#1f5fbf' }),
  item('sonmai', 'dice', 'Sơn mài', 180, 'Đỏ son, chấm vàng', { face: '#b5281f', pip: '#ffd257', one: '#ffd257' }),
  item('ngoc', 'dice', 'Ngọc bích', 220, 'Xanh ngọc, chấm trắng', { face: '#1fa08a', pip: '#fdfff2', one: '#ffd257' }),
  item('dem', 'dice', 'Đêm rằm', 260, 'Xanh thẫm, chấm vàng trăng', { face: '#2b2c5e', pip: '#ffe48a', one: '#ff8fb0' }),
  // hình hạt: 0 tròn, 1 sao, 2 giấy, 3 cánh hoa
  item('bui', 'trail', 'Bụi đường', 0, 'Chút bụi dưới chân', { colors: ['#ffffff'], shape: 0 }),
  item('domdom', 'trail', 'Đom đóm', 150, 'Đốm sáng xanh vàng', { colors: ['#d9ff5c', '#fff8a0', '#8ef06a'], shape: 0 }),
  item('hoadao', 'trail', 'Cánh đào', 190, 'Hoa đào rơi theo bước', { colors: ['#ff8fb5', '#ffc2d6', '#ff6d9c'], shape: 3 }),
  item('xacphao', 'trail', 'Xác pháo', 210, 'Giấy đỏ bay như mùng Một', { colors: ['#e2352c', '#ff6a4d', '#ffc63a'], shape: 2 }),
  item('saovang', 'trail', 'Sao vàng', 260, 'Mỗi bước nhảy tung một chùm sao', { colors: ['#ffc63a', '#fff3b0', '#ff9d1f'], shape: 1 }),
];
export const itemOf = id => ITEMS.find(i => i.id === id);
export const has = (user, i) => !i.price || user.owned.includes(i.id);

export const starter = () => ({
  name: '', coins: 600, owned: [], title: null,
  gear: { figure: ITEMS[Math.floor(Math.random() * 4)].id, hat: 'goc', back: 'khong', dice: 'nga', trail: 'bui' },
  stats: { games: 0, wins: 0, hotels: 0, best: 0, quick: 0, classic: 0, regions: 0 },
  daily: { day: 0, games: 0, wins: 0, got: [] },
});

// Mua hoặc mặc một món. Trả về lý do không được, hoặc null khi xong.
export function wear(user, id, buy) {
  const i = itemOf(id);
  if (!i) return 'Không có món này';
  if (!has(user, i)) {
    if (!buy) return 'Bạn chưa có món này';
    if (user.coins < i.price) return `Còn thiếu ${i.price - user.coins} xu`;
    user.coins -= i.price;
    user.owned.push(id);
  }
  user.gear[i.slot] = id;
  return null;
}

/* Quà ngày, sang ngày mới lúc 0 giờ Việt Nam */
const MISSIONS = [
  { id: 'login', name: 'Điểm danh', goal: 1, coins: 100 },
  { id: 'play', name: 'Chơi xong một ván', goal: 1, coins: 40, of: 'games' },
  { id: 'win', name: 'Thắng một ván', goal: 1, coins: 60, of: 'wins' },
  { id: 'three', name: 'Chơi xong ba ván', goal: 3, coins: 80, of: 'games' },
];
const today = () => Math.floor((Date.now() + 7 * 3600_000) / 86400_000);
const daily = user => (user.daily.day === today() ? user.daily : { day: today(), games: 0, wins: 0, got: [] });
export const missions = user => MISSIONS.map(m => {
  const d = daily(user);
  return { ...m, count: Math.min(m.goal, m.of ? d[m.of] : 1), got: d.got.includes(m.id) };
});
export function claim(user, id) {
  const m = missions(user).find(x => x.id === id);
  if (!m || m.count < m.goal) return 'Chưa làm xong việc này';
  if (m.got) return 'Hôm nay nhận rồi';
  user.daily = daily(user);
  user.daily.got.push(id);
  user.coins += m.coins;
  return null;
}

/* Cấp và danh hiệu */
export function level({ games, wins }) {
  let xp = games * 50 + wins * 50, need = 200, n = 1;
  while (xp >= need) { xp -= need; need += 50; n++; }
  return { level: n, xp, need };
}
export const TITLES = [
  { id: 'dantinh', name: 'Dân sành chơi', how: 'Chơi xong 5 ván', of: 'games', goal: 5 },
  { id: 'phuho', name: 'Phú hộ', how: 'Thắng ván đầu tiên', of: 'wins', goal: 1 },
  { id: 'bamien', name: 'Trùm ba miền', how: 'Thắng khi có đất ở ba vùng khác nhau', of: 'regions', goal: 1 },
  { id: 'khachsan', name: 'Vua xây dựng', how: 'Xây 10 công trình cấp 5', of: 'hotels', goal: 10 },
  { id: 'daigia', name: 'Đại gia', how: 'Kết thúc ván với tài sản 5.000 tr', of: 'best', goal: 5000 },
  { id: 'haluat', name: 'Rành hai luật', how: 'Thắng cả luật Nhanh lẫn Cổ điển', of: s => Math.min(1, s.quick) + Math.min(1, s.classic), goal: 2 },
  { id: 'typhu', name: 'Tỷ phú', how: 'Thắng 25 ván', of: 'wins', goal: 25 },
];
export const progress = (stats, t) => Math.min(t.goal, typeof t.of === 'function' ? t.of(stats) : stats[t.of]);
export const titleName = id => TITLES.find(t => t.id === id)?.name ?? null;

/* Hồ sơ đọc từ trình duyệt hoặc từ máy người khác (bản artifact): chỉ giữ những gì hợp lệ */
export function tidy(raw) {
  const u = starter(), list = x => (Array.isArray(x) ? x : []), n = x => (Number.isSafeInteger(x) && x > 0 ? Math.min(x, 1e6) : 0);
  if (!raw || typeof raw !== 'object') return u;
  u.name = typeof raw.name === 'string' ? raw.name.slice(0, 14) : '';
  u.coins = n(raw.coins);
  u.owned = ITEMS.filter(i => i.price && list(raw.owned).includes(i.id)).map(i => i.id);
  for (const slot of Object.keys(SLOTS)) {
    const i = itemOf(raw.gear?.[slot]);
    if (i?.slot === slot && has(u, i)) u.gear[slot] = i.id;
  }
  for (const k of Object.keys(u.stats)) u.stats[k] = n(raw.stats?.[k]);
  if (TITLES.some(t => t.id === raw.title && progress(u.stats, t) >= t.goal)) u.title = raw.title;
  const d = raw.daily;
  u.daily = { day: n(d?.day), games: n(d?.games), wins: n(d?.wins), got: MISSIONS.map(m => m.id).filter(id => list(d?.got).includes(id)) };
  return u;
}

/* Kết thúc ván: ván với bạn bè được gấp đôi ván với máy */
export const MIN_ROUNDS = 5; // ván quá ngắn thì không tính, tránh mở ván rồi bỏ để cày xu
export function finishGame(user, { won, solo, worth, hotels, regions, classic }) {
  const coins = (won ? 120 : 60) / (solo ? 2 : 1), s = user.stats;
  user.daily = daily(user);
  for (const o of [s, user.daily]) { o.games++; o.wins += won; }
  s.hotels += hotels;
  s.best = Math.max(s.best, worth);
  if (won) { s[classic ? 'classic' : 'quick']++; if (regions >= 3) s.regions++; }
  user.coins += coins;
  return coins;
}
