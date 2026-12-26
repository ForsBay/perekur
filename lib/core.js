// Общий движок: утилиты, ввод, спрайты, частицы, звук, сохранения. Документация: ../../dev/API.md
export const TG = globalThis.window?.Telegram?.WebApp;
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));   // плавное догоняние, не зависит от fps
export const angDiff = (a, b) => { let d = (b - a) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; };
export const ease = {
  out: t => 1 - (1 - t) ** 3, in: t => t * t * t, io: t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2,
  back: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  elastic: t => t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1,
};
export const fmt = n => {
  const a = Math.abs(n); if (a < 10000) return String(Math.floor(n)).replace(/\B(?=(\d{3})+$)/g, ' ');
  for (const [d, s] of [[1e12, 'трлн'], [1e9, 'млрд'], [1e6, 'млн'], [1e3, 'к']]) if (a >= d) return (n / d).toFixed(a / d < 10 ? 2 : a / d < 100 ? 1 : 0).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '').replace('.', ',') + (s === 'к' ? s : ' ' + s);
};
export const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export function rng(seed = Date.now()) {            // mulberry32
  let a = seed >>> 0;
  const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.range = (a, b) => a + f() * (b - a); f.int = (a, b) => Math.floor(f.range(a, b + 1)); f.pick = l => l[Math.floor(f() * l.length)];
  f.chance = p => f() < p; f.shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
  f.weighted = (l, w) => { let s = 0; for (const x of l) s += w(x); let r = f() * s; for (const x of l) if ((r -= w(x)) <= 0) return x; return l[l.length - 1]; };
  return f;
}

// h('div.card', {onclick, style:{}}, 'текст', child, ...) → элемент DOM
export function h(tag, props, ...kids) {
  if (props instanceof Node || typeof props !== 'object' || Array.isArray(props) || props === null) { kids.unshift(props); props = {}; }
  const [name, ...cls] = tag.split('.'); const el = document.createElement(name || 'div'); if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style') typeof v === 'string' ? el.style.cssText = v : Object.entries(v).forEach(([a, b]) => a.startsWith('--') ? el.style.setProperty(a, b) : el.style[a] = b);
    else if (k === 'class') el.className += ' ' + v; else if (k.startsWith('on')) el[k] = v; else if (k === 'html') el.innerHTML = v; else if (v === true) el.setAttribute(k, ''); else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c); return el;
}

/* ---------- спрайты ---------- */
// Атлас: name.webp + name.json {scale, sprites:{имя:[[x,y,w,h,ox,oy],...кадры]}}; ox,oy — смещение кадра от точки опоры (пиксели атласа)
export class Atlas {
  constructor(img, meta) { this.img = img; this.meta = meta; this.s = meta.sprites; this.k = 1 / (meta.scale || 1); this.tints = new Map(); }
  static async load(url) {
    const [meta, img] = await Promise.all([fetch(url + '.json').then(r => { if (!r.ok) throw Error(url + '.json ' + r.status); return r.json(); }),
      new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error(url + '.webp')); i.src = url + '.webp'; })]);
    await img.decode?.().catch(() => {}); return new Atlas(img, meta);
  }
  has(n) { return n in this.s; }
  frames(n) { return this.s[n]?.length || 0; }
  size(n, f = 0) { const r = this.s[n]?.[f]; return r ? [r[2] * this.k, r[3] * this.k] : [0, 0]; }
  // sx<0 отражает; rot в радианах вокруг точки опоры; img — перекрашенная копия из tint()
  draw(g, n, f, x, y, sx = 1, sy = Math.abs(sx), rot = 0, alpha = 1, img = this.img) {
    const l = this.s[n]; if (!l) return; const r = l[(f | 0) % l.length], k = this.k, a0 = g.globalAlpha;
    if (alpha !== 1) g.globalAlpha = a0 * alpha;
    if (rot || sx < 0) blit(g, img, r[0], r[1], r[2], r[3], r[4], r[5], r[2], r[3], x, y, rot, sx * k, sy * k);
    else g.drawImage(img, r[0], r[1], r[2], r[3], x + r[4] * k * sx, y + r[5] * k * sy, r[2] * k * sx, r[3] * k * sy);
    if (alpha !== 1) g.globalAlpha = a0;
  }
  // копия атласа одним цветом: белая вспышка при попадании, силуэт, заморозка. amount 0..1. Кэшируется — делайте несколько штук, не на каждый кадр
  tint(color, amount = 1) {
    const key = color + amount; if (this.tints.has(key)) return this.tints.get(key);
    const c = document.createElement('canvas'); c.width = this.img.width; c.height = this.img.height; const g = c.getContext('2d');
    g.drawImage(this.img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = amount; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    this.tints.set(key, c); return c;
  }
  // отдельная картинка кадра для DOM (иконки в магазине)
  url(n, f = 0) { const r = this.s[n]?.[f]; if (!r) return ''; const key = 'u' + n + f; if (this.tints.has(key)) return this.tints.get(key); const c = document.createElement('canvas'); c.width = r[2]; c.height = r[3]; c.getContext('2d').drawImage(this.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]); const u = c.toDataURL(); this.tints.set(key, u); return u; }
}
const glows = new Map();
export function glow(color, r = 64) {               // мягкое пятно света, рисовать с globalCompositeOperation='lighter'
  const key = color + r; if (glows.has(key)) return glows.get(key);
  const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d'), q = g.createRadialGradient(r, r, 0, r, r, r);
  q.addColorStop(0, color); q.addColorStop(.25, color + 'aa'); q.addColorStop(.6, color + '2a'); q.addColorStop(1, color + '00'); g.fillStyle = q; g.fillRect(0, 0, r * 2, r * 2); glows.set(key, c); return c;
}

