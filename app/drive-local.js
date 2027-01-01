// 연습 모드와 시험에서 쓰는 가짜 구글 드라이브. drive.js가 부르는 만큼만 흉내 낸다. 아무것도 밖으로 나가지 않는다.
// box: { read() 파일 목록, write(목록), get(번호), put(번호, 내용), del(번호) }
export function google(box) {
  const say = (v, status = 200, headers = {}) => new Response(v == null ? null : JSON.stringify(v), { status, headers }), no = (s, reason) => say({ error: { code: s, errors: [{ reason }] } }, s);
  const going = new Map(), make = () => 'f' + Math.random().toString(36).slice(2, 12);
  return async (url, o = {}) => {
    const u = new URL(url), m = o.method || 'GET', stamp = { modifiedTime: new Date().toISOString() }, p = u.pathname.split('/').filter(Boolean), up = p[0] === 'upload', [, , , id, act] = up ? p.slice(1) : p, all = box.read(), f = all.find(x => x.id === id), save = x => box.write([...box.read().filter(y => y.id !== x.id), x]);
    if (p[0] === 'going') { const g = going.get(p[1]); await box.put(g.id, o.body); save({ ...(box.read().find(x => x.id === g.id) || {}), mimeType: o.body.type || 'application/pdf', ...g.meta, ...stamp, id: g.id, size: o.body.size }); return say({ id: g.id }); }
    if (id && !f) return no(404, 'notFound');
    if (up) { const s = make(); going.set(s, { id: id || make(), meta: JSON.parse(o.body) }); return say(null, 200, { Location: 'https://www.googleapis.com/going/' + s }); }
    if (!id && m === 'POST') { const x = { ...JSON.parse(o.body), ...stamp, id: make() }; save(x); return say({ id: x.id }); }
    if (!id && /in parents/.test(u.searchParams.get('q'))) { const up = u.searchParams.get('q').match(/'([^']*)' in parents/)[1]; return say({ files: all.filter(x => !x.trashed && (x.parents || []).includes(up)).sort((a, b) => (b.mimeType.endsWith('folder') - a.mimeType.endsWith('folder')) || b.modifiedTime.localeCompare(a.modifiedTime)) }); }
    if (!id) { const q = u.searchParams.get('q'), t = q.match(/value='((?:\\.|[^'])*)'/)[1].replace(/\\(.)/g, '$1'), k = q.match(/mimeType='([^']*)'/)[1]; return say({ files: all.filter(x => !x.trashed && x.mimeType === k && (x.appProperties || {}).lesson === t).map(x => ({ id: x.id, parents: x.parents })) }); }
    if (act === 'copy') { const x = { ...f, ...JSON.parse(o.body), id: make() }; await box.put(x.id, await box.get(id)); save(x); return say({ id: x.id }); }
    if (act === 'export') { const b = await box.get(id); return (await b.slice(0, 4).text()) === '%PDF' ? new Response(b) : no(403, 'practice'); }      // 진짜 PPT는 구글만 바꿀 수 있다
    if (m === 'DELETE') { await box.del(id); box.write(box.read().filter(x => x.id !== id)); return say(null, 204); }
    if (m === 'PATCH') { const to = u.searchParams.get('addParents'); save({ ...f, ...JSON.parse(o.body), ...(to ? { parents: [to] } : {}) }); return say({ id }); }
    if (u.searchParams.has('fields')) return say(f);
    return new Response(await box.get(id));
  };
}
