// Посёлок: сборка чисел, покупки, задания, дроны, музей, планеты. Чистая логика
import { UP, UPI, MODS, MI, ORES, LAYERS, PLANETS, STARS, DRONE, SETS, DAILY, SPL, LAYER, oreV } from './content.js';
import { newWorld } from './world.js';
import { GUNS, TURS, GI, TI, LV_COST, TN_COST, SLOT3, MAXLV } from './arms.js';
import { rng, clamp } from '../lib/core.js';

export const newPlanet = seed => ({ world: newWorld(seed), coins: 0, up: UP.map(() => 0), st: 0, gd: {}, pods: [], runs: 0, best: 0, drones: 0, dT: 0, inc: 0, asks: [], askN: 0, end: 0, time: 0, run: null, gl: {}, tl: {}, tn: 0, h0: -1 });
export const newSave = () => ({ v: 1, planet: 0, pl: newPlanet(20251), other: {}, mods: [], eq: [null, null, null], arts: [], notes: [], trust: [0, 0, 0, 0, 0, 0], stars: 0, tree: STARS.map(() => 0), done: [], daily: { d: '', l: [] }, seen: {}, tot: { ore: 0, kill: 0, fly: 0, runs: 0, jerk: 1, depth: 0, coins: 0 }, menuStat: '', endless: 0, choice: '', gun: [], geq: [null, null, null], tur: [], tsel: 'gun', g3: 0, beast: {}, hunt: 0, bal: 0 });

