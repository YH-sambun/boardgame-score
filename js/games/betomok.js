// 베팅 오목: 라운드마다 연속된 빈 점 3개를 놓고 포인트를 몰래 나눠 걸어, 더 많이 건 사람의 돌이 놓이는 오목
//  선택 → 베팅 → 착수를 반복. 매 라운드 10포인트를 새로 받고, 쓰고 남은 포인트는 절반(버림)만 다음 라운드로 이월
//  같은 점에 같은 포인트를 걸면 그 라운드에 점을 고르지 않은 사람의 돌. 정확히 5개여야 오목(6목 이상은 아님), 금수 없음
//  한 기기를 넘겨 가며 베팅(가림막). 1명만 고르면 컴퓨터와
// session.data = { size, first, board:'0..'(빈 0, 흑 1, 백 2), carry:[0,0], rounds:[{ sel, cells:[3]|null, bets:[[3]|null,[3]|null], win:[3]|null, carryIn:[2] }], winner, draw, fives:[0,0] }
import { isCpu, levelField, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170306';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PER_ROUND = 10;
const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
const LABELS = ['A', 'B', 'C'];

// 놓을 수 있는 "연속된 빈 점 3개" 모두 (가로·세로·대각선)
export function lines3(board, N) {
  const out = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    for (const [dx, dy] of DIRS) {
      const cells = [0, 1, 2].map((k) => [x + dx * k, y + dy * k]);
      if (cells.every(([a, b]) => a >= 0 && b >= 0 && a < N && b < N && board[b * N + a] === '0')) out.push(cells.map(([a, b]) => b * N + a));
    }
  }
  return out;
}
// 고른 세 점이 한 줄로 이어져 있는지 (순서는 상관없음) → 줄 순서로 정렬해서 돌려줌
export function asLine(cells, N) {
  if (cells.length !== 3 || new Set(cells).size !== 3) return null;
  const pts = cells.map((i) => [i % N, Math.floor(i / N)]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const dx = pts[1][0] - pts[0][0]; const dy = pts[1][1] - pts[0][1];
  if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1) return null;
  if (pts[2][0] - pts[1][0] !== dx || pts[2][1] - pts[1][1] !== dy) return null;
  return pts.map(([x, y]) => y * N + x);
}
// 판 전체에서 정확히 다섯 개로 이어진 줄의 수 (색 c)
export function countFives(board, N, c) {
  let n = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (board[y * N + x] !== c) continue;
    for (const [dx, dy] of DIRS) {
      const px = x - dx; const py = y - dy;
      if (px >= 0 && py >= 0 && px < N && py < N && board[py * N + px] === c) continue; // 줄의 시작점만 셈
      let len = 0;
      for (let k = 0; ; k++) { const a = x + dx * k; const b = y + dy * k; if (a < 0 || b < 0 || a >= N || b >= N || board[b * N + a] !== c) break; len++; }
      if (len === 5) n++;
    }
  }
  return n;
}
// 그 점에 c 돌을 두면 생기는 가장 긴 줄
function runIf(board, N, i, c) {
  const x = i % N; const y = Math.floor(i / N);
  let best = 1;
  for (const [dx, dy] of DIRS) {
    let n = 1;
    for (const s of [1, -1]) for (let k = 1; ; k++) { const a = x + dx * k * s; const b = y + dy * k * s; if (a < 0 || b < 0 || a >= N || b >= N || board[b * N + a] !== c) break; n++; }
    best = Math.max(best, n);
  }
  return best;
}
const RUN_VAL = [0, 1, 3, 9, 30, 200, 4];
// 이 점이 나(c)에게 얼마나 중요한지: 내 줄을 키우는 값 + 상대 줄을 막는 값
function cellValue(board, N, i, c) {
  const o = c === '1' ? '2' : '1';
  const mid = (N - 1) / 2; const x = i % N; const y = Math.floor(i / N);
  const center = 1 - (Math.abs(x - mid) + Math.abs(y - mid)) / (2 * N);
  return RUN_VAL[Math.min(6, runIf(board, N, i, c))] + 0.8 * RUN_VAL[Math.min(6, runIf(board, N, i, o))] + center;
}
const rnd = (xs) => xs[Math.floor(Math.random() * xs.length)];

