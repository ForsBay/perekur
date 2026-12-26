// «Рикошет»: чистая симуляция. Без DOM, времени и Math.random. События наружу: S.ev.push({t:'hit',x,y,...})
import { rng, clamp } from '../lib/core.js';
import { W, H, CELL, COLS, X0, PADY, LINE, BPM, colX, HEAT, NUM, BALLS, BIDS, react, RLIST, KINDS, FORMS, EVENTS, EPOCHS, UPS, RAR, BOSSES, BOSSIDS } from './content.js';
import { HIT, sweep, pen, swArc, penArc, triVerts, swCircle } from './physics.js';
import { bossSpawn, bossTick, bossHurt, bossHit } from './bosses.js';
const TAU = Math.PI * 2, HB = 26, CR = 9;
export const has = (S, k) => S.up[k] || 0;
export const ev = (S, t, o) => { if (S.quiet) return; o.t = t; S.ev.push(o); };
const later = (S, t, f, a) => S.later.push({ t, f, a });

/* ---------- создание ---------- */
// o: {mode:'rush'|'abyss'|'path', seed, drum:[6], lv:{тип:уровень}, perm:{}, rule, level, duel, balls:[открытые типы]}
export function create(o) {
  const p = o.perm || {}, L = o.level, r = o.rule || {}, turn = o.mode !== 'rush';
  const S = {
    mode: o.mode, turn, rule: r, seed: o.seed >>> 0, rnd: rng(o.seed), duel: o.duel || null, level: L || null, perm: p, known: o.balls || BIDS, t: 0, beat: 0, beatN: 0, nid: 1, ev: [], quiet: false,
    L: 0, R: W, pad: { x: W / 2, w: 0, vx: 0, tilt: 0, stun: 0, hot: 0 }, pad2: null, balls: [], blocks: [], pend: [], spits: [], holes: [], beams: [], later: [], bosses: [], gate: null, orbs: [],
    drum: { ch: (r.drum || L?.drum || o.drum || ['plain', 'fire', 'plain', 'fire', 'plain', 'fire']).slice(), i: 0, spin: 0 }, rxs: [], lv: { ...(o.lv || {}) }, up: { ...(o.up || {}) }, upN: 0, ammo: 0, ammoMax: 0, cd: 0, shots: 0,
    dmg: 0, bonus: 1, gauge: 0, flipT: 0, combo: 0, comboT: 0, mult: 1, score: 0, coins: 0, gems: 0, hearts: 0, heartsMax: 0, row: 0, catches: 0, hits: 0, kills: 0, topY: -1, lowY: 0, slowT: 0, push: 0, safeT: 0,
    wave: o.wave || 0, cleared: 0, alive: {}, waves: {}, epoch: null, wind: 0, choice: null, picks: 0, want: [], rerolls: p.reroll || 0, over: null, st: { dmg: {}, react: {}, catch: 0, plasma: 0, kill: 0, flip: 0, react_n: 0, casc: 0, bosses: 0, spit: 0, mult: 1, miss: 0, shots: 0, fell: 0 },
    phase: turn ? 'aim' : 'run', turnN: 0, vol: 0, queue: 0, qAng: 0, qX: 0, flyT: 0, need: 0, got: 0, shotsLeft: 0, woke: 0, nocatch: !!o.nocatch, dying: 0,
  };
  refresh(S); S.ammo = S.ammoMax; S.hearts = S.heartsMax = r.hearts || (o.mode === 'abyss' ? 1 : NUM.hearts + (p.heart || 0)); if (o.mode === 'path') S.hearts = S.heartsMax = o.duel ? 3 : 1;
  if (o.mode === 'rush' && !o.duel) nextWave(S); if (o.duel) bossSpawn(S, o.duel, o.bossHp || NUM.bossHp(10), 0);
  if (o.mode === 'abyss') { S.vol = NUM.vol + (p.ammo || 0); for (let i = 0; i < 4; i++) abyssRow(S, CELL * (3.5 - i)); }
  if (L) loadLevel(S, L); return S;
}
// пересчёт всего, что зависит от прокачки, барабана и усилений
export function refresh(S) {
  const p = S.perm, c = S.drum.ch; S.rxs = c.map((t, i) => [react(t, c[(i + 5) % 6]), react(t, c[(i + 1) % 6])]); S.dmg = NUM.dmg * (1 + .1 * (p.power || 0));
  const am = S.rule.ammo ? S.rule.ammo : NUM.ammo + (p.ammo || 0); const old = S.ammoMax; S.ammoMax = am + 3 * has(S, 'pocket') + (S.found || 0); if (old && S.ammoMax > old) S.ammo += S.ammoMax - old;
  S.rate = NUM.rate / (1 + .06 * (p.rate || 0)); S.pad.w = NUM.padW * (1 + .05 * (p.width || 0)) * (S.rule.width || 1); S.magnet = NUM.magnet + 3 * (p.magnet || 0); S.gk = (1 + .06 * (p.gauge || 0)) * (S.rule.gauge || 1);
  if (has(S, 'twinpad') && !S.pad2) S.pad2 = { x: W - S.pad.x, w: 0 }; if (S.pad2) S.pad2.w = S.pad.w * .62; if (has(S, 'gate') && !S.gate) S.gate = { x: W / 2, y: 470, a: 0, w: 74, pop: 0 };
  const no = 2 * has(S, 'orbit'); while (S.orbs.length < no) S.orbs.push({ a: S.orbs.length * TAU / Math.max(2, no), x: 0, y: 0, cd: 0 });
}
export const lvl = (S, t) => clamp((S.lv[t] || 1), 1, 8);

export function mk(S, k, x, y, hp, o) {
  const K = KINDS[k], b = { id: S.nid++, k, x, y, bx: x, hx: HB, hy: HB, cr: CR, sh: K.sh, V: null, o: 0, hp, max: hp, sz: 1, wv: 0, el: 0, arm: 0, fz: 0, bn: 0, bd: 0, wk: 0, a: 0, tm: K.tm ? K.tm * (.4 + S.rnd() * .8) : 0, st: 0, hit: 0, tw: 0, mark: 0, crown: 0, froze: 0, held: null, dead: false, jx: 0, jy: 0, jt: 0, inv: 0, sway: 0, B: null }; if (o) Object.assign(b, o);
  if (b.sh === 1) b.hx = b.hy = (k === 'chick' ? 15 : k === 'pocket' ? 20 : 25) * b.sz; else b.hx = b.hy = HB * b.sz; if (b.sh === 2) b.V = triVerts(HB, 7, b.o), b.cr = 7; S.blocks.push(b); if (b.wv) S.alive[b.wv] = (S.alive[b.wv] || 0) + 1; return b;
}

/* ---------- волны «Натиска» ---------- */
export const waveHp = (S, w) => NUM.hp(w);
const pool = w => Object.entries(KINDS).filter(([k, v]) => v.w <= w && v.g > 0);
export function nextWave(S) {
  const w = ++S.wave, q = S.rnd, every = S.rule.bossEvery || 10, ep = EPOCHS.filter(e => e.w <= w).at(-1); S.epoch = ep || null;
  if (ep && ep.w === w) ev(S, 'epoch', { n: ep.n, d: ep.d }); S.wind = ep?.k === 'wind' ? (q() < .5 ? -1 : 1) * 60 : 0; S.alive[w] = 0;
  if (w % every === 0) { const i = Math.floor(w / every) - 1, two = w >= 81; S.waves[w] = { boss: true }; const k = BOSSIDS[i % 8]; bossSpawn(S, k, NUM.bossHp(w) * (two ? .6 : 1), w); if (two) bossSpawn(S, BOSSIDS[(i + 3) % 8], NUM.bossHp(w) * .6, w); ev(S, 'wave', { w, boss: k }); return; }
  let e = null; if (w % 5 === 0) e = q.pick(Object.keys(EVENTS).filter(k => k !== 'ghosts' || w > 18).filter(k => k !== 'frost' || w > 20).filter(k => k !== 'dolls' || w > 7)); if (ep?.k === 'haste' && w % 3 === 0) e = 'rush';
  const fs = Object.entries(FORMS).filter(([k, f]) => f.w <= w), [fk, F] = w === 1 ? ['wedge', FORMS.wedge] : q.weighted(fs, ([k, f]) => k === S.lastForm ? .1 : 1); S.lastForm = fk; const n = F.rows - (w < 3 ? 1 : 0), hp0 = waveHp(S, w), kinds = pool(w), fresh = kinds.find(([k, v]) => v.w === w), top = -CELL * (n - .5) - 6, cells = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < COLS; c++) { const m = F.f(F.flip ? n - 1 - r : r, c, n, q); if (m) cells.push([r, c, m]); }
  const pickK = (r, m) => { if (S.rule.force && q() < .34) return S.rule.force; if (e === 'gold' && q() < .4) return 'chest'; if (e === 'bombs' && q() < .5) return 'bomb'; if (e === 'ghosts' && q() < .55) return 'ghost'; if (e === 'frost' && q() < .5) return 'ice'; if (e === 'parade' && q() < .16) return 'drum'; if (e === 'dolls') return 'doll'; if (F.kind && KINDS[F.kind].w <= w && q() < .6) return F.kind; if (F.front && r === n - 1 && KINDS[F.front].w <= w && q() < .6) return F.front; if (F.back && r < 2 && KINDS[F.back].w <= w && q() < .6) return F.back; return q.weighted(kinds, ([k, v]) => v.g * (k === 'chest' && has(S, 'piggy') ? 3 : 1) * (k === 'cube' ? Math.max(.45, 1 - w * .012) : 1))[0]; };
  let left = fresh ? 2 : 0; q.shuffle(cells); const cap = {}; const lim = { medic: 2, mama: 2, drum: 2, thief: 2, magnet: 1, volcano: 3, mirror: 4, chest: e === 'gold' ? 9 : 1, twin: 2, knight: 5, ghost: 14, sleep: 3 };
  for (const [r, c, m] of cells) {
    let k = left-- > 0 ? fresh[0] : pickK(r, m); if ((cap[k] = (cap[k] || 0) + 1) > (lim[k] ?? 99) * (e === 'parade' && k === 'drum' ? 2 : 1)) k = 'cube'; const o = { wv: w }; if (k === 'tri') o.o = q.int(0, 3); if (k === 'knight') o.o = q() < .7 ? 0 : q.int(0, 3); if (k === 'laser') o.o = q.int(0, 1); if (k === 'doll') o.st = 2;
    if (F.sway) o.sway = 1; let hp = hp0 * KINDS[k].hp * (F.hp || 1) * (m === 2 ? 1.7 : 1) * q.range(.88, 1.14); if (m === 2 && w > 24) o.el = 1; if (ep && ep.w <= w && w >= 41 && q() < .22) o.arm = 1; if (w >= 61 && k === 'cube' && q() < .2) o.st = 1;
    mk(S, k, colX(c), top + r * CELL, hp, o);
  }
  const tw = S.blocks.filter(b => b.k === 'twin' && b.wv === w && !b.tw); if (tw.length % 2) { const b = tw.pop(); b.k = 'hop'; b.tm = 2; } for (let i = 0; i + 1 < tw.length; i += 2) { tw[i].tw = tw[i + 1].id; tw[i + 1].tw = tw[i].id; }
  if (w % 4 === 0 || w === 2) { const c = q.int(1, 5), y = top - CELL; mk(S, 'bubble', colX(c), y, 1, { wv: 0 }); }
  if (has(S, 'crown')) { const l = S.blocks.filter(b => b.wv === w).sort((a, b) => b.max - a.max)[0]; if (l) l.crown = 1; }
  S.waves[w] = { n: cells.length, form: fk, e, haste: e === 'rush' ? 1.9 : 1, sway: F.sway ? 1 : 0 }; ev(S, 'wave', { w, form: F.n, e, fresh: fresh?.[0] });
}
function waveDone(S, w) {
  S.rageT = 0; S.raged = 0; delete S.alive[w]; const wv = S.waves[w]; if (!wv || S.over) return; S.cleared++; const c = Math.round((3 + w * .35) * coinK(S)); S.coins += c; const pts = Math.round((60 + 25 * w) * S.mult); S.score += pts; ev(S, 'clear', { w, coins: c, pts, boss: wv.boss }); gauge(S, 6);
  if (wv.boss) { S.want.push('boss'); if (S.hearts < S.heartsMax) { S.hearts++; ev(S, 'heart', { up: 1 }); } } else if (w % 3 === 0) S.want.push('wave'); delete S.waves[w];
}
export const coinK = S => (1 + .1 * (S.perm.greed || 0)) * (has(S, 'piggy') ? 1.5 : 1);

