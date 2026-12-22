import { store, deviceId } from './store.js?v=202612220449';
import { GAMES, getGame, loadGame, loadGames, gameIcon, prefetchGames, rememberGame, SHOWS, showsOf, showLines } from './games/index.js?v=202612220449';
import { ranks, computeStats, headToHead, eloRatings, rankedSessions, seats } from './stats.js?v=202612220449';
import { ACHIEVEMENTS, computeAchievements, newlyEarned } from './achievements.js?v=202612220449';
import { watchForUpdate, appInfoHtml, bindAppInfo } from './update.js?v=202612220449';
import { viewTools } from './tools.js?v=202612220449';
import { art, hasArt } from './art.js?v=202612220449';
import { isCpu, levelOf } from './games/cpu.js?v=202612220449';
import { tipBtn, tipBody, selectHtml, navSelect, menuHtml, bindUi } from './ui.js?v=202612220449';

const $app = document.getElementById('app');
const $user = document.getElementById('user');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = (ms) => new Date(ms).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
const fmtDay = (ms) => new Date(ms).toLocaleDateString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric' });
const query = () => new URLSearchParams(location.hash.split('?')[1] || '');

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}

function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// 실시간 구독(온라인 체스 등): 화면을 옮기면 끊음
let unwatch = null;
// 열린 게임 화면이 다른 기기에서 바뀌었는지 지켜보는 구독 (모든 게임 공통)
let unstale = null;
function stopWatching() { if (unwatch) { unwatch(); unwatch = null; } if (unstale) { unstale(); unstale = null; } }

const MODE_NAME = { record: '기록', play: '플레이' };
// 기록하기/바로 하기 둘 다 되는 게임은 세션 설정의 mode 로 구분
const sessionMode = (s) => { const g = getGame(s.gameId); return g?.modes?.length > 1 ? (s.settings?.mode || g.modes[0]) : g?.modes?.[0]; };

// ───────── 화면들 ─────────
const MODES = [
  { id: 'play', name: '직접 플레이', desc: '화면에서 바로 하는 게임' },
  { id: 'record', name: '점수 기록', desc: '실물로 하고 점수만 입력' },
];

// 첫 화면: '직접 플레이' / '점수 기록' 두 개만 크게. 하던 게임이 있으면 아래에 이어 하기
async function viewHome() {
  const sessions = await store.listSessions();
  const playing = sessions.filter((s) => s.status === 'playing');
  await loadGames(playing.map((s) => s.gameId));
  const games = (m) => GAMES.filter((g) => g.modes.includes(m));
  $app.innerHTML = `<div class="mode-pick">${MODES.map((m) => `<a class="mode-card mode-${m.id}" href="#/games/${m.id}">
      <span class="mode-icons">${games(m.id).slice(0, 5).map((g) => gameIcon(g)).join('')}${games(m.id).length > 5 ? `<span class="more-n">+${games(m.id).length - 5}</span>` : ''}</span>
      <b>${m.name}</b>
      <span class="muted">${m.desc} · ${games(m.id).length}종</span>
    </a>`).join('')}</div>
    ${playing.length ? `<section class="card"><h2>이어 하기</h2>${playing.map(sessionRow).join('')}</section>` : ''}
    <p class="fan-note">본 페이지는 비영리 팬페이지입니다. 어떤 의미에서든 상업적 재사용은 금지합니다.</p>`;
}

// 즐겨찾기 (이 기기에 저장)
const FAV_KEY = 'bgscore:fav';
const getFavs = () => { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch { return []; } };
const isFav = (id) => getFavs().includes(id);
const toggleFav = (id) => { const f = getFavs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.unshift(id); localStorage.setItem(FAV_KEY, JSON.stringify(f)); return i < 0; };

// 고른 쪽(플레이/기록)의 게임 목록
async function viewGames(mode) {
  const m = MODES.find((x) => x.id === mode);
  if (!m) return viewNotFound();
  const sessions = (await store.listSessions()).filter((s) => getGame(s.gameId)?.modes?.includes(mode) && sessionMode(s) === mode);
  const playing = sessions.filter((s) => s.status === 'playing');
  const recent = sessions.filter((s) => s.status === 'finished').slice(0, 3);
  await loadGames([...playing, ...recent].map((s) => s.gameId));
  // 인원 필터: 혼자(1명 가능) · 둘이서 · 여럿(3명 이상) · 새 게임
  const FILTERS = [['all', '전체'], ['fav', '★ 즐겨찾기'], ['solo', '혼자'], ['two', '둘이서'], ['many', '여럿 (3명+)'], ['new', '새 게임'], ...Object.entries(SHOWS).map(([k, v]) => [k, `📺 ${v.name}`])];
  const fits = (g, f) => { const [a, b] = g.pl || [1, 8]; return f === 'fav' ? isFav(g.id) : f === 'solo' ? a === 1 : f === 'two' ? a <= 2 && b >= 2 : f === 'many' ? b >= 3 : f === 'new' ? !!g.isNew : SHOWS[f] ? showsOf(g.id).includes(f) : true; };
  // 검색: 이름·비슷한 게임 이름에서 (띄어쓰기 무시)
  let term = '';
  const norm = (x) => String(x || '').toLowerCase().replace(/\s+/g, '');
  const matches = (g) => !term || norm(g.name).includes(term) || norm(g.like).includes(term) || norm(g.id).includes(term) || showsOf(g.id).some((k) => norm(SHOWS[k].name).includes(term));
  let filter = localStorage.getItem('bgscore:gfilter') || 'all';
  const list = GAMES.filter((g) => g.modes.includes(mode));
  const shown = (k) => (k === 'new' ? list.some((g) => g.isNew) : k === 'fav' ? list.some((g) => isFav(g.id)) : SHOWS[k] ? list.some((g) => showsOf(g.id).includes(k)) : true);
  if (!FILTERS.some(([k]) => k === filter) || !shown(filter)) filter = 'all';
  // 최근에 한 게임 (같은 게임은 한 번만, 최대 6개)
  const recentIds = [...new Set(sessions.map((x) => x.gameId))].filter((id) => list.some((g) => g.id === id)).slice(0, 6);
  const plText = (g) => { if (!g.pl) return ''; const [a, b] = g.pl; return a === b ? `${a}명` : `${a}~${b}명`; };
  // 즐겨찾기한 게임이 먼저
  const ordered = () => { const f = getFavs(); return [...list].sort((x, y) => (f.includes(y.id) - f.includes(x.id))); };
  const tilesHtml = () => ordered().filter((g) => (term ? matches(g) : fits(g, filter))).map((g) => `<button type="button" class="game-tile" data-intro="${g.id}" data-mode="${mode}">${isFav(g.id) ? '<em class="fav-badge" aria-label="즐겨찾기">★</em>' : g.isNew ? '<em class="new-badge">NEW</em>' : ''}${gameIcon(g)}<span>${g.name}</span>${g.pl ? `<small class="tile-pl">${plText(g)}${g.pl[0] === 1 && g.pl[1] > 1 ? '<span class="solo-ok"> · 혼자 가능</span>' : ''}</small>` : ''}</button>`).join('') || (term ? '<p class="muted">찾는 게임이 없어요.</p>' : '<p class="muted">이 조건에 맞는 게임이 없어요.</p>');
  const recentHtml = () => (recentIds.length && !term ? `<div class="recent-row" aria-label="최근에 한 게임">${recentIds.map((id) => { const g = getGame(id); return `<button type="button" class="recent-tile" data-intro="${id}" data-mode="${mode}">${gameIcon(g, 'sm2')}<span>${esc(g.name)}</span></button>`; }).join('')}</div>` : '');
  // 인원 필터는 버튼, 예능별 필터는 드롭다운 하나로 (줄이 넘쳐 잘리지 않게)
  const showKeys = Object.keys(SHOWS).filter(shown);
  const filterHtml = () => `<div class="gfilter${term ? ' off' : ''}" role="tablist">${FILTERS.filter(([k]) => !SHOWS[k] && shown(k)).map(([k, l]) => `<button type="button" class="pill ${filter === k ? 'active' : ''}" data-gfilter="${k}" role="tab" aria-selected="${filter === k}">${l} <small>${list.filter((g) => fits(g, k)).length}</small></button>`).join('')}${showKeys.length ? `<select class="pill gshow ${SHOWS[filter] ? 'active' : ''}" id="gshow" aria-label="예능별 보기"><option value="">${isWork() ? '' : '📺 '}예능별</option>${showKeys.map((k) => `<option value="${k}" ${filter === k ? 'selected' : ''}>${esc(SHOWS[k].name)} (${list.filter((g) => fits(g, k)).length})</option>`).join('')}</select>` : ''}</div>`;
  const side = `${playing.length ? `<section class="card"><h2>진행 중</h2>${playing.map(sessionRow).join('')}</section>` : ''}
    ${recent.length ? `<section class="card"><h2>최근 기록 <a class="more" href="#/history">전체 보기</a></h2>${recent.map(sessionRow).join('')}</section>` : ''}`;
  $app.innerHTML = `<div class="seg mode-seg">${MODES.map((x) => `<a class="${x.id === mode ? 'on' : ''}" href="#/games/${x.id}">${x.name}</a>`).join('')}</div>
    <div class="games-layout ${side.trim() ? 'two' : ''}">
      <section class="card games-card"><div class="games-head"><h2>${m.name} <small class="muted">${list.length}종</small></h2><label class="gsearch"><span aria-hidden="true">🔍</span><input type="search" id="gsearch" placeholder="게임 찾기" autocomplete="off" enterkeyhint="search"></label></div><div id="grecent">${recentHtml()}</div><div id="gfilter">${filterHtml()}</div><div class="game-grid" id="ggrid">${tilesHtml()}</div></section>
      ${side.trim() ? `<div>${side}</div>` : ''}
    </div>`;
  $app.onclick = (e) => {
    const f = e.target.closest('[data-gfilter]');
    if (f) {
      filter = f.dataset.gfilter; localStorage.setItem('bgscore:gfilter', filter);
      document.getElementById('gfilter').innerHTML = filterHtml();
      document.getElementById('ggrid').innerHTML = tilesHtml();
      return;
    }
    const t = e.target.closest('[data-intro]');
    if (t) showIntro(t.dataset.intro, t.dataset.mode, { onFav: refresh });
  };
  const refresh = () => {
    if (!shown(filter)) filter = 'all';
    document.getElementById('gfilter').innerHTML = filterHtml();
    document.getElementById('grecent').innerHTML = recentHtml();
    document.getElementById('ggrid').innerHTML = tilesHtml();
  };
  $app.oninput = (e) => { if (e.target.id === 'gsearch') { term = norm(e.target.value); refresh(); } };
  $app.onchange = (e) => { if (e.target.id === 'gshow') { filter = e.target.value || 'all'; localStorage.setItem('bgscore:gfilter', filter); refresh(); } };
}

