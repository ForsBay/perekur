// Порода на холсте: куски 8×8 м, гладкий контур плотности, перерисовка только изменённого
import { Q, LAYER, LAYERS } from './content.js';
import { STEEL, HARD, SOFT, hash } from './world.js';
export const CH = 8; const F = .25;
const W1 = [1 / 6, 4 / 6, 1 / 6, 0], W2 = [1 / 48, 23 / 48, 23 / 48, 1 / 48], mix = .62;
const WA = [W1.map((v, i) => v * mix + (i === 1 ? 1 : 0) * (1 - mix)), W2.map((v, i) => v * mix + (i === 1 || i === 2 ? .5 : 0) * (1 - mix))];

// покрыть клетки прямоугольниками: ряд за рядом, соседние ряды сливаются, если лишнего не больше waste клеток
function rects(on, x0, y0, x1, y1, waste) { const out = []; let prev = []; for (let j = y0; j < y1; j++) { const cur = []; for (let i = x0; i < x1; i++) { if (!on(i, j)) continue; let e = i + 1, gap = 0; for (let k = e; k < x1 && gap < 2; k++) if (on(k, j)) { e = k + 1; gap = 0; } else gap++; let hit = null; for (const r of prev) if (!r.u && Math.min(r[2], e) > Math.max(r[0], i)) { const a = Math.min(r[0], i), b = Math.max(r[2], e), lost = (b - a) * (j + 1 - r[1]) - (r[2] - r[0]) * (j - r[1]) - (e - i); if (lost <= waste) { hit = r; r[0] = a; r[2] = b; break; } } if (hit) { hit[3] = j + 1; hit.u = 1; cur.push(hit); } else { const r = [i, j, e, j + 1]; out.push(r); r.u = 1; cur.push(r); } i = e - 1; } for (const r of cur) r.u = 0; prev = cur; } return out; }