/* ---------- карты выбора ---------- */
export function deal(S, kind) {
  const q = S.rnd, out = [], used = new Set(), luck = 1 + .12 * (S.perm.luck || 0), boss = kind === 'boss';
  while (out.length < 3) {
    const roll = q(); let c = null;
    if (out.length === 2 && q() < .62 || roll < .2) { // шарик в камору или заточка
      const own = [...new Set(S.drum.ch)], lv = own.filter(t => lvl(S, t) < 8); if (q() < .5 && lv.length) c = { t: 'lv', id: q.pick(lv), q: 0 }; else { const nw = S.known.filter(t => !own.includes(t) || q() < .4); if (nw.length) c = { t: 'ball', id: q.pick(nw), q: 1 }; }
    } else { const r = boss ? (q() < .45 * luck ? 2 : 1) : q.weighted([0, 1, 2], i => i ? RAR[i].w * luck : RAR[i].w), l = Object.entries(UPS).filter(([k, u]) => u.q === r && has(S, k) < u.max && !(u.rt && S.turn)); if (l.length) { const [id] = q.pick(l); c = { t: 'up', id, q: r }; } }
    if (!c) { c = { t: 'lv', id: q.pick(S.drum.ch), q: 0 }; if (used.has(c.t + c.id)) c = { t: 'heart', id: 'heart' + out.length, q: 1 }; } const key = c.t + c.id; if (used.has(key)) continue; used.add(key); out.push(c);
  }
  return out;
}
export function offer(S, kind) { S.choice = { kind, cards: deal(S, kind) }; ev(S, 'choice', { kind }); }
export function reroll(S) { if (S.rerolls > 0 && S.choice) { S.rerolls--; S.choice.cards = deal(S, S.choice.kind); return true; } return false; }
// slot — номер каморы, если карта с шариком
export function pick(S, i, slot = 0) {
  const c = S.choice?.cards[i]; if (!c) return; if (c.t === 'up') S.up[c.id] = has(S, c.id) + 1; else if (c.t === 'lv') S.lv[c.id] = lvl(S, c.id) + 1; else if (c.t === 'ball') S.drum.ch[slot] = c.id; else if (c.t === 'heart') { S.hearts = Math.min(S.hearts + 1, S.heartsMax); }
  S.upN++; S.choice = null; refresh(S); ev(S, 'picked', c);
}
export const swapCh = (S, a, b) => { const c = S.drum.ch;[c[a], c[b]] = [c[b], c[a]]; refresh(S); };

/* ---------- шарики ---------- */
export function newBall(S, ty, x, y, ang, o) {
  const B = BALLS[ty], l = lvl(S, ty), big = S.rule.big || 1, sp = (S.turn ? 780 : NUM.speed); if (S.balls.length > 125 && o?.tmp) return null;
  const q = { id: S.nid++, ty, l, x, y, vx: Math.sin(ang) * sp, vy: -Math.cos(ang) * sp, r: B.r * big, r0: B.r * big, m: B.m * (1 + .2 * (l - 1)) * (big > 1 ? 1.15 : 1), heat: S.rule.heat0 || 0, tmp: 0, chg: 1, rx: null, rk: 0, n: 0, wall: 0, age: 0, life: 0, cat: 0, s1: 0, s2: 0, prc: 0, stuck: 0, stT: 0, back: 0, casc: 0, foe: 0, jam: 0, ceil: 0, tired: 0, seek: 0, spd: sp, last: 0, zap: 0, gd: 0 }; if (o) Object.assign(q, o); S.balls.push(q); return q;
}
export function launch(S, ci, ang, x = S.pad.x, y = PADY - 8, tmp = 0) {
  const ty = S.drum.ch[ci], l = lvl(S, ty), rx = S.rxs[ci], chg = 1 + has(S, 'catalyst') * 0; S.st.shots++;
  if (ty === 'shot') { const n = l >= 3 ? 7 : 5; for (let i = 0; i < n; i++) newBall(S, ty, x + (i - n / 2) * 3, y, ang + (i - (n - 1) / 2) * .075, { tmp: 1, rx, chg: i === (n >> 1) ? 1 : 0, seek: l >= 5 ? 1 : 0, main: i === (n >> 1) ? 1 : 0 }); if (!tmp && !S.turn) S.pend.push({ t: 1.5, x }); }
  else newBall(S, ty, x, y, ang, { rx, chg, tmp }); ev(S, 'shot', { x, ang, ty, ci });
}
const fwd = (S, i, n = 1) => (i + n) % 6;
function shoot(S) {
  const d = S.drum, p = S.pad, ang = p.tilt * .62 + (S.rnd() - .5) * .07; S.ammo--; S.shots++; launch(S, d.i, ang); const e = has(S, 'echo'); if (e && S.shots % (8 - e) === 0) { launch(S, d.i, ang - .24, p.x, PADY - 8, 1); launch(S, d.i, ang + .24, p.x, PADY - 8, 1); }
  if (has(S, 'double')) launch(S, fwd(S, d.i, 3), ang + (S.shots % 2 ? .12 : -.12), p.x, PADY - 8, 1);
  d.i = fwd(S, d.i); d.spin++; if (d.i === 0 && has(S, 'roll')) { for (let i = 0; i < 6; i++) launch(S, i, (i - 2.5) * .15, p.x, PADY - 8, 1); ev(S, 'roll', { x: p.x }); }
}
export function gauge(S, g) { if (S.flipT > 0 || S.mode === 'path' && !S.duel) return; const a = S.gauge; S.gauge = Math.min(100, a + g * S.gk); if (a < 100 && S.gauge >= 100) ev(S, 'full', {}); }
function addCombo(S, n) { S.combo += n; S.comboT = NUM.comboT; const m = Math.min(NUM.multMax, 1 + Math.floor(S.combo / NUM.comboStep)); if (m > S.mult) ev(S, 'mult', { m }); S.mult = m; if (m > S.st.mult) S.st.mult = m; }
const heatUp = (S, q, n) => { const h = q.heat; q.heat = Math.min(3, h + n); if (q.heat === 3 && h < 3) { S.st.plasma++; ev(S, 'plasma', { x: q.x, y: q.y }); return true; } return false; };

function caught(S, q, pad, twin) {
  const u = clamp((q.x - pad.x) / (pad.w / 2), -1, 1), edge = Math.abs(u) > .7; q.y = PADY - q.r - .5; if (q.foe) { q.foe = 0; q.heat = 2; gauge(S, 8); ev(S, 'foecatch', { x: q.x }); }
  const pl = heatUp(S, q, edge && has(S, 'bumper') ? 2 : 1); q.chg = 1; q.rk++; q.wall = 0; q.casc = 0; q.ceil = 0; q.age = 0; q.back = 0; q.cat++; q.s1 = q.s2 = 0; q.prc = 0; if (!(q.ty === 'plain' && q.l >= 5)) q.n = 0; q.r = q.r0; q.zap = 0; q.gd = 0; q.boomed = 0;
  if (q.heat === 3 && has(S, 'comet')) q.prc = has(S, 'comet'); if (q.heat === 3 && has(S, 'overheat')) q.over = has(S, 'overheat'); if (q.ty === 'boom' && q.l >= 5) q.prc += 1;
  const ang = u * .95 + clamp((pad.vx || 0) / 9000, -.1, .1) + (S.turn ? 0 : (S.rnd() - .5) * .05), sp = q.spd * (S.turn ? 1 : 1 + .05 * q.heat); q.vx = Math.sin(ang) * sp; q.vy = -Math.cos(ang) * sp;
  ev(S, 'catch', { x: q.x, u, h: q.heat, row: S.row + 1, twin: twin ? 1 : 0, ty: q.ty, p: q.pel ? 1 : 0 }); if (q.pel) { gauge(S, NUM.gaugeCatch * .2); q.age = 1; q.n = 0; return; } S.catches++; S.row++; S.st.catch++; addCombo(S, 1); gauge(S, NUM.gaugeCatch + q.heat * NUM.gaugeHeat); const c = S.catches;
  if (pl && has(S, 'split') && !q.tmp) for (let i = 0; i < has(S, 'split'); i++) newBall(S, q.ty, q.x, q.y, ang + (i ? .3 : -.3), { heat: 3, tmp: 1, rx: q.rx, chg: 0 });
  if (has(S, 'sparks')) for (let i = 0; i < 2 * has(S, 'sparks'); i++) pellet(S, q.x, q.y, (S.rnd() - .5) * .9, .5, 'plain', q.heat);
  if (has(S, 'quick') && S.ammo > 0 && !S.turn && !S.qk) { S.qk = .05; shoot(S); } if (has(S, 'tar')) S.slowT = Math.max(S.slowT, .5 * has(S, 'tar') + .2);
  const rod = has(S, 'rod'); if (rod && c % 4 === 0) { const l = S.blocks.filter(b => !b.dead && b.y > 0 && b.k !== 'stone' && b.k !== 'pocket').sort((a, b) => b.y - a.y).slice(0, 2 + rod); let px = q.x, py = q.y; for (const b of l) { ev(S, 'bolt', { x: px, y: py, x2: b.x, y2: b.y }); hurt(S, b, S.dmg * 2.4, 'up'); px = b.x; py = b.y; } }
  const pz = has(S, 'padlaser'); if (pz && q.heat >= 2) { column(S, pad.x, S.dmg * 1.1 * pz, 'up', 20); ev(S, 'beam', { x: pad.x, y: PADY - 20, x2: pad.x, y2: 0, c: '#d86bff' }); } const rc = has(S, 'recoil'); if (rc && c % 9 === 0) { S.push = Math.max(S.push, 16 + 10 * rc); ev(S, 'push', { d: 20 }); }
}
export function pellet(S, x, y, ang, k, ty = 'plain', heat = 0, seek = 0) { const q = newBall(S, ty === 'seek' ? 'plain' : ty, x, y, ang, { tmp: 1, pel: 1, chg: 0, heat }); if (!q) return; q.r = q.r0 = 4.4; q.m = k * .62 * (has(S, 'swarm') ? 2 : 1); q.seek = seek || ty === 'seek' || has(S, 'swarm') ? 1 : 0; return q; }

