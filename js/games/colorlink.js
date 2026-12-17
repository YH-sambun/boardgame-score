// 컬러 링크: 14색 말(A~N, 색마다 2개)을 두 사람이 번갈아 놓으며, 모든 색 짝이 이어질 수 있게 지켜야 하는 2인 두뇌 게임
//  선은 처음에 1개만, 그다음부터 번갈아 서로 다른 색 2개씩 놓음 (이미 놓인 색의 짝이어도, 새 색이어도 됨)
//  같은 색 두 말은 상하좌우로, 다른 말·벽을 지나지 않고, 다른 경로와 겹치지 않는 6칸 이상(양끝 포함) 경로로 이을 수 있어야 함
//  내 차례에 더는 이을 수 없다고 생각하면 「불가능」 선언 → 직전에 놓은 사람이 빠진 짝을 놓고 모든 색의 경로를 그려 증명(3분)
//  증명 성공이면 직전에 놓은 사람 +1, 실패·포기면 선언한 사람 +1. 단판 또는 5판 3선승 (진 사람이 다음 판 선)
// session.data = { best, round, wins:[0,0], first, board:{ w, h, walls }, pieces:{ 칸: 색 }, turn, placed, phase:'place'|'prove', declarer, prover, paths:{ 칸: 색 }, proofStart, log, done }
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const COLORS = ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#2e7d32', '#00acc1', '#1e88e5', '#3949ab', '#8e24aa', '#d81b60', '#6d4c41', '#9e9e9e', '#f48fb1', '#80deea'];
const LETTER = 'ABCDEFGHIJKLMN';
const MIN_LEN = 6;
const PROOF_MS = 180000;
// 판 모양 (# 벽). 판마다 무작위로 돌리거나 뒤집음
const BOARDS = [
  ['.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  ['........', '........', '........', '...##...', '...##...', '........', '........', '........'],
  ['........', '........', '..#.....', '..#.....', '.....#..', '.....#..', '........', '........'],
  ['#........', '.........', '.........', '....#....', '....#....', '....#....', '.........', '.........', '........#'],
  ['.........', '.#.......', '..#......', '...#.....', '.........', '.....#...', '......#..', '.......#.', '.........'],
];
function makeBoard() {
  let g = BOARDS[Math.floor(Math.random() * BOARDS.length)].map((r) => r.split(''));
  const rot = Math.floor(Math.random() * 4);
  for (let k = 0; k < rot; k++) g = g[0].map((_, x) => g.map((r) => r[x]).reverse());
  if (Math.random() < 0.5) g = g.map((r) => r.slice().reverse());
  const h = g.length; const w = g[0].length;
  const walls = []; g.forEach((r, y) => r.forEach((c, x) => { if (c === '#') walls.push(y * w + x); }));
  return { w, h, walls };
}
const nbrs = (b, i) => { const x = i % b.w; const y = Math.floor(i / b.w); return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].filter(([a, c]) => a >= 0 && a < b.w && c >= 0 && c < b.h).map(([a, c]) => c * b.w + a); };

// 칸 모음 all 을 한 번씩 모두 지나 a 에서 z 로 가는 길이 있는지 (작은 판이라 되돌아가기로 충분)
function walkAll(b, all, a, z) {
  const seen = new Set([a]); let nodes = 0;
  const rec = (i) => {
    if (++nodes > 300000) return false;
    if (seen.size === all.size) return i === z;
    for (const j of nbrs(b, i)) {
      if (!all.has(j) || seen.has(j) || (j === z && seen.size + 1 < all.size)) continue;
      seen.add(j); if (rec(j)) return true; seen.delete(j);
    }
    return false;
  };
  return rec(a);
}
// 증명 확인: 놓인 색마다 짝이 있고, 경로 칸 + 양끝이 하나의 갈래 없는 길이며 6칸 이상
export function checkProof(b, pieces, paths) {
  const byColor = {};
  Object.entries(pieces).forEach(([i, c]) => { (byColor[c] ||= { ends: [], cells: [] }).ends.push(Number(i)); });
  Object.entries(paths).forEach(([i, c]) => { (byColor[c] ||= { ends: [], cells: [] }).cells.push(Number(i)); });
  for (const [c, { ends, cells }] of Object.entries(byColor)) {
    const name = LETTER[c];
    if (ends.length < 2) return `${name} 색 짝이 아직 없어요`;
    const all = new Set([...ends, ...cells]);
    if (all.size < MIN_LEN) return `${name} 색 경로가 ${MIN_LEN}칸보다 짧아요 (양끝 포함 ${all.size}칸)`;
    const seen = new Set([ends[0]]); const q = [ends[0]];
    while (q.length) { const i = q.pop(); nbrs(b, i).forEach((j) => { if (all.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } }); }
    if (seen.size !== all.size) return `${name} 색 경로가 끊겨 있어요`;
    // 칠한 칸을 모두 한 번씩 지나 한쪽 끝에서 다른 끝으로 가는 한 줄 길이 있어야 함 (경로가 자기 옆을 스쳐도 됨)
    if (!walkAll(b, all, ends[0], ends[1])) return `${name} 색 경로가 갈래 없이 한 줄로 이어지지 않았어요`;
  }
  return '';
}

