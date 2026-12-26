// Панель боя на холсте. На странице стоят только прозрачные кнопки: по ним нажимают, и по ним же один раз меряются места.
// Каждая часть запечена своей картинкой и перерисовывается, только когда в ней что-то поменялось; за кадр это несколько готовых картинок.
import * as C from '../lib/core.js';
import { UNITS, FIGS } from './content.js';
const { TAU, clamp } = C, FAM = '"Golos Text",system-ui,sans-serif', DISP = '"Rubik Mono One","Arial Black",sans-serif';
const A1 = '#ffc83d', A2 = '#f0641e', PAN = '#4d2c39', PLATE = 'rgba(29,12,20,.78)', DARK = '#1d1016', CREAM = '#fff8ea', BROWN = '#2a1010';
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); };
const soft = q => 1 - (1 - q) ** 2.4, back = q => { const u = q - 1; return 1 + 2.1 * u * u * u + 1.1 * u * u; };       // плавно; с лёгким перелётом
const BL = new Map(), put = (g, s, x, y, z, color, w = 900, al = 'center', fam = FAM) => {                            // строка так, как её ставит браузер: по высоте шрифта, а не букв
  g.font = `${w} ${z}px ${fam}`; g.textAlign = al; g.textBaseline = 'alphabetic'; const k = z + fam; let b = BL.get(k); if (b === undefined) { const m = g.measureText('0'); BL.set(k, b = ((m.fontBoundingBoxAscent ?? z * .95) - (m.fontBoundingBoxDescent ?? z * .25)) / 2); } if (color) { g.fillStyle = color; g.fillText(s, x, y + b); } return b;
};
let mg; const WD = new Map(), wide = (s, z, w = 900, fam = FAM) => { const k = s + '|' + z + w + fam; let v = WD.get(k); if (v === undefined) { if (WD.size > 300) WD.clear(); mg ||= document.createElement('canvas').getContext('2d'); mg.font = `${w} ${z}px ${fam}`; WD.set(k, v = mg.measureText(s).width); } return v; };
const wrap = (s, max, z, w, fam) => { const L = []; let l = ''; for (const q of String(s).split(' ')) { const n = l ? l + ' ' + q : q; if (l && wide(n, z, w, fam) > max) { L.push(l); l = q; } else l = n; } if (l) L.push(l); return L; };
const band = (g, x, y, w, h, r, d, color) => { g.save(); rr(g, x, y, w, h, r); g.clip(); g.fillStyle = color; g.beginPath(); g.rect(x - 2, y - d - 40, w + 4, h + d + 80); g.roundRect(x, y - d, w, h, r); g.fill('evenodd'); g.restore(); };  // тёмная кромка снизу
const grad = (g, y, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); return q; };

export class Hud {
  constructor(f) {
    this.f = f; this.P = {}; this.M = null; this.id = 0; this.need = true; this.dim = 0; this.sx = 0; this.press = this.shk = this.tp = this.nt = this.big = this.hl = null; this.atkIc = 'atk'; this.n = {}; this.q = {}; this.st = { gold: '0', pop: '0', full: false, goal: '', ink: 0, inkN: '0', red: false, ord: '', spec: 0, blk: 0, front: 0, ok: false }; this.cards = {};
    this.up = () => { if (this.press) { this.press = null; this.need = true; } }; addEventListener('pointerup', this.up, true); addEventListener('pointercancel', this.up, true);
  }
  destroy() { removeEventListener('pointerup', this.up, true); removeEventListener('pointercancel', this.up, true); for (const p of Object.values(this.P)) p.c.width = p.c.height = 0; this.P = {}; }
  dirty() { this.M = null; }
  set(k, v) { if (this.st[k] !== v) { this.st[k] = v; this.need = true; } }
  card(k, o) { const c = this.cards[k] ||= {}; for (const i in o) if (c[i] !== o[i]) { c[i] = o[i]; this.need = true; } }
  // кнопки страницы: нажатие видно на холсте, прокрутка карточек двигает картинку
  bind(E) {
    this.dirty(); E.root.addEventListener('pointerdown', e => { const b = e.target.closest?.('[data-h]'); if (b) { this.press = b.dataset.h; this.need = true; } });
    E.strip?.addEventListener('scroll', () => { this.sx = E.strip.scrollLeft; this.need = true; }, { passive: true }); this.sx = 0;
  }

