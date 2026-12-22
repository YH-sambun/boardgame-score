// 다리 잇기(하시): 숫자 섬들을 가로·세로 다리로 이어 모든 섬을 하나로 연결하는 1인 논리 퍼즐
//  섬의 숫자 = 그 섬에 닿는 다리 수. 두 섬 사이 다리는 최대 2개, 다리끼리 교차하거나 섬을 지나갈 수 없음, 모든 섬이 하나로 이어져야 함
//  문제는 섬을 하나씩 뻗어 나가며(나무 모양 + 고리 약간) 만들고, 그 다리 수로 숫자를 정함. 조건만 맞으면 다른 답도 정답
// session.data = { size, isl:[[x, y, n]], pairs:[[a, b]], br:'쌍마다 0~2', sol:'쌍마다 0~2', elapsed, solved, gaveUp, hints }
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// 섬마다 상하좌우로 가장 가까운 섬과 짝 (사이에 다른 섬 없음)
export function makePairs(isl, N) {
  const at = new Map(isl.map(([x, y], i) => [`${x},${y}`, i]));
  const W = N; const H = N;
  const pairs = [];
  isl.forEach(([x, y], a) => {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      for (let k = 1; ; k++) {
        const nx = x + dx * k; const ny = y + dy * k;
        if (nx >= W || ny >= H) break;
        const b = at.get(`${nx},${ny}`);
        if (b != null) { pairs.push([a, b]); break; }
      }
    }
  });
  return pairs;
}
// 두 쌍이 +자로 교차하는지
export function crosses(isl, p, q) {
  const [a, b] = p; const [c, e] = q;
  const A = isl[a]; const B = isl[b]; const C = isl[c]; const E = isl[e];
  const ph = A[1] === B[1]; const qh = C[1] === E[1];
  if (ph === qh) return false;
  const [H1, H2, V1, V2] = ph ? [A, B, C, E] : [C, E, A, B];
  const y = H1[1]; const x = V1[0];
  return x > Math.min(H1[0], H2[0]) && x < Math.max(H1[0], H2[0]) && y > Math.min(V1[1], V2[1]) && y < Math.max(V1[1], V2[1]);
}

