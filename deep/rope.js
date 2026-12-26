// Честный трос: натянутая ломаная с перегибами на углах породы. Опоры — углы твёрдых клеток. Чистая логика
import { Q } from './content.js';
import { clamp } from '../lib/core.js';
const EPS = 1e-7, cross = (ax, ay, bx, by) => ax * by - ay * bx;

export class Rope {
  constructor(world, x, y, ex = x, ey = y) { this.w = world; this.p = [[x, y]]; this.e = [ex, ey]; this.max = 1e9; }
  len() { let l = 0; const p = this.p; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); const a = p[p.length - 1]; return l + Math.hypot(this.e[0] - a[0], this.e[1] - a[1]); }
  // есть ли у узла решётки (i,j) твёрдая клетка, смотрящая внутрь угла между направлениями u и v (угол меньше 180°)
  blocks(i, j, ux, uy, vx, vy) {
    const w = this.w; for (let k = 0; k < 4; k++) { const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1; if (!w.solid(sx > 0 ? i : i - 1, sy > 0 ? j : j - 1)) continue;
      // открытый квадрант (sx,sy) пересекается с открытым углом (u,v)?
      const s = Math.sign(cross(ux, uy, vx, vy)) || 1, inA = (x, y) => cross(ux, uy, x, y) * s > EPS && cross(x, y, vx, vy) * s > EPS, inQ = (x, y) => x * sx > EPS && y * sy > EPS;
      const ul = Math.hypot(ux, uy), vl = Math.hypot(vx, vy); if (inA(sx, sy) || inA(sx, sy * .001) || inA(sx * .001, sy) || inQ(ux / ul + vx / vl, uy / ul + vy / vl) || inQ(ux, uy) || inQ(vx, vy)) return true; }
    return false;
  }
  // кратчайший путь A→C внутри треугольника ABC, огибающий углы породы со стороны B
  taut(A, B, C) {
    const area = cross(B[0] - A[0], B[1] - A[1], C[0] - A[0], C[1] - A[1]); if (Math.abs(area) < 1e-9) return []; const s = Math.sign(area), pts = [], T = [A, B, C];
    const y0 = Math.min(A[1], B[1], C[1]), y1 = Math.max(A[1], B[1], C[1]);
    for (let j = Math.ceil(y0 / Q - 1e-9); j <= y1 / Q + 1e-9; j++) {
      const y = j * Q; let xl = 1e9, xr = -1e9; for (let k = 0; k < 3; k++) { const a = T[k], b = T[(k + 1) % 3], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]); if (y < lo - 1e-9 || y > hi + 1e-9) continue; if (hi - lo < 1e-9) { xl = Math.min(xl, a[0], b[0]); xr = Math.max(xr, a[0], b[0]); } else { const x = a[0] + (b[0] - a[0]) * clamp((y - a[1]) / (b[1] - a[1])); xl = Math.min(xl, x); xr = Math.max(xr, x); } }
      for (let i = Math.ceil(xl / Q - 1e-7); i <= xr / Q + 1e-7; i++) {
        const x = i * Q, isA = Math.hypot(x - A[0], y - A[1]) < 1e-7, isC = Math.hypot(x - C[0], y - C[1]) < 1e-7; if (isA || isC) continue;
        // угол внутренности треугольника в этой точке
        const da = cross(B[0] - A[0], B[1] - A[1], x - A[0], y - A[1]) * s / Math.hypot(B[0] - A[0], B[1] - A[1]), db = cross(C[0] - B[0], C[1] - B[1], x - B[0], y - B[1]) * s / Math.hypot(C[0] - B[0], C[1] - B[1]), dc = cross(A[0] - C[0], A[1] - C[1], x - C[0], y - C[1]) * s / (Math.hypot(A[0] - C[0], A[1] - C[1]) || 1);
        if (dc < 1e-7) continue; let ok; if (Math.hypot(x - B[0], y - B[1]) < 1e-7) ok = this.blocks(i, j, A[0] - x, A[1] - y, C[0] - x, C[1] - y);
        else if (da < 1e-7) ok = this.half(i, j, -(B[1] - A[1]) * s, (B[0] - A[0]) * s); else if (db < 1e-7) ok = this.half(i, j, -(C[1] - B[1]) * s, (C[0] - B[0]) * s); else ok = this.w.solid(i, j) || this.w.solid(i - 1, j) || this.w.solid(i, j - 1) || this.w.solid(i - 1, j - 1);
        if (ok) pts.push([x, y]);
      }
    }
    if (!pts.length) return [];
    // оболочка: заворачиваем подарок от A к C, держась стороны B
    const out = []; let cur = A, dx = A[0] - C[0], dy = A[1] - C[1]; const all = [...pts, C];
    for (let g = 0; g < 400; g++) { let best = null, ba = null, bl = 0; for (const p of all) { const x = p[0] - cur[0], y = p[1] - cur[1], l = Math.hypot(x, y); if (l < 1e-9) continue; if (!best) { best = p; ba = [x, y]; bl = l; continue; } const c = cross(ba[0], ba[1], x, y) * s / (l * bl); if (c < -1e-9 || Math.abs(c) <= 1e-9 && l > bl) { best = p; ba = [x, y]; bl = l; } } if (!best || best === C) break; out.push(best); cur = best; const k = all.indexOf(best); all.splice(k, 1); }
    return out;
  }
  half(i, j, nx, ny) { for (let k = 0; k < 4; k++) { const sx = k & 1 ? 1 : -1, sy = k & 2 ? 1 : -1; if (this.w.solid(sx > 0 ? i : i - 1, sy > 0 ? j : j - 1) && (sx * nx > 1e-9 || sy * ny > 1e-9)) return true; } return false; }
  // конец троса переехал в (x,y)
  move(x, y) {
    const p = this.p, E = this.e; if (E[0] === x && E[1] === y) return; const N = [x, y]; this.e = N; let k = p.length; for (const q of this.taut(p[k - 1], E, N)) p.push(q); this.relax(Math.max(1, k - 1), p.length - 1);
  }
  relax(a = 1, b = this.p.length - 1) {
    const p = this.p; let k = Math.min(b, p.length - 1), guard = 0; a = Math.max(1, a);
    while (k >= a && guard++ < 600) { if (k >= p.length) { k = p.length - 1; continue; } const A = p[k - 1], B = p[k], C = p[k + 1] || this.e, r = this.taut(A, B, C); if (r.length === 1 && r[0][0] === B[0] && r[0][1] === B[1]) { k--; continue; } p.splice(k, 1, ...r); a = Math.max(1, Math.min(a, k - 1)); k = Math.min(p.length - 1, k + r.length); }
  }
  // порода изменилась рядом с (x,y): проверить перегибы там
  dug(x, y, r) { const p = this.p; for (let k = p.length - 1; k > 0; k--) if (Math.abs(p[k][0] - x) < r && Math.abs(p[k][1] - y) < r) { this.relax(k, k); k = Math.min(k, p.length); } }
  // ближайшая точка троса: [расстояние, длина до неё от лебёдки, x, y]
  near(x, y) { let best = 1e9, bs = 0, bx = 0, by = 0, s = 0; const p = this.p; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[i + 1] || this.e, dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2) : 0, d = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); if (d < best) { best = d; bs = s + Math.sqrt(l2) * t; bx = a[0] + dx * t; by = a[1] + dy * t; } s += Math.sqrt(l2); } return [best, bs, bx, by]; }
  close(x, y, r) { const p = this.p; for (let i = p.length - 1; i >= 0; i--) { const a = p[i], b = p[i + 1] || this.e; if (x < Math.min(a[0], b[0]) - r || x > Math.max(a[0], b[0]) + r || y < Math.min(a[1], b[1]) - r || y > Math.max(a[1], b[1]) + r) continue; const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = l2 ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2) : 0; if (Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) < r) return true; } return false; }
  at(s) { const p = this.p; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[i + 1] || this.e, l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (s <= l || i === p.length - 1) { const t = l ? clamp(s / l) : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } s -= l; } return this.e; }
}

