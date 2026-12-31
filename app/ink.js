// 글씨. Book은 획을 모아 두는 공책, Ink는 화면에 그리고 펜을 받는 곳.
// 좌표는 어느 기기든 1920×1080 기준이다.
import { W, H } from './player.js';
import { clamp, newId, round, press, speed, FEEL, outline, bounds, cut, touches, lassoed, moved, shape, line } from './stroke.js';
export const PEN = ['#FFFFFF', '#FFE066', '#74D3FF', '#FF86B0', '#7CE8A4', '#FFA45C'];
export const SIZE = { pen: [3.6, 6, 10], mark: [24, 38, 60], rub: [14, 30, 62] };
const now = () => performance.now();

export class Book {
  constructor(key) {                                         // key가 있으면 이 기기에도 적어 둔다
    this.key = key; this.map = new Map(); this.dead = new Set(); this.on = () => {}; this.t = 0; this.busy = () => false;
    if (!key) return;
    try { const d = JSON.parse(localStorage.getItem(key)); if (d) { d.ink.forEach(s => this.map.set(s.i, s)); d.dead.forEach(i => this.dead.add(i)); } } catch { /* 처음 */ }
    addEventListener('pagehide', () => this.write());
  }
  has(i) { return this.map.has(i); }
  all() { return [...this.map.values()]; }
  at(scene) { return this.all().filter(s => s.s === scene); }
  add(s) { if (this.dead.has(s.i)) return; const old = this.map.get(s.i); this.map.set(s.i, s); this.on(s, old ? old : null); this.save(); }
  remove(i) { const s = this.map.get(i); if (s) { this.map.delete(i); this.on(null, s); } this.save(); }
  kill(i) { this.dead.add(i); this.remove(i); }              // 지운 획은 이름을 남겨 다시 살아나지 않게 한다
  reset() { this.map.clear(); this.dead.clear(); this.on(null, null); this.save(); }
  // 기기에 적는 일은 글씨가 많으면 오래 걸린다. 쓰는 도중에는 미루고 손을 멈췄을 때 한다(서버에는 획마다 이미 갔다).
  save() { if (!this.key) return; clearTimeout(this.t); this.t = setTimeout(() => this.busy() ? this.save() : this.write(), 1200); }
  write() { if (!this.key) return; clearTimeout(this.t); try { localStorage.setItem(this.key, JSON.stringify({ ink: this.all(), dead: [...this.dead].slice(-4000) })); } catch { /* 꽉 참 */ } }
}

const memo = new WeakMap();                                  // 다 쓴 획의 모양은 한 번만 계산한다
const known = s => { let m = memo.get(s); if (!m) memo.set(s, m = { path: s.k ? null : outline(s, new Path2D()), box: bounds([s], 3) }); return m; };
export function trace(c, s, live) {
  if (!s.p.length) return;
  const col = PEN[s.c] || '#fff';
  if (s.k) {                                                 // 형광펜: 한 번에 칠해야 겹친 자리가 진해지지 않는다
    const p = s.p; c.globalAlpha = .36; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.lineWidth = s.w; c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 3; i < p.length - 3; i += 3) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
    c.lineTo(p.at(-3) + (p.length < 6 ? .1 : 0), p.at(-2)); c.stroke(); c.globalAlpha = 1; return;
  }
  c.fillStyle = col; c.fill(live ? outline(s, new Path2D()) : known(s).path);
}
// 형광펜은 언제나 글씨 밑에 깔린다
export const traceAll = (c, list) => { for (const s of list) if (s.k) trace(c, s); for (const s of list) if (!s.k) trace(c, s); };

