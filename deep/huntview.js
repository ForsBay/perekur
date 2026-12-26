// «Охота» на экране: оружие на буре, турели, мешки, паутина, снаряды, метки угроз, монеты в счётчик, звук и частицы событий
import { clamp, lerp, glow, TAU } from '../lib/core.js';
import { ORES } from './content.js';
import { GI, TI } from './arms.js';
import { spotT, streakK, seen } from './hunt.js';
import * as snd from './audio.js';
const U = 48, hyp = Math.hypot, nf0 = v => v;
const UPR = { arc: 1, lure: 1 };                                     // эти головы стоят, а не поворачиваются
const spr = (g, c, x, y, r, a) => { g.globalAlpha = a; g.drawImage(glow(c, 32), (x - r) * U, (y - r) * U, r * 2 * U, r * 2 * U); };

// ---------------------------------------------------------------- тела
export function turret(A, g, T, t, al = 1, s = 1.12) {
  const X = T.x * U, Y = T.y * U, up = Math.atan2(T.ny, T.nx) + Math.PI / 2, f = T.lv > 3 ? 1 : 0; g.save(); g.translate(X, Y); g.globalAlpha = al; g.save(); g.rotate(up); g.scale(s, s); A.draw(g, 'tb', 0, 0, 0, 1, 1, 0, al); if (UPR[T.k]) A.draw(g, 'h_' + T.k, f, 0, -12.5, 1 + (T.pop || 0) * .12, 1 - (T.pop || 0) * .10, 0, al); g.restore();
  if (!UPR[T.k]) { const a = T.a, k = (T.pop || 0) * 5, fl = Math.cos(a) < 0 ? -1 : 1, q = T.k === 'ball' ? 1 + (T.ch || 0) * .12 : 1; A.draw(g, 'h_' + T.k, f, T.nx * 19 * s - Math.cos(a) * k, T.ny * 19 * s - Math.sin(a) * k, s * q, s * fl * q, a, al); } g.restore(); g.globalAlpha = 1;
}
export function drawHunt(V, g, R) {
  const A = V.a.arms, F = V.a.foes, t = V.t, b = V.b, on = (x, y, m = 1.5) => x > b[0] - m && x < b[2] + m && y > b[1] - m && y < b[3] + m; if (!A || !R.tu) return;
  for (const w of R.webs) if (on(w.x, w.y, 2)) A.draw(g, 'web', 0, w.x * U, w.y * U, w.r / 1.12 * lerp(.86, 1, w.hp), w.r / 1.12 * lerp(.86, 1, w.hp), w.a + Math.sin(t * 2 + w.x) * .03, .55 + .45 * w.hp);
  for (const T of R.tu) { if (!on(T.x, T.y)) continue; if (T.bag > 1) { const q = clamp(Math.log2(1 + T.bag / (R.unit * 3)) * .16 + .62, .62, 1.35), sx = -T.ny || 0, x = T.x + (Math.abs(T.ny) > .75 ? .62 : 0) + T.nx * .30, y = T.y + (Math.abs(T.ny) > .75 ? T.ny * .1 : .46) + T.ny * .1; T.bx = x; T.by = y; A.draw(g, 'bag', 0, x * U, y * U + 12, q * (1 + (T.pop || 0) * .10), q * (1 - (T.pop || 0) * .08), Math.sin(t * 2.2 + T.x) * .07); } turret(A, g, T, t); }
  for (const s of R.saws) A.draw(g, 'disc', 0, s.x * U, s.y * U, s.r / .38, s.r / .38, s.rot * s.sd);
  // туши на крюке
  let px = R.x - Math.cos(R.ang) * .5, py = R.y - Math.sin(R.ang) * .5; g.lineCap = 'round'; for (const q of R.tow) { g.strokeStyle = '#2a1016'; g.lineWidth = 5; g.beginPath(); g.moveTo(px * U, py * U); g.lineTo(q.x * U, q.y * U); g.stroke(); g.strokeStyle = '#ffd76a'; g.lineWidth = 2.4; g.stroke(); px = q.x; py = q.y; }
  for (const q of R.tow) if (F?.has(q.f)) { const D = V.FR[q.f], s = q.r / D[0] * .9; F.draw(g, q.f, 0, q.x * U, q.y * U, s, -s, Math.sin(t * 5 + q.x) * .12, 1); }
  for (const s of R.bl) { const a = Math.atan2(s.vy, s.vx), X = s.x * U, Y = s.y * U; if (s.k === 'harp') { const [mx, my] = [R.x * U, R.y * U]; g.strokeStyle = '#ffd76a'; g.globalAlpha = .7; g.lineWidth = 2; g.beginPath(); g.moveTo(mx, my); g.lineTo(X, Y); g.stroke(); g.globalAlpha = 1; A.draw(g, 'bolt', 0, X, Y, 1.15, 1.15, a); } else if (s.k === 'ball') A.draw(g, 'fire', 0, X, Y, 1.25 + Math.sin(t * 30) * .08, 1.25, t * 8); }
}
// место будущей турели и её дальность: пока держишь кнопку или выбираешь
export function ghost(V, g, R, k) { const A = V.a.arms, q = R.tn > 0 && spotT(R); if (!A || !q) return; const D = TI[k], T = { ...q, k, lv: R.turs[k] || 1, a: Math.atan2(q.ny, q.nx) }; turret(A, g, T, V.t, .62 + Math.sin(V.t * 8) * .14); g.globalAlpha = .75; g.strokeStyle = D.c; g.lineWidth = 3; g.setLineDash([14, 11]); g.lineDashOffset = -V.t * 24; g.beginPath(); g.arc(q.x * U, q.y * U, D.r * U, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = .08; g.fillStyle = D.c; g.fill(); g.globalAlpha = 1; }
export function gunsOn(V, g, R, X, Y) {
  const A = V.a.arms, L = R.guns || V.guns; if (!A || !L?.length) return; const J = R.mode === 'jerk', c = Math.cos(V.tilt), s = Math.sin(V.tilt); L.forEach((q, i) => { const lx = [.60, -.60, 0][i] * U, ly = i === 2 ? -.95 * U : -.16 * U, a = J || q.a === undefined ? V.tilt + Math.PI / 2 - [.5, -.5, 0][i] : q.a, k = (q.on || 0) * 5, fl = Math.cos(a) < 0 ? -1 : 1; A.draw(g, 'g_' + q.id, q.lv > 3 ? 1 : 0, X + lx * c - ly * s - Math.cos(a) * k, Y + lx * s + ly * c - Math.sin(a) * k, 1.02, 1.02 * fl, a); });
}

// ---------------------------------------------------------------- свет
export function lightHunt(V, R, spot) {
  if (!R.tu) return; for (const T of R.tu) { spot(T.x + T.nx * .6, T.y + T.ny * .6, 3.1, '#ffe0b0', .55); if (T.k === 'lure') spot(T.x + T.nx, T.y + T.ny, 5, '#ff9ae8', .5 + Math.sin(V.t * 5) * .15); if (T.bag > 1) spot(T.x + T.nx * .3, T.y + .4, 1.8, '#ffd23a', .6); if (T.live > 0 && T.mate) { spot((T.x + T.mate.x) / 2, (T.y + T.mate.y) / 2, 5, '#8ff4ff', .5); } }
  for (const s of R.bl) if (s.k === 'ball') spot(s.x, s.y, 3.6, '#ff9a3a', .8); else if (!(s.q ||= Math.random() < .4 ? 1 : 2) || s.q === 1) spot(s.x, s.y, 1.5, '#ffd76a', .5); for (const s of R.saws) spot(s.x, s.y, 1.9, '#ffe0a0', .5); for (const q of R.guns) if (q.on > .1) spot(R.x + Math.cos(q.a) * (q.id === 'flame' ? 2.2 : .9), R.y + Math.sin(q.a) * (q.id === 'flame' ? 2.2 : .9), q.id === 'flame' ? 4 : 2.6, q.D.c, .6 * q.on); for (const e of R.en) if (e.gn || e.gold || e.rar || e.burn > 0) spot(e.x, e.y, e.gold ? 3.4 : 2.2, e.gold ? '#ffd23a' : e.gn ? '#ff5a4a' : e.rar ? '#ff9cff' : '#ff8a2a', .6); if (R.nk) spot(R.nk.x, R.nk.y, 2.6, '#ff5a3a', .6);
  if (R.den) spot(R.den.e.x, R.den.e.y, 8, '#b8ff8a', .45); else for (const e of R.near) if (e.k === 'den' && !e.gone) spot(e.x, e.y, 6, '#b8ff8a', .4);
}
export function brightHunt(V, g, R) {
  if (!R.tu) return; const t = V.t; g.lineCap = 'round';
  for (const s of R.bl) { if (s.k === 'harp') continue; if (s.k === 'ball') { spr(g, '#ff8a2a', s.x, s.y, 1.1, .8); continue; } const v = hyp(s.vx, s.vy) || 1, l = s.k === 'rivet' ? 20 : 26, X = s.x * U, Y = s.y * U; g.globalAlpha = .5; g.strokeStyle = s.k === 'rivet' ? '#ff9a2e' : '#5ad8ff'; g.lineWidth = 8; g.beginPath(); g.moveTo(X - s.vx / v * l, Y - s.vy / v * l); g.lineTo(X, Y); g.stroke(); g.globalAlpha = 1; g.strokeStyle = '#fffbe0'; g.lineWidth = 3.4; g.stroke(); }
  for (const T of R.tu) {
    if (T.k === 'glue') spr(g, '#7aff5a', T.x + T.nx, T.y + T.ny, T.D.r * (T.lv > 3 ? 1.35 : 1), .13 + .03 * Math.sin(t * 3)); if (T.bag > 1) spr(g, '#ffd23a', T.bx ?? T.x, T.by ?? T.y, .9, .30 + .12 * Math.sin(t * 4 + T.x)); if (T.k === 'ball') spr(g, '#ff7a1f', T.x + T.nx * .45, T.y + T.ny * .45, .4 + T.ch * .5, .25 + T.ch * .5);
    if (T.k === 'lure') for (let i = 0; i < 2; i++) { const q = (t * .45 + i * .5) % 1; g.globalAlpha = (1 - q) * .4; g.strokeStyle = '#ff8ae0'; g.lineWidth = 5; g.beginPath(); g.arc((T.x + T.nx * .7) * U, (T.y + T.ny * .7) * U, q * 4.5 * U, 0, TAU); g.stroke(); }
    if (T.mate && R.tu.indexOf(T) < R.tu.indexOf(T.mate)) { const m = T.mate, x = (T.x + T.nx * .82) * U, y = (T.y + T.ny * .82) * U, X = (m.x + m.nx * .82) * U, Y = (m.y + m.ny * .82) * U, L = hyp(X - x, Y - y), n = Math.max(3, L / 26 | 0), hot = T.live > 0; g.beginPath(); for (let i = 0; i <= n; i++) { const q = i / n, j = i && i < n ? (hot ? 20 : 8) : 0, xx = x + (X - x) * q + (Math.random() - .5) * j, yy = y + (Y - y) * q + (Math.random() - .5) * j; i ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.strokeStyle = '#5ad8ff'; g.globalAlpha = hot ? .6 : .22; g.lineWidth = hot ? 13 : 5; g.stroke(); g.strokeStyle = '#f0fdff'; g.globalAlpha = hot ? 1 : .45; g.lineWidth = hot ? 4 : 1.8; g.stroke(); }
  }
  for (const s of R.saws) spr(g, '#ffd76a', s.x, s.y, .7, .4); for (const e of R.en) { if (e.gold) spr(g, '#ffd23a', e.x, e.y, 1.5 + Math.sin(t * 7) * .15, .6); else if (e.rar) spr(g, '#ff8af0', e.x, e.y, e.r * 2.1, .42 + Math.sin(t * 5) * .1); if (e.burn > 0) { spr(g, '#ff8a2a', e.x + Math.sin(t * 17 + e.hx) * .1, e.y - e.r * .5, e.r * 1.2, .6); } if (e.zz > .1) spr(g, '#8ff4ff', e.x + Math.sin(t * 30) * .1, e.y, e.r * 1.4, .4); }
  for (const s of R.sh) if (s.k === 'goo') spr(g, '#c8ff5a', s.x, s.y, .7, .5);
  // трос под зубами: красный, дрожит
  for (const e of R.en) if (e.gn && e.q) { const s0 = Math.max(0, e.q[1] - 2.2), L = R.ropeL || R.rope.len(), s1 = Math.min(L, e.q[1] + 2.2); g.beginPath(); for (let s = s0, i = 0; s <= s1; s += .3, i++) { const p = R.rope.at(s), j = Math.sin(t * 50 + i * 2.1) * 4 * (.4 + e.gn), X = p[0] * U + j, Y = p[1] * U + j * .4; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.globalAlpha = .35 + .3 * Math.sin(t * 14); g.strokeStyle = '#ff2a1a'; g.lineWidth = 15; g.stroke(); g.globalAlpha = .9; g.strokeStyle = '#ff8a6a'; g.lineWidth = 3.5; g.stroke(); }
  if (R.nk) spr(g, '#ff4a2a', R.nk.x, R.nk.y, 1.1 + Math.sin(t * 9) * .15, .6); if (R.den) spr(g, '#a8ff6a', R.den.e.x, R.den.e.y, 4.2, .12); g.globalAlpha = 1;
}

// ---------------------------------------------------------------- метки поверх мира (экранные координаты)
// надпись рисуется один раз на холст из пула и потом кладётся картинкой
const pool = [], lbl = new Map(); let pi = 0;
const label = (g, s, x, y, z, c = '#fff', o = '#1a0e0a') => {
  const zz = Math.round(z / 4) * 4 || 4, key = s + c + zz; let q = lbl.get(key);
  if (!q) { q = pool[pi] ||= { e: document.createElement('canvas') }; pi = (pi + 1) % 40; if (q.key) lbl.delete(q.key); q.key = key; lbl.set(key, q); const e = q.e, h = e.getContext('2d'), F = `900 ${zz * 2}px "Golos Text",sans-serif`; h.font = F; const w = Math.ceil(h.measureText(s).width + zz * 1.4); e.width = w; e.height = Math.ceil(zz * 3.4); h.font = F; h.textAlign = 'center'; h.textBaseline = 'alphabetic'; h.lineJoin = 'round'; h.lineWidth = zz * .54; h.strokeStyle = o; h.strokeText(s, w / 2, zz * 2.4); h.fillStyle = c; h.fillText(s, w / 2, zz * 2.4); }
  const k = z / zz / 2; g.drawImage(q.e, x - q.e.width * k / 2, y - zz * 2.4 * k, q.e.width * k, q.e.height * k); };
export function huntMarks(G, g, w, h, R, nf) {
  const V = G.V, A = G.A.arms, t = G.t, z = V.cam.z * U; if (!A || !R.tu) return; R.vb = V.b; const X = V.sx(R.x), Y = V.sy(R.y);
  for (const T of R.tu) if (T.bag > 1 && T.bx) { const x = V.sx(T.bx), y = V.sy(T.by); if (x > -20 && x < w + 20 && y > 0 && y < h) digits(g, nf(T.bag), x, y + z * .52, 14, '#ffd84a'); } gains(G, g, nf);
  let worst = null; for (const e of R.en) if (e.gn && e.q) {
    const x = V.sx(e.x), y = V.sy(e.y); if (!worst || e.gn > worst.gn) worst = e; if (x < 0 || x > w || y < 0 || y > h) continue; g.lineCap = 'round'; g.globalAlpha = .8; g.strokeStyle = '#1a0a06'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, z * .74, 0, TAU); g.stroke(); g.globalAlpha = 1; g.strokeStyle = e.gn > .6 && (t * 8 & 1) ? '#fff' : '#ff4b3e'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, z * .74, -Math.PI / 2, -Math.PI / 2 + TAU * e.gn); g.stroke();
  }
  if (worst && R.mode === 'dig') { G.point(g, w, h, V.sx(worst.q[2]), V.sy(worst.q[3]), 'arms:cut', hyp(worst.x - R.x, worst.y - R.y), 0, worst.gn); if ((G.crk = (G.crk || 0) - 1) <= 0) { G.crk = lerp(44, 16, worst.gn) | 0; snd.play('creak', { x: clamp((worst.x - R.x) / 9, -1, 1), g: .5 + worst.gn * .6, p: 1 + worst.gn * .5, gap: 90 }); } }
  if (R.nk) { const x = V.sx(R.nk.x), y = V.sy(R.nk.y); if (x > 0 && x < w && y > 0 && y < h) A.draw(g, 'cut', 0, x, y - z * .9 + Math.sin(t * 5) * 3, .7, .7); if (!worst && R.mode === 'dig') G.point(g, w, h, x, y, 'arms:cut', hyp(R.nk.x - R.x, R.nk.y - R.y)); }
  // золотая тварь, гнездо, те, кто крадётся с краю
  for (const e of R.en) if (e.gold) { G.point(g, w, h, V.sx(e.x), V.sy(e.y), 'arms:goldi', hyp(e.x - R.x, e.y - R.y)); const x = V.sx(e.x), y = V.sy(e.y); if (x > 0 && x < w && y > 0 && y < h) label(g, Math.ceil(e.lf ?? 26) + ' с', x, y - z * e.r - 12, 15, '#ffd84a'); }
  const N = R.den, D = N ? N.e : R.near.find(e => e.k === 'den' && !e.gone); if (D && !(R.G && !R.G.dead)) { const x = V.sx(D.x), y = V.sy(D.y), lv = D.lv; if (!N?.on) { G.point(g, w, h, x, y, 'arms:nest', hyp(D.x - R.x, D.y - R.y)); if (x > 0 && x < w && y > 0 && y < h) { for (let i = 0; i < 3; i++) A.draw(g, 'nest', 0, x + (i - 1) * 34, y - z * .4 + Math.sin(t * 3 + i) * 3, .56, .56, 0, i < lv ? 1 : .22); label(g, ['Гнездо', 'Большое гнездо', 'Логово матки'][lv - 1], x, y + z * .3, 16, '#d8ff9a'); } } }
  let n = R.mode === 'dig' ? 0 : 9; for (const e of R.en) { if (n > 2 || e.calm || e.D.st || e.gn || e.gold || e.D.b === 'ant' || e.D.b === 'snatch' && !e.stole || hyp(e.x - R.x, e.y - R.y) > 13 || seen(R, e.x, e.y, -.2)) continue; const ex = R.x - e.x, ey = R.y - e.y, ed = hyp(ex, ey) || 1; if (e.D.b === 'weave' || !e.D.dmg || (e.vx * ex + e.vy * ey) / ed < .9 && !e.st) continue; if (dot(G, g, w, h, V.sx(e.x), V.sy(e.y))) n++; }
  // серия
  if (R.hs > 1 && R.hT > 0) { const k = streakK(R), y = Y + z * 1.12 + 22, pop = 1 + Math.max(0, R.hT - 3.75) * 1.2; label(g, `Серия ${R.hs}  ×${k.toFixed(1).replace('.', ',')}`, X, y, 16 * pop, k >= 2.45 ? '#ff9ad0' : '#ffd84a'); g.globalAlpha = .8; g.fillStyle = '#1a0a06'; g.fillRect(X - 32, y + 5, 64, 5); g.fillStyle = '#ffb43a'; g.fillRect(X - 31, y + 6, 62 * R.hT / 4, 3); g.globalAlpha = 1; }
  if (R.tow.length && R.mode === 'dig') label(g, `На крюке ${R.tow.length}`, X, Y + z * 1.12 + 46, 13, '#cfe4ff');
}
// красный клин у края: тварь подбирается, но ещё не видна
function dot(G, g, w, h, x, y) { const sf = G.api.safe, m = 16, cx = w / 2, cy = h / 2, a = Math.atan2(y - cy, x - cx), k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), (cy - m - Math.max(sf.top, sf.bottom)) / Math.abs(Math.sin(a) || 1e-6)); if (x > 0 && x < w && y > 0 && y < h) return 0; const X = cx + Math.cos(a) * k, Y = cy + Math.sin(a) * k, p = 1 + Math.sin(G.t * 10) * .14; g.save(); g.translate(X, Y); g.rotate(a); g.scale(p, p); g.beginPath(); g.moveTo(13, 0); g.lineTo(-8, -12); g.lineTo(-3, 0); g.lineTo(-8, 12); g.closePath(); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = '#2a0808'; g.stroke(); g.fillStyle = '#ff5a4a'; g.fill(); g.restore(); return 1; }

