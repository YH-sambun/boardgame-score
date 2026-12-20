// 돼지 저금통: 저금통에 검정·흰 동전이 몇 개 들었는지 기억으로 맞히고, 남의 답을 의심하는 4인 기억·심리 게임
//  4명이 각자 위·아래 두 칸 선반을 가짐. 처음에 저금통 1~4번은 각자의 아래 칸, 5번은 첫 사람의 위 칸. 모든 저금통은 검정 1 + 흰색 1로 시작
//  차례(위 칸에 저금통이 있는 사람): 아래 칸 저금통에 동전 1~5개를 몰래 넣고(몇 개인지는 모두 앎) 다른 사람에게 넘김 → 받은 사람의 위 칸
//    넘긴 사람의 위 칸 저금통은 아래 칸으로 내려옴
//  받은 사람은 그 저금통 안의 검정(다음 문제는 흰색, 번갈아) 동전 개수를 말함
//  다른 사람은 의심할 수 있음(첫 사람만). 열어서 답이 틀렸으면 의심한 사람 +1, 답한 사람 -1 / 맞았으면 의심한 사람 -1
//    연 저금통은 빠지고, 점수를 잃은 사람이 새 저금통(검정 1 + 흰색 1)을 위 칸에 받아 다음 차례가 됨. 의심이 없으면 받은 사람이 다음 차례
//  12문제를 하거나(빠른 판), 누군가 5점이 되고 꼴찌가 한 명이면 끝(방송 규칙). 메모 금지
//  4명보다 적게 고르면 나머지 자리는 컴퓨터
// session.data = { rule, banks:{ id: { b, w, hist:[{ by, b, w }] } }, lower:[], upper:[], nextId, phase, mover, receiver, bank, color, answer, q, scores, log, done }
import { isCpu, cpuPlayers } from './cpu.js?v=202612201433';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SEATS = 4;
const QUICK_Q = 12;
const COLOR = { b: '검정', w: '흰색' };

// 컴퓨터가 아는 범위: 처음 1개 + 자기가 넣은 것은 확실, 남이 넣은 것은 개수만 앎
export function rangeFor(bank, seat, color) {
  let known = 1; let unknown = 0;
  bank.hist.forEach((h) => { if (h.by === seat) known += h[color]; else unknown += h.b + h.w; });
  return { min: known, max: known + unknown, est: known + unknown / 2 };
}
const newBank = () => ({ b: 1, w: 1, hist: [] });

