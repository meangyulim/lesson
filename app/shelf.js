// 선생님의 책꽂이: 수업 묶음, 반 목록, 반별 글씨, 대본, 하던 수업. 모두 saved/{선생님} 아래에 있고 본인만 읽는다.
//   sets/{수업}: { title, subject 과목, t } 수업 이름표 · hide/{예시}: 숨긴 예시 · dirs/{수업}: 드라이브 폴더 번호
//   decks/{자료}: { title, set 수업, role board·me·pupil, at 순서, kind, count, light, names, size, name, t, file 드라이브 파일 번호, mine 내 파일, part 넣는 중 } 이름표만 있다. 쪽 그림은 선생님 기기에, 원본은 드라이브에
//     수업에 넣지 않던 때의 자료에는 set이 없다. 그 자료는 자료 하나짜리 수업이고, 수업 번호가 자료 번호와 같다. 만들어 둔 예시(lessons/)도 그렇다
//   classes/{반}: 이름 · classOf/{반}: 과목(없으면 모든 과목에 보인다) · 반 이름표 prep은 「수업 준비」
//   ink/{자료}/{반}/{쪽}/{획} · notes/{자료}/{쪽}: 그 쪽에 적은 대본 · notes/{대본 파일}/{슬라이드 번호}: 파일에서 나눈 대본
//   read/{자료}: 글을 읽어 둔 것. 칠판에 띄울 것은 { no 쪽마다 찍힌 번호, head 쪽마다 제목 }, 대본은 { say: [{ n 슬라이드, page 대본의 몇째 쪽, head 제목 }] }. 한 줄짜리 글(JSON)로 둔다. 읽었는지는 decks/{자료}/read에 적는다(대본이면 슬라이드 수)
//   when/{수업}/{반}: { t 때, at 자료, n 그 자료의 몇째 쪽, c 획 수 } · open: 하던 수업
//   drive: 드라이브 「수업 자료」 폴더 번호(연결한 적이 있을 때) · kept/{수업}/{반}: { file, day, t, sign } 필기를 드라이브에 보관한 때. sign은 그때 글씨의 지문이라 새로 쓴 것이 없으면 다시 보내지 않는다
import { unpack } from './sync.js';
import { newId } from './stroke.js';
import { lay } from './parts.js';
const id = (p = 'c') => p + Math.random().toString(36).slice(2, 9), kids = v => Object.entries(v || {});

