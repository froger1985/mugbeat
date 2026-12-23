// 曲調の聞き比べ：音を計算で作る部分。画面からは別の作業役（Worker）で動かす。
// どの音も 44100Hz のステレオで、8小節の「輪」に書きこむ（終わりからはみ出した余韻は、頭につながる）。
(root => {
'use strict';
const SR = 44100, TAU = Math.PI * 2;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const NAMES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])(#?)(-?\d)$/.exec(s); if (!m) throw new Error('音の名前が変です: ' + s); return NAMES[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12; };
let seed = 1;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const noise = () => rnd() * 2 - 1;

class Stem {
  constructor(n) { this.n = n; this.L = new Float32Array(n); this.R = new Float32Array(n); }
  add(i, l, r) { i %= this.n; if (i < 0) i += this.n; this.L[i] += l; this.R[i] += r; }
}
// 状態可変フィルター
class SVF {
  constructor() { this.a = 0; this.b = 0; }
  set(f, q) { const g = Math.tan(Math.PI * clamp(f, 20, SR * 0.45) / SR), k = 1 / q; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; return this; }
  run(x) { const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3; this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.bp = v1; this.lp = v2; return v2; }
  hp(x) { this.run(x); return x - this.k * this.bp - this.lp; }
}
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
const pan = p => [Math.cos((p + 1) * Math.PI / 4) * 1.414, Math.sin((p + 1) * Math.PI / 4) * 1.414];

// ===================== 音程のある楽器 =====================
// いろいろな形の波 → フィルター → 音量の山
function synth(st, t, m, dur, vel, o) {
  const f0 = hz(m + (o.oct || 0) * 12), n = o.n || 1, at = Math.floor(t * SR);
  const a = o.a || 0.003, d = o.d || 0.2, s = o.s == null ? 0.7 : o.s, r = o.r || 0.08;
  const total = Math.floor((dur + r * 1.2) * SR), rel = Math.floor(dur * SR);
  const ph = [], inc = [], pl = [], pr = [];
  for (let i = 0; i < n; i++) {
    const x = n > 1 ? i / (n - 1) * 2 - 1 : 0;
    inc.push(f0 * Math.pow(2, x * (o.det || 0) / 1200) / SR); ph.push(rnd());
    const [l, q] = pan((o.pan || 0) + x * (o.width == null ? 0.7 : o.width) * (i % 2 ? 1 : -1)); pl.push(l); pr.push(q);
  }
  const fl = new SVF(), fr = new SVF(), fl2 = new SVF(), fr2 = new SVF(), hl = new SVF(), hr = new SVF();
  const norm = (o.gain || 1) * vel / Math.sqrt(n), type = o.osc || 'saw', pw = o.pw || 0.5;
  const cut = (o.cut || 8000) * Math.pow(f0 / 261, o.kt == null ? 0.4 : o.kt), env = (o.env || 0) * (0.5 + 0.5 * vel);
  const glide = o.from != null && o.glide ? o.from - m : 0, scoop = o.scoop || 0;
  let sub = 0, e = 0, bend = 1, eRel = 0;
  if (o.hp) { hl.set(o.hp, 0.7); hr.set(o.hp, 0.7); }
  for (let i = 0; i < total; i++) {
    const tt = i / SR;
    if ((i & 15) === 0) {
      const fe = tt < (o.fa || 0.002) ? tt / (o.fa || 0.002) : (o.fs || 0) + (1 - (o.fs || 0)) * Math.exp(-(tt - (o.fa || 0.002)) / (o.fd || 0.15));
      const lfo = o.lfo ? Math.sin(TAU * o.lfo * ((o.t0 || 0) + tt)) * (o.lfoAmt || 1) : 0;
      const c = cut * Math.pow(2, env * fe + lfo);
      fl.set(c, o.q || 0.8); fr.set(c, o.q || 0.8);
      if (o.pole4) { fl2.set(c, 0.7); fr2.set(c, 0.7); }
      const vib = o.vib ? Math.sin(TAU * 5.4 * tt) * o.vib * clamp((tt - 0.18) / 0.2, 0, 1) : 0;
      bend = Math.pow(2, (glide * Math.exp(-tt / (o.glide || 1)) + scoop * Math.exp(-tt / 0.03) + vib) / 12);
    }
    e = tt < a ? tt / a : s + (1 - s) * Math.exp(-(tt - a) / d);
    if (i >= rel) { if (i === rel) eRel = e; e = eRel * Math.pow(1 - (i - rel) / (total - rel), 2.5); }
    let l = 0, q = 0;
    for (let k = 0; k < n; k++) {
      const dt = inc[k] * bend; let p = ph[k] + dt; if (p >= 1) p -= 1; ph[k] = p;
      let v;
      if (type === 'saw') v = 2 * p - 1 - blep(p, dt);
      else if (type === 'sq') { let p2 = p + 1 - pw; if (p2 >= 1) p2 -= 1; v = (p < pw ? 1 : -1) + blep(p, dt) - blep(p2, dt); }
      else if (type === 'tri') v = 4 * Math.abs(p - 0.5) - 1;
      else v = Math.sin(TAU * p);
      l += v * pl[k]; q += v * pr[k];
    }
    if (o.sub) { sub += f0 * bend * (o.subOct || 0.5) / SR; const v = Math.sin(TAU * sub) * o.sub * Math.sqrt(n); l += v; q += v; }
    if (o.air) { const v = noise() * o.air; l += v; q += v; }
    l = fl.run(l); q = fr.run(q);
    if (o.pole4) { l = fl2.run(l); q = fr2.run(q); }
    if (o.drive) { l = Math.tanh(l * o.drive * 0.7) / 0.8; q = Math.tanh(q * o.drive * 0.7) / 0.8; }
    if (o.hp) { l = hl.hp(l); q = hr.hp(q); }
    st.add(at + i, l * e * norm, q * e * norm);
  }
}
// エレピ
function rhodes(st, t, m, dur, vel, o) {
  const f = hz(m), at = Math.floor(t * SR), r = o.r || 0.12, N = Math.floor((dur + r) * SR), [pl, pr] = pan(clamp((m - 62) / 40, -0.4, 0.4));
  const dec = 1.6 * Math.pow(220 / f, 0.35);
  for (let i = 0; i < N; i++) {
    const x = i / SR, w = TAU * f * x, e = Math.min(1, x / 0.002) * Math.exp(-x / dec) * (x > dur ? 1 - (x - dur) / r : 1);
    const body = Math.sin(w + (0.5 + 1.6 * vel) * Math.exp(-x / 0.5) * Math.sin(w)), tine = Math.sin(w + 0.9 * vel * Math.exp(-x / 0.09) * Math.sin(w * 14.02));
    const tr = Math.sin(TAU * 5.1 * (t + x)) * 0.22, v = Math.tanh((body * 0.7 + tine * 0.35) * (0.7 + vel * 0.6)) * e * vel * (o.gain || 1);
    st.add(at + i, v * pl * (1 + tr), v * pr * (1 - tr));
  }
}
// 回るだけで正弦波になる計算をたくさん重ねる：ピアノ・オルガン・木琴・ベル
function partials(st, t, m, dur, vel, list, o) {
  const f = hz(m), at = Math.floor(t * SR), r = o.r || 0.1, N = Math.floor((dur + r) * SR), [pl, pr] = pan(o.pan == null ? clamp((m - 62) / 36, -0.5, 0.5) : o.pan);
  for (const [mul, amp, dec] of list) {
    const w = TAU * f * mul / SR; if (w > 2.6) continue;
    const c = Math.cos(w), s = Math.sin(w), k = dec ? Math.exp(-1 / (dec * SR)) : 1;
    let x = 0, y = 1, g = amp * vel * (o.gain || 1); const ph = rnd() * TAU; x = Math.sin(ph) * (o.soft ? 1 : 0); y = o.soft ? Math.cos(ph) : 1;
    const a = (o.a || 0.001) * SR, rel = dur * SR;
    for (let i = 0; i < N && g > 1e-5; i++) {
      const nx = x * c + y * s; y = y * c - x * s; x = nx; g *= k;
      const e = (i < a ? i / a : 1) * (i > rel ? 1 - (i - rel) / (N - rel) : 1), v = x * g * e;
      st.add(at + i, v * pl, v * pr);
    }
  }
}
function piano(st, t, m, dur, vel, o) {
  const list = [], f = hz(m), long = 2.6 * Math.pow(220 / f, 0.5);
  for (let k = 1; k <= 14; k++) {
    const mul = k * Math.sqrt(1 + 0.00035 * k * k), amp = Math.pow(k, -1.05) * Math.pow(0.55 + 0.42 * vel, k - 1) * (k % 7 ? 1 : 0.3);
    for (const d of [0.9994, 1.0006]) list.push([mul * d, amp * 0.5, long / (1 + 0.45 * (k - 1))]);
  }
  partials(st, t, m, dur, vel, list, { ...o, r: 0.14 });
  hit(st, t, { type: 'bp', f: 1800, q: 0.7, dec: 0.006, amp: 0.25 * vel * (o.gain || 1) });
}
function organ(st, t, m, dur, vel, o) {
  partials(st, t, m, dur, vel, [[0.5, 0.5], [1, 0.8], [1.5, 0.25], [2, 0.5], [3, 0.22], [4, 0.16], [6, 0.07], [3.005, 0.5, 0.07]], { ...o, soft: true, a: 0.003, r: 0.03 });
}
function mallet(st, t, m, dur, vel, o) { partials(st, t, m, Math.max(dur, 0.5), vel, [[1, 1, 0.32], [3.93, 0.35, 0.07], [9.2, 0.15, 0.025]], { ...o, r: 0.2 }); }
function bell(st, t, m, dur, vel, o) { partials(st, t, m, Math.max(dur, 0.9), vel, [[1, 0.8, 0.7], [2.0, 0.35, 0.5], [2.76, 0.25, 0.3], [5.4, 0.18, 0.15], [8.93, 0.08, 0.08]], { ...o, r: 0.3 }); }
// はじく弦：ギター・三味線
function string(st, t, m, dur, vel, o) {
  const f = hz(m), P = SR / f - (o.dull == null ? 0.5 : o.dull) * 0.5, n = Math.floor(P), fr = P - n, at = Math.floor(t * SR), line = new Float32Array(n + 2), [pl, pr] = pan(o.pan || 0);
  let lp = 0; const soft = o.soft == null ? 0.35 : o.soft;
  for (let i = 0; i < n + 1; i++) { lp += (noise() - lp) * (1 - soft * (1.2 - vel * 0.5)); line[i] = lp; }
  const pick = Math.max(1, Math.floor(n * (o.pick || 0.18))), src = line.slice(); for (let i = 0; i < n + 1; i++) line[i] = src[i] - src[(i + pick) % (n + 1)];
  const loss = Math.pow(0.001, 1 / (f * (o.ring || 2.5))), dull = o.dull == null ? 0.5 : o.dull, N = Math.floor((dur + 0.06) * SR), rel = dur * SR;
  const b1 = new SVF().set(o.body || 210, 1.2), cab = new SVF().set(o.cab || 4200, 0.8), low = new SVF().set(90, 0.7);
  let p = 0, last = 0, dc = 0;
  for (let i = 0; i < N; i++) {
    const a = line[p], b = line[(p + 1) % (n + 1)], x = a * fr + b * (1 - fr), y = (x * (1 - dull * 0.5) + last * dull * 0.5) * loss * (i > rel ? 0.985 : 1);
    last = x; line[p] = y; p = (p + 1) % (n + 1);
    let v = x; dc += (v - dc) * 0.002; v -= dc;
    if (o.buzz) v = Math.tanh(v * (1 + o.buzz * 3)) * 0.8;
    if (o.drive) v = cab.run(Math.tanh(low.hp(v) * o.drive)); else { b1.run(v); v += b1.bp * 0.9; }
    const e = Math.min(1, i / 20) * (i > rel ? 1 - (i - rel) / (N - rel) : 1), z = v * e * vel * (o.gain || 1);
    st.add(at + i, z * pl, z * pr);
  }
}
// 声のような音（母音の響きを重ねる）
const VOWEL = { a: [850, 1300, 2800, 3800], o: [500, 850, 2700, 3700], e: [520, 2000, 2800, 3900], i: [320, 2500, 3200, 4000], u: [360, 1000, 2500, 3600] };
function voice(st, t, m, dur, vel, o) {
  const at = Math.floor(t * SR), r = o.r || 0.05, N = Math.floor((dur + r) * SR), f = hz(m), fo = VOWEL[o.v || 'a'], n = o.n || 1, to = VOWEL[o.v2 || o.v || 'a'];
  for (let k = 0; k < n; k++) {
    const bank = fo.map(() => new SVF()), [pl, pr] = pan(n > 1 ? (k / (n - 1) * 2 - 1) * 0.8 : (o.pan || 0)), det = n > 1 ? (k - (n - 1) / 2) * 7 / n : 0, late = n > 1 ? rnd() * 0.015 : 0, w0 = Math.floor(late * SR);
    let p = rnd(), lp = 0, h = 0;
    for (let i = 0; i < N; i++) {
      const x = i / SR;
      if ((i & 31) === 0) { const g = clamp(x / 0.12, 0, 1); bank.forEach((b, j) => b.set((fo[j] + (to[j] - fo[j]) * g) * (o.size || 1), j < 2 ? 8 : 10)); }
      const bend = Math.pow(2, (det / 100 - (o.scoop == null ? 1.5 : o.scoop) * Math.exp(-x / 0.025) + (x > 0.2 ? Math.sin(TAU * 5.6 * x + k) * 0.25 : 0)) / 12), dt = f * bend / SR;
      p += dt; if (p >= 1) p -= 1;
      lp += ((2 * p - 1 - blep(p, dt)) - lp) * 0.45;
      h = noise() * (0.04 + 0.6 * (o.h || 0) * Math.exp(-x / 0.025));
      const s = lp + h; let v = 0; const am = [1, 0.8, 0.45, 0.3];
      for (let j = 0; j < 4; j++) { bank[j].run(s); v += bank[j].bp * am[j]; }
      const e = Math.min(1, x / 0.008) * (x > dur ? Math.pow(1 - (x - dur) / r, 2) : 1) * vel * (o.gain || 1) / Math.sqrt(n);
      v = Math.tanh(v * 1.3) * e; st.add(at + i + w0, v * pl, v * pr);
    }
  }
}

// ===================== 打楽器 =====================
function hit(st, t, o) {
  const at = Math.floor(t * SR), N = Math.floor(Math.min(o.len || 3, o.dec * 7 + (o.a || 0)) * SR), f = new SVF().set(o.f, o.q || 0.7), g = new SVF().set(o.f, o.q || 0.7), [pl, pr] = pan(o.pan || 0);
  for (let i = 0; i < N; i++) {
    const x = i / SR, n = noise(); let v = o.type === 'hp' ? g.hp(f.hp(n)) : (f.run(n), f.bp);
    v *= o.amp * (x < (o.a || 0) ? x / o.a : Math.exp(-(x - (o.a || 0)) / o.dec));
    st.add(at + i, v * pl, v * pr);
  }
}
const D = {
  kick(st, t, v, o) {
    const at = Math.floor(t * SR), N = Math.floor((o.dec || 0.16) * 5 * SR); let p = 0;
    for (let i = 0; i < N; i++) {
      const x = i / SR; p += ((o.f1 || 48) + (o.f0 || 110) * Math.exp(-x / 0.028) + (o.snap || 260) * Math.exp(-x / 0.005)) / SR;
      const y = Math.tanh(Math.sin(TAU * p) * (o.drive || 1.6)) * Math.exp(-Math.pow(x / ((o.dec || 0.16) * 1.6), 1.6)) * Math.min(1, i / 12) * v;
      st.add(at + i, y, y);
    }
    hit(st, t, { type: 'bp', f: 3400, q: 0.8, dec: 0.004, amp: (o.click == null ? 0.5 : o.click) * v });
  },
  snare(st, t, v, o) {
    const at = Math.floor(t * SR), f = o.tune || 190, N = Math.floor(0.22 * SR);
    for (let i = 0; i < N; i++) {
      const x = i / SR, y = (Math.sin(TAU * (f * x + 1.1 * (1 - Math.exp(-x / 0.012)))) * Math.exp(-x / 0.055) * 0.7 + Math.sin(TAU * f * 1.78 * x) * Math.exp(-x / 0.03) * 0.35) * (o.tone == null ? 1 : o.tone) * v * Math.min(1, i / 10);
      st.add(at + i, y, y);
    }
    hit(st, t, { type: 'hp', f: o.hp || 1700, dec: (o.dec || 0.07) * (0.5 + 0.5 * v), amp: 0.6 * v * (o.wire || 1) });
    hit(st, t, { type: 'bp', f: 4500, q: 0.6, dec: 0.012, amp: 0.7 * v });
  },
  clap(st, t, v, o) {
    for (const [d, a] of [[0, 0.7], [0.011, 0.6], [0.021, 0.8]]) hit(st, t + d, { type: 'bp', f: o.f || 1500, q: 0.9, dec: 0.007, amp: a * v * 1.6, pan: d * 12 - 0.1 });
    hit(st, t + 0.03, { type: 'bp', f: (o.f || 1500) * 1.1, q: 0.8, dec: o.dec || 0.07, amp: 1.5 * v });
  },
  snap(st, t, v) { hit(st, t, { type: 'bp', f: 2300, q: 3.5, dec: 0.012, amp: 1.7 * v }); hit(st, t + 0.009, { type: 'bp', f: 2000, q: 3, dec: 0.03, amp: 1.1 * v }); },
  hat(st, t, v, o) { metal(st, t, v, o.dec || 0.028, o.f || 8200, o.pan == null ? 0.15 : o.pan); },
  ohat(st, t, v, o) { metal(st, t, v, o.dec || 0.13, o.f || 7400, o.pan == null ? 0.15 : o.pan); },
  ride(st, t, v) { metal(st, t, v * 0.8, 0.35, 6200, -0.3); bell(st, t, 93, 0.3, v * 0.05, {}); },
  crash(st, t, v) { metal(st, t, v, 0.7, 5200, -0.2); hit(st, t, { type: 'hp', f: 4200, dec: 0.55, amp: 0.35 * v, pan: 0.3 }); },
  shaker(st, t, v) { hit(st, t, { type: 'bp', f: 6800, q: 0.9, a: 0.018, dec: 0.022, amp: 1.1 * v, pan: -0.35 }); },
  tamb(st, t, v) { metal(st, t, v * 0.8, 0.06, 9300, -0.4); hit(st, t, { type: 'hp', f: 8000, dec: 0.045, amp: 0.4 * v, pan: -0.4 }); },
  conga(st, t, v, o) { drum(st, t, v, o.tune || 205, 0.11, 0.18, -0.35); },
  congah(st, t, v, o) { drum(st, t, v, (o.tune || 205) * 1.5, 0.08, 0.3, 0.3); hit(st, t, { type: 'bp', f: 1900, q: 1.5, dec: 0.01, amp: 0.9 * v, pan: 0.3 }); },
  bell(st, t, v) { for (const f of [562, 845]) { const at = Math.floor(t * SR), N = 0.25 * SR | 0; for (let i = 0; i < N; i++) { const x = i / SR, y = Math.tanh(Math.sin(TAU * f * x) * 4) * (0.7 * Math.exp(-x / 0.012) + 0.4 * Math.exp(-x / 0.06)) * v * 0.5; st.add(at + i, y * 0.7, y); } } },
  tom(st, t, v, o) { drum(st, t, v * 1.2, o.tune || 110, 0.17, 0.5, o.pan || 0); },
  taiko(st, t, v) { drum(st, t, v * 1.4, 72, 0.26, 0.8, 0); hit(st, t, { type: 'bp', f: 420, q: 0.8, dec: 0.02, amp: 1.2 * v }); },
  rim(st, t, v) { hit(st, t, { type: 'bp', f: 1750, q: 5, dec: 0.012, amp: 1.5 * v, pan: 0.2 }); drum(st, t, v * 0.4, 420, 0.015, 0.1, 0.2); },
  noise(st, t, v, o) { const N = Math.floor(o.dur * SR), f = new SVF(), at = Math.floor(t * SR); for (let i = 0; i < N; i++) { const x = i / N; if ((i & 31) === 0) f.set(400 * Math.pow(20, x), 1.2); f.run(noise()); const y = f.bp * x * x * v; st.add(at + i, y, -y * 0.6 + f.bp * x * x * v * 0.4); } },
};
function drum(st, t, v, f, dec, drop, pn) {
  const at = Math.floor(t * SR), N = Math.floor(dec * 6 * SR), [pl, pr] = pan(pn); let p = 0;
  for (let i = 0; i < N; i++) { const x = i / SR; p += f * (1 + drop * Math.exp(-x / 0.03)) / SR; const y = (Math.sin(TAU * p) + 0.25 * Math.sin(TAU * p * 1.58) * Math.exp(-x / 0.03)) * Math.exp(-x / dec) * v * Math.min(1, i / 20); st.add(at + i, y * pl, y * pr); }
}
function metal(st, t, v, dec, f, pn) {
  const at = Math.floor(t * SR), N = Math.floor(dec * 6 * SR), h = new SVF().set(f, 0.8), h2 = new SVF().set(f, 0.8), [pl, pr] = pan(pn), fs = [2.05, 3.04, 3.69, 5.22, 5.4, 8.0].map(k => k * 263 * f / 8000 * 4 / SR), ph = fs.map(rnd);
  for (let i = 0; i < N; i++) {
    let x = 0; for (let k = 0; k < 6; k++) { ph[k] = (ph[k] + fs[k]) % 1; x += ph[k] < 0.5 ? 1 : -1; }
    const y = h2.hp(h.hp(x * 0.16 + noise() * 0.5)) * Math.exp(-i / SR / dec) * v * Math.min(1, i / 8);
    st.add(at + i, y * pl, y * pr);
  }
}

// ===================== 仕上げ =====================
// 2周まわして、1周目の余韻を2周目の頭につなげる
function delayFx(st, sec, fb, mix, tone = 3500) {
  const d = Math.round(sec * SR), bl = new Float32Array(d), br = new Float32Array(d), N = st.n, k = 1 - Math.exp(-TAU * tone / SR); let p = 0, zl = 0, zr = 0;
  for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) {
    const l = bl[p], r = br[p]; zl += (l - zl) * k; zr += (r - zr) * k;
    bl[p] = (c ? st.dl[i] : st.L[i]) * 0.9 + zr * fb; br[p] = zl * (fb > 0 ? 0.95 : 0); p = (p + 1) % d;
    if (!c) { if (!st.dl) { st.dl = st.L.slice(); st.dr = st.R.slice(); } } else { st.L[i] = st.dl[i] + zl * mix; st.R[i] = st.dr[i] + zr * mix; }
  }
  st.dl = st.dr = null;
}
class Room {                                       // 部屋のひびき（全パートで1つ）
  constructor(n, size, damp) { this.n = n; this.L = new Float32Array(n); this.R = new Float32Array(n); this.size = size; this.damp = damp; }
  send(st, amt) { for (let i = 0; i < this.n; i++) { this.L[i] += st.L[i] * amt; this.R[i] += st.R[i] * amt; } }
  run() {
    const N = this.n, out = new Stem(N), hp = new SVF().set(240, 0.7);
    const make = off => ({ c: [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(x => ({ b: new Float32Array(x + off), p: 0, z: 0 })), a: [556, 441, 341, 225].map(x => ({ b: new Float32Array(x + off), p: 0 })) });
    const A = make(0), B = make(23), fb = this.size, dm = this.damp;
    const go = (u, x) => { let y = 0; for (const c of u.c) { const v = c.b[c.p]; c.z = v * (1 - dm) + c.z * dm; c.b[c.p] = x + c.z * fb; if (++c.p >= c.b.length) c.p = 0; y += v; } for (const a of u.a) { const v = a.b[a.p], w = v - y; a.b[a.p] = y + v * 0.5; if (++a.p >= a.b.length) a.p = 0; y = w; } return y; };
    const pre = Math.floor(0.018 * SR);
    for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) { const j = (i - pre + N) % N, x = hp.hp((this.L[j] + this.R[j]) * 0.015), l = go(A, x), r = go(B, x); if (c) { out.L[i] = l; out.R[i] = r; } }
    return out;
  }
}
// キックに合わせて沈ませる
function duck(st, kicks, depth, rel) {
  if (!depth) return;
  const g = new Float32Array(st.n).fill(1), n = Math.floor(rel * SR);
  for (const k of kicks) for (let i = 0; i < n; i++) { const j = (k + i) % st.n, x = i / n, v = 1 - depth * (i < 90 ? i / 90 : 1) * Math.pow(1 - x, 1.6); if (v < g[j]) g[j] = v; }
  for (let i = 0; i < st.n; i++) { st.L[i] *= g[i]; st.R[i] *= g[i]; }
}
// 聞こえる大きさ（低い音は小さく、高めは大きく感じるのを入れて、鳴っている所だけで測る）
function loud(L, R) {
  const ha = new SVF().set(80, 0.6), hb = new SVF().set(80, 0.6), B = Math.floor(SR * 0.2), v = [], k = 1 - Math.exp(-TAU * 1600 / SR); let q = 0, c = 0, sa = 0, sb = 0;
  for (let i = 0; i < L.length; i++) {
    const a = ha.hp(L[i]), b = hb.hp(R[i]); sa += (a - sa) * k; sb += (b - sb) * k;
    const x = a + (a - sa) * 0.58, y = b + (b - sb) * 0.58; q += x * x + y * y;
    if (++c === B) { v.push(q / B / 2); q = 0; c = 0; }
  }
  let mx = 1e-12, t = 0, n = 0; for (const x of v) if (x > mx) mx = x; for (const x of v) if (x > mx * 0.03) { t += x; n++; }
  return 10 * Math.log10(t / Math.max(1, n) + 1e-12);
}
function scale(st, g) { for (let i = 0; i < st.n; i++) { st.L[i] *= g; st.R[i] *= g; } }
// 左右の広がり：真ん中の音を少し遅らせて、左に足して右から引く（モノラルで聞いても音は減らない）
function wide(st, amt, ms = 13) {
  const d = Math.floor(ms / 1000 * SR), h = new SVF().set(320, 0.7), N = st.n, m = new Float32Array(N);
  for (let i = 0; i < N; i++) m[i] = h.hp((st.L[i] + st.R[i]) * 0.5);
  for (let i = 0; i < N; i++) { const v = m[(i - d + N) % N] * amt; st.L[i] += v; st.R[i] -= v; }
}
// 全体の色あい：いちばん低い所を少しひかえ、高い所を少し持ち上げる
function tilt(st, hi, lo) {
  const a = 1 - Math.exp(-TAU * 2200 / SR), b = 1 - Math.exp(-TAU * 65 / SR);
  for (const x of [st.L, st.R]) { let p = 0, q = 0; for (let i = 0; i < x.length; i++) { p += (x[i] - p) * a; q += (x[i] - q) * b; x[i] += (x[i] - p) * hi - q * lo; } }
}
function warm(st, d) { let pk = 1e-6; for (let i = 0; i < st.n; i++) pk = Math.max(pk, Math.abs(st.L[i]), Math.abs(st.R[i])); const g = d / pk; for (let i = 0; i < st.n; i++) { st.L[i] = Math.tanh(st.L[i] * g); st.R[i] = Math.tanh(st.R[i] * g); } }

