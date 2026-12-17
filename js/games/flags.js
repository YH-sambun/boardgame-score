// 만국기: 국기가 한 장씩 지나간 뒤, 국기가 가득한 페이지에서 방금 나왔던 국기를 고르는 기억력 게임
//  국기가 한 장씩(보통 1초) 지나가고, 같은 묶음이 같은 순서로 3번 반복됨 → 페이지(보통 25장)에서 나왔던 국기(5장)를 60초 안에 고름
//  맞힌 국기 한 장에 1점, 틀려도 감점 없음 (고를 수 있는 장수는 정답 수만큼). 3라운드 합계
//  여럿이면 차례대로 한 사람씩 (사람마다 다른 국기)
//  쉬움 6장·15장 중 3장·2초씩 2번 / 보통 10장·25장 중 5장·1초씩 3번 / 어려움은 보통과 같고 비슷한 국기가 연달아·보기에 섞임
// session.data = { level, round, rounds, seat, scores:[], phase:'ready'|'show'|'pick'|'result', seq, page, answers, picked, done }
//  국기 그림: img/flags.webp (flag-icons, MIT 라이선스, img/flags-LICENSE.txt). 120×90 칸, 16열, 아래 CODES 순서
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const CODES = 'af al dz ad ao ag ar am au at az bs bh bd bb by be bz bj bt bo ba bw br bn bg bf bi cv kh cm ca cf td cl cn co km cg cd cr ci hr cu cy cz dk dj dm do ec eg sv gq er ee sz et fj fi fr ga gm ge de gh gr gd gt gn gw gy ht hn hu is in id ir iq ie il it jm jp jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mg mw my mv ml mt mh mr mu mx fm md mc mn me ma mz mm na nr np nl nz ni ne ng mk no om pk pw pa pg py pe ph pl pt qa ro ru rw kn lc vc ws sm st sa sn rs sc sl sg sk si sb so za ss es lk sd sr se ch sy tj tz th tl tg to tt tn tr tm tv ug ua ae gb us uy uz vu ve vn ye zm zw va ps'.split(' ');
const COLS = 16;
// 헷갈리기 쉬운 국기 묶음 (어려움)
const SIMILAR = [
  ['td', 'ro', 'ad', 'md'], ['id', 'mc', 'pl'], ['nl', 'lu', 'fr', 'ru', 'si', 'sk', 'rs', 'hr'], ['ie', 'ci', 'it', 'mx'], ['au', 'nz', 'tv', 'fj'],
  ['no', 'is', 'dk', 'fi', 'se'], ['co', 'ec', 've'], ['ml', 'gn', 'sn', 'cm'], ['bo', 'gh', 'et', 'lt'], ['ye', 'eg', 'sy', 'iq', 'sd'],
  ['ae', 'kw', 'jo', 'ps'], ['sv', 'ni', 'hn', 'gt'], ['ar', 'uy'], ['at', 'lv', 'lb'], ['cu', 'us', 'lr', 'my'], ['jp', 'bd', 'pw', 'kr'],
  ['bh', 'qa'], ['tr', 'tn'], ['ne', 'in'], ['ee', 'bw', 'sl'], ['cz', 'ph', 'bs'], ['dz', 'pk', 'mr'], ['ke', 'ss', 'sz'],
];
const LEVELS = [
  { name: '쉬움', n: 6, page: 15, ans: 3, ms: 2000, reps: 2 },
  { name: '보통', n: 10, page: 25, ans: 5, ms: 1000, reps: 3 },
  { name: '어려움', n: 10, page: 25, ans: 5, ms: 1000, reps: 3, similar: true },
];
const PICK_MS = 60000;
const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const groupOf = (c) => SIMILAR.find((g) => g.includes(c));

