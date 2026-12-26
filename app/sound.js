// 音の用意：曲の音（裏の作業役が作る）と、録った音
(() => {
'use strict';
const V = '?v=5', SRK = 44100;
const mono = (n, sr) => new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr });
const stereo = ([l, r]) => { const b = new AudioBuffer({ length: l.length, numberOfChannels: 2, sampleRate: SRK }); b.copyToChannel(l, 0); b.copyToChannel(r, 1); return b; };

// ===================== 曲の音 =====================
const songs = new Map(), percs = new Map(), waiting = new Map();
let worker = null, onError = () => {};
function start() {
  worker = new Worker('song-worker.js' + V);
  worker.onerror = e => onError(new Error('音を作れませんでした ' + (e.message || '')));
  worker.onmessage = e => {
    const d = e.data;
    if (d.t === 'song') {
      const s = { hits: {}, bass: {}, lead: {} };
      for (const k of ['hits', 'bass', 'lead']) for (const n in d[k]) s[k][n] = stereo(d[k][n]);
      songs.set(d.id, s); done('song:' + d.id);
      setTimeout(() => { if (songs.has(d.id)) worker.postMessage({ t: 'rest', id: d.id }); }, waiting.size ? 1500 : 250);
    } else if (d.t === 'rest') { const s = songs.get(d.id); if (s) for (const n in d.tones) s[d.row][n] = stereo(d.tones[n]); }
    else { percs.set(d.name, stereo(d.snd)); done('perc:' + d.name); }
  };
}
function done(key) { const w = waiting.get(key) || []; waiting.delete(key); w.forEach(f => f()); }
const need = (key, has, msg) => has ? Promise.resolve() : new Promise(ok => { if (waiting.has(key)) waiting.get(key).push(ok); else { waiting.set(key, [ok]); worker.postMessage(msg); } });
const loadSong = id => need('song:' + id, songs.has(id), { t: 'song', id });
const loadPerc = name => need('perc:' + name, percs.has(name), { t: 'perc', name });
// ハモり用に、メロディの低いほうの音を足しておく
const low = id => { const s = songs.get(id); if (s && !s.low) { s.low = true; worker.postMessage({ t: 'low', id }); } };
const load = snd => snd.song ? loadSong(snd.song) : snd.perc ? loadPerc(snd.perc) : Promise.resolve();
// 使っていない曲の音は忘れる（iPhoneのメモリを使いすぎないように）
function forget(keep) { for (const id of [...songs.keys()]) if (songs.size > 5 && !keep.has(id)) songs.delete(id); }

// ===================== 録った音 =====================
const cards = new Map(); let count = 0;
function trimAndNormalize(data, sr) {
  let peak = 0;
  for (let i = 0; i < data.length; i++) { const a = Math.abs(data[i]); if (a > peak) peak = a; }
  if (peak < 0.01) return null;
  const th = Math.max(0.02, peak * 0.1);
  let start = 0; while (start < data.length && Math.abs(data[start]) < th) start++;
  // 終わり：余韻を残すため、いちばん大きい所の0.5%まで残す。
  // ただし部屋の雑音のほうが大きいときは、雑音だけの所は切る（基準は最大でも2%）
  const win = Math.max(1, Math.floor(sr * 0.01));
  const rms = [];
  for (let i = 0; i + win <= data.length; i += win) {
    let q = 0; for (let k = 0; k < win; k++) q += data[i + k] * data[i + k];
    rms.push(Math.sqrt(q / win));
  }
  const quiet = rms.filter(v => v > 0).reduce((m, v) => Math.min(m, v), Infinity);
  const endTh = Math.min(peak * 0.02, Math.max(peak * 0.005, quiet * 2));
  let last = rms.length - 1; while (last > 0 && rms[last] < endTh) last--;
  let end = Math.max(start, Math.min(data.length - 1, (last + 1) * win));
  start = Math.max(0, start - Math.floor(sr * 0.003));
  end = Math.min(data.length, end + Math.floor(sr * 0.05));
  const len = end - start;
  if (len < sr * 0.02) return null;
  const gain = 0.9 / peak;
  const out = new Float32Array(len);
  const fadeIn = Math.floor(sr * 0.002), fadeOut = Math.min(Math.floor(sr * 0.02), len >> 1);
  for (let i = 0; i < len; i++) {
    let g = gain;
    if (i < fadeIn) g *= i / fadeIn;
    if (i > len - fadeOut) g *= (len - i) / fadeOut;
    out[i] = data[start + i] * g;
  }
  return out;
}

