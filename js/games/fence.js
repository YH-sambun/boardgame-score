// 울타리 치기(슬리더링크): 점 사이에 선을 그어 끊기지 않는 고리 하나를 만드는 1인 논리 퍼즐
//  칸의 숫자(0~3) = 그 칸 네 변 중 선이 그어진 변의 수. 모든 점에 닿는 선은 0개 또는 2개(갈라짐·교차 없음)
//  문제는 무작위 덩어리(구멍·대각선 접촉 없음)의 테두리를 답으로 삼아 만들고, 숫자 일부만 보여 줌. 숫자 조건 + 고리 하나면 정답으로 인정
// session.data = { size, clues:'숫자 또는 .', h:'가로 변 상태', v:'세로 변 상태' (0 없음, 1 선, 2 ×), elapsed, solved, gaveUp, sol:{ h, v } }
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// 가로 변 (y: 0..N, x: 0..N-1) → y*N+x / 세로 변 (y: 0..N-1, x: 0..N) → y*(N+1)+x
export function makePuzzle(N) {
  for (let tries = 0; tries < 200; tries++) {
    const inR = new Uint8Array(N * N);
    const get = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 0 : inR[y * N + x]);
    // 2×2 에서 대각선으로만 닿는 모양이 생기면 고리가 한 점에서 겹침 → 금지
    const pinch = (x, y) => {
      for (const [ox, oy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
        const a = get(x + ox, y + oy); const b = get(x + ox + 1, y + oy); const c = get(x + ox, y + oy + 1); const d = get(x + ox + 1, y + oy + 1);
        if ((a && d && !b && !c) || (b && c && !a && !d)) return true;
      }
      return false;
    };
    // 바깥(덩어리 아님) 칸이 모두 판 가장자리와 이어져 있는지 = 구멍 없음
    const noHole = () => {
      const seen = new Uint8Array(N * N); const st = [];
      for (let i = 0; i < N * N; i++) { const x = i % N; const y = Math.floor(i / N); if (!inR[i] && (x === 0 || y === 0 || x === N - 1 || y === N - 1)) { seen[i] = 1; st.push(i); } }
      while (st.length) { const i = st.pop(); const x = i % N; const y = Math.floor(i / N); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + dx; const b = y + dy; if (a < 0 || b < 0 || a >= N || b >= N) continue; const j = b * N + a; if (!inR[j] && !seen[j]) { seen[j] = 1; st.push(j); } } }
      for (let i = 0; i < N * N; i++) if (!inR[i] && !seen[i]) return false;
      return true;
    };
    const start = Math.floor(Math.random() * N * N);
    inR[start] = 1;
    const want = Math.floor(N * N * (0.35 + Math.random() * 0.2));
    let count = 1;
    for (let k = 0; k < N * N * 30 && count < want; k++) {
      const i = Math.floor(Math.random() * N * N);
      if (inR[i]) continue;
      const x = i % N; const y = Math.floor(i / N);
      if (!(get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1))) continue;
      inR[i] = 1;
      if (pinch(x, y) || !noHole()) { inR[i] = 0; continue; }
      count++;
    }
    if (count < N * N * 0.3) continue;
    const h = Array((N + 1) * N).fill('0'); const v = Array(N * (N + 1)).fill('0');
    for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) if (get(x, y - 1) !== get(x, y)) h[y * N + x] = '1';
    for (let y = 0; y < N; y++) for (let x = 0; x <= N; x++) if (get(x - 1, y) !== get(x, y)) v[y * (N + 1) + x] = '1';
    const keep = N <= 5 ? 0.75 : N <= 7 ? 0.62 : 0.55;
    const clues = Array.from({ length: N * N }, (_, i) => {
      const x = i % N; const y = Math.floor(i / N);
      const c = (h[y * N + x] === '1') + (h[(y + 1) * N + x] === '1') + (v[y * (N + 1) + x] === '1') + (v[y * (N + 1) + x + 1] === '1');
      return c <= 3 && Math.random() < keep ? String(c) : '.';
    }).join('');
    return { clues, sol: { h: h.join(''), v: v.join('') } };
  }
  return null;
}

