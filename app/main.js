// 처음 화면에서 역할을 고르고, 칠판과 아이패드를 따로 꾸린다.
import { FIREBASE } from './config.js';
import { Player } from './player.js';
import { Book, Ink, toHex } from './ink.js';
import { openBoard, openPad } from './sync.js';
import { shelf } from './shelf.js';
import { choose } from './home.js';
import { Desk } from './desk.js';
import { toolbar, palette, fullscreen, kit, keep, ground } from './tools.js';
import { borrow, lend, pic } from './deck.js';
import { weave } from './set.js';
import { Live } from './live.js';
import { lay, listed, slim } from './parts.js';
import { openDrive } from './drive.js';
import { openStock } from './stock.js';
import { crew } from './crew.js';
import { Link } from './link.js';
import { pick, ready as canPick } from './pick.js';
import { icon } from './icons.js';
import { card, show, say, hide, enter, settled, board as codeCard, esc } from './pair.js';
import { checker } from './check.js';
import { view } from './view.js';

const $ = q => document.querySelector(q), q = new URLSearchParams(location.search);
const practice = q.has('local') || !FIREBASE.apiKey;
const { open, why } = await import(practice ? './store-local.js' : './store-firebase.js');
const memo = (box, key) => ({ get() { try { return JSON.parse(box.getItem(key)); } catch { return null; } }, set(v) { v ? box.setItem(key, JSON.stringify(v)) : box.removeItem(key); } });
const lessons = fetch('catalog.json').then(r => r.json()).then(c => c.lessons);

const player = new Player($('#stage'));
let ink, live = null;                                        // live: 넣은 HTML을 띄우는 곳
const paper = book => { ink = new Ink($('#stage'), book); player.size = (k, z) => { ink.zoom = z; ink.size(k); }; player.after = (n, a) => { ink.roll = live ? live.roll(n) : 0; ink.draw(n, a); }; player.still = () => !!(ink.busy && ink.busy()); player.fit(); };
const slow = setTimeout.bind(null);                          // 오래 못 붙을 때 까닭을 알려 준다
const BLOCKED = '실시간 서버에 닿지 못하고 있습니다. 학교 인터넷이 firebasedatabase.app을 막고 있을 수 있습니다. 휴대폰 핫스팟으로 붙여 비교해 보세요.';

