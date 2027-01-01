// 같은 컴퓨터의 두 창끼리 (연습·시험용). 인터넷이 없어도 된다. store-firebase.js와 같은 이름만 내놓는다.
// 주소에 &as=이름을 붙이면 다른 선생님으로 들어간다. 안 붙이면 관리하는 선생님이다.
import { getAt, setAt, Listeners } from './tree.js';
import { google } from './drive-local.js';
const KEY = 'lesson:local', FILES = 'lesson:local-drive', ROOM = /^\/*(rooms\/[^/]+)\/*$/;
// 파이어베이스가 받지 않는 것은 여기서도 받지 않는다: 빈 값(undefined), 숫자 아닌 숫자, 이름에 . # $ [ ] /
const sound = (v, at) => { if (v === undefined || typeof v === 'function' || typeof v === 'number' && !Number.isFinite(v)) throw new Error('넣을 수 없는 값: ' + at); if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (!k || /[.#$[\]/]/.test(k)) throw new Error('쓸 수 없는 이름: ' + at + '/' + k); sound(x, at + '/' + k); } };
const parse = (k, no) => { try { return JSON.parse(localStorage.getItem(k)) || no; } catch { return no; } };
// 쪽 그림과 드라이브 파일은 커서 localStorage에 들어가지 않는다. 브라우저의 파일 창고에 따로 둔다.
const cell = p => new URL('local-store/' + p.replace(/^\/+/, ''), location.href).href, box = () => caches.open(KEY);
const big = { get: async p => { const r = await (await box()).match(cell(p)); return r ? r.text() : null; }, set: async (p, v) => (await box()).put(cell(p), new Response(v)), async drop(p) { const c = await box(); for (const r of await c.keys()) if (r.url.startsWith(cell(p) + '/')) await c.delete(r); } };
const http = google({ read: () => parse(FILES, []), write: v => localStorage.setItem(FILES, JSON.stringify(v)), get: async id => (await (await box()).match(cell('drive/' + id))).blob(), put: async (id, b) => (await box()).put(cell('drive/' + id), new Response(b)), del: async id => (await box()).delete(cell('drive/' + id)) });

export async function open(role) {
  // 창마다 자료를 들고 있고 바뀐 자리만 서로 알린다. 통째로 덮어쓰면 동시에 쓸 때 한쪽 것이 사라진다.
  const ls = new Listeners(), ch = new BroadcastChannel(KEY), leave = new Set(); let tree = parse(KEY, {}), t = 0, got = null;
  const check = () => ls.check(tree), save = () => { clearTimeout(t); t = 0; localStorage.setItem(KEY, JSON.stringify(tree)); };
  const apply = ops => { for (const [p, v] of ops) tree = setAt(tree, p, v); t = t || setTimeout(save, 60); };
  ch.onmessage = ({ data: m }) => { if (m.ask) ch.postMessage({ tree }); else if (m.ops) { apply(m.ops); check(); } else if (got) got(m.tree); };
  const write = ops => { const to = ops.map(([p]) => p.split('/').filter(Boolean).join('/') + '/'); for (const a of to) if (to.some(b => b !== a && b.startsWith(a))) throw new Error('겹치는 자리에 한꺼번에 쓸 수 없음: ' + a); for (const [p, v] of ops) { if (/[.#$[\]]/.test(p)) throw new Error('쓸 수 없는 자리: ' + p); sound(v, p); } for (const [p, v] of ops) { const m = v == null && p.match(ROOM); if (m) big.drop(m[1]); } apply(ops); ch.postMessage({ ops }); queueMicrotask(check); return Promise.resolve(); };
  await new Promise(ok => { got = v => { got = null; tree = v; ok(); }; ch.postMessage({ ask: 1 }); setTimeout(() => { got = null; ok(); }, 150); });      // 이미 열린 창이 있으면 그쪽 자료를 받는다
  addEventListener('pagehide', () => { if (leave.size) write([...leave].map(p => [p, null])); if (t) save(); });
  let me = sessionStorage.getItem('lesson:local-id');
  if (!me) sessionStorage.setItem('lesson:local-id', me = 'board' + Math.random().toString(36).slice(2, 8));
  const as = new URLSearchParams(location.search).get('as'), who = async () => as ? { uid: 'as-' + as, name: as, mail: as + '@연습', ok: getAt(tree, 'teachers/as-' + as) != null, head: false } : { uid: 'practice', name: '연습', mail: '', ok: true, head: true };
  return {
    kind: 'local', http, big,
    board: async () => me,
    teacher: who,
    login: who,
    logout: async () => {},
    drive: async () => '연습 열쇠',
    pick: () => ({ done: Promise.resolve().then(() => { const f = parse(FILES, []).filter(x => !x.trashed && !x.appProperties && !x.mimeType.endsWith('folder')); if (!f.length) throw Object.assign(new Error('pick'), { say: '연습 모드의 드라이브에는 고를 파일이 없습니다.' }); return { ids: f.map(x => x.id), token: '연습 열쇠', left: 3600 }; }), stop() {} }),
    now: () => Date.now(),
    get: async p => getAt(tree, p),
    set: (p, v) => write([[p, v]]),
    update: (p, o) => write(Object.keys(o).map(k => [p + '/' + k, o[k]])),
    onValue(p, cb, err) { const off = ls.value(p, cb, err); queueMicrotask(check); return off; },
    onKids(p, cbs, err) { const off = ls.kids(p, cbs, err); queueMicrotask(check); return off; },
    onUp(cb) { queueMicrotask(() => cb(true)); return () => {}; },
    gone(p) { leave.add(p); return () => leave.delete(p); },
    wake() { check(); }
  };
}
export const why = e => String(e && e.message || e);
