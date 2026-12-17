// 비밀 코드: A~Z 카드 26장(숫자 1~26, 색 5종, 도형 5종) 중에서 조건을 모두 만족하는 네 장을 찾는 추리 퍼즐
//  색과 도형은 문제마다 새로 섞임. 조건은 답이 딱 하나가 되도록 앱이 만듦. 답은 알파벳 순서로 네 글자
//  한 화면을 같이 보고, 찾은 사람이 자기 이름(버저)을 누르고 카드 네 장을 고름. 틀리면 그 문제는 다시 못 냄
// session.data = { maxQ, qs:[{ colors:[26], shapes:[26], conds:[{ t, k?, v }], answer:'ABCD', log:[{ p, code, ok }], done, started }] }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const COLOR_NAMES = ['빨강', '노랑', '초록', '파랑', '보라'];
const COLOR_HEX = ['#d8342c', '#f2b705', '#2f8a4c', '#2453b8', '#7a4b8c'];
const SHAPE_NAMES = ['동그라미', '세모', '네모', '마름모', '별'];
const SHAPE_SVG = [
  '<circle cx="20" cy="20" r="12"/>',
  '<polygon points="20,7 33,31 7,31"/>',
  '<rect x="8" y="8" width="24" height="24" rx="2"/>',
  '<polygon points="20,5 35,20 20,35 5,20"/>',
  '<polygon points="20,5 24.3,15.5 35,16 26.8,23 29.5,34 20,28 10.5,34 13.2,23 5,16 15.7,15.5"/>',
];

// 모든 네 장 조합 (14950개)
let COMBOS = null;
function combos() {
  if (COMBOS) return COMBOS;
  COMBOS = [];
  for (let a = 0; a < 26; a++) for (let b = a + 1; b < 26; b++) for (let c = b + 1; c < 26; c++) for (let d = c + 1; d < 26; d++) COMBOS.push([a, b, c, d]);
  return COMBOS;
}
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 조건 하나가 조합에 맞는지
function holds(q, cond, set) {
  const nums = set.map((i) => i + 1);
  switch (cond.t) {
    case 'sum': return nums.reduce((a, b) => a + b, 0) === cond.v;
    case 'colors': return new Set(set.map((i) => q.colors[i])).size === cond.v;
    case 'shapes': return new Set(set.map((i) => q.shapes[i])).size === cond.v;
    case 'colorN': return set.filter((i) => q.colors[i] === cond.k).length === cond.v;
    case 'shapeN': return set.filter((i) => q.shapes[i] === cond.k).length === cond.v;
    case 'even': return nums.filter((x) => x % 2 === 0).length === cond.v;
    case 'max': return Math.max(...nums) === cond.v;
    case 'min': return Math.min(...nums) === cond.v;
    case 'vowel': return set.filter((i) => 'AEIOU'.includes(LETTERS[i])).length === cond.v;
    default: return true;
  }
}
export function condText(c) {
  switch (c.t) {
    case 'sum': return `카드 네 장에 적힌 숫자의 합은 ${c.v}`;
    case 'colors': return `사용된 카드의 색은 모두 ${c.v}종류`;
    case 'shapes': return `사용된 카드의 도형은 모두 ${c.v}종류`;
    case 'colorN': return `${COLOR_NAMES[c.k]} 카드는 정확히 ${c.v}장`;
    case 'shapeN': return `${SHAPE_NAMES[c.k]} 카드는 정확히 ${c.v}장`;
    case 'even': return `짝수 카드는 정확히 ${c.v}장`;
    case 'max': return `가장 큰 숫자는 ${c.v}`;
    case 'min': return `가장 작은 숫자는 ${c.v}`;
    case 'vowel': return `모음(A·E·I·O·U) 카드는 정확히 ${c.v}장`;
    default: return '';
  }
}
// 답에서 나올 수 있는 조건 하나 (종류를 고르면 값은 답에서 계산)
function condFrom(q, ans, t) {
  const nums = ans.map((i) => i + 1);
  const k5 = Math.floor(Math.random() * 5);
  switch (t) {
    case 'sum': return { t, v: nums.reduce((a, b) => a + b, 0) };
    case 'colors': return { t, v: new Set(ans.map((i) => q.colors[i])).size };
    case 'shapes': return { t, v: new Set(ans.map((i) => q.shapes[i])).size };
    case 'colorN': return { t, k: k5, v: ans.filter((i) => q.colors[i] === k5).length };
    case 'shapeN': return { t, k: k5, v: ans.filter((i) => q.shapes[i] === k5).length };
    case 'even': return { t, v: nums.filter((x) => x % 2 === 0).length };
    case 'max': return { t, v: Math.max(...nums) };
    case 'min': return { t, v: Math.min(...nums) };
    case 'vowel': return { t, v: ans.filter((i) => 'AEIOU'.includes(LETTERS[i])).length };
    default: return null;
  }
}
// 답이 하나뿐이 되도록 조건을 쌓아 문제를 만듦 (조건 3~6개)
export function makeQuestion() {
  for (let tries = 0; tries < 60; tries++) {
    const colors = shuffle([0, 1, 2, 3, 4, ...Array.from({ length: 21 }, () => Math.floor(Math.random() * 5))]);
    const shapes = shuffle([0, 1, 2, 3, 4, ...Array.from({ length: 21 }, () => Math.floor(Math.random() * 5))]);
    const q = { colors, shapes };
    const ans = shuffle([...Array(26).keys()]).slice(0, 4).sort((a, b) => a - b);
    let cand = combos();
    const conds = [];
    const pool = ['colors', 'shapes', 'colorN', 'shapeN', 'even', 'max', 'min', 'vowel', 'colorN', 'shapeN'];
    const first = condFrom(q, ans, 'sum');
    conds.push(first); cand = cand.filter((s) => holds(q, first, s));
    for (let k = 0; k < 12 && cand.length > 1 && conds.length < 6; k++) {
      const c = condFrom(q, ans, pool[Math.floor(Math.random() * pool.length)]);
      if (conds.some((x) => x.t === c.t && x.k === c.k)) continue;
      const next = cand.filter((s) => holds(q, c, s));
      if (next.length === cand.length) continue; // 아무것도 줄이지 못하는 조건은 버림
      conds.push(c); cand = next;
    }
    if (cand.length === 1 && conds.length >= 3) return { colors, shapes, conds, answer: ans.map((i) => LETTERS[i]).join(''), log: [], done: false, started: Date.now() };
  }
  return null;
}
const scoresOf = (session) => {
  const sc = session.players.map(() => 0);
  for (const q of session.data.qs) for (const l of q.log) if (l.ok) sc[l.p] += 1;
  return sc;
};

