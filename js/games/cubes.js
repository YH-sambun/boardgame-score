// 큐브 세기: 쌓여 있는 같은 크기 큐브가 모두 몇 개인지 빨리 세는 게임
//  떠 있는 큐브도, 속이 빈 곳도 없음 (맨 위가 보이면 그 아래는 바닥까지 큐브). 칸마다 몇 층인지만 세면 됨
//  더미는 90도씩 돌려 볼 수 있음 (버튼이나 옆으로 끌기). 가려진 칸은 돌려 보면 보임
//  10문제. 혼자면 걸린 시간을 겨루고(틀려도 바로 다시 답할 수 있고 시간은 계속 감)
//  여럿이면 먼저 맞힌 사람이 1점 (자기 이름을 누르고 답함. 틀리면 5초 동안 못 답함)
// session.data = { size, q, total, heights:[], scores:[], elapsed, wrong, done }
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const TOTAL = 10;
const LOCK_MS = 5000;

// 높이 지도 만들기: 가운데가 높고 가장자리가 낮은 언덕 몇 개를 겹치고, 군데군데 비움
export function makeHeights(n) {
  const maxH = Math.min(6, n + 1);
  for (;;) {
    const h = Array(n * n).fill(0);
    const hills = 1 + Math.floor(Math.random() * 3);
    for (let k = 0; k < hills; k++) {
      const cx = Math.random() * n; const cy = Math.random() * n; const r = n * (0.4 + Math.random() * 0.5); const top = 1 + Math.random() * maxH;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dd = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
        h[y * n + x] = Math.max(h[y * n + x], Math.round(top * (1 - dd) + (Math.random() - 0.5)));
      }
    }
    for (let i = 0; i < h.length; i++) h[i] = Math.max(0, Math.min(maxH, h[i]));
    const sum = h.reduce((a, b) => a + b, 0);
    if (sum >= n * n * 0.6 && h.filter((v) => v > 0).length >= n * n * 0.5) return h;
  }
}
export const countOf = (h) => h.reduce((a, b) => a + b, 0);

// 아이소메트릭 그림 (rot: 0~3, 90도씩)
function cubeSvg(h, n, rot) {
  const W = 26; const H = 15; const Z = 30;
  const at = (x, y) => { // 돌린 좌표 → 원래 칸
    let ox = x; let oy = y;
    for (let k = 0; k < rot; k++) { const t = ox; ox = oy; oy = n - 1 - t; }
    return h[oy * n + ox];
  };
  const polys = []; let minY = Infinity;
  for (let s = 0; s <= 2 * (n - 1); s++) {
    for (let x = 0; x < n; x++) {
      const y = s - x; if (y < 0 || y >= n) continue;
      const hh = at(x, y);
      for (let z = 0; z < hh; z++) {
        const sx = (x - y) * W; const sy = (x + y) * H - z * Z;
        minY = Math.min(minY, sy - H - 4);
        const top = `${sx},${sy - H} ${sx + W},${sy} ${sx},${sy + H} ${sx - W},${sy}`;
        const left = `${sx - W},${sy} ${sx},${sy + H} ${sx},${sy + H + Z} ${sx - W},${sy + Z}`;
        const right = `${sx + W},${sy} ${sx},${sy + H} ${sx},${sy + H + Z} ${sx + W},${sy + Z}`;
        // 위가 덮인 큐브는 윗면을 그리지 않음 (그려도 덮이지만 선이 깔끔하게)
        const covered = z + 1 < hh;
        polys.push(`<polygon class="cb-l" points="${left}"/><polygon class="cb-r" points="${right}"/>${covered ? '' : `<polygon class="cb-t" points="${top}"/>`}`);
      }
    }
  }
  const minX = -(n - 1) * W - W - 4; const maxX = (n - 1) * W + W + 4;
  if (!isFinite(minY)) minY = -H - 4;
  const maxY = 2 * (n - 1) * H + H + Z + 4;
  return `<svg class="cb-svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}">${polys.join('')}</svg>`;
}