export const starLv = (S, id) => S.tree[STARS.findIndex(s => s.id === id)] || 0;
export const slots = S => 3 + starLv(S, 'slot');
export function stats(S, eq = S.eq) {
  const P = S.pl, up = i => UP[i].v(P.up[i]), k = id => starLv(S, id), dark = PLANETS[S.planet].dark;
  const s = { pow: up(0) * (1 + .06 * k('drill')), fuel: up(1) * (1 + .07 * k('fuel')), cap: up(2) + 3 * k('hold'), rope: up(3), winchLv: P.up[3], fly: up(4), hull: up(5), cool: up(6), lamp: dark ? 1.2 : up(7), echoR: up(8) * (dark ? 1.5 : 1), echoCd: dark ? 1.6 : Math.max(2.2, 6.5 - .32 * P.up[8]), echoT: 1.1 + .16 * P.up[8] + (P.up[8] >= 10 ? 30 : 0), echoLv: P.up[8],
    spd: 1, R: 1, boost: 1.55 + .02 * P.up[4], burn: 1, heatK: 1, heatB: 1, wv: 1, grip: 235 * (1 + .1 * P.up[3]), mult: .46 + .008 * P.up[3] + .05 * k('jerk'), mult0: 0, mines: 2 + k('mine'), mineR: 1, mineV: 1, pulseCd: 7, tugCd: 1.1, tugD: .55 * (PLANETS[S.planet].tug || 1), tugR: 1.1 * (PLANETS[S.planet].tug || 1), beatT: 5, beatV: 2 + .25 * k('beat'), dmgK: 1, ram: 1, loot: PLANETS[S.planet].loot || 1, price: 1 + .08 * k('price'), chainK: 1, nug: 1 + .3 * k('nug'), hot: 0, mag: 0, heal: .01 * k('heal') };
  hands(S, s); s.autoE = P.up[8] >= 12 ? 2.5 : P.up[8] >= 7 ? 9 : 0; SETS.forEach((q, i) => { if ([0, 1, 2, 3, 4].every(j => S.arts.includes(i * 5 + j))) q.f(s); }); for (const id of eq) if (id && MI[id]) MI[id].f(s); s.hull = Math.round(s.hull); return s;
}
// ---- «Охота»: что куплено, уровни на этой планете, цены
export const gunLv = (S, id) => S.gun.includes(id) ? Math.min(MAXLV, S.pl.gl[id] || 1) : 0, turLv = (S, id) => S.tur.includes(id) ? Math.min(MAXLV, S.pl.tl[id] || 1) : 0, gunSlots = S => S.g3 ? 3 : 2;
function hands(S, s) {
  s.guns = S.geq.slice(0, gunSlots(S)).filter(id => GI[id] && S.gun.includes(id)).map(id => [id, gunLv(S, id)]); s.turs = Object.fromEntries(S.tur.filter(id => TI[id]).map(id => [id, turLv(S, id)])); s.tn = S.tur.length ? S.pl.tn : 0; s.tk = S.tur.includes(S.tsel) ? S.tsel : 'gun';
  const g = s.guns.reduce((a, q) => a + q[1], 0), t = Object.values(s.turs).sort((a, b) => b - a).slice(0, s.tn).reduce((a, q) => a + q, 0); s.trophy = 1 + .055 * Math.max(0, g - 1) + .04 * Math.max(0, t - 1); s.goldP = S.tot.runs > 3 ? .2 : 0; s.iv = S.tot.runs > 3 ? 1 : 0;
}
// Клёпка приходит ко второму спуску, Стрелок к третьему; тем, кто играл раньше, сразу по глубине их станции
export function arm(S) {
  if (S.bal < 2) { if (S.tot.runs > 0) { S.pl.h0 = Math.max(S.pl.st, S.pl.world.open || 0); for (const k in S.other) S.other[k].h0 = Math.max(S.other[k].st || 0, S.other[k].open || 0); } S.bal = 2; }
  const P = S.pl, lv = clamp(1 + Math.floor(P.st * .7), 1, 5), got = []; if (S.tot.runs >= 1 && !S.gun.length) { S.gun.push('rivet'); S.geq[0] = 'rivet'; P.gl.rivet = lv; got.push(['gun', 'rivet']); } if (S.tot.runs >= 2 && !S.tur.length) { S.tur.push('gun'); S.tsel = 'gun'; P.tl.gun = lv; got.push(['tur', 'gun']); } if (S.tur.length && !P.tn) P.tn = P.st > 3 ? 3 : P.st > 0 ? 2 : 1; return got;
}
const round = c => c < 1000 ? Math.round(c / 10) * 10 : +c.toPrecision(3);
export const gunCost = (S, id) => { const l = gunLv(S, id); return l >= MAXLV ? Infinity : round((l ? LV_COST[l] : GI[id].cost) * farK(S)); }, turCost = (S, id) => { const l = turLv(S, id); return l >= MAXLV ? Infinity : round((l ? LV_COST[l] * .8 : TI[id].cost) * farK(S)); }, tnCost = S => S.pl.tn >= TN_COST.length ? Infinity : round(TN_COST[S.pl.tn] * farK(S)), slotCost = S => S.g3 ? Infinity : SLOT3;
export const gunOpen = (S, id) => S.gun.includes(id) || S.done.length > 0 || S.pl.st >= GI[id].st, turOpen = (S, id) => S.tur.includes(id) || S.done.length > 0 || S.pl.st >= TI[id].st;
export function buyGun(S, id) { const c = gunCost(S, id); if (!gunOpen(S, id) || S.pl.coins < c) return false; S.pl.coins -= c; if (S.gun.includes(id)) S.pl.gl[id] = gunLv(S, id) + 1; else { S.gun.push(id); S.pl.gl[id] = GI[id].l0; const i = S.geq.slice(0, gunSlots(S)).findIndex(q => !q); if (i >= 0) S.geq[i] = id; } return true; }
export function buyTur(S, id) { const c = turCost(S, id); if (!turOpen(S, id) || S.pl.coins < c) return false; S.pl.coins -= c; if (S.tur.includes(id)) S.pl.tl[id] = turLv(S, id) + 1; else { S.tur.push(id); S.pl.tl[id] = TI[id].l0; } return true; }
export function buyTn(S) { const c = tnCost(S); if (S.pl.coins < c) return false; S.pl.coins -= c; S.pl.tn++; return true; }
export function buySlot(S) { if (S.g3 || S.pl.coins < SLOT3) return false; S.pl.coins -= SLOT3; S.g3 = 1; const i = S.gun.find(id => !S.geq.includes(id)); if (i) S.geq[2] = i; return true; }
export function equip(S, id) { const n = gunSlots(S), i = S.geq.indexOf(id); if (i >= 0) { if (S.geq.filter(Boolean).length < 2) return false; S.geq[i] = null; return true; } const f = S.geq.slice(0, n).findIndex(q => !q); if (f < 0) S.geq[S.geq.slice(0, n).length - 1] = id; else S.geq[f] = id; return true; }
// деталь из гнезда: +1 уровень самому слабому из своего
export function givePart(S) { const cap = Math.min(MAXLV, 3 + S.pl.st), l = [...S.gun.map(id => ['gun', id, gunLv(S, id)]), ...S.tur.map(id => ['tur', id, turLv(S, id)])].filter(q => q[2] < cap).sort((a, b) => a[2] - b[2]); if (!l.length) { const c = Math.round(unitNow(S) * 40); S.pl.coins += c; return { coins: c }; } const [k, id, v] = l[0]; (k === 'gun' ? S.pl.gl : S.pl.tl)[id] = v + 1; return { k, id, lv: v + 1 }; }
// каждая следующая чужая планета дороже: звёзды и модули копятся, а путь не должен сжиматься
export const farK = S => S.planet ? 1 + .22 * Math.max(0, S.done.filter(p => p !== S.planet).length - 1) : 1;
export const upCost = (S, i) => { const k = S.pl.up[i], c = k >= 12 ? Infinity : UP[i].cost(k) * farK(S); return c < 1000 || c === Infinity ? Math.round(c / 10) * 10 : Math.round(c); };
export function buyUp(S, i) { const c = upCost(S, i); if (S.pl.coins < c) return false; S.pl.coins -= c; S.pl.up[i]++; return true; }
export const tierNow = S => { const t = PLANETS[S.planet].tier, st = S.pl.st; return st < t.length ? t[st] : 8 + st - t.length; };
export const unitNow = S => { const t = tierNow(S); return oreV(Math.min(7, t) * 2, t); };

