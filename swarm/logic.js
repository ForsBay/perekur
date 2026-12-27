// «Бунт на складе»: забег целиком. newRun → step(S, dt, input). События копятся в S.ev, их разбирает отрисовка
import { rng, clamp, TAU, angDiff } from '../lib/core.js';
import { FOES, F, BOSS0, BOSSES, RING, SCRAP, WEAPONS, EVO, ITEMS, HEROES, MAPS, THREAT, THREAT_HP, NODES, RUN, SHOW, SURGE, eventsOf, SLOTS, WMAX, IMAX, W, MIX, DAILY } from './content.js';
import * as X from './sim.js';
import { mkWeapon, stepWeapons, stepShots, stepZones, shot, WI } from './weapons.js';
import { stepFoes } from './foes.js';
import { bossAI, spawnBoss, bossBall, clearBoss } from './bosses.js';
const { hyp, SRC, near, hurt, boom, drop, dropScrap, spawn, min, ME, CELL, GN } = X;
const nb = new Int16Array(ME * 2);
export { comOf } from './sim.js';

/* ---------- сводные числа игрока ---------- */
export function calc(S) {
  const a = {}, add = (o, k = 1) => { for (const q in o) a[q] = (a[q] || 0) + o[q] * k; }, H = S.hero; add(H.m); for (const n of NODES) if (S.tree[n.id]) add(n.v, S.tree[n.id]); add({ dmg: .02, hp: 4 }, S.star); if (S.day) add(S.day); add(S.deal);
  for (const T of ITEMS) { const l = S.it[T.id] || 0; if (!l) continue; add(T.v, l); if (T.amt) for (let i = 0; i < l; i++) add({ amt: T.amt[i] }); } const g = k => a[k] || 0, old = S.m?.hp;
  S.m = { dmg: Math.max(.2, 1 + g('dmg')) * RUN.wd, cd: Math.max(.4, 1 - g('cd')), area: 1 + g('area'), dur: 1 + g('dur'), amt: g('amt'), spd: H.spd * (1 + g('spd')), hp: Math.round((H.hp + g('hp')) * (1 + g('hpk'))), arm: g('arm'), reg: g('reg'), xp: 1 + g('xp'), coin: 1 + g('coin'), pick: 1 + g('pick'), cap: clamp(RING.cap + g('cap'), 40, 160), slow: Math.max(0, 1 + g('slow')),
    rdmg: 1 + g('rdmg'), rhp: Math.max(.3, 1 + g('rhp')), tdmg: 1 + g('tdmg'), back: RING.back + g('back'), twin: g('twin'), crit: .05 + g('crit'), light: 1 + g('light'), range: 1 + g('range') + (S.map.range || 0), zap: g('zap'), half: g('half'), world: 1, slots: g('slots') || SLOTS, card: 3 + g('card'), wlv: g('wlv'), start: g('start'), life: g('life') };
  if (old && S.m.hp > old) S.p.hp += S.m.hp - old; S.p.hp = Math.min(S.p.hp, S.m.hp); S.mv++;
}

export function newRun(o = {}) {
  const R = rng(o.seed ?? 1), hero = HEROES.find(h => h.id === (o.hero || 'bolt')), map = MAPS.find(m => m.id === (o.map || 'dock')), th = clamp(o.threat || 1, 1, 10), T = {}; for (let i = 0; i < th; i++) for (const [k, v] of Object.entries(THREAT[i])) if (k !== 'say') T[k] = (T[k] || 0) + v; const day = o.day ? DAILY.find(d => d.id === o.day) : null;
  const S = { t: 0, tick: 0, seed: o.seed ?? 1, R, hero, map, threat: th, T, tree: o.tree || {}, star: o.star || 0, day, deal: {}, open: o.weapons || WEAPONS.map(w => w.id), mode: hero.ring, uid: 0, mv: 0, lvl: 1, xp: 0, need: RUN.xp(1), pend: 0, w: [], it: {}, ban: [], reroll: 1 + (o.tree?.reroll || 0), bans: 1 + (o.tree?.ban || 0), coins: 0, over: '', win: false, first: !!o.first,
    p: { x: W / 2, y: W / 2 + 40, vx: 0, vy: 0, kx: 0, ky: 0, a: Math.PI / 2, hp: 100, inv: 0, dash: 0, dx: 0, dy: 0, light: 0, slow: 0, blind: 0, z: 0, vz: 0, air: 0, clean: 0 }, ring: X.mkRing(), balls: [], E: X.mkFoes(), head: new Int16Array(GN * GN).fill(-1), next: new Int16Array(ME), cnt: new Uint8Array(GN * GN), bigs: [], aura: [], grp: {}, jk: {}, bo: [],
    sh: [], fs: [], zn: [], hz: [], later: [], D: X.mkDrops(), trail: [], ev: [], evh: 0, evb: 0, evg: 0, seen: {}, rq: 1, gather: 0, lightNo: 0, pull: 0, molten: 0, col: { c: 0, t: 0 }, greed: 0, loose: 0, looseEv: 0, dashCd: 0, latch: 0, bt: 0, acc: 0, showI: 0, evI: 0, evl: eventsOf(rng((o.seed ?? 1) * 7 + 5)), surge: null, bossN: 0, eliteT: RUN.elite[0], job: null, siren: null, box: null, view: { hw: 270, hh: 640 },
    st: { by: {}, dmg: new Float64Array(20), foes: {}, kills: 0, sweep: 0, best: 0, broke: 0, block: 0, hurt: 0, throws: 0, pieces: 0, hose: 0, thief: 0, gold: 0, elites: 0, shelves: 0, jobs: 0, weak: 0, switches: 0, bosses: [], coms: [], evos: [], ring: 0, clean: 0, evoT: 0, ballK: 0, burst: 0 }, onPick, onBossDie };
  S.k = { hp: 1 + THREAT_HP * (th - 1) + (day?.hp || 0), dmg: 1 + (T.dmg || 0) + .03 * (th - 1), spd: 1 + (T.spd || 0) + (day?.fspd || 0), rate: 1 + (T.rate || 0) + (day?.rate || 0), scr: 1 + (day?.scr || 0), pd: 1, boss: 1, elite: 1 + (T.elite || 0) + (day?.elite || 0) };
  S.edge = a => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), r = Math.max(330, Math.min((S.view.hw + 46) / (c || 1e-3), (S.view.hh + 46) / (s || 1e-3))); return [Math.cos(a) * r, Math.sin(a) * r]; };
  calc(S); S.p.hp = S.m.hp; S.life = S.m.life; S.w.push(mkWeapon(hero.w, 1 + S.m.wlv)); buildMap(S); for (let i = 0; i < S.m.start; i++) X.addPiece(S, S.R() < .6 ? 0 : S.R() * 9 | 0, 1, S.p.x + (S.R() - .5) * 90, S.p.y + (S.R() - .5) * 90); return S;
}