// 게임 소개 팝업: 소개 → (규칙 보기) 규칙을 한 장씩 넘겨 보기 → 시작. 폰에서는 아래에서 올라오는 시트
async function showIntro(id, mode, { onFav, rulesOnly = false } = {}) {
  const g = await loadGame(id);
  if (!g) return;
  const gd = g.guide || {};
  const rules = gd.rules || [];
  if (rulesOnly && !rules.length) { location.hash = `#/help/${g.id}`; return; }
  let step = rulesOnly ? 0 : -1; // -1: 소개, 0..: 규칙 한 장씩
  const hintsOn = () => document.documentElement.classList.contains('show-hints');
  const box = document.createElement('div');
  box.className = 'modal-back sheet-back';
  const pl = esc(gd.players || `${g.minPlayers}~${g.maxPlayers}명`);
  const render = () => {
    const inRules = step >= 0;
    box.innerHTML = `<div class="modal sheet" role="dialog" aria-modal="true" aria-labelledby="intro-title">
      <span class="sheet-grip" aria-hidden="true"></span>
      ${rulesOnly ? '' : `<button type="button" class="fav-btn ${isFav(g.id) ? 'on' : ''}" data-fav aria-pressed="${isFav(g.id)}" aria-label="즐겨찾기">${isFav(g.id) ? '★' : '☆'}</button>`}
      <a class="qbtn modal-q" href="#/help/${g.id}" aria-label="게임 룰과 팁 전체 보기">?</a>
      ${inRules ? '' : gameIcon(g, 'big')}
      <h2 id="intro-title">${g.name}${g.modes.length > 1 ? ` <small class="muted">${MODE_NAME[mode]}</small>` : ''}</h2>
      ${inRules ? `<div class="rule-step"><span class="rule-n">규칙 ${step + 1} / ${rules.length}</span>
          <p class="rule-text">${esc(rules[step])}</p>
          <div class="rule-dots" aria-hidden="true">${rules.map((_, k) => `<i class="${k === step ? 'on' : ''}"></i>`).join('')}</div></div>
        ${rulesOnly ? `<label class="hint-toggle"><input type="checkbox" data-hints ${hintsOn() ? 'checked' : ''}> 게임 화면에 안내 문구 보이기</label>` : ''}
        <div class="modal-actions">
          ${rulesOnly ? (step > 0 ? '<button type="button" class="btn" data-prev>‹ 이전</button>' : '') : `<button type="button" class="btn" data-prev>${step === 0 ? '소개로' : '‹ 이전'}</button>`}
          ${step < rules.length - 1 ? '<button type="button" class="btn" data-next>다음 ›</button>' : ''}
          ${rulesOnly ? '<button type="button" class="btn primary" data-close>닫기</button>' : '<button type="button" class="btn primary" data-go>시작</button>'}
        </div>`
        : `<p class="meta">${pl}${gd.time ? ` · ${esc(gd.time)}` : ''}</p>
        ${showLines(g.id).map((x) => `<p class="like-note show-note"><span class="emo">📺 </span>${esc(x)}</p>`).join('')}
        ${gd.intro ? `<p class="intro">${esc(gd.intro)}</p>` : ''}
        <div class="modal-actions">
          <button type="button" class="btn" data-close>취소</button>
          ${rules.length ? `<button type="button" class="btn" data-next>규칙 보기 <small>${rules.length}장</small></button>` : ''}
          <button type="button" class="btn primary" data-go>시작</button>
        </div>`}
    </div>`;
    (box.querySelector('[data-next]') || box.querySelector('[data-go]') || box.querySelector('[data-close]')).focus();
  };
  const close = () => { box.remove(); removeEventListener('keydown', onKey); removeEventListener('hashchange', close); };
  const go = () => { close(); location.hash = `#/new/${g.id}${g.modes.length > 1 ? `?mode=${mode}` : ''}`; };
  const move = (k) => { const n = Math.max(rulesOnly ? 0 : -1, Math.min(rules.length - 1, step + k)); if (n !== step) { step = n; render(); } };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
  };
  box.onclick = (e) => {
    if (e.target.closest('[data-fav]')) { const on = toggleFav(g.id); toast(on ? '즐겨찾기에 넣었어요' : '즐겨찾기에서 뺐어요'); render(); onFav?.(); return; }
    if (e.target.closest('[data-hints]')) { setHints(e.target.closest('[data-hints]').checked); return; }
    if (e.target === box || e.target.closest('[data-close]')) close();
    else if (e.target.closest('[data-go]')) go();
    else if (e.target.closest('[data-next]')) move(1);
    else if (e.target.closest('[data-prev]')) move(-1);
  };
  // 폰: 좌우로 밀어서 규칙 넘기기
  let sx = null;
  box.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => { if (sx == null || step < 0 || e.target.closest('input,label')) return; const dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1); });
  addEventListener('keydown', onKey);
  addEventListener('hashchange', close);
  document.body.appendChild(box);
  render();
}

// 도움말: 게임별 소개 · 진행 방법 · 점수 계산 · 팁
async function viewHelp(gameId) {
  const g = await loadGame(getGame(gameId) ? gameId : GAMES[0].id);
  const gd = g.guide || {};
  const list = (items) => `<ul class="help-list">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  $app.innerHTML = `<section class="card help">
    <div class="card-head"><h2>도움말</h2>${navSelect(GAMES.map((x) => [`#/help/${x.id}`, x.name]), `#/help/${g.id}`)}</div>
    <div class="help-head">
      ${gameIcon(g, 'big')}
      <div><h3>${g.name}</h3><p class="muted">${esc(gd.players || `${g.minPlayers}~${g.maxPlayers}명`)}${gd.time ? ` · ${esc(gd.time)}` : ''}</p>${showLines(g.id).map((x) => `<p class="like-note show-note"><span class="emo">📺 </span>${esc(x)}</p>`).join('')}</div>
    </div>
    ${gd.intro ? `<p class="intro">${esc(gd.intro)}</p>` : ''}
    ${gd.rules?.length ? `<h3>진행 방법</h3>${list(gd.rules)}` : ''}
    ${gd.scoring?.length ? `<h3>점수 계산</h3>${list(gd.scoring)}` : ''}
    ${gd.tips?.length ? `<h3>팁</h3>${list(gd.tips)}` : ''}
    ${!gd.intro && !gd.rules ? '<p class="muted">이 게임의 도움말은 준비 중이에요.</p>' : ''}
    <p class="muted note">게임을 빨리 익히기 위한 요약이에요. 에디션마다 세부 규칙이 다를 수 있으니, 애매할 땐 가지고 있는 룰북을 기준으로 해 주세요.</p>
    <div class="help-start">${g.modes.map((m) => `<a class="btn primary" href="#/new/${g.id}${g.modes.length > 1 ? `?mode=${m}` : ''}">${g.name} ${g.modes.length > 1 ? MODE_NAME[m] + ' ' : ''}시작</a>`).join('')}</div>
  </section>`;
}

// 앱 정보 · 업데이트 (오른쪽 위 메뉴에서)
function viewAbout() {
  $app.innerHTML = appInfoHtml();
  bindAppInfo($app);
}

// 게임 모듈이 totalLabel(total) 을 주면 숫자 대신 그 글자로 표시 (예: 클루 '정답')
const totalText = (g, t) => (g?.totalLabel ? g.totalLabel(t) : t);

// 목록 한 줄 (게임 모듈을 미리 loadGames 로 불러 둔 뒤 사용)
function sessionRow(s) {
  const g = getGame(s.gameId);
  const rk = ranks(s.totals || []);
  const order = s.players.map((p, i) => ({ name: p.name, total: s.totals?.[i] ?? 0, rank: rk[i] })).sort((a, b) => a.rank - b.rank);
  const done = s.status === 'finished';
  return `<a class="srow" href="#/play/${s.id}">
    <div class="srow-head">${gameIcon(g, 'sm')}<b>${esc(g?.name || s.gameId)}</b>${g?.modes?.length > 1 ? `<span class="tag">${MODE_NAME[sessionMode(s)]}</span>` : ''} <span class="muted">${fmtDate(s.createdAt)}${s.settings?.startRound ? ` · ${s.settings.startRound}~${s.settings.endRound}R` : ''}</span>
      ${s.status === 'playing' ? '<span class="badge">진행 중</span>' : ''}
      ${s.pending ? '<span class="badge pending" title="이 기기에만 있어요. 인터넷이 연결되면 자동으로 서버에 올라가요">서버 저장 대기</span>' : ''}
      ${s.shared ? `<span class="badge shared">공유받음${s.ownerName ? ' · ' + esc(s.ownerName) : ''}</span>` : ''}</div>
    <div class="srow-players">${order.map((o) => `<span class="${o.rank === 1 && done ? 'winner' : ''}">${esc(o.name)} ${totalText(g, o.total)}</span>`).join('')}</div>
  </a>`;
}

async function viewNew(gameId) {
  const g = await loadGame(gameId);
  if (!g) return viewNotFound();
  rememberGame(gameId);
  const mode = g.modes.length > 1 ? (g.modes.includes(query().get('mode')) ? query().get('mode') : g.modes[0]) : g.modes[0];
  const minP = g.minPlayersFor ? g.minPlayersFor(mode) : g.minPlayers; // 모드마다 최소 인원이 다른 게임 (체스 기록하기는 2명)
  let players = await store.listPlayers();
  const selected = [];
  const settings = Object.fromEntries(g.settingsFields.map((f) => [f.key, f.default]));
  // 설정은 드롭다운으로 (범위가 너무 넓은 숫자만 직접 입력)
  const fieldOpts = (f) => (f.options ? f.options.map((o) => [String(o.value), o.label])
    : f.max - f.min <= 30 ? Array.from({ length: f.max - f.min + 1 }, (_, i) => [String(f.min + i), String(f.min + i)]) : null);
  const fieldHtml = (f) => {
    const opts = fieldOpts(f);
    return `<label class="setting"><span>${f.label}</span>${opts
      ? selectHtml(`data-set="${f.key}"`, opts, String(settings[f.key]))
      : `<input type="number" data-set="${f.key}" value="${settings[f.key]}" min="${f.min}" max="${f.max}" inputmode="numeric">`}</label>`;
  };

  const draw = () => {
    $app.innerHTML = `
      <section class="card">
        <h2>${gameIcon(g, 'sm')} ${g.name}${g.modes.length > 1 ? ` <span class="tag">${MODE_NAME[mode]}</span>` : ''} 새 게임 ${tipBtn()}</h2>
        ${tipBody(`<p>${g.pickHint ? esc(g.pickHint) : `참가자를 순서대로 눌러 주세요 (${minP}~${g.maxPlayers}명). 누른 순서가 자리 순서가 됩니다.`}</p><a href="#/help/${g.id}">${g.name} 룰과 팁 보기</a>`)}
        <p class="pick-count muted">참가자 ${minP === g.maxPlayers ? minP : `${minP}~${g.maxPlayers}`}명 · 누른 순서가 자리 순서</p>
        <div class="chips">
          ${players.map((p) => { const i = selected.indexOf(p.id); return `<button class="chip ${i >= 0 ? 'on' : ''}" data-pick="${p.id}">${i >= 0 ? `<i>${i + 1}</i>` : ''}${esc(p.name)}</button>`; }).join('')}
        </div>
        <form class="inline" id="addp"><input name="n" placeholder="새 참가자 이름" maxlength="20" autocomplete="off"><button class="btn">추가</button></form>
        ${g.settingsFields.filter((f) => !f.show || f.show({ count: selected.length, settings, mode })).map(fieldHtml).join('')}
        <button class="btn primary block" id="start" ${selected.length < minP ? 'disabled' : ''}>게임 시작 (${selected.length}명)</button>
      </section>`;
  };
  draw();

  $app.onclick = async (e) => {
    const b = e.target.closest('[data-pick]');
    if (b) {
      const id = b.dataset.pick; const i = selected.indexOf(id);
      if (i >= 0) selected.splice(i, 1); else if (selected.length < g.maxPlayers) selected.push(id);
      draw(); return;
    }
    const o = e.target.closest('[data-opt]');
    if (o) { const f = g.settingsFields.find((x) => x.key === o.dataset.opt); settings[f.key] = f.options.find((x) => String(x.value) === o.dataset.val).value; draw(); return; }
    if (e.target.id === 'start') {
      const picked = selected.map((id) => players.find((p) => p.id === id)).map((p) => ({ id: p.id, name: p.name, email: p.email || null }));
      const ps = g.preparePlayers ? g.preparePlayers(picked, { ...settings, mode }) : picked; // 예: 체스 1명이면 컴퓨터 추가
      const now = Date.now();
      const st = { ...settings };
      if (g.modes.length > 1) st.mode = mode;
      const s = { gameId: g.id, players: ps, playerIds: ps.map((p) => p.id), settings: st, status: 'playing', createdAt: now, updatedAt: now };
      s.data = g.initData(ps, s.settings);
      s.totals = g.computeTotals(s);
      e.target.disabled = true;
      const created = await store.createSession(s);
      location.hash = `#/play/${created.id}`;
    }
  };
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.n.value.trim();
    if (!name) return;
    if (players.some((p) => p.name === name)) { toast('이미 있는 이름이에요'); return; }
    const p = await store.addPlayer(name);
    players = [...players, p];
    if (selected.length < g.maxPlayers) selected.push(p.id);
    draw();
  };
  $app.onchange = (e) => {
    const k = e.target.dataset.set;
    if (k) {
      const f = g.settingsFields.find((x) => x.key === k);
      if (f.options) { settings[k] = f.options.find((o) => String(o.value) === e.target.value).value; draw(); return; }
      settings[k] = Math.max(f.min, Math.min(f.max, Number(e.target.value) || f.default));
      g.normalizeSettings?.(settings, k);
      draw();
    }
  };
}

// 업적 메달: 도트 그림이 있으면 그림, 없으면 글자 하나
const medalHtml = (a, size = 'art-sm') => (hasArt(`ac-${a.id}`) ? `<span class="medal has-art">${art(`ac-${a.id}`, size)}</span>` : `<span class="medal">${esc(a.mark)}</span>`);

