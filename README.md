# 🎲 보드게임

가족 보드게임 점수 계산 + 전적 누적 웹앱. 홈 화면은 두 구역으로 나뉩니다.

- **기록하기**(실물로 하고 점수만 입력): 스컬킹, 루미큐브, 요트다이스, 참새작, 셀레스티아, 다빈치 코드(+추리 도우미), 클루(추리 노트), 체스(결과만)
- **바로 하기**(화면에서 직접 플레이): 요트다이스, 체스(시계 선택), 체스 퀴즈, 오목, 윷놀이, 장기, 스도쿠(9×9·6×6), 러시아 워, 섯다, 맞고, 고스톱(3~5명, 4~5명은 광팔기), 인디언 포커, 세븐 포커, 텍사스 홀덤, 결! 합!, 흑과 백, 4인 삼목, 나인 멘스 모리스, 십이장기, 몽타주, 저울 추리, 마방진, 수식 100
  - 새 두뇌게임 10종(팬메이드 예능 게임 등을 참고해 규칙 방식만 가져오고 이름·화면은 직접 만듦): 베팅 오목, 수식 맞히기, 아슬아슬 13, 네모네모세기, 비밀 코드, 히트, 스테이, 울타리 치기(슬리더링크), 벽 땅따먹기, 카드 행마 장기, 외워서 포커. 게임 소개에 '○○와 비슷한 방식'으로 참고한 게임을 적어 둠 (`js/games/index.js` 의 `like`)
  - 게임 목록: 타일마다 인원(1~2명 · 혼자 가능)과 NEW 표시, 위쪽 인원 필터(전체·혼자·둘이서·여럿·새 게임, 마지막 선택 기억). 게임을 누르면 소개 → '규칙 보기'로 규칙을 한 장씩 넘겨 봄(←→ 키, 폰은 좌우로 밀기). 폰에서는 화면 아래에서 올라오는 시트
  - 보드게임 방식 5종: 길막기 벽(쿼리도와 비슷), 카드 넘기기 장기(오니타마와 비슷, 카드 12장 직접 만듦), 숫자 타일 추리(다빈치 코드를 화면에서 직접 하는 모드, 기존 점수 기록은 그대로), 모서리 블록(블로커스와 비슷, 판에서 미리 보고 ✔로 확정), 다리 잇기(하시 퍼즐). 모두 1명이면 컴퓨터와(퍼즐 제외)
  - 보드게임 방식 6종: 육각 곤충(하이브와 비슷), 높이 쌓기(산토리니와 비슷), 탐험 카드(로스트 시티와 비슷, 탐험지 다섯 곳 직접 만듦), 편지 심리전(러브 레터와 비슷, 카드 8종 이름·효과 문구 직접 만듦), 타일 공방(아줄과 비슷, 색·무늬 직접 만듦), 누리카베(퍼즐). 그림은 모두 이모지·도형으로 통일
  - 단어 온도(꼬맨틀과 비슷): 숨은 단어와 뜻이 얼마나 가까운지 온도·순위로 알려 주는 단어 추리. 사전 약 1만 5천 단어와 뜻 벡터는 Gemini로 미리 만들어 `data/words/`에 넣음(약 3.9MB, 처음 열 때 한 번 받음). 만드는 법은 `tools/wordtemp/`
  - 두뇌게임(예능 프로그램에 나온 게임의 규칙만 가져와 직접 그린 화면): 결! 합!·몽타주·수식 100은 여럿이 한 화면, 흑과 백·수식 100은 한 기기를 돌려 가며(가림막), 저울 추리·마방진은 혼자 푸는 퍼즐. 흑과 백은 1명이면 컴퓨터와
  - 섯다·포커는 돈 대신 칩으로만 하고, 끝났을 때 남은 칩이 점수(전적에 누적). 혼자면 컴퓨터 1~4명과, 여럿이면 한 기기를 돌려 가며(차례마다 '카드 보기')
  - 혼자면 컴퓨터와: 체스(5단계), 장기(쉬움·보통·어려움·최강, 웹 워커에서 계산), 오목·윷놀이·요트다이스(쉬움·보통·어려움). 참가자를 1명만 고르면 컴퓨터가 상대로 들어가고, 계산은 모두 브라우저 안에서 합니다 (`js/games/*-ai.js`). 컴퓨터는 전적·레이팅·업적에서 빠집니다.
