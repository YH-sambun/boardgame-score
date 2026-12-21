# 사전 보강 (2026-12-21): 정답 후보마다 추리할 때 넣어 볼 만한 연관 명사 12개씩 받아 없는 단어만 추가 → new3.json → vocab.json 에 합침
import json,urllib.request,concurrent.futures as cf,re,sys
def call(prompt,temp=0.6):
    body={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseMimeType':'application/json','temperature':temp}}
    for t in range(4):
        try:
            req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=300))
            return json.loads(r['candidates'][0]['content']['parts'][0]['text'])
        except Exception as e: print('retry',e,file=sys.stderr)
    return {}
d=json.load(open('/tmp/w/vocab.json')); have=set(d['words']); ans=d['answers']
B=[ans[i:i+40] for i in range(0,len(ans),40)]
def rel(batch):
    return call("각 단어마다, 사람들이 그 단어를 추리할 때 떠올려 넣어 볼 만한 연관 명사(동의어, 비슷한 말, 함께 쓰이는 말, 종류, 부분)를 12개씩 적어 줘. 표준어 한 단어(띄어쓰기 없음)만, 고유명사·상표 제외. JSON 객체 {단어: [연관 명사...]} 만 출력.\n\n"+' '.join(batch))
new=set()
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(rel,B):
        if isinstance(r,dict):
            for v in r.values():
                for w in v if isinstance(v,list) else []:
                    if isinstance(w,str) and re.fullmatch(r'[가-힣]{2,6}',w) and w not in have: new.add(w)
new=sorted(new); print('new',len(new))
C=[new[i:i+300] for i in range(0,len(new),300)]
def rate(batch):
    return call("아래 한국어 단어 목록에서 표준 한국어 명사가 아니거나(지어낸 말, 오타, 띄어 써야 하는 구, 동사·형용사, 고유명사·상표) 비속어인 단어만 골라 줘. JSON {\"bad\":[...]} 만 출력.\n\n"+' '.join(batch),0.1)
bad=set()
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(rate,C):
        if isinstance(r,dict): bad|=set(r.get('bad',[]))
keep=[w for w in new if w not in bad]
json.dump(keep,open('/tmp/w/new3.json','w'),ensure_ascii=False); print('keep',len(keep))
