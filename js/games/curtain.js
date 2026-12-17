// 한 기기를 돌려 가며 할 때, 다음 사람 손패·비밀을 가리는 공통 가림막
//  name: 이미 이스케이프된 이름 HTML, what: '고를'·'베팅' 같은 차례 설명(없으면 '')
export const curtainHtml = (name, what = '') => `<div class="bw-curtain" role="group" aria-label="화면 가림">
  <span class="bw-eye" aria-hidden="true">🙈</span>
  <p><b>${name}</b>님${what ? ` ${what}` : ''} 차례예요</p>
  <small>다른 사람은 화면을 보지 마세요</small>
  <button class="btn primary" data-act="open">${name}님 화면 보기</button>
</div>`;
