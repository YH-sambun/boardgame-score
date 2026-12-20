// 스컬킹(Skull King) 점수 규칙
// 근거: Grandpa Beck's Games 공식 룰북 (2012·2021·2024판) Scoring · Bonus Points · Advanced Play
//  - 1 이상 예측 성공: 예측 승수 × 20 + 보너스
//  - 1 이상 예측 실패: |예측 - 실제| × -10 (보너스 없음)
//  - 0 예측 성공: 라운드 번호 × 10 + 보너스 (보너스는 예측 성공 시에만 인정)
//  - 0 예측 실패: 라운드 번호 × -10
// 보너스 (예측 성공 시에만):
//  - 노랑/보라/초록 14: 각 +10, 검정(졸리로저) 14: +20
//  - 해적으로 잡은 인어: 각 +20, 스컬킹으로 잡은 해적: 각 +30, 인어로 잡은 스컬킹: +40
//  - 약탈품(Loot) 동맹: 두 사람 모두 예측 성공 시 각 +20

// 보너스 항목 (예측 성공 시에만 인정). max: 한 라운드에 나올 수 있는 최대 개수
export const BONUS_ITEMS = [
  { key: 'c14', label: '색 14', sub: '초록·보라·노랑', value: 10, max: 3 },
  { key: 'b14', label: '검정 14', sub: '졸리 로저', value: 20, max: 1 },
  { key: 'skp', label: '스컬킹→해적', sub: '해적·해적 티그리스', value: 30, max: 6 },
  { key: 'pm', label: '해적→인어', sub: '해적이 잡은 인어', value: 20, max: 2 },
  { key: 'msk', label: '인어→스컬킹', sub: '인어가 잡은 스컬킹', value: 40, max: 1 },
  { key: 'loot', label: '약탈품 동맹', sub: '둘 다 성공 시', value: 20, max: 2 },
];
// 예전 '+' 칩 (기록 호환용 이름만 남김)
export const BONUS_CHIPS = BONUS_ITEMS.map((x) => ({ label: x.label, value: x.value }));

export const bonusSum = (bx) => BONUS_ITEMS.reduce((a, x) => a + (Number(bx?.[x.key]) || 0) * x.value, 0);

// harry: 해리 더 자이언트로 바꾼 예측(−1·0·+1), rascal: 라스칼 오브 로아탄 내기(0·10·20)
export function scoreRound(roundNo, bid, won, bonus = 0, { harry = 0, rascal = 0 } = {}) {
  if (bid == null || won == null || bid === '' || won === '') return null;
  bid = Math.max(0, Number(bid) + (Number(harry) || 0)); won = Number(won); bonus = Number(bonus) || 0;
  const bet = Number(rascal) || 0;
  const ok = bid === won;
  const base = bid === 0 ? (ok ? roundNo * 10 : -roundNo * 10) : ok ? bid * 20 : -Math.abs(won - bid) * 10;
  return base + (ok ? bonus + bet : -bet);
}

function emptyRound(n) {
  return { bids: Array(n).fill(null), wins: Array(n).fill(null), bonus: Array(n).fill(0) };
}
// 라운드에 없을 수도 있는 칸(예전 기록)
const extra = (r, pi) => ({ harry: r.harry?.[pi] || 0, rascal: r.rascal?.[pi] || 0 });

// 시작 라운드 (예전 기록은 1부터)
const startOf = (session) => Number(session.settings?.startRound) || 1;

