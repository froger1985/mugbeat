// 新しい画面の見本。音は本物のしくみ（__api）を使い、画面だけを組み直す
(() => {
'use strict';
const A = window.__api, D = document, $ = (s, r = D) => r.querySelector(s), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const h = (t, c, html) => { const e = D.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };
const { draw, ware, wave } = window.PICS, GLAZE = window.GLAZE;
const SAY = {
  lead: ['メロディ', '歌うところ。|いちばん耳に残る音'], bass: ['ベース', '低い音で、|曲を下から支える'], kick: ['キック', '「ドン」。|曲の足どりを作る大太鼓'], snare: ['スネア', '「タン」。|手拍子のような太鼓'], hat: ['ハイハット', '「チッチッ」。|細かくきざむシンバル'],
  dive: ['ローパス', '高い音が消えて、|水にもぐった音に。|下へ引くと深く'], tape: ['テープ', '曲の速さを|手で動かす。|右で早回し、|左で逆回転'], stutter: ['スタッター', '同じ所を、|細かくくり返す。|左右で細かさ'], scratch: ['スクラッチ', 'レコードを|こする音。|左右に動かす'], rise: ['ビルドアップ', '押している間、|どんどん高まる。|離すと決まる'], drums: ['ドラムだけ', 'メロディとベースが|消えて、|太鼓だけになる'], echo: ['ディレイ', '直前の音が、|やまびこになって|遠ざかる'], wobble: ['ワブル', '音がウォンウォン|ゆれる。|上へ動かすと細かく'],
  vol: ['音量', 'マグにそそぐように、|大きさを決める'], filter: ['フィルター', 'ふたをするほど、|こもった音に'], reverb: ['リバーブ', 'おふろ場やホールの|ように、|音が広がる'],
  tempo: ['テンポ', '曲の速さ。|1分間に打つ拍の数'], swing: ['スウィング', '2つ目の音を遅らせて、|はねたノリに'], side: ['サイドチェイン', 'キックが鳴るたびに、|ほかの音が|一瞬ひっこむ'], amb: ['アンビエンス', '曲ぜんぶの、|部屋の広さ'], thick: ['ハーモニー', 'メロディに、|別の高さを重ねて|厚くする'], fill: ['フィルイン', '8小節目だけ、|スネアが増えて|盛り上がる'],
  tone: ['音色', 'マグを選ぶと、|その曲の音に替わる'], pattern: ['パターン', '音の並び方。|選んだあと、|マスで直せる'], chord: ['コード', '曲の気分を|決める和音。|4つで1まわり'], got: ['どこで使う？', '上のトラックを押すと、|その音になる'], rec: ['録音', '押している間だけ、|まわりの音を録る'],
};
const IDLE = { fx: '丸は、押している間だけ。|離すと元に戻る', pad: '光る丸が、|いま合う音。|大きいほど低い', mix: '四角は、上下になぞる。|離しても残る', groove: '四角は、上下になぞる。|離しても残る', tone: 'マグを選ぶと、|その曲の音に替わる', pattern: '並び方を選ぶ。|マスを押して直せる', chord: '曲の気分が変わる。|4つで1まわり' };
const WHOLE = new Set(['fx', 'groove', 'chord', 'rec']);
const big = id => id === sel && !WHOLE.has(tool);
let tool = 'fx', last = 'pad', sel = 'lead', hold = null, saying = 0, hint = '', chAt = 0;
const S = () => A.S, row = id => A.row(id), short = r => SAY[r.id] ? SAY[r.id][0] : A.nameOf(r), colorOf = r => r.snd.song ? r.snd.song === S().song ? 'var(--k)' : GLAZE[r.snd.song] : r.snd.card ? GLAZE.mine : '#5a6873';

const root = h('div'); root.id = 'ui'; D.body.appendChild(root);
const ICON = { play: '<svg viewBox="0 0 20 20"><path d="M4 2l14 8-14 8z" fill="currentColor"/></svg>', stop: '<svg viewBox="0 0 20 20"><rect x="3" y="3" width="14" height="14" rx="2" fill="currentColor"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg>', mic: '<svg viewBox="0 0 24 24"><rect x="8.500" y="2.500" width="7" height="12" rx="3.500" fill="#fff"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.500M8.500 21.500h7" stroke="#fff" stroke-width="2.200" fill="none" stroke-linecap="round"/></svg>',
  pad: '<svg viewBox="0 0 26 24" fill="currentColor"><circle cx="7.500" cy="7" r="4.600"/><circle cx="19" cy="6.500" r="3.800"/><circle cx="7" cy="18" r="5.300"/><circle cx="19" cy="18" r="4.600"/></svg>', mix: '<svg viewBox="0 0 26 24" fill="currentColor"><rect x="2" y="3" width="6" height="18" rx="3" opacity=".4"/><rect x="2" y="12" width="6" height="9" rx="3"/><rect x="10" y="3" width="6" height="18" rx="3" opacity=".4"/><rect x="10" y="6" width="6" height="15" rx="3"/><rect x="18" y="3" width="6" height="18" rx="3" opacity=".4"/><rect x="18" y="15" width="6" height="6" rx="3"/></svg>', fx: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M2 12c2-9 4-9 6 0s4 9 6 0"/><path d="M17 5l1.500 4M24 6l-3 3.500M18 19l2-4M25 14.500l-3.500-.8"/></svg>', groove: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2.500h8l4 19H5z"/><path d="M12.500 17L21 5"/></svg>' };
root.innerHTML = `<header class="band"><button class="go">${ICON.play}</button><button class="song">${ware('mug', 1)}<b></b></button><button class="bpm"><small>テンポ</small><b></b></button><button class="back">${ICON.back}</button></header><div class="cho"></div><div class="song-pic"></div><section class="tray"><div class="say"><span class="chip"></span><p></p><span class="side"></span></div><div class="tool"></div></section><nav class="nav"><button data-t="pad">${ICON.pad}パッド</button><button data-t="mix">${ICON.mix}ミキサー</button><button class="rec"><i>${ICON.mic}</i><span>録音</span></button><button data-t="fx">${ICON.fx}エフェクト</button><button data-t="groove">${ICON.groove}グルーヴ</button></nav>`;
const pic = $('.song-pic'), toolBox = $('.tool'), sayBox = $('.say');

// 指の動き：押した所から先は、離すまで同じ物が受け取る
function drag(el, o) { let id = null, x0 = 0, y0 = 0, st; el.addEventListener('pointerdown', e => { if (id != null) return; e.preventDefault(); id = e.pointerId; try { el.setPointerCapture(id); } catch (_) {} x0 = e.clientX; y0 = e.clientY; A.resume(); st = o.down(e) || {}; }); el.addEventListener('pointermove', e => { if (e.pointerId === id && o.move) o.move(e, e.clientX - x0, e.clientY - y0, st); }); for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, e => { if (e.pointerId !== id) return; id = null; if (o.up) o.up(e, st); }); }
const tap = (el, f) => el.addEventListener('click', e => { A.resume(); f(e); });

// ---- ひとこと：押すと、名前と「何が起きるか」を1行で
function chipOf() { const r = row(sel); return tool === 'rec' ? recState === 'live' ? 'マイク' : '録れた音' : WHOLE.has(tool) ? '曲ぜんぶ' : ware(r.id, 1) + short(r); }
const cut = x => (x || '').replace(/\|/g, '<wbr>');
const PER = { conga: '手でたたく、|細長い太鼓', congah: 'コンガの、|高いほうの音', bell: '「カン」。|よく通る鐘', rim: '「カッ」。|太鼓のふちの音', shaker: '「シャカシャカ」。|細かくふる楽器', tamb: '「シャン」。|明るくはじける', snap: '「パチン」。|指を鳴らす音', clap: '「パン」。|手をたたく音', tom: '「トン」。|ころがす太鼓', taiko: '「ドドン」。|重くひびく太鼓', crash: '「シャーン」。|区切りに鳴らすシンバル' };
const about = id => { const r = row(id); return SAY[id] || (r ? [short(r), r.snd.perc ? PER[r.snd.perc] || '' : '録った音。|ほかの段と|同じようにいじれる'] : ['', '']); };
function say(id, extra, keep) { const [n, t] = about(id); sayBox.className = 'say act'; $('p', sayBox).innerHTML = `<b>${n}</b>${cut(extra || t)}`; $('.chip', sayBox).innerHTML = chipOf(); saying = keep ? Infinity : performance.now() + 3200; }
function idle() { saying = 0; sayBox.className = 'say' + (hint ? ' try' : ''); $('p', sayBox).innerHTML = cut(hint || (tool === 'pad' && !A.isTone(row(sel)) ? 'たたくと鳴る。|大きいうつわほど、|低い音' : IDLE[tool])); $('.chip', sayBox).innerHTML = chipOf(); }

// ---- 上：曲の絵
const cache = new Map();
function drawSong() {
  root.style.setProperty('--k', GLAZE[S().mine ? 'mine' : S().song]); $('.song b').textContent = A.KITS.find(k => k.id === S().song).name; $('.bpm b').textContent = S().bpm;
  pic.innerHTML = ''; cache.clear(); pic.classList.toggle('all', WHOLE.has(tool)); pic.classList.toggle('many', S().rows.length > 5);
  for (const r of S().rows) {
    const el = h('div', 'tk' + (big(r.id) ? ' sel' : '')); el.dataset.id = r.id; el.innerHTML = `<button class="who">${ware(r.id)}<span>${short(r)}</span></button><div class="right"><div class="edit"><button data-t="tone">${ware('mug', 1)}音色</button><button data-t="pattern"><span class="grid9">${'<i></i>'.repeat(8)}</span>パターン</button><button class="dots">…</button></div><div class="cs">${'<div class="cl"></div>'.repeat(16)}</div></div>`;
    el.querySelectorAll('.grid9 i').forEach((x, i) => x.classList.toggle('x', [0, 3, 5, 6].includes(i)));
    tap($('.who', el), () => { A.remember(); const q = row(r.id); q.on = !q.on; A.applyRow(q); sync(); say(r.id, ' '); $('.chip', sayBox).innerHTML = ware(r.id, 1) + short(r); $('p', sayBox).innerHTML = q.on ? '<b>鳴る</b>うつわを<wbr>戻した' : '<b>休み</b>もう一度押すと<wbr>戻る'; }); if (!big(r.id)) tap($('.right', el), () => pick(r.id));
    el.querySelectorAll('.edit [data-t]').forEach(b => tap(b, () => open(b.dataset.t))); if (big(r.id)) edit($('.cs', el), r.id); pic.appendChild(el);
  }
  const v = h('canvas', 'veil'); pic.appendChild(v); sync(); drawChords(); const on = $('.tk.sel', pic); if (on) pic.scrollTop = on.offsetTop - (pic.clientHeight - on.offsetHeight) / 2; edge();
}
// 段が入りきらないときだけ上下に動く。続きがある側を、うすくぼかして知らせる
function edge() { const m = pic.scrollHeight - pic.clientHeight; pic.style.setProperty('--up', pic.scrollTop > 3 && !WHOLE.has(tool) ? '16px' : '0px'); pic.style.setProperty('--dn', m - pic.scrollTop > 3 && !WHOLE.has(tool) ? '16px' : '0px'); }
pic.addEventListener('scroll', edge, { passive: true });
function sync() {
  for (const r of S().rows) {
    const el = $(`.tk[data-id=${r.id}]`); if (!el) continue; const key = JSON.stringify([r, S().thick, S().sw, S().ch[0], big(r.id)]); if (cache.get(r.id) === key) continue; cache.set(r.id, key);
    el.style.setProperty('--c', colorOf(r)); el.classList.toggle('off', !r.on); const cs = $('.cs', el), cl = [...cs.querySelectorAll('.cl')]; cl.forEach(c => { c.innerHTML = ''; }); cs.style.setProperty('--cols', `repeat(8, ${1 + S().sw}fr ${1 - S().sw}fr)`); cs.style.setProperty('--rev', r.y.toFixed(3));
    const wide = big(r.id), v = clamp(r.vol, 0, 2), put = (i, bottom, height, cls, txt) => { if (!cl[i]) return; const n = h('div', 'nt ' + (cls || ''), txt || ''); n.style.bottom = bottom + '%'; n.style.height = height + '%'; cl[i].appendChild(n); };
    if (A.isTone(r)) {
      const ds = r.notes.map(n => A.deg(n.m)); let hi = Math.max(...ds, 0), lo = Math.min(...ds, 99); if (hi - lo < 5) { const m = (hi + lo) / 2; hi = Math.ceil(m + 2.500); lo = Math.floor(m - 2.500); } const H = (wide ? 27 : 38) * (.4 + .6 * Math.min(v, 1.5)), at = d => (d - lo) / Math.max(1, hi - lo) * (100 - H);
      for (const n of r.notes) { const b = at(A.deg(n.m)); put(n.pos, b, H, '', wide ? A.KANA[A.deg(n.m) % 7] : ''); for (let k = 1; k < Math.round(n.len); k++) put(n.pos + k, b, H, 't'); if (r.id === 'lead' && S().thick) for (const u of A.under(n.m, S().ch[0])) for (let k = 0; k < Math.max(1, Math.round(n.len)); k++) put(n.pos + k, clamp(at(A.deg(u)), 0, 100 - H * .5), H * .5, 'gh'); }
    } else r.cells.forEach((c, i) => { if (c === '.') return; const z = c === 'x' || c === 'h' ? 38 : c === 'O' ? 92 : 74; put(i, 0, clamp(z * (.25 + .75 * v), 6, 100), c === 'O' ? 'long' : ''); });
    const mu = r.x > .97 ? 0 : 1 - r.x; cs.style.setProperty('--mu', mu.toFixed(3)); cs.classList.toggle('mu', !!mu);
  }
}
// マス：押すと入る・消える。上下で強さ（高さ）、左右で長さ（太鼓は続けて置く）
function edit(cs, id) {
  const at = e => { const b = cs.getBoundingClientRect(); return clamp(Math.floor((e.clientX - b.left) / b.width * 16), 0, 15); }, hat = id === 'hat'; let bub = null;
  const tip = (i, t) => { if (!bub) { bub = h('div', 'loupe'); cs.appendChild(bub); } bub.textContent = t; bub.style.left = (i + .5) / 16 * 100 + '%'; bub.style.top = '-4px'; };
  drag(cs, {
    down(e) { const r = row(id), i = at(e); A.remember(); if (!A.isTone(r)) { const was = r.cells[i], v = was === '.' ? hat ? 'H' : 'X' : was; r.cells[i] = v; if (!A.playing) A.tapHit(r, v); sync(); tip(i, v === 'x' || v === 'h' ? '弱い' : v === 'O' ? '長い' : '強い'); return { i, v, fresh: was === '.' }; }
      let n = r.notes.find(x => x.pos === i) || r.notes.find(x => i > x.pos && i < x.pos + x.len); const fresh = !n; if (!n) { const near = [...r.notes].sort((a, b) => (i - a.pos + 16) % 16 - (i - b.pos + 16) % 16)[0] || A.read(A.kit(S().song)[id])[0]; n = { pos: i, m: near.m, len: 1, v: near.v, k: true }; r.notes.push(n); } A.hear(r, n); sync(); tip(n.pos, A.KANA[A.deg(n.m) % 7]); return { n, fresh, d: A.deg(n.m), len: n.len }; },
    move(e, dx, dy, st) { const r = row(id); if (st.n) { if (!st.way) { if (Math.abs(dy) > 7) st.way = 'y'; else if (Math.abs(dx) > 11) st.way = 'x'; else return; } if (st.way === 'y') { const m = A.undeg(st.d - Math.round(dy / 11)); if (m !== st.n.m) { st.n.m = m; A.touch(st.n); A.hear(r, st.n); } } else { st.n.len = clamp(st.len + Math.round(dx / 19), 1, 16 - st.n.pos); A.touch(st.n); } sync(); tip(st.n.pos, A.KANA[A.deg(st.n.m) % 7]); return; }
      if (!st.way) { if (Math.abs(dy) > 9) st.way = 'y'; else if (Math.abs(dx) > 12) st.way = 'x'; else return; } if (st.way === 'x') { r.cells[at(e)] = st.v; } else { const L = hat ? ['h', 'H', 'O'] : ['x', 'X'], k = clamp(L.indexOf(st.v) - Math.round(dy / 20), 0, L.length - 1); r.cells[st.i] = L[k]; tip(st.i, { h: '弱い', H: '強い', O: '長い', x: '弱い', X: '強い' }[L[k]]); } sync(); },
    up(e, st) { const r = row(id); if (!st.fresh && !st.way) { if (st.n) r.notes = r.notes.filter(x => x !== st.n); else r.cells[st.i] = '.'; } if (bub) bub.remove(); bub = null; sync(); },
  });
}
function drawChords() { const box = $('.cho'); box.innerHTML = ''; box.appendChild(h('button', 'add', '＋' + ware('mug', 1))); S().ch.forEach((c, i) => { const b = h('button', tool === 'chord' && i === chAt ? 'edit' : '', `${c}<small>${A.CHORD[c][1]}</small>`); tap(b, () => { chAt = i; open('chord'); say('chord'); }); box.appendChild(b); }); }
// トラックを選ぶ：その段が大きくなり、少しの間、その音だけが前に出る
let spot = 0;
function pick(id) { sel = id; A.select(id); if (WHOLE.has(tool)) tool = last; drawSong(); drawTool(); say(id); if (A.playing) { for (const r of S().rows) A.strip(r).solo.gain.setTargetAtTime(r.id === id ? 1 : .16, A.ctx.currentTime, .02); spot = performance.now() + 1900; } }
function open(t) { const was = WHOLE.has(tool); if (!WHOLE.has(t)) last = t === 'tone' || t === 'pattern' ? last : t; tool = t; if (A.tapMode && t !== 'pad') A.setTap(false); if (was !== WHOLE.has(t)) drawSong(); drawTool(); drawChords(); if (SAY[t]) say(t); else idle(); }

// ---- 下：道具
let anims = [];
function drawTool() {
  toolBox.innerHTML = ''; anims = []; $('.tray').classList.remove('live'); D.querySelectorAll('.ask').forEach(x => x.classList.remove('ask')); $('.side', sayBox).innerHTML = ''; D.querySelectorAll('.nav [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tool)); D.querySelectorAll('.edit [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === tool));
  ({ rec: recTool, fx: fxTool, pad: padTool, mix: mixTool, groove: grooveTool, tone: toneTool, pattern: patTool, chord: chordTool })[tool](); idle();
}
const FXS = [['dive', ['d']], ['tape', ['l', 'r']], ['stutter', ['l', 'r']], ['scratch', ['l', 'r']], ['rise'], ['drums'], ['echo'], ['wobble', ['u']]];
let turn = 0, disc = 0, recState = 'live';
function fxTool() {
  const box = h('div', 'rounds'); toolBox.appendChild(box);
  for (const [id, dir] of FXS) {
    const el = h('button', 'rd', `<i class="o"><canvas></canvas></i><span>${SAY[id][0]}</span>`), cv = $('canvas', el); el.dataset.fx = id; box.appendChild(el); let me = null;
    drag(el, { down() { el.classList.add('on'); box.classList.add('busy'); A.fxDown(id); const hp = where(); hold = me = { id, p: id === 'stutter' ? 1 : 0, st: hp ? hp.pos : 0, t0: performance.now() }; if (id === 'stutter') A.fxMove(id, 1); say(id, null, true); },
      move(e, dx, dy) { let v = null; if (id === 'dive') v = clamp((dy - 5) / 105, 0, 1); if (id === 'wobble') v = clamp((-dy - 5) / 95, 0, 1); if (id === 'stutter') v = clamp(Math.floor((e.clientX - 12) / (innerWidth - 24) * 5), 0, 4); if (id === 'scratch') { A.fxMove(id, dx); disc = dx * .03; } if (id === 'tape') v = dx > 6 ? Math.min(1, (dx - 6) / 170) : dx < -6 ? Math.max(-1, (dx + 6) / 105) : 0; if (v != null && v !== me.p) { me.p = v; A.fxMove(id, v); } },
      up() { el.classList.remove('on'); box.classList.remove('busy'); A.fxUp(id); if (me) me.off = true; saying = performance.now() + 900; } });
    anims.push(o => { const on = el.classList.contains('on'); draw(cv, id, { ...o, on, p: id === 'rise' ? A.fx.rise ? Math.min(1, A.fx.rise.n / 32) : 0 : me ? Math.abs(me.p) : 0, n: me ? me.p : 1, c: on ? '#fff' : o.c, dir, turn: id === 'scratch' ? disc + (on ? 0 : 0) : turn }); });
  }
}
function padTool() {
  const r = row(sel), box = h('div', 'rounds'); toolBox.appendChild(box); const sw = $('.side', sayBox); sw.innerHTML = `<button class="tapin${A.tapMode ? ' on' : ''}"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="8" rx="9" ry="3.500" fill="none" stroke="currentColor" stroke-width="2.600"/><path d="M3 8v8c0 1.900 4 3.500 9 3.500s9-1.600 9-3.500V8" fill="none" stroke="currentColor" stroke-width="2.600"/></svg>打ち込み<i></i></button>`; tap(sw.firstChild, () => { A.setTap(!A.tapMode); if (A.tapMode && !A.playing) A.play(); padTool2(); });
  const padTool2 = () => $('.tapin', sw).classList.toggle('on', A.tapMode);
  if (A.isTone(r)) { const src = [...D.querySelectorAll('#pads .pad.tone')]; [4, 5, 6, 7, 0, 1, 2, 3].forEach((lv, i) => { const z = 82 - lv * 5.200, el = h('button', 'rd key', `<i class="o" style="width:${z}px;height:${z}px"></i>`), o = el.firstChild; box.appendChild(el); let k = null; drag(el, { down() { k = A.tapKey(row(sel), src[i].pitch); el.classList.add('on'); o.textContent = A.KANA[A.deg(src[i].pitch) % 7]; sync(); }, up() { A.endKey(k); el.classList.remove('on'); sync(); } }); anims.push(() => el.classList.toggle('dimk', !src[i].classList.contains('in'))); }); return; }
  const ex = S().rows.filter(q => !A.INFO[q.id]); for (let i = 0; i < 4; i++) { const q = ex[i], el = h('button', 'rd key' + (q ? '' : ' none'), `<i class="o" style="width:60px;height:60px">${q ? ware('mug') : ''}</i><span>${q ? short(q) : i === ex.length ? '足すと入る' : '&nbsp;'}</span>`); box.appendChild(el); if (q) drag(el, { down() { el.classList.add('on'); A.tapHit(row(q.id), 'X'); sync(); }, up() { el.classList.remove('on'); } }); }
  for (const [id, c, n, z] of [['kick', 'X', 'キック', 76], ['snare', 'X', 'スネア', 68], ['hat', 'H', 'ハイハット 短', 54], ['hat', 'O', 'ハイハット 長', 62]]) { const el = h('button', 'rd key', `<i class="o" style="width:${z}px;height:${z}px">${ware(id)}</i><span>${n}</span>`); box.appendChild(el); drag(el, { down() { el.classList.add('on'); A.tapHit(row(id), c); sync(); }, up() { el.classList.remove('on'); } }); }
}
// なぞって決める四角
function card(box, id, get, set, o = {}) {
  const el = h('div', 'cd', `<b>${SAY[id][0]}</b><em></em><canvas class="pic"></canvas><span class="bar"><i></i></span>`), cv = $('canvas', el), knob = $('.bar i', el), num = $('em', el); el.dataset.card = id; box.appendChild(el);
  drag(el, { down() { A.remember(); el.classList.add('on'); say(id, null, true); return { p: get() }; }, move(e, dx, dy, st) { set(clamp(st.p - dy / 125, 0, 1)); sync(); }, up() { el.classList.remove('on'); saying = performance.now() + 1500; if (o.end) o.end(); } });
  anims.push(f => { const p = get(); knob.style.top = (1 - p) * 100 + '%'; num.textContent = o.num ? o.num(p) : Math.round(p * 100); draw(cv, id === 'side' ? 'side' : id, { ...f, p }); });
}
function mixTool() { const box = h('div', 'cards'), r = () => row(sel); toolBox.appendChild(box); card(box, 'vol', () => r().vol / 2, v => { r().vol = v * 2; A.applyRow(r()); }); card(box, 'filter', () => r().x, v => { r().x = v; A.applyRow(r()); }, { num: p => p > .97 ? '全開' : Math.round(p * 100) }); card(box, 'reverb', () => r().y, v => { r().y = v; A.applyRow(r()); }); }
let roomT = 0;
// 録音：押している間は赤くなって波が出る。離したら、上のトラックに入れる
function recTool() {
  const tray = $('.tray'); tray.classList.toggle('live', recState === 'live'); D.querySelectorAll('.tk, .cho .add').forEach(x => x.classList.toggle('ask', recState === 'got'));
  if (recState === 'live') { const box = h('div', 'recbox', '<canvas></canvas>'), cv = $('canvas', box); toolBox.appendChild(box); const lv = []; anims.push(o => { const n = performance.now(); lv.push(Math.abs(Math.sin(n * .004) * Math.sin(n * .013)) ** 1.500 * .9 + .08); if (lv.length > 46) lv.shift(); const g = window.PICS.pen(cv), H = 100 * cv.clientHeight / cv.clientWidth; g.strokeStyle = '#fff'; lv.forEach((v, i) => window.PICS.line(g, [[4 + i * 2, H / 2 - v * H * .44], [4 + i * 2, H / 2 + v * H * .44]], 1.150)); }); return; }
  const box = h('div', 'got', `<div class="wv"><b>録れた音</b><canvas></canvas></div><div class="how"><button class="on">そのまま<small>録ったままの音</small></button><button>ボコーダー<small>声が、和音で歌う</small></button><button>チョップ<small>細かく切って、並べかえる</small></button></div>`), cv = $('canvas', box); toolBox.appendChild(box); anims.push(o => { const g = window.PICS.pen(cv), H = 100 * cv.clientHeight / cv.clientWidth; g.strokeStyle = o.c; for (let i = 0; i < 30; i++) { const v = Math.exp(-i * .11) * (.55 + .45 * Math.abs(Math.sin(i * 2.300))); window.PICS.line(g, [[4 + i * 3.150, H / 2 - v * H * .42], [4 + i * 3.150, H / 2 + v * H * .42]], 1.900); } });
}
function grooveTool() {
  const box = h('div', 'cards two'), F = A.FULL; toolBox.appendChild(box); card(box, 'tempo', () => (S().bpm - 60) / 140, v => { A.setTempo(Math.round(60 + v * 140)); $('.bpm b').textContent = S().bpm; }); card(box, 'swing', () => S().sw / F.sw, v => { S().sw = v * F.sw; }); card(box, 'side', () => S().duck / F.duck, v => { S().duck = v * F.duck; }); card(box, 'amb', () => S().wide, v => { S().wide = v; A.setWide(); clearTimeout(roomT); roomT = setTimeout(A.makeRoom, 160); });
  const sw = h('div', 'sws'); toolBox.appendChild(sw); for (const [id, get, flip] of [['thick', () => !!S().thick, () => { S().thick = S().thick ? 0 : .55; A.applyRow(row('lead')); }], ['fill', () => S().fill, () => { S().fill = !S().fill; }]]) { const b = h('button', 'swt', `${SAY[id][0]}<span class="tog${get() ? ' on' : ''}"></span>`); tap(b, () => { A.remember(); flip(); $('.tog', b).classList.toggle('on', get()); say(id); sync(); }); sw.appendChild(b); }
}
async function setSnd(id, snd) { await A.loadSnd(snd, id); const r = row(id); if (!r) return; A.remember(); A.fitCells(r, snd); r.snd = snd; A.applyRow(r); A.drawRow(r); A.sample(r); sync(); }
function toneTool() {
  const r = row(sel), c = { lead: 'lead', bass: 'bass', kick: 'K', snare: 'S', hat: 'H' }[sel], box = h('div', 'paper'), sh = h('div', 'shelf2'); box.appendChild(sh); toolBox.appendChild(box); const add = (snd, name, col) => { const on = r.snd.song === snd.song && r.snd.card === snd.card && r.snd.perc === snd.perc, b = h('button', 'mg' + (on ? ' on' : ''), `<i style="color:${col};display:contents"></i>${ware('mug').replace('<svg', `<svg style="color:${col}"`)}<span>${name}</span>`); b.dataset.snd = snd.song || snd.card || snd.perc; tap(b, async () => { sh.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); say('tone', `${name}の${short(r)}に替えた`); await setSnd(sel, snd); }); sh.appendChild(b); };
  for (const k of A.cardsNew()) add({ card: k.id }, k.name, GLAZE.mine); const ks = [...A.KITS].sort((a, b) => (b.id === S().song) - (a.id === S().song)); for (const k of ks) add({ song: k.id, c }, k.name, GLAZE[k.id]);
}
function patTool() {
  const r = row(sel), tone = A.isTone(r), box = h('div', 'paper'), g = h('div', 'pats'); box.appendChild(g); toolBox.appendChild(box); const cur = () => tone ? JSON.stringify(row(sel).notes.map(n => [n.pos, n.m]).sort()) : row(sel).cells.join(''), list = [], hat = sel === 'hat', putc = c => hat ? c.replace(/X/g, 'H').replace(/x/g, 'h') : c.replace(/[HO]/g, 'X').replace(/h/g, 'x');
  if (tone) for (const k of A.KITS) { const raw = A.read(k[sel]).map(n => ({ ...n, m: A.fit(n.m, k.ch[0], S().ch[0], 'follow', true) })); list.push([k.name, A.nearLead(r) ? A.settle(raw, S().ch[0], 'near') : raw]); } else for (const [n, c] of [...A.BEATS, ...A.KITS.map(k => [k.name, k[sel]])]) list.push([n, [...putc(c)]]);
  for (const [n, v] of list) { const cs = tone ? A.noteCells(v) : v, key = tone ? JSON.stringify(v.map(q => [q.pos, q.m]).sort()) : v.join(''), b = h('button', 'pt' + (key === cur() ? ' on' : ''), `${n}<span class="mn">${cs.map(c => `<i class="${c === '.' ? '' : c === 'x' || c === 'h' ? 'w' : 'x'}"></i>`).join('')}</span>`); tap(b, () => { A.remember(); const q = row(sel); if (tone) q.notes = v.map(x => ({ ...x })); else q.cells = [...v]; g.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); say('pattern', `「${n}」の並びに替えた`); sync(); }); g.appendChild(b); }
}
function chordTool() { const a = h('div', 'chs'), b = h('div', 'fls'), set = async ch => { await A.setChords(ch, h('i')); drawSong(); drawTool(); say('chord', '気分が変わった。|メロディもついてくる'); }; toolBox.append(a, b); for (const c in A.CHORD) { const x = h('button', S().ch[chAt] === c ? 'on' : '', `${c}<small>${A.CHORD[c][1]}</small>`); tap(x, () => set(S().ch.map((q, i) => i === chAt ? c : q))); a.appendChild(x); } for (const [f, n] of A.FLOW) { const x = h('button', f.join() === S().ch.join() ? 'on' : '', `${f.join('  ')}<small>${n}</small>`); tap(x, () => set(f)); b.appendChild(x); } }

