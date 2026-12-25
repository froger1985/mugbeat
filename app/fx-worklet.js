// 1つめ（mug-grab）：鳴った音をずっと覚えておき、読み直す部品（テープ・スタッター）。曲の進みごと動かす。離したら、その場所から元の速さで続ける。
// 離したあとは、曲の拍とぴったり重なる所（拍の長さの何倍か戻った所）に着地する。
// 続きの曲を鳴らす用意ができたら（off）、覚えた音の「先に進んでいた分」を切り捨てて、ふつうの曲につなぐ。
// 2つめ（mug-rub）：スクラッチ。メロディの並びのまま、声をレコードのようにこする。
class Grab extends AudioWorkletProcessor {
  constructor() {
    super();
    this.R = Math.floor(sampleRate * 20);                      // 覚えておく長さ
    this.N = Math.floor(sampleRate * 2.5);                     // スタッター用に切り取る長さ
    this.ring = [new Float32Array(this.R), new Float32Array(this.R)];
    this.w = this.R;                                           // 次に書く場所（増え続ける番号）
    this.mode = 'off'; this.phase = 'hold'; this.g = 0; this.on = false; this.tp = 0; this.speed = 1; this.offAt = 0; this.next = null; this.tell = 0; this.stuck = false;
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(d) {
    if (d.m === 'off') { this.offAt = Math.max(1, Math.round(d.at * sampleRate)); this.cut = d.cut; return; }      // d.at の瞬間に、ふつうの曲へつなぐ
    if (d.m === 'stop') { this.on = false; this.offAt = 0; this.next = null; return; }
    if (d.m === 'set') {                                       // 指の動き
      if (this.next && this.next.m === d.mode) { Object.assign(this.next, d, { m: this.next.m }); return; }
      if (this.mode !== d.mode || this.phase !== 'hold') return;
      if (d.speed != null) this.hand = d.speed;
      if (d.div != null) this.setLen(d.div); return;
    }
    if (d.m === 'back') {                                      // 離した
      if (this.next && this.next.m === d.mode) { this.next = null; this.port.postMessage({ steady: 0, samples: 0 }); return; }
      if (this.mode === d.mode && this.phase === 'hold') this.release(); return;
    }
    if (this.offAt) { this.next = d; return; }                 // つなぐ途中なら、つながってから始める
    this.start(d);
  }
  start(d) {
    if (this.mode === 'off') { this.tp = this.w - 1; this.g = 0; }
    this.mode = d.m; this.phase = 'hold'; this.on = true; this.speed = 1; this.beat = Math.min(this.N - 1, Math.round(d.beat * sampleRate));
    this.low = Math.max(this.w - d.room * sampleRate, this.w - this.R + sampleRate * 2);      // これより前には戻れない（曲の始まり）
    if (d.m === 'tape') { this.hand = d.speed == null ? 1 : d.speed; this.caught = false; }
    if (d.m === 'stutter') { this.end = Math.round(this.tp); this.setLen(d.div || 1); }
  }
  release() {
    if (this.mode === 'stutter') { this.speed = 1; this.steady(); return; }      // くり返していた所から、そのまま続ける
    this.v0 = this.speed; this.phase = 'free'; this.u = 0; this.D = Math.round(sampleRate * 0.35);
    this.aim(0); for (let k = 0; k < 3 && Math.abs(this.fix) * 1.5 > this.D; k++) { this.D = Math.round(Math.abs(this.fix) * 1.5); this.aim(0); }      // 直す量が多いときは、ゆっくり直す
  }
  // 着地する所を、いちばん近い拍にそろえる。x：落ち着くまでの道のりの、いまの位置（0〜1）
  aim(x) {
    const lag = this.w - 1 - this.tp + this.D * (1 - this.v0) * (1 - x) ** 4 / 4, most = Math.min(this.w - 1 + this.D * (1 - x) - this.low, this.R - sampleRate * 1.5);
    this.x0 = x; if (!x && lag > most) { this.fix = 0; return; }                                     // 曲の始まりで止まっている：動き出してから合わせる
    let to = Math.max(0, Math.round(lag / this.beat)) * this.beat; while (to > most && to > 0) to = Math.max(0, to - this.beat); this.fix = lag - to;
  }
  steady() { this.phase = 'run'; this.speed = 1; this.tp = Math.min(this.w - 1, Math.max(this.w - this.R + sampleRate, Math.round(this.tp))); this.port.postMessage({ steady: (this.w - 1 - this.tp) / sampleRate, samples: this.w - 1 - this.tp }); }
  read(c, i) { const k = i % this.R; return this.ring[c][k < 0 ? k + this.R : k]; }
  loudest(from, to, len, hop) {
    let best = -1, at = Math.floor(from);
    for (let s = at; s <= to; s += hop) { let q = 0; for (let i = 0; i < len; i += 16) { const v = this.read(0, Math.floor(s + i)); q += v * v; } if (q > best * 1.02) { best = q; at = s; } }
    return at;
  }
  // スタッター：押した瞬間の直前の1拍を 1/div にして、その中のいちばん鳴っている所をくり返す
  setLen(div) { this.len = Math.min(this.N - 1, Math.max(64, Math.floor(this.beat / div))); this.from = this.loudest(this.end - Math.max(this.beat, this.len), this.end - this.len, this.len, this.len); this.k = 0; this.port.postMessage({ loop: [currentTime - (this.w - this.from) / sampleRate, this.len / sampleRate] }); }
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
      } else if (this.mode === 'tape') {
        this.speed += (this.hand - this.speed) * 0.0012; this.move(this.speed, edge); gain *= this.stuck ? 0 : Math.min(1, Math.abs(this.speed) * 6);
        if (this.hand > 1 && !this.caught && edge - this.tp < 2) { this.caught = true; this.port.postMessage({ caught: true }); }      // 早回しで、いまに追いついた
      }
      else { const e = Math.min(this.len >> 2, 150); this.tp = this.from + this.k; gain *= Math.min(1, (this.k + 1) / e, (this.len - this.k) / e); if (++this.k >= this.len) this.k = 0; }
      const a = Math.floor(this.tp), r = this.tp - a, near = a >= edge;      // まだ来ていない音は読まない
      for (let c = 0; c < out.length; c++) { const s = this.read(c, a); out[c][i] = (near || !r ? s : s * (1 - r) + this.read(c, a + 1) * r) * gain; }
    }
    if (this.mode !== 'off' && (this.tell += n) >= 1024) { this.tell = 0; this.port.postMessage({ now: currentTime + n / sampleRate, lag: (this.w - 1 - this.tp) / sampleRate }); }
    return true;
  }
  move(v, edge) { this.tp += v; this.stuck = false; if (this.tp > edge) this.tp = edge; if (this.tp < this.low) { this.tp = this.low; this.stuck = true; } if (this.tp < this.w - this.R + sampleRate) this.tp = this.w - this.R + sampleRate; }
}
registerProcessor('mug-grab', Grab);

