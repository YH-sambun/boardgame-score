// 호랑이와 염소 (바그찰 방식): 5×5 점판에서 호랑이 4마리 대 염소 20마리
//  염소는 먼저, 한 턴에 하나씩 판에 놓음 → 20마리를 다 놓은 뒤부터 선을 따라 한 칸씩 옮김
//  호랑이는 선을 따라 한 칸 옮기거나, 바로 옆 염소를 한 줄로 뛰어넘어 잡음
//  호랑이가 염소 5마리를 잡으면 호랑이 승, 호랑이 4마리가 모두 갇히면 염소 승. 잡지 못한 채 60수가 지나면 무승부
//  1명만 고르면 컴퓨터와 둠 (settings.cpuSide: 내 편, cpuLevel: 실력)
// session.data = { board:[25칸, -1 빈칸 / 0 염소 / 1 호랑이], placed, captured, turn(0 염소 / 1 호랑이), moves, quiet, winner, draw }
import { isCpu, levelField, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612171703';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GOATS = 20, WIN_CAP = 5, MAX_QUIET = 60;
const XY = (i) => [i % 5, Math.floor(i / 5)];
const hasDiag = (i) => { const [x, y] = XY(i); return (x + y) % 2 === 0; };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const at = (x, y) => (x >= 0 && x < 5 && y >= 0 && y < 5 ? y * 5 + x : -1);
// 이웃: [이웃 점, 그 너머 점] (너머 점은 뛰어넘기 착지 자리, 없으면 -1)
export const NB = Array.from({ length: 25 }, (_, i) => {
  const [x, y] = XY(i);
  return DIRS.filter(([dx, dy]) => (dx && dy ? hasDiag(i) : true)).map(([dx, dy]) => [at(x + dx, y + dy), at(x + 2 * dx, y + 2 * dy)]).filter(([a]) => a >= 0);
});

// 두는 수: { from(-1 놓기), to, cap(잡힌 염소 자리 또는 -1) }
export function movesOf(d, side = d.turn) {
  const b = d.board; const out = [];
  if (side === 0) {
    if (d.placed < GOATS) { b.forEach((v, i) => { if (v < 0) out.push({ from: -1, to: i, cap: -1 }); }); return out; }
    b.forEach((v, i) => { if (v === 0) NB[i].forEach(([a]) => { if (b[a] < 0) out.push({ from: i, to: a, cap: -1 }); }); });
    return out;
  }
  b.forEach((v, i) => {
    if (v !== 1) return;
    NB[i].forEach(([a, c]) => {
      if (b[a] < 0) out.push({ from: i, to: a, cap: -1 });
      else if (b[a] === 0 && c >= 0 && b[c] < 0) out.push({ from: i, to: c, cap: a });
    });
  });
  return out;
}
export function apply(d, m) {
  const side = d.turn;
  if (m.from < 0) d.placed++; else d.board[m.from] = -1;
  d.board[m.to] = side;
  if (m.cap >= 0) { d.board[m.cap] = -1; d.captured++; d.quiet = 0; } else if (d.placed >= GOATS) d.quiet++;
  d.moves++;
  d.turn = 1 - side;
  if (d.captured >= WIN_CAP) d.winner = 1;
  else if (!movesOf(d).length) d.winner = 1 - d.turn;
  else if (d.quiet >= MAX_QUIET) d.draw = true;
}
export const initBoard = () => { const b = Array(25).fill(-1); [0, 4, 20, 24].forEach((i) => { b[i] = 1; }); return b; };

// ── 컴퓨터: 알파베타 탐색. 점수는 호랑이 쪽 기준 (잡은 수, 움직임, 잡을 수 있는 염소)
function evalTiger(d) {
  if (d.winner === 1) return 10000;
  if (d.winner === 0) return -10000;
  if (d.draw) return 0;
  const tm = movesOf(d, 1);
  const caps = tm.filter((m) => m.cap >= 0).length;
  const trapped = d.board.reduce((n, v, i) => n + (v === 1 && !NB[i].some(([a, c]) => d.board[a] < 0 || (d.board[a] === 0 && c >= 0 && d.board[c] < 0)) ? 1 : 0), 0);
  return d.captured * 300 + caps * 40 + tm.length * 4 - trapped * 60;
}
const clone = (d) => ({ ...d, board: d.board.slice() });
function search(d, depth, a, b) {
  if (depth === 0 || d.winner != null || d.draw) return evalTiger(d);
  const ms = movesOf(d);
  if (d.turn === 1) {
    let best = -Infinity;
    for (const m of ms) { const n = clone(d); apply(n, m); best = Math.max(best, search(n, depth - 1, a, b)); a = Math.max(a, best); if (a >= b) break; }
    return best;
  }
  let best = Infinity;
  for (const m of ms) { const n = clone(d); apply(n, m); best = Math.min(best, search(n, depth - 1, a, b)); b = Math.min(b, best); if (a >= b) break; }
  return best;
}
export function pickMove(d, level) {
  const ms = movesOf(d);
  if (!ms.length) return null;
  if (level === 0 && Math.random() < 0.5) return ms[Math.floor(Math.random() * ms.length)];
  const depth = [1, 2, 4][level];
  const sign = d.turn === 1 ? 1 : -1;
  let best = -Infinity; let pick = [];
  for (const m of ms) {
    const n = clone(d); apply(n, m);
    const v = sign * search(n, depth - 1, -Infinity, Infinity) + Math.random();
    if (v > best) { best = v; pick = [m]; }
  }
  return pick[0];
}

export default {
  id: 'baghchal',
  name: '호랑이와 염소',
  guide: {
    players: '2명 (혼자면 컴퓨터와)', time: '10~20분',
    intro: '네팔에서 전해 오는 비대칭 보드게임이에요. 한쪽은 호랑이 4마리로 염소를 잡고, 다른 쪽은 염소 20마리로 호랑이를 가둬요.',
    rules: [
      '처음에 호랑이 4마리가 판의 네 귀퉁이에 있고, 염소는 판 밖에서 기다려요. 염소가 먼저 둬요.',
      '염소 차례: 빈 점에 염소를 하나씩 놓아요. 20마리를 다 놓은 뒤부터는 염소 하나를 선을 따라 바로 옆 빈 점으로 옮겨요.',
      '호랑이 차례: 호랑이 하나를 선을 따라 바로 옆 빈 점으로 옮기거나, 바로 옆 염소를 한 줄로 뛰어넘어 그 너머 빈 점에 내려앉으며 염소를 잡아요.',
      '대각선 선은 판에 그려진 곳(점의 절반)에만 있어요. 선이 없는 쪽으로는 움직일 수 없어요.',
      `호랑이가 염소를 ${WIN_CAP}마리 잡으면 호랑이가 이겨요.`,
      '호랑이 차례에 움직일 수 있는 호랑이가 하나도 없으면(모두 갇히면) 염소가 이겨요.',
      `염소를 다 놓은 뒤 ${MAX_QUIET}수 동안 아무도 잡히지 않으면 무승부예요.`,
    ],
    scoring: ['이기면 승, 지면 패, 무승부는 무로 전적에 남아요.'],
    tips: [
      '염소는 처음에 판 가장자리와 귀퉁이부터 채우고, 염소 뒤에 빈 점이 생기지 않게 두 줄로 붙여 두세요.',
      '호랑이는 서로 떨어져서 넓게 움직이는 게 좋아요. 한곳에 몰리면 한꺼번에 갇혀요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르면 먼저 고른 사람이 염소(먼저 둠)예요. 1명만 고르면 컴퓨터와 둬요.',
  settingsFields: [
    { key: 'cpuSide', label: '내 편', default: 'goat', show: ({ count }) => count === 1, options: [{ value: 'goat', label: '염소 (먼저)' }, { value: 'tiger', label: '호랑이' }] },
    levelField(),
  ],
  preparePlayers(ps, settings) {
    if (ps.length !== 1) return ps;
    return settings?.cpuSide === 'tiger' ? [...cpuPlayers(1), ...ps] : [...ps, ...cpuPlayers(1)];
  },
  roundLabel: '대국',
  tieIsNoWin: true,

  initData() { return { board: initBoard(), placed: 0, captured: 0, turn: 0, moves: 0, quiet: 0, winner: null, draw: false }; },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null && !session.data.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    const over = () => d.winner != null || d.draw || session.status === 'finished';
    let sel = null; let msg = ''; let thinking = false;
    const undo = [];
    const SIDE = ['염소', '호랑이'];
    const humanTurn = () => cpuSeat < 0 || d.turn !== cpuSeat;

    const svg = () => {
      const legal = new Map(); // 점 → 수
      const sources = new Set();
      if (!over() && humanTurn() && !thinking) {
        const ms = movesOf(d);
        ms.forEach((m) => { if (m.from < 0) legal.set(m.to, m); else sources.add(m.from); });
        if (sel != null) ms.filter((m) => m.from === sel).forEach((m) => legal.set(m.to, m));
      }
      const P = (i) => XY(i).map((v) => 10 + v * 20);
      const lines = [];
      for (let k = 0; k < 5; k++) { lines.push(`<line x1="10" y1="${10 + k * 20}" x2="90" y2="${10 + k * 20}"/>`, `<line x1="${10 + k * 20}" y1="10" x2="${10 + k * 20}" y2="90"/>`); }
      lines.push('<line x1="10" y1="10" x2="90" y2="90"/><line x1="90" y1="10" x2="10" y2="90"/><polygon points="50,10 90,50 50,90 10,50"/>');
      const pts = d.board.map((v, i) => {
        const [x, y] = P(i);
        const cls = [legal.has(i) ? (legal.get(i).cap >= 0 ? 'legal cap' : 'legal') : '', sel === i ? 'sel' : '', sel == null && sources.has(i) ? 'src' : ''].join(' ');
        const pc = v < 0 ? `<circle class="dot" cx="${x}" cy="${y}" r="1.8"/>`
          : `<circle class="bc-s s${v}" cx="${x}" cy="${y}" r="${v ? 7.6 : 7}"/><text x="${x}" y="${y + 0.5}" class="bc-e" font-size="${v ? 10 : 9}">${v ? '🐯' : '🐐'}</text>`;
        return `<g class="mm-pt ${cls}" data-i="${i}" role="button" aria-label="${i + 1}번 점"><circle class="hit" cx="${x}" cy="${y}" r="9"/>${pc}</g>`;
      }).join('');
      return `<svg class="mm-board bc-board" viewBox="0 0 100 100"><g class="mm-lines">${lines.join('')}</g>${pts}</svg>`;
    };
    const status = () => {
      if (d.winner != null) return `${esc(players[d.winner].name)} (${SIDE[d.winner]}) 승리!`;
      if (d.draw) return '무승부';
      if (thinking) return '컴퓨터가 생각 중…';
      const t = d.turn;
      const ph = t === 0 ? (d.placed < GOATS ? `염소 놓기 (${d.placed + 1}/${GOATS})` : '염소 옮기기') : '호랑이 옮기기·잡기';
      return `${esc(players[t].name)} 차례 · ${ph}`;
    };
    const draw = () => {
      root.innerHTML = `<section class="card mm-card">
        <div class="omok-players">${players.map((p, i) => `<span class="${!over() && d.turn === i ? 'turn' : ''}">${i ? '🐯' : '🐐'} ${esc(p.name)} <small class="muted">${i ? `잡은 염소 ${d.captured}/${WIN_CAP}` : `손에 ${GOATS - d.placed} · 판 ${d.board.filter((v) => v === 0).length}`}</small></span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${status()}${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        ${svg()}
        <p class="quiz-msg ok">${esc(msg)}</p>
        <div class="chess-actions">
          ${session.status === 'finished' ? '' : `<button class="btn small" data-act="undo" ${undo.length && !thinking ? '' : 'disabled'}>무르기</button>
          ${over() ? '<button class="btn primary small" data-act="finish">전적에 기록</button>' : '<button class="btn small" data-act="drawoffer">무승부 합의</button><button class="btn small" data-act="resign">기권</button>'}`}
        </div>
        <p class="muted center">${d.moves}수${d.placed >= GOATS ? ` · 잡지 못한 수 ${d.quiet}/${MAX_QUIET}` : ''}</p>
      </section>`;
    };
    const commit = () => { ctx.save(); draw(); if (over()) setTimeout(() => ctx.finish({ ask: false }), 1000); else maybeComputer(); };
    const play = (m) => { apply(d, m); msg = m.cap >= 0 ? '염소를 잡았어요!' : ''; sel = null; commit(); };
    const maybeComputer = () => {
      if (cpuSeat < 0 || over() || humanTurn() || thinking) return;
      thinking = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        let m = null;
        try { m = pickMove(clone(d), level); } catch (err) { console.error(err); }
        thinking = false;
        if (!m || over()) return draw();
        play(m);
      }, 350 + Math.random() * 300);
    };

    root.onclick = (e) => {
      const btn = e.target.closest('button');
      const act = btn?.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (session.status === 'finished' || thinking) return;
      if (act === 'undo') {
        const s = undo.pop(); if (!s) return;
        Object.assign(d, JSON.parse(s)); sel = null; msg = ''; ctx.save(); return draw();
      }
      if (act === 'resign') { if (!confirm(`${players[d.turn].name}님이 기권할까요?`)) return; d.winner = 1 - d.turn; return commit(); }
      if (act === 'drawoffer') { if (!confirm('두 사람 모두 무승부에 동의하나요?')) return; d.draw = true; return commit(); }
      const pt = e.target.closest('[data-i]');
      if (!pt || over() || !humanTurn()) return;
      const i = Number(pt.dataset.i);
      const ms = movesOf(d);
      const snap = JSON.stringify(d);
      // 컴퓨터와 둘 때는 컴퓨터 수까지 한꺼번에 무름
      const pushUndo = () => { undo.push(snap); };
      const place = ms.find((m) => m.from < 0 && m.to === i);
      if (place) { pushUndo(); return play(place); }
      if (d.board[i] === d.turn) { sel = sel === i ? null : i; msg = ''; return draw(); }
      if (sel != null) {
        const m = ms.find((x) => x.from === sel && x.to === i);
        if (m) { pushUndo(); return play(m); }
        msg = d.turn ? '선을 따라 바로 옆 빈 점, 또는 염소 너머 빈 점으로만 갈 수 있어요' : '선을 따라 바로 옆 빈 점으로만 갈 수 있어요';
        return draw();
      }
    };
    draw();
    maybeComputer();
  },
};
