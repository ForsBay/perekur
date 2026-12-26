// Распознавание рисунка пера. Чистые функции: точки [x,y] в пикселях экрана (ось y вниз) → фигура и её геометрия
const hyp = Math.hypot, PI = Math.PI;
export const plen = p => { let l = 0; for (let i = 1; i < p.length; i++) l += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };
export function resample(p, n) {
  const L = plen(p); if (L < 1e-6) return [p[0], p[0]]; const st = L / (n - 1), o = [[p[0][0], p[0][1]]]; let need = st;
  for (let i = 1; i < p.length; i++) { let [ax, ay] = p[i - 1]; const [bx, by] = p[i]; let d = hyp(bx - ax, by - ay); while (d >= need && d > 0) { const t = need / d; ax += (bx - ax) * t; ay += (by - ay) * t; o.push([ax, ay]); d -= need; need = st; } need -= d; }
  while (o.length < n) o.push([...p[p.length - 1]].slice(0, 2)); o.length = n; return o;
}
const smooth = (p, k) => { for (let q = 0; q < k; q++) { const o = p.map(a => [...a]); for (let i = 1; i < p.length - 1; i++) { o[i][0] = (p[i - 1][0] + 2 * p[i][0] + p[i + 1][0]) / 4; o[i][1] = (p[i - 1][1] + 2 * p[i][1] + p[i + 1][1]) / 4; } p = o; } return p; };
// Дуглас — Пекер: возвращает индексы опорных точек
export function rdp(p, eps) {
  const keep = [0, p.length - 1], st = [[0, p.length - 1]];
  while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = hyp(dx, dy); let m = 0, mi = -1; for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? hyp(p[i][0] - ax, p[i][1] - ay) : segD(p[i][0], p[i][1], ax, ay, p[b][0], p[b][1]); if (d > m) { m = d; mi = i; } } if (m > eps) { keep.push(mi); st.push([a, mi], [mi, b]); } }
  return keep.sort((a, b) => a - b);
}
export const segD = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)); return hyp(x - ax - dx * t, y - ay - dy * t); };
export function cross(a, b, c, d) {                     // пересечение отрезков: точка или null
  const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], q = r[0] * s[1] - r[1] * s[0]; if (Math.abs(q) < 1e-9) return null;
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / q, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / q; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t, t, u] : null;
}
export const linesCross = (p, q) => { for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) { const c = cross(p[i - 1], p[i], q[j - 1], q[j]); if (c) return c; } return null; };
const wrap = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

export function features(raw, eps = .085) {
  const N = 72; let p = smooth(resample(raw, N), 2); const L = plen(p), xs = p.map(a => a[0]), ys = p.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), w = x1 - x0, hh = y1 - y0, diag = hyp(w, hh) || 1;
  const a = p[0], b = p[N - 1], gap = hyp(a[0] - b[0], a[1] - b[1]);
  let net = 0, abs = 0; const S = 4, ang = []; for (let i = 0; i + S < N; i += 2) ang.push(Math.atan2(p[i + S][1] - p[i][1], p[i + S][0] - p[i][0])); for (let i = 1; i < ang.length; i++) { const d = wrap(ang[i] - ang[i - 1]); net += d; abs += Math.abs(d); }
  let idx = rdp(p, Math.max(5, diag * eps)); // короткие хвостики на концах от касания и отрыва пальца не считаем
  const sl = (i, j) => hyp(p[idx[i]][0] - p[idx[j]][0], p[idx[i]][1] - p[idx[j]][1]);
  while (idx.length > 2 && sl(0, 1) < L * .05) idx.splice(1, 1); while (idx.length > 2 && sl(idx.length - 1, idx.length - 2) < L * .05) idx.splice(idx.length - 2, 1);
  const V = idx.map(i => p[i]), seg = [], turn = []; for (let i = 1; i < V.length; i++) seg.push(hyp(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]) / L); for (let i = 1; i < V.length - 1; i++) turn.push(wrap(Math.atan2(V[i + 1][1] - V[i][1], V[i + 1][0] - V[i][0]) - Math.atan2(V[i][1] - V[i - 1][1], V[i][0] - V[i - 1][0])));
  let self = null; for (let i = 0; i < N - 1 && !self; i++) for (let j = N - 2; j > i + 5; j--) { const c = cross(p[i], p[i + 1], p[j], p[j + 1]); if (c) { self = { x: c[0], y: c[1], i, j }; break; } }
  return { p, N, L, x0, x1, y0, y1, w, h: hh, diag, a, b, gap, net, abs, V, idx, seg, turn, self };
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length;
const ringGeo = f => { const q = f.self && f.self.j - f.self.i > f.N * .5 ? f.p.slice(f.self.i, f.self.j + 1) : f.p, xs = q.map(a => a[0]), ys = q.map(a => a[1]), x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2; return { x, y, rx: Math.max(6, (Math.max(...xs) - Math.min(...xs)) / 2), ry: Math.max(6, (Math.max(...ys) - Math.min(...ys)) / 2) }; };
const isLine = p => { const f = features(p); return f.gap > f.L * .86 && f.L > 24; };

