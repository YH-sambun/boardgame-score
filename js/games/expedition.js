// 탐험 카드: 다섯 탐험지에 숫자 카드를 오름차순으로 내려놓아 점수를 겨루는 2인 카드 게임 (로스트 시티와 비슷한 방식)
//  카드: 탐험지 5곳 × (투자 3장 + 2~10) = 60장. 손패 8장
//  차례: 카드 1장을 내 탐험 줄에 놓거나 그 탐험지 버림 더미에 버린 뒤, 덱이나 버림 더미 맨 위에서 1장 가져옴 (방금 버린 더미는 안 됨)
//  탐험 줄: 투자 카드 → 숫자 카드 순, 숫자는 앞보다 커야 함. 덱이 바닥나면 판 끝
//  점수(탐험지마다): 0장이면 0, 아니면 (숫자 합 − 20) × (투자 수 + 1), 8장 이상이면 +20
// session.data = { rounds, round, deck:[카드], hands:[[카드],[카드]], cols:[[[카드]...5]...2], disc:[[카드]...5], turn, phase:'play'|'draw', lastDisc, scores:[[판별 점수]], log, done }
//  카드 = 'c-v' (c: 탐험지 0~4, v: 0 투자 / 2~10)
import { art, artSvg } from '../art.js?v=202612170527';
import { curtainHtml } from './curtain.js?v=202612170527';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170527';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const SITES = [
  { name: '사막', icon: '🏜️', col: '#d99a2b' },
  { name: '바다', icon: '🌊', col: '#2f78c4' },
  { name: '화산', icon: '🌋', col: '#c8452d' },
  { name: '정글', icon: '🌴', col: '#3d9a4d' },
  { name: '빙하', icon: '🧊', col: '#7fa8c9' },
];
const cOf = (k) => Number(k.split('-')[0]);
const vOf = (k) => Number(k.split('-')[1]);
const label = (k) => (vOf(k) === 0 ? '투자' : String(vOf(k)));

const newDeck = () => {
  const deck = [];
  for (let c = 0; c < 5; c++) { for (let w = 0; w < 3; w++) deck.push(`${c}-0`); for (let v = 2; v <= 10; v++) deck.push(`${c}-${v}`); }
  for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  return deck;
};
const sortHand = (h) => h.sort((a, b) => cOf(a) - cOf(b) || vOf(a) - vOf(b));

export const canPlay = (col, k) => {
  if (!col.length) return true;
  const top = col[col.length - 1];
  if (vOf(k) === 0) return vOf(top) === 0;
  return vOf(k) > vOf(top);
};
export const colScore = (col) => {
  if (!col.length) return 0;
  const w = col.filter((k) => vOf(k) === 0).length;
  const sum = col.reduce((a, k) => a + vOf(k), 0);
  return (sum - 20) * (w + 1) + (col.length >= 8 ? 20 : 0);
};
const sideScore = (cols) => cols.reduce((a, c) => a + colScore(c), 0);

const dealRound = (d) => {
  d.deck = newDeck();
  d.hands = [sortHand(d.deck.splice(0, 8)), sortHand(d.deck.splice(0, 8))];
  d.cols = [[[], [], [], [], []], [[], [], [], [], []]];
  d.disc = [[], [], [], [], []];
  d.phase = 'play'; d.lastDisc = -1;
};

