// 장기 컴퓨터 상대: 기물 점수 + 약간의 위치 점수로 몇 수 앞을 내다보는 탐색 (알파-베타, 반복 심화)
//  실력 0 쉬움(1수 + 흔들기) / 1 보통(2수) / 2 어려움(3수, 잡는 수 연장) / 3 최강(시간 안에서 최대 6수)
//  각 실력의 기본 수(min)까지는 끝까지 보고, 그보다 깊은 수는 정해진 시간(timeMs) 안에서만 더 봄
//  화면이 멈추지 않도록 janggi-worker.js(웹 워커)에서 돌립니다.
import { pseudoMoves, applyMove, legalMovesFrom, other, VALUE, xy } from './janggi-rules.js?v=202612171639';

const KING = 1000;
function evaluate(b, s) {
  let v = 0;
  for (let i = 0; i < b.length; i++) {
    const p = b[i];
    if (!p) continue;
    let w = p[1] === 'K' ? KING : VALUE[p[1]];
    // 졸·병은 앞으로 갈수록 조금 더, 마·포는 가운데 쪽이 조금 더
    const [x, y] = xy(i);
    if (p[1] === 'P') w += 0.15 * (p[0] === 'c' ? 6 - y : y - 3);
    if (p[1] === 'H' || p[1] === 'C') w += 0.1 * (4 - Math.abs(4 - x));
    v += p[0] === s ? w : -w;
  }
  return v;
}

function movesOf(b, s) {
  const caps = []; const quiet = [];
  for (let i = 0; i < b.length; i++) {
    if (!b[i] || b[i][0] !== s) continue;
    for (const j of pseudoMoves(b, i)) {
      if (b[j]) caps.push([i, j, (b[j][1] === 'K' ? KING : VALUE[b[j][1]]) * 10 - VALUE[b[i][1]]]);
      else quiet.push([i, j, 0]);
    }
  }
  caps.sort((a, c) => c[2] - a[2]);
  return caps.concat(quiet);
}

export const LEVELS = [
  { min: 1, max: 1, ext: 0, noise: 2.5, timeMs: 0 },
  { min: 2, max: 2, ext: 2, noise: 0.4, timeMs: 0 },
  { min: 3, max: 3, ext: 4, noise: 0.05, timeMs: 0 },
  { min: 3, max: 6, ext: 4, noise: 0, timeMs: 2500 },
];

// 시간 제한: 깊은 단계에서 시간이 넘으면 STOP 을 던져 그 단계를 버림
const STOP = Symbol('stop');
let deadline = Infinity, nodes = 0;

function search(b, s, depth, alpha, beta, ext) {
  if ((++nodes & 1023) === 0 && Date.now() > deadline) throw STOP;
  if (depth <= 0 && ext <= 0) return evaluate(b, s);
  const ms = movesOf(b, s);
  if (depth <= 0) {
    // 잡는 수만 조금 더 봄 (주고받기 계산)
    let best = evaluate(b, s);
    if (best >= beta) return best;
    alpha = Math.max(alpha, best);
    for (const [i, j] of ms) {
      if (!b[j]) break;
      if (b[j][1] === 'K') return KING;
      const v = -search(applyMove(b, i, j), other(s), 0, -beta, -alpha, ext - 1);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = -Infinity;
  for (const [i, j] of ms) {
    if (b[j] && b[j][1] === 'K') return KING + depth;
    const v = -search(applyMove(b, i, j), other(s), depth - 1, -beta, -alpha, ext);
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best === -Infinity ? 0 : best;
}

// 루트 한 단계 탐색: 점수를 매긴 [i, j, 점수] 목록 (점수 높은 순)
function rootSearch(b, s, legal, depth, ext, noise) {
  let bestV = -Infinity;
  const out = [];
  for (const [i, j] of legal) {
    // 지금까지 최선보다 (흔들기 몫을 빼고도) 나쁜지만 알면 되므로 창을 좁혀 빨리 끊음
    const floor = bestV === -Infinity ? -Infinity : bestV - noise;
    const v = -search(applyMove(b, i, j), other(s), depth - 1, -Infinity, -floor, ext) + Math.random() * noise;
    out.push([i, j, v]);
    if (v > bestV) bestV = v;
  }
  return out.sort((x, y) => y[2] - x[2]);
}

// 컴퓨터 수 고르기: [from, to] 또는 null
export function pickMove(b, s, level = 1) {
  const legal = [];
  for (let i = 0; i < b.length; i++) if (b[i] && b[i][0] === s) for (const j of legalMovesFrom(b, i)) legal.push([i, j]);
  if (!legal.length) return null;
  const L = LEVELS[level] ?? LEVELS[1];
  // 잡는 수부터 보면 가지치기가 잘 됨
  legal.sort((m1, m2) => (b[m2[1]] ? VALUE[b[m2[1]][1]] : 0) - (b[m1[1]] ? VALUE[b[m1[1]][1]] : 0));
  let order = legal;
  let best = null;
  const start = Date.now();
  nodes = 0;
  for (let depth = 1; depth <= L.max; depth++) {
    deadline = depth <= L.min ? Infinity : start + L.timeMs;
    // 앞 단계(얕은 수)에서 좋았던 수부터 다시 봄
    const ext = depth < L.min ? 0 : L.ext;
    try {
      const scored = rootSearch(b, s, order, depth, ext, L.noise);
      order = scored.map(([i, j]) => [i, j]);
      best = order[0];
      if (scored[0][2] >= KING) break; // 이기는 수를 찾음
    } catch (e) {
      if (e !== STOP) throw e;
      break;
    }
    // 다음 단계가 시간 안에 끝나기 어려우면 미리 멈춤 (한 단계 깊어질 때마다 대략 5~10배)
    if (depth >= L.min && Date.now() - start > L.timeMs / 6) break;
  }
  deadline = Infinity;
  return best;
}
