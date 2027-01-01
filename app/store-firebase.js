// 실제 수업에서 쓰는 연결. 파이어베이스를 아는 파일은 이것 하나뿐이다.
import { FIREBASE } from './config.js';
const SDK = 'https://www.gstatic.com/firebasejs/11.6.1/';   // 과학실험실과 같은 판

export async function open(role) {
  let A, U, D;
  try { [A, U, D] = await Promise.all(['app', 'auth', 'database'].map(n => import(`${SDK}firebase-${n}.js`))); }
  catch (e) { throw Object.assign(new Error('sdk'), { code: 'lesson/sdk' }); }
  // 역할마다 이름을 달리해서, 한 브라우저에서 둘 다 열어도 로그인이 섞이지 않는다.
  const app = A.initializeApp(FIREBASE, 'lesson-' + role);
  const auth = U.initializeAuth(app, role === 'board'
    ? { persistence: U.browserSessionPersistence }                      // 칠판: 창을 닫으면 사라진다
    : { persistence: [U.indexedDBLocalPersistence, U.browserLocalPersistence], popupRedirectResolver: U.browserPopupRedirectResolver });
  const db = D.getDatabase(app), ref = p => D.ref(db, p);
  let offset = 0;
  D.onValue(ref('.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  const who = async u => { const v = (await D.get(ref('teachers/' + u.uid))).val(); return { uid: u.uid, name: u.displayName || u.email || '', mail: u.email || '', ok: v != null, head: !!(v && v.head) }; };      // head: 다른 선생님을 허용할 수 있는 선생님
  // 쪽 그림처럼 큰 것은 따로 난 길로 보낸다. 글씨가 다니는 통로를 막지 않는다. 그 길이 안 되면 원래 통로로 보낸다
  const NO = 'PERMISSION_DENIED', side = async (p, o) => { const r = await fetch(`${FIREBASE.databaseURL}/${p}.json?auth=${await auth.currentUser.getIdToken()}${o ? '&print=silent' : ''}`, o); if (r.status === 401 || r.status === 403) throw Object.assign(new Error(NO), { code: NO }); if (!r.ok) throw new Error('side ' + r.status); return r; };
  return {
    kind: 'firebase',
    async board() { await auth.authStateReady(); return (auth.currentUser || (await U.signInAnonymously(auth)).user).uid; },
    async teacher() { await auth.authStateReady(); return auth.currentUser ? who(auth.currentUser) : null; },
    // 단추를 누른 바로 그 순간에 불러야 한다. 앞에 await가 끼면 사파리가 창을 막는다.
    login: () => U.signInWithPopup(auth, new U.GoogleAuthProvider()).then(c => who(c.user)),
    logout: () => U.signOut(auth),
    // 드라이브 열쇠(한 시간짜리). login처럼 단추를 누른 그 순간에 불러야 한다
    drive() { const p = new U.GoogleAuthProvider(); p.addScope('https://www.googleapis.com/auth/drive.file'); p.setCustomParameters({ login_hint: auth.currentUser.email || '' }); return U.reauthenticateWithPopup(auth.currentUser, p).then(c => U.GoogleAuthProvider.credentialFromResult(c).accessToken); },
    now: () => Date.now() + offset,
    get: p => D.get(ref(p)).then(s => s.val()),
    set: (p, v) => D.set(ref(p), v),
    update: (p, o) => D.update(ref(p), o),
    big: {
      get: p => side(p).then(r => r.json()).catch(e => { if (e.code) throw e; return D.get(ref(p)).then(s => s.val()); }),
      set: (p, v) => side(p, { method: 'PUT', body: JSON.stringify(v) }).catch(e => { if (e.code) throw e; return D.set(ref(p), v); })
    },
    onValue: (p, cb, err) => D.onValue(ref(p), s => cb(s.val()), err),
    onKids(p, { add, change, remove }, err) {
      const r = ref(p), offs = [D.onChildAdded(r, s => add(s.key, s.val()), err), D.onChildChanged(r, s => change(s.key, s.val()), () => {}), D.onChildRemoved(r, s => remove(s.key), () => {})];
      return () => offs.forEach(f => f());
    },
    onUp: cb => D.onValue(ref('.info/connected'), s => cb(!!s.val())),
    gone(p) { const o = D.onDisconnect(ref(p)); o.remove().catch(() => {}); return () => o.cancel().catch(() => {}); },
    wake() { D.goOffline(db); D.goOnline(db); }
  };
}

// 오류를 선생님이 읽을 수 있는 말로
export function why(e) {
  const c = String(e && (e.code || e.message) || e);
  if (c.includes('lesson/sdk')) return '프로그램을 받지 못했습니다. 학교 인터넷이 gstatic.com을 막고 있는지 확인해 주세요.';
  if (c.includes('network-request-failed')) return '로그인 서버에 닿지 못했습니다. 인터넷 연결을 확인해 주세요.';
  if (c.includes('operation-not-allowed') || c.includes('admin-restricted')) return '파이어베이스 콘솔의 Authentication에서 「익명」과 「Google」을 켜야 합니다.';
  if (c.includes('unauthorized-domain')) return '파이어베이스 콘솔의 승인된 도메인에 이 사이트 주소를 넣어야 합니다.';
  if (c.includes('configuration-not-found')) return '파이어베이스 콘솔에서 Authentication을 아직 시작하지 않았습니다.';
  if (c.includes('popup-blocked')) return '로그인 창이 막혔습니다. 사파리 설정에서 팝업 차단을 끄거나, 홈 화면 아이콘 대신 사파리에서 열어 주세요.';
  if (c.includes('user-mismatch')) return '로그인한 계정과 다른 구글 계정을 고르셨습니다. 같은 계정을 골라 주세요.';
  if (c.includes('popup-closed') || c.includes('cancelled')) return '구글 창이 닫혔습니다. 다시 눌러 주세요. 학교 계정에서 막혔다면 개인 구글 계정을 써 주세요.';
  if (/permission.?denied/i.test(c)) return '권한이 없습니다. 보안 규칙을 게시했는지, 선생님 번호를 등록했는지 확인해 주세요.';
  return c;
}
