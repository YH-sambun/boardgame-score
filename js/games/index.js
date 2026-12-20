// 게임 등록부. 새 보드게임을 추가하려면 js/games/<id>.js 를 만들고 아래 GAME_META 에 한 줄 추가하세요.
// 게임 파일은 그 게임을 열 때만 불러옵니다 (첫 화면을 가볍게).
//  - modes: 'record' = 실물로 하고 점수만 기록, 'play' = 화면에서 직접 플레이 (둘 다 가능한 게임도 있음)
//  - icon: 게임 아이콘(이모지·SVG), img: img/games/ 안의 그림 파일 이름(있으면 icon 대신), color·mark: 둘 다 없을 때 쓰는 글자 아이콘
//  - like: 비슷한 방식의 원래 게임 이름(소개에 '○○와 비슷한 방식'으로 표시)
//  - pl: [최소, 최대] 인원 (목록에 표시·인원 필터용, 1이면 혼자 가능), isNew: 새 게임 표시
//  - tieIsNoWin: 모두 같은 점수(무승부)는 1등으로 치지 않음, ranked:false 면 순위·전적 집계에서 뺌
// 각 게임 모듈은 { id, name, minPlayers, maxPlayers, settingsFields,
//   initData(players, settings), computeTotals(session), renderPlay(root, session, ctx) } 를 제공합니다.
// 루미큐브: 직접 그린 타일 그림, 윷놀이: 윷가락 네 개
const RK_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="5.5" y="2.5" width="21" height="27" rx="3.5" fill="#f8f2e2" stroke="#b9ad92"/>'
  + '<rect x="5.5" y="25" width="21" height="4.5" rx="2" fill="#e6dcc4"/>'
  + '<circle cx="16" cy="13.5" r="7" fill="#e8463a"/>'
  + '<circle cx="13.4" cy="11.8" r="1.2" fill="#fff"/><circle cx="18.6" cy="11.8" r="1.2" fill="#fff"/>'
  + '<path d="M12.3 15.2q3.7 4 7.4 0" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>'
  + '</svg>';
const YUT_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + [5, 11, 17, 23].map((x, i) => `<rect x="${x}" y="4" width="5" height="24" rx="2.5" fill="${i % 2 ? '#f3e3c1' : '#a0743c'}" stroke="#6b4a1c"/>`).join('')
  + '</svg>';

// 장기: 초 궁 기물, 스도쿠: 3×3 칸, 러시아 워: 빨간 차
const JG_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<polygon points="10,3 22,3 29,10 29,22 22,29 10,29 3,22 3,10" fill="#fbf3df" stroke="#1f5fa8" stroke-width="2"/>'
  + '<text x="16" y="21.5" text-anchor="middle" font-size="15" font-weight="800" fill="#1f5fa8" font-family="serif">楚</text>'
  + '</svg>';
const SD_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="3" y="3" width="26" height="26" rx="3" fill="#fff" stroke="#1d2a3a" stroke-width="2"/>'
  + '<path d="M11.7 3v26M20.3 3v26M3 11.7h26M3 20.3h26" stroke="#1d2a3a" stroke-width="1.2"/>'
  + '<text x="7.4" y="10.3" text-anchor="middle" font-size="7" font-weight="800" fill="#1d2a3a" font-family="sans-serif">5</text>'
  + '<text x="16" y="18.9" text-anchor="middle" font-size="7" font-weight="800" fill="#b8452f" font-family="sans-serif">3</text>'
  + '<text x="24.6" y="27.5" text-anchor="middle" font-size="7" font-weight="800" fill="#1d2a3a" font-family="sans-serif">9</text>'
  + '</svg>';
const CP_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="2" y="2" width="28" height="28" rx="4" fill="#8c949e"/>'
  + '<rect x="4" y="12" width="17" height="8" rx="3" fill="#c62f28" stroke="#fff" stroke-width="1"/>'
  + '<rect x="23" y="4" width="5" height="12" rx="2" fill="#e0a43a"/>'
  + '<rect x="23" y="18" width="5" height="10" rx="2" fill="#5b8db8"/>'
  + '<path d="M30 12v8" stroke="#f2c230" stroke-width="3"/>'
  + '</svg>';

