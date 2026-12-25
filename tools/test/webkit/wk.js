// WebKit（Safariと同じ種類のエンジン）を動かす、小さな道具
const http=require('http'),{spawn}=require('child_process');
const req=(port,m,p,b)=>new Promise((ok,ng)=>{const d=b===undefined?null:JSON.stringify(b),r=http.request({host:'127.0.0.1',port,method:m,path:p,headers:d?{'content-type':'application/json','content-length':Buffer.byteLength(d)}:{}},s=>{let t='';s.on('data',x=>t+=x);s.on('end',()=>{try{const v=JSON.parse(t).value;if(v&&v.error)ng(new Error(v.error+': '+String(v.message).slice(0,300)));else ok(v)}catch(e){ng(new Error('bad '+t.slice(0,200)))}})});r.on('error',ng);if(d)r.write(d);r.end()});
module.exports=async({w=390,h=664,port=4500+Math.floor(Math.random()*400)}={})=>{
  const env={...process.env,WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS:'1',WEBKIT_FORCE_SANDBOX:'0',LIBGL_ALWAYS_SOFTWARE:'1',GSETTINGS_BACKEND:'memory',NO_AT_BRIDGE:'1'};for(const k of['http_proxy','https_proxy','HTTP_PROXY','HTTPS_PROXY','all_proxy','ALL_PROXY'])delete env[k];
  const drv=spawn('WebKitWebDriver',['--port='+port],{env,stdio:'pipe'});let log='';drv.stderr.on('data',x=>log+=x);drv.stdout.on('data',x=>log+=x);await new Promise(r=>setTimeout(r,700));
  const s=await req(port,'POST','/session',{capabilities:{alwaysMatch:{'webkitgtk:browserOptions':{binary:'/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser',args:['--automation']}}}}),id='/session/'+s.sessionId,q=(m,p,b)=>req(port,m,id+p,b);
  const js=(f,...a)=>q('POST','/execute/sync',{script:`return (${f}).apply(null,arguments)`,args:a}),jsa=(f,...a)=>q('POST','/execute/async',{script:`const done=arguments[arguments.length-1];Promise.resolve((${f}).apply(null,[...arguments].slice(0,-1))).then(done,e=>done('ERR '+e.message))`,args:a});
  const size=async(W,H)=>{await q('POST','/window/rect',{width:W,height:H});for(let i=0;i<4;i++){const[a,b]=await js('()=>[innerWidth,innerHeight]');if(a===W&&b===H)break;const r=await q('GET','/window/rect');await q('POST','/window/rect',{width:r.width+W-a,height:r.height+H-b});await new Promise(r=>setTimeout(r,250))}return js('()=>[innerWidth,innerHeight,devicePixelRatio]')};
  return{caps:s.capabilities,q,js,jsa,size,go:u=>q('POST','/url',{url:u}),shot:async f=>require('fs').writeFileSync(f,Buffer.from(await q('GET','/screenshot'),'base64')),W:ms=>new Promise(r=>setTimeout(r,ms)),
    // 指（タッチ）の代わりに、マウスで押す・動かす
    act:actions=>q('POST','/actions',{actions:[{type:'pointer',id:'m',parameters:{pointerType:'mouse'},actions}]}),rel:()=>q('DELETE','/actions'),close:async()=>{try{await q('DELETE','')}catch(e){}drv.kill()},log:()=>log};
};
