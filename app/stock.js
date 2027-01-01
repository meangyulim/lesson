// 자료 창고. 고른 파일을 쪽 그림으로 바꿔 이 기기에 두고, 원본과 끝난 수업의 필기는 선생님 드라이브에 둔다.
// 드라이브를 쓰는 일은 맨 앞에서 drive.link()를 부른다. 구글 창은 단추를 누른 그 순간에만 띄울 수 있다.
import { pocket, pic } from './deck.js';
import { spot, kindOf } from './parts.js';
const paper = () => import('./pages.js'), web = () => import('./live.js'), FULL = '이 기기에 남은 자리가 없습니다. 안 쓰는 자료를 지운 뒤 다시 해 주세요.', today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const OPEN = '구글 창에서 허용해 주세요', sign = ink => { let h = 7; for (const s of ink.map(s => s.i).sort()) for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return ink.length + '.' + (h >>> 0).toString(36); };
const fault = say => Object.assign(new Error(say), { say });

// find(수업): 필기 PDF를 만들 때 쓸 수업 · pick(): 구글의 파일 고르는 창. 아직 켜지 않았으면 없다
export function openStock({ store, uid, sh, drive, find, why, pick }) {
  const here = pocket(uid), say = e => e && e.say || why(e), link = () => drive.link().then(() => drive.root()).then(id => id === sh.tied || sh.linked(id));      // 폴더까지 만들어 봐야 권한을 제대로 받았는지 안다
  const keep = (id, n, b) => here.put(id, n, b).catch(() => { throw fault(FULL); }), own = l => here.get(l.id, l.kind === 'html' ? 'html' : 'src');      // own: 이 기기에 있는 원본. HTML은 띄울 때도 원본을 쓰니 늘 둔다
  const shots = async (id, file, name, seen, on, ask) => { await keep(id, 'html', file); return (await web()).shoot(file, { seen, name, put: (n, b) => keep(id, n, b), on: (n, all) => on(`${n} / ${all}쪽 사진을 찍는 중입니다`, n / all), ask }); };
  const pictures = async (id, pdf, split, big, on, ask) => { const m = await paper(); return m.draw({ doc: pdf.doc, list: m.order(pdf.tall, split), big, put: (n, b) => keep(id, n, b), on: (n, all) => on(`${n} / ${all}쪽`, n / all), ask }); };
  const print = (kind, id, title) => kind === 'ppt' ? drive.toPdf(id, title) : kind === 'slide' ? drive.print(id) : drive.get(id);      // 드라이브에 있는 것을 PDF로 받는다
  /* 글을 읽어 둔다. 칠판에 띄울 것은 쪽마다 찍힌 번호와 제목, 나만 볼 것은 슬라이드마다 나눈 대본 → { read } 이름표에 더할 것. 읽지 못해도 자료는 그대로 쓴다 */
  const learn = async (id, role, { doc, names, head }) => {
    if (role === 'pupil') return {}; try {
      if (head) { if (role !== 'board') return {}; await sh.setRead(id, { no: head.map(() => 0), head }); return { read: 1 }; }
      const [m, t] = await Promise.all([paper(), import('./talk.js')]), p = await m.words(doc); if (role === 'board') { await sh.setRead(id, t.marks(p, names)); return { read: 1 }; }
      const say = t.talk(p) || []; await sh.setRead(id, { say: say.map(({ n, page, head }) => ({ n, page, head })) }, Object.fromEntries(say.filter(s => s.text).map(s => [s.n, s.text]))); return { read: say.length };      // 0: 번호가 없어 나누지 못한 것
    } catch (e) { console.warn('[대본]', e); return {}; }
  };
  const line = [], jobs = new Map(); let busy = false, hot = null;
  const self = {
    drive, here, say, link, pick, jobs, tell() {},
    /* 고른 파일을 한 번 열어 본다 → { file, name, kind, pages 쪽 수, tall 세로 쪽 수, face 첫 쪽 그림, near 옆에 있어야 하는 파일들(HTML) }. 여러 개를 한꺼번에 고를 수 있어 본 뒤에는 바로 닫는다 */
    async read(file, more = {}) {
      const r = { file, name: file.name, kind: kindOf(file), pages: 0, tall: 0, ...more };
      if (r.kind === 'html') { const w = await web(), b = more.body || file, seen = await w.look(b), im = await createImageBitmap(seen.face || new ImageData(16, 9)), c = document.createElement('canvas'); c.width = 320; c.height = 180; c.getContext('2d').drawImage(im, 0, 0, im.width, Math.min(im.height, im.width * 9 / 16), 0, 0, 320, 180); return { ...r, file: b === file ? file : new File([b], file.name, { type: 'text/html' }), body: undefined, pages: seen.count, seen, face: c, near: w.nearby(await w.words(b)) }; }
      const m = await paper(), body = more.body || (r.kind === 'pdf' ? file : null);
      if (body) { const pdf = await m.readPdf(body); try { r.pages = pdf.tall.length; r.tall = pdf.tall.filter(Boolean).length; r.face = await m.leaf(pdf.doc, 1, 320); } finally { pdf.doc.destroy(); } }
      return r;
    },
    /* 구글 창에서 고른 파일 읽기. 고른 파일만 열 수 있게 된다 */
    async fetch(id, on) {
      on('드라이브에서 받는 중입니다', .2); const f = await drive.info(id), show = ['pdf', 'ppt', 'slide', 'html'].includes(f.kind); if (f.kind === 'dir') throw fault('폴더는 고를 수 없습니다. 폴더를 열고 안에 있는 파일을 모두 골라 주세요.');
      if (f.kind === 'ppt') on('PDF로 바꾸는 중입니다', .5); const body = show ? await print(f.kind, id, f.name) : null;
      return self.read({ name: f.name, type: '', size: f.size }, { kind: show ? f.kind : 'file', from: id, ...(body ? { body } : {}) });
    },

    /* 자료 하나 넣기. to: { set 수업, role 자리, at 순서 } · safe: 원본을 드라이브에 둔다(PPT는 드라이브가 있어야 바꿀 수 있다) · from: 이미 선생님 드라이브에 있던 파일. 그만두면 null */
    async add({ file, kind, body, seen, title, split, safe, from, to }, on, ask) {
      const id = (kind === 'file' ? 'file-' : 'deck-') + Math.random().toString(36).slice(2, 12), cloud = safe || from || kind === 'ppt', wait = cloud ? link() : null; let src = from || null, up = null, lost = '', pdf = null;
      const undo = async () => { await Promise.allSettled([up, here.drop(id)]); sh.dropDeck(id).catch(() => {}); if (src && src !== from) drive.drop(src).catch(() => {}); };      // 선생님이 원래 두었던 파일은 건드리지 않는다
      const put = () => drive.put(file, file.name, id, sh.set(to.set)).then(v => { src = v; });
      try {
        sh.setDeck(id, { title, ...to, part: true, t: store.now() }).catch(() => {});      // 넣다가 창이 닫히면 나중에 치울 수 있게 먼저 적어 둔다
        if (wait) { on(drive.on ? '' : OPEN, 0); try { await wait; } catch (e) { if (kind === 'ppt' && !body) throw e; lost = from ? '' : say(e); } }
        if (kind === 'ppt' && !body) { on('드라이브에 올리는 중입니다', .1); await put(); if (!ask()) { on('PDF로 바꾸는 중입니다', .3); body = await drive.toPdf(src, title); } }
        else if (cloud && !lost && !from) up = put().catch(e => { lost = say(e); });
        let made = null; if (!ask()) { if (kind === 'file') made = { count: 0, size: file.size }; else if (kind === 'html') made = await shots(id, file, title, seen, on, ask); else { pdf = await (await paper()).readPdf(body || file); made = await pictures(id, pdf, split && to.role === 'board', to.role !== 'board', on, ask); } }
        if (!made) { await undo(); return null; }
        const { head, ...rest } = made, read = kind === 'file' ? {} : await learn(id, to.role, kind === 'html' ? { head } : { doc: pdf.doc, names: made.names });
        if (up) { on('드라이브에 보관하는 중입니다', 1); await up; }
        if (!src && kind !== 'html') await here.put(id, 'src', file);            // 원본은 드라이브에 갈 때까지 이 기기에 둔다
        await sh.setDeck(id, { title, ...to, ...rest, ...read, kind, name: file.name, t: store.now(), ...(src ? { file: src } : {}), ...(from ? { mine: true } : {}) });
        if (src && !from) drive.home(sh.set(to.set)).then(v => sh.setDir(to.set, v)).catch(() => {});
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        return { id, lost };
      } catch (e) { await undo(); throw e; } finally { if (pdf) pdf.doc.destroy(); }
    },
    /* 이 기기에 없는 자료 받기. room이 있으면 열려 있는 수업에서, 없으면 드라이브에서 */
    async bring(l, room, on, ask) {
      const wait = room ? null : link(), { id, box, from, ...tag } = l; let pdf = null;
      try {
        if (l.kind === 'html') {
          if (!room) { on(drive.on ? '' : OPEN, 0); await wait; on('드라이브에서 받는 중입니다', .05); } const b = room ? new Blob(await Promise.all(Array.from({ length: l.cut }, (_, k) => pic(store, room, box + k))), { type: 'text/html' }) : await drive.get(l.file), made = await shots(id, b, l.title, null, on, ask);
          if (!made) { await here.drop(id); return null; } if (!room) { const { live, ...rest } = tag, { head, ...now } = made; await sh.setDeck(id, { ...rest, ...now, ...await learn(id, l.role, { head }) }); } return { id };
        }
        if (room) { for (let n = 0; n < l.count; n++) { if (ask()) { await here.drop(id); return null; } await here.put(id, n, await pic(store, room, box + n)); on(`${n + 1} / ${l.count}쪽`, (n + 1) / l.count); } return { id }; }
        on(drive.on ? '' : OPEN, 0); await wait; on('드라이브에서 받는 중입니다', .05); pdf = await (await paper()).readPdf(await print(l.kind, l.file, l.title));
        const made = await pictures(id, pdf, !!l.names, l.role !== 'board', on, ask); if (!made) { await here.drop(id); return null; }
        const changed = made.count !== l.count || (made.names || '') !== (l.names || ''), read = changed || l.read == null ? await learn(id, l.role, { doc: pdf.doc, names: made.names }) : {};      // changed: 드라이브에서 파일을 새 판으로 바꿔 두었을 때
        if (changed) { const { names, ...rest } = tag; await sh.setDeck(id, { ...rest, ...made, ...read }); } else if (read.read != null) await sh.patch(id, read);
        return { id };
      } catch (e) { await here.drop(id).catch(() => {}); throw e; } finally { if (pdf) pdf.doc.destroy(); }
    },
    /* 글을 아직 읽지 않았거나 다시 읽을 자료. 원본이 드라이브에 있으면 받아 온다 */
    async study(x, on = () => {}) {
      const wait = x.file ? link() : null; on(wait && !drive.on ? OPEN : '', 0); await wait; on('글을 읽는 중입니다', .3); const b = x.file ? await print(x.kind, x.file, x.title) : await own(x); if (!b) throw fault('이 기기에 원본이 없습니다. 자료를 넣은 기기에서 눌러 주세요.');
      const { doc } = await (await paper()).readPdf(b); try { const r = await learn(x.id, x.role, { doc, names: x.names }); if (r.read == null) throw fault('이 파일의 글을 읽지 못했습니다.'); await sh.patch(x.id, r); return { id: x.id, ...r }; } finally { doc.destroy(); }
    },
    /* 이 기기에만 있던 원본을 드라이브로 */
    async safe(l, on) {
      const wait = link(), set = l.set || l.id; on(drive.on ? '' : OPEN, 0); await wait; const b = await own(l); if (!b) throw fault('이 기기에 원본이 없습니다. 자료를 넣은 기기에서 눌러 주세요.');
      on('드라이브에 보관하는 중입니다', .5); await sh.patch(l.id, { file: await drive.put(b, l.name || l.title + '.pdf', l.id, sh.set(set)) }); await here.cut(l.id, 'src'); drive.home(sh.set(set)).then(v => sh.setDir(set, v)).catch(() => {}); return { id: l.id };
    },
    /* 원본 파일 그대로. 드라이브에 있으면 link()를 먼저 불러 둔다 */
    own, orig: async l => await own(l) || (l.file ? drive.get(l.file) : Promise.reject(fault('이 기기에 원본이 없습니다. 자료를 넣은 기기에서 받아 주세요.'))),
    async remove(id) { await sh.dropDeck(id); await here.drop(id).catch(() => {}); },      // 드라이브의 원본은 선생님 것이라 건드리지 않는다
    async removeSet(s) { await sh.dropSet(s); for (const x of s.items) await here.drop(x.id).catch(() => {}); },
    async clean({ decks, parts }, have) {                    // 다른 기기에서 지운 자료와, 넣다 만 지 한 시간 넘은 자료를 이 기기에서 치운다
      const old = parts.filter(x => x.t < store.now() - 3600000).map(x => x.id), live = [...decks, ...parts].map(x => x.id).filter(id => !old.includes(id));
      for (const id of old) sh.dropDeck(id).catch(() => {}); for (const id of have.keys()) if (!live.includes(id)) await here.drop(id).catch(() => {});
    },
    /* 목록에 놓을 작은 표지. 첫 쪽으로 한 번 만들어 이 기기에 둔다 */
    async face(id) {
      const old = await here.get(id, 't'); if (old) return old; const b = await here.get(id, 0); if (!b) return null;
      const im = new Image(), u = im.src = URL.createObjectURL(b), cv = document.createElement('canvas');
      try { await im.decode(); const k = Math.min(1, 640 / im.naturalWidth); cv.width = im.naturalWidth * k; cv.height = Math.min(480, im.naturalHeight * k); const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, im.naturalWidth * k, im.naturalHeight * k); const t = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .86)); await here.put(id, 't', t).catch(() => {}); return t; }
      finally { URL.revokeObjectURL(u); cv.width = cv.height = 1; }
    },

    /* 수업을 끝내는 단추를 누른 순간에 부른다. 구글 창이 필요하면 지금 띄워 두고, 보관은 수업을 다 닫은 뒤에 한다 */
    warm() { if (!drive.on) (hot = link()).catch(() => {}); },
    /* 끝난 수업의 필기를 PDF로 드라이브에. 화면을 막지 않고 뒤에서 하나씩 한다. jobs: 「수업/반」 → { text, far 0~1, done, ok, bad, blob, file } */
    keep(set, c) {
      const id = set + '/' + c.key, old = jobs.get(id); if (old && !old.done) return; const wait = hot && !drive.on ? hot : link(); hot = null; wait.catch(() => {});      // 미리 띄운 창이 있으면 그 결과를 기다린다. 창을 닫았으면 또 띄우지 않는다
      jobs.set(id, { text: drive.on ? '보관할 차례를 기다리고 있습니다' : OPEN, far: 0 }); line.push({ id, set, c, wait }); self.tell(); if (!busy) (async () => { busy = true; while (line.length) await one(line.shift()); busy = false; self.tell(); })();
    }
  };
  async function one({ id, set, c, wait }) {
    const tell = (text, far, o = {}) => { jobs.set(id, { text, far, ...o }); self.tell(); }; let l = null;
    try {
      await wait; tell('필기를 모으고 있습니다', .05); const s = sh.set(set); if (!s) return tell('지운 수업입니다', 1, { done: true }); const [ink, old] = await Promise.all([sh.ink(s.board, c.key), sh.kept(set, c.key)]), t = store.now(), day = today(), mark = sign(ink); if (!ink.length) return tell('쓴 글씨가 없습니다', 1, { done: true });
      if (old && old.sign === mark && await drive.there(old.file)) { await sh.setKept(set, c.key, { ...old, t }); return tell('드라이브에 보관되어 있습니다', 1, { done: true, ok: true, file: old.file }); }      // 새로 쓴 것이 없다
      const used = new Set(ink.map(x => spot(s.board, x.s)[0])), have = await here.all(); if (s.board.some(p => used.has(p.id) && p.kind !== 'made' && (have.get(p.id) || 0) < p.count)) throw fault('이 기기에 이 수업의 자료가 없습니다. 「이 기기로 받기」를 누른 뒤 다시 보관해 주세요.');
      l = await find(s); const b = await (await import('./keep.js')).book(l, ink, (n, all) => tell(`필기를 PDF로 만들고 있습니다 (${n} / ${all})`, .1 + .6 * n / all)); tell('드라이브에 보내고 있습니다', .8);
      const file = await drive.keep(b, `${c.name} ${s.title} ${day}.pdf`, s, old && old.day === day ? old.file : null); await sh.setKept(set, c.key, { file, day, t, sign: mark }); drive.home(s).then(v => sh.setDir(set, v)).catch(() => {}); tell('드라이브에 보관했습니다', 1, { done: true, ok: true, file, blob: b });
    } catch (e) { console.warn('[보관]', e); tell(say(e), 0, { done: true, bad: true }); } finally { if (l) l.close(); }
  }
  return self;
}
