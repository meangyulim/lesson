// 장면과 글씨 맞추기. store가 파이어베이스인지 연습용인지는 모른다.
// 아이패드만 쓰고 칠판은 읽기만 한다. 칠판이 쓰는 곳은 자기 연결 번호(pair) 하나뿐이다.
const LIFE = 600000, BEAT = 10000;
const denied = e => /permission.?denied/i.test(String(e && (e.code || '') + (e.message || '')));
const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
const rid = n => Array.from({ length: n }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[rand(32)]).join('');

// 획 하나: { i 이름, s 장면, c 색, w 굵기, p [x,y,세기, x,y,세기, …] }
const pack = s => ({ c: s.c, w: s.w, p: s.p.join() });
const nums = t => String(t).split(',').map(Number);
const unpack = (i, s, v) => ({ i, s, c: v.c, w: v.w, p: nums(v.p) });

/* ═════════ 칠판 ═════════
   on: code(번호) open(수업 정보)→장면 수 scene(번호) ink.add/ink.remove live(획들) close() up(연결됨)
   memo: 새로 고침해도 이어지게 { room, code }를 적어 두는 곳 */
export async function openBoard(store, on, memo, report = () => ({})) {
  const me = await store.board();
  let offs = [], code = null, room = null, timer = 0, up = false, skip = true, run = 0;
  const late = [], net = { drops: 0 };
  const clear = () => { run++; offs.forEach(f => f()); offs = []; clearInterval(timer); };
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
      const count = await on.open(m);
      if (my !== run) return;
      hear(`rooms/${r}/scene`, v => { if (v) on.scene(v.n); }, bye);
      for (let s = 0; s < count; s++) offs.push(store.onKids(`rooms/${r}/ink/${s}`, {
        add: (i, v) => on.ink.add(unpack(i, s, v)), change: (i, v) => on.ink.add(unpack(i, s, v)), remove: i => on.ink.remove(i) }, bye));
      hear(`rooms/${r}/live`, v => on.live(strokes(v)), bye);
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
    if (room) return beat();
    try {
      const p = await store.get('pair/' + code);
      if (!room && code && !(p && p.board === me && p.room)) await store.set('pair/' + code, { board: me, t: store.now() });
    } catch (e) { if (!room) fresh().catch(on.fail); }
  });
  const old = memo.get();
  if (old && old.room && old.code) { code = old.code; store.gone('pair/' + code); join(old.room); } else await fresh();
  return { me, beat };
}
function strokes(v) {                                        // live 아래에 모인 조각들을 획으로
  const out = [];
  for (const dev of Object.values(v || {})) for (const [i, o] of Object.entries(dev || {})) {
    if (!o || !o.h) continue;
    const [s, c, w] = nums(o.h), p = [];
    for (const k of Object.keys(o).filter(k => k !== 'h').sort((a, b) => a - b)) if (o[k] != null) p.push(...nums(o[k]));
    if (p.length) out.push({ i, s, c, w, p });
  }
  return out;
}

/* ═════════ 아이패드 ═════════
   book: 내 글씨 전부(ink.js의 Book). 서버와 다르면 언제나 이쪽이 맞다.
   on: scene(번호) board(상태 또는 null) up(연결됨) fail(오류) */