// 컴퓨터가 고르는 세 점: 나에게 좋은 줄 (쉬움은 아무 줄이나)
function cpuSelect(board, N, seat, level) {
  const all = lines3(board, N);
  if (!all.length) return null;
  if (level === 0) return rnd(all);
  const c = String(seat + 1);
  const scored = all.map((l) => ({ l, v: l.reduce((a, i) => a + cellValue(board, N, i, c), 0) })).sort((a, b) => b.v - a.v);
  return rnd(scored.slice(0, level === 2 ? 2 : 6)).l;
}
// 컴퓨터 베팅: 중요한 점일수록 많이, 급할 때(4줄 위협)는 거의 다 씀
function cpuBet(board, N, seat, cells, avail, level) {
  const c = String(seat + 1);
  const vals = cells.map((i) => cellValue(board, N, i, c));
  const urgent = Math.max(...vals) >= 30;
  let spend = level === 0 ? 3 + Math.floor(Math.random() * (avail - 2))
    : Math.round(avail * (urgent ? 0.9 : level === 2 ? 0.55 + Math.random() * 0.2 : 0.5 + Math.random() * 0.3));
  spend = Math.max(3, Math.min(avail, spend));
  const bets = [1, 1, 1];
  let left = spend - 3;
  const w = level === 0 ? [1, 1, 1] : vals.map((v) => v * v);
  const sum = w.reduce((a, b) => a + b, 0);
  const extra = w.map((x) => Math.floor(left * x / sum));
  extra.forEach((x, k) => { bets[k] += x; left -= x; });
  bets[vals.indexOf(Math.max(...vals))] += left;
  return bets;
}

