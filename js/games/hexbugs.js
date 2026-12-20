// 육각 곤충: 판 없이 육각 조각을 이어 붙이며, 상대 여왕벌의 여섯 면을 먼저 둘러싸면 이기는 2인 전략 게임 (하이브와 비슷한 방식)
//  차례: 새 조각을 놓거나, 이미 놓인 내 조각 하나를 움직임. 내 여왕벌을 놓기 전에는 움직일 수 없고, 4번째 차례까지 여왕벌을 놓아야 함
//  놓기: (처음 두 수 빼고) 내 조각에만 닿고 상대 조각에는 닿지 않는 빈칸. 모든 조각은 늘 한 덩어리여야 함
//  이동: 여왕벌 1칸, 딱정벌레 1칸(위로 올라탈 수 있음), 메뚜기 한 줄로 뛰어넘기, 거미 정확히 3칸, 개미 몇 칸이든. 좁은 틈은 미끄러져 지나갈 수 없음
// session.data = { cells:{ 'q,r':['0Q', ...] (아래→위) }, hand:[{Q,B,G,S,A}×2], turns:[0,0], turn, winner:null|0|1|'draw', moves, last:{ from, to } }
import { art, artSvg } from '../art.js?v=202612200234';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612200234';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const BUGS = {
  Q: { name: '여왕벌', icon: '🐝', count: 1, move: '1칸 미끄러지기' },
  B: { name: '딱정벌레', icon: '🪲', count: 2, move: '1칸, 다른 조각 위로 올라탈 수 있음' },
  G: { name: '메뚜기', icon: '🦗', count: 3, move: '한 방향으로 붙어 있는 조각들을 뛰어넘어 첫 빈칸으로' },
  S: { name: '거미', icon: '🕷️', count: 2, move: '덩어리 가장자리를 따라 정확히 3칸' },
  A: { name: '개미', icon: '🐜', count: 3, move: '덩어리 가장자리를 따라 몇 칸이든' },
};
const ORDER = ['Q', 'B', 'G', 'S', 'A'];
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const K = (q, r) => `${q},${r}`;
const P = (k) => k.split(',').map(Number);
const nbrs = (k) => { const [q, r] = P(k); return DIRS.map(([dq, dr]) => K(q + dq, r + dr)); };

const height = (cells, k) => (cells[k] ? cells[k].length : 0);
const top = (cells, k) => (cells[k] && cells[k].length ? cells[k][cells[k].length - 1] : null);
const owner = (cells, k) => { const t = top(cells, k); return t ? Number(t[0]) : -1; };

// 조각 하나를 들어냈을 때의 판 (얕은 복사)
const without = (cells, k) => {
  const c = { ...cells };
  const st = c[k].slice(0, -1);
  if (st.length) c[k] = st; else delete c[k];
  return c;
};
const connected = (cells) => {
  const keys = Object.keys(cells);
  if (keys.length <= 1) return true;
  const seen = new Set([keys[0]]); const st = [keys[0]];
  while (st.length) { const u = st.pop(); for (const v of nbrs(u)) if (cells[v] && !seen.has(v)) { seen.add(v); st.push(v); } }
  return seen.size === keys.length;
};
// a, b 가 이웃일 때 둘 다에 이웃한 두 칸
const commons = (a, b) => { const na = nbrs(a); const nb = new Set(nbrs(b)); return na.filter((x) => nb.has(x)); };
// 땅 위 미끄러지기: 틈(양옆 둘 다 막힘) 불가, 덩어리와 닿은 채로 (양옆 중 정확히 하나만 차 있어야 함)
const canSlide = (cells, a, b) => {
  if (cells[b]) return false;
  const [c1, c2] = commons(a, b);
  return !!cells[c1] !== !!cells[c2];
};
const slideSteps = (cells, a) => nbrs(a).filter((b) => canSlide(cells, a, b));

export function placeTargets(d, s) {
  const cells = d.cells;
  const keys = Object.keys(cells);
  if (!keys.length) return ['0,0'];
  if (keys.length === 1) return nbrs(keys[0]);
  const out = new Set();
  for (const k of keys) {
    if (owner(cells, k) !== s) continue;
    for (const n of nbrs(k)) {
      if (cells[n] || out.has(n)) continue;
      if (nbrs(n).some((m) => cells[m] && owner(cells, m) !== s)) continue;
      out.add(n);
    }
  }
  return [...out];
}

