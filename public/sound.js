// Âm thanh tổng hợp tại chỗ. Mỗi nhánh có âm lượng riêng trước bộ nén chung.
let AC, master, music, duck, effects, noiseBuf, timer, nextBeat, step = 0, hall, stand, hush = 0
const waves = {}, band = {}
const level = { music: 65, effects: 85 }
let muted = false, musicOn = true
try {
  muted = localStorage.getItem('ctp-mute') === '1'
  musicOn = localStorage.getItem('ctp-music') !== '0'
  for (const k of Object.keys(level)) {
    const value = localStorage.getItem('ctp-vol-' + k)
    if (value != null && +value >= 0 && +value <= 100) level[k] = +value
  }
} catch {}
const save = (key, value) => { try { localStorage.setItem('ctp-' + key, value) } catch {} }
export const isMuted = () => muted
export const isMusic = () => musicOn
export const volume = k => level[k]

function gain(out, value) {
  const node = AC.createGain()
  node.gain.value = value
  node.connect(out)
  return node
}
function init() {
  if (AC) return true
  if (!window.AudioContext) return false
  try { AC = new AudioContext() } catch { return false }
  const comp = AC.createDynamicsCompressor()
  comp.threshold.value = -13; comp.knee.value = 10; comp.ratio.value = 5
  comp.attack.value = .003; comp.release.value = .14; comp.connect(AC.destination)
  master = gain(comp, muted ? 0 : .86)
  effects = gain(master, level.effects / 100)
  music = gain(master, musicOn ? level.music / 100 : 0)
  duck = gain(music, 1)
  for (const [k, pan] of Object.entries({ melody: .1, chords: -.34, bass: 0, drums: .06, reply: .42 })) {
    const lane = AC.createStereoPanner()
    lane.pan.value = pan; lane.connect(duck); band[k] = lane
  }
  // Tiếng vọng ngắn chỉ dành cho giai điệu, tránh kéo đuôi trống và tiếng va chạm.
  const echo = AC.createDelay()
  echo.delayTime.value = eighth * 1.5
  band.melody.connect(echo); echo.connect(gain(band.reply, .13))
  for (const [name, partials] of Object.entries({
    wood: [1, .31, .095, .14, .025], reed: [1, .18, .33, .08, .1, .04],
    bass: [1, .48, .24, .12, .04], brass: [1, .62, .36, .2, .115, .055, .025],
    string: [1, .31, .29, .19, .08, .12, .06, .05]
  })) waves[name] = AC.createPeriodicWave(new Float32Array(partials.length + 1), Float32Array.of(0, ...partials))
  noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate)
  const data = noiseBuf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return true
}
function fade(node, value) {
  if (!node) return
  const now = AC.currentTime
  node.gain.cancelScheduledValues(now)
  node.gain.setTargetAtTime(value, now, .012)
}
function dip(duration, depth = .32) {
  if (!level.effects) return
  const t = AC.currentTime, a = duck.gain
  if (hush > t) { duration = Math.max(duration, hush - t); depth = .03 } // khúc nhạc của tỉnh chưa dứt thì nhạc nền chưa được vào lại
  if (a.cancelAndHoldAtTime) a.cancelAndHoldAtTime(t)
  else { const v = a.value; a.cancelScheduledValues(t); a.setValueAtTime(v, t) } // Firefox không có hàm trên
  a.linearRampToValueAtTime(depth, t + .035)
  a.setTargetAtTime(1, t + duration, .16)
}
export function unlock() {
  if (!init()) return
  if (AC.state === 'suspended') AC.resume().catch(() => {})
  if (musicOn && !muted) startMusic()
}
export function setMuted(v) {
  muted = v; save('mute', +v)
  fade(master, v ? 0 : .86)
  if (v) stopMusic()
  else unlock()
}
export function setMusic(v) {
  musicOn = v; save('music', +v)
  fade(music, v ? level.music / 100 : 0)
  if (v) unlock()
  else stopMusic()
}
export function setVolume(k, v) {
  if (!(k in level) || !Number.isFinite(v)) return
  level[k] = Math.max(0, Math.min(100, v)); save('vol-' + k, level[k])
  if (k === 'music' && musicOn) fade(music, level.music / 100)
  if (k === 'effects') fade(effects, level.effects / 100)
}
document.addEventListener('visibilitychange', () => {
  if (!AC) return
  if (document.hidden) { stopMusic(); fade(master, 0) }
  else if (!muted) { fade(master, .86); unlock() }
})

const hz = midi => 440 * 2 ** ((midi - 69) / 12)
function envelope(t, dur, vol, attack, hold, out) {
  const g = gain(out, 0), a = g.gain
  a.setValueAtTime(0, t); a.linearRampToValueAtTime(vol, t + attack)
  if (hold > attack) a.linearRampToValueAtTime(vol * .78, t + hold)
  a.exponentialRampToValueAtTime(.0001, t + dur)
  return g
}
function tone(f, t, dur, { type = 'sine', vol = .15, f2 = 0, at = .004, hold = 0, out = effects, vib = 0, bend = dur } = {}) {
  const o = AC.createOscillator()
  if (waves[type]) o.setPeriodicWave(waves[type])
  else o.type = type
  o.frequency.setValueAtTime(f, t)
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + bend)
  if (vib) {
    const lfo = AC.createOscillator()
    lfo.frequency.value = vib
    lfo.connect(gain(o.detune, vib > 8 ? 76 : 12))
    lfo.start(t); lfo.stop(t + dur)
  }
  o.connect(envelope(t, dur, vol, at, hold, out))
  o.start(t); o.stop(t + dur)
}
function noise(t, dur, { vol = .25, f = 1800, q = 1, f2 = 0, type = 'bandpass', at = .002, hold = 0, out = effects } = {}) {
  const s = AC.createBufferSource(), b = AC.createBiquadFilter()
  s.buffer = noiseBuf; b.type = type; b.frequency.setValueAtTime(f, t); b.Q.value = q
  if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur)
  s.connect(b); b.connect(envelope(t, dur, vol, at, hold, out))
  s.start(t, Math.random() * .45); s.stop(t + dur)
}
// Dây gảy (Karplus-Strong): một chùm nhiễu chạy vòng trong ống dài đúng một chu kỳ. bright càng lớn tiếng càng sắc, from là số nửa cung nhấn dây
const strings = new Map()
function pluck(n, t, dur, { vol = .3, bright = .5, from = 0, out = effects } = {}) {
  const key = n + '/' + bright, rate = AC.sampleRate, P = Math.round(rate / hz(n))
  if (!strings.has(key)) {
    const buffer = AC.createBuffer(1, Math.floor(rate * 1.9), rate), d = buffer.getChannelData(0)
    let last = 0, mean = 0, peak = 0
    for (let i = 0; i < P; i++) d[i] = last += (Math.random() * 2 - 1 - last) * bright
    for (let i = P - 1, k = Math.round(P * .18); i >= k; i--) d[i] -= d[i - k] * .7 // gảy gần ngựa đàn
    for (let i = 0; i < P; i++) mean += d[i] / P
    for (let i = 0; i < P; i++) peak = Math.max(peak, Math.abs(d[i] -= mean))
    for (let i = 0; i < P; i++) d[i] /= peak
    for (let i = P; i < d.length; i++) d[i] = .4985 * (d[i - P] + d[i - P + 1])
    strings.set(key, buffer)
  }
  const s = AC.createBufferSource(), r = hz(n) * (P - .5) / rate
  s.buffer = strings.get(key)
  s.playbackRate.setValueAtTime(r * 2 ** (from / 12), t)
  if (from) s.playbackRate.exponentialRampToValueAtTime(r, t + .1)
  s.connect(envelope(t, dur, vol, .002, 0, out)); s.start(t); s.stop(t + dur)
}
// Hơi liền cả câu (sáo, nhị, kèn, đàn bầu): nốt sau trượt từ nốt trước, nốt ngân thì rung. notes là [nốt, lúc vào, độ dài]
function breath(notes, t, { type = 'wood', vol = .2, glide = .035, vib = 5.4, deep = 16, air = 0, fall = 0, twin = 0, out = effects } = {}) {
  const [, s1, d1] = notes.at(-1), end = t + s1 + d1 + .6, body = gain(out, 0), v = body.gain, lfo = AC.createOscillator(), wide = AC.createGain()
  lfo.frequency.value = vib; lfo.connect(wide); wide.gain.setValueAtTime(0, t); lfo.start(t); lfo.stop(end)
  const pipes = (twin ? [-twin, twin] : [0]).map(cents => {
    const o = AC.createOscillator()
    if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = type
    o.detune.value = cents; wide.connect(o.detune); o.connect(body); o.start(t); o.stop(end)
    return o.frequency
  })
  notes.forEach(([n, s, d], i) => {
    const on = t + s, off = on + d, next = notes[i + 1]
    for (const f of pipes) {
      f.setValueAtTime(hz(i ? notes[i - 1][0] : n - 1), on)
      f.exponentialRampToValueAtTime(hz(n), on + Math.min(glide, d * .6))
    }
    v.setTargetAtTime(vol, on, .012)
    if (fall && d > .15) v.setTargetAtTime(vol * .3, on + .07, fall)
    v.setTargetAtTime(next && next[1] - s - d < .01 ? vol * .45 : 0, off - .035, next ? .014 : .1)
    wide.gain.setValueAtTime(0, on)
    if (d > .22) wide.gain.setTargetAtTime(deep, on + .12, .08)
    if (air) noise(on, d, { f: hz(n), q: 5, vol: air, at: Math.min(.03, d / 3), hold: d * .6, out })
  })
}

function bell(n, t, vol, dur = .46, out = effects) {
  const f = hz(n)
  tone(f, t, dur, { vol, out, type: 'wood', hold: .024 })
  tone(f * 3.01, t, dur * .38, { vol: vol * .23, out })
}
function run(notes, t, gap, vol, dur) {
  notes.forEach((n, i) => bell(n, t + i * gap, vol, dur))
}
function drum(t, out, vol) {
  tone(162, t, .24, { f2: 54, bend: .076, type: 'bass', vol, out, at: .002, hold: .035 })
  noise(t, .035, { f: 2100, vol: vol * .45, out })
}
function clap(t, out, vol) {
  tone(218, t, .11, { type: 'wood', vol: vol * .46, f2: 140, out })
  for (const i of [0, 1, 2]) noise(t + .011 * i, i === 2 ? .17 : .025, { f: 1450 + i * 480, vol, out, q: .72 })
}

