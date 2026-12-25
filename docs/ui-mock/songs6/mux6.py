import json,subprocess,sys,numpy as np
at=0
for name in sys.argv[1:]:
    D=f'out/v-{name}';j=json.load(open(D+'/log.json'));P=np.array(j['pairs']);a,b=np.polyfit(P[:,0]-P[0,0],P[:,1],1);ctx=lambda w:(w-P[0,0])*a+b
    st=j['s0']-.12;dur=j['bar']*j['bars']+.12;fr=[(i,ctx(t)-j['late']-st+.034) for i,t in j['L']];fr=[f for f in fr if f[1]>-.15 and f[1]<dur+.1];t0=fr[0][1]
    with open(f'{D}/list.txt','w') as f:
        for (i,t),(k,u) in zip(fr,fr[1:]): f.write(f"file '{i:05d}.jpg'\nduration {max(.001,u-t):.4f}\n")
        f.write(f"file '{fr[-1][0]:05d}.jpg'\nduration 0.05\nfile '{fr[-1][0]:05d}.jpg'\n")
    fc=f"[0:v]trim=start={max(0,-t0):.4f},setpts=PTS-STARTPTS,fps=30,scale=780:1328:flags=lanczos,tpad=start_mode=clone:start_duration={max(0,t0):.4f}:stop_mode=clone:stop_duration=0.8[v];[1:v][v]vstack,format=yuv420p[o];[2:a]atrim=start={max(0,st-j['t0']):.4f}:duration={dur+.25:.4f},asetpts=PTS-STARTPTS,adelay={int(max(0,j['t0']-st)*1000)}|{int(max(0,j['t0']-st)*1000)},volume={0.85*10**(dict(dub=-.8,step2=.5,rain=2,candy=.3,dusk=.3,parade=-.4)[name]/20):.3f},afade=t=out:st={dur-.15:.3f}:d=0.4,apad=pad_dur=0.5[s]"
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',D+'/list.txt','-loop','1','-framerate','30','-i',f'out/lb-{name}.png','-i',D+'/a.wav','-filter_complex',fc,'-map','[o]','-map','[s]','-t',f'{dur+.45:.3f}','-c:v','libx264','-preset','veryfast','-crf','23','-c:a','aac','-b:a','192k','-ar','48000',f'out/{name}.mp4'],check=True)
    print(f"{int(at//60)}:{at%60:04.1f} {name}  {dur:.1f}秒");at+=dur+.45
