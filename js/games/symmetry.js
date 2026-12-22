// 대칭 퍼즐: 조각 몇 개를 모두 써서, 선 하나로 접으면 꼭 겹치는(선대칭) 하나의 모양을 만드는 혼자 하는 퍼즐
//  조각은 정사각형 칸을 대각선으로 4등분한 삼각형들로 되어 있어 변이 가로·세로·45도 세 가지
//  끌어서 옮기고, 누르면 90도 돌아감. 어려움만 「뒤집기」 가능. 대칭선은 세로·가로·대각선 모두 됨
//  한 라운드는 세 세트, 모두 풀면 끝. 걸린 시간이 기록 (문제는 대칭 모양을 잘라 만들어서 반드시 풀림. 다른 대칭 모양도 정답)
// session.data = { level, set, sets, pieces:[{ tris:[[x,y,k]...], ox, oy }], elapsed, solved, gaveUp }
//  삼각형 [x, y, k]: 칸 (x, y) 의 k 쪽 삼각형 (0 위, 1 오른쪽, 2 아래, 3 왼쪽)
import { withSeed, dailyField, dailyOf, dailyTag } from './daily.js?v=202612220449';
const fmtTime = (ms) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const LEVELS = [{ name: '쉬움', n: 3 }, { name: '보통', n: 4 }, { name: '어려움', n: 5, flip: true }];
const COLS = 10, ROWS = 9; // 판 크기 (칸)
const COLORS = ['#2f6fd6', '#d0412e', '#3d9a4d', '#e0a42b', '#7a4bb0'];
const SETS = 3;

const tkey = ([x, y, k]) => `${x},${y},${k}`;
// 삼각형 무게중심 (칸 하나 = 6). 대칭 판정에 씀
const CEN = [[3, 1], [5, 3], [3, 5], [1, 3]];
const cen = ([x, y, k]) => [6 * x + CEN[k][0], 6 * y + CEN[k][1]];
const fromCen = (cx, cy) => {
  const x = Math.floor(cx / 6); const y = Math.floor(cy / 6);
  const k = CEN.findIndex(([a, b]) => a === cx - 6 * x && b === cy - 6 * y);
  return k < 0 ? null : [x, y, k];
};
// 변을 맞댄 이웃 삼각형
function neighbors([x, y, k]) {
  const same = [[x, y, (k + 1) % 4], [x, y, (k + 3) % 4]];
  const across = [[x, y - 1, 2], [x + 1, y, 3], [x, y + 1, 0], [x - 1, y, 1]][k];
  return [...same, across];
}
export function connected(tris) {
  if (!tris.length) return false;
  const set = new Set(tris.map(tkey)); const seen = new Set([tkey(tris[0])]); const q = [tris[0]];
  while (q.length) { const t = q.pop(); neighbors(t).forEach((n) => { const k = tkey(n); if (set.has(k) && !seen.has(k)) { seen.add(k); q.push(n); } }); }
  return seen.size === set.size;
}
// 선대칭인지: 대칭선은 반드시 무게중심을 지나므로, 무게중심을 지나는 세로·가로·대각선 네 개만 확인 (정수 계산)
export function symmetric(tris) {
  const pts = tris.map(cen); const n = pts.length;
  const Sx = pts.reduce((s, p) => s + p[0], 0); const Sy = pts.reduce((s, p) => s + p[1], 0);
  const set = new Set(pts.map(([x, y]) => `${n * x},${n * y}`));
  const maps = [
    ([x, y]) => [2 * Sx - n * x, n * y],
    ([x, y]) => [n * x, 2 * Sy - n * y],
    ([x, y]) => [Sx + n * y - Sy, Sy + n * x - Sx],
    ([x, y]) => [Sx - n * y + Sy, Sy - n * x + Sx],
  ];
  return maps.some((f) => pts.every((p) => set.has(f(p).join(','))));
}
const norm = (tris) => {
  const mx = Math.min(...tris.map((t) => t[0])); const my = Math.min(...tris.map((t) => t[1]));
  return tris.map(([x, y, k]) => [x - mx, y - my, k]);
};
export const rotate = (tris) => norm(tris.map(([x, y, k]) => [-y, x, (k + 1) % 4]));
export const flip = (tris) => norm(tris.map(([x, y, k]) => [-x, y, k === 1 ? 3 : k === 3 ? 1 : k]));

