# 단어 온도 사전 만들기: vocab.json + 임베딩 캐시 → data/words/ko-words.json, ko-vec.bin
#  1) gen_vocab.py: Gemini 로 분야별·초성별 일반 명사를 모으고, 명사가 아닌 것은 빼고, 정답 후보(흔한 일상 명사)를 고름 → vocab.json
#  2) embed.py: gemini-embedding-001 (SEMANTIC_SIMILARITY, 256차원) 으로 단어마다 벡터 → ecache.json
#  3) build.py: 벡터를 단어마다 최댓값 기준 int8 로 줄여서 저장 (코사인은 단어별 배율과 상관없음)
# 사용: python3 build.py <작업 폴더> <저장소 폴더>
import json, sys, numpy as np
work, repo = sys.argv[1], sys.argv[2]
v = json.load(open(f'{work}/vocab.json'))
cache = json.load(open(f'{work}/ecache.json'))
words = [w for w in v['words'] if w in cache]
idx = {w: i for i, w in enumerate(words)}
answers = sorted({idx[w] for w in v['answers'] if w in idx})
E = np.array([cache[w] for w in words], dtype=np.float32)
q = np.round(E / np.abs(E).max(axis=1, keepdims=True) * 127).astype(np.int8)
json.dump({'dim': E.shape[1], 'words': words, 'answers': answers}, open(f'{repo}/data/words/ko-words.json', 'w'), ensure_ascii=False, separators=(',', ':'))
q.tofile(f'{repo}/data/words/ko-vec.bin')
print(len(words), 'words', len(answers), 'answers', q.nbytes, 'bytes')
