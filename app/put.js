// 수업 만들기와 파일 넣기. 고른 파일을 한 표에 늘어놓고 이름과 자리를 정한 뒤 하나씩 넣는다.
import { esc } from './pair.js';
import { icon } from './icons.js';
import { kindOf } from './parts.js';
const art = n => `<img src="app/art/${n}.webp" alt="">`, SAFE = 'lesson:safe', MANY = 30, WIDE = 1000;      // 한 번에 30개, 수업 하나에 1000쪽까지(칠판에 보내는 번호가 세 자리다)
export const ROLES = { board: '칠판', me: '나만', pupil: '학생' };
export const sort = (kind, name = '') => ({ made: '예시 장면', pdf: 'PDF', ppt: 'PPT', slide: '구글 슬라이드', html: 'HTML' })[kind] || (/\.hwpx?$/i.test(name) ? '한글 파일' : `${(name.match(/\.(\w{1,5})$/) || [, ''])[1].toUpperCase()} 파일`.trim());

/* 파일 이름에서 짐작하는 것들 */
export const tidy = s => s.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();      // 「06_성단과 C-M도」 → 「06 성단과 C-M도」
// 놓을 자리. 답이 든 것이 실수로 칠판에 뜨지 않게, 교사용은 「나만」에 둔다
export const guess = (name, kind) => /대본|스크립트|교안|지도안|script|정답|해설|풀이|교사용|\(교\)/i.test(name) ? 'me' : /활동지|학습지|학생|유인물|\(학\)/.test(name) ? 'pupil' : kind === 'file' ? 'me' : 'board';
// 수업 이름과 겹치는 말은 뺀다: 「행성우주과학 성단과 C-M도(굿노트용)」 → 「굿노트용」
export const brief = (name, { title = '', subject = '' }) => {
  const core = title.replace(/^[\d\s.·-]+/, ''), cut = (t, w) => w ? t.split(w).join(' ') : t, all = tidy(name); let t = tidy(cut(cut(all, core), subject).replace(/[[\]【】]/g, ' ')); const m = t.match(/^\(([^()]*)\)$/); if (m) t = m[1];
  t = t.replace(/^[\s·,-]+|[\s·,-]+$/g, ''); return t.length > 1 ? t : all;
};
const junk = n => /^(~\$|\.|thumbs\.db$|desktop\.ini$)/i.test(n), stem = n => n.replace(/\.[^.]+$/, '');
// 끌어다 놓은 것. 폴더째 놓으면 그 안의 파일을 모두 꺼낸다. 밑줄로 시작하는 폴더(_이전판, _제작소스)는 건너뛴다
export async function dropped(dt) {
  const es = [...dt.items].map(i => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean), flat = [...dt.files]; if (!es.some(e => e.isDirectory)) return { files: flat.filter(f => !junk(f.name)), name: '' };
  const out = [], walk = async (e, deep) => { if (junk(e.name) || deep && e.name.startsWith('_')) return; if (e.isFile) return void out.push(await new Promise((ok, no) => e.file(ok, no))); const r = e.createReader(); for (;;) { const l = await new Promise((ok, no) => r.readEntries(ok, no)); if (!l.length) break; for (const x of l) await walk(x, deep + 1); } };
  for (const e of es) await walk(e, 0); return { files: out, name: es.length === 1 ? tidy(es[0].name) : '' };
}
const chosen = l => { const files = [...l].filter(f => !junk(f.name) && !(f.webkitRelativePath || '').split('/').slice(1).some(s => /^[_.]/.test(s))), top = files[0] && files[0].webkitRelativePath ? tidy(files[0].webkitRelativePath.split('/')[0]) : ''; return { files, name: top }; };

