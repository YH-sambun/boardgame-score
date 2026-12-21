// 카드 행마 장기: 가로 5 × 세로 6 판에서 큰 말(王) 1개와 작은 말 3개로, 미리 몰래 정한 행마 카드 순서대로 움직이는 1:1 게임
//  행마 카드 5종(쥐·말·원숭이·코끼리·기린)은 두 사람 모두 같음. 선은 5장 모두, 후는 첫 묶음에서만 4장을 골라 순서를 정함
//  양쪽 첫 카드를 공개하고 선부터 번갈아, 공개된 카드의 행마로 내 말 하나를 움직임. 움직인 뒤 다음 카드를 공개
//  묶음을 다 쓰면 바로 5장 순서를 새로 정함. 상대 王을 잡거나 내 王이 상대 王의 시작 칸에 들어가면 승리
//  움직일 수 있는 말이 없으면 카드만 쓰고 넘김. 둘이 합쳐 60수가 지나면 남은 말 수로 승패(같으면 무승부)
// session.data = { first, turn, pieces:[{ p, k, i }], seq:[[카드],[카드]], ptr:[0,0], arrange:[자리], phase, moves, winner, draw, last, log }
import { art } from '../art.js?v=202612210001';
import { curtainHtml } from './curtain.js?v=202612210001';
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES, levelField } from './cpu.js?v=202612210001';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const W = 5; const H = 6;
const MAX_MOVES = 60;
export const CARDS = [
  { id: 'rat', name: '쥐', emoji: '🐭', desc: '상하좌우 1칸' },
  { id: 'horse', name: '말', emoji: '🐴', desc: '한쪽으로 2칸 + 옆으로 1칸 (뛰어넘음)' },
  { id: 'monkey', name: '원숭이', emoji: '🐵', desc: '둘레 8칸 중 1칸' },
  { id: 'elephant', name: '코끼리', emoji: '🐘', desc: '대각선으로 1칸 또는 2칸 (못 뛰어넘음)' },
  { id: 'giraffe', name: '기린', emoji: '🦒', desc: '상하좌우로 정확히 2칸 (뛰어넘음)' },
];
const cardOf = (id) => CARDS.find((c) => c.id === id);
const xy = (i) => [i % W, Math.floor(i / W)];
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x);
// 화면 위쪽이 6줄(후), 아래쪽이 1줄(선 자리 = 자리 0). 칸 번호: y=0 이 위
const sq = (name) => at('abcde'.indexOf(name[0]), H - Number(name[1]));
const HOME = [sq('c1'), sq('c6')]; // 자리별 王 시작 칸
const sqName = (i) => { const [x, y] = xy(i); return `${'abcde'[x]}${H - y}`; };

// 행마: 카드 id 로 갈 수 있는 칸 (모든 카드는 앞뒤 대칭이라 방향을 뒤집을 필요 없음)
export function targets(pieces, pc, card) {
  const [x, y] = xy(pc.i);
  const own = (i) => pieces.some((q) => q.i === i && q.p === pc.p);
  const enemy = (i) => pieces.some((q) => q.i === i && q.p !== pc.p);
  const out = [];
  const add = (dx, dy) => { const j = at(x + dx, y + dy); if (j >= 0 && !own(j)) out.push(j); };
  if (card === 'rat') [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => add(a, b));
  if (card === 'giraffe') [[2, 0], [-2, 0], [0, 2], [0, -2]].forEach(([a, b]) => add(a, b));
  if (card === 'monkey') for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (a || b) add(a, b);
  if (card === 'horse') [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].forEach(([a, b]) => add(a, b));
  if (card === 'elephant') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const j1 = at(x + a, y + b);
    if (j1 < 0 || own(j1)) continue;
    out.push(j1);
    if (enemy(j1)) continue;
    const j2 = at(x + 2 * a, y + 2 * b);
    if (j2 >= 0 && !own(j2)) out.push(j2);
  }
  return out;
}
const legal = (d, p) => { const c = curCard(d, p); return d.pieces.filter((q) => q.p === p).flatMap((pc) => targets(d.pieces, pc, c).map((to) => ({ pc, to }))); };
const curCard = (d, p) => d.seq[p][d.ptr[p]];

