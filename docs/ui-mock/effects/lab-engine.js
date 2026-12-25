// ---- 見本：スクラッチの新しい案（spin・voice・chop）----
// こする型：1小節を16マスで。k … d：手を離して鳴らす　f：前へこする　b：戻す　t：細かく区切る。from：音の頭からの秒。v：速さ
const PATS = {
  voice: [
    [[{ at: 0, len: 2, k: 'd', from: 0 }, { at: 3, len: 1, k: 'f', from: 0 }, { at: 6, len: 1, k: 'f', from: 0 }, { at: 7, len: 1, k: 'b', a: .8 }, { at: 8, len: 2, k: 'd', from: 0 }, { at: 11, len: 1, k: 'f', from: 0 }, { at: 14, len: 2, k: 'd', from: 0 }]],
    [[{ at: 0, len: 2, k: 'd', from: 0 }, { at: 2, len: 1, k: 'b', a: .8 }, { at: 3, len: 1, k: 'f', from: 0 }, { at: 5, len: 1, k: 'f', from: 0, a: .8 }, { at: 6, len: 1, k: 'b', a: .8 }, { at: 7, len: 1, k: 'f', from: 0 }, { at: 8, len: 2, k: 'd', from: 0 }, { at: 10, len: 1, k: 'b', a: .8 }, { at: 11, len: 1, k: 'f', from: 0 }, { at: 13, len: 1, k: 'f', from: 0, a: .8 }, { at: 14, len: 2, k: 't', from: 0, n: 4 }],
     [{ at: 0, len: 1, k: 'f', from: 0 }, { at: 1, len: 1, k: 'b', a: .8 }, { at: 2, len: 1.6, k: 'd', from: 0 }, { at: 5, len: 1, k: 'f', from: 0, a: .8 }, { at: 6, len: 2, k: 'd', from: 0 }, { at: 8, len: 1, k: 'f', from: 0 }, { at: 9, len: 1, k: 'b', a: .8 }, { at: 10, len: 1, k: 'f', from: 0 }, { at: 11, len: 1, k: 'b', a: .8 }, { at: 13, len: 3, k: 't', from: 0, n: 6 }]],
    [[...Array(16).keys()].filter(i => i % 4 !== 3 || i === 15).map(i => i % 2 ? { at: i, len: 1, k: 'b', a: .8 } : { at: i, len: 1, k: 'f', from: 0 }).concat([{ at: 3, len: 1, k: 't', from: 0, n: 2 }, { at: 11, len: 1, k: 't', from: 0, n: 2 }])],
  ],
  chop: [
    [[{ at: 0, len: 1.4, k: 'd', from: 0 }, { at: 3, len: 1, k: 'd', from: 0 }, { at: 6, len: 1.4, k: 'd', from: 0 }, { at: 10, len: 1, k: 'd', from: 0, v: 2 }, { at: 11, len: 1, k: 'd', from: 0 }, { at: 14, len: 1.4, k: 'd', from: 0 }]],
    [[{ at: 0, len: 1, k: 'd', from: 0 }, { at: 1, len: 1, k: 'd', from: 0, a: .7 }, { at: 3, len: 1.5, k: 'd', from: 0 }, { at: 6, len: 1, k: 'd', from: 0, v: 2 }, { at: 7, len: 1, k: 'b', a: .8 }, { at: 8, len: 1, k: 'd', from: 0 }, { at: 10, len: 1, k: 'd', from: 0, v: 2 }, { at: 11, len: 1, k: 'd', from: 0 }, { at: 14, len: 2, k: 't', from: 0, n: 4 }],
     [{ at: 0, len: 1, k: 'd', from: 0 }, { at: 2, len: 1, k: 'd', from: 0, v: 2 }, { at: 3, len: 1, k: 'd', from: 0 }, { at: 5, len: 1, k: 'b', from: .16, a: .9 }, { at: 6, len: 1.5, k: 'd', from: 0 }, { at: 8, len: 1, k: 'd', from: 0 }, { at: 9, len: 1, k: 'd', from: 0, a: .7 }, { at: 11, len: 1, k: 'd', from: 0, v: 2 }, { at: 12, len: 4, k: 't', from: 0, n: 8 }]],
    [[...Array(16).keys()].map(i => ({ at: i, len: 1, k: i % 8 === 7 ? 'b' : 'd', from: i % 8 === 7 ? .16 : 0, v: i % 4 === 2 ? 2 : 1, a: i % 2 ? .7 : 1 }))],
  ],
};
let labBufs = null, labSong = '';
// こする音を作る：いまの曲の4つのコードで、1つずつ
// 声：メロディの高さに合わせて4つの高さで作っておき、近いものを使う
const VOX = [58, 65, 72, 79];
function labVox() {
  const sr = ctx.sampleRate, D = window.DSP, N = Math.floor(sr * 0.9), r = D.SR / sr;
  const make = (m, v) => {
    const st = new D.Stem(Math.ceil(1 * D.SR)); D.INST.voice(st, 0, m, 0.8, 0.6, { v, v2: 'a', n: 2, h: 1.6, scoop: 0, r: 0.08 }); D.INST.voice(st, 0, m - 12, 0.8, 0.3, { v, v2: 'a', n: 1, h: 0.6, scoop: 0, r: 0.08 });
    const out = [st.L, st.R].map(x => { const o = new Float32Array(N); let z = 0, z2 = 0; for (let i = 0; i < N; i++) { const p = i * r, k = Math.floor(p), f = p - k, v = (x[k] || 0) * (1 - f) + (x[k + 1] || 0) * f; z += (v - z) * 0.03; const h = v - z; z2 += (h - z2) * 0.03; o[i] = h - z2; } return o; });
    let q = 0; const n = Math.floor(sr * 0.25); for (let i = 0; i < n; i++) q += out[0][i] ** 2 + out[1][i] ** 2; const g = 0.3 / Math.sqrt(q / n / 2 + 1e-9); for (const o of out) for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * g * 1.5) / 1.5 * Math.min(1, (N - i) / (sr * 0.05)); return out;
  };
  labBufs = [...VOX.map(m => make(m, 'u')), ...VOX.map(m => make(m, 'i'))]; fx.lab.port.postMessage({ m: 'bufs', bufs: labBufs });
}
// いまのメロディを、こする動きに直す：音のある所は前へ、その直前のすき間は後ろへ「キュッ」と戻す
function labTune(lv) {
  const r = row('lead'); return S.ch.map(ch => {
    const ns = r.notes.map(n => ({ at: n.pos, len: Math.max(1, Math.round(n.len)), m: tune(r, n, ch) })).sort((a, b) => a.at - b.at), ev = [], near = m => { let b = 0; VOX.forEach((v, i) => { if (Math.abs(v - m) < Math.abs(VOX[b] - m)) b = i; }); return { b, r: Math.pow(2, (m - VOX[b]) / 12) }; };
    ns.forEach((n, i) => {
      const next = i + 1 < ns.length ? ns[i + 1].at : 16 + ns[0].at, room = Math.min(next, 16) - n.at, len = Math.min(n.len, room), q0 = near(n.m), q = { r: q0.r, b: q0.b + (i % 2 ? 4 : 0) }; let end = n.at + len;
      if (lv === 2) { for (let k = 0; k < len; k++) ev.push({ at: n.at + k, len: 1, k: 't', from: 0, n: 2, ...q }); }
      else if (len >= 4 && lv) { ev.push({ at: n.at, len: 2, k: 'n', from: 0, ...q }, { at: n.at + 2, len: 1, k: 'b', a: .75, ...q }, { at: n.at + 3, len: Math.max(1, len - 3), k: 'n', from: 0, ...q }); }
      else ev.push({ at: n.at, len, k: 'n', from: 0, hold: len === 1 ? .8 : .88, ...q });
      if (lv && next - end >= 1 && next <= 16) ev.push({ at: next - 1, len: 1, k: 'b', from: .16, a: .5, hold: .86, ...(z => ({ r: z.r, b: z.b + 4 }))(near(ns[(i + 1) % ns.length].m)) });      // つぎの音へのはずみ
    });
    return ev;
  });
}
function labMake() {
  if (LAB === 'voice') { if (labSong !== 'vox') { labSong = 'vox'; labVox(); } return; }
  const key = LAB + S.song + S.ch.join(); if (labSong === key) return; labSong = key; const sr = ctx.sampleRate, D = window.DSP, N = Math.floor(sr * 0.7);
  labBufs = S.ch.map(c => {
    const out = [new Float32Array(N), new Float32Array(N)];
    if (LAB === 'voice') {
      const st = new D.Stem(Math.ceil(0.8 * D.SR)); for (let m = 57; m < 69; m++) if (TRI[c].includes(m % 12)) D.INST.voice(st, 0, m, 0.6, 0.5, { v: 'e', v2: 'a', n: 2, h: 1.2, scoop: 0, r: 0.08 });
      const r = D.SR / sr; for (let ch = 0; ch < 2; ch++) { const x = ch ? st.R : st.L; let z = 0, z2 = 0; for (let i = 0; i < N; i++) { const p = i * r, k = Math.floor(p), f = p - k, v = (x[k] || 0) * (1 - f) + (x[k + 1] || 0) * f; z += (v - z) * 0.022; const h = v - z; z2 += (h - z2) * 0.022; out[ch][i] = Math.tanh((h - z2) * 2.2); } }
    } else {
      const bank = SND.songs.get(S.song).lead, r0 = read(kit(S.song).lead), mid = Math.round(r0.reduce((a, n) => a + n.m, 0) / r0.length), v = r0[0].v, ns = []; for (let m = mid - 6; m < mid + 6; m++) if (TRI[c].includes(m % 12)) ns.push(m);
      for (const m of ns) { const [b, rate] = toneBuf(bank, m, v); if (!b) continue; for (let ch = 0; ch < 2; ch++) { const x = b.getChannelData(Math.min(ch, b.numberOfChannels - 1)), r = rate * b.sampleRate / sr; for (let i = 0; i < N; i++) { const p = i * r, k = Math.floor(p); if (k + 1 >= x.length) break; out[ch][i] += (x[k] * (1 - (p - k)) + x[k + 1] * (p - k)) / Math.sqrt(ns.length); } } }
    }
    let q = 0; const n = Math.floor(sr * 0.25); for (let i = 0; i < n; i++) q += out[0][i] ** 2 + out[1][i] ** 2; const g = 0.2 / Math.sqrt(q / n / 2 + 1e-9); for (const o of out) for (let i = 0; i < N; i++) o[i] = Math.tanh(o[i] * g) * Math.min(1, (N - i) / (sr * 0.05)); return out;
  });
  fx.lab.port.postMessage({ m: 'bufs', bufs: labBufs });
}
function labSetup() {
  ctx.audioWorklet.addModule('lab-worklet.js?v=' + Date.now()).then(() => {
    fx.lab = new AudioWorkletNode(ctx, 'mug-lab', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { src: LAB === 'spinT' ? 1 : 0 } }); fx.cut.connect(fx.lab).connect(fx.gate); fx.tap = gainNode(1); fx.tap.connect(fx.lab, 0, 1); for (const [id, s] of strips) labTap(id, s); const w = gainNode(LAB === 'spin' ? 0 : LAB === 'spinT' ? 0.2 : 0.14); if (LAB === 'voice') { const e = gainNode(0.35); fx.lab.connect(e).connect(echoIn); } setTimeout(() => { if (LAB === 'voice' || LAB === 'chop') labMake(); }, 300); fx.lab.connect(w).connect(reverbIn);
    fx.lab.port.onmessage = e => { const d = e.data; if (d.lag != null && LAB === 'spinT') ui.tell('scratch', fx.spun = (fx.spun || 0) + d.v * 0.016 * 1.1); if (d.lag != null && fx.mode === 'spin') { fx.lag = d.lag; fx.at = d.now - d.lag; ui.tell('scratch', fx.spun = (fx.spun || 0) + d.v * 0.016 * 1.1); } if (d.rub != null) ui.tell('scratch', d.rub * 1.6); };
  });
}
const labTap = (id, s) => { if (LAB === 'spinT' && fx.tap && !['kick', 'snare', 'hat'].includes(id) && !s.tapped) { s.tapped = true; s.on.connect(fx.tap); } };
// つぎの区切り（16分の1小節）の時刻
const gridAfter = t => { const e = line.find(x => x.t > t); return e ? e.t : nextT; };
function labDown() {
  if (!fx.lab) return; endTape(); const t = ctx.currentTime, h = heard(t) || { pos: 0, bar: 0 }; fx.downAt = t; fx.labBack = 0;
  if (LAB === 'spinT') { fx.labOn = true; fx.spun = 0; soloNow(t, 0.0015); fx.lab.port.postMessage({ m: 'spin', beat: 60 / S.bpm, phase: h.pos / 4 % 1, room: line.length ? Math.max(0, t - line[0].t) : 0, v: 5, turn: 2.2 }); return; }
  if (LAB === 'spin') { fx.mode = 'spin'; fx.lag = 0; fx.at = 0; fx.spun = 0; glide(fx.dry.gain, 0, 0.0015); fx.lab.port.postMessage({ m: 'spin', beat: 60 / S.bpm, phase: h.pos / 4 % 1, room: line.length ? Math.max(0, t - line[0].t) : 0, v: +(new URLSearchParams(location.search).get('v') || 5.5), turn: +(new URLSearchParams(location.search).get('turn') || 2.2) }); return; }
  labMake(); fx.labOn = true; fx.labLv = 1; soloNow(t, 0.004); fx.lab.port.postMessage({ m: 'cut', byEvent: LAB === 'voice', pat: LAB === 'voice' ? labTune(1) : PATS[LAB][1], sd: 15 / S.bpm, sw: S.sw, now: t, step: h.pos, bar: h.bar, vol: +(new URLSearchParams(location.search).get('vol') || 0.62) });
}
function labMove(v) { if (LAB === 'spin' || LAB === 'spinT' || !fx.labOn) return; const i = clamp(1 + Math.round(v / 55), 0, 2); if (i !== fx.labLv) { fx.labLv = i; fx.lab.port.postMessage({ m: 'pat', pat: LAB === 'voice' ? labTune(i) : PATS[LAB][i] }); } }
function labUp() {
  if (!fx.lab) return; const t = ctx.currentTime;
  if (LAB === 'spin') { if (fx.mode !== 'spin') return; const at = playing ? gridAfter(Math.max(t + 0.012, fx.downAt + 0.1)) : t + 0.012, me = fx.labBack = at; fx.lab.port.postMessage({ m: 'back', at }); const d = fx.dry.gain; d.cancelScheduledValues(t); d.setValueAtTime(0, t); d.setValueAtTime(0, at - 0.001); d.linearRampToValueAtTime(fx.echo ? 0 : 1, at + 0.002); visual(at, () => { if (fx.labBack === me && fx.mode === 'spin') landed(); }); return; }
  if (LAB === 'spinT') { const at = playing ? gridAfter(Math.max(t + 0.012, fx.downAt + 0.1)) : t + 0.012; fx.labOn = false; fx.lab.port.postMessage({ m: 'back', at }); soloNow(at, 0.0012); return; }
  fx.labOn = false; soloNow(t, 0.004); fx.lab.port.postMessage({ m: 'back', at: t });
}
