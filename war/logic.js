// Симуляция боя. Чистая: без DOM и времени. create(cfg) → s; step(s, dt, inp) меняет s и складывает события в s.ev
import { rng, clamp } from '../lib/core.js';
import { UNITS, FIGS, FIG, D, lvMul, BOSSES, HIRE } from './content.js';
import { linesCross, segD, plen, cross } from './figures.js';
import { stepBoss, makeBoss, markHit } from './bosses.js';
export { D };
export const PARRY = .23, RHYTHM = .36, hyp = Math.hypot;
const MODS = { hp: 1, dmg: 1, as: 1, sp: 1, ranged: 1, melee: 1, gold: 1, fig: 1, figCost: 1, inkReg: 1, inkMax: 0, popMax: 0, statue: 1, turret: 1, lead: 1, steal: 0, thorn: 0, reborn: 0, ignite: 0, killInk: 0 };
export const dirOf = tm => tm ? -1 : 1;
const rnd = (s, a, b) => a + s.R() * (b - a);
export const ev = (s, t, o) => { if (s.ev.length < 400) { o.t = t; s.ev.push(o); } };

/* ---------- команды и бойцы ---------- */
function team(s, i, p) {
  const T = { i, p, m: { ...MODS, ...p.mods }, gold: p.gold ?? 220, ink: p.ink ?? 40, inkMax: p.inkMax ?? 100, inkReg: p.inkReg ?? .8, pop: 0, popMax: p.popMax ?? 20, q: [], qt: 0, order: p.order || 'def', rally: -1, st: {}, eco: p.eco ?? 1, mined: 0, kills: 0, lost: 0, ot: 0, ct: 0, front: 0, home: i ? s.L - 150 : 150, panic: 0, dt: 12, figs: p.figs || [], fig: p.fig || {}, dmg: 0, figDmg: 0 };
  return T;
}
export function stat(s, tm, k) {
  const T = s.T[tm]; if (T.st[k]) return T.st[k]; const u = UNITS[k], p = T.p, m = T.m, l = typeof p.lv === 'number' ? p.lv : p.lv?.[k] ?? p.lvAll ?? 1, M = u.fix ? lvMul(typeof p.lv === 'number' ? p.lv : 1) : lvMul(l), f = p.fork?.[k] || [], set = p.set?.[k] || 'iron', ran = !!u.proj, b = { ...u, k, arm: { ...u.arm }, lv: l, set, f1: f[0], f2: f[1] };
  b.hp = u.hp * M * (u.fix ? 1 : m.hp); b.dmg = (u.dmg || 0) * M * m.dmg * (u.fix ? 1 : ran ? m.ranged : m.melee); b.heal = (u.heal || 0) * M * m.dmg; b.sp = (u.sp || 0) * m.sp; b.per = (u.per || 1) / m.as; b.wind = (u.wind || .3) / m.as; b.skd = u.sk?.cd || 0;
  if (set === 'gold') b.dmg *= 1.06; if (set === 'fire') b.ign = 5 * M; if (set === 'ice') b.chill = 1.4; if (set === 'ghost') b.ghost = 1; if (m.ignite) b.ign = (b.ign || 0) + m.ignite * M;
  const A = (i, c) => f[i] === c;
  if (k === 'miner') { b.carry *= p.mine || 1; if (A(0, 0)) { b.carry *= 1.6; b.sp *= .85; } if (A(0, 1)) { b.hp *= 2; b.dmg *= 3; b.fight = 1; } }
  if (k === 'archer') { if (A(0, 0)) b.ign = (b.ign || 0) + 6 * M; if (A(0, 1)) b.ap = 1; if (A(1, 1)) b.range *= 1.33; }
  if (k === 'bomber' && A(0, 0)) { b.dmg *= 1.3; b.chill = 2; }
  if (k === 'giant' && A(0, 1)) { b.arm.pierce = .5; b.arm.magic = .6; } if (k === 'giant' && A(0, 0)) b.build = 3;
  if (k === 'statue') { b.hp *= (p.statue || 1) * m.statue; b.dmg *= (p.turret || 1) * m.turret; } if (k === 'gate') b.hp *= p.gate || 1;
  return T.st[k] = b;
}
export function spawn(s, tm, k, x, y, o = {}) {
  const T = s.T[tm], b = o.b || stat(s, tm, k), hp = b.hp * (o.hpk || 1), u = { id: s.nid++, k, tm, x, y: y ?? rnd(s, 40, D - 40), z: 0, vx: 0, vy: 0, d: dirOf(tm), hp, mhp: hp, b, act: null, cd: s.R() * .4, sk: b.skd ? rnd(s, 2, 6) : 1e9, tg: 0, th: 0, an: 'idle', at: s.R(), slot: s.nid * 7 % 11, stun: 0, slow: 0, burn: 0, bdps: 0, rage: 0, bless: 0, root: 0, flee: 0, open: 0, brace: 0, guard: 0, n: 0, sleep: o.sleep || 0, dead: false, elite: o.elite || 0, dk: 1 };
  if (b.life) u.life = b.life; if (o.elite) { u.mhp = u.hp *= 1.7; u.dk = 1.2; } if (o.boss) u.boss = o.boss; s.units.push(u); s.by.set(u.id, u); if (!b.fix && !u.boss) T.pop += b.pop; if (!o.quiet) ev(s, 'spawn', { u }); return u;
}
export const army = (s, tm) => s.units.filter(u => u.tm === tm && !u.b.fix && !u.boss && u.k !== 'miner' && u.k !== 'scribe');
export const power = (s, tm) => { let p = 0; for (const u of s.units) if (u.tm === tm && !u.b.fix && u.k !== 'miner' && u.k !== 'scribe') p += (u.boss ? 900 : u.b.cost) * lvMul(u.b.lv || 1) ** 2 * (.35 + .65 * u.hp / u.mhp) * (u.elite ? 1.6 : 1); return p; };

export function create(cfg) {
  const L = cfg.L || 2600, s = { cfg, L, t: 0, R: rng(cfg.seed || 1), ev: [], nid: 1, units: [], by: new Map(), proj: [], puds: [], dr: [], zones: [], red: [], flags: [], mines: [], T: [], mom: 0, brk: 0, over: null, hero: 0, dry: 0, obj: {}, sta: { ink: 0, figs: {}, lead: 0, parry: 0, combo: 0, cross: 0, breaks: 0, maxFlags: 0, mix: 0, heads: 0, draws: 0, mixes: {} }, wx: { k: cfg.wx || '', t: 14, on: 0, dir: 1 }, night: !!cfg.night, wv: null, slowDraw: cfg.wx === 'bog' ? .62 : 1 };
  s.T = [team(s, 0, cfg.pl), team(s, 1, cfg.en)]; const type = cfg.type, eco = !['duel', 'ambush', 'caravan', 'raid', 'puzzle'].includes(type);
  if (cfg.rule === 'ink2') for (const T of s.T) { T.inkReg *= 2; s.inkK = 2; } if (cfg.rule === 'rich') for (const T of s.T) T.eco *= 1.5; if (cfg.rule === 'glass') for (const T of s.T) T.m.dmg *= 1.5; if (cfg.rule === 'fast') for (const T of s.T) T.m.sp *= 1.35; if (cfg.rule === 'small') for (const T of s.T) T.popMax = Math.ceil(T.popMax / 2); if (cfg.rule === 'night') s.night = true; if (cfg.rule === 'storm') { s.wx = { k: 'snow', t: 1e9, on: 1e9, dir: 1 }; }
  const enemyBase = ['statue', 'gold', 'siege'].includes(type);
  if (eco) { s.st0 = spawn(s, 0, 'statue', 110, D * .42, { quiet: 1 }); s.mines.push({ x: 300, y: 70, tm: 0 }, { x: 360, y: 235, tm: 0 }); const n = type === 'boss' || type === 'hold' || type === 'night' || type === 'endless' ? 3 : 5; for (let i = 0; i < n; i++) s.flags.push({ i, x: L * (i + 1) / (n + 1) + (i - (n - 1) / 2) * -20, y: [150, 90, 200, 110, 170][i], v: 0, own: -1 }); s.flags[0].v = -1; s.flags[0].own = 0; }
  if (enemyBase) { s.st1 = spawn(s, 1, 'statue', L - 110, D * .42, { quiet: 1 }); s.mines.push({ x: L - 300, y: 70, tm: 1 }, { x: L - 360, y: 235, tm: 1 }); s.flags[4].v = 1; s.flags[4].own = 1; for (let i = 0; i < 2; i++) spawn(s, 1, 'miner', L - 200, 90 + i * 90, { quiet: 1 }); }
  if (eco) for (let i = 0; i < 2; i++) spawn(s, 0, 'miner', 200, 90 + i * 90, { quiet: 1 });
  if (type === 'gold') { s.mines.push({ x: L / 2, y: 150, tm: -1, big: 1 }); s.obj.goal = cfg.goal; }
  if (type === 'siege') { const n = cfg.gates || 2; for (let i = 0; i < n; i++) spawn(s, 1, 'gate', L - 420 - i * (L * .21), D / 2, { quiet: 1 }); s.obj.time = cfg.time; }
  for (const [i, k] of (cfg.en.start || []).entries()) spawn(s, 1, k, L - 330 - (i % 3) * 40, 60 + i * 53 % 190, { quiet: 1 });
  for (const [i, k] of (cfg.pl.start || []).entries()) spawn(s, 0, k, 300 + (i % 3) * 35, 60 + i * 53 % 190, { quiet: 1 });
  if (cfg.army) { let i = 0; const list = Object.entries(cfg.army).flatMap(([k, n]) => Array(n).fill(k)); for (const k of list) spawn(s, 0, k, clamp(300 + UNITS[k].row * .9, 90, 420), 30 + (i++ * 67) % 240, { quiet: 1 }); s.T[0].order = 'def'; }
  if (cfg.groups) for (const [x, g] of cfg.groups) { let i = 0; for (const [k, n] of Object.entries(g)) for (let j = 0; j < n; j++) spawn(s, 1, k, x - UNITS[k].row * .8 + rnd(s, -15, 15), 30 + (i++ * 71 + 40) % 240, { quiet: 1, sleep: 1 }); }
  if (type === 'caravan') { s.cart = spawn(s, 0, 'cart', 190, 150, { quiet: 1 }); s.cart.mhp = s.cart.hp = s.cart.hp * lvMul(cfg.en.lv0 ?? cfg.en.lv); }
  if (type === 'raid') { s.cart = spawn(s, 1, 'cart', 1500, 150, { quiet: 1 }); s.cart.mhp = s.cart.hp *= 2.2; }
  if (type === 'duel') { s.obj.foes = [...cfg.foes]; s.obj.round = 0; s.obj.wait = 1.6; const h = spawn(s, 0, cfg.hero, 260, 150, { quiet: 1 }); s.hero = h.id; s.obj.hero = h.id; }
  if (type === 'hold' || type === 'night') { s.obj.time = cfg.time; s.wv = { t: 9, n: 0 }; } if (type === 'endless') s.wv = { t: 1e9, n: 0 };
  if (type === 'boss') { s.boss = makeBoss(s, cfg.boss, L - 260, 150); s.boss.tt = 24; s.boss.calm = 24; s.wv = { t: 16, n: 0, boss: 1 }; }
  if (type === 'puzzle') { for (const [k, x, y] of cfg.arr) spawn(s, 0, k, x, y, { quiet: 1 }).slot = 5; for (const [k, x, y] of cfg.foes) { const u = spawn(s, 1, k, x, y, { quiet: 1 }); u.slot = 5; } for (const [x, y] of cfg.puds || []) s.puds.push({ x, y, a: 8, r: 30, t: 1e9, c: 0, own: 0 }); s.T[1].order = 'att'; s.T[0].order = 'def'; s.T[0].homeX = 300; if (cfg.wind) s.wx = { k: 'snow', t: 1e9, on: 1e9, dir: 1 }; }
  if (cfg.en.draw?.length) { const n = cfg.chiefs || 1; for (let i = 0; i < n; i++) spawn(s, 1, 'chief', L - 260, 90 + i * 110, { quiet: 1 }); }
  if (cfg.flood) for (let i = 0; i < 14; i++) s.puds.push({ x: rnd(s, 500, L - 300), y: rnd(s, 30, D - 30), a: 7, r: 32, t: 70, c: 0, own: 0 });
  if (cfg.wx === 'bog') for (let i = 0; i < Math.round(L / 420); i++) s.zones.push({ k: 'bog', x: 520 + i * 400 + rnd(s, -60, 60), y: rnd(s, 60, D - 60), rx: rnd(s, 90, 130), ry: rnd(s, 45, 70), t: 1e9 });
  s.ev.length = 0; return s;
}

