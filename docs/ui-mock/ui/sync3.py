# 絵の「いま」の列が動いた時刻と、動画の音の中のキックが鳴った時刻を、直接くらべる
import subprocess,numpy as np,glob,os,sys
from PIL import Image
s=float(sys.argv[1]); L=float(sys.argv[2]) if len(sys.argv)>2 else 2.4; Y=int(sys.argv[3]) if len(sys.argv)>3 else 460; V='../ui-demo.mp4'; D=f'fs{int(s*10)}'
os.makedirs(D,exist_ok=True); [os.remove(f) for f in glob.glob(D+'/*')]
subprocess.run(f'ffmpeg -loglevel error -y -ss {s:.3f} -t {L} -i {V} -vf "fps=60,crop=640:14:134:{Y},scale=64:2" {D}/%03d.png',shell=True)
prev=None; ch=[]
for i,f in enumerate(sorted(glob.glob(D+'/*.png'))):
    a=np.asarray(Image.open(f).convert('RGB')).astype(float); r=(a[:,:,0]-a[:,:,1]).mean(0); k=int(r.argmax())//4 if r.max()>14 else -1
    if k!=prev:
        if k>=0 and k%4==0: ch.append((k,s+i/60))
        prev=k
x=np.frombuffer(subprocess.run(f'ffmpeg -loglevel error -i {V} -af "lowpass=f=120,lowpass=f=120" -ac 1 -ar 48000 -f f32le -',shell=True,capture_output=True).stdout,'<f4')
y=x[int((s-.3)*48000):int((s+L+.3)*48000)]; w=240; e=np.array([np.sqrt((y[i:i+w]**2).mean()) for i in range(0,len(y)-w,48)]); d=e[8:]-e[:-8]; th=d.max()*.35; on=[]
for i in range(1,len(d)-1):
    if d[i]>th and d[i]>=d[max(0,i-60):i+60].max(): on.append(s-.3+(i+4)/1000)
print(f'{s:5.1f}秒から: ',' '.join(f'マス{k+1}: 絵{t:.3f} 音{min(on,key=lambda q:abs(q-t)):.3f} 差{(t-min(on,key=lambda q:abs(q-t)))*1000:+.0f}ms' for k,t in ch) if on else 'キックなし')
