// Mugbeat 音だけ版 2
// メロディ・ベース・キック・スネア・ハイハットの5行、1小節だけ。見えているマス目が、鳴っているもののすべて。
(() => {
'use strict';
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const { fit, under, read, strong, deg, undeg, WHITE, TRI } = SIMPLEKIT, { PERC, BEATS, ROWS } = KITLIB;
const MAX_EXTRA = 3, REC_SEC = 4, AHEAD = 0.12;
const INFO = { lead: ['メロディ', '#ff7eb6'], bass: ['ベース', '#a970ff'], kick: ['キック', '#ff9f43'], snare: ['スネア', '#ffd84d'], hat: ['ハイハット', '#4cc9f0'] };
const EXTRA_COLOR = ['#7be0a4', '#f08a7b', '#c9d3e6'];
const KANA = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ'], VEL = { X: 1, x: 0.42, H: 0.9, h: 0.45, O: 0.8 };
const NEXT = { hat: ['.', 'H', 'O', 'h'], other: ['.', 'X', 'x'] };
const kit = id => KITS.find(k => k.id === id);

// ===================== いまの曲（もどせるもの全部） =====================
let S = null;                       // { song, mine（1から作った曲）, grow（育てている途中の段 1〜5）, bpm, ch（4小節分のコード）, key・from・name・base（保存のための名札）, sw, duck, wide, thick, fill（ノリ）, rows: [{ id, notes または cells, snd, on, x, y, vol }] }
let selected = 'lead', fxMode = false, tapMode = false, playing = false, pending = null;
const past = [];
const row = id => S.rows.find(r => r.id === id), isTone = r => r.id === 'lead' || r.id === 'bass';
const colorOf = r => (INFO[r.id] || [0, EXTRA_COLOR[+r.id[1] - 1]])[1];
const cardName = r => r.snd.card && SND.cards.get(r.snd.card) ? SND.cards.get(r.snd.card).name : '';
const MINE = { hat: 'リズム', kick: 'ドン', snare: 'タン' }, rowName = id => S.mine && MINE[id] || INFO[id][0];      // 1から作った曲では、行の呼び名が変わる
const nameOf = r => INFO[r.id] ? rowName(r.id) : r.snd.perc ? PERC[r.snd.perc] : r.snd.card ? cardName(r) : { K: 'キック', S: 'スネア', H: 'ハイハット' }[r.snd.c] || '';
const FX = { robo: 'ロボ', don: '低く', tan: '短く' }, shaped = snd => !!snd.card && (snd.fx === 'don' || snd.fx === 'tan'), fxName = r => r.snd.card ? [FX[r.snd.fx], r.snd.cut && 'きざむ'].filter(Boolean).join('・') : '';
// きざむ：マス目の数字が「かけら」の番号。型の数字は、かけらの数に合わせて折り返す
const CUTS = [['スキップ', '1..1..2.1..1..34'], ['つっかえ', '1.11.2.21.1.3.34'], ['うらノリ', '..1...2...3...4.'], ['まっすぐ', '1...2...3...4...'], ['行ったり来たり', '1.2.3.4.4.3.2.1.'], ['せかせか', '1212343412125678'], ['さいごにダダダ', '1.......1...1234'], ['じゅんばんに', '1.2.3.4.5.6.7.8.']];
const isCut = r => !!(r.snd.card && r.snd.cut), countOf = r => { const c = SND.cards.get(r.snd.card); return c ? SND.pieces(c).length : 1; }, wrap = (c, m) => c === '.' ? '.' : String((parseInt(c, 10) - 1) % m + 1), cutCells = (snd, i = 0) => { const m = countOf({ snd }); return [...CUTS[i][1]].map(c => wrap(c, m)); };
// 行のマス目を、音の種類に合わせる（ふつうの行 ↔ きざんだ行）。前のマス目は覚えておいて戻す
function fitCells(r, snd) { if (!r.cells || !!snd.cut === isCut(r)) return; if (snd.cut) { r.was = r.cells; r.cells = cutCells(snd); } else { r.cells = r.was || [...'X...............']; delete r.was; } }
// 行の音を用意する。ロボは、その曲の和音に合わせて作る
const loadSnd = (snd, id, ch = S.ch) => snd.card && snd.fx === 'robo' ? SND.robo(snd.card, id === 'lead' || id === 'bass' ? id : ch) : shaped(snd) && SND.cards.has(snd.card) ? Promise.resolve(SND.shape(SND.cards.get(snd.card), snd.fx)) : SND.cards.has(snd.card) && (id === 'lead' || id === 'bass') ? Promise.resolve(SND.ring(SND.cards.get(snd.card), id === 'bass')) : SND.load(snd);
const remember = () => { past.push(JSON.stringify(S)); if (past.length > 100) past.shift(); };
const own = id => ({ lead: { song: id, c: 'lead' }, bass: { song: id, c: 'bass' }, kick: { song: id, c: 'K' }, snare: { song: id, c: 'S' }, hat: { song: id, c: 'H' } });

// マス目には、1小節目で実際に鳴る高さを書く。曲の音でずれるものは、もとの高さを o に残して、鳴り方は変えない
const settle = (notes, ch, mode) => mode !== 'near' ? notes : notes.map(n => { const m = fit(n.m, ch, ch, 'near', strong(n)); return m === n.m ? n : { ...n, m, o: n.m }; });
// 自分でさわった音は、書いてあるとおりに鳴らす（コードには、鍵盤と同じ動き方でついていく）
const touch = n => { n.k = true; delete n.o; };
function songRows(id) {
  const g = kit(id), o = own(id);
  return ROWS.map(k => ({ id: k, on: true, x: 1, y: 0, vol: 1, snd: o[k], ...(k === 'lead' ? { notes: settle(read(g.lead), g.ch[0], g.fit) } : k === 'bass' ? { notes: read(g.bass) } : { cells: [...g[k]] }) }));
}
// 曲を替える：5行は新しい曲に。録った音に替えてある行は、音はそのままでリズムだけ新しくする。足した行は残す
// 曲のノリ：はね・うねり・広さ・ハモり・おかず。1から作る曲は、ここから始まる（花火は、エフェクトのドンやタンにだけ使う）
const SEED = { song: 'hanabi', bpm: 120, ch: ['Am', 'F', 'C', 'G'], sw: 0, duck: 0.5, thick: 0, fill: false };
const wideOf = g => clamp((g.room - 0.35) / 5.15 * 0.5 + g.send / 0.9 * 0.5, 0.02, 0.98);
function origin(id, mine) { const g = kit(id); return { bpm: g.bpm, ch: [...g.ch], sw: g.sw || 0, duck: g.duck || 0, wide: wideOf(g), thick: g.thick || 0, fill: !!g.fill, ...(mine ? { ...SEED, ch: [...SEED.ch] } : {}) }; }
const titleOf = s => s.name || (s.mine ? 'わたしの曲' : kit(s.song).name), songName = () => titleOf(pending ? pending.next || { song: pending.id } : S);
// 保存のための名札：key＝どの曲か、from＝残した曲の番号、name＝つけた名前、base＝いじる前（残したとき）の中身のしるし
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const bodyOf = s => { const { key, from, name, base, ...x } = s; return JSON.stringify(x); };
const markOf = s => { let h = 0x811c9dc5; for (const c of bodyOf(s)) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0; return h || 1; };
const born = s => { s.key = newKey(); s.base = s.mine ? 0 : markOf(s); return s; }, touched = s => markOf(s) !== s.base;      // touched：まだ残していない中身があるか
function applySong(id) {
  const old = S && !S.mine ? S.rows : [], rows = songRows(id);                 // 1から作った曲からは、何も持ちこまない（←で戻れる）
  rows.forEach(r => { const o = old.find(x => x.id === r.id); if (o && (o.snd.card || o.snd.perc)) { r.snd = o.snd; r.vol = o.vol; r.x = o.x; r.y = o.y; } });
  S = born({ song: id, ...origin(id), rows: [...rows, ...old.filter(r => !INFO[r.id])] });
}
async function chooseSong(id) {
  if (id === S.song && !pending && !S.mine && !S.from) { toast('いま「' + kit(id).name + '」です'); return; }
  $('songBtn').classList.add('wait'); pending = { id, ready: false }; $('songName').textContent = songName();
  const me = pending; await Promise.all([SND.loadSong(id), ...S.rows.filter(r => r.snd.fx).map(r => loadSnd(r.snd, r.id, kit(id).ch))]); if (pending !== me) return;
  me.ready = true; if (!playing) commitSong(); else toast('次の小節から「' + songName() + '」');
}
// 残した曲・つづきを開く。なくなった録音を使っている行は、曲の音に替える
const mend = s => { let n = 0; for (const r of s.rows) if (r.snd.card && !SND.cards.has(r.snd.card)) { n++; r.snd = own(s.song)[r.id] || { perc: 'rim' }; if (r.was) { r.cells = r.was; delete r.was; } } return n; };
const loadAll = s => Promise.all([SND.loadSong(s.song), ...s.rows.map(r => loadSnd(r.snd, r.id, s.ch))]);
const LOST = 'なくなった録音の行は、曲の音に替えました';
async function openSong(next) {
  const lost = mend(next), me = pending = { id: next.song, next, ready: false }; $('songBtn').classList.add('wait'); $('songName').textContent = songName();
  await loadAll(next); if (pending !== me) return; me.ready = true; if (!playing) commitSong(); else toast('次の小節から「' + songName() + '」'); if (lost) toast(LOST, 3000);
}
// なくなる行の音は、すぐ消す
const hushExtras = () => { for (const r of S.rows) if (!INFO[r.id]) strip(r).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01); };
function commitSong() {
  const { id, next } = pending; setTap(tapMode && !S.grow && !(next && next.grow)); if (next && next.grow) fxMode = false; pending = null; for (const k in lastCard) if (lastCard[k].robo) lastCard[k].off(playing ? nextT : ctx.currentTime, 0.04); remember(); closeChords(); if (S.mine || next) hushExtras(); if (next) S = next; else applySong(id); if (!row(selected)) selected = 'lead'; $('songBtn').classList.remove('wait'); setupSong(); drawAll();
  SND.forget(new Set(S.rows.map(r => r.snd.song).filter(Boolean))); SND.keepRobo(new Set(S.rows.map(r => r.snd.card)));
}
async function undo() {
  if (pending) { pending = null; $('songBtn').classList.remove('wait'); drawTop(); toast('曲の切り替えをやめました'); return; }
  const s = past.pop(); if (!s) { if (S.grow) { openTake(); return; } toast('もどせる手はありません'); return; }
  const next = JSON.parse(s), changed = next.song !== S.song || next.wide !== S.wide; if (next.grow !== S.grow) setTap(false); next.rows.forEach(r => { if (r.snd.card && !SND.cards.has(r.snd.card)) r.snd = own(next.song)[r.id] || { perc: 'rim' }; });
  await Promise.all(next.rows.map(r => loadSnd(r.snd, r.id, next.ch))); S = next; if (!row(selected)) selected = 'lead'; if (chAt >= 0) chFrom = phraseNow(); rechord();
  if (changed) setupSong(); else setTempo(S.bpm); drawAll(); toast('ひとつ もどしました', 900);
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
// 広さ：曲のもとの位置（wideOf）では曲の作りのまま。左へ行くほど目の前に、右へ行くほど広く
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
// 行ごとの道：こもり → 鳴らす/消す → キックに合わせて沈む → 全体へ。ひびき・やまびこへも分ける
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
  s.send.gain.setTargetAtTime((base == null ? 0.15 * sp.k : base) + (r.snd.fx === 'robo' ? 0.1 : 0) + r.y * 1.1, t, 0.03);
}
function duck(t) {
  const g = kit(S.song), rel = Math.min(0.3, 15 / S.bpm * 3.4);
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
// ロボの声：小節が変わったら、同じ所から次の和音の声へつなぐ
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
// きざんだ声のかけらを1つ鳴らす。ロボのときは、その小節の和音の声から同じ所を切り出す
function playPiece(c, kind, cell, to, t, vol, bar) {
  const ps = SND.pieces(c), p = ps[((parseInt(cell, 10) || 1) - 1) % ps.length], v = kind === 'robo' && (SND.roboChord(c.id, S.ch[bar % 4]) || S.ch.map(n => SND.roboChord(c.id, n)).find(Boolean));
  return fire(v ? v.buffer : c.buffer, to, t, Math.min(1, (v ? v.gain : c.hitGain) * p.gain) * vol, { at: p.at, dur: p.dur / fx.fast, rel: 0.02 });
}
function hitCard(c, d, to, t, v, gone) { const x = shaped(d) ? SND.shape(c, d.fx) : { buffer: c.buffer, gain: c.hitGain }; return fire(x.buffer, to, t, x.gain * v, gone ? { at: gone } : {}); }
function playHit(r, cell, t, vel = 1, at = where(), gone = 0) {
  const v = (VEL[cell] || 1) * vel, to = strip(r).in, d = r.snd;
  if (d.card) { const c = SND.cards.get(d.card); if (!c) return; const p = lastCard[r.id]; if (p) p.off(t, 0.03); lastCard[r.id] = d.cut ? playPiece(c, d.fx, cell, to, t, v, at.bar) : d.fx === 'robo' ? fireRobo(c, to, t, v, at, gone) : hitCard(c, d, to, t, v, gone); return; }
  if (d.perc) { const b = SND.percs.get(d.perc); if (b) fire(b, to, t, 0.4 * v); return; }
  const s = SND.songs.get(d.song), c = d.c === 'H' && cell === 'O' ? 'O' : d.c; if (s) fire(s.hits[c], to, t, GAINS[d.song][d.c === 'H' ? 'hat' : 'drums'] * v);
}
// 用意してある中でいちばん近い高さを使い、足りないぶんは速さで合わせる
function toneBuf(bank, m, v) {
  if (bank[m + v]) return [bank[m + v], 1]; let best = null, gap = 99;
  for (const k in bank) { const n = parseInt(k, 10), w = k.replace(/^\d+/, ''), d = Math.abs(n - m) + (w === v ? 0 : 0.5); if (d < gap) { gap = d; best = k; } }
  return best ? [bank[best], Math.pow(2, (m - parseInt(best, 10)) / 12)] : [null, 1];
}
function playTone(r, m, v, t, dur, vel = 1, chord = null, gone = 0) {      // gone：とちゅうから鳴らすとき、すぎた秒数
  const to = strip(r).in, d = r.snd, low = r.id === 'bass', all = [[m, 1]];
  if (!low && S.thick && chord && (dur == null || dur > 7 / S.bpm)) for (const x of under(m, chord)) all.push([x, S.thick]);      // ハモり
  if (d.card && all.length > 1) { const hs = all.map(([n, a]) => playTone(r, n, v, t, dur, vel * a, null, gone)).filter(Boolean); return { off: at => hs.forEach(h => h.off(at)) }; }
  const mid = (rate, l) => gone ? { at: l && gone * rate > l[1] ? l[0] : gone * rate } : {};
  if (d.card) {
    const c = SND.cards.get(d.card); if (!c) return null; const x = d.fx === 'robo' && SND.roboTone(c.id, low, m);
    if (x) return fire(x.sus.buffer, to, t, x.gain * (low ? 1.5 : 1) * vel, { rate: Math.pow(2, (m - x.m) / 12), loop: [x.sus.loopStart, x.sus.loopEnd], dur, rel: 0.2, ...mid(Math.pow(2, (m - x.m) / 12), [x.sus.loopStart, x.sus.loopEnd]) });
    const { sus: u, gain } = SND.ring(c, low), rate = Math.pow(2, (m - (low ? 36 : 72)) / 12);
    return fire(u.buffer, to, t, gain * (low ? 1.5 : 1) * vel, { rate, loop: [u.loopStart, u.loopEnd], dur, rel: 0.25, ...mid(rate, [u.loopStart, u.loopEnd]) });
  }
  const s = SND.songs.get(d.song); if (!s) return null; const g = kit(d.song), rel = (low ? g.bi : g.li)[1].r || 0.08, gain = GAINS[d.song][r.id] * vel;
  const hs = all.map(([n, a]) => { const [b, rate] = toneBuf(s[r.id], n, v); return b && fire(b, to, t, gain * a, { rate, dur, rel, ...mid(rate) }); }).filter(Boolean);
  return { off: at => hs.forEach(h => h.off(at, rel)) };
}

// ===================== くり返し =====================
let nextT = 0, step = 0, bar = 0, timer = 0;
const line = [], vis = [], skip = new Map();
// 鍵盤の音：コードごとのペンタトニック。ドレミソラのうち、ファ・レのコードでは ミ→ファ、ソ・ミのコードでは ド→シ だけが変わる
const family = c => c === 'F' || c === 'Dm' ? 'F' : c === 'G' || c === 'Em' ? 'G' : 'C';
function slide(m, from, to) {
  const a = family(from), b = family(to), p = m % 12; let x = a === 'F' && p === 5 ? m - 1 : a === 'G' && p === 11 ? m + 1 : m;
  if (b === 'F' && x % 12 === 4) x++; else if (b === 'G' && x % 12 === 0) x--; return x;
}
// マス目の音を、いまのコードでの高さに直す。鍵盤で入れた音（k）は、弾いたときと同じずらし方をする
const nearLead = r => r.id === 'lead' && kit(S.song).fit === 'near';
const tune = (r, n, ch) => n.k && nearLead(r) ? slide(n.m, S.ch[0], ch) : fit(n.o ?? n.m, S.ch[0], ch, r.id === 'bass' ? 'follow' : kit(S.song).fit, strong(n));
const chordNow = b => S.ch[(b == null ? bar : b) % 4];
const outLate = () => (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
const everyOf = (r, c, sd) => { if (S.mine && INFO[r.id]) return 1; const e = c.buffer.duration / (16 * sd); return e > 2.05 ? 4 : e > 1.05 ? 2 : 1; };      // 録った音を何小節ごとに鳴らすか
function tick() {
  try {
    while (nextT < ctx.currentTime + AHEAD) {
      if (step === 0 && pending && pending.ready && !fx.mode) { commitSong(); bar = 0; }
      const sd = 15 / S.bpm / fx.fast, g = kit(S.song), t0 = nextT, t = t0 + (step % 2 ? S.sw * sd : 0), ch = chordNow(), vel = () => g.raw ? 1 : 0.93 + Math.random() * 0.14;
      line.push({ t: t0, step, bar, sd }); if (line.length > 320) line.shift();
      if (step === 0) barHead(t0);
      for (const r of S.rows) {
        const sk = skip.get(r.id + step); if (sk != null) { skip.delete(r.id + step); if (Math.abs(t - sk) < sd * 1.5) continue; }
        if (isTone(r)) { for (const n of r.notes) if (n.pos === step && !n.open) playTone(r, tune(r, n, ch), n.v, t, n.len * sd * 0.92, vel(), ch); continue; }
        let c = r.cells[step];
        if (c === '.' && r.id === 'snare' && fillOn(bar)) { const f = fillOf()[step]; if (f && f !== '.') c = f; }      // 8小節目の自動おかず
        if (c === '.') continue;
        if (r.snd.card && !r.snd.cut) { const n = SND.cards.get(r.snd.card); if (n) { if (bar % everyOf(r, n, 15 / S.bpm)) continue; } }   // 1小節より長い声は、言い終わるまで待つ
        playHit(r, c, t + (r.id === 'kick' || g.raw ? 0 : Math.random() * 0.004), vel(), { bar, pos: step }); if (r.id === 'kick' && c === 'X' && r.on) duck(t);
      }
      fxStep(t0, sd); vis.push([t0, step, bar]); nextT += sd; if (++step === 16) { step = 0; bar = (bar + 1) % 8; }
    }
  } catch (e) { report(e); }
}
const fillOn = b => b === 7 && row('snare').on && row('snare').cells.some(c => c !== '.') && S.fill;
const fillOf = () => kit(S.song).fill || '........x.x.xxXX';
function play() { if (playing) return; resume(); keepAlive(true); playing = true; step = 0; bar = 0; line.length = 0; nextT = ctx.currentTime + 0.06; timer = setInterval(tick, 25); tick(); $('play').textContent = '■'; $('play').classList.add('on'); }
function stop() {
  setTap(false); keepAlive(false); letGo(); endAll(); clearInterval(timer); playing = false; vis.length = 0; skip.clear(); stopFx(); for (const v of voices) { try { v.s.stop(); } catch (e) {} }
  if (pending && pending.ready) commitSong(); $('play').textContent = '▶'; $('play').classList.remove('on'); markNow(-1); markBar(-1); drawFill(false);
}
// いま聞こえている場所
function heard(t) { for (let i = line.length - 1; i >= 0; i--) if (line[i].t <= t) return { pos: line[i].step + Math.min(1, (t - line[i].t) / line[i].sd), bar: line[i].bar }; return null; }
let nowCol = -1;
function markNow(s) { if (s === nowCol) return; nowCol = s; document.querySelectorAll('.cell.now').forEach(x => x.classList.remove('now')); if (s >= 0) document.querySelectorAll(`.cells .cell:nth-child(${s + 1})`).forEach(x => x.classList.add('now')); }
const later = []; const visual = (t, f) => later.push([t, f]);
(function frame() {
  if (ctx && fx.mode && playing) {                                                            // 曲を手で動かしている間：聞こえている場所を光らせる
    const t = ctx.currentTime - outLate(), h = fx.at && heard(fx.at - outLate()); while (vis.length && vis[0][0] <= t) vis.shift(); if (h) { markNow(Math.floor(h.pos) % 16); markBar(h.bar % 4); }
  } else if (ctx) { const t = ctx.currentTime - outLate(); while (vis.length && vis[0][0] <= t) { const [, s, b] = vis.shift(); markNow(s); markBar(b % 4); if (s === 0) drawFill(fillOn(b)); } }
  if (ctx) { const t = ctx.currentTime - outLate(); for (let i = later.length - 1; i >= 0; i--) if (later[i][0] <= t) later.splice(i, 1)[0][1](); }
  requestAnimationFrame(frame);
})();

// ===================== エフェクト =====================
// 全体 → もりあげ（低い音を消す）→ もぐる（こもる）→ ゆらす → そのまま ／ つかむ（テープ・ちぢめる・スクラッチ）／ やまびこ
// 動かし方は3種類：押すだけ・左右・上下。効果らしい動きを割り当てる
const TRICKS = [
  { id: 'dive', name: 'もぐる', way: 'down', hint: '下へ引く', say: '下へ引くほど深くもぐる。<br>離すと次の頭で浮かぶ' }, { id: 'tape', name: 'テープ', way: 'shuttle', hint: '左右に動かす', say: '右へ動かすと早回し。<br>左へ動かすと遅くなり、止まって、逆に回る' },
  { id: 'stutter', name: 'ちぢめる', way: 'step', hint: '左右で5段', say: '左右で、くり返す長さが変わる。離すと続きから' }, { id: 'scratch', name: 'スクラッチ', way: 'rub', hint: 'こする', say: '押すだけで、拍に合う。<br>左右に動かすと、<br>自分でこすれる' },
  { id: 'rise', name: 'もりあげ', way: 'push', hint: '押すだけ', say: '押している間、だんだん高まる。離すと次の頭で決まる' }, { id: 'drums', name: 'ドラムだけ', way: 'push', hint: '押すだけ', say: 'メロディとベースが消える。離すと全部戻る' },
  { id: 'echo', name: 'やまびこ', way: 'push', hint: '押すだけ', say: '曲が止まり、直前の音だけが遠ざかっていく' }, { id: 'wobble', name: 'ゆらす', way: 'up', hint: '上へ動かす', say: '拍に合わせてゆれる。<br>上へ動かすほど細かい' },
];
const DIV = [0.5, 1, 2, 4, 8], WOB = [4, 2, 4 / 3, 1, 0.5], WOBSAY = ['ウォン…ウォン…', 'ウォンウォン', 'ワウワウワウ', 'ワワワワワワ', 'ブブブブブブ'];      // ちぢめる：1拍をいくつに分けるか　ゆらす：1回のゆれの長さ（マス）
// テープ：指の位置（-1〜1）→ 速さ。右＝早回し（2倍まで）、左＝遅くなり、まん中で止まり、その先は逆回転
const tapeSpeed = v => v >= 0 ? 1 + v : v > -0.45 ? 1 + v / 0.45 : v > -0.6 ? 0 : (v + 0.6) / 0.4 * 1.3;
const DECK = ['tape', 'stutter'], ECHO = 0.75;                                  // 曲の進みごと動かすもの　やまびこの間隔（拍）
let tell = () => {};                                                            // 押している間の絵に、進み具合を伝える
const fx = { held: new Map(), rise: null, dive: null, drums: null, echo: null, wob: null, grab: null, mode: null, lag: 0, landAt: 0, fast: 1, tape: null, rub: false, side: 0 };      // fast：曲の速さ（早回し）
const dryLevel = () => fx.mode || fx.echo ? 0 : fx.rub ? 0.8 : 1;
function glide(p, v, tc, t = ctx.currentTime) { const now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.setTargetAtTime(v, t, tc); }
function setupFx() {
  fx.hp = filterNode('highpass', 10, 0.7); fx.sea = filterNode('lowpass', 20000, 0.7); fx.lp = filterNode('lowpass', 20000, 0.7); fx.cut = gainNode(1); fx.dry = gainNode(1); fx.over = gainNode(1); fx.verb = gainNode(0); fx.gate = gainNode(1); fx.hush = gainNode(1);
  mix.connect(fx.hush).connect(fx.hp).connect(fx.sea).connect(fx.lp).connect(fx.cut).connect(fx.dry).connect(fx.gate).connect(loopDuck); fx.over.connect(fx.gate); fx.sea.connect(fx.verb).connect(reverbIn);
  // やまびこ：いつも直前の音を覚えさせておき、押したらその音だけをくり返す
  fx.delay = ctx.createDelay(2); fx.send = gainNode(1); fx.back = gainNode(0); fx.wet = gainNode(0); const soft = filterNode('lowpass', 3600, 0.7), thin = filterNode('highpass', 140, 0.7);
  fx.cut.connect(fx.send).connect(fx.delay).connect(soft).connect(thin).connect(fx.wet).connect(fx.gate); thin.connect(fx.back).connect(fx.delay); fx.delay.delayTime.value = 60 / S.bpm * ECHO;
  const len = ctx.sampleRate * 2; fx.noise = ctx.createBuffer(1, len, ctx.sampleRate); const d = fx.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  if (ctx.audioWorklet) ctx.audioWorklet.addModule('fx-worklet.js?v=5').then(() => {
    fx.grab = new AudioWorkletNode(ctx, 'mug-grab', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] }); fx.cut.connect(fx.grab).connect(fx.gate);
    fx.grab.port.onmessage = e => { if (e.data.rub != null) { tell('scratch', e.data.rub); return; } if (!fx.mode) return; if (e.data.caught) { caughtUp(); return; } if (e.data.lag != null) { fx.lag = e.data.lag; fx.at = e.data.now - fx.lag; } if (e.data.steady != null) land(e.data.steady, e.data.samples); };
  }).catch(e => console.warn('grab', e));
}
function crash(t, vol) { const n = ctx.createBufferSource(), f = filterNode('highpass', 4500, 0.7), g = gainNode(0); n.buffer = fx.noise; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.6); n.connect(f).connect(g).connect(fx.over); n.start(t); n.stop(t + 1.7); n.onended = () => g.disconnect(); }
function shot(c, t, rate, vol) { const s = SND.songs.get(S.song); if (s) fire(s.hits[c], fx.over, t, vol, { rate }); }
const openGate = t => { fx.hush.gain.cancelScheduledValues(t); fx.hush.gain.setValueAtTime(1, t); };
const glow = (id, on) => { const el = document.querySelector(`.pad.fx[data-t=${id}]`); if (el) el.classList.toggle('waiting', on); };      // 離したあと、効き終わるまでほんのり光らせる
function endRise(t, boom) {
  const r = fx.rise; if (!r) return; fx.rise = null; openGate(t); fx.hp.frequency.cancelScheduledValues(t); fx.hp.frequency.setValueAtTime(10, t); r.gain.gain.cancelScheduledValues(t); r.gain.gain.setValueAtTime(0, t); try { r.src.stop(t + 0.02); } catch (e) {}
  if (boom) { shot('K', t, 0.6, 0.6); crash(t, 0.3); } visual(t, () => glow('rise', false));
}
function endDive(t, splash) {
  if (!fx.dive) return; fx.dive = null; fx.sea.frequency.cancelScheduledValues(t); fx.sea.frequency.setTargetAtTime(20000, t, splash ? 0.012 : 0.05); fx.sea.Q.setTargetAtTime(0.7, t, 0.02); fx.verb.gain.setTargetAtTime(0, t, 0.08);
  if (splash) crash(t, 0.24); visual(t, () => glow('dive', false));
}
// 「ドラムだけ」とスクラッチの間は、メロディとベース（と、足した声）を消す
function soloNow(t, tc) { const only = fx.drums || fx.rub; for (const r of S.rows) { const p = strip(r).solo.gain; p.cancelScheduledValues(t); p.setTargetAtTime(only && (isTone(r) || (!INFO[r.id] && r.snd.card)) ? 0 : 1, t, tc); } }
function endDrums(t) { if (!fx.drums) return; fx.drums = null; soloNow(t, 0.004); visual(t, () => glow('drums', false)); }
function endEcho(t) { if (!fx.echo) return; fx.echo = null; fx.dry.gain.cancelScheduledValues(t); fx.dry.gain.setTargetAtTime(dryLevel(), t, 0.003); fx.wet.gain.setTargetAtTime(0, t, 0.3); fx.back.gain.setTargetAtTime(0, t + 1, 0.02); fx.send.gain.setTargetAtTime(1, t + 1, 0.01); visual(t, () => glow('echo', false)); }
function barHead(t) { if (fx.rise && fx.rise.release) endRise(t, true); if (fx.dive && fx.dive.release) endDive(t, true); }
function fxStep(t, sd) {
  const r = fx.rise;
  if (step % 4 === 0) { if (fx.drums && fx.drums.release) endDrums(t); if (fx.echo && fx.echo.release) endEcho(t); }      // 次の拍でそろえて戻す
  if (r) {
    const k = Math.min(32, r.n), f = x => clamp(40 * Math.pow(35, Math.min(32, x) / 32), 20, 4000);
    fx.hp.frequency.setValueAtTime(f(k), t); fx.hp.frequency.exponentialRampToValueAtTime(f(k + 1) + 0.01, t + sd); r.band.frequency.setTargetAtTime(500 * Math.pow(16, k / 32), t, sd); r.gain.gain.setTargetAtTime(0.03 + 0.13 * k / 32, t, sd);
    const every = r.release && step >= 14 ? (step === 14 ? 1 : 0.5) : k < 12 ? 4 : k < 24 ? 2 : 1, vol = 0.16 + 0.18 * k / 32, rate = 1 + 0.5 * k / 32; if (step % Math.max(1, every) === 0) shot('S', t, rate, vol); if (every < 1) shot('S', t + sd / 2, rate, vol * 0.8); r.n++; visual(t, () => tell('rise', k / 32));
    if (r.release && step === 15) { fx.hush.gain.setValueAtTime(1, t); fx.hush.gain.linearRampToValueAtTime(0, t + 0.006); }      // 決まる直前：曲だけを1マス消し、連打は残す
  }
  if (fx.wob) { const per = WOB[fx.wob.i], at = x => { const h = ((x / per) % 1 + 1) % 1; return 220 * Math.pow(20, h < 0.5 ? h * 2 : 2 - h * 2); }, q = fx.lp.frequency; q.setValueAtTime(at(step), t); for (let k = 1; k <= 8; k++) q.exponentialRampToValueAtTime(at(step + k / 8), t + sd * k / 8); }
  if (fx.drums) visual(t, () => tell('drums', step)); if (fx.echo && step % 3 === 0) { const n = fx.echo.n++; visual(t, () => tell('echo', n)); }
}
function fxDown(id) {
  if (rec) return; if (!playing) play(); const t = ctx.currentTime, beat = 60 / S.bpm; glow(id, false);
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
  if (id === 'scratch' && canGrab()) { endTape(); if (fx.mode) landed(); fx.rub = true; fx.side = 0; soloNow(t, 0.004); glide(fx.dry.gain, dryLevel(), 0.003); grabMsg(id); }      // 曲は裏で進めたまま、ビートの上でこする
}
const canGrab = () => { if (!fx.grab) toast('このエフェクトは、このiPhoneでは使えませんでした'); return !!fx.grab; };
function grabMsg(id, o) { const t = ctx.currentTime, h = heard(t); fx.grab.port.postMessage({ m: id, beat: 60 / S.bpm, phase: h ? h.pos % 8 / 4 : 0, room: line.length ? Math.max(0, t - line[0].t) : 0, ...o }); }
function grab(id, o) { if (!canGrab()) return false; grabMsg(id, o); fx.mode = id; fx.lag = 0; fx.at = 0; glide(fx.dry.gain, 0, 0.003); return true; }
// 早回し：曲の進みと、鳴っている音の高さを、いっしょに速くする
function setFast(f) {
  if (Math.abs(f - fx.fast) < 0.004 && f !== 1 || f === fx.fast) return; const t = ctx.currentTime; for (const k in lastCard) if (lastCard[k].hold) lastCard[k].hold();
  fx.fast = f; for (const v of voices) { const p = v.s.playbackRate; p.cancelScheduledValues(t); p.setTargetAtTime(v.rate * f, t, 0.02); }
}
// テープを動かす：1倍より速ければ曲そのものを速く、遅ければ覚えた音のほうで動かす
function moveTape(speed) {
  const T = fx.tape; if (!T) return; T.speed = speed;
  if (T.grab) fx.grab.port.postMessage({ m: 'set', mode: 'tape', speed }); else if (speed < 1) { setFast(1); if (T.no) return; T.grab = grab('tape', { speed }); T.no = !T.grab; } else if (!fx.mode) setFast(speed);
}
// 遅らせたあとの早回しで、いまに追いついた：ここからは曲そのものを速くする
function caughtUp() { const T = fx.tape, t = ctx.currentTime; if (!T || !T.grab || fx.mode !== 'tape') return; T.grab = false; landed(); fx.grab.port.postMessage({ m: 'off', at: t + 0.01, cut: 0 }); glideOpen(t + 0.01); setFast(Math.max(1, T.speed)); }
const glideOpen = at => { const d = fx.dry.gain, now = ctx.currentTime; d.cancelScheduledValues(now); d.setValueAtTime(0, now); d.setValueAtTime(0, at); d.linearRampToValueAtTime(dryLevel(), at + 0.004); };
function endTape() { fx.tape = null; setFast(1); }
// v：上下に動かした量は0〜1、ちぢめるは0〜4、テープは-1〜1、スクラッチは左右の動き（画面の点）
function fxMove(id, v) {
  const t = ctx.currentTime, send = o => { if (fx.grab) fx.grab.port.postMessage({ m: 'set', mode: id, ...o }); };
  if (id === 'dive' && fx.dive) { fx.sea.frequency.setTargetAtTime(2200 * Math.pow(2, -v * 3.6), t, 0.04); fx.verb.gain.setTargetAtTime(0.15 + v * 0.6, t, 0.05); }
  if (id === 'tape') moveTape(tapeSpeed(v));
  if (id === 'stutter') send({ div: DIV[v] });
  if (id === 'scratch' && fx.rub) { if (!fx.side && Math.abs(v) > 6) fx.side = Math.sign(v); if (fx.side) send({ sec: v * fx.side * 0.006 }); }      // 最初に動かした向きが、音の進む向き
  if (id === 'wobble' && fx.wob) fx.wob.i = Math.round(v * 4);
}
function fxUp(id) {
  const t = ctx.currentTime, late = (o, end) => { if (!o) return; if (playing) { o.release = true; glow(id, true); } else end(t); };
  if (id === 'dive') late(fx.dive, x => endDive(x, false)); if (id === 'rise') late(fx.rise, x => endRise(x, false)); if (id === 'drums') late(fx.drums, endDrums); if (id === 'echo') late(fx.echo, endEcho);
  if (id === 'wobble') { fx.wob = null; glide(fx.lp.frequency, 20000, 0.02); fx.lp.Q.setTargetAtTime(0.7, t, 0.02); }
  if (id === 'stutter' && fx.mode === id) fx.grab.port.postMessage({ m: 'back', mode: id });
  if (id === 'tape' && fx.tape) { if (fx.tape.grab && fx.mode === id) fx.grab.port.postMessage({ m: 'back', mode: id }); endTape(); }
  if (id === 'scratch' && fx.rub) { fx.rub = false; fx.grab.port.postMessage({ m: 'back', mode: id }); soloNow(t, 0.004); if (t < fx.landAt) glideOpen(fx.landAt); else glide(fx.dry.gain, dryLevel(), 0.003); }      // 慣性なし：すぐ元の曲へ
}
const letGo = () => { for (const up of [...fx.held.values()]) up(); };
const landed = () => { fx.mode = null; fx.lag = 0; };
// 曲の進みごと動かしたあと：いま聞こえている場所（L秒前）から、曲を続ける
function land(L, samples) {
  const now = ctx.currentTime, open = glideOpen; landed(); if (!playing) return; if (L < 0.03) { if (now < fx.landAt) { open(fx.landAt); return; } fx.grab.port.postMessage({ m: 'off', at: now + 0.01, cut: 0 }); open(now + 0.01); return; }
  const want = now + 0.1 - L, i = line.findIndex(e => e.t > want), E = i < 0 ? { t: nextT, step, bar, sd: 15 / S.bpm } : line[i], at = E.t + L, end = Math.max(now, E.t);
  for (const v of voices) { if (v.t == null) continue; try { if (v.t >= E.t - 0.001) v.s.stop(v.t); else { v.g.gain.cancelScheduledValues(end); v.g.gain.setTargetAtTime(0, end, 0.004); v.s.stop(end + 0.03); } } catch (e) {} }      // 先に進んでいた分の音は止める
  if (i >= 0) line.splice(i); for (const e of line) e.t += L; vis.length = 0; lastCard = {}; step = E.step; bar = E.bar; nextT = at; fx.landAt = at;
  for (const s of strips.values()) { s.duck.gain.cancelScheduledValues(now); s.duck.gain.setTargetAtTime(1, now, 0.01); }
  carry(E, at); open(at); fx.grab.port.postMessage({ m: 'off', at, cut: samples }); tick();
}
// つなぐ所をまたいで鳴っているはずの、長い音の続きを鳴らす
function carry(E, t) {
  const sd = 15 / S.bpm, ch = chordNow(E.bar);
  for (const r of S.rows) {
    if (isTone(r)) { for (const n of r.notes) { const gone = (E.step - n.pos) * sd, left = n.len * sd * 0.92 - gone; if (gone > 0.001 && left > 0.06) playTone(r, tune(r, n, ch), n.v, t, left, 1, ch, gone); } continue; }
    const c = r.snd.card && !r.snd.cut && SND.cards.get(r.snd.card); if (!c) continue; const every = everyOf(r, c, sd);
    for (let k = 1; k * sd < c.buffer.duration - 0.05 && k < 64; k++) { const q = (E.bar * 16 + E.step - k + 128) % 128, v = r.cells[q % 16]; if (v !== '.' && !((q >> 4) % every)) { playHit(r, v, t, 1, { bar: E.bar, pos: E.step }, k * sd); break; } }
  }
}
function stopFx() {
  const t = ctx.currentTime; endRise(t, false); endDive(t, false); openGate(t); endDrums(t); endEcho(t); if ((fx.mode || fx.rub) && fx.grab) fx.grab.port.postMessage({ m: 'stop' }); landed(); fx.rub = false; soloNow(t, 0.004); endTape(); fx.landAt = 0; glide(fx.dry.gain, 1, 0.01);
  for (const id of ['rise', 'dive', 'drums', 'echo']) glow(id, false);
}