/* ---------- урон ---------- */
export function hurt(s, v, dmg, type, src, o = {}) {
  if (v.dead || v.hid || dmg <= 0) return 0; const b = v.b, T = s.T[v.tm], A = src && s.T[src.tm], fromX = o.x ?? src?.x ?? v.x, front = Math.sign(fromX - v.x || v.d) === v.d, hero = v.id === s.hero;
  if (b.ghost && !o.dot && (v.gh = (v.gh || 0) + 1) % 6 === 0) { ev(s, 'dodge', { x: v.x, y: v.y, h: b.h }); return 0; }
  if (hero && v.blk && !o.dot) {
    if (s.t - v.blkT < PARRY) { parry(s, v, src, o); return 0; }
    const g = v.k === 'shield' ? .12 : .3; v.guard = (v.guard ?? 100) - dmg * (v.k === 'shield' ? .35 : .7) / (v.mhp / 130); dmg *= g; ev(s, 'block', { x: v.x, y: v.y, d: v.d, h: b.h }); if (v.guard <= 0) { v.blk = false; v.stun = .9; v.guard = 40; ev(s, 'guardbreak', { x: v.x, y: v.y, h: b.h }); }
  }
  if (v.k === 'sword' && b.f1 === 1 && !o.dot && type !== 'magic' && (v.rc = (v.rc || 0) + 1) % 4 === 0) { ev(s, 'block', { x: v.x, y: v.y, d: v.d, h: b.h }); if (src && src.id > 0 && !src.b.proj && !src.dead) { v.d = Math.sign(src.x - v.x) || v.d; hurt(s, src, b.dmg, 'slash', v, { ret: 1 }); } return 0; }
  let k = b.arm[type] ?? 1; if (b.front && front && (type === 'pierce' || v.k === 'sharp' && type !== 'blunt' && type !== 'magic')) { if (o.ap) k *= .8; else { k *= o.hr ? (v.brace > 0 ? .3 : .6) : v.brace > 0 ? .1 : b.front; ev(s, 'ting', { x: v.x + v.d * 14, y: v.y, h: b.h * .6 }); } } if (o.ap) k = Math.max(k, .9);
  if (v.hard > 0) k *= .08; if (v.brace > 0 && front) k *= .35; if (v.gd > s.t) k *= .72; if (v.cover > s.t && type === 'pierce') k *= .55; if (v.flee > 0) k *= 1.3; if (v.open > 0) k *= 2; if (b.fix && src?.b.build) k *= src.b.build; if (hero) k /= (v.k === 'giant' && s.cfg.type !== 'duel' ? .9 : 1.55) + (T.p.leadLv || 0) * .04; if (v.homeG) k *= .7; if (v.rush) k *= .6; if (v.rage > 0) k *= .85;
  let d = dmg * k; if (v.bless > 0) { const a = Math.min(v.bless, d); v.bless -= a; d -= a; if (a) ev(s, 'bless', { x: v.x, y: v.y, h: b.h }); if (d <= 0) return 0; }
  v.hp -= d; if (A) { A.dmg += Math.min(d, d + v.hp); if (o.fig) A.figDmg += Math.min(d, d + v.hp); } if (v.sleep) wake(s, v);
  if (src && src.b?.proj && !b.fix && !b.proj && !v.boss && T.order === 'def' && Math.abs(src.x - v.x) > 150) for (const q of s.units) if (q.tm === v.tm && !q.b.proj && !q.b.fix && q.k !== 'miner' && q.k !== 'scribe' && Math.abs(q.x - v.x) < 110) q.sal = s.t + 3;   // строй под обстрелом делает вылазку, а не стоит мишенью
  ev(s, 'hit', { x: v.x, y: v.y, h: b.h, d, u: v.id, tm: v.tm, ty: o.dot ? 'dot' : type, crit: o.crit || 0, dir: Math.sign(v.x - fromX) || 1, big: o.big || 0, k: v.k, by: src?.id || 0, hero: src && src.id === s.hero ? 1 : 0 });
  if (src && src.id > 0 && !o.ret && !o.dot && !src.dead) {
    const back = (v.k === 'shield' && b.f1 === 1 ? .4 : 0) + T.m.thorn; if (back && !src.b.proj && !src.b.fix) hurt(s, src, dmg * back, 'pierce', v, { ret: 1 });
    const steal = (src.k === 'berserk' && src.b.f1 === 0 ? .25 : 0) + A.m.steal; if (steal) src.hp = Math.min(src.mhp, src.hp + d * steal);
    if (src.b.ign && !o.fig) ignite(v, src.b.ign, 3); if (src.b.chill && !v.boss) v.slow = Math.max(v.slow, src.b.chill);
  }
  if (o.kb && !b.fix && !v.boss) { v.kx = (o.kb * (Math.sign(v.x - fromX) || 1)) / (1 + (v.b.pop || 1) * .3); } if (o.stun && !b.fix) v.stun = Math.max(v.stun, o.stun * (v.boss ? .2 : v.k === 'giant' ? .5 : 1)); if (v.stun > 0 && !v.boss) { v.act = null; }
  if (v.hp <= 0) kill(s, v, src, o); else if (!v.act && !b.fix && !v.boss && d > v.mhp * .06) v.hitT = s.t;
  return d;
}
export const ignite = (v, dps, t) => { v.bdps = Math.max(v.burn > 0 ? v.bdps : 0, dps); v.burn = Math.max(v.burn, t); };
function wake(s, v) { for (const u of s.units) if (u.tm === v.tm && u.sleep && Math.abs(u.x - v.x) < 420) { u.sleep = 0; u.awake = 1; } }
function parry(s, v, src, o) {
  s.sta.parry++; v.guard = Math.min(100, (v.guard ?? 100) + 30); v.pw = s.t + 2.2; ev(s, 'parry', { x: v.x, y: v.y, d: v.d, h: v.b.h, by: src?.id || 0 }); if (!src || src.dead || !(src.id > 0)) return; if (o.p) { o.p.back = 1; return; } if (src.boss) { src.stag = (src.stag || 0) + 1; if (src.stag % 3 === 0) { src.open = 2.2; ev(s, 'open', { x: src.x, y: src.y, h: src.b.h }); } return; } if (src.b.fix) return; src.act = null; src.stun = Math.max(src.stun, 1.25); src.open = 1.5; src.kx = v.d * 120;
}
export function kill(s, v, src, o = {}) {
  if (v.dead) return; const b = v.b, T = s.T[v.tm], O = s.T[1 - v.tm];
  if (v.k === 'berserk' && b.f2 === 0 && !v.last && !o.force) { v.last = 1; v.hp = 1; v.inv = 4; v.life = 4; v.rage = 4; ev(s, 'last', { x: v.x, y: v.y, h: b.h }); return; } if (v.inv > 0 && !o.force) { v.hp = 1; return; }
  v.dead = true; v.hp = 0; s.by.delete(v.id); if (!b.fix && !v.boss) T.pop -= b.pop; const mine = b.fix || v.boss;
  ev(s, 'die', { u: v, x: v.x, y: v.y, k: v.k, tm: v.tm, d: v.d, h: b.h, by: o.fig || o.ty || (src ? src.k : ''), kb: o.kb || 0, dir: src ? Math.sign(v.x - src.x) || 1 : 1, boss: v.boss || 0, hero: src && src.id === s.hero ? 1 : 0, was: v.id === s.hero ? 1 : 0 });
  if (!mine) {
    if (v.k !== 'doodle') { T.lost++; O.kills++; } const w = v.k === 'doodle' ? 1 : 3.4 + b.pop * 2.1; s.mom = clamp(s.mom + (v.tm ? w : -w), -100, 100);
    const a = (v.k === 'doodle' ? 1 : 2.8 + b.pop * 1.7) * (b.pale ? .5 : b.item ? .6 : 1) * (s.wx.k === 'bog' ? 1.6 : 1); addPud(s, v.x, v.y, a, b);
    if (O.m.killInk) O.ink = Math.min(maxInk(s, O), O.ink + O.m.killInk); if (src && src.b.set === 'gold') { O.gold += b.cost * .12; ev(s, 'coin', { x: v.x, y: v.y, tm: O.i, n: b.cost * .12 }); }
    if (src && src.id === s.hero) { s.sta.lead++; src.hp = Math.min(src.mhp, src.hp + src.mhp * .07); s.mom = clamp(s.mom + 2, -100, 100); }
    if (v.k === 'bomber' && b.f2 === 0) blast(s, v.x, v.y, 70, b.dmg * 1.4, 'blunt', v, { kb: 160 });
    if (T.m.reborn && v.k !== 'doodle' && s.R() < T.m.reborn && !v.again) { const u = spawn(s, v.tm, v.k, v.x, v.y); u.again = 1; u.hp *= .6; u.rise = .5; }
  }
  if (v.id === s.hero) { s.hero = 0; ev(s, 'herodead', { x: v.x, y: v.y }); }
}
export function addPud(s, x, y, a, b) { for (const p of s.puds) if (hyp(p.x - x, p.y - y) < p.r * .7) { p.a += a; p.r = Math.min(58, p.r + a * .6); p.t = Math.max(p.t, 30); return; } if (s.puds.length < 60) s.puds.push({ x, y, a, r: 16 + a * 1.5, t: s.wx.k === 'bog' ? 60 : 32, c: 0, own: 0, k: b?.k, pop: b?.pop || 0 }); }
export function blast(s, x, y, r, dmg, type, src, o = {}) { const tm = o.tm ?? src.tm; ev(s, 'blast', { x, y, r, ty: o.look || type, tm }); for (const v of [...s.units]) if (v.tm !== tm && !v.dead) { const d = gap(x, y, v); if (d < r) hurt(s, v, dmg * (1 - .45 * Math.max(0, d) / r) * (o.mul || 1), type, src, { x, ...o }); } for (const w of s.dr) if (w.k === 'wall' && w.tm !== tm && w.pts.some((p, i) => i && segD(x, y, ...w.pts[i - 1], ...p) < r)) hitWall(s, w, dmg * (src?.b?.build || 1)); }
export const gap = (x, y, v) => { const dy = v.k === 'gate' ? 0 : v.k === 'statue' ? Math.max(0, Math.abs(v.y - y) - 70) : v.y - y; return hyp(v.x - x, dy) - v.b.r; };
export const maxInk = (s, T) => (T.inkMax + T.m.inkMax + (T.p.fork?.scribe?.[1] === 0 ? 12 * s.units.filter(u => u.tm === T.i && u.k === 'scribe').length : 0)) * (s.inkK || 1);

