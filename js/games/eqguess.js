// 수식 맞히기: 상대(또는 컴퓨터)가 몰래 만든 수식을 칸마다 나오는 색 힌트로 맞히는 추리 게임
//  초록 = 그 자리에 맞음, 노랑 = 수식에 있지만 다른 자리, 빨강 = 수식에 없음 (색약 모드: 파랑·주황·회색)
//  숨긴 수식은 반드시 성립해야 하고, 추측하는 식은 성립하지 않아도 됨. 길이는 모두 같음
//  혼자면 컴퓨터가 낸 수식을 맞히고(적게 시도할수록 높은 점수), 둘이면 각자 수식을 숨기고 같은 라운드에 번갈아 추측
// session.data = { len, cb, secrets:[str|null, str|null], guesses:[[str],[str]], winner, draw, solo:{ tries, solved, gaveUp } }
import { curtainHtml } from './curtain.js?v=202612220449';
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SYMS = ['+', '-', '×', '÷', '^', '='];
const SHOW = { '-': '−' };
const show = (ch) => SHOW[ch] || ch;
const isDigit = (ch) => ch >= '0' && ch <= '9';

// ── 분수 계산 (정확하게) ──
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = gcd(n, d) || 1; return [n / g, d / g]; };
const fadd = (a, b) => fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const fsub = (a, b) => fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
const fmul = (a, b) => fr(a[0] * b[0], a[1] * b[1]);
const fdiv = (a, b) => (b[0] === 0 ? null : fr(a[0] * b[1], a[1] * b[0]));
function fpow(a, b) {
  if (b[1] !== 1 || b[0] < 0 || b[0] > 12) return null; // 0 이상 12 이하 정수 제곱만
  let r = [1, 1];
  for (let k = 0; k < b[0]; k++) r = fmul(r, a);
  return Math.abs(r[0]) > 1e12 ? null : r;
}

// 한 변(= 없는 식) → 값. 형식이 틀리면 null
function evalSide(str) {
  const tk = [];
  for (let i = 0; i < str.length;) {
    if (isDigit(str[i])) {
      let j = i; while (j < str.length && isDigit(str[j])) j++;
      const num = str.slice(i, j);
      if (num.length > 1 && num[0] === '0') return null; // 앞자리 0 금지
      tk.push(fr(Number(num))); i = j;
    } else { tk.push(str[i]); i++; }
  }
  if (!tk.length || typeof tk[0] === 'string' || typeof tk[tk.length - 1] === 'string') return null;
  for (let k = 1; k < tk.length; k++) if (typeof tk[k] === typeof tk[k - 1]) return null; // 기호 연속 금지
  // 제곱(오른쪽부터) → 곱셈·나눗셈 → 덧셈·뺄셈
  const vals = []; const ops = [];
  for (let k = 0; k < tk.length; k += 2) { vals.push(tk[k]); if (k + 1 < tk.length) ops.push(tk[k + 1]); }
  for (let k = ops.length - 1; k >= 0; k--) {
    if (ops[k] !== '^') continue;
    const v = fpow(vals[k], vals[k + 1]); if (!v) return null;
    vals.splice(k, 2, v); ops.splice(k, 1);
  }
  for (let k = 0; k < ops.length;) {
    if (ops[k] === '×' || ops[k] === '÷') {
      const v = ops[k] === '×' ? fmul(vals[k], vals[k + 1]) : fdiv(vals[k], vals[k + 1]); if (!v) return null;
      vals.splice(k, 2, v); ops.splice(k, 1);
    } else k++;
  }
  let acc = vals[0];
  ops.forEach((op, k) => { acc = op === '+' ? fadd(acc, vals[k + 1]) : fsub(acc, vals[k + 1]); });
  return acc;
}
// 숨길 수식이 규칙에 맞는지: 맞으면 null, 아니면 이유
export function whyInvalid(str, len) {
  if (str.length !== len) return `${len}칸을 모두 채워 주세요`;
  if (!str.includes('=')) return '등호(=)가 하나 이상 있어야 해요';
  if (!isDigit(str[0])) return '수식은 숫자로 시작해야 해요';
  for (let i = 1; i < str.length; i++) if (!isDigit(str[i]) && !isDigit(str[i - 1])) return '기호를 연달아 쓸 수 없어요';
  const sides = str.split('=');
  const vals = sides.map(evalSide);
  if (vals.some((v) => !v)) {
    if (/(^|[^0-9])0[0-9]/.test(str)) return '두 자리 이상 수는 0으로 시작할 수 없어요';
    return '계산할 수 없는 식이에요 (0으로 나누기, 너무 큰 제곱 등)';
  }
  if (vals.some((v) => v[0] !== vals[0][0] || v[1] !== vals[0][1])) return '등호 양쪽 값이 달라요';
  return null;
}

