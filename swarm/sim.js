// Ядро симуляции: враги в плоских массивах, сетка соседей, урон, кольцо лома, добыча, зоны. Без DOM и времени
import { clamp, TAU, angDiff } from '../lib/core.js';
import { FOES, BOSS0, BOSSES, F, RING, SCRAP, COM_MIN, RUN, W, WEAPONS } from './content.js';

export const ME = 420, MD = 380, MR = 170, CELL = 64, GN = Math.ceil(W / CELL) + 2;
export const SRC = Object.fromEntries([...WEAPONS.map(w => w.id), 'ring', 'ball', 'world'].map((k, i) => [k, i]));
const f32 = n => new Float32Array(n), hyp = (a, b) => Math.sqrt(a * a + b * b);
export { hyp };

export function mkFoes() {
  const E = {}; for (const k of ['x', 'y', 'vx', 'vy', 'kx', 'ky', 'hp', 'mx', 'r', 'a', 't', 'c', 'fl', 'slow', 'sk', 'stun', 'burn', 'bd', 'pnt', 'rg', 'bh', 'dh', 'z', 'u', 'v', 'q', 'spd', 'dmg', 'mul', 'born', 'ice', 'rage', 'acc', 'ct', 'ox', 'oy']) E[k] = f32(ME);
  for (const k of ['on', 'k', 'st', 'el', 'hid', 'big', 'pin', 'bs']) E[k] = new Uint8Array(ME);
  E.lk = new Int16Array(ME).fill(-1); E.own = new Int16Array(ME).fill(-1); E.gr = new Uint16Array(ME); E.id = new Uint32Array(ME); E.act = new Int16Array(ME); E.n = 0; E.dead = []; E.free = []; for (let i = ME - 1; i >= 0; i--) E.free.push(i); return E;
}
export const min = S => S.t / 60;

export function spawn(S, k, x, y, o = {}) {
  const E = S.E; if (!E.free.length) return -1; const i = E.free.pop(), b = k >= BOSS0, f = b ? BOSSES[k - BOSS0] : FOES[k], m = min(S);
  for (const q of ['vx', 'vy', 'kx', 'ky', 'a', 't', 'c', 'fl', 'slow', 'stun', 'burn', 'bd', 'pnt', 'rg', 'bh', 'dh', 'z', 'u', 'v', 'q', 'ice', 'rage', 'acc', 'ct', 'ox', 'oy']) E[q][i] = 0;
  E.st[i] = E.hid[i] = E.pin[i] = 0; E.lk[i] = E.own[i] = -1; E.gr[i] = 0; E.on[i] = 1; E.k[i] = k; E.x[i] = clamp(x, 20, W - 20); E.y[i] = clamp(y, 20, W - 20); E.r[i] = f.r; E.big[i] = b || f.big ? 1 : 0; E.sk[i] = 1; E.mul[i] = 1; E.born[i] = S.t; E.id[i] = ++S.uid;
  const hk = b ? S.k.boss : RUN.hp(m); E.mx[i] = E.hp[i] = f.hp * hk * S.k.hp * (o.hp || 1); E.dmg[i] = f.d * RUN.dmg(m) * S.k.dmg; E.spd[i] = f.sp * (b ? 1 : RUN.spd(m) * (.92 + S.R() * .16)) * S.k.spd; E.a[i] = Math.atan2(S.p.y - y, S.p.x - x); E.c[i] = S.R() * 2; E.t[i] = S.R();
  E.el[i] = o.el || 0; if (o.el) { E.r[i] *= 1.4; E.hp[i] = E.mx[i] *= 6.5; E.dmg[i] *= 1.35; if (o.el === 1) E.spd[i] *= 1.45; else if (o.el === 2) E.mx[i] = E.hp[i] *= 1.5; else E.spd[i] *= 1.08; }
  E.act[E.n++] = i; if (!f.sub && !S.seen[k]) { S.seen[k] = 1; S.ev.push({ t: 'new', k }); } return i;
}
export function kill0(S, i) { const E = S.E; if (!E.on[i]) return; E.on[i] = 0; E.dead.push(i); for (let j = 0; j < E.n; j++) { const e = E.act[j]; if (E.lk[e] === i) E.lk[e] = -1; if (E.own[e] === i) E.own[e] = -1; } }
export function compact(E) { let n = 0; for (let j = 0; j < E.n; j++) { const i = E.act[j]; if (E.on[i]) E.act[n++] = i; } E.n = n; while (E.dead.length) E.free.push(E.dead.pop()); }  // номер освобождается только здесь, иначе враг попал бы в список дважды

