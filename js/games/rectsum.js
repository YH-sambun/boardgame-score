// 네모 합 찾기: 숫자판에서 안의 숫자 합이 목표 수가 되는 네모(직사각형)가 몇 개인지 맞히는 순발력 게임
//  빈칸은 0으로 치고 네모 안에 들어가도 됨. 1칸짜리도 네모. 한 화면을 같이 보고, 답을 아는 사람이 자기 이름(버저)을 누르고 개수를 입력
//  틀리면 그 문제는 다시 못 맞힘. 맞히면 1점. 혼자면 맞힌 문제 수가 점수
// session.data = { size, maxQ, qs:[{ grid:[숫자|0], target, answer, log:[{ p, guess, ok }], done }] }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 목표 합이 되는 모든 네모 [x1, y1, x2, y2]
export function findRects(grid, N, target) {
  const out = [];
  for (let y1 = 0; y1 < N; y1++) for (let x1 = 0; x1 < N; x1++) {
    for (let y2 = y1; y2 < N; y2++) for (let x2 = x1; x2 < N; x2++) {
      let s = 0;
      for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) s += grid[y * N + x];
      if (s === target) out.push([x1, y1, x2, y2]);
    }
  }
  return out;
}
export function makeQuestion(N) {
  for (let t = 0; t < 500; t++) {
    const grid = Array.from({ length: N * N }, () => (Math.random() < 0.22 ? 0 : 1 + Math.floor(Math.random() * 9)));
    const target = 6 + Math.floor(Math.random() * (N >= 6 ? 14 : 10));
    const answer = findRects(grid, N, target).length;
    if (answer >= 2 && answer <= (N >= 6 ? 14 : 10)) return { grid, target, answer, log: [], done: false };
  }
  const grid = Array.from({ length: N * N }, (_, i) => (i % 9) + 1);
  return { grid, target: 9, answer: findRects(grid, N, 9).length, log: [], done: false };
}
const scoresOf = (session) => {
  const sc = session.players.map(() => 0);
  for (const q of session.data.qs) for (const l of q.log) if (l.ok) sc[l.p] += 1;
  return sc;
};

