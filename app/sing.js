// 声の加工「うたう」：録った声を音節に分け、口の形（声らしさ）はそのままに、高さと長さだけを変える。裏の役（voice-worker.js）の中で動く
(root => {
'use strict';
const hz = m => 440 * Math.pow(2, (m - 69) / 12), midi = f => 69 + 12 * Math.log2(f / 440), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), med = a => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const HOP = 0.005;
// 高さを5ミリ秒ごとに調べる（YIN という方法）。高さのない所は0
function pitchTrack(x, sr) {
  const D = Math.max(1, Math.round(sr / 12000)), r = sr / D, n = Math.floor(x.length / D), y = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < D; k++) s += x[i * D + k]; y[i] = s / D; }
  const lo = Math.floor(r / 600), hi = Math.floor(r / 75), W = Math.floor(r * 0.022), F = Math.floor(x.length / sr / HOP), f0 = new Float32Array(F), en = new Float32Array(F); let top = 0;
  for (let k = 0; k < F; k++) {
    const c = Math.floor(k * HOP * r), a = c - ((W + hi) >> 1), at = i => i >= 0 && i < n ? y[i] : 0; let e = 0; for (let i = -W >> 1; i < W >> 1; i++) e += at(c + i) ** 2; en[k] = Math.sqrt(e / W); top = Math.max(top, en[k]);
    const d = new Float32Array(hi + 2); for (let l = 1; l <= hi + 1; l++) { let s = 0; for (let i = 0; i < W; i++) { const v = at(a + i) - at(a + i + l); s += v * v; } d[l] = s; }
    let sum = 0, best = 0, bv = 1; const q = new Float32Array(hi + 2); q[0] = 1; for (let l = 1; l <= hi + 1; l++) { sum += d[l]; q[l] = d[l] * l / (sum || 1); }
    for (let l = lo; l <= hi; l++) if (q[l] < 0.15 && q[l] <= q[l + 1]) { best = l; bv = q[l]; break; } if (!best) for (let l = lo; l <= hi; l++) if (q[l] < bv) { bv = q[l]; best = l; }
    if (bv < 0.32 && best > 1) { const p = q[best - 1], z = q[best + 1], o = (p - z) / (2 * (p - 2 * q[best] + z) || 1); f0[k] = r / (best + clamp(o, -0.5, 0.5)); }
  }
  for (let k = 0; k < F; k++) if (en[k] < top * 0.03) f0[k] = 0;
  const v = [...f0].filter(Boolean), m = v.length ? med(v) : 0; for (let k = 0; k < F; k++) if (f0[k]) { while (f0[k] > m * 1.75) f0[k] /= 2; while (f0[k] < m / 1.75) f0[k] *= 2; }      // 1オクターブの読みちがいを直す
  const g = Float32Array.from(f0); for (let k = 2; k < F - 2; k++) if (f0[k]) { const w = [f0[k - 2], f0[k - 1], f0[k], f0[k + 1], f0[k + 2]].filter(Boolean); g[k] = w.length >= 3 ? med(w) : 0; }
  for (let k = 0; k < F;) { if (!g[k]) { k++; continue; } let e = k; while (e < F && g[e]) e++; if (e - k < 5) g.fill(0, k, e); k = e; }
  return { f0: g, en, top, med: m };
}
// 声の1ふるえごとの印。となりの1ふるえと、いちばん形が合う所をたどる
function marks(x, sr, P) {
  const out = [], { f0, en } = P, F = f0.length, per = p => sr / (f0[clamp(Math.round(p / sr / HOP), 0, F - 1)] || 0);
  for (let k = 0; k < F;) {
    if (!f0[k]) { k++; continue; } let e = k; while (e < F && f0[e]) e++; const a = Math.floor(k * HOP * sr), b = Math.min(x.length - 1, Math.floor(e * HOP * sr)); let c = k; for (let i = k; i < e; i++) if (en[i] > en[c]) c = i;
    const T0 = Math.floor(per(c * HOP * sr)), z = Math.floor(c * HOP * sr); let p0 = z; for (let i = Math.max(a, z - T0); i < Math.min(b, z + T0); i++) if (Math.abs(x[i]) > Math.abs(x[p0])) p0 = i;
    const run = [p0], step = dir => { let p = p0; for (;;) { const T = per(p + dir * 40); if (!isFinite(T)) break; const g = p + dir * T; if (g < a || g > b) break; let best = -2, bp = g; const R = Math.ceil(T * 0.12), H = T >> 1; for (let o = -R; o <= R; o++) { const q = Math.round(g + o); let xy = 0, xx = 1e-9, yy = 1e-9; for (let i = -H; i < H; i += 2) { const u = x[p + i] || 0, v = x[q + i] || 0; xy += u * v; xx += u * u; yy += v * v; } const s = xy / Math.sqrt(xx * yy) - 0.03 * Math.abs(o) / R; if (s > best) { best = s; bp = q; } } p = bp; dir > 0 ? run.push(p) : run.unshift(p); } }; step(1); step(-1);
    for (const p of run) if (!out.length || p > out[out.length - 1].p + 20) out.push({ p, T: per(p) || T0 }); k = e;
  }
  return out;
}
// 音節に分ける：息の音（子音）の頭から、つぎの子音の前まで。母音のまん中（のばす所）も決める
function syllables(x, sr, P) {
  const { f0, en, top } = P, F = f0.length, B = [300, 800, 1800, 3500].map(f => 1 - Math.exp(-2 * Math.PI * f / sr)), l = [0, 0, 0, 0], E = Array.from({ length: 5 }, () => new Float32Array(F));
  for (let i = 0; i < x.length; i++) { const k = i / sr / HOP | 0; if (k >= F) break; for (let j = 0; j < 4; j++) l[j] += (x[i] - l[j]) * B[j]; const v = [l[0], l[1] - l[0], l[2] - l[1], l[3] - l[2], x[i] - l[3]]; for (let j = 0; j < 5; j++) E[j][k] += v[j] * v[j]; }
  const soft = (a, w) => a.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - w); k <= Math.min(F - 1, i + w); k++) { s += a[k]; m++; } return s / m; }), L = E.map(a => soft(a, 2).map(v => Math.log10(v + top * top * sr * HOP * 1e-4)));
  const mean = L[0].map((_, i) => (L[0][i] + L[1][i] + L[2][i] + L[3][i] + L[4][i]) / 5), nov = new Float32Array(F), G = 5; for (let i = G; i < F - G; i++) { let s = 0; for (const a of L) s += Math.abs((a[i + G] - mean[i + G]) - (a[i - G] - mean[i - G])); const up = Math.max(0, en[i + G] - en[i - G]) / top; nov[i] = s + up * 2.2; }      // 口の形の変わり方と、大きくなり方
  const cand = []; let pk = 0; for (const v of nov) pk = Math.max(pk, v); for (let i = 6; i < F - 6; i++) { let ok = nov[i] > Math.max(1.15, pk * 0.24); for (let k = i - 9; ok && k <= i + 9; k++) if (nov[k] > nov[i] || nov[k] === nov[i] && k < i) ok = false; if (ok) cand.push(i); }
  let cut = [0]; for (const i of cand.sort((a, b) => nov[b] - nov[a])) if (cut.every(c => Math.abs(c - i) >= 14) && F - i > 12 && cut.length < 12) cut.push(i); cut.sort((a, b) => a - b);
  let seg = cut.map((c, i) => [c, cut[i + 1] ?? F]);
  const core = ([a, b]) => { let c = -1; for (let k = a; k < b; k++) if (f0[k] && (c < 0 || en[k] > en[c])) c = k; return c; }, long = ([a, b]) => { let n = 0; for (let k = a; k < b; k++) if (f0[k] && en[k] > top * 0.12) n++; return n; };
  for (let i = 0; i < seg.length;) { if (long(seg[i]) >= 8 || seg.length === 1) { i++; continue; } if (i + 1 < seg.length) { seg[i + 1][0] = seg[i][0]; seg.splice(i, 1); } else { seg[i - 1][1] = seg[i][1]; seg.splice(i, 1); } }      // 母音のないかけらは、つぎの音節の子音にする
  return seg.map(([a, b]) => {
    let mx = 0; for (let k = a; k < b; k++) if (f0[k]) mx = Math.max(mx, en[k]); if (!mx) return { a, b, on: a, h0: a, h1: b, voiced: false };
    const pk = core([a, b]); let on = pk; while (on > a && f0[on - 1]) on--;                                   // 母音の始まり
    let c = pk, bs = 1e9; for (let k = Math.min(on + 5, pk); k < b - 2; k++) if (f0[k] && en[k] > mx * 0.6) { const v = nov[k] - en[k] / mx * 0.8; if (v < bs) { bs = v; c = k; } }      // いちばん落ち着いている所
    let h0 = c, h1 = c; const ok = (k, lim) => k > on + 3 && k < b - 2 && f0[k] && en[k] > mx * 0.45 && nov[k] < lim; for (const lim of [1.0, 3]) while (h1 - h0 < (lim > 1 ? 9 : 22)) { const l = ok(h0 - 1, lim), r = ok(h1 + 1, lim); if (!l && !r) break; if (r && (!l || nov[h1 + 1] <= nov[h0 - 1])) h1++; else h0--; }
    while (h1 - h0 < 5 && (f0[h0 - 1] && h0 - 1 > a || f0[h1 + 1] && h1 + 1 < b)) { if (f0[h1 + 1] && h1 + 1 < b) h1++; if (f0[h0 - 1] && h0 - 1 > a) h0--; }
    let e = b; while (e > h1 + 1 && en[e - 1] < mx * 0.16) e--;                                                // 声の終わり（消えかけの所は入れない）
    return { a, b, e, on, h0, h1, voiced: true, f: med([...f0.slice(on, b)].filter(Boolean)) }; });
}
function analyze(x, sr) { const P = pitchTrack(x, sr), M = marks(x, sr, P); return { x, sr, ...P, marks: M, syl: syllables(x, sr, P) }; }

