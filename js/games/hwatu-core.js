// 화투 공통 엔진 (맞고 2인 · 고스톱 3인, 4~5인은 광팔기)
//  카드: 1~12월 4장씩 48장 + 보너스 피 2장(쌍피·쓰리피, 설정으로 끔)
//  그림: img/cards/hwatu.webp (64px 도트 8열, tools/art/hwatu.json 순서. 구글 이미지 생성으로 앱 그림체에 맞춰 그림)
//  차례: 손패 1장을 내고(같은 달이 바닥에 있으면 짝), 더미에서 1장을 뒤집어 다시 짝을 맞춤
//   - 쪽: 낸 패가 짝이 없었는데 뒤집은 패가 그 패와 짝 → 2장 먹고 피 1장씩 뺏음
//   - 뻑: 낸 패로 1장과 짝을 맞췄는데 뒤집은 패도 같은 달 → 3장 모두 바닥에 둠. 나중에 4번째로 먹으면 피 1장(자기 뻑이면 2장)씩 뺏음
//   - 따닥: 바닥 2장 중 1장과 짝을 맞췄는데 뒤집은 패도 같은 달 → 4장 다 먹고 피 1장씩 뺏음
//   - 쓸: 먹고 나서 바닥이 비면 피 1장씩 뺏음
//   - 흔들기: 손에 같은 달 3장(바닥에 그 달 없음)을 보여 주고 냄 → 점수 ×2
//   - 폭탄: 손에 같은 달 3장 + 바닥에 1장 → 3장을 한꺼번에 내 4장을 먹음. ×2, 피 1장씩 뺏고, 손패가 2장 줄어 그만큼 '뒤집기만' 하는 차례가 생김
//  점수: 광 3장 3점(비광 끼면 2점)·4장 4점·5장 15점 / 열끗 5장 1점부터 1장마다 +1, 고도리(2·4·8월 새) 5점 / 띠 5장 1점부터 +1, 홍단·청단·초단 각 3점 / 피 10장 1점부터 +1 (쌍피 2장 몫)
//   9월 국진(술잔)은 열끗과 쌍피 중 점수가 높은 쪽으로 자동 계산
//  나기: 맞고 7점 / 고스톱 3점 이상이 되면 고(더 하기)·스톱(끝내기). 고 뒤에는 점수가 더 올라야 다시 부를 수 있음
//  배수: 1고 +1점, 2고 +2점, 3고부터 ×2씩 / 흔들기·폭탄 ×2 / 멍따(열끗 7장 이상) ×2 / 피박·광박 ×2 / 고박(고한 사람이 짐): 맞고 ×2, 고스톱은 고한 사람이 혼자 다 냄 / 나가리 다음 판 ×2
//  data = { mode, scores:[누적 점수], no, dealer, carry(나가리 배수), r:{ 이번 판 }, log:[] }
//   Firestore 는 배열 속 배열을 못 저장해서 자리마다 { cs:[카드 번호] } 로 감쌈

import { isCpu, cpuPlayers, levelOf, LEVEL_NAMES, wait } from './cpu.js?v=202612210753';
import { curtainHtml } from './curtain.js?v=202612210753';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ───────── 카드 ─────────
// [종류, 그림, 단 종류]  g 광 · y 열끗 · t 띠 · p 피
const MONTHS = [
  [['g', 'g1'], ['t', 't1', 'hong'], ['p', 'p1'], ['p', 'p1']],
  [['y', 'y2'], ['t', 't2', 'hong'], ['p', 'p2'], ['p', 'p2']],
  [['g', 'g3'], ['t', 't3', 'hong'], ['p', 'p3'], ['p', 'p3']],
  [['y', 'y4'], ['t', 't4', 'cho'], ['p', 'p4'], ['p', 'p4']],
  [['y', 'y5'], ['t', 't5', 'cho'], ['p', 'p5'], ['p', 'p5']],
  [['y', 'y6'], ['t', 't6', 'cheong'], ['p', 'p6'], ['p', 'p6']],
  [['y', 'y7'], ['t', 't7', 'cho'], ['p', 'p7'], ['p', 'p7']],
  [['g', 'g8'], ['y', 'y8'], ['p', 'p8'], ['p', 'p8']],
  [['y', 'y9'], ['t', 't9', 'cheong'], ['p', 'p9'], ['p', 'p9']],
  [['y', 'y10'], ['t', 't10', 'cheong'], ['p', 'p10'], ['p', 'p10']],
  [['g', 'g11'], ['p', 'p11'], ['p', 'p11'], ['p', 'p11s']],
  [['g', 'g12'], ['y', 'y12'], ['t', 't12'], ['p', 'p12']],
];
const MONTH_NAME = ['', '송학', '매조', '벚꽃', '흑싸리', '난초', '모란', '홍싸리', '공산', '국진', '단풍', '오동', '비'];
export const CARDS = [
  ...MONTHS.flatMap((cs, k) => cs.map(([t, art, dan]) => ({ m: k + 1, t, art, dan: dan || null, pi: t === 'p' ? (art === 'p11s' || art === 'p12' ? 2 : 1) : 0 }))),
  { m: 0, t: 'p', art: 'bn2', dan: null, pi: 2 }, // 보너스 쌍피
  { m: 0, t: 'p', art: 'bn3', dan: null, pi: 3 }, // 보너스 쓰리피
];
const idOf = (art) => CARDS.findIndex((c) => c.art === art);
const GUK = idOf('y9');
const GODORI = ['y2', 'y4', 'y8'].map(idOf);
const DANS = { hong: '홍단', cheong: '청단', cho: '초단' };
const BIGWANG = idOf('g12');
const M = (id) => CARDS[id].m;
const isBonus = (id) => CARDS[id].m === 0;

