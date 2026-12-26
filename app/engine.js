// Mugbeat 本番版：曲と音のしくみ。画面には触らない（画面は ui.js）
// メロディ・ベース・キック・スネア・ハイハットの5トラック、1小節だけ。見えているマスが、鳴っているもののすべて。
(() => {
'use strict';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const { fit, under, read, strong, deg, undeg, WHITE, TRI } = SIMPLEKIT, { PERC, BEATS, ROWS } = KITLIB;
const MAX_EXTRA = 3, REC_SEC = 4, AHEAD = 0.12;
const INFO = { lead: 'メロディ', bass: 'ベース', kick: 'キック', snare: 'スネア', hat: 'ハイハット' };
const KANA = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'], VEL = { X: 1, x: 0.42, H: 0.9, h: 0.45, O: 0.8 };
const kit = id => KITS.find(k => k.id === id);
// 画面への知らせ。中身は ui.js が入れる
const ui = { toast() {}, top() {}, all() {}, row() {}, play() {}, tap() {}, flash() {}, fx() {}, tell() {}, rec() {}, chords() {}, take() {}, grow() {} };

// ===================== いまの曲（もどせるもの全部） =====================
let S = null;                       // { song, mine（1から作った曲）, grow（育てている途中の段 1〜5）, bpm, ch（4小節分のコード）, key・from・name・base（保存のための名札）, sw, duck, wide, thick, fill（ノリ）, rows: [{ id, notes または cells, snd, on, x, y, vol }] }
let selected = 'lead', tapMode = false, playing = false, pending = null, begun = false;      // begun：はじめの画面を抜けたか
const past = [];
const row = id => S.rows.find(r => r.id === id), isTone = r => r.id === 'lead' || r.id === 'bass';
const cardName = r => r.snd.card && SND.cards.get(r.snd.card) ? SND.cards.get(r.snd.card).name : '';
const rowName = id => S.mine && id === 'hat' ? 'リズム' : INFO[id];              // 1から作った曲では、ハイハットの段を「リズム」と呼ぶ
const nameOf = r => INFO[r.id] ? rowName(r.id) : r.snd.perc ? PERC[r.snd.perc] : r.snd.card ? cardName(r) : { K: 'キック', S: 'スネア', H: 'ハイハット' }[r.snd.c] || '';
const FX = { robo: 'ボコーダー', sing: 'うたう', don: '低く', tan: '短く' }, shaped = snd => !!snd.card && (snd.fx === 'don' || snd.fx === 'tan');
const fxName = r => r.snd.card ? [FX[r.snd.fx], r.snd.cut && 'チョップ'].filter(Boolean).join('・') : '';
// いま鳴っている音の出どころ（曲のもとの音なら空）
const sourceOf = r => INFO[r.id] ? r.snd.card ? [cardName(r), fxName(r)].filter(Boolean).join('・') : r.snd.perc ? PERC[r.snd.perc] : r.snd.song !== S.song ? kit(r.snd.song).name : '' : fxName(r);
// チョップ：マスの数字が「かけら」の番号。型の数字は、かけらの数に合わせて折り返す
const CUTS = [['スキップ', '1..1..2.1..1..34'], ['つっかえ', '1.11.2.21.1.3.34'], ['うらノリ', '..1...2...3...4.'], ['まっすぐ', '1...2...3...4...'], ['行ったり来たり', '1.2.3.4.4.3.2.1.'], ['せかせか', '1212343412125678'], ['さいごにダダダ', '1.......1...1234'], ['じゅんばんに', '1.2.3.4.5.6.7.8.']];
const isCut = r => !!(r.snd.card && r.snd.cut), countOf = r => { const c = SND.cards.get(r.snd.card); return c ? SND.pieces(c).length : 1; }, wrap = (c, m) => c === '.' ? '.' : String((parseInt(c, 10) - 1) % m + 1), cutCells = (snd, i = 0) => { const m = countOf({ snd }); return [...CUTS[i][1]].map(c => wrap(c, m)); };
// マスを、音の種類に合わせる（ふつうの段 ↔ チョップの段）。前のマスは覚えておいて戻す
function fitCells(r, snd) { if (!r.cells || !!snd.cut === isCut(r)) return; if (snd.cut) { r.was = r.cells; r.cells = cutCells(snd); } else { r.cells = r.was || [...'X...............']; delete r.was; } }
// 音を用意する。ボコーダーは、その曲の和音に合わせて作る
const loadSnd = (snd, id, ch = S.ch) => snd.card && snd.fx === 'sing' ? prepSing({ ...(row(id) || { cells: [...'X...............'] }), id, snd }, ch) : snd.card && snd.fx === 'robo' ? SND.robo(snd.card, id === 'lead' || id === 'bass' ? id : ch) : shaped(snd) && SND.cards.has(snd.card) ? Promise.resolve(SND.shape(SND.cards.get(snd.card), snd.fx)) : SND.cards.has(snd.card) && (id === 'lead' || id === 'bass') ? Promise.resolve(SND.ring(SND.cards.get(snd.card), id === 'bass')) : SND.load(snd);
const remember = () => { past.push(JSON.stringify(S)); if (past.length > 100) past.shift(); };
const own = id => ({ lead: { song: id, c: 'lead' }, bass: { song: id, c: 'bass' }, kick: { song: id, c: 'K' }, snare: { song: id, c: 'S' }, hat: { song: id, c: 'H' } });
// 使っている音だけを残して、ほかは忘れる（iPhoneのメモリを使いすぎないように）
function tidy() {
  const all = [...S.rows, ...(pending && pending.next ? pending.next.rows : [])];                 // 切り替え待ちの曲の音も、消さない
  SND.forget(new Set([S.song, pending && pending.id, ...all.map(r => r.snd.song)].filter(Boolean))); SND.keepRobo(new Set(all.map(r => r.snd.card)));
}

// マスには、1小節目で実際に鳴る高さを書く。曲の音でずれるものは、もとの高さを o に残して、鳴り方は変えない
const settle = (notes, ch, mode) => mode !== 'near' ? notes : notes.map(n => { const m = fit(n.m, ch, ch, 'near', strong(n)); return m === n.m ? n : { ...n, m, o: n.m }; });
// 自分でさわった音は、書いてあるとおりに鳴らす（コードには、パッドと同じ動き方でついていく）
const touch = n => { n.k = true; delete n.o; };
function songRows(id) {
  const g = kit(id), o = own(id);
  return ROWS.map(k => ({ id: k, on: true, x: 1, y: 0, vol: 1, snd: o[k], ...(k === 'lead' ? { notes: settle(read(g.lead), g.ch[0], g.fit) } : k === 'bass' ? { notes: read(g.bass) } : { cells: [...g[k]] }) }));
}
// 曲を替える：5段は新しい曲に。録った音に替えてある段は、音はそのままで並びだけ新しくする。足した段は残す
// 曲にはじめから付いている足した音（kit の extra）には、何番目かを gift に書いておく。曲を替えるといっしょに消えるが、録った音に替えてあれば、自分で足した段と同じように残す
const stays = r => !INFO[r.id] && (!r.gift || !!r.snd.card), giftOf = r => r.gift && !r.snd.card ? (kit(S.song).extra || [])[r.gift - 1] : null;
// 曲のノリ：スウィング・サイドチェイン・アンビエンス・ハーモニー・フィルイン。1から作る曲は、ここから始まる（花火は、エフェクトのキックやスネアにだけ使う）
const SEED = { song: 'hanabi', bpm: 120, ch: ['Am', 'F', 'C', 'G'], sw: 0, duck: 0.5, thick: 0, fill: false };
const wideOf = g => clamp((g.room - 0.35) / 5.15 * 0.5 + g.send / 0.9 * 0.5, 0.02, 0.98);
function origin(id = S.song, mine = S.mine) { const g = kit(id); return { bpm: g.bpm, ch: [...g.ch], sw: g.sw || 0, duck: g.duck || 0, wide: wideOf(g), thick: g.thick || 0, fill: !!g.fill, ...(mine ? { ...SEED, ch: [...SEED.ch] } : {}) }; }
const titleOf = s => s.name || (s.mine ? 'わたしの曲' : kit(s.song).name), songName = () => titleOf(pending ? pending.next || { song: pending.id } : S);
// 保存のための名札：key＝どの曲か、from＝残した曲の番号、name＝つけた名前、base＝いじる前（残したとき）の中身のしるし
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const bodyOf = s => { const { key, from, name, base, ...x } = s; return JSON.stringify(x); };
const markOf = s => { let h = 0x811c9dc5; for (const c of bodyOf(s)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h || 1; };
const born = s => { s.key = newKey(); s.base = s.mine ? 0 : markOf(s); return s; }, touched = s => markOf(s) !== s.base;      // touched：まだ残していない中身があるか
function applySong(id) {
  const old = S && !S.mine ? S.rows : [], rows = songRows(id);                 // 1から作った曲からは、何も持ちこまない（←で戻れる）
  rows.forEach(r => { const o = old.find(x => x.id === r.id); if (o && (o.snd.card || o.snd.perc)) { r.snd = o.snd; r.vol = o.vol; r.x = o.x; r.y = o.y; } });
  const mine = old.filter(stays).map(({ gift, ...r }) => r), free = ['x1', 'x2', 'x3'].filter(x => !mine.some(r => r.id === x));
  const gifts = (kit(id).extra || []).slice(0, free.length).map(([perc, cells, vol], i) => ({ id: free[i], gift: i + 1, on: true, x: 1, y: 0, vol, snd: { perc }, cells: [...cells] }));
  S = born({ song: id, ...origin(id, false), rows: [...rows, ...mine, ...gifts] });
}
const loadKit = id => Promise.all([SND.loadSong(id), ...(kit(id).extra || []).map(([perc]) => SND.load({ perc }))]);
const refresh = () => { S.rows.forEach(applyRow); ui.all(); };
async function chooseSong(id) {
  if (id === S.song && !pending && !S.mine && !S.from) { ui.toast('いま「' + kit(id).name + '」です'); return; }
  const me = pending = { id, ready: false }; ui.top();
  await Promise.all([loadKit(id), ...S.rows.filter(r => r.snd.fx).map(r => loadSnd(r.snd, r.id, kit(id).ch))]); if (pending !== me) return;
  me.ready = true; if (!playing) commitSong(); else ui.toast('次の小節から「' + songName() + '」');
}
// 残した曲・つづきを開く。なくなった録音を使っている段は、曲の音に替える
const mend = s => { let n = 0; for (const r of s.rows) if (r.snd.card && !SND.cards.has(r.snd.card)) { n++; r.snd = own(s.song)[r.id] || { perc: 'rim' }; if (r.was) { r.cells = r.was; delete r.was; } } return n; };
const loadAll = s => Promise.all([SND.loadSong(s.song), ...s.rows.map(r => loadSnd(r.snd, r.id, s.ch))]);
const LOST = 'なくなった録音のトラックは、曲の音に替えました';
async function openSong(next) {
  const lost = mend(next), me = pending = { id: next.song, next, ready: false }; ui.top();
  await loadAll(next); if (pending !== me) return; me.ready = true; if (!playing) commitSong(); else ui.toast('次の小節から「' + songName() + '」'); if (lost) ui.toast(LOST, 3000);
}
// なくなる段の音は、すぐ消す
const hushExtras = all => { for (const r of S.rows) if (!INFO[r.id] && (all || !stays(r))) strip(r).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01); };
function commitSong() {
  const { id, next } = pending; setTap(tapMode && !S.grow && !(next && next.grow)); pending = null; for (const k in lastCard) if (lastCard[k].robo || lastCard[k].sing) lastCard[k].off(playing ? nextT : ctx.currentTime, 0.04);
  remember(); endChords(); hushExtras(S.mine || next); if (next) S = next; else applySong(id); if (!row(selected)) selected = 'lead'; if (S.grow) selected = GROW[S.grow - 1].id; setupSong(); refresh(); tidy();
}
async function undo() {
  if (pending) { pending = null; ui.top(); ui.toast('曲の切り替えをやめました'); return; }
  const s = past.pop(); if (!s) { if (S.grow) { ui.take(); return; } ui.toast('もどせる手はありません'); return; }
  const next = JSON.parse(s), changed = next.song !== S.song || next.wide !== S.wide, step = next.grow !== S.grow; if (step) setTap(false); next.rows.forEach(r => { if (r.snd.card && !SND.cards.has(r.snd.card)) r.snd = own(next.song)[r.id] || { perc: 'rim' }; });
  await Promise.all(next.rows.map(r => loadSnd(r.snd, r.id, next.ch))); S = next; if (!row(selected)) selected = 'lead'; if (S.grow && (step || GROW.findIndex(g => g.id === selected) >= S.grow)) selected = GROW[S.grow - 1].id; if (chFrom) chFrom = phraseNow(); rechord();
  if (changed) setupSong(); else setTempo(S.bpm); refresh(); ui.toast('ひとつ もどしました', 900);
}

// ===================== 音の通り道 =====================
let ctx, mix, drumBus, reverbIn, conv = null, echoIn, echo, echoFb, echoWet, loopDuck, ceiling;
const strips = new Map(), voices = new Set();
const gainNode = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
const filterNode = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
const curveOf = f => { const c = new Float32Array(2049); for (let i = 0; i < 2049; i++) c[i] = f(i / 1024 - 1); return c; };
function setupAudio() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  loopDuck = gainNode(1); mix = gainNode(1);
  const lim = ctx.createDynamicsCompressor(); ceiling = ctx.createWaveShaper();            // 音量の上限
  lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.1;
  ceiling.curve = curveOf(x => { const a = Math.abs(x); return Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.15 * Math.tanh((a - 0.8) / 0.15)); });
  loopDuck.connect(gainNode(1)).connect(lim).connect(ceiling).connect(ctx.destination); loopDuck.gain.value = 0.8;
  drumBus = ctx.createWaveShaper(); drumBus.curve = curveOf(x => Math.tanh(x * 1.5) / 1.18); drumBus.connect(mix);
  reverbIn = filterNode('highpass', 220, 0.7);
  echoIn = gainNode(1); echo = ctx.createDelay(4); echoFb = gainNode(0); echoWet = gainNode(0); const soft = filterNode('lowpass', 3200, 0.7);
  echoIn.connect(echo).connect(soft).connect(echoWet).connect(mix); soft.connect(echoFb).connect(echo); echoWet.connect(reverbIn);
  setupFx();
}
// アンビエンス：曲のもとの位置（wideOf）では曲の作りのまま。小さくすると目の前に、大きくすると広く
function space() {
  const g = kit(S.song), d = g.dly || [3, 0, 0], w = S.wide, w0 = wideOf(g), low = w <= w0, p = low ? w / w0 : (w - w0) / (1 - w0), mid = (a, lo, hi) => low ? lo + (a - lo) * p : a + (Math.max(a, hi) - a) * p;
  return { room: mid(g.room, 0.35, 5.5), send: mid(g.send, 0, 0.9), fb: mid(d[1], 0, 0.62), wet: mid(d[2], 0, 0.5), k: low ? p : 1 + 2.5 * p };
}
function setWide() { const sp = space(), t = ctx.currentTime; echoFb.gain.setTargetAtTime(sp.fb, t, 0.03); echoWet.gain.setTargetAtTime(sp.wet, t, 0.03); S.rows.forEach(applyRow); }
function setupSong() { makeRoom(); setWide(); setTempo(S.bpm); }
function makeRoom() {
  const len = Math.floor(ctx.sampleRate * space().room), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let z = 0; for (let i = 0; i < len; i++) { const x = i / len; z += ((Math.random() * 2 - 1) - z) * (0.75 - 0.5 * x); d[i] = z * Math.pow(1 - x, 2.6) * Math.min(1, i / 200); } }
  if (conv) { const o = conv; o.out.gain.setTargetAtTime(0, ctx.currentTime, 0.4); setTimeout(() => { reverbIn.disconnect(o.node); o.out.disconnect(); }, 2500); }
  const node = ctx.createConvolver(), out = gainNode(0.9); node.buffer = ir; reverbIn.connect(node).connect(out).connect(mix); conv = { node, out };
}
function setTempo(v) { S.bpm = v; const d = (kit(S.song).dly || [3])[0]; if (echo) echo.delayTime.setTargetAtTime(d * 15 / v, ctx.currentTime, 0.05); if (fx.delay) fx.delay.delayTime.setTargetAtTime(60 / v * ECHO, ctx.currentTime, 0.05); }
// トラックごとの道：フィルター → 鳴らす・休む → 目立たせる・消す → キックに合わせて沈む → 全体へ。リバーブ・ディレイへも分ける
function strip(r) {
  let s = strips.get(r.id); if (s) return s;
  s = { in: gainNode(1), lp: filterNode('lowpass', 20000, 0.8), on: gainNode(1), duck: gainNode(1), send: gainNode(0), solo: gainNode(1) };
  s.in.connect(s.lp).connect(s.on).connect(s.solo).connect(s.duck); s.duck.connect(r.id === 'kick' || r.id === 'snare' ? drumBus : mix); s.duck.connect(s.send).connect(reverbIn); if (r.id === 'lead') s.duck.connect(echoIn);
  strips.set(r.id, s); if (still) still.connect(s.in); return s;
}
// 音が途切れている間も通り道を動かしておく、聞こえない小さな信号。
// これがないと、キックに合わせた沈みが途中で止まり、小さい音のまま固まることがある
let still = null;
function keepAlive(on) {
  if (!on) { if (still) still.stop(ctx.currentTime + 1); still = null; for (const s of strips.values()) { const p = s.duck.gain, t = ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(1, t, 0.02); } return; }
  if (still) return; still = ctx.createConstantSource(); still.offset.value = 1e-9; still.start(); for (const s of strips.values()) still.connect(s.in);
}
function applyRow(r) {
  const s = strip(r), t = ctx.currentTime, sp = space(), base = { lead: sp.send, bass: 0, kick: 0.05 * sp.k, snare: 0.1 * sp.k, hat: 0.08 * sp.k }[r.id];
  if (r.id === 'lead' && S.thick && r.snd.song) SND.low(r.snd.song);
  s.in.gain.setTargetAtTime(r.vol, t, 0.02); s.on.gain.setTargetAtTime(r.on ? 1 : 0, t, 0.01);
  s.lp.frequency.setTargetAtTime(r.x > 0.97 ? 20000 : 140 * Math.pow(120, r.x), t, 0.02); s.lp.Q.setTargetAtTime(0.8 + (1 - r.x) * 3, t, 0.02);
  s.send.gain.setTargetAtTime((base == null ? 0.15 * sp.k : base) + (r.snd.fx === 'robo' ? 0.1 : r.snd.fx === 'sing' ? 0.05 : 0) + r.y * 1.1, t, 0.03);
}
function duck(t) {
  const rel = Math.min(0.3, 15 / S.bpm * 3.4);
  for (const r of S.rows) { const a = { bass: 1, lead: 0.55, kick: 0, snare: 0, hat: 0 }[r.id], d = S.duck * (a == null ? (r.snd.fx === 'robo' ? 0.75 : r.snd.card ? 0.5 : 0) : a); if (!d) continue; const p = strip(r).duck.gain; p.cancelScheduledValues(t); p.setValueAtTime(1, t); p.linearRampToValueAtTime(1 - d, t + 0.004); p.linearRampToValueAtTime(1 - d * 0.35, t + rel * 0.45); p.linearRampToValueAtTime(1, t + rel); }
}