export function makePuzzle(N) {
  const want = { 7: 10, 9: 16, 12: 28 }[N] || Math.round(N * N * 0.2);
  for (let tries = 0; tries < 300; tries++) {
    const isl = []; const occ = new Map(); // 'x,y' → 'i'(섬) | 'h' | 'v'(다리)
    const edges = []; // [a, b, cnt]
    const free = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !occ.has(`${x},${y}`);
    const nearIsland = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => occ.get(`${x + dx},${y + dy}`) === 'i');
    const sx = Math.floor(Math.random() * N); const sy = Math.floor(Math.random() * N);
    isl.push([sx, sy]); occ.set(`${sx},${sy}`, 'i');
    for (let k = 0; k < want * 60 && isl.length < want; k++) {
      const a = Math.floor(Math.random() * isl.length);
      const [x, y] = isl[a];
      const [dx, dy] = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)];
      const len = 2 + Math.floor(Math.random() * Math.max(1, Math.min(4, N / 2)));
      let ok = true;
      for (let t = 1; t < len; t++) if (!free(x + dx * t, y + dy * t)) { ok = false; break; }
      const tx = x + dx * len; const ty = y + dy * len;
      if (!ok || !free(tx, ty) || nearIsland(tx, ty)) continue;
      const b = isl.length;
      isl.push([tx, ty]); occ.set(`${tx},${ty}`, 'i');
      for (let t = 1; t < len; t++) occ.set(`${x + dx * t},${y + dy * t}`, dx ? 'h' : 'v');
      edges.push([a, b, Math.random() < 0.38 ? 2 : 1]);
    }
    if (isl.length < want * 0.8) continue;
    const pairs = makePairs(isl, N);
    const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`);
    const idx = new Map(pairs.map(([a, b], i) => [key(a, b), i]));
    const sol = Array(pairs.length).fill(0);
    let bad = false;
    for (const [a, b, c] of edges) { const i = idx.get(key(a, b)); if (i == null) { bad = true; break; } sol[i] = c; }
    if (bad) continue;
    // 고리 몇 개 더 (교차 없는 곳만)
    for (let i = 0; i < pairs.length; i++) {
      if (sol[i] || Math.random() > 0.25) continue;
      if (pairs.some((q, j) => sol[j] && crosses(isl, pairs[i], q))) continue;
      sol[i] = 1;
    }
    const nums = isl.map(() => 0);
    pairs.forEach(([a, b], i) => { nums[a] += sol[i]; nums[b] += sol[i]; });
    return { isl: isl.map(([x, y], i) => [x, y, nums[i]]), pairs, sol: sol.join('') };
  }
  return null;
}

// 정답 검사 → { ok, why, allNums }
export function check(isl, pairs, br) {
  const deg = isl.map(() => 0);
  pairs.forEach(([a, b], i) => { const c = Number(br[i]); deg[a] += c; deg[b] += c; });
  const allNums = deg.every((v, i) => v === isl[i][2]);
  if (!allNums) return { ok: false, allNums, why: deg.some((v, i) => v > isl[i][2]) ? '숫자보다 다리가 많은 섬이 있어요' : '' };
  for (let i = 0; i < pairs.length; i++) if (br[i] !== '0') for (let j = i + 1; j < pairs.length; j++) if (br[j] !== '0' && crosses(isl, pairs[i], pairs[j])) return { ok: false, allNums, why: '다리끼리 교차해요' };
  const adj = isl.map(() => []);
  pairs.forEach(([a, b], i) => { if (br[i] !== '0') { adj[a].push(b); adj[b].push(a); } });
  const seen = new Set([0]); const st = [0];
  while (st.length) { const u = st.pop(); for (const v of adj[u]) if (!seen.has(v)) { seen.add(v); st.push(v); } }
  if (seen.size !== isl.length) return { ok: false, allNums, why: '숫자는 다 맞았지만, 모든 섬이 하나로 이어져야 해요' };
  return { ok: true, allNums };
}

export default {
  id: 'bridges',
  name: '다리 잇기',
  guide: {
    players: '1명', time: '3~15분',
    intro: '숫자가 적힌 섬들을 가로·세로 다리로 이어, 모든 섬을 하나로 연결하는 논리 퍼즐이에요. 하시(하시와카케로)라고도 불러요.',
    rules: [
      '섬에 적힌 숫자는 그 섬에 연결되어야 하는 다리의 개수예요.',
      '다리는 가로나 세로로 곧게만 놓을 수 있고, 두 섬 사이에는 최대 2개까지 놓을 수 있어요.',
      '다리끼리 교차하거나, 다른 섬을 지나갈 수 없어요.',
      '모든 섬이 다리로 하나로 이어져야 해요. 따로 떨어진 무리가 있으면 안 돼요.',
      '두 섬 사이(다리 자리)를 누르면 다리가 0 → 1 → 2 → 0개로 바뀌어요. 섬을 누른 다음 이웃 섬을 눌러도 돼요.',
    ],
    scoring: ['다 풀면 걸린 시간이 기록돼요. 점수는 판 크기에 따라 7×7 10점, 9×9 20점, 12×12 40점이에요(힌트를 쓰면 반).'],
    tips: [
      '이웃 섬이 하나뿐인 섬은 그 섬과 이어야 해요. 숫자가 2면 다리 2개예요.',
      '이웃이 2개인 4, 이웃이 3개인 6, 이웃이 4개인 8은 모든 방향에 다리 2개씩이에요.',
      '숫자를 다 채운 섬은 초록색으로 바뀌어요. 초록 섬 쪽으로는 더 놓을 수 없어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  settingsFields: [
    { key: 'size', label: '판 크기', default: 7, options: [{ value: 7, label: '7×7 (쉬움)' }, { value: 9, label: '9×9 (보통)' }, { value: 12, label: '12×12 (어려움)' }] },
    dailyField(),
  ],
  roundLabel: '문제',
  levelLabel: (lv) => `${lv}×${lv}`,
  dailyCol: ['힌트', (d) => d.hints || 0],

  initData(players, settings) {
    const N = Number(settings?.size ?? 7);
    const daily = dailyOf(players, settings);
    const p = withSeed(daily && `bridges-${daily}-${N}`, () => makePuzzle(N));
    return { daily, level: N, size: N, isl: p.isl, pairs: p.pairs, sol: p.sol, br: '0'.repeat(p.pairs.length), elapsed: 0, solved: false, gaveUp: false, hints: 0 };
  },
  computeTotals(session) {
    const d = session.data;
    if (!d.solved) return [0];
    const base = { 7: 10, 9: 20, 12: 40 }[d.size] || 10;
    return [d.hints ? Math.ceil(base / 2) : base];
  },
  incompleteCount(session) { const d = session.data; return d.solved || d.gaveUp ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const N = d.size;
    const done = () => d.solved || d.gaveUp || session.status === 'finished';
    let selIsl = null;
    let msg = ''; let ok = false;
    let last = Date.now();
    const undo = [];
    const addTime = () => { const now = Date.now(); if (!done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#hb-time');
      if (el && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const S = 40; const P = 22;
    // 섬이 있는 범위만 보여 줌
    const x0 = Math.min(...d.isl.map((p) => p[0])); const x1 = Math.max(...d.isl.map((p) => p[0]));
    const y0 = Math.min(...d.isl.map((p) => p[1])); const y1 = Math.max(...d.isl.map((p) => p[1]));
    const VW = (x1 - x0) * S + P * 2; const VH = (y1 - y0) * S + P * 2;
    const px = (x) => P + (x - x0) * S;
    const py = (y) => P + (y - y0) * S;
    const svg = () => {
      const br = d.gaveUp ? d.sol : d.br;
      const deg = d.isl.map(() => 0);
      d.pairs.forEach(([a, b], i) => { deg[a] += Number(br[i]); deg[b] += Number(br[i]); });
      const parts = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) parts.push(`<circle class="hb-grid" cx="${px(x)}" cy="${py(y)}" r="1.6"/>`);
      d.pairs.forEach(([a, b], i) => {
        const A = d.isl[a]; const B = d.isl[b];
        const c = Number(br[i]);
        const hor = A[1] === B[1];
        const [x1, y1, x2, y2] = [px(A[0]), py(A[1]), px(B[0]), py(B[1])];
        const lines = c === 1 ? [0] : c === 2 ? [-4, 4] : [];
        parts.push(`<g class="hb-pair ${c ? 'on' : ''}" data-p="${i}"><line class="hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${lines.map((o) => `<line class="ln" x1="${x1 + (hor ? 0 : o)}" y1="${y1 + (hor ? o : 0)}" x2="${x2 + (hor ? 0 : o)}" y2="${y2 + (hor ? o : 0)}"/>`).join('')}</g>`);
      });
      d.isl.forEach(([x, y, n], i) => {
        const cls = deg[i] === n ? 'met' : deg[i] > n ? 'over' : '';
        parts.push(`<g class="hb-isl ${cls} ${selIsl === i ? 'sel' : ''}" data-s="${i}"><circle cx="${px(x)}" cy="${py(y)}" r="15"/><text x="${px(x)}" y="${py(y) + 6}">${n}</text></g>`);
      });
      return `<svg class="hb-svg ${done() ? 'done' : ''}" viewBox="0 0 ${VW} ${VH}">${parts.join('')}</svg>`;
    };

    const draw = () => {
      root.innerHTML = `<section class="card hb-card">
        <div class="quiz-head"><b>다리 잇기 ${N}×${N}${dailyTag(d.daily, d.practice)}</b><span class="muted">힌트 ${d.hints || 0} · <span id="hb-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">완성! ${fmtTime(d.elapsed)}</div>` : d.gaveUp ? '<div class="chess-status">포기했어요. 답 하나를 보여 드려요.</div>' : ''}
        <div class="hb-wrap">${svg()}</div>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${msg}</p>
        ${done() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `
        <p class="center muted hb-help">${selIsl != null ? '이을 이웃 섬을 누르세요 (같은 섬을 다시 누르면 취소)' : '섬 사이를 누르거나, 섬 → 이웃 섬 순서로 누르세요'}</p>
        <div class="chess-actions"><button class="btn small" data-act="undo" ${undo.length ? '' : 'disabled'}>되돌리기</button><button class="btn small" data-act="hint">힌트</button><button class="btn small" data-act="clear">모두 지우기</button><button class="btn small ghost" data-act="giveup">포기</button></div>`}
      </section>`;
    };

    const setPair = (i, val, note = '') => {
      const arr = d.br.split('');
      undo.push([i, arr[i]]);
      arr[i] = String(val); d.br = arr.join('');
      const r = check(d.isl, d.pairs, d.br);
      msg = note || r.why || ''; ok = !!note;
      if (r.ok) { d.solved = true; msg = ''; addTime(); ctx.save(); draw(); setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      addTime(); ctx.save(); draw();
    };
    const cycle = (i) => {
      const cur = Number(d.br[i]);
      const nxt = (cur + 1) % 3;
      if (nxt > 0 && cur === 0) {
        const blk = d.pairs.findIndex((q, j) => d.br[j] !== '0' && crosses(d.isl, d.pairs[i], q));
        if (blk >= 0) { msg = '다른 다리와 교차해서 놓을 수 없어요'; ok = false; return draw(); }
      }
      setPair(i, nxt);
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (b) {
        const act = b.dataset.act;
        if (act === 'finish') return ctx.finish({ ask: false });
        if (done()) return;
        if (act === 'undo') { const u = undo.pop(); if (!u) return; const arr = d.br.split(''); arr[u[0]] = u[1]; d.br = arr.join(''); msg = ''; ctx.save(); return draw(); }
        if (act === 'clear') { if (!confirm('놓은 다리를 모두 지울까요?')) return; d.br = '0'.repeat(d.br.length); undo.length = 0; msg = ''; ctx.save(); return draw(); }
        if (act === 'hint') {
          // 답과 다른 다리 하나를 답대로 맞춤 (모자란 곳 우선)
          const cands = [];
          for (let i = 0; i < d.br.length; i++) if (d.br[i] !== d.sol[i]) cands.push([i, Number(d.br[i]) < Number(d.sol[i]) ? 0 : 1]);
          if (!cands.length) { msg = '다리는 모두 맞아요'; ok = true; return draw(); }
          cands.sort((x, y) => x[1] - y[1] || Math.random() - 0.5);
          const i = cands[0][0];
          // 교차하는 다리가 있으면 먼저 치움
          const arr = d.br.split('');
          d.pairs.forEach((q, j) => { if (arr[j] !== '0' && d.sol[j] === '0' && crosses(d.isl, d.pairs[i], q)) arr[j] = '0'; });
          d.br = arr.join('');
          d.hints = (d.hints || 0) + 1;
          return setPair(i, d.sol[i], '다리 하나를 맞춰 드렸어요');
        }
        if (act === 'giveup') { if (!confirm('포기하고 답을 볼까요?')) return; d.gaveUp = true; addTime(); ctx.save(); draw(); return ctx.finish({ ask: false }); }
        return;
      }
      if (done()) return;
      const s = e.target.closest('[data-s]');
      if (s) {
        const i = Number(s.dataset.s);
        if (selIsl == null || selIsl === i) { selIsl = selIsl === i ? null : i; return draw(); }
        const p = d.pairs.findIndex(([a, c]) => (a === selIsl && c === i) || (a === i && c === selIsl));
        if (p < 0) { selIsl = i; msg = '두 섬이 곧게 마주 보고 있어야 이을 수 있어요'; ok = false; return draw(); }
        selIsl = null; return cycle(p);
      }
      const g = e.target.closest('[data-p]');
      if (g) { selIsl = null; cycle(Number(g.dataset.p)); }
    };
    draw();
  },
};
