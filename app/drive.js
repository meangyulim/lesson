// 선생님 각자의 구글 드라이브. 파이어베이스는 모르고, 한 시간짜리 열쇠만 받아 쓴다.
// 권한은 drive.file 하나다. 이 사이트가 만든 파일만 보이고, 선생님의 다른 파일은 볼 수 없다.
//   수업 자료/{과목}/{수업}/ : 넣은 원본 · 수업 자료/{과목}/{수업}/필기/ : 반마다 끝난 수업의 필기 PDF
//   수업을 묶기 전에 넣은 것은 「수업 자료」에, 그때의 필기는 「수업 자료/필기/{반}」에 그대로 있다
const API = 'https://www.googleapis.com/', KEY = 'lesson:drive', DIR = 'application/vnd.google-apps.folder', SLIDES = 'application/vnd.google-apps.presentation';
const KIND = { accessNotConfigured: 'off', SERVICE_DISABLED: 'off', insufficientPermissions: 'scope', ACCESS_TOKEN_SCOPE_INSUFFICIENT: 'scope', domainPolicy: 'admin', storageQuotaExceeded: 'full', exportSizeLimitExceeded: 'big', notFound: 'gone', appNotAuthorizedToFile: 'gone', userRateLimitExceeded: 'busy', rateLimitExceeded: 'busy', practice: 'practice' };
const SAY = {
  key: '드라이브 연결 시간이 끝났습니다. 한 번 더 눌러 주세요.',
  scope: '드라이브 권한을 받지 못했습니다. 한 번 더 누르고, 구글 창에서 드라이브 칸에 체크해 주세요.',
  off: '구글 클라우드에서 드라이브 기능을 아직 켜지 않았습니다.',
  admin: '학교에서 이 구글 계정의 외부 사이트 연결을 막아 두었습니다. 개인 구글 계정으로 로그인해 주세요.',
  gone: '드라이브에 파일이 없습니다. 드라이브 휴지통에 있는지 확인해 주세요.',
  full: '드라이브에 남은 자리가 없습니다.',
  big: '바꾼 PDF가 10MB를 넘어서 구글이 내주지 않습니다. PDF로 저장해서 넣어 주세요.',
  busy: '드라이브가 잠시 바쁩니다. 조금 뒤에 다시 눌러 주세요.',
  net: '드라이브에 닿지 못했습니다. 인터넷을 확인해 주세요.',
  practice: '연습 모드에서는 PPT를 바꾸지 못합니다. PDF로 해 보세요.',
  etc: '드라이브에서 오류가 났습니다. 다시 해 주세요.'
};
const fault = code => Object.assign(new Error('drive/' + code), { code: 'drive/' + code, say: SAY[code] }), is = (e, k) => e && e.code === 'drive/' + k;
const json = o => ({ headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: JSON.stringify(o) });

