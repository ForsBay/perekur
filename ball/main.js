// «Рикошет»: связывает логику «Залпа», этапы, «Аркаду», вид, звук и экраны
import { GN, goalKey } from './goals.js';
import { clamp, damp } from '../lib/core.js';
import { create, step, fire, recall, swing, arm, use, canUse, costOf, aimAt, trace, pick, rescue, goalLeft, snapshot, restore, maxRow, W, FY, CELL, LAST, FEATURES, ABILS, ABIDS, DAYS, SLOT2, BOSSES } from './volley.js';
import { Glass, LOOKS } from './glass.js';
import { juice } from './juice.js';
import { makeAudio } from './audio.js';
import { volleyBot } from './vbots.js';
import { StageMap } from './map.js';
import { STAGES } from './vlevels.js';
import { LAB } from './meta.js';
import { screens } from './ui.js';
import { css, vars } from './skin.js';
import { setSpark } from './looks.js';

const A = {}, img = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const bgk = () => innerWidth > innerHeight * 1.02 ? 'p' : 'w';
const ROOTS = [55, 53, 57, 55, 52, 58, 54, 50, 56, 51], WN = 10, SLOT = { endless: 'run', daily: 'drun', stage: 'srun' };   // тональность каждого мира
// best — рекорды, vk — что игрок уже видел, ab — уровни умений, slots — выбранные умения, sf — проигрыши подряд на этапе
const DEF = { v: 0, coins: 0, gems: 3, perm: {}, best: { row: 0, score: 0, wave: 0, ascore: 0, feat: 0 }, vk: {}, ab: { hammer: 1, prism: 1 }, slots: ['hammer', ''], stars: {}, sf: {}, run: null, drun: null, srun: null, arc: null, st: {}, ach: {}, daily: { d: '', s: 0, n: 0 }, look: { spark: 'base', tail: 'base', world: -1 }, own: ['base'], seen: {}, runs: 0, menuStat: '', known: ['plain', 'fire'], drum: ['plain', 'fire', 'plain', 'fire', 'plain', 'fire'], lv: {}, rk: {}, bosses: {} };
export const daySeed = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

export default {
  id: 'ball', music: 'own', css: vars,
  async load(api) { const [glass, gboss, title, icons, b0] = await Promise.all([...['glass', 'gboss', 'gtitle', 'gicons'].map(n => api.atlas(n)), img(`ball/${bgk()}0.webp`)]); A.at = { glass, gboss, title, icons }; await Promise.all(Object.values(A.at).map(async a => { try { a.img = await createImageBitmap(a.img); } catch { } }));                 // раскодированы один раз: Safari иначе раскодирует webp прямо в кадре
    A.bgs = [b0]; A.bk = bgk(); },
  async start(api) { mend(await api.load(DEF)); const st = document.createElement('style'); st.textContent = css; document.head.append(st); const G = new Game(api); G.style = st; return G; },
};

