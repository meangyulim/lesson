// 파이어베이스 콘솔 > 프로젝트 설정 > 내 앱(웹)에 나오는 값을 그대로 옮긴다.
// 공개돼도 되는 값이다. 보호는 firebase/database.rules.json이 한다.
// 비어 있으면 「연습 모드」(이 컴퓨터의 창끼리만 연결)로 열린다. 주소 뒤에 ?local을 붙여도 연습 모드다.
export const FIREBASE = {
  apiKey: 'AIzaSyDFfD6dRLyU_BdlmD82SvTYHKjd_8wQ6FQ',
  authDomain: 'meangyulim-lesson.firebaseapp.com',
  databaseURL: 'https://meangyulim-lesson-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'meangyulim-lesson',
  appId: '1:1078788297419:web:c9b616bd4d1b51bec4c14e'
};

// 「내 드라이브에서 가져오기」에 쓰는 구글 로그인 창의 번호(OAuth 클라이언트 ID). 공개돼도 되는 값이다.
// 구글 클라우드에서 Google Picker API를 켜고, 이 클라이언트의 「승인된 리디렉션 URI」에 https://meangyulim.github.io/lesson/pick.html 을 넣은 뒤에 적는다.
// 비어 있으면 그 단추가 나오지 않는다.
export const PICK = '';
