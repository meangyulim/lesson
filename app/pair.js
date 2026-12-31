// 칠판의 6자리 번호 화면과 안내 글
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const card = document.getElementById('card');
export const hide = () => { card.hidden = true; card.innerHTML = ''; };
export const show = html => { card.innerHTML = html; card.hidden = false; };
export const say = (title, text, bad) => show(`<h1>${esc(title)}</h1><p class="${bad ? 'bad' : ''}">${esc(text)}</p>`);

export function board(code, practice) {
  show(`${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<div class="num"><span>${code.slice(0, 3)}</span><span>${code.slice(3)}</span></div><p>아이패드에 이 숫자를 넣어 주세요.</p>`);
}

export { esc };