export function buildGrid(S) {
  const { E, head, next, cnt } = S; head.fill(-1); cnt.fill(0); S.bigs.length = 0; compact(E);
  for (let j = 0; j < E.n; j++) { const i = E.act[j]; if (E.big[i]) { S.bigs.push(i); continue; } const c = (E.y[i] / CELL + 1 | 0) * GN + (E.x[i] / CELL + 1 | 0); next[i] = head[c]; head[c] = i; if (!E.hid[i]) cnt[c]++; }
}
// соседи круга в буфер out; спрятанные под полом и в воздухе не считаются
export function near(S, x, y, r, out, hid) {
  const { E, head, next } = S, R = r + 27; let c = 0; const x0 = Math.max(0, (x - R) / CELL + 1 | 0), x1 = Math.min(GN - 1, (x + R) / CELL + 1 | 0), y0 = Math.max(0, (y - R) / CELL + 1 | 0), y1 = Math.min(GN - 1, (y + R) / CELL + 1 | 0);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (let e = head[j * GN + i]; e >= 0; e = next[e]) { if (!E.on[e] || (E.hid[e] && !hid)) continue; const dx = E.x[e] - x, dy = E.y[e] - y, q = r + E.r[e]; if (dx * dx + dy * dy < q * q) out[c++] = e; }
  for (const e of S.bigs) { if (!E.on[e] || (E.hid[e] && !hid)) continue; const dx = E.x[e] - x, dy = E.y[e] - y, q = r + E.r[e]; if (dx * dx + dy * dy < q * q) out[c++] = e; } return c;
}
const nb = new Int16Array(ME * 2), nr = new Int16Array(ME * 2);   // nr отдельно: пока кольцо обходит соседей, взрывы внутри пользуются nb
export function nearest(S, x, y, r, skip) { const E = S.E; let b = -1, bd = r * r; for (let j = 0; j < E.n; j++) { const i = E.act[j]; if (!E.on[i] || E.hid[i] || (skip && skip(i))) continue; const dx = E.x[i] - x, dy = E.y[i] - y, d = Math.max(0, dx * dx + dy * dy - E.r[i] * E.r[i]); if (d < bd) { bd = d; b = i; } } return b; }
// самое густое место в радиусе r: по счётчикам клеток
export function crowd(S, x, y, r, from = 0) {
  const { cnt } = S; let best = 0, bx = 0, by = 0; const x0 = Math.max(1, (x - r) / CELL + 1 | 0), x1 = Math.min(GN - 2, (x + r) / CELL + 1 | 0), y0 = Math.max(1, (y - r) / CELL + 1 | 0), y1 = Math.min(GN - 2, (y + r) / CELL + 1 | 0);
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const c = j * GN + i; let n = cnt[c] * 1.5; if (!n) continue; const cx = (i - .5) * CELL, cy = (j - .5) * CELL, d = hyp(cx - x, cy - y); if (d > r || d < from) continue; n += cnt[c - 1] + cnt[c + 1] + cnt[c - GN] + cnt[c + GN]; n -= d / r * 1.5; if (n > best) { best = n; bx = cx; by = cy; } }
  for (const e of S.bigs) if (!S.E.hid[e] && best < 9) { const d = hyp(S.E.x[e] - x, S.E.y[e] - y); if (d < r && d >= from) { best = 9; bx = S.E.x[e]; by = S.E.y[e]; } }
  return best > 0 ? { x: bx, y: by, n: best } : null;
}

/* ---------- урон ---------- */
export function hurt(S, i, d, src, kx = 0, ky = 0, crit = true) {
  const E = S.E; if (!E.on[i]) return 0; if (E.own[i] >= 0) { const o = E.own[i]; if (E.fl[i] <= -.14 || E.fl[i] === 0) E.fl[i] = .09; return hurt(S, o, d * .3, src, 0, 0, crit); } if (E.hid[i]) return 0;
  const k = E.k[i], b = k >= BOSS0; let c = 0;
  if (src < 14) d *= S.m.dmg; if (E.pnt[i] > 0) d *= 1.3; if (E.rage[i] > 0) d *= .85; if (E.el[i] === 2) d *= .62; d *= E.mul[i];
  if (k === F.helm && E.st[i] === 0 && src !== SRC.ball && src !== SRC.world) { d *= src === SRC.ring ? .6 : .16; if (S.R() < .3) S.ev.push({ t: 'clank', x: E.x[i], y: E.y[i] }); }
  if (S.aura.length && E.el[i] !== 6) for (const a of S.aura) if (hyp(E.x[a] - E.x[i], E.y[a] - E.y[i]) < 120) { d *= .5; break; }
  if (crit && S.R() < S.m.crit) { d *= 2; c = 1; }
  const f = b ? .04 : 1 / (k < BOSS0 ? FOES[k].m : 1) / (E.el[i] ? 2 : 1); E.kx[i] += kx * f; E.ky[i] += ky * f; if (E.fl[i] <= -.14 || E.fl[i] === 0) E.fl[i] = .09; S.st.dmg[src] += Math.min(d, Math.max(0, E.hp[i])); E.hp[i] -= d; E.acc[i] += d;
  if (S.evh < 26) { S.evh++; S.ev.push({ t: 'hit', i, id: E.id[i], x: E.x[i], y: E.y[i], z: E.z[i], d, s: src, c, r: E.r[i] }); }
  if (E.hp[i] <= 0) die(S, i, src); return d;
}
export const ignite = (E, i, d, t, src) => { if (E.burn[i] <= 0) E.bd[i] = 0; E.burn[i] = Math.max(E.burn[i], t); if (d >= E.bd[i]) { E.bd[i] = d; E.bs[i] = src; } };
export function boom(S, x, y, r, d, src, kn = 160, o = {}) {
  const E = S.E, c = near(S, x, y, r, nb); const l = c ? Array.from(nb.subarray(0, c)) : []; for (const i of l) { const dx = E.x[i] - x, dy = E.y[i] - y, q = hyp(dx, dy) || 1, k = 1 - .35 * Math.min(1, q / (r + 1)); if (o.f) o.f(i); hurt(S, i, d * k, src, dx / q * kn, dy / q * kn); }
  for (const b of S.barrels) if (b.on && hyp(b.x - x, b.y - y) < r + 12) popBarrel(S, b); if (o.t !== '') S.ev.push({ t: 'boom', x, y, r, k: o.t || 'fire', s: src }); return l.length;
}
export function popBarrel(S, b) { if (!b.on) return; b.on = 0; S.later.push({ t: .12, f: () => { boom(S, b.x, b.y, 105, 42 * RUN.hp(min(S)) * S.k.hp, SRC.world, 260, { t: 'barrel' }); const p = S.p; if (hyp(p.x - b.x, p.y - b.y) < 90) hitPlayer(S, 16, b.x, b.y, undefined, 'barrel'); } }); }