// 칸별 힌트: 2 초록(자리 맞음), 1 노랑(다른 자리), 0 빨강(없음). 같은 글자가 여러 번이면 정답 개수만큼만 색칠
export function hints(guess, secret) {
  const res = Array(guess.length).fill(0);
  const left = {};
  for (let i = 0; i < secret.length; i++) if (guess[i] !== secret[i]) left[secret[i]] = (left[secret[i]] || 0) + 1;
  for (let i = 0; i < guess.length; i++) {
    if (guess[i] === secret[i]) res[i] = 2;
    else if (left[guess[i]]) { res[i] = 1; left[guess[i]]--; }
  }
  return res;
}

// 컴퓨터가 낼 수식: "수 기호 수 (기호 수) = 결과" 꼴을 무작위로 만들어 길이가 맞는 것을 고름
export function makeSecret(len) {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const num = () => { const d = Math.random() < 0.6 ? 1 : 2; return String(d === 1 ? r(1, 9) : r(10, 99)); };
  for (let t = 0; t < 20000; t++) {
    const nOps = len >= 8 ? r(1, 3) : r(1, 2);
    let lhs = num();
    for (let k = 0; k < nOps; k++) {
      const op = ['+', '-', '×', '÷', '+', '-', '×', '^'][r(0, 7)];
      lhs += op + (op === '^' ? String(r(2, 3)) : num());
    }
    const v = evalSide(lhs);
    if (!v || v[1] !== 1 || v[0] < 0) continue;
    const eq = `${lhs}=${v[0]}`;
    if (eq.length === len && !whyInvalid(eq, len)) return eq;
  }
  return { 6: '12-5=7', 7: '12+5=17', 8: '10+15=25' }[len] || '12+5=17'; // 거의 오지 않음
}

const tries = (d, s) => d.guesses[s].length;
const solvedBy = (d, s) => { const sec = d.secrets[1 - s]; return d.guesses[s].some((g) => g === sec); };

