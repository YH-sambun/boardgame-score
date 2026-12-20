// 셀레스티아 점수표
//  항해(라운드)마다 각자 받은 보물 카드 점수를 입력 → 누적 합계. 누군가 목표 점수(기본 50)를 넘으면
//  그 항해가 끝날 때 게임 종료, 합계가 가장 높은 사람이 승리.
// session.data = { voyages:[{ gains:[점수|null], last:끝까지 남은 자리|null }], current, spy:[안 쓴 망원경 수] }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const newVoyage = (n) => ({ gains: Array(n).fill(null), last: null });

const CITIES = [1, 2, 4, 6, 9, 12, 15, 20, 25];
export function totalsOf(session) {
  const spy = session.data.spy || [];
  return session.players.map((_, i) => session.data.voyages.reduce((a, v) => a + (Number(v.gains[i]) || 0), 0) + 2 * (Number(spy[i]) || 0));
}
const isDone = (v) => v.gains.every((x) => x != null);

export default {
  id: 'celestia',
  name: '셀레스티아',
  guide: {
    players: '2~6명', time: '30분',
    intro: '비행선을 타고 구름 위 도시 9곳(1~25)을 지나며 보물을 모으는 눈치 게임이에요. 다음 도시까지 같이 갈지, 지금 내려서 보물을 챙길지 매번 고민해요.',
    rules: [
      '[준비] 도시 타일 9장(1·2·4·6·9·12·15·20·25)을 순서대로 놓고, 같은 숫자의 보물 카드 더미를 옆에 뒷면으로 둬요. 손패는 2~3명 8장, 4명 이상 6장. 새 항해마다 모두 1장씩 더 뽑아요.',
      '[1. 주사위] 선장이 다음 도시 타일에 그려진 만큼 위험 주사위를 굴려요. 빈 면은 아무 장비도 필요 없어요.',
      '[2. 내릴지 결정] 선장 왼쪽부터 차례로 남을지 내릴지 말해요. 내린 사람은 지금 도시의 맨 위 보물 카드를 가져가고 이번 항해는 끝이에요. 상의는 해도 돼요.',
      '[3. 특수 카드] 이 때 특수(파워) 카드를 쓸 수 있어요.',
      '[4. 장비] 선장은 나온 위험마다 맞는 장비를 내야 해요. 먹구름→나침반(파랑), 번개→피뢰침(노랑), 새떼→경적(빨강), 해적→대포(검정). 낼 수 있으면 반드시 내야 하고(블러핑 금지), 못 내면 비행선이 추락해 타고 있던 사람은 아무것도 못 받아요.',
      '[터보] 터보 카드는 아무 주사위 1개를 대신 막아요. 터보는 안 내도 돼요.',
      '[5. 이동] 무사히 넘으면 다음 도시로 가고, 선장은 비행선에 남은 왼쪽 사람에게 넘어가요.',
      '[파워 카드] 강제 하선: 승객 한 명을 지금 내리게 해요(보물은 받음). 제트팩: 추락할 때 가장 멀리 온 도시의 보물을 받고 내려요. 우회로: 원하는 주사위를 다시 굴려요. 돌풍: 내린 사람도 쓸 수 있고, 빈 면 주사위를 다시 굴리게 해요.',
      '[마법 망원경] 1~4번째 도시 보물 더미에 섞여 있어요. 추락하려 할 때 쓰면 이번 위험을 모두 무시해요. 끝까지 안 쓰면 2점이에요.',
      '[세부] 선장 혼자 남으면 계속 가도 되고, 착륙해서 보물을 받아도 돼요. 보물이 다 떨어진 도시는 건너뛰어요. 25번 도시에 도착하면 남은 사람이 선장부터 차례로 보물을 받아요.',
      '[종료] 새 항해를 시작하기 전에 누가 목표 점수(기본 50점) 이상이면 게임이 끝나요. 가장 높은 사람이 승리.',
      '[초보 변형] 파워 카드와 망원경을 빼고(터보는 사용) 진행해요. 서로 다른 보물 5종류를 먼저 모으면 끝나고 점수는 똑같이 세요.',
      '[확장: 리틀 이니셔티브] 구명보트 카드 4장과 특수 카드 6장이 추가돼요.',
      '[구명보트] 내릴지 정할 때 구명보트 카드를 내면 보트로 옮겨 타요(1자리, 먼저 낸 사람). 선장도 장비를 공개하기 전에 보트로 옮길 수 있고, 그러면 다음 승객이 선장이 돼요.',
      '[구명보트] 보트는 비행선 다음에 따로 주사위를 굴리고, 보트 카드 귀퉁이에 그려진 위험은 무시해요. 비행선을 노리는 카드는 보트에도 쓸 수 있지만, 보트 승객은 비행선 승객이 아니라서 강제 하선은 안 돼요. 비행선과 보트가 모두 추락하면 새 항해가 시작돼요.',
      '[절박한 상황] 선장이 카드를 내기 전에 써요. 다른 사람을 이번 단계의 선장으로 지목하고, 나는 남을지 내릴지 다시 정해요.',
      '[새 장비] 누구나 주사위를 굴리기 전에 써요. 손패를 모두 버리고 같은 수만큼 새로 뽑아요.',
      '[스파이] 누구나 주사위를 굴리기 전에 써요. 다른 사람의 손패를 봐요.',
      '도구 탭의 셀레스티아 위험 주사위로 실물 주사위 대신 굴릴 수 있어요.',
    ],
    scoring: [
      '항해마다 각자 받은 보물 카드 점수를 넣어요. 사람을 고르고 아래 도시 숫자를 누르면 들어가고, 카드 값이 다르면 ±1로 맞춰요.',
      '추락해서 못 받은 사람은 "남은 사람 0"을 누르면 한 번에 0이 돼요.',
      '안 쓴 마법 망원경은 게임 끝에 망원경 칸에서 개수만큼 2점씩 더해요.',
      '끝까지 남은 사람을 고르면 업적(끝까지 간 사람)에 반영돼요. 고르지 않아도 돼요.',
    ],
    tips: [
      '앞쪽 도시의 보물은 점수가 낮아요. 너무 일찍 내리면 큰 점수를 놓쳐요.',
      '선장이 장비를 낼 수 있으면 반드시 내야 해요. 손패 수와 지난 항해에서 낸 카드를 보면 넘을지 짐작할 수 있어요.',
      '구명보트에 타면 비행선이 떨어져도 계속 갈 수 있어요. 위험한 도시 앞에서 쓰면 좋아요.',
    ],
  },
  minPlayers: 2,
  maxPlayers: 6,
  settingsFields: [{ key: 'target', label: '목표 점수', default: 50, min: 10, max: 200 }],
  roundLabel: '항해',

  initData(players) { return { voyages: [newVoyage(players.length)], current: 0 }; },
  computeTotals: totalsOf,
  incompleteCount(session) { return session.data.voyages.filter((v) => !isDone(v) && v.gains.some((x) => x != null)).length; },

  renderPlay(root, session, ctx) {
    const players = session.players;
    const d = session.data;
    const target = session.settings?.target || 50;
    const readonly = session.status === 'finished';
    if (!d.spy) d.spy = players.map(() => 0);
    let sel = null; // 고른 사람
    let lastSet = null; // 방금 넣은 사람 (±1은 빈 칸이면 이 사람에게)
    const firstEmpty = (v) => { const i = v.gains.findIndex((x) => x == null); return i < 0 ? null : i; };

    const draw = () => {
      const vi = d.current;
      const v = d.voyages[vi];
      if (sel == null || sel >= players.length) sel = firstEmpty(v) ?? 0;
      const totals = totalsOf(session);
      const over = totals.some((t) => t >= target);
      const left = v.gains.filter((x) => x == null).length;
      root.innerHTML = `
        <div class="round-tabs">
          ${d.voyages.map((x, i) => `<button class="pill ${i === vi ? 'active' : ''} ${isDone(x) ? 'done' : ''}" data-v="${i}">${i + 1}</button>`).join('')}
          ${readonly ? '' : '<button class="pill" data-act="add" title="새 항해">+</button>'}
        </div>
        <div class="play-grid">
        <section class="card input-card">
          <div class="round-head">
            <h2>${vi + 1}번째 항해</h2>
            ${over && !readonly ? `<span class="warn">${target}점 넘은 사람이 있어요. 새 항해 전에 게임 종료</span>` : `<span class="muted">목표 ${target}점</span>`}
          </div>
          <div class="cel-list">
          ${players.map((p, pi) => `<div class="cel-p ${!readonly && pi === sel ? 'sel' : ''}" data-sel="${pi}">
              <span class="pname">${esc(p.name)}<small class="muted"> ${totals[pi]}점</small></span>
              <b class="cel-g ${v.gains[pi] == null ? 'empty' : ''}">${v.gains[pi] == null ? '–' : v.gains[pi]}</b>
              <button class="chip ${v.last === pi ? 'on' : ''}" data-last="${pi}" ${readonly ? 'disabled' : ''}>끝까지</button>
            </div>`).join('')}
          </div>
          ${readonly ? '' : `<div class="cel-pad">
            <div class="cel-pad-h muted">${esc(players[sel].name)} · 받은 보물 점수</div>
            <div class="cel-keys">${CITIES.map((c) => `<button class="btn" data-city="${c}">${c}</button>`).join('')}
              <button class="btn ghost" data-adj="-1">−1</button><button class="btn ghost" data-adj="1">+1</button><button class="btn ghost" data-set0>0</button></div>
            <div class="cel-row2">
              <button class="btn small ghost" data-allzero ${left ? '' : 'disabled'}>남은 사람 0 (추락)</button>
              <button class="btn small ghost" data-clear>지우기</button>
            </div>
          </div>`}
          <details class="cel-spy" ${d.spy.some((x) => x) ? 'open' : ''}><summary>안 쓴 마법 망원경 (개당 2점)</summary>
            ${players.map((p, pi) => `<div class="cel-spy-r"><span>${esc(p.name)}</span>
              ${readonly ? '' : `<button class="btn small ghost" data-spy="${pi}" data-d="-1">−</button>`}<b>${d.spy[pi] || 0}</b>${readonly ? '' : `<button class="btn small ghost" data-spy="${pi}" data-d="1">+</button>`}</div>`).join('')}
          </details>
          <div class="round-nav">
            <button class="btn ghost" data-nav="-1" ${vi === 0 ? 'disabled' : ''}>이전</button>
            ${readonly ? (vi < d.voyages.length - 1 ? '<button class="btn" data-nav="1">다음</button>' : '')
              : `<button class="btn" data-act="next" ${isDone(v) ? '' : 'disabled'}>${vi < d.voyages.length - 1 ? '다음 항해' : '새 항해'}</button>
                 <button class="btn primary" data-act="finish">게임 종료</button>`}
          </div>
        </section>
        <section class="card board-card">
          <h3>점수표</h3>
          <div class="table-wrap"><table class="score">
            <thead><tr><th>항해</th>${players.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr></thead>
            <tbody>${d.voyages.map((x, i) => `<tr class="${i === vi ? 'cur' : ''}" data-v="${i}"><td>${i + 1}</td>${players.map((_, pi) => `<td>${x.gains[pi] ?? ''}${x.last === pi ? '<small class="muted"> 끝</small>' : ''}</td>`).join('')}</tr>`).join('')}
            ${d.spy.some((x) => x) ? `<tr><td>망원경</td>${players.map((_, pi) => `<td>${d.spy[pi] ? 2 * d.spy[pi] : ''}</td>`).join('')}</tr>` : ''}</tbody>
            <tfoot><tr><td>합계</td>${totals.map((t) => `<td class="${t >= target ? 'pos' : ''}"><b>${t}</b></td>`).join('')}</tr></tfoot>
          </table></div>
        </section></div>`;
    };

    const advance = (v) => { const n = v.gains.findIndex((x, i) => x == null && i > sel); sel = n >= 0 ? n : (firstEmpty(v) ?? sel); };
    root.onclick = (e) => {
      const b = e.target.closest('button,tr[data-v],[data-sel]');
      if (!b) return;
      if (b.dataset.act === 'finish') { ctx.finish(); return; }
      if (b.dataset.v != null) { d.current = Number(b.dataset.v); sel = lastSet = null; return draw(); }
      if (b.dataset.nav) { d.current = Math.max(0, Math.min(d.voyages.length - 1, d.current + Number(b.dataset.nav))); sel = lastSet = null; return draw(); }
      if (readonly) return;
      const v = d.voyages[d.current];
      if (b.dataset.last != null) { const i = Number(b.dataset.last); v.last = v.last === i ? null : i; ctx.save(); return draw(); }
      if (b.dataset.sel != null) { sel = Number(b.dataset.sel); lastSet = null; return draw(); }
      if (b.dataset.city) { v.gains[sel] = Number(b.dataset.city); lastSet = sel; advance(v); ctx.save(); return draw(); }
      if (b.dataset.adj) { const t = v.gains[sel] == null && lastSet != null ? lastSet : sel; v.gains[t] = Math.max(0, Math.min(99, (v.gains[t] || 0) + Number(b.dataset.adj))); lastSet = t; ctx.save(); return draw(); }
      if (b.dataset.set0 != null) { v.gains[sel] = 0; advance(v); ctx.save(); return draw(); }
      if (b.dataset.clear != null) { v.gains[sel] = null; ctx.save(); return draw(); }
      if (b.dataset.allzero != null) { v.gains = v.gains.map((x) => x ?? 0); ctx.save(); return draw(); }
      if (b.dataset.spy != null) { const i = Number(b.dataset.spy); d.spy[i] = Math.max(0, Math.min(9, (d.spy[i] || 0) + Number(b.dataset.d))); ctx.save(); return draw(); }
      if (b.dataset.act === 'next') {
        if (d.current === d.voyages.length - 1) d.voyages.push(newVoyage(players.length));
        d.current++; sel = lastSet = null; ctx.save(); return draw();
      }
      if (b.dataset.act === 'add') { d.voyages.push(newVoyage(players.length)); d.current = d.voyages.length - 1; sel = lastSet = null; ctx.save(); return draw(); }
    };
    root.oninput = null; root.onchange = null;
    draw();
  },
};
