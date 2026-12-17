// 숫자 타일 추리: 0~11 검정·흰 타일을 작은 수부터 정렬해 숨기고, 상대 타일의 숫자를 추리해 모두 공개시키는 게임 (다빈치 코드와 비슷한 방식)
//  같은 숫자면 검정이 왼쪽. 차례: 더미에서 1장 뽑기 → 상대의 숨은 타일 하나를 지목해 숫자 말하기
//  맞히면 그 타일 공개 + 계속(또 추리)/멈춤 선택, 틀리면 방금 뽑은 내 타일 공개(더미가 비었으면 내 숨은 타일 하나를 골라 공개)
//  내 타일이 모두 공개되면 탈락, 마지막까지 남은 사람이 승리. 조커(-)를 켜면 원하는 자리에 끼워 넣음
//  한 기기를 돌려 가며(차례마다 가림막), 혼자면 컴퓨터와
// session.data = { pile:[타일], hands:[[{ id, v, c, open }]], turn, drawn:id|null, phase:'draw'|'joker'|'guess'|'after'|'reveal', out:[자리], log:[], winner }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170508';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const sortKey = (t) => t.v * 2 + (t.c === 'b' ? 0 : 1);
const isJ = (t) => t.v === -1;
// 일반 타일을 정렬 자리에 끼움 (조커는 제자리 유지)
export function insertTile(hand, t) {
  if (isJ(t)) { hand.push(t); return hand.length - 1; }
  let at = hand.length;
  for (let k = 0; k < hand.length; k++) if (!isJ(hand[k]) && sortKey(hand[k]) > sortKey(t)) { at = k; break; }
  // 바로 앞이 조커들이면 조커 뒤가 아니라 앞쪽 일반 타일 기준으로 (조커 상대 위치 유지)
  hand.splice(at, 0, t);
  return at;
}
const valName = (v) => (v === -1 ? '조커' : String(v));

// 컴퓨터가 보기에 상대 타일 h[k] 에 올 수 있는 숫자들
function candidates(d, seat, owner, k) {
  const hand = d.hands[owner]; const t = hand[k];
  const seen = new Set();
  for (const [s, h] of d.hands.entries()) for (const x of h) if (x.open || s === seat) seen.add(x.c + x.v);
  let lo = -Infinity; let hi = Infinity;
  for (let j = k - 1; j >= 0; j--) if (hand[j].open && !isJ(hand[j])) { lo = sortKey(hand[j]); break; }
  for (let j = k + 1; j < hand.length; j++) if (hand[j].open && !isJ(hand[j])) { hi = sortKey(hand[j]); break; }
  const out = [];
  for (let v = 0; v <= 11; v++) { const key = v * 2 + (t.c === 'b' ? 0 : 1); if (key > lo && key < hi && !seen.has(t.c + v)) out.push(v); }
  if (d.jokers && !seen.has(t.c + '-1')) out.push(-1);
  return out;
}
function cpuGuess(d, seat, level) {
  const opts = [];
  d.hands.forEach((h, s) => { if (s === seat || d.out.includes(s)) return; h.forEach((t, k) => { if (!t.open) opts.push({ s, k, c: candidates(d, seat, s, k) }); }); });
  if (!opts.length) return null;
  if (level === 0) { const o = opts[Math.floor(Math.random() * opts.length)]; const pool = o.c.length ? o.c : [0]; return { s: o.s, k: o.k, v: pool[Math.floor(Math.random() * pool.length)], n: o.c.length }; }
  opts.sort((a, b) => a.c.length - b.c.length || Math.random() - 0.5);
  const o = level === 2 ? opts[0] : opts[Math.floor(Math.random() * Math.min(3, opts.length))];
  const pool = o.c.length ? o.c : [0];
  return { s: o.s, k: o.k, v: pool[Math.floor(Math.random() * pool.length)], n: o.c.length };
}

