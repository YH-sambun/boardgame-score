// 수식의 탑: 블록 16개(숫자·×·+·− 각각 2,3,5,7)를 옮겨 쌓아, 목표 숫자와 층수에 맞는 더미를 가장 적은 횟수로 만드는 혼자 하는 퍼즐
//  더미는 위에서 아래로 식으로 읽음: 맨 위는 기호 없는 숫자 블록, 나머지는 모두 기호 블록. × 먼저, + − 나중
//  한 번 옮기기 = 더미 위에서 한 개 이상을 함께 들어 다른 더미에 놓기 (놓기 전에 통째로 뒤집을 수 있음). 제자리에서 뒤집는 것도 한 번
//  문제마다 최소 횟수 안에 완성해야 함. 횟수를 다 쓰고도 못 만들면 그 문제 처음으로 돌아가고 기회 하나를 잃음 (기회 3번)
//  판은 이어짐: 다음 문제는 쌓고 난 모양에서 시작
// session.data = { level, piles:[[블록 id, 위→아래]...], start, target, height, par, used, solvedN, lives, problem, total, done, history }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const VALS = [2, 3, 5, 7];
const KIND = ['n', 'x', 'p', 'm'];
const SYM = ['', '×', '+', '−'];
const PILES = 5;
export const typeOf = (id) => Math.floor(id / 4);
export const valOf = (id) => VALS[id % 4];
const label = (id) => `${SYM[typeOf(id)]}${valOf(id)}`;
const LEVELS = [{ name: '쉬움', par: 2 }, { name: '보통', par: 3 }, { name: '어려움', par: 4 }];

// 더미의 값 (식이 안 되면 null)
export function valueOf(p) {
  if (!p.length || typeOf(p[0]) !== 0) return null;
  let total = 0; let term = valOf(p[0]);
  for (let k = 1; k < p.length; k++) {
    const t = typeOf(p[k]); const v = valOf(p[k]);
    if (t === 0) return null;
    if (t === 1) term *= v;
    else { total += term; term = t === 2 ? v : -v; }
  }
  return total + term;
}
const exprOf = (p) => p.map((id, k) => (k ? `${SYM[typeOf(id)]} ${valOf(id)}` : `${valOf(id)}`)).join(' ');
const hit = (p, T, H) => p.length === H && valueOf(p) === T;
export const solved = (piles, T, H) => piles.some((p) => hit(p, T, H));

// 한 번에 둘 수 있는 수: [from, k(위에서 몇 개), flip, to]
export function movesOf(piles) {
  const out = [];
  piles.forEach((p, s) => {
    for (let k = 1; k <= p.length; k++) {
      for (const flip of [false, true]) {
        if (flip && k === 1) continue;
        for (let t = 0; t < piles.length; t++) {
          if (t === s) { if (flip) out.push([s, k, true, t]); continue; }
          if (k === p.length && !piles[t].length && !flip) continue; // 빈 곳으로 통째 옮기기는 의미 없음
          out.push([s, k, flip, t]);
        }
      }
    }
  });
  return out;
}
export function applyMove(piles, [s, k, flip, t]) {
  const n = piles.map((p) => p.slice());
  const lift = n[s].splice(0, k);
  if (flip) lift.reverse();
  n[t].unshift(...lift);
  return n;
}
// depth 수 안에 만들 수 있나 (바뀐 두 더미만 확인)
// 한 번 옮겨서 바로 되는지: 길이가 맞는 경우만 실제로 만들어 봄 (가장 많이 불리는 곳이라 빠르게)
function oneMove(piles, T, H) {
  for (let s = 0; s < piles.length; s++) {
    const p = piles[s]; const L = p.length;
    for (let k = 1; k <= L; k++) {
      if (L - k === H && hit(p.slice(k), T, H)) return true;
      if (k >= 2 && L === H && hit(p.slice(0, k).reverse().concat(p.slice(k)), T, H)) return true;
      for (let t = 0; t < piles.length; t++) {
        if (t === s || k + piles[t].length !== H) continue;
        const lift = p.slice(0, k);
        if (hit(lift.concat(piles[t]), T, H)) return true;
        if (k >= 2 && hit(lift.reverse().concat(piles[t]), T, H)) return true;
      }
    }
  }
  return false;
}
export function reachable(piles, T, H, depth) {
  if (solved(piles, T, H)) return true;
  if (depth === 0) return false;
  if (depth === 1) return oneMove(piles, T, H);
  for (const m of movesOf(piles)) {
    const n = applyMove(piles, m);
    if (hit(n[m[0]], T, H) || hit(n[m[3]], T, H)) return true;
    if (depth > 1 && reachable(n, T, H, depth - 1)) return true;
  }
  return false;
}
export function minMoves(piles, T, H, max) {
  for (let d = 0; d <= max; d++) if (reachable(piles, T, H, d)) return d;
  return null;
}

