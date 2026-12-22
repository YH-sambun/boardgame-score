// 누리카베: 숫자를 단서로 섬(흰 칸)과 바다(검은 칸)를 나누는 1인 논리 퍼즐
//  숫자 = 그 숫자가 속한 섬의 칸 수, 섬마다 숫자 1개, 바다는 하나로 이어짐, 바다 2×2 덩어리 금지
//  문제는 바다를 이어 둔 채 섬을 키워 만들고, 섬마다 칸 하나에 크기를 적음. 조건만 맞으면 다른 답도 정답
// session.data = { size, clues:[숫자 또는 0], cells:'0 빈칸 1 바다 2 점', sol:'0 섬 1 바다', elapsed, solved, gaveUp, hints }
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function makePuzzle(N) {
  const maxIsl = N <= 5 ? 4 : N <= 7 ? 6 : 8;
  for (let tries = 0; tries < 400; tries++) {
    const id = new Int16Array(N * N).fill(-1); // -1 바다, 0.. 섬 번호
    const nb = (i) => { const x = i % N; const y = Math.floor(i / N); return D4.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); };
    const seaOk = () => {
      let start = -1; let total = 0;
      for (let i = 0; i < N * N; i++) if (id[i] < 0) { total++; if (start < 0) start = i; }
      if (!total) return false;
      const seen = new Uint8Array(N * N); const st = [start]; seen[start] = 1; let c = 0;
      while (st.length) { const u = st.pop(); c++; for (const v of nb(u)) if (id[v] < 0 && !seen[v]) { seen[v] = 1; st.push(v); } }
      return c === total;
    };
    // 이 칸을 섬 k 에 넣어도 다른 섬과 닿지 않는지
    const canJoin = (i, k) => id[i] < 0 && nb(i).every((v) => id[v] < 0 || id[v] === k);
    let islands = 0;
    const order = [...Array(N * N).keys()].sort(() => Math.random() - 0.5);
    for (const seed of order) {
      if (!canJoin(seed, islands) || nb(seed).some((v) => id[v] >= 0)) continue;
      if (Math.random() < 0.45) continue;
      const k = islands;
      id[seed] = k;
      if (!seaOk()) { id[seed] = -1; continue; }
      islands++;
      const want = 1 + Math.floor(Math.random() * maxIsl);
      const mine = [seed];
      for (let g = 0; g < 30 && mine.length < want; g++) {
        const frontier = mine.flatMap(nb).filter((v) => canJoin(v, k));
        if (!frontier.length) break;
        const c = frontier[Math.floor(Math.random() * frontier.length)];
        id[c] = k;
        if (!seaOk()) { id[c] = -1; continue; }
        mine.push(c);
      }
    }
    // 바다 2×2 없애기
    let fail = false;
    for (let pass = 0; pass < 3; pass++) {
      let fixed = true;
      for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
        const blk = [y * N + x, y * N + x + 1, (y + 1) * N + x, (y + 1) * N + x + 1];
        if (blk.some((i) => id[i] >= 0)) continue;
        fixed = false;
        let done = false;
        for (const i of blk.sort(() => Math.random() - 0.5)) {
          const ks = [...new Set(nb(i).map((v) => id[v]).filter((v) => v >= 0))];
          if (ks.length > 1) continue;
          const k = ks.length ? ks[0] : islands;
          id[i] = k;
          const size = [...id].filter((v) => v === k).length;
          if (!seaOk() || size > maxIsl + 2) { id[i] = -1; continue; }
          if (!ks.length) islands++;
          done = true; break;
        }
        if (!done) fail = true;
      }
      if (fixed) break;
    }
    if (fail) continue;
    let pools = false;
    for (let y = 0; y < N - 1 && !pools; y++) for (let x = 0; x < N - 1; x++) if ([y * N + x, y * N + x + 1, (y + 1) * N + x, (y + 1) * N + x + 1].every((i) => id[i] < 0)) { pools = true; break; }
    if (pools || islands < Math.max(3, Math.floor(N * N / 9))) continue;
    const seaCount = [...id].filter((v) => v < 0).length;
    if (seaCount < N * N * 0.35 || seaCount > N * N * 0.7) continue;
    const clues = Array(N * N).fill(0);
    for (let k = 0; k < islands; k++) {
      const cells = [...id.keys()].filter((i) => id[i] === k);
      if (!cells.length) continue;
      clues[cells[Math.floor(Math.random() * cells.length)]] = cells.length;
    }
    return { clues, sol: [...id].map((v) => (v < 0 ? '1' : '0')).join('') };
  }
  return null;
}