/* ---------- склад ---------- */
function buildMap(S) {
  const R = S.R, B = W / 4; S.shelves = []; S.barrels = []; S.belts = []; S.pools = []; S.sw = []; S.gates = [[W / 2, 34], [W - 34, W / 2], [W / 2, W - 34], [34, W / 2]].map(([x, y], i) => ({ x, y, n: i + 1 })); const id = S.map.id;
  const H = (x, y) => S.shelves.push({ x, y, w: 64, h: 17, st: 0, t: 0, v: R() * 3 | 0, ty: R() * 9 | 0 }), V = (x, y) => S.shelves.push({ x, y, w: 17, h: 64, st: 0, t: 0, v: 3 + (R() * 2 | 0), ty: R() * 9 | 0 });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = (i + .5) * B, y = (j + .5) * B, k = (i * 5 + j * 3 + (S.seed % 7)) % 6, q = () => (R() - .5) * 50; const dx = Math.abs(x - W / 2) < B && Math.abs(y - W / 2) < B ? (x < W / 2 ? -70 : 70) : 0, dy = dx ? (y < W / 2 ? -70 : 70) : 0, X0 = x + dx, Y0 = y + dy;
    if (k === 0) { H(X0 + q(), Y0 - 95); H(X0 + q(), Y0 + 95); } else if (k === 1) { V(X0 - 100, Y0 + q()); V(X0, Y0 + q()); V(X0 + 100, Y0 + q()); } else if (k === 2) { H(X0 - 60, Y0 - 80); V(X0 + 105, Y0 + 40); S.barrels.push(mkB(X0 - 40, Y0 + 60)); } else if (k === 3) { S.belts.push(R() < .5 ? { x: X0, y: Y0, w: 170, h: 30, dx: R() < .5 ? 1 : -1, dy: 0 } : { x: X0, y: Y0, w: 30, h: 170, dx: 0, dy: R() < .5 ? 1 : -1 }); S.barrels.push(mkB(X0 + 90, Y0 + 90)); } else if (k === 4) { H(X0, Y0 + q()); S.barrels.push(mkB(X0 + 110, Y0 - 60), mkB(X0 + 134, Y0 - 34)); } else { V(X0 - 70, Y0 - 50); H(X0 + 60, Y0 + 85); }
    if ((i + j * 2) % 5 === 2) S.sw.push({ x: x + (i < 2 ? 130 : -130), y: y + (j < 2 ? 130 : -130), cd: 0 }); }
  if (id === 'paint') for (let i = 0; i < 9; i++) S.pools.push({ k: 'paint', c: i % 3, x: 200 + R() * (W - 400), y: 200 + R() * (W - 400), r: 62, cd: 0 }); if (id === 'foundry') { for (let i = 0; i < 4; i++) S.pools.push({ k: 'forge', x: B * (1 + i % 2 * 2), y: B * (1 + (i >> 1) * 2), r: 58, cd: 0 }); for (let i = 0; i < 6; i++) S.pools.push({ k: 'lava', x: 240 + R() * (W - 480), y: 240 + R() * (W - 480), r: 56 + R() * 22, cd: 0 }); S.pools = S.pools.filter(p => p.k !== 'lava' || hyp(p.x - W / 2, p.y - W / 2) > 240); }
  const cells = new Array(GN * GN), none = []; for (const s of S.shelves) for (let y = Math.floor((s.y - s.h - 40) / CELL) + 1; y <= Math.floor((s.y + s.h + 40) / CELL) + 1; y++) for (let x = Math.floor((s.x - s.w - 40) / CELL) + 1; x <= Math.floor((s.x + s.w + 40) / CELL) + 1; x++) (cells[y * GN + x] ||= []).push(s); S.cell = (x, y) => cells[(y / CELL + 1 | 0) * GN + (x / CELL + 1 | 0)] || none;
  S.fk = null; S.fkT = 26; S.boltT = 14;
}
const mkB = (x, y) => ({ x, y, on: 1, t: 0 });

