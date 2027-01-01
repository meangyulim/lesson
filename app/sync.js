// 장면과 글씨 맞추기. store가 파이어베이스인지 연습용인지는 모른다.
// 글씨의 원본은 언제나 아이패드다. 칠판은 읽기만 하고, 쓰는 곳은 자기 연결 번호(pair)뿐이다.
// 아이패드가 칠판 필기를 켜 두었을 때만 칠판이 우편함(wall)에 획을 넣고, 아이패드가 꺼내 공책에 옮겨 적는다.
import { modern } from './stroke.js';
import { spot, slim, seat } from './parts.js';
const LIFE = 600000, BEAT = 10000;
const denied = e => /permission.?denied/i.test(String(e && (e.code || '') + (e.message || '')));
const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const rid = n => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[rand(32)]).join('');

// 획 하나: { i 이름, s 장면, c 색, w 굵기, p [x,y,세기, x,y,세기, …] }
const pack = s => ({ c: s.c, w: s.w, ...(s.k ? { k: s.k } : {}), p: s.p.join() });
const nums = t => String(t).split(',').map(Number);
export const unpack = (i, s, v) => modern({ i, s, c: v.c, w: v.w, ...(v.k ? { k: v.k } : {}), p: nums(v.p) });
// 쓰는 중인 획을 0.04초마다 새로 생긴 점만 보낸다
function quill(store, path, ok, fail) {
  let cur = null, sent = 0, k = 0;
  const tick = () => {
    if (!cur || !ok() || cur.p.length === sent) return;
    const v = { [k]: cur.p.slice(sent).join() }; if (!k) v.h = [cur.s, cur.c, cur.w, cur.k || 0].join();
    k++; sent = cur.p.length; store.update(`${path()}/${cur.i}`, v).catch(fail);
  };
  return { tick, get on() { return !!cur; }, begin(s) { cur = s; sent = k = 0; tick(); }, stop() { cur = null; } };
}

/* ═════════ 칠판 ═════════
   on: code(번호) open(수업 정보, 방 이름)→장면 수 act(자료 차례, 한 일 또는 null 처음부터) scene(번호, 가림, 움직임 없이) dot([x,y] 또는 null) pen(써도 됨) ink.add/ink.remove live(획들) close() up(연결됨)
   memo: 새로 고침해도 이어지게 { room, code }를 적어 두는 곳 */
