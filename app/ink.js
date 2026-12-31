// 글씨. Book은 획을 모아 두는 공책, Ink는 화면에 그리고 펜을 받는 곳.
// 좌표는 어느 기기든 1920×1080 기준이다.
import { W, H } from './player.js';
export const PEN = ['#FFFFFF', '#FFE066', '#74D3FF', '#FF86B0'];
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Book {
  constructor(key) {                                         // key가 있으면 이 기기에도 적어 둔다
    this.key = key; this.map = new Map(); this.dead = new Set(); this.on = () => {}; this.t = 0;
    if (!key) return;
    try { const d = JSON.parse(localStorage.getItem(key)); if (d) { d.ink.forEach(s => this.map.set(s.i, s)); d.dead.forEach(i => this.dead.add(i)); } } catch { /* 처음 */ }
    addEventListener('pagehide', () => this.write());
  }
  has(i) { return this.map.has(i); }
  all() { return [...this.map.values()]; }
  at(scene) { return this.all().filter(s => s.s === scene); }
  add(s) { if (this.dead.has(s.i)) return; const isNew = !this.map.has(s.i); this.map.set(s.i, s); this.on(isNew ? s : null); this.save(); }
  remove(i) { if (this.map.delete(i)) this.on(null); this.save(); }
  kill(i) { this.dead.add(i); this.remove(i); }              // 지운 획은 이름을 남겨 다시 살아나지 않게 한다
  reset() { this.map.clear(); this.dead.clear(); this.on(null); this.save(); }
  save() { if (!this.key) return; clearTimeout(this.t); this.t = setTimeout(() => this.write(), 400); }
  write() { if (!this.key) return; clearTimeout(this.t); try { localStorage.setItem(this.key, JSON.stringify({ ink: this.all(), dead: [...this.dead].slice(-2000) })); } catch { /* 꽉 참 */ } }
}

