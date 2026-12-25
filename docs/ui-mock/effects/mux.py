# 場面ごとに、絵と音と見出しを合わせる： mux.py 名前 ...
import json,subprocess,sys,numpy as np
for name in sys.argv[1:]:
    D=f'out/v-{name}';j=json.load(open(D+'/log.json'));P=np.array(j['pairs']);a,b=np.polyfit(P[:,0]-P[0,0],P[:,1],1);ctx=lambda w:(w-P[0,0])*a+b
    st=j['s0']+j['bar'];end=j['s0']+j['end'];dur=end-st;fr=[(i,ctx(t)-j['late']-st) for i,t in j['L']];fr=[f for f in fr if f[1]>-.12 and f[1]<dur+.1];t0=fr[0][1]
    with open(f'{D}/list.txt','w') as f:
        for (i,t),(k,u) in zip(fr,fr[1:]): f.write(f"file '{i:05d}.jpg'\nduration {max(.001,u-t):.4f}\n")
        f.write(f"file '{fr[-1][0]:05d}.jpg'\nduration 0.05\nfile '{fr[-1][0]:05d}.jpg'\n")
    on='+'.join(f"between(t,{x-j['bar']-j['late']:.3f},{y-j['bar']-j['late']:.3f})" for x,y in j['hold']);cut=max(0,-t0);off=st-j['t0'];res=np.abs(np.polyval([a,b],P[:,0]-P[0,0])-P[:,1]).max()*1000
    fc=f"[0:v]trim=start={cut:.4f},setpts=PTS-STARTPTS,fps=30,scale=780:1328:flags=lanczos,tpad=stop_mode=clone:stop_duration=0.5[v];[1:v][2:v]overlay=enable='{on}'[h];[h][v]vstack,format=yuv420p[o];[3:a]atrim=start={off:.4f}:duration={dur:.4f},asetpts=PTS-STARTPTS,volume=0.85,afade=t=in:d=0.01,afade=t=out:st={dur-.22:.3f}:d=0.22,apad=pad_dur=0.35[s]"
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',D+'/list.txt','-loop','1','-framerate','30','-i',f'out/lb-{name}-0.png','-loop','1','-framerate','30','-i',f'out/lb-{name}-1.png','-i',D+'/a.wav','-filter_complex',fc,'-map','[o]','-map','[s]','-t',f'{dur+.35:.3f}','-c:v','libx264','-preset','veryfast','-crf','21','-c:a','aac','-b:a','192k','-ar','48000',f'out/{name}.mp4'],check=True)
    print(name,'長さ',round(dur,2),'時計のずれ(最大ms)',round(res,1),'コマ',len(fr))
