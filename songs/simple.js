// 1小節（16マス）・4パートだけの曲。リズム2つ・ベース・メロディ。
// コード（ch）は曲が4小節かけて動かし、ベースとメロディはそれに合わせて上下する。どれもMugbeat用に新しく作ったもの。
//  リズム1：K=ドン S=タン B=両方（小文字は弱く）　リズム2：h=チッ o=チー p=小物（大文字は強く）
(root => {
'use strict';
const LEAD = { osc: 'saw', n: 7, det: 24, width: 0.9, cut: 6200, env: 0.7, fd: 0.3, fs: 0.5, a: 0.004, d: 0.3, s: 0.8, r: 0.16 };
const PAD = { osc: 'saw', n: 7, det: 26, width: 1, cut: 2200, a: 0.02, d: 0.5, s: 0.85, r: 0.25, hp: 180 };
const SAWBASS = { osc: 'saw', n: 2, det: 8, width: 0.1, sub: 0.8, subOct: 1, cut: 480, env: 2.4, fd: 0.12, q: 1.1, d: 0.15, s: 0.7, r: 0.04, drive: 1.8 };
const GROWL = { osc: 'saw', n: 1, sub: 0.7, subOct: 1, cut: 260, env: 3.4, fd: 0.1, fs: 0.1, q: 4, d: 0.14, s: 0.6, r: 0.03, drive: 3.2 };
const SLAP = { osc: 'saw', n: 1, sub: 0.7, subOct: 1, cut: 500, env: 3.6, fd: 0.045, fs: 0.1, q: 2.2, d: 0.13, s: 0.45, r: 0.03, drive: 2.2 };
const S = root.SIMPLE = [
{ id: 'anthem', name: '大合唱', genre: 'アンセム', bpm: 126, duck: 0.75, room: 2.4, ch: ['Am', 'F', 'C', 'G'],
  k: ['kick', {}], s: ['clap', { layer: 'snare' }], h: ['hat', {}], o: ['ohat', {}], p: ['tamb', {}],
  r1: 'K...B...K...B...', r2: 'h.Ohh.Ohh.Ohh.Oh', f1: '..........s.s.SS', bass: '0 A1 3, 3 A1 3, 6 A1 2, 8 A1 3, 11 A1 3, 14 A1 2', lead: '0 E5 3, 3 D5 3, 6 C5 4, 10 D5 2, 12 E5 2, 14 G5 2',
  bi: ['synth', SAWBASS], li: ['synth', LEAD], thick: 0.55, fit: 'near', send: 0.3, dly: [3, 0.35, 0.22], bed: ['piano', {}, 'x..x..x..x..x.x.', 3] },
{ id: 'carnival', name: 'カーニバル', genre: 'ごちゃまぜハウス', bpm: 127, sw: 0.14, duck: 0.5, room: 1.3, ch: ['Am', 'Am', 'Dm', 'Em'],
  k: ['kick', { drive: 2.2 }], s: ['clap', { layer: 'snare' }], h: ['shaker', {}], o: ['ohat', {}], p: ['congah', {}],
  r1: 'K...B..kK...B.s.', r2: 'hpOphhOpphOhpPOp', f1: '......s.s.s.ssSS', bass: '0 A1 2, 3 A1 1, 6 A2 1, 7 G2 1, 10 A1 2, 13 C2 1, 14 D2 2', lead: '0 A4 1 a, 2 A4 1 a, 3 C5 2 e, 7 A4 1 o, 10 G4 1 a, 11 A4 2 e, 14 E5 1 i',
  bi: ['synth', GROWL], li: ['voice', { n: 2, h: 0.5, size: 1.08 }], fit: 'follow', send: 0.22, dly: [3, 0.3, 0.2], bed: ['synth', { ...PAD, cut: 1500, a: 0.01, d: 0.12, s: 0.3 }, '...x..x.........', 1.5] },
{ id: 'under', name: '地下クラブ', genre: 'ごちゃまぜハウス', bpm: 129, sw: 0.1, duck: 0.6, room: 1.6, ch: ['Am', 'Am', 'F', 'G'],
  k: ['kick', { drive: 3, click: 0.8 }], s: ['clap', { f: 1900 }], h: ['hat', {}], o: ['ohat', { dec: 0.1 }], p: ['bell', {}],
  r1: 'K...B...K...B...', r2: 'hhOhhhOphhOhhpOh', f1: '........ssssSSSS', bass: '0 A1 1, 1 A1 1, 3 A1 2, 6 C2 1, 7 A1 1, 9 A1 1, 10 G1 2, 13 A2 1, 14 E2 1, 15 G2 1', lead: '0 A5 6, 6 E5 2, 8 E5 2, 10 A5 4, 14 G5 2',
  bi: ['synth', { ...GROWL, n: 3, det: 22, width: 0.5, drive: 4, cut: 340, q: 3 }], li: ['synth', { osc: 'sq', n: 2, det: 14, cut: 2600, q: 2, env: 1, s: 0.8, r: 0.05, lfo: 4.2, lfoAmt: 0.5, drive: 1.5, hp: 400, scoop: -4 }], fit: 'near', send: 0.3, dly: [3, 0.4, 0.3], mix: { lead: -20, bass: -15.5 }, bed: ['synth', { ...PAD, cut: 1800, a: 0.003, d: 0.1, s: 0.3, r: 0.05 }, '..x...x...x..x..', 1] },
{ id: 'monster', name: '怪獣', genre: 'ドラムンベース', bpm: 174, duck: 0.45, room: 1.5, ch: ['Am', 'Am', 'F', 'G'],
  k: ['kick', { dec: 0.09, click: 1, drive: 2.6 }], s: ['snare', { tune: 230, dec: 0.085 }], h: ['hat', {}], o: ['ohat', { dec: 0.07 }], p: ['rim', {}],
  r1: 'K...S..s.sK.S..s', r2: 'h.Hhh.Ohh.Hhh.Oh', f1: '........ssssSSSS', bass: '0 A1 3, 3 A1 3, 6 C2 2, 8 A1 2, 10 G1 2, 12 A2 2, 14 E2 2', lead: '0 A5 1, 2 A5 1, 3 G5 1, 5 A5 1, 6 E5 2, 10 G5 1, 11 A5 1, 13 C6 2',
  bi: ['synth', { osc: 'saw', n: 3, det: 26, width: 0.5, sub: 0.9, subOct: 1, cut: 420, env: 1.2, fs: 0.3, q: 3.5, lfo: 11.6, lfoAmt: 1.5, s: 0.9, r: 0.03, drive: 4 }], li: ['synth', { ...LEAD, n: 3, det: 14, cut: 2400, q: 2, hp: 400 }], fit: 'near', send: 0.25, dly: [3, 0.35, 0.3], mix: { lead: -20, bass: -14 }, bed: ['synth', { ...PAD, cut: 2600, a: 0.003, d: 0.15, s: 0.2 }, 'x...............', 3] },
{ id: 'mist', name: '朝もや', genre: 'アンビエント', bpm: 72, duck: 0, room: 5, level: -18, ch: ['F', 'C', 'Am', 'G'],
  k: ['taiko', {}], s: ['rim', {}], h: ['shaker', {}], o: ['ride', {}], p: ['bell', {}],
  r1: '................', r2: '....h.......h...', f1: '', bass: '0 F2 16', lead: '0 A4 8, 6 E5 5, 11 G5 5',
  bi: ['synth', { osc: 'sin', n: 2, det: 5, sub: 0.3, subOct: 1, cut: 700, a: 0.5, d: 1, s: 0.9, r: 0.9 }], li: ['bell', {}], halo: ['synth', { osc: 'saw', n: 5, det: 16, width: 1, cut: 700, env: 1.3, fa: 1, fd: 1.6, fs: 0.3, a: 0.7, d: 1.5, s: 0.8, r: 1.4, hp: 170 }], fit: 'near', send: 0.8, dly: [6, 0.6, 0.5], mix: { r1: -26, r2: -32, bass: -23, lead: -18 }, bed: ['voice', { v: 'u', v2: 'o', n: 4, scoop: 0.3, r: 1.2 }, 'x...............', 16] },
{ id: 'aqua', name: '夜の水族館', genre: 'アンビエント', bpm: 80, sw: 0.12, duck: 0.35, room: 4, level: -17, ch: ['Dm', 'Am', 'F', 'Em'],
  k: ['kick', { f0: 40, snap: 60, click: 0.05, dec: 0.16, drive: 1.1 }], s: ['rim', {}], h: ['hat', {}], o: ['ohat', {}], p: ['rim', {}],
  r1: 'K.k.......K.....', r2: '..h...h.p.h...h.', f1: '.............k..', bass: '0 D2 9, 10 D2 4, 14 A1 2', lead: '0 A4 7, 7 C5 3, 10 E5 6',
  bi: ['synth', { osc: 'sin', n: 1, sub: 0.3, subOct: 2, cut: 700, a: 0.03, d: 0.8, s: 0.7, r: 0.4, drive: 1.4 }], li: ['rhodes', { r: 0.6 }], thick: 0.7, fit: 'near', send: 0.6, dly: [6, 0.55, 0.45], mix: { r1: -19, r2: -29, bass: -20, lead: -17 }, bed: ['synth', { osc: 'tri', n: 5, det: 14, width: 1, cut: 1500, a: 0.5, s: 0.9, r: 1.2, lfo: 0.33, lfoAmt: 0.7 }, 'x...............', 16] },
{ id: 'aurora', name: 'オーロラ', genre: 'アンビエント', bpm: 88, duck: 0, room: 5, level: -17.5, ch: ['Am', 'F', 'C', 'G'],
  k: ['taiko', {}], s: ['rim', {}], h: ['shaker', {}], o: ['ride', {}], p: ['bell', {}],
  r1: 'k...............', r2: '........h.......', f1: '', bass: '0 A1 16', lead: '0 A4 2, 1 E5 1, 2 A4 1, 3 B4 1, 4 E5 2, 5 A5 1, 6 E5 1, 7 B4 1, 8 A4 2, 9 E5 1, 10 C5 1, 11 B4 1, 12 E5 2, 13 A5 1, 14 C6 1, 15 B5 1',
  bi: ['synth', { osc: 'saw', n: 3, det: 9, sub: 0.8, subOct: 1, cut: 190, a: 0.4, s: 0.9, r: 0.8 }], li: ['synth', { osc: 'saw', n: 2, det: 10, width: 1, cut: 1100, env: 1.8, fd: 0.12, q: 1, a: 0.012, d: 0.25, s: 0.2, r: 0.3, hp: 200 }], fit: 'follow', send: 0.6, dly: [3, 0.6, 0.55], mix: { r1: -24, r2: -34, bass: -21, lead: -17.5 }, bed: ['voice', { v: 'o', v2: 'a', n: 5, scoop: 0.5, r: 0.8 }, 'x...............', 16] },
{ id: 'piko', name: 'ピコピコ', genre: 'ピコピコ', bpm: 150, duck: 0, room: 0.8, ch: ['C', 'Am', 'F', 'G'], piko: true,
  r1: 'K...S.K.K...S...', r2: 'H.H.H.H.H.H.H.H.', f1: '..............SS', raw: true, bass: '0 C3 1, 2 C4 1, 4 C3 1, 6 C4 1, 8 C3 1, 10 C4 1, 12 C3 1, 14 C4 1', lead: '0 G5 1, 1 C6 1, 2 E6 2, 5 D6 1, 6 C6 2, 9 A5 1, 10 C6 2, 13 D6 2',
  fit: 'near', send: 0.06, dly: null, mix: { r1: -17, r2: -25, bass: -18, lead: -15.5 }, bed: ['synth', { osc: 'sq', pw: 0.25, n: 2, det: 6, cut: 2500, d: 0.08, s: 0.15, r: 0.03 }, 'x.xx.xx.x.xx.xx.', 1] },
{ id: 'mud', name: '泥んこファンク', genre: 'ファンク（試し）', bpm: 96, sw: 0.12, duck: 0.1, room: 1, ch: ['Em', 'Em', 'Am', 'Em'],
  k: ['kick', { dec: 0.11, drive: 2.4 }], s: ['snare', { tune: 200, dec: 0.08 }], h: ['hat', {}], o: ['ohat', { dec: 0.1 }], p: ['bell', {}],
  r1: 'K..kS..s.sK.S..k', r2: 'H.h.H.hoH.h.H.ho', f1: '............s.SS', bass: '0 E2 2, 3 E2 1, 6 G2 1, 7 A2 1, 8 E2 1, 10 D2 1, 11 E2 2, 14 B1 1, 15 D2 1', lead: '2 B4 1, 3 D5 1, 4 E5 3, 10 G5 1, 11 E5 1, 12 D5 2, 14 B4 2',
  bi: ['synth', { ...SLAP, drive: 5, q: 3, cut: 420, det: 12, n: 2 }], li: ['synth', { osc: 'saw', n: 2, det: 9, width: 0.2, cut: 900, env: 2.8, fd: 0.2, fs: 0.35, q: 5, d: 0.2, s: 0.75, r: 0.07, vib: 0.25, drive: 1.8, pole4: true, scoop: -2 }], fit: 'near', send: 0.12, dly: [3, 0.3, 0.18], mix: { bass: -15 }, bed: ['synth', { osc: 'sq', pw: 0.13, n: 1, cut: 1500, env: 2, fd: 0.06, q: 2.2, d: 0.09, s: 0.1, r: 0.02, hp: 420 }, 'x.-x.-xx.-x.-xx.', 0.6] },
{ id: 'cut', name: 'カッティング', genre: 'ファンク（試し）', bpm: 110, sw: 0.06, duck: 0.08, room: 0.9, ch: ['Dm', 'G', 'Dm', 'G'],
  k: ['kick', { dec: 0.09, drive: 1.6 }], s: ['snare', { tune: 215, dec: 0.075 }], h: ['hat', {}], o: ['ohat', { dec: 0.08 }], p: ['tamb', {}],
  r1: 'K..kS..s.kK.S..s', r2: 'HhhhHhhhHhhhHhOh', f1: '.........s.s.sSS', bass: '0 D2 1, 2 D3 1, 3 D2 1, 6 C3 1, 7 D3 1, 10 A2 1, 11 C3 1, 12 D2 1, 14 F2 1, 15 G2 1', lead: '0 A4 1, 2 A4 .4, 3 C5 1, 4 C5 .4, 6 C5 1, 7 A4 .4, 8 C5 .4, 9 D5 1, 11 D5 .4, 12 C5 1, 14 C5 1, 15 A4 .4',
  bi: ['synth', SLAP], li: ['cut', {}], thick: 1, fit: 'follow', send: 0.08, dly: null, mix: { bass: -15, lead: -18.5 }, bed: ['rhodes', {}, 'x.....o...x.....', 5] },
];

// ===================== 音の用意 =====================
const { INST, D, SR, Stem, midi, loud, scale, wide, tilt } = root.DSP || {};
const WHITE = [0, 2, 4, 5, 7, 9, 11], TRI = { C: [0, 4, 7], Dm: [2, 5, 9], Em: [4, 7, 11], F: [5, 9, 0], G: [7, 11, 2], Am: [9, 0, 4] };
const deg = m => Math.floor(m / 12) * 7 + WHITE.indexOf(m % 12), undeg = d => Math.floor(d / 7) * 12 + WHITE[((d % 7) + 7) % 7];
// いま鳴っているコードに合わせる。follow：まるごと上下する　near：メロディの形は残し、目立つ音だけ近くの合う音へ
function fit(m, from, to, mode, strong) {
  if (from === to && mode !== 'near') return m;
  if (mode === 'near') { if (!strong) return m; const t = TRI[to]; for (const d of [0, -1, 1, -2, 2]) if (t.includes(((m + d) % 12 + 12) % 12)) return m + d; return m; }
  let s = WHITE.indexOf(TRI[to][0]) - WHITE.indexOf(TRI[from][0]); if (s > 3) s -= 7; if (s < -3) s += 7;
  return undeg(deg(m) + s);
}
// そのコードの音のうち、m より下にある2つ
const under = (m, ch) => { const r = []; for (let x = m - 2; x > m - 13 && r.length < 2; x--) if (TRI[ch].includes(x % 12)) r.push(x); return r; };
const read = s => s ? s.split(',').map(x => { const [p, n, l, v] = x.trim().split(/\s+/); return { pos: +p, m: midi(n), len: +l, v: v || '' }; }) : [];
const strong = e => e.pos % 4 === 0 || e.len >= 3;

// 1つの音を作る（ギターのカッティングは、弦をかすめる音も足す）
function note(inst, o, m, dur, v) {
  const s = new Stem(Math.ceil((dur + (o.r || 0.2) * 1.4 + 0.25) * SR)), q = v ? { ...o, v } : o;
  if (inst === 'chip') { const c = root.PIKO(o.role), rate = Math.pow(2, (m - (o.role === 'bass' ? 48 : 72)) / 12) * c.sr / SR; let p = 0; for (let i = 0; i < s.n; i++) { if (p >= c.le) p -= c.le - c.ls; const k = Math.floor(p), f = p - k, x = c.buf[k] * (1 - f) + (c.buf[k + 1 >= c.le ? Math.floor(c.ls) : k + 1] || 0) * f; s.L[i] = s.R[i] = x; p += rate; } }
  else if (inst === 'cut') {
    INST.string(s, 0, m, dur, 0.95, { ring: 0.7, soft: 0.02, dull: 0.12, pick: 0.09, body: 900, pan: -0.25 }); INST.string(s, 0.004, m, dur, 0.7, { ring: 0.6, soft: 0.02, dull: 0.1, pick: 0.22, body: 1300, pan: 0.35 });
    D.rim(s, 0, 0.12); const f = [new root.DSP.SVF().set(520, 0.7), new root.DSP.SVF().set(520, 0.7)]; for (let i = 0; i < s.n; i++) { s.L[i] = Math.tanh(f[0].hp(s.L[i]) * 2.2); s.R[i] = Math.tanh(f[1].hp(s.R[i]) * 2.2); }
  } else INST[inst](s, 0, m, dur, 0.9, q);
  return s;
}
function makeKit(id) {
  const g = S.find(x => x.id === id), sd = 60 / g.bpm / 4, kit = { drums: {}, bass: {}, lead: {}, bed: {}, halo: {} };
  const dr = (c, d, sec, o) => { const s = new Stem(Math.floor(sec * SR)); if (g.piko) { const b = root.PIKO(c === 'K' ? 'kick' : c === 'S' ? 'snare' : 'hat').buf; for (let i = 0; i < Math.min(b.length, s.n); i++) s.L[i] = s.R[i] = b[i]; } else { D[d[0]](s, 0, 1, d[1]); if (d[1].layer) D[d[1].layer](s, 0, 0.55, {}); } const f = SR * 0.01; for (let i = 0; i < f; i++) { s.L[s.n - 1 - i] *= i / f; s.R[s.n - 1 - i] *= i / f; } kit.drums[c] = s; };
  dr('K', g.k, 0.7); dr('S', g.s, 0.6); dr('h', g.h, 0.25); dr('o', g.o, 0.7); dr('p', g.p, 0.7);
  const bass = read(g.bass), lead = read(g.lead), long = l => Math.min(16, Math.max(1, ...l.map(e => e.len)));
  const put = (to, inst, o, m, dur, v = '') => { const k = m + v; if (!to[k]) { to[k] = note(inst, o, m, dur, v); wide(to[k], inst === 'chip' ? 0 : to === kit.bass ? 0 : 0.22, 9); } };
  const [bi, bo] = g.piko ? ['chip', { role: 'bass', r: 0.05 }] : g.bi, [li, lo] = g.piko ? ['chip', { role: 'melody', r: 0.05 }] : g.li, db = long(bass) * sd * 1.25, dl = long(lead) * sd * 1.25;
  // いじったときに使う音も用意しておく
  const lows = bass.map(e => e.m), highs = lead.map(e => e.m), vs = [...new Set(lead.map(e => e.v))];
  for (let m = Math.min(...lows) - 5; m <= Math.max(...lows) + 5; m++) if (WHITE.includes(m % 12)) put(kit.bass, bi, bo, m, db);
  for (let m = Math.min(...highs) - (g.thick ? 14 : 5); m <= Math.max(...highs) + 5; m++) if (WHITE.includes(m % 12)) for (const v of vs) put(kit.lead, li, lo, m, dl, v);
  // コードごとの下地（和音ひとまとめ）
  const chord = (inst, o, c, dur) => { const s = new Stem(Math.ceil((dur + (o.r || 0.2) * 1.4 + 0.3) * SR)), t = TRI[c]; for (let m = 55; m < 70; m++) if (t.includes(m % 12)) INST[inst](s, 0, m, dur, 0.7, o); wide(s, 0.4, 13); return s; };
  for (const c of new Set(g.ch)) { kit.bed[c] = chord(g.bed[0], g.bed[1], c, g.bed[3] * sd); if (g.halo) kit.halo[c] = chord(g.halo[0], g.halo[1], c, 16 * sd); }
  // 大きさをそろえる：4小節ぶんを仮に並べて測る
  const N = Math.round(64 * sd * SR), goal = { r1: -14.5, r2: -21.5, bass: -16.5, lead: -17.5, bed: -22, ...(g.mix || {}) }, sum = new Stem(N), gain = {};
  const add = (st, x, t, v, dur = 9, r = 0.1) => { const i0 = Math.floor(t * SR), n = Math.min(x.n, Math.floor((dur + r) * SR)); for (let i = 0; i < n; i++) { const e = i / SR > dur ? Math.exp(-(i / SR - dur) / r * 4) : 1, j = (i0 + i) % N; st.L[j] += x.L[i] * v * e; st.R[j] += x.R[i] * v * e; } };
  const lay = { r1: new Stem(N), r2: new Stem(N), bass: new Stem(N), lead: new Stem(N), bed: new Stem(N) };
  for (let b = 0; b < 4; b++) {
    for (let i = 0; i < 16; i++) { const t = (b * 16 + i) * sd; for (const [c, v] of drumsOf(g.r1[i])) add(lay.r1, kit.drums[c], t, v); for (const [c, v] of drumsOf(g.r2[i])) add(lay.r2, kit.drums[c], t, v); }
    for (const e of bass) add(lay.bass, kit.bass[fit(e.m, g.ch[0], g.ch[b], 'follow')], (b * 16 + e.pos) * sd, 1, e.len * sd * 0.9, bo.r);
    for (const e of lead) { const m = fit(e.m, g.ch[0], g.ch[b], g.fit, strong(e)); add(lay.lead, kit.lead[m + e.v], (b * 16 + e.pos) * sd, 1, e.len * sd * 0.92, lo.r); if (g.thick && e.len >= 1) for (const u of under(m, g.ch[b])) if (kit.lead[u + e.v]) add(lay.lead, kit.lead[u + e.v], (b * 16 + e.pos) * sd, g.thick, e.len * sd * 0.92, lo.r); }
    if (g.halo) add(lay.lead, kit.halo[g.ch[b]], b * 16 * sd, 0.5);
    [...g.bed[2]].forEach((c, i) => { if (c !== '.') add(lay.bed, kit.bed[g.ch[b]], (b * 16 + i) * sd, c === 'x' ? 1 : c === 'o' ? 0.7 : 0.45); });
  }
  for (const k in lay) { const l = loud(lay[k].L, lay[k].R); gain[k] = g.raw && k !== 'bed' ? 1 : l < -90 ? 0.6 : Math.pow(10, (goal[k] - l) / 20); if (k !== 'bed') for (let i = 0; i < N; i++) { sum.L[i] += lay[k].L[i] * gain[k]; sum.R[i] += lay[k].R[i] * gain[k]; } }
  const all = Math.pow(10, ((g.level || -15) - loud(sum.L, sum.R)) / 20); for (const k in gain) gain[k] *= all;
  let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(sum.L[i] * all));
  for (const m of [kit.bass, kit.lead, kit.bed, kit.halo, kit.drums]) for (const k in m) tilt(m[k], 0.5, 0.25);
  return { kit, gain, peak: pk, rel: { bass: bo.r || 0.05, lead: lo.r || 0.1 } };
}
const HIT = { K: [['K', 1]], k: [['K', 0.5]], S: [['S', 1]], s: [['S', 0.32]], B: [['K', 1], ['S', 1]], h: [['h', 0.45]], H: [['h', 0.9]], o: [['o', 0.45]], O: [['o', 0.8]], p: [['p', 0.45]], P: [['p', 0.9]] };
const drumsOf = c => HIT[c] || [];
root.SIMPLEKIT = { note, WHITE, makeKit, fit, under, read, strong, drumsOf, TRI, deg, undeg };
})(typeof self !== 'undefined' ? self : globalThis);