// 低い音か高い音かで、どの行に向いているかを決める
function analyze(data, sr) {
  const n = Math.min(data.length, Math.floor(sr * 0.15));
  let zc = 0;
  for (let i = 1; i < n; i++) if ((data[i - 1] < 0) !== (data[i] < 0)) zc++;
  const freq = Math.max(30, (zc / 2) * (sr / n));
  // 長さは、余韻をのぞいた「はっきり聞こえる所」で見る
  let pk = 0; for (let i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i]));
  let e = data.length - 1; while (e > 0 && Math.abs(data[e]) < pk * 0.02) e--;
  const dur = e / sr;
  let inst;
  if (freq < 200) inst = dur < 0.45 ? 'kick' : 'bass';
  else if (freq < 1200) inst = 'lead';
  else inst = dur < 0.25 ? 'hat' : 'snare';
  return { freq, inst };
}

// 押している間鳴らすための音を作る（余韻をなめらかにくり返す）
function sustainOf(card) {
  if (card.sus) return card.sus;
  const d = card.buffer.getChannelData(0), sr = card.buffer.sampleRate, N = d.length;
  // 音量の移り変わり（前後10ミリ秒の平均）
  const w = Math.max(1, Math.floor(sr * 0.01));
  const sum = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) sum[i + 1] = sum[i] + d[i] * d[i];
  const level = i => {
    const a = Math.max(0, i - w), b = Math.min(N, i + w);
    return Math.sqrt((sum[b] - sum[a]) / (b - a));
  };
  let top = 0, topAt = 0;
  for (let i = 0; i < N; i += 32) { const v = level(i); if (v > top) { top = v; topAt = i; } }
  // くり返しの始まり：頭の「チン」が落ち着いた所。遅くても真ん中まで
  let a = Math.min(topAt + Math.floor(sr * 0.03), N >> 1);
  while (a < (N >> 1) && level(a) > top * 0.35) a += 32;
  a = Math.max(Math.min(a, N >> 1), Math.min(N >> 2, w));
  const base = level(a) || 1e-6;
  // くり返しの終わり：小さくなりすぎる（雑音が目立つ）手前まで
  const minLen = Math.min(Math.floor(sr * 0.08), Math.floor((N - a) * 0.7));
  const last = N - Math.min(Math.floor(sr * 0.025), (N - a) >> 2);
  let b = a + minLen;
  while (b < last && level(b) > base * 0.1) b += 32;
  b = Math.min(b, last);
  const gain = i => Math.min(10, base / Math.max(level(i), 1e-6));
  const x = Math.min(a, Math.floor((b - a) * 0.45), Math.floor(sr * 0.12));
  // うねりにくいよう、波の形がいちばん合う所を終わりにする（最大12ミリ秒ずらす）
  let corr = -1, bestB = b;
  const shift = Math.min(Math.floor(sr * 0.012), Math.floor((b - a) * 0.1));
  for (let m = 0; m <= shift; m++) {
    let xy = 0, xx = 0, yy = 0;
    for (let k = 0; k < x; k += 3) {
      const u = d[b - m - x + k], v = d[a - x + k];
      xy += u * v; xx += u * u; yy += v * v;
    }
    const r = xy / (Math.sqrt(xx * yy) || 1);
    if (r > corr) { corr = r; bestB = b - m; }
  }
  b = bestB; corr = Math.max(0, corr);
  const buffer = mono(b, sr), out = buffer.getChannelData(0);
  for (let i = 0; i < b; i++) out[i] = i < a ? d[i] : d[i] * gain(i);
  // 終わりの部分に、始まりの直前の音を重ねていく
  for (let k = 0; k < x; k++) {
    const r = (k + 1) / x, i = b - x + k, j = a - x + k;
    const c = Math.cos(r * Math.PI / 2), q = Math.sin(r * Math.PI / 2);
    out[i] = (out[i] * c + d[j] * gain(j) * q) / Math.sqrt(1 + 2 * c * q * corr);   // 重なりで大きくなる分を戻す
  }
  let pk = 0; for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(out[i]));
  if (pk > 0.95) for (let i = a; i < b; i++) out[i] *= 1 - (1 - 0.95 / pk) * Math.min(1, (i - a) / Math.max(1, x));
  card.sus = { buffer, loopStart: a / sr, loopEnd: b / sr };
  return card.sus;
}

