import glob,os,sys,numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from pocketsphinx import Decoder,Config
W='hello morning banana elephant computer sunday rabbit chocolate seven window yellow monkey system dancing robot music party summer kitchen coffee'.split()
d=Decoder(Config(samprate=16000,logfn='/dev/null',lm=None,beam=1e-60,wbeam=1e-50));d.add_jsgf_string('g','#JSGF V1.0;\ngrammar g;\npublic <s> = '+'|'.join(W)+';');d.activate_search('g')
for k,n in(('a','もとの声'),('t','しゃべりのまま高さだけ'),('s','1音ずつ歌う'),('q','1音ずつ・1オクターブ上')):
    ok=0;miss=[]
    for f in sorted(glob.glob(f'{sys.argv[1]}/{k}/*.wav')):
        sr,x=wavfile.read(f);x=x/32768;w=os.path.basename(f)[:-4].split('-')[2];y=resample_poly(np.concatenate([np.zeros(6000),x,np.zeros(9000)]),160,441);y=y+np.random.default_rng(1).normal(0,.0015,len(y))
        d.start_utt();d.process_raw((np.clip(y,-1,1)*30000).astype(np.int16).tobytes(),False,True);d.end_utt();h=d.hyp();g=h.hypstr if h else '-'
        if g==w:ok+=1
        else:miss.append(w+'→'+g)
    print(n,f'{ok}/40',' '.join(miss)[:int(sys.argv[2])])