// ===================== 1つの音を鳴らす =====================
function fire(buf, to, t, vol, o = {}) {
  const s = ctx.createBufferSource(), g = gainNode(0); s.buffer = buf; s.playbackRate.value = (o.rate || 1) * fx.fast; g.gain.setValueAtTime(vol, t);
  if (o.loop) { s.loop = true; s.loopStart = o.loop[0]; s.loopEnd = o.loop[1]; }
  if (o.at != null) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); }       // とちゅうから鳴らすときは、頭をなめらかに
  s.connect(g).connect(to); s.start(t, o.at || 0); const v = { s, g, t, rate: o.rate || 1 }; voices.add(v); s.onended = () => { voices.delete(v); g.disconnect(); };
  const off = (at, rel = o.rel || 0.1) => { g.gain.setValueAtTime(vol, at); g.gain.setTargetAtTime(0, at, rel / 4); try { s.stop(at + rel * 1.5 + 0.02); } catch (e) {} };
  if (o.dur != null) off(t + o.dur, o.rel); return { off };
}
let lastCard = {};                                   // 録った音は、次が鳴ったら前を止める（声が重なってにごるのを防ぐ）
// ボコーダーの声：小節が変わったら、同じ所から次の和音の声へつなぐ
const where = () => { const h = playing && heard(ctx.currentTime); return h ? { bar: h.bar, pos: h.pos } : { bar: 0, pos: 0 }; };
function fireRobo(c, to, t, vol, at, gone = 0) {
  const bar = 240 / S.bpm, X = 0.012, parts = [], total = c.buffer.duration, voiceOf = b => SND.roboChord(c.id, S.ch[b % 4]) || S.ch.map(n => SND.roboChord(c.id, n)).find(Boolean); let off = gone, b = at.bar, left = (16 - at.pos) * bar / 16, dead = false;
  if (S.ch.some(n => !SND.roboChord(c.id, n))) SND.robo(c.id, S.ch);
  if (!voiceOf(b)) return fire(c.buffer, to, t, c.hitGain * vol, gone ? { at: gone } : {});
  const F = fx.fast, begin = q => {                                               // off・len は声の中の秒数。早回しのときは、その分だけ早く読み終わる
    const v = voiceOf(q.b), s = ctx.createBufferSource(), g = gainNode(0), amp = v.gain * vol, { t0, off, len } = q; s.buffer = v.buffer; s.playbackRate.value = F; s.connect(g).connect(to);
    g.gain.setValueAtTime(off ? 0 : amp, t0); if (off) g.gain.linearRampToValueAtTime(amp, t0 + X); s.start(t0, off);
    if (off + len < v.buffer.duration) { g.gain.setValueAtTime(amp, t0 + len / F); g.gain.linearRampToValueAtTime(0, t0 + len / F + X); s.stop(t0 + len / F + X + 0.01); }
    const h = { s, g, t: t0, rate: 1 }; voices.add(h); s.onended = () => { voices.delete(h); g.disconnect(); }; Object.assign(q, { s, g, amp, ch: S.ch[q.b % 4] });
  };
  while (off < total) { const q = { t0: t + (off - gone) / F, off, len: Math.max(0.02, left), b }; begin(q); parts.push(q); off += q.len; left = bar; b++; }
  const rechord = () => { if (!dead) for (const q of parts) if (q.t0 > ctx.currentTime + 0.03 && q.ch !== S.ch[q.b % 4]) { try { q.s.stop(q.t0); } catch (e) {} begin(q); } };
  // とちゅうで曲の速さが変わったら、いま鳴っている和音のまま言い終わる（次の和音につなぐ時刻が、もう合わないため）
  const hold = () => { if (dead) return; dead = true; const now = ctx.currentTime; for (const q of parts) try { if (q.t0 > now) q.s.stop(q.t0); else if (now < q.t0 + q.len / F) { q.g.gain.cancelScheduledValues(now); q.g.gain.setValueAtTime(q.amp, now); q.s.stop(now + 60); } } catch (e) {} };
  return { robo: true, rechord, hold, off: (when, rel) => { dead = true; parts.forEach(({ s, g, t0 }) => { try { if (t0 >= when) { s.stop(t0); return; } g.gain.cancelScheduledValues(when); g.gain.setTargetAtTime(0, when, rel / 4); s.stop(when + rel * 1.5 + 0.02); } catch (e) {} }); } };
}
const rechord = () => { for (const k in lastCard) if (lastCard[k].rechord) lastCard[k].rechord(); };
// きざんだ声のかけらを1つ鳴らす。ボコーダーのときは、その小節の和音の声から同じ所を切り出す
function playPiece(c, kind, cell, to, t, vol, bar) {
  const ps = SND.pieces(c), p = ps[((parseInt(cell, 10) || 1) - 1) % ps.length], v = kind === 'robo' && (SND.roboChord(c.id, S.ch[bar % 4]) || S.ch.map(n => SND.roboChord(c.id, n)).find(Boolean));
  return fire(v ? v.buffer : c.buffer, to, t, Math.min(1, (v ? v.gain : c.hitGain) * p.gain) * vol, { at: p.at, dur: p.dur / fx.fast, rel: 0.02 });
}
function hitCard(c, d, to, t, v, gone) { const x = shaped(d) ? SND.shape(c, d.fx) : { buffer: c.buffer, gain: c.hitGain }; return fire(x.buffer, to, t, x.gain * v, gone ? { at: gone } : {}); }
function playHit(r, cell, t, vel = 1, at = where(), gone = 0) {
  const v = (VEL[cell] || 1) * vel, to = strip(r).in, d = r.snd;
  if (d.card) { const c = SND.cards.get(d.card); if (!c) return; const p = lastCard[r.id]; if (p) p.off(t, 0.03); lastCard[r.id] = d.fx === 'sing' && playTalk(c, to, t, v, at, gone) || (d.cut ? playPiece(c, d.fx, cell, to, t, v, at.bar) : d.fx === 'robo' ? fireRobo(c, to, t, v, at, gone) : hitCard(c, d, to, t, v, gone)); return; }
  if (d.perc) { const b = SND.percs.get(d.perc); if (b) fire(b, to, t, 0.4 * v); return; }
  const s = SND.songs.get(d.song), c = d.c === 'H' && cell === 'O' ? 'O' : d.c; if (s) fire(s.hits[c], to, t, GAINS[d.song][d.c === 'H' ? 'hat' : 'drums'] * v);
}
// 用意してある中でいちばん近い高さを使い、足りないぶんは速さで合わせる
function toneBuf(bank, m, v) {
  if (bank[m + v]) return [bank[m + v], 1]; let best = null, gap = 99;
  for (const k in bank) { const n = parseInt(k, 10), w = k.replace(/^\d+/, ''), d = Math.abs(n - m) + (w === v ? 0 : 0.5); if (d < gap) { gap = d; best = k; } }
  return best ? [bank[best], Math.pow(2, (m - parseInt(best, 10)) / 12)] : [null, 1];
}
// メロディに使う声（ボコーダー・うたう）の大きさ：曲ごとに測って、もとのメロディにそろえるための倍率（ないものは1）
const VOICE_VOL = { dub: 1.88, rain: 1.46, candy: 1.41, piko: 1.41, mist: 1.29, under: 0.63, monster: 0.67, parade: 0.79, denpa: 0.79, toy: 0.89 }, voiceVol = () => S.mine ? 1 : VOICE_VOL[S.song] || 1;
// 声を重ねても、1つのときと同じくらいの大きさにする
const chorus = () => 1 / Math.sqrt(1 + 2 * S.thick * S.thick);
function playTone(r, m, v, t, dur, vel = 1, chord = null, gone = 0, n = null) {      // gone：とちゅうから鳴らすとき、すぎた秒数　n：マスの音なら、その音（うたうで、何番目の音節かを決める）
  if (r.snd.fx === 'sing' && r.id === 'lead') { const h = playSing(r, m, t, dur, vel, chord, gone, n); if (h) return h; }
  const to = strip(r).in, d = r.snd, low = r.id === 'bass', all = [[m, 1]];
  if (!low && S.thick && chord && (dur == null || dur > 7 / S.bpm)) for (const x of under(m, chord)) all.push([x, S.thick]);      // ハーモニー
  if (d.card && all.length > 1) { const q = d.fx === 'robo' ? chorus() : 1, hs = all.map(([n, a]) => playTone(r, n, v, t, dur, vel * a * q, null, gone)).filter(Boolean); return { off: at => hs.forEach(h => h.off(at)) }; }
  const mid = (rate, l) => gone ? { at: l && gone * rate > l[1] ? l[0] : gone * rate } : {};
  if (d.card) {
    const c = SND.cards.get(d.card); if (!c) return null; const x = d.fx === 'robo' && SND.roboTone(c.id, low, m);
    if (x) return fire(x.sus.buffer, to, t, x.gain * (low ? 1.5 : voiceVol()) * vel, { rate: Math.pow(2, (m - x.m) / 12), loop: [x.sus.loopStart, x.sus.loopEnd], dur, rel: 0.2, ...mid(Math.pow(2, (m - x.m) / 12), [x.sus.loopStart, x.sus.loopEnd]) });
    const { sus: u, gain } = SND.ring(c, low), rate = Math.pow(2, (m - (low ? 36 : 72)) / 12);
    return fire(u.buffer, to, t, gain * (low ? 1.5 : 1) * vel, { rate, loop: [u.loopStart, u.loopEnd], dur, rel: 0.25, ...mid(rate, [u.loopStart, u.loopEnd]) });
  }
  const s = SND.songs.get(d.song); if (!s) return null; const g = kit(d.song), rel = (low ? g.bi : g.li)[1].r || 0.08, gain = GAINS[d.song][r.id] * vel;
  const hs = all.map(([n, a]) => { const [b, rate] = toneBuf(s[r.id], n, v); return b && fire(b, to, t, gain * a, { rate, dur, rel, ...mid(rate) }); }).filter(Boolean);
  return { off: at => hs.forEach(h => h.off(at, rel)) };
}

