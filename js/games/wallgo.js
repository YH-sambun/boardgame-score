// 벽 땅따먹기: 7×7 판에서 말을 움직이고 그 옆에 벽을 세워, 내 말이 있는 구역을 가장 넓게 만드는 영역 싸움 (2~3명)
//  네모 말: 한 방향으로 곧게 1~2칸. 동그라미 말: 1칸, 또는 1칸 간 뒤 90도 꺾어 1칸. 제자리는 안 됨, 말·벽은 못 지나감
//  움직인 말의 네 변 중 빈 곳 하나에 반드시 벽을 세움(판 테두리·이미 있는 벽 제외)
//  모든 구역에 한 사람의 말만 남으면(또는 아무도 못 움직이면) 끝. 내 말이 있는 구역의 칸 수 합이 점수, 같으면 가장 큰 구역이 넓은 사람
//  2명: 각자 동그라미 2개(고정 자리) + 네모 2개(1→2→2→1 순으로 놓기). 3명: 각자 네모 1개 + 동그라미 1개(1→2→3→3→2→1)
//  1 방식(settings.ver = 1): 말은 한 종류(t:'m'), 상하좌우 0~2칸(곧게·한 번 꺾기, 되돌아오기 안 됨, 제자리도 됨). 동점은 칸 수로만 (ver)
// session.data = { n, pieces:[{ p, t:'s'|'c', i }], hw:'세로 방향 칸 사이 벽(6×7)', vw:'가로 방향 칸 사이 벽(7×6)', setup:[{ p, t }], turn, moved, phase:'setup'|'move'|'wall'|'over', scores, log }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612171658';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const N = 7;
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 위 오른쪽 아래 왼쪽
const SIDE_NAMES = ['위', '오른쪽', '아래', '왼쪽'];
export const PCOL = ['#d8342c', '#2453b8', '#2f8a4c'];
const xy = (i) => [i % N, Math.floor(i / N)];

// 칸 i 의 방향 k 쪽에 벽이 있는지 (판 밖이면 true)
export function wallAt(d, i, k) {
  const [x, y] = xy(i);
  if (k === 0) return y === 0 || d.hw[(y - 1) * N + x] === '1';
  if (k === 2) return y === N - 1 || d.hw[y * N + x] === '1';
  if (k === 3) return x === 0 || d.vw[y * (N - 1) + x - 1] === '1';
  return x === N - 1 || d.vw[y * (N - 1) + x] === '1';
}
function setWall(d, i, k) {
  const [x, y] = xy(i);
  const put = (key, idx) => { const a = d[key].split(''); a[idx] = '1'; d[key] = a.join(''); };
  if (k === 0) put('hw', (y - 1) * N + x); else if (k === 2) put('hw', y * N + x);
  else if (k === 3) put('vw', y * (N - 1) + x - 1); else put('vw', y * (N - 1) + x);
}
const step = (i, k) => { const [x, y] = xy(i); return (y + DIRS[k][1]) * N + x + DIRS[k][0]; };
const occupied = (d, i) => d.pieces.some((p) => p.i === i);
const canStep = (d, i, k) => !wallAt(d, i, k) && !occupied(d, step(i, k));

// 말 하나가 갈 수 있는 칸들
export function movesOf(d, pc) {
  const out = new Set();
  if (pc.t === 'm') {
    // 1 방식: 0~2칸, 곧게든 꺾어서든. 제자리는 벽 세울 곳이 있을 때만
    if (openSides(d, pc.i).length) out.add(pc.i);
    for (let k = 0; k < 4; k++) {
      if (!canStep(d, pc.i, k)) continue;
      const a = step(pc.i, k); out.add(a);
      for (let k2 = 0; k2 < 4; k2++) if (k2 !== (k + 2) % 4 && canStep(d, a, k2)) out.add(step(a, k2));
    }
    return [...out];
  }
  for (let k = 0; k < 4; k++) {
    if (!canStep(d, pc.i, k)) continue;
    const a = step(pc.i, k);
    out.add(a);
    if (pc.t === 's') { if (canStep(d, a, k)) out.add(step(a, k)); }
    else for (const k2 of [(k + 1) % 4, (k + 3) % 4]) if (canStep(d, a, k2)) out.add(step(a, k2));
  }
  return [...out];
}
const openSides = (d, i) => [0, 1, 2, 3].filter((k) => !wallAt(d, i, k));

