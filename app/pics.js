// Mugbeat 本番版：絵。効き目を、そのまま動く絵にする。座標は 横を0〜100 とする
(() => {
'use strict';
const TAU = Math.PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), RED = '#e0301e';
// 1コマ分の下地。大きさは最初の1回だけ測る（画面の大きさが変わったら refit）
function pen(cv) {
  if (!cv.w0) { cv.w0 = cv.clientWidth; cv.h0 = cv.clientHeight; if (!cv.w0) return null; const d = Math.min(cv.max || 3, window.devicePixelRatio || 2); cv.d0 = d; cv.width = cv.w0 * d; cv.height = cv.h0 * d; }
  const g = cv.getContext('2d'), k = cv.d0 * cv.w0 / 100; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 100, 100 * cv.h0 / cv.w0); g.lineCap = g.lineJoin = 'round'; return g;
}
const refit = cv => { cv.w0 = 0; }, tall = cv => 100 * cv.h0 / cv.w0;
const line = (g, pts, w, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.globalAlpha = 1; };
const wave = (x0, x1, y, amp, n, ph = 0) => { const r = []; for (let i = 0; i <= 60; i++) { const u = i / 60; r.push([x0 + (x1 - x0) * u, y + Math.sin(u * n * TAU + ph) * amp * Math.min(1, Math.min(u, 1 - u) * 6)]); } return r; };
const dot = (g, x, y, r, a = 1) => { g.globalAlpha = a; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fill(); g.globalAlpha = 1; };
const ring = (g, x, y, r, w, a = 1) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.stroke(); g.globalAlpha = 1; };
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const chev = (g, x, y, dir, a) => { const s = 5, d = { d: [[-s, -s * .6], [0, s * .6], [s, -s * .6]], u: [[-s, s * .6], [0, -s * .6], [s, s * .6]], l: [[s * .6, -s], [-s * .6, 0], [s * .6, s]], r: [[-s * .6, -s], [s * .6, 0], [-s * .6, s]] }[dir]; line(g, d.map(([a, b]) => [x + a, y + b]), 4, a); };
const rnd = seed => { let x = seed; return () => (x = x * 16807 % 2147483647) / 2147483647; };
const speck = (() => { const r = rnd(9); return Array.from({ length: 40 }, () => [r(), r(), .4 + r() ** 3 * 1.5]); })();
// 横から見たマグ（x,y＝口の中央、s＝大きさ）
function mugBody(g, x, y, s, c, fill) {
  g.strokeStyle = c; g.lineWidth = 6.5 * s; g.beginPath(); g.moveTo(x + 23 * s, y + 13 * s); g.lineTo(x + 28 * s, y + 13 * s); g.arc(x + 28 * s, y + 24 * s, 11 * s, -Math.PI / 2, Math.PI / 2); g.lineTo(x + 22 * s, y + 35 * s); g.stroke();
  g.beginPath(); g.moveTo(x - 24 * s, y); g.lineTo(x + 24 * s, y); g.lineTo(x + 24 * s, y + 36 * s); g.arc(x + 11 * s, y + 36 * s, 13 * s, 0, Math.PI / 2); g.lineTo(x - 11 * s, y + 49 * s); g.arc(x - 11 * s, y + 36 * s, 13 * s, Math.PI / 2, Math.PI); g.closePath();
  if (fill) { g.fillStyle = c; g.fill(); g.fillStyle = '#fff'; for (const [a, b, r] of speck) dot(g, x + (a - .5) * 42 * s, y + (6 + b * 38) * s, r * s, .55); }
}
const P = {
  // ---- 丸：エフェクト（p：動かした量、on：押している、t：拍、n：段）
  dive(g, { p, on, t }) { const q = on ? p : 0; line(g, wave(20, 80, 31, 5, 8, t * 3), 3.6, on ? clamp(.5 - q * 1.6, .05, 1) : .45); line(g, wave(20, 80, 49, 7, 3.5, t * 2), 5, on ? clamp(.95 - q * .9, .12, 1) : .75); line(g, wave(20, 80, 69, 8, 1.6, t), 7.5); },
  tape(g, { turn }) { for (const x of [32, 68]) { ring(g, x, 47, 14.5, 4.5); for (let i = 0; i < 3; i++) { const a = turn + i * TAU / 3; line(g, [[x + Math.cos(a) * 5, 47 + Math.sin(a) * 5], [x + Math.cos(a) * 10.5, 47 + Math.sin(a) * 10.5]], 4.5); } } line(g, [[32, 65.5], [68, 65.5]], 4.5); },
  stutter(g, { on, t, n }) { const k = on ? [2, 3, 4, 6, 8][n] : 4, w = 62 / k, now = on ? Math.floor(t * 8) % k : -1; for (let i = 0; i < k; i++) { g.globalAlpha = on ? i === now ? 1 : .35 : i === 0 ? 1 : .5; g.beginPath(); g.moveTo(19 + i * w, 70); g.lineTo(19 + i * w, 32); g.lineTo(19 + i * w + w * .74, 62); g.lineTo(19 + i * w + w * .74, 70); g.closePath(); g.fill(); } g.globalAlpha = 1; },
  scratch(g, { turn }) { ring(g, 50, 50, 27, 4.5); ring(g, 50, 50, 17, 2.5, .5); dot(g, 50, 50, 6); const a = turn - Math.PI / 2; line(g, [[50 + Math.cos(a) * 11, 50 + Math.sin(a) * 11], [50 + Math.cos(a) * 25, 50 + Math.sin(a) * 25]], 6); },
  rise(g, { on, p }) { for (let i = 0; i < 6; i++) { g.globalAlpha = on ? i < p * 6 + .5 ? 1 : .25 : .4 + i * .12; box(g, 21 + i * 10, 72 - 9 - i * 7.4, 7.4, 9 + i * 7.4, 2); g.fill(); } g.globalAlpha = 1; },
  drums(g, { on, hit }) { line(g, wave(22, 78, 29, 5, 2), 4, on ? .15 : .4); if (!on) line(g, [[27, 38], [73, 20]], 3.6, .8); const s = on ? 1 + (hit || 0) * .18 : 1; dot(g, 39, 61, 14 * s); dot(g, 68, 61, 8.5 * s); },
  echo(g, { on, t }) { const k = on ? Math.floor((t * 1.33) % 4) : -1; for (let i = 0; i < 4; i++) dot(g, 24 + i * 18.5, 50, 11.5 - i * 2.5, on ? k === i ? 1 : (1 - i * .23) * .45 : 1 - i * .23); },
  wobble(g, { on, p, t }) { line(g, wave(18, 82, 50, 18, on ? 1.5 + p * 4.5 : 2.5, on ? -t * 3 : 0), 6.5); },
  // ---- 四角：なぞって決める（p：いまの値 0〜1）
  vol(g, { p, t, c, hit, H }) { const s = 1.36, x = 37, y = H / 2 - 33; g.save(); mugBody(g, x, y, s, c); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, 100, H); const top = y + 50 * s * (1 - p) + 2; g.fillStyle = c; g.beginPath(); g.moveTo(0, H); for (let i = 0; i <= 40; i++) g.lineTo(i * 2.5, top + Math.sin(i * .5 + t * 4) * (1 + (hit || 0) * 4)); g.lineTo(100, H); g.fill(); g.restore(); mugBody(g, x, y, s, c); g.lineWidth = 5; g.stroke(); },
  filter(g, { p, t, c, hit, H }) { const s = 1.16, x = 38, y = H / 2 - 4, up = p * Math.min(30, y - 40), A = .4 + .6 * (hit == null ? 1 : hit); line(g, wave(13, 63, y - 21, 3.4 * A, 9, t * 9), 2.8, clamp(p * 2.2 - 1.2, 0, 1)); line(g, wave(13, 63, y - 12, 3.8 * A, 4, t * 6), 3.6, clamp(p * 1.8 - .35, 0, 1) * .75); mugBody(g, x, y, s, c, true); g.save(); g.translate(x, y - 3 - up); g.rotate(-p * .13); g.fillStyle = c; box(g, -33, -5, 66, 8, 4); g.fill(); g.beginPath(); g.arc(0, -3, 22, Math.PI, 0); g.fill(); dot(g, 0, -27.5, 5.6); g.restore(); },
  reverb(g, { p, t, H }) { const x = 41, y = H / 2 + 1, r0 = 19, R = r0 + 6 + p * 40; for (const q of [30, 42]) ring(g, x, y, q, 2, .13); if (p > .02) for (let i = 0; i < 4; i++) { const u = (t * .5 + i / 4) % 1; ring(g, x, y, r0 + (R - r0) * u, 4, (1 - u) * .9); } dot(g, x, y, r0); g.strokeStyle = '#fff'; ring(g, x, y, 13, 2.6, .8); },
  tempo(g, { t, p, H }) { const y = H - 14, a = Math.sin(t * Math.PI) * .27, L = H - 40, x = 47, k = L * (.88 - p * .6); g.lineWidth = 5; g.beginPath(); g.moveTo(34, 14); g.lineTo(58, 14); g.lineTo(76, H - 6); g.lineTo(16, H - 6); g.closePath(); g.stroke(); line(g, [[x, y - 6], [x + Math.sin(a) * L, y - 6 - Math.cos(a) * L]], 4.4); dot(g, x + Math.sin(a) * k, y - 6 - Math.cos(a) * k, 9.5); },
  swing(g, { p, pos, H }) { const y = H / 2 + 4, now = pos >= 0 ? pos % 4 : -9; for (let i = 0; i < 4; i++) { const odd = i % 2, x0 = 12 + i * 22, x = x0 + (odd ? p * 13 : 0), on = now >= i && now < i + 1, r = odd ? 7.5 : 11; if (odd && p > .04) ring(g, x0, y, r, 2, .3); line(g, [[x0, y + 19], [x0, y + 25]], 3, .3); dot(g, x, y - (on ? 13 : 0), r + (on ? 2 : 0)); } },
  side(g, { p, pos, H }) { const x0 = 4, W = 80, y0 = 40, D = H - 58, f = u => { const k = (u * 2) % 1; return p * (k < .05 ? k / .05 : Math.max(0, 1 - (k - .05) / .62)) * D; }, pts = Array.from({ length: 81 }, (_, i) => [x0 + i, y0 + f(i / 80)]); g.globalAlpha = .24; g.beginPath(); g.moveTo(x0, H - 4); pts.forEach(q => g.lineTo(q[0], q[1])); g.lineTo(x0 + W, H - 4); g.fill(); g.globalAlpha = 1; line(g, pts, 4.4); const u = pos >= 0 ? pos % 8 / 8 : -1; for (let i = 0; i < 2; i++) { const on = u >= 0 && Math.floor(u * 2) === i && (u * 2) % 1 < .42; dot(g, x0 + 5 + i * 40, 19 + (on ? 8 : 0), on ? 11.5 : 9); } if (u >= 0) { g.fillStyle = RED; dot(g, x0 + u * W, y0 + f(u), 6); } },
  amb(g, { p, H }) { const k = .84 - p * .62, X = 44, Y = H / 2, a = 41, b = H / 2 - 8, w = a * k, q = b * k; g.lineWidth = 4.4; box(g, X - a, Y - b, a * 2, b * 2, 4); g.stroke(); box(g, X - w, Y - q, w * 2, q * 2, 2); g.globalAlpha = .18; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.stroke(); for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) line(g, [[X + i * a, Y + j * b], [X + i * w, Y + j * q]], 3); dot(g, X, Y + q - 7 * k - 1, 7.5 * k + 1.6); },
};
// c：色。dir：動かせる向きの矢印
function draw(cv, name, o) {
  const g = pen(cv); if (!g) return; g.strokeStyle = g.fillStyle = o.c; P[name](g, { ...o, H: tall(cv) });
  if (o.dir) { g.strokeStyle = o.c; for (const d of o.dir) chev(g, { l: 9, r: 91, u: 50, d: 50 }[d], { l: 50, r: 50, u: 9, d: 91 }[d], d, o.on ? .95 : .4); }
}

