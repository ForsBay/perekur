// Вид «Литое стекло»: блоки-колбы со светом, искры, шёлковые миры. Рисует поле «Залпа» и «Этапов», главный экран с буквами
// Правила дешёвого кадра (айфон): подложка в холсте половинной чёткости, колба целиком одной картинкой, искра с хвостом одной картинкой,
// весь свет двумя проходами lighter, без clip, градиентов, обводки текста и save на каждую мелочь. Мерить: dev/cost.mjs ball:fps ball:usual
import { clamp, lerp, damp, TAU, glow, rng, txt, blit, disc, streak, ringAt } from '../lib/core.js';
import { CELL, W as VW, FY, LAST, CHORD, BOSSES } from './vcontent.js';

const TRI = [0, 1, 3, 2], CAP = [2, 3, 0, 1];                                                                                               // мои номера углов и сторон -> номера спрайтов
export const FONT = '"Golos Text",system-ui,sans-serif';
export const HC = ['#35d6ff', '#2cecae', '#a6f02c', '#ffd02a', '#ff9530', '#ff5548', '#ff4fb0', '#b45cff', '#6d74ff', '#b9c4ff'];      // цвет света
const HD = ['#06327a', '#00504c', '#1c5c10', '#8a4300', '#8a2208', '#760726', '#6e0452', '#350a8a', '#151278', '#3a4590'];               // тень под числом
export const HEATS = ['#ffffff', '#ffd95a', '#ff6a3d', '#ff5df0'];                                                                          // накал искры: белый, золото, алый, плазма
export const LOOKS = [{ n: 'Рассвет', a: '#ff5fa2', b: '#ffb06a', d: '#12093a' }, { n: 'Лагуна', a: '#1fd0c8', b: '#a8ffd9', d: '#03183a' }, { n: 'Сияние', a: '#3fe08f', b: '#e2ff7a', d: '#041a26' }, { n: 'Лава', a: '#ff5a2a', b: '#ffc23a', d: '#1b0616' },
  { n: 'Ирис', a: '#9a66ff', b: '#ff97ee', d: '#0b0a36' }, { n: 'Золотой час', a: '#f59a48', b: '#ffe59a', d: '#200d38' }, { n: 'Лёд', a: '#7cc8ff', b: '#f0faff', d: '#081236' }, { n: 'Спектр', a: '#ff4f9e', b: '#35e0ff', d: '#12082e' }];
const DARK = 'rgba(10,4,34,.72)', BJ = { king: 3, juggler: 5, mirror: 0, drummer: 4, clock: 8, doll: 7, heart: 6 }, bossHue = b => b.k === 'twins' ? b.c > 3 ? 1 : 6 : BJ[b.k];
const DART = [[48, 15.5], [34, 13], [26, 11.5]];                                                                                            // хвост и ореол искры: мало искр, больше 80, больше 160
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };
export const short = n => { n = Math.max(1, Math.ceil(n)); if (n < 1000) return '' + n; const [d, s] = n < 1e6 ? [1e3, 'к'] : n < 1e9 ? [1e6, 'м'] : [1e9, 'г'], v = n / d; return (v < 10 ? v.toFixed(1).replace('.0', '') : '' + Math.floor(v)).replace('.', ',') + s; };
export const spaced = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, ' ');

