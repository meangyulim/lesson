// 처음 화면에서 역할을 고르고, 칠판과 아이패드를 따로 꾸린다.
import { FIREBASE } from './config.js';
import { Player } from './player.js';
import { Book, Ink } from './ink.js';
import { openBoard, openPad } from './sync.js';
import { shelf } from './shelf.js';
import { choose } from './home.js';
import { Desk } from './desk.js';
import { toolbar, palette, kit, keep } from './tools.js';
import { card, show, say, hide, board as codeCard, keypad, esc } from './pair.js';
import { checker } from './check.js';

const $ = q => document.querySelector(q), q = new URLSearchParams(location.search);
const practice = q.has('local') || !FIREBASE.apiKey;
const { open, why } = await import(practice ? './store-local.js' : './store-firebase.js');
const memo = (box, key) => ({ get() { try { return JSON.parse(box.getItem(key)); } catch { return null; } }, set(v) { v ? box.setItem(key, JSON.stringify(v)) : box.removeItem(key); } });
const lessons = fetch('catalog.json').then(r => r.json()).then(c => c.lessons);

const player = new Player($('#stage'));
let ink;
const paper = book => { ink = new Ink($('#stage'), book); player.size = (k, z) => { ink.zoom = z; ink.size(k); }; player.after = (n, a) => ink.draw(n, a); player.still = () => !!(ink.busy && ink.busy()); player.fit(); };
const slow = setTimeout.bind(null);                          // 오래 못 붙을 때 까닭을 알려 준다
const BLOCKED = '실시간 서버에 닿지 못하고 있습니다. 학교 인터넷이 firebasedatabase.app을 막고 있을 수 있습니다. 휴대폰 핫스팟으로 붙여 비교해 보세요.';

