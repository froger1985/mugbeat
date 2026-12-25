// 試し版だけ：シンプルな形と前の形の聞き比べ、◎○✕、つぎの曲、結果をコピー。本番版に移すときに消す
(() => {
'use strict';
const M = window.MUG, KEY = 'mugbeat-try-rate', bar = document.getElementById('judge'), { KITS, read, kit } = M;
const el = (t, c, html) => { const e = document.createElement(t); if (c) e.className = c; if (html != null) e.innerHTML = html; return e; };
const ring = '<circle cx="10" cy="10" r="7.6"/>', ICON = { '◎': ring + '<circle cx="10" cy="10" r="3.2"/>', '○': ring, '✕': '<path d="M4 4l12 12M16 4L4 16"/>' }, svg = k => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round">${ICON[k]}</svg>`;
let rate = {}; try { rate = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
// いま（これから）鳴る曲：シンプルなほうの名前と、前の形かどうか。1から作った曲なら空
const now = () => { const p = M.pending, s = p ? p.next || { song: p.id } : M.S, k = kit(s.song); return s.mine ? null : { id: k.was || k.id, old: !!k.was }; };
// 1小節に鳴る音の数
const hits = c => [...c].filter(x => x !== '.').length, count = k => read(k.lead).length + read(k.bass).length + hits(k.kick) + hits(k.snare) + hits(k.hat) + (k.extra || []).reduce((s, e) => s + hits(e[1]), 0);
async function go(id) { await M.chooseSong(id); if (!M.playing) M.play(); }

const ab = el('div', 'ab'), rt = el('div', 'rt'), nx = el('button', 'nx', 'つぎの曲'), tap = (b, f) => b.addEventListener('click', () => { if (M.rec || !M.begun) return; M.resume(); f(); });
const two = [['シンプル', false], ['前の形', true]].map(([n, old]) => { const b = el('button', '', n); tap(b, () => { const q = now(); if (q && (q.old !== old || !M.playing)) go(q.id + (old ? '_0' : '')); }); ab.appendChild(b); return [b, old]; });
const three = Object.keys(ICON).map(k => { const b = el('button', '', svg(k)); b.setAttribute('aria-label', { '◎': 'いい', '○': 'まあまあ', '✕': 'いまいち' }[k]); tap(b, () => { const q = now(); if (!q) return; if (rate[q.id] === k) delete rate[q.id]; else rate[q.id] = k; try { localStorage.setItem(KEY, JSON.stringify(rate)); } catch (e) {} paint(); }); rt.appendChild(b); return [b, k]; });
tap(nx, () => { const q = now(), i = q ? KITS.findIndex(k => k.id === q.id) : -1; if (i === KITS.length - 1) { M.ui.toast('これで全部です。下に「結果をコピー」があります', 3000); document.querySelector('.band .song').click(); return; } go(KITS[i + 1].id); });
bar.append(ab, rt, nx);

let ready = '';
function paint() {
  const q = now(); bar.classList.toggle('none', !q); two.forEach(([b, old]) => b.classList.toggle('on', !!q && q.old === old)); three.forEach(([b, k]) => b.classList.toggle('on', !!q && rate[q.id] === k));
  if (!q || !M.begun || M.pending) return; const other = kit(q.id + (q.old ? '' : '_0')); if (ready === other.id) return; ready = other.id;      // すぐ切り替えられるように、もう片方の音も用意しておく
  setTimeout(() => { if (ready !== other.id) return; SND.loadSong(other.id); for (const e of other.extra || []) SND.load({ perc: e[0] }); }, 900);
}
for (const k of ['top', 'all']) { const f = M.ui[k]; M.ui[k] = (...a) => { f(...a); paint(); }; } paint();

const result = () => 'シンプル版の結果\n' + KITS.map(k => k.name + (rate[k.id] || '―')).join('、');
window.JUDGE = { result, count, sheet(g) {
  KITS.forEach((k, i) => { const b = g.children[i], a = count(kit(k.id + '_0')), n = count(k); b.querySelector('small').textContent = a === n ? `${n}音のまま` : `${a}→${n}音`; if (rate[k.id]) b.appendChild(el('span', 'mark', svg(rate[k.id]))); });
  const head = el('div', 'jhead', '<p>数字は、1小節に鳴る音の数（前→今）。</p>'), c = el('button', '', '結果をコピー'); head.appendChild(c); g.prepend(head);
  c.addEventListener('click', async () => { try { await navigator.clipboard.writeText(result()); M.ui.toast('コピーしました。チャットに貼ってください', 3000); } catch (e) { let a = g.querySelector('.jtext'); if (!a) { a = el('textarea', 'jtext'); a.readOnly = true; head.after(a); } a.value = result(); a.select(); M.ui.toast('長押しでコピーしてください', 3000); } });
} };
})();
