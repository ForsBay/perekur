// Цели этапов: названия, подсказки и рисунки (значок в верхней полосе, на карточке этапа и на самих блоках)
const TAU = Math.PI * 2;
export const GN = {
  all: ['Разбей всё', 'Осталось блоков'], gold: ['Разбей золотые', 'Остальные можно не трогать'], birds: ['Выпусти птиц', 'Разбей клетки'], keys: ['Открой сейфы', 'Разбей ключ, потом сейф'], bombs: ['Взорви все бомбы', 'Доберись до каждой'],
  fire: ['Потуши пожар', 'Огонь расползается после залпа'], cargo: ['Опусти корону', 'Выбей всё, что под ней'], hole: ['Забей в лунку', 'Лунка переезжает после залпа'], feed: ['Накорми чудище', 'Закидывай шарики в рот'], hold: ['Продержись', 'Не дай блокам дойти до линии'],
  volt: ['Разряди тучи', 'Разбей блоки с молнией'], stars: ['Погаси созвездие', 'Удар по одной звезде бьёт все'],
  spark: ['Освободи шарик', 'Он заперт внутри'], lamps: ['Зажги все лампы', 'За один залп'], vase: ['Не разбей вазу', 'Разбей всё остальное'], one: ['Один залп', 'Второго не будет'], tide: ['Обгони прилив', 'Блоки едут сами'], boss: ['Босс', 'Сбивай его заряд'],
};
export const goalKey = (L, g) => g && g !== 'all' ? g : g === 'all' && L.goal && L.goal !== 'all' ? 'all' : L.boss ? 'boss' : L.t && L.t !== 'dark' && GN[L.t] ? L.t : 'all';

// миры: восемь по 15 этапов, дальше по 50
export const WS = [1, 16, 31, 46, 61, 76, 91, 106, 121, 171], WE = [15, 30, 45, 60, 75, 90, 105, 120, 170, 220];
export const worldOf = id => id <= 120 ? Math.max(0, Math.floor((id - 1) / 15)) : id <= 170 ? 8 : 9;

