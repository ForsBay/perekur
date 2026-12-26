// Готовые картинки и слой земли: то, что раньше рисовалось контурами и сотнями вызовов каждый кадр, рисуется один раз
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/* ---------- мелкие картинки на одном листе ---------- */
export class Pics {
  constructor() { this.m = new Map(); this.q = 0; }
  scale(q) { if (Math.abs(q - this.q) < .01) return; this.q = q; this.m.clear(); this.c = mk(1024, 1024); this.g = this.c.getContext('2d'); this.rows = []; this.y = 0; }
  // fn рисует в своих координатах прямоугольник x0,y0,w,h; q — точек на единицу
  get(key, x0, y0, w, h, fn, k = 1) {
    let p = this.m.get(key); if (p) return p; const q = this.q * k, W = Math.ceil(w * q) + 1, H = Math.ceil(h * q) + 1; let c = this.c, g = this.g, X = 0, Y = 0, r = this.rows.find(r => r.h >= H && r.h <= H * 1.35 + 2 && r.x + W + 2 <= 1024);
    if (!r && W < 1000 && this.y + H + 2 <= 1024) { this.rows.push(r = { y: this.y, h: H, x: 0 }); this.y += H + 2; } if (r) { X = r.x; Y = r.y; r.x += W + 2; } else { c = mk(W, H); g = c.getContext('2d'); }
    g.save(); g.setTransform(q, 0, 0, q, X - x0 * q, Y - y0 * q); fn(g); g.restore(); p = { c, X, Y, W, H, x: x0, y: y0, w: W / q, h: H / q }; this.m.set(key, p); return p;
  }
  draw(g, p, x, y, kx = 1, ky = kx) { g.drawImage(p.c, p.X, p.Y, p.W, p.H, x + p.x * kx, y + p.y * ky, p.w * kx, p.h * ky); }
}

/* ---------- земля: лента столбцов по кругу ----------
   a: трава, лужи, тени и круги неподвижного; b: то же и упавшие бойцы. b понемногу светлеет к a, поэтому тела тают сами.
   Столбец перерисовывается, когда въезжает в кадр или меняется. Печать в слой идёт пачкой раз в четверть секунды (open):
   Safari копирует холст целиком, если в него писали перед рисованием */
const FADE = .25, TOP = 8;
export class Floor {
  constructor() { this.a = mk(1, 1); this.b = mk(1, 1); this.t = mk(1, 1); this.ga = this.a.getContext('2d', { alpha: false }); this.gb = this.b.getContext('2d', { alpha: false }); this.gt = this.t.getContext('2d', { alpha: false }); this.col = []; this.puds = new Map(); this.hot = -9; this.acc = 0; }
  layout(v, dpr) {
    const q = Math.min(2, v.k * dpr), cp = Math.round(64 * q), n = Math.ceil(v.w / v.k / (cp / q)) + 3, H = Math.ceil((v.h - v.gy + TOP * v.k) / v.k * q) + 2; this.q = q; this.cp = cp; this.cw = cp / q;
    if (n * cp !== this.a.width || H !== this.a.height) { for (const c of [this.a, this.b]) { c.width = n * cp; c.height = H; } this.t.width = cp; this.t.height = H; } this.n = n; this.H = H; this.reset(this.s);
  }
  reset(s) { this.s = s; this.col = Array(this.n || 0).fill(-1e9); this.puds.clear(); this.mines = s?.mines.length; this.hot = -9; }
  slot(c) { return ((c % this.n) + this.n) % this.n; }
  paint(c, base, both) {                                                         // один столбец
    const g = this.gt, q = this.q, x0 = c * this.cw, i = this.slot(c); g.setTransform(q, 0, 0, q, -x0 * q, TOP * q); base(g, x0, x0 + this.cw); this.ga.drawImage(this.t, i * this.cp, 0); if (both) this.gb.drawImage(this.t, i * this.cp, 0); this.col[i] = c;
  }
  // печать в слой; false — место за краем ленты
  stamp(x, r, fn, base) {
    const lo = this.c0 * this.cw, hi = (this.c0 + this.n) * this.cw; if (x - r < lo || x + r > hi) return false; const c = Math.floor(x / this.cw), q = this.q, X = this.slot(c) * this.cp + (x - c * this.cw) * q, W = this.a.width;
    for (const g of base ? [this.ga, this.gb] : [this.gb]) for (const o of [0, W, -W]) { const X1 = X + o; if (X1 + r * q < 0 || X1 - r * q > W) continue; fn(g, q, X1, TOP * q); g.setTransform(1, 0, 0, 1, 0, 0); } this.hot = 0; return true;
  }
  stale(x, r) { for (let c = Math.floor((x - r) / this.cw); c <= Math.floor((x + r) / this.cw); c++) { const i = this.slot(c); if (this.col[i] === c) this.col[i] = c + .5; } this.hot = 0; }       // .5: переснять только основу
  // cam и ширина в единицах поля; base(g, x0, x1) рисует основу столбца
  update(cam, wide, dt, base) {
    const c0 = this.c0 = Math.floor((cam - wide / 2) / this.cw) - 1, e = Math.floor((cam + wide / 2) / this.cw); let spare = 1;
    for (let c = c0; c < c0 + this.n; c++) { const v = this.col[this.slot(c)]; if (v === c) continue; const old = v === c + .5, seen = c > c0 && c <= e; if (!old && !seen && spare-- <= 0) continue; this.paint(c, base, !old); }
    this.hot += dt; this.acc += dt; this.open = this.acc > FADE; if (this.open) this.acc = 0; if (this.open && this.hot < 9) { const g = this.gb; g.globalAlpha = this.hot > 8 ? 1 : .12; g.drawImage(this.a, 0, 0); g.globalAlpha = 1; if (this.hot > 8) this.hot = 9; }
  }
  // точки экрана: X0 — где на экране x=0 поля, Y0 — верх ленты, cut0/cut1 — сколько строк сверху и снизу закрыто другими слоями
  draw(g, X0, Y0, k, top, bot, wide) {
    const y = Math.max(0, Math.floor((top - Y0) / k)), h = Math.min(this.H, Math.ceil((bot - Y0) / k)) - y; if (h <= 0) return; const a = this.c0 + 1, e = Math.min(this.c0 + this.n, a + this.n - 1); let c = a; const same = Math.abs(k - 1) < .001; if (same) { X0 = Math.round(X0); Y0 = Math.round(Y0); }
    while (c < e) { const s = this.slot(c), m = Math.min(e - c, this.n - s), x = X0 + c * this.cp * k; if (x < wide) g.drawImage(this.b, s * this.cp, y, m * this.cp, h, x, Y0 + y * k, m * this.cp * k, h * k); c += m; }
  }
}
