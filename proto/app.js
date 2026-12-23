// Mugbeat 音だけ版
// 録る・重ねる・いじる を、色の四角だけの画面で動かす。
(() => {
'use strict';

// ===================== 設定 =====================
const STEPS = 32;                 // 2小節 × 16分音符
const MAX_PARTS = 8;
const MAX_REC_SEC = 4;
const LOOKAHEAD = 0.12;           // 先回りして鳴らす秒数

// 楽器：色と、たかさ・こもりの初期値が変わる（target は録った音をそろえる高さ。null は元の高さのまま）
const INSTRUMENTS = {
  kick:   { name: 'キック',     color: '#ff9f43', target: 55,  komori: 0.55 },
  snare:  { name: 'スネア',     color: '#ffd84d', target: null, komori: 0 },
  hat:    { name: 'ハイハット', color: '#4cc9f0', target: null, komori: 0 },
  bass:   { name: 'ベース',     color: '#a970ff', target: 110, komori: 0.35 },
  melody: { name: 'メロディ',   color: '#ff7eb6', target: 523, komori: 0 },
};
const INST_ORDER = ['kick', 'snare', 'hat', 'bass', 'melody'];

// 鍵盤：ペンタトニック（ドレミソラ）8音。録った音そのままの高さを「ド」とする
const KEYS = [0, 2, 4, 7, 9, 12, 14, 16];
const KEY_NAMES = ['ド', 'レ', 'ミ', 'ソ', 'ラ', 'ド', 'レ', 'ミ'];
const KEYBOARD_INSTS = ['melody', 'bass'];

const SLIDERS = [
  { key: 'semi',  label: 'たかさ', min: -24, max: 12, step: 1, fmt: v => (v > 0 ? '+' : '') + v },
  { key: 'komori', label: 'こもり', min: 0, max: 1, step: 0.01, fmt: v => Math.round(v * 100) },
  { key: 'hibiki', label: 'ひびき', min: 0, max: 1, step: 0.01, fmt: v => Math.round(v * 100) },
  { key: 'nagasa', label: 'ながさ', min: 0.1, max: 1, step: 0.01, fmt: v => Math.round(v * 100) + '%' },
];

// メロディとベースは押している間鳴るので、「ながさ」は離したあと消えるまでの秒数（余韻）になる
const YOIN = { key: 'yoin', label: 'ながさ', min: 0.05, max: 2, step: 0.05, fmt: v => v.toFixed(2) + '秒' };
const isSustain = p => KEYBOARD_INSTS.includes(p.inst);
const sliderSpec = (s, p) => (s.key === 'nagasa' && p && isSustain(p)) ? YOIN : s;

// ===================== 状態 =====================
const state = {
  genre: null,          // 曲調
  tempo: 90,
  swing: 0.2,
  quant: 1,
  metro: true,
  playing: false,
  tapMode: false,
  keyboard: false,      // パッドを鍵盤にしているか
  fx: false,            // パッドを技にしているか
  selected: null,       // part id
};
let parts = [];          // 表示順のパート
const partById = new Map();
const cards = new Map(); // id -> { id, name, inst, freq, buffer, created }
let cardCounter = 0, partCounter = 0;
const undoStack = [];

// ===================== 便利 =====================
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let toastTimer = null;
function toast(msg, ms = 1800) {
  const t = $('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

// ===================== 音の土台 =====================
let ctx, mixBus, globalFilter, master, limiter, ceiling, reverb, reverbIn, globalSend, metroBus, loopDuck;

function setupAudio() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });

  // 録音中はループ全体を0にする
  loopDuck = ctx.createGain();
  // 全パートの合流 → 全体のこもり（なぞるパッド）→ 全体音量 → リミッター
  mixBus = ctx.createGain();
  globalFilter = ctx.createBiquadFilter();
  globalFilter.type = 'lowpass'; globalFilter.frequency.value = 20000; globalFilter.Q.value = 0.9;
  master = ctx.createGain(); master.gain.value = 0.7;
  limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20;
  limiter.attack.value = 0.002; limiter.release.value = 0.12;

  // ひびき：リバーブは1台だけ共有（処理を軽くするため）
  reverbIn = ctx.createGain();
  reverb = ctx.createConvolver();
  reverb.buffer = makeImpulse(2.2);
  const reverbOut = ctx.createGain(); reverbOut.gain.value = 0.9;
  globalSend = ctx.createGain(); globalSend.gain.value = 0;    // なぞるパッドの縦
  metroBus = ctx.createGain(); metroBus.gain.value = 0.5;

  mixBus.connect(globalFilter);
  mixBus.connect(globalSend).connect(reverbIn);
  reverbIn.connect(reverb).connect(reverbOut).connect(globalFilter);
  setupFx();
  metroBus.connect(loopDuck);
  // 最後の砦：リミッターが間に合わない一瞬の大きな音も、ここで必ず上限におさえる
  ceiling = ctx.createWaveShaper();
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) {
    const x = i / 1024 - 1, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.15 * Math.tanh((a - 0.8) / 0.15));
  }
  ceiling.curve = curve;
  loopDuck.connect(master).connect(limiter).connect(ceiling).connect(ctx.destination);
}

function makeImpulse(sec) {
  const len = Math.floor(ctx.sampleRate * sec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  return buf;
}

function setSessionType(type) {
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {}
}
async function resumeAudio() {
  if (ctx && ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeAudio(); });
window.addEventListener('pageshow', resumeAudio);
document.addEventListener('touchend', resumeAudio, { passive: true });

// 止まってしまったら（着信・ほかのアプリ・iPhoneの都合）、次のタップで戻す
function watchAudioState() {
  ctx.addEventListener('statechange', () => {
    if (ctx.state !== 'running' && state.playing) toast('音が止まりました。画面をタップすると戻ります', 2500);
  });
}
// うまく動かないときに原因がわかるよう、エラーを画面に出す
let lastErr = '';
function reportError(e) {
  const msg = (e && (e.message || e.reason && e.reason.message || e.reason)) || String(e);
  if (msg === lastErr) return;
  lastErr = msg;
  try { toast('エラー：' + msg, 5000); } catch (_) {}
  console.error(e);
}
window.addEventListener('error', e => reportError(e.error || e.message));
window.addEventListener('unhandledrejection', e => reportError(e.reason));

// 鳴らしてから聞こえるまでの遅れ（叩いた位置の補正に使う）
const outLatency = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);

// ===================== パート =====================
function komoriToFreq(k) { return 18000 * Math.pow(150 / 18000, k); }  // 0→18kHz, 1→150Hz

function createPart(cardId, opts = {}) {
  const card = cards.get(cardId);
  const inst = opts.inst || card.inst;
  const p = {
    id: opts.id || ('p' + (++partCounter)),
    cardId, inst,
    role: opts.role || null,      // 曲調のどの役か（録って足したパートは null）
    semi: opts.semi != null ? opts.semi : initialSemi(inst, card),
    komori: opts.komori != null ? opts.komori : INSTRUMENTS[inst].komori,
    hibiki: opts.hibiki != null ? opts.hibiki : 0.15,
    nagasa: opts.nagasa != null ? opts.nagasa : 1,
    yoin: opts.yoin != null ? opts.yoin : 0.3,
    events: opts.events ? opts.events.map(e => ({ ...e })) : [],
  };
  // 音の通り道：フィルター → ブレイク用の消音 → 乾いた音／ひびき
  p.filter = ctx.createBiquadFilter(); p.filter.type = 'lowpass'; p.filter.Q.value = 0.8;
  p.filter.frequency.value = komoriToFreq(p.komori);
  p.mute = ctx.createGain();                       // ブレイク用
  p.onoff = ctx.createGain();                      // パートを消す／出す
  p.on = opts.on != null ? opts.on : true;
  p.onoff.gain.value = p.on ? 1 : 0;
  p.send = ctx.createGain(); p.send.gain.value = p.hibiki;
  p.filter.connect(p.mute).connect(p.onoff);
  p.onoff.connect(mixBus);
  p.onoff.connect(p.send).connect(reverbIn);
  partById.set(p.id, p);
  return p;
}

function initialSemi(inst, card) {
  if (tuneOf(card, inst) != null) return 0;                       // 高さをそろえた音は、0 が「ド」
  const t = INSTRUMENTS[inst].target, freq = card.freq;
  if (!t || !freq) return 0;
  const lowMax = (inst === 'kick' || inst === 'bass') ? 0 : 12;   // キック・ベースは上げない
  return clamp(Math.round(12 * Math.log2(t / freq)), -24, lowMax);
}
// 高さをそろえる：録った音を「ド」に合わせるための半音の数（細かいずれも含む）。はっきりしない音は null
function tuneOf(card, inst) {
  if (!card || !card.pitch || !KEYBOARD_INSTS.includes(inst)) return null;
  const goal = inst === 'bass' ? 130.813 : 523.251, low = inst === 'bass' ? -42 : -30;
  const x = 12 * Math.log2(261.626 / card.pitch);
  let t = x - 12 * Math.round(x / 12);                            // いちばん近い「ド」
  t += 12 * Math.round((12 * Math.log2(goal / card.pitch) - t) / 12);   // 楽器らしい高さの「ド」へ
  while (t < low) t += 12;                                        // 変えすぎると音がぼやけるので、ほどほどに
  while (t > 12) t -= 12;
  return t;
}
const rateOf = (p, note) => Math.pow(2, (p.semi + note + (tuneOf(cards.get(p.cardId), p.inst) || 0)) / 12);

function applyParams(p, smooth = true) {
  const now = ctx.currentTime;
  const set = (param, v) => smooth ? param.setTargetAtTime(v, now, 0.03) : param.setValueAtTime(v, now);
  set(p.filter.frequency, komoriToFreq(p.komori));
  set(p.send.gain, p.hibiki);
  set(p.onoff.gain, p.on ? 1 : 0);
  // 鳴っている途中の音にも、たかさを反映
  for (const v of voices) if (v.part === p) v.src.playbackRate.setTargetAtTime(rateOf(p, v.note), now, 0.015);
}

// ===================== 鳴らす =====================
const voices = new Set();   // 鳴っている音 { src, part, base }
let lastPlayed = null, lastNote = 0;      // 最後に指で鳴らした音（れんだ用）