/* ---------- урон ---------- */
export function hurt(S, b, d, src, o) {
  if (b.dead || b.k === 'stone' || b.k === 'pocket' || b.inv > 0 || !(d > 0)) return 0; if (b.k === 'bubble') { kill(S, b, src); return 0; }
  if (b.y < -HB) d *= .25; if (b.fz > 0) d *= 1.3; if (b.wk > 0) d *= 1.5; if (b.arm > 0) { b.arm = 0; ev(S, 'armor', { x: b.x, y: b.y }); return 0; } if (b.B) { d = bossHurt(S, b, d, src, o); if (!(d > 0)) return 0; } d *= S.bonus;
  if (b.k === 'sleep' && !b.st) wake(S, b); const r = Math.min(d, Math.max(0, b.hp)); S.st.dmg[src] = (S.st.dmg[src] || 0) + r; b.hp -= d; b.hit = .12; if (b.hp <= .5) kill(S, b, src); return r;
}
function wake(S, b) { b.st = 1; ev(S, 'wake', { x: b.x, y: b.y }); if (S.level?.goal === 'sleep') { S.woke++; S.shotsLeft = Math.max(0, S.shotsLeft - 1); } hopTo(S, b, b.x, b.y + CELL); }
const free = (S, x, y, me) => x > 20 && x < W - 20 && y < LINE - 20 && !S.blocks.some(b => b !== me && !b.dead && Math.abs(b.x - x) < CELL * .7 && Math.abs(b.y - y) < CELL * .7);
function hopTo(S, b, x, y) { if (!free(S, x, y, b)) return false; ev(S, 'hop', { id: b.id, x: b.x, y: b.y, x2: x, y2: y }); b.jx = x - b.x; b.jy = y - b.y; b.jt = .28; return true; }
export function kill(S, b, src) {
  if (b.dead) return; b.dead = true; b.hp = 0; const K = KINDS[b.k], pt = K.pt, above = b.y < S.topY + 30 && S.topY > 60; S.kills++; if (b.k !== 'chick' && b.k !== 'bubble') S.st.kill++; if (pt) { addCombo(S, 1); gauge(S, NUM.gaugeKill); }
  const pts = Math.round((6 + S.wave * 1.2 + S.turnN * .5) * pt * S.mult * (S.rule.score || 1) * (src === 'rain' && lvl(S, 'rain') >= 5 ? 2 : 1) * (S.flipT > 0 ? 2 : 1)); S.score += pts; ev(S, 'kill', { x: b.x, y: b.y, k: b.k, hp: b.max, sz: b.sz, pts, id: b.id, o: b.o, el: b.el, src, boss: b.B ? b.B.k : 0 });
  if (b.wv && !b.B) { S.alive[b.wv]--; if (S.alive[b.wv] <= 0) later(S, .02, 'done', b.wv); }
  if (b.held) { for (const h of b.held) { const q = newBall(S, h.ty, b.x, b.y, S.rnd() * TAU, { heat: 3, rx: h.rx, tmp: h.tmp }); if (q) q.cat = h.cat; } ev(S, 'free', { x: b.x, y: b.y }); }
  if (S.quiet2) return; const w = Math.max(1, b.wv || S.wave || 1), base = b.max;
  switch (b.k) {
    case 'bubble': S.found = (S.found || 0) + 1; S.got += S.level?.goal === 'bubble' ? 1 : 0; if (S.mode === 'abyss') S.vol++; else if (!S.level) refresh(S); ev(S, 'extra', { x: b.x, y: b.y }); break;
    case 'bomb': later(S, .07, 'boom', { x: b.x, y: b.y, r: 92, d: Math.max(base * 1.1, S.dmg * 3), src: 'bomb', c: '#ff8a3a' }); break;
    case 'laser': later(S, .05, 'line', { x: b.x, y: b.y, o: b.o, d: Math.max(base * .95, S.dmg * 2.5) }); break;
    case 'doll': if (b.st > 0) spawnIn(S, b, 'doll', .72, .62, b.st - 1); break;
    case 'chest': { const c = Math.round((6 + w * .8) * coinK(S)); S.coins += c; ev(S, 'coin', { x: b.x, y: b.y, n: c }); if (S.rnd() < .12) { S.gems++; ev(S, 'gem', { x: b.x, y: b.y }); } if (has(S, 'piggy')) S.bonus += .03; break; }
    case 'mama': for (const c of S.blocks) if (c.k === 'chick' && !c.dead && c.st === b.id) { c.hp *= .4; c.st = 0; ev(S, 'scare', { id: c.id }); } break;
    case 'key': S.got++; break;
    case 'cube': if (b.st === 1 && !S.level) spawnIn(S, b, 'cube', .7, .45, 0); break;
  }
  if (b.mark || b.crown) later(S, .06, 'boom', { x: b.x, y: b.y, r: b.crown ? 130 : 100, d: base * (b.crown ? 1 : .8), src: 'up', c: '#ffd23c' });
  if (b.k !== 'chick' && b.k !== 'bubble') {
    const pc = has(S, 'popcorn'); if (pc && S.kills % (11 - 3 * pc) === 0) later(S, .05, 'boom', { x: b.x, y: b.y, r: 90, d: base * .7, src: 'up', c: '#ffe08a' }); const cr = has(S, 'crumbs'); if (cr && S.kills % 3 === 0) for (let i = 0; i < 2 + cr; i++) pellet(S, b.x, b.y, S.rnd() * TAU, .55, 'plain', 1);
    const dm = has(S, 'domino'); if (dm) { let n = null; for (const c of S.blocks) if (!c.dead && Math.abs(c.x - b.x) < 20 && c.y < b.y - 20 && c.y > b.y - 80) n = c; if (n) later(S, .05, 'dom', { id: n.id, d: base * .4 * dm, x: b.x, y: b.y }); }
    if (src === 'fire' && lvl(S, 'fire') >= 3 && b.bn > 0) for (const c of S.blocks) if (!c.dead && Math.hypot(c.x - b.x, c.y - b.y) < 82) ignite(S, c, b.bd * .8); if (src === 'ice' && lvl(S, 'ice') >= 3 && b.fz > 0) for (let i = 0; i < 3; i++) pellet(S, b.x, b.y, S.rnd() * TAU, .5, 'ice');
    if (src === 'vamp' && lvl(S, 'vamp') >= 5) { S.blood = (S.blood || 0) + 1; if (S.blood % 70 === 0 && S.hearts < S.heartsMax) { S.hearts++; ev(S, 'heart', { up: 1, x: b.x, y: b.y }); } }
  }
}
const spawnIn = (S, b, k, sz, hp, st) => { const c = mk(S, k, b.x, b.y, b.max * hp, { sz: b.sz * sz, st, wv: b.wv && !b.B ? b.wv : 0, inv: .1, sway: b.sway }); c.bx = b.bx; ev(S, 'pop', { id: c.id }); };
export function boom(S, x, y, r, d, src, c) { ev(S, 'boom', { x, y, r, c: c || '#ffb25a' }); for (const b of S.blocks) { if (b.dead) continue; const e = Math.hypot(b.x - x, b.y - y) - b.hx * .8; if (e < r) hurt(S, b, d * (e < r * .45 ? 1 : .65), src); } }
export function column(S, x, d, src, w = 12) { for (const b of S.blocks) if (!b.dead && Math.abs(b.x - x) < b.hx + w * .5) hurt(S, b, d, src); }
export function rowHit(S, y, d, src, w = 12) { for (const b of S.blocks) if (!b.dead && Math.abs(b.y - y) < b.hy + w * .5) hurt(S, b, d, src); }
export function ignite(S, b, dps) { if (b.k === 'stone' || b.k === 'pocket' || b.dead) return; if (b.k === 'ice') dps *= 1.6; b.bn = 3; b.bd = Math.min(Math.max(b.bd * .6 + dps, dps), dps * 3.5); }
export function freeze(S, b, t) { if (b.k === 'stone' || b.k === 'pocket' || b.dead) return; if (b.B) t *= .4; if (b.fz <= 0) ev(S, 'freeze', { x: b.x, y: b.y, id: b.id }); b.fz = Math.max(b.fz, t); }
export function chain(S, x, y, n, d, src, first, only) {
  const used = new Set(first ? [first.id] : []); let px = x, py = y; for (let i = 0; i < n; i++) { let t = null, m = 175; for (const b of S.blocks) { if (b.dead || used.has(b.id) || b.k === 'stone' || b.k === 'pocket' || b.k === 'bubble' || b.y < -10 || only === 'frozen' && b.fz <= 0) continue; const e = Math.hypot(b.x - px, b.y - py); if (e < m) { m = e; t = b; } } if (!t) break; used.add(t.id); ev(S, 'bolt', { x: px, y: py, x2: t.x, y2: t.y }); px = t.x; py = t.y; hurt(S, t, d * .94 ** i, src); }
}
export function hole(S, x, y, r, t, k, src, end) { if (S.holes.length > 5) S.holes.shift(); S.holes.push({ x, y, r, t, t0: t, k, src, end: end || 0, tick: 0 }); ev(S, 'hole', { x, y, r }); }
// луч от точки вдоль направления сквозь все блоки
function beam(S, x, y, dx, dy, d, src, w, not) { const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; for (const b of S.blocks) { if (b.dead || b === not) continue; const a = (b.x - x) * dx + (b.y - y) * dy; if (a < 0) continue; const e = Math.abs((b.x - x) * dy - (b.y - y) * dx); if (e < b.hx * .9 + w) hurt(S, b, d, src); } let t = 1200; if (dx > 0) t = Math.min(t, (W - x) / dx); if (dx < 0) t = Math.min(t, -x / dx); if (dy < 0) t = Math.min(t, -y / dy); if (dy > 0) t = Math.min(t, (PADY - y) / dy); ev(S, 'beam', { x, y, x2: x + dx * t, y2: y + dy * t, c: '#ff4b6e' }); }