export function die(S, i, src) {
  const E = S.E, k = E.k[i], b = k >= BOSS0, f = b ? BOSSES[k - BOSS0] : FOES[k], x = E.x[i], y = E.y[i], m = min(S), el = E.el[i]; if (!E.on[i]) return;
  if (b) { S.onBossDie(S, i); return; } const ice = E.ice[i] > 0; kill0(S, i);   // сначала убрать, потом последствия: иначе взрывы по цепочке зациклятся
  S.st.kills++; S.st.foes[k] = (S.st.foes[k] || 0) + 1; if (src === SRC.ball) S.st.sweep++; S.ev.push({ t: 'kill', k, x, y, r: E.r[i], el, s: src, a: E.a[i], ice, id: E.id[i] });
  const q = 1 + m * .55, pnt = E.pnt[i] > 0 ? 1.6 : 1; let n = f.scr * S.k.scr * pnt * (el ? 3 : RUN.scr(m)); n = Math.floor(n) + (S.R() < n % 1 ? 1 : 0); if (k === F.thief) n += E.u[i];
  for (let j = 0; j < n; j++) dropScrap(S, x, y, pickType(S, f.drop), q);
  let xp = f.xp * (el ? 9 : 1); if (xp > 0) dropXp(S, x, y, xp);
  if (S.R() < RUN.heal * (1 + 2 * (S.p.hp < S.m.hp * .35))) drop(S, 'heal', x, y); if (S.R() < .0028) drop(S, 'pull', x, y); if (S.R() < .012 || el) drop(S, 'coin', x, y, { v: el ? 6 : 1 + (m / 5 | 0) });
  if (k === F.gas || el === 4) hazard(S, { k: 'c', x, y, r: el === 4 ? 105 : 72, tel: .75, dmg: f.d, ff: 8 * RUN.hp(m) * S.k.hp, fx: 'fire' });
  if (k === F.exting && E.st[i] === 1) hazard(S, { k: 'c', x, y, r: 90, tel: .3, dmg: 0, ff: 20 * RUN.hp(m) * S.k.hp, fx: 'cold' });
  if (k === F.hose) { const g = S.grp[E.gr[i]]; if (g && --g.n <= 0) { S.st.hose++; delete S.grp[E.gr[i]]; } }
  if (k === F.thief) S.st.thief++; if (k === F.gold) { S.st.gold++; for (let j = 0; j < 9; j++) drop(S, 'coin', x, y, { v: 4 + (m | 0) }); drop(S, 'pull', x, y); }
  if (k === F.mimic || k === F.hunter) drop(S, 'case', x, y, { v: 1 });
  if (el) { S.st.elites++; if (S.R() < .55) drop(S, 'case', x, y, { v: 1 }); else drop(S, 'heal', x, y); }
  if (el === 3) for (let j = 0; j < 5; j++) spawn(S, F.nut, x + Math.cos(j * 1.26) * 24, y + Math.sin(j * 1.26) * 24);
  if (ice) { const c = near(S, x, y, 44, nb), l = Array.from(nb.subarray(0, c)), d = E.mx[i] * .22; for (const e of l) if (e !== i) hurt(S, e, d, SRC.ball, 0, 0, false); S.ev.push({ t: 'shatter', x, y }); }
  if (E.pin[i]) S.later.push({ t: .75, f: () => boom(S, x, y, 78 * S.m.area, 26 * S.m.dmg + E.mx[i] * .15, SRC.foam, 120, { t: 'foam' }) });
}
export const pickType = (S, w) => { let s = 0; for (const v of w) s += v; let r = S.R() * s; for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return 0; };