// 押している間鳴らすための音を作る。
// 頭はそのまま、後ろの余韻は音量をならし、つなぎ目を重ねて、くり返せる形にする
function sustainOf(card) {
  if (card.sus) return card.sus;
  const d = card.buffer.getChannelData(0), sr = card.buffer.sampleRate, N = d.length;
  // 音量の移り変わり（前後10ミリ秒の平均）
  const w = Math.max(1, Math.floor(sr * 0.01));
  const sum = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) sum[i + 1] = sum[i] + d[i] * d[i];
  const level = i => {
    const a = Math.max(0, i - w), b = Math.min(N, i + w);
    return Math.sqrt((sum[b] - sum[a]) / (b - a));
  };
  let top = 0, topAt = 0;
  for (let i = 0; i < N; i += 32) { const v = level(i); if (v > top) { top = v; topAt = i; } }
  // くり返しの始まり：頭の「チン」が落ち着いた所。遅くても真ん中まで
  let a = Math.min(topAt + Math.floor(sr * 0.03), N >> 1);
  while (a < (N >> 1) && level(a) > top * 0.35) a += 32;
  a = Math.max(Math.min(a, N >> 1), Math.min(N >> 2, w));
  const base = level(a) || 1e-6;
  // くり返しの終わり：小さくなりすぎる（雑音が目立つ）手前まで
  const minLen = Math.min(Math.floor(sr * 0.08), Math.floor((N - a) * 0.7));
  const last = N - Math.min(Math.floor(sr * 0.025), (N - a) >> 2);
  let b = a + minLen;
  while (b < last && level(b) > base * 0.1) b += 32;
  b = Math.min(b, last);
  const gain = i => Math.min(10, base / Math.max(level(i), 1e-6));
  const x = Math.min(a, Math.floor((b - a) * 0.45), Math.floor(sr * 0.12));
  // うねりにくいよう、波の形がいちばん合う所を終わりにする（最大12ミリ秒ずらす）
  let corr = -1, bestB = b;
  const shift = Math.min(Math.floor(sr * 0.012), Math.floor((b - a) * 0.1));
  for (let m = 0; m <= shift; m++) {
    let xy = 0, xx = 0, yy = 0;
    for (let k = 0; k < x; k += 3) {
      const u = d[b - m - x + k], v = d[a - x + k];
      xy += u * v; xx += u * u; yy += v * v;
    }
    const r = xy / (Math.sqrt(xx * yy) || 1);
    if (r > corr) { corr = r; bestB = b - m; }
  }
  b = bestB; corr = Math.max(0, corr);
  const buffer = ctx.createBuffer(1, b, sr), out = buffer.getChannelData(0);
  for (let i = 0; i < b; i++) out[i] = i < a ? d[i] : d[i] * gain(i);
  // 終わりの部分に、始まりの直前の音を重ねていく
  for (let k = 0; k < x; k++) {
    const r = (k + 1) / x, i = b - x + k, j = a - x + k;
    const c = Math.cos(r * Math.PI / 2), q = Math.sin(r * Math.PI / 2);
    out[i] = (out[i] * c + d[j] * gain(j) * q) / Math.sqrt(1 + 2 * c * q * corr);   // 重なりで大きくなる分を戻す
  }
  let pk = 0; for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(out[i]));
  if (pk > 0.95) for (let i = a; i < b; i++) out[i] *= 1 - (1 - 0.95 / pk) * Math.min(1, (i - a) / Math.max(1, x));
  card.sus = { buffer, loopStart: a / sr, loopEnd: b / sr };
  return card.sus;
}

// 押している間鳴る音を始める。返ってきた off(時刻) で離す
function startNote(p, when, opts = {}) {
  const card = cards.get(p.cardId);
  if (!card) return null;
  const note = opts.note || 0, sus = sustainOf(card);
  const base = rateOf(p, note);
  const src = ctx.createBufferSource(), env = ctx.createGain();
  src.buffer = sus.buffer;
  src.loop = true; src.loopStart = sus.loopStart; src.loopEnd = sus.loopEnd;
  src.playbackRate.value = base;
  const vol = opts.vol || 1;
  env.gain.setValueAtTime(vol, when);
  src.connect(env).connect(p.filter);
  src.start(when);
  const v = { src, part: p, base, note };
  voices.add(v);
  src.onended = () => { voices.delete(v); try { env.disconnect(); } catch (e) {} };
  visual(when, () => flashPad(p.id, note));
  return {
    off(t, release = p.yoin) {
      env.gain.setValueAtTime(vol, t);
      env.gain.setTargetAtTime(0, t, release / 4);
      try { src.stop(t + release * 1.4 + 0.02); } catch (e) {}
    },
  };
}

function playPart(p, when, opts = {}) {
  const card = cards.get(p.cardId);
  if (!card) return;
  if (isSustain(p)) {      // メロディ・ベース：hold 秒だけ押したことにする
    const n = startNote(p, when, opts);
    if (n) n.off(when + (opts.hold || 0.25), opts.release);
    return;
  }
  const note = opts.note || 0;
  const base = rateOf(p, note);
  const rate = base;
  const src = ctx.createBufferSource();
  src.buffer = card.buffer;
  src.playbackRate.value = rate;
  const env = ctx.createGain();
  const full = card.buffer.duration / rate;
  const len = Math.max(0.03, full * p.nagasa);
  const vol = opts.vol || 1;
  env.gain.setValueAtTime(vol, when);
  if (p.nagasa < 0.999) {
    env.gain.setValueAtTime(vol, when + len - 0.015);
    env.gain.linearRampToValueAtTime(0, when + len);
  }
  src.connect(env).connect(p.filter);
  src.start(when);
  src.stop(when + Math.min(full, len) + 0.02);
  const v = { src, part: p, base, note };
  voices.add(v);
  src.onended = () => { voices.delete(v); try { env.disconnect(); } catch (e) {} };
  visual(when, () => flashPad(p.id, note));
}

function click(when, accent) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = accent ? 1600 : 1000;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(accent ? 0.4 : 0.25, when + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.04);
  o.connect(g).connect(metroBus);
  o.start(when); o.stop(when + 0.05);
}

// ===================== ループ（音の時計で先回り） =====================
let nextTime = 0, step = 0, timer = null;
const timeline = [];        // { t, step, dur } 位置計算用
const stepDur = () => 60 / state.tempo / 4;

// 技の状態
const tricks = { break: false, breakRelease: false, renda: false, rendaPart: null, rendaNote: 0 };

function scheduler() {
  try { schedulerBody(); } catch (e) { reportError(e); }
}
function schedulerBody() {
  const horizon = ctx.currentTime + LOOKAHEAD;
  while (nextTime < horizon) {
    if (pendingGenre && step % 16 === 0) commitGenre();                    // 曲調は小節の頭で切り替える
    const dur = stepDur();
    const t0 = nextTime;

    timeline.push({ t: t0, step, dur });
    if (timeline.length > 96) timeline.shift();

    // ブレイクを離したら、次の小節の頭で戻す
    if (tricks.breakRelease && step % 16 === 0) {
      for (const p of parts) p.mute.gain.setValueAtTime(1, t0);
      tricks.breakRelease = false;
      fx.verb.gain.setTargetAtTime(0, t0, 0.05); clearTone(t0);
      crash(t0, 0.35);
      visual(t0, () => setBreakLook(false));
    }

    // 記録された音
    for (const p of parts) {
      for (const e of [...p.events]) {
        if (e.pos < step || e.pos >= step + 1) continue;
        // けす：パッドなら全部、鍵盤ならその高さだけ
        if (eraseOn && (heldPads.has(p.id + ':all') || heldPads.has(p.id + ':' + (e.note || 0)))) {                                                     // けす：鳴る所から消していく
          if (!eraseUndoPushed) { pushUndo(); eraseUndoPushed = true; }
          p.events.splice(p.events.indexOf(e), 1);
          const pid = p.id;
          visual(t0, () => { renderDots(partById.get(pid)); renderEditor(); });
          continue;
        }
        if (e.open) continue;                                              // まだ指で押している音
        let t = t0 + (e.pos - step) * dur;
        if (Math.round(e.pos) % 2 === 1) t += state.swing * dur * 0.33;   // はね
        if (e.skipAt != null) {                                            // 叩いた直後の二重鳴りをふせぐ
          const s = e.skipAt; e.skipAt = null;
          if (Math.abs(t - s) < dur * 1.5) continue;
        }
        playPart(p, t, { note: e.note || 0, hold: (e.len || 1) * dur });
        const col = Math.round(e.pos) % STEPS, pid = p.id;
        visual(t, () => flashDot(pid, col));
      }
    }

    fxStep(t0, dur);

    // れんだ：最後に鳴った音を細かく連打
    if (tricks.renda && tricks.rendaPart && partById.has(tricks.rendaPart.id)) {
      const per = tricks.rendaPer, v = { note: tricks.rendaNote, hold: dur / Math.max(1, per) * 0.4, release: 0.06, vol: 0.55 };   // 短く刻む
      if (per >= 1) for (let k = 0; k < per; k++) playPart(tricks.rendaPart, t0 + dur * k / per, v);
      else if (step % 2 === 0) playPart(tricks.rendaPart, t0, v);
    }

    // メトロノーム
    if (state.metro && step % 4 === 0 && !fx.mode && !tricks.break && !tricks.breakRelease && !fx.rise) click(t0, step % 16 === 0);

    nextTime += dur;
    step = (step + 1) % STEPS;
  }
}

function startLoop() {
  if (state.playing) return;
  resumeAudio();
  state.playing = true;
  step = 0; nextTime = ctx.currentTime + 0.06; timeline.length = 0;
  timer = setInterval(scheduler, 25);
  scheduler();
  $('play').classList.add('on'); $('play').textContent = '■';
}
function stopLoop() {
  releaseTricks();
  if (fx.rise) endRise(ctx.currentTime, false);
  if (tricks.breakRelease) {
    tricks.breakRelease = false; setBreakLook(false);
    fx.verb.gain.setTargetAtTime(0, ctx.currentTime, 0.05); clearTone(ctx.currentTime);
    for (const p of parts) p.mute.gain.setTargetAtTime(1, ctx.currentTime, 0.01);
  }
  state.playing = false; clearInterval(timer);
  if (pendingGenre) commitGenre();
  for (const v of voices) { try { v.src.stop(); } catch (e) {} }
  $('playhead').style.display = 'none';
  $('play').classList.remove('on'); $('play').textContent = '▶';
}