/* ---------- бросок ---------- */
export function throwBall(S, dx, dy) {
  const R = S.ring, p = S.p, l = hyp(dx, dy); if (S.over || l < .01) return false; dx /= l; dy /= l;
  if (R.n < RING.min) { if (S.dashCd > 0) { S.ev.push({ t: 'empty' }); return false; } S.dashCd = 2.4; p.dash = .17; p.dx = dx; p.dy = dy; p.inv = Math.max(p.inv, .22); S.ev.push({ t: 'dash', x: p.x, y: p.y, a: Math.atan2(dy, dx) }); return false; }
  const com = X.comOf(S), take = S.m.half && R.n >= RING.min * 2 ? Math.ceil(R.n / 2) : R.n, P = []; let q = 0; for (let j = 0; j < take; j++) { const i = R.n - 1; q += R.q[i]; P.push({ x: R.x[i] - p.x, y: R.y[i] - p.y, ty: R.ty[i], q: R.q[i] }); X.delPiece(S, i); }
  const b = launch(S, p.x + dx * 12, p.y + dy * 12, dx, dy, take, q / take, com, P); S.st.throws++; if (com >= 0 && !S.st.coms.includes(com)) S.st.coms.push(com); if (S.m.twin > 0) S.later.push({ t: .2, f: () => launch(S, p.x, p.y, dx, dy, Math.max(8, Math.round(take * .5)), q / take, com, P.slice(0, take >> 1), S.m.twin * 1.0) });
  p.dash = RING.dashT; p.dx = -dx; p.dy = -dy; p.light = RING.lightT * S.m.light; p.inv = Math.max(p.inv, RING.inv * Math.min(1, .45 + take / 90)); S.lightNo = .4; S.greed *= .3; S.loose *= Math.max(0, 1 - take / 45); const E = S.E; for (const c = near(S, p.x, p.y, RING.wave * Math.min(1, take / 50), nb), l = Array.from(nb.subarray(0, c)); l.length;) { const i = l.pop(); if (E.big[i]) continue; const ex = E.x[i] - p.x, ey = E.y[i] - p.y, q = hyp(ex, ey) || 1; E.kx[i] += ex / q * 420; E.ky[i] += ey / q * 420; E.stun[i] = Math.max(E.stun[i], RING.stun); }   // отдача расталкивает прижавшихся
  for (let j = 0; j < E.n; j++) { const i = E.act[j]; if (E.k[i] === F.pliers && E.st[i] && E.on[i]) { E.st[i] = 0; E.c[i] = 2; E.stun[i] = 1.4; E.kx[i] = dx * 420; E.ky[i] = dy * 420; hurt(S, i, b.d * .8, SRC.ball); } }
  S.ev.push({ t: 'throw', n: take, com, x: p.x, y: p.y, a: Math.atan2(dy, dx), d: b.d }); return true;
}
function launch(S, x, y, dx, dy, n, q, com, P, free = 0) {
  const red = S.col.t > 0 && S.col.c === 0 ? 1.45 : 1, hot = S.molten > 0 && !free, d = RING.tk * 10 / 10 * Math.pow(n, RING.tpow) * (1 + RING.tq * (q - 1)) * S.m.tdmg * red * (hot ? 2 : 1) * (com === 0 ? 1.33 : com === 9 ? 1.15 : 1) * (free ? free / Math.pow(.5, RING.tpow) : 1);
  const b = { x, y, vx: dx, vy: dy, n, q, com, d, r: (17 + 4.7 * Math.sqrt(n)) * (com === 7 ? 1.2 : 1), pow: n, trav: 0, max: (RING.range + RING.rangeN * n) * S.m.range, t: 0, st: 'fly', P, step: 0, tick: 0, free, hot, z: 0, kills: S.st.kills, hits: 0, hop: 4, spin: 0, id: ++S.uid }; if (hot) { S.molten = 0; } S.balls.push(b); S.st.sweep = free ? S.st.sweep : 0; return b;
}
function ballHit(S, b, e, k = 1) {
  const E = S.E, com = b.com, a = Math.atan2(E.y[e] - b.y, E.x[e] - b.x), side = angDiff(Math.atan2(b.vy, b.vx), a), boss = E.k[e] >= BOSS0; b.hits++; let d = b.d * k;
  if (com === 2 || b.hot || com === 9) X.ignite(E, e, b.d * .16, 3, SRC.ball); if (com === 7 || com === 9) E.pnt[e] = 7; if (com === 8 && !boss) { E.stun[e] = 2.3; E.ice[e] = 2.4; } if (E.k[e] === F.helm) { E.st[e] = 1; E.t[e] = 3; E.stun[e] = 2.6; d *= 1.5; } if (boss) d *= bossBall(S, e, b.n);
  if (S.evh < 26) S.ev.push({ t: 'ballhit', x: E.x[e], y: E.y[e], n: b.n, big: E.big[e] }); hurt(S, e, d, SRC.ball, b.vx * 420 - Math.sin(Math.atan2(b.vy, b.vx)) * Math.sign(side) * 260, b.vy * 420 + Math.cos(Math.atan2(b.vy, b.vx)) * Math.sign(side) * 260);
}
function burst(S, b, k = 1) {
  const { com, n } = b, r = (RING.burst + RING.burstN * n) * (com === 7 ? 1.3 : 1) * (.8 + .2 * S.m.area), E = S.E; b.dead = 1; boom(S, b.x, b.y, r, b.d * .72 * k, SRC.ball, 330, { t: '', f: e => { if (com === 8 && E.k[e] < BOSS0) { E.stun[e] = 2.6; E.ice[e] = 2.7; } if (com === 7 || com === 9) E.pnt[e] = 7; if (com === 2 || b.hot) X.ignite(E, e, b.d * .16, 3, SRC.ball); } });
  const m = Math.min(b.free ? 6 : 26, 4 + n * .2 | 0) * (com === 0 ? 1.5 : 1); for (let i = 0; i < m; i++) { const a = i / m * TAU + S.R() * .3, v = 420 + S.R() * 160; shot(S, { k: 'shard', ty: b.P[i % Math.max(1, b.P.length)]?.ty || 0, x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a, d: b.d * .26, p: 2, life: .34 + S.R() * .2, src: SRC.ball, r: 8 }); }
  if (!b.free) { const back = Math.round(n * Math.min(1, S.m.back)); for (let i = 0; i < back; i++) { const q = b.P[i * 7 % b.P.length]; dropScrap(S, b.x + (S.R() - .5) * 30, b.y + (S.R() - .5) * 30, q.ty, q.q, 120 + S.R() * (180 + n * 1.6), 1); }
    const k = S.st.sweep, h = k >= RING.fixK ? Math.min(RING.fixM, RING.fix * k) * S.m.hp : 0; if (h > 0 && S.p.hp > 0 && S.p.hp < S.m.hp) { S.p.hp = Math.min(S.m.hp, S.p.hp + h); S.ev.push({ t: 'fix', x: S.p.x, y: S.p.y, v: h }); } }
  if (!b.free && S.st.sweep >= 8) X.dropXp(S, b.x, b.y, S.st.sweep * RING.xpK);   // снёс ряд: премия опытом
  S.ev.push({ t: 'burst', x: b.x, y: b.y, n, com, r, free: b.free, hot: b.hot, k: S.st.sweep }); S.st.best = Math.max(S.st.best, S.st.sweep); S.st.burst = Math.max(S.st.burst, n);
}
function stepBalls(S, dt) {
  const E = S.E, p = S.p; for (let bi = S.balls.length - 1; bi >= 0; bi--) {
    const b = S.balls[bi]; b.t += dt; b.spin += dt * 9; if (b.dead) { S.st.best = Math.max(S.st.best, S.st.sweep); b.gone = (b.gone || 0) + dt; if (b.gone > .5) S.balls.splice(bi, 1); continue; }
    if (b.st === 'hop') { const k = Math.min(1, b.ht / .36); b.ht += dt; b.x = b.hx + (b.tx - b.hx) * k; b.y = b.hy + (b.ty - b.hy) * k; b.z = Math.sin(k * Math.PI) * 95; if (k >= 1) { b.z = 0; S.ev.push({ t: 'boom', x: b.x, y: b.y, r: b.r * 1.6, k: 'slam' }); boom(S, b.x, b.y, b.r * 1.6, b.d * .62, SRC.ball, 300, { t: '' }); if (!hopTo(S, b)) burst(S, b); } continue; }
    if (b.st === 'back') { const dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy) || 1; b.vx += (dx / d - b.vx) * Math.min(1, 6 * dt); b.vy += (dy / d - b.vy) * Math.min(1, 6 * dt); if (d < 40 || b.t > 6) { b.dead = 1; const n = Math.round(b.n * .6); for (let i = 0; i < n; i++) { const a = S.R() * TAU; X.addPiece(S, b.P[i % b.P.length].ty, b.q, p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30, Math.cos(a) * 200, Math.sin(a) * 200); } S.ev.push({ t: 'catch', x: p.x, y: p.y, n }); continue; } }
    const v = RING.spd * (b.com === 1 ? .95 : .42 + .58 * Math.max(0, b.pow / b.n)) * (b.t < .05 ? .4 : 1), s = v * dt; b.x += b.vx * s; b.y += b.vy * s; b.trav += s; const c = near(S, b.x, b.y, b.r, nb), l = Array.from(nb.subarray(0, c)); let stop = false;
    for (const e of l) { if (!E.on[e] || E.bh[e] > S.t) continue; E.bh[e] = S.t + .32; const m = E.k[e] >= BOSS0 ? 99 : (FOES[E.k[e]].m) * (E.el[e] ? 2 : 1); ballHit(S, b, e, m === 99 ? 1.25 : 1); if (m === 99) stop = true; else b.pow -= m * (b.com === 1 ? .08 : .42); }
    for (let i = S.fs.length - 1; i >= 0; i--) if (hyp(S.fs[i].x - b.x, S.fs[i].y - b.y) < b.r + 8) S.fs.splice(i, 1); for (const q of S.barrels) if (q.on && hyp(q.x - b.x, q.y - b.y) < b.r + 12) X.popBarrel(S, q);
    if (S.fk && S.fk.go && Math.abs(S.fk.x - b.x) < 60 && Math.abs(S.fk.y - b.y) < 50 && b.n > 20 && !S.fk.hit) { S.fk.hit = 1; drop(S, 'case', S.fk.x, S.fk.y, { v: 1 }); for (let i = 0; i < 20; i++) dropScrap(S, S.fk.x, S.fk.y, S.R() * 9 | 0, 1 + min(S) * .55, 200); S.ev.push({ t: 'fkhit', x: S.fk.x, y: S.fk.y }); stop = true; }
    b.step += s; const every = b.com === 4 ? 66 : b.com === 2 || b.hot ? 38 : b.com === 7 ? 48 : 0; if (every && b.step > every) { b.step = 0; if (b.com === 4) boom(S, b.x + (S.R() - .5) * 60, b.y + (S.R() - .5) * 60, 62 + b.n * .3, b.d * .42, SRC.ball, 160, { t: 'gas' }); else if (b.com === 7) S.zn.push({ k: 'paint', x: b.x, y: b.y, r: 44 + b.r * .4, t: 0, dur: 4, tick: .4, n: 0, d: 0, src: SRC.ball, paint: 1, slow: .7 }); else S.zn.push({ k: 'fire', x: b.x, y: b.y, r: 34 + b.r * .25, t: 0, dur: 3.2, tick: .3, n: 0, d: b.d * .09, src: SRC.ball, burn: b.d * .06 }); }
    if (b.com === 5 || b.com === 9) { b.tick -= dt; if (b.tick <= 0) { b.tick = b.com === 5 ? .06 : .14; const e = X.nearest(S, b.x + (S.R() - .5) * 200, b.y + (S.R() - .5) * 200, 170); if (e >= 0) { S.ev.push({ t: 'zap', x: b.x, y: b.y, x2: E.x[e], y2: E.y[e], big: 1 }); hurt(S, e, b.d * .34, SRC.ball); } } }
    const sf = X.solidAt(S, b.x + b.vx * b.r * .5, b.y + b.vy * b.r * .5); if (sf && b.n >= 14) { X.topple(S, sf, b.vx, b.vy, SRC.ball); S.st.ballSh = (S.st.ballSh || 0) + 1; if (b.com !== 1) stop = true; } const wall = b.x < 24 || b.y < 24 || b.x > W - 24 || b.y > W - 24; if (wall) { b.x = clamp(b.x, 24, W - 24); b.y = clamp(b.y, 24, W - 24); }
    if (stop || wall || b.pow <= 0 || b.trav > b.max) { if (b.com === 1 && b.st === 'fly') { b.st = 'back'; b.trav = -9999; boom(S, b.x, b.y, 60 + b.n * .6, b.d * .5, SRC.ball, 220, { t: 'slam' }); E.bh.fill(0); } else if (b.com === 1) { if (stop) b.pow = b.n; } else if (b.com === 3) { b.dead = 1; const z = { k: 'hole', x: b.x, y: b.y, r: 80, pr: 2.9, pull: 340, t: 0, dur: 1.45, tick: .25, n: 0, d: b.d * .1, src: SRC.ball, bn: b.n, end: () => { b.dead = 0; burst(S, b, 1.45); } }; S.zn.push(z); S.ev.push({ t: 'hole', x: b.x, y: b.y }); } else if (b.com === 6 && hopTo(S, b)) { boom(S, b.x, b.y, b.r * 1.5, b.d * .6, SRC.ball, 260, { t: 'slam' }); } else burst(S, b); }
  }
}
function hopTo(S, b) { if (b.hop-- <= 0) return false; const c = X.crowd(S, b.x, b.y, 340, 70) || X.crowd(S, b.x, b.y, 340); if (!c) return false; b.st = 'hop'; b.ht = 0; b.hx = b.x; b.hy = b.y; b.tx = c.x; b.ty = c.y; return true; }

