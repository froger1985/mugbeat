// 声の加工「ロボ」：録った声の“口の動き”（高さの帯ごとの強さ）だけを取り出し、曲の和音で鳴らした電子音にかぶせる
(root => {
'use strict';
const TAU = Math.PI * 2, BANDS = 40, LOW = 110, HIGH = 9500, HOP = 32, NEAR = 4, BREATH = 4;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// 山形のフィルタ（決まった高さの帯だけ通す）と、低い音を切るフィルタ
function bandpass(f, q, sr) { const w = TAU * Math.min(f, sr * 0.45) / sr, a = Math.sin(w) / (2 * q), n = 1 + a; return [a / n, 0, -a / n, -2 * Math.cos(w) / n, (1 - a) / n]; }
function highpass(f, q, sr) { const w = TAU * f / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w), n = 1 + a; return [(1 + c) / 2 / n, -(1 + c) / n, (1 + c) / 2 / n, -2 * c / n, (1 - a) / n]; }
function run(x, [b0, b1, b2, a1, a2], out = new Float32Array(x.length)) {
  let z1 = 0, z2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + z1; z1 = b1 * v - a1 * y + z2; z2 = b2 * v - a2 * y; out[i] = y; } return out;
}
const ratio = Math.pow(HIGH / LOW, 1 / (BANDS - 1)), Q = 1 / (Math.sqrt(ratio) - 1 / Math.sqrt(ratio)) * 0.72, freqs = Array.from({ length: BANDS }, (_, i) => LOW * Math.pow(ratio, i));
// 強さの移り変わり（HOPごとに1つ）
function envelope(x, sr, cut) {
  const k = 1 - Math.exp(-TAU * cut / sr), out = new Float32Array(Math.ceil(x.length / HOP) + 2); let a = 0, b = 0;
  for (let i = 0; i < x.length; i++) { a += (Math.abs(x[i]) - a) * k; b += (a - b) * k; if (i % HOP === 0) out[i / HOP] = b; }
  for (let i = Math.ceil(x.length / HOP); i < out.length; i++) out[i] = out[i - 1]; return out;
}

// 声を調べる（1回だけ）
function analyze(voice, sr) {
  const tail = Math.floor(sr * 0.06), x = new Float32Array(voice.length + tail); x.set(voice); run(x, highpass(90, 0.7, sr), x);
  // 小さい所を持ち上げて聞き取りやすくする。雑音だけの所は上げない
  const all = envelope(x, sr, 18); let top = 1e-6; for (const v of all) if (v > top) top = v;
  for (let i = 0; i < x.length; i++) { const e = all[Math.floor(i / HOP)] / top; x[i] *= Math.min(4, Math.pow(Math.max(e, 1e-4), -0.45)) * smooth(0.012, 0.035, e); }
  const tmp = new Float32Array(x.length), env = freqs.map(f => { const c = bandpass(f, Q, sr); run(x, c, tmp); run(tmp, c, tmp); return envelope(tmp, sr, f < 350 ? 28 : 42); });
  // サ行・タ行などの“息の音”は、本物の声の高い所をそのまま使う（言葉が聞き取りやすい）
  const air = run(run(x, highpass(3200, 0.6, sr)), highpass(3200, 0.6, sr)), hf = envelope(air, sr, 45), lf = envelope(run(x, bandpass(500, 0.6, sr)), sr, 45), un = new Float32Array(hf.length);
  for (let i = 0; i < un.length; i++) un[i] = smooth(0.35, 1.1, hf[i] / (lf[i] + top * 0.01));
  return { env, air, un, n: x.length, sr };
}