export function makeRound(level) {
  const L = LEVELS[level];
  let seq;
  if (L.similar) {
    // 비슷한 국기 묶음에서 두 장씩 이어 붙이고 나머지는 무작위
    seq = [];
    for (const g of shuffle(SIMILAR)) { if (seq.length >= L.n - 1) break; const two = shuffle(g).slice(0, 2); seq.push(...two); }
    const rest = shuffle(CODES.filter((c) => !seq.includes(c)));
    while (seq.length < L.n) seq.push(rest.pop());
    seq = seq.slice(0, L.n);
  } else seq = shuffle(CODES).slice(0, L.n);
  const answers = shuffle(seq).slice(0, L.ans);
  const pool = CODES.filter((c) => !seq.includes(c));
  let fill = [];
  if (L.similar) answers.forEach((a) => { const g = groupOf(a); if (g) fill.push(...g.filter((c) => pool.includes(c) && !fill.includes(c))); });
  fill = shuffle(fill).slice(0, Math.floor((L.page - L.ans) / 2));
  const others = shuffle(pool.filter((c) => !fill.includes(c))).slice(0, L.page - L.ans - fill.length);
  return { seq, answers, page: shuffle([...answers, ...fill, ...others]) };
}
const flag = (c, cls = '') => { const i = CODES.indexOf(c); return `<i class="fg ${cls}" style="--fx:${i % COLS};--fy:${Math.floor(i / COLS)}"></i>`; };