export default {
  id: 'rectsum',
  name: '네모네모세기',
  guide: {
    players: '1~6명', time: '5~15분',
    intro: '숫자판을 보고, 안에 든 숫자를 더하면 목표 수가 되는 네모가 몇 개인지 가장 먼저 맞히는 게임이에요.',
    rules: [
      '문제가 나오면 숫자판과 목표 수가 공개돼요.',
      '가로·세로로 반듯한 네모(직사각형)를 골랐을 때 안의 숫자 합이 목표 수와 같으면 하나로 세요. 1칸짜리도 네모예요.',
      '빈칸은 0으로 쳐요. 네모 안에 빈칸이 들어가도 돼요.',
      '답을 알면 자기 이름 버튼(버저)을 누르고 개수를 입력해요. 버저를 누른 사람만 답할 수 있어요.',
      '틀리면 그 문제는 다시 답할 수 없어요. 모두 틀리거나 "정답 보기"를 누르면 정답 네모를 하나씩 보여 줘요.',
      '판에서 두 칸을 차례로 누르면 그 두 칸을 모서리로 하는 네모의 합을 바로 보여 줘요. 셀 때 써 보세요.',
    ],
    scoring: ['맞히면 1점이에요. 정한 문제 수가 끝나면 점수가 가장 높은 사람이 이겨요.'],
    tips: [
      '1칸짜리부터 세고, 가로 2칸·세로 2칸… 처럼 크기별로 차례로 세면 빠뜨리지 않아요.',
      '빈칸 옆에 있는 네모는 빈칸을 붙여도 합이 같으니 개수가 늘어나요. 놓치기 쉬워요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  pickHint: '함께 할 사람을 모두 고르세요. 한 화면을 같이 보고 해요. 혼자 해도 돼요.',
  settingsFields: [
    { key: 'size', label: '판 크기', default: 5, options: [4, 5, 6].map((v) => ({ value: v, label: `${v}×${v}${v === 4 ? ' (쉬움)' : v === 6 ? ' (어려움)' : ''}` })) },
    { key: 'maxQ', label: '문제 수', default: 5, options: [3, 5, 7, 10].map((v) => ({ value: v, label: `${v}문제` })) },
  ],
  roundLabel: '문제',

  initData(players, settings) {
    const size = Number(settings?.size ?? 5);
    return { size, maxQ: Number(settings?.maxQ ?? 5), qs: [makeQuestion(size)] };
  },
  computeTotals: scoresOf,
  incompleteCount(session) { const d = session.data; return d.maxQ - d.qs.filter((q) => q.done).length; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const N = d.size;
    const players = session.players;
    const n = players.length;
    const readonly = session.status === 'finished';
    let buzz = n === 1 ? 0 : null; // 답하는 사람
    let typed = '';
    let corner = null; let rect = null; // 합 보기 도구
    let showIdx = 0;
    let msg = ''; let ok = false;
    const cur = () => d.qs[d.qs.length - 1];
    const locked = (p) => cur().log.some((l) => l.p === p && !l.ok);
    const allDone = () => d.qs.length >= d.maxQ && cur().done;

    const rectSum = (r) => { let s = 0; for (let y = r[1]; y <= r[3]; y++) for (let x = r[0]; x <= r[2]; x++) s += cur().grid[y * N + x]; return s; };
    const inRect = (r, i) => r && i % N >= r[0] && i % N <= r[2] && Math.floor(i / N) >= r[1] && Math.floor(i / N) <= r[3];

    const gridHtml = () => {
      const q = cur();
      const sol = q.done ? findRects(q.grid, N, q.target) : [];
      const hl = q.done && sol.length ? sol[showIdx % sol.length] : rect;
      return `<div class="rs-grid" style="grid-template-columns:repeat(${N},1fr)">${q.grid.map((v, i) => `<button class="rs-cell ${v ? '' : 'blank'} ${inRect(hl, i) ? (q.done ? 'sol' : 'hl') : ''} ${corner === i ? 'corner' : ''}" data-cell="${i}">${v || ''}</button>`).join('')}</div>`;
    };

    const answerHtml = () => {
      const q = cur();
      if (readonly) return '';
      if (q.done) {
        const sol = findRects(q.grid, N, q.target);
        return `<div class="rs-reveal"><p class="center">정답은 <b>${q.answer}개</b>${sol.length ? ` · ${showIdx % sol.length + 1}번째 네모를 보여 주는 중` : ''}</p>
          <div class="chess-actions">${sol.length > 1 ? '<button class="btn small" data-act="nextsol">다음 네모 보기</button>' : ''}
          ${allDone() ? '<button class="btn primary" data-act="finish">전적에 기록</button>' : '<button class="btn primary" data-act="nextq">다음 문제</button>'}</div></div>`;
      }
      if (buzz == null) {
        return `<p class="center muted">답을 알면 자기 이름을 누르세요</p><div class="rs-buzz">${players.map((p, i) => `<button class="btn ${locked(i) ? '' : 'primary'}" data-buzz="${i}" ${locked(i) ? 'disabled' : ''}>🔔 ${esc(p.name)}</button>`).join('')}</div>
          <div class="chess-actions"><button class="btn small ghost" data-act="reveal">정답 보기</button></div>`;
      }
      return `<div class="rs-answer"><p class="center"><b>${esc(players[buzz].name)}</b>님, 네모가 몇 개예요?</p>
        <div class="rs-typed">${typed || '<span class="muted">?</span>'}<small>개</small></div>
        <div class="eg-pad rs-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((k) => `<button class="key" data-k="${k}">${k}</button>`).join('')}
          <button class="key ghost" data-act="del">지우기</button><button class="key enter" data-act="answer" ${typed ? '' : 'disabled'}>정답!</button></div>
        ${n > 1 ? '<div class="chess-actions"><button class="btn small ghost" data-act="cancel">취소</button></div>' : '<div class="chess-actions"><button class="btn small ghost" data-act="reveal">모르겠어요 (정답 보기)</button></div>'}</div>`;
    };

    const draw = () => {
      const q = cur();
      const sc = scoresOf(session);
      root.innerHTML = `<section class="card rs-card">
        <div class="quiz-head"><b>${d.qs.length} / ${d.maxQ} 문제</b><span class="muted">${players.map((p, i) => `${esc(p.name)} ${sc[i]}`).join(' · ')}</span></div>
        <div class="rs-layout"><div>
          <div class="rs-target">목표 <b>${q.target}</b></div>
          ${gridHtml()}
          <p class="center muted rs-tool">${!q.done && rect ? `고른 네모의 합: <b>${rectSum(rect)}</b>${rectSum(rect) === q.target ? ' ✓' : ''}` : !q.done ? '두 칸을 차례로 누르면 그 네모의 합을 보여 줘요' : ''}</p>
        </div><div>
          <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
          ${answerHtml()}
          ${q.log.length ? `<p class="muted center">${q.log.map((l) => `${esc(players[l.p].name)} ${l.guess}개 ${l.ok ? '⭕' : '❌'}`).join(' · ')}</p>` : ''}
        </div></div>
      </section>`;
    };

    const reveal = () => { cur().done = true; buzz = null; typed = ''; rect = null; corner = null; showIdx = 0; };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (readonly) return;
      const q = cur();
      if (b.dataset.cell != null) {
        if (q.done) return;
        const i = Number(b.dataset.cell);
        if (corner == null || rect) { corner = i; rect = null; }
        else {
          const a = corner;
          rect = [Math.min(a % N, i % N), Math.min(Math.floor(a / N), Math.floor(i / N)), Math.max(a % N, i % N), Math.max(Math.floor(a / N), Math.floor(i / N))];
          corner = null;
        }
        return draw();
      }
      if (act === 'nextsol') { showIdx++; return draw(); }
      if (act === 'nextq') { if (d.qs.length >= d.maxQ) return; d.qs.push(makeQuestion(N)); buzz = n === 1 ? 0 : null; msg = ''; ctx.save(); return draw(); }
      if (q.done) return;
      if (act === 'reveal') { reveal(); msg = ''; ctx.save(); draw(); if (allDone()) setTimeout(() => ctx.finish({ ask: false }), 1800); return; }
      if (b.dataset.buzz != null) { buzz = Number(b.dataset.buzz); typed = ''; msg = ''; return draw(); }
      if (act === 'cancel') { buzz = null; typed = ''; return draw(); }
      if (b.dataset.k != null) { if (typed.length < 3) typed = String(Number(typed + b.dataset.k)); return draw(); }
      if (act === 'del') { typed = typed.slice(0, -1); return draw(); }
      if (act === 'answer' && typed && buzz != null) {
        const guess = Number(typed); const right = guess === q.answer;
        q.log.push({ p: buzz, guess, ok: right });
        msg = right ? `${players[buzz].name} 정답! +1점` : `${players[buzz].name} 오답 (${guess}개)`; ok = right;
        if (right || players.every((_, i) => locked(i))) reveal();
        else { buzz = null; typed = ''; }
        if (n === 1 && !q.done) reveal();
        ctx.save(); draw();
        if (allDone()) setTimeout(() => ctx.finish({ ask: false }), 1800);
      }
    };
    draw();
  },
};
