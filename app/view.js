// 드라이브에 보관한 PDF를 사이트 안에서 넘겨 본다. 눈에 보이는 쪽만 그린다.
import { icon } from './icons.js';
import { esc } from './pair.js';
// get(): PDF를 가져오는 약속 · act: { name, run } 오른쪽 위 단추 · say(오류): 읽을 수 있는 말
export async function view({ title, get, act, say }) {
  const box = document.getElementById('view'); let pdf = null, eye = null, open = true;
  box.innerHTML = `<header><button class="wax" data-a="x">닫기</button><h2>${esc(title)}</h2><span class="gap"></span>${act ? `<button class="main" data-a="use">${esc(act.name)}</button>` : ''}</header><div class="leaves"><p>여는 중입니다.</p></div>`; box.hidden = false; box.scrollTop = 0;
  const list = box.querySelector('.leaves'), shut = () => { open = false; box.hidden = true; box.innerHTML = ''; if (eye) eye.disconnect(); if (pdf) pdf.doc.destroy(); };
  box.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; shut(); if (b.dataset.a === 'use') act.run(); };
  try {
    const m = await import('./pages.js'), got = await m.readPdf(await get()); if (!open) { got.doc.destroy(); return; } pdf = got; list.innerHTML = '';
    for (let n = 1; n <= pdf.doc.numPages; n++) { const v = (await pdf.doc.getPage(n)).getViewport({ scale: 1 }), e = document.createElement('div'); e.className = 'leaf'; e.style.aspectRatio = `${v.width}/${v.height}`; e.dataset.n = n; e.innerHTML = '<canvas></canvas>'; list.append(e); }
    eye = new IntersectionObserver(l => l.forEach(x => {
      const e = x.target, cv = e.firstChild; if (!x.isIntersecting) { if (e.dataset.on && pdf.doc.numPages > 12) { cv.width = cv.height = 1; delete e.dataset.on; } return; }      // 멀어진 쪽은 기억 공간을 돌려준다
      if (e.dataset.on) return; e.dataset.on = 1; m.leaf(pdf.doc, +e.dataset.n, Math.min(1920, e.clientWidth * (devicePixelRatio || 1)), cv).catch(() => {});
    }), { root: box, rootMargin: '700px 0px' }); [...list.children].forEach(e => eye.observe(e));
  } catch (e) { if (open) list.innerHTML = `<p class="bad">${esc(say(e))}</p>`; }
}
