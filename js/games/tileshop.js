// 타일 공방: 가운데 진열대에서 같은 색 타일을 몽땅 가져와 줄을 채우고, 라운드 끝에 벽에 붙여 점수를 얻는 2~4인 게임 (아줄과 비슷한 방식)
//  진열대 2n+1개에 4장씩. 한 진열대(또는 가운데)에서 한 색을 전부 가져오고, 진열대에 남은 타일은 가운데로
//  가져온 타일은 준비 줄(1~5칸) 하나에 넣음. 다른 색이 있거나 그 줄의 벽에 이미 그 색이 있으면 안 됨. 넘친 타일은 바닥 줄(감점)
//  가운데에서 처음 가져가는 사람은 선 표시도 가져가 바닥 줄에 놓고 다음 라운드 선이 됨
//  라운드 끝: 꽉 찬 줄에서 1장을 벽으로 옮기고 가로·세로로 이어진 타일 수만큼 점수. 바닥 줄 감점 −1 −1 −2 −2 −2 −3 −3
//  벽 가로줄 하나가 완성되면 그 라운드 뒤 끝. 보너스: 가로줄 +2, 세로줄 +7, 한 색 5장 +10
// session.data = { n, bag:[색], lid:[색], fac:[[색]], center:[색], marker:bool, boards:[{ lines:[[색,수]], wall:[25 bool], floor:[색|'F'], score }], turn, first, round, log, done }
import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES } from './cpu.js?v=202612200235';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const TILES = [
  { name: '파랑', col: '#2f6fd6', mark: '◆' },
  { name: '노랑', col: '#e6b31e', mark: '●' },
  { name: '빨강', col: '#d0412e', mark: '▲' },
  { name: '먹색', col: '#2b2f36', mark: '■' },
  { name: '하늘', col: '#62c1d8', mark: '✚' },
];
const FLOOR = [-1, -1, -2, -2, -2, -3, -3];
export const wallColor = (r, c) => (c - r + 5) % 5;
export const wallCol = (r, color) => (color + r) % 5;

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const fillFactories = (d) => {
  d.fac = Array.from({ length: 2 * d.n + 1 }, () => {
    const f = [];
    for (let k = 0; k < 4; k++) {
      if (!d.bag.length) { d.bag = shuffle(d.lid); d.lid = []; }
      if (!d.bag.length) break;
      f.push(d.bag.pop());
    }
    return f;
  });
  d.center = []; d.marker = true;
};

export const canLine = (b, r, color) => {
  const [lc, cnt] = b.lines[r];
  if (cnt >= r + 1) return false;
  if (cnt && lc !== color) return false;
  return !b.wall[r * 5 + wallCol(r, color)];
};
// 벽에 붙였을 때 얻는 점수
export const placeScore = (wall, r, c) => {
  const at = (y, x) => y >= 0 && x >= 0 && y < 5 && x < 5 && wall[y * 5 + x];
  let h = 0; for (let x = c - 1; at(r, x); x--) h++; for (let x = c + 1; at(r, x); x++) h++;
  let v = 0; for (let y = r - 1; at(y, c); y--) v++; for (let y = r + 1; at(y, c); y++) v++;
  if (!h && !v) return 1;
  return (h ? h + 1 : 0) + (v ? v + 1 : 0);
};
const floorPenalty = (floor) => floor.slice(0, 7).reduce((a, _, i) => a + FLOOR[i], 0);