// 새로 얻은 업적 알림
function showBadges(list) {
  if (!list.length || isWork()) return; // 업무 모드에서는 업적 팝업 안 띄움
  const box = document.createElement('div');
  box.className = 'modal-back';
  box.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
    <h2>새 업적</h2>
    <ul class="badge-new">${list.map((x) => `<li>${medalHtml(x.a, 'art-md')}<div><b>${esc(x.name)} · ${esc(x.a.name)}</b><small class="muted">${esc(x.a.desc)}</small></div></li>`).join('')}</ul>
    <div class="modal-actions one"><button type="button" class="btn primary" data-close>확인</button></div>
  </div>`;
  box.onclick = (e) => { if (e.target === box || e.target.closest('[data-close]')) box.remove(); };
  document.body.appendChild(box);
}

async function viewPlay(id) {
  stopWatching();
  const s = await store.getSession(id);
  if (!s) return viewNotFound();
  const g = await loadGame(s.gameId);
  if (!g) return viewNotFound();
  rememberGame(s.gameId);
  const backHref = `#/games/${sessionMode(s) || 'play'}`; // 이 게임이 있는 목록(직접 플레이 / 점수 기록)
  $app.innerHTML = `<div class="play-top">
      <h2><a class="back" href="${backHref}" aria-label="게임 목록으로">‹</a>${gameIcon(g, 'sm')} ${g.name}${g.modes.length > 1 ? ` <span class="tag">${MODE_NAME[sessionMode(s)]}</span>` : ''} <span class="muted pdate">${fmtDate(s.createdAt)}</span></h2>
      <div class="actions">
        ${s.shared ? `<span class="badge shared">${esc(s.ownerName || '다른 계정')}님이 공유</span>` : ''}
        <button type="button" class="qbtn play-q" data-act="rules" aria-label="규칙과 안내 보기">?</button>
        ${menuHtml([
          { href: `#/help/${g.id}`, label: '룰과 팁' },
          s.status === 'finished' && { act: 'reopen', label: '다시 수정' },
          !s.shared && { act: 'del', label: '이 게임 삭제', danger: true },
        ], { cls: 'right' })}
      </div>
    </div>
    <div id="result"></div><div id="board"></div>`;

  const showResult = () => {
    const box = document.getElementById('result');
    if (s.status !== 'finished') { box.innerHTML = ''; return; }
    const rk = ranks(s.totals);
    const order = s.players.map((p, i) => ({ name: p.name, total: s.totals[i], rank: rk[i] })).sort((a, b) => a.rank - b.rank);
    // 결과 그림: 컴퓨터와 혼자 했으면 이김/짐, 모두 같은 순위면 무승부, 여럿이면 우승 축하
    const humans = s.players.map((p, i) => i).filter((i) => !isCpu(s.players[i]));
    const allTie = rk.every((r) => r === rk[0]) && s.players.length > 1;
    const resId = allTie ? 'res-draw' : humans.length === 1 && humans.length < s.players.length ? (rk[humans[0]] === 1 ? 'res-win' : 'res-lose') : 'res-win';
    box.innerHTML = `<section class="card result"><div class="res-art">${art(resId, 'art-lg')}</div><h3>최종 결과</h3><ol class="podium">${order.map((o) => `<li><span class="rk ${o.rank === 1 ? 'first' : ''}">${g.totalLabel && o.rank !== 1 ? '' : o.rank + '위'}</span>${esc(o.name)}<b>${g.totalLabel ? g.totalLabel(o.total) : o.total + '점'}</b></li>`).join('')}</ol>
      <div class="result-actions">
        ${!s.shared ? '<button type="button" class="btn primary" data-again>한 판 더</button>' : ''}
        <a class="btn" href="${backHref}">게임 목록</a>
        <a class="btn" href="#/">처음 화면</a>
      </div></section>`;
    const again = box.querySelector('[data-again]');
    if (again) again.onclick = async () => {
      // 같은 사람·같은 설정으로 새 판 (오늘의 문제는 새 문제로)
      again.disabled = true;
      const now = Date.now();
      const settings = { ...(s.settings || {}) };
      if (settings.daily) settings.daily = false;
      const n = { gameId: g.id, players: s.players, playerIds: s.playerIds || s.players.map((p) => p.id), settings, status: 'playing', createdAt: now, updatedAt: now };
      n.data = g.initData(n.players, n.settings);
      n.totals = g.computeTotals(n);
      try { const created = await store.createSession(n); location.hash = `#/play/${created.id}`; }
      catch (err) { console.error(err); toast('새 판을 만들지 못했어요: ' + err.message); again.disabled = false; }
    };
  };

  // 저장: 이 화면이 보고 있던 rev 를 함께 보냄. 다른 기기가 먼저 고쳤으면 거절되고 최신 기록을 다시 불러옴
  let alive = true; // 다른 화면으로 바뀌면 false → 늦게 도착한 저장 예약은 버림
  let conflicted = false;
  const save = async (patch) => {
    const base = s.rev || 0;
    s.rev = base + 1; // 바로 올려 둬야 연달아 저장할 때도 순서가 맞음
    try { await store.updateSession(s.id, { ...patch, updatedAt: Date.now() }, base); }
    catch (err) {
      if (err.code === 'conflict') {
        if (conflicted) return; // 대기 중이던 저장이 줄줄이 거절돼도 한 번만 알림
        conflicted = true; alive = false;
        toast('다른 기기에서 먼저 바뀐 기록이라 최신 내용을 불러왔어요');
        if (location.hash === `#/play/${s.id}`) viewPlay(s.id);
        return;
      }
      s.rev = base;
      console.error(err); toast('저장 실패: ' + err.message);
      throw err;
    }
  };
  const persist = debounce(() => { if (alive) save({ data: s.data, totals: s.totals }).catch(() => {}); }, 400);

  // 개인 노트(클루·다빈치 코드 등): 내 계정에만 저장, 다른 참가자는 볼 수 없음
  const saveNote = debounce(async (n) => {
    try { await store.setNote(s.id, { ...n, updatedAt: Date.now() }); }
    catch (err) { console.error(err); toast('노트 저장 실패: ' + err.message); }
  }, 500);
  const note = { load: () => store.getNote(s.id), save: saveNote, private: store.mode === 'firebase' };

  // 오늘의 문제를 이미 도전했으면 이 판은 연습 (claimDaily)
  const practiceNote = () => { s.totals = g.computeTotals(s); persist(); toast('오늘 이미 도전한 문제예요. 이 판은 연습이라 오늘의 문제 순위에 올라가지 않아요.'); };

  let gameWatches = false;
  const render = () => {
    showResult();
    g.renderPlay(document.getElementById('board'), s, {
      note,
      me: store.user,
      save: () => { s.totals = g.computeTotals(s); persist(); claimDaily(s, g, practiceNote); },
      online: store.mode === 'firebase' && !store.guest && !!store.user,
      toast,
      reload: () => viewPlay(s.id),
      // 다른 기기에서 바뀐 내용을 실시간으로 받기 (Firestore 일 때만)
      watch: store.watchSession && store.mode === 'firebase' ? (cb) => {
        if (unwatch) { unwatch(); unwatch = null; }
        gameWatches = true;
        // 게임이 받은 최신 내용 기준으로 rev 도 맞춰 둠 (안 그러면 다음 저장이 충돌로 거절됨)
        unwatch = store.watchSession(s.id, (remote) => { cb(remote); if ((remote.rev || 0) > (s.rev || 0)) s.rev = remote.rev; });
      } : null,
      finish: async ({ ask = true } = {}) => {
        s.totals = g.computeTotals(s);
        // 게임 모듈이 incompleteCount(session) 를 주면 그 값을 사용 (roundLabel: '판', '국' 등. 없으면 '빈 칸' 단위)
        const incomplete = g.incompleteCount ? g.incompleteCount(s) : (s.data.rounds || []).filter((r) => r.wins?.some((w) => w == null)).length;
        const unit = g.roundLabel || '라운드';
        const josa = (unit.charCodeAt(unit.length - 1) - 0xac00) % 28 ? '이' : '가'; // 받침 있으면 '이'
        const what = g.incompleteCount && !g.roundLabel ? '비어 있는 칸이' : `입력이 덜 된 ${unit}${josa}`;
        const msg = incomplete ? `아직 ${what} ${incomplete}개 있어요. 그래도 종료하고 전적에 기록할까요?` : '게임을 종료하고 전적에 기록할까요?';
        if (ask && !confirm(msg)) return;
        // 업적: 종료 전후를 비교해 새로 얻은 것만 알림
        let before = null;
        try { const all = await store.listSessions(); await loadGames(all.map((x) => x.gameId)); before = { all: all.filter((x) => x.id !== s.id) }; } catch (err) { console.error(err); }
        s.status = 'finished'; s.finishedAt = Date.now();
        try { await save({ data: s.data, totals: s.totals, status: s.status, finishedAt: s.finishedAt }); }
        catch { s.status = 'playing'; s.finishedAt = null; return; }
        if (conflicted) return;
        toast('전적에 기록했어요');
        if (s.data?.daily) publishDaily([s], s.data.daily);
        await viewPlay(s.id);
        if (before) showBadges(newlyEarned(before.all, s));
      },
    });
  };
  render();
  fitPlay();
  claimDaily(s, g, practiceNote);
  cpuLevel = levelOf(s);
  watchHints(document.getElementById('board'));
  gestureTip(g);

  // 다른 기기에서 이 기록이 바뀌면 (게임이 직접 받지 않는 경우) 화면을 최신으로 바꿈
  //  → 오래된 화면에서 입력해 최신 기록을 덮어쓰는 일을 미리 막음. 내 기기의 저장 알림(rev 가 같음)은 무시
  if (store.watchSession && store.mode === 'firebase') {
    unstale = store.watchSession(s.id, (remote) => {
      if (gameWatches || !alive || remote.pending || (remote.rev || 0) <= (s.rev || 0)) return;
      if (remote.updatedBy === deviceId) return; // 같은 기기의 다른 탭: 저장 시 rev 검사로 지켜짐
      alive = false;
      toast('다른 기기에서 바뀐 내용을 불러왔어요');
      viewPlay(s.id);
    });
  }

  setHelp(g.id);
  $app.querySelector('.play-top [data-act="rules"]').onclick = () => showIntro(g.id, sessionMode(s), { rulesOnly: true });
  const del = $app.querySelector('.play-top [data-act="del"]');
  if (del) del.onclick = async () => {
    if (!confirm('이 게임 기록을 삭제할까요? 되돌릴 수 없어요.')) return;
    await store.deleteSession(s.id); location.hash = '#/';
  };
  const re = $app.querySelector('.play-top [data-act="reopen"]');
  if (re) re.onclick = async () => {
    try { await save({ status: 'playing' }); } catch { return; }
    if (!conflicted) { s.status = 'playing'; viewPlay(s.id); }
  };
  $app.onclick = null; $app.onsubmit = null; $app.onchange = null;
}

// ───── 게임 화면의 안내 문구 ─────
// 게임마다 판 아래에 '○○을 누르세요' 같은 안내가 있는데, 폰에서는 이 글 때문에 버튼이 밀려 스크롤이 생김.
// 문장으로 된 긴 안내(…요/…세요)는 기본으로 숨기고, 게임 화면 위 ? 버튼 → '안내 문구 보이기'로 켤 수 있게.
// 점수·차례·결과 같은 상태 글은 그대로 둠. 맨 아래 버튼 줄(.chess-actions)은 폰에서 화면 아래에 붙도록 dock 표시.
const HINT_KEY = 'bgscore:hints';
function setHints(on) {
  document.documentElement.classList.toggle('show-hints', !!on);
  try { localStorage.setItem(HINT_KEY, on ? '1' : '0'); } catch {}
}
const HINT_SEL = 'p.muted, p.center.muted, [class$="-help"], .sl-help, .sc-hint';
const HINT_RE = /(요|세요|돼요|어요|해요|예요|에요)[.!)]?\s*$/;
let cpuLevel = 1;
const CPU_NAME_SEL = 'b, strong, .sl-name, [class$="-name"], [class*="-name "], .pk-name';
function tagHints(root) {
  // 컴퓨터 이름 앞에 실력별 얼굴(쉬움·보통·어려움)
  root.querySelectorAll(CPU_NAME_SEL).forEach((el) => {
    if (el.dataset.cpu) return;
    el.dataset.cpu = '1';
    const first = el.firstChild;
    if (first?.nodeType === 3 && /^\s*컴퓨터/.test(first.textContent)) el.insertAdjacentHTML('afterbegin', art(`cpu${cpuLevel}`, 'art-sm cpu-face'));
  });
  root.querySelectorAll(HINT_SEL).forEach((el) => {
    if (el.classList.contains('hint-tag') || el.classList.contains('hint-keep')) return;
    const t = el.textContent.trim();
    const long = t.length >= 24 && HINT_RE.test(t) && !/생각|굴리는 중|불러오는 중/.test(t);
    if (long && !el.querySelector('button,input,select,a')) el.classList.add('hint-tag');
    else el.classList.add('hint-keep');
  });
  const acts = [...root.querySelectorAll('.chess-actions')].filter((a) => a.offsetParent && a.querySelector('button,.btn'));
  root.querySelectorAll('.chess-actions.dock').forEach((a) => { if (a !== acts.at(-1)) a.classList.remove('dock'); });
  acts.at(-1)?.classList.add('dock');
}
let hintObs = null;
function watchHints(root) {
  hintObs?.disconnect();
  if (!root) return;
  let queued = false;
  tagHints(root);
  hintObs = new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; tagHints(root); }); });
  hintObs.observe(root, { childList: true, subtree: true });
}

