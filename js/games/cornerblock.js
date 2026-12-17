// 모서리 블록: 블록 조각 21개를 내 색끼리 '모서리로만' 이어 붙여 판을 차지하는 2~4인 영역 게임 (블로커스와 비슷한 방식)
//  규칙: 첫 조각은 내 출발 모서리 칸을 덮어야 함. 이후 조각은 내 색 조각과 대각선(꼭짓점)으로 1곳 이상 닿고, 변으로는 닿으면 안 됨
//  더 놓을 곳이 없는 사람은 자동으로 쉬고, 모두 못 놓으면 끝. 점수 = −(남은 칸 수), 다 놓으면 +15 (마지막이 1칸 조각이면 +20)
// session.data = { n, N, board:'.' 또는 자리 번호 문자열, left:[[조각 번호...]], turn, out:[true/false], first:[true/false], last:{ s, cells }, log:[], done }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170441';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const COLORS = ['#d9402b', '#2f6fd6', '#e0a516', '#2f9a57'];
const CNAME = ['빨강', '파랑', '노랑', '초록'];

// 1~5칸 조각 21개 (상대 좌표 [x, y])
export const PIECES = [
  [[0, 0]],
  [[0, 0], [1, 0]],
  [[0, 0], [1, 0], [2, 0]], [[0, 0], [1, 0], [0, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [1, 0], [2, 0], [2, 1]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1]], [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]], [[0, 0], [1, 0], [2, 0], [1, 1], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]], [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]], [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]], [[0, 0], [0, 1], [1, 1], [2, 1], [1, 2]], [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]],
];
const SIZE = PIECES.map((p) => p.length);

const norm = (cells) => {
  const mx = Math.min(...cells.map((c) => c[0])); const my = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
};
const keyOf = (cells) => cells.map((c) => c.join(',')).join(';');
// 회전·뒤집기 (rot 0~3, flip 0/1)
export const orient = (pi, rot, flip) => {
  let cells = PIECES[pi].map(([x, y]) => (flip ? [-x, y] : [x, y]));
  for (let k = 0; k < rot; k++) cells = cells.map(([x, y]) => [-y, x]);
  return norm(cells);
};
// 서로 다른 모양만
const ORIENTS = PIECES.map((_, pi) => {
  const seen = new Set(); const out = [];
  for (let f = 0; f < 2; f++) for (let r = 0; r < 4; r++) { const o = orient(pi, r, f); const k = keyOf(o); if (!seen.has(k)) { seen.add(k); out.push(o); } }
  return out;
});

const boardSize = (n) => ({ 2: 14, 3: 17, 4: 20 })[n] || 20;
const startCell = (N, s, n) => {
  const corners = n === 2 ? [[0, 0], [N - 1, N - 1]] : [[0, 0], [N - 1, 0], [N - 1, N - 1], [0, N - 1]];
  return corners[s];
};

// 놓을 수 있는지: cells 는 판 좌표 [x, y] 목록
export function legal(d, s, cells) {
  const N = d.N; const me = String(s);
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : d.board[y * N + x]);
  let corner = false;
  for (const [x, y] of cells) {
    if (at(x, y) !== '.') return false;
    if (at(x + 1, y) === me || at(x - 1, y) === me || at(x, y + 1) === me || at(x, y - 1) === me) return false;
    if (at(x + 1, y + 1) === me || at(x - 1, y - 1) === me || at(x + 1, y - 1) === me || at(x - 1, y + 1) === me) corner = true;
  }
  if (d.first[s]) { const [sx, sy] = startCell(N, s, d.n); return cells.some(([x, y]) => x === sx && y === sy); }
  return corner;
}

// 내 조각이 붙을 수 있는 빈 칸(대각선 후보)
function anchors(d, s) {
  const N = d.N; const me = String(s); const out = [];
  if (d.first[s]) return [startCell(N, s, d.n)];
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : d.board[y * N + x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (at(x, y) !== '.') continue;
    if (at(x + 1, y) === me || at(x - 1, y) === me || at(x, y + 1) === me || at(x, y - 1) === me) continue;
    if (at(x + 1, y + 1) === me || at(x - 1, y - 1) === me || at(x + 1, y - 1) === me || at(x - 1, y + 1) === me) out.push([x, y]);
  }
  return out;
}