// Cú đá và búa dùng chung lớp trầm. Phần âm sắc phía trên tách riêng.
function impact(t, hammer) {
  drum(t, effects, hammer ? .4 : .54)
  noise(t, .16, { f: 2900, f2: 500, vol: .65, q: .66 })
  noise(t + .029, .21, { f: 780, f2: 230, vol: .48, q: .5 })
  tone(hammer ? 770 : 360, t, .135, { type: 'brass', f2: hammer ? 392 : 87, vol: .32, bend: .085 })
  if (hammer) {
    tone(450, t + .06, .39, { type: 'reed', f2: 860, bend: .14, vib: 22, vol: .21, hold: .11 })
    run([91,86,91], t + .16, .073, .09, .19)
  } else {
    clap(t + .012, effects, .26)
    tone(215, t + .044, .34, { type: 'reed', f2: 770, bend: .18, vib: 17, vol: .22, hold: .11 })
  }
}
function fanfare(t, win, speed) {
  const beat = (win ? .134 : .102) * speed
  const notes = win ? [79,79,0,84,83,81,79,76,77,79,84] : [72,76,79,84,0,79,84]
  const end = t + (notes.length - 1) * beat
  notes.forEach((n, i) => {
    if (!n) return
    const last = i === notes.length - 1, time = t + i * beat
    const dur = last ? (win ? 1.22 : .58) : beat * 1.9
    tone(hz(n) * .955, time, dur, { type: 'brass', vol: .154, f2: hz(n), bend: .024, at: .012, hold: last ? dur * .31 : beat * .56, vib: last ? 5 : 0 })
    tone(hz(n - 12), time, dur, { type: 'reed', vol: .107, hold: dur * .25 })
    if (i % 2 === 0) drum(time, effects, .245)
    else clap(time, effects, .13)
  })
  for (const n of [48,60,64,67]) tone(hz(n), end, win ? 1.42 : .67, { type: 'string', vol: .079, hold: win ? .32 : .1 })
  noise(end, 1.1, { f: 4700, type: 'highpass', vol: .17 })
  run([84,88,91,96], end + .06, .058, .084, .46)
  if (win) {
    // Vỗ tay rải đều sau hợp âm cuối.
    for (let i = 0; i < 38; i++) noise(end + .034 * i, .084, { f: 850 + Math.random() * 1400, vol: .2 * (1 - i / 42), q: .62 })
    noise(end, 1.5, { f: 970, f2: 1800, vol: .24, at: .15, hold: .57 })
  }
}

const pentatonic = [0,2,4,7,9,12,14,16,19,21]
export function sfx(name, k = 0) {
  if (muted || !level.effects || document.hidden || AC?.state !== 'running') return
  const t = AC.currentTime
  switch (name) {
    case 'hop': {
      const n = 65 + pentatonic[(k % pentatonic.length + pentatonic.length) % pentatonic.length]
      tone(hz(n), t, .13, { type: 'wood', vol: .155, f2: hz(n + 1), hold: .014 })
      tone(k % 2 ? 325 : 278, t, .061, { type: 'string', vol: .14, f2: 178 })
      noise(t, .055, { vol: .1, f: 1350 })
      break
    }
    case 'dice':
      for (const [i, off] of [0,.067,.129,.185,.29,.43,.54,.62,.69,.76].entries()) {
        const time = t + off * (k || 1)
        noise(time, .054, { vol: .25, f: 2500 + Math.random() * 1100 })
        tone(i % 2 ? 625 : 433, time, .059, { type: 'wood', vol: .15, f2: 225 })
      }
      break
    case 'rattle': // xúc xắc va nhau trong tay
      for (const off of [0, .05]) { noise(t + off, .04, { vol: .17, f: 2300 + Math.random() * 1500 }); tone(430 + Math.random() * 260, t + off, .045, { type: 'wood', vol: .1, f2: 230 }) }
      break
    case 'hammer': // búa gõ dồn, cứ bốn nhát lại một đường cưa
      noise(t, .04, { vol: .2, f: 2500 + k % 3 * 500 }); tone([520, 660, 590][k % 3], t, .075, { type: 'wood', vol: .17, f2: 250 })
      if (k % 4 === 3) noise(t + .05, .1, { vol: .1, f: 5200, f2: 2900 })
      break
    case 'coin': run([88 + k % 5, 95 + k % 5], t, .035, .07, .16); break
    case 'stamp': dip(.4); drum(t, effects, .5); noise(t, .09, { f: 900, vol: .5 }); run([72,79,84,91], t + .14, .06, .1, .3); break
    case 'banner': noise(t, .3, { vol: .2, f: 420, f2: 3200, at: .1 }); drum(t + .16, effects, .26); run([72,76,79], t + .18, .07, .13, .3); break
    case 'six': dip(.34); run([72,76,79,84,88], t, .058, .18, .29); clap(t + .22, effects, .16); break
    case 'windup':
      dip(.44, .19)
      noise(t, .4 * k, { f: 440, f2: 4300, vol: .35, at: .3 * k })
      tone(176, t, .38 * k, { type: 'string', f2: 626, vol: .093, at: .29 * k })
      break
    case 'kick': dip(.73, .21); impact(t, false); break
    case 'flight': {
      const mid = t + .39 * k
      tone(620, t, .43 * k, { f2: 1320, at: .12 * k, hold: .31 * k, vol: .115 })
      tone(1320, mid, .63 * k, { f2: 222, vib: 12, vol: .118, hold: .38 * k })
      noise(mid, .69 * k, { f: 2800, f2: 320, vol: .2, at: .23 * k })
      break
    }
    case 'land':
      drum(t, effects, .32)
      tone(255, t, .19, { type: 'wood', f2: 74, vol: .31 })
      noise(t, .18, { f: 540, vol: .48 })
      run([84,88,91], t + .07, .083, .077, .23)
      break
    case 'whoosh':
      noise(t, .46, { vol: .28, f: 530, f2: 4600, at: .13 })
      run([67,72,76,79,84,88], t, .05, .105, .24)
      break
    case 'slip':
      dip(.5)
      tone(740, t, .134, { type: 'reed', vol: .21, f2: 1290, hold: .075 })
      tone(1290, t + .117, .54, { type: 'reed', vol: .2, f2: 146, vib: 13, hold: .22 })
      noise(t, .45, { f: 3400, f2: 700, vol: .21 })
      break
    case 'item': run([79,84], t, .06, .105, .23); break
    case 'box':
      dip(.37)
      tone(310, t, .28 * k, { type: 'wood', f2: 830, vol: .14, at: .16 * k })
      run([76,79,84,88], t + .245 * k, .05, .158, .36)
      noise(t + .25 * k, .29, { vol: .23, f: 5200, q: .7 })
      break
    case 'ice':
      dip(.59)
      noise(t, .77, { vol: .22, f: 1450, f2: 6600, q: .64, at: .114 })
      run([79,86,90,93,97], t, .073, .122, .6)
      run([93,90,86], t + .41, .06, .065, .27)
      break
    case 'crack':
      for (let i = 0; i < 6; i++) noise(t + i * .028, .147, { vol: .31, f: 950 + Math.random() * 3900 })
      run([96,91,86,79], t, .044, .107, .35)
      break
    case 'bubble':
      dip(.39)
      for (const [i, f] of [356,520,422,730,880].entries()) tone(f, t + i * .087, .155, { vol: .181, f2: f * 1.85, bend: .068, hold: .037 })
      bell(91, t + .42, .088)
      break
    case 'rocket':
      dip(.61)
      drum(t, effects, .31)
      noise(t, .79, { vol: .56, f: 180, f2: 2800, q: .52, at: .086, hold: .31 })
      tone(101, t, .69, { type: 'brass', vol: .18, f2: 850, hold: .34 })
      tone(216, t + .135, .49, { vol: .084, f2: 1410, hold: .21 })
      break
    case 'bonk': dip(.45); impact(t, true); break
    case 'double':
      dip(.47); run([67,71,74], t, .052, .18, .31); run([74,79,83], t + .21, .052, .18, .31)
      for (const i of [0,.21]) clap(t + i, effects, .143)
      break
    case 'toss':
      tone(350, t, .32, { vol: .15, f2: 960, hold: .1 })
      tone(960, t + .255, .29, { vol: .13, f2: 450, hold: .065 })
      break
    case 'pop': tone(340, t, .146, { vol: .23, f2: 1020, bend: .051, hold: .024 }); break
    case 'finish': dip(.65 * k, .17); drum(t, effects, .3); run([60,67,72,76,79,84], t, .088 * k, .17, .32 * k); break
    case 'home': dip(.95, .13); fanfare(t, false, k || 1); break
    case 'win': dip(2.64, .055); fanfare(t, true, 1); break
    case 'no': tone(392, t, .2, { type: 'reed', vol: .128, f2: 370 }); tone(330, t + .145, .31, { type: 'reed', vol: .134, f2: 290 }); break
    case 'turn': run([72,79], t, .087, .135, .28); break
    case 'click': tone(900, t, .054, { vol: .094, f2: 640 }); break
    // Tiếng riêng cho thẻ Cơ hội, Khí vận
    case 'coi': dip(.5); for (const [off, dur] of [[0, .22], [.3, .62]]) for (const f of [311, 392, 466]) tone(f, t + off, dur, { type: 'brass', vol: .1, hold: dur * .7, at: .02 }); break
    case 'chuong': run([91, 88, 91, 88, 95], t, .11, .13, .7); break
    case 'sam': dip(.8, .15); noise(t, .12, { type: 'highpass', f: 2600, vol: .5 }); noise(t + .05, 1.5, { f: 210, f2: 70, vol: .9, q: .5, hold: .4 }); noise(t + .2, 1.6, { f: 900, f2: 2600, vol: .16, at: .6, hold: 1 }); drum(t + .06, effects, .5); break
    case 'hu': dip(.5); for (const i of [0, 1, 2]) { tone(620, t + i * .48, .25, { type: 'reed', f2: 940, vol: .11, hold: .2 }); tone(940, t + i * .48 + .24, .25, { type: 'reed', f2: 620, vol: .11, hold: .2 }) } break
    case 'nuoc': dip(.5); noise(t, 1.5, { f: 320, f2: 1500, vol: .5, q: .5, at: .5, hold: .8 }); for (const [i, f] of [420, 610, 380, 720, 520, 860].entries()) tone(f, t + .35 + i * .15, .15, { vol: .12, f2: f * 1.8, bend: .07 }); break
    case 'ga': dip(.5); for (const [off, f, f2, dur] of [[0, 520, 700, .15], [.17, 640, 830, .15], [.34, 760, 1050, .2], [.55, 1050, 560, .6]]) tone(f, t + off, dur, { type: 'reed', f2, vol: .2, hold: dur * .6, vib: off > .5 ? 14 : 0 }); break
    case 'trong': dip(.7); for (const [i, off] of [0, .2, .3, .4, .6, .8, .9, 1, 1.2, 1.3, 1.4, 1.6].entries()) { drum(t + off, effects, i % 4 ? .3 : .5); if (i % 2) noise(t + off, .22, { type: 'highpass', f: 5200, vol: .13 }) } break
    case 'phao': dip(.7); for (const i of [0, 1, 2, 3, 4]) { const at = t + i * .27; tone(500, at, .22, { f2: 1700, vol: .06 }); drum(at + .2, effects, .34); for (let k = 0; k < 6; k++) noise(at + .22 + k * .04, .07, { f: 1800 + Math.random() * 3600, vol: .2 * (1 - k / 8) }) } break
    case 'chim': dip(.5); for (const [i, n] of [84, 88, 91, 96].entries()) tone(hz(n), t + i * .085, .2, { type: 'wood', f2: hz(n + 3), bend: .05, vol: .12, vib: 11, hold: .1 }); tone(hz(98), t + .36, .5, { type: 'wood', f2: hz(91), vol: .13, vib: 9, hold: .24 }); noise(t, .5, { f: 600, f2: 1700, vol: .16, at: .2 }); break
    case 'dizzy': run([88,83,86,81,84,79], t, .085, .119, .19); break
  }
}