// 길게 누르기 같은 숨은 조작: 그 게임을 처음 열 때 한 번만 알려 줌 (GAME_META 의 gesture)
function gestureTip(g) {
  if (!g.gesture) return;
  const key = 'bgscore:gtip:' + g.id;
  try { if (localStorage.getItem(key)) return; localStorage.setItem(key, '1'); } catch { return; }
  const el = document.createElement('div');
  el.className = 'gesture-tip';
  el.innerHTML = `<span>💡 ${esc(g.gesture)}</span><button type="button" class="btn small">알겠어요</button>`;
  el.querySelector('button').onclick = () => el.remove();
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 9000);
  addEventListener('hashchange', () => el.remove(), { once: true });
}

// 노트북·PC: 게임판이 시작하는 높이를 재서 CSS(--fit-top)로 넘김 → 남은 높이에 판을 맞춰 스크롤 없이
function fitPlay() {
  $app.classList.add('fit');
  const board = document.getElementById('board');
  if (!board) return;
  $app.style.setProperty('--fit-top', `${Math.round(board.getBoundingClientRect().top + scrollY)}px`);
}
addEventListener('resize', debounce(() => { if ($app.classList.contains('fit')) fitPlay(); }, 150));

// 기록 화면 맨 위: 이 기록이 서버(계정)에 저장돼 다른 기기에서도 보이는지 알려 줌
let unSync = null;
async function syncCardHtml() {
  if (store.mode === 'local' && !store.guest) return '<div class="sync-card warn-card">이 브라우저에만 저장돼요 (서버 설정 없음).</div>';
  if (store.guest) {
    return `<div class="sync-card warn-card">
      <b>게스트 기록은 이 기기에만 있어요.</b> 다른 기기에서 보려면 로그인하세요. 로그인하면 이 기기의 기록을 계정으로 옮겨 드려요.
      <button class="btn primary small" id="sync-login">Google로 로그인</button></div>`;
  }
  const { sessions: n } = store.guestDataCount ? await store.guestDataCount() : { sessions: 0 };
  const email = esc(store.user?.email || '');
  return `${n ? `<div class="sync-card warn-card">
      <b>이 기기에만 있는 게스트 기록 ${n}개</b>가 있어요. 계정으로 올리면 다른 기기에서도 보여요.
      <button class="btn primary small" id="sync-import">계정으로 올리기</button></div>` : ''}
    <div class="sync-card" id="sync-state"></div>
    <p class="muted sync-note">${email ? `<b>${email}</b> 계정으로 로그인한 모든 기기에서 같은 기록이 보여요.` : ''} 다른 기기에서 기록이 안 보이면 같은 계정으로 로그인했는지 확인해 주세요.</p>`;
}
function bindSyncCard() {
  const li = document.getElementById('sync-login');
  if (li) li.onclick = () => store.signIn().catch((e) => toast(e.message));
  const im = document.getElementById('sync-import');
  if (im) im.onclick = async () => {
    im.disabled = true; im.textContent = '올리는 중…';
    try { const n = await store.importGuestData(); toast(`게임 ${n}개를 계정으로 옮겼어요`); viewHistory(); }
    catch (e) { console.error(e); toast('옮기기 실패: ' + e.message); im.disabled = false; im.textContent = '다시 시도'; }
  };
  if (unSync) { unSync(); unSync = null; }
  const el = document.getElementById('sync-state');
  if (!el || !store.onSync) return;
  let off = null;
  const cb = ({ pending, ready }) => {
    if (!el.isConnected) { off?.(); return; }
    el.className = 'sync-card ' + (pending ? 'warn-card' : 'ok-card');
    el.innerHTML = !ready ? '서버와 연결하는 중…'
      : pending ? `<b>${pending}개 기록을 서버에 올리는 중이에요.</b> 인터넷이 연결되면 자동으로 올라가요. 올라가기 전에는 다른 기기에서 안 보여요.`
        : '✓ 모든 기록이 서버에 저장됐어요.';
  };
  off = unSync = store.onSync(cb);
}