// 今、ループのどこを聞いているか（0〜32）
function posAt(t) {
  for (let i = timeline.length - 1; i >= 0; i--) {
    const e = timeline[i];
    if (e.t <= t) return (e.step + Math.min(1, (t - e.t) / e.dur)) % STEPS;
  }
  return null;
}

// ===================== 見た目の同期 =====================
const visQueue = [];
function visual(t, fn) { visQueue.push({ t, fn }); }
function frame() {
  if (ctx) {
    const heard = ctx.currentTime - outLatency();
    for (let i = visQueue.length - 1; i >= 0; i--) {
      if (visQueue[i].t <= heard) { visQueue[i].fn(); visQueue.splice(i, 1); }
    }
    if (state.playing) { const ps = posAt(heard); drawPlayhead(ps); edNow(ps); }
  }
  requestAnimationFrame(frame);
}

function drawPlayhead(pos) {
  const ph = $('playhead');
  if (pos == null || !parts.length) { ph.style.display = 'none'; return; }
  const dots = document.querySelector('.part .dots');
  if (!dots) return;
  const box = $('parts').getBoundingClientRect(), r = dots.getBoundingClientRect();
  ph.style.display = 'block';
  ph.style.left = (r.left - box.left + (pos / STEPS) * r.width) + 'px';
}

function flashPad(id, note) {
  const el = document.querySelector(`.pad[data-id="${id}"][data-note="${note || 0}"]`) || document.querySelector(`.pad[data-id="${id}"]:not([data-note])`);
  if (!el) return;
  el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 90);
}
function flashDot(pid, col) {
  const el = document.querySelector(`.part[data-id="${pid}"] .dots i:nth-child(${col + 1})`);
  if (!el) return;
  el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 110);
}

// ===================== 取り消し =====================
function snapshot() {
  return {
    selected: state.selected, genre: state.genre, tempo: state.tempo, swing: state.swing,
    parts: parts.map(p => ({ id: p.id, role: p.role, cardId: p.cardId, inst: p.inst, semi: p.semi, komori: p.komori, hibiki: p.hibiki, nagasa: p.nagasa, yoin: p.yoin, on: p.on, events: p.events.map(e => ({ pos: e.pos, note: e.note || 0, len: e.len || 1 })) })),
  };
}
function pushUndo() { undoStack.push(snapshot()); if (undoStack.length > 100) undoStack.shift(); }
function undo() {
  if (pendingGenre) { pendingGenre = null; renderGenre(); toast('曲調の切り替えをやめました'); return; }
  const s = undoStack.pop();
  if (!s) { toast('もどせる手はありません'); return; }
  const keep = new Set(s.parts.map(x => x.id));
  for (const p of parts) if (!keep.has(p.id)) p.mute.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
  parts = s.parts.filter(x => cards.has(x.cardId)).map(x => {
    let p = partById.get(x.id);
    if (!p) p = createPart(x.cardId, x);
    Object.assign(p, { role: x.role, cardId: x.cardId, inst: x.inst, semi: x.semi, komori: x.komori, hibiki: x.hibiki, nagasa: x.nagasa, yoin: x.yoin, on: x.on, events: x.events.map(e => ({ ...e })) });
    p.mute.gain.cancelScheduledValues(ctx.currentTime);
    p.mute.gain.setValueAtTime(tricks.break && breakMutes(p) ? 0 : 1, ctx.currentTime);
    applyParams(p);
    return p;
  });
  if (s.genre !== state.genre) {          // 曲調ごと戻すときだけ、はやさ・はねも戻す
    state.genre = s.genre; state.tempo = s.tempo; state.swing = s.swing;
    drawScrubs(); renderGenre();
  }
  state.selected = parts.some(p => p.id === s.selected) ? s.selected : (parts[0] && parts[0].id) || null;
  renderAll();
  if (edPart) { edPart = partById.get(edPart.id); renderEditor(); }
  toast('ひとつ もどしました', 900);
}

// ===================== 録る（音をとる） =====================
let rec = null;

async function startRec() {
  if (rec || !ctx) return;
  endAllHolds(); releaseTricks();
  rec = { pending: true };
  $('rec').classList.add('recording');
  await resumeAudio();
  // 録っている間はループの音を0にする（マイクに入らないように）
  loopDuck.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  for (const v of voices) { try { v.src.stop(); } catch (e) {} }
  setSessionType('play-and-record');
  let stream;
  try {
    // 雑音消し・エコー消し・自動音量はすべてオフ
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 },
    });
  } catch (e) {
    toast('マイクが使えません（設定 → Safari → マイク）', 3000);
    endRecUI(); rec = null; return;
  }
  if (!rec || !rec.pending) {
    stream.getTracks().forEach(t => t.stop());
    endRecUI(); rec = null;
    toast('もう一度、押している間だけ録音します', 2200);
    return;
  }
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(2048, 1, 1);
  const zero = ctx.createGain(); zero.gain.value = 0;
  const chunks = []; let length = 0;
  const maxLen = Math.floor(MAX_REC_SEC * ctx.sampleRate);
  proc.onaudioprocess = e => {
    const d = e.inputBuffer.getChannelData(0);
    if (length < maxLen) { chunks.push(new Float32Array(d)); length += d.length; }
    if (length >= maxLen) stopRec();
  };
  src.connect(proc); proc.connect(zero).connect(ctx.destination);
  rec = { stream, src, proc, zero, chunks, len: () => length };
}

function endRecUI() {
  $('rec').classList.remove('recording');
  setSessionType('playback');
  resumeAudio();
  if (ctx) loopDuck.gain.setTargetAtTime(1, ctx.currentTime + 0.08, 0.03);
}

function stopRec() {
  if (!rec) return;
  if (rec.pending) { rec.pending = false; return; }
  const r = rec; rec = null;
  r.proc.onaudioprocess = null;
  try { r.src.disconnect(); r.proc.disconnect(); r.zero.disconnect(); } catch (e) {}
  r.stream.getTracks().forEach(t => t.stop());   // マイクを離す（音の出先が元に戻る）
  endRecUI();
  const total = r.len();
  const all = new Float32Array(total);
  let o = 0;
  for (const c of r.chunks) { const n = Math.min(c.length, total - o); all.set(c.subarray(0, n), o); o += n; if (o >= total) break; }
  const data = trimAndNormalize(all, ctx.sampleRate);
  if (!data) { toast('音が小さいか短すぎました。もう一度どうぞ', 2200); return; }
  const card = addCard(data, ctx.sampleRate);
  saveCard(card);
  // ポケットに入れて、パートに空きがあればすぐパッドにする
  if (parts.length < MAX_PARTS) {
    pushUndo();
    const p = createPart(card.id);
    parts.push(p); state.selected = p.id;
    renderAll();
    playPart(p, ctx.currentTime + 0.02);
    toast(`${card.name}：${INSTRUMENTS[card.inst].name}にしました`);
  } else {
    renderPocketCount();
    toast('ポケットに入れました。右上の袋から「さしかえ」で使えるよ', 3000);
  }
}

// 音が始まる所から切り出し、終わりの無音も落として、音量をそろえる
function trimAndNormalize(data, sr) {
  let peak = 0;
  for (let i = 0; i < data.length; i++) { const a = Math.abs(data[i]); if (a > peak) peak = a; }
  if (peak < 0.01) return null;
  const th = Math.max(0.02, peak * 0.1);
  let start = 0; while (start < data.length && Math.abs(data[start]) < th) start++;
  // 終わり：余韻を残すため、いちばん大きい所の0.5%まで残す。
  // ただし部屋の雑音のほうが大きいときは、雑音だけの所は切る（基準は最大でも2%）
  const win = Math.max(1, Math.floor(sr * 0.01));
  const rms = [];
  for (let i = 0; i + win <= data.length; i += win) {
    let q = 0; for (let k = 0; k < win; k++) q += data[i + k] * data[i + k];
    rms.push(Math.sqrt(q / win));
  }
  const quiet = rms.filter(v => v > 0).reduce((m, v) => Math.min(m, v), Infinity);
  const endTh = Math.min(peak * 0.02, Math.max(peak * 0.005, quiet * 2));
  let last = rms.length - 1; while (last > 0 && rms[last] < endTh) last--;
  let end = Math.max(start, Math.min(data.length - 1, (last + 1) * win));
  start = Math.max(0, start - Math.floor(sr * 0.003));
  end = Math.min(data.length, end + Math.floor(sr * 0.05));
  const len = end - start;
  if (len < sr * 0.02) return null;
  const gain = 0.9 / peak;
  const out = new Float32Array(len);
  const fadeIn = Math.floor(sr * 0.002), fadeOut = Math.min(Math.floor(sr * 0.02), len >> 1);
  for (let i = 0; i < len; i++) {
    let g = gain;
    if (i < fadeIn) g *= i / fadeIn;
    if (i > len - fadeOut) g *= (len - i) / fadeOut;
    out[i] = data[start + i] * g;
  }
  return out;
}

// 低い音か高い音かで楽器を決める（ゼロ交差で大まかな高さを見る）
function analyze(data, sr) {
  const n = Math.min(data.length, Math.floor(sr * 0.15));
  let zc = 0;
  for (let i = 1; i < n; i++) if ((data[i - 1] < 0) !== (data[i] < 0)) zc++;
  const freq = Math.max(30, (zc / 2) * (sr / n));
  // 長さは、余韻をのぞいた「はっきり聞こえる所」で見る
  let pk = 0; for (let i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i]));
  let e = data.length - 1; while (e > 0 && Math.abs(data[e]) < pk * 0.02) e--;
  const dur = e / sr;
  let inst;
  if (freq < 200) inst = dur < 0.45 ? 'kick' : 'bass';
  else if (freq < 1200) inst = 'melody';
  else inst = dur < 0.25 ? 'hat' : 'snare';
  return { freq, inst };
}

// ===================== 曲調（プリセット） =====================
const { GENRES, ROLES, renderSound, detectPitch } = window.MUG;
const genreById = id => GENRES.find(g => g.id === id);
let pendingGenre = null;