export class Glass {
  constructor(at, bgs) {
    this.W = VW; this.V = FY + 41; this.LN = LAST * CELL; this.PY = FY; this.tips = []; this.says = []; this.bolts = []; this.waves = []; this.gusts = []; this.list = []; this.zm = 1; this.zx = VW / 2; this.zy = 300; this.chordA = 0; this.bornT = 9; this.ringC = this.mkRing(); this.at = at; this.bgs = bgs; this.world = 0; this.t = 0; this.bits = []; this.free = []; this.rings = []; this.flash = []; this.pops = []; this.beams = []; this.rail = []; this.sh = 0; this.scoreS = 0; this.fillS = 0; this.dang = 0; this.seed = rng(7);
    this.q = 1; this.nb = 0; this.cap = 170; this.fr = 0; this.turn = 0; this.left = 0; this.layT = 9; this.cells = new Map(); this.pool = new Map(); this.bk = new Map(); this.darts = new Map(); this.lum = []; this.nest = []; this.sl = {}; this.cr = [0, 0, VW, this.V];
    this.gl = HC.map(c => glow(c, 64)); this.gh = HEATS.map(c => glow(c, 48)); this.white = glow('#ffffff', 48); this.core = (h, H) => this.mkOrb(HEATS[h], H); this.orb = HEATS.map((c, h) => this.core(h, 48)); this.pt = HC.map((c, j) => this.mkPart(this.gl[j]));
  }
  mkOrb(c, H = 48) { const s = 96, o = cv(s, s), g = o.getContext('2d'), m = s / 2; let q = g.createRadialGradient(m, m, 0, m, m, H); q.addColorStop(0, c + 'cc'); q.addColorStop(Math.min(.6, 14.4 / H), c + (H < 40 ? '90' : '55')); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, s, s); q = g.createRadialGradient(m - 4, m - 5, 1, m, m, 19); q.addColorStop(0, '#ffffff'); q.addColorStop(.72, '#ffffff'); q.addColorStop(1, c); g.fillStyle = q; g.beginPath(); g.arc(m, m, 18, 0, TAU); g.fill(); return o; }
  mkRing() { const o = cv(112, 112), g = o.getContext('2d'); g.scale(2, 2); g.lineCap = 'round'; for (const [w, c] of [[6, 'rgba(255,255,255,.16)'], [2.4, 'rgba(255,255,255,.95)']]) { g.lineWidth = w; g.strokeStyle = c; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(28, 28, 21, i * TAU / 9, i * TAU / 9 + .38); g.stroke(); } } return o; }
  mkPart(im) { const o = cv(48, 48), g = o.getContext('2d'); g.globalCompositeOperation = 'lighter'; g.drawImage(im, 0, 0, 48, 48); g.drawImage(this.white, 12, 12, 24, 24); return o; }                  // искорка: цвет и белое ядро сразу
  reset() { this.tips.length = this.says.length = this.bolts.length = this.waves.length = this.gusts.length = this.lum.length = 0; this.zm = 1; this.wellA = 0; this.lx = null; this.nightA = 0; this.bits.length = this.rings.length = this.flash.length = this.pops.length = this.beams.length = this.rail.length = 0; this.sh = 0; this.scoreS = 0; this.fillS = 0; this.sl = {}; this.layT = 9; for (const c of this.cells.values()) this.drop(c); this.cells.clear(); }
  setWorld(i, soft) { i %= 8; if (this.world === i) return; this.old = soft ? this.stat : null; this.oldA = 1; this.world = i; this.stat = null; }

  layout(w, h, safe, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.safe = safe; const L = this.land = w > h * 1.02;
    if (L) { const s = this.s = Math.min((h - safe.top - safe.bottom - 12) / this.V, w * .46 / this.W); this.fx0 = (w - this.W * s) / 2; this.fy0 = safe.top + (h - safe.top - safe.bottom - this.V * s) / 2; }
    else { const top = safe.top + 84, bot = safe.bottom + 78, s = this.s = Math.min((w - 12) / this.W, (h - top - bot) / this.V); this.fx0 = (w - this.W * s) / 2; this.fy0 = top + (h - top - bot - this.V * s) * .5; }
    this.settle();
  }
  // смена ступени качества меняет только чёткость: готовые картинки остаются, пока разница мала
  settle() {
    const { w, h, s, fx0, fy0 } = this, key = [w, h, s, fx0, fy0].join(), k = Math.max(2, s * this.dpr), far = !this.dk || Math.abs(Math.log(k / this.dk)) > .32; if (key !== this.lkey) { this.lkey = key; this.stat = this.old = this.lay = this.frm = null; this.lk = Math.min(1, 1300 / w); this.bk.clear(); } else if (!far) return;
    if (far || this.ds !== s) { this.ds = s; this.dk = k; this.frm = null; this.bk.clear(); this.darts.clear(); this.cells.clear(); this.pool.clear(); this.digits(); }
  }
  toWorld(x, y) { return [(x - this.fx0) / this.s, (y - this.fy0) / this.s]; }
  toScreen(x, y) { return [this.fx0 + x * this.s, this.fy0 + y * this.s]; }
  digits() {   // цифры заранее для каждого цвета: текст в кадре слишком дорогой
    const k = this.dk, set = '0123456789,кмг', c = cv(set.length * 18 * k, 26 * k * 10), g = c.getContext('2d'); g.scale(k, k); g.font = `900 19px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; this.dw = {};
    for (let j = 0; j < 10; j++) [...set].forEach((ch, i) => { const x = i * 18 + 9, y = j * 26 + 13; g.strokeStyle = HD[j] + 'd0'; g.lineWidth = 4.6; g.strokeText(ch, x, y + .8); g.fillStyle = '#fff'; g.fillText(ch, x, y); this.dw[ch] = [i, g.measureText(ch).width]; }); this.dg = c;
  }
  num(g, n, j, x, y, z = 1, mw = 42) { const s = short(n), k = this.dk; let w = 0; for (const c of s) w += this.dw[c][1]; if (w * z > mw) z = mw / w; let p = x - w * z / 2; for (const c of s) { const [i, cw] = this.dw[c]; g.drawImage(this.dg, i * 18 * k, j * 26 * k, 18 * k, 26 * k, p + cw * z / 2 - 9 * z, y - 13 * z, 18 * z, 26 * z); p += cw * z; } }

  /* ---------- готовые картинки ---------- */
  // картинка по имени: рисуется заново только когда сменился ключ. x, y, w, h в единицах поля (k=dk) или экрана (k=dpr)
  pic(id, key, x, y, w, h, fn, k = this.dk) {
    let p = this.bk.get(id); if (p && p.key === key) return p; if (!p || p.w !== w || p.h !== h || p.k !== k) { const c = cv(w * k, h * k); p = { c, g: c.getContext('2d'), w, h, k }; this.bk.set(id, p); }
    const G = p.g; p.x = x; p.y = y; p.key = key; G.setTransform(k, 0, 0, k, -x * k, -y * k); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.clearRect(x, y, w, h); fn(G); return p;
  }
  stamp(g, p, x, y, z = 1, zy = z) { g.drawImage(p.c, x + p.x * z, y + p.y * zy, p.w * z, p.h * zy); }
  // счётчик меняется на глазах, но не чаще десяти раз в секунду
  slow(id, v, wait = .1) { const e = this.sl[id] || (this.sl[id] = { v, t: -9 }); if (e.v !== v && Math.abs(this.t - e.t) >= wait) { e.v = v; e.t = this.t; } return e.v; }
  // пятно света, обрезанное по полю без clip
  spot(g, im, x, y, rx, ry = rx) {
    const [L, T, R, B] = this.cr, W = im.width, H = im.height, kx = W / (rx * 2), ky = H / (ry * 2); let x0 = x - rx, x1 = x + rx, y0 = y - ry, y1 = y + ry, u = 0, v = 0, uw = W, vh = H; if (x0 < L) { u = (L - x0) * kx; uw -= u; x0 = L; } if (x1 > R) { uw -= (x1 - R) * kx; x1 = R; } if (y0 < T) { v = (T - y0) * ky; vh -= v; y0 = T; } if (y1 > B) { vh -= (y1 - B) * ky; y1 = B; }
    if (x1 - x0 > .5 && y1 - y0 > .5) g.drawImage(im, u, v, uw, vh, x0, y0, x1 - x0, y1 - y0);
  }
  // искра с хвостом и ореолом одной картинкой, нос вправо. hue: цвет хвоста радуги
  dart(tier, h, hue = -1) {
    const id = tier * 100 + h * 12 + hue + 1; let d = this.darts.get(id); if (d) return d; const [T0, H] = DART[tier], T = T0 * (1 + h * .25), k = Math.max(2, this.dk), c = cv((T + H) * k, H * 2 * k), g = c.getContext('2d'), im = hue >= 0 ? this.gl[hue] : this.gh[h]; g.scale(k, k);
    g.globalAlpha = .7; g.drawImage(im, 0, 0, im.width / 2, im.height, 0, H - 8.75, T, 17.5); g.globalAlpha = 1; g.translate(T, H); if (this.upright) g.rotate(Math.PI / 2); g.drawImage(this.core(h, H / 17.85 * 48), -17.85, -17.85, 35.7, 35.7); this.darts.set(id, d = { c, T, H }); return d;
  }
  // холст колбы: берём из запаса, возвращаем, когда колба лопнула
  take(k, w, h) { const id = Math.ceil(w * k) + 'x' + Math.ceil(h * k), l = this.pool.get(id); if (l?.length) { const c = l.pop(); c.key = ''; return c; } const c = cv(w * k, h * k); return { c, g: c.getContext('2d'), id, key: '', f: 0 }; }
  drop(c) { let l = this.pool.get(c.id); if (!l) this.pool.set(c.id, l = []); if (l.length < 40) l.push(c); }
  // колба целиком одной картинкой. Перерисовывается, только когда в ней что-то сменилось, и не больше left штук за кадр. box: половина ширины и верх, низ
  cell(id, key, z, cap, paint) {
    let c = this.cells.get(id); const k = this.dk * z, X = cap ? 30 : 28, Y = cap ? 31.8 : 28.6; if (!c || c.k !== k || c.X !== X) { if (c) this.drop(c); c = this.take(k, X * 2, Y * 2); c.k = k; c.X = X; c.Y = Y; this.cells.set(id, c); }
    c.f = this.fr; if (c.key !== key && (!c.key || this.left > 0)) { if (c.key) { this.left--; this.last = id; } const G = c.g; G.setTransform(k, 0, 0, k, X * k, Y * k); G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; G.clearRect(-X, -Y, X * 2, Y * 2); paint(G); G.globalAlpha = 1; c.key = key; } return c;
  }
  sweep(n) { this.fr++; if (this.cells.size > n + 10) for (const [id, c] of this.cells) if (c.f < this.fr - 2) { this.cells.delete(id); this.drop(c); } }

  /* ---------- подложка ---------- */
  static_(home) {
    const { w, h, s, fx0, fy0 } = this, k = this.lk, c = cv(w * k, h * k), g = c.getContext('2d'), im = this.bgs[this.world] || this.bgs[0], L = LOOKS[this.world]; g.scale(k, k); g.imageSmoothingQuality = 'high'; g.fillStyle = L.d; g.fillRect(0, 0, w, h);
    if (im) { const k = Math.max(w / im.width, h / im.height) * 1.02, iw = im.width * k, ih = im.height * k; g.drawImage(im, (w - iw) / 2, (h - ih) * .7, iw, ih); }
    if (!home) {
      const x = fx0, y = fy0, fw = this.W * s, fh = this.V * s, r = 22 * s; g.beginPath(); g.roundRect(x, y, fw, fh, r); let q = g.createLinearGradient(0, y, 0, y + fh); q.addColorStop(0, 'rgba(6,4,28,.50)'); q.addColorStop(.7, 'rgba(6,4,28,.42)'); q.addColorStop(1, 'rgba(6,4,28,.20)'); g.fillStyle = q; g.fill(); if (this.shade) { g.fillStyle = this.shade; g.fill(); }
      g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.055)'; for (let i = 0; i <= 7; i++) for (let j = 1; j < 11; j++) { g.beginPath(); g.arc(x + (4 + i * CELL) * s, y + j * CELL * s, 1.1, 0, TAU); g.fill(); } g.restore();
    }
    return c;
  }
  // рамка поля в полной чёткости: четыре узкие полосы поверх мягкой подложки
  edge(g) {
    const { s, fx0, fy0 } = this, fw = this.W * s, fh = this.V * s, m = 2; if (!this.frm || this.frmW !== this.world) {
      const L = LOOKS[this.world], k = this.dpr, r = 22 * s, c = this.frm = cv((fw + m * 2) * k, (fh + m * 2) * k), G = c.getContext('2d'); this.frmW = this.world; this.frmK = k; G.scale(k, k); G.translate(m, m); const q = G.createLinearGradient(0, 0, 0, fh); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(.25, 'rgba(255,255,255,.14)'); q.addColorStop(.8, L.a + '55'); q.addColorStop(1, L.b + 'cc'); G.strokeStyle = q; G.lineWidth = 1.6; G.beginPath(); G.roundRect(.8, .8, fw - 1.6, fh - 1.6, r); G.stroke(); G.strokeStyle = 'rgba(255,255,255,.07)'; G.lineWidth = 5; G.beginPath(); G.roundRect(4, 4, fw - 8, fh - 8, r - 3); G.stroke(); if (this.shade) { G.strokeStyle = 'rgba(255,255,255,.24)'; G.lineWidth = 1.6; G.beginPath(); G.roundRect(0, 0, fw, fh, r); G.stroke(); }
    }
    const k = this.frmK, W = fw + m * 2, H = fh + m * 2, a = 20 * s + 3, b = 9, put = (x, y, w, h) => g.drawImage(this.frm, x * k, y * k, w * k, h * k, fx0 - m + x, fy0 - m + y, w, h); put(0, 0, W, a); put(0, H - a, W, a); put(0, a, b, H - a * 2); put(W - b, a, b, H - a * 2);
  }
  // небо живёт: светлые пятна ползут по складкам. Небо, стекло поля и ореолы лежат в холсте половинной чёткости, он обновляется 15 раз в секунду и ложится на экран один раз
  sky(g, home, dt, live, more) {
    const { w, h, q } = this, L = LOOKS[this.world], t = this.t; if (!this.stat || this.statH !== !!home) { this.stat = this.static_(home); this.statH = !!home; this.layT = 9; } if (!this.lay) { this.lay = cv(w * this.lk, h * this.lk); this.lg = this.lay.getContext('2d', { alpha: false }); this.layT = 9; } if (this.old && this.oldA > 0) { this.oldA -= dt * (this.oldR || .7); live = 1; }
    if ((this.layT += dt) >= (q > .7 ? .064 : q > .5 ? .1 : .16) || live) {
      this.layT = 0; if (!this.spA || this.spW !== this.world) { this.spA = glow(L.a, 64); this.spB = glow(L.b, 64); this.spW = this.world; } const G = this.lg, k = this.lk; G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'source-over'; G.globalAlpha = 1; G.drawImage(this.stat, 0, 0); if (this.old) { if (this.oldA > .02) { G.globalAlpha = this.oldA; G.drawImage(this.old, 0, 0, this.lay.width, this.lay.height); } else this.old = null; } G.setTransform(k, 0, 0, k, 0, 0); G.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) { const x = w * (.5 + .55 * Math.sin(t * (.05 + i * .013) + i * 2.1)), y = h * (.45 + i * .13) + 30 * Math.sin(t * .11 + i), r = w * (.34 + .1 * Math.sin(t * .2 + i * 3)); G.globalAlpha = .13; G.drawImage(i & 1 ? this.spA : this.spB, x - r, y - r * .5, r * 2, r); } more?.(G);
    }
    g.drawImage(this.lay, 0, 0, w, h);
  }
  // свет вокруг колб и предметов: рисуется в подложку, поэтому на экране почти ничего не стоит
  halos(G, S) {
    const k = this.lk * this.s, z = this.zm > 1.002 ? this.zm : 1, sh = this.shift, t = this.t; G.setTransform(k * z, 0, 0, k * z, this.lk * this.fx0 + k * this.zx * (1 - z), this.lk * this.fy0 + k * this.zy * (1 - z));
    if (this.dang > .02) { const p = this.dang * (.65 + .35 * Math.sin(t * 7)), L = this.LN; if (!this.red) this.red = glow('#ff2a4a', 64); G.globalAlpha = Math.min(1, p * .9); this.spot(G, this.red, this.W / 2, L + 30, this.W / 2 + 140, 150); G.globalAlpha = Math.min(1, p * .8); this.spot(G, this.red, 0, L - 40, 60, 210); this.spot(G, this.red, this.W, L - 40, 60, 210); } this.halosOf(G, S, t, sh);
  }
  halosOf(G, S, t, sh) {
    for (const p of S.things || []) { const x = this.bx(p), y = p.y + sh; if (p.k === 'portal') { G.globalAlpha = p.pair ? .55 : .19; const r = 40 + 4 * Math.sin(t * 3); this.spot(G, this.gl[[0, 6, 3][p.a] ?? 0], x, y, r); } else if (p.k === 'lens') { G.globalAlpha = .28; this.spot(G, this.gl[7], x, y, 112 + 6 * Math.sin(t * 2)); } else if (p.k === 'prism') { G.globalAlpha = .5; this.spot(G, this.white, x, y, 44); } }
    for (const p of S.picks || []) { if (p.used === 2) continue; G.globalAlpha = .34 * (p.used ? .55 : 1); this.spot(G, this.pickIm(p), this.bx(p), p.y + sh, 30); }
    for (const b of S.blocks) { if (b.dead || b.k === 'iron') continue; const f = b.max ? clamp(b.hp / b.max) : 1, u = b._h || 0; if (b.boss) { const dark = b.act && (b.k === 'twins' || b.k === 'heart'); G.globalAlpha = dark ? .12 : .34; this.spot(G, this.gl[bossHue(b)], this.bx(b), b.y + sh, b.w * CELL * .95); continue; } if (b.hue < 0) continue; G.globalAlpha = Math.min(1, (.20 + .16 * f + u * .36) * (b.k === 'ghost' && b.act ? .4 : 1)); this.spot(G, this.gl[b.hue], this.bx(b), b.y + 4 + sh, 52 * (b.sz || 1) * (1 + u * .3)); }
  }

  /* ---------- события ---------- */
  // частиц не больше cap: лишняя искорка не рождается, осколок вытесняет искорку
  add(o) { const B = this.bits; if (B.length >= this.cap) { if (o.k === 1) return; const i = B.findIndex(p => p.k === 1); if (i >= 0) { this.free.push(B[i]); B[i] = B[B.length - 1]; B.pop(); } else if (B.length >= this.cap * 1.3) return; } const p = this.free.pop() || {}; Object.assign(p, { vx: 0, vy: 0, g: 0, r: 0, vr: 0, t: 0, z: 1, k: 0, to: 0 }, o); B.push(p); }
  // частые попадания в одну колбу складываются: вспышка есть всегда, искорки не чаще положенного
  hit(b, x, y, heat = 0) { b._f = 1; b._sq = 1; const j = b.hue, n = this.nb; if (this.t - (b._ht ?? -1) < (n > 160 ? .16 : n > 80 ? .09 : .02) / Math.max(.4, this.q)) return; b._ht = this.t; for (let i = n > 160 ? 1 : 0; i < 2 + heat; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 170; this.add({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .28 + Math.random() * .2, z: 5 + Math.random() * 6, j }); } }
  die(b, score, n = 1) {
    const q = b.sz || 1, j = b.hue, R = Math.random, m = Math.round(11 * q * (this.q < .5 ? .5 : this.bits.length > this.cap * .8 ? .6 : 1)); this.rings.push({ x: b.x, y: b.y, r: 20 * q, R: 62 * q, t: 0, life: .42, j }); this.flash.push({ x: b.x, y: b.y, t: 0, j, z: q }); for (let i = 0; i < m; i++) { const a = R() * TAU, v = 90 + R() * 260; this.add({ k: 0, f: i % 3, x: b.x + (R() - .5) * 30 * q, y: b.y + (R() - .5) * 30 * q, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 760, r: R() * 6, vr: (R() - .5) * 14, life: .7 + R() * .5, z: .5 + R() * .7, j }); }
    for (let i = this.q < .5 ? 3 : 0; i < 5; i++) { const a = R() * TAU; this.add({ k: 2, x: b.x, y: b.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, life: .75 + R() * .3, z: 8, j, to: 1 }); } if (score) this.pops.push({ x: b.x, y: b.y, s: '+' + score, t: 0, z: Math.min(34, 16 + n * 1.1), n });
  }
  spark(x, y, j, n = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 70 + Math.random() * 180; this.add({ k: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .3 + Math.random() * .25, z: 7 + Math.random() * 6, j }); } }
  fly(x, y, n) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU; this.add({ k: 2, x, y, vx: Math.cos(a) * 120, vy: Math.sin(a) * 120, life: .6 + Math.random() * .25, z: 8, j: 3, to: 2 }); } }
  word(x, y, s, c, z = 18) { this.pops.push({ x, y, s, t: 0, z, n: 0, c }); }
  bolt(x, y, x2, y2) { if (this.bolts.length > 9) this.bolts.shift(); const p = [x, y], n = Math.max(2, Math.round(Math.hypot(x2 - x, y2 - y) / 22)); for (let i = 1; i < n; i++) p.push(lerp(x, x2, i / n) + (Math.random() - .5) * 16, lerp(y, y2, i / n) + (Math.random() - .5) * 16); p.push(x2, y2); this.bolts.push({ p, t: 0 }); }
  wave(x, y, j) { if (this.waves.length > 1) this.waves.shift(); this.waves.push({ x, y, j, t: 0 }); }
  gust(dx, dy) { if (this.gusts.length > 1) this.gusts.shift(); this.gusts.push({ dx, dy, t: 0 }); }
  confetti() { for (let i = 0; i < 46; i++) this.add({ k: 0, f: i % 3, x: Math.random() * this.W, y: -10 - Math.random() * 60, vx: (Math.random() - .5) * 120, vy: 60 + Math.random() * 160, g: 330, r: Math.random() * 6, vr: (Math.random() - .5) * 12, life: 1.3 + Math.random() * .8, z: .5 + Math.random() * .6, j: Math.floor(Math.random() * 10) }); }
  // удар о стену: соседние удары подпитывают уже горящую полоску
  wall(x, y, heat = 0) { const v = x < 12 || x > this.W - 12; for (const r of this.rail) if (r.v === v && Math.abs(r.x - x) < 34 && Math.abs(r.y - y) < 34) { r.n = Math.min(3, r.n + .5); r.t = Math.min(r.t, .12); r.h = Math.max(r.h, heat); return; } this.rail.push({ x, y, v, t: 0, h: heat, n: 1 }); if (this.rail.length > 4 + 10 * this.q) this.rail.shift(); }
  beam(x, y, dir, j = 0) { if (this.beams.length > 6) this.beams.shift(); this.beams.push({ x, y, d: dir, t: 0, j }); }
  shake(v) { this.sh = Math.max(this.sh, v); }

  /* ---------- кадр боя ---------- */
  // порядок: подложка, колбы, первый проход света, искры и осколки, второй проход света, надписи
  draw(g, S, dt, o = {}) {
    this.t += dt; this.bornT += dt; const { s, fx0, fy0, W, V } = this, L = S.last ? S.balls[0] : null; this.nb = S.balls.length; this.cap = Math.max(16, clamp(190 - this.nb * .6, 60, 170) * this.q); this.lum.length = this.nest.length = 0; this.sh = damp(this.sh, 0, 9, dt); this.shift = S.off || 0; this.slide = S.off0 ? S.off / S.off0 : 0; this.zm = damp(this.zm, L ? 1.09 : 1, 5, dt); if (L) { this.zx = damp(this.zx, L.x, 5, dt); this.zy = damp(this.zy, L.y, 5, dt); }
    const z = this.zm > 1.002 ? this.zm : 1; this.cr = [this.zx * (1 - 1 / z), this.zy * (1 - 1 / z), this.zx + (W - this.zx) / z, this.zy + (V - this.zy) / z]; this.dang = damp(this.dang, [0, .55, 1, 1.2][S.danger || 0], 5, dt); this.sky(g, 0, dt, this.shift || z > 1 && Math.abs(z - (this.zo || 1)) > .001, G => { this.zo = z; this.halos(G, S); }); this.edge(g);
    g.save(); g.translate(fx0 + (Math.random() - .5) * this.sh, fy0 + (Math.random() - .5) * this.sh); g.scale(s, s); if (z > 1) { g.save(); g.beginPath(); g.roundRect(0, 0, W, V, 22); g.clip(); g.translate(this.zx, this.zy); g.scale(z, z); g.translate(-this.zx, -this.zy); }                   // обрезка только пока камера у последней искры
    this.lineDraw(g, S, dt); this.items(g, S, dt); this.blocks(g, S, dt); this.darkness(g, S, dt, o); if (o.trace && S.phase === 'aim') this.aim(g, o.trace); if (o.arm) this.armed(g, S, o.arm); this.well(g, S, dt); this.fxBack(g, dt); this.launcher(g, S, dt, o); this.balls(g, S, dt); this.fxFront(g, dt, o); if (o.hand) this.finger(g, o.hand); if (o.fine && o.trace) this.loupe(g, S, o.trace); if (z > 1) g.restore();
    this.popsDraw(g, dt); this.meters(g, S, dt, o); this.saysDraw(g, dt); g.restore(); if (!o.demo) this.hud(g, S, dt, o);
  }
  // место блока на экране: ряды едут вниз, конвейер вбок
  bx(b) { return b.sl ? b.x + (b.wrap ? -Math.sign(b.sl) * CELL : b.sl) * this.slide : b.x; }
  pop(b) { const t = (this.bornT - (b.y * .0011 + b.x * .0004)) * 4.2; return t >= 1.2 ? 1 : t <= 0 ? 0 : t < .7 ? t / .7 * 1.12 : 1.12 - (t - .7) * .24; }
  // cut и end: верх и низ видимой части, чтобы тёмная и светлая половины колбы не закрашивали одно место дважды
  sprite(g, n, x, y, z = 1, cut = 0, zy = z, end = 1e9) { const A = this.at.glass, r = A.s[n]?.[0]; if (!r) return; const k = A.k, c = cut / k, h = Math.min(r[3], end / k) - c; if (h <= 0) return; g.drawImage(A.img, r[0], r[1] + c, r[2], h, x + r[4] * k * z, y + (r[5] * k + cut) * zy, r[2] * k * z, h * k * zy); }
  // уровень света в колбе: тёмный верх, светлый низ, блик на поверхности
  fluid(G, n, lv, men) { const r = this.at.glass.s[n + 'l'][0], top = r[5] * this.at.glass.k, cut = clamp(lv - top, 0, 60); if (cut > 2) this.sprite(G, n + 'd', 0, 0, 1, 0, 1, cut + .6); this.sprite(G, n + 'l', 0, 0, 1, cut > 2 ? cut : 0); if (men > 0) { const a = G.globalAlpha; G.globalAlpha = .85 * a; G.fillStyle = '#fff'; G.beginPath(); G.ellipse(0, lv, men, 1.5, 0, 0, TAU); G.fill(); G.globalAlpha = a; } }
  // вспышка попадания: в очередь первого прохода света. Колба под градом ударов светится сама, это уже в её картинке
  spark1(b, n, x, y, z, zy) { const r = this.at.glass.s[n]?.[0]; if (r) { const k = this.at.glass.k; this.lum.push([this.at.glass.img, r[0], r[1], r[2], r[3], x + r[4] * k * z, y + r[5] * k * zy, r[2] * k * z, r[3] * k * zy, b._f * .5, 1]); } }
  // общий счёт для колбы: вспышка, сжатие, уровень, накопленный жар
  pulse(b, dt, f) { if (b._f >= .8 && !b._w) { b._h = Math.min(1, (b._h || 0) + .34); b._w = 1; } else if (b._f < .8) b._w = 0; b._f = Math.max(0, (b._f || 0) - dt * 9); b._h = Math.max(0, (b._h || 0) - dt * 1.7); b._sq = Math.max(0, (b._sq || 0) - dt * 7); b._l = b._l == null ? f : damp(b._l, f, 14, dt); }
  budget(n) { this.left = Math.max(2, Math.round((n > 160 ? 4 : n > 40 ? 6 : 18) * this.q)); this.last = null; }
  blocks(g, S, dt) {
    const A = this.at.glass, l = this.list, sh = this.shift, intro = this.bornT < 1.4, n = this.nb, calm = n < 40 && this.q > .7, out = 1 - (this.outA || 0); l.length = 0; for (const b of S.blocks) if (!b.dead) l.push(b); this.sweep(l.length); this.budget(n); const m = l.length, off = this.turn % (m || 1); let seen = 0;
    for (let i = 0; i < m; i++) {
      const b = l[(i + off) % m], f = clamp(b.hp / b.max) * out; this.pulse(b, dt, f); const p = intro ? this.pop(b) : 1; if (p <= 0) continue; const sq = Math.sin(b._sq * 3.14) * .05, x = this.bx(b), y = b.y + sh, z = p * (1 - sq), zy = p * (1 + sq * .6), sz = b.sz || 1;
      if (b.boss) { this.boss(g, S, b, x, y, z * sz, zy * sz); continue; } const tri = b.k === 'tri', n0 = b.k === 'lamp' ? 'lamp' + (b.act ? 1 : 0) : b.k, gh = b.k === 'ghost', sp = b.k !== 'cube' && !tri && b.k !== 'lid' && !gh && !(b.k === 'lock' && !b.act) && A.s[n0] ? n0 : '', nm = tri ? `t${b.hue}${TRI[b.o]}` : 'b' + b.hue; if (gh) b._g = damp(b._g ?? 1, b.act ? .2 : .72, 8, dt);
      const a = gh ? Math.round(b._g * 16) / 16 : 1, full = b._l >= .985, lv = full ? -28 : Math.round((lerp(21, -27, Math.pow(b._l, .8)) + (calm ? Math.sin(this.t * 2.6 + b.x * .05) * .7 : 0)) * 4) / 4, hot = b.k === 'iron' ? 0 : Math.round(b._h * 3) / 3, bare = b.hp <= 0 || b.g && b.g !== b.id || b.k === 'iron' || b.k === 'lamp' || b.k === 'vase' || b.k === 'lock' && b.act, t = bare ? '' : short(b.hp), ph = gh ? Math.floor(this.t * 9) % 10 : 0;
      const c = this.cell(b.id, `${sp || nm}|${sp ? 0 : lv}|${t}|${a}|${ph}|${hot}|${b.side}|${b.ice ? 1 : 0}`, sz, b.side >= 0 || b.ice, G => {
        G.globalAlpha = a; if (sp) this.sprite(G, sp, 0, 0); else this.fluid(G, nm, lv, tri || full ? 0 : 19.5); if (gh) { G.globalAlpha = .8; G.strokeStyle = HC[b.hue]; G.lineWidth = 1.6; G.setLineDash([4, 6]); G.lineDashOffset = ph; G.beginPath(); G.roundRect(-24, -24, 48, 48, 12); G.stroke(); G.setLineDash([]); } G.globalAlpha = 1;
        if (b.side >= 0) this.sprite(G, 'cap' + CAP[b.side], 0, 0); if (b.ice || hot) { G.globalCompositeOperation = 'lighter'; if (b.ice) { G.globalAlpha = .5; G.drawImage(this.gl[0], -34, -34, 68, 68); } if (hot) { G.globalAlpha = hot * .5 * a; this.sprite(G, sp || nm + 'l', 0, 0); } G.globalAlpha = 1; G.globalCompositeOperation = 'source-over'; }
        if (t) { const low = sp && b.k !== 'lock'; this.num(G, b.hp, b.hue, (tri ? (b.o === 1 || b.o === 2 ? 9 : -9) : 0) / sz, 3 + ((low ? 15 : 0) + (tri ? (b.o < 2 ? 8 : -9) : 0)) / sz, tri ? .78 : low ? .74 : 1.06, (tri ? 29 : 42) / sz); }
      }); if (this.last === b.id) seen = i + 1;
      const w = c.X * z * sz, h = c.Y * zy * sz; g.drawImage(c.c, x - w, y - h, w * 2, h * 2); if (b._f > .12 && !hot && b.k !== 'iron') this.spark1(b, sp || nm + 'l', x, y, z * sz, zy * sz);
    }
    this.turn = off + seen; this.joints(g, l, sh);
  }
  // склейки: светящаяся перемычка между клетками
  joints(g, l, sh) { for (const b of l) if (b.g && b.mates) for (const m of b.mates) { if (m.dead) continue; const h = m.r === b.r && m.c === b.c + 1, v = m.c === b.c && m.r === b.r + 1; if (!h && !v) continue; const w = h ? 9 : 17, e = h ? 17 : 9, p = this.pic('j' + b.hue + (h ? 'h' : 'v'), 1, -w - 1, -e - 3, w * 2 + 2, e * 2 + 4, G => { G.fillStyle = HC[b.hue]; G.beginPath(); G.roundRect(-w, -e, w * 2, e * 2, 7); G.fill(); G.fillStyle = 'rgba(255,255,255,.82)'; G.beginPath(); G.roundRect(-(h ? 9 : 11), -(h ? 11 : 9), (h ? 9 : 11) * 2, 4.5, 2.2); G.fill(); G.fillStyle = 'rgba(255,255,255,.28)'; G.beginPath(); G.roundRect(-w + 2, -e + 2, w * 2 - 4, e * 2 - 4, 5); G.fill(); }); this.stamp(g, p, this.bx(b) + (h ? 28 : 0), b.y + sh + (v ? 28 : 0)); } }
  boss(g, S, b, x, y, z, zy) {
    const A = this.at.gboss, k = 'B_' + (b.k === 'twins' && b.c > 3 ? 'twinb' : b.k), r = A.s[k + 'l']?.[0]; if (!r) return; const kk = A.k * b.w / 2, a0 = g.globalAlpha, H = b.w * CELL / 2, lv = lerp(H - 9, -H + 3, Math.pow(b._l, .85)), dark = b.act && (b.k === 'twins' || b.k === 'heart'), c = clamp(lv / kk - r[5], 0, r[3]), put = (n, u, e) => { const q = A.s[n][0]; if (e > u) g.drawImage(A.img, q[0], q[1] + u, q[2], e - u, x + q[4] * kk * z, y + (q[5] + u) * kk * zy, q[2] * kk * z, (e - u) * kk * zy); };
    put(k + 'd', 0, dark ? r[3] : Math.min(r[3], c + 1)); if (dark) g.globalAlpha = a0 * .35; put(k + 'l', c, r[3]); g.globalAlpha = a0; if (b._l < .985) { g.globalAlpha = .8 * a0; g.drawImage(disc('#ffffff'), x - H * .84, y + lv - 2.2, H * 1.68, 4.4); g.globalAlpha = a0; } if (b._f > .05) this.lum.push([A.img, r[0], r[1], r[2], r[3], x + r[4] * kk * z, y + r[5] * kk * zy, r[2] * kk * z, r[3] * kk * zy, b._f * .4, 0]); if (b.side >= 0) this.sprite(g, 'cap' + CAP[b.side], x, y, z * b.w, 0, zy * b.w); this.num(g, b.hp, bossHue(b), x, y + H * .66, 1.35);
  }
  pickIm(p) { return p.k === 'plus' ? this.gh[1] : this.gl[{ row: 0, col: 6, cross: 7, fan: 3, split: 0, dbl: 3, coin: 3 }[p.k] ?? 0]; }
  // кольца и предметы поля. Свечение вокруг них уже в подложке
  items(g, S, dt) {
    const sh = this.shift, t = this.t, A = this.at.glass, intro = this.bornT < 1.4; for (const p of S.things || []) { const x = this.bx(p), y = p.y + sh; if (p.k === 'portal') { g.globalAlpha = p.pair ? 1 : .35; A.draw(g, 'portal' + p.a, 0, x, y, .92, .92, t * 1.7); g.globalAlpha = 1; }
      else if (p.k === 'spin') { p._a = p._a == null ? p.a : damp(p._a, p.a, 18, dt); A.draw(g, 'spin', 0, x, y, .95, .95, p._a + Math.PI / 2); } else if (p.k === 'lens') { for (let i = 0; i < 3; i++) { const u = 1 - (t * .45 + i / 3) % 1; g.globalAlpha = (1 - u) * .3; if (g.globalAlpha > .03) ringAt(g, x, y, 22 + u * 92, 2, '#be82ff'); } g.globalAlpha = 1; A.draw(g, 'lens', 0, x, y, 1, 1, t * .8); }
      else if (p.k === 'web') { g.globalAlpha = 1 - .55 * p.n / Math.max(1, p.max); A.draw(g, 'web', 0, x, y, 1.02 + Math.sin(t * 2) * .02); g.globalAlpha = 1; } else if (p.k === 'prism') A.draw(g, 'prism', 0, x, y + Math.sin(t * 3) * 1.5, 1.1); }
    for (const p of S.picks || []) { if (p.used === 2) continue; const q = intro ? this.pop(p) : 1; if (q <= 0) continue; const x = this.bx(p), y = p.y + sh, z = (1 + .05 * Math.sin(t * 3.4 + p.x)) * q; p._t = Math.max(0, (p._t || 0) - dt * 5); if (p._t > .05) { const im = this.pickIm(p); this.lum.push([im, 0, 0, im.width, im.height, x - 30, y - 30, 60, 60, p._t * .5, 0]); } g.globalAlpha = p.used ? .55 : 1; blit(g, this.ringC, 0, 0, 112, 112, -28, -28, 56, 56, x, y, t * (p.k === 'plus' ? .7 : -.9) + p.x, z); A.draw(g, 'p_' + p.k, 0, x, y, .98 * z * (1 + p._t * .25)); g.globalAlpha = 1; }
  }
  // ночь: темнота, в которой искры и вспышки вырезают свет. Холст втрое мельче поля, прорезей не больше сорока
  darkness(g, S, dt, o) {
    this.nightA = damp(this.nightA || 0, S.night > 0 ? 1 : 0, 2.6, dt); if (this.nightA < .01) return; const d = 3, w = Math.ceil(this.W / d), h = Math.ceil(this.V / d); if (!this.nc) { this.nc = cv(w, h); this.ng = this.nc.getContext('2d'); this.nb0 = cv(w, h); const G = this.nb0.getContext('2d'); G.fillStyle = 'rgba(4,2,22,.955)'; G.beginPath(); G.roundRect(0, 0, w, h, 22 / d); G.fill(); this.hole = glow('#ffffff', 64); }
    const q = this.ng; q.globalCompositeOperation = 'copy'; q.globalAlpha = 1; q.drawImage(this.nb0, 0, 0); q.globalCompositeOperation = 'destination-out'; const cut = (x, y, r, a) => { q.globalAlpha = Math.min(1, a); q.drawImage(this.hole, (x - r) / d, (y - r) / d, r * 2 / d, r * 2 / d); }, l = S.balls, n = l.length, st = Math.max(1, Math.ceil(n / 40)); for (let i = 0; i < n; i += st) cut(l[i].x, l[i].y, st > 1 ? 86 : 74, n > 60 ? .6 : .9);
    for (const f of this.flash) cut(f.x, f.y, 150 * f.z, 1 - f.t); for (const r of this.rail) cut(r.x, r.y, 60, .6 * (1 - r.t)); let m = 0; for (const b of S.blocks) if (b._f > .05 && m++ < 16) cut(b.x, b.y, 52, b._f * .7); cut(S.x, this.PY, 96, .9); if (o.touch) cut(o.touch[0], o.touch[1], 60, .35); for (const b of this.beams) { q.globalAlpha = Math.max(0, 1 - b.t); if (b.d !== 1) q.fillRect(0, (b.y - 26) / d, w, 52 / d); if (b.d) q.fillRect((b.x - 26) / d, 0, 52 / d, h); } g.globalAlpha = this.nightA; g.drawImage(this.nc, 0, 0, w * d, h * d); g.globalAlpha = 1;
  }
  // колодец: светящаяся спираль, готовая картинка крутится
  well(g, S, dt) { const w = S.well; this.wellA = damp(this.wellA || 0, w ? 1 : 0, 10, dt); if (w) this.wl = [w.x, w.y, w.r]; if (this.wellA < .02 || !this.wl) return; const [x, y, r] = this.wl, R0 = 14 + r * .82 + 3, p = this.pic('well', r, -R0, -R0, R0 * 2, R0 * 2, G => { G.strokeStyle = HC[0]; G.lineCap = 'round'; for (let j = 0; j < 3; j++) { G.lineWidth = 3 - j * .6; G.beginPath(); for (let i = 0; i < 26; i++) { const u = i / 25, R = 14 + u * r * .82, q = j * TAU / 3 + u * 4.4; G.lineTo(Math.cos(q) * R, Math.sin(q) * R); } G.stroke(); } }); this.lum.push([this.gl[8], 0, 0, 128, 128, x - r, y - r, r * 2, r * 2, this.wellA * .5, 0]); this.lum.push([p.c, 0, 0, p.c.width, p.c.height, -R0, -R0, R0 * 2, R0 * 2, this.wellA * .7, 0, x, y, -this.t * 5]); }
  // тень пальца показывает жест
  finger(g, [x, y, a]) { g.globalAlpha = .9 * a; this.at.icons.draw(g, 'm_finger', 0, x + 8, y + 34, 1.15); g.globalAlpha = 1; }
  // точный прицел: увеличенный кружок у цели
  loupe(g, S, tr) { const m = tr.seg.length; if (!m) return; const x = tr.hx ?? tr.seg[m - 3], y = tr.hy ?? tr.seg[m - 2], X = clamp(x + (x > this.W / 2 ? -92 : 92), 52, this.W - 52), Y = clamp(y + 74, 60, this.PY - 90), R = 46, z = 2.1; g.save(); g.fillStyle = 'rgba(8,4,34,.82)'; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.clip(); g.translate(X, Y); g.scale(z, z); g.translate(-x, -y); const l = this.list; this.list = []; const sh = this.shift; for (const b of S.blocks) if (!b.dead && Math.hypot(b.x - x, b.y - y) < 90) { const r = [HC[Math.max(0, b.hue)]]; g.fillStyle = r[0]; g.globalAlpha = .8; g.beginPath(); if (b.k === 'tri') { const c = [[-1, 1], [-1, -1], [1, -1], [1, 1]], o = b.o; for (let i = 0; i < 3; i++) { const q = c[(o + 3 + i) % 4]; g.lineTo(b.x + q[0] * 27, b.y + q[1] * 27); } } else g.roundRect(b.x - b.hx + 1, b.y - b.hy + 1, b.hx * 2 - 2, b.hy * 2 - 2, 8); g.fill(); g.globalAlpha = 1; } this.list = l; this.aim(g, tr); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.stroke(); }
  // умение в руке: показать, куда можно ставить
  armed(g, S, o) { const p = .5 + .5 * Math.sin(this.t * 6); if (o.aim === 'cell') { const c1 = this.pic('sq', 1, 0, 0, CELL - 10, CELL - 10, G => { G.fillStyle = '#fff'; G.beginPath(); G.roundRect(0, 0, CELL - 10, CELL - 10, 12); G.fill(); }); for (let r = 1; r < LAST; r++) for (let c = 0; c < 7; c++) if (!S.grid[r * 7 + c]) { g.globalAlpha = o.c === c && o.r === r ? .5 : .07 + .05 * p; this.stamp(g, c1, c * CELL + 5, r * CELL + 5); } g.globalAlpha = 1; if (o.r >= 0) this.at.glass.draw(g, 'prism', 0, (o.c + .5) * CELL, (o.r + .5) * CELL, 1.1); } else if (o.aim === 'block') { const b = o.r >= 0 && S.grid[o.r * 7 + o.c], box = q => g.roundRect(q.x - q.hx + 2, q.y - q.hy + 2, q.hx * 2 - 4, q.hy * 2 - 4, 13); g.strokeStyle = '#fff'; g.lineWidth = 3; g.globalAlpha = .25 + .2 * p; g.beginPath(); for (const q of S.blocks) if (q !== b) box(q); g.stroke(); g.globalAlpha = 1; if (b) { g.beginPath(); box(b); g.stroke(); } } else if (o.x != null) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; for (const r of [16, 30 + 8 * p]) { g.globalAlpha = r > 20 ? .5 : 1; g.beginPath(); g.arc(o.x, o.y, r, 0, TAU); g.stroke(); } if (o.k === 'stop') { g.globalAlpha = .16; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < S.balls.length; i += Math.ceil(S.balls.length / 60)) { g.moveTo(S.balls[i].x, S.balls[i].y); g.lineTo(o.x, o.y); } g.stroke(); } g.globalAlpha = 1; } }
  // нижняя граница: пунктир картинкой, тревожное зарево лежит в подложке
  lineDraw(g) {
    if (this.dang < .97) { const p = this.pic('dots', 1, 0, -2, this.W, 4, G => { G.strokeStyle = '#fff'; G.lineWidth = 1.5; G.lineCap = 'round'; G.setLineDash([2, 9]); G.beginPath(); G.moveTo(16, 0); G.lineTo(this.W - 16, 0); G.stroke(); G.setLineDash([]); }); g.globalAlpha = .16 * (1 - this.dang); this.stamp(g, p, 0, this.LN); g.globalAlpha = 1; }
    if (this.dang > .02) { g.globalAlpha = Math.min(1, this.dang * (.65 + .35 * Math.sin(this.t * 7))); g.fillStyle = '#ff5a6e'; g.fillRect(14, this.LN - 1.5, this.W - 28, 3); g.globalAlpha = 1; }
  }
  // пунктир прицела бежит вперёд и меняет цвет с накалом: seg = [x0,y0,x1,y1,накал, ...]
  aim(g, tr) {
    const q = tr.seg; let d = (this.t * 46) % 20, n = 0; for (let i = 0; i < q.length; i += 5) { const x0 = q[i], y0 = q[i + 1], x1 = q[i + 2], y1 = q[i + 3], h = q[i + 4], l = Math.hypot(x1 - x0, y1 - y0); if (l < .01) continue; const ux = (x1 - x0) / l, uy = (y1 - y0) / l; for (; d < l; d += 20) { const r = Math.max(1.7, 4.8 - n * .05), x = x0 + ux * d, y = y0 + uy * d; g.globalAlpha = Math.max(.16, 1 - n * .018); g.drawImage(this.orb[Math.min(3, h)], x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2); n++; } d -= l; }
    const m = q.length; if (m) { const r = 11 + Math.sin(this.t * 6) * 1.5, x = tr.hit ? tr.hx ?? q[m - 3] : q[m - 3], y = tr.hit ? tr.hy ?? q[m - 2] : q[m - 2]; g.globalAlpha = .9; ringAt(g, x, y, r, 2.4, HEATS[tr.heat || 0]); } g.globalAlpha = 1;
  }
  // искра, хвост и ореол одной картинкой. Фигурная искра при малом числе рисуется отдельно, чтобы не кувыркалась
  balls(g, S) {
    const l = S.balls, n = l.length, tier = n > 160 ? 2 : n > 80 ? 1 : 0, up = this.upright && n < 70;
    for (const q of l) { const vx = q.vx ?? q.dx, vy = q.vy ?? q.dy, h = q.gold ? 1 : Math.min(3, q.heat || 0), d = this.dart(tier, h, !h && this.rain ? (q.id || 0) % 9 : -1), z = (q.r || 7) / 7 * (q.k === 'heavy' || q.k === 'drill' ? 1.3 : q.gold ? 1.6 + .16 * Math.sin(this.t * 14) : 1); blit(g, d.c, 0, 0, d.c.width, d.c.height, -d.T, -d.H, d.T + d.H, d.H * 2, q.x, q.y, vx || vy ? Math.atan2(vy, vx) : 0, z); if (up) g.drawImage(this.orb[h], 20, 20, 56, 56, q.x - 10.4 * z, q.y - 10.4 * z, 20.8 * z, 20.8 * z); }
  }
  launcher(g, S, dt, o) {
    const R = S.rolls || [], y = this.PY, fly = S.phase === 'fly'; for (let i = Math.max(0, R.length - 20); i < R.length; i++) g.drawImage(this.orb[0], R[i].x - 16, y - 16, 32, 32);
    const one = (id, x, n, lb, sd = 0) => {
      const m = Math.min(16, n), pu = 1 + .05 * Math.sin(this.t * 4), p = this.pic('swarm', m, -30, -30, 60, 60, G => { G.globalCompositeOperation = 'lighter'; for (let i = 0; i < m; i++) { const a = i / m * TAU, rr = 21 + 3 * Math.sin(i * 2); G.drawImage(this.orb[0], Math.cos(a) * rr - 5, Math.sin(a) * rr - 5, 10, 10); } }); this.nest.push(x, y); blit(g, p.c, 0, 0, p.c.width, p.c.height, -30, -30, 60, 60, x, y, this.t * 1.5); g.drawImage(this.orb[0], x - 25 * pu, y - 25 * pu, 50 * pu, 50 * pu);
      const up = sd < 0 && x < 86 || sd > 0 && x > this.W - 86, rt = !up && (sd ? sd < 0 : x > this.W - 84); txt(g, '×' + (fly ? this.slow(id, lb) : lb), x + (up ? 0 : rt ? -34 : 34), up ? y - 40 : y, 20, '#fff', { align: up ? 'center' : rt ? 'right' : 'left', stroke: 'rgba(8,4,30,.6)', sw: .2, scale: 1 + (this.cntP || 0) * .3, zoom: this.s });
    };
    this.cntP = Math.max(0, (this.cntP || 0) - dt * 4); if (fly) { const two = S.queue > 0 && S.nx != null && S.landed > 0 && Math.abs(S.nx - S.x) < 150 ? (S.nx > S.x ? 1 : -1) : 0; if (S.queue > 0) one('q', S.x, S.queue, S.queue, -two); if (S.nx != null && S.landed > 0) one('l', S.nx, S.landed, S.landed, two); this.lx = S.nx ?? S.x; } else { this.lx = this.lx == null ? S.x : damp(this.lx, S.x, 16, dt); one('a', this.lx, S.useN ?? S.n, S.useN ?? S.n); }
  }
  // рамка-волна от лопнувшей колбы: восемь готовых картинок на цвет
  ringPic(j, i) { const t = (i + .5) / 8, a = lerp(20, 62, 1 - (1 - t) ** 3), w = 7 * (1 - t) + .5, m = a + w; return this.pic('r' + j + '_' + i, 1, -m, -m, m * 2, m * 2, G => { G.strokeStyle = HC[j]; G.lineWidth = w; G.beginPath(); G.roundRect(-a, -a, a * 2, a * 2, a * .46); G.stroke(); }, 1.25); }
  // первый проход света: вспышки колб, взрывы, лучи, молнии, волны
  fxBack(g, dt) {
    const q = this.q, F = this.flash, R = this.rings, B = this.bolts; while (F.length > 2 + 4 * q) F.shift(); while (R.length > 3 + 6 * q) R.shift(); if (!(F.length || R.length || B.length || this.lum.length || this.beams.length || this.waves.length || this.gusts.length)) return; g.globalCompositeOperation = 'lighter';
    let hot = 0; const top = 2 + 12 * q; for (const l of this.lum) { if (l[10] && hot++ > top) continue; g.globalAlpha = Math.min(1, l[9]); if (l[13] != null) blit(g, l[0], l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8], l[11], l[12], l[13]); else g.drawImage(l[0], l[1], l[2], l[3], l[4], l[5], l[6], l[7], l[8]); }
    for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; f.t += dt * 3.4; if (f.t >= 1) { F.splice(i, 1); continue; } g.globalAlpha = (1 - f.t) * .85; this.spot(g, this.gl[f.j], f.x, f.y, 80 * f.z * (1 + f.t * .5)); }
    for (let i = this.beams.length - 1; i >= 0; i--) { const b = this.beams[i]; b.t += dt * 3.2; if (b.t >= 1) { this.beams.splice(i, 1); continue; } const k = (1 - b.t) ** .7, wd = 34 * k; g.globalAlpha = k; const im = this.gl[b.j]; g.fillStyle = '#fff'; if (b.d !== 1) { g.drawImage(im, 63, 0, 2, 128, 0, b.y - wd, this.W, wd * 2); g.fillRect(0, b.y - 3.4 * k, this.W, 6.8 * k); } if (b.d) { g.drawImage(im, 0, 63, 128, 2, b.x - wd, 0, wd * 2, this.V); g.fillRect(b.x - 3.4 * k, 0, 6.8 * k, this.V); } }
    // молнии одного возраста рисуются одной линией
    for (let i = B.length - 1; i >= 0; i--) if ((B[i].t += dt * 5) >= 1) B.splice(i, 1); if (B.length) { g.lineJoin = 'round'; for (let u = 0; u < 2; u++) { let on = 0; g.beginPath(); for (const b of B) if ((b.t > .5) == u) { on = 1; g.moveTo(b.p[0], b.p[1]); for (let j = 2; j < b.p.length; j += 2) g.lineTo(b.p[j], b.p[j + 1]); } if (on) for (const [w, c, a] of [[9, '#6d74ff', .5], [2.6, '#fff', 1]]) { g.globalAlpha = a * (u ? .3 : .8); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } } }
    // большая волна и порыв шире поля: обрезка только пока они живы
    const wide = this.waves.length || this.gusts.length; if (wide) { g.save(); g.beginPath(); g.roundRect(0, 0, this.W, this.V, 22); g.clip(); }
    for (let i = this.waves.length - 1; i >= 0; i--) { const w = this.waves[i]; if ((w.t += dt * 1.7) >= 1) { this.waves.splice(i, 1); continue; } const e = 1 - (1 - w.t) ** 2; g.strokeStyle = HC[w.j]; for (const [k, a] of [[30, .3], [8, .9]]) { g.globalAlpha = (1 - w.t) * a; g.lineWidth = k * (1 - w.t) + 1; g.beginPath(); g.arc(w.x, w.y, e * 520, 0, TAU); g.stroke(); } }
    for (let i = this.gusts.length - 1; i >= 0; i--) { const w = this.gusts[i]; if ((w.t += dt * 2.2) >= 1) { this.gusts.splice(i, 1); continue; } const u = w.t, k = Math.sin(u * 3.14); g.lineCap = 'round'; g.strokeStyle = '#fff'; g.globalAlpha = k * .5; for (let m = 0; m < 3; m++) { g.lineWidth = 2 + m; g.beginPath(); for (let j = m; j < 16; j += 3) { const a = (j * .618 % 1 - .5) * 640, b = -420 + u * 900 + (j * .37 % 1) * 160, x = this.W / 2 + w.dx * b - w.dy * a, y = this.V / 2 + w.dy * b + w.dx * a; g.moveTo(x, y); g.lineTo(x - w.dx * 90 * k, y - w.dy * 90 * k); } g.stroke(); } }
    if (wide) g.restore();
    for (let i = R.length - 1; i >= 0; i--) { const r = R[i]; r.t += dt / r.life; if (r.t >= 1) { R.splice(i, 1); continue; } const a = lerp(r.r, r.R, 1 - (1 - r.t) ** 3); g.globalAlpha = (1 - r.t) * .9; if (r.R > 130) { g.save(); g.beginPath(); g.rect(this.cr[0], this.cr[1], this.cr[2] - this.cr[0], this.cr[3] - this.cr[1]); g.clip(); g.strokeStyle = HC[r.j]; g.lineWidth = 7 * (1 - r.t) + .5; g.beginPath(); g.roundRect(r.x - a, r.y - a, a * 2, a * 2, a * .46); g.stroke(); g.restore(); } else { const p = this.ringPic(r.j, Math.min(7, Math.floor(r.t * 8))); this.stamp(g, p, r.x, r.y, a / (p.w / 2 - (7 * (1 - (Math.min(7, Math.floor(r.t * 8)) + .5) / 8) + .5))); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  // осколки, потом второй проход света: искорки, полоски на стенах, свет у пусковой точки
  fxFront(g, dt, o) {
    const A = this.at.glass, B = this.bits, tx = o.tube?.[0] ?? this.W / 2, ty = o.tube?.[1] ?? -40; let lit = 0; for (let i = B.length - 1; i >= 0; i--) {
      const p = B[i]; p.t += dt; if (p.t >= p.life) { this.free.push(p); B[i] = B[B.length - 1]; B.pop(); continue; } const u = p.t / p.life; if (p.k === 3) { const e = u * u * (3 - 2 * u); p.x = lerp(p.sx, p.tx, e); p.y = lerp(p.sy, p.ty, e) - Math.sin(e * 3.14) * 30; p.r += dt * 9; } else { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; if (p.to) { const e = u * u * u; p.vx *= 1 - dt * 3; p.vy *= 1 - dt * 3; p.x = lerp(p.x, p.to === 2 ? this.lx ?? tx : tx, e * .3); p.y = lerp(p.y, p.to === 2 ? this.PY : ty, e * .3); } }
      if (p.k === 1 || p.k === 2) { lit++; continue; } const q = A.s['s' + p.j + p.f]?.[0]; if (!q || o.clip && (p.x < 4 || p.x > this.W - 4)) continue; const z = p.z * A.k * (p.k === 3 ? 1 - (u * u * (3 - 2 * u)) * .4 : u > .7 ? (1 - u) / .3 : 1); blit(g, A.img, q[0], q[1], q[2], q[3], -q[2] / 2, -q[3] / 2, q[2], q[3], p.x, p.y, p.r, z);
    }
    if (!lit && !this.rail.length && !this.nest.length) return; g.globalCompositeOperation = 'lighter'; for (let i = 0; i < this.nest.length; i += 2) { g.globalAlpha = .5; g.drawImage(this.white, this.nest[i] - 40, this.nest[i + 1] - 40, 80, 80); }
    for (const p of B) { if (p.k !== 1 && p.k !== 2) continue; const u = p.t / p.life, r = p.z * (p.k === 1 ? 1 - u : 1.3); if (r < .8) continue; g.globalAlpha = 1 - u * u; g.drawImage(this.pt[p.j], p.x - r, p.y - r, r * 2, r * 2); }
    for (let i = this.rail.length - 1; i >= 0; i--) { const r = this.rail[i]; r.t += dt * 3; if (r.t >= 1) { this.rail.splice(i, 1); continue; } const im = this.gh[Math.min(3, r.h || 0)], w = 7 + r.n * 2.5, l = 38 + 50 * r.t; g.globalAlpha = 1 - r.t; for (let k = r.n > 1.4 ? 2 : 1; k; k--) if (r.v) g.drawImage(im, (r.x < 12 ? 0 : this.W) - w, r.y - l, w * 2, l * 2); else g.drawImage(im, r.x - l, -w, l * 2, w * 2); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  say(t, sub = '', c = '#fff', big = 1) { if (this.says.length > 2) this.says.shift(); this.says.push({ s: t, sub, c, t: 0, big }); }
  saysDraw(g, dt) {
    const a = this.says[0]; if (a) {
      a.t += dt * (this.says.length > 1 ? 1.5 : .85); const u = a.t; if (u >= 1.25) this.says.shift(); else {
        const k = u < .1 ? u / .1 : 1, z = u < .1 ? 1.5 - .5 * k : u < .16 ? 1 - Math.sin((u - .1) / .06 * 3.14) * .05 : 1, al = u > 1 ? 1 - (u - 1) / .25 : k, x = this.W / 2, y = this.V * .47; if (!a.f) { g.font = `900 50px ${FONT}`; a.f = Math.min(50 * a.big, 50 * (this.W - 36) / Math.max(1, g.measureText(a.s).width)); a.l = []; if (a.sub) { g.font = `800 17px ${FONT}`; a.l = ['']; for (const w of a.sub.split(' ')) { const q = a.l[a.l.length - 1], n = q ? q + ' ' + w : w; if (q && g.measureText(n).width > this.W - 44) a.l.push(w); else a.l[a.l.length - 1] = n; } } }
        txt(g, a.s, x, y, a.f, a.c, { a: al, scale: z, stroke: DARK, sw: .22, zoom: this.s }); a.l.forEach((q, i) => txt(g, q, x, y + (a.f * .5 + 17 + i * 22) * z, 17, '#fff', { a: al, scale: z, stroke: DARK, sw: .29, font: 800, zoom: this.s }));
      }
    }
    this.tipDraw(g, dt);
  }
  // подпись к новинке: одна за раз, в пустом месте под рядами, тонкая линия ведёт к блоку
  tipDraw(g, dt) {
    const p = this.tips[0]; if (!p || this.says.length || this.bornT < .9) return; if ((p.t += dt / 3.6) >= 1) { this.tips.shift(); return; } if (p.o) { if (p.o.dead || p.o.used) { this.tips.shift(); return; } p.x = p.o.x; p.y = p.o.y + this.shift; } if (p.Y == null) { let m = 0; for (const b of this.list) m = Math.max(m, b.y + b.hy); p.Y = Math.min(Math.max(m + 62, p.y + 70), this.LN - 34); g.font = `900 17px ${FONT}`; const w = g.measureText(p.s).width; g.font = `700 14px ${FONT}`; p.w = Math.min(this.W - 12, Math.max(w, p.d ? g.measureText(p.d).width : 0) + 30); }
    const a = Math.min(1, p.t * 10, (1 - p.t) * 7), px = p.x, py = p.y, w = p.w, h = p.d ? 52 : 34, x = clamp(px, w / 2 + 6, this.W - w / 2 - 6), y = p.Y + (1 - Math.min(1, p.t * 12)) * 16;
    g.globalAlpha = a; g.strokeStyle = '#ffe08a'; g.lineWidth = 2; g.beginPath(); const R = 31 + 2 * Math.sin(this.t * 6); g.roundRect(px - R, py - R, R * 2, R * 2, 15); g.stroke(); g.globalAlpha = a * .75; g.setLineDash([2, 6]); g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py + R + 2); g.lineTo(clamp(px, x - w / 2 + 14, x + w / 2 - 14), y - h / 2); g.stroke(); g.setLineDash([]); g.globalAlpha = a;
    this.stamp(g, this.pic('tip', p.s + '|' + p.d + '|' + w, -w / 2 - 1, -h / 2 - 1, w + 2, h + 2, G => { G.fillStyle = 'rgba(16,8,52,.93)'; G.beginPath(); G.roundRect(-w / 2, -h / 2, w, h, 16); G.fill(); G.strokeStyle = 'rgba(255,255,255,.4)'; G.lineWidth = 1.2; G.stroke(); G.textAlign = 'center'; G.textBaseline = 'middle'; G.font = `900 17px ${FONT}`; G.fillStyle = '#ffe08a'; G.fillText(p.s, 0, p.d ? -10 : 1, w - 16); if (p.d) { G.font = `700 14px ${FONT}`; G.fillStyle = '#fff'; G.fillText(p.d, 0, 12, w - 16); } }), x, y); g.globalAlpha = 1;
  }
  tip(x, y, s, d, o) { if (this.tips.length < 4) this.tips.push({ x, y, s, d, t: 0, o }); }
  meters(g, S, dt, o) {
    const C = S.chord, y = this.V - 15; if (C && S.open?.chord && !o.demo) { const n = S.phase === 'fly' ? C.n : 0; this.chordA = damp(this.chordA, n > 0 ? 1 : 0, 9, dt); this.chN = n || this.chN; if (n > 0) this.chH = C.hue; if (this.chordA > .02 && this.chH >= 0) { g.globalAlpha = this.chordA; this.stamp(g, this.pic('chord', this.chN + '|' + this.chH, 0, -12, 134, 24, G => { G.fillStyle = 'rgba(10,5,40,.6)'; G.beginPath(); G.roundRect(8, -11, 118, 22, 11); G.fill(); for (let i = 1; i <= 7; i++) { const on = i <= this.chN, big = i === 3 || i === 5 || i === 7, r = big ? 5.6 : 3.6, x = 20 + (i - 1) * 15.6; G.fillStyle = on ? HC[this.chH] : 'rgba(255,255,255,.22)'; G.beginPath(); G.arc(x, 0, r, 0, TAU); G.fill(); if (on) { G.fillStyle = 'rgba(255,255,255,.75)'; G.beginPath(); G.arc(x - r * .25, -r * .3, r * .38, 0, TAU); G.fill(); } } }), 0, y); g.globalAlpha = 1; } }
    if (S.phase === 'fly' && S.spd > 1) { g.globalAlpha = .75 + .25 * Math.sin(this.t * 8); this.at.icons.draw(g, 'm_skip', 0, this.W - 62, 26, .52); txt(g, '×' + String(S.spd).replace('.', ','), this.W - 45, 27, 17, '#fff', { align: 'left', stroke: '', zoom: this.s }); g.globalAlpha = 1; } if (S.wind && this.V > 100) { const im = streak('#ffffff'); for (let i = 0; i < 7; i++) { const u = (this.t * (.5 + i * .06) + i * .37) % 1, x = S.wind > 0 ? u * this.W : (1 - u) * this.W, d = 26 + i % 3 * 12; g.globalAlpha = Math.sin(u * 3.14) * .2; g.drawImage(im, S.wind > 0 ? x : x - d, 89 + i * 74, d, 2.2); } g.globalAlpha = 1; }
    if (o.note) { if (o.note !== this.ntS) { this.ntS = o.note; g.font = `800 14px ${FONT}`; this.ntW = Math.ceil(g.measureText(o.note).width) + 24; } const w = this.ntW; this.stamp(g, this.pic('note', o.note, 0, 0, w, 28, G => { G.fillStyle = 'rgba(16,8,52,.72)'; G.beginPath(); G.roundRect(0, 0, w, 28, 14); G.fill(); G.font = `800 14px ${FONT}`; G.textAlign = 'left'; G.textBaseline = 'middle'; G.fillStyle = '#ffe08a'; G.fillText(o.note, 12, 15); }), 10, 13); }
  }
  popsDraw(g, dt) { const l = this.pops; while (l.length > 4 + 10 * this.q) l.shift(); for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; p.t += dt * 1.25; if (p.t >= 1) { l.splice(i, 1); continue; } const u = p.t, k = u < .16 ? .5 + u / .16 * .62 : 1.12 - Math.min(.12, (u - .16) * .8); const m = Math.max(34, p.s.length * p.z * .33 + 4); txt(g, p.s, clamp(p.x, m, Math.max(m, this.W - m)), p.y - 34 * (1 - (1 - u) ** 2), p.z, p.c ? p.c : p.n > 14 ? '#ffd95a' : p.n > 6 ? '#ffeeb0' : '#fff', { a: u > .65 ? (1 - u) / .35 : 1, scale: k, stroke: DARK, sw: .26, zoom: this.s }); } }

  /* ---------- верх экрана: счёт и трубка света ---------- */
  // трубка из готовых картинок: стекло, столбик света тремя кусками, рамка со звёздами
  tube(g, x, y, w, h, f, L, marks) {
    const r = h / 2, t = this.t, k = this.dpr, ms = (marks || []).map(m => m[0].toFixed(3) + m[1]).join(), fw = Math.max(h, w * clamp(f));
    this.stamp(g, this.pic('tb', w + '|' + h, 0, 0, w, h, G => { const q = G.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(4,2,20,.62)'); q.addColorStop(1, 'rgba(255,255,255,.16)'); G.fillStyle = q; G.beginPath(); G.roundRect(0, 0, w, h, r); G.fill(); }, k), x, y);
    if (f > 0) { const p = this.pic('tf', L.a + h, 0, 0, 200, h, G => { const q = G.createLinearGradient(0, 0, 200, 0); q.addColorStop(0, L.a); q.addColorStop(.8, L.b); q.addColorStop(1, '#fff'); G.fillStyle = q; G.beginPath(); G.roundRect(0, 0, 200, h, r); G.fill(); }, k), H = p.c.height, c = r * k; g.drawImage(p.c, 0, 0, c, H, x, y, r, h); if (fw > h) g.drawImage(p.c, c, 0, (200 - h) * k, H, x + r, y, fw - h, h); g.drawImage(p.c, (200 - r) * k, 0, c, H, x + fw - r, y, r, h); if (this.q > .5) { const im = disc('#ffffff'); for (let i = 0; i < 7; i++) { const u = (t * (.07 + i * .013) + i * .37) % 1, z = 1 + i % 3 * .6; g.globalAlpha = .4 * Math.sin(u * 3.14); g.drawImage(im, x + u * fw - z, y + h * (.5 + .22 * Math.sin(t * 3 + i * 2)) - z, z * 2, z * 2); } } g.globalAlpha = 1; }
    this.stamp(g, this.pic('tt', w + '|' + h + '|' + ms, -12, -8, w + 24, h + 16, G => { G.strokeStyle = 'rgba(255,255,255,.34)'; G.lineWidth = 1.2; G.beginPath(); G.roundRect(.6, .6, w - 1.2, h - 1.2, r); G.stroke(); G.fillStyle = 'rgba(255,255,255,.42)'; G.beginPath(); G.roundRect(r * .8, h * .17, w - r * 1.6, h * .17, h * .1); G.fill(); }, k), x, y);
    if (f > 0) { g.globalAlpha = .7; g.drawImage(this.white, x + fw - h * 1.5, y - h, h * 3, h * 3); g.globalAlpha = 1; }
    for (const [u, on] of marks || []) this.stamp(g, this.pic(on ? 'mk1' : 'mk0', 1, -14, -14, 28, 28, G => { G.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i & 1 ? 5.4 : 11; G.lineTo(Math.cos(a) * R, Math.sin(a) * R); } G.closePath(); G.lineJoin = 'round'; G.lineWidth = 4; G.strokeStyle = 'rgba(10,4,34,.75)'; G.stroke(); G.fillStyle = on ? '#ffd54a' : '#8f8bb8'; G.fill(); }, k), x + w * u, y + h / 2, on ? 1 : .8);
  }
  hud(g, S, dt, o) {
    const { w, safe } = this, L = LOOKS[this.world], t = safe.top; this.scoreS = damp(this.scoreS, S.score, 12, dt); if (S.score - this.scoreS < .5) this.scoreS = S.score; this.fillS = damp(this.fillS, o.fill || 0, 6, dt); if (this.land) return this.hudSide(g, S, o, L);
    const x = 14; this.tube(g, x, t + 62, w - 28, 13, this.fillS, L, o.marks); txt(g, o.label || 'Ряд', x + 2, t + 20.4, 13, 'rgba(255,255,255,.74)', { font: 700, stroke: '', align: 'left' }); txt(g, '' + (o.value ?? ''), x + 1, t + 40.2, 25, '#fff', { stroke: '', align: 'left' });
    txt(g, spaced(this.slow('score', Math.round(this.scoreS))), w / 2, t + 32.4, S.score > 1e6 ? 27 : S.score > 1e5 ? 31 : 36, '#fff', { stroke: 'rgba(8,4,30,.35)', sw: .14, scale: 1 + Math.min(.1, (S.score - this.scoreS) / Math.max(400, S.score) * 2) });
  }
  hudSide(g, S, o, L) { const big = this.w >= 900 && this.h >= 640, k = big ? Math.min(1.7, this.h / 640) : 1, w = Math.min(big ? 290 : 240, this.fx0 - (big ? 60 : 44)), x = big ? this.fx0 - w - 34 : this.safe.left + 22, y = big ? this.fy0 + 34 * k : this.safe.top + 40; txt(g, (o.label || 'Ряд') + ' ' + (o.value ?? ''), x, y - 4.9 * k, 14 * k, 'rgba(255,255,255,.74)', { font: 700, stroke: '', align: 'left' }); txt(g, spaced(this.slow('score', Math.round(this.scoreS))), x, y + 26 * k, 34 * k, '#fff', { stroke: '', align: 'left' }); this.tube(g, x, y + 54 * k, w, Math.round(13 * k), this.fillS, L, o.marks); }

  /* ---------- главный экран: буквы-колбы и искры между ними ---------- */
  title(g, dt, box) {
    const T = this.at.title, w = box.x1 || this.w, rows = [[0, 1, 2, 3], [4, 5, 6, 7]], n = rows[0].length, c = Math.min(box.w / n, box.h / rows.length), hueOf = [0, 1, 2, 3, 4, 6, 7, 3]; this.ltC = c; if (!this.lt || this.ltW !== w + ':' + c) { this.ltW = w + ':' + c; this.lt = []; rows.forEach((r, j) => r.forEach((l, i) => this.lt.push({ l, x: w / 2 + (i - (n - 1) / 2) * c, y: box.y + c * (j + .5), h: 0, hue: hueOf[l], q: 0 }))); this.sp = Array.from({ length: 7 }, (_, i) => ({ x: w * (.2 + i * .1), y: box.y + box.h + 20, a: -1 - i * .2, vx: 0, vy: 0, heat: i % 3 })); for (const p of this.sp) { const a = -.5 - Math.random() * 2.1; p.vx = Math.cos(a) * 330; p.vy = Math.sin(a) * 330; } }
    const H = c * .47, r = 6; for (const p of this.sp) { p.x += p.vx * dt; if (p.x < r || p.x > w - r) { p.vx = Math.abs(p.vx) * (p.x < r ? 1 : -1); p.x = clamp(p.x, r, w - r); } let k = this.lt.find(b => !b.off && Math.abs(p.x - b.x) < H + r && Math.abs(p.y - b.y) < H + r); if (k) { p.x -= p.vx * dt; p.vx *= -1; this.ding(k, p); } p.y += p.vy * dt; if (p.y < box.top || p.y > box.y + box.h + 46) { p.vy = Math.abs(p.vy) * (p.y < box.top ? 1 : -1); p.y = clamp(p.y, box.top, box.y + box.h + 46); } k = this.lt.find(b => !b.off && Math.abs(p.x - b.x) < H + r && Math.abs(p.y - b.y) < H + r); if (k) { p.y -= p.vy * dt; p.vy *= -1; this.ding(k, p); } }
    g.globalCompositeOperation = 'lighter'; for (const b of this.lt) { if (b.off || b.in < .5 || b.h < .04) continue; const R = c * (.95 + b.h * .25); g.globalAlpha = b.h * .6; g.drawImage(this.gl[b.hue], b.x - R, b.y - R, R * 2, R * 2); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    this.balls(g, { balls: this.sp }, dt);
    this.lt.forEach((b, i) => { if (b.off) return; if (b.in < 1) { b.in = Math.min(1, b.in + dt * 3.4); if (b.in <= 0) return; if (!b.cl) { b.cl = 1; for (let k = 0; k < 7; k++) { const a = Math.random() * TAU, d = c * (1 + Math.random()); this.add({ k: 0, f: k % 3, x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d, vx: -Math.cos(a) * d * 3.4, vy: -Math.sin(a) * d * 3.4, r: Math.random() * 6, vr: 8, life: .3, z: .7 * c / 60, j: b.hue }); } } } const pi = b.in == null || b.in >= 1 ? 1 : b.in < .6 ? b.in / .6 * 1.14 : 1.14 - (b.in - .6) * .35; b.h = Math.max(0, b.h - dt * 2.6); b.q = Math.max(0, b.q - dt * 4); const z = pi * c / 100 * (1 + Math.sin(b.q * 3.14) * .06), y = b.y + Math.sin(this.t * 1.5 + i * .8) * 2.5; T.draw(g, 'l' + b.l, 0, b.x, y, z, z); if (b.h > .03) { const r = T.s['l' + b.l][0], k = T.k * z; this.lum.push([T.img, r[0], r[1], r[2], r[3], b.x + r[4] * k, y + r[5] * k, r[2] * k, r[3] * k, b.h * .5, 0]); } }); this.fxBack(g, dt); this.fxFront(g, dt, { tube: [w / 2, box.y - 200] });
  }
  ding(b, p) { if (b.h > .8) return; b.h = 1; b.q = 1; this.onDing?.(b.l); for (let i = 0; i < 4; i++) { const a = Math.random() * TAU; this.add({ k: 1, x: p.x, y: p.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: .35, z: 9, j: b.hue }); } }
  letters() { if (this.lt) this.lt.forEach((b, i) => { b.off = 0; b.in = -.1 * i - .15; b.cl = 0; }); }
  // вход: из кнопки вылетает залп, буквы лопаются одна за другой, осколки собираются в ряды поля
  shootFrom(x, y) { this.volley = { t: 0, x, y, l: this.lt ? this.lt.filter(b => !b.off) : [], b: [] }; }
  enter(g, dt, box) {
    const v = this.volley; v.t += dt; this.home(g, dt, box); const fl = .17, gap = .05; v.b.length = 0; const c = Math.min((box.x1 || this.w) / 4, box.h / 2); v.l.forEach((b, i) => { const t0 = i * gap, u = (v.t - t0) / fl; if (u >= 1 && !b.off) { b.off = 1; const q = c / 62; this.rings.push({ x: b.x, y: b.y, r: c * .3, R: c * 1.05, t: 0, life: .4, j: b.hue }); this.flash.push({ x: b.x, y: b.y, t: 0, j: b.hue, z: q }); for (let k = 0; k < 13; k++) { const a = Math.random() * TAU, s = 90 + Math.random() * 300; this.add({ k: 0, f: k % 3, x: b.x + (Math.random() - .5) * c * .6, y: b.y + (Math.random() - .5) * c * .6, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, g: 700, r: Math.random() * 6, vr: (Math.random() - .5) * 14, life: 1.4, z: (.6 + Math.random() * .7) * Math.min(1.5, q), j: b.hue }); } this.onDing?.(b.l, 1); } for (let k = 0; k < 4; k++) { const w = (v.t - t0 - k * .022) / fl; if (w > 0 && w < 1 && (k || !b.off || u < 1)) v.b.push({ x: lerp(v.x, b.x, w), y: lerp(v.y, b.y, w), vx: b.x - v.x, vy: b.y - v.y, heat: i % 4 }); } }); this.balls(g, { balls: v.b }, dt); return v.t > v.l.length * gap + fl + .06;
  }
  // осколки из координат экрана летят в клетки поля, где сейчас вспыхнут блоки
  gather(S) { const l = S.blocks; this.old = this.stat; this.stat = null; this.oldA = 1; this.oldR = 3.4; this.bornT = -.16; for (const p of this.bits) { const [x, y] = this.toWorld(p.x, p.y), b = l[Math.floor(Math.random() * l.length)]; p.x = x; p.y = y; if (!b) continue; p.k = 3; p.t = 0; p.life = .42; p.sx = x; p.sy = y; p.tx = b.x; p.ty = b.y; p.z *= .8; } this.rings.length = 0; this.flash.length = 0; }
  home(g, dt, box) { this.t += dt; this.nb = 0; this.cap = 170 * this.q; this.lum.length = this.nest.length = 0; this.cr = [0, 0, this.w, this.h]; const c = this.ltC || 0; this.sky(g, 1, dt, 0, G => { G.globalAlpha = .32; for (const b of this.lt || []) if (!b.off && !(b.in < .5)) G.drawImage(this.gl[b.hue], b.x - c * .95, b.y - c * .95, c * 1.9, c * 1.9); }); this.title(g, dt, box); }
}
