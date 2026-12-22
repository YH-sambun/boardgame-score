// 오늘의 문제 공용 도구: 같은 날·같은 설정이면 누구에게나 같은 문제가 나오도록
//  - today(): 기기 날짜 'YYYY-MM-DD'
//  - rng(seed): 같은 씨앗이면 같은 수열을 내는 난수
//  - withSeed(seed, fn): fn 을 실행하는 동안만 Math.random 을 씨앗 난수로 바꿈 (문제 만드는 코드는 그대로 재사용)
//  - dailyField(): 설정 화면의 '문제: 새 문제 / 오늘의 문제' 칸 (혼자 할 때만 보임)

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 문제 만드는 코드는 동기(sync)여야 함: 중간에 await 가 있으면 다른 코드가 씨앗 난수를 쓰게 됨
export function withSeed(seed, fn) {
  if (seed == null) return fn();
  const orig = Math.random;
  Math.random = rng(String(seed));
  try { return fn(); } finally { Math.random = orig; }
}

export const dailyField = () => ({
  key: 'daily', label: '문제', default: false,
  options: [{ value: false, label: '새 문제' }, { value: true, label: '오늘의 문제 (모두 같은 문제)' }],
  show: ({ count }) => count === 1,
});

// 혼자 하는 판에서 '오늘의 문제'를 골랐으면 오늘 날짜, 아니면 null
export const dailyOf = (players, settings) => (settings?.daily && (players?.length ?? 1) === 1 ? today() : null);

// 화면 머리에 붙이는 표시
//  practice: 이미 도전한 문제를 다시 푸는 판 (순위에 안 올라감, app.js claimDaily)
export const dailyTag = (daily, practice = false) => (daily ? ` · 오늘의 문제 (${daily.slice(5).replace('-', '/')})${practice ? ' · 연습' : ''}` : '');