// その曲調の音を用意する（初めて選んだときだけ作る）
function prepareGenre(g) {
  for (const role of ROLES) {
    const id = `g-${g.id}-${role}`;
    if (cards.has(id)) continue;
    const r = renderSound(role, g.sound[role], ctx.sampleRate);
    const card = addCard(r.data, ctx.sampleRate, null, { id, name: INSTRUMENTS[role].name, inst: role, genre: g.id });
    if (r.loopEnd) card.sus = { buffer: card.buffer, loopStart: r.loopStart, loopEnd: r.loopEnd };
  }
}
function chooseGenre(id) {
  const g = genreById(id);
  if (id === state.genre && !pendingGenre) { toast(`いま ${g.name} です`); return; }
  prepareGenre(g);
  pendingGenre = g;
  if (state.playing) { renderGenre(); toast(`次の小節から ${g.name}`); }
  else commitGenre();
}
function commitGenre() {
  const g = pendingGenre; pendingGenre = null;
  pushUndo();
  applyGenre(g);
  toast(g.name, 1000);
}
// ドラム・ベース・メロディを入れ替える。録った音のパートはそのまま。
// 録った音に差し替えてある役は、音は残してパターンだけ新しくする
function applyGenre(g) {
  let full = false;
  ROLES.forEach((role, i) => {
    const cardId = `g-${g.id}-${role}`, fx = g.fx[role] || {};
    let p = parts.find(x => x.role === role);
    if (!p) {
      if (parts.length >= MAX_PARTS) { full = true; return; }
      p = createPart(cardId, { inst: role, role, semi: 0, komori: 0, hibiki: 0 });
      const at = parts.findIndex(x => !x.role || ROLES.indexOf(x.role) > i);
      parts.splice(at < 0 ? parts.length : at, 0, p);
    }
    p.events = g[role].map(e => ({ ...e }));
    if (cards.get(p.cardId).builtin) {
      Object.assign(p, { cardId, inst: role, semi: 0, komori: 0, nagasa: 1, hibiki: fx.hibiki || 0, yoin: fx.yoin || 0.3 });
      applyParams(p);
    }
    if (tricks.break && breakMutes(p)) p.mute.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
  });
  state.genre = g.id; state.tempo = g.tempo; state.swing = g.swing;
  if (!parts.some(p => p.id === state.selected)) state.selected = parts[0].id;
  drawScrubs(); renderGenre(); renderAll();
  if (tricks.break) setBreakLook(true);
  if (edPart) renderEditor();
  if (full) toast('パッドがいっぱいで、入らない音がありました', 2400);
}
function renderGenre() {
  const g = pendingGenre || genreById(state.genre);
  $('genreName').textContent = g ? g.short : '';
  $('genreBtn').classList.toggle('waiting', !!pendingGenre);
  const box = $('genres');
  box.innerHTML = '';
  for (const x of GENRES) {
    const b = document.createElement('button');
    b.className = 'genre' + (g && x.id === g.id ? ' on' : '');
    b.dataset.id = x.id;
    b.innerHTML = `<span class="gn">${x.name}</span><span class="gt">はやさ ${x.tempo}</span><span class="ga">${x.about}</span>`;
    b.addEventListener('click', () => { $('genreSheet').classList.add('hidden'); chooseGenre(x.id); });
    box.appendChild(b);
  }
}

// ===================== ポケット（カード） =====================
function addCard(data, sr, saved, builtin) {
  const buffer = ctx.createBuffer(1, data.length, sr);
  buffer.getChannelData(0).set(data);
  if (builtin) {
    const card = { id: builtin.id, num: 0, name: builtin.name, inst: builtin.inst, freq: null, buffer, data, sr, created: 0, builtin: true, genre: builtin.genre };
    cards.set(card.id, card);
    return card;
  }
  const a = analyze(data, sr);
  const num = saved ? saved.num : ++cardCounter;
  if (saved) cardCounter = Math.max(cardCounter, num);
  const card = {
    id: saved ? saved.id : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    num, name: '音' + num, inst: a.inst, freq: a.freq, pitch: detectPitch(data, sr), buffer, data, sr,
    created: saved ? saved.created : Date.now(),
  };
  cards.set(card.id, card);
  return card;
}

function renderPocketCount() { $('pocketCount').textContent = [...cards.values()].filter(c => !c.builtin).length; }

function renderPocket() {
  const box = $('cards');
  box.innerHTML = '';
  const list = [...cards.values()].filter(c => !c.builtin || c.genre === state.genre).sort((a, b) => b.created - a.created);   // 最初から入っている音は最後
  if (!list.length) { box.innerHTML = '<div class="empty">まだ音がありません。<br>赤い「音をとる」で録ってね</div>'; return; }
  for (const c of list) {
    const el = document.createElement('div');
    el.className = 'card';
    el.innerHTML = `
      <div class="top2"><div class="sq" style="background:${INSTRUMENTS[c.inst].color}"></div>
        <div><div class="nm">${c.name}</div><div class="meta">${c.builtin ? genreById(c.genre).name + 'の音' : INSTRUMENTS[c.inst].name + '・' + c.buffer.duration.toFixed(2) + '秒'}</div></div></div>
      <div class="btns"><button class="use">パートへ</button><button class="swap">さしかえ</button>${c.builtin ? '' : '<button class="x" aria-label="消す">✕</button>'}</div>`;
    el.querySelector('.sq').addEventListener('click', () => previewCard(c));
    el.querySelector('.nm').addEventListener('click', () => previewCard(c));
    el.querySelector('.use').addEventListener('click', () => {
      if (parts.length >= MAX_PARTS) { toast(`パッドは${MAX_PARTS}つまで。「さしかえ」なら使えるよ`, 2600); return; }
      pushUndo();
      const p = createPart(c.id);
      parts.push(p); state.selected = p.id;
      renderAll(); closePocket();
      playPart(p, ctx.currentTime + 0.02);
    });
    // さしかえ：パターンはそのままで、音だけこのカードにする
    el.querySelector('.swap').addEventListener('click', () => {
      const btns = el.querySelector('.btns');
      btns.classList.add('choose');
      btns.innerHTML = '<div class="q">どのパートの音にする？</div>';
      for (const p of parts) {
        const cur = cards.get(p.cardId), b = document.createElement('button');
        b.style.background = INSTRUMENTS[p.inst].color;
        b.textContent = INSTRUMENTS[p.inst].name + (cur.builtin ? '' : `（${cur.name}）`);
        b.addEventListener('click', () => { swapSound(p, c); closePocket(); });
        btns.appendChild(b);
      }
    });
    if (!c.builtin) el.querySelector('.x').addEventListener('click', () => {
      if (parts.some(p => p.cardId === c.id)) { toast('パートで使っている音は消せません'); return; }
      cards.delete(c.id); deleteCard(c.id);
      renderPocket(); renderPocketCount();
    });
    box.appendChild(el);
  }
}
function swapSound(p, c) {
  if (p.cardId === c.id) return;
  pushUndo();
  p.cardId = c.id;
  p.semi = c.builtin ? 0 : initialSemi(p.inst, c);
  p.komori = c.builtin ? 0 : INSTRUMENTS[p.inst].komori;
  applyParams(p);
  state.selected = p.id;
  renderAll();
  if (!state.playing) playPart(p, ctx.currentTime + 0.02);
  toast(`${INSTRUMENTS[p.inst].name}を「${c.name}」の音にしました`, 1800);
}
function previewCard(c) {
  const s = ctx.createBufferSource(); s.buffer = c.buffer; s.connect(mixBus); s.start();
}
function openPocket() { renderPocket(); $('pocket').classList.remove('hidden'); }
function closePocket() { $('pocket').classList.add('hidden'); }

// ---- 端末の中だけに保存（IndexedDB）----
let dbp = null;
function db() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open('mugbeat', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('cards', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function saveCard(c) {
  try {
    const d = await db();
    d.transaction('cards', 'readwrite').objectStore('cards').put({ id: c.id, num: c.num, sr: c.sr, data: c.data, created: c.created });
  } catch (e) { console.warn('save failed', e); }
}
async function deleteCard(id) {
  try { const d = await db(); d.transaction('cards', 'readwrite').objectStore('cards').delete(id); } catch (e) {}
}
async function loadCards() {
  try {
    const d = await db();
    const all = await new Promise((res, rej) => {
      const r = d.transaction('cards').objectStore('cards').getAll();
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    for (const s of all) addCard(s.data instanceof Float32Array ? s.data : new Float32Array(s.data), s.sr, s);
  } catch (e) { console.warn('load failed', e); }
  renderPocketCount();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
}

// ===================== たたく =====================
// けす
let eraseOn = false, eraseUndoPushed = false;
const heldPads = new Set();   // 'パートid:all' か 'パートid:高さ'

// パートを選ぶ。鍵盤が使えないパートなら、パッドに戻す
function selectPart(id) {
  state.selected = id;
  if (state.keyboard && !canKeyboard()) state.keyboard = false;
  renderParts(); renderSliders(); renderPads(); renderKbBtn();
}
// 下の8つを、パッド・鍵盤・技に切り替える
function setPadMode(m) {
  state.keyboard = m === 'keys'; state.fx = m === 'fx';
  renderPads(); renderKbBtn();
  if (m === 'pads') setBreakLook(tricks.break);
}
function canKeyboard() {
  const p = partById.get(state.selected);
  return !!p && parts.includes(p) && KEYBOARD_INSTS.includes(p.inst);
}
function renderKbBtn() {
  const b = $('kb'); if (!b) return;
  b.disabled = !canKeyboard();
  b.classList.toggle('on', state.keyboard);
  $('modeFx').classList.toggle('on', state.fx);
  $('modePads').classList.toggle('on', !state.fx && !state.keyboard);
}

// note が null ならふつうのパッド、数字なら鍵盤のその高さ
function hitPad(p, note = null) {
  if (rec) return;
  if (eraseOn) {
    heldPads.add(p.id + ':' + (note == null ? 'all' : note));
    if (!state.playing) toast('▶で鳴らしながら、けす＋パッドを押さえてね', 2200);
    return;
  }
  if (state.selected !== p.id) {
    // 押している最中のパッドを作り直すと、離したことに気づけないので、見た目だけ変える
    state.selected = p.id;
    renderParts(); renderSliders(); renderKbBtn();
    document.querySelectorAll('#pads .pad').forEach(x => x.classList.toggle('sel', x.dataset.id === p.id));
  }
  const now = ctx.currentTime;
  const n = note || 0;
  lastPlayed = p; lastNote = n;
  let hold = null;
  if (isSustain(p)) {
    const voice = startNote(p, now, { note: n });
    if (voice) { hold = { voice, now, event: null, part: p }; holds.add(hold); }
  } else playPart(p, now, { note: n });
  if (!state.tapMode || !state.playing) return hold;
  // 聞こえている位置に記録する（出力の遅れを差し引く）
  const raw = posAt(now - outLatency());
  if (raw == null) return hold;
  const target = Math.round(raw);
  let d = target - raw;
  let pos = raw + d * state.quant;                       // 寄せる強さ
  pos = ((pos % STEPS) + STEPS) % STEPS;
  // ほぼ同じ所にもう入っていたら重ねない
  const near = p.events.some(e => {
    if ((e.note || 0) !== n) return false;        // 違う高さなら重ねられる（和音）
    const diff = Math.abs(e.pos - pos);
    return Math.min(diff, STEPS - diff) < 0.3;
  });
  if (near) return hold;
  pushUndo();
  const ev = { pos, note: n, len: 1, skipAt: now };
  if (hold) { ev.open = true; hold.event = ev; }
  p.events.push(ev);
  renderDots(p);
  return hold;
}

// 指を離した：音を消し始め、押していた長さを記録する
const holds = new Set();
function endHold(h) {
  if (!h || !holds.delete(h)) return;
  const now = ctx.currentTime;
  h.voice.off(Math.max(now, h.now + 0.03));
  const e = h.event;
  if (!e) return;
  const raw = (now - h.now) / stepDur();
  const snapped = Math.max(1, Math.round(raw));
  e.len = clamp(raw + (snapped - raw) * state.quant, 0.5, STEPS);
  delete e.open;
  renderEditor();
}
function endAllHolds() { for (const h of [...holds]) endHold(h); }
document.addEventListener('visibilitychange', () => { if (document.hidden) endAllHolds(); });
window.addEventListener('blur', endAllHolds);

// パッド1枚に、押す・離すをつなぐ
function bindPad(el, p, note) {
  const key = p.id + ':' + (note == null ? 'all' : note);
  let hold = null;
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    endHold(hold);
    hold = hitPad(p, note) || null;
    el.classList.toggle('down', !!hold);
    if (eraseOn) el.classList.add('erasing');
  });
  const release = () => {
    endHold(hold); hold = null;
    heldPads.delete(key); el.classList.remove('erasing', 'down');
  };
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, release));
}