// 처음 배치: 16개를 5더미에 고르게 섞어 놓음
function startPiles() {
  const ids = Array.from({ length: 16 }, (_, i) => i).sort(() => Math.random() - 0.5);
  const piles = Array.from({ length: PILES }, () => []);
  ids.forEach((id) => { piles[Math.floor(Math.random() * PILES)].push(id); });
  return piles;
}
// 지금 판에서 최소 par 번이 걸리는 문제를 만듦: 무작위로 par 번 옮긴 결과의 더미 하나를 목표로 삼고, 더 짧은 길이 없는지 확인
export function makeProblem(piles, par) {
  for (let tries = 0; tries < 400; tries++) {
    let cur = piles; let last = null;
    for (let k = 0; k < par; k++) { const ms = movesOf(cur); last = ms[Math.floor(Math.random() * ms.length)]; cur = applyMove(cur, last); }
    const cands = [last[0], last[3]].map((i) => cur[i]).filter((p) => p.length >= 2 && valueOf(p) != null && valueOf(p) > 0);
    if (!cands.length) continue;
    const p = cands[Math.floor(Math.random() * cands.length)];
    const T = valueOf(p); const H = p.length;
    if (!reachable(piles, T, H, par - 1)) return { target: T, height: H };
  }
  return null;
}