  /* ---------- места ---------- */
  measure() {
    const f = this.f, E = f.el, a = f.api, w = a.w, h = a.h, land = w > h; if (!E.root.isConnected) return null; const q = a.dpr, box = (e, dx = 0) => { const r = e?.getBoundingClientRect(); return r && r.width ? { x: r.left + dx, y: r.top, w: r.width, h: r.height } : null; }, fs = e => parseFloat(getComputedStyle(e).fontSize);
    const it = (k, e, dx) => ({ k, r: box(e, dx), im: box(e.querySelector('.im'), dx), tx: box(e.querySelector('.tx'), dx), key: box(e.querySelector('.war-key'), dx), kt: e.querySelector('.war-key')?.textContent, t: e.querySelector('.tx')?.textContent, z: e.querySelector('.tx') ? fs(e.querySelector('.tx')) : 0 });
    const hide = !!f.hero && !f.wide(), bare = E.bot.classList.contains('bare'), bot = box(E.bot), pen = it('pen', E.pen), G = []; this.sx = E.strip?.scrollLeft || 0; f.botH = bot?.h || 0;
    if (!hide) { const o = Object.entries(E.ord).filter(([, b]) => b.isConnected).map(([k, b]) => ({ ...it('ord:' + k, b), o: k })); if (o.length) G.push({ k: 'ord', dims: true, clip: grow(union(o.map(i => i.r)), 3), items: o }); const c = Object.entries(E.cards).map(([k, c]) => ({ ...it('card:' + k, c.el, this.sx), u: k })); if (c.length) { const s = box(E.strip); G.push({ k: 'card', dims: true, scroll: E.strip.scrollWidth > E.strip.clientWidth + 1, view: s, clip: { x: s.x, y: s.y, w: s.w, h: s.h }, items: c }); } }
    G.push({ k: 'pen', clip: grow(pen.r, 8), items: [pen] }); const own = hide || bare && land, B = own ? grow(pen.r, 9) : { ...bot }, x = Math.floor(B.x * q) / q, y = Math.floor(B.y * q) / q; B.w = Math.ceil((B.x + B.w - x) * q) / q; B.h = Math.ceil((B.y + B.h - y) * q) / q; B.x = x; B.y = y;
    // фон панели: стоя сплошной, лёжа чуть прозрачный, на большом экране со скруглёнными углами
    const bg = own ? null : { x: bot.x, y: bot.y, w: bot.w, h: bot.h, g: land ? 14 : 16, a: land ? .94 : 1, r: w >= 900 && h >= 600 ? 22 : 0 };
    const s = a.safe, M = { id: ++this.id, q, w, h, land, box: B, bg, groups: G, pause: box(E.pause), pill: s.left + 8, mid: { x: s.left + 8, w: w - s.left - s.right - 16, y: s.top + (land ? 11 : 84) }, keys: !!pen.key, act: {} }; for (const k of ['atk', 'spec', 'blk', 'exit', 'front']) M.act[k] = E[k]._r; this.need = true; f.cut(); return M;
  }
  rect(k) { const M = this.M; if (!M) return null; if (M.act[k]) return { r: M.act[k], c: true }; for (const g of M.groups) for (const i of g.items) if (i.k === k) { const x = i.r.x - (g.k === 'card' ? this.sx : 0); if (g.view && (x < g.view.x - 2 || x + i.r.w > g.view.x + g.view.w + 2)) return null; return { r: { ...i.r, x }, rad: g.k === 'pen' ? 20 : g.k === 'ord' ? 13 : 14 }; } return null; }