async function viewHistory() {
  const sessions = await store.listSessions();
  const filter = query().get('game') || '';
  const list = sessions.filter((s) => !filter || s.gameId === filter);
  await loadGames(list.map((s) => s.gameId));
  $app.innerHTML = `<section class="card">
    <div class="card-head"><h2>기록</h2>${navSelect([['#/history', '모든 게임'], ...GAMES.map((g) => [`#/history?game=${g.id}`, g.name])], filter ? `#/history?game=${filter}` : '#/history')}</div>
    ${list.length ? list.map(sessionRow).join('') : '<p class="muted">기록이 없어요.</p>'}
  </section>`;
  // 동기화 안내는 기록 목록 위에 따로 붙임 (게스트 기록 수를 세는 동안 목록을 먼저 보여 줌)
  const sync = await syncCardHtml();
  if (!location.hash.startsWith('#/history')) return;
  $app.insertAdjacentHTML('afterbegin', sync);
  bindSyncCard();
}

// 전적: 순위표 · 상대 전적 · 레이팅 · 업적
const STAT_TABS = [['table', '순위표'], ['h2h', '상대 전적'], ['elo', '레이팅'], ['badges', '업적'], ['daily', '오늘의 문제']];
const statTabs = () => STAT_TABS.filter(([k]) => k !== 'daily' || store.canFriends?.());
const canFriends = () => !!store.canFriends?.();

// '친구만' 보기에 넣을 사람: 나 + 친구 (참가자에 연결된 이메일로 알아봄)
async function friendScope(players) {
  const friends = await store.listFriends().catch((e) => { console.error(e); return null; });
  if (!friends) return null;
  const myEmail = (store.user?.email || '').toLowerCase();
  const lc = (e) => String(e || '').trim().toLowerCase();
  const emails = new Set([myEmail, ...friends.map((f) => lc(f.email))].filter(Boolean));
  const linked = new Set(players.map((p) => lc(p.email)).filter(Boolean));
  // 내 참가자 id → 지금 연결된 이메일 (게임 기록에 이메일이 안 남아 있어도 지금 연결 기준으로 알아봄)
  const emailOfId = new Map(players.filter((p) => p.email).map((p) => [p.id, lc(p.email)]));
  // 남이 만든 게임에서 이메일 없는 자리는 이름으로 알아봄: 내가 친구에게 연결한 참가자 이름, 친구 계정 이름, 내 이름
  const emailOfName = new Map();
  const addName = (n, e) => { n = String(n || '').trim(); if (n && e && emails.has(e) && !emailOfName.has(n)) emailOfName.set(n, e); };
  players.forEach((p) => addName(p.name, lc(p.email)));
  friends.forEach((f) => addName(f.name, lc(f.email)));
  addName(store.user?.displayName, myEmail);
  const resolve = (s, p) => {
    let e = !s.shared && emailOfId.has(p.id) ? emailOfId.get(p.id) : lc(p.email);
    if (!e && s.shared) e = emailOfName.get(String(p.name || '').trim()) || '';
    return e && emails.has(e) ? 'e:' + e : null;
  };
  return { keys: resolve, friends, meLinked: linked.has(myEmail), unlinked: friends.filter((f) => !f.email || !linked.has(lc(f.email))) };
}

// 전적 '기준'으로 고를 수 있는 사람: 이 게임(또는 모든 게임) 완료 판에 참가한 사람. 내 계정 이메일이 연결된 참가자는 '나'
const WHO_KEY = 'bgscore:statsWho';
function whoChoices(sessions, gameId, activeIds) {
  const myKey = store.user?.email ? 'e:' + store.user.email.toLowerCase() : null;
  const m = new Map();
  for (const s of rankedSessions(sessions, { gameId: gameId || null })) {
    for (const x of seats(s, activeIds)) {
      const o = m.get(x.key) || { key: x.key, name: x.name, n: 0, me: x.key === myKey };
      o.name = x.name; o.n++; m.set(x.key, o);
    }
  }
  return [...m.values()].sort((a, b) => b.me - a.me || b.n - a.n);
}

async function viewStats() {
  const q = query();
  const tab = statTabs().some(([k]) => k === q.get('tab')) ? q.get('tab') : 'table';
  // 전적 계산은 목록 정보(이름·무승부 규칙)만 쓰므로 게임 모듈을 받지 않음
  if (tab === 'daily') return viewDailyBoard(await store.listSessions());
  const [allSessions, players, meta] = await Promise.all([store.listSessions(), store.listPlayers(), store.getMeta()]);
  const allowAll = tab === 'h2h' || tab === 'badges';
  let gameId = q.get('game') || (allowAll ? '' : GAMES[0].id);
  if (!allowAll && !gameId) gameId = GAMES[0].id;
  const g = gameId ? getGame(gameId) : null;
  const resetMap = meta.statsResetAt || {};
  const since = gameId ? resetMap[gameId] || 0 : 0;
  const activeIds = new Set(players.map((p) => p.id));
  // 친구만: 나와 친구로 맺은 사람끼리만 순위·상대 전적·레이팅을 계산
  const scoped = canFriends() && tab !== 'badges' && q.get('scope') === 'friends';
  const fsc = scoped ? await friendScope(players) : null;
  const only = fsc ? fsc.keys : null;
  const scopeQ = scoped ? '&scope=friends' : '';
  // 기준: 이 사람이 참가한 판만 집계 (예: 아이패드에 내 계정으로 남의 게임을 기록해 둔 경우 '나'를 고르면 내가 한 판만)
  //  이 기기에 기억해 둠. 업적 탭은 사람별로 따로 보여 주므로 적용하지 않음
  const whoAll = tab === 'badges' ? [] : whoChoices(allSessions, gameId, activeIds);
  const whoSaved = localStorage.getItem(WHO_KEY) || '';
  const who = whoAll.some((x) => x.key === whoSaved) ? whoSaved : '';
  const sessions = who ? allSessions.filter((s) => s.status === 'finished' && Array.isArray(s.totals) && seats(s, activeIds).some((x) => x.key === who)) : allSessions;
  const link = (o) => { const p = new URLSearchParams({ tab, ...(gameId ? { game: gameId } : {}), ...(scoped ? { scope: 'friends' } : {}), ...o }); [...p.entries()].forEach(([k, v]) => { if (!v) p.delete(k); }); return '#/stats?' + p; };

  let body = '';
  let tip = '';
  if (tab === 'table') {
    const stats = computeStats(sessions, gameId, { since, activeIds, only });
    const games = rankedSessions(sessions, { gameId, sinceMap: resetMap }).length;
    body = `<p class="muted">${g.name} 완료 게임 ${games}판${since ? ` · ${fmtDate(since)} 초기화 이후` : ''}</p>
    ${stats.length ? (g.tieIsNoWin ? `<div class="table-wrap"><table class="stats">
      <thead><tr><th>#</th><th>이름</th><th>판수</th><th>승</th><th>무</th><th>패</th><th>승률</th></tr></thead>
      <tbody>${stats.map((st, i) => `<tr><td>${i + 1}</td><td><button type="button" class="name-btn" data-person="${esc(st.key)}" title="이 사람의 전적 보기·지우기"><b>${esc(st.name)}</b></button></td><td>${st.played}</td><td>${st.wins}</td><td>${st.draws}</td><td>${st.played - st.wins - st.draws}</td><td>${Math.round(st.winRate * 100)}%</td></tr>`).join('')}</tbody>
    </table></div>` : `<div class="table-wrap"><table class="stats">
      <thead><tr><th>#</th><th>이름</th><th>판수</th><th>1등</th><th>승률</th><th>평균 점수</th><th>최고</th><th>평균 등수</th></tr></thead>
      <tbody>${stats.map((st, i) => `<tr><td>${i + 1}</td><td><button type="button" class="name-btn" data-person="${esc(st.key)}" title="이 사람의 전적 보기·지우기"><b>${esc(st.name)}</b></button></td><td>${st.played}</td><td>${st.wins}</td><td>${Math.round(st.winRate * 100)}%</td><td>${Math.round(st.avg)}</td><td>${st.best}</td><td>${st.avgRank.toFixed(1)}</td></tr>`).join('')}</tbody>
    </table></div>`) : '<p class="muted">완료된 게임이 생기면 여기 쌓여요.</p>'}
`;
    tip = '<p>게임별로 끝난 판을 모아 순위를 매겨요. ⋯ 메뉴에서 전적을 초기화할 수 있어요.</p><p><b>기준</b>에서 사람을 고르면 그 사람이 참가한 판만 모아서 계산해요. 예를 들어 내 계정으로 다른 사람들 게임을 기록해 둔 기기에서는 \'나 참가 판\'을 고르면 내가 한 판만 보여요. 고른 기준은 이 기기에 기억돼요.</p><p>이름을 누르면(또는 ⋯ → 전적 골라 지우기) 그 사람이 참가한 판이 나와요. 잘못 넣은 판을 골라 지우면 그 사람만 그 판에서 빠지고, 남은 사람끼리 등수를 다시 매겨요. 게임 기록은 그대로 남고, 같은 화면에서 언제든 되살릴 수 있어요.</p><p>지운 표시는 게임 기록에 함께 저장돼서, 그 게임을 공유받은 사람의 기기에서도 똑같이 빠져요. 다른 기기에서 아직 서버에 올라가지 않은 기록(오프라인·게스트 모드)은 이 기기에서 보이지 않으니, 그 기기에서 직접 지우거나 먼저 올라가게 해 주세요.</p><p>초기화해도 게임 기록은 \'기록\' 탭에 남아 있고, 초기화 이후 게임부터 다시 집계해요. 기록 탭에서 게임을 삭제하면 전적에서도 빠져요.</p>';
  } else if (tab === 'h2h') {
    const { people, cell } = headToHead(sessions, { gameId: gameId || null, sinceMap: resetMap, activeIds, only });
    const a = q.get('a'); const b = q.get('b');
    const pair = a && b ? cell(a, b) : null;
    tip = '<p>같이 한 게임에서 누가 더 높은 순위로 끝났는지 셉니다. 칸은 <b>왼쪽 사람 기준</b> 승-패(무). 칸을 누르면 게임별로 나눠 봐요.</p>';
    body = `${people.length > 1 ? `<div class="table-wrap"><table class="h2h">
      <thead><tr><th></th>${people.map((p) => `<th>${esc(p.name)}</th>`).join('')}</tr></thead>
      <tbody>${people.map((r) => `<tr><th class="cat">${esc(r.name)}</th>${people.map((c) => {
        if (r.key === c.key) return '<td class="self"></td>';
        const x = cell(r.key, c.key);
        if (!x.n) return '<td class="muted">·</td>';
        const cls = x.w > x.l ? 'pos' : x.w < x.l ? 'neg' : '';
        return `<td><a class="${cls} ${a === r.key && b === c.key ? 'on' : ''}" href="${link({ a: r.key, b: c.key })}">${x.w}-${x.l}${x.d ? `<small>(${x.d})</small>` : ''}</a></td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted">두 명 이상이 함께 한 완료 게임이 생기면 여기 쌓여요.</p>'}
    ${pair && pair.n ? `<h3 class="sub-h">${esc(people.find((p) => p.key === a)?.name)} 대 ${esc(people.find((p) => p.key === b)?.name)}</h3>
      <div class="table-wrap"><table class="stats"><thead><tr><th>게임</th><th>판수</th><th>승</th><th>패</th><th>무</th></tr></thead>
      <tbody>${Object.entries(pair.byGame).map(([gid, x]) => `<tr><td>${esc(getGame(gid)?.name || gid)}</td><td>${x.n}</td><td>${x.w}</td><td>${x.l}</td><td>${x.d}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
  } else if (tab === 'elo') {
    const list = eloRatings(sessions, gameId, { since, activeIds, only });
    tip = '<p>모두 1000점에서 시작해요. 이기면 오르고 지면 내리는데, 나보다 레이팅이 높은 사람을 이기면 더 많이 올라요. 여럿이 한 게임은 순위끼리 1:1로 겨룬 것으로 계산해요.</p>';
    body = `${list.length ? `<div class="table-wrap"><table class="stats elo">
      <thead><tr><th>#</th><th>이름</th><th>레이팅</th><th>최근</th><th>판수</th><th>추이</th></tr></thead>
      <tbody>${list.map((x, i) => `<tr><td>${i + 1}</td><td><b>${esc(x.name)}</b></td><td><b>${Math.round(x.rating)}</b></td><td class="${x.last > 0 ? 'pos' : x.last < 0 ? 'neg' : 'muted'}">${x.last > 0 ? '+' : ''}${Math.round(x.last)}</td><td>${x.played}</td><td>${spark(x.history)}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="muted">두 명 이상이 함께 한 완료 게임이 생기면 여기 쌓여요.</p>'}`;
  } else {
    const ach = computeAchievements(sessions, { activeIds });
    const people = [...ach.values()].sort((x, y) => y.earned.size - x.earned.size);
    const visible = ACHIEVEMENTS.filter((x) => !gameId || x.game === gameId);
    tip = '<p>끝난 게임 기록으로 자동으로 매겨져요. 게임을 끝낼 때 새로 얻은 업적이 있으면 알려 드려요. 업적 아래 날짜는 그 업적을 얻은 날이에요.</p>';
    body = `${people.length ? people.map((p) => {
      const got = visible.filter((x) => p.earned.has(x.id));
      return `<div class="badge-person"><div class="bp-head"><b>${esc(p.name)}</b><span class="muted">${got.length}/${visible.length}</span></div>
        <div class="badge-row">${got.map((x) => `<span class="medal-chip got" title="${esc(x.desc)} · ${fmtDay(p.earned.get(x.id))}">${medalHtml(x, 'art-sm')}<span class="mc-txt">${esc(x.name)}<small>${fmtDay(p.earned.get(x.id))}</small></span></span>`).join('') || '<span class="muted">아직 없어요</span>'}</div></div>`;
    }).join('') : '<p class="muted">완료된 게임이 생기면 여기 쌓여요.</p>'}
    <h3 class="sub-h">업적 목록</h3>
    <ul class="badge-list">${visible.map((x) => `<li>${medalHtml(x, 'art-md')}<div><b>${esc(x.name)}</b>${x.game ? ` <span class="tag">${esc(getGame(x.game)?.name)}</span>` : ''}<small class="muted">${esc(x.desc)}</small></div></li>`).join('')}</ul>`;
  }

  $app.innerHTML = `<section class="card">
    <h2>전적 ${tipBtn()}</h2>
    ${tipBody(tip)}
    <div class="seg">${statTabs().map(([k, l]) => `<a class="${k === tab ? 'on' : ''}" href="#/stats?tab=${k}${gameId && k !== 'daily' ? `&game=${gameId}` : ''}${k !== 'badges' && k !== 'daily' ? scopeQ : ''}">${l}</a>`).join('')}</div>
    <div class="toolbar">
      ${navSelect([...(allowAll ? [[`#/stats?tab=${tab}${scopeQ}`, '모든 게임']] : []), ...GAMES.map((x) => [`#/stats?tab=${tab}&game=${x.id}${scopeQ}`, x.name])], gameId ? `#/stats?tab=${tab}&game=${gameId}${scopeQ}` : `#/stats?tab=${tab}${scopeQ}`)}
      ${canFriends() && tab !== 'badges' ? `<div class="seg mini">${[['', '전체'], ['friends', '친구만']].map(([v, l]) => { const p = new URLSearchParams({ tab, ...(gameId ? { game: gameId } : {}), ...(v ? { scope: v } : {}) }); return `<a class="${(v === 'friends') === scoped ? 'on' : ''}" href="#/stats?${p}">${l}</a>`; }).join('')}</div>` : ''}
      ${whoAll.length > 1 ? `<label class="pick who-pick"><span>기준</span>${selectHtml('data-who aria-label="누가 참가한 판만 볼지"', [['', '모든 판'], ...whoAll.map((x) => [x.key, x.me ? `나(${x.name}) 참가 판` : `${x.name} 참가 판`])], who)}</label>` : ''}
      ${tab === 'table' ? menuHtml([{ act: 'prune', label: '전적 골라 지우기' }, { act: 'reset', label: `${g.name} 전적 초기화`, danger: true }, since && { act: 'undo', label: '초기화 취소' }], { cls: 'right' }) : ''}
    </div>
    ${fsc ? scopeNote(fsc) : ''}
    ${who ? `<p class="muted small-note"><b>${esc(whoAll.find((x) => x.key === who).name)}</b> 님이 참가한 판만 집계해요. <a href="#" data-who-clear>모든 판 보기</a></p>` : ''}
    ${body}
  </section>`;
  const setWho = (v) => { if (v) localStorage.setItem(WHO_KEY, v); else localStorage.removeItem(WHO_KEY); viewStats(); };
  const whoSel = $app.querySelector('select[data-who]');
  if (whoSel) whoSel.onchange = () => setWho(whoSel.value);
  const whoClear = $app.querySelector('[data-who-clear]');
  if (whoClear) whoClear.onclick = (e) => { e.preventDefault(); setWho(''); };
  if (tab === 'table') {
    const setReset = async (v) => { await store.setMeta({ statsResetAt: { ...resetMap, [gameId]: v } }); viewStats(); };
    $app.querySelector('[data-act="reset"]').onclick = () => { if (confirm(`${g.name} 전적을 0부터 다시 집계할까요?\n(게임 기록은 지워지지 않아요)`)) setReset(Date.now()); };
    const undo = $app.querySelector('[data-act="undo"]');
    if (undo) undo.onclick = () => setReset(null);
    const edit = (key) => openStatPrune({ sessions, g, since, activeIds, only, key });
    $app.querySelector('[data-act="prune"]').onclick = () => edit(null);
    $app.querySelectorAll('[data-person]').forEach((b) => { b.onclick = () => edit(b.dataset.person); });
  }
}

// 전적 골라 지우기: 사람 고르기 → 그 사람이 참가한 판 목록에서 잘못 넣은 판을 골라 지우기/되살리기
//  지운 자리는 게임 기록 문서의 statsHidden(자리 번호 목록)에 적음 → 점수·기록은 그대로, 언제든 되살릴 수 있음
//  게임 기록에 적기 때문에 그 게임을 함께 보는 다른 계정·기기에서도 똑같이 빠짐 (내 설정에만 적으면 남의 기기에선 그대로 잘못 계산됨)
//  저장은 다른 점수 입력과 같은 rev 검사를 거침(SYNC.md) → 다른 기기가 먼저 고쳤으면 최신 기록을 받아 다시 적용
function openStatPrune({ sessions, g, since, activeIds, only, key: startKey }) {
  const map = {}; // 게임 기록 id → 지운 자리 번호들 (화면에서 쓰는 사본)
  let key = startKey;
  let changed = false;
  const list = rankedSessions(sessions, { gameId: g.id, sinceMap: { [g.id]: since } }).reverse(); // 최근 판부터
  list.forEach((s) => { map[s.id] = s.statsHidden || []; });
  const isHid = (s, i) => map[s.id].includes(i);
  // 사람별 참가 기록 (지우기 전 원래 등수·점수)
  const people = new Map();
  for (const s of list) {
    for (const x of seats({ ...s, statsHidden: null }, activeIds, only)) {
      const pe = people.get(x.key) || { key: x.key, name: x.name, rows: [] };
      pe.rows.push({ s, x });
      people.set(x.key, pe);
    }
  }
  const box = document.createElement('div');
  box.className = 'modal-back';
  const render = () => {
    const pe = key && people.get(key);
    if (!pe) {
      const ps = [...people.values()];
      box.innerHTML = `<div class="modal prune" role="dialog" aria-modal="true">
        <h2>전적 골라 지우기</h2>
        <p class="meta">${esc(g.name)} · 전적을 고칠 사람을 고르세요</p>
        ${ps.length ? `<ul class="prune-list">${ps.map((p) => {
          const h = p.rows.filter((r) => isHid(r.s, r.x.i)).length;
          return `<li><button type="button" class="prune-person" data-pick="${esc(p.key)}"><b>${esc(p.name)}</b><span class="muted">${p.rows.length - h}판${h ? ` · 지운 판 ${h}` : ''}</span><span aria-hidden="true">›</span></button></li>`;
        }).join('')}</ul>` : '<p class="muted">완료된 게임이 없어요.</p>'}
        <div class="modal-actions one"><button type="button" class="btn primary" data-close>닫기</button></div>
      </div>`;
      return;
    }
    const live = pe.rows.filter((r) => !isHid(r.s, r.x.i));
    const gone = pe.rows.filter((r) => isHid(r.s, r.x.i));
    const row = (r, off) => {
      const others = r.s.players.filter((_, j) => j !== r.x.i).map((p) => p.name).join(', ');
      return `<li class="${off ? 'off' : ''}"><label>
        ${off ? '' : `<input type="checkbox" data-sel="${esc(r.s.id)}:${r.x.i}">`}
        <span class="pr-main"><b>${fmtDate(r.s.finishedAt || r.s.createdAt)}</b>
          <small class="muted">${r.s.players.length}명 중 ${r.x.rank}등 · ${r.x.total}점${others ? ` · 함께: ${esc(others)}` : ''}</small></span>
        ${off ? `<button type="button" class="btn small" data-restore="${esc(r.s.id)}:${r.x.i}">되살리기</button>` : `<a class="btn small ghost" href="#/play/${esc(r.s.id)}" data-close>보기</a>`}
      </label></li>`;
    };
    box.innerHTML = `<div class="modal prune" role="dialog" aria-modal="true">
      <h2>${esc(pe.name)}의 전적</h2>
      <p class="meta">${esc(g.name)} · 잘못 넣은 판을 골라 지우세요</p>
      ${live.length ? `<label class="prune-all"><input type="checkbox" data-all> 모두 고르기 <span class="muted">(${live.length}판)</span></label>
        <ul class="prune-list">${live.map((r) => row(r, false)).join('')}</ul>` : '<p class="muted">전적에 남은 판이 없어요.</p>'}
      ${gone.length ? `<h3 class="sub-h">지운 판 ${gone.length}</h3><ul class="prune-list">${gone.map((r) => row(r, true)).join('')}</ul>` : ''}
      <p class="muted small-note">지우면 ${esc(pe.name)}만 그 판에서 빠지고, 남은 사람끼리 등수를 다시 매겨요. 게임 기록은 '기록' 탭에 그대로 남고, 이 게임을 함께 보는 다른 계정·기기의 전적에도 똑같이 반영돼요.</p>
      <div class="modal-actions">
        <button type="button" class="btn" data-back>${startKey ? '닫기' : '‹ 사람 목록'}</button>
        <button type="button" class="btn danger" data-del disabled>고른 판 지우기</button>
      </div>
    </div>`;
  };
  // 한 게임 기록의 지운 자리를 바꿈. 다른 기기가 먼저 고쳤으면(rev 충돌) 최신 기록을 받아 한 번 더 시도
  const setSeats = async (sid, add, del) => {
    for (let k = 0; k < 2; k++) {
      const cur = await store.getSession(sid);
      if (!cur) throw new Error('게임 기록을 찾지 못했어요');
      const set = new Set(cur.statsHidden || []);
      add.forEach((i) => set.add(i)); del.forEach((i) => set.delete(i));
      const next = [...set].sort((x, y) => x - y);
      try { await store.updateSession(sid, { statsHidden: next }, Number.isInteger(cur.rev) ? cur.rev : 0); map[sid] = next; return; }
      catch (e) { if (e.code !== 'conflict' || k) throw e; }
    }
  };
  // changes: [[게임 기록 id, 자리 번호]], on: 지우기(true) / 되살리기(false)
  const apply = async (changes, on, msg) => {
    const by = new Map();
    changes.forEach(([sid, i]) => by.set(sid, [...(by.get(sid) || []), i]));
    let fail = 0;
    for (const [sid, is] of by) {
      try { await setSeats(sid, on ? is : [], on ? [] : is); changed = true; }
      catch (e) { console.error(e); fail++; }
    }
    toast(fail ? `${fail}개 게임 기록은 바꾸지 못했어요. ${e403()}` : msg);
    render(); syncBtn();
  };
  const e403 = () => (store.mode === 'firebase' ? '인터넷 연결이나 권한을 확인해 주세요' : '다시 해 주세요');
  const close = () => { box.remove(); removeEventListener('keydown', onKey); removeEventListener('hashchange', close); if (changed && location.hash.startsWith('#/stats')) viewStats(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const sel = () => [...box.querySelectorAll('[data-sel]:checked')];
  const syncBtn = () => {
    const n = sel().length;
    const del = box.querySelector('[data-del]');
    if (del) { del.disabled = !n; del.textContent = n ? `고른 ${n}판 지우기` : '고른 판 지우기'; }
    const all = box.querySelector('[data-all]');
    if (all) { const t = box.querySelectorAll('[data-sel]').length; all.checked = n === t; all.indeterminate = n > 0 && n < t; }
  };
  box.addEventListener('change', (e) => {
    if (e.target.matches('[data-all]')) box.querySelectorAll('[data-sel]').forEach((c) => { c.checked = e.target.checked; });
    syncBtn();
  });
  box.onclick = async (e) => {
    const t = e.target;
    if (t === box || t.closest('[data-close]')) return close();
    const pick = t.closest('[data-pick]');
    if (pick) { key = pick.dataset.pick; render(); return; }
    if (t.closest('[data-back]')) { if (startKey) return close(); key = null; render(); return; }
    const rs = t.closest('[data-restore]');
    if (rs) {
      e.preventDefault();
      const [sid, i] = rs.dataset.restore.split(':');
      await apply([[sid, Number(i)]], false, '되살렸어요');
      return;
    }
    if (t.closest('[data-del]')) {
      const picks = sel().map((c) => c.dataset.sel.split(':'));
      if (!picks.length) return;
      const name = people.get(key)?.name || '';
      if (!confirm(`${name}의 전적에서 ${picks.length}판을 지울까요?\n게임 기록은 남고, 이 화면에서 다시 되살릴 수 있어요.`)) return;
      await apply(picks.map(([sid, i]) => [sid, Number(i)]), true, `${picks.length}판을 전적에서 지웠어요`);
    }
  };
  addEventListener('keydown', onKey);
  addEventListener('hashchange', close);
  render();
  document.body.appendChild(box);
}

// '친구만'일 때 위에 붙는 안내: 친구가 없거나, 이메일이 연결 안 돼 순위에 안 나오는 사람
function scopeNote(fs) {
  if (!fs.friends.length) return '<p class="note">아직 친구가 없어요. <a href="#/friends">친구 추가</a>에서 친구 코드나 링크로 친구를 맺으면, 나와 친구끼리만 순위를 계산해요.</p>';
  const miss = [];
  if (!fs.meLinked) miss.push('나');
  fs.unlinked.forEach((f) => miss.push(f.name || f.email || '친구'));
  return `<p class="muted small-note">나와 친구 ${fs.friends.length}명끼리만 계산해요.${miss.length ? ` <b>${esc(miss.join(', '))}</b>은(는) 참가자에 계정 이메일이 연결돼 있지 않아 빠져 있어요. <a href="#/friends">친구 화면</a>에서 연결할 수 있어요.` : ''}</p>`;
}

// ───────── 오늘의 문제: 나와 친구 결과 비교 ─────────
// 각 게임은 설정에 'daily'(오늘의 문제)를 두고 session.data 에 daily·level·elapsed 를 남김
//  levelLabel(level): 단계 이름, dailyCol: [표의 네 번째 칸 이름, (data) => 값], dailySolved(data): 다 풀었는지 (없으면 data.solved)
const DAILY_GAMES = ['chessquiz', 'sudoku', 'carpark', 'fence', 'nurikabe', 'bridges', 'eqguess', 'scale', 'symmetry', 'cubes', 'wordtemp'];
const dailyCol = (g) => g?.dailyCol || (g?.id === 'carpark' ? ['이동', (d) => d.moves] : ['실수', (d) => d.mistakes]);
const dayStr = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fmtClock = (ms) => { const t = Math.floor((ms || 0) / 1000); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

// 첫 도전만 인정: 오늘의 문제 판을 처음 열어 문제가 보이는 순간 '도전'으로 남김 (같은 게임·날짜·단계·참가자마다 하나)
//  - 이 기기: localStorage 에 남겨서 판을 지워도 그대로 (2주 지나면 정리)
//  - 로그인: dailyScores 에 '진행 중' 칸을 먼저 만들어 두고, 끝나면 같은 판일 때만 결과로 덮어씀 → 다른 기기에서 다시 풀어도 첫 도전만 남음
//  - 첫 도전이 아닌 판은 data.practice = true (연습: 순위에 안 올라감)
//  게임이 dailyStarted(data) 를 주면 그게 true 가 될 때 도전으로 침 (체스 퀴즈: 단계를 고르고 시작했을 때)
const CLAIMS_KEY = 'bgscore-daily-claims';
const dailyKey = (gameId, d, p) => `${gameId}_${d.daily}_${d.level ?? 0}_${p?.id || 'p'}`;
const loadClaims = () => { try { return JSON.parse(localStorage.getItem(CLAIMS_KEY)) || {}; } catch { return {}; } };
const saveClaims = (c) => {
  const old = dayStr(new Date(Date.now() - 14 * 864e5));
  for (const k of Object.keys(c)) if (c[k].daily < old) delete c[k];
  try { localStorage.setItem(CLAIMS_KEY, JSON.stringify(c)); } catch { /* 저장 공간 없음 */ }
};
const claimChecked = new Set();
async function claimDaily(s, g, onPractice) {
  const d = s.data;
  if (!d?.daily || d.practice || s.shared || s.status === 'finished' || !DAILY_GAMES.includes(s.gameId) || claimChecked.has(s.id)) return;
  if (g.dailyStarted && !g.dailyStarted(d)) return;
  claimChecked.add(s.id);
  const p = s.players?.[0] || {};
  const key = dailyKey(s.gameId, d, p);
  const claims = loadClaims();
  let owner = claims[key]?.sessionId;
  if (!owner) {
    owner = s.id;
    claims[key] = { sessionId: s.id, gameId: s.gameId, daily: d.daily, level: d.level ?? 0, name: p.name || '', at: Date.now() };
    saveClaims(claims);
  }
  if (owner === s.id && canFriends()) {
    try { owner = await store.claimDaily({ key, gameId: s.gameId, daily: d.daily, level: d.level ?? 0, name: p.name || '', sessionId: s.id }); }
    catch (e) { console.error('claimDaily', e); owner = s.id; }
  }
  if (owner !== s.id) { d.practice = true; onPractice?.(); }
}

// 내가 만든 오늘의 문제 기록 → 표에 보일 결과. 같은 사람·문제는 첫 도전 하나만
//  첫 도전이 끝났으면 결과, 아직이면 '진행 중', 판을 지웠으면 '중단'
function dailyItems(sessions, date = null) {
  const claims = loadClaims();
  const pick = new Map(); // key → 첫 도전 판
  for (const s of sessions) {
    if (s.shared || !DAILY_GAMES.includes(s.gameId) || !s.data?.daily || s.data.practice || (date && s.data.daily !== date)) continue;
    const key = dailyKey(s.gameId, s.data, s.players?.[0]);
    const c = claims[key];
    if (c ? c.sessionId !== s.id : (pick.get(key) && pick.get(key).createdAt <= s.createdAt)) continue;
    pick.set(key, s);
  }
  const out = [];
  for (const [key, s] of pick) {
    const p = s.players?.[0] || {};
    const d = s.data;
    const g = getGame(s.gameId);
    let stat = null; try { stat = dailyCol(g)[1](d) ?? null; } catch { /* 옛 기록 */ }
    const done = s.status === 'finished';
    out.push({ key, gameId: s.gameId, daily: d.daily, level: d.level ?? 0, name: p.name || '', score: done ? s.totals?.[0] ?? 0 : 0,
      elapsed: d.elapsed || 0, solved: done && !!(g?.dailySolved ? g.dailySolved(d) : d.solved), moves: d.moves ?? null, mistakes: d.mistakes ?? null, hints: d.hints || 0, stat,
      sessionId: s.id, finishedAt: s.finishedAt || s.createdAt, ...(done ? {} : { status: 'playing' }) });
  }
  // 첫 도전 판을 지운 경우
  for (const [key, c] of Object.entries(claims)) {
    if (pick.has(key) || (date && c.daily !== date) || sessions.some((s) => s.id === c.sessionId)) continue;
    out.push({ key, gameId: c.gameId, daily: c.daily, level: c.level, name: c.name, score: 0, elapsed: 0, solved: false, stat: null, sessionId: c.sessionId, finishedAt: c.at, status: 'quit' });
  }
  return out;
}
async function publishDaily(sessions, date) {
  if (!canFriends()) return;
  await loadGames(DAILY_GAMES).catch(() => {});
  const items = dailyItems(sessions, date).filter((x) => !x.status); // 끝난 첫 도전만 (진행 중 칸은 claimDaily 가 이미 만듦)
  if (items.length) await store.publishDaily(items).catch((e) => console.error('publishDaily', e));
}

async function viewDailyBoard(sessions) {
  const q = query();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') || '') ? q.get('date') : dayStr(new Date());
  const shift = (n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return dayStr(d); };
  const isToday = date === dayStr(new Date());
  const [friends] = await Promise.all([store.listFriends().catch(() => []), loadGames(DAILY_GAMES)]);
  publishDaily(sessions, date); // 예전에 푼 것도 친구에게 보이도록 (기다리지 않고 뒤에서 올림)
  // 내 결과는 이 기기 기록에서 바로, 서버에서는 친구 결과만 받음
  const mine = dailyItems(sessions, date).map((x) => ({ ...x, uid: store.user?.uid, who: 'me' }));
  const rows = [...mine, ...(await store.dailyBoard(date, friends, { me: false }))];
  const friendName = new Map(friends.map((f) => [f.uid, f.name || f.email || '친구']));
  const sections = DAILY_GAMES.flatMap((gid) => {
    const g = getGame(gid);
    const [colName] = dailyCol(g);
    const levels = [...new Set(rows.filter((r) => r.gameId === gid).map((r) => r.level))].sort((a, b) => a - b);
    return levels.map((lv) => {
      const list = rows.filter((r) => r.gameId === gid && r.level === lv)
        .sort((a, b) => (b.solved - a.solved) || b.score - a.score || a.elapsed - b.elapsed);
      let rank = 0; let prev = null;
      return `<h3 class="sub-h">${gameIcon(g, 'sm')} ${esc(g.name)} · ${esc(g.levelLabel?.(lv) || g.settingsFields?.find((f) => f.key === 'level')?.options?.find((o) => o.value === lv)?.label || `${lv + 1}단계`)}</h3>
        <div class="table-wrap"><table class="stats daily"><thead><tr><th>#</th><th>이름</th><th>점수</th><th>시간</th><th>${esc(colName)}</th></tr></thead>
        <tbody>${list.map((r, i) => {
          const k = `${r.solved}|${r.score}|${r.elapsed}`;
          if (k !== prev) rank = i + 1; prev = k;
          const acct = r.who === 'me' ? '' : friendName.get(r.uid) || r.owner || '';
          return `<tr class="${r.who === 'me' ? 'me' : ''}"><td>${r.solved ? rank : '-'}</td><td><b>${esc(r.name)}</b>${acct && acct !== r.name ? ` <small class="muted">${esc(acct)}</small>` : ''}</td>
            ${r.status ? `<td><span class="muted">${r.status === 'quit' ? '중단' : r.who === 'me' ? '진행 중' : '미완료'}</span></td><td>-</td><td>-</td>`
    : `<td>${r.solved ? r.score : '<span class="muted">포기</span>'}</td><td>${fmtClock(r.elapsed)}</td><td>${esc(r.stat ?? (gid === 'carpark' ? r.moves : r.mistakes) ?? '-')}</td>`}</tr>`;
        }).join('')}</tbody></table></div>`;
    });
  });
  $app.innerHTML = `<section class="card">
    <h2>전적 ${tipBtn()}</h2>
    ${tipBody('<p>체스 퀴즈·스도쿠·러시아 워·슬리더링크·누리카베·다리 잇기·수식 신호등·저울 추리·대칭 퍼즐·큐브 세기·단어 온도에서 <b>오늘의 문제</b>(혼자 하기)로 푼 결과를 나와 친구끼리 비교해요. 같은 날 같은 단계를 고르면 모두 같은 문제가 나와요.</p><p>점수가 높은 순, 같으면 빨리 푼 순이에요. 같은 문제는 <b>첫 도전만</b> 기록돼요. 판을 지우거나 다른 기기에서 다시 풀어도 두 번째부터는 연습으로 쳐요. 지운 첫 도전은 “중단”으로 남아요. 친구는 계정 메뉴 → 친구에서 맺을 수 있어요.</p>')}
    <div class="seg">${statTabs().map(([k, l]) => `<a class="${k === 'daily' ? 'on' : ''}" href="#/stats?tab=${k}">${l}</a>`).join('')}</div>
    <div class="toolbar daynav">
      <a class="btn small ghost" href="#/stats?tab=daily&date=${shift(-1)}" aria-label="전날">‹</a>
      <b>${esc(date.slice(5).replace('-', '/'))}${isToday ? ' 오늘' : ''}</b>
      ${isToday ? '<span class="btn small ghost" aria-hidden="true" style="visibility:hidden">›</span>' : `<a class="btn small ghost" href="#/stats?tab=daily&date=${shift(1)}" aria-label="다음 날">›</a>`}
      <a class="btn small right-btn" href="#/friends">친구 ${friends.length}명</a>
    </div>
    ${sections.length ? sections.join('') : `<p class="muted">${isToday ? '오늘' : '이 날'}은 아직 나와 친구 중 오늘의 문제를 푼 사람이 없어요.</p>`}
    ${friends.length ? '' : '<p class="note">친구를 맺으면 친구 결과도 여기 같이 나와요. <a href="#/friends">친구 추가하기</a></p>'}
    ${isToday ? `<p class="muted small-note">${DAILY_GAMES.map((gid) => `<a href="#/new/${gid}">${esc(getGame(gid).name)}</a>`).join(' · ')}에서 문제를 '오늘의 문제'로 고르고 풀어 보세요.</p>` : ''}
  </section>`;
}

// ───────── 친구 ─────────
// 친구 코드 QR: 초대 링크(#/friends?add=코드)를 담음 → 폰 기본 카메라로 찍어도 바로 친구 추가 화면이 열림
//  QR 만드는 코드(56KB)는 친구 화면을 열 때만 받음. 버전 번호는 이 파일(app.js?v=…)과 같게
async function drawQr(el, text) {
  if (!el) return;
  try {
    const { default: qrcode } = await import(new URL('./vendor/qrcode.js' + new URL(import.meta.url).search, import.meta.url).href);
    const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(); const q = 3; // 가장자리 여백(quiet zone)
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
    el.innerHTML = `<svg viewBox="0 0 ${n + q * 2} ${n + q * 2}" shape-rendering="crispEdges" aria-hidden="true"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  } catch (e) { console.error('qr', e); el.remove(); }
}
// 앱 안에서 QR 찍기: 브라우저가 QR 읽기(BarcodeDetector)를 지원할 때만 (안드로이드 크롬 등). 아이폰은 기본 카메라로 찍으면 됨
const canScanQr = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
const codeFromQr = (raw) => {
  const s = String(raw || '').trim();
  const m = s.match(/[?&]add=([A-Za-z0-9]{6})/) || s.match(/^([A-Za-z0-9]{6})$/);
  return m ? m[1].toUpperCase() : null;
};
function scanFriendQr() {
  return new Promise((done) => {
    const box = document.createElement('div');
    box.className = 'modal-back';
    box.innerHTML = `<div class="modal qr-scan" role="dialog" aria-modal="true"><h2>친구 QR 찍기</h2>
      <video playsinline muted></video><p class="meta">친구 화면의 QR을 네모 안에 맞춰 주세요</p>
      <div class="modal-actions one"><button type="button" class="btn" data-close>취소</button></div></div>`;
    document.body.appendChild(box);
    const video = box.querySelector('video');
    let stream = null; let alive = true;
    const finish = (v) => {
      if (!alive) return; alive = false;
      stream?.getTracks().forEach((t) => t.stop());
      box.remove(); removeEventListener('hashchange', cancel); done(v);
    };
    const cancel = () => finish(null);
    box.onclick = (e) => { if (e.target === box || e.target.closest('[data-close]')) cancel(); };
    addEventListener('hashchange', cancel);
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        video.srcObject = stream; await video.play();
        const det = new window.BarcodeDetector({ formats: ['qr_code'] });
        while (alive) {
          const hits = await det.detect(video).catch(() => []);
          for (const h of hits) { const c = codeFromQr(h.rawValue); if (c) return finish(c); }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch (e) { console.error('scan', e); toast('카메라를 열 수 없어요. 폰 기본 카메라로 QR을 찍어 보세요'); cancel(); }
    })();
  });
}
async function viewFriends() {
  if (!canFriends()) {
    $app.innerHTML = `<section class="card"><h2>친구</h2><p>친구 기능은 Google로 로그인해야 쓸 수 있어요.</p>${store.guest ? '<button class="btn primary" id="flogin">Google로 로그인</button>' : ''}</section>`;
    const b = document.getElementById('flogin');
    if (b) b.onclick = () => store.signIn().catch((e) => toast(e.message));
    return;
  }
  const q = query();
  // 초대 링크(#/friends?add=코드)로 들어온 경우: 확인 후 친구 맺기
  const invite = (q.get('add') || '').trim().toUpperCase();
  if (invite) {
    history.replaceState(null, '', '#/friends');
    if (confirm(`친구 코드 ${invite} 로 친구를 맺을까요?\n서로의 오늘의 문제 결과를 볼 수 있고, 전적에서 '친구만' 순위에 함께 나와요.`)) {
      const r = await store.addFriend(invite).catch((e) => ({ error: e.message }));
      toast(r.ok ? `${r.friend.name || '친구'}님과 친구가 됐어요` : r.error);
    }
  }
  const [code, friends, players] = await Promise.all([store.myFriendCode(), store.listFriends(), store.listPlayers()]);
  const myEmail = (store.user.email || '').toLowerCase();
  const playerOf = (email) => players.find((p) => (p.email || '').toLowerCase() === (email || '').toLowerCase());
  const linkUrl = `${location.origin}${location.pathname}#/friends?add=${code}`;
  const linkSel = (email, who) => {
    const cur = playerOf(email);
    return `<label class="pick small">${selectHtml(`data-link="${esc(email)}" aria-label="${esc(who)} 참가자 연결"`, [['', cur ? '연결 해제' : '참가자 고르기'], ...players.filter((p) => !p.email || p === cur).map((p) => [p.id, p.name])], cur?.id || '')}</label>`;
  };
  $app.innerHTML = `<section class="card">
    <h2>친구 ${tipBtn()}</h2>
    ${tipBody('<p>친구를 맺으면 서로의 <b>오늘의 문제</b>(체스 퀴즈·스도쿠 등) 결과를 볼 수 있고, 전적에서 <b>친구만</b>을 고르면 나와 친구끼리만 순위·상대 전적·레이팅을 계산해요.</p><p>친구가 볼 수 있는 건 오늘의 문제 결과(이름·점수·시간)뿐이에요. 다른 게임 기록은 지금처럼 참가자에 이메일을 연결해 공유한 것만 보여요.</p><p>순위표에서 친구를 알아보려면 그 사람의 참가자에 계정 이메일이 연결돼 있어야 해요. 아래에서 바로 연결할 수 있어요.</p>')}
    <div class="friend-top">
      <div class="friend-qr" id="fqr" role="img" aria-label="내 친구 코드 QR"></div>
      <div class="friend-code"><span class="muted">내 친구 코드</span><b>${esc(code)}</b><small class="muted">친구가 폰 카메라로 QR을 찍으면 바로 친구 추가 화면이 열려요.</small></div>
    </div>
    <div class="btn-row">
      <button class="btn primary" data-act="share">초대 링크 보내기</button>
      <button class="btn" data-act="copy">코드 복사</button>
      ${menuHtml([{ act: 'renew', label: '새 코드 받기' }], { cls: 'right' })}
    </div>
    <form class="inline" id="addf"><input name="c" placeholder="친구 코드 6자리" maxlength="6" autocomplete="off" autocapitalize="characters" style="text-transform:uppercase"><button class="btn">친구 추가</button>${canScanQr() ? '<button type="button" class="btn" data-act="scan">QR 찍기</button>' : ''}</form>
  </section>
  <section class="card">
    <h2>내 친구 <small class="muted">${friends.length}명</small></h2>
    ${friends.length ? friends.map((f) => `<div class="player-row" data-uid="${esc(f.uid)}">
        <div class="pinfo"><b>${esc(f.name || '이름 없음')}</b><div class="muted email">${esc(f.email || '')}</div></div>
        ${f.email ? linkSel(f.email, f.name) : ''}
        ${menuHtml([{ act: 'unfriend', label: '친구 끊기', danger: true }], { cls: 'right' })}
      </div>`).join('') : '<p class="muted">아직 친구가 없어요. 초대 링크를 보내거나 친구 코드를 입력해 보세요.</p>'}
    ${myEmail ? `<div class="player-row me-row"><div class="pinfo"><b>나</b> <span class="muted">(${esc(store.user.displayName || '')})</span><div class="muted email">${esc(myEmail)}</div></div>${linkSel(myEmail, '나')}</div>` : ''}
  </section>`;
  drawQr(document.getElementById('fqr'), linkUrl);
  const addByCode = async (c) => {
    const r = await store.addFriend(c).catch((err) => ({ error: err.message }));
    toast(r.ok ? `${r.friend.name || '친구'}님과 친구가 됐어요` : r.error);
    if (r.ok) viewFriends();
  };
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const c = e.target.c.value.trim().toUpperCase();
    if (c.length !== 6) { toast('친구 코드는 6자리예요'); return; }
    addByCode(c);
  };
  $app.onchange = async (e) => {
    const sel = e.target.closest('select[data-link]');
    if (!sel) return;
    const email = sel.dataset.link;
    const cur = playerOf(email);
    if (cur && cur.id !== sel.value) await store.setPlayerEmail(cur.id, '');
    if (sel.value) await store.setPlayerEmail(sel.value, email);
    toast(sel.value ? '참가자에 연결했어요' : '연결을 해제했어요');
    viewFriends();
  };
  $app.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'copy') { await navigator.clipboard?.writeText(code).catch(() => {}); toast('코드를 복사했어요'); }
    else if (act === 'scan') {
      const c = await scanFriendQr();
      if (!c) return;
      if (c === code) { toast('내 코드예요'); return; }
      if (confirm(`친구 코드 ${c} 로 친구를 맺을까요?`)) addByCode(c);
    }
    else if (act === 'share') {
      const text = `보드게임 앱에서 친구 해요! 링크를 누르거나 친구 코드 ${code} 를 입력해 주세요.`;
      if (navigator.share) { navigator.share({ title: '보드게임 친구 초대', text, url: linkUrl }).catch(() => {}); }
      else { await navigator.clipboard?.writeText(`${text}\n${linkUrl}`).catch(() => {}); toast('초대 링크를 복사했어요'); }
    } else if (act === 'renew') {
      if (!confirm('새 친구 코드를 받을까요?\n예전 코드와 초대 링크는 더 이상 쓸 수 없어요. 이미 맺은 친구는 그대로예요.')) return;
      await store.myFriendCode({ renew: true }); toast('새 코드를 받았어요'); viewFriends();
    } else if (act === 'unfriend') {
      const f = friends.find((x) => x.uid === b.closest('[data-uid]').dataset.uid);
      if (!confirm(`${f.name || '이 친구'}님과 친구를 끊을까요?\n서로 오늘의 문제 결과를 볼 수 없게 돼요.`)) return;
      await store.removeFriend(f.uid); toast('친구를 끊었어요'); viewFriends();
    }
  };
}

// 레이팅 추이 미니 그래프
function spark(hist) {
  if (hist.length < 2) return '';
  const w = 90; const h = 24;
  const lo = Math.min(...hist); const hi = Math.max(...hist); const span = hi - lo || 1;
  const pts = hist.map((v, i) => `${(i / (hist.length - 1)) * w},${h - 2 - ((v - lo) / span) * (h - 4)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`;
}

async function viewPlayers() {
  const [players, sessions] = await Promise.all([store.listPlayers(), store.listSessions()]);
  const count = (id) => sessions.filter((s) => s.playerIds?.includes(id)).length;
  $app.innerHTML = `<section class="card">
    <h2>참가자 ${tipBtn()}</h2>
    ${tipBody(`<p>이름을 바꾸면 지난 기록과 전적에도 새 이름으로 보여요. 삭제한 참가자는 목록과 전적에서 빠지고, 지난 게임 기록에는 이름이 그대로 남아요.</p>${store.mode === 'firebase' ? '<p>참가자에 Google 계정 이메일을 연결하면, 그 사람이 자기 계정으로 로그인했을 때 함께 한 게임 기록과 전적을 볼 수 있고 점수도 같이 입력할 수 있어요. 이미 끝난 게임에도 바로 적용돼요.</p>' : ''}`)}
    ${players.length ? players.map((p) => `<div class="player-row" data-id="${p.id}">
        <div class="pinfo"><b>${esc(p.name)}</b> <span class="muted">${count(p.id)}판</span>
          <div class="muted email">${p.email ? esc(p.email) : '이메일 미연결'}</div></div>
        ${menuHtml([{ act: 'rename', label: '이름 변경' }, store.mode === 'firebase' && { act: 'email', label: p.email ? '이메일 변경' : '이메일 연결' }, { act: 'delete', label: '삭제', danger: true }], { cls: 'right' })}
      </div>`).join('') : '<p class="muted">새 게임을 만들 때 참가자를 추가할 수 있어요.</p>'}
    <form class="inline" id="addp"><input name="n" placeholder="새 참가자 이름" maxlength="20" autocomplete="off"><button class="btn">추가</button></form>
  </section>`;
  $app.onclick = async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const p = players.find((x) => x.id === b.closest('[data-id]').dataset.id);
    if (b.dataset.act === 'email') {
      const v = prompt(`${p.name}님의 Google 계정 이메일 (비우면 연결 해제)`, p.email || '');
      if (v == null) return;
      const email = v.trim().toLowerCase();
      if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast('이메일 형식이 아니에요'); return; }
      if (email && players.some((x) => x.id !== p.id && x.email === email)) { toast('다른 참가자에 이미 연결된 이메일이에요'); return; }
      await store.setPlayerEmail(p.id, email); toast(email ? '연결했어요' : '연결을 해제했어요'); viewPlayers();
    } else if (b.dataset.act === 'rename') {
      const name = (prompt('새 이름', p.name) || '').trim();
      if (!name || name === p.name) return;
      if (players.some((x) => x.name === name)) { toast('이미 있는 이름이에요'); return; }
      await store.renamePlayer(p.id, name); toast('이름을 바꿨어요'); viewPlayers();
    } else if (b.dataset.act === 'delete') {
      if (!confirm(`${p.name} 참가자를 삭제할까요?\n전적에서 빠지고, 지난 게임 기록에는 이름만 남아요.`)) return;
      await store.deletePlayer(p.id); toast('삭제했어요'); viewPlayers();
    }
  };
  $app.onsubmit = async (e) => {
    e.preventDefault();
    const name = e.target.n.value.trim();
    if (!name) return;
    if (players.some((x) => x.name === name)) { toast('이미 있는 이름이에요'); return; }
    await store.addPlayer(name); viewPlayers();
  };
}

