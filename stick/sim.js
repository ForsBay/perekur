// Бой без графики: одинаково работает в игре и в проверке ботами. Сторона 0 идёт к z = L, сторона 1 навстречу
import { U, POW, TITANS, RANK, F, WALL, STAT, MINES, GATE, TOW } from './content.js';
import { HITAT } from './body.js';
const { hypot, sin, cos, atan2, abs, min, max, floor, PI } = Math, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, TAU = PI * 2;
const ad = (a, b) => { let d = (b - a) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };
export const rng = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const CW = 2, NX = Math.ceil((F * 2 + 6) / CW), GR = 15;
export class Sim {
  // cfg: seed, L, type, team: [{gold, inc, lv:{}, hpK, dK, pop, units, fort, castle}, …], titan, waves, comp
  constructor(cfg) {
    this.cfg = cfg; this.R = rng(cfg.seed || 1); this.L = cfg.L || 110; this.t = 0; this.id = 1; this.u = []; this.pr = []; this.ev = []; this.later = []; this.over = null; this.ctl = null; this.nz = Math.ceil((this.L + 40) / CW); this.g = Array.from({ length: NX * this.nz }, () => []); this.st = { kills: [0, 0], lost: [0, 0], ctlK: 0, gold: 0, pow: 0 }; this.slotT = 0; this.slow = 1;
    this.T = [0, 1].map(i => { const c = cfg.team[i] || {}, f = c.fort || {}; return { i, dir: i ? -1 : 1, c, gold: c.gold ?? 150, q: [], tr: 0, order: c.order || 'hold', line: 22, lv: c.lv || {}, hpK: c.hpK || 1, dK: c.dK || 1, popMax: c.pop || 40, pop: 0, cd: {}, castle: c.castle === false ? null : { gate: c.gate ?? 1500 * (1 + .25 * (f.gate || 0)), gate0: c.gate ?? 1500 * (1 + .25 * (f.gate || 0)), stat: c.stat ?? 3000, stat0: c.stat ?? 3000, tw: [-1, 1].map(s => ({ x: s * TOW, hp: 950, hp0: 950, cd: this.R() * 2 })), twD: 19 * (1 + .3 * (f.tower || 0)) * (c.dK || 1) }, pick: 1 + .12 * (f.pick || 0), mine: c.mine !== false }; });
    for (const T of this.T) for (const [k, n] of Object.entries(T.c.units || {})) for (let i = 0; i < n; i++) this.spawn(T.i, k, { z: this.wz(T.i, 14 + this.R() * 8), x: (this.R() - .5) * 16 });
    this.slots();
  }
  wz(t, rel) { return t ? this.L - rel : rel; } rz(t, z) { return t ? this.L - z : z; }
  lvl(t, k) { const l = this.T[t].lv; return typeof l === 'number' ? l : l[k] || 0; }
  spawn(t, k, o = {}) {
    const K = U[k], T = this.T[t], lv = this.lvl(t, k), hp = K.hp * (1 + .14 * lv) * T.hpK, u = { id: this.id++, team: t, k, K, w: K.w, sh: K.sh || (k === 'sword' && lv >= 5 ? 1 : 0), ride: K.ride, s: (K.s || 1) * (1 + (this.R() - .5) * .07), x: (this.R() - .5) * 2, z: this.wz(t, 4), y: 0, vx: 0, vz: 0, vy: 0, kx: 0, kz: 0, yaw: t ? PI : 0, hp, mhp: hp, d: K.d * (1 + .12 * lv) * T.dK, tier: min(4, floor(lv / 2)), v: 0, vs: 0, ph: this.R() * 6, at: 0, an: 0, hit: 0, cd: this.R() * .4, stun: 0, bl: 0, dr: 0, aim: 0, air: 0, fl: 0, tg: null, tt: this.R() * .3, carry: 0, dig: 0, sx: 0, sz: 0, run: 0, inv: 0, sk: 0, dash: 0, rad: K.rad, ...o };
    this.u.push(u); T.pop += K.pop; this.ev.push({ t: 'spawn', u }); return u;
  }
  titan(t, id, o = {}) { const K = TITANS[id], u = this.spawn(t, 'giant', { titan: id, look: K.look, w: K.w || 'club', s: K.s, rad: K.rad, d: K.d * this.T[t].dK, tier: 0, x: 0, z: this.wz(t, 16), pat: 0, act: null, actT: 3, tired: 0, ...o }); u.K = { ...U.giant, ...K, pop: 0, cd: 3 }; u.hp = u.mhp = K.hp * (o.hpK || this.T[t].hpK); this.boss = u; this.ev.push({ t: 'titan', u }); return u; }
  /* ---------- сетка соседей ---------- */
  grid() { for (const c of this.g) c.length = 0; for (const u of this.u) this.g[this.ci(u.x, u.z)].push(u); }
  ci(x, z) { return clamp(floor((x + F + 3) / CW), 0, NX - 1) + clamp(floor((z + 20) / CW), 0, this.nz - 1) * NX; }
  near(x, z, r, f) { const x0 = clamp(floor((x - r + F + 3) / CW), 0, NX - 1), x1 = clamp(floor((x + r + F + 3) / CW), 0, NX - 1), z0 = clamp(floor((z - r + 20) / CW), 0, this.nz - 1), z1 = clamp(floor((z + r + 20) / CW), 0, this.nz - 1); for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) for (const u of this.g[j * NX + i]) if (hypot(u.x - x, u.z - z) - u.rad < r) f(u); }
  foe(u, r) { let b = null, bd = 1e9; const w = 2.2; this.near(u.x, u.z, r, e => { if (e.team === u.team || e.hp <= 0) return; let d = hypot(e.x - u.x, (e.z - u.z)) - e.rad + (e.k === 'miner' ? 2 : 0) + (e.on || 0) * (u.K.r < 5 ? w * .3 : 0); if (u.tg === e) d -= 1.2; if (d < bd) { bd = d; b = e; } }); return b; }
  /* ---------- строй: спереди щиты, потом мечи, сзади лучники и маги ---------- */
  slots() { for (const T of this.T) { const l = this.u.filter(u => u.team === T.i && u.k !== 'miner' && !u.titan && u !== this.ctl).sort((a, b) => RANK[a.k] - RANK[b.k] || a.id - b.id); let i = 0, row = 0; while (i < l.length) { const big = l[i].K.pop > 2, gap = l[i].k === 'giant' ? 3.6 : big ? 2.2 : 1.45, n = min(l.length - i, floor(19 / gap)), kd = RANK[l[i].k]; let c = 0; while (c < n && (RANK[l[i + c].k] === kd || c < 5) && (l[i + c].K.pop > 2) === big) c++; c = max(1, c); for (let q = 0; q < c; q++) { const u = l[i + q]; u.sx = (q - (c - 1) / 2) * gap + (row & 1 ? gap * .25 : 0); u.sz = row; } i += c; row += big ? 1.6 : 1; } for (const u of l) u.sz *= 1.5; T.n = l.length; T.army = l.reduce((s, u) => s + u.K.pop * (u.hp / u.mhp), 0); } }
  order(t, o, line) { const T = this.T[t]; if (o === 'hold' && line == null && T.order !== 'hold') { let s = 0, n = 0; for (const u of this.u) if (u.team === t && u.k !== 'miner' && u !== this.ctl) { s += this.rz(t, u.z); n++; } line = n ? clamp(s / n + 3, 13, this.L - 20) : T.line; } T.order = o; if (o === 'def') T.line = 14.5; else if (line != null) T.line = clamp(line, 12, this.L - 12); this.ev.push({ t: 'order', team: t, o }); }
  train(t, k) { const T = this.T[t], K = U[k]; if (T.gold < K.c || T.q.length >= 20 || T.pop + T.q.reduce((s, q) => s + U[q].pop, 0) + K.pop > T.popMax) return false; if (k === 'miner' && this.miners(t) + T.q.filter(q => q === 'miner').length >= 8) return false; T.gold -= K.c; T.q.push(k); return true; }
  miners(t) { let n = 0; for (const u of this.u) if (u.team === t && u.k === 'miner') n++; return n; }
  /* ---------- урон ---------- */
  hurt(e, d, o = {}) {
    if (e.hp <= 0 || e.inv > 0) { if (e.inv > 0) this.ev.push({ t: 'block', u: e }); return 0; } const src = o.u, fx = o.x ?? src?.x ?? e.x, fz = o.z ?? src?.z ?? e.z, a = atan2(fx - e.x, fz - e.z), front = abs(ad(e.yaw, a)) < 1.1;
    if (o.arrow && e.k === 'spear' && front && e.at <= 0) { d *= .25; this.ev.push({ t: 'block', u: e }); } if (e.bl > .5 && front) { d *= .2; this.ev.push({ t: 'block', u: e, big: 1 }); if (src && e.blT < .22) src.stun = max(src.stun, 1.1); } if (e.tired > 0) d *= 2; if (e === this.ctl) d *= .42; if (src?.k === 'spear' && e.ride) d *= 2.2; if (src?.k === 'sword' && e.k === 'spear') d *= .8; if (e.titan && o.pow) d *= .8;
    e.hp -= d; if (!(this.t - (e.flT || -1) < .3)) { e.fl = d > e.mhp * .08 ? .08 : .05; e.flT = this.t; } const kb = (o.kb || 1) / (e.titan ? 40 : e.k === 'giant' ? 6 : e.ride ? 2.4 : e.k === 'spear' ? 1.5 : 1), l = hypot(e.x - fx, e.z - fz) || 1, nx = (e.x - fx) / l, nz = (e.z - fz) / l; e.kx += nx * kb * 2.4; e.kz += nz * kb * 2.4; if (o.up && kb > .8 && e.y <= .01) { e.vy = o.up / max(1, (e.s || 1) * .8); e.y = .02; e.stun = max(e.stun, .9); }
    this.ev.push({ t: 'hit', u: e, d, x: e.x - nx * e.rad * .7, y: (o.y ?? 1.15 * (e.s || 1)), z: e.z - nz * e.rad * .7, nx, nz, big: o.kb > 2, arrow: o.arrow, by: src });
    if (src && src === this.ctl) this.st.ctlD = (this.st.ctlD || 0) + d; if (e.hp <= 0) this.kill(e, nx * (2 + kb * 3.4), (o.up || 0) * .8 + 1.5 + kb * .8, nz * (2 + kb * 3.4), src); return d;
  }
  kill(e, vx, vy, vz, src) { e.hp = 0; e.dead = 1; this.T[e.team].pop -= e.K.pop; this.st.lost[e.team]++; if (!e.titan) this.st.kills[1 - e.team]++; if (src === this.ctl && src) { this.st.ctlK++; src.hp = min(src.mhp, src.hp + src.mhp * .09); this.ev.push({ t: 'leech', u: src }); } this.ev.push({ t: 'die', u: e, vx, vy, vz, by: src }); if (e === this.ctl) { this.ctl = null; this.ev.push({ t: 'ctldead', u: e }); } if (this.T[1 - e.team].bounty) this.T[1 - e.team].gold += e.K.c * .12; }
  boom(x, z, r, d, team, o = {}) { this.near(x, z, r, e => { if (e.team === team || e.hp <= 0) return; const k = 1 - .55 * clamp((hypot(e.x - x, e.z - z) - e.rad) / r); this.hurt(e, d * k, { x: x + .01, z, kb: (o.kb ?? 3) * k, up: (o.up ?? 5) * k, u: o.u, pow: o.pow }); }); if (o.wall) this.siege(x, z, r, d * o.wall, 1 - team); this.ev.push({ t: 'boom', x, z, r, y: o.y || 0, k: o.k || 'fire' }); }
  siege(x, z, r, d, t) { const T = this.T[t], c = T.castle; if (!c) return; const rz = this.rz(t, z); if (abs(rz - WALL) < r + 1.2) { if (abs(x) < GATE + r) this.gate(t, d); for (const w of c.tw) if (w.hp > 0 && abs(x - w.x) < r + 1.6) this.tower(t, w, d); } if (hypot(x, rz - STAT) < r + 1.6 && c.gate <= 0) this.statue(t, d); }
  gate(t, d) { const c = this.T[t].castle; if (!c || c.gate <= 0) return; c.gate -= d; this.ev.push({ t: 'gatehit', team: t, d }); if (c.gate <= 0) { c.gate = 0; this.ev.push({ t: 'gatedown', team: t }); } }
  tower(t, w, d) { w.hp -= d; if (w.hp <= 0) { w.hp = 0; this.ev.push({ t: 'towerdown', team: t, x: w.x }); } else this.ev.push({ t: 'gatehit', team: t, x: w.x, d }); }
  statue(t, d) { const c = this.T[t].castle; if (!c || this.over) return; c.stat -= d; this.ev.push({ t: 'stathit', team: t, d }); if (c.stat <= 0) { c.stat = 0; this.ev.push({ t: 'statdown', team: t }); this.end(t ? 0 : 1, 'stat'); } }
  end(win, why) { if (this.over) return; this.over = { win, why, t: this.t }; this.ev.push({ t: 'over', win }); }
  arrow(u, tx, ty, tz, o = {}) { const x = u.x + sin(u.yaw) * .6, z = u.z + cos(u.yaw) * .6, y = (u.y || 0) + (o.y || 1.45 * u.s), g = GR, d = hypot(tx - x, tz - z), sp = o.sp || 25, T = max(.12, d / sp), p = { x, y, z, vx: (tx - x) / T, vz: (tz - z) / T, vy: (ty - y) / T + g * T / 2, team: u.team, d: o.d ?? u.d, u: o.own ?? u, t: 0, k: o.k || 'arrow', r: o.r || 0 }; this.pr.push(p); this.ev.push({ t: 'shoot', x, y, z, k: p.k }); return p; }
  /* ---------- удар с неба ---------- */
  power(t, id, x, z, lv = 0) {
    const Q = POW[id], T = this.T[t]; if ((T.cd[id] || 0) > 0) return false; T.cd[id] = Q.cd * (1 - .05 * lv); this.st.pow++; const d = Q.d * (1 + .22 * lv) * (1 + .03 * (this.cfg.i || 0)), r = Q.r * (1 + .04 * lv); this.ev.push({ t: 'power', id, x, z, r, team: t });
    if (id === 'rain') for (let i = 0; i < 40 + lv * 4; i++) this.later.push({ t: .5 + this.R() * 1.9, f: () => { const a = this.R() * TAU, q = Math.sqrt(this.R()) * r, px = x + cos(a) * q, pz = z + sin(a) * q; this.pr.push({ x: px - 3, y: 26, z: pz - 5 * T.dir, vx: 3 / .8, vz: 5 * T.dir / .8, vy: -26 / .8 + GR * .4, team: t, d, u: null, t: 0, k: 'arrow', r: 0, pow: 1 }); } });
    else if (id === 'meteor') { this.pr.push({ x: x - 16, y: 44, z: z - 22 * T.dir, vx: 16 / 1.5, vz: 22 * T.dir / 1.5, vy: -44 / 1.5, g: 0, team: t, d, u: null, t: 0, k: 'meteor', r, pow: 1 }); }
    else if (id === 'bolt') this.later.push({ t: .35, f: () => { const l = []; this.near(x, z, r + 2, e => { if (e.team !== t && e.hp > 0) l.push(e); }); l.sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z)); let px = x, pz = z; this.ev.push({ t: 'bolt', x, z, x0: x, z0: z, sky: 1 }); l.slice(0, 9 + lv).forEach((e, i) => this.later.push({ t: i * .07, f: () => { this.ev.push({ t: 'bolt', x: e.x, z: e.z, x0: px, z0: pz }); px = e.x; pz = e.z; this.hurt(e, d, { x: e.x + .1, z: e.z, kb: 1.4, up: 3, pow: 1 }); e.stun = max(e.stun, 1.4); } })); } });
    else if (id === 'aegis') { this.near(x, z, r, e => { if (e.team === t) { e.inv = 6 + lv * .5; e.hp = min(e.mhp, e.hp + e.mhp * .3); } }); } return true;
  }
  /* ---------- шаг ---------- */
  step(dt) {
    this.t += dt; if ((this.slotT -= dt) <= 0) { this.slotT = .4; this.slots(); } this.grid(); for (let i = this.later.length - 1; i >= 0; i--) { const l = this.later[i]; if ((l.t -= dt) <= 0) { this.later.splice(i, 1); l.f(); } }
    for (const T of this.T) this.team(T, dt); for (const u of this.u) u.on = 0; for (const u of this.u) if (u.tg && u.tg.hp > 0) u.tg.on = (u.tg.on || 0) + 1; for (const u of this.u) if (!u.dead) u.titan ? this.tit(u, dt) : u === this.ctl ? this.hero(u, dt) : this.think(u, dt); for (const u of this.u) if (!u.dead) this.move(u, dt); this.shots(dt); this.u = this.u.filter(u => !u.dead);
  }
  team(T, dt) {
    if (T.mine || T.c.inc) T.gold += (T.c.inc || 1.5) * dt; for (const k in T.cd) T.cd[k] = max(0, T.cd[k] - dt); if (T.q.length) { T.tr += dt; if (T.tr >= U[T.q[0]].tm * (T.c.fast || .55)) { T.tr = 0; this.spawn(T.i, T.q.shift()); } } else T.tr = 0;
    if (T.order === 'atk') { let s = 0, n = 0, f = 0; for (const u of this.u) if (u.team === T.i && u.k !== 'miner' && !u.titan && u !== this.ctl) { const z = this.rz(T.i, u.z); s += z; n++; f = max(f, z); } if (n && T.line < s / n + 9) T.line = min(this.L - WALL - 1.5, T.line + 3 * dt); if (n && T.line > f + 9) T.line = f + 9; if (!n) T.line = 16; }
    const c = T.castle; if (c) for (const w of c.tw) if (w.hp > 0 && (w.cd -= dt) <= 0) { const x = w.x, z = this.wz(T.i, WALL); let b = null, bd = 21; this.near(x, z, 21, e => { if (e.team !== T.i && e.hp > 0) { const d = hypot(e.x - x, e.z - z); if (d < bd) { bd = d; b = e; } } }); if (b) { w.cd = 1.3; this.arrow({ x, z, yaw: 0, s: 1, y: 5.2, team: T.i }, b.x + b.vx * bd / 25, 1, b.z + b.vz * bd / 25, { d: c.twD, y: .4, own: null }); } else w.cd = .3; }
  }
  go(u, tx, tz, sp, dt) { // к точке, через ворота если надо
    for (const t of [0, 1]) { const T = this.T[t]; if (!T.castle) continue; const a = this.rz(t, u.z), b = this.rz(t, tz); if ((a < WALL - .4) !== (b < WALL - .4)) { if (abs(u.x) > GATE - .8 && abs(a - WALL) < 4 || abs(a - WALL) > 1.6) { tx = clamp(tx, -GATE + 1, GATE - 1) * .7; tz = this.wz(t, a < WALL ? WALL - 1 : WALL + 1); if (abs(u.x) < GATE - .8) tz = this.wz(t, a < WALL ? WALL + 2 : WALL - 2); } } }
    const dx = tx - u.x, dz = tz - u.z, d = hypot(dx, dz); if (d < .12) { u.mx = u.mz = 0; return d; } const k = min(sp, d * 4); u.mx = dx / d * k; u.mz = dz / d * k; return d;
  }
  face(u, a, dt, k = 9) { u.yaw += ad(u.yaw, a) * (1 - Math.exp(-k * dt)); }
  think(u, dt) {
    const K = u.K, T = this.T[u.team], E = this.T[1 - u.team]; u.mx = u.mz = 0; u.sk = max(0, u.sk - dt); if (u.stun > 0 || u.y > .05) { u.at = 0; u.dr = 0; return; } const sp = K.v * (u.slow > 0 ? .5 : 1), rel = this.rz(u.team, u.z);
    if (u.k === 'miner') return this.miner(u, T, dt, sp);
    if ((u.tt -= dt) <= 0 || u.tg && u.tg.hp <= 0) { u.tt = .22 + this.R() * .12; const see = K.r > 5 ? K.r + 3 : T.order === 'atk' ? 13 : 9.5; u.tg = this.foe(u, see); }
    let e = u.tg; if (e && T.order !== 'atk') { const ez = this.rz(u.team, e.z), lim = T.line + (K.r > 5 ? K.r : 9); if (ez > lim && hypot(e.x - u.x, e.z - u.z) > K.r + 1) e = null; }
    // осада: ворота, башни, статуя
    const c = E.castle, erel = this.rz(1 - u.team, u.z); let sx = null, sz, sr; if (!e && c && T.order === 'atk' && erel < 26) { if (c.gate > 0) { sx = clamp(u.x, -GATE + .6, GATE - .6); sz = this.wz(1 - u.team, WALL + .4); sr = 0; } else { sx = 0; sz = this.wz(1 - u.team, STAT); sr = 1.3; } }
    if (e || sx !== null) {
      const ex = e ? e.x : sx, ez = e ? e.z : sz, er = e ? e.rad : sr, dx = ex - u.x, dz = ez - u.z, d = hypot(dx, dz), R = K.r + er; if (u.at > 0 || d < R * (K.r > 5 ? 1 : .92)) { this.face(u, atan2(dx, dz), dt); if (K.r > 5 && d < 4 && e && u.at <= 0) { u.mx = -dx / d * sp * .5; u.mz = -dz / d * sp * .5; } } else { const flank = K.r < 5 && e ? sin(u.id * 2.4) * min(1.6, d * .22) : 0; this.go(u, ex + dz / (d || 1) * flank, ez - dx / (d || 1) * flank, sp * (d > 5 && K.r < 5 ? 1.15 : 1), dt); }
      this.swing(u, dt, d < R * 1.02, e, ex, ez, e ? 0 : 1); if (u.ride && e && d > R) u.run = min(2, u.run + dt); return;
    }
    this.swing(u, dt, false); const tz = this.wz(u.team, T.line - u.sz - (T.order === 'atk' ? 0 : 0)), d = this.go(u, u.sx, tz, sp, dt); if (d < .5) this.face(u, u.team ? PI : 0, dt, 5);
  }
  miner(u, T, dt, sp) {
    if ((u.tt -= dt) <= 0 || u.tg && u.tg.hp <= 0) { u.tt = .3; const e = this.foe(u, T.order === 'def' ? 16 : 2.6); u.tg = e && (T.order === 'def' ? this.rz(u.team, e.z) < 30 : true) ? e : null; } const e = u.tg;
    if (e) { const dx = e.x - u.x, dz = e.z - u.z, d = hypot(dx, dz), R = u.K.r + e.rad; if (d < R * .92 || u.at > 0) this.face(u, atan2(dx, dz), dt); else this.go(u, e.x, e.z, sp, dt); this.swing(u, dt, d < R, e, e.x, e.z); return; }
    if (!T.mine) { this.swing(u, dt, false); this.go(u, (u.id % 9 - 4) * 1.4, this.wz(u.team, 12), sp, dt); return; } const m = MINES[u.id & 1], mz = this.wz(u.team, m[1]), a = u.id * 2.4, tx = m[0] + cos(a) * 1.9, tz = mz + sin(a) * 1.9;
    if (u.carry > 0) { this.swing(u, dt, false); const d = this.go(u, (u.id % 5 - 2) * .7, this.wz(u.team, WALL + 1.4), sp * .82, dt); if (d < .8) { T.gold += u.carry; if (!u.team) this.st.gold += u.carry; this.ev.push({ t: 'gold', team: u.team, n: u.carry, x: u.x, z: u.z }); u.carry = 0; u.dig = 0; } }
    else { const d = this.go(u, tx, tz, sp, dt); if (d < .5) { u.mx = u.mz = 0; this.face(u, atan2(m[0] - u.x, mz - u.z), dt); if (u.at <= 0) { u.at = .001; u.hit = 0; } u.at += dt / 1; if (!u.hit && u.at > HITAT.pick) { u.hit = 1; u.dig++; this.ev.push({ t: 'dig', x: m[0] + (u.x - m[0]) * .5, z: mz + (u.z - mz) * .5, team: u.team }); } if (u.at >= 1) { u.at = 0; if (u.dig >= 3) u.carry = Math.round(34 * T.pick); } } else u.at = 0; }
  }
  // ход удара: at 0..1, в момент HITAT наносится урон
  swing(u, dt, can, e, ex, ez, wall) {
    const K = u.K, w = u.w; u.cd = max(0, u.cd - dt); if (u.at <= 0) { u.dr = 0; if (!can || u.cd > 0) return; u.at = .001; u.hit = 0; u.an = u.k === 'sword' ? floor(this.R() * 3) : u.an + 1; } u.at += dt / K.cd; const h = HITAT[w] || .5; if (w === 'bow') { u.dr = clamp(u.at / h); if (e) u.aim = clamp((hypot(e.x - u.x, e.z - u.z) - 4) * .022, -.1, .5); }
    if (!u.hit && u.at >= h) { u.hit = 1; if (w === 'bow') u.dr = 0; this.strike(u, e, ex, ez, wall); } if (u.at >= 1) { u.at = 0; u.cd = K.r > 5 ? .1 : .08 + this.R() * .15; }
  }
  strike(u, e, ex, ez, wall) {
    const K = u.K, T = u.team; this.ev.push({ t: 'swing', u });
    if (u.w === 'bow') { if (ex == null) return; const d = hypot(ex - u.x, ez - u.z), k = d / 25, er = .02 * d; this.arrow(u, ex + (e ? e.vx * k * .8 : 0) + (this.R() - .5) * er, wall ? 1.5 : 1.1 * (e?.s || 1), ez + (e ? e.vz * k * .8 : 0) + (this.R() - .5) * er, u === this.ctl ? { d: u.d * 1.6 } : {}); return; }
    if (u.w === 'staff') { if (ex != null) this.arrow(u, ex, .6, ez, { k: 'ball', r: 2.6, sp: 17, y: 2 }); return; }
    if (u.w === 'bomb') { u.empty = 1; this.boom(u.x, u.z, 3.6, u.d, T, { kb: 4, up: 7, wall: 2.6, u, k: 'fire' }); this.kill(u, 0, 6, -this.T[T].dir * 2, null); return; }
    if (wall) { const t = 1 - T, c = this.T[t].castle; if (c.gate > 0 && hypot(0, this.rz(t, u.z) - WALL) < K.r + 1.5) this.gate(t, u.d * (u.k === 'giant' ? 2.2 : 1)); else this.statue(t, u.d * (u.k === 'giant' ? 1.6 : 1)); return; }
    if (u.k === 'giant') { const x = u.x + sin(u.yaw) * 2.8, z = u.z + cos(u.yaw) * 2.8; this.near(x, z, 2.7, q => { if (q.team !== T) this.hurt(q, u.d, { u, kb: 5, up: 6.5 }); }); this.ev.push({ t: 'slam', x, z, r: 2.6 }); return; }
    const ch = u.ride && u.run > .9; if (ch) { this.near(u.x + sin(u.yaw) * 1.8, u.z + cos(u.yaw) * 1.8, 1.9, q => { if (q.team !== T) this.hurt(q, u.d * 1.9, { u, kb: 4, up: 4.5 }); }); u.run = 0; return; } u.run = 0; if (e && e.hp > 0 && hypot(e.x - u.x, e.z - u.z) < K.r * 1.35 + e.rad) this.hurt(e, u.d, { u, kb: u.ride ? 1.6 : 1 });
  }
  /* ---------- боец под управлением игрока. I: mx mz (мир), yaw, atk, skill, dash ---------- */
  take(u) { if (!u || u.titan) return; if (this.ctl) { this.ctl.bl = 0; } this.ctl = u; u.combo = 0; u.at = 0; u.tg = null; this.I = {}; this.ev.push({ t: 'take', u }); }
  free() { if (this.ctl) { this.ctl.at = 0; this.ctl = null; this.ev.push({ t: 'free' }); } }
  hero(u, dt) {
    const I = this.I || {}, K = u.K, m = hypot(I.mx || 0, I.mz || 0), sp = K.v * 1.18; u.mx = u.mz = 0; u.sk = max(0, u.sk - dt); u.dash = max(0, u.dash - dt); u.dcd = max(0, (u.dcd || 0) - dt); u.hp = min(u.mhp, u.hp + u.mhp * .012 * dt); if (u.stun > 0 && u.dash <= 0) { u.at = 0; return; } const mel = K.r < 5;
    if (I.dash && u.dcd <= 0) { u.dcd = 1.3; u.dash = .26; const a = m > .2 ? atan2(I.mx, I.mz) : u.yaw; u.dx = sin(a); u.dz = cos(a); u.inv = max(u.inv, .34); u.at = 0; this.ev.push({ t: 'dash', u }); } I.dash = 0;
    if (u.dash > 0) { u.kx = u.dx * 13; u.kz = u.dz * 13; return; } if (I.skill && u.sk <= 0 && K.sk) { this.skill(u); } I.skill = 0; if (u.spin > 0) { u.spin -= dt; u.yaw += dt * 17; u.mx = (I.mx || 0) * sp * .8; u.mz = (I.mz || 0) * sp * .8; u.at = .46; if ((u.spT -= dt) <= 0) { u.spT = .2; this.near(u.x, u.z, 2.5, q => { if (q.team !== u.team) this.hurt(q, u.d * .8, { u, kb: 1.8, up: 2 }); }); this.ev.push({ t: 'swing', u, big: 1 }); } if (u.spin <= 0) u.at = 0; return; }
    if (m > .12) { const k = u.at > 0 ? (mel ? .55 : .4) : 1; u.mx = I.mx * sp * k; u.mz = I.mz * sp * k; } let a = I.yaw ?? (m > .12 ? atan2(I.mx, I.mz) : u.yaw);
    // помощь прицелу: ближайший враг перед лицом
    if (I.atk || u.at > 0) { let b = null, bd = 1e9; const R = mel ? K.r + 1.8 : K.r; this.near(u.x, u.z, R, e => { if (e.team === u.team) return; const d = hypot(e.x - u.x, e.z - u.z), q = abs(ad(a, atan2(e.x - u.x, e.z - u.z))); if (q > (mel ? 1.25 : .5)) return; const s = d + q * (mel ? 2 : 16); if (s < bd) { bd = s; b = e; } }); u.tg = b; if (b) a = atan2(b.x - u.x, b.z - u.z); } this.face(u, a, dt, u.at > 0 ? 18 : 12);
    if (u.ride) u.run = m > .7 && u.at <= 0 ? min(2, u.run + dt) : max(0, u.run - dt * .5); u.cd = max(0, u.cd - dt); u.comT = max(0, (u.comT || 0) - dt); if (u.comT <= 0 && u.at <= 0) u.combo = 0; if (I.atk && u.at <= 0 && u.cd <= 0) { u.at = .001; u.hit = 0; u.an = mel ? u.combo || 0 : 0; } if (u.at <= 0) { u.dr = 0; return; }
    const w = u.w, h = HITAT[w], K2 = mel ? K.cd * .72 : K.cd; u.at += dt / K2; if (w === 'bow') { u.dr = clamp(u.at / h); u.aim = u.tg ? clamp((hypot(u.tg.x - u.x, u.tg.z - u.z) - 4) * .022, 0, .5) : .12; }
    if (!u.hit && u.at >= h) { u.hit = 1; u.dr = 0; const e = u.tg, fx = sin(u.yaw), fz = cos(u.yaw); if (!mel || w === 'bomb') { const r = min(K.r, 16); this.strike(u, e, e ? e.x : u.x + fx * r, e ? e.z : u.z + fz * r, 0); } else { const fin = (u.combo || 0) >= 2, big = u.k === 'giant'; this.ev.push({ t: 'swing', u, big: fin }); let n = 0; const R = K.r + (fin ? .7 : .25), ch = u.ride && u.run > .8; if (big) { this.ev.push({ t: 'slam', x: u.x + fx * 2.8, z: u.z + fz * 2.8, r: 3 }); } this.near(u.x, u.z, R, q => { if (q.team === u.team || abs(ad(u.yaw, atan2(q.x - u.x, q.z - u.z))) > (fin || big ? 1.5 : 1.05) && hypot(q.x - u.x, q.z - u.z) > .9) return; n++; this.hurt(q, u.d * (fin ? 2.5 : 1.6) * (ch ? 1.7 : 1), { u, kb: big ? 5 : fin || ch ? 3.6 : 1.3, up: big ? 6 : fin || ch ? 5 : 0 }); }); this.siege(u.x + fx * K.r * .8, u.z + fz * K.r * .8, .7, u.d * 1.3, 1 - u.team); u.run = 0; u.combo = fin ? 0 : (u.combo || 0) + 1; u.comT = .9; if (n) this.ev.push({ t: 'heroHit', n, fin }); } } if (u.at >= 1) { u.at = 0; u.cd = mel ? .02 : .1; }
  }
  skill(u) {
    u.sk = 9; const fx = sin(u.yaw), fz = cos(u.yaw), T = u.team; this.ev.push({ t: 'skill', u }); switch (u.k) {
      case 'sword': u.spin = 1.5; u.spT = 0; u.inv = 1.5; break;
      case 'archer': for (const a of [-.14, 0, .14]) { const r = u.tg ? hypot(u.tg.x - u.x, u.tg.z - u.z) : 14; this.arrow(u, u.x + sin(u.yaw + a) * r, 1, u.z + cos(u.yaw + a) * r, { d: u.d * 1.9 }); } break;
      case 'spear': u.dash = .5; u.dx = fx; u.dz = fz; u.inv = .6; for (let i = 0; i < 5; i++) this.later.push({ t: i * .1, f: () => this.near(u.x + fx, u.z + fz, 1.9, q => { if (q.team !== T) this.hurt(q, u.d * .9, { u, kb: 4, up: 4 }); }) }); break;
      case 'rider': u.dash = .9; u.dx = fx; u.dz = fz; u.inv = 1; for (let i = 0; i < 8; i++) this.later.push({ t: i * .11, f: () => this.near(u.x + fx, u.z + fz, 2.2, q => { if (q.team !== T) this.hurt(q, u.d * .8, { u, kb: 4.5, up: 5 }); }) }); break;
      case 'mage': for (let i = 1; i < 4; i++) this.later.push({ t: i * .16, f: () => { this.boom(u.x, u.z, 2 + i * 1.7, u.d * .7, T, { kb: 3, up: 5, u, k: 'ring' }); } }); break;
      case 'giant': this.later.push({ t: .12, f: () => { this.boom(u.x, u.z, 6.5, u.d * 1.3, T, { kb: 6, up: 9, u, k: 'quake' }); } }); break;
      case 'bomber': this.arrow(u, u.x + fx * 11, .4, u.z + fz * 11, { k: 'barrel', r: 3.4, sp: 13, y: 2 }); break;
    }
  }
  /* ---------- колосс ---------- */
  tit(u, dt) {
    const K = u.K, T = this.T[u.team], fly = u.look === 'dragon'; u.mx = u.mz = 0; if (u.tired > 0) { u.tired -= dt; u.at = 0; u.act = null; if (u.tired <= 0) this.ev.push({ t: 'wake', u }); return; } if ((u.tt -= dt) <= 0 || u.tg?.hp <= 0) { u.tt = .5; u.tg = this.foe(u, 16); } const e = u.tg, c = this.T[1 - u.team].castle, crel = this.rz(1 - u.team, u.z);
    if (u.act) { u.actT -= dt; const A = u.act; A.t += dt; if (!A.done && A.t >= A.tel) { A.done = 1; this.titHit(u, A); } if (A.k === 'breath' && A.done && A.t < A.end) { if ((A.q = (A.q || 0) - dt) <= 0) { A.q = .16; const l = 3 + (A.t - A.tel) / (A.end - A.tel) * 13, a = u.yaw + sin(A.t * 3) * .25, x = u.x + sin(a) * l, z = u.z + cos(a) * l; this.boom(x, z, 2.4, u.d * .42, u.team, { kb: 1.6, up: 2.5, u, k: 'breath', wall: .8 }); } } if (A.t >= A.end) { u.act = null; u.actT = 1.5 + this.R(); if (++u.pat % 4 === 0) { u.tired = 5; this.ev.push({ t: 'tired', u }); } } u.at = clamp(A.t / A.end, .001, 1); u.an = A.an || 0; return; } u.at = 0; u.actT -= dt;
    const gx = e ? e.x : 0, gz = e ? e.z : this.wz(1 - u.team, c && c.gate > 0 ? WALL : STAT), d = hypot(gx - u.x, gz - u.z); this.face(u, atan2(gx - u.x, gz - u.z), dt, 2.2);
    if (u.actT <= 0 && d < K.r + (e ? e.rad : 1.5)) { const p = u.pat % 4, sp = p === 3, k = sp ? { oak: 'quake', frost: 'ice', scorp: 'sting', spider: 'web', dragon: 'breath' }[u.titan] : p === 1 ? 'sweep' : 'smash'; u.act = { k, t: 0, tel: k === 'breath' ? .9 : sp ? 1.5 : 1.15, end: k === 'breath' ? 3.4 : sp ? 2.5 : 1.95, x: gx, z: gz, an: k === 'sweep' ? 1 : 0 }; this.ev.push({ t: 'tel', u, a: u.act, r: k === 'sweep' ? K.r : sp ? 8.5 : 4 }); return; } if (d > K.r * .72) { const s = K.v; u.mx = sin(u.yaw) * s; u.mz = cos(u.yaw) * s; }
  }
  titHit(u, A) {
    const T = u.team, fx = sin(u.yaw), fz = cos(u.yaw), d = u.d; this.ev.push({ t: 'thit', u, k: A.k }); if (A.k === 'sweep') { const R = u.K.r + 1.5; this.near(u.x, u.z, R, q => { if (q.team !== T && abs(ad(u.yaw, atan2(q.x - u.x, q.z - u.z))) < 1.35) this.hurt(q, d * .8, { u, kb: 6, up: 7 }); }); this.siege(u.x + fx * 4, u.z + fz * 4, 3, d * 1.2, 1 - T); this.ev.push({ t: 'boom', x: u.x + fx * 4, z: u.z + fz * 4, r: 4, k: 'dust' }); }
    else if (A.k === 'smash') this.boom(A.x, A.z, 4, d * 1.25, T, { kb: 6, up: 9, u, k: 'quake', wall: 2 }); else if (A.k === 'quake') { for (let i = 0; i < 4; i++) this.later.push({ t: i * .2, f: () => this.boom(u.x + fx * (4 + i * 4), u.z + fz * (4 + i * 4), 4, d * .8, T, { kb: 4, up: 9, u, k: 'quake', wall: 1.5 }) }); }
    else if (A.k === 'ice') { this.boom(u.x, u.z, 9, d * .5, T, { kb: 2, up: 3, u, k: 'ice' }); this.near(u.x, u.z, 9, q => { if (q.team !== T) { q.stun = max(q.stun, 2.6); q.frz = 2.6; } }); } else if (A.k === 'sting') { for (let i = 0; i < 5; i++) this.later.push({ t: i * .22, f: () => { const e = this.foe(u, 14); if (e) this.boom(e.x, e.z, 2.2, d, T, { kb: 3, up: 8, u, k: 'dust' }); } }); }
    else if (A.k === 'web') { this.near(u.x + fx * 5, u.z + fz * 5, 7, q => { if (q.team !== T) { q.stun = max(q.stun, 2); q.slow = 6; } }); this.ev.push({ t: 'web', x: u.x + fx * 5, z: u.z + fz * 5, r: 7 }); for (let i = 0; i < 6; i++) this.spawn(T, 'sword', { x: u.x + (this.R() - .5) * 5, z: u.z + (this.R() - .5) * 5 }); }
  }
  /* ---------- движение ---------- */
  move(u, dt) {
    u.fl = max(0, u.fl - dt); u.inv = max(0, u.inv - dt); u.stun = max(0, u.stun - dt); u.slow = max(0, (u.slow || 0) - dt); u.frz = max(0, (u.frz || 0) - dt); const k = 1 - Math.exp(-(u.ride ? 4 : 9) * dt); u.vx += ((u.mx || 0) - u.vx) * k; u.vz += ((u.mz || 0) - u.vz) * k; let px = 0, pz = 0; if (u.y <= .05) this.near(u.x, u.z, u.rad + .05, e => { if (e === u || e.dead) return; const dx = u.x - e.x, dz = u.z - e.z, d = hypot(dx, dz) || .01, r = (u.rad + e.rad) * (e.team === u.team ? .92 : 1); if (d < r) { const m = e.rad * e.rad / (e.rad * e.rad + u.rad * u.rad), q = (r - d) * m; px += dx / d * q; pz += dz / d * q; } }); const pk = min(1, 14 * dt); u.x += px * pk; u.z += pz * pk;
    const dx = (u.vx + u.kx) * dt, dz = (u.vz + u.kz) * dt, z0 = u.z; u.x += dx; u.z += dz; const f = Math.exp(-(u.y > .05 ? 1.2 : 6) * dt); u.kx *= f; u.kz *= f; if (u.y > 0 || u.vy > 0) { u.vy -= 19 * dt; u.y += u.vy * dt; if (u.y <= 0) { u.y = 0; u.vy = 0; this.ev.push({ t: 'land', u }); } u.air = clamp(u.y * 2); } else u.air = 0;
    u.x = clamp(u.x, -F - .5 + u.rad, F + .5 - u.rad); u.z = clamp(u.z, -3, this.L + 3); for (const t of [0, 1]) { const c = this.T[t].castle; if (!c || u.titan && c.gate <= 0) continue; const r = this.rz(t, u.z), r0 = this.rz(t, z0), open = u.team === t || c.gate <= 0; if (r > WALL - .9 - u.rad * .3 && r < WALL + .9 + u.rad * .3) { if (abs(u.x) < GATE + .5 && open) { u.x = clamp(u.x, -GATE + u.rad * .8, GATE - u.rad * .8); } else u.z = this.wz(t, r0 >= WALL ? WALL + .9 + u.rad * .3 : WALL - .9 - u.rad * .3); } }
    const sp = hypot(u.vx, u.vz); u.v = sp; u.ph += sp * dt * (u.ride ? 1.7 : 2.9) / (u.titan ? u.s * .85 : u.s); if (sp > .5 && u.at <= 0 && !u.titan && u !== this.ctl) this.face(u, atan2(u.vx, u.vz), dt, 8); u.vs = 0;
  }
  shots(dt) {
    const l = this.pr; for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; p.t += dt; p.vy -= (p.g ?? GR) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; let hit = null; if (p.y < 3.4 && !p.r) this.near(p.x, p.z, .42, e => { if (!hit && e.team !== p.team && e.hp > 0 && p.y - e.y < 1.9 * e.s && p.y > e.y) hit = e; }); else if (p.r && p.k !== 'meteor' && p.y < 2.4) this.near(p.x, p.z, .5, e => { if (e.team !== p.team && e.hp > 0) hit = e; });
      const t = p.team === 0 ? 1 : 0, c = this.T[t].castle; let w = 0; if (c && !p.pow && c.gate > 0) { const r = this.rz(t, p.z); if (r < WALL + .5 && r > WALL - 1 && p.y < 4 && (p.team === 0 ? p.vz > 0 : p.vz < 0)) w = 1; } if (!hit && p.y > .05 && !w && p.t < 6) continue; l.splice(i, 1);
      if (p.r) this.boom(p.x, p.z, p.r, p.d, p.team, { kb: p.k === 'meteor' ? 7 : 2.4, up: p.k === 'meteor' ? 11 : 4, u: p.u, wall: p.k === 'meteor' ? 1.6 : 1, k: p.k === 'meteor' ? 'meteor' : 'fire', pow: p.pow }); else if (hit) { this.hurt(hit, p.d, { arrow: 1, x: hit.x - p.vx * .05, z: hit.z - p.vz * .05, u: p.u, kb: .5, y: p.y, pow: p.pow }); } else { if (w && abs(p.x) < GATE) this.gate(t, p.d * .35); this.ev.push({ t: 'stick', x: p.x, y: max(0, p.y), z: p.z, vx: p.vx, vy: p.vy, vz: p.vz }); } }
  }
}
/* ---------- полководец: вражеский, а в проверке и за игрока ---------- */
export class Chief {
  constructor(t, o = {}) { this.i = t; this.o = { comp: { sword: 1 }, first: 45, thr: 9, grow: 1.25, miners: 4, ...o }; this.t = 0; this.next = null; this.thr = this.o.thr; this.R = rng((o.seed || 7) * 31 + t); this.w = 0; }
  step(s, dt) {
    const T = s.T[this.i], o = this.o; this.t += dt; if ((this.tk = (this.tk || 0) - dt) > 0 || s.over) return; this.tk = .35 / (o.skill || 1); if (T.mine && T.castle && s.miners(this.i) + T.q.filter(k => k === 'miner').length < o.miners && (s.miners(this.i) < 2 || T.n >= s.miners(this.i) * 1.2)) this.next = 'miner'; if (!this.next) { let q = 0; for (const k in o.comp) q += o.comp[k]; q *= this.R(); for (const k in o.comp) if ((q -= o.comp[k]) <= 0) { this.next = k; break; } } if (this.next && s.train(this.i, this.next)) this.next = null; else if (this.next && T.pop + U[this.next].pop > T.popMax) this.next = null;
    const army = T.army || 0, foe = s.T[1 - this.i]; let near = 0, far = 0; for (const u of s.u) if (u.team !== this.i && u.k !== 'miner') { if (s.rz(this.i, u.z) < 34) near += u.titan ? 14 : u.K.pop; far += u.titan ? 14 : u.K.pop; }
    if (T.order === 'atk') { if (army < this.thr * .3 && near < 1) { s.order(this.i, 'hold', 21); this.thr *= o.grow; } } else if (this.t > o.first && army >= this.thr || far > 0 && army > far * 2.2 && this.t > o.first * .7 || T.pop > T.popMax * .9) s.order(this.i, 'atk'); else if (near > army * 1.1 && near > 2) { if (T.order !== 'def') s.order(this.i, 'def'); } else if (T.order === 'def' && near < 1) s.order(this.i, 'hold', 21);
  }
}
