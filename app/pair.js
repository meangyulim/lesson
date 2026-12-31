// 칠판의 6자리 번호 화면과 아이패드의 숫자판
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const card = document.getElementById('card');
export const hide = () => { card.hidden = true; card.innerHTML = ''; };
export const show = html => { card.innerHTML = html; card.hidden = false; };
export const say = (title, text, bad) => show(`<h1>${esc(title)}</h1><p class="${bad ? 'bad' : ''}">${esc(text)}</p>`);

export function board(code, practice) {
  show(`${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<div class="num"><span>${code.slice(0, 3)}</span><span>${code.slice(3)}</span></div><p>아이패드에 이 숫자를 넣어 주세요.</p>`);
}

// 자판 대신 화면 단추로 받는다. 아이패드의 「손글씨 입력」이 끼어들지 않는다.
export function keypad({ practice, name, onCode, onSkip, onHome }) {
  let v = '', wait = false;
  show(`${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}${name ? `<span class="tag plain">${esc(name)}</span>` : ''}<p id="msg">칠판에 뜬 숫자 6자리를 넣어 주세요.</p>
    <div class="slots">${'<i></i>'.repeat(6)}</div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join('')}<button data-k="x">닫기</button><button data-k="0">0</button><button data-k="b" aria-label="한 자리 지우기">←</button></div>${onHome ? '<button class="soft" data-k="home">다른 수업 고르기</button>' : ''}`);
  const slots = [...card.querySelectorAll('.slots i')], msg = card.querySelector('#msg');
  const paint = () => slots.forEach((s, i) => { s.textContent = v[i] || ''; s.classList.toggle('f', i < v.length); });
  const press = async k => {
    if (wait) return;
    if (k === 'x') return onSkip();
    if (k === 'home') return onHome();
    v = k === 'b' ? v.slice(0, -1) : (v + k).slice(0, 6); paint();
    if (v.length < 6) return;
    wait = true; msg.className = ''; msg.textContent = '칠판을 부르는 중입니다.';
    const no = await onCode(v); wait = false;
    if (no) { v = ''; paint(); msg.className = 'bad'; msg.textContent = no; }
  };
  card.onclick = e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); };
  card.dataset.keys = '1'; card.press = press;
}
addEventListener('keydown', e => { if (card.hidden || !card.querySelector('.keys')) return; if (/^\d$/.test(e.key)) card.press(e.key); else if (e.key === 'Backspace') card.press('b'); });
export { esc };
