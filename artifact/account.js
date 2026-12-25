// Bản Vercel: đăng nhập bằng tên và mật khẩu, hồ sơ cất ở api/account.js. Bản artifact và BeeStudio không nạp file này.
// net.js gọi get() và set() ở đây y như với chỗ cất hồ sơ trên Claude.
import { RuleError } from '../game.js';
import { memo } from '../public/ui.js';
import { merge, tidy } from '../public/shop.js';

const KEY = 'ctp-the'; // mã phiên
async function call(act, data, more) {
  const r = await fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...data, act }), ...more })
    .catch(() => { throw new RuleError('Chưa kết nối được, kiểm tra mạng rồi thử lại nhé'); });
  const out = await r.json().catch(() => ({ error: 'Kho tài khoản gặp lỗi, thử lại nhé' }));
  if (out.error) throw Object.assign(new RuleError(out.error), { lost: r.status === 401 });
  return out;
}
const same = (a, b) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
function book(token, now) { // now: hồ sơ vừa nhận lúc đăng nhập, khỏi hỏi lại
  let last, from, sent = []; // last: bản trong kho mà máy này biết, from: giờ của nó, sent: những bản đã gửi mà chưa chắc tới nơi
  return {
    login: token.split(':')[0],
    pause: 20_000, // gộp các lần lưu gần nhau, vì mỗi tháng kho chỉ cho một số lượt ghi
    async get() {
      const kept = now ?? await call('open', { token });
      now = null;
      memo.set(KEY, token = kept.token);
      ({ user: last, at: from } = kept);
      return { exists: true, data: () => kept };
    },
    async set({ at, user }) { // trả về hồ sơ đã gộp nếu máy khác cũng vừa chơi
      if (last && same(user, last)) return null;
      let mixed = false;
      for (let tries = 3; tries--;) {
        sent.push(user);
        const r = await call('save', { token, at, from, user }, { keepalive: true });
        const known = r.user ? sent.find(x => same(x, r.user)) ?? last : user; // lần trước lưu được mà rớt mạng lúc nhận trả lời thì đó là bản của chính mình
        from = r.at;
        sent = [];
        if (!r.user) { last = user; break; }
        user = known ? merge(known, user, r.user) : r.user;
        last = r.user;
        mixed = true;
        if (same(user, last)) break;
      }
      return mixed ? { at: from, user } : null;
    },
  };
}
globalThis.accounts = {
  kept: () => (memo.get(KEY) ? book(memo.get(KEY)) : null),
  async enter(act, data) { const r = await call(act, data); return book(r.token, r); },
  leave: () => memo.set(KEY, ''),
};
