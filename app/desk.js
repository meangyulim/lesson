// 발표자 화면에만 있는 것: 아래 칸(다음 장면·대본), 옆에 붙는 전체 쪽 목록, 대본 쓰기. 칠판에는 하나도 나오지 않는다.
import { Thumbs, titles } from './thumb.js';
import { esc } from './pair.js';
import { spot } from './parts.js';
import { lines, match } from './talk.js';
const $ = q => document.querySelector(q);
// 대본을 이름표(발문, 흐름, 판서…)와 글로 나눠 놓는다
const paint = l => l.map((x, i) => x.tag ? `<small>${esc(x.tag)}</small>` : x.used ? '' : (() => { const next = l[i + 1]; if (x.name && !x.text && next && !next.name && !next.tag) { next.used = true; x = { ...next, name: x.name }; } return `<b>${esc(x.name)}</b><p class="${x.dot ? 'dot' : ''}">${esc(x.text)}</p>`; })()).join('');
const tell = (t, own) => { const l = lines(t, own); return `<div class="say ${l.some(x => x.name) ? '' : 'flat'}">${paint(l)}</div>`; };

export class Desk {
  constructor({ book, go, sh }) {
    this.book = book; this.go = go; this.sh = sh; this.notes = {}; this.said = []; this.tied = null; this.ready = this.hope = this.has = false; this.see = null;      // ready: 대본을 다 읽었는지 · has: 이 수업에 대본이 있는지 · see(자료, 쪽): 대본 원본 보기
    this.lesson = null; this.n = 0; this.shown = 0; this.items = []; this.late = 0;
    $('#next').onclick = () => go(this.n + 1); $('#note').onclick = () => this.script(this.n); $('#note').onscroll = () => this.fade();
    $('#pages ol').onclick = e => { const b = e.target.closest('[data-n]'); if (b) go(+b.dataset.n, true); };      // 목록에서 고르면 움직임 없이 바로 간다
    book.heard = n => { this.items.forEach((x, i) => { if (n == null || n === i) x.old = true; }); this.soon(); };
  }
  open(lesson) {                                             // 차시가 바뀔 때마다. 대본까지 다 읽으면 끝나는 약속을 돌려준다. 기다리지 않아도 된다
    if (this.lesson !== lesson) { this.lesson = lesson; this.th = new Thumbs(lesson); this.names = titles(lesson); this.tied = null; const box = $('#next .hole'); box.innerHTML = ''; this.small = this.th.make(); box.append(this.small); this.list(); }
    return this.tying = this.tie();
  }
  /* 쪽마다 어느 대본인지. 자료가 그대로면 보이던 것을 둔 채 짝만 다시 맞춘다 */
  async tie() {
    const { id, parts } = this.lesson, all = (this.sh.set(id) || { items: [] }).items, me = all.filter(x => x.role === 'me' && x.read), key = JSON.stringify([id, parts.map(p => p.id), me.map(x => x.id)]);
    if (key !== this.tied) {
      this.tied = key; this.ready = false; this.hope = me.some(x => x.read > 0); this.off && this.off(); this.notes = {}; this.said = []; this.was = null; const ids = [...new Set([...parts, ...me].map(x => x.id))];
      this.full = new Promise(ok => { this.off = this.sh.notes(ids, v => { this.notes = v; if (ids.every(i => v[i])) ok(); this.draw(); this.any(); }); }); this.draw(); this.any();
    }
    const read = me.length ? await this.sh.reads([...all.filter(x => x.role === 'board'), ...me]) : new Map(), said = []; if (key !== this.tied) return; const pairs = match(all, i => read.get(i));
    for (const p of parts) { const m = pairs.get(p.id); if (m) for (let k = 0; k < p.count; k++) { const s = read.get(m.id).say[m.of[Math.min(k, m.of.length - 1)]]; said[p.from + k] = { ...s, id: m.id }; } }
    this.said = said; this.draw(); await this.full; if (key === this.tied) { this.ready = true; this.draw(); this.any(); }
  }
  // 이 수업에 대본이 하나라도 있는지. 있으면 아래 칸을 키울 수 있다. 다 읽기 전에는 있을 것으로 보고 자리를 지킨다
  any() { const v = this.said.some(Boolean) || this.lesson.parts.some(p => Object.values(this.notes[p.id] || {}).some(Boolean)) || !this.ready && this.hope; if (v !== this.has) { this.has = v; if (this.told) this.told(v); } }
  own(i) { const [id, n] = spot(this.lesson.parts, i); return (this.notes[id] || {})[n] || ''; }      // 그 쪽에 따로 적은 글
  file(i) { const s = this.said[i]; return s && (this.notes[s.id] || {})[s.n] || ''; }               // 대본 파일에서 나눈 글
  at(n, shown) { const moved = n !== this.n; this.n = n; this.shown = shown; this.draw(); this.mark(moved); }
  draw() {
    if (!this.lesson) return; const n = this.n + 1, end = n >= this.lesson.count, own = this.own(this.n), file = this.file(this.n);
    $('#next').disabled = end; $('#next b').textContent = end ? '마지막 쪽' : '다음'; $('#next').setAttribute('aria-label', end ? '마지막 쪽' : `다음 쪽: ${this.names[n]}`); this.small.style.visibility = end ? 'hidden' : '';
    if (!end) this.th.paint(this.small, n, this.book.at(n));
    const e = $('#note'), none = this.hope && !this.ready ? '대본을 불러오는 중입니다' : '이 쪽의 대본 쓰기', all = own || file ? own + '\n' + file : none; if (all === this.was) return; this.was = all; e.innerHTML = file ? `<div>${own ? tell(own, true) : ''}${tell(file)}</div>` : own ? /[:：]|^(발문|판서|흐름|Q) /m.test(own) ? `<div>${tell(own, true)}</div>` : `<span>${esc(own)}</span>` : `<em>${none}</em>`; e.scrollTop = 0; this.fade();      // 한 슬라이드가 여러 쪽이면 읽던 자리를 지킨다
  }
  fade() { const e = $('#note'); e.classList.toggle('more', e.scrollHeight - e.scrollTop - e.clientHeight > 8); }      // 아래에 더 있으면 끝을 흐리게 해서 알린다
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
  near() { if (this.small) this.th.fit(this.small); }
  sized() { if (!this.lesson) return; this.fade(); this.th.fit(this.small); this.items.forEach(x => this.th.fit(x.e)); }
  script(focus = 0) {
    const box = $('#script'), { parts } = this.lesson, wait = new Map(), put = []; let g = null; box.hidden = false;
    // 다 읽기 전에 쓰면 있던 대본을 덮어쓴다. 읽은 뒤에 연다
    if (!this.ready) {
      const head = t => { box.innerHTML = `<header><h2>${esc(this.lesson.title)} 대본</h2><span>${t}</span><span class="gap"></span><button class="main" data-a="x">닫기</button></header>`; }, my = this.asked = {}, on = () => this.asked === my && !box.hidden; head('불러오는 중입니다.');
      box.onclick = e => { if (e.target.closest('[data-a]')) { box.hidden = true; this.asked = null; } }; this.tying.then(() => on() && (this.ready ? this.script(focus) : head('불러오지 못했습니다.')), () => on() && head('불러오지 못했습니다. 인터넷을 확인해 주세요.')); return;
    }
    // 대본 파일에서 온 것은 슬라이드마다 한 칸, 나머지는 쪽마다 한 칸
    this.names.forEach((_, i) => {
      const s = this.said[i], part = parts.length > 1 && parts.find(p => p.from === i), at = spot(parts, i);
      if (s && !part && g && g.s && g.s.id === s.id && g.s.n === s.n) g.to = i; else put.push(g = { from: i, to: i, part, s, at: s ? [s.id, s.n] : at, more: [] }); if (s && this.own(i)) g.more.push({ from: i, to: i, only: true, at });
    });
    const tall = t => Math.min(18, Math.max(3, t.split('\n').reduce((a, l) => a + Math.ceil((l.length + 1) / 62), 1))), text = x => (this.notes[x.at[0]] || {})[x.at[1]] || '', page = x => x.to > x.from ? `${x.from + 1}~${x.to + 1}쪽` : `${x.from + 1}쪽`;
    const rows = put.flatMap(x => [x, ...x.more]), any = rows.some(x => x.s), name = x => x.only ? `${page(x)}에만 적은 것` : x.s ? page(x) + (x.s.head ? ', ' + x.s.head : '') : /^\d+쪽/.test(this.names[x.from]) ? page(x) : `${x.from + 1}. ${this.names[x.from]}`;
    box.innerHTML = `<header><h2>${esc(this.lesson.title)} 대본</h2><span id="sv">선생님만 볼 수 있습니다.${any ? ' 고쳐도 원본 파일은 그대로 있습니다.' : ' 칠판에는 나오지 않습니다.'}</span><span class="gap"></span>${any && this.see ? '<button class="wax" data-a="see">원본 보기</button>' : ''}<button class="main" data-a="x">닫기</button></header>
      <div class="list">${rows.map((x, k) => `${x.part ? `<h3>${esc(x.part.title)}</h3>` : ''}<label><b>${esc(name(x))}</b><textarea data-k="${k}" rows="${tall(text(x))}" spellcheck="false" placeholder="이 쪽에서 할 말">${esc(text(x))}</textarea></label>`).join('')}</div>`;
    const say = t => { const e = $('#sv'); if (e) e.textContent = t; }; let now = Math.max(0, rows.findIndex(x => !x.only && focus >= x.from && focus <= x.to));
    const save = async k => { const f = wait.get(k); if (!f) return; clearTimeout(f.t); wait.delete(k); try { await this.sh.setNote(...rows[k].at, f.v); if (!wait.size) say('저장했습니다.'); } catch { say('저장하지 못했습니다. 인터넷을 확인해 주세요.'); wait.set(k, { ...f, t: 0 }); } };
    box.oninput = e => { const k = +e.target.dataset.k, f = wait.get(k); if (f) clearTimeout(f.t); wait.set(k, { v: e.target.value, t: setTimeout(() => save(k), 700) }); say('쓰는 중입니다.'); }; box.onfocusin = e => { if (e.target.dataset.k) now = +e.target.dataset.k; };
    box.onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'see') { const s = (rows[now] || {}).s || rows.find(x => x.s).s; return this.see(s.id, s.page); } for (const k of [...wait.keys()]) await save(k); if (!wait.size) box.hidden = true; };
    const a = box.querySelector(`[data-k="${now}"]`); a.scrollIntoView({ block: 'center' }); a.focus({ preventScroll: true });
  }
}
