// 처음 화면에서 역할을 고르고, 칠판과 아이패드를 따로 꾸린다.
import { FIREBASE } from './config.js';
import { Player } from './player.js';
import { Book, Ink } from './ink.js';
import { openBoard, openPad } from './sync.js';
import { card, show, say, hide, board as codeCard, keypad, esc } from './pair.js';
import { checker } from './check.js';

const $ = q => document.querySelector(q), q = new URLSearchParams(location.search);
const LESSON = '06-cmd', CLASS = '시험';                     // 차시와 반 고르기는 1단계에서
const practice = q.has('local') || !FIREBASE.apiKey;
const { open, why } = await import(practice ? './store-local.js' : './store-firebase.js');
const memo = (box, key) => ({ get() { try { return JSON.parse(box.getItem(key)); } catch { return null; } }, set(v) { v ? box.setItem(key, JSON.stringify(v)) : box.removeItem(key); } });

const player = new Player($('#stage'));
let ink;
const paper = book => { ink = new Ink($('#stage'), book); player.size = k => ink.size(k); player.after = (n, a) => ink.draw(n, a); player.fit(); };
const slow = setTimeout.bind(null);                          // 오래 못 붙을 때 까닭을 알려 준다
const BLOCKED = '실시간 서버에 닿지 못하고 있습니다. 학교 인터넷이 firebasedatabase.app을 막고 있을 수 있습니다. 휴대폰 핫스팟으로 붙여 비교해 보세요.';