/* ---------- игрок ---------- */
function stepPlayer(S, dt, I) {
  const p = S.p, m = S.m, n = S.ring.n, slip = S.map.slip; for (const k of ['inv', 'light', 'slow', 'blind']) if (p[k] > 0) p[k] -= dt; S.dashCd -= dt; S.lightNo -= dt; p.clean += dt; S.st.clean = Math.max(S.st.clean, p.clean / 60); if (S.pull > 0) S.pull -= dt; if (S.molten > 0) { S.molten -= dt; S.mt = (S.mt || 0) - dt; if (S.mt <= 0 && n) { S.mt = .7; X.breakPiece(S, S.R() * n | 0, true); } } if (S.col.t > 0) { S.col.t -= dt; if (S.col.c === 2) p.hp = Math.min(m.hp, p.hp + 2.4 * dt); }
  p.hp = Math.min(m.hp, p.hp + m.reg * dt); let mx = I.mx || 0, my = I.my || 0; const l = hyp(mx, my); if (l > 1) { mx /= l; my /= l; } if (p.z > 0 || p.vz > 0) { p.vz -= 760 * dt; p.z += p.vz * dt; if (p.z <= 0) { p.z = 0; p.vz = 0; S.ev.push({ t: 'thud', x: p.x, y: p.y, k: 1 }); } mx *= .35; my *= .35; }
  let sp = 146 * m.spd * (1 - RING.slow * m.slow * Math.pow(Math.min(1, n / 120), RING.slowPow)); if (p.light > 0) sp *= RING.lightSpd; if (p.slow > 0) sp *= .55; sp *= Math.pow(.8, Math.min(3, S.latch)); if (S.job?.h) sp *= .86; p.sp = sp;
  const k = 1 - Math.exp(-(slip ? 3.7 : 13) * dt); p.vx += (mx * sp - p.vx) * k; p.vy += (my * sp - p.vy) * k; const kd = Math.exp(-8 * dt); p.kx *= kd; p.ky *= kd; let vx = p.vx + p.kx, vy = p.vy + p.ky; if (p.dash > 0) { p.dash -= dt; vx += p.dx * RING.dashV; vy += p.dy * RING.dashV; }
  for (const b of S.belts) if (p.z < 1 && Math.abs(p.x - b.x) < b.w && Math.abs(p.y - b.y) < b.h) { vx += b.dx * 80; vy += b.dy * 80; } X.collide(S, p.x + vx * dt, p.y + vy * dt, 14); p.x = X.pushed[0]; p.y = X.pushed[1]; if (l > .12) { const a = Math.atan2(my, mx); p.a += angDiff(p.a, a) * Math.min(1, 14 * dt); p.mv = 1; } else p.mv = 0; S.st.ring = Math.max(S.st.ring, n);
}
function onPick(S, k, v, x, y) {
  const D = X.DK; if (k === D.xp) { S.xp += v * S.m.xp; S.ev.push({ t: 'xp', x, y }); while (S.xp >= S.need) { S.xp -= S.need; S.lvl++; S.need = RUN.xp(S.lvl); S.pend++; S.ev.push({ t: 'lvl', n: S.lvl }); } }
  else if (k === D.coin) { S.coins += v; S.ev.push({ t: 'coin', x, y, v }); } else if (k === D.heal) { const h = S.m.hp * .3; S.p.hp = Math.min(S.m.hp, S.p.hp + h); S.ev.push({ t: 'fix', x, y, v: h }); } else if (k === D.pull) { S.pull = 1.4; S.ev.push({ t: 'pull', x, y }); }
  else if (k === D.case) { const got = openCase(S, v); S.ev.push({ t: 'case', x, y, got, v }); } else if (k === D.box) { S.box = null; S.deals = S.R.shuffle(DEALS.slice()).slice(0, 2); S.ev.push({ t: 'deal' }); }
}

