// Автобот: играет сам для проверки баланса (dev/swarm_sim.mjs) и для отладки в браузере
import { clamp, TAU, angDiff } from '../lib/core.js';
import { FOES, F, BOSS0, WEAPONS, ITEMS, W, NODES, RUN } from './content.js';
import { near, crowd, inHaz, hyp, ME, solidAt } from './sim.js';
const nb = new Int16Array(ME * 2), N = 16;
// skill 0 новичок, 1 средний, 2 сильный. throws: false никогда не бросает, stand: стоит на месте
export const SKILL = [{ every: .42, see: .25, look: 150, thN: 22, thP: .05, wob: .5, aim: .6 }, { every: .2, see: .8, look: 210, thN: 46, thP: .5, wob: .15, aim: .2 }, { every: .2, see: 1, look: 210, thN: 46, thP: .8, wob: .08, aim: .05 }];
const SMART = { plate: 1.2, bit: .9, oil: .9, box: .9, lens: .5, tar: .6, twin: .3 };   // сильный игрок собирает связку, а не что попало
export function mkBot(skill = 1, o = {}) { return { k: SKILL[skill], s: skill, t: 0, mx: 0, my: 0, thT: 1, R: Math.random, ...o }; }
export function think(S, B, dt) {
  const out = { mx: 0, my: 0, th: null }, p = S.p, E = S.E, R = S.R, K = B.k; if (B.stand) return out; B.t -= dt; B.thT -= dt;
  if (B.t <= 0) { B.t = K.every * (.8 + R() * .4); const c = near(S, p.x, p.y, K.look, nb), n = S.ring.n, arm = Math.min(1, n / 40), sp = p.sp || 140; let best = -1e9, ba = 0, bs = 1; const low = p.hp / S.m.hp;
    let gx = 0, gy = 0, gw = 0; const D = S.D; for (let i = 0; i < D.n; i++) { const dx = D.x[i] - p.x, dy = D.y[i] - p.y, d = hyp(dx, dy); if (d > 420 || d < 5) continue; const k = D.k[i], v = k === 0 ? 1 : k === 1 ? (n < S.m.cap * .8 ? .7 : 0) : k === 3 ? (low < .7 ? 14 : 1) : k === 4 ? 12 : k === 5 ? 5 : k === 6 ? (B.s ? 3 : 0) : 2, w = v / (d + 40); gx += dx / d * w * 60; gy += dy / d * w * 60; gw += w; }
    if (S.job?.k === 'haul') { const J = S.job, d = hyp(J.x - p.x, J.y - p.y), tx = d > 60 ? J.x : J.g.x, ty = d > 60 ? J.y : J.g.y, q = hyp(tx - p.x, ty - p.y) || 1, w = B.s ? 2.6 : 1; gx += (tx - p.x) / q * w; gy += (ty - p.y) / q * w; } if (B.s > 0) for (const q of S.sw) if (q.cd <= 0 && c > 9) { const d = hyp(q.x - p.x, q.y - p.y); if (d < 260) { gx += (q.x - p.x) / d * 1.5; gy += (q.y - p.y) / d * 1.5; } }
    const bo = S.bo.find(b => E.on[b.i]); if (bo && B.s) { const dx = E.x[bo.i] - p.x, dy = E.y[bo.i] - p.y, d = hyp(dx, dy) || 1, w = d > 260 ? 1.4 : d < 170 ? -1.6 : 0; gx += dx / d * w; gy += dy / d * w; } const gl = hyp(gx, gy); if (gl > 3) { gx *= 3 / gl; gy *= 3 / gl; }
    for (let a = 0; a <= N; a++) { const stay = a === N, an = a / N * TAU, cx = stay ? 0 : Math.cos(an), cy = stay ? 0 : Math.sin(an); let s = stay ? -.4 : cx * gx + cy * gy + (cx * B.mx + cy * B.my) * .35; for (const T of [.22, .55]) { const x = p.x + cx * sp * T, y = p.y + cy * sp * T;
        for (let j = 0; j < c; j++) { const e = nb[j], k = E.k[e]; if (k === F.gold || (k === F.mimic && !E.st[e])) continue; const ex = E.x[e] + E.vx[e] * T * .8, ey = E.y[e] + E.vy[e] * T * .8, d = hyp(ex - x, ey - y) - E.r[e] - 13; if (d < 90) { const big = E.big[e] || E.el[e] || E.dmg[e] > 20; s -= (big ? 5 : 1.5) * (1 - arm * (big ? .35 : .72)) * (E.dmg[e] / 10) * (d < 6 ? 2.2 : 26 / (d + 14)) * (T < .3 ? 1 : .7); } }
        if (B.s === 0 ? R() < K.see : true) for (const h of S.hz) { if (h.k === 'p') { if (inHaz(h, x, y, 0)) s -= 1; continue; } const left = h.tel - h.t; if (left > 1.1 && h.k !== 'r') continue; if (K.see < 1 && h.t < .25) continue; const q = h.k === 'r' ? 24 : 16; if (inHaz(h.k === 'r' ? { ...h, f: Math.min(1, Math.max(0, h.t + T - h.tel) / h.dur) } : h.om ? { ...h, a: h.a + h.om * T } : h, x, y, q)) s -= 9 * (h.dmg || 8) / 14 + (left < .5 ? 5 : 1); }
        for (const f of S.fs) { const fx = f.x + f.vx * T, fy = f.y + f.vy * T; if (hyp(fx - x, fy - y) < 26) s -= 2.2 * (1 - arm * .6) * K.see; } for (const q of S.pools) if (q.k === 'lava' && hyp(q.x - x, q.y - y) < q.r + 12) s -= 12; if (S.fk && Math.abs(S.fk.dx ? S.fk.y - y : S.fk.x - x) < 56) s -= 8 * K.see;
        const m = 150; if (x < m) s -= (m - x) / 40; if (y < m) s -= (m - y) / 40; if (x > W - m) s -= (x - W + m) / 40; if (y > W - m) s -= (y - W + m) / 40; if (!stay && solidAt(S, x, y)) s -= 2.5; } s += (R() - .5) * K.wob * 3; if (s > best) { best = s; ba = an; bs = stay ? 0 : 1; } }
    B.mx = Math.cos(ba) * bs; B.my = Math.sin(ba) * bs; }
  out.mx = B.mx; out.my = B.my;
  if (B.throws !== false && B.thT <= 0 && S.ring.n >= 8) { B.thT = K.every; const n = S.ring.n, bo = S.bo.find(b => E.on[b.i] && !E.hid[b.i]); let go = null; if (bo && B.s) { const d = hyp(E.x[bo.i] - p.x, E.y[bo.i] - p.y), op = bo.open || bo.puff > .15 || bo.mouth || (bo.n === 5 && bo.shield) || (bo.n === 4 && n > 45); if (n >= 25 && op && d < 300 && R() < (B.s > 1 ? .9 : .4)) go = [E.x[bo.i] + E.vx[bo.i] * .2 - p.x, E.y[bo.i] + E.vy[bo.i] * .2 - p.y]; }
    if (!go) { const need = Math.min(K.thN, S.m.cap * .7), c = crowd(S, p.x, p.y, 300, 0), press = near(S, p.x, p.y, 95, nb), danger = B.s && p.hp < S.m.hp * .4 && press > 6 && n > 18; if (c && (danger || (n >= need && (c.n >= (K.thC || 7 + B.s * 2) || n > S.m.cap * .92 || S.latch))) && R() < K.thP) go = [c.x - p.x, c.y - p.y]; }
    if (go) { const a = Math.atan2(go[1], go[0]) + (R() - .5) * K.aim * 2; out.th = { x: Math.cos(a), y: Math.sin(a) }; B.thT = .8; } }
  return out;
}
export function pick(S, B, cards) {
  if (B.s === 0 && !B.focus) return cards[S.R() * cards.length | 0]; const need = new Set(S.w.map(w => WEAPONS[w.i].need)); let b = cards[0], bv = -1; for (const c of cards) { let v = S.R() * 1.2; if (c.k === 'evo') v += 100; else if (c.k === 'w') v += c.new ? (S.w.length < 3 ? 3 : S.lvl > 14 ? 1.6 : .8) : 2.6 + c.lv * .22; else if (c.k === 'i') v += c.new && need.has(c.id) ? 2.8 : c.new ? 1.5 : need.has(c.id) && c.lv <= RUN.evoI ? 2.9 : 1.9; if (B.s > 1) { if (c.k === 'w') v += c.new ? (S.w.length < 4 ? .6 : -2) : .5; else if (c.k === 'i') v += (SMART[c.id] || 0) + (need.has(c.id) && c.lv <= RUN.evoI ? .6 : 0); } if (c.id === B.focus) v += 60; if (B.focus && c.k === 'i' && c.new && WEAPONS.find(w => w.id === B.focus).need === c.id) v += 40; if (v > bv) { bv = v; b = c; } } return b;
}
// уровни дерева для бота: доля от всех уровней, дешёвые раньше
export function treeAt(k) { const t = {}, l = NODES.flatMap(n => Array.from({ length: n.n }, (_, i) => ({ id: n.id, c: n.c * n.g ** i }))).sort((a, b) => a.c - b.c); for (const x of l.slice(0, Math.round(l.length * k))) t[x.id] = (t[x.id] || 0) + 1; return t; }
