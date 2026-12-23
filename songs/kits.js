// 新しい音だけ版の曲。どれも メロディ・ベース・キック・スネア・ハイハット の5行、1小節（16マス）だけでできている。
// 画面のマス目に出ているものがすべてで、裏で鳴る隠れた音はない。コード（ch）だけは曲が4小節かけて動かす。
//  X=強く x=弱く　ハイハットは H=チッ h=弱いチッ O=チー
(root => {
'use strict';
const { note, fit, under, read, strong, TRI, WHITE } = root.SIMPLEKIT || {}, { D, SR, Stem, wide, tilt, loud } = root.DSP || {};
const LEAD = { osc: 'saw', n: 7, det: 24, width: 0.9, cut: 6200, env: 0.7, fd: 0.3, fs: 0.5, a: 0.004, d: 0.3, s: 0.8, r: 0.16 };
const SAWBASS = { osc: 'saw', n: 2, det: 8, width: 0.1, sub: 0.8, subOct: 1, cut: 480, env: 2.4, fd: 0.12, q: 1.1, d: 0.15, s: 0.7, r: 0.04, drive: 1.8 };
const GROWL = { osc: 'saw', n: 1, sub: 0.7, subOct: 1, cut: 260, env: 3.4, fd: 0.1, fs: 0.1, q: 4, d: 0.14, s: 0.6, r: 0.03, drive: 3.2 };
const SLAP = { osc: 'saw', n: 1, sub: 0.7, subOct: 1, cut: 500, env: 3.6, fd: 0.045, fs: 0.1, q: 2.2, d: 0.13, s: 0.45, r: 0.03, drive: 2.2 };
const KITS = [
{ id: 'carnival', name: 'カーニバル', genre: 'ハウス', about: '声とうなるベースのお祭り', bpm: 127, sw: 0.14, duck: 0.5, room: 1.3, ch: ['Am', 'Am', 'Dm', 'Em'],
  kick: 'X...X..xX...X...', snare: '....X.......X.x.', hat: 'HhOhHhOhHhOhHhOh', fill: '......x.x.x.xxXX', bass: '0 A1 2, 3 A1 1, 6 A2 1, 7 G2 1, 10 A1 2, 13 C2 1, 14 D2 2', lead: '0 A4 1 a, 2 A4 1 a, 3 C5 2 e, 7 A4 1 o, 10 G4 1 a, 11 A4 2 e, 14 E5 1 i',
  k: ['kick', { drive: 2.2 }], s: ['clap', { layer: 'snare' }], h: ['shaker', {}], o: ['ohat', {}], bi: ['synth', GROWL], li: ['voice', { n: 2, h: 0.5, size: 1.08 }], fit: 'follow', send: 0.22, dly: [3, 0.3, 0.2] },
{ id: 'under', name: '地下クラブ', genre: 'ハウス', about: '荒っぽいベースとサイレン', bpm: 129, sw: 0.1, duck: 0.6, room: 1.6, ch: ['Am', 'Am', 'F', 'G'],
  kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'hhOhhhOhhhOhhhOh', fill: '........xxxxXXXX', bass: '0 A1 1, 1 A1 1, 3 A1 2, 6 C2 1, 7 A1 1, 9 A1 1, 10 G1 2, 13 A2 1, 14 E2 1, 15 G2 1', lead: '0 A5 6, 6 E5 2, 8 E5 2, 10 A5 4, 14 G5 2',
  k: ['kick', { drive: 3, click: 0.8 }], s: ['clap', { f: 1900 }], h: ['hat', {}], o: ['ohat', { dec: 0.1 }], bi: ['synth', { ...GROWL, n: 3, det: 22, width: 0.5, drive: 4, cut: 340, q: 3 }], li: ['synth', { osc: 'sq', n: 2, det: 14, cut: 2600, q: 2, env: 1, s: 0.8, r: 0.05, lfo: 4.2, lfoAmt: 0.5, drive: 1.5, hp: 400, scoop: -4 }], fit: 'near', send: 0.3, dly: [3, 0.4, 0.3], mix: { lead: -20, bass: -15.5 } },
{ id: 'cut', name: 'カッティング', genre: 'ファンク', about: '跳ねるベースとチャカチャカ', bpm: 110, sw: 0.06, duck: 0.08, room: 0.9, ch: ['Dm', 'G', 'Dm', 'G'],
  kick: 'X..x.....xX.....', snare: '....X..x....X..x', hat: 'HhhhHhhhHhhhHhOh', fill: '.........x.x.xXX', bass: '0 D2 1, 2 D3 1, 3 D2 1, 6 C3 1, 7 D3 1, 10 A2 1, 11 C3 1, 12 D2 1, 14 F2 1, 15 G2 1', lead: '0 A4 1, 2 A4 .4, 3 C5 1, 4 C5 .4, 6 C5 1, 7 A4 .4, 8 C5 .4, 9 D5 1, 11 D5 .4, 12 C5 1, 14 C5 1, 15 A4 .4',
  k: ['kick', { dec: 0.09, drive: 1.6 }], s: ['snare', { tune: 215, dec: 0.075 }], h: ['hat', {}], o: ['ohat', { dec: 0.08 }], bi: ['synth', SLAP], li: ['cut', {}], thick: 1, fit: 'follow', send: 0.08, mix: { bass: -15, lead: -18.5 } },
{ id: 'mud', name: '泥んこファンク', genre: 'ファンク', about: '重くひずんで、ねばる', bpm: 96, sw: 0.12, duck: 0.1, room: 1, ch: ['Em', 'Em', 'Am', 'Em'],
  kick: 'X..x......X....x', snare: '....X..x.x..X...', hat: 'H.h.H.hOH.h.H.hO', fill: '............x.XX', bass: '0 E2 2, 3 E2 1, 6 G2 1, 7 A2 1, 8 E2 1, 10 D2 1, 11 E2 2, 14 B1 1, 15 D2 1', lead: '2 B4 1, 3 D5 1, 4 E5 3, 10 G5 1, 11 E5 1, 12 D5 2, 14 B4 2',
  k: ['kick', { dec: 0.11, drive: 2.4 }], s: ['snare', { tune: 200, dec: 0.08 }], h: ['hat', {}], o: ['ohat', { dec: 0.1 }], bi: ['synth', { ...SLAP, drive: 5, q: 3, cut: 420, det: 12, n: 2 }], li: ['synth', { osc: 'saw', n: 2, det: 9, width: 0.2, cut: 900, env: 2.8, fd: 0.2, fs: 0.35, q: 5, d: 0.2, s: 0.75, r: 0.07, vib: 0.25, drive: 1.8, pole4: true, scoop: -2 }], fit: 'near', send: 0.12, dly: [3, 0.3, 0.18], mix: { bass: -15 } },
{ id: 'monster', name: '怪獣', genre: 'ドラムンベース', about: 'うなって暴れるベース', bpm: 174, duck: 0.45, room: 1.5, ch: ['Am', 'Am', 'F', 'G'],
  kick: 'X.........X.....', snare: '....X..x.x..X..x', hat: 'h.Hhh.Ohh.Hhh.Oh', fill: '........xxxxXXXX', bass: '0 A1 3, 3 A1 3, 6 C2 2, 8 A1 2, 10 G1 2, 12 A2 2, 14 E2 2', lead: '0 A5 1, 2 A5 1, 3 G5 1, 5 A5 1, 6 E5 2, 10 G5 1, 11 A5 1, 13 C6 2',
  k: ['kick', { dec: 0.09, click: 1, drive: 2.6 }], s: ['snare', { tune: 230, dec: 0.085 }], h: ['hat', {}], o: ['ohat', { dec: 0.07 }], bi: ['synth', { osc: 'saw', n: 3, det: 26, width: 0.5, sub: 0.9, subOct: 1, cut: 420, env: 1.2, fs: 0.3, q: 3.5, lfo: 11.6, lfoAmt: 1.5, s: 0.9, r: 0.03, drive: 4 }], li: ['synth', { ...LEAD, n: 3, det: 14, cut: 2400, q: 2, hp: 400 }], fit: 'near', send: 0.25, dly: [3, 0.35, 0.3], mix: { lead: -20, bass: -14 } },
{ id: 'piko', name: 'ピコピコ', genre: 'ピコピコ', about: 'ゲーム機みたいな音', bpm: 150, duck: 0, room: 0.8, ch: ['C', 'Am', 'F', 'G'], piko: true, raw: true,
  kick: 'X.....X.X.......', snare: '....X.......X...', hat: 'H.H.H.H.H.H.H.H.', fill: '..............XX', bass: '0 C3 1, 2 C4 1, 4 C3 1, 6 C4 1, 8 C3 1, 10 C4 1, 12 C3 1, 14 C4 1', lead: '0 G5 1, 1 C6 1, 2 E6 2, 5 D6 1, 6 C6 2, 9 A5 1, 10 C6 2, 13 D6 2',
  bi: ['chip', { role: 'bass', r: 0.05 }], li: ['chip', { role: 'melody', r: 0.05 }], fit: 'near', send: 0.06 },
{ id: 'aqua', name: '夜の水族館', genre: 'アンビエント', about: '水の中のエレピ', bpm: 80, sw: 0.12, duck: 0.35, room: 4, level: -17, ch: ['Dm', 'Am', 'F', 'Em'],
  kick: 'X.x.......X.....', snare: '........x.......', hat: '..h...h...h...h.', fill: '', bass: '0 D2 9, 10 D2 4, 14 A1 2', lead: '0 A4 7, 7 C5 3, 10 E5 6',
  k: ['kick', { f0: 40, snap: 60, click: 0.05, dec: 0.16, drive: 1.1 }], s: ['rim', {}], h: ['hat', {}], o: ['ohat', {}], bi: ['synth', { osc: 'sin', n: 1, sub: 0.3, subOct: 2, cut: 700, a: 0.03, d: 0.8, s: 0.7, r: 0.4, drive: 1.4 }], li: ['rhodes', { r: 0.6 }], thick: 0.7, fit: 'near', send: 0.6, dly: [6, 0.55, 0.45], mix: { drums: -19, hat: -29, bass: -20, lead: -17 } },
{ id: 'aurora', name: 'オーロラ', genre: 'アンビエント', about: 'ゆれ続ける光の粒', bpm: 88, duck: 0, room: 5, level: -17.5, ch: ['Am', 'F', 'C', 'G'],
  kick: 'x...............', snare: '............x...', hat: 'h.......h.......', fill: '', bass: '0 A1 16', lead: '0 A4 2, 1 E5 1, 2 A4 1, 3 B4 1, 4 E5 2, 5 A5 1, 6 E5 1, 7 B4 1, 8 A4 2, 9 E5 1, 10 C5 1, 11 B4 1, 12 E5 2, 13 A5 1, 14 C6 1, 15 B5 1',
  k: ['taiko', {}], s: ['rim', {}], h: ['shaker', {}], o: ['ride', {}], bi: ['synth', { osc: 'saw', n: 3, det: 9, sub: 0.8, subOct: 1, cut: 190, a: 0.4, s: 0.9, r: 0.8 }], li: ['synth', { osc: 'saw', n: 2, det: 10, width: 1, cut: 1100, env: 1.8, fd: 0.12, q: 1, a: 0.012, d: 0.25, s: 0.2, r: 0.3, hp: 200 }], fit: 'follow', send: 0.6, dly: [3, 0.6, 0.55], mix: { drums: -25, hat: -34, bass: -21, lead: -17.5 } },
{ id: 'mist', name: '朝もや', genre: 'アンビエント', about: 'ぽつぽつ鳴る鐘と霧', bpm: 72, duck: 0, room: 5, level: -18, ch: ['F', 'C', 'Am', 'G'],
  kick: 'x...............', snare: '............x...', hat: '....h.......h...', fill: '', bass: '0 F2 16', lead: '0 A4 6, 6 E5 5, 11 G5 5',
  k: ['taiko', {}], s: ['rim', {}], h: ['shaker', {}], o: ['ride', {}], bi: ['synth', { osc: 'sin', n: 2, det: 5, sub: 0.3, subOct: 1, cut: 700, a: 0.5, d: 1, s: 0.9, r: 0.9 }], li: ['bell', { r: 1.4 }], fog: ['synth', { osc: 'saw', n: 5, det: 16, width: 1, cut: 700, env: 1.3, fa: 0.6, fd: 1.4, fs: 0.3, a: 0.45, d: 1.5, s: 0.8, r: 1.4, hp: 170, oct: -1 }], thick: 0.5, fit: 'near', send: 0.8, dly: [6, 0.6, 0.5], mix: { drums: -27, hat: -33, bass: -22, lead: -18 } },
// ---- ここから新しく足した曲 ----
{ id: 'ghost', name: 'おばけの祭り', genre: '不思議ポップ', about: '和太鼓と三味線', bpm: 134, sw: 0.12, duck: 0.25, room: 1.4, ch: ['Am', 'F', 'G', 'Am'], fresh: true,
  kick: 'X..X..X.X..X..X.', snare: '....X.......X..X', hat: 'h.Hhh.Hhh.Hhh.HO', fill: '........xxxxXXXX', bass: '0 A1 2, 3 A1 2, 6 A1 2, 8 A1 2, 11 G1 2, 14 A1 2', lead: '0 A4 1, 1 A4 1, 2 C5 1, 3 D5 2, 5 E5 1, 6 E5 2, 8 G5 1, 9 E5 1, 10 D5 1, 11 E5 3, 14 D5 1, 15 C5 1',
  k: ['taiko', { layer: 'kick' }], s: ['clap', { f: 1700 }], h: ['rim', {}], o: ['ohat', {}], bi: ['synth', { ...GROWL, drive: 2.2, q: 2 }], li: ['string', { ring: 0.9, soft: 0.05, dull: 0.15, pick: 0.08, buzz: 2, body: 420, r: 0.05 }], fit: 'near', send: 0.2, dly: [3, 0.25, 0.18] },
{ id: 'toy', name: '声のおもちゃ', genre: '不思議ポップ', about: '切りきざんだ声と太い低音', bpm: 92, sw: 0.1, duck: 0.35, room: 1.3, ch: ['F', 'G', 'Em', 'Am'], fresh: true,
  kick: 'X.....X...X.....', snare: '....X.......X...', hat: 'H.h.H.hHH.h.H.hh', fill: '............x.xX', bass: '0 F1 5, 6 F1 3, 10 F1 4, 14 A1 2', lead: '0 C5 1 a, 1 C5 1 a, 3 E5 1 i, 4 D5 2 o, 6 C5 1 a, 8 A4 1 u, 9 C5 1 u, 10 D5 2 e, 13 E5 1 a, 14 G5 2 a',
  k: ['kick', { dec: 0.2, drive: 2 }], s: ['snap', { layer: 'clap' }], h: ['hat', {}], o: ['ohat', {}], bi: ['synth', { osc: 'sin', n: 1, sub: 0.3, subOct: 2, cut: 1600, d: 0.5, s: 0.7, r: 0.1, drive: 2.6 }], li: ['voice', { n: 2, h: 0.4, size: 1.12, scoop: 2 }], fit: 'near', send: 0.25, dly: [3, 0.3, 0.2], mix: { bass: -17.5 } },
{ id: 'hanabi', name: '花火', genre: 'アンセム', about: 'はじけるシンセのくり返し', bpm: 126, duck: 0.75, room: 2.2, ch: ['Am', 'F', 'C', 'G'], fresh: true,
  kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'h.OhhhOhhhOhhhOh', fill: '..........x.x.XX', bass: '2 A1 2, 6 A1 2, 10 A1 2, 14 A1 1, 15 G1 1', lead: '0 C5 1, 1 C5 1, 3 E5 2, 6 D5 1, 7 C5 1, 8 A4 1, 9 C5 1, 11 E5 2, 14 G5 1, 15 E5 1',
  k: ['kick', { drive: 2 }], s: ['clap', { layer: 'snare' }], h: ['hat', {}], o: ['ohat', {}], bi: ['synth', SAWBASS], li: ['synth', { ...LEAD, d: 0.16, s: 0.45, r: 0.12 }], fit: 'near', send: 0.32, dly: [3, 0.4, 0.28] },
{ id: 'denpa', name: '電波ポップ', genre: 'テクノポップ', about: '強くうねる、きらきら電子音', bpm: 128, duck: 0.88, room: 1.4, ch: ['F', 'G', 'Em', 'Am'], fresh: true,
  kick: 'X...X...X...X...', snare: '....X.......X...', hat: 'hhOhhhOhhhOhhhOh', fill: '........x.x.xxXX', bass: '0 F1 1, 1 F1 1, 2 F2 1, 3 F1 1, 5 F1 1, 6 F2 1, 8 F1 1, 9 F1 1, 10 F2 1, 11 F1 1, 13 F1 1, 14 F2 1, 15 C2 1', lead: '0 A4 1, 2 C5 1, 3 A4 1, 5 C5 1, 6 E5 2, 8 D5 1, 10 C5 1, 11 D5 1, 13 E5 1, 14 C5 2',
  k: ['kick', { drive: 2.4, dec: 0.14, click: 0.7 }], s: ['clap', { layer: 'snare', f: 1700 }], h: ['hat', {}], o: ['ohat', { dec: 0.09 }], bi: ['synth', { osc: 'saw', n: 3, det: 14, width: 0.3, sub: 0.6, subOct: 1, cut: 900, env: 2.2, fd: 0.07, fs: 0.2, q: 2.4, d: 0.12, s: 0.7, r: 0.03, drive: 3 }], li: ['synth', { osc: 'sq', pw: 0.3, n: 5, det: 18, width: 0.9, cut: 5200, env: 1, fd: 0.12, d: 0.14, s: 0.55, r: 0.07, hp: 250 }], thick: 0.6, fit: 'near', send: 0.2, dly: [3, 0.35, 0.22], mix: { bass: -15.5 } },
{ id: 'deep', name: '深海ダンス', genre: 'テクノポップ', about: '淡々と刻んで、だんだんはまる', bpm: 122, duck: 0.4, room: 2.4, ch: ['Am', 'Em', 'F', 'C'], fresh: true,
  kick: 'X...X...X...X...', snare: '....X.......X..x', hat: 'h.O.h.O.h.O.h.Oh', fill: '..........x..xXx', bass: '0 A1 1.6, 2 A1 1.6, 4 A1 1.6, 6 A1 1.6, 8 A1 1.6, 10 A1 1.6, 12 A1 1.6, 14 G1 1.6', lead: '0 E5 1, 2 A4 1, 3 C5 1, 5 E5 1, 6 A4 1, 8 D5 1, 10 A4 1, 11 C5 1, 13 D5 1, 14 E5 2',
  k: ['kick', { dec: 0.13, drive: 1.5 }], s: ['clap', { f: 1300 }], h: ['shaker', {}], o: ['ohat', { dec: 0.07 }], bi: ['synth', { osc: 'sq', pw: 0.45, n: 1, sub: 0.7, subOct: 1, cut: 380, env: 1.6, fd: 0.08, q: 1.6, d: 0.16, s: 0.5, r: 0.04, drive: 1.6 }], li: ['synth', { osc: 'saw', n: 2, det: 8, width: 0.5, cut: 700, env: 2.6, fd: 0.08, q: 2, d: 0.16, s: 0.2, r: 0.12, hp: 220 }], fit: 'near', send: 0.35, dly: [3, 0.5, 0.4] },
];
// 足せるリズムの音
const PERC = { conga: 'コンガ', congah: '高いコンガ', bell: 'カウベル', rim: 'リム', shaker: 'シェイカー', tamb: 'タンバリン', snap: 'ゆびパッチン', clap: '手拍子', tom: 'タム', taiko: '和太鼓', crash: 'シンバル' };
const BEATS = [['4つ打ち', 'X...X...X...X...'], ['ゆっくり', 'X.......X.......'], ['うら', '..X...X...X...X.'], ['3・3・2', 'X..X..X.X..X..X.'], ['8分', 'X.x.X.x.X.x.X.x.'], ['16分', 'XxxxXxxxXxxxXxxx'], ['2と4', '....X.......X...'], ['おいかけ', '...X..X....X..X.'], ['サンバ', 'X.xX.xX.xX.xX.XX'], ['1発だけ', 'X...............']];
const ROWS = ['lead', 'bass', 'kick', 'snare', 'hat'];

const fade = s => { const f = SR * 0.01; for (let i = 0; i < f; i++) { s.L[s.n - 1 - i] *= i / f; s.R[s.n - 1 - i] *= i / f; } return s; };
function hitSound(g, c) {
  const [d, o] = { K: g.k, S: g.s, H: g.h, O: g.o }[c] || [], s = new Stem(Math.floor({ K: 0.9, S: 0.6, H: 0.3, O: 0.7 }[c] * SR));
  if (g.piko) { const b = root.PIKO(c === 'K' ? 'kick' : c === 'S' ? 'snare' : 'hat').buf, n = c === 'O' ? 2 : 1; for (let i = 0; i < s.n; i++) { const x = b[Math.floor(i / n)] || 0; s.L[i] = s.R[i] = x; } }
  else { D[d](s, 0, 1, o); if (o.layer) D[o.layer](s, 0, o.layer === 'kick' ? 0.8 : 0.55, {}); }
  return fade(s);
}
function percSound(name) { const s = new Stem(Math.floor(1.2 * SR)); D[name](s, 0, 1, {}); let pk = 1e-6; for (const x of s.L) pk = Math.max(pk, Math.abs(x)); for (let i = 0; i < s.n; i++) { s.L[i] *= 0.9 / pk; s.R[i] *= 0.9 / pk; } tilt(s, 0.5, 0.25); return fade(s); }
// 音程のある音を1つ
function toneSound(g, row, m, v) {
  const sd = 15 / g.bpm, l = read(g[row]), dur = Math.min(16, Math.max(1.5, ...l.map(e => e.len))) * sd * 1.3, [i, o] = row === 'bass' ? g.bi : g.li, s = note(i, o, m, dur, v);
  if (row === 'lead' && g.fog) { const f = note(g.fog[0], g.fog[1], m, dur, ''); for (let k = 0; k < Math.min(s.n, f.n); k++) { s.L[k] += f.L[k] * 0.9; s.R[k] += f.R[k] * 0.9; } }
  if (row === 'lead' && i !== 'chip') wide(s, 0.22, 9);
  return s;
}
const range = (g, row) => { const a = read(g[row]).map(e => e.m), lo = Math.min(...a) - (row === 'lead' && g.thick ? 14 : 5), hi = Math.max(...a) + 5, r = []; for (let m = lo; m <= hi; m++) if (WHITE.includes(m % 12)) r.push(m); return r; };
const vowels = (g, row) => [...new Set(read(g[row]).map(e => e.v))];
// 最初の曲で必ず使う音（先に用意する）
function needed(g, row) { const r = new Set(); for (const c of g.ch) for (const e of read(g[row])) { const m = fit(e.m, g.ch[0], c, row === 'bass' ? 'follow' : g.fit, strong(e)); r.add(m + e.v); if (row === 'lead' && g.thick && e.len >= 1) for (const u of under(m, c)) r.add(u + e.v); } return [...r]; }
root.KITS = KITS; root.KITLIB = { PERC, BEATS, ROWS, hitSound, percSound, toneSound, range, vowels, needed };
})(typeof self !== 'undefined' ? self : globalThis);
