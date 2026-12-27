// «Глубина»: чистая симуляция одного спуска. Без DOM, времени и Math.random. События уходят в R.ev
import { Q, W, SH, SR, SPL, LAYER, BODY, LAYERS, ORES, FOES, GUARDS, PLANETS, needS, VK, bits, hardAt, oreV, foeDmg } from './content.js';
import { World, HARD, STEEL, hash } from './world.js';
import { Rope } from './rope.js';
import { startJerk, stepJerk } from './jerk.js';
import { startGuard, stepGuard, hitGuard } from './guard.js';
import { stepEvents, evOn } from './events.js';
import { initHunt, stepHunt, bounty, beatHunt, act, small, seen, packHunt, unpackHunt, rare } from './hunt.js';
import { rng, clamp, damp } from '../lib/core.js';
const hyp = (a, b) => Math.sqrt(a * a + b * b);

// sv: сохранение планеты {world, st станций, pods, gd}; s: числа сборки из meta.stats
export function startRun(sv, planet, s, o = {}) {
  const w = o.world || new World(planet, sv.world); w.nug = s.nug; const li = o.st || 0, y0 = li * LAYER, R = {
    w, s, P: PLANETS[planet], sv, li, seed: sv.world.seed, runN: sv.runs || 0, ax: 20, ay: li ? y0 + 1.3 : -2.6, x: 20, y: li ? y0 + 4 : .9, vx: 0, vy: 0, ang: Math.PI / 2, mode: 'dig', t: 0,
    fuel: s.fuel, hull: s.hull, heat: 20, ov: 0, cold: 0, cg: new Array(16).fill(0), load: 0, val: 0, ch: { t: -1, n: 0 }, mines: s.mines, cdE: 0, cdP: 0, cdT: 0, cdM: 0, inv: 1, open: 0, nest: 0, bite: 0, grind: 0, dig: 0, boost: false,
    near: [], nT: 0, en: [], sh: [], mn: [], grab: [], fT: 0, G: null, J: null, ev: [], arts: [], notes: [], mods: [], loot: 0, stat: { ore: 0, nug: 0, kill: 0, fly: 0, dig: 0, beat: 0, chain: 0, maxD: 0, shave: 0, dmg: 0, podBack: 0 }, breath: s.breath || 0, porter: s.porter || 0, clock: PLANETS[planet].clock || 0, res: null, lost: [],
  }; R.rnd = rng(R.seed * 7 + R.runN * 131 + 3); R.rope = new Rope(w, R.ax, R.ay, R.x, R.y); R.unit = oreV(Math.min(7, w.layerOf(li * SPL).tier) * 2, w.layerOf(li * SPL).tier); R.beat = beatLen(R) * .75; R.start = y0; R.guard = (x, y, r) => hyp(x - R.x, y - R.y) < r + 1.8 || R.rope.close(x, y, r) || R.tu.some(T => hyp(x - T.x, y - T.y) < r + 1.4); initHunt(R); return R;
}
export const beatLen = R => LAYERS[R.w.at(R.y).ty].beat * (R.P.beat || 1);
export const layerInfo = R => R.w.at(Math.max(0, R.y));

export function hurt(R, k, src, jerk) { if (R.G && !R.G.dead) k *= R.G.mercy || 1;                 // k — доля от урона слоя
  if (R.inv > 0 || R.mode === 'done') return false; const d = k * foeDmg(R.w.at(Math.max(0, R.y)).tier) * R.s.dmgK; R.hull -= d; R.stat.dmg += d; R.inv = jerk ? .25 : .7; R.ev.push({ t: 'hurt', d, src, x: R.x, y: R.y });
  if (R.hull <= 0) { R.hull = 0; if (jerk) { if (!R.J.loss) { R.J.loss = .35; R.ev.push({ t: 'wreck' }); } R.hull = 1; } else { R.ev.push({ t: 'wreck' }); startJerk(R, true, .45); } } return true;
}
// трюм полон, а руда дороже: самая дешёвая летит за борт (кроме той, что просили в посёлке)
function evict(R, t, need) {
  const ask = new Set((R.sv.asks || []).filter(a => a.o >= 0 && a.have < a.n).map(a => a.o)), lim = ORES[t].v * .72, L = R.cg.map((n, i) => [ORES[i].v, i, n]).filter(q => q[2] > 0 && q[0] < lim && !ask.has(q[1])).sort((a, b) => a[0] - b[0]); let have = 0; for (const q of L) have += q[2]; if (have < need) return false;
  let sum = 0; R.cg.forEach((n, i) => sum += n * ORES[i].v); for (const [v, i, n] of L) { const k = Math.min(n, Math.ceil(need)); if (k <= 0) break; R.val -= R.val * v * k / sum; sum -= v * k; R.cg[i] -= k; R.load -= k; need -= k; R.ev.push({ t: 'swap', o: i, n: k, x: R.x, y: R.y }); if (need <= .01) break; } R.load = Math.max(0, R.load); return true;
}
export function addOre(R, t, n, slots, x, y, k = 1, over = 1) {
  if (R.load + slots > R.s.cap * over + .01 && !evict(R, t, R.load + slots - R.s.cap * over)) return false; R.load += slots; R.cg[t] += n; if (R.ch.t === t) R.ch.n++; else R.ch = { t, n: 1 }; const st = R.w.at(Math.max(0, y)), base = oreV(t, st.tier) * (1 + .8 * st.frac) * n, cb = Math.min(R.ch.n - 1, 10) * .05 * R.s.chainK, bt = R.open > 0 ? R.s.beatV - 1 : 0, vn = evOn(R, 'vein'), v = base * (1 + cb + bt) * k * (vn ? 2 : 1); if (evOn(R, 'order')) R.evn.n += n; R.val += v; R.stat.ore += n; if (bt) R.stat.beat += n; R.stat.chain = Math.max(R.stat.chain, R.ch.n);
  R.ev.push({ t: 'ore', o: t, n, v, x, y, c: R.ch.n, bt: bt > 0 || vn }); if (R.load >= R.s.cap - .01) R.ev.push({ t: 'full' }); return true;
}
function porter(R) { if (!R.porter || R.load < R.s.cap - .5) return; const f = R.porter; R.porter = 0; R.sent = (R.sent || 0) + R.val * f; R.val *= 1 - f; R.load *= 1 - f; R.ev.push({ t: 'porter', x: R.x, y: R.y }); }
const jerkApi = {
  hurt, finish,
  tear(R) { const J = R.J, f = 1 / J.pods, v = R.val * f; R.val -= v; R.load *= 1 - f; J.pods--; J.k = Math.max(1, J.k - .02); const q = { x: R.x, y: R.y, v: Math.round(v) }; R.lost.push(q); R.ev.push({ t: 'tear', ...q }); },
  jerkOre(R, r) { if ((R.nT -= 1 / 60) <= 0) collectNear(R, .12); for (const e of R.near) if ((e.k === 'ore' || e.k === 'nug') && !e.gone && hyp(e.x - R.x, e.y - R.y) < r + e.r * .5 + (R.s.mag ? .5 : 0)) if (addOre(R, e.t, e.k === 'nug' ? 5 : R.s.shave || 1, 0, e.x, e.y, e.k === 'nug' && R.s.shave ? 2 : 1, 9)) { e.gone = 1; R.w.take(e); R.ev.push({ t: 'rip', x: e.x, y: e.y }); if (e.k === 'nug') R.stat.nug++; } },
};
export function finish(R, dock) {
  const J = R.J, k = dock ? 1.25 : J && !J.slow ? J.k : 1, loss = J?.loss || 0, greed = R.s.greed ? 1 + R.s.greed * Math.min(1, R.load / R.s.cap) : 1, az = 1 + (J?.nerve || 0), raw = R.val * (1 - loss) * greed * az;
  R.res = { raw, k, loss, greed: greed > 1.01 ? greed : 0, nerve: az - 1, sent: R.sent || 0, total: Math.round((raw * k + (R.sent || 0)) * R.s.price), cg: R.cg, stat: R.stat, depth: R.stat.maxD, dock: dock || 0, slow: !!J?.slow, fl: J?.fl || 0, fa: J?.fa || 0, best: J?.best || 0, hits: J?.hits || 0, t: R.t, jt: J ? J.t : 0, L: J?.L || 0, maxV: J?.maxV || 0, lost: R.lost.length, arts: R.arts, notes: R.notes, mods: R.mods, loot: R.loot, hv: R.hv, kills: R.kills, parts: R.parts, tc: J?.tc || 0, leak: J?.lost || 0 };
  R.mode = 'done'; R.ev.push({ t: 'done' });
}
function collectNear(R, every) { R.nT = every; const l = R.near; l.length = 0; const b = R.vb, r = Math.max(14, R.s.echoR + 1, b ? b[3] - R.y + 3 : 0, b ? R.y - b[1] + 3 : 0), i0 = Math.max(0, Math.floor((R.y - r) / SH)), i1 = Math.floor((R.y + r) / SH); for (let i = i0; i <= i1; i++) { const st = R.w.strip(i); for (const e of st.o) if (!st.tk[e.id] && Math.abs(e.x - R.x) < r + 4) { e.gone = 0; l.push(e); } }
  for (const e of l) if (e.k === 'foe' && !e.live && (Math.abs(e.y - R.y) < 13 || b && e.y > b[1] - 2.5 && e.y < b[3] + 2.5) && Math.abs(e.x - R.x) < (b ? Math.max(13, (b[2] - b[0]) / 2 + 2) : 13) && !(R.G && !R.G.dead) && R.en.length < 38 && (!e.xt || R.hunt)) rare(R, spawn(R, e), .05); }
