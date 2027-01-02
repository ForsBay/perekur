// «Рикошет»: чистая логика. Единица длины — клетка, ось y вниз. Картинка и звук живут на событиях S.ev
import { LEVELS, KINDS, BOSSES, PERKS, EVOS, ABILS, waves } from './data.js';
export const R = .135, SPEED = 17, LIVE = 720, MINA = .14;
const { min, max, abs, floor, ceil, round, sin, cos, PI, hypot } = Math, cl = (v, a, b) => v < a ? a : v > b ? b : v;
export let HP = 1; export const setHP = v => { HP = v; };
const PASS = { portal: 1, plus: 1, split: 1, heart: 1 }, HARD = { steel: 1, bumper: 1 };
/* рисунки рядов: u 0..1 поперёк, c от середины, r ряд куска */
const PAT = {
  check: [6, (c, r) => (c + r) % 2 === 0 || r % 3 === 0], stripe: [6, (c, r) => r % 3 !== 2], diamond: [8, (c, r, C, m) => abs((m + r) % 6 - 3) <= 1 || r % 4 === 0], arch: [7, (c, r, C, m) => r < 2 || m % 4 === 0 || m % 4 === 3], tunnel: [7, (c, r, C, m) => m > C * .12 && (m % 3 !== 1 || r % 4 === 0)], castle: [7, (c, r, C, m) => r > 2 ? m % 4 < 3 : r === 0 ? m % 2 === 0 : m % 6 < 4],
  zig: [8, (c, r) => (c + abs(r % 8 - 4)) % 4 < 2], rings: [8, (c, r, C, m) => { const d = hypot(m % 7 - 3.5, r - 3.5); return d < 1.2 || d > 2.3 && d < 3.7; }], pyramid: [6, (c, r, C, m) => m % 7 <= 5 - r || r === 0], tower: [8, (c, r, C, m) => m % 3 < 2 && (r + floor(m / 3)) % 5 !== 4], block: [6, (c, r) => c % 5 < 4 && r % 4 < 3], maze: [8, (c, r, C, m) => r % 2 ? (m * 7 + r * 3) % 5 === 0 : (m * 3 + r) % 5 !== 0],
  heart: [8, (c, r, C, m) => { const x = (m % 8 - 3.5) / 3.2, y = (3.6 - r) / 3.2, q = x * x + y * y - 1; return q * q * q - x * x * y * y * y < 0; }], rain: [6, (c, r) => (c * 5 + r * 3) % 7 < 4],
};
export class Sim {
  constructor(o) {
    Object.assign(this, { i: 0, C: 9, N: 12, seed: 1, perm: {}, ease: 0, endless: 0, bot: 0 }, o); const S = this; S.rs = S.seed | 0; S.K = S.C / 9; S.lv = S.endless ? null : LEVELS[S.i]; S.W = S.endless ? 1e9 : waves(S.i);
    S.b = []; S.balls = []; S.ev = []; S.id = 1; S.wave = 0; S.vol = 0; S.phase = 'aim'; S.hearts = S.hmax = 3 + (S.perm.heart || 0); S.pk = {}; S.evo = {}; S.picks = 0; S.xp = 0; S.xl = 0; S.en = 15 * (S.perm.charge || 0); S.rolls = 1 + (S.perm.roll || 0); S.coins = 0; S.score = 0; S.kills = 0; S.bosses = 0; S.n = round((11 + (S.perm.ball || 0)) * S.K); S.lx = S.C / 2; S.t = 0; S.avg = 0; S.q = []; S.stage = 0; S.leaks = 0; S.time = 0;
    S.turrets = []; S.floorY = S.N + .78; S.ly = S.N + .55; S.rebuild();
    const n = min(6, S.N - 5); for (let r = n - 1; r >= 0; r--) S.feed(r); S.picks = S.perm.start || 0; if (S.picks) S.offer(); S.ev.length = 0;
  }
  rnd() { let a = this.rs = this.rs + 0x6D2B79F5 | 0, t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  one(l) { return l[floor(this.rnd() * l.length)]; }
  at(c, r) { return c < 0 || r < 0 || c >= this.C || r >= this.N + 1 ? null : this.g[r * this.C + c]; }
  rebuild() { const S = this; S.g = new Array(S.C * (S.N + 2)).fill(null); for (const b of S.b) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.r + y >= 0 && b.r + y < S.N + 1) S.g[(b.r + y) * S.C + b.c + x] = b; }
  get mids() { return !this.lv?.mid ? 0 : this.i < 5 ? 1 : 2; }
  lv2() { const l = Object.keys(BOSSES).filter(k => k !== this.lv.mid && k !== this.lv.boss && k !== 'dragon' && (k !== 'eye' || this.i > 20)); return l[(this.i * 5 + 2) % l.length]; }
  get boss() { return this.b.filter(b => b.boss); }
  /* сколько прочности в обычном блоке этой волны. Половина по плану, половина по тому, как игрок бьёт на самом деле: слишком слабому набору блоки слабее */
  base(w = this.wave) {
    const S = this, L = S.endless ? 6 + w * .3 : S.i, plan = (1.9 + w * .34 + w * w * .0125) * (1 + L * .034) * (4.3 + min(1.9, L * .055)) * HP * (S.K > 1.6 ? .64 : 1) * (S.lv?.tw.hp || 1); let k = 1;
    if (S.avg && S.vol > 3) k = cl((S.avg / S.K / 4.6 / plan) ** .5, .55, 1.3); return max(1, plan * k * (1 - .1 * min(5, S.ease)));
  }
  add(k, c, r, hp, o) { const b = { id: this.id++, k, c, r, w: 1, h: 1, hp: ceil(hp || 1), q: 0, ...o }; b.max = b.hp; this.b.push(b); for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) this.g[(r + y) * this.C + c + x] = b; this.ev.push({ t: 'new', b }); return b; }
  /* один новый ряд */
  feed(r = 0) {
    const S = this, tw = S.lv?.tw || {}, mix = S.lv?.mix || S.emix(); if (!S.pat || S.pr >= PAT[S.pat][0]) { const l = tw.pat || Object.keys(PAT); let p; do p = S.one(l); while (p === S.pat && l.length > 1); S.pat = p; S.pr = 0; S.po = floor(S.rnd() * 5); S.hue = floor(S.rnd() * 4); }
    const f = PAT[S.pat][1], w = ++S.wave, hp = S.base(w), low = S.b.reduce((m, b) => b.boss || PASS[b.k] ? m : max(m, b.r), 0) / S.N, calm = low > .78 ? .62 : low > .62 ? .82 : 1, rest = w % 9 === 0, pr = S.pr++; let put = 0; const cells = [];
    for (let c = 0; c < S.C; c++) { if (S.at(c, r)) continue; const m = floor(abs(c - (S.C - 1) / 2)) + (pr > 99 ? 0 : S.po % 3), on = f(c + S.po, pr, S.C, m) && S.rnd() < .9 * calm * (tw.dense || 1) * (w < 4 ? .8 : 1); if (!on) { if (S.rnd() < .05) cells.push(c); continue; } put++; S.block(c, r, hp, mix, rest, c, pr); }
    if (!put) S.block(floor(S.rnd() * S.C), r, hp, mix, 0, 0, pr);
    // находки ставим в пустые клетки ряда
    const free = []; for (let c = 0; c < S.C; c++) if (!S.at(c, r)) free.push(c); const take = () => free.splice(floor(S.rnd() * free.length), 1)[0], n = ceil(S.K * .55 + S.rnd() * .6);
    for (let i = 0; i < n && free.length; i++) S.add('plus', take(), r); if (free.length && mix.split && S.rnd() < mix.split * .05 * S.K) S.add('split', take(), r); if (free.length && S.hearts < S.hmax && S.rnd() < .035) S.add('heart', take(), r);
    if (mix.portal && free.length > 1 && S.rnd() < mix.portal * .06 && S.b.filter(b => b.k === 'portal').length < 4) { const pid = S.id; S.add('portal', take(), r, 1, { pid }); S.add('portal', take(), r, 1, { pid }); }
  }
  emix() { const w = this.wave; if (!this.em || w % 14 === 0 && this.emw !== w) { this.emw = w; const l = ['bomb', 'row', 'col', 'armor', 'ghost', 'crystal', 'bumper', 'gold', 'split', 'portal', 'steel']; this.em = { wedge: 10, gold: 2, chest: .6 }; for (let i = 0; i < min(4, 1 + w / 14); i++) { const k = this.one(l); this.em[k] = k === 'bumper' || k === 'portal' || k === 'steel' ? 4 : 10; } } return this.em; }
  block(c, r, hp, mix, rest, col, pr) {
    const S = this, luck = 1 + .15 * (S.perm.luck || 0); let v = S.rnd() * 100, k = 'cube'; for (const q in mix) { if (PASS[q]) continue; const w = mix[q] * (q === 'gold' || q === 'chest' ? luck : 1); if ((v -= w) < 0) { k = q; break; } }
    if (S.wave < 3 && HARD[k]) k = 'cube'; let h = hp * KINDS[k].hp * (.65 + S.rnd() * .7) * (rest ? .55 : 1); if (k === 'cube' && S.rnd() < .09) h *= 2.1; S.add(k, c, r, h, { q: k === 'wedge' ? floor(S.rnd() * 4) : 0, hu: (S.hue + floor(pr / 2) + (col % 4 === 0 ? 1 : 0)) % 4 });
  }
  spawnBoss(k, mid) {
    const S = this, big = S.C > 14, w = (mid ? 2 : 3) + (big ? 1 : 0), h = mid ? 2 : 3, tw = k === 'twins', hp = S.base() * S.K ** .66 * (mid ? S.bosses ? 18 : 8 : 34) * BOSSES[k].hp, R0 = 0;
    for (const b of S.b.slice()) if (b.r < h + R0 && !b.boss) S.drop(b); S.rebuild(); S.stage = mid ? 1 : 3; S.ev.push({ t: 'bossin', k, mid });
    const mk = (c, o) => S.add('boss', c, R0, hp, { boss: k, w, h, mid, dir: 1, sh: 2, act: 1, age: 0, ...o }); if (tw) { mk(floor(S.C * .25 - w / 2) + (big ? 0 : 0), {}); mk(min(S.C - w, ceil(S.C * .75 - w / 2)), { act: 0, dir: -1 }); } else mk(floor((S.C - w) / 2)); if (k === 'eye' || k === 'dragon') S.guards();
  }
  guards() { const S = this, b = S.boss[0]; if (!b) return; const l = []; for (let r = b.r; r < b.r + b.h + 1; r++) for (let c = b.c - 2; c < b.c + b.w + 2; c++) if (c >= 0 && c < S.C && !S.at(c, r)) l.push([c, r]); for (let i = 0; i < 3 + (S.K > 2 ? 2 : 0) && l.length; i++) { const [c, r] = l.splice(floor(S.rnd() * l.length), 1)[0]; S.add('guard', c, r, S.base() * 1.5, {}); } }
  near(b, n, d = 2) { const S = this, l = []; for (let r = max(0, b.r - 1); r <= min(S.N - 3, b.r + b.h + d); r++) for (let c = b.c - d; c < b.c + b.w + d; c++) if (c >= 0 && c < S.C && !S.at(c, r)) l.push([c, r]); const o = []; while (o.length < n && l.length) o.push(l.splice(floor(S.rnd() * l.length), 1)[0]); return o; }
  bossTurn(b) {
    const S = this, hp = S.base(), n = max(1, round(S.K * (b.mid ? .8 : 1.1))), rage = b.hp < b.max * .5; b.age++; S.ev.push({ t: 'bossact', b });
    for (let i = 0; i < 1 + (b.boss === 'dragon' && rage ? 1 : 0); i++) { let c = b.c + b.dir; const bad = c < 0 || c + b.w > S.C || S.boss.some(o => o !== b && c < o.c + o.w && o.c < c + b.w); if (bad) { b.dir *= -1; c = b.c + b.dir; } if (c >= 0 && c + b.w <= S.C && !S.boss.some(o => o !== b && c < o.c + o.w && o.c < c + b.w)) { for (const o of S.b.slice()) if (o !== b && o.c < c + b.w && c < o.c + o.w && o.r < b.r + b.h) S.drop(o); b.c = c; S.rebuild(); } }
    if (b.boss === 'slime') for (const [c, r] of S.near(b, n + 1)) S.add('slime', c, r, hp * .6, { hu: 2 });
    if (b.boss === 'knight') b.sh = [2, 1, 0, 3][b.age % 4]; if (b.boss === 'magnet') b.pol = b.age % 2 ? -1 : 1; if (b.boss === 'twins') for (const t of S.boss) if (t === b) b.act = S.boss.length === 1 ? 1 : (S.vol + (b === S.boss[0] ? 0 : 1)) % 2;
    if (b.boss === 'smith') { const l = S.b.filter(o => ['cube', 'wedge', 'slime'].includes(o.k)).sort(() => S.rnd() - .5).slice(0, n + 1); for (const o of l) { o.k = 'armor'; o.q = 0;  S.ev.push({ t: 'forge', b: o }); } }
    if (b.boss === 'spider' || b.boss === 'dragon') for (const [c, r] of S.near(b, b.boss === 'dragon' ? max(1, round(n * .7)) : n, 1)) S.add('shot', c, r, hp * .9, {});
    if ((b.boss === 'eye' || b.boss === 'dragon') && !S.b.some(o => o.k === 'guard') && b.age - (b.ga || 0) > 2) { b.ga = b.age; S.guards(); }
  }
  /* ---------- залп ---------- */
  fire(a) { const S = this; if (S.phase !== 'aim') return false; a = cl(a, -PI + MINA, -MINA); S.phase = 'fly'; S.vol++; S.t = 0; S.q = { n: S.n, i: 0, t: 0, a }; S.land = null; S.hits = 0; S.rage = 0; S.dealt = 0; S.vk = 0; S.shardN = 0; S.up = {}; S.gap = min(.055, 1.7 / S.n); S.down = 0; S.hole = null; S.sawT = 0; S.tt = 0;
    if (S.pk.hole) { let best = null, m = -1; for (let i = 0; i < 24; i++) { const c = 1 + S.rnd() * (S.C - 2), r = 1 + S.rnd() * (S.N - 4); let n = 0; for (const b of S.b) if (!PASS[b.k] && abs(b.c + .5 - c) < 2.2 && abs(b.r + .5 - r) < 2.2) n++; if (n > m) { m = n; best = [c, r]; } } S.hole = { x: best[0], y: best[1], t: .6 }; S.ev.push({ t: 'hole', x: best[0], y: best[1] }); } S.ev.push({ t: 'fire' }); return true; }
  shoot(a, x = this.lx, y = this.ly, o = {}) { if (this.balls.length >= LIVE) return null; const b = { id: this.id++, x, y, vx: cos(a) * SPEED, vy: sin(a) * SPEED, m: 1, pw: 0, r: R, fl: 0, sp: 0, hot: 0, ...o }; this.balls.push(b); return b; }
  launch() {
    const S = this, q = S.q, i = q.i++, e = (k, l) => S.pk[k] && i % l[S.pk[k] - 1] === 0, o = {}, P = S.pk; if (i < round(2 * (P.drill || 0) * S.K) || S.evo.borer && i % 2) o.dr = 1; if (S.evo.volcano || e('fire', [6, 5, 4, 3, 2])) o.fi = 1; if (S.evo.blizzard || P.ice && (i + 1) % [7, 6, 5, 4, 3][P.ice - 1] === 0) o.ic = 1; if (S.evo.swarm || P.split && (i + 2) % [6, 5, 4, 3, 2][P.split - 1] === 0) o.sp = 1;
    if (P.giant && i === q.n - 1) { o.m = 8 + 6 * P.giant; o.r = .3; o.gi = 1; } S.shoot(q.a, S.lx, S.ly, o); S.ev.push({ t: 'shot' });
  }
  dmg(ball) { const S = this; return (1 + .25 * (S.pk.dmg || 0)) * (1 + .06 * (S.perm.power || 0)) * (1 + S.rage) * (ball ? ball.m * (1 + ball.hot) : 1); }
  step(dt) {
    const S = this; S.time += dt; if (S.phase !== 'fly') return; S.t += dt; const q = S.q, sp = S.t > 5 ? min(4.5, 1 + (S.t - 5) * .3) : 1; dt *= S.fast ? max(sp, 3) : sp;
    if (q.i < q.n) { q.t -= dt; while (q.t <= 0 && q.i < q.n) { S.launch(); q.t += S.gap; } }
    const mg = S.b.filter(b => b.boss === 'magnet'), n = max(1, ceil(SPEED * dt / .115)), h = dt / n; for (const b of S.balls) { if (b.dead) continue; if (mg.length || S.hole) S.pull(b, mg, dt); for (let i = 0; i < n && !b.dead; i++) S.move(b, h); }
    if (S.pk.turret) S.turret(dt); if (S.pk.saw) S.saw(dt); if (S.hole) { S.hole.t -= dt; if (S.hole.t <= 0) { S.hole.t = .5; const H = S.hole; S.area(H.x, H.y, 1.9, S.base() * (.1 + .07 * S.pk.hole), 'hole'); } } S.burnT = (S.burnT || 0) + dt; if (S.burnT > .4) { S.burnT = 0; for (const b of S.b.slice()) if (b.burn && !b.dead) S.hurt(b, b.max * .05 * (b.boss ? .15 : 1) + S.dmg() * b.burn * .5, 'burn'); }
    if (S.balls.some(b => b.dead)) S.balls = S.balls.filter(b => !b.dead); if (q.i >= q.n && !S.balls.length) S.turn(); else if (S.t > 40) S.recall();
  }
  pull(b, mg, dt) { const S = this; for (const m of mg) { const x = m.c + m.w / 2 - b.x, y = m.r + m.h / 2 - b.y, d = max(1.5, hypot(x, y)), f = 46 * (m.pol || 1) / d * dt; b.vx += x / d * f; b.vy += y / d * f; } if (S.hole) { const x = S.hole.x - b.x, y = S.hole.y - b.y, d = hypot(x, y); if (d < 3.4 && d > .5) { b.vx += x / d * 34 * dt; b.vy += y / d * 34 * dt; } } const v = SPEED / (hypot(b.vx, b.vy) || 1); b.vx *= v; b.vy *= v; }
  move(b, h) {
    const S = this, r = b.r, C = S.C; b.x += b.vx * h; b.y += b.vy * h; let wall = 0;
    if (b.x < r) { b.x = r; b.vx = abs(b.vx); wall = 1; } else if (b.x > C - r) { b.x = C - r; b.vx = -abs(b.vx); wall = 1; } if (b.y < r) { b.y = r; b.vy = abs(b.vy); wall = 1; }
    if (wall) { if (S.pk.heat && b.hot < 4) b.hot += .08 * S.pk.heat; if (S.pk.seek && !b.sk && S.rnd() < .2 * S.pk.seek) S.seek(b); S.ev.push({ t: 'wall', x: b.x, y: b.y }); }
    if (b.y > S.floorY) { const lim = round(5 * (S.pk.floor || 0) * S.K); if (S.down < lim && !b.fl) { S.down++; b.fl = 1; b.y = S.floorY; b.vy = -abs(b.vy); S.ev.push({ t: 'tramp', x: b.x }); } else { b.dead = 1; if (S.land === null) S.land = b.x; S.ev.push({ t: 'land', x: b.x }); } return; }
    const c0 = floor(b.x - r), c1 = floor(b.x + r), r0 = floor(b.y - r), r1 = floor(b.y + r); for (let y = r0; y <= r1; y++) for (let x = c0; x <= c1; x++) { const o = S.at(x, y); if (o && !o.dead && S.touch(b, o)) return; }
  }
  seek(b) { const S = this; let d = 1e9, t = null; for (const o of S.b) { if (PASS[o.k] || HARD[o.k] || o.gh) continue; const q = hypot(o.c + o.w / 2 - b.x, o.r + o.h / 2 - b.y) * (o.boss ? .6 : 1); if (q < d && q > 1) { d = q; t = o; } } if (!t) return; const x = t.c + t.w / 2 - b.x, y = t.r + t.h / 2 - b.y; b.vx = x / hypot(x, y) * SPEED; b.vy = y / hypot(x, y) * SPEED; b.sk = 1; }
  touch(b, o) {
    const S = this, r = b.r;
    if (PASS[o.k]) { const d = hypot(o.c + .5 - b.x, o.r + .5 - b.y); if (d > .36 + r) return false; if (o.k === 'portal') { if (b.por === o.pid && S.t - b.pt < .25) return false; const e = S.b.find(p => p.k === 'portal' && p.pid === o.pid && p !== o); if (!e) return false; b.x = e.c + .5; b.y = e.r + .5; b.por = o.pid; b.pt = S.t; S.ev.push({ t: 'warp', x: o.c + .5, y: o.r + .5, X: b.x, Y: b.y }); return true; }
      if (o.k === 'split') { b.ss ||= {}; if (b.ss[o.id]) return false; b.ss[o.id] = 1; o.used = (o.used || 0) + 1; const a = Math.atan2(b.vy, b.vx), c = S.shoot(a + .3, b.x, b.y, { ...b, id: S.id++ }); if (c) { c.ss = { ...b.ss }; c.vx = cos(a + .3) * SPEED; c.vy = sin(a + .3) * SPEED; } b.vx = cos(a - .3) * SPEED; b.vy = sin(a - .3) * SPEED; S.ev.push({ t: 'split', x: b.x, y: b.y }); return false; }
      if (o.k === 'plus') { const n = max(1, round(S.rnd() * .4 + .8)); S.n += n; S.ev.push({ t: 'plus', b: o, n }); } else if (o.k === 'heart') { S.hearts = min(S.hmax, S.hearts + 1); S.ev.push({ t: 'heart', b: o }); } S.drop(o, 1); return false; }
    if (o.gh) return false; if (o.k === 'bumper') { const x = b.x - o.c - .5, y = b.y - o.r - .5, d = hypot(x, y); if (d > .44 + r) return false; const nx = x / (d || 1), ny = y / (d || 1); const v = b.vx * nx + b.vy * ny; if (v < 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; } b.x = o.c + .5 + nx * (.45 + r); b.y = o.r + .5 + ny * (.45 + r); if (b.hot < 3) b.hot += .25; S.fix(b); S.ev.push({ t: 'bump', b: o }); return true; }
    const hw = o.w / 2, hh = o.h / 2, x = b.x - o.c - hw, y = b.y - o.r - hh, sx = abs(x) - hw, sy = abs(y) - hh; if (sx >= r || sy >= r || sx > 0 && sy > 0 && hypot(sx, sy) >= r) return false; let nx = 0, ny = 0, s;
    // соседний блок вплотную: о шов между ними шарик не спотыкается
    const gx = S.solid(x > 0 ? o.c + o.w : o.c - 1, floor(b.y)), gy = S.solid(floor(b.x), y > 0 ? o.r + o.h : o.r - 1); let ax = sx > sy; if (ax && gx && !gy) ax = false; else if (!ax && gy && !gx) ax = true; if (ax) { nx = x > 0 ? 1 : -1; s = sx; } else { ny = y > 0 ? 1 : -1; s = sy; }
    if (o.k === 'wedge') { const ux = o.q === 0 || o.q === 3 ? 1 : -1, uy = o.q < 2 ? -1 : 1, d = (x * ux + y * uy) * .7071; if (d >= r) return false; if (d > s - .08) { nx = ux * .7071; ny = uy * .7071; s = d; } }   // q: где прямой угол, 0 слева внизу, 1 справа внизу, 2 справа вверху, 3 слева вверху
    const v = b.vx * nx + b.vy * ny, dr = b.dr && o.k !== 'steel' && !o.boss; if (dr) { if (b.in === o.id) return false; b.in = o.id; S.hit(b, o, nx, ny); return false; }
    if (v < 0) { b.vx -= 2 * v * nx; b.vy -= 2 * v * ny; } b.x += nx * (r - s + .002); b.y += ny * (r - s + .002); S.fix(b); b.sk = 0; S.hit(b, o, nx, ny); return true;
  }
  solid(c, r) { const o = this.at(c, r); return o && !PASS[o.k] && !o.gh && o.k !== 'bumper' && o.k !== 'wedge'; }
  fix(b) { const v = hypot(b.vx, b.vy) || 1; b.vx *= SPEED / v; b.vy *= SPEED / v; if (abs(b.vy) < 1.5) { const k = this.rnd() < .5 && b.vy < 0 ? -1 : 1; b.vy = 2.2 * k; b.vx = Math.sign(b.vx || 1) * Math.sqrt(SPEED * SPEED - b.vy * b.vy); } }
  hit(b, o, nx, ny) {
    const S = this, P = S.pk; if (o.k === 'steel') { S.ev.push({ t: 'clink', x: b.x, y: b.y }); return; } S.hits++; let d = S.dmg(b), cr = 0;
    if (o.k === 'armor' && ny > .5) { d *= .4; S.ev.push({ t: 'clink', x: b.x, y: b.y }); } if (o.fz) d *= 1.6; if (P.crit && S.rnd() < .06 * P.crit) { d *= 5; cr = 1; } if (b.fi) o.burn = max(o.burn || 0, 1 + (P.fire || 1)); if (b.ic && !o.boss) o.fz = 1;
    if (b.sp) { b.sp = 0; const a = Math.atan2(b.vy, b.vx), c = S.shoot(a + .5, b.x, b.y, { m: b.m, hot: b.hot, fi: b.fi, ic: b.ic, r: b.r === R ? R : .2 }); if (c) S.ev.push({ t: 'split', x: b.x, y: b.y }); }
    S.hurt(o, d, cr ? 'crit' : '', b.x - nx * .1, b.y - ny * .1, nx, ny);
    if (P.bolt && S.hits % [14, 11, 9, 7, 5][P.bolt - 1] === 0) { let p = o, l = S.b.filter(e => e !== o && !PASS[e.k] && !HARD[e.k] && !e.dead && !e.gh && hypot(e.c - o.c, e.r - o.r) < 4).sort((a, c) => hypot(a.c - o.c, a.r - o.r) - hypot(c.c - o.c, c.r - o.r)).slice(0, 1 + P.bolt + (S.evo.storm ? 3 : 0)); for (const e of l) { S.ev.push({ t: 'bolt', x: p.c + p.w / 2, y: p.r + p.h / 2, X: e.c + e.w / 2, Y: e.r + e.h / 2 }); S.hurt(e, S.dmg() * (S.evo.storm ? 10 : 2.5), 'bolt'); p = e; } }
    if (P.laser && S.hits % [26, 22, 18, 14, 10][P.laser - 1] === 0) { S.beam('col', o.c + floor(S.rnd() * o.w), o.r, S.dmg() * 3); if (S.evo.prism) S.beam('row', o.c, o.r + floor(S.rnd() * o.h), S.dmg() * 3); }
  }
  beam(k, c, r, d) { const S = this; S.ev.push({ t: 'beam', k, c, r }); for (const o of S.b.slice()) if (!o.dead && !PASS[o.k] && !HARD[o.k] && !o.gh && (k === 'col' ? c >= o.c && c < o.c + o.w : r >= o.r && r < o.r + o.h)) S.hurt(o, d, 'beam'); }
  area(x, y, rad, d, why) { const S = this; for (const o of S.b.slice()) { if (o.dead || PASS[o.k] || HARD[o.k] || o.gh) continue; const dx = max(0, abs(x - o.c - o.w / 2) - o.w / 2), dy = max(0, abs(y - o.r - o.h / 2) - o.h / 2); if (hypot(dx, dy) < rad - .3) S.hurt(o, d, why); } }
  hurt(o, d, why, x, y, nx, ny) {
    const S = this; if (o.dead || HARD[o.k] || PASS[o.k]) return; if (o.boss) { if (o.boss === 'twins' && !o.act) d *= .2; if (S.b.some(g => g.k === 'guard' && !g.dead)) d *= .12; if (o.boss === 'knight' && nx !== undefined) { const side = ny > .5 ? 2 : ny < -.5 ? 0 : nx > 0 ? 1 : 3; if (side === o.sh) { d *= .12; S.ev.push({ t: 'clink', x, y }); } } }
    o.touched = 1; const was = o.hp; o.hp -= d; S.dealt += min(was, d); S.score += min(was, d); S.ev.push({ t: 'hit', b: o, x, y, d, why, nx, ny }); if (o.hp <= 1e-6) S.kill(o, why);
  }
  drop(o, got) { o.dead = 1; const S = this; const i = S.b.indexOf(o); if (i >= 0) S.b.splice(i, 1); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const k = (o.r + y) * S.C + o.c + x; if (S.g[k] === o) S.g[k] = null; } S.ev.push({ t: 'gone', b: o, got }); }
  kill(o, why) {
    const S = this, P = S.pk; S.drop(o, 2); S.ev.push({ t: 'kill', b: o, why }); if (S.phase === 'over') return; S.kills++; S.vk++; if (P.rage) S.rage += .02 * P.rage / S.K; S.en = min(100, S.en + (o.boss ? 40 : 1.5 / S.K) * (1 + .3 * (P.cell || 0)));
    const x = o.k === 'gold' ? 4 : o.k === 'chest' ? 3 : o.boss ? (o.mid ? 20 : 30) * S.K : 1; S.gain(x * (1 + .2 * (P.study || 0))); if (o.k === 'gold') S.coin(2 / S.K, o); if (o.k === 'chest') { S.picks++; S.coin(5, o); S.ev.push({ t: 'chest', b: o }); }
    if (o.k === 'bomb') { S.ev.push({ t: 'boom', x: o.c + .5, y: o.r + .5, r: 1.6 }); S.area(o.c + .5, o.r + .5, 1.6, o.max * 1.8 + S.dmg() * 4, 'boom'); } if (o.k === 'row' || o.k === 'col') S.beam(o.k, o.c, o.r, o.max * 1.3 + S.dmg() * 3);
    if (P.boom && why !== 'chain' && !o.boss) { const k = (.12 + .08 * P.boom) * (S.evo.volcano && o.burn ? 3 : 1); S.ev.push({ t: 'pop', x: o.c + .5, y: o.r + .5 }); S.area(o.c + .5, o.r + .5, 1.35, o.max * k, 'chain'); }
    if (P.shard && ++S.shardN % [5, 4, 3, 2, 1][P.shard - 1] === 0 || S.evo.blizzard && o.fz) for (let i = 0; i < 2; i++) S.shoot(-PI * S.rnd(), o.c + .5, o.r + .5, { fl: 1, m: .8 });
    if (o.boss && !S.boss.length) S.bossDown(o);
  }
  coin(v, o) { const S = this; S.cf = (S.cf || 0) + v * (1 + .1 * (S.perm.greed || 0)); const n = floor(S.cf); if (n > 0) { S.cf -= n; S.coins += n; S.ev.push({ t: 'coin', b: o, n }); } }
  need() { return round((6 + this.xl * 1.05) * (1 + this.xl * .03) * this.K); }
  gain(x) { const S = this; S.xp += x; while (S.xp >= S.need()) { S.xp -= S.need(); S.xl++; S.picks++; S.ev.push({ t: 'lvl' }); } }
  bossDown(o) { const S = this; S.bosses++; S.coin(o.mid ? 12 : 30, o); S.ev.push({ t: 'bossdead', b: o }); for (const b of S.b.slice()) if (['guard', 'shot', 'slime'].includes(b.k)) S.drop(b, 2); if (o.mid) { S.stage = 2; S.picks++; } else if (S.endless) { S.stage = 0; S.picks++; S.hearts = min(S.hmax, S.hearts + 1); } else { S.win = 1; for (const b of S.b.slice()) S.drop(b, 2); for (const b of S.balls) b.dead = 1; } }
  turret(dt) { const S = this, n = S.pk.turret, ev = S.evo.battery; S.tt -= dt; if (S.tt > 0) return; S.tt = (ev ? .11 : .22) / S.K ** .6; S.tn = (S.tn || 0) + 1; const i = S.tn % n, x = S.C * (i + 1) / (n + 1); let t = null, d = 1e9; for (const o of S.b) { if (PASS[o.k] || HARD[o.k] || o.gh) continue; const q = -(o.r + o.h) * 2 + abs(o.c + o.w / 2 - x) * .8 + (o.boss ? -4 : 0); if (q < d) { d = q; t = o; } } if (!t) return; S.ev.push({ t: 'tur', x, y: S.N + .5, X: t.c + t.w / 2, Y: t.r + t.h - .2, i }); S.hurt(t, S.dmg() * 1.1, 'tur'); if (ev) S.area(t.c + .5, t.r + .5, 1.3, S.dmg() * .7, 'tur'); }
  saw(dt) { const S = this; S.sx = (S.sx ?? 0) + dt * 7 * (S.sd || 1); if (S.sx > S.C) { S.sx = S.C; S.sd = -1; } if (S.sx < 0) { S.sx = 0; S.sd = 1; } S.sawT -= dt; if (S.sawT > 0) return; S.sawT = .12; let low = 0; for (const o of S.b) if (!PASS[o.k] && !HARD[o.k] && !o.boss) low = max(low, o.r); S.sy = low; for (let i = 0; i < S.pk.saw; i++) { const o = S.at(floor(S.sx), low - i); if (o && !o.boss) S.hurt(o, S.base() * .25 + S.dmg() * 2, 'saw'); } }
  recall() { const S = this; if (S.phase !== 'fly' || S.t < .4) return; S.q.i = S.q.n; for (const b of S.balls) if (!b.dead) { b.dead = 1; S.ev.push({ t: 'land', x: b.x }); } S.balls = []; if (S.land === null) S.land = S.lx; S.turn(); }
  /* ---------- ход поля ---------- */
  turn() {
    const S = this; if (S.phase === 'over') return; S.balls = []; S.hole = null; S.lx = cl(S.land ?? S.lx, .4, S.C - .4); S.avg = S.avg ? S.avg * .72 + S.dealt * .28 : S.dealt; S.ev.push({ t: 'end', k: S.vk }); if (S.win) return S.over(true);
    for (const b of S.b.slice()) { if (b.k === 'split' && b.used) S.drop(b); if (b.k === 'crystal' && !b.touched) { b.hp = min(b.max, ceil(b.hp + b.max * .2)); } if (b.k === 'ghost') b.gh = !b.gh; b.touched = 0; b.burn = 0; b.fz = 0; }
    if (S.skip) { S.skip = 0; S.ev.push({ t: 'held' }); } else S.fall(); if (S.phase === 'over') return; if (S.picks) S.offer(); else S.phase = 'aim'; S.ev.push({ t: 'ready' });
  }
  fall() {
    const S = this, bs = S.boss, line = S.N; const mv = S.b.filter(b => !b.boss).sort((a, b) => b.r - a.r); for (const b of mv) b.r += 1; S.rebuild();
    for (const b of mv) if (b.k === 'shot' && !S.at(b.c, b.r + 1)) { b.r += 1; S.rebuild(); }
    if (S.lv?.tw.shift && S.vol % 2 === 0) { const dir = r => r % 2 ? 1 : -1, rows = {}; for (const b of S.b) if (!b.boss && b.r >= (bs[0]?.h || 0)) (rows[b.r] ||= []).push(b); for (const r in rows) for (const b of rows[r]) b.c = (b.c + dir(+r + S.vol / 2) + S.C) % S.C; S.rebuild(); }
    let hurt = 0; for (const b of S.b.slice()) if (!b.boss && b.r >= line) { if (!PASS[b.k] && !HARD[b.k]) hurt = 1; S.drop(b, 3); }
    if (hurt) { S.hearts--; S.leaks++; S.ev.push({ t: 'leak' }); if (S.hearts <= 0) return S.over(false); /* дыхание после потери: нижние ряды разбиваются */ for (const b of S.b.slice()) if (!b.boss && b.r >= line - 4) S.drop(b, 3); }
    S.rebuild(); for (const b of bs) S.bossTurn(b);
    if (bs.length) { const h = bs[0].h; if (S.vol % 2 === 0) { const n = round(S.C * .34), l = []; for (let c = 0; c < S.C; c++) if (!S.at(c, h)) l.push(c); for (let i = 0; i < n && l.length; i++) S.block(l.splice(floor(S.rnd() * l.length), 1)[0], h, S.base() * .8, { wedge: 15, bomb: 8 }, 0, i, 0); if (l.length) S.add('plus', l[0], h); } }
    else if (!S.endless && S.lv.mid && S.bosses < S.mids && S.wave >= floor(S.W * (S.bosses + 1) / (S.mids + 1))) S.spawnBoss(S.bosses ? S.lv2() : S.lv.mid, 1); else if (!S.endless && S.wave >= S.W) S.spawnBoss(S.lv.boss, 0); else if (S.endless && S.wave >= 15 * (S.bosses + 1)) S.spawnBoss(S.one(Object.keys(BOSSES)), S.bosses % 2 ? 0 : 1); else S.feed();
  }
  over(win) { const S = this; S.phase = 'over'; S.res = { win, hearts: S.hearts }; if (win) S.coins += 30 + S.i * 3 + S.hearts * 5; S.ev.push({ t: win ? 'win' : 'lose' }); }
  revive() { const S = this; S.phase = 'aim'; S.hearts = 2; S.res = null; S.revived = 1; for (const b of S.b.slice()) if (!b.boss && b.r >= S.N - 6) S.drop(b, 3); S.rebuild(); }
  /* ---------- карты ---------- */
  offer() { const S = this, l = []; for (const k in EVOS) if (!S.evo[k] && EVOS[k].of.every(p => (S.pk[p] || 0) >= 3)) l.push({ evo: k }); const own = Object.keys(S.pk), pool = Object.keys(PERKS).filter(k => (S.pk[k] || 0) < PERKS[k].max && (own.length < 9 || S.pk[k] || k === 'life') && !(k === 'life' && S.hmax > 6)), w = k => k === 'life' ? .5 : k === 'study' ? S.xl > 9 ? .2 : .7 : S.pk[k] ? 1.7 : 1; const out = l.slice(0, 1); while (out.length < 3 && pool.length) { let v = S.rnd() * pool.reduce((a, k) => a + w(k), 0), i = 0; while (i < pool.length - 1 && (v -= w(pool[i])) > 0) i++; out.push({ k: pool.splice(i, 1)[0] }); } if (!out.length) { S.picks = 0; S.phase = 'aim'; return; } S.cards = out; S.phase = 'pick'; S.ev.push({ t: 'offer' }); }
  reroll() { if (this.rolls > 0 && this.phase === 'pick') { this.rolls--; this.offer(); return true; } }
  pick(i) { const S = this, c = S.cards?.[i]; if (S.phase !== 'pick' || !c) return; if (c.evo) S.evo[c.evo] = 1; else { S.pk[c.k] = (S.pk[c.k] || 0) + 1; if (c.k === 'balls') S.n += round(4 * S.K); if (c.k === 'life') { S.hmax++; S.hearts++; } } S.cards = null; S.ev.push({ t: 'picked', c }); if (--S.picks > 0) S.offer(); else S.phase = 'aim'; }
  /* ---------- умения ---------- */
  can(k) { const a = ABILS[k], S = this; return a && (S.endless || S.i + 1 >= a.lv || S.ab >= a.lv) && S.en >= a.cost && (S.phase === 'aim' || S.phase === 'fly') && (a.when === 'any' || a.when === S.phase) && !(k === 'again' && S.skip); }
  use(k, x, y) {
    const S = this; if (!S.can(k)) return false; S.en -= ABILS[k].cost; S.ev.push({ t: 'ab', k, x, y });
    if (k === 'meteor') { S.area(x, y, 2.2, S.base() * 3.2 + S.dmg() * 6, 'meteor'); S.ev.push({ t: 'boom', x, y, r: 2.4, big: 1 }); } if (k === 'again') S.skip = 1;
    if (k === 'focus') for (const b of S.balls) { const dx = x - b.x, dy = y - b.y, d = hypot(dx, dy) || 1; b.vx = dx / d * SPEED; b.vy = dy / d * SPEED; if (abs(b.vy) < 1.5) S.fix(b); b.m *= 2; }
    if (k === 'push') { const l = S.b.filter(b => !b.boss).sort((a, b) => a.r - b.r), top = S.boss[0]?.h || 0; for (const b of l) for (let i = 0; i < 2; i++) if (b.r - 1 >= top && !S.at(b.c, b.r - 1)) { b.r--; S.rebuild(); } }
    if (S.win && S.phase === 'aim') S.over(true); return true;
  }
  /* путь прицела: точки отскоков */
  aim(a, len) { const S = this, P = [[S.lx, S.ly]]; a = cl(a, -PI + MINA, -MINA); const b = { x: S.lx, y: S.ly, vx: cos(a), vy: sin(a), r: R }; let n = 0, first = null; for (let d = 0; d < len; d += .06) { b.x += b.vx * .06; b.y += b.vy * .06; let w = 0; if (b.x < R || b.x > S.C - R) { b.vx *= -1; w = 1; } if (b.y < R) { b.vy *= -1; w = 1; } if (w) { P.push([b.x, b.y]); if (++n > 3) break; } if (b.y > S.floorY) break; let hit = 0; for (const [ox, oy] of [[R, 0], [-R, 0], [0, R], [0, -R]]) { const o = S.at(floor(b.x + ox), floor(b.y + oy)); if (o && !PASS[o.k] && !o.gh) { if (o.k === 'wedge' && !S.touch({ ...b, vx: 0, vy: 0, dr: 0, probe: 1, in: 0 }, { ...o, k: 'wedge', hp: 1e9, dead: 1 })) continue; if (o.k === 'bumper' && hypot(b.x - o.c - .5, b.y - o.r - .5) > .44 + R) continue; hit = o; break; } } if (hit) { first = hit; break; } } P.push([b.x, b.y]); P.hit = first; return P; }
  save() { const S = this, o = {}; for (const k of ['i', 'C', 'N', 'seed', 'rs', 'perm', 'ease', 'endless', 'id', 'wave', 'vol', 'phase', 'hearts', 'hmax', 'pk', 'evo', 'picks', 'xp', 'xl', 'en', 'rolls', 'coins', 'score', 'kills', 'bosses', 'n', 'lx', 'avg', 'stage', 'leaks', 'time', 'pat', 'pr', 'po', 'hue', 'cards', 'ab', 'revived', 'em', 'cf']) o[k] = S[k]; o.b = S.b.map(b => { const q = {}; for (const k in b) { const v = b[k]; if (v === 0 || v === undefined || (k === 'w' || k === 'h') && v === 1 || k === 'touched' || k === 'burn' || k === 'fz') continue; q[k] = k === 'hp' ? Math.ceil(v * 10) / 10 : v; } return q; }); return o; }
  static load(o) { const S = new Sim({ i: o.i, C: o.C, N: o.N, seed: o.seed, perm: o.perm, ease: o.ease, endless: o.endless }); Object.assign(S, structuredClone(o)); for (const b of S.b) { b.w ||= 1; b.h ||= 1; b.q ||= 0; b.hp ||= 1; b.max ||= b.hp; if (b.boss) b.age ||= 0; } if (S.phase === 'fly') S.phase = 'aim'; if (S.phase === 'pick' && !S.cards) S.offer(); S.ev = []; S.rebuild(); return S; }
}
/* бот для проверки: skill — сколько углов примеряет */
export function botAngle(S, n) { if (!n) return -.25 - Math.random() * (PI - .5); let best = -PI / 2, m = -1e9; for (let i = 0; i < n; i++) { const a = -.2 - Math.random() * (PI - .4), P = S.aim(a, 40), h = P.hit; let v = P.length * .6 + Math.random() * 2; if (h) v += h.boss ? 9 : h.r * .9 + (HARD[h.k] ? -5 : 0) + (h.k === 'bomb' || h.k === 'shot' ? 4 : 0) + (h.k === 'guard' ? 7 : 0); if (v > m) { m = v; best = a; } } return best; }
export function botPick(S, smart) { if (!smart) return floor(Math.random() * S.cards.length); const pr = { balls: 9, dmg: 9, boom: 7, split: 7, crit: 6, bolt: 6, laser: 6, fire: 6, shard: 6, floor: 6, turret: 5, drill: 5, rage: 5, hole: 5 }; let b = 0, m = -1; S.cards.forEach((c, i) => { const v = c.evo ? 20 : (pr[c.k] || 3) + Math.random() * 3; if (v > m) { m = v; b = i; } }); return b; }