// ask(): 구글 창을 띄워 열쇠를 받아 온다
export function openDrive({ ask, http = (...a) => fetch(...a), box = sessionStorage, now = Date.now, pause = ms => new Promise(r => setTimeout(r, ms)) }) {
  const dirs = new Map(); let key = null, asking = null; try { key = JSON.parse(box.getItem(KEY)); } catch { /* 처음 */ }
  const on = () => !!key && key.until > now(), forget = () => { key = null; dirs.clear(); box.removeItem(KEY); };

  async function call(path, o = {}, tries = 4) {
    for (let i = 0; ; i++) {
      if (!on()) throw fault('key'); let r, k = 'net';
      try { r = await http(path.startsWith('https:') ? path : API + path, { ...o, headers: { ...o.headers, Authorization: 'Bearer ' + key.v } }); } catch { r = null; }
      if (r && r.ok) return r;
      if (r) { const t = await r.text().catch(() => ''); k = r.status === 401 ? 'key' : [...t.matchAll(/"reason":\s*"(\w+)"/g)].map(m => KIND[m[1]]).find(Boolean) || (r.status === 404 ? 'gone' : r.status === 429 || r.status >= 500 ? 'busy' : 'etc'); if (k === 'etc') console.warn('[드라이브]', r.status, t.slice(0, 300)); }
      if (k === 'key' || k === 'scope') forget();             // 다음에 누를 때 구글 창을 새로 띄운다
      if ((k !== 'net' && k !== 'busy') || i >= tries) throw fault(k);
      await pause(600 * 2 ** i);
    }
  }
  const read = async (...a) => (await call(...a)).json();
  async function send(blob, meta, id) {                      // 큰 파일도 되는 방식. 보내다 끊기면 처음부터 다시 보낸다. id가 있으면 그 파일의 내용을 바꾼다
    for (let i = 0; ; i++) {
      const type = blob.type || 'application/octet-stream', o = json(meta), r = await call(`upload/drive/v3/files${id ? '/' + id : ''}?uploadType=resumable&fields=id`, { ...o, method: id ? 'PATCH' : 'POST', headers: { ...o.headers, 'X-Upload-Content-Type': type, 'X-Upload-Content-Length': String(blob.size) } });
      try { return (await read(r.headers.get('Location'), { method: 'PUT', headers: { 'Content-Type': type }, body: blob }, 0)).id; }
      catch (e) { if (i >= 2 || !(is(e, 'net') || is(e, 'busy'))) throw e; await pause(1000 * 2 ** i); }
    }
  }
  // 이 사이트가 만든 폴더를 표시로 찾는다. 선생님이 이름을 바꾸거나 옮겨도 찾고, 없으면 만든다
  const find = async tag => (await read('drive/v3/files?' + new URLSearchParams({ q: `mimeType='${DIR}' and trashed=false and appProperties has { key='lesson' and value='${tag.replace(/[\\']/g, '\\$&')}' }`, fields: 'files(id,parents)', pageSize: '1' }))).files[0];
  function dir(tag, name, up) {
    if (!dirs.has(tag)) dirs.set(tag, (async () => {
      const f = await find(tag); return f ? f.id : (await read('drive/v3/files?fields=id', { method: 'POST', ...json({ name, mimeType: DIR, appProperties: { lesson: tag }, ...(up ? { parents: [await up()] } : {}) }) })).id;
    })().catch(e => { dirs.delete(tag); throw e; }));
    return dirs.get(tag);
  }
  // 수업 s: { id, title, subject }
  const root = () => dir('root', '수업 자료'), shelf = name => name ? dir('subj:' + name, name, root) : root(), home = s => dir('set:' + s.id, s.title, () => shelf(s.subject)), notes = s => dir('ink:' + s.id, '필기', () => home(s));
  // 폴더를 그 사이 지웠으면 새로 만들어 한 번 더 넣는다
  const into = async (where, blob, meta) => { for (let i = 0; ; i++) try { return await send(blob, { ...meta, parents: [await where()] }); } catch (e) { if (i || !is(e, 'gone')) throw e; dirs.clear(); } };
  const get = async id => (await call(`drive/v3/files/${id}?alt=media`)).blob(), print = async id => (await call(`drive/v3/files/${id}/export?mimeType=application/pdf`)).blob();
  const use = (v, sec = 3600) => { key = { v, until: now() + sec * 1000 - 200000 }; box.setItem(KEY, JSON.stringify(key)); };
  const neat = f => ({ id: f.id, name: f.name, kind: f.mimeType === DIR ? 'dir' : f.mimeType === SLIDES ? 'slide' : f.mimeType === 'application/pdf' ? 'pdf' : /html/.test(f.mimeType) ? 'html' : /powerpoint|presentationml/.test(f.mimeType) ? 'ppt' : 'etc', t: Date.parse(f.modifiedTime) || 0, size: +f.size || 0, tag: (f.appProperties || {}).lesson || '', deck: (f.appProperties || {}).deck || '' });

  return {
    get on() { return on(); }, forget, root, home, get, use,
    // 열쇠가 없으면 구글 창을 띄운다. 단추를 누른 바로 그 순간에 부른다. 앞에 await가 끼면 사파리가 창을 막는다.
    // 창이 이미 떠 있으면 그 창을 함께 기다린다.
    link: () => on() ? Promise.resolve() : asking || (asking = ask().then(v => { if (!v) throw fault('scope'); use(v); }).finally(() => { asking = null; })),
    // 폴더 안의 것. 이음판이 만들었거나 선생님이 골라 준 파일만 보인다. 폴더가 먼저, 그다음은 새것부터
    async list(id) {
      const out = []; let more = '';
      do { const l = await read('drive/v3/files?' + new URLSearchParams({ q: `'${id}' in parents and trashed=false`, fields: 'nextPageToken,files(id,name,mimeType,modifiedTime,size,appProperties)', orderBy: 'folder,modifiedTime desc', pageSize: '200', ...(more ? { pageToken: more } : {}) })); out.push(...l.files.map(neat)); more = l.nextPageToken; } while (more);
      return out;
    },
    there: id => read(`drive/v3/files/${id}?fields=id,trashed`).then(f => !f.trashed, e => { if (is(e, 'gone')) return false; throw e; }),      // 지우지 않고 그대로 있는지
    info: async id => neat(await read(`drive/v3/files/${id}?fields=id,name,mimeType,modifiedTime,size,appProperties`)),
    put: (blob, name, deck, s) => into(() => s ? home(s) : root(), blob, { name, appProperties: { lesson: 'deck', deck } }),      // 원본을 수업 폴더에 둔다 → 파일 번호
    async shift(s) {                                         // 수업 이름이나 과목을 바꾸면 폴더도 따라간다. 폴더가 아직 없으면 할 일이 없다
      const f = await find('set:' + s.id); if (!f) return;
      const up = await shelf(s.subject), old = (f.parents || []).join(); await call(`drive/v3/files/${f.id}?` + new URLSearchParams(old === up ? {} : { addParents: up, ...(old ? { removeParents: old } : {}) }), { method: 'PATCH', ...json({ name: s.title }) });
    },
    print,                                                   // 구글 슬라이드는 바로 PDF로 받는다
    async toPdf(id, name) {                                  // PPT → 구글 슬라이드로 잠깐 바꿨다가 PDF로 받는다. 잠깐 만든 것은 바로 지운다
      const as = { name: name + ' (바꾸는 중)', mimeType: SLIDES }; let t;
      try { t = (await read(`drive/v3/files/${id}/copy?fields=id`, { method: 'POST', ...json(as) })).id; } catch (e) { if (!is(e, 'etc')) throw e; t = await send(await get(id), as); }
      try { return await print(t); } finally { call('drive/v3/files/' + t, { method: 'DELETE' }).catch(() => {}); }
    },
    drop: id => call('drive/v3/files/' + id, { method: 'PATCH', ...json({ trashed: true }) }).catch(e => { if (!is(e, 'gone')) throw e; }),      // 휴지통으로 옮긴다. 30일 안에는 되살릴 수 있다
    async keep(blob, name, s, old) {                         // 필기 PDF를 수업의 「필기」 폴더에. old가 있으면 그 파일을 새것으로 바꾼다
      if (old) try { return await send(blob, { name }, old); } catch (e) { if (!is(e, 'gone')) throw e; }
      return into(() => notes(s), blob, { name, appProperties: { lesson: 'note' } });
    }
  };
}
