import sys,json,numpy as np
from scipy.io import wavfile
from scipy.signal import lfilter
def K(x,sr):  # 耳の感じ方に近い重み
    from scipy.signal import bilinear
    f0,G,Q=1681.97,3.99984,.70717;K=np.tan(np.pi*f0/sr);Vh=10**(G/20);Vb=Vh**.49967;a0=1+K/Q+K*K;x=lfilter([(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0],x,axis=0)
    f0,Q=38.1355,.500327;K=np.tan(np.pi*f0/sr);a0=1+K/Q+K*K;return lfilter([1,-2,1],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0],x,axis=0)
for n in sys.argv[1:]:
    j=json.load(open(f'out/v-{n}/log.json'));r=[]
    for f,t in(('a','t0'),('p','t1')):
        sr,x=wavfile.read(f'out/v-{n}/{f}.wav');x=x/32768;s=int((j['s0']-j[t])*sr);x=K(x[max(0,s):s+int(j['bar']*j['bars']*sr)],sr);r.append(10*np.log10((x**2).mean(0).sum()+1e-12)-.691)
    print(n,'曲ぜんぶ %.1f'%r[0],'その段だけ %.1f'%r[1])