// 벽으로 나뉜 구역들: [{ cells:[칸], owners:Set(자리) }]
export function regions(d) {
  const reg = new Int16Array(N * N).fill(-1);
  const out = [];
  for (let s = 0; s < N * N; s++) {
    if (reg[s] >= 0) continue;
    const cells = []; const st = [s]; reg[s] = out.length;
    while (st.length) { const i = st.pop(); cells.push(i); for (let k = 0; k < 4; k++) if (!wallAt(d, i, k)) { const j = step(i, k); if (reg[j] < 0) { reg[j] = out.length; st.push(j); } } }
    out.push({ cells, owners: new Set(d.pieces.filter((p) => cells.includes(p.i)).map((p) => p.p)) });
  }
  return out;
}
export function scoresOf(d) {
  const rs = regions(d);
  return Array.from({ length: d.n }, (_, p) => {
    const mine = rs.filter((r) => r.owners.has(p) && r.owners.size === 1);
    return { total: mine.reduce((a, r) => a + r.cells.length, 0), best: d.ver === 1 ? 0 : Math.max(0, ...mine.map((r) => r.cells.length)) };
  });
}
const separated = (d) => regions(d).every((r) => r.owners.size <= 1);
const canMove = (d, p) => d.pieces.some((pc) => pc.p === p && movesOf(d, pc).length);

// 컴퓨터 평가: 내 말에 더 가까운 칸 수 − 다른 사람 중 최고 (벽을 넘지 않는 거리)
function voronoi(d, me) {
  const dist = d.pieces.map((pc) => { const ds = new Int16Array(N * N).fill(99); ds[pc.i] = 0; const q = [pc.i]; for (let h = 0; h < q.length; h++) { const i = q[h]; for (let k = 0; k < 4; k++) if (!wallAt(d, i, k)) { const j = step(i, k); if (ds[j] > ds[i] + 1) { ds[j] = ds[i] + 1; q.push(j); } } } return ds; });
  const sc = Array(d.n).fill(0);
  for (let c = 0; c < N * N; c++) {
    let best = 99; let who = new Set();
    d.pieces.forEach((pc, k) => { if (dist[k][c] < best) { best = dist[k][c]; who = new Set([pc.p]); } else if (dist[k][c] === best) who.add(pc.p); });
    if (best < 99 && who.size === 1) sc[[...who][0]] += 1;
  }
  return sc[me] - Math.max(...sc.filter((_, p) => p !== me));
}
function cpuTurn(d, me, level) {
  const opts = [];
  for (const pc of d.pieces.filter((x) => x.p === me)) {
    for (const to of movesOf(d, pc)) {
      const from = pc.i; pc.i = to;
      for (const k of openSides(d, to)) {
        if (level === 0) opts.push({ pc, to, k, v: Math.random() });
        else {
          const save = [d.hw, d.vw]; setWall(d, to, k);
          opts.push({ pc, to, k, v: voronoi(d, me) + Math.random() * (level === 2 ? 0.3 : 2.5) });
          [d.hw, d.vw] = save;
        }
      }
      if (!openSides(d, to).length) opts.push({ pc, to, k: -1, v: level === 0 ? Math.random() : voronoi(d, me) });
      pc.i = from;
    }
  }
  return opts.sort((a, b) => b.v - a.v)[0] || null;
}