/* ---------- игрок ---------- */
export function hitPlayer(S, d, x, y, o = {}, by = 'boss') {
  const p = S.p, R = S.ring; if (p.inv > 0 || S.over || p.hp <= 0) return false; d = Math.max(1, d * S.k.pd - S.m.arm); S.by = by; S.st.by[by] = (S.st.by[by] || 0) + d;
  const fx = p.x - x, fy = p.y - y, q = hyp(fx, fy) || 1; let cover = R.n > 0 && !o.pierce;
  if (cover && S.mode === 'shield') cover = Math.abs(angDiff(p.a, Math.atan2(y - p.y, x - p.x))) < 1.35;
  if (cover) { const per = RING.absorb + RING.absorbQ * (S.rq - 1), need = Math.ceil(d / per) + Math.floor(R.n * RING.keep); p.inv = .32; p.kx += fx / q * 90; p.ky += fy / q * 90;
    if (R.n >= need) { losePieces(S, need, x, y); S.st.block += d; d *= RING.leak + (RING.leakL - RING.leak) * S.loose; S.ev.push({ t: 'block', x: p.x - fx / q * 30, y: p.y - fy / q * 30, n: need }); if (p.hp > d) { p.hp -= d; S.st.hurt += d; return true; } } else d *= 1 - R.n / need; if (R.n < need) losePieces(S, R.n, x, y); }
  p.hp -= d; p.inv = .55; p.clean = 0; S.st.hurt += d; p.kx += fx / q * 200; p.ky += fy / q * 200; S.ev.push({ t: 'hurt', d, x: p.x, y: p.y });
  if (p.hp <= 0) { if (S.life > 0) { S.life--; p.hp = S.m.hp * .6; p.inv = 2.5; boom(S, p.x, p.y, 260, 60 * RUN.hp(min(S)), SRC.world, 420, { t: 'revive' }); S.ev.push({ t: 'revive', x: p.x, y: p.y }); } else { p.hp = 0; S.over = 'dead'; S.ev.push({ t: 'dead', x: p.x, y: p.y }); } } return true;
}

/* ---------- кольцо ---------- */
export function mkRing() { return { n: 0, x: f32(MR), y: f32(MR), vx: f32(MR), vy: f32(MR), h: f32(MR), q: f32(MR), ty: new Uint8Array(MR), rot: f32(MR), ph: [0, 0, 0, 0], c: new Int16Array(SCRAP.length), lag: 0 }; }
export function addPiece(S, ty, q, x, y, vx = 0, vy = 0) {
  const R = S.ring; if (R.n >= S.m.cap) return false; const i = R.n++; R.x[i] = x; R.y[i] = y; R.vx[i] = vx; R.vy[i] = vy; R.ty[i] = ty; R.q[i] = q; R.h[i] = (RING.hp + RING.hpQ * (q - 1)) * S.m.rhp; R.rot[i] = S.R() * TAU; R.c[ty]++; return true;
}
export function delPiece(S, i) { const R = S.ring, l = --R.n; R.c[R.ty[i]]--; if (i !== l) for (const k of ['x', 'y', 'vx', 'vy', 'h', 'q', 'ty', 'rot']) R[k][i] = R[k][l]; }
export function breakPiece(S, i, quiet) {
  const R = S.ring, x = R.x[i], y = R.y[i], ty = R.ty[i], q = R.q[i]; delPiece(S, i); S.st.broke++; if (S.evb < 10) { S.evb++; S.ev.push({ t: 'break', x, y, ty, quiet }); }
  if (ty === 4) boom(S, x, y, 54, (9 + 5 * q) * S.m.rdmg, SRC.ring, 130, { t: 'gas' });
}
export function losePieces(S, k, x, y) { const R = S.ring; k = Math.min(k, R.n); for (let j = 0; j < k; j++) { let b = 0, bd = 1e9; for (let i = 0; i < R.n; i++) { const d = (R.x[i] - x) ** 2 + (R.y[i] - y) ** 2 + S.R() * 900; if (d < bd) { bd = d; b = i; } } breakPiece(S, b); } }
export function comOf(S) { const c = S.ring.c; let b = -1; for (let i = 1; i < c.length; i++) if (c[i] >= COM_MIN && (b < 0 || c[i] > c[b])) b = i; if (b >= 0) return b; let v = 0; for (let i = 0; i < c.length; i++) if (c[i] >= 8) v++; return v >= 5 ? 9 : c[0] >= COM_MIN ? 0 : -1; }