export async function openBoard(store, on, memo, report = () => ({})) {
  const me = await store.board(), fail = e => console.warn('[칠판 필기]', e), pen = quill(store, () => `rooms/${room}/live/${me}`, () => up && room, fail);
  let offs = [], code = null, room = null, timer = 0, up = false, skip = true, run = 0, may = false;
  const late = [], net = { drops: 0 };
  const clear = () => { run++; offs.forEach(f => f()); offs = []; clearInterval(timer); pen.stop(); };
  const hear = (...a) => offs.push(store.onValue(...a));

  async function fresh() {                                   // 새 번호를 띄운다
    clear(); const my = run; room = null; memo.set(null);
    if (code) store.set('pair/' + code, null).catch(() => {});
    code = null;
    for (let i = 0; i < 12 && !code; i++) {
      const c = String(rand(1e6)).padStart(6, '0');
      try { await store.set('pair/' + c, { board: me, t: store.now() }); if (my !== run) return; code = c; }
      catch (e) { if (!denied(e)) throw e; if (i === 11) throw e; }   // 남이 쓰는 번호면 다른 번호로
    }
    store.gone('pair/' + code); on.code(code);
    hear('pair/' + code, v => { if (v && v.board === me && v.room) join(v.room); });
    timer = setInterval(() => { if (up) fresh().catch(on.fail); }, LIFE - 60000);
  }

  function join(r) {                                         // 아이패드가 부른 수업에 들어간다
    clear(); const my = run; room = r; memo.set({ room, code });
    let entered = false, over = false;
    const bye = () => { if (my !== run || over) return; over = true; on.close(); fresh().catch(on.fail); };
    hear(`rooms/${r}/meta`, async m => {
      if (!m) return bye();
      if (entered) return; entered = true; late.length = 0; net.drops = 0; skip = true;
      const count = await on.open(m, r);
      if (my !== run) return;
      // 넣은 HTML에서 만진 것. 늦게 들어와도 처음부터 모두 온다
      Object.values(m.parts || {}).forEach((p, i) => { if (p.kind === 'html') offs.push(store.onKids(`rooms/${r}/act/${i}`, { add: (k, v) => on.act(i, JSON.parse(v)), change() {}, remove: () => on.act(i, null) }, bye)); });
      hear(`rooms/${r}/scene`, v => { if (v) on.scene(v.n, !!v.off, !!v.cut); }, bye);
      hear(`rooms/${r}/dot`, v => on.dot(v ? nums(v) : null), bye);
      for (let s = 0; s < count; s++) offs.push(store.onKids(`rooms/${r}/ink/${s}`, {
        add: (i, v) => on.ink.add(unpack(i, s, v)), change: (i, v) => on.ink.add(unpack(i, s, v)), remove: i => on.ink.remove(i) }, bye));
      hear(`rooms/${r}/live`, v => { if (v) delete (v = { ...v })[me]; on.live(strokes(v)); }, bye);
      hear(`rooms/${r}/boards/${me}`, v => { if (v == null) return bye(); may = v === 'write'; if (may) store.gone(`rooms/${r}/live/${me}`); else pen.stop(); on.pen(may); }, bye);
      const t = setInterval(pen.tick, 40); offs.push(() => clearInterval(t));
      hear(`rooms/${r}/probe`, t => { if (!t) return; if (skip) { skip = false; return; } late.push(Math.max(0, store.now() - t)); if (late.length > 400) late.shift(); });
    }, bye);
    beat(); timer = setInterval(beat, BEAT);
  }
  // 살아 있다는 표시와 점검 결과. 번호를 계속 쥐고 있어야 다른 사람이 그 번호를 못 가져간다.
  function beat() {
    if (!up || !room) return;
    const a = [...late].sort((x, y) => x - y);
    store.set('pair/' + code, { board: me, t: store.now(), on: true, drops: net.drops,
      ...(a.length ? { ms: Math.round(a[a.length >> 1]), slow: Math.round(a[Math.floor(a.length * .95)]) } : {}), ...report() }).catch(() => {});
  }
  store.onUp(async v => {
    const was = up; up = v; skip = true; if (was && !v) net.drops++;
    on.up(v);
    if (!v || !code) return;
    store.gone('pair/' + code);                              // 끊길 때 지워 달라는 부탁은 붙을 때마다 다시 한다
    if (room) { if (may) store.gone(`rooms/${room}/live/${me}`); return beat(); }
    try {
      const p = await store.get('pair/' + code);
      if (!room && code && !(p && p.board === me && p.room)) await store.set('pair/' + code, { board: me, t: store.now() });
    } catch (e) { if (!room) fresh().catch(on.fail); }
  });
  const old = memo.get();
  if (old && old.room && old.code) { code = old.code; store.gone('pair/' + code); join(old.room); } else await fresh();
  const send = o => { if (room) store.update('rooms/' + room, o).catch(fail); };
  return { me, beat, pen: { begin: pen.begin,
    finish(s) { pen.stop(); send({ [`wall/${s.i}`]: { s: s.s, ...pack(s) }, [`live/${me}/${s.i}`]: null }); },
    drop(s) { pen.stop(); send({ [`live/${me}/${s.i}`]: null }); },
    swap(out, add) { const o = {}; for (const s of out) o['wall/x' + rid(11)] = { x: s.i }; for (const s of add) o['wall/' + s.i] = { s: s.s, ...pack(s) }; if (Object.keys(o).length) send(o); } } };
}
function strokes(v) {                                        // live 아래에 모인 조각들을 획으로
  const out = [];
  for (const dev of Object.values(v || {})) for (const [i, o] of Object.entries(dev || {})) {
    if (!o || !o.h) continue;
    const [s, c, w, k] = nums(o.h), p = [];
    for (const j of Object.keys(o).filter(j => j !== 'h').sort((a, b) => a - b)) if (o[j] != null) p.push(...nums(o[j]));
    if (p.length) out.push({ i, s, c, w, ...(k ? { k } : {}), p });
  }
  return out;
}

