// 아슬아슬 13: 빨강·초록·파랑 받침대에 숫자 블록을 올려, 받침대 합이 13 이상이 되게 만든 사람이 그 위 블록 수만큼 벌점
//  각자 숫자 카드 0~6 일곱 장과 색 칩(빨강·초록·파랑 2개씩, 무지개 1개)을 가짐. 매 라운드 카드 1장 + 칩 1개를 몰래 냄
//  놓는 순서: 무지개 칩 → 큰 숫자 → 선부터 시계 방향. 자기 차례에 한 번 패스하면 맨 뒤로(먼저 패스한 사람이 가장 나중)
//  7라운드마다 카드와 칩을 다시 받고(받침대는 그대로), 14라운드 뒤 벌점이 적은 순. 벌점이 같으면 더 최근에 벌점을 받은 사람이 아래
// session.data = { round, start, hands:[{ cards:[숫자], chips:[r,g,b,w] }], stands:[[{ v, p }]×3], pen:[], lastPen:[], step,
//   subs:[{ card, chip }|null], phase:'submit'|'place', queue:[자리], passes:[자리], passedThis:[자리], lastPenalized, log:[] }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612170326';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const LIMIT = 13;
const ROUNDS = 14;
const COLORS = ['빨강', '초록', '파랑', '무지개'];
const CHIP_CLS = ['c-r', 'c-g', 'c-b', 'c-w'];
const freshHand = () => ({ cards: [0, 1, 2, 3, 4, 5, 6], chips: [2, 2, 2, 1] });
const sumOf = (st) => st.reduce((a, c) => a + c.v, 0);

// 놓는 순서: 무지개 먼저, 큰 숫자 먼저, 같으면 선부터 시계 방향
export function placeOrder(subs, start) {
  const n = subs.length;
  return [...Array(n).keys()].sort((a, b) => (subs[a].chip === 3 ? 0 : 1) - (subs[b].chip === 3 ? 0 : 1)
    || subs[b].card - subs[a].card || ((a - start + n) % n) - ((b - start + n) % n));
}

// 컴퓨터가 낼 카드·칩: 지금 받침대 상태로 벌점 위험을 계산해 가장 덜 위험한 것
function cpuSubmit(d, seat, level) {
  const h = d.hands[seat];
  const opts = [];
  for (const card of h.cards) for (let chip = 0; chip < 4; chip++) if (h.chips[chip] > 0) opts.push({ card, chip });
  if (level === 0) return opts[Math.floor(Math.random() * opts.length)];
  const risk = (col, card) => {
    const st = d.stands[col]; const s = sumOf(st);
    if (s + card >= LIMIT) return st.length + 0.5;
    const after = s + card;
    return (after / LIMIT) ** 3 * (st.length + 1) * 0.6; // 아슬아슬하게 쌓을수록 다른 사람이 먼저 터뜨리기 쉬움 (조금은 위험)
  };
  let best = null;
  for (const o of opts) {
    let c = o.chip === 3 ? Math.min(0, 1, 2) && 0 : 0;
    c = o.chip === 3 ? Math.min(...[0, 1, 2].map((k) => risk(k, o.card))) + (level === 2 ? 0.9 : 0.5) : risk(o.chip, o.card);
    // 큰 카드는 일찍 털고, 같은 색 칩을 한쪽만 다 쓰지 않게
    c -= o.card * (d.round % 7 === 0 ? 0 : 0.03);
    c += Math.random() * (level === 2 ? 0.15 : 0.4);
    if (!best || c < best.c) best = { ...o, c };
  }
  return { card: best.card, chip: best.chip };
}
// 무지개 칩으로 놓을 색: 안전한 곳 중 (어려움은) 합이 가장 높아지는 곳 = 다음 사람에게 부담
function cpuColor(d, card, level) {
  const sums = d.stands.map(sumOf);
  const safe = [0, 1, 2].filter((k) => sums[k] + card < LIMIT);
  if (!safe.length) return [0, 1, 2].sort((a, b) => d.stands[a].length - d.stands[b].length)[0];
  if (level === 0) return safe[Math.floor(Math.random() * safe.length)];
  return safe.sort((a, b) => (level === 2 ? sums[b] - sums[a] : sums[a] - sums[b]))[0];
}

