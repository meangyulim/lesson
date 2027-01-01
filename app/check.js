// 점검표. 교실에서 볼 것을 저절로 모아 아이패드에 보여 준다.
const box = document.getElementById('check');
export function checker({ ink, player, pad, board, since, practice }) {
  const rows = () => {
    const b = board() || {}, min = since() ? (Date.now() - since()) / 60000 : 0, s = ink.stat, alone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const mid = l => l.length > 20 ? [...l].sort((a, b) => a - b)[l.length >> 1] : null, gap = mid(s.gap), late = mid(s.late), hz = s.hz.length > 60 ? mid(s.hz.slice(1).map((t, i) => t - s.hz[i])) : null;
    const sec = v => v == null ? '아직' : (v / 1000).toFixed(2) + '초';
    return [
      ['10분 동안 이어짐', `${Math.floor(min)}분 ${Math.floor(min % 1 * 60)}초`, min >= 10 ? 1 : null],
      ['끊긴 횟수 (칠판 / 아이패드)', `${b.drops ?? 0} / ${pad().drops}`, min >= 10 ? !(b.drops || pad().drops) : (b.drops || pad().drops ? 0 : null)],
      ['칠판까지 걸린 시간 (보통)', sec(b.ms), b.ms == null ? null : b.ms <= 300],
      ['칠판까지 걸린 시간 (느릴 때)', sec(b.slow), b.slow == null ? null : b.slow <= 300],
      ['칠판 크롬', b.ua || '아직', null],
      ['칠판 화면', b.scr || '아직', null],
      ['칠판 움직임 (1초에 몇 장)', b.fps ? b.fps + '장' : '장면을 넘기면 나옵니다', b.fps ? b.fps >= 30 : null],
      ['아이패드 움직임', player.fps ? player.fps + '장' : '장면을 넘기면 나옵니다', player.fps ? player.fps >= 30 : null],
      ['펜 알아봄', s.pen ? '네' : '펜으로 써 보세요', s.pen || null],
      ['펜 필압', s.force ? `읽힘 (가장 세게 ${Math.round(s.max * 100)}%)` : s.pen ? '아직 안 읽힘' : '아직', s.force || null],
      ['한 번에 받은 점', s.dense ? s.dense + '개' : '아직', null],
      ['쓰는 동안 화면', gap ? `1초에 ${Math.round(1000 / gap)}장` : '몇 줄 써 보세요', gap ? gap < 25 : null],
      ['펜 신호', hz ? `1초에 ${Math.round(1000 / hz)}번, ${late.toFixed(0)}ms 만에 도착` : '몇 줄 써 보세요', null],
      ['두 손가락 확대', s.zoom + '번', null],
      ['손가락 닿은 넓이', s.touch ? s.touch + 'px' : '아직', null],
      ['막은 손바닥', s.palm + '번', null],
      ['여는 방법', alone ? '홈 화면 아이콘' : '브라우저', null]
    ];
  };
  const draw = () => {
    if (box.hidden) return;
    box.querySelector('dl').innerHTML = rows().map(([k, v, ok]) => `<i class="${ok == null ? 'n' : ok ? 'g' : 'r'}">${ok == null ? '·' : ok ? '✓' : '!'}</i><dt>${k}</dt><dd>${String(v).replace(/</g, '&lt;')}</dd>`).join('');
  };
  box.innerHTML = `<h2>점검표${practice ? ' (연습 모드)' : ''}</h2><dl></dl><div class="row"><button class="wax" data-a="copy">결과 복사</button><button class="wax" data-a="x">닫기</button></div>`;
  box.onclick = async e => {
    const a = e.target.dataset.a; if (a === 'x') box.hidden = true;
    if (a === 'copy') {
      const t = '점검 ' + new Date().toLocaleString('ko-KR') + '\n' + rows().map(([k, v, ok]) => `${ok == null ? '-' : ok ? '통과' : '확인'} ${k}: ${v}`).join('\n') + '\n' + navigator.userAgent;
      try { await navigator.clipboard.writeText(t); e.target.textContent = '복사했습니다'; } catch { e.target.textContent = '복사하지 못했습니다'; }
      setTimeout(() => { e.target.textContent = '결과 복사'; }, 1800);
    }
  };
  setInterval(draw, 1000);
  return () => { box.hidden = !box.hidden; draw(); };
}