const slotXY = [0, 0, 0, 0];
// место куска в кольце: у разных роботов ком устроен по-разному
function slot(S, i, n) {
  const p = S.p, R = S.ring; let b = 0, j = i, cap; const B = RING.belts;
  if (S.mode === 'tail') { const row = i / 3 | 0, L = S.trail.length / 2, at = Math.min(L - 2, 7 + row * 3.1), k = at | 0, tx = S.trail[k * 2], ty = S.trail[k * 2 + 1], nx = S.trail[k * 2 + 2] - tx, ny = S.trail[k * 2 + 3] - ty, l = hyp(nx, ny) || 1, o = (i % 3 - 1) * (13 + 3 * Math.sin(S.t * 5 + row * .5)); slotXY[0] = tx - ny / l * o; slotXY[1] = ty + nx / l * o; slotXY[2] = 110; slotXY[3] = 11; return; }
  if (S.mode === 'shield') { const row = i / 15 | 0, w = 1.12, c = Math.min(15, n - row * 15), a = p.a + (c > 1 ? (i % 15) / (c - 1) - .5 : 0) * 2 * w, r = 46 + row * 13; slotXY[0] = p.x + Math.cos(a) * r; slotXY[1] = p.y + Math.sin(a) * r; slotXY[2] = 120; slotXY[3] = 12; return; }
  while (b < 3 && j >= (cap = B[b])) { j -= cap; b++; } let before = i - j; const m = Math.min(B[b], n - before), a = R.ph[b] + j / Math.max(m, b ? 10 : 6) * TAU; let r = RING.rad[b] + (j & 1 ? 4 : -4);
  if (S.mode === 'dense') r = r * .66 + 6; else if (S.mode === 'pulse') r *= 1 + .62 * Math.max(0, Math.sin(S.t * 1.75)) ** 2; if (S.gather > 0) r *= .25 + .75 * (1 - S.gather);
  slotXY[0] = p.x + Math.cos(a) * r; slotXY[1] = p.y + Math.sin(a) * r; slotXY[2] = RING.k[b]; slotXY[3] = RING.c[b];
}
export function stepRing(S, dt) {
  const R = S.ring, p = S.p, E = S.E, n = R.n, ice = S.map.slip ? .72 : 1; for (let b = 0; b < 4; b++) R.ph[b] += RING.om[b] * dt * (S.mode === 'pulse' ? 1.4 : 1) * (S.molten > 0 ? 1.5 : 1);
  if (S.mode === 'tail') { const T = S.trail; if (!T.length || hyp(T[0] - p.x, T[1] - p.y) > 5) { T.unshift(p.x, p.y); if (T.length > 340) T.length = 340; } while (T.length < 340) T.push(p.x, p.y + T.length * .02); }
  let q = 0, far = 0; const h = Math.min(dt, 1 / 30);
  for (let i = 0; i < n; i++) {
    slot(S, i, n); const k = slotXY[2] * ice, c = slotXY[3], ax = (slotXY[0] - R.x[i]) * k - (R.vx[i] - p.vx * .35) * c, ay = (slotXY[1] - R.y[i]) * k - (R.vy[i] - p.vy * .35) * c;
    R.vx[i] += ax * h; R.vy[i] += ay * h; R.x[i] += R.vx[i] * h; R.y[i] += R.vy[i] * h; R.rot[i] += h * 3.2; q += R.q[i]; const d = hyp(R.x[i] - p.x, R.y[i] - p.y); if (d > far) far = d;
  }
  S.rq = n ? q / n : 1; R.far = far; if (!n) return;
  // перемалывание: кусок бьёт того, кого коснулся, тупится и ломается
  const c = near(S, p.x, p.y, Math.min(far + 14, S.mode === 'tail' ? 420 : 210), nr), base = S.m.rdmg * (S.molten > 0 ? 2 : 1) * (S.col.t > 0 && S.col.c === 0 ? 1.45 : 1);
  for (let j = 0; j < c; j++) {
    const e = nr[j]; if (E.rg[e] > S.t || !E.on[e] || E.z[e] > 30) continue; const ex = E.x[e], ey = E.y[e], er = E.r[e] + 9; let hit = -1, hits = 0; const mx = E.big[e] ? 4 : 1;
    for (let i = 0; i < R.n; i++) { const dx = R.x[i] - ex, dy = R.y[i] - ey; if (dx * dx + dy * dy < er * er) { hit = i; if (++hits >= mx) break; } } if (hit < 0) continue;
    const ty = R.ty[hit], T = SCRAP[ty], d = RING.dmg * (1 + RING.dmgQ * (R.q[hit] - 1)) * T.ring * base * hits, dx = ex - p.x, dy = ey - p.y, l = hyp(dx, dy) || 1, wear = E.k[e] === F.grinder ? 2.4 : E.big[e] ? 1.8 : E.el[e] ? 1.6 : 1, kn = ty === 6 ? 210 : 62;
    E.rg[e] = S.t + RING.hit; if (ty === 2 || S.molten > 0) { ignite(E, e, d * .55, 2.2, SRC.ring); } if (ty === 7) E.pnt[e] = 3; if (ty === 8 || (S.col.t > 0 && S.col.c === 1)) { E.slow[e] = 1; E.sk[e] = .5; }
    if ((ty === 5 && S.R() < .4) || S.m.zap && S.R() < .3) zap(S, ex, ey, 120, d * 1.4, 2, SRC.ring, e); R.vx[hit] += dx / l * -60 + (S.R() - .5) * 120; R.vy[hit] += dy / l * -60 + (S.R() - .5) * 120; R.h[hit] -= wear; const bx = R.x[hit], by = R.y[hit]; if (R.h[hit] <= 0) breakPiece(S, hit, true); else if (S.evg < 6) { S.evg++; S.ev.push({ t: 'grind', x: bx, y: by, ty }); }
    hurt(S, e, d, SRC.ring, dx / l * kn, dy / l * kn);
  }
}
// молния по цепочке
export function zap(S, x, y, r, d, n, src, from = -1) {
  const E = S.E, used = new Set([from]); for (let j = 0; j < n; j++) { const e = nearest(S, x, y, r, i => used.has(i)); if (e < 0) break; S.ev.push({ t: 'zap', x, y, x2: E.x[e], y2: E.y[e] }); used.add(e); x = E.x[e]; y = E.y[e]; hurt(S, e, d, src, 0, 0); d *= .85; }
}

