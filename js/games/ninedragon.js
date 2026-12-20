// 아홉 용석 (구룡투 방식): 1~9 용석 타일을 한 장씩 몰래 내서 큰 숫자가 이기는 9라운드 대결을 3판 2선승으로
//  홀수(1·3·5·7·9)는 흰 타일, 짝수(2·4·6·8)는 검은 타일. 선이 먼저 내면 후는 그 색만 보고 냄. 승패만 알려 줌
//  숫자가 크면 이김, 같으면 무승부. 단 1은 9를 이김. 라운드 승자가 다음 선 (비기면 그대로)
//  한 판: 9라운드를 다 하거나, 남은 라운드를 다 져도 이기는 쪽이 정해지면 끝. 승수가 같으면 그 판은 무효로 다시 함
//  먼저 2판을 이긴 사람이 최종 승리. 한 기기로 할 때는 가림막을 열고 고름. 혼자면 컴퓨터와 대결
// session.data = { rounds:[{ lead, t:[자리0|null, 자리1|null], win:0|1|null }], game, gw:[0,0], past:[{ w:[승수], winner }], lead0, winner }
import { curtainHtml } from './curtain.js?v=202612200150';
import { isCpu, levelField, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612200150';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const TILES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const isBlack = (n) => n % 2 === 0;
// a 가 b 를 이기면 1, 지면 -1, 같으면 0 (1은 9를 이김)
export const cmp = (a, b) => (a === b ? 0 : a === 1 && b === 9 ? 1 : a === 9 && b === 1 ? -1 : a > b ? 1 : -1);
const WINS_NEEDED = 2;
const tileHtml = (n, seat, { hide = false, cls = '' } = {}) => `<span class="nd-tile ${isBlack(n) ? 'blk' : 'wht'} s${seat} ${cls}">${hide ? '' : n}</span>`;

const usedBy = (d, seat) => d.rounds.map((r) => r.t[seat]).filter((x) => x != null);
const leftOf = (d, seat) => TILES.filter((n) => !usedBy(d, seat).includes(n));
const winsOf = (d) => [0, 1].map((s) => d.rounds.filter((r) => r.win === s).length);
const doneRounds = (d) => d.rounds.filter((r) => r.t[0] != null && r.t[1] != null).length;

// 한 판이 끝났는지: 0/1 승자, 'tie' 무효, null 계속
export function gameResult(d) {
  const w = winsOf(d);
  const left = 9 - doneRounds(d);
  if (w[0] > w[1] + left) return 0;
  if (w[1] > w[0] + left) return 1;
  if (!left) return w[0] === w[1] ? 'tie' : w[0] > w[1] ? 0 : 1;
  return null;
}

// 컴퓨터: 쉬움은 아무거나, 보통·어려움은 상대 색으로 남은 숫자를 보고 이길 만한 가장 작은 숫자 (1로 9 잡기도 노림)
export function cpuPick(d, seat, level) {
  const mine = leftOf(d, seat);
  const rnd = (xs) => xs[Math.floor(Math.random() * xs.length)];
  if (level === 0) return rnd(mine);
  const r = d.rounds[d.rounds.length - 1];
  const opp = 1 - seat;
  const oppLeft = leftOf(d, opp);
  const low = (xs) => xs.slice().sort((a, b) => (a === 1 ? 10 : a) - (b === 1 ? 10 : b))[0]; // 1은 9를 잡는 패라 아껴 둠
  if (r.lead !== seat && r.t[opp] != null) {
    const played = r.t[opp];
    const cand = TILES.filter((n) => isBlack(n) === isBlack(played) && (!usedBy(d, opp).includes(n) || n === played));
    const score = (m) => cand.filter((c) => cmp(m, c) > 0).length;
    const beatAll = mine.filter((m) => score(m) === cand.length);
    const beatMost = mine.filter((m) => score(m) * 2 > cand.length);
    if (level === 2 && beatAll.length) return Math.min(...beatAll);
    if (beatMost.length && Math.random() < (level === 2 ? 0.85 : 0.6)) return Math.min(...beatMost);
    return low(mine); // 질 것 같으면 작은 숫자를 버림
  }
  const sorted = oppLeft.slice().sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] ?? 5;
  const good = mine.filter((m) => m > mid && m !== 9);
  if (level === 2 && good.length && Math.random() < 0.6) return Math.min(...good);
  return Math.random() < 0.5 ? rnd(mine) : low(mine);
}

