// 자료 창고. 고른 파일을 쪽 그림으로 바꿔 이 기기에 두고, 원본과 끝난 수업의 필기는 선생님 드라이브에 둔다.
// 드라이브를 쓰는 일은 맨 앞에서 drive.link()를 부른다. 구글 창은 단추를 누른 그 순간에만 띄울 수 있다.
import { pocket, pic } from './deck.js';
const paper = () => import('./pages.js'), today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const OPEN = '구글 창에서 허용해 주세요';

export function openStock({ store, uid, sh, drive, find, why }) {
  const here = pocket(uid), say = e => e && e.say || why(e), link = () => drive.link().then(() => drive.root()).then(id => sh.linked(id));      // 폴더까지 만들어 봐야 권한을 제대로 받았는지 안다
  const pictures = async (id, pdf, split, on, ask) => { const m = await paper(); return m.draw({ doc: pdf.doc, list: m.order(pdf.tall, split), put: (n, b) => here.put(id, n, b).catch(() => { throw Object.assign(new Error('full'), { say: '이 기기에 남은 자리가 없습니다. 안 쓰는 자료를 지운 뒤 다시 해 주세요.' }); }), on: (n, all) => on(`${n} / ${all}쪽`, n / all), ask }); };
  const self = {
    drive, here, say, link, job: null, tell() {},
    async read(file) { const m = await paper(), kind = m.kind(file); return { file, kind, pdf: kind === 'pdf' ? await m.readPdf(file) : null }; },

    /* 새 자료 넣기. safe: 원본을 드라이브에 둔다(PPT는 드라이브가 있어야 바꿀 수 있다). 그만두면 null */
    async add({ file, kind, pdf, title, split, safe }, on, ask) {
      const wait = safe ? link() : null, id = 'deck-' + Math.random().toString(36).slice(2, 12); let src = null, up = null, lost = '';
      const undo = async () => { await Promise.allSettled([up, here.drop(id)]); sh.dropDeck(id).catch(() => {}); if (src) drive.drop(src).catch(() => {}); };
      try {
        sh.setDeck(id, { title, part: true, t: store.now() }).catch(() => {});      // 넣다가 창이 닫히면 나중에 치울 수 있게 먼저 적어 둔다
        if (wait) { on(drive.on ? '' : OPEN, 0); try { await wait; } catch (e) { if (kind === 'ppt') throw e; lost = say(e); } }
        if (kind === 'ppt') { on('드라이브에 올리는 중입니다', .1); src = await drive.put(file, file.name, id); if (!ask()) { on('PDF로 바꾸는 중입니다', .3); pdf = await (await paper()).readPdf(await drive.toPdf(src, title)); } }
        else if (wait && !lost) up = drive.put(file, file.name, id).then(v => { src = v; }, e => { lost = say(e); });
        const made = ask() ? null : await pictures(id, pdf, split, on, ask); if (!made) { await undo(); return null; }
        if (up) { on('드라이브에 보관하는 중입니다', 1); await up; }
        if (!src) await here.put(id, 'src', file);            // 원본은 드라이브에 갈 때까지 이 기기에 둔다
        await sh.setDeck(id, { title, ...made, kind, name: file.name, t: store.now(), ...(src ? { file: src } : {}) });
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        return { id, lost };
      } catch (e) { await undo(); throw e; } finally { if (pdf) pdf.doc.destroy(); }
    },
    /* 이 기기에 없는 자료 받기. room이 있으면 열려 있는 수업에서, 없으면 드라이브에서 */
    async bring(l, room, on, ask) {
      const wait = room ? null : link(), { id, ...tag } = l; let pdf = null;
      try {
        if (room) { for (let n = 0; n < l.count; n++) { if (ask()) { await here.drop(id); return null; } await here.put(id, n, await pic(store, room, n)); on(`${n + 1} / ${l.count}쪽`, (n + 1) / l.count); } return { id }; }
        on(drive.on ? '' : OPEN, 0); await wait; on('드라이브에서 받는 중입니다', .05); pdf = await (await paper()).readPdf(l.kind === 'ppt' ? await drive.toPdf(l.file, l.title) : await drive.get(l.file));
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

    /* 끝난 수업의 필기를 PDF로 드라이브에. 화면을 막지 않고 뒤에서 한다 */
    async keep(lesson, c) {
      if (self.job && !self.job.done) return; const wait = link(), tell = (text, o = {}) => { self.job = { text, ...o }; self.tell(); }; tell(`${c.name} 필기를 모으는 중입니다`);
      let l = null; try {
        await wait; const [ink, old] = await Promise.all([sh.ink(lesson, c.key), sh.kept(lesson, c.key)]); if (!ink.length) return tell(`${c.name}에 쓴 글씨가 없습니다`, { done: true }); l = await find(lesson); const t = store.now(), day = today();
        const b = await (await import('./keep.js')).book(l, ink, (n, all) => tell(`${c.name} 필기를 PDF로 만드는 중입니다 (${n} / ${all})`)); tell(`${c.name} 필기를 드라이브에 보내는 중입니다`);
        const file = await drive.keep(b, `${l.title} ${day}.pdf`, c, old && old.day === day ? old.file : null); await sh.setKept(lesson, c.key, { file, day, t }); tell(`${c.name} 필기를 드라이브에 보관했습니다. 「수업 자료 → 필기 → ${c.name}」에 있습니다.`, { done: true, ok: true });
      } catch (e) { tell(`${c.name} 필기를 보관하지 못했습니다. ${say(e)}`, { done: true, bad: true }); } finally { if (l && l.deck) l.close(); }
    }
  };
  return self;
}
