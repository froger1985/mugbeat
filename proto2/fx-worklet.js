// レコードのように、曲を手で動かす部品（テープ・ちぢめる・スクラッチ）。
// 鳴った音をずっと覚えておき、指で動かした場所から読み直す。離したら、その場所から元の速さで続ける。
// 離したあとは、曲の拍とぴったり重なる所（拍の長さの何倍か戻った所）に着地する。
// 続きの曲を鳴らす用意ができたら（off）、覚えた音の「先に進んでいた分」を切り捨てて、ふつうの曲につなぐ。
class Grab extends AudioWorkletProcessor {
  constructor() {
    super();
    this.R = Math.floor(sampleRate * 20);                      // 覚えておく長さ
    this.N = Math.floor(sampleRate * 2.5);                     // ちぢめる用に切り取る長さ
    this.ring = [new Float32Array(this.R), new Float32Array(this.R)];
    this.w = this.R;                                           // 次に書く場所（増え続ける番号）
    this.mode = 'off'; this.phase = 'hold'; this.g = 0; this.on = false; this.tp = 0; this.speed = 1; this.offAt = 0; this.next = null; this.tell = 0; this.stuck = false; this.thin = 0; this.lo = [0, 0, 0, 0]; this.cutK = 1 - Math.exp(-2 * Math.PI * 270 / sampleRate);
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(d) {
    if (d.m === 'off') { this.offAt = Math.max(1, Math.round(d.at * sampleRate)); this.cut = d.cut; return; }      // d.at の瞬間に、ふつうの曲へつなぐ
    if (d.m === 'stop') { this.on = false; this.offAt = 0; this.next = null; return; }
    if (d.m === 'set') {                                       // 指の動き
      if (this.next && this.next.m === d.mode) { Object.assign(this.next, d, { m: this.next.m }); return; }
      if (this.mode !== d.mode || this.phase !== 'hold') return;
      if (d.speed != null) this.hand = d.speed;
      if (d.sec != null) { this.manual = true; this.goal = this.tp0 + d.sec * sampleRate; }
      if (d.div != null) this.setLen(d.div); return;
    }
    if (d.m === 'back') {                                      // 離した：v は指の勢い（1＝ふつうの速さ、マイナス＝戻る向き）
      if (this.next && this.next.m === d.mode) { this.next = null; this.port.postMessage({ steady: 0, samples: 0 }); return; }
      if (this.mode === d.mode && this.phase === 'hold') this.release(d.v); return;
    }
    if (this.offAt) { this.next = d; return; }                 // つなぐ途中なら、つながってから始める
    this.start(d);
  }
  start(d) {
    if (this.mode === 'off') { this.tp = this.w - 1; this.g = 0; }
    this.mode = d.m; this.phase = 'hold'; this.on = true; this.speed = 1; this.t = 0; this.beat = Math.min(this.N - 1, Math.round(d.beat * sampleRate));
    this.tp0 = this.tp; this.low = Math.max(this.w - d.room * sampleRate, this.w - this.R + sampleRate * 2);      // これより前には戻れない（曲の始まり）
    if (d.m === 'tape') this.hand = d.speed == null ? 1 : d.speed;
    if (d.m === 'stutter') { this.end = Math.round(this.tp); this.setLen(d.div || 1); }
    if (d.m === 'scratch') {
      this.manual = false; this.vel = 0; this.sp = 0; this.at = d.phase * this.beat; this.throw = Math.min(this.beat * 0.45, sampleRate * 0.22);
      this.home = this.tp = this.loudest(Math.max(this.low, this.tp - sampleRate * 1.6), this.tp - this.throw, this.throw, Math.floor(sampleRate * 0.02));
      if (d.sec != null) { this.manual = true; this.goal = this.tp0 + d.sec * sampleRate; }
    }
  }
  release(v) {
    if (this.mode === 'stutter') { this.speed = 1; this.steady(); return; }      // くり返していた所から、そのまま続ける
    if (this.mode === 'scratch' && !this.manual) this.tp = this.tp0;             // 押しただけなら、押した所から続ける
    this.v0 = this.mode === 'scratch' ? (v ? v : Math.max(-2, Math.min(2, this.vel))) : this.speed;                       // v：はじいた勢い（0＝はじいていない）
    this.phase = 'free'; this.u = 0; this.D = Math.round(sampleRate * Math.max(this.mode === 'tape' ? 0.35 : 0.3, v && this.mode === 'scratch' ? 0.12 + 0.2 * Math.abs(v - 1) : 0));
    this.aim(0); for (let k = 0; k < 3 && Math.abs(this.fix) * 1.5 > this.D; k++) { this.D = Math.round(Math.abs(this.fix) * 1.5); this.aim(0); }      // 直す量が多いときは、ゆっくり直す
  }
  // 着地する所を、いちばん近い拍にそろえる。x：落ち着くまでの道のりの、いまの位置（0〜1）
  aim(x) {
    const lag = this.w - 1 - this.tp + this.D * (1 - this.v0) * (1 - x) ** 4 / 4, most = Math.min(this.w - 1 + this.D * (1 - x) - this.low, this.R - sampleRate * 1.5);
    this.x0 = x; if (!x && lag > most) { this.fix = 0; return; }                                     // 曲の始まりより前まで戻る勢い：ぶつかってから合わせる
    let to = Math.max(0, Math.round(lag / this.beat)) * this.beat; while (to > most && to > 0) to = Math.max(0, to - this.beat); this.fix = lag - to;
  }
  steady() { this.phase = 'run'; this.speed = 1; this.tp = Math.min(this.w - 1, Math.max(this.w - this.R + sampleRate, Math.round(this.tp))); this.port.postMessage({ steady: (this.w - 1 - this.tp) / sampleRate, samples: this.w - 1 - this.tp }); }
  read(c, i) { const k = i % this.R; return this.ring[c][k < 0 ? k + this.R : k]; }
  loudest(from, to, len, hop) {
    let best = -1, at = Math.floor(from);
    for (let s = at; s <= to; s += hop) { let q = 0; for (let i = 0; i < len; i += 16) { const v = this.read(0, Math.floor(s + i)); q += v * v; } if (q > best * 1.02) { best = q; at = s; } }
    return at;
  }
  // ちぢめる：押した瞬間の直前の1拍を 1/div にして、その中のいちばん鳴っている所をくり返す
  setLen(div) { this.len = Math.min(this.N - 1, Math.max(64, Math.floor(this.beat / div))); this.from = this.loudest(this.end - Math.max(this.beat, this.len), this.end - this.len, this.len, this.len); this.k = 0; }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0], n = out[0].length, R = this.R, up = 1 / (sampleRate * 0.004);
    for (let i = 0; i < n; i++) {
      if (this.offAt && currentFrame + i >= this.offAt) {      // つなぐ：先に進んでいた分を捨てる
        this.offAt = 0; this.w -= this.cut; if (this.cut) this.tp = this.w - 1;
        if (this.next) { const d = this.next; this.next = null; this.start(d); } else this.on = false;
      }
      const k = this.w % R; this.ring[0][k] = inp[0] ? inp[0][i] : 0; this.ring[1][k] = inp[1] ? inp[1][i] : this.ring[0][k]; this.w++;
      if (this.mode === 'off') continue;
      this.g = this.on ? Math.min(1, this.g + up) : this.g - up; if (this.g <= 0 && !this.on) { this.mode = 'off'; continue; }
      let gain = this.g; const edge = this.w - 1;
      if (this.phase === 'run') this.tp++;
      else if (this.phase === 'free') {                        // 離したあと：勢いのぶん回ってから、ふつうの速さに落ち着く
        const x = Math.min(1, ++this.u / this.D), e = 1 - (1 - x) ** 3, y = Math.min(1, (x - this.x0) / Math.max(0.01, 1 - this.x0)), was = this.stuck;
        this.speed = this.v0 + (1 - this.v0) * e + this.fix * 6 * y * (1 - y) / (this.D * Math.max(0.01, 1 - this.x0)); this.move(this.speed, edge); if (was && !this.stuck) this.aim(x);      // 曲の始まりにぶつかったら、離れるときに合わせ直す
        gain *= this.stuck ? 0 : Math.min(1, Math.abs(this.speed) * 5); if (x === 1) this.steady();
      } else if (this.mode === 'tape') { this.speed += (this.hand - this.speed) * 0.0012; this.move(this.speed, edge); gain *= this.stuck ? 0 : Math.min(1, Math.abs(this.speed) * 6); }
      else if (this.mode === 'stutter') { const e = Math.min(this.len >> 2, 150); this.tp = this.from + this.k; gain *= Math.min(1, (this.k + 1) / e, (this.len - this.k) / e); if (++this.k >= this.len) this.k = 0; }
      else {
        const last = this.tp;
        if (this.manual) { this.vel += ((this.goal - this.tp) * 0.0016 - this.vel) * 0.01; this.vel = Math.max(-9, Math.min(9, this.vel)); this.move(this.vel, edge); }
        else {                                                 // 押しただけ：拍に合わせて「キュッ キュキュ」
          const q = ((this.at + this.t) % this.beat) / this.beat, a = q < 0.5 ? q / 0.5 : ((q - 0.5) % 0.25) / 0.25, to = this.home + this.throw * (q < 0.5 ? 1 : 0.6) * 0.5 * (1 - Math.cos(2 * Math.PI * a)); this.tp += (to - this.tp) * 0.05;
        }
        this.sp += (Math.abs(this.tp - last) - this.sp) * 0.01; gain *= Math.min(1, this.sp * 5) * (this.manual ? 0.85 : 0.6);      // 止めている間は鳴らない
      }
      const a = Math.floor(this.tp), r = this.tp - a, near = a >= edge;      // まだ来ていない音は読まない
      this.thin += ((this.mode === 'scratch' && this.phase === 'hold' ? 1 : 0) - this.thin) * 0.002;      // こすっている間は、低い音をぬいて「キュッ」とさせる
      for (let c = 0; c < out.length; c++) {
        const s = this.read(c, a), v = near || !r ? s : s * (1 - r) + this.read(c, a + 1) * r, z = this.lo; z[c] += (v - z[c]) * this.cutK; const h = v - z[c]; z[c + 2] += (h - z[c + 2]) * this.cutK;
        out[c][i] = (v + ((h - z[c + 2]) * 2 - v) * this.thin) * gain;
      }
      this.t++;
    }
    if (this.mode !== 'off' && (this.tell += n) >= 1024) { this.tell = 0; this.port.postMessage({ now: currentTime + n / sampleRate, lag: (this.w - 1 - (this.mode === 'scratch' && this.phase === 'hold' && !this.manual ? this.tp0 : this.tp)) / sampleRate }); }
    return true;
  }
  move(v, edge) { this.tp += v; this.stuck = false; if (this.tp > edge) this.tp = edge; if (this.tp < this.low) { this.tp = this.low; this.stuck = true; } if (this.tp < this.w - this.R + sampleRate) this.tp = this.w - this.R + sampleRate; }
}
registerProcessor('mug-grab', Grab);
