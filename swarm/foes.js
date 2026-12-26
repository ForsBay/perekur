// Поведение железок. Каждая функция задаёт желаемую скорость и своё состояние st/t/c
import { clamp, TAU, angDiff } from '../lib/core.js';
import { FOES, F, BOSS0, RUN, RING, W } from './content.js';
import { near, hurt, hitPlayer, hazard, foeShot, delPiece, breakPiece, collide, pushed, topple, kill0, hyp, min, SRC, ME, CELL, GN, boom } from './sim.js';

const nb = new Int16Array(ME * 2), V = [0, 0]; const go = (a, v) => { V[0] = Math.cos(a) * v; V[1] = Math.sin(a) * v; };
const FLY = new Set([F.screw, F.thief, F.lamp, F.gold, F.seg]);
const A = {
  nut(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; if (!E.st[i]) { if (E.t[i] <= 0) { E.st[i] = 1; E.t[i] = .42; E.a[i] = Math.atan2(ny, nx) + (S.R() - .5) * .5; } } else { go(E.a[i], sp * 1.95); E.z[i] = Math.sin((1 - E.t[i] / .42) * Math.PI) * 24; if (E.t[i] <= 0) { E.st[i] = 0; E.z[i] = 0; E.t[i] = .36; } } },
  screw(S, E, i, dt, p, nx, ny, d, sp) { const a = Math.atan2(ny, nx), q = angDiff(E.a[i], a); if (Math.abs(q) < 1.5) E.a[i] += clamp(q, -.55 * dt, .55 * dt); go(E.a[i], sp); E.z[i] = 14 + Math.sin(S.t * 7 + i) * 3; if (S.t - E.born[i] > 8 && d > 620) kill0(S, i); },
  bolt(S, E, i, dt, p, nx, ny, d, sp) {
    E.t[i] -= dt; const st = E.st[i]; if (st === 0) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); E.c[i] -= dt; if (E.c[i] <= 0 && d > 110 && d < 520 && S.digs < 2 + S.t / 150) { S.digs++; E.ox[i] = (S.R() - .5) * 90; E.oy[i] = (S.R() - .5) * 90; E.st[i] = 1; E.t[i] = .4; S.ev.push({ t: 'dig', x: E.x[i], y: E.y[i] }); } }
    else if (st === 1) { E.z[i] = -30 * (1 - E.t[i] / .4); if (E.t[i] <= 0) { E.st[i] = 2; E.hid[i] = 1; E.t[i] = 1.9; } }
    else if (st === 2) { const tx = p.x + p.vx * .3 + E.ox[i] - E.x[i], ty = p.y + p.vy * .3 + E.oy[i] - E.y[i], q = hyp(tx, ty); E.a[i] = Math.atan2(ty, tx); go(E.a[i], 175); if (q < 26 || E.t[i] <= 0) { E.st[i] = 3; E.t[i] = .75; hazard(S, { k: 'c', x: E.x[i], y: E.y[i], r: 36, tel: .75, dmg: E.dmg[i], own: i, fx: 'emerge' }); } }
    else { E.z[i] = -30 * Math.min(1, E.t[i] / .4); if (E.t[i] <= 0) { E.st[i] = 0; E.hid[i] = 0; E.z[i] = 0; E.c[i] = 6 + S.R() * 4; } }
  },
  gas(S, E, i, dt, p, nx, ny, d, sp) { E.a[i] = Math.atan2(ny, nx) + Math.sin(S.t * 3 + i) * .35; go(E.a[i], sp * (d < 170 ? 1.45 : 1)); },
  stapler(S, E, i, dt, p, nx, ny, d, sp) {
    E.a[i] = Math.atan2(ny, nx); E.t[i] -= dt; if (E.st[i]) { if (E.t[i] <= 0) { const n = E.st[i]; foeShot(S, E.x[i], E.y[i], E.a[i] + (n - 2) * .13, 225, E.dmg[i], 'staple'); S.ev.push({ t: 'foeshot', x: E.x[i], y: E.y[i], a: E.a[i] }); if (n >= 3) { E.st[i] = 0; E.c[i] = 2.5 + S.R(); } else { E.st[i]++; E.t[i] = .1; } } return; }
    const q = d > 230 ? 1 : d < 165 ? -1 : 0; V[0] = nx * sp * q - ny * sp * .45 * (i & 1 ? 1 : -1); V[1] = ny * sp * q + nx * sp * .45 * (i & 1 ? 1 : -1); if ((E.c[i] -= dt) <= 0 && d < 330) { E.st[i] = 1; E.t[i] = .5; }
  },
  thief(S, E, i, dt, p, nx, ny, d, sp) {
    const R = S.ring; E.z[i] = 20 + Math.sin(S.t * 4 + i) * 4; E.a[i] = Math.atan2(ny, nx); if (E.u[i] >= 14) { E.a[i] += Math.PI; go(E.a[i], sp * 1.5); if (d > 640) kill0(S, i); return; }
    const want = R.n > 8 ? Math.max(118, R.far + 52) : 0, q = clamp((d - want) / 30, -1, 1); V[0] = nx * sp * q * 1.2 - ny * sp * .5; V[1] = ny * sp * q * 1.2 + nx * sp * .5; if ((E.c[i] -= dt) > 0 || R.n <= 8 || d > want + 46) return; E.c[i] = .42;
    let b = 0, bd = 1e9; for (let j = 0; j < R.n; j++) { const q = (R.x[j] - E.x[i]) ** 2 + (R.y[j] - E.y[i]) ** 2; if (q < bd) { bd = q; b = j; } } S.ev.push({ t: 'steal', x: R.x[b], y: R.y[b], i, id: E.id[i], ty: R.ty[b] }); delPiece(S, b); E.u[i]++;
  },
  cart(S, E, i, dt, p, nx, ny, d, sp) {
    E.t[i] -= dt; const st = E.st[i]; if (st === 0) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if ((E.c[i] -= dt) <= 0 && d < 290 && d > 70) { E.st[i] = 1; E.t[i] = .85; E.a[i] = Math.atan2(p.y + p.vy * .3 - E.y[i], p.x + p.vx * .3 - E.x[i]); hazard(S, { k: 'l', x: E.x[i], y: E.y[i], a: E.a[i], len: 430, w: 24, tel: .85, dur: .01, own: i, brk: 1 }); } }
    else if (st === 1) { if (E.t[i] <= 0) { E.st[i] = 2; E.t[i] = .85; S.ev.push({ t: 'charge', x: E.x[i], y: E.y[i] }); } }
    else { E.kx[i] = E.ky[i] = 0; E.vx[i] = Math.cos(E.a[i]) * 510; E.vy[i] = Math.sin(E.a[i]) * 510; go(E.a[i], 510); ram(S, E, i, 24 * RUN.hp(min(S))); if (E.t[i] <= 0) { E.st[i] = 0; E.c[i] = 2.4; E.stun[i] = .5; } }
  },
  mallet(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; if (!E.st[i]) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if (d < 66 + (S.ring.n ? S.ring.far * .4 : 0) && E.t[i] <= 0) { E.st[i] = 1; E.t[i] = .55; hazard(S, { k: 'c', x: E.x[i] + nx * 40, y: E.y[i] + ny * 40, r: 46, tel: .55, dmg: E.dmg[i], own: i, brk: 1, fx: 'smash' }); } } else if (E.t[i] <= 0) { E.st[i] = 0; E.t[i] = .8; } },
  oiler(S, E, i, dt, p, nx, ny, d, sp) {
    E.t[i] -= dt; if (E.t[i] <= 0) { E.t[i] = 2.1; const c = near(S, E.x[i], E.y[i], 125, nb, 1); let n = 0; for (let j = 0; j < c; j++) { const e = nb[j]; if (e === i || E.k[e] === F.oiler || E.hp[e] >= E.mx[e] || E.big[e]) continue; E.hp[e] = Math.min(E.mx[e], E.hp[e] + E.mx[e] * .22); n++; } if (n) S.ev.push({ t: 'heal', x: E.x[i], y: E.y[i], r: 125 }); }
    const q = d < 220 ? -1.25 : d > 300 ? 1 : 0; E.a[i] = Math.atan2(ny, nx); V[0] = nx * sp * q - ny * sp * .3; V[1] = ny * sp * q + nx * sp * .3;
  },
  grinder(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; if (E.t[i] <= 0 && d > 200) { E.t[i] = 3.4 + S.R() * 1.5; E.a[i] = Math.atan2(ny, nx) + (S.R() - .5) * .35; } go(E.a[i], sp); E.vx[i] = V[0]; E.vy[i] = V[1]; },
  hose(S, E, i, dt, p, nx, ny, d, sp) {
    const l = E.lk[i]; if (l < 0 || !E.on[l]) { E.st[i] = 1; const a = Math.atan2(ny, nx) + Math.sin(S.t * 2.4 + E.gr[i]) * .75; E.a[i] += clamp(angDiff(E.a[i], a), -3 * dt, 3 * dt); go(E.a[i], sp * 1.08); return; }
    E.st[i] = 0; const dx = E.x[l] - E.x[i], dy = E.y[l] - E.y[i], q = hyp(dx, dy) || 1, g = 21; E.a[i] = Math.atan2(dy, dx); if (q > g) { const k = Math.min(1, (q - g) / q); E.x[i] += dx * k * Math.min(1, 14 * dt); E.y[i] += dy * k * Math.min(1, 14 * dt); }
  },
  paint(S, E, i, dt, p, nx, ny, d, sp) {
    E.a[i] = Math.atan2(ny, nx); const q = d > 250 ? 1 : d < 180 ? -.9 : 0; V[0] = nx * sp * q; V[1] = ny * sp * q; E.t[i] -= dt; if (E.st[i]) { V[0] = V[1] = 0; if (E.t[i] <= 0) E.st[i] = 0; return; }
    if ((E.c[i] -= dt) <= 0 && d < 340) { E.c[i] = 3.3 + S.R(); E.st[i] = 1; E.t[i] = .35; const x = p.x + p.vx * .5 + (S.R() - .5) * 50, y = p.y + p.vy * .5 + (S.R() - .5) * 50; S.ev.push({ t: 'lob', k: 'paint', x: E.x[i], y: E.y[i], x2: x, y2: y, d: .95 }); hazard(S, { k: 'c', x, y, r: 50, tel: .95, dmg: E.dmg[i], fx: 'paint', blind: 1, go: (S, h) => { if (hyp(p.x - h.x, p.y - h.y) < h.r + 9) { p.blind = 2.4; } hazard(S, { k: 'p', x: h.x, y: h.y, r: 46, tel: 0, dur: 4, slow: 1, dmg: 0, fx: 'paint' }); } }); }
  },
  exting(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; if (!E.st[i]) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if ((E.c[i] -= dt) <= 0 && d < 112) { E.st[i] = 1; E.t[i] = 1.05; hazard(S, { k: 'c', x: E.x[i], y: E.y[i], r: 108, tel: 1.05, dmg: E.dmg[i], own: i, fol: 1, brk: 1, fx: 'cold', stick: 1 }); S.ev.push({ t: 'puff', x: E.x[i], y: E.y[i] }); } } else { E.u[i] = 1 - E.t[i] / 1.05; if (E.t[i] <= 0) { E.st[i] = 0; E.u[i] = 0; E.c[i] = 3.4; E.stun[i] = .8; } } },
  helm(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; E.a[i] = Math.atan2(ny, nx); if (E.t[i] <= 0) { E.st[i] ^= 1; E.t[i] = E.st[i] ? 1.5 : 2.6; } go(E.a[i], sp * (E.st[i] ? 1.5 : .85)); },
  jack(S, E, i, dt, p, nx, ny, d, sp) {
    E.t[i] -= dt; const st = E.st[i]; if (st === 0) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if ((E.c[i] -= dt) <= 0 && d < 300) { E.st[i] = 1; E.t[i] = .38; } }
    else if (st === 1) { if (E.t[i] <= 0) { E.st[i] = 2; E.t[i] = .95; E.hid[i] = 1; E.ox[i] = E.x[i]; E.oy[i] = E.y[i]; const h = hazard(S, { k: 'c', x: p.x, y: p.y, r: 62, tel: .95, trk: .45, dmg: E.dmg[i], toss: 1, own: i, fx: 'smash' }); S.jk[i] = h; S.ev.push({ t: 'leap', x: E.x[i], y: E.y[i] }); } }
    else { const h = S.jk[i], k = clamp(1 - E.t[i] / .95); if (h) { E.x[i] = E.ox[i] + (h.x - E.ox[i]) * k; E.y[i] = E.oy[i] + (h.y - E.oy[i]) * k; } E.z[i] = Math.sin(k * Math.PI) * 170; if (E.t[i] <= 0) { E.st[i] = 0; E.hid[i] = 0; E.z[i] = 0; E.c[i] = 3 + S.R() * 1.5; E.stun[i] = .7; S.jk[i] = null; } }
  },
  lamp(S, E, i, dt, p, nx, ny, d, sp) {
    E.z[i] = 26 + Math.sin(S.t * 3 + i) * 3; const q = clamp((d - 195) / 40, -1, 1); V[0] = nx * sp * q - ny * sp * .55; V[1] = ny * sp * q + nx * sp * .55; E.a[i] += clamp(angDiff(E.a[i], Math.atan2(ny, nx)), -1.15 * dt, 1.15 * dt); E.t[i] -= dt;
    if (E.t[i] <= 0) { E.t[i] = .25; const c = near(S, E.x[i] + Math.cos(E.a[i]) * 130, E.y[i] + Math.sin(E.a[i]) * 130, 130, nb); for (let j = 0; j < c; j++) { const e = nb[j]; if (e !== i && !E.big[e] && Math.abs(angDiff(E.a[i], Math.atan2(E.y[e] - E.y[i], E.x[e] - E.x[i]))) < .42) E.rage[e] = .5; } }
    if (d < 265 && Math.abs(angDiff(E.a[i], Math.atan2(ny, nx))) < .3) { E.u[i] += dt; if (E.u[i] > .85) { E.u[i] = 0; hitPlayer(S, E.dmg[i], E.x[i], E.y[i], undefined, E.k[i]); } } else E.u[i] = Math.max(0, E.u[i] - dt);
  },
  bat(S, E, i, dt, p, nx, ny, d, sp) {
    const l = E.lk[i]; E.a[i] = Math.atan2(ny, nx); if (l < 0 || !E.on[l]) { E.lk[i] = -1; go(E.a[i], sp); return; } const side = i < l ? 1 : -1, ba = S.t * .35 + E.gr[i], tx = p.x + Math.cos(ba) * 125 * side - E.x[i], ty = p.y + Math.sin(ba) * 125 * side - E.y[i], q = hyp(tx, ty) || 1, v = Math.min(sp * 1.25, q * 3); V[0] = tx / q * v; V[1] = ty / q * v; if (side < 0) return;
    E.t[i] = (E.t[i] + dt) % 3.3; E.u[i] = E.t[i] > 2 ? 2 : E.t[i] > 1.35 ? 1 : 0; if (E.u[i] < 2 || hyp(E.x[l] - E.x[i], E.y[l] - E.y[i]) > 420) { if (E.u[i] === 2) E.u[i] = 0; return; } const dx = E.x[l] - E.x[i], dy = E.y[l] - E.y[i], L = hyp(dx, dy) || 1, x = p.x - E.x[i], y = p.y - E.y[i], u = (x * dx + y * dy) / L; if (u > 0 && u < L && Math.abs(-x * dy + y * dx) / L < 17 && p.z < 14) hitPlayer(S, E.dmg[i], p.x - ny * 10, p.y + nx * 10, undefined, E.k[i]);
  },
  pliers(S, E, i, dt, p, nx, ny, d, sp) {
    const R = S.ring; if (E.st[i]) { if (R.n < 5) { E.st[i] = 0; E.c[i] = 1.5; return; } const r = Math.max(48, R.far + 4), a = E.u[i] += .5 * dt; const tx = p.x + Math.cos(a) * r, ty = p.y + Math.sin(a) * r; E.x[i] += (tx - E.x[i]) * Math.min(1, 14 * dt); E.y[i] += (ty - E.y[i]) * Math.min(1, 14 * dt); E.a[i] = a + Math.PI; S.latch++; E.rg[i] = Math.max(E.rg[i], S.t + .1); if ((E.t[i] -= dt) <= 0) { E.t[i] = .5; let b = 0, bd = 1e9; for (let j = 0; j < R.n; j++) { const q = (R.x[j] - E.x[i]) ** 2 + (R.y[j] - E.y[i]) ** 2; if (q < bd) { bd = q; b = j; } } breakPiece(S, b); } return; }
    E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if ((E.c[i] -= dt) <= 0 && R.n > 10 && d < R.far + 22) { E.st[i] = 1; E.t[i] = .5; E.u[i] = Math.atan2(-ny, -nx); S.ev.push({ t: 'latch', x: E.x[i], y: E.y[i] }); }
  },
  hunter(S, E, i, dt, p, nx, ny, d, sp) { E.t[i] -= dt; if (!E.st[i]) { E.a[i] = Math.atan2(ny, nx); go(E.a[i], sp); if ((E.c[i] -= dt) <= 0 && d < 330) { E.st[i] = 1; E.t[i] = .8; for (const o of [-.36, 0, .36]) hazard(S, { k: 'l', x: E.x[i], y: E.y[i], a: E.a[i] + o, len: 340, w: 16, tel: .8, dur: .15, dmg: E.dmg[i] * .8, own: i, brk: 1, fx: 'crack', pierce: 1, by: F.hunter }); } } else if (E.t[i] <= 0) { E.st[i] = 0; E.c[i] = 2.8; E.stun[i] = .4; } },
  mimic(S, E, i, dt, p, nx, ny, d, sp) { E.a[i] = Math.atan2(ny, nx); if (!E.st[i]) { E.vx[i] = E.vy[i] = 0; if (d < 95 || E.hp[i] < E.mx[i]) { E.st[i] = 1; E.t[i] = .35; E.stun[i] = .3; S.ev.push({ t: 'mimic', x: E.x[i], y: E.y[i] }); } return; } E.t[i] += dt; go(E.a[i], sp * (E.t[i] > 7 ? .55 : 1)); E.z[i] = Math.abs(Math.sin(S.t * 9)) * 16; },
  gold(S, E, i, dt, p, nx, ny, d, sp) { const age = S.t - E.born[i], wall = (E.x[i] < 90 ? 1 : E.x[i] > W - 90 ? -1 : 0), wy = (E.y[i] < 90 ? 1 : E.y[i] > W - 90 ? -1 : 0); let a = Math.atan2(-ny + wy * 1.7, -nx + wall * 1.7) + Math.sin(S.t * 2.2) * .9; E.a[i] += clamp(angDiff(E.a[i], a), -5 * dt, 5 * dt); go(E.a[i], sp * (d < 150 ? 1.12 : d > 330 ? .35 : .8)); if (age > 24) { S.ev.push({ t: 'escape', x: E.x[i], y: E.y[i] }); kill0(S, i); } },
  seg() {}, coil() {},
};
const LIST = FOES.map(f => A[f.id]);
// на бегу давит своих и валит стеллажи
export function ram(S, E, i, d) { const c = near(S, E.x[i], E.y[i], E.r[i] + 6, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) if (e !== i && E.dh[e] < S.t && !E.big[e] && E.own[e] < 0) { E.dh[e] = S.t + .5; const q = hyp(E.x[e] - E.x[i], E.y[e] - E.y[i]) || 1; hurt(S, e, d, SRC.world, (E.x[e] - E.x[i]) / q * 260, (E.y[e] - E.y[i]) / q * 260, false); } }