// ===================== 録った音を、メロディとベースにする =====================
// 録った音を「ド」の高さまで上げ下げして、その高さで響く筒に通す（はじいた弦のように、音程がはっきりする）
// 混ぜるもの：筒の響き（主役）＋ 高さを直した元の音 ＋ たたいた瞬間の音（何を録ったかがわかるように）
function ring(c, low) {
  c.rings = c.rings || {}; const key = low ? 'bass' : 'lead'; if (c.rings[key]) return c.rings[key];
  const d = c.data, sr = c.sr, goal = low ? 130.813 : 523.251, clear = !!c.pitch, rate = goal / (c.pitch || strongest(d, sr)), N = Math.floor(sr * (low ? 1.4 : 1.1));
  const read = p => { const k = Math.floor(p), r = p - k; return k + 1 < d.length ? d[k] * (1 - r) + d[k + 1] * r : 0; }, headRate = Math.min(2, Math.max(0.5, rate));
  const P = sr / goal - 0.5, I = Math.floor(P), r = P - I, keep = Math.pow(0.001, 1 / (goal * (low ? 1.5 : 1.1))), soft = 1 - Math.exp(-2 * Math.PI * goal / sr);      // 筒の長さと、響きの残り方
  const tube = new Float32Array(N), body = new Float32Array(N), head = new Float32Array(N), out = new Float32Array(N); let last = 0, s1 = 0, s2 = 0, a = 1e-9, b = 1e-9, h = 1e-9, pk = 1e-9;
  for (let i = 0; i < N; i++) {
    const t = i / sr, x = read(i * rate), at = k => i >= k ? tube[i - k] : 0, v = at(I) * (1 - r) + at(I + 1) * r; s1 += (x - s1) * soft; s2 += (s1 - s2) * soft;                              // 高さのない音は、丸めてから入れる
    tube[i] = (clear ? x : s2) * Math.exp(-t / (low ? 0.05 : 0.03)) + keep * (v + last) / 2; last = v; body[i] = x * Math.exp(-t / 0.35); head[i] = read(i * headRate) * Math.exp(-t / 0.02);
    a = Math.max(a, Math.abs(tube[i])); b = Math.max(b, Math.abs(body[i])); h = Math.max(h, Math.abs(head[i]));
  }
  for (let i = 0; i < N; i++) { const u = tube[i] / a + body[i] / b * (clear ? 0.3 : 0.05) + head[i] / h * 0.22; out[i] = low ? Math.tanh(u * 1.8) : u; pk = Math.max(pk, Math.abs(out[i])); }      // ベースは少しつぶして、iPhoneのスピーカーでも聞こえるように
  for (let i = 0; i < N; i++) out[i] *= 0.9 / pk * Math.min(1, (N - i) / (sr * 0.05));
  const buffer = mono(N, sr); buffer.copyToChannel(out, 0); return c.rings[key] = { sus: sustainOf({ buffer }), gain: Math.min(0.6, (low ? 0.095 : 0.085) / levelOf(out, sr)) };
}
// 行の中でちょうどいい大きさにする：いちばん大きい所の強さで見る
function levelOf(data, sr) {
  const w = Math.floor(sr * 0.12); let best = 1e-6, q = 0; for (let i = 0; i < data.length; i++) { q += data[i] * data[i] - (i >= w ? data[i - w] * data[i - w] : 0); if (i >= Math.min(w, data.length) - 1 && q > best) best = q; }
  return Math.sqrt(best / Math.min(w, data.length));
}
function addCard(data, sr, saved) {
  const buffer = mono(data.length, sr); buffer.copyToChannel(data, 0);
  const a = analyze(data, sr), num = saved ? saved.num : ++count; count = Math.max(count, num);
  const c = { id: saved ? saved.id : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), num, name: '音' + num, inst: a.inst, freq: a.freq, pitch: detectPitch(data, sr), buffer, data, sr, created: saved ? saved.created : Date.now() };
  const lv = levelOf(data, sr); c.hitGain = Math.min(0.62, 0.17 / lv);
  cards.set(c.id, c); return c;
}
// ===================== 声の加工：きざむ =====================
// 音の切れ目を探して、最大8つの「かけら」に分ける。返り値は [{ at, dur, gain }]（秒）
function pieces(c) {
  if (c.cut8) return c.cut8; const d = c.data, sr = c.sr, hop = Math.floor(sr * 0.005), n = Math.max(1, Math.floor(d.length / hop)), B = [300, 1000, 3000].map(f => 1 - Math.exp(-2 * Math.PI * f / sr)), l = [0, 0, 0];
  const E = [0, 1, 2, 3].map(() => new Float32Array(n)), all = new Float32Array(n); let top = 1e-9;
  for (let i = 0; i < n * hop; i++) { const x = d[i], k = i / hop | 0; for (let j = 0; j < 3; j++) l[j] += (x - l[j]) * B[j]; const v = [l[0], l[1] - l[0], l[2] - l[1], x - l[2]]; for (let j = 0; j < 4; j++) E[j][k] += v[j] * v[j]; all[k] += x * x; }
  const soft = a => a.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) { s += a[k]; m++; } return s / m; }), S4 = E.map(soft), A = soft(all); for (const v of A) if (v > top) top = v;
  // 急に強くなった所、音の種類が変わった所（高さの帯ごとの増え方）を点数にする
  const L = S4.map(a => a.map(v => Math.log(v + top * 0.004))), nov = new Float32Array(n); for (let i = 3; i < n - 3; i++) for (const a of L) nov[i] += Math.max(0, a[i + 3] - a[i - 3]);
  let peak = 0; for (const v of nov) if (v > peak) peak = v; const th = Math.max(1.1, peak * 0.22), gap = 18, cand = [];
  for (let i = gap; i < n - 14; i++) { if (nov[i] < th) continue; let best = true; for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) if (nov[k] > nov[i] || (nov[k] === nov[i] && k < i)) { best = false; break; } if (best) cand.push(i); }
  const cuts = [0]; for (const i of cand.sort((a, b) => nov[b] - nov[a])) { let low = Infinity, at = i; for (let k = Math.max(0, i - 8); k <= i + 1; k++) low = Math.min(low, A[k]); for (let k = i + 3; k >= i - 8 && k >= 0; k--) if (all[k] <= low * 1.8 + top * 0.002) { at = k + 1; break; } if (cuts.length < 8 && at >= gap && cuts.every(x => Math.abs(x - at) >= gap)) cuts.push(at); }
  cuts.sort((a, b) => a - b); const len = i => (cuts[i + 1] ?? n) - cuts[i];
  while (cuts.length < 8) { let w = 0; for (let i = 1; i < cuts.length; i++) if (len(i) > len(w)) w = i; if (len(w) < 64) break; cuts.splice(w + 1, 0, cuts[w] + (len(w) >> 1)); }      // 長すぎるかけら（0.32秒以上）は半分に
  const loud = i => { let m = 1e-9; for (let k = cuts[i]; k < cuts[i] + len(i); k++) m = Math.max(m, A[k]); return m; };
  return c.cut8 = cuts.map((x, i) => ({ at: Math.max(0, x * hop / sr - 0.004), dur: len(i) * hop / sr, gain: Math.min(2, Math.max(1, Math.sqrt(top / loud(i)))) }));
}