/* ---------- рисунки ---------- */
const figMul = l => [1, 1.28, 1.28, 1.62, 1.62][l - 1] || 1;
export const inkCost = (T, k, len) => Math.max(5, (FIGS[k]?.ink || .08) * len * T.m.figCost);
export function cast(s, tm, k, g, len, free) {
  const T = s.T[tm], lv = T.fig[k] || 1, cost = free ? 0 : inkCost(T, k, len); if (T.ink < cost * .98) { ev(s, 'noink', { tm }); return null; } T.ink = Math.max(0, T.ink - cost);
  const pw = T.m.fig * (T.p.nib || 1) * figMul(lv) * (tm ? lvMul(T.p.lv || 1) * .8 : 1), life = s.slowDraw, o = { id: s.nid++, k, tm, lv, pw, t: 0, len };
  if (tm === 0) { s.sta.ink += cost; s.sta.figs[k] = (s.sta.figs[k] || 0) + 1; s.sta.draws++; }
  if (k === 'wall') { let l = 0; o.pts = g.pts.map(p => [clamp(p[0], 20, s.L - 20), clamp(p[1], 0, D)]); l = plen(o.pts); if (l < 14) return null; o.len = l; o.hp = o.mhp = (140 + Math.min(l, 420) * 3) * pw; o.th = 21 * pw * (lv >= 3 ? 1.6 : 1); o.dur = 26 * life; if (s.wx.k === 'ember') o.fire = 99; o.x = (o.pts[0][0] + o.pts[o.pts.length - 1][0]) / 2; o.y = (o.pts[0][1] + o.pts[o.pts.length - 1][1]) / 2; }
  else if (k === 'ring') { o.x = g.x; o.y = g.y; o.rx = clamp(g.rx, 22, 260); o.ry = clamp(g.ry, 22, 190); o.r = Math.sqrt(o.rx * o.ry); o.dps = 27 * pw * clamp((60 / o.r) ** 1.25, .3, 1.9); o.dur = (lv >= 3 ? 7.5 : 5.5) * (life < 1 ? .75 : 1); }
  else if (k === 'bolt') { o.v = g.v.map(p => [p[0], clamp(p[1], 0, D)]).slice(0, 9); o.i = 0; o.nx = .1; o.dur = .12 + o.v.length * .09; }
  else if (k === 'charge') { o.pts = g.pts; const [a, b] = [g.a, g.b]; o.a = a; o.b = b; o.dur = .8; let n = 0; const dur = (lv >= 3 ? 7 : 5); for (const u of s.units) if (u.tm === tm && !u.b.fix && !u.boss && u.k !== 'miner' && u.k !== 'scribe' && segD(u.x, u.y, a[0], a[1], b[0], b[1]) < 92) { u.rage = dur; u.rk = .32 * pw; u.gd = s.t + 2.2; u.rush = { x: b[0] + rnd(s, -30, 30), y: clamp(b[1] + (u.y - (a[1] + b[1]) / 2) * .6, 15, D - 15), t: dur, kb: lv >= 5 }; u.sleep = 0; u.flee = 0; n++; } o.n = n; }
  else if (k === 'banner') { o.x = g.x; o.y = clamp(g.y, 10, D - 5); o.r = clamp((g.r || 60) * 1.5 + 45, 95, 175); o.heal = 3.5 * pw * (lv >= 4 ? 1.2 : 1); o.dur = (lv >= 3 ? 19 : 14) * life; if (lv >= 5) for (const c of (T.fallen || []).filter(c => s.t - c.t < 12 && hyp(c.x - o.x, c.y - o.y) < o.r + 40).slice(-2)) { const u = spawn(s, tm, c.k, c.x, c.y); u.hp *= .5; c.t = -99; } }
  else if (k === 'vortex') { o.x = g.x; o.y = g.y; o.r = clamp((g.r || 40) * 1.7 + 50, 90, 210); o.pull = 105 * Math.sqrt(pw) * (lv >= 4 ? 1.2 : 1); o.dps = 8.5 * pw; o.dur = (lv >= 3 ? 4.8 : 3.6) * (life < 1 ? .8 : 1); }
  else if (k === 'trap') { o.x = g.x; o.y = clamp(g.y, 5, D - 5); o.sz = clamp(g.r || 40, 18, 90); o.r = (52 + o.sz * .5) * (lv >= 3 ? 1.2 : 1); o.dmg = 90 * pw; o.arm = .7; o.uses = lv >= 5 ? 2 : 1; o.dur = 45 * life; }
  s.dr.push(o); mix(s, o); ev(s, 'cast', { d: o, tm }); if (tm === 0) s.mom = clamp(s.mom + 1.5, -100, 100); return o;
}
const inEl = (x, y, o, k = 1) => ((x - o.x) / (o.rx * k)) ** 2 + ((y - o.y) / (o.ry * k)) ** 2 < 1;
function mixed(s, k, x, y, tm) { if (tm === 0) { s.sta.mix++; s.sta.mixes[k] = 1; } ev(s, 'mix', { k, x, y, tm }); }
function mix(s, o) {
  for (const q of s.dr) { if (q === o || q.tm !== o.tm || q.dead) continue; const [a, b] = o.k === 'ring' ? [o, q] : [q, o]; if (a.k !== 'ring') continue;
    if (b.k === 'trap' && inEl(b.x, b.y, a, 1.25)) { b.dmg *= 1.5; b.arm = 0; b.now = 1; mixed(s, 'boom', b.x, b.y, o.tm); }
    if (b.k === 'wall' && !b.fire && b.pts.some(p => inEl(p[0], p[1], a, 1.3)) || b.k === 'wall' && !b.fire && inEl(b.x, b.y, a, 1.3)) { b.fire = 99; mixed(s, 'firewall', b.x, b.y, o.tm); }
    if (b.k === 'vortex' && !b.fire && hyp(b.x - a.x, b.y - a.y) < b.r * .8 + a.r * .5) { b.fire = 1; b.dps += a.dps * .8; mixed(s, 'storm', b.x, b.y, o.tm); } }
}
export function hitWall(s, w, d) { if (w.dead) return; w.hp -= d; w.hitT = s.t; if (w.hp <= 0) { w.dead = 1; ev(s, 'wallbreak', { d: w }); if (w.lv >= 5) for (let i = 0; i < w.pts.length; i++) blast(s, w.pts[i][0], w.pts[i][1], 70, 34 * w.pw, 'pierce', { tm: w.tm, b: {}, x: w.pts[i][0], id: -1 }, { fig: 'wall', kb: 140 }); } }
function stepDraws(s, dt) {
  for (const o of s.dr) {
    o.t += dt; const src = o.src || (o.src = { tm: o.tm, b: {}, x: o.x, id: -o.id, k: o.k, dead: false });
    if (o.k === 'wall') { if (o.t > o.dur && !o.dead) { o.dead = 1; ev(s, 'wallend', { d: o }); } if (s.wx.k === 'ember') o.hp -= o.mhp * .025 * dt; if (o.hp <= 0) hitWall(s, o, 0); }
    else if (o.k === 'ring') { o.tk = (o.tk || 0) - dt; if (o.tk <= 0) { o.tk = .25; for (const u of [...s.units]) if (u.tm !== o.tm && !u.hid && (u.b.fix ? gap(o.x, o.y, u) < o.r : inEl(u.x, u.y, o, 1.12))) { hurt(s, u, o.dps * .25 * (u.b.fix ? .4 : 1), 'fire', src, { dot: 1, fig: 'ring' }); if (!u.dead && o.lv >= 5) { ignite(u, o.dps * .4, 3); u.sprd = s.t + 3; } else if (!u.dead) ignite(u, o.dps * .25, 1.2); } } if (o.t > o.dur) o.dead = 1; }
    else if (o.k === 'bolt') { while (o.i < o.v.length && o.t > .1 + o.i * .09) { const [x, y] = o.v[o.i++]; let r = 47, m = 1; const w = s.puds.find(p => hyp(p.x - x, p.y - y) < p.r + 34); if (w) { r = 84; m = 1.35; if (!o.wet) { o.wet = 1; mixed(s, 'wet', x, y, o.tm); } } ev(s, 'zap', { x, y, r, wet: !!w, tm: o.tm }); let far = null, fd = 200; for (const u of [...s.units]) if (u.tm !== o.tm && !u.dead && !u.hid) { const d = gap(x, y, u); if (d < r) { const H = o.hits ||= {}, n = H[u.id] = (H[u.id] || 0) + 1, q = n === 1 ? 1 : n === 2 ? .4 : .15; hurt(s, u, 31 * q * o.pw * m, 'magic', src, { x, fig: 'bolt', ...(n === 1 && { stun: o.lv >= 3 ? 1.2 : .65 }) }); } else if (d < fd) { fd = d; far = u; } } if (o.lv >= 5 && far) { ev(s, 'arc', { x, y, x2: far.x, y2: far.y, h: far.b.h }); hurt(s, far, 26 * o.pw, 'magic', src, { x, fig: 'bolt', stun: .5 }); } } if (o.i >= o.v.length && o.t > o.dur) o.dead = 1; }
    else if (o.k === 'charge') { if (o.t > o.dur) o.dead = 1; }
    else if (o.k === 'banner') { o.tk = (o.tk || 0) - dt; if (o.tk <= 0) { o.tk = .5; for (const u of s.units) if (u.tm === o.tm && !u.b.fix && hyp(u.x - o.x, u.y - o.y) < o.r) { u.gd = s.t + .7; u.flee = 0; if (u.hp < u.mhp) { u.hp = Math.min(u.mhp, u.hp + u.mhp * o.heal * .005); if (s.R() < .3) ev(s, 'heal', { x: u.x, y: u.y, h: u.b.h, q: 1 }); } } } if (o.t > o.dur) { o.dead = 1; ev(s, 'bannerend', { d: o }); } }
    else if (o.k === 'vortex') { for (const u of s.units) if (u.tm !== o.tm && !u.b.fix && !u.boss) { const dx = o.x - u.x, dy = o.y - u.y, d = hyp(dx, dy); if (d < o.r) { const p = Math.min(d, o.pull * dt * (1.15 - .4 * d / o.r) / (1 + Math.max(0, (u.b.pop || 1) - 2) * .25)); u.x += dx / (d || 1) * p - dy / (d || 1) * p * .5; u.y = clamp(u.y + dy / (d || 1) * p + dx / (d || 1) * p * .5, 6, D - 6); u.vort = s.t + .15; } } o.tk = (o.tk || 0) - dt; if (o.tk <= 0) { o.tk = .3; for (const u of [...s.units]) if (u.tm !== o.tm && !u.b.fix && hyp(u.x - o.x, u.y - o.y) < o.r) hurt(s, u, o.dps * .3, 'magic', src, { dot: 1, fig: 'vortex' }); for (const p of s.puds) if (!p.gone && hyp(p.x - o.x, p.y - o.y) < o.r * .8) { gainInk(s, s.T[o.tm], p.a, p.x, p.y); p.gone = 1; if (!o.suck) { o.suck = 1; mixed(s, 'suck', p.x, p.y, o.tm); } } } if (o.t > o.dur) { o.dead = 1; if (o.lv >= 5) blast(s, o.x, o.y, 95, 85 * o.pw, 'magic', src, { fig: 'vortex', kb: 200 }); else ev(s, 'vortexend', { d: o }); } }
    else if (o.k === 'trap') { if (o.t > o.dur) o.dead = 1; else if (o.now || o.t > o.arm && s.units.some(u => u.tm !== o.tm && !u.b.fix && !u.hid && !(u.z > 20) && hyp(u.x - o.x, u.y - o.y) < o.sz * .45 + 20 + u.b.r * .5)) { blast(s, o.x, o.y, o.r, o.dmg, 'blunt', src, { fig: 'trap', kb: 210, look: 'ink', stun: .5 }); o.now = 0; if (--o.uses <= 0) o.dead = 1; else { o.arm = o.t + 1.2; } } }
  }
  for (let i = s.dr.length - 1; i >= 0; i--) if (s.dr[i].dead) s.dr.splice(i, 1);
}
// красный карандаш: рисунок врага появляется постепенно, его можно перечеркнуть
export function redDraw(s, k, geo, pts, dur, o = {}) { const r = { id: s.nid++, k, geo, pts, len: plen(pts), t: 0, dur, ...o }; s.red.push(r); ev(s, 'red', { r }); return r; }
export function redPart(r) { const L = r.len * clamp(r.t / r.dur), o = [r.pts[0]]; let l = 0; for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], d = hyp(b[0] - a[0], b[1] - a[1]); if (l + d > L) { const t = (L - l) / (d || 1); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); break; } o.push(b); l += d; } return o; }
export function crossRed(s, id) { const i = s.red.findIndex(r => r.id === id); if (i < 0) return false; const r = s.red[i]; s.red.splice(i, 1); s.sta.cross++; s.mom = clamp(s.mom + 6, -100, 100); gainInk(s, s.T[0], 9, r.pts[0][0], r.pts[0][1]); const h = r.by && s.by.get(r.by); if (h && !h.dead) { if (h.boss) { hurt(s, h, h.mhp * .035, 'magic', { tm: 0, b: {}, x: r.pts[0][0], id: -1 }, { fig: 'cross', big: 1 }); h.open = Math.max(h.open, 1.6); } else h.stun = 1.8; } ev(s, 'crossed', { r }); return true; }
export function strokeCross(s, pts) { let n = 0; for (const r of [...s.red]) if (linesCross(pts, redPart(r))) if (crossRed(s, r.id)) n++; return n; }
function stepRed(s, dt) {
  for (let i = s.red.length - 1; i >= 0; i--) { const r = s.red[i]; r.t += dt; if (r.t < r.dur) continue; s.red.splice(i, 1);
    if (r.k === 'unit') { const u = spawn(s, 1, r.unit, r.x, r.y); u.rise = .5; ev(s, 'redunit', { x: r.x, y: r.y }); } else cast(s, 1, r.k, r.geo, r.len, true); }
  const T = s.T[1], dr = T.p.draw; if (!dr?.length) return; T.dt -= dt; if (T.dt > 0) return; const ch = s.units.filter(u => u.tm === 1 && u.k === 'chief' && u.stun <= 0); if (!ch.length) { T.dt = 3; return; }
  T.dt = rnd(s, 15, 22) / (T.p.drawK || 1) / Math.sqrt(ch.length); const c = ch[Math.floor(s.R() * ch.length)], me = army(s, 0); if (!me.length) return; const fx = me.reduce((a, u) => Math.max(a, u.x), 0), k = dr[Math.floor(s.R() * dr.length)];
  if (fx < s.L * .12) return; ev(s, 'chiefdraw', { u: c.id });
  if (k === 'wall') { const x = clamp(fx + rnd(s, 60, 110), 200, s.L - 220), y0 = rnd(s, 5, 60), y1 = rnd(s, D - 70, D - 5), n = 8, p = []; for (let i = 0; i <= n; i++) p.push([x + rnd(s, -9, 9), y0 + (y1 - y0) * i / n]); redDraw(s, 'wall', { pts: [p[0], p[4], p[8]] }, p, 2.1, { by: c.id }); }
  else { let b = null, bn = 0; for (const u of me) { let n = 0; for (const v of me) if (hyp(u.x - v.x, u.y - v.y) < 75) n++; if (n > bn) { bn = n; b = u; } } const r = rnd(s, 55, 75), p = []; for (let i = 0; i <= 26; i++) { const a = -1.5 + i / 26 * 6.283; p.push([b.x + 20 + Math.cos(a) * r, clamp(b.y + Math.sin(a) * r, 0, D)]); } redDraw(s, 'ring', { x: b.x + 20, y: b.y, rx: r, ry: r }, p, 2.3, { by: c.id }); }
}
export function gainInk(s, T, a, x, y) { a *= s.inkK || 1; T.ink = Math.min(maxInk(s, T), T.ink + a); if (T.i === 0) ev(s, 'ink', { x, y, n: a }); }

/* ---------- снаряды ---------- */
function shoot(s, u, t, mul = 1, o = {}) {
  const b = u.b, k = b.proj, sp = { arrow: 560, bomb: 300, orb: 330, blot: 400 }[k] || 500, z0 = b.h * .68, tz = t.b.fix ? t.b.h * .35 : t.b.h * .5, d = hyp(t.x - u.x, t.y - u.y), T = Math.max(.16, d / sp), G = k === 'arrow' ? 640 : k === 'bomb' ? 900 : 260;
  const lead = k === 'arrow' ? .5 : .75, err = o.acc ?? (k === 'arrow' ? 16 : 12), tx = t.x + (t.vx || 0) * T * lead + rnd(s, -err, err), ty = t.y + (t.vy || 0) * T * lead + rnd(s, -err, err) * .6;
  s.proj.push({ id: s.nid++, k, tm: u.tm, x: u.x + u.d * 16, y: u.y, z: z0, vx: (tx - u.x - u.d * 16) / T, vy: (ty - u.y) / T, vz: (tz - z0 + .5 * G * T * T) / T, g: G, t: 0, T, dmg: b.dmg * mul * (o.dk || 1), type: b.type, src: u, aoe: b.aoe || 0, ap: b.ap, tg: t.id, set: b.set, chain: u.k === 'mage' && b.f1 === 0 ? 2 : 0, ice: o.ice, big: o.big, crit: o.crit, clu: o.clu });
  ev(s, 'shoot', { k, x: u.x + u.d * 16, y: u.y, z: z0, tm: u.tm, set: b.set });
}
// выстрел ведомого: ax, ay — направление (вверх минус), pw 0..1. Возвращает параметры полёта, их же рисует подсказка дуги
export function aimShot(s, u, ax, ay, pw) {
  const k = u.b.proj || 'arrow', v = (k === 'bomb' ? 260 : 330) + (k === 'bomb' ? 360 : 470) * pw, l = hyp(ax, ay) || 1, dx = Math.sign(ax) * Math.max(.25, Math.abs(ax) / l), up = clamp(-ay / l, -.35, .95), G = k === 'arrow' ? 640 : k === 'bomb' ? 900 : 420, z0 = u.b.h * .68, p = { k, x: u.x + Math.sign(dx) * 16, y: u.y, z: z0, vx: v * dx, vy: 0, vz: v * up, g: G }; let best = null, bs = 1e9;
  for (const e of s.units) if (e.tm !== u.tm && !e.dead && !e.hid && Math.sign(e.x - u.x) === Math.sign(dx)) { const t = (e.x + (e.vx || 0) * .3 - p.x) / p.vx; if (t < 0 || t > 3) continue; const z = p.z + p.vz * t - .5 * G * t * t, h = e.b.h; if (z < -14 || z > h * 1.05) continue; const q = Math.abs(e.y - u.y) * .5 + Math.abs(z - h * .6) * .5 + t * 20; if (q < bs) { bs = q; best = { e, t, z, head: z > h * .7 }; } }
  if (best) { p.vy = (best.e.y - u.y) / Math.max(.05, best.t); p.hit = best; } return p;
}
function stepProj(s, dt) {
  const wind = s.wx.k === 'snow' && s.wx.on > 0 ? s.wx.dir * 210 : 0;
  for (let i = s.proj.length - 1; i >= 0; i--) {
    const p = s.proj[i], ox = p.x, oy = p.y; p.t += dt; if (wind && p.k === 'arrow') p.vx += wind * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt; let done = p.t > 4 || p.x < -40 || p.x > s.L + 40;
    if (!done && p.z < 64 && p.t > .04) for (const w of s.dr) if (w.k === 'wall' && w.tm !== p.tm && !w.dead) for (let q = 1; q < w.pts.length; q++) if (cross([ox, oy], [p.x, p.y], w.pts[q - 1], w.pts[q])) { done = true; ev(s, 'plink', { x: p.x, y: p.y, z: p.z, k: p.k }); if (p.aoe) boom(s, p); else hitWall(s, w, p.dmg * .3); break; }
    if (!done && !p.aoe && p.z < 200) { for (const v of s.units) { if (v.tm === p.tm || v.dead || v.hid || v.b.fix && v.k !== 'cart' && v.k !== 'statue' && v.k !== 'gate') continue; const wide = v.k === 'gate' || v.k === 'statue' || v.boss; if (Math.abs(v.x - p.x) > v.b.r + Math.abs(p.vx) * dt + 3 || Math.abs(v.y - p.y) > (v.k === 'gate' ? 999 : wide ? v.b.r + 30 : 17) || p.z > v.b.h * 1.04 + (v.z || 0) || p.z < (v.z || 0) - 6 || p.hitId === v.id) continue;
        if (v.k === 'shield' && (v.b.f1 === 0 && s.R() < .5 || v.brace > 0) && Math.sign(p.x - v.x || -p.vx) === v.d && p.k === 'arrow') { reflect(s, p, v); break; }
        const head = p.hero && p.z - (v.z || 0) > v.b.h * .7 && !v.b.fix && !v.boss, back = { back: 0 }; let m = (head ? (s.cfg.type === 'duel' ? 1.8 : 1.4) : 1) * (v.boss ? Math.max(.5, farK(s, p, v.x, v.tm)) : farK(s, p, v.x, v.tm)); if (p.src.k === 'archer' && p.src.b.f2 === 1 && v.hp >= v.mhp * .98) m *= 2; if (head && p.src.id === s.hero) { s.sta.heads++; ev(s, 'head', { x: v.x, y: v.y, h: v.b.h }); }
        hurt(s, v, p.dmg * m, p.type, p.src, { x: p.x - Math.sign(p.vx) * 30, ap: p.ap, hr: p.hero && s.cfg.type !== 'duel', p: back, crit: head || p.crit, kb: p.hero ? 60 : 0 }); if (back.back) { reflect(s, p, v); break; } if (p.ice && !v.boss) v.stun = Math.max(v.stun, 1.3); if (p.chain) arcs(s, p, v); done = true; break; } }
    if (!done && p.z <= 4) { done = true; if (p.aoe) boom(s, p); else ev(s, 'stick', { x: p.x, y: p.y, k: p.k, vx: p.vx }); } else if (!done && p.aoe && p.k !== 'bomb') { for (const v of s.units) if (v.tm !== p.tm && !v.dead && !v.hid && gap(p.x, p.y, v) < 6 && p.z < v.b.h) { boom(s, p, v); done = true; break; } }
    if (done) { s.proj[i] = s.proj[s.proj.length - 1]; s.proj.pop(); }
  }
}
function reflect(s, p, v) { p.tm = v.tm; p.src = v; p.vx = -p.vx * 1.1; p.vy = rnd(s, -30, 30); p.vz = 90; p.t = 0; p.dmg *= v.id === s.hero ? 2.2 : 1; p.hitId = v.id; p.hero = v.id === s.hero ? 1 : 0; ev(s, 'reflect', { x: p.x, y: p.y, z: p.z, hero: p.hero }); }
function arcs(s, p, v) { let a = v; for (let q = 0; q < p.chain; q++) { let b = null, bd = 150; for (const u of s.units) if (u.tm !== p.tm && u !== a && u !== v && !u.dead && !u.b.fix) { const d = hyp(u.x - a.x, u.y - a.y); if (d < bd) { bd = d; b = u; } } if (!b) break; ev(s, 'arc', { x: a.x, y: a.y, x2: b.x, y2: b.y, h: b.b.h }); hurt(s, b, p.dmg * .6, 'magic', p.src, { x: a.x }); a = b; } }
function boom(s, p, v) { const b = p.src.b; blast(s, p.x, p.y, p.aoe * (p.big ? 1.9 : 1), p.dmg * farK(s, p, p.x, 1 - p.tm), p.type, p.src, { tm: p.tm, look: p.k === 'bomb' ? 'bomb' : p.k, kb: p.k === 'bomb' ? 130 : 30, stun: p.ice ? 1.3 : 0, crit: p.crit }); if (p.k === 'orb') for (const u of s.units) if (u.tm !== p.tm && gap(p.x, p.y, u) < p.aoe && !u.boss) u.slow = Math.max(u.slow, 1.6); if (p.chain && v) arcs(s, p, v);
  if (p.src.k === 'bomber' && b.f1 === 1 && !p.clu) for (let i = 0; i < 3; i++) { const a = rnd(s, 0, 6.28), d = rnd(s, 45, 85); s.proj.push({ id: s.nid++, k: 'bomb', tm: p.tm, x: p.x, y: p.y, z: 10, vx: Math.cos(a) * d / .5, vy: Math.sin(a) * d / .5 * .7, vz: 225, g: 900, t: 0, T: .5, dmg: p.dmg * .38, type: 'blunt', src: p.src, aoe: 42, clu: 1, set: p.set, mini: 1 }); } }

