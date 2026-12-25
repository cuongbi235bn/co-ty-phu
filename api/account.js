// Tài khoản của bản Vercel: mỗi tài khoản là một file riêng tư trong Vercel Blob. Trình duyệt gọi vào đây qua artifact/account.js.
// shortcut: ván chạy trong trình duyệt nên xu do trình duyệt gửi lên, người rành máy sửa được. Cần chống gian lận thì phải chạy ván trên server.
// shortcut: gói Hobby cho 2.000 lượt ghi mỗi tháng, quá thì kho bị khóa 30 ngày. Đông người chơi thì lên Pro hoặc chuyển sang Postgres.
// shortcut: limit() đếm riêng trong từng máy chủ Vercel đang chạy. Bị phá thật thì thêm luật chặn ở Vercel Firewall.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { LOGIN, check, hashOf, limit } from '../auth.js';
import { RuleError } from '../game.js';
import { cleanName, fail } from '../rooms.js';
import { tidy } from '../public/shop.js';

const KEEP = 180 * 86400_000; // không mở game trong thời gian này thì phiên hết hạn
const TAKEN = 'Tên đăng nhập này có người dùng rồi';
const hex = n => randomBytes(n).toString('hex');

export function open(blob) {
  const path = login => `tai-khoan/${login}.json`;
  async function read(login) {
    const r = await blob.get(path(login), { access: 'private', useCache: false });
    return r && { ...await new Response(r.stream).json(), etag: r.blob.etag.replace(/^W\//, '') }; // đọc ra là bản nén nên etag có W/ ở đầu, lúc ghi kho không nhận dạng đó
  }
  const write = (login, { etag, ...data }) => blob.put(path(login), JSON.stringify(data), { access: 'private', contentType: 'application/json', ...(etag ? { ifMatch: etag } : { allowOverwrite: false }) });

  // Mã phiên tự mang chữ ký bằng khóa riêng của tài khoản, nên đăng nhập không tốn lượt ghi.
  const sign = (key, text) => createHmac('sha256', key).update(text).digest('hex');
  const ticket = (login, { key }) => { const text = `${login}:${Date.now() + KEEP}`; return `${text}:${sign(key, text)}`; };
  async function owner(token) {
    const [login, until, mark] = String(token).split(':');
    const it = LOGIN.test(login) && until > Date.now() && /^[0-9a-f]{64}$/.test(mark) ? await read(login) : null;
    if (!it || !timingSafeEqual(Buffer.from(mark), Buffer.from(sign(it.key, `${login}:${until}`)))) throw Object.assign(new RuleError('Phiên đăng nhập đã hết hạn, đăng nhập lại nhé'), { status: 401 });
    return { login, it };
  }
  const reply = (login, it) => ({ token: ticket(login, it), at: it.at, user: it.user });

  const acts = {
    async register({ login, password, name, user }, ip) {
      limit(`register ${ip}`, 10, 60);
      login = check(login, password);
      const it = { salt: hex(16), key: hex(32), at: Date.now(), user: { ...tidy(user), name: cleanName(name) } };
      if (await read(login)) fail(TAKEN);
      it.hash = (await hashOf(password, it.salt)).toString('hex');
      try { await write(login, it); } catch (e) { if (await read(login)) fail(TAKEN); throw e; } // hai người đăng ký cùng tên một lúc
      return reply(login, it);
    },
    async login({ login, password }, ip) {
      limit(`login ${ip}`, 20, 15);
      login = check(login, password);
      const it = await read(login), hash = await hashOf(password, it?.salt ?? 'x'); // tên sai cũng băm, để thời gian trả lời như nhau
      if (!it || !timingSafeEqual(hash, Buffer.from(it.hash, 'hex'))) fail('Sai tên đăng nhập hoặc mật khẩu');
      return reply(login, it);
    },
    async open({ token }) { const { login, it } = await owner(token); return reply(login, it); },
    async save({ token, at, from, user }) { // from: giờ của bản trong kho mà máy này dựa vào để chơi tiếp
      user = tidy(user);
      at = Math.min(Number(at) || 0, Date.now());
      for (let tries = 3; ; tries--) {
        const { login, it } = await owner(token);
        // Máy khác vừa lưu thì trả bản đó về cho artifact/account.js gộp. Trang mở từ trước khi có from thì chỉ so bản nào mới hơn.
        if (from === undefined ? (it.user.stats.games - user.stats.games || it.at - at) > 0 : it.at !== from) return { at: it.at, user: it.user };
        limit(`save ${login}`, 40, 15);
        const next = Math.max(at, it.at + 1); // mỗi lần lưu một giờ khác nhau, để from chỉ đúng một bản
        try { await write(login, { ...it, at: next, user }); return { at: next }; } catch (e) { if (!(e instanceof BlobPreconditionFailedError) || tries < 2) throw e; }
      }
    },
  };
  return async req => {
    try {
      const text = await req.text();
      if (text.length > 10_000) fail('Dữ liệu quá dài');
      const { act, ...data } = JSON.parse(text);
      if (!Object.hasOwn(acts, act)) fail('Không có việc này');
      return Response.json(await acts[act](data, req.headers.get('x-real-ip')), { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      const known = e instanceof RuleError;
      if (!known) console.error(e);
      return Response.json({ error: known ? e.message : 'Kho tài khoản gặp lỗi, thử lại nhé' }, { status: known ? e.status ?? 400 : 500 });
    }
  };
}
export const POST = open({ get, put });