function trace(c, s) {
  const p = s.p, n = p.length / 3; if (!n) return;
  const col = PEN[s.c] || '#fff'; c.lineCap = c.lineJoin = 'round';
  if (n < 2) { c.fillStyle = col; c.beginPath(); c.arc(p[0], p[1], s.w * .8, 0, TAU); c.fill(); return; }
  c.strokeStyle = col; c.globalAlpha = .16; c.lineWidth = s.w * 3.4; c.beginPath(); c.moveTo(p[0], p[1]);
  for (let i = 1; i < n - 1; i++) { const a = i * 3, b = a + 3; c.quadraticCurveTo(p[a], p[a + 1], (p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2); }
  c.lineTo(p[(n - 1) * 3], p[(n - 1) * 3 + 1]); c.stroke(); c.globalAlpha = 1;
  let px = p[0], py = p[1];
  for (let i = 1; i < n; i++) {
    const a = i * 3, e = i === n - 1, mx = e ? p[a] : (p[a] + p[a + 3]) / 2, my = e ? p[a + 1] : (p[a + 1] + p[a + 4]) / 2;
    c.lineWidth = s.w * (.55 + .1 * ((p[a - 1] + p[a + 2]) / 2));
    c.beginPath(); c.moveTo(px, py); c.quadraticCurveTo(p[a], p[a + 1], mx, my); c.stroke(); px = mx; py = my;
  }
}

export class Ink {
  constructor(stage, book) {
    this.stage = stage; this.book = book;
    [this.done, this.live] = [0, 1].map(() => { const c = document.createElement('canvas'); c.className = 'inkc'; stage.append(c); return c; });
    this.gd = this.done.getContext('2d'); this.gl = this.live.getContext('2d');
    this.shown = -1; this.dirty = this.liveDirty = true; this.cur = null; this.far = []; this.ghost = new Map();
    book.on = s => { if (s && s.s === this.shown && !this.dirty) trace(this.gd, s); else this.dirty = true; this.liveDirty = true; };
  }
  size(k) { for (const c of [this.done, this.live]) { c.width = W * k; c.height = H * k; c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } this.dirty = this.liveDirty = true; }
  // 칠판: 쓰는 중인 획들. 다 쓴 획이 도착하기 전에 사라지면 잠깐 붙들어 깜빡이지 않게 한다.
  setLive(list) {
    const now = performance.now(), ids = new Set(list.map(s => s.i));
    for (const s of this.far) if (!ids.has(s.i) && !this.book.has(s.i)) this.ghost.set(s.i, { s, t: now });
    for (const i of ids) this.ghost.delete(i);
    this.far = list; this.liveDirty = true;
  }
  draw(scene, alpha) {
    this.done.style.opacity = this.live.style.opacity = alpha;
    if (this.dirty || this.shown !== scene) { this.gd.clearRect(0, 0, W, H); for (const s of this.book.at(scene)) trace(this.gd, s); this.shown = scene; this.dirty = false; this.liveDirty = true; }
    const now = performance.now();
    for (const [i, o] of this.ghost) if (this.book.has(i) || now - o.t > 1500) { this.ghost.delete(i); this.liveDirty = true; }
    if (!this.liveDirty) return;
    this.liveDirty = false; this.gl.clearRect(0, 0, W, H);
    for (const s of [this.cur, ...this.far, ...[...this.ghost.values()].map(o => o.s)]) if (s && s.s === scene && !this.book.has(s.i)) trace(this.gl, s);
  }

  /* ───── 아이패드에서 펜 받기 ─────
     to: scene() begin(획) finish(획) drop(획) kill(획들) finger(켜짐) */
  write(to) {
    const el = this.live, stat = this.stat = { pen: false, dense: 0, palm: 0 };
    const mine = 'lesson:pen'; let id = null, kind = '', undo = [];
    const tool = this.tool = { pen: 0, erase: false, finger: true };
    const setFinger = v => { tool.finger = v; to.finger(v); };
    this.setFinger = setFinger; if (localStorage.getItem(mine)) setFinger(false);
    const pos = e => { const r = this.stage.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * H)]; };
    const force = e => e.pointerType === 'pen' ? Math.round(clamp(e.pressure * 1.5, 0, 1) * 9) : 5;
    const kill = list => { if (!list.length) return; for (const s of list) this.book.kill(s.i); to.kill(list); };
    const rub = (x, y) => kill(this.book.at(to.scene()).filter(s => { for (let i = 0; i < s.p.length; i += 3) if (Math.hypot(s.p[i] - x, s.p[i + 1] - y) < 26) return true; return false; }));
    const start = (x, y, f) => { this.cur = { i: 's' + Math.random().toString(36).slice(2, 10), s: to.scene(), c: tool.pen, w: 6, p: [x, y, f] }; this.liveDirty = true; to.begin(this.cur); };
    const finish = () => { const s = this.cur; this.cur = null; if (!s) return; undo.push(s.i); this.book.add(s); this.liveDirty = true; to.finish(s); };
    const toss = () => { const s = this.cur; this.cur = null; id = null; if (s) { this.liveDirty = true; to.drop(s); } };

    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'pen') {
        if (!stat.pen) { stat.pen = true; if (!localStorage.getItem(mine)) { localStorage.setItem(mine, '1'); setFinger(false); } }
        if (id != null && kind === 'touch') { stat.palm++; toss(); }      // 손바닥이 먼저 닿았으면 그 획은 버린다
      } else if (e.pointerType === 'touch' && !tool.finger) { stat.palm++; return; }
      if (id != null) return;
      e.preventDefault(); id = e.pointerId; kind = e.pointerType; try { el.setPointerCapture(id); } catch { /* 이미 뗌 */ }
      const [x, y] = pos(e);
      if (tool.erase || e.buttons === 32) { this.cur = null; rub(x, y); } else start(x, y, force(e));
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== id) return; e.preventDefault();
      if (!this.cur) { const [x, y] = pos(e); return rub(x, y); }
      const all = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; if (!all.length) all.push(e);
      if (all.length > stat.dense) stat.dense = all.length;
      for (const c of all) { const [x, y] = pos(c), p = this.cur.p, n = p.length; if (Math.hypot(x - p[n - 3], y - p[n - 2]) >= 3) p.push(x, y, force(c)); }
      this.liveDirty = true;
      if (this.cur.p.length > 9000) { const p = this.cur.p.slice(-3); finish(); start(...p); }   // 아주 긴 획은 나눈다
    });
    const lift = e => { if (e.pointerId !== id) return; id = null; finish(); };
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'selectstart']) el.addEventListener(t, e => e.preventDefault(), { passive: false });
    this.undo = () => { while (undo.length) { const s = this.book.map.get(undo.pop()); if (s) return kill([s]); } };
    this.wipe = () => kill(this.book.at(to.scene()));
    this.flush = () => { if (this.cur) { id = null; finish(); } };         // 장면을 넘기기 전에 쓰던 획을 마친다
  }
}