/* ---------- бойцы ---------- */
const seen = (s, u, v) => !(s.night && v.tm === 1 && u.b.proj && !v.lit);
function pick(s, u, aggro, minX, maxX) {
  let best = null, bs = 1e9; const b = u.b, back = u.k === 'pin' || u.k === 'clip';
  for (const v of s.units) { if (v.tm === u.tm || v.dead || v.hid || v.x < minX || v.x > maxX) continue; const g = gap(u.x, u.y, v); if (g > aggro || !seen(s, u, v)) continue; let q = g + Math.abs(v.y - u.y) * .35; if (v.b.fix) q += v.k === 'gate' ? 30 : 140; if (v.id === u.tg) q -= 45; if (back && v.b.proj) q -= 260; if (u.k === 'bomber' && v.k === 'shield') q -= 60; if (v.k === 'shield' && b.type === 'pierce' && !b.ap) q += 70; if (v.k === 'miner') q += 40; if (v.k === 'doodle') q += 50; if (q < bs) { bs = q; best = v; } }
  return best;
}
export const speed = (s, u) => { let k = 1; if (u.slow > 0) k *= .55; if (u.rage > 0) k *= 1.55; if (s.wx.k === 'snow' && s.wx.on > 0 && !(u.gd > s.t)) k *= .88; for (const z of s.zones) if (z.k === 'bog' && ((u.x - z.x) / z.rx) ** 2 + ((u.y - z.y) / z.ry) ** 2 < 1) { k *= .55; break; } if (u.vort > s.t) k *= .25; return u.b.sp * k; };
function go(s, u, tx, ty, dt, k = 1) {                   // шаг к точке с обходом стен
  if (u.root > 0) { u.vx = u.vy = 0; return true; } if (u.way) { u.way.t -= dt; if (u.way.t <= 0 || hyp(u.way.x - u.x, u.way.y - u.y) < 12) u.way = null; else { tx = u.way.x; ty = u.way.y; } }
  const dx = tx - u.x, dy = clamp(ty, 8, D - 8) - u.y, d = hyp(dx, dy), v = speed(s, u) * k; if (d < 4) { u.vx = u.vy = 0; return true; } const st = Math.min(d, v * dt), nx = u.x + dx / d * st, ny = u.y + dy / d * st; u.vx = dx / d * v; u.vy = dy / d * v; if (Math.abs(dx) > 3) u.d = dx > 0 ? 1 : -1;
  const w = blocked(s, u, nx, ny); if (w) { u.vx = u.vy = 0; if (w.k === 'wall') detour(s, u, w, tx, ty); return false; } u.x = nx; u.y = ny; u.mv = v / u.b.sp; u.mvd = (u.mvd || 0) + st; return false;
}
export function blocked(s, u, nx, ny) {
  for (const w of s.dr) if (w.k === 'wall' && w.tm !== u.tm && !w.dead) { const fx = nx + Math.sign(nx - u.x) * u.b.r * .9; for (let i = 1; i < w.pts.length; i++) if (cross([u.x, u.y], [fx, ny], w.pts[i - 1], w.pts[i]) || segD(nx, ny, ...w.pts[i - 1], ...w.pts[i]) < u.b.r * .75 && segD(u.x, u.y, ...w.pts[i - 1], ...w.pts[i]) >= segD(nx, ny, ...w.pts[i - 1], ...w.pts[i])) return w; }
  for (const z of s.zones) if (z.k === 'cut' && z.on && Math.abs(nx - z.x) < z.w + u.b.r * .5 && Math.abs(u.x - z.x) >= z.w) return z;
  for (const v of s.units) if (v.k === 'gate' && v.tm !== u.tm && Math.abs(nx - v.x) < v.b.r + u.b.r && Math.abs(nx - v.x) < Math.abs(u.x - v.x)) return v; return null;
}
function detour(s, u, w, tx, ty) {
  if (u.wall === w.id && s.t < u.wallT) return; let best = null, bd = 210; const direct = hyp(tx - u.x, ty - u.y); for (const [e, o] of [[w.pts[0], w.pts[1]], [w.pts[w.pts.length - 1], w.pts[w.pts.length - 2]]]) { const l = hyp(e[0] - o[0], e[1] - o[1]) || 1, x = e[0] + (e[0] - o[0]) / l * (u.b.r + 14), y = e[1] + (e[1] - o[1]) / l * (u.b.r + 14); if (y < u.b.r * .6 || y > D - u.b.r * .6) continue; const c = hyp(x - u.x, y - u.y) + hyp(tx - x, ty - y) - direct; if (c < bd) { bd = c; best = { x, y, t: 2.2 }; } }
  if (best && u.k !== 'giant') u.way = best; else { u.wall = w.id; u.wallT = s.t + 3; }
}
const swing = (s, u) => { let k = 1; if (u.k === 'berserk') k += (1 - u.hp / u.mhp) * (u.b.f1 === 1 ? 1.5 : .75); if (u.rage > 0) k *= 1.25; if (u.slow > 0) k *= .75; return k; };
function start(s, u, k, t, o = {}) { u.act = { k, t: 0, w: o.w ?? u.b.wind, p: o.p ?? Math.max(u.b.wind + .18, u.b.per * .8), hit: false, tg: t?.id || 0, n: o.n || 0, ...o }; u.an = k === 'spec' ? 'spec' : 'atk'; u.at = 0; u.vx = u.vy = 0; if (t && !u.b.aoeSelf) u.d = Math.sign(t.x - u.x) || u.d; ev(s, 'wind', { u: u.id, k: u.k, spec: k === 'spec' }); }
const dmgOf = (s, u) => { let k = u.dk; if (u.rage > 0) k *= 1 + (u.rk || .3); if (u.k === 'sword' && u.b.f2 === 1) { let n = 0; for (const v of s.units) if (v.tm === u.tm && v.k === 'sword' && v !== u && hyp(v.x - u.x, v.y - u.y) < 85) n++; k *= 1 + Math.min(5, n) * .09; } if (u.grd) k *= 2; return u.b.dmg * k; };
function strike(s, u, mul = 1, o = {}) {
  const b = u.b, t = s.by.get(u.act?.tg || u.tg); u.n++;
  if (u.act?.wall) { const w = s.dr.find(d => d.id === u.act.wall); if (w) { hitWall(s, w, dmgOf(s, u) * (b.build || 1) * (b.type === 'blunt' ? 1.3 : 1) * (u.k === 'rubber' ? 6 : 1)); ev(s, 'thud', { x: u.x + u.d * 20, y: u.y }); if (!b.proj) { hurt(s, u, w.th, 'pierce', { tm: w.tm, b: {}, x: u.x + u.d * 20, id: -2 }, { fig: 'wall', ret: 1 }); if (w.fire && !u.dead) ignite(u, 13 * w.pw, 2); } } return; }
  if (u.k === 'priest') { heal(s, u, mul); return; }
  if (u.k === 'wail') { ev(s, 'scream', { x: u.x, y: u.y, r: b.aoe + 60 }); for (const v of s.units) if (v.tm !== u.tm && !v.b.fix && hyp(v.x - u.x, v.y - u.y) < b.aoe + 60 && !(v.gd > s.t) && v.id !== s.hero) { v.flee = 1.8; hurt(s, v, dmgOf(s, u), 'magic', u, {}); } return; }
  if (!t || t.dead) return;
  if (b.proj) { shoot(s, u, t, mul * dmgOf(s, u) / b.dmg, { ice: u.k === 'mage' && b.f1 === 1 && u.n % 3 === 0 }); return; }
  if (u.k === 'pin') { u.jump = { x0: u.x, y0: u.y, x1: t.x - u.d * 16, y1: t.y, t: 0, T: clamp(hyp(t.x - u.x, t.y - u.y) / 420, .22, .5), tg: t.id }; return; }
  if (b.aoe) { const x = u.x + u.d * b.range * .7; blast(s, x, u.y, b.aoe, dmgOf(s, u) * mul, b.type, u, { kb: 120, look: 'stomp', ...o }); return; }
  if (gap(u.x, u.y, t) > b.range * 1.45 + 8) return; let m = mul, crit = 0; if (u.k === 'sword' && b.f2 === 0 && t.hp < t.mhp * .34) { m *= 2; crit = 1; } const f = u.rush?.kb && !t.b.fix && !t.boss && u.rush.hit !== t.id; if (f) u.rush.hit = t.id;   // пятый уровень «Прорыва»: бегущий сбивает с ног
  hurt(s, t, dmgOf(s, u) * m, b.type, u, { crit, ...(f && { kb: 170, stun: .6 }), ...o });
  if (u.k === 'clip' && !t.b.fix && !t.boss && t.b.pop < 4 && u.sk2 !== t.id) { u.sk2 = t.id; t.root = Math.max(t.root, 1); t.kx = -u.d * 260; ev(s, 'grab', { x: t.x, y: t.y }); }
}
function heal(s, u, mul = 1) {
  const L = s.units.filter(v => v.tm === u.tm && !v.b.fix && !v.boss && v.hp < v.mhp && hyp(v.x - u.x, v.y - u.y) < u.b.range).sort((a, b) => a.hp / a.mhp - b.hp / b.mhp).slice(0, u.b.f1 === 0 ? 3 : 1);
  for (const v of L) { const a = u.b.heal * mul * (u.b.f1 === 0 ? .62 : 1), over = v.hp + a - v.mhp; v.hp = Math.min(v.mhp, v.hp + a); if (over > 0 && u.b.f1 === 1) v.bless = Math.min(v.mhp * .35, v.bless + over); ev(s, 'heal', { x: v.x, y: v.y, h: v.b.h, n: a, fx: u.x, fy: u.y }); s.T[u.tm].healed = (s.T[u.tm].healed || 0) + a; if (u.b.f2 === 1) for (const e of [...s.units]) if (e.tm !== u.tm && !e.b.fix && hyp(e.x - v.x, e.y - v.y) < 75) hurt(s, e, a * .7, 'magic', u, { x: v.x }); }
}
function special(s, u, t) {                               // приёмы; одинаковые для ИИ и ведомого
  const b = u.b, T = s.T[u.tm]; u.sk = b.skd * (u.id === s.hero ? .8 : 1); ev(s, 'special', { u: u.id, k: u.k, x: u.x, y: u.y, d: u.d, tm: u.tm });
  if (u.k === 'sword') { u.dash = { t: .24, vx: u.d * 620, vy: t ? clamp((t.y - u.y) / .24, -260, 260) : 0, hit: {} }; }
  else if (u.k === 'archer') { const n = b.f2 === 0 ? 7 : 3; for (let i = 0; i < n; i++) if (t && !t.dead) shoot(s, u, t, .85 * dmgOf(s, u) / b.dmg, { acc: 14 + n * 6 }); else shoot(s, u, { x: u.x + u.d * 260, y: u.y, b: { h: 60 } }, .85, { acc: 40 }); }
  else if (u.k === 'shield') { if (b.f2 === 1) { u.dash = { t: .34, vx: u.d * 480, vy: 0, hit: {}, ram: 1 }; } u.brace = 4; }
  else if (u.k === 'bomber') { const q = t && !t.dead ? t : { x: u.x + u.d * 200, y: u.y, b: { h: 0 } }; shoot(s, u, q, 1.7 * dmgOf(s, u) / b.dmg, { big: 1 }); }
  else if (u.k === 'berserk') { u.spin = b.f2 === 1 ? 2.2 : 1.1; u.spT = 0; }
  else if (u.k === 'mage') { if (b.f2 === 1 && t && !t.dead) { s.zones.push({ k: 'seal', x: t.x + (t.vx || 0) * .6, y: t.y, r: 95, t: 1.1, dmg: b.dmg * 2.6, src: u, tm: u.tm }); } let n = b.f2 === 0 ? 4 : 2; for (const p of s.puds) if (n > 0 && !p.gone && hyp(p.x - u.x, p.y - u.y) < 300) { p.gone = 1; for (let i = 0; i < (b.f2 === 0 ? 2 : 1); i++) { const q = spawn(s, u.tm, 'doodle', p.x + i * 14, clamp(p.y + i * 12, 8, D - 8)); q.rise = .4; q.hp = q.mhp *= b.hp / 110; q.b = { ...q.b, dmg: q.b.dmg * b.dmg / 41 }; } n--; } if (n > 1 && b.f2 !== 1) for (const v of s.units) if (v.tm !== u.tm && !v.b.fix && !v.boss && hyp(v.x - u.x, v.y - u.y) < 210) v.slow = Math.max(v.slow, 3); }
  else if (u.k === 'priest') { const L = s.units.filter(v => v.tm === u.tm && !v.b.fix && hyp(v.x - u.x, v.y - u.y) < 190).sort((a, c) => (c.x - a.x) * dirOf(u.tm)).slice(0, 5); for (const v of L) { v.bless = Math.max(v.bless, 42 * lvMul(b.lv)); ev(s, 'bless', { x: v.x, y: v.y, h: v.b.h, on: 1 }); } }
  else if (u.k === 'giant') { if (b.f2 === 1 && t && gap(u.x, u.y, t) > 90) { const keep = b.proj; s.proj.push({ id: s.nid++, k: 'rock', tm: u.tm, x: u.x + u.d * 30, y: u.y, z: 120, vx: (t.x - u.x) / .8, vy: (t.y - u.y) / .8, vz: 210, g: 850, t: 0, T: .8, dmg: b.dmg * 1.5, type: 'blunt', src: u, aoe: 70 }); } else blast(s, u.x + u.d * 20, u.y, b.f2 === 0 ? 180 : 115, b.dmg * 1.1, 'blunt', u, { stun: 1.1, kb: 150, look: 'quake' }); if (b.f2 === 0) for (const v of s.units) if (v.tm !== u.tm && hyp(v.x - u.x, v.y - u.y) < 180) v.slow = Math.max(v.slow, 3); }
  else if (u.k === 'miner') u.rage = 6; else if (u.k === 'scribe') { for (const p of s.puds) if (!p.gone && hyp(p.x - u.x, p.y - u.y) < 230) { gainInk(s, T, p.a, p.x, p.y); p.gone = 1; } }
}
const wantSpec = (s, u, t, g) => { switch (u.k) { case 'sword': return g > 50 && g < 135 && t.k !== 'gate'; case 'archer': return g < u.b.range; case 'shield': return g < 90; case 'bomber': return g < 230 && (t.b.fix || s.units.filter(v => v.tm !== u.tm && hyp(v.x - t.x, v.y - t.y) < 90).length > 2); case 'berserk': return s.units.filter(v => v.tm !== u.tm && gap(u.x, u.y, v) < 55).length > 1; case 'mage': return u.b.f2 === 1 || s.puds.filter(p => hyp(p.x - u.x, p.y - u.y) < 280).length > 1; case 'priest': return true; case 'giant': return u.b.f2 === 1 && g > 90 && g < 300 || s.units.filter(v => v.tm !== u.tm && !v.b.fix && gap(u.x, u.y, v) < 85).length > 1; } return false; };

