// 기사의 여행: 체스 나이트(L자 이동)로 판의 모든 칸을 한 번씩만 밟는 혼자 하는 퍼즐
//  아무 칸이나 눌러 시작 → 갈 수 있는 칸(L자, 아직 안 밟은 칸)을 차례로 누름. 모든 칸을 밟으면 완성
//  홀수 판(5×5, 7×7)은 귀퉁이와 같은 색 칸에서 시작해야 끝까지 갈 수 있음
//  도전 모드: 6×6 → 7×7 → 8×8 을 이어서 풂 (방송 도전과 같은 순서)
// session.data = { sizes:[판 크기들], stage, size, path:[밟은 칸 순서], elapsed, solved, gaveUp, hints }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
export const jumpsFrom = (N, i) => {
  const x = i % N; const y = Math.floor(i / N);
  return JUMPS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && a < N && b >= 0 && b < N).map(([a, b]) => b * N + a);
};
const POINTS = { 5: 10, 6: 15, 7: 20, 8: 30 };

// 지금 길에서 끝까지 이어지는 길을 찾음 (Warnsdorff 순서 + 되돌아가기, 시도 수 제한). 못 찾으면 null
export function solveFrom(N, path, limit = 150000) {
  const seen = new Uint8Array(N * N); path.forEach((i) => { seen[i] = 1; });
  const out = path.slice(); let nodes = 0;
  const deg = (i) => jumpsFrom(N, i).filter((j) => !seen[j]).length;
  const rec = () => {
    if (out.length === N * N) return true;
    if (++nodes > limit) return false;
    const cur = out[out.length - 1];
    const next = jumpsFrom(N, cur).filter((j) => !seen[j]).sort((a, b) => deg(a) - deg(b));
    for (const j of next) {
      seen[j] = 1; out.push(j);
      if (rec()) return true;
      seen[j] = 0; out.pop();
      if (nodes > limit) return false;
    }
    return false;
  };
  if (!path.length) return null;
  return rec() ? out : null;
}
const goodStart = (N, i) => N % 2 === 0 || ((i % N) + Math.floor(i / N)) % 2 === 0;

