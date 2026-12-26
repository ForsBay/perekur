// Вид мира: небо и посёлок, задняя стена, порода, лава, трос, бур, твари, свет. Координаты мира в метрах, на холсте 48 точек на метр
import { clamp, lerp, damp, glow, TAU, ease } from '../lib/core.js';
import { Q, NX, W, SH, SR, SPL, LAYER, LAYERS, ORES, BODY } from './content.js';
import { STEEL, hash } from './world.js';
import { onRail } from './rope.js';
import { itemU, isOn } from './jerk.js';
import { px, py } from './guard.js';
import { Rock, CH } from './rock.js';
import { drawHunt, brightHunt, lightHunt, gunsOn, ghost } from './huntview.js';
import { lit, beam, PUFF, QL, setQ } from './gfx.js';
export const U = 48; const c0 = V => Math.max(0, V.cam.y), hyp = (a, b) => Math.sqrt(a * a + b * b), TOUCH = !!globalThis.matchMedia?.('(pointer: coarse)').matches;      // на телефоне задняя стена без сдвига: минус целый слой на каждый кадр
const BACK = [['cool', 6], ['hold', 2], ['tank', 1], ['winch', 3], ['engine', 4], ['echo', 8]], FRONT = [['hull', 5], ['lamp', 7]];
const SIGNH = { armory: 2.35, museum: 2.1, workshop: 2.2, market: 2.1, hangar: 1.5, rocket: 3.2, board: 1.7 };
export const HOUSES = [['museum', 12.7, 'museum'], ['workshop', 16.2, 'shop'], ['armory', 23.3, 'arms'], ['market', 26.45, 'market'], ['hangar', 29.3, 'drones'], ['rocket', 32.3, 'planets'], ['board', 9.9, 'tasks']];

const LEAN = new Set(['burrow', 'dash', 'shoot', 'zap', 'bomb']);
export class View {
  houses = HOUSES;
  constructor(api, art) {
    this.api = api; this.a = art; this.cam = { x: 20, y: -1, z: 1 }; this.rock = new Rock(art, api.dpr > 1.4 ? 64 : 48); this.lc = document.createElement('canvas'); this.lg = this.lc.getContext('2d'); this.t = 0; this.lead = [0, 0]; this.spin = 0; this.sq = 0; this.tilt = 0; this.head = 0; this.trail = []; this.pods = []; this.fall = []; this.zp = []; this.fire1 = []; this.shk = 0; this.resize(api.w, api.h);
    this.blob = blob(); this.white = null; this.wav = 0; this.fire = 0; this.look = 0; this.lamp = 5; this.hub = 1; this.fat = 1; this.tk = 1; this.dg = [0, 0]; if (this.tight) this.rock.ppm = 48;
  }
  resize(w, h) { this.w = w; this.h = h; const s0 = clamp(Math.sqrt(w * h) / 12.6, 38, 64), s = Math.max(24, Math.min(s0, w / 12.9, h / 10.5)); this.S = s / U; this.tight = s < s0 - .5; /* на узком экране мира видно не меньше 12,9 × 10,5 м */ const k = 7; this.lc.width = Math.ceil(w / k) + 8; this.lc.height = Math.ceil(h / k) + 8; this.lk = k; this.lt = null; }
  bind(w) { this.wd = w; this.rock.bind(w); }
  // узкий экран: камера чуть выглядывает к тому, кто замахнулся или летит на бур; рой её не тянет
  lean(R, B) {
    const o = this.lo ||= [0, 0]; o[0] = o[1] = 0; if (B) { if (B.hide && !B.set) return o; o[0] = clamp((B.x - R.x) * .3, -3, 3); o[1] = clamp((B.y - R.y) * .2, -2, 2); return o; }
    let b = null, m = 12; for (const e of R.en) { if (e.dead || e.calm || !LEAN.has(e.b)) continue; const d = hyp(e.x - R.x, e.y - R.y); if (d < m) { m = d; b = e; } } if (b && m > .5) { const k = Math.min(1.5, m * .24) / m; o[0] = (b.x - R.x) * k; o[1] = (b.y - R.y) * k; } return o;
  }
  // метры → экран
  sx(x) { return (x - this.cam.x) * U * this.cam.z + this.w / 2; }
  sy(y) { return (y - this.cam.y) * U * this.cam.z + this.h / 2; }
  wx(x) { return (x - this.w / 2) / (U * this.cam.z) + this.cam.x; }
  wy(y) { return (y - this.h / 2) / (U * this.cam.z) + this.cam.y; }
  hubCam() { const wide = this.w > this.h * 1.1, z = clamp(this.w / (wide ? 27 : 17.4), 20, 58) / U; return { x: wide ? 21.2 : 20.1, y: wide ? -(this.h * .5 - this.h * .30) / (U * z) + .1 : -(this.h * .5 - this.h * .60) / (U * z) - 1.4, z }; }

