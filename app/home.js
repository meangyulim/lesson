// 수업 고르기: 왼쪽은 차시, 오른쪽은 그 차시의 장면과 반
import { esc } from './pair.js';
import { icon } from './icons.js';
const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' }), PREP = { key: 'prep', name: '수업 준비' };
const SOON = 5400000;                                        // 1시간 반 안에 다시 열면 묻지 않고 잇는다

// 돌려주는 것: { lesson, key, name, dev, room·pair(이어서), fresh(새로 쓰기), n, close(먼저 끝낼 수업) }
export async function choose({ sh, lessons, memo, dev, auto, practice, script, shots }) {
  let d = await sh.look(), lesson = (d.open && lessons.find(l => l.id === d.open.lesson) || lessons[0]).id, mode = '', bad = '', wide = '', drawn = '';
  const mine = memo.get(), box = document.getElementById('home');
  if (auto && d.open && mine && mine.room === d.open.room && d.open.dev === dev && Date.now() - mine.t < SOON) return { ...d.open, dev };
  return new Promise(ok => {
    const done = s => { box.hidden = true; box.onclick = null; box.innerHTML = ''; ok(s); }, of = id => lessons.find(l => l.id === id);
    const pick = (x, fresh) => { const o = d.open, w = (d.when[lesson] || {})[x.key]; if (o && !fresh && o.lesson === lesson && o.key === x.key) return done({ ...o, dev }); done({ lesson, key: x.key, name: x.name, dev, fresh, n: w && !fresh ? w.n : 0, close: o }); };
    const row = (x, w, prep) => {
      const has = w && w.c, open = wide === x.key, say = mode === 'drop' && x.key !== 'prep' ? '누르면 이 반을 지웁니다' : x.key === 'prep' ? (has ? `${day(w.t)}에 준비한 글씨가 있습니다. 새로 여는 반에 그대로 나옵니다.` : '칠판 없이 혼자 열어 미리 써 봅니다. 여기 쓴 글씨는 새로 여는 반에 그대로 나옵니다.') : has ? `${day(w.t)}, ${w.n + 1}쪽까지` : prep ? '준비한 글씨로 시작합니다' : '아직 열지 않음';
      return `<li class="${open ? 'open' : ''} ${mode === 'drop' && x.key !== 'prep' ? 'cut' : ''}"><button class="line" data-c="${esc(x.key)}"><b>${esc(x.name)}</b><span>${say}</span>${icon(mode === 'drop' && x.key !== 'prep' ? 'x' : 'right', 20)}</button>${open ? (mode === 'drop'
        ? `<div class="acts"><p>${esc(x.name)}을 목록에서 빼고, 이 반에 저장된 글씨를 모든 차시에서 지웁니다. 되돌릴 수 없습니다.</p><button data-a="kill" class="danger">지우기</button><button data-a="shut">그만두기</button></div>`
        : `<div class="acts"><button class="main" data-a="on">이어서 쓰기</button><button data-a="new">글씨를 지우고 새로 시작</button></div>`) : ''}</li>`;
    };
    const draw = () => {
      const o = d.open, w = d.when[lesson] || {}, l = of(lesson), prep = w.prep && w.prep.c;
      box.hidden = false; const pics = drawn === lesson && box.querySelector('.shots'), top = box.querySelector('main') ? box.querySelector('main').scrollTop : 0;
      box.innerHTML = `<aside><h1>수업</h1>${lessons.map(x => `<button data-l="${esc(x.id)}" class="${x.id === lesson ? 'on' : ''}"><small>${esc(x.no)}</small>${esc(x.title)}</button>`).join('')}${practice ? '<p>연습 모드입니다. 이 컴퓨터의 창끼리만 연결됩니다.</p>' : ''}</aside>
        <main><div class="shots">${'<span class="hole"></span>'.repeat(3)}</div><header><h2>${esc(l.title)}</h2><button data-a="script">대본 쓰기</button></header>
        ${o ? `<button class="going" data-a="go"><b>${esc(o.name)} 수업이 열려 있습니다</b><span>${o.lesson === lesson ? '' : esc((of(o.lesson) || {}).title || '') + ', '}${o.dev === dev ? '이어서 하기' : '다른 기기에서 열었습니다. 이 기기에서 이어서 하기'}</span>${icon('right', 20)}</button>` : ''}
        <ul>${row(PREP, w.prep)}${d.classes.map(c => row(c, w[c.key], prep)).join('')}</ul>
        ${bad ? `<p class="bad">${esc(bad)}</p>` : ''}
        ${mode === 'add' ? '<form id="add"><input id="nm" maxlength="20" autocomplete="off" placeholder="반 이름 (예: 3-2)" aria-label="반 이름"><button class="main">더하기</button><button type="button" data-a="shut">그만두기</button></form>'
          : `<div class="under"><button data-a="add">${icon('plus', 18)}반 더하기</button>${d.classes.length ? `<button data-a="drop">${mode === 'drop' ? '다 지웠습니다' : '반 지우기'}</button>` : ''}</div>`}</main>`;
      bad = ''; box.querySelector('main').scrollTop = top; if (pics) box.querySelector('.shots').replaceWith(pics); else shots(lesson, box.querySelector('.shots')); drawn = lesson;      // 그림은 차시가 바뀔 때만 다시 그린다
      const f = box.querySelector('#add'); if (!f) return; box.querySelector('#nm').focus();
      f.onsubmit = async e => { e.preventDefault(); const v = box.querySelector('#nm').value.trim(); if (d.classes.some(c => c.name === v)) bad = '이미 있는 반입니다.'; else if (v) try { await sh.addClass(v); d = await sh.look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } mode = ''; draw(); };
    };
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b || b.type === 'submit' && b.closest('form')) return; const { a, l, c } = b.dataset, x = k => k === 'prep' ? PREP : d.classes.find(x => x.key === k);
      if (l) { lesson = l; wide = ''; draw(); }
      else if (c) { const w = (d.when[lesson] || {})[c], o = d.open; if (mode === 'drop') { if (c !== 'prep') { wide = wide === c ? '' : c; draw(); } } else if (w && w.c && !(o && o.lesson === lesson && o.key === c)) { wide = wide === c ? '' : c; draw(); } else pick(x(c)); }
      else if (a === 'on' || a === 'new') pick(x(wide), a === 'new'); else if (a === 'go') done({ ...d.open, dev });
      else if (a === 'add' || a === 'drop') { mode = mode === a ? '' : a; wide = ''; draw(); } else if (a === 'shut') { if (mode === 'add') mode = ''; wide = ''; draw(); }
      else if (a === 'kill') { const k = wide; wide = ''; try { if (d.open && d.open.key === k) await sh.forget(d.open); await sh.dropClass(k); d = await sh.look(); } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } if (!d.classes.length) mode = ''; draw(); }
      else if (a === 'script') script(lesson);
    };
    draw();
  });
}
