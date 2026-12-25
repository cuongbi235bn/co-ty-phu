// Cấp mật khẩu tạm của máy chủ trung chuyển (TURN) Cloudflare cho artifact/peer.js. Hai máy khác mạng, nhất là 4G, thường không nối thẳng được với nhau.
// Khóa nằm ở biến môi trường trên Vercel, không gửi xuống trình duyệt: TURN_KEY_ID, TURN_KEY_API_TOKEN, CF_ACCOUNT_ID, CF_ANALYTICS_TOKEN (chỉ cần quyền Account Analytics: Read).
// Mỗi lần cấp đều hỏi Cloudflare đã dùng bao nhiêu. Gần hết mức miễn phí, hoặc không đọc được số đã dùng, thì ngừng cấp và game quay về nối thẳng.
// shortcut: mật khẩu đã cấp còn dùng được tới 24 giờ nên không cắt được ngay, và chỉ đếm TURN chứ không đếm SFU. Cần chặt hơn thì hạ MAX_GB hoặc xóa khóa TURN trên Cloudflare.
import { limit } from '../auth.js';

const MAX_GB = 900; // Cloudflare tính tiền từ 1.000 GB, chừa 100 GB cho các ván đang chơi và số liệu tới trễ

async function ask(url, key, body) {
  const r = await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`${new URL(url).host} trả về ${r.status}`);
  return r.json();
}
async function usedGB(account, key) { // 31 ngày gần nhất, vì kỳ tính tiền có thể không bắt đầu từ ngày 1
  const day = ago => new Date(Date.now() - ago * 86400_000).toISOString().slice(0, 10);
  const { data, errors } = await ask('https://api.cloudflare.com/client/v4/graphql', key, {
    query: `{ viewer { accounts(filter: { accountTag: ${JSON.stringify(account)} }) { callsTurnUsageAdaptiveGroups(limit: 1, filter: { date_geq: "${day(30)}", date_leq: "${day(0)}" }) { sum { egressBytes } } } } }`,
  });
  const rows = data?.viewer?.accounts?.[0]?.callsTurnUsageAdaptiveGroups;
  if (errors?.length || !rows) throw new Error(`Không đọc được lượng TURN đã dùng: ${JSON.stringify(errors)}`);
  return (rows[0]?.sum.egressBytes ?? 0) / 1e9;
}

export async function GET(req) {
  try {
    const { TURN_KEY_ID: id, TURN_KEY_API_TOKEN: key, CF_ACCOUNT_ID: account, CF_ANALYTICS_TOKEN: stats } = process.env;
    if (!id || !key || !account || !stats) throw new Error('Chưa đặt đủ TURN_KEY_ID, TURN_KEY_API_TOKEN, CF_ACCOUNT_ID, CF_ANALYTICS_TOKEN');
    limit(`turn ${req.headers.get('x-real-ip')}`, 100, 60); // người dùng 4G hay chung một địa chỉ nên để rộng
    const [used, { iceServers }] = await Promise.all([ // hỏi cùng lúc cho nhanh, quá mức thì bỏ mật khẩu vừa xin
      usedGB(account, stats),
      ask(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, key, { ttl: 86400 }),
    ]);
    if (used >= MAX_GB) throw new Error(`Đã dùng ${Math.round(used)} GB TURN, ngừng cấp để không bị tính tiền`);
    return Response.json({ iceServers }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Chưa có máy chủ trung chuyển' }, { status: 503 });
  }
}
