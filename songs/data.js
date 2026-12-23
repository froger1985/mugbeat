// 聞き比べの曲。どれもMugbeat用に新しく作ったもの（既存の曲は使わない）。
// 音はぜんぶ白い鍵盤（ドレミファソラシ）の中。ch は小節ごとのコードで、あとでメロディを曲に合わせるときに使う。
(root => {
'use strict';
// 和音を、リズムの型に合わせて並べる。1小節に2つのときは | で区切る
const comp = (pats, chords, max = 3, v = 0.8) => chords.map((c, b) => {
  const p = [].concat(pats)[b % [].concat(pats).length], cs = c.split('|'), hit = [...p].map((x, i) => x === '.' ? -1 : i).filter(i => i >= 0);
  return hit.map((i, k) => `${i} ${cs[Math.min(cs.length - 1, Math.floor(i / 16 * cs.length))]} ${Math.min(max, (hit[k + 1] || 16) - i)} ${p[i] === 'x' ? v : p[i] === 'o' ? v * 0.75 : v * 0.45}`).join(', ');
});
// 和音を1音ずつ、順番にばらして鳴らす
const arp = (chords, order, len = 1, step = 1, v = 0.75) => chords.map(c => { const n = c.split('+'); return Array.from({ length: 16 / step }, (_, i) => `${i * step} ${n[order[i % order.length] % n.length]} ${Math.min(len, 16 - i * step)} ${i % 4 === 0 ? v * 1.15 : i % 2 ? v * 0.75 : v}`).join(', '); });
const x8 = (s, last) => [s, s, s, s, s, s, s, last || s];
const bars = o => Array.from({ length: 8 }, (_, i) => o[i + 1] || '');
const half = (a, b) => [...a, ...b];
const FOUR = 'x...x...x...x...';

// 音色
const LEAD = { osc: 'saw', n: 7, det: 24, width: 0.9, cut: 6200, env: 0.7, fd: 0.3, fs: 0.5, a: 0.004, d: 0.3, s: 0.8, r: 0.16 };
const PAD = { osc: 'saw', n: 7, det: 28, width: 1, cut: 2600, a: 0.02, d: 0.5, s: 0.85, r: 0.25, hp: 180 };
const PLUCK = { osc: 'saw', n: 3, det: 12, width: 0.8, cut: 700, env: 3.4, fd: 0.09, q: 1.3, a: 0.002, d: 0.16, s: 0.12, r: 0.12, hp: 200 };
const SAWBASS = { osc: 'saw', n: 2, det: 8, width: 0.1, sub: 0.8, subOct: 1, cut: 420, env: 2.2, fd: 0.12, q: 1.1, d: 0.15, s: 0.7, r: 0.04, drive: 1.6 };
const GROWL = { osc: 'saw', n: 1, sub: 0.7, subOct: 1, cut: 260, env: 3.4, fd: 0.1, fs: 0.1, q: 4, d: 0.14, s: 0.6, r: 0.03, drive: 3.2 };
const FUNKBASS = { osc: 'sq', pw: 0.35, n: 1, sub: 0.75, subOct: 1, cut: 330, env: 2.6, fd: 0.055, fs: 0.12, q: 1.8, d: 0.12, s: 0.55, r: 0.03, drive: 1.4 };
const MOOG = { osc: 'saw', n: 2, det: 9, width: 0.2, cut: 900, env: 2.2, fd: 0.2, fs: 0.35, q: 3, d: 0.2, s: 0.75, r: 0.07, glide: 0.035, vib: 0.22, drive: 1.4, pole4: true };
const BRASS = { osc: 'saw', n: 3, det: 13, width: 0.7, cut: 900, env: 2.3, fa: 0.03, fd: 0.16, fs: 0.4, a: 0.012, d: 0.12, s: 0.7, r: 0.06, scoop: -0.8, hp: 160 };
const STRINGS = { osc: 'saw', n: 5, det: 20, width: 1, cut: 4200, a: 0.05, d: 0.4, s: 0.9, r: 0.22, hp: 350, vib: 0.12 };
const CLAV = { osc: 'sq', pw: 0.13, n: 1, cut: 1500, env: 2, fd: 0.06, q: 2.2, d: 0.09, s: 0.1, r: 0.02, hp: 420 };
const FLUTE = { osc: 'tri', n: 1, air: 0.09, cut: 3200, a: 0.03, d: 0.3, s: 0.85, r: 0.09, vib: 0.3, scoop: -0.5 };
const GTR = { body: 190, ring: 3, soft: 0.3, dull: 0.35 };
const DIST = { drive: 9, cab: 3600, ring: 5, soft: 0.2, dull: 0.4, pick: 0.12 };

const SONGS = [
// =============================== アンセム（EDM） ===============================
{ id: 'edm-a', genre: 'アンセム', name: '大合唱', about: 'ピアノから一気に開ける', bpm: 126, duck: 0.75, room: 0.86, wet: -25, ch: ['Am', 'F', 'C', 'G'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x.......')], clap: ['clap', x8('....x.......x...'), { rev: 0.5 }],
    oh: ['ohat', half(x8('').slice(0, 4), x8('..x...x...x...x.').slice(4)), { amp: 0.55 }], hat: ['hat', x8('-~o~-~o~-~o~-~o~'), { amp: 0.6 }],
    crash: ['crash', bars({ 1: 'x', 5: 'X' }), { amp: 0.5, rev: 0.4 }], roll: ['snare', bars({ 4: '............-o-x', 8: '........-o-oxxxX' }), { rev: 0.3, amp: 0.7 }], tamb: ['tamb', half(['', '', '', ''], x8('~.-.~.-.~.-.~.-.').slice(4)), { perc: 1 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: SAWBASS, n: comp('x..x..x..x..x.x.', ['A1', 'F1', 'C2', 'G1'], 2) },
    { s: 'chord', i: 'piano', n: comp('x..x..x..x..x.o.', ['A2+A3+C4+E4+A4', 'F2+A3+C4+F4+A4', 'C3+G3+C4+E4+G4', 'G2+G3+B3+D4+G4'], 3, 0.9), rev: 0.25 },
    { s: 'chord', i: 'synth', o: PAD, db: -1, n: half(['', '', '', ''], ['0 A3+C4+E4+A4 16', '0 A3+C4+F4+A4 16', '0 G3+C4+E4+G4 16', '0 G3+B3+D4+G4 16']), rev: 0.2 },
    { s: 'lead', i: 'synth', o: PLUCK, db: -3, dly: [3, 0.45, 0.35], rev: 0.3, n: half(['0 E5 3, 3 D5 3, 6 C5 4, 10 D5 2, 12 E5 2, 14 G5 2', '0 A5 3, 3 G5 3, 6 C5 4, 10 D5 2, 12 C5 2, 14 A4 2', '0 G4 3, 3 C5 3, 6 E5 4, 10 D5 2, 12 E5 2, 14 C5 2', '0 D5 3, 3 D5 3, 6 B4 4, 10 C5 2, 12 D5 4'], ['', '', '', '']) },
    { s: 'lead', i: 'synth', o: LEAD, dly: [3, 0.35, 0.22], rev: 0.35, n: half(['', '', '', ''], ['0 E5 3, 3 D5 3, 6 C5 4, 10 D5 2, 12 E5 2, 14 G5 2', '0 A5 3, 3 G5 3, 6 C5 4, 10 D5 2, 12 C5 2, 14 A4 2', '0 G5 3, 3 E5 3, 6 G5 4, 10 A5 2, 12 G5 2, 14 E5 2', '0 D5 3, 3 E5 3, 6 D5 6, 12 B4 2, 14 D5 2']) },
    { s: 'vox', i: 'voice', o: { v: 'o', n: 5 }, rev: 0.6, n: half(['', '', '', ''], ['0 E4 6, 6 C4 4, 10 D4 6', '0 A4 6, 6 C4 4, 10 D4 6', '0 G4 6, 6 E4 4, 10 D4 6', '0 D4 6, 6 D4 10']) },
  ] },
{ id: 'edm-b', genre: 'アンセム', name: '旅のギター', about: 'ギターと手拍子、口笛みたいなメロディ', bpm: 122, duck: 0.45, sw: 0.04, room: 0.8, ch: ['C', 'G', 'Am', 'F'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x..x..x.'), { dec: 0.13 }], clap: ['clap', x8('....x.......x...', '....x.......x.xx'), { rev: 0.6, f: 1300 }], stomp: ['taiko', x8('x.......x.......'), { amp: 0.35 }],
    tamb: ['tamb', x8('-.o.-.o.-.o.-.o.'), { perc: 1, amp: 0.8 }], shk: ['shaker', x8('o~-~o~-~o~-~o~-~'), { perc: 1 }], oh: ['ohat', half(['', '', '', ''], x8('..o...o...o...o.').slice(4)), { amp: 0.45 }], crash: ['crash', bars({ 1: 'o', 5: 'x' }), { amp: 0.4, rev: 0.3 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...SAWBASS, drive: 1.2, cut: 300 }, n: ['0 C2 3, 3 C2 3, 6 C2 2, 8 C2 4, 12 E2 2, 14 G2 2', '0 G1 3, 3 G1 3, 6 G1 2, 8 G1 4, 12 A1 2, 14 B1 2', '0 A1 3, 3 A1 3, 6 A1 2, 8 A1 4, 12 G1 2, 14 E2 2', '0 F1 3, 3 F1 3, 6 F1 2, 8 F1 4, 12 A1 2, 14 B1 2'] },
    { s: 'chord', i: 'string', o: GTR, strum: 0.009, n: comp('x..ox-xo..xo-xx-', ['C3+G3+C4+E4+G4', 'G2+D3+G3+B3+G4', 'A2+E3+A3+C4+E4', 'F2+C3+F3+A3+F4'], 3, 0.85), rev: 0.12 },
    { s: 'lead', i: 'synth', o: { osc: 'tri', n: 2, det: 7, cut: 5000, air: 0.05, a: 0.012, s: 0.8, r: 0.1, vib: 0.2, scoop: -1.2 }, dly: [3, 0.3, 0.25], rev: 0.4,
      n: ['0 E5 2, 2 G5 2, 4 G5 4, 8 E5 2, 10 D5 2, 12 C5 4', '0 D5 2, 2 D5 2, 4 E5 2, 6 D5 4, 10 B4 2, 12 G4 4', '0 C5 2, 2 E5 2, 4 E5 4, 8 D5 2, 10 C5 2, 12 A4 4', '0 C5 2, 2 C5 2, 4 D5 2, 6 C5 4, 10 A4 2, 12 C5 2, 14 D5 2',
        '0 E5 2, 2 G5 2, 4 G5 4, 8 A5 2, 10 G5 2, 12 E5 4', '0 D5 2, 2 D5 2, 4 E5 2, 6 D5 4, 10 B4 2, 12 D5 4', '0 C5 2, 2 E5 2, 4 E5 4, 8 G5 2, 10 E5 2, 12 D5 2, 14 C5 2', '0 A5 4, 4 G5 4, 8 E5 2, 10 D5 2, 12 C5 4'] },
    { s: 'lead', i: 'synth', o: { ...LEAD, cut: 3800 }, db: -4, rev: 0.3, n: half(['', '', '', ''], ['0 E4 2, 2 G4 2, 4 G4 4, 8 A4 2, 10 G4 2, 12 E4 4', '0 D4 2, 2 D4 2, 4 E4 2, 6 D4 4, 10 B3 2, 12 D4 4', '0 C4 2, 2 E4 2, 4 E4 4, 8 G4 2, 10 E4 2, 12 D4 2, 14 C4 2', '0 A4 4, 4 G4 4, 8 E4 2, 10 D4 2, 12 C4 4']) },
    { s: 'vox', i: 'voice', o: { v: 'e', v2: 'i', n: 6, h: 1, scoop: 3 }, gate: 0.8, rev: 0.7, n: ['', '12 G4 2 1', '', '12 A4 2 1'] },
  ] },
{ id: 'edm-c', genre: 'アンセム', name: '夜明け', about: 'きらきらした粒が少しずつ開いていく', bpm: 128, duck: 0.7, room: 0.88, wet: -24, ch: ['F', 'C', 'G', 'Am'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x...x.xx')], clap: ['clap', x8('....x.......x...'), { rev: 0.5 }], oh: ['ohat', x8('..x...x...x...x.'), { amp: 0.5 }], hat: ['hat', half(['', '', '', ''], x8('-~-~-~-~-~-~-~-~').slice(4)), { amp: 0.8 }],
    crash: ['crash', bars({ 1: 'o', 5: 'X' }), { amp: 0.5, rev: 0.4 }], rise: ['noise', bars({ 4: 'x', 8: 'x' }), { dur: 1.85, amp: 0.7, rev: 0.3 }], tom: ['tom', bars({ 4: '..........x.xx..', 8: '..........xxx...' }), { rev: 0.3, tune: 130 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: SAWBASS, n: comp('..x...x...x...xo', ['F1', 'C2', 'G1', 'A1'], 2) },
    { s: 'chord', i: 'synth', o: { ...PLUCK, cut: 500 }, dly: [3, 0.5, 0.4], rev: 0.25, n: arp(['F3+A3+C4+E4+A4', 'E3+G3+C4+E4+G4', 'D3+G3+B3+D4+G4', 'E3+A3+C4+E4+A4'], [0, 2, 3, 4, 2, 3, 1, 4]).concat(arp(['A3+C4+F4+A4+C5', 'G3+C4+E4+G4+C5', 'G3+B3+D4+G4+B4', 'A3+C4+E4+A4+C5'], [0, 2, 3, 4, 2, 3, 1, 4], 1, 1, 0.9)) },
    { s: 'chord', i: 'synth', o: PAD, db: -2, rev: 0.3, n: ['0 F3+A3+C4+A4 16', '0 E3+G3+C4+G4 16', '0 D3+G3+B3+G4 16', '0 E3+A3+C4+A4 16'] },
    { s: 'lead', i: 'synth', o: { ...LEAD, vib: 0.12, a: 0.01 }, dly: [6, 0.4, 0.3], rev: 0.45,
      n: ['0 A4 6, 6 C5 6, 12 D5 4', '0 E5 6, 6 D5 2, 8 C5 4, 12 G4 4', '0 D5 6, 6 B4 6, 12 C5 2, 14 D5 2', '0 E5 10, 10 D5 2, 12 C5 2, 14 B4 2', '0 A4 6, 6 C5 6, 12 D5 4', '0 E5 6, 6 G5 2, 8 E5 4, 12 C5 4', '0 G5 6, 6 D5 6, 12 E5 4', '0 A5 8, 8 G5 2, 10 E5 2, 12 D5 2, 14 C5 2'] },
  ] },

// =============================== ごちゃまぜハウス ===============================
{ id: 'house-a', genre: 'ごちゃまぜハウス', name: 'カーニバル', about: '太鼓と声と、うなるベースのお祭り', bpm: 127, sw: 0.14, duck: 0.5, room: 0.72, mix: { perc: -19.5, vox: -17 }, ch: ['Am', 'Am', 'Dm', 'Em'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x..xx..x.xx.'), { drive: 2.2 }], clap: ['clap', x8('....x.......x...', '....x.......x.ox'), { rev: 0.3 }], oh: ['ohat', x8('..x...x...x...x.'), { amp: 0.55 }], shk: ['shaker', x8('x-o-x-o-x-o-x-o-'), { perc: 1 }],
    cg: ['conga', x8('x..-..x...o..-x.', 'x..x..x..x..xxxx'), { perc: 1, rev: 0.15 }], ch: ['congah', x8('..o.o..o.-..o..o', '..o.o..oxx.o....'), { perc: 1, rev: 0.15 }], bell: ['bell', x8('x..x..x...x.x...'), { perc: 1, amp: 0.4 }],
    sn: ['snare', bars({ 2: '.......-.-.....o', 4: '..........o.oxox', 6: '.......-.-.....o', 8: '......o.o.oxoxxX' }), { tune: 260, dec: 0.05, rev: 0.2, amp: 0.6 }], crash: ['crash', bars({ 1: 'o', 5: 'o' }), { amp: 0.35 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: GROWL, gate: 0.8, n: ['0 A1 2, 3 A1 1, 6 A2 1, 7 G2 1, 10 A1 2, 13 C2 1, 14 D2 2', '0 A1 2, 3 A1 1, 6 A2 1, 7 G2 1, 10 E2 2, 13 G2 1, 14 E2 2', '0 D2 2, 3 D2 1, 6 D3 1, 7 C3 1, 10 D2 2, 13 F2 1, 14 G2 2', '0 E2 2, 3 E2 1, 6 E3 1, 7 D3 1, 10 E2 1, 11 G2 1, 13 G2 1, 14 E2 2'] },
    { s: 'chord', i: 'synth', o: { ...BRASS, cut: 1200 }, gate: 0.7, rev: 0.2, n: comp(['...x..x.........', '...x..x....x..x.'], ['A3+C4+E4+G4', 'A3+C4+E4+G4', 'A3+C4+D4+F4', 'G3+B3+D4+E4'], 1.4, 0.9) },
    { s: 'vox', i: 'voice', o: { n: 2, h: 0.5, size: 1.08 }, gate: 0.85, rev: 0.25, dly: [3, 0.3, 0.2],
      n: ['0 A4 1 .9 a, 2 A4 1 .7 a, 3 C5 2 .9 e, 7 A4 1 .7 o, 10 G4 1 .8 a, 11 A4 2 .9 e, 14 E5 1 .8 i', '0 A4 1 .9 a, 2 A4 1 .7 a, 3 D5 2 .9 e, 7 C5 1 .7 o, 10 A4 1 .8 a, 12 G4 2 .9 o', '0 D5 1 .9 a, 2 D5 1 .7 a, 3 F5 2 .9 e, 7 D5 1 .7 o, 10 C5 1 .8 a, 11 D5 2 .9 e, 14 A4 1 .8 i', '0 E5 1 .9 a, 2 E5 1 .7 a, 3 D5 2 .9 e, 7 B4 1 .7 o, 10 G4 1 .8 a, 12 E4 1 .9 o, 13 G4 1 .9 o, 14 B4 2 .9 e'] },
    { s: 'lead', i: 'synth', o: { ...BRASS, cut: 1500, n: 4 }, gate: 0.75, rev: 0.2, n: half(['', '', '', ''], ['8 E5 1, 9 G5 1, 10 A5 3, 14 G5 1', '0 E5 3, 8 E5 1, 9 G5 1, 10 A5 2, 12 C6 2', '0 A5 3, 8 F5 1, 9 A5 1, 10 D6 3, 14 C6 1', '0 B5 2, 3 G5 2, 6 E5 2, 9 G5 1, 10 E5 1, 11 D5 1, 12 B4 2']) },
  ] },
{ id: 'house-b', genre: 'ごちゃまぜハウス', name: 'オルガン', about: 'はねるオルガンと、高い声の切り貼り', bpm: 125, sw: 0.26, duck: 0.45, room: 0.74, mix: { vox: -16.5, bass: -16 }, ch: ['Dm', 'F', 'Em', 'Am'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x..xx..x'), { dec: 0.14 }], clap: ['clap', x8('....x.......x...', '....x..x....x..x'), { rev: 0.3, f: 1700 }], oh: ['ohat', x8('..x...x...x...x.'), { amp: 0.5, dec: 0.09 }], hat: ['hat', x8('.-.o.-.o.-.o.-.x'), { amp: 0.7 }],
    rim: ['rim', x8('...x..-..x....-.', '...x..x..x..x.x.'), { perc: 1, rev: 0.2 }], shk: ['shaker', x8('-~o~-~o~-~o~-~o~'), { perc: 1 }], sn: ['snare', x8('.........-.....-', '.........-.-oxoX'), { tune: 230, dec: 0.04, amp: 0.7 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'sin', n: 1, sub: 0.4, subOct: 2, cut: 2000, d: 0.12, s: 0.35, r: 0.04, drive: 2, scoop: 5 }, gate: 0.9, n: ['0 D2 2, 3 D2 2, 7 D2 1, 9 A1 1, 10 D2 2, 14 C2 1, 15 D2 1', '0 F1 2, 3 F1 2, 7 F1 1, 9 C2 1, 10 F1 2, 14 G1 1, 15 A1 1', '0 E2 2, 3 E2 2, 7 E2 1, 9 B1 1, 10 E2 2, 14 D2 1, 15 E2 1', '0 A1 2, 3 A1 2, 7 A1 1, 9 E2 1, 10 A1 2, 14 G1 1, 15 A1 1'] },
    { s: 'chord', i: 'organ', gate: 0.7, rev: 0.12, n: comp(['x..x..x...x..x..', 'x..x..x...x.o..x'], ['F3+A3+C4+E4', 'A3+C4+E4+G4', 'G3+B3+D4+F4', 'G3+B3+C4+E4'], 2, 0.85) },
    { s: 'lead', i: 'piano', db: -1, rev: 0.25, n: half(['', '', '', ''], comp('..x..x..x..x.x..', ['D4+F4+A4+D5', 'C4+F4+A4+C5', 'B3+E4+G4+B4', 'C4+E4+A4+C5'], 2, 0.85)) },
    { s: 'vox', i: 'voice', o: { n: 2, h: 0.3, size: 1.22, scoop: 2.5 }, gate: 0.9, dly: [3, 0.4, 0.28], rev: 0.3,
      n: ['0 A5 2 .9 a, 3 A5 1 .8 a, 4 G5 1 .7 e, 6 F5 2 .9 o, 9 D5 1 .7 a, 11 F5 2 .9 e, 14 G5 1 .8 a', '0 A5 3 .9 a, 6 C5 1 .8 u, 7 D5 1 .8 u, 9 F5 1 .8 a, 10 G5 3 .9 e', '0 G5 2 .9 a, 3 G5 1 .8 a, 4 E5 1 .7 e, 6 D5 2 .9 o, 9 B4 1 .7 a, 11 D5 2 .9 e, 14 E5 1 .8 a', '0 C5 3 .9 a, 6 A4 1 .8 u, 7 C5 1 .8 u, 9 D5 1 .8 a, 10 E5 2 .9 e, 13 G5 1 .9 a, 14 G5 1 .9 a, 15 G5 1 .9 a'] },
  ] },
{ id: 'house-c', genre: 'ごちゃまぜハウス', name: '地下クラブ', about: '荒っぽいベースと、サイレンみたいな音', bpm: 129, sw: 0.1, duck: 0.6, warm: 1.8, room: 0.76, mix: { bass: -15, lead: -19 }, ch: ['Am', 'Am', 'F', 'G'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x.......'), { drive: 3, click: 0.8 }], clap: ['clap', x8('....x.......x...'), { rev: 0.25, f: 1900 }], oh: ['ohat', x8('..X...X...X...X.'), { amp: 0.6, dec: 0.1 }], hat: ['hat', x8('--o---o---o---ox'), { amp: 0.7 }],
    sn: ['snare', x8('.......o..o.....', '........xxxxXXXX'), { tune: 330, dec: 0.045, rev: 0.35 }], tom: ['tom', x8('...........o..x.', '..x..x..........'), { tune: 95, rev: 0.2 }], bell: ['bell', half(['', '', '', ''], x8('..x..x..x..x..x.').slice(4)), { perc: 1, amp: 0.5 }], crash: ['crash', bars({ 1: 'x', 5: 'x' }), { amp: 0.4 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...GROWL, n: 3, det: 22, width: 0.5, drive: 4, cut: 340, q: 3 }, gate: 0.85, n: ['0 A1 1, 1 A1 1, 3 A1 2, 6 C2 1, 7 A1 1, 9 A1 1, 10 G1 2, 13 A2 1, 14 E2 1, 15 G2 1', '0 A1 1, 1 A1 1, 3 A1 2, 6 D2 1, 7 C2 1, 9 A1 1, 10 E2 2, 12 D2 2, 14 C2 1, 15 G1 1', '0 F1 1, 1 F1 1, 3 F1 2, 6 A1 1, 7 F1 1, 9 F1 1, 10 C2 2, 13 F2 1, 14 E2 1, 15 C2 1', '0 G1 1, 1 G1 1, 3 G1 2, 6 B1 1, 7 G1 1, 9 G1 1, 10 D2 2, 12 B1 1, 13 D2 1, 14 E2 1, 15 G2 1'] },
    { s: 'chord', i: 'synth', o: { ...PAD, cut: 1800, a: 0.003, d: 0.1, s: 0.3, r: 0.05 }, gate: 0.6, dly: [3, 0.5, 0.35], rev: 0.25, n: comp(['..x.......x.....', '..x...x...x..x..'], ['A3+C4+E4+G4', 'A3+C4+E4+G4', 'A3+C4+E4+F4', 'G3+B3+D4+F4'], 1, 0.9) },
    { s: 'lead', i: 'synth', o: { osc: 'sq', n: 2, det: 14, cut: 2600, q: 2, env: 1, glide: 0.06, s: 0.8, r: 0.05, lfo: 4.2, lfoAmt: 0.5, drive: 1.5, hp: 400 }, dly: [3, 0.4, 0.3], rev: 0.3, n: ['', '8 E5 2, 10 A5 4, 14 G5 2', '', '8 D5 2, 10 G5 3, 13 B5 3', '0 A5 6, 6 E5 2, 8 E5 2, 10 A5 4, 14 G5 2', '0 A5 6, 8 C6 2, 10 A5 4, 14 G5 2', '0 A5 6, 6 F5 2, 8 F5 2, 10 C6 4, 14 A5 2', '0 B5 4, 4 G5 4, 8 D5 2, 10 G5 2, 12 B5 4'] },
    { s: 'vox', i: 'voice', o: { n: 1, h: 0.8, size: 0.86, scoop: 4 }, gate: 0.8, rev: 0.2, n: ['4 A3 1 .9 e, 6 A3 1 .7 o, 12 C4 1 .9 e, 14 A3 1 .8 o', '4 A3 1 .9 e, 6 A3 1 .7 o, 12 E4 1 .9 a, 13 E4 1 .7 a, 14 D4 1 .9 a, 15 C4 1 .8 a'] },
  ] },

// =============================== ファンク ===============================
{ id: 'funk-a', genre: 'ファンク', name: 'ミラーボール', about: '動き回るベースと弦、踊れるディスコ', bpm: 118, sw: 0.08, duck: 0.15, room: 0.74, wet: -28, mix: { bass: -15.5, perc: -21.5 }, ch: ['Dm', 'G', 'C', 'Am'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x..x..x.'), { dec: 0.1, f0: 90, drive: 1.3 }], sn: ['snare', x8('....x..-.-..x..-', '....x..-.-..xoxX'), { tune: 205, rev: 0.2 }], clap: ['clap', x8('....o.......o...'), { amp: 0.5, rev: 0.2 }],
    hat: ['hat', x8('x-.ox-.ox-.ox-.o'), { amp: 0.75 }], oh: ['ohat', x8('..x...x...x...x.'), { amp: 0.5, dec: 0.08 }], cg: ['conga', x8('..-...x...-..xo.'), { perc: 1, rev: 0.15 }], ch: ['congah', x8('x..-o...o.-.o...'), { perc: 1, rev: 0.15 }], tamb: ['tamb', half(['', '', '', ''], x8('-~o~-~o~-~o~-~o~').slice(4)), { perc: 1 }], crash: ['crash', bars({ 1: 'o', 5: 'x' }), { amp: 0.35 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: FUNKBASS, gate: 0.82, n: ['0 D2 2 .95, 3 D2 1 .5, 4 D3 1 .9, 6 C3 1 .7, 7 D3 1 .85, 10 A2 1 .8, 11 C3 1 .7, 12 D2 1 .9, 14 F2 1 .8, 15 G2 1 .7', '0 G1 2 .95, 3 G1 1 .5, 4 G2 1 .9, 6 F2 1 .7, 7 G2 1 .85, 10 D2 1 .8, 11 F2 1 .7, 12 G1 1 .9, 14 A1 1 .8, 15 B1 1 .7', '0 C2 2 .95, 3 C2 1 .5, 4 C3 1 .9, 6 B2 1 .7, 7 C3 1 .85, 10 G2 1 .8, 11 A2 1 .7, 12 C2 1 .9, 14 B1 2 .8', '0 A1 2 .95, 3 A1 1 .5, 4 A2 1 .9, 6 G2 1 .7, 7 A2 1 .85, 10 E2 1 .8, 11 G2 1 .7, 12 A1 1 .9, 13 B1 1 .7, 14 C2 1 .8, 15 C2 1 .6'] },
    { s: 'chord', i: 'rhodes', rev: 0.15, n: comp(['x..x..-.x..o..x.', '..x..x..o..x..o.'], ['F3+A3+C4+E4', 'F3+A3+B3+E4', 'E3+G3+B3+D4', 'G3+B3+C4+E4'], 3, 0.85) },
    { s: 'chord', i: 'synth', o: { ...CLAV, lfo: 0.98, lfoAmt: 1 }, db: -5, gate: 0.45, n: comp('x-.xx-.-x-xx.-x-', ['A4+C5+E5', 'A4+B4+E5', 'G4+B4+D5', 'G4+C5+E5'], 1, 0.8) },
    { s: 'lead', i: 'synth', o: STRINGS, rev: 0.35, n: ['0 A5 6, 8 F5 4, 12 E5 2, 14 F5 2', '0 E5 6, 8 D5 2, 10 E5 2, 12 F5 2, 14 G5 2', '0 G5 8, 10 E5 2, 12 D5 2, 14 C5 2', '0 E5 6, 8 A5 1, 9 B5 1, 10 C6 1, 11 B5 1, 12 A5 1, 13 G5 1, 14 E5 1, 15 G5 1'] },
    { s: 'lead', i: 'synth', o: MOOG, db: 1, gate: 0.9, dly: [3, 0.25, 0.15], n: half(['', '', '', ''], ['2 A4 2, 4 C5 2, 6 D5 4, 11 C5 1, 12 D5 2, 14 F5 2', '0 E5 3, 3 D5 1, 4 B4 4, 10 A4 1, 11 B4 1, 12 D5 4', '2 G4 2, 4 B4 2, 6 D5 2, 8 E5 4, 13 D5 1, 14 E5 2', '0 G5 2, 2 E5 2, 4 D5 2, 6 C5 2, 8 A4 6']) },
  ] },
{ id: 'funk-b', genre: 'ファンク', name: '宇宙ファンク', about: 'ねばるシンセと、詰まったビート', bpm: 106, sw: 0.16, duck: 0.1, warm: 1.6, room: 0.7, wet: -29, mix: { bass: -15 }, ch: ['Em', 'Am', 'Em', 'Am'],
  drums: {
    kick: ['kick', half(['x..x......x..x..', 'x..x...x..x.....', 'x..x......x..x..', 'x..x...x..x.....'], ['x..x......x..x..', 'x..x...x..x..x..', 'x..x......x..x..', 'x.xx..x...x.....']), { dec: 0.1, drive: 1.8 }], sn: ['snare', x8('-...x..-.-..x.-.', '....x..-.-.-x.xx'), { tune: 215, rev: 0.15 }],
    hat: ['hat', x8('x-o-x-o-x-o-x-o.'), { amp: 0.8 }], oh: ['ohat', x8('..............x.'), { amp: 0.6, dec: 0.1 }], cg: ['conga', half(['', '', '', ''], x8('..x..-..x..x..-.').slice(4)), { perc: 1 }], bell: ['bell', x8('x...x...x...x...'), { perc: 1, amp: 0.3 }], crash: ['crash', bars({ 1: 'o', 5: 'o' }), { amp: 0.35 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...FUNKBASS, osc: 'saw', q: 2.6, env: 3, drive: 2 }, gate: 0.85, n: ['0 E2 2 .95, 3 E2 1 .8, 5 E3 1 .8, 6 D3 1 .7, 8 E2 1 .6, 10 B1 1 .8, 11 D2 1 .8, 13 D2 1 .7, 14 E2 2 .9', '0 A1 2 .95, 3 A1 1 .8, 5 A2 1 .8, 6 G2 1 .7, 7 A2 1 .7, 10 E2 1 .8, 11 G2 1 .8, 12 A2 1 .7, 14 D2 1 .8, 15 D2 1 .6', '0 E2 2 .95, 3 E2 1 .8, 5 E3 1 .8, 6 D3 1 .7, 8 E2 1 .6, 10 B1 1 .8, 11 D2 1 .8, 13 D2 1 .7, 14 E2 2 .9', '0 A1 2 .95, 3 C2 1 .8, 5 D2 1 .8, 6 E2 1 .8, 8 G2 1 .8, 10 A2 1 .9, 11 G2 1 .8, 12 E2 1 .8, 13 D2 1 .8, 14 B1 2 .8'] },
    { s: 'chord', i: 'synth', o: CLAV, gate: 0.55, rev: 0.08, n: comp(['x.-x.-x.-.x-.x.-', 'x.-x.-x.-x.x.-x.'], ['G4+B4+D5', 'G4+C5+E5', 'G4+B4+D5', 'A4+C5+E5'], 1, 0.9) },
    { s: 'chord', i: 'rhodes', db: -2, rev: 0.2, n: comp(['x.......o..x....', 'x......x........'], ['G3+B3+D4+E4', 'G3+B3+C4+E4', 'G3+B3+D4+E4', 'G3+B3+C4+E4'], 7, 0.7) },
    { s: 'lead', i: 'synth', o: { ...MOOG, q: 5, env: 2.8, glide: 0.05 }, dly: [3, 0.35, 0.25], rev: 0.15, n: ['2 B4 1, 3 D5 1, 4 E5 4, 10 D5 1, 11 E5 1, 12 G5 3', '0 E5 2, 3 D5 1, 4 C5 2, 6 A4 4', '2 B4 1, 3 D5 1, 4 E5 4, 10 G5 1, 11 A5 1, 12 B5 3', '0 A5 2, 3 G5 1, 4 E5 2, 6 D5 1, 7 E5 4', '2 B4 1, 3 D5 1, 4 E5 2, 6 D5 1, 7 E5 1, 8 G5 2, 11 E5 1, 12 D5 2, 14 B4 2', '0 C5 2, 3 A4 1, 4 C5 1, 5 D5 1, 6 E5 4, 12 G5 1, 13 E5 1, 14 D5 1', '0 E5 3, 4 E5 1, 5 G5 1, 6 A5 2, 8 B5 4, 13 A5 1, 14 G5 1', '0 A5 1, 1 G5 1, 2 E5 1, 3 D5 1, 4 C5 1, 5 A4 1, 6 C5 1, 7 D5 1, 8 E5 6'] },
  ] },
{ id: 'funk-c', genre: 'ファンク', name: '夜のドライブ', about: 'おしゃれな和音に、笛のメロディ', bpm: 98, sw: 0.18, duck: 0.15, room: 0.8, wet: -25, mix: { bass: -16 }, ch: ['F', 'Em', 'Dm', 'C'],
  drums: {
    kick: ['kick', x8('x.....x...x.....', 'x.....x...xx....'), { dec: 0.13, f0: 90 }], sn: ['snare', x8('....x..-.-..x...', '....x..-.-..x.ox'), { tune: 185, rev: 0.25 }], rim: ['rim', half(x8('.......x..x.....').slice(0, 4), ['', '', '', '']), { perc: 1, rev: 0.3 }],
    hat: ['hat', x8('x-o-x-o-x-o-x-ox'), { amp: 0.7 }], ride: ['ride', half(['', '', '', ''], x8('x...x.-.x...x.-.').slice(4)), { amp: 0.35 }], shk: ['shaker', x8('-~o~-~o~-~o~-~o~'), { perc: 1 }], cg: ['conga', x8('...-..o....x..o.'), { perc: 1, rev: 0.2 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...FUNKBASS, osc: 'tri', cut: 600, env: 1.2, drive: 1.6 }, gate: 0.95, n: ['0 F1 4, 6 F1 1, 7 C2 1, 10 F1 2, 13 A1 1, 14 C2 1, 15 D2 1', '0 E2 4, 6 E2 1, 7 B1 1, 10 E2 2, 13 D2 1, 14 B1 1, 15 E2 1', '0 D2 4, 6 D2 1, 7 A1 1, 10 D2 2, 13 F2 1, 14 E2 1, 15 D2 1', '0 C2 4, 6 C2 1, 7 G1 1, 10 C2 2, 12 G1 1, 13 A1 1, 14 C2 1, 15 E2 1'] },
    { s: 'chord', i: 'rhodes', rev: 0.25, n: comp(['x.....o...x..o..', 'x..o......x.....'], ['A3+C4+E4+G4', 'G3+B3+D4+E4', 'F3+A3+C4+E4', 'E3+G3+B3+D4'], 7, 0.75) },
    { s: 'lead', i: 'synth', o: FLUTE, dly: [6, 0.3, 0.25], rev: 0.45, n: ['0 C5 3, 3 D5 1, 4 E5 6, 12 G5 2, 14 E5 2', '0 D5 6, 7 B4 1, 8 D5 2, 10 E5 4', '0 F5 3, 3 E5 1, 4 D5 4, 9 C5 1, 10 D5 2, 12 A4 4', '0 C5 4, 5 B4 1, 6 C5 2, 8 G4 6', '0 C5 3, 3 D5 1, 4 E5 4, 8 G5 2, 10 A5 4', '0 G5 3, 3 E5 1, 4 D5 4, 9 E5 1, 10 G5 2, 12 B5 3', '0 A5 4, 4 G5 2, 6 F5 2, 8 E5 2, 10 D5 2, 12 C5 2, 14 D5 2', '0 E5 8, 10 D5 2, 12 C5 4'] },
    { s: 'lead', i: 'synth', o: { ...STRINGS, cut: 2600 }, db: -6, rev: 0.4, n: half(['', '', '', ''], ['0 A4+E5 16', '0 G4+D5 16', '0 F4+C5 16', '0 E4+B4 16']) },
  ] },

// =============================== 不思議ポップ ===============================
{ id: 'pop-a', genre: '不思議ポップ', name: '声のおもちゃ', about: '切りきざんだ声と木琴、大きい低音', bpm: 92, sw: 0.1, duck: 0.35, room: 0.78, mix: { vox: -16, bass: -17.5 }, ch: ['F', 'G', 'Em', 'Am'],
  drums: {
    kick: ['kick', half(['x.....x...x.....', 'x......x..x.....', 'x.....x...x.....', 'x..x......x..x..'], ['x.....x...x.....', 'x......x..x..x..', 'x.....x...x.....', 'x..x..x...xx....']), { dec: 0.2, drive: 2 }], snap: ['snap', x8('....x.......x...'), { rev: 0.5 }], clap: ['clap', half(['', '', '', ''], x8('....x.......x...').slice(4)), { rev: 0.35 }],
    hat: ['hat', x8('x.o.x.oxx.o.x.x.', 'x.o.x.oxxxxxx.x.'), { amp: 0.75, roll: [30, 62, 94, 126] }], oh: ['ohat', x8('..........x.....'), { amp: 0.4 }], rim: ['rim', x8('..x....x..x...o.'), { perc: 1, rev: 0.25 }], sn: ['snare', bars({ 4: '..............ox', 8: '............oxoX' }), { tune: 300, dec: 0.05, rev: 0.3 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'sin', n: 1, sub: 0.3, subOct: 2, cut: 1600, d: 0.5, s: 0.7, r: 0.1, drive: 2.6, glide: 0.05 }, n: ['0 F1 5, 6 F1 3, 10 F1 4, 14 A1 2', '0 G1 6, 7 G1 2, 10 G1 4, 14 B1 2', '0 E1 5, 6 E1 3, 10 E1 4, 14 G1 2', '0 A1 3, 3 A1 5, 10 A1 3, 13 G1 3'] },
    { s: 'chord', i: 'mallet', dly: [3, 0.35, 0.3], rev: 0.25, n: ['0 A4 2, 2 C5 2, 4 F5 1, 5 E5 2, 7 C5 1, 8 A4 2, 10 C5 1, 11 E5 2, 13 C5 1, 14 A4 2', '0 B4 2, 2 D5 2, 4 G5 1, 5 F5 2, 7 D5 1, 8 B4 2, 10 D5 1, 11 G5 2, 13 D5 1, 14 B4 2', '0 G4 2, 2 B4 2, 4 E5 1, 5 D5 2, 7 B4 1, 8 G4 2, 10 B4 1, 11 E5 2, 13 B4 1, 14 G4 2', '0 A4 2, 2 C5 2, 4 E5 1, 5 G5 2, 7 E5 1, 8 C5 2, 10 E5 1, 11 A5 2, 13 G5 1, 14 E5 2'] },
    { s: 'chord', i: 'piano', db: -1, rev: 0.3, n: comp(['x.....x...x.....', 'x......o..x.....'], ['F3+A3+C4+E4', 'G3+B3+D4+F4', 'E3+G3+B3+D4', 'A3+C4+E4+G4'], 5, 0.7) },
    { s: 'vox', i: 'voice', o: { n: 2, h: 0.4, size: 1.12, scoop: 2 }, gate: 0.85, dly: [3, 0.3, 0.2], rev: 0.25,
      n: ['0 C5 1 .9 a, 1 C5 1 .7 a, 3 E5 1 .9 i, 4 D5 2 .9 o, 6 C5 1 .8 a, 8 A4 1 .8 u, 9 C5 1 .8 u, 10 D5 2 .9 e, 13 E5 1 .9 a, 14 G5 2 .9 a', '0 D5 1 .9 a, 1 D5 1 .7 a, 3 G5 1 .9 i, 4 E5 2 .9 o, 6 D5 1 .8 a, 8 B4 1 .8 u, 9 D5 1 .8 u, 10 E5 2 .9 e, 12 D5 3 .9 o', '0 B4 1 .9 a, 1 B4 1 .7 a, 3 E5 1 .9 i, 4 D5 2 .9 o, 6 B4 1 .8 a, 8 G4 1 .8 u, 9 B4 1 .8 u, 10 D5 2 .9 e, 13 E5 1 .9 a, 14 D5 2 .9 a', '0 C5 2 .9 a, 3 E5 1 .9 i, 4 A5 3 .95 a, 8 G5 1 .8 e, 9 E5 1 .8 e, 10 D5 1 .9 o, 11 C5 1 .8 o, 12 A4 3 .9 a'] },
    { s: 'lead', i: 'synth', o: { ...LEAD, n: 3, cut: 2600 }, db: -2, gate: 0.95, rev: 0.35, n: half(['', '', '', ''], ['0 A5 6, 8 G5 2, 10 E5 6', '0 D5 6, 8 E5 2, 10 G5 6', '0 E5 6, 8 D5 2, 10 B4 6', '0 C5 4, 4 D5 2, 6 E5 2, 8 A4 8']) },
  ] },
{ id: 'pop-b', genre: '不思議ポップ', name: '全力疾走', about: '走るドラムとギター、泣きのメロディ', bpm: 164, duck: 0.12, warm: 1.7, room: 0.78, wet: -28, mix: { chord: -19, lead: -16.5 }, ch: ['F', 'G', 'Em', 'Am'],
  drums: {
    kick: ['kick', half(['x.....x.x.x.....', 'x.....x.x.x...x.', 'x.....x.x.x.....', 'x..x..x.x.x.....'], ['x.x...x.x.x.....', 'x.x...x.x.x...x.', 'x.x...x.x.x.....', 'x.x...x.x.......']), { dec: 0.09, click: 0.8 }], sn: ['snare', x8('....x.......x...', '....x...xoxxxxXX'), { tune: 200, rev: 0.25, dec: 0.09 }],
    hat: ['hat', half(x8('x.o.x.o.x.o.x.o.').slice(0, 4), ['', '', '', '']), { amp: 0.9 }], ride: ['ride', half(['', '', '', ''], x8('x.o.x.o.x.o.x.o.').slice(4)), { amp: 0.6 }], tamb: ['tamb', half(['', '', '', ''], x8('..o...o...o...o.').slice(4)), { perc: 1 }], crash: ['crash', bars({ 1: 'x', 5: 'X', 7: 'o' }), { amp: 0.6, rev: 0.2 }], tom: ['tom', bars({ 4: '..........xxoxx.' }), { tune: 120, rev: 0.2 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...SAWBASS, drive: 2.4, cut: 700, env: 1.4 }, n: comp('x.x.x.x.x.x.x.x.', ['F1', 'G1', 'E1', 'A1'], 2) },
    { s: 'chord', i: 'string', o: { ...DIST, pan: -0.7 }, strum: 0.004, n: comp(['x.....x...x.....', 'x.....x...x.x...'], ['F2+C3+F3', 'G2+D3+G3', 'E2+B2+E3', 'A2+E3+A3'], 6, 0.9), rev: 0.1 },
    { s: 'chord', i: 'string', o: { ...DIST, pan: 0.7, drive: 7 }, strum: 0.005, n: comp(['x.x.x.x.x.x.x.x.'], ['F3+C4', 'G3+D4', 'E3+B3', 'A3+E4'], 2, 0.8), rev: 0.1 },
    { s: 'chord', i: 'piano', db: -3, rev: 0.2, n: arp(['F4+A4+C5+E5', 'G4+B4+D5+F5', 'E4+G4+B4+D5', 'A4+C5+E5+G5'], [0, 2, 1, 3, 2, 1, 3, 2], 2, 2, 0.8) },
    { s: 'lead', i: 'synth', o: { osc: 'saw', n: 3, det: 10, width: 0.4, cut: 3600, env: 0.8, a: 0.008, s: 0.85, r: 0.08, vib: 0.3, scoop: -1, drive: 1.6, hp: 300 }, dly: [6, 0.3, 0.2], rev: 0.35,
      n: ['0 A4 2, 2 C5 2, 4 D5 2, 6 E5 6, 12 D5 2, 14 C5 2', '0 D5 4, 4 B4 2, 6 G4 4, 12 A4 2, 14 B4 2', '0 G4 2, 2 B4 2, 4 D5 2, 6 E5 4, 10 G5 4, 14 E5 2', '0 C5 4, 4 D5 2, 6 C5 2, 8 A4 8', '0 C5 2, 2 E5 2, 4 F5 2, 6 A5 6, 12 G5 2, 14 E5 2', '0 G5 4, 4 F5 2, 6 D5 4, 12 E5 2, 14 F5 2', '0 G5 2, 2 F5 2, 4 E5 2, 6 B4 4, 10 D5 2, 12 E5 4', '0 A5 6, 6 G5 2, 8 E5 4, 12 C5 2, 14 D5 2'] },
  ] },
{ id: 'pop-c', genre: '不思議ポップ', name: 'おばけの祭り', about: '和太鼓と三味線、ちょっと怪しい', bpm: 134, sw: 0.12, duck: 0.3, warm: 1.5, room: 0.8, mix: { lead: -16.5, perc: -20 }, ch: ['Am', 'F', 'G', 'Am'],
  drums: {
    kick: ['kick', x8(FOUR, 'x...x...x..x....'), { dec: 0.12 }], taiko: ['taiko', x8('x..x..x.x..x.xx.', 'x..x..x.xxxxxxxX'), { rev: 0.35, amp: 0.8 }], clap: ['clap', x8('....x.......x..x'), { rev: 0.35, f: 1700 }], rim: ['rim', x8('x.oox.oox.oox.oo'), { perc: 1, amp: 0.8 }], bell: ['bell', x8('..x...x...x...x.'), { perc: 1, amp: 0.5, rev: 0.2 }], hat: ['hat', half(['', '', '', ''], x8('-x-o-x-o-x-o-x-o').slice(4)), { amp: 0.8 }], crash: ['crash', bars({ 1: 'o', 5: 'x' }), { amp: 0.4 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...GROWL, drive: 2.2, q: 2 }, gate: 0.85, n: ['0 A1 2, 3 A1 2, 6 A1 2, 8 A1 2, 11 G1 2, 14 A1 2', '0 F1 2, 3 F1 2, 6 F1 2, 8 F1 2, 11 G1 2, 14 A1 2', '0 G1 2, 3 G1 2, 6 G1 2, 8 G1 2, 11 A1 2, 14 B1 2', '0 A1 2, 3 A1 2, 6 A1 2, 8 E2 2, 11 D2 2, 14 C2 2'] },
    { s: 'chord', i: 'synth', o: { ...PAD, cut: 1500, n: 5 }, gate: 0.8, rev: 0.25, n: comp('x..x..x.x..x..x.', ['A3+C4+E4', 'A3+C4+F4', 'G3+B3+D4', 'A3+C4+E4'], 2, 0.8) },
    { s: 'lead', i: 'string', o: { ring: 0.9, soft: 0.05, dull: 0.15, pick: 0.08, buzz: 2, body: 420 }, dly: [3, 0.25, 0.18], rev: 0.2,
      n: ['0 A4 1, 1 A4 1, 2 C5 1, 3 D5 2, 5 E5 1, 6 E5 2, 8 G5 1, 9 E5 1, 10 D5 1, 11 E5 3, 14 D5 1, 15 C5 1', '0 C5 1, 1 C5 1, 2 D5 1, 3 C5 2, 5 A4 1, 6 A4 2, 8 C5 1, 9 A4 1, 10 G4 1, 11 A4 4', '0 G4 1, 1 G4 1, 2 A4 1, 3 B4 2, 5 D5 1, 6 D5 2, 8 E5 1, 9 D5 1, 10 B4 1, 11 D5 3, 14 E5 1, 15 G5 1', '0 A5 2, 2 G5 1, 3 E5 2, 5 D5 1, 6 C5 2, 8 D5 1, 9 C5 1, 10 A4 1, 11 A4 4'] },
    { s: 'lead', i: 'synth', o: { ...FLUTE, vib: 0.5, scoop: -2 }, db: -1, rev: 0.5, n: half(['', '', '', ''], ['0 E5 8, 8 D5 2, 10 E5 6', '0 F5 6, 6 E5 2, 8 C5 8', '0 D5 8, 8 E5 2, 10 G5 6', '0 E5 6, 6 D5 2, 8 A4 8']) },
    { s: 'vox', i: 'voice', o: { v: 'o', n: 4, h: 0.6, size: 0.92, scoop: 3 }, rev: 0.45, gate: 0.8, n: ['', '14 A3 2 .9 a', '', '8 A3 1 .9 a, 10 C4 1 .8 o, 12 A3 3 .95 a'] },
  ] },

// =============================== ドラムンベース ===============================
{ id: 'dnb-a', genre: 'ドラムンベース', name: '流れ星', about: 'やわらかい和音の上を、速いドラムが走る', bpm: 172, duck: 0.3, warm: 1.7, room: 0.87, wet: -24, mix: { bass: -15.5, chord: -19.5 }, ch: ['F', 'Em', 'Dm', 'Am'],
  drums: {
    kick: ['kick', half(['x.........x.....', 'x.........x.....', 'x.........x.....', 'x..x......x.....'], ['x.x.......xx....', 'x.x.......x.....', 'x.x.......xx....', '..xx......x..x..']), { dec: 0.09, click: 0.7 }], sn: ['snare', half(['....x..-.-..x..-', '....x..-.-..x...', '....x..-.-..x..-', '....x..-.-..x.o.'], ['....x..o.-..x..-', '....x..-.o..x..-', '....x..o.-..x..-', '....x..o.o.ox.xX']), { tune: 215, dec: 0.075, rev: 0.2 }],
    hat: ['hat', x8('x.o.x.o.x.o.x.o.'), { amp: 0.8 }], ride: ['ride', half(['', '', '', ''], x8('x.x.x.x.x.x.x.x.').slice(4)), { amp: 0.4 }], shk: ['shaker', x8('-o-o-o-o-o-o-o-o'), { perc: 1 }], crash: ['crash', bars({ 1: 'x', 5: 'x' }), { amp: 0.4, rev: 0.4 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'sin', n: 1, sub: 0.35, subOct: 2, cut: 1500, a: 0.01, d: 0.6, s: 0.8, r: 0.08, drive: 2.4 }, n: ['0 F1 9, 10 F1 4, 14 A1 2', '0 E1 9, 10 E1 4, 14 G1 2', '0 D2 9, 10 D2 4, 14 C2 2', '0 A1 9, 10 G1 6'] },
    { s: 'chord', i: 'rhodes', rev: 0.4, dly: [6, 0.35, 0.25], n: ['0 A3+C4+E4+G4 10 .8, 10 A3+C4+E4+G4 6 .6', '0 G3+B3+D4+E4 10 .8, 10 G3+B3+D4+E4 6 .6', '0 F3+A3+C4+E4 10 .8, 10 F3+A3+C4+E4 6 .6', '0 G3+B3+C4+E4 10 .8, 10 G3+B3+C4+E4 6 .6'] },
    { s: 'chord', i: 'synth', o: { ...PAD, cut: 1500, a: 0.12, r: 0.4 }, db: -3, rev: 0.4, n: ['0 A4+C5+E5 16', '0 G4+B4+E5 16', '0 A4+C5+F5 16', '0 G4+C5+E5 16'] },
    { s: 'lead', i: 'bell', dly: [6, 0.45, 0.4], rev: 0.4, n: ['0 E5 4, 6 G5 2, 8 A5 4, 14 G5 2', '0 E5 6, 8 D5 4, 12 B4 4', '0 C5 4, 6 D5 2, 8 F5 4, 14 E5 2', '0 D5 6, 8 C5 8'] },
    { s: 'vox', i: 'voice', o: { n: 3, v: 'a', size: 1.1, scoop: 2 }, dly: [6, 0.4, 0.35], rev: 0.6, n: half(['', '', '', '8 A4 2 .7 a, 11 C5 2 .8 a, 14 D5 2 .8 a'], ['0 E5 5 .9 a, 6 D5 1 .7 a, 7 C5 3 .8 o', '0 B4 5 .9 a, 8 D5 2 .8 e, 10 E5 5 .9 a', '0 F5 5 .9 a, 6 E5 1 .7 a, 7 D5 3 .8 o', '0 C5 5 .9 a, 8 A4 7 .9 a']) },
  ] },
{ id: 'dnb-b', genre: 'ドラムンベース', name: '怪獣', about: 'うなって暴れるベースが主役', bpm: 174, duck: 0.45, warm: 2, room: 0.76, wet: -29, mix: { bass: -13.5, lead: -20, chord: -22 }, ch: ['Am', 'Am', 'F', 'G'],
  drums: {
    kick: ['kick', half(['x.........x.....', 'x.........x..x..', 'x.........x.....', 'x..x......x.....'], ['x..x......x.....', 'x.........x..x..', 'x..x......x.....', 'x.x.x.x.........']), { dec: 0.09, click: 1, drive: 2.6 }], sn: ['snare', x8('....X.......X...', '....X...xxxxXXXX'), { tune: 230, dec: 0.085, rev: 0.2 }], gh: ['snare', x8('.......-.-.....-'), { tune: 230, dec: 0.05 }],
    hat: ['hat', x8('x-o-x-o-x-o-x-o-'), { amp: 0.8 }], oh: ['ohat', x8('..x...x...x...x.'), { amp: 0.45, dec: 0.07 }], rim: ['rim', half(['', '', '', ''], x8('..x..x....x..x..').slice(4)), { perc: 1 }], crash: ['crash', bars({ 1: 'x', 5: 'X' }), { amp: 0.45 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'saw', n: 3, det: 26, width: 0.5, sub: 0.9, subOct: 1, cut: 420, env: 1.2, fs: 0.3, q: 3.5, lfo: 11.6, lfoAmt: 1.5, s: 0.9, r: 0.03, drive: 4, glide: 0.03 }, gate: 0.92, n: ['0 A1 3, 3 A1 3, 6 C2 2, 8 A1 2, 10 G1 2, 12 A2 2, 14 E2 2', '0 A1 3, 3 A1 3, 6 D2 2, 8 E2 4, 13 D2 1, 14 C2 2', '0 F1 3, 3 F1 3, 6 A1 2, 8 F1 2, 10 C2 2, 12 F2 2, 14 C2 2', '0 G1 3, 3 G1 3, 6 B1 2, 8 D2 4, 12 G2 1, 13 G2 1, 14 G2 1, 15 B1 1'] },
    { s: 'chord', i: 'synth', o: { ...BRASS, n: 5, det: 20, cut: 1800 }, gate: 0.6, dly: [6, 0.4, 0.3], rev: 0.35, n: comp(['x...............', '........x..x....'], ['A3+C4+E4+A4', 'A3+C4+E4+A4', 'A3+C4+F4+A4', 'G3+B3+D4+G4'], 2, 0.9) },
    { s: 'lead', i: 'synth', o: { ...LEAD, n: 3, det: 14, cut: 2400, q: 2, hp: 400 }, gate: 0.7, dly: [3, 0.35, 0.3], rev: 0.25, n: half(['', '', '', '8 E5 1, 10 G5 1, 12 A5 2'], ['0 A5 1, 2 A5 1, 3 G5 1, 5 A5 1, 6 E5 2, 10 G5 1, 11 A5 1, 13 C6 2', '0 A5 1, 2 A5 1, 3 G5 1, 5 E5 1, 6 D5 2, 10 E5 1, 12 G5 3', '0 A5 1, 2 A5 1, 3 G5 1, 5 A5 1, 6 F5 2, 10 A5 1, 11 C6 1, 13 A5 2', '0 B5 1, 2 B5 1, 3 A5 1, 5 G5 1, 6 D5 2, 8 G5 1, 9 A5 1, 10 B5 1, 11 A5 1, 12 G5 2, 14 E5 2']) },
    { s: 'vox', i: 'voice', o: { n: 2, h: 1, size: 0.82, scoop: 5 }, gate: 0.8, rev: 0.3, n: ['', '10 A3 2 1 e', '', '12 G3 1 1 a, 14 B3 2 1 a'] },
  ] },
{ id: 'dnb-c', genre: 'ドラムンベース', name: '宝石箱', about: 'きらきらピアノと、駆けぬけるメロディ', bpm: 170, duck: 0.35, warm: 1.5, room: 0.84, wet: -25, ch: ['C', 'G', 'Am', 'F'],
  drums: {
    kick: ['kick', half(['x.........x.....', 'x.....x...x.....', 'x.........x.....', 'x.....x...x..x..'], ['x.x.......x.....', 'x.....x...x.....', 'x.x.......x.....', 'x.....x.x.......']), { dec: 0.1 }], sn: ['snare', x8('....x..-.-..x..-', '....x.-oxoxxXXXX'), { tune: 205, dec: 0.07, rev: 0.25 }], clap: ['clap', half(['', '', '', ''], x8('....x.......x...').slice(4)), { amp: 0.6, rev: 0.3 }],
    hat: ['hat', x8('x-o-x-o-x-o-x-o-'), { amp: 0.7 }], tamb: ['tamb', x8('..o...o...o...o.'), { perc: 1 }], shk: ['shaker', x8('-~-~-~-~-~-~-~-~'), { perc: 1 }], crash: ['crash', bars({ 1: 'x', 5: 'X' }), { amp: 0.45, rev: 0.3 }],
  },
  parts: [
    { s: 'bass', i: 'synth', o: { ...SAWBASS, cut: 360, drive: 1.8 }, n: ['0 C2 6, 6 C2 4, 10 C2 4, 14 E2 2', '0 G1 6, 6 G1 4, 10 G1 4, 14 B1 2', '0 A1 6, 6 A1 4, 10 A1 4, 14 G1 2', '0 F1 6, 6 F1 4, 10 F1 4, 14 G1 2'] },
    { s: 'chord', i: 'piano', rev: 0.3, n: arp(['C4+E4+G4+C5+E5', 'B3+D4+G4+B4+D5', 'C4+E4+A4+C5+E5', 'C4+F4+A4+C5+F5'], [4, 2, 3, 1, 4, 2, 3, 0], 2, 1, 0.8) },
    { s: 'chord', i: 'synth', o: PAD, db: -3, rev: 0.3, n: half(['', '', '', ''], ['0 G3+C4+E4+G4 16', '0 G3+B3+D4+G4 16', '0 A3+C4+E4+A4 16', '0 A3+C4+F4+A4 16']) },
    { s: 'lead', i: 'synth', o: { ...LEAD, n: 5, det: 16, cut: 4600 }, dly: [6, 0.35, 0.28], rev: 0.35, n: ['0 G5 4, 4 E5 2, 6 G5 4, 10 A5 2, 12 G5 4', '0 D5 4, 4 B4 2, 6 D5 4, 10 E5 2, 12 D5 4', '0 E5 4, 4 C5 2, 6 E5 4, 10 G5 2, 12 E5 4', '0 F5 2, 2 E5 2, 4 C5 4, 8 D5 2, 10 C5 2, 12 A4 4', '0 G5 4, 4 E5 2, 6 G5 4, 10 C6 2, 12 B5 4', '0 D6 4, 4 B5 2, 6 G5 4, 10 A5 2, 12 B5 4', '0 C6 4, 4 A5 2, 6 E5 4, 10 G5 2, 12 A5 4', '0 A5 2, 2 G5 2, 4 F5 2, 6 E5 2, 8 C5 4, 12 D5 2, 14 E5 2'] },
  ] },

// =============================== アンビエント ===============================
{ id: 'amb-a', genre: 'アンビエント', name: '朝もや', about: 'ゆっくり息をする和音に、ぽつぽつ鐘の音', bpm: 72, duck: 0, room: 0.93, wet: -20.5, level: -18, hi: 0.25, mix: { chord: -18, lead: -20, bass: -22, perc: -30 }, ch: ['F', 'C', 'Am', 'G'],
  drums: { sh: ['shaker', x8('....~.......~...'), { perc: 1, amp: 0.6, rev: 0.6 }] },
  parts: [
    { s: 'bass', i: 'synth', human: 0, o: { osc: 'sin', n: 2, det: 5, sub: 0.3, subOct: 1, cut: 700, a: 0.5, d: 1, s: 0.9, r: 0.9 }, gate: 1, n: ['0 F2 16', '0 C2 16', '0 A1 16', '0 G1 16'] },
    { s: 'chord', i: 'synth', o: { osc: 'saw', n: 7, det: 16, width: 1, cut: 620, env: 1.5, fa: 1.4, fd: 1.6, fs: 0.3, a: 1.1, d: 1.5, s: 0.8, r: 1.6, hp: 170, lfo: 0.15, lfoAmt: 0.4 }, gate: 1, rev: 0.5, n: ['0 F3+C4+E4+A4+G4 16', '0 E3+C4+D4+G4+B4 16', '0 E3+A3+C4+G4+B4 16', '0 D3+G3+C4+D4+A4 16'] },
    { s: 'chord', i: 'voice', db: -7, o: { v: 'u', v2: 'o', n: 5, scoop: 0.3, r: 1.2, size: 1.05 }, gate: 1, rev: 0.8, n: half(['', '', '', ''], ['0 C5 16', '0 B4 16', '0 C5 16', '0 D5 16']) },
    { s: 'lead', i: 'bell', dly: [6, 0.6, 0.6], rev: 0.8, n: ['2 E5 4 .8, 9 A5 4 .55', '0 G5 4 .7, 6 D5 4 .5, 12 E5 4 .4', '3 C5 4 .8, 10 B5 4 .5', '1 A5 4 .6, 8 G5 4 .7, 14 D5 2 .4', '2 E5 4 .8, 6 G5 4 .6, 11 C6 4 .6', '0 B5 4 .7, 9 G5 4 .6', '2 E5 4 .8, 5 G5 4 .5, 8 A5 4 .6, 13 E6 3 .4', '0 D6 4 .6, 7 A5 4 .5, 12 G5 4 .5'] },
  ] },
{ id: 'amb-b', genre: 'アンビエント', name: '夜の水族館', about: '水の中のエレピと、心臓みたいな低い音', bpm: 80, sw: 0.12, duck: 0.35, room: 0.91, wet: -21.5, level: -17, hi: 0.15, mix: { drums: -19, chord: -18.5, lead: -20, bass: -19.5, perc: -27 }, ch: ['Dm', 'Am', 'F', 'Em'],
  drums: { kick: ['kick', x8('x.o.......x.....', 'x.o.......x..o..'), { f0: 40, snap: 60, click: 0.05, dec: 0.16, drive: 1.1 }], rim: ['rim', x8('........-.......', '........-....~..'), { perc: 1, rev: 0.8 }], hat: ['hat', half(['', '', '', ''], x8('..~...~...~...~~').slice(4)), { perc: 1, rev: 0.4 }] },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'sin', n: 1, sub: 0.3, subOct: 2, cut: 700, a: 0.03, d: 0.8, s: 0.7, r: 0.4, drive: 1.4 }, gate: 1, n: ['0 D2 9, 10 D2 4, 14 A1 2', '0 A1 9, 10 A1 6', '0 F1 9, 10 F1 4, 14 C2 2', '0 E2 9, 10 B1 6'] },
    { s: 'chord', i: 'rhodes', dly: [6, 0.55, 0.45], rev: 0.5, n: ['0 F3+A3+C4+E4 8 .7, 7 A4 2 .5, 10 E4+C5 5 .5', '0 G3+C4+E4 8 .7, 6 B4 2 .5, 11 G4+D5 5 .5', '0 A3+C4+E4+G4 8 .7, 7 C5 2 .5, 10 G4+E5 5 .5', '0 G3+B3+D4 8 .7, 6 A4 2 .5, 9 B4 2 .5, 12 D5 4 .5'] },
    { s: 'chord', i: 'synth', db: -4, o: { osc: 'tri', n: 5, det: 14, width: 1, cut: 1500, a: 0.7, s: 0.9, r: 1.2, lfo: 0.33, lfoAmt: 0.7 }, gate: 1, rev: 0.5, n: ['0 A3+D4+F4 16', '0 A3+C4+E4 16', '0 A3+C4+F4 16', '0 G3+B3+E4 16'] },
    { s: 'lead', i: 'synth', o: { osc: 'sin', n: 2, det: 6, cut: 4000, a: 0.06, s: 0.85, r: 0.5, vib: 0.25, scoop: -0.6 }, dly: [6, 0.5, 0.5], rev: 0.7, n: half(['', '8 E5 6 .7', '', '6 D5 3 .6, 10 B4 6 .7'], ['2 A5 6 .7, 10 G5 5 .6', '0 E5 10 .8', '2 C5 3 .6, 6 E5 3 .7, 10 G5 6 .8', '0 F5 3 .6, 4 E5 4 .7, 10 D5 6 .6']) },
  ] },
{ id: 'amb-c', genre: 'アンビエント', name: 'オーロラ', about: '遠くの合唱と、ゆれ続ける光の粒', bpm: 88, duck: 0, room: 0.94, wet: -20, level: -17.5, hi: 0.3, mix: { chord: -18.5, lead: -21, vox: -19.5, bass: -21 }, ch: ['Am', 'F', 'C', 'G'],
  drums: { tk: ['taiko', bars({ 1: '~...............', 5: '-...............' }), { amp: 0.5, rev: 0.9 }] },
  parts: [
    { s: 'bass', i: 'synth', o: { osc: 'saw', n: 3, det: 9, sub: 0.8, subOct: 1, cut: 190, a: 0.4, s: 0.9, r: 0.8 }, gate: 1, n: ['0 A1 16', '0 F1 16', '0 C2 16', '0 G1 16'] },
    { s: 'chord', i: 'synth', o: { osc: 'saw', n: 2, det: 10, width: 1, cut: 900, env: 1.8, fd: 0.12, q: 1, a: 0.012, d: 0.25, s: 0.2, r: 0.3, lfo: 0.09, lfoAmt: 1, hp: 200 }, dly: [3, 0.6, 0.55], rev: 0.55, n: arp(['A3+E4+A4+B4+E5', 'A3+C4+G4+A4+E5', 'G3+D4+G4+C5+E5', 'G3+D4+A4+B4+D5'], [0, 1, 2, 3, 4, 3, 2, 1, 0, 2, 1, 3, 2, 4, 3, 1], 1, 1, 0.7) },
    { s: 'chord', i: 'synth', db: -2, o: { ...STRINGS, a: 0.9, r: 1.4, cut: 1800 }, gate: 1, rev: 0.6, n: ['0 E4+A4+C5 16', '0 F4+A4+C5 16', '0 E4+G4+C5 16', '0 D4+G4+B4 16'] },
    { s: 'vox', i: 'voice', o: { v: 'o', v2: 'a', n: 6, scoop: 0.5, r: 0.8 }, gate: 1, rev: 0.9, n: ['', '', '0 G4 8, 8 E4 8', '0 D4 16', '0 E5 12, 12 D5 4', '0 C5 16', '0 G5 8, 8 E5 8', '0 D5 16'] },
    { s: 'lead', i: 'mallet', dly: [6, 0.6, 0.6], rev: 0.8, n: ['0 E6 1 .5, 6 A5 1 .6', '4 C6 1 .5, 12 G5 1 .5', '2 G5 1 .6, 8 D6 1 .5', '6 B5 1 .5, 14 A5 1 .4'] },
  ] },
];
root.SONGS = SONGS;
})(typeof self !== 'undefined' ? self : globalThis);
