// Скелет стикмена: 11 точек. Позы считаются на лету (шаг, удары по ключам, локти и колени подгоняются), после смерти те же точки падают по физике
import { rgba } from './gl.js';
const { sin, cos, max, min, hypot, abs, sqrt, PI } = Math, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = t => t * t * (3 - 2 * t);
export const HEAD = 0, NECK = 1, HIP = 2, ELL = 3, HAL = 4, ELR = 5, HAR = 6, KNL = 7, FTL = 8, KNR = 9, FTR = 10;
export const P = new Float32Array(33), W = { d: [0, 1, 0], s: [1, 0, 0], tip: [0, 0, 0] };       // поза последнего посчитанного бойца и направление его оружия

/* ---------- ключи ударов: t, рука (вправо, вверх, вперёд от шеи), клинок (то же), поворот плеч, наклон, выпад ---------- */
const A = {
  sword: { idle: [.3, -.3, .28, .12, .75, .65, .15, .06, 0], run: [.3, -.38, .1, .25, .8, .5, .1, .3, 0], hit: [
    [[0, .3, -.3, .28, .12, .75, .65, .15, .06, 0], [.3, .3, .38, -.12, .1, .75, -.7, -.45, -.08, 0], [.46, .12, .02, .6, -.1, .1, 1, .35, .34, .22], [.62, -.16, -.34, .42, -.5, -.75, .5, .75, .36, .2], [1, .3, -.3, .28, .12, .75, .65, .15, .06, 0]],
    [[0, .3, -.3, .28, .12, .75, .65, .15, .06, 0], [.3, .52, -.02, -.2, .9, .25, -.4, -.9, .02, 0], [.46, .22, -.1, .58, .35, .05, 1, .3, .22, .2], [.62, -.38, -.12, .34, -1, -.05, .3, 1.05, .18, .18], [1, .3, -.3, .28, .12, .75, .65, .15, .06, 0]],
    [[0, .3, -.3, .28, .12, .75, .65, .15, .06, 0], [.32, .3, -.14, -.28, 0, .12, 1, -.75, .05, -.05], [.46, .06, -.06, .64, 0, .02, 1, .7, .36, .42], [.6, .08, -.08, .6, 0, .02, 1, .65, .32, .38], [1, .3, -.3, .28, .12, .75, .65, .15, .06, 0]]] },
  spear: { idle: [.26, -.2, .05, .05, .5, .9, -.2, .06, 0], run: [.26, -.22, 0, .05, .3, .95, -.2, .24, 0], hit: [[[0, .26, -.2, .05, .05, .5, .9, -.2, .06, 0], [.32, .3, .02, -.36, .02, .02, 1, -.7, .02, -.05], [.46, .1, -.02, .6, 0, -.06, 1, .6, .34, .4], [.62, .1, -.05, .52, 0, -.06, 1, .5, .3, .34], [1, .26, -.2, .05, .05, .5, .9, -.2, .06, 0]]] },
  pick: { idle: [.18, -.32, .3, -.3, .8, .4, .1, .1, 0], run: [.2, -.3, .15, -.2, .9, -.3, 0, .2, 0], two: .34, hit: [[[0, .18, -.32, .3, -.3, .8, .4, .1, .1, 0], [.35, .12, .4, -.05, 0, .7, -.8, -.1, -.14, 0], [.52, .05, -.3, .5, 0, -.35, 1, .05, .5, .1], [.65, .05, -.32, .48, 0, -.4, 1, .05, .5, .1], [1, .18, -.32, .3, -.3, .8, .4, .1, .1, 0]]] },
  club: { idle: [.3, -.3, .1, .3, .9, -.35, .1, .12, 0], run: [.3, -.28, .05, .3, .9, -.5, .1, .22, 0], two: .3, hit: [
    [[0, .3, -.3, .1, .3, .9, -.35, .1, .12, 0], [.42, .1, .45, -.1, 0, .55, -.9, -.2, -.2, 0], [.56, .05, -.2, .56, 0, -.5, 1, .1, .62, .25], [.74, .05, -.24, .54, 0, -.55, 1, .1, .62, .25], [1, .3, -.3, .1, .3, .9, -.35, .1, .12, 0]],
    [[0, .3, -.3, .1, .3, .9, -.35, .1, .12, 0], [.4, .5, -.2, -.25, 1, .05, -.5, -1.1, .1, 0], [.56, .15, -.3, .5, .2, -.12, 1, .3, .3, .2], [.7, -.4, -.25, .25, -1, .05, .1, 1.2, .2, .1], [1, .3, -.3, .1, .3, .9, -.35, .1, .12, 0]]] },
  staff: { idle: [.32, -.22, .3, 0, 1, .08, .1, .04, 0], run: [.32, -.2, .2, .05, .9, .35, .1, .2, 0], hit: [[[0, .32, -.22, .3, 0, 1, .08, .1, .04, 0], [.35, .28, .42, -.02, .1, 1, -.3, -.3, -.12, 0], [.52, .1, .12, .58, 0, .5, 1, .4, .22, .15], [.7, .12, .08, .55, 0, .55, 1, .35, .2, .12], [1, .32, -.22, .3, 0, 1, .08, .1, .04, 0]]] },
  bomb: { idle: [.17, -.12, .34, 0, 1, 0, 0, .02, 0], run: [.17, -.08, .3, 0, 1, 0, 0, .22, 0], both: 1, hit: [[[0, .17, -.12, .34, 0, 1, 0, 0, .02, 0], [.4, .17, .42, -.12, 0, 1, 0, 0, -.22, 0], [.55, .17, .3, .5, 0, 1, 0, 0, .35, .25], [1, .17, -.12, .34, 0, 1, 0, 0, .02, 0]]] },
  lance: { idle: [.28, -.25, .1, .05, .35, 1, 0, .1, 0], run: [.28, -.22, .1, 0, .06, 1, 0, .3, 0], hit: [[[0, .28, -.25, .1, .05, .35, 1, 0, .1, 0], [.3, .34, -.1, -.3, 0, .05, 1, -.5, .05, 0], [.46, .16, -.12, .56, 0, -.1, 1, .5, .4, 0], [1, .28, -.25, .1, .05, .35, 1, 0, .1, 0]]] },
  bow: { idle: [.1, -.3, .3, 0, 1, 0, .3, .04, 0], run: [.2, -.3, .2, .3, .9, .3, .2, .22, 0], hit: [[[0, .1, -.3, .3, 0, 1, 0, .3, .04, 0], [1, .1, -.3, .3, 0, 1, 0, .3, .04, 0]]] },
};
export const HITAT = { sword: .45, spear: .45, pick: .52, club: .57, staff: .52, bomb: .55, lance: .45, bow: .72 };
const K = new Float32Array(9);
function key(list, t) { let i = 1; while (i < list.length - 1 && list[i][0] < t) i++; const a = list[i - 1], b = list[i], k = sm(clamp((t - a[0]) / (b[0] - a[0] || 1))); for (let q = 0; q < 9; q++) K[q] = a[q + 1] + (b[q + 1] - a[q + 1]) * k; }