export function spawn(R, e, f = e.f) { const D = FOES[f], tier = R.w.at(Math.max(0, e.y)).tier, o = { f, D, b: D.b, x: e.x, y: e.y, hx: e.x, hy: e.y, vx: 0, vy: 0, hp: D.hp * .62, max: D.hp * .62, r: D.r, slow: 0, zz: 0, burn: 0, lu: 0, lx: 0, ly: 0, t: R.rnd() * 2, st: 0, stT: 0, dir: R.rnd() < .5 ? -1 : 1, src: e, hit: 0, a: 0, tier }; if (e.st) e.live = o; R.en.push(o); return o; }
export function take(R, e) { e.gone = 1; R.w.take(e); }

// ---------------------------------------------------------------- один шаг
export function step(R, dt, inp) {
  if (R.mode === 'done') return; R.t += dt; if (R.inv > 0) R.inv -= dt;
  if (R.mode === 'jerk') { stepJerk(R, dt, inp, jerkApi); shots(R, dt); return; }
  const { w, s } = R, st = w.at(Math.max(0, R.y)), ty = st.ty; for (const k of ['cdE', 'cdP', 'cdT', 'cdM', 'open', 'ov']) if (R[k] > 0) R[k] -= dt;
  if ((R.nT -= dt) <= 0) collectNear(R, .2);
  let jx = inp.x || 0, jy = inp.y || 0, m = hyp(jx, jy); if (m > 1) { jx /= m; jy /= m; m = 1; } if (m < .12) m = 0; const dx = m ? jx / (m || 1) : 0, dy = m ? jy / (m || 1) : 0, slip = ty === 3 || R.P.slip, cold = ty === 3 || R.P.cold, slowed = (R.cold > 2.5 ? .62 : 1) * (R.stuck > 0 ? .4 : 1); R.stuck = Math.max(0, (R.stuck || 0) - dt);
  const boost = R.boost = !!inp.boost && m > .3 && R.ov <= 0, hard0 = hardAt(st.tier, st.frac, st.li <= (R.sv.h0 ?? -1)), rad = s.R; let pw = s.pow * (1 + s.hot * clamp(R.heat / 100)) * (R.P.heat ? 1 + clamp(R.heat / 100) : 1);
  // бурение или полёт
  const p = m && dy > -.42 ? w.probe(R.x + dx * .5, R.y + dy * .5, rad * .86) : { f: 0, s: 0, steel: 0, h: 1 }, dig = p.s > p.steel, ratio = pw / (hard0 * p.h); let vt;
  if (dig) { const vD = 2.3 * s.spd * (evOn(R, 'crack') ? 1.75 : 1) * clamp(ratio ** .95, .1, 2.3) * (boost ? s.boost : 1) * (R.ov > 0 ? .4 : 1) * (.74 + .52 * clamp(R.bite)) * (R.grind > 0 ? .6 : 1); vt = vD + (s.fly - vD) * Math.max(0, 1 - p.f * 3.2); }
  else vt = s.fly * (dy > .3 ? 1.3 : dy < -.3 ? .95 : 1) * (boost ? 1.32 : 1);
  vt *= m * slowed; const k = dig ? 13 : slip ? 1.7 : 7; if (m) { R.vx = damp(R.vx, dx * vt, k, dt); R.vy = damp(R.vy, dy * vt, k, dt); } else { R.vx = damp(R.vx, 0, slip ? .7 : 5, dt); R.vy = damp(R.vy, 2.6, slip ? 1 : 3.5, dt); }
  R.dig = damp(R.dig, dig ? 1 : 0, 14, dt); if (m) { let d = Math.atan2(dy, dx) - R.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); if (dy > -.42 || Math.abs(d) < 1.2) R.ang += d * (1 - Math.exp(-(dig ? 9 : 7) * dt)); }
  const ox = R.x, oy = R.y, L0 = R.rope.len(); let nx = R.x + R.vx * dt, ny = R.y + R.vy * dt, n = 0;
  if (dig) { n = w.carve(nx, ny, rad); if (n) { R.bite += n / 7; R.stat.dig += n * Q * Q / (2 * rad); if (R.bite >= 1) { R.bite -= 1; R.ev.push({ t: 'crunch', x: nx + dx * rad * .8, y: ny + dy * rad * .8, dx, dy, h: ratio, m: p.h, ty }); } if (ty === 7) (R.reg ||= []).push([nx, ny, 13]); } if (p.steel && p.steel > p.s * .5) R.ev.push({ t: 'steel', x: nx + dx * .8, y: ny + dy * .8 }); }
  let hit; [nx, ny, hit] = w.push(nx, ny, BODY); const top = R.li ? R.start + 1.6 : -.9; if (ny < top) { ny = top; R.vy = Math.max(0, R.vy); } if (hit && !dig) { const vx = (nx - ox) / dt, vy = (ny - oy) / dt; if (hyp(R.vx, R.vy) - hyp(vx, vy) > 6 && !R.bump) { R.bump = .3; R.ev.push({ t: 'bump', x: nx, y: ny, v: hyp(R.vx, R.vy) }); } R.vx = vx; R.vy = vy; } R.bump = Math.max(0, (R.bump || 0) - dt);
  if (n) R.rope.dug(nx, ny, rad + 1); R.rope.move(nx, ny); const L1 = R.rope.len(); R.ropeL = L1; if (L1 > s.rope && L1 > L0) { R.rope.move(ox, oy); nx = ox; ny = oy; R.vx *= .2; R.vy *= .2; if (!(R.tautT > 0)) { R.tautT = 2.5; R.ev.push({ t: 'taut' }); } } R.tautT = Math.max(0, (R.tautT || 0) - dt);
  R.x = nx; R.y = ny; R.stat.maxD = Math.max(R.stat.maxD, ny); if (!R.topD || ny > R.topD) R.topD = ny;
  // топливо и жар
  const mv = hyp(R.vx, R.vy); if (!R.clock) { R.fuel -= evOn(R, 'flow') ? 0 : (dig ? boost ? 1.75 : 1 : m ? boost ? 1 : .6 : .15) * s.burn * dt; if (s.regen && R.vy > 4 && !dig) R.fuel = Math.min(s.fuel, R.fuel + s.regen * dt); } else { R.clock -= dt; if (R.clock <= 0) { R.clock = 1e-6; return void startJerk(R); } }
  const amb = (ty === 5 ? 7.5 : 0) + (R.P.heat ? 6 : 0) - (cold ? 5 : 0); R.heat += (evOn(R, 'flow') ? -8 : (dig ? 7 * (1 / ratio) ** .5 * s.heatK : 0) + (boost ? 21 * s.heatB * s.heatK : 0) + amb - (dig ? 4.4 : 13) * s.cool * (R.heat > 20 || cold ? 1 : R.heat / 20)) * dt; const lv = w.lava(R.x, R.y); if (lv > 1) { R.heat += 45 * dt; if (hurt(R, .3, 'lava')) { for (let a = -2; a < 2; a++) for (let b = -2; b < 2; b++) { const yy = R.y + a * Q + .1, xx = R.x + b * Q + .1; if (yy > 0 && w.lava(xx, yy)) { const z = w.at(yy); z.L[(Math.floor(yy / Q) - z.i * SR) * 80 + Math.floor(xx / Q)] = 0; } } R.ev.push({ t: 'splash', k: 'lava', x: R.x, y: R.y }); } }
  if (R.heat >= 100 && R.ov <= 0) { R.ov = 2.4; R.heat = 78; R.ev.push({ t: 'overheat', x: R.x, y: R.y }); hurt(R, .5, 'heat'); } if (R.heat <= 0) { R.heat = 0; if (cold) { R.cold += dt; if (R.cold > 2.5 && !(R.coldE > 0)) { R.coldE = 6; R.ev.push({ t: 'freeze' }); } } } else R.cold = Math.max(0, R.cold - dt * 2); R.coldE = Math.max(0, (R.coldE || 0) - dt);
  if (s.heal) R.hull = Math.min(s.hull, R.hull + s.hull * s.heal * dt);
  objects(R, dt, dx, dy, dig, boost, ratio); if (R.mode !== 'dig') return; foes(R, dt, dx, dy, m, boost, pw / hard0); if (R.mode !== 'dig') return; stepHunt(R, dt, inp); stepEvents(R, dt); shots(R, dt); bombs(R, dt); if (R.mode !== 'dig') return;
  // удар сердца
  R.beat -= dt; if (R.beat <= 0) heartbeat(R); w.growStep(dt, R.guard); if (R.reg?.length) { const g = R.reg; let c = 0; for (const e of g) if ((e[2] -= dt) > 0) g[c++] = e; else if (hyp(e[0] - R.x, e[1] - R.y) > 2.6 && !R.rope.close(e[0], e[1], 1.8)) regrow(R, e[0], e[1]); g.length = c; }
  if ((R.fT -= dt) <= 0) { R.fT = .11; const i = Math.floor(Math.max(0, R.y) / SH); if ((R.fN = (R.fN || 0) + 1) & 1) w.flow(Math.max(0, i - 1), i + 1); beams(R); if (ty === 2) roots(R); }
  // кнопки
  if (inp.echo && R.cdE <= 0) echo(R); if (inp.pulse && R.cdP <= 0) pulse(R); if (inp.mine && R.cdM <= 0 && R.mines > 0) { R.mines--; R.cdM = .5; const bt = R.beat < 9 && !s.fuse; R.mn.push({ x: R.x, y: R.y, t: s.fuse ? .22 : 1.25, bt }); R.ev.push({ t: 'mine', x: R.x, y: R.y, bt }); } if (inp.tug && R.cdT <= 0) tug(R);
  if (R.autoE && (R.autoT = (R.autoT || 0) - dt) <= 0) { R.autoT = R.autoE; echo(R, true); }
  // страж и новая станция
  const li = st.li; if (st.k === SPL - 1 && !st.last && w.S.open <= li && R.y > st.i * SH + 1.6 && !R.G) { if (sealN(R, li) >= needS(li)) startGuard(R, st); else if (!(R.slT > 0)) { R.slT = 20; R.ev.push({ t: 'asleep', n: sealN(R, li) }); } } if (R.slT > 0) R.slT -= dt; if (R.G) stepGuard(R, dt, dx, dy, m, boost, pw / hard0, jerkApi);
  if (R.mode !== 'dig') return; if (st.k === 0 && st.i > 0 && li > (R.sv.st || 0) && R.y > st.i * SH + 3 && Math.abs(R.x - 20) < 6.5) { R.sv.st = li; R.ev.push({ t: 'station', li }); finish(R, li); return; }
  if (R.fuel <= 0) { if (R.breath) { R.fuel = s.fuel * R.breath; R.breath = 0; R.ev.push({ t: 'breath' }); } else { R.fuel = 0; R.ev.push({ t: 'empty' }); startJerk(R, true, .12); return; } }
  if (inp.jerk) { if (R.G && !R.G.dead && Math.abs(R.G.wrap) >= 6.28) hitGuard(R, 'yank'); else if (R.rope.len() > 4) startJerk(R); }
}
function regrow(R, x, y) { const w = R.w; for (let cy = Math.floor((y - 1.2) / Q); cy <= (y + 1.2) / Q; cy++) for (let cx = Math.floor((x - 1.2) / Q); cx <= (x + 1.2) / Q; cx++) { if (cy < 0 || cx < 1 || cx > 78) continue; const st = w.strip(Math.floor(cy / SR)), q = (cy - st.i * SR) * 80 + cx; if (st.dug[q] && !R.guard((cx + .5) * Q, (cy + .5) * Q, 1.6)) w.grow.push(st, q); } }