/* ---------- реакции ---------- */
export function doReact(S, R, q, b, D, k0 = 1) {
  const x = b.x, y = b.y, src = q.ty; S.st.react_n++; S.st.react[R.id] = (S.st.react[R.id] || 0) + 1; addCombo(S, 1); ev(S, 'react', { id: R.id, n: R.n, c: R.c, x: q.x, y: q.y }); const k = (R.a === R.b && has(S, 'resonance') ? 2 : 1) * k0;
  for (const [op, a, c, e] of R.op) switch (op) {
    case 'hit': hurt(S, b, D * a * k, src); break; case 'boom': boom(S, x, y, a, D * c * k, src, R.c); break; case 'chain': chain(S, x, y, a, D * c * k, src, b, e); break;
    case 'freeze': for (const z of S.blocks) if (!z.dead && Math.hypot(z.x - x, z.y - y) < a) freeze(S, z, c * (k > 1 ? 1.5 : 1)); ev(S, 'frost', { x, y, r: a }); break;
    case 'burn': for (const z of S.blocks) if (!z.dead && Math.hypot(z.x - x, z.y - y) < a) ignite(S, z, D * c * .45 * k); ev(S, 'flame', { x, y, r: a }); break;
    case 'pel': for (let i = 0; i < a; i++) pellet(S, q.x, q.y, Math.atan2(q.vx, -q.vy) + (i - (a - 1) / 2) * .32 + (S.rnd() - .5) * .2, c * k * 1.1, e || 'plain', Math.max(0, q.heat - 1), e === 'seek' ? 1 : 0); break;
    case 'row': rowHit(S, y, D * a * k, src); ev(S, 'beam', { x: 0, y, x2: W, y2: y, c: R.c }); break; case 'col': column(S, x, D * a * k, src); ev(S, 'beam', { x, y: PADY - 30, x2: x, y2: 0, c: R.c }); break;
    case 'cols': for (let i = 0; i < a; i++) { const cx = x + (i - (a - 1) / 2) * CELL; if (cx > 0 && cx < W) { column(S, cx, D * c * k, src, 2); ev(S, 'beam', { x: cx, y: PADY - 30, x2: cx, y2: 0, c: R.c }); } } break;
    case 'hole': hole(S, x, y, a * (k > 1 ? 1.25 : 1), c, e * D * k, src); break; case 'push': S.push = Math.min(40, S.push + a * k); ev(S, 'push', { d: a }); break; case 'gauge': gauge(S, a * k); break;
    case 'weak': for (const z of S.blocks) if (!z.dead && Math.hypot(z.x - x, z.y - y) < a) z.wk = Math.max(z.wk, c); ev(S, 'goo', { x, y, r: a }); break; case 'clone': for (let i = 0; i < k; i++) newBall(S, q.ty, q.x, q.y, Math.atan2(q.vx, -q.vy) + .5 - i, { tmp: 1, heat: q.heat, chg: 0, rx: q.rx }); break;
    case 'heat': heatUp(S, q, 1); break; case 'exec': for (const z of S.blocks) if (!z.dead && !z.B && z.hp < z.max * a * (k > 1 ? 1.4 : 1) && Math.hypot(z.x - x, z.y - y) < 120) { ev(S, 'drain', { x: z.x, y: z.y, x2: q.x, y2: q.y }); hurt(S, z, z.hp + 1, src); } break;
    case 'slow': S.slowT = Math.max(S.slowT, a); break; case 'pierce': q.prc += a * k; break; case 'seek': q.sk = 1; break; case 'score': { const p = Math.round((10 + S.wave * 2) * a * S.mult); S.score += p; break; }
    case 'shatter': for (const z of S.blocks) if (!z.dead && z.fz > 0 && Math.hypot(z.x - x, z.y - y) < a) hurt(S, z, D * c * k, src); ev(S, 'shatter', { x, y, r: a }); break; case 'any': { const l = RLIST.filter(r => r.a !== 'rain' && r.b !== 'rain'); doReact(S, S.rnd.pick(l), q, b, D, k); break; }
  }
}

/* ---------- удар шарика о блок: вернуть true, если шарик пролетает насквозь ---------- */
function strike(S, q, b, nx, ny, corner) {
  if (b.k === 'bubble') { kill(S, b, q.ty); return true; }
  if (b.k === 'pocket') { ev(S, 'pocket', { x: b.x, y: b.y }); S.got++; b.hit = .2; q.gone = 1; return true; }
  if (b.k === 'twin' && b.tw && !(q.gd > S.t)) { const o = S.blocks.find(z => z.id === b.tw && !z.dead); if (o && o.y > 0) { q.gd = S.t + .25; const d = damage(S, q, b); hurt(S, b, d * .7, q.ty); hurt(S, o, d * .7, q.ty); q.x = o.x; q.y = o.y; q.s1 = o.id; q.s2 = b.id; ev(S, 'warp', { x: b.x, y: b.y, x2: o.x, y2: o.y }); hitFx(S, q, b, d, 0, 0); return true; } }
  if (b.k === 'knight' && b.st >= 0) { const sx = [0, -1, 0, 1][b.o], sy = [1, 0, -1, 0][b.o]; if (nx * sx + ny * sy > .5) { if (q.heat >= 3 || q.ty === 'heavy' && q.l >= 5) { b.st = -1; ev(S, 'shield', { x: b.x + sx * 26, y: b.y + sy * 26, br: 1 }); } else { ev(S, 'shield', { x: q.x, y: q.y, br: 0 }); b.hit = .06; q.n = 0; return false; } } }
  if (b.k === 'thief' && !b.held && !q.tmp && !q.foe && S.balls.length > 1) { b.held = [{ ty: q.ty, rx: q.rx, tmp: 0, cat: q.cat }]; q.gone = 2; ev(S, 'steal', { x: b.x, y: b.y, id: b.id }); hurt(S, b, damage(S, q, b), q.ty); return true; }
  if (b.B) { const r = bossHit(S, b, q, nx, ny); if (r === 1) return false; if (r === 2) return true; }
  if (b.k === 'mirror') { q.retro = 1; ev(S, 'mirror', { x: q.x, y: q.y }); }
  let d = damage(S, q, b); if (corner && has(S, 'corner')) { d *= 1 + 1.5 * has(S, 'corner'); ev(S, 'crit', { x: q.x, y: q.y }); } if (b.k === 'ice') { if (q.heat >= 2 || q.ty === 'fire') d *= 2; else d *= .7; if (q.heat > 0) { q.heat--; ev(S, 'cool', { x: q.x, y: q.y }); } }
  q.n++; S.hits++; if (q.ty === 'plain' && q.l >= 3 && q.n % 5 === 0) { d *= 3; ev(S, 'crit', { x: q.x, y: q.y }); } const jp = has(S, 'jackpot'); if (jp && S.hits % (50 - 10 * jp) === 0) { d *= 12; ev(S, 'jackpot', { x: b.x, y: b.y }); rowHit(S, b.y, d * .25, 'up'); }
  if (has(S, 'hello') && !b.met) { d *= 1 + 2 * has(S, 'hello'); } b.met = 1; if (S.topY > 60 && q.y < S.topY - 4 && !q.pel) { q.casc++; if (q.casc === 3 || q.casc === 7 || q.casc % 12 === 0) { S.st.casc++; gauge(S, 3); addCombo(S, 2); ev(S, 'cascade', { x: q.x, y: q.y, n: q.casc }); } }
  const sn = has(S, 'snow'); if (sn && !q.pel) q.r = Math.min(q.r0 * 1.9, q.r * (1 + .05 * sn)); hitFx(S, q, b, d, nx, ny);
  if (q.over) { boom(S, b.x, b.y, 78, d * .75 * q.over, q.ty, '#d86bff'); q.over = 0; }
  const charged = q.chg > 0 && q.rx; if (charged) { q.chg--; const c2 = has(S, 'catalyst'); if (c2 && q.chg === 0 && (q.c2 = (q.c2 || 0) + 1) <= c2) q.chg = 1; else q.c2 = 0; const a = q.rx[0], c = q.rx[1], R = a && c ? (q.rk % 2 ? c : a) : a || c; q.rk++; if (R) doReact(S, R, q, b, q.pel || q.main ? d * 2.4 : d); }
  effect(S, q, b, d); const r = hurt(S, b, d, q.ty); if (b.dead) { if (q.ty === 'heavy') return true; } if (q.prc > 0) { q.prc--; return true; } if (q.back) return true; if (b.dead && q.ty === 'boom' && q.l >= 3) return true; return false;
}
export function damage(S, q, b) {
  let d = S.dmg * q.m * HEAT[q.heat]; const sn = has(S, 'snow'); if (sn && !q.pel) d *= 1 + .09 * sn * Math.min(12, q.n); if (q.ty === 'plain') d *= 1 + .09 * Math.min(14, q.n); if (q.wall) d *= 1 + .25 * has(S, 'rubber') * Math.min(6, q.wall); if (q.y < S.topY && has(S, 'above')) d *= 1 + has(S, 'above'); if (has(S, 'feather')) d *= 1.15; if (q.ty === 'rain' && q.l >= 3) d *= 1 + .05 * S.mult; if (q.back && q.l >= 3) d *= 1.6; if (S.mode === 'path' || S.mode === 'abyss') d *= 1; if (S.boost > 0) d *= 1.25; return d;
}
const hitFx = (S, q, b, d, nx, ny) => ev(S, 'hit', { x: q.x, y: q.y, nx, ny, d, h: q.heat, id: b.id, k: b.k, ty: q.ty, p: q.pel ? 1 : 0 });
function effect(S, q, b, d) {
  let ty = q.ty; const L = q.l, m = q.pel ? .35 : 1; if (ty === 'rain') { ty = ['fire', 'ice', 'storm', 'laser'][q.n % 4]; d *= .75; }
  switch (ty) {
    case 'fire': ignite(S, b, d * .42 * m * (1 + .12 * (L - 1)) * (L >= 5 && q.heat >= 2 ? 2 : 1)); break;
    case 'ice': freeze(S, b, 1.5 + .2 * L); if (L >= 5 && !q.pel) for (const z of S.blocks) if (!z.dead && z !== b && Math.hypot(z.x - b.x, z.y - b.y) < 64) freeze(S, z, 1.2); break;
    case 'heavy': if (L >= 3) S.push = Math.min(30, S.push + 1.6); break;
    case 'storm': if (!q.pel || S.rnd() < .4) chain(S, b.x, b.y, L >= 3 ? 4 : 2, d * .55, q.ty, b); if (L >= 5 && !b.dead) hurt(S, b, d * .4, q.ty); break;
    case 'glue': if (!q.stuck && !q.pel) { q.stuck = b.id; q.stT = .55; q.sx = q.x - b.x; q.sy = q.y - b.y; q.tk = 0; if (L >= 5) b.wk = Math.max(b.wk, 3); ev(S, 'stick', { x: q.x, y: q.y }); } break;
    case 'laser': if (q.zap <= S.t) { q.zap = S.t + .12; const sp = Math.hypot(q.vx, q.vy) || 1; const w = L >= 3 ? 9 : 2, k = (L >= 3 ? .62 : .5); beam(S, b.x, b.y, q.ivx ?? q.vx, q.ivy ?? q.vy, d * k, q.ty, w, b); if (L >= 5) beam(S, b.x, b.y, -(q.ivy ?? q.vy), q.ivx ?? q.vx, d * k * .7, q.ty, w, b); } break;
    case 'vamp': gauge(S, .45 * m * (1 + .1 * L)); if (L >= 3 && !b.B && !b.dead && b.hp < b.max * .12) hurt(S, b, b.hp + 1, 'vamp'); break;
    case 'hole': if (!q.holed || q.holed < q.cat + 1) { q.holed = q.cat + 1; hole(S, b.x, b.y, 62 + 3 * L, L >= 3 ? 1.3 : .95, d * .42, q.ty, L >= 5 ? d * 1.2 : 0); } break;
  }
}

