// 넣은 자료(PDF·PPT)를 수업처럼 쓴다. 쪽마다 그림 한 장이다.
// 쪽 그림은 선생님 기기에만 둔다. 수업 중에는 rooms/{수업}/page에 잠깐 올려 칠판이 받아 가고, 수업이 끝나면 방과 함께 지워진다.
import { W, H } from './player.js';
export const isDeck = id => /^deck-/.test(id);
const rest = ms => new Promise(r => setTimeout(r, ms)), denied = e => /permission.?denied/i.test(String(e && (e.code || '') + (e.message || '')));
const textOf = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(b); });
// 인터넷이 끊겼다 붙으면 이어서 한다. 권한이 없거나 수업이 끝났으면 그만둔다
const again = async (f, alive) => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (denied(e) || !alive()) throw e; } await rest(Math.min(6000, 500 * 1.7 ** i)); if (!alive()) throw new Error('끝난 수업'); } };

/* 이 기기에 둔 쪽 그림. 한 기기를 여럿이 써도 섞이지 않게 선생님마다 따로 둔다 */
export function pocket(uid) {
  const open = () => caches.open('lesson:decks'), at = (id, n) => new URL(`deck-cache/${uid}/${id}/${n}`, location.href).href, mark = `/deck-cache/${uid}/`;
  return {
    async put(id, n, b) { await (await open()).put(at(id, n), new Response(b)); },
    async get(id, n) { try { const r = await (await open()).match(at(id, n)); return r ? r.blob() : null; } catch { return null; } },
    async cut(id, n) { await (await open()).delete(at(id, n)); },
    async drop(id) { const c = await open(); for (const r of await c.keys()) if (r.url.startsWith(at(id, ''))) await c.delete(r); },
    async all() { const out = new Map(); try { for (const r of await (await open()).keys()) { const m = r.url.split(mark)[1], [id, n] = m ? m.split('/') : []; if (id) out.set(id, (out.get(id) || 0) + (/^\d+$/.test(n) ? 1 : 0)); } } catch { /* 저장이 막힌 브라우저 */ } return out; }      // 자료 → 이 기기에 있는 쪽 수
  };
}
export const pic = async (store, room, n) => { const v = await store.big.get(`rooms/${room}/page/${n}`); return v ? (await fetch(v)).blob() : null; };

/* 아이패드 → 칠판: 지금 쪽에서 가까운 것부터 방에 올린다. 이미 올린 것은 건너뛴다. cargo: [{ n 쪽, get()→그림 }] */
export async function lend({ store, room, cargo, near, alive, on }) {
  try {
    const got = await again(() => store.get(`rooms/${room}/have`), alive) || {}, left = cargo.map((x, i) => ({ ...x, i })).filter(x => !got[x.i]); on(cargo.length - left.length);
    while (left.length && alive()) {
      const c = near(); left.sort((a, b) => Math.abs(a.n - c) - Math.abs(b.n - c)); const x = left.shift(), b = await x.get(); if (!b) continue; const d = await textOf(b);
      await again(() => store.big.set(`rooms/${room}/page/${x.i}`, d), alive); if (!alive()) return; await store.set(`rooms/${room}/have/${x.i}`, 1); on(cargo.length - left.length);
    }
  } catch (e) { if (alive()) console.warn('[칠판에 보내기]', e); }
}
/* 칠판: 아이패드가 올리는 대로 받는다. 이 컴퓨터에는 남기지 않는다 */
export function borrow(store, room) {
  const have = new Set(), bell = new Map(); let alive = true;
  const come = n => { if (!bell.has(n)) { let ring; const p = new Promise(ok => { ring = ok; }); bell.set(n, { p, ring }); } return bell.get(n); };
  const off = store.onKids(`rooms/${room}/have`, { add(k) { have.add(+k); come(+k).ring(); }, change() {}, remove() {} }, () => {});
  return { ready: n => have.has(n), close() { alive = false; off(); }, async take(n) { await come(n).p; return again(() => pic(store, room, n), () => alive); } };
}

