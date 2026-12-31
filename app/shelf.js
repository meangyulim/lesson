// 선생님의 책꽂이: 반 목록, 반별 글씨, 대본, 하던 수업. 모두 saved/{선생님} 아래에 있고 본인만 읽는다.
//   반 이름표 prep은 「수업 준비」
//   classes/{반}: 이름 · when/{차시}/{반}: { t 때, n 장면, c 획 수 } · ink/{차시}/{반}/{장면}/{획}
//   notes/{차시}/{장면}: 대본 · open: 하던 수업
import { unpack } from './sync.js';
import { newId } from './stroke.js';
const id = () => 'c' + Math.random().toString(36).slice(2, 9);

export function shelf(store, uid) {
  const at = p => `saved/${uid}/${p}`;
  return {
    async look() {
      const [classes, when, open] = await Promise.all(['classes', 'when', 'open'].map(p => store.get(at(p))));
      return { open, when: when || {}, classes: Object.entries(classes || {}).map(([key, name]) => ({ key, name: String(name) })).sort((a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true })) };
    },
    async addClass(name) { const key = id(); await store.set(at('classes/' + key), name); return key; },
    // 반을 지우면 그 반의 글씨도 모든 차시에서 지운다
    async dropClass(key) {
      const o = { ['classes/' + key]: null };
      for (const l of Object.keys(await store.get(at('when')) || {})) { o[`ink/${l}/${key}`] = null; o[`when/${l}/${key}`] = null; }
      await store.update(at(''), o);
    },
    async ink(lesson, key) {
      const out = [];
      for (const [s, l] of Object.entries(await store.get(at(`ink/${lesson}/${key}`)) || {})) for (const [i, v] of Object.entries(l || {})) out.push(unpack(i, +s, v));
      return out;
    },
    async seed(lesson) { return (await this.ink(lesson, 'prep')).map(s => ({ ...s, i: newId() })); },      // 「수업 준비」에서 쓴 글씨를 새 이름으로 베낀다
    clear: (lesson, key) => store.update(at(''), { [`ink/${lesson}/${key}`]: null, [`when/${lesson}/${key}`]: null }),
    forget: open => store.update('/', { ['rooms/' + open.room]: null, [at('open')]: null }),
    notes: (lesson, cb) => store.onValue(at('notes/' + lesson), v => cb(v || {}), () => {}),
    setNote: (lesson, n, text) => store.set(at(`notes/${lesson}/${n}`), text.trim() ? text : null)
  };
}