// made: 만들어 둔 예시 수업(catalog.json)
export function shelf(store, uid, made = []) {
  const at = p => `saved/${uid}/${p}`, own = id => made.some(m => m.id === id); let tags = {}, sets = {}, hide = {}, dirs = {};
  const list = () => {
    const out = new Map(kids(sets).map(([id, v]) => [id, { subject: '', ...v, id, items: [] }])), put = (set, x, base) => { if (!out.has(set)) out.set(set, { subject: '', t: 0, ...base, id: set, items: [] }); out.get(set).items.push(x); };
    for (const m of made) if (!hide[m.id]) { put(m.id, { role: 'board', at: 0, t: 0, ...tags[m.id], id: m.id, kind: 'made', title: m.title, count: m.count }, { title: `${m.no} ${m.title}`, subject: m.subject }); out.get(m.id).made = true; }
    for (const [id, v] of kids(tags)) if (!v.part && !own(id)) put(v.set || id, { role: 'board', at: v.t, ...v, id }, { title: v.title, t: v.t });
    for (const s of out.values()) { s.dir = dirs[s.id] || ''; s.items.sort((a, b) => a.at - b.at || a.t - b.t); s.board = lay(s.items.filter(x => x.role === 'board' && x.count)); }      // board: 칠판에 차례로 띄울 것
    return [...out.values()].sort((a, b) => a.title.localeCompare(b.title, 'ko', { numeric: true }));
  };
  const self = {
    tied: '', list, set: id => list().find(s => s.id === id),      // tied: 드라이브를 연결한 적이 있으면 「수업 자료」 폴더 번호
    async look() {
      const [classes, of, when, open, decks, labels, gone, kept, drive, folders] = await Promise.all(['classes', 'classOf', 'when', 'open', 'decks', 'sets', 'hide', 'kept', 'drive', 'dirs'].map(p => store.get(at(p)))); tags = decks || {}; sets = labels || {}; hide = gone || {}; dirs = folders || {}; this.tied = drive || '';
      const all = kids(tags).filter(([id]) => !own(id)).map(([id, v]) => ({ id, ...v }));
      return { open, when: when || {}, kept: kept || {}, drive: drive || '', sets: list(), hidden: made.filter(m => hide[m.id]), parts: all.filter(x => x.part), decks: all.filter(x => !x.part), classes: kids(classes).map(([key, name]) => ({ key, name: String(name), of: (of || {})[key] || '' })).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })) };
    },
    sent: async (room, count) => { const h = await store.get(`rooms/${room}/have`).catch(() => null) || {}; return Object.values(h).filter(Boolean).length >= count; },      // 열려 있는 수업에 쪽 그림이 다 있는지
    // 수업
    async saveSet(id, { title, subject = '' }) { const v = sets[id] = { ...sets[id], title, subject, t: (sets[id] || {}).t || store.now() }; await store.set(at('sets/' + id), v); return id; },
    newSet: v => self.saveSet(id('set-'), v), named: id => !!sets[id],      // 이름표를 따로 적어 둔 수업인지
    // 수업을 지우면 거기에 쓴 글씨와 대본도 지운다. 만들어 둔 예시는 숨기기만 한다
    async dropSet(s) {
      const o = {}; for (const k of ['sets', 'when', 'kept', 'dirs']) o[`${k}/${s.id}`] = null; for (const x of s.items) for (const k of ['decks', 'ink', 'notes', 'read']) o[`${k}/${x.id}`] = null; for (const x of s.items) { delete tags[x.id]; if (own(x.id)) { o['hide/' + x.id] = true; hide[x.id] = true; } } delete sets[s.id];
      await store.update(at(''), o);
    },
    setDir: (id, v) => dirs[id] === v ? null : store.set(at('dirs/' + id), dirs[id] = v),
    showAll() { hide = {}; return store.set(at('hide'), null); },
    // 자료
    setDeck(id, v) { tags[id] = v; return store.set(at('decks/' + id), v); },
    patch(id, o) { tags[id] = { ...tags[id], ...o }; return store.update(at('decks/' + id), o); },
    // 자리를 옮기면 읽어 둔 것을 버린다. 대본이었으면 나눈 글도 함께 버린다
    move(id, role, n) { const was = tags[id], o = { [`decks/${id}/role`]: role, [`decks/${id}/at`]: n, [`decks/${id}/read`]: null, ['read/' + id]: null }; if (was.role === 'me' && was.read) o['notes/' + id] = null; const { read, ...rest } = was; tags[id] = { ...rest, role, at: n }; return store.update(at(''), o); },
    order(ids) { const o = {}; ids.forEach((id, i) => { o[`${id}/at`] = i + 1; tags[id] = { ...tags[id], at: i + 1 }; }); return store.update(at('decks'), o); },
    async dropDeck(id) { delete tags[id]; if (own(id)) { hide[id] = true; await store.set(at('hide/' + id), true); } await store.update(at(''), Object.fromEntries(['decks', 'ink', 'notes', 'read'].map(k => [`${k}/${id}`, null]))); },
    // 반
    async addClass(name, of = '') { const key = id(); await store.update(at(''), { ['classes/' + key]: name, ...(of ? { ['classOf/' + key]: of } : {}) }); return key; },
    nameClass: (key, name) => store.set(at('classes/' + key), name),
    // 반을 지우면 그 반의 글씨도 모든 수업에서 지운다
    async dropClass(key) {
      const o = { ['classes/' + key]: null, ['classOf/' + key]: null }, when = await store.get(at('when')) || {};
      for (const l of new Set([...made.map(m => m.id), ...Object.keys(tags), ...Object.keys(sets), ...Object.keys(when)])) for (const k of ['ink', 'when', 'kept']) o[`${k}/${l}/${key}`] = null;
      await store.update(at(''), o);
    },
    linked(id) { this.tied = id; return store.set(at('drive'), id); }, kept: (set, key) => store.get(at(`kept/${set}/${key}`)), setKept: (set, key, v) => store.set(at(`kept/${set}/${key}`), v),
    // 글씨: 자료마다 따로 둔 것을 수업의 쪽 번호로 바꿔 모은다. parts는 lay()를 거친 자료 목록
    async ink(parts, key) {
      const out = []; for (const [p, v] of await Promise.all(parts.map(async p => [p, await store.get(at(`ink/${p.id}/${key}`))]))) for (const [n, l] of kids(v)) if (+n < p.count) for (const [i, s] of kids(l)) out.push(unpack(i, +n + p.from, s));
      return out;
    },
    async seed(parts) { return (await this.ink(parts, 'prep')).map(s => ({ ...s, i: newId() })); },      // 「수업 준비」에서 쓴 글씨를 새 이름으로 베낀다
    clear(s, key) { const o = { [`when/${s.id}/${key}`]: null, [`kept/${s.id}/${key}`]: null }; for (const x of s.items) o[`ink/${x.id}/${key}`] = null; return store.update(at(''), o); },
    forget: open => store.update('/', { ['rooms/' + open.room]: null, [at('open')]: null }),
    meta: room => store.get(`rooms/${room}/meta`),
    // 대본: 자료마다 적어 둔 글. cb({ 자료: { 번호: 글 } })
    notes(ids, cb) { const got = {}, offs = ids.map(id => store.onValue(at('notes/' + id), v => { got[id] = v || {}; cb(got); }, () => {})); return () => offs.forEach(f => f()); },
    async reads(items) { return new Map((await Promise.all(items.filter(x => x.read).map(x => store.get(at('read/' + x.id)).then(v => [x.id, v && JSON.parse(v)], () => [x.id, null])))).filter(x => x[1])); },
    setRead: (id, v, notes) => store.update(at(''), { ['read/' + id]: JSON.stringify(v), ...(notes ? { ['notes/' + id]: notes } : {}) }),
    setNote: (item, n, text) => store.set(at(`notes/${item}/${n}`), text.trim() ? text : null)
  };
  return self;
}