// старые сохранения: до «Залпа» счётчики и рекорд считались по другим правилам; монеты, свет, прокачка и звёзды этапов остаются
function mend(d) {
  const num = (o, k, x = 0) => { if (!Number.isFinite(o[k])) o[k] = x; }, obj = k => { if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = structuredClone(DEF[k]); };
  if (d.v < 3) { if (d.pads || d.skins || d.pad) { d.best = { row: 0, score: 0, wave: +d.best?.wave || 0, ascore: Math.max(+d.best?.score || 0, 0), feat: 0 }; d.sf = {}; d.st = {}; d.ach = {}; d.seen = {}; d.bosses = {}; d.run = null; d.daily = { d: '', s: 0, n: 0 }; d.menuStat = ''; for (const k of ['pad', 'skin', 'pads', 'skins']) delete d[k]; } d.v = 3; }
  for (const k of ['perm', 'best', 'vk', 'ab', 'stars', 'sf', 'st', 'ach', 'daily', 'look', 'seen', 'bosses']) obj(k); for (const k in d.stars) { const v = Math.round(+d.stars[k]); if (!(+k >= 1 && +k <= 120) || !(v >= 1)) delete d.stars[k]; else d.stars[k] = Math.min(3, v); } for (const k of ['coins', 'gems', 'runs']) num(d, k); for (const k in DEF.best) num(d.best, k); for (const k in d.perm) { num(d.perm, k); if (LAB[k]) d.perm[k] = Math.min(LAB[k].max, Math.max(0, d.perm[k])); }
  if (!Array.isArray(d.slots) || d.slots.some(k => k && !ABILS[k])) d.slots = DEF.slots.slice(); if (!Array.isArray(d.own)) d.own = ['base']; // забег каждого режима лежит в своей ячейке: этап больше не стирает «Без конца»
  if (d.run?.o && d.run.o.kind !== 'endless') { const k = SLOT[d.run.o.kind]; if (k) d[k] = d[k] || d.run; d.run = null; } for (const k of Object.values(SLOT)) if (!d[k]?.s?.blocks || SLOT[d[k].o?.kind] !== k) d[k] = null; return d;
}
class Game {
  constructor(api) {
    api.settings = () => this.back();   // Esc от оболочки: закрыть лист или открыть свою паузу, без второго окна поверх
    this.api = api; this.d = api.data; this.at = A.at; this.view = new Glass(A.at, A.bgs); this.audio = makeAudio(); this.mode = 'home'; this.ptr = null; this.keys = {}; this.ang = null; this.tr = null; this.bot = null; this.t = 0; this.stages = STAGES; this.arc = null; this.calmMotion = matchMedia?.('(prefers-reduced-motion:reduce)').matches;
    this.un = () => this.audio.unlock(); addEventListener('pointerdown', this.un, true); addEventListener('keydown', this.un, true); this.pev = e => { this.pe = e; }; for (const n of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(n, this.pev, true); this.vis = () => document.hidden ? this.audio.suspend() : this.audio.resume(); document.addEventListener('visibilitychange', this.vis);
    this.ctxm = e => e.preventDefault(); api.canvas.addEventListener('contextmenu', this.ctxm); this.loadBg(1); if (this.calmMotion) this.view.shake = () => { };
    this.view.onDing = (l, big) => { this.audio.note([0, 2, 4, 5, 7, 9, 11, 12][l] ?? l, big ? 3 : 1); }; setSpark(this.view, this.d.look); this.map = new StageMap(this); this.ui = screens(this); this.debug = this.tools(); this.resize(api.w, api.h); this.home(1);
  }
  save() { this.d.menuStat = this.d.best.row ? 'Ряд ' + this.d.best.row : ''; this.api.put(); }
  slots() { const d = this.d; return d.slots.map((k, i) => k && (i === 0 ? d.vk.ab : d.best.row >= SLOT2) ? { k, l: d.ab[k] || 1 } : null).filter(Boolean); }
  world(S) { const o = this.o; if (o?.kind === 'stage') return Math.floor((o.id - 1) / 15); if (this.d.look.world >= 0) return this.d.look.world; if (o?.kind === 'daily') return daySeed() % WN; return Math.floor(Math.max(0, S.row - 1) / 15) % WN; }

  next() { const s = this.d.stars; for (let i = 1; i <= STAGES.length; i++) if (!s[i]) return i; return STAGES.length + 1; }

  /* ---------- запуск ---------- */
  begin(S, o, fromHome) { const top = !!S.eater; if (!!this.view.open !== top) { this.view.open = top; if (this.view.w) this.resize(this.view.w, this.view.h); }
    this.s = S; this.o = o; this.over = null; this.ptr = null; this.ang = null; this.tr = null; this.bot = null; this.rec = 0; this.playT = 0; this.view.outA = 0; this.busyT = 0; this.audio.st.calm = 0; this.audio.st.k = .2; this.audio.st.boss = 0; this.audio.dark(0); const wd = this.world(S); this.audio.st.root = ROOTS[wd];
    if (fromHome && !this.calmMotion && this.view.lt) { this.mode = 'enter'; this.ui.bye(); const r = fromHome; this.view.shootFrom(r.x, r.y); this.enterW = wd; } else { this.view.reset(); this.view.world = -1; this.view.setWorld(wd); this.view.bornT = 0; this.play(); }
  }
  play() { this.mode = 'play'; const S = this.s; this.ui.play(); for (const e of S.ev.splice(0)) if (e.t === 'new' || e.t === 'bossin') juice(this, S, e); }
  // конец входа: осколки названия становятся блоками
  land() { const v = this.view; v.world = this.enterW; v.gather(this.s); this.play(); }
  endless(row = 1, from) { const d = this.d; d.runs++; d.run = null; this.begin(create({ seed: Date.now() >>> 0, perm: d.perm, row, known: d.vk, slots: this.slots() }), { kind: 'endless', row }, from); }
  resume(from, k = 'run') { const r = this.d[k]; if (!r) return; try { const S = restore(r.s, r.o.id ? STAGES[r.o.id - 1] : null, r.o.rule != null ? DAYS[r.o.rule] : null); this.begin(S, r.o, from); } catch (e) { console.error(e); this.d[k] = null; this.save(); this.home(); } }
  daily() { const i = daySeed() % DAYS.length, d = this.d; d.drun = null; if (d.daily.d !== daySeed()) d.daily = { d: daySeed(), s: 0, n: 0 }; this.begin(create({ seed: daySeed() * 7919, rule: DAYS[i], known: d.vk, slots: [{ k: 'hammer', l: 1 }] }), { kind: 'daily', rule: i }); }
  stage(id, help = '', from) { const L = STAGES[id - 1], d = this.d; if (!L) return; d.srun = null; this.begin(create({ seed: id * 31 + 7, stage: L, perm: { power: d.perm.power, luck: d.perm.luck }, known: d.vk, help, slots: this.slots() }), { kind: 'stage', id, help }, from); this.view.says.length = 0; this.view.say(L.n2 || 'Этап ' + id, L.hint || '', '#fff', .8); }
  async arcade(go) {
    if (!this.arc) { try { const { Arcade } = await import('./arcade.js'); this.arc = new Arcade(this); await this.arc.load(); } catch (e) { console.error(e); this.arc = null; this.api.toast('Не загрузилось. Проверь интернет'); return; } } if (go) this.arc.enter(go === 1 ? null : go); else this.arc.lobby();
  }
  again() { const o = this.o; if (o.kind === 'stage') this.stage(o.id); else if (o.kind === 'daily') this.daily(); else this.endless(o.row || 1); }
  home(first) { this.api.pause(false); this.mode = 'home'; this.over = null; this.s = null; this.audio.st.calm = 1; this.audio.st.boss = 0; this.audio.st.k = .3; this.audio.st.root = 55; this.audio.dark(0); const v = this.view; v.reset(); if (v.flash) v.flash.length = 0; v.outA = 0; v.setWorld(this.d.look.world >= 0 ? this.d.look.world : this.next() <= STAGES.length ? Math.floor((this.next() - 1) / 15) : Math.floor(Math.max(0, this.d.best.row - 1) / 15) % WN, 1); v.oldR = 2; if (!first) v.letters(); this.ui.home(); }
  toMap(id) { this.api.pause(false); this.mode = 'map'; this.s = null; this.over = null; this.view.reset(); this.view.outA = 0; this.audio.st.calm = 1; this.map.open(id); this.ui.map(); }
  keep() { const S = this.s; if (!S || S.over || !this.o || this.bot) return; try { this.d[SLOT[this.o.kind]] = { s: S.snap || snapshot(S), o: this.o, w: S.row, d: this.o.kind === 'daily' ? daySeed() : 0 }; } catch (e) { console.error(e); } }
  leave() { if (this.mode === 'arc') return this.arc.leave(); this.keep(); this.save(); const st = this.o.kind === 'stage'; if (st) this.toMap(this.o.id); else this.home(); }

  /* ---------- ввод ---------- */
  get live() { return this.mode === 'play' && this.s && !this.s.over && !this.s.choice && !this.over; }
  down(p) {
    if (this.mode === 'arc') return this.arc.down(p); if (this.mode === 'map') return this.map.down(p); if (this.mode === 'enter') { this.land(); return; } if (!this.live || this.ptr) return; if (p.button === 2) return; const S = this.s, [x, y] = this.view.toWorld(p.x, p.y); this.ptr = p; p.hist = []; p.hold = 0; p.ax = p.lx = p.vx = x; p.ay = p.ly = p.vy = y; p.fine = 0; if (S.armed) { this.point(x, y); return; } if (S.phase === 'aim') this.aimTo(x, y, 1); else this.track(p);
  }
  move(p) {
    if (this.mode === 'arc') return this.arc.move(p); if (this.mode === 'map') return this.map.move(p); if (p !== this.ptr || !this.live) return; const S = this.s, [x, y] = this.view.toWorld(p.x, p.y); if (S.armed) { this.point(x, y); return; } if (S.phase === 'aim') {
      // палец стоит — включается точный прицел (сдвиг втрое мельче); уехал далеко — линия плавно, без скачка догоняет палец
      if (Math.hypot(x - p.ax, y - p.ay) > (p.fine ? 70 : 7)) { p.hold = 0; p.fine = 0; p.ax = x; p.ay = y; } const k = p.fine ? .35 : 1; p.vx += (x - p.lx) * k; p.vy += (y - p.ly) * k; p.lx = x; p.ly = y; if (!p.fine) { p.vx = x + (p.vx - x) * .8; p.vy = y + (p.vy - y) * .8; } this.aimTo(p.vx, p.vy, 0, y);
    } else this.track(p);
  }
  up(p, c) {
    if (this.mode === 'arc') return this.arc.up(p, c); if (this.mode === 'map') return this.map.up(p, c); if (p !== this.ptr) return; this.ptr = null; if (!this.live) { this.want = null; return; } const S = this.s; if (S.armed) { const o = this.pt; if (!c && o && o.y < FY) { if (!use(S, S.armed, o.x, o.y)) this.audio.squeak(0); } this.pt = null; return; } if (S.phase === 'aim') { if (!c && this.want != null) this.shoot(); this.want = null; this.ang = null; this.tr = null; } else this.track(p);
  }
  hover(p) { if (this.mode === 'arc') return this.arc.hover(p); if (this.mode === 'map') return this.map.hover?.(p); if (!this.live) return; const [x, y] = this.view.toWorld(p.x, p.y); if (this.s.armed) this.point(x, y); else if (this.s.phase === 'aim') this.aimTo(x, y); }
  wheel(dy) { if (this.mode === 'map') this.map.wheel(dy); else if (this.mode === 'arc') this.arc.scroll(dy); }
  // ниже пусковой точки — отмена; чуть выше неё угол просто упирается в предел, линия не пропадает
  aimTo(x, y, snap, fy = y) { const S = this.s, a = fy > FY + 14 ? null : aimAt(S, x, Math.min(y, FY - 7)); if (a == null) { this.want = null; this.ang = null; this.tr = null; return; } this.want = a; this.near = Math.min(1, Math.max(.25, Math.hypot(x - S.x, y - FY) / 80)); if (this.ang == null || snap) this.ang = a; }
  shoot() { const S = this.s, a = this.want ?? this.ang; if (a == null || S.phase !== 'aim') return; if (fire(S, a)) { this.d.seen.aim = 1; this.ui.hand(0); this.ang = this.want = this.tr = null; } }
  point(x, y) { this.pt = { x: clamp(x, 6, W - 6), y: y < FY ? Math.max(6, y) : y, c: clamp(Math.floor(x / CELL), 0, 6), r: y < FY ? Math.floor(Math.max(0, y) / CELL) : -1 }; }
  // взмах: 46 px за четверть секунды. Время берём у самих событий (и слитых браузером): при подвисании они приходят пачкой
  track(p) {
    const S = this.s, e = this.pe, H = p.hist, own = e && e.pointerId === p.id, l = own && e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!l.length) l.push(own ? e : { timeStamp: performance.now(), clientX: p.x, clientY: p.y }); if (p.sw) return;
    for (const q of l) { const n = q.timeStamp, x = q.clientX, y = q.clientY; while (H.length && n - H[0][0] > 250) H.shift(); for (const [, hx, hy] of H) { const dx = x - hx, dy = y - hy; if (dx * dx + dy * dy > 46 * 46) { if (S.open.swing && swing(S, dx, dy)) p.sw = 1; H.length = 0; break; } } H.push([n, x, y]); if (p.sw) return; }
  }
  ability(i) { const S = this.s, s = S?.slots[i]; if (!s || !this.live) return; if (S.armed) { const same = S.armed === s.k; arm(S, ''); this.pt = null; this.ui.arm(''); if (same) return; } if (!canUse(S, s.k)) { this.audio.squeak(0); this.api.toast(S.light < costOf(s) ? 'Разбивай блоки, и шкала заполнится' : ABILS[s.k].when === 'aim' ? 'Работает, пока целишься' : 'Работает, пока летят шарики'); return; } arm(S, s.k); this.d.vk.used = 1; this.ui.arm(S.armed ? s.k : ''); if (S.armed && ABILS[s.k].aim) this.pt = null; }
  back1() { const S = this.s; if (this.live && S.phase === 'fly') recall(S); }
  key(c, dn) {
    this.keys[c] = dn; if (this.mode === 'arc') return this.arc.key(c, dn); if (!dn) return; if (c === 'Escape') { this.back(); return; } if ((c === 'Space' || c === 'Enter') && (this.mode === 'home' || this.mode === 'map') && !this.ui.busy()) { if (this.mode === 'home') this.ui.start(); else this.map.enter(); return; } if (this.mode === 'enter') { this.land(); return; } if (!this.live) { if (this.mode === 'play' && /^Digit[123]$/.test(c)) this.ui.cardKey?.(+c[5] - 1); return; } const S = this.s; if (c === 'KeyP') this.ui.pause(); else if (S.phase === 'aim' && (c === 'Space' || c === 'Enter')) { this.want = this.want ?? this.ang ?? Math.PI / 2; this.shoot(); } else if (S.phase === 'fly') { const v = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, -.35], KeyA: [-1, -.35], ArrowRight: [1, -.35], KeyD: [1, -.35] }[c]; if (v && S.open.swing) swing(S, v[0], v[1]); else if (c === 'Space' || c === 'KeyR') recall(S); } if (c === 'Digit1') this.ability(0); if (c === 'Digit2') this.ability(1);
  }
  back() { if (this.ui.back()) return true; if (this.mode === 'arc') { this.arc.pause(); return true; } if (this.mode === 'map') { this.home(); return true; } if (this.mode === 'play' || this.mode === 'enter') { if (this.mode === 'enter') this.land(); this.ui.pause(); return true; } this.api.exit(); return true; }
  autopause() { if (this.mode === 'play' && this.s?.phase !== 'aim' && !this.over) this.ui.pause(); this.audio.suspend(); }

  /* ---------- ход ---------- */
  update(dt) {
    this.t += dt; if (this.mode === 'arc') return this.arc.update(dt); if (this.mode === 'map') return this.map.update(dt); if (this.mode !== 'play') return; const S = this.s, v = this.view; if (!S) return; this.playT += dt;
    if (this.over) { v.outA = damp(v.outA, this.over.win ? 0 : 1, 2.4, dt); if ((this.over.t -= dt) <= 0 && !this.over.shown) { this.over.shown = 1; this.over.offer ? this.ui.last() : this.ui.over(this.over); } return; } v.outA = damp(v.outA, 0, 6, dt);
    if (S.choice) { if (this.bot) { this.bot.card(S); } else if (!this.asked && (this.busyT -= dt) <= 0) { this.asked = 1; this.ui.choice(); } this.flush(S); return; } this.asked = 0;
    const K = this.keys, k = (K.ArrowRight || K.KeyD ? 1 : 0) - (K.ArrowLeft || K.KeyA ? 1 : 0); if (S.phase === 'aim') { if (k) { this.ang = clamp((this.ang ?? Math.PI / 2) - k * dt * .9 * (K.ShiftLeft ? .25 : 1), .14, Math.PI - .14); this.want = this.ang; } else if (this.want != null && this.ang != null) { const e = this.want - this.ang; this.ang += e * (Math.abs(e) < .003 ? .5 : 1) * (this.ptr ? this.near ?? 1 : 1); } const p = this.ptr; if (p && this.want != null && !p.fine && (p.hold += dt) > .75) { p.fine = 1; this.api.haptic('light'); this.audio.tick(); } }
    if (this.bot) this.bot.tick(S, dt); if (S.armed && ABILS[S.armed].when === 'fly') { this.flush(S); return; } step(S, dt); this.flush(S);
    const st = this.audio.st, n = S.balls.length; st.boss = S.blocks.some(b => b.boss) ? 1 : 0; const kk = S.phase === 'fly' ? clamp(.3 + n / 130 + S.kills / 60 + (S.danger ? .2 : 0), .3, 1) : .2 + S.danger * .18; st.k += (kk - st.k) * Math.min(1, dt * 1.2);
    if (S.over) this.finish(S);
  }
  flush(S) { if (!S.ev.length) return; const l = S.ev; S.ev = []; for (const e of l) { juice(this, S, e); this.count(S, e); } this.ui.tick(S, l); }
  count(S, e) {
    const d = this.d, st = d.st, inc = (k, n = 1) => { st[k] = (st[k] || 0) + n; }; if (this.bot) return; switch (e.t) {
      case 'aim': { if (this.o.kind !== 'stage') { if (S.row > d.best.row && this.o.kind === 'endless') d.best.row = S.row; const w = this.world(S); if (w !== this.view.world) { this.view.oldR = .7; this.view.setWorld(w, 1); this.audio.st.root = ROOTS[w]; } } this.keep(); if (S.vol % 2 === 0 || S.choice) this.save(); if (this.o.kind === 'endless' && !d.vk.ab && S.row >= 12) { d.vk.ab = 1; S.open.ab = 1; S.slots = [{ k: 'hammer', l: 1 }]; S.light = 100; this.view.say('УМЕНИЕ', 'Молоточек разобьёт любой блок', '#ffd95a', .8); this.ui.play(); } break; }
      case 'chord': inc('chord'); if (e.n === 7) inc('cresc'); break; case 'lastkill': inc('last'); break; case 'swing': inc('swing'); break; case 'hit': if (e.heat === 3) inc('plasma'); break; case 'clean': inc('clean'); break; case 'bet': if (!e.on && e.ok) inc('bets'); break; case 'ability': inc('ab'); break; case 'bossdead': d.bosses[e.k || 'x'] = 1; break; case 'choice': this.busyT = .35; break; case 'feat': d.best.feat = Math.max(d.best.feat || 0, e.n); break;
    }
  }

  /* ---------- конец забега ---------- */
  finish(S) { const d = this.d; this.ptr = null; this.ang = this.want = this.tr = null; if (S.over === 'lose' && this.o.kind === 'endless' && S.saves > 0 && S.row > 8 && !this.bot) { this.over = { offer: 1, t: .9 }; return; } this.result(S); }
  save1() { const S = this.s; if (rescue(S)) { this.over = null; this.api.haptic('heavy'); this.flush(S); this.keep(); this.save(); this.ui.play(); } }
  result(S) {
    const d = this.d, o = this.o, st = d.st, r = { S, win: S.over === 'win', kind: o.kind, coins: S.coins, gems: S.gems, rec: false, t: S.over === 'win' ? 1 : 1.15, o }; if (this.bot) { this.over = { ...r, coins: 0 }; return; } d[SLOT[o.kind]] = null;
    if (o.kind === 'endless') { r.coins += Math.round(S.row * 1.2); r.old = d.best.score; r.rec = S.score > d.best.score && d.best.score > 0; d.best.score = Math.max(d.best.score, S.score); d.best.row = Math.max(d.best.row, S.row); st.row = d.best.row; r.gems += Math.floor(S.row / 25); r.open = ABIDS.filter(k => ABILS[k].open > 0 && !d.ab[k] && d.best.row >= ABILS[k].open); for (const k of r.open) { d.ab[k] = 1; if (!d.slots[1] && d.best.row >= SLOT2) d.slots[1] = k; } }
    if (o.kind === 'daily') { const n = d.daily.n++; r.rec = S.score > d.daily.s && n > 0; d.daily.s = Math.max(d.daily.s, S.score); if (!n) { r.coins += 60; r.gems += 2; st.daily = (st.daily || 0) + 1; } }
    if (o.kind === 'stage') { const old = d.stars[o.id] || 0, w = Math.floor((o.id - 1) / 15); if (r.win) { r.stars = S.stars; r.coins += old ? 4 : 18 + 5 * w + (S.stage.boss ? 50 + 15 * w : 0); if (r.stars === 3 && old < 3) r.gems += 1; d.stars[o.id] = Math.max(old, r.stars); d.sf[o.id] = 0; } else d.sf[o.id] = (d.sf[o.id] || 0) + 1; st.stars = Object.values(d.stars).reduce((a, b) => a + b, 0); }
    st.bosses = Object.keys(d.bosses).length; d.coins += r.coins; d.gems += r.gems; this.save(); this.over = r; if (!r.win) this.api.slow(.35, 450);
  }

  /* ---------- кадр ---------- */
  homeBox() { const { w, h, safe } = this.api, T = safe.top; if (w >= 900 && h >= 640) { const y0 = h * .075 + 14, H = Math.min(h * .40, 440, w * .3, h - (h < 880 ? 412 : 520) - y0 - 22); return { top: 64, y: y0, w: w * .62, h: H }; } return w > h * 1.02 ? { top: 70, y: h * .25, x1: w * .5, w: Math.min(w * .44, 520), h: Math.min(h * .55, 270) } : { top: T + 60, y: T + Math.max(66, (h - T) * .1), w: Math.min(w - 24, 420), h: Math.min((h - T) * .28, 230) }; }
  meter(S) {
    const o = this.o; if (o.kind === 'stage') { const s = S.stage.stars, m = s[2] * 1.12; return { label: 'Этап', value: o.id, fill: S.score / m, marks: [[s[1] / m, S.score >= s[1] ? 1 : 0], [s[2] / m, S.score >= s[2] ? 1 : 0]] }; }
    const b = Math.max(3000, o.kind === 'daily' ? this.d.daily.s : this.d.best.score), q = S.score / b, over = q >= 1; return { label: 'Ряд', value: S.row, fill: over ? .74 + .24 * (1 - Math.exp(1 - q)) : q * .74, marks: [[.74, over ? 1 : 0]] };
  }
  goalOf(S) { if (!S.stage) return null; const k = goalKey(S.stage, S.goal); let n = goalLeft(S); if (S.goal === 'boss') { const b = S.blocks.find(b => b.boss); n = b ? Math.max(1, Math.ceil(b.hp / b.max * 100)) + '%' : 0; } else if (k === 'one') n = S.left > 0 ? 1 : n; return { k, n, t: GN[k][0] }; }
  note(S) { if (S.bet) return S.bet.text + (S.bet.goal > 1 ? `: ${Math.min(S.bet.n, S.bet.goal)}/${S.bet.goal}` : '') + `, ещё ${S.bet.left}`; if (S.deal) return `${S.deal.n}, ещё ${Math.max(1, S.deal.end - S.row)}`; if (S.stage) { const n = goalLeft(S), g = S.goal, v = S.stage.vol ? `Залпов: ${S.left}` : ''; return [g === 'boss' ? '' : g === 'hold' ? `Продержись: ${n}` : g === 'all' && S.stage.t !== 'vase' ? '' : GN[goalKey(S.stage, g)][0], v].filter(Boolean).join(', '); } return ''; }
  draw(g, w, h, dt) { this.frame(g, w, h, dt); this.ui.paint(dt); }
  frame(g, w, h, dt) {
    const v = this.view; v.q = this.api.quality; if (this.mode === 'arc') return this.arc.draw(g, w, h, dt); if (this.mode === 'map') return this.map.draw(g, w, h, dt); if (this.mode === 'home') { v.home(g, dt, this.homeBox()); return; } if (this.mode === 'enter') { if (v.enter(g, dt, this.homeBox())) this.land(); return; }
    const S = this.s; let hand = null; if (!S) return; if (S.phase === 'aim' && this.ang != null && this.live && !S.armed) { if (!this.tr || this.tr.a !== this.ang || this.tr.v !== S.vol || this.tr.x !== S.xray) { this.tr = trace(S, this.ang); this.tr.a = this.ang; this.tr.v = S.vol; this.tr.x = S.xray; } } else if (!this.d.seen.aim && S.phase === 'aim' && this.live && this.o.kind !== 'daily') { const a = Math.PI / 2 + .62 * Math.sin(this.playT * 1.5 - 1.2), u = clamp(this.playT * 1.4 - .8); if (u > 0) { this.tr = trace(S, a); hand = [S.x + Math.cos(a) * 190, FY - Math.sin(a) * 190, u]; } } else this.tr = null; if (S.phase === 'fly' && S.open.swing && !this.d.seen.swing && !S.swung && S.vt > .7 && this.o.kind !== 'stage' | 0) { const u = S.vt * .9 % 1; hand = [90 + 210 * u, 400 - 190 * u, Math.sin(u * 3.14)]; } if (S.swung) this.d.seen.swing = 1;
    const m = this.meter(S), A1 = S.armed ? { ...(this.pt || { r: -1 }), k: S.armed, aim: ABILS[S.armed].aim } : null, box = v.land ? [-120, 80] : [this.view.W * .5, (v.hu.y + v.hu.h - 5 - v.fy0) / v.s]; v.draw(g, S, dt, { ...m, goal: this.goalOf(S), trace: this.tr, fine: this.ptr?.fine && this.ang != null, hand, arm: A1, tube: box, note: this.note(S), touch: this.ptr && S.phase === 'aim' && S.night > 0 ? v.toWorld(this.ptr.x, this.ptr.y) : null }); v.buttons(g, dt, this.ui.bar(S), !this.over);
  }
  // фоны: высокие для телефона (w), широкие для монитора (p). Повернули или растянули окно — подгружаем другой набор
  loadBg(from = 0) { const k = A.bk = bgk(); for (let i = from; i < WN; i++) setTimeout(() => A.bk === k && img(`ball/${k}${i}.webp`).then(m => { if (A.bk !== k) return; A.bgs[i] = m; if (this.view.world === i) this.view.stat = null; }), (i === this.view.world ? 0 : 200) + i * 120); }
  resize(w, h) { if (A.bk !== bgk()) this.loadBg(); this.view.layout(w, h, this.api.safe, this.api.dpr); this.arc?.resize(w, h); this.ui?.layout(); this.map?.layout(); }
  onpause(v) { if (v) this.audio.suspend(); else this.audio.resume(); }
  stop() { if (this.mode === 'arc') this.arc.keep(); else if (this.mode === 'play') this.keep(); this.save(); this.audio.stop(); this.style.remove(); removeEventListener('pointerdown', this.un, true); removeEventListener('keydown', this.un, true); for (const n of ['pointerdown', 'pointermove', 'pointerup']) removeEventListener(n, this.pev, true); document.removeEventListener('visibilitychange', this.vis); this.api.canvas.removeEventListener('contextmenu', this.ctxm); }
  tools() {
    return { endless: (row, o = {}) => { this.d.runs++; this.begin(create({ seed: 11, perm: this.d.perm, row: row || 1, known: this.d.vk, slots: this.slots(), ...o }), { kind: 'endless', row: row || 1 }); }, stage: (id, h) => this.stage(id, h), daily: () => this.daily(), arcade: go => this.arcade(go ?? 1), money: () => { this.d.coins += 1e5; this.d.gems += 1000; this.save(); }, all: () => { for (const k of ['heat', 'swing', 'chord', 'last', 'night', 'bet', 'ab']) this.d.vk[k] = 1; for (const k of ABIDS) this.d.ab[k] = 1; this.d.best.row = 60; this.d.best.score = 42000; this.d.slots = ['hammer', 'well']; this.save(); }, bot: (skill = .6) => { this.bot = skill ? volleyBot({ skill, seed: 5, swings: 1, ab: 1 }) : null; }, home: () => this.home() };
  }
}
