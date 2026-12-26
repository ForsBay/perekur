// Отрисовка боя. Мир плоский: X = x поля, Y = y*KY - высота; масштаб и сдвиг камеры задаёт view.
import * as C from '../lib/core.js';
import { D } from './content.js';
import { redPart } from './logic.js';
import { plen } from './figures.js';
const { TAU, clamp, lerp, damp, glow, ease } = C, RAD = Math.PI / 180;
export const px = ppu => 64 / ppu;                    // множитель Atlas.draw, чтобы спрайт с ppu пикселей на единицу стал размером мира (единица = 32)
const S60 = px(60), S48 = px(48), S46 = px(46), S44 = px(44), S56 = px(56), S40 = px(40);
const GEAR = { miner: ['pick', 0], scribe: ['quill', 0], sword: ['sword', 0], archer: [0, 'bow'], shield: ['shield', 'spear'], bomber: ['bomb', 0], berserk: ['axe', 'axe'], priest: ['holy', 0], mage: ['staff', 0], giant: ['club', 0], chief: ['crayon', 0] };
export const SETC = { iron: '#ffffff', gold: '#ffd23d', fire: '#ff8a2b', ice: '#8fe6ff', ghost: '#c49bff', red: '#ff5a5a' };
const OWN1 = new Set(['miner', 'sword', 'archer', 'shield', 'berserk']);
const ATKT = [0, .13, .27, .38], AFT = [.0, .10, .28, .55, .82];
// половинная одноцветная копия атласа: вспышка попадания и лёд, вчетверо меньше памяти, чем tint()
function sil(at, color) { const w = at.img.width >> 1, h = at.img.height >> 1, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(at.img, 0, 0, w, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = color; g.fillRect(0, 0, w, h); return c; }
function drawSil(g, at, img, n, f, s, a) { const l = at.s[n]; if (!l) return; const r = l[(f | 0) % l.length], k = at.k * s; g.globalAlpha = a; g.drawImage(img, r[0] / 2, r[1] / 2, r[2] / 2, r[3] / 2, r[4] * k, r[5] * k, r[2] * k, r[3] * k); g.globalAlpha = 1; }

const FIST = [0, .12, .3, .5, .9, 1.28, 1.38, 1.56];
export class Render {
  constructor(api, art) { this.api = api; this.art = art; this.bg = null; this.corpses = []; this.slashes = []; this.sparksT = 0; this.v = { cam: 400, k: 1, gy: 400, ky: .62, w: 390, h: 844 }; this.items = []; this.snow = []; this.sh = new Map(); this.light = null; this.zoom = 1; this.edge = 0;
    const c = document.createElement('canvas'); c.width = 64; c.height = 24; const g = c.getContext('2d'), q = g.createRadialGradient(32, 12, 0, 32, 12, 32); g.setTransform(1, 0, 0, .375, 0, 7.5); q.addColorStop(0, 'rgba(16,10,30,.5)'); q.addColorStop(.6, 'rgba(16,10,30,.32)'); q.addColorStop(1, 'rgba(16,10,30,0)'); g.fillStyle = q; g.fillRect(0, -20, 64, 64); this.shadow = c;
    const v = document.createElement('canvas'); v.width = 4; v.height = 64; const vg = v.getContext('2d'), vq = vg.createLinearGradient(0, 0, 0, 64); vq.addColorStop(0, 'rgba(20,10,30,.34)'); vq.addColorStop(1, 'rgba(20,10,30,0)'); vg.fillStyle = vq; vg.fillRect(0, 0, 4, 64); this.shade = v; }
  sils(at) { let o = this.sh.get(at); if (!o) this.sh.set(at, o = {}); o.w ||= sil(at, '#ffffff'); o.i ||= sil(at, '#7fdcff'); return o; }
  // подготовка по шагам: силуэты, потом первая отрисовка каждой картинки. Один шаг на кадр, чтобы не было рывка в бою
  warmSteps(bg) {
    const st = [], P = this.primed ||= new WeakSet(), g = this.api.g, prime = i => { if (!i || P.has(i)) return 0; P.add(i); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .01; g.drawImage(i, 0, 0, 2, 2); g.restore(); return 1; };
    for (const k of ['own', 'own2', 'foe', 'beasts', 'boss1', 'boss2', 'world']) { const a = this.art[k]; if (!a) continue; if (!P.has(a.img)) st.push(() => prime(a.img)); let o = this.sh.get(a); if (!o) this.sh.set(a, o = {}); if (!o.w) st.push(() => (o.w ||= sil(a, '#ffffff'), 1)); if (!o.i) st.push(() => (o.i ||= sil(a, '#7fdcff'), 1)); st.push(() => prime(o.w), () => prime(o.i)); }
    for (const k of ['gear', 'icons']) if (this.art[k] && !P.has(this.art[k].img)) st.push(() => prime(this.art[k].img)); for (const i of Object.values(bg || {})) if (!P.has(i)) st.push(() => prime(i)); return st;
  }
  layout(w, h, safe, land) { const v = this.v; v.w = w; v.h = h; v.land = land; const want = land ? clamp(h / 480, .62, 1.35) : clamp(w / 395, .84, 1.35); v.k = want * this.zoom; v.ky = land ? .5 : .8; const lane = D * v.ky * v.k; if (land) v.gy = Math.max(safe.top + 96, h - lane - Math.max(92, h * .24)); else v.gy = Math.round(clamp(h - lane - 226, safe.top + 210, h * .5)); }
  sx(x) { return (x - this.v.cam) * this.v.k + this.v.w / 2; }
  sy(y, z = 0) { return this.v.gy + (y * this.v.ky - z) * this.v.k; }
  wx(sx) { return (sx - this.v.w / 2) / this.v.k + this.v.cam; }
  wy(sy) { return (sy - this.v.gy) / (this.v.k * this.v.ky); }
  Y(y, z = 0) { return y * this.v.ky - z; }                                      // координата для Fx
  setBg(b) { this.bg = b; }

  /* ---------- задник ---------- */
  back(g, t) {
    const v = this.v, b = this.bg, hz = v.gy - 8 * v.k; if (!b) { g.fillStyle = '#2a1a2a'; g.fillRect(0, 0, v.w, v.h); return; }
    const sw = Math.max(v.w, hz * 1.34), shh = sw * .75; g.drawImage(b.sky, (v.w - sw) / 2 - (v.cam - 1000) * .004, Math.min(0, hz + 10 - shh), sw, shh);
    const fs = clamp(hz / 330, .55, 1.45), fw = 672 * fs, fh = 280 * fs, fx = -(((v.cam * v.k * .22 + t * 2) % fw) + fw) % fw; for (let x = fx; x < v.w; x += fw) g.drawImage(b.far, x, hz - fh + 30 * fs, fw + 1, fh);
    const gw = 800 * v.k, gh = gw * .625, gx = -((v.cam * v.k - v.w / 2) % gw + gw) % gw; for (let x = gx; x < v.w; x += gw) { g.drawImage(b.ground, x, hz, gw + 1, gh); if (hz + gh < v.h) g.drawImage(b.ground, x, hz + gh - 1, gw + 1, gh); }
    const mw = 672 * fs, mh = 168 * fs, mx = -((v.cam * v.k * .55) % mw + mw) % mw; for (let x = mx; x < v.w; x += mw) g.drawImage(b.mid, x, hz - mh + 36 * fs, mw + 1, mh); g.drawImage(this.shade, 0, hz + 34 * fs - 1, v.w, 26 * v.k);
  }
  shad(g, x, y, w, a = 1) { g.globalAlpha = a; g.drawImage(this.shadow, x - w / 2, y - w * .19, w, w * .38); g.globalAlpha = 1; }

  /* ---------- бойцы ---------- */
  frame(u, at, pre) {                                                            // [имя, кадр]
    const a = u.act, has = n => at.frames(pre + n); let an = u.an, f = 0;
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
  sheet(k, tm) {                                                                 // атлас, приставка, масштаб
    const A = this.art; if (GEAR[k]) { if (tm || k === 'chief') return [A.foe, 'r_' + k + '_', k === 'giant' ? px(80) * 1.72 : k === 'chief' ? S60 * 1.2 : S60]; return [OWN1.has(k) ? A.own : A.own2, 'b_' + k + '_', k === 'giant' ? px(80) * 1.72 : S60]; }
    if (A.beasts?.frames(k + '_idle')) return [A.beasts, k + '_', S48]; return [A.foe, 'r_sword_', S60 * .9];
  }
  body(g, at, pre, an, f, S, k, set, o = {}) {                                   // тело и оружие в точке 0,0 лицом вправо
    const n = pre + an, G = GEAR[k], r = G && this.art.rig[n]?.[f], ge = this.art.gear, st = pre[0] === 'r' ? 'red' : set || 'iron';
    if (r && G[1]) { const bow = G[1] === 'bow'; ge.draw(g, G[1] + '_' + st, bow ? o.pull ?? r[6] : 0, r[3] * S, r[4] * S, S, S, (o.ang ?? r[5]) * RAD); }
    if (o.load) ge.draw(g, 'sack', 0, -13, -46, S60 * .9); at.draw(g, n, f, 0, 0, S);
    if (r && G[0] && !(k === 'bomber' && (an === 'atk' || an === 'spec') && f >= 4)) ge.draw(g, G[0] + '_' + (k === 'chief' ? 'red' : st), 0, r[0] * S, r[1] * S, S, S, (o.angF ?? r[2]) * RAD);
  }
  unit(g, s, u, hero) {
    const [at, pre, S0] = this.sheet(u.k, u.tm); if (!at) return; const v = this.v; let S = S0 * (u.elite ? 1.18 : 1), x = u.x, y = this.Y(u.y), z = u.z || 0; const [an, f] = this.frame(u, at, pre), rise = u.rise > 0 ? clamp(1 - u.rise / .5) : 1, born = u._b === undefined ? (u._b = this.t, 0) : clamp((this.t - u._b) / .28), gh = u.b.set === 'ghost' && !u.tm ? .82 : 1;
    if (u.jump) z += Math.sin(clamp(u.jump.t / (u.jump.T || .5)) * Math.PI) * 46; this.shad(g, x, y, u.b.r * 3.4 * (1 - z * .004), .9 * rise);
    if (hero) { g.strokeStyle = '#ffd84a'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 24, 11, 0, 0, TAU); g.stroke(); }
    if (u.rage > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(glow('#ff6a1f', 32), x - 30, y - 60, 60, 74); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    g.save(); g.translate(x, y - z); const sq = born < 1 ? ease.back(born) : 1; g.scale(u.d * (born < 1 ? 2 - sq : 1), Math.max(.05, sq) * rise); if (u.an === 'stun') g.rotate(Math.sin(this.t * 30 + u.id) * .03); if (gh < 1) g.globalAlpha = gh;
    this.body(g, at, pre, an, f, S, u.k, u.b.set, { load: u.load, pull: hero && this.aim && u.k === 'archer' ? Math.round(this.aim.pw * 4) : undefined, ang: hero && this.aim && u.k === 'archer' ? -Math.atan2(-this.aim.y, Math.abs(this.aim.x)) / RAD : undefined }); g.globalAlpha = 1;
    if (u.hitT && this.t - u.hitT < .09) drawSil(g, at, this.sils(at).w, pre + an, f, S, .85); else if (u.slow > 0 || u.root > 0) drawSil(g, at, this.sils(at).i, pre + an, f, S, .5);
    g.restore(); const H = u.b.h;
    if (u.k === 'chief' || u.elite) this.art.icons.draw(g, 'i_crown', 0, x - (u.d > 0 ? 1 : -1), y - z - H * (u.elite ? 1.2 : 1) - 16 + Math.sin(this.t * 3 + u.id) * 1.5, .34);
    if (u.stun > .25 || u.an === 'stun') for (let i = 0; i < 3; i++) { const a = this.t * 5 + i * 2.09; this.star(g, x + Math.cos(a) * 15, y - z - H - 6 + Math.sin(a) * 4, 4.4, '#ffe45a'); }
    if (u.bless > 0) { g.strokeStyle = 'rgba(255,236,150,.85)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y - z - H * .5, u.b.r * 1.7, H * .62, 0, 0, TAU); g.stroke(); }
    if (u.root > 0 && u.slow <= 0) for (const q of [-8, 8]) this.art.world.draw(g, 'staple', 0, x + q, y - 2, S48 * .8);
    if (u.open > 0) { g.strokeStyle = '#ffe45a'; g.lineWidth = 3; const q = 16 + Math.sin(this.t * 12) * 3; g.beginPath(); g.arc(x, y - z - H * .55, q, this.t * 4, this.t * 4 + 4.4); g.stroke(); }
    if (u.burn > 0) this.art.world.draw(g, 'flame', this.t * 12 + u.id, x, y - z - H * .25, S56 * .62 * (.9 + Math.sin(this.t * 17 + u.id) * .1), S56 * .62, 0, .9);
    if (u.flee > 0) this.mark(g, x, y - z - H - 14, '#fff');
    if ((u.hp < u.mhp - .5 || hero) && !u.boss && !u.b.fix) { const w = u.k === 'giant' ? 44 : hero ? 38 : 26, q = clamp(u.hp / u.mhp), by = y - z - H - (u.k === 'giant' ? 22 : 10), h = hero ? 5.5 : 4; g.fillStyle = 'rgba(18,10,24,.78)'; g.fillRect(x - w / 2 - 1.5, by - 1.5, w + 3, h + 3); g.fillStyle = u.tm ? '#ff4a5e' : q > .35 ? '#53e08a' : '#ffb52e'; g.fillRect(x - w / 2, by, w * q, h); }
  }
  star(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
  mark(g, x, y, c) { g.fillStyle = '#ff4a5e'; g.beginPath(); g.moveTo(x - 4, y - 12); g.lineTo(x + 4, y - 12); g.lineTo(x + 1.6, y); g.lineTo(x - 1.6, y); g.fill(); g.beginPath(); g.arc(x, y + 5, 2.6, 0, TAU); g.fill(); }
  die(u, e, fly) { if (this.corpses.length > 46) this.corpses.shift(); this.corpses.push({ u, k: u.k, tm: u.tm, x: u.x, y: u.y, d: u.d, set: u.b.set, t: 0, vx: (e.dir || -u.d) * (40 + (e.kb || 0) * .5), z: u.z || 0, vz: fly ? 190 : 60, burst: fly, el: u.elite }); }
  corpse(g, c) {
    const [at, pre, S0] = this.sheet(c.k, c.tm); if (!at) return; const n = at.frames(pre + 'die'); if (!n) return; const p = clamp(c.t / .62), f = Math.min(n - 1, p * n | 0), a = c.t > 1.7 ? clamp(1 - (c.t - 1.7) / .7) : 1, y = this.Y(c.y); this.shad(g, c.x, y, 44, a * .6);
    g.save(); g.translate(c.x, y - c.z); g.scale(c.d * (c.el ? 1.18 : 1), (c.el ? 1.18 : 1) * (c.t > 1.7 ? lerp(1, .3, clamp((c.t - 1.7) / .7)) : 1)); g.globalAlpha = a; if (c.t < .08) drawSil(g, at, this.sils(at).w, pre + 'die', f, S0, 1); else at.draw(g, pre + 'die', f, 0, 0, S0); g.restore(); g.globalAlpha = 1;
  }

  /* ---------- нарисованное ---------- */
  spikes(o) {                                                                    // раскладка шипов по линии, один раз
    if (o._sp) return o._sp; const l = [], P = o.pts, st = 15; let d = 0, i0 = 0; const R = C.rng(o.id * 13 + 5); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], (b[1] - a[1]) * .8) || .01; while (d <= L) { const t = d / L; l.push({ x: a[0] + (b[0] - a[0]) * t + (R() - .5) * 5, y: a[1] + (b[1] - a[1]) * t + (R() - .5) * 4, f: R() * 6 | 0, s: .85 + R() * .4, i: i0++ }); d += st; } d -= L; } return o._sp = l;
  }
  spike(g, o, q) {
    const n = o._sp.length, gr = clamp((o.t - q.i / n * .16) / .2), h = gr < 1 ? ease.back(gr) : 1, hp = o.hp / o.mhp, end = clamp((o.dur - o.t) / 1.2), H = Math.max(.02, h * (.6 + .4 * hp) * (.35 + .65 * end)), kind = o.tm ? 'r' : o.fire > 0 ? 'f' : 'k', sh = o.hitT && this.t - o.hitT < .12 ? Math.sin(this.t * 90) * 2 : 0;
    this.art.world.draw(g, 'spike_' + kind, q.f, q.x + sh, this.Y(q.y), S56 * q.s * 1.05, S56 * q.s * 1.05 * H); if (o.fire > 0 && q.i % 2 === 0) this.art.world.draw(g, 'flame', this.t * 12 + q.i, q.x, this.Y(q.y) - 6, S56 * .7, S56 * .7 * H, 0, .85);
  }
  ground(g, s) {                                                                 // всё, что лежит на земле
    const W = this.art.world, v = this.v, L = this.wx(-80), R = this.wx(v.w + 80), t = this.t;
    for (const z of s.zones) {
      if (z.k === 'bog') { if (z.x + z.rx < L || z.x - z.rx > R) continue; g.fillStyle = 'rgba(70,40,96,.5)'; g.beginPath(); g.ellipse(z.x, this.Y(z.y), z.rx, z.ry * v.ky, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(120,80,150,.7)'; g.lineWidth = 3; g.stroke(); g.fillStyle = 'rgba(160,120,190,.6)'; for (let i = 0; i < 4; i++) { const q = (t * .5 + i * .27 + z.x) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.arc(z.x + Math.cos(i * 2.4 + z.x) * z.rx * .6, this.Y(z.y) + Math.sin(i * 1.9) * z.ry * v.ky * .5, 2 + q * 6, 0, TAU); g.fill(); } g.globalAlpha = 1; }
      else if (z.k === 'slip') { g.globalAlpha = clamp(z.t); W.draw(g, 'pud_k', 1, z.x, this.Y(z.y), S40 * 2.2, S40 * 2.2, 0, .8); g.globalAlpha = 1; }
      else if (z.k === 'cut') { const Y0 = this.Y(-10), Y1 = this.Y(D + 14); if (z.wait > 0) { g.setLineDash([12, 9]); g.lineDashOffset = -t * 60; g.strokeStyle = '#ff3048'; g.lineWidth = 4; g.beginPath(); g.moveTo(z.x, Y0); g.lineTo(z.x, Y1); g.stroke(); g.setLineDash([]); } else { const w = z.w * clamp(Math.min(1, (z.T + .3 - z.t) * 6, z.t * 2)); g.fillStyle = '#fff8ea'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(z.x - w - 4 + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(z.x + w + 4 + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); g.fill(); g.fillStyle = '#160c18'; g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(z.x - w + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); for (let i = 8; i >= 0; i--) g.lineTo(z.x + w + (i % 2 ? 4 : -3), lerp(Y0, Y1, i / 8)); g.fill(); } }
      else if (z.k === 'fire') { const Y0 = this.Y(0), H = this.Y(D) - Y0; g.fillStyle = z.wait > 0 ? `rgba(255,90,30,${.16 + .14 * Math.sin(t * 16)})` : 'rgba(255,110,30,.28)'; g.fillRect(z.x - z.w, Y0, z.w * 2, H); }
      else if (z.k === 'seal') { const q = 1 - z.t / 1.1; g.strokeStyle = z.tm ? '#ff5a4a' : '#8fe6ff'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(z.x, this.Y(z.y), z.r, z.r * v.ky, 0, 0, TAU); g.stroke(); g.globalAlpha = .28; g.fillStyle = g.strokeStyle; g.beginPath(); g.ellipse(z.x, this.Y(z.y), z.r * q, z.r * q * v.ky, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.lineWidth = 2.5; for (let i = 0; i < 5; i++) { const a = t * 1.5 + i * 4 * TAU / 5, b = t * 1.5 + (i * 4 + 4) * TAU / 5; g.beginPath(); g.moveTo(z.x + Math.cos(a) * z.r * .8, this.Y(z.y) + Math.sin(a) * z.r * .8 * v.ky); g.lineTo(z.x + Math.cos(b) * z.r * .8, this.Y(z.y) + Math.sin(b) * z.r * .8 * v.ky); g.stroke(); } }
      else if (z.k === 'mark') this.tele(g, z);
    }
    for (const p of s.puds) { if (p.x < L || p.x > R) continue; const q = clamp((p.t ?? 9) / 2) * clamp((t - (p._b ??= t)) / .25), k = S40 * p.r / 25 * (.6 + .4 * q); W.draw(g, 'pud_k', (p.x | 0) % 4, p.x, this.Y(p.y), k, k, 0, .88 * q); if (p.c > 0) { g.strokeStyle = p.own === 1 ? '#ff5a6e' : '#7fb4ff'; g.lineWidth = 3; g.beginPath(); g.ellipse(p.x, this.Y(p.y), p.r * 1.2, p.r * 1.2 * v.ky, 0, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(p.c)); g.stroke(); } }
    for (const o of s.dr) {
      const col = o.tm ? '#ff4058' : '#5f93ff';
      if (o.k === 'ring') { const a = clamp(o.t / .3) * clamp((o.dur - o.t) / .6), Yc = this.Y(o.y); g.fillStyle = o.green ? 'rgba(110,60,230,.2)' : 'rgba(255,120,30,.2)'; g.globalAlpha = a; g.beginPath(); g.ellipse(o.x, Yc, o.rx, o.ry * v.ky, 0, 0, TAU); g.fill(); g.lineWidth = 8; g.strokeStyle = 'rgba(30,12,16,.7)'; g.stroke(); g.lineWidth = 3; g.strokeStyle = '#ffb03a'; g.stroke(); g.globalAlpha = 1; }
      else if (o.k === 'vortex') { const a = clamp(o.t / .25) * clamp((o.dur - o.t) / .4), Yc = this.Y(o.y); g.globalAlpha = a * .5; g.fillStyle = '#1b1238'; g.beginPath(); g.ellipse(o.x, Yc, o.r * .95, o.r * .95 * v.ky, 0, 0, TAU); g.fill(); g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.globalAlpha = a; g.strokeStyle = i % 2 ? '#8f6aff' : '#0e0a20'; g.lineWidth = i % 2 ? 3 : 7; g.beginPath(); for (let j = 0; j <= 14; j++) { const q = j / 14, A = -t * 6.5 + i * TAU / 4 + q * 3.6, r = o.r * (1 - q * .96); g.lineTo(o.x + Math.cos(A) * r, Yc + Math.sin(A) * r * v.ky); } g.stroke(); } g.globalAlpha = 1; }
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
  proj(g, p) {
    const W = this.art.world, Y = this.Y(p.y, p.z), a = Math.atan2((p.vy || 0) * this.v.ky - (p.vz || 0), p.vx), set = p.tm ? 'r' : p.set === 'iron' || !p.set ? 'b' : p.set; g.globalAlpha = .35; g.drawImage(this.shadow, p.x - 9, this.Y(p.y) - 3, 18, 7); g.globalAlpha = 1;
    if (p.k === 'arrow') { g.strokeStyle = p.crit ? '#ffd84a' : 'rgba(255,255,255,.55)'; g.lineWidth = p.crit ? 4 : 2; g.beginPath(); g.moveTo(p.x - Math.cos(a) * 18, Y - Math.sin(a) * 18); g.lineTo(p.x - Math.cos(a) * (p.crit ? 62 : 40), Y - Math.sin(a) * (p.crit ? 62 : 40)); g.stroke(); W.draw(g, 'arrow_' + set, 0, p.x, Y, S56 * (p.hero ? 1.25 : 1), S56 * (p.hero ? 1.25 : 1), a); if (p.set === 'fire' || p.ice) { g.globalCompositeOperation = 'lighter'; g.drawImage(glow(p.ice ? '#8fe6ff' : '#ff8a2b', 32), p.x - 14, Y - 14, 28, 28); g.globalCompositeOperation = 'source-over'; } }
    else if (p.k === 'bomb') this.art.gear.draw(g, 'bomb_' + (p.tm ? 'red' : p.set || 'iron'), 0, p.x, Y + 4, S60 * (p.big ? 1.6 : 1), S60 * (p.big ? 1.6 : 1), p.t * 9 * Math.sign(p.vx));
    else if (p.k === 'orb') { const c = p.tm ? '#ff6a4a' : SETC[p.set] && p.set !== 'iron' ? SETC[p.set] : '#6fd6ff'; g.globalCompositeOperation = 'lighter'; g.drawImage(glow(c, 32), p.x - 26, Y - 26, 52, 52); g.globalCompositeOperation = 'source-over'; W.draw(g, p.tm ? 'orb_r' : 'orb_b', this.t * 14, p.x, Y, S48, S48); }
    else if (p.k === 'staple') W.draw(g, 'staple', 0, p.x, Y, S48 * 1.3, S48 * 1.3, a + 1.57); else if (p.k === 'tack') W.draw(g, 'tack', 0, p.x, Y, S48, S48, p.t * 12); else W.draw(g, p.tm ? 'glob' : 'globb', 0, p.x, Y, S48 * .9, S48 * .9, a);
  }
  statue(g, s, u) {
    const st = u.hp <= 0 ? 3 : u.hp < u.mhp * .34 ? 2 : u.hp < u.mhp * .67 ? 1 : 0, n = u.tm ? 'st_r' : 'st_b', Y = this.Y(u.y), k = S46, hit = u.hitT && this.t - u.hitT < .14, W = this.art.world; this.shad(g, u.x, Y + 2, 150); g.save(); g.translate(u.x + (hit ? Math.sin(this.t * 80) * 2.5 : 0), Y); W.draw(g, n, st, 0, 0, k); if (hit && this.t - u.hitT < .07) drawSil(g, W, this.sils(W).w, n, st, k, .55); g.restore(); if (st === 3) return;
    const w = 104, by = Y - 236; g.fillStyle = 'rgba(18,10,24,.8)'; g.fillRect(u.x - w / 2 - 2.5, by - 2.5, w + 5, 13); g.fillStyle = u.tm ? '#ff4a5e' : '#4f9dff'; g.fillRect(u.x - w / 2, by, w * clamp(u.hp / u.mhp), 8); g.fillStyle = 'rgba(18,10,24,.9)'; for (const q of [.34, .67]) g.fillRect(u.x - w / 2 + w * q - 1, by, 2, 8); if (u.hard > 0) { g.strokeStyle = '#ffe45a'; g.lineWidth = 3; g.beginPath(); g.ellipse(u.x, Y - 100, 74, 118, 0, 0, TAU); g.globalAlpha = .5 + .3 * Math.sin(this.t * 8); g.stroke(); g.globalAlpha = 1; }
  }
  flag(g, s, f) {
    const Y = this.Y(f.y), n = f.own === 0 ? 'flag_b' : f.own === 1 ? 'flag_r' : 'flag_n', a = Math.abs(f.v), W = this.art.world; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 3; g.beginPath(); g.ellipse(f.x, Y, 40, 40 * this.v.ky, 0, 0, TAU); g.stroke(); if (a > .02 && a < .995 || f.own < 0 && a > .02) { g.strokeStyle = f.v < 0 ? '#3f8cff' : '#ff4058'; g.lineWidth = 6; g.beginPath(); g.ellipse(f.x, Y, 40, 40 * this.v.ky, 0, -Math.PI / 2, -Math.PI / 2 + TAU * a); g.stroke(); }
    this.shad(g, f.x, Y, 50); const j = f._j ? clamp((this.t - f._j) / .4) : 1, k = S44 * .92; W.draw(g, n, this.t * 9 + f.i * 2, f.x, Y, k, k * (j < 1 ? ease.back(j) : 1)); if (s.T[0].rally === f.i) this.art.icons.draw(g, 'i_def', 0, f.x, Y - 142 + Math.sin(this.t * 4) * 3, .5);
  }

  /* ---------- кадр ---------- */
  draw(g, s, fx, dt, o = {}) {
    this.t = s.t; const v = this.v, L = this.wx(-140), R = this.wx(v.w + 140), it = this.items; it.length = 0; this.rt = (this.rt || 0) + dt; this.back(g, this.rt);
    g.save(); g.translate(v.w / 2 - v.cam * v.k, v.gy); g.scale(v.k, v.k); this.ground(g, s);
    const add = (y, f, a, b) => it.push({ y, f, a, b }), W = this.art.world;
    for (const m of s.mines) if (m.x > L && m.x < R) add(m.y - 6, 0, m); for (const f of s.flags) if (f.x > L && f.x < R) add(f.y - 2, 1, f);
    for (const u of s.units) { if (u.x < L - 60 || u.x > R + 60 || u.hid && !u.boss) continue; if (u.k === 'gate') { for (let i = 0; i < 8; i++) add(i * D / 7, 2, u, i); } else add(u.y + (u.k === 'cart' ? 12 : 0), 3, u); }
    for (const o of s.dr) { if (o.k === 'wall') for (const q of this.spikes(o)) add(q.y, 4, o, q); else if (o.k === 'ring') { const n = Math.max(8, Math.round((o.rx + o.ry) / 13)); for (let i = 0; i < n; i++) { const a = i / n * TAU + o.id; add(o.y + Math.sin(a) * o.ry, 5, o, a); } } else if (o.k === 'banner') add(o.y, 6, o); }
    for (const z of s.zones) if (z.k === 'fire' && !(z.wait > 0)) for (let i = 0; i < 12; i++) add((i * 67) % D, 7, z, i); for (const c of this.corpses) { if (dt) { c.t += dt * (o.slow || 1); c.x += c.vx * dt; c.vx *= Math.exp(-5 * dt); c.vz -= 620 * dt; c.z = Math.max(0, c.z + c.vz * dt); } if (c.x > L && c.x < R) add(c.y - 4, 8, c); } while (this.corpses.length && this.corpses[0].t > 2.4) this.corpses.shift();
    it.sort((a, b) => a.y - b.y);
    for (const q of it) switch (q.f) {
      case 0: this.shad(g, q.a.x, this.Y(q.a.y), q.a.big ? 170 : 110); W.draw(g, q.a.big ? 'mineb' : 'mine', q.a.y > 150 ? 1 : 0, q.a.x, this.Y(q.a.y), S48 * (q.a.big ? 1 : .95)); { const p = (this.t * .7 + q.a.x) % 2; if (p < .5) this.star(g, q.a.x + 14, this.Y(q.a.y) - 22, 7 * Math.sin(p * TAU), '#fff6c8'); } break;
      case 1: this.flag(g, s, q.a); break;
      case 2: { const u = q.a, st = u.hp < u.mhp * .3 ? 2 : u.hp < u.mhp * .65 ? 1 : 0, sh = u.hitT && this.t - u.hitT < .12 ? Math.sin(this.t * 80 + q.b) * 3 : 0; W.draw(g, 'gate', st, u.x + sh + (q.b % 2) * 6, this.Y(q.y), S48); if (q.b === 7) this.bar(g, u, 70, this.Y(0) - 138); break; }
      case 3: { const u = q.a; if (u.boss) this.boss(g, s, u); else if (u.k === 'statue') this.statue(g, s, u); else if (u.k === 'cart') { this.shad(g, u.x, this.Y(u.y), 130); W.draw(g, u.tm ? 'cart_r' : 'cart_b', (u.mvd || 0) / 3.4 | 0, u.x, this.Y(u.y) + (u.go ? Math.abs(Math.sin(this.t * 9)) * -1.5 : 0), u.tm ? -S48 : S48, S48); this.bar(g, u, 70, this.Y(u.y) - 108); } else this.unit(g, s, u, u.id === s.hero); break; }
      case 4: this.spike(g, q.a, q.b); break;
      case 5: { const o = q.a, a = clamp(o.t / .25) * clamp((o.dur - o.t) / .5); W.draw(g, 'flame', this.t * 12 + q.b * 9, o.x + Math.cos(q.b) * o.rx, this.Y(q.y) + 2, S56 * .95, S56 * .95 * a * (.85 + .2 * Math.sin(this.t * 13 + q.b * 5))); break; }
      case 6: { const o = q.a, a = clamp(o.t / .3), k = S44 * .95; if (o.tm) W.draw(g, 'flag_r', this.t * 9, o.x, this.Y(o.y), k, k * ease.back(a)); else W.draw(g, 'ibanner', this.t * 9, o.x, this.Y(o.y), k, k * ease.back(a) * clamp((o.dur - o.t) / .6)); break; }
      case 7: W.draw(g, 'flame', this.t * 12 + q.b * 2, q.a.x + Math.sin(q.b * 2.3) * q.a.w * .9, this.Y(q.y), S56 * 1.2, S56 * 1.2 * clamp(q.a.t)); break;
      case 8: this.corpse(g, q.a); break;
    }
    for (const p of s.proj) if (p.x > L && p.x < R) this.proj(g, p); this.red(g, s);
    for (let i = this.slashes.length - 1; i >= 0; i--) { const q = this.slashes[i]; q.t += dt; const p = q.t / q.l; if (p >= 1) { this.slashes.splice(i, 1); continue; } this.slash(g, q, p); }
    fx.draw(g); g.restore(); if (s.night || s.wx.k === 'dust' && s.wx.on > 0) this.dark(g, s); this.weather(g, s, dt); if (this.edge > .02) { g.globalAlpha = this.edge * .5; g.fillStyle = '#ff2038'; g.fillRect(0, 0, v.w, 5); g.fillRect(0, 0, 5, v.h); g.fillRect(v.w - 5, 0, 5, v.h); g.globalAlpha = 1; this.edge *= Math.exp(-2.5 * dt); }
  }
  bar(g, u, w, by) { if (u.hp >= u.mhp) return; g.fillStyle = 'rgba(18,10,24,.8)'; g.fillRect(u.x - w / 2 - 2, by - 2, w + 4, 10); g.fillStyle = u.tm ? '#ff4a5e' : '#53e08a'; g.fillRect(u.x - w / 2, by, w * clamp(u.hp / u.mhp), 6); }
  slash(g, q, p) {                                                               // полумесяц за клинком
    const e = ease.out(p), R = q.r, a0 = q.a0, a1 = lerp(q.a0, q.a1, Math.min(1, e * 1.25)); g.save(); g.translate(q.x, q.y); g.scale(q.d, 1); g.globalAlpha = (1 - p) * q.a; for (const [c, k] of [[q.c, 1], ['#ffffff', .62]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 10; i++) { const a = lerp(a0, a1, i / 10); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } for (let i = 10; i >= 0; i--) { const a = lerp(a0, a1, i / 10), w = Math.sin(i / 10 * Math.PI) * R * .42 * k * (1 - p * .6); g.lineTo(Math.cos(a) * (R - w), Math.sin(a) * (R - w)); } g.fill(); } g.restore(); g.globalAlpha = 1;
  }
  addSlash(x, y, d, n, r, c, a = .9) { const A = [[-2.2, .9], [1.2, -1.7], [-2.6, 1.5]][n] || [-2.2, .9]; this.slashes.push({ x, y, d, a0: A[0], a1: A[1], r, c, a, t: 0, l: n === 2 ? .3 : .2 }); }
  dark(g, s) {                                                                   // ночь и пыль: маленький холст, вырезаем пятна света
    const v = this.v, q = 5, W = Math.ceil(v.w / q), H = Math.ceil(v.h / q); if (!this.light) this.light = document.createElement('canvas'); const c = this.light; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const l = c.getContext('2d'), night = s.night; l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.clearRect(0, 0, W, H); l.fillStyle = night ? 'rgba(10,12,58,.84)' : `rgba(214,140,70,${.46 * clamp(s.wx.on) * clamp((11 - s.wx.on) * 1.5)})`; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out'; const gl = glow('#ffffff', 64), k = v.k / q;
    const spot = (x, y, z, r) => { const X = this.sx(x) / q, Y = this.sy(y, z) / q, R = r * k; if (X > -R && X < W + R) l.drawImage(gl, X - R, Y - R, R * 2, R * 2); };
    if (night) { for (const u of s.units) if (u.tm === 0) spot(u.x, u.y, 30, u.k === 'statue' ? 330 : u.id === s.hero ? 230 : 140); for (const f of s.flags) if (f.own === 0) spot(f.x, f.y, 60, 220); for (const o of s.dr) if (o.k === 'ring' || o.fire) spot(o.x, o.y, 20, 260); for (const p of s.proj) if (p.k !== 'arrow' || p.set === 'fire') spot(p.x, p.y, p.z, 110); for (const o of this.corpses) if (o.t < .3) spot(o.x, o.y, 20, 120); } else for (const u of s.units) if (u.tm === 0) spot(u.x, u.y, 30, 150);
    g.imageSmoothingEnabled = true; g.drawImage(c, 0, 0, v.w, v.h);
  }
  weather(g, s, dt) {
    const w = s.wx, v = this.v, P = this.snow, on = w.k === 'snow' ? (w.on > 0 ? 1 : .25) : w.k === 'dust' ? (w.on > 0 ? 1 : .12) : w.k === 'ember' ? .5 : 0; if (!on) { P.length = 0; return; } const n = Math.round(70 * on * this.api.quality), wind = w.k === 'snow' ? (w.on > 0 ? w.dir * 420 : 30) : w.k === 'dust' ? (w.on > 0 ? 520 : 60) : 20;
    while (P.length < n) P.push({ x: Math.random() * v.w, y: Math.random() * v.h * .85, z: .4 + Math.random() * .9, p: Math.random() * 9 }); if (P.length > n) P.length = n; g.fillStyle = w.k === 'snow' ? '#ffffff' : w.k === 'dust' ? '#ffdca6' : '#ff9a3a'; g.strokeStyle = g.fillStyle; const vy = w.k === 'ember' ? -46 : w.k === 'dust' ? 14 : 80, H = v.h * .85;
    for (const p of P) { p.x += (wind * p.z + Math.sin(this.rt * 2 + p.p) * 14) * dt; p.y += vy * p.z * dt; if (p.x < -20) p.x += v.w + 40; if (p.x > v.w + 20) p.x -= v.w + 40; if (p.y > H) p.y -= H; if (p.y < 0) p.y += H; g.globalAlpha = .8 * p.z; if (Math.abs(wind) > 200) { g.lineWidth = 2 * p.z; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - wind * .05 * p.z, p.y - vy * .05 * p.z); g.stroke(); } else { const r = (w.k === 'ember' ? 1.9 : 2.4) * p.z; g.fillRect(p.x - r, p.y - r, r * 2, r * 2); } } g.globalAlpha = 1;
  }
  boss(g, s, u) {                                                                // кадры боссов: атлас boss, имена <босс>_<движение>
    const id = u.boss, A = this.art[id === 'blot' || id === 'scissors' || id === 'compass' ? 'boss1' : 'boss2'], B = { idle: 5, walk: 8, sweep: 12, rush: 12, spin: 16, volley: 10, bite: 10, erase: 10, draw: 8, stab: 12, snip: 12, fist: 10, tired: 5, stuck: 8, reload: 5, land: 12, air: 6, aim: 6, stun: 5 }; let n = u.stun > 0 || u.open > 0 && A?.frames(id + '_tired') ? 'tired' : u.an, y = this.Y(u.y), z = u.z || 0; if (!A?.frames(id + '_idle')) { this.unit(g, s, u, false); return; } if (!A.frames(id + '_' + n)) n = 'idle'; const c = A.frames(id + '_' + n), S = px(46) * (u.mini ? .55 : 1), loop = !['land', 'snip', 'bite'].includes(n), f = n === 'fist' ? FIST.findLastIndex(q => u.at >= q) : loop ? (u.at * (B[n] || 6) | 0) % c : Math.min(c - 1, u.at * (B[n] || 10) | 0);
    this.shad(g, u.x, y, u.b.r * 3.3 * clamp(1 - z / 700, .4, 1)); if (u.hid) return; g.save(); g.translate(u.x + (u.hitT && this.t - u.hitT < .08 ? Math.sin(this.t * 90) * 2 : 0), y - z); const br = u.an === 'air' ? 1 : 1 + Math.sin(this.t * 3) * .012; g.scale(u.d * (2 - br), br); A.draw(g, id + '_' + n, f, 0, 0, S); if (u.hitT && this.t - u.hitT < .07) drawSil(g, A, this.sils(A).w, id + '_' + n, f, S, .6); g.restore();
    if (u.open > 0 || u.stun > 0) for (let i = 0; i < 4; i++) { const a = this.t * 4 + i * 1.57; this.star(g, u.x + Math.cos(a) * u.b.r * .8, y - z - u.b.h * (u.mini ? .6 : 1) - 8 + Math.sin(a) * 8, 7, '#ffe45a'); }
    if (u.mini) this.bar(g, u, 50, y - z - u.b.h * .62);
  }
}
