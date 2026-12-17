// 카드 넘기기 장기: 5×5 판에서 대장 1개와 졸 4개로, 쓴 행마 카드를 상대에게 넘겨주며 겨루는 1:1 게임 (오니타마와 비슷한 방식, 카드는 직접 만든 12종)
//  카드 5장 중 2장씩 갖고 1장은 가운데 대기. 내 카드 1장으로 말 하나를 움직이면 그 카드는 대기 자리로 가고, 대기 카드를 가져옴
//  상대 대장을 잡거나, 내 대장이 상대 대장의 시작 칸에 들어가면 승리. 움직일 수 있는 수가 없으면 카드 1장을 대기 카드와 바꾸고 넘김
//  같은 판·같은 카드 배치가 3번 나오면 무승부. 정보가 모두 공개라 한 기기로 번갈아 둠, 1명이면 컴퓨터와
// session.data = { cards:[[id,id],[id,id]], side:id, pieces:[{ p, m, i }], turn, winner, draw, seen:{ 키: 횟수 }, last, log }
import { art } from '../art.js?v=202612171703';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES, levelField } from './cpu.js?v=202612171703';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const N = 5;
// 행마: [dx, dy], dy 가 음수면 "상대 쪽(앞)". 카드를 쓰는 사람 기준이라, 넘겨받은 사람에게는 저절로 방향이 뒤집힘
export const CARDS = [
  { id: 'arrow', name: '화살', moves: [[0, -2], [0, 1]] },
  { id: 'butterfly', name: '나비', moves: [[-1, -1], [1, -1], [0, 1]] },
  { id: 'stairL', name: '왼 계단', moves: [[-1, 0], [1, -1]] },
  { id: 'stairR', name: '오른 계단', moves: [[1, 0], [-1, -1]] },
  { id: 'wave', name: '파도', moves: [[-2, 0], [2, 0], [0, -1]] },
  { id: 'cloud', name: '구름', moves: [[-1, 0], [1, 0], [0, 1]] },
  { id: 'boltL', name: '왼 번개', moves: [[-1, -2], [1, 1]] },
  { id: 'boltR', name: '오른 번개', moves: [[1, -2], [-1, 1]] },
  { id: 'swirl', name: '소용돌이', moves: [[-1, -1], [1, 1], [0, -1]] },
  { id: 'seesaw', name: '시소', moves: [[-1, 1], [1, 1], [0, -1]] },
  { id: 'hook', name: '갈고리', moves: [[0, -1], [1, 0], [-1, 1]] },
  { id: 'step', name: '한 걸음', moves: [[0, -1], [0, 1], [-1, 0]] },
];
const cardOf = (id) => CARDS.find((c) => c.id === id);
const xy = (i) => [i % N, Math.floor(i / N)];
const TEMPLE = [2 + 4 * N, 2]; // 자리 0(아래) 대장 시작 칸, 자리 1(위)
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 자리 p 가 카드 id 로 둘 수 있는 수
export function movesFor(pieces, p, id) {
  const out = [];
  const sgn = p === 0 ? 1 : -1; // 자리 1은 앞이 아래쪽
  for (const pc of pieces) {
    if (pc.p !== p) continue;
    const [x, y] = xy(pc.i);
    for (const [dx, dy] of cardOf(id).moves) {
      const nx = x + dx * sgn; const ny = y + dy * sgn;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const to = ny * N + nx;
      if (pieces.some((q) => q.i === to && q.p === p)) continue;
      out.push({ from: pc.i, to, card: id });
    }
  }
  return out;
}
const allMoves = (st) => st.cards[st.turn].flatMap((id) => movesFor(st.pieces, st.turn, id));
// 한 수 적용한 새 상태 (컴퓨터 탐색용, 원본은 그대로)
function apply(st, mv) {
  const p = st.turn;
  const pieces = st.pieces.filter((q) => q.i !== mv.to || q.p === p).map((q) => (q.i === mv.from && q.p === p ? { ...q, i: mv.to } : q));
  const captured = st.pieces.find((q) => q.i === mv.to && q.p !== p);
  const cards = st.cards.map((c) => c.slice());
  cards[p] = cards[p].map((c) => (c === mv.card ? st.side : c));
  const moved = pieces.find((q) => q.i === mv.to && q.p === p);
  const winner = captured?.m || (moved.m && mv.to === TEMPLE[1 - p]) ? p : null;
  return { pieces, cards, side: mv.card, turn: 1 - p, winner };
}
const key = (st) => `${st.turn}|${st.pieces.map((q) => `${q.p}${q.m ? 'M' : 's'}${q.i}`).sort().join(',')}|${st.cards.map((c) => c.slice().sort().join('+')).join('/')}|${st.side}`;

