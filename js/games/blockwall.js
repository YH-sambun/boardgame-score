// 길막기 벽: 9×9 판에서 내 말을 반대편 끝줄에 먼저 보내는 게임. 차례마다 말 1칸 이동 또는 길이 2짜리 벽 1개 설치 (쿼리도와 비슷한 방식)
//  벽은 칸 사이 교차점을 기준으로 2칸을 막음. 겹치거나 +자로 교차할 수 없고, 누구든 목표 줄로 가는 길이 하나도 없게 만들 수 없음
//  앞에 상대 말이 있으면 뛰어넘고, 그 뒤가 벽·판 끝이면 상대 말의 양옆 대각선으로 갈 수 있음
//  2명: 벽 10개씩, 4명: 5개씩. 1명이면 컴퓨터와
// session.data = { n, pos:[칸], goal:['N'|'S'|'E'|'W'], walls:{ h:[ 'r,c' ], v:[ 'r,c' ] }, left:[남은 벽], turn, winner, moves, last }
import { art } from '../art.js?v=202612210001';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612210001';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const N = 9;
export const PCOL = ['#d8342c', '#2453b8', '#2f8a4c', '#e0a91a'];
const xy = (i) => [i % N, Math.floor(i / N)];
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// (x,y) 에서 방향 k 로 한 칸 가는 길이 벽·판 끝으로 막혔는지
export function blocked(W, x, y, k) {
  const has = (set, r, c) => set.has(`${r},${c}`);
  if (k === 0) { if (y === 0) return true; return has(W.h, y - 1, x) || has(W.h, y - 1, x - 1); }
  if (k === 2) { if (y === N - 1) return true; return has(W.h, y, x) || has(W.h, y, x - 1); }
  if (k === 3) { if (x === 0) return true; return has(W.v, y, x - 1) || has(W.v, y - 1, x - 1); }
  if (x === N - 1) return true; return has(W.v, y, x) || has(W.v, y - 1, x);
}
const wallSets = (d) => ({ h: new Set(d.walls.h), v: new Set(d.walls.v) });
const atGoal = (g, i) => { const [x, y] = xy(i); return g === 'N' ? y === 0 : g === 'S' ? y === N - 1 : g === 'W' ? x === 0 : x === N - 1; };
// 목표 줄까지 가장 짧은 거리 (말은 무시, 벽만), 못 가면 99
export function distToGoal(W, from, g) {
  const ds = new Int16Array(N * N).fill(99); ds[from] = 0; const q = [from];
  for (let h = 0; h < q.length; h++) {
    const i = q[h]; if (atGoal(g, i)) return ds[i];
    const [x, y] = xy(i);
    for (let k = 0; k < 4; k++) { if (blocked(W, x, y, k)) continue; const j = (y + DIRS[k][1]) * N + x + DIRS[k][0]; if (ds[j] === 99) { ds[j] = ds[i] + 1; q.push(j); } }
  }
  return 99;
}
// 벽을 놓을 수 있는지: 판 안, 겹침·교차 없음, 모두 길이 남음
export function canWall(d, W, kind, r, c) {
  if (r < 0 || c < 0 || r > N - 2 || c > N - 2) return false;
  const k = `${r},${c}`;
  if (W.h.has(k) || W.v.has(k)) return false;
  if (kind === 'h' && (W.h.has(`${r},${c - 1}`) || W.h.has(`${r},${c + 1}`))) return false;
  if (kind === 'v' && (W.v.has(`${r - 1},${c}`) || W.v.has(`${r + 1},${c}`))) return false;
  W[kind].add(k);
  const ok = d.pos.every((p, s) => distToGoal(W, p, d.goal[s]) < 99);
  W[kind].delete(k);
  return ok;
}
// 말이 갈 수 있는 칸 (뛰어넘기·대각선 포함)
export function pawnMoves(d, W, s) {
  const [x, y] = xy(d.pos[s]);
  const occ = (i) => d.pos.some((p, t) => t !== s && p === i);
  const out = [];
  for (let k = 0; k < 4; k++) {
    if (blocked(W, x, y, k)) continue;
    const nx = x + DIRS[k][0]; const ny = y + DIRS[k][1]; const ni = ny * N + nx;
    if (!occ(ni)) { out.push(ni); continue; }
    if (!blocked(W, nx, ny, k)) { const jx = nx + DIRS[k][0]; const jy = ny + DIRS[k][1]; const ji = jy * N + jx; if (!occ(ji)) out.push(ji); continue; }
    for (const k2 of [(k + 1) % 4, (k + 3) % 4]) {
      if (blocked(W, nx, ny, k2)) continue;
      const di = (ny + DIRS[k2][1]) * N + nx + DIRS[k2][0];
      if (!occ(di)) out.push(di);
    }
  }
  return [...new Set(out)];
}