// ===================== 録った音を、太鼓にする =====================
// don：うんと低くする。はじめだけ高くして、すぐ落とすと「ドン」になる　tan：短く、するどくする
function shape(c, kind) {
  c.shapes = c.shapes || {}; if (c.shapes[kind]) return c.shapes[kind];
  const d = c.data, sr = c.sr, N = Math.floor(sr * (kind === 'don' ? 0.42 : 0.22)), out = new Float32Array(N), at = p => { const i = Math.floor(p), r = p - i; return i + 1 < d.length ? d[i] * (1 - r) + d[i + 1] * r : 0; };
  if (kind === 'don') {
    const base = Math.min(0.45, Math.max(0.045, 52 / (c.pitch || strongest(d, sr)))); let p = 0, l1 = 0, l2 = 0, hi = 0;      // いちばん強い高さが、約52Hzになる速さで読む
    for (let i = 0; i < N; i++) {
      const t = i / sr, back = d.length * 0.9; if (p > back) p -= back * 0.5; const x = at(p); p += base * (1 + 3.2 * Math.exp(-t / 0.028));
      const k = 1 - Math.exp(-2 * Math.PI * (130 + 900 * Math.exp(-t / 0.02)) / sr); l1 += (x - l1) * k; l2 += (l1 - l2) * k;      // 高い所は、すぐ消す
      hi = at(i * 0.55) * Math.exp(-t / 0.006); out[i] = l2 * Math.exp(-t / 0.13) + hi * 0.25;
    }
  } else {
    const h = 1 - Math.exp(-2 * Math.PI * 320 / sr); let l = 0, last = 0;
    for (let i = 0; i < N; i++) {
      const t = i / sr; let x = 0; for (const [w, a] of [[0, 0.7], [0.011, 0.8], [0.023, 1]]) if (t >= w) x += a * at((t - w) * sr * 1.45) * Math.exp(-(t - w) / (w === 0.023 ? 0.055 : 0.007));      // 3回かさねて「タン」のザラッとした頭を作る
      l += (x - l) * h; const y = x - l; out[i] = y + (y - last) * 1.6; last = y;
    }
  }
  const top = () => { let v = 1e-6; for (let i = 0; i < N; i++) v = Math.max(v, Math.abs(out[i])); return v; };
  if (kind === 'tan') for (let n = 0; n < 4 && bright(out, sr) < 0.3; n++) {      // つくえや声のような丸い音は、つぶして高い成分を作り、低い所を引く。するどくなるまでくり返す
    const p = top(), k = 1 - Math.exp(-2 * Math.PI * 1500 / sr); let l = 0; for (let i = 0; i < N; i++) { const x = Math.tanh(out[i] / p * 3.5); l += (x - l) * k; out[i] = (x - l * 0.55) * Math.exp(-i / sr / 0.09); }
  }
  const pk = top(), drive = kind === 'don' ? 2.2 : 2.6; for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] / pk * drive) * Math.min(1, (N - i) / (sr * 0.02)); const q = top();
  for (let i = 0; i < N; i++) out[i] /= q; const buffer = mono(N, sr); buffer.copyToChannel(out, 0); const lv = levelOf(out, sr);
  return c.shapes[kind] = { buffer, gain: kind === 'don' ? Math.min(0.75, 0.3 / lv) : Math.min(0.6, 0.15 / lv) };
}
// 高い所（約1.5kHzより上）が、どれくらい入っているか 0〜1
function bright(d, sr) { const k = 1 - Math.exp(-2 * Math.PI * 1500 / sr); let a = 0, b = 0, h = 0, e = 1e-12; for (const x of d) { a += (x - a) * k; const y = x - a; b += (y - b) * k; const z = y - b; h += z * z; e += x * x; } return h / e; }
// 高さがはっきりしない音で、いちばん強い高さをざっと探す
function strongest(d, sr) {
  const n = Math.min(d.length, Math.floor(sr * 0.12)); let best = 0, hz = 400; for (let f = 90; f < 3200; f *= 1.045) { let a = 0, b = 0; const w = 2 * Math.PI * f / sr; for (let i = 0; i < n; i += 2) { a += d[i] * Math.cos(w * i); b += d[i] * Math.sin(w * i); } const e = a * a + b * b; if (e > best) { best = e; hz = f; } } return hz;
}