/* ---------- карточки уровня ---------- */
export const plan = S => S.st.bosses.length > 0 || S.t > RUN.evoT;   // чертёж сборок лежит у первого босса
export const canEvo = (S, w) => plan(S) && !w.evo && w.lv >= WMAX && S.it[WEAPONS[w.i].need] >= RUN.evoI;
export function offers(S, n = S.m.card) {
  const out = [], pool = [], has = id => S.w.find(w => w.id === id), nW = S.w.length, nI = Object.keys(S.it).length, slots = S.m.slots; for (const w of S.w) if (canEvo(S, w)) out.push({ k: 'evo', id: w.id });
  for (const T of WEAPONS) { const w = has(T.id); if (S.ban.includes(T.id)) continue; if (w) { if (w.lv < WMAX) pool.push({ k: 'w', id: T.id, lv: w.lv + 1, p: 3 }); } else if (nW < slots && S.open.includes(T.id)) pool.push({ k: 'w', id: T.id, lv: 1, new: 1, p: nW < 2 ? 2.4 : 1.1 }); }
  for (const T of ITEMS) { const l = S.it[T.id] || 0; if (S.ban.includes(T.id)) continue; const want = S.w.some(w => WEAPONS[w.i].need === T.id); if (l) { if (l < IMAX) pool.push({ k: 'i', id: T.id, lv: l + 1, p: 2 }); } else if (nI < SLOTS) pool.push({ k: 'i', id: T.id, lv: 1, new: 1, p: want ? 2.8 : 1.1 }); }
  while (out.length < n && pool.length) { const c = S.R.weighted(pool, q => q.p); pool.splice(pool.indexOf(c), 1); out.push(c); } for (const id of ['heal', 'coin', 'scrap']) if (out.length < Math.min(3, n)) out.push({ k: 'x', id }); return out.slice(0, n);
}
export function take(S, c) {
  if (c.k === 'evo') { const w = S.w.find(w => w.id === c.id); w.evo = true; w.sv = -1; if (!S.st.evos.length) S.st.evoT = min(S); S.st.evos.push(c.id); S.ev.push({ t: 'evo', id: c.id }); } else if (c.k === 'w') { const w = S.w.find(w => w.id === c.id); if (w) { w.lv = Math.min(WMAX, w.lv + 1); w.sv = -1; } else S.w.push(mkWeapon(c.id)); } else if (c.k === 'i') S.it[c.id] = (S.it[c.id] || 0) + 1;
  else if (c.id === 'heal') S.p.hp = Math.min(S.m.hp, S.p.hp + S.m.hp * .35); else if (c.id === 'coin') S.coins += 15 + min(S) * 2 | 0; else for (let i = 0; i < 40; i++) dropScrap(S, S.p.x, S.p.y, S.R() * 9 | 0, 1 + min(S) * .55, 160); calc(S);
}
export function choose(S, c) { S.pend = Math.max(0, S.pend - 1); take(S, c); }
export function banCard(S, c) { if (S.bans <= 0 || c.k === 'x' || c.k === 'evo') return false; S.bans--; S.ban.push(c.id); return true; }
function openCase(S, v) { const got = []; for (let j = 0; j < v; j++) { const e = S.w.find(w => canEvo(S, w)); let c = e ? { k: 'evo', id: e.id } : null; if (!c) { const l = [...S.w.filter(w => w.lv < WMAX).map(w => ({ k: 'w', id: w.id, lv: w.lv + 1 })), ...Object.entries(S.it).filter(([, l]) => l < IMAX).map(([id, l]) => ({ k: 'i', id, lv: l + 1 }))]; c = l.length ? S.R.pick(l) : { k: 'x', id: 'coin' }; } take(S, c); got.push(c); } S.coins += 4 * v; return got; }
const PCT = v => Math.round(v * 100);
export function upText(T, lv) { if (lv <= 1) return T.say; const u = T.up[lv - 2], o = []; if (u.n) o.push(`+${u.n} ${{ nail: 'гвоздь', grinder: 'диск', weld: 'враг в цепочке дуги', drill: 'сверло', mag: 'рука', turret: 'турель', chain: 'гиря', tape: 'удар лентой', foam: 'лужа пены', glue: 'мина', drone: 'бомба' }[T.id] || 'штука'}`); if (u.p) o.push('пробивает на одного врага больше'); if (u.d) o.push(`урон +${PCT(u.d)}%`); if (u.cd) o.push(`бьёт чаще на ${PCT(u.cd)}%`); if (u.a) o.push(`размер +${PCT(u.a)}%`); if (u.u) o.push(`действует дольше на ${PCT(u.u)}%`); const s = o.join(', '); return s[0].toUpperCase() + s.slice(1); }

/* ---------- чёрный ящик ---------- */
export const DEALS = [
  { id: 'lv', good: 'Два уровня сразу', bad: 'Минуту все бегают на 30% быстрее' }, { id: 'full', good: 'Полный ком батареек', bad: 'Придут два охотника' }, { id: 'heal', good: 'Полная починка', bad: 'Кольцо рассыплется' },
  { id: 'dmg', good: 'Урон +25% до конца', bad: 'Прочность −25' }, { id: 'coin', good: '80 жетонов', bad: 'Три элиты рядом' }, { id: 'case', good: 'Чемодан инструмента', bad: 'Минуту лом не липнет' },
];
export function deal(S, id) {
  S.deals = null; if (!id) return; const p = S.p; if (id === 'lv') { S.pend += 2; S.lvl += 2; S.need = RUN.xp(S.lvl); S.haste = 60; S.ev.push({ t: 'lvl', n: S.lvl }); } else if (id === 'full') { while (S.ring.n < S.m.cap) X.addPiece(S, 5, 1 + min(S) * .55, p.x + (S.R() - .5) * 160, p.y + (S.R() - .5) * 160); for (let i = 0; i < 2; i++) at(S, F.hunter, S.R() * TAU, { hp: min(S) < 7 ? .6 : 1 }); } else if (id === 'heal') { p.hp = S.m.hp; X.losePieces(S, S.ring.n, p.x, p.y); } else if (id === 'dmg') { S.deal.dmg = (S.deal.dmg || 0) + .25; S.deal.hp = (S.deal.hp || 0) - 25; calc(S); }
  else if (id === 'coin') { S.coins += 80; for (let i = 0; i < 3; i++) elite(S); } else if (id === 'case') { drop(S, 'case', p.x + 40, p.y, { v: 1 }); S.lightNo = 60; }
}