// 出す時間 → 元の声のどこを読むか、と、その時の高さを決めて、1ふるえずつ置き直す
//  parts: [{ from, to（元の声の秒）, dur（出す長さ）, hold（のばす） }]　pitch: 出す時間（秒）→ 高さ（Hz）
function put(an, parts, pitch, o = {}) {
  const { x, sr, marks: M, f0 } = an, total = parts.reduce((s, p) => s + p.dur, 0), N = Math.ceil((total + 0.03) * sr), out = new Float32Array(N + 4096), form = o.form || 1;
  const src = t => { for (const p of parts) { if (t < p.dur || p === parts[parts.length - 1]) { const u = clamp(t / p.dur, 0, 1), w = p.to - p.from; if (!p.hold) return p.from + w * u; const n = t / Math.max(0.02, w), f = n % 2; return p.from + w * (f < 1 ? f : 2 - f); } t -= p.dur; } };      // のばす所は、行ったり来たり
  const near = s => { let a = 0, b = M.length - 1; while (a < b) { const m = (a + b) >> 1; if (M[m].p < s) a = m + 1; else b = m; } return a > 0 && Math.abs(M[a - 1].p - s) < Math.abs(M[a].p - s) ? a - 1 : a; };
  let t = 0, jit = 7; const rnd = () => (jit = jit * 16807 % 2147483647) / 2147483647 - 0.5;
  while (t < total) {
    const s = src(t), k = clamp(Math.round(s / HOP), 0, f0.length - 1);
    if (f0[k] && M.length) {
      const f = pitch(t), Ts = sr / f, m = M[near(s * sr + rnd() * M[0].T * 0.8)], Ta = m.T, H = Math.floor(Math.min(Ta * 1.0, Ts * 2.2) / form), g = Math.min(1.3, Math.sqrt(Ts / Ta)), c = t * sr, c0 = Math.round(c), fr = c - c0;
      for (let i = -H; i <= H; i++) { const j = c0 + i; if (j < 0 || j >= out.length) continue; const q = m.p + (i - fr) * form, a = Math.floor(q), r = q - a, v = (x[a] || 0) * (1 - r) + (x[a + 1] || 0) * r; out[j] += v * g * (0.5 + 0.5 * Math.cos(Math.PI * i / (H + 1))); }
      t += Ts / sr;
    } else {                                                                     // 息の音は、そのまま写す（重ねながら）
      const w = 0.008, H = Math.floor(w * sr), c0 = Math.round(t * sr), p0 = Math.round(s * sr), gate = clamp((an.en[k] / an.top - 0.02) / 0.05, 0, 1); for (let i = -H; i <= H; i++) { const j = c0 + i; if (j >= 0 && j < out.length) out[j] += gate * (x[p0 + i] || 0) * (0.5 + 0.5 * Math.cos(Math.PI * i / H)); } t += w;
    }
  }
  const y = out.subarray(0, N), fi = sr * 0.003, fo = sr * (o.rel || 0.025); for (let i = 0; i < fi; i++) y[i] *= i / fi; for (let i = 0; i < fo; i++) y[N - 1 - i] *= i / fo; return y;
}
// 1音節を、決めた高さ・長さで歌う。返り値は [波形, 頭の子音の長さ（秒）]
function sing(an, i, m, dur, o = {}) {
  const s = an.syl[i], cons = Math.min(0.1, (s.on - s.a) * HOP), on = s.on * HOP, h0 = s.h0 * HOP, h1 = s.h1 * HOP, end = s.e * HOP, pre = h0 - on, post = end - h1, q = Math.min(1, dur * 0.8 / Math.max(0.001, pre + post));      // 音節の中身は切らずに、入りきらないときは縮める。余った分は、母音をのばす
  const parts = [...(cons > 0.004 ? [{ from: on - cons, to: on, dur: cons }] : []), { from: on, to: h0, dur: Math.max(0.004, pre * q) }, { from: h0, to: h1, dur: Math.max(0.004, dur - (pre + post) * q), hold: true }, { from: h1, to: end, dur: Math.max(0.004, post * q) }];
  const f = hz(m), from = o.from ? hz(o.from) : f * 0.94, gl = o.glide ?? 0.03, vib = o.vib || 0; return [put(an, parts, t => { const u = t - cons; const g = u < gl ? Math.pow(from / f, Math.max(0, 1 - Math.max(0, u) / gl)) : 1; return f * g * (vib && u > 0.18 ? Math.pow(2, vib * Math.sin(2 * Math.PI * 5.6 * u) * Math.min(1, (u - 0.18) / 0.2) / 12) : 1); }, o), cons];
}
// しゃべりの長さのまま、音節ごとに高さだけを note(i) にする。grid（秒）があれば、音節の頭をその目に寄せる
function talk(an, note, o = {}) {
  const S = an.syl, at = S.map(s => s.on * HOP), t0 = at[0], pos = o.at || at.map(t => t - t0), end = S[S.length - 1].e * HOP, parts = [], ms = S.map((s, i) => note(i, s)); const c0 = Math.min(0.09, (S[0].on - S[0].a) * HOP); if (c0 > 0.004) parts.push({ from: at[0] - c0, to: at[0], dur: c0 });
  S.forEach((s, i) => { const nx = i + 1 < S.length ? at[i + 1] : end, D = (i + 1 < S.length ? pos[i + 1] : pos[i] + (o.last || Math.min(0.5, nx - at[i]))) - pos[i], h0 = s.h0 * HOP, h1 = s.h1 * HOP, pre = h0 - at[i], post = nx - h1; const q = Math.min(1, D * 0.85 / Math.max(0.001, pre + post)); parts.push({ from: at[i], to: h0, dur: Math.max(0.004, pre * q) }, { from: h0, to: h1, dur: Math.max(0.004, D - (pre + post) * q), hold: true }, { from: h1, to: nx, dur: Math.max(0.004, post * q) }); });
  const gl = o.glide ?? 0.02; return [put(an, parts, t => { const u = t - c0; let i = 0; while (i + 1 < pos.length && u >= pos[i + 1]) i++; const f = hz(ms[i]), p = i ? hz(ms[i - 1]) : f, d = u - pos[i]; return d < gl && d >= 0 ? f * Math.pow(p / f, 1 - d / gl) : f; }, o), c0];
}
// ===================== 曲に使える形にする =====================
const rms = (y, sr) => { const w = Math.min(y.length, Math.floor(sr * 0.05)); let b = 1e-6, q = 0; for (let i = 0; i < y.length; i++) { q += y[i] * y[i] - (i >= w ? y[i - w] * y[i - w] : 0); if (i >= w - 1 && q > b) b = q; } return Math.sqrt(b / w); };
// 少しだけ高さをずらした声を左右に重ねて、厚みを出す。大きさもそろえる
const GOAL = 0.42, CENT = 0.09;
function wide(f, sr) {
  const a = f(0), L = f(CENT), R = f(-CENT), n = Math.max(a.length, L.length, R.length), g = GOAL / rms(a, sr);
  return [L, R].map(x => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = Math.tanh(((a[i] || 0) * 0.8 + (x[i] || 0) * 0.45) * g); return o; });
}
// 声を調べた結果のうち、曲のほうで使うもの：音節の数、声の高さ、音節ごとの「始まり（秒）・高さ」。歌える声がなければ n は 0
function look(an) {
  const S = an.syl.filter(s => s.voiced), n = an.f0.reduce((q, v) => q + (v ? 1 : 0), 0) * HOP >= 0.08 ? S.length : 0; an.syl = S;
  return { n, mid: n ? midi(an.med) : 0, on: S.map(s => s.on * HOP), f: S.map(s => midi(s.f || an.med)) };
}
// 仕事を1つする。返り値は { out: [左, 右] または [まん中], c: 頭の子音の長さ（秒） }
//  note … k 番目の音節を、高さ m・長さ dur で　thin＝ハーモニー用（軽く）　／　hold … パッド用（あとで中をくり返してのばす）　／　talk … 話した感じのまま、高さだけ ms に
function work(an, d) {
  const sr = an.sr; let c = 0; const keep = r => { c = r[1]; return r[0]; };
  if (d.kind === 'talk') { const f = up => wide(x => keep(talk(an, i => d.ms[i] + up + x, { at: d.at, last: d.last, glide: 0.012 })), sr), out = f(0), hi = f(12); out.forEach((o, ch) => { for (let i = 0; i < o.length; i++) o[i] += (hi[ch][i] || 0) * 0.3; }); return { out, c }; }
  const f = x => keep(sing(an, d.k, d.m + x, d.dur, { glide: 0.035, vib: d.dur > 0.35 ? 0.25 : 0 })); if (d.kind === 'note' && !d.thin) return { out: wide(f, sr), c };
  const y = f(0), g = GOAL * 1.15 / rms(y, sr); return { out: [y.map(v => Math.tanh(v * g))], c };
}
root.SING = { analyze, look, work, sing, talk, pitchTrack, hz, midi, HOP };
})(typeof self !== 'undefined' ? self : globalThis);
