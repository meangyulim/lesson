// 수업 고르기. 첫 화면에는 과목마다 수업 서류철이 놓이고, 수업을 누르면 그 안의 자료와 반 목록이 나온다.
// 파일 넣기는 put.js, 드라이브에 둔 것 보기와 선생님 관리도 여기서 연다.
import { esc } from './pair.js';
import { icon } from './icons.js';
import { view, hand } from './view.js';
import { adder, dropped, sort } from './put.js';
import { back, sum, lay, load, listed } from './parts.js';
import { match } from './talk.js';
const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), PREP = { key: 'prep', name: '수업 준비' }, LAST = 'lesson:subject';
const art = (n, alt = '') => `<img src="app/art/${n}.webp" alt="${alt}">`, SOON = 5400000, MONTH = 30 * 86400000;      // 1시간 반 안에 다시 열면 묻지 않고 잇는다
const ROLE = { board: ['칠판에 띄울 것', '이 순서대로 넘어갑니다'], me: ['나만 볼 것', '아이패드에만 나오고 칠판에는 나오지 않습니다'], pupil: ['학생에게 줄 것', '내려받아 인쇄하거나 보냅니다'] };

// last: 방금 끝낸 수업 { lesson 수업, key, name, c 쓴 획 수 } · ready(수업): 미리 받아 두기 · script(수업): 대본 쓰기
// 돌려주는 것: { lesson, key, name, dev, room·pair(이어서), fresh(새로 쓰기), n 수업의 몇째 쪽, close(먼저 끝낼 수업) }
export async function choose({ sh, memo, dev, auto, practice, script, ready, stock, crew, me, last, logout }) {
  let d, here, tab = 'home', cur = '', subj = localStorage.getItem(LAST), mode = '', menu = null, bad = '', team = null, whole = null, files = null, loaded = '', row = Promise.resolve();
  const look = async () => { [d, here] = await Promise.all([sh.look(), stock.here.all()]); };
  for (const [k, j] of stock.jobs) if (j.done) stock.jobs.delete(k); await look(); stock.clean(d, here);
  const of = id => d.sets.find(s => s.id === id), has = x => !x.count || x.kind === 'made' || (here.get(x.id) || 0) >= x.count, lack = l => l.filter(x => !has(x)), going = d.open && of(d.open.lesson), mine = memo.get(), box = document.getElementById('home');
  if (last) { if (of(last.lesson)) { tab = 'set'; cur = last.lesson; } else last = null; }
  if (auto && going && !lack(going.board).length && mine && mine.room === d.open.room && d.open.dev === dev && Date.now() - mine.t < SOON) return { ...d.open, dev };
  if (going && lack(going.board).length) { const m = await sh.meta(d.open.room).catch(() => null), l = m && lay(listed(m)); if (l && await sh.sent(d.open.room, l.reduce((a, p) => a + load(p), 0))) whole = l; }      // 다른 기기에서 열어 둔 수업의 자료는 그 수업에서 바로 받을 수 있다

  return new Promise(ok => {
    let over = false; const pics = new Map(), urls = [], wrote = (s, key) => (d.when[s] || {})[key] || {}, room = key => key === 'prep' ? PREP : d.classes.find(x => x.key === key), job = (s, key) => stock.jobs.get(s + '/' + key);
    const done = s => { over = true; box.hidden = true; box.onclick = box.ondragover = box.ondrop = null; stock.tell = () => {}; box.innerHTML = ''; urls.forEach(u => URL.revokeObjectURL(u)); ok(s); };
    const pick = (s, x, fresh) => { const o = d.open; if (o && !fresh && o.lesson === s.id && o.key === x.key) return done({ ...o, dev }); done({ lesson: s.id, key: x.key, name: x.name, dev, fresh, n: fresh ? 0 : back(s.board, wrote(s.id, x.key), s.id), close: o }); };
    const safe = (s, key) => { const w = wrote(s, key), k = (d.kept[s] || {})[key]; return !!(w.c && k && k.t >= w.t); };      // 마지막으로 쓴 것까지 드라이브에 있는지
    // 드라이브에 아직 못 간 필기. 이미 맡긴 것은 빼고, again이면 보내지 못한 것도 넣는다
    const late = again => !d.drive ? [] : d.sets.filter(s => !lack(s.board).length).flatMap(s => Object.entries(d.when[s.id] || {}).filter(([k, w]) => { const j = job(s.id, k); return w && w.c && room(k) && !safe(s.id, k) && (!j || again && j.bad) && !(d.open && d.open.lesson === s.id && d.open.key === k); }).map(([k]) => [s.id, room(k)]));
    const catchUp = again => { if (stock.drive.on) for (const [x, y] of late(again)) stock.keep(x, y); };      // 구글 창을 새로 띄우지 않아도 되면 밀린 것까지 보관한다
    const subjects = () => [...new Set(d.sets.map(s => s.subject))].sort((a, b) => !a - !b || a.localeCompare(b, 'ko')), chosen = () => { const l = subjects(); if (l.includes(subj)) return subj; const t = s => Math.max(0, ...s.items.map(x => x.t || 0), ...Object.values(d.when[s.id] || {}).map(w => w.t || 0)), s = [...d.sets].sort((a, b) => t(b) - t(a))[0]; return s ? s.subject : ''; };      // 고른 적이 없으면 가장 나중에 쓴 수업의 과목
    // 이 수업에 보일 반: 과목이 같은 반, 과목을 정하지 않은 반, 이미 이 수업을 한 반
    const rooms = s => d.classes.filter(c => !c.of || c.of === s.subject || wrote(s.id, c.key).t);

    /* 대본: 「나만 볼 것」의 PDF를 슬라이드마다 나누고 칠판에 띄울 것과 짝을 짓는다. 아직 읽지 않은 것은 구글 창 없이 읽을 수 있으면 여기서 조용히 읽는다 */
    const ties = new Map(), text = x => ['pdf', 'ppt', 'slide'].includes(x.kind) && x.role !== 'pupil', unread = s => s.items.some(x => x.role === 'me' && text(x)) ? s.items.filter(x => text(x) && x.read == null) : [];
    const tie = async s => {
      const key = JSON.stringify(s.items.map(x => [x.id, x.role, x.read, x.t])); if ((ties.get(s.id) || {}).key === key) return; ties.set(s.id, { key }); let fresh = false;
      for (const x of unread(s)) if (!over && (x.file ? stock.drive.on : await stock.own(x))) try { await stock.study(x); fresh = true; } catch (e) { console.warn('[대본]', e); } if (over) return; if (fresh) { await look().catch(() => {}); return calm(); }
      const me = s.items.filter(x => x.role === 'me' && x.read), read = me.length ? await sh.reads([...s.board, ...me]) : new Map(); ties.set(s.id, { key, on: new Set([...match(s.items, id => read.get(id)).values()].map(m => m.id)) }); calm();
    };
    const calm = () => { if (!over && tab === 'set' && !menu && !mode && !put.on) draw(); }, told = (s, x) => { const { on } = ties.get(s.id) || {}; return x.role !== 'me' || !x.count || !on || text(x) && x.read == null ? '' : on.has(x.id) ? '수업 중에 쪽마다 나옵니다' : '수업 중에는 「⋯」에서 봅니다'; };

    /* 그림: 한 번 만든 것을 계속 써서 다시 그려도 깜빡이지 않는다 */
    const pic = id => {
      if (pics.has(id)) return pics.get(id); const e = new Image(), x = d.sets.flatMap(s => s.items).find(x => x.id === id); e.alt = ''; e.draggable = false; pics.set(id, e); const none = () => { e.src = 'app/art/paper.webp'; e.className = 'none'; };
      if (x && x.kind === 'made') e.src = `lessons/${id}/cover.webp`; else if (!x || !x.count) none(); else { if (x.light) e.style.background = '#fff'; row = row.then(() => stock.face(id)).then(b => { if (!b) return none(); const u = URL.createObjectURL(b); urls.push(u); e.src = u; }, none); }
      return e;
    };

    /* ───── 위쪽 차례 ───── */
    const bar = () => `<header class="bar"><h1><img src="app/logo.png" alt=""><span>${esc(document.title)}</span></h1><nav>${[['home', '수업'], ...(me.head ? [['crew', '선생님 관리' + (team && team.asks.length ? `<em>${team.asks.length}</em>` : '')]] : [])].map(([a, t]) => { const on = a === 'home' ? !['crew', 'out'].includes(tab) : tab === a; return `<button data-a="${a}" class="${on ? 'on' : ''}"><span class="hue ${on ? 'on' : ''}">${t}</span></button>`; }).join('')}</nav>
      <div class="me"><span>${esc(me.name)} 선생님${practice ? ' (연습 모드)' : ''}</span><button data-a="out">로그아웃</button></div></header>`;

    /* ───── 알림: 열어 둔 수업, 방금 끝낸 수업, 밀린 필기, 지난번에 하던 수업 ───── */
    const ended = () => {
      if (!last) {
        const l = late(true), j = l.map(([x, y]) => job(x, y.key)).find(Boolean); if (l.length && (j || !stock.drive.on)) return `<div class="late"><p>드라이브에 아직 보내지 않은 필기가 ${l.length}개 있습니다.${j ? ' ' + esc(j.text) : ''}</p><button class="main" data-a="late">지금 보관하기</button></div>`;
        const r = tab === 'home' && !d.open && recent(); return r ? `<div class="late"><p><b>${esc(r.c.name)}, ${esc(r.s.title)}</b>${day(r.w.t)}에 ${r.n + 1}쪽까지 했습니다.</p><button class="main" data-a="again">이어서 하기</button></div>` : '';
      }
      const s = of(last.lesson), j = job(last.lesson, last.key), name = esc(last.name), [face, say, act] = !last.c ? ['rest', '쓴 글씨가 없어서 따로 남길 것이 없습니다.', '']
        : !d.drive ? ['yay', '쓴 글씨는 모두 저장했습니다. 구글 드라이브를 연결해 두면 수업이 끝날 때마다 필기가 PDF로도 남습니다.', '<button class="main" data-a="link">드라이브 연결하기</button>']
        : !j || j.bad ? ['lost', `쓴 글씨는 저장했습니다. 드라이브에는 아직 보내지 못했습니다. ${esc(j ? j.text : '')}`, '<button class="main" data-a="last">다시 보관하기</button>']
        : j.ok ? ['yay', `쓴 글씨를 저장했고, PDF는 드라이브의 「${s.subject ? esc(s.subject) + ' → ' : ''}${esc(s.title)} → <span class="nb">필기」</span>에 보관했습니다.`, '<button class="main" data-a="seen">PDF 보기</button>'] : ['yay', `쓴 글씨는 저장했습니다. <span id="far">${esc(j.text)}</span>`, ''];
      return `<div class="ended" data-face="${face}">${art('chalk-' + face)}<div><h2>${last.key === 'prep' ? '수업 준비를 마쳤습니다' : `${name} 수업을 마쳤습니다`}</h2><p>${say}</p></div><div class="acts">${act}</div><button data-a="bye" aria-label="알림 닫기">${icon('x', 22)}</button>${last.c && d.drive && j && !j.done ? `<div class="wire"><i style="width:${Math.round(j.far * 100)}%"></i></div>` : ''}</div>`;
    };
    const recent = () => {                                   // 한 달 안에 하다 만 수업 가운데 가장 나중 것
      let r = null; for (const s of d.sets) for (const c of d.classes) { const w = wrote(s.id, c.key); if (w.t && Date.now() - w.t < MONTH && (!r || w.t > r.w.t)) r = { s, c, w, n: back(s.board, w, s.id) }; }
      return r && !lack(r.s.board).length && r.n < sum(r.s.board) - 1 ? r : null;
    };
    const top = () => { const o = d.open, s = o && of(o.lesson); return `<div id="job">${ended()}</div>${o ? `<button class="going main" data-a="go"><b>${esc(o.name)} 수업이 열려 있습니다</b><span>${s && s.id !== cur ? esc(s.title) + ', ' : ''}${o.dev === dev ? '이어서 하기' : '다른 기기에서 열었습니다. 이 기기에서 이어서 하기'}</span>${icon('right', 24)}</button>` : ''}`; };

    /* ───── 첫 화면: 과목마다 수업 서류철 ───── */
    const name = t => esc(t).replace(/^[\d][\d.-]*(?=\s)/, '<span class="no">$&</span>');
    const folder = s => {
      const how = rooms(s).map(c => [c, wrote(s.id, c.key)]).filter(([, w]) => w.t).map(([c, w]) => { const n = back(s.board, w, s.id) + 1; return `<span class="nb">${esc(c.name)} ${n >= sum(s.board) ? '끝' : n + '쪽'}</span>`; });
      return `<button class="pack" data-s="${esc(s.id)}">${art(s.items.length ? 'folder-full' : 'folder')}<b>${name(s.title)}</b><small>${s.made ? '예시' : s.items.length ? `자료 ${s.items.length}개` : '비어 있음'}</small>${how.length ? `<small>${how.join(', ')}</small>` : ''}</button>`;
    };
    const home = () => { const on = chosen(), l = subjects();
      return `${top()}<header class="top"><h2>수업</h2><span class="gap"></span><button class="main" data-a="make">${icon('plus', 20)}새 수업</button></header>
        ${l.length > 1 ? `<div class="subj">${l.map(n => `<button data-j="${esc(n)}" class="hue ${n === on ? 'on' : ''}">${esc(n || '과목 없음')}</button>`).join('')}</div>` : ''}${bad ? `<p class="bad">${esc(bad)}</p>` : ''}
        ${d.sets.length ? `<div class="sets">${d.sets.filter(s => s.subject === on).map(folder).join('')}</div>${d.sets.every(s => s.made) ? '<p class="info foot">「새 수업」을 누르고 그 차시에 쓸 HTML, PPT, PDF, 대본, 활동지를 한꺼번에 골라 보세요. 수업마다 서류철이 하나씩 생깁니다.</p>' : ''}` : `<div class="lack">${art('chalk-carry')}<p>아직 수업이 없습니다. 「새 수업」을 누르고 이름을 적은 뒤, 그 수업에 쓸 파일을 넣어 주세요.</p></div>`}
        <footer class="low"><button data-a="drive">${d.drive ? '드라이브에 보관한 파일 보기' : '구글 드라이브 연결하기'}</button>${d.hidden.length ? '<button data-a="unhide">숨긴 예시 다시 보이기</button>' : ''}</footer>`; };

    /* ───── 수업 하나: 왼쪽은 자료, 오른쪽은 반 ───── */
    const form = (name, v, go, max) => `<form id="add" class="room edit"><input id="nm" maxlength="${max}" autocomplete="off" value="${esc(v)}" placeholder="${name}" aria-label="${name}"><button class="main">${go}</button><button type="button" class="wax" data-a="shut">취소</button></form>`;
    const about = x => [x.kind === 'made' ? `예시 장면 ${x.count}개` : sort(x.kind, x.name), x.kind !== 'made' && x.count ? `${x.count}쪽` : '', told(of(cur), x), !has(x) ? '이 기기에 없음' : x.kind !== 'made' && !x.file ? '이 기기에만 있음' : ''].filter(Boolean).join(', ');
    const item = (x, i) => mode === 'name' && menu && menu.key === x.id ? form('자료 이름', x.title, '바꾸기', 60)
      : `<div class="mat ${has(x) ? '' : 'far'}"><button class="see" data-o="${esc(x.id)}">${x.role === 'board' ? `<i>${i + 1}</i>` : ''}<span class="face" data-pic="${esc(x.id)}"></span><span class="what"><b>${esc(x.title)}</b><small>${about(x)}</small></span></button><button class="dots" data-m="${esc(x.id)}" data-k="mat" aria-label="${esc(x.title)} 더 보기">${icon('more', 24)}</button></div>`;
    const tile = (s, x) => {
      const w = wrote(s.id, x.key), j = job(s.id, x.key), prep = x.key === 'prep', on = d.open && d.open.lesson === s.id && d.open.key === x.key, n = back(s.board, w, s.id) + 1; if (mode === 'rename' && menu && menu.key === x.key) return form('반 이름', x.name, '바꾸기', 20);
      const say = on ? '지금 열려 있음' : j && !j.done ? '드라이브에 보관하는 중' : prep ? (w.c ? `${day(w.t)}에 준비함` : '혼자 열어 미리 써 보기') : w.t ? `${day(w.t)}, ${n >= sum(s.board) ? '끝까지' : `${n}쪽까지`}` : wrote(s.id, 'prep').c ? '준비한 글씨로 시작' : '아직 안 함', k = safe(s.id, x.key);
      return `<div class="room ${on ? 'on' : ''} ${k ? 'has' : ''}"><button class="line" data-c="${esc(x.key)}"><b>${prep ? '준비' : esc(x.name)}</b><span>${say}</span></button>${k ? `<button class="kept" data-see="${esc(x.key)}" aria-label="${esc(x.name)} 필기 PDF 보기">${art('folder')}필기</button>` : ''}${w.t || !prep ? `<button class="dots" data-m="${esc(x.key)}" data-k="room" aria-label="${esc(x.name)} 더 보기">${icon('more', 24)}</button>` : ''}</div>`;
    };
    const pick1 = () => stock.pick ? '<button class="wax" data-a="pick">내 드라이브에서 가져오기</button>' : '';
    const choose1 = t => `<label class="up main">${icon('plus', 20)}${t}<input type="file" id="file" multiple></label>`;
    const inside = () => {
      const s = of(cur), miss = lack(s.items), block = lack(s.board), lost = miss.filter(x => !x.file && !(whole && going.id === s.id)), part = k => s.items.filter(x => x.role === k);
      const mats = Object.keys(ROLE).map(k => { const l = part(k); return !l.length && (k !== 'board' || !s.items.length) ? '' : `<section class="sec"><h3>${ROLE[k][0]}<small>${l.length ? ROLE[k][1] : ''}</small></h3>${l.map(item).join('') || '<p class="info">아직 없습니다. 자료의 「⋯」에서 자리를 옮길 수 있습니다.</p>'}${k === 'me' && unread(s).length ? '<p class="info">대본을 아직 쪽마다 나누지 않았습니다.</p><button class="wax" data-a="study">지금 나누기</button>' : ''}</section>`; }).join('');
      const runs = block.length ? `<div class="lack"><p>${block.length === 1 ? `「${esc(block[0].title)}」이` : `자료 ${block.length}개가`} 이 기기에 없습니다.</p>${miss.length > lost.length ? '<button class="main" data-a="bring">이 기기로 받기</button>' : ''}${lost.length ? `<p class="bad">${lost.map(x => `「${esc(x.title)}」`).join(', ')}은 넣은 기기에만 있습니다. 그 기기에서 「원본을 드라이브에 보관」을 누르면 여기서도 받을 수 있습니다.</p>` : ''}</div>`
        : !s.board.length ? '<div class="lack"><p>칠판에 띄울 것을 넣으면 반을 골라 시작할 수 있습니다.</p></div>'
        : `<div class="rooms">${[PREP, ...rooms(s)].map(x => tile(s, x)).join('')}${mode === 'add' ? form('반 이름 (예: 3-2)', '', '더하기', 20) : `<button class="plus" data-a="add">${icon('plus', 20)}반 더하기</button>${rooms(s).length ? '' : '<p class="info">수업하는 반을 더해 두면 진도와 글씨가 반마다 따로 남습니다.</p>'}`}</div>`;
      return `${top()}<nav class="path"><button data-a="home">${icon('left', 18)}${esc(s.subject || '수업')}</button></nav>
        <header class="top title"><div><h2>${name(s.title)}</h2><button class="dots" data-m="${esc(s.id)}" data-k="set" aria-label="이 수업 더 보기">${icon('more', 24)}</button></div><div class="acts">${s.dir && !practice ? `<a class="wax" href="https://drive.google.com/drive/folders/${esc(s.dir)}" target="_blank" rel="noopener">구글 드라이브에서 열기</a>` : ''}${s.items.length ? pick1() + choose1('파일 넣기') : ''}</div></header>${bad ? `<p class="bad">${esc(bad)}</p>` : ''}
        ${s.items.length ? `<div class="pair"><div>${mats}</div><div class="runs"><h3>반별로 수업하기</h3>${runs}</div></div>` : `<div class="intro">${art('chalk-carry')}<div><h2>이 수업에 쓸 파일을 넣어 주세요</h2><p>HTML, PPT, PDF, 한글 파일을 한꺼번에 고를 수 있습니다. 칠판에 띄울 것, 나만 볼 대본, 학생에게 줄 활동지로 나누어 담습니다.</p><div class="acts">${choose1('파일 고르기')}${pick1()}</div></div></div>`}`;
    };

    /* 「⋯」을 누르면 열리는 창. 지우는 일은 한 번 더 묻는다 */
    const sheet = () => {
      if (!menu || mode) return ''; const { kind, key, ask, x, y } = menu, s = of(cur), at = `<div id="menu" class="sheet" style="left:${x}px;top:${y}px">`, c = kind === 'room' && room(key), m = kind === 'mat' && s.items.find(x => x.id === key), w = c ? wrote(s.id, key) : {}, k = c && (d.kept[s.id] || {})[key], mate = m ? s.items.filter(x => x.role === m.role) : [], i = mate.indexOf(m);
      const q = { new: () => [`「${esc(c.name)}」의 글씨를 지우고 새로 시작할까요?`, `이 수업에서 쓴 글씨 ${w.c}획이 지워집니다. 되돌릴 수 없습니다.${k ? ' 드라이브에 보관한 PDF는 그대로 있습니다.' : ''}`, '지우고 시작'],
        kill: () => [`「${esc(c.name)}」 반을 지울까요?`, '이 반에 쓴 글씨가 모든 수업에서 지워집니다. 되돌릴 수 없습니다. 드라이브에 보관한 PDF는 그대로 있습니다.', '지우기'],
        gone: () => m.kind === 'made' ? ['예시 장면을 뺄까요?', '이 장면에 쓴 글씨가 지워집니다. 장면은 첫 화면의 「숨긴 예시 다시 보이기」로 되살릴 수 있습니다.', '빼기'] : [`「${esc(m.title)}」을 지울까요?`, `${m.role === 'me' ? m.read > 0 ? '쪽마다 나눠 둔 대본도 지워집니다. ' : '' : m.count ? '여기에 쓴 모든 반의 글씨와 대본도 지워집니다. ' : ''}되돌릴 수 없습니다.${m.file ? ' 드라이브의 원본은 그대로 있습니다.' : ''}`, '지우기'],
        move: () => [`「${esc(m.title)}」을 옮길까요?`, '쪽마다 나눠 둔 대본이 지워집니다. 사이트에서 고친 글도 함께 지워집니다. 파일은 그대로 있습니다.', '옮기기'],
        reread: () => [`「${esc(m.title)}」을 다시 읽을까요?`, '사이트에서 고친 대본은 지워지고, 파일에 적힌 대로 바뀝니다.', '다시 읽기'],
        drop: () => s.made && s.items.length === 1 ? ['이 예시를 숨길까요?', '예시에 쓴 글씨가 지워집니다. 예시는 첫 화면 아래에서 다시 보이게 할 수 있습니다.', '숨기기'] : [`「${esc(s.title)}」 수업을 지울까요?`, `자료 ${s.items.length}개와 모든 반의 글씨, 대본이 함께 지워집니다. 되돌릴 수 없습니다. 드라이브에 보관한 파일은 그대로 있습니다.`, '지우기'] }[ask];
      if (q) { const [a, b, go] = q(); return `${at}<h3>${a}</h3><p>${b}</p><div class="acts"><button class="danger wax" data-a="${ask}!">${go}</button><button class="wax" data-a="shut">그만두기</button></div></div>`; }
      const list = c ? [k && ['see', '필기 PDF 보기'], w.c && !safe(s.id, key) && ['keep', '필기를 드라이브에 보관'], w.c && ['new', '글씨를 지우고 새로 시작'], key !== 'prep' && ['rename', '반 이름 바꾸기'], key !== 'prep' && ['kill', '반 지우기']]
        : m ? [m.count && has(m) && m.kind !== 'made' && ['show', '보기'], m.role === 'me' && m.read > 0 && ['reread', '대본 다시 읽기'], i > 0 && ['up', '앞으로 옮기기'], i < mate.length - 1 && ['down', '뒤로 옮기기'], ...(m.kind === 'made' ? [] : Object.keys(ROLE).filter(r => r !== m.role && (r !== 'board' || m.count)).map(r => ['to-' + r, `「${ROLE[r][0]}」으로 옮기기`])), m.kind !== 'made' && ['name', '이름 바꾸기'], m.kind !== 'made' && ['give', '원본 내려받기'], m.kind !== 'made' && !m.file && ['safe', '원본을 드라이브에 보관'], ['gone', m.kind === 'made' ? '빼기' : '지우기']]
        : [['edit', '이름과 과목 바꾸기'], s.board.length && !lack(s.board).length && ['script', '대본 쓰기'], ['drop', s.made && s.items.length === 1 ? '예시 숨기기' : '수업 지우기']];
      return `${at}${list.filter(Boolean).map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('')}</div>`;
    };

    /* ───── 드라이브에 보관한 파일 ───── */
    const SIZE = n => n > 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB', owner = f => { const s = f.deck && d.sets.find(s => s.items.some(x => x.id === f.deck)); return s || null; };
    const drive = () => {
      const up1 = `<nav class="path"><button data-a="home">${icon('left', 18)}수업</button></nav>`;
      if (!d.drive) return `${up1}<div class="intro">${art('chalk-carry')}<div><h2>구글 드라이브를 연결하면</h2><ul><li>수업이 끝날 때마다 필기가 PDF로 드라이브에 저절로 보관됩니다.</li><li>넣은 파일의 원본도 수업 폴더에 보관되어 다른 기기에서 열 수 있습니다.</li><li>PPT를 바로 넣을 수 있습니다.</li></ul><p>이 사이트는 자기가 만든 파일과 선생님이 골라 준 파일만 볼 수 있습니다.</p><button class="main" data-a="link">연결하기</button>${bad ? `<p class="bad">${esc(bad)}</p>` : ''}</div></div>`;
      const path = files ? files.path : [], names = ['수업 자료', ...path.map(x => x.name)], where = path.length ? path.at(-1).id : d.drive;
      const entry = (f, i) => { const own = owner(f), x = own && own.items.find(x => x.id === f.deck); return `<button class="file" data-f="${i}">${x && x.count && has(x) ? `<span class="face" data-pic="${esc(x.id)}"></span>` : art(f.kind === 'dir' ? 'folder-full' : 'paper')}<b>${esc(f.name)}</b><small>${f.kind === 'dir' ? '폴더' : `${f.t ? day(f.t) + ', ' : ''}${SIZE(f.size)}`}</small></button>`; };
      return `${up1}<header class="top"><h2>드라이브에 보관한 파일</h2><span class="gap"></span>${practice ? '' : `<a class="wax" href="https://drive.google.com/drive/folders/${esc(where)}" target="_blank" rel="noopener">구글 드라이브에서 열기</a>`}</header>
        <nav class="path in">${names.map((n, i) => i < names.length - 1 ? `<button data-p="${i}">${esc(n)}</button>${icon('right', 18)}` : `<b>${esc(n)}</b>`).join('')}</nav>
        ${!files || !files.list && !files.bad ? '<p class="info">불러오는 중입니다.</p>' : files.bad ? `<div class="lack"><p class="bad">${esc(files.bad)}</p><button class="main" data-a="drive">다시 열기</button></div>` : files.list.length ? `<div class="files">${files.list.map(entry).join('')}</div>` : `<div class="lack">${art('folder')}<p>아직 비어 있습니다.</p></div>`}
        <p class="info foot">이음판이 만든 폴더와 파일이 보입니다. 드라이브에 직접 넣어 둔 파일은 구글이 보여 주지 않습니다. 수업의 「파일 넣기」로 넣으면 여기에도 보관됩니다.</p>`;
    };
    const browse = async path => {
      const my = files = { path, list: null, bad: '' }, wait = stock.drive.on ? null : stock.link(); draw();      // 구글 창이 필요하면 지금 띄운다
      try { await wait; const list = await stock.drive.list(path.length ? path.at(-1).id : await stock.drive.root()); if (files !== my) return; my.list = list; if (wait) catchUp(true); } catch (e) { if (files !== my) return; my.bad = stock.say(e); }
      if (tab === 'drive' && !put.on) draw();
    };
    const show = f => {                                       // 폴더는 들어가고, PDF는 여기서 본다
      if (f.kind === 'dir') return browse([...files.path, { id: f.id, name: f.name }]); const own = owner(f), use = own ? { name: '이 수업 열기', run() { enter(own.id); } } : { name: '새 수업에 넣기', run() { put.remote([f.id], null); } };
      if (f.kind !== 'pdf') return own ? use.run() : get(f.name, () => stock.drive.get(f.id)); const wait = stock.link(); wait.catch(() => {}); view({ title: f.name.replace(/\.pdf$/i, ''), get: () => wait.then(() => stock.drive.get(f.id)), act: f.tag === 'note' ? null : use, say: stock.say });
    };
    const see = (id, key) => { const s = of(id), j = job(id, key), k = (d.kept[id] || {})[key], wait = j && j.blob ? null : stock.link(), blob = (async () => { await wait; return j && j.blob || stock.drive.get(j && j.file || k.file); })(), title = `${(room(key) || {}).name || ''} ${s ? s.title : ''} 필기`; if (wait) wait.catch(() => {}); blob.catch(() => {}); view({ title, get: () => blob, act: { name: '내려받기', stay: true, run: () => blob.then(b => hand(b, title + '.pdf'), () => {}) }, say: stock.say }); };
    // 원본을 받아 건넨다. 드라이브에 있으면 구글 창이 뜰 수 있어 누른 그 순간에 시작한다
    const get = async (name, f) => { const wait = stock.link(); try { await wait; await hand(await f(), name); } catch (e) { bad = stock.say(e); draw(); } };
    const give = async x => { const own = await stock.own(x).catch(() => null); own ? hand(own, x.name || x.title) : get(x.name || x.title, () => stock.orig(x)); };
    const open = x => { if (x.kind === 'made') return; if (!x.count) return x.file ? get(x.name || x.title, () => stock.orig(x)) : give(x); if (!has(x)) return x.file || whole && going.id === cur ? void bring(of(cur), [x]) : (bad = '이 자료는 넣은 기기에만 있습니다. 그 기기에서 「원본을 드라이브에 보관」을 누르면 여기서도 받을 수 있습니다.', draw()); view({ title: x.title, pages: { count: x.count, get: n => stock.here.get(x.id, n) }, act: { name: '원본 내려받기', stay: true, run: () => x.file ? get(x.name || x.title, () => stock.orig(x)) : give(x) }, say: stock.say }); };

    /* ───── 선생님 관리, 로그아웃 ───── */
    const crewPage = () => `<header class="top"><h2>선생님 관리</h2></header>${!team ? '<p class="info">불러오는 중입니다.</p>' : `<h3>사용 신청</h3>${team.asks.length ? `<ul>${team.asks.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${esc(x.mail)}</span><button class="main" data-a="admit" data-u="${esc(x.uid)}">허용</button><button class="wax" data-a="refuse" data-u="${esc(x.uid)}">거절</button></li>`).join('')}</ul>` : '<p class="info">새 신청이 없습니다.</p>'}
      <h3>함께 쓰는 선생님</h3>${team.all.length ? `<ul>${team.all.map(x => `<li class="man"><b>${esc(x.name)}</b><span>${mode === x.uid ? '이 선생님은 더 이상 사이트를 쓸 수 없습니다. 드라이브의 자료는 그대로 남습니다.' : esc(x.mail)}</span>${mode === x.uid ? `<button class="danger wax" data-a="oust" data-u="${esc(x.uid)}">빼기</button><button class="wax" data-a="shut">그만두기</button>` : `<button class="wax" data-a="ask-out" data-u="${esc(x.uid)}">빼기</button>`}</li>`).join('')}</ul>` : '<p class="info">아직 없습니다.</p>'}
      <p class="info foot">다른 선생님께 이 사이트 주소를 알려 주세요. 「선생님」을 누르고 구글로 로그인한 뒤 「신청하기」를 누르면 여기에 뜹니다. 서로의 자료와 필기는 볼 수 없습니다.</p>`}${bad ? `<p class="bad">${esc(bad)}</p>` : ''}`;
    const outPage = () => { const only = d.decks.filter(x => !x.file && here.has(x.id)), busy = d.open && d.open.dev === dev;
      return `<header class="top"><h2>로그아웃</h2></header>${busy ? '<p class="info">열려 있는 수업이 있습니다. 수업을 먼저 끝내 주세요.</p><div class="acts"><button class="main" data-a="home">알겠습니다</button></div>'
        : `<p class="info">이 기기에 있는 쪽 그림과 글씨 사본을 지우고 로그아웃합니다. 저장된 필기와 드라이브의 파일은 그대로 있습니다.</p>${only.length ? `<p class="bad">드라이브에 보관하지 않은 자료 ${only.length}개는 사라집니다: ${only.map(x => esc(x.title)).join(', ')}</p>` : ''}<div class="acts"><button class="${only.length ? 'danger wax' : 'main'}" data-a="leave">로그아웃</button><button class="wax" data-a="home">그만두기</button></div>`}`; };

    /* ───── 자료 넣기와 받기 ───── */
    const enter = (id, say = '') => { if (id && of(id)) { tab = 'set'; cur = id; subj = of(id).subject; localStorage.setItem(LAST, subj); } else { tab = 'home'; cur = ''; } mode = ''; menu = null; bad = say; draw(); };
    const put = adder({ sh, stock, draw: () => draw(), subjects: () => subjects().filter(Boolean), leave: async (id, say) => { await look().catch(() => {}); loaded = ''; enter(id ?? cur, say); } });
    // 오래 걸리는 일. 누른 그 순간에 시작해야 구글 창이 뜬다
    const run = async (title, tasks, what) => { const o = await put.run(title, tasks); await look().catch(() => {}); put.end(); for (const k of [...pics.keys()]) if (pics.get(k).className === 'none') pics.delete(k); loaded = ''; bad = put.told(o, what); draw(); };
    const bring = (s, some = s.items) => { const inRoom = whole && going.id === s.id ? whole : [], l = lack(some).map(x => inRoom.find(p => p.id === x.id) ? { ...x, box: inRoom.find(p => p.id === x.id).box, live: true } : x).filter(x => x.live || x.file); if (l.some(x => !x.live)) stock.link().catch(() => {}); return run(s.title, l.map(x => [x.title, (say, ask) => stock.bring(x, x.live ? d.open.room : null, say, ask)]), '받지'); };
    const crewed = async f => { try { if (f) await f(); team = await crew.look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } if (tab === 'crew') mode = ''; if (!put.on && !menu && !mode) draw(); };
    const write = async (f, no = '저장하지 못했습니다. 인터넷을 확인해 주세요.') => { try { await f(); await look(); } catch { bad = no; } mode = ''; menu = null; draw(); };

    /* ───── 그리기와 누르기 ───── */
    let shown = '';
    const draw = () => {
      if (over) return; if (tab === 'set' && !of(cur)) { tab = 'home'; cur = ''; }
      const was = box.querySelector('main'), at = put.on ? 'put' + put.step : tab + cur + (files ? files.path.length : ''), y = was && shown === at ? was.scrollTop : 0; shown = at; box.hidden = false;
      box.innerHTML = `${bar()}<main class="${put.on ? 'put-in' : tab === 'set' ? 'inside' : tab}">${put.on ? put.html() : { home, set: inside, drive, crew: crewPage, out: outPage }[tab]()}</main>${put.on || tab !== 'set' ? '' : sheet()}`; bad = '';
      const q = s => box.querySelector(s), f = q('#add'), s = q('#menu'); q('main').scrollTop = y;
      box.querySelectorAll('[data-pic]').forEach(h => h.append(pic(h.dataset.pic)));
      if (s) { const r = s.getBoundingClientRect(); if (r.bottom > innerHeight - 12) s.style.top = Math.max(12, innerHeight - 12 - r.height) + 'px'; if (r.right > innerWidth - 12) s.style.left = innerWidth - 12 - r.width + 'px'; if (r.left < 12) s.style.left = '12px'; }
      if (put.on) return put.wire(box); if (tab === 'set') tie(of(cur)).catch(e => console.warn('[대본]', e)); const file = q('#file'); if (file) { file.onclick = e => { if (locked(of(cur))) e.preventDefault(); }; file.onchange = () => { const l = [...file.files]; file.value = ''; put.files(l, of(cur)); }; } if (tab === 'set' && loaded !== cur && !lack(of(cur).board).length) { loaded = cur; ready(of(cur)); }
      if (!f) return; q('#nm').focus(); q('#nm').select();
      f.onsubmit = e => {
        e.preventDefault(); const v = q('#nm').value.trim(), what = mode, key = menu && menu.key, set = of(cur); if (!v) { mode = ''; menu = null; return draw(); }
        if (what !== 'name' && rooms(set).some(c => c.name === v && c.key !== key)) { bad = '이미 있는 반입니다.'; mode = ''; menu = null; return draw(); }
        write(() => what === 'name' ? sh.patch(key, { title: v }) : what === 'rename' ? sh.nameClass(key, v) : sh.addClass(v, set.subject));
      };
    };
    const go = t => { tab = t; if (t !== 'set') cur = ''; mode = ''; menu = null; draw(); };
    const ACT = {                                            // 단추 이름 → 하는 일. s: 지금 수업, key: 「⋯」을 연 것
      home: () => go('home'), out: () => go('out'), crew() { go('crew'); crewed(); }, make: () => put.make(chosen()), edit: s => put.edit(s), pick: s => put.pick(s), unhide: () => write(() => sh.showAll()),
      drive() { tab = 'drive'; cur = ''; mode = ''; menu = null; if (d.drive) browse(files && files.bad ? files.path : []); else draw(); },
      link(s, key, b) { const wait = stock.link(); b.disabled = true; wait.then(look).then(() => { catchUp(true); if (tab === 'drive') browse([]); else draw(); }, x => { bad = stock.say(x); draw(); }); },
      add() { mode = 'add'; menu = null; draw(); }, name() { mode = 'name'; draw(); }, rename() { mode = 'rename'; draw(); }, shut() { mode = ''; menu = null; draw(); },
      // 쪽 그림이 방에 다 있으면 받지 않고 바로 연다
      go() { const on = () => done({ ...d.open, dev }); if (!going || whole || !lack(going.board).length) return on(); enter(going.id); bring(going).then(() => { if (!lack(of(going.id).board).length) on(); }); },
      again() { const r = recent(); pick(r.s, r.c); },
      bye() { last = null; draw(); }, last: () => stock.keep(last.lesson, last), seen: () => see(last.lesson, last.key), see(s, key) { menu = null; draw(); see(s.id, key); }, keep(s, key) { menu = null; stock.keep(s.id, room(key)); draw(); }, late() { for (const [x, y] of late(true)) stock.keep(x, y); draw(); },
      study(s) { const l = unread(s); if (l.some(x => x.file)) stock.link().catch(() => {}); run(s.title, l.map(x => [x.title, say => stock.study(x, say)]), '읽지'); }, 'reread!'(s, key) { const x = s.items.find(x => x.id === key); menu = null; ties.delete(s.id); if (x.file) stock.link().catch(() => {}); run(x.title, [[x.title, say => stock.study(x, say)]], '읽지'); },
      bring: s => bring(s), safe(s, key) { const x = s.items.find(x => x.id === key); menu = null; run(x.title, [[x.title, say => stock.safe(x, say)]], '보관하지'); }, script(s) { menu = null; draw(); script(s); }, show(s, key) { menu = null; draw(); open(s.items.find(x => x.id === key)); }, give(s, key) { menu = null; draw(); const x = s.items.find(x => x.id === key); x.file ? get(x.name || x.title, () => stock.orig(x)) : give(x); },
      admit(s, key, b) { const x = [...team.asks, ...team.all].find(x => x.uid === b.dataset.u); b.disabled = true; crewed(() => crew.admit(x)); }, refuse: (s, k, b) => crewed(() => crew.refuse(b.dataset.u)), oust: (s, k, b) => crewed(() => crew.drop(b.dataset.u)), 'ask-out'(s, k, b) { mode = b.dataset.u; draw(); }, leave(s, k, b) { b.disabled = true; logout(); },
      'new!': (s, key) => pick(s, room(key), true),
      'kill!'(s, key, b) { b.disabled = true; write(async () => { if (d.open && d.open.key === key) await sh.forget(d.open); await sh.dropClass(key); if (last && last.key === key) last = null; }, '지우지 못했습니다. 인터넷을 확인해 주세요.'); },
      'gone!'(s, key, b) { b.disabled = true; write(async () => { if (d.open && d.open.lesson === s.id) await sh.forget(d.open); if (!sh.named(s.id) && s.items.length > 1) await sh.saveSet(s.id, s); await (s.items.length === 1 && !sh.named(s.id) ? stock.removeSet(s) : stock.remove(key)); loaded = ''; }, '지우지 못했습니다. 인터넷을 확인해 주세요.'); },
      'drop!'(s, key, b) { b.disabled = true; write(async () => { if (d.open && d.open.lesson === s.id) await sh.forget(d.open); await stock.removeSet(s); if (last && last.lesson === s.id) last = null; }, '지우지 못했습니다. 인터넷을 확인해 주세요.'); }
    };
    for (const a of ['new', 'kill', 'gone', 'drop', 'reread']) ACT[a] = () => { menu.ask = a; draw(); };
    const shift = (s, key, r) => { loaded = ''; write(() => sh.move(key, r, Math.max(...s.items.map(x => x.at || 0)) + 1)); }; ACT['move!'] = (s, key) => shift(s, key, menu.to);
    for (const r of Object.keys(ROLE)) ACT['to-' + r] = (s, key) => { const x = s.items.find(x => x.id === key); if (x.role === 'me' && x.read > 0) { Object.assign(menu, { ask: 'move', to: r }); draw(); } else shift(s, key, r); };
    for (const [a, by] of [['up', -1], ['down', 1]]) ACT[a] = (s, key) => { const l = s.items.map(x => x.id), role = s.items.find(x => x.id === key).role, same = s.items.filter(x => x.role === role).map(x => x.id), i = l.indexOf(key), j = l.indexOf(same[same.indexOf(key) + by]); [l[i], l[j]] = [l[j], l[i]]; loaded = ''; write(() => sh.order(l)); };
    // 열려 있는 수업의 자료 차례를 바꾸면 칠판과 어긋난다. 먼저 끝내게 한다
    const FIX = ['up', 'down', 'to-board', 'to-me', 'to-pupil', 'pick', 'gone', 'drop'], locked = s => { if (!(d.open && s && d.open.lesson === s.id)) return false; menu = null; bad = '이 수업이 열려 있습니다. 수업을 끝낸 뒤에 자료를 바꿔 주세요.'; draw(); return true; };
    box.onclick = async e => {
      if (menu && !mode && !e.target.closest('#menu')) { menu = null; const s = box.querySelector('#menu'); if (s) s.remove(); if (!e.target.closest('[data-s],[data-j],[data-a],[data-p]')) return; }      // 바깥을 누르면 창만 닫는다
      const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.closest('form')) return; const { a, s, j, o, c, m, k, p, f } = b.dataset;
      if (put.on && (put.click(b) || put.step === 'work' || !b.closest('.bar'))) return; if (put.on) put.end();      // 바꾸는 동안에는 다른 것을 누르지 못한다
      const set = of(cur);
      if (s) enter(s); else if (j != null) { subj = j; localStorage.setItem(LAST, j); draw(); } else if (c) pick(set, room(c)); else if (b.dataset.see) see(cur, b.dataset.see); else if (o) open(set.items.find(x => x.id === o)); else if (f) show(files.list[+f]); else if (p) browse(files.path.slice(0, +p));
      else if (m != null) { const r = b.getBoundingClientRect(); menu = { kind: k, key: m, x: r.right - 264, y: r.bottom + 6 }; mode = ''; draw(); }
      else if (a && ACT[a] && !(FIX.includes(a) && locked(set))) ACT[a](set, menu && menu.key, b);
    };
    // 컴퓨터에서는 끌어다 놓아도 된다. 수업 안에 놓으면 그 수업에, 첫 화면에 놓으면 새 수업으로
    box.ondragover = e => e.preventDefault(); box.ondrop = async e => { e.preventDefault(); const { files: l, name } = await dropped(e.dataTransfer); if (tab === 'set' && locked(of(cur))) return; put.files(l, tab === 'set' ? of(cur) : null, name, tab === 'home' ? chosen() : ''); };
    // 보관이 진행되면 글과 노란 선만 바꾸고, 끝나면 목록까지 새로 읽는다
    let seen = 0;
    stock.tell = async () => {
      const j = last && job(last.lesson, last.key), e = box.querySelector('#job .ended'), ok = [...stock.jobs.values()].filter(x => x.ok).length; if (ok !== seen) { seen = ok; await look().catch(() => {}); if (!over) catchUp(); } else if (e && j && !j.done && box.querySelector('#job #far')) { box.querySelector('#job #far').textContent = j.text; const i = box.querySelector('#job .wire i'); if (i) i.style.width = Math.round(j.far * 100) + '%'; return; }
      if (put.on || menu || mode || !['home', 'set'].includes(tab)) return; draw();
    };
    // 방금 끝낸 수업의 필기는 알아서 보관한다. 열쇠가 끝났어도 끝내기를 누를 때 띄운 구글 창을 기다린다
    if (last && last.c && d.drive && !lack(of(last.lesson).board).length) stock.keep(last.lesson, last); catchUp();
    draw(); if (me.head) crewed();
  });
}