export default {
  id: 'ninedragon',
  name: '아홉 용석',
  guide: {
    players: '1~2명 (1명이면 컴퓨터와)', time: '15~25분',
    intro: '1부터 9까지 용석 타일 아홉 장을 한 장씩 몰래 내서 큰 숫자가 이기는 심리전이에요. 상대에게는 타일 색(홀수·짝수)만 보이고, 1은 9를 잡을 수 있어요. 9라운드짜리 대결을 3판 2선승으로 겨뤄요.',
    rules: [
      '두 사람 모두 1~9 용석 타일을 한 장씩 가져요(한 사람은 청룡, 한 사람은 적룡). 홀수(1·3·5·7·9)는 흰 타일, 짝수(2·4·6·8)는 검은 타일이에요.',
      '선이 먼저 한 장을 몰래 내면, 후는 그 타일의 색만 보고 자기 타일을 골라요.',
      '숫자가 큰 사람이 그 라운드를 이겨요. 같은 숫자면 무승부예요. 단, 1은 9를 이겨요. 숫자는 공개하지 않고 승패만 알려 줘요.',
      '라운드를 이긴 사람이 다음 라운드의 선이 돼요. 비기면 선이 그대로예요.',
      '9라운드를 다 하거나, 남은 라운드를 다 져도 이기는 쪽이 정해지면(예: 먼저 5승) 그 판이 바로 끝나요.',
      '9라운드를 마쳤는데 승수가 같으면 그 판은 무효예요. 타일을 다시 모아 새 판을 해요.',
      '먼저 2판을 이긴 사람이 최종 승리해요. 새 판은 앞 판에서 진 사람이 선이에요.',
      '한 기기로 할 때는 자기 차례에만 "화면 보기"를 눌러 고르고, 고른 뒤 기기를 상대에게 넘겨요.',
    ],
    scoring: ['2판을 먼저 이긴 사람이 승으로 전적에 남아요.', '판이 끝날 때마다 그 판에서 낸 숫자를 모두 공개해요.'],
    tips: [
      '9는 거의 무조건 이기지만, 상대가 흰 타일을 냈다면 1일 수도 있어요. 1이 아직 남은 상대에게 9를 낼 때는 조심하세요.',
      '반대로 내 1은 상대의 9를 잡는 비장의 패예요. 상대가 흰 타일로 선을 잡았을 때 노려 보세요.',
      '상대가 낸 색과 지금까지 승패를 보면 상대에게 남은 숫자를 꽤 좁힐 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르면 먼저 고른 사람이 첫 판의 선(청룡)이에요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [levelField()],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대결',
  tieIsNoWin: true,

  initData() { return { rounds: [{ lead: 0, t: [null, null], win: null }], game: 1, gw: [0, 0], past: [], winner: null }; },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((i) => (d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    const over = () => d.winner != null || session.status === 'finished';
    let open = false; let pick = null; let msg = ''; let thinking = false;
    let reveal = null; // 방금 끝난 판의 라운드 (숫자 공개용)

    const cur = () => d.rounds[d.rounds.length - 1];
    const turnSeat = () => { const r = cur(); return r.t[r.lead] == null ? r.lead : 1 - r.lead; };
    const needCurtain = () => cpuSeat < 0;

    const endGame = (res) => {
      const w = winsOf(d);
      d.past.push({ w, winner: res === 'tie' ? null : res, rounds: d.rounds.filter((r) => r.t[0] != null && r.t[1] != null) });
      reveal = d.past[d.past.length - 1];
      if (res === 'tie') msg = `${d.game}판은 ${w[0]} : ${w[1]} 동점이라 무효예요. 새 판을 해요`;
      else { d.gw[res]++; msg = `${d.game}판 ${players[res].name} 승리 (${w[0]} : ${w[1]})`; }
      if (res !== 'tie' && d.gw[res] >= WINS_NEEDED) { d.winner = res; return; }
      const lead = res === 'tie' ? cur().lead : 1 - res;
      d.game++;
      d.rounds = [{ lead, t: [null, null], win: null }];
    };
    const play = (seat, n) => {
      const r = cur();
      r.t[seat] = n;
      if (r.t[0] != null && r.t[1] != null) {
        const c = cmp(r.t[0], r.t[1]);
        r.win = c === 0 ? null : c > 0 ? 0 : 1;
        msg = r.win == null ? `${doneRounds(d)}라운드: 무승부` : `${doneRounds(d)}라운드: ${players[r.win].name} 승리`;
        reveal = null;
        const res = gameResult(d);
        if (res != null) endGame(res);
        else d.rounds.push({ lead: r.win == null ? r.lead : r.win, t: [null, null], win: null });
      } else msg = '';
      open = false; pick = null;
      ctx.save(); draw();
      if (over()) setTimeout(() => ctx.finish({ ask: false }), 1400);
      else maybeCpu();
    };
    const maybeCpu = () => {
      if (cpuSeat < 0 || over() || turnSeat() !== cpuSeat || thinking) return;
      thinking = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        thinking = false;
        play(cpuSeat, cpuPick(d, cpuSeat, level));
      }, 600 + Math.random() * 500);
    };

    const sideHtml = (s) => {
      const left = leftOf(d, s);
      const b = left.filter(isBlack).length;
      return `<div class="bw-side ${!over() && turnSeat() === s ? 'turn' : ''}"><i class="nd-dragon s${s}" aria-hidden="true"></i><b>${esc(players[s].name)}</b>
        <span class="muted">판 ${d.gw[s]}승 · 이번 판 ${winsOf(d)[s]}승</span><span class="muted nd-left">남은 타일 검 ${b} / 흰 ${left.length - b}</span></div>`;
    };
    const histHtml = (rows, show) => (rows.length ? `<div class="bw-hist">${rows.map((r, k) => `<div class="bw-row"><span class="muted">${k + 1}</span>
        ${[0, 1].map((s) => `<span class="bw-cell ${r.win === s ? 'won' : ''}">${tileHtml(r.t[s], s, { hide: !show })}${r.lead === s ? '<small>선</small>' : ''}</span>`).join('')}
        <span class="muted">${r.win == null ? '무' : esc(players[r.win].name) + ' 승'}</span></div>`).join('')}</div>` : '');
    const pickHtml = () => {
      const s = turnSeat();
      const r = cur();
      const other = 1 - s;
      if (cpuSeat >= 0 && s === cpuSeat) return `<div class="chess-status">${thinking ? '컴퓨터가 고르는 중…' : ''}</div>`;
      if (needCurtain() && !open) return curtainHtml(esc(players[s].name));
      const theirs = r.t[other];
      return `<div class="bw-pick">
        <p class="center">${theirs != null ? `${esc(players[other].name)}님이 낸 타일: ${tileHtml(theirs, other, { hide: true })} ${isBlack(theirs) ? '검은색(짝수)' : '흰색(홀수)'}` : '내가 먼저 내요. 상대는 색만 봐요.'}</p>
        <div class="bw-hand">${TILES.map((n) => `<button class="bw-key ${pick === n ? 'sel' : ''}" data-n="${n}" ${leftOf(d, s).includes(n) ? '' : 'disabled'}>${tileHtml(n, s, { cls: 'big' })}</button>`).join('')}</div>
        <div class="chess-actions"><button class="btn primary" data-act="play" ${pick == null ? 'disabled' : ''}>이 타일 내기</button></div>
      </div>`;
    };
    const draw = () => {
      const w = winsOf(d);
      const rows = d.rounds.filter((r) => r.t[0] != null && r.t[1] != null);
      root.innerHTML = `<section class="card bw-card nd-card">
        <div class="quiz-head"><b>${over() ? '대결 끝' : `${d.game}판`} · 3판 2선승</b><span class="muted">${d.gw[0]} : ${d.gw[1]}</span></div>
        <div class="bw-sides">${sideHtml(0)}<span class="bw-vs">${w[0]} : ${w[1]}</span>${sideHtml(1)}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 최종 승리!` : `${d.game}판 ${doneRounds(d) + 1}라운드 · ${esc(players[turnSeat()].name)} 차례${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}`}</div>
        <p class="quiz-msg ok">${esc(msg)}</p>
        ${over() ? '' : pickHtml()}
        ${over() ? '' : histHtml(rows, false)}
        ${reveal ? `<p class="center muted">${d.past.length}판에서 낸 숫자</p>${histHtml(reveal.rounds, true)}` : ''}
        ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || thinking) return;
      if (act === 'open') { open = true; return draw(); }
      if (b.dataset.n != null) { pick = Number(b.dataset.n); return draw(); }
      if (act === 'play' && pick != null) {
        const s = turnSeat();
        if (!leftOf(d, s).includes(pick)) return;
        play(s, pick);
      }
    };
    draw();
    maybeCpu();
  },
};