function heartbeat(R) {
  const s = R.s; R.beat = beatLen(R); R.beatN = (R.beatN || 0) + 1; R.open = s.beatT; R.wave = { y: R.y + 16, t: 0 }; R.w.heal(R.guard, R.y); R.nT = 0; for (const e of R.en) { e.woke = 1; e.stT = Math.min(e.stT, .3); }
  if (s.beatF) { R.fuel = Math.min(s.fuel, R.fuel + s.beatF); R.hull = Math.min(s.hull, R.hull + s.hull * s.beatH); } for (const m of R.mn) if (m.bt) m.t = .05; for (const e of R.near) if (e.k === 'boul' && !e.fall && Math.abs(e.y - R.y) < 9 && hash(e.id, R.beatN, R.seed) < .5) e.fall = .5; R.ev.push({ t: 'beat', n: R.beatN });
  beatHunt(R); if (R.w.at(Math.max(0, R.y)).ty === 7 && !R.G) R.vy -= 5;
}
export function echo(R, auto) {
  const s = R.s, l = [], d1 = s.echoR * (auto ? .6 : 1); if (!auto) R.cdE = s.echoCd; for (const e of R.near) { const d = hyp(e.x - R.x, e.y - R.y); if (d > d1 || e.gone) continue; if ('ore nug art chest pod'.includes(e.k)) { e.rev = R.t + s.echoT + d / 24; l.push({ o: e.t ?? -1, k: e.k, dx: e.x - R.x, dy: e.y - R.y, d, big: e.k !== 'ore' }); } }
  l.sort((a, b) => a.d - b.d); if (R.w.at(Math.max(0, R.y)).ty === 3 && !auto) { const n = Math.min(4, l.length); for (let i = 0; i < n; i++) { const e = l[i]; l.push({ o: e.o, k: e.k, dx: -e.dx, dy: e.dy, d: e.d, ghost: 1 }); } }
  R.ev.push({ t: 'echo', x: R.x, y: R.y, r: d1, l, auto }); if (R.G) hitGuard(R, 'echo');
  if (s.reso && !auto) for (const e of R.near) if ((e.k === 'ore' || e.k === 'nug') && !e.gone && hyp(e.x - R.x, e.y - R.y) < s.reso) grab(R, e, 1); }
