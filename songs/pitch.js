// 録った音の高さを測る
(root => {
'use strict';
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

root.detectPitch = detectPitch;
})(typeof window !== 'undefined' ? window : globalThis);