/* Tiếng cho intro BeeStudio, mốc giây khớp keyframes fly, drop, pose trong style.css: ong vo ve bay từ phải sang, thả tám chữ,
   đậu xuống thành chữ B ở giây 1.55. late() là số giây intro đã chạy, nên tiếng vào muộn vẫn khớp hình. */
export async function wake() { if (!muted && level.effects && init()) await AC.resume().catch(() => {}) } // gọi thẳng trong cú bấm thì trình duyệt mới cho bật loa
export async function intro(late) {
  if (muted || !level.effects || !init()) return
  if (stand) fade(stand, 0)
  const out = stand = gain(effects, 1)
  await wake()
  if (stand !== out || document.hidden || AC.state !== 'running') return
  const from = late(), t = AC.currentTime + .02 - from, land = 1.55
  if (from > land + .1) return
  const side = x => { const p = AC.createStereoPanner(); p.pan.value = x; p.connect(out); return p }
  const path = [[0, .95, 178, .03], [.42, .6, 236, .17], [.75, .3, 205, .13], [1.17, -.2, 252, .17], [1.5, -.5, 150, .04]], next = path.findIndex(([s]) => s > from) // giây, trái phải, cao độ, độ to
  if (next > 0) {
    const a = path[next - 1], b = path[next], last = 1.5, lane = side(0), body = gain(lane, 0), low = AC.createBiquadFilter(), flap = AC.createOscillator()
    path.splice(0, next, a.map((v, i) => v + (b[i] - v) * (from - a[0]) / (b[0] - a[0]))) // vào muộn thì bắt đầu ngay giữa quãng bay
    low.frequency.value = 2200; low.connect(body)
    flap.frequency.value = 20; flap.connect(gain(body.gain, .045)); flap.start(t + from); flap.stop(t + last)
    const wings = [-9, 9].map(cents => {
      const o = AC.createOscillator()
      o.type = 'sawtooth'; o.detune.value = cents; o.connect(low); o.start(t + from); o.stop(t + last + .08)
      return o.frequency
    })
    path.forEach(([s, x, f, v], i) => {
      for (const [a, value] of [[lane.pan, x], [body.gain, i && v], ...wings.map(w => [w, f])]) i ? a.linearRampToValueAtTime(value, t + s) : a.setValueAtTime(value, t + s)
    })
    body.gain.linearRampToValueAtTime(0, t + last + .06)
  }
  for (const [i, n] of [67,69,72,74,76,79,81,83].entries()) { // mỗi chữ chạm đất một nốt, leo dần lên nốt Đô của chữ B
    const s = .645 + i * .1, lane = side(.5 - i * .13)
    if (s < from) continue
    tone(340, t + s, .07, { f2: 760, bend: .04, vol: .1, out: lane })
    bell(n, t + s, .2, .34, lane)
  }
  hush = t + land + 1; dip(hush - AC.currentTime, .03) // nhạc nền chờ intro xong mới vào
  drum(t + land, out, .42)
  tone(300, t + land, .16, { f2: 900, bend: .06, vol: .15, hold: .03, out })
  for (const n of [48,60,64,67,72]) tone(hz(n), t + land, 1.15, { type: 'string', vol: .075, at: .012, hold: .3, out })
  bell(84, t + land, .24, .95, out)
  for (const [i, n] of [88,91,96].entries()) bell(n, t + land + .12 + i * .075, .13, .75, out)
}

// Bản nhạc 16 ô nhịp, hai lượt phối khí. Mỗi hàng là nốt trầm, hợp âm và tám móc đơn.
// 0 là dấu lặng, số âm kéo dài nốt trước.
const eighth = 30 / 128
const score = [
  [36,[60,64,69], [76,-1,79,81, 0,79,76,72]],
  [33,[61,64,67], [73,76,0,81, -1,79,76,0]],
  [38,[60,65,69], [74,-1,77,81, 0,84,81,77]],
  [31,[59,62,65], [79,-1,74,0, 71,74,76,0]],
  [40,[59,62,67], [76,79,0,83, -1,81,79,76]],
  [33,[60,64,67], [81,-1,76,0, 72,76,79,0]],
  [38,[60,65,69], [77,81,84,0, 81,-1,77,76]],
  [31,[59,62,65], [74,-1,-1,0, 0,67,69,71]],
  [41,[60,65,69], [72,-1,69,0, 72,77,-1,76]],
  [31,[59,62,67], [74,71,0,74, 79,-1,74,0]],
  [40,[59,62,67], [71,-1,67,0, 71,76,-1,74]],
  [33,[61,64,67], [73,76,0,79, 81,-1,0,76]],
  [38,[60,65,69], [77,0,74,77, 81,-1,84,0]],
  [31,[59,62,65], [83,79,0,77, 74,-1,71,74]],
  [36,[60,64,69], [72,-1,76,79, -1,76,72,0]],
  [36,[60,64,67], [0,67,72,0, 76,-1,0,0]]
]
function musicStep(i, t) {
  const bar = Math.floor(i / 8) % score.length, j = i % 8
  const [root, chord, melody] = score[bar], n = melody[j]
  const second = i >= score.length * 8, bridge = bar >= 8 && bar < 12
  const fill = bar % 4 === 3 && j >= 5
  if (n > 0) {
    let beats = 1
    while (melody[j + beats] === -1) beats++
    const f = hz(n), long = beats > 1, reed = second !== bridge
    tone(f * .987, t, eighth * beats + .085, {
      f2: f, bend: .022, vol: reed ? .095 : .118, type: reed ? 'reed' : 'wood',
      at: reed ? .018 : .006, hold: long ? eighth * (beats - .85) : .045,
      vib: long ? 5.5 : 0, out: band.melody
    })
    tone(f * 2.005, t, .13, { vol: .022, out: band.melody })
    if (second && (j === 0 || long)) tone(f / 2, t, .26, { type: 'string', vol: .045, out: band.reply })
  } else if (!n && j > 1 && !fill) {
    bell(chord[j % 3] + 12, t, .047, .29, band.reply)
  }
  if (j === 0 || j === 3 || j === 4 || j === 7) {
    const bass = j === 0 ? root : j === 3 ? root + 7 : j === 4 ? root + 12 : score[(bar + 1) % score.length][0] + (bar % 2 ? -1 : 2)
    tone(hz(bass), t, j % 2 ? .24 : .43, { type: 'bass', vol: j % 2 ? .088 : .16, hold: j % 2 ? .03 : .09, out: band.bass })
  }
  if (j % 2 && !fill) chord.forEach((m, k) => {
    tone(hz(m), t + k * .008, .158, { type: 'string', vol: j % 4 === 1 ? .054 : .034, hold: .035, out: band.chords })
  })
  if (j === 0 || j === 4 || (second && j === 3)) drum(t, band.drums, j === 3 ? .081 : .154)
  if (j === 2 || j === 6) clap(t, band.drums, .115)
  noise(t, j === 7 ? .14 : .066, { type: 'highpass', f: 6400, vol: j % 2 ? .048 : .026, out: band.drums })
  if (fill) {
    tone(350 - (j - 5) * 63, t, .16, { type: 'wood', f2: 138, vol: .1, out: band.drums })
    if (j === 7) clap(t + .103, band.drums, .08)
  }
}
// Theo đồng hồ âm thanh, tránh phát dồn nốt nếu khung hình chậm.
function schedule() {
  if (AC.state !== 'running' || document.hidden) return
  const now = AC.currentTime
  if (nextBeat < now) nextBeat = now + .025
  while (nextBeat < now + .19) {
    musicStep(step, nextBeat)
    nextBeat += eighth * (step % 2 ? .89 : 1.11)
    step = (step + 1) % (score.length * 16)
  }
}
function startMusic() {
  if (timer || document.hidden) return
  nextBeat = AC.currentTime + .05
  schedule(); timer = setInterval(schedule, 50)
}
function stopMusic() { clearInterval(timer); timer = null }