- **도구**: 선 뽑기(손가락·명단 룰렛), 타이머(모래시계·턴 시계), 주사위·코인·셀레스티아 위험 주사위
- **전적**: 순위표, 상대 전적, 레이팅(Elo), 업적
- **노트북·PC 화면**: 위쪽 메뉴가 제목줄 한 줄로 합쳐지고, 게임 화면은 창 높이에 맞춰 판 크기가 줄어 스크롤 없이 한 화면에 들어옵니다 (요트다이스·클루·다빈치 코드는 좌우 2단)
- **업무 모드**: 키보드 ` 키(또는 오른쪽 위 메뉴)로 켜고 끕니다. 제목이 '업무 현황'으로 바뀌고 흑백 스프레드시트처럼(칸 격자 바탕, 수식 입력줄, 아래쪽 시트 탭, 맑은 고딕, 표 칸마다 선) 보이며, 움직이는 효과·소리·업적 팝업이 꺼집니다. 다시 열어도 유지돼요
  - **친구**(로그인 시): 친구 코드·초대 링크로 친구를 맺으면, 전적에서 '친구만'을 골라 나와 친구끼리만 순위·상대 전적·레이팅을 계산하고, '오늘의 문제' 탭에서 체스 퀴즈·스도쿠·러시아 워·슬리더링크·누리카베·다리 잇기·수식 신호등·저울 추리·대칭 퍼즐·큐브 세기·단어 온도 오늘의 문제 결과를 친구와 비교

 다른 게임은 `js/games/` 에 모듈을 추가하면 됩니다.

- 빌드 도구 없음 (순수 HTML/JS) → GitHub Pages에 그대로 올리면 동작
- `js/firebase-config.js` 가 비어 있으면 **이 기기(localStorage)에만 저장**, 채우면 **Firestore** 에 저장되어 모든 기기에서 공유
- Google로 로그인한 누구나 사용 가능, 기록은 계정별로 따로 저장 (남의 기록은 볼 수 없음)
- 참가자에 Google 이메일을 연결하면 그 사람 계정에서도 함께 한 게임을 보고 점수 입력 가능 (삭제는 만든 사람만)
- **클루**는 점수 대신 각자 폰에 쓰는 개인 추리 노트(본인 계정에만 저장, 다른 사람은 못 봄)
- 홈 화면에 추가하면 앱처럼 전체화면으로 실행 (PWA)

## 1. GitHub 저장소 + Pages
1. GitHub에서 새 저장소 생성 (예: `boardgame-score`, Public)
2. 이 폴더의 파일을 전부 올리기 (index.html이 저장소 최상위에 있어야 함)
3. 저장소 **Settings → Pages → Source: Deploy from a branch → `main` / `(root)`** 저장
4. 1~2분 뒤 `https://<아이디>.github.io/boardgame-score/` 접속

## 2. Firebase / Firestore
1. https://console.firebase.google.com → 프로젝트 추가 (애널리틱스 꺼도 됨)
2. **빌드 → Firestore Database → 데이터베이스 만들기** (위치: `asia-northeast3` 서울, 프로덕션 모드)
3. **빌드 → Authentication → 시작하기 → Sign-in method → Google 사용 설정**
4. **Authentication → 설정 → 승인된 도메인** 에 `<아이디>.github.io` 추가
5. **프로젝트 설정(⚙️) → 내 앱 → 웹(</>) 앱 추가** → 나오는 `firebaseConfig` 값을 `js/firebase-config.js` 에 붙여넣기
   (apiKey 는 공개돼도 되는 값입니다. 보안은 아래 규칙이 담당)
6. **Firestore → 규칙** 탭에 `firestore.rules` 내용을 붙여넣고 게시
   (규칙을 바꿀 때는 앱을 먼저 배포한 뒤 규칙을 게시. 기기 간 덮어쓰기 방지 원칙은 [SYNC.md](SYNC.md))