// ---- うたう：録った言葉が、人の声のまま歌う。メロディでは1音ごとに音節を1つずつ、ほかのトラックでは話した感じのまま高さだけを曲に合わせる ----
// 音は裏で先に作る（SND.singWant）。まにあわないときは、同じ音節のいちばん近い高さを、速さで合わせて鳴らす
const SING_VOL = 0.32, canSing = id => { const s = SND.sings.get(id); return !!(s && s.info && s.info.n); };
const inOrder = r => r.notes.filter(n => !n.open).sort((a, b) => a.pos - b.pos), key3 = x => x.toFixed(3);
// 歌うオクターブ：話す声より少し高い所で、曲のメロディにいちばん近い高さ
function singOct(info) { const l = read(kit(S.song).lead), mean = l.reduce((a, n) => a + n.m, 0) / l.length; let o = 0, d = 99; for (const k of [0, -12, -24]) { const x = Math.abs(mean + k - info.mid - 10); if (x < d) { d = x; o = k; } } return o; }
// マスの1音を歌う長さ（秒）：短い音も、つぎの音までに言い切れるように少しのばす
function singDur(r, n) { const l = inOrder(r), i = l.indexOf(n), next = i + 1 < l.length ? l[i + 1].pos : 16 + l[0].pos; return Math.min(Math.max(0.6, next - n.pos), Math.max(n.len, 1.9)) * 15 / S.bpm * 0.97; }
const noteJob = (k, m, dur, thin) => ({ key: `n${k}:${m}:${key3(dur)}${thin ? 't' : ''}`, kind: 'note', k, m, dur, thin }), holdJob = (k, m) => ({ key: `h${k}:${m}`, kind: 'hold', k, m, dur: 0.7 });
// 話した感じのまま：音節の頭は16分のマスに寄せ、高さは、その小節のコードの音のうち話し方に近いもの
function talkJob(info, abs, ch = S.ch) {
  const sd = 15 / S.bpm, st = []; info.on.forEach((x, i) => st.push(i ? Math.max(st[i - 1] + 1, Math.round((x - info.on[0]) / sd)) : 0)); const lo = Math.min(...info.f), hi = Math.max(...info.f), w = clamp(7 / Math.max(1, hi - lo), 0.75, 2), late = p => p % 2 ? S.sw * sd : 0;
  const ms = st.map((x, i) => { const tri = TRI[ch[(abs + x >> 4) % 4]], g = info.mid + 4 + w * (info.f[i] - (lo + hi) / 2); let best = 60, d = 99; for (let m = 30; m < 90; m++) if (tri.includes(m % 12) && Math.abs(m - g) < d) { d = Math.abs(m - g); best = m; } return best; });
  const at = st.map(x => x * sd + late(abs + x) - late(abs)), last = 2.6 * sd; return { key: 't' + ms.join() + '|' + at.map(key3).join(), kind: 'talk', ms, at, last, ch: ch[(abs >> 4) % 4] };
}
function singJobs(r, info, ch) {
  const jobs = [], add = j => { if (!jobs.some(x => x.key === j.key)) jobs.push(j); };
  if (r.id !== 'lead') { for (let b = 0; b < 4; b++) r.cells.forEach((c, i) => { if (c !== '.' || !i) add(talkJob(info, b * 16 + i, ch)); }); return [jobs, []]; }
  const o = singOct(info), l = inOrder(r); for (const c of new Set(ch)) l.forEach((n, i) => { const k = i % info.n, m = tune(r, n, c), dur = singDur(r, n); add(noteJob(k, m + o, dur)); if (S.thick) for (const u of under(m, c)) add(noteJob(k, u + o, dur, true)); });
  const pads = keysOf(r), holds = []; for (let m = Math.min(...pads) + o; m <= Math.max(...pads) + o + 4; m += 5) for (let k = 0; k < info.n; k++) holds.push(holdJob(k, m)); return [jobs, holds];
}
async function prepSing(r, ch = S.ch) { const info = await SND.singer(r.snd.card); if (!info || !info.n) return; const [now, later] = singJobs(r, info, ch), p = SND.singWant(r.snd.card, now); p.then(() => SND.singWant(r.snd.card, [...later, ...now])); return p; }
// マス・コード・テンポが変わったら、落ち着いたところで作り直す
const sungSig = new Map(); setInterval(() => {
  if (!S || !begun) return; for (const r of S.rows) { if (r.snd.fx !== 'sing') { sungSig.delete(r.id); continue; } const sig = JSON.stringify([r.snd.card, r.notes || r.cells, S.ch, S.bpm, S.sw, S.thick, S.song]), q = sungSig.get(r.id) || {}; if (q.sig !== sig) sungSig.set(r.id, { sig, done: q.done }); else if (q.done !== sig) { q.done = sig; prepSing(r); } }
}, 150);
const nearest = (s, kind, k, m) => { let b = null, d = 99; for (const x of s.got.values()) { if (x.kind !== kind || x.thin) continue; const g = Math.abs(x.m - m) + (x.k === k ? 0 : 50); if (g < d) { d = g; b = x; } } return b; };
// 作ってある声を鳴らす。頭の子音のぶんだけ早く始めて、母音を拍に合わせる
function sayIt(x, to, t, vol, rate, gone) { const R = rate * fx.fast, now = ctx.currentTime + 0.003; let at = t - x.c / R, off = 0; if (gone) { at = t; off = x.c + gone; } if (at < now) { off += (now - at) * R; at = now; } return off < x.buffer.duration - 0.02 ? { t: at, ...fire(x.buffer, to, at, vol, { rate, rel: 0.04, ...(off ? { at: off } : {}) }) } : null; }
let padK = -1, padT = -9, sungLast = [];
function playSing(r, m, t, dur, vel, chord, gone, n) {
  const id = r.snd.card, s = SND.sings.get(id); if (!canSing(id)) return null; const o = singOct(s.info), to = strip(r).in, all = [[m, 1]], hs = []; if (S.thick && chord) for (const u of under(m, chord)) all.push([u, S.thick * 0.7]);
  const vol = SING_VOL * voiceVol() * vel * (all.length > 1 ? chorus() : 1); let k; if (n) k = Math.max(0, inOrder(r).indexOf(n)) % s.info.n; else { k = padK = t - padT > 1.6 ? 0 : (padK + 1) % s.info.n; padT = t; }
  for (const [mm, a] of all) {
    if (n) { const x = s.got.get(noteJob(k, mm + o, singDur(r, n), a < 1).key) || nearest(s, 'note', k, mm + o); if (x) hs.push(sayIt(x, to, t, vol * a, Math.pow(2, (mm + o - x.m) / 12), gone)); }
    else { const x = nearest(s, 'hold', k, mm + o); if (x) { const rate = Math.pow(2, (mm + o - x.m) / 12); hs.push(fire(x.sus.buffer, to, t, vol * a, { rate, loop: [x.sus.loopStart, x.sus.loopEnd], at: Math.max(0, x.c - 0.03), rel: 0.2, dur })); } }
  }
  const got = hs.filter(Boolean); if (!got.length) return null; if (n) { for (const h of sungLast) if (h.t < got[0].t) h.off(got[0].t + 0.004); sungLast = got; } return { off: at => got.forEach(h => h.off(at)) };
}
function playTalk(c, to, t, v, at, gone) {
  const s = SND.sings.get(c.id); if (!canSing(c.id)) return null; const abs = ((at.bar * 16 + Math.floor(at.pos) - Math.round(gone / (15 / S.bpm))) % 64 + 64) % 64, j = talkJob(s.info, abs); let x = s.got.get(j.key); if (!x) for (const q of s.got.values()) if (q.kind === 'talk' && (!x || q.ch === j.ch)) x = q;
  const h = x && sayIt(x, to, t, SING_VOL * 1.15 * v, 1, gone); return h && { sing: true, off: h.off };
}

