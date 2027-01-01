// 필기 도구 막대와 도구마다의 설정. 고른 것은 기기에 적어 두어 다음에도 그대로다.
import { icon } from './icons.js';
import { toInt, toHex, trace, LASER } from './ink.js';
import { code, taper, clamp } from './stroke.js';
const NAME = { hand: '손', pen: '펜', mark: '형광펜', rub: '지우개', sel: '올가미', dot: '레이저' }, KEY = 'lesson:tools2';
const FIRST = () => ({
  kind: 'pen', finger: true, zoom: true,
  pen: { type: 1, c: 0, cs: ['#FFFFFF', '#FFD84D', '#5BC8FF', '#FF7AA8', '#6FE39A', '#FF9447'].map(toInt), w: 1, ws: [3.5, 6, 10], feel: 65, smooth: 25, tip: 45, dash: false, snap: true },
  mark: { c: 0, cs: ['#FFE24D', '#7CF08A', '#66D9FF', '#FF8AC4', '#FFB14D', '#C79BFF'].map(toInt), w: 1, ws: [24, 38, 60], straight: false },
  rub: { w: 1, ws: [24, 52, 110], part: true, only: false, back: false }, dot: { m: 0, c: 0 },
  light: false, rest: { pen: { c: 0, cs: ['#1C1C1E', '#E5322D', '#2F7BFF', '#1FA35B', '#FF9447', '#8A4DFF'].map(toInt) }, mark: { c: 0, cs: ['#FFD60A', '#5BE584', '#4CC9FF', '#FF7AB8', '#FF9F2E', '#B98CFF'].map(toInt) } }
});
// 흰 바탕의 자료에서는 흰 펜이 보이지 않는다. 바탕이 바뀌면 색 여섯 개를 통째로 바꿔 끼운다.
export const ground = (t, light) => { if (t.light === light) return; const out = {}; for (const k of ['pen', 'mark']) { out[k] = { c: t[k].c, cs: t[k].cs }; Object.assign(t[k], t.rest[k]); } t.rest = out; t.light = light; };
export const kit = () => { const f = FIRST(); try { const v = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k of ['pen', 'mark', 'rub', 'dot']) Object.assign(f[k], v[k]); if (v.rest) { f.rest = v.rest; f.light = !!v.light; } f.finger = v.finger ?? true; f.zoom = v.zoom ?? true; } catch { /* 처음 */ } return f; };
export const keep = t => localStorage.setItem(KEY, JSON.stringify(t));
const SWATCH = ['#FFFFFF', '#D1D1D6', '#8E8E93', '#48484A', '#1C1C1E', '#000000', '#FF3B30', '#FF7AA8', '#FF9447', '#FFD84D', '#C6E84A', '#6FE39A', '#1FA35B', '#38D0C6', '#5BC8FF', '#2F7BFF', '#6A5BFF', '#C58BFF'];
const LIMIT = { pen: [1, 40, .5], mark: [8, 120, 2], rub: [8, 240, 4] };
const px = v => `${Number.isInteger(v) ? v : v.toFixed(1)}`;

// 지금 설정으로 그은 견본 획
function sample(cv, tool, k) {
  const D = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; cv.width = w * D; cv.height = h * D; const g = cv.getContext('2d'); g.scale(D * .62, D * .62);
  const o = tool[k], W = w / .62, H = h / .62, feel = k === 'mark' ? 0 : [0, o.feel / 100 * 1.25, o.feel / 100 * 2][o.type], tip = k === 'mark' ? 0 : [0, o.tip / 100 * .8, o.tip / 100][o.type]; let p = [];
  for (let i = 0; i <= 90; i++) { const t = i / 90, x = .06 + .42 * Math.sin(t * Math.PI) ** 1.5 + .16 * Math.sin(t * 9) ** 2; p.push(30 + t * (W - 60), H / 2 + H * .2 * Math.sin(t * 7.2), code((1 + feel * (.35 + 1.5 * x ** .65 - 1)) * (1 - tip * .7 * Math.max(0, 1 - t * 9)))); }
  trace(g, { c: o.cs[o.c], w: o.ws[o.w], k: k === 'mark' ? 1 : o.dash ? 2 : 0, p: k === 'mark' ? p : taper(p, tip, 8 + o.ws[o.w] * 3.2) }, true);
}