## 데이터 구조 (Firestore)
- `users/{uid}/players/{id}`: `{ name, email, createdAt }` — 내 참가자 목록
- `users/{uid}/meta/settings`: `{ statsResetAt: { [gameId]: ms } }` — 전적 초기화 시점
- `users/{uid}/notes/{sessionId}`: `{ marks:{ [항목]: { [자리]: 'x'|'o'|'?' } }, rows:{ [항목]: 'out'|'star' }, memo, updatedAt }` — 클루 개인 노트, 본인만 읽기/쓰기
- `friendCodes/{코드}`: `{ uid, name, email, createdAt }` — 내 친구 코드(6자리). 코드를 아는 사람만 그 문서를 읽음 (목록 조회 불가)
- `friendships/{작은uid_큰uid}`: `{ members:[uid,uid], people:{ [uid]:{ name, email } }, code, createdAt }` — 상대 코드를 알아야 만들 수 있고, 두 사람만 읽기·끊기
- `dailyScores/{uid}/items/{게임_날짜_단계_참가자}`: `{ gameId, daily, level, name, score, elapsed, solved, moves, mistakes, hints, stat, sessionId, finishedAt, owner }` — 오늘의 문제 결과(가장 좋은 것, stat 은 게임마다 다른 네 번째 칸 값). 본인만 쓰고 본인·친구만 읽음
- `sessions/{id}`: `{ gameId, ownerUid, ownerName, viewerEmails, players:[{id,name,email}], playerIds, settings, data, totals, status:'playing'|'finished', createdAt, updatedAt, finishedAt }`
  - `viewerEmails` 에 든 계정은 읽기/점수 수정 가능, 삭제·공유대상 변경은 `ownerUid` 만
  - 스컬킹 `data`: `{ rounds:[{ bids:[], wins:[], bonus:[] }], current }`, `settings`: `{ startRound, endRound }`
  - 예전 위치(`users/{uid}/sessions`)의 기록은 로그인 시 자동으로 옮겨집니다.
  - 루미큐브 `data`: `{ rounds:[{ winner, left:[] }], current }` (`winner`: 승자 자리 번호, `left`: 각자 남은 타일 합)
  - 요트다이스 `data`: `{ scores:{ ones:[], twos:[], …, yacht:[] } }` (칸별로 참가자 순서 배열, 빈 칸은 null)
  - 체스 `data`: `{ mode:'local'|'online'|'ai'|'record', white, moves:[uci], result:{ winner, reason }, level, seats:{ 자리: uid }, drawOffer, started, seq, clockOpt, clock:{ base, inc, left:[ms], at, paused } }`
    - 기록하기(`settings.mode:'record'`)는 `{ mode:'record', white, result, count }` 만 씀
  - 체스 퀴즈 `data`: `{ level(1~10, 0=직접), types:[종류], started, cur, problems:[{ type, grade, pts, limit, noHint, oneShot, fen, color, first, player, moves:[uci], status, hint, mistakes, points }] }`
  - 요트다이스 플레이 모드: `settings.mode:'play'`, `data.play:{ dice:[5], held:[5], rolls }` 추가, 컴퓨터 상대는 `settings.cpus:0~3, cpuLevel:0~2`
  - 컴퓨터 자리는 `players` 에 `{ id:'cpu', name:'컴퓨터' }` 로 들어갑니다
  - 셀레스티아 `data`: `{ voyages:[{ gains:[], last }], current }`, `settings`: `{ target }`
  - 다빈치 코드 `data`: `{ rounds:[{ order:[탈락 순서 자리], winner, streak3:[] }], current }`, 개인 노트 `{ me, joker, rows:{ [자리|'me']: [{ c:'b'|'w', v, not:[] }] }, memo }`
  - 오목 `data`: `{ moves:[칸 번호], winner, draw }`, `settings`: `{ renju, cpuSide:'black'|'white', cpuLevel:0~2 }`
  - 윷놀이 `data`: `{ pieces:[[{ pos, line, steps }]], turn, pending:[], canThrow, sticks, catches:[], caught:[], winner, log }`, `settings`: `{ pieces, backdo, cpus:1~3, cpuLevel:0~2 }`
  - 장기 `data`: `{ moves:[from*100+to], winner, draw, reason }`, `settings`: `{ choSetup, hanSetup:'HEHE'|'EHEH'|'HEEH'|'EHHE', cpuSide:'c'|'h', cpuLevel }` (칸 번호 = y*9+x)
  - 스도쿠 `data`: `{ level, daily, puzzle, solution, cells(81자), notes:{ 칸: 비트 }, mistakes, hints, elapsed, solved, gaveUp }`
  - 러시아 워 `data`: `{ level, daily, start, min, cur(36자), hist:[], moves, hints, elapsed, solved, gaveUp }`. 문제는 `node tools/gen-carpark.mjs` 로 만든 `js/games/carpark-puzzles.js`
  - 맞고·고스톱 `data`: `{ mode:'matgo'|'gostop', scores:[누적 점수], no, dealer, carry(나가리 배수), nagariDouble, r:{ act(치는 자리), sitters:[{ s, cs, g }](광 판 사람), deck, board, hands:[{ cs }], caps:[{ cs }], gos, lastGo, shakes, pass(폭탄 뒤 뒤집기만), ppeok:[{ m, by }], turn, phase:'play'|'pickHand'|'pickFlip'|'go'|'done', pend, res, msg }, log }`, `settings`: `{ cpus, cpuLevel, rounds, bonus, nagari }`. 공통 엔진은 `js/games/hwatu-core.js`, 화투 그림은 `img/cards/hwatu.webp`
  - 섯다·인디언 포커·세븐 포커·텍사스 홀덤 `data`: `{ chips:[], no(판 번호), dealer, carry(재경기로 넘어간 판돈), h:{ deck, cards:[[{ c, up }]], board, folded, put, bet, st(판 시작 칩), step, toAct, cur, raises, phase:'bet'|'done', res, pot, msg }, log }`, `settings`: `{ cpus, cpuLevel, chips, ante, hands }`. 공통 엔진은 `js/games/poker-core.js` (사이드 팟 대신 한 판에 낼 수 있는 칩을 가장 적게 가지고 시작한 사람의 칩까지로 묶음)
  - 새 두뇌게임 `data` 는 각 파일 맨 위 주석 참고 (`betomok`, `eqguess`, `over13`, `rectsum`, `seccode`, `hitstay`, `fence`, `wallgo`, `cardjanggi`, `mempoker`)
  - 참새작 `data`: `{ hands:[{ result:'win'|'draw'|null, winner, how:'ron'|'tsumo', from, sets:['shun'|'kou',…], dora, red, tanyao, chanta, yakuman, manual }], current }`