function status(s, u, dt) {
  for (const k of ['stun', 'slow', 'rage', 'root', 'flee', 'open', 'brace', 'inv', 'rise']) if (u[k] > 0) u[k] -= dt; if (u.cd > 0) u.cd -= dt; if (u.sk > 0 && u.sk < 1e8) u.sk -= dt;
  if (u.burn > 0) { u.burn -= dt; u.bt = (u.bt || 0) - dt; if (u.bt <= 0) { u.bt = .5; hurt(s, u, u.bdps * .5, 'fire', { tm: 1 - u.tm, b: {}, x: u.x, id: -3 }, { dot: 1 }); if (u.dead) return; if (u.sprd > s.t) for (const v of s.units) if (v.tm === u.tm && v !== u && v.burn <= 0 && hyp(v.x - u.x, v.y - u.y) < 45) ignite(v, u.bdps, 2.5); } }
  if (u.life && (u.life -= dt) <= 0) { kill(s, u, null, { force: 1 }); return; }
  if (u.kx) { const m = u.kx * dt * 6; u.x = clamp(u.x + m, 10, s.L - 10); u.kx -= m; if (Math.abs(u.kx) < 2) u.kx = 0; }
  if (u.dash) { const q = u.dash; q.t -= dt; const nx = clamp(u.x + q.vx * dt, 10, s.L - 10); if (!blocked(s, u, nx, u.y)) { u.x = nx; u.y = clamp(u.y + q.vy * dt, 8, D - 8); } else q.t = 0; for (const v of [...s.units]) if (v.tm !== u.tm && !q.hit[v.id] && gap(u.x, u.y, v) < 22) { q.hit[v.id] = 1; hurt(s, v, dmgOf(s, u) * (q.ram ? 1.4 : 1.6), q.ram ? 'blunt' : 'slash', u, { stun: q.ram ? .9 : .45, kb: q.ram ? 190 : 50, big: 1 }); if (v.dead && u.b.f1 === 0 && u.k === 'sword') u.sk = .5; } if (q.t <= 0) { u.dash = null; u.cd = .15; } }
  if (u.spin > 0) { u.spin -= dt; u.spT -= dt; if (u.spT <= 0) { u.spT = .24; for (const v of [...s.units]) if (v.tm !== u.tm && gap(u.x, u.y, v) < 62) hurt(s, v, dmgOf(s, u) * .75, 'slash', u, { kb: u.b.f2 === 1 ? -60 : 20 }); ev(s, 'spin', { x: u.x, y: u.y, tm: u.tm, set: u.b.set }); } u.act = null; u.an = 'spec'; }
  if (u.jump) { const j = u.jump; j.t += dt; const k = Math.min(1, j.t / j.T); u.x = j.x0 + (j.x1 - j.x0) * k; u.y = j.y0 + (j.y1 - j.y0) * k; u.z = Math.sin(k * Math.PI) * 74; if (k >= 1) { u.z = 0; u.jump = null; const t = s.by.get(j.tg); if (t && gap(u.x, u.y, t) < 30) hurt(s, t, dmgOf(s, u), 'pierce', u, { big: 1 }); ev(s, 'land', { x: u.x, y: u.y, k: u.k }); } }
}
function anim(u, k) { if (u.an !== k) { u.an = k; u.at = 0; } }
function act(s, u, dt) {                                   // ведёт замах; true, если занят
  const a = u.act; if (!a) return false; a.t += dt * (u.id === s.hero ? 1 : swing(s, u)); if (!a.hit && a.t >= a.w) { a.hit = true; if (a.k === 'spec') special(s, u, s.by.get(a.tg)); else if (a.hero) heroHit(s, u, a); else strike(s, u); if (u.dead) return true; } if (a.t >= a.p) { u.act = null; u.cd = Math.max(0, u.b.per * .2); return false; } return true;
}
function brain(s, u, dt) {
  const T = s.T[u.tm], b = u.b, dir = dirOf(u.tm); if (u.sleep) { anim(u, 'idle'); u.d = dir; if ((u.th -= dt) <= 0) { u.th = .4; for (const v of s.units) if (v.tm !== u.tm && Math.abs(v.x - u.x) < 330 + (b.proj ? 60 : 0) && !v.dead) { wake(s, u); u.sleep = 0; ev(s, 'alarm', { x: u.x, y: u.y, h: b.h }); break; } } return; }
  if (u.flee > 0 && !u.act) { go(s, u, T.home - dir * 40, u.y, dt, 1.35); anim(u, 'walk'); return; }
  if (u.k === 'miner' && miner(s, u, dt)) return; if (u.k === 'scribe' && scribe(s, u, dt)) return;
  const hold = T.order === 'home', def = T.order === 'def' && !u.awake, front = T.front, rush = u.rush; if (rush && (rush.t -= dt) <= 0) u.rush = null;
  if ((u.th -= dt) <= 0) { u.th = .25 + s.R() * .15; const sal = def && u.sal > s.t, reach = Math.max(b.range + 30, rush ? 95 : hold ? 430 : sal ? 480 : 330), lim = hold ? T.home + dir * 620 : front + dir * (b.proj ? Math.max(60, (u.x - front) * dir + b.range) : sal ? 520 : 200); const t = u.k === 'priest' ? null : pick(s, u, reach, dir > 0 ? -1e9 : def || hold ? lim : -1e9, dir > 0 ? def || hold ? lim : 1e9 : 1e9); u.tg = t ? t.id : 0; }
  let t = s.by.get(u.tg); if (t && (t.dead || t.hid)) t = null;
  if (u.wall && s.t < u.wallT) { const w = s.dr.find(d => d.id === u.wall); if (!w) u.wall = 0; else if (u.cd <= 0) { u.d = Math.sign(tdx(u, w)) || dir; start(s, u, 'atk', null, { wall: w.id }); u.wallT = s.t + 1.5; return; } else { anim(u, 'idle'); if (b.proj) u.wall = 0; else return; } }
  if (u.k === 'rubber' && u.cd <= 0) { let w = null, bd = 330; for (const d of s.dr) if (d.tm !== u.tm && d.k !== 'bolt' && d.k !== 'charge') { const q = d.k === 'wall' ? Math.min(...d.pts.slice(1).map((p, i) => segD(u.x, u.y, ...d.pts[i], ...p))) : hyp(d.x - u.x, d.y - u.y); if (q < bd) { bd = q; w = d; } } if (w) { if (bd < 40) { if (w.k === 'wall') start(s, u, 'atk', null, { wall: w.id }); else { start(s, u, 'atk', null, {}); w.dead = 1; ev(s, 'erased', { x: w.x, y: w.y }); } } else { go(s, u, w.x, w.y, dt); anim(u, 'walk'); } return; } }
  if (u.k === 'priest') { if (u.cd <= 0 && s.units.some(v => v.tm === u.tm && !v.b.fix && !v.boss && v.hp < v.mhp * .97 && hyp(v.x - u.x, v.y - u.y) < b.range)) { if (u.sk <= 0 && s.units.some(v => v.tm !== u.tm && Math.abs(v.x - u.x) < 330)) start(s, u, 'spec', null); else start(s, u, 'atk', null); return; } }
  else if (t) {
    const g = gap(u.x, u.y, t); if (u.cd <= 0) { if (u.sk <= 0 && !u.root && wantSpec(s, u, t, g)) { start(s, u, 'spec', t, { w: .3, p: .62 }); return; } if (g <= b.range) { start(s, u, 'atk', t); return; } }
    if (g > b.range * .92 && !((def || hold) && b.proj && g <= b.range)) { const off = b.proj || t.b.fix ? 0 : (u.slot % 5 - 2) * 8, ap = t.k === 'gate' ? t.x - Math.sign(t.x - u.x) * (t.b.r + 10) : t.x; go(s, u, ap, t.k === 'gate' || t.k === 'statue' ? u.y + (t.k === 'statue' ? clamp(t.y - u.y, -1, 1) * 20 : 0) : t.y + off, dt); anim(u, u.vx || u.vy ? 'walk' : 'idle'); return; }
    u.d = Math.sign(t.x - u.x) || u.d; if (!b.proj || g > 70 || b.range < 100) { anim(u, 'idle'); u.vx = u.vy = 0; return; } // стрелок пятится от вплотную подошедшего
    go(s, u, u.x - Math.sign(t.x - u.x) * 40, u.y, dt, .8); u.d = Math.sign(t.x - u.x); anim(u, 'walk'); return;
  }
  // место в строю
  const yy = 24 + (u.slot * 23 + (u.id % 3) * 9) % (D - 48); let x, y = yy, k = 1;
  if (rush) { x = rush.x; y = rush.y; if (hyp(x - u.x, y - u.y) < 14) u.rush = null; } else if (hold) x = T.home - dir * (70 - u.slot * 5); else if (def) x = front + dir * b.row; else { x = dir > 0 ? s.L - 140 : 140; if (s.cart && s.cart.tm !== u.tm) { x = s.cart.x; y = s.cart.y; } const lead = (u.x - T.mid) * dir; if (lead > 150 - b.row * -.6 && T.n > 3) k = .4; else if (lead < -380) k = 1.45; else y = u.y + (yy - u.y) * .5; if (s.cfg.type === 'ambush' || s.cfg.type === 'puzzle' || s.cfg.type === 'duel') { let n = null, nd = 1e9; for (const v of s.units) if (v.tm !== u.tm && !v.hid && Math.abs(v.x - u.x) < nd) { nd = Math.abs(v.x - u.x); n = v; } if (n) { x = n.x; y = n.y * .5 + yy * .5; } } }
  if (def && Math.abs(x - u.x) > 420) k = 1.45; if (rush) k = 1.35; const there = go(s, u, x, y, dt, k); u.homeG = hold && Math.abs(u.x - T.home) < 130; if (there || Math.abs(x - u.x) < 8 && Math.abs(y - u.y) < 8) { u.d = dir; anim(u, 'idle'); } else anim(u, u.vx || u.vy ? 'walk' : 'idle');
}
const tdx = (u, w) => { let b = null, bd = 1e9; for (let i = 1; i < w.pts.length; i++) { const p = w.pts[i - 1], q = w.pts[i], d = segD(u.x, u.y, ...p, ...q); if (d < bd) { bd = d; b = (p[0] + q[0]) / 2; } } return b - u.x; };
function miner(s, u, dt) {
  const T = s.T[u.tm], dir = dirOf(u.tm); u.grd = T.order === 'home' && s.units.some(v => v.tm !== u.tm && !v.b.fix && !v.dead && !v.hid && Math.abs(v.x - T.home) < 620) ? 1 : 0; if (u.grd) { u.dig = 0; return false; } const foe = s.units.some(v => v.tm !== u.tm && !v.b.fix && !v.dead && Math.abs(v.x - u.x) < 150 && Math.abs(v.y - u.y) < 120); if (u.b.fight) { const t = pick(s, u, 90, -1e9, 1e9); if (t) return false; }
  if (foe && !u.b.fight) { go(s, u, T.home - dir * 60, u.y, dt, 1.2); anim(u, 'walk'); return true; }
  if (u.load) { const x = T.home + dir * 10; go(s, u, x, D * .42 + (u.slot - 5) * 7, dt); anim(u, 'walk'); if (Math.abs(u.x - x) < 16) { let a = u.load; T.gold += a * T.eco * T.m.gold; T.mined += a; u.load = 0; ev(s, 'gold', { x: u.x, y: u.y, n: a, tm: u.tm }); } return true; }
  if (!u.mine || u.mine.tm !== u.tm && u.mine.tm !== -1) { let best = null, bs = 1e9; for (const m of s.mines) { if (m.tm !== u.tm && m.tm !== -1) continue; const c = s.units.filter(v => v.k === 'miner' && v.tm === u.tm && v.mine === m).length, q = Math.abs(m.x - T.home) * (m.big ? .12 : 1) + c * (m.big ? 60 : 120); if (m.big && s.flags[2] && s.flags[2].own !== u.tm && T.mined < 60) continue; if (q < bs) { bs = q; best = m; } } u.mine = best; if (!best) return false; }
  const m = u.mine, a = u.slot * .57, x = m.x + Math.cos(a) * 34 * (m.big ? 1.7 : 1), y = clamp(m.y + Math.sin(a) * 26 + 8, 10, D - 10); if (!u.dig && !go(s, u, x, y, dt)) { anim(u, 'walk'); if (hyp(u.x - x, u.y - y) > 7) return true; }
  u.d = Math.sign(m.x - u.x) || dir; u.dig = (u.dig || 0) + dt * (u.rage > 0 ? 2.2 : 1); anim(u, 'mine'); u.dn = (u.dn || 0) + dt; if (u.dn > .75) { u.dn = 0; ev(s, 'dig', { x: m.x, y: m.y, tm: u.tm }); } if (u.dig > 4) { u.dig = 0; u.tr = (u.tr || 0) + 1; u.load = u.b.carry * (m.big ? 2 : 1) * (u.b.f2 === 0 && u.tr % 4 === 0 ? 3 : 1); if (m.big) u.mine = null; } return true;
}
function scribe(s, u, dt) {
  const T = s.T[u.tm], dir = dirOf(u.tm); if (u.b.f2 === 1) { u.rv = (u.rv ?? 12) - dt; }
  let p = u.pud && !u.pud.gone && s.puds.includes(u.pud) ? u.pud : null; if (!p && (u.pt = (u.pt || 0) - dt) <= 0) { u.pt = .4; let bd = 900; for (const q of s.puds) { if (q.gone || q.by && q.by !== u.id && s.by.has(q.by)) continue; const d = hyp(q.x - u.x, q.y - u.y), lim = (q.x - (T.front + dir * 220)) * dir; if (lim > 0 || d > bd) continue; bd = d; p = q; } if (p) { p.by = u.id; u.pud = p; } }
  if (!p) return false; if (go(s, u, p.x - u.d * 8, p.y, dt) || hyp(u.x - p.x, u.y - p.y) < 20) { anim(u, 'mine'); p.c += dt * 1.8; if (p.c >= 1) { p.gone = 1; gainInk(s, T, p.a * (u.b.f1 === 0 ? 1.4 : 1), p.x, p.y); if (u.b.f1 === 1) s.zones.push({ k: 'slip', x: p.x, y: p.y, r: 60, t: 9, tm: u.tm }); if (u.b.f2 === 1 && u.rv <= 0 && p.k && UNITS[p.k]?.cost && p.pop < 4 && !['miner', 'scribe', 'chief'].includes(p.k)) { u.rv = 20; const q = spawn(s, u.tm, UNITS[p.k].pale || UNITS[p.k].item ? 'sword' : p.k, p.x, p.y); q.rise = .5; q.hp *= .6; } } } else anim(u, 'walk'); return true;
}

