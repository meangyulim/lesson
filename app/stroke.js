// 획 하나를 다루는 계산. 화면도 서버도 모른다(그래서 따로 시험할 수 있다).
// 획: { i 이름, s 장면, c 색, w 굵기, k 1 형광펜 · 2 점선, p [x,y,f, x,y,f, …] }  f는 0~99, 그 자리의 굵기
const TAU = Math.PI * 2, LOW = .12, SPAN = 2;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const newId = () => 's' + Math.random().toString(36).slice(2, 10);
export const round = v => Math.round(v * 10) / 10;

/* ───── 필압 ───── */
export const wide = f => LOW + SPAN * f / 99;                // f → 굵기 배수 0.12~2.12
export const code = k => Math.round(clamp((k - LOW) / SPAN, 0, 1) * 990) / 10;
export const MID = code(1);                                  // 배수 1: 정한 굵기 그대로
// 색은 0x1000000 + RRGGBB. 처음 만든 글씨는 색이 번호(0~5)이고 f의 눈금도 달라(0.3~1.7배) 읽을 때 지금 방식으로 고친다.
const FIRST = ['FFFFFF', 'FFE066', '74D3FF', 'FF86B0', '7CE8A4', 'FFA45C'];
export const modern = s => s.c >= 0x1000000 ? s : { ...s, c: 0x1000000 + parseInt(FIRST[s.c] || FIRST[0], 16), p: s.p.map((v, i) => i % 3 === 2 ? code(.3 + 1.4 * v / 99) : v) };
// 누르는 힘(0~1)을 f로. 애플펜슬은 보통 글씨에서 0.1~0.5가 나오므로 그 사이가 잘 벌어지게 한다.
// feel 0이면 필압을 쓰지 않고, 클수록 차이가 커진다.
export const press = (x, feel) => code(1 + feel * (.35 + 1.5 * clamp(x, 0, 1) ** .65 - 1));
// 필압이 없는 손가락·마우스·칠판 터치는 빠를수록 가늘게 흉내 낸다. v는 1/1000초에 움직인 거리.
export const speed = v => clamp(.62 - v * .16, .08, .62);
// 획 끝을 뾰족하게. tip 0~1, len은 뾰족해지는 길이
export function taper(p, tip, len) {
  if (!tip || p.length < 9) return p; const q = [...p]; let d = 0;
  for (let i = p.length - 3; i >= 0 && d < len; i -= 3) { q[i + 2] = code(wide(p[i + 2]) * (1 - tip * (1 - d / len) ** 1.3)); if (i) d += Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]); }
  return q;
}

/* ───── 모양: 점 사이를 부드러운 곡선으로 잇고 자리마다 굵기를 준다 ───── */
export function spine(s) {
  const p = s.p, n = p.length / 3, h = s.w / 2, out = [];
  const R = i => { const a = p[Math.max(0, i - 1) * 3 + 2], b = p[i * 3 + 2], c = p[Math.min(n - 1, i + 1) * 3 + 2]; return Math.max(.6, h * wide((a + 2 * b + c) / 4)); };
  if (n === 1) return [[p[0], p[1], R(0) * 1.2]];
  let x0 = p[0], y0 = p[1], r0 = R(0); out.push([x0, y0, r0]);
  for (let i = 1; i < n; i++) {
    const cx = p[i * 3], cy = p[i * 3 + 1], e = i === n - 1, cr = R(i);
    const x1 = e ? cx : (cx + p[i * 3 + 3]) / 2, y1 = e ? cy : (cy + p[i * 3 + 4]) / 2, r1 = e ? cr : (cr + R(i + 1)) / 2;
    const m = clamp(Math.ceil((Math.hypot(cx - x0, cy - y0) + Math.hypot(x1 - cx, y1 - cy)) / Math.max(1.2, Math.min(r0, cr, r1) * .7)), 1, 40);
    for (let j = 1; j <= m; j++) { const t = j / m, u = 1 - t, a = u * u, b = 2 * u * t, c = t * t; out.push([a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1, r0 + (r1 - r0) * t]); }
    x0 = x1; y0 = y1; r0 = r1;
  }
  return out;
}
// 동그라미와 사다리꼴을 모두 같은 방향으로 돌려 하나로 칠한다. 겹쳐도 구멍이나 이음매가 생기지 않는다.
export function outline(s, path) {
  const q = spine(s), on = s.w * 2.4 + 7, all = on + s.w * 2 + 9; let o = null, d = 0, z = q[0];
  for (const a of q) {
    if (s.k === 2) { d += Math.hypot(a[0] - z[0], a[1] - z[1]); z = a; if (d % all > on) { o = null; continue; } }        // 점선의 빈 자리
    path.moveTo(a[0] + a[2], a[1]); path.arc(a[0], a[1], a[2], 0, TAU);
    if (o) {
      const dx = a[0] - o[0], dy = a[1] - o[1], d = Math.hypot(dx, dy);
      if (d > 1e-6) { const nx = dy / d, ny = -dx / d; path.moveTo(o[0] + nx * o[2], o[1] + ny * o[2]); path.lineTo(a[0] + nx * a[2], a[1] + ny * a[2]); path.lineTo(a[0] - nx * a[2], a[1] - ny * a[2]); path.lineTo(o[0] - nx * o[2], o[1] - ny * o[2]); path.closePath(); }
    }
    o = a;
  }
  return path;
}
export function bounds(list, pad = 0) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const s of list) { const h = s.w * .9 + pad, p = s.p; for (let i = 0; i < p.length; i += 3) { a = Math.min(a, p[i] - h); b = Math.min(b, p[i + 1] - h); c = Math.max(c, p[i] + h); d = Math.max(d, p[i + 1] + h); } }
  return [a, b, c, d];
}