// 오른쪽 위 ? : 게임 화면에서는 그 게임 룰로, 아니면 도움말 처음으로
function setHelp(gameId) {
  const q = document.getElementById('helpq');
  if (q) q.href = gameId ? `#/help/${gameId}` : '#/help';
}

function viewNotFound() { $app.innerHTML = '<section class="card"><p>찾을 수 없어요.</p><a href="#/">처음으로</a></section>'; }

function viewLogin() {
  $app.innerHTML = `<section class="card center login">
    <h2>보드게임</h2>
    <button class="btn primary block" id="login">Google로 로그인</button>
    <p class="muted">어느 기기에서나 같은 기록을 보고, 가족과 기록을 공유할 수 있어요.</p>
    <button class="btn block" id="guest">로그인 없이 게스트로 시작</button>
    <p class="muted">게스트 기록은 이 기기(브라우저)에만 저장돼요. 나중에 로그인하면 계정으로 옮길 수 있어요.</p>
  </section>`;
  document.getElementById('login').onclick = () => store.signIn().catch((e) => toast(e.message));
  document.getElementById('guest').onclick = () => store.enterGuest();
}

// 로그인 직후, 이 기기에 게스트 기록이 있으면 계정으로 옮길지 물어봄
async function offerGuestImport() {
  if (!store.importGuestData || store.mode !== 'firebase') return;
  const { sessions, players } = await store.guestDataCount();
  if (!sessions && !players) return;
  if (await store.guestImportDeclined()) return; // 한 번 거절하면 매번 묻지 않음 (기록 화면에서 언제든 올릴 수 있음)
  if (!confirm(`이 기기에 게스트로 저장한 기록이 있어요 (게임 ${sessions}개, 참가자 ${players}명).\n로그인한 계정으로 옮기면 다른 기기에서도 볼 수 있어요. 옮길까요?`)) {
    await store.declineGuestImport();
    toast('나중에 기록 화면에서 계정으로 올릴 수 있어요');
    return;
  }
  const n = await store.importGuestData();
  toast(`게임 ${n}개를 계정으로 옮겼어요`);
}