/* ---------- добыча ---------- */
export function mkDrops() { return { n: 0, c: [0, 0], x: f32(MD), y: f32(MD), vx: f32(MD), vy: f32(MD), v: f32(MD), q: f32(MD), t: f32(MD), z: f32(MD), vz: f32(MD), k: new Uint8Array(MD), ty: new Uint8Array(MD), fly: new Uint8Array(MD), hm: new Uint8Array(MD) }; }
export const DK = { xp: 0, scrap: 1, coin: 2, heal: 3, case: 4, pull: 5, box: 6 }, DKN = Object.keys(DK);
export function drop(S, k, x, y, o = {}) {
  const D = S.D; let i = D.n; k = DK[k]; if (k < 2 && (D.c[k] > (k ? 190 : 150) || i >= MD - 30)) { let w = -1, wd = -1; for (let j = 0; j < 14; j++) { const e = S.R() * D.n | 0; if (D.k[e] !== k || D.fly[e]) continue; const q = k ? hyp(D.x[e] - S.p.x, D.y[e] - S.p.y) + D.t[e] * 20 : -hyp(D.x[e] - x, D.y[e] - y); if (w < 0 || q > wd) { wd = q; w = e; } } if (w < 0) return; if (!k) { D.v[w] += o.v || 1; return; } D.x[w] = x; D.y[w] = y; D.ty[w] = o.ty || 0; D.q[w] = o.q || 1; D.t[w] = 0; D.z[w] = 8; D.vz[w] = 150; D.hm[w] = o.hm || 0; const b = S.R() * TAU, u = o.sp ?? 60; D.vx[w] = Math.cos(b) * u; D.vy[w] = Math.sin(b) * u; return; } if (i >= MD) return;
  D.n++; if (k < 2) D.c[k]++; const a = S.R() * TAU, v = o.sp ?? 40 + S.R() * 90; D.x[i] = x; D.y[i] = y; D.vx[i] = Math.cos(a) * v; D.vy[i] = Math.sin(a) * v; D.v[i] = o.v || 1; D.q[i] = o.q || 1; D.t[i] = 0; D.z[i] = 8; D.vz[i] = 120 + S.R() * 90; D.k[i] = k; D.ty[i] = o.ty || 0; D.fly[i] = 0; D.hm[i] = o.hm || 0;
}
export const dropXp = (S, x, y, v) => { const n = v > 14 ? 4 : v > 5 ? 2 : 1; for (let i = 0; i < n; i++) drop(S, 'xp', x, y, { v: v / n }); };
export const dropScrap = (S, x, y, ty, q, sp, hm = 0) => drop(S, 'scrap', x, y, { ty, q, sp, hm });
export function stepDrops(S, dt) {
  const D = S.D, p = S.p, R = S.ring, xr = 74 * S.m.pick, sr = (92 + (R.c[3] > 0 ? Math.min(70, R.c[3] * 4) : 0)) * S.m.pick, pull = S.pull > 0; let room = S.m.cap - R.n;
  for (let i = D.n - 1; i >= 0; i--) {
    D.t[i] += dt; const k = D.k[i], dx = p.x - D.x[i], dy = p.y - D.y[i], d = hyp(dx, dy) || 1; if (D.z[i] > 0 || D.vz[i] > 0) { D.vz[i] -= 620 * dt; D.z[i] += D.vz[i] * dt; if (D.z[i] <= 0) { D.z[i] = 0; D.vz[i] = 0; } }
    if (k === 1) { if (D.fly[i] && room <= 0) D.fly[i] = 0; if (!D.fly[i] && room > 0 && D.t[i] > .28 && !(S.lightNo > 0) && (d < sr || pull || (D.hm[i] && D.t[i] > RING.home))) D.fly[i] = 1; } else if (!D.fly[i] && D.t[i] > .22 && (d < (k === 0 ? xr : 58) || (pull && k !== 4 && k !== 6))) D.fly[i] = 1;
    if (D.fly[i]) {
      const v = Math.min(900, 130 + D.t[i] * 0 + (D.q[i] >= 0 ? 0 : 0) + (600 - Math.min(d, 420)) * 1.1); const f = 1 - Math.exp(-9 * dt); D.vx[i] += (dx / d * v - D.vx[i]) * f; D.vy[i] += (dy / d * v - D.vy[i]) * f;
      if (k === 1 ? d < Math.max(46, R.far * .85) : d < 20) { if (k === 1) { if (addPiece(S, D.ty[i], D.q[i], D.x[i], D.y[i], D.vx[i], D.vy[i])) { room--; S.st.pieces++; S.ev.push({ t: 'stick', x: D.x[i], y: D.y[i], ty: D.ty[i], n: R.n }); } else { D.fly[i] = 0; continue; } } else S.onPick(S, k, D.v[i], D.x[i], D.y[i]); delDrop(D, i); continue; }
    } else { const f = Math.exp(-4 * dt); D.vx[i] *= f; D.vy[i] *= f; if (k === 1 && D.t[i] > 32 || k === 0 && D.t[i] > 120) { delDrop(D, i); continue; } }
    D.x[i] = clamp(D.x[i] + D.vx[i] * dt, 14, W - 14); D.y[i] = clamp(D.y[i] + D.vy[i] * dt, 14, W - 14);
  }
}
export function delDrop(D, i) { if (D.k[i] < 2) D.c[D.k[i]]--; const l = --D.n; if (i !== l) for (const k of ['x', 'y', 'vx', 'vy', 'v', 'q', 't', 'z', 'vz', 'k', 'ty', 'fly', 'hm']) D[k][i] = D[k][l]; }