// draw(): 화면 다시 그리기 · leave(수업 번호 또는 null, 알릴 말): 끝났거나 그만두었을 때 · subjects(): 있는 과목들
export function adder({ sh, stock, draw, leave, subjects }) {
  let up = null, box = null;
  const title = r => r.title ?? brief(stem(r.name), { title: up.name, subject: up.subject }).slice(0, 60);
  const note = r => r.bad ? `<span class="bad">${esc(r.bad)}</span>` : r.wait ? '읽고 있습니다' : `${sort(r.kind, r.name)}${r.pages ? `, ${r.pages}쪽` : ''}${r.kind === 'ppt' && !r.body ? '. 구글이 PDF로 바꿉니다. 클릭 애니메이션은 빠집니다' : r.kind === 'file' ? `, 보관과 내려받기만 됩니다${r.role === 'me' && /대본|스크립트|교안|script/i.test(r.name) ? '. 대본은 PDF로 넣으면 수업 중에 쪽마다 나옵니다' : ''}` : ''}${r.near && r.near.length ? `<span class="bad">. 옆에 있는 파일(${esc(r.near.slice(0, 2).join(', '))}${r.near.length > 2 ? ` 등 ${r.near.length}개` : ''})을 불러 쓰는 HTML입니다. 한 파일로 합친 HTML이라야 제대로 보입니다</span>` : ''}`;
  const spots = r => (r.kind === 'file' ? ['me', 'pupil'] : Object.keys(ROLES)).map(k => `<button type="button" class="hue ${r.role === k ? 'on' : ''}" data-role="${k}" aria-pressed="${r.role === k}">${ROLES[k]}</button>`).join('');
  const row = (r, i) => `<li class="put" data-i="${i}"><span class="face"></span><div class="what"><input data-nm="${i}" maxlength="60" autocomplete="off" value="${esc(title(r))}" aria-label="자료 이름"><small>${note(r)}</small></div><div class="role" role="group" aria-label="놓을 자리">${r.bad ? '' : spots(r)}</div><button type="button" class="dots" data-a="drop1" aria-label="빼기">${icon('x', 20)}</button></li>`;
  const face = (r, e) => { const f = e.querySelector('.face'); f.innerHTML = ''; if (r.face) f.append(r.face); else f.innerHTML = art('paper'); f.classList.toggle('none', !r.face); };
  const good = () => up.rows.filter(r => !r.bad), busy = () => up.rows.some(r => r.wait);
  const acts = () => { const n = good().length, fresh = !up.set; return `<button class="main" ${busy() ? 'disabled' : ''}>${busy() ? '파일을 읽는 중입니다' : up.edit ? '저장하기' : fresh ? '수업 만들기' : n ? `${n}개 넣기` : '넣기'}</button><button type="button" class="wax" data-a="quit">그만두기</button>`; };
  // 아래 스위치: 해당하는 파일이 있을 때만
  const opts = () => {
    const l = good(), tall = l.filter(r => r.role === 'board').reduce((a, r) => a + r.tall, 0), own = l.filter(r => !r.from); if (!l.length) return '';
    return `${tall ? `<label class="set"><span>세로 쪽은 위아래로 나누기<small>칠판에서 글씨가 두 배 가까이 커집니다. ${tall}쪽이 ${tall * 2}쪽이 됩니다.</small></span><input id="split" type="checkbox" role="switch" ${up.split ? 'checked' : ''}></label>` : ''}${own.length ? `<label class="set"><span>원본을 내 구글 드라이브에 보관<small>다른 기기에서도 열 수 있습니다. 끄면 이 기기에만 있습니다.${own.some(r => r.kind === 'ppt') ? ' PPT는 언제나 드라이브를 거칩니다.' : ''}</small></span><input id="safe" type="checkbox" role="switch" ${up.safe ? 'checked' : ''}></label>` : ''}${sh.tied ? '' : '<p class="info">처음에는 구글 허용 창이 뜹니다. 이 사이트는 자기가 만든 파일만 볼 수 있고, 드라이브의 다른 파일은 보지 못합니다.</p>'}`;
  };
  const pickers = () => `<label class="up ${up.rows.length || up.set ? 'wax' : 'main'}">${icon('plus', 20)}${up.rows.length ? '파일 더 고르기' : '파일 고르기'}<input type="file" id="file" multiple></label>${matchMedia('(pointer: fine)').matches ? `<label class="up wax">폴더째 고르기<input type="file" id="folder" webkitdirectory></label>` : ''}${stock.pick ? '<button type="button" class="wax" data-a="pick">내 드라이브에서 가져오기</button>' : ''}`;
  const list = () => `<header class="top"><h2>${up.edit ? '이름과 과목 바꾸기' : up.set ? `${esc(up.set.title)}에 파일 넣기` : '새 수업'}</h2></header><form id="send">
    ${up.set && !up.edit ? '' : `<label class="fld"><span>이름</span><input id="nm" maxlength="60" autocomplete="off" value="${esc(up.name)}" placeholder="예: 06 성단과 C-M도"></label>
      <div class="fld"><span>과목</span><div class="subj">${subjects().map(s => `<button type="button" data-sj="${esc(s)}" class="hue ${!up.other && s === up.subject ? 'on' : ''}">${esc(s)}</button>`).join('')}<button type="button" data-a="other" class="hue ${up.other ? 'on' : ''}">${subjects().length ? '다른 과목' : '과목 적기'}</button>${up.other ? `<input id="sj" maxlength="20" autocomplete="off" value="${esc(up.subject)}" placeholder="과목 이름" aria-label="과목 이름">` : ''}</div></div>`}
    ${up.edit ? '' : `<div class="fld"><span>파일</span><div>${up.rows.length ? `<ul class="puts">${up.rows.map(row).join('')}</ul>` : up.set ? '' : '<p class="info">HTML, PPT, PDF, 한글 파일을 한꺼번에 고를 수 있습니다. 나중에 넣어도 됩니다.</p>'}<div class="acts">${pickers()}</div>${up.say ? `<p class="bad">${esc(up.say)}</p>` : ''}</div></div><div id="opts">${opts()}</div>`}
    ${up.bad ? `<p class="bad">${esc(up.bad)}</p>` : ''}<div class="acts" id="go">${acts()}</div></form>`;
  const wait = () => `<div class="intro">${art('chalk-carry')}<div><h2>내 드라이브에서 가져오기</h2><p>${up.got ? '파일을 골랐습니다. 한 번 더 누르면 가져옵니다.' : '새로 열린 구글 창에서 파일을 골라 주세요. 폴더를 열고 여러 개를 한꺼번에 고를 수 있습니다. 고른 파일만 이음판이 읽을 수 있습니다.'}</p><div class="acts">${up.got ? '<button data-a="got" class="main">가져오기</button>' : ''}<button data-a="quit" class="wax">그만두기</button></div></div></div>`;
  const work = () => `<div class="haul"><h2>${esc(up.title)}</h2><p id="far">${esc(up.say || '준비하고 있습니다')}</p><div class="road"><i style="width:${up.far * 100}%"></i><span style="left:${up.far * 100}%">${art('chalk-carry')}</span></div><p>끝날 때까지 이 화면을 켜 두세요.</p><div class="acts"><button class="wax" data-a="quit">그만두기</button></div></div>`;

  const step = (my, say, far) => { my.say = say; my.far = far; const e = up === my && box && box.querySelector('.haul #far'); if (!e) return; e.textContent = say; box.querySelector('.road i').style.width = box.querySelector('.road span').style.left = far * 100 + '%'; };
  // 표의 한 줄만 고친다. 통째로 다시 그리면 이름을 적던 자판이 닫힌다
  const fix = r => { if (!box || !up || !up.rows) return; const e = box.querySelector(`.put[data-i="${up.rows.indexOf(r)}"]`); if (e) { if (r.title == null) e.querySelector('input').value = title(r); e.querySelector('small').innerHTML = note(r); e.querySelector('.role').innerHTML = r.bad ? '' : spots(r); face(r, e); } const o = box.querySelector('#opts'), g = box.querySelector('#go'); if (o) o.innerHTML = opts(); if (g) g.innerHTML = acts(); };
  const retitle = () => { box.querySelectorAll('[data-nm]').forEach(e => { const r = up.rows[+e.dataset.nm]; if (r && r.title == null) e.value = title(r); }); };
  const begin = (set, o = {}) => up = { step: 'list', set, name: set ? set.title : '', subject: set ? set.subject : o.subject || '', rows: [], split: true, safe: localStorage.getItem(SAFE) !== '0', ...o };
  const read = async (my, rows) => {                         // rows: [{ 처음 값, get() → 읽은 것 }]
    const room = MANY - my.rows.length; my.say = rows.length > room ? `한 번에 ${MANY}개까지 넣을 수 있습니다. 나머지는 넣은 뒤에 더해 주세요.` : ''; rows = rows.slice(0, room).map(({ get, ...r }) => [Object.assign(r, { wait: true, title: null, pages: 0, tall: 0 }), get]); my.rows.push(...rows.map(x => x[0])); draw();
    for (const [r, get] of rows) { if (up !== my) return; if (!my.rows.includes(r)) continue; try { const { role, set } = r; Object.assign(r, await get()); r.role = set && !(r.kind === 'file' && role === 'board') ? role : guess(r.name, r.kind); } catch (e) { console.warn('[읽기]', e); r.bad = e.say || stock.say(e); } r.wait = false; if (up === my) fix(r); }
  };
  const local = l => l.map(f => { const kind = kindOf(f); return { file: f, name: f.name, kind, role: guess(f.name, kind), get: () => stock.read(f) }; });
  const remote = ids => ids.map(id => ({ name: '드라이브 파일', kind: 'pdf', role: 'board', get: () => stock.fetch(id, () => {}) }));

  // 오래 걸리는 일. tasks: [(알림, 그만두는지) → 약속]. 하나가 안 되어도 나머지는 한다 → { bad: [[이름, 까닭]], lost, stop }
  const run = async (title, tasks) => {
    const my = up = { step: 'work', title, say: '', far: 0, stop: false }, out = { done: 0, bad: [], lost: '' }; draw();
    for (const [i, [name, f]] of tasks.entries()) { if (my.stop) break; const say = (t, far) => step(my, `${tasks.length > 1 ? `${i + 1} / ${tasks.length}  ${name}  ` : ''}${t}`, (i + far) / tasks.length); say('', 0); try { const r = await f(say, () => my.stop); if (r === null) break; out.done++; if (r && r.lost) out.lost = r.lost; } catch (e) { console.warn('[자료]', name, e); out.bad.push([name, stock.say(e)]); } }
    out.stop = my.stop; return out;
  };
  const told = (o, what) => [...(o.bad.length ? [`${what} 못했습니다. ${o.bad.map(([n, w]) => `「${n}」: ${w}`).join(' ')}`] : []), ...(o.lost ? [`자료는 넣었지만 드라이브에 보관하지 못했습니다. ${o.lost}`] : [])].join(' ');
  const save = async () => {
    const my = up, rows = good(), name = my.name.trim(), subject = my.subject.trim(); if (!name) { my.bad = '수업 이름을 적어 주세요.'; return draw(); } const pages = rows.filter(r => r.role === 'board').reduce((a, r) => a + r.pages + (my.split ? r.tall : 0), 0) + (my.set ? my.set.board.reduce((a, p) => a + p.count, 0) : 0);
    if (pages > WIDE) { my.bad = `수업 하나에 ${WIDE}쪽까지 띄울 수 있습니다. 지금은 ${pages}쪽입니다.`; return draw(); } rows.forEach(r => { r.title = (title(r).trim() || stem(r.name)).slice(0, 60); }); if (rows.some(r => !r.from)) localStorage.setItem(SAFE, my.safe ? '1' : '0');
    const cloud = rows.some(r => my.safe || r.from || r.kind === 'ppt'), open = cloud ? stock.link() : null, fresh = !my.set; if (open) open.catch(() => {});      // 구글 창이 필요하면 누른 지금 띄운다
    up = { step: 'work', title: name, say: open && !stock.drive.on ? '구글 창에서 허용해 주세요' : '', far: 0 }; draw();
    try {
      const id = fresh ? await sh.newSet({ title: name, subject }) : my.set.id; if (!fresh && (my.edit || !sh.named(id))) await sh.saveSet(id, { title: name, subject }); if (my.edit && stock.drive.on) stock.drive.shift(sh.set(id)).catch(() => {});
      let no = ''; if (open) try { await open; } catch (e) { no = stock.say(e); }
      let at = Math.max(0, ...sh.set(id).items.map(x => x.at || 0)); const o = rows.length ? await run(name, rows.map(r => [r.title, (say, ask) => { if (no && r.kind === 'ppt' && !r.body) throw Object.assign(new Error('열쇠'), { say: no }); return stock.add({ ...r, split: my.split, safe: my.safe && !no, to: { set: id, role: r.role, at: ++at } }, say, ask); }])) : { bad: [], lost: '', done: 1 };
      if (no && my.safe && o.done) o.lost = no; if (fresh && o.stop && !o.done) { await sh.dropSet(sh.set(id)); up = null; return leave(null, ''); }
      up = null; leave(id, told(o, '넣지'));
    } catch (e) { console.warn('[수업]', e); up = my; my.bad = stock.say(e); draw(); }
  };

  const self = {
    get on() { return !!up; }, get step() { return up ? up.step : ''; },
    html: () => ({ list, pick: wait, work })[up.step](),
    // 그린 뒤에 손잡이를 단다
    wire(b) {
      box = b; if (!up || up.step !== 'list') return; const q = s => box.querySelector(s); box.querySelectorAll('.put').forEach(e => face(up.rows[+e.dataset.i], e));
      for (const e of [q('#file'), q('#folder')]) if (e) e.onchange = () => { const { files, name } = chosen(e.files); e.value = ''; if (!up.set && !up.name && name) up.name = name; if (files.length) read(up, local(files)); else draw(); };
      q('#send').onsubmit = e => { e.preventDefault(); if (!busy()) save(); };
      q('#send').oninput = e => { const t = e.target; if (t.id === 'nm') { up.name = t.value; retitle(); } else if (t.id === 'sj') { up.subject = t.value; retitle(); } else if (t.dataset.nm) up.rows[+t.dataset.nm].title = t.value; else if (t.id === 'split') up.split = t.checked; else if (t.id === 'safe') up.safe = t.checked; };
      const first = q('#nm'); if (first && !up.seen && !up.name) first.focus(); up.seen = true;
    },
    // 누른 것이 여기 것이면 true
    click(b) {
      const { a, role, sj } = b.dataset, i = b.closest('.put') && +b.closest('.put').dataset.i;
      if (role) { Object.assign(up.rows[i], { role, set: true }); fix(up.rows[i]); } else if (sj != null) { up.subject = up.subject === sj && !up.other ? '' : sj; up.other = false; draw(); }
      else if (a === 'other') { if (!up.other) { up.other = true; if (subjects().includes(up.subject)) up.subject = ''; } else up.other = false; draw(); const e = box.querySelector('#sj'); if (e) e.focus(); }
      else if (a === 'drop1') { up.rows.splice(i, 1); up.say = ''; draw(); } else if (a === 'pick') self.pick(up); else if (a === 'got') { const g = up.got, my = up.back; up = my; read(my, remote(g)); }
      else if (a === 'quit') { if (up.step === 'work') { up.stop = true; b.disabled = true; b.textContent = '멈추는 중입니다'; } else { if (up.halt) up.halt(); const back = up.step === 'pick' ? up.back : null, set = up.set || (up.back || {}).set; if (back && back.rows.length) { up = back; draw(); } else { up = null; leave(set ? set.id : null, ''); } } }
      else return false; return true;
    },
    // set: 넣을 수업. 없으면 새 수업
    make(subject = '') { begin(null, { subject }); draw(); },
    edit(set) { begin(set, { edit: true }); draw(); },
    files(list, set, name = '', subject = '') { if (up && up.step === 'work' || !list.length) return; if (!up || up.step !== 'list' || up.edit) begin(set, set ? {} : { name, subject }); else if (!up.set && !up.name) up.name = name; read(up, local(list)); },
    remote(ids, set) { const wait = stock.link(); begin(set); read(up, remote(ids).map(r => ({ ...r, get: () => wait.then(r.get) }))); },
    // 구글의 파일 고르는 창. 열쇠까지 오면 바로 받고, 번호만 오면 한 번 더 누르게 한다
    pick(back) {
      const p = stock.pick(), my = up = { step: 'pick', back: back && back.rows ? back : begin(back || null), halt: p.stop }; up = my; draw();
      p.done.then(got => { if (up !== my) return; if (!got) { up = my.back.rows.length || !my.back.set ? my.back : null; return up ? draw() : leave(my.back.set.id, ''); } if (got.token) stock.drive.use(got.token, got.left || 3600); if (!stock.drive.on) { my.got = got.ids; return draw(); } up = my.back; read(up, remote(got.ids)); }, e => { if (up !== my) return; up = my.back; up.say = stock.say(e); draw(); });
    },
    run, told, end() { up = null; }
  };
  return self;
}