// картинка с поворотом одной матрицей и обратной ей: втрое меньше команд, чем save/translate/rotate/scale/restore
export function blit(g, img, u, v, w, h, dx, dy, dw, dh, x, y, rot = 0, sx = 1, sy = sx) {
  const q = sx * sy; if (q < 1e-7 && q > -1e-7) return; const c = rot ? Math.cos(rot) : 1, s = rot ? Math.sin(rot) : 0, a = c * sx, b = s * sx, p = -s * sy, d = c * sy;
  g.transform(a, b, p, d, x, y); g.drawImage(img, u, v, w, h, dx, dy, dw, dh); g.transform(d / q, -b / q, -p / q, a / q, (p * y - d * x) / q, (b * x - a * y) / q);
}
const pics = new Map(), pic = (key, w, h, f) => { let c = pics.get(key); if (!c) { if (pics.size > 260) pics.clear(); c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); pics.set(key, c); } return c; };
export const disc = color => pic('d' + color, 64, 64, g => { g.fillStyle = color; g.beginPath(); g.arc(32, 32, 31, 0, TAU); g.fill(); });                       // ровный круг радиуса 31 в холсте 64
export const streak = color => pic('s' + color, 64, 16, g => { g.fillStyle = color; g.beginPath(); g.arc(56, 8, 7, -Math.PI / 2, Math.PI / 2); g.arc(8, 8, 7, Math.PI / 2, Math.PI * 1.5); g.fill(); });  // полоска с круглыми концами
const RK = [.03, .06, .1, .16, .25, .4, .7];                                                                                                          // толщина кольца в долях радиуса
export const hoop = (color, k) => { let i = 0; while (i < RK.length - 1 && (RK[i] + RK[i + 1]) / 2 < k) i++; const w = RK[i], R = 60 / (1 + w / 2); return pic('r' + i + color, 128, 128, g => { g.strokeStyle = color; g.lineWidth = R * w; g.beginPath(); g.arc(64, 64, R, 0, TAU); g.stroke(); g.R = R; }); };
export function ringAt(g, x, y, r, w, color) { if (r < .5) return; const c = hoop(color, w / r), i = c.R || (c.R = c.getContext('2d').R), z = r / i * 64; g.drawImage(c, x - z, y - z, z * 2, z * 2); }

