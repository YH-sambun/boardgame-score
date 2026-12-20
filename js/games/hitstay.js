// 히트 스테이: 숫자 카드 합을 그 판의 한계 숫자에 가깝게, 넘지 않게 맞춰 칩을 따는 베팅 게임
//  카드 35장: 7×1, 6×2, 5×3, 4×4, 3×5, 2×6, 1×7, -1×7. 칩 30개로 시작, 판마다 기본 칩(10판마다 +1)을 냄
//  한계 숫자(5~12 주사위) → 카드 3장 받고 1장 공개 → 1차 베팅 → 차례로 히트(1장 더, 공개)/스테이 → 2차 베팅 → 공개
//  한계를 넘으면 최하위. 안 넘은 사람 중 합이 크면 승, 같으면 카드가 많은 쪽, 그래도 같으면(또는 모두 넘으면) 나눠 가짐
//  한 판에 걸 수 있는 칩은 그 판을 시작할 때 칩이 가장 적은 사람의 칩까지. 한 기기를 돌려 가며(가림막), 혼자면 컴퓨터와
// session.data = { chips:[], no, maxRounds, start, h:{ deck, limit, cards:[[{ v, up }]], folded:[], put:[], bet, cap, toAct, acted:[], stayed:[], phase, res, pot }, log:[] }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612200156';
import { ensureStyle } from './poker-core.js?v=202612200156';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DECK = [7, 6, 6, 5, 5, 5, 4, 4, 4, 4, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1];
const START_CHIPS = 30;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sumOf = (cs) => cs.reduce((a, c) => a + c.v, 0);
const baseBet = (no) => 1 + Math.floor((no - 1) / 10);

// 판 결과: 이긴 자리들 (모두 넘었으면 남은 사람 모두)
export function showdown(cards, folded, limit) {
  const live = cards.map((_, i) => i).filter((i) => !folded[i] && cards[i].length);
  const ok = live.filter((i) => sumOf(cards[i]) <= limit);
  if (!ok.length) return live;
  const key = (i) => sumOf(cards[i]) * 100 + cards[i].length;
  const top = Math.max(...ok.map(key));
  return ok.filter((i) => key(i) === top);
}

