import sys,json,numpy as np,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
from scipy.io import wavfile
ns=sys.argv[2:];fig,ax=plt.subplots(len(ns),1,figsize=(13,3.1*len(ns)))
for a,n in zip(np.atleast_1d(ax),ns):
    j=json.load(open(f'out/v-{n}/log.json'));sr,x=wavfile.read(f'out/v-{n}/p.wav');x=x.mean(1)/32768;s=int((j['s0']-j['t1'])*sr);b=int(j['bar']*sr);x=x[s:s+2*b];a.specgram(x+1e-7,NFFT=2048,noverlap=1700,Fs=sr,vmin=-130,vmax=-35,cmap='magma');a.set_ylim(0,6000);a.set_title(n);d=np.abs(np.diff(x));print(n,'いちばん大きい段差',round(float(d.max()/np.abs(x).max()),3))
    for i in range(33): a.axvline(i*j['bar']/16,color='w',lw=.4 if i%4 else 1,alpha=.4)
plt.tight_layout();plt.savefig(sys.argv[1],dpi=70)
