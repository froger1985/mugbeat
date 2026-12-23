// 曲調のプリセット（音とパターン）。音はぜんぶ計算で作る。パターンはMugbeat用に作ったもの。
(root => {
'use strict';

// ===================== 音を作る =====================
const highpass = (fc, sr) => {
  const rc = 1 / (2 * Math.PI * fc), a = rc / (rc + 1 / sr);
  let px = 0, py = 0;
  return x => { const y = a * (py + x - px); px = x; py = y; return y; };
};
const WAVES = {                              // 倍音 h（1から）の強さ
  saw: h => 1 / h,
  square: h => (h % 2 ? 1 / h : 0),
  round: h => [1, 0.7, 0.45, 0.28, 0.16, 0.09, 0.05][h - 1] || 0,
  organ: h => ({ 1: 1, 2: 0.7, 3: 0.35, 4: 0.35, 6: 0.15, 8: 0.12 })[h] || 0,
  bell: h => ({ 1: 1, 2: 0.25, 4: 0.3, 7: 0.1 })[h] || 0,
};

// 音程のある音。くり返しの長さの中に波がぴったり入る高さにして、つなぎ目が出ないようにする
function tone(o, sr) {
  const cycles = o.cycles || 32, det = o.detune || [0];
  const loop = Math.round(cycles * sr / o.f), start = Math.floor(sr * 0.6), len = start + loop;
  const out = new Float32Array(len), table = new Float32Array(loop);
  const nh = Math.min(o.n || 10, Math.floor(sr * 0.4 / (o.f * 1.05)));
  const wave = WAVES[o.wave];
  // 明るい部分（高い倍音）は頭だけ強くする
  const bright = new Float32Array(loop);
  for (let h = 1; h <= nh; h++) {
    const a = wave(h);
    if (!a) continue;
    const keep = 1 / (1 + (h - 1) * (o.dull || 0));
    det.forEach((d, k) => {
      const w = 2 * Math.PI * (cycles + d) * h / loop, ph = k * 1.7;
      for (let i = 0; i < loop; i++) {
        const v = a * Math.sin(w * i + ph);
        table[i] += v * keep; bright[i] += v * (1 - keep);
      }
    });
  }
  for (let i = 0; i < len; i++) {
    const t = i / sr, j = i % loop;
    const env = o.sus + (1 - o.sus) * Math.exp(-t / o.dec);
    out[i] = (table[j] + bright[j] * Math.exp(-t / 0.09)) * env * Math.min(1, t / (o.att || 0.004));
  }
  return { data: out, loopStart: start / sr, loopEnd: len / sr };
}

function kick(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len));
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    ph += 2 * Math.PI * (o.f1 + (o.f0 - o.f1) * Math.exp(-t / o.fd)) / sr;
    const v = Math.sin(ph) * Math.exp(-t / o.dec) + (o.click || 0) * (Math.random() * 2 - 1) * Math.exp(-t / 0.003);
    out[i] = o.drive ? Math.tanh(v * o.drive) : v;
  }
  return { data: out };
}
function snare(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len)), h = highpass(o.hp, sr);
  let held = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    if (!o.hold || i % o.hold === 0) held = Math.random() * 2 - 1;
    let env = Math.exp(-t / o.dec);
    if (o.clap) env = t < 0.024 ? Math.exp(-(t % 0.012) / 0.004) : Math.exp(-(t - 0.024) / o.dec);   // 手拍子：3回はじける
    const tri = 2 * Math.abs(2 * ((t * 190) % 1) - 1) - 1;
    out[i] = h(held) * env + tri * (o.tone || 0) * Math.exp(-t / 0.03);
  }
  return { data: out };
}
function hat(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len)), a = highpass(o.hp, sr), b = highpass(o.hp, sr);
  let held = 0;
  for (let i = 0; i < out.length; i++) {
    if (!o.hold || i % o.hold === 0) held = Math.random() * 2 - 1;
    out[i] = b(a(held)) * Math.exp(-i / sr / o.dec);
  }
  return { data: out };
}
const MAKERS = { kick, snare, hat, bass: tone, melody: tone };

function renderSound(role, o, sr) {
  const r = MAKERS[role](o, sr), d = r.data, n = d.length;
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
  const g = o.level / (pk || 1), fade = Math.floor(sr * 0.005);
  for (let i = 0; i < n; i++) d[i] *= g * (r.loopEnd || i < n - fade ? 1 : (n - i) / fade);
  return r;
}

// ===================== パターン =====================
// 1ループ＝32マス。高さは鍵盤と同じ：0ド 2レ 4ミ 7ソ 9ラ 12ド 14レ 16ミ
const hits = (...a) => a.map(pos => ({ pos }));
const every = (n, from = 0) => hits(...Array.from({ length: Math.ceil((32 - from) / n) }, (_, i) => from + i * n));
const notes = (...a) => a.flatMap(([pos, note, len]) => [].concat(note).map(k => ({ pos, note: k, len })));
const C2 = 65.406, C3 = 130.813, C4 = 261.626, C5 = 523.251;

