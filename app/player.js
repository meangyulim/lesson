// 장면 넘기기와 움직임. 숫자 u 하나로 화면이 정해진다. 정수는 멈춘 장면, 소수는 움직이는 중.
// 수업 하나는 { count, dur, text, credit, show(k,u), create(g)→{draw(u,시간)} } 모양이면 된다.
// 넣은 PDF는 deck.js가, 여러 자료를 이은 수업은 set.js가 이 모양으로 만들어 준다. view.fresh가 있으면 바뀌었을 때만 다시 그린다.
export const W = 1920, H = 1080;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Player {
  constructor(stage) {
    this.stage = stage; this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); stage.append(this.cv);
    this.words = document.createElement('div'); stage.append(this.words);
    this.u = this.go = 0; this.came = -1e4; this.lesson = null; this.fps = null; this.pad = { top: 0, bottom: 0 }; this.after = this.over = this.size = () => {};      // over: 장면 위에 띄우는 것(live.js)
   
    this.zoom = { k: 1, x: 0, y: 0 }; this.still = () => false; this.stale = true; this.drawn = 0; this.idle = 0; this.fine = 1.5;      // still: 쓰는 동안에는 멈춘 배경을 다시 그리지 않아 펜이 빨라진다
    let prev = 0, clock = 0, frames = 0, spent = 0;
    const tick = t => {
      const real = (t - prev) / 1000 || 0, dt = Math.min(.3, real); prev = t; clock += dt;
      if (this.lesson) {
        const go = this.go, move = this.u !== go;
        if (move) {
          frames++; spent += real;
          const f = go > this.u, k = f ? Math.floor(this.u + 1e-9) + 1 : Math.ceil(this.u - 1e-9);
          const sp = dt / (this.lesson.dur[clamp(k, 1, this.lesson.count - 1)] || 1) * (f ? 1 : 2.2) * Math.max(1, Math.abs(go - this.u));
          this.u = f ? Math.min(go, this.u + sp) : Math.max(go, this.u - sp); if (Math.abs(this.u - go) < 1e-6) this.u = go;
          if (this.u === go) { if (spent > .5) this.came = performance.now(); if (spent > 1) this.fps = Math.round(frames / spent); }
        } else frames = spent = 0;
        if (move || this.stale || (!this.still() && t - this.drawn >= this.idle && (!this.view.fresh || this.view.fresh()))) { this.view.draw(this.u, clock); this.stale = false; this.drawn = t; }      // idle: 멈춘 장면은 띄엄띄엄 그려 힘을 아낀다
        this.els.forEach((d, k) => { d.style.opacity = this.lesson.show(k, this.u); });
        this.over(this.u, this.go); const near = Math.round(this.u); this.after(near, 1 - clamp((Math.abs(this.u - near) - .01) / .11, 0, 1));
      }
      requestAnimationFrame(tick);
    };
    addEventListener('resize', () => this.fit()); this.fit(); requestAnimationFrame(tick);
  }
  load(key, make) {                                          // 같은 수업을 동시에 두 번 불러도 한 번만 읽는다. 자료가 바뀌면 key도 바뀐다
    if (this.asked !== key) { this.asked = key; this.wait = this.read(key, make).catch(e => { if (this.asked === key) this.asked = null; throw e; }); }
    return this.wait;
  }
  async read(key, make) {
    const l = await make(), view = await l.create(this.g);
    if (this.asked !== key) { if (l.close) l.close(); return l; }      // 기다리는 사이 다른 수업을 골랐으면 화면은 건드리지 않는다
    if (this.lesson && this.lesson !== l && this.lesson.close) this.lesson.close(); this.view = view;
    this.words.innerHTML = l.text.map(([c, h]) => `<div class="x ${c}">${h}</div>`).join('') + (l.credit ? `<div class="cr">${l.credit}</div>` : '');
    this.els = [...this.words.querySelectorAll('.x')]; this.u = this.go = 0; this.lesson = l; this.stale = true;
    return l;
  }
  clear() { if (this.lesson && this.lesson.close) this.lesson.close(); this.asked = this.wait = this.lesson = this.view = null; this.words.innerHTML = ''; this.els = []; this.u = this.go = 0; this.g.clearRect(0, 0, W, H); }      // 수업이 끝난 칠판: 장면과 자료를 기억에서도 지운다
  to(n) { if (this.lesson && this.lesson.far && this.lesson.far(this.u, n)) this.jump(n); else this.go = n; }
  jump(n) { this.u = this.go = n; this.stale = true; }                          // 움직임 없이 바로
  get moving() { return this.u !== this.go || performance.now() - this.came < 600; }      // came: 긴 움직임이 저절로 끝난 때
  fit(quick) {                                               // quick: 아래 칸을 끄는 동안. 자리와 크기만 옮기고 그림은 손을 뗀 뒤에 다시 그린다
    const { top, bottom, left = 0, right = 0 } = this.pad, h = innerHeight - top - bottom, w = innerWidth - left - right, s = Math.min(w / W, h / H), D = devicePixelRatio || 1;
    this.base = { s, x: left + (w - W * s) / 2, y: top + (h - H * s) / 2 }; if (this.zoom.k === 1) this.zoom = { k: 1, x: this.base.x, y: this.base.y }; this.place(); if (quick) return;
    const k = clamp(s * D, .5, this.fine); this.cv.width = W * k; this.cv.height = H * k; this.g.setTransform(k, 0, 0, k, 0, 0); this.stale = true;
    this.size(clamp(s * D * this.zoom.k, .6, 2.4), this.zoom.k);
  }
  place() { const { s, x, y } = this.base, z = this.zoom, k = z.k; z.x = clamp(z.x, x + W * s * (1 - k), x); z.y = clamp(z.y, y + H * s * (1 - k), y); this.stage.style.transform = `translate(${z.x}px,${z.y}px) scale(${s * k})`; }
  look(v, done) {                                            // 아이패드에서만 확대한다. x, y는 화면에서 장면 왼쪽 위 자리
    if (!v) return { ...this.zoom };
    this.zoom = done && v.k < 1.04 ? { k: 1, x: 0, y: 0 } : { ...v }; this.place(); if (done) this.fit();
  }
  spot(x, y) { const k = this.base.s * this.zoom.k; return [this.zoom.x + x * k, this.zoom.y + y * k]; }
}