let lock = null;                                             // 화면이 저절로 꺼지지 않게
const awake = async () => { try { if (document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock.request('screen'); } catch { /* 안 되는 기기 */ } };
document.addEventListener('visibilitychange', awake);

/* ═════════ 칠판: 보여 주기만 한다 ═════════ */
async function startBoard() {
  document.body.className = 'board'; paper(new Book()); awake();
  say('칠판', '연결 번호를 받는 중입니다.');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  let inside = false, jump = false;
  const on = {
    code(c) { clearTimeout(t); codeCard(c, practice); },
    async open(m) { clearTimeout(t); const l = await player.load(m.lesson); ink.book.reset(); inside = jump = true; hide(); return l.count; },
    scene(n) { if (jump) { jump = false; player.jump(n); } else player.go = n; },
    ink: { add: s => ink.book.add(s), remove: i => ink.book.remove(i) },
    live: list => ink.setLive(list),
    close() { inside = false; $('#lost').hidden = true; ink.setLive([]); ink.ghost.clear(); ink.book.reset(); player.jump(0); say('칠판', '새 번호를 받는 중입니다.'); },
    up(v) { $('#lost').hidden = v || !inside; },
    fail(e) { clearTimeout(t); say('연결하지 못했습니다', why(e), true); }
  };
  const chrome = (navigator.userAgent.match(/Chrome\/(\d+)/) || [])[1];
  try {
    const store = await open('board');
    const b = await openBoard(store, on, memo(sessionStorage, 'lesson:board'), () => ({
      ua: chrome ? '크롬 ' + chrome : '크롬 아님', scr: `${Math.round(screen.width * devicePixelRatio)}×${Math.round(screen.height * devicePixelRatio)}`, ...(player.fps ? { fps: player.fps } : {}) }));
    // 인터넷이 끊겼을 때만 쓰는 손잡이. 이 화면에서만 넘어가고, 다시 붙으면 아이패드를 따른다.
    addEventListener('keydown', e => { if (!inside) return; const d = ['ArrowRight', 'PageDown', ' '].includes(e.key) ? 1 : ['ArrowLeft', 'PageUp'].includes(e.key) ? -1 : 0; if (d) { e.preventDefault(); player.go = Math.min(player.lesson.count - 1, Math.max(0, player.go + d)); } });
    window.lesson = { player, get ink() { return ink; }, board: b };
  } catch (e) { on.fail(e); }
}

/* ═════════ 아이패드: 쓰고 넘긴다 ═════════ */
async function startPad() {
  const bars = () => { player.pad = { top: $('#top').offsetHeight, bottom: $('#bar').offsetHeight }; player.fit(); };
  document.body.className = 'pad'; const book = new Book('lesson:ink'); paper(book); bars(); addEventListener('resize', bars); awake();
  say('아이패드', '연결하는 중입니다.');
  const t = slow(() => say('아직 연결되지 않았습니다', BLOCKED, true), 12000);
  const fail = e => { clearTimeout(t); say('연결하지 못했습니다', why(e), true); };
  let store, me;
  try { store = await open('pad'); me = await store.teacher(); } catch (e) { return fail(e); }
  clearTimeout(t);
  while (!me || !me.ok) me = await (me ? askRegister(store, me) : askLogin(store));
  let pad = null, state = null, since = 0, up = false;

  const status = () => {
    const el = $('#st'), live = state && state.live;
    el.className = !up ? '' : live ? 'ok' : 'wait';
    el.lastElementChild.textContent = !up ? '인터넷이 끊겼습니다' : live ? '칠판 연결됨' + (state.ms != null ? ` · ${(state.ms / 1000).toFixed(2)}초` : '') : state ? '칠판이 끊겼습니다' : '칠판을 연결해 주세요';
  };
  const page = n => { $('#no').textContent = `${n + 1} / ${player.lesson.count}`; $('#pv').disabled = n === 0; $('#nx').disabled = n === player.lesson.count - 1; };
  const on = {
    scene(n) { player.go = n; page(n); },
    board(b) { const was = state && state.live; state = b; if (b && b.live && !since) since = Date.now(); if (b && b.live && !was && card.querySelector('.keys')) hide(); status(); },
    up(v) { up = v; status(); },
    fail(e) { console.warn('[연결]', e); $('#st').className = ''; $('#st').lastElementChild.textContent = why(e); }
  };
  const begin = async () => {
    since = 0; state = null;
    const l = await player.load(LESSON);
    pad = await openPad(store, me, { lesson: l.id, cls: CLASS }, book, memo(localStorage, 'lesson:pad'), on);
    player.jump(pad.scene); page(pad.scene); status();
  };
  try { await begin(); } catch (e) { return fail(e); }

  const move = d => { const n = pad.scene + d; if (n < 0 || n >= player.lesson.count) return; ink.flush(); pad.go(n); };
  ink.write({ scene: () => pad.scene, begin: s => pad.begin(s), finish: s => pad.finish(s), drop: s => pad.drop(s), kill: l => pad.kill(l), finger: v => $('#fi').classList.toggle('on', v) });
  $('#fi').classList.toggle('on', ink.tool.finger);
  const erase = v => { ink.tool.erase = v; $('#er').classList.toggle('on', v); document.querySelectorAll('.pen').forEach(b => b.classList.toggle('on', !v && +b.dataset.c === ink.tool.pen)); };
  const link = () => keypad({ practice, name: practice ? '' : me.name, onSkip: hide, async onCode(c) { try { const no = await pad.link(c); if (!no) hide(); return no; } catch (e) { return why(e); } } });
  const toggle = checker({ ink, player, pad: () => pad, board: () => state, since: () => since, practice });

  $('#bar').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; b.blur();
    if (b.dataset.c) { ink.tool.pen = +b.dataset.c; erase(false); }
    else if (b.id === 'nx') move(1); else if (b.id === 'pv') move(-1); else if (b.id === 'er') erase(!ink.tool.erase);
    else if (b.id === 'un') ink.undo(); else if (b.id === 'al') ink.wipe(); else if (b.id === 'fi') ink.setFinger(!ink.tool.finger);
  });
  $('#bLink').onclick = link; $('#bCheck').onclick = toggle;
  $('#bEnd').onclick = () => {
    show(`<h1>시험을 끝낼까요?</h1><p>칠판 연결이 끊기고, 지금까지 쓴 글씨는 지워집니다. 저장은 다음 단계에서 만듭니다.</p><p class="bad" id="msg"></p><div class="row"><button class="big" data-a="no">계속하기</button><button class="big blue" data-a="yes">끝내기</button></div>`);
    card.onclick = async e => {
      const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return;
      if (a.a === 'no') return hide();
      if (!up) { card.querySelector('#msg').textContent = '인터넷이 끊겨 있습니다. 다시 붙은 뒤에 눌러 주세요.'; return; }
      card.onclick = null;
      try { await pad.end(); await begin(); link(); } catch (x) { fail(x); }
    };
  };
  addEventListener('keydown', e => { if (!card.hidden) return; if (e.key === 'ArrowRight' || e.key === 'PageDown') move(1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') move(-1); });
  // 다른 앱에 다녀오면 사파리가 연결을 끊어 놓을 수 있어 새로 붙인다
  let away = 0; document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { away = Date.now(); ink.flush(); } else if (away && Date.now() - away > 4000) store.wake(); });
  window.lesson = { player, get ink() { return ink; }, get pad() { return pad; }, get state() { return state; } };
  if (state && state.live) hide(); else link();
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
player.load(LESSON);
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
