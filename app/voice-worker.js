// 録った声の加工を、裏で計算する役（端末の中だけで行う）
importScripts('robo.js' + self.location.search);
const seen = new Map();                                    // 調べ終わった声（同じ声で何度も調べない）
self.onmessage = e => {
  const d = e.data, k = d.id + (d.m == null ? '' : ':tone'); let an = seen.get(k);
  if (!an) { an = ROBO.analyze(d.data, d.sr); seen.set(k, an); if (seen.size > 3) seen.delete(seen.keys().next().value); }
  const out = d.m == null ? ROBO.chord(an, d.chord) : [ROBO.tone(an, d.m)];
  self.postMessage({ key: d.key, out }, out.map(x => x.buffer));
};
