// Отрисовка боя. Мир плоский: X = x поля, Y = y*KY - высота; масштаб и сдвиг камеры задаёт view.
// Телефону дорога каждая команда холста, поэтому: земля, лужи и упавшие лежат одним слоем (cache.js Floor), тень запечена в кадр бойца,
// полоски здоровья, кольца, стрелы и снег — готовые картинки (Pics), повороты идут через setTransform без save.
import * as C from '../lib/core.js';
import { D } from './content.js';
import { redPart } from './logic.js';
import { plen } from './figures.js';
import { Pics, Floor } from './cache.js';
const { TAU, clamp, lerp, damp, glow, ease } = C, RAD = Math.PI / 180;
export const px = ppu => 64 / ppu;                    // множитель Atlas.draw, чтобы спрайт с ppu пикселей на единицу стал размером мира (единица = 32)
const S60 = px(60), S48 = px(48), S46 = px(46), S44 = px(44), S56 = px(56), S40 = px(40);
const GEAR = { miner: ['pick', 0], scribe: ['quill', 0], sword: ['sword', 0], archer: [0, 'bow'], shield: ['shield', 'spear'], bomber: ['bomb', 0], berserk: ['axe', 'axe'], priest: ['holy', 0], mage: ['staff', 0], giant: ['club', 0], chief: ['crayon', 0] };
export const SETC = { iron: '#ffffff', gold: '#ffd23d', fire: '#ff8a2b', ice: '#8fe6ff', ghost: '#c49bff', red: '#ff5a5a' };
const OWN1 = new Set(['miner', 'sword', 'archer', 'shield', 'berserk']);
const ATKT = [0, .13, .27, .38], AFT = [.0, .10, .28, .55, .82];
// одноцветная копия атласа втрое мельче: вспышка попадания и лёд. Запечённая в кадр тень (полупрозрачная) в неё не входит
export function sil(at, baked) {
  const w = Math.ceil(at.img.width / 3), h = Math.ceil(at.img.height / 3), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(at.img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let i = 3; i < a.length; i += 4) { a[i - 3] = a[i - 2] = a[i - 1] = 255; if (baked) a[i] = Math.max(0, (a[i] - 122) * 1.92); } g.putImageData(d, 0, 0); return c;
}
const ice = w => { const c = document.createElement('canvas'); c.width = w.width; c.height = w.height; const g = c.getContext('2d'); g.drawImage(w, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#7fdcff'; g.fillRect(0, 0, c.width, c.height); return c; };
function drawSil(g, at, img, n, f, s, a, crop = 0) { const l = at.s[n]; if (!l || !img) return; const r = l[(f | 0) % l.length], k = at.k * s; g.globalAlpha = a; g.drawImage(img, r[0] / 3, r[1] / 3, r[2] / 3, r[3] / 3, r[4] * k, r[5] * k, r[2] * k, r[3] * k); g.globalAlpha = 1; }
const ell = (g, x, y, rx, ry, a = 0, b = TAU) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, a, b); };
const SHADE = 34, MID = 36;                                                      // где кончаются дальние холмы, в долях высоты задника

const FIST = [0, .12, .3, .5, .9, 1.28, 1.38, 1.56];
export class Render {
  constructor(api, art) {
    this.api = api; this.art = art; this.bg = null; this.corpses = []; this.slashes = []; this.v = { cam: 400, k: 1, gy: 400, ky: .62, w: 390, h: 844 }; this.items = []; this.snow = []; this.light = null; this.zoom = 1; this.edge = 0; this.cut = 0; this.pics = new Pics(); this.floor = new Floor(); this.m = [1, 0, 0, 1, 0, 0];
    const c = document.createElement('canvas'); c.width = 64; c.height = 24; const g = c.getContext('2d'), q = g.createRadialGradient(32, 12, 0, 32, 12, 32); g.setTransform(1, 0, 0, .375, 0, 7.5); q.addColorStop(0, 'rgba(16,10,30,.5)'); q.addColorStop(.6, 'rgba(16,10,30,.32)'); q.addColorStop(1, 'rgba(16,10,30,0)'); g.fillStyle = q; g.fillRect(0, -20, 64, 64); this.shadow = c;
    const v = document.createElement('canvas'); v.width = 4; v.height = 64; const vg = v.getContext('2d'), vq = vg.createLinearGradient(0, 0, 0, 64); vq.addColorStop(0, 'rgba(20,10,30,.34)'); vq.addColorStop(1, 'rgba(20,10,30,0)'); vg.fillStyle = vq; vg.fillRect(0, 0, 4, 64); this.shade = v;
  }
  begin(s) { this.corpses.length = this.slashes.length = this.snow.length = 0; this.aim = null; this.floor.reset(s); }
  // подготовка по шагам: первая отрисовка каждой картинки, по одной на кадр, чтобы не было рывка в бою
  warmSteps(bg) {
    const A = this.api; if (!this.pics.q) this.layout(A.w, A.h, A.safe, A.w > A.h); const st = [], P = this.primed ||= new WeakSet(), g = this.api.g, prime = i => { if (!i || P.has(i)) return 0; P.add(i); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .01; g.drawImage(i, 0, 0, 2, 2); g.restore(); return 1; };
    for (const a of [...Object.values(this.art.u), this.art.world]) { if (!P.has(a.img)) st.push(() => (a.w ||= sil(a), prime(a.w), prime(a.img))); }
    for (const k of ['gear', 'icons']) if (this.art[k] && !P.has(this.art[k].img)) st.push(() => prime(this.art[k].img)); for (const i of Object.values(bg || {})) if (!P.has(i)) st.push(() => prime(i)); st.push(() => this.kit()); return st;
  }
  kit() {                                                                        // полоски здоровья и частые мелочи заранее, чтобы лист не менялся в бою
    if (this.kitQ === this.pics.q) return 0; this.kitQ = this.pics.q; for (const w of [26, 38, 44]) for (let n = 0; n <= w; n++) { if (w !== 38) this.hpPic(w, n, 1); this.hpPic(w, n, 0); } for (let i = 0; i < 8; i++) this.starsPic(i); return 1;
  }
  layout(w, h, safe, land) { const v = this.v; v.w = w; v.h = h; v.land = land; const want = land ? clamp(h / 480, .62, 1.35) : clamp(w / 395, .84, 1.35); v.k = want * this.zoom; v.ky = land ? .5 : .8; const lane = D * v.ky * v.k; if (land) v.gy = Math.max(safe.top + 96, h - lane - Math.max(92, h * .24)); else v.gy = Math.round(clamp(h - lane - 226, safe.top + 210, h * .5)); this.pics.scale(Math.min(2.7, v.k * this.api.dpr)); this.floor.layout(v, this.api.dpr); }
  sx(x) { return (x - this.v.cam) * this.v.k + this.v.w / 2; }
  sy(y, z = 0) { return this.v.gy + (y * this.v.ky - z) * this.v.k; }
  wx(sx) { return (sx - this.v.w / 2) / this.v.k + this.v.cam; }
  wy(sy) { return (sy - this.v.gy) / (this.v.k * this.v.ky); }
  Y(y, z = 0) { return y * this.v.ky - z; }                                      // координата для Fx
  setBg(b) { if (this.bg !== b) { this.bg = b; this.floor.reset(this.floor.s); } }

