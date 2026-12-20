# 단어 온도 단어 모으기 (세 단계를 차례로 실행한 기록. 작업 폴더는 /tmp/w)
#  1단계: 분야 85개 × 200단어 → cats.json / 2단계: 명사 아닌 것 빼고 정답 후보 고르기 → vocab.json / 3단계: 한 글자·초성별 흔한 단어 보충
# 모델: gemini-3.5-flash (Gemini API). 결과물은 Gemini 가 만든 단어 목록이라 외부 사전 라이선스 문제 없음
import json,urllib.request,concurrent.futures as cf,re,sys
CATS="""음식, 요리, 과일, 채소, 음료, 과자와 간식, 동물, 새, 곤충, 바다 생물, 식물과 꽃, 나무, 날씨, 계절과 시간, 자연과 지형, 우주와 천체, 몸과 신체, 질병과 건강, 병원과 의료, 감정, 성격, 인간관계, 가족, 직업, 학교와 교육, 공부와 학문, 과학, 수학, 컴퓨터와 인터넷, 전자제품, 기계와 도구, 집과 가구, 부엌용품, 생활용품, 옷, 신발과 액세서리, 화장품과 미용, 색깔과 모양, 교통수단, 도로와 여행, 건물과 장소, 도시와 마을, 나라와 지역, 회사와 직장, 경제와 돈, 쇼핑과 가게, 법과 정치, 사회와 문화, 역사, 종교와 신화, 전쟁과 군사, 스포츠, 놀이와 게임, 음악, 미술, 영화와 방송, 책과 문학, 언어와 글, 축제와 행사, 취미, 운동과 동작, 소리와 감각, 재료와 물질, 에너지와 환경, 농업과 어업, 동화와 상상, 추상 개념, 생각과 마음, 일상 행동(명사형), 의사소통, 시간 단위와 숫자, 위치와 방향, 크기와 양, 안전과 사고, 범죄와 경찰, 요일과 기념일, 그릇과 용기, 문구류, 악기, 보석과 광물, 빛과 불, 물과 액체, 무늬와 장식, 기분과 상태, 철학과 가치""".replace('\n','').split(', ')
def ask(cat):
    prompt=f"'{cat}'와(과) 관련된 한국어 일반 명사를 200개 적어 줘. 표준국어대사전에 있는 단어만, 띄어쓰기 없는 한 단어(2~4글자 위주), 고유명사·상표·외래어 줄임말·문장 금지. 쉬운 단어부터 조금 어려운 단어까지 섞어서. JSON 문자열 배열만 출력."
    body={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseMimeType':'application/json','temperature':0.7}}
    for t in range(3):
        try:
            req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=180))
            return cat,json.loads(r['candidates'][0]['content']['parts'][0]['text'])
        except Exception as e: err=e
    return cat,[]
out={}
with cf.ThreadPoolExecutor(8) as ex:
    for cat,ws in ex.map(ask,CATS): out[cat]=ws; print(cat,len(ws),file=sys.stderr)
json.dump(out,open('/tmp/w/cats.json','w'),ensure_ascii=False)
import json,urllib.request,concurrent.futures as cf,re,sys
d=json.load(open('/tmp/w/cats.json'));s=set()
for v in d.values():
  for w in v:
    if isinstance(w,str) and re.fullmatch(r'[가-힣]{1,6}',w): s.add(w)
words=sorted(s); B=[words[i:i+300] for i in range(0,len(words),300)]
def ask(batch):
    prompt=("아래 한국어 단어 목록을 검토해 줘.\n"
      "1) bad: 표준 한국어 명사가 아니거나(지어낸 말, 오타, 띄어 써야 하는 구, 동사·형용사, 고유명사·상표) 비속어인 단어\n"
      "2) easy: 오늘의 단어 퀴즈 정답으로 쓰기 좋은, 초등학교 고학년이면 아는 흔한 일상 명사 (전체의 20% 정도만, 너무 뻔한 1글자는 빼기)\n"
      'JSON {"bad":[...],"easy":[...]} 만 출력.\n\n'+' '.join(batch))
    body={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseMimeType':'application/json','temperature':0.2}}
    for t in range(3):
        try:
            req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=240))
            return json.loads(r['candidates'][0]['content']['parts'][0]['text'])
        except Exception as e: print('retry',e,file=sys.stderr)
    return {'bad':[],'easy':[]}
bad=set();easy=set()
with cf.ThreadPoolExecutor(8) as ex:
    for i,r in enumerate(ex.map(ask,B)):
        bad|=set(r.get('bad',[]));easy|=set(r.get('easy',[]))
keep=[w for w in words if w not in bad]
ans=[w for w in keep if w in easy and len(w)>=2]
json.dump({'words':keep,'answers':ans},open('/tmp/w/vocab.json','w'),ensure_ascii=False)
print(len(words),len(keep),len(ans))
import json,urllib.request,concurrent.futures as cf,re,sys
def call(prompt,temp=0.7):
    body={'contents':[{'parts':[{'text':prompt}]}],'generationConfig':{'responseMimeType':'application/json','temperature':temp}}
    for t in range(3):
        try:
            req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
            r=json.load(urllib.request.urlopen(req,timeout=240))
            return json.loads(r['candidates'][0]['content']['parts'][0]['text'])
        except Exception as e: print('retry',e,file=sys.stderr)
    return []
P=["한국어 한 글자 일반 명사를 250개 (예: 집, 밥, 돈, 별, 손, 꿈). 표준어만."]
for c in 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ':
    P.append(f"'{c}'(으)로 시작하는, 한국 사람이 매일 쓰는 아주 흔한 일상 명사 250개. 쉬운 기본 단어 위주(집안, 몸, 사람, 시간, 장소, 물건, 감정, 자연). 표준어 한 단어만.")
    P.append(f"'{c}'(으)로 시작하는 한국어 명사 중 신문·교과서에 자주 나오는 단어 250개 (사회, 경제, 과학, 문화, 추상 개념 포함). 표준어 한 단어만.")
P=[p+" JSON 문자열 배열만 출력." for p in P]
d=json.load(open('/tmp/w/vocab.json')); have=set(d['words'])
new=set()
with cf.ThreadPoolExecutor(8) as ex:
    for ws in ex.map(call,P):
        for w in ws:
            if isinstance(w,str) and re.fullmatch(r'[가-힣]{1,6}',w) and w not in have: new.add(w)
new=sorted(new); print('new',len(new))
B=[new[i:i+300] for i in range(0,len(new),300)]
def rate(batch):
    return call("아래 한국어 단어 목록을 검토해 줘.\n1) bad: 표준 한국어 명사가 아니거나(지어낸 말, 오타, 구, 동사·형용사, 고유명사·상표) 비속어인 단어\n2) easy: 오늘의 단어 퀴즈 정답으로 쓰기 좋은, 초등학교 고학년이면 아는 흔한 일상 명사 (2글자 이상, 전체의 20% 정도만)\n"+'JSON {"bad":[...],"easy":[...]} 만 출력.\n\n'+' '.join(batch),0.2)
bad=set();easy=set()
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(rate,B):
        if isinstance(r,dict): bad|=set(r.get('bad',[]));easy|=set(r.get('easy',[]))
keep=[w for w in new if w not in bad]
d['words']=sorted(set(d['words'])|set(keep)); d['answers']=sorted(set(d['answers'])|{w for w in keep if w in easy and len(w)>=2})
json.dump(d,open('/tmp/w/vocab.json','w'),ensure_ascii=False)
print(len(d['words']),len(d['answers']))
