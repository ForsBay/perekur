// Бойцы из слепленных в Blender деталей (parts.bin, собирает dev/stick_parts.py). Скелет тот же, что в body.js; плечи, локти и бёдра расставляются здесь
import { P, W, HEAD, NECK, HIP, ELL, HAL, ELR, HAR, KNL, FTL, KNR, FTR, fx, fz, TW } from './body.js';
import { rgba } from './gl.js';
const { sin, cos, max, min, hypot, sqrt, abs } = Math, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
/* ---------- краски: 16 мест на набор. Второе число: 0 ткань, .3-.9 металл, 1 светится ---------- */
const row = o => ['skin', 'skin2', 'main', 'main2', 'steel', 'dsteel', 'gold', 'leath', 'wood', 'glow', 'bone', 'ink', 'hair', 'cloth', 'rope', 'eye'].flatMap(k => { const [h, m = 0] = [].concat(o[k]), v = parseInt(h.slice(1), 16); return [(v >> 16 & 255) / 255, (v >> 8 & 255) / 255, (v & 255) / 255, m]; });
const A = { skin: '#eab48c', skin2: '#8a6a58', main: '#2f74f0', main2: '#1b3f96', steel: ['#aebbd0', .72], dsteel: ['#5e6c86', .6], gold: ['#f0ac30', .72], leath: '#7d5133', wood: '#8f6038', glow: ['#8fd0ff', 1], bone: '#f0e6cf', ink: '#1b1c28', hair: '#6a3f22', cloth: '#f2ead8', rope: '#c9a873', eye: '#ffffff' };
const B = { skin: '#7d8f5c', skin2: '#4a4238', main: '#e0382c', main2: '#7c1a1e', steel: ['#8d8598', .7], dsteel: ['#57505f', .62], gold: ['#e08a32', .72], leath: '#4f3226', wood: '#5f3d29', glow: ['#ff7a30', 1], bone: '#e6d8b8', ink: ['#2a2530', .42], hair: '#27202a', cloth: '#c9b89a', rope: '#8f7350', eye: '#ffe9a0' };
const g1 = ['#f5b02e', .78], GOLDEN = Object.fromEntries(Object.keys(A).map(k => [k, g1])), oak = { ...B, skin: '#6a4c34', skin2: '#46331f', main: '#5f9a3a', main2: '#3f6b28', leath: '#4b3522', wood: '#5a4028', hair: '#6fae42', bone: '#c9a878', glow: ['#ffb02a', 1], steel: ['#8a6a44', .1], dsteel: '#5f452c', gold: '#8ab648', cloth: '#7ab648' }, ice = { ...B, skin: ['#a9c8ea', .34], skin2: ['#7fa4d2', .34], main: '#dfeaf8', main2: '#9ab8dc', leath: '#5d7390', wood: ['#a8cdf0', .6], hair: '#f2f7ff', bone: ['#e8f4ff', .6], glow: ['#5ad0ff', 1], steel: ['#e8f4ff', .74], dsteel: ['#8fb2dc', .6], gold: ['#bfe2ff', .7], cloth: '#e8eef8' };
export const PAL = new Float32Array([A, B, { ...A, steel: ['#f7b32e', .8], dsteel: ['#6d7ba0', .7], gold: ['#fff0c0', .76], main: '#1f58e0' }, { ...B, ink: ['#4a1a20', .66], dsteel: ['#8a4a3a', .7], steel: ['#e0702e', .76], gold: ['#ffc040', .76] }, { ...GOLDEN, ink: ['#b9862a', .7], main2: ['#e0a53a', .74], leath: ['#c8912e', .72] },
  { ...A, skin: '#9a6338', skin2: '#7a4a2a', hair: '#3b2418', ink: '#241a1a' }, { ...B, skin: '#4a3a48', skin2: '#2f2530', hair: '#171019', ink: ['#15101a', .3] }, oak, ice].flatMap(row));