/* ---------- поза ---------- */
import { body } from './model.js';
export let TW = 0;
let ox = 0, oy = 0, oz = 0, S = 1, rx = 0, rz = 0, fx = 0, fz = 0; export { fx, fz };
const put = (i, r, u, f) => { const o = i * 3; P[o] = ox + (rx * r + fx * f) * S; P[o + 1] = oy + u * S; P[o + 2] = oz + (rz * r + fz * f) * S; };
// локоть или колено: точка между a и b при длинах l1, l2, сгиб в сторону (hr, hu, hf)
function bend(i, a, b, l1, l2, hr, hu, hf) {
  const A = a * 3, B = b * 3; let dx = P[B] - P[A], dy = P[B + 1] - P[A + 1], dz = P[B + 2] - P[A + 2], d = hypot(dx, dy, dz) || 1e-4; l1 *= S; l2 *= S; const m = (l1 + l2) * .998; dx /= d; dy /= d; dz /= d; if (d > m) { d = m; P[B] = P[A] + dx * d; P[B + 1] = P[A + 1] + dy * d; P[B + 2] = P[A + 2] + dz * d; }
  const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = sqrt(max(0, l1 * l1 - q * q)); let hx = rx * hr + fx * hf, hy = hu, hz = rz * hr + fz * hf; const k = hx * dx + hy * dy + hz * dz; hx -= dx * k; hy -= dy * k; hz -= dz * k; const l = hypot(hx, hy, hz) || 1, o = i * 3; P[o] = P[A] + dx * q + hx / l * h; P[o + 1] = P[A + 1] + dy * q + hy / l * h; P[o + 2] = P[A + 2] + dz * q + hz / l * h;
}
// u: x y z yaw s ph v (м/с) w(оружие) at(0..1 удара) an(номер удара) bl(0..1 блок) ride lean vs(вбок) air stun aim(высота прицела) dr(натяг лука)
export function pose(u, t) {
  const w = A[u.w] || A.sword; ox = u.x; oy = u.y || 0; oz = u.z; S = u.s || 1; fx = sin(u.yaw); fz = cos(u.yaw); rx = -fz; rz = fx; const run = clamp(u.v / (4.6 * S)), id = t * 2.1 + (u.id || 0) * 1.7, br = sin(id) * .012;
  if (u.at > 0) key(w.hit[(u.an || 0) % w.hit.length], u.at); else for (let i = 0; i < 9; i++) K[i] = w.idle[i] + (w.run[i] - w.idle[i]) * run;
  let hr = K[0], hu = K[1], hf = K[2], tw = K[6], ln = K[7], st = K[8]; const bl = u.bl || 0, air = u.air || 0, sw = sin(u.ph), cw = cos(u.ph); if (!(u.at > 0)) { hf += sw * .16 * run; hu += abs(sw) * .05 * run + br; tw += sw * .22 * run; }
  if (u.stun > 0) { ln = -.22 + sin(t * 9 + id) * .06; hu = -.42; hr = .42; hf = .05; }
  TW = tw; const crouch = .05 + run * .05 + bl * .1 + (u.at > 0 ? st * .22 : 0) + abs(ln) * .05, bob = abs(cw) * .06 * run, hipU = (u.ride ? 1.32 : .93 - crouch) + bob + br * .5, cl = cos(ln), sl = sin(ln);
  put(HIP, 0, hipU, st * .55 + (u.ride ? .02 : 0)); const nu = hipU + .5 * cl, nf = st * .55 + .5 * sl; put(NECK, 0, nu, nf); put(HEAD, tw * .03, nu + .29 * cos(ln * .5), nf + .29 * sin(ln * .7) + .02);
  const ct = cos(tw), s1 = sin(tw), q = (i, r, up, f) => put(i, r * ct + f * s1 * .55, nu + up, nf + f * ct + r * -s1 * .3 + f * (1 - ct) * .5);
  // оружие в правой руке
  let wr = K[3], wu = K[4], wf = K[5]; const l = hypot(wr, wu, wf) || 1; W.d[0] = (rx * wr + fx * wf) / l; W.d[1] = wu / l; W.d[2] = (rz * wr + fz * wf) / l; W.s[0] = rx; W.s[1] = 0; W.s[2] = rz;
  if (u.w === 'bow') { const dr = u.dr || 0, a = u.aim || 0, ca = cos(a), sa = sin(a), rd = max(dr, u.at > 0 ? .3 : 0); if (rd > 0) { put(HAL, -.04, nu - .04 + sa * .52, nf + ca * .54); put(HAR, .1, nu + .02 + sa * (.4 - .46 * dr), nf + ca * (.44 - .5 * dr)); W.d[0] = fx * ca; W.d[1] = sa; W.d[2] = fz * ca; } else { put(HAL, -.2, nu - .32 - br, nf + .32 + sw * .1 * run); put(HAR, .22, nu - .42, nf + .1 - sw * .2 * run); W.d[0] = fx * .8; W.d[1] = -.5; W.d[2] = fz * .8; } }
  else {
    if (bl > 0 && !u.sh) { hr += (.02 - hr) * bl; hu += (-.02 - hu) * bl; hf += (.42 - hf) * bl; W.d[0] += (rx * -.9 + 0 - W.d[0]) * bl; W.d[1] += (.45 - W.d[1]) * bl; W.d[2] += (rz * -.9 - W.d[2]) * bl; }
    q(HAR, hr, hu, hf);
    if (w.two) { const o = HAR * 3, e = HAL * 3; P[e] = P[o] - W.d[0] * w.two * S; P[e + 1] = P[o + 1] - W.d[1] * w.two * S; P[e + 2] = P[o + 2] - W.d[2] * w.two * S; } else if (w.both) q(HAL, -hr, hu, hf); else if (u.sh) q(HAL, -.2 + .12 * bl - .06 * run, -.3 + .2 * bl + br, .28 + .14 * bl - (u.at > 0 ? .1 : 0)); else if (u.stun > 0) q(HAL, -.42, -.4, .08); else if (u.at > 0) q(HAL, -.34, -.22, -.05 - st * .3); else q(HAL, -.24 - .05 * run, -.42 + .16 * run, .08 - sw * .34 * run);
  }
  bend(ELR, NECK, HAR, .31, .31, .5, -1, -.45); bend(ELL, NECK, HAL, .31, .31, -.5, -1, -.45);
  // ноги
  if (u.ride) { for (const [f, k, s] of [[FTL, KNL, -1], [FTR, KNR, 1]]) { put(f, s * .36, .78, .06); bend(k, HIP, f, .44, .46, s * .5, 0, 1); } return P; }
  const vs = u.vs || 0, len = .2 + .3 * run, lift = .09 + .2 * run; for (const [f, k, s, p] of [[FTL, KNL, -1, 0], [FTR, KNR, 1, PI]]) {
    const a = u.ph + p, go = min(1, u.v / S * 1.4); let ff = -cos(a) * len * go + (1 - go) * (s < 0 ? .16 : -.12) + (u.at > 0 ? (s < 0 ? st * 1.1 : -st * .5) : 0), fu = max(0, sin(a)) * lift * go; if (air > 0) { ff = s * .22 * air; fu = .22 * air; } put(f, s * (.13 + .05 * (1 - go) + bl * .05) + vs * -cos(a) * .2 * go, fu + .06, ff); bend(k, HIP, f, .46, .47, s * .12, 0, 1); }
  return P;
}

