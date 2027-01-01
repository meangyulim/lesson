// 글씨. Book은 획을 모아 두는 공책, Ink는 화면에 그리고 펜을 받는 곳.
// 좌표는 어느 기기든 1920×1080 기준이다.
import { W, H } from './player.js';
import { clamp, newId, round, press, speed, wide, code, MID, taper, outline, bounds, cut, touches, lassoed, moved, shape, line, modern } from './stroke.js';
export const toInt = h => 0x1000000 + parseInt(h.slice(1), 16), toHex = c => '#' + (c & 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase();
export const LASER = ['#FF3B30', '#34E07A', '#4DA3FF'];
const now = () => performance.now();

export class Book {
  constructor(key) {                                         // key가 있으면 이 기기에도 적어 둔다
    this.key = key; this.map = new Map(); this.dead = new Set(); this.on = () => {}; this.heard = () => {}; this.t = 0; this.busy = () => false;
    if (!key) return;
    try { const d = JSON.parse(localStorage.getItem(key)); if (d) { d.ink.forEach(s => this.map.set(s.i, modern(s))); d.dead.forEach(i => this.dead.add(i)); } } catch { /* 처음 */ }
    addEventListener('pagehide', () => this.write());
  }
  has(i) { return this.map.has(i); }
  all() { return [...this.map.values()]; }
  at(scene) { return this.all().filter(s => s.s === scene); }
  add(s) { if (this.dead.has(s.i)) return; const old = this.map.get(s.i); this.map.set(s.i, s); this.on(s, old ? old : null); this.heard(s.s); this.save(); }
  remove(i) { const s = this.map.get(i); if (s) { this.map.delete(i); this.on(null, s); this.heard(s.s); } this.save(); }
  kill(i) { this.dead.add(i); this.remove(i); }              // 지운 획은 이름을 남겨 다시 살아나지 않게 한다
  reset() { this.map.clear(); this.dead.clear(); this.on(null, null); this.heard(null); this.save(); }
  // 기기에 적는 일은 글씨가 많으면 오래 걸린다. 쓰는 도중에는 미루고 손을 멈췄을 때 한다(서버에는 획마다 이미 갔다).
  save() { if (!this.key) return; clearTimeout(this.t); this.t = setTimeout(() => this.busy() ? this.save() : this.write(), 1200); }
  write() { if (!this.key) return; clearTimeout(this.t); try { localStorage.setItem(this.key, JSON.stringify({ ink: this.all(), dead: [...this.dead].slice(-4000) })); } catch { /* 꽉 참 */ } }
}

const memo = new WeakMap();                                  // 다 쓴 획의 모양은 한 번만 계산한다
const known = s => { let m = memo.get(s); if (!m) memo.set(s, m = { path: s.k === 1 ? null : outline(s, new Path2D()), box: bounds([s], 3) }); return m; };
export function trace(c, s, live) {
  if (!s.p.length) return;
  const col = toHex(s.c);
  if (s.k === 1) {                                                 // 형광펜: 한 번에 칠해야 겹친 자리가 진해지지 않는다
    const p = s.p; c.globalAlpha = .36; c.strokeStyle = col; c.lineCap = c.lineJoin = 'round'; c.lineWidth = s.w; c.beginPath(); c.moveTo(p[0], p[1]);
    for (let i = 3; i < p.length - 3; i += 3) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 3]) / 2, (p[i + 1] + p[i + 4]) / 2);
    c.lineTo(p.at(-3) + (p.length < 6 ? .1 : 0), p.at(-2)); c.stroke(); c.globalAlpha = 1; return;
  }
  c.fillStyle = col; c.fill(live ? outline(s, new Path2D()) : known(s).path);
}
// 형광펜은 언제나 글씨 밑에 깔린다
export const traceAll = (c, list) => { for (const s of list) if (s.k === 1) trace(c, s); for (const s of list) if (s.k !== 1) trace(c, s); };

