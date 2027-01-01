// 필기 도구 막대와 도구마다의 설정. 고른 것은 기기에 적어 두어 다음에도 그대로다.
// 굿노트의 차례와 누르는 법을 따른다: 도구, 굵기 셋, 색. 무엇이든 고른 것을 한 번 더 누르면 그것의 설정이 바로 아래에 열린다.
import { icon, gear } from './icons.js';
import { toInt, toHex, trace, LASER } from './ink.js';
import { code, taper, clamp } from './stroke.js';
const NAME = { hand: '손', pen: '펜', rub: '지우개', mark: '형광펜', sel: '올가미', dot: '레이저' }, PEN = ['볼펜', '만년필', '붓펜'], KEY = 'lesson:tools2';
const FIRST = () => ({
  kind: 'pen', finger: true, zoom: true,
  pen: { type: 1, c: 0, cs: ['#FFFFFF', '#FFD84D', '#5BC8FF', '#FF7AA8', '#6FE39A', '#FF9447'].map(toInt), w: 1, ws: [3.5, 6, 10], feel: 65, smooth: 25, tip: 45, dash: false, ds: [false, false, false], snap: true },
  mark: { c: 0, cs: ['#FFE24D', '#7CF08A', '#66D9FF', '#FF8AC4', '#FFB14D', '#C79BFF'].map(toInt), w: 1, ws: [24, 38, 60], straight: false },
  rub: { w: 1, ws: [24, 52, 110], part: true, only: false, back: false }, dot: { m: 0, c: 0 },
  light: false, rest: { pen: { c: 0, cs: ['#1C1C1E', '#E5322D', '#2F7BFF', '#1FA35B', '#FF9447', '#8A4DFF'].map(toInt) }, mark: { c: 0, cs: ['#FFD60A', '#5BE584', '#4CC9FF', '#FF7AB8', '#FF9F2E', '#B98CFF'].map(toInt) } }
});
// 흰 바탕의 자료에서는 흰 펜이 보이지 않는다. 바탕이 바뀌면 색 여섯 개를 통째로 바꿔 끼운다.
export const ground = (t, light) => { if (t.light === light) return; const out = {}; for (const k of ['pen', 'mark']) { out[k] = { c: t[k].c, cs: t[k].cs }; Object.assign(t[k], t.rest[k]); } t.rest = out; t.light = light; };
export const kit = () => { const f = FIRST(); try { const v = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k of ['pen', 'mark', 'rub', 'dot']) Object.assign(f[k], v[k]); if (v.pen && !v.pen.ds) f.pen.ds = f.pen.ws.map(() => !!v.pen.dash); f.pen.dash = !!f.pen.ds[f.pen.w]; if (v.rest) { f.rest = v.rest; f.light = !!v.light; } f.finger = v.finger ?? true; f.zoom = v.zoom ?? true; } catch { /* 처음 */ } return f; };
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

const pale = n => ((n >> 16 & 255) * .299 + (n >> 8 & 255) * .587 + (n & 255) * .114) > 150;        // 밝은 색 위에는 짙은 표시
// 굵기 그림: 펜은 화면에 그어지는 굵기 그대로, 형광펜은 줄여서. 점선이면 끊어서
const stroke = (w, mark, dash) => { const v = mark ? clamp(w * .26, 4, 20) : clamp(w * .61, 1.8, 15), y = 15 - v / 2, r = mark ? Math.min(2.5, v / 2) : v / 2; return `<svg viewBox="0 0 30 30" width="30" height="30" aria-hidden="true">${(dash ? [[3, 6], [12, 6], [21, 6]] : [[3, 24]]).map(([x, l]) => `<rect x="${x}" y="${y}" width="${l}" height="${v}" rx="${dash ? Math.min(r, 1.5) : r}" fill="currentColor"/>`).join('')}</svg>`; };
const ring = w => { const d = clamp(Math.round(3.5 + w * .095) * 2, 10, 32); return `<b class="rim" style="width:${d}px;height:${d}px"></b>`; };