  /* ---------- картинки ---------- */
  cv(key, W, H) { const p = this.P[key] ||= (() => { const c = document.createElement('canvas'); return { c, g: c.getContext('2d') }; })(); if (p.c.width !== W || p.c.height !== H) { p.c.width = W; p.c.height = H; p.sig = null; } return p; }
  bake(key, w, h, m, sig, fn) {
    const q = this.M.q, mq = Math.round(m * q), p = this.cv(key, Math.ceil(w * q) + mq * 2, Math.ceil(h * q) + mq * 2); sig = q + '|' + sig; if (p.sig !== sig) { p.sig = sig; const g = p.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, p.c.width, p.c.height); g.setTransform(q, 0, 0, q, mq, mq); g.globalAlpha = 1; g.imageSmoothingQuality = 'high'; g.q = q; fn(g); } p.m = mq / q; p.w = w; p.h = h; return p;
  }
  put(g, p, x, y, a = 1, s = 1) { if (a < .01) return; const q = this.M.q, W = p.c.width / q, H = p.c.height / q; g.globalAlpha = a; if (s === 1) g.drawImage(p.c, Math.round(x * q) / q - p.m, Math.round(y * q) / q - p.m, W, H); else g.drawImage(p.c, x + p.w / 2 - (p.w / 2 + p.m) * s, y + p.h / 2 - (p.h / 2 + p.m) * s, W * s, H * s); g.globalAlpha = 1; }
  ico(g, n, x, y, w, h, top) { const I = this.f.G.art.icons, s = I.s['i_' + n]?.[0]; if (!s) return; const k = Math.min(w / s[2], h / s[3]), W = s[2] * k, H = s[3] * k; g.drawImage(I.img, s[0], s[1], s[2], s[3], x + (w - W) / 2, top ? y : y + (h - H) / 2, W, H); }
  chip(g, r, t, dx = 0, dy = 0) { if (!r) return; g.fillStyle = 'rgba(0,0,0,.45)'; rr(g, r.x + dx, r.y + dy + 2, r.w, r.h, 6); g.fill(); g.fillStyle = CREAM; rr(g, r.x + dx, r.y + dy, r.w, r.h, 6); g.fill(); put(g, t, r.x + dx + r.w / 2, r.y + dy + r.h / 2, 12, '#2a1420'); }

  /* ---------- нижняя панель ---------- */
  sigOf(i) { const s = this.st, p = this.press === i.k ? 1 : 0; if (i.o) return p + (s.ord === i.o ? 'on' : ''); if (i.u) { const c = this.cards[i.u] || {}; return [p, c.n, c.q, c.no, c.p, c.c].join(); } return [p, s.ink, s.inkN, this.f.pen ? 1 : 0].join(); }
  item(g, i, dim = 0, dx = 0, bad = false) {
    const s = this.st, dy = this.press === i.k ? 2 : 0, x = i.r.x + dx, y = i.r.y + dy, w = i.r.w, h = i.r.h;
    if (i.o) { const on = s.ord === i.o; g.fillStyle = on ? grad(g, y, h, A1, A2) : PAN; rr(g, x, y, w, h, 13); g.fill(); band(g, x, y, w, h, 13, 4, 'rgba(0,0,0,.3)'); this.ico(g, i.o, i.im.x, i.im.y + dy, i.im.w, i.im.h); put(g, i.t, i.tx.x + i.tx.w / 2, i.tx.y + dy + i.tx.h / 2, i.z, on ? BROWN : '#fff'); }
    else if (i.u) {
      const c = this.cards[i.u] || {}; g.save(); rr(g, x, y, w, h, 14); g.clip(); g.fillStyle = PAN; g.fillRect(x, y, w, h); band(g, x, y, w, h, 14, 4, 'rgba(0,0,0,.3)'); if (c.p > 0) { g.fillStyle = 'rgba(255,200,61,.42)'; g.fillRect(x, y + h * (1 - c.p), w, h * c.p); } this.ico(g, 'u_' + i.u, i.im.x + dx, i.im.y + dy, i.im.w, i.im.h, true); g.fillStyle = 'rgba(20,8,14,.72)'; g.fillRect(x, y + h - 24, w, 24); put(g, String(c.c ?? ''), x + w / 2 + (i.key ? 7 : 0), y + h - 14, 14, '#ffe08a', 700);
      if (c.n) { const W = Math.max(19, wide(String(c.n), 12) + 8); g.fillStyle = 'rgba(20,8,14,.8)'; rr(g, x + 4, y + 3, W, 19, 10); g.fill(); put(g, String(c.n), x + 4 + W / 2, y + 12.5, 12, '#fff'); } if (c.q) { const t = '+' + c.q, W = Math.max(19, wide(t, 12)); g.fillStyle = A1; rr(g, x + w - 4 - W, y + 3, W, 19, 10); g.fill(); put(g, t, x + w - 4 - W / 2, y + 12.5, 12, BROWN); } if (c.no) { g.fillStyle = 'rgba(44,28,38,.5)'; g.fillRect(x, y, w, h); } g.restore();
    } else {
      const on = !!this.f.pen, k = s.ink; g.fillStyle = on ? A1 : 'rgba(255,255,255,.12)'; g.beginPath(); const m = on ? 4 : 3; g.roundRect(x - m, y - m, w + m * 2, h + m * 2, 20 + m); g.roundRect(x, y, w, h, 20); g.fill('evenodd'); g.save(); rr(g, x, y, w, h, 20); g.clip(); g.fillStyle = '#6b4453'; g.fillRect(x, y, w, h); if (k > 0) { g.fillStyle = grad(g, y + h * (1 - k), h * k, '#3560f4', '#182f98'); g.fillRect(x, y + h * (1 - k), w, h * k); } g.restore(); if (!on) band(g, x, y, w, h, 20, 6, 'rgba(120,60,20,.35)');
      this.ico(g, 'pen', i.im.x + dx, i.im.y + dy, i.im.w, i.im.h); const X = i.tx.x + dx + i.tx.w / 2, Y = i.tx.y + dy + i.tx.h / 2, b = put(g, s.inkN, X, Y + 2, i.z, '#0b1546'); g.lineJoin = 'round'; g.strokeStyle = 'rgba(11,21,70,.35)'; g.lineWidth = 6; g.strokeText(s.inkN, X, Y + b); g.strokeStyle = 'rgba(11,21,70,.6)'; g.lineWidth = 3; g.strokeText(s.inkN, X, Y + b); put(g, s.inkN, X, Y, i.z, '#fff');
    }
    if (bad) { g.strokeStyle = '#ff5a4a'; g.lineWidth = 3; rr(g, x - 1.5, y - 1.5, w + 3, h + 3, (i.u ? 14 : 20) + 1.5); g.stroke(); } this.chip(g, i.key, i.kt, dx, dy); if (dim) { g.globalAlpha = .72 * dim; g.fillStyle = DARK; rr(g, x, y, w, h, i.o ? 13 : 14); g.fill(); g.globalAlpha = 1; }
  }
  region(g, r, fn) {                                                        // стереть кусок панели и нарисовать заново
    const q = this.M.q, x = Math.floor(r.x * q) / q, y = Math.floor(r.y * q) / q, w = Math.ceil((r.x + r.w) * q) / q - x, h = Math.ceil((r.y + r.h) * q) / q - y, b = this.M.bg; if (!(w > 0 && h > 0)) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.clearRect(x, y, w, h);
    if (b) { const c = g.createLinearGradient(0, b.y, 0, b.y + b.g); c.addColorStop(0, 'rgba(29,16,22,0)'); c.addColorStop(1, `rgba(29,16,22,${b.a})`); g.fillStyle = c; if (b.r) { g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, [b.r, b.r, 0, 0]); g.fill(); } else g.fillRect(b.x, b.y, b.w, b.h); } fn(); g.restore();
  }
  bottom(g) {
    const M = this.M, B = M.box, q = M.q, p = this.cv('bot', Math.round(B.w * q), Math.round(B.h * q)); if (this.need || p.id !== M.id) {
      this.need = false; const G = p.g, full = p.id !== M.id || p.sig === null, dim = Math.round(this.dim * 4) / 4, sh = this.shake('card') || this.shake('pen'); p.sig = p.id = M.id; G.setTransform(q, 0, 0, q, -B.x * q, -B.y * q); G.globalAlpha = 1; G.imageSmoothingQuality = 'high'; if (full) this.region(G, B, () => { });
      for (const gr of M.groups) {
        const card = gr.k === 'card', s = sh && sh.k.startsWith(gr.k) ? sh : null, sig = (card ? this.sx : 0) + '|' + (gr.dims ? dim : 0) + '|' + (s ? s.dx + s.k : ''); if (s) this.need = true;
        if (full || gr.sig !== sig) { gr.sig = sig; this.region(G, gr.clip, () => { if (card) G.translate(-this.sx, 0); let last = null; for (const i of gr.items) { i.sig = this.sigOf(i); if (card && (i.r.x - this.sx > gr.clip.x + gr.clip.w || i.r.x + i.r.w - this.sx < gr.clip.x)) continue; if (s?.k === i.k) last = i; else this.item(G, i, gr.dims ? dim : 0); } if (last) this.item(G, last, 0, s.dx, true); if (card) G.translate(this.sx, 0); }); continue; }
        for (const i of gr.items) { const z = this.sigOf(i); if (z === i.sig) continue; i.sig = z; const r = grow({ ...i.r, x: i.r.x - (card ? this.sx : 0) }, gr.k === 'pen' ? 8 : 2.5); this.region(G, cross(r, gr.clip), () => { if (card) G.translate(-this.sx, 0); this.item(G, i, gr.dims ? dim : 0); if (card) G.translate(this.sx, 0); }); }
      }
    } g.drawImage(p.c, B.x, B.y, p.c.width / q, p.c.height / q);
  }
  nudge(...k) { const t = performance.now(); this.shk = k.filter(Boolean).map(k => ({ k, t })); this.need = true; }
  shake(k) { const s = this.shk?.find(s => s.k.startsWith(k)); if (!s) return null; const t = (performance.now() - s.t) / 360; if (t > 1.17) { this.shk = this.shk.filter(q => q !== s); this.need = true; return null; } const P = [0, -5, 5, -5, 5, 0], i = Math.min(4, t * 5 | 0); return { k: s.k, dx: t >= 1 ? 0 : P[i] + (P[i + 1] - P[i]) * (t * 5 - i) }; }

  /* ---------- верх: золото, войско, цель, заголовки, подсказки ---------- */
  say(t, sub) { this.big = { t, sub, t0: performance.now() }; }
  note(t) { const n = performance.now(); if (this.nt && this.nt.t === t && n < this.nt.end) this.nt.end = n + 1900; else this.nt = { t, t0: n, end: n + 1900 }; }
  tip(icon, text, hl) { this.tp = { icon, text, t0: performance.now() }; this.hl = hl || null; }
  tipOff() { this.tp = this.hl = null; }
  top(g) {
    const M = this.M, s = this.st, a = 1 - .72 * this.dim, T = this.f.s.T[0]; if (!T.p.noEco) { const g1 = this.shake('gold'), g2 = this.shake('pop'), w1 = 50 + wide(s.gold.replace(/\d/g, '0'), 16), w2 = 50 + wide(s.pop.replace(/\d/g, '0'), 16), y = (M.pause ? M.pause.y + M.pause.h / 2 : 31) - 19;
      const p = this.bake('pills', Math.ceil((w1 + w2 + 6) / 16) * 16, 38, 9, [s.gold, s.pop, s.full, g1?.dx, g2?.dx, w1, w2].join('|'), g => { for (const [x, w, ic, t, c, q] of [[0, w1, 'gold', s.gold, '#fff', g1], [w1 + 6, w2, 'pop', s.pop, s.full ? '#ff8a7a' : '#fff', g2]]) { const X = x + (q?.dx || 0); g.fillStyle = PLATE; rr(g, X, 0, w, 38, 17); g.fill(); this.ico(g, ic, X + 6, 5.5, 27, 27); put(g, t, X + 39, 19, 16, c, 900, 'left'); if (q) { g.strokeStyle = '#ff5a4a'; g.lineWidth = 3; rr(g, X - 1.5, -1.5, w + 3, 41, 18.5); g.stroke(); } } }); this.put(g, p, M.pill, y, a); }
    if (M.pause) this.put(g, this.sq('pause', 'pause'), M.pause.x, M.pause.y, a);
  }
  sq(key, ic, flip, kt) { return this.bake('q_' + key, 46, 46, 4, [ic, flip, kt].join(), g => { g.fillStyle = PLATE; rr(g, 0, 0, 46, 46, 14); g.fill(); g.save(); if (flip) { g.translate(46, 0); g.scale(-1, 1); } this.ico(g, ic, 10, 10, 26, 26); g.restore(); if (kt) this.chip(g, { x: 25, y: 25, w: 19, h: 19 }, kt); }); }
  figs(g, y) {                                                                   // ряд доступных рисунков, угаданный растёт
    const f = this.f, L = f.s.T[0].figs, W = this.M.mid.w - 16, n = Math.max(1, Math.min(L.length, Math.floor((W + 6) / 50))), rows = Math.ceil(L.length / n), w = n * 50 - 6, h = rows * 45 - 6, on = f.pen.cur && f.pen.res?.k || '';
    const p = this.bake('figs', w, h, 14, L.join() + '|' + n + '|' + on, g => { for (const pass of [0, 1]) L.forEach((k, i) => { const me = k === on; if (me !== !!pass) return; const r = i / n | 0, c = i % n, in_ = r === rows - 1 ? L.length - r * n : n, x = (w - (in_ * 50 - 6)) / 2 + c * 50, y = r * 45, z = me ? 1.28 : 1; g.save(); g.translate(x + 22, y + 19.5); g.scale(z, z); g.fillStyle = 'rgba(0,0,0,.09)'; for (const d of [3, 1.5, 0]) { rr(g, -22 - d, -16.5 - d, 44 + d * 2, 39 + d * 2, 11 + d); g.fill(); } g.fillStyle = me ? A1 : CREAM; rr(g, -22, -19.5, 44, 39, 11); g.fill(); this.ico(g, 'f_' + k, -17, -16.5, 34, 34); g.restore(); }); });
    this.put(g, p, this.M.mid.x + (this.M.mid.w - w) / 2, y); return h;
  }
  mid(g) {                                                                       // столбик под верхней строкой: цель, заголовок, подсказка, сообщение
    const M = this.M, f = this.f, D = M.mid, L = M.land, cx = D.x + D.w / 2, boss = !!f.s.boss, now = performance.now(); let y = D.y; if (this.big && now - this.big.t0 > 2150) this.big = null; if (this.nt && now > this.nt.end) this.nt = null;
    if (f.pen) { y += L ? boss ? 90 : 44 : boss ? 36 : 0; y += this.figs(g, y) + 8; }
    else { const t = this.st.goal; if (t) { if (boss && !L) y += 36; const w = Math.ceil(wide(t, 13.5) + 24), p = this.bake('goal', Math.ceil(w / 24) * 24, 25, 1, t, g => { const x = (Math.ceil(w / 24) * 24 - w) / 2; g.fillStyle = 'rgba(29,16,22,.78)'; rr(g, x, 0, w, 24.5, 11); g.fill(); put(g, t, x + w / 2, 11.8, 13.5, CREAM); }); this.put(g, p, cx - p.w / 2, y); y += 24.5; } else y += 26; y += L ? boss ? 63 : 36 : 8; }
    if (this.big && !f.pen) y += this.title(g, cx, y, D.w, now) + 8; else if (this.tp && !this.big) y += this.tipBox(g, cx, y, D.w * .86, now) + 8;
    if (this.nt) { const N = this.nt, l = N.l ||= wrap(N.t, D.w - 28, 15), w = N.w ||= Math.ceil(Math.max(...l.map(s => wide(s, 15))) + 28), h = l.length * 18 + 13, p = this.bake('note', w, h, 14, N.t, g => { this.shade(g, 12, 4, .3, () => { g.fillStyle = '#ffe48a'; rr(g, 0, 0, w, h, 12); g.fill(); }); l.forEach((s, i) => put(g, s, w / 2, 15 + i * 18, 15, '#2a1420')); }), q = clamp((now - N.t0) / 220); this.put(g, p, cx - w / 2, y, clamp(q * 2), q < 1 ? .82 + .18 * back(q) : 1); }
  }
  shade(g, b, dy, a, fn) { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = b * g.q; g.shadowOffsetY = dy * g.q; fn(); g.shadowColor = 'transparent'; g.shadowBlur = g.shadowOffsetY = 0; }
  tipBox(g, cx, y, max, now) {
    const t = this.tp, z = this.M.land ? 15 : 16, k = max + '|' + z; if (t.k !== k) { t.k = k; t.l = wrap(t.text, max - 69, z); t.w = Math.ceil(Math.max(...t.l.map(s => wide(s, z))) + 69); t.h = Math.max(36, t.l.length * z * 1.15) + 17; }
    const p = this.bake('tip', t.w, t.h, 22, t.icon + t.text + k, g => { this.shade(g, 18, 6, .35, () => { g.fillStyle = CREAM; rr(g, 0, 0, t.w, t.h, 15); g.fill(); }); this.ico(g, t.icon, 9, (t.h - 1) / 2 - 18, 36, 36); t.l.forEach((s, i) => put(g, s, 54, (t.h - 1) / 2 + (i - (t.l.length - 1) / 2) * z * 1.15, z, '#2a1420', 900, 'left')); }), q = clamp((now - t.t0) / 300); this.put(g, p, cx - t.w / 2, y, clamp(q * 2), q < 1 ? .82 + .18 * back(q) : 1); return t.h;
  }
  title(g, cx, y, max, now) {
    const b = this.big, w = this.M.w, z = this.M.land ? clamp(w * .032, 20, 44) : clamp(w * .066, 23, 46), k = max + '|' + z; if (b.k !== k) { b.k = k; b.l = wrap(b.t, max, z, 400, DISP); b.sl = b.sub ? wrap(b.sub, max - 24, 15, 800) : []; const wm = b.sl.length ? Math.max(...b.sl.map(s => wide(s, 15, 800))) + 24 : 0; b.w = Math.ceil(Math.max(...b.l.map(s => wide(s, z, 400, DISP)), wm)); b.wm = wm; b.th = b.l.length * z * 1.08; b.h = b.th + (wm ? 9 + b.sl.length * 18.75 + 9 : 0); }
    const p = this.bake('big', b.w, b.h, 12, b.t + '|' + b.sub + k, g => {
      const X = b.w / 2, line = (f, d = 0) => b.l.forEach((s, i) => f(s, X, (i + .5) * z * 1.08 + d)); g.lineJoin = 'round'; g.lineWidth = 6.4; line((s, x, y) => put(g, s, x, y, z, 'rgba(29,16,22,.35)', 400, 'center', DISP), 6); g.strokeStyle = CREAM; line((s, x, y) => g.strokeText(s, x, y + put(g, s, x, y, z, null, 400, 'center', DISP))); line((s, x, y) => put(g, s, x, y, z, DARK, 400, 'center', DISP));
      if (b.wm) { g.fillStyle = 'rgba(29,16,22,.82)'; rr(g, X - b.wm / 2, b.th + 9, b.wm, b.sl.length * 18.75 + 9, 11); g.fill(); b.sl.forEach((s, i) => put(g, s, X, b.th + 13 + 9.4 + i * 18.75, 15, CREAM, 800)); }
    }), q = clamp((now - b.t0) / 2100), i = soft(clamp(q / .12)), o = soft(clamp((q - .82) / .18)); this.put(g, p, cx - b.w / 2, y - 24 * o, i * (1 - o), 2.2 - 1.2 * i); return b.h;
  }

  /* ---------- кнопки ведомого бойца ---------- */
  acts(g) {
    const f = this.f, A = this.M.act, s = this.st, a = 1 - .72 * this.dim, K = this.M.keys; for (const [k, ic, pc, kt] of [['atk', this.atkIc, 0, 'J'], ['spec', 'spec', s.spec, 'K'], ['blk', 'block', s.blk, 'L']]) {
      const { x, y, w } = A[k], R = w / 2, dn = this.press === k, p = this.bake('a_' + k, w, w, 5, [ic, pc, dn, K].join(), g => {
        g.translate(R, R); if (dn) g.scale(.93, .93); g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, R + 1.5, 0, TAU); g.stroke(); g.fillStyle = k === 'atk' ? grad(g, -R, w, A1, A2) : 'rgba(77,44,57,.92)'; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); band(g, -R, -R, w, w, R, 5, 'rgba(0,0,0,.32)'); this.ico(g, ic, -w * .31, -w * .31, w * .62, w * .62);
        if (pc > 0) { g.fillStyle = 'rgba(12,4,10,.72)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, -TAU / 4, -TAU / 4 + TAU * pc); g.fill(); } if (K) this.chip(g, { x: R - 21, y: R - 21, w: 19, h: 19 }, kt);
      }); this.put(g, p, x, y, a); if (k === 'atk' && s.ok) { g.globalAlpha = a; C.ringAt(g, x + R, y + R, (R + 3.5) * (dn ? .93 : 1), 7, '#fff3a0'); g.globalAlpha = 1; }
    } if (f.s.cfg.type !== 'duel') this.put(g, this.sq('exit', 'x', false, K ? 'F' : ''), A.exit.x, A.exit.y, a);
  }

  /* ---------- кадр ---------- */
  ready() { const a = this.f.api, M = this.M; return M && M.q === a.dpr && M.w === a.w && M.h === a.h || !!(this.M = this.measure()); }
  get titled() { return !!this.big && performance.now() - this.big.t0 < 2200; }
  draw(g, dt) {
    const f = this.f; if (!this.ready()) return; const s = this.st, on = f.pen ? 1 : 0; if (this.dim !== on) { this.dim = clamp(this.dim + (on ? 1 : -1) * (dt || .016) / .12); this.need = true; }
    g.globalAlpha = 1; this.top(g); this.mid(g); if (this.M.groups) this.bottom(g); if (f.hero && !f.s.over) this.acts(g); if (s.front) this.put(g, this.sq('front', 'go', s.front < 0), this.M.act.front.x, this.M.act.front.y);
    const t = performance.now() / 1000; if (s.red && !f.pen) { const r = this.rect('pen')?.r; if (r) this.put(g, this.bake('red', r.w, r.h, 9, '', g => { g.strokeStyle = '#ff3048'; g.lineWidth = 7; rr(g, -3.5, -3.5, r.w + 7, r.h + 7, 23.5); g.stroke(); }), r.x, r.y, .5 - .5 * Math.cos(t * TAU)); }
    // что нажать по подсказке: сама кнопка дышит, вокруг белое и рыжее кольцо
    const H = this.hl && !this.big && this.rect(this.hl); if (H && !(H.c && !f.hero)) { const { x, y, w, h } = H.r, k = 1 + .0225 * (1 - Math.cos(t * TAU)), R = H.c ? w / 2 : H.rad, B = this.M.box, p = this.P.bot, a = this.P['a_' + this.hl], q = this.M.q; if (H.c && a) this.put(g, a, x, y, 1, k); else if (p) g.drawImage(p.c, (x - B.x) * q, (y - B.y) * q, w * q, h * q, x + w / 2 - w * k / 2, y + h / 2 - h * k / 2, w * k, h * k);
      this.put(g, this.bake('hl', w, h, 10, R + '', g => { g.fillStyle = A2; g.beginPath(); g.roundRect(-8, -8, w + 16, h + 16, R + 8); g.roundRect(-4, -4, w + 8, h + 8, R + 4); g.fill('evenodd'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-4.4, -4.4, w + 8.8, h + 8.8, R + 4.4); g.roundRect(0, 0, w, h, R); g.fill('evenodd'); }), x, y, 1, k); }
  }
}
const grow = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + m * 2, h: r.h + m * 2 }), union = L => { const x = Math.min(...L.map(r => r.x)), y = Math.min(...L.map(r => r.y)); return { x, y, w: Math.max(...L.map(r => r.x + r.w)) - x, h: Math.max(...L.map(r => r.y + r.h)) - y }; }, cross = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y }; };
