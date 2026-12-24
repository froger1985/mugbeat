// 動画： video.js v（画面） / a（音）。同じ台本を、曲の時計に合わせて動かす
const fs=require('fs'),path=require('path'),open=require('./run.js'),mode=process.argv[2],D=path.join(__dirname,'vid-'+mode);fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D);
(async()=>{const{b,c,p}=await open({song:'hanabi',dsf:2});const cdp=await c.newCDPSession(p);let n=0;const L=[];
if(mode==='v'){cdp.on('Page.screencastFrame',e=>{cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});fs.writeFileSync(`${D}/${String(n).padStart(5,'0')}.jpg`,Buffer.from(e.data,'base64'));L.push([n++,e.metadata.timestamp])});await cdp.send('Page.startScreencast',{format:'jpeg',quality:88,maxWidth:780,maxHeight:1328,everyNthFrame:1})}
const r=await p.evaluate(async mode=>{const A=__api,sl=ms=>new Promise(r=>setTimeout(r,ms)),H=HAND;let rec=null,k=[],d;UI.setHint('<b>はじめに</b>▶ を押すと、曲が鳴る');
 if(mode==='a'){d=A.ctx.createMediaStreamDestination();__m.end().connect(d);rec=new MediaRecorder(d.stream,{audioBitsPerSecond:192000});rec.ondataavailable=e=>k.push(e.data);rec.start()}
 await sl(1300);await H.down('.go');await sl(70);const w0=Date.now(),t0=A.ctx.currentTime;H.up(true);const at=async s=>{while(A.ctx.currentTime-t0<s)await sl(4)};UI.setHint('');
 const bar=240/126;
 // うつわを伏せる（キックが消える）→ 戻す
 await at(bar-.17);await H.tap('.tk[data-id=kick] .who');await at(bar*2-.17);await H.tap('.tk[data-id=kick] .who');
 // エフェクト：ローパス → スタッター → ビルドアップ
 await at(bar*3.02);await H.down('[data-fx=dive]');await sl(450);await H.move(0,78,900);await at(bar*4.55);H.up();
 await at(bar*5.24);await H.down('[data-fx=stutter]');await sl(650);await H.move(62,0,250);await sl(520);await H.move(60,0,250);await at(bar*6.45);H.up();
 await at(bar*7);await H.down('[data-fx=rise]');await at(bar*8.82);H.up();
 // つぎに試すこと → ベースを選ぶ → 音色のマグ
 await at(bar*9.72);UI.setHint('<b>つぎに</b>段を押すと、|その音をいじれる');await at(bar*10.5);UI.setHint('');await H.tap('.tk[data-id=bass] .right');await at(bar*11.75);await H.tap('.tk.sel [data-t=tone]');await at(bar*12.4);await H.tap('[data-snd=mud] .ware');await at(bar*13.6);await H.tap('[data-snd=monster] .ware');
 // ミキサー：ふたをする → 開ける
 await at(bar*14.9);await H.tap('.nav [data-t=mix]');await at(bar*15.3);await H.down('[data-card=filter]',-8,-46);await H.move(0,104,1000);await at(bar*16.5);await H.move(0,-104,1000);H.up();
 // グルーヴ：サイドチェイン
 await at(bar*17.5);await H.tap('.nav [data-t=groove]');await at(bar*17.95);await H.down('[data-card=side]',-8,-20);await H.move(0,88,650);await at(bar*19);await H.move(0,-122,900);await at(bar*20.4);H.up();
 // パッド：光る丸をたたく
 await at(bar*20.75);await H.tap('.tk[data-id=lead] .right');await at(bar*21.35);await H.tap('.nav [data-t=pad]');const beat=bar/4,key=async(i,t,len)=>{await at(t);const e=[...document.querySelectorAll('.rd.key')].filter(x=>!x.classList.contains('dimk'))[i];await H.down(e);await sl(len);H.up()};const B=bar*22;await key(1,B-.09,170);await key(2,B+beat-.09,170);await key(0,B+beat*2-.09,330);await key(1,B+beat*3.5-.09,140);await key(2,B+beat*4-.09,170);await key(0,B+beat*5-.09,500);await at(B+beat*7);
 let s='';if(rec){await new Promise(r=>{rec.onstop=r;rec.stop()});const u=new Uint8Array(await new Blob(k).arrayBuffer());for(const x of u)s+=String.fromCharCode(x);s=btoa(s)}return{w0,s,end:A.ctx.currentTime-t0}},mode);
if(mode==='v'){await cdp.send('Page.stopScreencast');fs.writeFileSync(D+'/log.json',JSON.stringify({w0:r.w0,L,end:r.end}));const T=L.map(x=>x[1]),g=T.slice(1).map((t,i)=>t-T[i]).sort((a,b)=>a-b);console.log('コマ',L.length,'平均',(L.length/(T[T.length-1]-T[0])).toFixed(1)+'fps','いちばん空いた所',g[g.length-1].toFixed(2),'長さ',(T[T.length-1]-T[0]).toFixed(1))}else{fs.writeFileSync(D+'/a.webm',Buffer.from(r.s,'base64'));console.log('音',r.end.toFixed(1))}
await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)});