// ===================== 音をとる =====================
let rec = null;
const recLamp = (on, live) => document.querySelectorAll('.recb').forEach(x => { x.classList.toggle('on', on); x.classList.toggle('live', !!live); });
// done：録れたあとにすること（ふつうは使い道をえらぶ画面。1から作るときは、そのまま曲になる）
async function startRec(done = useSheet) {
  if (rec) return; endAll(); letGo(); const me = rec = { wait: true }; recLamp(true); takeSay(); await resume();
  loopDuck.gain.setTargetAtTime(0, ctx.currentTime, 0.015);                                   // 録っている間は、曲を消す
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) {}
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); } catch (e) { toast('マイクが使えません（設定 → Safari → マイク）', 3000); endRec(); return; }
  if (rec !== me || !me.wait) { st.getTracks().forEach(t => t.stop()); endRec(); toast('もう一度、押している間だけ録音します', 2200); return; }
  const src = ctx.createMediaStreamSource(st), pr = ctx.createScriptProcessor(2048, 1, 1), z = gainNode(0), chunks = [], max = REC_SEC * ctx.sampleRate; let n = 0;
  pr.onaudioprocess = e => { if (n < max) { chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); n += 2048; } if (n >= max) stopRec(); };
  src.connect(pr); pr.connect(z).connect(ctx.destination); rec = { st, src, pr, z, chunks, done }; recLamp(true, true); takeSay();
}
function endRec() { rec = null; recLamp(false); takeSay(); try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} resume(); loopDuck.gain.setTargetAtTime(0.8, ctx.currentTime + 0.08, 0.03); }
function stopRec() {
  if (!rec) return; if (rec.wait) { rec.wait = false; return; }
  const r = rec; r.pr.onaudioprocess = null; r.src.disconnect(); r.pr.disconnect(); r.z.disconnect(); r.st.getTracks().forEach(t => t.stop()); endRec();
  const all = new Float32Array(r.chunks.length * 2048); r.chunks.forEach((c, i) => all.set(c, i * 2048)); const d = SND.trimAndNormalize(all, ctx.sampleRate);
  if (!d) { toast('音が小さいか短すぎました。もう一度どうぞ', 2200); return; }
  const c = SND.addCard(d, ctx.sampleRate); SND.save(c); drawTop(); guardUntil = performance.now() + 400; r.done(c);
}