/* ───── 지우개 ───── */
const far = (x, y, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy, t = l ? clamp(((x - x0) * dx + (y - y0) * dy) / l, 0, 1) : 0; return Math.hypot(x - x0 - dx * t, y - y0 - dy * t); };
const cross = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0; };
// 지우개가 e=[x0,y0,x1,y1]로 움직인 길에서 획의 마디 i(점 i와 i+1 사이)가 닿았는지
const near = (p, i, e, R) => {
  const a = i * 3, x0 = p[a], y0 = p[a + 1]; if (a + 3 >= p.length) return far(x0, y0, ...e) <= R;
  const x1 = p[a + 3], y1 = p[a + 4];
  return far(x0, y0, ...e) <= R || far(x1, y1, ...e) <= R || far(e[0], e[1], x0, y0, x1, y1) <= R || far(e[2], e[3], x0, y0, x1, y1) <= R || cross([x0, y0], [x1, y1], [e[0], e[1]], [e[2], e[3]]);
};
export const touches = (s, e, r) => { const R = r + s.w * .4, n = Math.max(1, s.p.length / 3 - 1); for (let i = 0; i < n; i++) if (near(s.p, i, e, R)) return true; return false; };
// 닿은 곳만 도려낸다. 안 닿았으면 null, 닿았으면 남은 토막들(없으면 빈 목록).
export function cut(s, e, r) {
  if (!touches(s, e, r)) return null;
  const R = r + s.w * (s.k ? .5 : .25), q = thick(s.p, Math.max(3, r * .4)), runs = []; let run = [];
  for (let i = 0; i < q.length; i += 3) { if (far(q[i], q[i + 1], ...e) <= R) { if (run.length > 3) runs.push(run); run = []; } else run.push(q[i], q[i + 1], q[i + 2]); }
  if (run.length > 3) runs.push(run);
  if (runs.length === 1 && runs[0].length === q.length) return null;
  return runs.map(p => ({ ...s, i: newId(), p }));
}
const thick = (p, gap) => {                                  // 점이 드문 곳(반듯한 도형)은 사이를 채워야 깔끔하게 잘린다
  const out = [p[0], p[1], p[2]];
  for (let i = 3; i < p.length; i += 3) { const m = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / gap); for (let j = 1; j <= m; j++) { const t = j / m; out.push(...(j === m ? [p[i], p[i + 1], p[i + 2]] : [round(p[i - 3] + (p[i] - p[i - 3]) * t), round(p[i - 2] + (p[i + 1] - p[i - 2]) * t), Math.round(p[i - 1] + (p[i + 2] - p[i - 1]) * t)])); } }
  return out;
};

/* ───── 올가미 ───── */
const inside = (poly, x, y) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, d] = poly[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) r = !r; } return r; };
export const lassoed = (list, poly) => list.filter(s => { let k = 0; const n = s.p.length / 3; for (let i = 0; i < n; i++) if (inside(poly, s.p[i * 3], s.p[i * 3 + 1])) k++; return k / n >= .6; });
// m = { ox, oy, k, dx, dy }: (ox,oy)를 붙잡고 k배 한 뒤 옮긴다
export const moved = (s, m) => ({ ...s, i: newId(), w: round(s.w * m.k), p: s.p.map((v, j) => j % 3 === 2 ? v : round(j % 3 ? m.oy + (v - m.oy) * m.k + m.dy : m.ox + (v - m.ox) * m.k + m.dx)) });