/* ---------- полёт ---------- */
function ballStep(S, q, dt) {
  q.age += dt; q.life += dt; if (q.pel && (q.age > 3.6 || q.n > 9 + 3 * has(S, 'swarm'))) { q.gone = 1; return; } const flip = S.flipT > 0, turn = S.turn;
  if (q.stuck) { const b = S.blocks.find(z => z.id === q.stuck && !z.dead); if (b) { q.x = clamp(b.x + q.sx, S.L + q.r, S.R - q.r); q.y = Math.max(q.r, b.y + q.sy); q.stT -= dt; q.tk -= dt; if (q.tk <= 0) { q.tk = .14; hurt(S, b, S.dmg * q.m * HEAT[q.heat] * .42, 'glue'); ev(S, 'sting', { x: q.x, y: q.y }); } if (q.stT > 0) return; boom(S, q.x, q.y, q.l >= 3 ? 80 : 58, S.dmg * q.m * HEAT[q.heat] * .85, 'glue', '#ff6fd0'); if (!b.dead) { q.s1 = 0; } } q.stuck = 0; q.stk = S.t + .1; const a = b && !b.dead ? Math.atan2(q.sy, q.sx) : Math.atan2(q.vy, q.vx), sp = q.spd * .95; if (b && !b.dead) { q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; } }
  if (q.age > (turn ? 9 : 15) && !flip) q.tired = 1; if (q.back && q.y > PADY - 26) q.back = 0; if (q.back) { const dx = S.pad.x - q.x, dy = PADY - q.y, L = Math.hypot(dx, dy) || 1, k = 1 - Math.exp(-3.2 * dt), sp = q.spd; q.vx += (dx / L * sp - q.vx) * k; q.vy += (dy / L * sp - q.vy) * k; }
  else if (q.ty === 'boom' && !q.boomed && !flip && !q.pel && (q.age > .95 || q.n >= 4) && q.vy < 60 && q.y < 520) { q.back = 1; q.boomed = 1; q.s1 = q.s2 = 0; ev(S, 'back', { x: q.x, y: q.y }); }
  if (q.seek || q.sk) { let t = null, m = q.sk ? 1e9 : 200; if (q.sk) { for (const b of S.blocks) if (!b.dead && b.k !== 'stone' && b.y > -10) { const e = -b.y; if (e < m) { m = e; t = b; } } } else for (const b of S.blocks) if (!b.dead && b.k !== 'stone' && b.id !== q.last && b.y > -10) { const e = Math.hypot(b.x - q.x, b.y - q.y); if (e < m) { m = e; t = b; } } if (t) { const sp = Math.hypot(q.vx, q.vy) || 1, a = Math.atan2(t.y - q.y, t.x - q.x); if (q.sk) { q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; } else { const k = 1 - Math.exp(-4 * dt); q.vx += (Math.cos(a) * sp - q.vx) * k; q.vy += (Math.sin(a) * sp - q.vy) * k; } } q.sk = 0; }
  if (flip) q.vy -= NUM.flipGrav * dt; else if (!turn && !q.back) { let g = NUM.grav * (S.rule.grav || 1) * (BALLS[q.ty].g || 1); if (has(S, 'feather') && q.vy > 0 && q.y > 440) { g = 0; if (q.vy > 330) q.vy -= 900 * dt; } q.vy += g * dt; q.vx += S.wind * dt; const sp = Math.hypot(q.vx, q.vy) || 1, hs = q.spd * (1 + .05 * q.heat), want = Math.sqrt(Math.max(hs * hs - 2 * NUM.grav * (PADY - q.y), 90000)), k = 1 + (want / sp - 1) * Math.min(1, (has(S, 'feather') && q.vy > 0 && q.y > 440 ? 0 : 2) * dt); q.vx *= k; q.vy *= k; }
  if (!q.tired) for (const b of S.mags) { const dx = b.x - q.x, dy = b.y - q.y, d = Math.hypot(dx, dy); if (d < 150 && d > 20) { const f = 900 * (1 - d / 150) * dt; q.vx += dx / d * f; q.vy += dy / d * f; } }
  if (!q.tired) for (const h of S.holes) { const dx = h.x - q.x, dy = h.y - q.y, d = Math.hypot(dx, dy); if (d < h.r * 2.1 && d > 8) { const f = 2600 * (1 - d / (h.r * 2.1)) * dt; q.vx += dx / d * f; q.vy += dy / d * f; } }
  const mp = has(S, 'magnet'); if (mp && !turn && !flip && q.vy > 0 && q.y > PADY - 170) { const p = S.pad, dx = p.x - q.x; if (Math.abs(dx) < p.w / 2 + 30 + 22 * mp) q.vx += clamp(dx * 14, -900, 900) * dt * mp; }
  let vv = Math.hypot(q.vx, q.vy), cap = flip ? 1150 : 1000; if (vv > cap) { q.vx *= cap / vv; q.vy *= cap / vv; }
  if (q.foe) { q.y += q.vy * dt; q.x += q.vx * dt; if (q.x < q.r) { q.x = q.r; q.vx = Math.abs(q.vx); } if (q.x > W - q.r) { q.x = W - q.r; q.vx = -Math.abs(q.vx); } if (q.y > PADY - q.r) { if (!grab(S, q)) { S.pad.stun = .9; ev(S, 'stun', { x: q.x }); q.gone = 3; } } return; }
  let rem = dt * (S.slowZone && Math.hypot(q.x - S.slowZone.x, q.y - S.slowZone.y) < S.slowZone.r ? .4 : 1); const r = q.r, Lw = S.L + r, Rw = S.R - r, solid = !q.tired && !(q.gh > S.t) && q.y < S.bLow && q.y > S.bTop;
  // выталкивание: блоки движутся сами
  if (solid) { let over = 0; for (const b of S.blocks) { if (b.dead || b.off || b.id === q.s1 || b.id === q.s2 || Math.abs(b.x - q.x) > b.hx + r || Math.abs(b.y - q.y) > b.hy + r) continue; const d = pen(b, q.x, q.y, r); if (d > 0) { q.x += HIT.nx * (d + .02); q.y += HIT.ny * (d + .02); over++; if (d > 1.5) q.jam++; } }
    for (const B of S.bosses) for (const a of B.arcs) { const d = penArc(q.x - B.x, q.y - B.y, a.r, a.th, a.a, a.s, r); if (d > 0) { q.x += HIT.nx * (d + .02); q.y += HIT.ny * (d + .02); over++; } } if (!over) q.jam = 0; else if (q.jam > 5) { q.gh = S.t + .1; q.jam = 0; }
    if (q.s1 || q.s2) for (const w of ['s1', 's2']) if (q[w]) { const b = S.blocks.find(z => z.id === q[w]); if (!b || b.dead || pen(b, q.x, q.y, r) <= 0) q[w] = 0; } }
  if (q.x < Lw) { q.x = Lw; if (q.vx < 0) q.vx = -q.vx; } else if (q.x > Rw) { q.x = Rw; if (q.vx > 0) q.vx = -q.vx; } if (q.y < r) { q.y = r; if (q.vy < 0) q.vy = -q.vy; }
  for (let it = 0; it < 10 && rem > 1e-7; it++) {
    const dx = q.vx * rem, dy = q.vy * rem; let T = 1.0001, nx = 0, ny = 0, hb = null, w = 0, cn = false, arc = null; if (dx < 0 && q.x + dx < Lw) { const t = (Lw - q.x) / dx; if (t < T) { T = t; nx = 1; ny = 0; w = 1; } } if (dx > 0 && q.x + dx > Rw) { const t = (Rw - q.x) / dx; if (t < T) { T = t; nx = -1; ny = 0; w = 1; } } if (dy < 0 && q.y + dy < r) { const t = (r - q.y) / dy; if (t < T) { T = t; nx = 0; ny = 1; w = 2; } }
    if (dy > 0 && q.y <= PADY - r && q.y + dy > PADY - r) { const t = (PADY - r - q.y) / dy; if (t < T && (flip || near(S, q.x + dx * t, r))) { T = t; nx = 0; ny = -1; w = 3; } }
    if (solid) {
      const x0 = Math.min(q.x, q.x + dx) - r, x1 = Math.max(q.x, q.x + dx) + r, y0 = Math.min(q.y, q.y + dy) - r, y1 = Math.max(q.y, q.y + dy) + r, l = S.blocks;
      for (let i = 0; i < l.length; i++) { const b = l[i]; if (b.x + b.hx < x0 || b.x - b.hx > x1 || b.y + b.hy < y0 || b.y - b.hy > y1 || b.dead || b.off || b.id === q.s1 || b.id === q.s2) continue; if (sweep(b, q.x, q.y, dx, dy, r) && HIT.t < T) { T = HIT.t; nx = HIT.nx; ny = HIT.ny; cn = HIT.corner; hb = b; w = 0; arc = null; } }
      for (const B of S.bosses) for (const a of B.arcs) if (swArc(q.x - B.x, q.y - B.y, dx, dy, a.r, a.th, a.a, a.s, r) && HIT.t < T) { T = HIT.t; nx = HIT.nx; ny = HIT.ny; hb = null; arc = B; w = 4; }
    }
    if (T > 1) { q.x += dx; q.y += dy; break; } q.x += dx * T; q.y += dy * T; rem *= 1 - T; q.ivx = q.vx; q.ivy = q.vy;
    if (hb) { q.last = hb.id; if (strike(S, q, hb, nx, ny, cn)) { if (q.gone) return; if (!hb.dead && q.s1 !== hb.id && q.s2 !== hb.id) { q.s2 = q.s1; q.s1 = hb.id; } continue; } if (q.gone) return; if (q.stuck) return; }
    q.x += nx * .012; q.y += ny * .012; if (w === 3) { if (flip) { q.vy = -Math.abs(q.vy); continue; } grab(S, q); if (S.balls.length > 160) return; continue; }
    const vn = q.vx * nx + q.vy * ny; if (vn < 0) { if (q.retro) { const a = (S.rnd() - .5) * .06, c = Math.cos(a), s = Math.sin(a), vx = -q.vx, vy = -q.vy; q.vx = vx * c - vy * s; q.vy = vx * s + vy * c; } else { q.vx -= 2 * vn * nx; q.vy -= 2 * vn * ny; } } q.retro = 0;
    if (w === 1) { q.wall++; if (has(S, 'bank') && q.wall === 1) q.chg = Math.max(q.chg, 1); if (turn && Math.abs(q.vy) < .07 * vv) { q.flat = (q.flat || 0) + 1; if (q.flat > 5) { q.vy += .12 * vv; q.flat = 0; } } ev(S, 'wall', { x: q.x + (nx < 0 ? r : -r), y: q.y, h: q.heat }); }
    if (w === 2) { if (flip) { const a = (S.rnd() - .5) * 2.1, sp = 560 + S.rnd() * 420; q.vx = Math.sin(a) * sp; q.vy = Math.cos(a) * sp; q.s1 = q.s2 = 0; } if (has(S, 'ceiling') && !q.ceil && !q.pel) { q.ceil = 1; heatUp(S, q, 1); } ev(S, 'ceil', { x: q.x, h: q.heat }); } if (w === 4) { q.ivx = 0; ev(S, 'shield', { x: q.x, y: q.y, br: 0 }); }
  }
  if (q.vx !== q.vx || q.x !== q.x) { q.gone = 1; S.st.nan = 1; return; }
  if (!flip && q.vy > 0 && q.y > PADY - r && q.y < PADY + 15 && near(S, q.x, -4)) { grab(S, q); }
  if (q.y > (turn ? PADY + 26 : H + 12)) lost(S, q);
}
const near = (S, x, r) => { if (S.nocatch) return false; const p = S.pad, m = S.magnet + r * .5; return Math.abs(x - p.x) <= p.w / 2 + m || S.pad2 && Math.abs(x - S.pad2.x) <= S.pad2.w / 2 + m * .7; };
function grab(S, q) {
  if (S.nocatch || S.pad.stun > 0 && !q.foe) return false; if (S.turn && q.cat >= NUM.turnCat || q.tired) { if (S.turn) { q.gone = 4; } else if (q.tired) { q.tired = 0; } else return false; if (q.gone) return true; }
  const p = S.pad, m = S.magnet + q.r * .5; if (Math.abs(q.x - p.x) <= p.w / 2 + m) { caught(S, q, p); return true; } const z = S.pad2; if (z && Math.abs(q.x - z.x) <= z.w / 2 + m * .7) { caught(S, q, z, 1); return true; } return false;
}
function lost(S, q) {
  const n = has(S, 'net'); if (n && !S.turn && (S.netT || 0) <= S.t && !q.pel) { S.netT = S.t + 5.5 - 1.5 * n; q.y = PADY + 10; const a = (S.rnd() - .5) * .8; q.vx = Math.sin(a) * q.spd; q.vy = -Math.cos(a) * q.spd; q.age = 0; q.s1 = q.s2 = 0; q.tired = 0; q.chg = 1; ev(S, 'net', { x: q.x }); return; }
  q.gone = 1; if (q.tmp) return; if (!S.turn) { S.row = 0; S.st.miss++; } ev(S, 'miss', { x: q.x, h: q.heat, ty: q.ty });
}