/* ---------- краски ---------- */
export const TEAM = [
  { body: rgba('#efe6d2'), dark: rgba('#c9bda2'), main: rgba('#2f6fe8', .2), main2: rgba('#1c469f', .2), steel: rgba('#c3cedd', .72), wood: rgba('#7a5233'), gold: rgba('#e9ab35', .75), leather: rgba('#6d4a30'), ink: '#3a68d8', glow: '#7fb8ff' },
  { body: rgba('#26222c'), dark: rgba('#15121a'), main: rgba('#ff3a2c', .2), main2: rgba('#a81a1c', .2), steel: rgba('#8d8797', .72), wood: rgba('#4c3127'), gold: rgba('#ff9b2e', .75), leather: rgba('#3b2622'), ink: '#d23a26', glow: '#ff7a50' },
];
const add = (a, d, k) => [P[a * 3] + d[0] * k, P[a * 3 + 1] + d[1] * k, P[a * 3 + 2] + d[2] * k];
const C = (g, a, b, r, r2, c, f) => { const A = a * 3, B = b * 3; g.cap(P[A], P[A + 1], P[A + 2], r, P[B], P[B + 1], P[B + 2], r2, c, f); };
// тело по точкам P. lod: 0 всё, 1 без мелочей
export function flesh(g, T, s, f = 0, lod = 0, body = T.body) {
  C(g, NECK, HIP, .115 * s, .1 * s, body, f); C(g, NECK, ELL, .07 * s, .062 * s, body, f); C(g, ELL, HAL, .062 * s, .058 * s, body, f); C(g, NECK, ELR, .07 * s, .062 * s, body, f); C(g, ELR, HAR, .062 * s, .058 * s, body, f); C(g, HIP, KNL, .085 * s, .07 * s, body, f); C(g, KNL, FTL, .07 * s, .055 * s, body, f); C(g, HIP, KNR, .085 * s, .07 * s, body, f); C(g, KNR, FTR, .07 * s, .055 * s, body, f); g.ball(P[0], P[1], P[2], .19 * s, body, f);
}
// снаряжение: вид бойца k, ступень tier 0..4
export function gear(g, T, u, s, f = 0, lod = 0) {
  const tier = u.tier || 0, k = u.k, hx = P[0], hy = P[1], hz = P[2], nx = P[3], ny = P[4], nz = P[5], F = [fx, 0, fz]; const bx = P[3] - P[6], by = P[4] - P[7], bz = P[5] - P[8];
  // пояс и нагрудник цвета команды: по ним армии различаются издалека
  g.cap(P[6] + bx * .04, P[7] + by * .04, P[8] + bz * .04, .125 * s, P[6] + bx * .2, P[7] + by * .2, P[8] + bz * .2, .12 * s, T.main2, f); g.cap(P[6] + bx * .5, P[7] + by * .5, P[8] + bz * .5, .13 * s, nx - bx * .06, ny - by * .06, nz - bz * .06, .145 * s, tier > 2 ? T.steel : T.main, f);
  if (tier > 1 && !lod) for (const e of [ELL, ELR]) { const i = e * 3; g.ball(nx + (P[i] - nx) * .3, ny + (P[i + 1] - ny) * .3 + .02 * s, nz + (P[i + 2] - nz) * .3, .115 * s, tier > 3 ? T.gold : T.steel, f); }
  if (k === 'mage') { g.cap(hx, hy + .06 * s, hz, .2 * s, hx - fx * .1 * s, hy + .52 * s, hz - fz * .1 * s, .02 * s, T.main, f); g.cap(hx - rx * .2 * s, hy + .08 * s, hz - rz * .2 * s, .05 * s, hx + rx * .2 * s, hy + .08 * s, hz + rz * .2 * s, .05 * s, T.main2, f); g.cap(P[6], P[7], P[8], .15 * s, P[6] - fx * .05 * s, P[7] - .5 * s, P[8] - fz * .05 * s, .24 * s, T.main, f); return; }
  if (k === 'miner') { g.cap(hx, hy + .07 * s, hz, .185 * s, hx, hy + .1 * s, hz, .185 * s, T.gold, f); if (!lod) g.ball(hx + fx * .18 * s, hy + .12 * s, hz + fz * .18 * s, .05 * s, rgba('#fff3b0', 1), f); return; }
  if (k === 'archer') { g.cap(hx - fx * .03 * s, hy + .05 * s, hz - fz * .03 * s, .2 * s, hx - fx * .16 * s, hy + .06 * s, hz - fz * .16 * s, .1 * s, T.main, f); if (!lod) { g.cap(nx - fx * .15 * s + rx * .1 * s, ny + .1 * s, nz - fz * .15 * s + rz * .1 * s, .06 * s, P[6] - fx * .16 * s - rx * .06 * s, P[7] + .1 * s, P[8] - fz * .16 * s - rz * .06 * s, .055 * s, T.leather, f); } return; }
  if (k === 'bomber') { g.cap(hx + fx * .1 * s, hy + .05 * s, hz + fz * .1 * s, .13 * s, hx - fx * .1 * s, hy + .05 * s, hz - fz * .1 * s, .14 * s, T.main, f); return; }
  // шлем: повязка, каска, каска с гребнем, глухой шлем с перьями
  if (!tier && k !== 'spear' && k !== 'rider') { g.cap(hx - rx * .1 * s, hy + .06 * s, hz - rz * .1 * s, .135 * s, hx + rx * .1 * s, hy + .06 * s, hz + rz * .1 * s, .135 * s, T.main, f); if (!lod) g.cap(hx - fx * .18 * s, hy + .05 * s, hz - fz * .18 * s, .04 * s, hx - fx * .42 * s, hy - .04 * s, hz - fz * .42 * s, .015 * s, T.main, f); return; }
  const m = tier > 3 ? T.gold : T.steel; g.cap(hx, hy + .05 * s, hz, .205 * s, hx, hy + .08 * s, hz, .2 * s, m, f); if (!lod) g.cap(hx + fx * .2 * s, hy + .07 * s, hz + fz * .2 * s, .03 * s, hx + fx * .2 * s, hy - .1 * s, hz + fz * .2 * s, .025 * s, m, f);
  if (tier > 0 || k === 'giant') { const q = (.235 + tier * .012) * s, w = (.032 + tier * .009) * s, n = 1 + min(3, tier); let ax = 0, ay = 0, az = 0; for (let i = 0; i <= n; i++) { const a = 1.05 + i * .52, c = Math.cos(a) * q, px = hx + fx * c, py = hy + .02 * s + sin(a) * q, pz = hz + fz * c; if (i) g.cap(ax, ay, az, w, px, py, pz, w * (i === n ? .8 : 1), T.main, f); ax = px; ay = py; az = pz; } }
}
// плащ старших ступеней: три звена, тянутся за бегом
export function cape(g, T, u, s, t, f = 0) { let x = P[3] - fx * .15 * s, y = P[4] + .04 * s, z = P[5] - fz * .15 * s, w = .3; const v = min(1, u.v / 5); for (let i = 1; i < 4; i++) { const b = (.05 + v * .16 * i + sin(t * 6 + i * 1.3 + u.id) * .03 * (1 + v)) * s, nx = x - fx * b, ny = y - (.2 - v * .05) * s, nz = z - fz * b; g.blade(x, y, z, nx, ny - .02 * s, nz, w * s, .035 * s, i & 1 ? T.main : T.main2, rx, 0, rz); x = nx; y = ny; z = nz; w += .05; } }
const st = (g, a, k0, k1, r, r2, c, f) => { const p = add(a, W.d, k0), q = add(a, W.d, k1); g.cap(p[0], p[1], p[2], r, q[0], q[1], q[2], r2, c, f); };
export function weapon(g, T, u, s, t, f = 0, lod = 0) {
  const tier = u.tier || 0, m = tier > 3 ? T.gold : T.steel, D = W.d; W.tip = add(HAR, D, s);
  switch (u.w) {
    case 'sword': { const L = (.86 + tier * .05) * s, a = add(HAR, D, .1 * s), b = add(HAR, D, L); g.blade(...a, ...b, (.085 + tier * .012) * s, .03 * s, m, fx, 0, fz); g.blade(...b, ...add(HAR, D, L + .1 * s), .045 * s, .025 * s, m, fx, 0, fz); st(g, HAR, -.12 * s, .06 * s, .032 * s, .032 * s, T.leather, f); if (!lod) { const c = add(HAR, D, .09 * s); let px = D[1] * fz, py = D[2] * fx - D[0] * fz, pz = -D[1] * fx; const l = hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l; g.cap(c[0] - px * .12 * s, c[1] - py * .12 * s, c[2] - pz * .12 * s, .028 * s, c[0] + px * .12 * s, c[1] + py * .12 * s, c[2] + pz * .12 * s, .028 * s, T.gold, f); } W.tip = b; break; }
    case 'spear': case 'lance': { const L = u.w === 'lance' ? 1.9 : 1.55; st(g, HAR, -.75 * s, L * s, .03 * s, .026 * s, T.wood, f); g.blade(...add(HAR, D, L * s), ...add(HAR, D, (L + .32) * s), .11 * s, .03 * s, m, fx, 0, fz); W.tip = add(HAR, D, (L + .3) * s); if (u.w === 'lance' && !lod) { const p = add(HAR, D, (L - .12) * s); g.cap(p[0], p[1], p[2], .05 * s, p[0] - fx * .35 * s, p[1] - .1 * s + sin(t * 9) * .04, p[2] - fz * .35 * s, .02 * s, T.main, f); } break; }
    case 'pick': { st(g, HAR, -.4 * s, .55 * s, .03 * s, .03 * s, T.wood, f); const c = add(HAR, D, .5 * s); let px = D[1] * fz * 0 + fx * D[1], py = -(fx * D[0] + fz * D[2]), pz = fz * D[1]; const l = hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l; g.cap(c[0], c[1], c[2], .05 * s, c[0] + px * .3 * s, c[1] + py * .3 * s, c[2] + pz * .3 * s, .012 * s, m, f); g.cap(c[0], c[1], c[2], .05 * s, c[0] - px * .24 * s, c[1] - py * .24 * s, c[2] - pz * .24 * s, .02 * s, m, f); break; }
    case 'club': st(g, HAR, -.42 * s, .35 * s, .045 * s, .05 * s, T.wood, f); st(g, HAR, .35 * s, .95 * s, .08 * s, .15 * s, T.wood, f); if (!lod) for (let i = 0; i < 5; i++) { const p = add(HAR, D, (.55 + i * .1) * s), a = i * 2.4; g.ball(p[0] + cos(a) * .12 * s, p[1] + sin(a) * .1 * s, p[2] + sin(a + 1) * .12 * s, .045 * s, m, f); } W.tip = add(HAR, D, .95 * s); break;
    case 'staff': { st(g, HAR, -.75 * s, .6 * s, .03 * s, .035 * s, T.wood, f); const p = add(HAR, D, .72 * s), k = 1 + .15 * sin(t * 5); g.ball(p[0], p[1], p[2], .1 * s * k, rgba(T.glow, 1), 0); g.dot(p[0], p[1], p[2], .5 * s * k, rgba(T.glow, .5), 0); W.tip = p; break; }
    case 'bomb': { const x = (P[12] + P[18]) / 2, y = (P[13] + P[19]) / 2 + .16 * s, z = (P[14] + P[20]) / 2; if (!u.empty) { g.ball(x, y, z, .25 * s, rgba('#2a2a33', .5), f); g.cap(x, y + .24 * s, z, .05 * s, x, y + .32 * s, z, .04 * s, T.leather, f); g.dot(x + .04, y + .42 * s, z, .16 * s, rgba('#ffb52e', 1), 0); g.dot(x + .04, y + .42 * s, z, .35 * s, rgba('#ff5a1e', .5), 0); } break; }
    case 'bow': { const x = P[12], y = P[13], z = P[14], up = [0, 1, 0]; const dr = u.dr || 0, D = W.d; let ux = -D[0] * D[1], uy = 1 - D[1] * D[1], uz = -D[2] * D[1]; const l = hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const a = [], n = 3; for (const e of [-1, 1]) { let px = x, py = y, pz = z; for (let i = 1; i <= n; i++) { const v = i / n, c = -(.05 + .16 * (1 + dr * .5)) * v * v * s, qx = x + ux * e * .5 * v * s + D[0] * c, qy = y + uy * e * .5 * v * s + D[1] * c, qz = z + uz * e * .5 * v * s + D[2] * c; g.cap(px, py, pz, (.036 - .006 * i) * s, qx, qy, qz, (.03 - .006 * i) * s, tier > 2 ? T.gold : T.wood, f); px = qx; py = qy; pz = qz; } a.push(px, py, pz); } const hx = dr > .05 ? P[18] : (a[0] + a[3]) / 2, hy = dr > .05 ? P[19] : (a[1] + a[4]) / 2, hz = dr > .05 ? P[20] : (a[2] + a[5]) / 2; if (!lod) { g.cap(a[0], a[1], a[2], .008 * s, hx, hy, hz, .008 * s, rgba('#e8e2d0'), f); g.cap(a[3], a[4], a[5], .008 * s, hx, hy, hz, .008 * s, rgba('#e8e2d0'), f); } if (dr > .05) g.cap(P[18], P[19], P[20], .016 * s, P[18] + D[0] * .75 * s, P[19] + D[1] * .75 * s, P[20] + D[2] * .75 * s, .012 * s, m, f); break; }
  }
  if (u.sh) { const x = P[12] + fx * .07 * s, y = P[13], z = P[14] + fz * .07 * s; if (u.k === 'spear') { g.blade(x, y - .42 * s, z, x, y + .42 * s, z, .56 * s, .06 * s, T.main, rx, 0, rz); g.blade(x + fx * .03 * s, y - .3 * s, z + fz * .03 * s, x + fx * .03 * s, y + .3 * s, z + fz * .03 * s, .1 * s, .07 * s, m, rx, 0, rz); g.ball(x + fx * .05 * s, y, z + fz * .05 * s, .1 * s, T.gold, f); } else { g.cap(x - fx * .02 * s, y, z - fz * .02 * s, .24 * s, x, y, z, .23 * s, T.main2, f); g.ball(x + fx * .2 * s, y, z + fz * .2 * s, .07 * s, m, f); } }
}
export function sack(g, T, s, k) { g.ball(P[3] - fx * .24 * s, P[4] - .12 * s, P[5] - fz * .24 * s, (.16 + .08 * k) * s, T.leather); g.ball(P[3] - fx * .24 * s, P[4] + .06 * s, P[5] - fz * .24 * s, .1 * s, T.gold); }