/* ───── 도형: 그리고 잠깐 멈추면 반듯하게 ───── */
const walk = (pts, close, f = MID) => { const out = [], q = close ? [...pts, pts[0]] : pts; for (let i = 1; i < q.length; i++) { const [x0, y0] = q[i - 1], [x1, y1] = q[i], m = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 24)); for (let j = i === 1 ? 0 : 1; j <= m; j++) out.push(round(x0 + (x1 - x0) * j / m), round(y0 + (y1 - y0) * j / m), f); if (i < q.length - 1) out.push(...out.slice(-3), ...out.slice(-3)); } return out; };
export const line = (x0, y0, x1, y1) => {                    // 거의 가로·세로면 딱 맞춘다
  const a = Math.abs(Math.atan2(y1 - y0, x1 - x0)), t = .045; if (a < t || Math.PI - a < t) y1 = y0; else if (Math.abs(a - Math.PI / 2) < t) x1 = x0;
  return walk([[x0, y0], [x1, y1]]);
};
const corners = (q, eps) => { if (q.length < 3) return q; let m = 0, at = 0; const a = q[0], b = q.at(-1); q.forEach((c, i) => { const d = far(c[0], c[1], a[0], a[1], b[0], b[1]); if (d > m) { m = d; at = i; } }); return m <= eps ? [a, b] : [...corners(q.slice(0, at + 1), eps).slice(0, -1), ...corners(q.slice(at), eps)]; };
export function shape(p) {                                   // { kind, p } 또는 null
  const q = []; for (let i = 0; i < p.length; i += 3) q.push([p[i], p[i + 1]]);
  let len = 0; for (let i = 1; i < q.length; i++) len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
  if (len < 110) return null;                                // 작은 글씨의 받침이나 점을 도형으로 바꾸지 않는다
  const a = q[0], b = q.at(-1), gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (gap > len * .9 && Math.max(...q.map(c => far(c[0], c[1], ...a, ...b))) < gap * .07) return { kind: 'line', p: line(...a, ...b) };
  if (gap > len * .22) return null;                          // 닫히지 않은 모양은 그대로 둔다
  const xs = q.map(c => c[0]), ys = q.map(c => c[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  let rx = (x1 - x0) / 2, ry = (y1 - y0) / 2; if (rx < 14 || ry < 14) return null;
  const off = q.reduce((t, c) => t + Math.abs(Math.hypot((c[0] - cx) / rx, (c[1] - cy) / ry) - 1), 0) / q.length;
  if (off < .075) {
    if (Math.abs(rx - ry) < Math.max(rx, ry) * .14) rx = ry = (rx + ry) / 2;
    const m = Math.max(24, Math.round((rx + ry) / 5)), o = []; for (let i = 0; i <= m; i++) o.push(round(cx + rx * Math.cos(TAU * i / m)), round(cy + ry * Math.sin(TAU * i / m)), MID);
    return { kind: 'round', p: o };
  }
  // 모서리: 가장 먼 점에서 시작해 한 바퀴 돌며 꺾인 곳을 찾는다
  let s = 0, m = 0; q.forEach((c, i) => { const d = Math.hypot(c[0] - cx, c[1] - cy); if (d > m) { m = d; s = i; } });
  const loop = [...q.slice(s), ...q.slice(0, s + 1)]; let v = corners(loop, Math.hypot(rx, ry) * .17).slice(0, -1);
  const turn = i => { const A = v[(i + v.length - 1) % v.length], B = v[i], C = v[(i + 1) % v.length]; return Math.abs(Math.abs(((Math.atan2(C[1] - B[1], C[0] - B[0]) - Math.atan2(B[1] - A[1], B[0] - A[0])) * 180 / Math.PI + 540) % 360 - 180)); };
  v = v.filter((c, i) => turn(i) > 28);
  if (v.length === 4) { const flat = Math.max(...[0, 1, 2, 3].map(i => { const A = v[i], B = v[(i + 1) % 4]; return Math.min(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1])) / Math.hypot(A[0] - B[0], A[1] - B[1]); })); return { kind: 'four', p: walk(flat < .22 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : v, true) }; }
  return v.length === 3 ? { kind: 'three', p: walk(v, true) } : null;
}