export default {
  id: 'colorlink',
  name: '컬러 링크',
  guide: {
    players: '2명', time: '10~30분',
    intro: '14가지 색 말을 두 사람이 번갈아 놓아요. 같은 색 두 말이 언제나 서로 이어질 수 있어야 해요. 상대가 더는 못 잇는 판을 만들거나, 상대의 「불가능」을 증명으로 뒤집으면 이겨요.',
    rules: [
      '격자 판에 14색 말(A~N, 색마다 2개, 모두 28개)을 두 사람이 함께 써요. 검은 칸은 벽이라 놓을 수도 지나갈 수도 없어요.',
      '선은 처음에 1개만 놓아요. 그다음부터 번갈아 서로 다른 색 2개씩 놓아요. 이미 판에 있는 색의 짝이어도, 새 색이어도 돼요.',
      `같은 색 두 말은 상하좌우로, 다른 말을 지나지 않고, 다른 경로와 겹치거나 교차하지 않는 ${MIN_LEN}칸 이상(양끝 포함) 경로로 이을 수 있어야 해요. 하나만 놓인 색도 짝을 놓고 이을 자리가 있어야 해요.`,
      '놓을 때 경로를 그릴 필요는 없어요.',
      '자기 차례에 더는 다 이을 수 없다고 생각하면 놓는 대신 「불가능」을 선언해요. 그러면 직전에 놓은 사람이 빠진 짝을 놓고 모든 색의 경로를 그려 증명해요(3분).',
      '증명에 성공하면 직전에 놓은 사람이 1점, 실패하거나 포기하면 선언한 사람이 1점이에요.',
      '단판이나 5판 3선승으로 해요. 판에서 진 사람이 다음 판의 선이 되고, 판마다 다른 보드를 써요.',
    ],
    scoring: ['이긴 판 수가 점수예요. 5판 3선승이면 3점을 먼저 낸 사람이 이겨요.'],
    tips: [
      '말을 가장자리에 붙여 두면 경로가 지나갈 길을 막아 상대를 곤란하게 할 수 있어요.',
      '일부러 못 잇는 판을 만들 수도 있지만, 다음 사람이 불가능을 선언하면 내가 증명해야 해요.',
      `같은 색 두 말이 너무 가까우면 ${MIN_LEN}칸을 채우려고 돌아가야 해서 자리를 많이 차지해요.`,
    ],
  },
  minPlayers: 2,
  maxPlayers: 2,
  pickHint: '두 사람을 고르세요. 먼저 고른 사람이 첫 판의 선이에요.',
  settingsFields: [
    { key: 'best', label: '판 수', default: 1, options: [{ value: 1, label: '단판' }, { value: 5, label: '5판 3선승' }] },
  ],
  roundLabel: '판',

  initData(players, settings) {
    const best = Number(settings?.best) === 5 ? 5 : 1;
    return { best, round: 1, wins: [0, 0], first: 0, board: makeBoard(), pieces: {}, turn: 0, phase: 'place', declarer: -1, prover: -1, paths: {}, proofStart: 0, log: [], done: false, turnStartCount: 0 };
  },
  computeTotals(session) { return session.data.wins.slice(); },
  incompleteCount(session) { return session.data.done ? 0 : 1; },

  renderPlay(root, session, ctx) {
    const d = session.data;
    const players = session.players;
    const over = () => d.done || session.status === 'finished';
    let color = -1; let msg = ''; let ok = false;
    // 이번 차례에 놓아야 할 개수: 판의 첫 수는 1개, 그 뒤로 2개 (남은 말이 모자라면 남은 만큼)
    const quota = () => Math.min(d.turnStartCount === 0 ? 1 : 2, placedThisTurn().length + left());
    const counts = () => { const c = Array(14).fill(0); Object.values(d.pieces).forEach((v) => c[v]++); return c; };
    const left = () => 28 - Object.keys(d.pieces).length;
    const placedThisTurn = () => d.thisTurn || [];

    const tick = setInterval(() => {
      if (!root.isConnected) { clearInterval(tick); return; }
      if (d.phase !== 'prove' || over()) return;
      const el = root.querySelector('#cl-time');
      const rest = PROOF_MS - (Date.now() - d.proofStart);
      if (el) el.textContent = fmt(rest);
      if (rest <= 0) endRound(d.declarer, '증명 시간이 끝났어요');
    }, 500);

    const endRound = (winner, why) => {
      d.wins[winner]++;
      d.log.push(`${d.round}판: ${players[winner].name} 승 (${why})`);
      const target = Math.ceil(d.best / 2);
      if (d.wins[winner] >= target || d.round >= d.best) { d.done = true; d.phase = 'end'; msg = `${players[winner].name}님이 이 판을 이겼어요 (${why})`; ok = true; ctx.save(); draw(); return setTimeout(() => ctx.finish({ ask: false }), 1200); }
      const loser = 1 - winner;
      Object.assign(d, { round: d.round + 1, first: loser, board: makeBoard(), pieces: {}, paths: {}, turn: loser, thisTurn: [], phase: 'place', declarer: -1, prover: -1, turnStartCount: 0 });
      msg = `${players[winner].name}님이 이겼어요 (${why}). 다음 판은 ${players[loser].name}님이 선이에요`; ok = true; color = -1;
      ctx.save(); draw();
    };

    const draw = () => {
      const b = d.board; const walls = new Set(b.walls);
      const cnt = counts();
      const proving = d.phase === 'prove';
      const cells = Array.from({ length: b.w * b.h }, (_, i) => {
        if (walls.has(i)) return '<div class="cl-c wall"></div>';
        const pc = d.pieces[i]; const pa = d.paths[i];
        if (pc != null) return `<button class="cl-c pc ${placedThisTurn().includes(i) ? 'new' : ''}" data-i="${i}" style="--c:${COLORS[pc]}"><b>${LETTER[pc]}</b></button>`;
        if (pa != null) return `<button class="cl-c path" data-i="${i}" style="--c:${COLORS[pa]}"></button>`;
        return `<button class="cl-c" data-i="${i}"></button>`;
      }).join('');
      const palette = COLORS.map((c, k) => {
        const disabled = proving ? cnt[k] === 0 : cnt[k] >= 2 || placedThisTurn().some((i) => d.pieces[i] === k);
        return `<button class="cl-pal ${color === k ? 'on' : ''}" data-color="${k}" style="--c:${c}" ${disabled ? 'disabled' : ''}><b>${LETTER[k]}</b><small>${proving ? '' : 2 - cnt[k]}</small></button>`;
      }).join('');
      let status; let actions = '';
      if (over()) status = `끝! ${players[d.wins[0] > d.wins[1] ? 0 : 1].name} 승리 (${d.wins[0]} : ${d.wins[1]})`;
      else if (proving) {
        status = `${esc(players[d.declarer].name)}님이 불가능을 선언했어요. <b>${esc(players[d.prover].name)}</b>님이 증명하세요 · <span id="cl-time">${fmt(PROOF_MS - (Date.now() - d.proofStart))}</span>`;
        actions = '<button class="btn primary small" data-act="prove">증명 완료</button><button class="btn small" data-act="clearpath">경로 모두 지우기</button><button class="btn small ghost" data-act="concede">포기</button>';
      } else {
        const q = quota();
        status = `<b>${esc(players[d.turn].name)}</b>님 차례 · ${q}개 놓기 (${placedThisTurn().length}/${q})`;
        actions = `<button class="btn small" data-act="undo" ${placedThisTurn().length ? '' : 'disabled'}>무르기</button>
          <button class="btn primary small" data-act="end" ${placedThisTurn().length >= q && q > 0 ? '' : 'disabled'}>차례 마치기</button>
          ${d.turnStartCount > 0 && !placedThisTurn().length ? '<button class="btn small danger" data-act="declare">불가능 선언</button>' : ''}`;
      }
      root.innerHTML = `<section class="card cl-card">
        <div class="quiz-head"><b>${d.best > 1 ? `${d.round}판 · 3선승` : '단판'}</b><span class="muted">${players.map((p, i) => `${esc(p.name)} ${d.wins[i]}`).join(' : ')} · 남은 말 ${left()}</span></div>
        <div class="chess-status ${over() ? 'done' : ''}">${status}</div>
        <div class="cl-board" style="--w:${b.w}">${cells}</div>
        ${over() ? '' : `<div class="cl-pals">${palette}</div>
        <p class="muted center cl-help">${proving ? '색을 고르고 빈 칸을 누르면 경로(또는 빠진 짝 말)가 칠해져요. 다시 누르면 지워져요' : '색을 고르고 빈 칸을 누르세요'}</p>`}
        <p class="quiz-msg ${ok ? 'ok' : 'no'}">${esc(msg)}</p>
        <div class="chess-actions">${over() ? (session.status !== 'finished' ? '<button class="btn primary small" data-act="finish">전적에 기록</button>' : '') : actions}</div>
        ${d.log.length ? `<ul class="ta-log">${d.log.slice().reverse().map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
      </section>`;
    };

    root.onclick = (e) => {
      const btn = e.target.closest('button'); if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'finish') return ctx.finish({ ask: false });
      if (over()) return;
      if (btn.dataset.color != null) { color = Number(btn.dataset.color); msg = ''; return draw(); }
      const b = d.board;
      if (btn.dataset.i != null) {
        const i = Number(btn.dataset.i);
        if (d.phase === 'prove') {
          const cnt = counts();
          if (d.pieces[i] != null) { if (d.provePieces?.includes(i)) { delete d.pieces[i]; d.provePieces = d.provePieces.filter((x) => x !== i); ctx.save(); } return draw(); }
          if (d.paths[i] != null) { delete d.paths[i]; ctx.save(); return draw(); }
          if (color < 0) { msg = '먼저 색을 고르세요'; ok = false; return draw(); }
          if (cnt[color] === 0) { msg = '판에 없는 색은 이을 필요가 없어요'; ok = false; return draw(); }
          if (cnt[color] === 1) { d.pieces[i] = color; (d.provePieces ||= []).push(i); msg = `${LETTER[color]} 색 짝을 놓았어요`; ok = true; ctx.save(); return draw(); }
          d.paths[i] = color; msg = ''; ctx.save(); return draw();
        }
        if (d.pieces[i] != null) return;
        if (color < 0) { msg = '먼저 색을 고르세요'; ok = false; return draw(); }
        const cnt = counts();
        if (cnt[color] >= 2) { msg = '그 색은 다 놓았어요'; ok = false; return draw(); }
        if (placedThisTurn().some((j) => d.pieces[j] === color)) { msg = '한 차례에 놓는 두 개는 서로 다른 색이어야 해요'; ok = false; return draw(); }
        if (placedThisTurn().length >= quota()) { msg = '이번 차례에 놓을 개수를 다 놓았어요. 「차례 마치기」를 누르세요'; ok = false; return draw(); }
        d.pieces[i] = color; (d.thisTurn ||= []).push(i); msg = ''; color = -1;
        ctx.save(); return draw();
      }
      if (act === 'undo' && d.phase === 'place') { const i = (d.thisTurn || []).pop(); if (i != null) delete d.pieces[i]; ctx.save(); return draw(); }
      if (act === 'end' && d.phase === 'place') {
        d.lastPlacer = d.turn; d.thisTurn = []; d.turnStartCount++; d.turn = 1 - d.turn; msg = ''; color = -1;
        if (left() === 0) msg = '말을 모두 놓았어요. 다 이을 수 있는지 보고, 못 잇겠다면 불가능을 선언하세요';
        ctx.save(); return draw();
      }
      if (act === 'declare' && d.phase === 'place') {
        if (!confirm(`${players[d.turn].name}님, 더는 다 이을 수 없다고 선언할까요?`)) return;
        Object.assign(d, { phase: 'prove', declarer: d.turn, prover: 1 - d.turn, paths: {}, provePieces: [], proofStart: Date.now() });
        msg = ''; color = -1; ctx.save(); return draw();
      }
      if (act === 'clearpath' && d.phase === 'prove') { d.paths = {}; ctx.save(); return draw(); }
      if (act === 'prove' && d.phase === 'prove') {
        const err = checkProof(b, d.pieces, d.paths);
        if (err) { msg = err; ok = false; return draw(); }
        return endRound(d.prover, '증명 성공');
      }
      if (act === 'concede' && d.phase === 'prove') { if (!confirm('증명을 포기할까요?')) return; return endRound(d.declarer, '증명 포기'); }
    };
    draw();
  },
};