function grab(R, e, k) { const nug = e.k === 'nug'; if (!addOre(R, e.t, nug ? 5 : 1, nug ? 3 : 1, e.x, e.y, k)) { porter(R); return false; } take(R, e); if (nug) { R.stat.nug++; R.ev.push({ t: 'nug', x: e.x, y: e.y, o: e.t }); } porter(R); return true; }
export function pulse(R) {
  const s = R.s; R.noise = Math.max(R.noise, 9); R.cdP = s.pulseCd; R.fuel -= R.clock ? 0 : 1; const r = 2.1 * s.R; R.w.carve(R.x, R.y, r); R.rope.dug(R.x, R.y, r + 1.5); for (const e of R.en) { const d = hyp(e.x - R.x, e.y - R.y); if (d < 3.6 + e.r) { strike(R, e, .7, 'pulse'); const k = 9 / (d || 1); e.vx = (e.x - R.x) * k; e.vy = (e.y - R.y) * k; e.stT = 1; } } for (const b of R.sh) if (hyp(b.x - R.x, b.y - R.y) < 4) { b.vx *= -1.2; b.vy *= -1.2; b.mine = 1; }
  if (s.pulseOre) for (const e of R.near) if ((e.k === 'ore' || e.k === 'nug') && !e.gone && hyp(e.x - R.x, e.y - R.y) < r + .7) grab(R, e, 1); for (const e of R.near) if (e.k === 'gas' && !e.gone && hyp(e.x - R.x, e.y - R.y) < 3) { take(R, e); boom(R, e.x, e.y, 3, 1.4, 1); } R.ev.push({ t: 'pulse', x: R.x, y: R.y, r }); if (R.G) hitGuard(R, 'pulse');
}
export function tug(R) { const s = R.s; R.cdT = s.tugCd; R.ev.push({ t: 'tug', n: R.grab.filter(g => g.g >= 1).length }); R.grab.length = 0; for (const e of R.en) { if (e.b === 'leech' && e.on) { strike(R, e, 9, 'tug'); continue; } const f = clamp(1.25 - hyp(e.x - R.x, e.y - R.y) / 20, .12, 1); if (R.rope.near(e.x, e.y)[0] < s.tugR + e.r) { if (e.gn) e.gn = Math.max(.01, e.gn - .3 * f); strike(R, e, s.tugD * f, 'tug'); } } }
function roots(R) { const L = R.rope.len(); if (R.grab.length < 5 && R.rnd() < .011 && L > 14) { const at = R.rnd() * (L - 8) + 3, [x, y] = R.rope.at(at); if (R.w.at(Math.max(0, y)).ty === 2 && y > 0) { R.grab.push({ x, y, g: 0, a: R.rnd() * 6.28 }); R.ev.push({ t: 'root', x, y }); } } for (const g of R.grab) { g.g = Math.min(1, g.g + .022); if (g.g < 1) { const n = R.rope.near(g.x, g.y); if (n[0] > 1.6) g.g = -1; } else if (!g.on) { g.on = 1; R.ev.push({ t: 'grab', x: g.x, y: g.y }); } } R.grab = R.grab.filter(g => g.g >= 0); if (R.grab.some(g => g.on)) R.stuck = Math.max(R.stuck || 0, .12); }

