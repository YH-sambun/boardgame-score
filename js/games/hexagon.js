// 헥사곤: 육각 19칸의 숫자를 외운 뒤, 뒤집힌 판에서 합이 목표가 되는 일직선 세 칸을 찾는 기억 게임
//  1) 외우기: 숫자를 보여 줌 (쉬움 60초 1~5 / 보통 30초 1~7 / 어려움 20초 1~10). 다 외웠으면 먼저 뒤집어도 됨
//  2) 찾기: 칸이 A~S 글자로 뒤집히고 목표 숫자가 나옴. 일직선(가로, 대각선 두 방향)으로 이웃한 세 칸의 합이 목표인 조합을 찾음
//     정답 +1, 오답 -1 (일직선이 아님, 합이 틀림, 이미 나온 조합). 여럿이면 이름을 먼저 누르고 제출 (같은 조합은 먼저 낸 사람만)
//  3) 다 찾거나 「다 찾았어요」, 또는 90초 동안 제출이 없으면 숫자를 보여 주며 정답 공개 → 다음 라운드. 5라운드
// session.data = { level, round, rounds, nums:[19], target, phase:'memo'|'find'|'reveal', found:[{key, seat}], scores:[], log:[] }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LEVELS = [
  { name: '쉬움', memo: 60, max: 5 },
  { name: '보통', memo: 30, max: 7 },
  { name: '어려움', memo: 20, max: 10 },
];
const IDLE = 90;
const LETTERS = 'ABCDEFGHIJKLMNOPQRS';
// 칸 좌표 (축 좌표 q, r). 줄마다 3·4·5·4·3칸
export const CELLS = [];
for (let r = -2; r <= 2; r++) for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) CELLS.push([q, r]);
const idxOf = (q, r) => CELLS.findIndex(([a, b]) => a === q && b === r);
// 일직선으로 이웃한 세 칸 조합 (가로, 대각선 두 방향)
export const TRIPLES = [];
CELLS.forEach(([q, r], i) => {
  [[1, 0], [0, 1], [-1, 1]].forEach(([dq, dr]) => {
    const b = idxOf(q + dq, r + dr); const c = idxOf(q + 2 * dq, r + 2 * dr);
    if (b >= 0 && c >= 0) TRIPLES.push([i, b, c]);
  });
});
const keyOf = (cells) => cells.slice().sort((a, b) => a - b).join('-');
const TRIPLE_KEYS = new Set(TRIPLES.map(keyOf));
export const answersOf = (nums, target) => TRIPLES.filter((t) => t.reduce((s, i) => s + nums[i], 0) === target).map(keyOf);

// 새 라운드: 정답이 2~4개인 목표가 있으면 그중에서, 없으면 1개 이상인 목표에서 고름
export function makeRound(level) {
  const L = LEVELS[level];
  for (;;) {
    const nums = CELLS.map(() => 1 + Math.floor(Math.random() * L.max));
    const counts = new Map();
    TRIPLES.forEach((t) => { const s = t.reduce((a, i) => a + nums[i], 0); counts.set(s, (counts.get(s) || 0) + 1); });
    const good = [...counts].filter(([, n]) => n >= 2 && n <= 4).map(([s]) => s);
    const ok = good.length ? good : [...counts.keys()];
    if (ok.length) return { nums, target: ok[Math.floor(Math.random() * ok.length)] };
  }
}