/* ---------- опасные места на полу ---------- */
// k: c круг, l полоса, r расходящееся кольцо с проходом, n конус, p лужа. tel предупреждение, dur сколько бьёт, ff урон своим железкам
export function hazard(S, o) { const h = { x: 0, y: 0, r: 60, a: 0, len: 300, w: 30, tel: .8, dur: .12, dmg: 10, ff: 0, t: 0, om: 0, hit: 0, on: 0, fx: '', own: -1, oid: 0, ...o }; if (h.own >= 0) h.oid = S.E.id[h.own]; S.hz.push(h); return h; }
export function inHaz(h, x, y, r) {
  const dx = x - h.x, dy = y - h.y; if (h.k === 'c' || h.k === 'p') return dx * dx + dy * dy < (h.r + r) ** 2;
  if (h.k === 'l') { const c = Math.cos(h.a), s = Math.sin(h.a), u = dx * c + dy * s, v = -dx * s + dy * c; return u > -r && u < h.len + r && Math.abs(v) < h.w + r; }
  if (h.k === 'r') { const d = hyp(dx, dy), q = h.r * h.f; if (Math.abs(d - q) > h.w + r) return false; return h.gap == null || Math.abs(angDiff(h.gap, Math.atan2(dy, dx))) > h.gw; }
  if (h.k === 'n') { const d = hyp(dx, dy); return d < h.r && Math.abs(angDiff(h.a, Math.atan2(dy, dx))) < h.w; } return false;
}
export function stepHaz(S, dt) {
  const p = S.p, E = S.E; for (let i = S.hz.length - 1; i >= 0; i--) {
    const h = S.hz[i]; h.t += dt; if (h.own >= 0) { if (!E.on[h.own] || E.id[h.own] !== h.oid || (h.brk && E.stun[h.own] > 0)) { S.hz.splice(i, 1); continue; } if (h.fol) { h.x = E.x[h.own]; h.y = E.y[h.own]; } } if (h.trk && h.t < h.trk) { h.x += (p.x - h.x) * Math.min(1, 7 * dt); h.y += (p.y - h.y) * Math.min(1, 7 * dt); }
    if (h.t < h.tel) { if (h.om && h.telo) h.a += h.om * dt; continue; }
    if (!h.on) { h.on = 1; S.ev.push({ t: 'haz', h }); if (h.go) h.go(S, h); if (h.ff) { const c = near(S, h.x, h.y, h.k === 'l' ? h.len : h.r, nb); const l = Array.from(nb.subarray(0, c)); for (const e of l) if (e !== h.own && E.own[e] < 0 && inHaz(h, E.x[e], E.y[e], E.r[e] * .6)) { const q = hyp(E.x[e] - h.x, E.y[e] - h.y) || 1; hurt(S, e, h.ff, SRC.world, (E.x[e] - h.x) / q * 200, (E.y[e] - h.y) / q * 200, false); if (h.fx === 'cold') { E.slow[e] = 2; E.sk[e] = .4; } } for (const b of S.barrels) if (b.on && inHaz(h, b.x, b.y, 10)) popBarrel(S, b); } }
    h.a += h.om * dt; h.f = h.k === 'r' ? Math.min(1, (h.t - h.tel) / h.dur) : 1; if (h.t > h.tel + h.dur) { S.hz.splice(i, 1); continue; }
    if (p.z < 14 && inHaz(h, p.x, p.y, h.k === 'p' ? 0 : 9)) { if (h.slow) p.slow = Math.max(p.slow, .35); if (h.dmg && (h.tick ? (h.nx || 0) <= S.t : !h.hit)) { if (hitPlayer(S, h.dmg, h.k === 'l' ? p.x - Math.cos(h.a) * 20 : h.x, h.k === 'l' ? p.y - Math.sin(h.a) * 20 : h.y, h, h.by ?? (h.own >= 0 && E.on[h.own] ? E.k[h.own] : h.fx))) { h.hit = 1; h.nx = S.t + (h.tick || 0); if (h.toss) { p.air = .55; p.vz = 230; } if (h.stick) p.slow = Math.max(p.slow, 1.4); } } }
  }
}
export function foeShot(S, x, y, a, v, d, k, r = 6) { if (S.fs.length < 160) S.fs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, d, k, r, t: 0 }); }
export function stepFoeShots(S, dt) {
  const p = S.p, R = S.ring; for (let i = S.fs.length - 1; i >= 0; i--) {
    const s = S.fs[i]; if (!s) continue; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; let dead = s.t > 4 || s.x < 0 || s.y < 0 || s.x > W || s.y > W || solidAt(S, s.x, s.y);
    if (!dead && R.n) { const d = hyp(s.x - p.x, s.y - p.y); if (d < R.far + 12) for (let j = 0; j < R.n; j++) { const dx = R.x[j] - s.x, dy = R.y[j] - s.y; if (dx * dx + dy * dy < 130) { R.h[j] -= 2.5; if (R.h[j] <= 0) breakPiece(S, j, true); S.ev.push({ t: 'parry', x: s.x, y: s.y }); dead = true; break; } } }
    if (!dead && p.z < 14 && hyp(s.x - p.x, s.y - p.y) < s.r + 12) { hitPlayer(S, s.d, s.x - s.vx * .1, s.y - s.vy * .1, undefined, s.k); dead = true; } if (dead) { S.fs[i] = S.fs[S.fs.length - 1]; S.fs.pop(); }
  }
}

