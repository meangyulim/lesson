// 대본: PDF에서 슬라이드마다 할 말을 나누고, 칠판에 띄울 자료의 쪽과 짝을 짓는다. 글자와 그 자리만 보고 셈하며, 화면도 저장도 모른다.
//   쪽 하나: { w, h, items: [{ s 글자, x, y 아래로 커짐, w, h 글자 크기 }] } (pages.js의 words)
//   나눈 대본: [{ n 슬라이드 번호, head 제목, text 할 말, page 대본의 몇째 쪽(0부터) }]
const LABEL = ['큰 흐름', '설명 순서', '다음 장으로', '예상 답', '발문', '질문', '흐름', '설명', '판서', '필기', '칠판', '정답', '풀이', '답', 'Q', '기출', '연결', '주의', '강조', '핵심', '목적', '목표', '활동', '참고', '정리', '비유', '예시', '보충', '심화', '오개념', '예고', '메모'], FIRM = ['발문', '흐름', '판서', '정답', 'Q', '답'];
const CHIP = /누적\s*[\d.]+\s*분|^[\d.]+\s*분(\s|$)|클릭 애니|(학습지|활동지) ■|굿노트 \d/, DRAWN = /^(판서\s*)?(완성|칠판) 모습|^판서 예시/, DOT = /^[-•▪◦*]\s/, WORD = '슬라이드|slide|장면|#|no\\.?', LONE = new RegExp(`^(${WORD})?\\s*0?(\\d{1,3})\\s*(번|장|쪽)?\\.?$`, 'i');
const mode = (l, r = .1) => { const m = new Map(); let best = 0, top = 0; for (const [v, n] of l) { const k = Math.round(v / r), c = (m.get(k) || 0) + n; m.set(k, c); if (c > top) { top = c; best = k; } } return best * r; };
const plain = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), labelOf = (t, l = LABEL) => l.find(l => t === l || t.startsWith(l) && /[\s:：]/.test(t[l.length]));

/* 이어진 글자를 한 줄로. 두 번 겹쳐 그린 글자는 한 번만 센다. 넓은 틈은 \u2003으로 남겨 둔다 */
function rows({ items }) {
  const out = [], seen = new Set(); let c = null;
  for (const i of items) {
    if (!i.s) continue; const blank = !i.s.trim(); if (!blank) { const k = `${i.s}|${Math.round(i.x)}|${Math.round(i.y)}`; if (seen.has(k)) continue; seen.add(k); }
    if (c && Math.abs(i.y - c.y) < Math.max(2, c.h * .3) && i.x - c.r < (c.h || 9) * 1.3 && i.x - c.r > -9) { if ((blank ? i.w : i.x - c.r) > Math.max(6, c.h * .9)) c.t += '\u2003'; c.t += i.s; c.r = Math.max(c.r, i.x + i.w); if (i.h) { c.h = Math.max(c.h, i.h); if (!blank) c.big.push([i.h, i.s.length]); } }
    else if (!blank) out.push(c = { t: i.s, x: i.x, r: i.x + i.w, y: i.y, h: i.h, big: [[i.h, i.s.length]] });
  }
  for (const c of out) { c.tags = c.t.trim().replace(/\s*\u2003\s*/g, ' · ').replace(/ +/g, ' '); c.t = c.t.replace(/\s+/g, ' ').trim(); c.m = mode(c.big); } return out;
}
// 머리글과 쪽 아래 글: 여러 쪽의 같은 자리에 되풀이된다
function furniture(all, high) {
  const m = new Map(), key = c => c.t.replace(/\d+/g, '0') + '|' + Math.round(c.y / 6), rim = c => (c.y < high * .09 || c.y > high * .92) && /\D/.test(c.t) && !CHIP.test(c.t) && !labelOf(c.t) && !(LONE.exec(c.t) || [])[1];
  all.forEach((l, p) => { for (const c of l) if (rim(c)) m.set(key(c), (m.get(key(c)) || new Set()).add(p)); }); return c => rim(c) && (m.get(key(c)) || []).size > Math.max(1, all.length * .3);
}
// 커지기만 하는 가장 긴 번호 줄. 건너뛰는 것은 조금만 봐준다
function chain(l) {
  const best = l.map(() => 1), from = l.map(() => -1), out = []; let top = -1;
  l.forEach((b, j) => { for (let i = 0; i < j; i++) { const d = b.n - l[i].n; if (d > 0 && d < 8 && best[i] + 1 - d * .01 > best[j]) { best[j] = best[i] + 1 - d * .01; from[j] = i; } } if (top < 0 || best[j] > best[top]) top = j; });
  for (let j = top; j >= 0; j = from[j]) out.unshift(l[j]); return out;
}

