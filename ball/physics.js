// Точные столкновения движущегося круга: время удара с кубом со скруглением, кругом, многоугольником и дугой.
// Результат лежит в H: t (доля шага 0..1), nx, ny (нормаль наружу), corner (удар в угол).
export const HIT = { t: 0, nx: 0, ny: 0, corner: false };
const H = HIT, SKIN = .5;

// луч из (px,py) (относительно центра) на (dx,dy) против круга радиуса R
export function swCircle(px, py, dx, dy, R) {
  const c = px * px + py * py - R * R, b = px * dx + py * dy; if (b >= 0) return false;
  if (c < 0) { const d = Math.sqrt(px * px + py * py); if (R - d > SKIN) return false; H.t = 0; H.nx = px / d; H.ny = py / d; H.corner = false; return true; }   // чуть внутри и летит внутрь: удар сразу
  const a = dx * dx + dy * dy, q = b * b - a * c; if (q < 0) return false; const t = (-b - Math.sqrt(q)) / a; if (t > 1) return false;
  H.t = t < 0 ? 0 : t; H.nx = (px + dx * t) / R; H.ny = (py + dy * t) / R; H.corner = false; return true;
}
// куб: hx,hy — полуразмеры сердцевины, R — скругление + радиус шарика
export function swBox(px, py, dx, dy, hx, hy, R) {
  const ex = hx + R, ey = hy + R;
  if (px > -ex && px < ex && py > -ey && py < ey) { // уже внутри рамки: снаружи может быть только угол
    if (Math.abs(px) <= hx) { if (ey - Math.abs(py) > SKIN || py * dy >= 0) return false; H.t = 0; H.nx = 0; H.ny = py < 0 ? -1 : 1; H.corner = false; return true; }
    if (Math.abs(py) <= hy) { if (ex - Math.abs(px) > SKIN || px * dx >= 0) return false; H.t = 0; H.nx = px < 0 ? -1 : 1; H.ny = 0; H.corner = false; return true; }
    const sx = px < 0 ? -hx : hx, sy = py < 0 ? -hy : hy;
    if (!swCircle(px - sx, py - sy, dx, dy, R)) return false; H.corner = true; return true;
  }
  let t0 = 0, t1 = 1, nx = 0, ny = 0;
  if (dx > 1e-12 || dx < -1e-12) { const i = 1 / dx; let a = (-ex - px) * i, b = (ex - px) * i, n = -1; if (a > b) { const q = a; a = b; b = q; n = 1; } if (a >= t0) { t0 = a; nx = n; ny = 0; } if (b < t1) t1 = b; if (t0 > t1) return false; } else if (px <= -ex || px >= ex) return false;
  if (dy > 1e-12 || dy < -1e-12) { const i = 1 / dy; let a = (-ey - py) * i, b = (ey - py) * i, n = -1; if (a > b) { const q = a; a = b; b = q; n = 1; } if (a >= t0) { t0 = a; nx = 0; ny = n; } if (b < t1) t1 = b; if (t0 > t1) return false; } else if (py <= -ey || py >= ey) return false;
  if (!nx && !ny) return false; const x = px + dx * t0, y = py + dy * t0;
  if ((x > hx || x < -hx) && (y > hy || y < -hy)) { const sx = x < 0 ? -hx : hx, sy = y < 0 ? -hy : hy; if (!swCircle(px - sx, py - sy, dx, dy, R)) return false; H.corner = true; return true; }
  H.t = t0; H.nx = nx; H.ny = ny; H.corner = false; return true;
}
// выпуклый многоугольник V=[x0,y0,x1,y1..] по часовой (y вниз), R — скругление + радиус шарика
export function swPoly(px, py, dx, dy, V, R) {
  let best = 2, bx = 0, by = 0, cr = false; const n = V.length;
  for (let i = 0; i < n; i += 2) {
    const x0 = V[i], y0 = V[i + 1], j = (i + 2) % n, ex = V[j] - x0, ey = V[j + 1] - y0, L = Math.hypot(ex, ey), nx = ey / L, ny = -ex / L, dv = dx * nx + dy * ny;
    if (dv < 0) { const d0 = (px - x0) * nx + (py - y0) * ny; if (d0 >= R - SKIN) { const t = Math.max(0, (R - d0) / dv); if (t < best && t <= 1) { const s = ((px + dx * t - x0) * ex + (py + dy * t - y0) * ey) / (L * L); if (s >= 0 && s <= 1) { best = t; bx = nx; by = ny; cr = false; } } } }
    if (swCircle(px - x0, py - y0, dx, dy, R) && H.t < best) { best = H.t; bx = H.nx; by = H.ny; cr = true; }
  }
  if (best > 1) return false; H.t = best; H.nx = bx; H.ny = by; H.corner = cr; return true;
}
const TAU = Math.PI * 2, inArc = (x, y, a, s) => { let d = (Math.atan2(y, x) - a) % TAU; if (d < 0) d += TAU; return d <= s; };
// дуга-щит: радиус Ra, полутолщина th, начало a, раствор s
export function swArc(px, py, dx, dy, Ra, th, a, s, r) {
  let best = 2, bx = 0, by = 0; const Ro = Ra + th + r, Ri = Ra - th - r, d2 = px * px + py * py;
  if (d2 >= Ro * Ro - 1e-6) { if (swCircle(px, py, dx, dy, Ro) && inArc(px + dx * H.t, py + dy * H.t, a, s)) { best = H.t; bx = H.nx; by = H.ny; } }
  else if (d2 <= Ri * Ri + 1e-6) { const A = dx * dx + dy * dy, b = px * dx + py * dy, c = d2 - Ri * Ri, q = b * b - A * c; if (q >= 0 && A > 0) { const t = Math.max(0, (-b + Math.sqrt(q)) / A), x = px + dx * t, y = py + dy * t; if (t <= 1 && x * dx + y * dy > 0 && inArc(x, y, a, s)) { best = t; bx = -x / Ri; by = -y / Ri; } } }
  for (const e of [a, a + s]) { const cx = Math.cos(e) * Ra, cy = Math.sin(e) * Ra; if (swCircle(px - cx, py - cy, dx, dy, th + r) && H.t < best) { best = H.t; bx = H.nx; by = H.ny; } }
  if (best > 1) return false; H.t = best; H.nx = bx; H.ny = by; H.corner = false; return true;
}
// вытолкнуть круг из дуги: глубина или 0
export function penArc(px, py, Ra, th, a, s, r) {
  const d = Math.hypot(px, py), o = th + r, k = d - Ra; if (k >= o || k <= -o || d < 1e-6 || !inArc(px, py, a, s)) return 0;
  const g = k >= 0 ? 1 : -1; H.nx = px / d * g; H.ny = py / d * g; return o - Math.abs(k);
}
// глубина перекрытия круга радиуса r с формой: >0 и нормаль наружу
export function penBox(px, py, hx, hy, R) {
  const cx = px < -hx ? -hx : px > hx ? hx : px, cy = py < -hy ? -hy : py > hy ? hy : py, dx = px - cx, dy = py - cy, d2 = dx * dx + dy * dy;
  if (d2 > 1e-12) { if (d2 >= R * R) return 0; const d = Math.sqrt(d2); H.nx = dx / d; H.ny = dy / d; return R - d; }
  const ax = hx - Math.abs(px), ay = hy - Math.abs(py); if (ax < ay) { H.nx = px < 0 ? -1 : 1; H.ny = 0; return ax + R; } H.nx = 0; H.ny = py < 0 ? -1 : 1; return ay + R;
}
export function penCircle(px, py, R) { const d2 = px * px + py * py; if (d2 >= R * R) return 0; const d = Math.sqrt(d2) || 1e-6; H.nx = d > 1e-5 ? px / d : 0; H.ny = d > 1e-5 ? py / d : 1; return R - d; }
export function penPoly(px, py, V, R) {
  const n = V.length; let mx = -1e9, mnx = 0, mny = 0;
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ex = V[j] - V[i], ey = V[j + 1] - V[i + 1], L = Math.hypot(ex, ey), nx = ey / L, ny = -ex / L, d = (px - V[i]) * nx + (py - V[i + 1]) * ny; if (d > mx) { mx = d; mnx = nx; mny = ny; } }
  if (mx >= R) return 0; if (mx <= 0) { H.nx = mnx; H.ny = mny; return R - mx; }
  let bd = 1e9, bx = 0, by = 0; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, ex = V[j] - V[i], ey = V[j + 1] - V[i + 1], s = Math.max(0, Math.min(1, ((px - V[i]) * ex + (py - V[i + 1]) * ey) / (ex * ex + ey * ey))), dx = px - V[i] - ex * s, dy = py - V[i + 1] - ey * s, d = dx * dx + dy * dy; if (d < bd) { bd = d; bx = dx; by = dy; } }
  const d = Math.sqrt(bd); if (d >= R) return 0; if (d < 1e-6) { H.nx = mnx; H.ny = mny; return R; } H.nx = bx / d; H.ny = by / d; return R - d;
}
// сердцевина прямоугольного треугольника: h — полуразмер клетки, c — скругление, o — где прямой угол (0 слева снизу, 1 справа снизу, 2 справа сверху, 3 слева сверху)
export function triVerts(h, c, o) {
  const a = -h + c, b = h - 2.4142 * c, base = [[a, -b], [b, h - c], [a, h - c]];           // верх, право, прямой угол слева снизу; y вниз
  const f = [[1, 1], [-1, 1], [-1, -1], [1, -1]][o], p = base.map(([x, y]) => [x * f[0], y * f[1]]); if (f[0] * f[1] < 0) p.reverse(); return p.flat();
}
export function sweep(b, x, y, dx, dy, r) { const px = x - b.x, py = y - b.y; return b.sh === 0 ? swBox(px, py, dx, dy, b.hx - b.cr, b.hy - b.cr, b.cr + r) : b.sh === 1 ? swCircle(px, py, dx, dy, b.hx + r) : swPoly(px, py, dx, dy, b.V, b.cr + r); }
export function pen(b, x, y, r) { const px = x - b.x, py = y - b.y; return b.sh === 0 ? penBox(px, py, b.hx - b.cr, b.hy - b.cr, b.cr + r) : b.sh === 1 ? penCircle(px, py, b.hx + r) : penPoly(px, py, b.V, b.cr + r); }
