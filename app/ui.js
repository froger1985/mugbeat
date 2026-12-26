// Mugbeat 本番版：画面。上＝曲の絵、下＝道具
// 形の決まり：丸＝押している間だけ ／ 四角＝なぞって決める、離しても残る ／ マグ＝音（色はどの曲の音か）
// 押すと、音・曲の絵・ひとこと（1行の説明）の3つが同時に返る
(() => {
'use strict';
const M = window.MUG, D = document, $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const { clamp, KITS, INFO, PERC, BEATS, CUTS, CHORD, FLOW, GROW, KANA, WOB, PERC_BEAT, FULL, row, isTone, isCut, nameOf, store } = M;
const { draw, ware, mug, logo, pen, refit, tall, line, RED } = window.PICS, TAU = Math.PI * 2;
const h = (t, c, html) => { const e = D.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const S = () => M.S;

// ===================== 色 =====================
const GLAZE = { mine: '#14327f', carnival: '#8a4a12', under: '#2c2d36', cut: '#0b5a66', mud: '#4d3a28', monster: '#47501c', piko: '#55317f', aqua: '#0d5247', aurora: '#1d5c80', mist: '#55646e', ghost: '#6d1f45', toy: '#97406a', hanabi: '#2b2673', denpa: '#1f46c4', deep: '#0b3350', dub: '#2f6b3c', step2: '#a8481f', rain: '#5b6f1e', candy: '#b0397c', dusk: '#6a3d7a', parade: '#8a6400' }, PERC_C = '#5a6873';
const glazeOf = s => GLAZE[s.mine ? 'mine' : s.song];
// 段の色：いまの曲の音なら曲の色、ほかの曲の音ならその曲の色、録った音は紺、足したリズムの音は灰
const colorOf = r => r.snd.song ? r.snd.song === S().song && !S().mine ? 'var(--k)' : GLAZE[r.snd.song] : r.snd.card ? GLAZE.mine : PERC_C;

// ===================== ひとことの文 =====================
// [名前, 何が起きるか]。| は、折り返してよい所
const SAY = {
  lead: ['メロディ', '歌うところ。|いちばん耳に残る音'], bass: ['ベース', '低い音で、|曲を下から支える'], kick: ['キック', '「ドン」。|曲の足どりを作る、|低いドラム'], snare: ['スネア', '「タン」。|手拍子のように鳴る|ドラム'], hat: ['ハイハット', '「チッチッ」。|細かくきざむシンバル'],
  dive: ['ローパス', '高い音が消えて、|水にもぐった音に。|下へ引くと深く'], tape: ['テープ', '曲の速さを|手で動かす。|右で早回し、|左で逆回転'], stutter: ['スタッター', '同じ所を、|細かくくり返す。|左右で細かさ'], scratch: ['スクラッチ', 'メロディを、|こすった声で歌う。|左右で細かさ'], rise: ['ビルドアップ', '押している間、|どんどん高まる。|離すと決まる'], drums: ['ドラムだけ', '押している間、|メロディとベースが|消える'], echo: ['ディレイ', '直前の音が、|やまびこになって|遠ざかる'], wobble: ['ワブル', '音がウォンウォン|ゆれる。|上へ動かすと細かく'],
  vol: ['音量', 'マグにそそぐように、|大きさを決める'], filter: ['フィルター', 'ふたをするほど、|こもった音に'], reverb: ['リバーブ', 'おふろ場やホールの|ように、|音が広がる'],
  tempo: ['テンポ', '曲の速さ。|1分間に打つ拍の数'], swing: ['スウィング', '2つ目の音を遅らせて、|はねたノリに'], side: ['サイドチェイン', 'キックが鳴るたびに、|ほかの音が|一瞬ひっこむ'], amb: ['アンビエンス', '曲ぜんぶの、|部屋の広さ'], thick: ['ハーモニー', 'メロディに、|別の高さを重ねて|厚くする'], fill: ['フィルイン', '8小節目だけ、|スネアが増えて|盛り上がる'],
  tone: ['音色', 'マグを選ぶと、|その音に替わる'], pattern: ['パターン', '音の並び方。|選んだあと、|マスで直せる'], chord: ['コード', '曲の気分を|決める和音。|4つで1まわり'], add: ['トラックを足す', 'マグを選ぶと、|音が1つ増える'],
};
const PER_SAY = { conga: '手でたたく、|細長いドラム', congah: 'コンガの、|高いほうの音', bell: '「カン」。|よく通る鐘', rim: '「カッ」。|スネアのふちを|たたく音', shaker: '「シャカシャカ」。|細かくふる楽器', tamb: '「シャン」。|明るくはじける', snap: '「パチン」。|指を鳴らす音', clap: '「パン」。|手をたたく音', tom: '「トン」。|丸い音のドラム', taiko: '「ドドン」。|重くひびく', crash: '「シャーン」。|区切りに鳴らすシンバル' };
const VOICE = [[null, 'そのまま', '録ったままの音'], ['robo', 'ボコーダー', '電子音の声になる'], ['sing', 'うたう', '言葉が、曲の高さで歌う'], ['don', '低く', 'うんと低くする'], ['tan', '短く', '短く、するどくする']], CHOP = ['チョップ', '細かく切って、並べかえる'];
const singSay = id => id === 'lead' ? 'メロディの1音ごとに、|言葉が1つずつ進む' : '話した感じのまま、|高さだけ曲に合う';
const about = r => r.id === 'hat' && S().mine ? '録った音で、|細かくきざむ' : SAY[r.id] ? SAY[r.id][1] : r.snd.perc ? PER_SAY[r.snd.perc] : r.snd.cut ? '細かく切った声。|数字が、かけらの番号' : r.snd.card ? '録った音。|ほかのトラックと|同じようにいじれる' : '';
// 何もしていないときの、その道具の使い方
const IDLE = {
  fx: () => '丸は、押している間だけ。|離すと元に戻る', pad: () => { const r = row(M.selected); return isCut(r) ? '数字は、声のかけら。|押すと鳴る' : isTone(r) ? '光る丸が、|いま合う音。|大きいほど低い' : 'たたくと鳴る。|大きいうつわほど、|低い音'; }, mix: () => '四角は、上下になぞる。|離しても残る', groove: () => '四角は、上下になぞる。|離しても残る',
  tone: () => SAY.tone[1], pattern: () => '並び方を選ぶ。|マスを押して直せる', chord: () => '曲の気分が変わる。|4つで1まわり', add: () => SAY.add[1], more: () => 'このトラックの整理', cards: () => '録った音は、|このiPhoneの中だけに|保存される',
};
// つぎに試すこと。まだやっていないものを、上から1つずつすすめる
const TIPS = [['play', '左上の ▶ を押すと、|曲が鳴る'], ['fx', '丸を押してみて。|押している間だけ効く'], ['mute', 'うつわを押すと、|伏せて休む'], ['pick', '横にのびたトラックを|押すと、|その音をいじれる'], ['tone', 'トラックを選んで|「音色」を押すと、|音が替わる'], ['mix', '「ミキサー」で、|音の大きさや|こもり方を変える'], ['pattern', 'トラックを選んで|「パターン」を押すと、|並びが替わる'], ['pad', '「パッド」で、|曲に合わせて|弾ける'], ['groove', '「グルーヴ」で、|速さやノリを変える'], ['chord', '上の箱（Am など）を|押すと、|曲の気分が変わる'], ['rec', '赤い丸を押している間、|まわりの音を録れる'], ['add', '「＋」を押すと、|トラックを足せる'], ['song', '曲の名前を押すと、|曲を替えたり残したり|できる']];
const done = new Set((() => { try { return JSON.parse(localStorage.getItem('mugbeat-tips')) || []; } catch (e) { return []; } })());
const did = k => { if (done.has(k)) return; done.add(k); try { localStorage.setItem('mugbeat-tips', JSON.stringify([...done])); } catch (e) {} };

// ===================== 画面の骨組み =====================
const ICON = {
  play: '<svg viewBox="0 0 20 20"><path d="M4 2l14 8-14 8z" fill="currentColor"/></svg>', home: '<svg class="home" viewBox="0 0 24 24"><path d="M5 4v6h6M5.6 10a8 8 0 1 1-1.2 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', stop: '<svg viewBox="0 0 20 20"><rect x="3" y="3" width="14" height="14" rx="2" fill="currentColor"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="M20 12H5M11 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  mic: '<svg viewBox="0 0 24 24"><rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/></svg>', drum: '<svg viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2.6"><ellipse cx="12" cy="8" rx="9" ry="3.5"/><path d="M3 8v8c0 1.9 4 3.5 9 3.5s9-1.6 9-3.5V8"/></g></svg>',
  pad: '<svg viewBox="0 0 26 24" fill="currentColor"><circle cx="7.5" cy="7" r="4.6"/><circle cx="19" cy="6.5" r="3.8"/><circle cx="7" cy="18" r="5.3"/><circle cx="19" cy="18" r="4.6"/></svg>', mix: '<svg viewBox="0 0 26 24" fill="currentColor"><g opacity=".4"><rect x="2" y="3" width="6" height="18" rx="3"/><rect x="10" y="3" width="6" height="18" rx="3"/><rect x="18" y="3" width="6" height="18" rx="3"/></g><rect x="2" y="12" width="6" height="9" rx="3"/><rect x="10" y="6" width="6" height="15" rx="3"/><rect x="18" y="15" width="6" height="6" rx="3"/></svg>',
  fx: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M2 12c2-9 4-9 6 0s4 9 6 0"/><path d="M17 5l1.5 4M24 6l-3 3.500M18 19l2-4M25 14.500l-3.500-.8"/></svg>', groove: '<svg viewBox="0 0 26 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 2.500h8l4 19H5z"/><path d="M12.500 17L21 5"/></svg>',
};
const app = $('#app'), go = $('.go'), songBtn = $('.song'), bpmBtn = $('.bpm'), cho = $('.cho'), pic = $('.pic'), tray = $('.tray'), sayBox = $('.say'), chip = $('.chip'), text = $('.say p'), side = $('.side'), box = $('.tool'), nav = $('.nav'), recBtn = $('.nav .rec'), theme = $('meta[name=theme-color]'), veil = h('canvas', 'veil'); veil.max = 2;                    // 広いので、少し粗く描く

go.innerHTML = ICON.play; $('.back').innerHTML = ICON.back; songBtn.innerHTML = ware('mug', 1) + '<b></b>'; recBtn.innerHTML = `<i>${ICON.mic}</i>`;
for (const [t, n] of [['pad', 'パッド'], ['mix', 'ミキサー'], ['fx', 'エフェクト'], ['groove', 'グルーヴ']]) $(`.nav [data-t=${t}]`).innerHTML = ICON[t] + n;

// 指の動き：押した所から先は、離すまで同じ物が受け取る。何本の指でも、物ごとに別々に動く
function drag(node, o) {
  let id = null, x0 = 0, y0 = 0, st = null; const free = () => { if (id == null) return; id = null; if (o.up) o.up(st); };
  node.addEventListener('pointerdown', e => { if (id != null || M.rec || e.button > 0) return; e.preventDefault(); id = e.pointerId; x0 = e.clientX; y0 = e.clientY; try { node.setPointerCapture(id); } catch (_) {} M.resume(); st = o.down(e, free); if (st === false) id = null; });
  node.addEventListener('pointermove', e => { if (e.pointerId === id && o.move) o.move(e.clientX - x0, e.clientY - y0, st, e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(t, e => { if (e.pointerId === id) free(); });
}
const tap = (node, f) => { if (node.tagName !== 'BUTTON') node.classList.add('scrub'); node.addEventListener('click', e => { if (M.rec) return; M.resume(); f(e); }); return node; };      // scrub：すばやく2回押しても効く物の印（nozoom.js が見る）
const btn = (cls, html, f) => tap(h('button', cls, html), f);
let guard = 0; app.addEventListener('click', e => { if (performance.now() < guard) { e.stopPropagation(); e.preventDefault(); } }, true);      // 録音の指を離したタップで、開いたばかりの道具を押さない

// ===================== どの道具を開いているか =====================
// WHOLE：曲ぜんぶに効く道具。全部の段が同じ大きさになる。それ以外は、選んだ段だけが大きくなる
const WHOLE = new Set(['fx', 'groove', 'chord', 'add', 'rec', 'cards', 'got', 'move']);
let tool = 'fx', last = 'pad', chAt = -1, card = null;                    // last：段を選んだときに開く道具、card：使い道をえらんでいる録った音
const big = id => id === M.selected && !WHOLE.has(tool), asking = () => tool === 'got' || tool === 'move';
function open(t) {
  if (S().grow && !['grow', 'chord', 'rec'].includes(t)) t = 'grow';
  M.letGo(); M.endAll(); M.endTry(); if (t !== 'chord') { chAt = -1; M.endChords(); } if (M.tapMode && t !== 'pad' && t !== 'grow') M.setTap(false); if (t !== 'got') card = null;
  if (t === 'pad' || t === 'mix') last = t; tool = t; layout(); drawChords(); drawTool(); if (['tone', 'pattern', 'mix', 'groove', 'pad'].includes(t)) did(t);
}

// ===================== ひとこと =====================
const wbr = s => s.replace(/\|/g, '<wbr>');
let sayEnd = 0, tipped = false, calm = 0;                                          // sayEnd：いつまで出すか、calm：最後にさわった時刻
function chipOf() {
  const r = row(M.selected); if (tool === 'rec') return 'マイク'; if (tool === 'got') return ware('mug', 1) + esc(card ? card.name : ''); if (tool === 'cards') return ware('mug', 1) + '録った音'; if (tool === 'grow') return S().grow + '／' + GROW.length; if (WHOLE.has(tool) && tool !== 'move') return '曲ぜんぶ'; return ware(r.id, 1) + esc(nameOf(r));
}
function note(name, body, o = {}) { sayBox.className = 'say act'; chip.innerHTML = o.chip || chipOf(); text.innerHTML = (name ? `<b>${esc(name)}</b>` : '') + wbr(body); sayEnd = o.keep ? Infinity : performance.now() + (o.ms || 3200); tipped = false; }
const say = (id, body, o) => note(SAY[id][0], body || SAY[id][1], o);
function idle() {
  sayEnd = 0; tipped = false; sayBox.className = 'say'; chip.innerHTML = chipOf(); const own = { grow: growSay, got: gotSay, rec: recSay }[tool]; if (own) { own(); return; }
  if (!M.playing && !done.has('play')) { tip(); return; } const f = IDLE[tool]; text.innerHTML = f ? wbr(f()) : '';
}
function tip() { const t = TIPS.find(([k]) => !done.has(k) && !(k === 'add' && M.isFull())); tipped = true; if (!t || S().grow) return; sayBox.className = 'say try'; chip.innerHTML = chipOf(); text.innerHTML = `<b>${t[0] === 'play' ? 'はじめに' : 'つぎに'}</b>${wbr(t[1])}`; }
D.addEventListener('pointerdown', () => { calm = performance.now(); if (tipped && !sayEnd && done.has('play')) idle(); }, true);
let toastId = 0;
function toast(m, ms = 1800) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastId); toastId = setTimeout(() => t.classList.remove('show'), ms); }

// ===================== 上：曲の絵 =====================
const rows = new Map();                                                          // 段ごとの部品
let glazed = '';                                                                 // いま塗ってある色
function drawTop() { $('b', songBtn).textContent = M.songName(); songBtn.classList.toggle('wait', !!M.pending); $('b', bpmBtn).textContent = S().bpm; const k = glazeOf(S()); if (k !== glazed) { glazed = k; D.documentElement.style.setProperty('--k', k); } if (M.begun && theme.content !== k) theme.content = k; }
function drawChords() {
  cho.innerHTML = ''; cho.classList.toggle('hidden', !!S().grow && S().grow < 3); cho.classList.toggle('growing', !!S().grow);
  const add = btn('add', '＋' + ware('mug', 1), () => { if (tool === 'got' || tool === 'move') { assign('new'); return; } did('add'); if (M.isFull()) { toast(M.FULL_SAY); return; } open('add'); say('add'); }); add.setAttribute('aria-label', 'トラックを足す'); add.classList.toggle('ask', asking() && !M.isFull()); cho.appendChild(add);
  S().ch.forEach((c, i) => { const b = btn(tool === 'chord' && i === chAt ? 'edit' : '', `${c}<small>${CHORD[c]}</small>`, () => { if (asking()) return; did('chord'); if (tool === 'chord' && chAt === i && S().grow) { open('grow'); return; } M.beginChords(); chAt = i; open('chord'); note(`${i + 1}小節目のコード`, '曲の気分を決める和音'); }); if (i === barAt % 4) b.classList.add('now'); cho.appendChild(b); });
}
function drawSong() {
  pic.replaceChildren(); rows.clear(); drawTop(); const s = S();
  s.rows.forEach((r, i) => {
    const id = r.id, ghost = !!s.grow && i >= s.grow, el = h('div', 'tk' + (ghost ? ' ghost' : ''), `<button class="who">${ware(id)}<span></span><small></small></button><div class="right"><div class="edit"></div><div class="cs">${'<div class="cl"></div>'.repeat(16)}</div></div>`); el.dataset.id = id;
    const q = { el, who: $('.who', el), ware: $('.ware', el), name: $('.who span', el), src: $('.who small', el), right: $('.right', el), cs: $('.cs', el), cl: $$('.cl', el), key: '', o: null, fill: false };
    if (!ghost) {
      // うつわを押す＝伏せて休む・戻す。すぐ効くように、指が触れたときに変える（段が上下に動くときは、動かす指とまちがえないように、離したとき）
      const flip = () => { did('mute'); const on = M.flipRow(id); note(on ? '鳴る' : '休み', on ? 'うつわを|戻した' : 'もう一度押すと|戻る', { chip: ware(id, 1) + esc(nameOf(row(id))) }); };
      q.who.addEventListener('pointerdown', e => { if (asking() || moves || M.rec || e.button > 0) return; M.resume(); flip(); }); tap(q.who, () => { if (asking()) assign(id); else if (moves) flip(); }); tap(q.right, () => { if (asking()) assign(id); else if (!big(id)) pick(id); }); edit(q.cs, id);
      const e = $('.edit', el); for (const [t, n, icon] of [['tone', '音色', ware('mug', 1)], ['pattern', 'パターン', `<span class="grid9">${[1, 0, 0, 1, 0, 1, 1, 0].map(x => `<i${x ? ' class="x"' : ''}></i>`).join('')}</span>`]]) { const b = btn('', icon + n, () => { open(t); say(t); }); b.dataset.t = t; e.appendChild(b); } const m = btn('dots', '…', () => open('more')); m.dataset.t = 'more'; m.setAttribute('aria-label', 'このトラックの整理'); e.appendChild(m);
    } else tap(el, () => note('まだ', '「つぎを足す」で、|ここに増える'));
    rows.set(id, q); pic.appendChild(el);
  });
  pic.appendChild(veil); refit(veil); stepAt = -1; layout(); drawChords();
}
// 段の大きさと印を、開いている道具に合わせる
function layout() {
  const whole = WHOLE.has(tool), best = tool === 'got' && card && !card.cut && !card.fx ? card.inst : null; pic.classList.toggle('all', whole); pic.classList.toggle('many', rows.size > 5); pic.classList.toggle('ask', asking());
  for (const [id, q] of rows) { q.el.classList.toggle('sel', big(id)); q.el.classList.remove('born'); q.el.classList.toggle('best', id === best); q.el.classList.toggle('no', tool === 'got' && !!card && (!!card.cut || card.fx === 'sing' && id === 'bass') || tool === 'move' && (id === M.selected || !INFO[id])); $$('.edit [data-t]', q.el).forEach(b => b.classList.toggle('on', b.dataset.t === tool)); }
  geo = null; drawRows(); refit(veil); centerEnd = performance.now() + 280; center();
}
// 選んだ段が真ん中に来るように動かす。段が大きくなりきるまで追いかける
let centerEnd = 0;
function center() { const q = !WHOLE.has(tool) && rows.get(M.selected); if (q) pic.scrollTop = q.el.offsetTop - (pic.clientHeight - q.el.offsetHeight) / 2; edge(); }
// 段が入りきらないときだけ、上下に動く。続きがある側を、うすくして知らせる
let moves = false;                                                               // 段が上下に動く状態か
function edge() { const m = pic.scrollHeight - pic.clientHeight, w = WHOLE.has(tool), up = !w && pic.scrollTop > 3, dn = !w && m - pic.scrollTop > 3; moves = !w && m > 3; pic.classList.toggle('fade', up || dn); pic.style.setProperty('--up', up ? '16px' : '0px'); pic.style.setProperty('--dn', dn ? '16px' : '0px'); }
pic.addEventListener('scroll', edge, { passive: true });
const drawRows = () => S().rows.forEach(drawRow);
function drawRow(r) {
  const q = rows.get(r.id); if (!q) return; const s = S(), wide = big(r.id), key = JSON.stringify([r, s.thick, s.sw, s.ch[0], s.song, s.mine, wide, q.fill]); if (q.key === key) return; q.key = key;
  q.el.style.setProperty('--c', colorOf(r)); q.el.classList.toggle('off', !r.on); q.who.setAttribute('aria-label', nameOf(r) + (r.on ? '（押すと休む）' : '（押すと鳴る）')); q.name.textContent = nameOf(r); q.src.innerHTML = esc(M.sourceOf(r)).replace(/・/g, '<wbr>・');
  const mu = r.x > .97 ? 0 : 1 - r.x, v = clamp(r.vol, 0, 2), out = Array.from({ length: 16 }, () => []), put = (i, b, H, cls, txt) => { if (out[i]) out[i].push(`<i class="nt ${cls || ''}" style="bottom:${b.toFixed(1)}%;height:${H.toFixed(1)}%">${txt || ''}</i>`); };
  q.cs.style.setProperty('--cols', `repeat(8, ${1 + s.sw}fr ${1 - s.sw}fr)`); q.cs.style.setProperty('--rev', r.y.toFixed(3)); q.cs.style.setProperty('--mu', mu.toFixed(3)); q.cs.classList.toggle('mu', !!mu);      // 大きさ＝音量、にじみ＝リバーブ、ぼやけ＝フィルター
  if (isTone(r)) {
    const ds = r.notes.map(n => M.deg(n.m)); let hi = Math.max(...ds, -99), lo = Math.min(...ds, 199); if (!ds.length) hi = lo = 0; if (hi - lo < 5) { const m = (hi + lo) / 2; hi = Math.ceil(m + 2.5); lo = Math.floor(m - 2.5); }
    const H = (wide ? 27 : 38) * (.4 + .6 * Math.min(v, 1.5)), at = d => clamp((d - lo) / Math.max(1, hi - lo), 0, 1) * (100 - H);
    for (let i = 0; i < 16; i++) {
      const n = r.notes.find(x => x.pos === i) || r.notes.find(x => i > x.pos && i < x.pos + Math.round(x.len)); if (!n) continue; const head = n.pos === i;
      if (r.id === 'lead' && s.thick && n.len >= 1) for (const u of M.under(n.m, s.ch[0])) put(i, at(M.deg(u)), H * .5, 'gh'); put(i, at(M.deg(n.m)), H, head ? '' : 't', head && wide ? KANA[M.deg(n.m) % 7] : '');
    }
  } else if (isCut(r)) { const m = M.countOf(r), H = wide ? 34 : 44; r.cells.forEach((c, i) => { if (c === '.') return; const k = +M.wrap(c, m); put(i, (k - 1) / Math.max(1, m - 1) * (100 - H), H, '', wide ? k : ''); }); }
  else r.cells.forEach((c, i) => { if (c !== '.') put(i, 0, clamp((c === 'x' || c === 'h' ? 38 : c === 'O' ? 92 : 74) * (.25 + .75 * v), 6, 100), c === 'O' ? 'long' : ''); });
  if (q.fill) { const f = M.fillOf(); for (let i = 0; i < 16; i++) if (r.cells[i] === '.' && f[i] && f[i] !== '.') put(i, 0, 40, 'gh'); }                  // 8小節目のフィルイン
  q.cl.forEach((c, i) => { const x = out[i].join(''); if (c.h0 !== x) { c.h0 = x; c.innerHTML = x; } });
}

// マス（大きくなった段だけ）：押すと置く・消す。上下で高さ・強さ・番号、左右で長さ（ドラムは続けて置く）
function edit(cs, id) {
  const LV = { h: '弱い', H: '強い', O: '長い', x: '弱い', X: '強い' }, at = e => { const b = cs.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 8, i = Math.floor(x), k = (1 + S().sw) / 2; return clamp(i * 2 + (x - i >= k ? 1 : 0), 0, 15); }; let bub = null;
  const show = (i, t) => { if (!bub) { bub = h('div', 'loupe'); cs.appendChild(bub); } bub.textContent = t; bub.style.left = clamp((i + .5) / 16, .06, .94) * 100 + '%'; }, hide = () => { if (bub) bub.remove(); bub = null; }, hitNow = (r, c) => { if (!M.playing) M.playHit(r, c); };
  drag(cs, {
    down(e) {
      if (!big(id)) return false; const r = row(id), i = at(e); M.remember();
      if (isCut(r)) { const m = M.countOf(r), was = r.cells[i]; let k = was === '.' ? 0 : +M.wrap(was, m); if (!k) { let j = 1; while (j < 16 && r.cells[(i - j + 16) % 16] === '.') j++; const b = r.cells[(i - j + 16) % 16]; k = b === '.' ? 1 : +M.wrap(b, m) % m + 1; r.cells[i] = String(k); } hitNow(r, String(k)); drawRow(r); show(i, k + '番'); return { i, k, m, fresh: was === '.' }; }
      if (!isTone(r)) { const L = id === 'hat' ? M.plainHat(r) ? ['h', 'H'] : ['h', 'H', 'O'] : ['x', 'X'], was = r.cells[i], v = was === '.' ? L[1] : was; r.cells[i] = v; hitNow(r, v); drawRow(r); show(i, LV[v]); return { i, v, L, fresh: was === '.' }; }
      let n = r.notes.find(x => x.pos === i) || r.notes.find(x => i > x.pos && i < x.pos + Math.round(x.len)); const fresh = !n;
      if (!n) { const near = [...r.notes].sort((a, b) => (i - a.pos + 16) % 16 - (i - b.pos + 16) % 16)[0] || M.read(M.kit(S().song)[id])[0]; n = { pos: i, m: near.m, len: 1, v: near.v, k: true }; r.notes.push(n); } M.hear(r, n); drawRow(r); show(n.pos, KANA[M.deg(n.m) % 7]); return { n, fresh, d: M.deg(n.m), len: Math.max(1, Math.round(n.len)) };
    },
    move(dx, dy, st, e) {
      const r = row(id); if (!r) return; if (!st.way) { if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) st.way = 'y'; else if (Math.abs(dx) > 11) st.way = 'x'; else return; }
      if (st.k) { const k = clamp(st.k + Math.round(-dy / 12), 1, st.m); if (String(k) !== r.cells[st.i]) { r.cells[st.i] = String(k); hitNow(r, String(k)); drawRow(r); show(st.i, k + '番'); } return; }
      if (st.v) { if (st.way === 'x') { const i = at(e); if (r.cells[i] !== st.v) { r.cells[i] = st.v; drawRow(r); } hide(); return; } const v = st.L[clamp(st.L.indexOf(st.v) - Math.round(dy / 20), 0, st.L.length - 1)]; if (v !== r.cells[st.i]) { r.cells[st.i] = v; hitNow(r, v); drawRow(r); show(st.i, LV[v]); } return; }
      if (st.way === 'y') { const m = M.undeg(st.d - Math.round(dy / 11)), low = id === 'bass' ? 24 : 48; if (m !== st.n.m && m >= low && m <= low + 43) { st.n.m = m; M.touch(st.n); M.hear(r, st.n); drawRow(r); show(st.n.pos, KANA[M.deg(m) % 7]); } return; }
      const next = Math.min(16, ...r.notes.filter(x => x.pos > st.n.pos).map(x => x.pos)), len = clamp(st.len + Math.round(dx / (cs.clientWidth / 16)), 1, next - st.n.pos); if (len !== st.n.len) { st.n.len = len; M.touch(st.n); drawRow(r); hide(); }
    },
    up(st) { hide(); const r = row(id); if (!r || st.fresh || st.way || !cs.isConnected) return; if (st.n) r.notes = r.notes.filter(x => x !== st.n); else r.cells[st.i] = '.'; drawRow(r); },
  });
}
// 段を選ぶ：大きくなり、少しの間、その音だけが前に出る
let spotEnd = 0;
function pick(id) {
  did('pick'); if (S().grow) { M.setTap(false); M.selected = id; open('grow'); return; }
  M.selected = id; open(WHOLE.has(tool) || tool === 'more' ? last : tool); const r = row(id); note('', about(r)); if (M.playing && r.on && !M.tapMode) { M.setSpot(id); spotEnd = performance.now() + 1900; }
}
const endSpot = () => { if (!spotEnd) return; spotEnd = 0; M.setSpot(null); };
D.addEventListener('pointerdown', endSpot, true);                               // 何かにさわったら、すぐ元に戻す

// ===================== 下：道具 =====================
let anims = [], built = null;                                                    // anims：動く絵
const anim = (cv, paint, hot, live) => { const a = { cv, paint, hot: hot || (() => false), live: !!live, dirty: true }; anims.push(a); return a; };      // hot：さわっている間（毎コマ描く）、live：鳴っている間ひとりでに動く（3コマに1回）。ほかは、変わったときだけ
const TOOL = {};
function drawTool() {
  box.innerHTML = ''; side.innerHTML = ''; anims = []; box.className = 'tool is-' + tool; tray.className = 'tray t-' + tool + (tool === 'rec' ? ' ' + recState : ''); app.classList.toggle('growing', !!S().grow);
  $$('[data-t]', nav).forEach(b => b.classList.toggle('on', b.dataset.t === tool)); recBtn.classList.toggle('on', ['rec', 'cards', 'got'].includes(tool)); TOOL[tool](); built = tool; idle();
}

// ---- 丸：エフェクト
const FXS = [['dive', 'd'], ['tape', 'lr'], ['stutter', 'lr'], ['scratch', 'lr'], ['rise', ''], ['drums', ''], ['echo', ''], ['wobble', 'u']], holds = new Map();
let turn = 0, disc = 0, rubAt = 0;                                              // turn：テープの回り、disc：レコードの回り、rubAt：こすっている所（秒）
const topHold = () => [...holds.values()].pop();
TOOL.fx = () => {
  const g = h('div', 'rounds'); box.appendChild(g); holds.clear();
  for (const [id, dir] of FXS) {
    const el = h('button', 'rd', `<i class="o"><canvas></canvas></i><span>${SAY[id][0]}</span>`), cv = $('canvas', el); el.dataset.fx = id; g.appendChild(el);
    drag(el, {
      down(e, free) {
        did('fx'); did('play'); el.classList.add('on'); g.classList.add('busy'); M.fx.held.set(id, free); M.fxDown(id); const p = M.here(), q = { id, p: id === 'stutter' || id === 'scratch' ? 1 : 0, st: p ? p.pos : 0, x0: e.clientX, left: clamp(e.clientX - 34, 70, 130), right: clamp(innerWidth - e.clientX - 38, 70, 200) }; holds.set(id, q); if (id === 'stutter') M.fxMove(id, 1); say(id, null, { keep: true, chip: '曲ぜんぶ' }); return q;
      },
      move(dx, dy, q) {
        let v = null; if (id === 'scratch') v = clamp(1 + Math.round(dx / 55), 0, 2); if (id === 'dive') v = clamp((dy - 5) / 105, 0, 1); if (id === 'wobble') v = clamp((-dy - 5) / 95, 0, 1); if (id === 'stutter') v = clamp(1 + Math.round(dx / 36), 0, 4); if (id === 'tape') v = dx > 6 ? Math.min(1, (dx - 6) / (q.right - 6)) : dx < -6 ? Math.max(-1, (dx + 6) / (q.left - 6)) : 0;
        if (v != null && v !== q.p) { q.p = v; M.fxMove(id, v); }
      },
      up() { M.fx.held.delete(id); el.classList.remove('on'); holds.delete(id); g.classList.toggle('busy', holds.size > 0); M.fxUp(id); if (id === 'scratch') disc = rubAt = 0; const o = topHold(); if (o) say(o.id, null, { keep: true, chip: '曲ぜんぶ' }); else sayEnd = performance.now() + 900; a.dirty = true; },
    });
    const a = anim(cv, o => { const q = holds.get(id), on = !!q || el.classList.contains('waiting'); draw(cv, id, { ...o, on, p: id === 'rise' ? M.fx.rise ? Math.min(1, M.fx.rise.n / 32) : 0 : q ? Math.abs(q.p) : 0, n: q ? q.p : 1, c: on ? '#fff' : o.c, dir, turn: id === 'scratch' ? disc : turn }); }, () => holds.has(id) || el.classList.contains('waiting'));
  }
};

// ---- 丸：パッド
let keys = [];                                                                   // 音程のあるパッド
const chNow = () => S().ch[Math.max(0, barAt) % 4];
function paintKeys() { const ch = chNow(); for (const k of keys) { const a = M.keyAt(k.home, ch); k.m = a.m; k.el.classList.toggle('dimk', !a.lit); if (!k.el.classList.contains('on')) k.o.textContent = a.name; } }
function padsInto(g) {
  const r = row(M.selected), id = r.id; keys = [];
  const round = (z, inner, label, down, up) => { const el = h('button', 'rd key', `<i class="o" style="--z:${z}">${inner}</i>${label ? `<span>${label}</span>` : ''}`); g.appendChild(el); let k = null; drag(el, { down() { did('play'); el.classList.add('on'); k = down(el); return {}; }, up() { el.classList.remove('on'); if (up) up(k); k = null; } }); return el; }, blank = t => g.appendChild(h('div', 'rd key none', `<i class="o" style="--z:60"></i>${t ? `<span>${t}</span>` : ''}`));
  if (isTone(r)) { const home = M.keysOf(r); for (const i of [4, 5, 6, 7, 0, 1, 2, 3]) { const k = { home: home[i], m: home[i] }; k.el = round(82 - i * 5.2, '', '', () => M.tapKey(row(id), k.m, chNow()), M.endKey); k.o = $('.o', k.el); keys.push(k); } paintKeys(); return; }
  if (isCut(r)) { const m = M.countOf(r); for (let i = 1; i <= 8; i++) if (i <= m) round(62, `<b>${i}</b>`, '', () => M.tapHit(row(id), String(i))); else blank(); return; }
  if (S().grow) { const [a, b] = id === 'hat' ? 'Hh' : 'Xx'; round(92, ware(id), '強く', () => M.tapHit(row(id), a)); round(72, ware(id), '弱く', () => M.tapHit(row(id), b)); return; }
  const ex = S().rows.filter(q => !INFO[q.id]); for (let i = 0; i < 3; i++) { const q = ex[i]; if (q) round(60, ware('mug'), esc(nameOf(q)), () => M.tapHit(row(q.id), isCut(q) ? '1' : 'X')); else blank(i === ex.length ? '足すと入る' : ''); } g.appendChild(h('div', 'rd'));
  const plain = M.plainHat(row('hat')), hat = M.rowName('hat'); for (const [k, c, n, z] of [['kick', 'X', M.rowName('kick'), 76], ['snare', 'X', M.rowName('snare'), 68], ['hat', 'H', hat + (plain ? ' 強く' : ' 短'), plain ? 62 : 54], ['hat', plain ? 'h' : 'O', hat + (plain ? ' 弱く' : ' 長'), plain ? 50 : 62]]) round(z, ware(k), n, () => M.tapHit(row(k), c));
}
// 打ち込み：ドラムの印。録音（赤い丸・マイク）とは、名前も形も色も別にする
function tapButton() { const b = btn('tapin' + (M.tapMode ? ' on' : ''), `${ICON.drum}<span>打ち込み</span><i></i>`, () => { const on = !M.tapMode; if (on && !M.playing) M.play(); M.setTap(on); }); b.setAttribute('aria-pressed', M.tapMode); return b; }
TOOL.pad = () => { const g = h('div', 'rounds pads' + (M.tapMode ? ' live' : '')); box.appendChild(g); padsInto(g); side.appendChild(tapButton()); };

// ---- 四角：なぞって決める。home：もとの位置。動かしてある間だけ、印と ↺ を出す。なぞらずにポンと押すと、その1つだけ、もとに戻る
function cardBox(g, id, get, set, o = {}) {
  const el = h('div', 'cd', `<b>${SAY[id][0]}</b><em></em><canvas></canvas>${ICON.home}<span class="bar"><u></u><i></i></span>`), cv = $('canvas', el), knob = $('.bar i', el), mark = $('.bar u', el), num = $('em', el); el.dataset.card = id; g.appendChild(el);
  const moved = () => Math.abs(get() - o.home()) >= .012, show = () => { const p = get(); knob.style.top = (1 - p) * 100 + '%'; num.textContent = o.num ? o.num(p) : Math.round(p * 100); mark.style.top = (1 - o.home()) * 100 + '%'; el.classList.toggle('moved', moved()); a.dirty = true; };
  const a = anim(cv, f => draw(cv, id, { ...f, p: get() }), () => el.classList.contains('on'), id !== 'amb'); a.show = show; show();
  drag(el, { down() { el.classList.add('on'); say(id, null, { keep: true }); if (o.down) o.down(); return { p: get(), y: null, t: performance.now() }; },
    move(dx, dy, st) { if (st.y == null) { if (Math.hypot(dx, dy) < 5) return; st.y = clamp(dy, -5, 5); } const v = clamp(st.p - (dy - st.y) / (box.clientHeight * .72), 0, 1); if (v === get()) return; if (!st.saved) { M.remember(); st.saved = true; } set(v); show(); },
    up(st) { if (st.y == null && performance.now() - st.t < 450 && moved()) { M.remember(); set(o.home()); show(); say(id, 'もとの値に|戻した'); } el.classList.remove('on'); a.dirty = true; sayEnd = performance.now() + 1500; } });
}
TOOL.mix = () => {
  const g = h('div', 'cards'), r = () => row(M.selected), put = k => v => { r()[k] = v; M.applyRow(r()); drawRow(r()); }, down = () => M.sample(r()); box.appendChild(g);
  cardBox(g, 'vol', () => r().vol / 2, v => { r().vol = v * 2; M.applyRow(r()); drawRow(r()); }, { down, home: () => (M.giftOf(r()) || [0, 0, 1])[2] / 2 }); cardBox(g, 'filter', () => r().x, put('x'), { down, home: () => 1, num: p => p > .97 ? '全開' : Math.round(p * 100) }); cardBox(g, 'reverb', () => r().y, put('y'), { down, home: () => 0 });
};
let roomId = 0;
TOOL.groove = () => {
  const g = h('div', 'cards two'), o = M.origin(), of = (k, f) => [() => S()[k] / FULL[k], v => { S()[k] = v * FULL[k]; if (f) f(); drawRows(); }, { home: () => o[k] / FULL[k] }]; box.appendChild(g);
  cardBox(g, 'tempo', () => (S().bpm - 60) / 140, v => { M.setTempo(Math.round(60 + v * 140)); drawTop(); }, { home: () => (o.bpm - 60) / 140 }); cardBox(g, 'swing', ...of('sw')); cardBox(g, 'side', ...of('duck')); cardBox(g, 'amb', ...of('wide', () => { M.setWide(); clearTimeout(roomId); roomId = setTimeout(M.makeRoom, 160); }));
  const w = h('div', 'sws'); box.appendChild(w); for (const [id, on, flip] of [['thick', () => !!S().thick, () => { S().thick = S().thick ? 0 : o.thick || .55; M.applyRow(row('lead')); M.sample(row('lead')); }], ['fill', () => S().fill, () => { S().fill = !S().fill; onBar(); }]]) { const b = btn('swt', `${SAY[id][0]}<span class="tog${on() ? ' on' : ''}"></span>`, () => { M.remember(); flip(); $('.tog', b).classList.toggle('on', on()); b.setAttribute('aria-pressed', on()); say(id); drawRows(); }); b.dataset.sw = id; b.setAttribute('aria-pressed', on()); w.appendChild(b); }
};

// ---- マグ：音
const same = (a, b) => a.song === b.song && a.card === b.card && a.perc === b.perc && a.c === b.c;
const mugBtn = (color, name, on, f) => { const b = btn('mg' + (on ? ' on' : ''), `<i style="color:${color}">${ware('mug')}</i><span>${esc(name)}</span>`, () => f(b)); return b; };
const songsFirst = () => [...KITS].sort((a, b) => (b.id === S().song) - (a.id === S().song));      // いまの曲を先頭に
function voiceSeg(now, cut, list, f) { const g = h('div', 'seg' + (list.length > 5 ? ' six' : '')); for (const [k, n] of list) { const on = k === 'cut' ? cut : k === null ? !now && !cut : now === k, b = btn(on ? 'on' : '', n, () => f(k, b)); b.dataset.v = k || 'raw'; g.appendChild(b); } return g; }
TOOL.tone = () => {
  const r = row(M.selected), id = r.id, tone = isTone(r), paper = h('div', 'paper'), sh = h('div', 'shelf'), c = { lead: 'lead', bass: 'bass', kick: 'K', snare: 'S', hat: 'H' }[id]; if (r.snd.card) box.classList.add('has');
  const use = async (b, snd, name) => { b.classList.add('wait'); const ok = await M.setSound(id, snd); b.classList.remove('wait'); if (!ok || tool !== 'tone' || M.selected !== id) return; const x = sh.scrollLeft; drawTool(); $('.shelf', box).scrollLeft = x; note('音色', r.snd.fx === 'sing' ? singSay(id) : `${esc(snd.fx === 'sing' ? 'そのままの音' : name)}に替えた`); };
  if (r.snd.card) {                                                             // 録った音のとき：声の変え方
    const list = [...VOICE.slice(0, id === 'bass' ? 2 : 3).map(v => [v[0], v[1]]), ...(!tone && (S().mine || M.shaped(r.snd)) ? VOICE.slice(3).map(v => [v[0], v[1]]) : []), ...(!INFO[id] ? [['cut', CHOP[0]]] : [])];
    box.appendChild(voiceSeg(r.snd.fx || null, !!r.snd.cut, list, (k, b) => { const s = r.snd, next = k === null ? M.voice(s.card) : k === 'cut' ? M.voice(s.card, s.fx === 'robo' ? s.fx : null, !s.cut) : M.voice(s.card, s.fx === k ? null : k, s.cut && k === 'robo'); use(b, next, k === null ? 'そのままの音' : k === 'cut' ? CHOP[0] : VOICE.find(v => v[0] === k)[1]); }));
  }
  const add = (snd, name, color) => { const b = mugBtn(color, name, r.snd.card ? snd.card === r.snd.card : same(r.snd, snd), b => use(b, snd, snd.song ? `「${name}」の${tone ? nameOf(r) : '音'}` : `「${name}」`)); b.dataset.snd = snd.song || snd.card || snd.perc; sh.appendChild(b); };
  for (const k of M.cardsNew()) add(M.voice(k.id, r.snd.card ? r.snd.fx : null, r.snd.card && r.snd.cut), k.name, GLAZE.mine); if (c) for (const k of songsFirst()) add({ song: k.id, c }, k.name, GLAZE[k.id]); if (!tone) for (const n in PERC) add({ perc: n }, PERC[n], PERC_C);
  paper.appendChild(sh); box.appendChild(paper); reveal(sh);
};
// 選んである物が見える所まで、横に送っておく
function reveal(sh) { const on = $('.on', sh); if (on) sh.scrollLeft = Math.max(0, on.offsetLeft - sh.offsetLeft - sh.clientWidth / 2 + on.offsetWidth / 2); }
const mini = cells => `<span class="mn">${cells.map(c => `<i class="${c === '.' ? '' : c === 'x' || c === 'h' ? 'w' : 'x'}"></i>`).join('')}</span>`;
const noteCells = ns => { const a = Array(16).fill('.'); ns.forEach(n => { for (let i = 0; i < Math.max(1, Math.round(n.len)); i++) if (n.pos + i < 16) a[n.pos + i] = i ? 'x' : 'X'; }); return a; };
TOOL.pattern = () => {
  const r = row(M.selected), id = r.id, tone = isTone(r), paper = h('div', 'paper'), g = h('div', 'pats'), list = [], seen = new Set(), hat = id === 'hat', keyOf = v => tone ? JSON.stringify(v.map(n => [n.pos, n.m]).sort()) : v.join('');
  if (tone) for (const k of songsFirst()) { const raw = M.read(k[id]).map(n => ({ ...n, m: M.fit(n.m, k.ch[0], S().ch[0], 'follow', true) })); list.push([k.name, M.nearLead(r) ? M.settle(raw, S().ch[0], 'near') : raw]); }
  else if (isCut(r)) CUTS.forEach(([n], i) => list.push([n, M.cutCells(r.snd, i)]));
  else { const put = c => hat ? c.replace(/X/g, 'H').replace(/x/g, 'h') : c.replace(/[HO]/g, 'X').replace(/h/g, 'x'); for (const [n, c] of [...(M.giftOf(r) ? [[M.kit(S().song).name, M.giftOf(r)[1]]] : INFO[id] && !S().mine ? [[M.kit(S().song).name, M.kit(S().song)[id]]] : []), ...BEATS, ...(INFO[id] ? songsFirst().map(k => [k.name, k[id]]) : [])]) { const v = put(c); if (seen.has(v) || !/[^.]/.test(v)) continue; seen.add(v); list.push([n, [...v]]); } }
  for (const [n, v] of list) { const b = btn('pt', `${esc(n)}${isCut(r) ? `<span class="mn num">${v.map(x => `<i class="${x === '.' ? '' : 'x'}">${x === '.' ? '' : x}</i>`).join('')}</span>` : mini(tone ? noteCells(v) : v)}`, () => { tone ? M.setNotes(id, v) : M.setCells(id, v); M.sample(row(id)); note('パターン', `「${esc(n)}」に|替えた`); }); b.key0 = keyOf(v); g.appendChild(b); }
  paper.appendChild(g); box.appendChild(paper); markPattern(); reveal(g);
};
const markPattern = () => { const r = row(M.selected), k = isTone(r) ? JSON.stringify(r.notes.map(n => [n.pos, n.m]).sort()) : r.cells.join(''); $$('.pt', box).forEach(b => b.classList.toggle('on', b.key0 === k)); };
TOOL.add = () => {
  const paper = h('div', 'paper'), sh = h('div', 'shelf'); const add = (snd, name, color, cells) => { const b = mugBtn(color, name, false, async b => { b.classList.add('wait'); const id = await M.addRow(snd, cells); b.classList.remove('wait'); if (!id) return; open('pattern'); note(name, 'を足した。|つぎは、並び方を選ぶ'); }); b.dataset.snd = snd.card || snd.perc; sh.appendChild(b); };
  for (const k of M.cardsNew()) add(M.voice(k.id), k.name, GLAZE.mine, [...'X...............']); for (const n in PERC) add({ perc: n }, PERC[n], PERC_C, [...PERC_BEAT[n]]); paper.appendChild(sh); box.appendChild(paper);
};
// ---- トラックの整理
TOOL.more = () => {
  const r = row(M.selected), id = r.id, g = h('div', 'menu'), add = (n, s, f, c) => g.appendChild(btn('mi ' + (c || ''), `<b>${n}</b><small>${s}</small>`, f)); box.appendChild(g);
  add('からっぽにする', 'マスを全部消して、はじめから置く', () => { M.clearRow(id); note(nameOf(r), 'を|からっぽにした。|マスを押すと置ける'); }); if (r.snd.card) add('ほかのトラックへ移す', 'この音を、別のトラックで鳴らす', () => open('move')); if (!INFO[id]) add('このトラックをなくす', '←で戻せる', () => { const n = nameOf(r); M.dropRow(id); open(last); note(n, 'を|なくした。|←で戻せる'); }, 'red');
};
TOOL.move = () => { const g = h('div', 'menu'); box.appendChild(g); g.appendChild(btn('mi', '<b>これで決まり</b><small>パッドにもどる</small>', () => open('pad'))); };
IDLE.move = () => '上のトラックを押すと、|そこへ移る';

// ---- 四角：コード
TOOL.chord = () => {
  const a = h('div', 'chs'), b = h('div', 'fls'), set = async (ch, one, el) => { el.classList.add('wait'); await M.setChords(ch, one); el.classList.remove('wait'); note('コード', '気分が変わった。|メロディもついてくる'); }; box.append(a, b);
  for (const c in CHORD) { const x = btn('', `${c}<small>${CHORD[c]}</small>`, () => set(S().ch.map((q, i) => i === chAt ? c : q), chAt, x)); x.dataset.c = c; a.appendChild(x); } for (const [f, n] of FLOW) { const x = btn('', `${f.join('  ')}<small>${n}</small>`, () => set(f, -1, x)); x.dataset.f = f.join(); b.appendChild(x); }
  if (S().grow) side.appendChild(btn('pill', 'もどる', () => open('grow'))); markChord();
};
const markChord = () => { $$('.chs button', box).forEach(b => b.classList.toggle('on', b.dataset.c === S().ch[chAt])); $$('.fls button', box).forEach(b => b.classList.toggle('on', b.dataset.f === S().ch.join())); };

// ---- 録音：押している間だけ。離すと「録れた音」になり、上のトラックを押すとその音になる
let recState = '', recBack = 'fx';
const barsOf = c => { if (c.bars) return c.bars; const n = 30, w = Math.max(1, Math.floor(c.data.length / n)), b = Array.from({ length: n }, (_, i) => { let p = 0; for (let k = i * w; k < Math.min(c.data.length, (i + 1) * w); k += 3) p = Math.max(p, Math.abs(c.data[k])); return p; }), m = Math.max(...b, 1e-6); return c.bars = b.map(v => v / m); };
const recSay = () => note('録音', recState === 'live' ? '離すまで、|まわりの音を録っている' : '準備中…', { keep: true, chip: 'マイク' });
function waveInto(node) {
  const cv = h('canvas', 'wavebig'); node.appendChild(cv); return anim(cv, () => { const g = pen(cv), R = M.rec; if (!g) return; const H = tall(cv), P = R && R.peaks || [], n = R && R.full || 94, w = 92 / n; g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < n; i++) { const v = P[i], x = 4 + (i + .5) * w; line(g, [[x, H / 2 - (v ? clamp(v * 1.6, .02, 1) * H * .44 : 0)], [x, H / 2 + (v ? clamp(v * 1.6, .02, 1) * H * .44 : .01)]], w * .62, v == null ? .35 : 1); } }, () => true);
}
TOOL.rec = () => { waveInto(box); };
// 1から作る途中の録音：押しているボタンを消すと、離したことが伝わらない。ボタンは残して、上に波を重ねる
let cover = null;
function coverUi(state) {
  if (state && !cover) { cover = h('div', 'cover'); tray.appendChild(cover); cover.a = waveInto(cover); } if (!state && cover) { const a = cover.a; anims = anims.filter(x => x !== a); cover.remove(); cover = null; }
  tray.classList.toggle('live', state === 'live'); state ? recSay() : idle();
}
TOOL.cards = () => {
  const cs = M.cardsNew(), paper = h('div', 'paper'), sh = h('div', 'shelf'); box.appendChild(paper); if (!cs.length) { paper.classList.add('empty'); paper.innerHTML = '<p>まだありません。<br>赤い丸を<b>押している間だけ</b>、<br>まわりの音を録音します</p>'; return; }
  for (const c of cs) { const b = mugBtn(GLAZE.mine, c.name, false, () => { c.fx = null; c.cut = false; openCard(c); }); b.dataset.snd = c.id; sh.appendChild(b); } paper.appendChild(sh);
};
function openCard(c) { card = c; open('got'); M.tryCard(c); }
const gotSay = () => note('どこで使う？', card && card.cut ? 'チョップは、|左上の「＋」で足す' : '上のトラックを押すと、|その音になる', { keep: true });
TOOL.got = () => {
  if (!card) return; const c = card, g = h('div', 'gots'), w = h('div', 'wv', `<b>${esc(c.name)}${ICON.play}</b><canvas></canvas>`), how = h('div', 'how'), cv = $('canvas', w); g.append(w, how); box.appendChild(g);
  tap(w, () => M.tryCard(c)); const del = btn('del', '消す', e => { e.stopPropagation(); if (S().rows.some(r => r.snd.card === c.id)) { toast('いま使っている音は消せません'); return; } const u = M.usedIn(c.id); if (u) { toast('「' + u + '」で使っているので消せません', 2600); return; } ask('「' + c.name + '」を消す？', '消すと、もとに戻せません。', [['やめる', closeAsk], ['消す', () => { SND.drop(c.id); closeAsk(); open('cards'); toast('消しました'); }, 'red']], true); }); w.appendChild(del);
  anim(cv, o => { const g = pen(cv); if (!g) return; const H = tall(cv); g.strokeStyle = o.c; barsOf(c).forEach((v, i) => line(g, [[4 + i * 3.17, H / 2 - Math.max(.02, v) * H * .42], [4 + i * 3.17, H / 2 + Math.max(.02, v) * H * .42]], 1.9)); });
  const put = async (b, f) => { f(); layout(); drawChords(); gotSay(); mark(); b.classList.add('wait'); await M.tryCard(c); b.classList.remove('wait'); mark(); layout(); }, mark = () => $$('button', how).forEach(b => b.classList.toggle('on', b.dataset.v === 'cut' ? !!c.cut : b.dataset.v === 'raw' ? !c.fx && !c.cut : c.fx === b.dataset.v));
  for (const [v, n, s] of [['raw', VOICE[0][1], VOICE[0][2]], ['robo', VOICE[1][1], VOICE[1][2]], ['sing', VOICE[2][1], VOICE[2][2]], ['cut', ...CHOP]]) { const b = btn('', `${n}<small>${s}</small>`, () => put(b, () => { if (v === 'raw') { c.fx = null; c.cut = false; } else if (v === 'robo') c.fx = c.fx === 'robo' ? null : 'robo'; else if (v === 'sing') { c.fx = c.fx === 'sing' ? null : 'sing'; c.cut = false; } else { c.cut = !c.cut; if (c.fx === 'sing') c.fx = null; } })); b.dataset.v = v; how.appendChild(b); } mark();
};
// 録れた音・移す音の、行き先を選んだ
let busy = false;
async function assign(to) {
  if (busy) return; busy = true;
  try {
    if (tool === 'move') { if (to === M.selected || !INFO[to === 'new' ? M.selected : to]) return; const id = await M.moveTo(M.selected, to); if (!id) return; note(nameOf(row(id)), 'に移した。|別のトラックを押すと、|そちらへ', { keep: true }); return; }
    const c = card; if (!c) return;
    if (to === 'new') { const id = await M.addRow(M.voice(c.id, c.fx, c.cut), c.cut ? M.cutCells({ card: c.id }) : [...'X...............']); if (!id) return; open('pattern'); note(c.name, 'を足した。|つぎは、並び方を選ぶ'); return; }
    if (c.cut) { toast('チョップは、「＋」で足すトラックに入ります'); return; } if (c.fx === 'sing' && to === 'bass') { toast('「うたう」は、ベースのほかで使えます'); return; }
    const g = S().mine && M.growOf(to); if (!await M.setSound(to, M.voice(c.id, c.fx || (g ? g.fx : null)))) return; M.selected = to; open('pad'); note(nameOf(row(to)), `「${esc(c.name)}」の音になった`);
  } finally { busy = false; }
}
function recUi(state, why) {
  recState = state; $$('.recb').forEach(b => { b.classList.toggle('on', !!state); b.classList.toggle('live', state === 'live'); }); recBtn.classList.toggle('live', state === 'live'); takeSay();
  if (state) { if (state === 'wait' && tool !== 'rec') recBack = tool; if (M.begun && $('#take').classList.contains('hidden')) { if (S().grow) { coverUi(state); return; } tool = 'rec'; layout(); drawTool(); } return; }
  if (cover) { coverUi(''); return; } guard = performance.now() + 400; if (tool === 'rec') { open(recBack === 'got' || recBack === 'move' ? 'cards' : recBack); if (why === 'early') note('もう一度', '押している間だけ、|録音する'); }
}
// いちばん下の赤い丸：押し続けると録音、ちょんと押すと、録った音の一覧
let holdId = 0;
recBtn.addEventListener('pointerdown', e => { if (e.button > 0 || M.rec) return; e.preventDefault(); try { recBtn.setPointerCapture(e.pointerId); } catch (_) {} M.resume(); recBtn.classList.add('press'); clearTimeout(holdId); holdId = setTimeout(() => { holdId = 0; did('rec'); M.startRec(c => openCard(c)); }, 180); });
for (const t of ['pointerup', 'pointercancel']) recBtn.addEventListener(t, () => { recBtn.classList.remove('press'); if (holdId) { clearTimeout(holdId); holdId = 0; if (t === 'pointerup') open('cards'); } else M.stopRec(); });
recBtn.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
// 押している間だけ録音するボタン（1から作るとき）。押している間は、このボタンを作り直さない（離したことが伝わらなくなる）
function recHold(b, f) { b.addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (_) {} M.startRec(f); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, M.stopRec); b.addEventListener('touchend', e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); }

// ===================== 1から作る =====================
const takeSay = () => { $('#takeNote').textContent = !M.rec ? '押している間だけ録音します' : M.rec.st ? '録音中。いま、たたいて！' : '準備中…'; };
function openTake() { if (M.rec) return; if (M.playing) M.stop(); closeSheet(); takeSay(); $('#take').classList.remove('hidden'); theme.content = GLAZE.mine; }
function growSay() {
  const g = M.growOf(M.selected), n = S().grow, r = row(g.id), base = row('hat').snd.card, name = M.rowName(g.id), newest = GROW[n - 1].id === g.id, all = n === GROW.length && S().rows.every(x => x.snd.card === base); chip.innerHTML = n + '／' + GROW.length;
  text.innerHTML = M.tapMode ? `<b>${name}</b>${wbr('曲に合わせて、|下をたたく')}` : `<b>${!newest ? name : n === 1 ? 'リズムになった' : name + 'を足した'}</b>` + wbr(newest && all ? '全部、|はじめに録った音で|できている' : r.snd.card === base ? g.how : `「${esc(M.cardName(r))}」を、|` + g.how);
}
TOOL.grow = () => {
  const g = M.growOf(M.selected), n = S().grow, steps = h('div', 'steps', GROW.map((x, i) => `<i class="${i < n ? 'd' : ''}"></i>`).join('')); box.appendChild(steps);
  if (M.tapMode) { const p = h('div', 'rounds pads live' + (isTone(row(g.id)) ? '' : ' two')); box.appendChild(p); padsInto(p); } else { const t = h('div', 'types'); g.types.forEach(([name], i) => { const v = M.typeOf(g, i), b = btn('pt', esc(name) + mini(v.notes ? noteCells(v.notes) : v.cells), () => M.growType(i)); b.key0 = M.shapeOf(v); t.appendChild(b); }); box.appendChild(t); }
  const two = h('div', 'gtwo'), rec = h('button', 'recb', `${ICON.mic}<span>べつの音を録音<small>押している間</small></span>`); recHold(rec, M.growSwap); two.append(rec, tapButton()); box.appendChild(two);
  box.appendChild(btn('next', n < GROW.length ? `つぎを足す（${M.rowName(GROW[n].id)}）→` : 'できた！ じゆうに遊ぶ →', () => M.growNext())); markGrow();
};
const markGrow = () => { const now = M.shapeOf(row(M.selected)); $$('.types .pt', box).forEach(b => b.classList.toggle('on', b.key0 === now)); };

// ===================== 曲をえらぶ・残す =====================
const sheet = $('#sheet'), body = $('.sheet-body', sheet), closeSheet = () => { sheet.classList.add('hidden'); if (M.begun) theme.content = glazeOf(S()); };
function songSheet() {
  did('song'); store.now(); const kept = store.songs(), autos = store.autos(), t = store.touched(), from = store.from(); body.innerHTML = ''; const group = (title, cls) => { if (title) body.appendChild(h('h3', '', title)); const g = h('div', cls); body.appendChild(g); return g; };
  const n = h('div', 'nowbox', `<div><small>${from ? t ? '残したあとで、いじった曲' : '残してある曲' : 'いま作っている曲'}</small><b></b></div>`); $('b', n).textContent = M.titleOf(S()); body.appendChild(n); if (!from || t) { const b = btn('keep', '残す', askKeep); n.appendChild(b); }
  const list = (title, recs, k, menu) => { if (!recs.length) return; const g = group(title, 'saves'); recs.forEach(r => { try { g.appendChild(savedRow(r, k, menu)); } catch (e) { console.warn(e); } }); }; list(`残した曲（${kept.length}）`, kept, 'songs', keptMenu); list('自動で残った曲（新しい3つまで）', autos, 'autos', autoMenu);
  group('新しく始める', 'fresh').appendChild(btn('', '1から作る<small>音を1つ録って、曲に育てる</small>', openTake));
  const g = group('できている曲', 'songs'); KITS.forEach(k => { const on = k.id === S().song && !S().mine && !S().from, b = btn('sg' + (on ? ' on' : ''), `${mug(GLAZE[k.id])}<b>${k.name}</b><small${k.genre.length > 7 ? ' class="long"' : ''}>${k.genre}・${k.bpm}</small>`, () => { closeSheet(); M.chooseSong(k.id); }); b.dataset.song = k.id; g.appendChild(b); });
  if (!S().mine) body.appendChild(h('p', 'foot', 'できている曲に替えても、足したトラックと、録った音に替えたトラックの音は、そのまま残ります。')); sheet.classList.remove('hidden');
}
function savedRow(r, k, menu) {
  const s = JSON.parse(r.s), q = ['kick', 'hat', 'snare'].map(id => s.rows.find(x => x.id === id)).find(x => x && x.cells.some(c => c !== '.')) || s.rows.find(x => x.id === 'lead'), d = new Date(r.at), el = h('div', 'sv');
  const b = btn('open tint' + (r.id === S().from ? ' on' : ''), `${mug(glazeOf(s))}<span><b></b><small>${d.getMonth() + 1}月${d.getDate()}日・テンポ${s.bpm}</small>${mini(q.cells || noteCells(q.notes))}</span>`, () => { closeSheet(); store.open(r, k); }); b.style.setProperty('--k', glazeOf(s)); $('b', b).textContent = r.name; el.appendChild(b); const m = btn('more', '…', () => menu(r)); m.setAttribute('aria-label', '名前を変える・消す'); el.appendChild(m); return el;
}
const say2 = m => { songSheet(); toast(m); };
function askKeep() {
  const old = store.from(), fresh = () => askName('この曲を残す', '名前をつけます。\n残した曲は、あとでいじっても変わりません。', store.newName(), '残す', name => { if (store.keep(name)) { closeAsk(); say2('「' + name + '」を残しました'); } }); if (!old) { fresh(); return; }
  ask('この曲を残す', '前に残した曲を、いじったものです。', [['「' + old.name + '」に上書きする', () => { if (store.keep(old.name, old.id)) { closeAsk(); say2('「' + old.name + '」を残しました'); } }, 'y'], ['新しく残す（前のも、とっておく）', fresh], ['やめる', closeAsk]]);
}
const keptMenu = r => ask(r.name, '', [['名前を変える', () => askName('名前を変える', '', r.name, '変える', name => { store.rename(r, name); closeAsk(); songSheet(); })], ['消す', () => askDrop(r, 'songs'), 'red'], ['やめる', closeAsk]]);
const autoMenu = r => ask(r.name, '残さないまま別の曲に移ったので、自動で残しました。新しい3つより古いものは消えます。', [['名前をつけて残す', () => askName('この曲を残す', '', r.name, '残す', name => { if (store.keepAuto(r, name)) { closeAsk(); say2('「' + name + '」を残しました'); } }), 'y'], ['消す', () => askDrop(r, 'autos'), 'red'], ['やめる', closeAsk]]);
const askDrop = (r, k) => ask('「' + r.name + '」を消す？', '消すと、もとに戻せません。', [['やめる', closeAsk], ['消す', () => { store.drop(r, k); closeAsk(); say2('消しました'); }, 'red']], true);
// 小さい板：聞く・名前を入れる
const askEl = $('#ask'), askIn = $('#askIn'), closeAsk = () => { askEl.classList.add('hidden'); if (D.activeElement) D.activeElement.blur(); };
function ask(title, body, buttons, two) { $('h2', askEl).textContent = title; $('p', askEl).textContent = body; askIn.classList.add('hidden'); const g = $('.btns', askEl); g.innerHTML = ''; g.classList.toggle('two', !!two); for (const [t, f, c] of buttons) { const b = btn(c || '', '', f); b.textContent = t; g.appendChild(b); } askEl.classList.remove('hidden'); }
function askName(title, body, value, yes, f) { const go = () => f(askIn.value.trim().slice(0, 20) || value); ask(title, body, [['やめる', closeAsk], [yes, go, 'y']], true); askIn.classList.remove('hidden'); askIn.value = value; askIn.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) go(); }; askIn.focus(); askIn.select(); }
askEl.addEventListener('click', e => { if (e.target === askEl) closeAsk(); }); askIn.addEventListener('blur', () => window.scrollTo(0, 0));

