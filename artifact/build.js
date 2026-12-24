// node artifact/build.js: gom game thành thư mục artifact/out để đăng lên claude.ai, không cần server.
// node artifact/build.js --web: gom vào trang BeeStudio, chơi chung qua PeerJS nên không cần tài khoản Claude.
// node artifact/build.js --vercel: giống --web nhưng đứng riêng một trang, gom vào artifact/vercel. Lệnh npx vercel --prod tự chạy bước này.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LINK = 'https://claude.ai/artifact/HVPRerY9VUeWbRdZtQtY19'; // địa chỉ trang trên claude.ai, để nút "Chép link mời" chép đúng link
const ROOT = join(import.meta.dirname, '..'), VERCEL = process.argv.includes('--vercel'), WEB = VERCEL || process.argv.includes('--web'), OUT = VERCEL ? join(import.meta.dirname, 'vercel') : WEB ? join(ROOT, '../BOARDGAME VN/co-ty-phu') : join(import.meta.dirname, 'out'), THREE = join(ROOT, 'node_modules/three');
const { version } = JSON.parse(readFileSync(join(THREE, 'package.json'), 'utf8'));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'artifact'), { recursive: true });
for (const f of ['game.js', 'bot.js', 'rooms.js', 'artifact/net.js', 'artifact/crypto.js']) cpSync(join(ROOT, f), join(OUT, f));
for (const f of readdirSync(join(ROOT, 'public'))) if (f !== 'index.html') cpSync(join(ROOT, 'public', f), join(OUT, 'public', f));
for (const f of ['geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js']) cpSync(join(THREE, 'examples/jsm', f), join(OUT, 'public', f.split('/')[1]));

let html = readFileSync(join(ROOT, 'public/index.html'), 'utf8');
const swap = (from, to) => {
  if (html.split(from).length !== 2) throw new Error(`index.html đổi rồi, không thấy đúng một chỗ: ${from}`);
  html = html.replace(from, () => to);
};
const imports = { three: `https://cdn.jsdelivr.net/npm/three@${version}/build/three.module.min.js`, 'node:crypto': './artifact/crypto.js' };
if (!WEB) swap('</title>', `</title>
<meta name="claude:search" content="Game cờ tỷ phú 3D, chơi với máy hoặc với bạn bè qua mã phòng. Có luật Nhanh và Cổ điển, mua đất, xây nhà, đấu giá, trao đổi. Người chơi có hồ sơ, xu, cửa hàng và tủ đồ cho nhân vật.">`);
swap('href="style.css"', 'href="public/style.css"');
swap('{"imports":{"three":"/three.js"}}', JSON.stringify({ imports }));
// Báo trước mọi file để trình duyệt tải cùng lúc, khỏi lần theo từng lớp import
const early = [imports.three, 'game.js', 'bot.js', 'rooms.js', 'artifact/crypto.js', ...readdirSync(join(OUT, 'public')).filter(f => f.endsWith('.js')).map(f => `public/${f}`)];
swap('</head>', `${early.map(f => `<link rel="modulepreload" href="${f}">`).join('\n')}
<style>
body:not([data-net=on]) :is(.join, #copy, label[for=code]) { display: none; }
claude-share { display: contents; }
</style>
<script>window.GAME_URL = ${VERCEL ? undefined : WEB ? "new URL('../games/co-ty-phu/', location).href" : JSON.stringify(LINK || undefined)}</script>
</head>`);
if (!WEB) swap('<button id="copy" type="button">', '<claude-share hidden><button id="share" type="button">Cho bạn vào trang</button></claude-share><button id="copy" type="button">');
swap('<script src="/socket.io/socket.io.js"></script>', `${WEB ? '<script type="module" src="artifact/peer.js"></script>\n' : ''}<script type="module" src="artifact/net.js"></script>`);
if (WEB) for (const f of ['peer.js', 'peerjs.min.js', 'PeerJS.txt']) cpSync(join(ROOT, 'artifact', f), join(OUT, 'artifact', f));
swap('src="intro.js"', 'src="public/intro.js"');
swap('src="client.js"', 'src="public/client.js"');
writeFileSync(join(OUT, 'index.html'), html);
console.log('Xong:', OUT);