export async function openPad(store, me, { lesson, cls }, book, memo, on) {
  let room = null, n = 0, r = 1, up = false, closed = false, cur = null, sent = 0, k = 0, busy = false;
  let pair = null, offPair = null, last = null, drops = 0;
  const at = p => `rooms/${room}/${p}`;
  const quiet = e => { if (!closed) on.fail(e); };
  const note = () => memo.set({ room, owner: me.uid, lesson, cls, n, r, pair });

  const old = memo.get();
  if (old && old.owner === me.uid && old.lesson === lesson && old.cls === cls) {
    try { const m = await store.get(`rooms/${old.room}/meta`); if (m && m.owner === me.uid) { room = old.room; n = old.n; r = old.r; pair = old.pair || null; } } catch { /* 없어진 수업 */ }
  }
  if (!room) {
    room = 'r' + rid(15); book.reset();
    await store.set('rooms/' + room, { meta: { owner: me.uid, lesson, cls, t: store.now() }, scene: { n, r } });
  }
  note(); on.scene(n);

  // 붙을 때마다 서버와 견줘 빠진 것을 채운다.
  async function meet() {
    if (busy || closed) return; busy = true;
    try {
      const [sc, ink] = await Promise.all([store.get(at('scene')), store.get(at('ink'))]);
      if (closed) return;
      if (sc && sc.r > r) { n = sc.n; r = sc.r; note(); on.scene(n); }
      const patch = {}, have = new Set();
      if (!sc || sc.r < r) patch.scene = { n, r };
      for (const [s, o] of Object.entries(ink || {})) for (const [i, v] of Object.entries(o || {})) {
        if (book.dead.has(i)) patch[`ink/${s}/${i}`] = null;
        else { have.add(i); if (!book.has(i)) book.add(unpack(i, +s, v)); }
      }
      for (const s of book.all()) if (!have.has(s.i)) patch[`ink/${s.s}/${s.i}`] = pack(s);
      if (!cur) patch['live/' + me.uid] = null;
      if (Object.keys(patch).length) await store.update('rooms/' + room, patch);
    } catch (e) { quiet(e); } finally { busy = false; }
  }
  const offUp = store.onUp(v => { if (up && !v) drops++; up = v; on.up(v); if (v && !closed) { store.gone(at('live/' + me.uid)); meet(); } });

  function watch() {                                         // 칠판이 살아 있는지 본다
    offPair && offPair(); last = null;
    offPair = store.onValue('pair/' + pair.code, v => { last = v && v.board === pair.board ? v : null; look(); }, () => { last = null; look(); });
  }
  const look = () => on.board(!pair ? null : { live: !!last && up && store.now() - last.t < BEAT * 2.6, ...(last || {}) });
  if (pair) watch();

  const flush = () => {                                      // 0.04초마다 새로 생긴 점만
    if (!cur || !up || closed || cur.p.length === sent) return;
    const v = { [k]: cur.p.slice(sent).join() }; if (!k) v.h = [cur.s, cur.c, cur.w].join();
    k++; sent = cur.p.length;
    store.update(at(`live/${me.uid}/${cur.i}`), v).catch(quiet);
  };
  const timers = [setInterval(flush, 40), setInterval(look, 3000),
    setInterval(() => { if (up && last && !closed) store.set(at('probe'), store.now()).catch(() => {}); }, 2000)];
  const put = o => { if (!closed) store.update('rooms/' + room, o).catch(quiet); };

  return {
    get scene() { return n; }, get drops() { return drops; }, get up() { return up; }, room,
    go(to) { if (to === n) return; n = to; r++; note(); put({ scene: { n, r } }); on.scene(n); },
    begin(s) { cur = s; sent = k = 0; flush(); },
    finish(s) { cur = null; put({ [`ink/${s.s}/${s.i}`]: pack(s), [`live/${me.uid}/${s.i}`]: null }); },
    drop(s) { cur = null; put({ [`live/${me.uid}/${s.i}`]: null }); },
    kill(list) { const o = {}; for (const s of list) o[`ink/${s.s}/${s.i}`] = null; if (list.length) put(o); },
    async link(code) {                                       // 6자리로 칠판을 부른다
      const p = await store.get('pair/' + code);
      if (!p) return '그런 번호가 없습니다. 칠판의 숫자를 다시 봐 주세요.';
      if (p.on) return '이미 연결된 칠판의 번호입니다.';
      if (p.t < store.now() - LIFE) return '시간이 지난 번호입니다. 칠판에 새 번호가 뜨면 넣어 주세요.';
      await store.set(at('boards'), { [p.board]: true });    // 한 번에 칠판 하나만
      await store.set('pair/' + code, { board: p.board, t: p.t, room });
      pair = { code, board: p.board }; note(); watch();
      return null;
    },
    async end() {                                            // 0단계는 저장하지 않고 지운다
      closed = true;
      try { await store.set('rooms/' + room, null); } catch (e) { closed = false; throw e; }
      timers.forEach(clearInterval); offPair && offPair(); offUp();
      memo.set(null); book.reset();
    }
  };
}
