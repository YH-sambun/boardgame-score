// 시간 경매: 모두 같은 시간(10분)을 들고 19라운드 동안, 버튼을 누르고 버틴 시간으로 입찰하는 심리 게임
//  한 기기로 하므로 차례대로 몰래 누름: 내 차례에 버튼을 누르고 있으면 카운트다운(5초) → 그 뒤로 누르고 있는 시간이 입찰가(0.1초 단위)
//  카운트다운 중에 손을 떼면 그 라운드는 불참(시간도 안 줄어듦). 남은 시간을 다 쓰면 저절로 떼어짐
//  모두 입찰하면 가장 오래 누른 사람이 승리 토큰 1개. 최고 입찰이 0.1초까지 같으면 유찰. 낙찰 여부와 상관없이 모두 누른 시간만큼 냄
//  공개되는 건 낙찰자와 낙찰 시간, 입찰한 사람 수뿐. 토큰이 가장 많은 사람이 승리, 같으면 남은 시간이 많은 사람
//  1명만 고르면 컴퓨터 3명과 함
// session.data = { quick, rounds, round, left:[ms], tokens:[], bids:[ms | -1 불참 | null 아직], seat, log:[{ round, winner, bid, n }], done }
import { isCpu, cpuPlayers } from './cpu.js?v=202612210001';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (ms) => { const t = Math.max(0, Math.round(ms / 100)); const s = Math.floor(t / 10); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${t % 10}`; };
const MODES = { normal: { total: 600000, count: 5 }, quick: { total: 120000, count: 3 } };
const ROUNDS = 19;
const TOKEN_DIV = 1e7; // 합계 = 토큰 + 남은 시간(ms)/1e7 (같은 토큰이면 남은 시간으로 순위)

// 컴퓨터 입찰: 남은 시간을 남은 라운드로 나눈 값을 기준으로 들쭉날쭉하게, 가끔 불참
export function cpuBid(left, roundsLeft) {
  if (left < 100 || Math.random() < 0.2) return -1;
  const avg = left / Math.max(1, roundsLeft);
  const bid = Math.round((avg * (0.3 + Math.random() * 1.7)) / 100) * 100;
  return Math.min(left, Math.max(100, bid));
}
// 라운드 결과: 가장 큰 입찰이 하나뿐이면 낙찰
export function settle(bids) {
  const valid = bids.map((b, i) => [b, i]).filter(([b]) => b > 0);
  if (!valid.length) return { winner: -1, bid: 0, n: 0 };
  const top = Math.max(...valid.map(([b]) => b));
  const tops = valid.filter(([b]) => b === top);
  return { winner: tops.length === 1 ? tops[0][1] : -2, bid: top, n: valid.length };
}

export default {
  id: 'timeauction',
  name: '시간 경매',
  guide: {
    players: '2~6명 (혼자면 컴퓨터 3명과)', time: '15~25분',
    intro: '모두 같은 시간을 들고 시작해서, 버튼을 누르고 버틴 시간으로 승리 토큰을 사는 경매예요. 얼마나 쓰고 언제 아낄지가 승부예요.',
    rules: [
      `모두 10분(빠른 게임은 2분)을 갖고 시작하고, 경매는 ${ROUNDS}라운드예요.`,
      '한 기기로 하니까 라운드마다 차례대로 몰래 입찰해요. 내 차례가 되면 다른 사람은 화면을 보지 않아요.',
      '큰 버튼을 누르고 있으면 5초(빠른 게임은 3초) 카운트다운이 나와요. 카운트다운 안에 손을 떼면 그 라운드는 불참이고 시간도 줄지 않아요.',
      '카운트다운이 끝난 뒤부터 누르고 있는 시간이 입찰가예요(0.1초 단위). 남은 시간을 다 쓰면 버튼이 저절로 떼어져요. 컴퓨터에서는 스페이스바를 눌러도 돼요.',
      '모두 입찰하면 가장 오래 누른 사람이 승리 토큰 1개를 받아요. 최고 입찰이 0.1초까지 같으면 유찰이에요.',
      '낙찰을 받든 못 받든 모두 자기가 누른 시간만큼 내요.',
      '공개되는 건 낙찰자와 낙찰 시간, 입찰한 사람 수뿐이에요. 다른 사람이 얼마나 썼는지는 알 수 없어요.',
    ],
    scoring: ['토큰이 가장 많은 사람이 이겨요. 토큰이 같으면 남은 시간이 많은 사람이 앞서요.'],
    tips: [
      '남은 시간은 자기 것만 보여요. 낙찰 시간과 입찰자 수를 기억해 두면 다른 사람의 남은 시간을 짐작할 수 있어요.',
      '모두가 아끼는 라운드에는 짧게만 눌러도 낙찰될 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  pickHint: '2~6명을 고르세요. 1명만 고르면 컴퓨터 3명과 해요.',
  settingsFields: [
    { key: 'quick', label: '시간', default: false, options: [{ value: false, label: '10분 (방송 룰)' }, { value: true, label: '2분 (빠른 게임)' }] },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(3)] : ps; },
  roundLabel: '라운드',

  initData(players, settings) {
    const quick = !!settings?.quick;
    const M = MODES[quick ? 'quick' : 'normal'];
    return { quick, rounds: ROUNDS, round: 1, left: players.map(() => M.total), tokens: players.map(() => 0), bids: players.map(() => null), seat: 0, log: [], done: false };
  },
  computeTotals(session) { const d = session.data; return d.tokens.map((t, i) => t + Math.round(d.left[i] / 100) * 100 / TOKEN_DIV); },
  totalLabel(t) {
    const tok = Math.floor(t + 1e-9);
    const left = Math.round((t - tok) * TOKEN_DIV);
    return `토큰 ${tok} · 남은 ${fmt(left)}`;
  },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const M = MODES[d.quick ? 'quick' : 'normal'];
    const over = () => d.done || session.status === 'finished';
    // 화면 단계: pass(다음 사람에게 넘기기) → hold(누르기) → after(뗐음) / result(라운드 결과)
    let stage = 'pass';
    let pressAt = 0; let raf = 0; let lastResult = null; let lastBid = 0;
    const humanSeats = players.map((p, i) => i).filter((i) => !isCpu(players[i]));
    const solo = humanSeats.length === 1;
    if (solo) stage = 'hold';
    const nextSeat = () => humanSeats.find((i) => d.bids[i] == null);

    const finishRound = () => {
      players.forEach((p, i) => { if (isCpu(p) && d.bids[i] == null) d.bids[i] = cpuBid(d.left[i], d.rounds - d.round + 1); });
      const r = settle(d.bids);
      d.bids.forEach((b, i) => { if (b > 0) d.left[i] = Math.max(0, d.left[i] - b); });
      if (r.winner >= 0) d.tokens[r.winner]++;
      d.log.push({ round: d.round, winner: r.winner, bid: r.bid, n: r.n });
      lastResult = r;
      stage = 'result';
      ctx.save(); draw();
    };
    const nextRound = () => {
      if (d.round >= d.rounds) { d.done = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 600); }
      d.round++; d.bids = players.map(() => null); stage = solo ? 'hold' : 'pass';
      ctx.save(); draw();
    };
    const record = (bid) => {
      const s = nextSeat();
      d.bids[s] = bid; lastBid = bid;
      ctx.save();
      if (nextSeat() == null) return finishRound();
      stage = 'after'; draw();
    };

    // 누르기 / 떼기
    const press = () => {
      if (stage !== 'hold' || pressAt) return;
      pressAt = performance.now();
      const s = nextSeat();
      const loop = () => {
        if (!pressAt || !root.isConnected) return;
        const t = performance.now() - pressAt;
        const el = root.querySelector('#ta-btn');
        const cd = M.count * 1000 - t;
        if (el) { el.classList.add('down'); el.querySelector('b').textContent = cd > 0 ? `${Math.ceil(cd / 1000)}` : '누르는 중…'; el.querySelector('small').textContent = cd > 0 ? '지금 떼면 불참' : '떼는 순간이 입찰가'; el.classList.toggle('live', cd <= 0); }
        if (cd <= 0 && -cd >= d.left[s]) return release(); // 남은 시간을 다 씀
        raf = requestAnimationFrame(loop);
      };
      loop();
    };
    const release = () => {
      if (!pressAt) return;
      const t = performance.now() - pressAt; pressAt = 0; cancelAnimationFrame(raf);
      const s = nextSeat();
      const held = t - M.count * 1000;
      record(held <= 0 ? -1 : Math.min(d.left[s], Math.max(100, Math.floor(held / 100) * 100)));
    };

    const draw = () => {
      const s = nextSeat();
      const me = solo ? humanSeats[0] : s;
      let body = '';
      if (over()) {
        const order = players.map((p, i) => i).sort((a, b) => d.tokens[b] - d.tokens[a] || d.left[b] - d.left[a]);
        body = `<div class="chess-status done">끝! ${esc(players[order[0]].name)} 승리</div>
          <ol class="ta-final">${order.map((i) => `<li>${esc(players[i].name)} <b>토큰 ${d.tokens[i]}</b> <small class="muted">남은 ${fmt(d.left[i])}</small></li>`).join('')}</ol>
          ${session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}`;
      } else if (stage === 'result') {
        const r = lastResult;
        body = `<div class="ta-result ${r.winner >= 0 ? 'win' : ''}">${r.winner >= 0 ? `<b>${esc(players[r.winner].name)}</b> 낙찰!<br><span>${fmt(r.bid)}</span>` : r.winner === -2 ? `<b>유찰</b><br><small>최고 입찰이 같은 시간이었어요</small>` : '<b>유찰</b><br><small>아무도 입찰하지 않았어요</small>'}</div>
          <p class="center muted">입찰자 ${r.n}명</p>
          <button class="btn primary block" data-act="next">${d.round >= d.rounds ? '최종 결과' : '다음 라운드'}</button>`;
      } else if (stage === 'pass') {
        body = `<div class="ta-pass"><p><b>${esc(players[s].name)}</b>님 차례예요</p><p class="muted">다른 사람은 화면을 보지 마세요</p></div>
          <button class="btn primary block" data-act="ready">${esc(players[s].name)}님, 준비됐어요</button>`;
      } else if (stage === 'hold') {
        body = `<p class="center"><b>${esc(players[s].name)}</b>님 · 남은 시간 <b>${fmt(d.left[s])}</b></p>
          <button id="ta-btn" class="ta-btn" ${d.left[s] < 100 ? 'disabled' : ''}><b>${d.left[s] < 100 ? '시간 없음' : '눌러서 입찰'}</b><small>${d.left[s] < 100 ? '' : `누르고 있으면 ${M.count}초 카운트다운`}</small></button>
          ${d.left[s] < 100 ? '<button class="btn block" data-act="skip">이번 라운드 불참</button>' : ''}`;
      } else if (stage === 'after') {
        body = `<div class="ta-pass"><p>${lastBid === -1 ? '불참했어요' : '입찰했어요'}</p><p class="muted">다음 사람(${esc(players[s].name)})에게 넘겨 주세요</p></div>
          <button class="btn primary block" data-act="pass">넘겼어요</button>`;
      }
      const past = d.log.slice(-6).reverse().map((l) => `<li>${l.round}R · ${l.winner >= 0 ? `${esc(players[l.winner].name)} ${fmt(l.bid)}` : '유찰'} <small class="muted">(${l.n}명)</small></li>`).join('');
      root.innerHTML = `<section class="card ta-card">
        <div class="quiz-head"><b>${over() ? '경매 끝' : `${d.round} / ${d.rounds} 라운드`}</b><span class="muted">${d.quick ? '2분' : '10분'}</span></div>
        <div class="omok-players">${players.map((p, i) => `<span class="${!over() && stage !== 'result' && i === s ? 'turn' : ''}">${esc(p.name)} <small class="muted">토큰 ${d.tokens[i]}${over() || (solo && i === me) ? ` · ${fmt(d.left[i])}` : ''}</small></span>`).join('')}</div>
        ${body}
        ${past ? `<ul class="ta-log">${past}</ul>` : ''}
      </section>`;
    };

    root.onpointerdown = (e) => { if (e.target.closest('#ta-btn:not([disabled])')) { e.preventDefault(); press(); } };
    const up = () => { if (!root.isConnected) { window.removeEventListener('pointerup', up); return; } release(); };
    root.onpointerup = up; root.onpointercancel = up;
    root.oncontextmenu = (e) => { if (e.target.closest('#ta-btn')) e.preventDefault(); };
    const key = (e) => {
      if (!root.isConnected) { document.removeEventListener('keydown', key); document.removeEventListener('keyup', keyUp); return; }
      if (e.code === 'Space' && stage === 'hold' && !e.repeat) { e.preventDefault(); press(); }
    };
    const keyUp = (e) => { if (e.code === 'Space') { e.preventDefault(); release(); } };
    document.addEventListener('keydown', key); document.addEventListener('keyup', keyUp);
    window.addEventListener('pointerup', up);

    root.onclick = (e) => {
      const act = e.target.closest('button')?.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (act === 'ready') { stage = 'hold'; return draw(); }
      if (act === 'pass') { stage = 'pass'; return draw(); }
      if (act === 'next') return nextRound();
      if (act === 'skip') return record(-1);
    };
    draw();
  },
};
