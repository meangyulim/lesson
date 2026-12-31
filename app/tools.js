// 아이패드 아래쪽 도구 막대. 고른 것은 기기에 적어 두어 다음에도 그대로다.
import { PEN } from './ink.js';
const I = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICON = {
  pen: I('<path d="M4 20l1.2-4.6L16.6 4a1.9 1.9 0 0 1 2.7 0l.7.7a1.9 1.9 0 0 1 0 2.7L8.6 18.8z"/><path d="M14.4 6.2l3.4 3.4"/>'),
  mark: I('<path d="M8 14l7.5-9.2a1.6 1.6 0 0 1 2.3-.2l2 1.7a1.6 1.6 0 0 1 .2 2.3L12.4 17.6z"/><path d="M8 14l-1.6 4.6 1.6 1.3 4.4-2.3"/><path d="M3 21.5h9"/>'),
  rub: I('<path d="M4.6 14.3l8.9-8.9a2 2 0 0 1 2.8 0l3.3 3.3a2 2 0 0 1 0 2.8L12 19H8.4l-3.8-3.8a.7.7 0 0 1 0-.9z"/><path d="M9.3 9.7l6 6M8.4 19H20"/>'),
  sel: I('<path d="M12 4c4.9 0 8.6 2.4 8.6 5.6S16.9 15.200 12 15.200 3.400 12.800 3.400 9.600 7.100 4 12 4z" stroke-dasharray="3 2.6"/><path d="M7.600 14.600c-1.600.5-2.300 1.700-1.700 2.800.6 1.200 2.300 1.100 2.600-.1.300-1.300-1.300-1.700-2.400-.7-1 1-1 2.900.2 4.200"/>'),
  dot: I('<circle cx="12" cy="12" r="3.4" fill="#FF5A4E" stroke="none"/><path d="M12 3.500v2.800M12 17.700v2.800M3.500 12h2.800M17.700 12h2.800M6 6l1.900 1.900M16.100 16.100L18 18M18 6l-1.900 1.900M7.900 16.100L6 18"/>'),
  undo: I('<path d="M8.500 5L4 9.500 8.500 14"/><path d="M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/>'),
  redo: I('<path d="M15.500 5L20 9.500 15.500 14"/><path d="M19.500 9.500H10a5.500 5.500 0 0 0 0 11h3"/>')
};
const NAME = { pen: '펜', mark: '형광펜', rub: '지우개', sel: '올가미', dot: '포인터' }, COLOR = ['흰색', '노란색', '하늘색', '분홍색', '초록색', '주황색'];
const KEY = 'lesson:tools', FIRST = { kind: 'pen', pen: { c: 0, w: 1, feel: 2 }, mark: { c: 1, w: 1 }, rub: { w: 1, part: true }, finger: true };
export const kit = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return { ...FIRST, ...v, kind: 'pen', pen: { ...FIRST.pen, ...v.pen }, mark: { ...FIRST.mark, ...v.mark }, rub: { ...FIRST.rub, ...v.rub } }; } catch { return structuredClone(FIRST); } };
export const keep = t => localStorage.setItem(KEY, JSON.stringify(t));