// подписи «+N» за частые убийства складываются в одну: видно сумму, а не кашу из чисел
// цифры заранее нарисованы картинками (по одной на цвет): обводка текста каждый кадр съедала половину кадра
const GC = '0123456789+,-кмлнтрд×', GS = 40, GW = 40, gsh = new Map(); let gw = null;
const sheet = c => { let q = gsh.get(c); if (q) return q; q = document.createElement('canvas'); q.width = GC.length * GW; q.height = 56; const g = q.getContext('2d'); g.font = `900 ${GS}px "Golos Text",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = GS * .24; g.strokeStyle = '#140a1e'; gw ||= [...GC].map(k => g.measureText(k).width); [...GC].forEach((k, i) => g.strokeText(k, (i + .5) * GW, 28)); g.fillStyle = c; [...GC].forEach((k, i) => g.fillText(k, (i + .5) * GW, 28)); gsh.set(c, q); return q; };
export function digits(g, s, x, y, z, c, a = 1) { const q = sheet(c), k = z / GS, ix = [...s].map(v => GC.indexOf(v)); let w = 0; for (const i of ix) w += i < 0 ? 10 : gw[i]; let X = x - w * k / 2; g.globalAlpha = a; for (const i of ix) { const l = i < 0 ? 10 : gw[i]; if (i >= 0) g.drawImage(q, i * GW, 0, GW, 56, X + (l - GW) / 2 * k, y - 28 * k, GW * k, 56 * k); X += l * k; } g.globalAlpha = 1; }
export function gain(G, x, y, v, c, z) { const L = G.gn ||= []; for (let i = L.length - 1; i >= 0; i--) { const o = L[i]; if (o.c === c && o.t < .45 && hyp(o.x - x, o.y - y) < 2.7) { o.v += v; o.s = ''; o.t = Math.min(o.t, .1); o.z = Math.min(34, o.z + 1); return; } } if (L.length > 14) L.shift(); L.push({ x, y, v, c, z, t: 0, s: '' }); }
function gains(G, g, nf) { const L = G.gn, V = G.V, dt = Math.min(.05, G.t - (G.gnT ?? G.t)); G.gnT = G.t; if (L) for (let i = L.length - 1; i >= 0; i--) { const o = L[i], k = (o.t += dt) / .85; if (k >= 1) { L.splice(i, 1); continue; } o.y -= dt * 1.5 * (1 - k); digits(g, o.s ||= '+' + nf(o.v), V.sx(o.x), V.sy(o.y), o.z * (k < .18 ? lerp(1.5, 1, k / .18) : 1), o.c, k > .6 ? (1 - k) / .4 : 1); } }
// молний одновременно не больше девяти: дальше глаз их не различает, а кадр проседает
const bolt = (B, ...a) => { if (B.bolts.length < 9) B.bolt(...a); };
// монеты летят в счётчик
export function flyCoins(G, wx, wy, v) { const V = G.V, x = V.sx(wx), y = V.sy(wy), L = G.fl ||= []; if (x < -40 || y < -40 || x > V.w + 40 || y > V.h + 40) return; const n = Math.min(4, 1 + Math.round(Math.log2(1 + v / (G.R.unit * 1.2)))); if (L.length > 16 && v < G.R.unit * 4) return; for (let i = 0; i < n && L.length < 26; i++) L.push({ x, y, vx: (Math.random() - .5) * 420, vy: -110 - Math.random() * 260, t: -i * .05, l: .55 + Math.random() * .2 }); }
export function drawCoins(G, g, w, h, dt) { const L = G.fl; if (!L?.length) return; const X = w - G.api.safe.right - 28, Y = G.api.safe.top + 28; for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; c.t += dt; if (c.t < 0) continue; const k = clamp(c.t / c.l), q = k * k * k; if (k >= 1) { L.splice(i, 1); snd.play('coin', { gap: 45 }); G.ui.bump?.(); continue; } const x = lerp(c.x + c.vx * k * .5, X, q), y = lerp(c.y + c.vy * k * .5, Y, q); G.A.ui.draw(g, 'c_coin', 0, x, y, .34 * (1 + (1 - k) * .3) * Math.max(.25, Math.abs(Math.cos(c.t * 11))), .34 * (1 + (1 - k) * .3)); } }

// огонь огнемёта рисуют частицы
export function flames(G, R, dt) { for (const q of R.guns) if (q.fire && R.mode === 'dig') { const B = G.V.fxB, blue = q.lv > 5, r = q.D.r * (blue ? 1.45 : 1); for (let i = 0; i < 2; i++) { const a = q.a + (Math.random() - .5) * .55, v = r * U * (2.1 + Math.random() * .7); B.add({ x: R.x * U + Math.cos(q.a) * 34, y: R.y * U + Math.sin(q.a) * 34, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: 1.2, r: 7, r2: 26 + Math.random() * 14, life: .30 + Math.random() * .12, k: 'glow', c: blue ? (i ? '#4ab8ff' : '#c8f0ff') : i ? '#ff6a1a' : '#ffc04a', add: true, a: .75 }); } snd.play('flame', { gap: 110 }); } }

// ---------------------------------------------------------------- события
export function huntEvent(G, R, e, x, y, nf) {
  const { V, api, ui } = G, A = V.fxA, B = V.fxB, at = G.A.arms, px = clamp(((e.x ?? R.x) - R.x) / 9, -1, 1), vis = seen(R, e.x ?? R.x, e.y ?? R.y, -1), big = (s, sub, c, z = 24) => { B.text(x, y - 42, s, c, z, { life: 1.4, vy: -34 }); if (sub) B.text(x, y - 18, sub, '#fff', 14, { life: 1.4, vy: -34 }); };
  switch (e.t) {
    case 'kill': {
      const c = { grub: '#f2d7a0', ant: '#d8452f', mite: '#b23ad0', worm: '#e8875a', beetle: '#3a9a6a', queen: '#ff9a5a', egg: '#c8ff9a' }[e.f] || '#c08cf0', l = e.r > .6 || e.gold || e.f === 'queen'; if (!vis) return true; snd.play('squish', { x: px, p: 1.3 - e.r * .6 }); api.shake(l ? 9 : 2.5); if (l) { api.hitstop(55); api.haptic('medium'); }
      B.burst(x, y, l ? 16 : 6, { speed: l ? 300 : 210, color: [c, '#ffffff'], kind: 'glow', size: l ? 6 : 4, life: .5, gravity: 420 }); if (at) A.debris(at, 'chit', x, y, l ? 9 : A.p.length > 40 ? 1 : 4, { speed: 260, scale: l ? 1.1 : .75, spread: TAU, life: A.p.length > 40 ? .6 : .9 }); B.add({ x, y, r: 20 + e.r * 40, r2: 4, life: .22, k: 'glow', c, add: true });
      if (e.gold) { api.slow(.3, 700); api.flash('#ffd23a', .4); api.sfx('win'); B.ring(x, y, 190, '#ffd23a', .8, 14); ui.hint('Золотая тварь!', '+' + nf(e.v), 3200); } gain(G, e.x, e.y - .4, e.v, e.T ? '#8ff4ff' : e.by === 'ram' ? '#ffe9b0' : e.rar ? '#ff9cff' : '#ffd84a', 15 + Math.min(12, e.n * .8) + (l ? 6 : 0)); if (!e.T) flyCoins(G, e.x, e.y, e.v); else B.burst(x, y, 3, { speed: 90, color: '#ffd23a', kind: 'spark', size: 3, life: .4 }); if (e.tow) B.text(x, y - 40, 'На крюк, втрое', '#cfe4ff', 15); if (e.n === 5 || e.n === 10 || e.n === 16) { api.sfx('gem', { pitch: 1 + e.n * .03 }); } return true;
    }
    case 'gun': snd.play(e.k === 'rivet' ? 'rivet' : e.k === 'harp' ? 'harp' : 'sawgo', { x: px, gap: 50 }); B.add({ x, y, r: e.k === 'rivet' ? 11 : 17, r2: 2, life: .07, k: 'glow', c: '#ffe0a0', add: true }); if (e.k === 'harp') api.shake(3); return true;
    case 'tshot': if (vis) { snd.play('rivet', { x: px, p: .8, g: .6, gap: 60 }); B.add({ x, y, r: 12, r2: 2, life: .07, k: 'glow', c: '#9fe8ff', add: true }); } return true;
    case 'bhit': if (vis) B.burst(x, y, e.k === 'harp' ? 6 : 2, { speed: 190, color: ['#fff', '#ffd76a'], kind: 'spark', size: 2.4, life: .18 }); return true;
    case 'rico': if (vis) { B.burst(x, y, 2, { speed: 150, color: '#ffd76a', kind: 'spark', size: 2, life: .16 }); snd.play('rico', { x: px, gap: 90 }); } return true;
    case 'pock': if (vis) B.burst(x, y, 2, { speed: 90, color: '#ffd76a', kind: 'spark', size: 2, life: .14 }); return true;
    case 'ding': if (vis) { snd.play('rico', { x: px, p: .7, gap: 120 }); B.burst(x, y, 5, { speed: 230, color: '#fff', kind: 'spark', size: 2.6, life: .22 }); if (e.sh && !G.S.seen.h_shell) { G.S.seen.h_shell = 1; ui.hint('Панцирь держит', 'Бей снизу или оглуши', 3400); } } return true;
    case 'arc': { const p = e.p; for (let i = 0; i + 3 < p.length; i += 2) bolt(B, p[i] * U, p[i + 1] * U, p[i + 2] * U, p[i + 3] * U, '#8ff4ff', .2, 5); if (vis) { snd.play('arc', { x: px, gap: 70 }); api.shake(2); } return true; }
    case 'hush': snd.play('gong', { p: e.big ? .7 : 1, gap: 60 }); B.ring(x, y, e.r * U, e.big ? '#ff9ad0' : '#e8a8c8', e.big ? .5 : .32, e.big ? 16 : 7); if (e.big) api.shake(9); return true;
    case 'sawhit': if (vis) { B.burst(x, y, 6, { speed: 280, color: ['#ffd76a', '#fff'], kind: 'spark', size: 3, life: .25 }); snd.play('saw', { x: px, gap: 90 }); } return true;
    case 'pop': if (vis) { B.add({ x, y, r: e.r * 26, r2: 6, life: .24, k: 'glow', c: '#ffa04a', add: true }); B.ring(x, y, e.r * U, '#ffd08a', .26, 7); if (e.big) { snd.play('fwoosh', { x: px }); api.shake(6); B.burst(x, y, 16, { speed: 260, color: ['#ff8a2a', '#ffd23a'], kind: 'glow', size: 6, life: .5 }); } } return true;
    case 'glob': if (vis) { snd.play('squish', { x: px, p: .7, gap: 200 }); for (let i = 0; i < 4; i++) B.add({ x, y, vx: (e.X * U - x) * 3.2 + (Math.random() - .5) * 60, vy: (e.Y * U - y) * 3.2 + (Math.random() - .5) * 60, r: 6, r2: 4, life: .3, c: '#a8ff6a', k: 'dot' }); } return true;
    case 'ballgo': if (vis) snd.play('fwoosh', { x: px, p: 1.4 }); return true;
    case 'bigball': B.ring(x, y, e.r * U, '#ff8a2a', .6, 22); B.add({ x, y, r: 150, r2: 20, life: .5, k: 'glow', c: '#ff8a2a', add: true }); if (vis) { snd.play('fwoosh', { x: px, p: .7 }); api.shake(8); } return true;
    case 'suck': if (vis) { A.add({ x, y, vx: (e.X * U - x) * 2.6, vy: (e.Y * U - y) * 2.6, r: .55, r2: .2, life: .36, k: 'spr', at: e.o !== undefined ? G.A.main : at, n: e.o !== undefined ? 'ore' + e.o.toString(16) : 'chit', f: 0, rot: 0, c: '#fff' }); } return true;
    case 'tput': api.sfx('build'); api.haptic('medium'); B.ring(x, y, e.r * U, TI[e.k].c, .7, 8); B.burst(x, y, 12, { speed: 190, color: ['#ffd76a', '#fff'], kind: 'spark', size: 3, life: .35 }); if (!e.syn) B.text(x, y - 40, TI[e.k].name, TI[e.k].c, 17, { life: 1 }); return true;
    case 'tback': api.sfx('click'); B.text(x, y - 30, 'Забрал', '#fff', 15); return true;
    case 'tnone': if (G.t - (G.tnT ?? -9) < 1) return true; G.tnT = G.t; api.sfx('clang', { pitch: .8, gap: 300 }); B.text(R.x * U, R.y * U - 50, 'Все турели стоят', '#fff', 16, { life: 1.1 }); return true;
    case 'bag': snd.play('bag', { n: e.n || 0, gap: 0 }); api.haptic('light'); B.ring(x, y, 70, '#ffd23a', .35, 8); B.burst(x, y, 14, { speed: 280, color: ['#ffd23a', '#fff'], kind: 'spark', size: 4, life: .5, gravity: 500 }); B.text(x, y - 26, '+' + nf(e.v), '#ffd84a', 24, { life: 1.1 }); flyCoins(G, e.x, e.y, e.v * 2); return true;
    case 'syn': G.S.seen['sy_' + e.n] = 1; if (vis) { snd.play('bag', { n: 3, gap: 0 }); big(e.n, e.s, '#8ff4ff'); B.ring(x, y, 90, '#8ff4ff', .5, 8); } return true;
    case 'gnaw': if (!G.S.seen.h_gnaw) { G.S.seen.h_gnaw = 1; ui.hint('Трос грызут!', 'Стрелка покажет где', 3600); } api.sfx('warn', { gap: 900 }); return true;
    case 'snap': snd.play('whip', { gap: 0 }); snd.play('twang', { gap: 0, n: -17 }); api.shake(9); ui.hint('Трос перегрызен', 'Вернись к обрыву, иначе рывок слабее', 3800); if (vis) B.burst(x, y, 20, { speed: 280, color: ['#ffb04a', '#fff'], kind: 'spark', size: 4, life: .5 }); return true;
    case 'mend': api.sfx('build'); snd.play('twang', { gap: 0, n: 4 }); B.ring(x, y, 80, '#ffd76a', .5, 9); B.text(x, y - 34, 'Трос срощен', '#ffd84a', 19, { life: 1.2 }); return true;
    case 'lost': if (e.v) B.text(R.x * U, R.y * U - 52, 'Унесли ' + nf(e.v), '#ff8a6a', 15, { life: 1 }); return true;
    case 'wake': if (vis) { api.sfx('warn', { gap: 400, pitch: 1.4 }); B.text(x, y - 28, '!', '#ff5a4a', 28, { life: .5, vy: -20 }); } return true;
    case 'weave': if (vis) { snd.play('creak', { p: 2, x: px }); B.ring(x, y, 54, '#fff', .5, 4); } return true;
    case 'web': if (vis) snd.play('twang', { n: 14, x: px, gap: 200 }); return true;
    case 'webcut': case 'webburn': snd.play('whip', { x: px, gap: 80 }); B.burst(x, y, 14, { speed: 190, color: e.t === 'webburn' ? ['#ff8a2a', '#ffd23a'] : '#fff', kind: 'spark', size: 3, life: .4 }); return true;
    case 'hatch': if (vis) { snd.play('squish', { x: px, p: 1.5 }); B.burst(x, y, 12, { speed: 200, color: ['#c8ff9a', '#ffffff'], kind: 'glow', size: 5, life: .45 }); } return true;
    case 'moledig': if (vis) { snd.play('crunch', { p: .8, x: px, gap: 110 }); A.burst(x, y, 4, { speed: 110, color: '#b89a80', kind: 'smoke', size: 9, life: .5 }); } return true;
    case 'gold': api.sfx('gem'); api.slow(.4, 450); ui.hint('Золотая тварь! Догоняй', 'Стоит целого трюма', 3600); B.ring(x, y, 120, '#ffd23a', .7, 10); return true;
    case 'goldgone': ui.hint('Ушла', 'Золотая зарылась в породу', 2000); return true;
    case 'denon': api.sfx('warn', { pitch: .6 }); snd.play('rumble', { gap: 0 }); api.shake(8); return true;
    case 'denwin': api.sfx('win'); api.slow(.3, 700); api.flash('#d8ff9a', .35); api.shake(14); for (let i = 0; i < 3; i++) B.ring(x, y, 120 + i * 80, ['#ffd23a', '#d8ff9a', '#fff'][i], .6 + i * .15, 12); B.text(x, y - 30, '+' + nf(e.v), '#ffd84a', 34, { life: 1.6 }); for (let i = 0; i < 3; i++) flyCoins(G, e.x + (i - 1) * .6, e.y, e.v); ui.hint('Гнездо очищено', e.part ? 'Внутри деталь для оружия' : 'Богатая добыча', 3000); return true;
    case 'invade': snd.play('rumble', { gap: 0 }); api.sfx('warn', { pitch: .5 }); api.music('boss'); api.shake(12); G.iv = 1; return true;
    case 'ivwin': api.music('deep'); G.iv = 0; api.sfx('win'); api.flash('#ffd23a', .3); B.text(R.x * U, R.y * U - 60, '+' + nf(e.v), '#ffd84a', 34, { life: 1.6 }); for (let i = 0; i < 3; i++) flyCoins(G, R.x + (i - 1) * .7, R.y, e.v); ui.hint('Отбились', `Тварей: ${e.k}, награда +${nf(e.v)}`, 3200); return true;
    // рывок
    case 'tget': api.shake(6); api.haptic('medium'); if (at) A.add({ x, y, vx: -R.vx * 6 + (Math.random() - .5) * 160, vy: -R.vy * 4, r: 1, r2: .5, life: .5, k: 'spr', at, n: 'ti_' + e.k, f: 0, rot: 0, vr: 8, c: '#fff' }); B.ring(x, y, 60 + e.n * 14, '#8ff4ff', .35, 8); if (e.v) for (let i = 0; i < Math.min(5, e.n); i++) B.burst(x, y, 7, { speed: 260 + i * 70, color: ['#ffd23a', '#ff7ac8', '#8ff4ff', '#fff', '#c8ff5a'][i], kind: 'spark', size: 4, life: .6, gravity: 300 }); if (e.n > 1) { B.text(R.x * U, R.y * U - 58, `Каскад ${e.n}`, '#8ff4ff', 20 + e.n * 3, { life: 1 }); snd.play('bag', { n: e.n * 2, gap: 0 }); } return true;
    case 'hook': api.sfx('power'); snd.play('go', { gap: 0 }); api.shake(12); api.flash('#ffe0a0', .2); ui.hint('Сцепка!', 'Полный ход', 1300); B.ring(R.x * U, R.y * U, 130, '#ffd76a', .4, 12); return true;
    case 'leak': snd.play('coin', { p: .6, gap: 100 }); for (let i = 0; i < 3; i++) A.add({ x: R.x * U, y: R.y * U, vx: (Math.random() - .5) * 200, vy: 60, g: 900, r: .4, r2: .3, life: .8, k: 'spr', at: G.A.ui, n: 'c_coin', f: 0, rot: 0, vr: 7, c: '#fff' }); return true;
    case 'thump': api.shake(7); snd.play('squish', { p: .6 }); return true;
  } return false;
}