// ===================== 技の音の通り道 =====================
// 全体の音 → 低い音を消す（もりあげ）→ ゆらす → そのまま出す道 ／ つかんで加工する道（スクラッチ・ちぢめる）／ やまびこ
// x・y：押しながら左右・上下に動かしたときに変わるもの
const TRICKS = [
  { id: 'break', name: 'ブレイク', hint: 'メロディだけに', x: 'こもる ・ 細い', y: 'ひびき' },
  { id: 'rise', name: 'もりあげ', hint: '離すとドン！', x: '連打の細かさ', y: '強さ' },
  { id: 'scratch', name: 'スクラッチ', hint: '← こする →', x: 'こする', y: '後ろの曲' },
  { id: 'stutter', name: 'ちぢめる', hint: 'くり返す', x: '細かさ', y: '高さ' },
  { id: 'renda', name: 'れんだ', hint: '選んだ音を連打', x: '細かさ', y: '高さ' },
  { id: 'wobble', name: 'ゆらす', hint: 'ワウワウ', x: 'はやさ', y: '深さ' },
  { id: 'echo', name: 'やまびこ', hint: '離しても残る', x: '間隔', y: 'くり返す量' },
  { id: 'tape', name: 'テープ', hint: '止まって戻る', x: '止まる長さ', y: '半分の速さ', up: true },
];
const fx = { rise: null, wobble: false, grab: null, held: new Map() };