// ===================== 音に合わせて動かす =====================
let stepAt = -1, barAt = -1, prev = 0, no = 0, sea = 0, drawn = false, swaying = false, geo = null; const hits = {}, bubbles = Array.from({ length: 12 }, (_, i) => [((i * 37) % 100) / 100, i / 12, 1.5 + i % 4]);
const quiet = () => !!M.fx.drums;
function sounds(r, st) { if (!r.on || quiet() && (isTone(r) || !INFO[r.id] && r.snd.card)) return false; if (isTone(r)) return r.notes.some(n => n.pos === st); if (r.cells[st] === '.') return false; const c = r.snd.card && !r.snd.cut && SND.cards.get(r.snd.card); return !c || !(barAt % M.everyOf(r, c, 15 / S().bpm)); }
function onStep(was, now) {
  for (const [id, q] of rows) {
    if (was >= 0) q.cl[was].classList.remove('now'); if (stepAt < 0) continue; q.cl[stepAt].classList.add('now'); const r = row(id); if (!r || q.el.classList.contains('ghost') || !sounds(r, stepAt)) continue;
    hits[id] = now;
  }
}
function onBar() { [...cho.children].slice(1).forEach((b, i) => b.classList.toggle('now', barAt >= 0 && i === barAt % 4)); if (keys.length) paintKeys(); const q = rows.get('snare'), on = barAt >= 0 && !!M.fillOn(barAt); if (q && q.fill !== on) { q.fill = on; drawRow(row('snare')); } }
function frame(now) {
  requestAnimationFrame(frame); M.flush(); if (!M.begun || !sheet.classList.contains('hidden')) { prev = now; return; } no++; const dt = Math.min(.05, (now - prev) / 1000); prev = now;
  const p = M.here(), on = M.playing, st = p ? Math.floor(p.pos) % 16 : on ? stepAt : -1, bar = p ? p.bar : on ? barAt : -1, pos = p ? p.pos : -1, t = p ? p.bar * 4 + p.pos / 4 : 0;
  if (bar !== barAt) { barAt = bar; onBar(); } if (st !== stepAt) { const was = stepAt; stepAt = st; onStep(was, now); }
  if (spotEnd && spotEnd < now) endSpot(); if (centerEnd > now) center(); if (no & 1 || M.fx.wob || M.fx.rub) look(on, pos, now);
  const T = M.fx.tape, speed = T && T.speed != null ? T.speed : 1; if (on) turn += dt * 4.5 * speed; const hit = Math.max(0, 1 - (now - (hits[WHOLE.has(tool) ? 'kick' : M.selected] || -999)) / 240), o = { t, pos, c: glazeOf(S()), hit: on ? hit : null };
  for (const a of anims) if (a.dirty || a.hot() || on && a.live && no % 3 === 0) { a.dirty = false; a.paint(o); }
  if (tool === 'fx' && (holds.size || sea > .01 || M.fx.rise || M.fx.echo || M.fx.dive)) { drawn = true; if (no & 1) paintVeil(now, dt * 2); } else if (drawn) { drawn = false; sea = 0; const g = veil.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, veil.width, veil.height); }
  if (sayEnd && sayEnd < now) idle(); if (!sayEnd && !tipped && now - calm > 7000 && !holds.size && tool !== 'rec') tip();
}
// 段の見え方：キックでへこむ（サイドチェイン）、うすくなる（ドラムだけ・選んだ直後）、ゆれる（ワブル）、こすられて左右に動く（スクラッチ）
const HOP = ['translateY(0) scale(1)', 'translateY(-1.5px) scale(1.08)', 'translateY(-3.5px) scale(1.18)'];
function look(on, pos, now) {
  const q2 = quiet(), w = M.fx.wob, sway = w && pos >= 0 ? (Math.sin(TAU * pos / WOB[w.i]) * 4.5).toFixed(1) : ''; if (swaying !== !!w) { swaying = !!w; pic.classList.toggle('swaying', swaying); }
  const rub = M.fx.rub && M.fx.rub.on ? (clamp(rubAt / .16, 0, 1) * 8 - 4).toFixed(1) : '';
  for (const [id, q] of rows) {
    const r = row(id); if (!r) continue; const ago = now - (hits[id] || -999), hop = !on || !r.on || ago > 150 ? 0 : ago > 75 ? 1 : 2; if (q.hop !== hop) { q.hop = hop; q.ware.style.transform = HOP[hop]; }      // うつわは、鳴ったときに2段階ではねる
    const mute = q2 && (isTone(r) || !INFO[id] && r.snd.card), s = on && r.on && S().duck > 0 && (isTone(r) || !INFO[id]) && M.strips.get(id), o = !r.on ? '' : mute ? '.16' : spotEnd && id !== M.selected ? '.25' : s ? (Math.round((.42 + .58 * s.duck.gain.value) * 20) / 20).toFixed(2) : '';
    if (q.o !== o) { q.o = o; q.cs.style.opacity = o; q.who.style.opacity = mute ? '.3' : ''; } const move = rub && id === 'lead' ? `translate(${rub}px, ${sway || 0}px)` : sway ? `translateY(${sway}px)` : ''; if (q.sway !== move) { q.sway = move; q.cs.style.transform = move; }
  }
}
// 効果を、曲の絵の上に重ねる
function paintVeil(now, dt) {
  const g = pen(veil); if (!g) return; const W = veil.w0, H = veil.h0, d = veil.d0, F = M.fx, c = glazeOf(S()); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); if (!geo) { const first = rows.values().next().value; if (!first) return; const vb = veil.getBoundingClientRect(), fb = first.cs.getBoundingClientRect(); geo = [fb.left - vb.left, fb.width]; } const [gx, GW] = geo, cw = GW / 16;
  const dq = holds.get('dive'), deep = dq ? dq.p : 0, want = F.dive ? F.dive.release ? .9 : .62 + .38 * deep : 0; sea += (want - sea) * Math.min(1, dt * (want ? 9 : 5)); if (!want && sea < .01) sea = 0;
  if (sea) {                                                                  // ローパス：曲が水にもぐる
    const top = H * (1 - sea) - 5; for (const [a, k, o] of [[.38, 0, 0], [.42 + deep * .18, 6, 2]]) { g.globalAlpha = a; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, top + k + Math.sin(x * .035 + now * .003 + o) * 4.5 * (sea > .97 ? .2 : 1)); g.lineTo(W, H); g.fill(); }
    g.fillStyle = '#fff'; g.globalAlpha = .55; for (const b of bubbles) { const y = H - ((b[1] + now * .00022) % 1) * (H - top); if (y > top + 6) { g.beginPath(); g.arc(b[0] * W + Math.sin(now * .003 + b[1] * 9) * 4, y, b[2], 0, TAU); g.fill(); } } g.globalAlpha = 1;
  }
  const lp = holds.has('stutter') && F.loop; if (lp) {                          // スタッター：くり返している所のマスを囲む。小節の境目をまたぐときは、右の端と左の端の2つ
    const { a, b } = lp, at = b <= 16 ? [[a, b]] : a >= 16 ? [[a - 16, b - 16]] : [[0, b - 16], [a, 16]]; let x = gx - 3; g.fillStyle = 'rgba(242,246,246,.74)';
    for (const [p, q] of at) { g.fillRect(x, 0, Math.max(0, gx + p * cw - x), H); x = gx + q * cw; } g.fillRect(x, 0, W - x, H); g.strokeStyle = RED; g.lineWidth = 3.5; for (const [p, q] of at) { g.beginPath(); g.roundRect(gx + p * cw - 1, 2, (q - p) * cw + 2, H - 4, 7); g.stroke(); }
  }
  if (F.rise) { const k = Math.min(1, F.rise.n / 32), x = gx + GW * Math.max(.03, k), gr = g.createLinearGradient(gx, 0, x, 0); gr.addColorStop(0, 'rgba(224,48,30,.05)'); gr.addColorStop(1, 'rgba(224,48,30,.5)'); g.fillStyle = gr; g.beginPath(); g.moveTo(gx, H); g.lineTo(x, H * (1 - k)); g.lineTo(x, H); g.fill(); g.strokeStyle = RED; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(gx, H - 1); g.lineTo(x, H * (1 - k) + 2); g.stroke(); }      // ビルドアップ：のぼる坂
  const eq = holds.get('echo'); if (F.echo) { const base = (Math.floor(eq ? eq.st : 0) % 16 + 1) * cw, n = F.echo.n; g.fillStyle = RED; for (let i = 0; i < Math.min(n, 6); i++) { g.globalAlpha = Math.pow(.66, i) * .85; const s = Math.pow(.86, i), x = gx + ((base + i * 3 * cw) % GW + GW) % GW; for (let y = 16; y < H; y += H / 6) { g.beginPath(); g.arc(x, y, 7.5 * s, 0, TAU); g.fill(); } } g.globalAlpha = 1; }      // ディレイ：遠ざかる点
  if (holds.has('tape')) {                                                     // テープ：いまの速さ
    const s = F.tape && F.tape.speed != null ? F.tape.speed : 1, txt = s > 1.02 || s > 0 && s <= .98 ? s.toFixed(1) + '倍' : s > .98 ? '' : s ? '逆回転' : '停止', m = H / 2; g.fillStyle = 'rgba(224,48,30,.94)'; g.beginPath(); g.roundRect(W / 2 - 74, m - 27, 148, 54, 27); g.fill(); g.fillStyle = '#fff';
    const tri = (x, k) => { g.beginPath(); g.moveTo(x - 8 * k, m - 11); g.lineTo(x + 9 * k, m); g.lineTo(x - 8 * k, m + 11); g.fill(); }, cx = txt ? W / 2 - 40 : W / 2; if (s === 0) { g.fillRect(cx - 9, m - 11, 7, 22); g.fillRect(cx + 3, m - 11, 7, 22); } else if (s < 0) { tri(cx - 9, -1); tri(cx + 8, -1); } else if (s > 1.02) { tri(cx - 8, 1); tri(cx + 9, 1); } else tri(cx, 1);
    g.font = '900 18px Jost, "Zen Kaku Gothic New", sans-serif'; g.textBaseline = 'middle'; g.fillText(txt, W / 2 - 14, m + 1);
  }
}