// 카드 모양 그림 (가운데가 말, 회색이 갈 수 있는 칸)
export function cardDiagram(id) {
  const cells = [];
  const fake = [{ p: 0, k: false, i: 2 * W + 2 }];
  const t = id ? new Set(targets(fake, fake[0], id).map((i) => { const [x, y] = xy(i); return `${x},${y}`; })) : new Set();
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) cells.push(`<i class="${x === 2 && y === 2 ? 'me' : t.has(`${x},${y}`) ? 'go' : ''}"></i>`);
  return `<span class="cj-dia">${cells.join('')}</span>`;
}

function cpuArrange(n) { const ids = CARDS.map((c) => c.id); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } return ids.slice(0, n); }
function cpuMove(d, p, level) {
  const opts = legal(d, p);
  if (!opts.length) return null;
  if (level === 0) return opts[Math.floor(Math.random() * opts.length)];
  const o = 1 - p;
  const oppCard = curCard(d, o);
  const score = ({ pc, to }) => {
    const victim = d.pieces.find((q) => q.i === to && q.p === o);
    if (victim?.k) return 1000;
    if (pc.k && to === HOME[o]) return 900;
    const after = d.pieces.filter((q) => q !== victim).map((q) => (q === pc ? { ...q, i: to } : q));
    let v = victim ? 5 : 0;
    // 상대가 지금 공개된 카드로 다음에 잡을 수 있는 내 말
    const threatened = new Set(after.filter((q) => q.p === o).flatMap((q) => targets(after, q, oppCard)));
    const myKing = after.find((q) => q.p === p && q.k);
    if (myKing && (threatened.has(myKing.i) || after.some((q) => q.p === o && q.k && q.i !== undefined && HOME[p] === q.i))) v -= 500;
    const oppKing = after.find((q) => q.p === o && q.k);
    if (oppKing && targets(after, oppKing, oppCard).includes(HOME[p]) && !after.some((q) => q.p === p && q.i === HOME[p])) v -= 300;
    v -= after.filter((q) => q.p === p && !q.k && threatened.has(q.i)).length * 2;
    if (pc.k) { const [x, y] = xy(to); const [hx, hy] = xy(HOME[o]); v += (6 - Math.abs(x - hx) - Math.abs(y - hy)) * (level === 2 ? 0.4 : 0.2); }
    return v + Math.random() * (level === 2 ? 0.2 : 1.5);
  };
  return opts.map((m) => ({ ...m, v: score(m) })).sort((a, b) => b.v - a.v)[0];
}