// ===================== くり返し =====================
let nextT = 0, step = 0, bar = 0, timer = 0, slack = 1;                          // slack：音の予約の余裕（秒）の、いちばん小さかった値。0より小さいと、音が遅れる
const line = [], skip = new Map();
// パッドの音：コードごとのペンタトニック。ドレミソラのうち、ファ・レのコードでは ミ→ファ、ソ・ミのコードでは ド→シ だけが変わる
const family = c => c === 'F' || c === 'Dm' ? 'F' : c === 'G' || c === 'Em' ? 'G' : 'C';
function slide(m, from, to) {
  const a = family(from), b = family(to), p = m % 12; let x = a === 'F' && p === 5 ? m - 1 : a === 'G' && p === 11 ? m + 1 : m;
  if (b === 'F' && x % 12 === 4) x++; else if (b === 'G' && x % 12 === 0) x--; return x;
}
// マスの音を、いまのコードでの高さに直す。パッドで入れた音（k）は、弾いたときと同じずらし方をする
const nearLead = r => r.id === 'lead' && kit(S.song).fit === 'near';
const tune = (r, n, ch) => n.k && nearLead(r) ? slide(n.m, S.ch[0], ch) : fit(n.o ?? n.m, S.ch[0], ch, r.id === 'bass' ? 'follow' : kit(S.song).fit, strong(n));
const chordNow = b => S.ch[(b == null ? bar : b) % 4];
const outLate = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
const everyOf = (r, c, sd) => { if (S.mine && INFO[r.id]) return 1; const e = c.buffer.duration / (16 * sd); return e > 2.05 ? 4 : e > 1.05 ? 2 : 1; };      // 録った音を何小節ごとに鳴らすか
function tick(ahead = AHEAD) {
  try {
    slack = Math.min(slack, nextT - ctx.currentTime);
    while (nextT < ctx.currentTime + ahead) {
      if (step === 0 && pending && pending.ready && !fx.mode) { commitSong(); bar = 0; }
      const sd = 15 / S.bpm / fx.fast, g = kit(S.song), t0 = nextT, t = t0 + (step % 2 ? S.sw * sd : 0), ch = chordNow(), vel = () => g.raw ? 1 : 0.93 + Math.random() * 0.14;
      line.push({ t: t0, step, bar, sd }); if (line.length > 320) line.shift();
      if (step === 0) barHead(t0);
      for (const r of S.rows) {
        const sk = skip.get(r.id + step); if (sk != null) { skip.delete(r.id + step); if (Math.abs(t - sk) < sd * 1.5) continue; }
        if (isTone(r)) { for (const n of r.notes) if (n.pos === step && !n.open) playTone(r, tune(r, n, ch), n.v, t, n.len * sd * 0.92, vel(), ch, 0, n); continue; }
        let c = r.cells[step];
        if (c === '.' && r.id === 'snare' && fillOn(bar)) { const f = fillOf()[step]; if (f && f !== '.') c = f; }      // 8小節目の自動フィルイン
        if (c === '.') continue;
        if (r.snd.card && !r.snd.cut) { const n = SND.cards.get(r.snd.card); if (n) { if (bar % everyOf(r, n, 15 / S.bpm)) continue; } }   // 1小節より長い声は、言い終わるまで待つ
        playHit(r, c, t + (r.id === 'kick' || g.raw ? 0 : Math.random() * 0.004), vel(), { bar, pos: step }); if (r.id === 'kick' && c === 'X' && r.on) duck(t);
      }
      fxStep(t0, sd); nextT += sd; if (++step === 16) { step = 0; bar = (bar + 1) % 8; }
    }
  } catch (e) { report(e); }
}
const fillOn = b => b === 7 && row('snare').on && row('snare').cells.some(c => c !== '.') && S.fill;
const fillOf = () => kit(S.song).fill || '........x.x.xxXX';
function play() { if (playing) return; resume(); keepAlive(true); playing = true; step = 0; bar = 0; line.length = 0; nextT = ctx.currentTime + 0.06; timer = setInterval(() => tick(), 25); tick(); ui.play(true); }
function stop() {
  setTap(false); keepAlive(false); letGo(); endAll(); clearInterval(timer); playing = false; skip.clear(); stopFx(); for (const v of voices) { try { v.s.stop(); } catch (e) {} }
  if (pending && pending.ready) commitSong(); ui.play(false);
}
// いま聞こえている場所
function heard(t) { for (let i = line.length - 1; i >= 0; i--) if (line[i].t <= t) return { pos: line[i].step + Math.min(1, (t - line[i].t) / line[i].sd), bar: line[i].bar }; return null; }
// 画面に出す場所。曲を手で動かしている間（テープ・スタッター）は、くり返している所を返す
const here = () => {
  if (!playing) return null; if (!fx.mode) return heard(ctx.currentTime - outLate()); if (!fx.at) return null;
  const L = fx.mode === 'stutter' && fx.loop, t = fx.at - outLate(); if (!L) return heard(t);
  const u = clamp(L.pos + ((t - L.t) % L.sec + L.sec) % L.sec / L.sec * L.len, L.a, L.b - 0.01); return { pos: u % 16, bar: (L.bar + (u >= 16 ? 1 : 0)) % 8 };      // 音が耳に届くまでの遅れも、くり返しの中で数える
};
// スタッターがくり返している所：t 秒から sec 秒間 → 何マス目から何マス分か。a〜b は、画面で囲むマス
function loopAt(t, sec) { const h = heard(t); if (!h) return null; const len = sec / (15 / S.bpm), a = Math.floor(h.pos + 0.15); return { t, sec, pos: h.pos, bar: h.bar, len, a, b: Math.max(a + 1, Math.ceil(h.pos + len - 0.15)) }; }
// 音に合わせて画面を動かす予約。画面のほうが毎コマ flush を呼ぶ。
// 指が触れている間は、25ミリ秒ごとの仕事（tick）が後回しにされることがあるので、ここでも音の予約を進める
const later = [], visual = (t, f) => later.push([t, f]);
function flush() { if (!ctx) return; if (playing) tick(); const t = ctx.currentTime - outLate(); for (let i = later.length - 1; i >= 0; i--) if (later[i][0] <= t) later.splice(i, 1)[0][1](); }