function cpuTurn(d, s, level) {
  const W = wallSets(d);
  const others = d.pos.map((_, t) => t).filter((t) => t !== s);
  const myD = (WW, pos = d.pos[s]) => distToGoal(WW, pos, d.goal[s]);
  const oppD = (WW) => Math.min(...others.map((t) => distToGoal(WW, d.pos[t], d.goal[t])));
  // 이동 후보: 내 거리를 가장 줄이는 칸
  const moves = pawnMoves(d, W, s).map((to) => ({ type: 'move', to, v: -myD(W, to) }));
  const bestMove = moves.sort((a, b) => b.v - a.v)[0];
  if (level === 0) {
    if (d.left[s] && Math.random() < 0.3) {
      for (let t = 0; t < 30; t++) { const kind = Math.random() < 0.5 ? 'h' : 'v'; const r = Math.floor(Math.random() * 8); const c = Math.floor(Math.random() * 8); if (canWall(d, W, kind, r, c)) return { type: 'wall', kind, r, c }; }
    }
    return Math.random() < 0.7 ? bestMove : moves[Math.floor(Math.random() * moves.length)];
  }
  const me = myD(W); const op = oppD(W);
  // 상대가 나보다 가깝거나 비슷하면 벽으로 막기
  if (d.left[s] && (op <= me || (level === 2 && op <= me + 1))) {
    let best = null;
    for (const kind of ['h', 'v']) for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      if (!canWall(d, W, kind, r, c)) continue;
      W[kind].add(`${r},${c}`);
      const gain = (oppD(W) - op) - (myD(W) - me) * 1.2;
      W[kind].delete(`${r},${c}`);
      if (!best || gain > best.gain) best = { type: 'wall', kind, r, c, gain };
    }
    if (best && best.gain >= (level === 2 ? 1 : 2)) return best;
  }
  return bestMove;
}

const START = { 2: [[4 + 8 * N, 'N'], [4, 'S']], 4: [[4 + 8 * N, 'N'], [8 + 4 * N, 'W'], [4, 'S'], [4 * N, 'E']] };