/* ---------- конь ---------- */
export function horse(g, T, u, t, f = 0) {
  const s = u.s || 1, fx = sin(u.yaw), fz = cos(u.yaw), rx = -fz, rz = fx, run = clamp(u.v / 7), y0 = u.y || 0, q = (r, up, fw) => [u.x + (rx * r + fx * fw) * s, y0 + up * s, u.z + (rz * r + fz * fw) * s], bob = sin(u.ph * 2) * .05 * run, c = T === TEAM[0] ? rgba('#8a5a38') : rgba('#3b2a33'), d = T === TEAM[0] ? rgba('#4b2e1e') : rgba('#17101a');
  const cap = (a, r, b, r2, k) => g.cap(a[0], a[1], a[2], r * s, b[0], b[1], b[2], r2 * s, k, f), H = 1.08 + bob; cap(q(0, H, -.5), .27, q(0, H + .03, .45), .26, c); cap(q(0, H + .12, .55), .19, q(0, H + .58 + bob, .95), .13, c); cap(q(0, H + .62 + bob, .95), .13, q(0, H + .44 + bob, 1.32), .085, c); for (let i = 0; i < 3; i++) cap(q(0, H + .34 + i * .16 + bob, .6 + i * .13), .07, q(0, H + .28 + i * .16 + bob, .48 + i * .13), .03, d); for (const e of [-1, 1]) cap(q(e * .07, H + .72 + bob, .92), .035, q(e * .08, H + .84 + bob, .9), .01, d); cap(q(0, H + .12, -.72), .07, q(0, H - .35 + run * .25, -1.02 - run * .2), .03, d); cap(q(0, H + .06, -.12), .3, q(0, H + .06, .16), .29, T.main);
  for (const [r, fw, p] of [[-.15, .42, 0], [.15, .42, .5], [-.15, -.5, 2.7], [.15, -.5, 3.2]]) { const a = u.ph + p, go = min(1, u.v * .5), fz1 = -cos(a) * .42 * go * (.5 + .5 * run), up = max(0, sin(a)) * .32 * go, hip = q(r, H - .12, fw), ft = q(r, .07 + up, fw + fz1), kn = q(r, .55 + up * .7, fw + fz1 * .5 + (fw > 0 ? .1 : -.1) * (1 + up)); cap(hip, .1, kn, .065, c); cap(kn, .06, ft, .05, d); }
}