// ---- 動く絵：聞こえている音に合わせて、毎コマ描き直す
const where = () => { if (!A.playing) return null; const t = A.ctx.currentTime - A.outLate(); return A.fx.mode ? A.fx.at ? A.heard(A.fx.at - A.outLate()) : null : A.heard(t); };
let going = false, step = -1, hits = {}, prev = performance.now(), sea = 0, bubbles = Array.from({ length: 12 }, (_, i) => [((i * 37) % 100) / 100, i / 12, 1.5 + i % 4]);
function frame(now) {
  const dt = Math.min(.05, (now - prev) / 1000); prev = now; const p = where(), pos = p ? p.pos : -1, st = p ? Math.floor(p.pos) % 16 : -1, t = p ? p.bar * 4 + p.pos / 4 : now / 1000 * 1.6, c = getComputedStyle(root).getPropertyValue('--k').trim();
  if (st !== step) { step = st; D.querySelectorAll('#ui .cl.now').forEach(x => x.classList.remove('now')); if (st >= 0) { D.querySelectorAll(`#ui .cs .cl:nth-child(${st + 1})`).forEach(x => x.classList.add('now')); const quiet = A.fx.drums || A.fx.rub; for (const r of S().rows) { if (!r.on || quiet && A.isTone(r)) continue; if (A.isTone(r) ? r.notes.some(n => n.pos === st) : r.cells[st] !== '.') { hits[r.id] = now; const w = $(`.tk[data-id=${r.id}] .who`); if (w) { w.classList.add('hit'); setTimeout(() => w.classList.remove('hit'), 110); } } } } [...$('.cho').children].slice(1).forEach((b, i) => b.classList.toggle('now', !!p && i === p.bar % 4)); }
  const quiet = !!(A.fx.drums || A.fx.rub), sp = spot > now; D.querySelectorAll('#ui .tk').forEach(el => { const r = row(el.dataset.id); if (!r) return; el.classList.toggle('dim', quiet && A.isTone(r)); const cs = $('.cs', el), s = A.strips.get(r.id), d = s && A.playing ? s.duck.gain.value : 1; cs.style.opacity = !r.on || quiet && A.isTone(r) ? '' : sp && r.id !== sel ? .25 : A.isTone(r) ? (.42 + .58 * d).toFixed(2) : 1; const w = A.fx.wob; cs.style.transform = w && p ? `translateY(${(Math.sin(TAU * pos / A.WOB[w.i]) * 4.500).toFixed(1)}px)` : ''; });
  if (spot && spot < now) { spot = 0; for (const r of S().rows) A.strip(r).solo.gain.setTargetAtTime(1, A.ctx.currentTime, .05); }
  const T = A.fx.tape; turn += dt * 4.500 * (A.playing ? A.fx.mode === 'tape' || T ? (T && T.speed != null ? T.speed : 1) : 1 : 0); const hit = id => Math.max(0, 1 - (now - (hits[id] || 0)) / 240), f = { t, pos, c, hit: A.playing ? hit(WHOLE.has(tool) ? 'kick' : sel) : null }; for (const a of anims) a(f);
  veil(now, p, c, dt); if (going !== A.playing) { going = A.playing; $('.go').innerHTML = going ? ICON.stop : ICON.play; }
  if (saying && saying < now) idle(); requestAnimationFrame(frame);
}
// 効果を、曲の絵の上に重ねる
function veil(now, p, c, dt) {
  const cv = $('.veil'); if (!cv) return; const W = cv.clientWidth, H = cv.clientHeight, d = 2; if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d; } const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); const q = hold, on = id => q && q.id === id && !q.off;
  const want = A.fx.dive ? A.fx.dive.release ? .9 : .62 + .38 * (q && q.id === 'dive' ? q.p : 0) : 0; sea += (want - sea) * Math.min(1, dt * (want ? 9 : 5)); pic.style.filter = '';
  if (sea > .01) { const deep = A.fx.dive && q ? q.p : 0, top = H * (1 - sea) - 5; D.querySelectorAll('#ui .cs').forEach(x => { x.style.filter = `blur(${(sea * (.5 + deep * 1.3)).toFixed(2)}px)`; }); for (const [a, k, o] of [[.38, 0, 0], [.42 + deep * .18, 6, 2]]) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, top + k + Math.sin(x * .035 + now * .003 + o) * 4.500 * (sea > .97 ? .2 : 1)); g.lineTo(W, H); g.fill(); } g.fillStyle = '#fff'; for (const b of bubbles) { const y = H - ((b[1] + now * .00022) % 1) * (H - top); if (y > top + 6) { g.globalAlpha = .55; g.beginPath(); g.arc(b[0] * W + Math.sin(now * .003 + b[1] * 9) * 4, y, b[2], 0, TAU); g.fill(); } } g.globalAlpha = 1; } else D.querySelectorAll('#ui .cs').forEach(x => { if (x.style.filter) x.style.filter = ''; });
  const first = $('#ui .cs'), vb = cv.getBoundingClientRect(), fb = first.getBoundingClientRect(), gx = fb.left - vb.left, GW = fb.width, cw = GW / 16;
  if (on('stutter')) { const len = 4 / A.DIV[q.p], b = ((Math.floor(q.st) % 16) + 16) % 16 || 16, x0 = gx + Math.max(0, b - len) * cw, x1 = gx + b * cw; g.fillStyle = 'rgba(242,246,246,.74)'; g.fillRect(gx - 3, 0, x0 - gx + 3, H); g.fillRect(x1, 0, W - x1, H); g.strokeStyle = '#e0301e'; g.lineWidth = 3.500; g.beginPath(); g.roundRect(x0 - 1, 2, Math.max(8, x1 - x0 + 2), H - 4, 7); g.stroke(); }
  if (A.fx.rise) { const k = Math.min(1, A.fx.rise.n / 32), x = gx + GW * Math.max(.03, k), gr = g.createLinearGradient(gx, 0, x, 0); gr.addColorStop(0, 'rgba(224,48,30,.05)'); gr.addColorStop(1, 'rgba(224,48,30,.5)'); g.fillStyle = gr; g.beginPath(); g.moveTo(gx, H); g.lineTo(x, H * (1 - k)); g.lineTo(x, H); g.fill(); g.strokeStyle = '#e0301e'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(gx, H - 1); g.lineTo(x, H * (1 - k) + 2); g.stroke(); }
  if (A.fx.echo && q) { const base = (Math.floor(q.st) % 16 + 1) * cw, n = A.fx.echo.n; for (let i = 0; i < Math.min(n, 6); i++) { const a = Math.pow(.66, i) * .85, s = Math.pow(.86, i); g.fillStyle = '#e0301e'; g.globalAlpha = a; const x = gx + ((base + i * 3 * cw) % GW + GW) % GW; for (let y = 16; y < H; y += H / 6) { g.beginPath(); g.arc(x, y, 7.500 * s, 0, TAU); g.fill(); } } g.globalAlpha = 1; }
  if (on('tape')) { const s = A.fx.tape && A.fx.tape.speed != null ? A.fx.tape.speed : 1, txt = s > 1.02 ? s.toFixed(1) + '倍' : s > .98 ? '' : s > 0 ? s.toFixed(1) + '倍' : s ? '逆回転' : '停止'; g.fillStyle = 'rgba(224,48,30,.94)'; g.beginPath(); g.roundRect(W / 2 - 74, H / 2 - 27, 148, 54, 27); g.fill(); g.fillStyle = '#fff'; const tri = (x, dir) => { g.beginPath(); g.moveTo(x - 8 * dir, H / 2 - 11); g.lineTo(x + 9 * dir, H / 2); g.lineTo(x - 8 * dir, H / 2 + 11); g.fill(); }; const cx = txt ? W / 2 - 40 : W / 2; if (s === 0) { g.fillRect(cx - 9, H / 2 - 11, 7, 22); g.fillRect(cx + 3, H / 2 - 11, 7, 22); } else if (s < 0) { tri(cx - 9, -1); tri(cx + 8, -1); } else if (s > 1.02) { tri(cx - 8, 1); tri(cx + 9, 1); } else tri(cx, 1); g.font = '900 18px "Zen Kaku Gothic New"'; g.textBaseline = 'middle'; g.fillText(txt, W / 2 - 14, H / 2 + 1); }
}
tap($('.go'), () => { A.playing ? A.stop() : A.play(); }); tap($('.back'), async () => { await A.undo(); drawSong(); drawTool(); }); tap($('.bpm'), () => open('groove')); D.querySelectorAll('.nav [data-t]').forEach(b => tap(b, () => open(b.dataset.t)));
window.UI = { rec(x) { recState = x; tool = 'rec'; drawSong(); drawTool(); x === 'live' ? say('rec', '離すまで、|まわりの音を録っている', true) : say('got', null, true); }, open, pick, sync, drawSong, setHint(x) { hint = x; idle(); }, get tool() { return tool; }, get sel() { return sel; }, set chAt(v) { chAt = v; } };
A.select('lead'); drawSong(); drawTool(); requestAnimationFrame(frame);

