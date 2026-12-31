// 같은 컴퓨터의 두 창끼리 (연습·시험용). 인터넷이 없어도 된다. store-firebase.js와 같은 이름만 내놓는다.
import { getAt, setAt, Listeners } from './tree.js';
const KEY = 'lesson:local';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

export async function open(role) {
  const ls = new Listeners(), ch = new BroadcastChannel(KEY), leave = new Set();
  const check = () => ls.check(read());
  ch.onmessage = check;
  const write = f => { localStorage.setItem(KEY, JSON.stringify(f(read()))); ch.postMessage(1); queueMicrotask(check); return Promise.resolve(); };
  addEventListener('pagehide', () => { if (leave.size) write(t => { for (const p of leave) t = setAt(t, p, null); return t; }); });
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
    get: async p => getAt(read(), p),
    set: (p, v) => write(t => setAt(t, p, v)),
    update: (p, o) => write(t => { for (const k in o) t = setAt(t, p + '/' + k, o[k]); return t; }),
    onValue(p, cb, err) { const off = ls.value(p, cb, err); queueMicrotask(check); return off; },
    onKids(p, cbs, err) { const off = ls.kids(p, cbs, err); queueMicrotask(check); return off; },
    onUp(cb) { queueMicrotask(() => cb(true)); return () => {}; },
    gone(p) { leave.add(p); return () => leave.delete(p); },
    wake() { check(); }
  };
}
export const why = e => String(e && e.message || e);