  update(dt, R, mode) {
    this.t += dt = Math.max(0, dt || 0); const c = this.cam; let tx, ty, tz, k = 5;
    if (mode === 'hub' || !R) { const q = this.hubCam(); tx = q.x; ty = q.y; tz = q.z; k = 3.2; this.hub = damp(this.hub, 1, 4, dt); }
    else {
      this.hub = damp(this.hub, 0, 5, dt); const J = R.J, v = hyp(R.vx, R.vy), B = R.G && !R.G.dead && R.mode === 'dig' ? R.G : null, nr = B ? 1 - clamp((Math.abs(R.y - B.cy) - 8) / 5) : 0;
      if (R.mode === 'jerk' && J) { const la = clamp(J.v * .30, 1, 7.5), q = onRail(J.r, Math.min(J.L, J.s + la), 0); this.lead[0] = damp(this.lead[0], q.x - R.x, 5, dt); this.lead[1] = damp(this.lead[1], q.y - R.y, 5, dt); tz = this.S * (J.ph === 'tense' ? 1.12 : this.tight ? lerp(1, .84, clamp(J.v / 24)) : lerp(.92, .74, clamp(J.v / 24))); k = 14; }
      else { const a = R.dig > .3 ? 1.1 : .5; this.lead[0] = damp(this.lead[0], Math.cos(R.ang) * a + R.vx * .16, 2.4, dt); this.lead[1] = damp(this.lead[1], Math.sin(R.ang) * a + R.vy * .20 + .5, 2.4, dt); tz = this.S * lerp(1 - clamp((v - 6) / 12) * .12, .74, nr); k = 8;
        if (this.tight) { const L = this.lead, q = this.h > this.w ? .34 : .2, hw = this.w / (2 * U * c.z), hh = this.h / (2 * U * c.z), d = this.lean(R, nr > .5 ? B : null), g = this.dg; g[0] = damp(g[0], d[0], 2.2, dt); g[1] = damp(g[1], d[1], 2.2, dt); L[0] = damp(L[0], clamp(Math.cos(R.ang) * a * 1.2 + R.vx * .26, -hw * .36, hw * .36), 2.4, dt); L[1] = damp(L[1], clamp(Math.sin(R.ang) * a * 1.5 + R.vy * .34 + .6, -hh * q, hh * q), 2.4, dt); } }
      tx = R.x + this.lead[0] * (1 - nr); ty = R.y + this.lead[1] * (1 - nr); if (nr) { tx = lerp(tx, B.cx, .5 * nr); ty = lerp(ty, B.cy, .4 * nr); } if (this.tight && R.mode === 'dig') { tx += this.dg[0]; ty += this.dg[1]; } if (R.mode === 'done') { ty = R.y - 1; k = 4; }
    }
    c.x = damp(c.x, tx, k, dt); c.y = damp(c.y, ty, k, dt); c.z = damp(c.z, tz, mode === 'hub' ? 3 : 3.4, dt); if (R && mode !== 'hub') { const hw = this.w / (2 * U * c.z), mx = hw * .72, my = this.h / (2 * U * c.z) * .66; c.x = clamp(c.x, R.x - mx, R.x + mx); c.y = clamp(c.y, R.y - my, R.y + my); c.x = hw * 2 > W ? 20 : clamp(c.x, hw - 1.2, W - hw + 1.2); }
    this.fat = lerp(clamp(35 / (U * c.z), 1, 1.3), 1, this.hub); this.tk = lerp(clamp(.85 / c.z, 1, 1.45), 1, this.hub); // мелкий план: бур, твари, трос и надписи чуть крупнее, чтобы читались
    this.shk = Math.max(0, this.shk - dt * 2.4); if (R) this.podAnim(dt, R);
  }
  podAnim(dt, R) {
    const J = R.mode === 'jerk' ? R.J : null; this.spin += dt * (J ? 2 : R.dig > .2 ? 4.2 : 1); this.sq = damp(this.sq, 0, 9, dt); let rot = R.ang - Math.PI / 2; rot = Math.atan2(Math.sin(rot), Math.cos(rot)); let d = rot - this.tilt; d = Math.atan2(Math.sin(d), Math.cos(d)); this.tilt += d * (1 - Math.exp(-(J ? 18 : 12) * dt)); this.head = damp(this.head, clamp(R.vx * .1, -.5, .5), 6, dt); this.fire = damp(this.fire, J ? 0 : R.boost ? 1.5 : R.vy < -1 ? 1 : 0, 10, dt); this.wav = Math.max(0, this.wav - dt * 1.6); this.lamp = damp(this.lamp, R.s.lamp * (R.G ? 1.5 : 1), 3, dt);
    // груз на хвосте: идёт по следу бура и раскачивается
    if (J && J.ph === 'fly') { const T = this.trail; if (!T.length || hyp(T[0][0] - R.x, T[0][1] - R.y) > .12) { T.unshift([R.x, R.y]); if (T.length > 90) T.pop(); } while (this.pods.length < J.pods) this.pods.push({ x: R.x, y: R.y, o: 0, vo: 0, r: 0 }); this.pods.length = Math.min(this.pods.length, J.pods); let q = 0, acc = hyp(T[0][0] - R.x, T[0][1] - R.y), n = 0; for (const p of this.pods) { const need = .95 + n * .72; while (q < T.length - 1 && acc < need) { acc += hyp(T[q][0] - T[q + 1][0], T[q][1] - T[q + 1][1]); q++; } const a = T[Math.max(0, q - 2)], b = T[Math.min(T.length - 1, q + 2)], l = hyp(a[0] - b[0], a[1] - b[1]) || 1, nx = -(a[1] - b[1]) / l, ny = (a[0] - b[0]) / l; p.vo += (-p.o * 70 - p.vo * 5 + (J.du || 0) * 2.6 * (n + 1) * .5) * dt; p.o = clamp(p.o + p.vo * dt, -.45, .45); const ex = T[q][0] + nx * p.o * (.5 + n * .22), ey = T[q][1] + ny * p.o * (.5 + n * .22); p.x = ex; p.y = ey; p.r = Math.atan2(a[1] - b[1], a[0] - b[0]) + Math.PI / 2 + p.o * .8; n++; } }
    else if (!J && this.trail.length) { this.trail.length = 0; this.pods.length = 0; }
    for (let i = this.fall.length - 1; i >= 0; i--) { const f = this.fall[i]; f.vy += 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.r += f.vr * dt; if ((f.t -= dt) <= 0) this.fall.splice(i, 1); }
  }

  // породы и стены восьми слоёв занимают 50 МБ: раскодированными держим только ближние, остальные возвращаем картинкой. Страж грузится на подходе
  warm(y, up = 0) { if (!globalThis.createImageBitmap || !this.wd) return; const A = this.a, S = A.src ||= { rock: [...A.rock], back: [...A.back], boss: A.boss?.img }, need = new Set(); for (const d of up ? [0, -40, -110, -180] : [0, -25, 60, 130]) need.add(this.wd.layerOf(Math.max(0, Math.floor((y + d) / SH))).ty); const all = [];
    for (const k of ['rock', 'back']) for (let i = 0; i < S[k].length; i++) { const on = A[k][i] !== S[k][i], q = k + i, W = A.wait ||= new Set(); if (need.has(i) && !on && !W.has(q)) { W.add(q); all.push(createImageBitmap(S[k][i]).then(b => { A[k][i] = b; if (k === 'rock') this.rock?.pats.delete('r' + i); }, () => {}).then(() => W.delete(q))); } else if (!need.has(i) && on) { const b = A[k][i]; A[k][i] = S[k][i]; if (k === 'rock') this.rock?.pats.delete('r' + i); b.close?.(); } }
    if (S.boss) { const near = (y % LAYER + LAYER) % LAYER > LAYER - 75 && y > 0, B = A.boss; if (near && B.img === S.boss && !A.bw) { A.bw = 1; createImageBitmap(S.boss).then(b => { A.bw = 0; B.img = b; B.tints.clear(); B.tint('#ffffff', .35); }, () => {}); } else if (!near && B.img !== S.boss) { const b = B.img; B.img = S.boss; B.tints.clear(); b.close?.(); } } return Promise.all(all); }