export default {
  id: 'hitstay',
  name: '히트, 스테이',
  guide: {
    players: '2~6명 (1명이면 컴퓨터와)', time: '15~30분',
    intro: '숫자 카드 합을 그 판의 한계 숫자에 최대한 가깝게, 하지만 넘지 않게 맞추는 베팅 게임이에요. 칩이 떨어지면 탈락이에요.',
    rules: [
      '카드는 7(1장)·6(2장)·5(3장)·4(4장)·3(5장)·2(6장)·1(7장)·-1(7장)로 모두 35장이에요. 모두 칩 30개로 시작해요.',
      '판마다 기본 칩 1개를 내요. 10판이 지날 때마다 기본 칩이 1개씩 늘어요. 선은 판마다 왼쪽으로 넘어가요.',
      '5~12 주사위를 굴려 그 판의 "한계 숫자"를 정해요. 카드 합이 이 숫자를 넘으면 안 돼요.',
      '카드를 3장씩 받고, 그중 1장을 골라 모두에게 공개해요.',
      '선부터 1차 베팅: 체크(아무도 안 걸었을 때 넘기기)·콜(같은 만큼)·레이즈(더 많이)·포기. 한 판에 걸 수 있는 칩은 그 판을 시작할 때 칩이 가장 적은 사람의 칩까지예요.',
      '베팅에 남은 사람은 선부터 돌아가며 히트(카드 1장 더 받기, 공개)나 스테이(그만 받기)를 골라요. 모두 스테이하거나 카드가 떨어질 때까지 반복해요.',
      '2차 베팅 뒤 모두 카드를 공개해요. 한계를 넘은 사람은 최하위, 넘지 않은 사람 중 합이 큰 사람이 칩을 모두 가져가요.',
      '합이 같으면 카드가 많은 사람이 이겨요. 카드 수까지 같거나 모두 한계를 넘으면 칩을 똑같이 나누고, 남는 칩은 선에 가까운 사람부터 가져가요.',
      '칩이 0개가 되면 탈락이에요. 한 명만 남거나 정한 판 수가 끝나면 게임이 끝나요.',
    ],
    scoring: ['게임이 끝났을 때 남은 칩이 점수예요.'],
    tips: [
      '-1 카드가 7장이나 있어요. 한계에 딱 붙었을 때도 히트로 -1을 노려 볼 수 있어요.',
      '공개 카드와 히트한 카드는 모두에게 보여요. 남은 카드 구성을 세어 보면 위험을 계산할 수 있어요.',
      '7은 한 장뿐이에요. 7이 이미 나왔다면 큰 카드가 나올 확률이 확 줄어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  pickHint: '함께 할 사람을 고르세요. 혼자면 컴퓨터와, 여럿이면 한 기기를 돌려 가며 해요.',
  settingsFields: [
    { key: 'cpus', label: '컴퓨터 인원', default: 2, show: ({ count }) => count < 6, options: [0, 1, 2, 3].map((v) => ({ value: v, label: v ? `${v}명` : '없음' })) },
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
    { key: 'maxRounds', label: '판 수', default: 20, options: [10, 20, 30].map((v) => ({ value: v, label: `${v}판` })) },
  ],
  preparePlayers(ps, settings) {
    const want = Math.max(2 - ps.length, Number(settings?.cpus ?? 0));
    const k = Math.max(0, Math.min(want, 6 - ps.length));
    return k ? [...ps, ...cpuPlayers(k)] : ps;
  },
  roundLabel: '판',

  initData(players, settings) {
    return { chips: players.map(() => START_CHIPS), no: 0, maxRounds: Number(settings?.maxRounds ?? 20), start: players.length - 1, h: null, log: [], done: false };
  },
  computeTotals(session) { return session.data.chips.slice(); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    ensureStyle();
    const d = session.data;
    const players = session.players;
    const n = players.length;
    const level = levelOf(session);
    const humans = players.map((p, i) => (isCpu(p) ? -1 : i)).filter((i) => i >= 0);
    const curtain = humans.length > 1;
    let openFor = curtain ? null : humans[0];
    let raiseBy = 1;
    let busy = false;
    let msg = '';
    const over = () => d.done || session.status === 'finished';
    const alive = () => [...Array(n).keys()].filter((i) => d.chips[i] > 0);
    const nextFrom = (i, ok) => { for (let k = 1; k <= n; k++) { const j = (i + k) % n; if (ok(j)) return j; } return null; };

    const newHand = () => {
      const live = alive();
      if (live.length <= 1 || d.no >= d.maxRounds) { d.done = true; d.h = null; return; }
      d.no++;
      d.start = nextFrom(d.start, (j) => d.chips[j] > 0);
      const deck = shuffle(DECK.slice());
      const base = baseBet(d.no);
      const h = { deck, limit: 5 + Math.floor(Math.random() * 8), cards: players.map(() => []), folded: players.map((_, i) => d.chips[i] <= 0), put: players.map(() => 0), bet: 0, cap: 0, toAct: null, acted: [], stayed: [], phase: 'reveal', res: null, pot: 0 };
      h.cap = Math.min(...live.map((i) => d.chips[i]));
      for (const i of live) {
        const a = Math.min(base, d.chips[i]);
        d.chips[i] -= a; h.put[i] = a; h.pot += a;
        h.cards[i] = [deck.pop(), deck.pop(), deck.pop()].map((v) => ({ v, up: false }));
      }
      h.bet = Math.max(...h.put);
      h.toAct = d.start;
      d.h = h;
      msg = `${d.no}판 · 한계 숫자 ${h.limit} · 기본 칩 ${base}`;
    };
    if (!d.h && !d.done) { newHand(); ctx.save(); }

    const h = () => d.h;
    const inHand = (i) => !h().folded[i] && h().cards[i].length > 0;
    const live = () => [...Array(n).keys()].filter(inHand);
    const order = () => { const out = []; for (let k = 0; k < n; k++) { const j = (d.start + k) % n; if (inHand(j)) out.push(j); } return out; };

    // ── 단계 넘기기 ──
    const startBetting = (phase) => {
      const H = h(); H.phase = phase; H.acted = []; H.toAct = order()[0];
      if (live().length <= 1) return endHand();
      // 더 걸 수 있는 사람이 없으면 건너뜀
      if (live().every((i) => H.put[i] >= H.cap) || live().filter((i) => d.chips[i] > 0).length === 0) return afterBetting();
    };
    const afterBetting = () => {
      const H = h();
      if (live().length <= 1) return endHand();
      if (H.phase === 'bet1') { H.phase = 'hit'; H.stayed = []; H.toAct = order()[0]; return; }
      endHand();
    };
    const bettingDone = () => { const H = h(); return live().every((i) => H.acted.includes(i) && (H.put[i] === H.bet || d.chips[i] === 0)); };
    const advanceBet = () => {
      const H = h();
      if (live().length <= 1 || bettingDone()) return afterBetting();
      H.toAct = nextFrom(H.toAct, (j) => inHand(j) && !(H.acted.includes(j) && (H.put[j] === H.bet || d.chips[j] === 0)));
      if (H.toAct == null) afterBetting();
    };
    const betAct = (i, act, amt = 0) => {
      const H = h();
      if (act === 'fold') { H.folded[i] = true; msg = `${players[i].name} 포기`; }
      else {
        const target = act === 'raise' ? Math.min(H.cap, H.bet + amt) : H.bet;
        const add = Math.min(d.chips[i], target - H.put[i]);
        d.chips[i] -= add; H.put[i] += add; H.pot += add;
        if (act === 'raise' && H.put[i] > H.bet) { H.bet = H.put[i]; H.acted = []; msg = `${players[i].name} 레이즈 → ${H.bet}`; }
        else msg = add ? `${players[i].name} 콜` : `${players[i].name} 체크`;
      }
      H.acted.push(i);
      advanceBet();
    };
    const revealAct = (i, k) => {
      const H = h(); H.cards[i][k].up = true;
      const next = order().find((j) => !H.cards[j].some((c) => c.up));
      if (next == null) { startBetting('bet1'); msg = '모두 한 장씩 공개했어요. 1차 베팅'; } else H.toAct = next;
    };
    const hitAct = (i, hit) => {
      const H = h();
      if (hit && H.deck.length) { const v = H.deck.pop(); H.cards[i].push({ v, up: true, hit: true }); msg = `${players[i].name} 히트: ${v}`; }
      else { H.stayed.push(i); msg = `${players[i].name} 스테이`; }
      const left = order().filter((j) => !H.stayed.includes(j));
      if (!left.length || !H.deck.length) { startBetting('bet2'); msg += ' · 2차 베팅'; return; }
      H.toAct = nextFrom(i, (j) => inHand(j) && !H.stayed.includes(j));
    };
    const endHand = () => {
      const H = h();
      const lv = live();
      const winners = lv.length === 1 ? lv : showdown(H.cards, H.folded, H.limit);
      const share = Math.floor(H.pot / winners.length);
      let rest = H.pot - share * winners.length;
      winners.forEach((w) => { d.chips[w] += share; });
      for (let k = 0; rest > 0 && k < n; k++) { const j = (d.start + k) % n; if (winners.includes(j)) { d.chips[j]++; rest--; } }
      H.res = { winners, pot: H.pot };
      H.phase = 'done'; H.toAct = null;
      H.cards.forEach((cs) => cs.forEach((c) => { c.up = true; }));
      msg = `${winners.map((w) => players[w].name).join(', ')} ${winners.length > 1 ? '나눠 가짐' : '승리'} · 칩 ${H.pot}`;
      d.log.push({ no: d.no, limit: H.limit, winners, pot: H.pot });
      if (alive().length <= 1 || d.no >= d.maxRounds) d.done = true;
    };

    // ── 컴퓨터 ──
    const bustRisk = (i) => {
      const H = h();
      const room = H.limit - sumOf(H.cards[i]);
      const seen = H.cards.flatMap((cs, j) => cs.filter((c) => c.up || j === i).map((c) => c.v));
      const left = DECK.slice(); for (const v of seen) { const k = left.indexOf(v); if (k >= 0) left.splice(k, 1); }
      return left.filter((v) => v > room).length / Math.max(1, left.length);
    };
    const cpuMove = (i) => {
      const H = h();
      const s = sumOf(H.cards[i]);
      if (H.phase === 'reveal') { const cs = H.cards[i]; const k = level === 0 ? Math.floor(Math.random() * 3) : cs.indexOf(cs.slice().sort((a, b) => a.v - b.v)[1]); return revealAct(i, k); }
      if (H.phase === 'hit') {
        const limitRisk = [0.5, 0.4, 0.3][level];
        const hit = level === 0 ? Math.random() < 0.5 && s < H.limit : bustRisk(i) < limitRisk && s < H.limit;
        return hitAct(i, hit);
      }
      // 베팅: 한계에 가까울수록 강함 (1차는 아직 바뀔 수 있으니 조금 낙관적)
      const gap = H.limit - s;
      let str = gap < 0 ? (H.phase === 'bet1' ? 0.25 : 0.02) : gap <= 1 ? 0.95 : gap <= 3 ? 0.7 : H.phase === 'bet1' ? 0.55 : 0.3;
      if (level === 0) str = Math.random();
      const toCall = H.bet - H.put[i];
      const r = Math.random();
      if (str > 0.8 && H.bet < H.cap && r < 0.7) return betAct(i, 'raise', Math.max(1, Math.round((H.cap - H.bet) * (level === 2 ? 0.4 : 0.25))));
      if (toCall === 0) return betAct(i, str > 0.6 && H.bet < H.cap && r < 0.25 ? 'raise' : 'call', 1);
      if (str < 0.2 || (str < 0.45 && toCall > 3 && r < 0.7)) return betAct(i, 'fold');
      return betAct(i, 'call');
    };

    const commit = () => { ctx.save(); draw(); if (over() && session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1500); else step(); };
    const step = () => {
      if (over() || busy || !h() || h().phase === 'done') return;
      const i = h().toAct;
      if (i == null || !isCpu(players[i])) return;
      busy = true; draw();
      setTimeout(() => { if (!root.isConnected) return; busy = false; cpuMove(i); commit(); }, 650 + Math.random() * 400);
    };

    // ── 화면 ──
    const cardHtml = (c, show) => (show ? `<span class="hs-card ${c.v < 0 ? 'neg' : ''} ${c.hit ? 'hit' : ''}">${c.v}</span>` : '<span class="hs-card back"></span>');
    const seatHtml = (i) => {
      const H = h();
      const mine = openFor === i;
      const showAll = H.phase === 'done';
      const visibleSum = H.cards[i].filter((c) => c.up || mine || showAll).reduce((a, c) => a + c.v, 0);
      const st = d.chips[i] <= 0 && !H.cards[i].length ? '탈락' : H.folded[i] ? '포기' : H.stayed.includes(i) ? '스테이' : '';
      const win = H.res?.winners.includes(i);
      return `<div class="pk-seat ${H.toAct === i ? 'turn' : ''} ${H.folded[i] ? 'fold' : ''} ${win ? 'win' : ''}">
        <div class="pk-name"><span>${d.start === i ? '<i class="pk-d">선</i>' : ''}${esc(players[i].name)}</span><span class="pk-chip">${d.chips[i]}</span></div>
        <div class="hs-cards">${H.cards[i].map((c) => cardHtml(c, c.up || mine || showAll)).join('')}</div>
        <div class="pk-st">${H.put[i] ? `건 칩 ${H.put[i]}` : ''} ${st}${showAll || mine ? ` · 합 <b>${visibleSum}</b>${visibleSum > H.limit ? ' 초과' : ''}` : ''}</div>
      </div>`;
    };
    const actionsHtml = () => {
      const H = h();
      if (over()) return session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '';
      if (H.phase === 'done') return '<div class="pk-actions"><button class="btn primary" data-act="next">다음 판</button></div>';
      const i = H.toAct;
      if (i == null) return '';
      if (isCpu(players[i])) return `<p class="center">${busy ? `${esc(players[i].name)} 생각 중…` : ''}</p>`;
      if (openFor !== i) return `<div class="pk-cover"><p><b>${esc(players[i].name)}</b>님 차례예요. 다른 사람은 화면을 보지 마세요.</p><button class="btn primary" data-act="open">카드 보기</button></div>`;
      const mine = H.cards[i];
      if (H.phase === 'reveal') return `<p class="center">공개할 카드 1장을 고르세요</p><div class="pk-actions">${mine.map((c, k) => `<button class="btn" data-reveal="${k}">${c.v} 공개</button>`).join('')}</div>`;
      if (H.phase === 'hit') return `<p class="center">지금 합 <b>${sumOf(mine)}</b> / 한계 ${H.limit}</p><div class="pk-actions"><button class="btn primary" data-act="hit">히트<small>1장 더</small></button><button class="btn" data-act="stay">스테이<small>그만 받기</small></button></div>`;
      const toCall = H.bet - H.put[i];
      const maxRaise = Math.max(0, Math.min(H.cap, H.put[i] + d.chips[i]) - H.bet);
      raiseBy = Math.max(1, Math.min(raiseBy, maxRaise || 1));
      return `<p class="center">합 <b>${sumOf(mine)}</b> / 한계 ${H.limit} · 판돈 ${H.pot}</p><div class="pk-actions">
        <button class="btn" data-act="fold">포기</button>
        <button class="btn primary" data-act="call">${toCall ? `콜<small>${Math.min(toCall, d.chips[i])}개</small>` : '체크'}</button>
        ${maxRaise > 0 ? `<button class="btn" data-act="raise">레이즈<small>+${raiseBy}</small></button>` : ''}</div>
        ${maxRaise > 1 ? `<div class="chess-actions"><button class="btn small" data-act="rdec">−</button><span>레이즈 +${raiseBy} (최대 ${maxRaise})</span><button class="btn small" data-act="rinc">+</button></div>` : ''}`;
    };
    const draw = () => {
      if (!h()) {
        root.innerHTML = `<section class="card"><div class="chess-status done">게임 끝!</div><p class="center">${players.map((p, i) => `${esc(p.name)} ${d.chips[i]}칩`).join(' · ')}</p>${session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}</section>`;
        return;
      }
      const H = h();
      const phaseName = { reveal: '카드 1장 공개', bet1: '1차 베팅', hit: '히트 / 스테이', bet2: '2차 베팅', done: '결과' }[H.phase];
      root.innerHTML = `<section class="card pk hs">
        <div class="pk-head"><b>${d.no} / ${d.maxRounds}판 · ${phaseName}</b><span class="hs-limit">한계 숫자 <b>${H.limit}</b></span><span class="muted">남은 카드 ${H.deck.length}${players.some(isCpu) ? ` · 컴퓨터 ${LEVEL_NAMES[level]}` : ''}</span></div>
        <div class="pk-table"><div class="pk-seats">${players.map((_, i) => seatHtml(i)).join('')}</div>
          <div class="pk-mid"><span class="pk-pot">판돈<b>${H.pot}</b></span><span class="pk-msg">${esc(msg)}</span></div></div>
        ${actionsHtml()}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy || !h()) return;
      const H = h();
      if (act === 'next') { newHand(); openFor = curtain ? null : humans[0]; return commit(); }
      const i = H.toAct;
      if (i == null || isCpu(players[i])) return;
      if (act === 'open') { openFor = i; return draw(); }
      if (openFor !== i) return;
      const done = () => { if (curtain) openFor = null; commit(); };
      if (b.dataset.reveal != null) { revealAct(i, Number(b.dataset.reveal)); return done(); }
      if (act === 'hit' || act === 'stay') { hitAct(i, act === 'hit'); return done(); }
      if (act === 'rinc') { raiseBy++; return draw(); }
      if (act === 'rdec') { raiseBy = Math.max(1, raiseBy - 1); return draw(); }
      if (act === 'fold' || act === 'call' || act === 'raise') { betAct(i, act, raiseBy); raiseBy = 1; return done(); }
    };
    draw();
    step();
  },
};
