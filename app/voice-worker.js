// 声を、裏で計算する役（端末の中だけで行う）：録った声の加工と、スクラッチの声づくり
importScripts('robo.js' + self.location.search, 'sing.js' + self.location.search, '../songs/dsp.js?v=5');
const singers = new Map();                                 // うたう：調べ終わった声
function singing(d) {
  if (d.sing === 'drop') { singers.delete(d.id); return; }
  if (d.sing === 'look') { const an = SING.analyze(d.data, d.sr); singers.set(d.id, an); self.postMessage({ key: d.key, info: SING.look(an) }); return; }
  const an = singers.get(d.id); if (!an) { self.postMessage({ key: d.key }); return; } const r = SING.work(an, d.job); self.postMessage({ key: d.key, ...r }, r.out.map(x => x.buffer));
}
const seen = new Map();                                    // 調べ終わった声（同じ声で何度も調べない）
self.onmessage = e => {
  const d = e.data; if (d.sing) { singing(d); return; } if (d.rub) { const out = rubVoice(d.rub, d.sr); self.postMessage({ key: d.key, out }, out.map(x => x.buffer)); return; }
  const k = d.id + (d.m == null ? '' : ':tone'); let an = seen.get(k);
  if (!an) { an = ROBO.analyze(d.data, d.sr); seen.set(k, an); if (seen.size > 3) seen.delete(seen.keys().next().value); }
  const out = d.m == null ? ROBO.chord(an, d.chord) : [ROBO.tone(an, d.m)];
  self.postMessage({ key: d.key, out }, out.map(x => x.buffer));
};
// スクラッチでこする声：「ワ」と「ヤ」を、高さ（ms）ごとに。オクターブ下をうすく重ね、低い音をぬいて、少しつぶす。左右で2つずつ返す
function rubVoice(ms, sr) {
  const N = Math.floor(sr * 0.9), r = DSP.SR / sr, all = [];
  for (const v of ['u', 'i']) for (const m of ms) {
    const st = new DSP.Stem(DSP.SR); DSP.INST.voice(st, 0, m, 0.8, 0.6, { v, v2: 'a', n: 2, h: 1.6, scoop: 0, r: 0.08 }); DSP.INST.voice(st, 0, m - 12, 0.8, 0.3, { v, v2: 'a', n: 1, h: 0.6, scoop: 0, r: 0.08 });
    const out = [st.L, st.R].map(x => { const o = new Float32Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) { const p = i * r, k = Math.floor(p), f = p - k, y = (x[k] || 0) * (1 - f) + (x[k + 1] || 0) * f; a += (y - a) * 0.03; const h = y - a; b += (h - b) * 0.03; o[i] = h - b; } return o; });
    let q = 0; const n = Math.floor(sr * 0.25); for (const o of out) for (let i = 0; i < n; i++) q += o[i] * o[i]; const g = 0.45 / Math.sqrt(q / n / 2 + 1e-9);
    for (const o of out) for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * g) / 1.5 * Math.min(1, (N - i) / (sr * 0.05)); all.push(...out);
  }
  return all;
}