// Рельса рывка: от бура вверх к лебёдке, отодвинута от стен и сглажена. Шаг D метров
export const D = .3;
export function rail(rope, world) {
  const src = [rope.e, ...rope.p.slice().reverse()], pt = []; let carry = 0;
  for (let i = 0; i + 1 < src.length; i++) { const a = src[i], b = src[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let s = carry; for (; s < l; s += D) pt.push([a[0] + (b[0] - a[0]) * s / l, a[1] + (b[1] - a[1]) * s / l]); carry = s - l; } pt.push([...src[src.length - 1]]);
  const n = pt.length, X = new Float64Array(n), Y = new Float64Array(n); for (let i = 0; i < n; i++) { X[i] = pt[i][0]; Y[i] = pt[i][1]; }
  const R = 1.05, act = new Uint8Array(n).fill(1); for (let it = 0; it < 30; it++) { const soft = it > 22 ? .25 : .5; for (let i = 1; i < n - 1; i++) { if (!act[i]) continue; const px0 = X[i], py0 = Y[i];
    const mx = (X[i - 1] + X[i + 1]) / 2 - X[i], my = (Y[i - 1] + Y[i + 1]) / 2 - Y[i]; let x = X[i] + mx * soft, y = Y[i] + my * soft, px = 0, py = 0;
    for (let cy = Math.floor((y - R) / Q); cy <= (y + R) / Q; cy++) for (let cx = Math.floor((x - R) / Q); cx <= (x + R) / Q; cx++) if (world.solid(cx, cy)) { const dx = x - clamp(x, cx * Q, cx * Q + Q), dy = y - clamp(y, cy * Q, cy * Q + Q), l = Math.hypot(dx, dy); if (l < R && l > 1e-6) { const k = (R - l) / R; px += dx / l * k; py += dy / l * k; } }
    const pl = Math.hypot(px, py); if (pl > 1e-6) { const m = Math.min(.14, pl * .12) / pl; x += px * m; y += py * m; } if (!world.solidAt(x, y) || world.solidAt(X[i], Y[i])) { X[i] = x; Y[i] = y; } if (Math.abs(X[i] - px0) + Math.abs(Y[i] - py0) < .004) act[i] = 0; else act[i - 1] = act[i + 1] = 1; } }
  // равномерный шаг заново, касательные, кривизна, свободная ширина по сторонам
  const P = [[X[0], Y[0]]]; let ax = X[0], ay = Y[0], left = D; for (let i = 1; i < n; i++) { let bx = X[i], by = Y[i], l = Math.hypot(bx - ax, by - ay); while (l >= left) { ax += (bx - ax) * left / l; ay += (by - ay) * left / l; P.push([ax, ay]); l = Math.hypot(bx - ax, by - ay); left = D; } left -= l; ax = bx; ay = by; } P.push([X[n - 1], Y[n - 1]]);
  const m = P.length, r = { n: m, L: (m - 1) * D, x: new Float32Array(m), y: new Float32Array(m), tx: new Float32Array(m), ty: new Float32Array(m), k: new Float32Array(m), wl: new Float32Array(m), wr: new Float32Array(m) };
  for (let i = 0; i < m; i++) { r.x[i] = P[i][0]; r.y[i] = P[i][1]; const a = P[Math.max(0, i - 2)], b = P[Math.min(m - 1, i + 2)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; r.tx[i] = l > .01 ? (b[0] - a[0]) / l : 0; r.ty[i] = l > .01 ? (b[1] - a[1]) / l : -1; }
  for (let i = 0; i < m; i++) { const a = Math.max(0, i - 4), b = Math.min(m - 1, i + 4); let d = Math.atan2(cross(r.tx[a], r.ty[a], r.tx[b], r.ty[b]), r.tx[a] * r.tx[b] + r.ty[a] * r.ty[b]); r.k[i] = b > a ? d / ((b - a) * D) : 0;
    const nx = -r.ty[i], ny = r.tx[i]; let q = .1; while (q < 2.6 && !world.solidAt(r.x[i] + nx * q, r.y[i] + ny * q)) q += .12; r.wr[i] = q; q = .1; while (q < 2.6 && !world.solidAt(r.x[i] - nx * q, r.y[i] - ny * q)) q += .12; r.wl[i] = q; }
  return r;
}
export const onRail = (r, s, u = 0) => { const f = clamp(s / D, 0, r.n - 1.001), i = f | 0, t = f - i, j = i + 1, x = r.x[i] + (r.x[j] - r.x[i]) * t, y = r.y[i] + (r.y[j] - r.y[i]) * t; let tx = r.tx[i] + (r.tx[j] - r.tx[i]) * t, ty = r.ty[i] + (r.ty[j] - r.ty[i]) * t; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; return { x: x - ty * u, y: y + tx * u, tx, ty, k: r.k[i], wl: r.wl[i], wr: r.wr[i] }; };