const GENRES = [
  {
    id: 'hiphop', name: 'ヒップホップ', short: 'ヒップ', about: 'ゆったり、少しはねる', tempo: 90, swing: 0.2,
    sound: {
      kick: { f0: 160, f1: 48, fd: 0.04, dec: 0.12, len: 0.5, click: 0.15, level: 0.9 },
      snare: { hp: 1300, dec: 0.045, tone: 0.8, len: 0.3, level: 0.6 },
      hat: { hp: 7000, dec: 0.012, len: 0.1, level: 0.25 },
      bass: { f: C2, wave: 'round', n: 7, sus: 0.7, dec: 0.1, dull: 0.1, level: 0.55 },
      melody: { f: C4, wave: 'bell', n: 7, sus: 0.3, dec: 0.12, cycles: 128, detune: [-1, 0, 1], level: 0.4 },
    },
    fx: { melody: { hibiki: 0.3, yoin: 0.6 }, bass: { yoin: 0.15 }, snare: { hibiki: 0.15 } },
    kick: hits(0, 7, 10, 16, 23, 26), snare: hits(4, 12, 20, 28), hat: every(2),
    bass: notes([0, 0, 4], [7, 0, 2], [10, 7, 3], [16, 9, 4], [23, 9, 2], [26, 7, 4]),
    melody: notes([2, 16, 3], [6, 14, 2], [9, 12, 4], [18, 12, 3], [22, 14, 2], [25, 9, 5]),
  },
  {
    id: 'house', name: 'ハウス', short: 'ハウス', about: 'ドン・ドンと一定。ベースが裏ではねる', tempo: 124, swing: 0.1,
    sound: {
      kick: { f0: 190, f1: 50, fd: 0.03, dec: 0.1, len: 0.4, click: 0.2, level: 0.9 },
      snare: { hp: 900, dec: 0.05, clap: true, len: 0.3, level: 0.5 },
      hat: { hp: 6500, dec: 0.045, len: 0.25, level: 0.28 },
      bass: { f: C2, wave: 'saw', n: 12, sus: 0.55, dec: 0.08, dull: 0.35, level: 0.5 },
      melody: { f: C4, wave: 'organ', n: 8, sus: 0.6, dec: 0.08, level: 0.24 },
    },
    fx: { melody: { hibiki: 0.25, yoin: 0.1 }, bass: { yoin: 0.08 }, snare: { hibiki: 0.15 } },
    kick: every(4), snare: hits(4, 12, 20, 28), hat: every(4, 2),
    bass: notes([2, 0, 2], [6, 0, 1], [7, 12, 1], [10, 0, 2], [14, 7, 2], [18, 9, 2], [22, 9, 1], [23, 7, 1], [26, 9, 2], [30, 7, 2]),
    melody: notes([0, [4, 7, 12], 2], [3, [4, 7, 12], 1], [6, [4, 7, 12], 1], [11, [4, 7, 12], 2],
      [16, [4, 9, 12], 2], [19, [4, 9, 12], 1], [22, [4, 9, 12], 1], [27, [2, 7, 14], 2]),
  },
  {
    id: 'edm', name: 'EDM', short: 'EDM', about: '派手で明るい、歌いたくなるメロディ', tempo: 128, swing: 0,
    sound: {
      kick: { f0: 260, f1: 48, fd: 0.028, dec: 0.13, len: 0.45, click: 0.3, drive: 1.8, level: 0.68 },
      snare: { hp: 1000, dec: 0.08, clap: true, tone: 0.4, len: 0.4, level: 0.48 },
      hat: { hp: 7500, dec: 0.05, len: 0.25, level: 0.25 },
      bass: { f: C2, wave: 'saw', n: 14, sus: 0.8, dec: 0.1, dull: 0.2, level: 0.32 },
      melody: { f: C4, wave: 'saw', n: 14, sus: 0.8, dec: 0.15, cycles: 90, detune: [-1, 0, 1], dull: 0.05, level: 0.3 },
    },
    fx: { melody: { hibiki: 0.35, yoin: 0.2 }, bass: { yoin: 0.08 }, snare: { hibiki: 0.3 } },
    kick: every(4), snare: hits(4, 12, 20, 28), hat: every(4, 2),
    bass: notes([2, 0, 2], [6, 0, 2], [10, 7, 2], [14, 7, 2], [18, 9, 2], [22, 9, 2], [26, 4, 2], [30, 4, 2]),
    melody: notes([0, 16, 3], [3, 14, 3], [6, 12, 2], [8, 14, 3], [11, 7, 3], [14, 9, 2],
      [16, 12, 3], [19, 9, 3], [22, 7, 2], [24, 9, 2], [26, 7, 2], [28, 4, 4]),
  },
  {
    id: 'dnb', name: 'ドラムンベース', short: 'ドラムン', about: '細かく速いドラムに、長く太いベース', tempo: 174, swing: 0,
    sound: {
      kick: { f0: 200, f1: 55, fd: 0.025, dec: 0.07, len: 0.3, click: 0.3, drive: 1.5, level: 0.85 },
      snare: { hp: 1100, dec: 0.05, tone: 1, len: 0.3, level: 0.7 },
      hat: { hp: 8000, dec: 0.01, len: 0.08, level: 0.24 },
      bass: { f: C2, wave: 'saw', n: 14, sus: 0.9, dec: 0.1, cycles: 64, detune: [-1, 0, 1], dull: 0.3, level: 0.55 },
      melody: { f: C4, wave: 'round', n: 6, sus: 0.8, dec: 0.2, att: 0.03, cycles: 80, detune: [-1, 0, 1], level: 0.32 },
    },
    fx: { melody: { hibiki: 0.6, yoin: 0.8 }, bass: { yoin: 0.12 }, snare: { hibiki: 0.12 } },
    kick: hits(0, 10, 16, 26), snare: hits(4, 7, 12, 20, 23, 28, 31), hat: every(2),
    bass: notes([0, 9, 9], [10, 0, 5], [16, 7, 9], [26, 4, 5]),
    melody: notes([0, 12, 6], [6, 16, 4], [12, 14, 4], [16, 14, 6], [22, 9, 4], [28, 7, 4]),
  },
  {
    id: 'reggaeton', name: 'レゲトン', short: 'レゲトン', about: '踊りたくなる「ドン・ッタ・ドッタ」', tempo: 95, swing: 0,
    sound: {
      kick: { f0: 170, f1: 52, fd: 0.035, dec: 0.12, len: 0.4, click: 0.1, level: 0.9 },
      snare: { hp: 1500, dec: 0.035, tone: 0.9, len: 0.2, level: 0.55 },
      hat: { hp: 7500, dec: 0.012, len: 0.1, level: 0.2 },
      bass: { f: C2, wave: 'round', n: 7, sus: 0.6, dec: 0.15, level: 0.6 },
      melody: { f: C4, wave: 'bell', n: 7, sus: 0.12, dec: 0.1, dull: 0.1, level: 0.42 },
    },
    fx: { melody: { hibiki: 0.3, yoin: 0.35 }, bass: { yoin: 0.15 } },
    kick: every(4), snare: hits(3, 6, 11, 14, 19, 22, 27, 30), hat: every(2),
    bass: notes([0, 0, 3], [6, 0, 2], [8, 0, 3], [14, 7, 2], [16, 9, 3], [22, 9, 2], [24, 7, 3], [30, 7, 2]),
    melody: notes([0, 12, 1], [3, 12, 2], [6, 14, 2], [8, 16, 3], [12, 14, 2], [14, 12, 2],
      [16, 9, 1], [19, 9, 2], [22, 12, 2], [24, 14, 3], [28, 7, 3]),
  },
  {
    id: 'piko', name: 'ピコピコ', short: 'ピコピコ', about: 'ゲーム機みたいな音', tempo: 150, swing: 0,
    sound: {
      kick: { f0: 420, f1: 60, fd: 0.03, dec: 0.06, len: 0.2, drive: 3, level: 0.65 },
      snare: { hp: 500, dec: 0.045, hold: 7, len: 0.2, level: 0.42 },
      hat: { hp: 5000, dec: 0.01, hold: 3, len: 0.06, level: 0.18 },
      bass: { f: C3, wave: 'square', n: 15, sus: 0.8, dec: 0.1, level: 0.3 },
      melody: { f: C5, wave: 'square', n: 17, sus: 0.7, dec: 0.1, level: 0.26 },
    },
    fx: { melody: { hibiki: 0.08, yoin: 0.05 }, bass: { yoin: 0.05 } },
    kick: hits(0, 6, 8, 16, 22, 24), snare: hits(4, 12, 20, 28), hat: every(2),
    bass: notes([0, 0, 1], [2, 12, 1], [4, 0, 1], [6, 12, 1], [8, 0, 1], [10, 12, 1], [12, 0, 1], [14, 12, 1],
      [16, 9, 1], [18, 9, 1], [20, 9, 1], [22, 9, 1], [24, 7, 1], [26, 7, 1], [28, 7, 1], [30, 7, 1]),
    melody: notes([0, 7, 1], [1, 12, 1], [2, 16, 2], [5, 14, 1], [6, 12, 2], [9, 9, 1], [10, 12, 2], [13, 14, 2],
      [16, 12, 1], [17, 14, 1], [18, 16, 2], [21, 12, 1], [22, 9, 2], [25, 7, 1], [26, 9, 1], [27, 12, 1], [28, 14, 3]),
  },
];