// 문제 만들기: 반쪽 모양을 키워 대칭으로 펼친 뒤 n 조각으로 자름
export function makeSet(n) {
  for (let tries = 0; tries < 500; tries++) {
    const want = n * (8 + Math.floor(Math.random() * 5));
    const half = [[3, 3, Math.floor(Math.random() * 4)]];
    const hs = new Set(half.map(tkey));
    while (half.length < want / 2) {
      const t = half[Math.floor(Math.random() * half.length)];
      const cands = neighbors(t).filter((m) => !hs.has(tkey(m)) && m[0] >= 0 && m[1] >= 0 && m[0] < 7 && m[1] < 7);
      if (!cands.length) continue;
      const m = cands[Math.floor(Math.random() * cands.length)]; half.push(m); hs.add(tkey(m));
    }
    // 대칭선: 세로(칸 경계 또는 칸 가운데) · 가로 · 대각선
    const type = Math.floor(Math.random() * 4);
    const c = 6 * (2 + Math.floor(Math.random() * 4)) + (Math.random() < 0.5 ? 0 : 3);
    const refl = ([cx, cy]) => (type === 0 ? [2 * c - cx, cy] : type === 1 ? [cx, 2 * c - cy] : type === 2 ? [cy, cx] : [42 - cy, 42 - cx]);
    const all = new Map(half.map((t) => [tkey(t), t]));
    let bad = false;
    half.forEach((t) => { const [rx, ry] = refl(cen(t)); const m = fromCen(rx, ry); if (!m) { bad = true; return; } all.set(tkey(m), m); });
    if (bad) continue;
    const shape = [...all.values()];
    if (shape.length < n * 3 || !connected(shape) || !symmetric(shape)) continue;
    // n 조각으로 자르기: 씨앗 n 개에서 번갈아 넓혀 감
    const owner = new Map();
    const seeds = shape.slice().sort(() => Math.random() - 0.5).slice(0, n);
    seeds.forEach((t, i) => owner.set(tkey(t), i));
    const front = seeds.map((t) => [t]);
    let grew = true;
    while (owner.size < shape.length && grew) {
      grew = false;
      for (let i = 0; i < n; i++) {
        const opts = [];
        front[i].forEach((t) => neighbors(t).forEach((m) => { if (all.has(tkey(m)) && !owner.has(tkey(m))) opts.push(m); }));
        if (!opts.length) continue;
        const m = opts[Math.floor(Math.random() * opts.length)];
        owner.set(tkey(m), i); front[i].push(m); grew = true;
      }
    }
    if (owner.size < shape.length) continue;
    const pieces = Array.from({ length: n }, (_, i) => shape.filter((t) => owner.get(tkey(t)) === i));
    if (pieces.some((p) => p.length < 5 || !connected(p))) continue;
    // 조각 하나만으로 이미 대칭인 게 너무 많으면 다시
    return pieces.map((p) => norm(p));
  }
  return null;
}
// 조각을 판 위에 흩어 놓음 (겹치지 않게, 무작위로 돌려서)
function scatter(pieces, canFlip) {
  const used = new Set(); const out = [];
  for (const p0 of pieces) {
    let p = p0; const r = Math.floor(Math.random() * 4); for (let k = 0; k < r; k++) p = rotate(p);
    if (canFlip && Math.random() < 0.5) p = flip(p);
    const w = Math.max(...p.map((t) => t[0])) + 1; const h = Math.max(...p.map((t) => t[1])) + 1;
    let placed = null;
    for (let tries = 0; tries < 300 && !placed; tries++) {
      const ox = Math.floor(Math.random() * (COLS - w + 1)); const oy = Math.floor(Math.random() * (ROWS - h + 1));
      // 조각끼리 한 칸 이상 떨어지게
      const cells = []; for (let x = ox - 1; x <= ox + w; x++) for (let y = oy - 1; y <= oy + h; y++) cells.push(`${x},${y}`);
      if (cells.some((c) => used.has(c))) continue;
      for (let x = ox; x < ox + w; x++) for (let y = oy; y < oy + h; y++) used.add(`${x},${y}`);
      placed = { tris: p, ox, oy };
    }
    if (!placed) return null;
    out.push(placed);
  }
  return out;
}
const placedTris = (pc) => pc.tris.map(([x, y, k]) => [x + pc.ox, y + pc.oy, k]);
export function judge(pieces) {
  const all = pieces.flatMap(placedTris);
  const keys = new Set(all.map(tkey));
  if (keys.size < all.length) return '조각이 겹쳐 있어요';
  if (!connected(all)) return '조각을 모두 변끼리 맞대어 하나의 모양으로 만들어 주세요';
  if (!symmetric(all)) return '아직 대칭이 아니에요. 접었을 때 꼭 겹치는 선이 없어요';
  return '';
}
const newSet = (level) => { for (;;) { const ps = makeSet(LEVELS[level].n); const sc = ps && scatter(ps, !!LEVELS[level].flip); if (sc) return sc; } };