const lin = (G, y0, y1, ...c) => { const q = G.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
const rr = (G, x, y, w, h, r) => { G.beginPath(); G.roundRect(x, y, w, h, r); };
export function crown(G, s) {
  G.save(); G.scale(s, s); G.lineJoin = 'round'; G.beginPath(); G.moveTo(-19, 13); G.lineTo(-22, -9); G.lineTo(-11, 0); G.lineTo(0, -17); G.lineTo(11, 0); G.lineTo(22, -9); G.lineTo(19, 13); G.closePath(); G.strokeStyle = '#5a2600'; G.lineWidth = 5; G.stroke(); G.fillStyle = lin(G, -17, 13, '#fffbd0', '#ffd02a', '#ff9a1a'); G.fill(); G.fillStyle = 'rgba(255,255,255,.55)'; G.beginPath(); G.moveTo(-15, 3); G.lineTo(0, -11); G.lineTo(3, -7); G.lineTo(-12, 8); G.fill();
  rr(G, -19, 9, 38, 7, 3); G.strokeStyle = '#5a2600'; G.lineWidth = 3; G.stroke(); G.fillStyle = lin(G, 9, 16, '#ffe98a', '#e87a10'); G.fill(); for (const [x, y, c] of [[-22, -10, '#ff4fb0'], [0, -18, '#35d6ff'], [22, -10, '#ff4fb0'], [0, 5, '#ff5548']]) { G.fillStyle = '#5a2600'; G.beginPath(); G.arc(x, y, 5, 0, TAU); G.fill(); G.fillStyle = c; G.beginPath(); G.arc(x, y, 3.6, 0, TAU); G.fill(); G.fillStyle = 'rgba(255,255,255,.85)'; G.beginPath(); G.arc(x - 1.1, y - 1.2, 1.2, 0, TAU); G.fill(); } G.restore();
}
// f: -1..1 положение крыла
export function bird(G, s, f = 0, c = ['#fff6a8', '#ffb52e']) {
  G.save(); G.scale(s, s); G.strokeStyle = 'rgba(40,14,60,.85)'; G.lineWidth = 2.4; G.lineJoin = 'round'; const both = () => { G.stroke(); G.fill(); };
  G.fillStyle = c[1]; G.beginPath(); G.moveTo(-9, 1); G.lineTo(-20, -5); G.lineTo(-17, 5); G.closePath(); both(); G.fillStyle = lin(G, -11, 11, c[0], c[1]); G.beginPath(); G.ellipse(0, 0, 12, 10.5, 0, 0, TAU); both(); G.fillStyle = '#ff7a2e'; G.beginPath(); G.moveTo(11, -3); G.lineTo(19, 0); G.lineTo(10, 3.5); G.closePath(); both();
  G.fillStyle = '#ffffff'; G.beginPath(); G.moveTo(-6, 0); G.quadraticCurveTo(-13, -14 * f - 3, -3, -17 * f); G.quadraticCurveTo(4, -9 * f, 4, 1); G.closePath(); both(); G.fillStyle = '#2a0f3a'; G.beginPath(); G.arc(6, -3, 2.3, 0, TAU); G.fill(); G.fillStyle = '#fff'; G.beginPath(); G.arc(6.8, -3.8, .9, 0, TAU); G.fill(); G.restore();
}
// языки пламени; t 0..1 — кадр качания
export function flame(G, s, t = 0) {
  G.save(); G.scale(s, s); const one = (w, h, x, k, c) => { G.fillStyle = c; G.beginPath(); G.moveTo(x - w, 9); G.bezierCurveTo(x - w * 1.25, -h * .35, x - w * .1 + k, -h * .45, x + k * 1.6, -h); G.bezierCurveTo(x + w * .35 + k, -h * .5, x + w * 1.3, -h * .3, x + w, 9); G.quadraticCurveTo(x, 17, x - w, 9); G.fill(); }, a = Math.sin(t * TAU) * 4, b = Math.cos(t * TAU) * 4;
  one(8, 20 + b, -11, -a, '#ff4a1e'); one(8, 18 - b, 12, b, '#ff4a1e'); one(12, 30 + a, 0, a, '#ff6a1e'); one(8, 21 + a * .8, 0, a * .7, '#ffb52e'); one(4.4, 13 + b * .5, 0, b * .4, '#fff6b0'); G.restore();
}
export function hole(G, s, t = 0) {
  G.save(); G.scale(s, s); let q = G.createRadialGradient(0, 0, 4, 0, 0, 30); q.addColorStop(0, 'rgba(120,255,200,0)'); q.addColorStop(.68, 'rgba(120,255,200,.55)'); q.addColorStop(1, 'rgba(120,255,200,0)'); G.fillStyle = q; G.beginPath(); G.arc(0, 0, 30, 0, TAU); G.fill(); G.fillStyle = '#04120f'; G.beginPath(); G.arc(0, 0, 19, 0, TAU); G.fill(); G.lineWidth = 4.5; G.strokeStyle = lin(G, -20, 20, '#eafff6', '#2cecae', '#0a7f5c'); G.stroke(); G.strokeStyle = 'rgba(140,255,210,.75)'; G.lineWidth = 2.2; G.lineCap = 'round'; for (let i = 0; i < 3; i++) { G.beginPath(); G.arc(0, 0, 6 + i * 3.6, t * TAU + i * 2.1, t * TAU + i * 2.1 + 1.9); G.stroke(); } G.restore();
}
// чудище: o 0..1 насколько открыт рот, d куда смотрит
export function monster(G, s, o = .5, d = 0) {
  G.save(); G.scale(s, s); G.lineJoin = 'round'; G.strokeStyle = '#2a0b4a'; G.lineWidth = 3; G.fillStyle = '#ffd02a'; for (const x of [-15, 15]) { G.beginPath(); G.moveTo(x - 5, -15); G.lineTo(x + Math.sign(x) * 5, -29); G.lineTo(x + 5, -14); G.closePath(); G.stroke(); G.fill(); }
  G.fillStyle = lin(G, -22, 24, '#d98aff', '#8a3cf0', '#4a16a8'); G.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, r = 24 + (i % 2 ? 2.6 : 0); G[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * 1.12, Math.sin(a) * r * .94); } G.closePath(); G.stroke(); G.fill();
  const my = 7, mh = 4 + 10 * o; G.fillStyle = '#2a0420'; G.beginPath(); G.ellipse(0, my, 15, mh, 0, 0, TAU); G.stroke(); G.fill(); G.save(); G.clip(); G.fillStyle = '#ff5a8a'; G.beginPath(); G.ellipse(0, my + mh * .8, 9, mh * .6, 0, 0, TAU); G.fill(); G.fillStyle = '#fff'; for (const x of [-9, -3, 3, 9]) { G.beginPath(); G.moveTo(x - 3, my - mh - 1); G.lineTo(x, my - mh + 5); G.lineTo(x + 3, my - mh - 1); G.fill(); } G.restore();
  for (const x of [-9, 9]) { G.fillStyle = '#fff'; G.beginPath(); G.arc(x, -9, 7, 0, TAU); G.lineWidth = 2; G.stroke(); G.fill(); G.fillStyle = '#1a0630'; G.beginPath(); G.arc(x + d * 2.6, -7.4, 3.3, 0, TAU); G.fill(); G.fillStyle = '#fff'; G.beginPath(); G.arc(x + d * 2.6 - 1.2, -8.8, 1.2, 0, TAU); G.fill(); } G.restore();
}
export function star(G, r, c = '#fff', e = '#7a3a00') { G.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; G[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } G.closePath(); G.lineJoin = 'round'; G.strokeStyle = e; G.lineWidth = r * .42; G.stroke(); G.fillStyle = c; G.fill(); }
export function volt(G, s) { G.save(); G.scale(s, s); G.beginPath(); for (const [x, y] of [[4, -20], [-11, 2], [-2, 2], [-6, 20], [12, -4], [2, -4], [9, -20]]) G.lineTo(x, y); G.closePath(); G.lineJoin = 'round'; G.strokeStyle = '#3a2a00'; G.lineWidth = 5; G.stroke(); G.fillStyle = lin(G, -20, 20, '#ffffff', '#ffe95a', '#ffb52e'); G.fill(); G.restore(); }
function block(G, c0, c1) { rr(G, -18, -18, 36, 36, 9); G.fillStyle = lin(G, -18, 18, c0, c1); G.fill(); G.strokeStyle = 'rgba(255,255,255,.75)'; G.lineWidth = 2.4; G.stroke(); G.fillStyle = 'rgba(255,255,255,.5)'; rr(G, -13, -14, 26, 6, 3); G.fill(); }
export function cage(G, f = 0) { rr(G, -23, -23, 46, 46, 12); G.fillStyle = 'rgba(10,6,40,.62)'; G.fill(); G.save(); G.translate(0, -4); bird(G, .92, f); G.restore(); G.strokeStyle = lin(G, -24, 24, '#ffffff', '#ffd76a', '#b8741a'); G.lineWidth = 3.4; G.stroke(); G.lineWidth = 2.4; for (const x of [-12, 0, 12]) { G.beginPath(); G.moveTo(x, -22); G.lineTo(x, 22); G.stroke(); } rr(G, -23, -23, 46, 46, 12); G.lineWidth = 4; G.stroke(); }
// значок цели, вписан в круг радиусом 24
export function icon(G, k) {
  if (k === 'cargo') { G.translate(0, 3); return crown(G, .92); } if (k === 'birds') { G.translate(1, 1); return bird(G, 1.18, .8); } if (k === 'fire') { G.translate(0, 9); return flame(G, .98, .1); } if (k === 'hole') return hole(G, .98, .1); if (k === 'feed') { G.translate(0, 3); return monster(G, .8, .9); }
  if (k === 'volt') return volt(G, 1.12);
  if (k === 'stars') { G.strokeStyle = 'rgba(200,220,255,.9)'; G.lineWidth = 2.6; G.beginPath(); G.moveTo(-13, 9); G.lineTo(-2, -12); G.lineTo(14, 6); G.stroke(); for (const [x, y, r] of [[-13, 9, 8.5], [-2, -12, 10], [14, 6, 7.5]]) { G.save(); G.translate(x, y); star(G, r, '#fff6c8', '#5a2a90'); G.restore(); } return; }
  if (k === 'gold') { block(G, '#fff3a0', '#ff9d1a'); return star(G, 10); }
  if (k === 'bombs') { G.fillStyle = lin(G, -12, 20, '#7a86ff', '#1a1550'); G.beginPath(); G.arc(-2, 4, 16, 0, TAU); G.fill(); G.strokeStyle = 'rgba(255,255,255,.8)'; G.lineWidth = 2.2; G.stroke(); G.strokeStyle = '#ffd9a0'; G.lineWidth = 3.4; G.lineCap = 'round'; G.beginPath(); G.moveTo(8, -9); G.quadraticCurveTo(12, -20, 18, -15); G.stroke(); G.save(); G.translate(18, -14); star(G, 6, '#fff6b0', '#ff6a1e'); G.restore(); G.fillStyle = 'rgba(255,255,255,.7)'; G.beginPath(); G.ellipse(-8, -2, 4, 6, .6, 0, TAU); G.fill(); return; }
  if (k === 'keys') { G.save(); G.rotate(-.7); G.strokeStyle = '#5a2600'; G.lineWidth = 11; G.lineCap = 'round'; const p = () => { G.beginPath(); G.arc(-10, 0, 8, 0, TAU); G.moveTo(-2, 0); G.lineTo(20, 0); G.moveTo(19, 0); G.lineTo(19, 8); G.moveTo(11, 0); G.lineTo(11, 7); G.stroke(); }; p(); G.strokeStyle = lin(G, -10, 10, '#fff3a0', '#ffa51e'); G.lineWidth = 6; p(); G.restore(); return; }
  if (k === 'hold' || k === 'tide') { G.fillStyle = lin(G, -20, 20, '#8af0ff', '#1a7ad8'); G.beginPath(); G.moveTo(0, -20); G.quadraticCurveTo(10, -14, 18, -14); G.quadraticCurveTo(19, 10, 0, 21); G.quadraticCurveTo(-19, 10, -18, -14); G.quadraticCurveTo(-10, -14, 0, -20); G.fill(); G.strokeStyle = '#fff'; G.lineWidth = 2.6; G.stroke(); G.lineCap = 'round'; G.lineWidth = 3.6; G.beginPath(); if (k === 'hold') { G.moveTo(0, -8); G.lineTo(0, 2); G.lineTo(7, 6); } else for (const y of [-5, 5]) { G.moveTo(-10, y); G.quadraticCurveTo(-5, y - 6, 0, y); G.quadraticCurveTo(5, y + 6, 10, y); } G.stroke(); return; }
  if (k === 'boss') { rr(G, -20, -20, 40, 40, 10); G.fillStyle = lin(G, -20, 20, '#ff8ac0', '#a01050'); G.fill(); G.strokeStyle = '#fff'; G.lineWidth = 2.6; G.stroke(); for (const x of [-8, 8]) { G.fillStyle = '#fff'; G.beginPath(); G.arc(x, -2, 6, 0, TAU); G.fill(); G.fillStyle = '#2a0420'; G.beginPath(); G.arc(x * .85, -1, 3, 0, TAU); G.fill(); } G.strokeStyle = '#2a0420'; G.lineWidth = 3.4; G.lineCap = 'round'; G.beginPath(); G.moveTo(-14, -12); G.lineTo(-4, -8); G.moveTo(14, -12); G.lineTo(4, -8); G.moveTo(-7, 11); G.quadraticCurveTo(0, 6, 7, 11); G.stroke(); return; }
  if (k === 'lamps') { G.fillStyle = lin(G, -20, 14, '#fffbd0', '#ffc02a'); G.beginPath(); G.arc(0, -4, 14, 0, TAU); G.fill(); G.strokeStyle = '#fff'; G.lineWidth = 2.4; G.stroke(); rr(G, -6, 10, 12, 9, 3); G.fillStyle = '#b9c4ff'; G.fill(); return; }
  if (k === 'vase') { G.fillStyle = lin(G, -20, 20, '#bff4ff', '#3a8af0'); G.beginPath(); G.moveTo(-7, -20); G.lineTo(7, -20); G.quadraticCurveTo(4, -10, 13, 0); G.quadraticCurveTo(17, 14, 8, 20); G.lineTo(-8, 20); G.quadraticCurveTo(-17, 14, -13, 0); G.quadraticCurveTo(-4, -10, -7, -20); G.fill(); G.strokeStyle = '#fff'; G.lineWidth = 2.6; G.stroke(); return; }
  if (k === 'spark' || k === 'one') { const q = G.createRadialGradient(0, 0, 2, 0, 0, 22); q.addColorStop(0, '#fff'); q.addColorStop(.4, k === 'one' ? '#ffd95a' : '#8af0ff'); q.addColorStop(1, 'rgba(120,160,255,0)'); G.fillStyle = q; G.beginPath(); G.arc(0, 0, 23, 0, TAU); G.fill(); return; }
  for (const [x, y, a, b] of [[-10, -10, '#8af0ff', '#1a9ad8'], [10, -10, '#ff9ad0', '#d02a80'], [-10, 10, '#ffe98a', '#ff9d1a'], [10, 10, '#b8ff9a', '#2aa84a']]) { rr(G, x - 8.5, y - 8.5, 17, 17, 5); G.fillStyle = lin(G, y - 9, y + 9, a, b); G.fill(); G.strokeStyle = 'rgba(255,255,255,.8)'; G.lineWidth = 1.6; G.stroke(); }
}
const URLS = {};
export function iconUrl(k) { if (!URLS[k]) { const c = document.createElement('canvas'), G = c.getContext('2d'); c.width = c.height = 180; G.scale(3, 3); G.translate(30, 30); icon(G, k); URLS[k] = c.toDataURL(); } return URLS[k]; }