/* ---------- постановка детали: y вдоль кости, x подсказка «влево» ---------- */
let g, L = 0, pal = 0, F = 0, tint = 1;
function put(n, ox, oy, oz, yx, yy, yz, xx, xy, xz, sx, sy, sz) {
  let zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx, l = zx * zx + zy * zy + zz * zz;
  if (l < .05) { const k = fx * yx + fz * yz; zx = fx - yx * k; zy = -yy * k; zz = fz - yz * k; l = zx * zx + zy * zy + zz * zz; if (l < .01) { zx = yy; zy = -yx; zz = 0; l = zx * zx + zy * zy || 1; } }
  l = 1 / sqrt(l); zx *= l; zy *= l; zz *= l; xx = yy * zz - yz * zy; xy = yz * zx - yx * zz; xz = yx * zy - yy * zx;
  g.part(n, L, pal, F, tint, xx * sx, xy * sx, xz * sx, yx * sy, yy * sy, yz * sy, zx * sz, zy * sz, zz * sz, ox, oy, oz);
}
// деталь между двумя точками: длина тянется, толщина остаётся
function bone(n, a, b, s, lx, lz) { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], d = hypot(x, y, z) || 1e-4; put(n, a[0], a[1], a[2], x / d, y / d, z / d, lx, 0, lz, s, d, s); }
const p = (i, o) => { o[0] = P[i * 3]; o[1] = P[i * 3 + 1]; o[2] = P[i * 3 + 2]; return o; }, hd = [0, 0, 0], nk = [0, 0, 0], hp = [0, 0, 0], sh = [0, 0, 0], el = [0, 0, 0], ha = [0, 0, 0], hj = [0, 0, 0], kn = [0, 0, 0], ft = [0, 0, 0];
// локоть от настоящего плеча: сгиб туда же, куда его согнула поза
function elbow(a, c, e, l) { let x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], d = hypot(x, y, z) || 1e-4; x /= d; y /= d; z /= d; const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2], h = sqrt(max(0, l * l - d * d / 4)); let u = e[0] - m[0], v = e[1] - m[1], w = e[2] - m[2], k = u * x + v * y + w * z; u -= x * k; v -= y * k; w -= z * k; k = hypot(u, v, w) || 1; e[0] = m[0] + u / k * h; e[1] = m[1] + v / k * h; e[2] = m[2] + w / k * h; }
const TI = [0, 1, 2, 2, 3];
/* боец целиком. k вид, tier ступень, w оружие. o.rag: упавшее тело без оружия; o.pal: чужая раскраска (статуя, колосс) */
export function body(G, u, s, t, f = 0, lod = 0, o = 0) {
  g = G; L = lod; F = f; const tm = u.team ? 1 : 0, N = tm ? 'B' : 'A', tier = u.tier || 0, k = u.k, big = k === 'giant', elite = tier > 3; pal = o.pal ?? (tm + (elite ? 2 : 0)); tint = .93 + ((u.id || 0) * 37 % 11) / 11 * .14;
  let q = TI[tier]; if (k === 'spear' || k === 'rider') q = max(1, q); const soft = k === 'miner' || k === 'archer' || k === 'bomber' || k === 'mage', hv = soft ? (tier > 2 ? 1 : 0) : q;
  p(HEAD, hd); p(NECK, nk); p(HIP, hp); const tw = o.rag ? 0 : TW * .6, c1 = cos(tw), s1 = sin(tw), rx = -fz, rz = fx, lx = -rx * c1 + fx * s1, lz = -rz * c1 + fz * s1, hx = -rx, hz = -rz;   // lx: влево от груди, hx: от таза
  let ux = nk[0] - hp[0], uy = nk[1] - hp[1], uz = nk[2] - hp[2], d = hypot(ux, uy, uz) || 1; ux /= d; uy /= d; uz /= d; const far = lod > 1;
  // корпус
  put(big ? 'gt' : k === 'mage' ? 'tA0' : 't' + N + hv, hp[0], hp[1], hp[2], ux, uy, uz, lx, 0, lz, s * 1.05, d * 2, s * 1.05);
  const dn = o.rag ? .9 : .35, vx = ux * dn, vy = uy * dn + 1 - dn, vz = uz * dn, vl = 1 / hypot(vx, vy, vz);
  if (big) put('gskirt', hp[0], hp[1], hp[2], vx * vl, vy * vl, vz * vl, hx, 0, hz, s, s, s); else if (k === 'mage') { const b = clamp((u.v || 0) / 5) * .3, l = hypot(b, 1); put('robe', hp[0], hp[1], hp[2], fx * b / l, 1 / l, fz * b / l, hx, 0, hz, s, s * min(1, (hp[1] - (u.y || 0)) / (.86 * s) || 1), s); put('mantle', nk[0], nk[1] - .03 * s, nk[2], ux, uy, uz, lx, 0, lz, s, s, s); } else put(hv > 1 && !tm ? 'tasset' : 'skirt', hp[0], hp[1], hp[2], vx * vl, vy * vl, vz * vl, hx, 0, hz, s, s, s);
  // голова чуть ниже и крупнее, чем у палочного скелета
  hd[0] -= ux * .04 * s; hd[1] -= uy * .04 * s; hd[2] -= uz * .04 * s;
  { let x = hd[0] - nk[0], y = hd[1] - nk[1], z = hd[2] - nk[2], l = hypot(x, y, z) || 1; x = x / l + ux * .2; y = y / l + uy * .2 + (o.rag ? 0 : .6); z = z / l + uz * .2; l = 1 / hypot(x, y, z); x *= l; y *= l; z *= l; const a = tw * .25, X = -rx * cos(a) + fx * sin(a), Z = -rz * cos(a) + fz * sin(a), h = (n, m = 1.1) => put(n, hd[0], hd[1], hd[2], x, y, z, X, 0, Z, s * m, s * m, s * m);
    if (big) { put('gh', hd[0] + fx * .03 * s, hd[1] - .05 * s, hd[2] + fz * .03 * s, x, y, z, X, 0, Z, s * .95, s * .95, s * .95); if (tier > 1 && !o.pal) put('h' + N + 1, hd[0] + fx * .02 * s, hd[1] - .02 * s, hd[2] + fz * .02 * s, x, y, z, X, 0, Z, s * .8, s * .8, s * .8); }
    else { const shut = !soft && q > 2; if (!shut) h('head' + N); if (!far && (k === 'mage' || k === 'bomber' || k === 'miner' && (u.id & 1)) && !tm) h('beard'); h(k === 'miner' ? 'mhelm' : k === 'bomber' ? 'gog' : k === 'mage' ? tm ? 'hood' : 'hat' : k === 'archer' ? tm ? 'hB0' : 'hood' : 'h' + N + q); } }
  // руки
  const w = (big ? .235 : .17) * s, dy = big ? -.02 : .035, hand = big || tm && hv < 2 ? 'handB' : hv > 1 ? 'hand1' : 'hand0', ua = big ? 'gua' : hv > 1 ? 'ua1' : tm ? 'ub0' : 'ua0', fa = big ? 'gfa' : hv > 1 ? tm ? 'fb1' : 'fa1' : hv && tm ? 'fb1' : 'fa0', D = W.d;
  for (const e of [1, -1]) {
    sh[0] = nk[0] + lx * w * e - ux * dy * s; sh[1] = nk[1] - uy * dy * s; sh[2] = nk[2] + lz * w * e - uz * dy * s; p(e > 0 ? ELL : ELR, el); p(e > 0 ? HAL : HAR, ha); elbow(sh, ha, el, .28 * s); bone(ua, sh, el, s * 1.1, lx, lz);
    let x = ha[0] - el[0], y = ha[1] - el[1], z = ha[2] - el[2], l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const e1 = [ha[0] - x * .035 * s, ha[1] - y * .035 * s, ha[2] - z * .035 * s]; bone(fa, el, e1, s * 1.1, lx, lz);
    { const m = s * (big ? 1.5 : 1.1), grip = (e < 0 || u.w === 'pick' || u.w === 'club') && u.w !== 'bow' && u.w !== 'bomb' && !o.rag; let a, b, c; if (grip) { a = D[0]; b = D[1]; c = D[2]; } else { a = lx * .2; b = 1; c = lz * .2; if (abs(y) > .8) { a = fx; b = 0; c = fz; } } const q = a * x + b * y + c * z; if (abs(q) > .97) { a = fx; b = .3; c = fz; } l = 1 / hypot(a, b, c); a *= l; b *= l; c *= l; if (!far) put(hand, ha[0], ha[1], ha[2], a, b, c, b * z - c * y, c * x - a * z, a * y - b * x, m, m, m); }
    if (big) { if (tier > 0 || tm) pad('gpaul', e, 1); } else if (!far && !soft && q > 0) pad('p' + N + (tier > 2 ? 1 : 0), e, tier > 3 ? 1.1 : 1); else if (k === 'archer' && e > 0 && !far) pad('p' + N + 0, e, .86);
  }
  function pad(n, e, m) { let x = lx * e * .92 + ux * .35, y = uy * .35, z = lz * e * .92 + uz * .35; const a = ux * .94 - lx * e * .3, b = uy * .94, c = uz * .94 - lz * e * .3, l = 1 / hypot(a, b, c); put(n, sh[0] + ux * .015 * s, sh[1] + uy * .015 * s, sh[2] + uz * .015 * s, a * l, b * l, c * l, x, y, z, s * m, s * m, s * m); }
  // ноги
  const wd = (big ? .12 : .078) * s, th = big ? 'gth' : hv > 1 ? 'th1' : 'th0', shn = big ? 'gsh' : hv > 0 && !soft ? 'sh1' : 'sh0', bt = big ? 'gft' : hv > 1 ? 'ft1' : 'ft0';
  for (const e of [1, -1]) {
    p(e > 0 ? KNL : KNR, kn); p(e > 0 ? FTL : FTR, ft); const ex = hx * e, ez = hz * e; hj[0] = hp[0] + ex * wd - ux * .02 * s; hj[1] = hp[1] - uy * .02 * s; hj[2] = hp[2] + ez * wd - uz * .02 * s; const a = [kn[0] + ex * .025 * s, kn[1], kn[2] + ez * .025 * s]; if (k !== 'mage' || o.rag) bone(th, hj, a, s * 1.08, hx, hz); bone(shn, a, ft, s * 1.08, hx, hz);
    let x = a[0] - ft[0], y = a[1] - ft[1], z = a[2] - ft[2], l = 1 / (hypot(x, y, z) || 1), gr = clamp((ft[1] - (u.y || 0) - .06 * s) / (.14 * s)); const m = o.rag ? .9 : .15 + .55 * gr; x = x * l * m; y = y * l * m + 1 - m; z = z * l * m; l = 1 / hypot(x, y, z); put(bt, ft[0], ft[1] + .002, ft[2], x * l, y * l, z * l, hx * .97 + fx * e * -.12, 0, hz * .97 + fz * e * -.12, s * 1.08, s * 1.08, s * 1.08);
  }
  // за спиной
  const bk = (n, r, h, b, m = 1, ty = 0) => { const X = nk[0] + lx * r * s + ux * h * s, Y = nk[1] + uy * h * s, Z = nk[2] + lz * r * s + uz * h * s, q = -b * s; let a = ux + lx * ty, v = uy, c = uz + lz * ty, l = 1 / hypot(a, v, c); const zx = uy * lz * -1, bx = fx * uy, bz = fz * uy, by = -(ux * fx + uz * fz); put(n, X + bx * q, Y + by * q, Z + bz * q, a * l, v * l, c * l, lx, 0, lz, s * m, s * m, s * m); };
  if (!far) { if (k === 'archer') bk('quiver', -.03, -.08, .17, 1, .35); if (k === 'miner' && !(u.carry > 0) && !o.rag) bk('pack', 0, -.14, .17); } if (u.carry > 0) bk('sack', 0, -.12, .25, 1.35);
  if (tier > 1 && !o.rag && !far && (k === 'sword' || k === 'spear' || k === 'rider' || big && tier > 2)) cloak(u, s, t, lx, lz, tier > 2, big ? 1.45 : 1);
  if (!o.rag) arm(u, s, t, lod);
}
// плащ: три полотнища одно за другим, тянутся за бегом
function cloak(u, s, t, lx, lz, rich, wd) { const v = min(1, (u.v || 0) / 5); let x = nk[0] - fx * .115 * s * wd, y = nk[1] + .015 * s, z = nk[2] - fz * .115 * s * wd, w = .36 * wd; for (let i = 0; i < 3; i++) { const b = .1 + v * (.42 + .3 * i) + sin(t * (3 + 4 * v) + i * 1.1 + (u.id || 0)) * (.05 + .1 * v), l = (u.ride ? .21 : .25) * s * (wd > 1 ? 1.1 : 1), d = hypot(b, 1), dx = -fx * b / d, dy = -1 / d, dz = -fz * b / d; put(i === 2 && rich ? 'cape2' : 'cape', x, y, z, -dx, -dy, -dz, lx, 0, lz, w * s, l * 1.03, s * (.7 + i * .25)); x += dx * l; y += dy * l; z += dz * l; w += .055 * wd; } }
/* ---------- оружие ---------- */
const add = (a, k) => [P[a * 3] + W.d[0] * k, P[a * 3 + 1] + W.d[1] * k, P[a * 3 + 2] + W.d[2] * k];
function arm(u, s, t, lod) {
  const tier = u.tier || 0, tm = u.team ? 1 : 0, N = tm ? 'B' : 'A', D = W.d, ht = (n, sy = 1, m = 1) => { let x = D[1] * fz, y = D[2] * fx - D[0] * fz, z = -D[1] * fx; const l = hypot(x, y, z); if (l < .2) { x = -fz; y = 0; z = fx; } else { x /= l; y /= l; z /= l; } put(n, P[HAR * 3], P[HAR * 3 + 1], P[HAR * 3 + 2], D[0], D[1], D[2], x, y, z, s * m, s * m * sy, s * m); }; W.tip = add(HAR, s);
  switch (u.w) {
    case 'sword': { const k = 1 + tier * .045; ht('sw' + N + (tier > 1 ? 1 : 0), k, 1.06); W.tip = add(HAR, (tier > 1 ? 1.03 : .93) * k * 1.06 * s); break; }
    case 'spear': ht('sp' + N); W.tip = add(HAR, 1.9 * s); break; case 'lance': ht('lance'); W.tip = add(HAR, 2.15 * s); break; case 'pick': ht('pick'); break; case 'club': ht('club'); W.tip = add(HAR, .95 * s); break;
    case 'staff': { ht('staff'); const q = add(HAR, .71 * s), k = 1 + .15 * sin(t * 5); g.dot(q[0], q[1], q[2], .5 * s * k, rgba(tm ? '#ff7a50' : '#7fb8ff', .55), 0); W.tip = q; break; }
    case 'bomb': if (!u.empty) { const x = (P[12] + P[18]) / 2, y = (P[13] + P[19]) / 2 + .15 * s, z = (P[14] + P[20]) / 2; put('keg', x, y, z, 0, 1, 0, -P[12] + P[18], 0, -P[14] + P[20], s * 1.05, s * 1.05, s * 1.05); g.dot(x - fz * .05 * s, y + .36 * s, z + fx * .05 * s, .13 * s, rgba('#ffd07a', 1), 0); g.dot(x, y + .36 * s, z, .34 * s, rgba('#ff5a1e', .5), 0); } break;
    case 'bow': { const x = P[12], y = P[13], z = P[14], dr = u.dr || 0; let ux = -D[0] * D[1], uy = 1 - D[1] * D[1], uz = -D[2] * D[1]; const l = hypot(ux, uy, uz) || 1, lx = fz, lz = -fx, zk = 1 + dr * .7; ux /= l; uy /= l; uz /= l; put('bow', x, y, z, ux, uy, uz, lx, 0, lz, s * 1.15, s * 1.1, s * zk); const tip = e => [x + ux * e * .625 * s - D[0] * .15 * zk * s, y + uy * e * .625 * s - D[1] * .15 * zk * s, z + uz * e * .625 * s - D[2] * .15 * zk * s], a = tip(1), b = tip(-1), dw = dr > .05, h = dw ? [P[18], P[19], P[20]] : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], c = rgba('#efe8d4'); if (lod < 2) { g.cap(...a, .007 * s, ...h, .007 * s, c, F); g.cap(...b, .007 * s, ...h, .007 * s, c, F); } if (dw) { g.cap(...h, .013 * s, h[0] + D[0] * .78 * s, h[1] + D[1] * .78 * s, h[2] + D[2] * .78 * s, .011 * s, rgba('#b98a58'), F); g.cap(h[0] + D[0] * .76 * s, h[1] + D[1] * .76 * s, h[2] + D[2] * .76 * s, .03 * s, h[0] + D[0] * .88 * s, h[1] + D[1] * .88 * s, h[2] + D[2] * .88 * s, .003 * s, rgba('#c6d2e2', .7), F); } break; }
  }
  if (u.sh) { const lx = fz, lz = -fx, a = .3, zx = fx * cos(a) + lx * sin(a), zz = fz * cos(a) + lz * sin(a), m = s * 1.1; put('sh' + N + (u.k === 'spear' ? 1 : 0), P[12] + zx * .07 * s, P[13], P[14] + zz * .07 * s, 0, 1, 0, zz, 0, -zx, m, m, m); }
}
/* ---------- конь ---------- */
export function steed(G, u, t, f = 0, lod = 0) {
  g = G; L = lod; F = f; const tm = u.team ? 1 : 0, s = (u.s || 1) * 1.02, tier = u.tier || 0, run = clamp((u.v || 0) / 7), y0 = u.y || 0, rx = -fz, rz = fx, lx = fz, lz = -fx, at = (r, up, fw) => [u.x + (rx * r + fx * fw) * s, y0 + up * s, u.z + (rz * r + fz * fw) * s], bob = sin(u.ph * 2) * .05 * run, H = 1.08 + bob, pt = sin(u.ph * 2 + .8) * .07 * run, cp = cos(pt), sp = sin(pt), SD = tm + (tier > 3 ? 2 : 0), o = at(0, H, 0);
  const bd = (n, o) => put(n, o[0], o[1], o[2], -fx * sp, cp, -fz * sp, lx, 0, lz, s, s, s); pal = 5 + tm; bd('hb', o); { const a = pt * 1.6 + .16 * run, q = at(0, H + .13 + sp * .4, .44), y = -sin(a), c = cos(a); put('hn', q[0], q[1], q[2], -fx * y * -1, c, -fz * y * -1, lx, 0, lz, s, s, s); if (tier > 1 && lod < 2) { pal = SD; put('champ', q[0], q[1], q[2], -fx * y * -1, c, -fz * y * -1, lx, 0, lz, s, s, s); } } pal = SD; bd('saddle', o);
  pal = 5 + tm; if (lod < 2) { const b = .15 + run * .7 + sin(t * 5) * .08, l = hypot(b, 1), q = at(0, H + .14 - sp * .5, -.6); put('tail', q[0], q[1], q[2], fx * b / l, 1 / l, fz * b / l, lx, 0, lz, s, s, s); }
  for (const [r, fw, ph] of [[-.15, .42, 0], [.15, .42, .5], [-.15, -.5, 2.7], [.15, -.5, 3.2]]) { const a = u.ph + ph, go = min(1, (u.v || 0) * .5), z1 = -cos(a) * .42 * go * (.5 + .5 * run), up = max(0, sin(a)) * .32 * go, hip = at(r, H - .12, fw), ft = at(r, .02 + up, fw + z1), kn = at(r, .55 + up * .7, fw + z1 * .5 + (fw > 0 ? .1 : -.1) * (1 + up)); bone('hu', hip, kn, s, lx, lz); bone('hl', kn, ft, s, lx, lz); }
}
/* ---------- загрузка деталей: один раз на вкладку ---------- */
let bin; export const loadParts = () => bin ||= fetch(new URL('./parts.bin', import.meta.url)).then(r => { if (!r.ok) throw Error('нет деталей'); return r.arrayBuffer(); }).then(b => { const n = new Uint32Array(b, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))); return PARTS = { h, v: new Uint8Array(b, 4 + n, h.nv * 12), i: new Uint8Array(b, 4 + n + h.nv * 12, h.ni * 2) }; }).catch(e => { bin = null; throw e; });
export let PARTS = null;