export function moveTargets(d, from) {
  const cells = d.cells;
  const piece = top(cells, from); if (!piece) return [];
  const type = piece[1];
  // 한 덩어리 규칙
  const rest = without(cells, from);
  if (height(cells, from) === 1 && !connected(rest)) return [];
  if (type === 'Q') return slideSteps(rest, from);
  if (type === 'B') {
    const ha = height(rest, from);
    return nbrs(from).filter((b) => {
      const hb = height(rest, b);
      const [c1, c2] = commons(from, b);
      const h1 = height(rest, c1); const h2 = height(rest, c2);
      if (Math.min(h1, h2) > Math.max(ha, hb)) return false; // 높은 틈
      if (ha === 0 && hb === 0) return canSlide(rest, from, b);
      return true;
    });
  }
  if (type === 'G') {
    const out = [];
    const [q, r] = P(from);
    for (const [dq, dr] of DIRS) {
      let x = q + dq; let y = r + dr; let jumped = 0;
      while (rest[K(x, y)]) { x += dq; y += dr; jumped++; }
      if (jumped) out.push(K(x, y));
    }
    return out;
  }
  if (type === 'S') {
    const out = new Set();
    const walk = (cur, path, depth) => {
      if (depth === 3) { out.add(cur); return; }
      for (const nx of slideSteps(rest, cur)) if (!path.includes(nx)) walk(nx, [...path, nx], depth + 1);
    };
    walk(from, [from], 0);
    out.delete(from);
    return [...out];
  }
  if (type === 'A') {
    const seen = new Set([from]); const st = [from];
    while (st.length) { const u = st.pop(); for (const v of slideSteps(rest, u)) if (!seen.has(v)) { seen.add(v); st.push(v); } }
    seen.delete(from);
    return [...seen];
  }
  return [];
}

const queenAt = (cells, s) => Object.keys(cells).find((k) => cells[k].includes(`${s}Q`));
export const surrounded = (cells, s) => { const q = queenAt(cells, s); return q ? nbrs(q).filter((n) => cells[n]).length : 0; };

// 가능한 모든 수: { type:'place', bug, to } | { type:'move', from, to }
export function allMoves(d, s) {
  const out = [];
  const hand = d.hand[s];
  const mustQueen = d.turns[s] === 3 && hand.Q > 0;
  const pts = placeTargets(d, s);
  for (const bug of ORDER) {
    if (!hand[bug]) continue;
    if (mustQueen && bug !== 'Q') continue;
    if (d.turns[s] === 0 && bug === 'Q') continue; // 첫 수에 여왕벌 금지(무승부 방지용 흔한 규칙)
    for (const to of pts) out.push({ type: 'place', bug, to });
  }
  if (hand.Q === 0 && !mustQueen) {
    for (const k of Object.keys(d.cells)) if (owner(d.cells, k) === s) for (const to of moveTargets(d, k)) out.push({ type: 'move', from: k, to });
  }
  return out;
}

const applyMove = (d, s, m) => {
  const cells = { ...d.cells };
  if (m.type === 'place') { cells[m.to] = [...(cells[m.to] || []), `${s}${m.bug}`]; } else {
    const p = top(cells, m.from);
    const st = cells[m.from].slice(0, -1);
    if (st.length) cells[m.from] = st; else delete cells[m.from];
    cells[m.to] = [...(cells[m.to] || []), p];
  }
  return cells;
};

const evalPos = (cells, s) => {
  const mine = surrounded(cells, s); const theirs = surrounded(cells, 1 - s);
  if (theirs === 6 && mine < 6) return 1e6;
  if (mine === 6) return -1e6;
  let v = theirs * 12 - mine * 14;
  // 상대 여왕 옆에 붙은 내 조각, 내 여왕 옆 빈칸
  const oq = queenAt(cells, 1 - s);
  if (oq) for (const n of nbrs(oq)) if (owner(cells, n) === s) v += 2;
  // 딱정벌레가 위에 올라탄 상대 조각은 묶임
  for (const k of Object.keys(cells)) if (cells[k].length > 1) v += owner(cells, k) === s ? 3 : -3;
  return v;
};