// ---- 見本の動画用：指の代わり
const fin = h('div', 'finger'); root.appendChild(fin); let cur = null;
const pt = (x, y) => { fin.style.left = x + 'px'; fin.style.top = y + 'px'; }, ev = (t, el, x, y) => el.dispatchEvent(new PointerEvent(t, { pointerId: 77, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch' }));
const center = s => { const e = typeof s === 'string' ? $(s) : s, b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, e]; };
window.HAND = {
  async down(s, ox = 0, oy = 0) { const [x, y] = center(s); pt(x + ox, y + oy); fin.classList.add('dn'); await new Promise(r => setTimeout(r, 90)); const e = D.elementFromPoint(x + ox, y + oy); cur = { e, x: x + ox, y: y + oy }; ev('pointerdown', e, cur.x, cur.y); },
  async move(dx, dy, ms) { const x0 = cur.x, y0 = cur.y, t0 = performance.now(); for (;;) { const u = Math.min(1, (performance.now() - t0) / ms), k = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2; cur.x = x0 + dx * k; cur.y = y0 + dy * k; pt(cur.x, cur.y); ev('pointermove', cur.e, cur.x, cur.y); if (u >= 1) return; await new Promise(r => requestAnimationFrame(r)); } },
  up(click) { ev('pointerup', cur.e, cur.x, cur.y); if (click) { (cur.e.closest('button') || cur.e).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); } fin.classList.remove('dn'); cur = null; },
  async tap(s, ox, oy) { await this.down(s, ox, oy); await new Promise(r => setTimeout(r, 70)); this.up(true); },
};
})();
