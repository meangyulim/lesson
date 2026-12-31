// 발표자 화면에만 있는 것: 아래 칸(다음 장면·대본), 전체 쪽 목록, 대본 쓰기. 칠판에는 하나도 나오지 않는다.
import { Thumbs, titles } from './thumb.js';
import { esc } from './pair.js';
const $ = q => document.querySelector(q);

export class Desk {
  constructor({ book, go, sh }) {
    this.book = book; this.go = go; this.sh = sh; this.notes = {}; this.lesson = null; this.n = 0; this.shown = 0;
    $('#next').onclick = () => go(this.n + 1); $('#note').onclick = () => this.script(this.n);
    $('#pages').onclick = e => { const b = e.target.closest('[data-n]'); if (b) go(+b.dataset.n); if (b || e.target.closest('[data-a]') || e.target.id === 'pages') $('#pages').hidden = true; };
  }
  async open(lesson) {                                       // 차시가 바뀔 때마다
    if (this.lesson === lesson) return; this.lesson = lesson; this.th = new Thumbs(lesson); this.names = titles(lesson); this.notes = {};
    this.off && this.off(); this.off = this.sh.notes(lesson.id, v => { this.notes = v; this.draw(); });
    const box = $('#next .hole'); box.innerHTML = ''; this.small = this.th.make(); box.append(this.small);
  }
  at(n, shown) { this.n = n; this.shown = shown; this.draw(); }
  draw() {
    if (!this.lesson) return; const n = this.n + 1, end = n >= this.lesson.count, t = this.notes[this.n];
    $('#next').disabled = end; $('#next b').textContent = end ? '마지막 쪽' : `다음: ${this.names[n]}`; this.small.style.visibility = end ? 'hidden' : '';
    if (!end) this.th.paint(this.small, n, this.book.at(n));
    $('#note').innerHTML = t ? `<span>${esc(t)}</span>` : '<em>이 쪽의 대본을 쓰려면 누르세요. 칠판에는 나오지 않습니다.</em>'; $('#note').scrollTop = 0;
  }
  shots(box) { box.innerHTML = ''; for (let i = 0; i < Math.min(3, this.lesson.count); i++) { const h = document.createElement('span'); h.className = 'hole'; const e = this.th.make(); h.append(e); box.append(h); this.th.paint(e, i, []); } }
  pages() {
    const box = $('#pages'), l = this.lesson; box.hidden = false;
    box.innerHTML = `<header><h2>전체 쪽</h2><button data-a="x">닫기</button></header><div class="grid">${this.names.map((t, i) => `<button data-n="${i}" class="${i === this.n ? 'on' : ''}"><span class="hole"></span><b>${i + 1}. ${esc(t)}</b>${i === this.shown ? '<small>칠판</small>' : ''}</button>`).join('')}</div>`;
    box.querySelectorAll('.hole').forEach((h, i) => { const e = this.th.make(); h.append(e); this.th.paint(e, i, this.book.at(i)); });
  }
  script(focus = 0) {
    const box = $('#script'), id = this.lesson.id, wait = new Map(); box.hidden = false;
    box.innerHTML = `<header><h2>대본 · ${esc(this.lesson.title)}</h2><span id="sv">선생님만 볼 수 있습니다. 칠판에는 나오지 않습니다.</span><button data-a="x">닫기</button></header>
      <div class="list">${this.names.map((t, i) => `<label><b>${i + 1}. ${esc(t)}</b><textarea data-n="${i}" rows="5" spellcheck="false" placeholder="이 장면에서 할 말">${esc(this.notes[i] || '')}</textarea></label>`).join('')}</div>`;
    const say = t => { const e = $('#sv'); if (e) e.textContent = t; };
    const save = async i => { const f = wait.get(i); if (!f) return; clearTimeout(f.t); wait.delete(i); try { await this.sh.setNote(id, i, f.v); if (!wait.size) say('저장했습니다.'); } catch { say('저장하지 못했습니다. 인터넷을 확인해 주세요.'); wait.set(i, { ...f, t: 0 }); } };
    box.oninput = e => { const i = +e.target.dataset.n, f = wait.get(i); if (f) clearTimeout(f.t); wait.set(i, { v: e.target.value, t: setTimeout(() => save(i), 700) }); say('쓰는 중입니다.'); };
    box.onclick = async e => { if (!e.target.closest('[data-a]')) return; for (const i of [...wait.keys()]) await save(i); if (!wait.size) box.hidden = true; };
    const a = box.querySelector(`[data-n="${focus}"]`); a.scrollIntoView({ block: 'center' }); a.focus();
  }
}