/* ---------- ведомый боец ---------- */
// во сколько раз урезан удар ведомого вне дуэли: управлять выгодно (примерно вдвое), но один боец не заменяет армию
export const LEAD = { sword: .48, shield: .46, berserk: .52, giant: .45, archer: .46, bomber: .5, mage: .47 };
// сила первого удара серии: простой тычок без ритма должен быть не хуже, чем боец сам по себе. Второй и третий чуть слабее, сумма серии прежняя
const FIRST = { sword: 1.3, shield: 1.22, berserk: 1.62, giant: 1.05 };
const comboK = (s, u, n) => { const c = [1, 1.15, 2.1]; if (s.cfg.type === 'duel') return c[n]; const f = FIRST[u.k] || 1.2; return n ? c[n] * (4.25 - f) / 3.25 : f; };
const leadK = (s, u) => s.cfg.type === 'duel' ? 1 : LEAD[u.k] || .6;
// выстрел ведомого дальше его дальности слабеет, а обстрелянные издалека бегут на стрелка
function farK(s, p, x, tm) {
  if (!p.hero || !p.rg) return 1; const far = Math.abs(x - p.x0) - p.rg * 1.15; if (far <= 0) return 1;
  if (s.T[tm].order !== 'att') for (const q of s.units) if (q.tm === tm && !q.b.fix && !q.boss && q.k !== 'miner' && !q.sleep && Math.abs(q.x - x) < 200) q.rush = { x: p.src.x, y: q.y, t: 4 };
  return Math.max(.15, 1 - far / (p.rg * .6));
}
export const heroMul = (s, u) => (1.35 + (s.T[u.tm].p.leadLv || 0) * .05) * s.T[u.tm].m.lead;
function heroHit(s, u, a) {
  const big = u.k === 'giant' && s.cfg.type !== 'duel';                         // ведомый гигант бьёт толпу, поэтому слабее по каждому; в дуэли правило не действует
  const m = heroMul(s, u) * leadK(s, u) * comboK(s, u, a.n) * (u.pw > s.t ? 1.5 : 1), fin = a.n === 2; if (u.k === 'priest') { heal(s, u, m * .8); } else {
    const b = u.b; let n = 0; const reach = b.range + (fin ? 22 : 8), R = b.aoe && !b.proj ? b.aoe * 1.05 : 0; for (const v of [...s.units]) if (v.tm !== u.tm && !v.dead && !v.hid) { const g = gap(u.x + u.d * reach * .35, u.y, v), ahead = (v.x - u.x) * u.d > -14; if (ahead && g < reach * .85 + R && (n < (fin || R ? 9 : 2))) { let q = m * (big && n > 1 ? .35 : 1) * (v.boss && s.cfg.type !== 'duel' ? 1.6 : 1); if (u.k === 'sword' && b.f2 === 0 && v.hp < v.mhp * .34) q *= 2; hurt(s, v, dmgOf(s, u) * q, b.type, u, { kb: fin ? 210 : 40, stun: fin ? (big ? .3 : .55) : 0, crit: fin, big: fin }); n++; } }
    if (!n) for (const w of s.dr) if (w.k === 'wall' && w.tm !== u.tm && w.pts.some((p, i) => i && segD(u.x + u.d * 24, u.y, ...w.pts[i - 1], ...p) < 34)) { hitWall(s, w, dmgOf(s, u) * m * 1.5); ev(s, 'thud', { x: u.x + u.d * 24, y: u.y }); n++; break; }
    if (R) ev(s, 'blast', { x: u.x + u.d * b.range * .7, y: u.y, r: R, ty: 'stomp', tm: u.tm }); a.got = n; ev(s, 'swing', { x: u.x, y: u.y, d: u.d, n: a.n, h: b.h, got: n, set: b.set }); }
  if (fin) { s.sta.combo++; gainInk(s, s.T[u.tm], 3, u.x, u.y); s.mom = clamp(s.mom + 2, -100, 100); ev(s, 'finish', { x: u.x, y: u.y, d: u.d }); }
}
function heroStep(s, u, dt, h) {
  const b = u.b; u.cbT = Math.max(0, (u.cbT || 0) - dt); u.bcd = Math.max(0, (u.bcd || 0) - dt); u.guard = Math.min(100, (u.guard ?? 100) + (u.blk ? 0 : 16) * dt); if (u.stun > 0) { u.act = null; u.blk = false; anim(u, 'hit'); return; }
  if (h.blkOn && u.bcd <= 0 && !u.dash) { u.blk = true; u.blkT = s.t; u.act = null; ev(s, 'guard', { x: u.x, y: u.y }); } if (!h.blk && u.blk && s.t - u.blkT > .12) { u.blk = false; u.bcd = .22; }
  if (u.spin > 0 || u.dash) return;
  const near = pick(s, u, 150, -1e9, 1e9), aimB = !!b.proj;
  if (h.spec && u.sk <= 0 && !u.blk) { if (Math.abs(h.mx) > .2) u.d = Math.sign(h.mx); else if (near) u.d = Math.sign(near.x - u.x) || u.d; const far = pick(s, u, Math.max(170, b.range), u.d > 0 ? u.x - 5 : -1e9, u.d > 0 ? 1e9 : u.x + 5); start(s, u, 'spec', far, { w: .16, p: .4 }); u.d = h.mx && Math.abs(h.mx) > .2 ? Math.sign(h.mx) : u.d; return; }
  if (h.fire && aimB && !u.act && !u.blk) { const f = h.fire, p = aimShot(s, u, f.x, f.y, f.pw); u.d = Math.sign(f.x) || u.d; const m = heroMul(s, u) * leadK(s, u) * (.45 + .9 * f.pw) * (f.perfect ? (s.cfg.type === 'duel' ? 1.55 : 1.25) : 1) * (u.pw > s.t ? 1.5 : 1) * 1.35; s.proj.push({ ...p, x0: p.x, rg: b.range, id: s.nid++, tm: u.tm, t: 0, T: 1, dmg: dmgOf(s, u) * m, type: b.type, src: u, aoe: b.aoe || 0, ap: b.ap, set: b.set, hero: 1, crit: f.perfect, big: b.aoe && f.perfect && f.pw > .95 ? 1 : 0, chain: u.k === 'mage' && b.f1 === 0 ? 2 : 0, hit: undefined }); u.act = { k: 'atk', t: b.wind, w: b.wind, p: b.wind + b.per * (s.cfg.type === 'duel' ? .5 : .8), hit: true, hero: 1, n: 0 }; u.an = 'atk'; u.at = b.wind; if (f.perfect) { gainInk(s, s.T[u.tm], .5, u.x, u.y); s.sta.combo += .34; } ev(s, 'shoot', { k: b.proj, x: p.x, y: p.y, z: p.z, tm: u.tm, set: b.set, hero: 1, perfect: f.perfect }); return; }
  if (h.atk && !u.blk && !aimB) { const a = u.act; if (a && a.k === 'atk') { if (a.hit && a.t <= a.w + RHYTHM && !a.early) heroSwing(s, u, (a.n + 1) % 3, h, near, true); else if (!a.hit && a.t > .05) { a.early = 1; ev(s, 'early', { x: u.x, y: u.y, h: b.h }); } } else if (!a) heroSwing(s, u, u.cbT > 0 ? u.cb : 0, h, near, false); }
  if (act(s, u, dt)) { const a = u.act; if (a && !a.hit && a.lunge) { const nx = u.x + u.d * a.lunge * dt / a.w; if (!blocked(s, u, nx, u.y) && !(near && gap(u.x, u.y, near) < 14)) u.x = clamp(nx, 12, s.L - 12); if (a.ly) u.y = clamp(u.y + a.ly * dt / a.w, 8, D - 8); } return; }
  const m = hyp(h.mx, h.my); if (m > .15 && !(u.root > 0)) { const v = speed(s, u) * (u.blk ? .4 : h.aim ? .5 : 1.28) * Math.min(1, m), nx = clamp(u.x + h.mx / m * v * dt, 12, s.L - 12), ny = clamp(u.y + h.my / m * v * dt, 8, D - 8); if (Math.abs(h.mx) > .15 && !h.aim) u.d = Math.sign(h.mx); u.vx = h.mx / m * v; u.vy = h.my / m * v; if (!blocked(s, u, nx, ny)) { u.x = nx; u.y = ny; } else if (!blocked(s, u, u.x, ny)) u.y = ny; u.mvd = (u.mvd || 0) + v * dt; u.mv = v / b.sp; if (!u.blk) anim(u, 'walk'); } else { u.vx = u.vy = 0; if (!u.blk && !h.aim) anim(u, 'idle'); }
  if (h.aim) { u.d = Math.sign(h.aim.x) || u.d; anim(u, 'aim'); } if (u.blk) { anim(u, 'block'); if (near && m < .15) u.d = Math.sign(near.x - u.x) || u.d; }
}
function heroSwing(s, u, n, h, near, rhythm) { if (Math.abs(h.mx) > .3) u.d = Math.sign(h.mx); else if (near) u.d = Math.sign(near.x - u.x) || u.d; const w = u.b.wind * (n === 2 ? 1.05 : .8), g = near ? gap(u.x, u.y, near) : 99; u.cb = n; u.act = { k: 'atk', t: 0, w, p: w + RHYTHM + (n === 2 ? .2 : .06), hit: false, n, hero: 1, tg: near?.id || 0, lunge: clamp(near ? g - 8 : 20, 0, 46), ly: near ? clamp(near.y - u.y, -16, 16) : 0 }; u.an = 'atk'; u.at = 0; ev(s, 'heroswing', { n, rhythm, x: u.x, y: u.y, w }); }