export class Rock {
  constructor(art, ppm) { this.a = art; this.ppm = ppm; this.map = new Map(); this.pool = []; this.pats = new Map(); this.buf = new Float32Array(64 * 64); this.tmp = new Float32Array(64 * 64); this.nx = new Int32Array(64 * 64 * 2); this.sx = new Float32Array(64 * 64 * 2); this.sy = new Float32Array(64 * 64 * 2); this.st = []; this.t = 0;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const x = R() * 256, y = R() * 256, r = 30 + R() * 50, d = i & 1; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, d ? 'rgba(20,4,30,.30)' : 'rgba(255,230,190,.14)'); q.addColorStop(1, d ? 'rgba(20,4,30,0)' : 'rgba(255,230,190,0)'); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } } this.noise = c; }
  bind(w) { this.w = w; w.track = true; w.dirty.length = 0; for (const c of this.map.values()) this.pool.push(c); this.map.clear(); }
  pat(g, img, k, key) { let p = this.pats.get(key); if (!p) { p = g.createPattern(img, 'repeat'); p.setTransform(new DOMMatrix().scale(k)); this.pats.set(key, p); } return p; }
  // контур: сетка с шагом 0,25 м вокруг (x0..x1, y0..y1) в метрах
  trace(x0, y0, x1, y1) {
    const w = this.w, i0 = Math.floor(x0 / F) - 5, j0 = Math.floor(y0 / F) - 5, n = Math.min(63, Math.ceil(x1 / F) + 6 - i0), m = Math.min(63, Math.ceil(y1 / F) + 6 - j0), c0 = Math.floor(i0 / 2) - 2, r0 = Math.floor(j0 / 2) - 2, cn = (n >> 1) + 6, rn = (m >> 1) + 6, B = this.buf, T = this.tmp;
    // по строкам клеток, затем по столбцам
    for (let r = 0; r < rn; r++) for (let i = 0; i < n; i++) { const g = i0 + i, h = g & 1, c = (g - h) / 2 - (h ? 0 : 1), a = WA[1 - h]; let s = 0; if (h) { s = 0; const q = WA[0]; for (let k = 0; k < 3; k++) if (q[k]) s += q[k] * w.dens(c - 1 + k, r0 + r); } else for (let k = 0; k < 4; k++) s += a[k] * w.dens(c - 1 + k, r0 + r); T[r * 64 + i] = s; }
    for (let j = 0; j < m; j++) { const g = j0 + j, h = g & 1, c = (g - h) / 2 - (h ? 0 : 1) - r0; for (let i = 0; i < n; i++) { let s = 0; if (h) for (let k = 0; k < 3; k++) s += WA[0][k] * T[(c - 1 + k) * 64 + i]; else for (let k = 0; k < 4; k++) s += WA[1][k] * T[(c - 1 + k) * 64 + i]; B[j * 64 + i] = i && j && i < n - 1 && j < m - 1 ? s : 0; } }
    const N = this.nx, X = this.sx, Y = this.sy, st = this.st; st.length = 0; N.fill(-1, 0, 64 * m * 2);
    const H = (i, j) => { const e = (j * 64 + i) * 2, a = B[j * 64 + i], b = B[j * 64 + i + 1]; X[e] = (i0 + i + (128 - a) / (b - a)) * F; Y[e] = (j0 + j) * F; return e; }, V = (i, j) => { const e = (j * 64 + i) * 2 + 1, a = B[j * 64 + i], b = B[j * 64 + 64 + i]; X[e] = (i0 + i) * F; Y[e] = (j0 + j + (128 - a) / (b - a)) * F; return e; }, L = (a, b) => { N[a] = b; st.push(a); };
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < n - 1; i++) {
      const q = j * 64 + i, k = (B[q] >= 128 ? 1 : 0) | (B[q + 1] >= 128 ? 2 : 0) | (B[q + 65] >= 128 ? 4 : 0) | (B[q + 64] >= 128 ? 8 : 0); if (!k || k === 15) continue;
      switch (k) { case 1: L(H(i, j), V(i, j)); break; case 2: L(V(i + 1, j), H(i, j)); break; case 3: L(V(i + 1, j), V(i, j)); break; case 4: L(H(i, j + 1), V(i + 1, j)); break; case 5: L(H(i, j), V(i + 1, j)); L(H(i, j + 1), V(i, j)); break; case 6: L(H(i, j + 1), H(i, j)); break; case 7: L(H(i, j + 1), V(i, j)); break;
        case 8: L(V(i, j), H(i, j + 1)); break; case 9: L(H(i, j), H(i, j + 1)); break; case 10: L(V(i, j), H(i, j)); L(V(i + 1, j), H(i, j + 1)); break; case 11: L(V(i + 1, j), H(i, j + 1)); break; case 12: L(V(i, j), V(i + 1, j)); break; case 13: L(H(i, j), V(i + 1, j)); break; case 14: L(V(i, j), H(i, j)); break; }
    }
    const P = new Path2D(); for (const s of st) { if (N[s] < 0) continue; let e = s, f = N[s]; let mx = (X[e] + X[f]) / 2, my = (Y[e] + Y[f]) / 2; P.moveTo(mx, my); let c = 0; while (N[e] >= 0 && c++ < 6000) { const g = N[e]; N[e] = -1; const h = N[g] >= 0 ? N[g] : f; const nx = (X[g] + X[h]) / 2, ny = (Y[g] + Y[h]) / 2; P.quadraticCurveTo(X[g], Y[g], nx, ny); e = g; if (e === s) break; } P.closePath(); }
    return P;
  }
  chunk(ci, cj) { const key = ci + cj * 64; let c = this.map.get(key); if (!c) { c = this.pool.pop(); if (!c) { c = { c: document.createElement('canvas') }; c.c.width = c.c.height = CH * this.ppm; c.g = c.c.getContext('2d'); } c.ci = ci; c.cj = cj; c.x0 = ci * CH; c.y0 = cj * CH; c.d = [c.x0, c.y0, c.x0 + CH, c.y0 + CH]; c.full = true; c.lt = 0; c.b = false; this.map.set(key, c); } c.t = this.t; return c; }
  // собрать изменения мира в прямоугольники кусков
  drain() { const D = this.w.dirty; for (const [a, b, c, d] of D) for (let i = Math.floor((a - .5) / CH); i <= (c + .5) / CH; i++) for (let j = Math.floor((b - .5) / CH); j <= (d + .5) / CH; j++) { const k = this.map.get(i + j * 64); if (!k) continue; const x0 = Math.max(k.x0, a - .5), y0 = Math.max(k.y0, b - .5), x1 = Math.min(k.x0 + CH, c + .5), y1 = Math.min(k.y0 + CH, d + .5); if (x1 <= x0 || y1 <= y0) continue; if (!k.d) k.d = [x0, y0, x1, y1]; else { k.d[0] = Math.min(k.d[0], x0); k.d[1] = Math.min(k.d[1], y0); k.d[2] = Math.max(k.d[2], x1); k.d[3] = Math.max(k.d[3], y1); } } D.length = 0; }
  // подготовить видимые куски: изменённое место перерисовываем не каждый кадр, а раз в slow кадров, разница прячется под буром
  prep(x0, y0, x1, y1, slow = 2) {
    this.t++; this.drain(); this.seen = (Math.floor(x1 / CH) - Math.floor(x0 / CH) + 1) * (Math.floor(y1 / CH) - Math.floor(y0 / CH) + 1); let budget = 1; const B = this.bake;
    for (let j = Math.max(0, Math.floor(y0 / CH)); j <= Math.floor(y1 / CH); j++) for (let i = Math.max(-2, Math.floor(x0 / CH)); i <= Math.min(6, Math.floor(x1 / CH)); i++) { const c = this.chunk(i, j); if (!c.full && (c.b || B)) { const l = this.lava(c); if (c.b && l) { c.d = [c.x0, c.y0, c.x0 + CH, c.y0 + CH]; c.full = true; } else if (!c.b && !l) this.wall(c); } if (c.d && (c.full || this.t % slow === 0)) { this.paint(c); budget = 0; } }
    // заранее готовим по одному куску снизу и сверху
    if (budget > 0) for (const j of [Math.floor(y1 / CH) + 1, Math.floor(y0 / CH) - 1]) { if (j < 0) continue; for (let i = Math.max(0, Math.floor(x0 / CH)); i <= Math.min(4, Math.floor(x1 / CH)); i++) { const c = this.chunk(i, j); if (c.full) { this.paint(c); budget = 0; break; } } if (!budget) break; }
    const M = this.bake ? Math.max(16, this.seen + 6) : 48; if (this.map.size > M) for (const [k, c] of this.map) if (this.t - c.t > (this.bake ? 30 : 200)) { this.map.delete(k); this.pool.push(c); }
  }
  // задняя стена запекается в кусок: порода и стена одним рисунком вместо двух. Где есть лава, она живёт между ними, там по-старому
  lava(c) { if (c.lt > this.t) return c.lv; c.lt = this.t + 12; const w = this.w; c.lv = false; for (let i = Math.max(0, Math.floor((c.y0 - 1) / 15)); i <= Math.floor((c.y0 + CH + 1) / 15); i++) { const L = w.strip(i).L; if (!L) continue; const r0 = i * 30, a = Math.max(0, c.y0 * 2 - 2 - r0), b = Math.min(30, (c.y0 + CH) * 2 + 2 - r0); for (let r = a; r < b; r++) for (let q = Math.max(0, c.x0 * 2 - 2); q < Math.min(80, (c.x0 + CH) * 2 + 2); q++) if (L[r * 80 + q]) return c.lv = true; } return false; }
  wall(c, x = 0, y = 0, w = c.c.width, h = w) { const g = c.g, im = this.a.back[this.w.layerOf(Math.floor((c.y0 + 4) / 15)).ty], q = im.width / c.c.width; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'destination-over'; g.drawImage(im, x * q, y * q, w * q, h * q, x, y, w, h); g.globalCompositeOperation = 'source-over'; c.b = true; }
  // клетки 1×1 м: 1 сплошная порода, 2 пустота без теней и украшений, 0 смесь. Из них прямоугольники: что рисовать из куска и где видно заднюю стену
  sort(c, a, b, x, y) { const w = this.w, all = (X0, Y0, X1, Y1, v) => { for (let cy = Y0; cy < Y1; cy++) for (let cx = X0; cx < X1; cx++) if (w.solid(cx, cy) !== v) return false; return true; }, K = c.k ||= new Uint8Array(CH * CH);
    for (let j = Math.max(0, Math.floor(b - c.y0 - 1.5)); j < CH && c.y0 + j < y + 1.5; j++) for (let i = Math.max(0, Math.floor(a - c.x0 - 1.5)); i < CH && c.x0 + i < x + 1.5; i++) { const X = (c.x0 + i) * 2, Y = (c.y0 + j) * 2; K[j * CH + i] = w.solid(X, Y) ? all(X - 1, Y - 1, X + 3, Y + 3, true) ? 1 : 0 : all(X - 3, Y - 3, X + 5, Y + 5, false) ? 2 : 0; }
    c.rc = rects((i, j) => K[j * CH + i] !== 2, 0, 0, CH, CH, 5); }
  // прямоугольники, где сквозь породу видно заднюю стену
  holes(x0, y0, x1, y1) { const at = (i, j) => { const ci = Math.floor(i / CH), cj = Math.floor(j / CH), c = ci < -2 || ci > 6 ? null : this.map.get(ci + cj * 64); return !(c?.b || c?.k && c.k[(j - cj * CH) * CH + i - ci * CH] === 1); }; const E = .05, l = rects(at, Math.floor(x0), Math.floor(y0), Math.floor(x1) + 1, Math.floor(y1) + 1, 3); for (const r of l) { r[0] = Math.max(x0, r[0] - E); r[1] = Math.max(y0, r[1] - E); r[2] = Math.min(x1, r[2] + E); r[3] = Math.min(y1, r[3] + E); } return l; }
  // нарисовать видимое. x0..y1 в метрах, U точек на метр
  draw(g, x0, y0, x1, y1, U) {
    const p = this.ppm; for (let j = Math.max(0, Math.floor(y0 / CH)); j <= Math.floor(y1 / CH); j++) for (let i = Math.max(-2, Math.floor(x0 / CH)); i <= Math.min(6, Math.floor(x1 / CH)); i++) { const c = this.map.get(i + j * 64); if (c?.b) g.drawImage(c.c, c.x0 * U, c.y0 * U, CH * U + .4, CH * U + .4); else if (c?.rc) for (const [a, b, d, e] of c.rc) if (c.x0 + d > x0 && c.x0 + a < x1 && c.y0 + e > y0 && c.y0 + b < y1) g.drawImage(c.c, a * p, b * p, (d - a) * p, (e - b) * p, (c.x0 + a) * U, (c.y0 + b) * U, (d - a) * U + .4, (e - b) * U + .4); }
  }
  paint(c) {
    const g = c.g, [x0, y0, x1, y1] = c.d, k = this.ppm, w = this.w, A = this.a; const full = c.full || !c.b; c.d = null; c.full = false; this.sort(c, x0, y0, x1, y1); g.setTransform(1, 0, 0, 1, 0, 0); g.save(); const px = Math.floor((x0 - c.x0) * k), py = Math.floor((y0 - c.y0) * k), pw = Math.ceil((x1 - c.x0) * k) - px, ph = Math.ceil((y1 - c.y0) * k) - py; g.beginPath(); g.rect(px, py, pw, ph); g.clip(); g.clearRect(px, py, pw, ph); g.setTransform(k, 0, 0, k, -c.x0 * k, -c.y0 * k);
    const P = this.trace(x0, y0, x1, y1), ty = y => w.layerOf(Math.max(0, Math.floor(y / 15))).ty; g.lineJoin = g.lineCap = 'round';
    // тень на задней стене
    g.save(); g.translate(0, .10); g.strokeStyle = 'rgba(8,2,14,.085)'; for (const l of [1.5, 1.3, 1.1, .92, .74, .57, .4, .25]) { g.lineWidth = l; g.stroke(P); } g.restore();
    // украшения на кромках: корнями под породу
    for (let cy = Math.floor((y0 - 1.6) / Q); cy <= (y1 + 1.6) / Q; cy++) { if (cy < 1) continue; const li = ty(cy * Q); for (let cx = Math.max(1, Math.floor((x0 - 1) / Q)); cx <= Math.min(78, (x1 + 1) / Q); cx++) { const q = hash(cx, cy, 77); if (q > .20) continue; if (w.solid(cx, cy) || w.lava(cx * Q, cy * Q)) continue; const dn = w.solid(cx, cy + 1), up = w.solid(cx, cy - 1); if (!dn && !up || w.mat(cx, cy + (dn ? 1 : -1)) === STEEL && li !== 6) continue; const v = (dn ? 0 : 2) + (q * 1000 & 1), s = .55 + hash(cx, cy, 5) * .6; A.main.draw(g, 'deco' + li, v, (cx + .5) * Q, (dn ? cy + 1.12 : cy - .12) * Q, (q * 977 & 1 ? 1 : -1) * s / 48, s / 48); } }
    // порода
    const yb = Math.round((y0 + y1) / 2 / LAYER) * LAYER, mixd = yb > 0 && y0 < yb + 1 && y1 > yb - 1 && ty(yb - 1) !== ty(yb + 1), t0 = mixd ? ty(yb + 1) : ty((y0 + y1) / 2), fill = t => { g.fillStyle = this.pat(g, A.rock[t], 16 / A.rock[t].width, 'r' + t); g.fill(P); }; fill(t0);
    if (mixd) { g.save(); g.beginPath(); g.moveTo(x0 - 1, yb - 12); for (let x = x0 - 1; x <= x1 + 1; x += .25) g.lineTo(x, yb + Math.sin(x * 1.3) * .5 + Math.sin(x * 3.1 + 1) * .22); g.lineTo(x1 + 1, yb - 12); g.closePath(); g.save(); g.clip(); fill(ty(yb - 1)); g.restore(); g.clip(P); g.lineWidth = .16; g.strokeStyle = 'rgba(20,6,26,.6)'; g.stroke(); g.restore(); }
    g.fillStyle = this.pat(g, this.noise, 21 / 256, 'noise'); g.fill(P);
    g.save(); g.clip(P);
    // сталь, твёрдые и рыхлые места
    for (let cy = Math.floor(y0 / Q) - 1; cy <= y1 / Q + 1; cy++) { if (cy < 0) continue; for (let cx = Math.floor(x0 / Q) - 1; cx <= x1 / Q + 1; cx++) { const m = w.mat(cx, cy); if (!m || !w.solid(cx, cy)) continue; const h = hash(cx, cy, 31); if (m === STEEL) { if (!(cx & 1) && !(cy & 1) || !w.solid(cx - (cx & 1), cy - (cy & 1)) || w.mat(cx - (cx & 1), cy - (cy & 1)) !== STEEL) A.main.draw(g, 'plate', h * 4 | 0, ((cx >> 1) + .5), ((cy >> 1) + .5), 1 / 48); } else A.main.draw(g, m === HARD ? 'hard' : 'soft', h * 3 | 0, (cx + .5) * Q, (cy + .5) * Q, 1 / 48, 1 / 48, h * 6.28); } }
    // фаска: тёмный край внутрь, светлая верхняя грань
    g.strokeStyle = 'rgba(24,6,28,.085)'; for (const l of [1.1, .95, .8, .65, .5, .36, .22]) { g.lineWidth = l; g.stroke(P); } g.translate(.02, .085); g.strokeStyle = 'rgba(255,240,214,.42)'; g.lineWidth = .10; g.stroke(P); g.restore();
    g.strokeStyle = '#1a1026'; g.lineWidth = .075; g.stroke(P); g.restore(); if (this.bake && !this.lava(c)) { if (full) this.wall(c); else this.wall(c, px, py, pw, ph); } else c.b = false;
  }
}