// 컴퓨터: 놓기/버리기 한 수 고르기
function cpuPlay(d, s, level) {
  const hand = d.hands[s]; const cols = d.cols[s];
  const left = d.deck.length;
  let best = null; let bestV = -Infinity;
  for (const k of hand) {
    const c = cOf(k); const v = vOf(k);
    // 이 탐험지에서 내가 앞으로 쓸 수 있는 손패 합
    const mineSame = hand.filter((x) => cOf(x) === c && x !== k && (v === 0 ? true : vOf(x) > v));
    const potential = mineSame.reduce((a, x) => a + vOf(x), 0) + v;
    if (canPlay(cols[c], k)) {
      let val;
      if (cols[c].length) {
        const top = vOf(cols[c][cols[c].length - 1]);
        val = 10 - (v - top) * (level ? 1.5 : 0.5); // 건너뛰는 숫자가 적을수록 좋음
        if (v === 0) val = 4;
      } else {
        // 새 탐험 시작: 손에 충분한 합이 있을 때만
        val = potential + (left > 20 ? 4 : -6) - 22 - (v === 0 ? (potential >= 26 ? -6 : 10) : 0);
      }
      if (val > bestV) { bestV = val; best = { k, play: true }; }
    }
    // 버리기: 상대가 쓸 수 있는 카드는 버리기 싫음
    const opp = d.cols[1 - s][c];
    const oppUse = opp.length && canPlay(opp, k) ? (level ? 8 : 2) : 0;
    const dv = -2 - v * 0.4 - oppUse - (cols[c].length && canPlay(cols[c], k) ? 5 : 0) + (cols[c].length && !canPlay(cols[c], k) ? 3 : 0);
    if (dv > bestV) { bestV = dv; best = { k, play: false }; }
  }
  return best;
}
function cpuDraw(d, s, level) {
  // 버림 더미 맨 위가 내 탐험 줄에 바로 이어지면 가져옴
  let best = -1; let bestV = level ? 0.5 : 2;
  d.disc.forEach((pile, c) => {
    if (!pile.length || c === d.lastDisc) return;
    const k = pile[pile.length - 1];
    const col = d.cols[s][c];
    if (col.length && canPlay(col, k)) { const v = 6 - (vOf(k) - vOf(col[col.length - 1])) * 0.5; if (v > bestV) { bestV = v; best = c; } }
  });
  return best;
}

