import json,subprocess,wave,numpy as np,sys
D='vid-v'; j=json.load(open(D+'/log.json')); L=j['L']; w0=j['w0']/1000
subprocess.run('ffmpeg -loglevel error -y -i vid-a/a.webm -ac 2 -ar 48000 vid-a/a.wav',shell=True,check=True)
w=wave.open('vid-a/a.wav'); x=np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).mean(1)/32768; on=np.argmax(np.abs(x)>.02)/48000; play_a=on-.06
t0=L[0][1]; play_v=w0-t0; start=max(0,play_v-1.25)      # 再生を押す1.25秒前から
f=open('list.txt','w'); last=None
fr=[(i,t-t0) for i,t in L if t-t0>=start-.05]
for (i,t),(i2,t2) in zip(fr,fr[1:]): f.write(f"file '{D}/{i:05d}.jpg'\nduration {max(.001,t2-t):.4f}\n")
f.write(f"file '{D}/{fr[-1][0]:05d}.jpg'\nduration 0.05\nfile '{D}/{fr[-1][0]:05d}.jpg'\n"); f.close()
SH=float(sys.argv[1]) if len(sys.argv)>1 else 0; delay=(play_v-fr[0][1])-play_a+SH; dur=fr[-1][1]-fr[0][1]; print('音の始まり',round(on,3),'画面で押した時刻',round(play_v,3),'ずらす',round(delay,3),'長さ',round(dur,1))
af=(f'adelay={int(delay*1000)}|{int(delay*1000)}' if delay>=0 else f'atrim=start={-delay:.3f},asetpts=PTS-STARTPTS')+f',apad,volume=0.8,afade=t=out:st={dur-.5:.2f}:d=0.5'
subprocess.run(f'ffmpeg -loglevel error -y -f concat -safe 0 -i list.txt -i vid-a/a.wav -t {dur:.2f} -vf "fps=30,scale=780:1328:flags=lanczos,format=yuv420p" -af "{af}" -c:v libx264 -preset veryfast -crf 21 -c:a aac -b:a 192k -movflags +faststart ../ui-demo.mp4',shell=True,check=True)
