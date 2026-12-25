// 曲ごとの音量のつりあいを測って書き出す。使い方：node tools/gains.js（songs/kits.js の14曲 → songs/gains.js）／ node tools/gains.js app（app/songs.js の曲 → app/gains.js）
const R=__dirname+'/../songs/',fs=require('fs');for(const f of ['dsp','piko','simple','kits'])require(R+f+'.js');
const APP=process.argv[2]==='app',base=KITS.length;if(APP)require(R+'../app/songs.js');
const {SR,Stem,loud,tilt}=DSP,{fit,under,read,strong}=SIMPLEKIT,{hitSound,toneSound,needed,range}=KITLIB,out={},V={X:1,x:.42,H:.9,h:.45,O:.8};
for(const g of APP?KITS.slice(base):KITS){const T=Date.now(),sd=15/g.bpm,N=Math.round(64*sd*SR),lay={};let bad='';for(const r of ['kick','snare','hat'])if(g[r].length!==16)bad+=r+g[r].length;
 const add=(st,x,t,v,dur=99,r=.1)=>{const i0=t*SR|0,n=Math.min(x.n,(dur+r)*SR|0);for(let i=0;i<n;i++){const e=i/SR>dur?Math.exp(-(i/SR-dur)/r*4):1,j=(i0+i)%N;st.L[j]+=x.L[i]*v*e;st.R[j]+=x.R[i]*v*e}};
 const S=c=>hitSound(g,c),hs={K:S('K'),S:S('S'),H:S('H'),O:S('O')};lay.drums=new Stem(N);lay.hat=new Stem(N);lay.bass=new Stem(N);lay.lead=new Stem(N);
 const tone={};for(const r of ['bass','lead']){tone[r]={};for(const k of needed(g,r)){const m=parseInt(k),v=k.slice?String(k).replace(/^\d+/,''):'';tone[r][k]=toneSound(g,r,m,v);if(tone[r][k].L.some(x=>!isFinite(x)))bad+='NaN'}}
 for(let b=0;b<4;b++){for(let i=0;i<16;i++){const t=(b*16+i)*sd;if(V[g.kick[i]])add(lay.drums,hs.K,t,V[g.kick[i]]);if(V[g.snare[i]])add(lay.drums,hs.S,t,V[g.snare[i]]);const h=g.hat[i];if(V[h])add(lay.hat,h==='O'?hs.O:hs.H,t,V[h])}
  for(const e of read(g.bass))add(lay.bass,tone.bass[fit(e.m,g.ch[0],g.ch[b],'follow')+e.v],(b*16+e.pos)*sd,1,e.len*sd*.9,g.bi[1].r||.05);
  for(const e of read(g.lead)){const m=fit(e.m,g.ch[0],g.ch[b],g.fit,strong(e)),a=(k,v)=>add(lay.lead,tone.lead[k+e.v],(b*16+e.pos)*sd,v,e.len*sd*.92,g.li[1].r||.1);a(m,1);if(g.thick&&e.len>=1)for(const u of under(m,g.ch[b]))a(u,g.thick)}}
 const goal={drums:-14.5,hat:-21.5,bass:-16.5,lead:-17.5,...(g.mix||{})},gn={},sum=new Stem(N);
 for(const k in lay){const l=loud(lay[k].L,lay[k].R);gn[k]=g.raw?1:10**((goal[k]-l)/20);for(let i=0;i<N;i++){sum.L[i]+=lay[k].L[i]*gn[k];sum.R[i]+=lay[k].R[i]*gn[k]}}
 const all=10**(((g.level||-15)-loud(sum.L,sum.R))/20);let pk=0;for(const x of sum.L)pk=Math.max(pk,Math.abs(x*all));
 out[g.id]=Object.fromEntries(Object.entries(gn).map(([k,v])=>[k,+(v*all).toFixed(3)]));
 console.log(g.name.padEnd(8),Date.now()-T+'ms','peak',pk.toFixed(2),JSON.stringify(out[g.id]),'全部の音',range(g,'bass').length+range(g,'lead').length*new Set(read(g.lead).map(e=>e.v)).size,bad)}
fs.writeFileSync(APP?R+'../app/gains.js':R+'gains.js','// 曲ごとの音量のつりあい（測って決めた数字）\n(root => { '+(APP?'Object.assign(root.GAINS, '+JSON.stringify(out)+')':'root.GAINS = '+JSON.stringify(out))+'; })(typeof self !== \'undefined\' ? self : globalThis);\n');