/* ---------- режиссёр ---------- */
function at(S, k, a, o) { const p = S.p; for (let i = 0; i < 7; i++) { const e = S.edge(a), x = p.x + e[0], y = p.y + e[1]; if (x > 24 && y > 24 && x < W - 24 && y < W - 24 && !X.solidAt(S, x, y)) return spawn(S, k, x, y, o); a += 2.4; } const e = S.edge(a); return spawn(S, k, p.x + e[0], p.y + e[1], o); }
function elite(S) { const m = min(S), l = FOES.map((f, i) => i).filter(i => FOES[i].at <= m && FOES[i].w > 0 && !['thief', 'oiler', 'hunter', 'bolt', 'jack'].includes(FOES[i].id)), i = at(S, S.R.pick(l), S.R() * TAU, { el: 1 + (S.R() * 7 | 0), hp: m < 4 ? .7 : 1 }); if (i >= 0) S.ev.push({ t: 'elite', el: S.E.el[i], k: S.E.k[i] }); }
function show(S, what, id, n) {
  const p = S.p, R = S.R, k = F[id], a = R() * TAU; if (what === 'ring') for (let i = 0; i < n; i++) { const q = i / n * TAU, r = 330, e = spawn(S, k, p.x + Math.cos(q) * r, p.y + Math.sin(q) * r); if (e >= 0) E0(S, e, .7); }
  else if (what === 'stream') { const px = -Math.sin(a), py = Math.cos(a), e = S.edge(a); for (let i = 0; i < n; i++) { const u = (i % 4 - 1.5) * 24, v = (i / 4 | 0) * 28, j = spawn(S, k, p.x + e[0] + px * u + Math.cos(a) * v, p.y + e[1] + py * u + Math.sin(a) * v); if (j >= 0) S.E.a[j] = a + Math.PI; } S.ev.push({ t: 'arrow', a, k }); }
  else if (what === 'wall') { const e = S.edge(a), px = -Math.sin(a), py = Math.cos(a); for (let i = 0; i < n; i++) spawn(S, k, p.x + e[0] + px * (i - n / 2) * 40, p.y + e[1] + py * (i - n / 2) * 40); S.ev.push({ t: 'arrow', a, k }); }
  else if (what === 'rush') for (let i = 0; i < n; i++) at(S, k, a + (i - n / 2) * .4); else if (what === 'pair') for (let i = 0; i < n; i++) at(S, k, a + (i % 2) * Math.PI + (R() - .5) * .6);
  else if (what === 'snake') { const g = ++S.uid % 60000, e = S.edge(a); let l = -1; S.grp[g] = { n }; for (let i = 0; i < n; i++) { const j = spawn(S, k, p.x + e[0] + Math.cos(a) * i * 20, p.y + e[1] + Math.sin(a) * i * 20); if (j < 0) { S.grp[g].n--; continue; } S.E.gr[j] = g; S.E.lk[j] = l; l = j; } S.ev.push({ t: 'arrow', a, k }); }
  else if (what === 'link') for (let i = 0; i < n; i++) { const x = at(S, k, a + i), y = at(S, k, a + i + Math.PI); if (x >= 0 && y >= 0) { S.E.lk[x] = y; S.E.lk[y] = x; S.E.gr[x] = S.E.gr[y] = i * 2; } }
}
const E0 = (S, e, t) => { S.E.t[e] = t; };
function event(S, id) {
  const p = S.p, R = S.R; if (id === 'job') { const k = R.pick(['haul', 'haul', 'collect', 'smash']); if (k === 'haul') { const g = S.gates.filter(g => hyp(g.x - p.x, g.y - p.y) > 500), q = R.pick(g.length ? g : S.gates), a = R() * TAU; S.job = { k, x: clamp(p.x + Math.cos(a) * 170, 80, W - 80), y: clamp(p.y + Math.sin(a) * 170, 80, W - 80), g: q, t: 60, T: 60, h: 0 }; } else if (k === 'collect') S.job = { k, ty: 1 + (R() * 8 | 0), n: 0, need: 14, t: 45, T: 45, s: S.st.pieces }; else S.job = { k, n: 0, need: 3, t: 55, T: 55, s: S.st.ballSh || 0 }; S.ev.push({ t: 'job', k }); }
  else if (id === 'gold') { const i = spawn(S, F.gold, clamp(p.x + (R() < .5 ? -1 : 1) * 210, 100, W - 100), clamp(p.y - 80, 100, W - 100)); S.ev.push({ t: 'gold', i }); } else if (id === 'box') { const a = R() * TAU; drop(S, 'box', clamp(p.x + Math.cos(a) * 190, 60, W - 60), clamp(p.y + Math.sin(a) * 190, 60, W - 60), { sp: 0 }); S.ev.push({ t: 'boxdrop' }); } else if (id === 'siren') { S.siren = { t: 18, a: R() * TAU }; S.ev.push({ t: 'siren', a: S.siren.a }); } else if (SURGE[id]) { S.surge = { k: id, t: SURGE[id].T, T: SURGE[id].T, sp: 0 }; S.ev.push({ t: 'surge', k: id }); if (id === 'magnet') for (let i = 0; i < 22; i++) scrapRing(S, 150 + R() * 280); }
}
const scrapRing = (S, r) => { const a = S.R() * TAU; X.dropScrap(S, clamp(S.p.x + Math.cos(a) * r, 40, W - 40), clamp(S.p.y + Math.sin(a) * r, 40, W - 40), S.R() * 9 | 0, 1 + min(S) * .55, 0); };
function stepSurge(S, dt) {
  const G = S.surge, p = S.p, R = S.R, m = min(S); if (!G) return; if ((G.t -= dt) <= 0) { S.surge = null; S.ev.push({ t: 'surgeend', k: G.k }); return; }
  if (G.k === 'magnet') { S.pull = Math.max(S.pull, .2); if ((G.sp -= dt) <= 0) { G.sp = .3; scrapRing(S, 240 + R() * 160); } }
  else if (G.k === 'crates' && G.t > 1.2 && (G.sp -= dt) <= 0) {
    G.sp = .3; let x = p.x + (R() - .5) * 420, y = p.y + (R() - .5) * 420; if (R() < .6 && S.E.n) for (let q = 0; q < 6; q++) { const i = S.E.act[R() * S.E.n | 0]; if (S.E.on[i] && hyp(S.E.x[i] - p.x, S.E.y[i] - p.y) < 420) { x = S.E.x[i] + S.E.vx[i] * .5; y = S.E.y[i] + S.E.vy[i] * .5; break; } }
    x = clamp(x, 40, W - 40); y = clamp(y, 40, W - 40); X.hazard(S, { k: 'c', x, y, r: 56, tel: .95, dmg: 7 + m, ff: 30 * RUN.hp(m) * S.k.hp, fx: 'crate' }); if (R() < .4) S.later.push({ t: 1, f: () => R() < .3 ? drop(S, 'coin', x, y, { v: 2 }) : X.dropScrap(S, x, y, R() * 9 | 0, 1 + min(S) * .55, 60) });
  }
}
function stepJob(S, dt) {
  const J = S.job, p = S.p; if (!J) return; J.t -= dt; let ok = false; if (J.k === 'haul') { const dx = p.x - J.x, dy = p.y - J.y, d = hyp(dx, dy) || 1; J.h = d < 74 ? 1 : 0; if (d > 46 && d < 110) { const v = Math.min(d - 44, 240 * dt); X.collide(S, J.x + dx / d * v, J.y + dy / d * v, 20); J.x = X.pushed[0]; J.y = X.pushed[1]; } ok = hyp(J.x - J.g.x, J.y - J.g.y) < 105; }
  else if (J.k === 'collect') { for (const e of S.ev) if (e.t === 'stick' && e.ty === J.ty) J.n++; ok = J.n >= J.need; } else { J.n = (S.st.ballSh || 0) - J.s; ok = J.n >= J.need; }
  if (ok) { S.st.jobs++; const x = J.k === 'haul' ? J.g.x + (p.x - J.g.x) * .3 : p.x, y = J.k === 'haul' ? J.g.y + (p.y - J.g.y) * .3 : p.y; drop(S, 'case', x, y, { v: 2 }); for (let i = 0; i < 6; i++) drop(S, 'coin', x, y, { v: 3 + min(S) * .4 | 0 }); drop(S, 'pull', x, y); boom(S, p.x, p.y, 230, 30 * RUN.hp(min(S)), SRC.world, 380, { t: 'job' }); S.job = null; S.ev.push({ t: 'jobok' }); } else if (J.t <= 0) { S.job = null; S.ev.push({ t: 'jobno' }); }
}
function director(S, dt) {
  const m = min(S), R = S.R, E = S.E, boss = S.bo.length > 0, p = S.p; while (S.showI < SHOW.length && m >= SHOW[S.showI][0]) { const s = SHOW[S.showI++]; if (!(boss && m > 4.5)) show(S, s[1], s[2], Math.round(s[3] * (.75 + .25 * S.k.rate))); } while (S.evI < S.evl.length && m >= S.evl[S.evI][0]) event(S, S.evl[S.evI++][1]);
  if (m > 12) { S.endT = (S.endT ?? 20) - dt; if (S.endT <= 0) { S.endT = Math.max(9, 24 - (m - 12) * 1.2); const s = R.pick(SHOW.slice(4)); show(S, s[1], s[2], Math.round(s[3] * 1.3)); if (R() < .3) event(S, R.pick(['job', 'gold', 'box', 'siren'])); } }
  const bossMin = S.bossN < 3 ? RUN.bossAt[S.bossN] : 12 + (S.bossN - 2) * 3; if (m >= bossMin && S.bo.length < 3) { const n = S.bossN, tier = Math.min(2, n), pair = [[0, 1], [2, 3], [4, 5]][n % 3], k = n < 3 ? pair[(S.seed + n * 3 >> n) & 1] : R() * 6 | 0; S.k.boss = (RUN.bossHp[tier] + (n > 2 ? (n - 2) * 22 : 0)) * (1 + (S.T.boss || 0)); S.bossN++; spawnBoss(S, k); if (S.T.twin && n >= 2) { S.k.boss *= .7; spawnBoss(S, (k + 1 + (R() * 5 | 0)) % 6, 1, clamp(p.x - 300, 160, W - 160), clamp(p.y - 60, 160, W - 160)); } }
  if (m >= S.eliteT) { S.eliteT = m + RUN.elite[1] / S.k.elite * (m > 9 ? .7 : 1); elite(S); if (S.threat >= 6 && m > 6) elite(S); }
  const n = S.ring.n / S.m.cap; S.loose = n > RING.looseN ? Math.min(1, S.loose + dt / RING.looseT * (.6 + .8 * n)) : Math.max(0, S.loose - dt / 5); if (S.loose >= 1 && !S.looseEv) { S.looseEv = 1; S.ev.push({ t: 'loose', x: S.p.x, y: S.p.y }); } else if (S.loose < .5) S.looseEv = 0; S.greed += dt * (n > .55 ? n * 1.15 : -.8); if (S.greed < 0) S.greed = 0; if (S.greed > RING.greed * (S.T.hunt ? .7 : 1) && m > (S.T.hunt ? 1.4 : 2.4)) { S.greed = 0; at(S, F.hunter, R() * TAU, { hp: m < 6 ? .5 : 1 }); S.ev.push({ t: 'hunter' }); }
  if (S.siren) { S.siren.t -= dt; if (S.siren.t <= 0) { S.siren = null; drop(S, 'pull', p.x + 60, p.y); for (let i = 0; i < 5; i++) drop(S, 'coin', p.x, p.y, { v: 3 }); S.ev.push({ t: 'sirenend' }); } }
  S.acc += RUN.rate(m) * S.k.rate * (boss ? .5 : 1) * (S.siren ? 1.9 : 1) * dt; const cap = RUN.cap(m) * (boss ? .65 : 1); if (E.n >= cap || E.n > ME - 40) S.acc = Math.min(S.acc, 1);
  while (S.acc >= 1 && E.n < ME - 40) { const k = R.weighted(FK, i => { const f = FOES[i]; return f.at > m ? 0 : f.w * (m - f.at < .8 ? 1.6 : 1) * (i === F.nut ? Math.max(.28, 1 - m * .075) : 1) * (i === F.thief ? .4 + n * 2.2 : 1); }), a = S.siren ? S.siren.a + (R() - .5) * .8 : R() * TAU, g = k === F.nut ? 3 + (R() * 3 | 0) : 1; let l = -1; for (let j = 0; j < g; j++) { const i = at(S, k, a + (R() - .5) * .22 * g); if (i >= 0) E.t[i] = .3; } S.acc -= Math.max(1, g * .8); if (R() < .0035) { const q = S.edge(a); spawn(S, F.mimic, p.x + q[0], p.y + q[1]); } }
}
const FK = FOES.map((f, i) => i).filter(i => FOES[i].w > 0);

