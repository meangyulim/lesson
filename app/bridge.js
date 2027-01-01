// 넣은 HTML 안에서 도는 다리. live.js가 이 글을 HTML 맨 앞에 끼워 넣는다.
// 누르기, 끌기, 막대, 스크롤은 손이 직접 하지 않고 모두 여기서 일으킨다. 아이패드에서 한 일을 적어 보내면(ops) 칠판에 띄운 같은 HTML이 그대로 따라 한다.
// 이 HTML은 벽 안에 있다(sandbox). 이음판의 로그인, 글씨, 저장한 것에는 닿지 못한다.
// o: { id, ratio 또렷한 정도, swap 바꿔 읽을 말, lead 아이패드인지, way·key·base 안에 든 쪽을 세는 법, shoot 사진 찍는 중인지 }
(o => {
  const doc = document, root = doc.documentElement, listen = EventTarget.prototype.addEventListener, tell = m => parent.postMessage({ ieum: o.id, ...m }, '*'), now = Date.now.bind(Date), wait = window.setTimeout, rest = ms => new Promise(ok => wait.call(window, ok, ms)), fit = (x, a, b) => Math.min(b, Math.max(a, x));
  // 화면을 통째로 미는 칸. 대개 문서 전체지만, 화면을 거의 다 덮은 상자가 따로 미끄러지는 HTML도 있다
  let main = null; const page = () => main && main.isConnected ? main : doc.scrollingElement || root, hunt = () => { const s = doc.scrollingElement || root; main = null; if (s.scrollHeight > innerHeight + 4 || !doc.body) return; for (const e of [doc.body, ...doc.body.querySelectorAll('*')]) if (e.scrollHeight > e.clientHeight + 4 && e.clientWidth > innerWidth * .8 && e.clientHeight > innerHeight * .8 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { main = e; return; } };
  const whole = v => typeof v === 'number' && v >= 0 && v < 1e4, until = async (f, ms) => { for (const t = now(); now() - t < ms;) { if (fast > 0) rush(); if (f()) return true; await rest(16); } return !!f(); };

  /* ───── 두 기기에서 똑같이 돌게: 마우스가 달린 컴퓨터로 보이게 하고, 무작위와 움직임 설정을 맞춘다 ───── */
  const give = (x, k, get, set) => { try { Object.defineProperty(x, k, { configurable: true, get, set }); } catch { /* 못 바꾸는 브라우저 */ } };
  give(window, 'devicePixelRatio', () => o.ratio, () => {}); give(Navigator.prototype, 'maxTouchPoints', () => 0);
  for (const x of [window, Window.prototype, Document.prototype, HTMLElement.prototype, SVGElement.prototype]) for (const k of ['start', 'move', 'end', 'cancel']) try { delete x['ontouch' + k]; } catch { /* 그대로 */ }
  const mm = window.matchMedia; window.matchMedia = q => mm.call(window, o.swap.reduce((q, [a, b]) => q.replace(new RegExp(a, 'gi'), b), String(q)));
  const css = doc.createElement('style'); css.textContent = '*{scrollbar-width:none!important}*::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}'; (doc.head || root).append(css);      // 스크롤 막대의 폭은 기기마다 달라서, 두면 배치가 어긋난다
  let seed = 1; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // 기기에 저장하는 기능은 벽 안에서 막혀 있어 부르기만 해도 멈춘다. 창을 닫으면 사라지는 것으로 바꿔 끼운다
  for (const k of ['localStorage', 'sessionStorage']) {
    const m = new Map(), api = { getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem(k, v) { m.set(String(k), String(v)); }, removeItem(k) { m.delete(String(k)); }, clear() { m.clear(); }, key: i => [...m.keys()][i] ?? null };
    const box = new Proxy(api, { get: (t, p) => p in t ? t[p] : p === 'length' ? m.size : m.get(p), set(t, p, v) { m.set(String(p), String(v)); return true; }, deleteProperty(t, p) { m.delete(p); return true; } }); give(window, k, () => box);
  }
  give(doc, 'cookie', () => '', () => {});
  let mark = ''; for (const k of ['pushState', 'replaceState']) { const f = history[k]; history[k] = function (s, t, u) { try { return f.call(history, s, t, u); } catch { mark = (String(u || '').match(/#.*$/) || [''])[0]; } }; }
  const hash = () => location.hash || mark;
  // 서두르기: 여러 쪽을 한꺼번에 건너뛰거나 지난 일을 되살릴 때는 넘김 효과와 기다림을 잠깐 짧게 한다
  let fast = 0; const ends = a => a.effect && a.effect.getComputedTiming().endTime < 1e5, moves = () => { try { return doc.getAnimations().filter(a => a.playState === 'running'); } catch { return []; } }, hurry = on => { fast += on ? 1 : -1; }, rush = () => { for (const a of moves()) if (ends(a)) try { a.finish(); } catch { /* 그대로 */ } };
  // 안쪽 시계. 이 HTML이 보는 시각, 그리는 차례, 나중에 할 일을 모두 여기서 맡는다. 그래야 움직임을 건너뛸 때 시계만 앞으로 감을 수 있다. 사진을 찍는 동안에는 네 배로 간다
  const raw = performance.now.bind(performance), zero = raw(), birth = now(), tempo = o.shoot ? 4 : 1, stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp'); let ahead = 0; const inward = t => zero + (t - zero) * tempo + ahead, clock = () => inward(raw());
  performance.now = clock; Date.now = () => birth + (now() - birth) * tempo + ahead; if (stamp && stamp.get) give(Event.prototype, 'timeStamp', function () { return inward(stamp.get.call(this)); });
  const later = window.setTimeout, each = window.setInterval, unset = window.clearTimeout, jobs = new Map(), guard = (f, ...a) => { try { f.apply(window, a); } catch (e) { later.call(window, () => { throw e; }); } };
  window.setTimeout = (f, ms, ...a) => { ms = fast > 0 ? Math.min(+ms || 0, 20) : +ms || 0; if (typeof f !== 'function') return later.call(window, f, ms); const id = later.call(window, () => { jobs.delete(id); f.apply(window, a); }, ms); jobs.set(id, { t: clock() + ms, f: () => f.apply(window, a) }); return id; };
  window.setInterval = (f, ms, ...a) => { if (typeof f !== 'function') return each.call(window, f, ms); const every = Math.max(4, +ms || 0), j = { t: clock() + every, every, f: () => f.apply(window, a) }, id = each.call(window, () => { j.t = clock() + every; j.f(); }, ms); jobs.set(id, j); return id; };
  window.clearTimeout = window.clearInterval = id => { jobs.delete(id); unset.call(window, id); };
  // 펜으로 쓰는 동안에는 무거운 그림을 천천히 그려 펜이 밀리지 않게 한다(아이패드만. 칠판은 그대로 돈다)
  const paint = window.requestAnimationFrame, frames = new Map(); let hush = false, fid = 0, due = 0, last = 0, beaten = 0, cost = 0;
  const draw = t => { last = Math.max(last, t); for (const id of [...frames.keys()]) { const f = frames.get(id); if (f) { frames.delete(id); guard(f, last); } } };
  const beat = t => { if (hush && cost > 4 && t - beaten < 45) return void (due = paint.call(window, beat)); due = 0; beaten = t; const a = raw(); draw(inward(t)); cost += (raw() - a - cost) * .1; };
  window.requestAnimationFrame = f => { frames.set(++fid, f); due = due || paint.call(window, beat); return fid; }; window.cancelAnimationFrame = id => { frames.delete(id); };
  const stir = all => moves().some(a => all ? ends(a) : 'transitionProperty' in a);      // 아직 움직이는 중인지. 끝없이 도는 것은 세지 않는다
  if (o.shoot) { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, a) { return f.call(this, k, /webgl/.test(k) ? { ...a, preserveDrawingBuffer: true } : a); }; }      // 입체 그림도 사진에 찍히게

  /* ───── 손 대신 일으키는 일 ───── */
  const ID = 1, grip = new WeakSet(); let cap = null, over = null, hold = null, pop = null, real = false, ears = false;      // real: 지금 손이 한 일인지. 되살리는 중에는 아니다 · ears: 문서 전체에서 누르는 것을 듣고 있는지
  // 누르는 것을 듣고 있는 물건을 적어 둔다. 그런 것을 끌 때는 화면을 밀지 않는다
  EventTarget.prototype.addEventListener = function (k, f, x) { const me = this || window; if (/^(pointerdown|mousedown|touchstart)$/.test(k)) { if (me instanceof Element && me !== root && me !== doc.body) grip.add(me); else if (me instanceof Node || me === window) ears = true; } return listen.call(me, k, f, x); };
  Element.prototype.setPointerCapture = function () { cap = this; }; Element.prototype.releasePointerCapture = function () { if (cap === this) cap = null; }; Element.prototype.hasPointerCapture = function () { return cap === this; };
  PointerEvent.prototype.getCoalescedEvents = function () { return [this]; }; PointerEvent.prototype.getPredictedEvents = () => [];
  HTMLElement.prototype.focus = function () {};            // 글쇠는 언제나 이음판이 받는다. 안쪽이 가져가면 리모컨으로 쪽이 넘어가지 않는다
  const fire = (n, k, x, y, down, more) => {
    const P = /^pointer/.test(k) ? PointerEvent : k === 'wheel' ? WheelEvent : MouseEvent, e = new P(k, { bubbles: !/(enter|leave)$/.test(k), cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: /move|over|out|enter|leave/.test(k) ? (P === PointerEvent ? -1 : 0) : 0, buttons: down ? 1 : 0, ...(P === PointerEvent ? { pointerId: ID, pointerType: 'mouse', isPrimary: true, pressure: down ? .5 : 0, width: 1, height: 1 } : {}), ...more });
    return n.dispatchEvent(e);
  };
  const hit = (x, y) => doc.elementFromPoint(fit(x, 0, innerWidth - 1), fit(y, 0, innerHeight - 1)) || root, line = n => { const l = []; for (; n; n = n.parentElement) l.push(n); return l; };
  const pass = (n, x, y, d) => {                             // 손끝 아래의 물건이 바뀌었다: 나간 것과 들어간 것에 알린다
    if (n === over) return; const a = over && over.isConnected ? line(over) : [], b = n ? line(n) : []; over = n;
    if (a.length) { for (const k of ['pointerout', 'mouseout']) fire(a[0], k, x, y, d, { relatedTarget: n }); for (const e of a) if (!b.includes(e)) for (const k of ['pointerleave', 'mouseleave']) fire(e, k, x, y, d); }
    if (b.length) { for (const k of ['pointerover', 'mouseover']) fire(b[0], k, x, y, d); for (const e of b.reverse()) if (!a.includes(e)) for (const k of ['pointerenter', 'mouseenter']) fire(e, k, x, y, d); }
  };
  // 값 바꾸기. 리액트 같은 도구도 알아채게 원래의 손잡이로 넣는다
  const put = (n, k, v) => { let p = Object.getPrototypeOf(n), d = null; while (p && !(d = Object.getOwnPropertyDescriptor(p, k))) p = Object.getPrototypeOf(p); d && d.set ? d.set.call(n, v) : n[k] = v; }, said = (n, ...ks) => { for (const k of ks) n.dispatchEvent(new Event(k, { bubbles: true })); };
  const slide = (n, x, y) => {                               // 막대: 손끝의 자리로 값을 정한다. 세로로 세운 막대는 위가 큰 값이다
    const r = n.getBoundingClientRect(), up = r.height > r.width * 1.4, t = fit(up ? 1 - (y - r.top - 8) / (r.height - 16) : (x - r.left - 8) / (r.width - 16), 0, 1), lo = n.min === '' ? 0 : +n.min, hi = n.max === '' ? 100 : +n.max, was = n.value;
    put(n, 'value', String(lo + (hi - lo) * (!up && getComputedStyle(n).direction === 'rtl' ? 1 - t : t))); if (n.value !== was) said(n, 'input');
  };
  const roller = (n, side, any) => {                         // 밀어서 움직일 곳. 안쪽 상자가 먼저, 없으면 화면 전체. any: 그림 위에서도
    for (let e = n; e && e !== root && (e !== doc.body || e === main); e = e.parentElement) { const c = getComputedStyle(e); if (c.touchAction === 'none' && !any) return null; if (side ? e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(c.overflowX) : e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(c.overflowY)) return e; }
    const s = doc.scrollingElement || root, c = [root, doc.body].map(e => getComputedStyle(e)[side ? 'overflowX' : 'overflowY']).join(); return !/hidden|clip/.test(c) && (side ? s.scrollWidth > innerWidth + 2 : s.scrollHeight > innerHeight + 2) ? s : null;
  };
  const shut = () => { if (pop) pop.remove(); pop = null; };
  const menu = s => {                                        // 고르기 칸은 브라우저가 진짜 손으로만 연다. 같은 일을 하는 목록을 띄운다
    shut(); const r = s.getBoundingClientRect(), d = pop = doc.createElement('div'), c = getComputedStyle(s), size = Math.max(16, parseFloat(c.fontSize)), low = innerHeight - r.bottom > Math.min(320, s.options.length * size * 2 + 12); d.setAttribute('data-ieum', '');
    d.style.cssText = `all:initial;position:fixed;z-index:2147483647;box-sizing:border-box;left:${r.left}px;${low ? `top:${r.bottom + 4}px` : `bottom:${innerHeight - r.top + 4}px`};min-width:${r.width}px;max-height:${Math.max(160, (low ? innerHeight - r.bottom : r.top) - 16)}px;overflow:auto;padding:6px;border-radius:10px;background:#fff;color:#12183f;box-shadow:0 0 0 1px rgba(18,24,63,.16),0 12px 32px rgba(18,24,63,.28);font:500 ${size}px/1.2 ${c.fontFamily}`;
    [...s.options].forEach((p, i) => { const e = doc.createElement('div'); e.textContent = p.label; e.style.cssText = `padding:${size * .4}px ${size * .7}px;border-radius:6px;white-space:nowrap;${p.disabled ? 'opacity:.4;' : ''}${p.selected ? 'background:#ffe98a;' : ''}`; listen.call(e, 'click', () => { shut(); if (!p.disabled && s.selectedIndex !== i) { put(s, 'selectedIndex', i); said(s, 'input', 'change'); } }); d.append(e); });
    root.append(d);
  };
  const TYPED = /^(text|search|number|tel|url|email|password|)$/, typed = n => n.closest('textarea,[contenteditable=""],[contenteditable=true]') || (n.closest('input') && TYPED.test(n.closest('input').getAttribute('type') || '') ? n.closest('input') : null);
  const click = (n, x, y, two) => {
    const off = n.closest('button,input,select,textarea,option'); if (off && off.matches(':disabled')) return;
    const s = n.closest('select'), v = n.closest('video[controls],audio[controls]'), t = typed(n); if (s && !s.multiple) menu(s);
    if (v) { if (v.paused) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); else v.pause(); }
    if (t && real && !t.readOnly) tell({ ask: { n: road(t), v: t.isContentEditable ? t.textContent : t.value, kind: t.getAttribute('type') || '', say: (t.labels && t.labels[0] ? t.labels[0].textContent : t.getAttribute('aria-label') || t.placeholder || '').trim().slice(0, 60) } });
    fire(n, 'click', x, y, false, { detail: two ? 2 : 1 }); if (two) fire(n, 'dblclick', x, y, false, { detail: 2 });
  };
  // 밖으로 나가는 연결은 막는다. 나가면 칠판과 이어진 줄이 끊긴다. 같은 화면 안의 자리로 가는 것은 대신 해 준다
  listen.call(window, 'click', e => { const a = e.target.closest && e.target.closest('a[href],area[href]'); if (!a) return; const h = a.getAttribute('href'); if (/^javascript:/i.test(h)) return; e.preventDefault(); if (h[0] === '#') setTimeout(() => { try { location.hash = h; } catch { mark = h; } const t = h.length > 1 && doc.getElementById(decodeURIComponent(h.slice(1))); if (t) t.scrollIntoView(); }); }, true);
  listen.call(window, 'submit', e => e.preventDefault());

  // 끌어다 놓기(draggable): 들고 있는 것의 그림자를 손끝에 붙인다
  const haul = (n, k, x, y, d) => { try { return n.dispatchEvent(new DragEvent(k, { bubbles: true, cancelable: k !== 'dragend' && k !== 'dragleave', composed: true, view: window, clientX: x, clientY: y, dataTransfer: d })); } catch { return true; } };
  const ghost = (h, x, y) => { const g = h.ghost; g.style.left = h.r.left + x - h.x0 + 'px'; g.style.top = h.r.top + y - h.y0 + 'px'; };

  // 끌어서 쓰는 물건인지. 모든 일을 대신 듣는 큰 틀(리액트)은 세지 않고, 리액트가 물건에 적어 둔 것을 본다
  const note1 = (e, k) => { const x = Object.keys(e).find(x => x.startsWith(k)); return x && e[x]; }, wide = e => e.parentElement === doc.body && e.clientWidth > innerWidth * .9 && e.clientHeight > innerHeight * .9 || note1(e, '__reactContainer$');
  const held = e => { const p = note1(e, '__reactProps$') || {}; return grip.has(e) && !wide(e) || e.onpointerdown || e.onmousedown || p.onPointerDown || p.onMouseDown || p.onTouchStart; }, grasp = n => n.closest('input') || line(n).some(held) || n.closest('canvas') && (ears || window.onmousedown || window.onpointerdown || doc.onmousedown || doc.onpointerdown);
  const press = (n, x, y) => {
    if (pop && !pop.contains(n)) shut(); pass(n, x, y); fire(n, 'pointermove', x, y); fire(n, 'mousemove', x, y); const a = fire(n, 'pointerdown', x, y, true), b = !a || fire(n, 'mousedown', x, y, true, { detail: 1 }), range = n.closest('input[type=range]');
    hold = { n, r: n.getBoundingClientRect(), x, y, x0: x, y0: y, far: false, range: range && !range.disabled ? range : null, was: range && range.value, lift: n.closest('[draggable=true]'), free: a && b && !grasp(n) }; if (hold.range) slide(hold.range, x, y);
  };
  const drag = (x, y) => {
    const h = hold; if (!h) return; h.x = x; h.y = y; if (!h.far && Math.hypot(x - h.x0, y - h.y0) > 5) { h.far = true; if (h.lift && !h.range) { h.data = new DataTransfer(); if (!haul(h.lift, 'dragstart', h.x0, h.y0, h.data)) h.data = null; else { const r = h.r = h.lift.getBoundingClientRect(), g = h.ghost = h.lift.cloneNode(true); g.removeAttribute('id'); g.setAttribute('data-ieum', ''); g.style.cssText += `;position:fixed;z-index:2147483647;margin:0;width:${r.width}px;height:${r.height}px;opacity:.75;pointer-events:none;transition:none;animation:none`; root.append(g); } } }
    if (h.data) { ghost(h, x, y); const t = hit(x, y); if (t !== h.on) { if (h.on) haul(h.on, 'dragleave', x, y, h.data); haul(t, 'dragenter', x, y, h.data); h.on = t; } h.ok = !haul(t, 'dragover', x, y, h.data); return; }
    const t = cap || hit(x, y); pass(t, x, y, true); fire(t, 'pointermove', x, y, true); fire(t, 'mousemove', x, y, true); if (h.range) slide(h.range, x, y);
  };
  const release = (x, y, how) => {                           // how: 0 그만둠 · 1 누름 · 2 두 번 누름
    const h = hold; if (!h) return; hold = null; if (h.ghost) h.ghost.remove();
    if (h.data) { if (how && h.ok) haul(h.on, 'drop', x, y, h.data); haul(h.lift, 'dragend', x, y, h.data); return; }
    const t = cap || hit(x, y); fire(t, how ? 'pointerup' : 'pointercancel', x, y); fire(t, 'mouseup', x, y, false, { detail: 1 }); cap = null; if (h.range && h.range.value !== h.was) said(h.range, 'change'); if (!how) return;
    let c = h.n; while (c && !c.contains(t)) c = c.parentElement; if (c && c.isConnected) click(c, x, y, how === 2);
  };

  /* ───── 적는 말. 물건은 나무에서의 자리로, 손끝은 그 물건 안의 자리(만 분의 몇)로 적는다. 글꼴이 달라 조금 밀려 있어도 같은 것을 누른다 ───── */
  const road = n => { let s = ''; for (; n && n !== root && n.parentElement; n = n.parentElement) s = '.' + [].indexOf.call(n.parentElement.children, n) + s; return s.slice(1); };
  const walk = s => { let n = root; if (s) for (const i of s.split('.')) n = n && n.children[+i]; return n || null; };
  const inner = (r, x, y) => [Math.round((x - r.left) / (r.width || 1) * 1e4), Math.round((y - r.top) / (r.height || 1) * 1e4)], outer = (r, a, b) => [r.left + a / 1e4 * r.width, r.top + b / 1e4 * r.height];
  const far = e => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth], glide = new Map(); let gliding = false;
  const ease = () => { for (const [e, g] of glide) { const a = e.scrollTop, b = e.scrollLeft, near = !g.soft || Math.abs(g.t - a) < 2 && Math.abs(g.l - b) < 2; e.scrollTo({ top: near ? g.t : a + (g.t - a) * .4, left: near ? g.l : b + (g.l - b) * .4, behavior: 'instant' }); if (near || e.scrollTop === a && e.scrollLeft === b) glide.delete(e); } gliding = glide.size > 0; if (gliding) requestAnimationFrame(ease); };
  const roll = (e, a, b, soft) => { const [h, w] = far(e); glide.set(e, { t: a / 1e4 * h, l: b / 1e4 * w, soft }); if (!gliding) { gliding = true; ease(); } }, rolled = e => { const [h, w] = far(e); return ['s', road(e), h > 0 ? Math.round(e.scrollTop / h * 1e4) : 0, w > 0 ? Math.round(e.scrollLeft / w * 1e4) : 0]; };
  let count = 0;
  const DO = {
    m(s, a, b) { const n = walk(s); if (!n) return; const [x, y] = outer(n.getBoundingClientRect(), a, b), t = hit(x, y); pass(t, x, y); fire(t, 'pointermove', x, y); fire(t, 'mousemove', x, y); },
    d(s, a, b) { const n = walk(s); if (!n) return; if (hold) release(hold.x, hold.y, 0); const r = n.getBoundingClientRect(); press(n, ...outer(r, a, b)); hold.r0 = r; },      // 끄는 동안의 자리는 누른 그때의 물건 자리에서 잰다
    g(a, b) { if (hold) drag(...outer(hold.r0, a, b)); },
    u(a, b, how) { if (hold) release(...outer(hold.r0, a, b), how); },
    x() { if (hold) release(hold.x, hold.y, 0); }, l() { pass(null, -1, -1); },
    w(s, a, b, dx, dy) { const n = walk(s); if (n) fire(n, 'wheel', ...outer(n.getBoundingClientRect(), a, b), false, { deltaX: dx, deltaY: dy, deltaMode: 0 }); },
    s(s, a, b, soft) { const n = walk(s); if (n) roll(n, a, b, soft); },
    v(s, v) { const n = walk(s); if (!n) return; n.isContentEditable ? n.textContent = v : put(n, 'value', v); said(n, 'input', 'change'); }
  };
  const deed = (op, soft) => { if (/[duvw]/.test(op[0])) seed = 7919 * ++count; try { DO[op[0]](...op.slice(1), ...(op[0] === 's' ? [soft] : [])); } catch (e) { console.warn('[HTML]', e); } };      // 누른 뒤의 무작위도 두 기기가 같게 한다

  /* ───── 아이패드: 손이 한 일을 옮기고 적는다 ───── */
  let out = [], p0 = null, mine = null, pair = null, two = { t: 0, x: 0, y: 0 }, fling = 0; const flush = () => { if (!out.length) return; const e = out; out = []; tell({ ops: { e, ...(p0 == null ? {} : { p: p0 }) } }); };      // p: 이 일들을 시작할 때의 안쪽 쪽. 넘어가는 중이었으면 적지 않는다
  const log = op => { const l = out.at(-1); if (l && (op[0] === 'm' || op[0] === 's') && l[0] === op[0] && (op[0] === 'm' || l[1] === op[1])) out.pop(); out.push(op); }, note = () => { if (!out.length) p0 = way && !moving && way.page() === told && !stir() ? told : null; }, act = op => { note(); real = true; deed(op); real = false; log(op); };
  const flow = e => { note(); log(rolled(e)); };
  const push = (h, dx, dy) => { const t = performance.now(); h.roll.scrollTop -= dy; h.roll.scrollLeft -= dx; h.v = h.v * .6 - dy / Math.max(4, t - h.t) * .4; h.t = t; flow(h.roll); };
  const cast = h => { let v = performance.now() - h.t < 90 ? h.v * 16 : 0; const go = () => { if (Math.abs(v) < .4) return; const a = h.roll.scrollTop; h.roll.scrollTop += v; v *= .955; flow(h.roll); if (h.roll.scrollTop !== a) fling = requestAnimationFrame(go); }; go(); };      // 튕기면 조금 더 밀려간다
  const HAND = {
    d(x, y) { cancelAnimationFrame(fling); const n = hit(x, y), r = n.getBoundingClientRect(); act(['d', road(n), ...inner(r, x, y)]); mine = { n, r, x, y, x0: x, y0: y, roll: null, v: 0, t: performance.now() }; },
    g(x, y) {
      const h = mine; if (!h) return; const dx = x - h.x, dy = y - h.y;
      if (!h.roll && !h.sure && Math.hypot(x - h.x0, y - h.y0) > 7) { h.sure = true; const side = Math.abs(x - h.x0) > Math.abs(y - h.y0); if (hold && hold.free && !hold.lift) { const e = roller(h.n, side); if (e) { act(['x']); h.roll = e; } } }
      h.x = x; h.y = y; if (h.roll) return push(h, dx, dy);
      if (Math.hypot(x - h.x0, y - h.y0) > 2 || h.sure) act(['g', ...inner(h.r, x, y)]);
    },
    u(x, y) {
      const h = mine; mine = null; if (!h) return;
      if (h.roll) return cast(h);
      const t = performance.now(), dbl = t - two.t < 420 && Math.hypot(x - two.x, y - two.y) < 24; two = dbl ? { t: 0, x: 0, y: 0 } : { t, x, y }; act(['u', ...inner(h.r, x, y), dbl ? 2 : 1]);
    },
    x() { if (!mine) return; if (!mine.roll) act(['x']); mine = null; },
    p(x, y, dx, dy) { cancelAnimationFrame(fling); pair = pair || { roll: roller(hit(x, y), false, true), v: 0, t: performance.now() }; if (pair.roll) push(pair, dx, dy); }, q() { if (pair && pair.roll) cast(pair); pair = null; },      // 두 손가락: 그림 위에서도 화면을 민다
    m(x, y) { if (mine) return; const n = hit(x, y); act(['m', road(n), ...inner(n.getBoundingClientRect(), x, y)]); }, l() { act(['l']); },
    w(x, y, dx, dy) { const n = hit(x, y); let free = true; const see = e => { free = !e.defaultPrevented; }; listen.call(window, 'wheel', see, { once: true }); act(['w', road(n), ...inner(n.getBoundingClientRect(), x, y), dx, dy]); window.removeEventListener('wheel', see); const e = free && roller(n, Math.abs(dx) > Math.abs(dy)); if (e) { e.scrollTop += dy; e.scrollLeft += dx; flow(e); } },
    v(s, v) { act(['v', s, v]); }
  };

  /* ───── 안에 든 쪽. 장면이 넘어가는 HTML이면 지금 몇째인지 알아내고, 이음판이 넘기면 따라 넘긴다 ───── */
  const seen = e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e), x = innerWidth / 2, y = innerHeight / 2; return r.width > innerWidth * .4 && r.height > innerHeight * .4 && r.left <= x && r.right >= x && r.top <= y && r.bottom >= y && c.visibility !== 'hidden' && +c.opacity > .5; };
  const slides = () => { const m = new Map(); for (const e of doc.querySelectorAll('section,article,[class]')) if (/^(SECTION|ARTICLE)$/.test(e.tagName) || /(^|[-_\s])(slide|page|scene|step|screen)s?([-_\s\d]|$)/i.test(e.getAttribute('class'))) m.set(e.parentElement, [...(m.get(e.parentElement) || []), e]); return [...m.values()].find(l => l.length > 1 && l.filter(seen).length === 1); };
  const WAY = {
    ieum() { const d = window.ieum; return d && whole(d.page) && { page: () => d.page, count: d.count, ...('busy' in d ? { busy: () => !!d.busy } : {}), turn: d.turn && (n => d.turn(n)) }; },      // 이음판에 맞춰 만든 HTML: window.ieum = { page, count, turn(n) }
    reveal() { const R = window.Reveal; return R && R.getSlides && R.getSlidePastCount && { page: () => R.getSlidePastCount(), count: R.getSlides().length, turn(n) { const { h, v } = R.getIndices(R.getSlides()[n]); R.slide(h, v); } }; },
    deck() { const d = window.deck, k = d && ['go', 'page', 'index', 'current', 'cur', 'slide'].find(k => { try { return whole(d[k]); } catch { return false; } }); return k && { page: () => Math.round(d[k]), ...(whole(d.u) ? { busy: () => d.u !== d[k] } : {}) }; },
    slides() { const l = slides(); let at = 0; return l && { page() { const i = l.findIndex(seen); return i < 0 ? at : at = i; }, count: l.length }; },
    hash() { const f = () => { const m = hash().match(/(\d+)\/?$/); return m ? +m[1] - (o.base || 0) : 0; }; return { page: f }; }
  };
  const CODE = { ArrowRight: 39, ArrowLeft: 37, PageDown: 34, PageUp: 33, ArrowDown: 40, ArrowUp: 38, ' ': 32, Backspace: 8 }, BACK = { ArrowRight: 'ArrowLeft', PageDown: 'PageUp', ArrowDown: 'ArrowUp', ' ': 'PageUp' };
  const key = k => { for (const t of ['keydown', 'keyup']) { const e = new KeyboardEvent(t, { key: k, code: k === ' ' ? 'Space' : k, bubbles: true, cancelable: true, composed: true, view: window }); for (const p of ['keyCode', 'which']) give(e, p, () => CODE[k]); (doc.body || root).dispatchEvent(e); } };
  let way = null, told = null, asked = 0, moving = 0; const find = () => { if (!way && o.way) way = WAY[o.way]() || null; return way; };
  // 움직임 건너뛰기: 안쪽 시계를 빨리 감으며 그 사이에 할 일을 차례대로 시킨다. 한숨에 해서 중간 모습은 화면에 나오지 않는다.
  // 언제 끝나는지 알려 주는 HTML은 끝날 때까지, 모르는 HTML은 더 할 일이 없을 때까지(끝없이 도는 그림이 있으면 5초만큼만) 감는다
  const STEP = 100, still = () => !stir(true) && !frames.size && ![...jobs.values()].some(j => !j.every && j.t < clock() + 2000), wind = async () => {
    const sure = way && way.busy, t0 = raw(); let a = t0; since = 0;
    for (let v = 0, ok = 0; v < (sure ? 60000 : 5000) && raw() - t0 < (sure ? 4000 : 1200); v += STEP) {
      rush(); ahead += STEP; for (const [id, j] of [...jobs].filter(x => x[1].t <= clock()).sort((a, b) => a[1].t - b[1].t)) { if (!jobs.has(id)) continue; if (j.every) j.t += j.every; else { jobs.delete(id); unset.call(window, id); } guard(j.f); }
      draw(clock()); for (let i = 0; i < 4; i++) await null; if (sure ? sure() : !still()) ok = 0; else if (++ok > 2) break;
      if (raw() - a > 250) { await rest(0); a = raw(); }      // 무거운 HTML이면 가끔 숨을 돌린다
    } rush();
  }; let winding = null; const skip = () => winding || (winding = find() ? wind().finally(() => { winding = null; }) : null);      // 쪽이 없는 HTML은 감지 않는다. 돌던 실험이 혼자 앞서 가 버린다
  const turn = async (n, stop = () => false, cut = false) => {      // 한 장씩 넘긴다. 넘어가는 동안 눌러도 안 받는 HTML이 있어 바뀐 것을 보고 다음을 누른다. stop: 그 사이 다른 쪽으로 가라고 했는지 · cut: 움직임 없이
    if (!find()) return; if (cut && way.page() !== n && (way.busy ? way.busy() : stir(true))) await skip(); if (way.turn) { way.turn(n); return until(() => way.page() === n, 1500); } if (way.page() !== n && stir()) await until(() => way.page() === n || !stir(), 1500);
    const far = cut || Math.abs(n - way.page()) > 1; if (far) hurry(true); try {
      for (let i = 0, miss = 0; i < 300 && miss < 4 && !stop(); i++) { const a = way.page(), t = now(); if (a === n) return; key(n > a ? o.key : BACK[o.key]); await until(() => way.page() !== a || now() - t > 600 && !stir(), 1600); miss = way.page() === a ? miss + 1 : 0; if (far) await rest(40); }      // 멎었는데도 그대로면 못 받은 것이니 다시 누른다
    } finally { if (far) hurry(false); }
  };
  const calm = async old => { if (way && way.busy) { await until(() => !way.busy(), old ? 900 : 4000); await rest(old ? 40 : 120); } else if (old) await rest(60); else { await rest(way ? 500 : 150); await until(() => !stir(true), 2500); } };      // 다 넘어가고 멎을 때까지 기다린다. old: 지난 일을 되살리는 중이라 서두른다
  // 아이패드: 지금 움직이는 중인지 알린다. 넘긴 뒤에 새로 돌기 시작한 그림도 8초까지는 움직임으로 본다. since: 넘긴 때 · loops: 넘기기 전에 돌던 그림 수
  let since = 0, loops = 0, size0 = 0, stirred = null; const begun = n => { since = now(); loops = n; stirred = null; }, report = () => { const v = !!(moving || (way.busy ? way.busy() : stir(true) || since && now() - since < 8000 && frames.size > loops)); if (v !== stirred) tell({ move: stirred = v }); size0 = frames.size; };
  const look = () => { if (!o.lead || !find()) return; if (!moving && way.page() !== told) begun(size0); report(); if (hold || mine || pair || moving) return; const p = way.page(); if (p !== told) { told = p; flush(); tell({ ops: { e: [], to: p } }); tell({ page: p, q: asked }); } };      // 안에 있는 단추로 넘겼다. 한 일을 먼저 보내고 알린다. to: 그래서 어느 쪽이 되었는지
  // 처음 넣을 때 한 번: 어떻게 넘기는지, 모두 몇 장인지 알아본다
  async function probe() {
    for (const name of Object.keys(WAY)) {
      const w = WAY[name](); if (!w) continue; const a = w.page(); let k = null, base = 0;
      if (w.turn && whole(w.count)) { if (w.count > 1) return { way: name, count: w.count }; continue; }
      if (name === 'hash') { for (const x of Object.keys(BACK)) { const h = hash(); key(x); if (await until(() => hash() !== h && /\d\/?$/.test(hash()), 130)) { k = x; base = w.page() - 1; break; } } } else for (const x of Object.keys(BACK)) { key(x); if (await until(() => w.page() !== a, 350)) { if (w.page() === a + 1) k = x; break; } }
      if (!k) continue; if (w.count) return { way: name, key: k, count: w.count };
      let n = w.page(); for (let i = 0; i < 200; i++) { key(k); if (!await until(() => w.page() !== n, 420)) break; if (w.page() <= n) break; n = w.page(); } return { way: name, key: k, count: n - base + 1, ...(base ? { base } : {}) };
    }
    return { count: 1 };
  }

  /* ───── 사진: 보이는 것을 캔버스에 옮겨 그린다. 쪽 목록과 필기 PDF의 바탕이 된다 ───── */
  const load = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; }), pane = (w, h) => { const c = doc.createElement('canvas'); c.width = w; c.height = h; return c; };
  const pure = x => { try { const g = pane(1, 1).getContext('2d'); g.drawImage(x, 0, 0, 1, 1); g.getImageData(0, 0, 1, 1); return true; } catch { return false; } };      // 다른 사이트에서 온 그림은 옮겨 그릴 수 없다
  const PROP = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'display', 'visibility', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'color', 'stop-color', 'stop-opacity', 'transform', 'transform-origin', 'transform-box'];
  const vector = e => { const c = e.cloneNode(true), a = [e, ...e.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')], r = e.getBoundingClientRect(); a.forEach((x, i) => { const s = getComputedStyle(x); b[i].setAttribute('style', PROP.map(p => `${p}:${s.getPropertyValue(p)}`).join(';')); }); c.style.transform = 'none'; c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); c.setAttribute('width', r.width); c.setAttribute('height', r.height); return load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c))); };
  const parts = s => { const l = []; let d = 0, t = ''; for (const c of s) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) { l.push(t.trim()); t = ''; } else t += c; } return t.trim() ? [...l, t.trim()] : l; };
  const clear = c => !c || c === 'transparent' || /[,/]\s*0\)$/.test(c);
  const wash = (g, s, r) => {                                // 색이 번지는 바탕
    const l = parts(s.replace(/^[\w-]+\(/, '').replace(/\)$/, '')), first = /deg|turn|rad|^to |^at |circle|ellipse|closest|farthest/.test(l[0]) ? l.shift() : '', stops = l.map(x => { const m = x.match(/^(.*?)(?:\s+(-?[\d.]+)(%|px))?(?:\s+-?[\d.]+(?:%|px))?$/); return [m[1], m[2] == null ? null : m[3] === 'px' ? +m[2] / Math.max(r.width, r.height) : m[2] / 100]; }); let p;
    if (/^radial/.test(s) || /radial/.test(s.slice(0, 20))) { const c = first.match(/at\s+([\d.]+)%\s+([\d.]+)%/), x = r.left + r.width * (c ? c[1] / 100 : .5), y = r.top + r.height * (c ? c[2] / 100 : .5); p = g.createRadialGradient(x, y, 0, x, y, Math.hypot(Math.max(x - r.left, r.right - x), Math.max(y - r.top, r.bottom - y))); }
    else { const m = first.match(/(-?[\d.]+)deg/), TO = { 'to top': 0, 'to right': 90, 'to left': 270, 'to top right': 45, 'to right top': 45, 'to bottom right': 135, 'to right bottom': 135, 'to bottom left': 225, 'to left bottom': 225, 'to top left': 315, 'to left top': 315 }, a = (m ? +m[1] : TO[first] ?? 180) * Math.PI / 180, n = (Math.abs(r.width * Math.sin(a)) + Math.abs(r.height * Math.cos(a))) / 2, x = r.left + r.width / 2, y = r.top + r.height / 2; p = g.createLinearGradient(x - Math.sin(a) * n, y + Math.cos(a) * n, x + Math.sin(a) * n, y - Math.cos(a) * n); }
    stops.forEach(([c, t], i) => { try { p.addColorStop(fit(t ?? i / Math.max(1, stops.length - 1), 0, 1), c); } catch { /* 모르는 색 */ } }); return p;
  };
  async function photo(wide, high, read) {
    const s = page(); if (high) s.scrollTo({ top: 0, left: 0, behavior: 'instant' }); const H = high || innerHeight, k = Math.min(wide / innerWidth, Math.sqrt(16e6 / innerWidth / H)), cv = pane(Math.round(innerWidth * k), Math.round(H * k)), g = cv.getContext('2d'); g.scale(k, k); g.imageSmoothingQuality = 'high'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const base = [root, doc.body].map(e => e && getComputedStyle(e)).find(c => c && (!clear(c.backgroundColor) || c.backgroundImage !== 'none')); g.fillStyle = base && !clear(base.backgroundColor) ? base.backgroundColor : '#fff'; g.fillRect(0, 0, innerWidth, H); const all = { left: 0, top: 0, width: innerWidth, height: H, right: innerWidth, bottom: H };
    let z = 1;                                               // 통째로 줄이거나 키워 보여 주는 HTML이 많다. 지금 그리는 것이 몇 배로 보이는지
    const shape = (r, c) => { const q = [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius].map(x => /%/.test(x) ? parseFloat(x) / 100 * Math.min(r.width, r.height) : z * parseFloat(x) || 0); g.beginPath(); g.roundRect && q.some(Boolean) ? g.roundRect(r.left, r.top, r.width, r.height, q) : g.rect(r.left, r.top, r.width, r.height); };
    const back = async (r, c) => { if (!clear(c.backgroundColor)) { shape(r, c); g.fillStyle = c.backgroundColor; g.fill(); } if (c.backgroundImage === 'none' || /text/.test(c.webkitBackgroundClip || c.backgroundClip)) return; for (const l of parts(c.backgroundImage).reverse()) { if (/gradient/.test(l)) { shape(r, c); g.fillStyle = wash(g, l, r); g.fill(); } else { const u = (l.match(/url\(["']?(.*?)["']?\)/) || [])[1]; if (!/^(data|blob):/.test(u || '')) continue; const im = await load(u).catch(() => null); if (!im) continue; const w = im.naturalWidth || r.width, h = im.naturalHeight || r.height, z = /contain/.test(c.backgroundSize) ? Math.min(r.width / w, r.height / h) : /cover/.test(c.backgroundSize) ? Math.max(r.width / w, r.height / h) : 1, a = /100% 100%/.test(c.backgroundSize); g.save(); shape(r, c); g.clip(); a ? g.drawImage(im, r.left, r.top, r.width, r.height) : g.drawImage(im, r.left + (r.width - w * z) / 2, r.top + (r.height - h * z) / 2, w * z, h * z); g.restore(); } } };
    const edge = (r, c) => { for (const [n, x, y, w, h] of [['Top', r.left, r.top, r.width, 0], ['Right', r.right, r.top, 0, r.height], ['Bottom', r.left, r.bottom, r.width, 0], ['Left', r.left, r.top, 0, r.height]]) { const b = z * parseFloat(c[`border${n}Width`]), col = c[`border${n}Color`]; if (!b || /none|hidden/.test(c[`border${n}Style`]) || clear(col)) continue; if (n === 'Top' && parseFloat(c.borderTopLeftRadius) && z * parseFloat(c.borderLeftWidth) === b) { const q = { left: r.left + b / 2, top: r.top + b / 2, width: r.width - b, height: r.height - b }; shape(q, c); g.strokeStyle = col; g.lineWidth = b; g.stroke(); return; } g.fillStyle = col; g.fillRect(n === 'Right' ? x - b : x, n === 'Bottom' ? y - b : y, w || b, h || b); } };
    const ink = c => { const f = c.webkitTextFillColor || c.color; return clear(f) ? (c.backgroundImage.match(/(rgba?|oklch|oklab|color|hsla?|lab|lch)\([^()]*\)/) || [c.color])[0] : f; }, font = c => `${c.fontStyle} ${c.fontWeight} ${z * parseFloat(c.fontSize)}px ${c.fontFamily}`, range = doc.createRange();
    const words = (t, c) => { range.selectNodeContents(t); const q = range.getBoundingClientRect(); if (!q.width || q.bottom < 0 || q.top > H) return; read.push([Math.round(z * parseFloat(c.fontSize)), t.data.replace(/\s+/g, ' ').trim()]); g.font = font(c); g.fillStyle = ink(c); let i = 0; for (const ch of t.data) { if (ch.trim()) { range.setStart(t, i); range.setEnd(t, i + ch.length); const q = range.getBoundingClientRect(); if (q.width && q.bottom > 0 && q.top < H) { const m = g.measureText(ch), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; g.fillText(c.textTransform === 'uppercase' ? ch.toUpperCase() : ch, q.left, q.top + (q.height - a - d) / 2 + a); } } i += ch.length; } };
    const say = (t, r, c, left) => { g.font = font(c); g.fillStyle = ink(c); g.textBaseline = 'middle'; g.fillText(t, r.left + left, r.top + r.height / 2); g.textBaseline = 'alphabetic'; };
    const thing = async (e, r, c) => {                       // 글이 아닌 것들
      const t = e.tagName.toLowerCase(), pl = z * parseFloat(c.paddingLeft) || 0;
      if (t === 'canvas' || t === 'video') { if (pure(e)) g.drawImage(e, r.left, r.top, r.width, r.height); }
      else if (t === 'img') { if (!e.complete || !e.naturalWidth) return; let im = e; if (!pure(e)) { im = await fetch(e.currentSrc || e.src).then(x => x.blob()).then(b => createImageBitmap(b)).catch(() => null); if (!im) { g.fillStyle = 'rgba(128,132,150,.25)'; g.fillRect(r.left, r.top, r.width, r.height); return; } } const w = e.naturalWidth, h = e.naturalHeight, f = c.objectFit, z = f === 'contain' ? Math.min(r.width / w, r.height / h) : f === 'cover' ? Math.max(r.width / w, r.height / h) : 0; g.save(); shape(r, c); g.clip(); z ? g.drawImage(im, r.left + (r.width - w * z) / 2, r.top + (r.height - h * z) / 2, w * z, h * z) : g.drawImage(im, r.left, r.top, r.width, r.height); g.restore(); }
      else if (t === 'svg') { const im = await vector(e).catch(() => null); if (im && pure(im)) g.drawImage(im, r.left, r.top, r.width, r.height); }
      else if (t === 'select') { const p = e.selectedOptions[0]; if (p) say(p.label, r, c, pl + 4); }
      else if (t === 'input') { const k = e.type; if (k === 'range') { const lo = +(e.min || 0), hi = +(e.max || 100), f = hi > lo ? (e.value - lo) / (hi - lo) : 0, y = r.top + r.height / 2; g.fillStyle = 'rgba(128,132,150,.45)'; g.fillRect(r.left, y - 2 * z, r.width, 4 * z); g.fillStyle = clear(c.accentColor) || c.accentColor === 'auto' ? '#3F63CF' : c.accentColor; g.beginPath(); g.arc(r.left + 8 * z + (r.width - 16 * z) * f, y, 8 * z, 0, 7); g.fill(); } else if (/checkbox|radio/.test(k)) { if (c.appearance === 'none') return; g.strokeStyle = '#767676'; g.fillStyle = e.checked ? '#3F63CF' : '#fff'; g.beginPath(); k === 'radio' ? g.arc(r.left + r.width / 2, r.top + r.height / 2, r.width / 2 - 1, 0, 7) : g.rect(r.left + 1, r.top + 1, r.width - 2, r.height - 2); g.fill(); g.stroke(); } else if (e.value) say(e.value, r, c, pl + 1); }
    };
    const size1 = e => e.offsetWidth ? e.getBoundingClientRect().width / e.offsetWidth : 0, skip = e => /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|IFRAME|OPTION)$/.test(e.tagName) || e.hasAttribute('data-ieum'), solid = e => e instanceof SVGElement || /^(CANVAS|IMG|SELECT|VIDEO)$/.test(e.tagName);
    // 겹쳐 그리는 차례는 브라우저를 따른다: 제 바탕 → 뒤로 보낸 것 → 안의 글과 상자 → 떠 있는 것(차례대로) → 앞으로 꺼낸 것
    const stack = c => c.position !== 'static' && c.zIndex !== 'auto' || /fixed|sticky/.test(c.position) || +c.opacity < 1 || c.transform !== 'none' || c.filter !== 'none' || c.isolation === 'isolate', lifted = c => c.position !== 'static' || stack(c), clips = (e, c) => !(e instanceof SVGElement) && e !== doc.body && e !== root && /hidden|auto|scroll|clip/.test(c.overflowX + c.overflowY);
    const rect = e => e === doc.body || e === root ? all : e.getBoundingClientRect(), out = r => r.bottom < 0 || r.top > H || r.right < 0 || r.left > innerWidth;
    const own = async (e, c, r) => { if (c.visibility !== 'visible' || !r.width || !r.height || r.bottom <= 0 || r.top >= H) return; if (!(e instanceof SVGElement) && e.type !== 'range') { await back(r, c); if (e !== root && e !== doc.body) edge(r, c); } await thing(e, r, c); };
    const flow1 = async (e, c, k, base) => {                 // 떠 있지 않은 것들. base: 바탕은 이미 그렸다
      const r = rect(e), cut = clips(e, c); k = size1(e) || k; if (cut && out(r)) return; g.save(); z = k; if (!base) await own(e, c, r);
      if (!solid(e)) { z = k; if (cut) { shape(r, c); g.clip(); } for (const n of e.childNodes) { if (n.nodeType === 3) { z = k; if (n.data.trim() && c.visibility === 'visible') words(n, c); } else if (n.nodeType === 1 && !skip(n)) { const d = getComputedStyle(n); if (d.display !== 'none' && !lifted(d)) await flow1(n, d, k); } } } g.restore();
    };
    const layer = async (e, c, a, k) => {
      a *= +c.opacity; if (a < .02) return; k = size1(e) || k; const up = [], look = (x, d, cs) => { if (solid(x)) return; if (clips(x, d)) cs = [...cs, [x, d]]; for (const n of x.children) { if (skip(n)) continue; const f = getComputedStyle(n); if (f.display === 'none') continue; if (lifted(f)) up.push([stack(f) ? parseInt(f.zIndex) || 0 : 0, n, f, cs]); if (!stack(f)) look(n, f, cs); } }; look(e, c, []); up.sort((x, y) => x[0] - y[0]);
      const draw = async l => { for (const [, n, f, cs] of l) { g.save(); for (const [x, d] of cs) { z = size1(x) || k; shape(rect(x), d); g.clip(); } if (stack(f)) await layer(n, f, a, k); else { g.globalAlpha = a; await flow1(n, f, k); } g.restore(); } };
      g.save(); g.globalAlpha = a; z = k; await own(e, c, rect(e)); await draw(up.filter(x => x[0] < 0)); g.globalAlpha = a; await flow1(e, c, k, true); await draw(up.filter(x => x[0] >= 0)); g.restore();
    };
    const rc = getComputedStyle(root); if (rc.display !== 'none') await layer(root, rc, 1, 1); let u = cv.toDataURL('image/webp', .86); if (!u.startsWith('data:image/webp')) u = cv.toDataURL('image/jpeg', .88); return u;
  }

  /* ───── 이음판과 주고받기 ───── */
  const size = () => { hunt(); const s = page(), [c, x] = ['overflowY', 'overflowX'].map(k => [root, doc.body].map(e => getComputedStyle(e)[k]).join()); return { w: /hidden|clip/.test(x) ? innerWidth : (doc.scrollingElement || root).scrollWidth, h: s.scrollHeight, stuck: !main && /hidden|clip/.test(c) }; };
  let line1 = Promise.resolve(), left = 0; const queue = f => { left++; return line1 = line1.then(f).catch(e => console.warn('[HTML]', e)).then(() => { left--; }); };
  const ASK = {
    hand([k, ...a]) { HAND[k](...a); look(); },
    play(l) { queue(async () => { const old = l[0] && l[0].old; if (old) hurry(true); try {
      let c = 0; for (const { p, e, to } of l) {
        if (p != null && find() && way.page() !== p) { await turn(p); await calm(old); } for (const op of e) { deed(op, !old); if (old && !(++c % 200)) await rest(0); }
        if (to != null && find()) { const t = now(); await until(() => way.page() === to || !stir() && now() - t > 700, 2500); }      // 누른 것이 먹어서 스스로 넘어가기를 기다린다
      }
    } finally { if (old) hurry(false); } }); },      // p: 그때의 안쪽 쪽. 같은 쪽에 가서 한다
    cut() { const more = left > 0; skip(); if (more) queue(skip); },      // 지금 하는 움직임을 끝으로. 아직 못 한 넘김이 있으면 그것까지
    turn(n, m) { asked = m.q; told = n; moving++; begun(frames.size); queue(async () => { const old = () => m.q !== asked; try { if (old()) return; await turn(n, old, !!m.now); if (m.now && !old()) await skip(); if (m.calm && !old()) { await calm(); tell({ calm: m.q }); } } finally { moving--; } }); }, hush(v) { hush = v; },
    size() { tell({ size: size() }); }, probe() { queue(async () => { hurry(true); try { tell({ probe: await probe() }); } finally { hurry(false); } }); },
    photo(w, m) { queue(async () => { await calm(); let u = ''; const read = []; try { u = await photo(w, m.high, read); } catch (e) { console.warn('[HTML 사진]', e); } tell({ photo: u, n: m.n, read: read.slice(0, 400) }); }); }
  };
  listen.call(window, 'message', e => { const m = e.data; if (e.source !== parent || !m || m.ieum !== o.id) return; e.stopImmediatePropagation(); for (const k of Object.keys(ASK)) if (k in m) ASK[k](m[k], m); });
  setInterval(flush, 40); setInterval(look, 120);
  let y0 = -1; listen.call(window, 'scroll', () => { const y = page().scrollTop; if (y !== y0) tell({ roll: y0 = y }); }, { capture: true, passive: true });
  let up = false; const ready = async () => { if (up) return; up = true; await Promise.race([doc.fonts ? doc.fonts.ready : 0, rest(1500)]); await rest(60); find(); tell({ ready: size() }); };
  listen.call(window, 'load', () => ready()); setTimeout(ready, 7000);
})