// ===================== 曲を組み立てる =====================
const INST = { synth, rhodes, piano, organ, mallet, bell, string, voice };
const VEL = { X: 1, x: 0.85, o: 0.62, '-': 0.34, '~': 0.2 };
// 「0 A4 3, 3 C5+E5 2 .8」のように書いた1小節ぶんを読む：場所・音・長さ・強さ
function parse(bars, total) {
  const out = [];
  for (let b = 0; b < total; b++) {
    const s = bars[b % bars.length]; if (!s) continue;
    for (const x of s.split(',')) { const [p, n, l, v, w] = x.trim().split(/\s+/); if (p === '') continue; out.push({ step: b * 16 + +p, notes: n.split('+').map(midi), len: +l, vel: v ? +v : 0.8, v: w }); }
  }
  return out;
}
function renderSong(song, onStep) {
  seed = 7;
  const BARS = 8, sd = 60 / song.bpm / 4, N = Math.round(BARS * 16 * sd * SR), sw = song.sw || 0;
  const at = s => { const i = Math.floor(s), odd = i % 2; return (s + (odd ? sw : 0)) * sd; };
  const stems = {}, get = k => stems[k] || (stems[k] = new Stem(N)), room = new Room(N, song.room || 0.82, 0.3), kicks = [];
  // ドラム
  for (const [name, d] of Object.entries(song.drums)) {
    const [inst, bars, o = {}] = d, key = o.perc ? 'perc' : 'drums', st = get(key), one = new Stem(N);
    for (let b = 0; b < BARS; b++) {
      const s = bars[b % bars.length]; if (!s) continue;
      for (let i = 0; i < s.length; i++) {
        const v = VEL[s[i]]; if (!v) continue;
        const roll = o.roll && s[i] === 'x' && o.roll.includes(b * 16 + i) ? 3 : 1;
        for (let r = 0; r < roll; r++) {
          const t = at(b * 16 + i) + r * sd / roll + (inst === 'kick' ? 0 : noise() * 0.0022) + (o.late || 0);
          if (inst === 'kick') kicks.push(Math.floor(t * SR));
          D[inst](one, Math.max(0, t), v * (inst === 'kick' ? 1 : 0.94 + rnd() * 0.12) * (o.amp || 1), o);
        }
      }
    }
    if (o.rev) room.send(one, o.rev);
    for (let i = 0; i < N; i++) { st.L[i] += one.L[i]; st.R[i] += one.R[i]; }
    if (onStep) onStep();
  }
  // 音程のあるパート
  for (const p of song.parts) {
    const one = new Stem(N), o = p.o || {}, made = new Map(); let from = null;
    for (const e of parse(p.n, BARS)) {
      const strum = p.strum || 0; let t = at(e.step) + noise() * (p.human == null ? 0.003 : p.human), k = 0;
      for (const m of e.notes) {
        const q = { ...o }; if (e.v) q.v = e.v; if (o.glide) q.from = from == null ? m : from;
        const dur = Math.max(0.03, e.len * sd * (p.gate || 0.92)), key = [m, e.len, e.vel, e.v || '', o.glide ? q.from : '', o.lfo ? e.step % 64 : ''].join();
        let c = made.get(key);
        if (!c) { c = new Stem(Math.ceil((dur + (o.r || 0.3) * 1.3 + 0.9) * SR)); INST[p.i](c, 0, m, dur, e.vel, o.lfo ? { ...q, t0: e.step * sd } : q); made.set(key, c); }
        const g = 0.94 + rnd() * 0.12, i0 = Math.floor(Math.max(0, t + strum * k++) * SR);
        for (let i = 0; i < c.n; i++) { const j = (i0 + i) % N; one.L[j] += c.L[i] * g; one.R[j] += c.R[i] * g; }
        from = m;
      }
    }
    if (p.dly) delayFx(one, p.dly[0] * sd, p.dly[1], p.dly[2]);
    const l = loud(one.L, one.R); scale(one, Math.pow(10, (-20 + (p.db || 0) - l) / 20));      // パートの大きさは自動でそろえる
    const st = get(p.s);
    for (let i = 0; i < N; i++) { st.L[i] += one.L[i]; st.R[i] += one.R[i]; }
    if (p.rev) room.send(one, p.rev);
    if (onStep) onStep();
  }
  // まとめ：ドラムを基準に、ほかの大きさを決める
  const goal = { drums: -14, perc: -23, bass: -17, chord: -20.5, lead: -17.5, vox: -19, ...(song.mix || {}) };
  if (stems.drums) warm(stems.drums, song.warm || 1.3); if (stems.bass) warm(stems.bass, 1.1);
  for (const k in stems) scale(stems[k], Math.pow(10, (goal[k] - loud(stems[k].L, stems[k].R)) / 20));
  for (const [k, a] of Object.entries({ chord: 0.42, lead: 0.26, vox: 0.32, perc: 0.35 })) if (stems[k]) wide(stems[k], a * (song.wide || 1), k === 'lead' ? 9 : k === 'vox' ? 17 : 13);
  const wet = room.run(), rl = loud(wet.L, wet.R); scale(wet, Math.pow(10, ((song.wet || -27) - rl) / 20));
  for (let i = 0; i < N; i++) { const t = stems.lead || stems.chord; t.L[i] += wet.L[i]; t.R[i] += wet.R[i]; }
  for (const k in stems) if (k !== 'drums') duck(stems[k], kicks, (song.duck || 0) * (k === 'bass' ? 1 : k === 'chord' ? 1 : 0.55), Math.min(0.3, sd * 3.4));
  for (const k in stems) tilt(stems[k], song.hi == null ? 0.55 : song.hi, 0.3);
  // 曲どうしの大きさをそろえる（大きい曲ほど良く聞こえてしまうのを防ぐ）
  const L = new Float32Array(N), R = new Float32Array(N); for (const k in stems) for (let i = 0; i < N; i++) { L[i] += stems[k].L[i]; R[i] += stems[k].R[i]; }
  const g = Math.pow(10, ((song.level || -15) - loud(L, R)) / 20);
  for (const k in stems) scale(stems[k], g);
  return { stems, n: N, sd, kicks };
}
root.DSP = { INST, D, wide, tilt, warm, clamp01: v => clamp(v, 0, 1), SR, SVF, Stem, Room, midi, hz, parse, renderSong, loud, scale, duck, delayFx, clamp, at: (song, s) => { const i = Math.floor(s); return (s + (i % 2 ? song.sw || 0 : 0)) * 60 / song.bpm / 4; } };
})(typeof self !== 'undefined' ? self : globalThis);