// もとになる電子音：のこぎり波を少しずつずらして重ねる
function saw(out, f, sr, amp, phase) {
  const d = f / sr; let p = phase; for (let i = 0; i < out.length; i++) { let v = 2 * p - 1; if (p < d) { const t = p / d; v -= t + t - t * t - 1; } else if (p > 1 - d) { const t = (p - 1) / d; v -= t * t + t + t + 1; } out[i] += v * amp; p += d; if (p >= 1) p -= 1; }
}
const DETUNE = [[-7, 1, 9], [-10, -1, 6]];
// notes: [[高さ, 強さ], …]　wide なら左右でずらして広がりを出す
function render(an, notes, wide) {
  const { env, air, un, n, sr } = an, side = wide ? [0, 1] : [0];
  const outs = side.map(ch => {
    const power = Math.sqrt(notes.reduce((s, x) => s + x[1] * x[1], 0)), car = new Float32Array(n), a = new Float32Array(n), out = new Float32Array(n);
    notes.forEach(([m, amp], j) => DETUNE[ch].forEach((c, k) => saw(car, hz(m) * Math.pow(2, c / 1200), sr, amp, ((j * 3 + k) * 0.381966 + ch * 0.27) % 1)));
    let z = 0, seed = 7 + ch * 99; for (let i = 0; i < n; i++) { seed = seed * 16807 % 2147483647; z += ((seed / 1073741823 - 1) - z) * 0.03; car[i] += z * BREATH * power; }      // うすく息の音を混ぜる（音程がないので、和音をにごさずに言葉がはっきりする）
    const parts = freqs.map(f => { const c = bandpass(f, Q, sr); run(car, c, a); const y = new Float32Array(n); run(a, c, y); let q = 0; for (let i = 0; i < n; i += 4) q += y[i] * y[i]; return [y, q / (n / 4)]; }), near = b => { let s = 0, k = 0; for (let i = Math.max(0, b - NEAR); i <= Math.min(BANDS - 1, b + NEAR); i++) { s += parts[i][1]; k++; } return Math.sqrt(s / k) || 1; };      // 電子音の強さは、となりの帯もならして見る（音のない帯を持ち上げない）
    parts.forEach(([y], b) => {
      const g = 1 / near(b), e = env[b], hi = freqs[b] > 2500 ? 0.75 : 0;
      for (let i = 0; i < n; i++) { const h = i / HOP | 0, t = (i % HOP) / HOP; out[i] += y[i] * g * (e[h] + (e[h + 1] - e[h]) * t) * (1 - hi * un[h]); }
    });
    for (let i = 0; i < n; i++) { const h = i / HOP | 0; out[i] = out[i] * 1.2 + air[i] * (0.18 + 0.82 * un[h]); }
    return out;
  });
  // 大きさをそろえて、軽くひずませて前に出す。終わりはなめらかに消す
  const w = Math.min(n, Math.floor(sr * 0.12)); let q = 0, best = 1e-9; const o = outs[0]; for (let i = 0; i < n; i++) { q += o[i] * o[i] - (i >= w ? o[i - w] * o[i - w] : 0); if (i >= w - 1 && q > best) best = q; }
  const g = 0.3 / Math.sqrt(best / w), fade = Math.floor(sr * 0.03); for (const x of outs) for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * g * 1.3) / 1.12 * Math.min(1, i / (sr * 0.002), (n - i) / fade);
  return outs;
}
// 和音の名前 → 鳴らす高さ：まん中に3つ、下に土台、上にうすく1つ重ねる
function voicing(name) {
  const r = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[name[0]], tri = [r, r + (name[1] === 'm' ? 3 : 4), r + 7].map(x => x % 12), out = [];
  for (let m = 52; m < 64; m++) if (tri.includes(m % 12)) out.push([m, 1]); for (let m = 41; m < 53; m++) if (m % 12 === r) out.push([m, 0.9]); for (let m = 64; m < 76; m++) if (m % 12 === tri[2]) out.push([m, 0.45]); return out;
}
root.ROBO = { analyze, render, voicing, chord: (an, name) => render(an, voicing(name), true), tone: (an, m) => render(an, [[m, 1], m < 48 ? [m + 12, 0.5] : [m - 12, 0.6]], false)[0] };
})(typeof self !== 'undefined' ? self : globalThis);
