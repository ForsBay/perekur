// Оружие: у каждого своя геометрия. Состояние лежит в самом объекте w, отрисовка читает его же
import { clamp, TAU, angDiff } from '../lib/core.js';
import { WEAPONS, EVO, BOSS0, W, F, RUN } from './content.js';
import { ME, SRC, near, nearest, crowd, hurt, boom, hyp, solidAt, losePieces, dropScrap, pickType, ignite, min } from './sim.js';

export const WI = Object.fromEntries(WEAPONS.map((w, i) => [w.id, i]));
const nb = new Int16Array(ME * 2), COUNT = new Set(['nail', 'grinder', 'weld', 'drill', 'mag', 'turret', 'tape', 'foam', 'glue', 'drone']);
export function stat(S, w) {
  if (w.sv === S.mv && w.s) return w.s; const T = WEAPONS[w.i]; let d = 1, cd = 1, n = T.n, a = 1, u = 1, p = T.p; for (let l = 0; l < w.lv - 1; l++) { const q = T.up[l]; d += q.d || 0; cd *= 1 - (q.cd || 0); n += q.n || 0; a += q.a || 0; u += q.u || 0; p += q.p || 0; }
  if (w.evo) { d *= EVO.d; a *= EVO.a; } if (COUNT.has(T.id)) n += S.m.amt; else d *= 1 + .1 * S.m.amt; w.sv = S.mv; return w.s = { d: T.d * d, cd: T.cd * cd * S.m.cd, n, a: a * S.m.area, u: u * S.m.dur, p };
}
export const mkWeapon = (id, lv = 1, evo = false) => ({ i: WI[id], id, lv, evo, cd: .4, a: 0, t: 0, q: 0, ht: new Float32Array(ME), mk: new Uint16Array(ME) });

export function shot(S, o) { if (S.sh.length > 230) return; S.sh.push({ x: 0, y: 0, vx: 0, vy: 0, r: 6, d: 5, p: 1, t: 0, life: 1, src: 0, k: 'nail', kn: 30, h: [], a: 0, ...o }); }
const aim = (S, r) => { const p = S.p, e = nearest(S, p.x, p.y, r); return e < 0 ? null : Math.atan2(S.E.y[e] - p.y, S.E.x[e] - p.x); };
const ready = (w, dt, cd) => { w.cd -= dt; if (w.cd > 0) return false; w.cd += cd; if (w.cd < 0) w.cd = cd * .5; return true; };