export function toolbar(box, pop, ink, tool) {
  let last = 'pen', view = '';
  const set = () => { keep(tool); draw(); }, o = () => tool[tool.kind];
  const use = k => { if (tool.kind === k) return; ink.pick(null); if (['pen', 'mark'].includes(tool.kind)) last = tool.kind; tool.kind = k; };
  ink.to.back = () => { use(last); set(); };
  const seg = (key, name, list, on) => `<div class="seg" role="group" aria-label="${name}">${list.map((t, i) => `<button data-${key}="${i}" class="${i === on ? 'on' : ''}" aria-pressed="${i === on}">${t}</button>`).join('')}</div>`;
  box.innerHTML = `<button data-u="undo" aria-label="되돌리기">${icon('undo', 24)}</button><button data-u="redo" aria-label="다시 실행">${icon('redo', 24)}</button><hr>
    <div class="tray">${Object.keys(NAME).map(t => `<button class="tool t-${t}" data-t="${t}" aria-label="${NAME[t]}"><i></i></button>`).join('')}</div><hr><div class="mid"></div>`;
  const mid = box.querySelector('.mid'); let made = '';
  // 단추는 한 번만 만들고 고른 표시만 바꾼다. 그래야 쓸 때마다 다시 그리지 않는다
  function draw() {
    const k = tool.kind, [u, r] = ink.can(), v = o() || {}, two = k === 'pen' || k === 'mark', look = JSON.stringify([k, v.cs, v.ws, v.ds, v.part, v.m, k === 'sel' && !!ink.clip]);
    box.querySelector('[data-u=undo]').disabled = !u; box.querySelector('[data-u=redo]').disabled = !r;
    box.querySelectorAll('.tool').forEach(b => {
      const t = b.dataset.t, x = tool[t], g = t === 'pen' ? 'pen' + x.type : t, c = t === 'dot' ? LASER[x.c] : x && x.cs ? toHex(x.cs[x.c]) : '';
      if (b.dataset.g !== g) { b.dataset.g = g; b.firstChild.innerHTML = gear(g); } b.classList.toggle('on', t === k); b.setAttribute('aria-pressed', t === k); if (c) b.style.setProperty('--c', c);
    });
    if (look !== made) {
      made = look; const go = icon('down', 16), dab = (key, i, c, n, w) => `<button class="ink${pale(n) ? ' pale' : ''}" data-${key}="${i}" style="--c:${c}" aria-label="${w} ${i + 1}"><i>${key === 'c' ? go : ''}</i></button>`;
      mid.innerHTML = (v.ws ? v.ws.map((w, i) => `<button class="wide" data-w="${i}" aria-label="${k === 'rub' ? '크기' : '굵기'} ${px(w)}픽셀"><i>${k === 'rub' ? ring(w) : stroke(w, k === 'mark', v.ds && v.ds[i])}</i></button>`).join('') : '')
        + (two ? '<s></s>' + v.cs.map((c, i) => dab('c', i, toHex(c), c, '색')).join('') : k === 'rub' ? '<s></s>' + seg('p', '지우는 방법', ['닿은 곳만', '획 통째로'], v.part ? 0 : 1) : k === 'dot' ? seg('m', '레이저 모양', ['점', '자취'], v.m) + '<s></s>' + LASER.map((c, i) => dab('l', i, c, toInt(c), '레이저 색')).join('')
          : k === 'hand' ? '<span class="say">펜과 마우스로도 화면을 만집니다</span>' : ink.clip ? '<button class="word wax" data-a="paste">여기에 붙여넣기</button>' : '<span class="say">글씨를 둘러싸서 고르세요</span>')
        + (v.ws ? `<button class="knobs" data-a="set" aria-label="${NAME[k]} 설정">${icon('knobs', 24)}</button>` : '');
    }
    mid.querySelectorAll('.ink,.wide').forEach(b => { const { c, w, l } = b.dataset, on = c ? +c === v.c : w ? +w === v.w : +l === v.c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }

  /* 설정 창: 고른 도구는 종류와 느낌, 고른 굵기는 굵기, 고른 색은 색. 누른 단추 바로 아래에 열린다 */
  const row = (key, name, min, max, step, unit, v) => `<div class="row">${key === 'ws' ? '' : `<label for="s-${key}">${name}</label>`}<input id="s-${key}" type="range" aria-label="${name}" min="${min}" max="${max}" step="${step}" value="${v}" data-k="${key}"><span class="num2"><button data-d="${key},-1" aria-label="${name} 줄이기">${icon('minus', 16)}</button><output>${px(+v)}${unit}</output><button data-d="${key},1" aria-label="${name} 늘리기">${icon('plus', 16)}</button></span></div>`;
  const flip = (key, name, on, more = '') => `<label class="set"><span>${name}${more ? `<small>${more}</small>` : ''}</span><input type="checkbox" role="switch" data-f="${key}" ${on ? 'checked' : ''}></label>`;
  function open(what, at) {
    view = what; const k = tool.kind, v = o(), line = '<canvas class="try"></canvas>'; let h = '';
    if (what === 'color') h = `<h3>색</h3><div class="swatch">${SWATCH.map(c => `<button data-x="${c}" class="${toHex(v.cs[v.c]) === c ? 'on' : ''}" aria-label="${c}"><i style="background:${c}"></i></button>`).join('')}</div><div class="row own"><label for="s-own">직접 고르기</label><input id="s-own" type="color" value="${toHex(v.cs[v.c])}"><input id="s-hex" value="${toHex(v.cs[v.c])}" maxlength="7" spellcheck="false" autocapitalize="characters" aria-label="색 번호"></div>`;
    else if (what === 'width') h = k === 'rub' ? `<h3>지우개 크기</h3><div class="try hoop"><b class="rim"></b></div>${row('ws', '크기', ...LIMIT.rub, ' px', v.ws[v.w])}` : `<h3>굵기</h3>${line}${k === 'pen' ? seg('s', '선 모양', ['실선', '점선'], v.dash ? 1 : 0) : ''}${row('ws', '굵기', ...LIMIT[k], ' px', v.ws[v.w])}`;
    else if (k === 'pen') h = `<h3>${PEN[v.type]}</h3>${line}<div class="kinds" role="group" aria-label="펜 종류">${[1, 0, 2].map(i => `<button data-p="${i}" class="${i === v.type ? 'on' : ''}" aria-pressed="${i === v.type}"><i>${gear('pen' + i, 34)}</i>${PEN[i]}</button>`).join('')}</div>${v.type ? row('feel', '필압', 0, 100, 5, '%', v.feel) + row('tip', '끝 뾰족하게', 0, 100, 5, '%', v.tip) : ''}${row('smooth', '손떨림 보정', 0, 100, 5, '%', v.smooth)}${flip('snap', '멈추면 도형으로', v.snap, '선, 원, 네모, 세모를 그리고 잠깐 멈추면 반듯해집니다')}`;
    else if (k === 'mark') h = `<h3>형광펜</h3>${line}${flip('straight', '항상 곧게', v.straight)}`;
    else if (k === 'rub') h = `<h3>지우개</h3>${seg('p', '지우는 방법', ['닿은 곳만', '획 통째로'], v.part ? 0 : 1)}${flip('only', '형광펜만 지우기', v.only)}${flip('back', '지우고 나면 펜으로', v.back, '손을 떼면 앞에 쓰던 도구로 돌아갑니다')}<button class="danger wax" data-a="wipe">이 쪽 글씨 모두 지우기</button>`;
    else return shut();
    pop.innerHTML = `<div class="in">${h}</div>`; pop.hidden = false; pop.style.setProperty('--c', v.cs ? toHex(v.cs[v.c]) : '');
    if (at) { const r = at.getBoundingClientRect(), w = pop.offsetWidth, x = r.left + r.width / 2, l = clamp(x - w / 2, 8, innerWidth - w - 8), t = box.parentElement.getBoundingClientRect().bottom + 8; pop.style.left = l + 'px'; pop.style.top = t + 'px'; pop.style.setProperty('--at', clamp(x - l, 24, w - 24) + 'px'); pop.style.setProperty('--high', innerHeight - t - 10 + 'px'); }
    show();
  }
  const show = () => {
    const c = pop.querySelector('.try'); if (!c) return; c.classList.toggle('lit', tool.light); if (tool.kind !== 'rub') return sample(c, tool, tool.kind);
    const page = document.querySelector('.inkc'), d = o().ws[o().w] * (page ? page.getBoundingClientRect().width / 1920 : .6); Object.assign(c.firstChild.style, { width: d + 'px', height: d + 'px' });      // 쪽 위에서 지워지는 크기 그대로
  };
  const shut = () => { pop.hidden = true; view = ''; };
  const slide = (key, v) => { const t = o(); if (key === 'ws') t.ws[t.w] = v; else t[key] = v; const e = pop.querySelector(`[data-k=${key}]`); if (e) { e.value = v; e.closest('.row').querySelector('output').textContent = px(+v) + (key === 'ws' ? ' px' : '%'); } show(); set(); };
  const paint = hex => { const t = o(); t.cs[t.c] = toInt(hex); set(); };

  box.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { t, c, w, u, a, m, l, p } = b.dataset, was = view, again = what => { if (was !== what) open(what, b); }; shut();
    if (t) { if (t === tool.kind) return again('tool'); use(t); }
    else if (c) { if (+c === o().c) return again('color'); o().c = +c; }
    else if (w) { const v = o(); if (+w === v.w) return again('width'); v.w = +w; if (v.ds) v.dash = !!v.ds[v.w]; }
    else if (a === 'set') return again('tool');
    else if (u) ink[u](); else if (p) tool.rub.part = p === '0'; else if (a === 'paste') ink.paste(); else if (m) tool.dot.m = +m; else if (l) tool.dot.c = +l;
    set();
  });
  pop.addEventListener('input', e => { const { k, f } = e.target.dataset; if (k) slide(k, +e.target.value); else if (f) { o()[f] = e.target.checked; show(); set(); } else if (e.target.id === 's-own') { paint(e.target.value.toUpperCase()); pop.querySelector('#s-hex').value = e.target.value.toUpperCase(); } else if (e.target.id === 's-hex' && /^#[0-9a-f]{6}$/i.test(e.target.value)) { paint(e.target.value); pop.querySelector('#s-own').value = e.target.value; } });
  pop.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { d, p, x, a, s } = b.dataset, t = o();
    if (d) { const [key, n] = d.split(','), [lo, hi, st] = key === 'ws' ? LIMIT[tool.kind] : [0, 100, 5]; slide(key, clamp(Math.round(((key === 'ws' ? t.ws[t.w] : t[key]) + n * st) / st) * st, lo, hi)); }
    else if (p) { if (tool.kind === 'pen') t.type = +p; else t.part = p === '0'; set(); open('tool'); } else if (s) { t.ds[t.w] = t.dash = s === '1'; set(); open('width'); } else if (x) { paint(x); open('color'); } else if (a === 'wipe') { ink.wipe(); shut(); }
  });
  addEventListener('pointerdown', e => { if (!pop.hidden && !pop.contains(e.target) && !box.contains(e.target)) shut(); }, true);
  // 넣은 HTML이 떠 있을 때만 「손」이 나온다. 펜 없이 마우스로 쓰는 컴퓨터에서는 처음부터 손을 쥐여 준다
  draw.web = on => { if (box.classList.contains('web') === on) return; box.classList.toggle('web', on); if (on && !ink.stat.pen && matchMedia('(pointer: fine)').matches) use('hand'); else if (!on && tool.kind === 'hand') use(last); draw(); };
  draw(); return draw;
}

// 칠판 귀퉁이의 작은 도구. 만질 때만 또렷해진다.
export function palette(box, ink, tool, full) {
  box.innerHTML = [0, 1, 2, 3].map(i => `<button class="ink" data-c="${i}" aria-label="색 ${i + 1}"><i></i></button>`).join('') + `<button data-t="rub" aria-label="지우개">${gear('rub', 32)}</button><button data-u="1" aria-label="되돌리기">${icon('undo', 26)}</button>`;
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
