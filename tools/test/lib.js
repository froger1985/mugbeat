// 本番版を試すときの道具：本物のタッチで押す・動かす（使い方は README.md）
const {chromium,devices}=require('playwright'),fs=require('fs'),os=require('os'),path=require('path');
const OUT=path.join(os.tmpdir(),'mugbeat-test');fs.mkdirSync(OUT,{recursive:true});
// にせのマイクに流す音：0.5秒の静けさのあとに、カップをたたいたような「コン」。2秒でくり返す
const cup=()=>{const f=path.join(OUT,'cup-'+process.pid+'.wav'),r=48000,n=r*2,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(r,24);b.writeUInt32LE(r*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);
  for(let i=r/2;i<n;i++){const t=(i-r/2)/r,v=.6*Math.exp(-t*14)*(Math.sin(2*Math.PI*880*t)*.6+Math.sin(2*Math.PI*2310*t)*.3+Math.sin(2*Math.PI*4170*t)*.1);b.writeInt16LE(Math.round(v*32767),44+i*2)}fs.writeFileSync(f,b);process.on('exit',()=>fs.rmSync(f,{force:true}));return f};
module.exports=async({song='hanabi',w=390,h=664,page=process.env.APP||'app',start=true,args=[],store=null,mic=true,query='',dsf=2}={})=>{
  const wav=cup(),b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+wav,...args]});
  const c=await b.newContext({...devices['iPhone 13'],viewport:{width:w,height:h},screen:{width:w,height:h},deviceScaleFactor:dsf,permissions:mic?['microphone']:[]});if(store)await c.addInitScript(s=>{for(const k in s)if(localStorage.getItem(k)==null)localStorage.setItem(k,s[k])},store);
  const p=await c.newPage();p.setDefaultTimeout(8000);const errs=[];p.on('pageerror',e=>errs.push('ERR '+e.message.slice(0,220)));p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push('LOG '+m.text().slice(0,220))});p.on('requestfailed',r=>errs.push('NET '+r.url().slice(-60)));p.on('response',r=>{if(r.status()>=400)errs.push('NET'+r.status()+' '+r.url().slice(-60))});
  const url=`http://127.0.0.1:${process.env.PORT||8123}/${page}/index.html?song=${song}${query}`;await p.goto(url);await p.evaluate(()=>document.fonts.ready);
  const cdp=await c.newCDPSession(p),W=ms=>p.waitForTimeout(ms),pts=new Map();let nid=1;
  const send=t=>cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:[...pts.entries()].map(([id,q])=>({x:q.x,y:q.y,id}))});
  const mid=async(s,ox=0,oy=0)=>{const l=typeof s==='string'?p.locator(s).first():s;const q=await l.boundingBox();if(!q)throw new Error('見えない '+s);return{x:q.x+q.width/2+ox,y:q.y+q.height/2+oy}};
  const down=async(s,ox,oy)=>{const q=s.x!=null?s:await mid(s,ox,oy),id=nid++;pts.set(id,q);await send('touchStart');return{id,async move(dx,dy,ms=200){const x0=q.x,y0=q.y,n=Math.max(1,Math.round(ms/16));for(let i=1;i<=n;i++){q.x=x0+dx*i/n;q.y=y0+dy*i/n;await send('touchMove');await W(16)}},async up(){pts.delete(id);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:pts.size?[{x:q.x,y:q.y,id}]:[]})}}};
  const tap=async(s,ox,oy)=>{const f=await down(s,ox,oy);await W(45);await f.up();await W(60)};
  const E=(f,...a)=>p.evaluate(f,...a);let ng=0,okn=0;const ok=(name,v,info='')=>{if(v)okn++;else ng++;console.log((v?'OK ':'NG ')+name+(info!==''?'  '+(typeof info==='string'?info:JSON.stringify(info)):''))};
  const go=async()=>{await tap('#startBtn');await p.waitForSelector('#start',{state:'detached'});await W(150)};if(start)await go();
  return{b,c,p,cdp,W,E,ok,errs,down,tap,mid,go,url,shot:f=>p.screenshot({path:path.join(OUT,f)}),end:async()=>{ok('画面のエラーなし',!errs.length,errs.slice(0,4));console.log(ng?`失敗 ${ng}`:'ぜんぶOK',okn);await b.close();if(ng)process.exitCode=1}};
};
