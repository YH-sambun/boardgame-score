// 편지 심리전: 손패 1장으로 버티며 상대를 탈락시키는 2~4인 짧은 추리 카드 게임 (러브 레터와 비슷한 방식, 카드 구성·이름은 직접 만듦)
//  차례: 1장 뽑아 2장 중 1장을 내고 효과 발동. 판 끝(덱이 비거나 1명만 남음)에 살아남은 사람 중 숫자가 가장 큰 사람이 토큰 1개
//  판 시작에 덱 맨 위 1장은 아무도 모르게 빼 둠(2명이면 3장을 더 공개로 빼 둠)
// session.data = { n, goal, tokens:[], round, deck:[숫자], hidden, faceUp:[], hands:[[숫자]], disc:[[숫자]], alive:[], prot:[], turn,
//                  phase:'pick'|'target'|'guess'|'result'|'roundEnd', card, info:{ text, private }, known:[{ seat: 값 }], log:[], done }
import { curtainHtml } from './curtain.js?v=202612170527';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170527';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const CARDS = {
  1: { name: '포졸', icon: '🪖', count: 5, text: '다른 사람 1명을 골라 그 사람 카드를 맞혀요(포졸 제외). 맞으면 그 사람 탈락.' },
  2: { name: '점쟁이', icon: '🔮', count: 2, text: '다른 사람 1명의 카드를 몰래 봐요.' },
  3: { name: '씨름꾼', icon: '🤼', count: 2, text: '다른 사람 1명과 카드를 몰래 비교해서 숫자가 낮은 쪽이 탈락해요.' },
  4: { name: '호위무사', icon: '🛡️', count: 2, text: '다음 내 차례까지 아무도 나를 고를 수 없어요.' },
  5: { name: '암행어사', icon: '📜', count: 2, text: '아무나 1명(나도 가능)이 손패를 버리고 새로 뽑게 해요.' },
  6: { name: '상인', icon: '⚖️', count: 1, text: '다른 사람 1명과 손패를 맞바꿔요.' },
  7: { name: '대비', icon: '👑', count: 1, text: '5(암행어사)나 6(상인)과 함께 들고 있으면 반드시 이 카드를 내야 해요.' },
  8: { name: '옥새', icon: '🧧', count: 1, text: '이 카드를 내거나 버리게 되면 탈락해요.' },
};
const NEEDS_TARGET = new Set([1, 2, 3, 5, 6]);
const goalFor = (n) => ({ 2: 5, 3: 4, 4: 3 })[n] || 3;

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const newDeck = () => shuffle(Object.entries(CARDS).flatMap(([v, c]) => Array(c.count).fill(Number(v))));

const startRound = (d, first) => {
  d.deck = newDeck();
  d.hidden = d.deck.pop();
  d.faceUp = d.n === 2 ? [d.deck.pop(), d.deck.pop(), d.deck.pop()] : [];
  d.hands = Array.from({ length: d.n }, () => [d.deck.pop()]);
  d.disc = Array.from({ length: d.n }, () => []);
  d.alive = Array(d.n).fill(true);
  d.prot = Array(d.n).fill(false);
  d.known = Array.from({ length: d.n }, () => ({}));
  d.turn = first; d.card = null; d.info = null;
  beginTurn(d);
};
const beginTurn = (d) => {
  d.prot[d.turn] = false;
  d.hands[d.turn].push(d.deck.pop());
  d.phase = 'pick';
};
// 대비 강제
export const mustPlay = (hand) => (hand.includes(7) && (hand.includes(5) || hand.includes(6)) ? 7 : null);
const targetsFor = (d, s, card) => {
  const t = [...Array(d.n).keys()].filter((k) => k !== s && d.alive[k] && !d.prot[k]);
  if (card === 5) t.push(s);
  return t;
};