export class Ink {
  constructor(stage, book) {
    this.stage = stage; this.book = book;
    [this.done, this.live] = [0, 1].map(() => { const c = document.createElement('canvas'); c.className = 'inkc'; stage.append(c); return c; });
    this.spot = document.createElement('div'); this.spot.className = 'spot'; this.spot.hidden = true; stage.append(this.spot);
    this.gd = this.done.getContext('2d'); this.gl = this.live.getContext('2d');
    this.shown = -1; this.dirty = this.liveDirty = true; this.area = null; this.cur = null; this.guess = []; this.far = []; this.ghost = new Map(); this.head = new Map();
    this.sel = null; this.loop = null; this.rubber = null;
    book.on = (add, gone) => {
      if (add && !gone && !add.k && add.s === this.shown && !this.dirty && !this.area) trace(this.gd, add);      // 새 획은 덧그리면 된다
      else if (!add && !gone) this.dirty = true;
      else for (const s of [add, gone]) if (s && s.s === this.shown) this.touch(known(s).box);
      this.liveDirty = true;
    };
  }
  touch(b) { const a = this.area; this.area = a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b]; }
  size(k) { this.k = k; for (const c of [this.done, this.live]) { c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } this.dirty = this.liveDirty = true; }
  point(p) { const e = this.spot; if (!p) { e.hidden = true; return; } e.style.transform = `translate(${p[0]}px,${p[1]}px)`; if (e.hidden) { e.classList.add('jump'); e.hidden = false; e.offsetWidth; e.classList.remove('jump'); } }
  // 다른 기기에서 쓰는 중인 획들. 다 쓴 획이 도착하기 전에 사라지면 잠깐 붙들어 깜빡이지 않게 한다.
  setLive(list) {
    const ids = new Set(list.map(s => s.i));
    for (const s of this.far) if (!ids.has(s.i) && !this.book.has(s.i)) this.ghost.set(s.i, { s, t: now() });
    for (const i of ids) this.ghost.delete(i);
    this.far = list; this.liveDirty = true;
  }
  draw(scene, alpha) {
    this.done.style.opacity = this.live.style.opacity = alpha;
    const hidden = this.sel && this.sel.m ? new Set(this.sel.list.map(s => s.i)) : null, g = this.gd;
    if (this.dirty || this.shown !== scene) { g.clearRect(0, 0, W, H); traceAll(g, this.book.at(scene).filter(s => !hidden || !hidden.has(s.i))); this.shown = scene; this.dirty = false; this.area = null; this.liveDirty = true; }
    else if (this.area) {                                    // 바뀐 자리만 다시 그린다
      const [a, b, c, d] = this.area; this.area = null;
      g.save(); g.beginPath(); g.rect(a, b, c - a, d - b); g.clip(); g.clearRect(a, b, c - a, d - b);
      traceAll(g, this.book.at(scene).filter(s => { const o = known(s).box; return o[0] < c && o[2] > a && o[1] < d && o[3] > b && (!hidden || !hidden.has(s.i)); })); g.restore();
    }
    for (const [i, o] of this.ghost) if (this.book.has(i) || now() - o.t > 1500) { this.ghost.delete(i); this.liveDirty = true; }
    // 0.04초마다 뭉쳐서 오는 점을 한꺼번에 내놓지 않고 펜 끝이 흐르듯 따라가게 한다
    const flow = this.far.filter(s => s.s === scene && !this.book.has(s.i)).map(s => { const n = s.p.length / 3, h = Math.min(n, (this.head.get(s.i) || 0) + Math.max(1, Math.ceil((n - (this.head.get(s.i) || 0)) * .34))); if (h !== this.head.get(s.i)) this.liveDirty = true; this.head.set(s.i, h); return h === n ? s : { ...s, p: s.p.slice(0, h * 3) }; });
    if (!this.far.length && this.head.size) this.head.clear();
    if (!this.liveDirty) return;
    this.liveDirty = false; const l = this.gl; l.clearRect(0, 0, W, H);
    for (const s of [...flow, ...[...this.ghost.values()].map(o => o.s).filter(s => s.s === scene && !this.book.has(s.i))]) trace(l, s, true);
    const c = this.cur; if (c && c.s === scene) trace(l, this.guess.length ? { ...c, p: [...c.p, ...this.guess] } : c, true);
    this.tools(l, scene);
  }
  tools(l, scene) {                                          // 내 화면에만 보이는 것: 올가미, 고른 자리, 지우개 자국
    const u = 1 / (this.zoom || 1);
    if (this.rubber) { l.strokeStyle = 'rgba(255,255,255,.75)'; l.lineWidth = 2 * u; l.beginPath(); l.arc(...this.rubber, 0, 7); l.stroke(); }
    if (this.loop && this.loop.length > 1) { l.strokeStyle = '#8FB0FF'; l.lineWidth = 3 * u; l.setLineDash([10 * u, 8 * u]); l.beginPath(); this.loop.forEach(([x, y], i) => i ? l.lineTo(x, y) : l.moveTo(x, y)); l.stroke(); l.setLineDash([]); }
    const s = this.sel; if (!s || s.scene !== scene) return;
    if (s.m) traceAll(l, s.list.map(x => moved(x, s.m)));
    const [a, b, c, d] = this.frame(); l.strokeStyle = '#8FB0FF'; l.lineWidth = 2.5 * u; l.setLineDash([9 * u, 7 * u]); l.strokeRect(a, b, c - a, d - b); l.setLineDash([]);
    l.fillStyle = '#8FB0FF'; l.beginPath(); l.arc(c, d, 13 * u, 0, 7); l.fill();
  }
  frame() { const { box: [a, b, c, d], m } = this.sel; if (!m) return [a, b, c, d]; const X = x => m.ox + (x - m.ox) * m.k + m.dx, Y = y => m.oy + (y - m.oy) * m.k + m.dy; return [X(a), Y(b), X(c), Y(d)]; }

  /* ───── 펜 받기 (아이패드, 허락받은 칠판) ─────
     to: scene() begin(획) finish(획) drop(획) swap(지운 획들, 더한 획들) dot([x,y] 또는 null) look(확대) changed() finger(켜짐) */
  write(to, tool) {
    const el = this.live, stat = this.stat = { pen: false, force: false, dense: 0, palm: 0, max: 0 };
    this.tool = tool; this.to = to; this.past = []; this.next = [];
    let id = null, kind = '', mode = '', at = [0, 0], t0 = 0, f0 = 50, hold = 0, still = [0, 0], snap = null, g = null, sent = 0, penAt = -1e9;
    const zoom = () => this.zoom || 1, box = () => this.stage.getBoundingClientRect();
    const pos = (e, r) => [round((e.clientX - r.left) / r.width * W), round((e.clientY - r.top) / r.height * H)];
    const has = list => list.filter(s => this.book.has(s.i));
    const note = e => { if (!e.out.length && !e.in.length) return; this.past.push(e); if (this.past.length > 200) this.past.shift(); this.next = []; to.changed(); };
    const swap = (out, add) => { for (const s of out) this.book.kill(s.i); for (const s of add) this.book.add(s); if (out.length || add.length) to.swap(out, add); };
    const change = (out, add) => { swap(out, add); note({ s: to.scene(), out, in: add }); };
    this.change = change;

    // 되돌리기·다시 실행: 지운 획은 새 이름으로 살아나므로, 쌓아 둔 기록 속의 이름도 함께 바꾼다
    const step = (from, into, a, b) => {
      let i = from.length - 1; while (i >= 0 && from[i].s !== to.scene()) i--; if (i < 0) return;
      this.pick(null); const [e] = from.splice(i, 1), back = e[a].map(s => ({ ...s, i: newId() })), map = new Map(e[a].map((s, j) => [s.i, back[j]])), out = has(e[b]);
      for (const x of [...this.past, ...this.next, e]) for (const k of ['in', 'out']) x[k] = x[k].map(s => map.get(s.i) || s);
      swap(out, back); into.push(e); to.changed();
    };
    this.undo = () => step(this.past, this.next, 'out', 'in'); this.redo = () => step(this.next, this.past, 'in', 'out');
    this.can = () => [this.past, this.next].map(l => l.some(e => e.s === to.scene()));
    this.forget = () => { this.past = []; this.next = []; this.pick(null); to.changed(); };
    this.wipe = () => { this.pick(null); const all = this.book.at(to.scene()); if (all.length) change(all, []); };

    /* 쓰기 */
    const force = (e, x, y, t) => {                          // 필압이 있으면 필압, 없으면 빠르기
      const mark = tool.kind === 'mark'; if (mark) return 50;
      if (e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== .5) stat.force = true;
      const feel = FEEL[tool.pen.feel], real = e.pointerType === 'pen' && stat.force;
      if (real) stat.max = Math.max(stat.max, e.pressure);
      const want = press(real ? e.pressure : speed(Math.hypot(x - at[0], y - at[1]) / Math.max(1, t - t0)), feel);
      return f0 = Math.round(f0 + (want - f0) * (real ? .5 : .22));
    };
    const start = (e, x, y) => {
      const m = tool.kind === 'mark', o = m ? tool.mark : tool.pen; at = still = [x, y]; t0 = e.timeStamp; f0 = press(e.pointerType === 'pen' && stat.force ? e.pressure : .34, FEEL[tool.pen.feel]);
      this.cur = { i: newId(), s: to.scene(), c: o.c, w: SIZE[m ? 'mark' : 'pen'][o.w], ...(m ? { k: 1 } : {}), p: [x, y, m ? 50 : f0] }; snap = null; this.liveDirty = true; to.begin(this.cur); wait();
    };
    const finish = () => { clearTimeout(hold); this.guess = []; const s = this.cur; this.cur = null; if (!s) return; this.book.add(s); this.liveDirty = true; to.finish(s); note({ s: s.s, out: [], in: [s] }); };
    const toss = () => { clearTimeout(hold); this.guess = []; const s = this.cur; this.cur = null; id = null; mode = ''; if (s) { this.liveDirty = true; to.drop(s); } };
    const wait = () => { clearTimeout(hold); hold = setTimeout(() => {      // 그리고 0.55초 멈추면 반듯하게
      const c = this.cur, r = c && !snap && shape(c.p); if (!r) return;
      snap = r.kind; to.drop(c); this.cur = { ...c, i: newId(), p: r.p }; this.guess = []; to.begin({ ...this.cur }); this.liveDirty = true;
    }, 550); };
    const draw = e => {
      const r = box(), all = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; if (!all.length) all.push(e);
      if (all.length > stat.dense) stat.dense = all.length;
      if (snap) { if (snap === 'line') { this.cur.p = line(this.cur.p[0], this.cur.p[1], ...pos(e, r)); this.liveDirty = true; } return; }
      const gap = 2.2 / zoom(), p = this.cur.p;
      for (const c of all) { const [x, y] = pos(c, r); if (Math.hypot(x - at[0], y - at[1]) < gap) continue; const f = force(c, x, y, c.timeStamp); p.push(x, y, f); at = [x, y]; t0 = c.timeStamp; }
      if (Math.hypot(at[0] - still[0], at[1] - still[1]) > 7 / zoom()) { still = at; wait(); }
      const next = e.getPredictedEvents ? e.getPredictedEvents().slice(0, 2) : [];                                // 펜 끝을 조금 앞질러 그려 늦어 보이지 않게 (저장하지 않음)
      this.guess = next.flatMap(c => { const [x, y] = pos(c, r); return Math.hypot(x - at[0], y - at[1]) < 60 ? [x, y, f0] : []; });
      this.liveDirty = true;
      if (p.length > 9000) { const q = p.slice(-3); finish(); this.cur = { ...this.book.all().at(-1), i: newId(), p: q }; to.begin(this.cur); }   // 아주 긴 획은 나눈다
    };

    /* 지우기: 문지르는 동안 바뀐 것을 모아 0.1초마다 한 번에 보낸다 */
    const rub = (x, y) => {
      const r = SIZE.rub[tool.rub.w] / zoom(), e = [...at, x, y]; at = [x, y]; this.rubber = [x, y, r]; this.liveDirty = true;
      for (const s of this.book.at(to.scene())) {
        const b = known(s).box; if (b[0] - r > Math.max(e[0], x) || b[2] + r < Math.min(e[0], x) || b[1] - r > Math.max(e[1], y) || b[3] + r < Math.min(e[1], y)) continue;
        const left = tool.rub.part ? cut(s, e, r) : touches(s, e, r) ? [] : null; if (!left) continue;
        if (g.add.delete(s.i)) this.book.remove(s.i); else { this.book.kill(s.i); g.kill.set(s.i, s); }
        if (!g.in.delete(s.i)) g.out.set(s.i, s);
        for (const q of left) { this.book.add(q); g.in.set(q.i, q); g.add.set(q.i, q); }
      }
      if (now() - sent > 100) push();
    };
    const push = () => { sent = now(); if (g.kill.size || g.add.size) to.swap([...g.kill.values()], [...g.add.values()]); g.kill.clear(); g.add.clear(); };

    /* 올가미 */
    this.pick = list => { this.loop = null; if (this.sel && this.sel.m) this.dirty = true; this.sel = list && list.length ? { list, scene: to.scene(), box: bounds(list, 8), m: null } : null; this.liveDirty = true; to.picked && to.picked(this.sel); };
    const grab = (x, y) => {
      const s = this.sel, u = 1 / zoom(); if (!s) return false; const [a, b, c, d] = s.box;
      if (Math.hypot(x - c, y - d) < 36 * u) mode = 'grow'; else if (x > a - 14 * u && x < c + 14 * u && y > b - 14 * u && y < d + 14 * u) mode = 'move'; else return false;
      at = [x, y]; s.m = { ox: s.box[0], oy: s.box[1], k: 1, dx: 0, dy: 0 }; this.dirty = true; to.picked && to.picked(null); return true;
    };
    const drag = (x, y) => { const s = this.sel, m = s.m; if (mode === 'move') { m.dx = x - at[0]; m.dy = y - at[1]; } else { const [a, b, c, d] = s.box; m.k = clamp(Math.max((x - a) / (c - a), (y - b) / (d - b)), .2, 6); } this.liveDirty = true; };
    const place = () => {
      const { list, m } = this.sel; this.sel.m = null; this.dirty = true; if (m.k === 1 && Math.hypot(m.dx, m.dy) < 3) return this.pick(list);
      const out = has(list), add = out.map(s => moved(s, m)); change(out, add); this.pick(add);        // 옮기는 사이 다른 기기가 지운 획은 빼고
    };
    this.selDrop = () => { const l = has(this.sel.list); this.pick(null); change(l, []); };
    this.selCopy = () => { const [a, b, c, d] = this.sel.box, l = has(this.sel.list).map(s => moved(s, { ox: 0, oy: 0, k: 1, dx: c + 46 < W ? 46 : -46, dy: d + 46 < H ? 46 : -46 })); change([], l); this.pick(l); };
    this.selColor = c => { const l = has(this.sel.list), q = l.map(s => ({ ...s, i: newId(), c })); change(l, q); this.pick(q); };

    /* 손가락 두 개: 확대와 옮기기 (아이패드) */
    const fingers = new Map(); let pin = null;
    const pinch = () => { const v = [...fingers.values()], [a, b] = v.length > 1 ? v : [v[0], v[0]], c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), c, n: v.length }; };
    const anchor = () => { pin = fingers.size ? { ...pinch(), z: to.look() } : null; };
    const view = done => { const q = pinch(), z = pin.z, k = pin.n > 1 && q.n > 1 ? clamp(z.k * q.d / pin.d, 1, 5) : z.k; to.look({ k, x: q.c[0] - (pin.c[0] - z.x) * k / z.k, y: q.c[1] - (pin.c[1] - z.y) * k / z.k }, done); };

    el.addEventListener('pointerdown', e => {
      const pen = e.pointerType === 'pen', touch = e.pointerType === 'touch';
      if (pen) {
        penAt = now(); stat.pen = true; if (tool.finger && to.look) to.finger(tool.finger = false);              // 펜을 한 번 쓰면 손가락은 글씨를 쓰지 않는다
        if (id != null && kind === 'touch') { stat.palm++; toss(); } fingers.clear(); pin = null;                 // 손바닥이 먼저 닿았으면 그 획은 버린다
      } else if (touch && to.look) {
        if ((id != null && kind === 'pen') || now() - penAt < 400) { stat.palm++; return; }
        fingers.set(e.pointerId, [e.clientX, e.clientY]);
        if (fingers.size === 2) { if (id != null) toss(); e.preventDefault(); return anchor(); }
        if (fingers.size > 2) return;
        if (!tool.finger) { stat.palm++; if (zoom() > 1) anchor(); return; }
      }
      if (id != null || (e.pointerType === 'mouse' && e.button)) return;
      e.preventDefault(); id = e.pointerId; kind = e.pointerType; try { el.setPointerCapture(id); } catch { /* 이미 뗌 */ }
      const [x, y] = pos(e, box()), what = e.buttons === 32 ? 'rub' : tool.kind;
      if (this.sel && what !== 'sel') this.pick(null);
      if (what === 'dot') { mode = 'dot'; this.point([x, y]); to.dot([x, y]); }
      else if (what === 'rub') { mode = 'rub'; at = [x, y]; g = { out: new Map(), in: new Map(), kill: new Map(), add: new Map() }; sent = now(); rub(x, y); }
      else if (what === 'sel') { if (!grab(x, y)) { this.pick(null); mode = 'sel'; this.loop = [[x, y]]; } }
      else { mode = 'pen'; start(e, x, y); }
    });
    el.addEventListener('pointermove', e => {
      if (fingers.has(e.pointerId)) { fingers.set(e.pointerId, [e.clientX, e.clientY]); if (pin) { e.preventDefault(); if (pin.n === 1 && !pin.go) { const q = pinch(); if (Math.hypot(q.c[0] - pin.c[0], q.c[1] - pin.c[1]) < 14) return; anchor(); pin.go = true; } return view(false); } }      // 얹은 손바닥이 조금 움직인 것은 무시
      if (e.pointerId !== id) return; e.preventDefault(); if (kind === 'pen') penAt = now();
      if (mode === 'pen') return this.cur && draw(e);
      const r = box(), [x, y] = pos(e, r);
      if (mode === 'rub') for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) rub(...pos(c, r));
      else if (mode === 'dot') { this.point([x, y]); to.dot([x, y]); }
      else if (mode === 'sel') { const l = this.loop.at(-1); if (Math.hypot(l[0] - x, l[1] - y) > 4) this.loop.push([x, y]); this.liveDirty = true; }
      else if (mode) drag(x, y);
    });
    const end = () => {
      const m = mode; id = null; mode = '';
      if (m === 'pen') finish();
      else if (m === 'rub') { push(); this.rubber = null; this.liveDirty = true; note({ s: to.scene(), out: [...g.out.values()], in: [...g.in.values()] }); g = null; }
      else if (m === 'dot') { this.point(null); to.dot(null); }
      else if (m === 'sel') this.pick(this.loop.length > 4 ? lassoed(this.book.at(to.scene()), this.loop) : null);
      else if (m) place();
    };
    const lift = e => {
      if (fingers.delete(e.pointerId) && pin) { if (fingers.size && zoom() > 1) anchor(); else pin = null; to.look(to.look(), true); }
      if (e.pointerId === id) { if (kind === 'pen') penAt = now(); end(); }
    };
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'selectstart']) el.addEventListener(t, e => e.preventDefault(), { passive: false });
    this.busy = () => id != null && mode !== 'dot'; this.book.busy = () => this.busy() || now() - penAt < 900;
    this.flush = () => { if (id != null) end(); this.pick(null); };        // 장면을 넘기기 전에 쓰던 것을 마친다
  }
}