/* ---------- живой склад ---------- */
function stepProps(S, dt) {
  const p = S.p, E = S.E, R = S.R, m = min(S), hk = RUN.hp(m) * S.k.hp; for (const s of S.shelves) if (s.st) { s.t += dt; if (s.st === 2 && s.t > 70 && hyp(s.x - p.x, s.y - p.y) > 620) { s.st = 0; s.t = 0; } } for (const b of S.barrels) if (!b.on && (b.t += dt) > 50 && hyp(b.x - p.x, b.y - p.y) > 520) { b.on = 1; b.t = 0; }
  if (S.belts.length) for (let j = S.tick & 1; j < E.n; j += 2) { const i = E.act[j]; if (E.big[i] || E.z[i] > 5) continue; for (const b of S.belts) if (Math.abs(E.x[i] - b.x) < b.w && Math.abs(E.y[i] - b.y) < b.h) { E.x[i] += b.dx * 160 * dt; E.y[i] += b.dy * 160 * dt; } }
  if (S.belts.length) { const D = S.D; for (const b of S.belts) for (let i = 0; i < D.n; i++) if (Math.abs(D.x[i] - b.x) < b.w && Math.abs(D.y[i] - b.y) < b.h && !D.fly[i]) { D.x[i] += b.dx * 80 * dt; D.y[i] += b.dy * 80 * dt; } }
  for (const s of S.sw) { if (s.cd > 0) { s.cd -= dt; continue; } if (hyp(s.x - p.x, s.y - p.y) < 34) { s.cd = 42; S.st.switches++; S.ev.push({ t: 'switch', x: s.x, y: s.y, k: S.map.sw }); trigger(S, hk); } }
  for (const q of S.pools) { if (q.cd > 0) q.cd -= dt; const inP = p.z < 5 && hyp(q.x - p.x, q.y - p.y) < q.r; if (q.k === 'paint' && inP && q.cd <= 0) { q.cd = 22; S.col = { c: q.c, t: 12 }; S.ev.push({ t: 'color', c: q.c, x: q.x, y: q.y }); } else if (q.k === 'forge' && inP && q.cd <= 0 && S.ring.n > 9) { q.cd = 20; S.molten = 9; S.ev.push({ t: 'molten', x: q.x, y: q.y }); } else if (q.k === 'lava') { if (inP) X.hitPlayer(S, 9 * RUN.dmg(m), q.x, q.y, undefined, 'lava'); if ((S.tick & 15) === 0) { const c = near(S, q.x, q.y, q.r - 8, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) if (E.z[e] < 10) { X.ignite(E, e, 7 * hk, 1, SRC.world); } } } }
  // погрузчик: полоса с гудком, потом проезд насквозь
  if (S.map.id === 'dock' && !S.fk && (S.fkT -= dt) <= 0) { S.fkT = 34 + R() * 12; lane(S, p.x + (R() - .5) * 260, p.y + (R() - .5) * 260); }
  const f = S.fk; if (f) { f.t += dt; if (f.t > 2.1) { f.go = 1; f.x += f.dx * 620 * dt; f.y += f.dy * 620 * dt; const c = near(S, f.x, f.y, 36, nb), l = Array.from(nb.subarray(0, c)); for (const e of l) if (E.dh[e] < S.t && E.own[e] < 0) { E.dh[e] = S.t + .7; hurt(S, e, 95 * hk, SRC.world, f.dx * 500, f.dy * 500, false); } if (hyp(p.x - f.x, p.y - f.y) < 44) X.hitPlayer(S, 24, f.x, f.y, undefined, 'fork'); if (f.x < -120 || f.x > W + 120 || f.y < -120 || f.y > W + 120) S.fk = null; } }
  if (S.map.id === 'yard') { S.boltT -= dt; if (S.boltT <= 0) { S.boltT = 11 + R() * 6; const on = S.ring.n >= 35; let x = p.x, y = p.y; if (!on) { const c = X.crowd(S, p.x, p.y, 380); if (c) { x = c.x; y = c.y; } } hazard2(S, x, y, on, hk); } }
}
const hazard2 = (S, x, y, trk, hk) => X.hazard(S, { k: 'c', x, y, r: 98, tel: 2.2, trk: trk ? 1.45 : 0, dmg: 26, ff: 130 * hk, fx: 'bolt', sky: 1 });
function lane(S, x, y) { const v = S.R() < .5, q = S.R() < .5 ? 1 : -1; S.fk = v ? { x: clamp(x, 90, W - 90), y: q > 0 ? -60 : W + 60, dx: 0, dy: q, t: 0, go: 0 } : { x: q > 0 ? -60 : W + 60, y: clamp(y, 90, W - 90), dx: q, dy: 0, t: 0, go: 0 }; S.ev.push({ t: 'horn', dx: S.fk.dx, dy: S.fk.dy }); }
function trigger(S, hk) {
  const p = S.p, E = S.E, k = S.map.sw; if (k === 'press') { const c = X.crowd(S, p.x, p.y, 420, 60) || { x: p.x + 140, y: p.y + 140 }; lane(S, c.x, c.y); S.fk.t = .9; } else if (k === 'freeze') { for (const i of E.act.slice(0, E.n)) if (E.on[i] && hyp(E.x[i] - p.x, E.y[i] - p.y) < 620 && E.k[i] < BOSS0 && E.own[i] < 0) { E.stun[i] = 3.4; E.ice[i] = 3.5; } } else if (k === 'spray') { for (const i of E.act.slice(0, E.n)) if (E.on[i] && hyp(E.x[i] - p.x, E.y[i] - p.y) < 700) { E.pnt[i] = 11; } }
  else if (k === 'pour') { const c = X.crowd(S, p.x, p.y, 420, 90) || { x: p.x + 160, y: p.y }, a = Math.atan2(c.y - p.y, c.x - p.x); for (let j = 1; j < 8; j++) S.later.push({ t: j * .09, f: () => { const x = p.x + Math.cos(a) * j * 62, y = p.y + Math.sin(a) * j * 62; S.zn.push({ k: 'fire', x, y, r: 60, t: 0, dur: 5, tick: .3, n: 0, d: 9 * hk, src: SRC.world, burn: 6 * hk }); S.ev.push({ t: 'splash', k: 'lava', x, y }); } }); } else for (let j = 0; j < 7; j++) S.later.push({ t: .2 + j * .22, f: () => { const c = X.crowd(S, p.x + (S.R() - .5) * 300, p.y + (S.R() - .5) * 300, 300); if (c) { S.ev.push({ t: 'sky', x: c.x, y: c.y }); boom(S, c.x, c.y, 90, 90 * hk, SRC.world, 220, { t: 'bolt' }); } } });
}
function onBossDie(S, i) {
  const E = S.E, x = E.x[i], y = E.y[i], n = E.k[i] - BOSS0, f = BOSSES[n], m = min(S); clearBoss(S, i); S.st.bosses.push(n); X.kill0(S, i); S.fs.forEach(s => { s.t = 99; }); S.ev.push({ t: 'bossdie', x, y, n }); for (let j = 0; j < f.scr; j++) dropScrap(S, x, y, X.pickType(S, f.drop), 1 + m * .55, 90 + S.R() * 320); X.dropXp(S, x, y, RUN.xp(S.lvl) * 1.1); drop(S, 'case', x, y, { v: S.st.bosses.length === 1 ? 2 : 3, sp: 30 }); for (let j = 0; j < 8; j++) drop(S, 'coin', x, y, { v: 5 + m | 0, sp: 200 }); drop(S, 'heal', x, y);
  boom(S, x, y, 520, 60 * RUN.hp(m) * S.k.hp, SRC.world, 420, { t: 'bossdie' }); if (S.st.bosses.length >= 3 && !S.win && !S.bo.length) { S.win = true; S.ev.push({ t: 'win' }); }
}