function cpuMove(d, s, level) {
  const moves = allMoves(d, s);
  if (!moves.length) return null;
  let best = null; let bestV = -Infinity;
  for (const m of moves) {
    const cells = applyMove(d, s, m);
    let v = evalPos(cells, s);
    if (m.type === 'place') v += m.bug === 'Q' ? 3 : m.bug === 'A' ? 2 : 1;
    if (m.type === 'move' && top(d.cells, m.from)[1] === 'A') v += 0.5;
    if (level >= 2 && Math.abs(v) < 1e5) {
      // 상대 응수 중 가장 나쁜 경우
      const nd = { ...d, cells, hand: d.hand.map((h, i) => (i === s && m.type === 'place' ? { ...h, [m.bug]: h[m.bug] - 1 } : h)), turns: d.turns.map((t, i) => (i === s ? t + 1 : t)) };
      const opp = allMoves(nd, 1 - s);
      const sample = opp.length > 80 ? opp.sort(() => Math.random() - 0.5).slice(0, 80) : opp;
      let worst = v;
      for (const om of sample) { const v2 = evalPos(applyMove(nd, 1 - s, om), s); if (v2 < worst) worst = v2; }
      v = v * 0.4 + worst * 0.6;
    }
    v += Math.random() * (level === 0 ? 10 : 1.5);
    if (v > bestV) { bestV = v; best = m; }
  }
  return best;
}

