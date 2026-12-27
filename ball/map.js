// Карта этапов: одна длинная траектория искры, на каждом отскоке колба с номером. Мир сзади меняется по мере прокрутки
import { clamp, damp, lerp, TAU, txt } from '../lib/core.js';
import { HC, LOOKS, BJ } from './glass.js';
import { worldOf, WS, WE } from './goals.js';
import { PALS } from './vcontent.js';

const P = 74, HD = 86;                                // шаг по высоте и просвет между мирами
export class StageMap {
  constructor(G) { this.G = G; this.y = 0; this.v = 0; this.n = []; this.t = 0; this.sel = 0; }
  layout() {
    const { w, h } = this.G.api, W = Math.min(w, 460), x0 = (w - W) / 2, R = 27; this.w = w; this.h = h; this.n = []; let y = 0; const ST = this.G.stages; for (let i = 0; i < ST.length; i++) { const wd = worldOf(i + 1), k = i + 1 - WS[wd]; if (!k) y += HD; const boss = !!ST[i].boss && (wd > 7 ? k % 10 === 9 : k === 14), side = i % 2 ? 1 : 0, m = R + 16; this.n.push({ id: i + 1, w: wd, boss, bk: ST[i].boss, x: boss ? w / 2 : x0 + (side ? W - m : m) + (k % 3 === 1 ? (side ? -1 : 1) * W * .16 : 0), y: (y += boss ? P * 1.25 : P), hue: PALS[wd][k % 4], q: 0 }); if (boss) y += P * .8; }
    this.N = ST.length; this.H = y + 120; this.y = clamp(this.y, 0, this.max());
  }
  max() { return Math.max(0, this.H - this.h * .55); }
  enter() { this.G.ui.stage(Math.min(this.G.stages.length, this.next())); }
  next() { const s = this.G.d.stars; const N = this.G.stages.length; for (let i = 1; i <= N; i++) if (!s[i]) return i; return N + 1; }
  open(id) { if (!this.n.length) this.layout(); this.t = 0; const q = this.n[Math.min(this.G.stages.length - 1, (id || Math.min(this.G.stages.length, this.next())) - 1)]; this.y = clamp(q.y - this.h * .42, 0, this.max()); this.v = 0; this.sel = 0; this.G.view.setWorld(q.w); }
  sy(y) { return this.h * .86 - (y - this.y); }       // экран: первый этап внизу, дорога уходит вверх
  down(p) { this.p = p; this.v = 0; p.my = this.y; p.far = 0; }
  move(p) { if (p !== this.p) return; const d = p.y - p.sy; if (Math.abs(d) > 9 || Math.abs(p.x - p.sx) > 14) p.far = 1; if (p.far) { const o = this.y; this.y = clamp(p.my + d, -40, this.max() + 40); this.v = lerp(this.v, (this.y - o) * 60, .5); } }
  up(p, c) { if (p !== this.p) return; this.p = null; if (p.far || c || p.y < this.G.api.safe.top + 62) return; let b = null, bd = 44 * 44; for (const q of this.n) { const D = (q.x - p.x) ** 2 + (this.sy(q.y) - p.y) ** 2, r = q.boss ? 66 * 66 : bd; if (D < r) { b = q; bd = D; } } if (!b) return; if (b.id > this.next()) { b.q = 1; this.G.audio.clang(0); this.G.api.toast('Сначала этап ' + this.next()); return; } b.q = 1; this.G.audio.note(b.hue, 2); this.G.ui.stage(b.id); }
  wheel(d) { this.v -= d * 5; }
  update(dt) { this.t += dt; if (!this.p) { this.y += this.v * dt; this.v = damp(this.v, 0, 3.2, dt); if (this.y < 0) this.y = damp(this.y, 0, 12, dt); const m = this.max(); if (this.y > m) this.y = damp(this.y, m, 12, dt); } }
  // дорога уходит под верхнюю полосу: сплошной цвет мира, ниже плавно сходит на нет
  roof(g, w) { const v = this.G.view, T = this.G.api.safe.top, H = T + 104, c = LOOKS[v.world].d; v.stamp(g, v.pic('roof', c + H, 0, 0, 8, H, G => { const q = G.createLinearGradient(0, 0, 0, H); q.addColorStop(0, c); q.addColorStop((T + 62) / H, c); q.addColorStop(1, c + '00'); G.fillStyle = q; G.fillRect(0, 0, 8, H); }, 1), 0, 0, w / 8, 1); }
  draw(g, w, h, dt) { this.road(g, w, h, dt); this.roof(g, w); }
  road(g, w, h, dt) {
    const v = this.G.view, d = this.G.d, nx = this.next(), A = v.at.glass, B = v.at.gboss, t = this.t, mid = this.y + h * .36; v.t += dt; v.nb = 0; let cw = 0; for (const q of this.n) if (q.y < mid) cw = q.w; if (cw !== v.world) { v.oldR = 1.4; v.setWorld(cw, 1); }
    // свет под колбами лежит в подложке; пока карта едет, подложка обновляется каждый кадр
    v.sky(g, 1, dt, this.y !== this.oy, G => { for (const q of this.n) { const y = this.sy(q.y); if (y < -90 || y > h + 90 || q.id > nx) continue; const s = d.stars[q.id] || 0, now = q.id === nx, r = (q.boss ? 120 : 62) * (now ? 1.29 : 1); G.globalAlpha = now ? .75 : .22 + s * .1; G.drawImage(v.gl[q.boss ? BJ[q.bk] : q.hue], q.x - r, y - r, r * 2, r * 2); } }); this.oy = this.y;
    const l = this.n, y0 = -90, y1 = h + 90, seg = (f, c, a, lw, dash) => { let on = 0; g.beginPath(); for (let i = 0; i < l.length - 1; i++) { const p = l[i], q = l[i + 1], ya = this.sy(p.y), yb = this.sy(q.y); if (ya < y0 && yb < y0 || ya > y1 && yb > y1 || !f(p, q)) continue; on = 1; g.moveTo(p.x, ya); g.lineTo(q.x, yb); } if (!on) return; g.strokeStyle = c; g.globalAlpha = a; g.lineWidth = lw; g.setLineDash(dash || []); g.stroke(); }; g.lineCap = 'round'; g.lineJoin = 'round';
    for (let k = 0; k < WS.length; k++) seg((p, q) => p.w === k && q.id <= nx, LOOKS[k].a, .34, 11); seg((p, q) => q.id > nx, '#fff', .32, 2.6, [.1, 11]); seg((p, q) => q.id <= nx, '#fff', .85, 2.4); g.setLineDash([]); g.globalAlpha = 1;
    // искра бежит по пройденной дороге к текущей колбе
    if (nx > 1 && nx <= this.N) { const n = Math.min(5, nx - 1), u = t * 1.5 % (n + .7), k = Math.floor(u), f = u - k; if (k < n) { const a = l[nx - 1 - n + k], b = l[nx - n + k]; v.balls(g, { balls: [{ x: lerp(a.x, b.x, f), y: lerp(this.sy(a.y), this.sy(b.y), f), vx: b.x - a.x, vy: a.y - b.y, heat: Math.min(3, k) }] }, dt); } }
    for (let k = 0; k < WS.length; k++) { const q = l[WS[k] - 1]; if (!q) continue; const y = this.sy(q.y - 72); if (y < -40 || y > h + 40) continue; const st = l.slice(WS[k] - 1, WE[k]).reduce((a, x) => a + (d.stars[x.id] || 0), 0), open = q.id <= nx; txt(g, LOOKS[k].n, w / 2, y - 4, 25, open ? '#fff' : 'rgba(255,255,255,.6)', { stroke: 'rgba(10,4,34,.5)' }); txt(g, open ? st + ' из ' + (WE[k] - WS[k] + 1) * 3 : 'впереди', w / 2, y + 17, 14, 'rgba(255,255,255,.8)', { font: 700, stroke: '' }); }
    for (const q of l) {
      const y = this.sy(q.y); if (y < -90 || y > h + 90) continue; q.q = Math.max(0, q.q - dt * 3.2); const s = d.stars[q.id] || 0, now = q.id === nx, lock = q.id > nx, f = lock ? 0 : now ? .5 + .42 * Math.sin(t * 2.2) : [.3, .42, .7, 1][s], z = (1 + Math.sin(q.q * 3.14 * 2) * .1 * q.q) * (now ? 1.08 + .03 * Math.sin(t * 4.4) : 1), hue = q.boss ? BJ[q.bk] : q.hue;
      if (now) { const u = t % 1.6 / 1.6; g.globalAlpha = (1 - u) * .8; g.strokeStyle = '#fff'; g.lineWidth = 2.5; const r = (q.boss ? 58 : 30) + u * 26; g.beginPath(); g.roundRect(q.x - r, y - r, r * 2, r * 2, r * .5); g.stroke(); g.globalAlpha = 1; }
      if (q.boss) { const k = q.bk, kk = B.k * .82 * z, put = (n, cut) => { const r = B.s[n][0], c = clamp(cut, 0, r[3]); g.drawImage(B.img, r[0], r[1] + c, r[2], r[3] - c, q.x + r[4] * kk, y + (r[5] + c) * kk, r[2] * kk, (r[3] - c) * kk); }; if (lock) g.globalAlpha = .62; put(`B_${k}d`, 0); g.globalAlpha = 1; if (!lock) { const r = B.s[`B_${k}l`][0]; put(`B_${k}l`, r[3] * (1 - f)); } if (lock) A.draw(g, 'lock', 0, q.x, y, .001); }
      else { if (lock) g.globalAlpha = .55; v.sprite(g, `b${hue}d`, q.x, y, z); g.globalAlpha = 1; if (!lock) { const r = A.s[`b${hue}l`][0], top = r[5] * A.k; v.sprite(g, `b${hue}l`, q.x, y, z, clamp(lerp(21, -27, f) - top, 0, 60)); } v.num(g, q.id, hue, q.x, y + 2, 1.12 * z); }
      if (s) { const yy = y + (q.boss ? 54 : 37); for (let i = 0; i < 3; i++) { const on = i < s, x = q.x + (i - 1) * 15; v.at.icons.draw(g, on ? 'm_star1' : 'm_star0', 0, x, yy, on ? .155 : .13); } }
    }
  }
}
