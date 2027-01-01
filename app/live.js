// 넣은 HTML을 진짜로 띄운다. 쪽 그림과 글씨 사이에 창(iframe)을 한 장 끼우고, 아이패드에서 만진 것을 칠판의 같은 HTML이 따라 하게 한다.
// 창 안에서 하는 일은 bridge.js가 맡고, 여기는 창을 여닫고 말을 주고받는 곳이다. 서버에 어떻게 적는지는 sync.js가 안다.
import { W, H } from './player.js';
import { heads } from './talk.js';
export const PIECE = 2200000, HEAVY = 30000000;              // 칠판에 보낼 때 나누는 크기 · 넣을 수 있는 가장 큰 크기
const rest = ms => new Promise(ok => setTimeout(ok, ms)), half = x => Math.max(0, 2 * x - 1), fault = say => Object.assign(new Error(say), { say });
// 두 기기에서 모양이 달라지게 하는 설정은 한쪽으로 못박는다. 학교 컴퓨터 크롬은 「움직임 줄이기」가 켜져 있어 그대로 두면 칠판만 멈춰 있다
const IF = s => `\\(\\s*${s}\\s*\\)`, NO = '(max-width:0px)', YES = '(min-width:0px)', SWAP = [[IF('prefers-reduced-motion(\\s*:\\s*reduce)?'), NO], [IF('prefers-reduced-motion\\s*:\\s*no-preference'), YES], [IF('prefers-color-scheme\\s*:\\s*dark'), NO], [IF('prefers-color-scheme\\s*:\\s*light'), YES], [IF('(any-)?(hover\\s*:\\s*none|pointer\\s*:\\s*(coarse|none))'), NO], [IF('(any-)?(hover\\s*:\\s*hover|pointer\\s*:\\s*fine)'), YES]];

// 오래 끈 것은 솎아서 되살린다. 끝 자리는 남긴다
export const thin = (log, most = 3000) => { const k = Math.ceil(log.reduce((a, x) => a + x.e.length, 0) / most); if (k < 2) return log; const l = log.flatMap(x => x.e), drop = new Set(); let c = 0; l.forEach((o, i) => { if (/[gsm]/.test(o[0]) && l[i + 1] && l[i + 1][0] === o[0] && ++c % k) drop.add(o); }); return log.map(x => ({ ...x, e: x.e.filter(o => !drop.has(o)) })); };