export default {
  id: 'blockwall',
  name: '길막기 벽',
  guide: {
    players: '2명 또는 4명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '내 말을 반대편 끝줄에 먼저 보내는 길찾기 게임이에요. 차례마다 말을 한 칸 움직이거나, 벽을 세워 상대의 길을 돌아가게 만들어요.',
    rules: [
      '판은 9×9예요. 각자 자기 쪽 가운데에서 출발해, 반대편 끝줄 아무 칸에 먼저 닿으면 이겨요.',
      '차례마다 말을 상하좌우로 1칸 움직이거나, 벽 1개를 세워요. 2명이면 벽 10개씩, 4명이면 5개씩이에요.',
      '벽은 칸 2개 길이로, 칸과 칸 사이를 막아요. 이미 있는 벽과 겹치거나 +자로 교차할 수 없어요.',
      '어느 누구라도 목표 줄로 가는 길이 하나도 없어지게 벽을 세울 수는 없어요(앱이 막아 줘요).',
      '가려는 칸에 다른 말이 있으면 그 말을 뛰어넘어요. 그 뒤가 벽이나 판 끝이면, 그 말의 왼쪽·오른쪽 대각선 칸으로 갈 수 있어요.',
      '벽을 세울 때는 "가로 벽"이나 "세로 벽"을 고르고 칸을 누르면, 그 칸의 오른쪽 아래 모서리를 기준으로 벽이 미리 보여요. 한 번 더 누르면 세워져요.',
    ],
    scoring: ['먼저 도착한 사람이 이겨요. 승·패로 전적에 남아요.'],
    tips: [
      '벽은 상대가 목표에 가까워졌을 때 써야 효과가 커요. 너무 일찍 다 쓰면 나중에 막을 수 없어요.',
      '상대 길을 막는 벽이 내 길도 막지 않는지 꼭 확인하세요. 화면에 각자 남은 거리가 나와요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  minPlayersFor: () => 1,
  pickHint: '2명 또는 4명을 고르세요(3명이면 컴퓨터 1명이 더 들어가요). 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1 || count === 3, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps.length === 3 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대국',

  initData(players) {
    const n = players.length === 4 ? 4 : 2;
    const st = START[n];
    return { n, pos: st.map((x) => x[0]), goal: st.map((x) => x[1]), walls: { h: [], v: [] }, left: Array(n).fill(n === 4 ? 5 : 10), turn: 0, winner: null, moves: 0, last: null };
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, i) => (d.winner == null ? 0 : d.winner === i ? 1 : -1)); },
  totalLabel(t) { return t === 1 ? '승' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    let mode = 'move'; // move | h | v
    let preview = null; // { kind, r, c }
    let busy = false;
    let msg = '';
    const over = () => d.winner != null || session.status === 'finished';

    const doMove = (s, to) => {
      d.pos[s] = to; d.moves++; d.last = { type: 'move', s, to };
      if (atGoal(d.goal[s], to)) d.winner = s;
      else d.turn = (s + 1) % d.n;
      msg = '';
    };
    const doWall = (s, kind, r, c) => {
      d.walls[kind].push(`${r},${c}`); d.left[s]--; d.moves++; d.last = { type: 'wall', s };
      d.turn = (s + 1) % d.n;
      msg = `${players[s].name}: ${kind === 'h' ? '가로' : '세로'} 벽 (남은 벽 ${d.left[s]})`;
    };
    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1300); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        const m = cpuTurn(d, s, level);
        if (m.type === 'wall') doWall(s, m.kind, m.r, m.c); else doMove(s, m.to);
        commit();
      }, 500 + Math.random() * 400);
    };

    const boardHtml = () => {
      const W = wallSets(d);
      const s = d.turn;
      const human = !over() && !busy && !isCpu(players[s]);
      const tg = human && mode === 'move' ? pawnMoves(d, W, s) : [];
      const pv = preview ? { h: new Set(preview.kind === 'h' ? [`${preview.r},${preview.c}`] : []), v: new Set(preview.kind === 'v' ? [`${preview.r},${preview.c}`] : []) } : null;
      const edgeCls = (x, y) => {
        let c = '';
        if (y < N - 1 && (W.h.has(`${y},${x}`) || W.h.has(`${y},${x - 1}`))) c += ' wb';
        if (x < N - 1 && (W.v.has(`${y},${x}`) || W.v.has(`${y - 1},${x}`))) c += ' wr';
        if (pv && y < N - 1 && (pv.h.has(`${y},${x}`) || pv.h.has(`${y},${x - 1}`))) c += ' pb';
        if (pv && x < N - 1 && (pv.v.has(`${y},${x}`) || pv.v.has(`${y - 1},${x}`))) c += ' pr';
        return c;
      };
      const goalCls = (i) => d.goal.map((g, t) => (atGoal(g, i) ? ` g${t}` : '')).join('');
      return `<div class="bw2-board">${[...Array(N * N).keys()].map((i) => {
        const [x, y] = xy(i);
        const who = d.pos.indexOf(i);
        const clickable = human && (mode === 'move' ? tg.includes(i) : x < N - 1 && y < N - 1 && d.left[s] > 0);
        return `<button class="bw2-cell${edgeCls(x, y)}${goalCls(i)} ${tg.includes(i) ? 'tgt' : ''}" data-i="${i}" ${clickable ? '' : 'disabled'}>${tg.includes(i) ? '<i class="bw2-dot"></i>' : ''}${who >= 0 ? `<span class="bw2-pawn has-art" style="--pc:${PCOL[who]}">${art(`pw-${who}`)}</span>` : ''}</button>`;
      }).join('')}</div>`;
    };

    const draw = () => {
      const W = wallSets(d);
      const s = d.turn;
      const human = !over() && !isCpu(players[s]);
      root.innerHTML = `<section class="card bw2-card">
        <div class="omok-players">${players.slice(0, d.n).map((p, k) => `<span class="${!over() && s === k ? 'turn' : ''}"><i class="wg-dot" style="--pc:${PCOL[k]}"></i>${esc(p.name)} <small class="muted">벽 ${d.left[k]} · 남은 거리 ${distToGoal(W, d.pos[k], d.goal[k])}</small></span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 도착! 승리` : `${esc(players[s].name)} 차례${busy ? ' (생각 중…)' : ''}`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="bo-layout"><div>${boardHtml()}</div><div>
          ${human ? `<div class="seg bw2-mode">${[['move', '말 이동'], ['h', '가로 벽'], ['v', '세로 벽']].map(([k, l]) => `<a href="#" data-mode="${k}" class="${mode === k ? 'on' : ''}">${l}</a>`).join('')}</div>
            <p class="center muted">${mode === 'move' ? '점 표시된 칸을 누르면 움직여요' : d.left[s] ? (preview ? '같은 칸을 한 번 더 누르면 벽을 세워요' : '칸을 누르면 그 칸 오른쪽 아래 모서리 기준으로 벽이 보여요') : '남은 벽이 없어요'}</p>
            ${preview ? '<div class="chess-actions"><button class="btn small" data-act="cancel">취소</button><button class="btn primary small" data-act="place">이 벽 세우기</button></div>' : ''}` : ''}
          <p class="quiz-msg ${msg.startsWith('그') ? 'no' : 'ok'}">${esc(msg)}</p>
          ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
          ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
        </div></div>
      </section>`;
    };

    const tryPlace = () => {
      if (!preview) return;
      const W = wallSets(d);
      if (!canWall(d, W, preview.kind, preview.r, preview.c)) { msg = '그 자리에는 벽을 세울 수 없어요 (겹침·교차·길 막힘)'; preview = null; return draw(); }
      doWall(d.turn, preview.kind, preview.r, preview.c); preview = null; mode = 'move'; commit();
    };

    root.onclick = (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) { e.preventDefault(); mode = m.dataset.mode; preview = null; msg = ''; return draw(); }
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy || isCpu(players[d.turn])) return;
      if (act === 'resign') {
        const humans = players.slice(0, d.n).map((p, k) => (isCpu(p) ? -1 : k)).filter((k) => k >= 0);
        const me = humans.length === 1 ? humans[0] : d.turn;
        if (!confirm(`${players[me].name}님이 기권할까요?`)) return;
        // 남은 사람 중 목표에 가장 가까운 사람이 승리
        const W = wallSets(d);
        const rest = [...Array(d.n).keys()].filter((k) => k !== me).sort((a, c) => distToGoal(W, d.pos[a], d.goal[a]) - distToGoal(W, d.pos[c], d.goal[c]));
        d.winner = rest[0]; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      if (act === 'cancel') { preview = null; return draw(); }
      if (act === 'place') return tryPlace();
      if (b.dataset.i == null) return;
      const i = Number(b.dataset.i);
      if (mode === 'move') { if (pawnMoves(d, wallSets(d), d.turn).includes(i)) { doMove(d.turn, i); commit(); } return; }
      const [x, y] = xy(i);
      if (preview && preview.r === y && preview.c === x && preview.kind === mode) return tryPlace();
      preview = { kind: mode, r: y, c: x }; msg = ''; draw();
    };
    draw();
    maybeCpu();
  },
};
