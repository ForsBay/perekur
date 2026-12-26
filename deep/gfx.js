// Дешёвое рисование для телефона: готовые картинки света, пуль, молний, лучей и чисел вместо линий, дуг и обводки
import { glow, blit, txt } from '../lib/core.js';
const hy = (a, b) => Math.sqrt(a * a + b * b);
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---- свет без пустых краёв: у обычного пятна наружная треть почти прозрачна, а закрашивается целиком. Радиус тот же, картинка на треть меньше
const G2 = new Map(), CUT = .72;
export function lite(c) { let q = G2.get(c); if (q) return q; q = cv(48, 48); const g = q.getContext('2d'), s = 48 / CUT; g.drawImage(glow(c, 64), (48 - s) / 2, (48 - s) / 2, s, s); g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(24, 24, 15, 24, 24, 24); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(0, 0, 48, 48); G2.set(c, q); return q; }
export const lit = (g, c, x, y, r, a) => { if (a < .03) return; const q = r * CUT; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(lite(c), x - q, y - q, q * 2, q * 2); };

// вспышки частиц идут через ту же обрезанную картинку: атлас из одного пятна, имя кадра это цвет
export const PUFF = { draw(g, c, f, x, y, r) { const q = r * 3 * CUT; g.drawImage(lite(c), x - q, y - q, q * 2, q * 2); } };
// ступень качества: 1 полная красота, ниже редеют вспышки, монеты, языки огня и отблески руды; враги, пули и предупреждения не меняются
export let QL = 1; export const setQ = q => { QL = q; };
export const puffs = fx => { const add = fx.add; fx.add = function (o) { if (QL < .7 && o.k === 'glow' && Math.random() > QL + .1) return; return add.call(this, o.k === 'glow' ? { ...o, k: 'spr', at: PUFF, n: o.c } : o); }; return fx; };

// ---- трассер пули: полоса со светлой серединой, одной картинкой
const TR = new Map();
export function tracer(g, c, x, y, vx, vy, l) { let q = TR.get(c); if (!q) { q = cv(76, 24); const h = q.getContext('2d'); h.lineCap = 'round'; h.globalCompositeOperation = 'lighter'; for (const [w, a] of [[20, .18], [15, .32]]) { h.globalAlpha = a; h.strokeStyle = c; h.lineWidth = w; h.beginPath(); h.moveTo(12, 12); h.lineTo(64, 12); h.stroke(); } h.globalAlpha = 1; h.strokeStyle = '#fffbe0'; h.lineWidth = 6.8; h.beginPath(); h.moveTo(12, 12); h.lineTo(64, 12); h.stroke(); TR.set(c, q); } blit(g, q, 0, 0, 76, 24, -64, -12, 76, 24, x, y, Math.atan2(vy, vx), l / 52, .5); }

// ---- молния: восемь готовых рисунков, тянутся между точками
const ZP = new Map();
const zaps = c => { let q = ZP.get(c); if (q) return q; q = []; for (let n = 0; n < 8; n++) { const e = cv(256, 64), h = e.getContext('2d'), p = []; for (let i = 0; i <= 9; i++) p.push([14 + i * 25.3, 32 + (i && i < 9 ? (Math.random() - .5) * 34 : 0)]); h.lineCap = h.lineJoin = 'round'; h.globalCompositeOperation = 'lighter'; for (const [w, s, a] of [[24, c, .16], [15, c, .22], [7, c, .9], [3, '#ffffff', 1]]) { h.globalAlpha = a; h.strokeStyle = s; h.lineWidth = w; h.beginPath(); p.forEach((o, i) => i ? h.lineTo(...o) : h.moveTo(...o)); h.stroke(); } q.push(e); } ZP.set(c, q); return q; };
export function zap(g, c, x, y, X, Y, w, a, n) { if (a < .03) return; const l = hy(X - x, Y - y) || 1, m = Math.min(4, Math.ceil(l / 150)), dx = (X - x) / m, dy = (Y - y) / m, r = Math.atan2(dy, dx); g.globalAlpha = a; for (let i = 0; i < m; i++) blit(g, zaps(c)[n + i * 3 & 7], 0, 0, 256, 64, -14, -32, 256, 64, x + dx * i, y + dy * i, r, l / m / 228, w / 16); }

// ---- число с тёмной обводкой, строка целиком из общего кэша
export const digits = (g, s, x, y, z, c, a = 1) => { if (a >= .03) txt(g, s, x, y, z, c, { a, stroke: '#140a1e' }); };

// ---- подпись с обводкой из общего кэша строк; y — низ букв
export const label = (g, s, x, y, z, c = '#fff', o = '#1a0e0a', k = 1) => txt(g, s, x, y - z * k * .35, z, c, { stroke: o, sw: .27, scale: k });

// ---- луч: поперечный разрез света, растянутый по длине
const BM = new Map();
export function beam(g, c, x, y, X, Y, w, a = 1) { let q = BM.get(c); if (!q) { q = cv(4, 64); const h = q.getContext('2d'), m = h.createLinearGradient(0, 0, 0, 64); for (const [p, l] of [[0, '00'], [.12, '38'], [.29, '50'], [.33, 'd8'], [.42, 'ff']]) { m.addColorStop(p, c + l); m.addColorStop(1 - p, c + l); } h.fillStyle = m; h.fillRect(0, 0, 4, 64); h.fillStyle = '#fff'; h.globalAlpha = .55; h.fillRect(0, 26, 4, 12); h.globalAlpha = .95; h.fillRect(0, 28, 4, 8); BM.set(c, q); } const l = hy(X - x, Y - y); if (l < 1) return; g.globalAlpha = a; blit(g, q, 0, 0, 4, 64, -w * .2, -w, l + w * .4, w * 2, x, y, Math.atan2(Y - y, X - x)); g.globalAlpha = 1; }

// ---- красный клин у края экрана
let WD = null;
export function wedge(g, x, y, a, p) { if (!WD) { WD = cv(64, 72); const h = WD.getContext('2d'); h.scale(2, 2); h.translate(16, 18); h.beginPath(); h.moveTo(11, 0); h.lineTo(-10, -12); h.lineTo(-5, 0); h.lineTo(-10, 12); h.closePath(); h.lineWidth = 5; h.lineJoin = 'round'; h.strokeStyle = '#2a0808'; h.stroke(); h.fillStyle = '#ff5a4a'; h.fill(); } blit(g, WD, 0, 0, 64, 72, -32, -36, 64, 72, x, y, a, p / 2); }
