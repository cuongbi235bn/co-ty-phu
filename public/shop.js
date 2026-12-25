// Danh mục đồ, quà ngày, danh hiệu và cách tính xu. Dùng chung cho server và trình duyệt. Đồ chỉ để đẹp, không đổi luật chơi.
export const SLOTS = { figure: 'Nhân vật', hat: 'Đội đầu', back: 'Đeo lưng', dice: 'Xúc xắc', trail: 'Vệt bước', canh: 'Phông nền' };
// price Infinity: không bán, chỉ được tặng. region: kệ bày món này, là một miền hoặc một bản đồ trong maps.js
const item = (id, slot, name, price, desc, extra) => ({ id, slot, name, price, desc, region: 'viet', ...extra });
const nhat = { region: 'nhat' }, anh = { region: 'anh' }, gioi = { region: 'gioi' }, cotich = { region: 'cotich' };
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
  item('meo', 'figure', 'Mèo Thần Tài', 600, 'Vẫy một tay gọi khách, tay kia giữ đồng tiền vàng', nhat),
  item('cao', 'figure', 'Cáo Inari', 750, 'Cáo trắng canh đền, có bốn đuôi chóp đỏ', nhat),
  item('lung', 'figure', 'Lửng Shigaraki', 500, 'Úp chiếc lá lên đầu là biến hình được', nhat),
  item('corgi', 'figure', 'Corgi Hoàng gia', 650, 'Chân ngắn, tai to, lúc nào cũng đội vương miện nhỏ', anh),
  item('cu', 'figure', 'Cú Oxford', 500, 'Đeo kính gọng vàng, mới tốt nghiệp tuần trước', anh),
  item('sutu', 'figure', 'Sư tử Trafalgar', 800, 'Bờm lửa, xuống khỏi bệ đá để đi mua đất', anh),
  item('gautruc', 'figure', 'Gấu trúc Tứ Xuyên', 650, 'Cài lá trúc trên đầu để dành ăn dần', gioi),
  item('chuottui', 'figure', 'Chuột túi Sydney', 700, 'Đeo găng đấm bốc, địu con trong túi', gioi),
  item('canhcut', 'figure', 'Cánh cụt Cape Town', 450, 'Sống ở bãi biển mà vẫn đội mũ len', gioi),
  item('coc', 'figure', 'Cóc Kiện Trời', 500, 'Nghiến răng một cái là có mây mưa trên đầu', cotich),
  item('tho', 'figure', 'Thỏ Ngọc', 650, 'Giã thuốc trên cung trăng xong thì xuống chơi cờ', cotich),
  item('chep', 'figure', 'Chép Hóa Rồng', 780, 'Mới vượt Vũ Môn, sừng rồng còn chưa mọc hết', cotich),
  item('phuong', 'figure', 'Nguyệt Phượng', Infinity, 'Linh vật của game. Đuôi uốn thành vầng trăng, mỗi chóp giữ một đồng tiền', { region: 'bac' }),
  item('goc', 'hat', 'Nguyên bản', 0, 'Đồ đội đầu riêng của từng con vật'),
  item('khanran', 'hat', 'Khăn rằn', 180, 'Quấn ngang đầu kiểu Nam Bộ'),
  item('quaithao', 'hat', 'Nón quai thao', 240, 'Nón của liền chị quan họ, có tua đỏ'),
  item('senhong', 'hat', 'Hoa sen', 260, 'Một bông sen hồng nở trên đầu'),
  item('canhchuon', 'hat', 'Mũ cánh chuồn', 320, 'Mũ quan trạng vinh quy'),
  item('vuongmien', 'hat', 'Vương miện', 400, 'Vàng ròng đính ngọc đỏ'),
  item('comnam', 'hat', 'Cơm nắm', 200, 'Cơm nắm bọc rong biển, còn nóng', nhat),
  item('tramdao', 'hat', 'Trâm anh đào', 260, 'Ba bông anh đào và chuỗi hoa rủ bên tai', nhat),
  item('kabuto', 'hat', 'Mũ Kabuto', 420, 'Mũ võ sĩ có cặp sừng vàng cong vút', nhat),
  item('robin', 'hat', 'Mũ Robin Hood', 220, 'Mũ nỉ xanh rừng Sherwood, cài lông đỏ', anh),
  item('thamtu', 'hat', 'Mũ thám tử', 280, 'Mũ dạ hai vành, tai mũ buộc nơ trên đỉnh', anh),
  item('muvebinh', 'hat', 'Mũ lông vệ binh', 340, 'Mũ lông cao của lính gác Cung điện', anh),
  item('sombrero', 'hat', 'Sombrero', 240, 'Mũ rộng vành Mexico, viền tua len bảy màu', gioi),
  item('nguyetque', 'hat', 'Vòng nguyệt quế', 300, 'Vòng lá của người thắng cuộc ở Athens', gioi),
  item('pharaon', 'hat', 'Khăn Pharaon', 440, 'Khăn sọc vàng xanh, rắn hổ mang canh trước trán', gioi),
  item('quathi', 'hat', 'Quả thị', 200, 'Thị thơm rụng xuống đầu, cô Tấm ở bên trong', cotich),
  item('nonsat', 'hat', 'Nón sắt Gióng', 340, 'Nón sắt vua ban, cài thêm nhành tre đằng ngà', cotich),
  item('binhthien', 'hat', 'Mũ Ngọc Hoàng', 440, 'Mũ bình thiên, chuỗi ngọc rủ trước sau', cotich),
  item('khong', 'back', 'Không đeo', 0, 'Để lưng trống cho nhẹ'),
  item('gui', 'back', 'Gùi Tây Nguyên', 200, 'Gùi tre đựng đầy ngô và cà phê'),
  item('dieu', 'back', 'Cánh diều', 230, 'Diều giấy đỏ vàng sau lưng'),
  item('canhco', 'back', 'Cánh cò', 300, 'Đôi cánh cò trắng'),
  item('baovang', 'back', 'Bao vàng', 350, 'Đầy tới mức đồng tiền trào ra ngoài'),
  item('quatgiay', 'back', 'Quạt giấy', 260, 'Quạt lớn xòe sau lưng, nan đỏ nan trắng', nhat),
  item('cachep', 'back', 'Cờ cá chép', 320, 'Hai con cá chép koinobori bơi trong gió', nhat),
  item('tenbac', 'back', 'Cung tên Sherwood', 280, 'Cánh cung gỗ và ống tên cắm lông ba màu', anh),
  item('aochoang', 'back', 'Áo choàng vua', 420, 'Nhung đỏ viền lông chồn', anh),
  item('balo', 'back', 'Ba lô phượt', 240, 'Có túi ngủ cuộn bên trên và ca sắt bên hông', gioi),
  item('khinhkhi', 'back', 'Khinh khí cầu', 460, 'Khinh khí cầu nhỏ buộc sau lưng, bay lơ lửng theo bạn', gioi),
  item('danthan', 'back', 'Đàn Thạch Sanh', 280, 'Đàn kêu tích tịch tình tang, giặc nghe cũng lui', cotich),
  item('canhchim', 'back', 'Cánh chim thần', 460, 'Đôi cánh lửa từng chở vàng qua biển', cotich),
  item('nga', 'dice', 'Trắng ngà', 0, 'Xúc xắc thường', { face: '#fffaf0', pip: '#3a1a22', one: '#e2352c' }),
  item('gom', 'dice', 'Gốm Bát Tràng', 140, 'Men trắng, chấm xanh lam', { face: '#f4fbff', pip: '#1f5fbf', one: '#1f5fbf' }),
  item('sonmai', 'dice', 'Sơn mài', 180, 'Đỏ son, chấm vàng', { face: '#b5281f', pip: '#ffd257', one: '#ffd257' }),
  item('ngoc', 'dice', 'Ngọc bích', 220, 'Xanh ngọc, chấm trắng', { face: '#1fa08a', pip: '#fdfff2', one: '#ffd257' }),
  item('dem', 'dice', 'Đêm rằm', 260, 'Xanh thẫm, chấm vàng trăng', { face: '#2b2c5e', pip: '#ffe48a', one: '#ff8fb0' }),
  // nen: hoa văn mặt xúc xắc, cham: hình của chấm. Cách vẽ nằm ở paint.js
  item('songxanh', 'dice', 'Sóng Kanagawa', 240, 'Sóng xanh lớp lớp, mặt một là mặt trời đỏ', { ...nhat, face: '#1d3f8a', pip: '#fffaf0', one: '#ff5340', nen: 'song' }),
  item('anhdao', 'dice', 'Hoa anh đào', 280, 'Mỗi chấm là một bông anh đào', { ...nhat, face: '#fff0f4', pip: '#ee5c8f', one: '#d92f6c', cham: 'dao' }),
  item('tartan', 'dice', 'Len Scotland', 240, 'Vải len kẻ ô đỏ xanh', { ...anh, face: '#b3202c', pip: '#fff6dc', one: '#ffd257', nen: 'soc' }),
  item('tudor', 'dice', 'Hoa hồng Tudor', 300, 'Hoa hồng đỏ trắng trên nền xanh thẫm', { ...anh, face: '#1b2f5c', pip: '#e8372f', one: '#e8372f', cham: 'hong' }),
  item('diacau', 'dice', 'Địa cầu', 260, 'Biển xanh, đất liền và đường kinh tuyến', { ...gioi, face: '#3a9fdc', pip: '#fffdf4', one: '#ffd257', nen: 'dat' }),
  item('carnival', 'dice', 'Carnival Rio', 320, 'Sọc bốn màu, chấm hình sao', { ...gioi, face: '#ffe08a', pip: '#4a1d6b', one: '#c4124f', nen: 'mua', cham: 'sao' }),
  item('khevang', 'dice', 'Khế vàng', 260, 'Mỗi chấm là một lát khế chín', { ...cotich, face: '#1f7a4c', pip: '#ffd84a', one: '#ff9d2a', cham: 'khe' }),
  item('trongdong', 'dice', 'Trống đồng', 320, 'Mặt trống có ngôi sao và vành chim lạc', { ...cotich, face: '#d99a3c', pip: '#fff3cf', one: '#e2352c', nen: 'trong' }),
  // hình hạt: 0 tròn, 1 sao, 2 giấy, 3 cánh hoa, 4 bông tuyết, 5 lá phong, 6 nốt nhạc, 7 đồng tiền, 8 trái tim, 9 bong bóng, 10 lông vũ. g: rơi nhanh (âm) hay bay lên (dương)
  item('bui', 'trail', 'Bụi đường', 0, 'Chút bụi dưới chân', { colors: ['#ffffff'], shape: 0 }),
  item('domdom', 'trail', 'Đom đóm', 150, 'Đốm sáng xanh vàng', { colors: ['#d9ff5c', '#fff8a0', '#8ef06a'], shape: 0 }),
  item('hoadao', 'trail', 'Cánh đào', 190, 'Hoa đào rơi theo bước', { colors: ['#ff8fb5', '#ffc2d6', '#ff6d9c'], shape: 3 }),
  item('xacphao', 'trail', 'Xác pháo', 210, 'Giấy đỏ bay như mùng Một', { colors: ['#e2352c', '#ff6a4d', '#ffc63a'], shape: 2 }),
  item('saovang', 'trail', 'Sao vàng', 260, 'Mỗi bước nhảy tung một chùm sao', { colors: ['#ffc63a', '#fff3b0', '#ff9d1f'], shape: 1 }),
  item('tuyet', 'trail', 'Tuyết Sapporo', 200, 'Bông tuyết sáu cánh rơi thật chậm', { ...nhat, colors: ['#ffffff', '#bfe9ff', '#79c8f5'], shape: 4, g: -1.6 }),
  item('laphong', 'trail', 'Lá phong Kyoto', 240, 'Lá đỏ lá vàng của mùa thu', { ...nhat, colors: ['#e2352c', '#ff8a1f', '#ffc63a'], shape: 5, g: -2.4 }),
  item('notnhac', 'trail', 'Nốt nhạc Liverpool', 230, 'Đi tới đâu có nhạc tới đó', { ...anh, colors: ['#3a1a22', '#e2352c', '#2f62c4'], shape: 6, g: -1.2 }),
  item('dongvang', 'trail', 'Vàng Sherwood', 300, 'Túi vàng thủng, tiền rơi dọc đường', { ...anh, colors: ['#ffc63a', '#ffe07a'], shape: 7 }),
  item('bongbong', 'trail', 'Bong bóng Maldives', 200, 'Bong bóng nước nổi lên quanh chân', { ...gioi, colors: ['#5fd0f0', '#a6ecff', '#8fb8ff'], shape: 9, g: 0.8 }),
  item('traitim', 'trail', 'Trái tim Paris', 260, 'Tim hồng tim đỏ bay theo bước', { ...gioi, colors: ['#ff4f7b', '#ff8fb5', '#e2352c'], shape: 8, g: -1.2 }),
  item('longngong', 'trail', 'Lông ngỗng Mỵ Châu', 240, 'Rắc lông ngỗng dọc đường để người sau tìm tới', { ...cotich, colors: ['#ffffff', '#fff3d8', '#dcebf7'], shape: 10, g: -1.2 }),
  item('nganha', 'trail', 'Sao Ngân Hà', 280, 'Bụi sao vương lại khi qua cầu Ô Thước', { ...cotich, colors: ['#8fb8ff', '#d9b8ff', '#fff3a6'], shape: 1, g: 0.6 }),
  // tranh của từng phông nằm ở canh.js
  item('tianang', 'canh', 'Tia nắng', 0, 'Nắng tỏa theo màu của bạn trong phòng'),
  item('halong', 'canh', 'Vịnh Hạ Long', 340, 'Thuyền buồm đỏ giữa những đảo đá', { region: 'bac' }),
  item('hagiang', 'canh', 'Mùa hoa Hà Giang', 300, 'Cột cờ Lũng Cú giữa mùa tam giác mạch', { region: 'bac' }),
  item('hanoi', 'canh', 'Mùa thu Hà Nội', 320, 'Khuê Văn Các, hồ Gươm và lá vàng rơi', { region: 'bac' }),
  item('hoian', 'canh', 'Đêm Hội An', 420, 'Chùa Cầu đêm rằm, hoa đăng trôi đầy sông', { region: 'trung' }),
  item('hue', 'canh', 'Chiều tím cố đô', 340, 'Ngọ Môn lúc trời ngả tím, sen nở trước mặt', { region: 'trung' }),
  item('chonoi', 'canh', 'Chợ nổi Cần Thơ', 280, 'Ghe trái cây ra chợ từ lúc mặt trời chưa lên hẳn', { region: 'nam' }),
  item('saigon', 'canh', 'Sài Gòn lên đèn', 380, 'Chợ Bến Thành dưới những tòa nhà sáng đèn', { region: 'nam' }),
  item('phusi', 'canh', 'Phú Sĩ mùa hoa', 360, 'Núi còn tuyết mà anh đào đã nở kín chân núi', nhat),
  item('torii', 'canh', 'Hoàng hôn Itsukushima', 340, 'Cổng đỏ nổi trên mặt biển lúc mặt trời xuống', nhat),
  item('dotonbori', 'canh', 'Đêm Dotonbori', 440, 'Biển hiệu sáng rực soi xuống kênh Osaka', nhat),
  item('stonehenge', 'canh', 'Bình minh Stonehenge', 260, 'Vòng đá cổ đón nắng sớm giữa đồng hoa', anh),
  item('bigben', 'canh', 'London sương mù', 340, 'Big Ben, xe buýt hai tầng và đèn đường', anh),
  item('lochness', 'canh', 'Hồ Loch Ness', 380, 'Trăng sáng, sương xuống, có con gì vừa ngoi lên', anh),
  item('maldives', 'canh', 'Biển Maldives', 300, 'Nhà sàn trên làn nước xanh trong', gioi),
  item('giza', 'canh', 'Hoàng hôn Giza', 320, 'Kim tự tháp và nhân sư giữa cát vàng', gioi),
  item('paris', 'canh', 'Paris buổi chiều', 400, 'Tháp Eiffel dưới trời hồng', gioi),
  item('cucquang', 'canh', 'Cực quang Reykjavik', 460, 'Dải sáng xanh tím múa trên trời tuyết', gioi),
  item('cungtrang', 'canh', 'Đêm Cung Trăng', 420, 'Trăng tròn sau gốc đa chú Cuội, hoa mộc rơi', cotich),
  item('thuycung', 'canh', 'Thủy Cung', 380, 'Điện Long Vương giữa san hô và đàn cá', cotich),
  item('thiendinh', 'canh', 'Thiên Đình', 460, 'Điện Ngọc Hoàng trên biển mây vàng', cotich),
];
export const itemOf = id => ITEMS.find(i => i.id === id);
export const has = (user, i) => !i.price || user.owned.includes(i.id);