// ===================== 高さを測る =====================
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, cs = new Float64Array(h), sn = new Float64Array(h);
    for (let k = 0; k < h; k++) { cs[k] = Math.cos(2 * Math.PI * k / len); sn[k] = -Math.sin(2 * Math.PI * k / len); }
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h, x = re[b] * cs[k] - im[b] * sn[k], y = re[b] * sn[k] + im[b] * cs[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}

// 録った音の高さ（Hz）。はっきりしないときは null
function detectPitch(data, sr) {
  let top = 0, at = 0;
  for (let i = 0; i < data.length; i++) { const a = Math.abs(data[i]); if (a > top) { top = a; at = i; } }
  const from = Math.min(at + Math.floor(sr * 0.015), data.length >> 1);        // 「カチッ」という頭はさける
  const W = Math.min(16384, data.length - from);
  if (W < sr * 0.03) return null;
  const N = 65536, re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < W; i++) re[i] = data[from + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / W));
  const win = re.slice(0, W);
  fft(re, im);
  const half = N / 2, pw = new Float64Array(half);
  for (let k = 0; k < half; k++) pw[k] = re[k] * re[k] + im[k] * im[k];
  const bin = f => Math.round(f * N / sr), lo = bin(55), hi = Math.min(half - 2, bin(6000));
  let total = 0, best = lo;
  for (let k = lo; k < half; k++) total += pw[k];
  for (let k = lo; k <= hi; k++) if (pw[k] > pw[best]) best = k;
  const peakNear = (f, w) => {
    let b = Math.max(1, bin(f * (1 - w))); const e = Math.min(half - 2, bin(f * (1 + w)));
    for (let k = b; k <= e; k++) if (pw[k] > pw[b]) b = k;
    const l = Math.log(pw[b - 1] + 1e-30), c = Math.log(pw[b] + 1e-30), r = Math.log(pw[b + 1] + 1e-30);
    const d = (l - r) / (2 * (l - 2 * c + r) || 1);
    return { f: (b + Math.max(-1, Math.min(1, d))) * sr / N, p: pw[b] };
  };
  // 声のように倍音がそろった音は、波のくり返しから土台の高さを見つける
  const ar = new Float64Array(N), ai = new Float64Array(N);
  for (let k = 0; k < N; k++) ar[k] = re[k] * re[k] + im[k] * im[k];
  fft(ar, ai);
  const e2 = new Float64Array(W + 1);
  for (let i = 0; i < W; i++) e2[i + 1] = e2[i] + win[i] * win[i];
  const maxLag = Math.min(Math.floor(sr / 55), W >> 1), nsdf = new Float64Array(maxLag + 1);
  for (let t = 0; t <= maxLag; t++) nsdf[t] = 2 * (ar[t] / N) / (e2[W - t] + e2[W] - e2[t] || 1);
  let t = 1; while (t < maxLag && nsdf[t] > 0) t++;
  const peaks = [];
  for (let k = Math.max(t, Math.floor(sr / 6000)); k < maxLag; k++) if (nsdf[k] > nsdf[k - 1] && nsdf[k] >= nsdf[k + 1] && nsdf[k] > 0) peaks.push(k);
  const mx = peaks.reduce((m, k) => Math.max(m, nsdf[k]), 0);
  if (mx > 0.85) {
    const k = peaks.find(k => nsdf[k] >= mx * 0.93), d = (nsdf[k - 1] - nsdf[k + 1]) / (2 * (nsdf[k - 1] - 2 * nsdf[k] + nsdf[k + 1]) || 1);
    const f = sr / (k + d), r = peakNear(f, 0.03);
    if (r.p > pw[best] * 0.003) return r.f;
    // 土台の高さがほとんど鳴っていないときは、倍音がきれいに並んでいる場合だけ信じる
    const inLine = [2, 3, 4, 5, 6].filter(h => { const q = peakNear(f * h, 0.03); return q.p > pw[best] * 0.003 && Math.abs(q.f / (f * h) - 1) < 0.006; });
    if (inLine.length >= 3) return f;
  }
  // マグカップのように複雑な音は、いちばん強く響く高さを使う
  const f = best * sr / N;
  let near = 0; for (let k = bin(f * 0.97); k <= Math.min(half - 1, bin(f * 1.03)); k++) near += pw[k];
  return near / total > 0.25 ? peakNear(f, 0.01).f : null;
}

root.MUG = { GENRES, ROLES: ['kick', 'snare', 'hat', 'bass', 'melody'], renderSound, detectPitch };
})(typeof window !== 'undefined' ? window : globalThis);