// ===================== エフェクト =====================
// 全体（スクラッチの声も入る）→ ビルドアップ（低い音を消す）→ ローパス → ワブル → そのまま ／ つかむ（テープ・スタッター）／ ディレイ
const DIV = [0.5, 1, 2, 4, 8], WOB = [4, 2, 4 / 3, 1, 0.5];                       // スタッター：1拍をいくつに分けるか　ワブル：1回のゆれの長さ（マス）
// テープ：指の位置（-1〜1）→ 速さ。右＝早回し（2倍まで）、左＝遅くなり、まん中で止まり、その先は逆回転
const tapeSpeed = v => v >= 0 ? 1 + v : v > -0.45 ? 1 + v / 0.45 : v > -0.6 ? 0 : (v + 0.6) / 0.4 * 1.3;
const ECHO = 0.75;                                                              // ディレイの間隔（拍）
const fx = { held: new Map(), rise: null, dive: null, drums: null, echo: null, wob: null, grab: null, mode: null, lag: 0, landAt: 0, fast: 1, tape: null, rub: null, scr: null, voice: false, loop: null };      // fast：曲の速さ（早回し）　loop：スタッターがくり返している所　rub：スクラッチ中 { lv 細かさ, on 鳴っているか }
const dryLevel = () => fx.mode || fx.echo ? 0 : 1;
function glide(p, v, tc, t = ctx.currentTime) { const now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.setTargetAtTime(v, t, tc); }
function setupFx() {
  fx.hp = filterNode('highpass', 10, 0.7); fx.sea = filterNode('lowpass', 20000, 0.7); fx.lp = filterNode('lowpass', 20000, 0.7); fx.cut = gainNode(1); fx.dry = gainNode(1); fx.over = gainNode(1); fx.verb = gainNode(0); fx.gate = gainNode(1); fx.hush = gainNode(1);
  mix.connect(fx.hush).connect(fx.hp).connect(fx.sea).connect(fx.lp).connect(fx.cut).connect(fx.dry).connect(fx.gate).connect(loopDuck); fx.over.connect(fx.gate); fx.sea.connect(fx.verb).connect(reverbIn);
  // ディレイ：いつも直前の音を覚えさせておき、押したらその音だけをくり返す
  fx.delay = ctx.createDelay(2); fx.send = gainNode(1); fx.back = gainNode(0); fx.wet = gainNode(0); const soft = filterNode('lowpass', 3600, 0.7), thin = filterNode('highpass', 140, 0.7);
  fx.cut.connect(fx.send).connect(fx.delay).connect(soft).connect(thin).connect(fx.wet).connect(fx.gate); thin.connect(fx.back).connect(fx.delay); fx.delay.delayTime.value = 60 / S.bpm * ECHO;
  const len = ctx.sampleRate * 2; fx.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = fx.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  if (ctx.audioWorklet) ctx.audioWorklet.addModule('fx-worklet.js?v=3').then(() => {
    fx.grab = new AudioWorkletNode(ctx, 'mug-grab', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }); fx.cut.connect(fx.grab).connect(fx.gate);
    fx.scr = new AudioWorkletNode(ctx, 'mug-rub', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2] }); const near = gainNode(0.14), far = gainNode(0.35); fx.scr.connect(mix); fx.scr.connect(near).connect(reverbIn); fx.scr.connect(far).connect(echoIn);
    fx.scr.port.onmessage = e => { if (fx.rub) ui.tell('scratch', e.data); }; setTimeout(rubReady, 1500);
    fx.grab.port.onmessage = e => { if (!fx.mode) return; if (e.data.loop) { fx.loop = loopAt(...e.data.loop); return; } if (e.data.caught) { caughtUp(); return; } if (e.data.lag != null) { fx.lag = e.data.lag; fx.at = e.data.now - fx.lag; } if (e.data.steady != null) land(e.data.steady, e.data.samples); };
  }).catch(e => console.warn('grab', e));
}
function crash(t, vol) { const n = ctx.createBufferSource(), f = filterNode('highpass', 4500, 0.7), g = gainNode(0); n.buffer = fx.noise; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6); n.connect(f).connect(g).connect(fx.over); n.start(t); n.stop(t + 1.7); n.onended = () => g.disconnect(); }
function shot(c, t, rate, vol) { const s = SND.songs.get(S.song); if (s) fire(s.hits[c], fx.over, t, vol, { rate }); }
const openGate = t => { fx.hush.gain.cancelScheduledValues(t); fx.hush.gain.setValueAtTime(1, t); };
const glow = (id, on) => ui.fx(id, on);                                           // 離したあと、効き終わるまで光らせる
function endRise(t, boom) {
  const r = fx.rise; if (!r) return; fx.rise = null; openGate(t); fx.hp.frequency.cancelScheduledValues(t); fx.hp.frequency.setValueAtTime(10, t); r.gain.gain.cancelScheduledValues(t); r.gain.gain.setValueAtTime(0, t); try { r.src.stop(t + 0.02); } catch (e) {}
  if (boom) { shot('K', t, 0.6, 0.6); crash(t, 0.3); } visual(t, () => glow('rise', false));
}
function endDive(t, splash) {
  if (!fx.dive) return; fx.dive = null; fx.sea.frequency.cancelScheduledValues(t); fx.sea.frequency.setTargetAtTime(20000, t, splash ? 0.012 : 0.05); fx.sea.Q.setTargetAtTime(0.7, t, 0.02); fx.verb.gain.setTargetAtTime(0, t, 0.08);
  if (splash) crash(t, 0.24); visual(t, () => glow('dive', false));
}
// 「ドラムだけ」の間は、メロディとベース（と、足した声）を消す。スクラッチの間は、メロディだけを声と入れかえる。
// トラックを選んだ直後は、その音だけを少しの間、前に出す（spot）
let spot = null;
function soloNow(t, tc) {
  const only = fx.drums, rub = fx.rub && fx.rub.on;
  for (const [id, s] of strips) { const r = row(id), p = s.solo.gain; p.cancelScheduledValues(t); p.setTargetAtTime(!r ? 1 : rub && id === 'lead' ? 0 : only && (isTone(r) || (!INFO[id] && r.snd.card)) ? 0 : spot && spot !== id ? 0.16 : 1, t, tc); }
}
function setSpot(id) { if (spot === id) return; spot = id; if (ctx) soloNow(ctx.currentTime, id ? 0.02 : 0.05); }
function endDrums(t) { if (!fx.drums) return; fx.drums = null; soloNow(t, 0.004); visual(t, () => glow('drums', false)); }
function endEcho(t) { if (!fx.echo) return; fx.echo = null; fx.dry.gain.cancelScheduledValues(t); fx.dry.gain.setTargetAtTime(dryLevel(), t, 0.003); fx.wet.gain.setTargetAtTime(0, t, 0.3); fx.back.gain.setTargetAtTime(0, t + 1, 0.02); fx.send.gain.setTargetAtTime(1, t + 1, 0.01); visual(t, () => glow('echo', false)); }
function barHead(t) { if (fx.rub && fx.rub.on) rubSend(t, bar); if (fx.rise && fx.rise.release) endRise(t, true); if (fx.dive && fx.dive.release) endDive(t, true); }
function fxStep(t, sd) {
  const r = fx.rise;
  if (step % 4 === 0) { if (fx.drums && fx.drums.release) endDrums(t); if (fx.echo && fx.echo.release) endEcho(t); }      // 次の拍でそろえて戻す
  if (r) {
    const k = Math.min(32, r.n), f = x => clamp(40 * Math.pow(35, Math.min(32, x) / 32), 20, 4000);
    fx.hp.frequency.setValueAtTime(f(k), t); fx.hp.frequency.exponentialRampToValueAtTime(f(k + 1) + 0.01, t + sd); r.band.frequency.setTargetAtTime(500 * Math.pow(16, k / 32), t, sd); r.gain.gain.setTargetAtTime(0.03 + 0.13 * k / 32, t, sd);
    const every = r.release && step >= 14 ? (step === 14 ? 1 : 0.5) : k < 12 ? 4 : k < 24 ? 2 : 1, vol = 0.16 + 0.18 * k / 32, rate = 1 + 0.5 * k / 32; if (step % Math.max(1, every) === 0) shot('S', t, rate, vol); if (every < 1) shot('S', t + sd / 2, rate, vol * 0.8); r.n++; visual(t, () => ui.tell('rise', k / 32));
    if (r.release && step === 15) { fx.hush.gain.setValueAtTime(1, t); fx.hush.gain.linearRampToValueAtTime(0, t + 0.006); }      // 決まる直前：曲だけを1マス消し、連打は残す
  }
  if (fx.wob) { const per = WOB[fx.wob.i], at = x => { const h = ((x / per) % 1 + 1) % 1; return 220 * Math.pow(20, h < 0.5 ? h * 2 : 2 - h * 2); }, q = fx.lp.frequency; q.setValueAtTime(at(step), t); for (let k = 1; k <= 8; k++) q.exponentialRampToValueAtTime(at(step + k / 8), t + sd * k / 8); }
  if (fx.echo && step % 3 === 0) { const n = fx.echo.n++; visual(t, () => ui.tell('echo', n)); }
}
function fxDown(id) {
  if (rec) return; if (!playing) play(); const t = ctx.currentTime; glow(id, false);
  if (id === 'dive') { fx.dive = { release: false }; glide(fx.sea.frequency, 2200, 0.08); fx.sea.Q.setTargetAtTime(2.5, t, 0.05); fx.verb.gain.setTargetAtTime(0.15, t, 0.1); }
  if (id === 'rise') {
    if (fx.rise) { fx.rise.release = false; openGate(t); return; }
    const src = ctx.createBufferSource(), band = filterNode('bandpass', 500, 0.8), gain = gainNode(0); src.buffer = fx.noise; src.loop = true; src.connect(band).connect(gain).connect(fx.over); src.start(); gain.gain.setTargetAtTime(0.03, t, 0.05); src.onended = () => gain.disconnect(); fx.rise = { src, band, gain, n: 0, release: false };
  }
  if (id === 'drums') { fx.drums = { release: false }; soloNow(t, 0.012); }
  if (id === 'echo') { fx.echo = { release: false, n: 0 }; for (const [p, v] of [[fx.send, 0], [fx.back, 0.76], [fx.wet, 1.1]]) glide(p.gain, v, 0.004); glide(fx.dry.gain, 0, 0.006); }
  if (id === 'wobble') { fx.wob = { i: 0 }; glide(fx.lp.frequency, 600, 0.02); fx.lp.Q.setTargetAtTime(8, t, 0.02); }
  if (id === 'tape') { endTape(); fx.tape = { grab: false }; }
  if (id === 'stutter') { endTape(); grab(id); }
  if (id === 'scratch' && canGrab()) { if (fx.fast !== 1) endTape(); fx.rub = { lv: 1, on: false }; rubReady(); }
}
const canGrab = () => { if (!fx.grab) ui.toast('このエフェクトは、このiPhoneでは使えませんでした'); return !!fx.grab; };
function grabMsg(id, o) { const t = ctx.currentTime, h = heard(t); fx.grab.port.postMessage({ m: id, beat: 60 / S.bpm, phase: h ? h.pos % 8 / 4 : 0, room: line.length ? Math.max(0, t - line[0].t) : 0, ...o }); }
function grab(id, o) { if (!canGrab()) return false; grabMsg(id, o); fx.mode = id; fx.lag = 0; fx.at = 0; fx.loop = null; glide(fx.dry.gain, 0, 0.003); return true; }
// 早回し：曲の進みと、鳴っている音の高さを、いっしょに速くする
function setFast(f) {
  if (Math.abs(f - fx.fast) < 0.004 && f !== 1 || f === fx.fast) return; const t = ctx.currentTime; for (const k in lastCard) if (lastCard[k].hold) lastCard[k].hold();
  fx.fast = f; for (const v of voices) { const p = v.s.playbackRate; p.cancelScheduledValues(t); p.setTargetAtTime(v.rate * f, t, 0.02); }
}
// テープを動かす：1倍より速ければ曲そのものを速く、遅ければ覚えた音のほうで動かす
function moveTape(speed) {
  const T = fx.tape; if (!T) return; T.speed = speed; if (speed !== 1) rubOff();
  if (T.grab) fx.grab.port.postMessage({ m: 'set', mode: 'tape', speed }); else if (speed < 1) { setFast(1); if (T.no) return; T.grab = grab('tape', { speed }); T.no = !T.grab; } else if (!fx.mode) setFast(speed);
}
// 遅らせたあとの早回しで、いまに追いついた：ここからは曲そのものを速くする
function caughtUp() { const T = fx.tape, t = ctx.currentTime; if (!T || !T.grab || fx.mode !== 'tape') return; T.grab = false; landed(); fx.grab.port.postMessage({ m: 'off', at: t + 0.01, cut: 0 }); glideOpen(t + 0.01); setFast(Math.max(1, T.speed)); }
const glideOpen = at => { const d = fx.dry.gain, now = ctx.currentTime; d.cancelScheduledValues(now); d.setValueAtTime(0, now); d.setValueAtTime(0, at); d.linearRampToValueAtTime(dryLevel(), at + 0.004); };
function endTape() { fx.tape = null; setFast(1); }
// v：上下に動かした量は0〜1、スタッターは0〜4、テープは-1〜1、スクラッチは細かさ0〜2
function fxMove(id, v) {
  const t = ctx.currentTime, send = o => { if (fx.grab) fx.grab.port.postMessage({ m: 'set', mode: id, ...o }); };
  if (id === 'dive' && fx.dive) { fx.sea.frequency.setTargetAtTime(2200 * Math.pow(2, -v * 3.6), t, 0.04); fx.verb.gain.setTargetAtTime(0.15 + v * 0.6, t, 0.05); }
  if (id === 'tape') moveTape(tapeSpeed(v));
  if (id === 'stutter') send({ div: DIV[v] });
  if (id === 'scratch' && fx.rub && fx.rub.lv !== v) { fx.rub.lv = v; if (fx.rub.on) rubSync(); }
  if (id === 'wobble' && fx.wob) fx.wob.i = Math.round(v * 4);
}
function fxUp(id) {
  const t = ctx.currentTime, late = (o, end) => { if (!o) return; if (playing) { o.release = true; glow(id, true); } else end(t); };
  if (id === 'dive') late(fx.dive, x => endDive(x, false)); if (id === 'rise') late(fx.rise, x => endRise(x, false)); if (id === 'drums') late(fx.drums, endDrums); if (id === 'echo') late(fx.echo, endEcho);
  if (id === 'wobble') { fx.wob = null; glide(fx.lp.frequency, 20000, 0.02); fx.lp.Q.setTargetAtTime(0.7, t, 0.02); }
  if (id === 'stutter' && fx.mode === id) fx.grab.port.postMessage({ m: 'back', mode: id });
  if (id === 'tape' && fx.tape) { if (fx.tape.grab && fx.mode === id) fx.grab.port.postMessage({ m: 'back', mode: id }); endTape(); }
  if (id === 'scratch') rubOff();                                                // すぐ元のメロディへ
}
const letGo = () => { for (const up of [...fx.held.values()]) up(); };
const landed = () => { fx.mode = null; fx.lag = 0; fx.loop = null; };
// 曲の進みごと動かしたあと：いま聞こえている場所（L秒前）から、曲を続ける
function land(L, samples) {
  const now = ctx.currentTime, open = glideOpen; landed(); if (!playing) return; if (L < 0.03) { if (now < fx.landAt) { open(fx.landAt); return; } fx.grab.port.postMessage({ m: 'off', at: now + 0.01, cut: 0 }); open(now + 0.01); return; }
  const want = now + 0.1 - L, i = line.findIndex(e => e.t > want), E = i < 0 ? { t: nextT, step, bar, sd: 15 / S.bpm } : line[i], at = E.t + L, end = Math.max(now, E.t);
  for (const v of voices) { if (v.t == null) continue; try { if (v.t >= E.t - 0.001) v.s.stop(v.t); else { v.g.gain.cancelScheduledValues(end); v.g.gain.setTargetAtTime(0, end, 0.004); v.s.stop(end + 0.03); } } catch (e) {} }      // 先に進んでいた分の音は止める
  if (i >= 0) line.splice(i); for (const e of line) e.t += L; lastCard = {}; step = E.step; bar = E.bar; nextT = at; fx.landAt = at;
  for (const s of strips.values()) { s.duck.gain.cancelScheduledValues(now); s.duck.gain.setTargetAtTime(1, now, 0.01); }
  carry(E, at); open(at); fx.grab.port.postMessage({ m: 'off', at, cut: samples }); tick(); if (fx.rub && fx.rub.on) rubGo();
}
// つなぐ所をまたいで鳴っているはずの、長い音の続きを鳴らす
function carry(E, t) {
  const sd = 15 / S.bpm, ch = chordNow(E.bar);
  for (const r of S.rows) {
    if (isTone(r)) { for (const n of r.notes) { const gone = (E.step - n.pos) * sd, left = n.len * sd * 0.92 - gone; if (gone > 0.001 && left > 0.06) playTone(r, tune(r, n, ch), n.v, t, left, 1, ch, gone, n); } continue; }
    const c = r.snd.card && !r.snd.cut && SND.cards.get(r.snd.card); if (!c) continue; const every = everyOf(r, c, sd);
    for (let k = 1; k * sd < c.buffer.duration - 0.05 && k < 64; k++) { const q = (E.bar * 16 + E.step - k + 128) % 128, v = r.cells[q % 16]; if (v !== '.' && !((q >> 4) % every)) { playHit(r, v, t, 1, { bar: E.bar, pos: E.step }, k * sd); break; } }
  }
}
// ---- スクラッチ：曲は止めず、メロディだけを「レコードをこすったような声」に替える。音の並びは、いまのメロディのまま ----
const RIFF = [[0, 2, 0], [3, 1, 0], [6, 1, 2], [7, 1, 0], [10, 2, 1], [14, 1, 0]];      // メロディがからっぽのとき：[マス, 長さ, 和音の何番目の音か]
// 声の大きさ：曲ごとに測って、曲ぜんぶより約4dB下（メロディが主役の静かな曲では、元のメロディより少し上）にそろえる
const RUB_VOL = { carnival: 1.06, denpa: 0.94, under: 0.79, mud: 0.75, monster: 0.95, aqua: 0.8, aurora: 0.64, mist: 0.72, toy: 0.92, dub: 1.3, rain: 0.7 };
// 1小節ぶんの、こする動き。細かさ lv：0＝1音ずつ　1＝すき間で「キュッ」と戻す　2＝音を細かく切り、すき間もぜんぶこする
function rubEvents(bar, lv) {
  const r = row('lead'), ch = chordNow(bar), M = SND.RUB_M, ev = [], mine = r.notes.filter(n => !n.open), tri = []; for (let m = 64; m < 76; m++) if (TRI[ch].includes(m % 12)) tri.push(m);
  const tone = (m, ya) => { let b = 0; M.forEach((x, i) => { if (Math.abs(x - m) < Math.abs(M[b] - m)) b = i; }); return { b: b + (ya ? M.length : 0), r: Math.pow(2, (m - M[b]) / 12) }; };      // いちばん近い高さの声を選び、足りないぶんは速さで合わせる
  const ns = (mine.length ? mine.map(n => ({ at: n.pos, len: Math.max(1, Math.round(n.len)), m: tune(r, n, ch) })) : RIFF.map(([at, len, k]) => ({ at, len, m: tri[k] }))).sort((a, b) => a.at - b.at);
  ns.forEach((n, i) => {
    const next = i + 1 < ns.length ? ns[i + 1] : { at: 16 + ns[0].at, m: ns[0].m }, len = Math.min(n.len, Math.min(next.at, 16) - n.at), end = n.at + len, v = tone(n.m, i % 2), back = { k: 'b', len: 1, from: 0.16, a: lv === 2 ? 0.4 : 0.5, ...tone(next.m, true) }; if (len < 1) return;
    if (lv === 2) for (let k = n.at; k < end; k++) ev.push({ k: 't', at: k, len: 1, from: 0, n: 2, ...v });
    else if (lv && len >= 4) ev.push({ k: 'n', at: n.at, len: 2, from: 0, ...v }, { k: 'b', at: n.at + 2, len: 1, a: 0.75, ...v }, { k: 'n', at: n.at + 3, len: len - 3, from: 0, ...v });
    else ev.push({ k: 'n', at: n.at, len, from: 0, hold: len === 1 ? 0.8 : 0.88, ...v });
    for (let k = lv === 2 ? end : next.at - 1; lv && k >= end && k < Math.min(next.at, 16); k++) ev.push({ ...back, at: k });
  });
  ev.forEach(e => { e.s = e.at + (e.at % 2 ? S.sw : 0); e.e = Math.min(16, e.s + e.len); }); ev.sort((a, b) => a.s - b.s); ev.forEach((e, i) => { if (ev[i + 1]) e.e = Math.min(e.e, ev[i + 1].s); }); return ev;
}
const rubSend = (at, bar) => fx.scr.port.postMessage({ m: 'bar', at, sd: 15 / S.bpm, vol: 0.62 * (RUB_VOL[S.song] || 1) * clamp(row('lead').vol, 0.4, 1.4), ev: rubEvents(bar, fx.rub.lv) });
// いま鳴っている小節と、もう予約ずみの次の小節の分を送る。そのあとは小節の頭ごと（barHead）
function rubSync() { const t = ctx.currentTime, h = heard(t); if (h) rubSend(t - h.pos * 15 / S.bpm, h.bar); for (const e of line) if (!e.step && e.t > t) rubSend(e.t, e.bar); }
function rubGo() { fx.rub.on = true; fx.scr.port.postMessage({ m: 'on' }); rubSync(); soloNow(ctx.currentTime, 0.004); }
function rubOff() { if (!fx.rub) return; fx.rub = null; fx.scr.port.postMessage({ m: 'off' }); soloNow(ctx.currentTime, 0.004); }
// 声は裏で1回だけ作る。できる前に押されたら、できしだい鳴らす
function rubReady() { if (fx.voice) { if (fx.rub && !fx.rub.on) rubGo(); return; } SND.rubVoice(ctx.sampleRate).then(voice => { if (!fx.voice) { fx.voice = true; fx.scr.port.postMessage({ m: 'voice', voice }); } if (fx.rub && !fx.rub.on) rubGo(); }); }
function stopFx() {
  const t = ctx.currentTime; endRise(t, false); endDive(t, false); openGate(t); endDrums(t); endEcho(t); if (fx.mode && fx.grab) fx.grab.port.postMessage({ m: 'stop' }); landed(); rubOff(); soloNow(t, 0.004); endTape(); fx.landAt = 0; glide(fx.dry.gain, 1, 0.01);
  for (const id of ['rise', 'dive', 'drums', 'echo']) glow(id, false);
}