export function boom(R, x, y, r, dmg, gas) {
  R.noise = Math.max(R.noise, 14); R.w.carve(x, y, r); R.rope.dug(x, y, r + 1.5); R.ev.push({ t: 'boom', x, y, r, gas }); for (const e of R.en) if (hyp(e.x - x, e.y - y) < r + e.r) strike(R, e, dmg * 2, 'mine'); if (R.G) hitGuard(R, 'mine', x, y, r);
  if (hyp(x - R.x, y - R.y) < r * .9) hurt(R, gas ? 1.1 : .5, 'boom'); for (const e of R.near) { if (e.gone || hyp(e.x - x, e.y - y) > r + .3) continue; if (e.k === 'ore' || e.k === 'nug') grab(R, e, gas ? 1 : R.s.mineV); else if (e.k === 'gas') { take(R, e); boom(R, e.x, e.y, 3, 1.2, 1); } else if (e.k === 'boul' || e.k === 'spike') take(R, e); }
}
function bombs(R, dt) { for (let i = R.mn.length - 1; i >= 0; i--) { const m = R.mn[i]; if (m.bt && R.beat > .1 && m.t > .1) continue; if ((m.t -= dt) <= 0) { R.mn.splice(i, 1); boom(R, m.x, m.y, 2.6 * R.s.mineR * (m.bt ? 1.6 : 1), 1.5); } } }

