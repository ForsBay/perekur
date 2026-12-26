// «Стирание»: бесконечные ночи. Чистая логика без экрана: годится и для игры, и для прогонов баланса
import { rng } from '../lib/core.js';
import { GIFTS, UNITS } from './content.js';
import { nightComp, nightLv, nightBudget, nightMul } from './meta.js';
import { wave, spawn, stat } from './logic.js';
import { makeBoss } from './bosses.js';
const MINI = ['blot', 'scissors', 'eraser', 'compass', 'stapler', 'hand'];
const G = Object.fromEntries(GIFTS.map(g => [g.id, g]));
export class Night {
  constructor(s, seed = 1, z) { this.R = rng(seed * 31 + 7); this.z = z ? structuredClone(z) : { n: 0, st: 'rest', t: 20, q: [], g: {}, offer: null }; if (z) { for (const [k, c] of Object.entries(z.g)) for (let i = 0; i < c; i++) this.apply(s, k, true); this.level(s); } }
  level(s) { const T = s.T[1]; const n = Math.max(1, this.z.n); T.p.lv = nightLv(n); T.m.hp = nightMul(n); T.m.dmg = 1 + (nightMul(n) - 1) * .7; T.st = {}; }
  refresh(s) { const T = s.T[0]; T.st = {}; for (const u of s.units) if (!u.tm && !u.b.fix) { const k = u.hp / u.mhp; u.b = stat(s, 0, u.k); u.mhp = u.b.hp; u.hp = u.mhp * k; } }
  apply(s, id, quiet) {
    const T = s.T[0], g = G[id]; for (const [k, v] of Object.entries(g.m || {})) if (k !== 'statue') T.m[k] *= v; for (const [k, v] of Object.entries(g.add || {})) T.m[k] += v;
    if (g.m?.statue && s.st0) { const k = s.st0.hp / s.st0.mhp; s.st0.mhp *= g.m.statue; s.st0.hp = quiet ? s.st0.mhp * k : s.st0.mhp; } if (id === 'turret' && s.st0) s.st0.b = { ...s.st0.b, dmg: s.st0.b.dmg * 2 }; if (g.spawn && !quiet) for (const k of g.spawn) spawn(s, 0, k, 190 + this.R() * 60); this.refresh(s);
  }
  pick(s, id) { const z = this.z; z.g[id] = (z.g[id] || 0) + 1; this.apply(s, id); z.offer = null; z.st = 'rest'; z.t = 15; }
  offer() { const l = GIFTS.filter(g => (this.z.g[g.id] || 0) < g.max); return this.R.shuffle(l).slice(0, 3).map(g => g.id); }
  step(s, dt) {                                                                  // отдаёт события для экрана
    const z = this.z, out = []; if (s.over || z.st === 'gift') return out; z.t -= dt;
    if (z.st === 'rest') { if (z.t > 0) return out; z.n++; z.st = 'fight'; z.t = 0; this.level(s); const B = nightBudget(z.n), boss = z.n % 5 === 0; z.q = [.36, .3, .34].map((p, i) => ({ t: i * 12, b: B * p * (boss ? .62 : 1) })); z.age = 0; s.T[1].order = 'att';
      if (boss) { const id = MINI[(z.n / 5 - 1) % MINI.length], u = makeBoss(s, id, s.L - 90, 150, { mini: 1, hpk: .2 + z.n * .022 }); u.calm = 0; out.push({ t: 'boss', k: id }); } out.push({ t: 'dusk', n: z.n }); return out; }
    z.age += dt; for (const q of z.q) if (!q.done && z.age >= q.t) { q.done = 1; wave(s, q.b, nightComp(z.n), s.L - 60); } const left = z.q.some(q => !q.done), foes = s.units.filter(u => u.tm && !u.b.fix && !u.life).length;
    if (!left && (!foes || z.age > 95 && foes < 5)) { const gold = 70 + z.n * 12, T = s.T[0]; T.gold += gold; T.ink += 25; if (s.st0) s.st0.hp = Math.min(s.st0.mhp, s.st0.hp + s.st0.mhp * .14); z.st = 'gift'; z.offer = this.offer(); out.push({ t: 'dawn', n: z.n, gold, offer: z.offer }); }
    return out;
  }
  reward() { const n = Math.max(0, this.z.n - 1); return { marks: Math.round((n * 14 + n * n * .9) / 5) * 5, wax: Math.floor(n / 5) }; }
}
