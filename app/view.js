// 자료와 필기를 사이트 안에서 넘겨 본다. 눈에 보이는 쪽만 그린다.
import { icon } from './icons.js';
import { esc } from './pair.js';
// get(): PDF를 가져오는 약속, 또는 pages: { count, get(쪽)→그림 } 이 기기에 있는 쪽 그림 · at: 처음에 보일 쪽 · act: { name, run } 오른쪽 위 단추 · say(오류): 읽을 수 있는 말
export async function view({ title, get, pages, act, say, at = 0 }) {
  const box = document.getElementById('view'), urls = []; let pdf = null, eye = null, open = true;
  box.innerHTML = `<header><button class="wax" data-a="x">닫기</button><h2>${esc(title)}</h2><span class="gap"></span>${act ? `<button class="main" data-a="use">${esc(act.name)}</button>` : ''}</header><div class="leaves"><p>여는 중입니다.</p></div>`; box.hidden = false; box.scrollTop = 0;
  const list = box.querySelector('.leaves'), shut = () => { open = false; box.hidden = true; box.innerHTML = ''; if (eye) eye.disconnect(); if (pdf) pdf.doc.destroy(); urls.forEach(u => URL.revokeObjectURL(u)); };
  box.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'use' && act.stay) return act.run(); shut(); if (b.dataset.a === 'use') act.run(); };
  const leaf = (n, w, h, inner) => { const e = document.createElement('div'); e.className = 'leaf'; e.style.aspectRatio = `${w}/${h}`; e.dataset.n = n; e.innerHTML = inner; list.append(e); }, watch = f => { eye = new IntersectionObserver(l => l.forEach(f), { root: box, rootMargin: '700px 0px' }); [...list.children].forEach(e => eye.observe(e)); };
  try {
    if (pages) {
      const one = await pages.get(at).then(b => b && createImageBitmap(b)).catch(() => null); if (!open) return; if (!one) throw new Error('없는 쪽'); list.innerHTML = ''; for (let n = 0; n < pages.count; n++) leaf(n, one.width, one.height, '<img alt="">'); one.close(); if (at) list.children[at].scrollIntoView({ block: 'start' });
      return watch(x => { const e = x.target, im = e.firstChild; if (!x.isIntersecting || e.dataset.on) return; e.dataset.on = 1; pages.get(+e.dataset.n).then(b => { if (!b || !open) return; const u = URL.createObjectURL(b); urls.push(u); im.onload = () => { e.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`; }; im.src = u; }).catch(() => {}); });
    }
    const m = await import('./pages.js'), got = await m.readPdf(await get()); if (!open) { got.doc.destroy(); return; } pdf = got; list.innerHTML = '';
    for (let n = 1; n <= pdf.doc.numPages; n++) { const v = (await pdf.doc.getPage(n)).getViewport({ scale: 1 }); leaf(n, v.width, v.height, '<canvas></canvas>'); }
    watch(x => {
      const e = x.target, cv = e.firstChild; if (!x.isIntersecting) { if (e.dataset.on && pdf.doc.numPages > 12) { cv.width = cv.height = 1; delete e.dataset.on; } return; }      // 멀어진 쪽은 기억 공간을 돌려준다
      if (e.dataset.on) return; e.dataset.on = 1; m.leaf(pdf.doc, +e.dataset.n, Math.min(1920, e.clientWidth * (devicePixelRatio || 1)), cv).catch(() => {});
    });
  } catch (e) { if (open) list.innerHTML = `<p class="bad">${esc(say(e))}</p>`; }
}

// 파일을 선생님 손에 건넨다. 아이패드는 공유 창(파일에 저장, 인쇄, 에어드롭), 컴퓨터는 내려받기. 받는 데 오래 걸려 누른 지 한참 지났으면 한 번 더 누르게 한다
export async function hand(blob, name) {
  const f = new File([blob], name, { type: blob.type || 'application/octet-stream' }), box = document.getElementById('view');
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files: [f] })) {
    try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name !== 'NotAllowedError') return; }
    box.innerHTML = `<header><button class="wax" data-a="x">닫기</button><h2>${esc(name)}</h2><span class="gap"></span></header><div class="leaves"><p>파일을 받았습니다.</p><p><button class="main" data-a="go">저장하거나 보내기</button></p></div>`; box.hidden = false;
    box.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'go') navigator.share({ files: [f] }).catch(() => {}); box.hidden = true; box.innerHTML = ''; }; return;
  }
  const a = document.createElement('a'), u = a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