export function stepFoes(S, dt, bossAI) {
  const { E, p, head, next } = S, kd = Math.exp(-7 * dt), ac = Math.min(1, 9 * dt); S.latch = 0; S.bt += dt; const call = 1 + RING.call * S.ring.n / 120; const burn = S.bt >= .3; if (burn) S.bt -= .3; const n = E.n; S.aura.length = 0;
  S.digs = 0; for (let j = 0; j < n; j++) { const i = E.act[j]; if (!E.on[i]) continue; if (E.el[i] === 6) S.aura.push(i); if (E.k[i] === F.bolt && E.st[i]) S.digs++; }
  for (let j = 0; j < n; j++) {
    const i = E.act[j]; if (!E.on[i]) continue; const k = E.k[i], dx = p.x - E.x[i], dy = p.y - E.y[i], d = hyp(dx, dy) || 1; if (E.fl[i] > -.2) E.fl[i] -= dt; if (E.pnt[i] > 0) E.pnt[i] -= dt; if (E.rage[i] > 0) E.rage[i] -= dt; if (E.pin[i]) E.pin[i]--; if (E.ice[i] > 0) E.ice[i] -= dt;
    if (E.burn[i] > 0) { E.burn[i] -= dt; if (burn) { hurt(S, i, E.bd[i] * .3, E.bs[i], 0, 0, false); if (!E.on[i]) continue; } } if (E.el[i] === 7) E.hp[i] = Math.min(E.mx[i], E.hp[i] + E.mx[i] * .035 * dt);
    let sp = E.spd[i] * (k < BOSS0 ? call : 1); if (E.slow[i] > 0) { E.slow[i] -= dt; sp *= k >= BOSS0 ? 1 - (1 - E.sk[i]) * .4 : E.sk[i]; } if (E.rage[i] > 0) sp *= 1.4; V[0] = V[1] = 0; const nx = dx / d, ny = dy / d;
    if (E.stun[i] > 0) { E.stun[i] -= dt; if (k === F.nut) E.z[i] *= .8; if (k >= BOSS0) bossAI(S, E, i, dt, p, nx, ny, d, sp, V, true); } else if (k >= BOSS0) bossAI(S, E, i, dt, p, nx, ny, d, sp, V, false); else LIST[k](S, E, i, dt, p, nx, ny, d, sp); if (!E.on[i]) continue;
    E.vx[i] += (V[0] - E.vx[i]) * ac; E.vy[i] += (V[1] - E.vy[i]) * ac; E.kx[i] *= kd; E.ky[i] *= kd; if (E.own[i] >= 0) continue; let x = E.x[i] + (E.vx[i] + E.kx[i]) * dt, y = E.y[i] + (E.vy[i] + E.ky[i]) * dt;
    if (k < BOSS0 && !FLY.has(k) && !E.hid[i]) { const h = collide(S, x, y, Math.min(E.r[i], 24)); if (h) { x = pushed[0]; y = pushed[1]; if (k === F.grinder) { const o = Math.atan2(y - E.y[i] - E.vy[i] * dt, x - E.x[i] - E.vx[i] * dt); E.a[i] = S.R() < .6 ? Math.atan2(ny, nx) + (S.R() - .5) * .7 : o + (S.R() - .5) * 1.4; E.t[i] = 2.5; S.ev.push({ t: 'spark', x, y }); } else if (k === F.cart && E.st[i] === 2) { E.st[i] = 0; E.c[i] = 2.6; E.stun[i] = 1.7; S.ev.push({ t: 'bonk', x, y }); if (h !== 'w') topple(S, h, Math.cos(E.a[i]), Math.sin(E.a[i])); } else if (h !== 'w') { const s = h.w > h.h; if (s) x += (x < h.x ? -1 : 1) * sp * .5 * dt; else y += (y < h.y ? -1 : 1) * sp * .5 * dt; } } } else { x = clamp(x, 10, W - 10); y = clamp(y, 10, W - 10); }
    E.x[i] = x; E.y[i] = y; if (E.ct[i] > 0) E.ct[i] -= dt; else if (d < E.r[i] + 13 && p.z < 14 && E.z[i] < 32 && !E.hid[i] && E.dmg[i] > 0 && !(k === F.mimic && !E.st[i]) && E.stun[i] <= 0) { E.ct[i] = .65; hitPlayer(S, E.dmg[i] * (k === F.cart && E.st[i] === 2 ? 1.3 : 1), E.x[i], E.y[i], undefined, k); }
    if (d > 980 && k < BOSS0 && k !== F.hose && k !== F.mimic && k !== F.gold && k !== F.seg && k !== F.coil) { const a = Math.atan2(p.vy, p.vx) + (S.R() - .5) * 2.4, q = S.edge(a); E.x[i] = clamp(p.x + q[0], 20, W - 20); E.y[i] = clamp(p.y + q[1], 20, W - 20); }
  }
  // расталкивание: половина толпы через кадр
  for (let j = S.tick & 1; j < n; j += 2) { const i = E.act[j]; if (!E.on[i] || E.big[i] || E.hid[i] || E.own[i] >= 0 || E.k[i] === F.pliers && E.st[i]) continue; const x = E.x[i], y = E.y[i], r = E.r[i], fx = x / CELL + 1, fy = y / CELL + 1, cx = fx | 0, cy = fy | 0, ex = fx - cx > .5 ? 1 : -1, ey = fy - cy > .5 ? 1 : -1; let px = 0, py = 0, m = 0;
    for (let q = 0; q < 4 && m < 7; q++) for (let e = head[(cy + (q > 1 ? ey : 0)) * GN + cx + (q & 1 ? ex : 0)] ?? -1; e >= 0 && m < 7; e = next[e]) { if (e === i || !E.on[e] || E.hid[e]) continue; const dx = x - E.x[e], dy = y - E.y[e], g = (r + E.r[e]) * .92, q2 = dx * dx + dy * dy; if (q2 >= g * g) continue; const d = Math.sqrt(q2) || .5, k = (g - d) / d * .5; px += dx * k; py += dy * k; m++; }
    if (m) { E.x[i] = x + clamp(px, -5, 5); E.y[i] = y + clamp(py, -5, 5); } }
}