export function strike(R, e, d, by, T, sy) {           // урон твари в секундах ровного бурения; T турель, sy высота, откуда прилетело
  if (e.dead || e.gone) return; if (e.D.shell && (sy ?? R.y) < e.y + .12 && !(e.zz > .3)) { d *= .12; if (!(e.dg > R.t)) { e.dg = R.t + .45; R.ev.push({ t: 'ding', x: e.x, y: e.y - .3, sh: 1 }); } } if (e.calm) e.calm = 0; if (e.D.armor && by === 'drill' && !R.boost) d *= .35; if (e.D.reflect && (by === 'pulse' || by === 'shot')) d = 0; e.hp -= d; e.hit = .12; if (e.hp > 0) return;
  e.dead = true; R.stat.kill++; const { v, tow } = bounty(R, e, by, T); if (R.s.killF && !T) { R.fuel = Math.min(R.s.fuel, R.fuel + R.s.killF); R.heat = Math.max(0, R.heat - 22); } if (e.src.st) R.w.take(e.src); R.ev.push({ t: 'kill', f: e.f, x: e.x, y: e.y, v, by, T, tow, n: R.hs, r: e.r, gold: e.gold, rar: e.rar, st: e.D.st }); if (e.b === 'bomb' && by !== 'self' && !T) boom(R, e.x, e.y, 1.7, .8);
}
function toward(e, x, y, a, dt, max) { const dx = x - e.x, dy = y - e.y, l = hyp(dx, dy) || 1; e.vx += dx / l * a * dt; e.vy += dy / l * a * dt; const v = hyp(e.vx, e.vy); if (v > max) { e.vx *= max / v; e.vy *= max / v; } }
function foes(R, dt0, dx, dy, m, boost, power) {
  const { w, s } = R, E = R.en; for (let i = E.length - 1; i >= 0; i--) {
    const e = E[i], D = e.D, CX = R.x - e.x, CY = R.y - e.y, cd = hyp(CX, CY), far = D.cl || e.cl || e.gold ? 70 : 22; if (e.dead || e.gone || Math.abs(CY) > far || Math.abs(CX) > far + 2) { if (!e.dead) e.src.live = null; E[i] = E[E.length - 1]; E.pop(); continue; }
    if (e.hit > 0) e.hit -= dt0; if (e.zz > 0) { e.zz -= dt0; e.vx *= .9; e.vy *= .9; if (e.zz > .06 || e.b === 'walk') { touch(R, e, CX, CY, cd, dx, dy, m, boost, power, dt0, false); continue; } } if (e.slow > 0) e.slow -= dt0; if (e.lu > 0) e.lu -= dt0;
    // приманка перетягивает на себя; бьют только те, кого видно на экране
    const dt = e.slow > 0 ? dt0 * .4 : dt0, gx = e.lu > 0 ? e.lx : R.x, gy = e.lu > 0 ? e.ly : R.y, X = gx - e.x, Y = gy - e.y, d = hyp(X, Y) || .01, on = seen(R, e.x, e.y); e.t += dt; e.stT -= dt; const mad = d < 9 || e.woke; let body = true;
    if (e.gold || D.new) { body = act(R, e, dt, X, Y, d, mad, solidMove); if (e.gone) continue; } else switch (e.b) {
      case 'burrow': if (e.st === 0) { toward(e, gx + Math.sin(e.t) * (on ? 4 : 1.5), gy + 2 + Math.cos(e.t * .7) * 3, mad ? 9 : 2, dt, mad ? D.v : 1); if (mad && d < 6.5 && e.stT <= 0 && on) { e.st = 1; e.stT = .65; R.ev.push({ t: 'warn', x: e.x, y: e.y }); } } else if (e.st === 1) { e.vx *= .9; e.vy *= .9; if (e.stT <= 0) { e.st = 2; e.stT = .95; e.vx = X / d * 9.5; e.vy = Y / d * 9.5; } } else if (e.stT <= 0) { e.st = 0; e.stT = 2.2; } e.x += e.vx * dt; e.y += e.vy * dt; break;
      case 'thief': if (e.stole) toward(e, e.x - X * 3, e.y - Y * 3, 20, dt, D.v * .92); else if (mad) toward(e, gx, gy, 16, dt, D.v); else toward(e, e.hx + Math.sin(e.t) * 2, e.hy, 5, dt, 1); solidMove(w, e, dt); if (!e.stole && cd < e.r + .7 && R.val > 0 && !(boost && s.ram > 1)) { e.stole = R.val * .07; R.val -= e.stole; R.ev.push({ t: 'steal', x: e.x, y: e.y, v: e.stole }); body = false; } break;
      case 'fly': if (e.stT > 0) { e.vx *= .99; e.vy *= .99; } else toward(e, mad ? gx : e.hx + Math.sin(e.t + e.hx) * 2, (mad ? gy : e.hy) + Math.sin(e.t * 5) * .8, mad ? 15 : 6, dt, mad ? D.v : 1.5); solidMove(w, e, dt); break;
      case 'walk': e.vy += 18 * dt; if (Math.abs(X) > .5 && mad) e.dir = Math.sign(X); e.vx = e.stT > 0 ? e.vx * .95 : e.dir * D.v * (mad ? 1 : .4); { const ox = e.x; solidMove(w, e, dt); if (Math.abs(e.x - ox) < .2 * dt && !mad) e.dir *= -1; else if (Math.abs(e.x - ox) < .2 * dt && e.vy >= 0) e.vy = -5.5; } break;
      case 'snare': e.a = damp(e.a, cd < 3.6 ? 1 : 0, 4, dt); if (cd < 3.6) { R.vx -= CX / cd * 17 * dt; R.vy -= CY / cd * 17 * dt; if (!e.said) { e.said = 1; R.ev.push({ t: 'snare', x: e.x, y: e.y }); } } break;
      case 'bomb': if (e.st === 0) { toward(e, mad ? gx : e.hx, mad ? gy : e.hy + Math.sin(e.t * 2) * .5, mad ? 8 : 3, dt, mad ? D.v : .8); if (d < 1.9) { e.st = 1; e.stT = .75; R.ev.push({ t: 'warn', x: e.x, y: e.y }); } } else { e.vx *= .92; e.vy *= .92; if (e.stT <= 0) { e.dead = true; w.take(e.src.st ? e.src : { st: { tk: [] }, id: 0 }); boom(R, e.x, e.y, 2.1, .3, 0); if (cd < 2.3) hurt(R, D.dmg, e.f); if (e.f === 'puff') R.fog = 5; } } solidMove(w, e, dt); body = false; break;
      case 'leech': if (!e.on) { const n = R.rope.near(e.x, e.y); toward(e, n[2], n[3], 14, dt, D.v); e.x += e.vx * dt; e.y += e.vy * dt; if (n[0] < .4) { e.on = 1; e.s = n[1]; } } else { const L = R.ropeL || 1; e.s = Math.min(L, e.s + D.v * dt); const q = R.rope.at(e.s); e.x = q[0]; e.y = q[1]; if (e.s > L - .8) { if (!R.clock) R.fuel -= 1.6 * dt; hurt(R, D.dmg * .5, 'leech'); } } body = false; break;
      case 'dash': if (e.st === 0) { toward(e, e.hx + Math.sin(e.t) * 3, e.hy, 4, dt, 1.4); if (mad && !on && d < 12) toward(e, gx, gy, 9, dt, 3); if (mad && d < 8 && e.stT <= 0 && on) { e.st = 1; e.stT = .6; R.ev.push({ t: 'warn', x: e.x, y: e.y }); } } else if (e.st === 1) { e.vx *= .88; e.vy *= .88; e.dir = Math.sign(X) || 1; if (e.stT <= 0) { e.st = 2; e.stT = 1.1; e.vx = X / d * D.v * 1.5; e.vy = Y / d * D.v * 1.5; } } else if (e.stT <= 0) { e.st = 0; e.stT = 1.8; } solidMove(w, e, dt, .8); break;
      case 'spike': if (e.stT <= 0) { e.st ^= 1; e.stT = e.st ? 1 : 1.7; if (e.st && d < 8) R.ev.push({ t: 'spikes', x: e.x, y: e.y }); } e.a = damp(e.a, e.st, 14, dt); if (mad) toward(e, gx, gy, 3, dt, D.v); solidMove(w, e, dt); if (e.st && cd < 1.75) hurt(R, D.dmg, e.f); break;
      case 'shoot': { const far = d > 6.5 || !on ? 1 : d < 3.4 ? -1 : 0; if (mad) toward(e, e.x + X * far, e.y + Y * far, D.fly ? 9 : 5, dt, D.v); else { e.vx *= .95; e.vy *= .95; } if (!D.fly) e.vy += 10 * dt; solidMove(w, e, dt); e.dir = Math.sign(X) || 1; if (mad && d < 10 && e.stT <= 0 && (on || e.st)) { if (e.st === 0) { e.st = 1; e.stT = .55; R.ev.push({ t: 'warn', x: e.x, y: e.y, soft: 1 }); } else { e.st = 0; e.stT = 2.3; const v = 7.5; R.sh.push({ x: e.x + X / d * .5, y: e.y + Y / d * .5, vx: X / d * v, vy: Y / d * v - (D.shot === 'fire' ? 2.5 : 0), g: D.shot === 'fire' ? 6 : 0, k: D.shot, dmg: D.dmg, t: 3 }); R.ev.push({ t: 'shot', k: D.shot, x: e.x, y: e.y }); } } } break;
      case 'roll': e.a += e.vx * dt / e.r; e.vy += 16 * dt; if (hyp(e.vx, 0) < 1) e.vx = e.dir * D.v; { const vx = e.vx; e.vx = e.dir * D.v; const ox = e.x; solidMove(w, e, dt); if (Math.abs(e.x - ox) < .3 * Math.abs(vx) * dt) e.dir *= -1; } break;
      case 'chase': if (mad) toward(e, gx, gy, 6, dt, D.v); else { e.vx *= .97; e.vy *= .97; } e.x += e.vx * dt; e.y += e.vy * dt; if (cd < e.r + .5) R.stuck = .3; break;
      case 'zap': if (e.stT <= 0 && cd < 7.5 && (on || e.st)) { if (!e.st) { e.st = 1; e.stT = .7; R.ev.push({ t: 'warn', x: e.x, y: e.y }); } else { e.st = 0; e.stT = 2.4; const n = R.rope.near(e.x, e.y), hd = cd < 4.6; if (hd) hurt(R, D.dmg, e.f); R.ev.push({ t: 'zap', x: e.x, y: e.y, x2: hd ? R.x : n[0] < 4 ? n[2] : e.x + 2, y2: hd ? R.y : n[0] < 4 ? n[3] : e.y - 2 }); } } break;
    }
    if (R.mode !== 'dig') return; touch(R, e, CX, CY, cd, dx, dy, m, boost, power, dt0, body);
    if (s.volt && e.b !== 'leech' && R.rope.close(e.x, e.y, 1.1 + e.r)) strike(R, e, dt0 * .8, 'volt'); if (s.volt && e.on) strike(R, e, dt0 * 1.2, 'volt');
  } R.chipT = Math.max(0, (R.chipT || 0) - dt0); if (s.volt && R.grab.length) R.grab.length = 0; if (R.fog > 0) R.fog -= dt0;
}
// касание: сверло бьёт тварь, форсаж давит мелочь за полцены, тварь бьёт борт
function touch(R, e, X, Y, d, dx, dy, m, boost, power, dt, body) {
    const { s } = R, D = e.D; if (e.dead) return;
    if (d < e.r + .85 && e.b !== 'leech') { const face = m && (-X * dx - Y * dy) / (d || 1) > .35; if (face) { if (boost && small(e) && hyp(R.vx, R.vy) > 2.2) { strike(R, e, 9, 'ram'); return; } strike(R, e, dt * power ** .6 * (boost ? 1.7 * s.ram : 1), 'drill'); if (!(R.chipT > 0)) { R.chipT = .09; R.ev.push({ t: 'chip', x: e.x, y: e.y, f: e.f }); } } if (body && d < e.r + .5 && !(boost && s.ram > 1) && !(face && boost)) { if (hurt(R, D.dmg, e.f)) { const k = 6 / (d || 1); e.vx -= X * k; e.vy -= Y * k; e.stT = Math.max(e.stT, .8); if (e.st === 2) e.stT = 0; } } }
}
function solidMove(w, e, dt, el = 0) { e.x += e.vx * dt; e.y += e.vy * dt; const [x, y, h] = w.push(e.x, e.y, e.r * .8); if (h) { const nx = x - e.x, ny = y - e.y, l = hyp(nx, ny); if (l > 1e-6) { const vn = (e.vx * nx + e.vy * ny) / l; if (vn < 0) { e.vx -= (1 + el) * vn * nx / l; e.vy -= (1 + el) * vn * ny / l; } } e.x = x; e.y = y; } }