// 1小節ぶんの動き（ev）を先に受けとっておき、時刻どおりにこする。ev の中身は
//   s・e：何マス目から何マス目まで　b：どの声か　r：読む速さ（＝高さ）　a：大きさ　hold：フェーダーを閉じる所（0〜1）
//   k：n＝前へこすって鳴らす／b＝後ろへ「キュッ」と戻す／t＝フェーダーで n 回に細かく切る　from：声の頭から何秒の所か（なければ、いまの所から）
class Rub extends AudioWorkletProcessor {
  constructor() {
    super(); this.voice = []; this.bars = []; this.on = false; this.g = 0; this.open = 0; this.pos = 0; this.sp = 0; this.cur = null; this.buf = null; this.tell = 0; this.k = 1 - Math.exp(-1 / (sampleRate * 0.0025)); this.up = 1 - Math.exp(-1 / (sampleRate * 0.0008)); this.down = 1 - Math.exp(-1 / (sampleRate * 0.0022));
    this.port.onmessage = ({ data: d }) => {
      if (d.m === 'voice') this.voice = d.voice;
      if (d.m === 'on') { this.on = true; this.bars = []; this.cur = null; this.open = 0; }
      if (d.m === 'off') this.on = false;
      if (d.m === 'bar') { const i = this.bars.findIndex(b => Math.abs(b.at - d.at) < 0.01); if (i >= 0) this.bars[i] = d; else this.bars.push(d); this.bars.sort((a, b) => a.at - b.at); }
    };
  }
  // 速く読むときは、読む幅のぶんだけ、なだらかに平均する（そのまま読むと、にせの高い音が混ざってざらつく）
  read(x, pos, speed) {
    const s = Math.abs(speed); if (s <= 1.02) { const a = Math.floor(pos), r = pos - a; return (x[a] || 0) * (1 - r) + (x[a + 1] || 0) * r; }
    const w = s * 1.7, to = Math.floor(pos + w); let v = 0, q = 0; for (let i = Math.ceil(pos - w); i <= to; i++) { const h = 0.5 + 0.5 * Math.cos(Math.PI * (i - pos) / w); v += (x[i] || 0) * h; q += h; } return v / q;
  }
  process(_, outputs) {
    const out = outputs[0], n = out[0].length, fade = 1 / (sampleRate * 0.003); if (!this.on && this.g <= 0) return true;
    for (let i = 0; i < n; i++) {
      this.g = this.on ? Math.min(1, this.g + fade) : Math.max(0, this.g - fade); const now = currentTime + i / sampleRate;
      while (this.bars.length > 1 && now >= this.bars[1].at) { this.bars.shift(); this.cur = null; }
      const B = this.bars[0]; if (!B || now < B.at) continue;
      const g = (now - B.at) / B.sd % 16; let c = this.cur;
      if (c ? g < c.s || g >= c.e : !(i & 7)) { c = B.ev.find(q => g >= q.s && g < q.e) || null; if (c && c !== this.cur) { this.buf = this.voice[c.b]; if (c.from != null) { this.pos = c.from * sampleRate; this.sp = 0; } } this.cur = c; }
      let want = 0, gate = 0;
      if (c) {
        const u = (g - c.s) / (c.e - c.s), hold = c.hold || 0.86;
        if (c.k === 'n') { const x = (g - c.s) * B.sd; want = c.r * (1 - 0.75 * Math.exp(-x / 0.012) + 0.45 * Math.exp(-(((x - 0.035) / 0.018) ** 2))); gate = u < hold ? 1 : 0; }
        else if (c.k === 'b') { want = -2 * c.r * Math.sin(Math.PI * Math.min(1, u / hold)) ** 0.7; gate = u > 0.06 && u < hold ? 1 : 0; }
        else { want = c.r; gate = u * c.n % 1 < 0.58 ? 1 : 0; }
        gate *= c.a || 1;
      }
      this.sp += (want - this.sp) * this.k; this.pos = Math.max(0, this.pos + this.sp); this.open += (gate - this.open) * (gate > this.open ? this.up : this.down);
      if (this.buf) for (let ch = 0; ch < out.length; ch++) out[ch][i] = this.read(this.buf[ch], this.pos, this.sp) * this.open * this.g * B.vol;
    }
    if ((this.tell += n) >= 768) { this.tell = 0; this.port.postMessage(this.pos / sampleRate); } return true;
  }
}
registerProcessor('mug-rub', Rub);