// ===================== たたく・弾く =====================
const holds = new Set();
function record(r, make) {
  if (!tapMode || !playing) return null; const h = heard(ctx.currentTime - outLate()); if (!h) return null; const pos = Math.round(h.pos) % 16; remember(); skip.set(r.id + pos, ctx.currentTime); const e = make(pos); drawRow(r); flash(r.id, pos); return e;
}
const plainHat = r => S.mine && r.id === 'hat' && !!r.snd.card;                  // 録った音のリズム：短い・長いはなく、強い・弱いだけ
// 記録中：赤い丸が点滅し、下の8つが緑の枠で囲まれる
function setTap(on) { tapMode = on; for (const b of [$('tap'), $('growTap')]) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } $('pads').classList.toggle('live', on); if (S.grow) growTapped(on); }
function flash(id, pos) { const c = document.querySelectorAll(`.r[data-id=${id}] .cell`)[pos]; if (!c) return; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
function tapHit(r, cell) { if (rec) return; select(r.id, true); playHit(r, cell, ctx.currentTime); record(r, pos => { r.cells[pos] = cell === 'H' && pos % 2 && !plainHat(r) ? 'h' : cell; }); }
function tapKey(r, m) {
  if (rec) return null; const ch = keyCh, v = (r.notes[0] || read(kit(S.song)[r.id])[0]).v, s = playTone(r, m, v, ctx.currentTime, null, 1, ch); if (!s) return null;      // 見えているとおりの音を鳴らす
  const near = nearLead(r), home = near ? slide(m, ch, S.ch[0]) : fit(m, ch, S.ch[0], 'follow', true);                                                          // マス目には、1小節目の高さに直して入れる
  const note = record(r, pos => { r.notes = r.notes.filter(n => n.pos !== pos); const n = { pos, m: home, len: 1, v, open: true, ...(near ? { k: true } : {}) }; r.notes.push(n); return n; }), k = { s, note, r, t: ctx.currentTime }; holds.add(k); return k;
}
function endKey(k) { if (!k || !holds.delete(k)) return; const t = ctx.currentTime; k.s.off(Math.max(t, k.t + 0.06)); if (k.note) { k.note.len = clamp(Math.round((t - k.t) / (15 / S.bpm)), 1, 16); delete k.note.open; drawRow(k.r); } }
const endAll = () => { for (const k of [...holds]) endKey(k); };

// ===================== 画面：上と行 =====================
let toastId = 0;
function toast(m, ms = 1800) { $('toast').textContent = m; $('toast').classList.add('show'); clearTimeout(toastId); toastId = setTimeout(() => $('toast').classList.remove('show'), ms); }
const FULL = { sw: 0.35, duck: 0.9, wide: 1 };
function drawBase() {
  const o = origin(S.song, S.mine), at = (id, p, q) => { const el = $(id); el.value = Math.round(+el.min + p * (el.max - el.min)); el.parentNode.style.setProperty('--at', q); el.parentNode.classList.toggle('moved', Math.abs(p - q) > 0.012); };
  const bpm = v => (v - 60) / 140; at('tempo', bpm(S.bpm), bpm(o.bpm)); $('popVal').textContent = S.bpm;
  for (const k in FULL) { at(k, S[k] / FULL[k], o[k] / FULL[k]); $(k + 'Val').textContent = Math.round(S[k] / FULL[k] * 10); }
  $('thick').classList.toggle('on', !!S.thick); $('fill').classList.toggle('on', S.fill);
}
let lastErr = ''; function report(e) { const m = (e && (e.message || e.reason && e.reason.message)) || String(e); console.error(e); if (m !== lastErr) { lastErr = m; toast('エラー：' + m, 5000); } }
window.addEventListener('error', e => report(e.error || e.message)); window.addEventListener('unhandledrejection', e => report(e.reason));
const SPK = on => `<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="${on ? 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12' : 'M16 9l6 6M22 9l-6 6'}" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
function drawTop() { drawBase(); $('songName').textContent = songName(); $('tempoVal').textContent = $('popVal').textContent = S.bpm; $('tempo').value = S.bpm; $('pocketCount').textContent = SND.cards.size; }
function drawAll() { drawGrow(); drawTop(); drawChords(); drawRows(); drawBar(); drawPads(); drawXY(); S.rows.forEach(applyRow); }
function drawRows() {
  const box = $('rows'); box.innerHTML = '';
  for (const r of S.grow ? S.rows.slice(0, S.grow) : S.rows) {
    const el = document.createElement('div'); el.className = 'r'; el.dataset.id = r.id; el.style.setProperty('--c', colorOf(r));
    el.innerHTML = `<div class="nm"><button class="spk" aria-label="鳴らす・消す"></button><button class="lb"></button></div><div class="cells">${'<div class="cell"></div>'.repeat(16)}</div>`;
    el.querySelector('.spk').addEventListener('click', () => { const q = row(r.id); remember(); q.on = !q.on; applyRow(q); drawRow(q); }); el.querySelector('.lb').addEventListener('click', () => select(r.id));
    bindCells(el.querySelector('.cells'), r.id); box.appendChild(el); drawRow(r);
  }
  nowCol = -1;
}
function drawRow(r) {
  if (S.grow) growMark();
  const el = document.querySelector(`.r[data-id=${r.id}]`); if (!el) return; el.classList.toggle('sel', r.id === selected); el.classList.toggle('off', !r.on); el.querySelector('.spk').innerHTML = SPK(r.on);
  const src = INFO[r.id] ? r.snd.card ? cardName(r) + (r.snd.fx ? '・' + fxName(r) : '') : r.snd.perc ? PERC[r.snd.perc] : r.snd.song !== S.song ? kit(r.snd.song).name : '' : fxName(r); el.querySelector('.lb').innerHTML = nameOf(r) + (src ? `<small>${src}</small>` : '');
  const cs = el.querySelectorAll('.cell');
  if (isCut(r)) { const m = countOf(r), H = 46; cs.forEach((c, i) => { const v = r.cells[i]; if (v === '.') { c.innerHTML = ''; return; } const k = +wrap(v, m); c.innerHTML = `<u class="n" style="top:${(m - k) / Math.max(1, m - 1) * (100 - H)}%;height:${H}%;bottom:auto">${k}</u>`; }); return; }
  if (!isTone(r)) { cs.forEach((c, i) => { const v = r.cells[i]; c.innerHTML = v === '.' ? '' : `<u class="${v === 'x' || v === 'h' ? 'w' : v === 'O' ? 'o' : ''}"></u>`; }); return; }
  const ds = r.notes.map(n => deg(n.m)), hi = Math.max(...ds, 0) + 1, lo = Math.min(...ds, 99) - 1, H = 44;
  cs.forEach((c, i) => { const n = r.notes.find(x => x.pos === i) || r.notes.find(x => i > x.pos && i < x.pos + x.len); if (!n) { c.innerHTML = ''; return; } const y = (hi - deg(n.m)) / Math.max(1, hi - lo) * (100 - H); c.innerHTML = `<u class="${n.pos === i ? '' : 't'}" style="top:${y}%;height:${H}%;bottom:auto">${n.pos === i ? KANA[deg(n.m) % 7] : ''}</u>`; });
}
function drawFill(on) { const r = row('snare'), el = document.querySelector('.r[data-id=snare]'); if (!el) return; const f = fillOf(); el.querySelectorAll('.cell').forEach((c, i) => { const g = c.querySelector('.f'); if (g) g.remove(); if (on && r.cells[i] === '.' && f[i] && f[i] !== '.') c.insertAdjacentHTML('beforeend', '<u class="f"></u>'); }); }
function select(id, quiet) { if (selected === id || S.grow) return; const was = row(selected), kind = r => r && (isTone(r) || isCut(r)) ? r.id : 'hit', same = kind(was) === kind(row(id)); selected = id; S.rows.forEach(r => { const el = document.querySelector(`.r[data-id=${r.id}]`); if (el) el.classList.toggle('sel', r.id === id); }); drawBar(); drawXY(); if (!same && !fxMode) drawPads(); }
function drawBar() { const r = row(selected); $('selName').textContent = nameOf(r); $('selName').parentNode.style.setProperty('--c', colorOf(r)); $('chBeat').textContent = isTone(r) ? 'フレーズをかえる' : 'リズムをかえる'; $('addRow').disabled = S.rows.length >= 5 + MAX_EXTRA; }

// マス目：リズムはタップで音が変わり、なぞると続けて塗れる。メロディとベースは、上下で高さ・左右で長さ
function bindCells(el, id) {
  let p = null; const at = e => { const b = el.getBoundingClientRect(); return clamp(Math.floor((e.clientX - b.left) / b.width * 16), 0, 15); };
  el.addEventListener('pointerdown', e => {
    if (p || rec) return; e.preventDefault(); resume(); select(id); const r = row(id), i = at(e); try { el.setPointerCapture(e.pointerId); } catch (_) {} remember();
    if (isCut(r)) {                                                              // きざんだ行：タップで足す・消す、上下で番号
      const m = countOf(r), was = r.cells[i]; let k = was === '.' ? 0 : +wrap(was, m); if (!k) { let j = 1; while (j < 16 && r.cells[(i - j + 16) % 16] === '.') j++; const b = r.cells[(i - j + 16) % 16]; k = b === '.' ? 1 : +wrap(b, m) % m + 1; r.cells[i] = String(k); }
      p = { id: e.pointerId, i, k, m, y: e.clientY, fresh: was === '.', cut: true }; if (!playing) playHit(r, String(k), ctx.currentTime); drawRow(r); return;
    }
    if (!isTone(r)) { const n = plainHat(r) ? ['.', 'H', 'h'] : id === 'hat' ? NEXT.hat : NEXT.other, v = n[(n.indexOf(r.cells[i]) + 1) % n.length]; p = { id: e.pointerId, v, i }; r.cells[i] = v; if (!playing && v !== '.') playHit(r, v, ctx.currentTime); drawRow(r); return; }
    let n = r.notes.find(x => x.pos === i); const fresh = !n;
    if (!n) { const over = r.notes.find(x => i > x.pos && i < x.pos + x.len); if (over) { over.len = i - over.pos; touch(over); } const near = [...r.notes].sort((a, b) => ((i - a.pos + 16) % 16) - ((i - b.pos + 16) % 16))[0] || read(kit(S.song)[id])[0]; n = { pos: i, m: near.m, len: 1, v: near.v, k: true }; r.notes.push(n); }
    p = { id: e.pointerId, n, fresh, x: e.clientX, y: e.clientY, d: deg(n.m), way: null }; hear(r, n); drawRow(r);
  });
  el.addEventListener('pointermove', e => {
    if (!p || e.pointerId !== p.id) return; const r = row(id);
    if (p.cut) { const dy = p.y - e.clientY; if (Math.abs(dy) > 9) p.moved = true; if (!p.moved) return; const k = String(clamp(p.k + Math.round(dy / 12), 1, p.m)); if (k !== r.cells[p.i]) { r.cells[p.i] = k; if (!playing) playHit(r, k, ctx.currentTime); drawRow(r); } return; }
    if (!p.n) { const i = at(e); if (i !== p.i) { p.i = i; r.cells[i] = p.v; drawRow(r); } return; }
    const dx = e.clientX - p.x, dy = p.y - e.clientY; if (!p.way) { if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) p.way = 'y'; else if (Math.abs(dx) > 14) p.way = 'x'; else return; }
    if (p.way === 'y') { const m = undeg(p.d + Math.round(dy / 12)), low = id === 'bass' ? 24 : 48; if (m !== p.n.m && m >= low && m <= low + 43) { p.n.m = m; touch(p.n); hear(r, p.n); drawRow(r); } }
    else { const next = Math.min(16, ...r.notes.filter(x => x.pos > p.n.pos).map(x => x.pos)), len = clamp(at(e) - p.n.pos + 1, 1, next - p.n.pos); if (len !== p.n.len) { p.n.len = len; touch(p.n); drawRow(r); } }
  });
  const up = e => { if (!p || e.pointerId !== p.id) return; const q = p; p = null; if (q.cut) { if (!q.fresh && !q.moved) { const r = row(id); r.cells[q.i] = '.'; drawRow(r); } return; } if (q.n && !q.fresh && !q.way) { const r = row(id); r.notes = r.notes.filter(x => x !== q.n); drawRow(r); } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
const hear = (r, n) => { if (!playing) playTone(r, n.m, n.v, ctx.currentTime, 0.22, 1, S.ch[0]); };

// ===================== 画面：下の8つ =====================
// 鍵盤：いまのコードのペンタトニックにして、コードの中心の3つの音を光らせる。棒の長さが高さ。名前は押している間だけ
let keyCh = 'Am';
function paintKeys() { keyCh = S.ch[Math.max(0, barNow)]; document.querySelectorAll('.pad.tone').forEach(el => { el.pitch = slide(el.home, 'C', keyCh); el.classList.toggle('in', TRI[keyCh].includes(el.pitch % 12)); if (!el.classList.contains('on')) el.querySelector('b').textContent = KANA[deg(el.pitch) % 7]; }); }
function drawPads() {
  const box = $('pads'); if (!fxMode || !box.classList.contains('fxs')) { letGo(); endAll(); box.innerHTML = ''; } else return;
  box.classList.toggle('fxs', fxMode); box.parentNode.classList.toggle('fxs', fxMode); $('fxBtn').classList.toggle('on', fxMode); if (fxMode) { fxPads(box); return; }
  const r = row(selected), pad = (cls, html, c, down) => {
    const el = document.createElement('div'); el.className = 'pad ' + cls; el.innerHTML = html; if (c) el.style.setProperty('--c', c); box.appendChild(el); if (!down) return el; let k = null, id = null;
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (id != null) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} resume(); el.classList.add('on'); k = down(); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(v => el.addEventListener(v, e => { if (e.pointerId !== id) return; id = null; el.classList.remove('on'); if (k) endKey(k); k = null; })); return el;
  };
  if (S.grow && !isTone(r)) { const [a, b] = r.id === 'hat' ? 'Hh' : 'Xx'; pad('has', '強く', colorOf(r), () => { tapHit(row(r.id), a); return null; }); pad('has soft', '弱く', colorOf(r), () => { tapHit(row(r.id), b); return null; }); return; }
  if (isTone(r)) {                                                        // 鍵盤：曲の高さに近い ドレミソラ
    const lo = Math.min(...(r.notes.length ? r.notes : read(kit(S.song)[r.id])).map(n => n.m)), five = [0, 2, 4, 7, 9], all = []; for (let m = lo - 4; all.length < 8; m++) if (five.includes(((m % 12) + 12) % 12) && (all.length || m >= lo - 2)) all.push(m);
    for (const i of [4, 5, 6, 7, 0, 1, 2, 3]) { const id = r.id, el = pad('key tone', `<i style="height:${9 + i * 6}px"></i><b></b>`, colorOf(r), () => tapKey(row(id), el.pitch)); el.home = all[i]; } paintKeys(); return;
  }
  if (isCut(r)) { const m = countOf(r), id = r.id; for (let i = 1; i <= 8; i++) i <= m ? pad('key', String(i), colorOf(r), () => { tapHit(row(id), String(i)); return null; }) : pad('none', ''); return; }      // きざんだ声：かけら1〜8
  const ex = S.rows.filter(x => !INFO[x.id]);
  for (let i = 0; i < 3; i++) { const x = ex[i]; if (x && isCut(x)) pad('has', nameOf(x) + '<small>きざむ</small>', colorOf(x), () => { playHit(row(x.id), '1', ctx.currentTime); select(x.id); return null; }); else if (x) pad('has', nameOf(x), colorOf(x), () => { tapHit(row(x.id), 'X'); return null; }); else pad('none', i === ex.length ? '＋足すと<br>ここに入る' : ''); }
  pad('none', ''); const h = (n, id, c) => pad('has', n, INFO[id][1], () => { tapHit(row(id), c); return null; }); const plain = plainHat(row('hat')), hat = rowName('hat'); h(rowName('kick'), 'kick', 'X'); h(rowName('snare'), 'snare', 'X'); h(hat + (plain ? '<small>強く</small>' : '<small>短い</small>'), 'hat', 'H'); h(hat + (plain ? '<small>弱く</small>' : '<small>長い</small>'), 'hat', plain ? 'h' : 'O');
}
const WAY = {
  push: '<circle cx="12" cy="12" r="5.5" fill="currentColor"/><circle cx="12" cy="12" r="9.5" opacity=".5"/>', lr: '<path d="M3 12h18M7 7.5L2.8 12 7 16.5M17 7.5l4.2 4.5-4.2 4.5"/>',
  down: '<path d="M12 3v17M6.5 14.5l5.5 6 5.5-6"/>', up: '<path d="M12 21V4M6.5 9.5l5.5-6 5.5 6"/>',
};
// 押している間の絵。パッドの上にかぶせ、いちばん最後に押したものを見せる
function fxView(view, t, q) {
  const b = view.parentNode.getBoundingClientRect(), pc = v => Math.round(v * 100) + '%'; let html = `<h5>${t.name}</h5><p>${t.say}</p>`, set = () => {};
  view.className = 'hv on ' + t.way; view.style.setProperty('--x', q.x0 - b.left + 'px');
  if (t.way === 'push') { const tall = { rise: i => 20 + i * 5, drums: () => 60, echo: i => 95 * Math.pow(0.84, i) }[t.id]; html += `<div class="bars">${Array.from({ length: 16 }, (_, i) => `<i style="height:${tall(i)}%"></i>`).join('')}</div>`; set = v => view.querySelectorAll('.bars i').forEach((x, i) => x.classList.toggle('on', t.id === 'rise' ? i < v * 16 : i === v)); }
  if (t.way === 'step') { html += '<div class="steps"><i>長い</i><i></i><i>ふつう</i><i></i><i>細かい</i></div>'; set = v => view.querySelectorAll('.steps i').forEach((x, i) => x.classList.toggle('on', i === v)); }
  if (t.way === 'down' || t.way === 'up') { const up = t.way === 'up', y = q.y0 - b.top; html += `<div class="rail" style="top:${up ? y - q.range : y}px;height:${q.range}px"></div><div class="knob"></div><b class="num"></b>`; set = v => { view.querySelector('.knob').style.top = y + (up ? -v : v) * q.range + 'px'; view.querySelector('.num').textContent = up ? WOBSAY[Math.round(v * 4)] : '深さ ' + pc(v); }; }
  if (t.way === 'shuttle') {
    const x = q.x0 - b.left, L = q.left, R = q.right, w = L + R, at = p => (p < 0 ? L + p * L : L + p * R) / w * 100; html += `<div class="track" style="left:${x - L}px;width:${w}px;background:linear-gradient(90deg,#ff9f43 ${at(-0.72)}%,#2c3866 ${at(-0.58)}%,#2c3866 ${at(-0.46)}%,#5b8cff ${at(-0.1)}%,#8fb0ff ${at(0.05)}%,#3dd68c)"></div>`;
    html += [[-0.97, '逆回転'], [-0.525, '止まる'], [0, 'ふつう'], [0.95, '早回し']].map(([p, n]) => `<i class="mk" style="left:${x + p * (p < 0 ? L : R)}px">${n}</i>`).join('') + '<div class="knob"></div><b class="num"></b>';
    set = v => { const k = tapeSpeed(v); view.querySelector('.knob').style.left = x + v * (v < 0 ? L : R) + 'px'; view.querySelector('.num').textContent = k > 1.02 ? '早回し ' + k.toFixed(1) + '倍' : k > 0.98 ? '' : k > 0 ? '速さ ' + pc(k) : k ? '逆回転' : '止まった'; };
  }
  if (t.way === 'rub') { html += '<svg class="dial" viewBox="-80 -80 160 160"><g class="disc"><circle r="76" fill="#0d0f18" stroke="#46598f" stroke-width="2"/><circle r="62" fill="none" stroke="#2c3866" stroke-width="2"/><circle r="50" fill="none" stroke="#2c3866" stroke-width="2"/><circle r="38" fill="none" stroke="#2c3866" stroke-width="2"/><circle r="24" fill="#ffd84d"/><circle r="4" fill="#0d0f18"/><path d="M0 -70V-30" stroke="#ffd84d" stroke-width="5" stroke-linecap="round"/></g></svg>'; set = v => view.querySelector('.disc').setAttribute('transform', `rotate(${(fx.side < 0 ? -360 : 360) * v})`); }      // こすった秒数だけ、指と同じ向きに回る
  view.innerHTML = html; tell = (id, v) => { if (id === t.id) set(v); }; set(q.v);
}
function fxPads(box) {
  const view = document.createElement('div'), open = []; view.className = 'hv';                 // open：いま押しているもの（押した順）
  for (const t of TRICKS) {
    const el = document.createElement('div'); el.className = 'pad fx'; el.dataset.t = t.id; el.innerHTML = `<svg viewBox="0 0 24 24">${WAY[t.way] || WAY.lr}</svg><b>${t.name}</b><small>${t.hint}</small>`; let id = null, q = null;
    const close = () => { const i = open.findIndex(o => o[1] === q); if (i >= 0) open.splice(i, 1); if (open.length) fxView(view, ...open[open.length - 1]); else { view.className = 'hv'; tell = () => {}; } };
    const up = () => {
      if (id == null) return; id = null; el.classList.remove('held'); fx.held.delete(t.id);
      fxUp(t.id); close();
    };
    const put = v => { q.v = v; fxMove(t.id, v); if (t.way !== 'rub') tell(t.id, v); };
    const zone = e => { const b = box.getBoundingClientRect(); return clamp(Math.floor((e.clientX - b.left) / b.width * 5), 0, 4); };
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); if (id != null || rec) return; id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} el.classList.add('held'); fx.held.set(t.id, up); resume(); fxDown(t.id); const b = box.getBoundingClientRect();
      q = { x0: e.clientX, y0: e.clientY, range: t.way === 'up' ? clamp(e.clientY - b.top - 14, 60, 110) : clamp(innerHeight - e.clientY - 18, 60, 130), left: clamp(e.clientX - b.left - 20, 70, 130), right: clamp(b.right - e.clientX - 26, 70, 200), v: 0 }; open.push([t, q]); fxView(view, t, q); if (t.way === 'step') put(zone(e));
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return;
      if (t.way === 'down') put(clamp((e.clientY - q.y0 - 5) / q.range, 0, 1)); if (t.way === 'up') put(clamp((q.y0 - e.clientY - 5) / q.range, 0, 1)); if (t.way === 'step' && zone(e) !== q.v) put(zone(e));
      if (t.way === 'shuttle') { const dx = e.clientX - q.x0; put(dx > 6 ? Math.min(1, (dx - 6) / (q.right - 6)) : dx < -6 ? Math.max(-1, (dx + 6) / (q.left - 6)) : 0); } if (t.way === 'rub') put(e.clientX - q.x0);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(v => el.addEventListener(v, e => { if (e.pointerId === id) up(); })); box.appendChild(el);
  }
  box.appendChild(view);
}
// 音いじり：選んだ行の、こもり（横）とひびき（縦）。離してもそのまま残る
function drawXY() { const r = row(selected), el = $('xy'); el.style.setProperty('--c', colorOf(r)); $('xyName').textContent = nameOf(r); $('dot').style.left = 16 + r.x * 68 + '%'; $('dot').style.top = 85 - r.y * 72 + '%'; }
(() => {
  const el = $('xy'); let id = null; const move = e => { const b = el.getBoundingClientRect(), r = row(selected); r.x = clamp(((e.clientX - b.left) / b.width * 100 - 16) / 68, 0, 1); r.y = clamp((85 - (e.clientY - b.top) / b.height * 100) / 72, 0, 1); applyRow(r); drawXY(); };
  el.addEventListener('pointerdown', e => { if (id != null) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} remember(); move(e); if (!playing) { const r = row(selected); isTone(r) ? hear(r, r.notes[0] || read(kit(S.song)[r.id])[0]) : playHit(r, 'X', ctx.currentTime); } });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); }); ['pointerup', 'pointercancel'].forEach(v => el.addEventListener(v, () => { id = null; }));
})();

// ===================== コード（4小節分） =====================
const CHORD = { C: ['ド', '明るい'], F: ['ファ', '明るい'], G: ['ソ', '明るい'], Am: ['ラ', 'せつない'], Dm: ['レ', 'せつない'], Em: ['ミ', 'せつない'] };
const FLOW = [[['Am', 'F', 'C', 'G'], 'もりあがる'], [['F', 'G', 'Em', 'Am'], 'きらきら'], [['Dm', 'G', 'Dm', 'G'], 'ファンク'], [['Am', 'Em', 'F', 'C'], 'はまる']];
let chAt = -1, chFrom = null, barNow = -1;                                     // 選んでいる箱、選び始めたときのメロディとベース、鳴っている小節
const phraseNow = () => ({ ch: S.ch[0], lead: row('lead').notes.map(n => ({ ...n })), bass: row('bass').notes.map(n => ({ ...n })) });
function markBar(b) { if (b === barNow) return; barNow = b; [...$('chords').children].forEach((x, i) => x.classList.toggle('now', i === b)); paintKeys(); }
function drawChords() {
  const box = $('chords'), pop = $('chPop'); box.innerHTML = '';
  S.ch.forEach((c, i) => { const b = document.createElement('button'); b.className = (i === barNow ? 'now ' : '') + (i === chAt ? 'pick' : ''); b.innerHTML = `<em>${i + 1}</em>${CHORD[c][0]}<small>${CHORD[c][1]}</small>`; b.addEventListener('click', () => chAt === i ? closeChords() : openChords(i)); box.appendChild(b); });
  pop.classList.toggle('hidden', chAt < 0); if (chAt < 0) return; pop.style.top = box.getBoundingClientRect().bottom + 8 + 'px'; pop.innerHTML = '';
  const g = group(pop, chAt + 1 + '小節目のコード', 'g3'); for (const c in CHORD) opt(g, `${CHORD[c][0]}<small>${CHORD[c][1]}</small>`, c === S.ch[chAt], b => setChords(S.ch.map((x, i) => i === chAt ? c : x), b), 'ch');
  const h = group(pop, '4つまとめて変える'); FLOW.forEach(([f, n]) => opt(h, `${f.map(c => CHORD[c][0]).join('・')}<small>${n}</small>`, f.join() === S.ch.join(), b => setChords(f, b), 'flow'));
}
function openChords(i) { chAt = i; if (!chFrom) chFrom = phraseNow(); drawChords(); }
function closeChords() { if (chAt < 0) return; chAt = -1; chFrom = null; drawChords(); }
// 高さの移し方：曲のもとの高さから上下3音以内におさめる（何度変えても、だんだん高くなったりしない）
const lift = c => { const w = x => WHITE.indexOf(TRI[x][0]); let d = w(c) - w(kit(S.song).ch[0]); return d > 3 ? d - 7 : d < -3 ? d + 7 : d; };
async function setChords(ch, b) {
  if (ch.join() === S.ch.join()) return; const robo = S.rows.filter(r => r.snd.fx), one = chAt;
  if (robo.length) { b.classList.add('wait'); await Promise.all(robo.map(r => loadSnd(r.snd, r.id, ch))); }
  remember(); const from = chFrom || (chFrom = phraseNow());
  if (ch[0] !== S.ch[0]) {                                                     // マス目に見えているのは1小節目の高さなので、いっしょに動かす
    const d = lift(ch[0]) - lift(from.ch), near = kit(S.song).fit === 'near', move = n => ({ ...n, m: undeg(deg(n.m) + d) });
    row('bass').notes = from.bass.map(move); row('lead').notes = from.lead.map(n => near && n.k ? { ...n, m: slide(n.m, from.ch, ch[0]) } : near ? { ...n, m: fit(n.o ?? n.m, from.ch, ch[0], 'near', strong(n)), o: undefined } : move(n)); drawRow(row('lead')); drawRow(row('bass')); if (!fxMode && isTone(row(selected))) drawPads();
  }
  const all = S.ch.filter((c, i) => c !== ch[i]).length > 1 || one < 0; S.ch = [...ch]; rechord(); drawChords(); paintKeys();
  if (!playing) (all ? ch : [ch[one]]).forEach((c, i) => {                     // 止まっているときは、その場で鳴らして聞かせる
    const t = ctx.currentTime + 0.03 + i * 0.42, l = row('lead'), v = (l.notes[0] || read(kit(S.song).lead)[0]).v, w = (row('bass').notes[0] || read(kit(S.song).bass)[0]).v;
    if (!S.grow || S.grow > 3) for (let m = 64; m < 76; m++) if (TRI[c].includes(m % 12)) playTone(l, m, v, t, 0.38, 0.6); for (let m = 33; m < 45; m++) if (m % 12 === TRI[c][0]) playTone(row('bass'), m, w, t, 0.38, 0.9);
  });
}
document.addEventListener('pointerdown', e => { if (chAt >= 0 && !e.target.closest('#chPop, #chords, #undo, #play')) closeChords(); }, true);

// ===================== えらぶ画面 =====================
let guardUntil = 0; for (const id of ['sheet', 'grow']) $(id).addEventListener('click', e => { if (performance.now() < guardUntil) { e.stopPropagation(); e.preventDefault(); } }, true);   // 録音の指を離したタップで、開いたばかりの画面を押さない
const closeSheet = () => { $('sheet').classList.add('hidden'); trying = null; if (tried) { tried.off(ctx.currentTime, 0.06); tried = null; } };
function sheet(title, note, build) { $('shTitle').textContent = title; $('shNote').textContent = note; $('shBody').innerHTML = ''; $('shBody').scrollTop = 0; build($('shBody')); $('sheet').classList.remove('hidden'); }
function group(box, title, cols) { if (title) { const h = document.createElement('h3'); h.textContent = title; box.appendChild(h); } const g = document.createElement('div'); g.className = 'grid ' + (cols || ''); box.appendChild(g); return g; }
function opt(g, html, on, f, cls = '') { const b = document.createElement('button'); b.className = 'opt ' + cls + (on ? ' on' : ''); b.innerHTML = html; b.addEventListener('click', () => f(b)); g.appendChild(b); return b; }
const mini = cells => `<div class="mini">${cells.map(c => `<i class="${c === '.' ? '' : c === 'x' || c === 'h' ? 'w' : 'x'}"></i>`).join('')}</div>`;
const noteCells = ns => { const a = Array(16).fill('.'); ns.forEach(n => { for (let i = 0; i < Math.max(1, Math.round(n.len)); i++) if (n.pos + i < 16) a[n.pos + i] = i ? 'x' : 'X'; }); return a; };
const cardsNew = () => [...SND.cards.values()].sort((a, b) => b.created - a.created);

function songSheet() {
  keepNow(); const kept = boxOf('songs'), autos = boxOf('autos').filter(a => a.id !== S.key), t = touched(S), from = kept.find(r => r.id === S.from);
  sheet('曲をえらぶ', '', box => {
    const n = document.createElement('div'); n.className = 'nowbox'; n.innerHTML = `<div><small>${from ? t ? '残したあとで、いじった曲' : '残してある曲' : 'いま作っている曲'}</small><b></b></div>`; n.querySelector('b').textContent = titleOf(S); box.appendChild(n);
    if (!from || t) { const b = document.createElement('button'); b.textContent = '残す'; b.id = 'keepBtn'; b.addEventListener('click', askKeep); n.appendChild(b); }
    const list = (title, recs, menu) => { if (!recs.length) return; const g = group(box, title, 'g1 songs'); recs.forEach(r => savedRow(g, r, menu)); };
    list(`残した曲（${kept.length}）`, kept, keptMenu); list('自動で残った曲（新しい3つまで）', autos, autoMenu);
    opt(group(box, '新しく始める', 'g1'), '1から作る<small>音を1つ録って、曲に育てる</small>', false, openTake, 'fresh');
    const g = group(box, 'できている曲'); KITS.forEach(k => opt(g, `${k.fresh ? '<em>新しい</em>' : ''}${k.name}<small>${k.genre}・${k.bpm}<br>${k.about}</small>`, k.id === S.song && !S.mine && !S.from, () => { closeSheet(); chooseSong(k.id); }));
    if (!S.mine) { const p = document.createElement('p'); p.className = 'note'; p.textContent = 'できている曲に替えても、足した行と、録った音に替えた行の音は、そのまま残ります。'; box.appendChild(p); }
  });
}
// 残した曲の1つ：名前・日づけ・リズムの絵。タップで開く、「…」で名前を変える・消す
function savedRow(g, r, menu) {
  const s = JSON.parse(r.s), row = ['kick', 'hat', 'snare'].map(id => s.rows.find(q => q.id === id)).find(q => q && q.cells.some(c => c !== '.')) || s.rows.find(q => q.id === 'lead'), d = new Date(r.at), el = document.createElement('div'); el.className = 'sv';
  const b = opt(el, `<b></b><small>${d.getMonth() + 1}月${d.getDate()}日・はやさ${s.bpm}</small>` + mini(row.cells || noteCells(row.notes)), r.id === S.from, () => { closeSheet(); openSong(menu === keptMenu ? { ...s, key: newKey(), from: r.id, name: r.name, base: markOf(s) } : s); }); b.querySelector('b').textContent = r.name; b.style.setProperty('--c', INFO[row.id][1]);
  const m = document.createElement('button'); m.className = 'more'; m.textContent = '…'; m.setAttribute('aria-label', '名前を変える・消す'); m.addEventListener('click', () => menu(r)); el.appendChild(m); g.appendChild(el);
}
// 声を変える：もとの声 ／ ロボ（もとの声は消えない）
const voice = (id, fx, cut) => ({ card: id, ...(fx ? { fx } : {}), ...(cut ? { cut: true } : {}) });
const cutPick = (g, on, f) => { g.className = 'grid g1'; opt(g, `きざむ${on ? '：入' : ''}<small>声を細かく切って、ばらばらに並べる（ロボといっしょにも使える）</small>`, on, b => f(!on, b)); };
function fxPick(g, now, f, hits) { opt(g, 'もとの声<small>録ったまま</small>', !now, b => f(null, b)); opt(g, 'ロボ<small>曲の和音で歌う声になる</small>', now === 'robo', b => f('robo', b)); if (hits) { opt(g, 'ドン<small>うんと低くする</small>', now === 'don', b => f('don', b)); opt(g, 'タン<small>短く、するどくする</small>', now === 'tan', b => f('tan', b)); } }
async function setSound(r, snd, b) { if (b) b.classList.add('on', 'wait'); const id = r.id; await loadSnd(snd, id); const q = row(id); if (!q) return; remember(); if ((INFO[id] || snd.card) && !(snd.card && q.snd.card === snd.card)) q.vol = 1; fitCells(q, snd); q.snd = snd; applyRow(q); drawRow(q); drawBar(); if (!fxMode && !isTone(q)) drawPads(); sample(q); soundSheet(q); }
const sample = q => { if (!playing) isTone(q) ? hear(q, q.notes[0] || read(kit(S.song)[q.id])[0]) : playHit(q, 'X', ctx.currentTime); };
// 録った音を、ほかの行へ移す。元の行は曲の音に戻る（足した行なら、なくなる）。
// 続けて選び直したときは、移す前からやり直すので、通りすぎた行は元のまま
let moved = null;
async function moveTo(from, to, b) {
  const cur = JSON.stringify(S), again = moved && moved.after === cur ? moved : null, base = again ? again.base : cur, home = again ? again.home : from, next = JSON.parse(base), src = next.rows.find(r => r.id === home), snd = src.snd;
  let id = to;
  if (to === (INFO[home] ? home : 'new')) id = home;                         // 元の行に戻す
  else {
    if (to === 'new') { id = ['x1', 'x2', 'x3'].find(x => !next.rows.some(r => r.id === x)); if (!id) { toast('足せるのは' + MAX_EXTRA + '行までです'); return; } next.rows.push({ id, on: true, x: 1, y: 0, vol: 1, snd, cells: [...'X...............'] }); }
    else Object.assign(next.rows.find(r => r.id === to), { snd: voice(snd.card, isTone({ id: to }) && shaped(snd) ? null : snd.fx), vol: 1, on: true });        // きざむは、足した行だけ
    if (INFO[home]) Object.assign(src, { snd: own(next.song)[home], vol: 1 }); else next.rows = next.rows.filter(r => r.id !== home);
  }
  b.classList.add('on', 'wait'); await Promise.all(next.rows.map(r => loadSnd(r.snd, r.id, next.ch))); if (JSON.stringify(S) !== cur) return;
  if (id === home) { past.pop(); moved = null; } else if (!again) remember();
  for (const r of S.rows) if (!next.rows.some(x => x.id === r.id)) strip(r).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
  S = next; if (id !== home) moved = { base, home, after: JSON.stringify(S) }; selected = id; drawAll(); sample(row(id)); soundSheet(row(id));
  toast(id === home ? '元の行に戻しました' : (to === 'new' ? '新しい行' : rowName(to)) + 'に移しました', 1500);
}
function soundSheet(r) {
  const top = $('sheet').classList.contains('hidden') ? 0 : $('shBody').scrollTop, same = (a, b) => a.song === b.song && a.card === b.card && a.perc === b.perc && a.c === b.c;
  sheet(nameOf(r) + 'の音', 'タップすると、鳴らしながら替えられます。', box => {
    box.style.setProperty('--c', colorOf(r)); const v = document.createElement('div'); v.className = 'volrow'; v.innerHTML = '大きさ<input type="range" min="0" max="2" step="0.05">'; const inp = v.querySelector('input'); inp.value = r.vol; inp.addEventListener('pointerdown', remember); inp.addEventListener('input', () => { const q = row(r.id); q.vol = +inp.value; applyRow(q); }); box.appendChild(v);
    if (r.snd.card) {
      const g = group(box, '鳴らす行（タップで移せる）', 'g3'), to = (id, name, c) => { const on = INFO[r.id] ? r.id === id : id === 'new', b = opt(g, name, on, q => { if (!on) moveTo(r.id, id, q); }, 'to'); b.style.setProperty('--c', c); };
      ROWS.forEach(k => to(k, rowName(k), INFO[k][1])); to('new', INFO[r.id] ? '＋ 新しい行' : '足した行', '#7be0a4');
    }
    if (r.snd.card) fxPick(group(box, '声を変える'), r.snd.fx, (fx, b) => setSound(r, voice(r.snd.card, fx, r.snd.cut && !shaped({ card: 1, fx })), b), !isTone(r) && (S.mine || shaped(r.snd)));
    if (r.snd.card && !INFO[r.id]) cutPick(group(box), r.snd.cut, (cut, b) => setSound(r, voice(r.snd.card, cut && shaped(r.snd) ? null : r.snd.fx, cut), b));
    const cs = cardsNew(); if (cs.length) { const g = group(box, '録った音', 'g3'); cs.forEach(c => opt(g, c.name, same(r.snd, { card: c.id }), b => setSound(r, voice(c.id, r.snd.fx, r.snd.cut), b))); }
    const songs = (title, c) => { const g = group(box, title, 'g3'); KITS.forEach(k => { const snd = { song: k.id, c }; opt(g, k.name, same(r.snd, snd), b => setSound(r, snd, b)); }); };
    if (isTone(r)) songs('曲の' + nameOf(r), r.id); else { const mine = { kick: 'K', snare: 'S', hat: 'H' }[r.id]; if (mine) songs('曲の' + nameOf(r), mine); const g = group(box, 'ほかのリズムの音', 'g3'); for (const n in PERC) opt(g, PERC[n], same(r.snd, { perc: n }), b => setSound(r, { perc: n }, b)); }
  }); $('shBody').scrollTop = top;
}
function beatSheet(r) {
  const top = $('sheet').classList.contains('hidden') ? 0 : $('shBody').scrollTop, tone = isTone(r), cur = tone ? JSON.stringify(r.notes.map(n => [n.pos, n.m]).sort()) : r.cells.join('');
  sheet(nameOf(r) + (tone ? 'のフレーズ' : 'のリズム'), 'タップすると、鳴らしながら替えられます。あとからマス目で直せます。', box => {
    box.style.setProperty('--c', colorOf(r)); const set = f => { remember(); const q = row(r.id); f(q); drawRow(q); if (tone && !fxMode) drawPads(); beatSheet(q); }, seen = new Set();
    if (tone) { const g = group(box, 'ほかの曲から（いまの曲に合う高さに直して入れます）'); KITS.forEach(k => { const raw = read(k[r.id]).map(n => ({ ...n, m: fit(n.m, k.ch[0], S.ch[0], 'follow', true) })), ns = nearLead(r) ? settle(raw, S.ch[0], 'near') : raw; opt(g, k.name + mini(noteCells(ns)), JSON.stringify(ns.map(n => [n.pos, n.m]).sort()) === cur, () => set(q => { q.notes = ns; })); }); }
    else {
      if (isCut(r)) { const g = group(box, 'きざみ方'), m = countOf(r); CUTS.forEach(([n], i) => { const c = cutCells(r.snd, i); opt(g, n + `<div class="mini num">${c.map(x => `<i class="${x === '.' ? '' : 'x'}">${x === '.' ? '' : x}</i>`).join('')}</div>`, c.join('') === cur, () => set(q => { q.cells = [...c]; })); }); }
      const hat = r.id === 'hat', put = c => hat ? c.replace(/X/g, 'H').replace(/x/g, 'h') : c.replace(/[HO]/g, 'X').replace(/h/g, 'x'), add = (g, n, c) => { c = put(c); if (seen.has(c) || !/[^.]/.test(c)) return; seen.add(c); opt(g, n + mini([...c]), c === cur, () => set(q => { q.cells = [...c]; })); };
      if (!isCut(r)) { const g = group(box, '基本のリズム'); BEATS.forEach(([n, c]) => add(g, n, c)); } if (INFO[r.id]) { const h = group(box, 'ほかの曲から'); KITS.forEach(k => add(h, k.name, k[r.id])); }
    }
    const e = group(box, ' ', 'g1'); opt(e, 'この行をからっぽにする', false, () => set(q => { if (tone) q.notes = []; else q.cells = Array(16).fill('.'); }), 'danger');
    if (!INFO[r.id]) opt(e, 'この行をなくす', false, () => { remember(); S.rows = S.rows.filter(x => x.id !== r.id); strip(r).on.gain.setTargetAtTime(0, ctx.currentTime, 0.01); selected = 'kick'; closeSheet(); drawAll(); }, 'danger');
  }); $('shBody').scrollTop = top;
}
async function addRow(snd, cells) {
  if (S.rows.length >= 5 + MAX_EXTRA) { toast('足せるのは' + MAX_EXTRA + '行までです'); return; } await loadSnd(snd, 'x'); remember(); const id = ['x1', 'x2', 'x3'].find(x => !row(x));
  S.rows.push({ id, on: true, x: 1, y: 0, vol: 1, snd, cells: [...cells] }); selected = id; closeSheet(); drawAll(); if (!playing) playHit(row(id), 'X', ctx.currentTime); toast(snd.cut ? '下の番号をたたいて遊べます' : '足しました。マス目で変えられます');
}
function addSheet() {
  sheet('行を足す', 'あと' + (5 + MAX_EXTRA - S.rows.length) + '行 足せます。', box => {
    const cs = cardsNew(), g = group(box, '録った音（そのまま鳴ります）', 'g3'); cs.forEach(c => opt(g, c.name, false, () => addRow({ card: c.id }, 'X...............'))); if (!cs.length) { g.className = 'grid g1'; opt(g, '<small>まだありません。赤い「音をとる」で録ってね</small>', false, closeSheet); }
    const h = group(box, 'リズムの音', 'g3'), b = { conga: 'X..x..X...x.X...', congah: '..X..X....X..X..', bell: 'X...X...X...X...', rim: '...X..X....X..X.', shaker: 'XxxxXxxxXxxxXxxx', tamb: '..X...X...X...X.', snap: '....X.......X...', clap: '....X.......X...', tom: '..........X.X.X.', taiko: 'X..X..X.........', crash: 'X...............' }; for (const n in PERC) opt(h, PERC[n], false, () => addRow({ perc: n }, b[n]));
  });
}
// 録ったあと：声を変えて、どこで使うかを選ぶ
let trying = null, tried = null;
async function tryCard(c, b) {
  const me = trying = {}; if (tried) tried.off(ctx.currentTime, 0.05); tried = null; if (c.fx === 'robo') { if (b) b.classList.add('wait'); await SND.robo(c.id, S.ch); if (b) b.classList.remove('wait'); } if (trying !== me || $('sheet').classList.contains('hidden')) return;
  if (c.cut) {                                                                  // きざむ：「スキップ」の型で1小節だけ聞かせる。曲が鳴っていれば、次の拍から
    const sd = 15 / S.bpm, h = playing && heard(ctx.currentTime), wait = h ? (4 - h.pos % 4) % 4 : 0, t0 = ctx.currentTime + 0.03 + wait * sd, hs = []; let last = null;
    cutCells({ card: c.id }).forEach((x, i) => { if (x === '.') return; const t = t0 + i * sd, b = h ? h.bar + (h.pos + wait + i >= 16 ? 1 : 0) : 0; if (last) last.off(t, 0.02); hs.push(last = playPiece(c, c.fx, x, mix, t, 1, b)); }); tried = { off: (a, rel) => hs.forEach(q => q.off(a, rel)) }; return;
  }
  const t = ctx.currentTime + 0.05; tried = c.fx === 'robo' ? fireRobo(c, mix, t, 1, where()) : fire(c.buffer, mix, t, c.hitGain);
}
function useSheet(c, quiet) {
  const best = { kick: 'kick', bass: 'bass', lead: 'lead', hat: 'hat', snare: 'snare' }[c.inst];
  sheet(c.name + 'を、どう使う？', '録った音は、このiPhoneの中だけに保存されます。', box => {
    const fg = group(box, '1. 声を変える（タップで聞ける）'); fxPick(fg, c.fx, fx => { c.fx = fx; useSheet(c, true); tryCard(c, $('shBody').querySelectorAll('.opt')[fx ? 1 : 0]); }); cutPick(group(box), c.cut, cut => { c.cut = cut; useSheet(c, true); tryCard(c, $('shBody').querySelectorAll('.opt')[2]); });
    const one = group(box, '2. 使う所をえらぶ', 'g1'), full = S.rows.length >= 5 + MAX_EXTRA, a = opt(one, `＋ 新しい行に足す<small>${c.cut ? 'きざんだ声が、はじめからリズムになって鳴る' : '声や長い音に。しゃべったとおりに鳴る' + (c.fx ? '　← おすすめ' : '')}</small>`, false, () => full ? toast('足せる行がいっぱいです。どれかの音を替えてね') : addRow(voice(c.id, c.fx, c.cut), c.cut ? cutCells({ card: c.id }) : 'X...............'), 'big'); a.style.setProperty('--c', '#7be0a4');
    if (c.cut) { const n = document.createElement('p'); n.className = 'note'; n.textContent = 'メロディやキックなどに入れたいときは、「きざむ」を切ってください。'; box.appendChild(n); return; }
    const g = group(box, 'いまある行の音を、この音に替える', 'g1'); ROWS.forEach(k => { const b = opt(g, rowName(k) + `<small>${{ lead: 'メロディを、この音で弾く', bass: '低くして、ベースにする', kick: 'ドンの代わり', snare: 'タンの代わり', hat: 'チッの代わり' }[k]}${k === best && !c.fx ? '　← おすすめ' : ''}</small>`, false, () => { closeSheet(); selected = k; setSound(row(k), voice(c.id, c.fx || S.mine && GROW.find(g => g.id === k).fx)).then(() => { closeSheet(); drawAll(); toast(rowName(k) + 'を「' + c.name + '」にしました'); }); }, 'big'); b.style.setProperty('--c', INFO[k][1]); });
  }); if (!quiet) tryCard(c);
}
function pocketSheet() {
  sheet('録った音', 'タップすると、鳴らしてから使い道を選べます。このiPhoneの中だけに保存されています。', box => {
    const cs = cardsNew(); if (!cs.length) { opt(group(box, null, 'g1'), '<small>まだありません。赤い「音をとる」を押している間だけ録音します</small>', false, closeSheet); return; }
    cs.forEach(c => { const l = document.createElement('div'); l.className = 'line'; opt(l, `${c.name}<small>${c.buffer.duration.toFixed(1)}秒</small>`, false, () => useSheet(c)); const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.addEventListener('click', () => { if (S.rows.some(r => r.snd.card === c.id)) { toast('いま使っている音は消せません'); return; } const use = usedIn(c.id); if (use) { toast('「' + use + '」で使っているので消せません', 2600); return; } SND.drop(c.id); drawTop(); pocketSheet(); }); l.appendChild(x); box.appendChild(l); });
  });
}

// ===================== 1から作る：1つの音から育てる =====================
// 段ごとに、録った音から行を1つずつ作る。型は3つ（いちばん左が、はじめに入る）。vol は、5つそろったときにメロディが前に出る大きさ
const GROW = [
  { id: 'hat', vol: 0.85, how: '録った音を、そのままリズムにしました', types: [['ころころ', 'HhhHhhHhHhhHhhHh'], ['うらノリ', '.hH..hH..hH..hH.'], ['ゆったり', 'H.....H...h.H...']] },
  { id: 'kick', fx: 'don', how: 'うんと低くしました', types: [['ドンドン', 'X...X...X...X...'], ['スキップ', 'X..X..X.X..X..X.'], ['ゆったり', 'X.......X.......']] },
  { id: 'bass', how: '低くして、音程をつけました', types: [['うらノリ', '2 A1 2, 6 A1 2, 10 A1 2, 14 A1 1, 15 G1 1'], ['はずむ', '0 A1 2, 3 A1 2, 6 A2 1, 8 A1 2, 11 A1 2, 14 G1 2'], ['どっしり', '0 A1 8, 8 A1 4, 12 E2 4']] },
  { id: 'lead', vol: 1.6, how: '上げ下げして、メロディにしました', types: [['ころころ', '0 A4 1, 2 C5 1, 3 E5 2, 6 D5 1, 7 C5 1, 9 A4 1, 10 C5 2, 13 D5 1, 14 E5 2'], ['かけあい', '2 E5 1, 3 E5 1, 5 G5 1, 6 E5 2, 11 D5 1, 12 C5 1, 14 A4 2'], ['のびのび', '0 E5 6, 6 D5 4, 10 C5 6']] },
  { id: 'snare', fx: 'tan', vol: 1.2, how: '短く、するどくしました', types: [['2と4', '....X.......X...'], ['おいかけ', '...X..X....X..X.'], ['うら', '..X...X...X...X.']] },
];
const growNow = () => GROW[S.grow - 1], emptyRow = r => r.notes ? !r.notes.length : r.cells.every(c => c === '.');
const typeOf = (g, i) => { const v = g.types[i][1]; return g.id === 'bass' || g.id === 'lead' ? { notes: read(v).map(n => ({ ...n, m: fit(n.m, SEED.ch[0], S.ch[0], 'follow', true), k: true })) } : { cells: [...v] }; };
const shapeOf = r => r.notes ? JSON.stringify(r.notes.map(n => [n.pos, n.m, n.len]).sort((a, b) => a[0] - b[0])) : r.cells.join('');
const takeSay = () => { $('takeNote').textContent = !rec ? '押している間だけ録音します' : rec.st ? '録音中。いま、たたいて！' : '準備中…'; };
function openTake() { if (rec) return; if (playing) stop(); closeSheet(); closeChords(); takeSay(); $('take').classList.remove('hidden'); }
// 録った音から、曲を始める
async function growFrom(c) {
  const again = S.grow && !past.length, start = $('start'); if (!start && !again) remember(); if (!start) hushExtras(); setTap(false); pending = null; $('songBtn').classList.remove('wait'); fxMode = false;
  const key = S.key; S = born({ song: SEED.song, mine: true, grow: 1, ...origin(SEED.song, true), rows: GROW.map(g => ({ id: g.id, on: true, x: 1, y: 0, vol: g.vol || 1, snd: voice(c.id, g.fx), ...(g.id === 'bass' || g.id === 'lead' ? { notes: [] } : { cells: Array(16).fill('.') }) })) }); if (again) S.key = key;
  Object.assign(row('hat'), typeOf(GROW[0], c.buffer.duration > 0.9 ? 2 : 0)); selected = 'hat'; setupSong(); drawAll(); $('take').classList.add('hidden'); if (start) start.remove();
  SND.loadSong(SEED.song); if (!playing) play();
}
async function growNext() {
  if (rec) return; setTap(false); remember();
  if (S.grow === GROW.length) { delete S.grow; drawAll(); toast('できた！ 下のボタンも、ぜんぶ使えます', 2400); return; }
  const g = GROW[S.grow], r = row(g.id), c = SND.cards.get(row('hat').snd.card); S.grow++; r.snd = voice(c.id, g.fx); await loadSnd(r.snd, g.id);
  Object.assign(r, typeOf(g, 0)); selected = g.id; drawAll(); const el = document.querySelector(`.r[data-id=${g.id}]`); if (el) el.classList.add('born'); if (!playing) play();
}
// この段だけ、べつの音に替える（低くする・短くするなどの加工は同じ）
async function growSwap(c) { const g = growNow(); if (!g) return; const snd = voice(c.id, g.fx); await loadSnd(snd, g.id); remember(); const r = row(g.id); r.snd = snd; applyRow(r); drawRow(r); drawGrow(); if (!playing) sample(r); toast(rowName(g.id) + 'を「' + c.name + '」にしました'); }
// たたいて入れる：からっぽにしてから、自分でたたく。何も入れずにやめたら、元の型に戻す
let tapFrom = null;
function growTapped(on) {
  const r = row(growNow().id);
  if (on && !tapFrom) { remember(); tapFrom = { id: r.id, was: r.notes ? { notes: r.notes } : { cells: r.cells } }; if (r.notes) r.notes = []; else r.cells = Array(16).fill('.'); drawRow(r); }
  if (!on && tapFrom) { const q = row(tapFrom.id); if (emptyRow(q)) { Object.assign(q, tapFrom.was); drawRow(q); if (past[past.length - 1] === JSON.stringify(S)) past.pop(); } tapFrom = null; }
  drawGrow(); drawPads();
}
const growMark = () => { const g = growNow(), now = shapeOf(row(g.id)); [...$('growTypes').children].forEach((b, i) => b.classList.toggle('on', shapeOf(typeOf(g, i)) === now)); };      // いまの型に印をつける
function drawGrow() {
  const on = !!S.grow, app = $('app'), pads = $('pads'), home = on ? $('growPads') : document.querySelector('.play'); app.classList.toggle('growing', on); app.classList.toggle('nochord', on && S.grow < 3); $('grow').classList.toggle('hidden', !on);
  if (pads.parentNode !== home) { home.prepend(pads); document.querySelector('.play').classList.remove('fxs'); } pads.classList.toggle('two', on && !isTone(row(growNow().id))); if (!on) return; selected = growNow().id;
  const n = S.grow, g = growNow(), r = row(g.id), c = SND.cards.get(r.snd.card), base = row('hat').snd.card, name = rowName(g.id), all = n === GROW.length && S.rows.every(x => x.snd.card === base); $('grow').style.setProperty('--c', colorOf(r));
  $('growSteps').innerHTML = GROW.map((x, i) => `<i class="${i < n ? 'd' : ''}"></i>`).join(''); $('growTitle').textContent = `${n}. ` + (n === 1 ? 'リズムになった' : name + 'を足した');
  $('growNote').textContent = tapMode ? '曲に合わせて下をたたくと、マス目に入ります' : n === 1 ? g.how : all ? '全部、はじめに録った1つの音でできています' : (r.snd.card === base ? 'はじめに録った音を、' : `「${c ? c.name : ''}」を、`) + g.how;
  $('growTypes').classList.toggle('hidden', tapMode); $('growPads').classList.toggle('hidden', !tapMode); $('growTypes').innerHTML = '';
  g.types.forEach(([t], i) => { const v = typeOf(g, i); opt($('growTypes'), t + mini(v.notes ? noteCells(v.notes) : v.cells), shapeOf(v) === shapeOf(r), () => { remember(); const q = row(g.id); Object.assign(q, typeOf(g, i)); drawRow(q); drawGrow(); if (!playing) sample(q); }); });
  $('growNext').textContent = n < GROW.length ? `つぎを足す（${rowName(GROW[n].id)}）→` : 'できた！ じゆうに遊ぶ →';
}

// ===================== 曲の保存（この端末の中だけ） =====================
// now＝つづき（自動）、songs＝残した曲、autos＝残さないまま別の曲に移ったときに、自動で残した曲
const BOX = { now: 'mugbeat-now', songs: 'mugbeat-songs', autos: 'mugbeat-autos' };
function boxOf(k) { try { const v = JSON.parse(localStorage.getItem(BOX[k])); return k === 'now' ? v : Array.isArray(v) ? v : []; } catch (e) { return k === 'now' ? null : []; } }
let full = false;
function putBox(k, v) { try { localStorage.setItem(BOX[k], JSON.stringify(v)); full = false; return true; } catch (e) { if (!full) toast('このiPhoneに保存できませんでした', 3000); full = true; return false; } }
let held = (() => { const v = boxOf('now'); try { return v && kit(JSON.parse(v.s).song) ? v : null; } catch (e) { return null; } })();
const usedIn = card => { const r = [...boxOf('songs'), ...boxOf('autos')].find(r => r.s.includes('"' + card + '"')); return r ? r.name : held && held.s.includes('"' + card + '"') && !$('start') && JSON.parse(held.s).key !== S.key ? titleOf(JSON.parse(held.s)) : ''; };
// いまの曲を「つづき」に書く。できている曲を聞いているだけの間は、前のつづきを消さない。いじった曲から別の曲へ移ったら、前の曲は自動で残す
function keepNow() {
  if ($('start')) return; const s = JSON.stringify(S); if (held && held.s === s) return;
  const old = held && JSON.parse(held.s); if (old && old.key !== S.key && touched(old)) { if (!touched(S) && !S.from) return; const mark = markOf(old); if (!boxOf('songs').some(r => markOf(JSON.parse(r.s)) === mark)) putBox('autos', [{ id: old.key, name: titleOf(old), at: held.at, s: held.s }, ...boxOf('autos').filter(r => r.id !== old.key && markOf(JSON.parse(r.s)) !== mark)].slice(0, 3)); }
  held = { s, at: Date.now() }; putBox('now', held);
}
setInterval(keepNow, 800); window.addEventListener('pagehide', keepNow);
// 名札だけを変える。←で戻ったあとも、同じ曲だとわかるようにする
function tag(key, o) { if (S.key === key) Object.assign(S, o); past.forEach((p, i) => { const q = JSON.parse(p); if (q.key === key) past[i] = JSON.stringify(Object.assign(q, o)); }); drawTop(); }
function keep(id, name) {
  const recs = boxOf('songs'), o = { from: id, name, base: markOf(S) }, rec = { id, name, at: Date.now(), s: JSON.stringify({ ...S, ...o }) };
  if (!putBox('songs', [rec, ...recs.filter(r => r.id !== id)])) return; putBox('autos', boxOf('autos').filter(r => r.id !== S.key)); tag(S.key, o); keepNow(); closeAsk(); songSheet(); toast('「' + name + '」を残しました');
}
function askKeep() {
  const old = boxOf('songs').find(r => r.id === S.from), fresh = () => askName('この曲を残す', '名前をつけてね。残した曲は、あとでいじっても変わりません。', newName(), '残す', name => keep('s' + newKey(), name)); if (!old) { fresh(); return; }
  ask('この曲を残す', '前に残した曲を、いじったものです。', [['「' + old.name + '」に上書きする', () => keep(old.id, old.name), 'y'], ['新しく残す（前のも、とっておく）', fresh], ['やめる', closeAsk]]);
}
function newName() { const had = new Set(boxOf('songs').map(r => r.name)), base = S.mine ? 'わたしの曲' : kit(S.song).name + (touched(S) ? '（いじった）' : ''); let n = 1, v = base; while (had.has(v)) v = base + ' ' + ++n; return v; }
const setRec = (k, id, f) => { const l = boxOf(k), i = l.findIndex(r => r.id === id); if (i < 0) return; const r = f(l[i]); if (r) l[i] = r; else l.splice(i, 1); putBox(k, l); };
function keptMenu(r) {
  ask(r.name, '', [['名前を変える', () => askName('名前を変える', '', r.name, '変える', name => { setRec('songs', r.id, q => ({ ...q, name, s: JSON.stringify({ ...JSON.parse(q.s), name }) })); if (S.from === r.id) tag(S.key, { name }); closeAsk(); songSheet(); })], ['消す', () => askDrop(r, 'songs'), 'red'], ['やめる', closeAsk]]);
}
function autoMenu(r) {
  ask(r.name, '残さないまま別の曲に移ったので、自動で残しました。新しい3つより古いものは消えます。', [['名前をつけて残す', () => askName('この曲を残す', '名前をつけてね。', r.name, '残す', name => { const id = 's' + newKey(), q = { ...JSON.parse(r.s), from: id, name }; q.base = markOf(q); if (!putBox('songs', [{ id, name, at: r.at, s: JSON.stringify(q) }, ...boxOf('songs')])) return; setRec('autos', r.id, () => null); closeAsk(); songSheet(); toast('「' + name + '」を残しました'); }), 'y'], ['消す', () => askDrop(r, 'autos'), 'red'], ['やめる', closeAsk]]);
}
const askDrop = (r, k) => ask('「' + r.name + '」を消す？', '消すと、もとに戻せません。', [['やめる', closeAsk], ['消す', () => { setRec(k, r.id, () => null); if (S.from === r.id) tag(S.key, { from: null, base: 0 }); closeAsk(); songSheet(); toast('消しました'); }, 'red']], true);
// 小さい板：聞く・名前を入れる
const closeAsk = () => { $('ask').classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); };
function ask(title, note, buttons, side) {
  $('askTitle').textContent = title; $('askNote').textContent = note; $('askIn').classList.add('hidden'); const box = $('askBtns'); box.innerHTML = ''; box.className = side ? 'side' : '';
  for (const [t, f, c] of buttons) { const b = document.createElement('button'); b.textContent = t; b.className = c || ''; b.addEventListener('click', f); box.appendChild(b); } $('ask').classList.remove('hidden');
}
function askName(title, note, value, yes, done) {
  const go = () => done($('askIn').value.trim().slice(0, 20) || value); ask(title, note, [['やめる', closeAsk], [yes, go, 'y']], true); const el = $('askIn'); el.classList.remove('hidden'); el.value = value; el.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) go(); }; el.focus(); el.select();
}
$('ask').addEventListener('click', e => { if (e.target === $('ask')) closeAsk(); }); $('askIn').addEventListener('blur', () => window.scrollTo(0, 0));

// ===================== つなぐ =====================
const resume = async () => { if (ctx && ctx.state !== 'running') { try { await ctx.resume(); } catch (e) {} } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) { resume(); return; } keepNow(); endAll(); letGo(); if (playing) stop(); });      // 裏に回ると時計が遅くなって音が乱れるので、止める
window.addEventListener('pageshow', resume); window.addEventListener('blur', () => { endAll(); letGo(); }); document.addEventListener('touchend', resume, { passive: true });
$('play').addEventListener('click', () => playing ? stop() : play()); $('songBtn').addEventListener('click', songSheet); $('undo').addEventListener('click', undo); $('pocketBtn').addEventListener('click', pocketSheet); $('shClose').addEventListener('click', closeSheet);
$('chSound').addEventListener('click', () => soundSheet(row(selected))); $('chBeat').addEventListener('click', () => beatSheet(row(selected))); $('addRow').addEventListener('click', addSheet);
$('fxBtn').addEventListener('click', () => { fxMode = !fxMode; if (fxMode) setTap(false); drawPads(); });      // エフェクトの間はたたけないので、記録も切る
$('tap').addEventListener('click', () => { setTap(!tapMode); if (tapMode) { if (fxMode) { fxMode = false; drawPads(); } if (!playing) play(); } toast(tapMode ? '下をたたくと、マス目に入ります' : 'たたいても、鳴るだけになります', 1400); });
for (const [id, done] of [['rec', useSheet], ['bigRec', growFrom], ['growRec', growSwap]]) {
  const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} if (id === 'growRec') setTap(false); startRec(done); }); ['pointerup', 'pointercancel'].forEach(v => b.addEventListener(v, stopRec)); b.addEventListener('touchend', e => e.preventDefault(), { passive: false });
}
$('growTap').addEventListener('click', () => { if (rec) return; const on = !tapMode; if (on && !playing) play(); setTap(on); }); $('growNext').addEventListener('click', growNext); $('takeBack').addEventListener('click', () => { if (!rec) $('take').classList.add('hidden'); });
// はやさ・ノリ：曲に仕込んである値を見せて、変えられるようにする。黄色い線が、曲のもとの位置
const popHide = () => { $('pop').classList.add('hidden'); $('tempoBtn').classList.remove('on'); };
$('tempoBtn').addEventListener('click', () => { if (!$('pop').classList.contains('hidden')) return popHide(); $('pop').classList.remove('hidden'); $('tempoBtn').classList.add('on'); drawBase(); });
document.addEventListener('pointerdown', e => { if (!$('pop').classList.contains('hidden') && !e.target.closest('#pop, #tempoBtn, #undo, #play')) popHide(); }, true);
$('tempo').addEventListener('pointerdown', remember); $('tempo').addEventListener('input', e => { setTempo(+e.target.value); drawTop(); });
let roomId = 0; for (const id of ['sw', 'duck', 'wide']) { $(id).addEventListener('pointerdown', remember); $(id).addEventListener('input', e => { S[id] = +e.target.value / 100 * FULL[id]; if (id === 'wide') { setWide(); clearTimeout(roomId); roomId = setTimeout(makeRoom, 160); } drawBase(); }); }
$('thick').addEventListener('click', () => { remember(); S.thick = S.thick ? 0 : origin(S.song, S.mine).thick || 0.55; applyRow(row('lead')); drawBase(); if (!playing) sample(row('lead')); });
$('fill').addEventListener('click', () => { remember(); S.fill = !S.fill; if (!S.fill) drawFill(false); drawBase(); });

// はじめの曲は、開くたびにランダム（前回と同じ曲は続けない）。?song= で決めることもできる
const opening = (() => { const q = new URLSearchParams(location.search).get('song'); if (KITS.some(k => k.id === q)) return q; let last = null; try { last = localStorage.getItem('mugbeat-last'); } catch (e) {} const l = KITS.filter(k => k.id !== last), id = l[Math.floor(Math.random() * l.length)].id; try { localStorage.setItem('mugbeat-last', id); } catch (e) {} return id; })();
SND.onError = report; SND.start(); if (held) for (const q of [{ song: JSON.parse(held.s).song }, ...JSON.parse(held.s).rows.map(r => r.snd)]) if (!q.card) SND.load(q); const first = SND.loadSong(opening); applySong(opening);
// 音の部屋は、はじめのタップの中で作る（iPhoneの決まり）。1回だけ
let awake = null, leaving = false;
const wake = () => awake || (awake = (async () => {
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}                    // 音の部屋を作る前に決める
  setupAudio(); const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate); s.connect(ctx.destination); s.start(); await resume(); await SND.restore();
})());
$('startBtn').addEventListener('click', async () => { if (leaving) return; leaving = true; $('startBtn').classList.add('wait'); await Promise.all([first, wake()]); setupSong(); drawAll(); $('start').remove(); });
$('startGrow').addEventListener('click', async () => { if (leaving) return; await wake(); openTake(); });
if (held) { $('startCont').classList.remove('hidden'); $('contName').textContent = titleOf(JSON.parse(held.s)); }
$('startCont').addEventListener('click', async () => { if (leaving) return; leaving = true; $('startCont').classList.add('wait'); await wake(); const next = JSON.parse(held.s), lost = mend(next); await loadAll(next); S = next; setupSong(); drawAll(); $('start').remove(); if (lost) toast(LOST, 3000); });
window.__m = { get S() { return S; }, get ctx() { return ctx; }, get playing() { return playing; }, get bar() { return bar; }, get pending() { return pending; }, fx, voices, end: () => ceiling, useSheet, chooseSong, strips, row, undo, growFrom };
})();
