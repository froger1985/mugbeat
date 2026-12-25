// 見本の版（lab/）を鳴らして、音を生のまま録る： node cap.js <曲> <台本> <出力名> [ページ]
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||8130;
module.exports=async({song='hanabi',page='app',w=390,h=664,dsf=1,patch,q=''}={})=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:w,height:h},screen:{width:w,height:h},deviceScaleFactor:dsf});
  const p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push('ERR '+e.message.slice(0,300)));p.on('console',m=>{if(m.type()==='error')errs.push('LOG '+m.text().slice(0,300))});
  if(patch)await patch(p);
  await p.goto(`http://127.0.0.1:${PORT}/${page}/index.html?song=${song}${q}`);await p.evaluate(()=>document.fonts.ready);
  await p.locator('#startBtn').tap();await p.waitForSelector('#start',{state:'detached'});await p.waitForTimeout(200);
  await p.waitForFunction(()=>MUG.fx.grab,null,{timeout:8000});
  await p.evaluate(async()=>{
    const src=`registerProcessor('cap',class extends AudioWorkletProcessor{constructor(){super();this.b=[];this.n=0;this.on=true;this.port.onmessage=()=>{this.on=false}}process(i){const x=i[0];const f=new Float32Array(256);if(x[0])f.set(x[0],0);if(x[1])f.set(x[1],128);else if(x[0])f.set(x[0],128);this.port.postMessage({t:currentTime,f},[f.buffer]);return this.on}})`;
    await __m.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
    window.CAP={};window.capOn=(name,node)=>{const n=new AudioWorkletNode(__m.ctx,'cap',{numberOfInputs:1,numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'});const o=CAP[name]={k:[],t0:null,n};n.port.onmessage=e=>{if(o.t0==null)o.t0=e.data.t;o.k.push(e.data.f)};node.connect(n)};
    window.capGet=(name)=>{const o=CAP[name];o.n.port.postMessage(0);const N=o.k.length*128,a=new Int16Array(N*2);o.k.forEach((f,i)=>{for(let j=0;j<128;j++){a[(i*128+j)*2]=Math.max(-32767,Math.min(32767,f[j]*32767));a[(i*128+j)*2+1]=Math.max(-32767,Math.min(32767,f[128+j]*32767))}});const u=new Uint8Array(a.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return{t0:o.t0,s:btoa(s),sr:__m.ctx.sampleRate}};
    window.at=async t=>{while(__m.ctx.currentTime<t)await new Promise(r=>setTimeout(r,Math.max(1,Math.min(20,(t-__m.ctx.currentTime)*500))))};
  });
  const save=async(name,file)=>{const r=await p.evaluate(n=>capGet(n),name),d=Buffer.from(r.s,'base64'),H=Buffer.alloc(44);H.write('RIFF',0);H.writeUInt32LE(36+d.length,4);H.write('WAVEfmt ',8);H.writeUInt32LE(16,16);H.writeUInt16LE(1,20);H.writeUInt16LE(2,22);H.writeUInt32LE(r.sr,24);H.writeUInt32LE(r.sr*4,28);H.writeUInt16LE(4,32);H.writeUInt16LE(16,34);H.write('data',36);H.writeUInt32LE(d.length,40);fs.writeFileSync(file,Buffer.concat([H,d]));return r.t0};
  return{b,c,p,errs,save};
};
