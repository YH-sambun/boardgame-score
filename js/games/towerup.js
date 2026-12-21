// 높이 쌓기: 일꾼 2명을 움직이고 옆 칸에 층을 쌓아, 먼저 3층 위에 올라서면 이기는 2인 게임 (산토리니와 비슷한 방식)
//  이동: 주변 8칸 중 빈칸으로 1칸. 올라갈 때는 1층 차이까지만, 내려갈 때는 얼마든지. 돔(4층) 칸은 못 감
//  건설: 방금 움직인 일꾼의 주변 8칸 중 빈칸에 1층 쌓기 (3층 위에 쌓으면 돔). 움직여서 3층에 오르면 즉시 승리
//  자기 차례에 이동+건설을 할 수 없으면 패배
// session.data = { h:[25칸 높이 0~4], w:[[칸,칸],[칸,칸]] (-1 아직 안 놓음), turn, phase:'setup'|'move'|'build', moved, winner, moves, last:{ from, to, build } }
import { art } from '../art.js?v=202612210753';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612210753';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const N = 5;
const PCOL = ['#d9402b', '#2f6fd6'];
const around = (i) => {
  const x = i % N; const y = Math.floor(i / N); const out = [];
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const a = x + dx; const b = y + dy;
    if (a >= 0 && b >= 0 && a < N && b < N) out.push(b * N + a);
  }
  return out;
};
const occupied = (d, i) => d.w[0].includes(i) || d.w[1].includes(i);

export const moveTargets = (d, from) => around(from).filter((t) => !occupied(d, t) && d.h[t] < 4 && d.h[t] - d.h[from] <= 1);
export const buildTargets = (d, at) => around(at).filter((t) => !occupied(d, t) && d.h[t] < 4);

// 가능한 모든 (일꾼, 이동, 건설)
export function allTurns(d, s) {
  const out = [];
  for (let k = 0; k < 2; k++) {
    const from = d.w[s][k];
    for (const to of moveTargets(d, from)) {
      if (d.h[to] === 3) { out.push({ k, to, build: -1, win: true }); continue; }
      const t = { ...d, w: d.w.map((x) => [...x]) }; t.w[s][k] = to;
      for (const b of buildTargets(t, to)) out.push({ k, to, build: b });
    }
  }
  return out;
}

const applyTurn = (d, s, m) => {
  const nd = { ...d, h: [...d.h], w: d.w.map((x) => [...x]) };
  nd.w[s][m.k] = m.to;
  if (m.build >= 0) nd.h[m.build]++;
  return nd;
};

// 평가: 높이, 한 칸 위로 오를 수 있는 곳, 상대 승리 위협
const evalFor = (d, s) => {
  let v = 0;
  for (const side of [0, 1]) {
    const sg = side === s ? 1 : -1;
    for (const p of d.w[side]) {
      v += sg * d.h[p] * 30;
      for (const t of moveTargets(d, p)) { v += sg * (d.h[t] * 4); if (d.h[t] === 3 && d.h[p] >= 2) v += sg * 120; }
      const x = p % N; const y = Math.floor(p / N);
      v -= sg * (Math.abs(x - 2) + Math.abs(y - 2)) * 2;
    }
  }
  return v;
};

function cpuTurn(d, s, level) {
  const mine = allTurns(d, s);
  if (!mine.length) return null;
  const win = mine.find((m) => m.win); if (win) return win;
  const o = 1 - s;
  const scored = mine.map((m) => {
    const nd = applyTurn(d, s, m);
    const opp = allTurns(nd, o);
    if (!opp.length) return { m, v: 1e6 };
    if (opp.some((x) => x.win)) return { m, v: -1e6 + Math.random() };
    let v = evalFor(nd, s);
    if (level >= 2) {
      // 상대 최선 응수 뒤 평가 (상대 수 일부만)
      let worst = Infinity;
      const sample = opp.length > 60 ? opp.sort(() => Math.random() - 0.5).slice(0, 60) : opp;
      for (const om of sample) { const v2 = evalFor(applyTurn(nd, o, om), s); if (v2 < worst) worst = v2; }
      v = worst;
    }
    return { m, v: v + Math.random() * (level === 0 ? 60 : 3) };
  });
  scored.sort((a, b) => b.v - a.v);
  return scored[0].m;
}

