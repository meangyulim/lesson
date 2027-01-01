// 수업 하나 = 순서대로 이은 자료들. 쪽 번호는 수업 전체로 이어지고, 글씨와 대본은 자료마다 따로 저장한다.
// 그래야 순서를 바꾸거나 사이에 끼워 넣어도 글씨가 제자리에 남는다. 화면은 모르는 계산만 모은 곳.
// 자료: { id, kind made·pdf·ppt·slide·html, title, count 쪽 수, light, names }
//   html에는 더 있다: cut 나눠 보내는 조각 수 · tone 쪽마다 밝은지('0110') · web { w 화면 폭, h 길게 미는 화면의 높이, way·key·base 안에 든 쪽을 넘기는 법 }

// 파일 이름으로 무엇인지 가린다. pdf·ppt·html은 칠판에 띄울 수 있다. 나머지(한글 등)는 file: 보관했다가 내려받기만 한다
export const kindOf = f => /\.pptx?$/i.test(f.name) ? 'ppt' : /\.pdf$/i.test(f.name) || f.type === 'application/pdf' ? 'pdf' : /\.html?$/i.test(f.name) || f.type === 'text/html' ? 'html' : 'file';

// 칠판에 보낼 짐이 몇 개인지. 만든 장면은 칠판이 사이트에서 바로 받으니 보낼 것이 없다
export const load = p => p.kind === 'made' ? 0 : p.cut || p.count;
// 자료마다 수업 전체의 몇째 쪽에서 시작하는지(from)와 몇째 짐부터인지(box)를 매긴다
export const lay = list => { let from = 0, box = 0; return list.map(p => { const q = { ...p, from, box }; from += p.count; box += load(p); return q; }); };
export const sum = parts => parts.reduce((a, p) => a + p.count, 0);
// 수업 전체의 n째 쪽 → [자료, 그 자료의 몇째 쪽]
export const seat = (parts, n) => { let i = parts.length - 1; while (i > 0 && n < parts[i].from) i--; return i; };
export const spot = (parts, n) => { const p = parts[seat(parts, n)]; return [p.id, n - p.from]; };
// 반별로 멈춘 자리 → 수업 전체의 몇째 쪽. 자료 하나짜리였던 예전 기록에는 자료 번호(at)가 없고, 그때는 수업 번호가 곧 자료 번호다
export const back = (parts, w, set) => { const p = w && parts.find(p => p.id === (w.at || set)); return p ? p.from + Math.min(w.n || 0, p.count - 1) : 0; };
// 칠판에 알려 줄 이름표. 파일 이름이나 드라이브 번호는 보내지 않는다
export const slim = parts => parts.map(({ id, kind, title, count, light, names, cut, tone, web }) => ({ id, kind, title, count, ...(light ? { light } : {}), ...(names ? { names } : {}), ...(cut ? { cut, tone, web } : {}) }));
// 열려 있는 수업의 이름표에서 자료 목록을 꺼낸다. 앞 판에서 연 수업에는 자료가 하나뿐이다
export const listed = m => m.parts ? Object.values(m.parts) : [m.deck ? { id: m.lesson, kind: 'pdf', ...m.deck } : { id: m.lesson, kind: 'made', title: '', count: 0 }];