// m: { title, count, light, names } · src: { take(쪽)→그림 }
export function deck(id, m, src) {
  const blobs = new Map(); let stop = false;
  const blob = n => { if (!blobs.has(n)) blobs.set(n, src.take(n).then(b => { if (!b) blobs.delete(n); return b; }, e => { blobs.delete(n); throw e; })); return blobs.get(n); };
  return {
    id, blob, get title() { return m.title; }, count: m.count, light: !!m.light, deck: true, credit: '', text: [], show: () => 0,
    dur: Array(m.count).fill(.35), names: m.names ? m.names.split(',').map(x => `${parseInt(x)}쪽${x.endsWith('a') ? ' 위' : x.endsWith('b') ? ' 아래' : ''}`) : Array.from({ length: m.count }, (_, i) => `${i + 1}쪽`),
    close() { stop = true; blobs.clear(); },
    async create(g, small) {                                        // 그림은 가까운 몇 쪽만 펼쳐 든다. 다 펼치면 아이패드 기억 공간이 모자란다
      const pics = new Map(); let dirty = true;
      const need = n => {
        if (n < 0 || n >= m.count) return Promise.resolve(); let p = pics.get(n); if (p) { pics.delete(n); pics.set(n, p); return p.wait; }
        p = { im: null }; pics.set(n, p); while (pics.size > (small ? 2 : 5)) { const [k, old] = pics.entries().next().value; pics.delete(k); if (old.url) URL.revokeObjectURL(old.url); }
        p.wait = blob(n).then(async b => { if (!b) throw new Error('없는 쪽'); if (pics.get(n) !== p) return; const im = new Image(); im.src = p.url = URL.createObjectURL(b); await im.decode(); p.im = im; dirty = true; }).catch(() => { if (pics.get(n) === p) pics.delete(n); if (!stop) setTimeout(() => { dirty = true; }, 3000); });
        return p.wait;
      };
      const page = (n, a) => {
        const p = pics.get(n), im = p && p.im; g.globalAlpha = a; g.imageSmoothingQuality = 'high'; g.fillStyle = m.light ? '#fff' : '#08090C'; g.fillRect(0, 0, W, H);      // 흰 자료는 옆 여백도 희게 이어서 거기에도 쓸 수 있다
        if (im) { const s = m.web ? W / im.naturalWidth : Math.min(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; g.drawImage(im, (W - w) / 2, m.web ? 0 : (H - h) / 2, w, h); if (m.light && w < W - 8) { g.fillStyle = '#D9DADD'; g.fillRect((W - w) / 2 - 2, 0, 2, H); g.fillRect((W + w) / 2, 0, 2, H); } }
        else { need(n); g.fillStyle = '#8E8E93'; g.font = '300 40px Pret, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(src.none ? m.title : `${n + 1}쪽을 불러오는 중입니다`, W / 2, H / 2); }
        g.globalAlpha = 1;
      };
      return {
        need, fresh: () => dirty, ready: Promise.resolve(), rest() { for (const p of pics.values()) if (p.url) URL.revokeObjectURL(p.url); pics.clear(); },
        draw(u) { const n = Math.floor(u + 1e-6), t = u - n; dirty = false; page(n, 1); if (t > 1e-3) page(n + 1, t * t * (3 - 2 * t)); else if (!small) { need(n + 1); need(n - 1); need(n); } }
      };
    }
  };
}

/* 넣은 HTML. 쪽마다 찍어 둔 사진을 밑그림으로 쓰고, 진짜 화면은 live.js가 doc()을 받아 그 위에 띄운다.
   src: 선생님 기기 { take(쪽)→사진, html()→원본 } · 칠판 { take(몇째 조각) }. 칠판에는 사진이 가지 않고 원본이 조각으로 나뉘어 간다 */
export function page(p, src, size) {
  const got = new Map(), once = (k, f) => { if (!got.has(k)) got.set(k, f().then(b => { if (!b) got.delete(k); return b; }, e => { got.delete(k); throw e; })); return got.get(k); };
  const bit = k => src.html ? doc().then(b => b && b.slice(k * size, (k + 1) * size)) : once(k, () => src.take(k)), doc = () => once('all', src.html || (() => Promise.all(Array.from({ length: p.cut }, (_, k) => bit(k))).then(l => l.every(Boolean) ? new Blob(l, { type: 'text/html' }) : null)));
  return Object.assign(deck(p.id, p, src.html ? { take: src.take, none: true } : { take: async () => null }), { doc, bit, lit: n => (p.tone || '')[n] === '1' });
}