// ===================== 声の加工：ロボ =====================
// 録った声を、和音ごと（または高さごと）に先に作っておく。もとの声はそのまま残る
// メロディでは音の頭しか鳴らないことが多いので、大きさは頭の0.16秒で決める
const robos = new Map(), roboWait = new Map(), ANCHOR = { lead: [57, 61, 65, 69, 73, 77, 81], bass: [28, 32, 36, 40, 44, 48] }; let vw = null;
function voiceWorker() {
  if (vw) return vw; vw = new Worker('voice-worker.js?v=3'); vw.onerror = e => onError(new Error('声を変えられませんでした ' + (e.message || '')));
  vw.onmessage = e => { const f = roboWait.get(e.data.key); roboWait.delete(e.data.key); if (f) f.done(e.data.out, e.data); }; return vw;
}
function makeRobo(c, name, msg, keep) {
  const key = c.id + ':' + name; if (roboWait.has(key)) return roboWait.get(key).p;
  let done; const p = new Promise(ok => { done = out => { const b = new AudioBuffer({ length: out[0].length, numberOfChannels: out.length, sampleRate: c.sr }); out.forEach((x, i) => b.copyToChannel(x, i)); if (cards.has(c.id)) keep(b, levelOf(out[0], c.sr)); ok(); }; });
  roboWait.set(key, { p, done }); voiceWorker().postMessage({ id: c.id, key, sr: c.sr, ...msg }); return p;
}
const roboOf = c => { let r = robos.get(c.id); if (!r) { r = { chords: {}, tones: {} }; robos.set(c.id, r); } return r; };
// want：和音の名前のならび、または 'lead' / 'bass'
function robo(id, want) {
  const c = cards.get(id); if (!c) return Promise.resolve(); const r = roboOf(c);
  if (Array.isArray(want)) return Promise.all([...new Set(want)].filter(n => !r.chords[n]).map(n => makeRobo(c, n, { data: c.data, chord: n }, (buffer, lv) => { r.chords[n] = { buffer, gain: Math.min(0.8, 0.2 / lv) }; })));
  const head = c.data.slice(0, Math.floor(c.sr * 1.6));
  return Promise.all(ANCHOR[want].filter(m => !r.tones[m]).map(m => makeRobo(c, m, { data: head, m }, (buffer, lv) => { const t = { m, buffer, gain: want === 'lead' ? Math.min(0.7, 0.085 / levelOf(buffer.getChannelData(0).subarray(0, Math.floor(c.sr * 0.16)), c.sr)) : Math.min(0.4, 0.075 / lv) }; sustainOf(t); r.tones[m] = t; })));
}
// ===================== 声の加工：うたう =====================
// 声を1回だけ調べて、使う音（音節・高さ・長さ）を裏で先に作っておく。中身の計算は sing.js
const sings = new Map(); let askNo = 0;                    // sings：録った音 → { info（音節の数など）, got（できた音） }
const ask = msg => new Promise(ok => { const key = 's' + ++askNo; roboWait.set(key, { done: (_, d) => ok(d) }); voiceWorker().postMessage({ ...msg, key }); });
function singer(id) {
  const c = cards.get(id); if (!c) return Promise.resolve(null); let s = sings.get(id);
  if (!s) { s = { info: null, got: new Map(), wait: new Map() }; sings.set(id, s); s.ready = ask({ sing: 'look', id, data: c.data, sr: c.sr }).then(d => s.info = d.info); } return s.ready;
}
// jobs：{ key, kind, … } のならび。もうある音は作らない。使わなくなった音は、たまったら古いものから捨てる
function singWant(id, jobs) {
  const s = sings.get(id), c = cards.get(id); if (!s || !c) return Promise.resolve();
  const all = Promise.all(jobs.map(j => s.got.has(j.key) ? null : s.wait.get(j.key) || (s.wait.set(j.key, ask({ sing: 'work', id, job: j }).then(d => {
    s.wait.delete(j.key); if (!d.out || !cards.has(id)) return; const buffer = new AudioBuffer({ length: d.out[0].length, numberOfChannels: d.out.length, sampleRate: c.sr }); d.out.forEach((x, i) => buffer.copyToChannel(x, i));
    const x = { ...j, buffer, c: d.c }; if (j.kind === 'hold') sustainOf(x); s.got.set(j.key, x);
  })), s.wait.get(j.key))));
  const keep = new Set(jobs.map(j => j.key)); if (s.got.size > 180) for (const k of s.got.keys()) { if (s.got.size <= 120) break; if (!keep.has(k)) s.got.delete(k); } return all;
}
const dropSing = id => { if (sings.delete(id)) voiceWorker().postMessage({ sing: 'drop', id }); };
// スクラッチでこする声。[左, 右] が、高さごとに「ワ」、つづけて「ヤ」の順でならぶ。1回だけ作る
let rubs = null;
const RUB_M = [58, 65, 72, 79], rubVoice = sr => rubs || (rubs = new Promise(ok => { roboWait.set('rub', { done: out => ok(RUB_M.concat(RUB_M).map((_, i) => [out[i * 2], out[i * 2 + 1]])) }); voiceWorker().postMessage({ key: 'rub', rub: RUB_M, sr }); }));
const roboChord = (id, name) => { const r = robos.get(id); return r && r.chords[name]; };
function roboTone(id, low, m) { const r = robos.get(id); if (!r) return null; let best = null; for (const a of ANCHOR[low ? 'bass' : 'lead']) if (r.tones[a] && (!best || Math.abs(a - m) < Math.abs(best.m - m))) best = r.tones[a]; return best; }
function keepRobo(used) { for (const id of [...robos.keys()]) if (robos.size > 3 && !used.has(id)) robos.delete(id); for (const id of [...sings.keys()]) if (sings.size > 2 && !used.has(id)) dropSing(id); }