export default {
  id: 'knightour',
  name: '기사의 여행',
  guide: {
    players: '혼자', time: '3~15분',
    intro: '체스의 나이트처럼 L자로만 움직여서, 판의 모든 칸을 딱 한 번씩 밟는 퍼즐이에요. 수백 년 된 수학 퍼즐이기도 해요.',
    rules: [
      '아무 칸이나 눌러 나이트를 놓아요. 그 칸이 1번이에요.',
      '나이트는 한 방향으로 두 칸, 옆으로 한 칸(L자)씩 움직여요. 갈 수 있는 칸이 초록색으로 표시돼요.',
      '이미 밟은 칸에는 다시 갈 수 없어요. 모든 칸을 밟으면 완성이에요.',
      '5×5, 7×7처럼 홀수 판은 귀퉁이와 같은 색 칸에서 시작해야 끝까지 갈 수 있어요.',
      '도전 모드는 6×6 → 7×7 → 8×8을 차례로 풀어요. 앞 판을 완성해야 다음 판이 열려요.',
      '막히면 되돌리기로 몇 칸 물러나거나, 힌트로 다음 칸을 받을 수 있어요.',
    ],
    scoring: ['다 풀면 걸린 시간이 기록돼요. 점수는 판마다 5×5 10점, 6×6 15점, 7×7 20점, 8×8 30점이에요(힌트를 쓴 판은 반).'],
    tips: [
      '갈 수 있는 칸이 가장 적은 칸부터 밟으세요. 가장자리와 귀퉁이를 나중으로 미루면 거기서 막혀요.',
      '귀퉁이 칸은 들어가는 길이 두 개뿐이라, 귀퉁이 옆 칸을 먼저 다 써 버리면 귀퉁이를 못 밟게 돼요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  settingsFields: [
    { key: 'size', label: '판 크기', default: 6, options: [{ value: 5, label: '5×5' }, { value: 6, label: '6×6' }, { value: 7, label: '7×7' }, { value: 8, label: '8×8' }, { value: 0, label: '도전 (6→7→8)' }] },
  ],
  roundLabel: '문제',

  initData(players, settings) {
    const s = Number(settings?.size ?? 6);
    const sizes = s ? [s] : [6, 7, 8];
    return { sizes, stage: 0, size: sizes[0], path: [], cleared: [], elapsed: 0, solved: false, gaveUp: false, hints: 0, stageHints: 0 };
  },
  computeTotals(session) {
    const d = session.data;
    return [(d.cleared || []).reduce((n, c) => n + (c.hints ? Math.ceil(POINTS[c.size] / 2) : POINTS[c.size]), 0)];
  },
  incompleteCount(session) { const d = session.data; return d.solved || d.gaveUp ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const done = () => d.solved || d.gaveUp || session.status === 'finished';
    let msg = ''; let ok = false; let showSol = null;
    let last = Date.now();
    const addTime = () => { const now = Date.now(); if (!done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#kt-time');
      if (el && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const legal = () => {
      const N = d.size;
      if (!d.path.length) return new Set(Array.from({ length: N * N }, (_, i) => i));
      const seen = new Set(d.path);
      return new Set(jumpsFrom(N, d.path[d.path.length - 1]).filter((j) => !seen.has(j)));
    };
    const draw = () => {
      const N = d.size;
      const lg = done() ? new Set() : legal();
      const order = new Map((showSol || d.path).map((c, k) => [c, k + 1]));
      const cur = d.path[d.path.length - 1];
      const cells = Array.from({ length: N * N }, (_, i) => {
        const dark = ((i % N) + Math.floor(i / N)) % 2;
        const n = order.get(i);
        const cls = ['kt-c', dark ? 'dk' : '', n ? 'vis' : '', i === cur && !showSol ? 'cur' : '', d.path.length && lg.has(i) ? 'legal' : ''].join(' ');
        return `<button class="${cls}" data-i="${i}" aria-label="${i + 1}번 칸">${i === cur && !showSol ? '♞' : n ? `<small>${n}</small>` : ''}</button>`;
      }).join('');
      const stageTxt = d.sizes.length > 1 ? `도전 ${d.stage + 1}/${d.sizes.length} · ` : '';
      root.innerHTML = `<section class="card kt-card">
        <div class="quiz-head"><b>${stageTxt}${N}×${N}</b><span class="muted">${d.path.length}/${N * N}칸 · 힌트 ${d.hints} · <span id="kt-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">${d.sizes.length > 1 ? '도전 완성!' : '완성!'} ${fmtTime(d.elapsed)}</div>` : d.gaveUp ? `<div class="chess-status">포기했어요.${showSol ? ' 지금 길에서 이어지는 답을 보여 드려요.' : ''}</div>` : !d.path.length ? '<div class="chess-status">시작할 칸을 누르세요</div>' : ''}
        <div class="kt-board" style="--n:${N}">${cells}</div>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        ${done() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `<div class="chess-actions"><button class="btn small" data-act="undo" ${d.path.length ? '' : 'disabled'}>되돌리기</button><button class="btn small" data-act="hint" ${d.path.length ? '' : 'disabled'}>힌트</button><button class="btn small" data-act="check" ${d.path.length ? '' : 'disabled'}>끝까지 갈 수 있나?</button><button class="btn small" data-act="reset" ${d.path.length ? '' : 'disabled'}>처음부터</button><button class="btn small ghost" data-act="giveup">포기</button></div>`}
      </section>`;
    };
    const save = () => { addTime(); ctx.save(); draw(); };
    const step = (i) => {
      d.path.push(i);
      const N = d.size;
      if (d.path.length === N * N) {
        d.cleared.push({ size: N, hints: d.stageHints });
        if (d.stage + 1 < d.sizes.length) {
          d.stage++; d.size = d.sizes[d.stage]; d.path = []; d.stageHints = 0;
          msg = `${N}×${N} 완성! 다음은 ${d.size}×${d.size}예요`; ok = true;
          return save();
        }
        d.solved = true; msg = ''; save();
        return setTimeout(() => ctx.finish({ ask: false }), 1400);
      }
      if (!legal().size) { msg = '더 갈 수 있는 칸이 없어요. 되돌려 보세요'; ok = false; } else { msg = ''; }
      save();
    };

    root.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (done()) return;
      const act = b.dataset.act;
      const N = d.size;
      if (b.dataset.i != null) {
        const i = Number(b.dataset.i);
        if (!d.path.length) {
          if (!goodStart(N, i)) { msg = '홀수 판은 귀퉁이와 같은 색(밝은) 칸에서 시작해야 끝까지 갈 수 있어요'; ok = false; return draw(); }
          return step(i);
        }
        if (!legal().has(i)) { msg = d.path.includes(i) ? '이미 밟은 칸이에요' : 'L자로 갈 수 있는 칸(초록색)만 누를 수 있어요'; ok = false; return draw(); }
        return step(i);
      }
      if (act === 'undo') { d.path.pop(); msg = ''; return save(); }
      if (act === 'reset') { if (!confirm('이 판을 처음부터 다시 할까요?')) return; d.path = []; msg = ''; return save(); }
      if (act === 'check' || act === 'hint') {
        const sol = solveFrom(N, d.path);
        if (!sol) { msg = '지금 길로는 끝까지 갈 수 없어요(또는 너무 어려워 못 찾았어요). 몇 칸 되돌려 보세요'; ok = false; return draw(); }
        if (act === 'check') { msg = '네, 지금 길에서 끝까지 갈 수 있어요'; ok = true; return draw(); }
        d.hints++; d.stageHints++;
        msg = '다음 칸으로 한 칸 옮겨 드렸어요'; ok = true;
        const next = sol[d.path.length];
        d.path.push(next);
        if (d.path.length === N * N) { d.path.pop(); return step(next); }
        return save();
      }
      if (act === 'giveup') {
        if (!confirm('포기할까요?')) return;
        showSol = d.path.length ? solveFrom(N, d.path) : null;
        d.gaveUp = true; save(); return ctx.finish({ ask: false });
      }
    };
    draw();
  },
};