export default {
  id: 'over13',
  name: '아슬아슬 13',
  guide: {
    players: '3~8명 (모자라면 컴퓨터가 채워요)', time: '15~25분',
    intro: '세 받침대에 숫자 블록을 올리다가, 받침대 합을 13 이상으로 만든 사람이 그 위 블록을 몽땅 벌점으로 떠안는 눈치 게임이에요.',
    rules: [
      '모두 숫자 카드 0~6 일곱 장과 색 칩 일곱 개(빨강·초록·파랑 2개씩, 무지개 1개)를 받아요.',
      '매 라운드 카드 1장과 칩 1개를 몰래 골라 내요. 칩 색은 블록을 올릴 받침대, 카드 숫자는 블록 무게예요.',
      '모두 내면 한꺼번에 공개하고 놓는 순서를 정해요: 무지개 칩을 낸 사람 → 큰 숫자를 낸 사람 → 같은 숫자면 선부터 시계 방향.',
      '무지개 칩을 낸 사람은 놓을 때 받침대 색을 직접 골라요.',
      '자기 차례에 라운드마다 한 번 "패스"할 수 있어요. 패스한 사람은 모두 놓은 뒤 맨 마지막에 놓고, 여럿이면 먼저 패스한 사람이 가장 나중이에요.',
      '블록을 올려 받침대 합이 13 이상이 되면, 원래 있던 블록을 모두 치우고 그 개수만큼 벌점을 받아요. 방금 올린 내 블록 하나는 남아요.',
      '라운드가 끝나면 그 라운드에 마지막으로 벌점을 받은 사람이 다음 선이에요. 아무도 안 받았으면 선은 그대로예요.',
      '7라운드가 끝나면 카드와 칩을 처음처럼 다시 받아요. 받침대 위 블록은 그대로 두고 14라운드까지 해요.',
      '한 기기로 할 때는 자기 차례에 "보기"를 눌러 몰래 고르고 기기를 넘겨요.',
    ],
    scoring: ['벌점이 적을수록 순위가 높아요. 벌점이 같으면 더 최근에 벌점을 받은 사람이 아래예요.', '점수 칸에는 벌점이 표시돼요.'],
    tips: [
      '큰 숫자는 먼저 놓이니, 받침대 상황이 바뀌기 전에 안전하게 놓을 수 있어요.',
      '0 카드는 절대 터지지 않아요. 위험한 라운드를 위해 아껴 두세요.',
      '블록이 한두 개뿐인 받침대에서 터뜨리면 벌점이 작아요. 일부러 작게 터뜨리는 것도 방법이에요.',
      '무지개 칩은 놓을 때 색을 고를 수 있어 가장 안전해요. 결정적인 순간에 쓰세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 8,
  pickHint: '함께 할 사람을 고르세요. 3명이 안 되면 컴퓨터가 채워요. 누른 순서가 시계 방향 자리 순서예요.',
  settingsFields: [
    { key: 'cpus', label: '컴퓨터 인원', default: 2, show: ({ count }) => count < 8, options: [0, 1, 2, 3, 4].map((v) => ({ value: v, label: v ? `${v}명` : '없음' })) },
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  // 사람 + 컴퓨터가 최소 3명이 되게
  preparePlayers(ps, settings) {
    const want = Math.max(3 - ps.length, Number(settings?.cpus ?? 0));
    const k = Math.max(0, Math.min(want, 8 - ps.length));
    return k ? [...ps, ...cpuPlayers(k)] : ps;
  },
  roundLabel: '판',

  initData(players) {
    const n = players.length;
    return {
      round: 1, start: Math.floor(Math.random() * n), hands: players.map(freshHand), stands: [[], [], []],
      pen: players.map(() => 0), lastPen: players.map(() => -1), step: 0,
      subs: players.map(() => null), phase: 'submit', queue: [], passes: [], passedThis: [], lastPenalized: null, log: [], done: false,
    };
  },
  computeTotals(session) {
    const d = session.data;
    return d.pen.map((p, i) => -p - (d.lastPen[i] >= 0 ? (d.lastPen[i] + 1) / 1000 : 0));
  },
  totalLabel(t) { return `벌점 ${Math.floor(-t + 1e-9)}`; },
  incompleteCount(session) { return session.data.done ? 0 : ROUNDS - session.data.round + 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const n = players.length;
    const level = levelOf(session);
    const humans = players.map((p, i) => (isCpu(p) ? -1 : i)).filter((i) => i >= 0);
    const curtain = humans.length > 1;
    let open = !curtain;
    let pickCard = null; let pickChip = null;
    let busy = false;
    let msg = '';
    const over = () => d.done || session.status === 'finished';

    const submitSeat = () => [...Array(n).keys()].find((i) => !d.subs[i] && !isCpu(players[i]));
    const placer = () => (d.queue.length ? d.queue[0] : d.passes.length ? d.passes[d.passes.length - 1] : null);
    const actor = () => (over() ? null : d.phase === 'submit' ? submitSeat() : placer());

    const reveal = () => {
      players.forEach((p, i) => { if (isCpu(p) && !d.subs[i]) d.subs[i] = cpuSubmit(d, i, level); });
      d.subs.forEach((s, i) => { const h = d.hands[i]; h.cards.splice(h.cards.indexOf(s.card), 1); h.chips[s.chip]--; });
      d.queue = placeOrder(d.subs, d.start);
      d.passes = []; d.passedThis = []; d.lastPenalized = null;
      d.phase = 'place';
      msg = `공개! 놓는 순서: ${d.queue.map((i) => players[i].name).join(' → ')}`;
    };

    const place = (seat, col) => {
      const sub = d.subs[seat];
      if (d.queue[0] === seat) d.queue.shift(); else d.passes.pop();
      const st = d.stands[col];
      d.step++;
      if (sumOf(st) + sub.card >= LIMIT) {
        const k = st.length;
        d.pen[seat] += k; d.lastPen[seat] = d.step; d.lastPenalized = seat;
        d.stands[col] = [{ v: sub.card, p: seat }];
        msg = `${players[seat].name}: ${COLORS[col]}에 ${sub.card} → 합 ${sumOf(st) + sub.card}, 터짐! 벌점 ${k}`;
        d.log.push({ r: d.round, p: seat, col, v: sub.card, pen: k });
      } else {
        st.push({ v: sub.card, p: seat });
        msg = `${players[seat].name}: ${COLORS[col]}에 ${sub.card} (합 ${sumOf(st)})`;
        d.log.push({ r: d.round, p: seat, col, v: sub.card, pen: 0 });
      }
      if (placer() == null) endRound();
    };
    const pass = (seat) => {
      d.queue.shift(); d.passes.push(seat); d.passedThis.push(seat);
      msg = `${players[seat].name} 패스`;
      if (!d.queue.length && placer() == null) endRound();
    };
    const endRound = () => {
      if (d.lastPenalized != null) d.start = d.lastPenalized;
      d.subs = players.map(() => null);
      d.phase = 'submit';
      if (d.round >= ROUNDS) { d.done = true; return; }
      d.round++;
      if (d.round === 8) { d.hands = players.map(freshHand); msg += ' · 카드와 칩을 다시 받았어요'; }
    };

    const commit = () => {
      ctx.save(); draw();
      if (over()) setTimeout(() => ctx.finish({ ask: false }), 1500);
      else step();
    };
    // 컴퓨터 차례 처리 (사람 제출이 다 끝나면 공개)
    const step = () => {
      if (over() || busy) return;
      if (d.phase === 'submit') {
        if (submitSeat() == null) { busy = true; draw(); setTimeout(() => { if (!root.isConnected) return; busy = false; reveal(); commit(); }, 500); }
        return;
      }
      const s = placer();
      if (s == null || !isCpu(players[s])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const sub = d.subs[s];
        const col = sub.chip === 3 ? cpuColor(d, sub.card, level) : sub.chip;
        const st = d.stands[col];
        const canPass = !d.passedThis.includes(s) && d.queue[0] === s && d.queue.length > 1;
        if (level > 0 && canPass && sumOf(st) + sub.card >= LIMIT && st.length >= 2) pass(s);
        else place(s, col);
        commit();
      }, 700 + Math.random() * 400);
    };

    const standsHtml = () => `<div class="o13-stands">${d.stands.map((st, k) => {
      const s = sumOf(st);
      return `<div class="o13-stand ${CHIP_CLS[k]}"><div class="o13-cubes">${st.map((c) => `<span class="o13-cube" title="${esc(players[c.p]?.name)}">${c.v}<small>${esc((players[c.p]?.name || '')[0] || '')}</small></span>`).join('')}</div>
        <div class="o13-base"><b>${COLORS[k]}</b><span class="${s >= 9 ? 'hot' : ''}">합 ${s}</span><small>블록 ${st.length}개</small></div></div>`;
    }).join('')}</div>`;

    const scoreHtml = () => `<table class="eq-res o13-score"><tbody>${players.map((p, i) => `<tr class="${actor() === i ? 'turn' : ''}"><td>${d.start === i ? '<span class="tag">선</span> ' : ''}${esc(p.name)}</td>
      <td class="muted">${d.phase === 'place' && d.subs[i] ? `<span class="o13-chip ${CHIP_CLS[d.subs[i].chip]}"></span>${d.subs[i].card}${d.passedThis.includes(i) ? ' 패스' : ''}` : d.phase === 'submit' && d.subs[i] ? '✓ 냄' : ''}</td>
      <td><b>벌점 ${d.pen[i]}</b></td></tr>`).join('')}</tbody></table>`;

    const handHtml = (s) => {
      const h = d.hands[s];
      return `<div class="o13-hand">
        <p class="muted">카드</p><div class="o13-cards">${[0, 1, 2, 3, 4, 5, 6].map((v) => `<button class="o13-card ${pickCard === v ? 'sel' : ''}" data-card="${v}" ${h.cards.includes(v) ? '' : 'disabled'}>${v}</button>`).join('')}</div>
        <p class="muted">칩</p><div class="o13-chips">${[0, 1, 2, 3].map((c) => `<button class="o13-chipbtn ${pickChip === c ? 'sel' : ''}" data-chip="${c}" ${h.chips[c] ? '' : 'disabled'}><span class="o13-chip ${CHIP_CLS[c]}"></span>${COLORS[c]} ×${h.chips[c]}</button>`).join('')}</div>
        <div class="chess-actions"><button class="btn primary" data-act="submit" ${pickCard != null && pickChip != null ? '' : 'disabled'}>내기</button></div>
      </div>`;
    };

    const panelHtml = () => {
      if (over()) return '';
      if (busy) return `<div class="chess-status">${d.phase === 'submit' ? '공개하는 중…' : '컴퓨터가 놓는 중…'}</div>`;
      const s = actor();
      if (s == null) return '';
      if (d.phase === 'submit') {
        if (curtain && !open) return `<div class="bw-curtain"><p><b>${esc(players[s].name)}</b>님이 고를 차례예요.<br>다른 사람은 화면을 보지 마세요.</p><button class="btn primary" data-act="open">보기</button></div>`;
        return `<p class="center"><b>${esc(players[s].name)}</b>님, 카드 1장과 칩 1개를 고르세요.</p>${handHtml(s)}`;
      }
      if (isCpu(players[s])) return '';
      const sub = d.subs[s];
      const canPass = !d.passedThis.includes(s) && d.queue[0] === s && d.queue.length > 1;
      const cols = sub.chip === 3 ? [0, 1, 2] : [sub.chip];
      return `<div class="o13-place"><p class="center"><b>${esc(players[s].name)}</b>님이 놓을 차례 · <span class="o13-chip ${CHIP_CLS[sub.chip]}"></span>${COLORS[sub.chip]} 칩, 숫자 <b>${sub.card}</b></p>
        <div class="chess-actions">${cols.map((c) => { const after = sumOf(d.stands[c]) + sub.card; return `<button class="btn ${after >= LIMIT ? 'danger' : 'primary'}" data-place="${c}">${COLORS[c]}에 놓기 (합 ${after}${after >= LIMIT ? `, 벌점 ${d.stands[c].length}` : ''})</button>`; }).join('')}
        ${canPass ? '<button class="btn" data-act="pass">패스 (맨 뒤로)</button>' : ''}</div></div>`;
    };

    const draw = () => {
      root.innerHTML = `<section class="card o13-wrap">
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? '게임 끝! 벌점이 적은 순서예요' : `${d.round} / ${ROUNDS} 라운드 · ${d.phase === 'submit' ? '카드·칩 내기' : '블록 놓기'}`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="o13-layout"><div>${standsHtml()}<p class="quiz-msg ok">${esc(msg)}</p></div>
        <div>${panelHtml()}${scoreHtml()}
        ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}</div></div>
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      const s = actor();
      if (s == null) return;
      if (d.phase === 'submit') {
        if (b.dataset.act === 'open') { open = true; pickCard = null; pickChip = null; return draw(); }
        if (b.dataset.card != null) { pickCard = Number(b.dataset.card); return draw(); }
        if (b.dataset.chip != null) { pickChip = Number(b.dataset.chip); return draw(); }
        if (b.dataset.act === 'submit' && pickCard != null && pickChip != null) {
          d.subs[s] = { card: pickCard, chip: pickChip };
          pickCard = null; pickChip = null; open = !curtain; msg = curtain && submitSeat() != null ? '냈어요. 다음 사람에게 넘겨 주세요.' : '';
          return commit();
        }
        return;
      }
      if (isCpu(players[s])) return;
      if (b.dataset.place != null) { place(s, Number(b.dataset.place)); return commit(); }
      if (b.dataset.act === 'pass') { pass(s); return commit(); }
    };
    draw();
    step();
  },
};
