// Заготовки «Бунта на складе»: всё, что в бою повторяется сотни раз, рисуется один раз в свои листы, а в кадре остаётся один drawImage на вещь.
// Кадр листа: [картинка, x, y, w, h, ox, oy, dw, dh]; ox..dh в пикселях мира вокруг точки опоры
import { KY, KZ, FOES, ELITE, SCRAP } from './content.js';
const TAU = Math.PI * 2, { cos, sin, min, max, ceil, abs } = Math;
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = max(1, ceil(w)); c.height = max(1, ceil(h)); return c; };
export const COLD = '#7df3ff';
// радиус тени и привычная высота полёта по имени кадра; кувалда и прыгун тень рисуют отдельно: она остаётся на полу
const R0 = n => FOES.find(f => f.id === n)?.r || 15, SHD = { hoseh: 'hose', hoses: 'hose', ext: 'exting', puff: 'exting', jack: 'jack', mimic: 'mimic', mimico: 'mimic', helm: 'helm', helmo: 'helm' }, FLYZ = { screw: 14, thief: 20, lamp: 26 }, NOSH = new Set(['mallet', 'jackj']);
export const baseZ = id => FLYZ[id] || 0, noShadow = b => NOSH.has(b);

export class Bake {
  constructor(at) { this.at = at; this.m = new Map(); this.sh = []; this.fr = 0; this.did = 0; this.px = 0; this.want = []; for (const ak of ['foes', 'foes2']) for (const b of new Set(Object.keys(at[ak].s).map(n => n.replace(/\d$/, '')))) this.want.push([ak, b, '']); for (const w of this.want.slice()) this.want.push([w[0], w[1], 'w']); const s = this.shadow = cv(64, 40), g = s.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 31); q.addColorStop(0, 'rgba(3,18,24,.62)'); q.addColorStop(.6, 'rgba(3,18,24,.42)'); q.addColorStop(1, 'rgba(3,18,24,0)'); g.scale(1, .625); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }
  /* список [имя, x0, y0, w, h, рисовать(g)] укладывается полками в один лист */
  sheet(list, k = 2) {
    const W = 1024; let x = 0, y = 0, row = 0, mw = 0; const pos = list.map(([, , , w, h]) => { const a = ceil(w * k) + 2, b = ceil(h * k) + 2; if (x + a > W && x) { x = 0; y += row; row = 0; } const p = [x, y, a, b]; x += a; mw = max(mw, x); row = max(row, b); return p; });
    const c = cv(mw, y + row), g = c.getContext('2d'), out = new Map(); g.imageSmoothingQuality = 'high';
    list.forEach(([n, x0, y0, w, h, f], i) => { const p = pos[i]; g.save(); g.beginPath(); g.rect(p[0], p[1], p[2], p[3]); g.clip(); g.setTransform(k, 0, 0, k, p[0] + 1 - x0 * k, p[1] + 1 - y0 * k); f(g); g.restore(); const r = [c, p[0], p[1], p[2], p[3], x0 - 1 / k, y0 - 1 / k, p[2] / k, p[3] / k]; out.has(n) ? out.get(n).push(r) : out.set(n, [r]); }); return out;
  }
  /* кадры железки n: '' обычная, w вспышка, i заморозка, r в ярости; лист сразу на весь вид: все стороны и шаги */
  foe(ak, n, tone) {
    const l = this.m.get(n + tone); if (l) { l.sh.f = this.fr; return l; } const b = n.replace(/\d$/, ''); if (this.did && this.m.size) { if (!this.want.some(w => w[1] === b && w[2] === tone)) this.want.unshift([ak, b, tone]); return (tone && this.m.get(n)) || this.raw(ak, n); }
    this.kind(ak, b, tone); return this.m.get(n + tone) || this.raw(ak, n);
  }
  /* раз в кадр: одна новая заготовка из очереди, давно не нужные цветные листы отпускаются */
  pump() { this.fr++; if (!this.did && this.want.length) { const w = this.want.shift(); let has = false; for (const s of this.sh) if (s.b === w[1] && s.tone === w[2]) has = true; if (!has) this.kind(...w); } this.did = 0; if (this.px > 9e6) { let o = null; for (const s of this.sh) if (s.tone && s.f < this.fr - 300 && (!o || s.f < o.f)) o = s; if (o) this.drop(o); } }
  drop(s) { for (const n of s.k) this.m.delete(n); this.px -= s.c.width * s.c.height; s.c.width = 1; this.sh.splice(this.sh.indexOf(s), 1); }
  stop() { for (const s of this.sh.slice()) this.drop(s); this.m.clear(); }
  /* кадры прямо из атласа в том же виде */
  raw(ak, n) { const key = 'raw' + n; let l = this.m.get(key); if (!l) { const at = this.at[ak], k = at.k; l = (at.s[n] || []).map(q => [at.img, q[0], q[1], q[2], q[3], q[4] * k, q[5] * k, q[2] * k, q[3] * k]); l.sh = {}; this.m.set(key, l); } return l; }
  kind(ak, base, tone) {
    const at = this.at[ak], S = at.s, k = at.k, boss = ak === 'boss', r = R0(SHD[base] || base) * 1.1, z = (FLYZ[base] || 0) * KZ, sh = !boss && !NOSH.has(base), L = [], res = tone === 'w' ? 1 : min(this.res || 2, 1 / k), red = tone === 'r' ? r * 1.75 : 0; this.did++;
    for (const n of Object.keys(S)) if (n.replace(/\d$/, '') === base) for (const q of S[n]) {
      let x0 = q[4] * k, y0 = q[5] * k, x1 = x0 + q[2] * k, y1 = y0 + q[3] * k; if (red) { x0 = min(x0, -red); x1 = max(x1, red); y0 = min(y0, -r * .85 - red); y1 = max(y1, red - r * .85); } if (sh) { x0 = min(x0, -r * 1.08); x1 = max(x1, r * 1.08); y1 = max(y1, z + r * .62); }
      L.push([n, x0, y0, x1 - x0, y1 - y0, g => {
        const put = (img, dx = 0, dy = 0) => g.drawImage(img, q[0], q[1], q[2], q[3], q[4] * k + dx, q[5] * k + dy, q[2] * k, q[3] * k); put(at.img);
        if (tone === 'w' || tone === 'i') { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = tone === 'w' ? (boss ? .8 : .85) : .66; g.fillStyle = tone === 'w' ? '#ffffff' : '#8fe8ff'; g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4); g.globalAlpha = 1; }
        g.globalCompositeOperation = 'destination-over';
        if (tone === 'r') this.halo(g, 0, -r * .85, r * 1.75, '#ff2a10', .95);
        if (sh) { g.globalAlpha = .92; g.drawImage(this.shadow, -r * 1.25, z - r * .72, r * 2.5, r * 1.5); }
      }]);
    }
    const S2 = { b: base, tone, k: [], c: null, f: this.fr }; for (const [n, l] of this.sheet(L, res)) { l.sh = S2; S2.c = l[0][0]; S2.k.push(n + tone); this.m.set(n + tone, l); } if (S2.c) { this.sh.push(S2); this.px += S2.c.width * S2.c.height; } return L.length;
  }
  get(key, make) { let l = this.m.get(key); if (!l) { const s = make(); if (s instanceof Map) { for (const [n, q] of s) this.m.set(n, q); l = this.m.get(key); } else this.m.set(key, l = s); } return l; }
  halo(g, x, y, r, c, a = 1) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(.25, c + 'aa'); q.addColorStop(.6, c + '2a'); q.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  /* лом кома, раскалённый или крашеный: свечение сидит в самой картинке */
  scrap(id, tone) { return this.get('s_' + id + tone, () => { const st = this.at.stuff, c = { hot: '#ff6a10', c0: '#ff3a4a', c1: '#3ab0ff', c2: '#ffd22e' }[tone], L = []; for (const s of SCRAP) { const n = 's_' + s.id; for (let f = 0; f < st.frames(n); f++) L.push([n + tone, -20, -26, 40, 40, g => { this.halo(g, 0, -6, 19, c, .85); st.draw(g, n, f, 0, 0, 1); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .3; g.fillStyle = c; g.fillRect(-20, -26, 40, 40); }]); } return this.sheet(L); }); }
  /* снаряды врагов: жар, тёмный кружок с ободком и сама вещь */
  shot(k, r) { return this.get('fs_' + k + r, () => { const st = this.at.stuff, q = r + 14, L = []; for (let f = 0; f < max(1, st.frames(k)); f++) L.push(['fs_' + k + r, -q, -q, q * 2, q * 2, g => { this.halo(g, 0, 0, q, '#ff5a18', .95); g.fillStyle = '#5a0f06'; g.beginPath(); g.arc(0, 0, r + 5, 0, TAU); g.fill(); g.strokeStyle = '#ffd9a0'; g.lineWidth = 2; g.stroke(); st.draw(g, k, f, 0, k === 'chunk' ? 6 : 0, k === 'chunk' ? 1.1 : .9); }]); return this.sheet(L); }); }
  /* элита: круг под ногами, штрихи бегут по шести кадрам */
  elite(el) { return this.get('el' + el, () => { const c = ELITE[el - 1].c, L = []; for (let f = 0; f < 6; f++) L.push(['el' + el, -48, -40, 96, 80, g => { const E = () => { g.beginPath(); g.ellipse(0, 0, 42, 42 * KY, 0, 0, TAU); }; g.globalAlpha = .28; g.fillStyle = c; E(); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#2a0608'; g.lineWidth = 6; g.stroke(); g.strokeStyle = c; g.lineWidth = 3; g.setLineDash([12, 7]); g.lineDashOffset = f * 19 / 6; g.stroke(); }]); return this.sheet(L); }); }
  /* находка на полу: кольцо, свет и сама вещь */
  find(n, c) { return this.get('fd_' + n, () => this.sheet([['fd_' + n, -36, -44, 72, 72, g => { this.halo(g, 0, -8, 34, c, .6); g.globalAlpha = .85; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 25, 25 * KY, 0, 0, TAU); g.stroke(); }]])); }
  /* звёздочки оглушения и капли краски над головой */
  stars() { return this.get('stars', () => { const st = this.at.stuff, L = []; for (let f = 0; f < 7; f++) L.push(['stars', -22, -12, 44, 24, g => { for (let q = 0; q < 3; q++) { const b = f / 7 * TAU / 3 + q * TAU / 3; st.draw(g, 'spark', 0, cos(b) * 15, sin(b) * 5, .42); } }]); return this.sheet(L); }); }
  drip() { return this.get('drip', () => this.sheet([['drip', -6, -6, 18, 18, g => { g.globalAlpha = .6; g.fillStyle = '#b44dff'; g.beginPath(); g.arc(0, 0, 4.5, 0, TAU); g.arc(6, 5, 3, 0, TAU); g.fill(); }]])); }
  /* лужа огня: тёмный круг и жар, радиус 40 */
  flame(blue) { return this.get('zf' + (blue ? 1 : 0), () => this.sheet([['zf' + (blue ? 1 : 0), -54, -54, 108, 108, g => { g.globalAlpha = blue ? .2 : .4; g.fillStyle = blue ? '#1f7fff' : '#2a0c06'; g.beginPath(); g.ellipse(0, 0, 40, 40 * KY, 0, 0, TAU); g.fill(); this.halo(g, 0, 0, 52, blue ? '#3fa0ff' : '#ff7a1a', blue ? .34 : .6); }]], 1)); }
  /* гвоздь со следом; хвост за осколком лома */
  nail() { return this.get('nailT', () => this.sheet([['nailT', -32, -10, 50, 20, g => { const q = g.createLinearGradient(-30, 0, 0, 0); q.addColorStop(0, COLD + '00'); q.addColorStop(.3, COLD + '66'); q.addColorStop(1, COLD + '80'); g.strokeStyle = q; g.lineWidth = 3.4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-29, 0); g.lineTo(0, 0); g.stroke(); this.at.stuff.draw(g, 'nail', 0, 0, 0, 1); }]])); }
  tail(ty) { return this.get('tl' + ty, () => this.sheet([['tl' + ty, -28, -4, 30, 8, g => { g.globalAlpha = .5; g.strokeStyle = SCRAP[ty].c; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-25, 0); g.lineTo(0, 0); g.stroke(); }]])); }
  /* язык огнемёта в плоскости пола, длина 100, восемь кадров */
  torch(tr) { const evo = tr === 3, n = 'tr' + tr; return this.get(n, () => { const CL = [['#1f6fe0', '#4aa8ff', '#f2f8ff'], ['#2a5cff', '#58b4ff', '#fff8d0'], ['#4a3cff', '#5ab8ff', '#fff3a0'], ['#2a1cff', '#4a8bff', '#ffffff']][tr], AL = evo ? [.42, .5, .62] : [.5, .66, .8], L = []; for (let f = 0; f < 8; f++) L.push([n, -6, -44, 122, 88, g => { const t = f / 8 * TAU; for (let l = 0; l < 3; l++) { const k = [1, .78, .5][l], hw = (31 + 3 * tr) * k; g.globalAlpha = AL[l]; g.fillStyle = CL[l]; g.beginPath(); g.moveTo(0, 3); const N = 12, pt = (u, s) => { const w = sin(u * 9 - t + l * 2 + s) * 5 * u, o = s * (hw * sin(min(1, u * 1.15) * 1.9) * .95 + 3) + w; g.lineTo(100 * k * u, o); }; for (let i = 1; i <= N; i++) pt(i / N, 1); for (let i = 0; i < 4; i++) { const u = 1 + .09 * sin(t * 2 + i * 2.6 + l), o = (1 - i / 1.5) * hw * .55; g.lineTo(100 * k * u, o); } for (let i = N; i >= 1; i--) pt(i / N, -1); g.fill(); } for (let i = 0; i < 5; i++) { const u = (f / 8 + i / 5) % 1; this.halo(g, 100 * u, sin(i * 7.3 + t) * 22 * u, 7 + 17 * u, u < .3 ? '#e8fdff' : tr > 1 && i & 1 ? '#ffe45a' : '#4a8bff', .55 * (1 - u * .7)); } if (tr) for (let i = 0; i < 3 + tr * 2; i++) { const u = (f / 8 + i * .37) % 1; g.globalAlpha = 1 - u * .6; g.fillStyle = tr > 1 ? '#ffe45a' : '#ffffff'; g.beginPath(); g.arc(20 + 88 * u, sin(i * 4.1) * 30 * u, 2.6 - u, 0, TAU); g.fill(); } }]); return this.sheet(L, 1.6); }); }
  /* стрелка к важному за краем: кружок, ободок, остриё вправо */
  arrow(c) { return this.get('ar' + c, () => this.sheet([['ar' + c, -23, -23, 56, 46, g => { g.fillStyle = 'rgba(4,24,30,.86)'; g.beginPath(); g.arc(0, 0, 20, 0, TAU); g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.stroke(); g.fillStyle = c; g.beginPath(); g.moveTo(31, 0); g.lineTo(21, -8); g.lineTo(21, 8); g.fill(); }]], 3)); }
}

/* ---------- пол: плитки по 256 с полом, светом ламп и стенами. Плитка рисуется один раз и дальше не меняется ---------- */
const CW = 256, CH = 256 * KY;
export class Ground {
  constructor(at, look) { this.at = at; this.look = look; this.c = new Map(); this.k = 0; this.id = ''; this.fr = 0; }
  clear() { for (const c of this.c.values()) c.b.width = 1; this.c.clear(); }
  /* один раз на плитку: пол, пятна ламп, стены */
  base(X, Y, k, fl, id, W) {
    const c = cv(CW * k + 2, CH * k + 2), g = c.getContext('2d'), L = X * CW, T = Y * CH, w = c.width / k, h = c.height / k, H = W * KY, st = this.at.stuff, TW = 640, TH = 640 * KY; g.imageSmoothingQuality = 'high'; g.fillStyle = '#062127'; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, -L * k, -T * k);
    if (fl) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); for (let y = max(0, Math.floor(T / TH)); y * TH < min(T + h, H); y++) for (let x = max(0, Math.floor(L / TW)); x * TW < min(L + w, W); x++) g.drawImage(fl, x * TW, y * TH, TW + .6, TH + .6); g.restore(); }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = .17; const lamp = this.look(id); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = 290 + i * 575 + (j & 1 ? 120 : -120), y = (290 + j * 575) * KY; if (x + 300 > L && x - 300 < L + w && y + 236 > T && y - 236 < T + h) g.drawImage(lamp, x - 300, y - 236, 600, 472); } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (T < 0) { g.fillStyle = '#0a3138'; g.fillRect(L, T, w, -T); } if (T < 40) for (let x = max(-160, Math.floor(L / 160) * 160 - 160); x < min(W + 160, L + w); x += 160) st.draw(g, 'wall', 0, x + 80, 6, 1); const R = L + w, B = T + h; if (L < 0) { g.fillStyle = '#0a3138'; g.fillRect(L, T, -L, h); g.fillStyle = '#ffc21e'; g.fillRect(-10, max(T, 0), 6, h); } if (R > W) { g.fillStyle = '#0a3138'; g.fillRect(W, T, R - W, h); g.fillStyle = '#ffc21e'; g.fillRect(W + 4, max(T, 0), 6, h); } if (B > H) { g.fillStyle = '#0a3138'; g.fillRect(L, H, w, B - H); g.fillStyle = '#ffc21e'; g.fillRect(max(0, L), H + 4, min(W, R) - max(0, L), 6); }
    return c;
  }
  draw(g, L, T, w, h, k, fl, id, W) {
    if (this.k !== k || this.id !== id || this.fl !== fl) { this.clear(); this.k = k; this.id = id; this.fl = fl; } this.fr++;
    const x0 = Math.floor(L / CW), x1 = Math.floor((L + w) / CW), y0 = Math.floor(T / CH), y1 = Math.floor((T + h) / CH), n = (x1 - x0 + 1) * (y1 - y0 + 1);
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) { const key = X * 4096 + Y; let c = this.c.get(key); if (!c) this.c.set(key, c = { key, f: 0, b: this.base(X, Y, k, fl, id, W) }); c.f = this.fr; g.drawImage(c.b, X * CW, Y * CH, c.b.width / k, c.b.height / k); }
    if (this.c.size > n + 8) { let o = null; for (const c of this.c.values()) if (!o || c.f < o.f) o = c; if (o.f < this.fr) { o.b.width = 1; this.c.delete(o.key); } }
  }
}