export function toolbar(box, pop, ink, tool) {
  box.innerHTML = `${Object.keys(NAME).map(k => `<button class="t" data-t="${k}" aria-label="${NAME[k]}">${ICON[k]}</button>`).join('')}<i class="sep"></i>
    ${PEN.map((c, i) => `<button class="c" data-c="${i}" aria-label="${COLOR[i]}"><i style="background:${c}"></i></button>`).join('')}<i class="sep"></i>
    ${[7, 12, 19].map((d, i) => `<button class="z" data-w="${i}" aria-label="굵기 ${i + 1}"><i style="width:${d}px;height:${d}px"></i></button>`).join('')}<i class="sep"></i>
    <button class="t" data-u="undo" aria-label="되돌리기">${ICON.undo}</button><button class="t" data-u="redo" aria-label="다시 실행">${ICON.redo}</button>`;
  const cur = () => tool[tool.kind] || {};
  const draw = () => {
    box.querySelectorAll('[data-t]').forEach(b => { b.classList.toggle('on', b.dataset.t === tool.kind); b.setAttribute('aria-pressed', b.dataset.t === tool.kind); });
    box.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', +b.dataset.c === cur().c)); box.querySelectorAll('[data-w]').forEach(b => { b.classList.toggle('on', +b.dataset.w === cur().w); b.disabled = cur().w == null; });
    const [u, r] = ink.can(); box.querySelector('[data-u=undo]').disabled = !u; box.querySelector('[data-u=redo]').disabled = !r;
  };
  const seg = (name, list, on) => `<div class="seg" role="group" aria-label="${name}"><b>${name}</b>${list.map((t, i) => `<button data-s="${i}" class="${i === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const open = () => {                                       // 고른 도구를 한 번 더 누르면 설정이 열린다
    const k = tool.kind; pop.hidden = false;
    pop.innerHTML = k === 'pen' ? seg('필압', ['없음 (볼펜)', '약하게', '보통', '강하게'], tool.pen.feel) + '<p>그리고 잠깐 멈추면 선, 원, 네모, 세모가 반듯해집니다.</p>'
      : k === 'rub' ? seg('지우개', ['닿은 곳만', '획 통째로'], tool.rub.part ? 0 : 1) + '<button class="act" data-a="wipe">이 장면 글씨 모두 지우기</button>'
      : `<p>${{ mark: '형광펜은 글씨 밑에 깔립니다. 긋고 잠깐 멈추면 반듯해집니다.', sel: '글씨를 둘러싸면 옮기고, 모서리 점으로 키우고, 색을 바꿀 수 있습니다.', dot: '칠판에 빨간 점이 비칩니다. 저장되지 않습니다.' }[k]}</p>`;
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; b.blur(); const { t, c, w, u } = b.dataset;
    if (t) { if (t === tool.kind && pop.hidden) { open(); return; } pop.hidden = true; if (t !== tool.kind) { ink.pick(null); tool.kind = t; } }
    else pop.hidden = true;
    if (c) { if (tool.kind === 'sel' && ink.sel) return ink.selColor(+c); if (!['pen', 'mark'].includes(tool.kind)) { ink.pick(null); tool.kind = 'pen'; } cur().c = +c; }
    if (w) cur().w = +w;
    if (u) ink[u]();
    keep(tool); draw();
  });
  pop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'wipe') { ink.wipe(); pop.hidden = true; } else { if (tool.kind === 'pen') tool.pen.feel = +b.dataset.s; else tool.rub.part = b.dataset.s === '0'; open(); } keep(tool); });
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !box.contains(e.target)) pop.hidden = true; }, true);
  draw(); return draw;
}
// 칠판 귀퉁이의 작은 도구. 만질 때만 또렷해진다.
export function palette(box, ink, tool) {
  box.innerHTML = [0, 1, 2, 3].map(i => `<button class="c" data-c="${i}" aria-label="${COLOR[i]}"><i style="background:${PEN[i]}"></i></button>`).join('') + `<button class="t" data-t="rub" aria-label="지우개">${ICON.rub}</button><button class="t" data-u="1" aria-label="되돌리기">${ICON.undo}</button>`;
  const draw = () => { box.querySelectorAll('[data-c]').forEach(b => b.classList.toggle('on', tool.kind === 'pen' && +b.dataset.c === tool.pen.c)); box.querySelector('[data-t]').classList.toggle('on', tool.kind === 'rub'); box.querySelector('[data-u]').disabled = !ink.can()[0]; };
  let t = 0; const wake = () => { box.classList.add('up'); clearTimeout(t); t = setTimeout(() => box.classList.remove('up'), 5000); };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.u) ink.undo(); else if (b.dataset.t) tool.kind = 'rub'; else { tool.kind = 'pen'; tool.pen.c = +b.dataset.c; } draw(); });
  addEventListener('pointermove', wake); addEventListener('pointerdown', wake); draw(); return draw;
}