export default {
  id: 'hexbugs',
  name: '육각 곤충',
  like: '하이브',
  guide: {
    players: '2명 (1명이면 컴퓨터와)', time: '15~30분',
    intro: '판 없이 곤충 조각을 이어 붙이며 싸우는 2인 전략 게임이에요. 상대 여왕벌의 여섯 면을 (누구의 조각이든) 모두 막으면 이겨요.',
    rules: [
      '각자 여왕벌 1, 딱정벌레 2, 메뚜기 3, 거미 2, 개미 3 — 11조각을 가지고 시작해요.',
      '내 차례에는 손의 조각을 하나 놓거나, 이미 놓인 내 조각 하나를 움직여요.',
      '놓을 때: 첫 두 수 말고는 내 조각에만 닿고 상대 조각에는 닿지 않는 빈칸에 놓아요. 첫 수에는 여왕벌을 놓을 수 없고, 4번째 차례까지는 반드시 여왕벌을 놓아야 해요.',
      '내 여왕벌을 놓기 전에는 조각을 움직일 수 없어요. 움직일 때 조각 덩어리가 둘로 끊어지면 안 돼요.',
      '여왕벌은 1칸, 딱정벌레는 1칸이지만 다른 조각 위로 올라탈 수 있어요(올라탄 칸은 딱정벌레 주인 것). 메뚜기는 한 방향으로 붙어 있는 조각들을 뛰어넘고, 거미는 가장자리를 따라 정확히 3칸, 개미는 몇 칸이든 가요.',
      '양옆이 모두 막힌 좁은 틈은 미끄러져 지나갈 수 없어요(메뚜기·딱정벌레는 예외가 있어요). 앱이 갈 수 있는 칸만 보여 줘요.',
      '놓을 곳도 움직일 곳도 없으면 차례를 넘겨요. 두 여왕벌이 동시에 둘러싸이면 무승부예요.',
    ],
    scoring: ['승·패·무로 전적에 남아요.'],
    tips: [
      '개미는 어디든 갈 수 있어서 상대 조각을 묶어 두는 데 좋아요.',
      '딱정벌레로 상대 여왕벌 위에 올라타면 여왕벌이 움직일 수 없어요.',
      '내 여왕벌 옆 빈칸이 2칸 이하로 줄면 위험해요. 빠져나갈 길을 남겨 두세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '2명을 고르세요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대국',

  initData() {
    const h = () => Object.fromEntries(ORDER.map((b) => [b, BUGS[b].count]));
    return { cells: {}, hand: [h(), h()], turns: [0, 0], turn: 0, winner: null, moves: 0, last: null };
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, i) => (d.winner == null || d.winner === 'draw' ? 0 : d.winner === i ? 1 : -1)); },
  totalLabel(t) { return t === 1 ? '승' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    let sel = null; // { bug } | { from }
    let busy = false;
    let msg = '';
    const over = () => d.winner != null || session.status === 'finished';
    const human = () => !over() && !busy && !isCpu(players[d.turn]);
    const nm = (k) => esc(players[k].name);

    const doMove = (s, m) => {
      d.cells = applyMove(d, s, m);
      if (m.type === 'place') d.hand[s][m.bug]--;
      d.turns[s]++; d.moves++;
      d.last = { from: m.from || null, to: m.to };
      const a = surrounded(d.cells, 0) === 6; const b = surrounded(d.cells, 1) === 6;
      if (a && b) d.winner = 'draw'; else if (a) d.winner = 1; else if (b) d.winner = 0;
      else if (d.moves >= 300) d.winner = 'draw';
      msg = `${players[s].name}: ${m.type === 'place' ? `${BUGS[m.bug].name} 놓기` : `${BUGS[top(d.cells, m.to)[1]].name} 이동`}`;
      if (d.winner == null) nextTurn();
    };
    const nextTurn = () => {
      d.turn = 1 - d.turn;
      // 할 수 있는 게 없으면 넘김 (둘 다 없으면 무승부)
      if (!allMoves(d, d.turn).length) {
        msg += ` · ${players[d.turn].name}님은 둘 곳이 없어 넘겨요`;
        d.turn = 1 - d.turn;
        if (!allMoves(d, d.turn).length) d.winner = 'draw';
      }
    };
    const commit = () => {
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
        if (m) doMove(s, m); else nextTurn();
        commit();
      }, 500 + Math.random() * 400);
    };

    const SZ = 30; const R3 = Math.sqrt(3);
    const px = (k) => { const [q, r] = P(k); return [SZ * R3 * (q + r / 2), SZ * 1.5 * r]; };
    const hexPts = (x, y, s = SZ - 1.5) => [...Array(6).keys()].map((i) => { const a = Math.PI / 180 * (60 * i - 30); return `${(x + s * Math.cos(a)).toFixed(1)},${(y + s * Math.sin(a)).toFixed(1)}`; }).join(' ');
    const COL = [{ fill: '#fbf3df', stroke: '#b9a27a', ink: '#3a2f1e' }, { fill: '#2b2f36', stroke: '#111', ink: '#f2f2f2' }];

    const targetsNow = () => {
      if (!sel || !human()) return [];
      if (sel.bug) return placeTargets(d, d.turn);
      return moveTargets(d, sel.from);
    };

    const svg = () => {
      const tg = targetsNow();
      const keys = [...new Set([...Object.keys(d.cells), ...tg])];
      if (!keys.length) keys.push('0,0');
      const pts = keys.map(px);
      const minX = Math.min(...pts.map((p) => p[0])) - SZ * 1.6; const maxX = Math.max(...pts.map((p) => p[0])) + SZ * 1.6;
      const minY = Math.min(...pts.map((p) => p[1])) - SZ * 1.6; const maxY = Math.max(...pts.map((p) => p[1])) + SZ * 1.6;
      const W = Math.max(maxX - minX, SZ * 8); const H = Math.max(maxY - minY, SZ * 6);
      const cx = (minX + maxX) / 2; const cy = (minY + maxY) / 2;
      const parts = [];
      const s = d.turn;
      const canPick = human() && d.hand[s].Q === 0 && !(d.turns[s] === 3 && d.hand[s].Q > 0);
      for (const k of Object.keys(d.cells)) {
        const [x, y] = px(k);
        const t = top(d.cells, k); const o = Number(t[0]); const c = COL[o];
        const h = d.cells[k].length;
        const mine = canPick && o === s;
        const isSel = sel && sel.from === k;
        const last = d.last && (d.last.to === k);
        parts.push(`<g class="hx-pc ${mine ? 'mine' : ''} ${isSel ? 'sel' : ''} ${last ? 'last' : ''}" data-k="${k}">
          ${h > 1 ? `<polygon points="${hexPts(x + 3, y + 3)}" fill="${COL[Number(d.cells[k][h - 2][0])].fill}" stroke="${COL[Number(d.cells[k][h - 2][0])].stroke}" stroke-width="2"/>` : ''}
          <polygon points="${hexPts(x, y)}" fill="${c.fill}" stroke="${isSel ? '#e0a516' : c.stroke}" stroke-width="${isSel ? 4 : 2}"/>
          ${artSvg(`hx-${t[1]}`, x, y + 1, SZ * 1.15)}
          ${t[1] === 'Q' ? `<circle cx="${x}" cy="${y - SZ * 0.62}" r="3.5" fill="${o === 0 ? '#d9402b' : '#e0a516'}"/>` : ''}
          ${h > 1 ? `<text x="${x + SZ * 0.55}" y="${y - SZ * 0.35}" class="hx-h" fill="${c.ink}">${h}</text>` : ''}
        </g>`);
      }
      for (const k of tg) {
        const [x, y] = px(k);
        parts.push(`<g class="hx-tg" data-t="${k}"><polygon points="${hexPts(x, y)}"/><circle cx="${x}" cy="${y}" r="5"/></g>`);
      }
      return `<svg class="hx-svg" viewBox="${(cx - W / 2).toFixed(1)} ${(cy - H / 2).toFixed(1)} ${W.toFixed(1)} ${H.toFixed(1)}">${parts.join('')}</svg>`;
    };

    const handHtml = (s, active) => {
      const mustQueen = d.turns[s] === 3 && d.hand[s].Q > 0;
      return `<div class="hx-hand ${active ? 'active' : ''}">${ORDER.map((b) => {
        const n = d.hand[s][b];
        const can = active && n > 0 && (!mustQueen || b === 'Q') && !(d.turns[s] === 0 && b === 'Q');
        return `<button class="hx-hb ${sel && sel.bug === b && active ? 'sel' : ''} p${s}" data-bug="${b}" ${can ? '' : 'disabled'} title="${BUGS[b].name}: ${BUGS[b].move}"><span>${art(`hx-${b}`, 'art-md')}</span><small>${BUGS[b].name} ${n}</small></button>`;
      }).join('')}</div>`;
    };

    const draw = () => {
      const s = d.turn;
      const h = human();
      const mustQueen = h && d.turns[s] === 3 && d.hand[s].Q > 0;
      const status = d.winner === 'draw' ? '무승부' : d.winner != null ? `${nm(d.winner)} 승리!` : `${nm(s)} 차례 (${s === 0 ? '흰색' : '검은색'})${busy ? ' (생각 중…)' : ''}`;
      root.innerHTML = `<section class="card hx-wrap">
        <div class="omok-players">${[0, 1].map((k) => `<span class="${!over() && s === k ? 'turn' : ''}"><i class="wg-dot" style="--pc:${COL[k].fill};box-shadow:0 0 0 1.5px ${COL[k].stroke}"></i>${nm(k)} <small class="muted">여왕 주변 ${surrounded(d.cells, k)}/6</small></span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${status}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="hx-layout"><div class="hx-boardwrap">${svg()}</div>
        <div class="hx-side">
          <div class="muted hx-lbl">${nm(1 - s)}의 손</div>${handHtml(1 - s, false)}
          <div class="hx-lbl"><b>${nm(s)}</b>의 손</div>${handHtml(s, h)}
          ${h ? `<p class="center muted hx-help">${mustQueen ? '이번 차례에는 반드시 여왕벌을 놓아야 해요' : sel ? (sel.bug ? `${BUGS[sel.bug].name}을 놓을 칸(점)을 누르세요` : `${BUGS[top(d.cells, sel.from)[1]].name}: ${BUGS[top(d.cells, sel.from)[1]].move}. 갈 칸을 누르세요`) : d.hand[s].Q > 0 ? '손에서 놓을 조각을 고르세요 (여왕벌을 놓아야 조각을 움직일 수 있어요)' : '손의 조각을 고르거나, 판 위 내 조각을 눌러 움직이세요'}</p>` : ''}
          ${sel && h && !targetsNow().length ? '<p class="center quiz-msg no">갈 수 있는 칸이 없어요 (덩어리가 끊기거나 틈이 좁아요)</p>' : ''}
          <p class="quiz-msg ok">${esc(msg)}</p>
          ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
          ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
        </div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (b?.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (!human()) return;
      const s = d.turn;
      if (b?.dataset.act === 'resign') {
        const humans = [0, 1].filter((k) => !isCpu(players[k]));
        const me = humans.length === 1 ? humans[0] : s;
        if (!confirm(`${players[me].name}님이 기권할까요?`)) return;
        d.winner = 1 - me; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      if (b?.dataset.bug) { const bug = b.dataset.bug; sel = sel && sel.bug === bug ? null : { bug }; return draw(); }
      const t = e.target.closest('[data-t]');
      if (t && sel) {
        const to = t.dataset.t;
        const m = sel.bug ? { type: 'place', bug: sel.bug, to } : { type: 'move', from: sel.from, to };
        sel = null; doMove(s, m); return commit();
      }
      const pc = e.target.closest('[data-k]');
      if (pc) {
        const k = pc.dataset.k;
        if (owner(d.cells, k) !== s || d.hand[s].Q > 0) { sel = null; return draw(); }
        sel = sel && sel.from === k ? null : { from: k }; return draw();
      }
    };
    // 시작할 때 둘 곳이 없으면 넘김
    if (!over() && !isCpu(players[d.turn]) && !allMoves(d, d.turn).length) { nextTurn(); ctx.save(); }
    draw();
    maybeCpu();
  },
};