// 정답 검사: 숫자 조건, 점마다 선 0개 또는 2개, 고리 하나 → { ok, why }
export function check(N, clues, h, v) {
  const H = (x, y) => h[y * N + x] === '1';
  const V = (x, y) => v[y * (N + 1) + x] === '1';
  for (let i = 0; i < N * N; i++) {
    if (clues[i] === '.') continue;
    const x = i % N; const y = Math.floor(i / N);
    if (H(x, y) + H(x, y + 1) + V(x, y) + V(x + 1, y) !== Number(clues[i])) return { ok: false, why: '숫자와 선 개수가 맞지 않는 칸이 있어요' };
  }
  const deg = (x, y) => (x > 0 && H(x - 1, y)) + (x < N && H(x, y)) + (y > 0 && V(x, y - 1)) + (y < N && V(x, y));
  let edges = 0; let startPt = null;
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
    const dg = deg(x, y);
    if (dg !== 0 && dg !== 2) return { ok: false, why: dg > 2 ? '선이 갈라지거나 교차하는 점이 있어요' : '끊긴 선이 있어요' };
    if (dg) startPt = startPt || [x, y];
  }
  for (const c of h) if (c === '1') edges++;
  for (const c of v) if (c === '1') edges++;
  if (!edges) return { ok: false, why: '아직 선이 없어요' };
  // 한 점에서 출발해 고리를 따라가며 센 변 수 = 전체 변 수 여야 고리 하나
  const seen = new Set(); const st = [startPt]; let cnt = 0;
  while (st.length) {
    const [x, y] = st.pop(); const k = `${x},${y}`;
    if (seen.has(k)) continue; seen.add(k);
    const nb = [];
    if (x > 0 && H(x - 1, y)) nb.push([x - 1, y]);
    if (x < N && H(x, y)) nb.push([x + 1, y]);
    if (y > 0 && V(x, y - 1)) nb.push([x, y - 1]);
    if (y < N && V(x, y)) nb.push([x, y + 1]);
    for (const p of nb) if (!seen.has(`${p[0]},${p[1]}`)) st.push(p);
    cnt++;
  }
  if (cnt !== edges) return { ok: false, why: '고리가 여러 개예요. 하나로 이어 주세요' };
  return { ok: true };
}