/* 대본 PDF → 나눈 대본. 슬라이드 번호를 찾지 못하면 null.
   번호는 세 군데서 찾는다: 작은 그림 아래에 따로 적힌 것(표), 제목 앞에 적힌 것, 「슬라이드 3」처럼 한 줄에 혼자 적힌 것 */
export function talk(pages) {
  if (!pages.length) return null; const all = pages.map(rows), same = furniture(all, pages[0].h), body = mode(all.flatMap(l => l.flatMap(c => c.big))), led = new RegExp(`^[[【<]?\\s*(?:${WORD})?\\s*0?(\\d{1,3})\\s*(?:번|장|쪽|[.)\\]】>:])?\\s+(?=\\S)(.+)$`, 'i'), call = new RegExp(`^(${WORD}|\\[|【|<)`, 'i');
  const side = [], lead = [], solo = []; all.forEach((l, page) => l.forEach((c, k) => {
    if (same(c)) return; let m = LONE.exec(c.t); if (m) { const t = l.slice(k + 1).find(q => q.x > c.r + 12 || q.r < c.x - 12), a = { n: +m[2], page, c, x: (c.x + c.r) / 2, edge: c.y > pages[page].h * .93 || c.y < pages[page].h * .05 }; if (m[1] || m[3]) solo.push({ ...a, x: c.x, y: c.y, at: c.x, name: ' ' }); if (t) side.push({ ...a, y: Math.min(t.y, c.y), at: t.x }); return; }
    m = led.exec(c.t); if (m && !CHIP.test(c.t) && (c.h > body * 1.04 || call.test(c.t))) lead.push({ n: +m[1], page, c, x: c.x, y: c.y, at: c.x, name: m[2] });
  }));
  const foot = side.filter(a => a.edge && side.filter(b => b.edge && b.n - b.page === a.n - a.page && Math.abs(b.c.y - a.c.y) < 4).length > pages.length * .5), order = l => l.sort((p, q) => p.page - q.page || p.y - q.y);
  const pick = (l, w) => { let top = []; for (const a of l) { const c = chain(l.filter(b => Math.abs(b.x - a.x) < w)); if (c.length > top.length) top = c; if (top.length >= l.length) break; } return top; };      // 같은 세로줄에 놓인 번호끼리
  const found = [pick(order(side.filter(x => !foot.includes(x))), 9), pick(order(lead), 14), pick(order(solo), 14)].sort((a, b) => b.length - a.length)[0]; if (found.length < 3) return null;
  const left = mode(found.map(s => [s.at, 1]), 1), own = new Set(found.map(s => s.c)), out = found.map(s => ({ n: s.n, page: s.page, y: s.y - 3, head: s.name || '', lines: [] })); let i = -1;
  all.forEach((l, page) => {
    const put = l.filter(c => !(own.has(c) && !(found.find(s => s.c === c).name || '').trim()) && !same(c) && c.x > left - 22 && c.y < pages[page].h * .972).sort((p, q) => Math.abs(p.y - q.y) < 3 ? p.x - q.x : p.y - q.y);
    for (const c of put) { while (out[i + 1] && (out[i + 1].page < page || out[i + 1].page === page && out[i + 1].y <= c.y)) i++; if (i < 0) continue; const s = out[i], z = s.lines.at(-1); if (z && z.page === page && Math.abs(z.y - c.y) < 3) { z.t += ' ' + c.t; z.tags += ' · ' + c.tags; z.r = Math.max(z.r, c.r); z.h = Math.max(z.h, c.h); z.m = Math.max(z.m, c.m); } else s.lines.push({ ...c, page }); }
  });
  const every = out.flatMap(s => s.lines), gap = mode(out.flatMap(s => s.lines.slice(1).map((c, k) => [c.page === s.lines[k].page ? c.y - s.lines[k].y : 0, 1])).filter(g => g[0] > body && g[0] < body * 2.2), .5);
  const words = new Map(); for (const c of every) c.t.split(' ').forEach((w, k, l) => { if (k && k < l.length - 1) { w = w.replace(/[^\p{L}\p{N}]+$/u, ''); words.set(w, (words.get(w) || 0) + 1); } });
  const wraps = out.flatMap(s => s.lines.filter((c, k) => { const q = s.lines[k + 1]; return q && q.page === c.page && q.y - c.y < gap * 1.08 && q.m > body * .9 && c.m > body * .9 && !labelOf(q.t) && !DOT.test(q.t); })), far = l => { const v = l.map(c => c.r).sort((p, q) => p - q); return v[Math.floor(v.length * .97)] || 0; };
  const edges = new Map(), edge = c => { const k = Math.round(c.x); if (!edges.has(k)) { const l = wraps.filter(q => Math.abs(q.x - c.x) < 1.5); edges.set(k, l.length > 5 ? far(l) : far(wraps.length ? wraps : every)); } return edges.get(k); }, rest = wraps.map(c => edge(c) - c.r).sort((p, q) => p - q);
  const ctx = { edge, body, gap, words, apart: (rest[rest.length >> 1] || 0) > body * .75 };      // apart: 낱말 단위로 줄을 바꾼 글. 줄 끝이 들쭉날쭉하다
  return out.map(s => ({ n: s.n, page: s.page, ...tidy(s.lines, ctx, s.head) }));
}

