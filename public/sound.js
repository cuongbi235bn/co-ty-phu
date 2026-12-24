// Âm thanh tổng hợp tại chỗ. Mỗi nhánh có âm lượng riêng trước bộ nén chung.
let AC, master, music, duck, effects, noiseBuf, timer, nextBeat, step = 0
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
    case 'dizzy': run([88,83,86,81,84,79], t, .085, .119, .19); break
  }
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