// 가능한 모든 수 (limit 개 찾으면 멈춤)
export function allMoves(d, s, limit = Infinity) {
  const out = []; const seen = new Set();
  const as = anchors(d, s);
  for (const pi of d.left[s]) for (const o of ORIENTS[pi]) for (const [ax, ay] of as) for (const [cx, cy] of o) {
    const cells = o.map(([x, y]) => [x - cx + ax, y - cy + ay]);
    const k = pi + ':' + keyOf(cells);
    if (seen.has(k)) continue; seen.add(k);
    if (legal(d, s, cells)) { out.push({ pi, cells }); if (out.length >= limit) return out; }
  }
  return out;
}

const place = (d, s, pi, cells) => {
  const b = d.board.split('');
  for (const [x, y] of cells) b[y * d.N + x] = String(s);
  d.board = b.join('');
  d.left[s] = d.left[s].filter((p) => p !== pi);
  d.first[s] = false;
  d.last = { s, cells: cells.map(([x, y]) => y * d.N + x) };
  if (!d.left[s].length) { d.out[s] = true; d.lastPiece[s] = pi; }
};

// 다음 사람 (놓을 수 있는 사람). 없으면 끝
const advance = (d, players) => {
  for (let k = 1; k <= d.n; k++) {
    const t = (d.turn + k) % d.n;
    if (d.out[t]) continue;
    if (allMoves(d, t, 1).length) { d.turn = t; return; }
    d.out[t] = true; d.log.push(`${players[t].name}: 더 놓을 곳이 없어요`);
  }
  d.done = true;
};

export const scoreOf = (d, s) => {
  const rest = d.left[s].reduce((a, p) => a + SIZE[p], 0);
  if (rest) return -rest;
  return d.lastPiece[s] === 0 ? 20 : 15;
};

