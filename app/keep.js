// 수업에서 쓴 쪽을 PDF로 묶는다. 장면이나 쪽 그림 위에 글씨를 얹은 그대로다. 글씨가 없는 쪽은 넣지 않는다.
import { W, H } from './player.js';
import { traceAll } from './ink.js';

// 그림만 든 PDF. 한 쪽은 폭 960pt이고 높이는 그림을 따른다. pages: [{ w, h, d: jpeg }]
export function pdf(pages, title) {
  const enc = new TextEncoder(), out = [], at = []; let size = 0;
  const put = x => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); size += b.length; }, obj = (n, ...a) => { at[n] = size; put(`${n} 0 obj\n`); a.forEach(put); put('\nendobj\n'); };
  put('%PDF-1.4\n'); put(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj(1, '<</Type/Catalog/Pages 2 0 R>>'); obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}]>>`);
  obj(3, `<</Title<FEFF${[...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>>>`);
  pages.forEach((p, i) => {
    const n = 4 + i * 3, y = Math.round(960 * p.h / p.w), c = `q 960 0 0 ${y} 0 0 cm /I Do Q`;
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 960 ${y}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`); obj(n + 1, `<</Length ${c.length}>>stream\n${c}\nendstream`);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.d.length}>>stream\n`, p.d, '\nendstream');
  });
  const start = size; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${at.length}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${start}\n%%EOF\n`);
  return out;
}

// 장면의 글은 화면에서 캔버스 밖에 있다. 글자마다 놓인 자리를 재어 캔버스에 똑같이 그린다
function words(l) {
  const box = document.createElement('div'); box.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px;height:${H}px;color:#fff;pointer-events:none`;
  box.innerHTML = l.text.map(([c, h]) => `<div class="x ${c}">${h}</div>`).join('') + (l.credit ? `<div class="cr">${l.credit}</div>` : ''); document.body.append(box);
  const o = box.getBoundingClientRect(), r = document.createRange(), sets = [...box.children].map(e => {
    const out = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) { const t = walk.currentNode, s = getComputedStyle(t.parentElement), font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; let i = 0; for (const c of t.data) { if (c.trim()) { r.setStart(t, i); r.setEnd(t, i + c.length); const q = r.getBoundingClientRect(); out.push([c, q.left - o.left, q.top - o.top, q.height, font, s.color]); } i += c.length; } }
    return out;
  });
  box.remove();
  return (g, n) => sets.forEach((set, k) => {
    g.globalAlpha = k < l.text.length ? l.show(k, n) : 1; if (g.globalAlpha < .01) return; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    for (const [c, x, y, h, font, color] of set) { g.font = font; g.fillStyle = color; const m = g.measureText(c), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent; g.fillText(c, x, y + (h - a - d) / 2 + a); }
    g.globalAlpha = 1;
  });
}

export async function book(l, ink, on = () => {}) {
  const at = [...new Set(ink.map(s => s.s))].filter(n => n >= 0 && n < l.count).sort((a, b) => a - b), cv = document.createElement('canvas'), out = []; cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); try {
    const v = await l.create(g, true), say = words(l); await v.ready;
    for (const n of at) {
      if (v.need) await v.need(n); const h = Math.min(8000, Math.max(H, l.tall ? l.tall(n) : 0)); if (cv.height !== h) cv.height = h;      // 길게 이어지는 HTML은 쪽도 길다
      g.setTransform(1, 0, 0, 1, 0, 0); v.draw(n, 0); say(g, n); traceAll(g, ink.filter(s => s.s === n));
      const b = await new Promise(ok => cv.toBlob(ok, 'image/jpeg', .88)); out.push({ w: W, h, d: new Uint8Array(await b.arrayBuffer()) }); on(out.length, at.length);
    }
  } finally { cv.width = cv.height = 1; }
  return new Blob(pdf(out, l.title), { type: 'application/pdf' });
}
