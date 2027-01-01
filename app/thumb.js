// 장면을 작은 그림으로. 다음 장면 미리보기와 전체 쪽 목록에서 쓴다.
import { W } from './player.js';
import { traceAll } from './ink.js';
const w = 480, h = 270, k = w / W;

export class Thumbs {
  constructor(lesson) {
    this.l = lesson; const c = document.createElement('canvas'); c.width = w; c.height = h; this.cv = c;
    const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.imageSmoothingQuality = 'high';
    this.line = Promise.resolve(); this.wait = lesson.create(g, true).then(async v => { await v.ready; this.view = v; });
  }
  make() { const e = document.createElement('span'); e.className = 'thumb'; e.innerHTML = `<canvas width="${w}" height="${h}"></canvas><span class="w">${this.l.text.map(([c, t]) => `<span class="x ${c}">${t}</span>`).join('')}</span>`; return e; }
  async paint(e, n, ink) {
    e.dataset.n = n; await this.wait; if (!this.view.need) return this.put(e, n, ink);
    return this.line = this.line.then(async () => { if (+e.dataset.n === n && e.isConnected) { await this.view.need(n); this.put(e, n, ink); } }).catch(() => {});      // 올린 자료는 쪽 그림이 커서 한 장씩 차례로 그린다
  }
  put(e, n, ink) {
    if (+e.dataset.n !== n) return;       // 기다리는 사이 다른 장면으로 바뀌었으면 그만둔다
    const c = e.firstChild; if (c.width !== w) { c.width = w; c.height = h; } this.view.draw(n, 0); const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(this.cv, 0, 0);
    g.setTransform(k, 0, 0, k, 0, 0); traceAll(g, ink);
    e.querySelectorAll('.x').forEach((x, i) => { x.style.opacity = this.l.show(i, n); }); this.fit(e);
  }
  drop(e) { e.dataset.n = -1; e.firstChild.width = e.firstChild.height = 1; }      // 안 보이는 그림은 기억 공간을 돌려준다
  fit(e) { e.style.setProperty('--k', e.clientWidth / W); }
}
export const titles = l => l.names || l.text.map(([, t]) => { const d = document.createElement('div'); d.innerHTML = t; return (d.querySelector('h1') || d).textContent; });
