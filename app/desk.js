// 발표자 화면에만 있는 것: 아래 칸(다음 장면·대본), 옆에 붙는 전체 쪽 목록, 대본 쓰기. 칠판에는 하나도 나오지 않는다.
import { Thumbs, titles } from './thumb.js';
import { esc } from './pair.js';
import { spot } from './parts.js';
const $ = q => document.querySelector(q);

export class Desk {
  constructor({ book, go, sh }) {
    this.book = book; this.go = go; this.sh = sh; this.notes = {}; this.lesson = null; this.n = 0; this.shown = 0; this.items = []; this.late = 0;
    $('#next').onclick = () => go(this.n + 1); $('#note').onclick = () => this.script(this.n);
    $('#pages ol').onclick = e => { const b = e.target.closest('[data-n]'); if (b) go(+b.dataset.n); };
    book.heard = n => { this.items.forEach((x, i) => { if (n == null || n === i) x.old = true; }); this.soon(); };
  }
  async open(lesson) {                                       // 차시가 바뀔 때마다
    if (this.lesson === lesson) return; this.lesson = lesson; this.th = new Thumbs(lesson); this.names = titles(lesson); this.notes = {};
    this.off && this.off(); this.off = this.sh.notes(lesson.parts, v => { this.notes = v; this.draw(); });
    const box = $('#next .hole'); box.innerHTML = ''; this.small = this.th.make(); box.append(this.small); this.list();
  }
  at(n, shown) { const moved = n !== this.n; this.n = n; this.shown = shown; this.draw(); this.mark(moved); }
  draw() {
    if (!this.lesson) return; const n = this.n + 1, end = n >= this.lesson.count, t = this.notes[this.n];
    $('#next').disabled = end; $('#next b').textContent = end ? '마지막 쪽' : '다음'; $('#next').setAttribute('aria-label', end ? '마지막 쪽' : `다음 쪽: ${this.names[n]}`); this.small.style.visibility = end ? 'hidden' : '';
    if (!end) this.th.paint(this.small, n, this.book.at(n));
    $('#note').innerHTML = t ? `<span>${esc(t)}</span>` : '<em>이 쪽의 대본 쓰기</em>'; $('#note').scrollTop = 0;
  }
  /* 전체 쪽 목록. 눈에 보이는 쪽만 그려서 쪽이 많아도 가볍다 */
  list() {
    const box = $('#pages ol'), parts = this.lesson.parts; if (this.eye) this.eye.disconnect(); box.innerHTML = '';
    this.items = this.names.map((t, i) => {
      const p = parts.length > 1 && parts.find(p => p.from === i); if (p) { const h = document.createElement('li'); h.className = 'part'; h.innerHTML = `<b>${esc(p.title)}</b><small>${p.count}쪽</small>`; box.append(h); }
      const li = document.createElement('li'), e = this.th.make(); li.innerHTML = `<button data-n="${i}" aria-label="${i + 1}쪽 ${esc(t)}"><b>${i + 1}</b><span class="hole"></span></button>`;
      li.querySelector('.hole').append(e); box.append(li); return { li, e, old: true, seen: false };
    });
    this.eye = new IntersectionObserver(l => { for (const x of l) { const i = this.items.find(i => i.li === x.target); i.seen = x.isIntersecting; if (!i.seen && !i.old && this.names.length > 24) { this.th.drop(i.e); i.old = true; } } this.fill(); }, { root: box, rootMargin: '240px 0px' });
    this.items.forEach(x => this.eye.observe(x.li)); this.mark(true);
  }
  fill() { this.items.forEach((x, i) => { if (x.seen && x.old) { x.old = false; this.th.paint(x.e, i, this.book.at(i)); } }); }
  soon() { clearTimeout(this.late); this.late = setTimeout(() => this.book.busy() ? this.soon() : this.fill(), 700); }      // 쓰는 동안에는 미뤄서 펜이 느려지지 않게 한다
  mark(go) {                                                 // 지금 쪽과 칠판 쪽을 표시하고, 다음 쪽까지 보이게 올린다
    this.items.forEach((x, i) => { x.li.classList.toggle('on', i === this.n); x.li.classList.toggle('wall', i === this.shown && this.shown !== this.n); });
    const x = this.items[this.n], box = $('#pages ol'); if (!go || !x || !box.clientHeight) return;
    const a = x.li.offsetTop, h = x.li.offsetHeight; if (a < box.scrollTop + 4 || a + h * 2 > box.scrollTop + box.clientHeight) box.scrollTo({ top: a - h * .6, behavior: 'smooth' });
  }
  sized() { if (!this.lesson) return; this.th.fit(this.small); this.items.forEach(x => this.th.fit(x.e)); }
  script(focus = 0) {
    const box = $('#script'), { parts } = this.lesson, head = i => { const p = parts.length > 1 && parts.find(p => p.from === i); return p ? `<h3>${esc(p.title)}</h3>` : ''; }, wait = new Map(); box.hidden = false;
    box.innerHTML = `<header><h2>${esc(this.lesson.title)} 대본</h2><span id="sv">선생님만 볼 수 있습니다. 칠판에는 나오지 않습니다.</span><span class="gap"></span><button class="main" data-a="x">닫기</button></header>
      <div class="list">${this.names.map((t, i) => `${head(i)}<label><b>${i + 1}. ${esc(t)}</b><textarea data-n="${i}" rows="5" spellcheck="false" placeholder="이 장면에서 할 말">${esc(this.notes[i] || '')}</textarea></label>`).join('')}</div>`;
    const say = t => { const e = $('#sv'); if (e) e.textContent = t; };
    const save = async i => { const f = wait.get(i); if (!f) return; clearTimeout(f.t); wait.delete(i); try { await this.sh.setNote(...spot(parts, i), f.v); if (!wait.size) say('저장했습니다.'); } catch { say('저장하지 못했습니다. 인터넷을 확인해 주세요.'); wait.set(i, { ...f, t: 0 }); } };
    box.oninput = e => { const i = +e.target.dataset.n, f = wait.get(i); if (f) clearTimeout(f.t); wait.set(i, { v: e.target.value, t: setTimeout(() => save(i), 700) }); say('쓰는 중입니다.'); };
    box.onclick = async e => { if (!e.target.closest('[data-a]')) return; for (const i of [...wait.keys()]) await save(i); if (!wait.size) box.hidden = true; };
    const a = box.querySelector(`[data-n="${focus}"]`); a.scrollIntoView({ block: 'center' }); a.focus();
  }
}
