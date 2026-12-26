// Прогресс между забегами: счётчики, задания, открытия, мастерская. Без DOM
import { QUESTS, NODES, nodeCost, HEROES, MAPS, WEAPONS, DAILY, STAR, SCRAP, BOSSES, ITEMS } from './content.js';
import { payout } from './logic.js';
export const val = (D, k) => { const [a, b] = k.split('.'); const v = D[a][b]; return a === 'n' ? v.length : v; };
export const today = () => Math.floor((Date.now() - 4 * 36e5) / 864e5);
export const dayOf = d => DAILY[(d * 5 + 3) % DAILY.length];
export const starOf = xp => { let i = 0; while (i < 5 && xp >= STAR[i + 1]) i++; return i; };
export const inBranch = (D, b) => NODES.filter(n => n.b === b).reduce((s, n) => s + (D.tree[n.id] || 0), 0);
export const nodeOpen = (D, n) => inBranch(D, n.b) >= n.req;
export const canBuy = (D, n) => { const l = D.tree[n.id] || 0; return l < n.n && nodeOpen(D, n) && D.coin >= nodeCost(n, l); };
export function buy(D, n) { if (!canBuy(D, n)) return false; const l = D.tree[n.id] || 0; D.coin -= nodeCost(n, l); D.tree[n.id] = l + 1; return true; }
export const treeSum = D => NODES.reduce((s, n) => s + (D.tree[n.id] || 0), 0), TREE_MAX = NODES.reduce((s, n) => s + n.n, 0);
const uniq = (l, v) => { if (!l.includes(v)) l.push(v); };
export function reward(q) { const r = q.r, o = []; if (r.coin) o.push({ k: 'coin', v: r.coin }); if (r.w) o.push({ k: 'w', v: r.w, name: WEAPONS.find(w => w.id === r.w).name }); if (r.hero) o.push({ k: 'hero', v: r.hero, name: HEROES.find(w => w.id === r.hero).name }); if (r.map) o.push({ k: 'map', v: r.map, name: MAPS.find(w => w.id === r.map).name }); return o; }
export function checkQuests(D) {
  const out = []; for (const q of QUESTS) if (!D.done.includes(q.id) && val(D, q.k) >= q.v) { D.done.push(q.id); if (q.r.coin) D.coin += q.r.coin; if (q.r.w) uniq(D.weapons, q.r.w); if (q.r.hero) uniq(D.heroes, q.r.hero); if (q.r.map) uniq(D.maps, q.r.map); out.push(q); } return out;
}
// счётчики копятся по ходу забега, чтобы задания закрывались сразу: base хранит уже учтённое
export function flush(D, S, base) {
  const st = S.st, a = { kills: st.kills, throws: st.throws, bosses: st.bosses.length, jobs: st.jobs, hose: st.hose, thief: st.thief, gold: st.gold, shelves: st.ballSh || 0, wins: S.win ? 1 : 0, switches: st.switches, weak: st.weak, time: Math.round(S.t) }; for (const k in a) { D.c[k] += a[k] - (base[k] || 0); base[k] = a[k]; }
  const b = { ring: st.ring, min: S.t / 60, lvl: S.lvl, sweep: st.best, clean: st.clean, burst: st.burst, kills: st.kills, threat: S.win ? S.threat : 0 }; for (const k in b) D.b[k] = Math.max(D.b[k], b[k]); for (const c of st.coms) uniq(D.n.coms, c); for (const c of st.evos) uniq(D.n.evos, c); for (const c of st.bosses) uniq(D.n.bosses, c); for (const k in S.seen) uniq(D.seen, +k); if (S.win) { uniq(D.n.mapwin, S.map.id); uniq(D.n.herowin, S.hero.id); if (S.threat >= D.tmax && D.tmax < 10) { D.tmax = S.threat + 1; S.tup = D.tmax; } }
}
export function finish(D, S, base) {
  const rec = S.t / 60 > D.b.min; flush(D, S, base); const coin = payout(S), s0 = starOf(D.hs[S.hero.id] || 0); D.coin += coin; D.c.coin += coin; D.c.runs++; D.hs[S.hero.id] = (D.hs[S.hero.id] || 0) + Math.round(S.st.kills * .6 + S.t); D.run = null; let day = 0; if (S.day) { const d = today(); if (D.day.d !== d) D.day = { d, done: false, best: 0 }; D.day.best = Math.max(D.day.best, S.t); if (!D.day.done && S.t >= 480) { D.day.done = true; day = 150 + treeSum(D) * 6; D.coin += day; } }
  D.menuStat = D.b.min >= 1 ? `Рекорд ${Math.floor(D.b.min)}:${String(Math.floor(D.b.min * 60 % 60)).padStart(2, '0')}` : ''; return { coin, rec, day, star: starOf(D.hs[S.hero.id]) > s0 ? starOf(D.hs[S.hero.id]) : 0 };
}
// ближняя, средняя и дальняя цель
export function goals(D) {
  const l = QUESTS.filter(q => !D.done.includes(q.id)).map(q => ({ q, k: Math.min(1, val(D, q.k) / q.v) })); const near = l.slice(0, 6).sort((a, b) => b.k - a.k)[0], mid = l.find(x => x !== near && (x.q.r.hero || x.q.r.map || x.q.r.w)) || l.find(x => x !== near), far = [...l].reverse().find(x => x !== near && x !== mid && (x.q.id === 'q_win' || x.q.r.coin >= 1000)); return [l.find(x => x.q.id === 'q_win') && far && near?.q.id !== 'q_win' && mid?.q.id !== 'q_win' ? [near, mid, l.find(x => x.q.id === 'q_win')] : [near, mid, far]][0].filter(Boolean);
}
export const cheapest = D => NODES.filter(n => (D.tree[n.id] || 0) < n.n && nodeOpen(D, n)).map(n => ({ n, c: nodeCost(n, D.tree[n.id] || 0) })).sort((a, b) => a.c - b.c)[0];