  /* ---------- задник ----------
     каждая строка экрана закрашивается по возможности один раз: небо только до сплошной части дальних гор, горы до сплошной части холмов, земля от низа холмов */
  back(g, t, m) {
    const v = this.v, b = this.bg, hz = v.gy - 8 * v.k; if (!b) { g.fillStyle = '#2a1a2a'; g.fillRect(-20, -20, v.w + 40, v.h + 40); return; }
    const fs = clamp(hz / 330, .55, 1.45), fw = 672 * fs, fh = 280 * fs, fy = hz - fh + 30 * fs, mh = 168 * fs, my = hz - mh + MID * fs, sw = Math.max(v.w + 40, hz * 1.34), shh = sw * .75, sy = Math.min(0, hz + 10 - shh);
    { const e = clamp((fy + fh * .79 - sy) / shh); g.drawImage(b.sky, 0, 0, b.sky.width, b.sky.height * e, (v.w - sw) / 2 - (v.cam - 1000) * .004, sy, sw, shh * e); }
    { const e = clamp((my + mh * .69 - fy) / fh), x0 = -(((v.cam * v.k * .22 + t * 2) % fw) + fw) % fw; for (let x = x0 - (x0 > -20 ? fw : 0); x < v.w + 20; x += fw) if (x + fw > -20) g.drawImage(b.far, 0, 0, b.far.width, b.far.height * e, x, fy, fw + 1, fh * e); }
    const f = this.floor, a = m.a, low = my + mh * .99 - 1; g.setTransform(1, 0, 0, 1, 0, 0); f.draw(g, m.e + a * (v.w / 2 - v.cam * v.k), m.f + a * hz, a * v.k / f.q, m.f + a * low, Math.min(g.canvas.height, m.f + a * (v.h - this.cut)), g.canvas.width); g.setTransform(a, 0, 0, a, m.e, m.f);
    const mw = 672 * fs, mx = -((v.cam * v.k * .55) % mw + mw) % mw; for (let x = mx - (mx > -20 ? mw : 0); x < v.w + 20; x += mw) if (x + mw > -20) g.drawImage(b.mid, 0, b.mid.height * .15, b.mid.width, b.mid.height * .85, x, my + mh * .15, mw + 1, mh * .85);
  }
  // неподвижное на земле: трава, топь, тени и круги, лужи. Рисуется в столбец ленты, координаты поля
  base(g, x0, x1) {
    const v = this.v, s = this.floor.s, b = this.bg, hz = v.gy - 8 * v.k, fs = clamp(hz / 330, .55, 1.45), end = v.h / v.k; if (!b) { g.fillStyle = '#2a1a2a'; g.fillRect(x0 - 2, -20, x1 - x0 + 4, end + 40); return; }
    for (let x = Math.floor(x0 / 800) * 800; x < x1; x += 800) for (let y = -8; y < end - v.gy / v.k; y += 499) g.drawImage(b.ground, x, y, 801, 500); g.drawImage(this.shade, x0 - 2, (SHADE * fs - 1) / v.k - 8, x1 - x0 + 4, 26); if (!s) return;
    const on = (x, r) => x + r > x0 && x - r < x1;
    for (const z of s.zones) if (z.k === 'bog' && on(z.x, z.rx + 4)) { g.fillStyle = 'rgba(70,40,96,.5)'; ell(g, z.x, this.Y(z.y), z.rx, z.ry * v.ky); g.fill(); g.strokeStyle = 'rgba(120,80,150,.7)'; g.lineWidth = 3; g.stroke(); }
    for (const [p, r] of this.floor.puds) if (on(p.x, r * 2.4)) this.pud(g, p, r);
    for (const f of s.flags) if (on(f.x, 44)) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; ell(g, f.x, this.Y(f.y), 40, 40 * v.ky); g.stroke(); this.shad(g, f.x, this.Y(f.y), 50); }
    for (const m of s.mines) if (on(m.x, 90)) this.shad(g, m.x, this.Y(m.y), m.big ? 170 : 110); for (const u of [s.st0, s.st1]) if (u && on(u.x, 80)) this.shad(g, u.x, this.Y(u.y) + 2, 150);
  }
  pud(g, p, r, q = 1) { const k = S40 * r / 25 * (.6 + .4 * q); this.art.world.draw(g, 'pud_k', (p.x | 0) % 4, p.x, this.Y(p.y), k, k, 0, .88 * q); }
  // лужи печатаются в землю один раз, упавшие бойцы тоже; высохшие тают вместе со слоем
  floorStep(g, s, dt) {
    const F = this.floor, v = this.v, t = this.t; if (F.s !== s) F.reset(s); if (F.mines !== s.mines.length) { F.mines = s.mines.length; F.col.fill(-1e9); } F.update(v.cam, v.w / v.k, dt, this.bs ||= (g, a, b) => this.base(g, a, b)); const live = this.fresh ||= []; live.length = 0; this.tick = (this.tick || 0) + 1; for (const u of s.units) if (!u._l) { u._l = 1; if (u.boss) { if (!this.art.u[u.boss]) this.art.want?.(u.boss); } else if (!u.b.fix) this.sheet(u.k, u.tm); }
    for (const p of s.puds) { p._k = this.tick; const age = t - (p._b ??= t), r = F.puds.get(p); if ((p.t ?? 9) < 2 && r) continue; if (age < .25 || !F.open && !r) { live.push(p); continue; } if (r && (p.r < r + 1.5 || !F.open)) continue; F.puds.set(p, p.r); if (Math.abs(p.x - v.cam) < v.w / v.k / 2 + 200) { const put = (g, q, X, Y) => { g.setTransform(q, 0, 0, q, X - p.x * q, Y); this.pud(g, p, p.r); }; if (!F.stamp(p.x, p.r * 2.4, put, true)) F.stale(p.x, p.r * 2.4); } }
    for (const [p, r] of F.puds) if (p._k !== this.tick || (p.t ?? 9) < 2) { F.puds.delete(p); F.stale(p.x, r * 2.4); }
  }
  shad(g, x, y, w, a = 1) { const q = g.globalAlpha; g.globalAlpha = q * a; g.drawImage(this.shadow, x - w / 2, y - w * .19, w, w * .38); g.globalAlpha = q; }

  /* ---------- бойцы ---------- */
  frame(u, at) {                                                                 // [имя, кадр]
    const a = u.act, has = n => at.frames(n); let an = u.an, f = 0;
    if (u.an === 'atk' || u.an === 'spec' || a && !u.blk && u.an !== 'aim') {
      if (a) { an = a.k === 'spec' ? 'spec' : 'atk'; const n = a.n || 0; if (an === 'atk' && n && has('atk' + (n + 1))) an = 'atk' + (n + 1); if (!has(an)) an = 'atk'; const c = has(an), pre1 = an === 'spec' ? 3 : c >= 9 ? 4 : Math.max(1, Math.round(c * .45)); if (!a.hit) f = Math.min(pre1 - 1, a.t / Math.max(.01, a.w) * pre1 | 0); else { const q = (a.t - a.w) / Math.max(.05, a.p - a.w); f = pre1 + Math.min(c - pre1 - 1, q * (c - pre1) | 0); if (a.k !== 'spec' && c >= 9) { f = 4; for (let i = 1; i < 5; i++) if (q > AFT[i]) f = 4 + i; } } return [an, f]; }
      an = 'idle';
    }
    if (u.spin > 0) { const c = has('spec'); return ['spec', (u.at * 22 | 0) % c]; }
    if (u.dash) return [has('spec') ? 'spec' : 'atk', 3]; if (u.jump) return [has('atk3') ? 'atk3' : 'atk', 3];
    if (an === 'walk') { const c = has('walk') || 1; return ['walk', ((u.mvd || 0) / (u.k === 'giant' ? 15 : u.b.r > 18 ? 9 : 7.6) | 0) % c]; }
    if (an === 'stun') { const c = has('hit') || 1; return [has('hit') ? 'hit' : 'idle', (u.at * 6 | 0) % c]; }
    if (an === 'hit') return ['hit', u.at > .1 ? 1 : 0]; if (an === 'block') return [has('block') ? 'block' : 'idle', u.at > .08 ? 1 : 0]; if (an === 'aim') return ['atk', u.k === 'archer' ? 3 : 2];
    if (u.brace > 0 && has('spec')) return ['spec', 4]; if (u.hitT && u.hitT + .16 > this.t && has('hit')) return ['hit', 0];
    if (an === 'mine' && has('mine')) return ['mine', (u.at / 1.5 * 6 | 0) % has('mine')]; if (an === 'win' && has('win')) return ['win', ((u.at + u.id * .13) * 6 | 0) % has('win')];
    const c = has('idle') || 1; return ['idle', ((u.at + u.id * .37) * 5 | 0) % c];
  }
  sheet(k, tm) {                                                                 // [атлас, имя атласа, масштаб]; чего нет в памяти, догружается
    const M = this.shs ||= new Map(), key = tm ? 'r' + k : k; let q = M.get(key); if (!q) M.set(key, q = [null, k === 'chief' ? 'r_mage' : GEAR[k] ? (tm ? 'r_' : 'b_') + k : k, k === 'giant' ? px(80) * 1.72 : k === 'chief' ? S60 * 1.3 : GEAR[k] ? S60 : S48]); q[0] = this.art.u[q[1]]; if (!q[0]) this.art.want?.(q[1]); return q;
  }
  // матрица «точка на поле, поворот, отражение» поверх общей; дальше кадр рисуется от 0,0
  mat(g, x, y, sx, sy, rot = 0) { const w = this.w, c = rot ? Math.cos(rot) : 1, s = rot ? Math.sin(rot) : 0, m = this.m, k = w.a; m[0] = k * c * sx; m[1] = k * s * sx; m[2] = -k * s * sy; m[3] = k * c * sy; m[4] = k * x + w.e; m[5] = k * y + w.f; g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); }
  field(g) { const w = this.w; g.setTransform(w.a, 0, 0, w.a, w.e, w.f); }
  hand(g, n, f, x, y, S, ang) {                                                  // оружие в руке: положение задано в осях бойца
    const A = this.art.gear, l = A.s[n]; if (!l) return; const r = l[(f | 0) % l.length], m = this.m, k = A.k, c = Math.cos(ang * RAD) * S, s = Math.sin(ang * RAD) * S; g.setTransform(m[0] * c + m[2] * s, m[1] * c + m[3] * s, m[2] * c - m[0] * s, m[3] * c - m[1] * s, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]); g.drawImage(A.img, r[0], r[1], r[2], r[3], r[4] * k, r[5] * k, r[2] * k, r[3] * k); this.far = 1;
  }
  body(g, at, name, an, f, S, k, set, o = {}) {                                  // тело и оружие в точке 0,0 текущей матрицы лицом вправо
    const fly = an === 'fly', r = GEAR[k] && this.art.rig[name + '_' + (fly ? at.s.atk3 ? 'atk3' : 'atk' : an)]?.[fly ? 3 : f], G = GEAR[k], st = name[0] === 'r' ? 'red' : set || 'iron', ge = this.art.gear; this.far = 0;
    if (r && G[1]) { const bow = G[1] === 'bow'; this.hand(g, G[1] + '_' + st, bow ? o.pull ?? r[6] : 0, r[3] * S, r[4] * S, S, o.ang ?? r[5]); }
    if (o.load) this.hand(g, 'sack', 0, -13, -46, S60 * .9, 0); if (this.far) { const m = this.m; g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); }
    const l = at.s[an]; if (l) { const q = l[Math.max(0, f | 0) % l.length], z = at.k * S, h = o.air ? Math.min(q[3], Math.max(1, 1 - q[5])) : q[3]; g.drawImage(at.img, q[0], q[1], q[2], h, q[4] * z, q[5] * z, q[2] * z, h * z); }
    if (r && G[0] && !(k === 'bomber' && (an === 'atk' || an === 'spec') && f >= 4)) this.hand(g, G[0] + '_' + st, 0, r[0] * S, r[1] * S, S, o.angF ?? r[2]);
  }
  // боец в меню: x, y и z в точках экрана
  figure(g, k, x, y, an, f, z, set, o) { const [at, n, S0] = this.sheet(k, 0); if (!at) return; const m = g.getTransform(); this.w = { a: m.a, e: m.e, f: m.f }; this.mat(g, x, y, o?.flip ? -1 : 1, 1); this.body(g, at, n, an, f, S0 * z, k, set, o); g.setTransform(m); }
  hpPic(w, n, tm) { const h = w === 38 ? 5.5 : 4; return this.pics.get('hp' + w + '_' + n + (tm ? 'r' : 'b'), 0, 0, w + 3, h + 3, g => { g.fillStyle = 'rgba(18,10,24,.78)'; g.fillRect(0, 0, w + 3, h + 3); g.fillStyle = tm ? '#ff4a5e' : n / w > .35 ? '#53e08a' : '#ffb52e'; g.fillRect(1.5, 1.5, n, h); }); }
  starsPic(i) { return this.pics.get('stars' + i, -22, -12, 44, 24, g => { for (let j = 0; j < 3; j++) { const a = i / 8 * 2.094 + j * 2.094; this.star(g, Math.cos(a) * 15, Math.sin(a) * 4, 4.4, '#ffe45a'); } }); }
  unit(g, s, u, hero) {                                                          // матрица поля стоит при входе и при выходе
    const [at, name, S0] = this.sheet(u.k, u.tm), P = this.pics; if (!at) { this.shad(g, u.x, this.Y(u.y), u.b.r * 3.4, .9); return; } const S = S0 * (u.elite ? 1.18 : 1), x = u.x, y = this.Y(u.y); let z = u.z || 0, [an, f] = this.frame(u, at); const rise = u.rise > 0 ? clamp(1 - u.rise / .5) : 1, born = u._b === undefined ? (u._b = this.t, 0) : clamp((this.t - u._b) / .28), gh = u.b.set === 'ghost' && !u.tm ? .82 : 1;
    if (u.jump) { z += Math.sin(clamp(u.jump.t / (u.jump.T || .5)) * Math.PI) * 46; if (at.s.fly) { an = 'fly'; f = 0; } } const bare = an === 'hit' || an === 'die' || an === 'fly', air = z > 1; if (bare || air) this.shad(g, x, y, u.b.r * 3.4 * (1 - z * .004), .9 * rise);
    if (hero) P.draw(g, P.get('hero', -27, -14, 54, 28, g => { g.strokeStyle = '#ffd84a'; g.lineWidth = 3; ell(g, 0, 0, 24, 11); g.stroke(); }), x, y);
    if (u.rage > 0) { g.globalAlpha = .62; g.drawImage(glow('#ff6a1f', 32), x - 30, y - 60, 60, 74); g.globalAlpha = 1; }
    const sq = born < 1 ? ease.back(born) : 1, aim = hero && this.aim && u.k === 'archer' ? this.aim : null; if (gh < 1) g.globalAlpha = gh; this.mat(g, x, y - z, u.d * (born < 1 ? 2 - sq : 1), Math.max(.05, sq) * rise, u.an === 'stun' ? Math.sin(this.t * 30 + u.id) * .03 : 0);
    const o = this.bo; o.load = u.load; o.air = air && !bare; o.pull = aim ? Math.round(aim.pw * 4) : undefined; o.ang = aim ? -Math.atan2(-aim.y, Math.abs(aim.x)) / RAD : undefined; this.body(g, at, name, an, f, S, u.k, u.b.set, o); g.globalAlpha = 1;
    const fl = u.hitT && this.t - u.hitT < .09, cold = u.slow > 0 || u.root > 0; if (fl && this.api.quality > .5 || cold) { const m = this.m; g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); if (fl) drawSil(g, at, at.w, an, f, S, .85); else drawSil(g, at, at.i ||= at.w && ice(at.w), an, f, S, .5); }
    this.field(g); const H = u.b.h;
    if (u.k === 'chief' || u.elite) this.art.icons.draw(g, 'i_crown', 0, x - (u.d > 0 ? 1 : -1), y - z - H * (u.elite ? 1.2 : 1) - 16 + Math.sin(this.t * 3 + u.id) * 1.5, .34);
    if (u.stun > .25 || u.an === 'stun') P.draw(g, this.starsPic((this.t * 5 + u.id) / 2.094 * 8 & 7), x, y - z - H - 6);
    if (u.bless > 0) { const rx = u.b.r * 1.7, ry = H * .62; P.draw(g, P.get('bless' + u.k + u.tm, -rx - 2, -ry - 2, rx * 2 + 4, ry * 2 + 4, g => { g.strokeStyle = 'rgba(255,236,150,.85)'; g.lineWidth = 2.5; ell(g, 0, 0, rx, ry); g.stroke(); }), x, y - z - H * .5); }
    if (u.root > 0 && u.slow <= 0) for (const q of [-8, 8]) this.art.world.draw(g, 'staple', 0, x + q, y - 2, S48 * .8);
    if (u.open > 0) { const p = P.get('open', -18, -18, 36, 36, g => { g.strokeStyle = '#ffe45a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 16, 0, 4.4); g.stroke(); }), k = 1 + Math.sin(this.t * 12) * .19; C.blit(g, p.c, p.X, p.Y, p.W, p.H, p.x, p.y, p.w, p.h, x, y - z - H * .55, this.t * 4, k, k); }
    if (u.burn > 0) this.art.world.draw(g, 'flame', this.t * 12 + u.id, x, y - z - H * .25, S56 * .62 * (.9 + Math.sin(this.t * 17 + u.id) * .1), S56 * .62, 0, .9);
    if (u.flee > 0) this.mark(g, x, y - z - H - 14);
    if ((u.hp < u.mhp - .5 || hero) && !u.boss && !u.b.fix) { const w = u.k === 'giant' ? 44 : hero ? 38 : 26, by = y - z - H - (u.k === 'giant' ? 22 : 10); P.draw(g, this.hpPic(w, Math.ceil(w * clamp(u.hp / u.mhp)), u.tm), x - w / 2 - 1.5, by - 1.5); }
  }
  star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  mark(g, x, y) { this.pics.draw(g, this.pics.get('mark', -5, -13, 10, 22, g => { g.fillStyle = '#ff4a5e'; g.beginPath(); g.moveTo(-4, -12); g.lineTo(4, -12); g.lineTo(1.6, 0); g.lineTo(-1.6, 0); g.fill(); g.beginPath(); g.arc(0, 5, 2.6, 0, TAU); g.fill(); }), x, y); }
  die(u, e, fly) { if (this.corpses.length > 46) this.corpses.shift(); this.corpses.push({ u, k: u.k, tm: u.tm, x: u.x, y: u.y, d: u.d, t: 0, vx: (e.dir || -u.d) * (40 + (e.kb || 0) * .5), z: u.z || 0, vz: fly ? 190 : 60, el: u.elite }); }
  corpse(g, c) {                                                                 // падает как обычный кадр, упав, впечатывается в землю
    const [at, , S0] = this.sheet(c.k, c.tm), n = at?.frames('die'); if (!n) { c.done = 1; return; } const f = Math.min(n - 1, clamp(c.t / .62) * n | 0), y = this.Y(c.y), S = S0 * (c.el ? 1.18 : 1);
    if (c.t >= .66 && c.z <= .5 && this.floor.open) { this.floor.stamp(c.x, 70, (q, k, X, Y) => { q.setTransform(k, 0, 0, k, X, Y + y * k); this.shad(q, 0, 0, 44, .6); q.setTransform(k * c.d, 0, 0, k, X, Y + y * k); at.draw(q, 'die', n - 1, 0, 0, S); }); c.done = 1; }
    this.shad(g, c.x, y, 44, .6); this.mat(g, c.x, y - c.z, c.d, 1); if (c.t < .08) drawSil(g, at, at.w, 'die', f, S, 1); else at.draw(g, 'die', f, 0, 0, S); this.field(g);
  }

  /* ---------- нарисованное ---------- */
  spikes(o) {                                                                    // раскладка шипов по линии, один раз
    if (o._sp) return o._sp; const l = [], P = o.pts, st = 15; let d = 0, i0 = 0; const R = C.rng(o.id * 13 + 5); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], (b[1] - a[1]) * .8) || .01; while (d <= L) { const t = d / L; l.push({ x: a[0] + (b[0] - a[0]) * t + (R() - .5) * 5, y: a[1] + (b[1] - a[1]) * t + (R() - .5) * 4, f: R() * 6 | 0, s: .85 + R() * .4, i: i0++ }); d += st; } d -= L; } return o._sp = l;
  }
  spike(g, o, q) {
    const n = o._sp.length, gr = clamp((o.t - q.i / n * .16) / .2), h = gr < 1 ? ease.back(gr) : 1, hp = o.hp / o.mhp, end = clamp((o.dur - o.t) / 1.2), H = Math.max(.02, h * (.6 + .4 * hp) * (.35 + .65 * end)), kind = o.tm ? 'r' : o.fire > 0 ? 'f' : 'k', sh = o.hitT && this.t - o.hitT < .12 ? Math.sin(this.t * 90) * 2 : 0;
    this.art.world.draw(g, 'spike_' + kind, q.f, q.x + sh, this.Y(q.y), S56 * q.s * 1.05, S56 * q.s * 1.05 * H); if (o.fire > 0 && q.i % 2 === 0) this.art.world.draw(g, 'flame', this.t * 12 + q.i, q.x, this.Y(q.y) - 6, S56 * .7, S56 * .7 * H, 0, .85);
  }
  ground(g, s) {                                                                 // всё, что лежит на земле и меняется
    const W = this.art.world, v = this.v, L = this.wx(-80), R = this.wx(v.w + 80), t = this.t;
    for (const z of s.zones) {
      if (z.k === 'bog') { if (z.x + z.rx < L || z.x - z.rx > R || this.api.quality < .5) continue; const d = C.disc('#a078be'); for (let i = 0; i < 4; i++) { const q = (t * .5 + i * .27 + z.x) % 1, r = 2 + q * 6; g.globalAlpha = (1 - q) * .6; g.drawImage(d, z.x + Math.cos(i * 2.4 + z.x) * z.rx * .6 - r, this.Y(z.y) + Math.sin(i * 1.9) * z.ry * v.ky * .5 - r, r * 2, r * 2); } g.globalAlpha = 1; }
      else if (z.k === 'slip') { g.globalAlpha = clamp(z.t); W.draw(g, 'pud_k', 1, z.x, this.Y(z.y), S40 * 2.2, S40 * 2.2, 0, .8); g.globalAlpha = 1; }
      else if (z.k === 'cut') { const Y0 = this.Y(-10), Y1 = this.Y(D + 14); if (z.wait > 0) { g.setLineDash([12, 9]); g.lineDashOffset = -t * 60; g.strokeStyle = '#ff3048'; g.lineWidth = 4; g.beginPath(); g.moveTo(z.x, Y0); g.lineTo(z.x, Y1); g.stroke(); g.setLineDash([]); } else { const w = z.w * clamp(Math.min(1, (z.T + .3 - z.t) * 6, z.t * 2)); g.fillStyle = '#fff8ea'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(z.x - w - 4 + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(z.x + w + 4 + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); g.fill(); g.fillStyle = '#160c18'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(z.x - w + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(z.x + w + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); g.fill(); } }
      else if (z.k === 'fire') { const Y0 = this.Y(0), H = this.Y(D) - Y0, w8 = z.wait > 0, P = this.pics, rx = z.w * 1.3, ry = H * .66, yc = Y0 + H * .54; g.globalAlpha = w8 ? .6 + .35 * Math.sin(t * 16) : Math.min(1, z.t) * .85; const pic = P.get('burn' + +w8, -64, -64, 128, 128, g => { const G = g.createRadialGradient(0, 0, 0, 0, 0, 63), c = w8 ? '255,74,30' : '255,128,34'; G.addColorStop(0, `rgba(${c},.75)`); G.addColorStop(.55, `rgba(${c},.5)`); G.addColorStop(1, `rgba(${c},0)`); g.fillStyle = G; g.fillRect(-64, -64, 128, 128); }); g.save(); g.translate(z.x, yc); g.scale(rx / 64, ry / 64); P.draw(g, pic, 0, 0); g.restore(); if (w8) { g.globalAlpha = .9; g.setLineDash([10, 8]); g.lineDashOffset = -t * 40; g.strokeStyle = '#ff6a2a'; g.lineWidth = 3; g.beginPath(); g.ellipse(z.x, yc, z.w, H * .46, 0, 0, TAU); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
      else if (z.k === 'seal') { const q = 1 - z.t / 1.1; g.strokeStyle = z.tm ? '#ff5a4a' : '#8fe6ff'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(z.x, this.Y(z.y), z.r, z.r * v.ky, 0, 0, TAU); g.stroke(); g.globalAlpha = .28; g.fillStyle = g.strokeStyle; g.beginPath(); g.ellipse(z.x, this.Y(z.y), z.r * q, z.r * q * v.ky, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const a = t * 1.5 + i * 4 * TAU / 5, b = t * 1.5 + (i * 4 + 4) * TAU / 5; g.beginPath(); g.moveTo(z.x + Math.cos(a) * z.r * .8, this.Y(z.y) + Math.sin(a) * z.r * .8 * v.ky); g.lineTo(z.x + Math.cos(b) * z.r * .8, this.Y(z.y) + Math.sin(b) * z.r * .8 * v.ky); g.stroke(); } }
      else if (z.k === 'mark') this.tele(g, z);
    }
    for (const p of this.fresh) if (p.x > L && p.x < R) this.pud(g, p, p.r, clamp((t - p._b) / .25));
    for (const p of s.puds) if (p.c > 0 && p.x > L && p.x < R) { const n = Math.max(1, Math.round(clamp(p.c) * 16)), c = p.own === 1 ? '#ff5a6e' : '#7fb4ff', q = this.pics.get('cap' + n + c, -32, -26, 64, 52, g => { g.strokeStyle = c; g.lineWidth = 3; ell(g, 0, 0, 30, 30 * v.ky, -Math.PI / 2, -Math.PI / 2 + TAU * n / 16); g.stroke(); }); this.pics.draw(g, q, p.x, this.Y(p.y), p.r / 25); }
    for (const o of s.dr) {
      const col = o.tm ? '#ff4058' : '#5f93ff';
      if (o.k === 'ring') { const a = clamp(o.t / .3) * clamp((o.dur - o.t) / .6), Yc = this.Y(o.y); g.fillStyle = o.green ? 'rgba(110,60,230,.2)' : 'rgba(255,120,30,.2)'; g.globalAlpha = a; g.beginPath(); g.ellipse(o.x, Yc, o.rx, o.ry * v.ky, 0, 0, TAU); g.fill(); g.lineWidth = 8; g.strokeStyle = 'rgba(30,12,16,.7)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ffb03a'; g.stroke(); g.globalAlpha = 1; }
      else if (o.k === 'vortex') {                                              // воронка — одна картинка, крутится в сплюснутых осях
        const p = this.pics.get('vortex', -104, -104, 208, 208, g => { g.globalAlpha = .5; g.fillStyle = '#1b1238'; g.beginPath(); g.arc(0, 0, 95, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.strokeStyle = i % 2 ? '#8f6aff' : '#0e0a20'; g.lineWidth = i % 2 ? 2.4 : 5.6; g.beginPath(); for (let j = 0; j <= 28; j++) { const q = j / 28, A = i * TAU / 4 + q * 3.6, r = 100 * (1 - q * .96); g.lineTo(Math.cos(A) * r, Math.sin(A) * r); } g.stroke(); } }, .8);
        const w = this.w, k = w.a * o.r / 100, c = Math.cos(-t * 6.5) * k, n = Math.sin(-t * 6.5) * k; g.globalAlpha = clamp(o.t / .25) * clamp((o.dur - o.t) / .4); g.setTransform(c, n * v.ky, -n, c * v.ky, w.a * o.x + w.e, w.a * this.Y(o.y) + w.f); this.pics.draw(g, p, 0, 0); this.field(g); g.globalAlpha = 1; }
      else if (o.k === 'banner') { const a = clamp(o.t / .3) * clamp((o.dur - o.t) / .8); g.globalAlpha = a * .16; g.fillStyle = col; g.beginPath(); g.ellipse(o.x, this.Y(o.y), o.r, o.r * v.ky, 0, 0, TAU); g.fill(); g.globalAlpha = a * .9; g.setLineDash([10, 8]); g.lineDashOffset = -t * 22; g.strokeStyle = col; g.lineWidth = 3; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
      else if (o.k === 'trap') { const a = clamp(o.t / .2), k = S44 * o.sz / 26 * ease.back(a) * .62; W.draw(g, 'trap', o.t > o.arm ? 1 : 0, o.x, this.Y(o.y), k, k, 0, o.tm ? .85 : 1); }
      else if (o.k === 'charge') { const q = o.t / o.dur; g.globalAlpha = 1 - q; const [ax, ay] = o.a, [bx, by] = o.b, X = bx - ax, Yy = this.Y(by) - this.Y(ay), l = Math.hypot(X, Yy) || 1; for (let i = 0; i < 5; i++) { const p = (q * 1.6 + i / 5) % 1, x = ax + X * p, y = this.Y(ay) + Yy * p, nx = X / l, ny = Yy / l; g.strokeStyle = i % 2 ? '#ffd23d' : '#ff7a1f'; g.lineWidth = 7; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - nx * 16 - ny * 20, y - ny * 16 + nx * 20); g.lineTo(x, y); g.lineTo(x - nx * 16 + ny * 20, y - ny * 16 - nx * 20); g.stroke(); } g.globalAlpha = 1; }
    }
  }
  tele(g, z) {                                                                   // красный знак будущего удара: заливка доходит до края в момент удара
    const v = this.v, q = clamp(1 - z.t / z.T), Y = this.Y(z.y), p = .5 + .5 * Math.sin(this.t * 18), a = z.silent ? .5 : 1; g.lineWidth = 3.5; g.strokeStyle = q > .8 && p > .5 ? '#ffffff' : '#ff3048'; g.fillStyle = '#ff3048';
    if (z.sh === 'disc') { g.globalAlpha = .13 * a; g.beginPath(); g.ellipse(z.x, Y, z.r, z.r * v.ky, 0, 0, TAU); g.fill(); g.globalAlpha = a; g.stroke(); g.globalAlpha = .34 * a; g.beginPath(); g.ellipse(z.x, Y, z.r * q, z.r * q * v.ky, 0, 0, TAU); g.fill(); }
    else if (z.sh === 'ring') { g.globalAlpha = .24; g.beginPath(); g.ellipse(z.x, Y, z.r, z.r * v.ky, 0, 0, TAU); g.ellipse(z.x, Y, z.r0, z.r0 * v.ky, 0, 0, TAU, true); g.fill(); g.globalAlpha = 1; g.beginPath(); g.ellipse(z.x, Y, z.r, z.r * v.ky, 0, -Math.PI / 2, -Math.PI / 2 + TAU * q); g.stroke(); g.strokeStyle = '#7fe08a'; g.beginPath(); g.ellipse(z.x, Y, z.r0, z.r0 * v.ky, 0, 0, TAU); g.stroke(); }
    else if (z.sh === 'row') { const x0 = Math.min(z.x, z.x2), w = Math.abs(z.x2 - z.x), y0 = this.Y(z.y - z.w), h = z.w * 2 * v.ky; g.globalAlpha = .15 * a; g.fillRect(x0, y0, w, h); g.globalAlpha = .32 * a; g.fillRect(z.x2 > z.x ? z.x : z.x - w * q, y0, w * q, h); g.globalAlpha = a; g.strokeRect(x0, y0, w, h); }
    else if (z.sh === 'col') { const y0 = this.Y(0), h = this.Y(D) - y0, w = z.w || 40; g.globalAlpha = .15; g.fillRect(z.x - w, y0, w * 2, h); g.globalAlpha = .34; g.fillRect(z.x - w * q, y0, w * 2 * q, h); g.globalAlpha = 1; g.strokeRect(z.x - w, y0, w * 2, h); } g.globalAlpha = 1;
  }
  red(g, s) {                                                                    // недорисованное врагом
    for (const r of s.red) { const P = redPart(r), p = .5 + .5 * Math.sin(this.t * 9); g.lineCap = g.lineJoin = 'round'; for (const [w, c, a] of [[15, '#fff3dc', .85], [9, '#5a0614', 1], [5, '#ff3048', 1]]) { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [x, y] of P) g.lineTo(x, this.Y(y)); g.stroke(); } const e = P[P.length - 1]; g.globalAlpha = .4 + .5 * p; g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); for (const [x, y] of r.pts) g.lineTo(x, this.Y(y)); g.setLineDash([3, 8]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; this.art.gear.draw(g, 'crayon_red', 0, e[0], this.Y(e[1]), S60 * 1.1, S60 * 1.1, .5 + Math.sin(this.t * 30) * .12); }
  }
  arrowPic(set, crit) { return this.pics.get('arrow' + set + (crit ? '!' : ''), crit ? -64 : -42, -9, crit ? 100 : 78, 18, g => { g.strokeStyle = crit ? '#ffd84a' : 'rgba(255,255,255,.55)'; g.lineWidth = crit ? 4 : 2; g.beginPath(); g.moveTo(-18, 0); g.lineTo(crit ? -62 : -40, 0); g.stroke(); this.art.world.draw(g, 'arrow_' + set, 0, 0, 0, S56); }); }
  projs(g, s, L, R) {
    const W = this.art.world, l = s.proj, on = p => p.x > L && p.x < R; g.globalAlpha = .35; for (const p of l) if (on(p)) g.drawImage(this.shadow, p.x - 9, this.Y(p.y) - 3, 18, 7); g.globalAlpha = 1; let add = 0;
    for (const p of l) if (on(p) && (p.k === 'orb' || p.k === 'arrow' && (p.set === 'fire' || p.ice))) { if (!add) { add = 1; g.globalCompositeOperation = 'lighter'; } const orb = p.k === 'orb', c = orb ? p.tm ? '#ff6a4a' : SETC[p.set] && p.set !== 'iron' ? SETC[p.set] : '#6fd6ff' : p.ice ? '#8fe6ff' : '#ff8a2b', r = orb ? 26 : 14; g.drawImage(glow(c, 32), p.x - r, this.Y(p.y, p.z) - r, r * 2, r * 2); } if (add) g.globalCompositeOperation = 'source-over';
    for (const p of l) if (on(p)) { const Y = this.Y(p.y, p.z), a = Math.atan2((p.vy || 0) * this.v.ky - (p.vz || 0), p.vx);
      if (p.k === 'arrow') { const q = this.arrowPic(p.tm ? 'r' : p.set === 'iron' || !p.set ? 'b' : p.set, p.crit), k = p.hero ? 1.25 : 1; C.blit(g, q.c, q.X, q.Y, q.W, q.H, q.x, q.y, q.w, q.h, p.x, Y, a, k, k); }
      else if (p.k === 'bomb') this.art.gear.draw(g, 'bomb_' + (p.tm ? 'red' : p.set || 'iron'), 0, p.x, Y + 4, S60 * (p.big ? 1.6 : 1), S60 * (p.big ? 1.6 : 1), p.t * 9 * Math.sign(p.vx)); else if (p.k === 'orb') W.draw(g, p.tm ? 'orb_r' : 'orb_b', this.t * 14, p.x, Y, S48, S48);
      else if (p.k === 'staple') W.draw(g, 'staple', 0, p.x, Y, S48 * 1.3, S48 * 1.3, a + 1.57); else if (p.k === 'tack') W.draw(g, 'tack', 0, p.x, Y, S48, S48, p.t * 12); else W.draw(g, p.tm ? 'glob' : 'globb', 0, p.x, Y, S48 * .9, S48 * .9, a); }
  }
  statue(g, s, u) {
    const st = u.hp <= 0 ? 3 : u.hp < u.mhp * .34 ? 2 : u.hp < u.mhp * .67 ? 1 : 0, n = u.tm ? 'st_r' : 'st_b', Y = this.Y(u.y), k = S46, hit = u.hitT && this.t - u.hitT < .14, W = this.art.world; this.mat(g, u.x + (hit ? Math.sin(this.t * 80) * 2.5 : 0), Y, 1, 1); W.draw(g, n, st, 0, 0, k); if (hit && this.t - u.hitT < .07) drawSil(g, W, W.w, n, st, k, .55); this.field(g); if (st === 3) return;
    const w = 104, by = Y - 236; g.fillStyle = 'rgba(18,10,24,.8)'; g.fillRect(u.x - w / 2 - 2.5, by - 2.5, w + 5, 13); g.fillStyle = u.tm ? '#ff4a5e' : '#4f9dff'; g.fillRect(u.x - w / 2, by, w * clamp(u.hp / u.mhp), 8); g.fillStyle = 'rgba(18,10,24,.9)'; for (const q of [.34, .67]) g.fillRect(u.x - w / 2 + w * q - 1, by, 2, 8); if (u.hard > 0) { g.strokeStyle = '#ffe45a'; g.lineWidth = 3; g.beginPath(); g.ellipse(u.x, Y - 100, 74, 118, 0, 0, TAU); g.globalAlpha = .5 + .3 * Math.sin(this.t * 8); g.stroke(); g.globalAlpha = 1; }
  }
  flag(g, s, f) {
    const Y = this.Y(f.y), n = f.own === 0 ? 'flag_b' : f.own === 1 ? 'flag_r' : 'flag_n', a = Math.abs(f.v), W = this.art.world; if (a > .02 && a < .995 || f.own < 0 && a > .02) { g.strokeStyle = f.v < 0 ? '#3f8cff' : '#ff4058'; g.lineWidth = 6; ell(g, f.x, Y, 40, 40 * this.v.ky, -Math.PI / 2, -Math.PI / 2 + TAU * a); g.stroke(); }
    const j = f._j ? clamp((this.t - f._j) / .4) : 1, k = S44 * .92; W.draw(g, n, this.t * 9 + f.i * 2, f.x, Y, k, k * (j < 1 ? ease.back(j) : 1)); if (s.T[0].rally === f.i) this.art.icons.draw(g, 'i_def', 0, f.x, Y - 142 + Math.sin(this.t * 4) * 3, .5);
  }

  /* ---------- кадр ---------- */
  draw(g, s, fx, dt, o = {}) {
    this.t = s.t; this.bo ||= {}; const v = this.v, L = this.wx(-140), R = this.wx(v.w + 140), it = this.items, m = g.getTransform(); this.itN = 0; this.rt = (this.rt || 0) + dt; this.floorStep(g, s, dt); this.back(g, this.rt, m);
    this.w = { a: m.a * v.k, e: m.e + m.a * (v.w / 2 - v.cam * v.k), f: m.f + m.a * v.gy }; this.field(g); this.ground(g, s);
    const pool = this.pool ||= [], add = (y, f, a, b) => { const q = pool[this.itN] ||= {}; q.y = y; q.f = f; q.a = a; q.b = b; it[this.itN++] = q; }, W = this.art.world;
    for (const m of s.mines) if (m.x > L && m.x < R) add(m.y - 6, 0, m); for (const f of s.flags) if (f.x > L && f.x < R) add(f.y - 2, 1, f);
    for (const u of s.units) { if (u.x < L - 60 || u.x > R + 60 || u.hid && !u.boss) continue; if (u.k === 'gate') { for (let i = 0; i < 8; i++) add(i * D / 7, 2, u, i); } else add(u.y + (u.k === 'cart' ? 12 : 0), 3, u); }
    for (const o of s.dr) { if (o.k === 'wall') for (const q of this.spikes(o)) add(q.y, 4, o, q); else if (o.k === 'ring') { const n = Math.max(8, Math.round((o.rx + o.ry) / 13)); for (let i = 0; i < n; i++) { const a = i / n * TAU + o.id; add(o.y + Math.sin(a) * o.ry, 5, o, a); } } else if (o.k === 'banner') add(o.y, 6, o); }
    for (const z of s.zones) if (z.k === 'fire' && !(z.wait > 0)) for (let i = 0; i < 12; i++) add((i * 67) % D, 7, z, i); for (const c of this.corpses) { if (dt) { c.t += dt * (o.slow || 1); c.x += c.vx * dt; c.vx *= Math.exp(-5 * dt); c.vz -= 620 * dt; c.z = Math.max(0, c.z + c.vz * dt); } if (c.x > L && c.x < R) add(c.y - 4, 8, c); } for (let i = this.corpses.length - 1; i >= 0; i--) { const c = this.corpses[i]; if (c.done || c.t > 1.4) this.corpses.splice(i, 1); }
    it.length = this.itN; it.sort((a, b) => a.y - b.y);
    for (const q of it) switch (q.f) {
      case 0: W.draw(g, q.a.big ? 'mineb' : 'mine', q.a.y > 150 ? 1 : 0, q.a.x, this.Y(q.a.y), S48 * (q.a.big ? 1 : .95)); { const p = (this.t * .7 + q.a.x) % 2; if (p < .5) { const z = Math.sin(p * TAU); this.pics.draw(g, this.pics.get('twinkle', -8, -8, 16, 16, g => this.star(g, 0, 0, 7, '#fff6c8')), q.a.x + 14, this.Y(q.a.y) - 22, z); }; } break;
      case 1: this.flag(g, s, q.a); break;
      case 2: { const u = q.a, st = u.hp < u.mhp * .3 ? 2 : u.hp < u.mhp * .65 ? 1 : 0, sh = u.hitT && this.t - u.hitT < .12 ? Math.sin(this.t * 80 + q.b) * 3 : 0; W.draw(g, 'gate', st, u.x + sh + (q.b % 2) * 6, this.Y(q.y), S48); if (q.b === 7) this.bar(g, u, 70, this.Y(0) - 138); break; }
      case 3: { const u = q.a; if (u.boss) this.boss(g, s, u); else if (u.k === 'statue') this.statue(g, s, u); else if (u.k === 'cart') { this.shad(g, u.x, this.Y(u.y), 130); W.draw(g, u.tm ? 'cart_r' : 'cart_b', (u.mvd || 0) / 3.4 | 0, u.x, this.Y(u.y) + (u.go ? Math.abs(Math.sin(this.t * 9)) * -1.5 : 0), u.tm ? -S48 : S48, S48); this.bar(g, u, 70, this.Y(u.y) - 108); } else this.unit(g, s, u, u.id === s.hero); break; }
      case 4: this.spike(g, q.a, q.b); break;
      case 5: { const o = q.a, a = clamp(o.t / .25) * clamp((o.dur - o.t) / .5); W.draw(g, 'flame', this.t * 12 + q.b * 9, o.x + Math.cos(q.b) * o.rx, this.Y(q.y) + 2, S56 * .95, S56 * .95 * a * (.85 + .2 * Math.sin(this.t * 13 + q.b * 5))); break; }
      case 6: { const o = q.a, a = clamp(o.t / .3), k = S44 * .95; if (o.tm) W.draw(g, 'flag_r', this.t * 9, o.x, this.Y(o.y), k, k * ease.back(a)); else W.draw(g, 'ibanner', this.t * 9, o.x, this.Y(o.y), k, k * ease.back(a) * clamp((o.dur - o.t) / .6)); break; }
      case 7: W.draw(g, 'flame', this.t * 12 + q.b * 2, q.a.x + Math.sin(q.b * 2.3) * q.a.w * .9, this.Y(q.y), S56 * 1.2, S56 * 1.2 * clamp(q.a.t)); break;
      case 8: this.corpse(g, q.a); break;
    }
    this.projs(g, s, L, R); this.red(g, s);
    for (let i = this.slashes.length - 1; i >= 0; i--) { const q = this.slashes[i]; q.t += dt; const p = q.t / q.l; if (p >= 1) { this.slashes.splice(i, 1); continue; } this.slash(g, q, p); }
    fx.draw(g); g.setTransform(m); if (s.night || s.wx.k === 'dust' && s.wx.on > 0) this.dark(g, s); this.weather(g, s, dt); if (this.edge > .02) { g.globalAlpha = this.edge * .5; g.fillStyle = '#ff2038'; g.fillRect(0, 0, v.w, 5); g.fillRect(0, 0, 5, v.h); g.fillRect(v.w - 5, 0, 5, v.h); g.globalAlpha = 1; this.edge *= Math.exp(-2.5 * dt); }
  }
  bar(g, u, w, by) { if (u.hp >= u.mhp) return; g.fillStyle = 'rgba(18,10,24,.8)'; g.fillRect(u.x - w / 2 - 2, by - 2, w + 4, 10); g.fillStyle = u.tm ? '#ff4a5e' : '#53e08a'; g.fillRect(u.x - w / 2, by, w * clamp(u.hp / u.mhp), 6); }
  slash(g, q, p) {                                                               // полумесяц за клинком
    const e = ease.out(p), R = q.r, a0 = q.a0, a1 = lerp(q.a0, q.a1, Math.min(1, e * 1.25)); this.mat(g, q.x, q.y, q.d, 1); g.globalAlpha = (1 - p) * q.a; for (const [c, k] of [[q.c, 1], ['#ffffff', .62]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } for (let i = 10; i >= 0; i--) { const a = lerp(a0, a1, i / 10), w = Math.sin(i / 10 * Math.PI) * R * .42 * k * (1 - p * .6); g.lineTo(Math.cos(a) * (R - w), Math.sin(a) * (R - w)); } g.fill(); } this.field(g); g.globalAlpha = 1;
  }
  addSlash(x, y, d, n, r, c, a = .9) { const A = [[-2.2, .9], [1.2, -1.7], [-2.6, 1.5]][n] || [-2.2, .9]; this.slashes.push({ x, y, d, a0: A[0], a1: A[1], r, c, a, t: 0, l: n === 2 ? .3 : .2 }); }
  dark(g, s) {                                                                   // ночь и пыль: маленький холст, вырезаем пятна света; пересчёт через кадр, сдвиг камеры учтён
    const v = this.v, q = 6, W = Math.ceil(v.w / q) + 8, H = Math.ceil(v.h / q) + 4, c = this.light ||= document.createElement('canvas'); this.lightN = (this.lightN || 0) + 1; const night = s.night, low = this.api.quality < .7;
    if (c.width !== W || c.height !== H || this.lightS !== s || this.lightN % (low ? 4 : 2) === 0) {
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } this.lightS = s; this.lightCam = v.cam; const l = c.getContext('2d'); l.globalCompositeOperation = 'copy'; l.fillStyle = night ? 'rgba(10,12,58,.84)' : `rgba(214,140,70,${.46 * clamp(s.wx.on) * clamp((11 - s.wx.on) * 1.5)})`; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out'; const gl = glow('#ffffff', 64), k = v.k / q, seen = this.lit ||= new Set(); seen.clear();
      const spot = (x, y, z, r) => { const X = this.sx(x) / q + 4, Y = this.sy(y, z) / q + 2, R = r * k; if (X > -R && X < W + R) l.drawImage(gl, X - R, Y - R, R * 2, R * 2); };
      // бойцы в одной кучке светят одним пятном
      const own = r => { for (const u of s.units) { if (u.tm !== 0) continue; if (u.k === 'statue' && night) { spot(u.x, u.y, 30, 330); continue; } if (u.id === s.hero && night) { spot(u.x, u.y, 30, 230); continue; } const key = (u.x / 34 | 0) * 64 + (u.y / 44 | 0); if (seen.has(key)) continue; seen.add(key); spot(u.x, u.y, 30, r); } };
      if (night) { own(140); for (const f of s.flags) if (f.own === 0) spot(f.x, f.y, 60, 220); for (const o of s.dr) if (o.k === 'ring' || o.fire) spot(o.x, o.y, 20, 260); for (const p of s.proj) if (p.k !== 'arrow' || p.set === 'fire') spot(p.x, p.y, p.z, 110); for (const o of this.corpses) if (o.t < .3) spot(o.x, o.y, 20, 120); for (const z of s.zones) if (z.k === 'fire') spot(z.x, 150, 30, z.wait > 0 ? 170 : 290); } else own(150);
    }
    g.drawImage(c, -4 * q + (this.lightCam - v.cam) * v.k, -2 * q, W * q, H * q);
  }
  // снег, пыль и искры: по шесть штук на одной картинке, двигаются связкой
  weather(g, s, dt) {
    const w = s.wx, v = this.v, P = this.snow, on = w.k === 'snow' ? (w.on > 0 ? 1 : .25) : w.k === 'dust' ? (w.on > 0 ? 1 : .12) : w.k === 'ember' ? .5 : 0; if (!on) { P.length = 0; return; } const n = Math.ceil(12 * on * this.api.quality), wind = w.k === 'snow' ? (w.on > 0 ? w.dir * 420 : 30) : w.k === 'dust' ? (w.on > 0 ? 520 : 60) : 20, fast = Math.abs(wind) > 200, vy = w.k === 'ember' ? -46 : w.k === 'dust' ? 14 : 80, H = v.h * .85, W = 96, T = 72;
    while (P.length < n) { const i = P.length, a = (i + .5) * .618 % 1; P.push({ x: a * (v.w + W * 2) - W, y: (i + Math.random()) / 12 * H, z: .75 + (i * .37 % 1) * .5, p: i * 1.7, i: i % 2 }); } if (P.length > n) P.length = n;
    const c = w.k === 'snow' ? '#ffffff' : w.k === 'dust' ? '#ffdca6' : '#ff9a3a', pic = i => this.pics.get('wx' + w.k + (fast ? Math.sign(wind) : 0) + i, -W / 2 - 14, -T / 2 - 4, W + 28, T + 8, g => { const R = C.rng(i * 7 + 3); g.fillStyle = g.strokeStyle = c; for (let j = 0; j < 6; j++) { const z = .4 + (j + R()) / 6 * .9, x = ((j * .39 + R() * .2) % 1 - .5) * W, y = ((j + R()) / 6 - .5) * T; g.globalAlpha = Math.min(1, .8 * z); if (fast) { g.lineWidth = 2 * z; g.beginPath(); g.moveTo(x + wind * .025 * z, y + vy * .025 * z); g.lineTo(x - wind * .025 * z, y - vy * .025 * z); g.stroke(); } else { const r = (w.k === 'ember' ? 1.9 : 2.4) * z; g.fillRect(x - r, y - r, r * 2, r * 2); } } }, 1 / v.k);
    for (const p of P) { p.x += (wind * p.z + Math.sin(this.rt * 2 + p.p) * 14) * dt; p.y += vy * p.z * dt; if (p.x < -W) p.x += v.w + W * 2; if (p.x > v.w + W) p.x -= v.w + W * 2; if (p.y > H + T / 2) p.y -= H + T; if (p.y < -T / 2) p.y += H + T; const q = pic(p.i); this.pics.draw(g, q, p.x, p.y, 1); }
  }
  boss(g, s, u) {                                                                // кадры боссов: атлас с именем босса
    const id = u.boss, A = this.art.u[id], B = { idle: 5, walk: 8, sweep: 12, rush: 12, spin: 16, volley: 10, bite: 10, erase: 10, draw: 8, stab: 12, snip: 12, fist: 10, tired: 5, stuck: 8, reload: 5, land: 12, air: 6, aim: 6, stun: 5 }, y = this.Y(u.y), z = u.z || 0; this.shad(g, u.x, y, u.b.r * 3.3 * clamp(1 - z / 700, .4, 1)); if (!A) { this.art.want?.(id); return; } if (u.hid) return;
    let n = u.stun > 0 || u.open > 0 && A.s.tired ? 'tired' : u.an; if (!A.s[n]) n = 'idle'; const c = A.frames(n), S = px(46) * (u.mini ? .55 : 1), loop = !['land', 'snip', 'bite'].includes(n), f = n === 'fist' ? FIST.findLastIndex(q => u.at >= q) : loop ? (u.at * (B[n] || 6) | 0) % c : Math.min(c - 1, u.at * (B[n] || 10) | 0), br = u.an === 'air' ? 1 : 1 + Math.sin(this.t * 3) * .012;
    this.mat(g, u.x + (u.hitT && this.t - u.hitT < .08 ? Math.sin(this.t * 90) * 2 : 0), y - z, u.d * (2 - br), br); A.draw(g, n, f, 0, 0, S); if (u.hitT && this.t - u.hitT < .07) drawSil(g, A, A.w, n, f, S, .6); this.field(g);
    if (u.open > 0 || u.stun > 0) { const p = this.pics.get('star7', -8, -8, 16, 16, g => this.star(g, 0, 0, 7, '#ffe45a')); for (let i = 0; i < 4; i++) { const a = this.t * 4 + i * 1.57; this.pics.draw(g, p, u.x + Math.cos(a) * u.b.r * .8, y - z - u.b.h * (u.mini ? .6 : 1) - 8 + Math.sin(a) * 8); } }
    if (u.mini) this.bar(g, u, 50, y - z - u.b.h * .62);
  }
}