export function toolbar(box, pop, ink, tool) {
  let last = 'pen', view = '';
  const set = () => { keep(tool); draw(); }, o = () => tool[tool.kind];
  const use = k => { if (tool.kind === k) return; ink.pick(null); if (['pen', 'mark'].includes(tool.kind)) last = tool.kind; tool.kind = k; };
  ink.to.back = () => { use(last); set(); };
  const wave = v => `<svg viewBox="0 0 34 24" width="34" height="24" aria-hidden="true"><path d="M6 15C11 5 14 7 17 12s6 6 11-3" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="${v}"/></svg>`;
  box.innerHTML = `<button data-u="undo" aria-label="되돌리기">${icon('undo', 24)}</button><button data-u="redo" aria-label="다시 실행">${icon('redo', 24)}</button>
    <div class="tray">${Object.keys(NAME).map(t => `<button class="tool t-${t}" data-t="${t}" aria-label="${NAME[t]}"><i>${tool[t] && tool[t].cs ? '<u></u>' : ''}</i></button>`).join('')}</div><div class="mid"></div>`;
  const mid = box.querySelector('.mid'); let made = '';
  // 물건은 한 번만 만들고 고른 표시만 바꾼다. 그래야 솟아오르는 움직임이 이어지고, 쓸 때마다 다시 그리지 않는다
  function draw() {
    const k = tool.kind, [u, r] = ink.can(), v = o() || {}, look = JSON.stringify([k, v.cs, v.ws, v.part, v.m, k === 'sel' && !!ink.clip]);
    box.querySelector('[data-u=undo]').disabled = !u; box.querySelector('[data-u=redo]').disabled = !r;
    box.querySelectorAll('.tool').forEach(b => { const t = b.dataset.t, x = tool[t]; b.classList.toggle('on', t === k); b.setAttribute('aria-pressed', t === k); if (x && x.cs) b.style.setProperty('--c', toHex(x.cs[x.c])); });
    if (look !== made) {
      made = look; const ink1 = k === 'pen' || k === 'mark' ? v.cs.map((c, i) => `<button class="ink cray" data-c="${i}" style="--c:${toHex(c)}" aria-label="색 ${i + 1} ${toHex(c)}"><i></i></button>`).join('') + '<hr>' : '';
      const sizes = v.ws ? v.ws.map((w, i) => `<button class="wide hue" data-w="${i}" aria-label="굵기 ${px(w)}픽셀">${k === 'rub' ? `<span class="hoop" style="width:${clamp(w * .2, 7, 24)}px;height:${clamp(w * .2, 7, 24)}px"></span>` : wave(k === 'mark' ? clamp(w * .16, 2.500, 11) : clamp(w * .55, 1.500, 11))}<b>${px(w)}</b></button>`).join('') : '';
      mid.innerHTML = ink1 + sizes + (k === 'rub' ? `<hr><button class="word wax" data-a="part">${v.part ? '닿은 곳만' : '획 통째로'}</button>` : k === 'hand' ? '<span class="say">펜과 마우스로도 화면을 만집니다</span>' : k === 'sel' ? (ink.clip ? '<button class="word wax" data-a="paste">여기에 붙여넣기</button>' : '<span class="say">글씨를 둘러싸서 고르세요</span>')
        : k === 'dot' ? `<button class="word hue" data-m="0">점</button><button class="word hue" data-m="1">자취</button><hr>${LASER.map((c, i) => `<button class="ink" data-l="${i}" style="--c:${c}" aria-label="레이저 색 ${i + 1}"><i></i></button>`).join('')}` : '');
    }
    mid.querySelectorAll('button').forEach(b => { const { c, w, m, l } = b.dataset; b.classList.toggle('on', c ? +c === v.c : w ? +w === v.w : m ? +m === v.m : l ? +l === v.c : false); });
  }

  /* 설정 창: 고른 도구나 색, 굵기를 한 번 더 누르면 그 아래에 열린다 */
  const row = (key, name, min, max, step, unit, v) => `<div class="row"><label for="s-${key}">${name}</label><input id="s-${key}" type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-k="${key}"><span class="num2"><button data-d="${key},-1" aria-label="${name} 줄이기">${icon('minus', 16)}</button><output>${px(+v)}${unit}</output><button data-d="${key},1" aria-label="${name} 늘리기">${icon('plus', 16)}</button></span></div>`;
  const flip = (key, name, on, more = '') => `<label class="set"><span>${name}${more ? `<small>${more}</small>` : ''}</span><input type="checkbox" role="switch" data-f="${key}" ${on ? 'checked' : ''}></label>`;
  const pick1 = (name, list, on) => `<div class="tabs" role="group" aria-label="${name}">${list.map((t, i) => `<button data-p="${i}" class="hue ${i === on ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  function open(what, at) {
    view = what; const k = tool.kind, v = o(); let h = '';
    if (what === 'color') h = `<h3>색 ${v.c + 1}번 바꾸기</h3><div class="swatch">${SWATCH.map(c => `<button data-x="${c}" class="${toHex(v.cs[v.c]) === c ? 'on' : ''}" aria-label="${c}"><i style="background:${c}"></i></button>`).join('')}</div><div class="row own"><label for="s-own">직접 고르기</label><input id="s-own" type="color" value="${toHex(v.cs[v.c])}"><input id="s-hex" value="${toHex(v.cs[v.c])}" maxlength="7" spellcheck="false" autocapitalize="characters" aria-label="색 번호"></div>`;
    else if (k === 'pen') h = `${pick1('펜 종류', ['볼펜', '만년필', '붓'], v.type)}<canvas class="try"></canvas>${row('ws', '굵기', ...LIMIT.pen, ' px', v.ws[v.w])}${v.type ? row('feel', '필압', 0, 100, 5, '%', v.feel) + row('tip', '끝 뾰족하게', 0, 100, 5, '%', v.tip) : ''}${row('smooth', '손떨림 보정', 0, 100, 5, '%', v.smooth)}${flip('dash', '점선', v.dash)}${flip('snap', '멈추면 도형으로', v.snap, '선, 원, 네모, 세모를 그리고 잠깐 멈추면 반듯해집니다')}`;
    else if (k === 'mark') h = `<canvas class="try"></canvas>${row('ws', '굵기', ...LIMIT.mark, ' px', v.ws[v.w])}${flip('straight', '항상 곧게', v.straight)}`;
    else if (k === 'rub') h = `${pick1('지우는 방법', ['닿은 곳만', '획 통째로'], v.part ? 0 : 1)}${row('ws', '크기', ...LIMIT.rub, ' px', v.ws[v.w])}${flip('only', '형광펜만 지우기', v.only)}${flip('back', '지우고 나면 펜으로', v.back, '손을 떼면 앞에 쓰던 도구로 돌아갑니다')}<button class="danger wax" data-a="wipe">이 쪽 글씨 모두 지우기</button>`;
    else return shut();
    pop.innerHTML = h; pop.hidden = false; if (at) { const r = at.getBoundingClientRect(), w = pop.offsetWidth; pop.style.left = clamp(r.left + r.width / 2 - w / 2, 10, innerWidth - w - 10) + 'px'; pop.style.top = box.parentElement.getBoundingClientRect().bottom + 6 + 'px'; }
    show();
  }
  const show = () => { const c = pop.querySelector('.try'); if (c) { c.classList.toggle('lit', tool.light); sample(c, tool, tool.kind); } };
  const shut = () => { pop.hidden = true; view = ''; };
  const slide = (key, v) => { const t = o(); if (key === 'ws') t.ws[t.w] = v; else t[key] = v; const e = pop.querySelector(`[data-k=${key}]`); if (e) { e.value = v; e.closest('.row').querySelector('output').textContent = px(+v) + (key === 'ws' ? ' px' : '%'); } show(); set(); };
  const paint = hex => { const t = o(); t.cs[t.c] = toInt(hex); set(); };

  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { t, c, w, u, a, m, l } = b.dataset, was = view; shut();
    if (t) { if (t === tool.kind) { if (was !== 'tool' && ['pen', 'mark', 'rub'].includes(t)) open('tool', b); return; } use(t); }
    else if (c) { if (+c === o().c) { if (was !== 'color') open('color', b); return; } o().c = +c; }
    else if (w) { if (+w === o().w) { if (was !== 'tool') open('tool', b); return; } o().w = +w; }
    else if (u) ink[u](); else if (a === 'part') tool.rub.part = !tool.rub.part; else if (a === 'paste') ink.paste(); else if (m) tool.dot.m = +m; else if (l) tool.dot.c = +l;
    set();
  });
  pop.addEventListener('input', e => { const { k, f } = e.target.dataset; if (k) slide(k, +e.target.value); else if (f) { o()[f] = e.target.checked; show(); set(); } else if (e.target.id === 's-own') { paint(e.target.value.toUpperCase()); pop.querySelector('#s-hex').value = e.target.value.toUpperCase(); } else if (e.target.id === 's-hex' && /^#[0-9a-f]{6}$/i.test(e.target.value)) { paint(e.target.value); pop.querySelector('#s-own').value = e.target.value; } });
  pop.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { d, p, x, a } = b.dataset, t = o();
    if (d) { const [key, n] = d.split(','), [lo, hi, st] = key === 'ws' ? LIMIT[tool.kind] : [0, 100, 5]; slide(key, clamp(Math.round(((key === 'ws' ? t.ws[t.w] : t[key]) + n * st) / st) * st, lo, hi)); }
    else if (p) { if (tool.kind === 'pen') t.type = +p; else t.part = p === '0'; set(); open('tool'); } else if (x) { paint(x); open('color'); } else if (a === 'wipe') { ink.wipe(); shut(); }
  });
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !box.contains(e.target)) shut(); }, true);
  // 넣은 HTML이 떠 있을 때만 「손」이 나온다. 펜 없이 마우스로 쓰는 컴퓨터에서는 처음부터 손을 쥐여 준다
  draw.web = on => { if (box.classList.contains('web') === on) return; box.classList.toggle('web', on); if (on && !ink.stat.pen && matchMedia('(pointer: fine)').matches) use('hand'); else if (!on && tool.kind === 'hand') use(last); draw(); };
  draw(); return draw;
}