export function computeTotals(session) {
  const n = session.players.length;
  const start = startOf(session);
  const totals = Array(n).fill(0);
  const perRound = session.data.rounds.map((r, ri) =>
    session.players.map((_, pi) => {
      const s = scoreRound(start + ri, r.bids[pi], r.wins[pi], r.bonus[pi], extra(r, pi));
      if (s != null) totals[pi] += s;
      return s;
    }));
  return { totals, perRound };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export default {
  id: 'skullking',
  name: '스컬킹',
  emoji: '🏴‍☠️',
  // 소개·도움말 (직접 정리한 요약)
  guide: {
    players: '2~8명', time: '30~60분',
    intro: '매 라운드 내가 몇 번 이길지(트릭 수)를 미리 맞히는 해적 카드 게임이에요. 1라운드는 카드 1장, 10라운드는 10장으로 점점 길어지고, 예측이 딱 맞아야 점수를 받아요.',
    rules: [
      '라운드 번호만큼 카드를 받아요(1라운드 1장 … 10라운드 10장). 8명이면 9·10라운드도 8장씩.',
      '카드를 본 뒤 "요-호-호!" 하며 세 번째에 손가락으로 몇 번 이길지(트릭 수) 동시에 예측해요. 주먹은 0, 6 이상은 말로.',
      '선이 숫자 카드를 내면 그 색을 따라 내야 해요(그 색이 없을 때만 다른 숫자 카드). 특수 카드는 언제든 낼 수 있어요.',
      '같은 색끼리는 높은 숫자가 이기고, 다른 색 숫자는 져요. 검정(졸리 로저)은 으뜸 패라 다른 색 숫자를 모두 이겨요.',
      '해적(5장): 모든 숫자 카드를 이겨요. 해적끼리는 먼저 낸 해적이 이겨요.',
      '티그리스(1장): 낼 때 해적으로 쓸지 도망으로 쓸지 말해요. 해적으로 내면 해적과 똑같아요(스컬킹이 잡으면 해적 포획 +30).',
      '스컬킹(1장): 숫자 카드와 해적을 모두 이겨요. 인어에게만 져요.',
      '인어(2장): 스컬킹과 숫자 카드를 이기고 해적에게 져요. 인어끼리는 먼저 낸 쪽이 이겨요. 해적·스컬킹·인어가 한 트릭에 모두 나오면 순서와 상관없이 인어가 이기고, 보너스는 인어→스컬킹 +40만 받아요.',
      '도망(5장): 항상 져요. 모두 도망(또는 도망 티그리스)을 내면 처음 낸 도망이 이겨요.',
      '특수 카드로 선을 잡으면: 도망·도망 티그리스로 시작하면 다음 사람이 낸 숫자 색을 따라요. 해적·스컬킹·인어·해적 티그리스로 시작하면 따를 색이 없어 아무 카드나 내요.',
      '트릭을 이긴 사람이 다음 트릭의 선이 되고, 그 라운드에 처음 낸 사람이 다음 라운드를 나눠 줘요. 10라운드 후 동점이면 한 라운드 더 해요.',
      '[고급] 크라켄: 이 카드가 나온 트릭은 통째로 없어져 아무도 못 가져가요(그 트릭 보너스도 없음). 다음 트릭은 크라켄이 없었다면 이겼을 사람이 먼저 내요. 그래서 그 라운드 획득 합계가 카드 장수보다 1 적어요.',
      '[고급] 흰고래: 그 트릭의 특수 카드는 모두 힘을 잃고, 색과 상관없이 가장 높은 숫자가 이겨요(같은 숫자면 먼저 낸 사람). 특수 카드만 나왔다면 트릭을 버리고, 이겼을 사람이 다음 트릭을 시작해요.',
      '[고급] 크라켄과 흰고래가 한 트릭에 같이 나오면 나중에 낸 카드의 효과만 적용돼요. 둘 중 하나로 시작하면 따를 색이 없어요.',
      '[고급] 약탈품(2장): 도망처럼 져요. 대신 약탈품을 낸 사람과 그 트릭을 이긴 사람이 동맹이 되어, 둘 다 예측에 성공하면 각자 +20. 약탈품으로 시작하면 다음에 나온 숫자 색을 따르고, 나머지가 모두 도망이면 약탈품 낸 사람이 이기지만 동맹은 없어요.',
      '[고급 해적 능력] 이름 있는 해적 카드로 트릭을 이기면(해적 카드를 잡기만 한 건 아님) 그 트릭 직후 능력을 써요. 해리 더 자이언트만 마지막 트릭 뒤에도 쓸 수 있어요.',
      '로지 드 레이니: 다음 트릭을 시작할 사람을 아무나(나 포함) 정해요.',
      '벤트 더 밴딧: 남은 더미에서 카드 2장을 가져온 뒤 2장을 버려요.',
      '라스칼 오브 로아탄: 원하면 이번 라운드 예측 성공에 10점이나 20점을 걸어요. 성공하면 얻고, 실패하면 잃어요(이 앱의 보너스 칸에서 고름).',
      '후아니타 제이드: 이번 라운드에 나눠 주지 않은 카드를 몰래 다 봐요.',
      '해리 더 자이언트: 내 예측을 +1이나 −1로 바꾸거나 그대로 둬요(이 앱의 보너스 칸에서 고름).',
      '2명이면 세 번째 손패를 "그레이비어드의 유령"이 뒷면으로 들고, 매 트릭 두 번째로 맨 위 카드를 뒤집어 내요(색을 안 따라도 됨, 티그리스는 도망). 2명일 때는 약탈품을 쓰지 않아요.',
    ],
    scoring: [
      '예측 1 이상, 성공: 예측한 수 × 20점 + 보너스',
      '예측 1 이상, 실패: 차이 1개당 −10점 (보너스 없음)',
      '예측 0, 성공: 그 라운드 카드 장수 × 10점 + 보너스 / 실패: 카드 장수 × −10점',
      '보너스(예측 성공 시에만, 누가 냈는지 상관없이 내가 가져온 카드): 색 14 각 +10, 검정 14 +20, 해적이 잡은 인어 각 +20, 스컬킹이 잡은 해적 각 +30, 인어가 잡은 스컬킹 +40, 약탈품 동맹 +20',
      '라스칼 내기: 성공 시 +10/+20, 실패 시 −10/−20 · 해리: 바뀐 예측으로 계산',
      '이 앱에서는 ① 예측을 누르고 "예측 확정" → ② 획득 수를 누르면 점수가 자동 계산돼요. 보너스·해적 능력은 사람마다 아래 칸을 펼쳐 개수만 누르면 돼요. 시작·종료 라운드를 바꿔 짧게 할 수도 있어요.',
    ],
    tips: [
      '초반 라운드의 0 예측은 성공해도 점수가 작지만, 후반 0 예측은 크게 벌거나 크게 잃어요. 손에 특수 카드가 많으면 0은 위험해요.',
      '도망 카드는 "지고 싶을 때" 쓰는 안전장치예요. 예측 수를 이미 채웠다면 아껴 두세요.',
      '스컬킹과 인어가 아직 안 나왔는지 기억해 두면 마지막 트릭 계산이 쉬워져요.',
      '보너스는 예측이 맞을 때만 들어오니, 욕심보다 예측 적중이 먼저예요.',
    ],
  },
  minPlayers: 2,
  maxPlayers: 8,
  settingsFields: [
    { key: 'startRound', label: '시작 라운드', type: 'number', default: 1, min: 1, max: 10 },
    { key: 'endRound', label: '종료 라운드', type: 'number', default: 10, min: 1, max: 10 },
  ],

  // 시작 > 종료가 되지 않도록 보정. changed: 방금 바뀐 항목
  normalizeSettings(st, changed) {
    if (st.startRound > st.endRound) {
      if (changed === 'startRound') st.endRound = st.startRound; else st.startRound = st.endRound;
    }
    return st;
  },

  initData(players, settings) {
    const len = settings.endRound - settings.startRound + 1;
    return { rounds: Array.from({ length: len }, () => emptyRound(players.length)), current: 0 };
  },

  computeTotals(session) { return computeTotals(session).totals; },

  // 진행 화면. ctx.save(), ctx.finish() 제공
  //  라운드마다 ① 예측 입력 → '예측 확정' → ② 획득 수·보너스 입력 (숫자는 바로 누르는 버튼 줄)
  renderPlay(root, session, ctx) {
    const players = session.players;
    const d = session.data;
    const readonly = session.status === 'finished';
    const start = startOf(session);
    const openBx = new Set(); // 보너스 칸을 펼친 사람
    // 예측 확정 여부 (예전 기록은 획득 수가 하나라도 있으면 확정으로 봄)
    const lockedOf = (r) => r.locked ?? r.wins.some((w) => w != null);
    const keys = (k, pi, v, max) => `<div class="sk-keys">${Array.from({ length: max + 1 }, (_, n) => `<button class="key ${v === n ? 'on' : ''}" data-num="${n}" data-k="${k}" data-p="${pi}">${n}</button>`).join('')}</div>`;
    const seg = (k, pi, v, opts) => `<div class="sk-seg">${opts.map(([val, l]) => `<button class="chip ${v === val ? 'on' : ''}" data-seg="${k}" data-val="${val}" data-p="${pi}">${l}</button>`).join('')}</div>`;

    const draw = () => {
      const ri = d.current;
      const roundNo = start + ri;
      const r = d.rounds[ri];
      const locked = lockedOf(r);
      const { totals, perRound } = computeTotals(session);
      const wonSum = r.wins.reduce((a, b) => a + (Number(b) || 0), 0);
      const allWins = r.wins.every((w) => w != null);
      const bidCount = r.bids.filter((b) => b != null).length;
      const winCount = r.wins.filter((b) => b != null).length;
      const lead = (start - 1 + ri) % players.length; // 라운드마다 한 칸씩 도는 선

      const rowHtml = (p, pi) => {
        const s = perRound[ri][pi];
        const ex = extra(r, pi);
        const bid = r.bids[pi]; const won = r.wins[pi];
        const eff = bid == null ? null : Math.max(0, bid + ex.harry);
        const ok = won != null && eff === won;
        const head = `<div class="pname"><span>${esc(p.name)}${pi === lead ? ' <em class="sk-lead" title="이번 라운드 선">선</em>' : ''}</span><span class="ptotal">${totals[pi]}점 <b class="rscore ${s == null ? '' : s >= 0 ? 'pos' : 'neg'}">${s == null ? '' : (s > 0 ? '+' : '') + s}</b></span></div>`;
        if (readonly) {
          return `<div class="prow sk-row">${head}<div class="sk-sum muted">예측 ${bid ?? '–'}${ex.harry ? ` (해리 ${ex.harry > 0 ? '+' : ''}${ex.harry})` : ''} · 획득 ${won ?? '–'}${r.bonus[pi] ? ` · 보너스 +${r.bonus[pi]}` : ''}${ex.rascal ? ` · 라스칼 ${ex.rascal}` : ''}</div></div>`;
        }
        if (!locked) return `<div class="prow sk-row">${head}<div class="sk-lab">예측</div>${keys('bids', pi, bid, roundNo)}</div>`;
        const bx = r.bx?.[pi];
        const open = openBx.has(pi);
        return `<div class="prow sk-row">${head}
          <div class="sk-lab">획득 <span class="muted">예측 ${eff}${ex.harry ? ` (원래 ${bid})` : ''}</span></div>
          ${keys('wins', pi, won, roundNo)}
          <button class="sk-status ${won == null ? '' : ok ? 'ok' : 'miss'}" data-bx="${pi}" aria-expanded="${open}">
            <span>${won == null ? '보너스·특수 능력' : ok ? `예측 성공${r.bonus[pi] ? ` · 보너스 +${r.bonus[pi]}` : ''}` : '예측 실패 · 보너스 없음'}${ex.rascal ? ` · 라스칼 ${ok ? '+' : '−'}${ex.rascal}` : ''}</span><i>${open ? '▲' : '▼'}</i></button>
          ${open ? `<div class="sk-bx">
            ${BONUS_ITEMS.map((x) => { const v = Number(bx?.[x.key]) || 0; return `<div class="sk-ct ${v ? 'on' : ''}"><div><b>${x.label}</b> <small>+${x.value}</small> <small class="muted">${x.sub}</small></div>
              <div class="sk-step"><button class="mini" data-ct="${x.key}" data-d="-1" data-p="${pi}" ${v ? '' : 'disabled'}>−</button><span>${v}</span><button class="mini" data-ct="${x.key}" data-d="1" data-p="${pi}" ${v >= x.max ? 'disabled' : ''}>＋</button></div></div>`; }).join('')}
            ${bx == null && r.bonus[pi] ? `<p class="muted sk-old">예전에 입력한 보너스 +${r.bonus[pi]} (항목을 누르면 새로 계산돼요)</p>` : ''}
            <div class="sk-abil"><b>라스칼 오브 로아탄</b> <small class="muted">이 해적으로 트릭을 이겼다면: 맞히면 얻고, 틀리면 잃어요</small>${seg('rascal', pi, ex.rascal, [[0, '안 걸기'], [10, '10점'], [20, '20점']])}</div>
            <div class="sk-abil"><b>해리 더 자이언트</b> <small class="muted">이 해적으로 트릭을 이겼다면: 예측을 ±1</small>${seg('harry', pi, ex.harry, [[-1, '−1'], [0, '그대로'], [1, '+1']])}</div>
          </div>` : ''}
        </div>`;
      };

      root.innerHTML = `
        <div class="round-tabs">
          ${d.rounds.map((_, i) => `<button class="pill ${i === ri ? 'active' : ''} ${perRound[i].every((x) => x != null) ? 'done' : ''}" data-round="${i}">${start + i}</button>`).join('')}
        </div>
        <div class="play-grid">
        <section class="card input-card sk-parch">
          <div class="round-head">
            <h2>${roundNo}라운드 <small>(카드 ${roundNo}장) · ${readonly ? '결과' : locked ? '② 획득 수' : '① 예측'}</small></h2>
            ${!readonly && locked ? '<button class="btn small ghost" data-act="unlock">← 예측 고치기</button>' : ''}
          </div>
          ${!readonly && locked && allWins && wonSum !== roundNo ? `<p class="warn">획득 합계 ${wonSum} ≠ ${roundNo}${wonSum < roundNo ? ' · 크라켄·흰고래로 없어진 트릭이 있으면 괜찮아요' : ''}</p>` : ''}
          <div class="players-grid">${players.map(rowHtml).join('')}</div>
          <div class="round-nav">
            <button class="btn ghost" data-nav="-1" ${ri === 0 ? 'disabled' : ''}>◀ 이전</button>
            ${readonly ? (ri < d.rounds.length - 1 ? '<button class="btn" data-nav="1">다음 ▶</button>' : '')
              : !locked ? `<button class="btn primary" data-act="lock" ${bidCount < players.length ? 'disabled' : ''}>예측 확정 (${bidCount}/${players.length})</button>`
              : ri < d.rounds.length - 1 ? `<button class="btn primary" data-nav="1" ${winCount < players.length ? 'disabled' : ''}>다음 라운드 ▶ <small>(${winCount}/${players.length})</small></button>`
              : `<button class="btn primary" data-act="finish">게임 종료</button>`}
          </div>
        </section>
        <section class="card board-card sk-parch">
          <h3>점수표</h3>
          <div class="table-wrap">
            <table class="score">
              <thead><tr><th>R</th>${players.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr></thead>
              <tbody>
                ${d.rounds.map((rr, i) => `<tr class="${i === ri ? 'cur' : ''}" data-round="${i}"><td>${start + i}</td>${players.map((_, pi) => {
                  const sc = perRound[i][pi];
                  const bid = rr.bids[pi];
                  return `<td>${sc == null ? (bid != null ? `<span class="muted">${bid}예측</span>` : '') : `<span class="${sc >= 0 ? 'pos' : 'neg'}">${sc}</span><span class="muted"> ${rr.wins[pi]}/${Math.max(0, bid + extra(rr, pi).harry)}</span>`}</td>`;
                }).join('')}</tr>`).join('')}
              </tbody>
              <tfoot><tr><td>합계</td>${totals.map((t) => `<td><b>${t}</b></td>`).join('')}</tr></tfoot>
            </table>
          </div>
        </section>
        </div>`;
    };

    const go = (ri) => { openBx.clear(); d.current = Math.max(0, Math.min(d.rounds.length - 1, ri)); ctx.save(); draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    root.onclick = (e) => {
      const t = e.target.closest('button, tr[data-round]');
      if (!t || t.disabled) return;
      if (t.dataset.round != null) return go(Number(t.dataset.round));
      if (t.dataset.nav) return go(d.current + Number(t.dataset.nav));
      if (t.dataset.act === 'finish') { ctx.finish(); return; }
      if (readonly) return;
      const r = d.rounds[d.current];
      const pi = Number(t.dataset.p);
      const n = players.length;
      if (t.dataset.act === 'lock') { r.locked = true; ctx.save(); draw(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      if (t.dataset.act === 'unlock') { r.locked = false; openBx.clear(); ctx.save(); draw(); return; }
      if (t.dataset.num != null) {
        const k = t.dataset.k; const v = Number(t.dataset.num);
        r[k][pi] = r[k][pi] === v ? null : v; // 같은 숫자를 다시 누르면 지움
        ctx.save(); draw(); return;
      }
      if (t.dataset.bx != null) { const i = Number(t.dataset.bx); if (openBx.has(i)) openBx.delete(i); else openBx.add(i); draw(); return; }
      if (t.dataset.ct) {
        r.bx = r.bx || Array(n).fill(null);
        const bx = r.bx[pi] = { ...(r.bx[pi] || {}) };
        const it = BONUS_ITEMS.find((x) => x.key === t.dataset.ct);
        bx[it.key] = Math.max(0, Math.min(it.max, (Number(bx[it.key]) || 0) + Number(t.dataset.d)));
        r.bonus[pi] = bonusSum(bx);
        ctx.save(); draw(); return;
      }
      if (t.dataset.seg) {
        const k = t.dataset.seg;
        r[k] = r[k] || Array(n).fill(0);
        r[k][pi] = Number(t.dataset.val);
        ctx.save(); draw();
      }
    };
    root.onchange = null;
    draw();
  },
};