/* ---------- надписи ---------- */
// Строка рисуется один раз в свой маленький холст, дальше это картинка. Холсты по кругу, новых в игре не появляется
const TX = new Map(), TXN = 150, FAM = '"Golos Text",sans-serif'; let res = 2, mg = null; export const setRes = v => { res = Math.max(1, v * 1.2); };
export function txt(g, str, x, y, size, color = '#fff', o = {}) {
  const { a = 1, stroke = 'rgba(12,8,28,.85)', sw = .24, font = 900, align = 'center', scale = 1, rot = 0, fam = FAM, zoom = 1 } = o, px = Math.max(8, Math.ceil(size * res * zoom / 4) * 4), key = str + '|' + color + '|' + px + '|' + stroke + sw + font + fam; let t = TX.get(key);
  if (!t) {
    if (TX.size >= TXN) { const k = TX.keys().next().value; t = TX.get(k); TX.delete(k); } else { const c = document.createElement('canvas'); c.width = 160; c.height = 48; t = { c, g: c.getContext('2d') }; }
    mg ||= document.createElement('canvas').getContext('2d'); const f = `${font} ${px}px ${fam}`; mg.font = f; const m = mg.measureText(str).width, p = Math.ceil(px * (stroke ? sw : 0) * .5 + 3), w = Math.ceil(m) + p * 2, h = Math.ceil(px * 1.3) + p * 2, G = t.g;
    if (t.c.width < w || t.c.height < h) { t.c.width = Math.max(t.c.width, w); t.c.height = Math.max(t.c.height, h); } else { G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, t.c.width, t.c.height); }
    G.font = f; G.textAlign = 'left'; G.textBaseline = 'middle'; G.lineJoin = 'round'; if (stroke) { G.strokeStyle = stroke; G.lineWidth = px * sw; G.strokeText(str, p, h / 2); } G.fillStyle = color; G.fillText(str, p, h / 2); t.w = w; t.h = h; t.p = p; t.px = px;
  } else TX.delete(key); TX.set(key, t);                                                                                                              // недавние в конце очереди
  const k = size / t.px * scale, w = t.w * k, h = t.h * k, ox = align === 'center' ? -w / 2 : align === 'right' ? -w + t.p * k : -t.p * k, a0 = g.globalAlpha; if (a !== 1) g.globalAlpha = a0 * a;
  if (rot) blit(g, t.c, 0, 0, t.w, t.h, ox / k, -t.h / 2, t.w, t.h, x, y, rot, k, k); else g.drawImage(t.c, 0, 0, t.w, t.h, x + ox, y - h / 2, w, h); if (a !== 1) g.globalAlpha = a0; return w;
}
export const txtReset = () => { TX.clear(); };