function setupFx() {
  fx.hp = ctx.createBiquadFilter(); fx.hp.type = 'highpass'; fx.hp.frequency.value = 10; fx.hp.Q.value = 0.7;
  fx.lp = ctx.createBiquadFilter(); fx.lp.type = 'lowpass'; fx.lp.frequency.value = 20000; fx.lp.Q.value = 0.7;
  fx.dry = ctx.createGain();
  fx.over = ctx.createGain();                      // 技が足す音（ノイズ・ドン！）
  fx.verb = ctx.createGain(); fx.verb.gain.value = 0;
  fx.send = ctx.createGain(); fx.send.gain.value = 0;
  fx.delay = ctx.createDelay(2);
  fx.gate = ctx.createGain(); fx.gate.connect(loopDuck);      // 「ドン！」の直前に一瞬だけ音を止める
  const back = fx.back = ctx.createGain(), soft = ctx.createBiquadFilter();
  back.gain.value = 0.62; soft.type = 'lowpass'; soft.frequency.value = 3200;
  globalFilter.connect(fx.hp).connect(fx.lp).connect(fx.dry).connect(fx.gate);
  fx.over.connect(fx.gate);
  mixBus.connect(fx.verb).connect(reverbIn);
  fx.lp.connect(fx.send).connect(fx.delay).connect(soft).connect(fx.gate);
  soft.connect(back).connect(fx.delay);
  const len = ctx.sampleRate * 2;
  fx.noise = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = fx.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  if (ctx.audioWorklet) {
    ctx.audioWorklet.addModule('fx-worklet.js?v=20261223e').then(() => {
      fx.grab = new AudioWorkletNode(ctx, 'mug-grab', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
      fx.lp.connect(fx.grab).connect(fx.gate);
      fx.grab.port.onmessage = () => {                              // テープが今の音に追いついた
        if (fx.mode !== 'tape' || fx.held.has('tape')) return;
        fx.mode = null; glide(fx.dry.gain, dryLevel(), 0.003);
        fx.grab.port.postMessage({ m: 'off', mode: 'tape' });
      };
    }).catch(e => console.warn('scratch unavailable', e));
  }
}
// クラッシュシンバル風の「シャーン」
function crash(t, vol) {
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = fx.noise; f.type = 'highpass'; f.frequency.value = 4500;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  n.connect(f).connect(g).connect(fx.over);
  n.start(t); n.stop(t + 1.7);
  n.onended = () => g.disconnect();
}
function playRaw(role, t, rate, vol) {
  const c = cards.get(`g-${state.genre}-${role}`);
  if (!c) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = c.buffer; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(fx.over); s.start(t);
  s.onended = () => g.disconnect();
}
// 動いている値を、今の値から新しい値へなめらかに変える
function glide(param, v, tc, t = ctx.currentTime) {
  const now = param.value;
  param.cancelScheduledValues(t); param.setValueAtTime(now, t); param.setTargetAtTime(v, t, tc);
}
const dryLevel = () => (fx.held.has('echo') ? 0.75 : 1);
const pick = (list, at, n) => list[clamp(at + Math.round(n), 0, list.length - 1)];

function openGate(t) { fx.gate.gain.cancelScheduledValues(t); fx.gate.gain.setValueAtTime(1, t); }
function clearTone(t) {                              // ブレイク中に動かした、こもり・細さを戻す
  if (!fx.toned) return;
  fx.toned = false;
  if (!fx.wobble) glide(fx.lp.frequency, 20000, 0.01, t);
  if (!fx.rise) glide(fx.hp.frequency, 10, 0.01, t);
}
function endRise(t, boom) {
  const r = fx.rise; if (!r) return;
  fx.rise = null;
  openGate(t);
  fx.hp.frequency.cancelScheduledValues(t); fx.hp.frequency.setValueAtTime(10, t);
  r.gain.gain.cancelScheduledValues(t); r.gain.gain.setValueAtTime(0, t);
  try { r.src.stop(t + 0.02); } catch (e) {}
  if (boom) { playRaw('kick', t, 0.6, 1.1); crash(t, 0.5); }
  visual(t, () => riseCount(boom ? 'ドン！' : ''));
  if (boom) visual(t + 0.5, () => { if (!fx.rise) riseCount(''); });
}
function riseCount(text) {
  const el = document.querySelector('.pad.fx[data-trick=rise]'); if (!el) return;
  el.querySelector('.fc').textContent = text;
  el.classList.toggle('count', !!text);
}
// 16分音符ごとに呼ばれる
function fxStep(t, dur) {
  const r = fx.rise;
  if (r) {
    if (r.release && step % 16 === 0) endRise(t, true);               // 離したら、次の小節の頭で「ドン！」
    else {
      const k = Math.min(32, r.n), power = Math.pow(2, r.y * 1.5);
      const hz = x => clamp(40 * Math.pow(35, Math.min(32, x) / 32) * power, 20, 4000);
      fx.hp.frequency.setValueAtTime(hz(k), t);
      fx.hp.frequency.exponentialRampToValueAtTime(hz(k + 1) + 0.01, t + dur);
      r.band.frequency.setTargetAtTime(500 * Math.pow(16, k / 32), t, dur);
      r.gain.gain.setTargetAtTime((0.05 + 0.25 * k / 32) * (1 + r.y * 0.8), t, dur);
      const every = pick([8, 4, 2, 1, 0.5], k < 12 ? 1 : k < 24 ? 2 : 3, r.x * 2);        // だんだん細かくなる連打
      const vol = (0.35 + 0.4 * k / 32) * (1 + r.y * 0.4), rate = 1 + 0.5 * k / 32;
      if (step % Math.max(1, every) === 0) playRaw('snare', t, rate, vol);
      if (every < 1) playRaw('snare', t + dur / 2, rate, vol * 0.8);
      r.n++;
      if (r.release) {
        const at = step % 16;
        visual(t, () => riseCount(String(4 - (at >> 2))));
        if (at === 14) { fx.gate.gain.setValueAtTime(1, t); fx.gate.gain.linearRampToValueAtTime(0, t + 0.006); }   // タメ
      }
    }
  }
  if (fx.wobble) {
    const per = fx.wobPer, lo = fx.wobLo, hi = fx.wobHi, q = fx.lp.frequency;
    const at = x => { const h = ((x / per) % 1 + 1) % 1, v = h < 0.5 ? h * 2 : 2 - h * 2; return lo * Math.pow(hi / lo, v); };
    q.setValueAtTime(at(step), t);
    for (let k = 1; k <= 8; k++) q.exponentialRampToValueAtTime(at(step + k / 8), t + dur * k / 8);
  }
}
function setWobble(x, y) {
  fx.wobPer = pick([8, 4, 2, 4 / 3, 1], 2, x * 2);
  fx.wobLo = 220 * Math.pow(2, y > 0 ? -y : -y * 2.5); fx.wobHi = 4500 * Math.pow(2, y * 0.7);
  fx.lp.Q.setTargetAtTime(8 + y * 6, ctx.currentTime, 0.02);
}
function fxDown(name) {
  const now = ctx.currentTime, beat = 60 / state.tempo;
  if (name === 'rise') {
    if (fx.rise) { fx.rise.release = false; openGate(now); riseCount(''); return true; }     // 離したあと押し直したら、続きから
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = fx.noise; src.loop = true;
    band.type = 'bandpass'; band.frequency.value = 500; band.Q.value = 0.8;
    gain.gain.value = 0;
    src.connect(band).connect(gain).connect(fx.over); src.start();
    gain.gain.setTargetAtTime(0.05, now, 0.05);
    src.onended = () => gain.disconnect();
    fx.rise = { src, band, gain, n: 0, release: false, x: 0, y: 0 };
    riseCount('');
  } else if (name === 'wobble') {
    fx.wobble = true; setWobble(0, 0);
    glide(fx.lp.frequency, 500, 0.02);
  } else if (name === 'echo') {
    fx.delay.delayTime.setTargetAtTime(beat * 0.75, now, 0.01);
    fx.back.gain.setTargetAtTime(0.62, now, 0.02);
    glide(fx.send.gain, 0.7, 0.01); if (!fx.mode) glide(fx.dry.gain, 0.75, 0.02);
  } else if (name === 'scratch' || name === 'stutter' || name === 'tape') {
    if (!fx.grab) { toast('このエフェクトは、このiPhoneでは使えませんでした', 2000); return true; }
    const pos = posAt(now) || 0;
    fx.grab.port.postMessage({ m: name, beat, phase: (pos % 4) / 4 });
    fx.mode = name;
    glide(fx.dry.gain, name === 'scratch' ? 0.35 : 0, 0.003);        // スクラッチ中は、後ろで元の曲を小さく鳴らす
  } else return false;
  return true;
}
// 押しながら動かす。x・y は、押した所から -1〜1（右・上がプラス）
const LADDER = [-12, -10, -8, -5, -3, 0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];      // ドレミソラを上下に広げたもの
function fxMove(name, x, y, dx) {
  const now = ctx.currentTime, beat = 60 / state.tempo;
  const send = o => { if (fx.grab) fx.grab.port.postMessage({ m: 'set', mode: name, ...o }); };
  if (name === 'scratch') {
    if (Math.abs(dx) > 8) fx.dragged = true;
    if (fx.dragged) send({ sec: dx * 0.005 });                          // 100ピクセルで0.5秒ぶん
    if (fx.mode === name) fx.dry.gain.setTargetAtTime(clamp(0.35 + y * 0.45, 0, 0.8), now, 0.02);
  } else if (name === 'stutter') {
    const div = pick([0.5, 1, 2, 4, 8], 1, x > 0 ? x * 3 : x);
    if (div !== fx.div) { fx.div = div; send({ div }); }
    send({ rate: Math.pow(2, Math.round(y * 12) / 12) });
  } else if (name === 'tape') {
    send({ stop: beat * Math.pow(2, x * 2), floor: y > 0.15 ? 0.5 : 0 });
  } else if (name === 'echo') {
    fx.delay.delayTime.setTargetAtTime(beat * pick([0.25, 0.5, 0.75, 1, 1.5], 2, x * 2), now, 0.03);
    fx.back.gain.setTargetAtTime(clamp(0.62 + y * (y > 0 ? 0.28 : 0.5), 0.1, 0.9), now, 0.03);
  } else if (name === 'wobble') setWobble(x, y);
  else if (name === 'rise') { if (fx.rise) Object.assign(fx.rise, { x, y }); }
  else if (name === 'renda') {
    tricks.rendaPer = pick([0.5, 1, 2, 3, 4], state.tempo <= 100 ? 2 : 1, x * (x > 0 ? 3 : 2));
    const at = LADDER.indexOf(tricks.rendaBase);
    tricks.rendaNote = pick(LADDER, at < 0 ? 5 : at, y * 5);
  } else if (name === 'break') {
    fx.toned = true;
    fx.verb.gain.setTargetAtTime(clamp(0.7 + y * 0.7, 0, 1.4), now, 0.05);
    if (!fx.wobble) fx.lp.frequency.setTargetAtTime(x < 0 ? 20000 * Math.pow(700 / 20000, -x) : 20000, now, 0.03);
    if (!fx.rise) fx.hp.frequency.setTargetAtTime(x > 0 ? 10 * Math.pow(150, x) : 10, now, 0.03);
  }
}
function fxUp(name) {
  const now = ctx.currentTime;
  if (name === 'rise') {
    if (fx.rise) { if (state.playing) fx.rise.release = true; else endRise(now, false); }
  } else if (name === 'wobble') {
    fx.wobble = false; glide(fx.lp.frequency, 20000, 0.02, now); fx.lp.Q.setTargetAtTime(0.7, now, 0.02);
  } else if (name === 'echo') {
    glide(fx.send.gain, 0, 0.02); fx.back.gain.setTargetAtTime(Math.min(0.7, fx.back.gain.value), now, 0.3);
    if (!fx.mode) glide(fx.dry.gain, 1, 0.02);
  } else if (name === 'scratch' || name === 'stutter') {
    fx.dragged = false; fx.div = 1;
    if (fx.mode === name) {
      fx.mode = null;
      fx.grab.port.postMessage({ m: 'off', mode: name });
      glide(fx.dry.gain, dryLevel(), 0.003);
    }
  } else if (name === 'tape') {
    if (fx.mode === name) fx.grab.port.postMessage({ m: 'back' });       // 勢いよく戻る（追いついたら知らせが来る）
  } else return false;
  return true;
}
// 押している技を全部はなす（画面を離れた・止めた・録音を始めた）
function releaseTricks() { for (const up of [...fx.held.values()]) up(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseTricks(); });
window.addEventListener('blur', releaseTricks);

function renderFxPads(box) {
  // 押している間に出る、左右・上下の目印
  const guide = document.createElement('div');
  guide.className = 'guide';
  guide.innerHTML = '<div class="gx"></div><div class="gy"></div><div class="lx"></div><div class="ly"></div><div class="gd"></div>';
  const show = (t, x0, y0, x, y) => {
    const r = box.getBoundingClientRect(), set = (sel, k, v) => { guide.querySelector(sel).style[k] = v + 'px'; };
    guide.classList.add('on');
    set('.gx', 'top', y0 - r.top); set('.gy', 'left', x0 - r.left);
    guide.querySelector('.lx').textContent = '← ' + t.x + ' →'; guide.querySelector('.ly').textContent = '↑ ' + t.y + (t.up ? '' : ' ↓');
    guide.classList.toggle('low', y0 - r.top > r.height / 2); guide.classList.toggle('right', x0 - r.left > r.width / 2);
    set('.gd', 'left', clamp(x - r.left, 0, r.width)); set('.gd', 'top', clamp(y - r.top, 0, r.height));
  };
  for (const t of TRICKS) {
    const el = document.createElement('div');
    el.className = 'pad fx'; el.dataset.trick = t.id;
    el.innerHTML = `<span class="fn">${t.name}</span><span class="fh">${t.hint}</span><span class="fc"></span>`;
    let id = null, x0 = 0, y0 = 0;
    const up = () => {
      if (id == null) return;
      id = null; el.classList.remove('held'); fx.held.delete(t.id); trickUp(t.id);
      if (!fx.held.size) guide.classList.remove('on');
    };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); if (id != null || rec) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      try { el.setPointerCapture(id); } catch (_) {}
      el.classList.add('held'); fx.held.set(t.id, up); trickDown(t.id);
      show(t, x0, y0, x0, y0);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      // 端のパッドでも両方向に最後まで動かせるよう、画面の端までの余りに合わせる。少しのぶれは無視する
      const norm = (d, room) => { const v = d / clamp(room - 12, 34, 110), a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * Math.min(1, (a - 0.12) / 0.88); };
      const dx = e.clientX - x0, dy = y0 - e.clientY;
      fxMove(t.id, norm(dx, dx < 0 ? x0 : innerWidth - x0), norm(dy, dy > 0 ? 200 : innerHeight - y0), dx);
      show(t, x0, y0, e.clientX, e.clientY);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => el.addEventListener(ev, e => { if (e.pointerId === id) up(); }));
    box.appendChild(el);
  }
  box.appendChild(guide);
}

// ===================== 技 =====================
// ブレイク中は、消えているパッドを暗くして見てわかるようにする
const breakMutes = p => p.inst !== 'melody';      // ブレイクで消えるパート
function setBreakLook(on) {
  for (const p of parts) {
    document.querySelectorAll(`[data-id="${p.id}"]`).forEach(el => el.classList.toggle('broken', on && breakMutes(p)));
  }
}

function trickDown(name) {
  if (!ctx || rec) return;
  if (!state.playing) startLoop();
  if (fxDown(name)) return;
  if (name === 'break') {
    tricks.break = true; tricks.breakRelease = false;
    setBreakLook(true);
    fx.verb.gain.setTargetAtTime(0.7, ctx.currentTime, 0.1);              // 残ったメロディを広く響かせる
    for (const p of parts) if (breakMutes(p)) { p.mute.gain.cancelScheduledValues(ctx.currentTime); p.mute.gain.setTargetAtTime(0, ctx.currentTime, 0.01); }
  } else if (name === 'renda') {
    const own = parts.includes(lastPlayed) && lastPlayed.id === state.selected;
    tricks.rendaPart = own ? lastPlayed : partById.get(state.selected) || null;   // 選んでいるパートを連打
    tricks.rendaNote = tricks.rendaBase = own ? lastNote : 0;
    tricks.rendaPer = state.tempo <= 100 ? 2 : 1;
    tricks.renda = !!tricks.rendaPart;
  }
}
function trickUp(name) {
  if (!ctx || fxUp(name)) return;
  if (name === 'break') {
    if (!tricks.break) return;
    tricks.break = false;
    if (state.playing) tricks.breakRelease = true;
    else { for (const p of parts) p.mute.gain.setTargetAtTime(1, ctx.currentTime, 0.01); fx.verb.gain.setTargetAtTime(0, ctx.currentTime, 0.05); clearTone(ctx.currentTime); setBreakLook(false); }
  } else if (name === 'renda') {
    tricks.renda = false;
  }
}

