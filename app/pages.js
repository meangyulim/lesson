// PDF를 쪽 그림으로 바꾼다. 이 기기의 브라우저가 하고, 아무 데도 보내지 않는다.
const at = f => new URL('./pdf/' + f, import.meta.url).href;
export const LIMIT = 200;
const fault = (code, say) => Object.assign(new Error(say), { code, say });

export async function readPdf(blob) {
  const P = await import(at('pdf.min.mjs')); P.GlobalWorkerOptions.workerSrc = at('pdf.worker.min.mjs');
  let doc; try { doc = await P.getDocument({ data: await blob.arrayBuffer(), cMapUrl: at('cmaps/'), cMapPacked: true, isEvalSupported: false }).promise; }
  catch (e) { throw fault('read', e && e.name === 'PasswordException' ? '암호가 걸린 PDF입니다. 암호를 풀어 저장한 뒤 넣어 주세요.' : '이 PDF를 읽지 못했습니다. 다시 저장한 뒤 넣어 주세요.'); }
  if (doc.numPages > LIMIT) { doc.destroy(); throw fault('long', `${LIMIT}쪽까지 넣을 수 있습니다. 이 파일은 ${doc.numPages}쪽입니다. 나눠서 넣어 주세요.`); }
  const tall = []; for (let i = 1; i <= doc.numPages; i++) { const v = (await doc.getPage(i)).getViewport({ scale: 1 }); tall.push(v.height > v.width * 1.15); }
  return { doc, tall };
}
// 그릴 차례: '3' 3쪽, '3a' 3쪽 위, '3b' 3쪽 아래. 세로 쪽을 나누면 칠판에서 글씨가 두 배 가까이 커진다
export const order = (tall, split) => tall.flatMap((t, i) => t && split ? [`${i + 1}a`, `${i + 1}b`] : [`${i + 1}`]);
const HALF = .53;                                            // 가운데 줄이 잘리지 않게 조금 겹친다

const blobOf = (c, type, q) => new Promise(ok => c.toBlob(ok, type, q));
async function picture(doc, name, cv, big) {                    // 한 쪽을 그림으로. big: 혼자 읽는 자료라 폭에 맞춘다. 칠판에 꽉 찬 크기의 1.25배로 그려 확대해도 또렷하다
  const page = await doc.getPage(parseInt(name)), one = page.getViewport({ scale: 1 }), half = /[ab]$/.test(name) ? HALF : 1, draw = async (w, h) => {
    const k = Math.min(w / one.width, h / (one.height * half)), v = page.getViewport({ scale: k, offsetY: name.endsWith('b') ? -one.height * k * (1 - half) : 0 }); cv.width = Math.round(one.width * k); cv.height = Math.round(one.height * k * half); const g = cv.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); await page.render({ canvasContext: g, viewport: v }).promise;
  };
  await draw(...(big ? [1500, 2400] : [2400, 1350])); const s = document.createElement('canvas'); s.width = 16; s.height = 9; const q = s.getContext('2d'); q.drawImage(cv, 0, 0, 16, 9);
  const d = q.getImageData(0, 0, 16, 9).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11;
  let b = await blobOf(cv, 'image/webp', .84); if (!b || b.type !== 'image/webp') b = await blobOf(cv, 'image/jpeg', .86);      // 사파리는 webp로 못 바꾸면 jpeg로
  if (b.size > 8e5) b = await blobOf(cv, b.type, .7); if (b.size > 14e5) { await draw(1920, 1080); b = await blobOf(cv, b.type, .66); }
  page.cleanup(); return { b, light: l / 144 > 140 };
}

// 쪽 하나를 캔버스에. 넣기 전에 첫 쪽을 보여 줄 때와 드라이브의 PDF를 볼 때 쓴다
export async function leaf(doc, n, w, cv = document.createElement('canvas')) {
  const page = await doc.getPage(n), v = page.getViewport({ scale: w / page.getViewport({ scale: 1 }).width }); cv.width = Math.round(v.width); cv.height = Math.round(v.height); await page.render({ canvasContext: cv.getContext('2d'), viewport: v }).promise; page.cleanup(); return cv;
}

// 쪽마다 글자와 그 자리. 대본을 나누고 쪽 번호를 읽을 때 쓴다(talk.js)
export async function words(doc) {
  const out = []; for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n), v = page.getViewport({ scale: 1 }), [a, b, c, d, e, f] = v.transform, { items } = await page.getTextContent();
    out.push({ w: v.width, h: v.height, items: items.filter(i => i.str).map(({ str, transform: t, width, height }) => ({ s: str, x: a * t[4] + c * t[5] + e, y: b * t[4] + d * t[5] + f, w: width, h: height })) }); page.cleanup();
  } return out;
}

// big: 칠판에 띄우지 않고 혼자 읽을 것 · put(번호, 그림): 둘 곳 · on(끝낸 쪽, 전체 쪽) · ask(): 그만두라고 했는지. 돌려주는 것: { count, light, size, names } 또는 null(그만둠)
export async function draw({ doc, list, big, put, on, ask }) {
  const cv = document.createElement('canvas'), count = list.length; let size = 0, light = 0;
  try {
    for (let n = 0; n < count; n++) { if (ask()) return null; const p = await picture(doc, list[n], cv, big); await put(n, p.b); size += p.b.size; if (p.light) light++; on(n + 1, count); }
    return ask() ? null : { count, light: light * 2 > count, size, ...(list.some(x => /[ab]$/.test(x)) ? { names: list.join() } : {}) };
  } finally { cv.width = cv.height = 1; }
}