/* ---------- шаг ---------- */
export function step(S, dt, I = {}) {
  S.ev.length = 0; S.evh = S.evb = S.evg = 0; if (S.over) return S; if (I.view) S.view = I.view; S.t += dt; S.tick++; if (S.haste > 0) { S.haste -= dt; for (let j = 0; j < S.E.n; j++) if (S.E.k[S.E.act[j]] < BOSS0) S.E.rage[S.E.act[j]] = Math.max(S.E.rage[S.E.act[j]], .05); }
  if (I.th) throwBall(S, I.th.x, I.th.y); director(S, dt); stepSurge(S, dt); stepPlayer(S, dt, I); X.buildGrid(S); X.stepRing(S, dt); stepBalls(S, dt); stepWeapons(S, S.surge?.k === 'over' ? dt * 2 : dt); stepShots(S, dt); stepZones(S, dt); for (let i = S.later.length - 1; i >= 0; i--) { const l = S.later[i]; if ((l.t -= dt) <= 0) { S.later.splice(i, 1); l.f(); } }
  X.stepHaz(S, dt); X.stepFoeShots(S, dt); stepProps(S, dt); stepFoes(S, dt, bossAI); X.stepDrops(S, dt); stepJob(S, dt); X.compact(S.E); return S;
}

/* ---------- сохранить и продолжить ---------- */
export function snap(S) {
  const c = S.ring.c, b = S.bo[0]; return { v: 1, t: S.t, seed: S.seed, hero: S.hero.id, map: S.map.id, threat: S.threat, day: S.day?.id || null, x: S.p.x, y: S.p.y, hp: S.p.hp, ring: Array.from(c), q: S.rq, w: S.w.map(w => [w.id, w.lv, w.evo ? 1 : 0]), it: { ...S.it }, lvl: S.lvl, xp: S.xp, pend: S.pend, coins: S.coins, ban: S.ban, reroll: S.reroll, bans: S.bans, life: S.life, deal: { ...S.deal }, showI: S.showI, evI: S.evI, bossN: S.bossN, eliteT: S.eliteT, win: S.win, boss: b ? [b.n, S.E.hp[b.i] / S.E.mx[b.i], S.k.boss] : null, st: { ...S.st, dmg: Array.from(S.st.dmg, v => Math.round(v)) } };
}
export function resume(old, o) {
  const has = (l, id, z) => l.some(x => x.id === id) ? id : z, S = newRun({ ...o, seed: old.seed || 1, hero: has(HEROES, old.hero, 'bolt'), map: has(MAPS, old.map, 'dock'), threat: old.threat || 1, day: old.day });
  const d = snap(S), st0 = d.st; for (const k in old) if (old[k] != null) d[k] = old[k]; d.st = { ...st0 }; for (const k in old.st || {}) if (old.st[k] != null) d.st[k] = old.st[k]; if (!d.w.some(w => WI[w[0]] !== undefined)) d.w = snap(S).w; /* сохранение старой версии: чего нет, берём из новой смены */ S.R = rng(d.seed + Math.floor(d.t) + 7); Object.assign(S, { t: d.t, lvl: d.lvl, xp: d.xp, need: RUN.xp(d.lvl), pend: d.pend || 0, coins: d.coins, ban: d.ban || [], reroll: d.reroll, bans: d.bans, life: d.life, deal: d.deal || {}, showI: d.showI, evI: S.evl.filter(e => e[0] <= d.t / 60).length, bossN: d.bossN, eliteT: d.eliteT, win: d.win, it: { ...d.it } }); S.w = d.w.filter(w => WI[w[0]] !== undefined).map(([id, lv, e]) => mkWeapon(id, Math.max(1, Math.min(WMAX, lv || 1)), !!e)); { const z = S.st.dmg; Object.assign(S.st, d.st, { dmg: z }); for (let i = 0; i < z.length; i++) z[i] = +d.st.dmg[i] || 0; } calc(S); S.p.x = d.x; S.p.y = d.y; S.p.hp = Math.max(d.hp, S.m.hp * .3); S.p.inv = 2; S.ring = X.mkRing();
  d.ring.forEach((n, ty) => { for (let i = 0; i < n; i++) X.addPiece(S, ty, d.q || 1, S.p.x + (S.R() - .5) * 120, S.p.y + (S.R() - .5) * 120); }); if (d.boss) { S.k.boss = d.boss[2]; const i = spawnBoss(S, d.boss[0]); if (i >= 0) S.E.hp[i] = S.E.mx[i] * Math.max(.1, d.boss[1]); } S.fkT = 20; return S;
}
export const comInfo = c => c === 9 ? { ...MIX, com: MIX.name } : c >= 0 ? { ...SCRAP[c] } : null;
export function payout(S) { const m = min(S), base = S.coins + m * 7 + S.st.kills * .02 + S.st.bosses.length * 25 + S.st.jobs * 12 + (S.win ? 120 : 0); return Math.round(base * (1 + .22 * (S.threat - 1)) * S.map.mul * S.m.coin); }
