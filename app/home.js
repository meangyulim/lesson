// 수업 고르기. 위는 차례, 그 아래는 고른 수업과 반 목록, 맨 아래는 자료 책꽂이. 드라이브와 선생님 관리도 여기서 본다.
import { esc } from './pair.js';
import { icon } from './icons.js';
import { isDeck } from './deck.js';
import { view } from './view.js';
const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), PREP = { key: 'prep', name: '수업 준비' };
const art = (n, alt = '') => `<img src="app/art/${n}.webp" alt="${alt}">`, TYPES = '.pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation';
const SOON = 5400000, SAFE = 'lesson:safe';                  // 1시간 반 안에 다시 열면 묻지 않고 잇는다 · 원본을 드라이브에 둘지 지난번에 고른 것

// last: 방금 끝낸 수업 { lesson, key, name, c 쓴 획 수 } · ready(차시): 미리 받아 두기
// 돌려주는 것: { lesson, key, name, dev, room·pair(이어서), fresh(새로 쓰기), n, close(먼저 끝낼 수업) }
export async function choose({ sh, lessons: made, memo, dev, auto, practice, script, ready, stock, crew, me, last, logout }) {
  let d, here, tab = 'home', mode = '', menu = null, bad = '', up = null, team = null, whole = false, files = null, loaded = '', row = Promise.resolve();
  const look = async () => { [d, here] = await Promise.all([sh.look(), stock.here.all()]); };
  for (const [k, j] of stock.jobs) if (j.done) stock.jobs.delete(k); await look(); stock.clean(d, here);
  const all = () => [...made, ...d.decks], of = id => all().find(l => l.id === id), has = l => !isDeck(l.id) || (here.get(l.id) || 0) >= l.count, going = d.open && of(d.open.lesson);
  const recent = Object.entries(d.when).flatMap(([l, o]) => Object.values(o || {}).map(w => [l, w.t])).sort((a, b) => b[1] - a[1]).map(x => of(x[0])).find(Boolean), mine = memo.get(), box = document.getElementById('home');
  let lesson = (going || last && of(last.lesson) || recent || made[0]).id; if (last && !of(last.lesson)) last = null;
  if (auto && going && has(going) && mine && mine.room === d.open.room && d.open.dev === dev && Date.now() - mine.t < SOON) return { ...d.open, dev };
  if (going && !has(going)) whole = await sh.sent(d.open.room, going.count);      // 다른 기기에서 열어 둔 수업의 자료는 그 수업에서 바로 받을 수 있다

  return new Promise(ok => {
    let over = false; const pics = new Map(), urls = [], wrote = (l, key) => (d.when[l] || {})[key] || {}, room = key => key === 'prep' ? PREP : d.classes.find(x => x.key === key), job = (l, key) => stock.jobs.get(l + '/' + key);
    const done = s => { over = true; box.hidden = true; box.onclick = box.ondragover = box.ondrop = null; stock.tell = () => {}; box.innerHTML = ''; urls.forEach(u => URL.revokeObjectURL(u)); ok(s); };
    const pick = (x, fresh) => { const o = d.open, w = wrote(lesson, x.key); if (o && !fresh && o.lesson === lesson && o.key === x.key) return done({ ...o, dev }); done({ lesson, key: x.key, name: x.name, dev, fresh, n: fresh ? 0 : w.n || 0, close: o }); };
    const safe = (l, key) => { const w = wrote(l, key), k = (d.kept[l] || {})[key]; return !!(w.c && k && k.t >= w.t); };      // 마지막으로 쓴 것까지 드라이브에 있는지
    // 드라이브에 아직 못 간 필기. 이미 맡긴 것은 빼고, again이면 보내지 못한 것도 넣는다
    const late = again => !d.drive ? [] : all().filter(has).flatMap(l => Object.entries(d.when[l.id] || {}).filter(([k, w]) => { const j = job(l.id, k); return w && w.c && room(k) && !safe(l.id, k) && (!j || again && j.bad) && !(d.open && d.open.lesson === l.id && d.open.key === k); }).map(([k]) => [l.id, room(k)]));
    const catchUp = again => { if (stock.drive.on) for (const [x, y] of late(again)) stock.keep(x, y); };      // 구글 창을 새로 띄우지 않아도 되면 밀린 것까지 보관한다

    /* 그림: 한 번 만든 것을 계속 써서 다시 그려도 깜빡이지 않는다 */
    const pic = (id, big) => {
      const k = id + (big ? ' 크게' : ''); if (pics.has(k)) return pics.get(k); const e = new Image(), l = of(id); e.alt = ''; e.draggable = false; pics.set(k, e);
      if (!isDeck(id)) e.src = `lessons/${id}/cover.webp`; else { const none = () => { e.src = 'app/art/paper.webp'; e.className = 'none'; }; if (l && l.light) e.style.background = '#fff'; row = row.then(() => big ? stock.here.get(id, 0) : stock.face(id)).then(b => { if (!b) return none(); const u = URL.createObjectURL(b); urls.push(u); e.src = u; }, none); }
      return e;
    };

    /* ───── 위쪽 차례 ───── */
    const bar = () => `<header class="bar"><h1><img src="app/logo.png" alt=""><span>${esc(document.title)}</span></h1><nav>${[['home', '수업'], ['drive', '드라이브'], ...(me.head ? [['crew', '선생님 관리' + (team && team.asks.length ? `<em>${team.asks.length}</em>` : '')]] : [])].map(([a, t]) => `<button data-a="${a}" class="${tab === a ? 'on' : ''}"><span class="hue ${tab === a ? 'on' : ''}">${t}</span></button>`).join('')}</nav>
      <div class="me"><span>${esc(me.name)} 선생님${practice ? ' (연습 모드)' : ''}</span><button data-a="out">로그아웃</button></div></header>`;

    /* ───── 수업 ───── */
    const form = (name, v, go, max) => `<form id="add" class="room edit"><input id="nm" maxlength="${max}" autocomplete="off" value="${esc(v)}" placeholder="${name}" aria-label="${name}"><button class="main">${go}</button><button type="button" class="wax" data-a="shut">취소</button></form>`;
    const tile = x => {
      const w = wrote(lesson, x.key), j = job(lesson, x.key), prep = x.key === 'prep', on = d.open && d.open.lesson === lesson && d.open.key === x.key; if (mode === 'rename' && menu === x.key) return form('반 이름', x.name, '바꾸기', 20);
      const say = on ? '지금 열려 있음' : j && !j.done ? '드라이브에 보관하는 중' : prep ? (w.c ? `${day(w.t)}에 준비함` : '혼자 열어 미리 써 보기') : w.c ? `${day(w.t)}, ${w.n + 1}쪽까지` : wrote(lesson, 'prep').c ? '준비한 글씨로 시작' : '아직 열지 않음';
      return `<div class="room ${on ? 'on' : ''}"><button class="line" data-c="${esc(x.key)}"><b>${esc(x.name)}</b><span>${say}</span>${safe(lesson, x.key) ? `<i class="kept" aria-label="드라이브에 보관함">${art('folder')}드라이브</i>` : ''}</button>${w.c || !prep ? `<button class="dots" data-m="${esc(x.key)}" aria-label="${esc(x.name)} 더 보기">${icon('more', 24)}</button>` : ''}</div>`;
    };
    const about = l => !isDeck(l.id) ? `${esc(l.subject || '')} ${esc(l.no || '')}` : `${l.count}쪽, ${day(l.t)}에 넣음. ${!has(l) ? '이 기기에는 아직 없습니다.' : l.mine ? '원본은 내 드라이브에 있습니다.' : l.file ? '원본은 드라이브의 「수업 자료」에 있습니다.' : '이 기기에만 있습니다.'}`;
    const card = l => `<button class="card ${l.id === lesson ? 'on' : ''}" data-l="${esc(l.id)}"><span class="face" data-pic="${esc(l.id)}"></span><b>${esc(l.title)}</b><small>${isDeck(l.id) ? `${l.count}쪽${has(l) ? '' : ', 받아야 열 수 있음'}` : esc(l.subject || '')}</small></button>`;
    // 방금 끝낸 수업 알림. 드라이브에 가는 동안 아래 노란 줄이 찬다
    const ended = () => {
      if (!last) { const l = late(true), j = l.map(([x, y]) => job(x, y.key)).find(Boolean); return l.length && (j || !stock.drive.on) ? `<div class="late"><p>드라이브에 아직 보내지 않은 필기가 ${l.length}개 있습니다.${j ? ' ' + esc(j.text) : ''}</p><button class="main" data-a="late">지금 보관하기</button></div>` : ''; }
      const j = job(last.lesson, last.key), name = esc(last.name), [face, say, act] = !last.c ? ['rest', '쓴 글씨가 없어서 따로 남길 것이 없습니다.', '']
        : !d.drive ? ['yay', '쓴 글씨는 모두 저장했습니다. 구글 드라이브를 연결해 두면 수업이 끝날 때마다 필기가 PDF로도 남습니다.', '<button class="main" data-a="link">드라이브 연결하기</button>']
        : !j || j.bad ? ['lost', `쓴 글씨는 저장했습니다. 드라이브에는 아직 보내지 못했습니다. ${esc(j ? j.text : '')}`, '<button class="main" data-a="last">다시 보관하기</button>']
        : j.ok ? ['yay', `쓴 글씨를 저장했고, PDF는 드라이브의 「수업 자료 → 필기 → <span class="nb">${name}</span>」에 보관했습니다.`, '<button class="main" data-a="seen">PDF 보기</button>'] : ['yay', `쓴 글씨는 저장했습니다. <span id="far">${esc(j.text)}</span>`, ''];
      return `<div class="ended" data-face="${face}">${art('chalk-' + face)}<div><h2>${last.key === 'prep' ? '수업 준비를 마쳤습니다' : `${name} 수업을 마쳤습니다`}</h2><p>${say}</p></div><div class="acts">${act}</div><button data-a="bye" aria-label="알림 닫기">${icon('x', 22)}</button>${last.c && d.drive && j && !j.done ? `<div class="wire"><i style="width:${Math.round(j.far * 100)}%"></i></div>` : ''}</div>`;
    };
    const home = () => {
      const l = of(lesson), o = d.open, can = has(l);
      return `<div id="job">${ended()}</div>${o ? `<button class="going main" data-a="go"><b>${esc(o.name)} 수업이 열려 있습니다</b><span>${o.lesson === lesson ? '' : esc((of(o.lesson) || {}).title || '') + ', '}${o.dev === dev ? '이어서 하기' : '다른 기기에서 열었습니다. 이 기기에서 이어서 하기'}</span>${icon('right', 24)}</button>` : ''}
        <section class="hero"><div class="what"><div class="face" data-pic="${esc(lesson)}" data-big="1"></div>${mode === 'name' ? form('자료 이름', l.title, '바꾸기', 60) : `<header><h2>${esc(l.title)}</h2><button class="dots" data-m="" aria-label="이 자료 더 보기">${icon('more', 24)}</button></header>`}<p class="info">${about(l)}</p></div>
        <div class="rooms">${can ? [PREP, ...d.classes].map(tile).join('') + (mode === 'add' ? form('반 이름 (예: 3-2)', '', '더하기', 20) : `<button class="plus" data-a="add">${icon('plus', 20)}반 더하기</button>${d.classes.length ? '' : '<p class="info">수업하는 반을 더해 두면 글씨가 반마다 따로 저장됩니다.</p>'}`)
          : l.file || whole && l.id === going.id ? '<div class="lack"><p>이 기기로 받으면 반을 골라 열 수 있습니다.</p><button class="main" data-a="bring">이 기기로 받기</button></div>' : '<div class="lack"><p class="bad">자료를 넣은 기기에서 「원본을 드라이브에 보관」을 누르면 여기서도 받을 수 있습니다.</p></div>'}</div></section>${bad ? `<p class="bad">${esc(bad)}</p>` : ''}
        <section class="shelf"><header><h2>수업 자료</h2><span class="gap"></span>${stock.pick ? '<button class="wax" data-a="pick">내 드라이브에서 가져오기</button>' : ''}<label class="up main">${icon('plus', 20)}PDF·PPT 넣기<input type="file" id="file" accept="${TYPES}"></label></header><div class="cards">${all().map(card).join('')}</div></section>`;
    };
    /* 「⋯」을 누르면 열리는 창. 지우는 일은 한 번 더 묻는다 */
    const sheet = () => {
      if (!menu || mode) return ''; const { key, ask, x, y } = menu, c = key && room(key), l = of(lesson), w = c ? wrote(lesson, key) : {}, k = c && (d.kept[lesson] || {})[key], at = `<div id="menu" class="sheet" style="left:${x}px;top:${y}px">`;
      const q = { new: [`「${c && esc(c.name)}」의 글씨를 지우고 새로 시작할까요?`, `이 수업에서 쓴 글씨 ${w.c}획이 지워집니다. 되돌릴 수 없습니다.${k ? ' 드라이브에 보관한 PDF는 그대로 있습니다.' : ''}`, '지우고 시작'],
        kill: [`「${c && esc(c.name)}」 반을 지울까요?`, '이 반에 쓴 글씨가 모든 수업에서 지워집니다. 되돌릴 수 없습니다. 드라이브에 보관한 PDF는 그대로 있습니다.', '지우기'],
        gone: [`「${esc(l.title)}」을 지울까요?`, `여기에 쓴 모든 반의 글씨와 대본도 지워집니다. 되돌릴 수 없습니다.${l.file ? ' 드라이브의 원본은 그대로 있습니다.' : ''}`, '지우기'] }[ask];
      if (q) return `${at}<h3>${q[0]}</h3><p>${q[1]}</p><div class="acts"><button class="danger wax" data-a="${ask}!">${q[2]}</button><button class="wax" data-a="shut">그만두기</button></div></div>`;
      const deck = isDeck(l.id), list = c ? [k && ['see', '필기 PDF 보기'], w.c && !safe(lesson, key) && ['keep', '필기를 드라이브에 보관'], w.c && ['new', '글씨를 지우고 새로 시작'], key !== 'prep' && ['rename', '반 이름 바꾸기'], key !== 'prep' && ['kill', '반 지우기']] : [has(l) && ['script', '대본 쓰기'], deck && ['name', '자료 이름 바꾸기'], deck && has(l) && !l.file && ['safe', '원본을 드라이브에 보관'], deck && ['gone', '자료 지우기']];
      return `${at}${list.filter(Boolean).map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('')}</div>`;
    };

    /* ───── 드라이브 ───── */
    const SIZE = n => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
    const drive = () => {
      const put = stock.pick ? '「내 드라이브에서 가져오기」로 고르면' : '「수업」 화면의 「PDF·PPT 넣기」로 넣으면';
      if (!d.drive) return `<div class="intro">${art('chalk-carry')}<div><h2>구글 드라이브를 연결하면</h2><ul><li>수업이 끝날 때마다 필기가 PDF로 드라이브에 저절로 보관됩니다.</li><li>넣은 PDF와 PPT의 원본도 보관되어 다른 기기에서 열 수 있습니다.</li><li>보관한 폴더와 파일을 여기서 바로 볼 수 있습니다.</li></ul><p>이 사이트는 자기가 만든 파일과 선생님이 골라 준 파일만 볼 수 있습니다.</p><button class="main" data-a="link">연결하기</button>${bad ? `<p class="bad">${esc(bad)}</p>` : ''}</div></div>`;
      const path = files ? files.path : [], names = ['수업 자료', ...path.map(x => x.name)], where = path.length ? path.at(-1).id : d.drive;
      const item = (f, i) => { const own = f.deck && of(f.deck); return `<button class="file" data-f="${i}">${own && has(own) ? `<span class="face" data-pic="${esc(own.id)}"></span>` : art(f.kind === 'dir' ? 'folder-full' : 'paper')}<b>${esc(f.name)}</b><small>${f.kind === 'dir' ? '폴더' : `${f.t ? day(f.t) + ', ' : ''}${SIZE(f.size)}`}</small></button>`; };
      return `<header class="top"><h2>드라이브</h2><span class="gap"></span>${practice ? '' : `<a class="wax" href="https://drive.google.com/drive/folders/${esc(where)}" target="_blank" rel="noopener">구글 드라이브에서 열기</a>`}${stock.pick ? '<button class="main" data-a="pick">내 드라이브에서 가져오기</button>' : ''}</header>
        <nav class="path">${names.map((n, i) => i < names.length - 1 ? `<button data-p="${i}">${esc(n)}</button>${icon('right', 18)}` : `<b>${esc(n)}</b>`).join('')}</nav>
        ${!files || !files.list && !files.bad ? '<p class="info">불러오는 중입니다.</p>' : files.bad ? `<div class="lack"><p class="bad">${esc(files.bad)}</p><button class="main" data-a="drive">다시 열기</button></div>` : files.list.length ? `<div class="files">${files.list.map(item).join('')}</div>` : `<div class="lack">${art('folder')}<p>아직 비어 있습니다.</p></div>`}
        <p class="info foot">이음판이 만든 폴더와 파일이 보입니다. 드라이브에 직접 넣어 둔 파일은 구글이 보여 주지 않습니다. ${put} 여기로 들어옵니다.</p>`;
    };
    const browse = async path => {
      const my = files = { path, list: null, bad: '' }, wait = stock.drive.on ? null : stock.link(); draw();      // 구글 창이 필요하면 지금 띄운다
      try { await wait; const list = await stock.drive.list(path.length ? path.at(-1).id : await stock.drive.root()); if (files !== my) return; my.list = list; if (wait) catchUp(true); } catch (e) { if (files !== my) return; my.bad = stock.say(e); }
      if (tab === 'drive' && !up) draw();
    };
    const show = f => {                                       // 폴더는 들어가고, PDF는 여기서 보고, PPT는 수업 자료로 연다
      if (f.kind === 'dir') return browse([...files.path, { id: f.id, name: f.name }]); const own = f.deck && of(f.deck), open = own && { name: '이 자료로 수업하기', run() { lesson = own.id; tab = 'home'; draw(); } }, use = open || { name: '수업 자료로 쓰기', run: () => take(null, { id: f.id }) };
      if (f.kind !== 'pdf') return use.run(); const wait = stock.link(); wait.catch(() => {}); view({ title: f.name.replace(/\.pdf$/i, ''), get: () => wait.then(() => stock.drive.get(f.id)), act: f.tag === 'note' ? null : use, say: stock.say });
    };
    const see = (l, key) => { const j = job(l, key), k = (d.kept[l] || {})[key], wait = j && j.blob ? null : stock.link(); if (wait) wait.catch(() => {}); view({ title: `${(room(key) || {}).name || ''} ${(of(l) || {}).title || ''} 필기`, get: async () => { await wait; return j && j.blob || stock.drive.get(j && j.file || k.file); }, say: stock.say }); };

    /* ───── 선생님 관리, 로그아웃 ───── */
    const crewPage = () => `<header class="top"><h2>선생님 관리</h2></header>${!team ? '<p class="info">불러오는 중입니다.</p>' : `<h3>사용 신청</h3>${team.asks.length ? `<ul>${team.asks.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${esc(x.mail)}</span><button class="main" data-a="admit" data-u="${esc(x.uid)}">허용</button><button class="wax" data-a="refuse" data-u="${esc(x.uid)}">거절</button></li>`).join('')}</ul>` : '<p class="info">새 신청이 없습니다.</p>'}
      <h3>함께 쓰는 선생님</h3>${team.all.length ? `<ul>${team.all.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${mode === x.uid ? '이 선생님은 더 이상 사이트를 쓸 수 없습니다. 드라이브의 자료는 그대로 남습니다.' : esc(x.mail)}</span>${mode === x.uid ? `<button class="danger wax" data-a="oust" data-u="${esc(x.uid)}">빼기</button><button class="wax" data-a="shut">그만두기</button>` : `<button class="wax" data-a="ask-out" data-u="${esc(x.uid)}">빼기</button>`}</li>`).join('')}</ul>` : '<p class="info">아직 없습니다.</p>'}
      <p class="info foot">다른 선생님께 이 사이트 주소를 알려 주세요. 「선생님」을 누르고 구글로 로그인한 뒤 「신청하기」를 누르면 여기에 뜹니다. 서로의 자료와 필기는 볼 수 없습니다.</p>`}${bad ? `<p class="bad">${esc(bad)}</p>` : ''}`;
    const outPage = () => { const only = d.decks.filter(x => !x.file && here.get(x.id)), busy = d.open && d.open.dev === dev;
      return `<header class="top"><h2>로그아웃</h2></header>${busy ? '<p class="info">열려 있는 수업이 있습니다. 수업을 먼저 끝내 주세요.</p><div class="acts"><button class="main" data-a="home">알겠습니다</button></div>'
        : `<p class="info">이 기기에 있는 쪽 그림과 글씨 사본을 지우고 로그아웃합니다. 저장된 필기와 드라이브의 파일은 그대로 있습니다.</p>${only.length ? `<p class="bad">드라이브에 보관하지 않은 자료 ${only.length}개는 사라집니다: ${only.map(x => esc(x.title)).join(', ')}</p>` : ''}<div class="acts"><button class="${only.length ? 'danger wax' : 'main'}" data-a="leave">로그아웃</button><button class="wax" data-a="home">그만두기</button></div>`}`; };

    /* ───── 자료 넣기: 고르기 → 이름 → 바꾸기. 오래 걸리는 일(run)은 누른 그 순간에 시작해야 구글 창이 뜬다 ───── */
    const work = () => up.bad ? `<div class="intro">${art('chalk-lost')}<div><h2>${esc(up.title)}</h2><p class="bad">${esc(up.bad)}</p><div class="acts"><button data-a="quit" class="main">알겠습니다</button></div></div></div>`
      : up.step === 'pick' ? `<div class="intro">${art('chalk-carry')}<div><h2>${esc(up.title)}</h2><p>${up.got ? '파일을 골랐습니다. 한 번 더 누르면 가져옵니다.' : '새로 열린 구글 창에서 PDF, PPT, 구글 슬라이드를 골라 주세요. 고른 파일만 이음판이 읽을 수 있습니다.'}</p><div class="acts">${up.got ? '<button data-a="got" class="main">가져오기</button>' : ''}<button data-a="quit" class="wax">그만두기</button></div></div></div>`
      : up.step === 'name' ? `<div class="name">${up.pdf ? '<div class="face" id="first"></div>' : art('paper')}<div><h2>자료 넣기</h2><p>${up.kind === 'ppt' && !up.pdf ? '구글 드라이브가 PDF로 바꿔 줍니다. 움직임은 빠지고 글꼴이 달라질 수 있습니다.' : `${up.pdf.tall.length}쪽입니다.`}</p>
        <form id="send"><input id="nm" maxlength="60" autocomplete="off" value="${esc(up.title)}" aria-label="자료 이름">${up.tall ? `<label class="set"><span>세로 쪽은 위아래로 나누기<small>칠판에서 글씨가 두 배 가까이 커집니다. ${up.tall}쪽이 ${up.tall * 2}쪽이 됩니다.</small></span><input id="split" type="checkbox" role="switch" checked></label>` : ''}
        ${up.from ? '<p>원본은 내 드라이브에 그대로 있습니다.</p>' : up.kind === 'ppt' ? '' : `<label class="set"><span>원본을 내 구글 드라이브에 보관<small>다른 기기에서도 이 자료를 열 수 있습니다. 끄면 이 기기에만 있습니다.</small></span><input id="safe" type="checkbox" role="switch" ${localStorage.getItem(SAFE) === '0' ? '' : 'checked'}></label>`}
        ${d.drive || up.from ? '' : '<p>처음에는 구글 허용 창이 뜹니다. 이 사이트는 자기가 만든 파일만 볼 수 있고, 드라이브의 다른 파일은 보지 못합니다.</p>'}<div class="acts"><button class="main">넣기</button><button type="button" class="wax" data-a="quit">그만두기</button></div></form></div></div>`
      : `<div class="haul"><h2>${esc(up.title)}</h2><p id="far">${esc(up.say || '파일을 읽고 있습니다')}</p><div class="road"><i style="width:${up.far * 100}%"></i><span style="left:${up.far * 100}%">${art('chalk-carry')}</span></div><p>끝날 때까지 이 화면을 켜 두세요.</p><div class="acts"><button class="wax" data-a="quit">그만두기</button></div></div>`;
    const step = (my, say, far) => { my.say = say; my.far = far; if (up !== my) return; const e = box.querySelector('.haul #far'); if (!e) return; e.textContent = say; box.querySelector('.road i').style.width = box.querySelector('.road span').style.left = far * 100 + '%'; };
    const begin = (o) => { const my = up = { far: 0, ...o }; tab = 'home'; mode = ''; menu = null; draw(); return my; };
    const named = (my, r) => { if (up !== my) { if (r.pdf) r.pdf.doc.destroy(); return; } Object.assign(my, r, { title: (r.title || my.title).slice(0, 60), step: 'name', tall: r.pdf ? r.pdf.tall.filter(Boolean).length : 0 }); draw(); };
    const take = async (f, got) => {                          // f: 이 기기에서 고른 파일 · got: 드라이브에서 고른 파일
      if (up && up.step === 'work') return; const wait = got && !got.token ? stock.link() : null, my = begin({ step: 'read', title: f ? f.name.replace(/\.[^.]+$/, '').slice(0, 60) : '드라이브에서 가져오기' });
      try { await wait; named(my, f ? await stock.read(f) : await stock.fetch(got, (say, far) => step(my, say, far))); } catch (e) { if (up !== my) return; console.warn('[읽기]', e); my.bad = e.say || (f ? '이 파일을 읽지 못했습니다.' : stock.say(e)); draw(); }
    };
    // 구글 창에서 번호만 오고 열쇠가 안 오면, 한 번 더 눌러 구글 허용 창을 띄운다
    const fromDrive = () => { const p = stock.pick(), my = begin({ step: 'pick', title: '내 드라이브에서 가져오기', halt: p.stop }); p.done.then(got => { if (up !== my) return; my.halt = null; if (got && !got.token && !stock.drive.on) { my.got = got; return draw(); } up = null; got ? take(null, got) : draw(); }, e => { if (up !== my) return; my.bad = stock.say(e); draw(); }); };
    const run = async (title, start) => {
      const my = { step: 'work', title, say: '', far: 0 }, p = start((say, far) => step(my, say, far), () => my.stop); up = my; mode = ''; menu = null; draw();
      try { const r = await p; await look(); up = null; if (r && r.id) { lesson = r.id; pics.delete(r.id); pics.delete(r.id + ' 크게'); } if (r && r.lost) bad = `자료는 넣었지만 드라이브에 보관하지 못했습니다. ${r.lost}`; } catch (e) { console.warn('[자료]', e); my.bad = stock.say(e); } draw();
    };
    const add = () => {
      const my = up, on = s => { const e = box.querySelector(s); return !!(e && e.checked); }, title = box.querySelector('#nm').value.trim() || my.title, split = on('#split'), keep = my.kind === 'ppt' || on('#safe'); if (my.kind !== 'ppt' && !my.from) localStorage.setItem(SAFE, keep ? '1' : '0');
      run(title, (say, ask) => stock.add({ file: my.file, kind: my.kind, pdf: my.pdf, from: my.from, title, split, safe: keep }, say, ask));
    };
    const bring = () => run(of(lesson).title, (say, ask) => stock.bring(of(lesson), whole && going.id === lesson ? d.open.room : null, say, ask));
    const crewed = async f => { try { if (f) await f(); team = await crew.look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } if (tab === 'crew') mode = ''; if (!up && !menu && !mode) draw(); };

    /* ───── 그리기와 누르기 ───── */
    let shown = '';
    const draw = () => {
      if (over) return; const was = box.querySelector('main'), at = up ? 'up' + up.step : tab === 'home' ? lesson : tab + (files ? files.path.length : ''), top = was && shown === at ? was.scrollTop : 0; shown = at; box.hidden = false;
      box.innerHTML = `${bar()}<main class="${up ? 'upping' : tab}">${up ? work() : { home, drive, crew: crewPage, out: outPage }[tab]()}</main>${up || tab !== 'home' ? '' : sheet()}`; bad = '';
      const q = s => box.querySelector(s), file = q('#file'), f = q('#add'), g = q('#send'), s = q('#menu'); q('main').scrollTop = top;
      box.querySelectorAll('[data-pic]').forEach(h => h.append(pic(h.dataset.pic, h.dataset.big)));
      if (s) { const r = s.getBoundingClientRect(); if (r.bottom > innerHeight - 12) s.style.top = Math.max(12, innerHeight - 12 - r.height) + 'px'; if (r.right > innerWidth - 12) s.style.left = innerWidth - 12 - r.width + 'px'; if (r.left < 12) s.style.left = '12px'; }
      if (file) file.onchange = () => { const x = file.files[0]; file.value = ''; if (x) take(x); };
      if (g) { g.onsubmit = e => { e.preventDefault(); add(); }; if (up.pdf) import('./pages.js').then(m => m.leaf(up.pdf.doc, 1, 900, up.cv)).then(cv => { const e = q('#first'); if (up && e) { up.cv = cv; cv.style.background = `rgb(${[...cv.getContext('2d').getImageData(3, cv.height >> 1, 1, 1).data].slice(0, 3)})`; e.append(cv); } }).catch(() => {}); }
      if (up) return; if (tab === 'home' && loaded !== lesson && has(of(lesson))) { loaded = lesson; ready(lesson); }
      if (!f) return; q('#nm').focus(); q('#nm').select();
      f.onsubmit = async e => {
        e.preventDefault(); const v = q('#nm').value.trim(), what = mode, key = menu; mode = ''; menu = null;
        if (what !== 'name' && d.classes.some(c => c.name === v && c.key !== key)) bad = '이미 있는 반입니다.'; else if (v) try { await (what === 'name' ? sh.nameDeck(lesson, v) : what === 'rename' ? sh.nameClass(key, v) : sh.addClass(v)); await look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } draw();
      };
    };
    const go = t => { tab = t; mode = ''; menu = null; draw(); };
    box.onclick = async e => {
      if (menu && !mode && !e.target.closest('#menu')) { menu = null; const s = box.querySelector('#menu'); if (s) s.remove(); if (!e.target.closest('[data-l],[data-a],[data-p]')) return; }      // 바깥을 누르면 창만 닫는다
      const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.closest('form')) return; const { a, l, c, m, p, f, u } = b.dataset, man = () => [...team.asks, ...team.all].find(x => x.uid === u), key = menu && menu.key;
      if (a === 'got') { const g = up.got; up = null; return take(null, g); }
      if (a === 'quit') { if (up.step === 'work' && !up.bad) { up.stop = true; b.disabled = true; b.textContent = '멈추는 중입니다'; } else { if (up.halt) up.halt(); if (up.step === 'name' && up.pdf) up.pdf.doc.destroy(); up = null; draw(); } return; }
      if (up && up.step === 'work' && !up.bad) return; if (up && up.step === 'name' && up.pdf) up.pdf.doc.destroy(); if (up && up.halt) up.halt(); up = null;      // 바꾸는 동안에는 다른 것을 누르지 못한다
      if (l) { lesson = l; go('home'); } else if (c) pick(room(c)); else if (f) show(files.list[+f]); else if (p) browse(files.path.slice(0, +p));
      else if (m != null) { const r = b.getBoundingClientRect(); menu = { key: m, x: r.right - 264, y: r.bottom + 6 }; mode = ''; draw(); }
      else if (a === 'home' || a === 'out') go(a); else if (a === 'crew') { go(a); crewed(); }
      else if (a === 'drive') { tab = a; mode = ''; menu = null; if (d.drive) browse(files && files.bad ? files.path : []); else draw(); }
      else if (a === 'link') { const wait = stock.link(); b.disabled = true; wait.then(look).then(() => { catchUp(true); if (tab === 'drive') browse([]); else draw(); }, x => { bad = stock.say(x); draw(); }); }
      else if (a === 'pick') fromDrive(); else if (a === 'add') { mode = a; menu = null; draw(); } else if (a === 'name') { mode = a; menu = null; draw(); } else if (a === 'rename') { mode = a; menu = key; draw(); }
      else if (a === 'new' || a === 'kill' || a === 'gone') { menu.ask = a; draw(); } else if (a === 'new!') pick(room(key), true);
      else if (a === 'shut') { mode = ''; menu = null; draw(); } else if (a === 'go') { if (going && !has(going)) { lesson = going.id; bring(); } else done({ ...d.open, dev }); }
      else if (a === 'bye') { last = null; draw(); } else if (a === 'last') stock.keep(last.lesson, last); else if (a === 'seen') see(last.lesson, last.key); else if (a === 'see') { menu = null; draw(); see(lesson, key); }
      else if (a === 'keep') { menu = null; stock.keep(lesson, room(key)); draw(); } else if (a === 'late') { for (const [x, y] of late(true)) stock.keep(x, y); draw(); }
      else if (a === 'bring') bring(); else if (a === 'safe') { const x = of(lesson); run(x.title, say => stock.safe(x, say)); } else if (a === 'script') { menu = null; draw(); script(lesson); }
      else if (a === 'admit') { b.disabled = true; crewed(() => crew.admit(man())); } else if (a === 'refuse') crewed(() => crew.refuse(u)); else if (a === 'oust') crewed(() => crew.drop(u)); else if (a === 'ask-out') { mode = u; draw(); } else if (a === 'leave') { b.disabled = true; logout(); }
      else if (a === 'kill!') { b.disabled = true; try { if (d.open && d.open.key === key) await sh.forget(d.open); await sh.dropClass(key); await look(); if (last && last.key === key) last = null; } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } menu = null; draw(); }
      else if (a === 'gone!') { b.disabled = true; const id = lesson; try { if (d.open && d.open.lesson === id) await sh.forget(d.open); await stock.remove(id); await look(); lesson = made[0].id; if (last && last.lesson === id) last = null; } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } menu = null; draw(); }
    };
    box.ondragover = e => e.preventDefault(); box.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) take(f); };      // 컴퓨터에서는 끌어다 놓아도 된다
    // 보관이 진행되면 글과 노란 선만 바꾸고, 끝나면 목록까지 새로 읽는다
    let seen = 0;
    stock.tell = async () => {
      const j = last && job(last.lesson, last.key), e = box.querySelector('#job .ended'), ok = [...stock.jobs.values()].filter(x => x.ok).length; if (ok !== seen) { seen = ok; await look().catch(() => {}); if (!over) catchUp(); } else if (e && j && !j.done && box.querySelector('#job #far')) { box.querySelector('#job #far').textContent = j.text; const i = box.querySelector('#job .wire i'); if (i) i.style.width = Math.round(j.far * 100) + '%'; return; }
      if (up || menu || mode || tab !== 'home') return; draw();
    };
    // 방금 끝낸 수업의 필기는 알아서 보관한다. 열쇠가 끝났어도 끝내기를 누를 때 띄운 구글 창을 기다린다
    if (last && last.c && d.drive && has(of(last.lesson))) stock.keep(last.lesson, last); catchUp();
    draw(); if (me.head) crewed();
  });
}
