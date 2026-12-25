// シンプルな20曲の、曲ごとの音量を決めて try/gains.js に書き出す（使い方：node tools/gains-plain.js）
// 決まり：1つ1つの音の大きさのつりあいは、前の形と同じ。音を抜いて小さくなった分だけ、曲ぜんぶを持ち上げる（多くても+1.5dB）
const R=__dirname+'/../',fs=require('fs');for(const f of ['dsp','piko','simple','kits','gains'])require(R+'songs/'+f+'.js');require(R+'try/songs.js');
const {SR,Stem,loud}=DSP,{fit,under,read,strong}=SIMPLEKIT,{hitSound,percSound,toneSound,needed}=KITLIB,V={X:1,x:.42,H:.9,h:.45,O:.8};
// 新しい6曲の、前の形のつりあい（docs/ui-mock/songs6 で測ったもの）
const NEW={"dub":{"drums":0.515,"hat":0.592,"bass":0.436,"lead":0.181},"step2":{"drums":0.575,"hat":0.438,"bass":0.346,"lead":0.146},"rain":{"drums":0.519,"hat":0.307,"bass":0.301,"lead":0.241},"candy":{"drums":0.392,"hat":0.793,"bass":0.371,"lead":0.132},"dusk":{"drums":0.542,"hat":0.559,"bass":0.474,"lead":0.141},"parade":{"drums":0.579,"hat":0.555,"bass":0.257,"lead":0.117}};
const old={...GAINS,...NEW},out={},was={};
function measure(g,gn){const sd=15/g.bpm,N=Math.round(64*sd*SR),L=new Float64Array(N),Rr=new Float64Array(N);
  const add=(x,t,v,dur=99,r=.1)=>{const i0=t*SR|0,n=Math.min(x.n,(dur+r)*SR|0);for(let i=0;i<n;i++){const e=i/SR>dur?Math.exp(-(i/SR-dur)/r*4):1,j=(i0+i)%N;L[j]+=x.L[i]*v*e;Rr[j]+=x.R[i]*v*e}};
  const hs={K:hitSound(g,'K'),S:hitSound(g,'S'),H:hitSound(g,'H'),O:hitSound(g,'O')},tone={},ex=(g.extra||[]).map(([p,c,v])=>[percSound(p),c,v]);
  for(const r of ['bass','lead']){tone[r]={};for(const k of needed(g,r))tone[r][k]=toneSound(g,r,parseInt(k),String(k).replace(/^\d+/,''))}
  for(let b=0;b<4;b++){for(let i=0;i<16;i++){const t=(b*16+i+(i%2?g.sw||0:0))*sd,k=V[g.kick[i]],s=V[g.snare[i]],h=g.hat[i];if(k)add(hs.K,t,k*gn.drums);if(s)add(hs.S,t,s*gn.drums);if(V[h])add(h==='O'?hs.O:hs.H,t,V[h]*gn.hat);for(const[x,c,v]of ex)if(V[c[i]])add(x,t,V[c[i]]*v*.4)}
    for(const e of read(g.bass))add(tone.bass[fit(e.m,g.ch[0],g.ch[b],'follow')+e.v],(b*16+e.pos)*sd,gn.bass,e.len*sd*.9,g.bi[1].r||.05);
    for(const e of read(g.lead)){const m=fit(e.m,g.ch[0],g.ch[b],g.fit,strong(e)),a=(k,v)=>add(tone.lead[k+e.v],(b*16+e.pos)*sd,v*gn.lead,e.len*sd*.92,g.li[1].r||.1);a(m,1);if(g.thick&&e.len>=1)for(const u of under(m,g.ch[b]))a(u,g.thick)}}
  let pk=0;for(const x of L)pk=Math.max(pk,Math.abs(x));return{l:loud(L,Rr),pk}}
for(const g of KITS){const o=OLD_KITS.find(k=>k.was===g.id),gn=old[g.id];if(!gn){console.log('つりあいがない',g.id);continue}
  const a=measure(o,gn),b=measure(g,gn),d=Math.min(1.5,Math.max(0,a.l-b.l)),k=10**(d/20);out[g.id]=Object.fromEntries(Object.entries(gn).map(([n,v])=>[n,+(v*k).toFixed(3)]));if(NEW[g.id])was[g.id]=gn;
  console.log((g.name+'　　　　　　').slice(0,7),'前',a.l.toFixed(1),'今',b.l.toFixed(1),'→ +'+d.toFixed(1)+'dB','山',a.pk.toFixed(2),'→',(b.pk*k).toFixed(2))}
fs.writeFileSync(R+'try/gains.js','// 曲ごとの音量（tools/gains-plain.js が作る。_0 は前の形）\n(root => { const G = root.GAINS; for (const k in G) G[k + \'_0\'] = G[k]; Object.assign(G, '+JSON.stringify(out)+'); const N = '+JSON.stringify(was)+'; for (const k in N) G[k + \'_0\'] = N[k]; })(typeof self !== \'undefined\' ? self : globalThis);\n');
