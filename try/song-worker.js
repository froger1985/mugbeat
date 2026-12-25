// 曲の音を、裏で用意する役（songs/row-worker.js の写し。シンプルな20曲も読む）
const v = '?v=5';
importScripts('../songs/dsp.js' + v, '../songs/piko.js' + v, '../songs/simple.js' + v, '../songs/kits.js' + v, 'songs.js' + self.location.search);
const L = self.KITLIB, move = [], pack = s => { move.push(s.L.buffer, s.R.buffer); return [s.L, s.R]; };
const send = d => { self.postMessage(d, move.splice(0)); };
const tones = (g, row, keys) => Object.fromEntries(keys.map(k => { const m = parseInt(k, 10), w = String(k).replace(/^\d+/, ''); return [k, pack(L.toneSound(g, row, m, w))]; }));
self.onmessage = e => {
  const d = e.data, g = KITS.find(x => x.id === d.id) || OLD_KITS.find(x => x.id === d.id);
  if (d.t === 'song') send({ t: 'song', id: d.id, hits: Object.fromEntries(['K', 'S', 'H', 'O'].map(c => [c, pack(L.hitSound(g, c))])), bass: tones(g, 'bass', L.needed(g, 'bass')), lead: tones(g, 'lead', L.needed(g, 'lead')) });
  if (d.t === 'rest') for (const row of ['bass', 'lead']) {                // いじったときに使う、残りの高さ
    const have = new Set(L.needed(g, row).map(String)), keys = L.range(g, row).flatMap(m => L.vowels(g, row).map(w => m + w)).filter(k => !have.has(String(k)));
    send({ t: 'rest', id: d.id, row, tones: tones(g, row, keys) });
  }
  if (d.t === 'low' && !g.thick) {                                          // ハモりを入れたときに使う、メロディの低いほう
    const lo = L.range(g, 'lead')[0], keys = []; for (let m = lo - 10; m < lo; m++) if (self.SIMPLEKIT.WHITE.includes(m % 12)) for (const w of L.vowels(g, 'lead')) keys.push(m + w);
    send({ t: 'rest', id: d.id, row: 'lead', tones: tones(g, 'lead', keys) });
  }
  if (d.t === 'perc') send({ t: 'perc', name: d.name, snd: pack(L.percSound(d.name)) });
};