export default {
  id: 'numtile',
  name: '숫자 타일 추리',
  like: '다빈치 코드',
  guide: {
    players: '2~4명 (1명이면 컴퓨터와)', time: '10~20분',
    intro: '0~11 숫자 타일을 작은 수부터 늘어놓고 숨긴 뒤, 상대 타일의 숫자를 추리해 맞히는 게임이에요. 내 타일을 끝까지 지키는 사람이 이겨요.',
    rules: [
      '타일은 0~11이 검정·흰색으로 한 장씩, 모두 24장이에요. 2~3명은 4장씩, 4명은 3장씩 받아요.',
      '타일은 작은 숫자부터 왼쪽→오른쪽으로 자동 정렬돼요. 숫자가 같으면 검정이 왼쪽이에요. 색은 모두에게 보이고 숫자는 나만 봐요.',
      '내 차례: 더미에서 1장을 뽑아 내 줄에 넣고, 상대의 숨은 타일 하나를 골라 숫자를 말해요.',
      '맞히면 그 타일이 공개돼요. 계속 추리하거나 멈출 수 있어요. 멈추면 방금 뽑은 타일은 숨긴 채로 남아요.',
      '틀리면 방금 뽑은 내 타일을 공개하고 차례가 끝나요. 더미가 비어 뽑지 못했다면 내 숨은 타일 하나를 골라 공개해요.',
      '타일이 모두 공개되면 탈락이에요. 마지막까지 남은 사람이 이겨요.',
      '조커를 켜면 "-" 타일 2장이 더 들어가요. 조커는 순서와 상관없이 내가 고른 자리에 끼워 넣을 수 있어요.',
      '한 기기로 할 때는 자기 차례에 "보기"를 눌러 내 숫자를 보고, 끝나면 넘겨요.',
    ],
    scoring: ['마지막까지 남은 사람이 1등이고, 먼저 탈락할수록 순위가 낮아요.'],
    tips: [
      '공개된 타일 사이에 있는 숨은 타일은 숫자 범위가 좁아요. 그런 타일부터 노리세요.',
      '내 손에 있는 숫자는 상대에게 없어요. 후보에서 빼고 생각하세요.',
      '맞힌 뒤 계속할지는 확실한 후보가 있을 때만! 틀리면 내 타일이 공개돼요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  pickHint: '함께 할 사람을 고르세요. 1명이면 컴퓨터와 해요. 누른 순서가 차례예요.',
  settingsFields: [
    { key: 'cpus', label: '컴퓨터 인원', default: 1, show: ({ count }) => count < 4, options: [0, 1, 2, 3].map((v) => ({ value: v, label: v ? `${v}명` : '없음' })) },
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
    { key: 'jokers', label: '조커', default: false, options: [{ value: false, label: '없음 (기본)' }, { value: true, label: '2장 넣기' }] },
  ],
  preparePlayers(ps, settings) {
    const want = Math.max(2 - ps.length, Number(settings?.cpus ?? 0));
    const k = Math.max(0, Math.min(want, 4 - ps.length));
    return k ? [...ps, ...cpuPlayers(k)] : ps;
  },
  roundLabel: '판',

  initData(players, settings) {
    const jokers = !!settings?.jokers;
    const tiles = [];
    for (const c of ['b', 'w']) for (let v = 0; v <= 11; v++) tiles.push({ id: c + v, v, c, open: false });
    const normal = shuffle(tiles);
    const n = players.length;
    const per = n === 4 ? 3 : 4;
    const hands = players.map(() => []);
    for (let r = 0; r < per; r++) hands.forEach((h) => insertTile(h, normal.pop()));
    const pile = shuffle([...normal, ...(jokers ? [{ id: 'bj', v: -1, c: 'b', open: false }, { id: 'wj', v: -1, c: 'w', open: false }] : [])]);
    return { jokers, pile, hands, turn: 0, drawn: null, phase: 'draw', out: [], log: [], winner: null };
  },
  computeTotals(session) {
    const d = session.data; const n = session.players.length;
    // 탈락 순서대로 0점, 1점…, 남은 사람(승자) n-1점
    return session.players.map((_, i) => { const k = d.out.indexOf(i); return k >= 0 ? k : d.winner === i ? n - 1 : 0; });
  },
  totalLabel(t) { return `${t}점`; },
  incompleteCount(session) { return session.data.winner == null ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const n = players.length;
    const level = levelOf(session);
    const humans = players.map((p, i) => (isCpu(p) ? -1 : i)).filter((i) => i >= 0);
    const curtain = humans.length > 1;
    let openFor = curtain ? null : humans[0];
    let target = null; // { s, k }
    let busy = false; let msg = '';
    const over = () => d.winner != null || session.status === 'finished';
    const alive = () => [...Array(n).keys()].filter((s) => !d.out.includes(s));

    const checkOut = () => {
      for (const s of alive()) if (d.hands[s].every((t) => t.open)) { d.out.push(s); d.log.push(`${players[s].name} 탈락`); }
      if (alive().length === 1) { d.winner = alive()[0]; }
    };
    const nextTurn = () => {
      d.drawn = null; target = null;
      if (curtain) openFor = null;
      checkOut();
      if (over()) return;
      for (let k = 1; k <= n; k++) { const s = (d.turn + k) % n; if (!d.out.includes(s)) { d.turn = s; break; } }
      d.phase = 'draw';
    };
    const draw1 = () => {
      const s = d.turn;
      if (!d.pile.length) { d.drawn = null; d.phase = 'guess'; msg = '더미가 비어서 뽑지 않고 추리해요'; return; }
      const t = d.pile.pop();
      insertTile(d.hands[s], t);
      d.drawn = t.id;
      d.phase = isJ(t) ? 'joker' : 'guess';
      msg = '';
    };
    const moveJoker = (dir) => {
      const h = d.hands[d.turn]; const k = h.findIndex((t) => t.id === d.drawn);
      const j = k + dir; if (j < 0 || j >= h.length) return;
      [h[k], h[j]] = [h[j], h[k]];
    };
    const guess = (s, owner, k, v) => {
      const t = d.hands[owner][k];
      if (t.v === v) {
        t.open = true;
        msg = `${players[s].name}: ${players[owner].name}의 ${t.c === 'b' ? '검정' : '흰'} 타일은 ${valName(v)} → 정답!`;
        d.log.push(msg);
        checkOut();
        d.phase = over() ? 'guess' : 'after';
      } else {
        msg = `${players[s].name}: ${players[owner].name}의 타일을 ${valName(v)}(으)로 추리 → 틀림`;
        d.log.push(msg);
        const mine = d.hands[s].find((x) => x.id === d.drawn);
        if (mine) { mine.open = true; nextTurn(); } else if (d.hands[s].some((x) => !x.open)) d.phase = 'reveal'; else nextTurn();
      }
    };

    const commit = () => {
      ctx.save(); drawUi();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      step();
    };
    const step = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; drawUi();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        if (d.phase === 'draw') { draw1(); if (d.phase === 'joker') { const h = d.hands[s]; const k = h.findIndex((t) => t.id === d.drawn); const to = Math.floor(Math.random() * h.length); const [t] = h.splice(k, 1); h.splice(to, 0, t); d.phase = 'guess'; } }
        else if (d.phase === 'guess') { const g = cpuGuess(d, s, level); if (g) guess(s, g.s, g.k, g.v); else nextTurn(); }
        else if (d.phase === 'after') {
          const g = cpuGuess(d, s, level);
          const goOn = g && (level === 2 ? g.n <= 2 : level === 1 ? g.n === 1 : Math.random() < 0.3);
          if (goOn) d.phase = 'guess'; else { msg = `${players[s].name}: 멈춤`; nextTurn(); }
        } else if (d.phase === 'reveal') { const h = d.hands[s]; const hid = h.filter((x) => !x.open); hid[Math.floor(Math.random() * hid.length)].open = true; nextTurn(); }
        commit();
      }, 700 + Math.random() * 400);
    };

    const tileHtml = (t, show, extra = '') => `<span class="nt-tile ${t.c === 'b' ? 'blk' : 'wht'} ${t.open ? 'open' : ''} ${extra}">${show || t.open ? (isJ(t) ? '−' : t.v) : ''}</span>`;
    const rowHtml = (s) => {
      const me = openFor === s;
      const h = d.hands[s];
      const canTarget = !over() && d.phase === 'guess' && openFor === d.turn && s !== d.turn && !d.out.includes(s);
      const canReveal = !over() && d.phase === 'reveal' && openFor === d.turn && s === d.turn;
      return `<div class="nt-row ${d.turn === s && !over() ? 'turn' : ''} ${d.out.includes(s) ? 'out' : ''}"><div class="nt-name"><b>${esc(players[s].name)}</b>${d.out.includes(s) ? ' <small class="muted">탈락</small>' : ''}${d.winner === s ? ' 🏆' : ''}</div>
        <div class="nt-tiles">${h.map((t, k) => {
          const sel = target && target.s === s && target.k === k;
          const clickable = (canTarget && !t.open) || (canReveal && !t.open);
          const inner = tileHtml(t, me || over(), `${t.id === d.drawn && d.turn === s ? 'new' : ''} ${sel ? 'sel' : ''}`);
          return clickable ? `<button class="nt-btn" data-s="${s}" data-k="${k}">${inner}</button>` : inner;
        }).join('')}</div></div>`;
    };
    const panelHtml = () => {
      if (over()) return session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '';
      const s = d.turn;
      if (isCpu(players[s])) return `<p class="center">${busy ? `${esc(players[s].name)} 생각 중…` : ''}</p>`;
      if (openFor !== s) return `<div class="bw-curtain"><p><b>${esc(players[s].name)}</b>님 차례예요.<br>다른 사람은 화면을 보지 마세요.</p><button class="btn primary" data-act="open">보기</button></div>`;
      if (d.phase === 'draw') return `<div class="chess-actions"><button class="btn primary" data-act="draw">${d.pile.length ? `타일 뽑기 (남은 ${d.pile.length}장)` : '더미가 비었어요 · 추리하기'}</button></div>`;
      if (d.phase === 'joker') return `<p class="center">조커를 원하는 자리로 옮기세요</p><div class="chess-actions"><button class="btn" data-act="jl">← 왼쪽</button><button class="btn" data-act="jr">오른쪽 →</button><button class="btn primary" data-act="jok">여기에 두기</button></div>`;
      if (d.phase === 'guess') {
        if (!target) return '<p class="center">추리할 상대의 숨은 타일을 누르세요</p>';
        const t = d.hands[target.s][target.k];
        const vals = [...Array(12).keys()].concat(d.jokers ? [-1] : []);
        return `<p class="center">${esc(players[target.s].name)}의 ${t.c === 'b' ? '검정' : '흰'} 타일은 몇일까요?</p><div class="nt-pad">${vals.map((v) => `<button class="key" data-v="${v}">${valName(v)}</button>`).join('')}</div>`;
      }
      if (d.phase === 'after') return `<p class="center">맞혔어요! 계속 추리할까요?</p><div class="chess-actions"><button class="btn primary" data-act="more">계속 추리</button><button class="btn" data-act="stop">멈추기 (차례 끝)</button></div>`;
      if (d.phase === 'reveal') return '<p class="center">틀렸어요. 더미가 비어서, 공개할 내 숨은 타일 하나를 누르세요.</p>';
      return '';
    };
    const drawUi = () => {
      root.innerHTML = `<section class="card nt-card">
        <div class="chess-status ${over() ? 'done' : ''}">${d.winner != null ? `${esc(players[d.winner].name)} 승리!` : `${esc(players[d.turn].name)} 차례 · 더미 ${d.pile.length}장`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="bo-layout"><div class="nt-rows">${players.map((_, s) => rowHtml(s)).join('')}</div>
        <div><p class="quiz-msg ok">${esc(msg)}</p>${panelHtml()}
        ${d.log.length ? `<details class="eq-past"><summary class="muted">기록 ${d.log.length}</summary><ol class="nt-log">${d.log.slice(-12).map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}</div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      const s = d.turn;
      if (isCpu(players[s])) return;
      if (act === 'open') { openFor = s; return drawUi(); }
      if (openFor !== s) return;
      if (act === 'draw' && d.phase === 'draw') { draw1(); ctx.save(); return drawUi(); }
      if (act === 'jl') { moveJoker(-1); return drawUi(); }
      if (act === 'jr') { moveJoker(1); return drawUi(); }
      if (act === 'jok') { d.phase = 'guess'; ctx.save(); return drawUi(); }
      if (b.dataset.s != null) {
        const ts = Number(b.dataset.s); const tk = Number(b.dataset.k);
        if (d.phase === 'reveal' && ts === s) { d.hands[s][tk].open = true; nextTurn(); return commit(); }
        if (d.phase === 'guess') { target = { s: ts, k: tk }; return drawUi(); }
        return;
      }
      if (b.dataset.v != null && target) { const t = target; target = null; guess(s, t.s, t.k, Number(b.dataset.v)); return commit(); }
      if (act === 'more') { d.phase = 'guess'; return drawUi(); }
      if (act === 'stop') { msg = `${players[s].name}: 멈춤`; nextTurn(); return commit(); }
    };
    drawUi();
    step();
  },
};