/* ---------- флажки, напор, хозяйство ---------- */
function fields(s, dt) {
  s.lt = (s.lt || 0) - dt; if (s.lt <= 0) {
    s.lt = .3; for (const T of s.T) { const dir = dirOf(T.i); let f = T.home + dir * 170, n = 0, sum = 0; const own = s.flags.filter(q => q.own === T.i); if (T.rally >= 0 && s.flags[T.rally]?.own === T.i) f = s.flags[T.rally].x; else if (T.base) f = T.home + dir * 260; else for (const q of own) if ((q.x - f) * dir > 0) f = q.x; if (T.homeX) f = T.homeX; if (s.cart && s.cart.tm === T.i) f = s.cart.x + dir * 90; T.front = f; for (const u of s.units) if (u.tm === T.i && !u.b.fix && !u.boss && u.k !== 'miner' && u.k !== 'scribe' && !u.sleep) { sum += u.x; n++; } T.mid = n ? sum / n : f; T.n = n; T.flags = own.length; }
    if (s.T[0].flags > s.sta.maxFlags) s.sta.maxFlags = s.T[0].flags; for (const u of s.units) if (u.tm === 1 && s.night) u.lit = u.x < 330 || s.flags.some(f => f.own === 0 && Math.abs(f.x - u.x) < 230) || s.dr.some(d => d.k === 'ring' && hyp(d.x - u.x, d.y - u.y) < 260) || u.burn > 0 || s.units.some(v => v.tm === 0 && !v.b.proj && Math.abs(v.x - u.x) < 105 && v.k !== 'miner');
    for (const u of s.units) if (u.k === 'shield' && u.b.f2 === 0) for (const v of s.units) if (v.tm === u.tm && v !== u && (v.x - u.x) * u.d < 0 && Math.abs(v.x - u.x) < 95 && Math.abs(v.y - u.y) < 70) v.cover = s.t + .5;
  }
  for (const f of s.flags) { let a = 0, b = 0; for (const u of s.units) if (!u.b.fix && !u.sleep && u.k !== 'doodle' && u.k !== 'miner' && Math.abs(u.x - f.x) < 85) u.tm ? b++ : a++; const v = a && !b ? -Math.min(3, a) : b && !a ? Math.min(3, b) : 0; if (v) { const o = f.own; f.v = clamp(f.v + v * dt * .16, -1, 1); if (f.v <= -1 && o !== 0) capture(s, f, 0); else if (f.v >= 1 && o !== 1) capture(s, f, 1); else if (o === 0 && f.v > 0 || o === 1 && f.v < 0) { f.own = -1; ev(s, 'flaglost', { f, tm: o }); } } }
  const df = (s.T[0].flags || 0) - (s.T[1].flags || 0); if (s.brk <= 0) { s.mom += (clamp(df * 7, -35, 35) - s.mom) * .012 * dt * 3; if (s.mom >= 99.5) rout(s, 1); else if (s.mom <= -99.5) rout(s, 0); } else s.brk -= dt;
  for (let i = s.puds.length - 1; i >= 0; i--) { const p = s.puds[i]; p.t -= dt; if (p.gone || p.t <= 0) { s.puds.splice(i, 1); continue; } if ((p.ck = (p.ck || 0) - dt) <= 0) { p.ck = .3; let a = 0, b = 0; for (const u of s.units) if (!u.b.fix && u.k !== 'miner' && hyp(u.x - p.x, u.y - p.y) < 85) u.tm ? b++ : a++; if (a && !b) { p.c += .3 * .42; if (p.c >= 1) { p.gone = 1; gainInk(s, s.T[0], p.a * .85, p.x, p.y); } } else if (b && !a) { p.c -= .3 * .42; if (p.c <= -1) { p.gone = 1; s.T[1].ink += p.a; } } } }
  for (let i = s.zones.length - 1; i >= 0; i--) { const z = s.zones[i]; if (z.t < 1e8) z.t -= dt; if (z.k === 'slip') { for (const u of s.units) if (u.tm !== z.tm && !u.boss && hyp(u.x - z.x, u.y - z.y) < z.r) u.slow = Math.max(u.slow, .2); } else if (z.k === 'seal' && z.t <= 0) blast(s, z.x, z.y, z.r, z.dmg, 'magic', z.src, { tm: z.tm, stun: .8, look: 'seal' }); else if (z.k === 'mark' && z.t <= 0) { if (!z.src.dead) markHit(s, z); } else if (z.k === 'cut') { if (z.wait > 0) { z.wait -= dt; if (z.wait <= 0) { z.on = 1; ev(s, 'cut', { x: z.x }); for (const u of [...s.units]) if (u.tm === 0 && !u.b.fix && Math.abs(u.x - z.x) < z.w + 10) { hurt(s, u, z.src.b.dmg, 'slash', z.src, { x: z.x, stun: .6, big: 1 }); if (!u.dead) u.x = z.x + (u.x < z.x ? -1 : 1) * (z.w + 16); } } } else if (z.t <= 0) ev(s, 'cutend', { x: z.x }); } else if (z.k === 'fire') { if (z.wait > 0) z.wait -= dt; else { z.tk = (z.tk || 0) - dt; if (z.tk <= 0) { z.tk = .4; for (const u of [...s.units]) if (!u.b.fix && !u.boss && Math.abs(u.x - z.x) < z.w) hurt(s, u, (u.mhp * .02 + 3) * .8, 'fire', { tm: 1 - u.tm, b: {}, x: u.x, id: -4 }, { dot: 1 }); } } } if (z.t <= 0) s.zones.splice(i, 1); }
}
function capture(s, f, tm) { f.own = tm; f.v = tm ? 1 : -1; const n = tm ? -11 : 11; s.mom = clamp(s.mom + n, -100, 100); ev(s, 'flag', { f, tm }); }
export function rout(s, tm) { s.mom = tm ? 25 : -25; s.brk = 9; const dir = dirOf(tm); let far = null; for (const f of s.flags) if (f.own === tm && (!far || (f.x - far.x) * dir > 0)) far = f; for (const u of s.units) if (u.tm === tm && !u.b.fix && !u.boss && u.id !== s.hero && !(u.gd > s.t)) { u.flee = tm ? 5 : 3.2; u.act = null; u.rush = null; } if (far && s.flags.filter(f => f.own === tm).length > 1) { far.own = -1; far.v = tm ? -.2 : .2; ev(s, 'flaglost', { f: far, tm, fall: 1 }); } if (tm) s.sta.breaks++; ev(s, 'rout', { tm }); }
export const heavyFull = (s, T, k) => { const m = UNITS[k].max; if (!m) return false; let n = T.q.filter(q => q === k).length; for (const u of s.units) if (u.tm === T.i && u.k === k) n++; return n >= m + (T.i ? 1 : 0); };
export const canHire = (s, T, k) => !heavyFull(s, T, k) && T.gold >= UNITS[k].cost * (T.p.costK || 1) && T.q.length < 5 && T.pop + T.q.reduce((a, q) => a + UNITS[q].pop, 0) + UNITS[k].pop <= T.popMax + T.m.popMax;
export function hire(s, tm, k) { const T = s.T[tm]; if (!canHire(s, T, k)) return false; T.gold -= UNITS[k].cost * (T.p.costK || 1); T.q.push(k); return true; }
function eco(s, dt) {
  for (const T of s.T) { if (T.p.noEco) continue; const rear = T.rear = s.st1 && s.t > 30 && (T.flags || 0) < 2 ? 1 : 0, inc = (T.p.base ?? 5) * (rear ? 2.2 : 1) + (T.flags || 0) * 1.5 * (T.p.fork?.miner?.[1] === 1 ? 2 : 1); T.gold += inc * T.eco * T.m.gold * dt; T.ink = Math.min(maxInk(s, T), Math.max(T.ink, T.ink + T.inkReg * T.m.inkReg * dt));
    if (T.q.length) { T.qt += dt * (T.p.drill || 1) * (T.rear ? 1.5 : 1); const k = T.q[0]; if (T.qt >= UNITS[k].tr) { T.qt = 0; T.q.shift(); const u = spawn(s, T.i, k, T.home + dirOf(T.i) * 30, rnd(s, 90, 190)); if (T.i === 0) ev(s, 'hired', { k, x: u.x, y: u.y }); } } else T.qt = 0; }
  // последние минуты: чернила сохнут, у кого меньше флажков, тот и теряет статую
  if (s.st0 && s.st1) { const a = s.T[0].flags || 0, b = s.T[1].flags || 0, late = s.t > 400 ? (s.t - 400) / 60 : 0; if (late > 0 && !s.dry) { s.dry = 1; ev(s, 'dry', {}); } const k0 = (b >= 4 ? .0035 : 0) + (late && b > a ? .006 * late : 0), k1 = (a >= 4 ? .0035 : 0) + (late && a >= b ? .006 * late : 0); if (k0) wear(s, s.st0, k0 * dt); if (k1) wear(s, s.st1, k1 * dt); }
}
function wear(s, u, k) { if (u.dead) return; u.hp -= u.mhp * k; if (u.hp <= 0) kill(s, u, null, {}); }

/* ---------- командир красных ---------- */
function counter(s, k) { let v = 1; const n = {}; for (const u of s.units) if (u.tm === 0) n[u.k] = (n[u.k] || 0) + u.b.pop; if (k === 'shield') v += (n.archer || 0) * .12; if (k === 'bomber') v += (n.shield || 0) * .16 + (n.sword || 0) * .04; if (k === 'archer') v += (n.berserk || 0) * .1 + (n.giant || 0) * .08; if (k === 'berserk') v += (n.sword || 0) * .06 + (n.giant || 0) * .12; if (k === 'mage') v += (n.giant || 0) * .1 + (n.shield || 0) * .1; if (k === 'sword') v += (n.bomber || 0) * .1 + (n.archer || 0) * .08; return v; }
/* войско из одного вида враг замечает и готовит против него ответ */
export const ANTI = { sword: 'archer', archer: 'berserk', shield: 'bomber', bomber: 'sword', berserk: 'shield', mage: 'archer', giant: 'archer', priest: 'archer' };
function anti(s, T) {
  if (s.cfg.kind !== 'cup' && !(s.cfg.region > 0)) return null; const n = {}; let all = 0; for (const u of s.units) if (u.tm === 0 && !u.b.fix && !u.life && u.k !== 'miner' && u.k !== 'scribe') { n[u.k] = (n[u.k] || 0) + u.b.pop; all += u.b.pop; }
  let a = null; if (all >= 7) for (const k in n) if (n[k] > all * .58) a = ANTI[k] || null; if (a && a !== T.anti) ev(s, 'adapt', { k: a }); T.anti = a; return a;
}
function commander(s, dt) {
  const T = s.T[1], p = T.p; if ((T.ct -= dt) > 0) return; T.ct = .7; const me = army(s, 1);
  if (!p.noEco && s.st1) {
    const mn = s.units.filter(u => u.tm === 1 && u.k === 'miner').length + T.q.filter(k => k === 'miner').length, want = Math.min(p.miners ?? 6, 2 + Math.floor(s.t / 28)); if (mn < want && me.length >= Math.min(8, mn * 1.1) && T.q.length < 2) hire(s, 1, 'miner');
    if (T.q.length < 2) { const an = anti(s, T), c = an ? { ...p.comp, [an]: (p.comp[an] || 0) + 2.2 * Math.max(...Object.values(p.comp)) } : p.comp, cnt = {}; for (const u of me) cnt[u.k] = (cnt[u.k] || 0) + 1; let best = null, bs = -1e9; for (const k in c) { const q = c[k] * (p.smart ? counter(s, k) : 1) / ((cnt[k] || 0) + 1) * (p.greedy && UNITS[k].cost > 300 ? 2 : 1); if (q > bs) { bs = q; best = k; } } if (best && !canHire(s, T, best) && T.gold < UNITS[best].cost && me.length < 4 && s.t > 60) best = Object.keys(c).sort((a, b) => UNITS[a].cost - UNITS[b].cost)[0]; if (best && hire(s, 1, best) && best === an) T.gold += UNITS[best].cost * .4 /* ответ на войско из одного вида выходит дешевле */; }
    if (p.draw?.length && !s.units.some(u => u.k === 'chief') && T.ot - (T.chT || -60) > 55 && s.t > 40) { spawn(s, 1, 'chief', T.home, 150); T.chT = T.ot; }
    T.ot += .7; const a = power(s, 1), b = power(s, 0) + 60; if (p.res && s.t > 35 && a < b * .22 && (T.rs || 0) < 2 && T.ot - (T.rt || -99) > 40) { T.rs = (T.rs || 0) + 1; T.rt = T.ot; reserve(s, 1, p.res, T.home, 0); ev(s, 'reserve', { tm: 1 }); return; }
    const ag = p.aggr || 1, since = T.ot - (T.since || 0), late = s.t > 260 ? 1 + (s.t - 260) / 200 : 1, defend = s.units.some(u => u.tm === 0 && !u.b.fix && u.x > s.L - 620);
    if (T.order === 'att') { if (a < b * .5 && since > 9 || a < b * .3) { T.order = 'def'; T.since = T.ot; } } else if (!defend && (a > b * 1.3 / ag / late && a > 260 && since > 14 && s.t > (p.calm || 0) || since > 80 / ag / late && a > 300 && s.t > (p.calm || 0))) { T.order = 'att'; T.since = T.ot; ev(s, 'enemyatt', {}); } else if (defend && a > b * .95) T.order = 'att'; if (defend && a < b * .62 && T.order !== 'home') { T.order = 'home'; T.since = T.ot; } else if (T.order === 'home' && (a > b * .85 || !defend)) { T.order = a > b * .95 ? 'att' : 'def'; T.since = T.ot; }
  } else if (!s.cfg.en.keep) T.order = 'att';
}
export function wave(s, budget, comp, x, o = {}) { const ks = Object.keys(comp), out = []; let g = 0; while (budget > 0 && g++ < 60) { const k = s.R.weighted(ks, q => comp[q] / Math.sqrt(UNITS[q].cost)); if (UNITS[k].cost > budget * 1.6 && out.length) { budget -= 25; continue; } budget -= UNITS[k].cost; const u = spawn(s, 1, k, x + rnd(s, -10, 60) + out.length * 9, undefined, o); u.awake = 1; out.push(u); } return out; }
function waves(s, dt) {
  const w = s.wv, c = s.cfg; if (!w) return; w.t -= dt; if (w.t > 0 || s.obj.time && s.t > s.obj.time - 12) return; const alive = s.units.filter(u => u.tm === 1 && !u.b.fix && !u.boss).length; if (alive > 34) { w.t = 4; return; }
  w.n++; const K = c.en.w || 1, b = w.boss ? 190 + Math.min(330, w.n * 34) : c.night ? 230 + w.n * 50 : 240 + w.n * 52; wave(s, b * K, c.en.comp, s.L - 60); ev(s, 'wave', { n: w.n }); w.t = w.boss ? 24 : w.n % 4 === 0 ? 22 : 15;
}
function weather(s, dt) {
  const w = s.wx; if (!w.k || w.k === 'bog') return; w.t -= dt; if (w.on > 0) { w.on -= dt; if (w.on <= 0) ev(s, 'wxoff', { k: w.k }); } if (w.t > 0) return;
  if (w.k === 'dust') { w.on = 11; w.t = 34; ev(s, 'wx', { k: 'dust' }); } else if (w.k === 'snow') { w.on = 12; w.t = 34; w.dir = s.R() < .5 ? 1 : -1; ev(s, 'wx', { k: 'snow', dir: w.dir }); } else if (w.k === 'ember') { w.t = 17; const x = rnd(s, s.L * .2, s.L * .85); s.zones.push({ k: 'fire', x, w: 62, wait: 1.8, t: 8, y: 150 }); ev(s, 'wx', { k: 'ember', x }); }
}

