// 자료 여러 개를 수업 하나로 이어 보여 준다. player.js가 아는 모양({ count, dur, text, show, create … })을 그대로 내놓는다.
import { W, H } from './player.js';
import { deck, page } from './deck.js';
import { PIECE } from './live.js';
import { titles } from './thumb.js';
import { lay, load, seat } from './parts.js';
const rest = ms => new Promise(r => setTimeout(r, ms)), half = x => Math.max(0, 2 * x - 1);

// src(자료) → { take(몇째 짐)→그림, html()→HTML 원본(선생님 기기), ready(몇째 짐) 받을 수 있는지, close() }
export async function weave(id, title, list, src) {
  const from = lay(list).map(p => p.kind === 'made' ? null : src(p)), all = await Promise.all(list.map((p, i) => p.kind === 'made' ? import(`../lessons/${p.id}/scenes.js`).then(m => m.default) : p.kind === 'html' ? page(p, from[i], PIECE) : deck(p.id, p, from[i])));
  const parts = lay(list.map((p, i) => ({ ...p, count: all[i].count }))), count = parts.at(-1).from + parts.at(-1).count, text = [], own = []; let stop = false;
  all.forEach((l, i) => { l.text.forEach((t, k) => { text.push(t); own.push([i, k]); }); if (l.credit) { text.push(['cr', l.credit]); own.push([i, -1]); } });
  const cargo = parts.flatMap((p, i) => Array.from({ length: load(p) }, (_, k) => ({ n: p.from + (p.cut ? 0 : k), get: () => p.cut ? all[i].bit(k) : all[i].blob(k), ready: () => !from[i].ready || from[i].ready(k) })));
  return {
    id, title, parts, count, text, credit: '', cargo, doc: i => all[i].doc(), tall: n => (parts[seat(parts, n)].web || {}).h || 0, lit(n) { const i = seat(parts, n), l = all[i]; return l.lit ? l.lit(n - parts[i].from) : !!l.light; }, names: all.flatMap(l => titles(l).slice(0, l.count)),
    dur: parts.flatMap((p, i) => Array.from({ length: p.count }, (_, k) => k ? all[i].dur[k] : .35)),
    // 멀리 건너뛸 때: 만든 장면 안에서는 이어서 움직이고, 나머지는 사이 쪽을 훑지 않고 바로 간다
    far: (a, b) => { const i = seat(parts, Math.round(a)); return Math.abs(a - b) > 1.01 && (i !== seat(parts, b) || !!all[i].deck); },
    show(k, u) { const [i, j] = own[k], p = parts[i], v = u - p.from; if (v <= -1 || v >= p.count) return 0; return (v < 0 ? half(1 + v) : v > p.count - 1 ? half(p.count - v) : 1) * (j < 0 ? 1 : all[i].show(j, Math.min(p.count - 1, Math.max(0, v)))); },
    close() { stop = true; for (const l of all) if (l.close) l.close(); for (const f of from) if (f && f.close) f.close(); },
    async all(near) {                                        // 칠판: 지금 쪽에서 가까운 것부터 모두 받아 둔다
      const left = [...cargo];
      while (left.length && !stop) { const c = near(); left.sort((a, b) => Math.abs(a.n - c) - Math.abs(b.n - c)); const i = left.findIndex(x => x.ready()); if (i < 0) await rest(120); else await left.splice(i, 1)[0].get().catch(() => {}); }
    },
    async create(g, small) {
      const v = await Promise.all(all.map(l => l.create(g, small))), need = (i, n) => v[i] && v[i].need ? v[i].need(n) : Promise.resolve(); let now = 0;
      const free = (...keep) => v.forEach((x, i) => { if (!keep.includes(i) && x.rest) x.rest(); });      // 안 보이는 자료의 그림은 접어 둔다. 여러 자료를 다 펼쳐 두면 아이패드 기억 공간이 모자란다
      return {
        ready: Promise.all(v.map(x => x.ready)), fresh: () => v[now].fresh ? v[now].fresh() : true,
        need: n => { const i = seat(parts, n); if (small) free(i); return need(i, n - parts[i].from); },
        draw(u, clock) {
          const i = now = seat(parts, Math.floor(u + 1e-6)), p = parts[i], x = u - p.from, over = x - (p.count - 1);
          if (over > 1e-3 && parts[i + 1]) {                   // 다음 자료로 넘어가는 중: 앞 것을 덮었다가 다음 것을 연다
            now = over < .5 ? i : i + 1; over < .5 ? v[i].draw(p.count - 1, clock) : v[i + 1].draw(0, clock);
            g.globalAlpha = 1 - Math.abs(over * 2 - 1); g.fillStyle = all[i].light && all[i + 1].light ? '#fff' : '#08090C'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; return;
          }
          v[i].draw(Math.min(x, p.count - 1), clock); if (small || Math.abs(x - Math.round(x)) > 1e-3) return;
          const next = x > p.count - 1.5 && i + 1 < v.length, prev = x < .5 && i > 0; free(i, next ? i + 1 : i, prev ? i - 1 : i); if (next) need(i + 1, 0); if (prev) need(i - 1, parts[i - 1].count - 1);      // 옆 자료는 맞닿은 쪽만 미리 펼쳐 둔다
        }
      };
    }
  };
}