// ma: mã bạn bè, người khác lưu mã này để mời mình vào phòng. Không phải bí mật, ai chung phòng cũng thấy.
export const MAX_FRIENDS = 50; // hồ sơ gửi lên api/account.js không được quá 10.000 ký tự
export const isFriend = (user, ma) => user.friends.some(f => f.ma === ma);
export const starter = () => ({
  ma: crypto.randomUUID(), friends: [], name: '', coins: 600, owned: [], title: null,
  gear: { figure: ITEMS[Math.floor(Math.random() * 4)].id, hat: 'goc', back: 'khong', dice: 'nga', trail: 'bui', canh: 'tianang' },
  stats: { games: 0, wins: 0, hotels: 0, best: 0, gain: 0, quick: 0, classic: 0, regions: 0 },
  daily: { day: 0, games: 0, wins: 0, got: [] },
  streak: { n: 0, day: 0 }, // điểm danh mấy ngày liền, lần cuối là ngày nào
});

// Mua hoặc mặc một món. Trả về lý do không được, hoặc null khi xong.
export function wear(user, id, buy) {
  const i = itemOf(id);
  if (!i) return 'Không có món này';
  if (!has(user, i)) {
    if (!buy) return 'Bạn chưa có món này';
    if (i.price === Infinity) return 'Món này chỉ tặng, không bán';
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
export const STREAK = { days: 7, item: 'phuong', coins: 200 }; // điểm danh đủ số ngày liền thì được tặng món này, có rồi thì cứ đủ ngần ấy ngày nữa là được xu
export const streak = user => ([today(), today() - 1].includes(user.streak?.day) ? user.streak.n : 0); // hồ sơ cũ chưa có streak, bỏ một ngày thì đếm lại từ đầu
export const owed = ({ daily: d }) => (d.day === today() ? 0 : MISSIONS.filter(m => m.of && d[m.of] >= m.goal && !d.got.includes(m.id)).reduce((n, m) => n + m.coins, 0));
export function newDay(user) { // sang ngày mới thì tự cộng quà hôm trước đã làm xong mà quên bấm nhận
  user.coins += owed(user);
  user.daily = daily(user);
}
export function claim(user, id) {
  const m = missions(user).find(x => x.id === id);
  if (!m || m.count < m.goal) return 'Chưa làm xong việc này';
  if (m.got) return 'Hôm nay nhận rồi';
  newDay(user);
  user.daily.got.push(id);
  user.coins += m.coins;
  if (id === 'login') {
    user.streak = { n: streak(user) + 1, day: today() };
    if (!user.owned.includes(STREAK.item)) { if (user.streak.n >= STREAK.days) user.owned.push(STREAK.item); }
    else if (user.streak.n % STREAK.days === 0) user.coins += STREAK.coins;
  }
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
  { id: 'daigia', name: 'Đại gia', how: 'Kết thúc ván kiếm thêm được 3.500 tr so với lúc bắt đầu', of: 'gain', goal: 3500 },
  { id: 'haluat', name: 'Rành hai luật', how: 'Thắng cả luật Nhanh lẫn Cổ điển', of: s => Math.min(1, s.quick) + Math.min(1, s.classic), goal: 2 },
  { id: 'typhu', name: 'Tỷ phú', how: 'Thắng 25 ván', of: 'wins', goal: 25 },
];
export const progress = (stats, t) => Math.min(t.goal, typeof t.of === 'function' ? t.of(stats) : stats[t.of]);
export const titleName = id => TITLES.find(t => t.id === id)?.name ?? null;
const opened = stats => TITLES.filter(t => progress(stats, t) >= t.goal);
export const LEVEL_COINS = 100, TITLE_COINS = 200; // thưởng một lần khi lên một cấp, khi mở một danh hiệu

// Số xu nhiều nhất kiếm được với hồ sơ này, nhân đôi cho rộng tay. Có thêm nguồn xu mới hoặc tăng giá món đang bán thì phải tính lại ở đây.
// shortcut: chỉ chặn sửa thẳng số xu, ai giả luôn số ván thì vẫn lọt. Cần chặn hẳn thì phải chạy ván trên server.
const OPENED = Date.UTC(2026, 11, 24) / 86400_000; // ngày mở game
function most({ stats }) {
  const days = Math.max(0, today() - OPENED) + 1, perDay = MISSIONS.reduce((n, m) => n + m.coins, 0) + STREAK.coins / STREAK.days;
  return Math.ceil(2 * (starter().coins + stats.games * (120 + GUESS_BETS.at(-1) * (GUESS_RATE - 1)) + (level(stats).level - 1) * LEVEL_COINS + opened(stats).length * TITLE_COINS + days * perDay));
}
const spent = ({ owned }) => owned.map(id => itemOf(id).price).filter(Number.isFinite).reduce((a, b) => a + b, 0);

/* Hồ sơ đọc từ trình duyệt hoặc từ máy người khác (bản artifact): chỉ giữ những gì hợp lệ */
export function tidy(raw) {
  const u = starter(), list = x => (Array.isArray(x) ? x : []), n = x => (Number.isSafeInteger(x) && x > 0 ? Math.min(x, 1e6) : 0);
  if (!raw || typeof raw !== 'object') return u;
  const MA = /^[0-9a-f-]{32,36}$/;
  if (MA.test(raw.ma)) u.ma = raw.ma;
  u.friends = list(raw.friends).filter(f => MA.test(f?.ma) && typeof f.name === 'string' && itemOf(f.figure)?.slot === 'figure').slice(0, MAX_FRIENDS).map(({ ma, name, figure }) => ({ ma, name: name.slice(0, 14), figure }));
  u.name = typeof raw.name === 'string' ? raw.name.slice(0, 14) : '';
  u.owned = ITEMS.filter(i => i.price && list(raw.owned).includes(i.id)).map(i => i.id);
  for (const slot of Object.keys(SLOTS)) {
    const i = itemOf(raw.gear?.[slot]);
    if (i?.slot === slot && has(u, i)) u.gear[slot] = i.id;
  }
  for (const k of Object.keys(u.stats)) u.stats[k] = n(raw.stats?.[k]);
  if (raw.stats?.gain === undefined) u.stats.gain = Math.max(0, u.stats.best - 1500); // hồ sơ có từ trước khi tính tiền kiếm thêm: coi như bắt đầu với 1.500 tr
  u.coins = Math.min(n(raw.coins), Math.max(0, most(u) - spent(u)));
  if (opened(u.stats).some(t => t.id === raw.title)) u.title = raw.title;
  u.streak = { n: n(raw.streak?.n), day: n(raw.streak?.day) };
  const d = raw.daily;
  u.daily = { day: n(d?.day), games: n(d?.games), wins: n(d?.wins), got: MISSIONS.map(m => m.id).filter(id => list(d?.got).includes(id)) };
  return u;
}

/* Hai máy cùng mở một tài khoản: base là bản cả hai cùng xuất phát. Lấy bản kia rồi cộng phần mình làm thêm, chứ không đè lên. */
// shortcut: thưởng lên cấp, danh hiệu và đủ tuần mà hai máy cùng đạt thì được cộng cả hai.
export function merge(base, mine, theirs) {
  const u = structuredClone(theirs), fresh = (a, b) => a.filter(x => !b.includes(x)), later = (a, b) => a.day > b.day;
  for (const k of ['name', 'title']) if (mine[k] !== base[k]) u[k] = mine[k];
  for (const k in u.gear) if (mine.gear[k] !== base.gear[k]) u.gear[k] = mine.gear[k];
  for (const k in u.stats) u.stats[k] = k === 'best' || k === 'gain' ? Math.max(u.stats[k], mine.stats[k]) : u.stats[k] + mine.stats[k] - base.stats[k];
  u.coins += mine.coins - base.coins;
  const bought = fresh(mine.owned, base.owned);
  u.coins += spent({ owned: bought.filter(id => theirs.owned.includes(id)) }); // hai máy cùng mua một món thì trả lại một lần tiền
  u.owned.push(...fresh(bought, theirs.owned));
  const ma = u => u.friends.map(f => f.ma), cut = fresh(ma(base), ma(mine)), met = fresh(ma(mine), [...ma(base), ...ma(theirs)]);
  u.friends = [...theirs.friends.filter(f => !cut.includes(f.ma)), ...mine.friends.filter(f => met.includes(f.ma))];
  if (later(mine.streak, u.streak) || (mine.streak.day === u.streak.day && mine.streak.n > u.streak.n)) u.streak = mine.streak;
  if (later(mine.daily, u.daily)) u.daily = mine.daily;
  else if (mine.daily.day === u.daily.day) {
    const d = u.daily, old = base.daily.day === d.day ? base.daily : { games: 0, wins: 0, got: [] }, got = fresh(mine.daily.got, old.got);
    if (old !== base.daily) u.coins -= owed(base); // quà quên nhận hôm trước cũng chỉ được cộng một lần
    u.coins -= MISSIONS.filter(m => got.includes(m.id) && d.got.includes(m.id)).reduce((n, m) => n + m.coins, 0);
    for (const k of ['games', 'wins']) d[k] += mine.daily[k] - old[k];
    d.got.push(...fresh(got, d.got));
  }
  return tidy(u);
}

/* Kết thúc ván: ván với bạn bè được gấp đôi ván với máy. Đấu tay đôi với một máy thì nhanh xong nên chỉ được nửa */
export const MIN_ROUNDS = 5; // ván quá ngắn thì không tính, tránh mở ván rồi bỏ để cày xu
export const TOGETHER = 10; // bạn bè bỏ ván trước vòng này thì tính như chơi với máy, tránh mở thêm tài khoản cho có mặt
export const GUESS_BETS = [20, 50, 100, 200]; // các mức xu đặt cược khi đã phá sản
export const GUESS_RATE = 2; // thắng nhận gấp đôi tiền cược (lãi 1:1), thua mất tiền cược
// Chỉ người phá sản thật được cược, và không cược ở ván quá ngắn: tự bỏ ván rồi cược theo ý đồng bọn là cày được xu
export const canBet = (g, p) => p.dead && !p.guess && g.phase !== 'over' && g.round >= MIN_ROUNDS && (p.left == null || p.away);
export const reward = ({ won, solo, duel }) => (won ? 120 : 60) / (solo ? (duel ? 4 : 2) : 1);
export function finishGame(user, { won, solo, duel, worth, gain, hotels, regions, classic }) { // trả về { xu, level, titles }: level là cấp vừa lên hoặc null
  const s = user.stats, before = level(s).level, had = opened(s);
  newDay(user);
  for (const o of [s, user.daily]) { o.games++; o.wins += won; }
  s.hotels += hotels;
  s.best = Math.max(s.best, worth);
  s.gain = Math.max(s.gain, gain);
  if (won) { s[classic ? 'classic' : 'quick']++; if (regions >= 3) s.regions++; }
  const now = level(s).level, titles = opened(s).filter(t => !had.includes(t)).map(t => t.name);
  const xu = reward({ won, solo, duel }) + (now - before) * LEVEL_COINS + titles.length * TITLE_COINS;
  user.coins += xu;
  return { xu, level: now > before ? now : null, titles };
}