// ===================== 画面 =====================
function renderAll() {
  if (state.keyboard && !canKeyboard()) state.keyboard = false;
  renderParts(); renderSliders(); renderPads(); renderPocketCount(); renderKbBtn();
}

function renderParts() {
  const box = $('parts');
  [...box.querySelectorAll('.part, .empty')].forEach(el => el.remove());
  box.classList.toggle('many', parts.length >= 7);
  if (!parts.length) {
    const e = document.createElement('div'); e.className = 'empty';
    e.textContent = '赤い「音をとる」を押している間だけ録音します';
    box.appendChild(e); return;
  }
  for (const p of parts) {
    const inst = INSTRUMENTS[p.inst];
    const card = cards.get(p.cardId);
    const el = document.createElement('div');
    el.className = 'part' + (p.id === state.selected ? ' sel' : '') + (p.on ? '' : ' off');
    el.dataset.id = p.id;
    el.style.setProperty('--c', inst.color);
    el.innerHTML = `
      <div class="nm"><button class="sq onoff" aria-label="鳴らす／消す">${p.on ? SPK_ON : SPK_OFF}</button><span class="pn">${card && !card.builtin ? card.name : ''}</span><span class="inst">${inst.name}</span></div>
      <div class="dots">${'<i></i>'.repeat(STEPS)}</div>
      <div class="acts"><button class="ed" aria-label="なおす">✎</button><button class="del" aria-label="パートを消す">✕</button></div>`;
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.del') || e.target.closest('.ed') || e.target.closest('.inst') || e.target.closest('.onoff')) return;
      // 長押しで大きいマス目を開く
      clearTimeout(longTimer);
      longTimer = setTimeout(() => openEditor(p), 500);
      selectPart(p.id);
    });
    // 楽器を選び直す（タップで順番に切り替え）
    el.querySelector('.inst').addEventListener('click', () => {
      if (state.selected !== p.id) { selectPart(p.id); return; }
      pushUndo();
      p.inst = INST_ORDER[(INST_ORDER.indexOf(p.inst) + 1) % INST_ORDER.length];
      p.semi = initialSemi(p.inst, card);
      p.komori = INSTRUMENTS[p.inst].komori;
      if (tricks.break) p.mute.gain.setTargetAtTime(breakMutes(p) ? 0 : 1, ctx.currentTime, 0.01);
      applyParams(p);
      renderAll();
      playPart(p, ctx.currentTime + 0.01);
    });
    // パートの音を消す／出す（記録した音は残る）
    el.querySelector('.onoff').addEventListener('click', () => {
      pushUndo();
      p.on = !p.on;
      applyParams(p);
      renderParts(); renderPads();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, () => clearTimeout(longTimer)));
    el.querySelector('.ed').addEventListener('click', () => openEditor(p));
    el.querySelector('.del').addEventListener('click', () => {
      pushUndo();
      p.mute.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
      parts = parts.filter(x => x !== p);
      state.selected = parts.length ? parts[parts.length - 1].id : null;
      renderAll();
      toast('パートを消しました（←でもどせます）');
    });
    box.appendChild(el);
    renderDots(p);
  }
}

// ===================== 大きいマス目で直す =====================
let longTimer = null, edPart = null;
function openEditor(p) {
  edPart = p;
  if (state.selected !== p.id) { state.selected = p.id; renderAll(); }
  const card = cards.get(p.cardId);
  $('edNote').textContent = KEYBOARD_INSTS.includes(p.inst)
    ? 'マスをタップすると、その所の音を消せます。文字は音の高さ（上が高い音）。入れ直すときは鍵盤で叩いてね。'
    : 'マスをタップすると、その1打を消したり足したりできます。1マスは16分音符、太い線が1拍です。';
  $('edTitle').textContent = 'なおす：' + (card && !card.builtin ? card.name + ' ' : '') + INSTRUMENTS[p.inst].name;
  const g = $('edGrid');
  g.style.setProperty('--c', INSTRUMENTS[p.inst].color);
  g.innerHTML = '';
  for (let i = 0; i < STEPS; i++) {
    if (i === 16) { const gap = document.createElement('div'); gap.className = 'row-gap'; g.appendChild(gap); }
    const c = document.createElement('i');
    c.dataset.i = i;
    if (i % 4 === 0) c.classList.add('beat');
    c.addEventListener('pointerdown', ev => { ev.preventDefault(); toggleStep(i); });
    g.appendChild(c);
  }
  renderEditor();
  $('editor').classList.remove('hidden');
}
function closeEditor() { edPart = null; $('editor').classList.add('hidden'); }
// 長い音が続いているマス（始まりのマスはのぞく）
function coveredSteps(p, e) {
  if (!isSustain(p)) return [];
  const a = Math.round(e.pos), n = Math.min(STEPS - 1, Math.round(e.len || 1) - 1);
  return Array.from({ length: Math.max(0, n) }, (_, k) => (a + 1 + k) % STEPS);
}
function renderEditor() {
  if (!edPart) return;
  if (!parts.includes(edPart)) { closeEditor(); return; }
  const at = new Map();
  for (const e of edPart.events) {
    const i = Math.round(e.pos) % STEPS;
    if (!at.has(i)) at.set(i, []);
    at.get(i).push(e.note || 0);
  }
  const tails = new Set(edPart.events.flatMap(e => coveredSteps(edPart, e)));
  const showNotes = KEYBOARD_INSTS.includes(edPart.inst) || edPart.events.some(e => e.note);
  $('edGrid').querySelectorAll('i').forEach(c => {
    const notes = at.get(+c.dataset.i);
    c.classList.toggle('on', !!notes);
    c.classList.toggle('tail', !notes && tails.has(+c.dataset.i));       // 長い音の続き
    // 高さは見えるだけ（上が高い音）
    c.textContent = showNotes && notes ? [...new Set(notes)].sort((a, b) => b - a).map(n => KEY_NAMES[KEYS.indexOf(n)] || '•').join('\n') : '';
  });
  $('edPlay').textContent = state.playing ? '■ とめる' : '▶ 聞く';
}
function toggleStep(i) {
  const p = edPart; if (!p) return;
  pushUndo();
  let hit = p.events.filter(e => Math.round(e.pos) % STEPS === i);
  if (!hit.length) hit = p.events.filter(e => coveredSteps(p, e).includes(i));   // 続きのマスでも消せる
  if (hit.length) p.events = p.events.filter(e => !hit.includes(e));
  else if (KEYBOARD_INSTS.includes(p.inst)) { undoStack.pop(); toast('メロディとベースは、鍵盤で叩いて入れてね', 1800); return; }
  else { p.events.push({ pos: i, note: 0 }); if (!state.playing) playPart(p, ctx.currentTime + 0.01); }
  renderEditor(); renderDots(p);
}
function edNow(pos) {
  if (!edPart) return;
  const col = pos == null ? -1 : Math.floor(pos) % STEPS;
  $('edGrid').querySelectorAll('i').forEach(c => c.classList.toggle('now', +c.dataset.i === col));
}

const SPK_ON = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>';
const SPK_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function renderDots(p) {
  const el = document.querySelector(`.part[data-id="${p.id}"] .dots`);
  if (!el) return;
  const on = new Set(p.events.map(e => Math.round(e.pos) % STEPS));
  [...el.children].forEach((d, i) => d.classList.toggle('on', on.has(i)));
}

// ---- 縦スライダー ----
const sliderEls = {};
function buildSliders() {
  const box = $('sliders');
  for (const s of SLIDERS) {
    const el = document.createElement('div');
    el.className = 'vs';
    el.innerHTML = `<div class="val"></div><div class="track"><div class="fill"></div>${s.min < 0 ? '<div class="zero"></div>' : ''}</div><div class="lab">${s.label}</div>`;
    box.appendChild(el);
    const track = el.querySelector('.track');
    sliderEls[s.key] = { el, track, fill: el.querySelector('.fill'), val: el.querySelector('.val'), zero: el.querySelector('.zero'), s };
    let active = false;
    const baseKey = s.key;
    const setFromY = y => {
      const p = partById.get(state.selected); if (!p) return;
      const s = sliderSpec(sliderEls[baseKey].s, p);
      const r = track.getBoundingClientRect();
      const ratio = clamp(1 - (y - r.top) / r.height, 0, 1);
      let v = s.min + ratio * (s.max - s.min);
      v = Math.round(v / s.step) * s.step;
      v = +v.toFixed(2);
      if (v === p[s.key]) return;
      p[s.key] = v;
      applyParams(p);
      drawSlider(baseKey, p);
    };
    track.addEventListener('pointerdown', e => {
      if (!partById.get(state.selected)) return;
      active = true; track.setPointerCapture(e.pointerId);
      pushUndo();
      setFromY(e.clientY);
    });
    track.addEventListener('pointermove', e => { if (active) setFromY(e.clientY); });
    const end = () => {
      if (!active) return;
      active = false;
      // 止まっているときは、離したら1回鳴らして確かめる
      const p = partById.get(state.selected);
      if (p && !state.playing) playPart(p, ctx.currentTime + 0.01);
    };
    track.addEventListener('pointerup', end);
    track.addEventListener('pointercancel', end);
  }
}
function drawSlider(key, p) {
  const o = sliderEls[key], s = sliderSpec(o.s, p);
  const v = p ? p[s.key] : s.min;
  const ratio = (v - s.min) / (s.max - s.min);
  const c = p ? INSTRUMENTS[p.inst].color : '#555';
  o.el.style.setProperty('--c', c);
  if (s.min < 0) {
    const z = (0 - s.min) / (s.max - s.min);
    o.zero.style.bottom = (z * 100) + '%';
    o.fill.style.bottom = (Math.min(z, ratio) * 100) + '%';
    o.fill.style.height = (Math.abs(ratio - z) * 100) + '%';
  } else {
    o.fill.style.bottom = '0'; o.fill.style.height = (ratio * 100) + '%';
  }
  o.val.textContent = p ? s.fmt(v) : '';
}
function renderSliders() {
  const p = partById.get(state.selected);
  $('sliders').classList.toggle('off', !p);
  for (const s of SLIDERS) drawSlider(s.key, p);
}