// 평가: 말 수, 대장의 안전, 대장이 상대 시작 칸에 가까운 정도
function evalFor(st, me) {
  if (st.winner != null) return st.winner === me ? 10000 : -10000;
  let v = 0;
  for (const q of st.pieces) {
    const s = q.p === me ? 1 : -1;
    v += s * (q.m ? 0 : 10);
    if (q.m) { const [x, y] = xy(q.i); const [tx, ty] = xy(TEMPLE[1 - q.p]); v += s * (8 - Math.abs(x - tx) - Math.abs(y - ty)) * 0.6; }
    else { const [x] = xy(q.i); v += s * (2 - Math.abs(x - 2)) * 0.3; }
  }
  return v;
}
function search(st, depth, me, alpha, beta) {
  if (st.winner != null || depth === 0) return evalFor(st, me);
  let ms = allMoves(st);
  if (!ms.length) { // 못 움직이면 카드만 바꿈
    const pass = { ...st, turn: 1 - st.turn };
    return search(pass, depth - 1, me, alpha, beta);
  }
  if (st.turn === me) {
    let best = -Infinity;
    for (const m of ms) { best = Math.max(best, search(apply(st, m), depth - 1, me, alpha, beta)); alpha = Math.max(alpha, best); if (alpha >= beta) break; }
    return best;
  }
  let best = Infinity;
  for (const m of ms) { best = Math.min(best, search(apply(st, m), depth - 1, me, alpha, beta)); beta = Math.min(beta, best); if (alpha >= beta) break; }
  return best;
}
function cpuMove(st, level) {
  const ms = allMoves(st);
  if (!ms.length) return null;
  if (level === 0) { const win = ms.find((m) => apply(st, m).winner === st.turn); return win || ms[Math.floor(Math.random() * ms.length)]; }
  const depth = level === 1 ? 2 : 3;
  let best = null;
  for (const m of shuffle(ms.slice())) {
    const v = search(apply(st, m), depth - 1, st.turn, -Infinity, Infinity) + Math.random() * (level === 1 ? 2 : 0.1);
    if (!best || v > best.v) best = { ...m, v };
  }
  return best;
}

export function cardDiagram(id, flip = false) {
  const set = new Set(cardOf(id).moves.map(([dx, dy]) => `${flip ? -dx : dx},${flip ? -dy : dy}`));
  let h = '';
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) h += `<i class="${!x && !y ? 'me' : set.has(`${x},${y}`) ? 'go' : ''}"></i>`;
  return `<span class="cj-dia">${h}</span>`;
}