let lock = null;                                             // 화면이 저절로 꺼지지 않게
const awake = async () => { try { if (document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch { /* 안 되는 기기 */ } };
document.addEventListener('visibilitychange', awake);

/* ═════════ 칠판: 보여 준다. 아이패드가 허락하면 쓸 수도 있다 ═════════ */
async function startBoard() {
  const body = document.body; body.className = 'board'; paper(new Book()); live = new Live(player); awake();
  say('칠판', '연결 번호를 받는 중입니다.');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  let inside = false, jump = false, b = null, store = null, drawPal = () => {}; const big = $('#bBig'); fullscreen(big); if (!big.innerHTML) big.hidden = true; else big.hidden = false;
  const pal = $('#pal'), may = v => { if (!v && ink.flush) ink.flush(); body.classList.toggle('can', v); pal.hidden = !v; };
  const on = {
    code(c) { clearTimeout(t); codeCard(c, practice); },
    async open(m, room) {
      clearTimeout(t); const hold = borrow(store, room); let l; try { l = await player.load(room, () => weave(m.lesson, '', listed(m), p => ({ take: n => hold.take(p.box + n), ready: n => hold.ready(p.box + n), close: hold.close }))); } catch (e) { hold.close(); say('자료를 불러오지 못했습니다', '아이패드에서 칠판을 떼었다가 다시 연결해 주세요.', true); throw e; }
      l.all(() => player.go); live.set(l); ink.book.reset(); ink.forget(); inside = jump = true; hide(); return l.count; },
    act: (i, v) => v ? live.log(i, v) : live.redo(i),
    scene(n, off, cut) {
      if (n !== player.go) ink.flush();
      if (jump || cut || body.classList.contains('off')) { jump = false; player.jump(n); } else player.to(n); if (cut) live.cut(n);
      ground(tool, player.lesson.lit(n)); body.classList.toggle('off', off); drawPal();
    },
    ink: { add: s => ink.book.add(s), remove: i => ink.book.remove(i) },
    live: list => ink.setLive(list), dot: p => ink.point(p, true), pen: may,
    close() { inside = false; $('#lost').hidden = true; may(false); body.classList.remove('off'); ink.point(null); ink.setLive([]); ink.ghost.clear(); ink.book.reset(); ink.forget(); live.clear(); player.clear(); say('칠판', '새 번호를 받는 중입니다.'); },
    up(v) { $('#lost').hidden = v || !inside; },
    fail(e) { clearTimeout(t); say('연결하지 못했습니다', why(e), true); }
  };
  const tool = { ...kit(), kind: 'pen', finger: true }, pen = k => (...a) => b && b.pen[k](...a);
  ink.write({ scene: () => player.go, begin: pen('begin'), finish: pen('finish'), drop: pen('drop'), swap: pen('swap'), dot() {}, changed: () => drawPal() }, tool);
  Object.assign(tool.pen, { type: 1, c: 0, w: 1, ws: [4, 7, 12], dash: false, snap: true }); Object.assign(tool.rub, { w: 0, ws: [60], part: true, only: false, back: false });
  drawPal = palette(pal, ink, tool);
  const chrome = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1];
  try {
    store = await open('board');
    b = await openBoard(store, on, memo(sessionStorage, 'lesson:board'), () => ({
      ua: chrome ? '크롬 ' + chrome : '크롬 아님', scr: `${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)}`, ...(player.fps ? { fps: player.fps } : {}) }));
    // 인터넷이 끊겼을 때만 쓰는 손잡이. 이 화면에서만 넘어가고, 다시 붙으면 아이패드를 따른다.
    addEventListener('keydown', e => { if (!inside) return; const d = ['ArrowRight', 'PageDown', ' '].includes(e.key) ? 1 : ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0; if (d) { e.preventDefault(); ink.flush(); player.go = Math.min(player.lesson.count - 1, Math.max(0, player.go + d)); } });
    window.lesson = { player, live, get ink() { return ink; }, board: b };
  } catch (e) { on.fail(e); }
}

/* ═════════ 아이패드: 발표자 화면 ═════════ */
async function startPad() {
  const body = document.body, art = n => `<img src="app/art/chalk-${n}.webp" alt="">`; body.className = 'pad idle'; $('meta[name=theme-color]').content = '#FFFFFF'; const book = new Book('lesson:ink'); player.fine = 1.1; player.idle = 45; paper(book); awake();
  say('여는 중입니다', '');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  const fail = e => { clearTimeout(t); $('#home').hidden = true; show(`${art('lost')}<h1>연결하지 못했습니다</h1><p class="bad">${esc(why(e))}</p><button class="main">다시 시도</button>`); card.onclick = e => { if (e.target.closest('button')) location.reload(); }; };
  let store, me, list;
  try { store = await open('pad'); me = await store.teacher(); list = await lessons; } catch (e) { return fail(e); }
  clearTimeout(t);
  while (!me || !me.ok) me = await (me ? askRegister(store, me) : askLogin(store));

  // 수업 하나를 볼 수 있게 만든다. 쪽 그림은 이 기기에서, 없으면 열려 있는 수업(room)에서 꺼낸다
  const build = (s, parts, room) => weave(s.id, s.title, parts, p => ({ take: async n => await stock.here.get(p.id, n) || (room && p.kind !== 'html' ? pic(store, room, p.box + n).catch(() => null) : null),
    ...(p.kind === 'html' ? { html: async () => await stock.here.get(p.id, 'html') || (room ? new Blob(await Promise.all(Array.from({ length: p.cut }, (_, k) => pic(store, room, p.box + k))), { type: 'text/html' }) : null) } : {}) })), load = (s, parts = s.board, room = null) => player.load(JSON.stringify([s.id, s.title, slim(parts), room]), () => build(s, parts, room));
  const sh = shelf(store, me.uid, list), drive = openDrive({ ask: () => store.drive(), http: store.http }), stock = openStock({ store, uid: me.uid, sh, drive, find: s => build(s, s.board), why, pick: store.pick || (canPick ? () => pick(me.mail) : null) }), mine = memo(localStorage, 'lesson:pad'), set = memo(localStorage, 'lesson:set');
  let room = null, sent = -1, lending = null;                  // room: 여는 중이거나 열린 수업. sent: 칠판에 보낸 쪽 수
  // 넣은 자료로 수업할 때, 칠판이 붙어 있는 동안 쪽 그림을 보내 준다
  const share = () => { const p = pad, l = player.lesson; if (!p || !state || lending || !l || !l.cargo.length) return; lending = lend({ store, room: p.room, cargo: l.cargo, near: () => p.scene, alive: () => pad === p && !!state, on: n => { sent = n; status(); } }).finally(() => { lending = null; if (pad && pad !== p) share(); }); };
  const logout = async () => { try { for (const id of (await stock.here.all()).keys()) await stock.here.drop(id); } catch { /* 저장이 막힌 브라우저 */ } drive.forget(); book.reset(); book.write(); mine.set(null); await store.logout().catch(() => {}); location.reload(); };
  const dev = localStorage.getItem('lesson:dev') || 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem('lesson:dev', dev);
  const opt = { wall: true, pages: false, side: 'left', ...set.get() }, tool = kit();
  let pad = null, now = null, state = null, since = 0, up = false, sees = { n: 0, hold: false, off: false }, leave = () => {};
  $('#pv').innerHTML = icon('left', 30); $('#nx').innerHTML = icon('right', 30); $('#cut').innerHTML = icon('skip', 25); $('#bMore').innerHTML = icon('more', 26); $('#bPages').innerHTML = icon('pages', 25); $('#pages [data-a=x]').innerHTML = icon('x', 18); fullscreen($('#bFull'));

  /* 화면 나누기: 위에 쓰는 것, 옆에 전체 쪽, 가운데 장면, 아래에 쪽·대본·칠판.
     아래 칸의 높이는 세 가지다. slim: 대본을 가리고 넘기기와 칠판 단추만 한 줄 · low: 장면 밑에 남는 만큼 · 그 위로 high까지: 끌어서 키운 만큼 */
  const size = { slim: 54, low: 90, high: 90, edge: 0, side: 0, top: 0 }, goal = () => opt.shut ? size.slim : Math.max(size.low, Math.min(size.high, opt.foot || 0)); let walk = 0;
  const foot = (h, shut, quick) => {
    const { slim, low, edge, side, top } = size; body.style.setProperty('--foot', h + 'px'); body.classList.toggle('shut', shut && slim < low); body.classList.toggle('roomy', !shut && h - edge > 130); body.classList.toggle('tall', !shut && h - edge > 310);
    player.pad = { top, bottom: pad ? h : 0, left: opt.side === 'left' ? side : 0, right: opt.side === 'right' ? side : 0 }; player.fit(quick); if (quick) desk.near();
  };
  const bars = () => {
    cancelAnimationFrame(walk);
    body.classList.toggle('idle', !pad); body.classList.toggle('pages', !!pad && opt.pages); body.classList.toggle('flip', opt.side === 'right'); $('#pages').hidden = !pad || !opt.pages;
    const side = $('#pages').offsetWidth, top = $('#nav').offsetHeight, two = innerWidth <= 1010, flat = innerHeight <= 480, least = flat ? 60 : two ? 160 : 86, edge = parseFloat(getComputedStyle($('#foot')).paddingBottom) || 0, room = innerHeight - top - (innerWidth - side) * 9 / 16, low = Math.round(edge + Math.min(300, Math.max(least, room - edge)));
    Object.assign(size, { low, slim: flat ? low : edge + (innerWidth <= 640 && state ? 108 : 54), high: desk.has && !flat ? Math.max(low, Math.round(innerHeight * .6)) : low, edge, side, top }); body.classList.toggle('told', desk.has); foot(goal(), !!opt.shut); $('#grip').setAttribute('aria-label', opt.shut ? '대본 꺼내기' : '대본 가리기'); $('#grip').setAttribute('aria-expanded', !opt.shut); $('#bPages').classList.toggle('on', opt.pages);
    $('#pages [data-a=side]').textContent = opt.side === 'left' ? '오른쪽에 두기' : '왼쪽에 두기'; desk.sized(); picked(ink.sel);
  };
  // 아이패드와 칠판을 잇는 노란 선. 붙으면 그어지고, 끊기면 끊어진다
  const status = () => {
    const live = !!(state && state.live), all = player.lesson ? player.lesson.cargo.length : 0, st = $('#st');
    st.className = !up ? 'cut' : live ? 'ok' : state ? 'cut' : ''; st.querySelector('span').textContent = !up ? '인터넷 끊김' : live ? '연결됨' : state ? '칠판 끊김' : '칠판 연결';
    const alone = body.classList.contains('solo'); body.classList.toggle('solo', !state); if (alone === !!state && innerWidth <= 640) bars(); body.classList.toggle('hold', sees.hold); $('#who').textContent = live && sent >= 0 && sent < all ? `칠판에 자료를 보내는 중 ${sent} / ${all}` : sees.off ? '칠판을 가려 두었습니다' : sees.hold ? `칠판은 ${sees.n + 1}쪽에 있습니다` : '';
    $('#bPeek').textContent = sees.hold ? '그만 보기' : '먼저 보기'; $('#bSend').hidden = !sees.hold; $('#bOff').textContent = sees.off ? '다시 보이기' : '가리기'; $('#bOff').classList.toggle('on', sees.off);
    link.state({ live, ms: state && state.ms, wall: opt.wall });
  };
  live = new Live(player, { page: n => turn(n), ops: (i, v) => pad && pad.act(i, v), ask: (q, back) => fill(q, back) });
  const page = n => { const lit = player.lesson.lit(n); drawKit.web(!!live.of(n)); if (!!tool.light !== lit) { ground(tool, lit); keep(tool); } $('#no').textContent = `${n + 1} / ${player.lesson.count}`; $('#pv').disabled = n === 0; $('#nx').disabled = n === player.lesson.count - 1; $('#bZoom').hidden = true; desk.at(n, sees.n); drawKit(); };
  const going = () => player.moving || live.moving(pad.scene), turn = (n, now = false) => { if (!pad || n < 0 || n >= player.lesson.count) return; if (n === pad.scene) return void (now && going() && pad.cut()); ink.flush(); if (player.zoom.k > 1) player.look({ k: 1, x: 0, y: 0 }, true); pad.go(n, now); };
  const move = d => pad && turn(pad.scene + d), skip = () => { if (!pad) return; if (going()) pad.cut(); else turn(pad.scene + 1, true); };      // skip: 움직이는 중이면 끝 모습으로, 멎어 있으면 움직임 없이 다음 쪽으로
  const desk = new Desk({ book, go: turn, sh }), notes = () => desk.lesson ? (sh.set(desk.lesson.id) || { items: [] }).items.filter(x => x.role === 'me' && x.count) : [];      // notes: 「나만 볼 것」 가운데 넘겨 볼 수 있는 것
  desk.told = () => bars(); desk.see = (id, at) => { const x = notes().find(x => x.id === id); if (x) view({ title: x.title, at, pages: { count: x.count, get: n => stock.here.get(id, n) }, say: () => '이 자료가 이 기기에 없습니다. 수업을 끝낸 뒤 수업 화면에서 자료를 누르면 받을 수 있습니다.' }); };
  const link = new Link($('#link'), { async on(c) { try { return await pad.link(c); } catch (e) { return why(e); } }, off() { link.shut(); pad.unlink().catch(e => on.fail(e)); }, wall(v) { opt.wall = v; set.set(opt); pad.wall(v); status(); } });

  /* 필기 */
  let drawKit = Object.assign(() => {}, { web() {} });
  const via = k => (...a) => pad && pad[k](...a);
  ink.write({
    scene: () => pad ? pad.scene : 0, hand: () => pad ? live.hand(pad.scene, player.u) : null, begin(s) { live.hush(true); pad && pad.begin(s); }, finish(s) { live.hush(false); pad && pad.finish(s); }, drop(s) { live.hush(false); pad && pad.drop(s); }, swap: via('swap'), dot: via('dot'),
    look: (v, done) => { if (v) { player.look(v, done); const k = player.zoom.k; $('#bZoom').hidden = k === 1; $('#bZoom').innerHTML = Math.round(k * 100) + '%' + icon('x', 16); if (done) picked(ink.sel); } return player.look(); },
    changed: () => drawKit(), finger() { keep(tool); }, picked: s => picked(s)
  }, tool);
  const picked = s => { const e = $('#pick'); e.hidden = !s; if (!s) return; e.querySelector('span').innerHTML = tool.pen.cs.map(c => `<button data-c="${c}" aria-label="${toHex(c)}로 바꾸기"><i style="background:${toHex(c)}"></i></button>`).join(''); const [a, b, c, d] = s.box, [x, y] = player.spot((a + c) / 2, d - ink.roll), t = player.spot(0, b - ink.roll)[1]; e.style.left = Math.min(innerWidth - 220, Math.max(220, x)) + 'px'; e.style.top = (y + 74 < innerHeight - player.pad.bottom ? y + 18 : Math.max(player.pad.top + 6, t - 62)) + 'px'; };
  drawKit = toolbar($('#tools'), $('#pop'), ink, tool);
  $('#pick').onclick = e => { const { a, c } = (e.target.closest('button') || {}).dataset || {}; if (c && ink.sel) ink.selColor(+c); else if (a && ink.sel) ({ dup: ink.selDup, copy: ink.selCopy, drop: ink.selDrop })[a](); };
  // 쓰다가 아래나 옆에 닿은 손바닥이 쪽을 넘기거나 대본을 열지 않게
  let palm = false; for (const x of [$('#foot'), $('#pages')]) { x.addEventListener('pointerdown', e => { palm = e.pointerType === 'touch' && ink.rest() < 900; }, true); x.addEventListener('click', e => { if (palm) { e.stopPropagation(); e.preventDefault(); palm = false; ink.stat.palm++; } }, true); }

  const on = {
    scene(n, cut) { if (n !== player.go) ink.pick(null); if (cut) { player.jump(n); live.cut(n); } else player.to(n); page(n); },
    undo: (i, k) => live.back(i, k), show(v) { sees = v; status(); if (player.lesson) desk.at(pad ? pad.scene : player.go, v.n); },
    board(b) { const was = state && state.live; state = b; if (b && b.live && !since) since = Date.now(); if (b && b.live && !was) link.shut(); if (!b || !b.live) ink.setLive([]); status(); share(); },
    live: l => ink.setLive(l),
    up(v) { up = v; status(); },
    fail(e) { console.warn('[연결]', e); $('#who').textContent = why(e); },
    gone() { leave({ word: '다른 기기에서 수업을 열었습니다' }); }
  };
  // 아래 칸의 손잡이: 끌면 대본이 손가락을 따라 커지고 작아지고, 끝까지 내리면 가려진다. 누르면 가렸다 꺼냈다 한다
  const grip = $('#grip'); let pull = null, pulled = false; const reach = e => Math.round(Math.min(size.high, Math.max(size.slim, pull.h + pull.y - e.clientY)));
  const tuck = h => { const { slim, low } = size, gap = low - slim, near = Math.min(24, gap * .4); return h < (pull.shut ? slim + near : pull.h > low + 8 ? slim + gap / 2 : low - near); };      // 여기서 손을 떼면 가려지는지. 조금만 내리거나 올려도 되고, 키운 것을 줄일 때는 지나쳐도 가려지지 않는다
  const settle = () => {                                     // 지금 높이에서 정해진 높이까지 미끄러진다
    set.set(opt); ink.flush(); cancelAnimationFrame(walk); const from = $('#foot').offsetHeight, to = goal(), t0 = performance.now();
    const step = t => { const k = Math.min(1, Math.max(0, t - t0) / 190); if (k === 1 || from === to) return bars(); foot(from + (to - from) * (1 - (1 - k) ** 3), !!opt.shut, true); walk = requestAnimationFrame(step); }; walk = requestAnimationFrame(step);
  };
  const loose = () => { pull = null; body.classList.remove('pull'); };
  grip.onpointerdown = e => { if (palm || pull) return; pulled = false; cancelAnimationFrame(walk); pull = { id: e.pointerId, y: e.clientY, h: $('#foot').offsetHeight, shut: !!opt.shut }; pull.to = pull.h; grip.setPointerCapture(e.pointerId); };
  grip.onpointermove = e => { if (!pull || e.pointerId !== pull.id) return; if (!pulled && Math.abs(e.clientY - pull.y) > 5) { pulled = true; ink.flush(); body.classList.add('pull'); } if (pulled) { pull.to = reach(e); opt.shut = tuck(pull.to); foot(pull.to, opt.shut, true); } };
  // 손을 뗐을 때. 기기가 손가락을 가로채도(cancel, lost) 보이던 그대로 굳힌다. 되돌리면 가린 대본이 저절로 올라온다
  grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = e => { if (!pull || e.pointerId !== pull.id) return; const up = e.type === 'pointerup', h = up ? reach(e) : pull.to, shut = tuck(h); loose(); if (!pulled) return void (up || bars()); opt.shut = shut; if (!shut) opt.foot = h > size.low + 8 ? h : 0; settle(); };
  grip.onclick = () => { if (!pulled) { opt.shut = !opt.shut; settle(); } pulled = false; };      // 누르는 일은 click에서 한다. 먼저 키우면 손가락 밑의 대본이 눌린다
  const quiet = { scene() {}, undo() {}, show() {}, board() {}, live() {}, up() {}, fail() {}, gone() {} };

  /* 단추 */
  const more = $('#more'), menu = () => { more.innerHTML = `<label class="set"><span>손가락으로도 쓰기<small>끄면 펜으로만 써집니다. HTML 화면에서는 손가락이 언제나 화면을 만집니다</small></span><input type="checkbox" role="switch" data-f="finger" ${tool.finger ? 'checked' : ''}></label><label class="set"><span>두 손가락으로 확대</span><input type="checkbox" role="switch" data-f="zoom" ${tool.zoom ? 'checked' : ''}></label>${pad ? notes().map(x => `<button data-a="see" data-i="${esc(x.id)}">「${esc(x.title)}」 보기</button>`).join('') : ''}${pad && live.of(pad.scene) ? '<button data-a="redo">이 HTML 처음부터 다시</button>' : ''}<button data-a="check">점검표</button><button data-a="end">수업 끝내기</button>`; };
  const ask = (h, text, acts, on) => { show(`<div><h1>${h}</h1><p>${text}</p><div class="row">${acts}</div></div>`, 'ask'); card.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; hide(); on(b.dataset.a); }; };
  // 넣은 HTML 안의 글자 칸을 눌렀을 때. 적은 것이 칠판에도 들어간다
  const fill = (q, back) => { show(`<form><h1>${esc(q.say || '적어 넣기')}</h1><input id="val" maxlength="300" autocomplete="off" ${/number|tel/.test(q.kind) ? 'inputmode="decimal"' : ''} value="${esc(q.v)}" aria-label="${esc(q.say || '적어 넣기')}"><div class="row"><button type="button" class="soft" data-a="no">그만두기</button><button class="main">넣기</button></div></form>`, 'ask'); const e = card.querySelector('#val'); e.focus(); e.select(); card.onclick = e => { if (e.target.closest('[data-a=no]')) hide(); }; card.querySelector('form').onsubmit = x => { x.preventDefault(); hide(); back(e.value); }; };
  const finish = async () => {
    if (!up) return ask('인터넷이 끊겨 있습니다', '글씨는 이 기기에 남아 있습니다. 다시 붙은 뒤에 끝내 주세요.', '<button class="main" data-a="x">알겠습니다</button>', () => {});
    ink.flush(); const c = book.all().length; if (c && sh.tied) stock.warm();      // 드라이브에 보관할 것이 있는데 열쇠가 끝났으면, 누른 지금 구글 창을 띄운다
    try { await pad.end(); leave({ c }); } catch (e) { fail(e); }
  };
  const quit = () => {                                       // 칠판이 붙어 있을 때만 한 번 묻는다. 글씨는 이미 저장되어 있다
    if (!state || !state.live) return finish();
    ask('수업을 끝낼까요?', `${esc(now.name)}에서 쓴 글씨는 저장되어 있습니다. 칠판은 처음 화면으로 돌아갑니다.`, '<button class="soft" data-a="no">계속하기</button><button class="main" data-a="yes">끝내기</button>', a => { if (a === 'yes') finish(); });
  };
  const toggle = checker({ ink, player, pad: () => pad, board: () => state, since: () => since, practice });
  $('#bHome').onclick = quit; $('#pv').onclick = () => move(-1); $('#nx').onclick = () => move(1); $('#cut').onclick = skip; $('#st').onclick = () => $('#link').hidden ? link.open($('#st')) : link.shut();
  $('#bPeek').onclick = () => { ink.flush(); pad.peek(!sees.hold); }; $('#bSend').onclick = () => { ink.flush(); pad.send(); }; $('#bOff').onclick = () => pad.hide(!sees.off);
  const pages = o => { ink.flush(); if (player.zoom.k > 1) { player.look({ k: 1, x: 0, y: 0 }, true); $('#bZoom').hidden = true; } Object.assign(opt, o); set.set(opt); bars(); desk.mark(true); };
  $('#bPages').onclick = () => pages({ pages: !opt.pages }); $('#pages [data-a=x]').onclick = () => pages({ pages: false }); $('#pages [data-a=side]').onclick = () => pages({ side: opt.side === 'left' ? 'right' : 'left' });
  $('#bZoom').onclick = () => { player.look({ k: 1, x: 0, y: 0 }, true); $('#bZoom').hidden = true; picked(ink.sel); };
  $('#bMore').onclick = () => { menu(); more.hidden = !more.hidden; };
  more.addEventListener('change', e => { tool[e.target.dataset.f] = e.target.checked; keep(tool); });
  more.addEventListener('click', e => { const a = e.target.dataset.a; if (!a) return; more.hidden = true; if (a === 'redo') { const f = pad && live.of(pad.scene); if (f) { pad.redo(f.i); live.redo(f.i); } } else if (a === 'see') { const s = pad && desk.said[pad.scene], { i } = e.target.dataset; desk.see(i, s && s.id === i ? s.page : 0); } else a === 'check' ? toggle() : quit(); });
  addEventListener('pointerdown', e => { for (const [p, b] of [[more, '#bMore'], [link.box, '#st']]) if (!p.hidden && !p.contains(e.target) && !e.target.closest(b)) p.hidden = true; }, true);
  // 마우스로 누른 단추에 초점이 남으면 스페이스와 엔터가 그 단추를 또 누른다(가린 대본이 그렇게 올라왔다). 키보드로 고른 단추는 그대로 둔다
  addEventListener('click', e => { const b = pad && e.detail && e.target.closest('button'); if (b) b.blur(); });
  addEventListener('keydown', e => {
    if (!pad || !card.hidden || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('#script').hidden || !$('#view').hidden || !link.box.hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? ink.redo() : ink.undo(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') move(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') move(-1); else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('button,[role=button]')) { e.preventDefault(); move(e.shiftKey ? -1 : 1); } else if ((e.key === 'Delete' || e.key === 'Backspace') && ink.sel) ink.selDrop();
  });
  // 다른 앱에 다녀오면 사파리가 연결을 끊어 놓을 수 있어 새로 붙인다
  let away = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { away = Date.now(); if (pad) ink.flush(); } else if (away && Date.now() - away > 4000) store.wake(); });
  addEventListener('resize', bars); bars();
  window.lesson = { player, live, get ink() { return ink; }, get pad() { return pad; }, get state() { return state; }, desk };
  const test0 = mine.get(); if (test0 && test0.cls) { store.set('rooms/' + test0.room, null).catch(() => {}); mine.set(null); }      // 0단계 시험 때 연 수업이 남아 있으면 치운다

  /* 수업 고르기 → 수업 → 끝나면 다시 고르기 */
  const script = async s => { try { desk.open(await load(s)).catch(e => console.warn('[대본]', e)); desk.script(0); } catch (e) { fail(e); } };
  const ready = async s => { try { if (s.board.length) await desk.open(await load(s)); } catch { /* 고른 뒤에 다시 받는다 */ } };      // 고르는 동안 미리 받아 두어 바로 열리게 한다
  async function start(s) {
    if (s.close) {                                           // 끝내지 않은 앞 수업을 먼저 마무리한다. 이 기기의 글씨가 덜 갔으면 마저 보낸다
      const old = mine.get();
      try { if (old && old.room === s.close.room) await (await openPad(store, me, { ...s.close, dev }, book, mine, quiet)).end(); else await sh.forget(s.close); }
      catch (e) { if (e.code !== 'lesson/gone') throw e; await sh.forget(s.close); }
    }
    // 열려 있는 수업을 이을 때는 그때의 자료 차례를 따른다. 그사이 목록을 바꾸었어도 글씨와 쪽이 어긋나지 않는다
    const set = sh.set(s.lesson), m = s.room ? await sh.meta(s.room) : null; if (s.room ? !m : !(set && set.board.length)) throw Object.assign(new Error('gone'), { code: 'lesson/gone' });
    room = s.room || null; sent = -1; const l = await load(set || { id: s.lesson, title: '' }, m ? lay(listed(m)) : set.board, room); desk.open(l).catch(e => console.warn('[대본]', e)); s.parts = l.parts;
    if (s.fresh) await sh.clear(set, s.key); else if (!s.room) s.ink = await sh.ink(l.parts, s.key);
    if (!s.room && !(s.ink || []).length && s.key !== 'prep') s.ink = await sh.seed(l.parts);                       // 새로 여는 반은 「수업 준비」에서 쓴 글씨로 시작한다
    ink.forget(); since = 0; state = null; now = s; $('#bHome').innerHTML = `${icon('left', 28)}<b>${esc(s.name)}</b>`; s.wall = opt.wall; if (!l.count || s.n >= l.count) s.n = 0; $('#cut').hidden = !l.parts.some(p => p.count > 1 && /html|made/.test(p.kind));      // 넘길 때 움직이는 자료가 있을 때만
    pad = await openPad(store, me, s, book, mine, on); const logs = s.room ? await Promise.all(l.parts.map((p, i) => p.kind === 'html' ? pad.acts(i) : [])) : []; live.set(l); logs.forEach((g, i) => g.forEach(v => live.log(i, v)));      // 하던 수업이면 HTML에서 한 일을 되살린다
    room = pad.room; bars(); player.jump(pad.scene); page(pad.scene); status(); share();
  }
  await settled;
  for (let auto = true, last = null; ; auto = false) {
    let s; hide(); try { s = await choose({ sh, lessons: list, memo: mine, dev, auto, practice, script, ready, stock, crew: crew(store, me), me, last, logout }); } catch (e) { return fail(e); }
    say('여는 중입니다', '');
    const over = new Promise(ok => { leave = ok; });
    try { await start(s); } catch (e) { pad = null; if (e.code === 'lesson/gone') { if (s.room) await sh.forget(s); continue; } return fail(e); }
    hide(); const { word, c } = await over; live.clear(); pad = null; now = null; state = null; room = null; last = word ? null : { lesson: s.lesson, key: s.key, name: s.name, c }; bars(); ink.pick(null); ink.setLive([]); for (const x of ['#script', '#check', '#more', '#pop', '#link', '#view']) $(x).hidden = true;
    if (word) await new Promise(ok => { show(`${art('rest')}<h1>${esc(word)}</h1><p>여기서 쓴 글씨는 저장되어 있습니다.</p><button class="main">수업 고르기로</button>`); card.onclick = e => { if (e.target.closest('button')) ok(); }; });
  }
}
const CHUM = '<img src="app/art/chalk-carry.webp" alt="">';
function askLogin(store) {
  return new Promise(done => {
    show(`${CHUM}<h1>선생님 로그인</h1><p>처음 한 번만 하면 됩니다.</p><p class="bad" id="msg"></p><button class="main" data-a="go">구글로 로그인</button>`);
    card.onclick = e => { if (!e.target.closest('[data-a]')) return; store.login().then(done, x => { card.querySelector('#msg').textContent = why(x); }); };   // 누른 순간 바로 연다
  });
}
function askRegister(store, me) {                             // 처음 온 선생님: 신청하고 기다린다. 허용되면 저절로 넘어간다
  return new Promise(done => {
    const c = crew(store, me); let asked = null, off = () => {}; const end = v => { off(); done(v); };
    const draw = bad => show(`${CHUM}${asked ? `<h1>신청했습니다</h1><p>관리하는 선생님이 허용하면 이 화면이 저절로 넘어갑니다. 창을 닫아도 신청은 남아 있습니다.</p>` : `<h1>사용 신청</h1><p>${esc(me.name)} 선생님, 신청하시면 관리하는 선생님께 이름과 메일 주소(${esc(me.mail)})가 전해집니다. 허용되면 바로 쓸 수 있습니다.</p>`}<p class="bad">${esc(bad || '')}</p>
      <div class="row">${asked ? '<button class="soft" data-a="back">신청 취소</button>' : '<button class="main" data-a="ask">신청하기</button>'}<button class="soft" data-a="out">다른 계정으로</button></div>`);
    card.onclick = async e => {
      const b = e.target.closest('[data-a]'), a = b && b.dataset.a; if (!a) return; b.disabled = true;
      try { if (a === 'out') { await store.logout(); return end(null); } await (a === 'ask' ? c.ask() : c.back()); asked = a === 'ask'; draw(); } catch (x) { draw(why(x)); }
    };
    say('확인하는 중입니다', ''); c.asked().then(v => { asked = !!v; draw(); }, () => draw()); off = c.wait(() => store.teacher().then(m => { if (m && m.ok) end(m); }).catch(() => {}));
  });
}