/* ---------- блоки ---------- */
function act(S, b) { // повадка: по таймеру в «Натиске», раз в ход в пошаговых
  const q = S.rnd; switch (b.k) {
    case 'hop': { const l = q.shuffle([[1, 0], [-1, 0], [1, 1], [-1, 1], [0, 1]]); for (const [i, j] of l) if (hopTo(S, b, b.x + i * CELL, b.y + j * CELL)) break; break; }
    case 'knight': if (b.st >= 0) { b.o = q() < .55 ? 0 : (b.o + 1) % 4; ev(S, 'turn', { id: b.id }); } break;
    case 'medic': { let n = 0; for (const c of S.blocks) if (c !== b && !c.dead && c.hp < c.max && c.k !== 'stone' && Math.hypot(c.x - b.x, c.y - b.y) < 96) { c.hp = Math.min(c.max, c.hp + c.max * (c.B ? .012 : .14)); n++; ev(S, 'heal', { x: c.x, y: c.y, x2: b.x, y2: b.y }); } break; }
    case 'mama': { const n = S.blocks.filter(c => c.k === 'chick' && c.st === b.id && !c.dead).length; if (n < 3 && b.y > 20) for (const [i, j] of q.shuffle([[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]])) if (free(S, b.x + i * CELL, b.y + j * CELL, b)) { const c = mk(S, 'chick', b.x, b.y, Math.max(3, b.max * .2), { st: b.id, wv: b.wv, inv: .25 }); c.jx = i * CELL; c.jy = j * CELL; c.jt = .3; ev(S, 'egg', { x: b.x, y: b.y }); break; } break; }
    case 'volcano': if (b.y > 30) { b.st = .5; ev(S, 'puff', { id: b.id, x: b.x, y: b.y }); } break;
    case 'ghost': b.off = b.off ? 0 : 1; ev(S, 'phase', { id: b.id, off: b.off }); break;
  }
}
function blocksStep(S, dt) {
  const turn = S.turn, l = S.blocks; let low = -1e9, top = 1e9, fz = 0, n = 0, dr = 0; S.mags.length = 0;
  for (const b of l) { if (b.dead) continue; if (b.k === 'magnet' && b.y > 0 && b.fz <= 0) S.mags.push(b); if (b.B || b.k === 'pocket') continue; if (b.y > -CELL) { n++; if (b.fz > 0) fz++; } if (b.k === 'drum' && b.y > -20 && b.fz <= 0) dr++; if (b.y > low) low = b.y; if (b.y > 8 && b.y < top) top = b.y; }
  S.topY = top < 1e8 ? top - 26 : -1; S.lowY = low; let dy = 0, haste = 1; S.rageT = (S.rageT || 0) + (turn || !n && !S.bosses.length ? 0 : dt); const R0 = S.duel ? NUM.rageD : S.bosses.length ? NUM.rageB : NUM.rage, rage = S.rage = turn ? 0 : Math.max(0, S.rageT - R0) / 40; if (rage > 0 && !S.raged) { S.raged = 1; ev(S, 'rage', {}); }
  if (!turn) {
    for (const k in S.waves) if (S.waves[k].haste > 1 && S.alive[k] > 0) haste = S.waves[k].haste; const creep = NUM.v(Math.max(1, S.wave)) * haste * (1 + .45 * Math.min(2, dr)); let v = creep; if (n && S.lowY + HB < 205 && !S.bosses.length) v = NUM.sprint; else { const p = S.beat % 1; v = p < .5 ? creep * 2 * (1 - Math.cos(p * 4 * Math.PI)) : 0; if (has(S, 'breath') && low + HB > LINE - 110) v *= .5; }
    v *= 1 + rage; v *= 1 - .65 * (n ? fz / n : 0) / (1 + rage); if (S.slowT > 0) v *= Math.min(1, .25 * (1 + rage)); if (S.flipT > 0) v *= .15; if (S.safeT > 0) v = 0; dy = v * dt; if (S.push > 0) { const u = Math.min(S.push, 340 * dt); S.push -= u; dy -= u / (1 + rage * 1.5); }
  } else if (S.march > 0) { const u = Math.min(S.march, CELL / .3 * dt); S.march -= u; dy = u; }
  const sw = Math.sin(S.t * .9) * CELL * .92;
  for (const b of l) {
    if (b.dead) continue; if (b.hit > 0) b.hit -= dt; if (b.inv > 0) b.inv -= dt; if (b.wk > 0) b.wk -= dt; const cold = b.fz > 0; if (cold) b.fz -= dt;
    if (b.bn > 0) { b.bn -= dt; b.a += dt; if (b.a > .25) { b.a = 0; hurt(S, b, b.bd * .25, 'fire'); if (b.dead) continue; } }
    if (b.B) continue; if (b.k !== 'pocket') b.y += dy; if (b.sway && !turn) { const t = b.bx + sw; b.x += clamp(t - b.x, -70 * dt, 70 * dt); }
    if (b.jt > 0) { const u = Math.min(1, dt / b.jt); b.x += b.jx * u; b.y += b.jy * u; b.bx += b.jx * u; b.jx *= 1 - u; b.jy *= 1 - u; b.jt -= dt; }
    if (b.k === 'volcano' && b.st > 0) { b.st -= dt; if (b.st <= 0 && !cold) { S.spits.push({ id: S.nid++, x: b.x, y: b.y + 30, vx: clamp((S.pad.x - b.x) * .25, -60, 60) + (S.rnd() - .5) * 60, vy: -120, r: 10, t: 0 }); ev(S, 'spit', { x: b.x, y: b.y + 24, id: b.id }); } }
    if (!turn && b.tm > 0 && !cold && b.y > -10) { b.tm -= dt; if (b.tm <= 0) { b.tm = KINDS[b.k].tm * S.rnd.range(.85, 1.2) * (b.k === 'ghost' ? (b.off ? 1 : .7) : 1); act(S, b); } }
    if (has(S, 'frost') && !b.froze && b.y + HB > LINE - 60 && !turn) { b.froze = 1; freeze(S, b, 3); for (const c of l) if (!c.dead && Math.abs(c.y - b.y) < 30) { c.froze = 1; freeze(S, c, 3); } S.slowT = Math.max(S.slowT, 1.6); }
    if (b.y + b.hy > LINE && b.k !== 'pocket' && b.k !== 'stone') S.breach = 1;
  }
}
export function startFlip(S, free) { if (S.flipT > 0 || !free && S.gauge < 100) return false; S.flipT = NUM.flipT + 1.5 * has(S, 'long'); S.flipD = S.flipT; S.gauge = 0; S.st.flip++; for (const q of S.balls) { if (q.vy > 0 && q.y > 300) q.vy *= -.4; q.tired = 0; q.back = 0; q.age = 0; if (q.foe) q.foe = 0; } S.spits.length = 0; ev(S, 'flip', { dur: S.flipT }); return true; }
function breach(S) {
  S.breach = 0; if (S.safeT > 0 || S.over) return;
  if (S.gauge >= 100 && !S.turn) { S.push = 95; S.safeT = .8; startFlip(S); ev(S, 'saved', {}); return; }
  S.hearts--; S.st.fell++; S.safeT = 1.2; S.combo = 0; S.mult = 1; ev(S, 'breach', { y: LINE, hearts: S.hearts });
  if (S.hearts <= 0 && has(S, 'phoenix') && !S.phx) { S.phx = 1; S.hearts = 1; startFlip(S, true); ev(S, 'phoenix', {}); }
  for (const b of S.blocks) if (!b.dead && !b.B && b.y > LINE - 135) { S.quiet2 = 1; kill(S, b, 'line'); S.quiet2 = 0; } S.push = S.turn ? 0 : 100; S.spits.length = 0;
  if (S.hearts <= 0) end(S, 'lose');
}
export function end(S, r) { if (S.over) return; S.over = r; ev(S, 'over', { r }); }

