# 候補6曲を入れた、聞くためだけの写しを作る： python3 make.py <作業用フォルダ>（リポジトリは変えない）
import shutil,re,os,sys
H=os.path.dirname(os.path.abspath(__file__))+'/';R=os.path.abspath(H+'../../..')+'/';L=os.path.abspath(sys.argv[1])+'/';os.makedirs(L+'out',exist_ok=True)
for f in os.listdir(H):
    if f.endswith(('.js','.py')) and f!='make.py': shutil.copy(H+f,L+f)
os.system(f'cd {L} && MUG={R} node gains.js')
for d in('app','songs'): shutil.rmtree(L+d,ignore_errors=True); shutil.copytree(R+d,L+d)
for f in('cand.js','cgains.js'): shutil.copy(L+f,L+'songs/'+f)
def edit(p,pairs):
    s=open(L+p,encoding='utf-8').read()
    for a,b in pairs:
        assert s.count(a)==1,(p,s.count(a),a[:90]); s=s.replace(a,b)
    open(L+p,'w',encoding='utf-8').write(s)
edit('songs/row-worker.js',[("'kits.js' + v);","'kits.js' + v, 'cand.js' + v);")])
edit('app/index.html',[('<script src="../songs/pitch.js','<script src="../songs/cand.js?v=1"></script>\n<script src="../songs/cgains.js?v=1"></script>\n<script src="../songs/pitch.js')])
edit('app/engine.js',[("  S = born({ song: id, ...origin(id, false), rows: [...rows, ...old.filter(r => !INFO[r.id])] });","  S = born({ song: id, ...origin(id, false), rows: [...rows, ...(kit(id).extra || []).map(([perc, cells, vol], i) => ({ id: 'x' + (i + 1), on: true, x: 1, y: 0, vol: vol || 1, snd: { perc }, cells: [...cells] }))] });"),
 ("const loadAll = s =>","const _p = 0, loadAll = s =>"),
 ("const first = SND.loadSong(opening);","const first = Promise.all([SND.loadSong(opening), ...(kit(opening).extra || []).map(e => SND.load({ perc: e[0] }))]);")])
s=open(L+'app/ui.js',encoding='utf-8').read(); a="deep: '#0b3350' }"; assert s.count(a)==1
col=dict(re.findall(r"id: '(\w+)'.*?color: '(#\w+)'",open(L+'cand.js',encoding='utf-8').read())); s=s.replace(a,"deep: '#0b3350', "+', '.join(f"{k}: '{v}'" for k,v in col.items())+" }"); open(L+'app/ui.js','w',encoding='utf-8').write(s)
s=open(L+'app/index.html',encoding='utf-8').read(); import time; s=re.sub(r'\?v=\d+"','?v=c%d"'%(int(time.time())%100000),s); open(L+'app/index.html','w',encoding='utf-8').write(s); print('できた',col)
