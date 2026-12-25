// Mic thoại: mỗi cặp người trong phòng nối tiếng thẳng với nhau bằng WebRTC, rooms.js chỉ chuyển hộ lời bắt tay.
// shortcut: nối từng cặp nên chỉ hợp phòng ít người. Phòng đông hơn 6 người thì cần máy chủ trộn tiếng (SFU).
import { isMuted } from './sound.js';
import { toast } from './ui.js';

const TRIES = 3, WAIT = 12_000; // quá ngần này mà chưa nối được thì gọi lại
let ask, me = null, room = [], track = null, asking = false, servers = null;
const links = new Map(), misses = new Map(); // links: id người kia → { pc, sender, audio, timer }. misses: số lần nối hụt

export const setup = options => { ({ ask } = options); };
export const isOn = () => !!track;
export const mute = () => links.forEach(l => { l.audio.muted = isMuted(); }); // nút loa tắt cả tiếng game lẫn tiếng người

const ice = () => servers ??= fetch('/api/turn', { signal: AbortSignal.timeout(5000) }).then(r => (r.ok ? r.json() : null)).catch(() => null)
  .then(r => r?.iceServers ?? [{ urls: 'stun:stun.l.google.com:19302' }]); // chỉ bản Vercel có api/turn.js

function hang(k) {
  const l = links.get(k);
  if (!l) return;
  links.delete(k);
  clearTimeout(l.timer);
  l.pc?.close();
  l.audio.srcObject = null;
}
function lost(k, l) {
  if (links.get(k) !== l) return;
  hang(k);
  misses.set(k, (misses.get(k) ?? 0) + 1);
  if (misses.get(k) === TRIES) toast(`Chưa nối được tiếng với ${room.find(p => p.id === k)?.name}. Đổi giữa Wi-Fi và 4G rồi bật lại mic nhé`, 5000);
  tune(room, me);
}
async function open(k) { // trả về null nếu trong lúc chờ đã có đường khác thay
  hang(k);
  const l = { audio: Object.assign(new Audio(), { autoplay: true, muted: isMuted() }) };
  links.set(k, l);
  const iceServers = await ice();
  if (links.get(k) !== l) return null;
  l.pc = new RTCPeerConnection({ iceServers });
  l.pc.ontrack = e => {
    l.audio.srcObject = new MediaStream([e.track]);
    const play = () => l.audio.play();
    play().catch(() => addEventListener('pointerdown', () => play().catch(() => {}), { once: true })); // vừa tải lại trang thì phải chạm một cái mới được phát tiếng
  };
  l.pc.onconnectionstatechange = () => { if (l.pc.connectionState === 'connected') misses.delete(k); else if (l.pc.connectionState === 'failed') lost(k, l); };
  return l;
}
const settle = pc => new Promise((done, fail) => { // gom đủ địa chỉ rồi mới gửi, để cả cuộc bắt tay chỉ có hai tin
  setTimeout(done, 3000);
  pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') done(); };
  pc.setLocalDescription().catch(fail);
});
async function greet(k, l) {
  await l.sender.replaceTrack(track);
  await settle(l.pc);
  if (links.get(k) !== l) return;
  const { type, sdp } = l.pc.localDescription;
  await ask('voice', { to: k, type, sdp });
}
async function call(k) {
  const l = await open(k);
  if (!l) return;
  l.sender = l.pc.addTransceiver('audio', { direction: 'sendrecv' }).sender; // mở sẵn hai chiều, sau này bật tắt mic chỉ việc thay track
  l.timer = setTimeout(() => { if (l.pc.connectionState !== 'connected') lost(k, l); }, WAIT);
  await greet(k, l);
}
export async function hear({ from, type, sdp }) {
  const old = links.get(from);
  if (type === 'answer') { if (old?.pc?.signalingState === 'have-local-offer') await old.pc.setRemoteDescription({ type, sdp }); return; }
  if (old && old.pc?.connectionState !== 'connected') lost(from, old);
  const l = await open(from);
  if (!l) return;
  await l.pc.setRemoteDescription({ type: 'offer', sdp });
  const [line] = l.pc.getTransceivers();
  line.direction = 'sendrecv';
  l.sender = line.sender;
  await greet(from, l);
}

// Gọi mỗi khi trạng thái phòng tới. Có người bật mic thì mới nối, và chỉ người có id nhỏ hơn gọi để hai bên không gọi chéo nhau
export function tune(players, id) {
  if (players.some(p => p.mic && !room.find(o => o.id === p.id)?.mic)) misses.clear();
  room = players; me = id;
  const mine = players.find(p => p.id === id), others = mine ? players.filter(p => p !== mine && !p.bot && p.online) : [];
  for (const k of [...links.keys(), ...misses.keys()]) if (!others.some(p => p.id === k)) { hang(k); misses.delete(k); }
  for (const p of others) if (id < p.id && (p.mic || mine.mic) && !links.has(p.id) && !(misses.get(p.id) >= TRIES)) call(p.id).catch(console.error);
}
export async function toggle() {
  if (asking) return;
  if (track) { track.stop(); track = null; } else {
    if (!navigator.mediaDevices?.getUserMedia) return toast('Trình duyệt chỉ cho bật mic ở trang https hoặc localhost');
    asking = true;
    try { [track] = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks(); }
    catch (e) { return toast(e.name === 'NotAllowedError' ? 'Chưa được phép dùng mic. Mở quyền mic cho trang này rồi bấm lại nhé' : 'Không mở được mic trên máy này', 5000); }
    finally { asking = false; }
    if (!me) return leave(); // đã rời phòng trong lúc chờ cho phép
    track.onended = () => { if (track) toggle(); }; // rút tai nghe
  }
  for (const l of links.values()) l.sender?.replaceTrack(track).catch(console.error);
  await ask('mic', { on: !!track });
}
export function again() { // vừa vào hoặc vào lại phòng: người khác đã cắt đường cũ nên nối lại từ đầu
  for (const k of links.keys()) hang(k);
  if (track) ask('mic', { on: true });
}
export function leave() {
  tune([], null);
  track?.stop();
  track = null;
}