const UP = {
  nail(S, w, s, dt) {
    const p = S.p; if (ready(w, dt, s.cd)) w.q = s.n; w.qt = (w.qt || 0) - dt;
    if (w.q > 0 && w.qt <= 0) { const a = aim(S, 440) ?? p.a, b = a + (S.R() - .5) * .16, o = (w.q & 1 ? 1 : -1) * 7; w.q--; w.qt = .055; shot(S, { k: 'nail', x: p.x + Math.cos(b) * 16 - Math.sin(b) * o, y: p.y + Math.sin(b) * 16 + Math.cos(b) * o, vx: Math.cos(b) * 640, vy: Math.sin(b) * 640, a: b, d: s.d, p: s.p, life: .8, src: 0 }); S.ev.push({ t: 'shoot', k: 'nail', x: p.x, y: p.y, a: b }); }
    if (w.evo) { w.a += dt * 3.4; w.t -= dt; if (w.t <= 0) { w.t = .075 * S.m.cd; for (let j = 0; j < 3; j++) { const a = w.a + j * TAU / 3; shot(S, { k: 'nail2', x: p.x, y: p.y, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430, a, d: s.d * .55, p: 2, life: .75, src: 0, pin: .35 }); } } }
  },
  grinder(S, w, s, dt) {
    const p = S.p, E = S.E; w.a += dt * 3.1; w.t += dt; let R = 122 * s.a; if (w.evo) { const c = w.t % 3.4; if (c > 1.8) R *= 1 + 1.55 * Math.sin((c - 1.8) / 1.6 * Math.PI); } w.o = w.o || []; w.o.length = s.n; w.R = R;
    for (let j = 0; j < s.n; j++) { const a = w.a + j / s.n * TAU, x = p.x + Math.cos(a) * R, y = p.y + Math.sin(a) * R; w.o[j] = [x, y]; const c = near(S, x, y, 24 + 4 * s.a, nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (w.ht[e] > S.t || !E.on[e]) continue; w.ht[e] = S.t + s.cd; const dx = E.x[e] - p.x, dy = E.y[e] - p.y, l = hyp(dx, dy) || 1; hurt(S, e, s.d, 1, dx / l * 70, dy / l * 70); if (S.evg < 6) { S.evg++; S.ev.push({ t: 'grind', x: (x + E.x[e]) / 2, y: (y + E.y[e]) / 2, ty: 1 }); } } }
  },
  weld(S, w, s, dt) {
    const p = S.p, E = S.E, R = 235 * s.a; w.pts = w.pts || []; w.cd -= dt; w.rp = Math.min(2.3, (w.rp || 1) + dt * .55); const ok = w.tg >= 0 && w.tid === E.id[w.tg] && E.on[w.tg] && !E.hid[w.tg] && hyp(E.x[w.tg] - p.x, E.y[w.tg] - p.y) < R + 30; if (!ok) { w.tg = nearest(S, p.x, p.y, R); w.tid = E.id[w.tg]; w.rp = 1; }
    if (w.cd > 0) return; w.cd = s.cd * S.m.cd; w.pts.length = 0; if (w.tg < 0) return;
    if (w.evo) { // контур: по одному врагу из каждого сектора, внутри горят все
      const N = Math.min(9, s.n + 3), best = new Int16Array(N).fill(-1), bd = new Float32Array(N); for (let j = 0; j < E.n; j++) { const i = E.act[j]; if (!E.on[i] || E.hid[i]) continue; const dx = E.x[i] - p.x, dy = E.y[i] - p.y, d = hyp(dx, dy); if (d > R * 1.15) continue; const c = ((Math.atan2(dy, dx) + TAU) % TAU) / TAU * N | 0; if (d > bd[c]) { bd[c] = d; best[c] = i; } }
      for (let c = 0; c < N; c++) { const a = (c + .5) / N * TAU; if (best[c] >= 0) w.pts.push(E.x[best[c]], E.y[best[c]]); else w.pts.push(p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60); } w.poly = 1;
      const P = w.pts, l = E.act.slice(0, E.n); for (const i of l) { if (!E.on[i] || E.hid[i]) continue; const x = E.x[i], y = E.y[i]; if (hyp(x - p.x, y - p.y) > R * 1.2 + E.r[i]) continue; let ins = false; for (let a = 0, b = P.length - 2; a < P.length; b = a, a += 2) if ((P[a + 1] > y) !== (P[b + 1] > y) && x < (P[b] - P[a]) * (y - P[a + 1]) / (P[b + 1] - P[a + 1]) + P[a]) ins = !ins; if (ins || best.includes(i)) hurt(S, i, s.d * 1.15, 2); } S.ev.push({ t: 'weld', x: E.x[w.tg], y: E.y[w.tg] }); return;
    }
    w.poly = 0; let x = p.x, y = p.y, e = w.tg, d = s.d * w.rp; const used = new Set(); w.pts.push(x, y); for (let j = 0; j < s.n && e >= 0; j++) { used.add(e); x = E.x[e]; y = E.y[e]; w.pts.push(x, y); hurt(S, e, d, 2); d *= .9; e = nearest(S, x, y, 105 * s.a, i => used.has(i)); } S.ev.push({ t: 'weld', x: w.pts[2], y: w.pts[3] });
  },
  hammer(S, w, s, dt) {
    const p = S.p; w.wv = w.wv || []; if (ready(w, dt, s.cd)) { for (let j = 0; j < (w.evo ? 3 : 1); j++) w.wv.push({ x: p.x, y: p.y, t: -j * .3, R: (165 + j * 45) * s.a, d: s.d * (j ? .7 : 1), id: ++w.q, own: j }); S.ev.push({ t: 'slam', x: p.x, y: p.y, r: 165 * s.a });
      if (w.evo) { w.cr = []; const o = S.R() * TAU; for (let j = 0; j < 6; j++) w.cr.push(o + j * TAU / 6 + (S.R() - .5) * .4); w.ct = .5; w.cx = p.x; w.cy = p.y; w.cl = 360 * s.a; const E = S.E, c = near(S, p.x, p.y, w.cl, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) { const dx = E.x[e] - p.x, dy = E.y[e] - p.y, a = Math.atan2(dy, dx), q = hyp(dx, dy); if (w.cr.some(b => Math.abs(angDiff(a, b)) * q < 22 + E.r[e] && Math.abs(angDiff(a, b)) < 1)) hurt(S, e, s.d * .9, 3); } } } if (w.ct > 0) w.ct -= dt;
    for (let i = w.wv.length - 1; i >= 0; i--) { const v = w.wv[i]; v.t += dt; if (v.t < 0) continue; if (v.own) { v.x = p.x; v.y = p.y; v.own = 0; } v.r = v.t * 470; if (v.r > v.R) { w.wv.splice(i, 1); continue; } const E = S.E, c = near(S, v.x, v.y, v.r + 8, nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (w.mk[e] === v.id || !E.on[e]) continue; const dx = E.x[e] - v.x, dy = E.y[e] - v.y, l = hyp(dx, dy) || 1; if (l + E.r[e] < v.r - 34) continue; w.mk[e] = v.id; hurt(S, e, v.d, 3, dx / l * 260, dy / l * 260); } }
  },
  drill(S, w, s, dt) {
    const p = S.p; if (!ready(w, dt, s.cd * (w.evo ? .92 : 1))) return;
    if (w.evo) { for (let j = 0; j < s.n; j++) { const c = crowd(S, p.x + (S.R() - .5) * 160, p.y + (S.R() - .5) * 160, 330) || { x: p.x + Math.cos(p.a) * 140, y: p.y + Math.sin(p.a) * 140 }; const x = c.x + (S.R() - .5) * 40, y = c.y + (S.R() - .5) * 40; S.ev.push({ t: 'tunnel', x: p.x, y: p.y, x2: x, y2: y }); S.later.push({ t: .42 + j * .12, f: () => { S.zn.push({ k: 'bore', x, y, r: 60 * s.a, t: 0, dur: 1.25 * s.u, tick: .12, n: 0, d: s.d * .62, src: 4, pull: 90 }); S.ev.push({ t: 'bore', x, y, r: 60 * s.a }); } }); } return; }
    const c = crowd(S, p.x, p.y, 360), a = c ? Math.atan2(c.y - p.y, c.x - p.x) : p.a; for (let j = 0; j < s.n; j++) { const b = a + (j - (s.n - 1) / 2) * .38; shot(S, { k: 'drill', x: p.x + Math.cos(b) * 20, y: p.y + Math.sin(b) * 20, vx: Math.cos(b) * 350, vy: Math.sin(b) * 350, a: b, r: 17 * s.a, d: s.d, p: 9999, life: 1.45 * s.u, src: 4, tk: .13, ht: {}, s: s.a }); } S.ev.push({ t: 'shoot', k: 'drill', x: p.x, y: p.y, a });
  },
  mag(S, w, s, dt) {
    const p = S.p, E = S.E; w.h = w.h || []; if (ready(w, dt, s.cd)) { const used = new Set(w.h.map(h => h.e)); for (let j = 0; j < s.n; j++) { let b = -1, bv = 0; const c = near(S, p.x, p.y, 270 * s.a, nb); for (let q = 0; q < c; q++) { const e = nb[q], d = hyp(E.x[e] - p.x, E.y[e] - p.y); if (used.has(e) || E.own[e] >= 0 || d < 60) continue; const v = Math.min(E.hp[e], 400) * (E.k[e] === F.thief ? 6 : 1) + d * .04; if (v > bv) { bv = v; b = e; } } if (b < 0) break; used.add(b); w.h.push({ e: b, id: E.id[b], t: 0, st: 0, x: p.x, y: p.y, heavy: E.big[b] || E.own[b] >= 0 }); S.ev.push({ t: 'grab', x: E.x[b], y: E.y[b] }); } }
    for (let i = w.h.length - 1; i >= 0; i--) {
      const h = w.h[i], e = h.e; h.t += dt; if (!E.on[e] || E.id[e] !== h.id) { w.h.splice(i, 1); continue; }
      if (h.st === 0) { const k = Math.min(1, h.t / .13); h.x = p.x + (E.x[e] - p.x) * k; h.y = p.y + (E.y[e] - p.y) * k; if (k >= 1) { h.st = 1; h.t = 0; if (h.heavy) { hurt(S, e, s.d * 1.7, 5); for (let j = 0; j < 2; j++) dropScrap(S, E.x[e], E.y[e], S.R() * 9 | 0, 1 + min(S) * .55); w.h.splice(i, 1); } } continue; }
      if (h.st === 1) { const dx = p.x - E.x[e], dy = p.y - E.y[e], d = hyp(dx, dy) || 1, v = 720 * dt; E.stun[e] = .3; if (d > 44) { E.x[e] += dx / d * Math.min(v, d - 40); E.y[e] += dy / d * Math.min(v, d - 40); h.x = E.x[e]; h.y = E.y[e]; if (h.t < 1.2) continue; }
        if (w.evo) { const c = crowd(S, p.x, p.y, 380, 90), a = c ? Math.atan2(c.y - p.y, c.x - p.x) : p.a; const k = E.k[e], hp = E.hp[e]; shot(S, { k: 'toss', x: E.x[e], y: E.y[e], vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, a, r: 26 * s.a, d: s.d * .9 + Math.min(hp, s.d * 4) * .35, p: 9999, life: .62, src: 5, kn: 170, end: 100 * s.a, fk: k }); hurt(S, e, s.d * 2.2, 5); if (E.on[e]) { E.kx[e] = Math.cos(a) * 500; E.ky[e] = Math.sin(a) * 500; } S.ev.push({ t: 'whip', x: p.x, y: p.y, a }); }
        else { hurt(S, e, s.d * .8, 5); boom(S, E.x[e], E.y[e], 64 * s.a, s.d * .7, 5, 200, { t: 'slam' }); } w.h.splice(i, 1); }
    }
  },
  torch(S, w, s, dt) {
    const p = S.p, E = S.E; w.t += dt; const on = 2.3 * s.u, L = w.L = 150 * s.a; if (w.evo) { w.a += dt * 2.3; w.on = 1; w.cone = 2; } else { w.cone = 1; w.on = w.t % (on + .85 * S.m.cd) < on ? 1 : 0; w.r2 = (w.r2 || 0) - dt; if (w.r2 <= 0) { w.r2 = .2; const c = crowd(S, p.x, p.y, L + 60); w.ta = c ? Math.atan2(c.y - p.y, c.x - p.x) : p.a; } const d = angDiff(w.a, w.ta ?? p.a); w.a += clamp(d, -4.2 * dt, 4.2 * dt); }
    w.cd -= dt; if (!w.on || w.cd > 0) return; w.cd = s.cd; const c = near(S, p.x, p.y, L, nb); for (let q = 0; q < c; q++) { const e = nb[q], a = Math.atan2(E.y[e] - p.y, E.x[e] - p.x), d = hyp(E.x[e] - p.x, E.y[e] - p.y); let hit = false; for (let k = 0; k < w.cone; k++) if (Math.abs(angDiff(w.a + k * Math.PI, a)) < .46 + E.r[e] / Math.max(30, d) * .6) hit = true; if (!hit) continue; ignite(E, e, s.d * 1.5, 2.4, 6); hurt(S, e, s.d, 6, Math.cos(a) * 14, Math.sin(a) * 14); }
    if (w.evo) { w.z = (w.z || 0) - 1; if (w.z <= 0) { w.z = 4; for (let k = 0; k < 2; k++) S.zn.push({ k: 'fire', x: p.x + Math.cos(w.a + k * Math.PI) * L * .85, y: p.y + Math.sin(w.a + k * Math.PI) * L * .85, r: 36 * s.a, t: 0, dur: 1.6 * s.u, tick: .3, n: 0, d: s.d * .9, src: 6 }); } }
  },
  turret(S, w, s, dt) {
    const p = S.p, E = S.E, T = w.tr = w.tr || []; if (ready(w, dt, s.cd / Math.sqrt(s.n))) { const a = w.pa = (w.pa ?? p.a + Math.PI) + 2.2, far = w.evo ? 128 : 94; T.push({ x: clamp(p.x + Math.cos(a) * far, 20, W - 20), y: clamp(p.y + Math.sin(a) * far, 20, W - 20), t: 0, life: 8.5 * s.u, c: .3, a, f: 0 }); while (T.length > s.n) T.shift(); S.ev.push({ t: 'place', x: p.x, y: p.y }); }
    for (let i = T.length - 1; i >= 0; i--) { const t = T[i]; t.t += dt; t.f = Math.max(0, t.f - dt); if (t.t > t.life) { T.splice(i, 1); continue; } if ((t.c -= dt) > 0 || t.t < .3) continue; const e = nearest(S, t.x, t.y, 285 * Math.sqrt(s.a)); if (e < 0) { t.c = .15; continue; } t.c = .27 * S.m.cd; t.a = Math.atan2(E.y[e] - t.y, E.x[e] - t.x); t.f = .1; shot(S, { k: 'bit', x: t.x + Math.cos(t.a) * 16, y: t.y + Math.sin(t.a) * 16, vx: Math.cos(t.a) * 600, vy: Math.sin(t.a) * 600, a: t.a, d: s.d, p: s.p + 1, life: .6, src: 7 }); S.ev.push({ t: 'shoot', k: 'bit', x: t.x, y: t.y, a: t.a }); }
    if (w.evo && T.length > 1) { w.lz = (w.lz || 0) - dt; if (w.lz <= 0) { w.lz = .16; const m = T.length > 2 ? T.length : 1; for (let i = 0; i < m; i++) lineHit(S, T[i], T[(i + 1) % T.length], 12, s.d * .85, 7); } }
  },
  chain(S, w, s, dt) {
    const p = S.p, E = S.E, L = w.Ln = (w.evo ? 160 : 132) * s.a, N = s.n + (w.evo ? 0 : 0); w.b = w.b || []; while (w.b.length < N) w.b.push({ x: p.x + (w.b.length ? -L : L), y: p.y, vx: 0, vy: 0, bt: 0 }); w.b.length = N; w.r = (w.evo ? 33 : 27) * Math.sqrt(s.a);
    for (let j = 0; j < N; j++) { const b = w.b[j]; let dx = b.x - p.x, dy = b.y - p.y, d = hyp(dx, dy) || 1; const tx = -dy / d, ty = dx / d; b.vx += tx * 900 * dt; b.vy += ty * 900 * dt; const f = Math.exp(-1.9 * dt); b.vx *= f; b.vy *= f; b.vx += dx / d * 260 * dt; b.vy += dy / d * 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; dx = b.x - p.x; dy = b.y - p.y; d = hyp(dx, dy) || 1;
      if (d > L) { b.x = p.x + dx / d * L; b.y = p.y + dy / d * L; const vr = ((b.vx - p.vx) * dx + (b.vy - p.vy) * dy) / d; if (vr > 0) { b.vx -= dx / d * vr; b.vy -= dy / d * vr; } } if (N > 1 && !j) { const o = w.b[1], ox = o.x - b.x, oy = o.y - b.y, od = hyp(ox, oy) || 1; if (od < L * 1.5) { o.vx += ox / od * 500 * dt; o.vy += oy / od * 500 * dt; b.vx -= ox / od * 500 * dt; b.vy -= oy / od * 500 * dt; } }
      const v = b.v = hyp(b.vx, b.vy), k = clamp(v / 300, .9, 2.2); b.bt -= dt; const c = near(S, b.x, b.y, w.r, nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (!E.on[e] || w.ht[e] > S.t) continue; w.ht[e] = S.t + s.cd; hurt(S, e, s.d * k, 8, b.vx / (v || 1) * 190 * k, b.vy / (v || 1) * 190 * k); S.ev.push({ t: 'thud', x: E.x[e], y: E.y[e], k }); if (w.evo && b.bt <= 0) { b.bt = .3; const x = b.x, y = b.y; boom(S, x, y, 74 * s.a, s.d * .8, 8, 160, { t: 'slam' }); break; } } }
  },
  tape(S, w, s, dt) {
    const p = S.p, E = S.E; w.wh = w.wh || []; const L = w.L = (w.evo ? 250 : 232) * s.a; if (ready(w, dt, s.cd)) { if (w.evo) { w.wh.push({ a0: aim(S, 400) ?? p.a, sw: TAU * (w.q % 2 ? 1 : -1), t: 0, dur: .44, id: ++w.q }); } else { const a = aim(S, L + 60) ?? p.a; for (let j = 0; j < s.n; j++) w.wh.push({ a0: a + [0, Math.PI, Math.PI / 2, -Math.PI / 2, .8, -2.4][j % 6] - .55, sw: 1.1, t: -j * .07, dur: .17, id: ++w.q }); } S.ev.push({ t: 'whip', x: p.x, y: p.y, a: p.a }); }
    for (let i = w.wh.length - 1; i >= 0; i--) { const h = w.wh[i]; h.t += dt; if (h.t < 0) continue; if (h.t > h.dur + .1) { w.wh.splice(i, 1); continue; } const k0 = Math.min(1, Math.max(0, h.t - dt) / h.dur), k1 = Math.min(1, h.t / h.dur), a0 = h.a0 + h.sw * k0, da = h.sw * (k1 - k0); h.a = h.a0 + h.sw * k1; h.L = L; if (!da) continue;
      const c = near(S, p.x, p.y, L, nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (w.mk[e] === h.id || !E.on[e]) continue; const dx = E.x[e] - p.x, dy = E.y[e] - p.y, l = hyp(dx, dy) || 1, r = E.r[e] / Math.max(l, 20) + .06; let u = angDiff(a0, Math.atan2(dy, dx)) * Math.sign(h.sw); if (u < -r) u += TAU; if (u > Math.abs(da) + r) continue; w.mk[e] = h.id; const kill = w.evo && E.k[e] < BOSS0 && !E.el[e] && E.hp[e] < E.mx[e] * .22; hurt(S, e, kill ? E.hp[e] + 1 : s.d, 9, -dx / l * 110, -dy / l * 110); if (kill) S.ev.push({ t: 'exec', x: E.x[e], y: E.y[e] }); } }
  },
  foam(S, w, s, dt) {
    const p = S.p; if (ready(w, dt, s.cd)) for (let j = 0; j < s.n; j++) { const c = crowd(S, p.x + (S.R() - .5) * 120, p.y + (S.R() - .5) * 120, 270) || { x: p.x + Math.cos(p.a) * 100, y: p.y + Math.sin(p.a) * 100 }; const x = clamp(c.x + (S.R() - .5) * 50, 0, W), y = clamp(c.y + (S.R() - .5) * 50, 0, W); S.ev.push({ t: 'lob', k: 'foam', x: p.x, y: p.y, x2: x, y2: y, d: .4 + j * .08 }); S.later.push({ t: .4 + j * .08, f: () => { S.zn.push({ k: 'foam', x, y, r: 58 * s.a, t: 0, dur: 3.5 * s.u, tick: .35, n: 0, d: s.d, src: 10, slow: .48, pin: w.evo, grow: w.evo ? 1.35 : 1.1 }); S.ev.push({ t: 'splash', k: 'foam', x, y }); } }); }
  },
  glue(S, w, s, dt) {
    const p = S.p, E = S.E, M = w.m = w.m || []; if (ready(w, dt, s.cd)) for (let j = 0; j < s.n; j++) { const a = S.R() * TAU, d = s.n > 1 ? 20 + S.R() * 46 : 6; M.push({ x: clamp(p.x + Math.cos(a) * d, 10, W - 10), y: clamp(p.y + Math.sin(a) * d, 10, W - 10), t: 0, e: -1, s: 1, b: 0 }); if (M.length > 34) M.shift(); }
    for (let i = M.length - 1; i >= 0; i--) { const m = M[i]; m.t += dt; if (m.e < 0) { if (m.t < .3) continue; const c = near(S, m.x, m.y, 26 * s.a, nb); if (c) { m.e = nb[0]; m.id = E.id[m.e]; m.b = .55; S.ev.push({ t: 'latch', x: m.x, y: m.y }); } else if (m.t > 16) M.splice(i, 1); continue; } if (E.on[m.e] && E.id[m.e] === m.id) { m.x = E.x[m.e]; m.y = E.y[m.e]; } if ((m.b -= dt) > 0) continue; M.splice(i, 1); const R = 70 * s.a * m.s; if (w.evo && m.s === 1) for (let j = 0; j < 3; j++) { const a = j * TAU / 3 + S.R(), d = 70 + S.R() * 50; M.push({ x: clamp(m.x + Math.cos(a) * d, 10, W - 10), y: clamp(m.y + Math.sin(a) * d, 10, W - 10), t: .1, e: -1, s: .72, b: 0 }); } boom(S, m.x, m.y, R, s.d * (m.s < 1 ? .5 : 1), 11, 170, { t: 'glue' }); }
  },
  press(S, w, s, dt) {
    const p = S.p, E = S.E; w.w = w.w || []; if (ready(w, dt, s.cd)) { const c = crowd(S, p.x, p.y, 300), a = c ? Math.atan2(c.y - p.y, c.x - p.x) : p.a; w.w.push({ x: p.x, y: p.y, a, t: 0, dur: .8, hw: 74 * s.a, d0: 34, d1: 255, dir: 1, dd: s.d }); if (w.evo) w.w.push({ x: p.x, y: p.y, a, t: 0, dur: .8, hw: 74 * s.a, d0: 455, d1: 262, dir: -1, dd: s.d }); S.ev.push({ t: 'press', x: p.x, y: p.y, a }); }
    for (let i = w.w.length - 1; i >= 0; i--) { const h = w.w[i]; h.t += dt; const k = Math.min(1, h.t / h.dur), q = k * k * (3 - 2 * k), d = h.d = h.d0 + (h.d1 - h.d0) * q, ca = Math.cos(h.a), sa = Math.sin(h.a), end = k >= 1 && !h.end; if (h.t > h.dur + .22) { w.w.splice(i, 1); continue; } if (h.end) continue; if (end) h.end = 1;
      const c = near(S, h.x + ca * d, h.y + sa * d, h.hw + 30, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) { if (!E.on[e]) continue; const dx = E.x[e] - h.x, dy = E.y[e] - h.y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, g = (u - d) * h.dir; if (Math.abs(v) > h.hw + E.r[e] * .5 || g < -30 || g > E.r[e] + 12) continue; if (!E.big[e] && E.own[e] < 0) { const t = d + h.dir * (E.r[e] + 11); E.x[e] += ca * (t - u); E.y[e] += sa * (t - u); E.stun[e] = Math.max(E.stun[e], .12); } if (end) hurt(S, e, h.dd * (w.evo ? 1.5 : 1.1), 12, ca * 90 * h.dir, sa * 90 * h.dir); else if (w.ht[e] < S.t) { w.ht[e] = S.t + .3; hurt(S, e, h.dd * .42, 12); } } if (end) S.ev.push({ t: 'crush', x: h.x + ca * d, y: h.y + sa * d, a: h.a, w: h.hw }); }
  },
  drone(S, w, s, dt) {
    const p = S.p, D = S.D; w.a += dt * 1.6; w.dr = w.dr || { x: p.x, y: p.y, a: 0 }; const r = w.dr; if (!w.run) { const tx = p.x + Math.cos(w.a) * 54, ty = p.y + Math.sin(w.a) * 54; r.x += (tx - r.x) * Math.min(1, 5 * dt); r.y += (ty - r.y) * Math.min(1, 5 * dt); r.a = w.a + 1.57; w.cd -= dt; if (w.cd <= 0) { const c = crowd(S, p.x, p.y, 340); if (!c) { w.cd = .3; return; } w.cd = s.cd; const a = Math.atan2(c.y - r.y, c.x - r.x), n = s.n, g = 50 * s.a; w.run = { a, x: c.x - Math.cos(a) * g * (n - 1) / 2, y: c.y - Math.sin(a) * g * (n - 1) / 2, n, g, i: 0, st: 0 }; S.ev.push({ t: 'fly', x: r.x, y: r.y }); } return; }
    const q = w.run, tx = q.x + Math.cos(q.a) * q.g * q.i, ty = q.y + Math.sin(q.a) * q.g * q.i, dx = tx - r.x, dy = ty - r.y, d = hyp(dx, dy), v = 640 * dt; if (d > 4) r.a = Math.atan2(dy, dx);
    if (d <= v) { r.x = tx; r.y = ty; const bomb = (x, y, k) => { S.ev.push({ t: 'bomb', x, y }); S.later.push({ t: .26, f: () => boom(S, x, y, 48 * s.a, s.d * k, 13, 150, { t: 'bomb' }) }); }; bomb(tx, ty, 1); if (w.evo) for (const o of [-1, 1]) bomb(tx - Math.sin(q.a) * 84 * o * s.a, ty + Math.cos(q.a) * 84 * o * s.a, .75); if (++q.i >= q.n) w.run = null; } else { r.x += dx / d * v; r.y += dy / d * v; } if (w.evo) for (let i = 0; i < D.n; i++) if (D.k[i] < 4 && !D.fly[i] && hyp(D.x[i] - r.x, D.y[i] - r.y) < 120) D.fly[i] = 1;
  },
};
export function lineHit(S, a, b, w, d, src) { const E = S.E, dx = b.x - a.x, dy = b.y - a.y, L = hyp(dx, dy) || 1, c = near(S, (a.x + b.x) / 2, (a.y + b.y) / 2, L / 2, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) { const x = E.x[e] - a.x, y = E.y[e] - a.y, u = (x * dx + y * dy) / L, v = Math.abs(-x * dy + y * dx) / L; if (u > 0 && u < L && v < w + E.r[e]) hurt(S, e, d, src); } }
export function stepWeapons(S, dt) { for (const w of S.w) UP[w.id](S, w, stat(S, w), dt); }