export default {
  id: 'hexagon',
  name: '헥사곤',
  guide: {
    players: '1~4명', time: '10분',
    intro: '육각형 19칸의 숫자를 잠깐 보고 외운 뒤, 숫자가 가려진 판에서 합이 목표 숫자가 되는 일직선 세 칸을 찾는 기억력 게임이에요.',
    rules: [
      '판은 육각형 19칸이 3·4·5·4·3칸씩 다섯 줄로 놓여 있어요. 앞면은 숫자, 뒷면은 A~S 글자예요.',
      '라운드마다 먼저 숫자를 봐요. 보통은 30초(쉬움 60초, 어려움 20초)이고, 다 외웠으면 「외웠어요」로 먼저 뒤집어도 돼요.',
      '뒤집히면 목표 숫자가 나와요. 일직선(가로, 대각선 두 방향)으로 이웃한 세 칸의 합이 목표가 되는 조합을 찾아 세 칸을 누르고 제출해요. 누르는 순서는 상관없어요.',
      '정답은 +1점, 오답은 -1점이에요. 일직선이 아니거나, 합이 틀리거나, 이미 나온 조합을 또 내면 오답이에요. 정답이 몇 개인지는 알려 주지 않아요.',
      '여럿이 하면 찾은 사람이 자기 이름을 먼저 누르고 세 칸을 골라 제출해요. 같은 조합은 먼저 낸 사람만 점수를 얻어요.',
      `전부 찾거나 「다 찾았어요」를 누르거나 ${IDLE}초 동안 제출이 없으면 숫자를 다시 보여 주며 정답을 공개해요. 5라운드를 해요.`,
      '쉬움은 숫자가 1~5이고 찾은 세 칸이 판에 계속 보여요. 보통은 1~7, 어려움은 1~10이에요.',
    ],
    scoring: ['5라운드 점수를 더해 가장 높은 사람이 이겨요.'],
    tips: [
      '19칸을 다 외우지 않아도 돼요. 가장 큰 수와 가장 작은 수의 자리를 먼저 외우면 목표가 아주 크거나 작을 때 도움이 돼요.',
      '한 칸씩보다 한 줄을 이어진 숫자(예: 3-5-2)로 읽으면 더 잘 외워져요.',
      '자신 없으면 제출하지 마세요. 틀리면 1점이 깎여 하나 찾은 것이 사라져요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  settingsFields: [
    { key: 'level', label: '난이도', default: 1, options: LEVELS.map((l, value) => ({ value, label: `${l.name} (${l.memo}초, 1~${l.max})` })) },
  ],
  roundLabel: '라운드',

  initData(players, settings) {
    const level = Math.max(0, Math.min(2, Number(settings?.level ?? 1)));
    const r = makeRound(level);
    return { level, round: 1, rounds: 5, nums: r.nums, target: r.target, phase: 'memo', found: [], wrong: [], scores: players.map(() => 0), done: false };
  },
  computeTotals(session) { return session.data.scores.slice(); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const L = LEVELS[d.level];
    const multi = players.length > 1;
    let pick = []; let seat = multi ? -1 : 0;
    let msg = ''; let ok = false;
    let deadline = Date.now() + (d.phase === 'memo' ? L.memo : IDLE) * 1000;
    const over = () => d.done || session.status === 'finished';

    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); return; }
      if (over() || d.phase === 'reveal') return;
      const left = Math.ceil((deadline - Date.now()) / 1000);
      const el = root.querySelector('#hx-time');
      if (el) el.textContent = `${Math.max(0, left)}초`;
      if (left <= 0) { if (d.phase === 'memo') flip(); else reveal(); }
    }, 250);

    const answers = () => answersOf(d.nums, d.target);
    const flip = () => { d.phase = 'find'; deadline = Date.now() + IDLE * 1000; pick = []; msg = ''; ctx.save(); draw(); };
    const reveal = () => { d.phase = 'reveal'; pick = []; ctx.save(); draw(); };
    const next = () => {
      if (d.round >= d.rounds) { d.done = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 600); }
      const r = makeRound(d.level);
      Object.assign(d, { round: d.round + 1, nums: r.nums, target: r.target, phase: 'memo', found: [], wrong: [] });
      deadline = Date.now() + L.memo * 1000; msg = ''; seat = multi ? -1 : 0;
      ctx.save(); draw();
    };

    const svg = () => {
      const S = 20; const W = Math.sqrt(3) * S;
      const ans = new Set(answers());
      const foundCells = new Set(d.found.flatMap((f) => f.key.split('-').map(Number)));
      const showNum = d.phase !== 'find';
      const shapes = CELLS.map(([q, r], i) => {
        const cx = 100 + W * (q + r / 2); const cy = 80 + 1.5 * S * r;
        const pts = Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 30); return `${(cx + (S - 1) * Math.cos(a)).toFixed(1)},${(cy + (S - 1) * Math.sin(a)).toFixed(1)}`; }).join(' ');
        const inAns = d.phase === 'reveal' && [...ans].some((k) => k.split('-').map(Number).includes(i));
        const keep = d.phase === 'find' && d.level === 0 && foundCells.has(i);
        const cls = ['hx-c', pick.includes(i) ? 'pick' : '', inAns ? 'ans' : '', keep ? 'found' : '', showNum ? 'num' : ''].join(' ');
        const label = showNum || keep ? d.nums[i] : LETTERS[i];
        return `<g class="${cls}" data-i="${i}" role="button" aria-label="${LETTERS[i]}칸"><polygon points="${pts}"/><text x="${cx}" y="${cy + 1}">${label}</text></g>`;
      }).join('');
      return `<svg class="hx-board" viewBox="0 0 200 160">${shapes}</svg>`;
    };
    const status = () => {
      if (d.done) {
        const best = Math.max(...d.scores);
        return `끝! ${players.filter((_, i) => d.scores[i] === best).map((p) => esc(p.name)).join(', ')} ${multi ? '승리' : `${best}점`}`;
      }
      if (d.phase === 'memo') return `숫자를 외우세요 · <span id="hx-time">${Math.max(0, Math.ceil((deadline - Date.now()) / 1000))}초</span>`;
      if (d.phase === 'find') return `목표 <b class="hx-target">${d.target}</b> · 남은 시간 <span id="hx-time">${Math.max(0, Math.ceil((deadline - Date.now()) / 1000))}초</span>`;
      const n = answers().length;
      return `목표 ${d.target}: 정답 ${n}개 중 ${d.found.length}개 찾음`;
    };
    const draw = () => {
      const allAns = answers();
      const pickTxt = pick.map((i) => LETTERS[i]).join(' + ');
      root.innerHTML = `<section class="card hx-card">
        <div class="quiz-head"><b>라운드 ${d.round}/${d.rounds}</b><span class="muted">${L.name}</span></div>
        ${multi || d.done ? `<div class="omok-players">${players.map((p, i) => `<button class="hx-seat ${seat === i ? 'on' : ''}" data-seat="${i}" ${d.phase !== 'find' || over() ? 'disabled' : ''}>${esc(p.name)} <b>${d.scores[i]}</b></button>`).join('')}</div>` : `<div class="hx-solo">점수 <b>${d.scores[0]}</b></div>`}
        <div class="chess-status ${d.done ? 'done' : ''}">${status()}</div>
        ${svg()}
        ${d.phase === 'find' && !over() ? `<p class="hx-pick">${pickTxt || (multi && seat < 0 ? '찾은 사람이 이름을 누르세요' : '세 칸을 누르세요')}</p>` : ''}
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        ${d.phase === 'reveal' && !over() ? `<p class="muted center">${allAns.map((k) => `<span class="hx-ans ${d.found.some((f) => f.key === k) ? 'got' : ''}">${k.split('-').map((i) => `${LETTERS[i]}(${d.nums[i]})`).join('+')}</span>`).join(' ')}</p>` : ''}
        <div class="chess-actions">
          ${over() ? (session.status !== 'finished' ? '<button class="btn primary small" data-act="finish">전적에 기록</button>' : '')
            : d.phase === 'memo' ? '<button class="btn primary small" data-act="flip">외웠어요</button>'
            : d.phase === 'find' ? `<button class="btn small" data-act="clear" ${pick.length ? '' : 'disabled'}>다시 고르기</button><button class="btn primary small" data-act="submit" ${pick.length === 3 && seat >= 0 ? '' : 'disabled'}>제출</button><button class="btn small ghost" data-act="reveal">다 찾았어요</button>`
            : `<button class="btn primary small" data-act="next">${d.round >= d.rounds ? '결과 보기' : '다음 라운드'}</button>`}
        </div>
      </section>`;
    };

    const submit = () => {
      const key = keyOf(pick);
      const who = players[seat].name;
      const sum = pick.reduce((s, i) => s + d.nums[i], 0);
      let good = false;
      if (!TRIPLE_KEYS.has(key)) msg = `${who}: 일직선으로 이웃한 세 칸이 아니에요 (-1)`;
      else if (d.found.some((f) => f.key === key)) msg = `${who}: 이미 나온 조합이에요 (-1)`;
      else if (sum !== d.target) msg = `${who}: 합이 ${d.target}이 아니에요 (-1)`;
      else { good = true; msg = `${who}: 정답! (+1)`; d.found.push({ key, seat }); }
      ok = good;
      d.scores[seat] += good ? 1 : -1;
      pick = []; if (multi) seat = -1;
      deadline = Date.now() + IDLE * 1000;
      if (good && d.found.length >= answers().length) { msg += ' 모두 찾았어요'; return reveal(); }
      ctx.save(); draw();
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      const act = b?.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (act === 'flip') return flip();
      if (act === 'reveal') { if (!confirm('정답을 공개하고 이번 라운드를 마칠까요?')) return; return reveal(); }
      if (act === 'next') return next();
      if (act === 'clear') { pick = []; return draw(); }
      if (act === 'submit') { if (pick.length === 3 && seat >= 0) submit(); return; }
      if (b?.dataset.seat != null) { seat = Number(b.dataset.seat); msg = ''; return draw(); }
      const g = e.target.closest('[data-i]');
      if (!g || d.phase !== 'find') return;
      if (multi && seat < 0) { msg = '먼저 찾은 사람 이름을 누르세요'; ok = false; return draw(); }
      const i = Number(g.dataset.i);
      if (pick.includes(i)) pick = pick.filter((x) => x !== i);
      else if (pick.length < 3) pick.push(i);
      msg = ''; draw();
    };
    draw();
  },
};