export default {
  id: 'cardpass',
  name: '카드 넘기기 장기',
  like: '오니타마',
  guide: {
    players: '1~2명 (1명이면 컴퓨터와)', time: '10분',
    intro: '쓴 행마 카드가 상대에게 넘어가는 작은 장기예요. 지금 좋은 카드를 쓰면 곧 상대가 그 카드를 쓰게 되니, 카드가 도는 흐름까지 읽어야 해요.',
    rules: [
      '5×5 판에서 각자 대장(가운데) 1개와 졸 4개로 시작해요.',
      '카드 12종 중 5장을 뽑아 각자 2장씩 갖고, 1장은 가운데 대기 자리에 둬요. 모든 카드가 공개돼요.',
      '내 차례에 내 카드 1장을 골라 그 카드에 그려진 칸 중 하나로 내 말 1개를 움직여요. 상대 말이 있는 칸으로 가면 잡아요.',
      '쓴 카드는 대기 자리로 가고, 원래 대기 카드는 내가 가져와요. 다음 차례에 상대가 그 카드를 가져가게 돼요.',
      '카드 그림은 쓰는 사람 기준이에요. 위쪽이 상대 쪽(앞)이라, 상대에게 넘어가면 방향이 저절로 뒤집혀요.',
      '상대 대장을 잡거나, 내 대장이 상대 대장의 시작 칸에 들어가면 이겨요.',
      '내 카드 2장으로 움직일 수 있는 수가 하나도 없으면, 카드 1장을 골라 대기 카드와 바꾸고 차례를 넘겨요.',
      '같은 판과 같은 카드 배치가 3번 나오면 무승부예요.',
    ],
    scoring: ['승·패·무승부로 전적에 남아요.'],
    tips: [
      '대기 자리 카드는 다음에 상대가 받을 수도 있는 카드예요. 상대가 그 카드로 무엇을 할 수 있는지 미리 보세요.',
      '대장은 가장 중요한 말이지만, 상대 시작 칸으로 뛰어드는 공격수도 돼요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르면 먼저 고른 사람이 아래쪽(빨강)이에요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [levelField()],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대국',

  initData() {
    const deck = shuffle(CARDS.map((c) => c.id)).slice(0, 5);
    const pieces = [];
    for (let x = 0; x < N; x++) { pieces.push({ p: 0, m: x === 2, i: 4 * N + x }); pieces.push({ p: 1, m: x === 2, i: x }); }
    return { cards: [[deck[0], deck[1]], [deck[2], deck[3]]], side: deck[4], pieces, turn: Math.random() < 0.5 ? 0 : 1, winner: null, draw: false, seen: {}, last: null, moves: 0 };
  },
  computeTotals(session) { const d = session.data; return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1)); },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null && !session.data.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    let selCard = null; let selFrom = null;
    let busy = false; let msg = '';
    const over = () => d.winner != null || d.draw || session.status === 'finished';

    const play = (mv) => {
      const p = d.turn;
      const cap = d.pieces.some((q) => q.i === mv.to && q.p !== p);
      const nx = apply(d, mv);
      Object.assign(d, { pieces: nx.pieces, cards: nx.cards, side: nx.side, turn: nx.turn });
      if (nx.winner != null) d.winner = nx.winner;
      d.last = [mv.from, mv.to]; d.moves++;
      msg = `${players[p].name}: ${cardOf(mv.card).name}${cap ? ' · 잡음!' : ''}`;
      repeatCheck();
    };
    const swap = (p, id) => {
      d.cards[p] = d.cards[p].map((c) => (c === id ? d.side : c)); d.side = id; d.turn = 1 - p;
      msg = `${players[p].name}: 둘 곳이 없어 ${cardOf(id).name} 카드를 바꾸고 넘김`;
      repeatCheck();
    };
    const repeatCheck = () => {
      if (d.winner != null) return;
      const k = key(d); d.seen[k] = (d.seen[k] || 0) + 1;
      if (d.seen[k] >= 3) { d.draw = true; msg = '같은 상황이 3번 나와 무승부'; }
    };
    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1300); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || d.turn !== cpuSeat) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const mv = cpuMove(d, level);
        if (mv) play(mv); else swap(cpuSeat, d.cards[cpuSeat][0]);
        commit();
      }, 450 + Math.random() * 350);
    };

    const handHtml = (p) => {
      const mine = !over() && d.turn === p && p !== cpuSeat && !busy;
      return `<div class="cj-hand ${d.turn === p && !over() ? 'turn' : ''}"><div class="cj-who"><span class="cj-dot p${p}"></span><b>${esc(players[p].name)}</b></div>
        <div class="cj-cards">${d.cards[p].map((id) => `<button class="cp2-card ${selCard === id && d.turn === p ? 'sel' : ''}" data-card="${id}" ${mine ? '' : 'disabled'}><span class="cj-card"><b>${cardOf(id).name}</b>${cardDiagram(id, p === 1)}</span></button>`).join('')}</div></div>`;
    };
    const boardHtml = () => {
      const p = d.turn;
      const human = !over() && p !== cpuSeat && !busy;
      const ms = human ? allMoves(d) : [];
      const tg = ms.filter((m) => m.from === selFrom && (!selCard || m.card === selCard)).map((m) => m.to);
      return `<div class="cj-board cp2-board">${[...Array(N * N).keys()].map((i) => {
        const pc = d.pieces.find((q) => q.i === i);
        const can = human && ((pc && pc.p === p && ms.some((m) => m.from === i)) || tg.includes(i));
        const t = TEMPLE.indexOf(i);
        return `<button class="cj-sq ${tg.includes(i) ? 'tgt' : ''} ${selFrom === i ? 'sel' : ''} ${d.last?.includes(i) ? 'last' : ''} ${t >= 0 ? `home h${t}` : ''}" data-i="${i}" ${can ? '' : 'disabled'}>${pc ? `<span class="cj-pc p${pc.p} ${pc.m ? 'king' : ''}">${art(`pc-${pc.m ? 'k' : 'p'}${pc.p}`, 'cj-pc-art')}</span>` : ''}</button>`;
      }).join('')}</div>`;
    };
    const draw = () => {
      const p = d.turn;
      const noMove = !over() && p !== cpuSeat && !allMoves(d).length;
      root.innerHTML = `<section class="card cj-card-wrap">
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 승리!` : d.draw ? '무승부' : `${d.moves + 1}수 · ${esc(players[p].name)} 차례${busy ? ' (생각 중…)' : ''}`}${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="cj-layout">
          <div class="cj-opp">${handHtml(1)}</div><div class="cj-main">${boardHtml()}</div><div class="cj-me">${handHtml(0)}</div>
          <div class="cj-side">
            <div class="cp2-side"><span class="muted">대기 카드 · 이번에 카드를 쓰면 ${esc(players[p].name)}님이 가져가요</span><span class="cj-card"><b>${cardOf(d.side).name}</b>${cardDiagram(d.side, p === 1)}</span></div>
            <p class="quiz-msg ok">${esc(msg)}</p>
            ${noMove ? `<p class="center">둘 수 있는 수가 없어요. 대기 카드와 바꿀 카드를 고르세요.</p><div class="chess-actions">${d.cards[p].map((id) => `<button class="btn small" data-swap="${id}">${cardOf(id).name} 바꾸기</button>`).join('')}</div>` : ''}
            ${!over() && !noMove && p !== cpuSeat ? `<p class="center muted">${selFrom == null ? '움직일 말을 누르세요 (카드를 먼저 골라도 돼요)' : '갈 칸을 누르세요'}</p>` : ''}
            ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
            ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
          </div>
        </div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy || d.turn === cpuSeat) return;
      const p = d.turn;
      if (act === 'resign') { const me = cpuSeat >= 0 ? 1 - cpuSeat : p; if (!confirm(`${players[me].name}님이 기권할까요?`)) return; d.winner = 1 - me; ctx.save(); draw(); return ctx.finish({ ask: false }); }
      if (b.dataset.swap) { swap(p, b.dataset.swap); return commit(); }
      if (b.dataset.card) { selCard = selCard === b.dataset.card ? null : b.dataset.card; return draw(); }
      if (b.dataset.i == null) return;
      const i = Number(b.dataset.i);
      const pc = d.pieces.find((q) => q.i === i && q.p === p);
      if (pc) { selFrom = i; return draw(); }
      if (selFrom == null) return;
      const ms = allMoves(d).filter((m) => m.from === selFrom && m.to === i && (!selCard || m.card === selCard));
      if (!ms.length) return;
      if (ms.length > 1 && !selCard) { msg = '두 카드 모두 그 칸으로 갈 수 있어요. 쓸 카드를 먼저 고르세요'; return draw(); }
      play(ms[0]); selCard = null; selFrom = null; commit();
    };
    draw();
    maybeCpu();
  },
};
