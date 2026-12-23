// スクラッチ・ちぢめる・テープ：直前の音をつかんで、こする・くり返す・遅くする
class Grab extends AudioWorkletProcessor {
  constructor() {
    super();
    this.N = Math.floor(sampleRate * 2.5);                    // つかむ長さ
    this.R = Math.floor(sampleRate * 12);                     // 覚えておく長さ（テープで長く遅らせるため）
    this.ring = [new Float32Array(this.R), new Float32Array(this.R)];
    this.snap = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0;                                               // これまでに入ってきた音の数
    this.mode = 'off'; this.g = 0; this.on = false;
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(d) {
    if (d.m === 'off') { if (d.mode === this.mode) this.on = false; return; }
    if (d.m === 'set') {                                      // 指の動き
      if (this.mode !== d.mode) return;
      if (d.sec != null) { this.manual = true; this.goal = this.pos0 + d.sec * sampleRate; }
      if (d.div != null) this.setLen(d.div);
      if (d.rate != null) this.rateTo = d.rate;
      if (d.floor != null) this.floor = d.floor;
      if (d.stop != null) this.stop = d.stop * sampleRate;
      return;
    }
    if (d.m === 'back') { if (this.mode === 'tape' && !this.spin) this.startSpin(); return; }
    this.mode = d.m; this.on = true; this.g = 0; this.t = 0;
    this.beat = Math.min(this.N - 1, Math.round(d.beat * sampleRate));
    if (d.m === 'tape') {
      this.tp = this.w; this.g = 1; this.speed = 1; this.floor = 0; this.stop = d.beat * sampleRate; this.spin = 0; this.u = 0;
      return;
    }
    for (let c = 0; c < 2; c++) for (let i = 0; i < this.N; i++) this.snap[c][i] = this.ring[c][(this.w - this.N + i + this.R * 2) % this.R];
    if (d.m === 'stutter') { this.rate = this.rateTo = 1; this.setLen(1); }
    else {
      this.manual = false; this.vel = 0; this.sp = 0;
      this.phase = d.phase * this.beat;                       // 拍のどこで押したか
      this.throw = Math.min(this.beat * 0.45, sampleRate * 0.22);
      this.pos0 = this.pos = this.goal = this.loudest(this.N - Math.floor(sampleRate * 2), this.N - this.throw - 1, this.throw, Math.floor(sampleRate * 0.02));
    }
  }
  startSpin() {                                               // テープを戻す：勢いよく回って、ちょうど今の音に追いつく
    this.spin = Math.floor(sampleRate * 0.45); this.k = 0;
    this.tp = this.w - 0.2122 * this.spin; this.g = 0;
  }
  loudest(from, to, len, hop) {
    let best = -1, at = Math.max(0, Math.floor(from));
    for (let s = at; s <= to; s += hop) {
      let q = 0;
      for (let i = 0; i < len; i += 16) { const v = this.snap[0][Math.floor(s + i)] || 0; q += v * v; }
      if (q > best * 1.02) { best = q; at = s; }
    }
    return at;
  }
  // ちぢめる：直前の1拍を 1/div にして、その中のいちばん鳴っている所をくり返す
  setLen(div) {
    if (this.mode !== 'stutter') return;
    this.len = Math.min(this.N - 1, Math.max(64, Math.floor(this.beat / div)));
    this.from = this.loudest(this.N - Math.max(this.beat, this.len), this.N - this.len, this.len, this.len);
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0], N = this.N, R = this.R, n = out[0].length, start = this.w;
    for (let i = 0; i < n; i++) {
      const k = (start + i) % R;
      this.ring[0][k] = inp[0] ? inp[0][i] : 0;
      this.ring[1][k] = inp[1] ? inp[1][i] : this.ring[0][k];
    }
    this.w = start + n;
    if (this.mode === 'off') return true;
    const up = 1 / (sampleRate * 0.004);
    for (let i = 0; i < n; i++) {
      this.g = this.on ? Math.min(1, this.g + up) : this.g - up;
      if (this.g <= 0 && !this.on) { this.mode = 'off'; break; }
      let p, gain = this.g, src = this.snap, M = N;
      if (this.mode === 'stutter') {
        this.rate += (this.rateTo - this.rate) * 0.001;
        const k = this.t % this.len, e = Math.min(this.len >> 2, 150);
        if (k === 0) this.q = 0;
        const q = this.q % this.len; this.q += this.rate;
        p = this.from + q;
        gain *= Math.min(1, k / e, (this.len - k) / e, this.rate > 1.02 ? Math.min(1, (q + 1) / 60, (this.len - q) / 60) : 1);
      } else if (this.mode === 'tape') {
        src = this.ring; M = R;
        const now = start + i;
        if (this.spin) {
          const u = Math.min(1, this.k / this.spin);
          this.speed = u < 1 ? 1 - Math.cos(1.5 * Math.PI * u) : 1;
          if (this.k === this.spin) { this.tp = now; this.port.postMessage('back'); }
          this.k++;
        } else {
          this.u = Math.min(1, this.u + 1 / this.stop);
          const want = Math.max(1 - Math.pow(this.u, 2.2), this.floor);
          this.speed += (want - this.speed) * 0.002;
          if (now - this.tp > R - sampleRate) this.tp += this.beat * 4;   // 遅れすぎたら4拍ぶん飛ばす
        }
        p = Math.min(this.tp, now); this.tp += this.speed;
        gain *= Math.min(1, this.speed * 6);
      } else {
        const last = this.pos;
        if (this.manual) {
          this.vel += ((this.goal - this.pos) * 0.0016 - this.vel) * 0.01;
          this.vel = Math.max(-5, Math.min(5, this.vel));
          this.pos += this.vel;
        } else {                                              // 自動：拍に合わせて「キュッ キュキュ」
          const q = ((this.phase + this.t) % this.beat) / this.beat;
          const a = q < 0.5 ? q / 0.5 : ((q - 0.5) % 0.25) / 0.25;
          const to = this.pos0 + this.throw * (q < 0.5 ? 1 : 0.6) * 0.5 * (1 - Math.cos(2 * Math.PI * a));
          this.pos += (to - this.pos) * 0.05;
        }
        this.sp += (Math.abs(this.pos - last) - this.sp) * 0.01;
        gain *= 0.55 * Math.min(1, this.sp * 5);              // 止まっているときは鳴らない
        p = this.pos;
      }
      p = ((p % M) + M) % M;
      const a = Math.floor(p), b = (a + 1) % M, r = p - a;
      const near = this.mode === 'tape' && this.tp - this.speed >= start + i;      // 今の音に追いついているときは先を読まない
      for (let c = 0; c < out.length; c++) { const s = src[c]; out[c][i] = (near ? s[a] : s[a] * (1 - r) + s[b] * r) * gain; }
      this.t++;
    }
    return true;
  }
}
registerProcessor('mug-grab', Grab);