export default {
  id: 'tileshop',
  name: '타일 공방',
  like: '아줄',
  guide: {
    players: '2~4명 (1명이면 컴퓨터와)', time: '20~40분',
    intro: '가운데 진열대에서 같은 색 타일을 한꺼번에 가져와 내 준비 줄을 채우고, 라운드가 끝날 때 벽에 붙여 점수를 얻는 게임이에요.',
    rules: [
      '진열대(2명 5개, 3명 7개, 4명 9개)에 타일이 4장씩 놓여요.',
      '내 차례에는 진열대 하나나 가운데에서 한 색을 골라 그 색을 전부 가져와요. 진열대에 남은 다른 색은 가운데로 밀려나요.',
      '가운데에서 처음 가져가는 사람은 선 표시(1)도 함께 가져가 바닥 줄에 놓아요. 대신 다음 라운드를 먼저 해요.',
      '가져온 타일은 준비 줄(위에서부터 1~5칸) 중 한 줄에 몰아 넣어요. 그 줄에 다른 색이 있거나, 그 줄 벽 칸에 이미 그 색이 붙어 있으면 넣을 수 없어요. 넘친 타일은 바닥 줄로 떨어져요.',
      '진열대와 가운데가 모두 비면 라운드 끝. 꽉 찬 준비 줄은 1장을 같은 줄 벽의 그 색 칸으로 옮기고 나머지는 버려요. 덜 찬 줄은 그대로 남아요.',
      '누군가 벽 가로줄 하나를 완성하면 그 라운드를 마치고 게임이 끝나요.',
    ],
    scoring: [
      '벽에 붙일 때: 혼자면 1점, 가로로 이어진 타일 수 + 세로로 이어진 타일 수(둘 다 이어지면 둘을 더해요).',
      '바닥 줄 감점: −1, −1, −2, −2, −2, −3, −3 (7칸이 넘으면 감점 없이 버려요). 점수는 0 밑으로 내려가지 않아요.',
      '끝날 때 보너스: 완성한 가로줄 +2, 세로줄 +7, 한 색 5장을 모두 붙이면 +10.',
    ],
    tips: [
      '아래쪽 긴 줄은 일찍 시작해야 채울 수 있어요.',
      '벽 가운데 쪽에 붙이면 이웃과 이어져 점수가 커져요.',
      '남이 꼭 필요한 색을 일부러 가져가거나, 가운데에 잔뜩 쌓이게 만들어 바닥으로 떨어지게 할 수도 있어요.',
    ],
  },
  minPlayers: 1,
  maxPlayers: 4,
  pickHint: '2~4명을 고르세요. 1명만 고르면 컴퓨터와 해요.',
  settingsFields: [
    { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count }) => count === 1, options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
  ],
  preparePlayers(ps) { return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps; },
  roundLabel: '게임',

  initData(players) {
    const n = Math.min(4, Math.max(2, players.length));
    const d = {
      n, bag: shuffle(Array.from({ length: 100 }, (_, i) => i % 5)), lid: [], fac: [], center: [], marker: true,
      boards: Array.from({ length: n }, () => ({ lines: Array.from({ length: 5 }, () => [-1, 0]), wall: Array(25).fill(false), floor: [], score: 0 })),
      turn: 0, first: 0, round: 1, log: [], done: false,
    };
    fillFactories(d);
    return d;
  },
  computeTotals(session) { const d = session.data; return session.players.map((_, i) => (i < d.n ? d.boards[i].score : 0)); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const level = levelOf(session);
    let pick = null; // { src: 진열대 번호 | 'c', color }
    let busy = false;
    let msg = '';
    let view = null; // 보고 있는 판 (null = 현재 차례)
    const over = () => d.done || session.status === 'finished';
    const human = () => !over() && !busy && !isCpu(players[d.turn]);
    const nm = (k) => esc(players[k].name);

    const take = (s, src, color, row) => {
      const b = d.boards[s];
      let got;
      if (src === 'c') {
        got = d.center.filter((c) => c === color).length;
        d.center = d.center.filter((c) => c !== color);
        if (d.marker) { d.marker = false; b.floor.push('F'); d.first = s; }
      } else {
        const f = d.fac[src];
        got = f.filter((c) => c === color).length;
        d.center.push(...f.filter((c) => c !== color));
        d.fac[src] = [];
      }
      let left = got;
      if (row >= 0) {
        const room = row + 1 - b.lines[row][1];
        const put = Math.min(room, left);
        b.lines[row] = [color, b.lines[row][1] + put];
        left -= put;
      }
      for (let k = 0; k < left; k++) { if (b.floor.length < 7) b.floor.push(color); else d.lid.push(color); }
      d.log.push(`${players[s].name}: ${TILES[color].name} ${got}장 → ${row >= 0 ? `${row + 1}번 줄` : '바닥'}${left && row >= 0 ? ` (넘친 ${left}장 바닥)` : ''}`);
      msg = d.log[d.log.length - 1];
    };

    const endRound = () => {
      const parts = [];
      for (let s = 0; s < d.n; s++) {
        const b = d.boards[s]; let gain = 0;
        for (let r = 0; r < 5; r++) {
          const [color, cnt] = b.lines[r];
          if (cnt === r + 1) {
            const c = wallCol(r, color);
            b.wall[r * 5 + c] = true;
            gain += placeScore(b.wall, r, c);
            for (let k = 0; k < r; k++) d.lid.push(color);
            b.lines[r] = [-1, 0];
          }
        }
        const pen = floorPenalty(b.floor);
        for (const t of b.floor) if (t !== 'F') d.lid.push(t);
        b.floor = [];
        b.score = Math.max(0, b.score + gain + pen);
        parts.push(`${players[s].name} +${gain}${pen ? ` ${pen}` : ''}`);
      }
      d.log.push(`${d.round}라운드 끝: ${parts.join(' · ')}`);
      msg = d.log[d.log.length - 1];
      const finished = d.boards.some((b) => [0, 1, 2, 3, 4].some((r) => [0, 1, 2, 3, 4].every((c) => b.wall[r * 5 + c])));
      if (finished) {
        const bon = [];
        for (let s = 0; s < d.n; s++) {
          const b = d.boards[s]; let add = 0;
          for (let r = 0; r < 5; r++) if ([0, 1, 2, 3, 4].every((c) => b.wall[r * 5 + c])) add += 2;
          for (let c = 0; c < 5; c++) if ([0, 1, 2, 3, 4].every((r) => b.wall[r * 5 + c])) add += 7;
          for (let col = 0; col < 5; col++) if ([0, 1, 2, 3, 4].every((r) => b.wall[r * 5 + wallCol(r, col)])) add += 10;
          b.score += add; bon.push(`${players[s].name} +${add}`);
        }
        d.log.push(`보너스: ${bon.join(' · ')}`);
        d.done = true; return;
      }
      d.round++; d.turn = d.first; fillFactories(d);
    };
    const afterTake = () => {
      if (d.fac.every((f) => !f.length) && !d.center.length) endRound();
      else d.turn = (d.turn + 1) % d.n;
      pick = null; view = null;
    };

    // 가능한 모든 수
    const allMoves = (s) => {
      const out = [];
      const srcs = d.fac.map((f, i) => [i, f]).filter(([, f]) => f.length);
      if (d.center.length) srcs.push(['c', d.center]);
      for (const [src, tiles] of srcs) for (const color of new Set(tiles)) {
        const cnt = tiles.filter((c) => c === color).length;
        for (let r = 0; r < 5; r++) if (canLine(d.boards[s], r, color)) out.push({ src, color, row: r, cnt });
        out.push({ src, color, row: -1, cnt });
      }
      return out;
    };
    const cpuPick = (s) => {
      const b = d.boards[s];
      const moves = allMoves(s);
      let best = null; let bestV = -Infinity;
      for (const m of moves) {
        let v = 0;
        let spill = m.cnt;
        if (m.row >= 0) {
          const room = m.row + 1 - b.lines[m.row][1];
          const put = Math.min(room, m.cnt); spill = m.cnt - put;
          v += put * 1.2;
          if (put === room) { // 줄 완성
            const w = [...b.wall]; const c = wallCol(m.row, m.color); w[m.row * 5 + c] = true;
            v += placeScore(w, m.row, c) * 1.5 + 2;
          } else v -= (room - put) * 0.3 * (d.round > 3 ? 1.5 : 1);
        } else v -= 3;
        const fl = b.floor.length;
        for (let k = 0; k < spill; k++) v += (FLOOR[fl + k] ?? 0) * 1.3;
        if (m.src === 'c' && d.marker) v -= level ? 0.8 : 0;
        if (level === 2) {
          // 남는 타일이 가운데로 가면 다음 사람에게 좋은지(대충): 남는 장수 많으면 약간 손해
          if (m.src !== 'c') v -= (d.fac[m.src].length - m.cnt) * 0.15;
        }
        if (level === 0) v += Math.random() * 3;
        v += Math.random() * 0.2;
        if (v > bestV) { bestV = v; best = m; }
      }
      return best;
    };

    const commit = () => {
      ctx.save(); draw();
      if (over()) { if (session.status !== 'finished') setTimeout(() => ctx.finish({ ask: false }), 1800); return; }
      maybeCpu();
    };
    const maybeCpu = () => {
      if (over() || busy || !isCpu(players[d.turn])) return;
      busy = true; draw();
      setTimeout(() => {
        if (!root.isConnected) return;
        busy = false;
        const s = d.turn;
        const m = cpuPick(s);
        take(s, m.src, m.color, m.row); afterTake();
        commit();
      }, 700 + Math.random() * 400);
    };

    const tile = (c, extra = '') => (c === 'F' ? `<span class="ts-tile first ${extra}">1</span>` : `<span class="ts-tile ${extra}" style="--tc:${TILES[c].col}">${TILES[c].mark}</span>`);
    const srcHtml = (src, tiles, h) => {
      const groups = [...new Set(tiles)].sort();
      return groups.map((color) => {
        const cnt = tiles.filter((c) => c === color).length;
        const on = pick && pick.src === src && pick.color === color;
        return `<button class="ts-grp ${on ? 'on' : ''}" data-src="${src}" data-color="${color}" ${h ? '' : 'disabled'}>${Array(cnt).fill(0).map(() => tile(color)).join('')}</button>`;
      }).join('');
    };
    const boardHtml = (s, big) => {
      const b = d.boards[s];
      const h = big && human() && s === d.turn;
      const okRows = h && pick ? [0, 1, 2, 3, 4].filter((r) => canLine(b, r, pick.color)) : [];
      return `<div class="ts-board ${big ? 'big' : 'small'}">
        <div class="ts-bhead"><b>${nm(s)}</b> <span class="muted">${b.score}점</span></div>
        <div class="ts-rows">${[0, 1, 2, 3, 4].map((r) => {
          const [color, cnt] = b.lines[r];
          const line = `<button class="ts-line ${okRows.includes(r) ? 'ok' : ''}" data-row="${r}" ${okRows.includes(r) ? '' : 'disabled'}>${Array.from({ length: r + 1 }, (_, k) => (k >= r + 1 - cnt ? tile(color) : '<span class="ts-slot"></span>')).join('')}</button>`;
          const wall = `<div class="ts-wallrow">${[0, 1, 2, 3, 4].map((c) => { const wc = wallColor(r, c); return b.wall[r * 5 + c] ? tile(wc) : `<span class="ts-ghost" style="--tc:${TILES[wc].col}">${TILES[wc].mark}</span>`; }).join('')}</div>`;
          return `<div class="ts-row">${line}<span class="ts-arrow">›</span>${wall}</div>`;
        }).join('')}</div>
        <button class="ts-floor ${h && pick ? 'ok' : ''}" data-row="-1" ${h && pick ? '' : 'disabled'}>${FLOOR.map((p, i) => `<span class="ts-fslot">${b.floor[i] != null ? tile(b.floor[i]) : ''}<small>${p}</small></span>`).join('')}</button>
      </div>`;
    };

    const draw = () => {
      const s = d.turn;
      const h = human();
      const firstHuman = players.findIndex((p) => !isCpu(p));
      const shown = view ?? (isCpu(players[s]) && firstHuman >= 0 ? firstHuman : s);
      const ranking = [...Array(d.n).keys()].sort((a, b) => d.boards[b].score - d.boards[a].score);
      root.innerHTML = `<section class="card ts-wrap">
        <div class="chess-status ${over() ? 'done' : ''}">${over() ? `끝! ${ranking.map((k) => `${nm(k)} ${d.boards[k].score}점`).join(' · ')}` : `${d.round}라운드 · ${nm(s)} 차례${busy ? ' (생각 중…)' : ''}`}${players.some(isCpu) ? ` <small class="muted">· 컴퓨터 ${LEVEL_NAMES[level]}</small>` : ''}</div>
        <div class="ts-layout">
          <div class="ts-market">
            <div class="ts-facs">${d.fac.map((f, i) => `<div class="ts-fac ${f.length ? '' : 'empty'}">${srcHtml(i, f, h)}</div>`).join('')}</div>
            <div class="ts-center"><small class="muted">가운데</small>${d.marker ? tile('F') : ''}${srcHtml('c', d.center, h)}${!d.center.length && !d.marker ? '<small class="muted">비어 있음</small>' : ''}</div>
            ${h ? `<p class="center muted ts-help">${pick ? `${TILES[pick.color].name} 타일을 넣을 줄(초록)이나 바닥 줄을 누르세요` : '가져올 색 묶음을 누르세요'}</p>` : ''}
          </div>
          <div class="ts-me">${boardHtml(shown, true)}
            <div class="ts-tabs">${[...Array(d.n).keys()].map((k) => `<button class="pill ${k === shown ? 'on' : ''}" data-view="${k}">${nm(k)} ${d.boards[k].score}</button>`).join('')}</div>
          </div>
        </div>
        <p class="quiz-msg ok">${esc(msg)}</p>
        ${d.log.length ? `<details class="eq-past"><summary class="muted">기록 ${d.log.length}</summary><ol class="nt-log">${d.log.slice(-14).map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>` : ''}
        ${over() && session.status !== 'finished' ? '<button class="btn primary block" data-act="finish">전적에 기록</button>' : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.act === 'finish') return ctx.finish({ ask: false });
      if (b.dataset.view != null) { const k = Number(b.dataset.view); view = k === d.turn ? null : k; return draw(); }
      if (!human()) return;
      const s = d.turn;
      if (b.dataset.src != null) {
        const src = b.dataset.src === 'c' ? 'c' : Number(b.dataset.src);
        const color = Number(b.dataset.color);
        pick = pick && pick.src === src && pick.color === color ? null : { src, color };
        view = null; msg = ''; return draw();
      }
      if (b.dataset.row != null && pick) {
        const r = Number(b.dataset.row);
        if (r >= 0 && !canLine(d.boards[s], r, pick.color)) return;
        take(s, pick.src, pick.color, r); afterTake();
        return commit();
      }
    };
    draw();
    maybeCpu();
  },
};