/* ═════════ 처음 ═════════ */
const go = r => r === 'board' ? startBoard() : startPad();
document.fonts.load('200 40px Pret', '별'); document.fonts.load('500 40px Pret', '색지수');
if (['board', 'pad'].includes(q.get('role'))) go(q.get('role'));
else {
  show(`<h1 class="name">${esc(document.title)}</h1><p>아이패드와 전자칠판을<br>이어 쓰는 수업 도구</p>${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<div class="who2"><button data-r="board"><b>칠판</b><span>교실 화면에 띄웁니다</span></button><button data-r="pad"><b>선생님</b><span>아이패드에서 쓰고 넘깁니다</span></button></div>
    <div class="hits" aria-hidden="true"><button data-r="board" tabindex="-1"></button><button data-r="pad" tabindex="-1"></button></div>`);      // 그림 속 칠판과 아이패드를 눌러도 된다
  card.onclick = e => {
    const b = e.target.closest('[data-r]'); if (!b) return; card.onclick = null;
    if (b.dataset.r === 'board') { const d = document.documentElement; try { (d.requestFullscreen || d.webkitRequestFullscreen).call(d).catch(() => {}); } catch { /* 안 되는 브라우저 */ } }
    enter(b.dataset.r, () => go(b.dataset.r));
  };
}