// 정답 검사: black[i] = 바다인지 → { ok, why }
export function check(N, clues, black) {
  for (let i = 0; i < N * N; i++) if (clues[i] && black[i]) return { ok: false, why: '숫자 칸은 바다가 될 수 없어요' };
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) if (black[y * N + x] && black[y * N + x + 1] && black[(y + 1) * N + x] && black[(y + 1) * N + x + 1]) return { ok: false, why: '바다가 2×2로 뭉친 곳이 있어요' };
  const nb = (i) => { const x = i % N; const y = Math.floor(i / N); return D4.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N).map(([a, b]) => b * N + a); };
  const total = clues.reduce((a, c) => a + c, 0);
  const white = black.filter((b) => !b).length;
  if (white !== total) return { ok: false, why: white > total ? '' : '바다가 너무 많아요' };
  const seen = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    if (black[i] || seen[i]) continue;
    const st = [i]; seen[i] = 1; let size = 0; let nums = 0; let val = 0;
    while (st.length) { const u = st.pop(); size++; if (clues[u]) { nums++; val = clues[u]; } for (const v of nb(u)) if (!black[v] && !seen[v]) { seen[v] = 1; st.push(v); } }
    if (nums === 0) return { ok: false, why: '숫자가 없는 섬이 있어요' };
    if (nums > 1) return { ok: false, why: '숫자가 2개 이상인 섬이 있어요' };
    if (size !== val) return { ok: false, why: '숫자와 크기가 다른 섬이 있어요' };
  }
  const blacks = [...black.keys()].filter((i) => black[i]);
  if (blacks.length) {
    const vis = new Set([blacks[0]]); const st = [blacks[0]];
    while (st.length) { const u = st.pop(); for (const v of nb(u)) if (black[v] && !vis.has(v)) { vis.add(v); st.push(v); } }
    if (vis.size !== blacks.length) return { ok: false, why: '바다가 하나로 이어져야 해요' };
  }
  return { ok: true };
}