전적(1등 횟수, 승률, 평균 점수, 최고 점수, 평균 등수), 상대 전적, 레이팅, 업적은 모두 완료된 `sessions` 로부터 계산하고 따로 저장하지 않습니다 (`js/stats.js`, `js/achievements.js`).

## 배포할 때
`./bump-version.sh` 를 실행하면 파일 버전 번호가 바뀌어 브라우저가 옛 파일을 쓰지 않습니다.

## 새 게임 추가하기
`js/games/skullking.js` 를 참고해 `{ id, name, minPlayers, maxPlayers, settingsFields, initData, computeTotals, renderPlay }` 를 내보내는 모듈을 만들고 `js/games/index.js` 의 `GAME_META` 에 한 줄 추가하세요 (`modes`, `color`). 게임 파일은 그 게임을 열 때만 불러옵니다.

## 게임 그림 넣기
`img/games/` 폴더에 그림(정사각형, WebP나 PNG 권장, 256px 정도)을 넣고 `js/games/index.js` 의 해당 게임 줄에 `img: '파일이름.webp'` 를 추가하면, 글자 아이콘 대신 그 그림이 홈·기록·도움말에 나옵니다.

## 스컬킹 점수 규칙 (공식 룰북 기준)
| 상황 | 점수 |
|---|---|
| 1 이상 예측 성공 | 예측 × 20 + 보너스 |
| 1 이상 예측 실패 | 차이 × −10 (보너스 없음) |
| 0 예측 성공 | 라운드 × 10 + 보너스 |
| 0 예측 실패 | 라운드 × −10 |