/* ---------- пошаговые режимы ---------- */
export function abyssRow(S, y) {
  const n = ++S.rowN || (S.rowN = 1), q = S.rnd, w = 1 + n * .55, ks = pool(w).filter(([k]) => k !== 'chest'), hp0 = NUM.ahp(n); if (n % 25 === 0) { const b = mk(S, 'cube', W / 2, y - 6, hp0 * 9, { el: 1, st: 0, sz: 1.96, guard: 1 }); b.hx = b.hy = 54; b.cr = 16; ev(S, 'guard', { n }); return; }
  const cells = []; for (let c = 0; c < COLS; c++) if (q() < .46 + Math.min(.26, n * .0024)) cells.push(c); if (!cells.length) cells.push(q.int(0, 6)); if (cells.length === 7) cells.splice(q.int(0, 6), 1); const lim = {}; const fr = [0, 1, 2, 3, 4, 5, 6].filter(c => !cells.includes(c));
  for (const c of cells) { let k = S.rule.force && q() < .4 ? S.rule.force : q.weighted(ks, ([k, v]) => v.g)[0]; if ((lim[k] = (lim[k] || 0) + 1) > 1 && !['cube', 'tri', 'bomb', 'ice', 'doll'].includes(k)) k = 'cube'; const o = {}; if (k === 'tri') o.o = q.int(0, 3); if (k === 'laser') o.o = q.int(0, 1); if (k === 'doll') o.st = 2; if (k === 'twin') k = 'hop'; mk(S, k, colX(c), y, hp0 * KINDS[k].hp * q.range(.8, 1.25) * (q() < .08 ? 2 : 1), o); }
  if (fr.length && (n % 2 === 1 || n < 8)) mk(S, 'bubble', colX(q.pick(fr)), y, 1); else if (fr.length && q() < .13) mk(S, 'chest', colX(q.pick(fr)), y, hp0 * 1.6);
}
export const CODE = { c: ['cube'], C: ['cube', { hp: 2 }], t: ['tri', { o: 0 }], y: ['tri', { o: 1 }], u: ['tri', { o: 2 }], i: ['tri', { o: 3 }], h: ['hop'], b: ['bomb'], n: ['knight', { o: 0 }], N: ['knight', { o: 1 }], M: ['knight', { o: 3 }], z: ['sleep'], d: ['doll', { st: 1 }], l: ['laser', { o: 0 }], L: ['laser', { o: 1 }], m: ['mama'], e: ['medic'], r: ['drum'], g: ['ghost'], v: ['volcano'], f: ['ice'], a: ['thief'], q: ['mirror'], x: ['stone'], s: ['chest'], k: ['key'], o: ['bubble'], O: ['pocket'], p: ['magnet'], w: ['twin'] };
function loadLevel(S, L) {
  if (L.boss) { bossSpawn(S, L.boss, L.hp, 0); return; } S.vol = L.vol; S.shotsLeft = L.shots; S.goal = L.goal; const tw = [];
  L.rows.forEach((r, j) => [...r].forEach((ch, c) => { const e = CODE[ch]; if (!e) return; const o = { ...(e[1] || {}) }, m = o.hp || 1; delete o.hp; const b = mk(S, e[0], colX(c), CELL * (j + .5) + 6, Math.max(1, L.hp * KINDS[e[0]].hp * m), o); if (b.k === 'twin') tw.push(b); if (b.k === 'key') S.need++; if (b.k === 'bubble' && L.goal === 'bubble') S.need++; }));
  for (let i = 0; i + 1 < tw.length; i += 2) { tw[i].tw = tw[i + 1].id; tw[i + 1].tw = tw[i].id; } if (L.goal === 'pocket') S.need = L.need || 3;
}
export function goalLeft(S) { const g = S.level?.goal; if (!g) return 1; if (g === 'keys' || g === 'bubble' || g === 'pocket') return Math.max(0, S.need - S.got); let n = 0; for (const b of S.blocks) if (!b.dead && !['stone', 'pocket', 'sleep', 'bubble'].includes(b.k)) n++; if (g === 'clear') for (const b of S.blocks) if (!b.dead && b.k === 'sleep') n++; return n; }
export function fire(S, ang) { if (S.phase !== 'aim' || S.over || S.choice) return false; S.phase = 'fly'; S.queue = S.vol; S.qAng = clamp(ang, -1.42, 1.42); S.qX = S.pad.x; S.cd = 0; S.flyT = 0; S.shotsLeft--; S.drum.i = 0; S.kills0 = S.kills; ev(S, 'volley', { n: S.vol }); return true; }
export function recall(S) { if (S.phase === 'fly') { S.queue = 0; for (const q of S.balls) { q.tired = 1; q.vx *= .2; q.vy = Math.abs(q.vy) + 500; } S.flyT = Math.max(S.flyT, NUM.turnMax); } }
function turnStep(S, dt, real) {
  if (S.phase === 'fly') {
    S.flyT += real; if (S.queue > 0) { S.cd -= dt; if (S.cd <= 0) { S.cd += .062; S.queue--; launch(S, S.drum.i, S.qAng, S.qX); S.drum.i = (S.drum.i + 1) % 6; S.drum.spin++; } } if (S.flyT > NUM.turnMax) recall(S);
    const w = S.level && goalLeft(S) === 0; if (w && !S.winT) { S.winT = .6; S.queue = 0; } if (S.winT) { S.winT -= dt; if (S.winT <= 0) { win(S); return; } }
    if (!S.queue && !S.balls.length && !S.holes.length && !S.later.length && S.flipT <= 0) { S.phase = 'step'; S.stepT = .42; S.turnN++; for (const b of S.blocks.slice()) if (!b.dead && b.fz <= 0) { if (KINDS[b.k].tm) act(S, b); } S.march = S.level ? (S.level.march ? CELL : 0) : CELL; if (S.mode === 'abyss') { abyssRow(S, -CELL * .5); const c = 1 + Math.floor(S.turnN / 10); S.score += Math.round(10 * S.turnN); if (S.turnN % 8 === 0) S.want.push(S.turnN % 32 === 0 ? 'boss' : 'wave'); S.coins += S.turnN % 2 ? 0 : Math.round(c * coinK(S)); } else if (!S.level.march) S.stepT = .15; if (goalLeft(S) > 0 && S.level && S.shotsLeft <= 0) { end(S, 'lose'); return; } ev(S, 'step', { n: S.turnN }); }
  } else if (S.phase === 'step') { S.stepT -= dt; if (S.stepT <= 0 && !(S.march > 0)) { if (S.breach) breach(S); if (S.over) return; S.phase = 'aim'; S.balls.length = 0; if (S.want.length) offer(S, S.want.shift()); ev(S, 'aim', {}); } }
}
function win(S) { const L = S.level, n = S.shotsLeft; S.stars = Math.max(1, (n >= L.s3 ? 3 : n >= L.s2 ? 2 : 1) - (S.woke ? 1 : 0)); S.score += n * 200; end(S, 'win'); }

