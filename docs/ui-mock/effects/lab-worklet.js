// 見本用：スクラッチの新しい案。
// spin … 曲をつかんで、ギュルッと巻き戻す。離すと、裏で進んでいた曲へスッと戻る
// cut  … 決まった音（声・メロディの楽器）を、拍に合わせた型でこする。フェーダーの開け閉めは自動
class Lab extends AudioWorkletProcessor {
  constructor(o) {
    super(); this.R = Math.floor(sampleRate * 20); this.ring = [new Float32Array(this.R), new Float32Array(this.R)]; this.w = this.R; this.src = (o && o.processorOptions && o.processorOptions.src) || 0; this.mode = 'off'; this.g = 0; this.end = 0; this.tell = 0; this.bufs = []; this.lp = [0, 0, 0, 0]; this.hp = [0, 0, 0, 0];
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(d) {
    if (d.m === 'bufs') { this.bufs = d.bufs; return; }
    if (d.m === 'back') { if (this.mode !== 'off') this.end = Math.max(1, Math.round(d.at * sampleRate)); return; }
    if (d.m === 'stop') { this.mode = 'off'; return; }
    if (d.m === 'pat') { this.pat = d.pat; return; }
    if (d.m === 'spin') this.spin(d); if (d.m === 'cut') this.cut(d);
  }
  read(c, i) { const k = i % this.R; return this.ring[c][k < 0 ? k + this.R : k]; }
  // 速く読むときに音がざらつかないよう、読む幅のぶんだけ、なだらかに平均する
  fine(get, len, pos, speed) {
    const s = Math.abs(speed); if (s <= 1.02) { const a = Math.floor(pos), r = pos - a; return get(a) * (1 - r) + get(a + 1) * r; }
    const W = s * 1.7, a = Math.ceil(pos - W), b = Math.floor(pos + W); let v = 0, q = 0; for (let i = a; i <= b; i++) { const h = 0.5 + 0.5 * Math.cos(Math.PI * (i - pos) / W); v += get(i) * h; q += h; } return v / q;
  }
  spin(d) {
    const B = this.beat = d.beat * sampleRate, V = this.V = d.v || 5.5, T = this.T = 0.028 * sampleRate; let D = (d.turn || 2.2); const want = (2 * d.phase) % 1; D = Math.floor(D - want + 0.5) + want; if (D < 1.4) D += 1;      // 落ち着いたあとの逆回転が、拍に合う所
    this.tau = (D * B + (V + 1) * T / 2) / (V - 1); this.mode = 'spin'; this.tp = this.w - 1; this.t = 0; this.end = 0; this.g = 1; this.lp.fill(0); this.hp.fill(0); this.low = Math.max(this.w - d.room * sampleRate, this.w - this.R + sampleRate * 2);
  }
  cut(d) { this.mode = 'cut'; this.pat = d.pat; this.byEvent = !!d.byEvent; this.sd = d.sd * sampleRate; this.sw = d.sw; this.step = d.step; this.t = Math.max(0, Math.round((currentTime - d.now) * sampleRate)); this.end = 0; this.g = 1; this.vol = d.vol; this.ev = null; this.pos = 0; this.sp = 0; this.open = 0; this.bar = d.bar; }
  process(inputs, outputs) {
    const inp = inputs[this.src || 0] || [], out = outputs[0], n = out[0].length, R = this.R, K = this.lp, H = this.hp;
    for (let i = 0; i < n; i++) {
      const k = this.w % R; this.ring[0][k] = inp[0] ? inp[0][i] : 0; this.ring[1][k] = inp[1] ? inp[1][i] : this.ring[0][k]; this.w++;
      if (this.mode === 'off') continue;
      if (this.end && currentFrame + i >= this.end) { this.g -= 1 / (sampleRate * 0.003); if (this.g <= 0) { this.mode = 'off'; continue; } }
      if (this.mode === 'spin') {
        const x = Math.min(1, this.t / this.T), s = x * x * (3 - 2 * x), v = (-1 - (this.V - 1) * Math.exp(-this.t / this.tau)) * s + (1 - s); this.tp += v; this.v = v;
        if (this.tp < this.low + 4) { const bar = this.beat * 4; this.tp += Math.floor((this.w - 1 - this.tp) / bar) * bar; if (this.tp > this.w - 20) this.tp = this.w - 20; }
        const a = Math.abs(v), top = 1 - Math.exp(-2 * Math.PI * (a > 1.5 ? 8500 : 16000) / sampleRate), gain = this.g * (1 - 0.32 * Math.min(1, (a - 1) / 4));
        for (let c = 0; c < out.length; c++) { let y = this.fine(j => this.read(c, j), 0, this.tp, v); K[c] += (y - K[c]) * top; K[c + 2] += (K[c] - K[c + 2]) * top; y = K[c + 2]; H[c] += (y - H[c]) * 0.004; out[c][i] = (y - H[c]) * gain; }
      } else {
        // いま何マス目か（はねも含む）
        const g = this.step + this.t / this.sd, no = this.bar + Math.floor(g / 16), P = this.pat[no % this.pat.length], g2 = g % 16;
        let cur = null; for (const q of P) { const st = q.at + (q.at % 2 >= 1 ? this.sw : 0); if (g2 >= st && g2 < st + q.len) { cur = q; cur.u = (g2 - st) / q.len; break; } }
        if (cur !== this.ev) { this.ev = cur; if (cur && cur.from != null) { this.pos = cur.from * sampleRate; this.sp = cur.k === 'd' ? 1 : 0; } }
        let want = 0, gate = 0;
        if (cur) {
          const u = cur.u, arc = Math.pow(Math.sin(Math.PI * Math.min(1, u / (cur.hold || .92))), 0.7) || 0;
          const R0 = cur.r || 1;
          if (cur.k === 'd') { want = (cur.v || 1) * R0; gate = u < (cur.hold || .86) ? 1 : 0; }
          if (cur.k === 'n') { const x = u * cur.len * this.sd / sampleRate; want = R0 * (1 - 0.75 * Math.exp(-x / 0.012) + 0.45 * Math.exp(-(((x - 0.035) / 0.018) ** 2))); gate = u < (cur.hold || .86) ? 1 : 0; }
          if (cur.k === 'f') { want = (cur.v || 2) * R0 * arc; gate = u > .04 && u < (cur.hold || .8) ? 1 : 0; }
          if (cur.k === 'b') { want = -(cur.v || 2) * R0 * arc; gate = u > .06 && u < (cur.hold || .8) ? 1 : 0; }
          if (cur.k === 't') { want = (cur.v || 1) * R0; const z = (u * cur.n) % 1; gate = z < .58 ? 1 : 0; }
          gate *= cur.a == null ? 1 : cur.a;
        }
        this.sp += (want - this.sp) * (1 - Math.exp(-1 / (sampleRate * 0.0025))); this.pos = Math.max(0, this.pos + this.sp); this.open += (gate - this.open) * (1 - Math.exp(-1 / (sampleRate * (gate > this.open ? 0.0008 : 0.0022))));
        const B = this.byEvent ? this.bufs[cur ? this.which = cur.b : this.which || 0] : this.bufs[no % this.bufs.length]; if (B) for (let c = 0; c < out.length; c++) { const x = B[c % B.length]; out[c][i] = this.fine(j => j >= 0 && j < x.length ? x[j] : 0, 0, this.pos, this.sp) * this.open * this.g * this.vol; }
      }
      this.t++;
    }
    if (this.mode !== 'off' && (this.tell += n) >= 768) { this.tell = 0; this.port.postMessage(this.mode === 'spin' ? { now: currentTime + n / sampleRate, lag: (this.w - 1 - this.tp) / sampleRate, v: this.v } : { rub: this.pos / sampleRate }); }
    return true;
  }
}
registerProcessor('mug-lab', Lab);