let glue = null; const bridge = () => glue || (glue = fetch(new URL('./bridge.js', import.meta.url)).then(r => { if (!r.ok) throw new Error('bridge'); return r.text(); }).then(t => t.trim()).catch(e => { glue = null; throw e; }));
export async function words(blob) {                          // 옛 한글 파일은 글자 적는 법이 다르다
  const a = await blob.arrayBuffer(), m = new TextDecoder('latin1').decode(a.slice(0, 2048)).match(/charset\s*=\s*["']?\s*([\w-]+)/i); let d; try { d = new TextDecoder(m ? m[1] : 'utf-8'); } catch { d = new TextDecoder(); } return d.decode(a);
}
// 다리를 맨 앞에 끼운다. 그래야 HTML의 어떤 글보다 먼저 돈다
export const dress = (html, glue, o) => { const t = SWAP.reduce((t, [a, b]) => t.replace(new RegExp(a, 'gi'), b), html), s = `<script>${glue}(${JSON.stringify({ ...o, swap: SWAP }).replace(/</g, '\\u003c')})</script>`, m = t.match(/<head(\s[^>]*)?>/i) || t.match(/<html(\s[^>]*)?>/i) || t.match(/^\s*<!doctype[^>]*>/i), i = m ? m.index + m[0].length : 0; return t.slice(0, i) + s + t.slice(i); };
// 옆에 있는 파일을 불러 쓰는 HTML인지. 그런 파일은 함께 오지 않는다
export const nearby = html => /<base\s[^>]*href/i.test(html) ? [] : [...new Set([...html.matchAll(/<(?:script|link|img|source|video|audio|iframe)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(m => m[1].trim()).filter(u => u && !/^([a-z][a-z\d+.-]*:|\/\/|#|\?|\{)/i.test(u) && !/manifest|favicon/i.test(u)))];

async function pane({ box, before, blob, wide, o, say }) {
  const el = document.createElement('iframe'), id = Math.random().toString(36).slice(2), html = dress(await words(blob), await bridge(), { ...o, id }), hear = e => { if (e.source === el.contentWindow && e.data && e.data.ieum === id) say(e.data); };
  const set = w => { el.style.width = w + 'px'; el.style.height = Math.round(w * H / W) + 'px'; }; set(wide); el.className = 'live'; el.setAttribute('sandbox', 'allow-scripts'); el.allow = 'autoplay'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true');
  addEventListener('message', hear); box.insertBefore(el, before || null); el.getBoundingClientRect();
  // 자리를 먼저 잡고 나서 HTML을 넣는다. 바로 넣으면 제 크기를 모르는 채로 돌기 시작해, 폭을 0으로 재고 빈 그림을 그리는 HTML이 있다
  await Promise.race([new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))), rest(120)]); el.srcdoc = html;
  return { el, set, send: m => { if (el.contentWindow) el.contentWindow.postMessage({ ieum: id, ...m }, '*'); }, close() { removeEventListener('message', hear); el.remove(); } };
}

/* ───── 수업 중: 칠판과 아이패드에 하나씩 ─────
   on(아이패드만): page(쪽) 안에 있는 단추로 넘겼다 · ops(자료 차례, 한 일) · ask(적을 칸, 답하기) */
export class Live {
  constructor(player, on = null) { this.pl = player; this.on = on; this.list = []; player.over = (u, go) => this.at(u, go); }
  clear() { for (const f of this.list) this.shut(f); this.list = []; }
  set(l) { this.clear(); this.list = l.parts.map((p, i) => ({ p, i, k: W / ((p.web || {}).w || W), doc: () => l.doc(i), log: [], n: -1, q: 0, y: 0 })).filter(f => f.p.kind === 'html'); }
  of(n) { return this.list.find(f => n >= f.p.from && n < f.p.from + f.p.count); }
  shut(f) { f.run = null; f.up = f.heard = f.move = false; f.y = 0; f.seen = ''; if (f.pane) f.pane.close(); f.pane = null; }
  async open(f) {
    const my = f.run = {}, { web = {} } = f.p; try {
      const blob = await f.doc(); if (f.run !== my) return; if (!blob) throw new Error('없는 HTML');
      const q = await pane({ box: this.pl.stage, before: this.pl.stage.querySelector('.inkc'), blob, wide: web.w || W, o: { lead: !!this.on, ratio: Math.min(3, Math.max(.75, this.pl.base.s * (devicePixelRatio || 1) * f.k)), way: web.way, key: web.key, base: web.base }, say: m => { if (f.run === my) this.hear(f, m); } }); if (f.run !== my) return q.close(); f.pane = q; f.seen = '';
    } catch (e) { console.warn('[HTML]', e); setTimeout(() => { if (f.run === my) f.run = null; }, 4000); }      // 자리를 비워 두면 다음에 그릴 때 다시 연다
  }
  hear(f, m) {
    if (m.ready) { f.heard = true; if (f.log.length) f.pane.send({ play: thin(f.log).map(x => ({ ...x, old: 1 })) }); this.turn(f, Math.max(0, f.n), f.n > 0); }      // 늦게 연 쪽은 그동안 한 일을 처음부터 따라 한다. 아직 가려져 있으니 가운데 쪽으로 가는 움직임은 건너뛴다
    else if (m.calm) { if (m.calm === f.q) f.up = f.cut = true; } else if (m.move != null) { if (f.move && !m.move) f.done = performance.now(); f.move = m.move; } else if (m.roll != null) f.y = m.roll * f.k; else if (!this.on) return;
    else if (m.ops) { f.log.push(m.ops); this.on.ops(f.i, m.ops); } else if (m.ask) this.on.ask(m.ask, v => f.pane && f.pane.send({ hand: ['v', m.ask.n, v] }));
    else if (m.page != null && m.q === f.q && f.up && this.of(this.go) === f && m.page !== f.n && m.page < f.p.count) { f.n = m.page; f.cut = false; this.on.page(f.p.from + m.page); }
  }
  turn(f, n, now = false) { f.n = n; f.cut = now; f.move = !now && f.up; if (f.heard) f.pane.send({ turn: n, q: ++f.q, calm: !f.up, now }); }
  cut(n) { const f = this.of(n); if (!f || f.p.count < 2) return; if (f.n !== n - f.p.from) return this.turn(f, n - f.p.from, true); f.cut = true; if (f.heard) f.pane.send({ cut: 1 }); }      // 움직임 없이 그 쪽으로. 이미 가는 중이면 남은 움직임을 건너뛴다
  moving(n) { const f = this.of(n); return !!f && f.up && !f.cut && (f.move || performance.now() - (f.done || -1e4) < 600); }      // 막 멎은 것도 움직이는 중으로 본다. 건너뛰려고 누른 것이 다음 쪽을 열지 않게
  log(i, v) { const f = this.list.find(f => f.i === i); if (!f) return; f.log.push(v); if (f.heard) f.pane.send({ play: [v] }); }
  redo(i) { this.back(i, 1e9); }                             // 처음부터 다시
  back(i, k) { const f = this.list.find(f => f.i === i); if (f && k) { f.log = f.log.slice(0, Math.max(0, f.log.length - k)); this.shut(f); } }      // 마지막 k번을 없던 일로
  hush(v) { const f = this.of(this.go); if (f && f.pane) f.pane.send({ hush: v }); }      // 펜으로 쓰는 중인지
  at(u, go) {
    this.go = go; for (const f of this.list) {
      const { from, count } = f.p, v = u - from, a = v <= -1 || v >= count ? 0 : v < 0 ? half(1 + v) : v > count - 1 ? half(count - v) : 1, on = go >= from && go < from + count, near = go >= from - 1 && go <= from + count;      // 바로 앞 쪽에 오면 미리 열어 둔다
      if (near && !f.run) this.open(f); if (on && f.n !== go - from) this.turn(f, go - from); if (!f.pane) continue;
      // 안 보이는 창은 화면 밖에 세워 둔다. 그러면 브라우저가 알아서 쉬게 한다
      const look = a && f.up ? a.toFixed(3) : f.up ? 'off' : 'wait'; if (look === f.seen) continue; f.seen = look; f.pane.el.style.opacity = look === 'off' || look === 'wait' ? 0 : look; f.pane.el.style.transform = `translateX(${look === 'off' ? -2 * W : 0}px) scale(${f.k})`; if (a) f.used = performance.now();
    }
    const l = this.list.filter(f => f.pane && !(go >= f.p.from - 1 && go <= f.p.from + f.p.count)); if (l.length > 1) this.shut(l.sort((a, b) => (a.used || 0) - (b.used || 0))[0]);      // 멀어진 것은 하나만 남긴다. 다시 오면 기록을 따라 되살아난다
  }
  roll(n) { const f = this.of(n); return f && f.p.count === 1 ? f.y : 0; }      // 길게 미는 화면에서 얼마나 내려왔는지. 글씨가 함께 움직인다
  hand(n, u) {                                               // 이 쪽의 화면을 만지는 손. 아직 뜨지 않았거나 다른 자료에서 넘어오는 중이면 없다
    const f = this.of(n); if (!f || !f.up || !this.on || u < f.p.from || u > f.p.from + f.p.count - 1) return null; const go = (k, x, y, ...more) => f.pane && f.pane.send({ hand: [k, +(x / f.k).toFixed(1), +(y / f.k).toFixed(1), ...more] });
    return f.hand || (f.hand = { down: (x, y) => go('d', x, y), move: (x, y) => go('g', x, y), up: (x, y) => go('u', x, y), drop: () => go('x', 0, 0), over: (x, y) => go('m', x, y), out: () => go('l', 0, 0), wheel: (x, y, a, b) => go('w', x, y, a / f.k, b / f.k), ...((f.p.web || {}).h ? { push: (x, y, a, b) => go('p', x, y, a / f.k, b / f.k), rest: () => go('q', 0, 0) } : {}) });      // push·rest: 길게 이어지는 화면을 두 손가락으로 밀기
  }
}

/* ───── 넣을 때 한 번: 알맞은 크기를 정하고, 안에 몇 쪽이 들었는지 세고, 쪽마다 사진을 찍는다 ───── */
async function studio(blob, wide, o) {
  let box = document.getElementById('studio'); if (!box) { box = document.createElement('div'); box.id = 'studio'; document.body.append(box); }      // 화면 안에, 가려지지 않게 두어야 브라우저가 쉬지 않고 그린다. 눈에는 보이지 않는다
  const ring = new Map(), wait = (k, ms, why) => new Promise((ok, no) => { const t = setTimeout(() => { ring.delete(k); no(fault(why)); }, ms); ring.set(k, v => { clearTimeout(t); ring.delete(k); ok(v); }); }), first = wait('ready', 15000, '이 HTML이 열리지 않습니다. 크롬에서 열리는 파일인지 확인해 주세요.'); first.catch(() => {});
  let read = []; const q = await pane({ box, blob, wide, o: { ratio: W / wide, shoot: true, ...o }, say(m) { if (m.read) read = m.read; for (const k of ['ready', 'size', 'probe', 'photo', 'calm']) if (m[k] != null && ring.has(k)) ring.get(k)(m[k]); } });
  const ask = (m, k, ms = 9000) => { const w = wait(k, ms, '이 HTML의 사진을 찍지 못했습니다.'); q.send(m); return w; }; return { ...q, first, ask, said: () => heads(read), photo: async high => { const u = await ask({ photo: W, high }, 'photo', 20000); return u ? (await fetch(u)).blob() : null; } };
}
const bright = async b => { const im = await createImageBitmap(b), c = document.createElement('canvas'); c.width = 16; c.height = 9; const g = c.getContext('2d'); g.drawImage(im, 0, 0, im.width, Math.min(im.height, im.width * H / W), 0, 0, 16, 9); const d = g.getImageData(0, 0, 16, 9).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; return l / 144 > 140; };
const blank = name => new Promise(ok => { const c = document.createElement('canvas'); c.width = 960; c.height = 540; const g = c.getContext('2d'); g.fillStyle = '#F1EFEA'; g.fillRect(0, 0, 960, 540); g.fillStyle = '#12183F'; g.font = '600 44px Pret, sans-serif'; g.textAlign = 'center'; g.fillText(name.slice(0, 24), 480, 285); c.toBlob(ok, 'image/jpeg', .9); });

// → { count, web: { w 화면 폭, h 길게 미는 화면의 높이(1920 기준), way·key·base 넘기는 법 }, face 첫 쪽 사진 }
export async function look(blob) {
  if (blob.size > HEAVY) throw fault('HTML은 30MB까지 넣을 수 있습니다.'); const q = await studio(blob, 1280, {}); try {
    await q.first; const l = [], at = async x => { q.set(x); await rest(l.length ? 250 : 400); const s = await q.ask({ size: 1 }, 'size'), wide = s.w <= x + 4; return { x, ...s, wide, fits: wide && s.h <= x * H / W + 4 }; };
    for (const x of [1280, 1536, W]) { l.push(await at(x)); if (l.at(-1).fits) break; }
    // 한 화면에 다 들어오는 것 가운데 글씨가 가장 큰 크기. 아래로 길게 이어지는 화면은 크게 띄우고 밀어서 본다
    const s = l.find(s => s.fits && (s.x < W || s.stuck)) || l.find(s => s.wide && !s.stuck) || l.at(-1), w = s.x; if (w !== l.at(-1).x) { q.set(w); await rest(350); }
    const tall = s.fits || s.stuck ? 0 : Math.min(s.h, 9000), face = await q.photo(tall), { count, ...how } = await q.ask({ probe: 1 }, 'probe', 90000);
    return { count, web: { w, ...(tall && count === 1 ? { h: Math.round(tall * W / w) } : {}), ...how }, face, head: q.said() };
  } finally { q.close(); }
}
// 쪽마다 사진. put(쪽, 그림) · on(끝낸 쪽, 전체) · ask(): 그만두라고 했는지 → { count, cut, web, tone 쪽마다 밝은지, light, size, head 쪽마다 눈에 띄는 글 } 또는 null
export async function shoot(blob, { seen, name, put, on, ask }) {
  const { count, web, face, head: one } = seen || await look(blob), head = []; let tone = '', size = blob.size; const keep = async (n, b) => { b = b || await blank(name); await put(n, b); size += b.size; tone += await bright(b) ? '1' : '0'; on(n + 1, count); };
  if (count === 1) { await keep(0, face); head.push(one || ''); }
  else { const q = await studio(blob, web.w, { way: web.way, key: web.key, base: web.base }); try { await q.first; for (let n = 0; n < count; n++) { if (ask()) return null; await q.ask({ turn: n, q: n + 1, calm: 1 }, 'calm', 15000); await keep(n, await q.photo(0)); head.push(q.said()); } } finally { q.close(); } }
  return ask() ? null : { count, cut: Math.ceil(blob.size / PIECE), web, tone, light: [...tone].filter(x => x === '1').length * 2 > count, size, head };
}