export default {
  id: 'towerup',
  name: '높이 쌓기',
  like: '산토리니',
  guide: {
    players: '2명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '5×5 판에서 일꾼을 움직이고 옆 칸에 층을 쌓아, 내 일꾼을 먼저 3층 위에 올려놓으면 이기는 게임이에요.',
    rules: [
      '처음에 번갈아 일꾼 2명씩을 빈칸에 놓아요.',
      '내 차례에는 일꾼 하나를 골라 주변 8칸 중 빈칸으로 1칸 움직여요. 올라갈 때는 1층 차이까지만, 내려갈 때는 몇 층이든 괜찮아요.',
      '움직인 다음, 그 일꾼의 주변 8칸 중 빈칸 하나에 1층을 쌓아요. 3층 위에 쌓으면 돔(지붕)이 되어 아무도 못 올라가요.',
      '일꾼을 움직여 3층에 올라서면 바로 이겨요.',
      '내 차례에 움직이고 쌓을 수 있는 방법이 하나도 없으면 져요.',
    ],
    scoring: ['승·패로 전적에 남아요.'],
    tips: [
      '상대 일꾼이 2층에 있고 옆에 3층이 있으면, 그 3층 위에 돔을 씌워 막아야 해요.',
      '일꾼 두 명을 떨어뜨려 두면 상대가 한 번에 둘 다 막기 어려워요.',
      '2층을 너무 많이 만들어 두면 상대도 그 계단을 쓸 수 있어요.',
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
    return { h: Array(N * N).fill(0), w: [[-1, -1], [-1, -1]], turn: 0, phase: 'setup', moved: null, winner: null, moves: 0, last: null };
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, i) => (d.winner == null ? 0 : d.winner === i ? 1 : -1)); },
  totalLabel(t) { return t === 1 ? '승' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    let selK = null; // 고른 일꾼 (0/1)
    let busy = false;
    let msg = '';
    const over = () => d.winner != null || session.status === 'finished';
    const human = () => !over() && !busy && !isCpu(players[d.turn]);

    // 차례 시작: 할 수 있는 게 없으면 패배
    const startTurn = () => {
      if (d.phase === 'move' && !allTurns(d, d.turn).length) { d.winner = 1 - d.turn; msg = `${players[d.turn].name}님은 움직일 수 없어요`; }
    };
    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      maybeCpu();
    };
    const endTurn = () => { d.turn = 1 - d.turn; d.phase = 'move'; d.moved = null; selK = null; d.moves++; startTurn(); };

    const placeWorker = (s, i) => {
      const k = d.w[s][0] < 0 ? 0 : 1;
      d.w[s][k] = i;
      // 놓는 순서: 1 → 1 → 2 → 2 (먼저 하는 사람이 2명 다 놓고 넘김)
      if (k === 1) { if (d.w[1 - s][1] < 0) d.turn = 1 - s; else { d.phase = 'move'; d.turn = 0; startTurn(); } }
    };
    const doMove = (s, k, to) => {
      const from = d.w[s][k];
      d.w[s][k] = to; d.last = { from, to, build: -1 };
      if (d.h[to] === 3) { d.winner = s; msg = `${players[s].name}: 3층 도착!`; return; }
      d.phase = 'build'; d.moved = k;
    };
    const doBuild = (s, b) => { d.h[b]++; d.last.build = b; endTurn(); };

    const maybeCpu = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        if (d.phase === 'setup') {
          const free = [...Array(N * N).keys()].filter((i) => !occupied(d, i));
          const centre = free.filter((i) => { const x = i % N; const y = Math.floor(i / N); return x >= 1 && x <= 3 && y >= 1 && y <= 3; });
          const pool = level === 0 ? free : centre.length ? centre : free;
          placeWorker(s, pool[Math.floor(Math.random() * pool.length)]);
        } else {
          const m = cpuTurn(d, s, level);
          if (!m) { d.winner = 1 - s; } else { doMove(s, m.k, m.to); if (!over()) doBuild(s, m.build); }
        }
        commit();
      }, 550 + Math.random() * 350);
    };

    const boardHtml = () => {
      const s = d.turn;
      const h = human();
      let tg = [];
      if (h && d.phase === 'setup') tg = [...Array(N * N).keys()].filter((i) => !occupied(d, i));
      else if (h && d.phase === 'move' && selK != null) tg = moveTargets(d, d.w[s][selK]);
      else if (h && d.phase === 'build') tg = buildTargets(d, d.w[s][d.moved]);
      return `<div class="tu-board">${[...Array(N * N).keys()].map((i) => {
        const lv = d.h[i];
        const who = d.w[0].includes(i) ? 0 : d.w[1].includes(i) ? 1 : -1;
        const k = who >= 0 ? d.w[who].indexOf(i) : -1;
        const mine = h && d.phase === 'move' && who === s;
        const isSel = mine && selK === k;
        const lastC = d.last && (d.last.to === i ? ' last-to' : d.last.build === i ? ' last-b' : d.last.from === i ? ' last-from' : '');
        return `<button class="tu-cell lv${lv}${tg.includes(i) ? ' tgt' : ''}${isSel ? ' sel' : ''}${lastC || ''}" data-i="${i}" ${tg.includes(i) || mine ? '' : 'tabindex="-1"'}>
          ${lv >= 1 ? '<i class="tu-l l1"></i>' : ''}${lv >= 2 ? '<i class="tu-l l2"></i>' : ''}${lv >= 3 ? '<i class="tu-l l3"></i>' : ''}${lv >= 4 ? '<i class="tu-dome"></i>' : ''}
          ${lv && lv < 4 ? `<small class="tu-num">${lv}</small>` : ''}
          ${who >= 0 ? `<span class="tu-pawn has-art" style="--pc:${PCOL[who]}">${art(`pw-${who}`)}</span>` : ''}
          ${tg.includes(i) && d.phase !== 'setup' ? `<b class="tu-mark">${d.phase === 'build' ? '+' : '•'}</b>` : ''}
        </button>`;
      }).join('')}</div>`;
    };

    const draw = () => {
      const s = d.turn;
      const h = human();
      const help = !h ? '' : d.phase === 'setup' ? '일꾼을 놓을 빈칸을 누르세요' : d.phase === 'move' ? (selK == null ? '움직일 내 일꾼을 누르세요' : '갈 칸(•)을 누르세요. 다른 일꾼을 눌러 바꿀 수 있어요') : '층을 쌓을 칸(+)을 누르세요';
      root.innerHTML = `<section class="card tu-card">
        <div class="omok-players">${players.slice(0, 2).map((p, k) => `<span class="${!over() && s === k ? 'turn' : ''}"><i class="wg-dot" style="--pc:${PCOL[k]}"></i>${esc(p.name)}</span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 승리!` : `${esc(players[s].name)} 차례 · ${d.phase === 'setup' ? '일꾼 놓기' : d.phase === 'move' ? '이동' : '쌓기'}${busy ? ' (생각 중…)' : ''}`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="bo-layout"><div class="tu-main">${boardHtml()}</div><div>
          <p class="center muted">${help}</p>
          <p class="quiz-msg ok">${esc(msg)}</p>
          <div class="tu-legend muted"><span><i class="tu-sw lv1"></i>1층</span><span><i class="tu-sw lv2"></i>2층</span><span><i class="tu-sw lv3"></i>3층</span><span><i class="tu-sw dome"></i>돔</span></div>
          ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
          ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
        </div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (!human()) return;
      const s = d.turn;
      if (act === 'resign') {
        const humans = [0, 1].filter((k) => !isCpu(players[k]));
        const me = humans.length === 1 ? humans[0] : s;
        if (!confirm(`${players[me].name}님이 기권할까요?`)) return;
        d.winner = 1 - me; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      if (b.dataset.i == null) return;
      const i = Number(b.dataset.i);
      if (d.phase === 'setup') { if (occupied(d, i)) return; placeWorker(s, i); msg = ''; return commit(); }
      if (d.phase === 'move') {
        const k = d.w[s].indexOf(i);
        if (k >= 0) { selK = selK === k ? null : k; return draw(); }
        if (selK == null || !moveTargets(d, d.w[s][selK]).includes(i)) return;
        const t = { ...d, w: d.w.map((x) => [...x]) }; t.w[s][selK] = i;
        if (d.h[i] !== 3 && !buildTargets(t, i).length) { msg = '거기로 가면 쌓을 곳이 없어요'; return draw(); }
        doMove(s, selK, i); selK = null; msg = '';
        if (over()) return commit();
        ctx.save(); return draw();
      }
      if (d.phase === 'build') { if (!buildTargets(d, d.w[s][d.moved]).includes(i)) return; doBuild(s, i); return commit(); }
    };
    draw();
    maybeCpu();
  },
};