/* ---------- стеллажи и стены ---------- */
export const solidAt = (S, x, y) => { for (const s of S.cell(x, y)) if (s.st === 0 && x > s.x - s.w && x < s.x + s.w && y > s.y - s.h && y < s.y + s.h) return s; return null; };
const out = [0, 0, null]; export { out as pushed };
export function collide(S, x, y, r) {
  out[2] = null; if (x < r) { x = r; out[2] = 'w'; } else if (x > W - r) { x = W - r; out[2] = 'w'; } if (y < r) { y = r; out[2] = 'w'; } else if (y > W - r) { y = W - r; out[2] = 'w'; }
  for (const s of S.cell(x, y)) { if (s.st) continue; const cx = clamp(x, s.x - s.w, s.x + s.w), cy = clamp(y, s.y - s.h, s.y + s.h); let dx = x - cx, dy = y - cy; const d = dx * dx + dy * dy; if (d >= r * r) continue; out[2] = s;
    if (d > .01) { const q = Math.sqrt(d); x = cx + dx / q * r; y = cy + dy / q * r; } else { const l = x - s.x + s.w, rr = s.x + s.w - x, u = y - s.y + s.h, b = s.y + s.h - y, m = Math.min(l, rr, u, b); if (m === l) x = s.x - s.w - r; else if (m === rr) x = s.x + s.w + r; else if (m === u) y = s.y - s.h - r; else y = s.y + s.h + r; } }
  out[0] = x; out[1] = y; return out[2];
}
// стеллаж падает в сторону (dx,dy): давит всех на площадке, роняет лом, цепляет соседний
export function topple(S, s, dx, dy, src = SRC.world) {
  if (s.st) return; s.st = 1; s.t = 0; const vert = s.w >= s.h; s.dx = vert ? 0 : Math.sign(dx) || 1; s.dy = vert ? Math.sign(dy) || 1 : 0; S.st.shelves++; S.ev.push({ t: 'topple', s });
  S.later.push({ t: .42, f: () => { s.st = 2; const cx = s.x + s.dx * 56, cy = s.y + s.dy * 56, hw = vert ? s.w : 62, hh = vert ? 62 : s.h, E = S.E, c = near(S, cx, cy, Math.max(hw, hh) + 10, nb), l = Array.from(nb.subarray(0, c)), d = 55 * RUN.hp(min(S)) * S.k.hp * S.m.world;
    for (const e of l) if (Math.abs(E.x[e] - cx) < hw + E.r[e] && Math.abs(E.y[e] - cy) < hh + E.r[e]) { hurt(S, e, d, src, s.dx * 120, s.dy * 120); if (E.on[e]) E.stun[e] = Math.max(E.stun[e], E.k[e] >= BOSS0 ? 0 : 1); }
    if (Math.abs(S.p.x - cx) < hw + 8 && Math.abs(S.p.y - cy) < hh + 8) hitPlayer(S, 18, s.x, s.y, undefined, 'shelf');
    for (let j = 0; j < 12; j++) dropScrap(S, cx + (S.R() - .5) * hw * 1.6, cy + (S.R() - .5) * hh * 1.6, S.R() < .45 ? s.ty : pickType(S, [4, 1, 1, 1, 1, 1, 1, 1, 1]), 1 + min(S) * .55);
    for (const o of S.shelves) if (o !== s && !o.st && Math.abs(o.x - cx) < hw + o.w && Math.abs(o.y - cy) < hh + o.h) topple(S, o, s.dx, s.dy, src); S.ev.push({ t: 'crash', x: cx, y: cy, hw, hh, s }); } });
}