// ===================== 録音 =====================
let rec = null;                                       // 用意中 { wait } → 録音中 { st, src, pr, z, chunks, peaks, done }
// done：録れたあとにすること（録った音がわたる）
async function startRec(done) {
  if (rec) return; endAll(); letGo(); setSpot(null); const me = rec = { wait: true, peaks: [] }; ui.rec('wait'); await resume();
  loopDuck.gain.setTargetAtTime(0, ctx.currentTime, 0.015);                                   // 録っている間は、曲を消す
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); } catch (e) { endRec(); ui.toast('マイクが使えません（設定 → Safari → マイク）', 3000); return; }
  if (rec !== me || !me.wait) { st.getTracks().forEach(t => t.stop()); endRec('early'); return; }     // 用意ができる前に、指を離していた
  const src = ctx.createMediaStreamSource(st), pr = ctx.createScriptProcessor(2048, 1, 1), z = gainNode(0), chunks = [], peaks = [], max = REC_SEC * ctx.sampleRate; let n = 0;
  pr.onaudioprocess = e => { if (n < max) { const x = new Float32Array(e.inputBuffer.getChannelData(0)); let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); chunks.push(x); peaks.push(p); n += 2048; } if (n >= max) stopRec(); };
  src.connect(pr); pr.connect(z).connect(ctx.destination); rec = { st, src, pr, z, chunks, peaks, done, full: Math.ceil(max / 2048) }; ui.rec('live');
}
function endRec(why) { rec = null; ui.rec('', why); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} resume(); loopDuck.gain.setTargetAtTime(0.8, ctx.currentTime + 0.08, 0.03); }
function stopRec() {
  if (!rec) return; if (rec.wait) { rec.wait = false; return; }
  const r = rec; r.pr.onaudioprocess = null; r.src.disconnect(); r.pr.disconnect(); r.z.disconnect(); r.st.getTracks().forEach(t => t.stop()); endRec();
  if (playing) tick(0.5);                                                       // 録った音を調べる間も曲が途切れないように、少し先まで予約しておく
  const all = new Float32Array(r.chunks.length * 2048); r.chunks.forEach((c, i) => all.set(c, i * 2048)); const d = SND.trimAndNormalize(all, ctx.sampleRate);
  if (!d) { ui.toast('音が小さいか短すぎました。もう一度どうぞ', 2200); return; }
  const c = SND.addCard(d, ctx.sampleRate); SND.save(c); r.done(c);
}

// ===================== たたく・弾く =====================
const holds = new Set();
function record(r, make) {
  if (!tapMode || !playing) return null; const h = heard(ctx.currentTime - outLate()); if (!h) return null; const pos = Math.round(h.pos) % 16; remember(); skip.set(r.id + pos, ctx.currentTime); const e = make(pos); ui.row(r); ui.flash(r.id, pos); return e;
}
const plainHat = r => S.mine && r.id === 'hat' && !!r.snd.card;                  // 録った音のリズム：短い・長いはなく、強い・弱いだけ
function setTap(on) { if (tapMode === on) return; tapMode = on; if (S.grow) growTapped(on); ui.tap(on); }
function tapHit(r, cell) { if (rec) return; playHit(r, cell, ctx.currentTime); record(r, pos => { r.cells[pos] = cell === 'H' && pos % 2 && !plainHat(r) ? 'h' : cell; }); }
// パッドの8つの音（曲の高さに近い ドレミソラ）。鳴っているコードに合わせて、少しだけ動く
function keysOf(r) { const lo = Math.min(...(r.notes.length ? r.notes : read(kit(S.song)[r.id])).map(n => n.m)), five = [0, 2, 4, 7, 9], all = []; for (let m = lo - 4; all.length < 8; m++) if (five.includes(((m % 12) + 12) % 12) && (all.length || m >= lo - 2)) all.push(m); return all; }
const keyAt = (home, ch) => { const m = slide(home, 'C', ch); return { m, lit: TRI[ch].includes(m % 12), name: KANA[deg(m) % 7] }; };
function tapKey(r, m, ch) {
  if (rec) return null; const v = (r.notes[0] || read(kit(S.song)[r.id])[0]).v, s = playTone(r, m, v, ctx.currentTime, null, 1, ch); if (!s) return null;      // 見えているとおりの音を鳴らす
  const near = nearLead(r), home = near ? slide(m, ch, S.ch[0]) : fit(m, ch, S.ch[0], 'follow', true);                                                          // マスには、1小節目の高さに直して入れる
  const note = record(r, pos => { r.notes = r.notes.filter(n => n.pos !== pos); const n = { pos, m: home, len: 1, v, open: true, ...(near ? { k: true } : {}) }; r.notes.push(n); return n; }), k = { s, note, r, t: ctx.currentTime }; holds.add(k); return k;
}
function endKey(k) { if (!k || !holds.delete(k)) return; const t = ctx.currentTime; k.s.off(Math.max(t, k.t + 0.06)); if (k.note) { k.note.len = clamp(Math.round((t - k.t) / (15 / S.bpm)), 1, 16); delete k.note.open; ui.row(k.r); } }
const endAll = () => { for (const k of [...holds]) endKey(k); };
const hear = (r, n) => { if (!playing) playTone(r, n.m, n.v, ctx.currentTime, 0.22, 1, S.ch[0], 0, r.notes.includes(n) ? n : null); };
const sample = q => { if (!playing) isTone(q) ? hear(q, q.notes[0] || read(kit(S.song)[q.id])[0]) : playHit(q, isCut(q) ? '1' : 'X', ctx.currentTime); };      // 止まっているときだけ、1つ鳴らして聞かせる