/* 줄이 바뀐 자리를 붙일지 띄울지. 낱말 가운데서 줄을 바꾸는 글이 많아서 글자 수와 토씨와 이 글에 나온 낱말로 가늠한다 */
const SURE = /^(을|를|은|는|로|으로|에서|에게|까지|부터|이다|한다|된다|했다|하며|하여|하는|해서|되는|되어|는데|인데|므로|으므로)$/, UNIT = /^(번|배|쪽|개|년|장|분|초|도|만|억|조|광년|등급|시|월|일|칸|줄|차시|학년|에|의|은|는|이|가|을|를|로|과|와|까지|부터|보다|에서)/;
const TAIL = /^(을|를|은|는|이|가|의|에|와|과|도|로|으로|다|이다|한다|된다|했다|었다|였다|에서|에게|서|서는|까지|부터|처럼|보다|마다|만|들|들이|들은|들을|인데|이고|이며|이라|이라는|이므로|이지만|이면|이나|하며|하고|하면|하는|하여|하게|해서|되는|되어|되고|되면|씩|쯤|째|짜리|끼리|게|고|지|며|면|니|니까|는데|기|음)$/;
function glue(a, b, { edge, body, words, apart }) {
  if (/[([{「『“‘<]$/.test(a.t) || /^[)\]}」』”’>,.!?]/.test(b)) return ''; const A = a.t.split(' ').pop(), B = b.split(' ')[0].replace(/[^\p{L}\p{N}]+$/u, ''), pure = A.replace(/^[^\p{L}\p{N}]+/u, ''), z = pure.slice(-1), q = B[0] || '';
  if (/[→=+×÷/:,.!?·—)」』”’]$/.test(a.t) || /^[→=+×÷/(「『“‘<·—]/.test(b) || /\d$/.test(A) && /^[\d(]/.test(b)) return ' ';
  const known = () => { for (const w of words.keys()) if (w.startsWith(pure + q)) return true; return false; };      // 이 두 글자를 이어 쓴 낱말이 글 안에 있는지
  if (apart || edge(a) - a.r > body * 1.2) return /[가-힣]/.test(z) && /[가-힣]/.test(q) && (SURE.test(B) || !words.has(pure) && !words.has(B) && known()) ? '' : ' ';
  if (/\d/.test(z)) return UNIT.test(B) ? '' : ' '; if (/[\dA-Za-z]/.test(q) || /[A-Za-z]/.test(z) && !TAIL.test(B)) return ' ';
  return TAIL.test(B) || known() ? '' : words.has(B) || words.has(pure) ? ' ' : '';
}
const wide = (w, h) => [...w].reduce((a, c) => a + (c > '\u2e80' ? .92 : /[.,:;!'"()|]/.test(c) ? .3 : .56), 0) * h;
function tidy(lines, ctx, given) {                           // 한 슬라이드의 줄들 → 제목, 시간 같은 꼬리표는 ( ) 한 줄로, 나머지는 문단마다 한 줄
  const { body, gap, edge } = ctx, chips = [], out = []; let head = given, k = given.trim() || !given ? 1 : 0, drawn = false, last = null;
  if (!given && lines[0]) { head = lines[0].t; const h = lines[0].m; while (h > body * 1.04 && lines[k] && Math.abs(lines[k].m - h) < .25 && !labelOf(lines[k].t)) head += ' ' + lines[k++].t; }
  while (lines[k] && !labelOf(lines[k].t) && (CHIP.test(lines[k].t) || lines[k].m < body * .9)) chips.push(lines[k++].tags);
  for (; k < lines.length; k++) {
    const c = lines[k], name = labelOf(c.t), dot = DOT.test(c.t); if (DRAWN.test(c.t)) { drawn = true; last = null; continue; } if (name) drawn = false; if (drawn || c.h < body * .84) continue;      // 판서 그림 속 글자는 뺀다
    const t = dot ? '- ' + c.t.slice(1).trim() : name ? `${name} ${c.t.slice(name.length).replace(/^[\s:：]+/, '')}`.trim() : c.t;
    // 다음 낱말이 들어갈 자리가 남았는데도 줄을 바꿨거나 줄 사이가 넓으면 새 문단이다
    const fresh = !last || name || dot || edge(last) - last.r > wide(t.split(' ')[0], body) * 1.1 + body * .6 || c.page === last.page && c.y - last.y > gap * 1.08 && edge(last) - last.r > body * .2 && !/[→=+(,·—]$/.test(last.t);
    if (fresh) out.push(t); else out[out.length - 1] += glue(last, t, ctx) + t; last = c;
  }
  return { head: head.trim(), text: [...(chips.length ? [`(${chips.join(' · ')})`] : []), ...out.map(s => s.replace(/\s+/g, ' ').trim())].join('\n').slice(0, 6000) };
}

/* 칠판에 띄울 자료의 쪽마다: 찍혀 있는 번호(없으면 0)와 눈에 띄는 글. names: 세로 쪽을 위아래로 나눈 자료 */
export function marks(pages, names = '') {
  const all = pages.map(rows), spots = [], no = pages.map(() => 0); let best = [];
  all.forEach((l, p) => { const { w, h } = pages[p]; for (const c of l) { const m = /^(?:p\.?\s*)?0?(\d{1,3})(?:\s*\/\s*\d{1,3})?$/i.exec(c.t), x = (c.x + c.r) / 2 / w, y = c.y / h; if (m && (y > .86 || y < .12)) spots.push({ p, n: +m[1], x, y }); } });
  for (const a of spots) { const l = spots.filter(b => Math.abs(b.x - a.x) < .03 && Math.abs(b.y - a.y) < .03); if (l.length > best.length) best = l; }
  if (best.length >= Math.max(3, pages.length * .3)) for (const b of best) no[b.p] = no[b.p] || b.n;
  const head = all.map(l => heads(l.map(c => [c.m, c.t]))), at = names ? names.split(',').map(x => parseInt(x) - 1) : no.map((_, i) => i); return { no: at.map(i => no[i] || 0), head: at.map(i => head[i] || '') };
}
// 큰 글씨부터 120자. 쪽의 제목이 맨 앞에 온다. l: [[글씨 크기, 글]]
export const heads = l => { let out = ''; for (const [, t] of l.map((c, i) => [...c, i]).sort((a, b) => Math.abs(b[0] - a[0]) < .6 ? a[2] - b[2] : b[0] - a[0])) { if (out.length > 110) break; if (/\D/.test(t)) out += (out ? ' ' : '') + t; } return out.slice(0, 120); };

const twos = s => { const t = plain(s), o = new Set(); for (let i = 1; i < t.length; i++) o.add(t[i - 1] + t[i]); return o; };
/* 자료의 쪽마다 대본의 몇째 것인지. 찍힌 번호와 제목을 함께 보고, 차례가 뒤로 가지 않게 한꺼번에 맞춘다 → { of: [차례], like 제목이 맞는 정도 0~1 } */
export function pair({ no, head }, says) {
  const P = no.length, S = says.length, want = says.map(s => twos(s.head)), have = head.map(twos), near = have.map(h => want.map(w => { if (!w.size) return 0; let k = 0; for (const x of w) if (h.has(x)) k++; return k / w.size; }));
  const at = new Map(says.map((s, i) => [s.n, i])), told = no.map(n => at.get(n)), seen = told.map((s, p) => [s, p]).filter(([s]) => s != null && want[s].size), trust = seen.length ? seen.filter(([s, p]) => near[p][s] > .5).length / seen.length : 1, w = trust > .6 ? 1.5 : trust > .3 ? .5 : .1;      // 찍힌 번호가 제목과 자꾸 어긋나면 덜 믿는다
  const fit = (p, s) => near[p][s] * 1.6 + (told[p] === s ? w : 0) + (says[s].n === p + 1 ? .1 : 0), best = [], from = [];
  for (let p = 0; p < P; p++) { let top = -1, k = 0; best[p] = []; from[p] = []; for (let s = 0; s < S; s++) { if (p && best[p - 1][s] > top) { top = best[p - 1][s]; k = s; } best[p][s] = (p ? top : 0) + fit(p, s); from[p][s] = k; } }
  const of = []; let s = best[P - 1].indexOf(Math.max(...best[P - 1])); for (let p = P - 1; p >= 0; p--) { of[p] = s; s = from[p][s]; }
  // 번호도 없고 제목도 맞지 않는 쪽은 앞뒤를 보고 정한다. 문제만 먼저 보이는 쪽이 많아서 뒤쪽에 붙인다
  const sure = of.map((s, p) => near[p][s] >= .35 || told[p] === s && w > 1); if (!sure.includes(true)) return { of: of.map((_, p) => Math.min(S - 1, p)), like: 0, trust: 0 }; for (let p = 0; p < P; p++) { if (sure[p]) continue; let e = p; while (e < P && !sure[e]) e++; const k = e - p, a = p ? of[p - 1] : -1, b = e < P ? of[e] : S; for (let t = 1; t <= k; t++) of[p + t - 1] = a < 0 ? Math.max(0, b - (k + 1 - t)) : e < P ? b - a < 2 ? b : a + Math.round(t * (b - a) / (k + 1)) : Math.min(S - 1, a + t); p = e; }
  return { of, like: near.reduce((a, l, p) => a + l[of[p]], 0) / P, trust };
}
/* 수업의 자료마다 어느 대본을 쓸지 → Map(자료 → { id 대본, of: [쪽마다 대본의 몇째 것] }). read(자료): 읽어 둔 것 { no, head } 또는 { say } */
export function match(items, read) {
  const decks = items.filter(x => x.role === 'board' && (read(x.id) || {}).no), says = items.filter(x => x.role === 'me' && ((read(x.id) || {}).say || []).length), out = new Map(), used = new Set();
  for (const d of decks) { let top = null; for (const t of says) { const m = read(d.id), { say } = read(t.id), r = pair(m, say); if (r.like >= .5 && m.no.length >= say.length * .3 && (!top || r.like > top.like - .03)) top = { ...r, id: t.id }; }      // 비슷하면 나중에 넣은 대본(고친 판)을 쓴다
    if (top) { out.set(d.id, top); used.add(top.id); } }
  // 제목으로 짝을 찾지 못한 대본: 번호나 쪽 수가 맞는 자료가 하나뿐이면 그 자료의 것으로 본다
  for (const t of says) { if (used.has(t.id)) continue; const { say } = read(t.id), last = say.at(-1).n, l = decks.filter(d => { if (out.has(d.id)) return false; const { no } = read(d.id), all = new Set(no.filter(Boolean)); return all.size > 2 ? Math.max(...all) <= last * 1.1 + 1 && all.size >= say.length * .7 : Math.abs(no.length - last) <= Math.max(1, last * .1); }); if (l.length === 1) out.set(l[0].id, { id: t.id, of: pair({ ...read(l[0].id), head: read(l[0].id).no.map(() => '') }, say).of }); }
  return out;
}

/* 화면에 놓을 모양으로: [{ tag 꼬리표 } 또는 { name 이름표, text, dot }]. own: 선생님이 손으로 적은 글이면 이름표를 아껴서 붙인다 */
export const lines = (t, own) => t.split('\n').map(s => s.trim()).filter(Boolean).map((s, i) => { if (!i && !own && /^\(.*\)$/.test(s)) return { tag: s.slice(1, -1) }; const name = labelOf(s, own ? FIRM : LABEL) || own && labelOf(s.split(/[:：]/)[0] + ' ') && /^[^\s]+\s?[:：]/.test(s) && labelOf(s); const rest = name ? s.slice(name.length).replace(/^[\s:：]+/, '') : s; return { name: name || '', text: DOT.test(rest) ? rest.slice(2) : rest, dot: DOT.test(rest) }; });
