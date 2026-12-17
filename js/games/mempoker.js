// 외워서 포커: 펼쳐진 카드 16장을 정해진 시간 동안 외운 뒤, 뒤집힌 16장 중 2장을 골라 공유 카드 3장과 포커 족보를 겨루는 1:1 게임
//  52장 중 16장을 펼쳐 보여 주고(기본 20초), 뒤집은 뒤 남은 카드에서 공유 카드 3장을 공개. 각자 몰래 2장을 고름(같은 카드를 골라도 됨)
//  내 2장 + 공유 3장 = 5장 족보가 높은 사람이 그 판을 이김. 먼저 3판을 이기면 승리(5판 3선승). 혼자면 컴퓨터와(실력 = 기억력)
// session.data = { target, memoSec, rounds:[{ cards:[{ r, s }×16], comm:[{ r, s }×3], picks:[[a,b]|null,[a,b]|null], win:0|1|null }], phase:'memo'|'pick'|'result', winner, draw }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES, levelField } from './cpu.js?v=202612170441';
import { pokerDeck, shuffle, evalPoker, pokerCardHtml, ensureStyle } from './poker-core.js?v=202612170441';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const BACK = '<span class="pk-card back"></span>';
function deal() {
  const deck = shuffle(pokerDeck());
  return { cards: deck.slice(0, 16), comm: deck.slice(16, 19), picks: [null, null], win: null };
}
const handOf = (r, pick) => evalPoker([r.cards[pick[0]], r.cards[pick[1]], ...r.comm]);
// 16장 중 가장 좋은 2장
export function bestPick(r, known = null) {
  let best = null;
  for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) {
    const cs = [known ? known[a] : r.cards[a], known ? known[b] : r.cards[b]];
    const v = evalPoker([...cs, ...r.comm]).v;
    if (!best || v > best.v) best = { v, pick: [a, b] };
  }
  return best;
}
// 컴퓨터: 실력만큼 카드를 기억하고, 기억 못 한 카드는 아무 카드로 착각
function cpuPick(r, level) {
  const acc = [0.45, 0.7, 0.92][level];
  const deck = pokerDeck();
  const known = r.cards.map((c) => (Math.random() < acc ? c : deck[Math.floor(Math.random() * deck.length)]));
  return bestPick(r, known).pick;
}
const winsOf = (d) => [0, 1].map((s) => d.rounds.filter((r) => r.win === s).length);