export default {
  id: 'cardjanggi',
  name: '카드 행마 장기',
  guide: {
    players: '1~2명 (1명이면 컴퓨터와)', time: '10~15분',
    intro: '말마다 움직임이 정해진 게 아니라, 미리 몰래 정해 둔 동물 행마 카드 순서대로 움직이는 작은 장기예요. 상대 王을 잡거나 내 王을 상대 王의 시작 칸에 넣으면 이겨요.',
    rules: [
      '판은 가로 5칸 × 세로 6칸이에요. 각자 큰 말(王) 1개와 작은 말 3개로 시작해요. 아래쪽: 王 c1, 작은 말 b1·c2·d1 / 위쪽: 王 c6, 작은 말 b6·c5·d6.',
      '행마 카드는 다섯 종류이고 두 사람이 똑같이 가져요. 쥐: 상하좌우 1칸 · 원숭이: 둘레 8칸 · 코끼리: 대각선 1~2칸(뛰어넘기 불가) · 기린: 상하좌우 정확히 2칸(뛰어넘음) · 말: 2칸+옆 1칸(뛰어넘음).',
      '동전 던지기로 선을 정해요. 선은 5장 모두, 후는 첫 묶음에서만 5장 중 4장을 골라 순서를 몰래 정해요. 그 뒤 묶음부터는 둘 다 5장이에요.',
      '양쪽 첫 카드를 함께 공개하고 선부터 번갈아 둬요. 내 공개 카드의 행마로 내 말 아무거나 하나를 움직이고, 상대 말이 있는 칸으로 가면 잡아요.',
      '움직인 뒤 다음 카드를 공개해요. 묶음의 마지막 카드를 쓰면 바로 5장 순서를 새로 정하고 첫 카드를 공개해요.',
      '상대 王을 잡거나, 내 王이 상대 王의 시작 칸에 들어가면 이겨요(상대 말이 있어도 잡으며 들어가면 이겨요).',
      '공개 카드로 움직일 수 있는 말이 없으면 카드만 쓰고 차례를 넘겨요. 둘이 합쳐 60수가 지나면 남은 말이 많은 쪽이 이기고, 같으면 무승부예요.',
      '한 기기로 할 때는 카드 순서를 정할 때만 "보기"를 눌러 몰래 정해요. 공개된 카드는 둘 다 봐요.',
    ],
    scoring: ['승·패·무승부로 전적에 남아요.'],
    tips: [
      '상대의 공개 카드를 보면 상대가 다음에 어디로 올 수 있는지 알 수 있어요. 내 王을 그 자리에 두지 마세요.',
      '후는 첫 묶음이 4장이라 선보다 먼저 순서를 새로 정해요. 상대 카드 순서를 기억해 두면 다음 수를 예상할 수 있어요.',
      '코끼리는 길이 막히면 멀리 못 가요. 기린과 말은 뛰어넘으니 벽 뒤도 노릴 수 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '두 사람을 고르면 먼저 고른 사람이 아래쪽이에요. 선은 동전 던지기로 정해요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [levelField()],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '대국',

  initData() {
    const first = Math.random() < 0.5 ? 0 : 1;
    const pieces = [
      { p: 0, k: true, i: sq('c1') }, { p: 0, k: false, i: sq('b1') }, { p: 0, k: false, i: sq('c2') }, { p: 0, k: false, i: sq('d1') },
      { p: 1, k: true, i: sq('c6') }, { p: 1, k: false, i: sq('b6') }, { p: 1, k: false, i: sq('c5') }, { p: 1, k: false, i: sq('d6') },
    ];
    return { first, turn: first, pieces, seq: [[], []], ptr: [0, 0], arrange: [first, 1 - first], phase: 'arrange', moves: 0, winner: null, draw: false, last: null, log: [], bundles: [0, 0] };
  },
  computeTotals(session) {
    const d = session.data;
    return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : ''; },
  incompleteCount(session) { return session.data.winner == null && !session.data.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const cpuSeat = players.findIndex(isCpu);
    const level = levelOf(session);
    let open = false;
    let order = []; // 순서 정하는 중
    let sel = null;
    let busy = false;
    let msg = '';
    const over = () => d.winner != null || d.draw || session.status === 'finished';
    const needCount = (p) => (p !== d.first && d.bundles[p] === 0 ? 4 : 5);
    const actor = () => (over() ? null : d.phase === 'arrange' ? d.arrange[0] : d.turn);

    const setSeq = (p, ids) => {
      d.seq[p] = ids; d.ptr[p] = 0; d.bundles[p]++;
      d.arrange.shift();
      if (!d.arrange.length) d.phase = 'play';
    };
    const afterMove = (p) => {
      d.ptr[p]++;
      d.moves++;
      if (d.ptr[p] >= d.seq[p].length) { d.arrange.push(p); d.phase = 'arrange'; }
      if (d.winner == null && d.moves >= MAX_MOVES) {
        const c = [0, 1].map((s) => d.pieces.filter((q) => q.p === s).length);
        if (c[0] === c[1]) d.draw = true; else d.winner = c[0] > c[1] ? 0 : 1;
        msg = `60수가 지나 남은 말 수로 판정 (${c[0]} : ${c[1]})`;
      }
      d.turn = 1 - p;
    };
    const move = (p, pc, to) => {
      const victim = d.pieces.find((q) => q.i === to && q.p !== p);
      const from = pc.i;
      if (victim) d.pieces.splice(d.pieces.indexOf(victim), 1);
      pc.i = to;
      d.last = [from, to];
      const card = cardOf(curCard(d, p));
      msg = `${players[p].name}: ${card.emoji}${card.name}로 ${sqName(from)}→${sqName(to)}${victim ? (victim.k ? ' 王을 잡음!' : ' 잡음') : ''}`;
      if (victim?.k || (pc.k && to === HOME[1 - p])) d.winner = p;
      afterMove(p);
    };
    const passTurn = (p) => { const card = cardOf(curCard(d, p)); msg = `${players[p].name}: ${card.name} 카드로 움직일 말이 없어 넘김`; afterMove(p); };

    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1400); return; }
      maybeAuto();
    };
    const maybeAuto = () => {
      if (over() || busy) return;
      const p = actor();
      if (d.phase === 'play' && !isCpu(players[p]) && !legal(d, p).length) { busy = true; draw(); setTimeout(() => { busy = false; passTurn(p); commit(); }, 900); return; }
      if (p !== cpuSeat || cpuSeat < 0) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        if (d.phase === 'arrange') setSeq(p, cpuArrange(needCount(p)));
        else { const m = cpuMove(d, p, level); if (m) move(p, m.pc, m.to); else passTurn(p); }
        commit();
      }, 600 + Math.random() * 400);
    };

    const cardHtml = (id, { small = false, faceDown = false } = {}) => {
      if (faceDown) return '<span class="cj-card back"></span>';
      const c = cardOf(id);
      return `<span class="cj-card ${small ? 'sm' : ''}"><b>${art(`cj-${id}`, small ? 'art-sm' : 'cj-art')} ${c.name}</b>${cardDiagram(id)}${small ? '' : `<small>${c.desc}</small>`}</span>`;
    };
    const handHtml = (p) => {
      const left = d.seq[p].length - d.ptr[p];
      const isMine = cpuSeat < 0 ? false : p !== cpuSeat; // 컴퓨터와 할 때 내 순서는 보여 줌
      const rest = d.seq[p].slice(d.ptr[p] + 1);
      return `<div class="cj-hand ${d.turn === p && d.phase === 'play' && !over() ? 'turn' : ''}"><div class="cj-who"><span class="cj-dot p${p}"></span><b>${esc(players[p].name)}</b>${d.first === p ? ' <small class="muted">선</small>' : ''}</div>
        <div class="cj-cards">${d.seq[p].length && d.ptr[p] < d.seq[p].length ? cardHtml(curCard(d, p)) : '<span class="muted">순서 정하는 중</span>'}
        ${rest.map((id) => (isMine || over() ? cardHtml(id, { small: true }) : cardHtml(id, { faceDown: true }))).join('')}</div>
        <small class="muted">남은 카드 ${Math.max(0, left)}장</small></div>`;
    };
    const boardHtml = () => {
      const p = actor();
      const human = p != null && !isCpu(players[p]) && d.phase === 'play' && !busy;
      const tg = human && sel != null ? targets(d.pieces, d.pieces[sel], curCard(d, p)) : [];
      return `<div class="cj-board">${[...Array(W * H).keys()].map((i) => {
        const pc = d.pieces.find((q) => q.i === i);
        const idx = pc ? d.pieces.indexOf(pc) : -1;
        const can = human && ((pc && pc.p === p) || tg.includes(i));
        const home = HOME.indexOf(i);
        return `<button class="cj-sq ${tg.includes(i) ? 'tgt' : ''} ${sel === idx && idx >= 0 ? 'sel' : ''} ${d.last?.includes(i) ? 'last' : ''} ${home >= 0 ? `home h${home}` : ''}" data-i="${i}" ${can ? '' : 'disabled'}>
          ${pc ? `<span class="cj-pc p${pc.p} ${pc.k ? 'king' : ''}">${art(`pc-${pc.k ? 'k' : 'p'}${pc.p}`, 'cj-pc-art')}</span>` : ''}<small class="cj-coord">${sqName(i)}</small></button>`;
      }).join('')}</div>`;
    };
    const arrangeHtml = () => {
      const p = actor();
      if (isCpu(players[p])) return `<p class="center">${esc(players[p].name)}가 카드 순서를 정하는 중…</p>`;
      if (cpuSeat < 0 && !open) return `${curtainHtml(esc(players[p].name), `카드 순서를 정할`)}`;
      const need = needCount(p);
      return `<div class="cj-arrange"><p class="center"><b>${esc(players[p].name)}</b>님, 쓸 순서대로 카드 ${need}장을 누르세요${need === 4 ? ' (후는 첫 묶음만 4장)' : ''}</p>
        <div class="cj-pick">${CARDS.map((c) => { const k = order.indexOf(c.id); return `<button class="cj-pickbtn ${k >= 0 ? 'sel' : ''}" data-card="${c.id}">${k >= 0 ? `<i>${k + 1}</i>` : ''}${cardHtml(c.id, { small: true })}</button>`; }).join('')}</div>
        <div class="chess-actions"><button class="btn small" data-act="reset" ${order.length ? '' : 'disabled'}>다시</button><button class="btn primary" data-act="arranged" ${order.length === need ? '' : 'disabled'}>이 순서로 정하기</button></div></div>`;
    };
    const statusText = () => {
      if (d.winner != null) return `${esc(players[d.winner].name)} 승리!`;
      if (d.draw) return '무승부';
      const p = actor();
      if (d.phase === 'arrange') return `${esc(players[p].name)} 카드 순서 정하기`;
      return `${d.moves + 1}수 · ${esc(players[p].name)} 차례 (${cardOf(curCard(d, p)).emoji} ${cardOf(curCard(d, p)).name})${busy ? ' …' : ''}`;
    };
    const draw = () => {
      root.innerHTML = `<section class="card cj-card-wrap">
        <div class="chess-status ${over() ? 'done' : ''}">${statusText()}${cpuSeat >= 0 ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="cj-layout">
          <div class="cj-opp">${handHtml(1)}</div><div class="cj-main">${boardHtml()}</div><div class="cj-me">${handHtml(0)}</div>
          <div class="cj-side">
            <p class="quiz-msg ok">${esc(msg)}</p>
            ${!over() && d.phase === 'arrange' ? arrangeHtml() : ''}
            ${!over() && d.phase === 'play' && !isCpu(players[actor()]) ? `<p class="center muted">${sel == null ? '움직일 내 말을 누르세요' : '갈 칸을 누르세요'}</p>` : ''}
            ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
            ${!over() ? '<div class="chess-actions"><button class="btn small ghost" data-act="resign">기권</button></div>' : ''}
            <details class="eq-past"><summary class="muted">행마 카드 보기</summary><div class="cj-all">${CARDS.map((c) => cardHtml(c.id)).join('')}</div></details>
          </div>
        </div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      const p = actor();
      if (act === 'resign') {
        const me = cpuSeat >= 0 ? 1 - cpuSeat : p;
        if (!confirm(`${players[me].name}님이 기권할까요?`)) return;
        d.winner = 1 - me; ctx.save(); draw(); return ctx.finish({ ask: false });
      }
      if (isCpu(players[p])) return;
      if (d.phase === 'arrange') {
        if (act === 'open') { open = true; order = []; return draw(); }
        if (b.dataset.card) { const id = b.dataset.card; const k = order.indexOf(id); if (k >= 0) order.splice(k, 1); else if (order.length < needCount(p)) order.push(id); return draw(); }
        if (act === 'reset') { order = []; return draw(); }
        if (act === 'arranged' && order.length === needCount(p)) { setSeq(p, order.slice()); order = []; open = false; msg = d.phase === 'play' ? '첫 카드를 공개했어요' : ''; return commit(); }
        return;
      }
      if (b.dataset.i == null) return;
      const i = Number(b.dataset.i);
      const pc = d.pieces.find((q) => q.i === i);
      if (pc && pc.p === p) { sel = d.pieces.indexOf(pc); return draw(); }
      if (sel != null && targets(d.pieces, d.pieces[sel], curCard(d, p)).includes(i)) { move(p, d.pieces[sel], i); sel = null; return commit(); }
    };
    draw();
    maybeAuto();
  },
};