// ───────── 업무 모드: ` 키로 켜고 끔 ─────────
// 제목이 '업무 현황'으로 바뀌고 흑백 + 움직이는 효과·소리·팝업을 끔. 다시 열어도 유지 (index.html 머리에서 먼저 적용)
const WORK_KEY = 'bgscore:work';
const isWork = () => document.documentElement.classList.contains('work');
const NAV_WORK = { '#/': '현황', '#/history': '내역', '#/stats': '집계', '#/tools': '도구' };
const NAV_PLAY = { '#/': '홈', '#/history': '기록', '#/stats': '전적', '#/tools': '도구' };
const WORK_ICON = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="3" width="24" height="26" rx="2" fill="#fff" stroke="#555" stroke-width="2"/><path d="M9 10h14M9 15h14M9 20h10" stroke="#777" stroke-width="2"/></svg>');
function applyWork(on) {
  document.documentElement.classList.toggle('work', on);
  document.title = on ? '업무 현황' : '보드게임';
  const logo = document.querySelector('.logo');
  if (logo) logo.textContent = on ? '업무 현황' : '보드게임';
  document.querySelectorAll('nav a').forEach((a) => { const t = (on ? NAV_WORK : NAV_PLAY)[a.getAttribute('href')]; if (t) a.textContent = t; });
  const icon = document.querySelector('link[rel="icon"]');
  if (icon) icon.href = on ? WORK_ICON : 'icons/icon-192.png';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#3a3a3a' : '#1d2a3a');
  const mi = document.querySelector('[data-act="work"]');
  if (mi) mi.textContent = on ? '업무 모드 끄기 ( ` )' : '업무 모드 켜기 ( ` )';
}
function setWork(on) {
  applyWork(on);
  try { localStorage.setItem(WORK_KEY, on ? '1' : '0'); } catch { /* 저장 안 돼도 이번 화면에서는 적용 */ }
}
function bindWorkKey() {
  addEventListener('keydown', (e) => {
    if (e.code !== 'Backquote' && e.key !== '`') return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return; // 글 쓰는 중에는 그대로 입력
    e.preventDefault();
    setWork(!isWork());
  });
}