export default {
  id: 'mempoker',
  name: '외워서 포커',
  guide: {
    players: '1~2명 (1명이면 컴퓨터와)', time: '5~10분',
    intro: '펼쳐진 카드 16장을 잠깐 외운 뒤, 뒤집힌 카드 중 2장을 골라 공유 카드 3장과 함께 더 높은 포커 족보를 만드는 기억력 대결이에요.',
    rules: [
      '52장 중 16장을 펼쳐 보여 줘요. 정해진 시간(기본 20초) 동안 카드의 자리와 무늬·숫자를 외우세요. 둘 다 같이 봐요.',
      '시간이 지나면 16장이 모두 뒤집히고, 남은 카드에서 공유 카드 3장이 공개돼요.',
      '외운 걸 떠올려 뒤집힌 16장 중 2장을 골라요. 둘이 할 때는 차례로 "보기"를 눌러 몰래 골라요. 상대와 같은 카드를 골라도 돼요.',
      '내 2장 + 공유 3장, 모두 5장으로 만든 포커 족보가 높은 사람이 그 판을 이겨요. 족보가 똑같으면 그 판은 무승부예요.',
      '족보 순서: 로열 스트레이트 플러시 > 스트레이트 플러시 > 포카드 > 풀하우스 > 플러시 > 스트레이트 > 트리플 > 투페어 > 원페어 > 하이카드.',
      '먼저 3판을 이기면 승리해요(5판 3선승).',
    ],
    scoring: ['승·패·무승부로 전적에 남아요.', '판이 끝나면 그 판에서 만들 수 있었던 가장 좋은 족보도 보여 줘요.'],
    tips: [
      '16장을 다 외우려 하지 말고, 공유 카드로 쓸 만한 높은 숫자·같은 무늬를 위주로 외우세요.',
      '자리를 줄 단위로 묶어 "윗줄: 하트 K, 스페이드 3…"처럼 소리 없이 읊으면 잘 외워져요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르거나, 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'memoSec', label: '외우는 시간', default: 20, options: [10, 20, 30, 45].map((v) => ({ value: v, label: `${v}초` })) },
    { key: 'target', label: '승리 조건', default: 3, options: [{ value: 1, label: '단판' }, { value: 2, label: '3판 2선승' }, { value: 3, label: '5판 3선승' }] },
    levelField(),
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대결',

  initData(players, settings) { return { target: Number(settings?.target ?? 3), memoSec: Number(settings?.memoSec ?? 20), rounds: [deal()], phase: 'memo', winner: null, draw: false }; },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null && !session.data.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    ensureStyle();
    const d = session.data;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    let open = false;
    let pick = [];
    let left = d.memoSec;
    let timer = null;
    const over = () => d.winner != null || d.draw || session.status === 'finished';
    const cur = () => d.rounds[d.rounds.length - 1];
    const pickSeat = () => [0, 1].find((s) => !cur().picks[s] && s !== cpuSeat);

    const startMemo = () => {
      clearInterval(timer);
      left = d.memoSec;
      timer = setInterval(() => {
        if (!root.isConnected) { clearInterval(timer); return; }
        left--;
        if (left <= 0) { clearInterval(timer); endMemo(); return; }
        const el = root.querySelector('#mp-left'); if (el) el.textContent = left;
      }, 1000);
    };
    const endMemo = () => {
      clearInterval(timer);
      d.phase = 'pick';
      if (cpuSeat >= 0) cur().picks[cpuSeat] = cpuPick(cur(), level);
      ctx.save(); draw();
    };
    const resolve = () => {
      const r = cur();
      const v = [0, 1].map((s) => handOf(r, r.picks[s]).v);
      r.win = v[0] === v[1] ? null : v[0] > v[1] ? 0 : 1;
      d.phase = 'result';
      const w = winsOf(d);
      if (w[0] >= d.target) d.winner = 0; else if (w[1] >= d.target) d.winner = 1;
      else if (d.rounds.length >= d.target * 2 + 3) { d.draw = w[0] === w[1]; if (!d.draw) d.winner = w[0] > w[1] ? 0 : 1; } // 무승부가 계속될 때 끝없이 가지 않게
    };

    const grid = (r, { faceUp, clickable }) => `<div class="mp-grid">${r.cards.map((c, i) => {
      const k = pick.indexOf(i);
      const owners = d.phase === 'result' ? [0, 1].filter((s) => r.picks[s]?.includes(i)) : [];
      return `<button class="mp-slot ${k >= 0 ? 'sel' : ''} ${owners.map((s) => `own${s}`).join(' ')}" data-i="${i}" ${clickable ? '' : 'disabled'}>${faceUp || owners.length ? pokerCardHtml(c) : BACK}${owners.length ? `<small>${owners.map((s) => esc(players[s].name)).join('·')}</small>` : ''}</button>`;
    }).join('')}</div>`;

    const body = () => {
      const r = cur();
      if (d.phase === 'memo') {
        return `<p class="center">카드를 외우세요! <b id="mp-left" class="mp-left">${left}</b>초</p>${grid(r, { faceUp: true, clickable: false })}
          <div class="chess-actions"><button class="btn small" data-act="ready">다 외웠어요</button></div>`;
      }
      const comm = `<div class="mp-comm"><span class="muted">공유 카드</span>${r.comm.map(pokerCardHtml).join('')}</div>`;
      if (d.phase === 'pick') {
        const s = pickSeat();
        if (cpuSeat < 0 && !open) return `${comm}<div class="bw-curtain"><p><b>${esc(players[s].name)}</b>님이 고를 차례예요.<br>${esc(players[1 - s].name)}님은 화면을 보지 마세요.</p><button class="btn primary" data-act="open">보기</button></div>`;
        return `${comm}<p class="center"><b>${esc(players[s].name)}</b>님, 뒤집힌 카드 중 2장을 고르세요 (${pick.length}/2)</p>${grid(r, { faceUp: false, clickable: true })}
          <div class="chess-actions"><button class="btn primary" data-act="pick" ${pick.length === 2 ? '' : 'disabled'}>이 2장으로</button></div>`;
      }
      const best = bestPick(r);
      return `${comm}<table class="eq-res">${[0, 1].map((s) => { const h = handOf(r, r.picks[s]); return `<tr class="${r.win === s ? 'win' : ''}"><td>${esc(players[s].name)}</td><td>${r.picks[s].map((i) => pokerCardHtml(r.cards[i])).join('')}</td><td><b>${esc(h.name)}</b>${r.win === s ? ' 🏆' : ''}</td></tr>`; }).join('')}</table>
        <p class="center muted">${r.win == null ? '이번 판은 무승부' : `${esc(players[r.win].name)} 이번 판 승리`} · 만들 수 있었던 최고 족보: ${esc(evalPoker([r.cards[best.pick[0]], r.cards[best.pick[1]], ...r.comm]).name)}</p>
        ${grid(r, { faceUp: true, clickable: false })}
        <div class="chess-actions">${over() ? (session.status !== 'finished' ? '<button class="btn primary" data-act="finish">전적에 기록</button>' : '') : '<button class="btn primary" data-act="next">다음 판</button>'}</div>`;
    };

    const draw = () => {
      const w = winsOf(d);
      root.innerHTML = `<section class="card pk mp">
        <div class="bw-sides">${[0, 1].map((s) => `<div class="bw-side"><b>${esc(players[s].name)}</b><span class="muted">${w[s]}승</span></div>`).join('<span class="bw-vs">' + w[0] + ' : ' + w[1] + '</span>')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 승리!` : d.draw ? '무승부' : `${d.rounds.length}판 · ${d.target}판 먼저 이기면 승리`}${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        ${body()}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (session.status === 'finished') return;
      if (act === 'ready' && d.phase === 'memo') return endMemo();
      if (act === 'next' && d.phase === 'result' && !over()) { d.rounds.push(deal()); d.phase = 'memo'; pick = []; open = false; ctx.save(); draw(); return startMemo(); }
      if (d.phase !== 'pick') return;
      if (act === 'open') { open = true; pick = []; return draw(); }
      if (b.dataset.i != null) { const i = Number(b.dataset.i); const k = pick.indexOf(i); if (k >= 0) pick.splice(k, 1); else if (pick.length < 2) pick.push(i); return draw(); }
      if (act === 'pick' && pick.length === 2) {
        cur().picks[pickSeat()] = pick.slice(); pick = []; open = false;
        if (pickSeat() == null) resolve();
        ctx.save(); draw();
        if (over()) setTimeout(() => ctx.finish({ ask: false }), 1800);
      }
    };
    draw();
    if (d.phase === 'memo') startMemo();
  },
};
