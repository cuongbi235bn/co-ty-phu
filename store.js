// Tài khoản người chơi, lưu bằng SQLite có sẵn trong Node. Khách cũng có hồ sơ; đăng ký thì hồ sơ đó thành tài khoản.
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { starter } from './public/shop.js';
import { RuleError } from './game.js';

const derive = promisify(scrypt);
const hashOf = (password, salt) => derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
const digest = s => createHash('sha256').update(s).digest('hex'); // chỉ lưu dấu băm của mã phiên
const fail = msg => { throw new RuleError(msg); };
const KEEP = 180 * 86400_000; // không mở game trong thời gian này thì phiên hết hạn

export function openStore(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, login TEXT UNIQUE, salt TEXT, hash BLOB, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);`);
  const one = (sql, ...args) => db.prepare(sql).get(...args), run = (sql, ...args) => db.prepare(sql).run(...args);

  function session(uid) {
    const token = randomBytes(32).toString('hex');
    run('INSERT INTO sessions VALUES(?,?,?)', digest(token), uid, Date.now() + KEEP);
    return token;
  }
  function guest() {
    const uid = randomUUID();
    run('INSERT INTO users(id,data) VALUES(?,?)', uid, JSON.stringify(starter()));
    return { uid, token: session(uid) };
  }
  function check(login, password) {
    if (typeof login !== 'string' || !/^[a-z0-9_.]{3,20}$/.test(login = login.trim().toLowerCase())) fail('Tên đăng nhập gồm 3 tới 20 chữ không dấu, số, dấu chấm hoặc gạch dưới');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) fail('Mật khẩu cần từ 8 ký tự');
    return login;
  }
  return {
    guest,
    resume(token) { // trả về uid của phiên, hoặc null
      if (typeof token !== 'string') return null;
      const row = one('SELECT uid FROM sessions WHERE token=? AND expires>?', digest(token), Date.now());
      if (row) run('UPDATE sessions SET expires=? WHERE token=?', Date.now() + KEEP, digest(token));
      return row?.uid ?? null;
    },
    get(uid) {
      const { login, data } = one('SELECT login,data FROM users WHERE id=?', uid);
      return { ...JSON.parse(data), login };
    },
    change(uid, fn) { // đọc, sửa, ghi trong một lượt nên không bị chen ngang
      const user = JSON.parse(one('SELECT data FROM users WHERE id=?', uid).data), result = fn(user);
      run('UPDATE users SET data=? WHERE id=?', JSON.stringify(user), uid);
      return result;
    },
    async register(uid, login, password) {
      login = check(login, password);
      const salt = randomBytes(16).toString('hex'), hash = await hashOf(password, salt);
      if (one('SELECT login FROM users WHERE id=?', uid).login) fail('Bạn đã có tài khoản rồi');
      if (one('SELECT id FROM users WHERE login=?', login)) fail('Tên đăng nhập này có người dùng rồi');
      run('UPDATE users SET login=?,salt=?,hash=? WHERE id=?', login, salt, hash, uid);
    },
    async login(login, password) {
      login = check(login, password);
      const row = one('SELECT id,salt,hash FROM users WHERE login=?', login);
      const hash = await hashOf(password, row?.salt ?? 'x'); // tên sai cũng băm, để thời gian trả lời như nhau
      if (!row || !timingSafeEqual(hash, row.hash)) fail('Sai tên đăng nhập hoặc mật khẩu');
      return { uid: row.id, token: session(row.id) };
    },
    back(token) { // đăng xuất xong thì về hồ sơ khách cũ của máy này, không còn thì mở hồ sơ mới
      const uid = this.resume(token);
      return uid && !this.get(uid).login ? { uid, token } : guest();
    },
    logout(token) { if (typeof token === 'string') run('DELETE FROM sessions WHERE token=?', digest(token)); },
    clean() {
      run('DELETE FROM sessions WHERE expires<=?', Date.now());
      run('DELETE FROM users WHERE login IS NULL AND NOT EXISTS (SELECT 1 FROM sessions WHERE uid=users.id)');
    },
    close: () => db.close(),
  };
}
