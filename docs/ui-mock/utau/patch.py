import re,time,shutil
for f in('app/engine.js','app/index.html','app/sing.js'): shutil.copy({'app/sing.js':'/tmp/claude-0/s/000890258505/scratchpad/sing/sing.js'}.get(f,'/home/user/mugbeat/'+f),'/tmp/claude-0/s/000890258505/scratchpad/sing/lab/'+f)
L='/tmp/claude-0/s/000890258505/scratchpad/sing/lab/app/'
def edit(p,pairs):
    s=open(L+p,encoding='utf-8').read()
    for a,b in pairs: assert s.count(a)==1,(p,s.count(a),a[:80]); s=s.replace(a,b)
    open(L+p,'w',encoding='utf-8').write(s)
SING='''
// ---- うたう（試作） ----
const singers = new Map(), sung = new Map(), singer = c => { let a = singers.get(c.id); if (!a) { a = SING.analyze(c.data, c.sr); a.mid = SING.midi(a.med || 200); singers.set(c.id, a); } return a; };
const rmsOf = (y, sr) => { const w = Math.floor(sr * 0.05); let b = 1e-6, q = 0; for (let i = 0; i < y.length; i++) { q += y[i] * y[i] - (i >= w ? y[i - w] * y[i - w] : 0); if (i >= w && q > b) b = q; } return Math.sqrt(b / w); };
const both = (f, sr, goal) => { const [a, c] = f(0), b = f(0.09)[0], d = f(-0.09)[0], n = Math.max(a.length, b.length, d.length), buf = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }), g = goal / rmsOf(a, sr); [b, d].forEach((x, ch) => { const o = buf.getChannelData(ch); for (let i = 0; i < n; i++) o[i] = Math.tanh(((a[i] || 0) * 0.8 + (x[i] || 0) * 0.45) * g); }); return { buf, c }; };
const throwAt = (x, to, t, v) => { const s = t - x.c, now = ctx.currentTime + 0.004, at = Math.max(now, s); return fire(x.buf, to, at, v, { at: Math.max(0, at - s) }); };
const octave = (an, ms) => { const mean = ms.reduce((a, b) => a + b, 0) / ms.length; let k = 0, best = 99; for (const o of [-24, -12, 0]) { const d = Math.abs(mean + o - an.mid - 4); if (d < best) { best = d; k = o; } } return k; };
let lastSung = null;
function playSing(r, n, m, t, v, ch, sd) {
  const c = SND.cards.get(r.snd.card), an = singer(c), l = [...r.notes].sort((a, b) => a.pos - b.pos), i = l.indexOf(n), nx = l[i + 1] ? l[i + 1].pos : 16 + l[0].pos, k = i % an.syl.length, dur = Math.min((nx - n.pos), Math.max(n.len, 1.9)) * sd * 0.97, o = octave(an, l.map(x => x.m)), to = strip(r).in;
  const one = (mm, a) => { const key = c.id + k + ':' + mm + ':' + dur.toFixed(3); if (!sung.has(key)) sung.set(key, both(dt => SING.sing(an, k, mm + dt, dur, { glide: 0.035, vib: dur > 0.35 ? 0.25 : 0 }), c.sr, 0.42)); throwAt(sung.get(key), to, t, a * v * (window.SV || 0.4)); };
  one(m + o, 1); if (S.thick) for (const u of under(m, ch)) one(u + o, S.thick * 0.7);
}
function playTalk(c, to, t, v, b) {
  const an = singer(c), sd = 15 / S.bpm, ch = S.ch[b % 4], key = 'T' + c.id + ch + S.bpm; if (!sung.has(key)) {
    const tri = TRI[ch], on = an.syl.map(s => s.on * SING.HOP), st = []; on.forEach((x, i) => st.push(i ? Math.max(st[i - 1] + 1, Math.round((x - on[0]) / sd)) : 0));
    const fs = an.syl.map(s => SING.midi(s.f || an.med)), lo = Math.min(...fs), hi = Math.max(...fs), wide = clamp(7 / Math.max(1, hi - lo), 0.75, 2), note = i => { const g = an.mid + 3 + wide * (fs[i] - (lo + hi) / 2); let best = 0, d = 99; for (let m = 36; m < 90; m++) if (tri.includes(m % 12) && Math.abs(m - g) < d) { d = Math.abs(m - g); best = m; } return best; }, at = st.map(x => x * sd + (x % 2 ? S.sw * sd : 0));
    const A = both(dt => SING.talk(an, i => note(i) + dt, { at, last: Math.min(3, 16 - st[st.length - 1]) * sd, glide: 0.012 }), c.sr, 0.42), B = both(dt => SING.talk(an, i => note(i) + 12 + dt, { at, last: Math.min(3, 16 - st[st.length - 1]) * sd, glide: 0.012 }), c.sr, 0.42); sung.set(key, [A, B]); window.TALK = { st, notes: an.syl.map((_, i) => note(i)) };
  }
  const [A, B] = sung.get(key); throwAt(A, to, t, v * (window.TV || 0.42)); throwAt(B, to, t, v * (window.TV || 0.42) * 0.3);
}
'''
edit('engine.js',[
 ("// ===================== くり返し =====================",SING+"// ===================== くり返し ====================="),
 ("if (n.pos === step && !n.open) playTone(r,","if (n.pos === step && !n.open) r.snd.fx === 'sing' ? playSing(r, n, tune(r, n, ch), t, vel(), ch, sd) : playTone(r,"),
 ("  if (d.card) { const c = SND.cards.get(d.card); if (!c) return; const p = lastCard[r.id];","  if (d.fx === 'sing') { const c = SND.cards.get(d.card); if (c) playTalk(c, to, t, v, at.bar); return; }\n  if (d.card) { const c = SND.cards.get(d.card); if (!c) return; const p = lastCard[r.id];"),
 ("const FX = { robo: 'ボコーダー',","const FX = { sing: 'うたう', robo: 'ボコーダー',"),
])
s=open(L+'index.html',encoding='utf-8').read(); s=s.replace('<script src="sound.js','<script src="sing.js?v=1"></script>\n<script src="sound.js'); s=re.sub(r'\?v=\d+"','?v=s%d"'%(int(time.time())%100000),s); open(L+'index.html','w',encoding='utf-8').write(s)
print('ok')
