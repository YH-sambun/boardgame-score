# 단어마다 임베딩 받기 (요청 한도에 걸리면 기다렸다 다시). 결과: /tmp/w/ecache.json
import json,sys,numpy as np,time,os
sys.path.insert(0,'/tmp/w'); from emb import embed
d=json.load(open('/tmp/w/vocab.json')); W=d['words']
cache=json.load(open('/tmp/w/ecache.json')) if os.path.exists('/tmp/w/ecache.json') else {}
todo=[w for w in W if w not in cache]
i=0; wait=2
while i<len(todo):
    b=todo[i:i+100]
    try:
        for w,v in zip(b,embed(b,'gemini-embedding-001',256)): cache[w]=[round(x,5) for x in v]
        i+=100; wait=max(1,wait*0.8)
        if (i//100)%10==0: json.dump(cache,open('/tmp/w/ecache.json','w')); print(len(cache),flush=True)
    except Exception as e:
        print('err',e,wait,flush=True); time.sleep(wait); wait=min(60,wait*2)
json.dump(cache,open('/tmp/w/ecache.json','w')); print('done',len(cache))