/* ---------- частицы ---------- */
export class Fx {
  constructor(max = 700) { this.max = max; this.p = []; this.free = []; this.q = 1; this.rings = []; this.texts = []; this.bolts = []; }
  add(o) { if (this.p.length >= this.max * this.q) return null; const p = this.free.pop() || {}; Object.assign(p, { x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, r: 4, r2: 0, t: 0, life: .5, c: '#fff', k: 'dot', rot: 0, vr: 0, add: false, a: 1, at: null, n: '', f: 0 }, o); this.p.push(p); return p; }
  // разлёт: kind dot|spark|shard|smoke|glow; color строка или массив
  burst(x, y, n, o = {}) {
    const { speed = 220, spread = TAU, dir = 0, color = '#fff', kind = 'dot', life = .5, size = 4, gravity = 0, drag = 2, jitter = 0 } = o; n = Math.ceil(n * this.q);
    for (let i = 0; i < n; i++) { const a = dir + (Math.random() - .5) * spread, v = speed * (.35 + Math.random() * .75); this.add({ x: x + (Math.random() - .5) * jitter, y: y + (Math.random() - .5) * jitter, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, drag, r: size * (.5 + Math.random() * .8), r2: kind === 'smoke' ? size * 2.4 : 0, life: life * (.6 + Math.random() * .7), c: Array.isArray(color) ? color[Math.random() * color.length | 0] : color, k: kind, rot: Math.random() * TAU, vr: (Math.random() - .5) * 14, add: kind === 'glow' || kind === 'spark' }); }
  }
  // куски из атласа (обломки)
  debris(at, name, x, y, n, o = {}) { const { speed = 260, gravity = 900, life = .9, scale = 1, dir = -Math.PI / 2, spread = 2.6 } = o; for (let i = 0; i < Math.ceil(n * this.q); i++) { const a = dir + (Math.random() - .5) * spread, v = speed * (.4 + Math.random() * .8); this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: gravity, drag: .4, r: scale, r2: scale * .6, life: life * (.7 + Math.random() * .6), k: 'spr', at, n: name, f: Math.random() * 99 | 0, rot: Math.random() * TAU, vr: (Math.random() - .5) * 16 }); } }
  ring(x, y, r, color = '#fff', life = .4, width = 6) { if (this.rings.length < 40) this.rings.push({ x, y, r, c: color, t: 0, life, w: width }); }
  text(x, y, s, color = '#fff', size = 18, o = {}) { while (this.texts.length > 12 + 40 * this.q) this.texts.shift(); this.texts.push({ x, y, s: String(s), c: color, z: size, t: 0, life: o.life || .8, vy: o.vy ?? -60, vx: o.vx || 0, pop: o.pop ?? 1.5 }); }
  bolt(x1, y1, x2, y2, color = '#9fe8ff', life = .18, width = 4) { const n = Math.max(3, dist(x1, y1, x2, y2) / 22 | 0), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? 14 : 0; pts.push(lerp(x1, x2, t) + (Math.random() - .5) * j, lerp(y1, y2, t) + (Math.random() - .5) * j); } this.bolts.push({ pts, c: color, t: 0, life, w: width }); }
  update(dt) {
    const p = this.p; for (let i = p.length - 1; i >= 0; i--) { const o = p[i]; o.t += dt; if (o.t >= o.life) { this.free.push(o); p[i] = p[p.length - 1]; p.pop(); continue; } const d = Math.exp(-o.drag * dt); o.vx *= d; o.vy = o.vy * d + o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt; }
    for (const l of [this.rings, this.texts, this.bolts]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].t += dt) >= l[i].life) l.splice(i, 1);
    for (const t of this.texts) { t.y += t.vy * dt; t.x += t.vx * dt; t.vy *= Math.exp(-3 * dt); }
  }
  draw(g) {                                           // в координатах мира игры
    const pass = add => { for (const o of this.p) { if (o.add !== add) continue; const t = o.t / o.life, r = lerp(o.r, o.r2, t); if (r <= .05) continue; g.globalAlpha = o.a * (1 - t * t);
      if (o.k === 'dot') { const z = r * 32 / 31; g.drawImage(disc(o.c), o.x - z, o.y - z, z * 2, z * 2); }
      else if (o.k === 'smoke') { const z = r * 32 / 31; g.globalAlpha = .35 * o.a * (1 - t); g.drawImage(disc(o.c), o.x - z, o.y - z, z * 2, z * 2); }
      else if (o.k === 'glow') { const s = glow(o.c, 32); g.drawImage(s, o.x - r * 3, o.y - r * 3, r * 6, r * 6); }
      else if (o.k === 'spark') { const l = Math.hypot(o.vx, o.vy) * .045 + r; blit(g, streak(o.c), 0, 0, 64, 16, -63, -8, 64, 16, o.x, o.y, Math.atan2(o.vy, o.vx), l / 62, r / 14); }
      else if (o.k === 'shard') { const c = Math.cos(o.rot), s = Math.sin(o.rot); g.fillStyle = o.c; g.transform(c, s, -s, c, o.x, o.y); g.fillRect(-r, -r * .6, r * 2, r * 1.2); g.transform(c, -s, s, c, -c * o.x - s * o.y, s * o.x - c * o.y); }
      else if (o.k === 'spr') o.at.draw(g, o.n, o.f, o.x, o.y, r, r, o.rot); } };
    g.save(); pass(false); g.globalCompositeOperation = 'lighter'; pass(true);
    for (const b of this.bolts) { const a = 1 - b.t / b.life; g.lineJoin = 'round'; for (const [w, c, k] of [[b.w * 3.2, b.c, .28], [b.w, b.c, .9], [b.w * .4, '#fff', 1]]) { g.globalAlpha = a * k; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(b.pts[0], b.pts[1]); for (let i = 2; i < b.pts.length; i += 2) g.lineTo(b.pts[i], b.pts[i + 1]); g.stroke(); } }
    for (const o of this.rings) { const t = o.t / o.life; g.globalAlpha = 1 - t; ringAt(g, o.x, o.y, o.r * ease.out(t), o.w * (1 - t) + .5, o.c); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    for (const o of this.texts) { const t = o.t / o.life; txt(g, o.s, o.x, o.y, o.z, o.c, { a: t > .6 ? (1 - t) / .4 : 1, scale: t < .18 ? lerp(o.pop, 1, t / .18) : 1, zoom: this.zoom || 1 }); }
    g.restore();
  }
  clear() { this.p.length = this.rings.length = this.texts.length = this.bolts.length = 0; }
}