// 섯다: 화투 두 장(3광·8광)
const ST_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="3" y="6" width="14" height="21" rx="2.5" fill="#b8322a" stroke="#f4efe2" stroke-width="1.5" transform="rotate(-10 10 16)"/>'
  + '<rect x="14" y="4" width="14" height="21" rx="2.5" fill="#b8322a" stroke="#f4efe2" stroke-width="1.5" transform="rotate(8 21 14)"/>'
  + '<text x="9.5" y="21" text-anchor="middle" font-size="9" font-weight="800" fill="#fff" font-family="sans-serif" transform="rotate(-10 10 16)">3</text>'
  + '<text x="21" y="18.5" text-anchor="middle" font-size="9" font-weight="800" fill="#f6d04d" font-family="sans-serif" transform="rotate(8 21 14)">8</text>'
  + '</svg>';


// 울타리 치기: 점 사이 고리, 벽 땅따먹기: 벽으로 나뉜 판
const FC_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="2" y="2" width="28" height="28" rx="4" fill="#f4f1e6"/>'
  + '<path d="M8 8h16v8h-8v8H8z" fill="none" stroke="#3d7a4a" stroke-width="2.6" stroke-linejoin="round"/>'
  + [8, 16, 24].flatMap((x) => [8, 16, 24].map((y) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#1d2a3a"/>`)).join('')
  + '</svg>';
const WG_ICON = '<svg class="gicon" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="2" y="2" width="28" height="28" rx="4" fill="#efe3c8" stroke="#6b4f2a"/>'
  + '<path d="M16 2v14M2 20h14" stroke="#6b4f2a" stroke-width="3"/>'
  + '<rect x="6" y="7" width="6" height="6" rx="1" fill="#d8342c"/><circle cx="23" cy="24" r="3.4" fill="#2453b8"/>'
  + '</svg>';

export const GAME_META = [
  { id: 'skullking', name: '스컬킹', pl: [2, 8], icon: '🏴‍☠️', modes: ['record'], color: '#3b3f4a', load: () => import('./skullking.js?v=202612202327') },
  { id: 'rummikub', name: '루미큐브', pl: [2, 6], icon: RK_ICON, modes: ['record'], color: '#b8452f', load: () => import('./rummikub.js?v=202612202327') },
  { id: 'yacht', name: '요트다이스', pl: [1, 8], icon: '🎲', modes: ['record', 'play'], color: '#2f6f9f', load: () => import('./yacht.js?v=202612202327') },
  { id: 'sparrow', name: '참새작', pl: [2, 6], icon: '🐦', modes: ['record'], color: '#3d7a4a', load: () => import('./sparrow.js?v=202612202327') },
  { id: 'celestia', name: '셀레스티아', pl: [2, 6], icon: '🎈', modes: ['record'], color: '#4a78b5', load: () => import('./celestia.js?v=202612202327') },
  { id: 'davinci', name: '다빈치 코드', pl: [2, 4], icon: '🔢', modes: ['record'], color: '#2b2b2b', load: () => import('./davinci.js?v=202612202327') },
  { id: 'clue', name: '클루', pl: [2, 6], icon: '🔍', modes: ['record'], color: '#7a4b8c', load: () => import('./clue.js?v=202612202327') },
  { id: 'chess', name: '체스', pl: [1, 2], icon: '♟️', modes: ['play', 'record'], color: '#6b4f2a', tieIsNoWin: true, load: () => import('./chess.js?v=202612202327') },
  { id: 'chessquiz', name: '체스 퀴즈', pl: [1, 4], icon: '🧩', mark: '퀴', modes: ['play'], color: '#8a6d3b', load: () => import('./chessquiz.js?v=202612202327') },
  { id: 'omok', name: '오목', pl: [1, 2], icon: '⚫', modes: ['play'], color: '#a0743c', tieIsNoWin: true, load: () => import('./omok.js?v=202612202327') },
  { id: 'yut', name: '윷놀이', pl: [1, 4], icon: YUT_ICON, modes: ['play'], color: '#9c3d2b', load: () => import('./yut.js?v=202612202327') },
  { id: 'janggi', name: '장기', pl: [1, 2], icon: JG_ICON, modes: ['play'], color: '#1f5fa8', tieIsNoWin: true, load: () => import('./janggi.js?v=202612202327') },
  { id: 'sudoku', name: '스도쿠', pl: [1, 1], icon: SD_ICON, modes: ['play'], color: '#1d2a3a', load: () => import('./sudoku.js?v=202612202327') },
  { id: 'carpark', name: '러시아 워', pl: [1, 1], icon: CP_ICON, modes: ['play'], color: '#c62f28', load: () => import('./carpark.js?v=202612202327') },
  { id: 'seotda', name: '섯다', pl: [1, 6], icon: ST_ICON, modes: ['play'], color: '#b8322a', load: () => import('./seotda.js?v=202612202327') },
  { id: 'matgo', name: '맞고', pl: [1, 2], isNew: true, icon: '<img src="img/games/matgo.webp" alt="" style="image-rendering:pixelated">', modes: ['play'], color: '#9c2a22', load: () => import('./matgo.js?v=202612202327') },
  { id: 'gostop', name: '고스톱', pl: [1, 5], isNew: true, icon: '<img src="img/games/gostop.webp" alt="" style="image-rendering:pixelated">', modes: ['play'], color: '#9c2a22', load: () => import('./gostop.js?v=202612202327') },
  { id: 'indianpoker', name: '인디언 포커', pl: [1, 6], icon: '🪶', modes: ['play'], color: '#8a5a2b', load: () => import('./indianpoker.js?v=202612202327') },
  { id: 'sevenpoker', name: '세븐 포커', pl: [1, 7], icon: '🃏', modes: ['play'], color: '#2f6b4f', load: () => import('./sevenpoker.js?v=202612202327') },
  { id: 'holdem', name: '텍사스 홀덤', pl: [1, 8], icon: '♠️', mark: '홀', modes: ['play'], color: '#1f4a37', load: () => import('./holdem.js?v=202612202327') },
  { id: 'hapgyeol', name: '결! 합!', pl: [1, 6], icon: '🔺', modes: ['play'], color: '#2453b8', load: () => import('./hapgyeol.js?v=202612202327') },
  { id: 'blackwhite', name: '흑과 백', pl: [1, 2], icon: '🌓', modes: ['play'], color: '#222831', tieIsNoWin: true, load: () => import('./blackwhite.js?v=202612202327') },
  { id: 'ninedragon', name: '구룡투', pl: [1, 2], isNew: true, mark: '龍', modes: ['play'], color: '#2f5fa8', tieIsNoWin: true, load: () => import('./ninedragon.js?v=202612202327') },
  { id: 'samok4', name: '4인 삼목', pl: [2, 4], mark: '삼', modes: ['play'], color: '#2f8a4c', tieIsNoWin: true, load: () => import('./samok4.js?v=202612202327') },
  { id: 'morris', name: '나인 멘스 모리스', pl: [2, 2], mark: '모', modes: ['play'], color: '#6b4f2a', tieIsNoWin: true, load: () => import('./morris.js?v=202612202327') },
  { id: 'janggi12', name: '십이장기', pl: [2, 2], mark: '십', modes: ['play'], color: '#2f6b4f', tieIsNoWin: true, load: () => import('./janggi12.js?v=202612202327') },
  { id: 'montage', name: '몽타주', pl: [1, 6], icon: '🖼️', modes: ['play'], color: '#b8452f', load: () => import('./montage.js?v=202612202327') },
  { id: 'scale', name: '저울 추리', pl: [1, 1], icon: '⚖️', modes: ['play'], color: '#8a6d3b', load: () => import('./scale.js?v=202612202327') },
  { id: 'magic', name: '마방진', pl: [1, 1], mark: '마', modes: ['play'], color: '#7a4b8c', load: () => import('./magic.js?v=202612202327') },
  { id: 'equation', name: '수식 100', pl: [1, 6], icon: '➗', modes: ['play'], color: '#1f5fa8', load: () => import('./equation.js?v=202612202327') },
  // 두뇌 서바이벌 예능 팬메이드 게임을 참고해 규칙만 가져와 직접 만든 게임들
  { id: 'betomok', name: '포인트 오목', pl: [1, 2], isNew: true, mark: '베', modes: ['play'], color: '#a0743c', tieIsNoWin: true, load: () => import('./betomok.js?v=202612202327') },
  { id: 'eqguess', name: '수식 신호등', pl: [1, 2], isNew: true, icon: '🚦', modes: ['play'], color: '#2f8a4c', load: () => import('./eqguess.js?v=202612202327') },
  { id: 'over13', name: '무거운 13', pl: [1, 8], isNew: true, mark: '13', modes: ['play'], color: '#b8452f', load: () => import('./over13.js?v=202612202327') },
  { id: 'rectsum', name: '네모세기', pl: [1, 6], isNew: true, icon: '🔲', modes: ['play'], color: '#2453b8', load: () => import('./rectsum.js?v=202612202327') },
  { id: 'seccode', name: '비밀코드', pl: [1, 6], isNew: true, icon: '🔐', modes: ['play'], color: '#7a4b8c', load: () => import('./seccode.js?v=202612202327') },
  { id: 'hitstay', name: 'HIT, STAY', pl: [1, 6], isNew: true, mark: 'H', modes: ['play'], color: '#1f4a37', load: () => import('./hitstay.js?v=202612202327') },
  { id: 'baghchal', name: '호랑이와 염소', like: '바그찰', pl: [1, 2], isNew: true, mark: '虎', modes: ['play'], color: '#b9772a', tieIsNoWin: true, load: () => import('./baghchal.js?v=202612202327') },
  { id: 'knightour', name: '기사의 여행', pl: [1, 1], isNew: true, mark: '♞', modes: ['play'], color: '#4a5a7a', load: () => import('./knightour.js?v=202612202327') },
  { id: 'hexagon', name: '헥사곤', pl: [1, 4], isNew: true, mark: '⬢', modes: ['play'], color: '#2f6f8f', load: () => import('./hexagon.js?v=202612202327') },
  { id: 'eqtower', name: '수식의 탑', pl: [1, 1], isNew: true, mark: '탑', modes: ['play'], color: '#3d5aa8', load: () => import('./eqtower.js?v=202612202327') },
  { id: 'timeauction', name: '시간 경매', pl: [1, 6], isNew: true, mark: '⏱', modes: ['play'], color: '#7a3b5a', load: () => import('./timeauction.js?v=202612202327') },
  { id: 'piggybank', name: '돼지 저금통', pl: [1, 4], isNew: true, mark: '돼', modes: ['play'], color: '#d65a7c', load: () => import('./piggybank.js?v=202612202327') },
  { id: 'symmetry', name: '대칭 퍼즐', pl: [1, 1], isNew: true, mark: '◩', modes: ['play'], color: '#2a8a7a', load: () => import('./symmetry.js?v=202612202327') },
  { id: 'colorlink', name: '컬러 링크', pl: [2, 2], isNew: true, mark: '링', modes: ['play'], color: '#8e24aa', load: () => import('./colorlink.js?v=202612202327') },
  { id: 'flags', name: '만국기', pl: [1, 6], isNew: true, mark: '旗', modes: ['play'], color: '#1e6fb8', load: () => import('./flags.js?v=202612202327') },
  { id: 'cubes', name: '큐브 세기', pl: [1, 6], isNew: true, mark: '▣', modes: ['play'], color: '#9a4a2a', load: () => import('./cubes.js?v=202612202327') },
  { id: 'fence', name: '슬리더링크', pl: [1, 1], isNew: true, gesture: '선을 길게 누르거나 오른쪽 클릭하면 × 표시를 할 수 있어요.', icon: FC_ICON, modes: ['play'], color: '#3d7a4a', load: () => import('./fence.js?v=202612202327') },
  { id: 'wallgo', name: '벽바둑 2', pl: [1, 3], isNew: true, icon: WG_ICON, modes: ['play'], color: '#6b4f2a', load: () => import('./wallgo.js?v=202612202327') },
  { id: 'cardjanggi', name: '카드 장기', pl: [1, 2], isNew: true, icon: '🐘', modes: ['play'], color: '#8a5a2b', tieIsNoWin: true, load: () => import('./cardjanggi.js?v=202612202327') },
  { id: 'mempoker', name: '기억 포커', pl: [1, 2], isNew: true, icon: '🧠', modes: ['play'], color: '#2f6b4f', tieIsNoWin: true, load: () => import('./mempoker.js?v=202612202327') },
  { id: 'blockwall', name: '쿼리도', pl: [1, 4], isNew: true, icon: '🧱', modes: ['play'], color: '#7a4b2a', load: () => import('./blockwall.js?v=202612202327') },
  { id: 'cardpass',name: '오니타마', pl: [1, 2], isNew: true, icon: '🃏', modes: ['play'], color: '#5b3a7a', tieIsNoWin: true, load: () => import('./cardpass.js?v=202612202327') },
  { id: 'numtile', name: '다빈치 코드', pl: [1, 4], isNew: true, icon: '🔢', modes: ['play'], color: '#2b3a4a', load: () => import('./numtile.js?v=202612202327') },
  { id: 'cornerblock', name: '블로커스', pl: [1, 4], isNew: true, icon: '🟦', modes: ['play'], color: '#2f6fd6', load: () => import('./cornerblock.js?v=202612202327') },
  { id: 'bridges', name: '다리 잇기', pl: [1, 1], isNew: true, icon: '🌉', modes: ['play'], color: '#2a6f8a', load: () => import('./bridges.js?v=202612202327') },
  { id: 'nurikabe', name: '누리카베', pl: [1, 1], isNew: true, gesture: '칸을 길게 누르거나 오른쪽 클릭하면 섬 점(•)을 찍을 수 있어요.', icon: '🏝️', modes: ['play'], color: '#24384f', load: () => import('./nurikabe.js?v=202612202327') },
  { id: 'wordtemp', name: '단어 온도', like: '꼬맨틀', pl: [1, 1], isNew: true, icon: '🌡️', modes: ['play'], color: '#c2452d', load: () => import('./wordtemp.js?v=202612202327') },
  { id: 'towerup', name: '산토리니', pl: [1, 2], isNew: true, icon: '🏛️', modes: ['play'], color: '#5c8a4a', load: () => import('./towerup.js?v=202612202327') },
  { id: 'expedition', name: '로스트 시티', pl: [1, 2], isNew: true, icon: '🧭', modes: ['play'], color: '#b07a2a', load: () => import('./expedition.js?v=202612202327') },
  { id: 'secretletter', name: '러브 레터', pl: [1, 4], isNew: true, icon: '💌', modes: ['play'], color: '#c2417a', load: () => import('./secretletter.js?v=202612202327') },
  { id: 'tileshop', name: '아줄', pl: [1, 4], isNew: true, icon: '🧩', modes: ['play'], color: '#2f6fd6', load: () => import('./tileshop.js?v=202612202327') },
  { id: 'hexbugs', name: '하이브', pl: [1, 2], isNew: true, icon: '🐝', modes: ['play'], color: '#8a6a2b', tieIsNoWin: true, load: () => import('./hexbugs.js?v=202612202327') },
];

const loaded = new Map();

// 불러온 게임은 모듈 + 등록 정보, 아직이면 등록 정보만 (이름·색 등은 바로 쓸 수 있음)
// 게임이 나온 두뇌 서바이벌 예능 (소개에 표시, 목록에서 프로그램별 필터)
//  출처: 위키백과 각 시즌 문서(더 지니어스), 데블스 플랜 시즌 1~3 게임 목록 정리(나무위키 교차 확인본)
export const SHOWS = {
  genius: { name: '더 지니어스', seasons: { 1: '룰 오브 더 게임 (2013)', 2: '룰 브레이커 (2014)', 3: '블랙 가넷 (2014)', 4: '그랜드 파이널 (2015)' } },
  devil: { name: '데블스 플랜', seasons: { 1: '시즌 1 (2023)', 2: '데스룸 (2025)', 3: '데드 어게인 (2026)' } },
};
// 게임 id → [[프로그램, 시즌, 무대]]
export const SHOW_OF = {
  hapgyeol: [['genius', 1, '결승'], ['genius', 2, '데스매치'], ['genius', 4, '데스매치']],
  blackwhite: [['genius', 2, '데스매치'], ['genius', 3, '데스매치(흑과 백 Ⅱ)'], ['genius', 4, '데스매치']],
  indianpoker: [['genius', 1, '데스매치'], ['genius', 4, '데스매치']],
  janggi12: [['genius', 3, '데스매치·결승'], ['genius', 4, '데스매치']],
  scale: [['devil', 1, '상금 매치(양팔 저울)']],
  montage: [['devil', 1, '상금 매치']],
  omok: [['devil', 1, '히든 스테이지(블라인드 오목)']],
  samok4: [['devil', 1, '상금 매치(4인 3목)']],
  morris: [['devil', 1, '결승']],
  hexagon: [['devil', 1, '결승']],
  knightour: [['devil', 2, '히든 스테이지']],
  timeauction: [['devil', 2, '감옥 매치']],
  baghchal: [['devil', 2, '결승']],
  wallgo: [['devil', 2, '감옥 매치(벽바둑)'], ['devil', 3, '감옥 매치(벽바둑 2)']],
  cubes: [['devil', 3, '메인 매치 미니게임']],
  rectsum: [['devil', 3, '메인 매치 미니게임']],
  mempoker: [['devil', 3, '메인 매치 미니게임']],
  over13: [['devil', 3, '감옥 매치']],
  piggybank: [['devil', 3, '감옥 매치']],
  eqtower: [['devil', 3, '감옥 매치']],
  hitstay: [['devil', 3, '메인 매치']],
  seccode: [['devil', 3, '유배지 매치']],
  fence: [['devil', 3, '유배지 매치(울타리 치기)']],
  symmetry: [['devil', 3, '유배지 매치']],
  flags: [['devil', 3, '유배지 매치']],
  betomok: [['devil', 3, '유배지 최종전']],
  magic: [['devil', 3, '유배지 히든(신의 시험, 7×7)']],
  cardjanggi: [['devil', 3, '결승']],
  colorlink: [['devil', 3, '결승']],
  eqguess: [['devil', 3, '결승']],
};
export const showsOf = (id) => [...new Set((SHOW_OF[id] || []).map((x) => x[0]))];
// '데블스 플랜 데드 어게인 (2026) · 결승' 같은 줄들
export const showLines = (id) => (SHOW_OF[id] || []).map(([k, n, where]) => `${SHOWS[k].name} ${SHOWS[k].seasons[n]} · ${where}`);

export const getGame = (id) => loaded.get(id) || GAME_META.find((g) => g.id === id);
export const GAMES = GAME_META; // 목록·칩 표시용

export async function loadGame(id) {
  if (loaded.has(id)) return loaded.get(id);
  const meta = GAME_META.find((g) => g.id === id);
  if (!meta) return null;
  const mod = (await meta.load()).default;
  const g = { ...mod, ...meta, guide: mod.guide, minPlayers: mod.minPlayers, maxPlayers: mod.maxPlayers };
  loaded.set(id, g);
  return g;
}
export const loadGames = (ids) => Promise.all([...new Set(ids)].map(loadGame));

// 도트 SD 아이콘: img/games/icons.webp 한 장에 64px 칸으로 8개씩 줄지어 있음 (한 번만 받아서 모든 아이콘에 씀)
//  새 게임 아이콘을 넣으려면 그림을 이 순서 끝에 덧붙이고 아래 목록에도 id 를 추가 (tools/art/README.md 참고)
export const SPRITE = ['skullking', 'rummikub', 'yacht', 'sparrow', 'celestia', 'davinci', 'clue', 'chess', 'chessquiz', 'omok', 'yut', 'janggi',
  'sudoku', 'carpark', 'seotda', 'indianpoker', 'sevenpoker', 'holdem', 'hapgyeol', 'blackwhite', 'samok4', 'morris', 'janggi12', 'montage',
  'scale', 'magic', 'equation', 'betomok', 'eqguess', 'over13', 'rectsum', 'seccode', 'hitstay', 'fence', 'wallgo', 'cardjanggi', 'mempoker',
  'blockwall', 'cardpass', 'numtile', 'cornerblock', 'bridges', 'nurikabe', 'towerup', 'expedition', 'secretletter', 'tileshop', 'hexbugs', 'app',
  'baghchal', 'knightour', 'hexagon', 'eqtower', 'timeauction', 'piggybank', 'symmetry', 'colorlink', 'flags', 'cubes', 'ninedragon', 'wordtemp'];
const SPRITE_COLS = 8, SPRITE_ROWS = Math.ceil(SPRITE.length / SPRITE_COLS);
export const spriteIcon = (id, cls = '') => {
  const i = SPRITE.indexOf(id);
  if (i < 0) return '';
  const x = (i % SPRITE_COLS) / (SPRITE_COLS - 1) * 100, y = Math.floor(i / SPRITE_COLS) / (SPRITE_ROWS - 1) * 100;
  return `<span class="gmark px ${cls}" style="--px:${x.toFixed(3)}%;--py:${y.toFixed(3)}%;--pr:${SPRITE_ROWS}" aria-hidden="true"></span>`;
};

// 아이콘: 도트 아이콘(SPRITE) > 그림 파일(img) > 게임 아이콘(icon) > 게임 색 바탕에 이름 첫 글자
export function gameIcon(g, cls = '') {
  if (!g) return '';
  if (SPRITE.includes(g.id)) return spriteIcon(g.id, cls);
  if (g.img) return `<span class="gmark ${cls}" aria-hidden="true"><img src="img/games/${g.img}" alt=""></span>`;
  if (g.icon) return `<span class="gmark ico ${cls}" aria-hidden="true">${g.icon}</span>`;
  return `<span class="gmark ${cls}" style="--gc:${g.color || '#555'}" aria-hidden="true"><b>${g.mark || g.name[0]}</b></span>`;
}

// 최근에 연 게임 기억 (가장 최근이 앞, 최대 RECENT_MAX개) — 미리 받기에 씀
const RECENT_KEY = 'bgscore:recentGames';
const RECENT_MAX = 6;
const recentGames = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter((id) => GAME_META.some((g) => g.id === id)); } catch { return []; } };
export function rememberGame(id) {
  if (!GAME_META.some((g) => g.id === id)) return;
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...recentGames().filter((x) => x !== id)].slice(0, RECENT_MAX))); } catch { /* 저장 안 돼도 괜찮음 */ }
}

// 첫 화면이 뜬 뒤 한가할 때 최근에 연 게임 파일만 미리 받아 둠 (나중에 열 때 바로 뜨게).
//  전부 받으면 모바일 데이터를 많이 쓰므로, 나머지 게임은 열 때 받습니다.
export function prefetchGames() {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 1500));
  idle(() => { recentGames().reduce((p, id) => p.then(() => loadGame(id)).catch(() => {}), Promise.resolve()); });
}