  draw(g, R, o = {}) {
    setQ(this.api.quality);
    if ((this.wt = (this.wt || 0) + 1) % 40 === 1) this.warm(R ? R.y : c0(this), R?.mode === 'jerk');
    const { w, h, cam: c, a: A } = this, z = c.z * U; const sh = this.shk > 0 ? this.shk * this.shk * 9 : 0, ox = sh ? (Math.sin(this.t * 71) + Math.sin(this.t * 113)) * sh * .5 : 0, oy = sh ? (Math.cos(this.t * 83) + Math.sin(this.t * 97)) * sh * .5 : 0;
    const x0 = c.x - (w / 2 + 12) / z, x1 = c.x + (w / 2 + 12) / z, y0 = c.y - (h / 2 + 12) / z, y1 = c.y + (h / 2 + 12) / z; this.b = [x0, y0, x1, y1];
    const D = g.getTransform(), q = D.a * c.z, screen = () => g.setTransform(D.a, 0, 0, D.a, D.e, D.f), world = () => g.setTransform(q, 0, 0, q, D.e + (w / 2 + ox) * D.a - c.x * U * q, D.f + (h / 2 + oy) * D.a - c.y * U * q);
    if (y0 < 0) this.sky(g, x0, x1, y0); world();
    if (y1 > 0) { this.rock.bake = TOUCH || this.api.quality < 1; this.rock.prep(x0, y0, x1, y1, this.api.quality < .7 ? 3 : 2); this.back(g, x0, y0, x1, y1); this.lavaBody(g, y0, y1, x0, x1); this.rock.draw(g, x0, y0, x1, y1, U); } if (y0 < 1.5) this.town(g, R, o);
    if (R) { this.objects(g, R, x0, y0, x1, y1); if (R.J) this.items(g, R); if (R.G) this.a.boss && this.guard(g, R); this.foes(g, R); drawHunt(this, g, R); if (this.place) ghost(this, g, R, this.place); }
    if (R) this.ropeBase(g, R); if (R && !o.nopod) this.pod(g, R); this.fxA?.draw(g);
    // свет: маленький холст с запасом по краям, обновляется через кадр и ездит вместе с камерой. Над землёй он белый, там не рисуем
    if (y1 > 0) { this.light(R); screen(); const l = this.lt, k = c.z / l.z, W = this.lc.width * this.lk * k, H = this.lc.height * this.lk * k, X = (l.x - c.x) * z + w / 2 + ox - W / 2, Y = (l.y - c.y) * z + h / 2 + oy - H / 2, cut = clamp((this.sy(0) + oy - h / 14 - Y) / H, 0, .98); g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.drawImage(this.lc, 0, this.lc.height * cut, this.lc.width, this.lc.height * (1 - cut), X, Y + H * cut, W, H * (1 - cut)); g.globalCompositeOperation = 'source-over'; }
    world(); if (R) { g.globalCompositeOperation = 'lighter'; this.bright(g, R); if (R.G && this.a.boss) this.guardFx(g, R); brightHunt(this, g, R); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } this.fxB?.draw(g); screen();
  }
  sky(g, x0, x1, y0) {
    const { w, h, a: A } = this, gy = this.sy(0), k = Math.max(w / 1280, h * .9 / 800, .62) * (1 + (this.cam.z / this.S - 1) * .15), W2 = 1280 * k, H2 = 800 * k, ox = -(this.cam.x - 20) * U * this.cam.z * .12, y = gy - H2 * .71 + (h * .6 - gy) * .12; g.fillStyle = '#5a3488'; g.fillRect(0, 0, w, Math.max(0, y + 2)); let x = (w - W2) / 2 + ox; g.drawImage(A.sky, x, y, W2, H2); if (x > 0) g.drawImage(A.sky, 0, 0, 2, 800, 0, y, x + 1, H2); if (x + W2 < w) g.drawImage(A.sky, 1278, 0, 2, 800, x + W2 - 1, y, w - x - W2 + 2, H2);
    const tn = SKYT[this.wd?.P?.id]; if (tn) { g.globalCompositeOperation = 'multiply'; g.fillStyle = tn; g.fillRect(0, 0, w, Math.min(h, gy + 60)); g.globalCompositeOperation = 'source-over'; }
  }
  // таблички над домами: имя, число доступных покупок, условие открытия
  signboards(g) {
    const S = this.signs, z = this.cam.z * U; if (!S) return; const f = Math.round(clamp(z * .5, 11.5, 16) * 2) / 2, d = this.api.dpr || 2;
    for (const [n, hx] of HOUSES) { const q = S[n]; if (!q) continue; const [t, k, lock] = q, X0 = this.sx(hx); if (X0 < -8 || X0 > this.w + 8) continue; const c = this.sign(t, k, lock, f, d, n === 'museum'), X = clamp(X0, c.w / 2 + 5, this.w - c.w / 2 - 5), Y = this.sy(-SIGNH[n]) - c.h / 2 - f * .7 - (k ? Math.abs(Math.sin(this.t * 3.4)) * 5 : 0);
      g.globalAlpha = lock ? .72 : 1; g.fillStyle = '#1a0e0a'; g.beginPath(); g.moveTo(X0 - 7, Y + c.h / 2 + 1); g.lineTo(X0 + 7, Y + c.h / 2 + 1); g.lineTo(X0, Y + c.h / 2 + 9); g.fill(); g.drawImage(c.c, X - c.w / 2 - 16, Y - c.h / 2 - 16, c.w + 32, c.h + 32); g.globalAlpha = 1; }
  }
  sign(t, k, lock, f, d, left) {
    const M = this.sg ||= new Map(), key = [t, k, lock, f, d].join('|'); let c = M.get(key); if (c) return c; if (M.size > 24) M.clear();
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), F = `900 ${f}px "Golos Text",sans-serif`; g.font = F; const w = Math.max(g.measureText(t).width, lock ? f * 3.6 : 0) + f * 1.1, hh = f * (lock ? 2.75 : 1.75); cv.width = Math.ceil((w + 32) * d); cv.height = Math.ceil((hh + 32) * d); g.setTransform(cv.width / (w + 32), 0, 0, cv.height / (hh + 32), 0, 0); g.translate(w / 2 + 16, hh / 2 + 16); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = F;
    g.fillStyle = '#1a0e0a'; g.beginPath(); g.roundRect(-w / 2 - 2.5, -hh / 2 - 2.5, w + 5, hh + 5, f * .62); g.fill(); g.fillStyle = k ? '#ff9a2e' : '#6a402a'; g.beginPath(); g.roundRect(-w / 2, -hh / 2, w, hh, f * .5); g.fill(); g.fillStyle = k ? '#3a1404' : '#fff3e2'; g.fillText(t, 0, (lock ? -f * .5 : 0) + 1);
    if (lock) { g.font = `800 ${f * .78}px "Golos Text",sans-serif`; g.fillStyle = '#e8c8b0'; g.fillText(lock, 0, f * .62); } if (k) { const r = f * .72, bx = left ? -w / 2 + 2 : w / 2 - 2, by = -hh / 2; g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, r + 2.5, 0, TAU); g.fill(); g.fillStyle = '#ff4b3e'; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = `900 ${f * .95}px "Golos Text",sans-serif`; g.fillText(k > 9 ? 9 : k, bx, by + 1); }
    c = { c: cv, w, h: hh }; if (document.fonts?.check?.(F) !== false) M.set(key, c); return c;
  }
  town(g, R, o) {
    const T = this.a.town, S = o.S, t = this.t, d = (n, f, x, y = 0, s = 1) => T.draw(g, n, f, x * U, y * U, s, Math.abs(s)); for (const [n, x, y, s] of [['tree', 7.2, 0, 1], ['tree', 14.45, 1, .72], ['tree', 24.95, 2, .8], ['tree', 27.95, 0, .72], ['tree', 34.8, 0, 1.15], ['tree', 4, 1, 1.2], ['tree', 37.4, 2, 1]]) d(n, y, x, .1, s);
    for (const [n, x] of HOUSES) { const b = o.bump?.[n] || 0; T.draw(g, n, 0, x * U, 4, 1 + b * .06, 1 - b * .08); } d('lantern', 0, 21.55, .06); d('lantern', 0, 18.45, .06, -1); const wn = R && R.mode === 'jerk' ? t * 26 : R && R.vy > .3 ? t * R.vy * 1.4 : 0; d('winch', wn & 3, 20, .08);
    for (let i = 0; i < 18; i++) { const x = 1.2 + i * 2.25; if (Math.abs(x - 20) < 1.7) continue; d('bush', i % 3, x, .12); } d('bush', 0, 17.75, .14, .6); d('bush', 1, 22.3, .14, .6);
    if (!R) { const a = Math.sin(t * 1.1) * .1, px = 20 + a * 1.9, py = -.78; g.strokeStyle = '#2a1016'; g.lineCap = 'round'; for (const [c, w] of [['#2a1016', 7], ['#ff9a2e', 4.4], ['#fff0b8', 1.7]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(20 * U, -2.55 * U); g.lineTo(px * U - a * 22, (py - .46) * U); g.stroke(); } this.idle ||= { ang: 0, vx: 0, vy: 0, dig: 0, inv: 0, t: 0, cold: 0, mode: 'x' }; const q = this.idle; q.x = px; q.y = py; q.vx = Math.sin(t * .6) * 5; this.tilt = a; this.spin += .004; this.sq *= .9; this.pod(g, q); }
    if (S?.pl.drones) for (let i = 0; i < Math.min(6, S.pl.drones); i++) { const q = t * .22 + i * 1.05, p = q % 1 * TAU; this.a.main.draw(g, 'drone', t * 14, (23.5 + Math.cos(p) * (3 + i * .4)) * U, (-3.4 - i * .28 + Math.sin(p * 2) * .5) * U, -Math.sin(p) >= 0 ? .75 : -.75, .75); }
  }
  // задняя стена только там, где в породе есть просвет
  back(g, x0, y0, x1, y1) { const A = this.a, p = .14, ox = this.cam.x * p, oy = this.cam.y * p, S = 8; for (const [a, b, c, d] of this.rock.holes(x0, Math.max(0, y0), x1, y1)) for (let j = Math.floor((b - oy) / S); j <= Math.floor((d - oy) / S); j++) { const Y = j * S + oy, t = Math.max(b, Y), m = Math.min(d, Y + S); if (m - t < .01) continue; const im = A.back[this.wd.layerOf(Math.max(0, Math.floor((Y + 4) / SH))).ty], q = im.width / S; for (let i = Math.floor((a - ox) / S); i <= Math.floor((c - ox) / S); i++) { const X = i * S + ox, l = Math.max(a, X), r = Math.min(c, X + S); if (r - l < .01) continue; g.drawImage(im, (l - X) * q, (t - Y) * q, (r - l) * q, (m - t) * q, l * U, t * U, (r - l) * U + .8, (m - t) * U + .8); } } }
  strips(y0, y1, f) { for (let i = Math.max(0, Math.floor(y0 / SH)); i <= Math.floor(y1 / SH); i++) f(this.wd.strip(i)); }
  lavaBody(g, y0, y1, x0, x1) { this.lv = this.lv || []; this.lv.length = 0; this.strips(y0, y1, st => { if (!st.L) return; for (let r = 0; r < SR; r++) { const y = (st.i * SR + r + .5) * Q; if (y < y0 - 1 || y > y1 + 1) continue; for (let c = Math.max(1, Math.floor(x0 / Q)); c < Math.min(NX - 1, x1 / Q); c++) { const l = st.L[r * NX + c]; if (!l) continue; if ((c ^ r) & 1 && l > 6 && r && st.L[r * NX - NX + c] > 6 && st.L[r * NX + NX + c] > 6 && st.L[r * NX + c - 1] > 6 && st.L[r * NX + c + 1] > 6) continue; /* в толще лавы соседние пятна перекрывают клетку целиком */ const x = (c + .5) * Q, top = r && !st.L[r * NX - NX + c] ? Math.sin(this.t * 2 + x * 2) * .05 : 0; const s = (.5 + l * .055) * U * 2; g.drawImage(this.blob, x * U - s / 2, (y + top + (8 - l) * .03) * U - s / 2, s, s); if ((c & 1) === (r & 1)) this.lv.push(x, y, l); } } }); }

  objects(g, R, x0, y0, x1, y1) {
    const M = this.a.main, t = this.t; this.gl = this.gl || []; this.gl.length = 0; const gl = this.gl;
    this.strips(y0 - 1, y1 + 1, st => { for (const e of st.o) {
      if (st.tk[e.id] && e.k !== 'door' || e.x < x0 - 1.5 || e.x > x1 + 1.5 || e.y < y0 - 1.5 || e.y > y1 + 1.5) continue; const X = e.x * U, Y = e.y * U; if (e.born < 1.01 && e.born > 0) e.born = Math.max(0, e.born - .02); const b = e.born ? 1 - e.born : 1;
      switch (e.k) {
        case 'ore': { const j = e.w > 0 ? (Math.random() - .5) * 3 : 0, s = e.r / .5 * (e.w > 0 ? 1.06 : 1) * b, f = hash(e.id, st.i, 3) * 2 | 0; g.globalAlpha = .55; g.drawImage(glow('#140618', 32), X - 34 * s, Y - 34 * s, 68 * s, 68 * s); g.globalAlpha = 1; M.draw(g, 'ore' + e.t.toString(16), f, X + j, Y - j, s * .92); gl.push(e.x, e.y, e.t, e.rev > R.t ? 1 : 0, .55); break; }
        case 'nug': { const j = e.w > 0 ? (Math.random() - .5) * 4 : 0; g.globalAlpha = .6; g.drawImage(glow('#140618', 32), X - 62, Y - 62, 124, 124); g.globalAlpha = 1; M.draw(g, 'nug' + e.t.toString(16), 0, X + j, Y, 1.25 * (1 + Math.sin(t * 3 + e.x) * .02) * b, undefined, Math.sin(t + e.x) * .05); gl.push(e.x, e.y, e.t, e.rev > R.t ? 1 : .35, 1.2); break; }
        case 'cr': M.draw(g, 'cr' + st.ty, 0, X, Y - 4, .85 * b); gl.push(e.x, e.y - .2, -1 - st.ty, 0, .9); break;
        case 'chest': M.draw(g, 'chest', 0, X, Y + 22, 1.05); gl.push(e.x, e.y, 5, e.rev > R.t ? 1 : 0, .8); break;
        case 'art': { const y = Y - 14 + Math.sin(t * 2) * 5; this.a.arts ? this.a.arts.draw(g, 'a' + e.a, 0, X, y, 1) : this.a.ui.draw(g, 'c_seal', 0, X, y, 1); gl.push(e.x, e.y - .3, 13, 1, 1.4); break; }
        case 'fuel': M.draw(g, 'fuel', 0, X, Y + 21, .9 * b); gl.push(e.x, e.y - .1, 3, 0, 1); break;
        case 'rep': M.draw(g, 'rep', 0, X, Y + 24, 1); gl.push(e.x, e.y - .2, 1, 0, 1.2); break;
        case 'mer': M.draw(g, 'mer', t * 5, X, Y + 24, 1.1); gl.push(e.x + .7, e.y - .6, 3, 0, 1.6); break;
        case 'nest': M.draw(g, 'nest', t * 6, X, Y, .95); gl.push(e.x, e.y, 5, 0, 1.5); break;
        case 'gas': M.draw(g, 'gas', t * 5, X, Y, .95); gl.push(e.x, e.y, 12, 0, .8); break;
        case 'boul': { const j = e.fall > 0 ? (Math.random() - .5) * 5 : 0; M.draw(g, 'boul' + st.ty, e.id & 1, X + j, Y, 1.22, undefined, e.fall !== undefined && e.fall <= 0 ? t * 3 : 0); break; }
        case 'spike': { const j = e.fall > 0 ? (Math.random() - .5) * 5 : 0; M.draw(g, st.ty === 3 ? 'spike3' : st.ty === 4 ? 'spike4' : 'spike1', 0, X + j, Y - 22, 1); break; }
        case 'gear': M.draw(g, 'gear', 0, X, Y, e.r / .8 || 1, undefined, t * 1.6 * (e.id & 1 ? 1 : -1)); break;
        case 'vent': M.draw(g, 'vent', 0, X, Y + 24, 1); gl.push(e.x, e.y - 1, 7, 0, .7); break;
        case 'btn': M.draw(g, 'btn', e.on > 0 ? 1 : 0, X, Y + 24, 1); break;
        case 'door': if (!e.open) M.draw(g, 'door', 0, X, Y, 1); break;
        case 'mir': M.draw(g, 'mir', 0, X, Y, e.o ? -1 : 1, 1); break;
        case 'recv': M.draw(g, 'recv', e.on ? 1 : 0, X, Y, 1); if (e.on) gl.push(e.x, e.y, 8, 0, 1); break;
        case 'emit': M.draw(g, 'emit', 0, X, Y, 1, 1, Math.atan2(e.dy, e.dx)); gl.push(e.x, e.y, 8, 0, .8); break;
        case 'note': M.draw(g, 'note', 0, X, Y + 20, 1); gl.push(e.x, e.y, 1, 0, .8); break;
      } } });
    for (const q of R.sv.pods) if (q.y > y0 - 1 && q.y < y1 + 1) { M.draw(g, 'cargo', 0, q.x * U, q.y * U, .9, undefined, Math.sin(t * 2 + q.x) * .2); gl.push(q.x, q.y, 5, 0, .8); }
    for (const m of R.mn) { M.draw(g, 'mine', m.bt || (m.t * 8 | 0) & 1, m.x * U, m.y * U, 1); gl.push(m.x, m.y, 10, 0, .7); }
    for (const q of R.grab) if (q.g > 0) { g.strokeStyle = '#6a4224'; g.lineCap = 'round'; for (const s of [-1, 1]) { g.lineWidth = 9; g.beginPath(); g.moveTo(q.x * U + Math.cos(q.a) * s * 46, q.y * U + Math.sin(q.a) * s * 46); g.quadraticCurveTo(q.x * U + Math.cos(q.a + 1) * s * 26, q.y * U + Math.sin(q.a + 1) * s * 26, q.x * U + Math.cos(q.a) * s * 46 * (1 - q.g), q.y * U + Math.sin(q.a) * s * 46 * (1 - q.g)); g.stroke(); } }
  }
  items(g, R) {
    const J = R.J, M = this.a.main, t = this.t, b = this.b; this.jl = this.jl || []; this.jl.length = 0;
    for (let n = Math.max(0, J.i0 - 2); n < J.items.length; n++) {
      const i = J.items[n]; if (i.s > J.s + 30) break; if (i.d && i.k === 'fly') continue; const u = itemU(i, J.t), q = onRail(J.r, i.s, u), nx = -q.ty, ny = q.tx, X = q.x * U, Y = q.y * U; if (q.x < b[0] - 2 || q.x > b[2] + 2 || q.y < b[1] - 2 || q.y > b[3] + 2) continue; const ty = this.wd.at(Math.max(0, q.y)).ty, sg = i.sg || 1, wall = sg < 0 ? q.wl : q.wr, W0 = (v, k = 0) => [(q.x - nx * u + nx * v + q.tx * k) * U, (q.y - ny * u + ny * v + q.ty * k) * U], out = Math.atan2(-sg * ny, -sg * nx);
      if (i.k === 'fly') { const w = Math.sin(t * 5 + i.s) * 3; M.draw(g, 'fly', t * 22 + n, X + w, Y + w * .6, i.g ? 1.05 : .85); this.jl.push(q.x, q.y, i.g ? 1 : 0); }
      else if (i.k === 'cry') { if (i.d !== 1) { const [x, y] = W0(sg * Math.min(wall, 1.5)); M.draw(g, 'cr' + ty, 0, x, y, .72, .72, out + Math.PI / 2); this.jl.push(q.x, q.y, 2); } }
      else if (i.k === 'rock') { if (i.d !== 1 || !i.hit) M.draw(g, 'boul' + ty, i.v & 1, X, Y, i.r / .56 * 1.15, undefined, t * .6 + i.v); }
      else if (i.k === 'maw') { const e = i.w ? ease.out(clamp((J.t - i.w) * 3.2)) : .12, [x, y] = W0(sg * (lerp(wall + 1.1, .62, e))); M.draw(g, 'maw', t * 9, x, y, Math.cos(out) > 0 ? 1.05 : 1.05, Math.cos(out) > 0 ? -1.05 : 1.05, out - Math.PI); }
      else if (i.k === 'spike') for (let k = -1; k < 2; k++) { const [x, y] = W0(sg * (wall + .15), k * .42), L = (wall + (k ? -.1 : .1)) / 1.1; M.draw(g, ty === 3 ? 'spike3' : ty === 4 || ty === 6 ? 'spike4' : 'spike1', 0, x, y, .8, clamp(L, .5, 1.6), out - Math.PI / 2); }
      else if (i.k === 'beam' || i.k === 'lava') { const [x, y] = W0(sg * (wall + .05)); if (i.k === 'beam') M.draw(g, 'emit', 0, x, y, .8, .8, out); else M.draw(g, 'deco5', 0, x, y, 1.3, 1.3, out + Math.PI / 2); const on = isOn(i, J.t), [x2, y2] = W0(sg * -.12); i.lz = [x, y, x2, y2, on]; }
      else if (i.k === 'gate' || i.k === 'clot') { const c = u, k = i.k === 'gate' ? 'gate' : 'clot'; for (const s of [-1, 1]) { const [x, y] = W0(c + s * (.44 + (i.k === 'gate' ? .22 : 0))), a = Math.atan2(-s * ny, -s * nx); M.draw(g, k, t * 6, x, y, 1, 1, a); } }
      else if (i.k === 'gear') M.draw(g, 'gear', 0, X, Y, .62, undefined, t * 7); else if (i.k === 'bats') { for (let k = 0; k < 3; k++) { const x = X + Math.sin(t * 7 + k * 2) * 14, y = Y + Math.cos(t * 6 + k * 2.4) * 14; this.a.foes ? this.a.foes.draw(g, 'bat', t * 14 + k, x, y, .8) : M.draw(g, 'fly', t * 20, x, y, 1); } }
      else if (i.k === 'curtain') { const a = Math.atan2(ny, nx), d = i.d ? 1 : 0; M.draw(g, 'curtain', d, X, Y, (q.wl + q.wr) / 2.5, .75, a); }
    }
  }
  FR = FR;
  foes(g, R) {
    const F = this.a.foes, t = this.t; if (!F) { for (const e of R.en) { g.fillStyle = '#e0487a'; g.beginPath(); g.arc(e.x * U, e.y * U, e.r * U, 0, TAU); g.fill(); } return; } const wh = F.tint('#ffffff', .75), gd = R.en.some(e => e.gold) ? F.tint('#ffc21a', .62) : 0;
    const vb = this.b; for (const e of R.en) { if (e.x < vb[0] - 1.2 || e.x > vb[2] + 1.2 || e.y < vb[1] - 1.2 || e.y > vb[3] + 1.2) continue; const X = e.x * U, Y = e.y * U, img = e.hit > 0 ? wh : e.gold ? gd : undefined, nm = e.f === 'moth' && e.calm !== 0 ? 'mothz' : e.f; let f = t * 8, sx = e.r / FR[e.f][0] * this.fat, rot = 0, dir = (Math.abs(e.vx) > .2 ? Math.sign(e.vx) : e.dir) || 1, sy = sx; const D = FR[e.f];
      if (D[1] === 'head') { rot = Math.atan2(e.vy, e.vx); dir = 1; if (Math.cos(rot) < 0) sy = -sy; } else if (D[1] === 'spin') rot = e.a; if (e.gn) { rot = Math.sin(t * 22) * .12; dir = e.x < e.q?.[2] ? 1 : -1; if (dir < 0) { rot += Math.PI; sy = -Math.abs(sy); } } if (e.b === 'moth' && e.calm !== 0) dir = 1; if (e.b === 'queen') { f = t * 5; dir = R.x < e.x ? -1 : 1; } if (e.b === 'egg') { const p = 1 + Math.sin(t * (e.hT < 2.5 ? 26 : 4) + e.x) * (e.hT < 2.5 ? .09 : .03); sx *= p; sy /= p; f = e.hT < 2.5 && R.den?.on ? 1 : 0; rot = (e.a || 0) - Math.PI / 2; } if (e.st === 1) { const p = 1 + Math.sin(t * 30) * .08; sx *= p; sy *= p; } if (e.f === 'urchin') f = e.a > .5 ? 1 : 0; if (e.f === 'snare') f = t * 5; if (e.f === 'puff' || e.f === 'ember') { const p = e.st ? 1.3 : 1 + Math.sin(t * 4 + e.x) * .05; sx *= p; sy *= p; }
      F.draw(g, nm, f, X, Y, sy < 0 || rot ? sx : sx * dir, sy, rot || (sy < 0 ? 1e-6 : 0), 1, img); if (e.stole) this.a.ui.draw(g, 'c_coin', 0, X, Y - 26, .5); }
    for (const b of R.sh) { if (b.wait && b.t > 3.95) continue; const X = b.x * U, Y = b.y * U; if (b.k === 'rock') this.a.main.draw(g, 'boul' + this.wd.at(Math.max(0, b.y)).ty, 0, X, Y, .5, undefined, t * 4); else if (b.k === 'goo') this.a.arms?.draw(g, 'goo', 0, X, Y, (1.3 + Math.sin(t * 20) * .1) * this.fat); }
  }
  ropePts(R) { const o = this.rp = this.rp || []; o.length = 0; const J = R.J; if (R.mode === 'done') { const a = R.res?.dock ? R.x : R.ax, b = R.res?.dock ? R.y - 9 : R.ay; o.push(R.x - Math.cos(R.ang) * .44, R.y - Math.sin(R.ang) * .44, a, b); return o; } if (R.mode === 'jerk' && J && J.ph === 'fly') { const r = J.r; o.push(R.x, R.y); for (let s = J.s + 1; s < J.L; s += .9) { const q = onRail(r, s, 0); if (q.y < this.b[1] - 3 && s - J.s > 26) break; o.push(q.x, q.y); } if (R.li === 0 || J.s > J.L - 26) o.push(R.ax, R.ay); } else { const P = R.rope.p; for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (!o.length) { const b = R.rope.e; const up = [-Math.cos(R.ang) * .44, -Math.sin(R.ang) * .44], l = hyp(b[0] - p[0], b[1] - p[1]); o.push(R.x + up[0], R.y + up[1]); if (l > 1.2 && this.wav > 0) for (let k = 1; k < 9; k++) { const f = k / 9, w = Math.sin(f * 9 - this.t * 38) * this.wav * .28 * Math.sin(f * Math.PI); o.push(b[0] + (p[0] - b[0]) * f - (p[1] - b[1]) / l * w, b[1] + (p[1] - b[1]) * f + (p[0] - b[0]) / l * w); } } o.push(p[0], p[1]); if (p[1] < this.b[1] - 6) break; } } return o; }
  ropeBase(g, R) { const o = this.ropePts(R); g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(o[0] * U, o[1] * U); for (let i = 2; i < o.length; i += 2) g.lineTo(o[i] * U, o[i + 1] * U); g.strokeStyle = '#2a1016'; g.lineWidth = 7.5 * this.fat; g.stroke(); g.strokeStyle = '#ff9a2e'; g.lineWidth = 4.4 * this.fat; g.stroke(); }
  // навесное по уровням мастерской: ступени с 2, 5 и 9 уровня
  kit(g, list, hurt) { const u = this.up, K = this.a.gear; if (!u || !K) return; for (const [n, i] of list) { const v = u[i]; if (v > 1) K.draw(g, n, v > 8 ? 2 : v > 4 ? 1 : 0, 0, 0, 1, 1, 0, hurt ? .5 : 1); } }
  pod(g, R) {
    const M = this.a.main, t = this.t, J = R.mode === 'jerk' ? R.J : null, X = R.x * U, Y = R.y * U, tier = this.tier || 0, bt = this.bit || 0, dig = R.dig > .25 && !J, jx = dig ? (Math.random() - .5) * 2.4 : 0, jy = dig ? (Math.random() - .5) * 2.4 : 0, rot = this.tilt + (dig ? Math.sin(t * 40) * .025 : 0), hurt = R.inv > 0 && (t * 16 & 1) && R.t > 1.4;
    for (let i = this.pods.length - 1; i >= 0; i--) { const p = this.pods[i], q = i ? this.pods[i - 1] : R; g.strokeStyle = '#ffd76a'; g.lineWidth = 3; g.beginPath(); g.moveTo(p.x * U, p.y * U); g.lineTo(q.x * U, q.y * U); g.stroke(); } for (let i = this.pods.length - 1; i >= 0; i--) { const p = this.pods[i]; M.draw(g, 'cargo', i, p.x * U, p.y * U, .95, undefined, p.r); } for (const f of this.fall) M.draw(g, 'cargo', f.f, f.x * U, f.y * U, .95, undefined, f.r);
    g.save(); g.translate(X + jx, Y + jy); g.rotate(rot); const s = 1.06 * this.fat, q = this.sq; g.scale(s * (1 + q * .25), s * (1 - q * .25));
    if (this.fire > .05) for (const d of [-1, 1]) M.draw(g, 'flame', t * 22 + d + 1, d * 10.7, 15.5, .9 * Math.min(1, this.fire), this.fire * (.9 + Math.random() * .25));
    M.draw(g, 'bit' + bt, this.spin * 12, 0, 0, 1); const ux = 0, uy = -10.8; const hurtF = R.inv > .4 && R.t > 1.5 ? 3 : J ? (J.v > 17 ? 4 : 0) : dig && R.boost ? 4 : R.vx < -2.5 ? 1 : R.vx > 2.5 ? 2 : 0; g.save(); g.translate(ux, uy); g.rotate(-rot * .8 + this.head * .5); M.draw(g, 'pilot', hurtF, 0, 10.8, 1); g.restore();
    this.kit(g, BACK, hurt); M.draw(g, 'body' + tier, 0, 0, 0, 1, 1, 0, hurt ? .5 : 1); this.kit(g, FRONT, hurt); g.globalAlpha = .20; g.fillStyle = '#bff4ff'; g.beginPath(); g.arc(0, -8.1, 10.6, 0, TAU); g.fill(); g.globalAlpha = 1; M.draw(g, 'glass', 0, 0, 0, 1); if (R.cold > 2.5) { g.globalAlpha = .5; g.drawImage(glow('#bfeeff', 32), -34, -34, 68, 68); g.globalAlpha = 1; } g.restore(); gunsOn(this, g, R, X + jx, Y + jy);
  }

  light(R) {
    const c = this.cam, L0 = this.lt, z0 = c.z * U; this.ln = (this.ln || 0) + 1; if (L0 && L0.R === R && this.ln % (QL > .5 ? 2 : 4) && Math.abs(c.x - L0.x) * z0 < 20 && Math.abs(c.y - L0.y) * z0 < 20 && Math.abs(c.z / L0.z - 1) < .015) return; this.lt = { x: c.x, y: c.y, z: c.z, R };
    const g = this.lg, k = this.lk, w = this.lc.width, h = this.lc.height, z = z0 / k, n = 14, dark = R?.P.dark ? .18 : 1, wv = R?.wave && R.wave.t < 1 ? 1 : 0; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; const rows = []; let same = true;
    for (let i = 0; i < n; i++) { const y = c.y + ((i + .5) / n - .5) * h / z; let r = 255, gg = 255, b = 255; if (y > 0) { const f = clamp(y / 10), L = LAYERS[this.wd.layerOf(Math.floor(y / SH)).ty], q = L.amb, m = f * f * (3 - 2 * f), pu = this.pul ? 1 + this.pul * .5 : 1; const v = j => clamp(lerp(1, q[j] * 1.08 * dark * pu, m)); r = v(0) * 255 | 0; gg = v(1) * 255 | 0; b = v(2) * 255 | 0; } rows.push(`rgb(${r},${gg},${b})`); if (rows[i] !== rows[0]) same = false; }
    if (same) { g.fillStyle = rows[0]; g.fillRect(0, 0, w, h); } else for (let i = 0; i < n; i++) { g.fillStyle = rows[i]; g.fillRect(0, i * h / n - .5, w, h / n + 1); }
    if (!R) return; g.globalCompositeOperation = 'lighter'; const spot = (x, y, r, cc, a = 1) => { const X = (x - c.x) * z + w / 2, Y = (y - c.y) * z + h / 2, q = r * z; if (X < -q || Y < -q || X > w + q || Y > h + q) return; g.globalAlpha = a; g.drawImage(glow(cc, 32), X - q, Y - q, q * 2, q * 2); }, L = this.lamp * (1 + Math.sin(this.t * 9) * .012);
    const d = clamp(R.y / 8, .15, 1); spot(R.x, R.y, L * 1.25, '#ffe2b0', .75 * d); spot(R.x + Math.cos(R.ang) * L * .42, R.y + Math.sin(R.ang) * L * .42, L * .95, '#fff0cc', .7 * d); spot(R.x, R.y, L * .55, '#ffffff', .5 * d);
    const gl = this.gl || []; for (let i = 0; i < gl.length; i += 5) { const c = gl[i + 2], cc = c < 0 ? LAYERS[-1 - c].glow : ORES[c].c; if (gl[i + 3] || c < 0 || gl[i + 4] > .6) spot(gl[i], gl[i + 1], gl[i + 4] * 2.2, cc, .55); }
    const lv = this.lv || []; for (let i = 0; i < lv.length; i += 12) spot(lv[i], lv[i + 1], 2.6, '#ff6a20', .72); if (R.J) { for (let i = 0; i < this.jl.length; i += 3) spot(this.jl[i], this.jl[i + 1], this.jl[i + 2] === 1 ? 2.4 : 1.7, this.jl[i + 2] === 2 ? '#9fd8ff' : '#ffe27a', .5); for (let i = 1; i < 6; i++) { const q = onRail(R.J.r, Math.min(R.J.L, R.J.s + i * 3.2), 0); spot(q.x, q.y, 3.4, '#ffd9a0', .42); } }
    // трос светится полосой: три линии на маленьком холсте вместо цепочки пятен
    const rp = this.rp; if (rp?.length > 3) { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#ffb050'; g.beginPath(); g.moveTo((rp[0] - c.x) * z + w / 2, (rp[1] - c.y) * z + h / 2); for (let i = 2; i < Math.min(rp.length, 90); i += 2) g.lineTo((rp[i] - c.x) * z + w / 2, (rp[i + 1] - c.y) * z + h / 2); for (const [q, a] of [[2.1, .10], [1.3, .14], [.6, .17]]) { g.globalAlpha = a; g.lineWidth = q * z; g.stroke(); } }
    for (const b of R.sh) spot(b.x, b.y, 1.6, SHC[b.k] || '#ff8a5a', .7); let ne = 0; for (const e of R.en) if ((e.st === 1 || FR[e.f]?.[2]) && ne++ < 14) spot(e.x, e.y, 1.7, FR[e.f]?.[2] || '#ff5a4a', .5); if (R.G && R.y > R.G.cy - 14) { spot(R.G.cx, R.G.cy, 13, LAYERS[this.wd.at(R.G.cy).ty].glow, .55); if (!R.G.hide) spot(R.G.x, R.G.y, 5, '#ffd0b0', .55); } let nf = 0; for (const f of this.fxB?.p || []) if (f.at === PUFF && f.r > 10 && nf++ < 12) spot(f.x / U, f.y / U, f.r / 11, f.c, .4); lightHunt(this, R, spot); g.globalAlpha = 1;
  }
  bright(g, R) {
    const o = this.rp, t = this.t; g.lineCap = g.lineJoin = 'round'; if (o) { g.beginPath(); g.moveTo(o[0] * U, o[1] * U); for (let i = 2; i < o.length; i += 2) g.lineTo(o[i] * U, o[i + 1] * U); const J = R.mode === 'jerk' ? R.J : null, p = J ? 1 : .55 + .2 * Math.sin(t * 3); g.strokeStyle = '#ff8a2a'; g.globalAlpha = .16 * p + .05; g.lineWidth = 17; g.stroke(); g.globalAlpha = .55; g.lineWidth = 4.4 * this.fat; g.stroke(); g.strokeStyle = '#fff0b8'; g.globalAlpha = .75; g.lineWidth = 1.7 * this.fat; g.stroke(); g.globalAlpha = 1; }
    const spr = (c, x, y, r, a) => lit(g, c, x * U, y * U, r * U, a);
    const gl = this.gl || []; for (let i = 0; i < gl.length; i += 5) { const c = gl[i + 2], v = gl[i + 3], cc = c < 0 ? LAYERS[-1 - c].glow : ORES[c].c; if (v === 1) { spr(cc, gl[i], gl[i + 1], gl[i + 4] * 1.9, .5 + .18 * Math.sin(t * 5 + gl[i])); } else if (QL > .5 && (c < 0 || gl[i + 4] > .7)) spr(cc, gl[i], gl[i + 1], gl[i + 4] * 1.3, .20 + .06 * Math.sin(t * 3 + gl[i])); }
    const lv = this.lv || []; for (let i = 0; i < lv.length; i += QL > .5 ? 6 : 15) spr('#ff5a14', lv[i], lv[i + 1], 1.0, .20 + .06 * Math.sin(t * 2 + lv[i]));
    if (R.J) { for (let i = 0; i < this.jl.length; i += 3) { const k = this.jl[i + 2]; spr(k === 2 ? '#9fd8ff' : k ? '#ffb52e' : '#fff27a', this.jl[i], this.jl[i + 1], k === 1 ? 1.05 : .75, k === 2 ? .3 : .6); } for (let n = Math.max(0, R.J.i0 - 2); n < R.J.items.length; n++) { const i = R.J.items[n]; if (i.s > R.J.s + 30) break; if (!i.lz) continue; const [x, y, x2, y2, on] = i.lz, c = i.k === 'beam' ? '#ff4fd8' : '#ff6a1f'; if (on) this.laser(g, x, y, x2, y2, c, i.k === 'lava' ? 26 : 13); else { g.globalAlpha = .3; g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); } } }
    for (const e of R.near) if (e.k === 'emit' && e.pts) for (let i = 0; i + 3 < e.pts.length; i += 2) this.laser(g, e.pts[i] * U, e.pts[i + 1] * U, e.pts[i + 2] * U, e.pts[i + 3] * U, '#ff4fd8', 9);
    for (const b of R.sh) if (b.k !== 'rock') { const c = SHC[b.k] || '#ffb05a'; spr(c, b.x, b.y, .55 * this.fat, .9); spr('#ffffff', b.x, b.y, .2 * this.fat, 1); }
    if (R.heat > 55 && R.mode === 'dig') spr('#ff3a10', R.x + Math.cos(R.ang) * .75, R.y + Math.sin(R.ang) * .75, .7, clamp((R.heat - 55) / 45) * .8); if (R.boost) spr('#ff9a2a', R.x, R.y, 1.2, .25); g.globalAlpha = 1;
  }
  laser(g, x, y, x2, y2, c, w) { beam(g, c, x, y, x2, y2, w * (.85 + Math.sin(this.t * 40) * .15)); }
  // стражи: тело, части, трос вокруг тела
  guard(g, R) {
    const G = R.G, B = this.a.boss, t = this.t; if (!B || G.dead < 0 || G.hide) return; const X = G.x * U, Y = G.y * U, k = G.r / GS[G.id], wob = G.stun > 0 ? Math.sin(t * 26) * .035 : 0, img = G.hit > 0 && (t * 14 & 1) ? B.tint('#ffffff', .35) : undefined, al = G.dead > 0 ? clamp(G.dead / 1.2) : 1, sh = G.dead > 0 ? Math.sin(t * 60) * 5 : 0;
    const d = (n, f, x = 0, y = 0, sx = 1, sy = 1, r = 0, a = 1) => B.draw(g, n, f, X + x + sh, Y + y, k * sx, k * sy, r + wob, al * a, img);
    // замах корня: сначала видно дорожку удара
    for (const z of G.z) if (z.k === 'lash') { const p = z.t / z.T, hit = z.t > z.T, L = z.L * U * (hit ? 1 : .25 + p * .1), w = hit ? Math.max(0, 1 - (z.t - z.T) / .45) : 1; g.save(); g.translate(z.x * U, z.y * U); g.rotate(z.a); if (!hit) { g.globalAlpha = .16 + .22 * p + (t * 12 & 1) * .08; g.fillStyle = '#ff4a3a'; g.fillRect(0, -30, z.L * U, 60); g.globalAlpha = 1; } g.fillStyle = '#2a1408'; g.beginPath(); g.moveTo(0, -20 * w - 3); g.quadraticCurveTo(L * .5, -14 * w - 3 + Math.sin(t * 20) * 5, L + 5, 0); g.quadraticCurveTo(L * .5, 14 * w + 3 + Math.sin(t * 20) * 5, 0, 20 * w + 3); g.fill(); g.fillStyle = '#7a5230'; g.beginPath(); g.moveTo(0, -17 * w); g.quadraticCurveTo(L * .5, -11 * w + Math.sin(t * 20) * 5, L, 0); g.quadraticCurveTo(L * .5, 8 * w + Math.sin(t * 20) * 5, 0, 14 * w); g.fill(); g.restore(); }
    const arm = (p, c, c2, w) => { const x = px(G, p) * U, y = py(G, p) * U, q = Math.sin(t * 2 + p.a * 3) * 16, mx = (X + x) / 2 + q, my = (Y + y) / 2 - q; for (const [cc, ww] of [['#1c0c10', w + 6], [c, w], [c2, w * .4]]) { g.strokeStyle = cc; g.lineWidth = ww; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(mx, my, x, y); g.stroke(); } };
    const face = v => (Math.abs(v) > .2 ? Math.sign(v) : 1);
    if (G.id === 0) { const s = -G.dir, air = G.st === 'leap', a = air ? Math.atan2(G.vy, Math.abs(G.vx)) * .8 : .42; d('mole', t * (air ? 5 : 12), 0, air ? 0 : 10, s, 1, a * s); }
    else if (G.id === 1) d(G.st === 'raise' ? 'crab_up' : G.st === 'tired' ? 'crab_dn' : 'crab', G.st === 'walk' ? t * 9 : 0, 0, G.st === 'walk' ? Math.abs(Math.sin(t * 9)) * -4 : 0);
    else if (G.id === 2) { for (const p of G.parts) if (p.hp > 0) arm(p, '#6a4a2a', '#8f6a3e', 22); d('matron', G.st === 'bare' ? 1 : 0, 0, 0, 1 + Math.sin(t * 2.4) * .02, 1 - Math.sin(t * 2.4) * .02, Math.sin(t * .8) * .08); for (const p of G.parts) if (p.hp > 0) B.draw(g, 'knot', 0, px(G, p) * U, py(G, p) * U, .95 + Math.sin(t * 5 + p.a) * .05, undefined, Math.sin(t + p.a) * .3, al, img); }
    else if (G.id === 3) { const a = G.st === 'rush' ? Math.atan2(G.vy, Math.abs(G.vx)) * .7 : clamp(G.vy * .05, -.3, .3), s = G.st === 'aim' ? face(R.x - G.x) : face(G.dir), pr = G.st === 'aim' ? 1 + Math.sin(t * 40) * .02 : 1; for (const p of G.parts) if (!p.gone) B.draw(g, 'whale', t * 7, p.x * U, p.y * U, k * s, k, a * s, .42 * al); d('whale', t * (G.st === 'rush' ? 16 : 7), 0, 0, s * pr, 1 / pr, a * s); }
    else if (G.id === 4) d('prism', t * 5, 0, Math.sin(t * 2) * 4, 1, 1, G.a);
    else if (G.id === 5) { const q = G.st === 'cool' ? 0 : Math.sin(t * 5) * .02; d('smith', G.st === 'cool' ? 1 : G.st === 'spit' ? 2 : 0, 0, 0, 1 + q, 1 - q); }
    else if (G.id === 6) { d('ring', 0, 0, 0, 1 / k * (G.R / 3.7), 1 / k * (G.R / 3.7), G.a); d('core', t * (G.stun > 0 ? 1 : 6)); }
    else { const b = 1 + (this.pul || 0) * .07; for (const p of G.parts) if (p.hp > 0) arm(p, '#a81a48', '#e84a78', 20); d('heart', t * (G.st === 'charge' ? 16 : 7), 0, 0, b, b); G.parts.forEach((p, i) => { if (p.hp > 0) B.draw(g, 'valve', G.vi === i || G.stun > 0 ? 1 : 0, px(G, p) * U, py(G, p) * U, 1.12, undefined, t * .2, al, img); }); }
    // витки троса вокруг тела
    const wr = Math.abs(G.wrap || 0); if (wr > .5 && !G.dead) { const a0 = Math.atan2(R.y - G.y, R.x - G.x), s = -Math.sign(G.wrap), full = wr >= TAU; g.lineCap = 'round'; for (let n = 0, q = wr; q > 0; n++, q -= TAU) for (const [c, w] of [['#2a1016', 8], ['#ff9a2e', 5], ['#fff0b8', 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(X, Y, (G.r + .15) * U + n * 5, (G.r + .15) * U * (.62 + n * .16), .22 * (n & 1 ? -1 : 1), a0, a0 + s * Math.min(q, TAU), s < 0); g.stroke(); } if (full) { g.globalAlpha = .5 + .5 * Math.sin(t * 10); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(X, Y, (G.r + .6) * U, 0, TAU); g.stroke(); g.globalAlpha = 1; } }
  }
  guardFx(g, R) {
    const G = R.G, t = this.t; if (G.dead) return; const spr = (c, x, y, r, a) => lit(g, c, x * U, y * U, r * U, a);
    if (G.id === 4 && G.beams && G.stun <= 0) for (let i = 0; i < G.beams; i++) { const a = G.a + i / G.beams * TAU, c = Math.cos(a), s = Math.sin(a); let l = G.r; for (; l < 20; l += .3) if (this.wd.solidAt(G.x + c * l, G.y + s * l)) break; this.laser(g, (G.x + c * G.r * .8) * U, (G.y + s * G.r * .8) * U, (G.x + c * l) * U, (G.y + s * l) * U, i & 1 ? '#7ce8ff' : '#e07cff', 20); spr('#ffffff', G.x + c * l, G.y + s * l, .7, .8); }
    for (const z of G.z) { if (z.k === 'ring') { const r = z.t * z.v * U, c = z.los ? '#ff3b6a' : '#6affe0'; g.strokeStyle = c; g.globalAlpha = .25; g.lineWidth = 46; g.beginPath(); g.arc(z.x * U, z.y * U, r, 0, TAU); g.stroke(); g.globalAlpha = .8; g.lineWidth = 12; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); } else if (z.k === 'slam') for (const s of [-1, 1]) { const x = z.x + s * z.t * 11; spr('#ffb04a', x, z.y - .5, 1.5, .8); spr('#ffffff', x, z.y - .2, .7, .8); } }
    if (G.hide) { if (G.set) { const x = G.x - G.dir * 2; spr('#ff5a3a', x, G.y, 2.2 + Math.sin(t * 18) * .3, .6); } }
    else if (G.open && G.weak && G.st !== 'intro') { const p = .5 + .5 * Math.sin(t * 9), W = G.weak; spr('#ffd23a', W.x, W.y, W.r * (1.25 + p * .2), G.id === 4 || G.id === 6 ? .12 : .30 + p * .22); g.globalAlpha = .8; g.strokeStyle = '#ffe27a'; g.lineWidth = 3.5; const r = (W.r + .28 + p * .12) * U; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + t * 1.2; g.beginPath(); g.arc(W.x * U, W.y * U, r, a, a + .8); g.stroke(); } }
    if (G.id === 7) { const v = G.parts[G.vi]; if (v?.hp > 0) spr('#ffd23a', px(G, v), py(G, v), 1.5, .5 + .2 * Math.sin(t * 8)); if (G.st === 'charge') spr('#ff3b5a', G.x, G.y, 4.4 + Math.sin(t * 30) * .3, .7 * clamp(1.05 - G.T)); }
    if (G.id === 5 && G.st !== 'cool') spr('#ff6a1a', G.x, G.y, 3, .35 + .1 * Math.sin(t * 6)); if (G.stun > 0) for (let i = 0; i < 4; i++) { const a = t * 4 + i * 1.57; spr('#ffe27a', G.x + Math.cos(a) * G.r * .9, G.y - G.r - .3 + Math.sin(a) * .3, .4, .9); }
    g.globalAlpha = 1;
  }
}
const GS = [1.9, 1.9, 1.35, 1.9, 1.5, 1.6, 1.05, 1.9]; // радиус тела на картинке, м
const SKYT = { amber: '#ffd890', polyn: '#9fd0f0', hollow: '#d8b8ff', forge: '#ff9a78', clock: '#a8f0d8', hush: '#6a78b8' }; // небо чужих планет
const SHC = { prism: '#d88cff', fire: '#ff8a2a', bolt: '#6affe0', lava: '#ff5a14', blood: '#ff3b6a', ice: '#9ff0ff' };
// твари: радиус на картинке, способ поворота, цвет огонька
export const FR = { worm: [.55, 'head'], beetle: [.45, 0], bat: [.38, 0], crab: [.6, 0], snare: [.55, 0], puff: [.5, 0, '#c8ff5a'], leech: [.35, 'head'], ray: [.5, 'head', '#9ff0ff'], urchin: [.5, 0], spider: [.55, 0, '#d88cff'], mirror: [.5, 0], newt: [.55, 0, '#ff8a2a'], ember: [.4, 0, '#ff6a1f'], sentry: [.5, 0, '#6affe0'], cog: [.6, 'spin'], phage: [.7, 0], nerve: [.5, 0, '#ff6a9a'],
  grub: [.38, 'head'], ant: [.30, 0], mite: [.24, 0], midge: [.19, 0], mole: [.47, 'head'], moth: [.30, 0], hard: [.55, 0], weaver: [.42, 0], thief: [.30, 0, '#fff27a'], queen: [.88, 0], egg: [.32, 0] };
function blob() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#ffd24a'); q.addColorStop(.35, '#ff8a1e'); q.addColorStop(.72, '#e8400c'); q.addColorStop(1, 'rgba(180,20,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; }