export const cardHtml = (q, i, extra = '') => `<span class="sc-face" style="--cc:${COLOR_HEX[q.colors[i]]}"><svg viewBox="0 0 40 40" aria-hidden="true"><g fill="var(--cc)">${SHAPE_SVG[q.shapes[i]]}</g></svg><b>${LETTERS[i]}</b><small>${i + 1}</small>${extra}</span>`;

export default {
  id: 'seccode',
  name: '비밀 코드',
  guide: {
    players: '1~6명', time: '5~15분',
    intro: 'A부터 Z까지 카드 26장 중에서, 주어진 조건을 모두 만족하는 네 장을 가장 먼저 찾는 추리 게임이에요. 답은 하나뿐이에요.',
    rules: [
      '카드는 A~Z 26장이고 A는 1, B는 2 … Z는 26이에요. 알파벳과 숫자는 늘 같아요.',
      '카드마다 색(5종)과 도형(5종)이 있어요. 색과 도형은 문제마다 새로 섞여요.',
      '조건을 모두 만족하는 네 장을 찾으세요. 답은 알파벳 순서로 정렬한 네 글자예요(카드를 누르면 자동으로 정렬돼요).',
      '찾았으면 자기 이름(버저)을 누르고 카드 네 장을 고른 뒤 "정답!"을 눌러요.',
      '틀리면 그 문제는 다시 낼 수 없어요. 맞히면 1점을 얻고 다음 문제로 넘어가요.',
    ],
    scoring: ['맞힌 문제마다 1점이에요. 정한 문제 수가 끝나면 점수가 가장 높은 사람이 이겨요.', '혼자 할 때는 맞힌 문제 수와 걸린 시간이 남아요.'],
    tips: [
      '숫자 합 조건과 "가장 큰/작은 숫자" 조건을 먼저 보면 후보가 확 줄어요.',
      '"정확히 0장" 조건은 그 색이나 도형 카드를 모두 지울 수 있어 강력해요.',
      '카드를 눌러 두면 고른 카드의 합·색·도형 수를 아래에 보여 줘요. 조건과 비교해 보세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  pickHint: '함께 할 사람을 모두 고르세요. 한 화면을 같이 보고 해요. 혼자 해도 돼요.',
  settingsFields: [
    { key: 'maxQ', label: '문제 수', default: 3, options: [1, 3, 5].map((v) => ({ value: v, label: `${v}문제` })) },
  ],
  roundLabel: '문제',

  initData(players, settings) { return { maxQ: Number(settings?.maxQ ?? 3), qs: [makeQuestion()] }; },
  computeTotals: scoresOf,
  incompleteCount(session) { const d = session.data; return d.maxQ - d.qs.filter((q) => q.done).length; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const n = players.length;
    const readonly = session.status === 'finished';
    let buzz = n === 1 ? 0 : null;
    let pick = [];
    let msg = ''; let ok = false;
    const cur = () => d.qs[d.qs.length - 1];
    const locked = (p) => cur().log.some((l) => l.p === p && !l.ok);
    const allDone = () => d.qs.length >= d.maxQ && cur().done;
    const code = () => pick.slice().sort((a, b) => a - b).map((i) => LETTERS[i]).join('');
    const fmtSec = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

    const summary = () => {
      if (!pick.length) return '';
      const q = cur();
      const nums = pick.map((i) => i + 1);
      return `고른 카드 합 <b>${nums.reduce((a, b) => a + b, 0)}</b> · 색 ${new Set(pick.map((i) => q.colors[i])).size}종 · 도형 ${new Set(pick.map((i) => q.shapes[i])).size}종 · 짝수 ${nums.filter((x) => x % 2 === 0).length}장`;
    };

    const draw = () => {
      const q = cur();
      const sc = scoresOf(session);
      const ans = q.done ? [...q.answer].map((ch) => LETTERS.indexOf(ch)) : [];
      const canPick = !readonly && !q.done && buzz != null;
      root.innerHTML = `<section class="card sc-card">
        <div class="quiz-head"><b>${d.qs.length} / ${d.maxQ} 문제</b><span class="muted">${players.map((p, i) => `${esc(p.name)} ${sc[i]}`).join(' · ')}</span></div>
        <div class="sc-layout"><div>
          <ol class="sc-conds">${q.conds.map((c) => `<li>${esc(condText(c))}</li>`).join('')}</ol>
          <p class="muted sc-hint">조건을 모두 만족하는 네 글자 코드를 알파벳 순서로 찾으세요</p>
        </div><div>
          <div class="sc-grid">${[...Array(26).keys()].map((i) => `<button class="sc-card-btn ${pick.includes(i) ? 'sel' : ''} ${ans.includes(i) ? 'ans' : ''}" data-i="${i}" ${canPick ? '' : 'tabindex="-1"'}>${cardHtml(q, i)}</button>`).join('')}</div>
          <p class="center muted">${summary()}</p>
          <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
          ${readonly ? '' : q.done ? `<p class="center">정답 <b class="eg-ans">${q.answer}</b></p><div class="chess-actions">${allDone() ? '<button class="btn primary" data-act="finish">전적에 기록</button>' : '<button class="btn primary" data-act="nextq">다음 문제</button>'}</div>`
            : buzz == null ? `<p class="center muted">찾았으면 자기 이름을 누르세요</p><div class="rs-buzz">${players.map((p, i) => `<button class="btn ${locked(i) ? '' : 'primary'}" data-buzz="${i}" ${locked(i) ? 'disabled' : ''}>🔔 ${esc(p.name)}</button>`).join('')}</div><div class="chess-actions"><button class="btn small ghost" data-act="reveal">정답 보기</button></div>`
              : `<p class="center"><b>${esc(players[buzz].name)}</b>님, 카드 네 장을 고르세요 · <b class="eg-ans">${code() || '····'}</b></p>
                <div class="chess-actions">${n > 1 ? '<button class="btn small ghost" data-act="cancel">취소</button>' : '<button class="btn small ghost" data-act="reveal">포기하고 정답 보기</button>'}<button class="btn small" data-act="clear" ${pick.length ? '' : 'disabled'}>다시 고르기</button><button class="btn primary" data-act="answer" ${pick.length === 4 ? '' : 'disabled'}>정답!</button></div>`}
          ${q.log.length ? `<p class="muted center">${q.log.map((l) => `${esc(players[l.p].name)} ${l.code} ${l.ok ? `⭕ ${l.ms ? fmtSec(l.ms) : ''}` : '❌'}`).join(' · ')}</p>` : ''}
        </div></div>
      </section>`;
    };

    const finishQ = () => { cur().done = true; buzz = null; pick = []; };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (readonly) return;
      const q = cur();
      if (act === 'nextq') { if (d.qs.length >= d.maxQ) return; d.qs.push(makeQuestion()); buzz = n === 1 ? 0 : null; msg = ''; ctx.save(); return draw(); }
      if (q.done) return;
      if (b.dataset.i != null) {
        // 버저 전에도 카드를 눌러 합을 확인해 볼 수 있게 (혼자일 땐 바로 고르기)
        if (buzz == null && n > 1) { msg = '먼저 자기 이름을 누르세요'; ok = false; return draw(); }
        const i = Number(b.dataset.i); const k = pick.indexOf(i);
        if (k >= 0) pick.splice(k, 1); else if (pick.length < 4) pick.push(i);
        msg = ''; return draw();
      }
      if (act === 'reveal') { finishQ(); msg = ''; ctx.save(); draw(); if (allDone()) setTimeout(() => ctx.finish({ ask: false }), 1800); return; }
      if (b.dataset.buzz != null) { buzz = Number(b.dataset.buzz); pick = []; msg = ''; return draw(); }
      if (act === 'cancel') { buzz = null; pick = []; return draw(); }
      if (act === 'clear') { pick = []; return draw(); }
      if (act === 'answer' && pick.length === 4) {
        const c = code(); const right = c === q.answer;
        q.log.push({ p: buzz, code: c, ok: right, ms: right ? Date.now() - (q.started || Date.now()) : 0 });
        msg = right ? `${players[buzz].name} 정답! +1점` : `${players[buzz].name} 오답 (${c})`; ok = right;
        if (right || players.every((_, i) => locked(i))) finishQ();
        else { buzz = n === 1 ? 0 : null; pick = []; }
        ctx.save(); draw();
        if (allDone()) setTimeout(() => ctx.finish({ ask: false }), 1800);
      }
    };
    draw();
  },
};