/* Khúc nhạc riêng của từng thành phố trên từng bản đồ, cất lên lúc khánh thành công trình cấp 5.
   bai: d r m f s l b t là đô rê mi fa sol la si giáng si, chữ hoa cao hơn một quãng tám, thêm # là thăng, thêm ' thì cao hai quãng tám, - là lặng, số đứng sau là độ dài tính bằng u giây.
   ban: các nhạc cụ cùng chơi câu đó, +12 là lên một quãng tám. go: nhịp gõ, mỗi chữ một tiếng trong GO, cách nhau buoc lần u.
   dem: hợp âm đệm và số u mỗi phách, phách đầu là tiếng trầm, các phách sau là hợp âm. Chữ thường là hợp âm trong giọng, chữ hoa là hợp âm trưởng. mo: tiếng mở màn, tre: chờ bao lâu rồi mới vào câu nhạc.
   Bài có sẵn thì ghi tên, đều là dân ca hoặc nhạc đã hết bản quyền. Khúc không ghi tên bài là soạn mới theo lối nhạc và nhạc cụ của vùng đó */
const PITCH = { d: 60, r: 62, m: 64, f: 65, s: 67, l: 69, b: 70, t: 71 }
const read = (text, u, key = 0) => {
  let at = 0
  return [...text.matchAll(/([a-z-])(#?)('?)([\d.]+)/gi)].flatMap(([, c, sharp, up, n]) => {
    const s = at
    at += n * u
    return c === '-' ? [] : [[PITCH[c.toLowerCase()] + key + (c < 'a' ? 12 : 0) + (up ? 12 : 0) + (sharp ? 1 : 0), s, n * u]]
  })
}
const each = f => (notes, t, out) => notes.forEach(([n, s, d], i) => f(n, t + s, d, out, i))
const sing = look => (notes, t, out) => breath(notes, t, { ...look, out })
function gong(n, t, dur, vol, out) { // hai âm lệch nhau vài phần trăm nên tiếng chiêng ngân thành từng đợt
  for (const [k, v, d] of [[1, 1, 1], [1.013, .6, 1], [2.01, .45, .7], [2.74, .3, .45], [4.1, .14, .25]]) tone(hz(n) * k, t, dur * d, { vol: vol * v, at: .012, out })
  noise(t, .06, { f: 700, vol: vol * .7, out })
}
const DAN = {
  sao: sing({ vol: .17, air: .07, deep: 18 }), // sáo trúc
  bau: sing({ vol: .3, glide: .13, vib: 6, deep: 34, fall: .4 }), // đàn bầu
  nhi: sing({ type: 'string', vol: .165, glide: .06, vib: 6.4, deep: 24 }), // đàn nhị
  ken: sing({ type: 'brass', vol: .15, glide: .045, vib: 7, deep: 24 }), // kèn bầu, kèn saranai của người Chăm
  phong: sing({ type: 'reed', vol: .13, glide: .008, deep: 5, twin: 7 }), // phong cầm
  khen: each((n, t, d, out) => { for (const k of [-12, -5, 0]) tone(hz(n + k), t, d + .05, { type: 'reed', vol: .06, at: .02, hold: d * .8, out }) }), // khèn Mông thổi chồng quãng năm
  tranh: each((n, t, d, out) => pluck(n, t, Math.max(.8, d * 2.4), { vol: .24, bright: .85, out })),
  kim: each((n, t, d, out, i) => pluck(n, t, Math.max(.45, d * 1.6), { vol: .4, bright: .28, from: i % 5 === 4 ? -1 : 0, out })), // đàn kìm, đàn tính
  lom: each((n, t, d, out) => pluck(n, t, Math.max(.6, d * 2), { vol: .44, bright: .4, from: d > .2 ? -2 : 0, out })), // ghi-ta phím lõm, nhấn dây ở nốt ngân
  trung: each((n, t, d, out) => { tone(hz(n), t, .5, { vol: .3, out }); tone(hz(n) * 3.93, t, .07, { vol: .1, out }); noise(t, .02, { f: 1900, vol: .16, out }) }),
  da: each((n, t, d, out) => { for (const [k, v, l] of [[1, .24, 1.1], [2.76, .12, .5], [5.4, .07, .2]]) tone(hz(n) * k, t, l, { vol: v, out }); noise(t, .018, { f: 4200, vol: .22, out }) }), // đàn đá
  cong: each((n, t, d, out) => gong(n, t, 1.3, .17, out)),
  sam: each((n, t, d, out) => { pluck(n, t, Math.max(.35, d * 1.5), { vol: .36, bright: .95, out }); noise(t, .02, { f: 2600, vol: .16, out }) }), // shamisen, miếng gảy đập vào mặt da
  shaku: sing({ vol: .17, air: .16, glide: .09, vib: 4.6, deep: 30 }), // sáo shakuhachi
  tui: sing({ type: 'reed', vol: .16, glide: .006, deep: 0, twin: 4 }), // kèn túi
  bo: sing({ type: 'brass', vol: .15, glide: .012, deep: 8, twin: 5 }), // bộ kèn đồng
  hat: sing({ vol: .16, glide: .05, vib: 5, deep: 14, twin: 9 }), // dàn đồng ca
  ghi: each((n, t, d, out) => pluck(n, t, Math.max(.6, d * 2), { vol: .32, bright: .55, out })), // ghi-ta, đàn lia, đàn oud
  man: each((n, t, d, out) => { for (let s = 0; s < d; s += .085) pluck(n, t + s, .3, { vol: .26, bright: .8, out }) }), // mandolin vê dây
  hop: each((n, t, d, out) => bell(n, t, .17, .7, out)), // hộp nhạc
  chuong: each((n, t, d, out) => { for (const [k, v, l] of [[.5, .5, 2.4], [1, 1, 2], [1.19, .5, 1.4], [1.5, .3, 1], [2, .5, .8], [2.67, .2, .4]]) tone(hz(n) * k, t, l, { vol: .15 * v, out }); noise(t, .03, { f: 2400, vol: .1, out }) }), // chuông nhà thờ, có quãng ba thứ trong tiếng ngân
  ro: each((n, t, d, out) => { for (const k of [0, 7]) for (const c of [.996, 1.004]) tone(hz(n + k) * c, t, d + .04, { type: 'sawtooth', vol: .055, hold: d * .8, out }) }), // ghi-ta điện bấm hợp âm quãng năm
}
const GO = {
  T(t, out) { tone(118, t, .55, { f2: 46, bend: .12, type: 'bass', vol: .55, at: .002, out }); noise(t, .05, { f: 900, vol: .25, out }) }, // trống cái
  t(t, out) { tone(205, t, .2, { f2: 92, bend: .07, type: 'bass', vol: .3, at: .002, out }); noise(t, .03, { f: 1700, vol: .12, out }) },
  c(t, out) { tone(900, t, .04, { type: 'wood', f2: 600, vol: .16, out }); noise(t, .03, { f: 3200, vol: .2, out }) }, // gõ tang trống
  b(t, out) { tone(262, t, .1, { type: 'wood', f2: 196, vol: .24, out }) }, // trống cơm: bập
  p(t, out) { tone(150, t, .26, { type: 'bass', f2: 110, vol: .36, out }) }, // và bùng
  m(t, out) { tone(620, t, .09, { type: 'wood', f2: 540, vol: .2, out }) }, // mõ
  l(t, out) { tone(1250, t, .05, { type: 'wood', f2: 1100, vol: .2, out }); noise(t, .015, { f: 4000, vol: .14, out }) }, // song lang
  s(t, out) { noise(t, .06, { type: 'highpass', f: 7000, vol: .1, out }) }, // sênh tiền
  x(t, out) { noise(t, .5, { type: 'highpass', f: 4800, vol: .14, out }) }, // chũm chọe
  h(t, out) { tone(1480, t, .07, { type: 'wood', vol: .15, out }) }, // hai thanh tre của xe hủ tiếu gõ
  k(t, out) { tone(1110, t, .07, { type: 'wood', vol: .15, out }) },
  G(t, out) { gong(43, t, 2.4, .26, out) }, // chiêng lớn
  r(t, out) { noise(t, .11, { type: 'highpass', f: 1500, vol: .16, out }); tone(210, t, .06, { type: 'wood', vol: .1, out }) }, // trống nhỏ có dây
  n(t, out) { tone(2150, t, .16, { type: 'wood', vol: .07, out }); tone(5300, t, .1, { vol: .05, out }) }, // thanh la nhỏ
  a(t, out) { for (const f of [820, 1370, 2900]) tone(f, t, .5, { vol: .08, out }); noise(t, .04, { f: 3800, vol: .3, out }) }, // búa nện đe
  q(t, out) { tone(560, t, .07, { type: 'wood', f2: 330, vol: .3, out }); noise(t, .03, { f: 1500, vol: .3, out }) }, // vợt đánh bóng
}
function chords([list, beat], u, key, t, out) {
  let at = 0
  for (const [, c, n] of list.matchAll(/([a-z-])(\d+)/gi)) {
    const root = PITCH[c.toLowerCase()] + key
    for (let k = 0; c !== '-' && k * beat < n; k++) {
      const s = t + (at + k * beat) * u
      if (!k) tone(hz(36 + root % 12), s, .42, { type: 'bass', vol: .2, hold: .08, out })
      else for (const m of [0, 'rml'.includes(c) ? 3 : 4, 7]) pluck(55 + (root + m - 55) % 12, s, .32, { vol: .085, bright: .4, out })
    }
    at += +n
  }
}
const sea = (t, out) => { for (const s of [0, 2.7]) noise(t + s, 3, { type: 'lowpass', f: 380, f2: 1500, vol: .2, at: 1.2, hold: 1.7, out }) }
const stream = (t, out) => { for (const [i, f] of [420, 610, 380, 720, 520, 860, 460].entries()) tone(f, t + i * .13, .15, { vol: .06, f2: f * 1.8, bend: .07, out }) }
const horn = (t, out, dur, list, vol = .13) => { for (const n of list) tone(hz(n), t, dur, { type: 'brass', vol, at: .07, hold: dur * .75, out }) }
const drone = (t, out, dur, list, type, vol) => { for (const n of list) tone(hz(n), t, dur, { type, vol, at: .35, hold: dur * .75, out }) }
const crowd = (t, out) => noise(t, 2.8, { f: 800, f2: 1300, q: .6, vol: .3, at: .6, hold: 1.3, out })
const KHUC = {
  viet: {
    1: { u: .1, key: -2, bai: 'R2D1l1s2l2 D2R6 R2D1l1s2l2 D2R6 F2R2F2F2 f2R6 R2D1l1s2l2 D2R8', ban: 'kim sao+12', go: 'm.c.m.cc', mo: stream }, // Cà Mau: Lý đất giồng
    3: { u: .145, bai: 'D3R1F2S2 F1R1D2l2D4 s2l1D1R2F1R1 D2l1s1l2s8', ban: 'lom nhi', go: 'l.......l...l...', mo: (t, out) => noise(t, 5.5, { f: 300, f2: 620, q: .8, vol: .16, at: 2, hold: 3.4, out }) }, // Bạc Liêu: lối đờn ca tài tử, gió qua cánh đồng quạt
    6: { u: .15, key: -2, bai: 'r2r2f2s2 f2s2s1l1R6 R2R2l2s2 s2f2l2s1l1 f2s8', ban: 'lom sao+12', go: 'l...m.m.' }, // Bến Tre: Lý cái mơn
    8: { u: .112, bai: 'R1D1R2R2D1R1 F2l2D2l2 D4R1D1l1D1 R8 s2l1D1l2s1f1 r4f2d2 r1f1s1l1s8', ban: 'tranh kim nhi', go: 'l.m.s.m.', mo: (t, out) => gong(55, t, 3, .2, out) }, // Mỹ Tho: Lý cây bông, chuông chùa
    9: { u: .105, bai: 's2s2l2D2 R1D1l2s4 l2s1l1m2s2 s1l1l1l1d2m2 s2s1m1r2d2 s2D1M1R1D1s2 m1s1D2R1M1R1D1 D8', ban: 'kim sao+12', go: 'm.mcm.c.', mo: stream }, // Cần Thơ: Lý dĩa bánh bò
    11: { u: .105, bai: 'd1m1s1t1D2t1s1 f1s1m1f1d2m2 D1t1s1f1m1f1s2 t1D1M1D1S2M1D1 t1s1f1m1d2s2 D8', ban: 'trung trung-12', go: 'T..t..t.' }, // Kon Tum: đàn t'rưng
    13: { u: .16, bai: 'd2s1m1s2D2 d2s1m1s2M2 d2s1D1M2D2 s8', ban: 'cong cong+12', go: 'G...T.T.' }, // Pleiku: dàn cồng chiêng
    14: { u: .165, tre: .75, bai: 's2D2M2 S4M2 F2M2R2 l4t2 D2M2R2 D6', ban: 'phong tranh', go: 's.s.s.', // Đà Lạt: điệu valse, tàu kéo còi rời ga
      mo(t, out) {
        horn(t, out, .55, [63, 67, 70], .1)
        for (let i = 0; i < 6; i++) noise(t + .1 + i * .11, .08, { f: 900, vol: .2, out })
        for (const [i, chord] of [[48, 64, 67], [48, 64, 67], [53, 62, 69], [55, 62, 71], [55, 65, 71], [48, 64, 72]].entries()) chord.forEach((n, k) => pluck(n, t + .75 + (i * 6 + k * 2) * .165, .7, { vol: .22, bright: .4, out }))
      } },
    16: { u: .13, bai: 'l2D1R1M3R1 D1l1s2l4 M2S1L1S2M2 R1D1R1M1l4 l1D1R1M1 L8', ban: 'da da-12', go: 'T.......t...t...', mo: sea }, // Tuy Hòa: đàn đá Tuy An bên biển
    18: { u: .1, bai: '-16 l4D2R2 M6S2 M2R2D2R2 l2D2R2M2 L10', ban: 'ken nhi', go: 'T..T..T.TtTtTTTTT...t.t.T...t.t.T.ttT.ttTtTtTtTtT.TTT...', mo: (t, out) => GO.G(t, out) }, // Quy Nhơn: trống trận Tây Sơn
    19: { u: .15, bai: 'm3f.5m.5s2l2 b1l1s1f1m4 f1s1f1m1r2m2 s1l1b1l1 s1f1m7', ban: 'ken+12 tranh', go: 'T.tct.tc', mo: sea }, // Nha Trang: kèn saranai và trống ghi-năng của người Chăm
    21: { u: .155, key: -2, bai: 'l2M3R1D2 R1D1l2s2l2 M2S1M1R2D1R1 l2s1l1D1R1 l7', ban: 'sao+12 khen', go: 'T...s.s.' }, // Hà Giang: khèn và sáo Mông
    23: { u: .102, bai: 'l3m.5s.5l4 s3m1r4 l2m2r2m2 l2l2s1m1s2 r2m2l2m2 s2s1m1r4 l3m.5s.5l4 s3s.5m.5s8', ban: 'kim sao+12', go: 'T.x.c.x.' }, // Sa Pa: Inh lả ơi, nhịp xòe
    24: { u: .122, key: 5, bai: 'D3s3s2 D2s2D1R1D2 s1D2l1l1s1l4 -2 l1s1f2f2d2 d2s1D1l2l1s1 l1s1l1D1f8', ban: 'sao tranh', go: 'c...t.c.', mo: stream }, // Ninh Bình: Cò lả
    26: { u: .122, key: -5, bai: "D1R1S3R1D3s1 D1R1S3R1D4 L2S1D'3L1S1F4 D1R1F1S2R1D3s1 D1R1F1S2R1D7", ban: 'tranh nhi sao', go: 'l...c.l.', mo: (t, out) => gong(50, t, 3.4, .24, out) }, // Huế: Lý hoài nam, chuông Thiên Mụ
    27: { u: .128, bai: 's3b1D4 b1s1f2s4 d2f1s1b2s1f1 s2f1r1d4 f1s1b1D1 s8', ban: 'nhi+12 kim', go: 'm.mmc.t.' }, // Hội An: lối hô bài chòi
    29: { u: .122, bai: 's2D2R1D1R2 D2D2D4 F2R1D1l2s2 D2D2D4 D1R1F2S2F2 D8', ban: 'ken tranh', go: 'm.m.m.m.T.T.T...m.m.m.m.T.T.T...t.t.t.t.T.......', // Đà Nẵng: hò khoan, rồng phun lửa
      mo: (t, out) => noise(t + 4.9, 1.4, { f: 420, f2: 1700, q: .5, vol: .5, at: .15, hold: .7, out }) },
    31: { u: .114, bai: 'D2R2R1D.5R.5M2 R2D1R1M2M1R1 D2R1D1D2R2 D1R1M2M1R1D2 R1D3D2R2 D1R1M1S1M1R1D1R1 D8', ban: 'sao kim', go: 't.c.tsc.' }, // Bắc Ninh: Trèo lên quán dốc
    32: { u: .11, tre: .95, bai: 'D2D1D1M2S2 L2S1M1S4 R2R1M1S2M2 R1D1R1M1l4 s2l1D1R2M2 D8', ban: 'ken tranh', go: 'T.t.T.tt', mo: (t, out) => { horn(t, out, .9, [41, 48], .2); horn(t + 5.2, out, 1.1, [41, 48], .12) } }, // Hải Phòng: còi tàu và trống hội chọi trâu
    34: { u: .15, bai: 'D2D2S4 M1F1S4 L2S1S5 M2M4 M1R1M1S1D3 M1R1D1l1s8', ban: 'bau tranh-12', go: '', mo: sea }, // Hạ Long: Bèo dạt mây trôi
    37: { u: .09, tre: .45, bai: 'M1R1D2s2l1D1R4 l1D1R2M2S2 M2S2l1D1R2 M1R1D1M1R6 r2l2R1D1l2 s2r2l2s2 r4 l2s2f2d2 s8', ban: 'lom nhi', go: 'h.hk.kh.Thhk.kts', // Sài Gòn: Lý ngựa ô, tiếng hủ tiếu gõ và còi xe
      mo: (t, out) => { horn(t, out, .1, [76, 80], .1); horn(t + .17, out, .18, [76, 80], .1) } },
    39: { u: .112, tre: .55, bai: 's2s2D2D2 R1D1s6 s2f2s1D1s2 D1D1D1s1s2f2 s4D1D1s2 s2f2s8', ban: 'nhi kim sao+12', go: 'p.bbp.b.', // Hà Nội: Trống cơm, chuông tàu điện leng keng
      mo: (t, out) => { for (const i of [0, 1, 2, 3]) bell(i % 2 ? 93 : 98, t + i * .13, .16, .6, out) } },
  },
  nhat: {
    1: { u: .21, key: -9, bai: 'M2M1M1F1M1R2D3t1D2S2M2M1S1F1M1R2D6', ban: 'sam sao', go: 'c..s', mo: sea }, // Naha: Tinsagu nu Hana
    3: { u: .13, bai: 'l2D2R2D1l1 s2l2l4 R2M2S2M1R1 D2R2R4 M2R1D1l2s2 l8', ban: 'sam sao+12', go: 'T..tT.n.', mo: (t, out) => noise(t, 4, { type: 'lowpass', f: 90, f2: 260, vol: .8, at: .6, hold: 1.6, out }) }, // Kagoshima: núi lửa rền
    6: { u: .125, bai: 'm2s2l2D2 l2s2m4 r2m2s2l2 s6-2 D2l2s2m2 r2s2D8', ban: 'hop ghi ghi+12', dem: ['d8l8s8s8d8s4d8', 2], mo: (t, out) => { for (const i of [0, 1, 2]) DAN.chuong([[60, i * .7, 1]], t, out) } }, // Nagasaki: thành phố cảng có nhà thờ
    8: { u: .1175, key: 2, bai: 'r3r1r3f1s3f1s4l3f1s4l3l1s3f1r2-2r3f1f3f1s4', ban: 'sam sao+12', go: 't...b...' }, // Kumamoto: Antagata Dokosa, nhịp đập bóng
    9: { u: .12, bai: 'l4t2R2 M6R1t1 l2t2s2m2 l6-2 M2R2t2l2 t2R2M8', ban: 'shaku sam-12', go: 'T...T.tt' }, // Fukuoka: trống hội Yamakasa
    11: { u: .11, bai: 'M2M1R1M2S2 M2R1D1l4 D2D1R1M2R2 D2l2l4 M2M1R1M2S2 L2S1M1R2D2 l8', ban: 'sao+12 sao', go: 'T.nnT.n.T.nnTTn.' }, // Aomori: sáo trống đêm Nebuta
    13: { u: .205, key: -7, bai: "M2M2L2T2D'2T2L4F2R2M3M1l8", ban: 'tranh shaku' }, // Sendai: Kojo no Tsuki của Taki Rentaro
    14: { u: .2, key: 7, bai: 'd2r1f1l2s1f1l2s1f1s2f1d1r2f1d1r2r2r2r2', ban: 'sam shaku', go: 'T.tt', mo: sea }, // Sapporo: Soran Bushi
    16: { u: .13, bai: 'l2l1D1R2R2 M2R1D1R4 M2S1M1R2D2 l2D1l1s4 D2R1D1l2s2 l8', ban: 'shaku sam', go: 'c.ccs.m.' }, // Shirakawa: phách tre của làng
    18: { u: .16, bai: 'M2F1M1D2t2 l2t1D1M4 F2M1D1t2l2 t2D1t1l2f2 m8', ban: 'tranh tranh-12 shaku', mo: (t, out) => { stream(t, out); GO.m(t + 1.28, out); GO.m(t + 3.84, out) } }, // Kanazawa: suối vườn và ống tre gõ đá
    19: { u: .12, bai: 's2l1D1R2R2 M2R1D1R4 M2S2L2S1M1 R2D1l1D4 l2D1R1M2R1D1 l2s2l8', ban: 'sam sao', go: 'T.tnT.tn' }, // Nagoya: hội thành
    21: { u: .21, key: 2, bai: 'r3m1l4 t2l2m4 l2t2m1r1m2 m6', ban: 'shaku+12 ken', go: 'T...t...', mo: (t, out) => drone(t, out, 6.2, [69, 71, 76, 78, 81], 'reed', .022) }, // Hiroshima: lối nhã nhạc ở đền Itsukushima
    23: { u: .165, bai: 'm3f1l4 t2D2t4 l2f2m4 D1t1l2f2m8', ban: 'shaku tranh' }, // Himeji
    24: { u: .125, bai: 's2D1R#2M1S4-2 L2S1M2D1R#1M1D1l3 s2l1D2M1R2R#1M3 R2D1l2s1D8', ban: 'bo ghi', dem: ['d12f12d12s6d8', 3], go: 'T..s.sr..s.s' }, // Kobe: jazz, nơi có ban nhạc jazz đầu tiên của Nhật
    26: { u: .15, bai: 'l4t1D1t2 l2s2l4 D2R2M3R1 D2l2t4 l2s1m1 l6', ban: 'shaku tranh', go: 'm...', mo: (t, out) => gong(38, t, 5, .34, out) }, // Nara: chuông và mõ chùa
    27: { u: .21, bai: 'l2l2t4l2l2t4m2f2t1l1f2m6', ban: 'tranh tranh-12 shaku' }, // Kyoto: Sakura Sakura
    29: { u: .11, bai: 'R2R1M1S2S2 L2S1M1S4 L2L1S1M2R2 M2R1D1R4 D2D1R1M2S2 M1R1D1l1s2l2 D8', ban: 'sam sao', go: 'T.ntT.nn' }, // Osaka: hội hè Dotonbori
    31: { u: .215, bai: 'f3f1f2m2-1f1l2f2m2-1d1m1f1l2f1l1m6', ban: 'shaku tranh', mo: stream }, // Nikko: khúc ru Edo
    32: { u: .29, bai: 'm4 l3t1 D2t2 l2m2 f2m4', ban: 'shaku', mo: (t, out) => { gong(33, t, 6, .34, out); gong(45, t + 2.32, 4, .16, out) } }, // Kamakura: chuông thiền
    34: { u: .13, bai: 'm2l2t2 D4t2 l2M2R2 D6 t2D2R2 M4D2 t2l2s#2 l8', ban: 'phong hop+12', dem: ['l6l6l6l6M6l6M6l8', 2], mo: (t, out) => horn(t, out, 1.1, [43, 50], .14) }, // Yokohama: bến cảng mở cửa ra biển
    37: { u: .105, bai: 's6s2D4D4R2D2t2l2s8R4R3M1F4R4D8', ban: 'sam sao', dem: ['d16f8d8s16d8', 4], go: 't...n...' }, // Asakusa: Hana của Taki Rentaro, bài hát về sông Sumida
    39: { u: .125, key: 2, bai: 'm4f2m2f2l2f2m2r2m2l2f2m6-2r2m2r2r2m6', ban: 'sam shaku', go: 'T.c.tcc.' }, // Tokyo: Oedo Nihonbashi
  },
  anh: {
    1: { u: .1325, key: 2, bai: 'm2l2l2t2l4l1t1D2t2l2l1s1m2M1R1D2l2l2l1s1m2r2m2D2t2l4', ban: 'phong sao+12', dem: ['-2l6l6d6s6l6s6l6l4', 2], mo: sea }, // Plymouth: Spanish Ladies
    3: { u: .195, key: 2, bai: 'f3m1r3m1f2s2l2R2D1l3s3l1f8', ban: 'bo hat', dem: ['f8f4r4d8f8', 2], go: 'T.r.T.rr' }, // Cardiff: Men of Harlech
    6: { u: .12, tre: .8, bai: 's2D2M2 S4M2 L2S2F2 M6 R2M2F2 L4S2 F2M2R2 D8', ban: 'nhi ghi', dem: ['d6d6f6d6s6f6s6d8', 2], mo: (t, out) => horn(t, out, 1.5, [38, 45], .2) }, // Southampton: còi tàu và ban nhạc trên boong
    8: { u: .165, key: -5, bai: 's2D3R1M1R1D1t1l4L4S2M2F1M1R1M1D6', ban: 'sao+12 nhi', dem: ['-2d8f8d4s4d6', 2], go: 'T.s.t.s.' }, // Portsmouth: điệu Portsmouth
    9: { u: .1, key: -5, bai: "D'1T1L2S2M2R2M2D2l3t1D4D1R1M1F1S4S2D'1T1L2S2M2R2M2D2l3D1t2R2s2l1t1D4D2", ban: 'sao phong', dem: ['-2d8l8d8d8d8l8s8d6', 2], go: 'T...r.r.' }, // Brighton: Brighton Camp
    11: { u: .13, tre: .55, bai: 'r2r1f2s1 l3l2s1 f2m1r2m1 f3d3 r2r1f2s1 l2D1l3 s2f1m2d1 r6', ban: 'ghi sao+12', dem: ['r6r6r6d6r6r6d6r6', 3], go: 't..s..', // Nottingham: tù và đi săn, mũi tên Robin Hood
      mo(t, out) { horn(t, out, .16, [62], .16); horn(t + .2, out, .4, [69], .16); noise(t + 5.3, .55, { f: 900, f2: 5200, q: 2, vol: .4, at: .3, out }); GO.c(t + 5.88, out) } },
    13: { u: .12, bai: 's2D1D1D2s2 M2D2s4 D2M1M1M2D2 S6-2 M2M2D2D2 s2s2D8', ban: 'bo bo-12', dem: ['d8d8d8d8d8s4d8', 2], go: 'T.r.T.rr', mo: (t, out) => { crowd(t, out); crowd(t + 3.4, out) } }, // Leicester: khán đài ngày nâng cúp
    14: { u: .13, bai: 'l1l1D2l1l1R2 l1l1R#2R2D2 l1l1D2l1l1R2 M2R2D2s2 l8', ban: 'ro-12 ro-24', go: 'T.r.TTra' }, // Birmingham: quê của heavy metal, tiếng búa trong xưởng
    16: { u: .0325, key: 7, bai: 's24d18d6r9r3r9r3m6d18f4f4f4f9f3m9m3s9s3s9f3m9r3d12d12', ban: 'phong sao', dem: ['d48s24d24f24d24s24d24', 12], go: 'T.r.', buoc: 6 }, // Newcastle: Blaydon Races
    18: { u: .15, key: 2, bai: 'D1t1l1s1f1m1r1d1 D1t1l1s1f1m1r1d1 D1l1f1r1t1s1m1d1 D1f1t1m1l1r1s1d1 D1t1l1s1f1m1r1d1 D4', ban: 'chuong', mo: (t, out) => drone(t, out, 6.4, [38, 50, 57, 66], 'reed', .05) }, // York: đổ chuông tám quả đổi thứ tự kiểu Anh, có thế Queens và Tittums
    19: { u: .105, key: 2, bai: 'd4d3r1m2d2m2s2D4D3t1D2s2m2d2f4l3f1m2s2m2d2r4d3d1d4', ban: 'tui', go: 'T.rrr.rr', mo: (t, out) => drone(t, out, 6.6, [38, 50, 57], 'reed', .05) }, // Edinburgh: Scotland the Brave
    21: { u: .21, key: 2, bai: 'd1r1m3s1f1m1d1r1D3l1s2d1r1m2s1m1r2r2d4', ban: 'nhi phong', dem: ['-2d4f2d2f4d4d4s4d4', 2], go: 's.T.', mo: sea }, // Liverpool: The Leaving of Liverpool
    23: { u: .13, bai: 'm2f2m2 S4D2 l2t2l2 s6 f2s2f2 D4l2 s2f2r2 d6', ban: 'phong phong+12', dem: ['d6d6f6d6f6f6s6d6', 2], go: 'T.s.s.', mo: sea }, // Blackpool: đàn ống phòng khiêu vũ bên bờ biển
    24: { u: .0617, key: 2, bai: 'D3t3D3s3m3s3D3M3R3D3t3l3s6M3F3S3M3D3M3F2S2F2R3t3D6M6D6', ban: 'nhi sao', dem: ['d24s24d12s12d18', 6], go: 'T.r.T.rr', buoc: 3 }, // Manchester: Manchester Hornpipe
    26: { u: .135, key: 5, bai: 'R4D#2t1D#1R4l2s1f1m1f1s2f2r2l1b1D2f1s1l2m1f1s2f2r2r2d#2r4', ban: 'tranh nhi-12', mo: stream }, // Bath: Mr Beveridge's Maggot
    27: { u: .2, bai: 'D2D1t1l2l2s2s1f1m2m1f1s2d2r2f2m3r1d2', ban: 'sao+12 ghi', dem: ['d4f4d8d4s4d2s2d2', 2], go: 's.t.' }, // Oxford: Country Gardens, chuông đeo chân của điệu Morris
    29: { u: .205, bai: 'd2m2f3f1f1m1f1s1s2f2f2l2D3l1l1s1f1m1f4', ban: 'hat hat+12', mo: (t, out) => { drone(t, out, 3.1, [41, 53, 60, 65], 'reed', .04); drone(t + 2.9, out, 3.5, [41, 53, 57, 65], 'reed', .04) } }, // Cambridge: Once in Royal David's City, bài mở đầu lễ Giáng sinh ở nhà nguyện King
    31: { u: .195, key: -2, bai: 's2D2s2D2R2M4R2M1F1S2D2M1R1D1t1D6', ban: 'sao+12 bo', dem: ['-2d8d4s4d4s4d6', 2], go: 'T.rrT.rr' }, // Windsor: The British Grenadiers
    32: { u: .0633, bai: 's2l2t2D6d6d6s3f3m3s3D3t3D3R3M3D3l3D3t3R3D3M3R3F3M6D6D6', ban: 'nhi phong', dem: ['-6d24d24f12s12d18', 6], go: 't.s.t.ss', buoc: 3, mo: (t, out) => { sea(t, out); bell(88, t, .16, 1, out); bell(88, t + .22, .16, 1.4, out) } }, // Greenwich: The Sailor's Hornpipe
    34: { u: .12, bai: 's2D2M2S2 F1M1R2M4 s2D2M2L2 S1F1M2R4 F2M2R2D2 t2R2D8', ban: 'ghi sao+12', dem: ['d8s4d4d4f4d4s4f4s4s4d8', 2], go: 'q...q...', mo: (t, out) => crowd(t + 5, out) }, // Wimbledon: bóng qua lại rồi khán đài vỗ tay
    37: { u: .31, key: -1, bai: 'f1l1s1d2f1s1l1f2l1f1s1d2d1s1l1f2', ban: 'chuong', mo: (t, out) => DAN.chuong([[40, 0, 1]], t + 5.6, out) }, // Westminster: chuông Big Ben điểm giờ
    39: { u: .1, key: 0, bai: 's3l1s2f2m2f2s4r2m2f4m2f2s4s3l1s2f2m2f2s4r4s4m2d6', ban: 'bo hop+12', dem: ['d16s8d8d16s8d8', 4], go: 'T...r.r.' }, // London: London Bridge
  },
  gioi: {
    1: { u: .13, key: -5, bai: 'S2M1D1S2L2 S2M1R1D4 S2M1D1S2L2 M2R1D1R4 D1R1M2R1D1l2 D8', ban: 'trung hop+12', dem: ['d8d8d8s8d4f4d8', 2], go: 'T.ttcTt.' }, // Nairobi: kalimba và trống
    3: { u: .26, key: -5, bai: 'D1t1D1R1M2M2R2F2M4R4D4', ban: 'hat hat-12', dem: ['d4d4f4d4s4d4', 2], go: 't...' }, // Cape Town: Nkosi Sikelel' iAfrika của Enoch Sontonga
    6: { u: .12, key: 3, bai: 'l1s1m1s1l2D2 R2D1l1s4 m1s1l1D1l1s1m1r1 m4r2m2 s1l1D1R1D1l1s1m1 r1m1s2l8', ban: 'trung ken', go: 'n.t.T.t.', mo: (t, out) => GO.G(t, out) }, // Siem Reap: lối dàn nhạc pinpeat
    8: { u: .12, key: -5, bai: 'S1M1R1D1R2M2 S1L1S1M1R4 M1R1D1l1D2R2 M1S1M1R1D4 l1D1R1M1S2L2 S1M1R1M1D8', ban: 'trung trung+12 sao', go: 'n...c.t.' }, // Bangkok: đàn thuyền ranat và chũm chọe ching
    9: { u: .12, bai: 'm1s1D2D1R1M2 R1D1l2s4 m1s1D2M1R1D2 R8 M1R1D2l1D1R2 s2l1t1D8', ban: 'phong trung+12', dem: ['d8f4s4d8s8d4f4s4d8', 2], go: 'T.tcT.t.', mo: stream }, // Singapore: điệu joget
    11: { u: .125, bai: 'm2f1s#1l2s#1f1 m2f2s#4 l1s#1l1t1D2t1l1 s#2f2m4 M2R1D1t2l1s#1 f2m8', ban: 'ghi nhi', go: 'Tc.cT.c.' }, // Cairo: điệu thức hijaz, trống darbuka
    13: { u: .1325, key: -2, bai: 'M1F1M1R1D1t1D1R1M1F1M1R1D1t1l2M1F1M1R1D1t1D1R1M3M1M2M2t1R1D1t1t1l1l1s#1l8', ban: 'nhi ghi', go: 'T.tcT.c.' }, // Istanbul: Katibim
    14: { u: .21, key: -2, bai: 'f4s2l2 t4l2s2 f2l2s2m2 f6', ban: 'hat hat+7', // Reykjavik: hai bè song song quãng năm kiểu tvisongur, gió và cực quang
      mo(t, out) { noise(t, 6, { f: 420, f2: 900, q: 1.4, vol: .2, at: 1.6, hold: 3.2, out }); for (const [i, n] of [87, 94, 90, 97, 92, 99].entries()) bell(n, t + .5 + i * .85, .05, 1.6, out) } },
    16: { u: .14, bai: 'S1F#1S1M1R#1M1D1t1D1s3m1f1s1l1t1D1R1M1F1R3F1M1F1R1D#1R1t1b1t1s3S1F#1S1L1S1F1M1R1D4', ban: 'bo ghi', dem: ['d6d6d6s6s6s6s6d6', 3], go: 's..s.s' }, // Cancún: Jarabe tapatío
    18: { u: .105, key: 2, bai: 'D2l2s2f10f2r2f2m10D2D2D2D3s3l2D3l3s2f10', ban: 'bo trung', dem: ['f16d16d16f16', 4], go: 'h..h..h...h.h...' }, // Havana: Ay Mamá Inés, phách clave
    19: { u: .1025, bai: 'm1r#1m1f1m2l2m1r#1m1f1m2s#2m1r#1m1f1m1R1t1s#1m1r1d#1d5l1s#1s1f1l2R2D1l1f1m1l2D2D1t1b1t1m1s#1t1M1R1D1t1l5', ban: 'sao+12 ghi', dem: ['l8M8M8l8r8l8M8l8', 4], go: 'T.scT.sc' }, // Rio: Tico-Tico no Fubá
    21: { u: .14, key: 2, bai: 's1R2R3t1D1R1D3t2D1R1D1t1l1s2l1f2s1t1R1D1t1D1t1s2l1f2s1t1l1D1R1t1s1s2s1m1r1', ban: 'ghi ken' }, // Athens: bài ca trên bia mộ Seikilos, đàn lia và sáo aulos
    23: { u: .115, bai: 'm2l2t2D2R2M6L2S#2M2F2S2M6F2S2F2L2L2S#3F1M4M8', ban: 'nhi-12 ghi', // Barcelona: El cant dels ocells, tiếng chim
      mo(t, out) { for (const s of [.1, .32, 2.1, 2.3, 2.5, 4.6, 4.8]) tone(2500 + (s * 97 % 5) * 160, t + s, .14, { f2: 3600, bend: .07, vol: .05, out }) } },
    24: { u: .125, bai: 'D2D2t2 D4s2 l2D2l2 s6 l2t2D2 R4s2 M2R2t2 D8', ban: 'phong hop+12', dem: ['d6d6f6d6f6s6s6d8', 2], go: 'l.c.c.' }, // Amsterdam: đàn quay ngoài phố, tiếng guốc gỗ
    26: { u: .14, key: -5, bai: 'D1R1D1M1R1M1S2S1S1L1S1F2F1R1M1F1M1R1M1D2M1D1R1D1M1R1M1S3S2L1T1L1S1F1M1R1D3D3', ban: 'sao ghi', go: 'T.st.s' }, // Rome: Saltarello
    27: { u: .035, key: 7, bai: 's4l8s4f8m4s8f4r12m8f4l8s4m20s3t1l8s3s1f8m4s8f4r12m8f4l8s4d20', ban: 'man phong', dem: ['-4d24s24s24d24d24s24s24d20', 4] }, // Venice: The Carnival of Venice
    29: { u: .0675, key: -7, bai: "S4S3S1S4M4D'4D'3T1L4S4M4M3M1R4R4D2R2M2D2l2t2D4s4D3M1S4F2M2R4R2R2D4", ban: 'phong ghi', dem: ['d16f8d8d8s8d8f8d8f4d4s8d4', 4], go: 's...t...', mo: (t, out) => { for (const s of [0, 1.6, 3.2, 4.8]) tone(hz(36), t + s, 1.5, { type: 'brass', vol: .12, at: .1, hold: 1, vib: 9, out }) } }, // Sydney: Waltzing Matilda, kèn didgeridoo
    34: { u: .13, key: -5, bai: 'M4S2R4M2D2M10D4D2R2D2l2D8', ban: 'bo ghi', dem: ['d6s6d6d6f6f6d8', 2], go: 'T.s.s.', mo: (t, out) => { horn(t, out, .12, [65, 69], .09); horn(t + .2, out, .3, [65, 69], .09) } }, // New York: The Sidewalks of New York, còi taxi
    37: { u: .18, bai: 'd4r1f1m1r1s2s2s1l1m1f1r2r2r1f1m1r1d1D1t1l1s1f1m1r1d4', ban: 'phong+12 bo', dem: ['d4s4d4d4s4s4d4s4d4', 2], go: 'T.r.' }, // Paris: Can-can của Offenbach
  },
  cotich: { // soạn mới, mỗi khúc kể một truyện
    1: { u: .115, bai: 's2m1s1l2s2 D2l1s1m4 s1l1D2l2s1m1 r2m1r1d4 r1m1s2l1s1m2 s8', ban: 'kim sao+12', go: 'm.c.m.cc' }, // Quạt mo của Bờm: đủng đỉnh như câu đối đáp với phú ông
    3: { u: .13, key: 2, bai: 'M2R1D1l4 s1l1D2R4 M1S1M1R1D2l2 s1l1D1R1l4 D1R1D1l1s6', ban: 'bau tranh', go: '', mo: stream }, // Nàng tiên Ốc: nước vại xao, tiên bước ra
    6: { u: .135, key: -2, bai: 'D2l1s1D4 R1M1R1D1l4 s2D1l1s2m2 s1l1s1m1r4 m1s1l1D1 s6', ban: 'nhi tranh', go: 'm...m...' }, // Quả thị cô Tấm: lối ru
    8: { u: .1, bai: 'd1m1s1D1 -2D1D1 S1M1D1s1 -2s1s1 d1m1s1D1M1S1M1D1 l1D1M1L1 -2L1L1 S1M1R1D1l1s1m1s1 D2-2D2-2 M1R1D1R1D8', ban: 'trung trung+12', go: 'k.kkh.hh' }, // Cây tre trăm đốt: khắc nhập, khắc xuất
    9: { u: .12, key: 3, bai: 's2D1R1D2l2 s1l1D1R1D4 M2R1D1R2l2 s1l1s1m1s4 D2R1M1R2D1l1 s2l1D1D6', ban: 'sao kim nhi', go: 'l.t.l.tt' }, // Trầu têm cánh phượng: lối hát đám cưới
    11: { u: .11, bai: 'l1-1l1-1D2l2 s1-1s1-1l4 l1D1R1D1l2s2 m1-1m1-1l4 R2D1l1D2l2 s1l1s1m1r2m2 l8', ban: 'ken kim-12', go: 'T.ctT.cT' , mo: (t, out) => noise(t, 1.1, { f: 160, f2: 420, q: 1.6, vol: .7, at: .3, hold: .5, out }) }, // Cọp vằn mắc mưu: tiếng gầm rồi trống đuổi
    13: { u: .1, key: 4, bai: 'S2S1L1S1M1R2 M1R1D1l1s4 l1D1R1M1S1M1R1D1 R2S2R4 S2S1L1S1M1R2 M1R1D1l1D1R1M1R1 D8', ban: 'ken sao+12', go: 'T.sTn.st' }, // Đám cưới chuột: kèn trống rước dâu
    14: { u: .15, bai: 'M4S2L2 S2M1R1D4 R2M2l2D2 s6-2 l2D2R1M1S2 M8', ban: 'sao tranh', go: '', mo: (t, out) => { for (const [i, n] of [84, 88, 91, 93, 96].entries()) bell(n, t + .3 + i * 1.1, .07, 1.5, out) } }, // Cửa động Từ Thức: sáo tiên trong hang
    16: { u: .12, bai: 'd2s1l1D2l1s1 m1s1l1s1m4 D2R1M1R2D1l1 s1l1D1R1D4 M1R1D1l1s2l2 D8', ban: 'da sao+12', go: 't...T.t.', mo: sea }, // Dưa hấu An Tiêm: đảo hoang giữa sóng
    18: { u: .13, bai: 'D3l1D2s2 D3R1M4 R2D1R1l2D2 s6-2 M2R1D1R2l2 D8', ban: 'cong tranh', go: 'T...t.t.', mo: (t, out) => GO.G(t, out) }, // Bánh chưng Lang Liêu: lễ dâng vua Hùng
    19: { u: .125, key: -2, bai: 's1l1D1R1M2R1D1 l2D2s4 M1S1M1R1D2R2 l1D1l1s1m4 s1l1D1R1M1R1D1l1 s8', ban: 'tranh sao+12 nhi', go: 'l...m.l.', mo: stream }, // Lâu đài Chử Đồng Tử: một đêm hiện lên bên đầm
    21: { u: .11, bai: 'l1l1D1l1M2D2 R1R1D1l1s2l2 M1M1R1D1M2S2 L1S1M1R1M4 R1D1l1D1R1M1R1D1 l1s1m1s1l2s2 l8', ban: 'kim kim+12', go: 'T.t.c.t.' }, // Niêu cơm Thạch Sanh: tiếng đàn tích tịch tình tang
    23: { u: .115, bai: 'd2d2s1-1s2 l1s1m1s1D4 d2d2s1-1s2 M1R1D1l1s4 D1D1R1D1l2s2 D6', ban: 'ken ken-12', go: 'TTt.T.ttTTt.TtTt', // Trống trời của Cóc: trống giục rồi mưa đổ
      mo(t, out) { noise(t + .2, 1.4, { f: 190, f2: 70, vol: .7, q: .5, hold: .4, out }); noise(t + 3, 3.4, { type: 'highpass', f: 3200, vol: .1, at: 1, hold: 2, out }) } },
    24: { u: .105, key: 2, bai: "s1l1D1R1M4 l1D1R1M1S4 D1R1M1S1L2S2 M1S1L1T1D'4 -2S1L1S1M1R1D1 l1D1R1M1S2L2 D'8", ban: 'sao tranh ken', go: 'T.ttT.xt', mo: (t, out) => noise(t, 6, { f: 700, f2: 1300, q: .4, vol: .16, at: .6, hold: 4, out }) }, // Cá chép hóa rồng: câu nhạc leo dần lên đỉnh thác
    26: { u: .15, key: -3, bai: 'd4s2l2 D6l2 s2l1D1R2M2 R6-2 D2l1s1l2D2 s8', ban: 'hat bau', go: 'T.......', mo: (t, out) => gong(41, t, 5, .28, out) }, // Bọc trăm trứng: chuyện mở nước
    27: { u: .16, key: 3, bai: 'M3R1D2l2 D3R1s4 l2D2M2R2 l6-2 S3M1R2D1l1 D6', ban: 'nhi tranh+12', go: '', mo: (t, out) => { for (let i = 0; i < 7; i++) bell([88, 91, 95, 93, 98, 96, 100][i], t + .2 + i * .82, .055, 1.3, out) } }, // Cầu Ô Thước: hai đầu sông sao
    29: { u: .135, bai: 'l2D1M1R2D2 l1D1R1M1S4 L2S1M1R2M2 D1l1D1R1M4 S1M1R1D1l2D2 l8', ban: 'tranh hop+12 bau', go: 'n...t...', mo: (t, out) => { stream(t, out); stream(t + 2.6, out) } }, // Điện Long Vương: bọt nước và đàn dưới biển
    31: { u: .095, bai: 's2s1s1D2s2 l1s1m1s1D4 M2M1M1R2D2 R1M1S1M1R4 S2S1M1L2S2 M1R1D1R1M2S2 -2s1l1D1R1M1S1 D8', ban: 'ken sao+12', go: 'T.ttT.tta.ttT.tt', mo: (t, out) => { for (let i = 0; i < 4; i++) GO.a(t + i * .19, out) }, tre: .8 }, // Ngựa sắt Thánh Gióng: búa rèn rồi phi nước đại
    32: { u: .12, bai: 'l2l1s1l4 D2R1D1l4 M2R1D1l2s2 l2m2l4 D1D1R1M1R2D2 l8', ban: 'ken+12 kim', go: 'T..tT.tt', mo: (t, out) => { horn(t, out, .8, [45, 52], .16); for (const s of [3.1, 3.25, 3.4, 5]) noise(t + s, .4, { f: 900, f2: 5200, q: 2, vol: .3, at: .18, out }) } }, // Nỏ thần Cổ Loa: tù và, tên bay
    34: { u: .165, key: -2, bai: 's2D3R1D2 l1s1m2s4 D2M3R1D2 R6-2 l1D1R2D1l1 s6', ban: 'bau sao+12', go: 'm.......', mo: (t, out) => { stream(t, out); gong(48, t, 5, .18, out) } }, // Rùa Vàng đòi gươm: mặt hồ sớm sương
    37: { u: .14, key: 5, bai: 's2m1s1D2l2 s1l1s1m1r4 m2s1l1D2R2 D6-2 l1D1l1s1m2r2 d8', ban: 'sao hop+12', go: 't.t.n.t.' }, // Cây đa chú Cuội: khúc trông trăng
    39: { u: .14, bai: 'D4M2S2 L2S1M1R4 M2S1L1S2M2 R1M1R1D1l4 s2D2M2R2 D8', ban: 'nhi ken tranh', go: 'T.n.x.n.', mo: (t, out) => { gong(43, t, 4, .3, out); for (const [i, n] of [79, 84, 88, 91].entries()) DAN.chuong([[n, .1 + i * .16, 1]], t, out) } }, // Điện Ngọc Hoàng: nhạc triều trên mây
  },
}
// Cùng một nơi thì cùng một khúc
Object.assign(KHUC.gioi, { 31: KHUC.anh[37], 32: KHUC.nhat[39], 39: KHUC.viet[39] })
export function khuc(map, i) { // trả về số giây của khúc nhạc, 0 là đang tắt tiếng
  const song = KHUC[map][i]
  if (!song || muted || !level.effects || document.hidden || AC?.state !== 'running') return 0
  const { u, key = 0, bai, ban, go, buoc = 1, dem, mo, tre = 0 } = song, notes = read(bai, u, key), [n, s, d] = notes.at(-1), t = AC.currentTime + .05
  if (!hall) { // vang nhẹ như giữa sân đình
    const size = Math.floor(AC.sampleRate * 1.4), wet = AC.createBuffer(2, size, AC.sampleRate)
    for (const c of [0, 1]) { const data = wet.getChannelData(c); for (let k = 0; k < size; k++) data[k] = (Math.random() * 2 - 1) * (1 - k / size) ** 3 }
    hall = AC.createConvolver(); hall.buffer = wet; hall.connect(gain(effects, .22))
  }
  if (stand) fade(stand, 0) // khúc trước còn vang thì nhường chỗ
  const out = stand = gain(effects, .8)
  out.connect(hall)
  hush = t + tre + s + d; dip(hush - t, .03)
  mo?.(t, out)
  for (const [, name, shift] of ban.matchAll(/([a-z]+)([+-]\d+)?/g)) DAN[name](notes.map(([m, ...when]) => [m + +(shift ?? 0), ...when]), t + tre, out)
  for (let k = 0; go && k * buoc * u < s; k++) GO[go[k % go.length]]?.(t + tre + k * buoc * u, out)
  if (dem) chords(dem, u, key, t + tre, out)
  // Nốt cuối: trống cái, chũm chọe và một vuốt đàn tranh đi đúng những nốt có trong bài
  const scale = new Set(notes.map(([m]) => m % 12)), last = t + tre + s
  for (const m of [1, 3, 6, 8].map(m => (m + key + 12) % 12)) if (scale.has((m + 11) % 12)) scale.delete(m) // nốt thăng lướt qua thì bỏ khỏi câu vuốt
  GO.T(last, out); GO.x(last, out)
  Array.from({ length: 20 }, (_, k) => n + k).filter(m => scale.has(m % 12)).forEach((m, k) => pluck(m, last + .06 + k * .05, 1.5, { vol: .17, bright: .85, out }))
  return hush - t
}
