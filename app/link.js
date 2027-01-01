// 칠판 연결 창. 수업을 열어 둔 채 언제든 붙이고 뗀다. 숫자는 화면 단추로 받아 아이패드의 「손글씨 입력」이 끼어들지 않는다.
import { icon } from './icons.js';
import { esc } from './pair.js';
export class Link {
  constructor(box, { on, off, wall }) {
    this.box = box; this.v = ''; this.wait = false; this.live = false; this.wall = true;
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.k) this.press(b.dataset.k); else if (b.dataset.a === 'off') off(); });
    box.addEventListener('change', e => { if (e.target.id === 's-wall') wall(e.target.checked); });
    addEventListener('keydown', e => { if (box.hidden || this.live || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (/^\d$/.test(e.key)) this.press(e.key); else if (e.key === 'Backspace') this.press('b'); });
    this.on = on;
  }
  open(at) { this.v = ''; this.msg = ''; this.box.hidden = false; this.draw(); const r = at.getBoundingClientRect(), edge = (at.closest('footer') || at).getBoundingClientRect().top, w = this.box.offsetWidth; this.box.style.left = Math.max(10, Math.min(innerWidth - w - 10, r.left + r.width / 2 - w / 2)) + 'px'; this.box.style.top = (r.top > innerHeight / 2 ? Math.max(10 + (parseFloat(getComputedStyle(document.getElementById('nav')).paddingTop) || 0), edge - this.box.offsetHeight - 10) : r.bottom + 14) + 'px'; }      // 단추가 아래에 있으면 위로 열린다
  shut() { this.box.hidden = true; }
  state({ live, ms, wall }) { const c = live !== this.live || wall !== this.wall; this.live = live; this.ms = ms; this.wall = wall; if (!this.box.hidden && (c || live)) this.draw(); }
  draw() {
    const flip = `<label class="set"><span>칠판에서도 쓰기</span><input id="s-wall" type="checkbox" role="switch" ${this.wall ? 'checked' : ''}></label>`;
    this.box.innerHTML = this.live ? `<h3>칠판이 연결되어 있습니다</h3><p>글씨가 칠판에 닿기까지 ${this.ms == null ? '재는 중' : (this.ms / 1000).toFixed(2) + '초'}</p>${flip}<button class="danger wax" data-a="off">칠판 떼기</button>`
      : `<h3>칠판 연결</h3><p class="${this.bad ? 'bad' : ''}">${esc(this.msg) || '칠판에서 이 사이트를 열고 「칠판」을 누르면 숫자 6자리가 나옵니다. 그 숫자를 넣으세요.'}</p><div class="slots">${[0, 1, 2, 3, 4, 5].map(i => `<i class="${this.v[i] ? 'in' : ''}" style="--x:${i * 19}%">${this.v[i] || ''}</i>`).join('')}</div>
         <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button class="wax" data-k="${n}">${n}</button>`).join('')}<span></span><button class="wax" data-k="0">0</button><button data-k="b" aria-label="한 자리 지우기">${icon('back')}</button></div>${flip}`;
  }
  async press(k) {
    if (this.wait) return; this.bad = false; this.msg = ''; this.v = k === 'b' ? this.v.slice(0, -1) : (this.v + k).slice(0, 6); if (this.v.length === 6) { this.wait = true; this.msg = '칠판을 부르는 중입니다.'; } this.draw(); if (!this.wait) return;
    const no = await this.on(this.v); this.wait = false; this.v = ''; if (no) { this.bad = true; this.msg = no; this.draw(); } else this.shut();
  }
}