export default {
  id: 'wallgo',
  name: '벽 땅따먹기',
  guide: {
    players: '2~3명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '7×7 판에서 말을 움직이고 바로 옆에 벽을 세워, 내 말이 있는 구역을 가장 넓게 차지하는 영역 싸움이에요. 새 게임 화면에서 1 방식(모든 말이 같은 규칙)과 2 방식(네모·동그라미 말)을 고를 수 있어요.',
    rules: [
      '말은 두 종류예요. 네모 말은 한 방향으로 곧게 1~2칸, 동그라미 말은 1칸 또는 1칸 간 뒤 90도 꺾어 1칸 움직여요.',
      '반드시 1칸 이상 움직여야 해요. 다른 말이 있는 칸은 지나가거나 멈출 수 없고, 벽도 넘을 수 없어요.',
      '움직인 뒤 방금 움직인 말의 위·아래·왼쪽·오른쪽 변 중 빈 곳 하나에 꼭 벽을 세워요. 판 테두리나 이미 벽이 있는 곳은 안 돼요.',
      '2명이면 각자 동그라미 말 2개는 정해진 자리에서 시작하고, 네모 말 2개는 1→2→2→1 순서로 빈칸에 놓아요.',
      '3명이면 각자 네모 말 1개, 동그라미 말 1개를 1→2→3→3→2→1 순서로 놓아요(처음 한 바퀴는 네모, 다음 한 바퀴는 동그라미).',
      '모든 구역에 한 사람의 말만 남게 되면(또는 아무도 움직일 수 없으면) 바로 끝나요.',
      '내 말이 하나라도 있는 구역의 칸 수를 모두 더한 값이 점수예요. 같으면 가장 큰 구역 하나가 더 넓은 사람이 이겨요.',
      '1 방식: 말은 한 종류이고 상하좌우로 0~2칸 움직여요. 2칸은 곧게 가거나 한 번 90도 꺾을 수 있고, 지나온 칸으로 되돌아올 수는 없어요. 제자리에서 벽만 세워도 돼요. 동점이면 칸 수로만 비교해 공동 1등이에요. 말을 놓는 순서는 2 방식과 같아요.',
    ],
    scoring: ['영역 칸 수가 점수로 전적에 남아요.'],
    tips: [
      '상대 말 사이를 지나는 벽을 세우면 상대 구역을 잘게 쪼갤 수 있어요.',
      '내 말 두 개가 같은 넓은 구역에 있으면 든든해요. 한 말이 갇히면 그 구역만큼만 점수가 돼요.',
      '동그라미 말은 꺾어서 좁은 틈으로 빠져나갈 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 3,
  pickHint: '2~3명을 고르세요. 누른 순서가 차례예요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'ver', label: '방식', default: 2, options: [{ value: 2, label: '2 방식 (네모·동그라미 말)' }, { value: 1, label: '1 방식 (모든 말 0~2칸)' }] },
    { key: 'cpus', label: '컴퓨터 인원', default: 1, show: ({ count }) => count === 1, options: [1, 2].map((v) => ({ value: v, label: `${v}명 (${v + 1}인전)` })) },
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps, settings) { return ps.length === 1 ? [...ps, ...cpuPlayers(Number(settings?.cpus ?? 1))] : ps; },
  roundLabel: '대국',

  initData(players, settings) {
    const n = players.length;
    const ver = Number(settings?.ver ?? 2) === 1 ? 1 : 2;
    const T = (t) => (ver === 1 ? 'm' : t);
    const pieces = n === 2 ? [{ p: 0, t: T('c'), i: 1 * N + 1 }, { p: 0, t: T('c'), i: 5 * N + 5 }, { p: 1, t: T('c'), i: 1 * N + 5 }, { p: 1, t: T('c'), i: 5 * N + 1 }] : [];
    const setup = n === 2 ? [0, 1, 1, 0].map((p) => ({ p, t: T('s') })) : [...[0, 1, 2].map((p) => ({ p, t: T('s') })), ...[2, 1, 0].map((p) => ({ p, t: T('c') }))];
    return { n, ver, pieces, hw: '0'.repeat((N - 1) * N), vw: '0'.repeat(N * (N - 1)), setup, turn: 0, moved: null, phase: 'setup', scores: null, log: [] };
  },
  computeTotals(session) {
    const d = session.data;
    if (d.phase !== 'over') return Array(session.players.length).fill(0);
    return scoresOf(d).map((s) => s.total + s.best / 100);
  },
  totalLabel(t) { return `${Math.floor(t)}칸`; },
  incompleteCount(session) { return session.data.phase === 'over' ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    let sel = null; // 고른 말 번호
    let busy = false;
    let msg = '';
    const over = () => d.phase === 'over' || session.status === 'finished';
    const actor = () => (d.phase === 'setup' ? d.setup[0]?.p : d.phase === 'over' ? null : d.turn);

    const endIfDone = () => {
      if (separated(d) || ![...Array(d.n).keys()].some((p) => canMove(d, p))) { d.phase = 'over'; d.scores = scoresOf(d); return true; }
      return false;
    };
    const nextTurn = () => {
      d.moved = null;
      if (endIfDone()) return;
      for (let k = 1; k <= d.n; k++) { const p = (d.turn + k) % d.n; if (canMove(d, p)) { d.turn = p; d.phase = 'move'; return; } }
      d.phase = 'over'; d.scores = scoresOf(d);
    };
    const doMove = (pc, to) => {
      pc.i = to; d.moved = d.pieces.indexOf(pc);
      if (!openSides(d, to).length) { msg = `${players[pc.p].name}: 벽을 세울 곳이 없어 그대로 넘어가요`; return nextTurn(); }
      d.phase = 'wall';
    };
    const doWall = (k) => {
      const pc = d.pieces[d.moved];
      setWall(d, pc.i, k);
      msg = `${players[pc.p].name}: ${SIDE_NAMES[k]}에 벽`;
      nextTurn();
    };
    const doPlace = (i) => {
      const s = d.setup.shift();
      d.pieces.push({ p: s.p, t: s.t, i });
      if (!d.setup.length) { d.phase = 'move'; d.turn = 0; if (!canMove(d, 0)) nextTurn(); }
    };

    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1500); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      const p = actor();
      if (p == null || !isCpu(players[p]) || busy || over()) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        if (d.phase === 'setup') {
          const empty = [...Array(N * N).keys()].filter((i) => !occupied(d, i));
          const mid = (i) => { const [x, y] = xy(i); return Math.abs(x - 3) + Math.abs(y - 3); };
          const pick = level === 0 ? empty[Math.floor(Math.random() * empty.length)] : empty.sort((a, b) => mid(a) - mid(b) + (Math.random() - 0.5) * 3)[0];
          doPlace(pick);
        } else {
          const mv = cpuTurn(d, p, level);
          if (!mv) nextTurn();
          else { mv.pc.i = mv.to; d.moved = d.pieces.indexOf(mv.pc); if (mv.k >= 0) doWall(mv.k); else nextTurn(); }
        }
        commit();
      }, 550 + Math.random() * 350);
    };

    const boardHtml = () => {
      const p = actor();
      const human = p != null && !isCpu(players[p]) && !busy;
      const targets = d.phase === 'move' && sel != null ? movesOf(d, d.pieces[sel]) : [];
      const owner = new Map();
      if (over()) for (const r of regions(d)) if (r.owners.size === 1) for (const c of r.cells) owner.set(c, [...r.owners][0]);
      const movedPc = d.phase === 'wall' ? d.pieces[d.moved] : null;
      return `<div class="wg-board">${[...Array(N * N).keys()].map((i) => {
        const pc = d.pieces.find((x) => x.i === i);
        const idx = pc ? d.pieces.indexOf(pc) : -1;
        const walls = [0, 1, 2, 3].map((k) => (wallAt(d, i, k) && !(k === 0 && i < N) && !(k === 2 && i >= N * (N - 1)) && !(k === 3 && i % N === 0) && !(k === 1 && i % N === N - 1) ? ` w${k}` : '')).join('');
        const tint = owner.has(i) ? `style="--tint:${PCOL[owner.get(i)]}"` : '';
        const clickable = human && ((d.phase === 'setup' && !pc) || (d.phase === 'move' && ((pc && pc.p === p) || targets.includes(i))));
        const wallBtns = movedPc && movedPc.i === i && human ? openSides(d, i).map((k) => `<button class="wg-wb s${k}" data-wall="${k}" aria-label="${SIDE_NAMES[k]}에 벽"></button>`).join('') : '';
        return `<div class="wg-cell${walls} ${owner.has(i) ? 'tinted' : ''} ${targets.includes(i) ? 'tgt' : ''} ${sel === idx && idx >= 0 ? 'sel' : ''}" ${tint}>
          ${clickable ? `<button class="wg-hit" data-cell="${i}" aria-label="칸"></button>` : ''}
          ${pc ? `<span class="wg-pc ${pc.t}" style="--pc:${PCOL[pc.p]}"></span>` : ''}${wallBtns}</div>`;
      }).join('')}</div>`;
    };

    const statusText = () => {
      if (over()) {
        const sc = d.scores || scoresOf(d);
        const top = Math.max(...sc.map((s) => s.total * 100 + s.best));
        const win = sc.map((s, p) => (s.total * 100 + s.best === top ? players[p].name : null)).filter(Boolean);
        return `끝! ${win.map(esc).join(', ')} ${win.length > 1 ? '공동 1등' : '승리'}`;
      }
      const p = actor();
      const what = d.phase === 'setup' ? `${d.setup[0].t === 's' ? '네모 ' : d.setup[0].t === 'c' ? '동그라미 ' : ''}말 놓기` : d.phase === 'wall' ? '벽 세우기' : '말 움직이기';
      return `<i class="wg-dot" style="--pc:${PCOL[p]}"></i>${esc(players[p].name)} · ${what}${busy ? ' (생각 중…)' : ''}`;
    };

    const draw = () => {
      const sc = over() ? d.scores || scoresOf(d) : null;
      const p = actor();
      const human = p != null && !isCpu(players[p]);
      root.innerHTML = `<section class="card wg-card">
        <div class="omok-players">${players.map((pl, k) => `<span class="${p === k ? 'turn' : ''}"><i class="wg-dot" style="--pc:${PCOL[k]}"></i>${esc(pl.name)}${sc ? ` <b>${sc[k].total}칸</b>` : ''}</span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${statusText()}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        ${boardHtml()}
        <p class="quiz-msg ok">${esc(msg)}</p>
        ${!over() && human && d.phase === 'wall' ? `<p class="center muted">말 둘레의 빨간 막대를 누르거나 아래에서 고르세요</p><div class="chess-actions">${openSides(d, d.pieces[d.moved].i).map((k) => `<button class="btn small" data-wall="${k}">${SIDE_NAMES[k]}</button>`).join('')}</div>` : ''}
        ${!over() && human && d.phase === 'move' ? `<p class="center muted">${sel == null ? '움직일 내 말을 누르세요' : d.ver === 1 ? '갈 칸(점 표시)을 누르세요. 말 자리를 다시 누르면 제자리에서 벽만 세워요' : '갈 칸(점 표시)을 누르세요'}</p>` : ''}
        ${!over() && human && d.phase === 'setup' ? '<p class="center muted">빈칸을 눌러 말을 놓으세요</p>' : ''}
        ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
        ${over() ? `<p class="muted center">${players.map((pl, k) => `${esc(pl.name)} ${sc[k].total}칸 (가장 큰 구역 ${sc[k].best})`).join(' · ')}</p>` : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      const p = actor();
      if (p == null || isCpu(players[p])) return;
      if (b.dataset.wall != null && d.phase === 'wall') { doWall(Number(b.dataset.wall)); sel = null; return commit(); }
      if (b.dataset.cell == null) return;
      const i = Number(b.dataset.cell);
      if (d.phase === 'setup') { doPlace(i); return commit(); }
      if (d.phase === 'move') {
        const pc = d.pieces.find((x) => x.i === i);
        if (pc && pc.p === p && d.ver === 1 && sel === d.pieces.indexOf(pc) && movesOf(d, pc).includes(i)) { doMove(pc, i); sel = null; return commit(); }
        if (pc && pc.p === p) { sel = movesOf(d, pc).length ? d.pieces.indexOf(pc) : null; msg = sel == null ? '이 말은 움직일 곳이 없어요' : ''; return draw(); }
        if (sel != null && movesOf(d, d.pieces[sel]).includes(i)) { doMove(d.pieces[sel], i); sel = null; msg = msg || ''; return commit(); }
      }
    };
    draw();
    maybeCpu();
  },
};