/* ---------- цели ---------- */
export function end(s, win, why) { if (s.over) return; s.over = { win, why, t: s.t }; ev(s, 'over', { win, why }); }
function goals(s, dt) {
  const c = s.cfg, ty = c.type, mine = s.units.filter(u => u.tm === 0 && !u.b.fix), foes = s.units.filter(u => u.tm === 1 && !u.b.fix);
  if (s.st0 && s.st0.dead) return end(s, false, 'statue'); if (s.st1 && s.st1.dead) return end(s, true, 'statue');
  if (ty === 'gold') { if (s.T[0].mined >= c.goal) return end(s, true, 'gold'); if (s.T[1].mined >= c.goal) return end(s, false, 'gold'); }
  if ((ty === 'hold' || ty === 'night') && s.t >= c.time) return end(s, true, 'time'); if (ty === 'siege' && s.t >= c.time) return end(s, false, 'time');
  if (ty === 'boss' && !s.units.some(u => u.boss)) return end(s, true, 'boss');
  if (ty === 'ambush') { if (!foes.length) return end(s, true, 'clear'); if (!mine.some(u => u.k !== 'priest')) return end(s, false, 'army'); if (s.t > 600) return end(s, false, 'time'); }
  if (ty === 'puzzle') { if (s.T[0].order !== 'att' && !foes.some(u => !u.b.proj && u.k !== 'chief')) { s.T[0].order = 'att'; for (const u of mine) u.awake = 0; } if (!foes.length) return end(s, true, 'clear'); if (!mine.length || c.keep && !mine.some(u => u.k === c.keep) || foes.some(u => u.x < 60)) return end(s, false, 'army'); if (s.t > 75) return end(s, false, 'time'); }
  if (ty === 'duel') { const h = s.by.get(s.obj.hero); if (!h) return end(s, false, 'hero'); if (!foes.length) { s.obj.wait -= dt; if (s.obj.wait <= 0) { if (s.obj.round >= s.obj.foes.length) return end(s, true, 'duel'); const f = s.obj.foes[s.obj.round++]; for (const [i, q] of f.split(',').entries()) { const u = spawn(s, 1, q.replace('+', ''), s.L - 90, 110 + i * 80, { elite: q.endsWith('+') }); u.awake = 1; } ev(s, 'round', { n: s.obj.round, of: s.obj.foes.length, last: s.obj.round === s.obj.foes.length }); s.obj.wait = 2; if (s.obj.round > 1) { h.hp = Math.min(h.mhp, h.hp + h.mhp * .4); ev(s, 'heal', { x: h.x, y: h.y, h: h.b.h, n: h.mhp * .4 }); } } } }
  if (ty === 'caravan' || ty === 'raid') { const q = s.cart; if (q.dead) return end(s, ty === 'raid', 'cart'); if (q.tm === 0) { const guard = mine.some(u => hyp(u.x - q.x, u.y - q.y) < 230), foe = foes.some(u => !u.sleep && Math.abs(u.x - q.x) < 210); q.go = guard && !foe; if (q.go) { q.x += q.b.sp * (s.zones.some(z => z.k === 'bog' && Math.abs(z.x - q.x) < z.rx && Math.abs(z.y - q.y) < z.ry + 20) ? .6 : 1) * dt; q.mvd = (q.mvd || 0) + q.b.sp * dt; } if (q.x > s.L - 110) return end(s, true, 'cart'); if (!mine.length) return end(s, false, 'army'); } else { q.go = 1; q.x += 8.5 * dt; q.mvd = (q.mvd || 0) + 8.5 * dt; if (q.x > s.L - 70) return end(s, false, 'cart'); if (!mine.length) return end(s, false, 'army'); } }
}
export function starOk(s, code) { const n = +code.replace(/\D+/, ''), S = s.sta; switch (code.replace(/\d+/, '')) { case 'hp': return !!s.st0 && s.st0.hp / s.st0.mhp * 100 >= n; case 't': return s.t <= n; case 'lost': return s.T[0].lost <= n; case 'ink': return S.ink <= n; case 'lead': return S.lead >= n; case 'parry': return S.parry >= n; case 'fig': return Object.keys(S.figs).length >= n; case 'flags': return S.maxFlags >= n; case 'cross': return S.cross >= n; case 'cart': return !!s.cart && s.cart.hp / s.cart.mhp * 100 >= n; case 'hero': { const h = s.by.get(s.obj.hero); return !!h && h.hp / h.mhp * 100 >= n; } } return false; }

/* ---------- шаг ---------- */
const HNULL = { mx: 0, my: 0 };
export function step(s, dt, inp) {
  s.ev.length = 0; if (s.over) { s.over.dt = (s.over.dt || 0) + dt; for (const u of s.units) { u.at += dt; if (!u.b.fix && !u.boss) anim(u, u.tm === (s.over.win ? 0 : 1) ? 'win' : 'idle'); } stepProj(s, dt); return s; } s.t += dt;
  const h = inp?.hero || HNULL; if (inp?.cmd) for (const c of inp.cmd) command(s, c); if (inp) inp.cmd = null;
  weather(s, dt); eco(s, dt); fields(s, dt); if (s.cfg.type !== 'puzzle' || s.cfg.en.draw) stepRed(s, dt); commander(s, dt); waves(s, dt);
  const U = s.units, N = U.length, rev = s.R() < .5; for (let q = 0; q < N; q++) {
    const u = U[rev ? N - 1 - q : q]; if (u.dead) continue; u.at += dt; status(s, u, dt); if (u.dead) continue; if (u.boss) { stepBoss(s, u, dt); continue; } if (u.b.fix) { turret(s, u, dt); continue; }
    if (u.k === 'bomber' && u.b.f2 === 1 && (u.mn = (u.mn ?? 6) - dt) <= 0 && T(s, u)) { u.mn = 9; cast(s, u.tm, 'trap', { x: u.x, y: u.y, r: 24 }, 1, true); if (u.tm === 0) { s.sta.draws--; s.sta.figs.trap--; if (!s.sta.figs.trap) delete s.sta.figs.trap; } }
    if (u.k === 'priest' && u.b.f2 === 0 && (u.rz = (u.rz ?? 14) - dt) <= 0) { const T0 = s.T[u.tm], c = (T0.fallen || []).filter(c => s.t - c.t < 14 && hyp(c.x - u.x, c.y - u.y) < 230).pop(); if (c) { u.rz = 18; c.t = -99; const q = spawn(s, u.tm, c.k, c.x, c.y); q.rise = .5; q.hp *= .5; ev(s, 'raise', { x: c.x, y: c.y }); } }
    if (u.rise > 0 || u.jump || u.dash && u.id !== s.hero || u.spin > 0 && u.id !== s.hero) continue; if (u.id === s.hero) { heroStep(s, u, dt, h); continue; } if (u.stun > 0) { u.vx = u.vy = 0; anim(u, 'stun'); continue; } if (act(s, u, dt) || u.dead) continue; if (u.spin > 0) continue; brain(s, u, dt);
  }
  push(s, dt); stepProj(s, dt); stepDraws(s, dt); let j = 0; for (let i = 0; i < U.length; i++) if (!U[i].dead) U[j++] = U[i]; else { const u = U[i]; if (!u.b.fix && !u.boss && u.k !== 'doodle' && u.k !== 'miner') { const F = s.T[u.tm].fallen ||= []; F.push({ k: u.k, x: u.x, y: u.y, t: s.t }); if (F.length > 14) F.shift(); } } U.length = j; goals(s, dt); return s;
}
const T = (s, u) => s.units.some(v => v.tm !== u.tm && Math.abs(v.x - u.x) < 420);
// статуя выплёскивает чернила на двух третях и на трети прочности: отбрасывает врагов и поднимает стражу
function reserve(s, tm, val, x, burst) {
  const T = s.T[tm], c = tm ? T.p.comp : Object.fromEntries((T.p.units || ['sword']).filter(k => k !== 'miner' && k !== 'scribe').map(k => [k, 1])), cnt = {}; let i = 0, v = val; while (v > 0 && i < 14) { let best = null, bs = -1; for (const k in c) { const q = c[k] / ((cnt[k] || 0) + 1) * (.8 + s.R() * .4) * (UNITS[k].cost > v * 1.7 ? .01 : 1); if (q > bs) { bs = q; best = k; } } cnt[best] = (cnt[best] || 0) + 1; v -= UNITS[best].cost; const g = spawn(s, tm, best, clamp(x + dirOf(tm) * (burst ? 66 + i % 3 * 26 : 20 + i % 3 * 22), 20, s.L - 20), 46 + i * 53 % 205); g.rise = .4 + i * .09; i++; } }
function burst(s, u) { u.bst = (u.bst || 0) + 1; u.hard = 9; const dir = dirOf(u.tm); ev(s, 'burst', { x: u.x, y: u.y, tm: u.tm, n: u.bst }); for (const v of s.units) if (v.tm !== u.tm && !v.b.fix && !v.boss && Math.abs(v.x - u.x) < 330) { v.kx = dir * 210; v.stun = Math.max(v.stun, 1); v.act = null; } reserve(s, u.tm, (s.T[u.tm].p.res || 360) * (u.bst === 2 ? 1.25 : 1), u.x, 1); s.mom = clamp(s.mom + (u.tm ? -14 : 14), -100, 100); }
function turret(s, u, dt) { if (u.hard > 0) u.hard -= dt; if (u.k === 'statue' && u.hp < u.mhp * (u.bst ? .34 : .67) && (u.bst || 0) < 2) burst(s, u); if (u.k === 'cart' || !u.b.dmg || u.cd > 0) return; const t = pick(s, u, u.b.range, -1e9, 1e9); if (!t || t.b.fix) { u.cd = .3; return; } u.cd = u.b.per; const K = u.k === 'gate' ? 'arrow' : 'blot', T = Math.max(.2, hyp(t.x - u.x, t.y - u.y) / 520), z = u.b.h * .8; s.proj.push({ id: s.nid++, k: K, tm: u.tm, x: u.x, y: u.k === 'gate' ? t.y : u.y, z, vx: (t.x - u.x + t.vx * T * .6) / T, vy: ((t.y - (u.k === 'gate' ? t.y : u.y)) + t.vy * T * .6) / T, vz: (30 - z + 200 * T * T) / T, g: 400, t: 0, T, dmg: u.b.dmg, type: u.b.type, src: u, aoe: u.k === 'statue' ? 44 : 0 }); ev(s, 'shoot', { k: K, x: u.x, y: u.y, z, tm: u.tm }); }
function push(s, dt) { const U = s.units, k = Math.min(1, dt * 9); for (let i = 0; i < U.length; i++) { const a = U[i]; if (a.dead || a.b.fix || a.jump || a.hid) continue; for (let j = i + 1; j < U.length; j++) { const b = U[j]; if (b.dead || b.jump || b.hid || b.k === 'gate') continue; const dx = b.x - a.x, m = (a.b.r + b.b.r) * (a.tm === b.tm ? .92 : .8); if (dx > m || dx < -m) continue; let dy = b.y - a.y; const d = hyp(dx, dy); if (d >= m || b.b.fix && b.k !== 'cart' && a.tm === b.tm) continue; if (d < .01) dy = .5; const q = (m - d) * .5 * k / (d || 1), wa = b.b.fix || b.boss ? 2 : a.boss ? 0 : b.b.pop > a.b.pop + 1 ? 1.6 : a.b.pop > b.b.pop + 1 ? .4 : 1, wb = b.b.fix || b.boss ? 0 : a.boss ? 2 : 2 - wa; a.x -= dx * q * wa; a.y -= dy * q * wa; b.x += dx * q * wb; b.y += dy * q * wb; } a.x = clamp(a.x, 8, s.L - 8); a.y = clamp(a.y, 7, D - 7); } }
export function command(s, c) {
  const T = s.T[0]; if (c.t === 'hire') { if (!hire(s, 0, c.k)) ev(s, 'nohire', { k: c.k }); } else if (c.t === 'order') { T.order = c.o; if (c.o !== 'def') T.rally = -1; else if (c.line !== undefined) { T.rally = c.line; T.base = 1; s.lt = 0; } for (const u of s.units) if (u.tm === 0) u.awake = 0; ev(s, 'order', { o: c.o }); } else if (c.t === 'rally') { if (s.flags[c.i]?.own === 0) { T.rally = c.i; T.order = 'def'; ev(s, 'order', { o: 'def', i: c.i }); } }
  else if (c.t === 'cancel') { const k = T.q.pop(); if (k) T.gold += UNITS[k].cost * (T.p.costK || 1); if (!T.q.length) T.qt = 0; } else if (c.t === 'lead') { const u = s.by.get(c.id); if (s.cfg.type === 'duel') return; const o = s.by.get(s.hero); if (o) { o.blk = false; o.act = null; } if (u && u.tm === 0 && !u.b.fix && !u.life) { s.hero = u.id; u.act = null; u.blk = false; u.rush = null; u.flee = 0; ev(s, 'lead', { u: u.id }); } else { s.hero = 0; ev(s, 'lead', { u: 0 }); } }
  else if (c.t === 'draw') cast(s, 0, c.k, c.g, c.len); else if (c.t === 'cross') crossRed(s, c.id);
}

/* ---------- сохранение боя ---------- */
export function snapshot(s) {
  const r = v => Math.round(v * 10) / 10; return { v: 1, t: r(s.t), mom: r(s.mom), T: s.T.map(T => ({ g: r(T.gold), i: r(T.ink), o: T.order, m: r(T.mined), k: T.kills, l: T.lost, q: T.q, r: T.rally })), f: s.flags.map(f => [f.own, r(f.v)]), u: s.units.map(u => [u.k, u.tm, r(u.x), r(u.y), r(u.hp / u.mhp), u.boss || 0, u.elite || 0, u.sleep || 0, u.ph || 0]).slice(0, 110), sta: s.sta, obj: s.obj, wv: s.wv, wx: s.wx, nid: s.nid };
}
export function restore(cfg, z) {
  const s = create({ ...cfg, seed: (cfg.seed || 1) + Math.floor(z.t) }); s.units.length = 0; s.by.clear(); for (const T of s.T) T.pop = 0; s.st0 = s.st1 = s.cart = s.boss = undefined; s.hero = 0;
  for (const [k, tm, x, y, hp, boss, elite, sleep, ph] of z.u) { const u = boss ? makeBoss(s, boss, x, y) : spawn(s, tm, k, x, y, { quiet: 1, elite, sleep }); u.hp = Math.max(1, u.mhp * hp); u.ph = ph; if (k === 'statue') s[tm ? 'st1' : 'st0'] = u; if (k === 'cart') s.cart = u; if (boss) s.boss = u; }
  s.t = z.t; s.mom = z.mom; z.T.forEach((q, i) => Object.assign(s.T[i], { gold: q.g, ink: q.i, order: q.o, mined: q.m, kills: q.k, lost: q.l, q: [...q.q], rally: q.r ?? -1 })); z.f.forEach((q, i) => { if (s.flags[i]) { s.flags[i].own = q[0]; s.flags[i].v = q[1]; } }); s.sta = structuredClone(z.sta); s.obj = structuredClone(z.obj); s.wv = z.wv && { ...z.wv }; s.wx = { ...z.wx }; if (cfg.type === 'duel') { const h = s.units.find(u => u.tm === 0); s.hero = s.obj.hero = h ? h.id : 0; } s.nid = Math.max(s.nid, z.nid) + 1; s.ev.length = 0; return s;
}
export { inEl };
