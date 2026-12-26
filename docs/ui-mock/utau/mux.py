import json,subprocess,numpy as np,sys
S=[('r1','raw','../onaka.wav','h1'),('h1',),('h2',),('h3',),('r2','raw','../m-ohayo.wav','d2'),('d2',),('d3',)];at=0;Q=['-c:v','libx264','-preset','veryfast','-crf','22','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','192k','-ar','48000','-ac','2']
for x in S:
    n=x[0]
    if len(x)>1:
        d=2.5 if n=='r1' else 1.8;subprocess.run(['ffmpeg','-loglevel','error','-y','-loop','1','-framerate','30','-i',f'out/v-{x[3]}/00000.jpg','-loop','1','-framerate','30','-i',f'out/lb-{n}.png','-i',x[2],'-filter_complex',f"[0:v]scale=780:1328,eq=brightness=-0.05:saturation=0.5[a];[1:v][a]vstack,fps=30[o];[2:a]adelay=250|250,volume=1.35,apad[s]",'-map','[o]','-map','[s]','-t',str(d),*Q,f'out/{n}.mp4'],check=True)
    else:
        D=f'out/v-{n}';j=json.load(open(D+'/log.json'));P=np.array(j['pairs']);a,b=np.polyfit(P[:,0]-P[0,0],P[:,1],1);ctx=lambda w:(w-P[0,0])*a+b;st=j['s0']-.12;dur=j['bar']*j['bars']+.12
        fr=[(i,ctx(t)-j['late']-st+.034) for i,t in j['L']];fr=[f for f in fr if f[1]>-.15 and f[1]<dur+.1];t0=fr[0][1]
        with open(f'{D}/list.txt','w') as f:
            for (i,t),(k,u) in zip(fr,fr[1:]): f.write(f"file '{i:05d}.jpg'\nduration {max(.001,u-t):.4f}\n")
            f.write(f"file '{fr[-1][0]:05d}.jpg'\nduration 0.05\nfile '{fr[-1][0]:05d}.jpg'\n")
        dl=int(max(0,j['t0']-st)*1000);fc=f"[0:v]trim=start={max(0,-t0):.4f},setpts=PTS-STARTPTS,fps=30,scale=780:1328:flags=lanczos,tpad=start_mode=clone:start_duration={max(0,t0):.4f}:stop_mode=clone:stop_duration=0.8[v];[1:v][v]vstack[o];[2:a]atrim=start={max(0,st-j['t0']):.4f}:duration={dur+.25:.4f},asetpts=PTS-STARTPTS,adelay={dl}|{dl},volume=0.85,afade=t=out:st={dur-.15:.3f}:d=0.4,apad=pad_dur=0.5[s]"
        d=dur+.45;subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',D+'/list.txt','-loop','1','-framerate','30','-i',f'out/lb-{n}.png','-i',D+'/a.wav','-filter_complex',fc,'-map','[o]','-map','[s]','-t',f'{d:.3f}',*Q,f'out/{n}.mp4'],check=True)
    print(f'{int(at//60)}:{at%60:04.1f}',n,round(d,1));at+=d
open('out/all.txt','w').write(''.join(f"file '{x[0]}.mp4'\n" for x in S))
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i','out/all.txt','-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart','../../utau-an.mp4'],check=True)