export default {
  id: 'eqguess',
  name: '수식 맞히기',
  guide: {
    players: '1~2명 (1명이면 컴퓨터가 문제를 내요)', time: '5~15분',
    intro: '상대가 몰래 만든 수식을 맞히는 추리 게임이에요. 식을 넣을 때마다 칸마다 초록·노랑·빨강 힌트가 나와요.',
    rules: [
      '쓸 수 있는 건 숫자 0~9와 + − × ÷ ^(제곱) = 이에요. 같은 숫자·기호를 여러 번 써도 돼요.',
      '숨기는 수식은 정해진 칸 수를 모두 채우고 반드시 성립해야 해요. 제곱 → 곱셈·나눗셈 → 덧셈·뺄셈 순으로 계산하고, 등호가 여럿이면 모든 변의 값이 같아야 해요.',
      '숨기는 수식은 숫자로 시작하고, 기호를 연달아 쓸 수 없고, 두 자리 이상 수는 0으로 시작할 수 없어요. 3(4) 같은 곱셈 생략도 안 돼요.',
      '추측하는 식은 성립하지 않아도 되고, 기호를 이어 써도 돼요. 칸 수만 맞으면 돼요.',
      '초록은 그 자리에 맞는 글자, 노랑은 수식에 있지만 자리가 다른 글자, 빨강은 수식에 없는 글자예요.',
      '같은 글자를 여러 번 넣었는데 정답에 하나만 있으면 하나만 초록이나 노랑이 되고 나머지는 빨강이에요.',
      '둘이 할 때는 각자 "보기"를 눌러 몰래 수식을 숨긴 뒤, 라운드마다 번갈아 상대 수식을 추측해요. 두 사람이 모두 추측하면 힌트를 같이 공개해요.',
      '먼저 맞힌 사람이 이기고, 같은 라운드에 둘 다 맞히면 무승부예요.',
    ],
    scoring: ['혼자 하면 적게 시도할수록 높은 점수예요: 1번 만에 10점, 한 번 늘 때마다 1점씩 줄어 최소 1점. 포기하면 0점.', '둘이 하면 승·패·무승부로 전적에 남아요.'],
    tips: [
      '첫 추측은 서로 다른 숫자와 기호를 많이 넣어 무엇이 들어 있는지부터 알아보세요.',
      '등호 위치를 먼저 찾으면 오른쪽 결과값의 자릿수를 알 수 있어 훨씬 쉬워져요.',
      '설정에서 색약 모드를 켜면 빨강·노랑·초록이 회색·주황·파랑으로 바뀌어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 2,
  pickHint: '1명이면 컴퓨터가 낸 수식을 맞혀요. 2명이면 서로의 수식을 맞혀요.',
  settingsFields: [
    { key: 'len', label: '수식 칸 수', default: 7, options: [6, 7, 8].map((v) => ({ value: v, label: `${v}칸${v === 7 ? ' (기본)' : v === 6 ? ' (쉬움)' : ' (어려움)'}` })) },
    { key: 'cb', label: '색 힌트', default: false, options: [{ value: false, label: '초록·노랑·빨강' }, { value: true, label: '색약 모드 (파랑·주황·회색)' }] },
    dailyField(),
  ],
  roundLabel: '대결',
  levelLabel: (lv) => `${lv}칸`,
  dailyCol: ['시도', (d) => d.guesses?.[0]?.length ?? 0],
  dailySolved: (d) => !!d.solo?.solved,

  initData(players, settings) {
    const len = Number(settings?.len ?? 7);
    const solo = players.length === 1;
    const daily = dailyOf(players, settings);
    return { daily, level: len, len, cb: !!settings?.cb, secrets: solo ? [null, withSeed(daily && `eqguess-${daily}-${len}`, () => makeSecret(len))] : [null, null], guesses: [[], []], winner: null, draw: false, solo: solo ? { solved: false, gaveUp: false } : null, elapsed: 0 };
  },
  computeTotals(session) {
    const d = session.data;
    if (d.solo) return [d.solo.solved ? Math.max(1, 11 - tries(d, 0)) : 0];
    return [0, 1].map((i) => (d.draw ? 0.5 : d.winner == null ? 0 : d.winner === i ? 1 : -1));
  },
  totalLabel(t) { return t === 1 ? '승' : t === 0.5 ? '무' : t === -1 ? '패' : `${t}점`; },
  incompleteCount(session) { const d = session.data; return d.solo ? (d.solo.solved || d.solo.gaveUp ? 0 : 1) : d.winner == null && !d.draw ? 1 : 0; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const solo = !!d.solo;
    const L = d.len;
    let input = '';
    let open = solo;
    let msg = ''; let ok = false;
    // 혼자 할 때 걸린 시간 (오늘의 문제 비교용): 입력할 때마다 지난 시간을 더함
    let last = Date.now();
    const addTime = () => { const now = Date.now(); if (solo && !over()) d.elapsed = (d.elapsed || 0) + now - last; last = now; };
    const over = () => session.status === 'finished' || (solo ? d.solo.solved || d.solo.gaveUp : d.winner != null || d.draw);
    // 둘이 할 때 단계: 수식 숨기기 → 추측
    const setupSeat = () => (solo ? null : d.secrets[0] == null ? 0 : d.secrets[1] == null ? 1 : null);
    const round = () => Math.min(tries(d, 0), tries(d, 1)); // 끝난 라운드 수
    const guessSeat = () => (solo ? 0 : tries(d, 0) <= tries(d, 1) ? 0 : 1);
    const actor = () => (over() ? null : setupSeat() ?? guessSeat());
    const cls = (h) => (d.cb ? ['g-miss cb', 'g-near cb', 'g-hit cb'] : ['g-miss', 'g-near', 'g-hit'])[h];

    // 공개된 추측만 보여 줌: 둘이 할 때 이번 라운드에 한 사람만 낸 추측은 숨김
    const visible = (s) => (solo || over() ? d.guesses[s] : d.guesses[s].slice(0, round()));
    const rowHtml = (g, secret) => `<div class="eg-row">${[...g].map((ch, i) => `<span class="eg-cell ${cls(hints(g, secret)[i])}">${esc(show(ch))}</span>`).join('')}</div>`;
    const emptyRow = (txt = '') => `<div class="eg-row">${Array.from({ length: L }, (_, i) => `<span class="eg-cell ${txt[i] ? 'typed' : ''}">${esc(show(txt[i] || ''))}</span>`).join('')}</div>`;
    const boardOf = (s) => {
      const sec = solo ? d.secrets[1] : d.secrets[1 - s];
      const rows = visible(s).map((g) => rowHtml(g, sec)).join('');
      return `<div class="eg-board">${rows || '<p class="muted center">아직 추측이 없어요</p>'}</div>`;
    };

    // 글자판: 추측할 때는 이미 빨강으로 나온 글자를 흐리게
    const keyState = (s) => {
      if (setupSeat() != null) return {};
      const sec = solo ? d.secrets[1] : d.secrets[1 - s];
      const st = {};
      for (const g of visible(s)) hints(g, sec).forEach((h, i) => { st[g[i]] = Math.max(st[g[i]] ?? -1, h); });
      return st;
    };
    const padHtml = (s) => {
      const st = keyState(s);
      const key = (ch) => `<button class="key ${st[ch] != null ? cls(st[ch]) : ''}" data-k="${esc(ch)}">${esc(show(ch))}</button>`;
      return `<div class="eg-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(key).join('')}${SYMS.map(key).join('')}
        <button class="key ghost" data-act="del">지우기</button><button class="key enter" data-act="enter">${setupSeat() != null ? '숨기기' : '입력'}</button></div>`;
    };

    const panelHtml = () => {
      const s = actor();
      if (s == null) return '';
      if (!solo && !open) {
        const what = setupSeat() != null ? '수식을 숨길' : `${round() + 1}라운드 추측`;
        return `${curtainHtml(esc(players[s].name), `${what}`)}`;
      }
      const setup = setupSeat() != null;
      return `<div class="eg-input">
        <p class="center">${setup ? `<b>${esc(players[s].name)}</b>님, 상대가 맞힐 <b>${L}칸</b> 수식을 만드세요. 반드시 성립해야 해요.` : solo ? `${d.daily ? `<b>${dailyTag(d.daily, d.practice).slice(3)}</b> · ` : ''}컴퓨터가 숨긴 <b>${L}칸</b> 수식을 맞혀 보세요.` : `<b>${esc(players[s].name)}</b>님, ${esc(players[1 - s].name)}님의 수식을 추측하세요.`}</p>
        ${!setup && !solo ? boardOf(s) : ''}
        ${emptyRow(input)}
        ${padHtml(s)}
      </div>`;
    };

    const statusText = () => {
      if (solo) {
        if (d.solo.solved) return `${tries(d, 0)}번 만에 맞혔어요!`;
        if (d.solo.gaveUp) return '포기했어요';
        return `${tries(d, 0) + 1}번째 시도`;
      }
      if (d.winner != null) return `${esc(players[d.winner].name)} 승리! (${tries(d, d.winner)}번 만에)`;
      if (d.draw) return '무승부 (같은 라운드에 둘 다 맞힘)';
      if (setupSeat() != null) return '수식 숨기기';
      return `${round() + 1}라운드 · ${esc(players[actor()].name)} 차례`;
    };

    const draw = () => {
      const ending = over();
      root.innerHTML = `<section class="card eg-card">
        <div class="chess-status ${ending ? 'done' : ''}">${statusText()}</div>
        ${solo ? boardOf(0) : ''}
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        ${panelHtml()}
        ${!solo && setupSeat() == null && (ending || !open) ? `<div class="eg-both">${[0, 1].map((s) => `<div><p class="center"><b>${esc(players[s].name)}</b> <small class="muted">${visible(s).length}번 추측</small></p>${boardOf(s)}</div>`).join('')}</div>` : ''}
        ${ending ? `<p class="center">정답: ${solo ? `<b class="eg-ans">${esc([...d.secrets[1]].map(show).join(''))}</b>` : [0, 1].map((s) => `${esc(players[s].name)} <b class="eg-ans">${esc([...(d.secrets[s] || '')].map(show).join(''))}</b>`).join(' · ')}</p>` : ''}
        <div class="chess-actions">
          ${ending && session.status !== 'finished' ? '<button class="btn primary" data-act="finish">전적에 기록</button>' : ''}
          ${!ending && solo ? '<button class="btn small ghost" data-act="giveup">포기하고 정답 보기</button>' : ''}
        </div>
        <p class="muted center eg-legend"><span class="eg-cell mini ${cls(2)}"></span>자리 맞음 <span class="eg-cell mini ${cls(1)}"></span>다른 자리 <span class="eg-cell mini ${cls(0)}"></span>없음</p>
      </section>`;
    };

    const enter = () => {
      const s = actor();
      if (input.length !== L) { msg = `${L}칸을 모두 채워 주세요`; ok = false; return draw(); }
      if (setupSeat() != null) {
        const why = whyInvalid(input, L);
        if (why) { msg = why; ok = false; return draw(); }
        d.secrets[s] = input; input = ''; open = false; msg = '수식을 숨겼어요. 기기를 넘겨 주세요.'; ok = true;
        ctx.save(); return draw();
      }
      addTime();
      d.guesses[s].push(input); input = '';
      if (solo) {
        if (d.guesses[0][d.guesses[0].length - 1] === d.secrets[1]) { d.solo.solved = true; msg = ''; }
        else msg = '';
      } else {
        open = false;
        if (tries(d, 0) === tries(d, 1)) {
          const a = solvedBy(d, 0); const b = solvedBy(d, 1);
          if (a && b) d.draw = true; else if (a) d.winner = 0; else if (b) d.winner = 1;
          msg = over() ? '' : `${round()}라운드 힌트를 공개했어요`; ok = true;
        } else { msg = '추측을 냈어요. 기기를 넘겨 주세요.'; ok = true; }
      }
      ctx.save(); draw();
      if (over()) setTimeout(() => ctx.finish({ ask: false }), 1500);
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (act === 'open') { open = true; msg = ''; return draw(); }
      if (act === 'giveup') { if (!confirm('포기하고 정답을 볼까요? 0점이에요.')) return; addTime(); d.solo.gaveUp = true; ctx.save(); draw(); return ctx.finish({ ask: false }); }
      if (b.dataset.k != null) { if (input.length < L) input += b.dataset.k; msg = ''; return draw(); }
      if (act === 'del') { input = input.slice(0, -1); return draw(); }
      if (act === 'enter') return enter();
    };
    // PC: 키보드로도 입력
    const onKey = (e) => {
      if (!root.isConnected) { removeEventListener('keydown', onKey); return; }
      if (over() || (!solo && !open) || e.target.closest?.('input,textarea,select')) return;
      const map = { '*': '×', x: '×', '/': '÷' };
      const k = map[e.key] || e.key;
      if (isDigit(k) || SYMS.includes(k)) { if (input.length < L) input += k; msg = ''; draw(); e.preventDefault(); }
      else if (e.key === 'Backspace') { input = input.slice(0, -1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter') { enter(); e.preventDefault(); }
    };
    addEventListener('keydown', onKey);
    draw();
  },
};