export class Ink {
  constructor(stage, book) {
    this.stage = stage; this.book = book;
    [this.done, this.live] = [0, 1].map(() => { const c = document.createElement('canvas'); c.className = 'inkc'; stage.append(c); return c; });
    this.beam = { on: false, to: null, head: null, tail: [], m: 0, c: 0 };      // 레이저. 화면에 하나뿐이다
    this.gd = this.done.getContext('2d'); this.gl = this.live.getContext('2d');
    this.shown = -1; this.dirty = this.liveDirty = true; this.area = null; this.cur = null; this.guess = []; this.far = []; this.ghost = new Map(); this.head = new Map();
    this.sel = null; this.loop = null; this.rubber = null; this.roll = this.rolled = 0;      // roll: 길게 미는 HTML에서 내려온 만큼. 글씨의 자리는 화면이 아니라 내용에서 잰다
    book.on = (add, gone) => {
      if (add && !gone && add.k !== 1 && add.s === this.shown && !this.dirty && !this.area) this.down(this.gd, () => trace(this.gd, add));      // 새 획은 덧그리면 된다
      else if (!add && !gone) this.dirty = true;
      else for (const s of [add, gone]) if (s && s.s === this.shown) this.touch(known(s).box);
      this.liveDirty = true;
    };
  }
  down(g, f) { g.save(); g.translate(0, -this.roll); f(); g.restore(); }
  touch(b) { const a = this.area; this.area = a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b]; }
  size(k) { this.k = k; for (const c of [this.done, this.live]) { c.width = Math.round(W * k); c.height = Math.round(H * k); c.getContext('2d').setTransform(k, 0, 0, k, 0, 0); } this.dirty = this.liveDirty = true; }
  // 레이저. p = [x, y, 모양(0 점, 1 자취), 색]. 내 화면에서는 펜 끝에 바로 붙고, 칠판에서는 띄엄띄엄 오는 자리를 부드럽게 잇는다.
  point(p, far) { const b = this.beam; if (p) { b.to = [p[0], p[1]]; b.m = p[2] || 0; b.c = p[3] || 0; if (!b.on || !far) b.head = b.to; if (!b.on) b.cut = true; b.on = true; } else b.on = false; this.liveDirty = true; }
  glow(l) {
    const b = this.beam, t = now(), life = b.m ? 1100 : 130; if (!b.on && !b.tail.length) return;
    if (b.on) { b.head = [b.head[0] + (b.to[0] - b.head[0]) * .42, b.head[1] + (b.to[1] - b.head[1]) * .42]; if (Math.hypot(b.to[0] - b.head[0], b.to[1] - b.head[1]) < .6) b.head = b.to; const e = b.tail.at(-1); if (!e || b.cut || Math.hypot(e[0] - b.head[0], e[1] - b.head[1]) > 1.5) b.tail.push([...b.head, t, b.cut]); b.cut = false; }
    b.tail = b.tail.filter(q => t - q[2] < life); const col = LASER[b.c] || LASER[0], w = b.m ? 9 : 13; l.lineCap = 'round';
    for (let i = 1; i < b.tail.length; i++) { const a = b.tail[i - 1], q = b.tail[i]; if (q[3]) continue; const k = 1 - (t - q[2]) / life; l.strokeStyle = col; l.globalAlpha = k * (b.m ? .9 : .45); l.lineWidth = w * (.35 + .65 * k); l.beginPath(); l.moveTo(a[0], a[1]); l.lineTo(q[0], q[1]); l.stroke(); }
    if (b.on) { const [x, y] = b.head; for (const [r, a] of [[26, .16], [18, .28], [10.5, 1]]) { l.globalAlpha = a; l.fillStyle = col; l.beginPath(); l.arc(x, y, r, 0, 7); l.fill(); } l.globalAlpha = 1; l.fillStyle = '#fff'; l.beginPath(); l.arc(x, y, 4.6, 0, 7); l.fill(); }
    l.globalAlpha = 1; this.liveDirty = true;                // 사라질 때까지 이어서 그린다
  }
  // 다른 기기에서 쓰는 중인 획들. 다 쓴 획이 도착하기 전에 사라지면 잠깐 붙들어 깜빡이지 않게 한다.
  setLive(list) {
    const ids = new Set(list.map(s => s.i));
    for (const s of this.far) if (!ids.has(s.i) && !this.book.has(s.i)) this.ghost.set(s.i, { s, t: now() });
    for (const i of ids) this.ghost.delete(i);
    this.far = list; this.liveDirty = true;
  }
  draw(scene, alpha) {
    this.done.style.opacity = this.live.style.opacity = alpha;
    const hidden = this.sel && this.sel.m ? new Set(this.sel.list.map(s => s.i)) : null, g = this.gd; if (this.rolled !== this.roll) { this.rolled = this.roll; this.dirty = this.liveDirty = true; }
    if (this.dirty || this.shown !== scene) { g.clearRect(0, 0, W, H); this.down(g, () => traceAll(g, this.book.at(scene).filter(s => !hidden || !hidden.has(s.i)))); this.shown = scene; this.dirty = false; this.area = null; this.liveDirty = true; }
    else if (this.area) {                                    // 바뀐 자리만 다시 그린다
      const [a, b, c, d] = this.area; this.area = null;
      g.save(); g.translate(0, -this.roll); g.beginPath(); g.rect(a, b, c - a, d - b); g.clip(); g.clearRect(a, b, c - a, d - b);
      traceAll(g, this.book.at(scene).filter(s => { const o = known(s).box; return o[0] < c && o[2] > a && o[1] < d && o[3] > b && (!hidden || !hidden.has(s.i)); })); g.restore();
    }
    for (const [i, o] of this.ghost) if (this.book.has(i) || now() - o.t > 1500) { this.ghost.delete(i); this.liveDirty = true; }
    // 0.04초마다 뭉쳐서 오는 점을 한꺼번에 내놓지 않고 펜 끝이 흐르듯 따라가게 한다
    const flow = this.far.filter(s => s.s === scene && !this.book.has(s.i)).map(s => { const n = s.p.length / 3, h = Math.min(n, (this.head.get(s.i) || 0) + Math.max(1, Math.ceil((n - (this.head.get(s.i) || 0)) * .34))); if (h !== this.head.get(s.i)) this.liveDirty = true; this.head.set(s.i, h); return h === n ? s : { ...s, p: s.p.slice(0, h * 3) }; });
    if (!this.far.length && this.head.size) this.head.clear();
    if (!this.liveDirty) return;
    this.liveDirty = false; const l = this.gl; l.clearRect(0, 0, W, H); l.save(); l.translate(0, -this.roll);
    for (const s of [...flow, ...[...this.ghost.values()].map(o => o.s).filter(s => s.s === scene && !this.book.has(s.i))]) trace(l, s, true);
    const c = this.cur; if (c && c.s === scene) { trace(l, this.guess.length ? { ...c, p: [...c.p, ...this.guess] } : c, true); const t = now(); if (this.stat && this.last && t - this.last < 250) { this.stat.gap.push(t - this.last); if (this.stat.gap.length > 600) this.stat.gap.shift(); } this.last = t; } else this.last = 0;
    this.tools(l, scene); this.glow(l); l.restore();
  }
  tools(l, scene) {                                          // 내 화면에만 보이는 것: 올가미, 고른 자리, 지우개 자국
    const u = 1 / (this.zoom || 1);
    if (this.rubber) for (const [c, w] of [['rgba(0,0,0,.45)', 4], ['rgba(255,255,255,.9)', 2]]) { l.strokeStyle = c; l.lineWidth = w * u; l.beginPath(); l.arc(...this.rubber, 0, 7); l.stroke(); }
    if (this.loop && this.loop.length > 1) { l.strokeStyle = '#5B8CFF'; l.lineWidth = 3 * u; l.setLineDash([10 * u, 8 * u]); l.beginPath(); this.loop.forEach(([x, y], i) => i ? l.lineTo(x, y) : l.moveTo(x, y)); l.stroke(); l.setLineDash([]); }
    const s = this.sel; if (!s || s.scene !== scene) return;
    if (s.m) traceAll(l, s.list.map(x => moved(x, s.m)));
    const [a, b, c, d] = this.frame(); l.strokeStyle = '#5B8CFF'; l.lineWidth = 2.5 * u; l.setLineDash([9 * u, 7 * u]); l.strokeRect(a, b, c - a, d - b); l.setLineDash([]);
    l.fillStyle = '#5B8CFF'; l.beginPath(); l.arc(c, d, 13 * u, 0, 7); l.fill();
  }
  frame() { const { box: [a, b, c, d], m } = this.sel; if (!m) return [a, b, c, d]; const X = x => m.ox + (x - m.ox) * m.k + m.dx, Y = y => m.oy + (y - m.oy) * m.k + m.dy; return [X(a), Y(b), X(c), Y(d)]; }

  /* ───── 펜 받기 (아이패드, 허락받은 칠판) ─────
     to: scene() begin(획) finish(획) drop(획) swap(지운 획들, 더한 획들) dot([x,y,모양,색] 또는 null) look(확대) changed() picked(고른 것) */
  write(to, tool) {
    const el = this.live, stat = this.stat = { pen: false, force: false, dense: 0, palm: 0, max: 0, zoom: 0, touch: 0, gap: [], late: [], hz: [] };
    this.tool = tool; this.to = to; this.past = []; this.next = []; this.clip = null;
    let id = null, kind = '', mode = '', at = [0, 0], soft = [0, 0], t0 = 0, f0 = MID, run = 0, hold = 0, still = [0, 0], snap = null, g = null, sent = 0, penAt = -1e9;
    const zoom = () => this.zoom || 1, box = () => this.stage.getBoundingClientRect();
    const on = (e, r = box()) => [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H], pos = (e, r) => { const [x, y] = on(e, r); return [round(x), round(y + this.roll)]; };      // on: 화면에서의 자리 · pos: 내용에서의 자리
    const has = list => list.filter(s => this.book.has(s.i));
    const note = e => { if (!e.out.length && !e.in.length) return; this.past.push(e); if (this.past.length > 200) this.past.shift(); this.next = []; to.changed(); };
    const swap = (out, add) => { for (const s of out) this.book.kill(s.i); for (const s of add) this.book.add(s); if (out.length || add.length) to.swap(out, add); };
    const change = (out, add) => { swap(out, add); note({ s: to.scene(), out, in: add }); };
    const size = k => tool[k].ws[tool[k].w];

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
    const real = e => e.pointerType === 'pen' && stat.force, feel = () => [0, tool.pen.feel / 100 * 1.25, tool.pen.feel / 100 * 2][tool.pen.type], tip = () => [0, tool.pen.tip / 100 * .8, tool.pen.tip / 100][tool.pen.type], reach = () => 8 + this.cur.w * 3.2;
    const force = (e, x, y, dt) => {                         // 필압이 있으면 필압, 없으면 빠르기
      if (tool.kind === 'mark') return MID;
      if (e.pointerType === 'pen' && e.pressure > 0 && e.pressure !== .5) stat.force = true;
      const pen = real(e); if (pen) stat.max = Math.max(stat.max, e.pressure);
      const want = wide(press(pen ? e.pressure : speed(Math.hypot(x - at[0], y - at[1]) / Math.max(1, dt)), feel()));
      f0 += (want - f0) * (1 - Math.exp(-Math.max(1, dt) / (pen ? 14 : 45)));
      return code(f0 * (1 - tip() * .7 * Math.max(0, 1 - run / reach())));                                       // 획 머리도 살짝 가늘게
    };
    const start = (e, x, y) => {
      const m = tool.kind === 'mark', o = tool[m ? 'mark' : 'pen'], k = m ? 1 : o.dash ? 2 : 0; at = soft = still = [x, y]; t0 = e.timeStamp; run = 0; f0 = wide(press(real(e) ? e.pressure : .34, m ? 0 : feel()));
      this.cur = { i: newId(), s: to.scene(), c: o.cs[o.c], w: size(m ? 'mark' : 'pen'), ...(k ? { k } : {}), p: [x, y, m ? MID : code(f0 * (1 - tip() * .5))] }; snap = null; this.guess = []; this.liveDirty = true;
      if (m && o.straight) { snap = 'line'; to.begin({ ...this.cur }); } else { to.begin(this.cur); wait(); }
    };
    const finish = () => {
      clearTimeout(hold); this.guess = []; const s = this.cur; this.cur = null; if (!s) return;
      if (!snap && s.p.length > 3) { const [x, y] = this.raw || at; if (Math.hypot(x - at[0], y - at[1]) > 2.5 / zoom()) s.p.push(x, y, s.p.at(-1)); if (s.k !== 1 && tip()) s.p = taper(s.p, tip(), 8 + s.w * 3.2); }      // 손떨림 보정으로 뒤처진 끝을 잇고 꼬리를 뺀다
      this.book.add(s); this.liveDirty = true; to.finish(s); note({ s: s.s, out: [], in: [s] });
    };
    const toss = () => { clearTimeout(hold); this.guess = []; const s = this.cur; this.cur = null; id = null; mode = ''; if (s) { this.liveDirty = true; to.drop(s); } };
    const wait = () => { clearTimeout(hold); if (tool.kind === 'pen' && !tool.pen.snap) return; hold = setTimeout(() => {      // 그리고 0.6초 멈추면 반듯하게
      const c = this.cur, r = c && !snap && shape(c.p); if (!r) return;
      snap = r.kind; to.drop(c); this.cur = { ...c, i: newId(), p: r.p }; this.guess = []; to.begin({ ...this.cur }); this.liveDirty = true;
    }, 600); };
    const draw = e => {
      const r = box(), all = (e.getCoalescedEvents && e.getCoalescedEvents()) || []; if (!all.length) all.push(e);
      if (all.length > stat.dense) stat.dense = all.length; stat.late.push(now() - e.timeStamp); if (stat.late.length > 600) stat.late.shift();
      this.raw = pos(e, r);
      if (snap) { if (snap === 'line') { this.cur.p = line(this.cur.p[0], this.cur.p[1], ...this.raw); this.liveDirty = true; } return; }
      const gap = 1.8 / zoom(), p = this.cur.p, lag = (tool.kind === 'mark' ? 20 : tool.pen.smooth) * .34;                  // 손떨림 보정: 펜 자리를 조금 늦게 따라간다(1/1000초)
      for (const c of all) {
        const q = pos(c, r), dt = Math.max(0, c.timeStamp - (this.seen || t0)), k = lag ? 1 - Math.exp(-Math.max(1, dt) / lag) : 1; this.seen = c.timeStamp; soft = [soft[0] + (q[0] - soft[0]) * k, soft[1] + (q[1] - soft[1]) * k];
        const [x, y] = soft, d = Math.hypot(x - at[0], y - at[1]); if (d < gap) continue; run += d; stat.hz.push(c.timeStamp); if (stat.hz.length > 600) stat.hz.shift();
        p.push(round(x), round(y), force(c, x, y, c.timeStamp - t0)); at = [round(x), round(y)]; t0 = c.timeStamp;
      }
      if (Math.hypot(this.raw[0] - still[0], this.raw[1] - still[1]) > 7 / zoom()) { still = this.raw; wait(); }
      // 잉크가 언제나 펜 끝까지 닿아 보이게: 보정으로 뒤처진 만큼과, 브라우저가 내다본 한 걸음(저장하지 않음)
      const f = p.at(-1), n = e.getPredictedEvents ? e.getPredictedEvents()[0] : null, a = this.raw; this.guess = Math.hypot(a[0] - at[0], a[1] - at[1]) > 1 ? [...a, f] : [];
      if (n) { const [x, y] = pos(n, r), dx = a[0] - p.at(-6), dy = a[1] - p.at(-5); if (Math.hypot(x - a[0], y - a[1]) < 22 && (x - a[0]) * dx + (y - a[1]) * dy > 0) this.guess.push(x, y, f); }
      this.liveDirty = true;
      if (p.length > 9000) { const q = p.slice(-3), c = { ...this.cur }; finish(); this.cur = { ...c, i: newId(), p: q }; to.begin(this.cur); }   // 아주 긴 획은 나눈다
    };

    /* 지우기: 문지르는 동안 바뀐 것을 모아 0.1초마다 한 번에 보낸다 */
    const rub = (x, y) => {
      const r = size('rub') / 2 / zoom(), e = [...at, x, y]; at = [x, y]; this.rubber = [x, y, r]; this.liveDirty = true;
      for (const s of this.book.at(to.scene())) {
        if (tool.rub.only && s.k !== 1) continue;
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
    const beside = (list, d) => { const [, , c, e] = bounds(list, 0); return list.map(s => ({ ...moved(s, { ox: 0, oy: 0, k: 1, dx: c + d < W ? d : -d, dy: e + d < H + this.roll ? d : -d }), s: to.scene() })); };
    this.selDrop = () => { const l = has(this.sel.list); this.pick(null); change(l, []); };
    this.selDup = () => { const l = beside(has(this.sel.list), 46); change([], l); this.pick(l); };
    this.selCopy = () => { this.clip = has(this.sel.list); this.pick(null); to.changed(); };
    this.paste = () => { if (!this.clip) return; const l = this.clip[0].s === to.scene() ? beside(this.clip, 46) : this.clip.map(s => ({ ...s, i: newId(), s: to.scene() })); change([], l); this.pick(l); };      // 다른 쪽에 붙이면 같은 자리에
    this.selColor = c => { const l = has(this.sel.list), q = l.map(s => ({ ...s, i: newId(), c })); change(l, q); this.pick(q); };

    /* 손가락 두 개: 확대와 옮기기 (아이패드). 손바닥을 확대로 잘못 알아듣지 않게 까다롭게 가린다 */
    const fingers = new Map(); let pin = null;
    const pinch = () => { const v = [...fingers.values()], [a, b] = v.length > 1 ? v : [v[0], v[0]]; return { d: Math.hypot(a.x - b.x, a.y - b.y), c: [(a.x + b.x) / 2, (a.y + b.y) / 2], n: v.length }; };
    const anchor = go => { pin = fingers.size ? { ...pinch(), z: to.look(), go } : null; };
    const gone = f => Math.hypot(f.x - f.x0, f.y - f.y0);
    const view = done => { const q = pinch(), z = pin.z, k = pin.n > 1 && q.n > 1 ? clamp(z.k * q.d / pin.d, 1, 5) : z.k; to.look({ k, x: q.c[0] - (pin.c[0] - z.x) * k / z.k, y: q.c[1] - (pin.c[1] - z.y) * k / z.k }, done); };
    const slide = e => {                                     // 처리했으면 true
      const f = fingers.get(e.pointerId); if (!f) return false; f.x = e.clientX; f.y = e.clientY; if (!pin) return false;
      if (pin.h) { const q = pinch(), r = box(), k = W / r.width; if (Math.abs(q.d - pin.d) > 70) { pin.h.rest(); anchor(true); return true; } pin.h.push(...on({ clientX: q.c[0], clientY: q.c[1] }, r), (q.c[0] - pin.c[0]) * k, (q.c[1] - pin.c[1]) * k); pin.c = q.c; return true; }      // 길게 이어지는 HTML은 두 손가락으로 민다
      if (!pin.go) {
        const v = [...fingers.values()], q = pinch(), far = Math.hypot(q.c[0] - pin.c[0], q.c[1] - pin.c[1]);
        if (pin.n > 1 ? !(v.every(f => gone(f) > 9) && (Math.abs(q.d - pin.d) > 26 || far > 26)) : far < 18) return true;      // 둘 다 뚜렷이 움직여야 확대
        const h = pin.n > 1 && zoom() === 1 && far > Math.abs(q.d - pin.d) && web(); if (h && h.push) { pin.h = h; pin.c = q.c; return true; }
        anchor(true); if (pin.n > 1) stat.zoom++;
      }
      view(false); return true;
    };

    /* HTML 화면 만지기: 손가락은 화면을 만지고 펜은 글씨를 쓴다. 「손」을 고르면 펜과 마우스도 화면을 만진다.
       펜을 쓰는 중에는 손바닥이 먼저 닿기도 해서, 손가락은 잠깐 기다렸다가 펜이 오지 않으면 전한다 */
    const web = () => to.hand && to.hand(); let tip1 = null; const poke = () => { const f = tip1; if (!f || f.on) return; clearTimeout(f.t); f.on = true; f.h.down(f.x, f.y); }, letgo = () => { const f = tip1; tip1 = null; if (f) { clearTimeout(f.t); if (f.on) f.h.drop(); } };
    const feelWeb = (e, h) => { e.preventDefault(); letgo(); const [x, y] = on(e); tip1 = { id: e.pointerId, h, x, y, cx: e.clientX, cy: e.clientY, on: false }; try { el.setPointerCapture(e.pointerId); } catch { /* 이미 뗌 */ } tip1.t = setTimeout(poke, stat.pen ? 110 : 70); };      // 두 번째 손가락이 따라오는지도 이 사이에 본다

    el.addEventListener('pointerdown', e => {
      const pen = e.pointerType === 'pen', touch = e.pointerType === 'touch';
      if (pen) {
        letgo();
        penAt = now(); stat.pen = true; if (tool.finger && to.look) to.finger(tool.finger = false);              // 펜을 한 번 쓰면 손가락은 글씨를 쓰지 않는다
        if (id != null && kind === 'touch') { stat.palm++; toss(); } fingers.clear(); if (pin && pin.h) pin.h.rest(); if (pin && pin.go) to.look(to.look(), true); pin = null;      // 손바닥이 먼저 닿았으면 그 획은 버린다
      } else if (touch && to.look) {
        const wideTouch = Math.max(e.width || 0, e.height || 0); stat.touch = Math.max(stat.touch, Math.round(wideTouch));
        if ((id != null && kind === 'pen') || now() - penAt < 900 || wideTouch > 90) { stat.palm++; return; }
        fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: now() }); const v = [...fingers.values()];
        const h = web(); if (h && v.length === 1) return feelWeb(e, h); if (h && v.length === 2 && (v[1].t - v[0].t > 350 || pinch().d < 90 || !tool.zoom)) return; if (h && v.length === 2) letgo();
        if (v.length === 2) { if (v[1].t - v[0].t > 350 || pinch().d < 90 || !tool.zoom) { if (!tool.finger) { stat.palm++; return; } } else { if (id != null) toss(); e.preventDefault(); return anchor(false); } }
        if (v.length > 2) { pin = null; return; }
        if (!tool.finger) { if (zoom() > 1 && v.length === 1) anchor(false); else stat.palm++; return; }
      }
      if (id != null || (e.pointerType === 'mouse' && e.button)) return;
      e.preventDefault(); id = e.pointerId; kind = e.pointerType; this.seen = 0; try { el.setPointerCapture(id); } catch { /* 이미 뗌 */ }
      const [x, y] = this.raw = pos(e, box()), what = e.buttons === 32 ? 'rub' : tool.kind;
      if (what === 'hand') { g = web(); if (g) { mode = 'hand'; g.down(...on(e)); } else id = null; return; }
      if (this.sel && what !== 'sel') this.pick(null);
      if (what === 'dot') { mode = 'dot'; this.point([x, y, tool.dot.m, tool.dot.c]); to.dot([x, y, tool.dot.m, tool.dot.c]); }
      else if (what === 'rub') { mode = 'rub'; at = [x, y]; g = { out: new Map(), in: new Map(), kill: new Map(), add: new Map() }; sent = now(); rub(x, y); }
      else if (what === 'sel') { if (!grab(x, y)) { this.pick(null); mode = 'sel'; this.loop = [[x, y]]; } }
      else { mode = 'pen'; start(e, x, y); }
    });
    el.addEventListener('pointermove', e => {
      if (slide(e)) return e.preventDefault();
      if (tip1 && e.pointerId === tip1.id) { e.preventDefault(); if (!tip1.on && Math.hypot(e.clientX - tip1.cx, e.clientY - tip1.cy) > 8) poke(); if (tip1.on) tip1.h.move(...on(e)); return; }
      if (id == null && tool.kind === 'hand' && e.pointerType === 'mouse') { const h = web(); if (h) h.over(...on(e)); return; }
      if (e.pointerId !== id) return; e.preventDefault(); if (kind === 'pen') penAt = now();
      if (mode === 'pen') return this.cur && draw(e); if (mode === 'hand') return g.move(...on(e));
      const r = box(), [x, y] = pos(e, r);
      if (mode === 'rub') for (const c of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) rub(...pos(c, r));
      else if (mode === 'dot') { this.point([x, y, tool.dot.m, tool.dot.c]); to.dot([x, y, tool.dot.m, tool.dot.c]); }
      else if (mode === 'sel') { const l = this.loop.at(-1); if (Math.hypot(l[0] - x, l[1] - y) > 4) this.loop.push([x, y]); this.liveDirty = true; }
      else if (mode) drag(x, y);
    });
    const end = e => {
      const m = mode; id = null; mode = '';
      if (m === 'pen') finish();
      else if (m === 'hand') { if (e && e.type === 'pointerup') g.up(...on(e)); else g.drop(); g = null; }
      else if (m === 'rub') { push(); this.rubber = null; this.liveDirty = true; const e = { s: to.scene(), out: [...g.out.values()], in: [...g.in.values()] }; g = null; note(e); if (tool.rub.back && e.out.length) to.back && to.back(); }
      else if (m === 'dot') { this.point(null); to.dot(null); }
      else if (m === 'sel') this.pick(this.loop.length > 4 ? lassoed(this.book.at(to.scene()), this.loop) : null);
      else if (m) place();
    };
    const lift = e => {
      if (tip1 && e.pointerId === tip1.id) { const f = tip1; fingers.delete(e.pointerId); if (e.type === 'pointerup') { poke(); tip1 = null; f.h.up(...on(e)); } else letgo(); return; }
      if (fingers.delete(e.pointerId) && pin) { if (pin.h) { pin.h.rest(); pin = null; return; } const go = pin.go; if (fingers.size && zoom() > 1) anchor(go); else pin = null; if (go) to.look(to.look(), true); }
      if (e.pointerId === id) { if (kind === 'pen') penAt = now(); end(e); }
    };
    el.addEventListener('pointerup', lift); el.addEventListener('pointercancel', lift);
    el.addEventListener('pointerleave', e => { const h = tool.kind === 'hand' && id == null && e.pointerType === 'mouse' && web(); if (h) h.out(); });
    el.addEventListener('wheel', e => { const h = web(); if (!h) return; e.preventDefault(); const r = box(), k = W / r.width * (e.deltaMode ? 30 : 1); h.wheel(...on(e, r), e.deltaX * k, e.deltaY * k); }, { passive: false });
    for (const t of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu', 'selectstart']) el.addEventListener(t, e => e.preventDefault(), { passive: false });
    this.busy = () => id != null && mode !== 'dot' && mode !== 'hand'; this.rest = () => now() - penAt; this.book.busy = () => this.busy() || now() - penAt < 900;
    this.flush = () => { letgo(); if (id != null) end(); this.pick(null); };        // 장면을 넘기기 전에 쓰던 것을 마친다
  }
}