export default {
  id: 'fence',
  name: '울타리 치기',
  guide: {
    players: '1명', time: '3~20분',
    intro: '점과 점 사이에 선을 그어, 숫자 조건을 모두 지키는 끊기지 않는 고리 하나를 만드는 논리 퍼즐이에요. 슬리더링크라고도 불러요.',
    rules: [
      '이웃한 두 점 사이에 가로나 세로로만 선을 그을 수 있어요. 점 사이(변)를 누르면 선이 그어지고, 다시 누르면 지워져요.',
      '칸 안의 숫자(0~3)는 그 칸의 네 변 중 선이 그어져야 하는 변의 개수예요. 숫자가 없는 칸은 몇 개든 괜찮아요.',
      '모든 선은 하나로 이어진 닫힌 고리여야 해요. 갈라지거나 교차하면 안 돼서, 어느 점이든 닿는 선은 0개 또는 2개예요.',
      '선이 없다고 확신하는 변은 ×로 표시해 두면 편해요. "× 표시" 모드로 바꾸거나, 변을 길게 누르면(PC는 오른쪽 클릭) ×가 돼요.',
      '숫자 조건을 모두 지키는 고리 하나가 완성되면 자동으로 끝나요.',
    ],
    scoring: ['다 풀면 걸린 시간이 기록돼요. 점수는 판 크기에 따라 5×5 10점, 7×7 20점, 10×10 40점이에요(힌트를 쓰면 반).'],
    tips: [
      '0 칸의 네 변은 모두 ×예요. 0 옆 3은 바로 정해지는 변이 많아요.',
      '모서리 칸의 3은 모서리 두 변이 반드시 선이에요. 모서리의 1은 모서리 두 변이 모두 ×예요.',
      '선이 들어온 점에는 반드시 나가는 선이 하나 더 있어야 해요. 막다른 점을 찾아 이어 나가세요.',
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
    const p = withSeed(daily && `fence-${daily}-${N}`, () => makePuzzle(N));
    return { daily, level: N, size: N, clues: p.clues, sol: p.sol, h: '0'.repeat((N + 1) * N), v: '0'.repeat(N * (N + 1)), elapsed: 0, solved: false, gaveUp: false, hints: 0 };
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
    let mode = 1; // 1 선, 2 ×
    let msg = ''; let ok = false;
    let last = Date.now();
    const undo = [];
    const addTime = () => { const now = Date.now(); if (!done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#fc-time');
      if (el && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const S = 40; const P = 14; // 칸 크기, 여백
    const W = N * S + P * 2;
    const svg = () => {
      const show = d.gaveUp ? d.sol : d;
      const parts = [];
      // 칸 숫자 (조건을 채운 칸은 흐리게, 넘친 칸은 빨갛게)
      for (let i = 0; i < N * N; i++) {
        const c = d.clues[i]; if (c === '.') continue;
        const x = i % N; const y = Math.floor(i / N);
        const n = (show.h[y * N + x] === '1') + (show.h[(y + 1) * N + x] === '1') + (show.v[y * (N + 1) + x] === '1') + (show.v[y * (N + 1) + x + 1] === '1');
        parts.push(`<text x="${P + x * S + S / 2}" y="${P + y * S + S / 2 + 8}" class="fc-num ${n === Number(c) ? 'met' : n > Number(c) ? 'over' : ''}">${c}</text>`);
      }
      const edge = (kind, idx, x1, y1, x2, y2) => {
        const st = show[kind][idx];
        const mid = [(x1 + x2) / 2, (y1 + y2) / 2];
        return `<g class="fc-edge ${st === '1' ? 'on' : st === '2' ? 'x' : ''}" data-e="${kind}${idx}">
          <line class="hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>
          ${st === '1' ? `<line class="ln" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>` : ''}
          ${st === '2' ? `<path class="xx" d="M${mid[0] - 4} ${mid[1] - 4}l8 8M${mid[0] + 4} ${mid[1] - 4}l-8 8"/>` : ''}</g>`;
      };
      for (let y = 0; y <= N; y++) for (let x = 0; x < N; x++) parts.push(edge('h', y * N + x, P + x * S, P + y * S, P + (x + 1) * S, P + y * S));
      for (let y = 0; y < N; y++) for (let x = 0; x <= N; x++) parts.push(edge('v', y * (N + 1) + x, P + x * S, P + y * S, P + x * S, P + (y + 1) * S));
      for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) parts.push(`<circle class="fc-dot" cx="${P + x * S}" cy="${P + y * S}" r="3"/>`);
      return `<svg class="fc-svg ${done() ? 'done' : ''}" viewBox="0 0 ${W} ${W}">${parts.join('')}</svg>`;
    };

    const draw = () => {
      root.innerHTML = `<section class="card fc-card">
        <div class="quiz-head"><b>울타리 치기 ${N}×${N}${dailyTag(d.daily, d.practice)}</b><span class="muted">힌트 ${d.hints || 0} · <span id="fc-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">완성! ${fmtTime(d.elapsed)}</div>` : d.gaveUp ? '<div class="chess-status">포기했어요. 답 하나를 보여 드려요.</div>' : ''}
        <div class="fc-wrap">${svg()}</div>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${msg}</p>
        ${done() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `<div class="seg fc-mode"><a href="#" data-mode="1" class="${mode === 1 ? 'on' : ''}">선 긋기</a><a href="#" data-mode="2" class="${mode === 2 ? 'on' : ''}">× 표시</a></div>
        <div class="chess-actions"><button class="btn small" data-act="undo" ${undo.length ? '' : 'disabled'}>되돌리기</button><button class="btn small" data-act="hint">힌트</button><button class="btn small" data-act="clear">모두 지우기</button><button class="btn small ghost" data-act="giveup">포기</button></div>`}
      </section>`;
    };

    const setEdge = (kind, idx, val, note = '') => {
      const arr = d[kind].split('');
      undo.push([kind, idx, arr[idx]]);
      arr[idx] = val; d[kind] = arr.join('');
      msg = note; ok = !!note;
      const r = check(N, d.clues, d.h, d.v);
      if (r.ok) { d.solved = true; addTime(); ctx.save(); draw(); setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      addTime(); ctx.save(); draw();
    };
    const toggle = (key, m) => {
      const kind = key[0]; const idx = Number(key.slice(1));
      const cur = d[kind][idx];
      setEdge(kind, idx, cur === String(m) ? '0' : String(m));
    };

    // 길게 누르면 ×
    let pressT = null; let longDone = false;
    root.onpointerdown = (e) => {
      const g = e.target.closest('[data-e]'); if (!g || done()) return;
      longDone = false;
      pressT = setTimeout(() => { longDone = true; toggle(g.dataset.e, 2); }, 450);
    };
    const cancelPress = () => { clearTimeout(pressT); pressT = null; };
    root.onpointerup = cancelPress; root.onpointerleave = cancelPress;
    root.oncontextmenu = (e) => { const g = e.target.closest('[data-e]'); if (!g) return; e.preventDefault(); if (!longDone && !done()) toggle(g.dataset.e, 2); longDone = false; };
    root.onclick = (e) => {
      const m = e.target.closest('[data-mode]');
      if (m) { e.preventDefault(); mode = Number(m.dataset.mode); return draw(); }
      const g = e.target.closest('[data-e]');
      if (g) { cancelPress(); if (longDone) { longDone = false; return; } if (!done()) toggle(g.dataset.e, mode); return; }
      const b = e.target.closest('button'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (done()) return;
      if (act === 'undo') { const u = undo.pop(); if (!u) return; const arr = d[u[0]].split(''); arr[u[1]] = u[2]; d[u[0]] = arr.join(''); msg = ''; ctx.save(); return draw(); }
      if (act === 'clear') { if (!confirm('그은 선을 모두 지울까요?')) return; d.h = '0'.repeat(d.h.length); d.v = '0'.repeat(d.v.length); undo.length = 0; ctx.save(); return draw(); }
      if (act === 'hint') {
        // 답과 다른 변 하나를 바로잡음 (선이어야 하는데 없는 곳 우선)
        const cands = [];
        for (const kind of ['h', 'v']) for (let i = 0; i < d[kind].length; i++) {
          const want = d.sol[kind][i]; const have = d[kind][i];
          if (want === '1' && have !== '1') cands.push([kind, i, '1', 0]);
          else if (want === '0' && have === '1') cands.push([kind, i, '2', 1]);
        }
        if (!cands.length) { msg = '선은 모두 맞아요. 고리가 이어졌는지 확인해 보세요'; ok = true; return draw(); }
        cands.sort((a, b) => a[3] - b[3] || Math.random() - 0.5);
        const [kind, i, val] = cands[0];
        d.hints = (d.hints || 0) + 1;
        return setEdge(kind, i, val, val === '1' ? '선 하나를 그어 드렸어요' : '잘못 그은 선 하나를 ×로 바꿨어요');
      }
      if (act === 'giveup') { if (!confirm('포기하고 답을 볼까요?')) return; d.gaveUp = true; addTime(); ctx.save(); draw(); return ctx.finish({ ask: false }); }
    };
    draw();
  },
};
