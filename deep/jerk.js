// Обратный рывок: полёт по рельсе собственного туннеля. Предметы заданы длиной s и смещением u
import { LAYERS, BODY, Q } from './content.js';
import { rail, onRail, D } from './rope.js';
import { jerkStart, jerkHunt } from './hunt.js';
import { rng, clamp, damp, lerp } from '../lib/core.js';
const hy = (a, b) => Math.sqrt(a * a + b * b);
export const jerkSpeed = (R, L) => Math.min(27, 11 + .85 * R.s.winchLv + L / 38) * R.s.wv;

// азарт: чем меньше осталось топлива или корпуса в миг рывка, тем дороже груз, до +32%
export const nerve = R => { const f = Math.min(R.clock ? R.clock / 120 : R.fuel / R.s.fuel, R.hull / R.s.hull); return f < .32 && R.fuel > 0 && R.hull > 0 && R.stat.maxD - (R.start || 0) > 40 ? Math.round((1 - f / .32) * 32) / 100 : 0; };
export function startJerk(R, slow = false, loss = 0) {
  const r = rail(R.rope, R.w), v = slow ? 9 + r.L / 60 : jerkSpeed(R, r.L), pods = Math.min(6, Math.ceil(R.load / R.s.cap * 6));
  const J = R.J = { r, L: r.L, s: 0, u: 0, du: 0, v: 0, vt: v, slow, loss, t: 0, ph: 'tense', nerve: slow ? 0 : nerve(R), k: 1 + (slow ? 0 : Math.min(.3, R.s.mult0 + R.nest * .03)), str: 0, st: 0, best: 0, pods, pods0: pods, items: [], i0: 0, fl: 0, fa: 0, hits: 0, th: 0, maxV: 0, q: clamp(r.L / 210, .4, 1), side: 0 };
  R.mode = 'jerk'; if (!slow) makeItems(R, J); jerkStart(R, J); R.ev.push({ t: 'jstart', slow, L: r.L }); return J;
}
function makeItems(R, J) {
  const g = rng(R.seed * 13 + R.runN * 101 + 7), r = J.r, it = J.items, at = s => onRail(r, s), vr = J.vt; let s = Math.max(5, vr * .55), side = 1, n = 0;
  const lim = q => [-clamp(q.wl - .52, .12, 1.15), clamp(q.wr - .52, .12, 1.15)], add = (k, s, u, o = {}) => { if (s < J.L - 3) it.push({ k, s, u, d: 0, ...o }); }, flies = (s0, cnt, fu, step = 1.25) => { for (let i = 0; i < cnt; i++) { const q = at(s0 + i * step), [a, b] = lim(q), f = fu(i / Math.max(1, cnt - 1)); add('fly', s0 + i * step, f < 0 ? -f * a : f * b); } };
  while (s < J.L - 6) {
    const q = at(s), D0 = LAYERS[R.w.at(q.y).ty], hz = g.pick(D0.hz), diff = clamp(.25 + R.w.at(q.y).tier * .07 + s / J.L * .15, 0, .85), k1 = Math.abs(at(s + 2).k), sharp = k1 > .16, gap = vr * lerp(.98, .66, diff), roll = g(); side = g.chance(.72) ? -side : side; n++;
    if (sharp) { flies(s, 4, () => -Math.sign(at(s + 2).k) * .5); s += Math.max(5, gap * .9); continue; }
    if (roll < .20) { const p = g() * 6.28, m = g.int(6, 9); flies(s, m, t => Math.sin(p + t * 6.28) * .95); s += m * 1.25 + gap * .45; }
    else if (roll < .56) { hazard(add, hz, s + 1.5, side, g, at, lim); flies(s - .6, 4, t => -side * .85, 1.2); s += 4 + gap * .8; }
    else if (roll < .72) { const m = g.int(2, 3); for (let i = 0; i < m; i++) { const sg = i & 1 ? -side : side, q2 = at(s + i * vr * .42), [a, b] = lim(q2); add('cry', s + i * vr * .42, sg < 0 ? a : b, { sg, c: g.int(0, 3) }); flies(s + i * vr * .42 - 2.4, 2, () => sg * .8, 1.1); } s += m * vr * .42 + gap * .6; }
    else if (roll < .88 && n > 3) { const m = g.int(2, 3), st = Math.max(6, vr * lerp(.62, .46, diff)); for (let i = 0; i < m; i++) { const sg = i & 1 ? -side : side; hazard(add, hz === 'curtain' ? 'rock' : hz, s + i * st, sg, g, at, lim); flies(s + i * st - .5, 2, () => -sg * .9, 1.1); } s += m * st + gap * .7; }
    else { add('rock', s + 1, 0, { r: .42, v: g.int(0, 3), mid: 1 }); const sg = side; flies(s - .4, 3, () => sg * .95, 1.2); s += 3.5 + gap * .8; }
  }
  // золотой рой перед самым выходом
  for (let i = 0; i < 9; i++) add('fly', J.L - 13 + i, Math.sin(i * .8) * .5, { g: 1 });
  it.sort((a, b) => a.s - b.s); J.fa = it.filter(i => i.k === 'fly').length;
}
function hazard(add, k, s, sg, g, at, lim) {
  const [a, b] = lim(at(s)), w = sg < 0 ? a : b;
  if (k === 'curtain') add('curtain', s, 0); else if (k === 'gate' || k === 'clot') add(k, s, -w * .8, { sg }); else if (k === 'gear') add('gear', s, 0, { r: .42, ph: g() * 6.28, A: .75 }); else if (k === 'bats') add('bats', s, 0, { r: .34, ph: g() * 6.28, A: .85 });
  else if (k === 'rock') add('rock', s, w * .72, { r: .48, sg, v: g.int(0, 3) }); else add(k, s, w, { sg, ph: g() * 3 });               // maw, spike, beam, lava
}
export const itemU = (i, t) => i.A ? i.u + Math.sin(t * 2.6 + i.ph) * i.A : i.u;
export const isOn = (i, t) => (t * .72 + i.ph) % 1 < .55;                              // лучи и лава то есть, то нет
// заденет ли предмет бур, который пройдёт его на смещении u в момент t
export function hits(i, u, t, thr = 0) {
  switch (i.k) {
    case 'rock': case 'gear': case 'bats': return Math.abs(u - itemU(i, t)) < i.r + .30;
    case 'maw': case 'spike': return u * i.sg > -.16;
    case 'beam': case 'lava': return u * i.sg > -.12 && isOn(i, t);
    case 'gate': case 'clot': return Math.abs(u - i.u) > .42;
    case 'curtain': return thr < .45;
  } return false;
}
export function stepJerk(R, dt, inp, api) {
  const J = R.J, r = J.r, s = R.s; J.t += dt;
  if (J.ph === 'tense') { J.pull = clamp(J.t / (J.slow ? .5 : .75)); if (J.t >= (J.slow ? .5 : .75)) { J.ph = 'fly'; J.v = J.slow ? 2 : 5; J.t0 = J.t; R.ev.push({ t: 'jgo', x: R.x, y: R.y }); } return; }
  let q = onRail(r, J.s, J.u); let jx = inp.x || 0, jy = inp.y || 0; const m = hy(jx, jy); if (m > 1) { jx /= m; jy /= m; }
  const thr = J.slow ? 0 : clamp(jx * q.tx + jy * q.ty, -1, 1), lat = J.slow ? 0 : -jx * q.ty + jy * q.tx; J.th = damp(J.th, Math.abs(thr) < .25 ? 0 : thr, 8, dt); if (inp.boost && !J.slow) J.th = Math.max(J.th, .6);
  const vt = (J.nk ? .56 : 1) * J.vt * (J.th > 0 ? 1 + (s.gyro ? .42 : .3) * J.th : 1 + .55 * J.th), ram = J.t - J.t0 < 1.2 ? 1.6 : 2.4; J.v = damp(J.v, vt, ram, dt); J.maxV = Math.max(J.maxV, J.v);
  // бок: можно выйти за край туннеля и срезать стену
  const fl = Math.max(.05, q.wl - BODY - .02), fr = Math.max(.05, q.wr - BODY - .02), ut = clamp(lat * 1.45, -Math.min(1.7, fl + .55), Math.min(1.7, fr + .55)), ou = J.u; J.u = damp(J.u, ut, 9.5, dt); J.du = (J.u - ou) / dt;
  const s0 = J.s; J.s += J.v * dt; q = onRail(r, J.s, J.u); R.vx = (q.x - R.x) / dt; R.vy = (q.y - R.y) / dt; R.x = q.x; R.y = q.y; R.ang = Math.atan2(-q.ty, -q.tx);
  // срез стен
  const over = J.u < 0 ? -J.u - fl : J.u - fr; if (over > .04 || R.w.solidAt(R.x, R.y)) { const n = R.w.carve(R.x, R.y, .72); if (n) { R.stat.shave += n; if (!s.shave) J.v *= 1 - Math.min(.5, 1.5 * dt * n); if ((J.shT = (J.shT || 0) - dt) <= 0) { J.shT = .06; R.ev.push({ t: 'shave', x: R.x - q.ty * Math.sign(J.u) * .5, y: R.y + q.tx * Math.sign(J.u) * .5 }); } } }
  api.jerkOre(R, over > .04 ? 1.15 : .9); jerkHunt(R, dt);
  // груз на поворотах
  if (!J.slow && J.pods > 0) { const a = J.v * J.v * Math.abs(q.k) / s.grip * (1 + R.tow.length * .07); J.load = a; J.str = Math.max(0, J.str + (a > 1 ? Math.min(3.2, (a - 1) * 3.4) : -1.1) * dt); if (J.str > .42) { J.str = 0; api.tear(R); } } else J.load = 0;
  // предметы
  const it = J.items; while (J.i0 < it.length && it[J.i0].s < J.s - 6) J.i0++;
  for (let n = J.i0; n < it.length; n++) {
    const i = it[n]; if (i.s > J.s + 12) break; if (i.d) continue; if (i.k === 'maw' && i.s < J.s + 9.5 && !i.w) { i.w = J.t; R.ev.push({ t: 'maw', i }); }
    const ds = i.s - J.s; if (i.k === 'fly') { const mg = .58 + (s.mag ? .55 : 0); if (ds < .5 && ds > -.6 - (s.tail ? 3 : 0) && Math.abs(i.u - J.u) < mg + (ds < -.6 ? .3 : 0)) { i.d = 1; J.fl++; J.st++; J.best = Math.max(J.best, J.st); R.stat.fly++; const inc = s.mult * J.q / J.fa * (.62 + Math.min(J.st, 30) * .021) * (1 + .18 * Math.max(0, J.th)) * (i.g ? 1.5 : 1); J.k += inc; R.ev.push({ t: 'fly', i, n: J.st, g: i.g }); } else if (ds < -.7 - (s.tail ? 3 : 0)) { i.d = 2; if (J.st > 4) R.ev.push({ t: 'miss' }); J.st = Math.floor(J.st * .6); } continue; }
    if (i.s <= s0 || i.s > J.s) continue; i.d = 1;
    if (i.k === 'cry') { if (Math.abs(i.u - J.u) < .72) { R.val += R.unit * 1.1; J.k += .004; R.ev.push({ t: 'crush', i, x: R.x, y: R.y }); } else i.d = 2; continue; }
    if (hits(i, J.u, J.t, J.th)) { J.hits++; J.st = 0; J.k = Math.max(1, J.k - (i.k === 'curtain' ? .02 : .055)); J.v *= i.k === 'curtain' ? .5 : .62; if (J.pods) J.str += .16; R.ev.push({ t: 'jhit', i, x: R.x, y: R.y }); if (i.k !== 'curtain') api.hurt(R, .55, i.k, true); } else { R.ev.push({ t: 'near', i, x: R.x, y: R.y }); if (i.k === 'curtain') R.ev.push({ t: 'cut', i, x: R.x, y: R.y }); }
  }
  if (J.s >= J.L - .4) { R.ev.push({ t: 'exit', v: J.v }); api.finish(R); }
}