보너스(예측 성공 시만): 색 14 +10, 검정 14 +20, 해적이 잡은 인어 +20, 스컬킹이 잡은 해적 +30, 인어가 잡은 스컬킹 +40, 약탈품 동맹 +20(둘 다 성공 시)

## 루미큐브 점수 규칙 (공식 룰북 기준)
| 상황 | 점수 |
|---|---|
| 진 사람 | −(받침대에 남은 타일 숫자 합), 조커는 30 |
| 이긴 사람(먼저 다 내려놓음) | 진 사람들 남은 합의 총합만큼 + |
| 더미가 바닥나 아무도 못 끝냄 | 남은 합이 가장 적은 사람이 승자, 승자는 Σ(상대 남은 합 − 자기 남은 합) |

한 판 점수의 합은 항상 0이고, 판수는 자유롭게 늘려 가며 누적 합계로 순위를 정합니다. 남은 타일은 숫자 버튼(1~13, 조커)으로 하나씩 눌러 더할 수 있습니다.

## 요트다이스 점수 규칙 (12칸)
| 칸 | 점수 |
|---|---|
| 1 ~ 6 | 해당 눈의 합 |
| 보너스 | 1~6 합계가 63점 이상이면 +35 |
| 초이스 | 주사위 5개 합 |
| 포카드 | 같은 눈 4개 이상일 때 5개 합 |
| 풀하우스 | 3개+2개일 때 5개 합 |
| 스몰 스트레이트 | 4개 연속이면 15 |
| 라지 스트레이트 | 5개 연속이면 30 |
| 요트 | 5개 모두 같으면 50 |

조건을 못 맞춘 칸에 기록하면 0점. 칸을 누르면 그 칸에 나올 수 있는 점수만 버튼으로 나옵니다.

## 참새작 점수 규칙 (すずめ雀 기준)
손패 6장으로 몸통(순자·커쯔) 2개를 만들면 화료. 시작 점수 40점, 동·남·서·북 4바퀴(부친은 매 판 다음 사람에게).

| 항목 | 점수 |
|---|---|
| 순자 / 커쯔 | 1 / 2 |
| 도라, 적패(빨간 삭수·중) | 1장당 1 |
| 탕야오(2~8만) / 찬타(두 몸통 모두 1·9·발·중 포함) | +1 / +2 |
| 올그린(2·3·4·6·8·발만) / 친야오(1·9·발·중만) / 슈퍼레드(전부 빨강) | +10 / +15 / +20 |
| 부친이 화료 | +2 (5점 조건에는 미포함) |

- 5점 이상이어야 화료 가능
- 론: 버린 사람이 전액 지불 / 쯔모: 나머지가 똑같이 나눠 지불(올림)
- 유국: 점수 이동 없음
- 집에서 쓰는 규칙이 다르면 판마다 '직접 입력'에 점수를 넣으면 됩니다.

## 클루 추리 노트
- 카드 구성: **오리지널**, **오리지널 (2016~, 화이트 부인 → 오키드 박사)**, **심슨 (1판)**, **심슨 (2판)** 중 선택하거나 '목록 편집'으로 직접 입력 (함께하는 모두가 같은 목록을 씀). 심슨 1판·2판은 용의자만 다르고 도구·장소는 같습니다.
- 내 추리 노트: 칸을 누를 때마다 ✗(없음) → ✓(가짐) → ?(의심) → 빈칸, 항목 이름을 누르면 취소선 → ⭐(정답 후보). 메모 칸과 '가리기' 버튼이 있습니다.
- 노트는 `users/{내 uid}/notes/{게임 id}` 에 저장되어 (기존 '내 계정 전용' 규칙 적용, 규칙 추가 게시 불필요) **본인만** 볼 수 있습니다. 게임을 만든 사람 화면에서도 다른 사람 노트는 보이지 않습니다.
- 다른 사람이 자기 폰에서 노트를 쓰려면 참가자에 그 사람의 Google 이메일을 연결해 두면 됩니다.
- 게임 종료 시 정답을 맞힌 사람을 고르면 전적에 1등으로 기록됩니다.

## 체스
새 게임에서 참가자를 **1명** 고르면 컴퓨터와, **2명** 고르면 사람끼리 둡니다.