export default {
  id: 'eqtower',
  name: '수식의 탑',
  guide: {
    players: '혼자', time: '5~15분',
    intro: '블록 16개를 옮겨 쌓아서, 목표 숫자가 되는 식의 탑을 가장 적은 횟수로 만드는 퍼즐이에요.',
    rules: [
      '블록은 16개예요. 파랑은 숫자, 노랑은 ×, 빨강은 +, 초록은 −이고 각각 2, 3, 5, 7이 있어요.',
      '한 더미는 위에서 아래로 식으로 읽어요. 맨 위는 기호 없는 숫자 블록이고 나머지는 모두 기호 블록이어야 식이 돼요. ×를 먼저, +와 −를 나중에 계산해요.',
      '한 번 옮기기: 더미 위에서 한 개 이상을 함께 들어 다른 더미에 올려요. 놓기 전에 들어 올린 묶음을 통째로 뒤집을 수 있어요(순서가 거꾸로 됨). 제자리에서 뒤집는 것도 한 번이에요.',
      '블록을 누르면 그 블록부터 맨 위까지가 함께 들려요. 「뒤집어서」를 켜고 놓을 더미를 누르세요. 같은 더미를 누르면 제자리 뒤집기예요.',
      '문제마다 목표 숫자와 층수, 최소 횟수가 나와요. 최소 횟수 안에 그 층수의 더미로 목표 숫자를 만들면 성공이에요.',
      '횟수를 다 쓰고도 못 만들면 그 문제 처음 모양으로 돌아가고 기회 하나를 잃어요. 기회는 3번이에요.',
      '판은 이어져요. 성공하면 다음 문제는 쌓고 난 모양에서 시작해요. 10문제를 하거나 기회를 다 쓰면 끝나요.',
    ],
    scoring: ['성공한 문제 수가 점수예요.'],
    tips: [
      '묶음을 뒤집어도 블록은 그대로이고 순서만 거꾸로 돼요. 맨 위가 숫자가 아닌 더미도 뒤집으면 식이 될 수 있어요.',
      '먼저 ×로 목표 가까이 가고, 나머지는 +와 −로 맞추세요.',
      '층수부터 보세요. 5층이라면 몇 개만 얹으면 딱 5개가 되는 더미를 찾으세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  settingsFields: [
    { key: 'level', label: '난이도', default: 1, options: LEVELS.map((l, value) => ({ value, label: `${l.name} (최소 ${l.par}번)` })) },
  ],
  roundLabel: '문제',

  initData(players, settings) {
    const level = Math.max(0, Math.min(2, Number(settings?.level ?? 1)));
    const par = LEVELS[level].par;
    let piles; let pr = null;
    while (!pr) { piles = startPiles(); pr = makeProblem(piles, par); }
    return { level, par, piles, start: piles.map((p) => p.slice()), target: pr.target, height: pr.height, used: 0, solvedN: 0, lives: 3, problem: 1, total: 10, done: false };
  },
  computeTotals(session) { return [session.data.solvedN]; },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    let sel = null; // [더미, 몇 개]
    let flip = false;
    let msg = ''; let ok = false; let busy = false;
    const undo = [];
    const over = () => d.done || session.status === 'finished';

    const draw = () => {
      const piles = d.piles.map((p, s) => {
        const v = valueOf(p);
        const blocks = p.map((id, k) => `<button class="et-b ${KIND[typeOf(id)]} ${sel && sel[0] === s && k < sel[1] ? 'lift' : ''}" data-s="${s}" data-k="${k + 1}">${label(id)}</button>`).join('');
        const good = hit(p, d.target, d.height);
        return `<div class="et-pile ${good ? 'good' : ''} ${sel && sel[0] !== s ? 'drop' : ''}" data-pile="${s}">
          <div class="et-stack">${blocks || '<span class="et-empty">빈 곳</span>'}</div>
          <div class="et-val ${v == null ? 'bad' : ''}">${p.length}층<br>${v == null ? '식 아님' : `= ${v}`}</div>
        </div>`;
      }).join('');
      const best = d.piles.filter((p) => valueOf(p) != null).map((p) => `${exprOf(p)} = ${valueOf(p)}`);
      root.innerHTML = `<section class="card et-card">
        <div class="quiz-head"><b>문제 ${Math.min(d.problem, d.total)}/${d.total}</b><span class="muted">성공 ${d.solvedN} · 기회 ${'♥'.repeat(d.lives)}${'♡'.repeat(3 - d.lives)}</span></div>
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? `끝! ${d.solvedN}문제 성공` : `목표 <b class="et-goal">${d.target}</b> · ${d.height}층 · <b>${d.par}번</b> 안에 (${d.used}번 씀)`}</div>
        <div class="et-piles">${piles}</div>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        ${over() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `
        <div class="chess-actions">
          <button class="btn small ${flip ? 'primary' : ''}" data-act="flip">뒤집어서 ${flip ? '켬' : '끔'}</button>
          <button class="btn small" data-act="undo" ${undo.length ? '' : 'disabled'}>되돌리기</button>
          <button class="btn small" data-act="restart" ${d.used ? '' : 'disabled'}>이 문제 처음으로</button>
          <button class="btn small ghost" data-act="skip">넘기기</button>
        </div>
        <p class="muted center et-help">${sel ? `${sel[1]}개를 들었어요. 놓을 더미를 누르세요${flip ? ' (뒤집어서 놓음, 같은 더미면 제자리 뒤집기)' : ''}` : '들어 올릴 블록을 누르세요 (그 블록부터 맨 위까지 함께 들려요)'}</p>`}
        ${best.length ? `<p class="muted center et-exprs">${best.map(esc).join('<br>')}</p>` : ''}
      </section>`;
    };

    const nextProblem = async (success) => {
      busy = true;
      if (success) d.solvedN++;
      d.problem++;
      if (d.problem > d.total || d.lives <= 0) { d.done = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 900); }
      msg = success ? '성공! 다음 문제를 만들고 있어요…' : '넘겼어요. 다음 문제를 만들고 있어요…'; ok = success; draw();
      await new Promise((r) => setTimeout(r, 30));
      let pr = makeProblem(d.piles, d.par);
      if (!pr) { d.piles = startPiles(); while (!(pr = makeProblem(d.piles, d.par))) d.piles = startPiles(); }
      Object.assign(d, { start: d.piles.map((p) => p.slice()), target: pr.target, height: pr.height, used: 0 });
      undo.length = 0; sel = null; busy = false;
      msg = success ? '성공! 쌓은 모양에서 다음 문제를 이어 가요' : ''; ok = true;
      ctx.save(); draw();
    };
    const doMove = (m) => {
      undo.push({ piles: d.piles.map((p) => p.slice()), used: d.used });
      d.piles = applyMove(d.piles, m); d.used++; sel = null; flip = false;
      if (solved(d.piles, d.target, d.height)) { ctx.save(); return nextProblem(true); }
      if (d.used >= d.par) {
        d.lives--;
        if (d.lives <= 0) { msg = '기회를 다 썼어요'; ok = false; d.done = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 900); }
        d.piles = d.start.map((p) => p.slice()); d.used = 0; undo.length = 0;
        msg = `${d.par}번 안에 못 만들었어요. 이 문제 처음으로 돌아가요 (기회 -1)`; ok = false;
      } else msg = '';
      ctx.save(); draw();
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      const act = b?.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over() || busy) return;
      if (act === 'flip') { flip = !flip; return draw(); }
      if (act === 'undo') { const u = undo.pop(); if (!u) return; d.piles = u.piles; d.used = u.used; sel = null; msg = ''; ctx.save(); return draw(); }
      if (act === 'restart') { d.piles = d.start.map((p) => p.slice()); d.used = 0; undo.length = 0; sel = null; msg = ''; ctx.save(); return draw(); }
      if (act === 'skip') { if (!confirm('이 문제를 넘길까요? 기회 하나를 잃어요')) return; d.lives--; d.piles = d.start.map((p) => p.slice()); return nextProblem(false); }
      const pileEl = e.target.closest('[data-pile]');
      if (!pileEl) return;
      const s = Number(pileEl.dataset.pile);
      // 들고 있는 게 없으면 블록 고르기
      if (!sel) {
        if (b?.dataset.k == null) return;
        sel = [s, Number(b.dataset.k)]; msg = ''; return draw();
      }
      if (sel[0] === s) {
        if (b?.dataset.k != null && !flip) { const k = Number(b.dataset.k); sel = k === sel[1] ? null : [s, k]; return draw(); }
        if (flip && sel[1] >= 2) return doMove([s, sel[1], true, s]);
        sel = null; return draw();
      }
      doMove([sel[0], sel[1], flip, s]);
    };
    draw();
  },
};
