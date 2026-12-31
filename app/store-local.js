// 같은 컴퓨터의 두 창끼리 (연습·시험용). 인터넷이 없어도 된다. store-firebase.js와 같은 이름만 내놓는다.
import { getAt, setAt, Listeners } from './tree.js';
const KEY = 'lesson:local';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export async function open(role) {
  // 창마다 자료를 들고 있고 바뀐 자리만 서로 알린다. 통째로 덮어쓰면 동시에 쓸 때 한쪽 것이 사라진다.
  const ls = new Listeners(), ch = new BroadcastChannel(KEY), leave = new Set(); let tree = read(), t = 0, got = null;
  const check = () => ls.check(tree), save = () => { clearTimeout(t); t = 0; localStorage.setItem(KEY, JSON.stringify(tree)); };
  const apply = ops => { for (const [p, v] of ops) tree = setAt(tree, p, v); t = t || setTimeout(save, 60); };
  ch.onmessage = ({ data: m }) => { if (m.ask) ch.postMessage({ tree }); else if (m.ops) { apply(m.ops); check(); } else if (got) got(m.tree); };
  const write = ops => { apply(ops); ch.postMessage({ ops }); queueMicrotask(check); return Promise.resolve(); };
  await new Promise(ok => { got = v => { got = null; tree = v; ok(); }; ch.postMessage({ ask: 1 }); setTimeout(() => { got = null; ok(); }, 150); });      // 이미 열린 창이 있으면 그쪽 자료를 받는다
  addEventListener('pagehide', () => { if (leave.size) write([...leave].map(p => [p, null])); if (t) save(); });
  let me = sessionStorage.getItem('lesson:local-id');
  if (!me) sessionStorage.setItem('lesson:local-id', me = 'board' + Math.random().toString(36).slice(2, 8));
  const teacher = { uid: 'practice', name: '연습', ok: true };
  return {
    kind: 'local',
    board: async () => me,
    teacher: async () => teacher,
    login: async () => teacher,
    logout: async () => {},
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