// ===================== つなぐ =====================
Object.assign(M.ui, {
  toast, top: drawTop,
  all() { if (S().grow ? !['grow', 'chord', 'rec'].includes(tool) : tool === 'grow') { M.endAll(); tool = S().grow ? 'grow' : 'fx'; } else if (tool === 'more' || tool === 'move' && !row(M.selected).snd.card) tool = last; if (tool === 'chord') M.beginChords(); drawSong(); if (tool === 'fx' && built === 'fx') { idle(); anims.forEach(a => { a.dirty = true; }); } else { M.endAll(); drawTool(); } },
  row(r) { drawRow(r); if (r.id !== M.selected) return; if (tool === 'pattern') markPattern(); if (tool === 'grow') { markGrow(); if (!sayEnd) growSay(); } },
  play(on) { go.innerHTML = on ? ICON.stop : ICON.play; if (on) did('play'); if (!sayEnd) idle(); if (!on) { endSpot(); $$('.waiting', box).forEach(x => x.classList.remove('waiting')); } anims.forEach(a => { a.dirty = true; }); },
  tap(on) { if (tool === 'grow') { drawTool(); return; } $$('.tapin').forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); $$('.pads', box).forEach(g => g.classList.toggle('live', on)); if (tool === 'pad') on ? note('', '曲に合わせて|たたくと、|マスに入る') : idle(); },
  flash(id, pos) { const q = rows.get(id); if (q && q.cl[pos].animate) q.cl[pos].animate({ boxShadow: ['inset 0 0 0 20px #fff', 'inset 0 0 0 0 #fff0'] }, { duration: 420, easing: 'ease-out' }); },
  fx(id, on) { const el = $(`[data-fx=${id}]`, box); if (el) el.classList.toggle('waiting', on); anims.forEach(a => { a.dirty = true; }); },
  tell(id, v) { if (id === 'scratch') { rubAt = v; disc = TAU * v * 1.6; } }, rec: recUi, take: openTake,
  chords() { drawChords(); drawRows(); if (tool === 'chord') markChord(); if (keys.length) paintKeys(); },
  grow(id) { $('#take').classList.add('hidden'); $('#start')?.remove(); if (id) { theme.content = glazeOf(S()); const q = rows.get(id); if (q) q.el.classList.add('born'); return; } open('fx'); note('できた！', '下の道具が、|ぜんぶ使える', { ms: 5000 }); },
});
tap(go, () => { did('play'); M.playing ? M.stop() : M.play(); }); tap($('.back'), M.undo); tap(songBtn, songSheet); tap(bpmBtn, () => { if (!S().grow) { open('groove'); say('tempo'); } }); $$('[data-t]', nav).forEach(b => tap(b, () => { if (tool !== b.dataset.t) open(b.dataset.t); })); tap($('.close', sheet), closeSheet);
window.addEventListener('resize', () => { geo = null; refit(veil); anims.forEach(a => { refit(a.cv); a.dirty = true; }); edge(); });
D.addEventListener('touchstart', () => {}, { passive: true });                      // iPhoneで、押したときの見た目（:active）を効かせる

// ---- はじめの画面と、はじめの1つを録る画面
const start = $('#start'); $('.logo', start).innerHTML = logo(); $('#bigRec').innerHTML = ICON.mic + '録音'; recHold($('#bigRec'), M.growFrom); tap($('#takeBack'), () => { $('#take').classList.add('hidden'); if (start.isConnected) theme.content = '#f2f6f6'; else theme.content = glazeOf(S()); });
let leaving = false; const leave = (b, f) => tap(b, async () => { if (leaving) return; leaving = true; b.classList.add('wait'); try { await f(); start.remove(); drawTop(); } finally { leaving = false; b.classList.remove('wait'); } });
leave($('#startBtn'), M.begin); leave($('#startCont'), M.goOn); tap($('#startGrow'), async () => { if (leaving) return; await M.wake(); openTake(); }); if (M.held) { $('#startCont').classList.remove('hidden'); $('#contName').textContent = M.titleOf(JSON.parse(M.held.s)); }
drawTop(); requestAnimationFrame(frame);
Object.defineProperties(window.__m, { tool: { get: () => tool }, card: { get: () => card } }); Object.assign(window.__m, { open, openCard, tips: done });
})();
