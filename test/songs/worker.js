// 曲を裏で作る役。画面が止まらないようにするため
const v = self.location.search;
importScripts('dsp.js' + v, 'data.js' + v);
self.onmessage = e => {
  const song = SONGS.find(s => s.id === e.data.id), total = Object.keys(song.drums).length + song.parts.length + 3;
  let k = 0;
  const r = DSP.renderSong(song, () => self.postMessage({ id: song.id, step: ++k / total }));
  const stems = Object.fromEntries(Object.entries(r.stems).map(([n, s]) => [n, [s.L, s.R]]));
  self.postMessage({ id: song.id, stems, n: r.n }, Object.values(stems).flat().map(a => a.buffer));
};