/* ---------- шаг ---------- */
// inp: {x: куда вести платформу, fire: стрелять, flip: переворот}
export function step(S, dt, inp) {
  if (S.over || S.choice) return; let k = 1; if (S.turn && S.phase === 'fly' && S.flyT > NUM.turnFast) k = Math.min(3.2, 1 + (S.flyT - NUM.turnFast) * .5); S.fast = k; const n = Math.max(1, Math.ceil(dt * k * 60 - .05)), d = dt * k / n; for (let i = 0; i < n && !S.over && !S.choice; i++) tick(S, d, inp, dt / n);
}
const LATER = {
  done: (S, w) => { if (S.alive[w] !== undefined && S.alive[w] <= 0) waveDone(S, w); }, boom: (S, a) => boom(S, a.x, a.y, a.r * (has(S, 'popcorn') ? 1.3 : 1), a.d, a.src, a.c),
  line: (S, a) => { if (a.o) { column(S, a.x, a.d, 'laserb'); ev(S, 'beam', { x: a.x, y: PADY - 40, x2: a.x, y2: 0, c: '#ff5a7a' }); } else { rowHit(S, a.y, a.d, 'laserb'); ev(S, 'beam', { x: 0, y: a.y, x2: W, y2: a.y, c: '#ff5a7a' }); } },
  dom: (S, a) => { const b = S.blocks.find(z => z.id === a.id && !z.dead); if (b) { ev(S, 'dom', { x: a.x, y: a.y, x2: b.x, y2: b.y }); hurt(S, b, a.d, 'up'); } },
};
function tick(S, dt, inp, real) {
  S.t += dt; if (!S.mags) S.mags = []; const p = S.pad; if (!S.turn) { const b0 = Math.floor(S.beat); S.beat += dt * BPM / 60; if (Math.floor(S.beat) !== b0) { S.beatN++; ev(S, 'beat', { n: S.beatN }); if (has(S, 'metro') && S.beatN % 8 === 0) { const y = S.lowY; if (y > 20) { rowHit(S, y, S.dmg * 1.6 * has(S, 'metro'), 'up'); ev(S, 'metro', { y }); } } } }
  if (S.qk > 0) S.qk -= dt; if (S.safeT > 0) S.safeT -= dt; if (S.slowT > 0) S.slowT -= dt; if (p.stun > 0) p.stun -= dt;
  // платформа
  if (inp && inp.x != null && !(S.turn && S.phase === 'aim' && !inp.free) && !(S.turn && S.queue > 0)) { const h = p.w / 2, t = clamp(inp.x, S.L + h * .82, S.R - h * .82), k = p.stun > 0 ? .12 : 1, dx = clamp((t - p.x) * (1 - Math.exp(-26 * dt)), -NUM.padSpeed * dt, NUM.padSpeed * dt) * k; p.x += dx; const v = dx / dt; p.vx += (v - p.vx) * (1 - Math.exp(-18 * dt)); } else p.vx *= Math.exp(-14 * dt);
  p.tilt += (clamp(p.vx / 620, -1, 1) - p.tilt) * (1 - Math.exp(-(Math.abs(p.vx) > 60 ? 13 : 5) * dt)); if (S.pad2) S.pad2.x = W - p.x;
  // стрельба
  if (!S.turn) { S.cd -= dt * (S.flipT > 0 && has(S, 'updraft') ? 3 : S.flipT > 0 ? 1.5 : 1); if (inp?.fire && S.cd <= 0 && S.ammo > 0 && p.stun <= 0) { S.cd = S.rate; shoot(S); } } else { turnStep(S, dt, real); if (S.over) return; }
  if (inp?.flip) startFlip(S);
  if (S.flipT > 0) { S.flipT -= dt; if (S.flipT <= 0) { S.flipT = 0; ev(S, 'unflip', {}); for (const q of S.balls) { q.age = 0; q.s1 = q.s2 = 0; if (q.y < 200 && q.vy < 0) q.vy *= -.5; } if (has(S, 'singular')) { const t = S.topY > 0 ? S.topY + 90 : 220; hole(S, W / 2, t, 120, 1.4, S.dmg * 1.3, 'up', S.dmg * 14); } if (S.duel || S.gauge < 0) S.gauge = 0; } }
  for (let i = S.later.length - 1; i >= 0; i--) { const e = S.later[i]; if ((e.t -= dt) <= 0) { S.later.splice(i, 1); LATER[e.f](S, e.a); } }
  for (const B of S.bosses) bossTick(S, B, dt); if (S.bosses.length && S.bosses.some(B => B.dead)) bossGone(S); blocksStep(S, dt);
  // мишень
  const tg = has(S, 'target'); if (tg && (S.tgT = (S.tgT || 3) - dt) <= 0) { S.tgT = 7.5 - 1.5 * tg; const l = S.blocks.filter(b => !b.dead && !b.B && b.y > 10 && !b.mark && b.k !== 'stone' && b.k !== 'pocket' && b.k !== 'bubble'); if (l.length) { const b = S.rnd.pick(l); b.mark = 1; ev(S, 'mark', { id: b.id, x: b.x, y: b.y }); } }
  // ворота
  const g = S.gate; if (g) { g.a += dt; g.x = W / 2 + Math.sin(g.a * .8) * 120; if (g.pop > 0) g.pop -= dt; }
  let b0 = 1e9, b1 = -1e9; for (const b of S.blocks) if (!b.dead) { if (b.y - b.hy < b0) b0 = b.y - b.hy; if (b.y + b.hy > b1) b1 = b.y + b.hy; } S.bTop = b0 - 60; S.bLow = b1 + 60;
  const l = S.balls; for (let i = 0; i < l.length; i++) { const q = l[i]; if (q.gone) continue; const y0 = q.y; ballStep(S, q, dt); if (g && !q.gone && !q.gt && !q.pel && y0 > g.y && q.y <= g.y && Math.abs(q.x - g.x) < g.w / 2) { q.gt = 1; g.pop = .25; const c = newBall(S, q.ty, q.x, q.y, 0, { tmp: 1, heat: q.heat, rx: q.rx, chg: q.chg, gt: 1 }); if (c) { const a = Math.atan2(q.vx, -q.vy) + (q.vx > 0 ? -.4 : .4), sp = Math.hypot(q.vx, q.vy); c.vx = Math.sin(a) * sp; c.vy = -Math.cos(a) * sp; } ev(S, 'gate', { x: q.x, y: g.y }); } if (q.vy > 0 && q.y > PADY - 40) q.gt = 0; }
  if (has(S, 'warm')) { S.wmT = (S.wmT || 0) - dt; if (S.wmT <= 0) { S.wmT = .1; for (const a of l) if (a.heat >= 2 && !a.gone) for (const b of l) if (b !== a && !b.gone && b.heat < a.heat - (b.wh === a.heat ? 9 : 0) && Math.abs(a.x - b.x) < 26 && Math.abs(a.y - b.y) < 26 && b.wh !== a.heat) { b.wh = a.heat; heatUp(S, b, 1); ev(S, 'warm', { x: b.x, y: b.y }); break; } } }
  let j = 0; for (let i = 0; i < l.length; i++) { const q = l[i]; if (q.gone) { if (!q.tmp && !S.turn && q.gone !== 2) S.pend.push({ t: NUM.missT, x: q.x, ty: q.ty, h: has(S, 'eternal') ? Math.max(0, q.heat - 1) : 0 }); else if (q.gone === 2) S.stolen = (S.stolen || 0) + 1; continue; } l[j++] = q; } l.length = j;
  if (S.pend.length) for (let i = S.pend.length - 1; i >= 0; i--) if ((S.pend[i].t -= dt) <= 0) { const e = S.pend[i]; S.pend.splice(i, 1); if (e.h > 0) { newBall(S, e.ty, p.x, PADY - 10, (S.rnd() - .5) * .5, { heat: e.h, rx: S.rxs[Math.max(0, S.drum.ch.indexOf(e.ty))] }); ev(S, 'shot', { x: p.x, ang: 0, ty: e.ty, ci: 0 }); } else if (S.ammo < S.ammoMax) S.ammo++; ev(S, 'load', {}); }
  // дыры
  for (let i = S.holes.length - 1; i >= 0; i--) { const h = S.holes[i]; h.t -= dt; h.tick -= dt; if (h.tick <= 0) { h.tick = .16; for (const b of S.blocks) if (!b.dead && Math.hypot(b.x - h.x, b.y - h.y) < h.r + b.hx * .6) hurt(S, b, h.k * .55, h.src); } if (h.t <= 0) { S.holes.splice(i, 1); if (h.end) boom(S, h.x, h.y, h.r * 1.35, h.end, h.src, '#a27dff'); else ev(S, 'holeend', { x: h.x, y: h.y, r: h.r }); } }
  // плевки
  for (let i = S.spits.length - 1; i >= 0; i--) { const s = S.spits[i]; s.t += dt; s.vy += 260 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.x < 10 || s.x > W - 10) s.vx *= -1; let d = 0; for (const q of l) if (Math.abs(q.x - s.x) < 22 && Math.hypot(q.x - s.x, q.y - s.y) < s.r + q.r + 4) { d = 1; break; } for (const o of S.orbs) if (Math.hypot(o.x - s.x, o.y - s.y) < 22) d = 1; if (d) { S.spits.splice(i, 1); S.st.spit++; S.score += Math.round(20 * S.mult); addCombo(S, 1); gauge(S, 2); ev(S, 'spitkill', { x: s.x, y: s.y }); continue; } if (s.y > PADY - 12 && Math.abs(s.x - p.x) < p.w / 2 + 6 && s.y < PADY + 14) { S.spits.splice(i, 1); p.stun = 1.3; S.gauge = S.gauge >= 100 ? 100 : Math.max(0, S.gauge - 15); ev(S, 'burned', { x: s.x }); } else if (s.y > H) S.spits.splice(i, 1); }
  // спутники
  for (const o of S.orbs) { o.a += dt * 2.6; o.x = p.x + Math.cos(o.a) * 92; o.y = PADY - 34 + Math.sin(o.a) * 60; if (o.cd > 0) o.cd -= dt; else for (const b of S.blocks) if (!b.dead && Math.hypot(b.x - o.x, b.y - o.y) < b.hx + 12) { hurt(S, b, S.dmg * 3, 'up'); o.cd = .22; ev(S, 'orb', { x: o.x, y: o.y }); break; } }
  // уборка и ход волн
  let m = 0; const bl = S.blocks; for (let i = 0; i < bl.length; i++) if (!bl[i].dead) bl[m++] = bl[i]; bl.length = m;
  if (S.comboT > 0) S.comboT -= dt; else if (S.combo > 0) { S.combo = Math.max(0, S.combo - 26 * dt); S.mult = Math.min(NUM.multMax, 1 + Math.floor(S.combo / NUM.comboStep)); }
  if (S.stolen && !bl.some(b => b.held)) S.stolen = 0; if (S.breach && !S.turn) breach(S); if (S.over) return;
  if (S.mode === 'rush' && !S.duel) {
    if (S.want.length && !S.later.length) { S.dying += dt; if (S.dying > .7) { S.dying = 0; offer(S, S.want.shift()); return; } }
    if (!S.bosses.length && !S.want.length) { const boss = (S.wave + 1) % (S.rule.bossEvery || 10) === 0; let hi = 1e9, any = 0; for (const b of bl) if (b.k !== 'bubble') { any++; if (b.y < hi) hi = b.y; } if (!any || !boss && hi > 170) nextWave(S); }
  }
  if (S.duel && !S.bosses.length && !S.over) { S.winT = (S.winT || 1.6) - dt; if (S.winT <= 0) { S.stars = S.hearts >= 3 ? 3 : S.hearts; end(S, 'win'); } }
}
function bossGone(S) { for (const B of S.bosses) if (B.dead) { S.st.bosses++; const c = Math.round(BOSSES[B.k].coin * coinK(S)); S.coins += c; S.score += Math.round(1500 * (1 + S.wave / 10) * (S.rule.score || 1)); ev(S, 'bossdead', { k: B.k, x: B.x, y: B.y, coins: c }); } S.bosses = S.bosses.filter(B => !B.dead); S.slowZone = null; if (!S.bosses.length) { S.L = 0; S.R = W; for (const b of S.blocks) if (!b.dead && !b.B && b.k !== 'bubble') { S.quiet2 = 1; kill(S, b, 'line'); S.quiet2 = 0; } if (!S.duel) later(S, .3, 'done', S.wave), S.alive[S.wave] = 0; } }

/* ---------- подсказки прицела ---------- */
// ломаная траектория первого шарика: для пошаговых режимов, max отскоков
export function trace(S, x, ang, max = 2, len = 2600) {
  const r = BALLS[S.drum.ch[S.turn ? 0 : S.drum.i]].r * (S.rule.big || 1); let px = x, py = PADY - 8, vx = Math.sin(ang), vy = -Math.cos(ang), n = 0; const pts = [px, py]; let hit = null;
  while (len > 0) { let T = len, nx = 0, ny = 0, hb = null; if (vx < 0) { const t = (S.L + r - px) / vx; if (t < T) { T = t; nx = 1; ny = 0; } } if (vx > 0) { const t = (S.R - r - px) / vx; if (t < T) { T = t; nx = -1; ny = 0; } } if (vy < 0) { const t = (r - py) / vy; if (t < T) { T = t; nx = 0; ny = 1; } } if (vy > 0) { const t = (PADY - py) / vy; if (t < T) { T = t; nx = 0; ny = 0; } }
    for (const b of S.blocks) if (!b.dead && !b.off && b.k !== 'bubble' && sweep(b, px, py, vx * T, vy * T, r)) { T *= HIT.t; nx = HIT.nx; ny = HIT.ny; hb = b; } px += vx * T; py += vy * T; pts.push(px, py); len -= T; if (hb && !hit) hit = hb.id; if (!nx && !ny || n++ >= max) break; const vn = vx * nx + vy * ny; vx -= 2 * vn * nx; vy -= 2 * vn * ny; px += nx * .02; py += ny * .02; }
  return { pts, hit, r };
}
// где упадёт шарик (для меток и ботов): null, если под ним ещё есть блоки
export function landing(S, q) {
  if (q.foe) return { x: clamp(q.x + q.vx * (PADY - q.y) / q.vy, 8, W - 8), t: (PADY - q.y) / q.vy }; const g = S.turn ? 0 : NUM.grav * (S.rule.grav || 1) * (BALLS[q.ty].g || 1); if (q.vy <= 0 && q.y < S.lowY + 40) return null; const a = g / 2, b = q.vy, c = q.y - (PADY - q.r); let t; if (a < 1e-6) { if (b <= 0) return null; t = -c / b; } else t = (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
  let x = q.x + q.vx * t; const L = S.L + q.r, R = S.R - q.r, w = R - L; x = ((x - L) % (2 * w) + 2 * w) % (2 * w); if (x > w) x = 2 * w - x; return { x: x + L, t };
}

/* ---------- сохранение забега ---------- */
export function snapshot(S) { const seed = Math.floor(S.rnd() * 4294967296) >>> 0; S.rnd = rng(seed); const o = {}; for (const k in S) if (!['rnd', 'ev', 'balls', 'pend', 'later', 'mags', 'rxs', 'spits', 'holes', 'beams', 'level'].includes(k)) o[k] = S[k]; o.seed2 = seed; o.lvId = S.level?.id ?? null; o.blocks = S.blocks.filter(b => !b.dead).map(b => { const c = {}; for (const k in b) if (k !== 'V' && k !== 'B' && k[0] !== '_' && b[k] !== 0 && b[k] !== null && b[k] !== false) c[k] = typeof b[k] === 'number' ? Math.round(b[k] * 100) / 100 : b[k]; if (b.B) c.Bi = S.bosses.indexOf(b.B); return c; }); o.bosses = S.bosses.map(B => { const c = { ...B }; delete c.hist; return c; }); return JSON.parse(JSON.stringify(o)); }
export function restore(o, level) {
  const S = { ...o, rnd: rng(o.seed2), ev: [], balls: [], pend: [], later: [], mags: [], spits: [], holes: [], beams: [], rxs: [], level: level || null }; for (const B of S.bosses) { B.hist = []; B.held = B.held || []; }
  S.blocks = o.blocks.map(c => { const b = { id: 0, k: 'cube', x: 0, y: 0, bx: 0, hx: 26, hy: 26, cr: 9, sh: 0, V: null, o: 0, hp: 1, max: 1, sz: 1, wv: 0, el: 0, arm: 0, fz: 0, bn: 0, bd: 0, wk: 0, a: 0, tm: 0, st: 0, hit: 0, tw: 0, mark: 0, crown: 0, froze: 0, held: null, dead: false, jx: 0, jy: 0, jt: 0, inv: 0, sway: 0, B: null, ...c }; if (b.sh === 2) b.V = triVerts(26, 7, b.o); if (c.Bi != null) b.B = S.bosses[c.Bi]; return b; }); S.ammo = S.ammoMax; refresh(S); S.ammo = S.ammoMax; if (S.phase === 'fly' || S.phase === 'step') S.phase = 'aim'; S.queue = 0; S.march = 0; S.flipT = 0; for (const k in S.alive) if (S.alive[k] <= 0) delete S.alive[k]; return S;
}