export default {
  id: 'nurikabe',
  name: '누리카베',
  guide: {
    players: '1명', time: '3~20분',
    intro: '숫자를 단서로 칸을 섬(흰 칸)과 바다(검은 칸)로 나누는 논리 퍼즐이에요.',
    rules: [
      '숫자가 적힌 칸은 섬이에요. 숫자는 그 칸과 상하좌우로 이어진 흰 칸(섬)의 크기예요.',
      '섬 하나에는 숫자가 정확히 1개 있어야 해요. 두 섬이 상하좌우로 닿으면 안 돼요.',
      '검은 칸(바다)은 모두 상하좌우로 하나로 이어져야 해요.',
      '바다가 2×2 정사각형으로 뭉치면 안 돼요.',
      '칸을 누르면 바다(검정)가 칠해지고, 섬이라고 확신하는 칸은 "점 찍기" 모드나 길게 누르기(PC는 오른쪽 클릭)로 점을 찍어 둘 수 있어요. 조건을 모두 지키면 자동으로 끝나요.',
    ],
    scoring: ['다 풀면 걸린 시간이 기록돼요. 점수는 판 크기에 따라 5×5 10점, 7×7 20점, 10×10 40점이에요(힌트를 쓰면 반).'],
    tips: [
      '1 칸의 상하좌우는 모두 바다예요.',
      '숫자 두 개 사이에 낀 칸(양쪽 섬이 닿게 되는 칸)은 바다예요.',
      '섬이 될 수 없는 먼 칸은 바다로 칠하고, 바다가 갇히지 않게 길을 열어 두세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  settingsFields: [
    { key: 'size', label: '판 크기', default: 5, options: [{ value: 5, label: '5×5 (쉬움)' }, { value: 7, label: '7×7 (보통)' }, { value: 10, label: '10×10 (어려움)' }] },
    dailyField(),
  ],
  roundLabel: '문제',
  levelLabel: (lv) => `${lv}×${lv}`,
  dailyCol: ['힌트', (d) => d.hints || 0],

  initData(players, settings) {
    const N = Number(settings?.size ?? 5);
    const daily = dailyOf(players, settings);
    const p = withSeed(daily && `nurikabe-${daily}-${N}`, () => makePuzzle(N));
    return { daily, level: N, size: N, clues: p.clues, sol: p.sol, cells: '0'.repeat(N * N), elapsed: 0, solved: false, gaveUp: false, hints: 0 };
  },
  computeTotals(session) {
    const d = session.data;
    if (!d.solved) return [0];
    const base = { 5: 10, 7: 20, 10: 40 }[d.size] || 10;
    return [d.hints ? Math.ceil(base / 2) : base];
  },
  incompleteCount(session) { const d = session.data; return d.solved || d.gaveUp ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const N = d.size;
    const done = () => d.solved || d.gaveUp || session.status === 'finished';
    let mode = 1; // 1 바다, 2 점
    let msg = ''; let ok = false;
    let last = Date.now();
    const undo = [];
    const addTime = () => { const now = Date.now(); if (!done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#nk-time');
      if (el && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const gridHtml = () => {
      const show = d.gaveUp ? d.sol.replace(/0/g, '2') : d.cells;
      return `<div class="nk-grid ${done() ? 'done' : ''}" style="--n:${N}">${[...Array(N * N).keys()].map((i) => {
        const c = d.clues[i];
        if (c) return `<div class="nk-cell num">${c}</div>`;
        const st = show[i];
        return `<button class="nk-cell ${st === '1' ? 'sea' : st === '2' ? 'dot' : ''}" data-i="${i}"></button>`;
      }).join('')}</div>`;
    };

    const draw = () => {
      root.innerHTML = `<section class="card nk-card">
        <div class="quiz-head"><b>누리카베 ${N}×${N}${dailyTag(d.daily, d.practice)}</b><span class="muted">힌트 ${d.hints || 0} · <span id="nk-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">완성! ${fmtTime(d.elapsed)}</div>` : d.gaveUp ? '<div class="chess-status">포기했어요. 답 하나를 보여 드려요.</div>' : ''}
        <div class="nk-wrap">${gridHtml()}</div>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${msg}</p>
        ${done() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `<div class="seg fc-mode"><a href="#" data-mode="1" class="${mode === 1 ? 'on' : ''}">바다 칠하기</a><a href="#" data-mode="2" class="${mode === 2 ? 'on' : ''}">점 찍기</a></div>
        <div class="chess-actions"><button class="btn small" data-act="undo" ${undo.length ? '' : 'disabled'}>되돌리기</button><button class="btn small" data-act="hint">힌트</button><button class="btn small" data-act="clear">모두 지우기</button><button class="btn small ghost" data-act="giveup">포기</button></div>`}
      </section>`;
    };

    const setCell = (i, val, note = '') => {
      const arr = d.cells.split('');
      undo.push([i, arr[i]]);
      arr[i] = val; d.cells = arr.join('');
      const black = arr.map((c) => c === '1');
      const r = check(N, d.clues, black);
      msg = note; ok = !!note;
      if (r.ok) { d.solved = true; msg = ''; addTime(); ctx.save(); draw(); setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      // 칸을 다 정했는데 틀렸을 때만 이유를 알려 줌
      if (!note && !arr.some((c, k) => c === '0' && !d.clues[k]) && r.why) { msg = r.why; ok = false; }
      addTime(); ctx.save(); draw();
    };
    const toggle = (i, m) => { const cur = d.cells[i]; setCell(i, cur === String(m) ? '0' : String(m)); };

    let pressT = null; let longDone = false;
    root.onpointerdown = (e) => {
      const g = e.target.closest('[data-i]'); if (!g || done()) return;
      longDone = false;
      pressT = setTimeout(() => { longDone = true; toggle(Number(g.dataset.i), 2); }, 450);
    };
    const cancelPress = () => { clearTimeout(pressT); pressT = null; };
    root.onpointerup = cancelPress; root.onpointerleave = cancelPress;
    root.oncontextmenu = (e) => { const g = e.target.closest('[data-i]'); if (!g) return; e.preventDefault(); if (!longDone && !done()) toggle(Number(g.dataset.i), 2); longDone = false; };
    root.onclick = (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) { e.preventDefault(); mode = Number(m.dataset.mode); return draw(); }
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.i != null) { cancelPress(); if (longDone) { longDone = false; return; } if (!done()) toggle(Number(b.dataset.i), mode); return; }
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (done()) return;
      if (act === 'undo') { const u = undo.pop(); if (!u) return; const arr = d.cells.split(''); arr[u[0]] = u[1]; d.cells = arr.join(''); msg = ''; ctx.save(); return draw(); }
      if (act === 'clear') { if (!confirm('칠한 칸을 모두 지울까요?')) return; d.cells = '0'.repeat(N * N); undo.length = 0; msg = ''; ctx.save(); return draw(); }
      if (act === 'hint') {
        const cands = [];
        for (let i = 0; i < N * N; i++) {
          if (d.clues[i]) continue;
          const want = d.sol[i] === '1' ? '1' : '2'; const have = d.cells[i];
          if (have === want) continue;
          cands.push([i, want, have === '0' ? 1 : 0]); // 잘못 칠한 칸 먼저
        }
        if (!cands.length) { msg = '모두 맞아요'; ok = true; return draw(); }
        cands.sort((a, c) => a[2] - c[2] || Math.random() - 0.5);
        d.hints = (d.hints || 0) + 1;
        return setCell(cands[0][0], cands[0][1], cands[0][1] === '1' ? '바다 칸 하나를 칠해 드렸어요' : '섬 칸 하나에 점을 찍어 드렸어요');
      }
      if (act === 'giveup') { if (!confirm('포기하고 답을 볼까요?')) return; d.gaveUp = true; addTime(); ctx.save(); draw(); return ctx.finish({ ask: false }); }
    };
    draw();
  },
};