export default {
  id: 'flags',
  name: '만국기',
  guide: {
    players: '1~6명', time: '5~10분',
    intro: '국기가 한 장씩 빠르게 지나간 뒤, 국기가 가득한 페이지에서 방금 나왔던 국기를 골라요. 국기를 아는 것보다 기억력이 중요해요.',
    rules: [
      '국기가 한 장씩 1초만 나와요. 같은 묶음이 같은 순서로 3번 지나간 뒤 사라져요.',
      '국기가 가득한 페이지가 나오는데, 방금 나온 국기는 그중 몇 장뿐이에요. 눌러서 고르고, 다시 누르면 빠져요. 다 고르면 제출해요.',
      '제한 시간은 60초이고, 시간이 다 되면 고른 만큼만 채점해요. 고를 수 있는 장수는 정답 수만큼이에요.',
      '맞힌 국기 한 장에 1점, 틀려도 감점은 없어요. 제출하면 어떤 국기가 나왔고 무엇을 놓쳤는지 보여 줘요.',
      '한 판은 3라운드이고 점수를 더해요. 여럿이면 라운드마다 한 사람씩 차례로 해요(사람마다 다른 국기가 나와요).',
      '쉬움은 6장을 2초씩 2번 보고 15장 중 3장, 보통은 10장을 1초씩 3번 보고 25장 중 5장을 골라요. 어려움은 비슷한 국기가 연달아 나오고 보기에도 섞여요.',
    ],
    scoring: ['3라운드 동안 맞힌 국기 수가 점수예요.'],
    tips: [
      '국기 이름보다 색과 무늬(별, 십자, 가로줄·세로줄)를 짧은 말로 외우세요. "빨강 별", "파랑 십자"처럼요.',
      '세 번 반복되니까 첫 바퀴는 전체를 훑고, 둘째·셋째 바퀴에 헷갈리는 것만 다시 보세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  settingsFields: [
    { key: 'level', label: '난이도', default: 1, options: LEVELS.map((l, value) => ({ value, label: `${l.name} (${l.n}장 · ${l.page}장 중 ${l.ans}장${l.similar ? ' · 비슷한 국기' : ''})` })) },
  ],
  roundLabel: '라운드',

  initData(players, settings) {
    const level = Math.max(0, Math.min(2, Number(settings?.level ?? 1)));
    return { level, round: 1, rounds: 3, seat: 0, scores: players.map(() => 0), phase: 'ready', ...makeRound(level), picked: [], done: false };
  },
  computeTotals(session) { return session.data.scores.slice(); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const L = LEVELS[d.level];
    const over = () => d.done || session.status === 'finished';
    let timer = null; let showIdx = 0; let pickEnd = 0; let gained = 0;
    const stop = () => { clearInterval(timer); clearTimeout(timer); timer = null; };
    if (d.phase === 'show') d.phase = 'ready'; // 보던 중에 다시 열면 처음부터

    const startShow = () => {
      d.phase = 'show'; showIdx = 0; draw();
      const total = d.seq.length * L.reps;
      const stepShow = () => {
        if (!root.isConnected) return stop();
        showIdx++;
        if (showIdx >= total) { d.phase = 'pick'; d.picked = []; pickEnd = Date.now() + PICK_MS; ctx.save(); draw(); return startPickTimer(); }
        draw(); timer = setTimeout(stepShow, L.ms);
      };
      timer = setTimeout(stepShow, L.ms);
    };
    const startPickTimer = () => {
      stop();
      timer = setInterval(() => {
        if (!root.isConnected) return stop();
        const rest = pickEnd - Date.now();
        const el = root.querySelector('#fg-time'); if (el) el.textContent = `${Math.max(0, Math.ceil(rest / 1000))}초`;
        if (rest <= 0) submit();
      }, 250);
    };
    const submit = () => {
      stop();
      gained = d.picked.filter((c) => d.answers.includes(c)).length;
      d.scores[d.seat] += gained; d.phase = 'result'; ctx.save(); draw();
    };
    const next = () => {
      // 다음 사람, 모두 했으면 다음 라운드
      if (d.seat + 1 < players.length) d.seat++;
      else { d.seat = 0; d.round++; }
      if (d.round > d.rounds) { d.round = d.rounds; d.done = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 700); }
      Object.assign(d, makeRound(d.level), { phase: 'ready', picked: [] });
      ctx.save(); draw();
    };

    const draw = () => {
      const who = players[d.seat];
      let body = '';
      if (over()) {
        const best = Math.max(...d.scores);
        body = `<div class="chess-status done">끝! ${players.length > 1 ? `${players.filter((_, i) => d.scores[i] === best).map((p) => esc(p.name)).join(', ')} 승리` : `${best}장 맞힘`}</div>
          ${session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}`;
      } else if (d.phase === 'ready') {
        body = `<div class="fg-ready"><p>${players.length > 1 ? `<b>${esc(who.name)}</b>님 차례예요` : '준비되면 시작하세요'}</p>
          <p class="muted">국기 ${d.seq.length}장이 ${L.ms / 1000}초씩, ${L.reps}번 지나가요</p></div>
          <button class="btn primary block" data-act="start">시작</button>`;
      } else if (d.phase === 'show') {
        const c = d.seq[showIdx % d.seq.length];
        body = `<div class="fg-show">${flag(c, 'big')}</div><p class="center muted">${Math.floor(showIdx / d.seq.length) + 1}번째 바퀴 · ${showIdx % d.seq.length + 1}/${d.seq.length}</p>`;
      } else if (d.phase === 'pick') {
        body = `<div class="chess-status">나왔던 국기 <b>${d.answers.length}장</b>을 고르세요 (${d.picked.length}/${d.answers.length}) · <span id="fg-time">${Math.max(0, Math.ceil((pickEnd - Date.now()) / 1000))}초</span></div>
          <div class="fg-page">${d.page.map((c) => `<button class="fg-opt ${d.picked.includes(c) ? 'on' : ''}" data-c="${c}">${flag(c)}</button>`).join('')}</div>
          <button class="btn primary block" data-act="submit">제출</button>`;
      } else if (d.phase === 'result') {
        body = `<div class="chess-status ${gained ? 'done ok' : ''}">${esc(who.name)}: ${gained}/${d.answers.length}장 맞힘</div>
          <div class="fg-page">${d.page.map((c) => { const a = d.answers.includes(c); const p = d.picked.includes(c); return `<span class="fg-opt ${a && p ? 'hit' : a ? 'miss' : p ? 'wrong' : 'dim'}">${flag(c)}</span>`; }).join('')}</div>
          <p class="muted center fg-legend"><span class="fg-k hit"></span>맞힘 <span class="fg-k miss"></span>놓침 <span class="fg-k wrong"></span>틀림</p>
          <p class="center muted">지나간 국기</p><div class="fg-seq">${d.seq.map((c) => flag(c)).join('')}</div>
          <button class="btn primary block" data-act="next">${d.seat + 1 >= players.length && d.round >= d.rounds ? '결과 보기' : '다음'}</button>`;
      }
      root.innerHTML = `<section class="card fg-card">
        <div class="quiz-head"><b>라운드 ${d.round}/${d.rounds}</b><span class="muted">${L.name}</span></div>
        ${players.length > 1 ? `<div class="omok-players">${players.map((p, i) => `<span class="${!over() && i === d.seat ? 'turn' : ''}">${esc(p.name)} <small class="muted">${d.scores[i]}점</small></span>`).join('')}</div>` : ''}
        ${body}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (act === 'start' && d.phase === 'ready') return startShow();
      if (b.dataset.c && d.phase === 'pick') {
        const c = b.dataset.c;
        if (d.picked.includes(c)) d.picked = d.picked.filter((x) => x !== c);
        else if (d.picked.length < d.answers.length) d.picked.push(c);
        return draw();
      }
      if (act === 'submit' && d.phase === 'pick') return submit();
      if (act === 'next' && d.phase === 'result') return next();
    };
    draw();
  },
};