/* ---------- падение по физике ---------- */
const LINK = [[HEAD, NECK, .29], [NECK, HIP, .5], [NECK, ELL, .31], [ELL, HAL, .31], [NECK, ELR, .31], [ELR, HAR, .31], [HIP, KNL, .46], [KNL, FTL, .47], [HIP, KNR, .46], [KNR, FTR, .47]], STIFF = [[HEAD, HIP, .72], [KNL, KNR, .16], [ELL, ELR, .3], [NECK, KNL, .7], [NECK, KNR, .7], [HIP, FTL, .5], [HIP, FTR, .5]], RAD = [.19, .13, .12, .07, .07, .07, .07, .08, .07, .08, .07];
export class Rag {
  // толчок (vx, vy, vz) достаётся точкам по-разному, поэтому тело закручивается
  constructor(u, T, vx, vy, vz, hitY = 1.2) { this.p = P.slice(); this.o = P.slice(); this.T = T; this.s = u.s || 1; this.u = { k: u.k, tier: u.tier, w: u.w, id: u.id, team: u.team }; this.t = 0; this.rest = 0; this.done = false; this.yaw = u.yaw; const h = 1 / 60; for (let i = 0; i < 11; i++) { const dy = (P[i * 3 + 1] - (u.y || 0)) / this.s, k = .55 + .75 * max(0, 1 - abs(dy - hitY) / 1.1), r = () => (Math.random() - .5) * 1.4; this.o[i * 3] -= (vx * k + r()) * h; this.o[i * 3 + 1] -= (vy * (.7 + .5 * k) + r()) * h; this.o[i * 3 + 2] -= (vz * k + r()) * h; } }
  push(x, z, r, v, up) { for (let i = 0; i < 11; i++) { const dx = this.p[i * 3] - x, dz = this.p[i * 3 + 2] - z, d = hypot(dx, dz); if (d < r) { const k = (1 - d / r) * v / 60; this.o[i * 3] -= dx / (d || 1) * k; this.o[i * 3 + 2] -= dz / (d || 1) * k; this.o[i * 3 + 1] -= up / 60 * (1 - d / r); this.rest = 0; this.done = false; } } }
  step(H) {
    const p = this.p, o = this.o, s = this.s; this.t += 1 / 60; if (this.done) return; let mv = 0; for (let i = 0; i < 33; i += 3) { const vx = (p[i] - o[i]) * .992, vy = (p[i + 1] - o[i + 1]) * .995, vz = (p[i + 2] - o[i + 2]) * .992; mv = max(mv, abs(vx) + abs(vy) + abs(vz)); o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2]; p[i] += vx; p[i + 1] += vy - 17 / 3600; p[i + 2] += vz; }
    for (let q = 0; q < 4; q++) {
      for (const [a, b, l] of LINK) this.link(a * 3, b * 3, l * s, 0); for (const [a, b, l] of STIFF) this.link(a * 3, b * 3, l * s, 1);
      for (let i = 0; i < 11; i++) { const j = i * 3, g = H(p[j], p[j + 2]) + RAD[i] * s * .8; if (p[j + 1] < g) { const v = o[j + 1] - p[j + 1]; p[j + 1] = g; if (q === 3) { o[j + 1] = g + min(0, -v * .22); o[j] += (p[j] - o[j]) * .34; o[j + 2] += (p[j + 2] - o[j + 2]) * .34; } } }
    }
    if (mv < .006) { if (++this.rest > 20) this.done = true; } else this.rest = 0; if (this.t > 7) this.done = true;
  }
  link(a, b, l, mn) { const p = this.p, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = hypot(dx, dy, dz) || 1e-4; if (mn && d >= l) return; const k = (d - l) / d * .5; p[a] += dx * k; p[a + 1] += dy * k; p[a + 2] += dz * k; p[b] -= dx * k; p[b + 1] -= dy * k; p[b + 2] -= dz * k; }
  draw(g, sink = 0, e = 0, near = 0) { for (let i = 0; i < 33; i++) P[i] = this.p[i] - (i % 3 === 1 ? sink : 0); fx = sin(this.yaw); fz = cos(this.yaw); rx = -fz; rz = fx; body(g, this.u, this.s, 0, 0, e && hypot(P[0] - e[0], P[1] - e[1], P[2] - e[2]) < near * .8 ? 0 : 1, { rag: 1 }); }
}
