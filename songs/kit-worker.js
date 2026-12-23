// 1小節版の音を、裏で用意する役
const v = self.location.search;
importScripts('dsp.js' + v, 'piko.js' + v, 'simple.js' + v);
self.onmessage = e => {
  const r = SIMPLEKIT.makeKit(e.data.id), out = {}, move = [];
  for (const g in r.kit) { out[g] = {}; for (const k in r.kit[g]) { const s = r.kit[g][k]; out[g][k] = [s.L, s.R]; move.push(s.L.buffer, s.R.buffer); } }
  self.postMessage({ id: e.data.id, kit: out, gain: r.gain, rel: r.rel }, move);
};
