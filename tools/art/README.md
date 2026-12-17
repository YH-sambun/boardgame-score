# 도트 SD 그림 만들기

앱의 그림은 모두 **2등신 SD 캐릭터 · 16비트 도트** 한 가지 그림체입니다.
구글 이미지 생성(Gemini 이미지 모델)으로 3×3 시트를 만들고, 잘라서 64px 도트로 줄인 뒤 한 장(스프라이트)으로 묶어 씁니다.

| 파일 | 내용 | 쓰는 곳 |
|---|---|---|
| `img/games/icons.webp` | 게임 아이콘 59종 + 앱 아이콘 (64px, 8열) | `js/games/index.js` 의 `SPRITE` 순서 |
| `img/art-play.webp` | 하이브 조각, 컴퓨터 얼굴, 결과 리액션, 카드 장기·십이장기 동물, 로스트 시티 탐험지, 포커 J·Q·K | `js/art.js` |
| `img/art-piece.webp` | 판 위의 말: 체스(상아·흑단 조각), 장기(손때 묻은 나무 조각), 카드 장기·오니타마, 4색 말(쿼리도·산토리니·윷놀이) | `js/art.js` |
| `img/mb-w.webp`, `img/mb-b.webp` | 체스판 대리석 칸 | CSS |
| `img/parchment.webp` | 스컬킹 점수표 양피지 | CSS |
| `img/art-badge.webp` | 체스 퀴즈 단계 10개, 업적 28개 | `js/art.js` (전적 화면에서만 받음) |
| `img/cards/hwatu.webp` | 화투 48장 그림(광·열끗·띠·피 36종) + 보너스 피 2장 + 고·스톱·나가리·흔들기 리액션 (64px, 8열, `hwatu.json` 순서, `sheeth.py`로 생성) | `js/games/hwatu-core.js` 의 `ART` |
| `img/games/matgo.webp`, `gostop.webp` | 맞고·고스톱 목록 아이콘 (64px 한 장씩) | `js/games/index.js` |
| `img/cards/secretletter.webp` | 편지 심리전 카드 1~8 + 뒷면 | `js/games/secretletter.js` |
| `icons/*.png` | 홈 화면 앱 아이콘 | `manifest.webmanifest` |

## 그림체 규칙 (프롬프트에 항상 넣기)
- cute 2-head-tall chibi SD character, huge round head, tiny body, big simple dot eyes, rosy cheeks
- 16-bit pixel art, thick dark brown outline, limited bright palette, crisp square pixels, no anti-aliasing
- plain flat pure white background, no text
- **`style-ref.png`(첫 시트)를 기준 그림으로 함께 보내** 같은 그림체가 나오게 함

## 새 그림 추가 순서
1. `icons.json`/`extra.json`/`cards.json` 에 `[id, 설명]` 을 덧붙임
2. `GEMINI_API_KEY=... python3 tools/art/sheetx.py <시트번호>` → 3×3 시트 생성 (참고 그림 자동 첨부)
3. `python3 tools/art/cut.py 64 <목록.json> <시트들> <칸 폴더>` → 배경 지우고 64px 로 자름
4. `python3 tools/art/sprite.py <칸 폴더> <이름 목록.json> <출력.png> 64 8` → 한 장으로 묶고 webp 로 저장
5. `js/art.js`(또는 `index.js` 의 `SPRITE`) 목록에 같은 순서로 id 추가, CSS 의 `?v=` 숫자를 올려 새 그림을 받게 함

트래픽: 64px·무손실 webp 로 전체 약 210KB, 처음 한 번만 받고 서비스 워커가 저장해 둡니다.

## 장기판·장기알 (사진풍 원목, 2026-12)
- `img/jg-wood.webp`: 홍목 나무판 질감. 프롬프트: "Seamless tileable top-down texture of a medium warm reddish-brown rosewood veneer board surface (like a traditional Korean janggi board), with gentle wavy figured grain ... no lines, no text". 결과의 위쪽 55%만 잘라 450×500으로 줄임. 장기판·오목판(오목·포인트 오목)이 같이 씀. 선은 SVG/CSS로 밝은 상감색(#f3dcae).
- `img/jg-pieces.webp`: 7×2 칸(128px) 원목 팔각 장기알. 순서 K R C H E A P, 윗줄 초(청록 먹), 아랫줄 한(빨강 먹). 초 시트를 먼저 만들고(3×3 흰 바탕, 글자 순서 지정), 한 시트는 초 시트를 참고 그림으로 넣어 "같은 모양, 글자만 빨강"으로 생성. 흰 바탕은 모서리에서 flood fill로 지움, 크기 비율 유지.

## 도구 화면 (2026-12)
- `img/art-tools.webp`: 도구 아이콘 7종 + 동전 앞(해)·뒤(달) + 셀레스티아 주사위 면(먹구름·번개·새떼·해적·빈 면). 목록 `tools/art/tools-sprite.json`, 프롬프트 `tools.json`·`celdice.json` (3×3 시트, style-ref 첨부).
- `img/dice.webp`: 주사위 1~6 면(64px, 6칸). 프롬프트 `dice.json` + 평면 정면 재생성 시트(“perfectly flat 2D square die face … no perspective”). 도구 주사위와 요트다이스가 같이 씀.