/* ---------- звук ---------- */
let ac, master, musicBus, sfxBus, noiseBuf; const last = {};
export const audio = { sfx: true, music: true };
export function unlockAudio() {
  if (!ac) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ac = new C(); master = ac.createDynamicsCompressor(); master.connect(ac.destination); sfxBus = ac.createGain(); sfxBus.gain.value = .55; sfxBus.connect(master); musicBus = ac.createGain(); musicBus.gain.value = .26; musicBus.connect(master); noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ac.state === 'suspended') ac.resume();
}
export const suspendAudio = () => ac?.suspend(), resumeAudio = () => ac?.resume();
const tone = (t, type, f0, f1, dur, vol, bus = sfxBus) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02); };
const noise = (t, type, f0, f1, dur, vol, q = 1, bus = sfxBus) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02); };
const SFX = {
  hit: (t, p) => { noise(t, 'lowpass', 1800 * p, 300, .09, .5); tone(t, 'square', 180 * p, 70, .08, .22); },
  slash: (t, p) => { noise(t, 'bandpass', 3200 * p, 900, .12, .5, 2); tone(t, 'triangle', 900 * p, 300, .06, .1); },
  clang: (t, p) => { tone(t, 'square', 1250 * p, 1180 * p, .16, .09); tone(t, 'triangle', 2130 * p, 2050 * p, .22, .13); noise(t, 'highpass', 4000, 6000, .04, .25); },
  boom: (t, p) => { noise(t, 'lowpass', 1100 * p, 60, .5, .95); tone(t, 'sine', 130 * p, 32, .45, .75); },
  shoot: (t, p) => { tone(t, 'square', 760 * p, 180, .09, .15); noise(t, 'highpass', 2500, 900, .05, .18); },
  arrow: (t, p) => { noise(t, 'bandpass', 1500 * p, 4200, .1, .3, 3); },
  laser: (t, p) => { tone(t, 'sawtooth', 1500 * p, 240, .18, .14); tone(t, 'square', 760 * p, 110, .18, .07); },
  pop: (t, p) => { tone(t, 'sine', 420 * p, 980 * p, .07, .32); },
  tick: (t, p) => { tone(t, 'triangle', 1100 * p, 900 * p, .035, .2); },
  click: (t, p) => { tone(t, 'square', 420 * p, 240, .04, .13); },
  coin: (t, p) => { tone(t, 'square', 988 * p, 988 * p, .06, .1); tone(t + .06, 'square', 1319 * p, 1319 * p, .16, .1); },
  gem: (t, p) => { [1047, 1568, 2093].forEach((f, i) => tone(t + i * .045, 'triangle', f * p, f * p, .16, .16)); },
  build: (t, p) => { tone(t, 'square', 220 * p, 330 * p, .09, .15); tone(t + .08, 'square', 440 * p, 440 * p, .12, .13); },
  level: (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + i * .07, 'square', f, f, .2, .11)); },
  win: (t) => { [523, 523, 523, 698, 880, 1047].forEach((f, i) => tone(t + [0, .12, .24, .36, .5, .66][i], 'square', f, f, i > 4 ? .7 : .2, .13)); noise(t + .66, 'highpass', 5000, 7000, .6, .16); },
  lose: (t) => { [392, 349, 311, 196].forEach((f, i) => tone(t + i * .2, 'sawtooth', f, f * .94, .34, .12)); },
  hurt: (t, p) => { tone(t, 'sawtooth', 320 * p, 90, .16, .2); noise(t, 'lowpass', 900, 200, .12, .3); },
  magic: (t, p) => { [660, 990, 1320].forEach((f, i) => tone(t + i * .03, 'sine', f * p, f * p * 1.5, .26, .13)); },
  freeze: (t, p) => { [2400, 3100, 3900].forEach((f, i) => tone(t + i * .02, 'sine', f * p, f * p * .8, .22, .08)); noise(t, 'highpass', 5000, 8000, .2, .16); },
  fire: (t, p) => { noise(t, 'bandpass', 500 * p, 1400, .3, .5, .7); },
  zap: (t, p) => { tone(t, 'sawtooth', 2200 * p, 120, .12, .16); noise(t, 'highpass', 3000, 5000, .1, .28); },
  drill: (t, p) => { tone(t, 'sawtooth', 95 * p, 80 * p, .1, .1); noise(t, 'bandpass', 700 * p, 500, .1, .2, 1.5); },
  break: (t, p) => { noise(t, 'bandpass', 1900 * p, 400, .15, .6, .8); tone(t, 'square', 260 * p, 90, .07, .16); },
  power: (t, p) => { tone(t, 'sawtooth', 200 * p, 900 * p, .32, .13); tone(t, 'square', 100 * p, 450 * p, .32, .09); },
  warn: (t) => { [0, .22].forEach(d => tone(t + d, 'square', 620, 620, .14, .13)); },
  whoosh: (t, p) => { noise(t, 'bandpass', 400 * p, 2400, .28, .4, 1.2); },
};
// sfx('hit',{pitch:1.2, vary:.1, gap:40}) — gap мс между одинаковыми звуками, чтобы толпа не трещала
export function sfx(name, { pitch = 1, vary = .08, gap = 45 } = {}) { if (!audio.sfx || !ac || ac.state !== 'running') return; const n = performance.now(); if (n - (last[name] || 0) < gap) return; last[name] = n; SFX[name]?.(ac.currentTime, pitch * (1 + (Math.random() - .5) * 2 * vary)); }