function shots(R, dt) { const S = R.sh; for (let i = S.length - 1; i >= 0; i--) { const b = S[i]; b.t -= dt; b.vy += (b.g || 0) * dt; b.x += b.vx * dt; b.y += b.vy * dt; let die = b.t <= 0; if (!die && !b.ghost && R.w.solidAt(b.x, b.y)) { die = true; if (b.k === 'fire' || b.k === 'lava') { const st = R.w.at(Math.max(0, b.y - .4)); if (b.k === 'lava' && !R.w.solidAt(b.x, b.y - .5)) { st.L ||= new Uint8Array(SR * 80); const q = (Math.floor((b.y - .5) / Q) - st.i * SR) * 80 + Math.floor(b.x / Q); if (q >= 0 && q < SR * 80) st.L[q] = Math.min(8, st.L[q] + 4); } } R.ev.push({ t: 'splash', k: b.k, x: b.x, y: b.y }); }
    if (!die && !b.mine && hyp(b.x - R.x, b.y - R.y) < .62 + (b.r || 0)) { die = true; hurt(R, b.dmg, b.k, R.mode === 'jerk'); R.ev.push({ t: 'splash', k: b.k, x: b.x, y: b.y }); } if (!die && b.mine) for (const e of R.en) if (hyp(b.x - e.x, b.y - e.y) < e.r + .3) { die = true; strike(R, e, .7, 'shot'); break; } if (die) { S[i] = S[S.length - 1]; S.pop(); } } }

