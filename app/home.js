// 수업 고르기: 차시, 반, 이어서 하기
import { card, show, esc } from './pair.js';
const day = t => new Date(t).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });
const SOON = 5400000;                                        // 1시간 반 안에 다시 열면 묻지 않고 잇는다

// 돌려주는 것: { lesson, key, name, dev, room·pair(이어서), fresh(새로 쓰기), n, close(먼저 끝낼 수업) }
export async function choose({ sh, lessons, memo, dev, auto, practice, script }) {
  let d = await sh.look(), lesson = (d.open && lessons.find(l => l.id === d.open.lesson) || lessons[0]).id, mode = '', bad = '';
  const mine = memo.get();
  if (auto && d.open && mine && mine.room === d.open.room && d.open.dev === dev && Date.now() - mine.t < SOON) return { ...d.open, dev };
  const of = id => lessons.find(l => l.id === id), called = l => l ? `${l.no} ${l.title}` : '없어진 수업';
  return new Promise(done => {
    const pick = (key, name) => {
      const o = d.open, w = (d.when[lesson] || {})[key], s = { lesson, key, name, dev, n: w ? w.n : 0, close: o };
      if (o && o.lesson === lesson && o.key === key) return done({ ...o, dev });
      if (!w || !w.c) return done(s);
      show(`<h1>${esc(name)}</h1><p>${day(w.t)}에 쓴 글씨가 저장되어 있습니다.</p><div class="row"><button class="big blue" data-a="on">이어서 쓰기<small>${w.n + 1}쪽부터 엽니다</small></button><button class="big" data-a="new">지우고 새로 쓰기<small>이 반의 이 차시 글씨가 사라집니다</small></button></div><button class="soft" data-a="back">뒤로</button>`);
      card.onclick = e => { const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return; if (a.a === 'back') draw(); else done(a.a === 'new' ? { ...s, fresh: true, n: 0 } : s); };
    };
    const ask = c => {
      show(`<h1>${esc(c.name)}을 지울까요?</h1><p>목록에서 빠지고, 이 반에 저장된 글씨도 모든 차시에서 함께 지워집니다. 되돌릴 수 없습니다.</p><div class="row"><button class="big blue" data-a="no">그대로 두기</button><button class="big" data-a="yes">지우기</button></div>`);
      card.onclick = async e => {
        const a = (e.target.closest('[data-a]') || {}).dataset; if (!a) return; card.onclick = null;
        if (a.a === 'yes') { try { if (d.open && d.open.key === c.key) await sh.forget(d.open); await sh.dropClass(c.key); d = await sh.look(); } catch { bad = '지우지 못했습니다. 인터넷을 확인해 주세요.'; } }
        mode = ''; draw();
      };
    };
    const draw = () => {
      const o = d.open, w = d.when[lesson] || {};
      show(`${practice ? '<span class="tag">연습 모드 · 이 컴퓨터의 창끼리만 연결됩니다</span>' : ''}<h1 class="sm">수업 고르기</h1>
        ${o ? `<button class="big blue wide" data-a="go">하던 수업 잇기<small>${esc(o.name)} · ${esc(called(of(o.lesson)))}${o.dev !== dev ? ' · 다른 기기에서 연 수업' : ''}</small></button>` : ''}
        <div class="pickers">${lessons.map(l => `<button class="soft ${l.id === lesson ? 'on' : ''}" data-l="${esc(l.id)}">${esc(called(l))}</button>`).join('')}</div>
        <div class="classes">${d.classes.map(c => `<button data-c="${esc(c.key)}">${esc(c.name)}<small>${mode === 'drop' ? '누르면 지우기' : w[c.key] && w[c.key].c ? day(w[c.key].t) + ' 글씨' : '아직 없음'}</small></button>`).join('')}
          ${mode === 'add' ? '<form id="add"><input id="nm" maxlength="20" autocomplete="off" placeholder="예: 3-2" aria-label="반 이름"><button>더하기</button></form>' : mode ? '' : '<button class="plus" data-a="add">+ 반 더하기</button>'}</div>
        <p class="bad" ${bad ? '' : 'hidden'}>${esc(bad)}</p>
        <div class="row"><button class="soft" data-a="script">대본 쓰기</button>${d.classes.length ? `<button class="soft" data-a="drop">${mode === 'drop' ? '그만 지우기' : '반 지우기'}</button>` : ''}</div>`);
      bad = '';
      const f = card.querySelector('#add');
      if (f) {
        card.querySelector('#nm').focus();
        f.onsubmit = async e => { e.preventDefault(); const v = card.querySelector('#nm').value.trim(); if (!v) { mode = ''; return draw(); } if (d.classes.some(c => c.name === v)) { bad = '이미 있는 반입니다.'; return draw(); } try { await sh.addClass(v); d = await sh.look(); } catch { bad = '저장하지 못했습니다. 인터넷을 확인해 주세요.'; } mode = ''; draw(); };
      }
      card.onclick = e => {
        const b = e.target.closest('button'); if (!b) return; const { a, l, c } = b.dataset;
        if (l) { lesson = l; draw(); }
        else if (c) { const x = d.classes.find(x => x.key === c); mode === 'drop' ? ask(x) : pick(x.key, x.name); }
        else if (a === 'go') done({ ...d.open, dev });
        else if (a === 'add') { mode = 'add'; draw(); }
        else if (a === 'drop') { mode = mode === 'drop' ? '' : 'drop'; draw(); }
        else if (a === 'script') script(lesson);
      };
    };
    draw();
  });
}