// ───────── 라우터 ─────────
async function route() {
  $app.onclick = $app.onsubmit = $app.onchange = null;
  $app.classList.remove('fit');
  hintObs?.disconnect(); hintObs = null;
  stopWatching();
  if (store.mode === 'firebase' && !store.user) return viewLogin();
  const [path] = location.hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  const top = ['games', 'new', 'play'].includes(parts[0]) ? '' : parts[0] || '';
  document.documentElement.classList.toggle('in-play', parts[0] === 'play'); // 폰: 게임 중에는 위 제목줄·아래 메뉴를 숨겨 판을 크게
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('active', a.getAttribute('href').split('?')[0] === '#/' + top));
  setHelp(parts[0] === 'help' ? parts[1] : parts[0] === 'new' ? parts[1] : '');
  // 기록을 불러오는 데 오래 걸리면 (느린 네트워크) 눌렀다는 표시를 먼저 보여 줌
  const slow = setTimeout(() => { $app.innerHTML = '<p class="muted center loading">불러오는 중…</p>'; }, 300);
  try {
    if (!parts.length) await viewHome();
    else if (parts[0] === 'games') await viewGames(parts[1]);
    else if (parts[0] === 'about') viewAbout();
    else if (parts[0] === 'new') await viewNew(parts[1]);
    else if (parts[0] === 'play') await viewPlay(parts[1]);
    else if (parts[0] === 'history') await viewHistory();
    else if (parts[0] === 'stats') await viewStats();
    else if (parts[0] === 'players') await viewPlayers();
    else if (parts[0] === 'friends') await viewFriends();
    else if (parts[0] === 'help') await viewHelp(parts[1]);
    else if (parts[0] === 'tools') viewTools($app, { store, toast, tab: parts[1] });
    else viewNotFound();
  } catch (err) {
    console.error(err);
    $app.innerHTML = `<section class="card"><h2>오류</h2><p>${esc(err.message)}</p><p class="muted">${/permission/i.test(err.message) ? 'Firebase 콘솔 → Firestore → 규칙 탭에 저장소의 최신 firestore.rules 내용을 붙여넣고 게시했는지 확인해 주세요. 게시 후 1분쯤 뒤 새로고침하면 돼요.' : '잠시 후 새로고침해 주세요.'}</p></section>`;
  } finally {
    clearTimeout(slow);
  }
}

async function main() {
  applyWork(isWork());
  try { setHints(localStorage.getItem(HINT_KEY) === '1'); } catch {}
  bindWorkKey();
  try { await store.init(); } catch (err) { $app.innerHTML = `<section class="card"><p>Firebase 초기화 실패: ${esc(err.message)}</p></section>`; return; }
  let wasSignedIn = false;
  store.onAuth(async (u) => {
    // 오른쪽 위 계정 메뉴: 참가자 관리 · 앱 정보 · 로그인/로그아웃을 한 곳에
    const who = store.guest ? '게스트' : store.mode === 'local' ? '메뉴' : u ? (u.displayName || u.email || '계정') : '';
    const status = store.guest ? '게스트 · 이 기기에만 저장돼요' : store.mode === 'local' ? '이 기기에만 저장돼요' : u?.email ? esc(u.email) : '';
    $user.innerHTML = who ? menuHtml([
      status && { text: status },
      { href: '#/players', label: '참가자 관리' },
      store.canFriends?.() && { href: '#/friends', label: '친구' },
      { href: '#/about', label: '앱 정보 · 업데이트' },
      { act: 'work', label: isWork() ? '업무 모드 끄기 ( ` )' : '업무 모드 켜기 ( ` )' },
      store.guest && { act: 'login', label: 'Google로 로그인' },
      (store.guest || (store.mode === 'firebase' && u)) && { act: 'logout', label: store.guest ? '게스트 나가기' : '로그아웃', danger: true },
    ], { label: `${esc(who)} ▾`, cls: 'right user-menu' }) : '';
    const wk = $user.querySelector('[data-act="work"]');
    if (wk) wk.onclick = () => setWork(!isWork());
    const lo = $user.querySelector('[data-act="logout"]');
    if (lo) lo.onclick = () => store.signOut();
    const li = $user.querySelector('[data-act="login"]');
    if (li) li.onclick = () => store.signIn().catch((e) => toast(e.message));
    const signedIn = store.mode === 'firebase' && !!u;
    if (signedIn && !wasSignedIn) { try { await offerGuestImport(); } catch (e) { console.error(e); toast('기록 옮기기 실패: ' + e.message); } }
    wasSignedIn = signedIn;
    route();
  });
  window.addEventListener('hashchange', route);
  bindUi();
  prefetchGames();
  watchForUpdate();
}

if (typeof document !== 'undefined' && $app) main();
