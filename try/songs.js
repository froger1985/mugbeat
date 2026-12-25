// シンプルにした20曲。1小節（16マス）のくり返しに、4小節ぶんのコード。長くても4小節で1まわり。
// 決まり：前の形から音を抜くだけ（空いた所まで、のばすのは可）。足した音は入れない。1小節に鳴るのは、多くても25音まで
//  X=強く x=弱く　ハイハットは H=チッ h=弱いチッ O=チー
(root => {
'use strict';
const { D, INST, SR, SVF, hz } = root.DSP, TAU = Math.PI * 2, KITS = root.KITS;

// ===================== 新しい6曲の音色 =====================
let sd = 7; const noise = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 2147483648 - 1; };
// 正弦波を重ねた音：[倍率, 大きさ, 消えるまで]
const add = (st, m, dur, vel, list, o) => { const f = hz(m), r = o.r || 0.08, N = Math.floor((dur + r) * SR); for (const [mul, amp, dec] of list) { const w = TAU * f * mul / SR; if (w > 2.5) continue; for (let i = 0; i < N && i < st.n; i++) { const x = i / SR, e = Math.min(1, x / (o.a || 0.0015)) * Math.exp(-x / dec) * (x > dur ? 1 - (x - dur) / r : 1), v = Math.sin(w * i) * amp * e * vel; st.L[i] += v; st.R[i] += v; } } };
// ダブの「ンチャ」：オルガンに、短くはじいた弦を重ねる
INST.skank = (st, t, m, dur, vel, o) => { INST.organ(st, t, m, dur, vel * 0.8, { r: 0.03 }); INST.string(st, t, m, dur, vel * 0.55, { ring: 0.35, soft: 0.1, dull: 0.25, pick: 0.12, body: 700 }); };
// マリンバ：低いほど長くひびく
INST.mari = (st, t, m, dur, vel, o) => { const k = Math.pow(220 / hz(m), 0.55); add(st, m, Math.max(dur, 0.5), vel, [[1, 1, 0.42 * k], [3.98, 0.28, 0.09 * k], [10.1, 0.1, 0.03]], { r: 0.2, a: 0.001 }); const N = 0.012 * SR | 0; for (let i = 0; i < N; i++) { const v = noise() * 0.09 * vel * (1 - i / N); st.L[i] += v; st.R[i] += v; } };
// ログドラム：木をたたく頭のあと、音が一気に落ちて太く鳴る
INST.logd = (st, t, m, dur, vel, o) => { const f = hz(m), N = Math.floor((dur + 0.08) * SR), lp = new SVF(); let p = 0; for (let i = 0; i < N && i < st.n; i++) { const x = i / SR; p += f * Math.pow(2, (15 * Math.exp(-x / 0.016) + 2.2 * Math.exp(-x / 0.07)) / 12) / SR; const w = Math.sin(TAU * p) + 0.32 * Math.sin(TAU * p * 2) * Math.exp(-x / 0.12) + 0.2 * Math.sin(TAU * p * 3) * Math.exp(-x / 0.06); if (!(i & 15)) lp.set(500 + 2600 * Math.exp(-x / 0.05), 0.9); const v = lp.run(Math.tanh(w * 2.6)) * Math.min(1, i / 30) * Math.exp(-x / 0.55) * (x > dur ? 1 - (x - dur) / 0.08 : 1) * vel * 0.8; st.L[i] += v; st.R[i] += v; } };
// ガレージのオルガンベース
INST.obass = (st, t, m, dur, vel, o) => { add(st, m, dur, vel, [[1, 1, 0.9], [2, 0.6, 0.35], [3, 0.34, 0.2], [4, 0.16, 0.12], [6, 0.12, 0.05]], { r: 0.05, a: 0.002 }); for (let i = 0; i < st.n; i++) { st.L[i] = Math.tanh(st.L[i] * 1.5); st.R[i] = Math.tanh(st.R[i] * 1.5); } };
// サンバの低いドラム
D.surdo = (st, t, v) => { let p = 0; const N = 0.85 * SR | 0; for (let i = 0; i < N && i < st.n; i++) { const x = i / SR; p += 66 * (1 + 0.55 * Math.exp(-x / 0.03)) / SR; const y = Math.tanh((Math.sin(TAU * p) + 0.35 * Math.sin(TAU * p * 1.59) * Math.exp(-x / 0.06) + 0.18 * Math.sin(TAU * p * 2.3) * Math.exp(-x / 0.03)) * 1.7) * Math.exp(-x / 0.24) * v * Math.min(1, i / 16); st.L[i] += y; st.R[i] += y; } };

// ===================== 新しい6曲（前の形。extra＝足した音） =====================
KITS.push(
{ id: 'dub', name: 'ハンモック', genre: 'ダブ', about: '頭のドンがない、ゆったり裏打ち', bpm: 74, sw: 0.2, duck: 0, room: 2.6, ch: ['Am', 'Dm', 'Am', 'G'],
  kick: '....X.......X...', snare: '....X..x....X..x', hat: 'h.Hhh.H.h.Hhh.Oh', fill: '........x.x.X.xX', bass: '0 A1 2, 3 A1 1, 4 C2 2, 7 D2 1, 8 E2 3, 12 D2 1, 13 C2 1, 14 G1 2', lead: '2 C5 .8, 6 C5 .8, 10 C5 .8, 14 C5 .8',
  k: ['kick', { f0: 70, snap: 130, dec: 0.22, drive: 1.7, click: 0.2 }], s: ['rim', { layer: 'snare' }], h: ['hat', {}], o: ['ohat', { dec: 0.12 }], bi: ['synth', { osc: 'tri', n: 1, sub: 0.7, subOct: 1, cut: 520, env: 1.4, fd: 0.09, d: 0.5, s: 0.75, r: 0.07, drive: 2.2 }], li: ['skank', {}], thick: 1, fit: 'follow', send: 0.34, dly: [3, 0.55, 0.42] },
{ id: 'step2', name: '石けり', genre: '2ステップ', about: 'つまずくキックと、はねる声', bpm: 132, sw: 0.3, duck: 0.35, room: 1.3, ch: ['Dm', 'F', 'Am', 'G'],
  kick: 'X.....x...X.....', snare: '....X..x.x..X..x', hat: 'h.Ohh.Ohh.Ohh.Oh', fill: '........x.xxX.xX', bass: '0 D2 1, 3 D2 1, 6 F2 1, 7 D2 1, 10 C2 1.6, 13 A1 1, 15 C2 1', lead: '0 A4 1 a, 2 C5 .6 a, 3 A4 1 o, 6 D5 1 e, 7 C5 .7 a, 10 A4 1 o, 11 C5 1 a, 14 E5 1.5 i',
  k: ['kick', { dec: 0.1, drive: 2, click: 0.7 }], s: ['clap', { layer: 'rim', f: 1700 }], h: ['hat', {}], o: ['ohat', { dec: 0.07 }], bi: ['obass', {}], li: ['voice', { n: 2, h: 0.3, size: 1.2, scoop: 1.5, r: 0.05 }], thick: 0.4, fit: 'near', send: 0.24, dly: [3, 0.38, 0.24], extra: [['shaker', 'xxXxxxXxxxXxxxXx', 0.6]] },
{ id: 'rain', name: '雨つぶ', genre: 'ミニマル', about: '木琴の短い形が、いくつも重なる', bpm: 118, sw: 0, duck: 0, room: 2.2, level: -16, ch: ['F', 'C', 'Am', 'Em'],
  kick: 'X.........x.....', snare: '...x..x...x..x..', hat: 'h.hhh.hhh.hhh.hh', fill: '', bass: '0 F2 1, 2 C3 1, 5 F3 1, 8 A2 1, 10 C3 1, 13 F2 1, 14 C3 1', lead: '0 E5 1, 1 G5 1, 3 D5 1, 4 E5 1, 6 C5 1, 7 D5 1, 9 E5 1, 10 G5 1, 12 C5 1, 13 D5 1, 15 B4 1',
  k: ['kick', { f0: 35, snap: 40, dec: 0.12, drive: 1, click: 0.02 }], s: ['rim', {}], h: ['shaker', {}], o: ['ride', {}], bi: ['mari', { r: 0.3 }], li: ['mari', { r: 0.3 }], fit: 'near', send: 0.32, dly: [3, 0.35, 0.22] },
{ id: 'candy', name: 'わたあめ', genre: 'フューチャーベース', about: 'ふくらむ和音と、ゆったりしたスネア', bpm: 150, sw: 0, duck: 0.85, room: 2.6, ch: ['F', 'G', 'Am', 'Em'],
  kick: 'X......X..X.....', snare: '........X......x', hat: 'h.h.h.hhh.h.hhhh', fill: '........X.x.xxXX', bass: '0 F1 6, 7 F1 3, 10 F1 5', lead: '0 E5 2.6, 3 E5 2.6, 6 E5 1.7, 8 G5 2.6, 11 E5 2.6, 14 C5 1.8',
  k: ['kick', { drive: 2.4, dec: 0.17 }], s: ['clap', { layer: 'snare', dec: 0.11 }], h: ['hat', {}], o: ['ohat', {}], bi: ['synth', { osc: 'saw', n: 2, det: 7, width: 0.1, sub: 1, subOct: 1, cut: 260, env: 1.8, fd: 0.2, s: 0.9, r: 0.06, drive: 2 }], li: ['synth', { osc: 'saw', n: 7, det: 24, width: 1, cut: 3400, env: 1.2, fa: 0.05, fd: 0.25, fs: 0.6, a: 0.018, d: 0.3, s: 0.9, r: 0.1, lfo: 5, lfoAmt: 0.9, hp: 160 }], thick: 1, fit: 'follow', send: 0.34, dly: [3, 0.3, 0.2] },
{ id: 'dusk', name: '夕涼み', genre: 'アマピアノ', about: 'シャカシャカと、落ちる低音', bpm: 113, sw: 0.12, duck: 0.15, room: 1.8, ch: ['Dm', 'Am', 'F', 'C'],
  kick: 'X...x...x...x...', snare: '...X..X....X..X.', hat: 'hhHhhhHhhhHhhhHh', fill: '........x..x.xXX', bass: '0 D2 1.5, 3 D2 1, 6 D2 1, 7 F2 1.5, 10 D2 1, 11 C2 1.5, 14 A1 1, 15 C2 1', lead: '2 A4 2, 5 C5 1, 8 F5 3, 12 E5 1, 14 C5 2',
  k: ['kick', { dec: 0.13, drive: 1.4, click: 0.3 }], s: ['rim', { layer: 'clap' }], h: ['shaker', {}], o: ['ohat', {}], bi: ['logd', {}], li: ['rhodes', { r: 0.4 }], thick: 0.8, fit: 'follow', send: 0.32, dly: [3, 0.42, 0.26], extra: [['congah', '..X..x....X..xX.', 0.55]] },
{ id: 'parade', name: 'パレード', genre: 'サンバ', about: '打楽器が主役の、にぎやかな行進', bpm: 116, sw: 0.06, duck: 0, room: 1.1, ch: ['C', 'Am', 'Dm', 'G'],
  kick: 'x...X...x...X..x', snare: 'XxxXxxXxxXxxXxXx', hat: 'HhhHHhhHHhhHHhhH', fill: 'X.XX.XX.XXXXXXXX', bass: '0 C2 2, 3 G2 1, 4 G2 3, 7 C2 1, 8 C2 2, 11 G2 1, 12 G2 2, 14 B1 1, 15 C2 1', lead: '0 E5 1, 2 G5 1, 3 E5 1, 5 G5 1, 6 A5 2, 9 G5 1, 10 E5 1, 12 D5 1, 13 E5 2',
  k: ['surdo', {}], s: ['snare', { tune: 270, dec: 0.045, tone: 0.45, hp: 2400 }], h: ['shaker', {}], o: ['ohat', {}], bi: ['synth', { osc: 'saw', n: 1, sub: 0.6, subOct: 1, cut: 480, env: 2.2, fd: 0.07, fs: 0.15, q: 1.4, d: 0.16, s: 0.5, r: 0.04, drive: 1.8 }], li: ['synth', { osc: 'saw', n: 3, det: 11, width: 0.4, cut: 1100, env: 2.1, fa: 0.025, fd: 0.18, fs: 0.55, a: 0.012, d: 0.2, s: 0.8, r: 0.06, vib: 0.15, scoop: -1.5 }], thick: 0.5, fit: 'near', send: 0.16, dly: [3, 0.2, 0.1], extra: [['rim', 'X.X.XX.X.X.XX.X.', 1], ['bell', 'x..X.x.X..x.X.x.', 0.75], ['congah', '..X...XX..X...XX', 0.75]] });

// ===================== シンプルな形 =====================
const FOUR = 'X...X...X...X...', TWO = '....X.......X...', URA = '..O...O...O...O.', KETSU = '..............XX';
const PLAIN = {
  carnival: { kick: FOUR, snare: TWO, hat: '..Oh..Oh..Oh..Oh', fill: KETSU, bass: '0 A1 2, 3 A1 1, 6 A2 1, 7 G2 1', lead: '0 A4 1 a, 2 A4 1 a, 3 C5 2 e, 10 G4 1 a, 11 A4 2 e' },
  under: { kick: FOUR, snare: TWO, hat: URA, fill: KETSU, bass: '0 A1 1, 1 A1 1, 3 A1 2, 6 C2 1, 10 G1 2', lead: '0 A5 6, 6 E5 4, 10 A5 4' },
  cut: { kick: 'X..x......X.....', snare: TWO, hat: 'H.h.H.h.H.h.H.O.', fill: KETSU, bass: '0 D2 1, 2 D3 1, 3 D2 1, 6 C3 1, 7 D3 1', lead: '2 A4 .4, 3 C5 1, 6 C5 1, 8 C5 .4, 9 D5 1, 12 C5 1' },
  mud: { kick: 'X..x......X.....', snare: TWO, hat: 'H.h.H..OH.h.H..O', fill: KETSU, bass: '0 E2 2, 6 G2 1, 7 A2 1, 10 D2 1, 11 E2 2', lead: '2 B4 1, 3 D5 1, 4 E5 3, 12 D5 2, 14 B4 2' },
  monster: { snare: TWO, hat: 'h.H.h.O.h.H.h.O.', fill: '..........X...X.', bass: '0 A1 3, 3 A1 3, 6 C2 2, 10 G1 2', lead: '0 A5 1, 2 A5 1, 3 G5 1, 5 A5 1, 6 E5 2' },
  piko: { hat: '..H...H...H...H.', bass: '0 C3 1, 6 C4 1, 8 C3 1, 14 C4 1', lead: '0 G5 1, 1 C6 1, 2 E6 2, 5 D6 1, 6 C6 2' },
  aqua: {},
  aurora: { lead: '0 A4 2, 2 A4 2, 4 E5 2, 6 E5 2, 8 A4 2, 10 C5 2, 12 E5 2, 14 C6 2' },
  mist: {},
  ghost: { kick: 'X..X..X.X.......', snare: TWO, hat: '..H...H...H...H.', fill: KETSU, bass: '0 A1 2, 3 A1 2, 6 A1 2, 11 G1 2', lead: '0 A4 1, 2 C5 1, 3 D5 2, 6 E5 2, 10 D5 1, 11 E5 3' },
  toy: { hat: 'H.h.H.h.H.h.H.h.', fill: KETSU, bass: '0 F1 5, 6 F1 3, 10 F1 4', lead: '0 C5 1 a, 1 C5 1 a, 3 E5 1 i, 4 D5 2 o, 14 G5 2 a' },
  hanabi: { hat: URA, fill: KETSU, bass: '2 A1 2, 6 A1 2, 10 A1 2, 14 A1 2', lead: '0 C5 1, 1 C5 1, 3 E5 2, 6 D5 2, 11 E5 2, 14 G5 2' },
  denpa: { hat: URA, fill: KETSU, bass: '0 F1 2, 3 F1 2, 6 F2 2, 8 F1 2, 11 F1 2, 14 F2 2', lead: '0 A4 1, 2 C5 1, 3 A4 1, 6 E5 2, 14 C5 2' },
  deep: { snare: TWO, hat: URA, fill: KETSU, bass: '0 A1 1.6, 2 A1 1.6, 6 A1 1.6, 8 A1 1.6, 10 A1 1.6, 14 G1 1.6', lead: '0 E5 1, 3 C5 1, 6 A4 1, 8 D5 1, 11 C5 1, 14 E5 2' },
  dub: { snare: TWO, hat: 'h.H.h.H.h.H.h.O.', fill: '', bass: '0 A1 2, 3 A1 1, 4 C2 2, 8 E2 3' },
  step2: { kick: 'X.........X.....', snare: TWO, hat: '..Oh..Oh..Oh..Oh', fill: '.............X.X', bass: '0 D2 1, 3 D2 1, 6 F2 1, 10 C2 1.6', lead: '0 A4 1 a, 2 C5 .6 a, 3 A4 1 o, 6 D5 1 e, 7 C5 .7 a', thick: 0 },
  rain: { snare: '.............x..', hat: '..h...h...h...h.', bass: '0 F2 1, 5 F3 1, 10 C3 1', lead: '0 E5 1, 1 G5 1, 3 D5 1, 4 E5 1, 6 C5 1, 7 D5 1' },
  candy: { snare: '........X.......', hat: 'h.h.h.h.h.h.h.h.', fill: '............X.X.', lead: '0 E5 2.6, 3 E5 2.6, 6 E5 1.7, 8 G5 2.6, 11 E5 4' },
  dusk: { snare: '......X.......X.', hat: '..Hh..Hh..Hh..Hh', fill: '............XX..', bass: '0 D2 1.5, 3 D2 1, 7 F2 1.5, 11 C2 1.5', lead: '2 A4 2, 5 C5 1, 8 F5 3, 12 E5 3' },
  parade: { kick: 'x...X...x...X...', snare: 'X..X..X..X..X.X.', hat: '...H...H...H...H', fill: '.............X.X', bass: '0 C2 2, 3 G2 3, 8 C2 2, 11 G2 3', lead: '0 E5 1, 3 E5 1, 6 A5 2, 12 D5 1, 13 E5 2', thick: 0 },
};
// 前の形も、聞き比べのために「_0」をつけて取っておく（試し版だけ）
const OLD = root.OLD_KITS = [];
for (const k of KITS) { OLD.push({ ...k, id: k.id + '_0', was: k.id }); Object.assign(k, PLAIN[k.id]); delete k.extra; }
})(typeof self !== 'undefined' ? self : globalThis);