export default {
  id: 'betomok',
  name: '베팅 오목',
  guide: {
    players: '1~2명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '돌을 번갈아 두는 대신, 매 라운드 이어진 빈 점 세 곳에 포인트를 몰래 나눠 걸어 더 많이 건 사람이 그 점을 차지하는 오목이에요. 먼저 정확히 다섯 개를 이으면 이겨요.',
    rules: [
      '라운드마다 "고르는 사람"이 가로·세로·대각선으로 이어진 빈 점 세 곳(A·B·C)을 골라요. 고르는 사람은 라운드마다 번갈아 바뀌어요.',
      '두 사람은 매 라운드 10포인트를 새로 받아 A·B·C에 몰래 나눠 걸어요. 각 점에 최소 1포인트, 정수로만 걸 수 있어요.',
      '쓰고 남은 포인트는 절반만(소수점 버림) 다음 라운드로 넘어가요. 예: 5포인트가 남으면 2포인트가 이월돼요.',
      '점마다 더 많이 건 사람의 돌이 놓여요. 같은 포인트면 그 라운드에 점을 고르지 않은 사람의 돌이 놓여요.',
      '건 포인트와 남은 포인트는 상대에게 보이지 않아요. 어느 점을 누가 가져갔는지만 보여요.',
      '세 점이 모두 놓인 뒤 오목이 생기면 이겨요. 둘 다 생기면 오목 개수가 많은 사람이 이기고, 같으면 무승부예요.',
      '돌이 정확히 다섯 개 이어져야 오목이에요. 여섯 개 이상은 오목이 아니고, 쌍삼 같은 금지 수는 없어요.',
      '한 기기로 할 때는 자기 베팅 차례에 "보기"를 눌러 걸고, 기기를 상대에게 넘겨요.',
    ],
    scoring: ['이기면 승, 지면 패, 비기면 무승부로 전적에 남아요.', '게임이 끝나면 라운드마다 건 포인트를 모두 공개해요.'],
    tips: [
      '상대가 꼭 막아야 하는 점(내 넷이 되는 점)이 들어간 줄을 고르면 상대가 포인트를 크게 써야 해요.',
      '포인트를 아끼면 절반은 사라지지만, 중요한 라운드에 몰아 쓸 수 있어요. 언제 아낄지가 핵심이에요.',
      '동점이면 고르지 않은 사람이 가져가요. 내가 고른 라운드에는 한 점이라도 확실히 이기게 거세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르면 먼저 고른 사람이 흑이에요. 첫 라운드에 점을 고를 사람은 동전 던지기로 정해요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'size', label: '판 크기', default: 11, options: [9, 11, 13, 15].map((v) => ({ value: v, label: `${v}×${v}${v === 11 ? ' (추천)' : ''}` })) },
    levelField(),
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대국',

  initData(players, settings) {
    const size = Number(settings?.size ?? 11);
    const first = Math.random() < 0.5 ? 0 : 1;
    return { size, first, board: '0'.repeat(size * size), carry: [0, 0], rounds: [{ sel: first, cells: null, bets: [null, null], win: null, carryIn: [0, 0] }], winner: null, draw: false, fives: [0, 0] };
  },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null && !session.data.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const N = d.size;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    const over = () => d.winner != null || d.draw || session.status === 'finished';
    let picked = []; // 고르는 중인 점
    let open = false; // 가림막
    let bet = [1, 1, 1];
    let msg = '';
    let busy = false;

    const cur = () => d.rounds[d.rounds.length - 1];
    const avail = (s) => PER_ROUND + cur().carryIn[s];
    const phase = () => (over() ? 'over' : !cur().cells ? 'select' : 'bet');
    // 베팅할 자리: 고른 사람 먼저
    const betSeat = () => { const r = cur(); const a = r.sel; const b = 1 - a; return r.bets[a] == null ? a : r.bets[b] == null ? b : null; };
    const actor = () => (phase() === 'select' ? cur().sel : phase() === 'bet' ? betSeat() : null);

    const resolve = () => {
      const r = cur();
      const b = d.board.split('');
      r.win = r.cells.map((cell, k) => {
        const x = r.bets[0][k]; const y = r.bets[1][k];
        const w = x === y ? 1 - r.sel : x > y ? 0 : 1;
        b[cell] = String(w + 1);
        return w;
      });
      d.board = b.join('');
      const spent = [0, 1].map((s) => r.bets[s].reduce((a, v) => a + v, 0));
      d.carry = [0, 1].map((s) => Math.floor((avail(s) - spent[s]) / 2));
      d.fives = [countFives(d.board, N, '1'), countFives(d.board, N, '2')];
      const wonNames = r.win.map((w, k) => `${LABELS[k]} ${players[w].name}`).join(' · ');
      if (d.fives[0] || d.fives[1]) {
        if (d.fives[0] === d.fives[1]) d.draw = true; else d.winner = d.fives[0] > d.fives[1] ? 0 : 1;
      } else if (!lines3(d.board, N).length) d.draw = true;
      msg = `${d.rounds.length}라운드: ${wonNames}`;
      if (!over()) d.rounds.push({ sel: 1 - r.sel, cells: null, bets: [null, null], win: null, carryIn: d.carry.slice() });
    };

    const commit = () => {
      ctx.save(); draw();
      if (over()) setTimeout(() => ctx.finish({ ask: false }), 1400);
      else maybeCpu();
    };

    const maybeCpu = () => {
      if (cpuSeat < 0 || over() || actor() !== cpuSeat || busy) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const r = cur();
        if (phase() === 'select') {
          r.cells = cpuSelect(d.board, N, cpuSeat, level);
          if (!r.cells) { d.draw = true; return commit(); }
        } else {
          r.bets[cpuSeat] = cpuBet(d.board, N, cpuSeat, r.cells, avail(cpuSeat), level);
          if (betSeat() == null) resolve();
        }
        commit();
      }, 600 + Math.random() * 400);
    };

    const boardHtml = () => {
      const r = cur();
      const shown = phase() === 'select' ? picked : r.cells || [];
      const last = d.rounds.length > 1 ? d.rounds[d.rounds.length - 2].cells || [] : [];
      const canPick = phase() === 'select' && actor() !== cpuSeat && !busy;
      return `<div class="omok-board bo-board" style="grid-template-columns:repeat(${N},1fr)">${Array.from({ length: N * N }, (_, i) => {
        const v = d.board[i];
        const k = shown.indexOf(i);
        const cls = `pt ${i % N === 0 ? 'l' : ''} ${i % N === N - 1 ? 'r' : ''} ${i < N ? 't' : ''} ${i >= N * (N - 1) ? 'b' : ''} ${k >= 0 ? 'bo-sel' : ''}`;
        const mark = k >= 0 ? `<b class="bo-mark">${phase() === 'select' ? '' : LABELS[k]}</b>` : '';
        return `<button class="${cls}" data-i="${i}" ${canPick && v === '0' ? '' : 'disabled'}>${v !== '0' ? `<i class="stone s${v} ${last.includes(i) ? 'last' : ''}"></i>` : mark}</button>`;
      }).join('')}</div>`;
    };

    const panelHtml = () => {
      const r = cur();
      const s = actor();
      if (phase() === 'over') return '';
      if (cpuSeat >= 0 && s === cpuSeat) return `<div class="chess-status">${phase() === 'select' ? '컴퓨터가 점을 고르는 중…' : '컴퓨터가 베팅하는 중…'}</div>`;
      if (phase() === 'select') {
        return `<p class="center">${esc(players[s].name)}님, 이어진 빈 점 세 곳을 눌러 고르세요. <span class="muted">(${picked.length}/3)</span></p>
          <div class="chess-actions"><button class="btn small" data-act="unpick" ${picked.length ? '' : 'disabled'}>다시 고르기</button>
          <button class="btn primary small" data-act="confirm" ${asLine(picked, N) ? '' : 'disabled'}>이 세 점으로 정하기</button></div>`;
      }
      if (cpuSeat < 0 && !open) {
        return `<div class="bw-curtain"><p><b>${esc(players[s].name)}</b> 베팅 차례예요.<br>${esc(players[1 - s].name)}님은 화면을 보지 마세요.</p><button class="btn primary" data-act="open">보기</button></div>`;
      }
      const a = avail(s); const used = bet.reduce((x, y) => x + y, 0);
      return `<div class="bo-bet">
        <p class="center"><b>${esc(players[s].name)}</b> · 쓸 수 있는 포인트 <b>${a}</b>${r.carryIn[s] ? ` <small class="muted">(이월 ${r.carryIn[s]})</small>` : ''}</p>
        ${LABELS.map((L, k) => `<div class="bo-row"><b class="bo-lbl">${L}</b><button class="btn small" data-act="dec" data-k="${k}" ${bet[k] <= 1 ? 'disabled' : ''}>−</button><span class="bo-val">${bet[k]}</span><button class="btn small" data-act="inc" data-k="${k}" ${used >= a ? 'disabled' : ''}>+</button></div>`).join('')}
        <p class="center muted">남는 포인트 ${a - used} → 다음 라운드로 ${Math.floor((a - used) / 2)} 이월</p>
        <div class="chess-actions"><button class="btn primary" data-act="bet">베팅 완료</button></div>
      </div>`;
    };

    const historyHtml = () => {
      const done = d.rounds.filter((r) => r.win);
      if (!done.length) return '';
      const reveal = over();
      return `<details class="eq-past" ${reveal ? 'open' : ''}><summary class="muted">라운드 기록${reveal ? ' (건 포인트 공개)' : ''}</summary><table class="eq-res"><tbody>${done.map((r, n) => `<tr><td>${n + 1}R</td><td class="muted">${esc(players[r.sel].name)} 고름</td><td>${r.win.map((w, k) => `${LABELS[k]} <i class="stone s${w + 1}"></i>${reveal ? `<small>${r.bets[0][k]}:${r.bets[1][k]}</small>` : ''}`).join(' ')}</td></tr>`).join('')}</tbody></table></details>`;
    };

    const statusText = () => {
      if (d.winner != null) return `${esc(players[d.winner].name)} 승리!${d.fives[d.winner] > 1 ? ` (오목 ${d.fives[d.winner]}개)` : ''}`;
      if (d.draw) return '무승부';
      const s = actor();
      return `${d.rounds.length}라운드 · ${phase() === 'select' ? `${esc(players[s].name)} 점 고르기` : `${esc(players[s].name)} 베팅`}${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}`;
    };

    const draw = () => {
      root.innerHTML = `<section class="card omok-card bo-card">
        <div class="omok-players">${players.map((p, i) => `<span class="${!over() && actor() === i ? 'turn' : ''}"><i class="stone s${i + 1}"></i>${esc(p.name)}${cur().sel === i && !over() ? ' <small class="muted">고름</small>' : ''}</span>`).join('')}</div>
        <div class="chess-status ${over() ? 'done' : ''}">${statusText()}</div>
        <div class="bo-layout"><div>${boardHtml()}</div><div class="bo-side">
          <p class="quiz-msg ok">${esc(msg)}</p>
          ${panelHtml()}
          ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
          ${historyHtml()}
          ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
        </div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      if (act === 'resign') {
        const me = cpuSeat >= 0 ? 1 - cpuSeat : actor();
        if (!confirm(`${players[me].name}님이 기권할까요?`)) return;
        d.winner = 1 - me; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      const r = cur();
      if (phase() === 'select') {
        if (b.dataset.i != null) {
          const i = Number(b.dataset.i);
          const k = picked.indexOf(i);
          if (k >= 0) picked.splice(k, 1); else if (picked.length < 3) picked.push(i);
          msg = picked.length === 3 && !asLine(picked, N) ? '세 점이 한 줄로 붙어 있어야 해요' : '';
          return draw();
        }
        if (act === 'unpick') { picked = []; msg = ''; return draw(); }
        if (act === 'confirm') {
          const line = asLine(picked, N);
          if (!line) return;
          r.cells = line; picked = []; msg = ''; bet = [1, 1, 1]; open = false;
          return commit();
        }
        return;
      }
      const s = betSeat();
      if (act === 'open') { open = true; bet = [1, 1, 1]; return draw(); }
      if (act === 'inc' || act === 'dec') {
        const k = Number(b.dataset.k);
        const used = bet.reduce((x, y) => x + y, 0);
        if (act === 'inc' && used < avail(s)) bet[k]++;
        if (act === 'dec' && bet[k] > 1) bet[k]--;
        return draw();
      }
      if (act === 'bet') {
        r.bets[s] = bet.slice();
        bet = [1, 1, 1]; open = false;
        if (betSeat() == null) resolve(); else msg = '';
        return commit();
      }
    };
    draw();
    maybeCpu();
  },
};