export function stepShots(S, dt) {
  const E = S.E, L = S.sh; for (let i = L.length - 1; i >= 0; i--) {
    const s = L[i]; s.t += dt; let dead = s.t > s.life; let v = 1; if (!dead) { const c = near(S, s.x, s.y, s.r, nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (!E.on[e]) continue; if (s.tk) { v = Math.min(v, E.big[e] ? .35 : .62); if ((s.ht[e] || 0) > S.t) continue; s.ht[e] = S.t + s.tk; } else { if (s.h.includes(e)) continue; s.h.push(e); if (s.h.length > 12) s.h.shift(); } const l = hyp(s.vx, s.vy) || 1; hurt(S, e, s.d, s.src, s.vx / l * s.kn, s.vy / l * s.kn); if (s.pin && E.k[e] < BOSS0) E.stun[e] = Math.max(E.stun[e], s.pin); if (--s.p <= 0) { dead = true; break; } } }
    s.x += s.vx * dt * v; s.y += s.vy * dt * v; if (s.x < 0 || s.y < 0 || s.x > W || s.y > W || (s.k !== 'drill' && s.k !== 'shard' && solidAt(S, s.x, s.y))) { dead = true; S.ev.push({ t: 'spark', x: s.x, y: s.y }); }
    if (dead) { L[i] = L[L.length - 1]; L.pop(); if (s.end) boom(S, s.x, s.y, s.end, s.d, s.src, 240, { t: 'slam' }); }
  }
}
// свои места на полу: огонь, пена, холод, краска, воронка, бур
export function stepZones(S, dt) {
  const E = S.E; for (let i = S.zn.length - 1; i >= 0; i--) { const z = S.zn[i]; z.t += dt; if (z.t > z.dur) { S.zn.splice(i, 1); if (z.end) z.end(S, z); continue; }
    if (z.pull) { const c = near(S, z.x, z.y, z.r * (z.pr || 1.5), nb); for (let q = 0; q < c; q++) { const e = nb[q]; if (E.big[e] || E.own[e] >= 0) continue; const dx = z.x - E.x[e], dy = z.y - E.y[e], d = hyp(dx, dy) || 1, v = Math.min(d, z.pull * dt / (E.el[e] ? 2 : 1)); E.x[e] += dx / d * v; E.y[e] += dy / d * v; } }
    if (z.t < z.n) continue; z.n = z.t + z.tick; const r = z.r * (z.grow ? 1 + (z.grow - 1) * z.t / z.dur : 1), c = near(S, z.x, z.y, r, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) { if (z.slow) { E.slow[e] = Math.max(E.slow[e], z.tick + .15); E.sk[e] = z.slow; } if (z.pin && E.k[e] < BOSS0) E.pin[e] = 40; if (z.paint) E.pnt[e] = 5; if (z.burn) ignite(E, e, z.burn, 2, z.src); if (z.d) hurt(S, e, z.d, z.src, 0, 0); } }
}