export default {
  id: 'expedition',
  name: '탐험 카드',
  like: '로스트 시티',
  guide: {
    players: '2명 (1명이면 컴퓨터와)', time: '15~30분',
    intro: '다섯 탐험지에 숫자 카드를 작은 수부터 차례로 내려놓아 점수를 모으는 2인 카드 게임이에요. 탐험을 시작하면 20점을 빚지고 시작해서, 아무 데나 시작하면 손해예요.',
    rules: [
      '카드는 사막·바다·화산·정글·빙하 다섯 탐험지마다 투자 카드 3장과 숫자 2~10이 있어요. 손패는 8장이에요.',
      '내 차례에는 손패 1장을 내 탐험 줄에 놓거나, 그 탐험지의 가운데 버림 더미에 버려요.',
      '그다음 덱이나 아무 버림 더미의 맨 위에서 1장을 가져와요. 방금 내가 버린 더미에서는 가져올 수 없어요.',
      '탐험 줄에는 투자 카드를 먼저 놓고, 그 뒤로 숫자를 앞보다 큰 수로만 놓을 수 있어요(건너뛰어도 돼요).',
      '덱이 다 떨어지면 판이 끝나요.',
    ],
    scoring: [
      '탐험지마다: 카드가 없으면 0점, 있으면 (숫자 합 − 20) × (투자 카드 수 + 1).',
      '한 탐험지에 카드를 8장 이상 놓으면 +20점(배수 뒤에 더해요). 여러 판이면 판 점수를 모두 더해요.',
    ],
    tips: [
      '숫자 합이 20을 넘길 자신이 있는 탐험지만 시작하세요. 투자 카드는 점수와 손해를 함께 키워요.',
      '상대가 진행 중인 탐험지의 카드는 버리지 않는 게 좋아요. 상대가 주워 갈 수 있어요.',
      '덱이 얼마 안 남았으면 버림 더미에서 가져와 판이 끝나는 시점을 늦출 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '2명을 고르세요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'rounds', label: '판 수', default: 1, options: [{ value: 1, label: '1판' }, { value: 3, label: '3판' }] },
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '판',

  initData(players, settings) {
    const d = { rounds: Number(settings?.rounds ?? 1), round: 1, turn: 0, scores: [[], []], log: [], done: false };
    dealRound(d);
    return d;
  },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((s) => d.scores[s].reduce((a, v) => a + v, 0) + (d.done ? 0 : sideScore(d.cols[s])));
  },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    const humans = [0, 1].filter((k) => !isCpu(players[k]));
    const curtain = humans.length > 1;
    let openFor = curtain ? null : humans[0];
    let sel = null; // 고른 손패 카드
    let busy = false;
    let msg = '';
    const over = () => d.done || session.status === 'finished';
    const human = () => !over() && !busy && !isCpu(players[d.turn]);

    const endRound = () => {
      const pts = [0, 1].map((s) => sideScore(d.cols[s]));
      d.scores[0].push(pts[0]); d.scores[1].push(pts[1]);
      d.log.push(`${d.round}판: ${players[0].name} ${pts[0]} · ${players[1].name} ${pts[1]}`);
      if (d.round >= d.rounds) { d.done = true; return; }
      d.round++; d.turn = (d.round - 1) % 2; dealRound(d);
      msg = `${d.round - 1}판 끝 (${pts[0]} : ${pts[1]}). 새 판을 시작해요`;
    };
    const doPlay = (s, k, play) => {
      d.hands[s] = d.hands[s].filter((x, i, a) => i !== a.indexOf(k));
      const c = cOf(k);
      if (play) { d.cols[s][c].push(k); d.lastDisc = -1; } else { d.disc[c].push(k); d.lastDisc = c; }
      d.phase = 'draw';
      msg = `${players[s].name}: ${SITES[c].name} ${label(k)} ${play ? '놓기' : '버리기'}`;
    };
    const doDraw = (s, pile) => {
      let k;
      if (pile < 0) k = d.deck.pop(); else k = d.disc[pile].pop();
      d.hands[s].push(k); sortHand(d.hands[s]);
      if (pile >= 0) msg += ` · ${SITES[pile].name} 더미에서 ${label(k)} 가져감`;
      d.phase = 'play'; d.lastDisc = -1;
      if (!d.deck.length) { endRound(); return; }
      d.turn = 1 - s;
      if (curtain) openFor = null;
    };
    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1500); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        const s = d.turn;
        const m = cpuPlay(d, s, level);
        doPlay(s, m.k, m.play);
        draw();
        setTimeout(() => {
          if (!root.isConnected) return;
          busy = false;
          doDraw(s, cpuDraw(d, s, level));
          commit();
        }, 450);
      }, 600 + Math.random() * 300);
    };

    const card = (k, extra = '', attrs = '') => `<span class="ex-card ${extra}" style="--sc:${SITES[cOf(k)].col}" ${attrs}><b>${vOf(k) === 0 ? '🤝' : vOf(k)}</b><i>${art(`ex-${cOf(k)}`, 'ex-art')}</i></span>`;
    const colsHtml = (s, mine) => `<div class="ex-cols ${mine ? 'mine' : 'opp'}">${d.cols[s].map((col, c) => `<div class="ex-col" style="--sc:${SITES[c].col}">${col.length ? col.map((k) => `<span class="ex-mini">${label(k) === '투자' ? '🤝' : label(k)}</span>`).join('') : '<span class="ex-empty">·</span>'}<small class="ex-cs ${colScore(col) < 0 ? 'neg' : ''}">${col.length ? colScore(col) : ''}</small></div>`).join('')}</div>`;

    const draw = () => {
      const s = d.turn;
      const me = curtain ? s : humans[0] ?? 0;
      const opp = 1 - me;
      const h = human();
      const showHand = !curtain || openFor === s || over();
      const totals = [0, 1].map((k) => d.scores[k].reduce((a, v) => a + v, 0) + (d.done ? 0 : sideScore(d.cols[k])));
      const handCards = showHand ? d.hands[me] : [];
      const selOk = sel && h && d.phase === 'play';
      root.innerHTML = `<section class="card ex-card-wrap">
        <div class="omok-players">${[0, 1].map((k) => `<span class="${!over() && s === k ? 'turn' : ''}">${esc(players[k].name)} <small class="muted">${totals[k]}점</small></span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? `끝! ${totals[0] === totals[1] ? '무승부' : `${esc(players[totals[0] > totals[1] ? 0 : 1].name)} 승리`}` : `${d.rounds > 1 ? `${d.round}/${d.rounds}판 · ` : ''}${esc(players[s].name)} 차례 · ${d.phase === 'play' ? '놓기/버리기' : '1장 가져오기'}${busy ? ' (생각 중…)' : ''}`} <small class="muted">· 덱 ${d.deck.length}장${players.some(isCpu) ? ` · 컴퓨터 ${LEVEL_NAMES[level]}` : ''}</small></div>
        <div class="ex-table">
          <div class="ex-side-label muted">${esc(players[opp].name)}의 탐험</div>
          ${colsHtml(opp, false)}
          <div class="ex-mid">
            <button class="ex-deck" data-draw="-1" ${h && d.phase === 'draw' && showHand ? '' : 'disabled'}><b>${d.deck.length}</b><small>덱</small></button>
            ${d.disc.map((pile, c) => {
              const top = pile[pile.length - 1];
              const can = h && d.phase === 'draw' && showHand && pile.length && c !== d.lastDisc;
              const canDrop = selOk;
              return `<div class="ex-pile" style="--sc:${SITES[c].col}">
                <button class="ex-pile-btn ${can ? 'can' : ''} ${canDrop && cOf(sel) === c ? 'drop' : ''}" data-pile="${c}" ${can || (canDrop && cOf(sel) === c) ? '' : 'disabled'}>${top ? card(top) : `<span class="ex-slot">${SITES[c].icon}</span>`}</button>
                <small>${SITES[c].name}${pile.length > 1 ? ` ${pile.length}` : ''}</small></div>`;
            }).join('')}
          </div>
          ${colsHtml(me, true)}
          <div class="ex-side-label muted">${esc(players[me].name)}의 탐험</div>
        </div>
        ${curtain && !showHand && !over() ? `${curtainHtml(esc(players[s].name))}` : ''}
        ${showHand && !over() ? `<div class="ex-hand">${handCards.map((k, i) => {
          const playable = canPlay(d.cols[me][cOf(k)], k);
          return `<button class="ex-hbtn ${sel === k && handCards.indexOf(k) === i ? 'sel' : ''} ${playable ? '' : 'dim'}" data-k="${k}" ${h && d.phase === 'play' ? '' : 'disabled'}>${card(k)}</button>`;
        }).join('')}</div>
          ${selOk ? `<div class="chess-actions"><button class="btn primary" data-act="play" ${canPlay(d.cols[me][cOf(sel)], sel) ? '' : 'disabled'}>내 탐험에 놓기</button><button class="btn" data-act="discard">버리기</button></div>
            <p class="center muted ex-help">놓으면 ${SITES[cOf(sel)].name} 점수가 ${colScore(d.cols[me][cOf(sel)])} → ${canPlay(d.cols[me][cOf(sel)], sel) ? colScore([...d.cols[me][cOf(sel)], sel]) : '(놓을 수 없음)'}점이 돼요</p>` : h ? `<p class="center muted ex-help">${d.phase === 'play' ? '손패에서 카드를 고르세요 (흐린 카드는 내 탐험에 놓을 수 없어요)' : '덱이나 버림 더미 맨 위 카드를 누르세요'}</p>` : ''}` : ''}
        <p class="quiz-msg ok">${esc(msg)}</p>
        ${d.log.length ? `<details class="eq-past"><summary class="muted">판 기록 ${d.log.length}</summary><ol class="nt-log">${d.log.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}
        ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (act === 'open') { openFor = d.turn; return draw(); }
      if (!human()) return;
      const s = d.turn;
      if (b.dataset.k) { sel = sel === b.dataset.k ? null : b.dataset.k; return draw(); }
      if (d.phase === 'play' && sel) {
        if (act === 'play') { if (!canPlay(d.cols[s][cOf(sel)], sel)) return; doPlay(s, sel, true); sel = null; ctx.save(); return draw(); }
        if (act === 'discard' || (b.dataset.pile != null && Number(b.dataset.pile) === cOf(sel))) { doPlay(s, sel, false); sel = null; ctx.save(); return draw(); }
      }
      if (d.phase === 'draw') {
        if (b.dataset.draw != null) { doDraw(s, -1); return commit(); }
        if (b.dataset.pile != null) { const c = Number(b.dataset.pile); if (!d.disc[c].length || c === d.lastDisc) return; doDraw(s, c); return commit(); }
      }
    };
    draw();
    maybeCpu();
  },
};