export default {
  id: 'symmetry',
  name: '대칭 퍼즐',
  guide: {
    players: '혼자', time: '5~15분',
    intro: '조각 몇 개를 모두 써서, 선 하나를 따라 접으면 양쪽이 꼭 겹치는 하나의 모양을 만드는 퍼즐이에요. 완성 그림이 없다는 게 어려운 점이에요.',
    rules: [
      '그 세트의 조각을 모두 써서 변끼리 맞대어 하나의 모양을 만들어요. 어떤 모양인지는 직접 찾아야 해요.',
      '완성한 모양을 선 하나를 따라 접으면 양쪽이 꼭 맞게 겹쳐야 해요. 선은 세로, 가로, 대각선 모두 돼요.',
      '조각을 끌어서 옮기고, 누르면 90도 돌아가요. 쉬움과 보통은 뒤집을 수 없고, 어려움은 조각을 누른 뒤 「뒤집기」를 눌러요.',
      '모양이 되면 「제출」을 눌러요. 한 라운드는 세 세트이고, 세 세트를 모두 풀면 끝나요. 걸린 시간이 기록이에요.',
      '쉬움 3조각, 보통 4조각, 어려움 5조각(뒤집기 가능)이에요. 모든 문제는 대칭 모양을 잘라 만들어서 반드시 풀리고, 다른 대칭 모양을 만들어도 정답이에요.',
    ],
    scoring: ['다 풀면 걸린 시간이 기록돼요. 점수는 쉬움 10점, 보통 20점, 어려움 30점이에요.'],
    tips: [
      '비스듬한 변이 있는 조각끼리 먼저 맞춰 보세요. 대각선 변은 짝이 있어야 대칭이 돼요.',
      '가장 큰 조각을 가운데에 두고, 나머지를 양쪽에 같은 모양이 되게 붙여 보세요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 1,
  settingsFields: [
    { key: 'level', label: '난이도', default: 1, options: LEVELS.map((l, value) => ({ value, label: `${l.name} (${l.n}조각${l.flip ? ' · 뒤집기' : ''})` })) },
    dailyField(),
  ],
  roundLabel: '세트',
  dailyCol: ['세트', (d) => `${d.solved ? d.sets : Math.max(0, (d.set || 1) - 1)}/${d.sets}`],

  initData(players, settings) {
    const level = Math.max(0, Math.min(2, Number(settings?.level ?? 1)));
    const daily = dailyOf(players, settings);
    return { daily, level, set: 1, sets: SETS, pieces: withSeed(daily && `symmetry-${daily}-${level}-1`, () => newSet(level)), elapsed: 0, solved: false, gaveUp: false };
  },
  computeTotals(session) { const d = session.data; return [d.solved ? [10, 20, 30][d.level] : 0]; },
  incompleteCount(session) { const d = session.data; return d.solved || d.gaveUp ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const L = LEVELS[d.level];
    const done = () => d.solved || d.gaveUp || session.status === 'finished';
    let sel = -1; let msg = ''; let ok = false;
    let last = Date.now();
    const addTime = () => { const now = Date.now(); if (!done()) d.elapsed += now - last; last = now; };
    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); addTime(); return; }
      const el = root.querySelector('#sy-time');
      if (el && !done()) el.textContent = fmtTime(d.elapsed + Date.now() - last);
    }, 500);

    const S = 30;
    const triPts = ([x, y, k]) => {
      const a = [x * S, y * S]; const b = [(x + 1) * S, y * S]; const c = [(x + 1) * S, (y + 1) * S]; const e = [x * S, (y + 1) * S]; const m = [(x + 0.5) * S, (y + 0.5) * S];
      return [[a, b], [b, c], [c, e], [e, a]][k].concat([m]).map((p) => p.join(',')).join(' ');
    };
    const pieceSvg = (pc, i) => `<g class="sy-pc ${sel === i ? 'sel' : ''}" data-p="${i}" transform="translate(${pc.ox * S},${pc.oy * S})" style="--pc:${COLORS[i % COLORS.length]}">${pc.tris.map((t) => `<polygon points="${triPts(t)}"/>`).join('')}</g>`;
    const draw = () => {
      const grid = [];
      for (let x = 0; x <= COLS; x++) grid.push(`<line x1="${x * S}" y1="0" x2="${x * S}" y2="${ROWS * S}"/>`);
      for (let y = 0; y <= ROWS; y++) grid.push(`<line x1="0" y1="${y * S}" x2="${COLS * S}" y2="${y * S}"/>`);
      root.innerHTML = `<section class="card sy-card">
        <div class="quiz-head"><b>세트 ${Math.min(d.set, d.sets)}/${d.sets} · ${L.name}${dailyTag(d.daily, d.practice)}</b><span class="muted"><span id="sy-time">${fmtTime(d.elapsed)}</span></span></div>
        ${d.solved ? `<div class="chess-status done ok">완성! ${fmtTime(d.elapsed)}</div>` : d.gaveUp ? '<div class="chess-status">포기했어요</div>' : ''}
        <svg class="sy-board" viewBox="-2 -2 ${COLS * S + 4} ${ROWS * S + 4}"><g class="sy-grid">${grid.join('')}</g>${d.pieces.map(pieceSvg).join('')}</svg>
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${msg}</p>
        ${done() ? (session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : '') : `<div class="chess-actions">
          ${L.flip ? `<button class="btn small" data-act="flip" ${sel >= 0 ? '' : 'disabled'}>뒤집기</button>` : ''}
          <button class="btn primary small" data-act="submit">제출</button>
          <button class="btn small ghost" data-act="giveup">포기</button></div>
          <p class="muted center sy-help">끌어서 옮기고, 누르면 90도 돌아가요</p>`}
      </section>`;
    };
    const commit = () => { addTime(); ctx.save(); draw(); };

    // 끌기: 칸 단위로 붙음. 거의 안 움직이고 떼면 돌리기
    let drag = null;
    const toUnits = (e) => {
      const svg = root.querySelector('.sy-board'); const r = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      return [(e.clientX - r.left) / r.width * vb.width + vb.x, (e.clientY - r.top) / r.height * vb.height + vb.y];
    };
    root.onpointerdown = (e) => {
      const g = e.target.closest('[data-p]'); if (!g || done()) return;
      e.preventDefault();
      const i = Number(g.dataset.p); const pc = d.pieces[i];
      const [ux, uy] = toUnits(e);
      drag = { i, g, sx: ux, sy: uy, ox: pc.ox, oy: pc.oy, moved: false };
      g.setPointerCapture?.(e.pointerId);
      g.parentNode.appendChild(g); // 맨 앞으로
    };
    root.onpointermove = (e) => {
      if (!drag) return;
      const [ux, uy] = toUnits(e);
      const dx = ux - drag.sx; const dy = uy - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
      if (drag.moved) drag.g.setAttribute('transform', `translate(${drag.ox * S + dx},${drag.oy * S + dy})`);
    };
    root.onpointerup = (e) => {
      if (!drag) return;
      const { i, moved, sx, sy, ox, oy } = drag; drag = null;
      const pc = d.pieces[i];
      sel = i; msg = '';
      if (moved) {
        const [ux, uy] = toUnits(e);
        const w = Math.max(...pc.tris.map((t) => t[0])) + 1; const h = Math.max(...pc.tris.map((t) => t[1])) + 1;
        pc.ox = Math.max(0, Math.min(COLS - w, ox + Math.round((ux - sx) / S)));
        pc.oy = Math.max(0, Math.min(ROWS - h, oy + Math.round((uy - sy) / S)));
      } else {
        pc.tris = rotate(pc.tris);
        const w = Math.max(...pc.tris.map((t) => t[0])) + 1; const h = Math.max(...pc.tris.map((t) => t[1])) + 1;
        pc.ox = Math.min(pc.ox, COLS - w); pc.oy = Math.min(pc.oy, ROWS - h);
      }
      commit();
    };
    root.onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const act = b.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (done()) return;
      if (act === 'flip' && sel >= 0) { const pc = d.pieces[sel]; pc.tris = flip(pc.tris); return commit(); }
      if (act === 'submit') {
        const err = judge(d.pieces);
        if (err) { msg = err; ok = false; return draw(); }
        if (d.set >= d.sets) { d.solved = true; msg = ''; commit(); return setTimeout(() => ctx.finish({ ask: false }), 1400); }
        d.set++; d.pieces = withSeed(d.daily && `symmetry-${d.daily}-${d.level}-${d.set}`, () => newSet(d.level)); sel = -1;
        msg = '대칭 완성! 다음 세트예요'; ok = true; return commit();
      }
      if (act === 'giveup') { if (!confirm('포기할까요?')) return; d.gaveUp = true; commit(); return ctx.finish({ ask: false }); }
    };
    draw();
  },
};
