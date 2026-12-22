// 단어 온도: 숨은 단어를 맞히는 혼자 하는 추리 게임 (꼬맨틀·Semantle 과 비슷한 방식)
//  아무 단어나 넣으면 숨은 단어와 뜻이 얼마나 가까운지 '온도'(유사도)와 순위로 알려 줌. 점점 가까운 단어로 좁혀 가서 정답을 맞힘
//  단어 사전과 뜻 벡터는 data/words/ 에 미리 만들어 둠 (tools/wordtemp/ 참고. Gemini 임베딩을 256차원 int8 로 줄인 것)
//  온도: 코사인 값을 정답마다 다시 맞춤 — 정답 = 100°, 사전 전체의 중간 = 0° (1위 온도는 문제마다 다름). 순위는 사전 전체에서 정답과 가까운 순서
//  시작할 때 1위·10위·1000위 단어의 온도만 숫자로 알려 줌 (단어는 숨김)
// session.data = { daily, level:0, target, guesses:[단어], hints, hintWords:[단어], elapsed, solved, gaveUp }
import { rng, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const TOP = 1000; // 이 순위 안이면 순위를 보여 줌

// 사전 불러오기 (한 번만): words = 단어 목록, answers = 정답 후보 번호, vec = 단어마다 DIM 개 int8
let dictP = null;
export function loadDict() {
  if (!dictP) {
    dictP = Promise.all([
      fetch('data/words/ko-words.json?v=2').then((r) => { if (!r.ok) throw new Error('단어 사전을 받지 못했어요'); return r.json(); }),
      fetch('data/words/ko-vec.bin?v=2').then((r) => { if (!r.ok) throw new Error('단어 사전을 받지 못했어요'); return r.arrayBuffer(); }),
    ]).then(([meta, buf]) => {
      const vec = new Int8Array(buf);
      const dim = meta.dim;
      const norm = new Float32Array(meta.words.length);
      for (let i = 0; i < meta.words.length; i++) { let s = 0; for (let k = 0; k < dim; k++) { const v = vec[i * dim + k]; s += v * v; } norm[i] = Math.sqrt(s) || 1; }
      const index = new Map(meta.words.map((w, i) => [w, i]));
      return { words: meta.words, answers: meta.answers, dim, vec, norm, index };
    }).catch((e) => { dictP = null; throw e; });
  }
  return dictP;
}

// 정답 하나에 대한 모든 단어의 유사도·순위
export function scoreTable(dict, target) {
  const { words, dim, vec, norm, index } = dict;
  const t = index.get(target);
  const n = words.length;
  const cos = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; const a = i * dim, b = t * dim; for (let k = 0; k < dim; k++) s += vec[a + k] * vec[b + k]; cos[i] = s / (norm[i] * norm[t]); }
  const order = Array.from({ length: n }, (_, i) => i).filter((i) => i !== t).sort((a, b) => cos[b] - cos[a]);
  const rank = new Int32Array(n).fill(n);
  order.forEach((i, r) => { rank[i] = r + 1; });
  rank[t] = 0;
  const sorted = order.map((i) => cos[i]);
  const mid = sorted[Math.floor(sorted.length / 2)];
  const temp = (i) => (i === t ? 100 : Math.round(((cos[i] - mid) / (1 - mid || 1)) * 10000) / 100);
  return { t, order, rank, temp, at: (r) => order[r - 1] };
}

export const scoreOf = (d) => (!d.solved ? 0 : Math.max(10, 110 - d.guesses.length - (d.hints || 0) * 10));

