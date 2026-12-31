// 파이어베이스처럼 생긴 자료 나무. store-local.js와 시험에서만 쓴다.
const parts = p => p.split('/').filter(Boolean);
export const getAt = (root, path) => {
  let v = root;
  for (const k of parts(path)) { if (v == null || typeof v !== 'object') return null; v = v[k]; }
  return v === undefined ? null : v;
};
const clean = v => {                       // 빈 칸은 남기지 않는다(파이어베이스와 같음)
  if (v == null) return undefined;
  if (typeof v !== 'object') return v;
  const o = {};
  for (const k in v) { const c = clean(v[k]); if (c !== undefined) o[k] = c; }
  return Object.keys(o).length ? o : undefined;
};
export const setAt = (root, path, value) => {   // 바뀐 새 나무를 돌려준다
  const go = (node, ks) => {
    if (!ks.length) return clean(value);
    const o = node && typeof node === 'object' ? { ...node } : {}, c = go(o[ks[0]], ks.slice(1));
    if (c === undefined) delete o[ks[0]]; else o[ks[0]] = c;
    return Object.keys(o).length ? o : undefined;
  };
  return go(root, parts(path)) || {};
};
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// 듣고 있는 곳들. tree가 바뀔 때마다 check(tree)를 부르면 달라진 것만 알려 준다.
export class Listeners {
  constructor() { this.all = new Set(); }
  value(path, cb, err) { return this.add({ path, cb, err, first: true }); }
  kids(path, cbs, err) { return this.add({ path, cbs, err, old: {} }); }
  add(l) { this.all.add(l); return () => this.all.delete(l); }
  check(tree, allowed = () => true) {
    for (const l of [...this.all]) {
      if (!this.all.has(l)) continue;
      if (!allowed(l.path)) { this.all.delete(l); l.err && l.err(new Error('PERMISSION_DENIED')); continue; }
      const now = getAt(tree, l.path);
      if (l.cbs) {
        const n = now && typeof now === 'object' ? now : {}, o = l.old; l.old = n;
        for (const k in o) if (!(k in n)) l.cbs.remove(k);
        for (const k in n) if (!(k in o)) l.cbs.add(k, n[k]); else if (!same(o[k], n[k])) l.cbs.change(k, n[k]);
      } else if (l.first || !same(l.old, now)) { l.first = false; l.old = now; l.cb(now); }
    }
  }
}