export default {
  id: 'piggybank',
  name: '돼지 저금통',
  guide: {
    players: '4명 (모자라면 컴퓨터)', time: '15~20분',
    intro: '저금통마다 검정·흰 동전이 몇 개 들었는지 기억해서 맞히고, 남의 답이 틀렸다 싶으면 의심하는 기억·심리 게임이에요. 메모 없이 기억만으로 해요.',
    rules: [
      '네 명이 각자 위·아래 두 칸 선반을 가져요. 처음에 저금통 1~4번은 각자의 아래 칸에, 5번은 첫 사람의 위 칸에 놓여요. 모든 저금통은 검정 1개, 흰색 1개로 시작해요.',
      '위 칸에 저금통이 있는 사람이 차례예요. 아래 칸 저금통에 검정·흰 동전을 합쳐 1~5개 몰래 넣고 다른 사람에게 넘겨요. 몇 개 넣었는지는 모두 알지만 색은 넣은 사람만 알아요.',
      '넘긴 저금통은 받은 사람의 위 칸에 놓이고, 넘긴 사람의 위 칸 저금통은 아래 칸으로 내려와요.',
      '받은 사람은 그 저금통 안에 검정 동전이 몇 개인지 말해요. 다음 문제는 흰색, 그다음은 검정… 번갈아 가요.',
      '다른 사람은 그 답을 의심할 수 있어요(먼저 누른 한 명만). 열어 봐서 답이 틀렸으면 의심한 사람 +1점, 답한 사람 -1점. 맞았으면 의심한 사람이 -1점이에요.',
      '연 저금통은 빠지고, 점수를 잃은 사람이 새 저금통(검정 1, 흰색 1)을 위 칸에 받아 다음 차례가 돼요. 아무도 의심하지 않으면 받은 사람이 다음 차례예요.',
      `빠른 판은 ${QUICK_Q}문제 뒤 점수가 가장 높은 사람이 이겨요. 방송 규칙은 누군가 5점이 되고 꼴찌가 한 명일 때 끝나요.`,
      '한 기기로 할 때는 동전을 넣는 사람만 화면을 봐요. 4명보다 적으면 나머지 자리는 컴퓨터가 맡아요.',
    ],
    scoring: ['점수가 가장 높은 사람이 이겨요.'],
    tips: [
      '저금통마다 지금까지 넣은 동전 수가 보여요. 내가 넣은 색과 열려서 밝혀진 것을 합쳐 범위를 좁혀 보세요.',
      '받을 사람이 잘 모를 것 같은 저금통에 색을 한쪽으로 몰아 넣으면 틀리기 쉬워요.',
      '확실히 틀린 답(가능한 범위 밖의 숫자)이 나오면 바로 의심하세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  pickHint: '4명이 하는 게임이에요. 적게 고르면 나머지 자리는 컴퓨터가 맡아요.',
  settingsFields: [
    { key: 'rule', label: '끝나는 때', default: 'quick', options: [{ value: 'quick', label: `${QUICK_Q}문제 (빠른 판)` }, { value: 'tv', label: '5점 먼저 (방송 규칙)' }] },
  ],
  preparePlayers(ps) { return ps.length < SEATS ? [...ps, ...cpuPlayers(SEATS - ps.length)] : ps.slice(0, SEATS); },
  roundLabel: '문제',

  initData(players, settings) {
    const banks = {}; for (let i = 1; i <= 5; i++) banks[i] = newBank();
    return {
      rule: settings?.rule === 'tv' ? 'tv' : 'quick', banks, lower: [1, 2, 3, 4], upper: [5, null, null, null], nextId: 6,
      phase: 'add', mover: 0, receiver: -1, bank: null, color: 'b', answer: null, q: 0, scores: players.map(() => 0), log: [], done: false,
    };
  },
  computeTotals(session) { return session.data.scores.slice(); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const humans = players.map((p, i) => i).filter((i) => !isCpu(players[i]));
    const over = () => d.done || session.status === 'finished';
    let peek = humans.length === 1; // 동전 넣는 화면을 보고 있는지 (여럿이면 '보기'를 눌러야 함)
    let addB = 0; let addW = 0; let to = -1;
    let msg = ''; let timer = null;
    const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(() => { if (root.isConnected) fn(); }, ms); };

    const checkEnd = () => {
      if (d.rule === 'quick') return d.q >= QUICK_Q;
      const max = Math.max(...d.scores); const min = Math.min(...d.scores);
      return max >= 5 && d.scores.filter((s) => s === min).length === 1;
    };
    const endOrNext = () => {
      if (checkEnd()) { d.done = true; d.phase = 'end'; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 900); }
      d.phase = 'add'; d.answer = null; peek = humans.length === 1; addB = 0; addW = 0; to = -1;
      ctx.save(); draw(); step();
    };

    // 동전 넣고 넘기기
    const doAdd = (b, w, target) => {
      const s = d.mover;
      const id = d.lower[s];
      const bank = d.banks[id];
      bank.b += b; bank.w += w; bank.hist.push({ by: s, b, w });
      d.upper[target] = id;
      d.lower[s] = d.upper[s]; d.upper[s] = null;
      d.receiver = target; d.bank = id; d.phase = 'answer';
      d.log.push(`${players[s].name} → ${players[target].name}: ${id}번에 ${b + w}개`);
      msg = ''; ctx.save(); draw(); step();
    };
    const doAnswer = (n) => { d.answer = n; d.phase = 'challenge'; ctx.save(); draw(); step(); };
    const doChallenge = (c) => {
      const bank = d.banks[d.bank];
      const truth = bank[d.color];
      const r = d.receiver;
      let loser;
      if (c < 0) {
        msg = `아무도 의심하지 않았어요. ${players[r].name}님 차례예요`;
        d.mover = r;
      } else if (truth !== d.answer) {
        d.scores[c]++; d.scores[r]--; loser = r;
        msg = `${players[c].name}님 의심 성공! 열어 보니 ${COLOR[d.color]} ${truth}개 (검정 ${bank.b} · 흰색 ${bank.w})`;
      } else {
        d.scores[c]--; loser = c;
        msg = `${players[c].name}님 의심 실패. 정말 ${COLOR[d.color]} ${truth}개였어요 (검정 ${bank.b} · 흰색 ${bank.w})`;
      }
      if (c >= 0) {
        // 연 저금통은 빼고, 점수를 잃은 사람이 새 저금통을 위 칸에 받아 다음 차례
        d.upper[r] = null; delete d.banks[d.bank];
        const id = d.nextId++; d.banks[id] = newBank();
        d.upper[loser] = id; d.mover = loser;
      }
      d.log.push(`${players[r].name}: ${COLOR[d.color]} ${d.answer}개${c >= 0 ? ` · ${players[c].name} 의심 → ${truth}개` : ''}`);
      d.q++; d.color = d.color === 'b' ? 'w' : 'b';
      d.phase = 'shown'; ctx.save(); draw(); step();
    };

    // 컴퓨터 차례 처리
    const step = () => {
      if (over()) return;
      if (d.phase === 'add' && isCpu(players[d.mover])) {
        later(() => {
          const n = 1 + Math.floor(Math.random() * 5);
          const b = Math.random() < 0.3 ? (Math.random() < 0.5 ? 0 : n) : Math.floor(Math.random() * (n + 1));
          const others = players.map((p, i) => i).filter((i) => i !== d.mover);
          doAdd(b, n - b, others[Math.floor(Math.random() * others.length)]);
        }, 900);
      } else if (d.phase === 'answer' && isCpu(players[d.receiver])) {
        later(() => {
          const rg = rangeFor(d.banks[d.bank], d.receiver, d.color);
          const slip = Math.random() < 0.25 ? (Math.random() < 0.5 ? -1 : 1) : 0;
          doAnswer(Math.max(rg.min, Math.min(rg.max, Math.round(rg.est) + slip)));
        }, 900);
      } else if (d.phase === 'challenge') {
        // 사람이 먼저 누를 수 있게 잠깐 기다린 뒤, 컴퓨터가 의심할지 정함
        const cpus = players.map((p, i) => i).filter((i) => isCpu(players[i]) && i !== d.receiver);
        const pick = cpus.find((i) => {
          const rg = rangeFor(d.banks[d.bank], i, d.color);
          if (d.answer < rg.min || d.answer > rg.max) return true;
          return Math.abs(d.answer - rg.est) > Math.max(1.5, (rg.max - rg.min) / 3) && Math.random() < 0.5;
        });
        const humanCanChallenge = humans.some((i) => i !== d.receiver);
        if (pick != null) later(() => doChallenge(pick), humanCanChallenge ? 3500 : 1200);
        else if (!humanCanChallenge) later(() => doChallenge(-1), 1200);
      }
    };

    const shelf = (i) => {
      const u = d.upper[i]; const l = d.lower[i];
      const bk = (id, cls) => (id == null ? `<div class="pg-bank empty ${cls}"></div>` : `<div class="pg-bank ${cls} ${id === d.bank && d.phase !== 'add' ? 'hot' : ''}"><b>${id}번</b><small>${d.banks[id].b + d.banks[id].w}개</small></div>`);
      const turn = (d.phase === 'add' && d.mover === i) || ((d.phase === 'answer' || d.phase === 'challenge') && d.receiver === i);
      return `<div class="pg-seat ${turn ? 'turn' : ''}"><div class="pg-name">${esc(players[i].name)}<br><b>${d.scores[i]}점</b></div>${bk(u, 'up')}${bk(l, 'down')}</div>`;
    };
    const panel = () => {
      if (over()) {
        const best = Math.max(...d.scores);
        return `<div class="chess-status done">끝! ${players.filter((_, i) => d.scores[i] === best).map((p) => esc(p.name)).join(', ')} 승리</div>
          ${session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}`;
      }
      if (d.phase === 'add') {
        const s = d.mover; const id = d.lower[s];
        if (isCpu(players[s])) return `<div class="chess-status">${esc(players[s].name)}이(가) 동전을 넣는 중…</div>`;
        if (!peek) return `<div class="pg-pass"><p><b>${esc(players[s].name)}</b>님 차례예요</p><p class="muted">다른 사람은 화면을 보지 마세요</p><button class="btn primary" data-act="peek">${esc(players[s].name)}님, 보기</button></div>`;
        const n = addB + addW;
        return `<div class="chess-status">${esc(players[s].name)}님 · 아래 칸 ${id}번에 동전 1~5개를 넣고 넘기세요</div>
          <div class="pg-add">
            <div class="pg-coin b">검정 <button class="btn small" data-add="b-">−</button><b>${addB}</b><button class="btn small" data-add="b+" ${n >= 5 ? 'disabled' : ''}>+</button></div>
            <div class="pg-coin w">흰색 <button class="btn small" data-add="w-">−</button><b>${addW}</b><button class="btn small" data-add="w+" ${n >= 5 ? 'disabled' : ''}>+</button></div>
          </div>
          <p class="center">누구에게 넘길까요?</p>
          <div class="pg-to">${players.map((p, i) => (i === s ? '' : `<button class="btn small ${to === i ? 'primary' : ''}" data-to="${i}">${esc(p.name)}</button>`)).join('')}</div>
          <button class="btn primary block" data-act="give" ${n >= 1 && to >= 0 ? '' : 'disabled'}>${n}개 넣고 넘기기</button>`;
      }
      if (d.phase === 'answer') {
        const r = d.receiver;
        if (isCpu(players[r])) return `<div class="chess-status">${esc(players[r].name)}이(가) 생각 중…</div>`;
        const total = d.banks[d.bank].b + d.banks[d.bank].w;
        return `<div class="chess-status"><b>${esc(players[r].name)}</b>님, ${d.bank}번 저금통 안의 <b class="pg-c ${d.color}">${COLOR[d.color]}</b> 동전은 몇 개?</div>
          <div class="pg-nums">${Array.from({ length: total + 1 }, (_, n) => `<button class="btn small" data-ans="${n}">${n}</button>`).join('')}</div>`;
      }
      if (d.phase === 'challenge') {
        const r = d.receiver;
        return `<div class="chess-status">${esc(players[r].name)}: "${d.bank}번 안에 ${COLOR[d.color]} <b>${d.answer}개</b>"</div>
          <p class="center muted">의심하는 사람은 자기 이름을 누르세요</p>
          <div class="pg-to">${players.map((p, i) => (i === r || isCpu(p) ? '' : `<button class="btn small danger" data-ch="${i}">${esc(p.name)} 의심</button>`)).join('')}
          ${humans.some((i) => i !== r) ? '<button class="btn small" data-ch="-1">아무도 의심 안 함</button>' : ''}</div>`;
      }
      if (d.phase === 'shown') return `<button class="btn primary block" data-act="next">${checkEnd() ? '결과 보기' : '다음'}</button>`;
      return '';
    };
    const draw = () => {
      root.innerHTML = `<section class="card pg-card">
        <div class="quiz-head"><b>${d.rule === 'quick' ? `문제 ${Math.min(d.q + 1, QUICK_Q)}/${QUICK_Q}` : `문제 ${d.q + 1} · 5점 먼저`}</b><span class="muted">다음 질문: ${COLOR[d.color]}</span></div>
        <div class="pg-shelves">${players.map((_, i) => shelf(i)).join('')}</div>
        ${msg ? `<p class="quiz-msg ok">${esc(msg)}</p>` : ''}
        ${panel()}
        ${d.log.length ? `<ul class="ta-log">${d.log.slice(-4).reverse().map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (act === 'peek') { peek = true; return draw(); }
      if (b.dataset.add) {
        const [c, op] = [b.dataset.add[0], b.dataset.add[1]];
        const n = addB + addW;
        if (c === 'b') addB = Math.max(0, addB + (op === '+' ? (n < 5 ? 1 : 0) : -1));
        else addW = Math.max(0, addW + (op === '+' ? (n < 5 ? 1 : 0) : -1));
        return draw();
      }
      if (b.dataset.to != null) { to = Number(b.dataset.to); return draw(); }
      if (act === 'give' && d.phase === 'add' && addB + addW >= 1 && to >= 0) { const t = to; return doAdd(addB, addW, t); }
      if (b.dataset.ans != null && d.phase === 'answer') return doAnswer(Number(b.dataset.ans));
      if (b.dataset.ch != null && d.phase === 'challenge') { clearTimeout(timer); return doChallenge(Number(b.dataset.ch)); }
      if (act === 'next' && d.phase === 'shown') { msg = ''; return endOrNext(); }
    };
    draw();
    // 이어서 열었을 때 '결과 확인' 단계가 아니면 컴퓨터 차례를 이어 감
    step();
  },
};
