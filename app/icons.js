// 아이콘: Lucide (ISC License, https://lucide.dev/license). Copyright (c) Lucide Contributors.
const D = {
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.500a5.500 5.500 0 0 0 0 11H13"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  small: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
  board: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', skip: '<path d="M5 5.200v13.600a.8.8 0 0 0 1.250.66l9.900-6.800a.8.8 0 0 0 0-1.320l-9.900-6.800A.8.8 0 0 0 5 5.200zM19.500 5v14"/>', more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  pages: '<rect width="18" height="18" x="3" y="3" rx="2.500"/><path d="M9 3v18M13.500 8h3.500M13.500 12h3.500"/>', out: '<path d="m16 17 5-5-5-5M21 12H9M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>', check: '<path d="M20 6 9 17l-5-5"/>',
  down: '<path d="m6 9 6 6 6-6"/>', knobs: '<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.600"/><circle cx="9" cy="17" r="2.600"/>',
  plus: '<path d="M5 12h14M12 5v14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', back: '<path d="M21 5H9l-7 7 7 7h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m17 9-6 6M11 9l6 6"/>'
};
export const icon = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${D[n]}</svg>`;

// 도구 그림: 직접 그렸다(손만 Lucide). 손은 활짝 편 모양만 쓴다. 손가락 하나만 세우면 교실에서 욕하는 손짓으로 보일 수 있다.
// 32칸에 세로로 그려 45도 눕힌다. .c는 지금 고른 색(--c), .r은 지우개 고무, .b는 몸통
const lay = s => `<g transform="rotate(45 16 16)">${s}</g>`, ink = '<path d="M13 28.500c2-2.200 3.600 1.200 5.600-.4 1.500-1.200 3 .8 4.900-.3"/>';
const GEAR = {
  pen1: lay('<path d="M12 3.500A1.500 1.500 0 0 1 13.500 2h5A1.500 1.500 0 0 1 20 3.500V17h-8z" class="b"/><path d="M12 17h8c1 3.500-1.500 7.500-4 12-2.500-4.500-5-8.500-4-12z" class="c"/><path d="M16 29v-5.500"/>') + ink,
  pen0: lay('<path d="M12.500 5h7v15h-7z" class="b"/><path d="M14.500 5V2.200h3V5"/><path d="M12.500 20h7L16 29z" class="c"/>') + ink,
  pen2: lay('<path d="M13.300 3.300a2.700 2.700 0 0 1 5.400 0L18.500 15h-5zM13 15h6v3.500h-6z" class="b"/><path d="M13 18.500h6c1.500 4-1 6.500-3 11-2-4.500-4.500-7-3-11z" class="c"/>') + ink,
  mark: lay('<path d="M10.500 3.500A1.500 1.500 0 0 1 12 2h8a1.500 1.500 0 0 1 1.500 1.500V14l-2 4h-7l-2-4zM10.500 14h11" class="b"/><path d="M12.500 18h7v8.500l-7-3.500z" class="c"/>') + '<path d="M15.500 28.800H28" class="band"/>',
  rub: lay('<path d="M10.500 18V5A2.500 2.500 0 0 1 13 2.500h6A2.500 2.500 0 0 1 21.500 5v13z" class="b"/><path d="M10.500 18h11v6.500a3 3 0 0 1-3 3h-5a3 3 0 0 1-3-3z" class="r"/>') + '<path d="M17.500 28.500H28"/>',
  sel: '<path d="M10.500 21.400C6.200 19.900 3.500 17 3.500 13.300 3.500 7.900 9.100 4 16 4s12.500 3.900 12.500 9.300S22.900 22.600 16 22.600c-.9 0-1.800-.1-2.600-.2" stroke-dasharray="3.600 3.300"/><path d="M13.600 22a2.700 2.700 0 1 1-5.300 0 2.700 2.700 0 0 1 5.300 0zM11.500 24.700c.6 1.900-.3 3.600-2.500 4.300"/>',
  dot: '<g transform="rotate(-45 16 16)"><path d="M12.500 17.500h7V29a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2zM14.200 14h3.600v3.500h-3.600z" class="b"/><path d="M16 22.500v2"/></g><circle cx="8" cy="8" r="6" class="glow"/><circle cx="8" cy="8" r="3.100" class="dot"/>',
  hand: '<g transform="translate(2.800 2.800) scale(1.100)"><path d="M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.500V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.86-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L7 15"/></g>'
};
export const gear = (n, s = 32) => `<svg class="gear" viewBox="0 0 32 32" width="${s}" height="${s}" aria-hidden="true">${GEAR[n]}</svg>`;