export default {
  id: 'cubes',
  name: '큐브 세기',
  guide: {
    players: '1~6명', time: '5~10분',
    intro: '같은 크기의 큐브가 쌓여 있어요. 모두 몇 개인지 누구보다 빨리 세어 보세요.',
    rules: [
      '쌓인 큐브가 모두 몇 개인지 세어 숫자 키로 입력해요.',
      '떠 있는 큐브도, 속이 빈 곳도 없어요. 맨 위가 보이면 그 아래는 바닥까지 큐브예요. 칸마다 몇 층인지만 세면 돼요.',
      '더미는 90도씩 돌려 볼 수 있어요. 버튼을 누르거나 옆으로 끌어 보세요. 가려진 칸은 돌려 보면 보여요.',
      `혼자 하면 ${TOTAL}문제를 푸는 데 걸린 시간을 재요. 틀려도 바로 다시 답할 수 있고 시간은 계속 가요.`,
      `여럿이 하면 같은 더미를 보고, 먼저 맞힌 사람이 1점을 얻어요. 자기 이름을 누르고 답하고, 틀리면 ${LOCK_MS / 1000}초 동안 답할 수 없어요. ${TOTAL}문제 뒤 점수가 가장 높은 사람이 이겨요.`,
    ],
    scoring: ['혼자면 걸린 시간이 기록되고 점수는 판 크기에 따라 달라요. 여럿이면 맞힌 문제 수가 점수예요.'],
    tips: [
      '한 기둥씩 세세요. 칸마다 맨 위가 몇 층인지 보고 모두 더해요.',
      '모양이 고르면 한 층씩 세세요. 맨 아래층을 세고, 위로 갈수록 몇 칸이 줄어드는지 봐요.',
      '세기 전에 한 바퀴 돌려 보세요. 움푹한 곳은 앞에서 안 보일 때가 많아요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 6,
  settingsFields: [
    { key: 'size', label: '판 크기', default: 4, options: [3, 4, 5, 6, 8].map((n) => ({ value: n, label: `${n}×${n}` })) },
    dailyField(),
  ],
  roundLabel: '문제',
  levelLabel: (lv) => `${lv}×${lv}`,
  dailyCol: ['틀림', (d) => d.wrong || 0],
  dailySolved: (d) => !!d.done,

  initData(players, settings) {
    const size = [3, 4, 5, 6, 8].includes(Number(settings?.size)) ? Number(settings.size) : 4;
    const daily = dailyOf(players, settings);
    return { daily, level: size, size, q: 1, total: TOTAL, heights: withSeed(daily && `cubes-${daily}-${size}-1`, () => makeHeights(size)), scores: players.map(() => 0), elapsed: 0, wrong: 0, done: false };
  },
  computeTotals(session) {
    const d = session.data;
    if (session.players.length > 1) return d.scores.slice();
    return [d.done ? { 3: 5, 4: 10, 5: 15, 6: 20, 8: 30 }[d.size] : 0];
  },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const multi = players.length > 1;
    const over = () => d.done || session.status === 'finished';
    let rot = 0; let input = ''; let seat = multi ? -1 : 0; let msg = ''; let ok = false;
    const lockUntil = players.map(() => 0);
    let last = Date.now();
    const addTime = () => { const now = Date.now(); if (!over()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#cb-time');
      if (el && !over()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
      if (multi) root.querySelectorAll('[data-seat]').forEach((b) => { const i = Number(b.dataset.seat); b.disabled = Date.now() < lockUntil[i] || over(); });
    }, 300);

    const draw = () => {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '지움', '0', '확인'];
      root.innerHTML = `<section class="card cb-card">
        <div class="quiz-head"><b>${over() ? '끝' : `문제 ${d.q}/${d.total}`} · ${d.size}×${d.size}${dailyTag(d.daily, d.practice)}</b><span class="muted">${multi ? '' : `틀림 ${d.wrong} · `}<span id="cb-time">${fmtTime(d.elapsed)}</span></span></div>
        ${multi ? `<div class="omok-players">${players.map((p, i) => `<button class="hx-seat ${seat === i ? 'on' : ''}" data-seat="${i}">${esc(p.name)} <b>${d.scores[i]}</b></button>`).join('')}</div>` : ''}
        ${over() ? `<div class="chess-status done">${multi ? `끝! ${players.filter((_, i) => d.scores[i] === Math.max(...d.scores)).map((p) => esc(p.name)).join(', ')} 승리` : `완료! ${fmtTime(d.elapsed)} (틀림 ${d.wrong})`}</div>` : ''}
        <div class="cb-view">${cubeSvg(d.heights, d.size, rot)}</div>
        ${over() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `
        <div class="cb-rot"><button class="btn small" data-rot="-1">⟲ 돌리기</button><span class="cb-in">${input ? esc(input) : (multi && seat < 0 ? '이름을 누르고 답하세요' : '몇 개?')}</span><button class="btn small" data-rot="1">돌리기 ⟳</button></div>
        <div class="cb-keys">${keys.map((k) => `<button class="btn ${k === '확인' ? 'primary' : ''}" data-k="${k}">${k}</button>`).join('')}</div>`}
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
      </section>`;
    };
    const nextQ = () => {
      if (d.q >= d.total) { d.done = true; addTime(); ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 900); }
      d.q++; d.heights = withSeed(d.daily && `cubes-${d.daily}-${d.size}-${d.q}`, () => makeHeights(d.size)); rot = 0; input = ''; if (multi) seat = -1;
      addTime(); ctx.save(); draw();
    };
    const answer = () => {
      if (!input) return;
      const n = Number(input); const right = countOf(d.heights);
      if (n === right) {
        if (multi) d.scores[seat]++;
        msg = `${multi ? `${players[seat].name}: ` : ''}정답! ${right}개`; ok = true;
        return nextQ();
      }
      if (multi) { lockUntil[seat] = Date.now() + LOCK_MS; msg = `${players[seat].name}: ${n}개는 아니에요 (${LOCK_MS / 1000}초 쉬기)`; seat = -1; } else { d.wrong++; msg = `${n}개는 아니에요. 다시 세어 보세요`; }
      ok = false; input = ''; addTime(); ctx.save(); draw();
    };

    // 옆으로 끌면 돌리기
    let dragX = null;
    root.onpointerdown = (e) => { if (e.target.closest('.cb-view')) dragX = e.clientX; };
    root.onpointerup = (e) => {
      if (dragX == null) return;
      const dx = e.clientX - dragX; dragX = null;
      if (Math.abs(dx) > 30) { rot = (rot + (dx > 0 ? 1 : 3)) % 4; draw(); }
    };
    root.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (b.dataset.rot) { rot = (rot + 4 + Number(b.dataset.rot)) % 4; return draw(); }
      if (b.dataset.seat != null) { const i = Number(b.dataset.seat); if (Date.now() < lockUntil[i]) return; seat = i; input = ''; msg = ''; return draw(); }
      const k = b.dataset.k; if (!k) return;
      if (multi && seat < 0) { msg = '먼저 자기 이름을 누르세요'; ok = false; return draw(); }
      if (k === '지움') input = input.slice(0, -1);
      else if (k === '확인') return answer();
      else if (input.length < 3) input += k;
      draw();
    };
    draw();
  },
};
