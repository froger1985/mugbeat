# 見本の版を作る： python3 make.py <作業用フォルダ> [もとにするリポジトリの場所]
# リポジトリの app/ と songs/ を作業用フォルダに写して、エフェクトの所だけ差しかえる（リポジトリは変えない）
import shutil,os,re,sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/';R=os.path.abspath(sys.argv[2] if len(sys.argv)>2 else HERE+'../../..')+'/';L=os.path.abspath(sys.argv[1])+'/';os.makedirs(L+'out',exist_ok=True)
for d in('app','songs'): shutil.rmtree(L+d,ignore_errors=True); shutil.copytree(R+d,L+d)
for f in os.listdir(HERE):
    if f.endswith(('.js','.py')) and f!='make.py': shutil.copy(HERE+f,L+f)
shutil.move(L+'lab-worklet.js',L+'app/lab-worklet.js')
def edit(p,pairs):
    s=open(L+'app/'+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(L+'app/'+p,'w',encoding='utf-8').write(s)
edit('engine.js',[
("function setupFx() {","""const LAB = new URLSearchParams(location.search).get('lab') || 'now';
"""+open(L+'lab-engine.js',encoding='utf-8').read()+"""
function setupFx() {"""),
("  if (ctx.audioWorklet) ctx.audioWorklet.addModule('fx-worklet.js?v=2').then(() => {","  if (LAB !== 'now') labSetup();\n  if (ctx.audioWorklet) ctx.audioWorklet.addModule('fx-worklet.js?v=2').then(() => {"),
("  if (id === 'scratch' && canGrab()) {","  if (id === 'scratch' && LAB !== 'now') { labDown(); return; }\n  if (id === 'scratch' && canGrab()) {"),
("  if (id === 'scratch' && fx.rub) { if (!fx.side","  if (id === 'scratch' && LAB !== 'now') { labMove(v); return; }\n  if (id === 'scratch' && fx.rub) { if (!fx.side"),
("  if (id === 'scratch' && fx.rub) { fx.rub = false; fx.grab","  if (id === 'scratch' && LAB !== 'now') { labUp(); return; }\n  if (id === 'scratch' && fx.rub) { fx.rub = false; fx.grab"),
("strips.set(r.id, s); if (still)","strips.set(r.id, s); labTap(r.id, s); if (still)"),
("  const only = fx.drums || fx.rub;\n","  const only = fx.drums || fx.rub;\n  if (fx.labOn) { for (const [id, s] of strips) { const p = s.solo.gain; p.cancelScheduledValues(t); p.setTargetAtTime(id === 'lead' || LAB === 'spinT' && !['kick', 'snare', 'hat'].includes(id) ? 0 : 1, t, tc); } return; }\n"),
])
# ビルドアップの決まる瞬間（?rz=1 のときだけ、直した形）
edit('engine.js',[
("  if (boom) { shot('K', t, 0.6, 0.6); crash(t, 0.3); }","  if (boom && RZ) { shot('K', t, 1, 0.75 * GAINS[S.song].drums); crash(t, 0.32); } else if (boom) { shot('K', t, 0.6, 0.6); crash(t, 0.3); }"),
("every = r.release && step >= 14 ? (step === 14 ? 1 : 0.5) :","every = RZ === 2 ? (r.release && step >= 12 ? 1 : k < 12 ? 4 : k < 24 ? 2 : 1) : RZ && r.release && step >= 12 ? (step === 15 ? 99 : 0.5) : r.release && step >= 14 ? (step === 14 ? 1 : 0.5) :"),
("if (step % Math.max(1, every) === 0) shot('S', t, rate, vol); if (every < 1) shot('S', t + sd / 2, rate, vol * 0.8);","const sv = RZ && step % 2 ? S.sw * sd : 0; if (every < 99 && step % Math.max(1, every) === 0) shot('S', t + sv, rate, vol); if (every < 1) shot('S', t + sd / 2 + (RZ ? S.sw * sd / 2 : 0), rate, vol * 0.8);"),
("if (r.release && step === 15) { fx.hush","if (r.release && step === 15 && RZ !== 2) { fx.hush"),
# 低い音を戻すとき、フィルターの設定を一気に変えると「ボフッ」とゆがむ。通す道を2本にして、入れかえる
("mix.connect(fx.hush).connect(fx.hp).connect(fx.sea)","fx.hpw = gainNode(0); fx.hpd = gainNode(1); mix.connect(fx.hush); fx.hush.connect(fx.hpd).connect(fx.sea); fx.hush.connect(fx.hp).connect(fx.hpw).connect(fx.sea)"),
(".connect(fx.hpw).connect(fx.sea).connect(fx.lp).connect(fx.cut)",".connect(fx.hpw).connect(fx.sea); fx.sea.connect(fx.lp).connect(fx.cut)"),
("    if (fx.rise) { fx.rise.release = false; openGate(t); return; }","    if (fx.rise) { fx.rise.release = false; openGate(t); return; }\n    glide(fx.hpw.gain, 1, 0.01); glide(fx.hpd.gain, 0, 0.01);"),
("const r = fx.rise; if (!r) return; fx.rise = null; openGate(t); fx.hp.frequency.cancelScheduledValues(t); fx.hp.frequency.setValueAtTime(10, t);","const r = fx.rise; if (!r) return; fx.rise = null; openGate(t); { const a = Math.max(ctx.currentTime, t - 0.004); for (const [g, v] of [[fx.hpw.gain, 0], [fx.hpd.gain, 1]]) { g.cancelScheduledValues(a); g.setValueAtTime(1 - v, a); g.linearRampToValueAtTime(v, a + 0.004); } } if (RZ !== 2) { fx.hp.frequency.cancelScheduledValues(t); fx.hp.frequency.setValueAtTime(10, t); } else { fx.hp.frequency.cancelScheduledValues(t + 0.02); fx.hp.frequency.setValueAtTime(10, t + 0.02); }"),
("const LAB = new URLSearchParams(location.search).get('lab') || 'now';","const LAB = new URLSearchParams(location.search).get('lab') || 'now', RZ = +(new URLSearchParams(location.search).get('rz') || 0);"),
])
s=open(L+'app/ui.js',encoding='utf-8').read()
a="const PER_SAY = {"; assert s.count(a)==1
s=s.replace(a,"""const LAB = new URLSearchParams(location.search).get('lab') || 'now';
if (LAB === 'spinT') SAY.scratch = ['バックスピン', 'メロディとベースが|ギュルッと|巻き戻る。|ドラムはそのまま'];
if (LAB === 'spin') SAY.scratch = ['バックスピン', '曲がギュルッと|巻き戻る。|離すと、|すぐ元の曲へ'];
if (LAB === 'voice') SAY.scratch = ['スクラッチ', 'メロディを、|こすった声で歌う。|左右で細かさ'];
if (LAB === 'chop') SAY.scratch = ['カットアップ', 'メロディの音を、|切りきざんで鳴らす。|左右で細かさ'];
"""+a); open(L+'app/ui.js','w',encoding='utf-8').write(s)
edit('ui.js',[
("<em></em><canvas></canvas><span class=\"bar\">","<em></em><canvas></canvas><svg class=\"undo\" viewBox=\"0 0 24 24\"><path d=\"M5 4v6h6M5.6 10a8 8 0 1 1-1.2 5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg><span class=\"bar\">"),
("mark.style.display = q == null || Math.abs(p - q) < .012 ? 'none' : '';","mark.style.display = q == null || Math.abs(p - q) < .012 ? 'none' : ''; el.classList.toggle('moved', q != null && Math.abs(p - q) >= .012);"),
("return { p: get() }; }, move(dx, dy, st) {","return { p: get(), tap: true }; }, move(dx, dy, st) { if (Math.hypot(dx, dy) > 6) st.tap = false;"),
("up() { el.classList.remove('on'); a.dirty = true; sayEnd","up(st) { if (st && st.tap && o.home && el.classList.contains('moved')) { set(o.home()); show(); } el.classList.remove('on'); a.dirty = true; sayEnd"),
])
c=open(L+'app/style.css',encoding='utf-8').read(); c+="\n.cd .undo { position: absolute; left: 8px; bottom: 8px; width: 21px; height: 21px; padding: 3px; border-radius: 50%; background: var(--k); color: #fff; opacity: 0; transform: scale(.4); transition: .15s; pointer-events: none; } .cd.moved .undo { opacity: 1; transform: none; }\n"; open(L+'app/style.css','w',encoding='utf-8').write(c)
s=open(L+'app/index.html',encoding='utf-8').read(); s=re.sub(r'\?v=\d+"','?v=lab%d"'%(os.stat(L+'app/lab-worklet.js').st_mtime_ns%100000),s); open(L+'app/index.html','w',encoding='utf-8').write(s)
print('作り直した')