// 칠판 귀퉁이의 작은 도구. 만질 때만 또렷해진다.
export function palette(box, ink, tool, full) {
  box.innerHTML = [0, 1, 2, 3].map(i => `<button class="ink" data-c="${i}" aria-label="색 ${i + 1}"><i></i></button>`).join('') + `<button data-t="rub" aria-label="지우개">${icon('rub', 26)}</button><button data-u="1" aria-label="되돌리기">${icon('undo', 26)}</button>`;
  const draw = () => { box.querySelectorAll('[data-c]').forEach(b => { b.classList.toggle('on', tool.kind === 'pen' && +b.dataset.c === tool.pen.c); b.style.setProperty('--c', toHex(tool.pen.cs[b.dataset.c])); }); box.querySelector('[data-t]').classList.toggle('on', tool.kind === 'rub'); box.querySelector('[data-u]').disabled = !ink.can()[0]; };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.u) ink.undo(); else if (b.dataset.t) tool.kind = 'rub'; else { tool.kind = 'pen'; tool.pen.c = +b.dataset.c; } draw(); });
  let t = 0; const wake = () => { document.body.classList.add('near'); clearTimeout(t); t = setTimeout(() => document.body.classList.remove('near'), 5000); }; addEventListener('pointermove', wake); addEventListener('pointerdown', wake);
  draw(); return draw;
}

// 전체 화면. 아이패드 사파리는 옛 이름으로만 되는 판이 있다.
export function fullscreen(b) {
  const d = document, r = d.documentElement, go = r.requestFullscreen || r.webkitRequestFullscreen, out = d.exitFullscreen || d.webkitExitFullscreen, on = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const draw = () => { b.innerHTML = icon(on() ? 'small' : 'full', 24); b.setAttribute('aria-label', on() ? '전체 화면 끝내기' : '전체 화면'); b.title = '전체 화면 (F)'; d.body.classList.toggle('full', on()); };
  if (!go || navigator.standalone || matchMedia('(display-mode: standalone)').matches) { b.hidden = true; return { toggle() {}, enter() {} }; }
  const run = f => { try { const p = f.call(f === go ? r : d); if (p && p.catch) p.catch(() => {}); } catch { /* 안 되는 브라우저 */ } }, toggle = () => run(on() ? out : go);
  b.onclick = () => { b.blur(); toggle(); }; for (const n of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(n, draw);
  addEventListener('keydown', e => { if ((e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); toggle(); } });
  draw(); return { toggle, enter: () => { if (!on()) run(go); } };
}