// ---- パッド ----
function renderPads() {
  const box = $('pads');
  if (state.fx) {
    if (box.classList.contains('fxs')) return;      // 押している技が途切れないよう、作り直さない
    endAllHolds();
    box.innerHTML = ''; box.className = 'pads fxs';
    renderFxPads(box);
    return;
  }
  releaseTricks(); box.classList.remove('fxs');
  endAllHolds();
  box.innerHTML = '';
  box.classList.toggle('keys', state.keyboard);
  if (state.keyboard && canKeyboard()) {
    // 上の段が高い音、下の段が低い音。左から右へ上がる
    const p = partById.get(state.selected);
    for (const k of [4, 5, 6, 7, 0, 1, 2, 3]) {
      const el = document.createElement('div');
      el.className = 'pad has key' + (KEY_NAMES[k] === 'ド' ? ' do' : '') + (p.on ? '' : ' off');
      el.dataset.id = p.id; el.dataset.note = KEYS[k];
      el.style.setProperty('--c', INSTRUMENTS[p.inst].color);
      el.innerHTML = `<span class="kn">${KEY_NAMES[k]}</span>`;
      bindPad(el, p, KEYS[k]);
      box.appendChild(el);
    }
    return;
  }
  for (let i = 0; i < MAX_PARTS; i++) {
    const p = parts[i];
    const el = document.createElement('div');
    if (!p) {
      el.className = 'pad empty';
      el.textContent = i === parts.length ? '音をとると\nここに入る' : '';
      box.appendChild(el); continue;
    }
    el.className = 'pad has' + (p.id === state.selected ? ' sel' : '') + (p.on ? '' : ' off');
    el.dataset.id = p.id;
    el.style.setProperty('--c', INSTRUMENTS[p.inst].color);
    const cn = cards.get(p.cardId);
    el.innerHTML = `<span class="pn">${cn && !cn.builtin ? cn.name : ''}</span><span>${INSTRUMENTS[p.inst].name}</span>`;
    bindPad(el, p, null);
    box.appendChild(el);
  }
}

// ---- はやさ・はね・寄せ（上下になぞって変える） ----
const scrubDraws = [];
function drawScrubs() { for (const d of scrubDraws) d(); }
// 押すとバーが出てきて変えられる。しばらく触らなければ消える
let popHide = null, popFor = null;
function makeScrub(id, label, get, set, min, max, stepv, fmt) {
  const el = $(id);
  el.innerHTML = `<span class="l">${label}</span><span class="v"></span>`;
  const v = el.querySelector('.v');
  const draw = () => { v.textContent = fmt(get()); };
  draw(); scrubDraws.push(draw);
  el.addEventListener('click', () => {
    if (popFor === id) { hidePop(); return; }
    popFor = id;
    document.querySelectorAll('.scrub').forEach(x => x.classList.toggle('active', x === el));
    const pop = $('pop'), range = $('popRange');
    $('popLabel').textContent = label;
    $('metro').classList.toggle('hidden', id !== 'tempo');      // メトロノームは「はやさ」の中
    range.min = min; range.max = max; range.step = stepv; range.value = get();
    $('popVal').textContent = fmt(get());
    range.oninput = () => { set(+(+range.value).toFixed(2)); draw(); $('popVal').textContent = fmt(get()); armPop(); };
    const r = document.querySelector('.top').getBoundingClientRect();
    pop.style.top = (r.bottom + 6) + 'px';
    pop.classList.remove('hidden');
    armPop();
  });
}
function armPop() { clearTimeout(popHide); popHide = setTimeout(hidePop, 2500); }
function hidePop() {
  clearTimeout(popHide); popFor = null;
  $('pop').classList.add('hidden');
  document.querySelectorAll('.scrub').forEach(x => x.classList.remove('active'));
}

// ---- なぞるパッド（全体：横＝こもり、縦＝ひびき。離すと戻る） ----
function setupXY() {
  const xy = $('xy'), dot = $('xyDot');
  let active = false;
  const rest = () => { dot.style.left = '100%'; dot.style.top = '100%'; };
  rest();
  const apply = (x, y) => {
    const r = xy.getBoundingClientRect();
    const fx = clamp((x - r.left) / r.width, 0, 1);
    const fy = clamp((y - r.top) / r.height, 0, 1);
    dot.style.left = (fx * 100) + '%'; dot.style.top = (fy * 100) + '%';
    const now = ctx.currentTime;
    globalFilter.frequency.setTargetAtTime(komoriToFreq((1 - fx) * 0.92), now, 0.02);   // 左ほどこもる
    globalSend.gain.setTargetAtTime((1 - fy) * 1.2, now, 0.03);                          // 上ほどひびく
  };
  xy.addEventListener('pointerdown', e => { if (!ctx) return; active = true; xy.setPointerCapture(e.pointerId); xy.classList.add('active'); apply(e.clientX, e.clientY); });
  xy.addEventListener('pointermove', e => { if (active) apply(e.clientX, e.clientY); });
  const end = () => {
    if (!active) return;
    active = false; xy.classList.remove('active'); rest();
    const now = ctx.currentTime;
    globalFilter.frequency.setTargetAtTime(20000, now, 0.12);
    globalSend.gain.setTargetAtTime(0, now, 0.25);
  };
  xy.addEventListener('pointerup', end); xy.addEventListener('pointercancel', end);
}

// ===================== つなぐ =====================
function bindUI() {
  $('play').addEventListener('click', async () => { await resumeAudio(); state.playing ? stopLoop() : startLoop(); });
  $('genreBtn').addEventListener('click', () => { hidePop(); renderGenre(); $('genreSheet').classList.remove('hidden'); });
  $('genreClose').addEventListener('click', () => $('genreSheet').classList.add('hidden'));
  $('metro').addEventListener('click', () => { armPop(); state.metro = !state.metro; $('metro').classList.toggle('on', state.metro); toast('メトロノーム ' + (state.metro ? 'オン' : 'オフ'), 900); });
  $('undo').addEventListener('click', undo);
  $('pocketBtn').addEventListener('click', openPocket);
  $('pocketClose').addEventListener('click', closePocket);

  makeScrub('tempo', 'はやさ', () => state.tempo, v => { state.tempo = v; }, 60, 200, 1, v => v);
  makeScrub('swing', 'はね', () => state.swing, v => { state.swing = v; }, 0, 1, 0.05, v => Math.round(v * 100) + '%');
  makeScrub('quant', '寄せ', () => state.quant, v => { state.quant = v; }, 0, 1, 0.05, v => Math.round(v * 100) + '%');

  const recBtn = $('rec');
  recBtn.addEventListener('pointerdown', e => { e.preventDefault(); startRec(); });
  ['pointerup', 'pointercancel'].forEach(ev => recBtn.addEventListener(ev, stopRec));

  $('kb').addEventListener('click', () => {
    if (!canKeyboard()) { toast('メロディかベースのパートを選んでね'); return; }
    setPadMode(state.keyboard ? 'pads' : 'keys');
  });
  $('modePads').addEventListener('click', () => setPadMode('pads'));
  $('modeFx').addEventListener('click', () => setPadMode(state.fx ? 'pads' : 'fx'));

  const er = $('erase');
  er.addEventListener('pointerdown', e => {
    e.preventDefault(); er.setPointerCapture(e.pointerId);
    eraseOn = true; eraseUndoPushed = false; er.classList.add('held');
    toast('押したまま、消したいパッドを押さえてね', 1500);
  });
  const erUp = () => {
    eraseOn = false; er.classList.remove('held'); heldPads.clear();
    document.querySelectorAll('.pad.erasing').forEach(x => x.classList.remove('erasing'));
  };
  er.addEventListener('pointerup', erUp); er.addEventListener('pointercancel', erUp);

  $('edClose').addEventListener('click', closeEditor);
  $('edUndo').addEventListener('click', undo);
  $('edPlay').addEventListener('click', async () => { await resumeAudio(); state.playing ? stopLoop() : startLoop(); renderEditor(); edNow(null); });
  $('edClear').addEventListener('click', () => {
    if (!edPart || !edPart.events.length) return;
    pushUndo(); edPart.events = []; renderEditor(); renderDots(edPart);
    toast('このパートの音をぜんぶ消しました（←でもどせます）', 1800);
  });

  $('tap').addEventListener('click', async () => {
    await resumeAudio();
    if (!parts.length) { toast('先に「音をとる」で音を録ってね'); return; }
    state.tapMode = !state.tapMode;
    $('tap').classList.toggle('on', state.tapMode);
    if (state.tapMode && !state.playing) startLoop();
    toast(state.tapMode ? 'パッドを叩くとループに入るよ' : '叩いても記録しません', 1400);
  });


  $('popRange').addEventListener('pointerdown', armPop);
  $('popRange').addEventListener('pointermove', armPop);
  buildSliders();
  setupXY();
}

$('startBtn').addEventListener('click', async () => {
  // 音の種類（マナーモードでも鳴らす）は、音の部屋を作る前に決める。
  // 作ったあとに変えると、iPhoneで音が止まったままになることがあるため
  setSessionType('playback');
  setupAudio();
  watchAudioState();
  const b = ctx.createBuffer(1, 1, ctx.sampleRate);
  const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start();
  await resumeAudio();
  bindUI();
  prepareGenre(GENRES[0]);
  applyGenre(GENRES[0]);
  await loadCards();
  renderAll();
  $('start').remove();
  requestAnimationFrame(frame);
});

// テスト用の入口（画面には出ない）
window.__mug = { fx, tricks, setPadMode, tuneOf, rateOf, chooseGenre, swapSound, undo, master: () => ceiling, sustainOf, trimAndNormalize, analyze, voices, state, get parts() { return parts; }, cards, addCard: (d, sr) => addCard(d, sr), createPart, renderAll, get ctx() { return ctx; }, posAt };
})();