export default {
  id: 'wordtemp',
  name: '단어 온도',
  guide: {
    players: '1명', time: '5~20분',
    intro: '숨은 단어 하나를 맞히는 추리 게임이에요. 아무 단어나 넣으면 숨은 단어와 뜻이 얼마나 가까운지 온도와 순위로 알려 줘요. 점점 뜨거운 단어로 좁혀 가세요.',
    rules: [
      '숨은 단어는 흔한 일상 명사예요. 생각나는 명사를 한 단어씩 넣어 보세요. 사전에 없는 단어는 횟수에 들어가지 않아요.',
      '온도는 숨은 단어와 뜻이 가까운 정도예요. 정답은 100°이고, 상관없는 단어는 0° 근처나 영하로 나와요.',
      '시작할 때 정답과 가장 가까운 단어(1위), 10위, 1000위 단어의 온도를 알려 줘요. 단어는 숨겨져 있어요. 넣은 단어의 온도를 이 숫자와 비교하면 얼마나 가까운지 감을 잡을 수 있어요.',
      '1위 단어는 정답과 가장 가깝지만 정답의 동의어라는 보장은 없어요. 인형 → 인형극처럼 정답의 일부이거나 함께 쓰이는 말일 수도 있으니, 가까운 단어 여러 개를 함께 보고 좁혀 가세요.',
      `순위는 사전의 모든 단어 중에서 숨은 단어와 몇 번째로 가까운지예요. ${TOP}위 안에 들면 순위와 막대가 보여요.`,
      '뜻이 비슷하거나, 같은 상황에서 자주 함께 쓰이는 단어일수록 온도가 높아요. 글자 모양은 상관없어요.',
      '💡 힌트를 누르면 지금까지 가장 가까운 단어보다 더 가까운 단어 하나를 알려 줘요.',
      "'오늘의 문제'를 고르면 같은 날에는 누구나 같은 단어가 나와요. 전적 → 오늘의 문제에서 친구와 시도 횟수를 비교할 수 있어요.",
    ],
    scoring: ['맞히면 110점에서 넣은 단어 수만큼 빼요(최소 10점).', '힌트 한 번에 10점씩 더 빼요. 포기하면 0점이에요.'],
    tips: [
      '처음에는 사람, 음식, 자연, 기계, 감정처럼 서로 아주 다른 분야의 단어를 넣어 방향을 잡으세요.',
      '온도가 높은 단어가 나오면 그 단어와 같은 분야, 같이 쓰이는 단어를 넣어 보세요.',
      '숫자가 작아도 순위가 1000위 안이면 꽤 가까운 거예요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  pickHint: '혼자 푸는 퍼즐이에요. 푸는 사람 1명을 고르세요.',
  settingsFields: [dailyField()],
  roundLabel: '문제',
  levelLabel: () => '오늘의 단어',
  dailyCol: ['시도', (d) => (d.guesses?.length ?? 0) + (d.hints ? ` (힌트 ${d.hints})` : '')],

  initData(players, settings) {
    return { daily: dailyOf(players, settings), level: 0, target: null, guesses: [], hints: 0, hintWords: [], elapsed: 0, solved: false, gaveUp: false };
  },
  computeTotals(session) { return [scoreOf(session.data)]; },
  incompleteCount(session) { const d = session.data; return d.solved || d.gaveUp ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const done = () => d.solved || d.gaveUp || session.status === 'finished';
    let dict = null; let tab = null;
    let msg = ''; let ok = false; let lastWord = null; let typed = '';
    let last = Date.now();
    const addTime = () => { const now = Date.now(); if (dict && !done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#wt-time');
      if (el && dict && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const row = (w, cls = '') => {
      const i = dict.index.get(w); const r = tab.rank[i];
      const deg = tab.temp(i);
      const pct = r === 0 ? 100 : r <= TOP ? Math.round(((TOP - r + 1) / TOP) * 100) : 0;
      return `<tr class="${cls} ${w === lastWord ? 'wt-last' : ''}"><td>${d.guesses.indexOf(w) + 1 || '💡'}</td><td><b>${esc(w)}</b></td><td class="wt-deg ${deg >= 40 ? 'hot' : deg >= 20 ? 'warm' : deg < 0 ? 'cold' : ''}">${deg.toFixed(2)}°</td>
        <td>${r === 0 ? '정답!' : r <= TOP ? `<span class="wt-bar"><i style="width:${pct}%"></i></span><small>${r}위</small>` : '<small class="muted">1000위 밖</small>'}</td></tr>`;
    };

    const draw = () => {
      if (!dict) { root.innerHTML = `<section class="card"><p class="center muted">${esc(msg || '단어 사전을 불러오는 중… (처음 한 번만 받아요)')}</p></section>`; return; }
      const all = [...new Set([...d.guesses, ...d.hintWords])];
      const sorted = all.slice().sort((a, b) => tab.rank[dict.index.get(a)] - tab.rank[dict.index.get(b)]);
      const near = done() ? Array.from({ length: 10 }, (_, k) => dict.words[tab.at(k + 1)]) : [];
      root.innerHTML = `<section class="card wt-card">
        <div class="quiz-head"><b>🌡️ 단어 온도${dailyTag(d.daily, d.practice)}</b><span class="muted">${d.guesses.length}번 · 힌트 ${d.hints} · <span id="wt-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">정답! <b>${esc(d.target)}</b> · ${d.guesses.length}번 만에 (${scoreOf(d)}점)</div>` : d.gaveUp ? `<div class="chess-status">포기했어요. 정답은 <b>${esc(d.target)}</b></div>` : ''}
        ${!done() ? `<form class="wt-form" autocomplete="off"><input id="wt-in" maxlength="12" placeholder="단어를 넣어 보세요" value="${esc(typed)}" enterkeyhint="go" autocapitalize="off" spellcheck="false"><button class="btn primary">넣기</button></form>` : ''}
        <p class="wt-ref muted">🌡️ 정답과 가장 가까운 단어 <b>${tab.temp(tab.at(1)).toFixed(2)}°</b> · 10위 <b>${tab.temp(tab.at(10)).toFixed(2)}°</b> · 1000위 <b>${tab.temp(tab.at(TOP)).toFixed(2)}°</b></p>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        ${lastWord && !done() ? `<div class="table-wrap"><table class="stats wt-table"><tbody>${row(lastWord, 'wt-now')}</tbody></table></div>` : ''}
        ${all.length ? `<div class="table-wrap"><table class="stats wt-table"><thead><tr><th>#</th><th>단어</th><th>온도</th><th>순위</th></tr></thead><tbody>${sorted.map((w) => row(w)).join('')}</tbody></table></div>` : '<p class="muted center">아직 넣은 단어가 없어요. 아무 명사나 넣어 시작하세요.</p>'}
        ${near.length ? `<p class="muted">정답과 가장 가까운 단어: ${near.map(esc).join(', ')}</p>` : ''}
        ${!done() ? `<div class="chess-actions"><button class="btn ghost small" data-act="hint">💡 힌트</button><button class="btn ghost small danger" data-act="giveup">🏳️ 포기</button></div>` : ''}
        ${done() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
        <p class="muted small-note">사전 ${dict.words.length.toLocaleString()}단어 · 단어 뜻 거리는 Gemini 임베딩으로 미리 계산했어요.</p>
      </section>`;
      const inp = root.querySelector('#wt-in');
      if (inp) { inp.oninput = () => { typed = inp.value; }; if (matchMedia('(pointer:fine)').matches) inp.focus(); }
    };

    const guess = (raw) => {
      const w = raw.trim().replace(/\s+/g, '');
      if (!w) return;
      typed = '';
      if (!dict.index.has(w)) { msg = `'${w}'은(는) 사전에 없는 단어예요. 띄어쓰기 없는 명사로 넣어 보세요.`; ok = false; lastWord = null; return draw(); }
      if (d.guesses.includes(w) || d.hintWords.includes(w)) { msg = `'${w}'은(는) 이미 나온 단어예요.`; ok = false; lastWord = w; return draw(); }
      addTime();
      d.guesses.push(w); lastWord = w; msg = ''; ok = true;
      if (w === d.target) { d.solved = true; addTime(); ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 1600); }
      ctx.save(); draw();
    };

    root.onsubmit = (e) => { e.preventDefault(); const inp = root.querySelector('#wt-in'); if (inp) guess(inp.value); };
    root.onclick = (e) => {
      const b = e.target.closest('button[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (done()) return;
      if (act === 'hint') {
        // 지금까지 가장 가까운 순위의 절반쯤 되는 순위의 단어 (처음이면 500위 근처)
        const seen = new Set([...d.guesses, ...d.hintWords]);
        const best = Math.min(TOP, ...[...seen].map((w) => tab.rank[dict.index.get(w)]));
        let r = Math.max(1, Math.floor(best / 2));
        while (r < best && (seen.has(dict.words[tab.at(r)]) || dict.words[tab.at(r)].length < 2)) r++;
        if (r >= best) { msg = '더 줄 힌트가 없어요. 이제 정답을 맞혀 보세요!'; ok = false; return draw(); }
        const w = dict.words[tab.at(r)];
        addTime(); d.hints++; d.hintWords.push(w); lastWord = w; msg = `힌트: '${w}' (${r}위, 점수 -10)`; ok = true;
        ctx.save(); return draw();
      }
      if (act === 'giveup') { if (!confirm('포기하고 정답을 볼까요? 0점이에요.')) return; addTime(); d.gaveUp = true; ctx.save(); draw(); return ctx.finish({ ask: false }); }
    };

    draw();
    loadDict().then((x) => {
      dict = x;
      if (!d.target || !dict.index.has(d.target)) {
        const r = d.daily ? rng(`wordtemp-${d.daily}`) : Math.random;
        d.target = dict.words[dict.answers[Math.floor(r() * dict.answers.length)]];
        ctx.save();
      }
      tab = scoreTable(dict, d.target);
      last = Date.now();
      draw();
    }).catch((e) => { msg = e.message + ' 인터넷 연결을 확인하고 다시 열어 주세요.'; draw(); });
  },
};