export const ART = ['g1', 'g3', 'g8', 'g11', 'g12', 'y2', 'y4', 'y5', 'y6', 'y7', 'y8', 'y9', 'y10', 'y12', 't1', 't2', 't3', 't4', 't5', 't6', 't7',
  't9', 't10', 't12', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9', 'p10', 'p11', 'p11s', 'p12', 'bn2', 'bn3', 'go', 'stop', 'bak', 'shake'];
const ART_ROWS = Math.ceil(ART.length / 8);
const SRC = 'img/cards/hwatu.webp?v=1';

export function cardName(id) {
  const c = CARDS[id];
  if (!c.m) return c.pi === 3 ? '보너스 쓰리피' : '보너스 쌍피';
  const kind = c.t === 'g' ? (id === BIGWANG ? '비광' : '광') : c.t === 'y' ? (id === GUK ? '국진' : id === GODORI[0] || id === GODORI[1] || id === GODORI[2] ? '고도리' : '열끗')
    : c.t === 't' ? (c.dan ? DANS[c.dan] : '띠') : c.pi === 2 ? '쌍피' : '피';
  return `${c.m}월 ${kind}`;
}
const tagOf = (id) => {
  const c = CARDS[id];
  if (c.t === 'g') return '광';
  if (c.t === 'y') return id === GUK ? '국진' : '열';
  if (c.t === 't') return c.dan ? DANS[c.dan] : '띠';
  return c.pi === 3 ? '쓰리피' : c.pi === 2 ? '쌍피' : '피';
};

// ───────── 점수 ─────────
function parts(cs, gukAsPi) {
  const set = new Set(cs);
  const G = cs.filter((id) => CARDS[id].t === 'g').length;
  const ys = cs.filter((id) => CARDS[id].t === 'y' && !(gukAsPi && id === GUK));
  const Y = ys.length;
  const ts = cs.filter((id) => CARDS[id].t === 't');
  const P = cs.reduce((a, id) => a + (CARDS[id].t === 'p' ? CARDS[id].pi : gukAsPi && id === GUK ? 2 : 0), 0);
  const items = [];
  let gScore = 0;
  if (G === 5) gScore = 15; else if (G === 4) gScore = 4; else if (G === 3) gScore = set.has(BIGWANG) ? 2 : 3;
  if (gScore) items.push([G === 5 ? '5광' : G === 4 ? '4광' : set.has(BIGWANG) ? '비 3광' : '3광', gScore]);
  let yScore = Y >= 5 ? Y - 4 : 0;
  if (yScore) items.push([`열끗 ${Y}장`, yScore]);
  if (GODORI.every((id) => set.has(id))) { items.push(['고도리', 5]); yScore += 5; }
  let tScore = ts.length >= 5 ? ts.length - 4 : 0;
  if (tScore) items.push([`띠 ${ts.length}장`, tScore]);
  for (const k of Object.keys(DANS)) if (ts.filter((id) => CARDS[id].dan === k).length === 3) { items.push([DANS[k], 3]); tScore += 3; }
  const piScore = P >= 10 ? P - 9 : 0;
  if (piScore) items.push([`피 ${P}장`, piScore]);
  return { total: gScore + yScore + tScore + piScore, G, Y, T: ts.length, P, gScore, piScore, items, gukAsPi };
}
// 국진은 점수가 높은 쪽으로 (같으면 피로)
export function scoreOf(cs) {
  const a = parts(cs, false);
  if (!cs.includes(GUK)) return a;
  const b = parts(cs, true);
  return b.total >= a.total ? b : a;
}
const piCount = (cs) => parts(cs, true).P; // 피박 판정: 진 사람에게 유리하게 국진을 피로

// ───────── 규칙 값 ─────────
const RULES = {
  matgo: { hand: 10, board: 8, win: 7, pibak: 7, chongtong: 10 },
  gostop: { hand: 7, board: 6, win: 3, pibak: 5, chongtong: 10 },
};

// ───────── 판 진행 (data 만 바꿈, 화면과 무관) ─────────
const caps = (r, s) => r.caps[s].cs;
const hand = (r, s) => r.hands[s].cs;
const sortHand = (cs) => cs.sort((a, b) => (M(a) || 13) - (M(b) || 13) || a - b);
const sameKind = (a, b) => CARDS[a].t === CARDS[b].t && CARDS[a].pi === CARDS[b].pi && CARDS[a].dan === CARDS[b].dan;
const doneSeat = (r, s) => !hand(r, s).length && !r.pass[s];

export function startRound(d, players, settings) {
  const rule = RULES[d.mode];
  const n = players.length;
  d.no = (d.no || 0) + 1;
  if (d.dealer == null || d.dealer < 0) d.dealer = 0;
  // 4~5명이면 선부터 3명만 치고 나머지는 광을 팔고 쉼
  const act = d.mode === 'matgo' ? [d.dealer, (d.dealer + 1) % n] : [0, 1, 2].map((k) => (d.dealer + k) % n);
  const sitters = players.map((_, i) => i).filter((i) => !act.includes(i));
  const all = CARDS.map((_, i) => i).filter((i) => settings.bonus !== false || !isBonus(i));
  let r;
  for (let tries = 0; tries < 50; tries++) {
    const deck = shuffle([...all]);
    const hands = players.map(() => ({ cs: [] }));
    for (const s of act) hands[s].cs = sortHand(deck.splice(-rule.hand));
    const board = deck.splice(-rule.board);
    // 바닥에 같은 달 4장이면 다시 돌림
    if (Array.from({ length: 12 }, (_, k) => board.filter((x) => M(x) === k + 1).length).some((c) => c === 4)) continue;
    r = { act, sitters: [], deck, board, hands, caps: players.map(() => ({ cs: [] })), gos: players.map(() => 0), lastGo: players.map(() => 0),
      shakes: players.map(() => 0), pass: players.map(() => 0), ppeok: [], turn: d.dealer, phase: 'play', pend: null, res: null, lastGoer: -1,
      msg: '', events: [] };
    break;
  }
  // 바닥에 깔린 보너스 패는 선이 가져가고 더미에서 채움
  while (r.board.some(isBonus)) {
    const b = r.board.find(isBonus);
    r.board.splice(r.board.indexOf(b), 1);
    caps(r, d.dealer).push(b);
    r.board.push(r.deck.pop());
  }
  // 광 팔기: 쉬는 사람은 더미 맨 아래 7장을 자기 패로 보고, 광 1장마다 치는 사람 각자에게서 1점씩 받음
  sitters.forEach((s, k) => {
    const peek = r.deck.slice(k * 7, k * 7 + 7);
    const g = peek.filter((x) => CARDS[x].t === 'g').length;
    r.sitters.push({ s, cs: peek, g });
    if (g) { for (const a of act) { d.scores[a] -= g; d.scores[s] += g * 1; } }
  });
  d.r = r;
  const sold = r.sitters.filter((x) => x.g).map((x) => `${players[x.s].name} 광 ${x.g}장 팔기(+${x.g * act.length})`);
  r.msg = `${d.no}판 시작 · 선 ${players[d.dealer].name}${d.carry > 1 ? ` · 나가리로 이번 판 ×${d.carry}` : ''}${sold.length ? ` · ${sold.join(', ')}` : ''}`;
  // 총통: 손에 같은 달 4장이면 바로 이김
  for (const s of act) {
    const h = hand(r, s);
    const m = Array.from({ length: 12 }, (_, k) => k + 1).find((mm) => h.filter((x) => M(x) === mm).length === 4);
    if (m) { settle(d, players, s, { chongtong: m }); return; }
  }
}

const nextSeat = (r, s) => r.act[(r.act.indexOf(s) + 1) % r.act.length];

// 고를 수 있는 행동: 이 카드를 낼 때 흔들기·폭탄을 할 수 있는지
export function playOptions(d, s, id) {
  const r = d.r;
  if (isBonus(id)) return { bonus: true };
  const m = M(id);
  const same = hand(r, s).filter((x) => M(x) === m).length;
  const onBoard = r.board.filter((x) => M(x) === m).length;
  return { bomb: same >= 3 && onBoard === 1, shake: same >= 3 && onBoard === 0, onBoard };
}

// 손패 1장 내기. how = { bomb, shake }. 보너스 패면 바로 먹고 더미에서 1장을 받아 다시 냄
export function playCard(d, players, id, how = {}) {
  const r = d.r; const s = r.turn;
  const h = hand(r, s);
  if (r.phase !== 'play' || !h.includes(id)) return false;
  const name = players[s].name;
  if (isBonus(id)) {
    h.splice(h.indexOf(id), 1);
    caps(r, s).push(id);
    if (r.deck.length) { h.push(r.deck.pop()); sortHand(h); }
    r.msg = `${name}: 보너스 패(${cardName(id)})를 먹고 1장 더 받아요`;
    r.events = [{ s, k: 'bonus' }];
    // 더미가 비어 받을 패가 없으면 차례를 마침
    if (!h.length && !r.pass[s]) { r.pend = { s, card: null, hc: 'pass', hm: [], take: [], fm: [], steal: 0, notes: ['보너스'], f: null }; finishTurn(d, players); }
    return true;
  }
  const m = M(id);
  const B = r.board.filter((x) => M(x) === m);
  const same = h.filter((x) => M(x) === m);
  const p = { s, card: id, hc: 'none', hm: [], take: [], fm: [], steal: 0, notes: [], f: null, hOpts: null, fOpts: null };
  r.events = [];
  if (how.bomb && same.length >= 3 && B.length === 1) {
    const three = same.slice(0, 3);
    for (const x of three) h.splice(h.indexOf(x), 1);
    r.board.splice(r.board.indexOf(B[0]), 1);
    p.hc = 'bomb'; p.take.push(...three, B[0]); p.steal += 1; p.notes.push('폭탄');
    r.shakes[s]++; r.pass[s] += 2;
  } else {
    h.splice(h.indexOf(id), 1);
    if (how.shake && same.length >= 3 && B.length === 0) { r.shakes[s]++; p.notes.push('흔들기'); }
    if (B.length === 3) {
      for (const x of B) r.board.splice(r.board.indexOf(x), 1);
      p.hc = 'three'; p.take.push(id, ...B);
      const pp = r.ppeok.find((x) => x.m === m);
      p.steal += pp && pp.by === s ? 2 : 1; p.notes.push(pp && pp.by === s ? '자뻑' : '뻑 먹기');
      r.ppeok = r.ppeok.filter((x) => x.m !== m);
    } else {
      r.board.push(id);
      if (B.length === 1) { p.hc = 'one'; p.hm = [id, B[0]]; }
      if (B.length === 2) {
        p.hc = 'two';
        if (sameKind(B[0], B[1])) p.hm = [id, B[0]];
        else { p.hOpts = [...B]; r.pend = p; r.phase = 'pickHand'; return true; }
      }
    }
  }
  r.pend = p;
  flip(d, players);
  return true;
}

// 폭탄 뒤 '뒤집기만' 하는 차례
export function passTurn(d, players) {
  const r = d.r; const s = r.turn;
  if (r.phase !== 'play' || !r.pass[s]) return false;
  r.pass[s]--;
  r.events = [];
  r.pend = { s, card: null, hc: 'pass', hm: [], take: [], fm: [], steal: 0, notes: [], f: null };
  flip(d, players);
  return true;
}

// 바닥 2장 중 고르기 (낸 패 또는 뒤집은 패)
export function pick(d, players, id) {
  const r = d.r; const p = r.pend;
  if (r.phase === 'pickHand' && p.hOpts.includes(id)) { p.hm = [p.card, id]; p.hOpts = null; r.phase = 'play'; flip(d, players); return true; }
  if (r.phase === 'pickFlip' && p.fOpts.includes(id)) { p.fm = [p.f, id]; p.fOpts = null; r.phase = 'play'; finishTurn(d, players); return true; }
  return false;
}

function flip(d, players) {
  const r = d.r; const p = r.pend;
  let f = null;
  while (r.deck.length) {
    const x = r.deck.pop();
    if (isBonus(x)) { p.take.push(x); p.notes.push('보너스'); continue; }
    f = x; break;
  }
  if (f == null) return finishTurn(d, players);
  p.f = f;
  const fm = M(f);
  const m = p.card != null ? M(p.card) : -1;
  if (p.hc === 'none' && fm === m) {
    r.board.splice(r.board.indexOf(p.card), 1);
    p.take.push(p.card, f); p.steal += 1; p.notes.push('쪽');
    return finishTurn(d, players);
  }
  if (p.hc === 'one' && fm === m) {
    r.board.push(f); p.hm = []; r.ppeok.push({ m, by: p.s }); p.notes.push('뻑');
    return finishTurn(d, players);
  }
  if (p.hc === 'two' && fm === m) {
    const all = r.board.filter((x) => M(x) === m);
    for (const x of all) r.board.splice(r.board.indexOf(x), 1);
    p.hm = []; p.take.push(...all, f); p.steal += 1; p.notes.push('따닥');
    return finishTurn(d, players);
  }
  const Bf = r.board.filter((x) => M(x) === fm);
  if (Bf.length === 0) r.board.push(f);
  else if (Bf.length === 1) p.fm = [f, Bf[0]];
  else if (Bf.length === 2) {
    if (sameKind(Bf[0], Bf[1])) p.fm = [f, Bf[0]];
    else { p.fOpts = [...Bf]; r.phase = 'pickFlip'; return; }
  } else {
    for (const x of Bf) r.board.splice(r.board.indexOf(x), 1);
    p.take.push(f, ...Bf);
    const pp = r.ppeok.find((x) => x.m === fm);
    p.steal += pp && pp.by === p.s ? 2 : 1; p.notes.push(pp && pp.by === p.s ? '자뻑' : '뻑 먹기');
    r.ppeok = r.ppeok.filter((x) => x.m !== fm);
  }
  finishTurn(d, players);
}

// 진 사람 더미에서 피 1장 (1장짜리 피부터, 없으면 쌍피)
function stealPi(r, from, to) {
  const cs = caps(r, from);
  const pis = cs.filter((x) => CARDS[x].t === 'p').sort((a, b) => CARDS[a].pi - CARDS[b].pi);
  if (!pis.length) return null;
  cs.splice(cs.indexOf(pis[0]), 1);
  caps(r, to).push(pis[0]);
  return pis[0];
}

function finishTurn(d, players) {
  const r = d.r; const p = r.pend; const s = p.s;
  const got = [...p.take, ...p.hm, ...p.fm];
  for (const x of [...p.hm, ...p.fm]) { const k = r.board.indexOf(x); if (k >= 0) r.board.splice(k, 1); }
  caps(r, s).push(...got);
  if (got.length && !r.board.length && r.deck.length) { p.steal += 1; p.notes.push('쓸'); }
  let stolen = 0;
  if (p.steal) for (const o of r.act) if (o !== s) for (let k = 0; k < p.steal; k++) if (stealPi(r, o, s) != null) stolen++;
  const name = players[s].name;
  const what = p.hc === 'pass' ? '뒤집기만' : p.card != null ? cardName(p.card) : '';
  r.msg = `${name}: ${what}${got.length ? ` → ${got.length}장 먹음` : ''}${p.notes.length ? ` · ${p.notes.join(', ')}` : ''}${stolen ? ` (피 ${stolen}장 뺏음)` : ''}`;
  r.events = p.notes.map((k) => ({ s, k }));
  r.lastPlay = { s, card: p.card, f: p.f };
  r.pend = null;
  r.phase = 'play';
  const sc = scoreOf(caps(r, s)).total;
  const rule = RULES[d.mode];
  if (sc >= rule.win && sc > r.lastGo[s]) {
    // 낼 패가 없으면 고를 못 하니 바로 스톱
    if (doneSeat(r, s)) return settle(d, players, s);
    r.phase = 'go';
    return;
  }
  advance(d, players);
}

function advance(d, players) {
  const r = d.r;
  if (r.act.every((s) => doneSeat(r, s))) return nagari(d, players);
  let t = nextSeat(r, r.turn);
  for (let k = 0; k < r.act.length && doneSeat(r, t); k++) t = nextSeat(r, t);
  r.turn = t;
}

export function goStop(d, players, go) {
  const r = d.r; const s = r.turn;
  if (r.phase !== 'go') return false;
  if (!go) { settle(d, players, s); return true; }
  r.gos[s]++; r.lastGo[s] = scoreOf(caps(r, s)).total; r.lastGoer = s;
  r.msg = `${players[s].name}: ${r.gos[s]}고!`;
  r.events = [{ s, k: 'go' }];
  r.phase = 'play';
  advance(d, players);
  return true;
}

function nagari(d, players) {
  const r = d.r;
  r.phase = 'done';
  r.res = { nagari: true, carry: d.carry };
  r.msg = `나가리 · 아무도 못 났어요.${d.nagariDouble === false ? '' : ' 다음 판 점수 ×2'}`;
  if (d.nagariDouble !== false) d.carry = (d.carry || 1) * 2;
  d.log = [{ no: d.no, msg: '나가리' }, ...(d.log || [])].slice(0, 30);
}

// 점수 정산: 이긴 사람이 진 사람 각자에게서 받음
export function settle(d, players, w, extra = {}) {
  const r = d.r; const rule = RULES[d.mode];
  r.phase = 'done';
  const carry = d.carry || 1;
  const ws = scoreOf(caps(r, w));
  const lines = [];
  const pay = players.map(() => 0);
  const losers = r.act.filter((s) => s !== w);
  let base; let mul = carry;
  if (extra.chongtong) {
    base = rule.chongtong;
    lines.push([`총통 (${extra.chongtong}월 4장)`, base]);
    for (const L of losers) pay[L] = base * mul;
  } else {
    lines.push(...ws.items);
    base = ws.total;
    if (r.gos[w]) { base += r.gos[w]; lines.push([`${r.gos[w]}고`, `+${r.gos[w]}`]); }
    if (r.gos[w] >= 3) { mul *= 2 ** (r.gos[w] - 2); lines.push([`${r.gos[w]}고 배수`, `×${2 ** (r.gos[w] - 2)}`]); }
    if (r.shakes[w]) { mul *= 2 ** r.shakes[w]; lines.push(['흔들기·폭탄', `×${2 ** r.shakes[w]}`]); }
    if (ws.Y >= 7) { mul *= 2; lines.push(['멍따 (열끗 7장 이상)', '×2']); }
    if (carry > 1) lines.push(['나가리 배수', `×${carry}`]);
    const lnote = {};
    for (const L of losers) {
      let lm = 1; const ns = [];
      const lc = caps(r, L);
      if (ws.piScore > 0 && piCount(lc) <= rule.pibak) { lm *= 2; ns.push('피박'); }
      if (ws.gScore > 0 && !lc.some((x) => CARDS[x].t === 'g')) { lm *= 2; ns.push('광박'); }
      if (d.mode === 'matgo' && r.gos[L] > 0) { lm *= 2; ns.push('고박'); }
      pay[L] = base * mul * lm;
      lnote[L] = ns;
    }
    // 고스톱 고박: 고를 했다가 진 사람이 진 사람 몫을 혼자 다 냄
    let gobak = -1;
    if (d.mode !== 'matgo') {
      const goers = losers.filter((L) => r.gos[L] > 0);
      if (goers.length) {
        gobak = goers.includes(r.lastGoer) ? r.lastGoer : goers[0];
        const sum = losers.reduce((a, L) => a + pay[L], 0);
        for (const L of losers) pay[L] = L === gobak ? sum : 0;
        lnote[gobak] = [...(lnote[gobak] || []), '고박(혼자 냄)'];
      }
    }
    r.lnote = lnote;
  }
  const won = losers.reduce((a, L) => a + pay[L], 0);
  for (const L of losers) d.scores[L] -= pay[L];
  d.scores[w] += won;
  r.res = { w, base, mul, pay, lines, won, chongtong: extra.chongtong || 0 };
  r.msg = `${players[w].name} ${extra.chongtong ? '총통!' : '스톱!'} ${won}점 얻음`;
  r.events = [{ s: w, k: 'stop' }];
  d.carry = 1;
  d.dealer = w; // 이긴 사람이 다음 판 선
  d.log = [{ no: d.no, msg: `${players[w].name} ${won}점${extra.chongtong ? ' (총통)' : ''}` }, ...(d.log || [])].slice(0, 30);
}

export function isOver(d, settings) {
  const rounds = Number(settings.rounds) || 0;
  return d.r?.phase === 'done' && rounds > 0 && d.no >= rounds;
}

// ───────── 컴퓨터 ─────────
// 카드가 s 에게 얼마나 쓸모 있는지 (지금 모은 패를 보고 어림)
function want(r, s, id) {
  const c = CARDS[id]; const mine = caps(r, s);
  const sc = parts(mine, true);
  if (c.t === 'g') return (id === BIGWANG ? 3.5 : 5) + (sc.G >= 2 ? 3 : 0);
  if (c.t === 'y') {
    let v = 2 + (sc.Y >= 4 ? 1.5 : 0);
    if (GODORI.includes(id)) v += 1.5 + 2.5 * GODORI.filter((x) => mine.includes(x)).length;
    if (id === GUK) v += 1;
    return v;
  }
  if (c.t === 't') {
    let v = 1.5 + (sc.T >= 4 ? 1 : 0);
    if (c.dan) v += 0.5 + 2.2 * mine.filter((x) => CARDS[x].dan === c.dan).length;
    return v;
  }
  return c.pi * (1.1 + (sc.P >= 6 ? 0.6 : 0));
}
const worth = (r, s, id, level) => want(r, s, id) + (level ? 0.5 * Math.max(...r.act.filter((o) => o !== s).map((o) => want(r, o, id))) : 0);

export function cpuMove(d, level, quiet = false) {
  const r = d.r; const s = r.turn;
  const h = hand(r, s);
  if (r.pass[s] && (!h.length || level > 0 || Math.random() < 0.7)) return { pass: true };
  const bonus = h.find(isBonus);
  if (bonus != null) return { card: bonus };
  const seen = new Set([...r.board, ...h, ...r.act.flatMap((o) => caps(r, o))]);
  let best = null; let bestV = -Infinity;
  for (const id of h) {
    const m = M(id);
    const B = r.board.filter((x) => M(x) === m);
    const o = playOptions(d, s, id);
    let v;
    if (o.bomb) v = B.concat(h.filter((x) => M(x) === m)).reduce((a, x) => a + worth(r, s, x, level), 0) + 5;
    else if (B.length === 0) {
      const left = CARDS.filter((c, k) => c.m === m && !seen.has(k)).length; // 아직 안 보인 같은 달 → 남이 먹을 수 있음
      v = -worth(r, s, id, level) * (left ? 0.5 + 0.2 * left : 0.1) + (h.filter((x) => M(x) === m).length >= 2 ? 1 : 0);
    } else if (B.length === 1) v = worth(r, s, id, level) + worth(r, s, B[0], level);
    else if (B.length === 2) v = worth(r, s, id, level) + Math.max(...B.map((x) => worth(r, s, x, level))) + 0.3;
    else v = [id, ...B].reduce((a, x) => a + worth(r, s, x, level), 0) + 3;
    if (!quiet) v += (Math.random() - 0.5) * [5, 1.6, 0.4][level];
    if (v > bestV) { bestV = v; best = { card: id, bomb: o.bomb && level > 0 ? true : o.bomb && Math.random() < 0.6, shake: o.shake && (level > 0 || Math.random() < 0.5) }; }
  }
  return best;
}
export function cpuPick(d, level) {
  const r = d.r; const opts = r.phase === 'pickHand' ? r.pend.hOpts : r.pend.fOpts;
  if (level === 0 && Math.random() < 0.4) return opts[Math.floor(Math.random() * opts.length)];
  return opts.reduce((a, b) => (worth(r, r.turn, b, level) > worth(r, r.turn, a, level) ? b : a));
}
export function cpuGo(d, level) {
  const r = d.r; const s = r.turn; const rule = RULES[d.mode];
  const left = hand(r, s).length + r.pass[s];
  const opp = Math.max(...r.act.filter((o) => o !== s).map((o) => scoreOf(caps(r, o)).total));
  if (left < 2) return false;
  if (level === 0) return Math.random() < 0.5;
  const risk = opp / rule.win + (d.mode === 'matgo' ? 0 : 0.25) + r.gos[s] * 0.12 - left * 0.04;
  return risk < (level === 1 ? 0.5 : 0.42);
}

// ───────── 화면 스타일 (이 게임들을 열 때만 한 번 넣음) ─────────
const CSS = `
.hw-wrap{--felt:#2c5e45;--ink:#f4f1e6;padding:10px 12px}
@media (prefers-color-scheme:dark){.hw-wrap{--felt:#1e4433}}
.hw-head{display:flex;justify-content:space-between;align-items:center;gap:6px 10px;flex-wrap:wrap;font-size:14px}
.hw-head .btn{margin-left:auto}
.hw-table{background:var(--felt);color:var(--ink);border-radius:14px;padding:8px;margin-top:8px;display:flex;flex-direction:column;gap:8px}
.hw{--w:40px;position:relative;display:inline-flex;flex-direction:column;align-items:center;width:var(--w);height:calc(var(--w)*1.55);border-radius:calc(var(--w)*.1);background:#fbf5e6;border:2px solid #9c2a22;box-shadow:0 1px 2px rgba(0,0,0,.4);flex:none;overflow:hidden;color:#3a2f1e;font-family:system-ui,sans-serif}
.hw i{display:block;width:calc(var(--w) - 4px);height:calc(var(--w) - 4px);margin-top:2px;background:url(${SRC}) 0 0/800% ${ART_ROWS * 100}% no-repeat;image-rendering:pixelated}
.hw b{position:absolute;left:2px;top:1px;font-size:calc(var(--w)*.24);line-height:1;font-weight:800;color:#9c2a22;text-shadow:0 0 2px #fff,0 0 2px #fff}
.hw em{font-style:normal;font-weight:800;font-size:calc(var(--w)*.25);line-height:1;margin-top:auto;margin-bottom:calc(var(--w)*.06);white-space:nowrap;letter-spacing:-.5px}
.hw.t-g em{color:#fff;background:#c0392b;border-radius:999px;padding:1px 4px}
.hw.t-y em{color:#7a4b1c}.hw.t-t em{color:#b8322a}.hw.t-t.d-cheong em{color:#2a5db0}.hw.t-p em{color:#6b6b6b}.hw.pi2 em{color:#2f7a3a}
.hw.back{background:repeating-linear-gradient(45deg,#8e241d 0 4px,#a8342b 4px 8px);border-color:#f4efe2}
.hw.mini{--w:24px}.hw.mini b{display:none}.hw.mini em{font-size:7px}
.hw.sel{transform:translateY(-8px);box-shadow:0 0 0 3px #f2c230}
.hw.new{box-shadow:0 0 0 2px #f2c230}
.hw-seat{background:rgba(0,0,0,.2);border-radius:10px;padding:6px 8px;border:2px solid transparent;min-width:0}
.hw-seat.turn{border-color:#f2c230}
.hw-seat.win{background:rgba(242,194,48,.28)}
.hw-name{display:flex;justify-content:space-between;align-items:center;gap:6px;font-weight:700;font-size:14px;flex-wrap:wrap}
.hw-name small{font-weight:500;opacity:.85}
.hw-badges{display:inline-flex;gap:4px;flex-wrap:wrap}
.hw-badge{background:#f2c230;color:#3a2f1e;border-radius:999px;font-size:11px;padding:0 6px;font-weight:800}
.hw-badge.red{background:#e8463a;color:#fff}
.hw-backs{display:flex;gap:2px;margin:3px 0;flex-wrap:wrap}.hw-backs .hw{--w:14px;border-width:1px}
.hw-caps{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
.hw-grp{display:flex;align-items:flex-end;min-height:38px}
.hw-grp .hw+.hw{margin-left:-14px}
.hw-grp>small{margin-left:3px;font-size:11px;opacity:.9;white-space:nowrap}
.hw-opps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:6px}
.hw-mid{display:flex;gap:8px;align-items:center}
.hw-deck{flex:none;display:flex;flex-direction:column;align-items:center;font-size:12px;gap:2px}
.hw-board{display:flex;flex-wrap:wrap;gap:6px 8px;flex:1;min-height:70px;align-content:flex-start}
.hw-stack{display:flex;position:relative;border-radius:6px;padding:0;background:none;border:0;cursor:default}
.hw-stack .hw+.hw{margin-left:calc(var(--w)*-.42)}
.hw-stack.hl{box-shadow:0 0 0 3px #f2c230;background:rgba(242,194,48,.25)}
.hw-stack.can{cursor:pointer;box-shadow:0 0 0 3px #fff;animation:hwp 1s infinite alternate}
@keyframes hwp{to{box-shadow:0 0 0 3px #f2c230}}
.hw-stack .pp{position:absolute;right:-4px;top:-6px;background:#e8463a;color:#fff;font-size:10px;border-radius:999px;padding:0 4px;font-weight:800}
.hw-msg{font-size:13px;min-height:1.3em;text-align:center}
.hw-mine .hw-hand{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
.hw-hbtn{padding:0;border:0;background:none;cursor:pointer;border-radius:6px;position:relative;display:inline-flex;flex-direction:column;align-items:center}
.hw-tips{display:flex;gap:2px;justify-content:center;margin-top:2px;min-height:14px}
.hw-tip{font-size:10px;line-height:14px;padding:0 4px;border-radius:999px;background:rgba(255,255,255,.18);color:var(--ink);font-weight:700;white-space:nowrap}
.hw-tip.ok{background:#2f8a5b;color:#fff}
.hw-tip.rec{background:#f2c230;color:#3a2f1e}
html.work .hw-tip{background:#eee;color:#222;border:1px solid #bbb}
.hw-hbtn .hw{--w:46px}
.hw-hbtn.dim .hw{filter:saturate(.75) brightness(.92)}
.hw-hbtn:disabled{cursor:default}
.hw-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.hw-actions .btn{flex:1 1 0;min-width:80px;line-height:1.2}
.hw-actions .btn small{display:block;font-size:11px;font-weight:500;opacity:.85}
.hw-go{display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap;text-align:center}
.hw-go .art{width:56px;height:56px}
.hw-res{background:rgba(255,255,255,.12);border-radius:10px;padding:8px 10px;font-size:13.5px}
.hw-res table{width:100%;border-collapse:collapse}.hw-res td{padding:1px 4px}.hw-res td:last-child{text-align:right;font-variant-numeric:tabular-nums}
.hw-art{display:inline-block;width:40px;height:40px;background:url(${SRC}) 0 0/800% ${ART_ROWS * 100}% no-repeat;image-rendering:pixelated;vertical-align:middle}
.hw-sit{font-size:12.5px;opacity:.95}.hw-sit .hw{--w:20px}.hw-sit .hw b{display:none}.hw-sit .hw em{font-size:6px}
.hw-log{font-size:12px;color:var(--muted);margin:6px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hw-score{font-variant-numeric:tabular-nums}
@media (min-width:900px){.hw-wrap{max-width:900px;margin-left:auto!important;margin-right:auto!important}.hw-hbtn .hw{--w:56px}.hw{--w:46px}.hw.mini{--w:28px}}
@media (max-width:420px){.hw{--w:34px}.hw-hbtn .hw{--w:46px}.hw.mini{--w:22px}.hw-grp .hw+.hw{margin-left:-13px}
  .hw-board .hw{--w:50px}.hw-board{gap:8px 6px}.hw-board .hw-stack .hw+.hw{margin-left:calc(var(--w)*-.3)}
  .hw-mid{align-items:flex-start}.hw-deck .hw{--w:30px}}
html.work .hw-wrap{--felt:#f2f2f2;--ink:#222}
html.work .hw i,html.work .hw-art{display:none}
html.work .hw{justify-content:center}
html.work .hw b{position:static;font-size:calc(var(--w)*.4);color:#222;text-shadow:none}
html.work .hw em{margin:2px 0 0}
html.work .hw-seat{background:#fff;border:1px solid #ccc}
html.work .hw-seat.turn{border:2px solid #222}
`;
function ensureStyle() {
  if (document.getElementById('hw-style')) return;
  const st = document.createElement('style');
  st.id = 'hw-style';
  st.textContent = CSS;
  document.head.appendChild(st);
}
const artPos = (name) => { const i = ART.indexOf(name); return `background-position:${((i % 8) / 7 * 100).toFixed(3)}% ${(Math.floor(i / 8) / (ART_ROWS - 1) * 100).toFixed(3)}%`; };
export const cardHtml = (id, cls = '') => {
  const c = CARDS[id];
  return `<span class="hw t-${c.t} ${c.dan ? `d-${c.dan}` : ''} ${c.pi >= 2 ? 'pi2' : ''} ${cls}" title="${cardName(id)}"><i style="${artPos(c.art)}"></i><b>${c.m || '+'}</b><em>${tagOf(id)}</em></span>`;
};
const BACK = '<span class="hw back"></span>';
const reactArt = (name) => `<i class="hw-art" style="${artPos(name)}" aria-hidden="true"></i>`;

// ───────── 게임 만들기 ─────────
export function makeHwatuGame({ mode, id, name, guide }) {
  const matgo = mode === 'matgo';
  const maxP = matgo ? 2 : 5;
  const minTotal = matgo ? 2 : 3;
  return {
    id, name, guide,
    minPlayers: 1,
    maxPlayers: maxP,
    roundLabel: '판',
    pickHint: matgo ? '2명을 고르세요. 1명만 고르면 컴퓨터와 해요. 둘이면 한 기기를 돌려 가며 해요.'
      : '1~5명을 고르세요. 3명이 안 되면 컴퓨터가 채워요. 4~5명이면 판마다 3명만 치고 나머지는 광을 팔고 쉬어요.',
    settingsFields: [
      ...(matgo ? [] : [{ key: 'cpus', label: '컴퓨터 상대', default: 2, options: [0, 1, 2, 3, 4].map((v) => ({ value: v, label: v ? `${v}명` : '없음 (사람끼리)' })) }]),
      { key: 'cpuLevel', label: '컴퓨터 실력', default: 1, show: ({ count, settings }) => (matgo ? count === 1 : count < 3 || settings.cpus > 0), options: LEVEL_NAMES.map((label, value) => ({ value, label })) },
      { key: 'rounds', label: '판 수', default: 5, options: [3, 5, 10, 20].map((v) => ({ value: v, label: `${v}판` })) },
      { key: 'bonus', label: '보너스 피', default: true, options: [{ value: true, label: '넣기 (2장)' }, { value: false, label: '빼기' }] },
      { key: 'hints', label: '내 패 힌트', default: true, options: [{ value: true, label: '보이기 (짝·초출·추천)' }, { value: false, label: '숨기기' }] },
      { key: 'nagari', label: '나가리 다음 판', default: true, options: [{ value: true, label: '점수 ×2' }, { value: false, label: '그대로' }] },
    ],
    preparePlayers(ps, settings) {
      if (matgo) return ps.length === 1 ? [...ps, ...cpuPlayers(1)] : ps.slice(0, 2);
      const want = Number(settings?.cpus) || 0;
      const k = Math.max(minTotal - ps.length, Math.min(want, maxP - ps.length), 0);
      return k ? [...ps, ...cpuPlayers(k)] : ps;
    },
    initData(players, settings) {
      return { mode, scores: players.map(() => 0), no: 0, dealer: 0, carry: 1, nagariDouble: settings?.nagari !== false, r: null, log: [] };
    },
    computeTotals: (s) => s.players.map((_, i) => s.data.scores?.[i] ?? 0),
    incompleteCount: (s) => { const d = s.data; const rounds = Number(s.settings?.rounds) || 0; return Math.max(0, rounds - d.no + (d.r && d.r.phase !== 'done' ? 1 : 0)); },
    engine: { startRound, playCard, passTurn, pick, goStop, settle, isOver, cpuMove, cpuPick, cpuGo, scoreOf, playOptions }, // 시험용

    renderPlay(root, session, ctx) {
      ensureStyle();
      const players = session.players;
      const d = session.data;
      const settings = session.settings || {};
      const level = levelOf(session);
      const readonly = session.status === 'finished';
      const cpu = players.map(isCpu);
      const humans = players.map((_, i) => i).filter((i) => !cpu[i]);
      const single = humans.length <= 1;
      let viewer = single ? humans[0] ?? -1 : null; // 지금 손패를 보는 사람
      let sel = null;
      let busy = false;
      if (!readonly && !d.r) { startRound(d, players, settings); ctx.save(); }

      const over = () => isOver(d, settings);
      const capsHtml = (s) => {
        const cs = caps(d.r, s);
        const sc = scoreOf(cs);
        const grp = (t, label, n) => {
          const xs = cs.filter((x) => (t === 'y' ? CARDS[x].t === 'y' && !(sc.gukAsPi && x === GUK) : t === 'p' ? CARDS[x].t === 'p' || (sc.gukAsPi && x === GUK) : CARDS[x].t === t));
          if (!xs.length) return '';
          return `<div class="hw-grp">${xs.map((x) => cardHtml(x, 'mini')).join('')}<small>${label} ${n}</small></div>`;
        };
        return `<div class="hw-caps">${grp('g', '광', sc.G)}${grp('y', '열', sc.Y)}${grp('t', '띠', sc.T)}${grp('p', '피', sc.P)}</div>`;
      };
      const seatHtml = (s, mine, inner = '') => {
        const r = d.r;
        const sc = scoreOf(caps(r, s)).total;
        const win = r.phase === 'done' && r.res && !r.res.nagari && r.res.w === s;
        const badges = [r.gos[s] ? `<span class="hw-badge">${r.gos[s]}고</span>` : '', r.shakes[s] ? `<span class="hw-badge red">흔들기${r.shakes[s] > 1 ? `×${r.shakes[s]}` : ''}</span>` : '',
          r.pass[s] ? `<span class="hw-badge">뒤집기만 ${r.pass[s]}</span>` : '', s === d.dealer ? '<span class="hw-badge">선</span>' : ''].join('');
        return `<div class="hw-seat ${mine ? 'hw-mine' : ''} ${r.turn === s && r.phase !== 'done' ? 'turn' : ''} ${win ? 'win' : ''}">
          <div class="hw-name"><span>${esc(players[s].name)}${mine && single ? ' <small>(나)</small>' : ''} <span class="hw-badges">${badges}</span></span>
            <span><small>이번 판</small> <b class="hw-score">${sc}점</b> <small>· 누적 ${d.scores[s]}</small></span></div>
          ${mine ? '' : `<div class="hw-backs">${hand(r, s).map(() => BACK).join('')}</div>`}
          ${capsHtml(s)}${inner}
        </div>`;
      };

      const draw = () => {
        const r = d.r;
        if (!r) { root.innerHTML = '<section class="card hw-wrap"><p class="muted">기록이 없어요.</p></section>'; return; }
        const turn = r.phase === 'done' ? -1 : r.turn;
        const humanTurn = turn >= 0 && !cpu[turn] && !readonly;
        if (!single && viewer !== null && viewer !== turn && r.phase !== 'done') viewer = null;
        // 화면 아래에 둘 자리: 지금 보는 사람, 없으면 차례인 사람(손패는 가림)
        const me = viewer != null && viewer >= 0 && r.act.includes(viewer) ? viewer : single ? (humans.find((h) => r.act.includes(h)) ?? r.act[0]) : (turn >= 0 ? turn : r.act[0]);
        const showHand = !readonly && r.phase !== 'done' && (viewer === me || (single && !cpu[me]));
        const others = r.act.filter((s) => s !== me);
        const selOpt = sel != null && hand(r, me).includes(sel) ? playOptions(d, me, sel) : null;
        const selM = sel != null ? M(sel) : -1;
        const picking = humanTurn && (r.phase === 'pickHand' || r.phase === 'pickFlip') && viewer === turn;
        const pickOpts = picking ? (r.phase === 'pickHand' ? r.pend.hOpts : r.pend.fOpts) : [];
        // 바닥: 달별로 쌓기
        const months = [...new Set(r.board.map(M))].sort((a, b) => a - b);
        const boardHtml = months.map((m) => {
          const cs = r.board.filter((x) => M(x) === m);
          const can = cs.some((x) => pickOpts.includes(x));
          const pp = r.ppeok.find((x) => x.m === m);
          if (can) return cs.map((x) => (pickOpts.includes(x) ? `<button class="hw-stack can" data-pick="${x}" aria-label="${cardName(x)} 고르기">${cardHtml(x)}</button>` : `<span class="hw-stack">${cardHtml(x)}</span>`)).join('');
          return `<span class="hw-stack ${selM === m && showHand ? 'hl' : ''}">${cs.map((x) => cardHtml(x, r.lastPlay && (x === r.lastPlay.card || x === r.lastPlay.f) ? 'new' : '')).join('')}${pp ? `<span class="pp">뻑</span>` : ''}</span>`;
        }).join('') || '<span class="muted" style="color:inherit;opacity:.7">바닥이 비었어요</span>';

        let bottom = '';
        if (readonly) bottom = '';
        else if (r.phase === 'done') {
          bottom = `<div class="hw-actions">${over() ? '<button class="btn primary" data-act="end">결과 보기 (전적에 기록)</button>' : '<button class="btn primary" data-act="next">다음 판</button>'}</div>`;
        } else if (humanTurn && viewer !== turn) {
          bottom = curtainHtml(esc(players[turn].name));
        } else if (humanTurn && r.phase === 'go') {
          const sc = scoreOf(caps(r, turn)).total;
          bottom = `<div class="hw-go">${reactArt('go')}<div><b>${sc}점</b>이 났어요! 더 할까요?<br><small>고 하면 ${r.gos[turn] + 1}고(${r.gos[turn] + 1 >= 3 ? `×${2 ** (r.gos[turn] - 1)}` : `+${r.gos[turn] + 1}점`}) · 상대가 먼저 나면 고박</small></div>${reactArt('stop')}</div>
            <div class="hw-actions"><button class="btn primary" data-act="go">고!</button><button class="btn" data-act="stop">스톱 <small>지금 점수로 끝내기</small></button></div>`;
        } else if (picking) {
          bottom = `<p class="center">${r.phase === 'pickHand' ? '낸 패' : `뒤집은 패 ${cardHtml(r.pend.f, 'mini')}`}와 짝지을 바닥 패를 골라 주세요 (반짝이는 패).</p>`;
        } else if (humanTurn) {
          const acts = [];
          if (selOpt) {
            if (selOpt.bonus) acts.push('<button class="btn primary" data-act="play">보너스 패 먹기 <small>1장 더 받아요</small></button>');
            else if (selOpt.bomb) acts.push('<button class="btn primary" data-act="bomb">폭탄! <small>3장 내고 4장 먹기 ×2</small></button><button class="btn" data-act="play">1장만 내기</button>');
            else if (selOpt.shake) acts.push('<button class="btn primary" data-act="shake">흔들고 내기 <small>점수 ×2</small></button><button class="btn" data-act="play">그냥 내기</button>');
            else acts.push(`<button class="btn primary" data-act="play">${cardName(sel)} 내기 <small>${selOpt.onBoard ? `바닥 ${selOpt.onBoard}장과 짝` : '짝 없음 · 바닥에 놓기'}</small></button>`);
          }
          if (r.pass[turn]) acts.push(`<button class="btn" data-act="pass">뒤집기만 <small>폭탄 덕에 ${r.pass[turn]}번 남음</small></button>`);
          bottom = acts.length ? `<div class="hw-actions">${acts.join('')}</div>` : '<p class="center muted">낼 패를 골라 주세요. 같은 달 바닥 패가 노랗게 표시돼요.</p>';
        } else if (turn >= 0) {
          bottom = `<p class="muted center">${esc(players[turn].name)} 생각하는 중… <small>(${LEVEL_NAMES[level]})</small></p>`;
        }

        // 판 결과
        let res = '';
        if (r.phase === 'done' && r.res) {
          if (r.res.nagari) res = `<div class="hw-res hw-go">${reactArt('bak')}<div><b>나가리</b><br>${d.nagariDouble !== false ? `다음 판 점수가 ×${d.carry}가 돼요.` : '다음 판은 그대로 해요.'}</div></div>`;
          else {
            const w = r.res.w;
            res = `<div class="hw-res"><div class="hw-go">${reactArt('stop')}<div><b>${esc(players[w].name)} ${r.res.chongtong ? '총통!' : '스톱!'}</b><br>${r.res.base}점 × ${r.res.mul} = 기본 ${r.res.base * r.res.mul}점</div></div>
              <table>${r.res.lines.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${typeof v === 'number' ? `${v}점` : esc(v)}</td></tr>`).join('')}
              ${r.act.filter((s) => s !== w).map((L) => `<tr><td><b>${esc(players[L].name)}</b> 냄${(r.lnote?.[L] || []).length ? ` (${r.lnote[L].join(', ')})` : ''}</td><td><b>−${r.res.pay[L]}</b></td></tr>`).join('')}</table></div>`;
          }
        }
        const sitters = r.sitters?.length ? `<div class="hw-sit">쉬는 사람: ${r.sitters.map((x) => `<b>${esc(players[x.s].name)}</b> ${x.g ? `광 ${x.g}장 팔기 +${x.g * r.act.length}점 ${x.cs.filter((c) => CARDS[c].t === 'g').map((c) => cardHtml(c)).join('')}` : '광 없음'}`).join(' · ')}</div>` : '';
        const rounds = Number(settings.rounds) || 0;
        const myHand = hand(r, me);
        // 내 패 힌트: 짝(바닥에 같은 달) · 초출(이 달이 아직 한 장도 안 나옴) · 안전(나머지 같은 달이 다 나와서 남이 못 먹음) · 추천
        const myPlay = humanTurn && r.phase === 'play' && viewer === turn;
        const hints = settings.hints !== false && myPlay && !cpu[me];
        let hintOf = () => '';
        if (hints) {
          const seenOut = new Set([...r.board, ...r.act.flatMap((o) => caps(r, o))]);
          const mineSet = new Set(myHand);
          const rec = cpuMove(d, 2, true)?.card;
          hintOf = (x) => {
            if (isBonus(x)) return '<span class="hw-tip ok">보너스</span>';
            const m = M(x);
            const same = CARDS.map((c, k) => (c.m === m ? k : -1)).filter((k) => k >= 0);
            const out = same.filter((k) => seenOut.has(k)).length;
            const hidden = same.filter((k) => !seenOut.has(k) && !mineSet.has(k)).length;
            const tags = [];
            if (x === rec) tags.push('<span class="hw-tip rec">추천</span>');
            if (r.board.some((y) => M(y) === m)) tags.push('<span class="hw-tip ok">짝</span>');
            else if (!out) tags.push('<span class="hw-tip">초출</span>');
            else if (!hidden) tags.push('<span class="hw-tip">안전</span>');
            return tags.length ? `<span class="hw-tips">${tags.join('')}</span>` : '';
          };
        }
        root.innerHTML = `<section class="card hw-wrap">
          <div class="hw-head">
            <span><b>${d.no}${rounds ? `/${rounds}` : ''}판</b> · ${matgo ? '7점' : '3점'} 나기${d.carry > 1 && r.phase !== 'done' ? ` · <b>×${d.carry}</b>` : ''}</span>
            <span class="muted">${players.map((p, i) => `${esc(p.name)} ${d.scores[i]}`).join(' · ')}</span>
            ${readonly ? '' : '<button class="btn small ghost" data-act="finish">그만하기</button>'}
          </div>
          <div class="hw-table">
            ${sitters}
            <div class="hw-opps">${others.map((s) => seatHtml(s, false)).join('')}</div>
            <div class="hw-mid">
              <div class="hw-deck">${r.deck.length ? BACK : ''}<small>더미 ${r.deck.length}</small></div>
              <div class="hw-board">${boardHtml}</div>
            </div>
            <div class="hw-msg">${esc(r.msg || '')}</div>
            ${res}
            ${seatHtml(me, true, showHand ? `<div class="hw-hand">${myHand.map((x) => {
                const onB = r.board.some((y) => M(y) === M(x));
                const tip = hints ? hintOf(x) : '';
                return `<button class="hw-hbtn ${onB || isBonus(x) ? '' : 'dim'}" data-card="${x}" ${myPlay ? '' : 'disabled'} aria-label="${cardName(x)}${tip ? ` (${tip.replace(/<\/span><span[^>]*>/g, ', ').replace(/<[^>]+>/g, '')})` : ''}">${cardHtml(x, sel === x ? 'sel' : '')}${tip}</button>`;
              }).join('')}</div>` : !readonly && r.phase !== 'done' && r.act.includes(me) ? `<div class="hw-backs">${myHand.map(() => BACK).join('')}</div>` : '')}
          </div>
          ${bottom}
          ${d.log?.length ? `<p class="hw-log">지난 판: ${esc(d.log.slice(0, 4).map((x) => `${x.no}판 ${x.msg}`).join(' / '))}</p>` : ''}
        </section>`;
      };

      const runCpu = async () => {
        if (busy) return;
        busy = true;
        try {
          while (!readonly && root.isConnected && d.r && d.r.phase !== 'done' && cpu[d.r.turn]) {
            draw();
            await wait(550 + Math.random() * 300);
            if (!root.isConnected) break;
            const r = d.r;
            if (r.phase === 'go') goStop(d, players, cpuGo(d, level));
            else if (r.phase === 'pickHand' || r.phase === 'pickFlip') pick(d, players, cpuPick(d, level));
            else {
              const mv = cpuMove(d, level);
              if (mv.pass) passTurn(d, players); else playCard(d, players, mv.card, mv);
            }
            ctx.save();
          }
        } catch (err) { console.error(err); ctx.toast?.('컴퓨터 계산 오류'); } finally { busy = false; }
        if (root.isConnected) draw();
      };

      const after = () => { sel = null; if (!single && d.r.phase === 'play') viewer = null; ctx.save(); draw(); runCpu(); };
      root.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b || readonly) return;
        const r = d.r;
        const a = b.dataset.act;
        if (a === 'finish') { ctx.finish(); return; }
        if (busy) return;
        if (a === 'end') { ctx.finish({ ask: false }); return; }
        if (a === 'next') { if (!single) viewer = null; startRound(d, players, settings); after(); return; }
        if (a === 'open') { viewer = r.turn; draw(); return; }
        if (cpu[r.turn] || viewer !== r.turn) return;
        if (b.dataset.card != null) { const x = Number(b.dataset.card); sel = sel === x ? null : x; draw(); return; }
        if (b.dataset.pick != null) { pick(d, players, Number(b.dataset.pick)); after(); return; }
        if (a === 'go' || a === 'stop') { goStop(d, players, a === 'go'); after(); return; }
        if (a === 'pass') { passTurn(d, players); after(); return; }
        if ((a === 'play' || a === 'bomb' || a === 'shake') && sel != null) {
          const keep = r.turn;
          playCard(d, players, sel, { bomb: a === 'bomb', shake: a === 'shake' });
          sel = null;
          // 보너스 패를 냈거나 고를 차례면 같은 사람이 이어서
          if (d.r.turn === keep && (d.r.phase !== 'play' || hand(d.r, keep).length && r.events?.[0]?.k === 'bonus')) { ctx.save(); draw(); return; }
          after();
        }
      };
      draw();
      runCpu();
    },
  };
}