let lock = null;                                             // 화면이 저절로 꺼지지 않게
const awake = async () => { try { if (document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch { /* 안 되는 기기 */ } };
document.addEventListener('visibilitychange', awake);

/* ═════════ 칠판: 보여 준다. 아이패드가 허락하면 쓸 수도 있다 ═════════ */
async function startBoard() {
  const body = document.body; body.className = 'board'; paper(new Book()); awake();
  say('칠판', '연결 번호를 받는 중입니다.');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  let inside = false, jump = false, b = null, drawPal = () => {};
  const pal = $('#pal'), may = v => { if (!v && ink.flush) ink.flush(); body.classList.toggle('can', v); pal.hidden = !v; };
  const on = {
    code(c) { clearTimeout(t); codeCard(c, practice); },
    async open(m) { clearTimeout(t); const l = await player.load(m.lesson); ink.book.reset(); ink.forget(); inside = jump = true; hide(); return l.count; },
    scene(n, off) {
      if (n !== player.go) ink.flush();
      if (jump || body.classList.contains('off')) { jump = false; player.jump(n); } else player.go = n;
      body.classList.toggle('off', off); drawPal();
    },
    ink: { add: s => ink.book.add(s), remove: i => ink.book.remove(i) },
    live: list => ink.setLive(list), dot: p => ink.point(p), pen: may,
    close() { inside = false; $('#lost').hidden = true; may(false); body.classList.remove('off'); ink.point(null); ink.setLive([]); ink.ghost.clear(); ink.book.reset(); ink.forget(); player.jump(0); say('칠판', '새 번호를 받는 중입니다.'); },
    up(v) { $('#lost').hidden = v || !inside; },
    fail(e) { clearTimeout(t); say('연결하지 못했습니다', why(e), true); }
  };
  const tool = { kind: 'pen', pen: { c: 0, w: 1, feel: 2 }, mark: { c: 1, w: 1 }, rub: { w: 2, part: false }, finger: true }, pen = k => (...a) => b && b.pen[k](...a);
  ink.write({ scene: () => player.go, begin: pen('begin'), finish: pen('finish'), drop: pen('drop'), swap: pen('swap'), dot() {}, changed: () => drawPal() }, tool);
  drawPal = palette(pal, ink, tool);
  const chrome = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1];
  try {
    const store = await open('board');
    b = await openBoard(store, on, memo(sessionStorage, 'lesson:board'), () => ({
      ua: chrome ? '크롬 ' + chrome : '크롬 아님', scr: `${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)}`, ...(player.fps ? { fps: player.fps } : {}) }));
    // 인터넷이 끊겼을 때만 쓰는 손잡이. 이 화면에서만 넘어가고, 다시 붙으면 아이패드를 따른다.
    addEventListener('keydown', e => { if (!inside) return; const d = ['ArrowRight', 'PageDown', ' '].includes(e.key) ? 1 : ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0; if (d) { e.preventDefault(); ink.flush(); player.go = Math.min(player.lesson.count - 1, Math.max(0, player.go + d)); } });
    window.lesson = { player, get ink() { return ink; }, board: b };
  } catch (e) { on.fail(e); }
}

/* ═════════ 아이패드: 발표자 화면 ═════════ */
async function startPad() {
  const body = document.body; body.className = 'pad'; const book = new Book('lesson:ink'); paper(book); awake();
  say('아이패드', '연결하는 중입니다.');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  const fail = e => { clearTimeout(t); show(`<h1>연결하지 못했습니다</h1><p class="bad">${esc(why(e))}</p><button class="soft">다시 시도</button>`); card.onclick = e => { if (e.target.closest('button')) location.reload(); }; };
  let store, me, list;
  try { store = await open('pad'); me = await store.teacher(); list = await lessons; } catch (e) { return fail(e); }
  clearTimeout(t);
  while (!me || !me.ok) me = await (me ? askRegister(store, me) : askLogin(store));

  const sh = shelf(store, me.uid), mine = memo(localStorage, 'lesson:pad'), set = memo(localStorage, 'lesson:set');
  const dev = localStorage.getItem('lesson:dev') || 'd' + Math.random().toString(36).slice(2, 10); localStorage.setItem('lesson:dev', dev);
  const opt = { desk: true, wall: true, ...set.get() }, tool = kit();
  let pad = null, now = null, state = null, since = 0, up = false, sees = { n: 0, hold: false, off: false }, leave = () => {};

  /* 화면 나누기: 위 막대, 장면, 발표자 칸, 도구 막대 */
  const bars = () => {
    body.classList.toggle('desk', opt.desk); body.classList.toggle('idle', !pad); const top = $('#top').offsetHeight, low = $('#bar').offsetHeight, h = Math.min(260, Math.max(132, innerHeight - top - low - innerWidth * 9 / 16));
    body.style.setProperty('--strip', h + 'px'); player.pad = { top, bottom: low + (opt.desk && pad ? h : 0) }; player.fit(); $('#bNote').classList.toggle('on', opt.desk); if (desk.lesson) desk.th.fit(desk.small);
  };
  const status = () => {
    const el = $('#st'), live = state && state.live, who = $('#who'), text = sees.off ? '칠판이 가려져 있습니다' : sees.hold ? `칠판은 ${sees.n + 1}쪽에 멈춰 있습니다` : '';
    el.className = !up ? '' : live ? 'ok' : 'wait';
    el.lastElementChild.textContent = !up ? '인터넷이 끊겼습니다' : live ? '칠판 연결됨' + (state.ms != null ? ` · ${(state.ms / 1000).toFixed(2)}초` : '') : state ? '칠판이 끊겼습니다' : '칠판을 연결해 주세요';
    who.textContent = text || (now ? `${now.name} · ${player.lesson.title}` : ''); who.classList.toggle('warn', !!text);
    $('#bPeek').textContent = sees.hold ? '그만 보기' : '먼저 보기'; $('#bSend').hidden = !sees.hold;
    $('#bOff').textContent = sees.off ? '칠판 보이기' : '칠판 가리기'; $('#bOff').classList.toggle('on', sees.off);
    $('#bWall').classList.toggle('on', opt.wall); $('#fi').classList.toggle('on', tool.finger);
  };
  const page = n => { $('#no').textContent = `${n + 1} / ${player.lesson.count}`; $('#pv').disabled = n === 0; $('#nx').disabled = n === player.lesson.count - 1; $('#bZoom').hidden = true; desk.at(n, sees.n); drawKit(); };
  const turn = n => { if (!pad || n < 0 || n >= player.lesson.count || n === pad.scene) return; ink.flush(); if (player.zoom.k > 1) player.look({ k: 1, x: 0, y: 0 }, true); pad.go(n); };
  const move = d => pad && turn(pad.scene + d);
  const desk = new Desk({ book, go: turn, sh });

  /* 필기 */
  let drawKit = () => {};
  const via = k => (...a) => pad && pad[k](...a);
  ink.write({
    scene: () => pad ? pad.scene : 0, begin: via('begin'), finish: s => { via('finish')(s); desk.ink(); }, drop: via('drop'), swap: (a, b) => { via('swap')(a, b); desk.ink(); }, dot: via('dot'),
    look: (v, done) => { if (v) { player.look(v, done); const k = player.zoom.k; $('#bZoom').hidden = k === 1; $('#bZoom').textContent = Math.round(k * 100) + '% ✕'; if (done) picked(ink.sel); } return player.look(); },
    changed: () => drawKit(), finger() { keep(tool); status(); }, picked: s => picked(s)
  }, tool);
  drawKit = toolbar($('#kit'), $('#pop'), ink, tool);
  const picked = s => { const e = $('#pick'); e.hidden = !s; if (!s) return; const [a, b, c, d] = s.box, [x, y] = player.spot((a + c) / 2, d), t = player.spot(0, b)[1]; e.style.left = Math.min(innerWidth - 90, Math.max(90, x)) + 'px'; e.style.top = (y + 80 < innerHeight - player.pad.bottom ? y + 18 : Math.max(player.pad.top + 6, t - 70)) + 'px'; };
  $('#pick').onclick = e => { const a = e.target.dataset.a; if (a && ink.sel) a === 'copy' ? ink.selCopy() : ink.selDrop(); };

  const on = {
    scene(n) { if (n !== player.go) ink.pick(null); player.go = n; page(n); },
    show(v) { sees = v; status(); if (player.lesson) desk.at(pad ? pad.scene : player.go, v.n); },
    board(b) { const was = state && state.live; state = b; if (b && b.live && !since) since = Date.now(); if (b && b.live && !was && card.querySelector('.keys')) hide(); if (!b || !b.live) ink.setLive([]); status(); },
    live: l => ink.setLive(l),
    up(v) { up = v; status(); },
    fail(e) { console.warn('[연결]', e); $('#st').className = ''; $('#st').lastElementChild.textContent = why(e); },
    gone() { leave('다른 기기에서 수업을 열었습니다.'); }
  };
  const quiet = { scene() {}, show() {}, board() {}, live() {}, up() {}, fail() {}, gone() {} };

  /* 단추 */
  const more = $('#more'), link = () => pad && keypad({ practice, name: `${now.name} · ${player.lesson.title}`, onSkip: hide, onHome: () => finish(), async onCode(c) { try { const no = await pad.link(c); if (!no) hide(); return no; } catch (e) { return why(e); } } });
  const finish = async () => {
    if (!up) { show('<h1>인터넷이 끊겨 있습니다</h1><p>글씨는 이 기기에 남아 있습니다. 다시 붙은 뒤에 눌러 주세요.</p><button class="soft">닫기</button>'); card.onclick = e => { if (e.target.closest('button')) hide(); }; return; }
    ink.flush(); say('저장하는 중입니다', '잠깐만 기다려 주세요.');
    try { await pad.end(); leave(); } catch (e) { fail(e); }
  };
  const toggle = checker({ ink, player, pad: () => pad, board: () => state, since: () => since, practice });
  $('#pv').onclick = () => move(-1); $('#nx').onclick = () => move(1); $('#st').onclick = link;
  $('#bPeek').onclick = () => { ink.flush(); pad.peek(!sees.hold); }; $('#bSend').onclick = () => { ink.flush(); pad.send(); }; $('#bOff').onclick = () => pad.hide(!sees.off);
  $('#bPages').onclick = () => desk.pages(); $('#bNote').onclick = () => { opt.desk = !opt.desk; set.set(opt); bars(); desk.draw(); };
  $('#bZoom').onclick = () => { player.look({ k: 1, x: 0, y: 0 }, true); $('#bZoom').hidden = true; picked(ink.sel); };
  $('#bMore').onclick = () => { more.hidden = !more.hidden; };
  more.onclick = e => {
    const id = e.target.id; if (!id) return;
    if (id === 'bWall') { opt.wall = !opt.wall; set.set(opt); pad.wall(opt.wall); return status(); }
    if (id === 'fi') { tool.finger = !tool.finger; keep(tool); return status(); }
    more.hidden = true;
    if (id === 'bLink') link(); if (id === 'bCheck') toggle();
    if (id === 'bEnd') { show(`<h1>수업을 끝낼까요?</h1><p>글씨는 ${esc(now.name)} 이름으로 저장되어 있습니다. 칠판 연결이 끊깁니다.</p><div class="row"><button class="big" data-a="no">계속하기</button><button class="big blue" data-a="yes">수업 끝</button></div>`); card.onclick = e => { const a = (e.target.closest('[data-a]') || {}).dataset; if (a) a.a === 'yes' ? finish() : hide(); }; }
  };
  addEventListener('pointerdown', e => { if (!more.hidden && !more.contains(e.target) && e.target.id !== 'bMore') more.hidden = true; }, true);
  addEventListener('keydown', e => {
    if (!pad || !card.hidden || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || !$('#pages').hidden || !$('#script').hidden) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? ink.redo() : ink.undo(); }
    else if (e.key === 'ArrowRight' || e.key === 'PageDown') move(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') move(-1); else if ((e.key === 'Delete' || e.key === 'Backspace') && ink.sel) ink.selDrop();
  });
  // 다른 앱에 다녀오면 사파리가 연결을 끊어 놓을 수 있어 새로 붙인다
  let away = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { away = Date.now(); if (pad) ink.flush(); } else if (away && Date.now() - away > 4000) store.wake(); });
  addEventListener('resize', bars); bars();
  window.lesson = { player, get ink() { return ink; }, get pad() { return pad; }, get state() { return state; }, desk };

  const test0 = mine.get(); if (test0 && test0.cls) { store.set('rooms/' + test0.room, null).catch(() => {}); mine.set(null); }      // 0단계 시험 때 연 수업이 남아 있으면 치운다

  /* 수업 고르기 → 수업 → 끝나면 다시 고르기 */
  const script = async id => { try { await desk.open(await player.load(id)); desk.script(0); } catch (e) { fail(e); } };
  async function start(s) {
    if (s.close) {                                           // 끝내지 않은 앞 수업을 먼저 마무리한다. 이 기기의 글씨가 덜 갔으면 마저 보낸다
      const old = mine.get();
      try { if (old && old.room === s.close.room) await (await openPad(store, me, { ...s.close, dev }, book, mine, quiet)).end(); else await sh.forget(s.close); }
      catch (e) { if (e.code !== 'lesson/gone') throw e; await sh.forget(s.close); }
    }
    const l = await player.load(s.lesson); await desk.open(l);
    if (s.fresh) await sh.clear(s.lesson, s.key); else if (!s.room) s.ink = await sh.ink(s.lesson, s.key);
    ink.forget(); since = 0; state = null; now = s; s.wall = opt.wall;
    pad = await openPad(store, me, s, book, mine, on);
    bars(); player.jump(pad.scene); page(pad.scene); status();
  }
  for (let auto = true, word = ''; ; auto = false) {
    let s; try { s = await choose({ sh, lessons: list, memo: mine, dev, auto, practice, script }); } catch (e) { return fail(e); }
    say(s.name, '수업을 여는 중입니다.');
    const over = new Promise(ok => { leave = ok; });
    try { await start(s); } catch (e) { pad = null; if (e.code === 'lesson/gone') { await sh.forget(s); continue; } return fail(e); }
    if (s.room && s.pair) { hide(); slow(() => { if (pad && card.hidden && !(state && state.live)) link(); }, 2500); } else link();      // 칠판이 이미 이어져 있으면 번호를 묻지 않는다
    word = await over; pad = null; now = null; state = null; bars(); ink.pick(null); ink.setLive([]); for (const x of ['#pages', '#script', '#check', '#more', '#pop']) $(x).hidden = true;
    if (word) await new Promise(ok => { show(`<h1>${esc(word)}</h1><p>여기서 쓴 글씨는 저장되어 있습니다.</p><button class="soft">수업 고르기로</button>`); card.onclick = e => { if (e.target.closest('button')) ok(); }; });
  }
}
function askLogin(store) {
  return new Promise(done => {
    show(`<h1>선생님 로그인</h1><p>처음 한 번만 하면 됩니다.</p><p class="bad" id="msg"></p><div class="row"><button class="big blue" data-a="go">구글로 로그인<small>새 창이 열립니다</small></button></div>`);
    card.onclick = e => { if (!e.target.closest('[data-a]')) return; store.login().then(done, x => { card.querySelector('#msg').textContent = why(x); }); };   // 누른 순간 바로 연다
  });
}
function askRegister(store, me) {
  return new Promise(done => {
    show(`<h1>등록이 필요합니다</h1><p>아래가 ${esc(me.name)} 선생님의 번호입니다. 파이어베이스 데이터베이스의 teachers 아래에 이 번호를 넣고 값을 true로 적어 주세요.</p><code>${esc(me.uid)}</code><p class="bad" id="msg"></p>
      <div class="row"><button class="soft" data-a="copy">번호 복사</button><button class="soft" data-a="again">등록했어요, 다시 확인</button><button class="soft" data-a="out">다른 계정으로</button></div>`);
    card.onclick = async e => {
      const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return;
      const msg = card.querySelector('#msg');
      try {
        if (a.a === 'copy') { await navigator.clipboard.writeText(me.uid); msg.textContent = '복사했습니다.'; }
        if (a.a === 'out') { await store.logout(); done(null); }
        if (a.a === 'again') { const m = await store.teacher(); if (m && m.ok) done(m); else msg.textContent = '아직 등록되지 않았습니다.'; }
      } catch (x) { msg.textContent = why(x); }
    };
  });
}

/* ═════════ 처음 ═════════ */
const go = r => r === 'board' ? startBoard() : startPad();
lessons.then(l => player.load(l[0].id)).catch(() => {});       // 처음 화면의 배경
document.fonts.load('200 40px Pret', '별'); document.fonts.load('500 40px Pret', '색지수');
if (['board', 'pad'].includes(q.get('role'))) go(q.get('role'));
else {
  show(`<h1>수업</h1>${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<div class="row"><button class="big" data-r="board">칠판<small>교실 화면에 크게 띄우기</small></button><button class="big blue" data-r="pad">아이패드<small>쓰고 넘기기 (선생님 로그인)</small></button></div>`);
  card.onclick = e => {
    const b = e.target.closest('[data-r]'); if (!b) return; card.onclick = null;
    if (b.dataset.r === 'board') { const d = document.documentElement; try { (d.requestFullscreen || d.webkitRequestFullscreen).call(d).catch(() => {}); } catch { /* 안 되는 브라우저 */ } }
    go(b.dataset.r);
  };
}