// ---- うつわ。低い音ほど大きいうつわ。形は1回だけ作って、使い回す
const V = {
  lead: '<path d="M14 17h19l4.4 20a3 3 0 0 1-3 3.6H12.6a3 3 0 0 1-3-3.6z"/><path d="M12.5 24 3 16.5l3.2-2.3 8.5 5.3z"/><path d="M14 16C13 2 34 2 33 16" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="23.5" cy="11.5" r="2.3"/>|<rect x="13" y="14" width="21" height="4.4" rx="2.2"/>',
  bass: '<path d="M8 15h32v18a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8z"/><path d="M8.5 21H3.5v6h5M39.5 21h5v6h-5" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="7" r="2.8"/>|<rect x="5.5" y="10.5" width="37" height="5" rx="2.5"/>',
  kick: '<path d="M8.5 14h31l-4.3 24.5a3 3 0 0 1-3 2.5H15.8a3 3 0 0 1-3-2.5z"/><path d="M8.5 13C9-1 39-1 39.5 13" fill="none" stroke="currentColor" stroke-width="2.6"/>|<rect x="6" y="11" width="36" height="5" rx="2.5"/>',
  snare: '<path d="M5.5 17h37C42.5 28 36 36 28 37.5v3.5h-8v-3.5C12 36 5.5 28 5.5 17z"/>|<rect x="3" y="13.5" width="42" height="5" rx="2.5"/>',
  hat: '<path d="M5.5 31C5.5 20 14 14.5 24 14.5S42.5 20 42.5 31z"/><circle cx="24" cy="10.5" r="3.6"/>|<rect x="3" y="29" width="42" height="5" rx="2.5"/>',
  mug: '<path d="M7 10h28v22a9 9 0 0 1-9 9H16a9 9 0 0 1-9-9z"/><path d="M35 17h3.5a6 6 0 0 1 6 6v2a7.5 7.5 0 0 1-7.5 7.5H34" fill="none" stroke="currentColor" stroke-width="3.6"/>|<rect x="5" y="7.5" width="32" height="4.6" rx="2.3"/>',
};
const defs = Object.entries(V).map(([k, v]) => {
  const [a, b] = v.split('|'), r = rnd(k.length * 91 + 7), lid = `${b}<g fill="#000" opacity=".26">${b}</g>`; let d = ''; for (let i = 0; i < 13; i++) d += `<circle cx="${(12 + r() * 23).toFixed(1)}" cy="${(20 + r() * 17).toFixed(1)}" r="${(.3 + r() ** 3).toFixed(2)}"/>`;
  return `<symbol id="w-${k}" viewBox="0 0 48 44"><g fill="currentColor">${a}<g fill="#fff" opacity=".8">${d}</g>${lid}</g></symbol><symbol id="p-${k}" viewBox="0 0 48 44"><g fill="currentColor">${a}${lid}</g></symbol>`;
}).join('');
// 曲の棚に並べる、大きめのマグ
const bigShelf = (() => { const r = rnd(300); let d = ''; for (let i = 0; i < 26; i++) d += `<circle cx="${(11 + r() * 38).toFixed(1)}" cy="${(13 + r() * 36).toFixed(1)}" r="${(.35 + r() ** 3 * 1.1).toFixed(2)}"/>`; return `<symbol id="m-mug" viewBox="0 0 72 60"><path d="M50 18h6a9 9 0 0 1 9 9v4a11 11 0 0 1-11 11h-6" fill="none" stroke="currentColor" stroke-width="5.5"/><path d="M8 8h44v32a13 13 0 0 1-13 13H21A13 13 0 0 1 8 40z" fill="currentColor"/><g fill="#f2f6f6" opacity=".85">${d}</g><rect x="5.5" y="5" width="49" height="5.5" rx="2.75" fill="currentColor"/><rect x="5.5" y="5" width="49" height="5.5" rx="2.75" fill="#000" opacity=".28"/></symbol>`; })();
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${defs}${bigShelf}</svg>`);
const ware = (k, plain) => `<svg class="ware" aria-hidden="true"><use href="#${plain ? 'p' : 'w'}-${k in V ? k : 'mug'}"/></svg>`, mug = c => `<svg class="mug" style="color:${c}" aria-hidden="true"><use href="#m-mug"/></svg>`;
// はじめの画面の、大きいマグ
function logo() {
  const r = rnd(11); let d = ''; for (let i = 0; i < 230; i++) d += `<circle cx="${(16 + r() * 218).toFixed(1)}" cy="${(24 + r() * 190).toFixed(1)}" r="${(.5 + r() ** 3 * 2.6).toFixed(2)}"/>`;
  return `<svg viewBox="0 0 316 232" role="img" aria-label="Mugbeat"><path d="M226 58h26a40 40 0 0 1 40 40v16a48 48 0 0 1-48 48h-22" fill="none" stroke="currentColor" stroke-width="21"/><path d="M12 14h226v148a58 58 0 0 1-58 58H70a58 58 0 0 1-58-58z" fill="currentColor"/><g fill="#f2f6f6" opacity=".62">${d}</g><rect x="3" y="5" width="244" height="17" rx="8.5" fill="#0c2260"/><g font-family="Jost" font-weight="600" fill="#fff" font-size="88" letter-spacing="-4"><text x="32" y="112">Mug</text><text x="32" y="184">beat</text></g></svg>`;
}
// ホーローの白い斑点。1枚の画像にして、CSSの --spk に入れる
function speckles(name, n, w, h, seed, alpha) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), r = rnd(seed); cv.width = w * 2; cv.height = h * 2; g.scale(2, 2); g.fillStyle = `rgba(242,246,246,${alpha})`;
  for (let i = 0; i < n; i++) { const a = r(); g.beginPath(); g.arc(r() * w, r() * h, .35 + a * a * a * 2.1, 0, TAU); g.fill(); }
  document.documentElement.style.setProperty(name, `url(${cv.toDataURL()})`);
}
speckles('--spk', 260, 390, 400, 7, .38); speckles('--spk2', 520, 390, 664, 11, .8);
window.PICS = { draw, ware, mug, logo, pen, refit, tall, line, wave, dot, ring, RED };
})();