// 端末の中だけに保存（前の版と同じ入れ物なので、前に録った音も使える）
let dbp = null;
const db = () => dbp || (dbp = new Promise((ok, ng) => { const r = indexedDB.open('mugbeat', 1); r.onupgradeneeded = () => r.result.createObjectStore('cards', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); }));
const store = async (mode, f) => (await db()).transaction('cards', mode).objectStore('cards')[f[0]](f[1]);
const save = c => store('readwrite', ['put', { id: c.id, num: c.num, sr: c.sr, data: c.data, created: c.created }]).catch(e => console.warn(e));
const drop = id => { cards.delete(id); robos.delete(id); dropSing(id); return store('readwrite', ['delete', id]).catch(() => {}); };
async function restore() {
  try {
    const r = await store('readonly', ['getAll']), all = await new Promise((ok, ng) => { r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
    for (const s of all) addCard(s.data instanceof Float32Array ? s.data : new Float32Array(s.data), s.sr, s);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  } catch (e) { console.warn('load failed', e); }
}
window.SND = { start, low, songs, percs, load, loadSong, forget, cards, addCard, save, drop, restore, trimAndNormalize, ring, pieces, shape, robo, roboChord, roboTone, keepRobo, sings, singer, singWant, rubVoice, RUB_M, set onError(f) { onError = f; } };
})();
