// 자료 창고. 고른 파일을 쪽 그림으로 바꿔 이 기기에 두고, 원본과 끝난 수업의 필기는 선생님 드라이브에 둔다.
// 드라이브를 쓰는 일은 맨 앞에서 drive.link()를 부른다. 구글 창은 단추를 누른 그 순간에만 띄울 수 있다.
import { pocket, pic } from './deck.js';
const paper = () => import('./pages.js'), today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const OPEN = '구글 창에서 허용해 주세요', sign = ink => { let h = 7; for (const s of ink.map(s => s.i).sort()) for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return ink.length + '.' + (h >>> 0).toString(36); };

// pick(): 구글의 파일 고르는 창. 아직 켜지 않았으면 없다
export function openStock({ store, uid, sh, drive, find, why, pick }) {
  const here = pocket(uid), say = e => e && e.say || why(e), link = () => drive.link().then(() => drive.root()).then(id => sh.linked(id));      // 폴더까지 만들어 봐야 권한을 제대로 받았는지 안다
  const pictures = async (id, pdf, split, on, ask) => { const m = await paper(); return m.draw({ doc: pdf.doc, list: m.order(pdf.tall, split), put: (n, b) => here.put(id, n, b).catch(() => { throw Object.assign(new Error('full'), { say: '이 기기에 남은 자리가 없습니다. 안 쓰는 자료를 지운 뒤 다시 해 주세요.' }); }), on: (n, all) => on(`${n} / ${all}쪽`, n / all), ask }); };
  const print = (kind, id, title) => kind === 'ppt' ? drive.toPdf(id, title) : kind === 'slide' ? drive.print(id) : drive.get(id);      // 드라이브에 있는 것을 PDF로 받는다
  const line = [], jobs = new Map(); let busy = false, hot = null;
  const self = {
    drive, here, say, link, pick, jobs, tell() {},
    async read(file) { const m = await paper(), kind = m.kind(file); return { file, kind, pdf: kind === 'pdf' ? await m.readPdf(file) : null }; },
    /* 구글 창에서 고른 파일 읽기. 고른 파일만 열 수 있게 된다 */
    async fetch({ id, token, left }, on) {
      if (token) drive.use(token, left || 3600); on('드라이브에서 받는 중입니다', .2); const f = await drive.info(id); if (!['pdf', 'ppt', 'slide'].includes(f.kind)) throw Object.assign(new Error('kind'), { say: 'PDF, PPT, 구글 슬라이드만 가져올 수 있습니다.' });
      if (f.kind === 'ppt') on('PDF로 바꾸는 중입니다', .5); return { file: { name: f.name }, kind: f.kind, from: id, title: f.name.replace(/\.(pdf|pptx?)$/i, ''), pdf: await (await paper()).readPdf(await print(f.kind, id, f.name)) };
    },

    /* 새 자료 넣기. safe: 원본을 드라이브에 둔다(PPT는 드라이브가 있어야 바꿀 수 있다). from: 이미 선생님 드라이브에 있던 파일. 그만두면 null */
    async add({ file, kind, pdf, title, split, safe, from }, on, ask) {
      const wait = safe || from ? link() : null, id = 'deck-' + Math.random().toString(36).slice(2, 12); let src = from || null, up = null, lost = '';
      const undo = async () => { await Promise.allSettled([up, here.drop(id)]); sh.dropDeck(id).catch(() => {}); if (src && src !== from) drive.drop(src).catch(() => {}); };      // 선생님이 원래 두었던 파일은 건드리지 않는다
      try {
        sh.setDeck(id, { title, part: true, t: store.now() }).catch(() => {});      // 넣다가 창이 닫히면 나중에 치울 수 있게 먼저 적어 둔다
        if (wait) { on(drive.on ? '' : OPEN, 0); try { await wait; } catch (e) { if (kind === 'ppt' && !pdf) throw e; lost = from ? '' : say(e); } }
        if (kind === 'ppt' && !pdf) { on('드라이브에 올리는 중입니다', .1); src = await drive.put(file, file.name, id); if (!ask()) { on('PDF로 바꾸는 중입니다', .3); pdf = await (await paper()).readPdf(await drive.toPdf(src, title)); } }
        else if (wait && !lost && !from) up = drive.put(file, file.name, id).then(v => { src = v; }, e => { lost = say(e); });
        const made = ask() ? null : await pictures(id, pdf, split, on, ask); if (!made) { await undo(); return null; }
        if (up) { on('드라이브에 보관하는 중입니다', 1); await up; }
        if (!src) await here.put(id, 'src', file);            // 원본은 드라이브에 갈 때까지 이 기기에 둔다
        await sh.setDeck(id, { title, ...made, kind, name: file.name, t: store.now(), ...(src ? { file: src } : {}), ...(from ? { mine: true } : {}) });
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        return { id, lost };
      } catch (e) { await undo(); throw e; } finally { if (pdf) pdf.doc.destroy(); }
    },
    /* 이 기기에 없는 자료 받기. room이 있으면 열려 있는 수업에서, 없으면 드라이브에서 */
    async bring(l, room, on, ask) {
      const wait = room ? null : link(), { id, ...tag } = l; let pdf = null;
      try {
        if (room) { for (let n = 0; n < l.count; n++) { if (ask()) { await here.drop(id); return null; } await here.put(id, n, await pic(store, room, n)); on(`${n + 1} / ${l.count}쪽`, (n + 1) / l.count); } return { id }; }
        on(drive.on ? '' : OPEN, 0); await wait; on('드라이브에서 받는 중입니다', .05); pdf = await (await paper()).readPdf(await print(l.kind, l.file, l.title));
        const made = await pictures(id, pdf, !!l.names, on, ask); if (!made) { await here.drop(id); return null; }
        if (made.count !== l.count || (made.names || '') !== (l.names || '')) { const { names, ...rest } = tag; await sh.setDeck(id, { ...rest, ...made }); }      // 드라이브에서 파일을 새 판으로 바꿔 두었을 때
        return { id };
      } catch (e) { await here.drop(id).catch(() => {}); throw e; } finally { if (pdf) pdf.doc.destroy(); }
    },
    /* 이 기기에만 있던 원본을 드라이브로 */
    async safe(l, on) {
      const wait = link(), { id, ...tag } = l; on(drive.on ? '' : OPEN, 0); await wait; const b = await here.get(id, 'src'); if (!b) throw Object.assign(new Error('src'), { say: '이 기기에 원본이 없습니다. 자료를 넣은 기기에서 눌러 주세요.' });
      on('드라이브에 보관하는 중입니다', .5); await sh.setDeck(id, { ...tag, file: await drive.put(b, l.name || l.title + '.pdf', id) }); await here.cut(id, 'src'); return { id };
    },
    async remove(id) { await sh.dropDeck(id); await here.drop(id).catch(() => {}); },      // 드라이브의 원본은 선생님 것이라 건드리지 않는다
    async clean({ decks, parts }, have) {                    // 다른 기기에서 지운 자료와, 넣다 만 지 한 시간 넘은 자료를 이 기기에서 치운다
      const old = parts.filter(x => x.t < store.now() - 3600000).map(x => x.id), live = [...decks, ...parts].map(x => x.id).filter(id => !old.includes(id));
      for (const id of old) sh.dropDeck(id).catch(() => {}); for (const id of have.keys()) if (!live.includes(id)) await here.drop(id).catch(() => {});
    },
    /* 책꽂이에 세울 작은 표지. 첫 쪽으로 한 번 만들어 이 기기에 둔다 */
    async face(id) {
      const old = await here.get(id, 't'); if (old) return old; const b = await here.get(id, 0); if (!b) return null;
      const im = new Image(), u = im.src = URL.createObjectURL(b), cv = document.createElement('canvas');
      try { await im.decode(); const k = Math.min(1, 640 / im.naturalWidth, 480 / im.naturalHeight); cv.width = im.naturalWidth * k; cv.height = im.naturalHeight * k; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height); const t = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .86)); await here.put(id, 't', t).catch(() => {}); return t; }
      finally { URL.revokeObjectURL(u); cv.width = cv.height = 1; }
    },

    /* 수업을 끝내는 단추를 누른 순간에 부른다. 구글 창이 필요하면 지금 띄워 두고, 보관은 수업을 다 닫은 뒤에 한다 */
    warm() { if (!drive.on) (hot = link()).catch(() => {}); },
    /* 끝난 수업의 필기를 PDF로 드라이브에. 화면을 막지 않고 뒤에서 하나씩 한다. jobs: 「차시/반」 → { text, far 0~1, done, ok, bad, blob, file } */
    keep(lesson, c) {
      const id = lesson + '/' + c.key, old = jobs.get(id); if (old && !old.done) return; const wait = hot && !drive.on ? hot : link(); hot = null; wait.catch(() => {});      // 미리 띄운 창이 있으면 그 결과를 기다린다. 창을 닫았으면 또 띄우지 않는다
      jobs.set(id, { text: drive.on ? '보관할 차례를 기다리고 있습니다' : OPEN, far: 0 }); line.push({ id, lesson, c, wait }); self.tell(); if (!busy) (async () => { busy = true; while (line.length) await one(line.shift()); busy = false; self.tell(); })();
    }
  };
  async function one({ id, lesson, c, wait }) {
    const tell = (text, far, o = {}) => { jobs.set(id, { text, far, ...o }); self.tell(); }; let l = null;
    try {
      await wait; tell('필기를 모으고 있습니다', .05); const [ink, old] = await Promise.all([sh.ink(lesson, c.key), sh.kept(lesson, c.key)]), t = store.now(), day = today(), s = sign(ink); if (!ink.length) return tell('쓴 글씨가 없습니다', 1, { done: true });
      if (old && old.sign === s && await drive.there(old.file)) { await sh.setKept(lesson, c.key, { ...old, t }); return tell('드라이브에 보관되어 있습니다', 1, { done: true, ok: true, file: old.file }); }      // 새로 쓴 것이 없다
      l = await find(lesson); if (l.deck && ((await here.all()).get(lesson) || 0) < l.count) throw Object.assign(new Error('lack'), { say: '이 기기에 이 자료가 없습니다. 「이 기기로 받기」를 누른 뒤 다시 보관해 주세요.' });
      const b = await (await import('./keep.js')).book(l, ink, (n, all) => tell(`필기를 PDF로 만들고 있습니다 (${n} / ${all})`, .1 + .6 * n / all)); tell('드라이브에 보내고 있습니다', .8);
      const file = await drive.keep(b, `${l.title} ${day}.pdf`, c, old && old.day === day ? old.file : null); await sh.setKept(lesson, c.key, { file, day, t, sign: s }); tell('드라이브에 보관했습니다', 1, { done: true, ok: true, file, blob: b });
    } catch (e) { console.warn('[보관]', e); tell(say(e), 0, { done: true, bad: true }); } finally { if (l && l.deck) l.close(); }
  }
  return self;
}