// ===================== コード（4小節分） =====================
const CHORD = { C: '明るい', F: '明るい', G: '明るい', Am: 'せつない', Dm: 'せつない', Em: 'せつない' };
const FLOW = [[['Am', 'F', 'C', 'G'], '盛り上がる'], [['F', 'G', 'Em', 'Am'], 'きらきら'], [['Dm', 'G', 'Dm', 'G'], 'ファンク'], [['Am', 'Em', 'F', 'C'], 'はまる']];
let chFrom = null;                                                             // コードを選び始めたときの、メロディとベース
const phraseNow = () => ({ ch: S.ch[0], lead: row('lead').notes.map(n => ({ ...n })), bass: row('bass').notes.map(n => ({ ...n })) });
const beginChords = () => { if (!chFrom) chFrom = phraseNow(); }, endChords = () => { chFrom = null; };
// 高さの移し方：曲のもとの高さから上下3音以内におさめる（何度変えても、だんだん高くなったりしない）
const lift = c => { const w = x => WHITE.indexOf(TRI[x][0]); let d = w(c) - w(kit(S.song).ch[0]); return d > 3 ? d - 7 : d < -3 ? d + 7 : d; };
// one：1つだけ変えたときの番号。まとめて変えたときは -1
async function setChords(ch, one = -1) {
  if (ch.join() === S.ch.join()) return; const robo = S.rows.filter(r => r.snd.fx); if (robo.length) await Promise.all(robo.map(r => loadSnd(r.snd, r.id, ch)));
  remember(); const from = chFrom || phraseNow();
  if (ch[0] !== S.ch[0]) {                                                     // マスに見えているのは1小節目の高さなので、いっしょに動かす
    const d = lift(ch[0]) - lift(from.ch), near = kit(S.song).fit === 'near', move = n => ({ ...n, m: undeg(deg(n.m) + d) });
    row('bass').notes = from.bass.map(move); row('lead').notes = from.lead.map(n => near && n.k ? { ...n, m: slide(n.m, from.ch, ch[0]) } : near ? { ...n, m: fit(n.o ?? n.m, from.ch, ch[0], 'near', strong(n)), o: undefined } : move(n)); ui.row(row('lead')); ui.row(row('bass'));
  }
  const all = S.ch.filter((c, i) => c !== ch[i]).length > 1 || one < 0; S.ch = [...ch]; rechord(); ui.chords();
  if (!playing) (all ? ch : [ch[one]]).forEach((c, i) => {                     // 止まっているときは、その場で鳴らして聞かせる
    const t = ctx.currentTime + 0.03 + i * 0.42, l = row('lead'), v = (l.notes[0] || read(kit(S.song).lead)[0]).v, w = (row('bass').notes[0] || read(kit(S.song).bass)[0]).v;
    if (!S.grow || S.grow > 3) for (let m = 64; m < 76; m++) if (TRI[c].includes(m % 12)) playTone(l, m, v, t, 0.38, 0.6); for (let m = 33; m < 45; m++) if (m % 12 === TRI[c][0]) playTone(row('bass'), m, w, t, 0.38, 0.9);
  });
}

// ===================== 音色・並び・トラックを変える =====================
// 歌える声のない音（手拍子など）では「うたう」を使えないので、そのままの音にする
const singable = snd => { if (snd.fx !== 'sing' || canSing(snd.card)) return snd; ui.toast('この音には、歌える声が見つかりません', 2600); return voice(snd.card); };
const voice = (id, kind, cut) => ({ card: id, ...(kind ? { fx: kind } : {}), ...(cut ? { cut: true } : {}) });
// 続けて選び直したときは、最後に選んだ音だけを使う（用意に時間がかかる音が、あとから上書きしない）
let setting = null;
async function setSound(id, snd) {
  const me = setting = {}; await loadSnd(snd, id); if (setting !== me) return false; snd = singable(snd); const q = row(id); if (!q) return false;
  remember(); if ((INFO[id] || snd.card) && !(snd.card && q.snd.card === snd.card)) q.vol = 1; fitCells(q, snd); q.snd = snd; applyRow(q); ui.row(q); sample(q); tidy(); return true;
}
const setNotes = (id, notes) => { remember(); const r = row(id); r.notes = notes.map(n => ({ ...n })); ui.row(r); }, setCells = (id, cells) => { remember(); const r = row(id); r.cells = [...cells]; ui.row(r); };
const emptyRow = r => r.notes ? !r.notes.length : r.cells.every(c => c === '.');
const clearRow = id => row(id).notes ? setNotes(id, []) : setCells(id, Array(16).fill('.'));
function flipRow(id) { remember(); const r = row(id); r.on = !r.on; applyRow(r); ui.row(r); return r.on; }
function dropRow(id) { remember(); strip(row(id)).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01); S.rows = S.rows.filter(r => r.id !== id); if (selected === id) selected = 'kick'; ui.all(); }
const isFull = () => S.rows.length >= 5 + MAX_EXTRA, FULL_SAY = 'トラックは、ぜんぶで' + (5 + MAX_EXTRA) + 'つまでです';
let adding = false;
async function addRow(snd, cells) {
  if (adding) return null; if (isFull()) { ui.toast(FULL_SAY); return null; } adding = true; try { await loadSnd(snd, 'x'); } finally { adding = false; } snd = singable(snd);
  remember(); const id = ['x1', 'x2', 'x3'].find(x => !row(x)); S.rows.push({ id, on: true, x: 1, y: 0, vol: 1, snd, cells: [...cells] }); selected = id; applyRow(row(id)); ui.all(); sample(row(id)); return id;
}
// 足せるリズムの音の、はじめの並び
const PERC_BEAT = { conga: 'X..x..X...x.X...', congah: '..X..X....X..X..', bell: 'X...X...X...X...', rim: '...X..X....X..X.', shaker: 'XxxxXxxxXxxxXxxx', tamb: '..X...X...X...X.', snap: '....X.......X...', clap: '....X.......X...', tom: '..........X.X.X.', taiko: 'X..X..X.........', crash: 'X...............' };
// 録った音を、ほかのトラックへ移す。元の段は曲の音に戻る（足した段なら、なくなる）。
// 続けて選び直したときは、移す前からやり直すので、通りすぎた段は元のまま
let moved = null;
async function moveTo(from, to) {
  const cur = JSON.stringify(S), again = moved && moved.after === cur ? moved : null, base = again ? again.base : cur, home = again ? again.home : from, next = JSON.parse(base), src = next.rows.find(r => r.id === home), snd = src.snd;
  let id = to;
  if (to === (INFO[home] ? home : 'new')) id = home;                         // 元の段に戻す
  else {
    if (to === 'new') { id = ['x1', 'x2', 'x3'].find(x => !next.rows.some(r => r.id === x)); if (!id) { ui.toast(FULL_SAY); return null; } next.rows.push({ id, on: true, x: 1, y: 0, vol: 1, snd, cells: [...'X...............'] }); }
    else Object.assign(next.rows.find(r => r.id === to), { snd: voice(snd.card, isTone({ id: to }) && shaped(snd) || to === 'bass' && snd.fx === 'sing' ? null : snd.fx), vol: 1, on: true });        // チョップは、足した段だけ
    if (INFO[home]) Object.assign(src, { snd: own(next.song)[home], vol: 1 }); else next.rows = next.rows.filter(r => r.id !== home);
  }
  await Promise.all(next.rows.map(r => loadSnd(r.snd, r.id, next.ch))); if (JSON.stringify(S) !== cur) return null;
  if (id === home) { if (again) past.pop(); moved = null; } else if (!again) remember();
  for (const r of S.rows) if (!next.rows.some(x => x.id === r.id)) strip(r).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
  S = next; if (id !== home) moved = { base, home, after: JSON.stringify(S) }; selected = id; refresh(); sample(row(id)); return id;
}
// 録れた音を、加工しながら聞く
let trying = null, tried = null;
async function tryCard(c) {
  const me = trying = {}; if (tried) tried.off(ctx.currentTime, 0.05); tried = null; if (c.fx === 'robo') await SND.robo(c.id, S.ch); if (c.fx === 'sing') { await prepSing({ id: 'x', snd: { card: c.id }, cells: ['X'] }); if (!canSing(c.id)) { singable({ card: c.id, fx: 'sing' }); c.fx = null; } } if (trying !== me) return;
  if (c.cut) {                                                                  // チョップ：「スキップ」の型で1小節だけ聞かせる。曲が鳴っていれば、次の拍から
    const sd = 15 / S.bpm, h = playing && heard(ctx.currentTime), wait = h ? (4 - h.pos % 4) % 4 : 0, t0 = ctx.currentTime + 0.03 + wait * sd, hs = []; let last = null;
    cutCells({ card: c.id }).forEach((x, i) => { if (x === '.') return; const t = t0 + i * sd, b = h ? h.bar + (h.pos + wait + i >= 16 ? 1 : 0) : 0; if (last) last.off(t, 0.02); hs.push(last = playPiece(c, c.fx, x, mix, t, 1, b)); }); tried = { off: (a, rel) => hs.forEach(q => q.off(a, rel)) }; return;
  }
  const t = ctx.currentTime + 0.05; tried = c.fx === 'sing' && playTalk(c, mix, t, 1, { bar: where().bar, pos: 0 }, 0) || c.fx === 'robo' && fireRobo(c, mix, t, 1, where()) || fire(c.buffer, mix, t, c.hitGain);
}
const endTry = () => { trying = null; if (tried) { tried.off(ctx.currentTime, 0.06); tried = null; } };
const cardsNew = () => [...SND.cards.values()].sort((a, b) => b.created - a.created);