// просьбы посёлка: всегда три, по одной от жителя
export function fillAsks(S) {
  const P = S.pl, T0 = tierNow(S); P.asks = P.asks.filter(a => a.have >= a.n || a.tier === undefined || a.tier >= T0 - (P.best % 300 < 60 ? 1 : 0)); while (P.asks.length < 3) { const r = rng(P.world.seed + P.askN * 977 + 5), t = Math.min(7, tierNow(S)), who = (P.askN * 5 + (P.askN / 6 | 0)) % 6, k = r(), u = unitNow(S), kind = who === 0 && k < .6 ? 'jerk' : who === 5 && k < .6 ? 'beat' : who === 3 && k < .5 ? 'chain' : who === 1 && k < .35 ? 'kill' : 'ore', lim = 14 + 12 * P.up[2]; let a;
    if (kind === 'ore') { const o = r() < .7 ? t * 2 : r() < .6 ? t * 2 + 1 : Math.max(0, t * 2 - 2), n = Math.round(lim * (o & 1 ? .45 : .9) * r.range(.8, 1.4)); a = { o, n, pay: Math.round(oreV(o, tierNow(S)) * n * .75 + u * 8) }; } else a = { n: { jerk: 25 + Math.round(r() * 4) * 5, beat: 4 + r.int(0, 5), chain: 5 + r.int(0, 4), kill: 5 + r.int(0, 5) }[kind], pay: Math.round(u * 22) };
    P.asks.push({ id: P.askN++, who, k: kind, have: 0, tier: T0, ...a }); } return P.asks;
}
const bump = (a, res) => { if (a.k === 'ore') a.have = Math.min(a.n, a.have + (a.o === undefined ? res.stat.ore : res.cg[a.o])); else if (a.k === 'jerk') a.have = Math.max(a.have, Math.min(a.n, Math.round((res.k - 1) * 100))); else if (a.k === 'chain') a.have = Math.max(a.have, Math.min(a.n, res.stat.chain)); else a.have = Math.min(a.n, a.have + Math.round(res.stat[a.k] || 0)); };
export function claim(S, a) { if (a.have < a.n) return null; const P = S.pl; P.coins += a.pay; S.trust[a.who]++; P.asks.splice(P.asks.indexOf(a), 1); fillAsks(S); return { pay: a.pay, who: a.who, story: S.trust[a.who], mod: S.trust[a.who] % 3 === 0 ? giveMod(S, a.id * 13 + a.who) : null }; }

export const freeMods = S => MODS.filter(m => !S.mods.includes(m.id));
export function pickMods(S, n, salt) { const r = rng(S.pl.world.seed * 3 + salt * 71 + S.mods.length * 13); return r.shuffle(freeMods(S)).slice(0, n).map(m => m.id); }
export function giveMod(S, salt) { const [id] = pickMods(S, 1, salt); if (!id) { const c = unitNow(S) * 60; S.pl.coins += c; return { coins: c }; } addMod(S, id); return { id }; }
export function addMod(S, id) { if (S.mods.includes(id)) return; S.mods.push(id); const n = slots(S); while (S.eq.length < n) S.eq.push(null); const i = S.eq.findIndex(e => !e); if (i >= 0 && i < n) S.eq[i] = id; }
export const modPrice = S => Math.round(unitNow(S) * 85 * (1 + S.mods.length * .06));
export const shopMod = S => pickMods(S, 1, S.pl.st * 7 + S.mods.length)[0];

