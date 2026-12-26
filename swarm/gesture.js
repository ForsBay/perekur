// Рывок или руление: чистая функция, проверяется в Node (dev/swarm_flick.mjs)
// Ком летит, когда палец отпущен НА СКОРОСТИ: последние ~70 мс быстрые, путь длинный и прямой, а не торможение после руления
export const FLICK = { win: 72, long: 130, v: .6, len: 36, straight: .9, keep: .55, tapT: 260, tapV: .55, tapLen: 38 };
export class Flick {
  constructor(k = 1) { this.k = k; this.p = []; this.t0 = 0; }
  down(x, y, t) { this.p.length = 0; this.t0 = t; this.p.push([x, y, t]); }
  move(x, y, t) { const p = this.p; p.push([x, y, t]); while (p.length > 3 && t - p[1][2] > 400) p.shift(); }
  // вернёт направление броска или null
  up(x, y, t) {
    const F = FLICK, p = this.p, k = this.k; if (!p.length) return null; const l = p[p.length - 1]; if (l[0] !== x || l[1] !== y) p.push([x, y, t]); const e = p[p.length - 1], first = p[0], held = t - this.t0; if (t - e[2] > 45) { p.length = 0; return null; }
    const at = w => { let j = p.length - 1; while (j > 0 && e[2] - p[j][2] < w) j--; return p[j]; }, a = at(F.win), b = at(F.long), dx = e[0] - a[0], dy = e[1] - a[1], v = Math.hypot(dx, dy) / Math.max(8, e[2] - a[2]) / k, lx = e[0] - b[0], ly = e[1] - b[1], len = Math.hypot(lx, ly) / k;
    let path = 0; for (let j = p.indexOf(b) + 1; j < p.length; j++) path += Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); const straight = len * k / Math.max(1, path); let q = null;
    // скорость не падает к концу: у руления палец тормозит, у рывка нет
    const m = at(28), tail = Math.hypot(e[0] - m[0], e[1] - m[1]) / Math.max(6, e[2] - m[2]) / k;
    if (held < F.tapT) { const D = Math.hypot(e[0] - first[0], e[1] - first[1]) / k; if (D > F.tapLen && D / Math.max(8, e[2] - first[2]) > F.tapV && tail > .4) q = [e[0] - first[0], e[1] - first[1]]; }
    if (!q && v > F.v && len > F.len && straight > F.straight && tail > v * F.keep) q = [dx, dy]; p.length = 0; return q;
  }
}
