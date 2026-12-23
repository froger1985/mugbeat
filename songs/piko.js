// ピコピコ：最初の版で好評だった音を、そのまま使う
(root => {
'use strict';
// ===================== 音を作る =====================
const highpass = (fc, sr) => {
  const rc = 1 / (2 * Math.PI * fc), a = rc / (rc + 1 / sr);
  let px = 0, py = 0;
  return x => { const y = a * (py + x - px); px = x; py = y; return y; };
};
const WAVES = {                              // 倍音 h（1から）の強さ
  saw: h => 1 / h,
  square: h => (h % 2 ? 1 / h : 0),
  round: h => [1, 0.7, 0.45, 0.28, 0.16, 0.09, 0.05][h - 1] || 0,
  organ: h => ({ 1: 1, 2: 0.7, 3: 0.35, 4: 0.35, 6: 0.15, 8: 0.12 })[h] || 0,
  bell: h => ({ 1: 1, 2: 0.25, 4: 0.3, 7: 0.1 })[h] || 0,
};

// 音程のある音。くり返しの長さの中に波がぴったり入る高さにして、つなぎ目が出ないようにする
function tone(o, sr) {
  const cycles = o.cycles || 32, det = o.detune || [0];
  const loop = Math.round(cycles * sr / o.f), start = Math.floor(sr * 0.6), len = start + loop;
  const out = new Float32Array(len), table = new Float32Array(loop);
  const nh = Math.min(o.n || 10, Math.floor(sr * 0.4 / (o.f * 1.05)));
  const wave = WAVES[o.wave];
  // 明るい部分（高い倍音）は頭だけ強くする
  const bright = new Float32Array(loop);
  for (let h = 1; h <= nh; h++) {
    const a = wave(h);
    if (!a) continue;
    const keep = 1 / (1 + (h - 1) * (o.dull || 0));
    det.forEach((d, k) => {
      const w = 2 * Math.PI * (cycles + d) * h / loop, ph = k * 1.7;
      for (let i = 0; i < loop; i++) {
        const v = a * Math.sin(w * i + ph);
        table[i] += v * keep; bright[i] += v * (1 - keep);
      }
    });
  }
  for (let i = 0; i < len; i++) {
    const t = i / sr, j = i % loop;
    const env = o.sus + (1 - o.sus) * Math.exp(-t / o.dec);
    out[i] = (table[j] + bright[j] * Math.exp(-t / 0.09)) * env * Math.min(1, t / (o.att || 0.004));
  }
  return { data: out, loopStart: start / sr, loopEnd: len / sr };
}

function kick(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len));
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    ph += 2 * Math.PI * (o.f1 + (o.f0 - o.f1) * Math.exp(-t / o.fd)) / sr;
    const v = Math.sin(ph) * Math.exp(-t / o.dec) + (o.click || 0) * (Math.random() * 2 - 1) * Math.exp(-t / 0.003);
    out[i] = o.drive ? Math.tanh(v * o.drive) : v;
  }
  return { data: out };
}
function snare(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len)), h = highpass(o.hp, sr);
  let held = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    if (!o.hold || i % o.hold === 0) held = Math.random() * 2 - 1;
    let env = Math.exp(-t / o.dec);
    if (o.clap) env = t < 0.024 ? Math.exp(-(t % 0.012) / 0.004) : Math.exp(-(t - 0.024) / o.dec);   // 手拍子：3回はじける
    const tri = 2 * Math.abs(2 * ((t * 190) % 1) - 1) - 1;
    out[i] = h(held) * env + tri * (o.tone || 0) * Math.exp(-t / 0.03);
  }
  return { data: out };
}
function hat(o, sr) {
  const out = new Float32Array(Math.floor(sr * o.len)), a = highpass(o.hp, sr), b = highpass(o.hp, sr);
  let held = 0;
  for (let i = 0; i < out.length; i++) {
    if (!o.hold || i % o.hold === 0) held = Math.random() * 2 - 1;
    out[i] = b(a(held)) * Math.exp(-i / sr / o.dec);
  }
  return { data: out };
}
const MAKERS = { kick, snare, hat, bass: tone, melody: tone };

function renderSound(role, o, sr) {
  const r = MAKERS[role](o, sr), d = r.data, n = d.length;
  let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(d[i]));
  const g = o.level / (pk || 1), fade = Math.floor(sr * 0.005);
  for (let i = 0; i < n; i++) d[i] *= g * (r.loopEnd || i < n - fade ? 1 : (n - i) / fade);
  return r;
}


const C3 = 130.813, C5 = 523.251, SR = root.DSP ? root.DSP.SR : 44100;
const P = { sound: {
      kick: { f0: 420, f1: 60, fd: 0.03, dec: 0.06, len: 0.2, drive: 3, level: 0.65 },
      snare: { hp: 500, dec: 0.045, hold: 7, len: 0.2, level: 0.42 },
      hat: { hp: 5000, dec: 0.01, hold: 3, len: 0.06, level: 0.18 },
      bass: { f: C3, wave: 'square', n: 15, sus: 0.8, dec: 0.1, level: 0.3 },
      melody: { f: C5, wave: 'square', n: 17, sus: 0.7, dec: 0.1, level: 0.26 },
    } };
let snd = null;
const sound = r => { snd = snd || {}; if (!snd[r]) { const x = renderSound(r, P.sound[r], SR); snd[r] = { buf: x.data, sr: SR, ls: x.loopStart * SR, le: x.loopEnd * SR, semi: 0, r: 0.05 }; } return snd[r]; };
root.PIKO = sound;
})(typeof self !== 'undefined' ? self : globalThis);