export default {
  id: 'secretletter',
  name: '편지 심리전',
  like: '러브 레터',
  guide: {
    players: '2~4명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '손에 카드 1장만 들고, 차례마다 1장을 뽑아 둘 중 하나를 내며 효과를 쓰는 짧은 심리전이에요. 끝까지 살아남아 가장 높은 카드를 들고 있으면 토큰을 얻어요.',
    rules: [
      '카드는 16장이에요: 1 포졸 ×5, 2 점쟁이 ×2, 3 씨름꾼 ×2, 4 호위무사 ×2, 5 암행어사 ×2, 6 상인, 7 대비, 8 옥새.',
      '판을 시작할 때 1장은 아무도 모르게 빼 두고(2명이면 3장을 더 공개로 빼 둬요), 각자 1장씩 받아요.',
      '내 차례에는 1장을 뽑아, 들고 있는 2장 중 1장을 내고 그 효과를 써요. 낸 카드는 모두가 볼 수 있게 내 앞에 놓여요.',
      '포졸은 다른 사람 카드를 맞히면(포졸 제외) 탈락시켜요. 점쟁이는 몰래 보고, 씨름꾼은 비교해서 낮은 쪽이 탈락, 호위무사는 다음 내 차례까지 보호, 암행어사는 손패 버리고 새로 뽑기, 상인은 손패 맞바꾸기예요.',
      '대비는 암행어사(5)나 상인(6)과 함께 들고 있으면 반드시 내야 해요. 옥새는 내거나 버리게 되면 탈락해요.',
      '고를 수 있는 상대가 모두 보호 중이면 카드 효과 없이 내기만 해요(암행어사는 나를 골라야 해요).',
      '덱이 다 떨어지거나 1명만 남으면 판이 끝나요. 살아남은 사람 중 숫자가 가장 큰 사람이 토큰 1개를 얻고(같으면 낸 카드 합이 큰 사람), 다음 판은 그 사람부터 해요.',
    ],
    scoring: ['토큰을 먼저 모은 사람이 이겨요. 2명 5개, 3명 4개, 4명 3개예요. 전적에는 토큰 수가 남아요.'],
    tips: [
      '포졸로는 아직 많이 남은 숫자를 맞혀 보세요. 앞에 나온 카드와 빼 둔 공개 카드를 세면 확률이 보여요.',
      '높은 카드를 들고 있을 때 씨름꾼을 쓰면 유리해요. 반대로 상대가 씨름꾼을 쓰면 내 카드가 높아야 버텨요.',
      '대비를 냈다고 꼭 5나 6을 들고 있는 건 아니에요. 일부러 내서 속일 수도 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  pickHint: '2~4명을 고르세요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '판',

  initData(players) {
    const n = Math.min(4, Math.max(2, players.length));
    const d = { n, goal: goalFor(n), tokens: Array(n).fill(0), round: 1, log: [], done: false };
    startRound(d, Math.floor(Math.random() * n));
    return d;
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, i) => d.tokens[i] || 0); },
  totalLabel(t) { return `토큰 ${t}`; },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    const humans = [...Array(d.n).keys()].filter((k) => !isCpu(players[k]));
    const curtain = humans.length > 1;
    let openFor = curtain ? null : humans[0];
    let target = null;
    let busy = false;
    const over = () => d.done || session.status === 'finished';
    const nm = (k) => esc(players[k].name);
    const cname = (v) => `${v} ${CARDS[v].name}`;

    const eliminate = (k, why) => {
      if (!d.alive[k]) return;
      d.alive[k] = false;
      d.disc[k].push(...d.hands[k]); d.hands[k] = [];
      d.log.push(`${players[k].name} 탈락 (${why})`);
    };
    // 판이 끝났는지 보고, 끝났으면 토큰
    const checkRoundEnd = () => {
      const alive = [...Array(d.n).keys()].filter((k) => d.alive[k]);
      if (alive.length > 1 && d.deck.length) return false;
      let win;
      if (alive.length === 1) win = alive;
      else {
        const top = Math.max(...alive.map((k) => d.hands[k][0]));
        let cand = alive.filter((k) => d.hands[k][0] === top);
        if (cand.length > 1) { const sums = cand.map((k) => d.disc[k].reduce((a, v) => a + v, 0)); const m = Math.max(...sums); cand = cand.filter((_, i) => sums[i] === m); }
        win = cand;
      }
      win.forEach((k) => { d.tokens[k]++; });
      const reveal = alive.length > 1 ? ` (${alive.map((k) => `${players[k].name} ${cname(d.hands[k][0])}`).join(', ')})` : '';
      d.info = { text: `${d.round}판 끝! ${win.map((k) => players[k].name).join(', ')} 토큰 +1${reveal} · 빼 둔 카드는 ${cname(d.hidden)}`, private: false };
      d.log.push(d.info.text);
      d.phase = 'roundEnd';
      d.nextFirst = win[0];
      if (d.tokens.some((t) => t >= d.goal)) d.done = true;
      return true;
    };
    const nextTurn = () => {
      if (checkRoundEnd()) return;
      let t = d.turn;
      do { t = (t + 1) % d.n; } while (!d.alive[t]);
      d.turn = t; d.info = null; d.card = null; target = null;
      if (curtain) openFor = null;
      beginTurn(d);
    };

    // 카드 효과. 결과 문구를 돌려줌 → { text, private }
    const resolve = (s, card, tgt, guess) => {
      const me = players[s].name;
      d.hands[s].splice(d.hands[s].indexOf(card), 1);
      d.disc[s].push(card);
      // 다른 사람들이 알고 있던 내 카드 정보는 내가 그 카드를 냈다면 지움
      d.known.forEach((kn) => { if (kn[s] === card) delete kn[s]; });
      if (card === 8) { eliminate(s, '옥새를 냄'); return { text: `${me}: 옥새를 내서 탈락!`, private: false }; }
      if (card === 4) { d.prot[s] = true; return { text: `${me}: 호위무사 — 다음 차례까지 보호`, private: false }; }
      if (card === 7) return { text: `${me}: 대비를 냈어요`, private: false };
      if (tgt == null) return { text: `${me}: ${cname(card)} (고를 사람이 없어 효과 없음)`, private: false };
      const tn = players[tgt].name;
      if (card === 1) {
        if (d.hands[tgt][0] === guess) { eliminate(tgt, `포졸이 ${cname(guess)}를 맞힘`); return { text: `${me}: ${tn}에게 "${cname(guess)}?" → 맞혔어요! ${tn} 탈락`, private: false }; }
        d.known.forEach((kn, k) => { if (k !== tgt && kn[tgt] === guess) delete kn[tgt]; });
        return { text: `${me}: ${tn}에게 "${cname(guess)}?" → 아니에요`, private: false };
      }
      if (card === 2) { d.known[s][tgt] = d.hands[tgt][0]; return { text: `${tn}의 카드는 ${cname(d.hands[tgt][0])}예요`, private: true, pub: `${me}: 점쟁이로 ${tn}의 카드를 봤어요` }; }
      if (card === 3) {
        const a = d.hands[s][0]; const b = d.hands[tgt][0];
        if (a === b) { d.known[s][tgt] = b; d.known[tgt][s] = a; return { text: `${me}와 ${tn}: 씨름 — 같은 숫자라 무승부`, private: false }; }
        const lose = a < b ? s : tgt;
        const lv = d.hands[lose][0];
        eliminate(lose, '씨름에서 짐');
        return { text: `${me}와 ${tn}: 씨름 — ${players[lose].name} 탈락 (${cname(lv)})`, private: false };
      }
      if (card === 5) {
        const old = d.hands[tgt][0];
        d.hands[tgt] = []; d.disc[tgt].push(old);
        d.known.forEach((kn) => { delete kn[tgt]; });
        if (old === 8) { eliminate(tgt, '옥새를 버림'); return { text: `${me}: 암행어사 → ${tn}이 옥새를 버려서 탈락!`, private: false }; }
        d.hands[tgt].push(d.deck.length ? d.deck.pop() : d.hidden);
        return { text: `${me}: 암행어사 → ${tn}이 ${cname(old)}를 버리고 새로 뽑았어요`, private: false };
      }
      if (card === 6) {
        [d.hands[s], d.hands[tgt]] = [d.hands[tgt], d.hands[s]];
        d.known[s][tgt] = d.hands[tgt][0]; d.known[tgt][s] = d.hands[s][0];
        return { text: `${me}: 상인 → ${tn}과 손패를 맞바꿨어요`, private: false, privText: `이제 내 카드는 ${cname(d.hands[s][0])}예요` };
      }
      return { text: '', private: false };
    };

    const play = (s, card, tgt, guess) => {
      const r = resolve(s, card, tgt, guess);
      const pub = r.pub || r.text;
      d.log.push(pub);
      // 사람끼리 하는 중이면 몰래 본 내용은 본인만 확인하고 넘김
      if (!isCpu(players[s]) && (r.private || r.privText)) { d.info = { text: r.private ? r.text : `${r.text} · ${r.privText}`, private: true, pub }; d.phase = 'result'; return; }
      d.info = { text: pub, private: false };
      if (isCpu(players[s]) || !curtain) { nextTurn(); return; }
      d.phase = 'result';
    };

    // 컴퓨터
    const unseenCounts = (s) => {
      const cnt = {}; for (const [v, c] of Object.entries(CARDS)) cnt[v] = c.count;
      const seen = [...d.faceUp, ...d.disc.flat(), ...d.hands[s]];
      for (const v of seen) cnt[v]--;
      return cnt;
    };
    const cpuChoose = (s) => {
      const hand = [...d.hands[s]];
      const forced = mustPlay(hand);
      let card;
      if (forced) card = forced;
      else {
        const [a, b] = hand;
        const score = (c, keep) => {
          if (c === 8) return -1000;
          let v = 0;
          if (c === 1) v += 3; if (c === 2) v += 2; if (c === 4) v += 2.5; if (c === 3) v += keep >= 5 ? 4 : keep <= 2 ? -6 : 0;
          if (c === 5) v += 1; if (c === 6) v += keep < 4 ? 1 : -2; if (c === 7) v += 0.5;
          v += keep * 0.6; // 높은 카드를 남기면 좋음
          if (level === 0) v += Math.random() * 4;
          return v;
        };
        card = score(a, b) >= score(b, a) ? a : b;
      }
      const keep = hand.find((x, i) => i !== hand.indexOf(card));
      let tgt = null; let guess = null;
      if (NEEDS_TARGET.has(card)) {
        const ts = targetsFor(d, s, card).filter((k) => card !== 5 || k !== s || targetsFor(d, s, card).length === 1);
        if (ts.length) {
          const kn = d.known[s];
          if (card === 1) {
            const sure = ts.find((k) => kn[k] && kn[k] !== 1);
            if (sure != null && level > 0) { tgt = sure; guess = kn[sure]; } else {
              tgt = ts[Math.floor(Math.random() * ts.length)];
              const cnt = unseenCounts(s); delete cnt[1];
              const best = Object.entries(cnt).filter(([, c]) => c > 0).sort((x, y) => y[1] - x[1] || Number(y[0]) - Number(x[0]));
              guess = level === 0 ? 2 + Math.floor(Math.random() * 7) : Number(best[0]?.[0] || 2);
            }
          } else if (card === 3) {
            const weak = ts.find((k) => kn[k] && kn[k] < keep);
            tgt = weak != null ? weak : ts[Math.floor(Math.random() * ts.length)];
          } else if (card === 5) {
            const has8 = ts.find((k) => kn[k] === 8);
            tgt = has8 != null ? has8 : ts.filter((k) => k !== s)[0] ?? s;
          } else tgt = ts[Math.floor(Math.random() * ts.length)];
        } else if (card === 5) tgt = s;
      }
      return { card, tgt, guess };
    };

    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1800); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || d.phase === 'roundEnd' || !isCpu(players[d.turn]) || d.phase !== 'pick') return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        const m = cpuChoose(s);
        play(s, m.card, m.tgt, m.guess);
        commit();
      }, 800 + Math.random() * 500);
    };

    // 카드 그림: img/cards/secretletter.webp (64px 도트 9칸: 1~8번 카드, 마지막은 뒷면)
    const cardHtml = (v, extra = '', attrs = '') => `<span class="sl-card v${v} ${extra}" ${attrs}><b>${v}</b><i class="sl-art" style="--ax:${((v - 1) / 8 * 100).toFixed(2)}%" aria-hidden="true"></i><em>${CARDS[v].name}</em></span>`;

    const draw = () => {
      const s = d.turn;
      const viewer = curtain ? (openFor === s ? s : null) : humans[0];
      const myTurn = !over() && !busy && !isCpu(players[s]) && (viewer === s);
      const hand = viewer != null && d.alive[viewer] ? d.hands[viewer] : [];
      const forced = myTurn && d.phase === 'pick' ? mustPlay(hand) : null;
      const seats = [...Array(d.n).keys()];
      const pickTargets = myTurn && d.phase === 'target' ? targetsFor(d, s, d.card) : [];
      root.innerHTML = `<section class="card sl-wrap">
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? `끝! ${seats.filter((k) => d.tokens[k] >= d.goal).map(nm).join(', ')} 승리` : `${d.round}판 · ${nm(s)} 차례${busy ? ' (생각 중…)' : ''}`} <small class="muted">· 덱 ${d.deck.length}장 · 목표 토큰 ${d.goal}${players.some(isCpu) ? ` · 컴퓨터 ${LEVEL_NAMES[level]}` : ''}</small></div>
        <div class="sl-seats">${seats.map((k) => `<div class="sl-seat ${k === s && !over() ? 'turn' : ''} ${d.alive[k] ? '' : 'out'} ${pickTargets.includes(k) ? 'can' : ''} ${target === k ? 'sel' : ''}">
          <button class="sl-seat-btn" data-t="${k}" ${pickTargets.includes(k) ? '' : 'disabled'}>
            <div class="sl-name"><b>${nm(k)}</b> ${'●'.repeat(d.tokens[k])}<span class="muted">${'○'.repeat(Math.max(0, d.goal - d.tokens[k]))}</span>${d.prot[k] ? ' 🛡️' : ''}${d.alive[k] ? '' : ' <small>탈락</small>'}</div>
            <div class="sl-disc">${d.disc[k].map((v) => `<span class="sl-mini v${v}" title="${CARDS[v].name}">${v}</span>`).join('') || '<small class="muted">낸 카드 없음</small>'}</div>
          </button></div>`).join('')}</div>
        ${d.faceUp.length ? `<p class="muted sl-faceup">공개로 빼 둔 카드: ${d.faceUp.map((v) => `<span class="sl-mini v${v}">${v}</span>`).join(' ')}</p>` : ''}
        <div class="sl-info">${d.info && (!d.info.private || viewer === s) ? `<p class="quiz-msg ok">${esc(d.info.text)}</p>` : d.info?.private ? `<p class="quiz-msg ok">${esc(d.info.pub)}</p>` : ''}</div>
        ${d.phase === 'roundEnd' ? (over() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : '<div class="chess-actions"><button class="btn primary" data-act="nextround">다음 판</button></div>') : ''}
        ${d.phase !== 'roundEnd' && !over() && curtain && viewer !== s && !isCpu(players[s]) ? `${curtainHtml(nm(s))}` : ''}
        ${d.phase !== 'roundEnd' && hand.length && viewer != null && d.alive[viewer] ? `<div class="sl-hand">${hand.map((v, i) => {
          const can = myTurn && d.phase === 'pick' && (!forced || v === forced);
          return `<button class="sl-hbtn" data-c="${v}" data-ci="${i}" ${can ? '' : 'disabled'}>${cardHtml(v, can ? 'can' : '')}<small>${esc(CARDS[v].text)}</small></button>`;
        }).join('')}</div>` : ''}
        ${myTurn && d.phase === 'pick' ? `<p class="center muted sl-help">${forced ? '대비와 5·6을 함께 들고 있어서 대비를 내야 해요' : '낼 카드를 고르세요'}</p>` : ''}
        ${myTurn && d.phase === 'target' ? `<p class="center muted sl-help">${cname(d.card)}: ${pickTargets.length ? '위에서 고를 사람을 누르세요' : '고를 사람이 없어요'}</p><div class="chess-actions">${pickTargets.length ? '' : '<button class="btn primary" data-act="noeffect">효과 없이 내기</button>'}<button class="btn small ghost" data-act="back">다시 고르기</button></div>` : ''}
        ${myTurn && d.phase === 'guess' ? `<p class="center sl-help">${nm(target)}의 카드는?</p><div class="sl-guess">${[2, 3, 4, 5, 6, 7, 8].map((v) => `<button class="key" data-g="${v}">${v} ${CARDS[v].name}</button>`).join('')}</div><div class="chess-actions"><button class="btn small ghost" data-act="back">다시 고르기</button></div>` : ''}
        ${!over() && d.phase === 'result' && (viewer === s || !curtain) ? `<div class="chess-actions"><button class="btn primary" data-act="next">${curtain ? '확인하고 넘기기' : '다음'}</button></div>` : ''}
        <details class="eq-past"><summary class="muted">카드 설명 · 기록 ${d.log.length}</summary><ul class="sl-ref">${Object.entries(CARDS).map(([v, c]) => `<li><b>${v} ${c.icon} ${c.name}</b> ×${c.count} — ${esc(c.text)}</li>`).join('')}</ul><ol class="nt-log">${d.log.slice(-14).map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (act === 'open') { openFor = d.turn; return draw(); }
      if (act === 'nextround') { if (over()) return; d.round++; startRound(d, d.nextFirst ?? 0); if (curtain) openFor = null; return commit(); }
      if (over() || busy || isCpu(players[d.turn])) return;
      const s = d.turn;
      if (act === 'next') { nextTurn(); return commit(); }
      if (act === 'back') { d.phase = 'pick'; d.card = null; target = null; return draw(); }
      if (act === 'noeffect') { const c = d.card; d.card = null; play(s, c, null, null); return commit(); }
      if (d.phase === 'pick' && b.dataset.c != null) {
        const c = Number(b.dataset.c);
        if (NEEDS_TARGET.has(c)) {
          const ts = targetsFor(d, s, c);
          d.card = c; d.phase = 'target'; target = null;
          if (ts.length === 1 && c === 5) { target = ts[0]; d.phase = 'pick'; d.card = null; play(s, c, target, null); return commit(); }
          return draw();
        }
        if (c === 8 && !confirm('옥새를 내면 탈락해요. 그래도 낼까요?')) return;
        play(s, c, null, null); return commit();
      }
      if (d.phase === 'target' && b.dataset.t != null) {
        target = Number(b.dataset.t);
        if (d.card === 1) { d.phase = 'guess'; return draw(); }
        const c = d.card; d.card = null;
        play(s, c, target, null); return commit();
      }
      if (d.phase === 'guess' && b.dataset.g != null) { const c = d.card; d.card = null; play(s, c, target, Number(b.dataset.g)); return commit(); }
    };
    draw();
    maybeCpu();
  },
};