// Музыка: пошаговый секвенсор. theme {bpm, root, scale:[полутоны], prog:[ступени], lead, bass, drums, swing}; intensity 0..1 добавляет слои
const music = { timer: 0, step: 0, next: 0, th: null, k: .4 };
const THEMES = {
  menu: { bpm: 92, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 2, 6], lead: 'triangle', bass: 'sine', feel: 'soft' },
  war: { bpm: 112, root: 38, scale: [0, 2, 3, 5, 7, 8, 11], prog: [0, 0, 5, 4], lead: 'sawtooth', bass: 'square', feel: 'march' },
  ball: { bpm: 124, root: 43, scale: [0, 2, 4, 7, 9], prog: [0, 3, 1, 4], lead: 'square', bass: 'sawtooth', feel: 'dance' },
  swarm: { bpm: 138, root: 40, scale: [0, 2, 3, 5, 7, 10], prog: [0, 0, 3, 4], lead: 'square', bass: 'sawtooth', feel: 'drive' },
  deep: { bpm: 84, root: 41, scale: [0, 2, 3, 7, 9], prog: [0, 2, 4, 1], lead: 'sine', bass: 'triangle', feel: 'soft' },
  boss: { bpm: 150, root: 36, scale: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 4], lead: 'sawtooth', bass: 'sawtooth', feel: 'drive' },
};
export function playMusic(name) { const th = name ? THEMES[name] : null; if (music.th === th) return; music.th = th; music.step = 0; music.seed = rng(name ? name.length * 7919 : 1); music.mel = Array.from({ length: 32 }, () => music.seed() < .62 ? music.seed.int(0, 9) : -1); clearInterval(music.timer); if (th) { music.next = 0; music.timer = setInterval(seq, 60); } }
export const musicIntensity = k => { music.k = clamp(k); };
function seq() {
  if (!audio.music || !ac || ac.state !== 'running') { music.next = 0; return; } const th = music.th, sp = 60 / th.bpm / 4; if (!music.next || music.next < ac.currentTime) music.next = ac.currentTime + .06;
  const hz = d => { const s = th.scale, o = Math.floor(d / s.length); return 440 * 2 ** ((th.root + s[(d % s.length + s.length) % s.length] + 12 * o - 69) / 12); };
  while (music.next < ac.currentTime + .18) {
    const t = music.next, i = music.step++, b = i % 16, bar = Math.floor(i / 16), deg = th.prog[bar % th.prog.length], k = music.k, soft = th.feel === 'soft';
    if (soft ? b === 0 || b === 10 : th.feel === 'march' ? b % 4 === 0 : b % 2 === 0) tone(t, th.bass, hz(deg), hz(deg), sp * (soft ? 7 : 1.7), soft ? .5 : .26, musicBus);
    if (b === 0) [0, 2, 4].forEach(n => tone(t, 'triangle', hz(deg + n + th.scale.length), hz(deg + n + th.scale.length), sp * 15, .1, musicBus));
    const m = music.mel[(i + (bar % 4 === 3 ? 5 : 0)) % 32]; if (m >= 0 && (k > .25 || b % 4 === 0) && !(bar % 8 > 5 && k < .6)) tone(t, th.lead, hz(deg + m + th.scale.length * 2), hz(deg + m + th.scale.length * 2), sp * (soft ? 3 : 1.4), soft ? .12 : .075, musicBus);
    if (k > .55 && b % 2) tone(t, 'square', hz(deg + [0, 2, 4, 2][(b >> 1) % 4] + th.scale.length * 3), 40, sp * .8, .03, musicBus);
    if (!soft || k > .5) { if (th.feel === 'march' ? [0, 6, 8].includes(b) : b % 4 === 0) tone(t, 'sine', 150, 42, .16, .8, musicBus); if (b % 8 === 4 || th.feel === 'march' && b === 14) noise(t, 'bandpass', 1900, 900, .13, .42, .8, musicBus); if (k > .35 && b % 2 === 0) noise(t, 'highpass', 7000, 8000, .035, .2, 1, musicBus); }
    music.next += sp;
  }
}

