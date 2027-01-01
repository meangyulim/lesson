// 수업 고르기: 왼쪽은 차시와 내 자료, 오른쪽은 고른 것의 쪽 그림과 반
import { esc } from './pair.js';
import { icon } from './icons.js';
import { isDeck } from './deck.js';
const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), PREP = { key: 'prep', name: '수업 준비' };
const SOON = 5400000;                                        // 1시간 반 안에 다시 열면 묻지 않고 잇는다
const SIDE = ['drive', 'crew', 'out'], SAFE = 'lesson:safe';  // 차시 대신 오른쪽에 펼치는 것 · 원본을 드라이브에 둘지 지난번에 고른 것

// 돌려주는 것: { lesson, key, name, dev, room·pair(이어서), fresh(새로 쓰기), n, close(먼저 끝낼 수업) }
export async function choose({ sh, lessons: made, memo, dev, auto, practice, script, shots, stock, crew, me, last, logout }) {
  let d, here, mode = '', bad = '', wide = '', drawn = '', up = null, team = null, whole = false; const look = async () => { [d, here] = await Promise.all([sh.look(), stock.here.all()]); };
  if (stock.job && stock.job.done) stock.job = null; await look(); stock.clean(d, here);
  const all = () => [...made, ...d.decks], of = id => all().find(l => l.id === id), has = l => !isDeck(l.id) || (here.get(l.id) || 0) >= l.count, going = d.open && of(d.open.lesson);
  let lesson = (going || last && of(last.lesson) || made[0]).id; const mine = memo.get(), box = document.getElementById('home');
  if (auto && going && has(going) && mine && mine.room === d.open.room && d.open.dev === dev && Date.now() - mine.t < SOON) return { ...d.open, dev };
  if (going && !has(going)) whole = await sh.sent(d.open.room, going.count);      // 다른 기기에서 열어 둔 수업의 자료는 그 수업에서 바로 받을 수 있다

  return new Promise(ok => {
    const done = s => { box.hidden = true; box.onclick = box.ondragover = box.ondrop = null; stock.tell = () => {}; box.innerHTML = ''; ok(s); };
    const item = x => `<button data-l="${esc(x.id)}" class="${x.id === lesson && !up && !SIDE.includes(mode) ? 'on' : ''}">${x.no ? `<small>${esc(x.no)}</small>` : ''}<span>${esc(x.title)}</span></button>`;
    const pick = (x, fresh) => { const o = d.open, w = (d.when[lesson] || {})[x.key]; if (o && !fresh && o.lesson === lesson && o.key === x.key) return done({ ...o, dev }); done({ lesson, key: x.key, name: x.name, dev, fresh, n: w && !fresh ? w.n : 0, close: o }); };
    const safe = (l, key) => { const w = (d.when[l] || {})[key], k = (d.kept[l] || {})[key]; return !!(w && k && k.t >= w.t); };      // 마지막으로 쓴 것까지 드라이브에 있는지
    const row = (x, w, prep) => {
      const has = w && w.c, open = wide === x.key, cut = mode === 'drop' && x.key !== 'prep', say = cut ? '누르면 이 반을 지웁니다' : x.key === 'prep' ? (has ? `${day(w.t)}에 준비한 글씨가 있습니다. 새로 여는 반에 그대로 나옵니다.` : '칠판 없이 혼자 열어 미리 써 봅니다. 여기 쓴 글씨는 새로 여는 반에 그대로 나옵니다.') : has ? `${day(w.t)}, ${w.n + 1}쪽까지${safe(lesson, x.key) ? ', 드라이브에 보관함' : ''}` : prep ? '준비한 글씨로 시작합니다' : '아직 열지 않음';
      return `<li class="${open ? 'open' : ''} ${cut ? 'cut' : ''}"><button class="line" data-c="${esc(x.key)}"><b>${esc(x.name)}</b><span>${say}</span>${icon(cut ? 'x' : 'right', 20)}</button>${open ? (mode === 'drop'
        ? `<div class="acts"><p>${esc(x.name)}을 목록에서 빼고, 이 반에 저장된 글씨를 모든 차시에서 지웁니다. 되돌릴 수 없습니다.</p><button data-a="kill" class="danger">지우기</button><button data-a="shut">그만두기</button></div>`
        : `<div class="acts"><button class="main" data-a="on">이어서 쓰기</button><button data-a="new">글씨를 지우고 새로 시작</button><button data-a="keep">필기를 드라이브에 보관</button></div>`) : ''}</li>`;
    };

    /* 오른쪽에 펼치는 것들 */
    const work = () => up.bad ? `<h2>${esc(up.title)}</h2><p class="bad">${esc(up.bad)}</p><div class="acts"><button data-a="quit" class="main">알겠습니다</button></div>`
      : up.step === 'read' ? `<h2>${esc(up.title)}</h2><p>파일을 읽는 중입니다.</p>`
      : up.step === 'name' ? `<h2>자료 넣기</h2><p>${up.kind === 'ppt' ? '구글 드라이브가 PDF로 바꿔 줍니다. 움직임은 빠지고 글꼴이 달라질 수 있습니다.' : `${up.pdf.tall.length}쪽입니다.`}</p>
        <form id="send"><input id="nm" maxlength="60" autocomplete="off" value="${esc(up.title)}" aria-label="자료 이름"><button class="main">넣기</button><button type="button" data-a="quit">그만두기</button></form>
        ${up.tall ? `<label class="flip"><span>세로 쪽은 위아래로 나누기<small>칠판에서 글씨가 두 배 가까이 커집니다. ${up.tall}쪽이 ${up.tall * 2}쪽이 됩니다.</small></span><input id="split" type="checkbox" role="switch" checked></label>` : ''}
        ${up.kind === 'ppt' ? '' : `<label class="flip"><span>원본을 내 구글 드라이브에 보관<small>다른 기기에서도 이 자료를 열 수 있습니다. 끄면 이 기기에만 있습니다.</small></span><input id="safe" type="checkbox" role="switch" ${localStorage.getItem(SAFE) === '0' ? '' : 'checked'}></label>`}
        ${d.drive ? '' : '<p>처음에는 구글 허용 창이 뜹니다. 이 사이트는 자기가 만든 파일만 볼 수 있고, 드라이브의 다른 파일은 보지 못합니다.</p>'}`
      : `<h2>${esc(up.title)}</h2><p id="far">${esc(up.say)}</p><div class="bar"><i style="width:${up.far * 100}%"></i></div><p>끝날 때까지 이 화면을 켜 두세요.</p><div class="acts"><button data-a="quit">그만두기</button></div>`;
    const side = {
      drive: () => `<header><h2>구글 드라이브</h2></header><p class="info">넣은 자료의 원본과 끝난 수업의 필기를 내 드라이브의 「수업 자료」 폴더에 보관합니다. 이 사이트는 자기가 만든 파일만 볼 수 있습니다. 그래서 폴더에 직접 넣은 파일은 여기에 나오지 않습니다. 왼쪽의 「PDF·PPT 넣기」로 넣어 주세요.</p>
        <div class="acts">${d.drive ? `${practice ? '' : `<a class="main" href="https://drive.google.com/drive/folders/${esc(d.drive)}" target="_blank" rel="noopener">드라이브에서 폴더 열기</a>`}` : '<button class="main" data-a="link">연결하기</button>'}</div>${bad ? `<p class="bad">${esc(bad)}</p>` : ''}`,
      crew: () => `<header><h2>선생님 관리</h2></header>${!team ? '<p class="info">불러오는 중입니다.</p>' : `<h3>사용 신청</h3>${team.asks.length ? `<ul>${team.asks.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${esc(x.mail)}</span><button class="main" data-a="admit" data-u="${esc(x.uid)}">허용</button><button data-a="refuse" data-u="${esc(x.uid)}">거절</button></li>`).join('')}</ul>` : '<p class="info">새 신청이 없습니다.</p>'}
        <h3>함께 쓰는 선생님</h3>${team.all.length ? `<ul>${team.all.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${wide === x.uid ? '이 선생님은 더 이상 사이트를 쓸 수 없습니다. 드라이브의 자료는 그대로 남습니다.' : esc(x.mail)}</span>${wide === x.uid ? `<button class="danger" data-a="oust" data-u="${esc(x.uid)}">빼기</button><button data-a="shut">그만두기</button>` : `<button data-a="ask-out" data-u="${esc(x.uid)}">빼기</button>`}</li>`).join('')}</ul>` : '<p class="info">아직 없습니다.</p>'}
        <p class="info">이 사이트 주소를 알려 주세요. 「선생님」을 누르고 구글로 로그인한 뒤 「신청하기」를 누르면 여기에 뜹니다. 서로의 자료와 필기는 볼 수 없습니다.</p>`}${bad ? `<p class="bad">${esc(bad)}</p>` : ''}`,
      out: () => { const only = d.decks.filter(x => !x.file && here.get(x.id)), busy = d.open && d.open.dev === dev;
        return `<header><h2>로그아웃</h2></header>${busy ? '<p class="info">열려 있는 수업이 있습니다. 수업을 먼저 끝내 주세요.</p><div class="acts"><button class="main" data-a="shut">알겠습니다</button></div>'
          : `<p class="info">이 기기에 있는 쪽 그림과 글씨 사본을 지우고 로그아웃합니다. 저장된 필기와 드라이브의 파일은 그대로 있습니다.</p>${only.length ? `<p class="bad">드라이브에 보관하지 않은 자료 ${only.length}개는 사라집니다: ${only.map(x => esc(x.title)).join(', ')}</p>` : ''}<div class="acts"><button class="${only.length ? 'danger' : 'main'}" data-a="leave">로그아웃</button><button data-a="shut">그만두기</button></div>`}`; }
    };
    const about = l => !isDeck(l.id) ? '' : `<p class="info">${l.count}쪽, ${day(l.t)}에 넣음. ${!has(l) ? '이 기기에는 아직 없습니다.' : l.file ? '원본은 드라이브의 「수업 자료」에 있습니다.' : '이 기기에만 있습니다.'} 선생님과 수업 중인 칠판에서만 보입니다.</p>${has(l) ? (l.file ? '' : '<div class="acts"><button data-a="safe">원본을 드라이브에 보관</button></div>')
      : l.file || whole && l.id === going.id ? '<div class="acts"><button class="main" data-a="bring">이 기기로 받기</button></div>' : '<p class="bad">자료를 넣은 기기에서 「원본을 드라이브에 보관」을 누르면 여기서도 받을 수 있습니다.</p>'}`;
    const under = l => !isDeck(l.id) ? '' : mode === 'name' ? `<form id="add"><input id="nm" maxlength="60" autocomplete="off" value="${esc(l.title)}" aria-label="자료 이름"><button class="main">바꾸기</button><button type="button" data-a="shut">그만두기</button></form>`
      : mode === 'gone' ? `<div class="acts gone"><p>「${esc(l.title)}」을 목록에서 빼고, 여기에 쓴 모든 반의 글씨와 대본을 지웁니다. 되돌릴 수 없습니다.${l.file ? ' 드라이브의 원본은 그대로 둡니다.' : ''}</p><button data-a="erase" class="danger">지우기</button><button data-a="shut">그만두기</button></div>`
      : '<div class="under"><button data-a="name">자료 이름 바꾸기</button><button data-a="gone">자료 지우기</button></div>';
    const job = () => { const j = stock.job, w = last && (d.when[last.lesson] || {})[last.key]; return j ? `<p class="${j.bad ? 'bad' : 'info'}">${esc(j.text)}</p>` : last && d.drive && last.key !== 'prep' && w && w.c && !safe(last.lesson, last.key) ? `<button class="going" data-a="last"><b>방금 끝낸 ${esc(last.name)} 필기</b><span>드라이브에 PDF로 보관하기</span>${icon('right', 20)}</button>` : ''; };
    const page = l => {
      const o = d.open, w = d.when[lesson] || {}, prep = w.prep && w.prep.c, can = has(l);
      return `${can ? `<div class="shots">${'<span class="hole"></span>'.repeat(3)}</div>` : ''}<header><h2>${esc(l.title)}</h2>${can ? '<button data-a="script">대본 쓰기</button>' : ''}</header>${about(l)}
        ${o ? `<button class="going" data-a="go"><b>${esc(o.name)} 수업이 열려 있습니다</b><span>${o.lesson === lesson ? '' : esc((of(o.lesson) || {}).title || '') + ', '}${o.dev === dev ? '이어서 하기' : '다른 기기에서 열었습니다. 이 기기에서 이어서 하기'}</span>${icon('right', 20)}</button>` : ''}
        ${can ? `<ul>${row(PREP, w.prep)}${d.classes.map(c => row(c, w[c.key], prep)).join('')}</ul>` : ''}${bad ? `<p class="bad">${esc(bad)}</p>` : ''}
        ${!can ? '' : mode === 'add' ? '<form id="add"><input id="nm" maxlength="20" autocomplete="off" placeholder="반 이름 (예: 3-2)" aria-label="반 이름"><button class="main">더하기</button><button type="button" data-a="shut">그만두기</button></form>'
          : `<div class="under"><button data-a="add">${icon('plus', 18)}반 더하기</button>${d.classes.length ? `<button data-a="drop">${mode === 'drop' ? '다 지웠습니다' : '반 지우기'}</button>` : ''}</div>`}${under(l)}`;
    };
    const draw = () => {
      const l = of(lesson), here1 = !up && !SIDE.includes(mode), pics = here1 && drawn === lesson && box.querySelector('.shots'), old = box.querySelector('main'), top = old ? old.scrollTop : 0; box.hidden = false;
      box.innerHTML = `<aside><h1>${esc(document.title)}</h1><h2>수업</h2>${made.map(item).join('')}<h2>내 자료</h2>${d.decks.map(item).join('')}<label class="up ${up ? 'off' : ''}">${icon('plus', 18)}PDF·PPT 넣기<input type="file" id="file" accept=".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" ${up ? 'disabled' : ''}></label>
        <div class="me"><p>${esc(me.name)} 선생님${practice ? '. 연습 모드라서 이 컴퓨터의 창끼리만 연결됩니다.' : ''}</p>${[['drive', d.drive ? '드라이브 연결됨' : '드라이브 연결'], ...(me.head ? [['crew', '선생님 관리' + (team && team.asks.length ? `<em>${team.asks.length}</em>` : '')]] : []), ['out', '로그아웃']].map(([a, t]) => `<button data-a="${a}" class="${mode === a && !up ? 'on' : ''}">${t}</button>`).join('')}</div></aside>
        <main>${up ? `<div class="send">${work()}</div>` : SIDE.includes(mode) ? side[mode]() : `<div id="job">${job()}</div>${page(l)}`}</main>`;
      const q = s => box.querySelector(s), file = q('#file'); if (file) file.onchange = () => { const f = file.files[0]; file.value = ''; if (f) take(f); };
      if (up) { drawn = ''; const g = q('#send'); if (g) { g.onsubmit = e => { e.preventDefault(); add(); }; q('#nm').select(); } return; }
      bad = ''; q('main').scrollTop = top; if (!here1) { drawn = ''; return; }
      if (pics) q('.shots').replaceWith(pics); else if (q('.shots')) shots(lesson, q('.shots')); drawn = q('.shots') ? lesson : '';      // 그림은 차시가 바뀔 때만 다시 그린다
      const f = q('#add'); if (!f) return; q('#nm').focus();
      f.onsubmit = async e => {
        e.preventDefault(); const v = q('#nm').value.trim(), was = mode; if (was === 'add' && d.classes.some(c => c.name === v)) bad = '이미 있는 반입니다.';
        else if (v) try { await (was === 'name' ? sh.nameDeck(lesson, v) : sh.addClass(v)); await look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } mode = ''; draw();
      };
    };

    /* 자료 넣기: 고르기 → 이름 → 바꾸기. 오래 걸리는 일(run)은 누른 그 순간에 시작해야 구글 창이 뜬다 */
    const take = async f => {
      if (up && up.step === 'work') return; const my = up = { step: 'read', title: f.name.replace(/\.[^.]+$/, '').slice(0, 60) }; mode = wide = ''; draw();
      try { const r = await stock.read(f); if (up !== my) { if (r.pdf) r.pdf.doc.destroy(); return; } Object.assign(my, r, { step: 'name', tall: r.pdf ? r.pdf.tall.filter(Boolean).length : 0 }); } catch (e) { if (up !== my) return; my.bad = e.say || '이 파일을 읽지 못했습니다.'; } draw();
    };
    const run = async (title, start) => {
      const my = { step: 'work', title, say: '', far: 0 }, p = start((say, far) => { my.say = say; my.far = far; const e = up === my && box.querySelector('#far'); if (e) { e.textContent = say; box.querySelector('.bar i').style.width = far * 100 + '%'; } }, () => my.stop);
      up = my; mode = wide = ''; draw();
      try { const r = await p; await look(); up = null; if (r && r.id) lesson = r.id; if (r && r.lost) bad = `자료는 넣었지만 드라이브에 보관하지 못했습니다. ${r.lost}`; } catch (e) { console.warn('[자료]', e); my.bad = stock.say(e); } draw();
    };
    const add = () => {
      const my = up, on = s => { const e = box.querySelector(s); return !!(e && e.checked); }, title = box.querySelector('#nm').value.trim() || my.title, split = on('#split'), keep = my.kind === 'ppt' || on('#safe'); if (my.kind !== 'ppt') localStorage.setItem(SAFE, keep ? '1' : '0');
      run(title, (say, ask) => stock.add({ file: my.file, kind: my.kind, pdf: my.pdf, title, split, safe: keep }, say, ask));
    };
    const bring = () => run(of(lesson).title, (say, ask) => stock.bring(of(lesson), whole && going.id === lesson ? d.open.room : null, say, ask));
    const crewed = async f => { try { if (f) await f(); team = await crew.look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } wide = ''; if (!up && (mode === 'crew' || !mode)) draw(); };

    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.closest('form')) return; const { a, l, c, u } = b.dataset, x = k => k === 'prep' ? PREP : d.classes.find(x => x.key === k), man = () => [...team.asks, ...team.all].find(x => x.uid === u);
      if (a === 'quit') { if (up.step === 'work' && !up.bad) { up.stop = true; b.disabled = true; b.textContent = '멈추는 중입니다'; } else { if (up.step === 'name' && up.pdf) up.pdf.doc.destroy(); up = null; draw(); } return; }
      if (up && up.step === 'work' && !up.bad) return; if (up && up.step === 'name' && up.pdf) up.pdf.doc.destroy(); up = null;      // 바꾸는 동안에는 다른 것을 누르지 못한다
      if (l) { lesson = l; wide = mode = ''; draw(); }
      else if (c) { const w = (d.when[lesson] || {})[c], o = d.open; if (mode === 'drop') { if (c !== 'prep') { wide = wide === c ? '' : c; draw(); } } else if (w && w.c && !(o && o.lesson === lesson && o.key === c)) { wide = wide === c ? '' : c; draw(); } else pick(x(c)); }
      else if (a === 'on' || a === 'new') pick(x(wide), a === 'new');
      else if (a === 'go') { if (going && !has(going)) { lesson = going.id; bring(); } else done({ ...d.open, dev }); }
      else if (a === 'keep') { stock.keep(lesson, x(wide)); wide = ''; draw(); } else if (a === 'last') stock.keep(last.lesson, last);
      else if (a === 'bring') bring(); else if (a === 'safe') { const l = of(lesson); run(l.title, say => stock.safe(l, say)); }
      else if (a === 'link') stock.link().then(look).catch(e => { bad = stock.say(e); }).then(draw);
      else if (a === 'crew') { mode = mode === a ? '' : a; wide = ''; draw(); crewed(); }
      else if (a === 'admit') { b.disabled = true; crewed(() => crew.admit(man())); } else if (a === 'refuse') crewed(() => crew.refuse(u)); else if (a === 'oust') crewed(() => crew.drop(u)); else if (a === 'ask-out') { wide = u; draw(); }
      else if (a === 'leave') { b.disabled = true; logout(); }
      else if (['add', 'drop', 'name', 'gone', 'drive', 'out'].includes(a)) { mode = mode === a ? '' : a; wide = ''; draw(); } else if (a === 'shut') { if (mode !== 'drop' && mode !== 'crew') mode = ''; wide = ''; draw(); }
      else if (a === 'kill') { const k = wide; wide = ''; try { if (d.open && d.open.key === k) await sh.forget(d.open); await sh.dropClass(k); await look(); } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } if (!d.classes.length) mode = ''; draw(); }
      else if (a === 'erase') { b.disabled = true; const id = lesson; mode = ''; try { if (d.open && d.open.lesson === id) await sh.forget(d.open); await stock.remove(id); await look(); lesson = made[0].id; } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } draw(); }
      else if (a === 'script') script(lesson);
    };
    box.ondragover = e => e.preventDefault(); box.ondrop = e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) take(f); };      // 컴퓨터에서는 끌어다 놓아도 된다
    stock.tell = async () => { const e = box.querySelector('#job'); if (e) e.innerHTML = job(); if (stock.job && stock.job.ok && !up && !mode) { await look(); if (!up && !mode) draw(); } };
    if (last && last.key !== 'prep' && d.drive && stock.drive.on && ((d.when[last.lesson] || {})[last.key] || {}).c && !safe(last.lesson, last.key)) stock.keep(last.lesson, last);      // 방금 끝낸 수업의 필기는 구글 창을 띄우지 않아도 될 때 알아서 보관한다
    draw(); if (me.head) crewed();
  });
}
