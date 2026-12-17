// 도트 SD 그림 모음 (64px 칸, 8열). 그림 파일 한 장씩만 받아 위치만 바꿔 씀
//  play: 게임 화면에서 쓰는 그림(벌레 조각·컴퓨터 얼굴·결과·동물·탐험지·그림 카드)
//  piece: 판 위의 말 (체스 상아·흑단, 장기 나무 조각, 카드 장기·오니타마, 4색 말)
//  tools: 도구 화면 (도구 아이콘, 동전 앞뒤, 셀레스티아 주사위 면)
//  badge: 업적·체스 퀴즈 단계 배지 (전적 화면에서만 받음)
//  그림 추가·다시 만들기: tools/art/README.md
const SHEETS = {
  play: { src: 'img/art-play.webp?v=1', ids: ['hx-Q', 'hx-B', 'hx-G', 'hx-S', 'hx-A', 'cpu0', 'cpu1', 'cpu2', 'res-win', 'res-lose', 'res-draw',
    'cj-rat', 'cj-horse', 'cj-monkey', 'cj-elephant', 'cj-giraffe', 'j12-K', 'j12-R', 'j12-B', 'j12-P', 'j12-Q', 'ex-0', 'ex-1', 'ex-2', 'ex-3', 'ex-4',
    'pk-J', 'pk-Q', 'pk-K'] },
  piece: { src: 'img/art-piece.webp?v=1', ids: ['ch-wk', 'ch-wq', 'ch-wr', 'ch-wb', 'ch-wn', 'ch-wp', 'ch-bk', 'ch-bq', 'ch-br', 'ch-bb', 'ch-bn', 'ch-bp',
    'pc-k0', 'pc-p0', 'pc-k1', 'pc-p1', 'pw-0', 'pw-1', 'pw-2', 'pw-3', 'jg-cK', 'jg-cA', 'jg-cR', 'jg-cC', 'jg-cH', 'jg-cE', 'jg-cP',
    'jg-hK', 'jg-hA', 'jg-hR', 'jg-hC', 'jg-hH', 'jg-hE', 'jg-hP'] },
  tools: { src: 'img/art-tools.webp?v=1', ids: ['tl-finger', 'tl-roulette', 'tl-sand', 'tl-clock', 'tl-dice', 'tl-coin', 'tl-celestia', 'coin-h', 'coin-t',
    'cel-cloud', 'cel-bolt', 'cel-birds', 'cel-pirate', 'cel-blank'] },
  badge: { src: 'img/art-badge.webp?v=1', ids: ['cq-0', 'cq-1', 'cq-2', 'cq-3', 'cq-4', 'cq-5', 'cq-6', 'cq-7', 'cq-8', 'cq-9',
    'ac-first-win', 'ac-streak3', 'ac-games10', 'ac-games50', 'ac-variety5', 'ac-wins10', 'ac-sk-zero5', 'ac-sk-perfect', 'ac-rk-big', 'ac-yc-yacht',
    'ac-yc-bonus', 'ac-yc-250', 'ac-sp-yakuman', 'ac-ce-big', 'ac-ce-last', 'ac-dv-triple', 'ac-dv-guess', 'ac-ch-cpu', 'ac-ch-win10', 'ac-om-fast',
    'ac-jg-win', 'ac-jg-cpu', 'ac-sd-clean', 'ac-sd-10', 'ac-cp-perfect', 'ac-cp-master', 'ac-yt-clean', 'ac-yt-hunter'] },
};
const COLS = 8;
const where = (id) => { for (const [k, s] of Object.entries(SHEETS)) { const i = s.ids.indexOf(id); if (i >= 0) return { s, i }; } return null; };
export const hasArt = (id) => !!where(id);

// <i class="art"> 한 칸. cls 로 크기 조절 (art-sm 20px · 기본 32px · art-md 44px · art-lg 64px), title 은 접근성용 이름
export function art(id, cls = '', title = '') {
  const w = where(id);
  if (!w) return '';
  const rows = Math.ceil(w.s.ids.length / COLS);
  const x = (w.i % COLS) / (COLS - 1) * 100, y = rows > 1 ? Math.floor(w.i / COLS) / (rows - 1) * 100 : 0;
  return `<i class="art ${cls}" style="background-image:url(${w.s.src});background-size:${COLS * 100}% ${rows * 100}%;background-position:${x.toFixed(3)}% ${y.toFixed(3)}%"${title ? ` role="img" aria-label="${title}"` : ' aria-hidden="true"'}></i>`;
}

// SVG 판 안에 그릴 때: (x, y) 가운데, size 크기의 그림 한 칸
export function artSvg(id, x, y, size) {
  const w = where(id);
  if (!w) return '';
  const rows = Math.ceil(w.s.ids.length / COLS);
  const cx = (w.i % COLS) * 64, cy = Math.floor(w.i / COLS) * 64;
  return `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="${cx} ${cy} 64 64" class="art-svg" aria-hidden="true"><image href="${w.s.src}" width="${COLS * 64}" height="${rows * 64}" style="image-rendering:pixelated"/></svg>`;
}
