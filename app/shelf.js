// 선생님의 책꽂이: 반 목록, 반별 글씨, 대본, 하던 수업. 모두 saved/{선생님} 아래에 있고 본인만 읽는다.
//   반 이름표 prep은 「수업 준비」
//   classes/{반}: 이름 · when/{차시}/{반}: { t 때, n 장면, c 획 수 } · ink/{차시}/{반}/{장면}/{획}
//   notes/{차시}/{장면}: 대본 · open: 하던 수업 · drive: 드라이브 「수업 자료」 폴더 번호(연결한 적이 있을 때)
//   decks/{자료}: { title, count, light, names, size, kind, name, t, file 드라이브 파일 번호, part 넣는 중 } 이름표만 있다. 쪽 그림은 선생님 기기에, 원본은 드라이브에
//   kept/{차시}/{반}: { file, day, t, sign } 필기를 드라이브에 보관한 때. sign은 그때 글씨의 지문이라 새로 쓴 것이 없으면 다시 보내지 않는다
import { unpack } from './sync.js';
import { newId } from './stroke.js';
const id = () => 'c' + Math.random().toString(36).slice(2, 9);

export function shelf(store, uid) {
  const at = p => `saved/${uid}/${p}`; let tags = {};
  return {
    tied: '',                                                // 드라이브를 연결한 적이 있으면 「수업 자료」 폴더 번호
    async look() {
      const [classes, when, open, decks, kept, drive] = await Promise.all(['classes', 'when', 'open', 'decks', 'kept', 'drive'].map(p => store.get(at(p)))); tags = decks || {}; this.tied = drive || '';
      const all = Object.entries(tags).map(([id, v]) => ({ id, ...v }));
      return { open, when: when || {}, kept: kept || {}, drive: drive || '', parts: all.filter(x => x.part), decks: all.filter(x => !x.part).sort((a, b) => b.t - a.t), classes: Object.entries(classes || {}).map(([key, name]) => ({ key, name: String(name) })).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })) };
    },
    async deck(id) { return tags[id] || (tags[id] = await store.get(at('decks/' + id))); },
    sent: async (room, count) => { const h = await store.get(`rooms/${room}/have`).catch(() => null) || {}; return Object.values(h).filter(Boolean).length >= count; },      // 열려 있는 수업에 쪽 그림이 다 있는지
    async addClass(name) { const key = id(); await store.set(at('classes/' + key), name); return key; },
    nameClass: (key, name) => store.set(at('classes/' + key), name),
    // 반을 지우면 그 반의 글씨도 모든 차시에서 지운다
    async dropClass(key) {
      const o = { ['classes/' + key]: null };
      for (const l of Object.keys(await store.get(at('when')) || {})) for (const k of ['ink', 'when', 'kept']) o[`${k}/${l}/${key}`] = null;
      await store.update(at(''), o);
    },
    setDeck(id, v) { tags[id] = v; return store.set(at('decks/' + id), v); },
    nameDeck(id, title) { if (tags[id]) tags[id].title = title; return store.set(at(`decks/${id}/title`), title); },
    // 자료를 지우면 그 자료에 쓴 글씨와 대본도 지운다
    dropDeck: id => store.update(at(''), Object.fromEntries(['decks', 'ink', 'when', 'notes', 'kept'].map(k => [`${k}/${id}`, null]))),
    linked(id) { this.tied = id; return store.set(at('drive'), id); }, kept: (lesson, key) => store.get(at(`kept/${lesson}/${key}`)), setKept: (lesson, key, v) => store.set(at(`kept/${lesson}/${key}`), v),
    async ink(lesson, key) {
      const out = [];
      for (const [s, l] of Object.entries(await store.get(at(`ink/${lesson}/${key}`)) || {})) for (const [i, v] of Object.entries(l || {})) out.push(unpack(i, +s, v));
      return out;
    },
    async seed(lesson) { return (await this.ink(lesson, 'prep')).map(s => ({ ...s, i: newId() })); },      // 「수업 준비」에서 쓴 글씨를 새 이름으로 베낀다
    clear: (lesson, key) => store.update(at(''), { [`ink/${lesson}/${key}`]: null, [`when/${lesson}/${key}`]: null, [`kept/${lesson}/${key}`]: null }),
    forget: open => store.update('/', { ['rooms/' + open.room]: null, [at('open')]: null }),
    notes: (lesson, cb) => store.onValue(at('notes/' + lesson), v => cb(v || {}), () => {}),
    setNote: (lesson, n, text) => store.set(at(`notes/${lesson}/${n}`), text.trim() ? text : null)
  };
}
