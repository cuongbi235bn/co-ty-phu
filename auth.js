// Luật chung cho tài khoản ở localhost (store.js) và bản Vercel (api/account.js).
import { scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { fail } from './rooms.js';

const derive = promisify(scrypt);
export const hashOf = (password, salt) => derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });

export const LOGIN = /^[a-z0-9_.]{3,20}$/;
export function check(login, password) {
  if (typeof login !== 'string' || !LOGIN.test(login = login.trim().toLowerCase())) fail('Tên đăng nhập gồm 3 tới 20 chữ không dấu, số, dấu chấm hoặc gạch dưới');
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) fail('Mật khẩu cần từ 8 ký tự');
  return login;
}

const limits = new Map();
export function limit(key, max, minutes) { // chặn dò mật khẩu và tạo hồ sơ hàng loạt
  const now = Date.now();
  if (limits.size > 5000) for (const [k, v] of limits) if (v.until < now) limits.delete(k);
  if (!(limits.get(key)?.until > now)) limits.set(key, { n: 0, until: now + minutes * 60_000 });
  if (++limits.get(key).n > max) fail('Thử quá nhiều lần, đợi vài phút nhé');
}
