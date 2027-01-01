// 내 드라이브의 모든 폴더에서 파일을 고르는 구글 창. 여러 개를 한꺼번에 고를 수 있다. 고른 파일만 이음판이 읽을 수 있게 된다.
// 화면 안에 끼워 넣는 방식은 아이패드 사파리가 막는다(크로스 사이트 추적 방지). 그래서 구글 자기 창으로 열고, 고르면 pick.html로 돌아와 번호를 넘겨준다.
import { PICK } from './config.js';
const fault = (code, say) => Object.assign(new Error(code), { code, say });
export const ready = !!PICK;

// 단추를 누른 바로 그 순간에 부른다. 돌려주는 것: { done: 약속({ ids, token, left } 또는 null), stop() }
export function pick(mail) {
  const state = 'p' + crypto.getRandomValues(new Uint32Array(2)).join(''), back = new URL('pick.html', location.origin + location.pathname.replace(/[^/]*$/, '')).href;
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: PICK, redirect_uri: back, response_type: 'token', scope: 'https://www.googleapis.com/auth/drive.file', prompt: 'consent', trigger_onepick: 'true', allow_multiple: 'true', state, ...(mail ? { login_hint: mail } : {}) });
  const w = open(url, 'lesson-pick', 'width=1000,height=760'); let stop;
  const done = new Promise((ok, no) => {
    if (!w) return no(fault('popup-blocked', '구글 창이 막혔습니다. 사파리 설정에서 팝업 차단을 끄고 다시 눌러 주세요.'));
    // 구글 창이 우리 쪽과 끊겨 있을 수 있어 두 길로 듣는다. 창이 닫혔는지는 믿을 수 없어 따로 보지 않는다
    const ch = new BroadcastChannel('lesson:pick'), end = f => (...a) => { removeEventListener('message', hear); ch.close(); try { w.close(); } catch { /* 이미 닫힘 */ } f(...a); };
    const got = m => { if (!m || m.pick !== state) return; if (m.ids) end(ok)({ ids: m.ids.split(',').filter(Boolean), token: m.token, left: +m.left || 0 }); else if (!m.error || m.error === 'access_denied') end(ok)(null); else end(no)(fault(m.error, '구글이 파일 고르는 창을 열어 주지 않았습니다. 잠시 뒤에 다시 눌러 주세요.')); };
    const hear = e => { if (e.origin === location.origin) got(e.data); }; addEventListener('message', hear); ch.onmessage = e => got(e.data); stop = end(() => ok(null));
  });
  return { done, stop: () => stop && stop() };
}