// strokes: [[x,y],...][]; o: {allow:Set|null, ms: длительность последнего росчерка}. → {k, geo, len} | {k:null, len}
export function recognize(strokes, o = {}) {
  const S = strokes.filter(s => s.length > 1), len = S.reduce((a, s) => a + plen(s), 0), ok = k => !o.allow || o.allow.has(k), no = { k: null, len }; if (!S.length || len < 26) return no;
  if (S.length > 1) {                                     // крест двумя росчерками
    const a = S[S.length - 2], b = S[S.length - 1], c = linesCross(a, b);
    if (c && ok('trap') && isLine(a) && isLine(b)) { const la = plen(a), lb = plen(b); if (Math.min(la, lb) > Math.max(la, lb) * .3) return { k: 'trap', geo: { x: c[0], y: c[1], r: (la + lb) / 4 }, len }; }
    return recognize([b], o);
  }
  let f = features(S[0]), out = classify(f, o, ok, len); if (!out.k) { f = features(S[0], .14); out = classify(f, o, ok, len); } return out;
}
function classify(f, o, ok, len) {
  const no = { k: null, len }, { L, gap, V, seg, turn, net, self } = f, T = Math.abs(net), straight = gap / L, dev = Math.max(...f.p.map(q => segD(q[0], q[1], f.a[0], f.a[1], f.b[0], f.b[1])));
  const cand = [], add = (k, s, geo) => cand.push({ k, s, geo });
  const line = () => { const i = rdp(f.p, Math.max(3, f.diag * .03)); return i.map(j => f.p[j]); };
  // прямая и дуга
  const sharpN = turn.filter(t => Math.abs(t) > .75).length;
  if (straight > .8 && dev < f.diag * .17 && sharpN < 2) {
    const fwd = (f.b[0] - f.a[0]) / (gap || 1), v = o.ms ? L / o.ms : 0;
    if (v > 1.5 && fwd > .74 && L > 80) add('charge', 1.2, { a: f.a, b: f.b, pts: [f.a, f.b] }); add('wall', 1, { pts: line() });
  } else if (T < 3.4 && f.abs < T + 2.4 && sharpN < 2 && gap > f.diag * .55 && !(turn.length === 1 && Math.abs(turn[0]) > 1.05)) add('wall', .75, { pts: line() });
  // круг и спираль
  const g = ringGeo(f), oneWay = f.abs < T * 1.35 + .9;
  if (oneWay && T > 3.9) {
    const cx = mean(f.p.map(a => a[0])), cy = mean(f.p.map(a => a[1])), r = q => mean(q.map(a => hyp(a[0] - cx, a[1] - cy))), k = Math.round(f.N * .1), r0 = r(f.p.slice(0, k)), r1 = r(f.p.slice(-k)), ratio = Math.max(r0, r1) / Math.max(3, Math.min(r0, r1));
    const sp = (T > 11.4 ? 1.15 : 0) + (T > 7.3 && ratio > 1.55 ? 1.1 : 0) + (T > 8.6 && ratio > 1.3 ? .4 : 0);
    if (sp) add('vortex', Math.min(1.4, sp), { x: (f.x0 + f.x1) / 2, y: (f.y0 + f.y1) / 2, r: (f.w + f.h) / 4 });
    if (gap < f.diag * .62 || self) add('ring', T < 10.5 ? 1 : .6, g);
  } else if (gap < f.diag * .3 && T > 3.4 && Math.min(f.w, f.h) > f.diag * .25) add('ring', .7, g);
  // крест одним росчерком: петля-рыбка или два излома с самопересечением
  if (self) { const da = hyp(self.x - f.a[0], self.y - f.a[1]) / f.diag, db = hyp(self.x - f.b[0], self.y - f.b[1]) / f.diag, tip = seg.length > 1 ? hyp(self.x - V[1][0], self.y - V[1][1]) / f.diag : 1; if (da > .27 && db > .27 && gap > f.diag * .22 && T < 6.3 && (tip > .16 || seg.length > 3 && T > 2.6)) add('trap', 1.25, { x: self.x, y: self.y, r: f.diag * .4 }); }
  // стрелка: длинное древко и короткие крючки у острия
  if (turn.length >= 1 && seg.length <= 5) {
    const tip = V[1], tail = 1 - seg[0], far = Math.max(...V.slice(2).map(v => hyp(v[0] - tip[0], v[1] - tip[1]))) / L, hook = Math.abs(turn[0]);
    if (seg[0] > .45 && hook > 1.75 && far < seg[0] * .72 && tail > .08) add('charge', seg[0] > .56 || seg.length > 2 ? 1.18 : .82, { a: f.a, b: tip, pts: [f.a, tip] });
  }
  // галочка: один излом внизу, второе плечо длиннее
  if (turn.length === 1 && Math.abs(turn[0]) > .85 && Math.abs(turn[0]) < 2.95) {
    const c = V[1], down = c[1] > f.a[1] + f.diag * .05 && c[1] > f.b[1] + f.diag * .12, big = seg[1] > seg[0] * .95;
    if (down) add('banner', big ? 1.15 : .8, { x: c[0], y: c[1], r: f.diag / 2 }); else if (c[0] > f.a[0] + f.diag * .3 && c[0] > f.b[0] + f.diag * .2) add('charge', .7, { a: f.a, b: c, pts: [f.a, c] }); else add('bolt', .6, { v: V });
  } else if (turn.length === 2 && seg[0] < .5 && Math.sign(turn[0]) === Math.sign(turn[1]) && T < 3.3) { const i = V[1][1] > V[2][1] ? 1 : 2, c = V[i]; if (c[1] > f.a[1] + f.diag * .05 && c[1] > f.b[1] + f.diag * .12) add('banner', .8, { x: c[0], y: c[1], r: f.diag / 2 }); }
  // зигзаг: изломы чередуются
  if (turn.length >= 2) { let alt = 0; for (let i = 1; i < turn.length; i++) if (Math.sign(turn[i]) !== Math.sign(turn[i - 1])) alt++; const sharp = turn.filter(t => Math.abs(t) > .7).length, share = alt / (turn.length - 1); if (sharp >= 2 && share > .55 && T < 5) add('bolt', turn.length >= 3 ? 1.12 : seg[0] < .56 ? 1.05 : .75, { v: V }); }
  cand.sort((a, b) => b.s - a.s); const best = cand.find(c => ok(c.k)); if (!best) return no;
  // не открыта фигура, которая подходит явно лучше: берём похожую, только если она правдоподобна
  if (best.s < .55) return no; return { k: best.k, geo: best.geo, len, alt: cand[0].k };
}
