import sys;sys.path.insert(0,'py')
import pyopenjtalk,numpy as np,wave
def save(f,x,sr):
    x=np.clip(x,-1,1);w=wave.open(f,'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32767).astype('<i2').tobytes());w.close()
rng=np.random.default_rng(1)
for name,text,ht,rate in [('onaka','おなか、すいた',0,1),('ohayo','おはよう',0,1),('nemui','ねむい、ねむい',0,1),('m-onaka','おなか、すいた',-8,.8),('m-ohayo','おはよう',-8,.8),('m-nemui','ねむい、ねむい',-8,.8),('ah','あー',0,1),('lets','きょうは、なにする？',0,1)]:
    x,sr=pyopenjtalk.tts(text,half_tone=ht,speed=1.0 if rate==1 else 1/rate);x=x/32768
    if rate!=1:  # 少し低い人の声：全体をゆっくり読んで口の大きさも変える
        n=int(len(x)/rate);x=np.interp(np.arange(n)*rate,np.arange(len(x)),x)
    x=x/np.abs(x).max()*.8;x=x+rng.normal(0,.002,len(x));save(name+'.wav',x,sr);print(name,sr,round(len(x)/sr,2),'秒')