| 방식 | 설명 |
|---|---|
| 📱 한 기기 | 한 폰/태블릿으로 번갈아 둠. 무르기·무승부·기권, 판 뒤집기 |
| 🌐 온라인 | 로그인한 두 사람이 각자 폰으로 둠 (Firestore 실시간 동기화). 상대 참가자에 Google 이메일을 연결해 두면, 상대가 '진행 중'에서 그 대국을 열 때 남은 자리에 앉습니다. 무승부 제안·수락, 기권 |
| 🤖 컴퓨터 | 실력 5단계 (입문·쉬움·보통·어려움·최강), 색 선택, 무르기 |

- 규칙 판정(체크메이트·스테일메이트·3회 반복·50수·기물 부족, 앙파상·캐슬링·승급)은 [chess.js](https://github.com/jhlywa/chess.js) 1.4.0 (BSD-2-Clause, `js/games/lib/`)
- 컴퓨터의 수 계산은 직접 작성한 엔진 `js/games/chess-engine.js` (알파-베타 탐색)를 웹 워커에서 돌려 화면이 멈추지 않습니다.
- 전적은 승·무·패와 승률로 표시합니다 (컴퓨터는 전적에 나오지 않음).
- Firestore 규칙은 바꿀 필요 없습니다 (공유받은 사람도 기록 수정 가능한 기존 규칙 그대로).

## 체스 퀴즈
무작위로 고른 상황에서 이기는 수를 찾는 퀴즈. 여러 명이면 번갈아 풀고, 점수 합계로 순위를 매깁니다.

| 종류 | 점수 | 내용 |
|---|---|---|
| 1·2·3수 메이트 | 1·2·3 | 정해진 수 안에 체크메이트. 첫 수 정답은 하나뿐, 상대는 가장 오래 버티는 수로 응수 |
| 퀸으로 몰아 잡기 | 2 | 킹+퀸으로 킹만 남은 컴퓨터를 15수 안에 메이트 |
| 룩으로 몰아 잡기 | 3 | 킹+룩으로 25수 안에 |
| 비숍 둘로 몰아 잡기 | 5 | 킹+비숍 둘로 40수 안에 |

### 난이도 10단계 (또는 '직접 고르기'로 위 종류를 마음대로 섞기)
| 단계 | 나오는 문제 | 문제당 점수 |
|---|---|---|
| 1 입문 | 쉬운 1수 메이트 | 1 |
| 2 초급 | 1수 메이트, 퀸 25수 | 1 |
| 3 초중급 | 헷갈리는 1수 메이트, 쉬운 2수 메이트, 퀸 20수 | 2 |
| 4 중급 | 쉬운 2수 메이트, 퀸 15수, 룩 35수 | 2 |
| 5 중상급 | 2수 메이트, 룩 30수 | 3 |
| 6 상급 | 조용한 첫 수 2수 메이트, 쉬운 3수 메이트, 룩 25수 | 3 |
| 7 고급 | 3수 메이트, 룩 20수 | 4 |
| 8 고수 | 조용한 첫 수 3수 메이트, 비숍 둘 50수 | 5 |
| 9 마스터 | 조용한 첫 수 2·3수 메이트, 비숍 둘 40수, 힌트 없음 | 6 |
| 10 그랜드마스터 | 조용한 첫 수 3수 메이트, 비숍 둘 35수, 힌트 없음, 한 번 틀리면 실패 | 8 |

퍼즐의 '쉬운 편/어려운 편'은 1수 메이트는 체크할 수 있는 수가 4개 이상이면 어려운 편, 2·3수 메이트는 첫 수가 체크가 아닌 조용한 수면 어려운 편으로 나눕니다.

- 힌트를 쓰거나 틀린 수를 두면 그 문제 점수는 절반(내림). 스테일메이트나 기물을 빼앗기면 실패.
- 메이트 퍼즐은 `tools/gen-puzzles.mjs` 로 엔진끼리 둔 대국에서 골라낸 장면이고(`js/games/chess-puzzles.js`), 절반은 색을 바꿔 흑 차례 문제로 나옵니다. 몰아 잡기는 매번 새로 무작위 배치합니다.
