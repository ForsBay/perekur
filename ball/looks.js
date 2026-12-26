// Облики: форма и цвет искры, её след. Накал всегда виден: меняется только белая ступень и форма ядра
import { glow, TAU } from '../lib/core.js';
import { HEATS } from './glass.js';
export const SPARKS = [
  { id: 'base', n: 'Обычный', c: '#ffffff', s: 'dot', gem: 0 }, { id: 'star', n: 'Звёздочка', c: '#ffffff', s: 'star', gem: 12 }, { id: 'drop', n: 'Капля', c: '#8fe9ff', s: 'drop', gem: 18 }, { id: 'heart', n: 'Сердечко', c: '#ff9ad2', s: 'heart', gem: 24 },
  { id: 'ring', n: 'Колечко', c: '#b9ffe0', s: 'ring', gem: 30 }, { id: 'gem', n: 'Огранка', c: '#c6b2ff', s: 'gem', gem: 40 }, { id: 'snow', n: 'Снежинка', c: '#dff6ff', s: 'snow', gem: 50 }, { id: 'eye', n: 'Комета', c: '#ffe9a8', s: 'comet', gem: 60 }, { id: 'crown', n: 'Корона', c: '#ffe27a', s: 'crown', need: 'stars', gem: 0 },
];
export const TAILS = [
  { id: 'tbase', n: 'Белый след', c: '#ffffff', gem: 0 }, { id: 'tmint', n: 'Мятный', c: '#4dffc0', gem: 10 }, { id: 'trose', n: 'Розовый', c: '#ff6ac0', gem: 10 }, { id: 'tsky', n: 'Небесный', c: '#4ab8ff', gem: 10 }, { id: 'tlime', n: 'Лаймовый', c: '#b8ff3a', gem: 15 }, { id: 'train', n: 'Радуга', c: '', gem: 45 },
];
const path = (g, s, m, r) => {
  g.beginPath(); if (s === 'star' || s === 'snow') { const n = s === 'star' ? 5 : 6, k = s === 'star' ? .5 : .42; for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, q = i & 1 ? r * k : r * 1.22; g.lineTo(m + Math.cos(a) * q, m + Math.sin(a) * q); } }
  else if (s === 'heart') { g.moveTo(m, m + r * 1.05); g.bezierCurveTo(m - r * 1.7, m - r * .1, m - r * .8, m - r * 1.35, m, m - r * .45); g.bezierCurveTo(m + r * .8, m - r * 1.35, m + r * 1.7, m - r * .1, m, m + r * 1.05); } else if (s === 'drop') { g.moveTo(m, m - r * 1.35); g.quadraticCurveTo(m + r * 1.15, m - r * .05, m + r * .82, m + r * .45); g.arc(m, m + r * .22, r * .85, .3, Math.PI - .3); g.quadraticCurveTo(m - r * 1.15, m - r * .05, m, m - r * 1.35); }
  else if (s === 'gem') { for (const [x, y] of [[0, -1.2], [.95, -.35], [.62, .9], [-.62, .9], [-.95, -.35]]) g.lineTo(m + x * r, m + y * r); } else if (s === 'crown') { for (const [x, y] of [[-1, .8], [-1.15, -.75], [-.5, -.1], [0, -1.15], [.5, -.1], [1.15, -.75], [1, .8]]) g.lineTo(m + x * r, m + y * r); } else if (s === 'comet') { g.ellipse(m, m, r * 1.15, r * .8, -.7, 0, TAU); } else g.arc(m, m, r, 0, TAU); g.closePath();
};
// H: радиус ореола в сотых долях картинки 96; у шарика с хвостом он меньше, чтобы не закрашивать лишнее. Ореол всегда круглый и целиком внутри картинки
export function orb(c, s = 'dot', S = 160, H = 48) {
  const o = document.createElement('canvas'); o.width = o.height = S; const g = o.getContext('2d'), m = 48; g.scale(S / 96, S / 96); let q = g.createRadialGradient(m, m, 0, m, m, H); q.addColorStop(0, c + 'cc'); q.addColorStop(Math.min(.6, 14.4 / H), c + (H < 40 ? '90' : '55')); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(0, 0, 96, 96); q = g.createRadialGradient(m - 4, m - 5, 1, m, m, 20); q.addColorStop(0, '#ffffff'); q.addColorStop(.68, '#ffffff'); q.addColorStop(1, c); g.fillStyle = q; g.lineJoin = 'round'; path(g, s, m, 18); if (s === 'ring') { g.strokeStyle = '#fff'; g.lineWidth = 8; g.beginPath(); g.arc(m, m, 14, 0, TAU); g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(m, m, 5, 0, TAU); g.fill(); } else { g.fill(); g.strokeStyle = c; g.lineWidth = 2.4; g.stroke(); } return o;
}
export function setSpark(v, look) { const s = SPARKS.find(x => x.id === look.spark) || SPARKS[0], t = TAILS.find(x => x.id === look.tail) || TAILS[0]; v.core = (h, H) => orb(h ? HEATS[h] : s.c, s.s, 160, H); v.orb = HEATS.map((c, i) => v.core(i, 48)); v.nub = HEATS.map((c, i) => v.core(i, 21)); v.upright = s.s !== 'dot' && s.s !== 'ring'; v.darts.clear(); v.bk.delete('swarm'); v.gh = HEATS.map((c, i) => glow(i ? c : t.c || '#ffffff', 48)); v.rain = t.id === 'train'; }
