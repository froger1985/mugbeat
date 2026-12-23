// スクラッチとちぢめる：直前の音をつかんで、こすったり、くり返したりする
class Grab extends AudioWorkletProcessor {
  constructor() {
    super();
    this.N = Math.floor(sampleRate * 2.5);
    this.ring = [new Float32Array(this.N), new Float32Array(this.N)];
    this.snap = [new Float32Array(this.N), new Float32Array(this.N)];
    this.w = 0; this.mode = 'off'; this.g = 0; this.on = false;
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(d) {
    if (d.m === 'off') { if (d.mode === this.mode) this.on = false; return; }
    if (d.m === 'drag') { if (this.mode === 'scratch') { this.manual = true; this.goal = this.pos0 + d.sec * sampleRate; } return; }
    if (d.m === 'div') { this.setLen(d.div); return; }
    // つかむ：古い順に並べ直して写しをとる
    const N = this.N;
    for (let c = 0; c < 2; c++) {
      this.snap[c].set(this.ring[c].subarray(this.w), 0);
      this.snap[c].set(this.ring[c].subarray(0, this.w), N - this.w);
    }
    this.mode = d.m; this.on = true; this.g = 0; this.t = 0;
    this.beat = Math.min(N - 1, Math.round(d.beat * sampleRate));
    if (d.m === 'stutter') this.setLen(1);
    else {
      this.manual = false; this.vel = 0;
      this.phase = d.phase * this.beat;                       // 拍のどこで押したか
      this.throw = Math.min(this.beat * 0.45, sampleRate * 0.22);
      this.pos0 = this.pos = this.goal = this.loudest(N - Math.floor(sampleRate * 2), N - this.throw - 1, this.throw, Math.floor(sampleRate * 0.02));
    }
  }
  loudest(from, to, len, hop) {
    let best = -1, at = from;
    for (let s = Math.max(0, Math.floor(from)); s <= to; s += hop) {
      let q = 0;
      for (let i = 0; i < len; i += 16) { const v = this.snap[0][Math.floor(s + i)]; q += v * v; }
      if (q > best * 1.02) { best = q; at = s; }
    }
    return at;
  }
  // ちぢめる：直前の1拍を 1/div にして、その中のいちばん鳴っている所をくり返す
  setLen(div) {
    if (this.mode !== 'stutter') return;
    this.len = Math.max(64, Math.floor(this.beat / div));
    this.from = this.loudest(this.N - this.beat, this.N - this.len, this.len, this.len);
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0], N = this.N, n = out[0].length;
    for (let i = 0; i < n; i++) {
      this.ring[0][this.w] = inp[0] ? inp[0][i] : 0;
      this.ring[1][this.w] = inp[1] ? inp[1][i] : (inp[0] ? inp[0][i] : 0);
      if (++this.w >= N) this.w = 0;
    }
    if (this.mode === 'off') return true;
    const up = 1 / (sampleRate * 0.004);
    for (let i = 0; i < n; i++) {
      this.g = this.on ? Math.min(1, this.g + up) : this.g - up;
      if (this.g <= 0 && !this.on) { this.mode = 'off'; break; }
      let p, gain = this.g;
      if (this.mode === 'stutter') {
        const k = this.t % this.len, e = Math.min(this.len >> 2, 150);
        p = this.from + k;
        gain *= Math.min(1, k / e, (this.len - k) / e);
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
        const speed = Math.abs(this.pos - last);
        this.sp = (this.sp || 0) + (speed - (this.sp || 0)) * 0.01;
        gain *= 0.55 * Math.min(1, this.sp * 5);                     // 止まっているときは鳴らない
        p = ((this.pos % N) + N) % N;
      }
      const a = Math.floor(p), b = (a + 1) % N, r = p - a;
      for (let c = 0; c < out.length; c++) { const s = this.snap[c]; out[c][i] = (s[a] * (1 - r) + s[b] * r) * gain; }
      this.t++;
    }
    return true;
  }
}
registerProcessor('mug-grab', Grab);