/* ---------- сохранения ---------- */
// localStorage сразу, облако Telegram с задержкой; при входе берётся более свежая копия
const DRY = new URLSearchParams(globalThis.location?.search || '').has('bench');          // замер скорости: сохранения не читаем и не пишем
const cloud = !DRY && TG?.isVersionAtLeast?.('6.9') && TG.initData ? TG.CloudStorage : null, mem = {}; const PRE = 'perekur_';
const cs = (m, ...a) => new Promise(ok => { let done = false; const f = v => { if (!done) { done = true; ok(v); } }; setTimeout(() => f(null), 2500); try { cloud[m](...a, (e, v) => f(e ? null : v)); } catch { f(null); } });
export const save = {
  async load(id, def) {
    let best = null; if (!DRY) try { best = JSON.parse(localStorage.getItem(PRE + id)); } catch { }
    if (cloud) { const n = +(await cs('getItem', id + '_n')) || 0; if (n) { const parts = await cs('getItems', Array.from({ length: n }, (_, i) => `${id}_${i}`)); try { const r = JSON.parse(Array.from({ length: n }, (_, i) => parts[`${id}_${i}`]).join('')); if (!best || r.t > best.t) best = r; } catch { } } }
    mem[id] = { t: best?.t || 0, d: merge(structuredClone(def), best?.d) }; return mem[id].d;         // объект живой: меняйте поля и зовите put(id)
  },
  put(id) { const m = mem[id]; if (!m) return; m.t = Date.now(); m.dirty = true; if (DRY) return; try { localStorage.setItem(PRE + id, JSON.stringify({ t: m.t, d: m.d })); } catch { } clearTimeout(m.timer); m.timer = setTimeout(() => save.flush(id), 4000); },
  flush(id) { for (const k of id ? [id] : Object.keys(mem)) { const m = mem[k]; if (!cloud || !m.dirty) continue; m.dirty = false; const s = JSON.stringify({ t: m.t, d: m.d }).replace(/[\u0400-\u04ff]/g, c => '\\u0' + c.charCodeAt(0).toString(16)), parts = s.match(/.{1,3900}/gs); parts.forEach((p, i) => cs('setItem', `${k}_${i}`, p)); cs('setItem', k + '_n', String(parts.length)); } },
};
function merge(d, s) { if (s == null) return d; if (typeof d !== 'object' || d === null || Array.isArray(d)) return s; for (const k in s) d[k] = k in d ? merge(d[k], s[k]) : s[k]; return d; }

export const haptic = k => { try { const H = TG?.HapticFeedback; if (!H) return; if (['success', 'error', 'warning'].includes(k)) H.notificationOccurred(k); else H.impactOccurred(k || 'light'); } catch { } };

/* ---------- сетка соседей ---------- */
export class Grid { constructor(cell = 64) { this.c = cell; this.m = new Map(); } clear() { for (const l of this.m.values()) l.length = 0; } key(x, y) { return Math.floor(x / this.c) * 73856093 ^ Math.floor(y / this.c) * 19349663; }
  put(o) { const k = this.key(o.x, o.y); let l = this.m.get(k); if (!l) this.m.set(k, l = []); l.push(o); }
  near(x, y, r, f) { const c = this.c; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((y - r) / c); j <= Math.floor((y + r) / c); j++) { const l = this.m.get(i * 73856093 ^ j * 19349663); if (l) for (const o of l) if (f(o) === false) return; } } }
