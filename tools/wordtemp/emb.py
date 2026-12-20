# Gemini 임베딩 요청 도우미 (프록시가 API 키를 붙여 줌. 직접 실행할 땐 ?key= 를 붙이세요)
import json,urllib.request,sys,math
def embed(words,model='gemini-embedding-001',dim=256,task='SEMANTIC_SIMILARITY'):
    body={'requests':[{'model':f'models/{model}','content':{'parts':[{'text':w}]},'taskType':task,'outputDimensionality':dim} for w in words]}
    req=urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:batchEmbedContents',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
    return [e['values'] for e in json.load(urllib.request.urlopen(req,timeout=120))['embeddings']]
if __name__=='__main__':
    ws='사과 배 과일 바나나 컴퓨터 노트북 학교 선생님 학생 바다 파도 자동차 기차 사랑 행복 슬픔'.split()
    for model in ['gemini-embedding-001','gemini-embedding-2']:
        try: E=embed(ws,model)
        except Exception as e: print(model,'ERR',e, getattr(e,'read',lambda:b'')()[:300]); continue
        n=lambda v: [x/math.sqrt(sum(y*y for y in v)) for x in v]
        E=[n(v) for v in E]
        cos=lambda a,b: sum(x*y for x,y in zip(a,b))
        print(model)
        for i,w in enumerate(ws[:12:2]):
            r=sorted(((cos(E[i*2],E[j]),ws[j]) for j in range(len(ws)) if j!=i*2),reverse=True)[:4]
            print(' ',ws[i*2],[(b,round(a*100,1)) for a,b in r])