// конец спуска: деньги, находки, задания, дроны учатся доходу
export function settle(S, R) {
  const P = S.pl, res = R.res, out = { ...res, lootMods: [], asksDone: [] }; P.coins += res.total + Math.round(res.loot); S.tot.coins += res.total; P.runs++; P.time += res.t; P.run = null; S.tot.runs++; S.tot.ore += res.stat.ore; S.tot.kill += res.stat.kill; S.tot.fly += res.stat.fly; S.tot.jerk = Math.max(S.tot.jerk, res.k); out.rec = res.depth > P.best + 1; P.best = Math.max(P.best, res.depth); S.tot.depth = Math.max(S.tot.depth, res.depth);
  for (const a of res.arts) if (!S.arts.includes(a)) S.arts.push(a); for (const n of res.notes) if (!S.notes.includes(n)) S.notes.push(n); for (const h of res.mods) out.lootMods.push(giveMod(S, Math.floor(h * 1e6))); out.newB = []; for (const f in res.kills) { if (!S.beast[f]) out.newB.push(f); S.beast[f] = (S.beast[f] || 0) + res.kills[f]; } S.hunt += Math.round(res.hv || 0); out.parts = []; for (let i = 0; i < (res.parts || 0); i++) out.parts.push(givePart(S)); out.got = arm(S);
  for (const a of P.asks) { const was = a.have; bump(a, res); if (a.have >= a.n && was < a.n) out.asksDone.push(a); } for (const a of S.daily.l) bump(a, res); P.inc = P.inc ? P.inc * .75 + (res.total + res.loot) / Math.max(60, res.t + 25) * .25 : (res.total + res.loot) / Math.max(60, res.t + 25);
  for (const q of R.lost) P.pods.push({ x: +q.x.toFixed(1), y: +q.y.toFixed(1), v: q.v }); while (P.pods.length > 12) P.pods.shift(); R.w.heal(() => false, R.y); P.world.beat++; R.w.save(); if (res.dock) { P.st = Math.max(P.st, res.dock); if (res.dock >= PLANETS[S.planet].ty.length) S.endless = Math.max(S.endless, res.dock * LAYER); } fillAsks(S); S.menuStat = `${Math.floor(P.best)} м`; return out;
}
export const dronePerSec = S => S.pl.inc * DRONE.rate(S.pl.drones) * (1 + .25 * starLv(S, 'drone'));
export const droneGain = (S, now) => S.pl.drones && S.pl.dT ? Math.floor(dronePerSec(S) * clamp((now - S.pl.dT) / 1000, 0, DRONE.cap)) : 0;
export function takeDrones(S, now) { const g = droneGain(S, now); S.pl.coins += g; S.pl.dT = now; return g; }
export const droneCost = S => S.pl.drones >= DRONE.max ? Infinity : DRONE.cost(S.pl.drones);
export function buyDrone(S, now) { const c = droneCost(S); if (S.pl.coins < c) return false; takeDrones(S, now); S.pl.coins -= c; S.pl.drones++; S.pl.dT = now; return true; }

export function rollDaily(S, day) { if (S.daily.d === day) return; const r = rng([...day].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)), k = clamp(Math.floor(tierNow(S) / 2.7), 0, 2); S.daily = { d: day, l: r.shuffle(DAILY.slice()).slice(0, 3).map(q => ({ k: q.id, n: q.n[k], have: 0, got: 0, pay: Math.round(unitNow(S) * 30) })) }; }
export function claimDaily(S, a) { if (a.got || a.have < a.n) return null; a.got = 1; S.pl.coins += a.pay; if (S.daily.l.every(q => q.got)) return { pay: a.pay, mod: giveMod(S, S.tot.runs + 501) }; return { pay: a.pay }; }

// конец планеты: звёзды и переход
export function finishPlanet(S, choice) { const P = S.pl; if (P.end) return 0; P.end = 1; if (S.planet === 0) S.choice = choice; if (!S.done.includes(S.planet)) S.done.push(S.planet); const g = (S.planet ? 6 : 8) + (choice === 'wake' ? 2 : 0) + Math.floor(S.arts.length / 10); S.stars += g; return g; }
export const canStar = (S, i) => { const s = STARS[i]; return S.tree[i] < s.max && S.stars >= s.cost && (s.need < 0 || S.tree[s.need] > 0); };
export function buyStar(S, i) { if (!canStar(S, i)) return false; S.stars -= STARS[i].cost; S.tree[i]++; if (STARS[i].id === 'slot') S.eq.push(null); return true; }
export function goPlanet(S, p) { if (p === S.planet) return; const { world, run, ...rest } = S.pl; S.other[S.planet] = { ...rest, seed: world.seed, open: world.open }; const o = S.other[p]; delete S.other[p]; S.planet = p; if (o) { const { seed, open, ...r } = o; S.pl = { ...newPlanet(seed), ...r }; S.pl.world.open = open; } else { S.pl = newPlanet(4000 + p * 733 + S.tot.runs); const n = starLv(S, 'start'); S.pl.up = S.pl.up.map(() => n); } arm(S); fillAsks(S); }
export const goal = S => { const P = S.pl, top = P.st * LAYER, G = PLANETS[S.planet], next = (P.st + 1) * LAYER; return { near: P.best < top + 285 ? [50, 100, 150, 200, 250, 285].map(x => x + top).find(x => x > P.best) || next : next, mid: next, far: G.ty.length * LAYER }; };