function cpuMove(d, s, level) {
  const moves = allMoves(d, s);
  if (!moves.length) return null;
  if (level === 0) {
    const big = Math.max(...moves.map((m) => SIZE[m.pi]));
    const pool = moves.filter((m) => SIZE[m.pi] >= big - 1);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  const N = d.N;
  const centre = (N - 1) / 2;
  let best = null; let bestV = -Infinity;
  const sample = moves.length > 600 ? moves.sort(() => Math.random() - 0.5).slice(0, 600) : moves;
  for (const m of sample) {
    let v = SIZE[m.pi] * 10;
    // 판 가운데 쪽으로 뻗을수록, 상대 후보 칸을 덮을수록 좋음
    for (const [x, y] of m.cells) v -= (Math.abs(x - centre) + Math.abs(y - centre)) * 0.4;
    if (level === 2) {
      const t = { ...d, board: d.board, first: [...d.first] };
      const b = d.board.split(''); for (const [x, y] of m.cells) b[y * N + x] = String(s); t.board = b.join(''); t.first[s] = false;
      v += anchors(t, s).length * 1.2;
      for (let o = 0; o < d.n; o++) if (o !== s && !d.out[o]) v -= anchors(t, o).length * 0.8;
    }
    v += Math.random();
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

export default {
  id: 'cornerblock',
  name: '모서리 블록',
  like: '블로커스',
  guide: {
    players: '2~4명 (1명이면 컴퓨터와)', time: '15~30분',
    intro: '블록 조각 21개를 내 색끼리 모서리로만 이어 붙여 판을 넓게 차지하는 게임이에요. 끝날 때 손에 남은 칸이 적을수록 이겨요.',
    rules: [
      '각자 1~5칸짜리 조각 21개를 가지고 시작해요. 판은 2명 14×14, 3명 17×17, 4명 20×20이에요.',
      '첫 조각은 내 출발 모서리 칸(판 구석, 색 테두리로 표시)을 덮어야 해요.',
      '그다음부터는 내 색 조각과 꼭짓점(대각선)으로 1곳 이상 닿아야 하고, 내 색 조각과 변이 닿으면 안 돼요. 다른 색과는 변이 닿아도 괜찮아요.',
      '조각을 고르고 회전·뒤집기를 한 뒤 판을 누르면 그 자리에 미리 보여요(초록은 놓을 수 있음, 빨강은 안 됨). ✔ 버튼으로 확정해요.',
      '더 놓을 곳이 없는 사람은 자동으로 쉬어요. 모두 놓을 곳이 없으면 끝나요.',
    ],
    scoring: ['손에 남은 조각의 칸 수만큼 빼요. 21개를 모두 놓으면 +15점, 마지막으로 놓은 조각이 1칸짜리면 +20점이에요.'],
    tips: [
      '큰 조각(5칸)부터 일찍 놓으세요. 판이 좁아질수록 큰 조각은 들어갈 곳이 없어요.',
      '판 가운데로 빨리 뻗어 나가면 쓸 수 있는 모서리가 많아져요.',
      '상대 색의 모서리 자리에 내 조각을 끼워 넣으면 상대가 뻗어 나갈 길을 막을 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  pickHint: '2~4명을 고르세요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '판',

  initData(players) {
    const n = Math.min(4, Math.max(2, players.length));
    const N = boardSize(n);
    return { n, N, board: '.'.repeat(N * N), left: Array.from({ length: n }, () => PIECES.map((_, i) => i)), turn: 0, out: Array(n).fill(false), first: Array(n).fill(true), lastPiece: Array(n).fill(null), last: null, log: [], done: false };
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, s) => (s < d.n ? scoreOf(d, s) : 0)); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    const N = d.N;
    let sel = null; // 고른 조각 번호
    let rot = 0; let flip = 0;
    let pv = null; // [x, y] 미리보기 기준 칸
    let busy = false;
    let msg = '';
    const over = () => d.done || session.status === 'finished';
    const human = () => !over() && !busy && !isCpu(players[d.turn]);

    const pvCells = () => {
      if (sel == null || !pv) return null;
      const o = orient(sel, rot, flip);
      const w = Math.max(...o.map((c) => c[0])); const h = Math.max(...o.map((c) => c[1]));
      const ox = pv[0] - Math.floor(w / 2); const oy = pv[1] - Math.floor(h / 2);
      return o.map(([x, y]) => [x + ox, y + oy]);
    };

    const commit = () => {
      advance(d, players);
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1500); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        const m = cpuMove(d, s, level);
        if (m) { place(d, s, m.pi, m.cells); d.log.push(`${players[s].name}: ${SIZE[m.pi]}칸 조각`); }
        commit();
      }, 450 + Math.random() * 350);
    };

    const pieceSvg = (cells, col, cell = 9) => {
      const w = Math.max(...cells.map((c) => c[0])) + 1; const h = Math.max(...cells.map((c) => c[1])) + 1;
      return `<svg viewBox="0 0 ${w * cell} ${h * cell}" width="${w * cell}" height="${h * cell}">${cells.map(([x, y]) => `<rect x="${x * cell + 0.5}" y="${y * cell + 0.5}" width="${cell - 1}" height="${cell - 1}" rx="1.5" fill="${col}"/>`).join('')}</svg>`;
    };

    const boardHtml = () => {
      const cells = pvCells();
      const ok = cells && cells.every(([x, y]) => x >= 0 && y >= 0 && x < N && y < N) && legal(d, d.turn, cells);
      const pvSet = new Set((cells || []).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N).map(([x, y]) => y * N + x));
      const lastSet = new Set(d.last?.cells || []);
      const starts = new Map([...Array(d.n).keys()].filter((s) => d.first[s]).map((s) => { const [x, y] = startCell(N, s, d.n); return [y * N + x, s]; }));
      const h = human();
      return `<div class="cb-board" style="--n:${N}">${[...Array(N * N).keys()].map((i) => {
        const v = d.board[i];
        const st = starts.get(i);
        const style = v !== '.' ? `--pc:${COLORS[v]}` : st != null ? `--sc:${COLORS[st]}` : '';
        return `<button class="cb-cell ${v !== '.' ? 'on' : ''} ${st != null ? 'start' : ''} ${pvSet.has(i) ? (ok ? 'pv ok' : 'pv no') : ''} ${lastSet.has(i) ? 'last' : ''}" data-i="${i}" style="${style}" ${h ? '' : 'tabindex="-1"'}></button>`;
      }).join('')}</div>`;
    };

    const trayHtml = () => {
      const s = d.turn;
      return `<div class="cb-tray">${d.left[s].map((pi) => `<button class="cb-piece ${sel === pi ? 'sel' : ''}" data-p="${pi}" title="${SIZE[pi]}칸">${pieceSvg(PIECES[pi], COLORS[s])}</button>`).join('')}</div>`;
    };

    const draw = () => {
      const s = d.turn;
      const cells = pvCells();
      const ok = cells && cells.every(([x, y]) => x >= 0 && y >= 0 && x < N && y < N) && legal(d, s, cells);
      const ranking = [...Array(d.n).keys()].sort((a, b) => scoreOf(d, b) - scoreOf(d, a));
      root.innerHTML = `<section class="card cb-card">
        <div class="omok-players">${players.slice(0, d.n).map((p, k) => `<span class="${!over() && s === k ? 'turn' : ''}"><i class="wg-dot" style="--pc:${COLORS[k]}"></i>${esc(p.name)} <small class="muted">남은 ${d.left[k].reduce((a, q) => a + SIZE[q], 0)}칸${d.out[k] && !over() ? ' · 끝' : ''}</small></span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? `끝! ${ranking.map((k) => `${esc(players[k].name)} ${scoreOf(d, k)}점`).join(' · ')}` : `${esc(players[s].name)} (${CNAME[s]}) 차례${busy ? ' (생각 중…)' : ''}`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="bo-layout cb-layout"><div class="cb-main">${boardHtml()}
          ${human() ? `<div class="chess-actions cb-acts">
                <button class="btn small" data-act="rot" ${sel == null ? 'disabled' : ''}>⟳ 회전</button>
                <button class="btn small" data-act="flip" ${sel == null ? 'disabled' : ''}>⇋ 뒤집기</button>
                <button class="btn primary small" data-act="ok" ${ok ? '' : 'disabled'}>✔ 놓기</button>
              </div>
              <p class="center muted cb-help">${sel == null ? '아래에서 조각을 고른 뒤 판을 누르면 미리 보여요' : !pv ? (d.first[s] ? '색 테두리가 있는 구석 칸 근처를 누르세요' : '놓을 자리를 누르세요') : ok ? '✔ 놓기를 누르면 확정돼요' : '여기는 놓을 수 없어요. 다른 칸을 누르거나 돌려 보세요'}</p>` : ''}
        </div><div class="cb-side">
          ${human() ? `
            <div class="cb-tools">
              <div class="cb-pv">${sel != null ? pieceSvg(orient(sel, rot, flip), COLORS[s], 16) : '<span class="muted">조각을 고르세요 · PC는 R 회전, F 뒤집기, Enter 놓기</span>'}</div>
            </div>
            ${trayHtml()}` : ''}
          <p class="quiz-msg ok">${esc(msg)}</p>
          ${d.log.length ? `<details class="eq-past"><summary class="muted">기록 ${d.log.length}</summary><ol class="nt-log">${d.log.slice(-10).map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}
          ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
          ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="stop">여기서 끝내기</button></div>' : ''}
        </div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (act === 'stop') {
        if (over() || !confirm('지금 남은 칸으로 점수를 매기고 끝낼까요?')) return;
        d.done = true; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      if (!human()) return;
      const s = d.turn;
      if (b.dataset.p != null) { const pi = Number(b.dataset.p); sel = sel === pi ? null : pi; rot = 0; flip = 0; if (sel != null && !pv && d.first[s]) pv = startCell(N, s, d.n); return draw(); }
      if (act === 'rot') { rot = (rot + 1) % 4; return draw(); }
      if (act === 'flip') { flip = 1 - flip; return draw(); }
      if (act === 'ok') {
        const cells = pvCells();
        if (!cells || !cells.every(([x, y]) => x >= 0 && y >= 0 && x < N && y < N) || !legal(d, s, cells)) return;
        place(d, s, sel, cells); d.log.push(`${players[s].name}: ${SIZE[sel]}칸 조각`);
        sel = null; pv = null; msg = '';
        return commit();
      }
      if (b.dataset.i != null) {
        if (sel == null) { msg = '먼저 아래에서 조각을 고르세요'; return draw(); }
        const i = Number(b.dataset.i);
        pv = [i % N, Math.floor(i / N)]; msg = ''; return draw();
      }
    };
    // PC: R 회전, F 뒤집기, Enter 놓기
    const onKey = (e) => {
      if (!root.isConnected) return document.removeEventListener('keydown', onKey);
      if (!human() || sel == null || e.target.closest?.('input,textarea')) return;
      const k = e.key.toLowerCase();
      if (k === 'r') { rot = (rot + 1) % 4; draw(); } else if (k === 'f') { flip = 1 - flip; draw(); } else if (k === 'enter') root.querySelector('[data-act=ok]:not([disabled])')?.click();
    };
    document.addEventListener('keydown', onKey);
    // 놓을 곳이 없으면 바로 다음 사람으로
    if (!over() && !d.out[d.turn] && !allMoves(d, d.turn, 1).length) { d.turn = (d.turn + d.n - 1) % d.n; advance(d, players); ctx.save(); }
    draw();
    maybeCpu();
  },
};