// ===================== 1から作る：1つの音から育てる =====================
// 段ごとに、録った音からトラックを1つずつ作る。型は3つ（いちばん左が、はじめに入る）。vol は、5つそろったときにメロディが前に出る大きさ
const GROW = [
  { id: 'hat', vol: 0.85, how: '録った音を、そのままリズムに', types: [['ころころ', 'HhhHhhHhHhhHhhHh'], ['うらノリ', '.hH..hH..hH..hH.'], ['ゆったり', 'H.....H...h.H...']] },
  { id: 'kick', fx: 'don', how: 'うんと低くして、キックに', types: [['4つ打ち', 'X...X...X...X...'], ['スキップ', 'X..X..X.X..X..X.'], ['ゆったり', 'X.......X.......']] },
  { id: 'bass', how: '低くして、音程をつけた', types: [['うらノリ', '2 A1 2, 6 A1 2, 10 A1 2, 14 A1 1, 15 G1 1'], ['はずむ', '0 A1 2, 3 A1 2, 6 A2 1, 8 A1 2, 11 A1 2, 14 G1 2'], ['どっしり', '0 A1 8, 8 A1 4, 12 E2 4']] },
  { id: 'lead', vol: 1.6, how: '上げ下げして、メロディに', types: [['ころころ', '0 A4 1, 2 C5 1, 3 E5 2, 6 D5 1, 7 C5 1, 9 A4 1, 10 C5 2, 13 D5 1, 14 E5 2'], ['かけあい', '2 E5 1, 3 E5 1, 5 G5 1, 6 E5 2, 11 D5 1, 12 C5 1, 14 A4 2'], ['のびのび', '0 E5 6, 6 D5 4, 10 C5 6']] },
  { id: 'snare', fx: 'tan', vol: 1.2, how: '短く、するどくして、スネアに', types: [['2と4', '....X.......X...'], ['おいかけ', '...X..X....X..X.'], ['うら', '..X...X...X...X.']] },
];
const growOf = id => GROW.find(g => g.id === id);
const typeOf = (g, i) => { const v = g.types[i][1]; return g.id === 'bass' || g.id === 'lead' ? { notes: read(v).map(n => ({ ...n, m: fit(n.m, SEED.ch[0], S.ch[0], 'follow', true), k: true })) } : { cells: [...v] }; };
const shapeOf = r => r.notes ? JSON.stringify(r.notes.map(n => [n.pos, n.m, n.len]).sort((a, b) => a[0] - b[0])) : r.cells.join('');
// 録った音から、曲を始める
function growFrom(c) {
  const again = S.grow && !past.length; if (begun && !again) remember(); if (begun) hushExtras(true); setTap(false); pending = null;
  const key = S.key; S = born({ song: SEED.song, mine: true, grow: 1, ...origin(SEED.song, true), rows: GROW.map(g => ({ id: g.id, on: true, x: 1, y: 0, vol: g.vol || 1, snd: voice(c.id, g.fx), ...(g.id === 'bass' || g.id === 'lead' ? { notes: [] } : { cells: Array(16).fill('.') }) })) }); if (again) S.key = key;
  Object.assign(row('hat'), typeOf(GROW[0], c.buffer.duration > 0.9 ? 2 : 0)); selected = 'hat'; begun = true; setupSong(); refresh();
  SND.loadSong(SEED.song); if (!playing) play(); ui.grow('hat');
}
let growing = false;
async function growNext() {
  if (rec || growing) return; setTap(false); remember();
  if (S.grow === GROW.length) { delete S.grow; ui.all(); ui.grow(null); return; }
  growing = true; if (playing) tick(0.4); try {                                    // 新しい段の音を作る間も、途切れないように
    const g = GROW[S.grow], r = row(g.id), c = SND.cards.get(row('hat').snd.card); S.grow++; r.snd = voice(c.id, g.fx); await loadSnd(r.snd, g.id);
    Object.assign(r, typeOf(g, 0)); selected = g.id; refresh(); if (!playing) play(); ui.grow(g.id);
  } finally { growing = false; }
}
const growType = i => { const g = growOf(selected); remember(); Object.assign(row(g.id), typeOf(g, i)); ui.row(row(g.id)); sample(row(g.id)); };
// この段だけ、べつの音に替える（低くする・短くするなどの加工は同じ）
async function growSwap(c) { const g = growOf(selected); if (!g || !S.grow) return; const snd = voice(c.id, g.fx); await loadSnd(snd, g.id); remember(); const r = row(g.id); r.snd = snd; applyRow(r); ui.row(r); sample(r); ui.toast(rowName(g.id) + 'を「' + c.name + '」にしました'); }
// 打ち込み：からっぽにしてから、自分でたたく。何も入れずにやめたら、元の型に戻す
let tapFrom = null;
function growTapped(on) {
  if (on && !tapFrom) { const r = row(selected); remember(); tapFrom = { id: r.id, was: r.notes ? { notes: r.notes } : { cells: r.cells } }; if (r.notes) r.notes = []; else r.cells = Array(16).fill('.'); ui.row(r); }
  if (!on && tapFrom) { const q = row(tapFrom.id); if (emptyRow(q)) { Object.assign(q, tapFrom.was); ui.row(q); if (past[past.length - 1] === JSON.stringify(S)) past.pop(); } tapFrom = null; }
}

// ===================== 曲の保存（この端末の中だけ） =====================
// now＝つづき（自動）、songs＝残した曲、autos＝残さないまま別の曲に移ったときに、自動で残した曲。音だけ版と同じ入れ物なので、そちらで残した曲も開ける
const BOX = { now: 'mugbeat-now', songs: 'mugbeat-songs', autos: 'mugbeat-autos' };
function boxOf(k) { try { const v = JSON.parse(localStorage.getItem(BOX[k])); return k === 'now' ? v : Array.isArray(v) ? v : []; } catch (e) { return k === 'now' ? null : []; } }
let full = false;
function putBox(k, v) { try { localStorage.setItem(BOX[k], JSON.stringify(v)); full = false; return true; } catch (e) { if (!full) ui.toast('このiPhoneに保存できませんでした', 3000); full = true; return false; } }
let held = (() => { const v = boxOf('now'); try { return v && kit(JSON.parse(v.s).song) ? v : null; } catch (e) { return null; } })();
// 録った音を使っている、残した曲の名前（なければ空）
const usedIn = card => { const r = [...boxOf('songs'), ...boxOf('autos')].find(r => r.s.includes('"' + card + '"')); return r ? r.name : held && held.s.includes('"' + card + '"') && begun && JSON.parse(held.s).key !== S.key ? titleOf(JSON.parse(held.s)) : ''; };
// いまの曲を「つづき」に書く。できている曲を聞いているだけの間は、前のつづきを消さない。いじった曲から別の曲へ移ったら、前の曲は自動で残す
function keepNow() {
  if (!begun) return; const s = JSON.stringify(S); if (held && held.s === s) return;
  const old = held && JSON.parse(held.s); if (old && old.key !== S.key && touched(old)) { if (!touched(S) && !S.from) return; const mark = markOf(old); if (!boxOf('songs').some(r => markOf(JSON.parse(r.s)) === mark)) putBox('autos', [{ id: old.key, name: titleOf(old), at: held.at, s: held.s }, ...boxOf('autos').filter(r => r.id !== old.key && markOf(JSON.parse(r.s)) !== mark)].slice(0, 3)); }
  held = { s, at: Date.now() }; putBox('now', held);
}
setInterval(keepNow, 800); window.addEventListener('pagehide', keepNow);
// 名札だけを変える。←で戻ったあとも、同じ曲だとわかるようにする
function tag(key, o) { if (S.key === key) Object.assign(S, o); past.forEach((p, i) => { const q = JSON.parse(p); if (q.key === key) past[i] = JSON.stringify(Object.assign(q, o)); }); ui.top(); }
const setRec = (k, id, f) => { const l = boxOf(k), i = l.findIndex(r => r.id === id); if (i < 0) return; const r = f(l[i]); if (r) l[i] = r; else l.splice(i, 1); putBox(k, l); };
const store = {
  songs: () => boxOf('songs'), autos: () => boxOf('autos').filter(a => a.id !== S.key), now: keepNow, touched: () => touched(S), from: () => boxOf('songs').find(r => r.id === S.from),
  // いまの曲を残す。id がなければ新しく、あれば上書き
  keep(name, id = 's' + newKey()) {
    const recs = boxOf('songs'), o = { from: id, name, base: markOf(S) }, rec = { id, name, at: Date.now(), s: JSON.stringify({ ...S, ...o }) };
    if (!putBox('songs', [rec, ...recs.filter(r => r.id !== id)])) return false; putBox('autos', boxOf('autos').filter(r => r.id !== S.key)); tag(S.key, o); keepNow(); return true;
  },
  newName() { const had = new Set(boxOf('songs').map(r => r.name)), base = S.mine ? 'わたしの曲' : kit(S.song).name + (touched(S) ? '（いじった）' : ''); let n = 1, v = base; while (had.has(v)) v = base + ' ' + ++n; return v; },
  rename(r, name) { setRec('songs', r.id, q => ({ ...q, name, s: JSON.stringify({ ...JSON.parse(q.s), name }) })); if (S.from === r.id) tag(S.key, { name }); },
  keepAuto(r, name) { const id = 's' + newKey(), q = { ...JSON.parse(r.s), from: id, name }; q.base = markOf(q); if (!putBox('songs', [{ id, name, at: r.at, s: JSON.stringify(q) }, ...boxOf('songs')])) return false; setRec('autos', r.id, () => null); return true; },
  drop(r, k) { setRec(k, r.id, () => null); if (S.from === r.id) tag(S.key, { from: null, base: 0 }); },
  open(r, k) { const s = JSON.parse(r.s); return openSong(k === 'songs' ? { ...s, key: newKey(), from: r.id, name: r.name, base: markOf(s) } : s); },
};

// ===================== はじめる・つなぐ =====================
let lastErr = ''; function report(e) { const m = (e && (e.message || e.reason && e.reason.message)) || String(e); console.error(e); if (m !== lastErr) { lastErr = m; ui.toast('エラー：' + m, 5000); } }
window.addEventListener('error', e => report(e.error || e.message)); window.addEventListener('unhandledrejection', e => report(e.reason));
const resume = async () => { if (ctx && ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { resume(); return; } keepNow(); endAll(); letGo(); if (playing) stop(); });      // 裏に回ると時計が遅くなって音が乱れるので、止める
window.addEventListener('pageshow', resume); window.addEventListener('blur', () => { endAll(); letGo(); }); document.addEventListener('touchend', resume, { passive: true });
// はじめの曲は、開くたびにランダム（前回と同じ曲は続けない）。?song= で決めることもできる
const opening = (() => { const q = new URLSearchParams(location.search).get('song'); if (KITS.some(k => k.id === q)) return q; let last = null; try { last = localStorage.getItem('mugbeat-last'); } catch (e) {} const l = KITS.filter(k => k.id !== last), id = l[Math.floor(Math.random() * l.length)].id; try { localStorage.setItem('mugbeat-last', id); } catch (e) {} return id; })();
SND.onError = report; SND.start(); if (held) for (const q of [{ song: JSON.parse(held.s).song }, ...JSON.parse(held.s).rows.map(r => r.snd)]) if (!q.card) SND.load(q); const first = loadKit(opening); applySong(opening);
// 音の部屋は、はじめのタップの中で作る（iPhoneの決まり）。1回だけ
let awake = null;
const wake = () => awake || (awake = (async () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}                    // 音の部屋を作る前に決める
  setupAudio(); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); await resume(); await SND.restore();
})());
async function begin() { await Promise.all([first, wake()]); setupSong(); begun = true; refresh(); }
async function goOn() { await wake(); const next = JSON.parse(held.s), lost = mend(next); await loadAll(next); S = next; if (S.grow) selected = GROW[S.grow - 1].id; setupSong(); begun = true; refresh(); if (lost) ui.toast(LOST, 3000); }

window.MUG = {
  ui, clamp, KITS, INFO, PERC, BEATS, CUTS, CHORD, FLOW, GROW, KANA, WOB, DIV, PERC_BEAT, FULL: { sw: 0.35, duck: 0.9, wide: 1 }, FULL_SAY,
  get S() { return S; }, get ctx() { return ctx; }, get playing() { return playing; }, get tapMode() { return tapMode; }, get pending() { return pending; }, get rec() { return rec; }, get begun() { return begun; }, get held() { return held; }, get selected() { return selected; }, set selected(v) { selected = v; },
  kit, row, isTone, isCut, isFull, nameOf, rowName, sourceOf, cardName, songName, titleOf, countOf, wrap, cutCells, plainHat, everyOf, origin, remember, applyRow, setTempo, setWide, makeRoom, undo, play, stop, here, flush, fillOn, fillOf,
  fx, fxDown, fxMove, fxUp, tapeSpeed, letGo, setSpot, startRec, stopRec, setTap, tapHit, tapKey, endKey, endAll, keysOf, keyAt, hear, sample, playHit: (r, c) => playHit(r, c, ctx.currentTime), beginChords, endChords, setChords,
  setSound, giftOf, voice, shaped, setNotes, setCells, clearRow, flipRow, dropRow, addRow, moveTo, tryCard, endTry, cardsNew, usedIn, chooseSong, store, deg, undeg, read, fit, under, nearLead, settle, touch, emptyRow, strips, outLate, resume, report,
  growOf, typeOf, shapeOf, growFrom, growNext, growType, growSwap, wake, begin, goOn,
};
window.__m = { get S() { return S; }, get ctx() { return ctx; }, get playing() { return playing; }, get bar() { return bar; }, get slack() { return slack; }, set slack(v) { slack = v; }, get pending() { return pending; }, fx, voices, end: () => ceiling, chooseSong, strips, row, undo, growFrom };      // 確かめるときに使う入口
})();
