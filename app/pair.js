// 칠판의 6자리 번호 화면과 안내 글
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const card = document.getElementById('card'), front = document.getElementById('front');      // front: 글 뒤에 까는 그림. 장면이 뜨면 함께 걷는다
export const hide = () => { card.hidden = true; card.innerHTML = ''; front.classList.add('off'); front.classList.remove('stay'); };
export const show = (html, cls = '') => { card.className = cls; card.innerHTML = html; card.hidden = false; if (cls) return; if (front.classList.contains('off')) { front.querySelectorAll('.done').forEach(s => s.classList.remove('done')); front.classList.remove('off'); } };      // 다시 뜰 때마다 선을 새로 긋는다
front.addEventListener('animationend', e => { if (e.animationName === 'go') e.target.closest('svg').classList.add('done'); });      // 다 그은 뒤에는 온전한 선을 그대로 보여 준다

// 처음 화면에서 고르면 그림 속 칠판(또는 아이패드)이 커져서 화면을 채운다. 숫자는 그림 크기를 1로 본 자리다
export let settled = Promise.resolve();                       // 다 커질 때까지 기다리는 약속
export function enter(role, go) {
  const [two, sea, one] = ['.two', '.sea', '.one'].map(q => front.querySelector(q)), a = two.getBoundingClientRect(), p = a.width, x = v => a.left + v * p, y = v => a.top + v * p, o = { duration: 620, easing: 'cubic-bezier(.5,0,.15,1)', fill: 'backwards' };
  if (role === 'pad') front.classList.add('stay'); go(); if (!card.animate) return front.classList.remove('stay');
  if (role === 'pad') { const at = [[.098, .651], [.459, .613], [.505, .866], [.131, .903]].map(([u, v]) => `${x(u)}px ${y(v)}px`); const m = card.animate([{ clipPath: `polygon(${at})` }, { clipPath: 'polygon(0px 0px,100% 0px,100% 100%,0px 100%)' }], o); settled = m.finished.catch(() => {}).then(() => front.classList.remove('stay')); return; }
  const b = one.getBoundingClientRect(), k = p / b.width * .8722; one.querySelector('svg').classList.add('done');                     // 두 그림의 분필이 같은 크기, 같은 자리에서 시작한다
  one.animate([{ transform: `translate(${x(.2881) - b.left - k * .2287 * b.width}px,${y(.457) - b.top - k * .3887 * b.width}px) scale(${k})` }, { transform: 'none' }], o);
  sea.animate([{ clipPath: `inset(${y(.1396)}px ${innerWidth - x(.9268)}px ${innerHeight - y(.7617)}px ${x(.0752)}px round ${.028 * p}px)` }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], o);
  const pad = two.cloneNode(true); pad.style.cssText = 'visibility:visible;clip-path:polygon(6.4% 66%,7.3% 63.6%,9.6% 62.4%,45% 58.4%,47.8% 59.1%,49.2% 61.2%,53.8% 86%,53.2% 88.4%,50.8% 89.8%,14% 94%,11.2% 92.9%,10% 90.6%)'; front.append(pad);      // 앞에 놓인 아이패드는 아래로 빠진다
  pad.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(16%)', opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'both' }).onfinish = () => pad.remove();
  two.animate([{ opacity: 1, visibility: 'visible' }, { opacity: 0, visibility: 'visible' }], { duration: 240, easing: 'ease-in', fill: 'backwards' });
}
export const say = (title, text, bad) => show(`<h1>${esc(title)}</h1><p class="${bad ? 'bad' : ''}">${esc(text)}</p>`);

export function board(code, practice) {
  show(`${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<div class="num"><span>${code.slice(0, 3)}</span><span>${code.slice(3)}</span></div><p>아이패드에 이 숫자를 넣어 주세요.</p>`);
}

export { esc };