function objects(R, dt, dx, dy, dig, boost, ratio) {
  const { w, s } = R; if (R.grind > 0) R.grind -= dt; const tip = .3;
  for (const e of R.near) {
    if (e.gone) continue; const X = e.x - R.x, Y = e.y - R.y; if (Math.abs(X) > 9 || Math.abs(Y) > 11) continue; const d = hyp(X, Y);
    switch (e.k) {
      case 'ore': case 'nug': {
        const reach = s.R * .98 + e.r * .4; if (s.mag && d < reach + s.mag && R.load < s.cap && !w.solidAt(R.x, R.y)) { const k = 5 * dt / (d || 1); e.x -= X * k; e.y -= Y * k; }
        if (d > reach) break; if (R.load + (e.k === 'nug' ? 3 : 1) > s.cap + .01) { porter(R); if (!(R.fullT > 0)) { R.fullT = 3; R.ev.push({ t: 'nofit', x: e.x, y: e.y }); } break; }
        const need = ORES[e.t].hp * (e.k === 'nug' ? 4.5 : 1); if (s.melt) { e.w = need; R.heat = Math.max(0, R.heat - 1.5); } else { e.w = (e.w || 0) + dt * clamp(ratio, .4, 3) ** .5 * (boost ? 1.6 : 1); R.grind = .06; if (e.k === 'nug' && !(R.chipT > 0)) { R.chipT = .1; R.ev.push({ t: 'chip', x: e.x, y: e.y, o: e.t }); } } if (e.w >= need) grab(R, e, 1); break; }
      case 'cr': if (d < 1.15) { take(R, e); R.val += R.unit * 1.2; R.ev.push({ t: 'crush', x: e.x, y: e.y, v: R.unit * 1.2 }); } break;
      case 'fuel': if (d < 1.1) { take(R, e); R.fuel = Math.min(s.fuel, R.fuel + 7 + s.fuel * .09); R.ev.push({ t: 'fuel', x: e.x, y: e.y }); } break;
      case 'rep': if (d < 1.1) { take(R, e); R.hull = Math.min(s.hull, R.hull + s.hull * .45); R.heat = 20; R.ev.push({ t: 'rep', x: e.x, y: e.y }); } break;
      case 'chest': if (d < 1.15) { take(R, e); const h = hash(e.id, e.st.i, R.seed + 5), v = oreV(Math.min(7, e.st.tier) * 2 + 1, e.st.tier) * (4 + h * 5); R.loot += v; const mod = hash(e.id + 9, e.st.i, R.seed) < .22; if (mod) R.mods.push(hash(e.id, e.st.i, 3)); R.ev.push({ t: 'chest', x: e.x, y: e.y, v, mod }); } break;
      case 'art': if (d < 1.15) takeArt(R, e); break;
      case 'note': if (d < 1.15) { take(R, e); R.notes.push(e.a); R.ev.push({ t: 'note', a: e.a, x: e.x, y: e.y }); } break;
      case 'nest': if (d < 1.3) { take(R, e); R.nest++; R.ev.push({ t: 'nest', x: e.x, y: e.y }); } break;
      case 'mer': if (d < 1.7 && !e.met) { e.met = 1; R.ev.push({ t: 'merchant', e }); } else if (d > 5) e.met = 0; break;
      case 'gas': if (d < s.R + .55) { take(R, e); if (boost) boom(R, e.x, e.y, 3, 1.4, 1); else { R.fuel = Math.min(s.fuel, R.fuel + 6); R.ev.push({ t: 'gas', x: e.x, y: e.y }); } } break;
      case 'boul': case 'spike': { const sp = e.k === 'spike'; if (e.fall === undefined) { if (d < 12 && (sp ? Math.abs(X) < 1.25 && Y < 0 && Y > -9 : !w.solidAt(e.x, e.y + e.r + .3) && !w.solidAt(e.x, e.y + e.r + .8))) { e.fall = sp ? .38 : .55; R.ev.push({ t: 'crack', x: e.x, y: e.y }); } }
        else if (e.fall > 0) e.fall -= dt; else { e.vy = Math.min(17, (e.vy || 0) + 26 * dt); e.y += e.vy * dt; if (hyp(e.x - R.x, e.y - R.y) < e.r + .5) { hurt(R, sp ? .8 : 1.1, e.k); take(R, e); R.ev.push({ t: 'shatter', k: e.k, x: e.x, y: e.y }); } else if (w.solidAt(e.x, e.y + e.r * .7) && e.vy > 2) { take(R, e); R.ev.push({ t: 'shatter', k: e.k, x: e.x, y: e.y }); for (const f of R.en) if (hyp(f.x - e.x, f.y - e.y) < 1.4) strike(R, f, 1.4, 'rock'); } }
        if (!sp && !e.gone && e.fall === undefined && d < s.R + .3 && dig) { e.w = (e.w || 0) + dt * ratio ** .5; R.grind = .06; if (e.w > .8) { take(R, e); R.ev.push({ t: 'shatter', k: e.k, x: e.x, y: e.y }); } } break; }
      case 'gear': if (d < e.r + .42) { hurt(R, .8, 'gear'); const q = 9 / (d || 1); R.vx = -X * q; R.vy = -Y * q; } break;
      case 'vent': if (Math.abs(X) < .75 && Y > -1 && Y < 5 && !w.solidAt(R.x, R.y + 1)) R.vy -= 13 * dt; break;
      case 'btn': if (d < 1.05 && !(e.on > 0)) { press(R, e.g, e.tm); e.on = e.tm || 1e9; R.ev.push({ t: 'btn', x: e.x, y: e.y, tm: e.tm }); } else if (e.on < 1e8 && e.on > 0) { e.on -= dt; if (e.on <= 0) for (const q of e.g) if (q.k === 'door' && q.open && !w.S_open) if (R.guard(q.x, q.y, 1.2)) { e.on = .4; break; } else { w.setDoor(q, true); R.ev.push({ t: 'shut', x: q.x, y: q.y }); } } break;
      case 'mir': if (d < 1 && !(e.cd > R.t)) { e.o ^= 1; e.cd = R.t + 1.1; R.ev.push({ t: 'mir', x: e.x, y: e.y }); } break;
    }
  } R.fullT = Math.max(0, (R.fullT || 0) - dt);
  for (let i = R.sv.pods.length - 1; i >= 0; i--) { const q = R.sv.pods[i]; if (hyp(q.x - R.x, q.y - R.y) < 1.4 && Math.abs(q.y - R.y) < 2) { R.sv.pods.splice(i, 1); R.val += q.v; R.stat.podBack++; R.ev.push({ t: 'podback', x: q.x, y: q.y, v: q.v }); } }
}
export function takeArt(R, e) { take(R, e); const li = e.st.li, A = R.w.S.art; A[li] = (A[li] || 0) | 1 << VK.indexOf(e.st.k); if (R.P.id === 'home') R.arts.push(e.a); else R.loot += R.unit * 12; R.ev.push({ t: 'art', a: e.a, x: e.x, y: e.y, n: bits(A[li]), li }); }
export const sealN = (R, li) => bits(R.w.S.art[li] || 0);
// ближайший ненайденный тайник слоя: для компаса
export function vault(R) { const st = R.w.at(Math.max(0, R.y)); if (st.last || sealN(R, st.li) >= 5) return null; let best = null, bd = 1e9; for (const k of VK) { if ((R.w.S.art[st.li] || 0) >> VK.indexOf(k) & 1) continue; const s = R.w.strip(st.li * SPL + k), e = s.o.find(o => o.k === 'art'); if (e) { const d = hyp(e.x - R.x, (e.y - R.y) * 1.3); if (d < bd) { bd = d; best = e; } } } return best; }
function press(R, g, tm) { for (const q of g) if (q.k === 'door' && !q.open) { R.w.setDoor(q, false); if (!tm) R.w.take(q); R.ev.push({ t: 'door', x: q.x, y: q.y }); } }
// лучи: идут прямо, отражаются в зеркалах, прожигают породу, открывают приёмники
function beams(R) {
  const w = R.w; for (const e of R.near) { if (e.k !== 'emit' || Math.abs(e.y - R.y) > 14) continue; let x = e.x, y = e.y, dx = e.dx, dy = e.dy; const pts = [x, y]; let used = null; for (let n = 0, len = 0; len < 26 && n < 9;) {
      x += dx * .25; y += dy * .25; len += .25; if (hyp(x - e.x, y - e.y) < .7) continue; let turned = false; for (const q of R.near) { if (q === used || q.k !== 'mir' && q.k !== 'recv' || Math.abs(q.x - x) > .13 || Math.abs(q.y - y) > .13) continue; if (q.k === 'recv') { if (!q.on) { q.on = 1; press(R, e.g.length ? e.g : q.g, 0); R.ev.push({ t: 'recv', x: q.x, y: q.y }); } len = 99; } else { x = q.x; y = q.y; pts.push(x, y); const a = dx; if (q.o) { dx = -dy; dy = -a; } else { dx = dy; dy = a; } used = q; n++; turned = true; } break; } if (turned) continue;
      if (hyp(x - R.x, y - R.y) < .62) hurt(R, .55, 'beam'); if (R.w.solidAt(x, y)) { const cx = Math.floor(x / Q), cy = Math.floor(y / Q); if (w.mat(cx, cy) !== STEEL && !e.g.length) { e.burn = (e.burn || 0) + 1; if (e.burn > 9) { e.burn = 0; w.carve(x, y, .55); R.rope.dug(x, y, 2); R.ev.push({ t: 'burn', x, y }); } } break; } }
    pts.push(x, y); e.pts = pts; }
}

// сохранение незаконченного спуска
const KEEP = ['li', 'x', 'y', 'ang', 'fuel', 'hull', 'heat', 'load', 'val', 'mines', 'nest', 'beat', 'breath', 'porter', 'clock', 'sent', 'loot', 'runN', 't', 'topD'];
export const packRun = R => { const o = { rp: R.rope.p.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]), cg: R.cg, stat: R.stat, arts: R.arts, notes: R.notes, mods: R.mods, h: packHunt(R) }; for (const k of KEEP) if (R[k] !== undefined) o[k] = typeof R[k] === 'number' ? +R[k].toFixed(3) : R[k]; return o; };
export function resumeRun(sv, planet, s, o) { const R = startRun(sv, planet, s, { st: o.li }); for (const k of KEEP) if (k in o) R[k] = o[k]; Object.assign(R, { cg: o.cg, stat: o.stat, arts: o.arts, notes: o.notes, mods: o.mods }); R.w.carve(R.x, R.y, 1); R.rope.p = o.rp.map(p => [...p]); R.rope.e = [R.x, R.y]; R.rope.relax(); R.rope.dug(R.x, R.y, 3); unpackHunt(R, o.h); R.inv = 2; return R; }