/* ═════════ 아이패드 ═════════
   s: { lesson 수업, parts 수업에 든 자료들(lay), key 반 이름표, name 반 이름, dev 이 기기, room 이어서 할 때, pair, ink 저장된 획들, n 시작 쪽 }
   book: 내 글씨 전부(ink.js의 Book). 서버와 다르면 언제나 이쪽이 맞다.
   on: scene(내 장면, 움직임 없이) undo(자료 차례, 몇 번) 만진 것을 없던 일로 show({n 칠판 장면, hold 먼저 보기, off 가림}) live(칠판에서 쓰는 중인 획들) board(상태 또는 null) up(연결됨) fail(오류) gone(다른 기기가 가져감)
   글씨는 수업(rooms)과 반별 공책(saved)에 한꺼번에 적는다. 둘 다 되거나 둘 다 안 된다.
   rooms에는 수업 전체의 쪽 번호로, saved에는 자료마다 그 자료의 쪽 번호로 적는다. */
export async function openPad(store, me, s, book, memo, on) {
  const { lesson, key, name, dev } = s, mine = `saved/${me.uid}`, parts = s.parts || [{ id: lesson, from: 0 }], home = (n, i) => { const [id, p] = spot(parts, n); return `${mine}/ink/${id}/${key}/${p}/${i}`; };
  let room = s.room || null, n = s.n || 0, r = 1, off = false, cut = false, view = n, hold = false;      // cut: 마지막에 움직임 없이 넘겼는지
  let up = false, closed = false, going = null, wall = s.wall !== false;
  let pair = s.pair || null, offPair = [], last = null, drops = 0, dot = null, dotSent = null, held = []; const acts = {}, act = (i, v) => { const k = acts[i] || 0; acts[i] = k + 1; put({ [at(`act/${i}/${k}`)]: JSON.stringify(v) }); };      // acts: 자료마다 다음에 적을 번호 · held: 먼저 보는 동안 만진 것
  const at = p => `rooms/${room}/${p}`;
  const quiet = e => { if (!closed) on.fail(e); };
  const note = () => memo.set({ room, owner: me.uid, n, r, off, t: store.now() });
  const scene = () => ({ n, r, ...(off ? { off: true } : {}), ...(cut ? { cut: true } : {}) });
  const both = (o, s, i, v) => { o[at(`ink/${s}/${i}`)] = v; o[home(s, i)] = v; };
  const mark = o => { const [id, p] = spot(parts, n); o[`${mine}/when/${lesson}/${key}`] = { t: store.now(), at: id, n: p, c: book.all().length }; return o; };
  const put = o => { if (!closed) store.update('/', o).catch(quiet); };
  const tell = () => on.show({ n, hold, off });
  const pen = quill(store, () => at('live/' + me.uid), () => up && !closed, quiet);

  if (room) {                                                // 하던 수업을 잇는다
    let meta, sc;
    try { [meta, sc] = await Promise.all([store.get(at('meta')), store.get(at('scene'))]); } catch (e) { if (!denied(e)) throw e; }
    if (!meta) throw Object.assign(new Error('gone'), { code: 'lesson/gone' });
    const old = memo.get(), here = old && old.room === room;
    if (!here) book.reset();                                 // 다른 기기에서 하던 수업이면 글씨를 서버에서 받는다
    const a = here && old.r >= (sc ? sc.r : 0) ? old : sc || { n: 0, r: 1 };
    n = view = a.n; r = a.r; off = !!a.off;
    await store.update(`${mine}/open`, { dev, t: store.now() });
  } else {
    room = 'r' + rid(15); book.reset(); const ink = {};
    for (const x of s.ink || []) { book.add(x); (ink[x.s] = ink[x.s] || {})[x.i] = pack(x); }
    await store.update('/', { ['rooms/' + room]: { meta: { owner: me.uid, lesson, cls: name, t: store.now(), ...(s.parts ? { parts: slim(parts) } : {}) }, scene: scene(), ink },
      [`${mine}/open`]: { room, lesson, key, name, dev, t: store.now() } });
  }
  note(); on.scene(view); tell();

  // 붙을 때마다 서버와 견줘 빠진 것을 채운다.
  const meet = () => going || (going = match().finally(() => { going = null; }));
  async function match() {
    const [sc, ink] = await Promise.all([store.get(at('scene')), store.get(at('ink'))]);
    if (closed) return;
    if (sc && sc.r > r) { n = sc.n; r = sc.r; off = !!sc.off; note(); if (!hold) on.scene(view = n); tell(); }
    const o = {}, have = new Set(); let diff = false;
    if (!sc || sc.r < r) o[at('scene')] = scene();
    for (const [s, l] of Object.entries(ink || {})) for (const [i, v] of Object.entries(l || {})) {
      if (book.dead.has(i)) { both(o, s, i, null); diff = true; }
      else { have.add(i); if (!book.has(i)) book.add(unpack(i, +s, v)); }
    }
    for (const x of book.all()) if (!have.has(x.i)) { both(o, x.s, x.i, pack(x)); diff = true; }
    if (!pen.on) o[at('live/' + me.uid)] = null;
    if (diff) mark(o);
    if (Object.keys(o).length) await store.update('/', o);
  }
  const offs = [];
  offs.push(store.onUp(v => { if (up && !v) drops++; up = v; on.up(v); if (v && !closed) { store.gone(at('live/' + me.uid)); store.gone(at('dot')); meet().catch(quiet); } }));
  // 쓰는 기기는 언제나 하나. 다른 기기가 이 수업을 잇거나 새 수업을 열면 여기는 물러난다.
  offs.push(store.onValue(`${mine}/open`, o => { if (closed || (o && o.room === room && o.dev === dev)) return; stop(); memo.set(null); on.gone(); }, () => {}));

  function watch() {                                         // 칠판이 살아 있는지 본다
    offPair.forEach(f => f()); last = null;
    offPair = [store.onValue('pair/' + pair.code, v => { last = v && v.board === pair.board ? v : null; look(); }, () => { last = null; look(); }),
      store.onValue(at('live/' + pair.board), v => on.live(strokes({ b: v })), () => {})];
  }
  const look = () => on.board(!pair ? null : { live: !!last && up && store.now() - last.t < BEAT * 2.6, ...(last || {}) });
  if (pair) watch();
  // 칠판 우편함: 꺼내서 공책에 옮겨 적고 비운다. 한꺼번에 온 것은 한 번에 처리한다.
  const inbox = new Map(); let soon = 0;
  const take = () => {
    soon = 0; const o = {}; if (closed) return;
    for (const [i, v] of inbox) {
      o[at('wall/' + i)] = null;
      if (v.x) { const x = book.map.get(v.x); book.kill(v.x); if (x) both(o, x.s, v.x, null); }
      else if (!book.dead.has(i) && Number.isInteger(v.s) && v.s >= 0 && v.w > 0 && v.w < 200) { const x = unpack(i, v.s, v); book.add(x); both(o, x.s, i, pack(x)); }
    }
    inbox.clear(); put(mark(o));
  };
  offs.push(store.onKids(at('wall'), { add(i, v) { inbox.set(i, v); soon = soon || setTimeout(take, 0); }, change() {}, remove() {} }, () => {}));

  const flush = () => {
    if (!up || closed) return;
    if (dot !== dotSent) { dotSent = dot; store.set(at('dot'), dot).catch(quiet); }
    pen.tick();
  };
  const timers = [setInterval(flush, 40), setInterval(look, 3000),
    setInterval(() => { if (up && pair && last && !closed) store.set(at('probe'), store.now()).catch(() => {}); }, 2000)];
  function stop() { closed = true; timers.forEach(clearInterval); offPair.forEach(f => f()); offs.forEach(f => f()); }
  const turn = o => { r++; note(); o[at('scene')] = scene(); put(mark(o)); };

  return {
    get scene() { return view; }, get shown() { return n; }, get hold() { return hold; }, get off() { return off; },
    get drops() { return drops; }, get up() { return up; }, room, sync: meet,
    go(to, now = false) { if (to === view) return; view = to; cut = now; if (!hold) { n = to; turn({}); } on.scene(view, now); tell(); },
    cut() { cut = true; if (!hold) turn({}); on.scene(view, true); },      // 지금 하는 움직임을 끝으로
    peek(v) { hold = v; if (!v) { const l = held; held = []; for (const i of new Set(l.map(x => x[0]))) on.undo(i, l.filter(x => x[0] === i).length); if (view !== n) on.scene(view = n); } tell(); },            // 먼저 보기: 칠판은 두고 나만 넘긴다. 그만두면 그동안 HTML에서 만진 것은 없던 일이 된다
    send() { hold = false; for (const x of held.splice(0)) act(...x); if (view !== n) { n = view; turn({}); } tell(); },
    hide(v) { off = v; cut = false; turn({}); tell(); },
    // 넣은 HTML에서 한 일. i는 몇째 자료인지. 이 기기를 다시 열었을 때도 acts로 받아 그대로 되살린다
    act(i, v) { if (hold && seat(parts, n) === i) held.push([i, v]); else act(i, v); },      // 먼저 보는 동안 칠판에 떠 있는 자료를 만진 것은 보낼 때 함께 보낸다
    async acts(i) { const l = Object.entries(await store.get(at('act/' + i)) || {}).filter(x => x[1]).sort((a, b) => a[0] - b[0]); acts[i] = l.length ? +l.at(-1)[0] + 1 : 0; return l.map(x => JSON.parse(x[1])); },
    redo(i) { held = held.filter(x => x[0] !== i); acts[i] = 0; put({ [at('act/' + i)]: null }); },
    dot(p) { dot = p && !off && view === n ? p.join() : null; if (!p) flush(); },
    begin: pen.begin,
    finish(s) { pen.stop(); const o = { [at(`live/${me.uid}/${s.i}`)]: null }; both(o, s.s, s.i, pack(s)); put(mark(o)); },
    drop(s) { pen.stop(); put({ [at(`live/${me.uid}/${s.i}`)]: null }); },
    swap(out, add) { const o = {}; for (const s of out) both(o, s.s, s.i, null); for (const s of add) both(o, s.s, s.i, pack(s)); if (out.length || add.length) put(mark(o)); },
    wall(v) { wall = v; if (pair && !closed) store.set(at('boards'), { [pair.board]: v ? 'write' : true }).catch(quiet); },      // 칠판 필기 켜고 끄기
    async link(code) {                                       // 6자리로 칠판을 부른다
      const p = await store.get('pair/' + code);
      if (!p) return '그런 번호가 없습니다. 칠판의 숫자를 다시 봐 주세요.';
      if (p.on) return '이미 연결된 칠판의 번호입니다.';
      if (p.t < store.now() - LIFE) return '시간이 지난 번호입니다. 칠판에 새 번호가 뜨면 넣어 주세요.';
      await store.set(at('boards'), { [p.board]: wall ? 'write' : true });    // 한 번에 칠판 하나만
      await store.set('pair/' + code, { board: p.board, t: p.t, room });
      pair = { code, board: p.board }; note(); watch();
      await store.set(`${mine}/open/pair`, pair);
      return null;
    },
    async unlink() { if (!pair) return; offPair.forEach(f => f()); offPair = []; pair = last = null; look(); note(); await store.update('/', { [at('boards')]: null, [`${mine}/open/pair`]: null }); },      // 칠판만 뗀다
    async end() {                                            // 글씨는 반별 공책에 이미 있다. 빠진 것이 없는지 보고 수업만 지운다
      await meet();
      closed = true;
      try { await store.update('/', mark({ ['rooms/' + room]: null, [`${mine}/open`]: null })); } catch (e) { closed = false; throw e; }
      stop(); memo.set(null); book.reset();
    }
  };
}
