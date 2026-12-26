// Бой на экране: ввод, перо, ведение бойца, HUD, камера, превращение событий симуляции в звук и частицы.
import * as C from '../lib/core.js';
import { D, UNITS, FIG, FIGS, BATTLES, REGIONS, BOSSES } from './content.js';
import { create, step, inkCost, maxInk, canHire, heavyFull, snapshot, restore, strokeCross, starOk, aimShot, PARRY, RHYTHM } from './logic.js';
import { recognize, plen, linesCross } from './figures.js';
import { makeBot } from './bot.js';
import { SETC, px } from './render.js';
const { h, TAU, clamp, lerp, damp, dist, fmt, mmss } = C, INK = ['#10142a', '#1b2250', '#0a0c16'], RED = ['#7d0f24', '#4a0614', '#b01c38'];
const pts2 = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// образцы росчерков для показа «как рисовать», в долях экрана
export const DEMO = {
  wall: [pts2(10, t => [0, -.5 + t])], ring: [pts2(24, t => [Math.sin(t * 6.3) * .42, -Math.cos(t * 6.3) * .42])], bolt: [[[-.6, -.3], [-.2, .3], [.2, -.3], [.6, .3]]],
  charge: [[[-.65, 0], [.6, 0], [.28, -.32], [.6, 0], [.28, .32]]], banner: [[[-.45, 0], [-.12, .36], [.5, -.42]]], vortex: [pts2(44, t => [Math.cos(t * 16) * (.05 + t * .45), Math.sin(t * 16) * (.05 + t * .45)])], trap: [pts2(6, t => [-.4 + t * .8, -.4 + t * .8]), pts2(6, t => [.4 - t * .8, -.4 + t * .8])],
};
const ORD = [['home', 'home', 'Защита'], ['def', 'def', 'Держать'], ['att', 'att', 'В атаку']];
export const CSS = `
.war-hud{position:absolute;inset:0;isolation:isolate;z-index:0;pointer-events:none!important;font-family:var(--txt)}
.war-hud button,.war-hud .hit{pointer-events:auto}
.war-top{position:absolute;top:calc(var(--st) + 8px);left:calc(var(--sl) + 8px);right:calc(var(--sr) + 8px);display:flex;gap:6px;align-items:center}
.war-top .pill{height:38px;padding:0 11px 0 6px;font-size:16px;background:rgba(29,12,20,.78)}
.war-top .pill img{width:27px;height:27px}
.war-ic{width:46px;height:46px;border-radius:14px;background:rgba(29,12,20,.78);display:grid;place-items:center}.war-ic img{width:26px;height:26px;object-fit:contain}
.war-bot{position:absolute;left:0;right:0;bottom:0;padding:9px calc(var(--sr) + 8px) calc(var(--sb) + 9px) calc(var(--sl) + 8px);background:linear-gradient(rgba(29,16,22,.0),#1d1016 16px);display:grid;grid-template-columns:minmax(0,1fr) 96px;gap:8px;align-items:stretch}
.war-ord{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.war-ord button{height:50px;border-radius:13px;background:var(--panel2);display:flex;align-items:center;justify-content:center;gap:3px;font-weight:900;font-size:12.5px;padding:0 2px 3px;box-shadow:inset 0 -4px 0 rgba(0,0,0,.3)}
.war-ord img{width:25px;height:25px;object-fit:contain}.war-ord .on{background:linear-gradient(var(--a),var(--a2));color:#2a1010}
.war-cards{display:flex;gap:6px;margin-top:7px;padding-bottom:1px}
.war-card{position:relative;flex:0 0 64px;height:86px;border-radius:14px;background:var(--panel2);box-shadow:inset 0 -4px 0 rgba(0,0,0,.3);overflow:hidden;text-align:center}
.war-card>img{width:62px;height:59px;object-fit:contain;object-position:50% 0;margin-top:2px;position:relative}
.war-card b{position:absolute;left:0;right:0;bottom:0;height:24px;line-height:20px;font-size:14px;z-index:2;background:rgba(20,8,14,.72);color:#ffe08a}
.war-card i{position:absolute;inset:0;background:rgba(255,200,61,.42);transform:scaleY(0);transform-origin:bottom}
.war-card u{position:absolute;top:3px;left:4px;min-width:19px;height:19px;border-radius:10px;background:rgba(20,8,14,.8);font-size:12px;font-weight:900;text-decoration:none;line-height:19px;padding:0 4px;z-index:2}
.war-card s{position:absolute;top:3px;right:4px;min-width:19px;height:19px;border-radius:10px;background:var(--a);color:#2a1010;font-size:12px;font-weight:900;text-decoration:none;line-height:19px;z-index:2}
.war-card.no{filter:saturate(.35) brightness(.72)}
.war-card:active,.war-ord button:active,.war-pen:active,.war-act:active{transform:translateY(2px)}
.war-pen{position:relative;border-radius:20px;background:linear-gradient(#3560f4,#182f98) no-repeat bottom/100% var(--ink,0%),#f8e2ba;color:#2a1010;box-shadow:inset 0 -6px 0 rgba(120,60,20,.35),0 0 0 3px rgba(255,255,255,.12);display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:900}
.war-pen img{width:64px;height:64px;position:relative;object-fit:contain}.war-pen b{position:relative;font-size:17px;color:#fff;text-shadow:0 2px 0 #0b1546,0 0 5px #0b1546;font-variant-numeric:tabular-nums}
.war-pen.on{box-shadow:0 0 0 4px var(--a)}.war-pen.red{animation:warred .5s infinite alternate}@keyframes warred{to{box-shadow:0 0 0 7px #ff3048}}
.war-lead{position:absolute;inset:0}
.war-act{position:absolute;border-radius:50%;display:grid;place-items:center;background:rgba(77,44,57,.92);box-shadow:inset 0 -5px 0 rgba(0,0,0,.32),0 0 0 3px rgba(255,255,255,.12);touch-action:none}
.war-act img{width:62%;height:62%;object-fit:contain;pointer-events:none}.war-act.atk{background:linear-gradient(var(--a),var(--a2))}
.war-act .cd{position:absolute;inset:0;border-radius:50%;background:conic-gradient(rgba(12,4,10,.72) var(--p,0%),transparent 0)}
.war-act span{position:absolute;bottom:-17px;font-size:12px;font-weight:900;text-shadow:0 1px 3px #000;white-space:nowrap}
.war-tip{display:flex;align-items:center;gap:9px;width:max-content;max-width:86%;background:#fff8ea;color:#2a1420;font-weight:900;font-size:16px;line-height:1.15;border-radius:15px;padding:8px 15px 9px 9px;box-shadow:0 6px 18px rgba(0,0,0,.35);animation:pop .3s cubic-bezier(.2,1.5,.4,1)}
.war-tip img{width:36px;height:36px;object-fit:contain}
.war-hl{box-shadow:0 0 0 4px #fff,0 0 0 8px var(--a2)!important;animation:pulse 1s infinite}
.war-mid{position:absolute;left:calc(var(--sl) + 8px);right:calc(var(--sr) + 8px);top:calc(var(--st) + 84px);display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
.war-goal{font-weight:900;font-size:13.5px;line-height:1.15;white-space:nowrap;padding:4px 12px 5px;border-radius:11px;background:rgba(29,16,22,.78);color:#fff8ea}
.war-goal:empty{visibility:hidden;height:26px;padding:0}.war-mid.boss .war-goal:not(:empty){margin-top:36px}
.war-big{text-align:center;font:400 clamp(23px,6.6vw,46px)/1.08 var(--disp);color:#1d1016;animation:warbig 2.1s both}
.war-big span{display:block;text-shadow:3px 0px 0 #fff8ea,-3px 0px 0 #fff8ea,0px 3px 0 #fff8ea,0px -3px 0 #fff8ea,2px 2px 0 #fff8ea,-2px 2px 0 #fff8ea,2px -2px 0 #fff8ea,-2px -2px 0 #fff8ea,3px 1px 0 #fff8ea,-3px 1px 0 #fff8ea,1px -3px 0 #fff8ea,-1px -3px 0 #fff8ea,0 6px 0 rgba(29,16,22,.35)}
.war-big small{display:inline-block;font:800 15px/1.25 var(--txt);margin-top:9px;padding:4px 12px 5px;border-radius:11px;background:rgba(29,16,22,.82);color:#fff8ea}
.war-note{background:#ffe48a;color:#2a1420;font-weight:900;font-size:15px;line-height:1.2;border-radius:12px;padding:6px 14px 7px;box-shadow:0 4px 12px rgba(0,0,0,.3);animation:pop .22s cubic-bezier(.2,1.4,.4,1);text-align:center}
.war-mid.big .war-tip,.war-hud.pen .war-goal,.war-hud.pen .war-big{display:none}
@keyframes warbig{0%{transform:scale(2.2);opacity:0}12%{transform:scale(1);opacity:1}82%{transform:scale(1);opacity:1}100%{transform:translateY(-24px);opacity:0}}
.war-hud.pen .war-top,.war-hud.pen .war-cards,.war-hud.pen .war-ord,.war-hud.pen .war-lead{opacity:.28;transition:opacity .12s}
.war-figs{width:100%;display:flex;justify-content:center;gap:6px;flex-wrap:wrap;padding:0 8px}.war-figs div{width:44px;text-align:center;font-weight:900;font-size:12px;color:#2a1420;background:#fff8ea;border-radius:11px;padding:3px 0 2px;box-shadow:0 3px 8px rgba(0,0,0,.3)}.war-figs img{width:34px;height:34px;object-fit:contain;display:block;margin:0 auto}.war-figs .no{opacity:.45}
@keyframes war-no{20%,60%{transform:translateX(-5px)}40%,80%{transform:translateX(5px)}}.war-no{animation:war-no .36s;box-shadow:0 0 0 3px #ff5a4a!important}
@media (orientation:portrait){.war-top>.war-ic{margin-left:auto}.war-ord button{height:54px;flex-direction:column;gap:0;font-size:12px;line-height:1.1;padding:0 2px 5px}.war-ord img{width:25px;height:25px}}
@media (orientation:landscape){.war-bot{grid-template-columns:auto minmax(0,1fr) 92px;background:linear-gradient(rgba(29,16,22,0),rgba(29,16,22,.94) 14px);padding-top:8px}.war-ord{grid-template-columns:repeat(3,54px)}.war-ord button{height:auto;min-height:64px}.war-ord span{display:none}.war-ord img{width:32px;height:32px}.war-cards{margin-top:0}.war-card{height:74px;flex-basis:62px}.war-card>img{height:46px}.war-pen img{width:44px;height:44px}.war-pen b{font-size:15px}.war-tip{font-size:15px}.war-top>.war-ic{margin-left:auto}.war-mid{top:calc(var(--st) + 11px)}.war-goal{margin-bottom:28px}.war-mid.boss .war-goal{margin:0 0 55px!important}.war-figs{margin-top:44px}.war-mid.boss .war-figs{margin-top:90px}.war-big{font-size:clamp(20px,3.2vw,44px)}}
@media (min-width:900px) and (min-height:600px){.war-bot{max-width:1000px;margin:0 auto;border-radius:22px 22px 0 0}.war-card{height:88px;flex-basis:76px}.war-card>img{height:58px}}`;

// репетиция: настоящий бой, прокрученный на несколько секунд, рисуется в невидимый холст, а его кнопки стоят почти прозрачными.
// Видеодрайвер собирает шейдеры, пока игрок читает задание. Звука, записи и событий нет
export async function rehearse(G, cfg, bg, tick) {
  const a = G.api, R = G.render, v = { ...R.v }, old = R.bg, fxT = G.fx; let f; const back = () => { Object.assign(R.v, v); R.bg = old; };
  try {
    const c = document.createElement('canvas'); c.width = Math.ceil(a.w * a.dpr); c.height = Math.ceil(a.h * a.dpr); const g = c.getContext('2d'); g.scale(a.dpr, a.dpr);
    R.setBg(bg); f = new Fight(G, cfg, { key: {}, kind: 'camp', noSave: true, title: BATTLES[cfg.i || 0].n, sub: 'Готовься' }); f.el.root.style.opacity = .012; f.el.root.style.pointerEvents = 'none'; for (const b of f.el.root.querySelectorAll('button,.hit')) b.style.pointerEvents = 'none'; a.ui.prepend(f.el.root); f.note('Враг идёт в атаку'); f.nudge(f.el.pop?.parentNode);
    for (let i = 0; i < 900 && !f.s.over && !G.busy && !G.fight; i++) { step(f.s, .05, { cmd: [], hero: { mx: 0, my: 0 } }); f.s.ev.length = 0; if (i % 45 === 44) { back(); await tick(); } } if (G.busy || G.fight) return; R.setBg(bg); f.resize(); const m = f.s.units.find(u => !u.tm && !u.b.fix); if (m) f.cam = R.v.cam = m.x; f.fx.burst(f.cam, R.Y(150, 40), 8, { kind: 'spark', color: '#fff3c0' }); f.fx.burst(f.cam, R.Y(150, 40), 8, { color: '#101426', gravity: 600 }); f.fx.ring(f.cam, R.Y(150), 80, '#ffd84a', .5, 8); f.fx.text(f.cam, R.Y(150, 80), '24', '#fff', 20); const fv = { ...R.v }, fb = R.bg;
    for (let k = 0; k < 4 && !G.fight && !G.busy; k++) { Object.assign(R.v, fv); R.bg = fb; for (const u of f.s.units.slice(0, 6)) u.hitT = R.t; f.draw(g, a.w, a.h, 1 / 60); back(); a.g.save(); a.g.globalAlpha = .01; a.g.drawImage(c, 0, 0, 4, 4); a.g.restore(); await tick(); }
  } catch (e) { console.debug('репетиция', e.message); } finally { back(); if (!G.fight) { R.corpses.length = 0; fxT.clear(); } const r = f?.el?.root; if (r) setTimeout(() => r.remove(), G.fight ? 0 : 700); }
}
export class Fight {
  constructor(G, cfg, o = {}) {
    this.G = G; this.api = G.api; this.R = G.render; this.S = G.S; this.cfg = cfg; this.o = o; this.fx = G.fx; this.fx.clear(); this.R.corpses.length = this.R.slashes.length = 0; this.R.snow.length = 0; this.R.aim = null;
    this.s = o.saved ? restore(cfg, o.saved) : create(cfg); if (this.s.st1 && !['hold', 'night', 'endless'].includes(cfg.type)) this.s.T[0].base = 1; this.inp = { cmd: [], hero: { mx: 0, my: 0 } }; this.cmd = []; this.keys = new Set(); this.ptr = new Map(); this.joy = null; this.aim = null; this.pen = null; this.focus = 5; this.auto = true; this.shown = {}; this.endT = 0; this.hudT = 0; this.saveT = 8; this.camV = 0; this.tipQ = []; this.pop = 0; this.combo = 0; this.bot = null; this.kills = 0; this.mode = o.mode || null; this.big = [];
    const s = this.s; this.cam = s.hero ? s.by.get(s.hero)?.x ?? 300 : cfg.type === 'puzzle' ? s.L / 2 : 330; this.build(); this.resize(); this.R.v.cam = this.clampCam(this.cam); this.cam = this.R.v.cam; if (this.mode) this.mode.start?.(this);
    if (cfg.type === 'boss') this.say(BOSSES[cfg.boss].n, 'Скоро проснётся'); else if (o.title) this.say(o.title, o.sub);
  }
  get hero() { return this.s.by.get(this.s.hero); }
  icon(n) { return this.G.art.icons.url('i_' + n); }

  /* ---------- HUD ---------- */
  build() {
    const s = this.s, T = s.T[0], img = n => h('img', { src: this.icon(n), alt: '', draggable: 'false' }); this.el = {}; const E = this.el;
    E.gold = h('b', '0'); E.pop = h('b', '0'); E.goal = h('div.war-goal', ''); E.top = h('div.war-top', !T.p.noEco && h('div.pill', img('gold'), E.gold), !T.p.noEco && h('div.pill', img('pop'), E.pop), h('button.war-ic', { 'aria-label': 'Пауза', onclick: () => this.pause() }, img('pause')));
    E.ord = {}; const ord = h('div.war-ord', ORD.map(([o, i, n]) => E.ord[o] = h('button', { title: n, onclick: () => this.order(o) }, img(i), h('span', n)))); E.cards = {}; const un = T.p.noEco ? [] : T.p.units;
    const cards = h('div.war-cards.scrollx', un.map(k => { const c = { q: h('s', ''), n: h('u', ''), i: h('i') }; c.el = h('button.war-card', { 'aria-label': UNITS[k].n, onclick: () => this.hire(k) }, c.i, img('u_' + k), h('b', Math.round(UNITS[k].cost * (T.p.costK || 1))), c.n, c.q); E.cards[k] = c; return c.el; }));
    E.penN = h('b', '0'); E.pen = h('button.war-pen', { 'aria-label': 'Перо', onclick: () => this.pen ? this.penOff() : this.penOn() }, img('pen'), E.penN); const hasOrd = !['puzzle', 'duel'].includes(s.cfg.type);
    E.bot = h('div.war-bot', this.api.w > this.api.h ? [hasOrd ? ord : h('span'), cards, E.pen] : [h('div', hasOrd && ord, un.length ? cards : null), E.pen]);
    const act = (cls, ic, name, down, up) => { const b = h('div.war-act.hit' + cls, { 'aria-label': name }, h('div.cd'), img(ic)); b.addEventListener('pointerdown', e => { e.preventDefault(); C.unlockAudio(); try { b.setPointerCapture(e.pointerId); } catch { } b.style.transform = 'scale(.93)'; down(e); }); const u = e => { b.style.transform = ''; up?.(e); }; b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('pointermove', e => this.aim?.id === 'b' + e.pointerId && this.aimMove(e.clientX, e.clientY)); return b; };
    E.atk = act('.atk', 'atk', 'Удар', e => { const u = this.hero; if (u?.b.proj) this.aimStart('b' + e.pointerId, e.clientX, e.clientY); else this.atkQ = .16; }, e => this.aim?.id === 'b' + e.pointerId && this.aimEnd()); E.spec = act('', 'spec', 'Приём', () => this.specQ = .3); E.blk = act('', 'block', 'Блок', () => { this.blk = true; this.blkQ = true; }, () => this.blk = false); E.exit = h('button.war-ic', { style: { position: 'absolute' }, 'aria-label': 'Отпустить бойца', onclick: () => this.lead(0) }, img('x')); E.lead = h('div.war-lead', E.atk, E.spec, E.blk, E.exit); E.lead.style.display = 'none';
    E.front = h('button.war-ic', { style: { position: 'absolute', display: 'none' }, 'aria-label': 'К фронту', onclick: () => { this.auto = true; } }, img('go'));
    E.root = h('div.war-hud', h('style', CSS), E.top, E.mid = h('div.war-mid', E.goal), E.bot, E.lead, E.front); this.api.ui.append(E.root); this.hudNow();
  }
  rebuild() { const v = this.el.root; this.build(); v.remove(); this.leadUi(); this.resize(); }
  resize() {
    const a = this.api, land = a.w > a.h, was = this.wasLand; this.wasLand = land; if (was !== undefined && was !== land) { this.rebuild(); return; } this.R.layout(a.w, a.h, a.safe, land); const E = this.el, set = (el, x, y, r) => { el.style.right = x + a.safe.right + 'px'; el.style.bottom = y + a.safe.bottom + 'px'; el.style.width = el.style.height = r + 'px'; };
    if (land && a.w >= 1000 && a.h >= 600) { set(E.atk, 16, 18, 108); set(E.spec, 30, 142, 78); set(E.blk, 122, 118, 78); E.exit.style.cssText += `left:${a.safe.left + 12}px;top:${a.safe.top + 100}px`; } else if (land) { set(E.atk, 118, 14, 92); set(E.spec, 128, 122, 66); set(E.blk, 222, 18, 72); E.exit.style.cssText += `left:${a.safe.left + 12}px;top:${a.safe.top + 100}px`; } else { set(E.atk, 14, 126, 96); set(E.spec, 118, 156, 70); set(E.blk, 104, 72, 70); E.exit.style.cssText += `left:${a.safe.left + 12}px;bottom:${a.safe.bottom + 16}px;top:auto`; }
    E.front.style.right = a.safe.right + 10 + 'px'; E.front.style.top = this.R.v.gy - 64 + 'px'; this.leadUi();
  }
  leadUi() {
    const on = !!this.hero, E = this.el, a = this.api, land = a.w > a.h; E.lead.style.display = on ? '' : 'none'; if (on) { const u = this.hero; E.atk.querySelector('img').src = this.icon(u.b.proj ? 'arrows' : u.k === 'priest' ? 'heart' : 'atk'); E.exit.style.display = this.s.cfg.type === 'duel' ? 'none' : ''; }
    for (const c of E.bot.querySelectorAll('.war-ord,.war-cards')) c.style.visibility = on ? 'hidden' : ''; E.bot.style.background = on ? 'none' : ''; E.bot.style.pointerEvents = 'none'; E.pen.style.cssText = on && !land ? 'position:absolute;right:' + (a.safe.right + 14) + 'px;bottom:' + (a.safe.bottom + 14) + 'px;width:78px;height:98px' : '';
  }
  hudNow() { this.el.mid.classList.toggle('boss', !!this.s.boss);
    const s = this.s, T = s.T[0], E = this.el, set = (el, v) => { if (el._v !== v) { el._v = v; el.textContent = v; } }; set(E.gold, fmt(T.gold)); const lim = T.popMax + T.m.popMax; set(E.pop, T.pop + '/' + lim); E.pop.style.color = T.pop >= lim ? '#ff8a7a' : ''; set(E.goal, this.goal()); const I = maxInk(s, T); set(E.penN, String(Math.floor(T.ink))); const pl = Math.round(clamp(T.ink / I) * 50) * 2 + '%'; if (E.pen._p !== pl) { E.pen._p = pl; E.pen.style.setProperty('--ink', pl); } E.pen.classList.toggle('red', s.red.length > 0 && !this.pen);
    for (const [o, b] of Object.entries(E.ord)) b.classList.toggle('on', T.order === o); const cnt = {}, q = {}; for (const u of s.units) if (!u.tm && !u.life) cnt[u.k] = (cnt[u.k] || 0) + 1; for (const k of T.q) q[k] = (q[k] || 0) + 1;
    for (const [k, c] of Object.entries(E.cards)) { const no = !canHire(s, T, k); if (c.no !== no) c.el.classList.toggle('no', c.no = no); set(c.n, String(cnt[k] || 0)); c.n.style.display = cnt[k] ? '' : 'none'; set(c.q, q[k] ? '+' + q[k] : ''); c.q.style.display = q[k] ? '' : 'none'; const p = T.q[0] === k ? clamp(T.qt / UNITS[k].tr) : 0; c.i.style.transform = `scaleY(${p.toFixed(2)})`; }
    const u = this.hero; if (u) { const cd = (el, p) => el.firstChild.style.setProperty('--p', Math.round(clamp(p) * 100) + '%'); cd(E.spec, u.b.skd ? u.sk / u.b.skd : 0); cd(E.blk, 1 - (u.guard ?? 100) / 100); } const fx = this.front(), off = !this.auto && !this.hero && Math.abs(fx - this.cam) > this.R.v.w / this.R.v.k * .62; if (E.front._v !== off) { E.front._v = off; E.front.style.display = off ? '' : 'none'; } if (off) E.front.firstChild.style.transform = fx < this.cam ? 'scaleX(-1)' : '';
  }
  goal() {
    const s = this.s, c = s.cfg, m = this.mode?.goal?.(this); if (m) return m; const left = Math.max(0, (c.time || 0) - s.t);
    switch (c.type) { case 'hold': case 'night': return 'Продержись ' + mmss(left); case 'gold': return `Золото ${Math.floor(s.T[0].mined)} из ${c.goal}, у врага ${Math.floor(s.T[1].mined)}`; case 'siege': return 'Сломай статую ' + mmss(left); case 'duel': return `Поединок ${Math.max(1, s.obj.round)} из ${c.foes.length}`; case 'ambush': return `Врагов осталось ${s.units.filter(u => u.tm).length}`; case 'caravan': return 'Доведи обоз до края'; case 'raid': return 'Разбей обоз'; case 'boss': return ''; case 'puzzle': return `Врагов ${s.units.filter(u => u.tm).length}`; } return s.t > 400 ? 'Чернила сохнут: держи флажки' : 'Сломай красную статую';
  }
  say(t, sub) { const m = this.el.mid; m.querySelectorAll('.war-big').forEach(e => e.remove()); const b = h('div.war-big', h('span', t), sub && h('small', sub)); this.el.goal.after(b); m.classList.add('big'); setTimeout(() => { b.remove(); if (!m.querySelector('.war-big')) m.classList.remove('big'); }, 2200); }
  note(t) {                                                                      // короткое сообщение: одно место, без повторов
    const n = performance.now(); if (this.noteEl?.isConnected && this.noteEl.textContent === t) { clearTimeout(this.noteEl._t); } else { this.noteEl?.remove(); this.el.mid.append(this.noteEl = h('div.war-note', t)); }
    const e = this.noteEl; e._t = setTimeout(() => e.remove(), 1900); this.noteAt = n;
  }
  tip(id, icon, text, hl, where) {                                              // подсказка; hl — что подсветить
    if (this.tipId === id) return; this.tipOff(); this.tipId = id; this.tipEl = h('div.war-tip', h('img', { src: this.icon(icon), alt: '' }), h('span', text)); this.el.mid.append(this.tipEl); if (hl) { this.tipHl = hl; hl.classList.add('war-hl'); }
  }
  dmg(id, x, y, d, color, size) {
    const M = this.dmgM ||= new Map(), L = this.fx.texts, q = M.get(id); x += ((id * 7) % 5 - 2) * 9; y -= (id % 3) * 13;
    if (q && q.o.t < q.o.life * .75 && L.includes(q.o)) { q.sum += d; Object.assign(q.o, { s: String(Math.max(1, Math.round(q.sum))), x, y, t: Math.min(q.o.t, .13), z: Math.min(30, Math.max(q.o.z, size) + 1.2) }); if (size > 20) q.o.c = color; return; }
    this.fx.text(x, y, Math.max(1, Math.round(d)), color, size); M.set(id, { o: L[L.length - 1], sum: d }); if (M.size > 90) M.clear();
  }
  tipOff() { this.tipEl?.remove(); this.tipHl?.classList.remove('war-hl'); this.tipEl = this.tipHl = this.tipId = null; }
  nudge(el) { if (!el) return; el.classList.remove('war-no'); void el.offsetWidth; el.classList.add('war-no'); clearTimeout(el._no); el._no = setTimeout(() => el.classList.remove('war-no'), 420); }
  pause() { if (this.pen) this.penOff(); this.save(); this.G.pauseMenu(this); }

  /* ---------- приказы ---------- */
  hire(k) { this.cmd.push({ t: 'hire', k }); }
  order(o) {
    const T = this.s.T[0], own = this.s.flags.filter(f => f.own === 0).map(f => f.i).sort((a, b) => a - b), c = { t: 'order', o };
    if (o === 'def' && this.s.flags.length) { const L = [-1, ...own]; c.line = T.order === 'def' ? L[(L.indexOf(T.base || T.rally >= 0 ? T.rally : own[own.length - 1]) + 1) % L.length] : -1; this.note(c.line < 0 ? 'Держим линию у базы' : `Держим флажок ${own.indexOf(c.line) + 1}`); }
    if (o === 'home') this.note('Все на защиту, шахтёры тоже'); this.cmd.push(c); this.auto = true;
  }
  lead(id) { this.cmd.push({ t: 'lead', id }); }

  /* ---------- перо ---------- */
  penOn(p) {
    const s = this.s; if (this.pen || s.over || !s.T[0].figs.length) return; if (this.focus < .8) { this.note('Перо отдыхает'); return; } this.pen = { t: 0, st: [], cur: null, res: null, at: 0, ghost: null }; this.api.timeScale = .25; this.api.sfx('whoosh', { pitch: 1.5 }); this.api.haptic('light'); this.el.root.classList.add('pen'); this.el.pen.classList.add('on'); this.R.aim = this.aim = null; this.joy = null;
    const T = s.T[0], v = this.R.v; this.el.figs = h('div.war-figs', T.figs.map(k => h('div', { 'data-k': k }, h('img', { src: this.icon('f_' + k), alt: FIGS[k].n })))); this.el.mid.prepend(this.el.figs); if (p) this.strokeStart(p);
  }
  penOff() { if (!this.pen) return; if (this.pen.pend) this.commit(this.pen.pend); this.pen = null; this.api.timeScale = 1; this.el.root.classList.remove('pen'); this.el.pen.classList.remove('on'); this.el.figs?.remove(); }
  strokeStart(p) { const q = this.pen; if (q.pend) { q.keep = q.pend; q.pend = null; } q.cur = { id: p.id, pts: [[p.x, p.y]], w: [5], t0: performance.now(), lt: performance.now(), crossed: 0 }; q.res = null; this.api.sfx('tick', { pitch: .7 }); }
  strokeMove(p) {
    const q = this.pen, c = q.cur; if (!c) return; const l = c.pts[c.pts.length - 1], d = dist(l[0], l[1], p.x, p.y); if (d < 3) return; const n = performance.now(), sp = d / Math.max(4, n - c.lt); c.lt = n; c.pts.push([p.x, p.y]); c.w.push(lerp(c.w[c.w.length - 1], clamp(11 - sp * 3.2, 3.6, 10), .35)); if (Math.random() < .35) this.api.sfx('tick', { pitch: 1.5 + Math.random() * .4, gap: 70 });
    if (this.s.red.length) { const k = strokeCross(this.s, [this.w2(l), this.w2([p.x, p.y])]); if (k) { c.crossed += k; this.events(); } } if (n - q.at > 45) { q.at = n; q.res = this.read(c, n); }
  }
  w2(p) { return [this.R.wx(p[0]), this.R.wy(p[1])]; }
  read(c, n) { const s = this.s, T = s.T[0], al = new Set(T.figs), st = this.pen.keep ? [this.pen.keep.pts, c.pts] : [c.pts]; const r = recognize(st, { allow: al, ms: n - c.t0 }); if (!r.k) return r; r.wl = (r.k === 'trap' && this.pen.keep ? plen(c.pts) + plen(this.pen.keep.pts) : r.len) / this.R.v.k; r.cost = inkCost(T, r.k, r.wl); r.g = this.geo(r); return r; }
  geo(r) { const v = this.R.v, g = r.geo, w = p => this.w2(p), k = 1 / v.k; switch (r.k) { case 'wall': return { pts: g.pts.map(w) }; case 'ring': { const [x, y] = w([g.x, g.y]); return { x, y, rx: g.rx * k, ry: g.ry * k / v.ky }; } case 'bolt': return { v: g.v.map(w) }; case 'charge': return { a: w(g.a), b: w(g.b), pts: [w(g.a), w(g.b)] }; default: { const [x, y] = w([g.x, g.y]); return { x, y, r: (g.r || 40) * k }; } } }
  strokeEnd(cancelled) {
    const q = this.pen, c = q?.cur; if (!c) return; q.cur = null; if (cancelled) { q.keep = null; return; } const n = performance.now(); if (c.crossed) { q.keep = null; q.res = null; q.exit = .35; return; } if (plen(c.pts) < 24) { if (n - c.t0 < 260 && c.pts.length < 4) this.penOff(); return; } const r = this.read(c, n); const s = this.s;
    if (!r.k) { this.note('Не вышло. Чернила целы'); this.scrap(c); q.keep = null; q.res = null; return; }
    if (r.k !== 'trap' && q.keep) { this.commit(q.keep); q.keep = null; } r.pts = c.pts; r.w = c.w;
    if (r.k === 'wall' && s.T[0].figs.includes('trap') && r.geo.pts.length < 4) { q.pend = r; r.wait = .42; q.res = null; } else { q.keep = null; this.commit(r); }
  }
  scrap(c) { for (let i = 0; i < c.pts.length; i += 4) { const [x, y] = this.w2(c.pts[i]); this.fx.burst(x, this.R.Y(y), 1, { color: INK, speed: 50, gravity: 200, size: 3, life: .5 }); } this.api.sfx('break', { pitch: 1.5 }); }
  commit(r) {
    const q = this.pen, s = this.s, T = s.T[0]; if (q) { q.res = null; q.pend = null; } if (T.ink < r.cost * .98) { this.note('Мало чернил'); this.api.sfx('hurt', { pitch: .8 }); this.scrap(r); if (q) q.exit = .5; return; }
    this.cmd.push({ t: 'draw', k: r.k, g: r.g, len: r.wl }); for (let i = 0; i < r.pts.length; i += 3) { const [x, y] = this.w2(r.pts[i]); this.fx.burst(x, this.R.Y(y), 2, { color: INK, speed: 90, gravity: 260, size: 3.4, life: .45 }); } this.S.learned['f_' + r.k] = (this.S.learned['f_' + r.k] || 0) + 1; if (q) q.exit = .45;
  }

  /* ---------- пальцы ---------- */
  down(p) {
    const s = this.s; if (s.over) return; if (this.pen) { if (!this.pen.cur) { p.role = 'pen'; this.strokeStart(p); } return; } const u = this.hero, v = this.R.v; p.role = 'pan'; p.c0 = this.cam; p.moved = 0; p.hold = .3; this.ptr.set(p.id, p);
    if (u) { const left = p.x < v.w * .46; if (left && !this.joy && p.y > v.gy - 30) { p.role = 'joy'; this.joy = { id: p.id, x: p.x, y: p.y, dx: 0, dy: 0 }; } else if (!left && p.y > v.gy - 200 * v.k) { if (u.b.proj) { p.role = 'aim'; this.aimStart(p.id, p.x, p.y); } else { p.role = 'hit'; this.atkQ = .16; } } }
  }
  move(p) {
    if (p.role === 'pen' && this.pen) { this.strokeMove(p); return; } p.moved = Math.max(p.moved || 0, dist(p.x, p.y, p.sx, p.sy)); if (p.role === 'joy' && this.joy) { let dx = p.x - this.joy.x, dy = p.y - this.joy.y; const l = Math.hypot(dx, dy); if (l > 46) { this.joy.x += dx * (1 - 46 / l); this.joy.y += dy * (1 - 46 / l); dx *= 46 / l; dy *= 46 / l; } this.joy.dx = dx / 46; this.joy.dy = dy / 46; }
    else if (p.role === 'aim') this.aimMove(p.x, p.y); else if (p.role === 'pan' && p.moved > 8 && !this.hero) { this.auto = false; this.cam = this.clampCam(p.c0 - (p.x - p.sx) / this.R.v.k); this.camV = -(p.dx || 0) / this.R.v.k; this.R.v.cam = this.cam; }
  }
  up(p, cancelled) {
    this.ptr.delete(p.id); if (p.role === 'pen') { if (this.pen) this.strokeEnd(cancelled); return; } if (p.role === 'joy') { this.joy = null; if (p.moved < 8 && !cancelled) this.tapField(p); return; } if (p.role === 'aim') { this.aimEnd(cancelled); return; } if (p.role === 'pan' && p.moved < 10 && !cancelled) this.tapField(p);
  }
  tapField(p) {
    const s = this.s, v = this.R.v; if (this.mini && p.y > this.mini.y - 10 && p.y < this.mini.y + this.mini.h + 12 && !this.hero) { this.auto = false; this.cam = this.clampCam((p.x - this.mini.x) / this.mini.w * s.L); return; } let best = null, bs = 40; for (const u of s.units) if (!u.tm && !u.b.fix && !u.life && u.id !== s.hero) { const d = dist(p.x, p.y, this.R.sx(u.x), this.R.sy(u.y, u.b.h * .5)) - (UNITS[u.k].pop > 2 ? 14 : 0); if (d < bs) { bs = d; best = u; } } if (best) { this.lead(best.id); return; }
    for (const f of s.flags) if (dist(p.x, p.y, this.R.sx(f.x), this.R.sy(f.y, 50)) < 46) { if (f.own === 0) this.cmd.push({ t: 'rally', i: f.i }); else this.note('Сначала захвати флажок'); return; }
  }
  aimStart(id, x, y) { this.aim = { id, x0: x, y0: y, x: 0, y: 0, pw: 0, t: 0 }; }
  aimMove(x, y) { const a = this.aim; if (!a) return; let dx = a.x0 - x, dy = a.y0 - y; a.x = dx; a.y = dy; a.pw = clamp(Math.hypot(dx, dy) / 92); }
  aimEnd(cancelled) { const a = this.aim, u = this.hero; this.aim = this.R.aim = null; if (!a || !u || cancelled) return; const near = this.nearFoe(u); if (a.pw < .12) { const d = near ? Math.sign(near.x - u.x) : u.d, k = near ? clamp(Math.abs(near.x - u.x) / 420) : .5; this.fire = { x: d, y: -.12 - k * .22, pw: .3 + k * .5 }; } else this.fire = { x: a.x || .01, y: a.y, pw: a.pw, perfect: a.t > .55 && a.t < .55 + .3 }; }
  nearFoe(u) { let b = null, bd = 1e9; for (const e of this.s.units) if (e.tm && !e.hid) { const d = Math.abs(e.x - u.x); if (d < bd) { bd = d; b = e; } } return b; }
  key(c, down) {
    if (down) this.keys.add(c); else this.keys.delete(c); if (!down) { if (c === 'KeyL' || c === 'ShiftLeft') this.blk = false; if ((c === 'KeyJ' || c === 'Space') && this.aim?.id === 'key') this.aimEnd(); return; } if (this.s.over) return; const n = /^Digit(\d)$/.exec(c); if (n) { const k = this.s.T[0].p.units?.[+n[1] - 1]; if (k) this.hire(k); }
    if (c === 'KeyQ' || c === 'KeyE') this.pen ? this.penOff() : this.penOn(); if (c === 'KeyZ') this.order('home'); if (c === 'KeyX') this.order('def'); if (c === 'KeyC') this.order('att'); if (c === 'KeyF') { if (this.hero) this.lead(0); else { let b = null; for (const u of this.s.units) if (!u.tm && !u.b.fix && !u.life && !['miner', 'scribe'].includes(u.k) && (!b || u.x > b.x)) b = u; if (b) this.lead(b.id); } }
    if (this.hero) { if (c === 'KeyJ' || c === 'Space') { const u = this.hero; if (u.b.proj) { const near = this.nearFoe(u), d = near ? Math.sign(near.x - u.x) : u.d; this.aim = { id: 'key', x0: 0, y0: 0, x: d * 70, y: -18, pw: .1, t: 0, key: d }; } else this.atkQ = .16; } if (c === 'KeyK') this.specQ = .3; if (c === 'KeyL' || c === 'ShiftLeft') { this.blk = true; this.blkQ = true; } }
  }
  wheel(dy, dx) { if (this.pen) return; if (Math.abs(dx || 0) > Math.abs(dy)) { this.auto = false; this.cam = this.clampCam(this.cam + dx); return; } this.R.zoom = clamp(this.R.zoom * (dy > 0 ? .92 : 1.08), .72, 1.35); this.resize(); }
  clampCam(x) { const half = this.R.v.w / this.R.v.k / 2, L = this.s.L; return half * 2 > L ? L / 2 : clamp(x, half - 30, L - half + 30); }
  front() { const s = this.s; if (s.cfg.type === 'puzzle') return s.L / 2; if (s.cart) return s.cart.x + (s.cart.tm ? -60 : 90); let m = 0, n = 0; const l = s.units.filter(u => !u.tm && !u.b.fix && !['miner', 'scribe'].includes(u.k)).map(u => u.x).sort((a, b) => b - a).slice(0, 5); for (const x of l) { m += x; n++; } let x = n ? m / n + 90 : 330; const near = s.units.filter(u => u.tm && !u.b.fix && u.x < 620); if (near.length > 1) x = Math.min(x, avg(near) - 20); return x; }

  /* ---------- шаг ---------- */
  update(dt, rdt = dt) {
    const s = this.s, a = this.api, v = this.R.v, u0 = this.hero; if (this.bot) { const q = this.bot(s, dt); this.inp.cmd = [...q.cmd, ...this.cmd]; this.inp.hero = q.hero; } else {
      const K = this.keys, H = { mx: 0, my: 0, atk: false, spec: false, blk: this.blk, blkOn: false }; if (this.joy) { H.mx = this.joy.dx; H.my = this.joy.dy; } const kx = (K.has('KeyD') || K.has('ArrowRight') ? 1 : 0) - (K.has('KeyA') || K.has('ArrowLeft') ? 1 : 0), ky = (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0); if (kx || ky) { if (u0) { H.mx = kx; H.my = ky; } else if (kx && !this.pen) { this.auto = false; this.cam = this.clampCam(this.cam + kx * 620 * rdt); } }
      if (this.atkQ > 0) { this.atkQ -= rdt; const A = u0?.act; if (!A || A.hit) { H.atk = true; if (A?.k === 'atk' || !A) this.atkQ = 0; } else if (A && !A.hit) { H.atk = this.atkQ < .02; } } if (this.specQ > 0) { this.specQ -= rdt; H.spec = true; if (u0?.act?.k === 'spec') this.specQ = 0; } if (this.blkQ) { H.blkOn = true; this.blkQ = false; } if (this.aim) { this.aim.t += dt; if (this.aim.key) this.aim.pw = clamp(this.aim.t / .55, .1, 1); H.aim = this.aim.pw > .1 ? { x: this.aim.x, y: this.aim.y } : null; } if (this.fire) { H.fire = this.fire; this.fire = null; } this.R.aim = H.aim ? this.aim : null; this.inp.cmd = this.cmd; this.inp.hero = H; }
    this.cmd = []; if (dt > 0) step(s, Math.min(dt, .05), this.inp); this.events(); this.mode?.step?.(this, dt);
    if (this.pen) { const q = this.pen; q.t += rdt; this.focus -= rdt; if (q.pend && !q.cur && (q.pend.wait -= rdt) <= 0) this.commit(q.pend); if (q.exit !== undefined && !q.cur && (q.exit -= rdt) <= 0 || this.focus <= 0 || s.over) { if (q.cur && this.focus <= 0) this.strokeEnd(); this.penOff(); } } else { this.focus = Math.min(5, this.focus + dt * .8); for (const p of this.ptr.values()) if (p.role === 'pan' && p.moved < 9 && (p.hold -= rdt) <= 0 && p.y > v.gy - 120 && !this.hero && s.T[0].figs.length) { this.ptr.delete(p.id); this.penOn(p); if (this.pen) p.role = 'pen'; } }
    const u = this.hero; if (u) { const tx = this.clampCam(u.x + u.d * 60 + (this.aim ? this.aim.x * .6 : 0)); this.cam = damp(this.cam, tx, 5, rdt); } else if (this.auto && !this.pen) this.cam = damp(this.cam, this.clampCam(this.focusX ?? this.front()), 2.2, rdt); else if (!this.ptr.size && Math.abs(this.camV) > .1) { this.cam = this.clampCam(this.cam + this.camV); this.camV *= Math.exp(-5 * rdt); } if (!this.pen) v.cam = this.cam;
    if ((u?.id || 0) !== this.wasHero) { this.wasHero = u?.id || 0; this.leadUi(); if (u) this.auto = true; } if ((this.hudT -= rdt) <= 0) { this.hudT = .1; this.hudNow(); this.guide(); this.mood(); } this.t0 = (this.t0 || 0) + rdt; if (!s.over && !this.o.noSave && (this.saveT -= dt) <= 0) { this.saveT = 12; this.save(); }
    if (s.over) { this.endT += rdt; if (this.endT > 2.6 && !this.done) { this.done = true; this.tipOff(); this.G.finish(this); } }
  }
  mood() { const s = this.s, near = s.units.filter(u => u.tm && !u.b.fix && Math.abs(u.x - this.cam) < 420).length; this.api.intensity(clamp(.3 + near * .05 + (s.boss ? .2 : 0) + (s.st0 && s.st0.hp < s.st0.mhp * .4 ? .25 : 0))); }
  save() { if (this.s.over || this.o.noSave) return; this.S.run = { c: this.o.key, z: snapshot(this.s), m: this.mode?.save?.() }; this.api.put(); }

  /* ---------- события: звук и сок ---------- */
  events() {
    const s = this.s, a = this.api, fx = this.fx, R = this.R, v = R.v, half = v.w / v.k / 2 + 60, on = e => Math.abs(e.x - v.cam) < half, Y = (y, z) => R.Y(y, z), sfx = (n, o) => a.sfx(n, o), hid = s.hero, art = this.G.art;
    for (const e of s.ev) { const vis = e.x === undefined || on(e); switch (e.t) {
      case 'hit': { if (!vis) break; const y = Y(e.y, e.h * .55); if (e.ty === 'dot') { if (Math.random() < .25) fx.burst(e.x, y, 1, { color: '#ff9a3a', kind: 'spark', speed: 60, life: .3, size: 2 }); break; } const mine = e.by === hid && hid, c = e.tm ? RED : INK; fx.burst(e.x, y, e.big ? 12 : e.crit ? 9 : 4, { dir: e.dir > 0 ? 0 : Math.PI, spread: 1.7, speed: e.big ? 320 : 190, color: c, gravity: 620, size: e.big ? 4.6 : 3.2, life: .5 }); if (mine || e.crit || e.big) fx.burst(e.x, y, 5, { kind: 'spark', color: '#fff3c0', speed: 260, life: .18, size: 2.6 }); if (mine || e.crit || e.fig || e.big || e.u === hid) this.dmg(e.u, e.x, y - 16, e.d, e.u === hid ? '#ff7a7a' : e.crit ? '#ffd84a' : e.fig ? '#9fc4ff' : '#ffffff', e.crit || e.big ? 23 : 15); sfx(e.ty === 'slash' ? 'slash' : 'hit', { pitch: e.big ? .75 : 1.1, gap: 55 }); if (mine) { a.hitstop(e.big ? 70 : 26); a.shake(e.big ? 7 : 2.5); } if (e.u === hid) { R.edge = 1; a.shake(4); a.haptic('medium'); } break; }
      case 'die': { const u = e.u, big = e.kb > 120 || /bolt|trap|ring|bomb|blunt/.test(e.by) || u.id % 3 === 0; if (u.boss) { this.bossDie(u); break; } if (u.k === 'statue') { this.statueDie(u); break; } if (!vis) break; const y = Y(e.y, e.h * .5), c = e.tm ? RED : INK; if (u.k !== 'gate' && u.k !== 'cart') R.die(u, e, big); fx.burst(e.x, y, big ? 20 : 12, { color: c, speed: big ? 300 : 200, gravity: 700, size: 5, life: .7 }); fx.debris(art.world, e.tm ? 'dropr' : 'drop', e.x, y, big ? 7 : 4, { speed: 260, scale: px(48), gravity: 800 }); if (big) fx.ring(e.x, y, 42, e.tm ? '#ff5a6e' : '#7fa4ff', .3, 5); const G = { sword: 'sword', archer: 'bow', shield: 'shield', berserk: 'axe', mage: 'staff', priest: 'holy', giant: 'club', miner: 'pick', scribe: 'quill' }[u.k]; if (G) fx.add({ x: e.x, y, vx: e.dir * (80 + Math.random() * 120), vy: -260 - Math.random() * 120, g: 760, r: px(60), r2: px(60), life: .9, k: 'spr', at: art.gear, n: G + '_' + (e.tm ? 'red' : u.b.set || 'iron'), f: 0, rot: 0, vr: (Math.random() - .5) * 22 }); if (u.k === 'gate') { a.shake(12); sfx('boom'); fx.debris(art.world, 'scrap', e.x, y, 24, { speed: 420, scale: px(48) * 1.5 }); } sfx(big ? 'break' : 'pop', { pitch: big ? .9 : .6, gap: 60 }); if (e.tm) this.kills++; break; }
      case 'spawn': if (vis && !s.over) { fx.ring(e.u?.x ?? e.x, Y(e.u?.y ?? e.y), 30, '#fff', .3, 4); } break;
      case 'block': if (vis) { fx.burst(e.x + e.d * 14, Y(e.y, e.h * .6), 6, { kind: 'spark', color: ['#fff', '#ffd98a'], speed: 260, life: .2, size: 2.5 }); sfx('clang', { pitch: .9 }); } break;
      case 'ting': if (vis) { fx.burst(e.x, Y(e.y, e.h), 3, { kind: 'spark', color: '#fff', speed: 180, life: .16, size: 2 }); sfx('clang', { pitch: 1.5, gap: 90 }); } break;
      case 'parry': { const y = Y(e.y, e.h * .6); fx.ring(e.x + e.d * 16, y, 90, '#fff3a0', .4, 10); fx.burst(e.x + e.d * 16, y, 26, { kind: 'spark', color: ['#ffffff', '#ffe27a', '#8fd8ff'], speed: 520, life: .4, size: 4 }); fx.text(e.x, y - 50, 'Отбил', '#ffe45a', 26, { life: 1 }); sfx('clang', { pitch: .7 }); sfx('magic', { pitch: 1.3 }); a.hitstop(110); a.slow(.32, 520); a.shake(8); a.flash('#fff6d0', .28); a.haptic('success'); this.learn('parry'); break; }
      case 'open': fx.text(e.x, Y(e.y, e.h + 18), 'Открыт', '#ffe45a', 17); break;
      case 'guardbreak': fx.text(e.x, Y(e.y, e.h + 12), 'Блок пробит', '#ff8a7a', 18); sfx('break'); a.shake(7); break;
      case 'dodge': if (vis) fx.text(e.x, Y(e.y, e.h), 'мимо', '#cfa8ff', 14); break;
      case 'heroswing': sfx('whoosh', { pitch: 1.1 + e.n * .15, gap: 20 }); if (e.rhythm) { this.combo++; fx.text(e.x, Y(e.y, 96), ['', 'В ритм', 'Добивай'][e.n] || 'В ритм', '#ffe45a', 15, { life: .55 }); } else this.combo = 0; break;
      case 'early': if (this.shown.early < 3 || !this.shown.early) { this.shown.early = (this.shown.early || 0) + 1; fx.text(e.x, Y(e.y, e.h + 10), 'Рано', '#c9b6c0', 14); } break;
      case 'swing': { const c = SETC[e.set] || '#fff'; R.addSlash(e.x + e.d * 8, Y(e.y, e.h * .62), e.d, e.n, e.n === 2 ? 60 : 44, c, e.n === 2 ? .9 : .7); if (e.set !== 'iron') fx.burst(e.x + e.d * 40, Y(e.y, 40), 5, { color: c, kind: 'glow', speed: 90, life: .35, size: 3 }); break; }
      case 'finish': fx.ring(e.x + e.d * 40, Y(e.y, 20), 80, '#ffd84a', .35, 9); a.shake(8); a.haptic('medium'); sfx('boom', { pitch: 1.5 }); this.learn('combo'); break;
      case 'guard': sfx('tick', { pitch: .6 }); break;
      case 'cast': this.onCast(e.d); break;
      case 'noink': if (!e.tm) this.note('Мало чернил'); break;
      case 'mix': { const y = Y(e.y); fx.text(e.x, y - 90, { wet: 'Мокрая молния', boom: 'Взрыв', firewall: 'Горящая стена', storm: 'Огненный вихрь', suck: 'Засосало' }[e.k] || 'Смешал', '#ffe45a', 24, { life: 1.2 }); fx.ring(e.x, y, 130, '#ffd84a', .5, 10); sfx('power'); a.shake(8); break; }
      case 'blast': { if (!vis) break; const y = Y(e.y), ic = e.ty === 'ice' || e.ty === 'frost'; fx.ring(e.x, y, e.r, ic ? '#8fe6ff' : e.ty === 'magic' ? '#c49bff' : '#ffb03a', .35, 10); fx.burst(e.x, y - 10, 18, { color: ic ? ['#dff8ff', '#7fdcff'] : ['#ffd23d', '#ff7a1f', '#5a1a14'], speed: 330, gravity: 420, size: 6, life: .5 }); fx.burst(e.x, y - 14, 6, { kind: 'smoke', color: '#3a2430', speed: 60, size: 16, life: .7 }); fx.burst(e.x, y - 14, 3, { kind: 'glow', color: ic ? '#8fe6ff' : '#ffb03a', speed: 20, size: 22, life: .22 }); sfx('boom', { pitch: e.r > 90 ? .8 : 1.15, gap: 80 }); a.shake(e.r > 80 ? 7 : 4); break; }
      case 'zap': { const y = Y(e.y); fx.bolt(e.x - 40 + Math.random() * 80, y - 420, e.x, y, '#8fd0ff', .28, 7); fx.burst(e.x, y, 14, { kind: 'spark', color: ['#fff', '#9fd8ff', '#ffe98a'], speed: 420, life: .3, size: 3.4 }); fx.ring(e.x, y, e.r, '#9fd8ff', .3, 8); if (e.wet) fx.ring(e.x, y, e.r * 1.6, '#5f93ff', .45, 6); sfx('zap'); a.shake(6); a.flash('#cfe6ff', .12); break; }
      case 'arc': fx.bolt(e.x, Y(e.y, 40), e.x2, Y(e.y2, (e.h || 60) * .5), '#8fd0ff', .2, 4); sfx('zap', { pitch: 1.4 }); break;
      case 'wallbreak': case 'wallend': { const d = e.d; if (!on({ x: d.x })) break; for (const q of (d._sp || []).slice(0, 26)) fx.burst(q.x, Y(q.y, 12), 2, { color: d.tm ? RED : INK, speed: 130, gravity: 560, size: 3.6, life: .5 }); if (e.t === 'wallbreak') { sfx('break'); a.shake(4); } break; }
      case 'heal': if (vis) { fx.burst(e.x, Y(e.y, e.h * .6), e.q ? 2 : 5, { color: ['#a8ffb8', '#fff6c0'], kind: 'glow', speed: 40, gravity: -120, life: .6, size: 3 }); if (e.n > 8) fx.text(e.x, Y(e.y, e.h), '+' + Math.round(e.n), '#7dffa0', 15); } break;
      case 'red': if (s.sta.cross < 2 && !this.S.learned.cross) this.tip('cross', 'f_trap', 'Перечеркни красный рисунок пером', this.el.pen); sfx('warn', { gap: 500 }); break;
      case 'crossed': { const r = e.r; for (const [x, y] of r.pts) fx.burst(x, Y(y), 6, { color: ['#ff3048', '#ffb0b8', '#7d0f24'], speed: 220, gravity: 400, size: 4, life: .6 }); const p = r.pts[r.pts.length >> 1]; fx.text(p[0], Y(p[1], 40), 'Перечеркнул', '#ffe45a', 24, { life: 1.1 }); sfx('slash', { pitch: .7 }); sfx('gem'); a.shake(6); a.haptic('success'); this.learn('cross'); if (this.tipId === 'cross') this.tipOff(); break; }
      case 'ink': if (vis) { fx.text(e.x, Y(e.y, 14), '+' + Math.round(e.n), '#8fb4ff', 15); fx.burst(e.x, Y(e.y), 6, { color: '#3f63ff', speed: 110, gravity: -160, life: .5, size: 3.4 }); sfx('pop', { pitch: .8, gap: 120 }); } break;
      case 'shoot': if (vis) sfx(e.k === 'arrow' ? 'arrow' : e.k === 'orb' ? 'magic' : e.k === 'staple' ? 'clang' : 'shoot', { gap: 70, pitch: e.hero ? .8 : 1.1 }); if (e.perfect) { fx.text(e.x, Y(e.y, e.z + 30), 'Точно', '#ffe45a', 19); sfx('power', { pitch: 1.6 }); } break;
      case 'head': fx.text(e.x, Y(e.y, e.h + 14), 'В голову', '#ffd84a', 22, { life: 1 }); sfx('gem', { pitch: .8 }); a.hitstop(60); break;
      case 'plink': if (vis) sfx('tick', { pitch: 1.4, gap: 90 }); break;
      case 'reflect': fx.burst(e.x, Y(e.y, e.z), 8, { kind: 'spark', color: '#fff3a0', speed: 300, life: .25, size: 3 }); sfx('clang', { pitch: 1.3 }); break;
      case 'thud': if (vis) { fx.burst(e.x, Y(e.y, 20), 5, { color: INK, speed: 130, gravity: 500, size: 3 }); sfx('hit', { pitch: .7, gap: 80 }); } break;
      case 'scream': fx.ring(e.x, Y(e.y, 50), e.r, '#8dff6a', .5, 9); sfx('warn', { gap: 300 }); break;
      case 'special': if (vis) { fx.ring(e.x, Y(e.y, 30), 46, e.tm ? '#ff6a7a' : '#8fc4ff', .3, 6); sfx(({ sword: 'whoosh', giant: 'boom', mage: 'freeze', priest: 'magic', archer: 'arrow', berserk: 'whoosh', shield: 'clang' })[e.k] || 'power', { pitch: .9 }); if (e.u === hid) { a.shake(4); a.haptic('medium'); } } break;
      case 'spin': if (vis) R.addSlash(e.x, Y(e.y, 38), Math.random() < .5 ? 1 : -1, 0, 58, SETC[e.set] || '#fff'); break;
      case 'land': if (vis) { fx.ring(e.x, Y(e.y), 60, '#fff', .3, 7); fx.burst(e.x, Y(e.y), 8, { kind: 'smoke', color: '#e8d6c0', speed: 90, size: 12, life: .5 }); sfx('boom', { pitch: 1.3 }); } break;
      case 'alarm': if (vis) { fx.text(e.x, Y(e.y, e.h + 16), 'Эй', '#ff8a7a', 18); sfx('warn', { gap: 600 }); } break;
      case 'gold': if (!e.tm && vis) { fx.text(e.x, Y(e.y, 76), '+' + Math.round(e.n), '#ffd84a', 17); fx.debris(art.world, 'coin', e.x, Y(e.y, 40), 4, { speed: 170, scale: px(48), gravity: 620, life: .6 }); sfx('coin', { gap: 90 }); } break;
      case 'coin': if (!e.tm && vis) fx.debris(art.world, 'coin', e.x, Y(e.y, 40), 2, { speed: 170, scale: px(48) * .8 }); break;
      case 'dig': if (vis) { fx.burst(e.x + (Math.random() - .5) * 30, Y(e.y, 20), 3, { color: ['#ffd84a', '#b98a5e'], speed: 150, gravity: 560, size: 2.8, life: .4 }); if (!e.tm) sfx('tick', { pitch: .8, gap: 130 }); } break;
      case 'erased': fx.burst(e.x, Y(e.y, 10), 14, { color: ['#ffc0cc', '#fff'], speed: 200, gravity: 300, size: 4, life: .5 }); sfx('break', { pitch: 1.4 }); break;
      case 'flag': { const f = e.f; f._j = s.t; fx.ring(f.x, Y(f.y), 80, e.tm ? '#ff4058' : '#5fa0ff', .5, 9); if (!e.tm) { sfx('build'); fx.text(f.x, Y(f.y, 150), 'Флажок наш', '#9fc4ff', 18, { life: 1.1 }); a.haptic('light'); } else { sfx('hurt', { pitch: .7 }); fx.text(f.x, Y(f.y, 150), 'Флажок у врага', '#ff8a8a', 18, { life: 1.1 }); } break; }
      case 'rout': { this.say(e.tm ? 'Враг дрогнул' : 'Наши бегут', e.tm ? 'Гони их' : 'Держись у статуи'); a.shake(14); a.slow(.4, 600); sfx('power', { pitch: .6 }); sfx('boom'); a.flash(e.tm ? '#ffe6a0' : '#ff8a8a', .3); a.haptic(e.tm ? 'success' : 'warning'); break; }
      case 'hired': sfx('pop', { pitch: 1.2 }); if (on(e)) fx.burst(e.x, Y(e.y, 30), 10, { color: ['#7fb4ff', '#fff'], speed: 170, life: .4, size: 4 }); break;
      case 'nohire': { const T = s.T[0]; sfx('hurt', { pitch: 1.4 }); const poor = T.gold < UNITS[e.k].cost * (T.p.costK || 1); this.nudge(poor ? this.el.gold?.parentNode : this.el.pop?.parentNode); this.nudge(this.el.cards[e.k]?.el); if (!poor && !(performance.now() - (this.nhT || -1e4) < 3000)) { this.nhT = performance.now(); this.note(heavyFull(s, T, e.k) ? 'Гигантов не больше двух' : T.q.length >= 5 ? 'Очередь полна' : 'Нет мест в войске'); } break; }
      case 'order': sfx('power', { pitch: e.o === 'att' ? 1.2 : .8 }); a.haptic('light'); break;
      case 'lead': if (e.u) { const u = this.hero; if (u) { fx.ring(u.x, Y(u.y), 60, '#ffd84a', .4, 8); fx.text(u.x, Y(u.y, u.b.h + 26), UNITS[u.k].n, '#ffd84a', 20, { life: 1 }); } sfx('level'); a.haptic('medium'); this.learn('lead'); } break;
      case 'herodead': this.say('Боец пал', s.cfg.type === 'duel' ? '' : 'Войско дерётся дальше'); a.slow(.3, 700); a.shake(12); sfx('lose'); this.joy = this.aim = null; break;
      case 'burst': { const u = e; fx.ring(e.x, Y(e.y, 60), 260, e.tm ? '#ff5a6e' : '#7fb4ff', .7, 16); fx.burst(e.x, Y(e.y, 80), 60, { color: e.tm ? RED : INK, speed: 560, gravity: 700, size: 7, life: .9 }); a.shake(18); a.hitstop(90); sfx('boom', { pitch: .6 }); this.say(e.tm ? 'Статуя треснула' : 'Наша статуя треснула', e.tm ? 'Красные злятся' : 'Подмога уже бежит'); break; }
      case 'enemyatt': if (!this.shown.ea || s.t - this.shown.ea > 40) { this.shown.ea = s.t; this.note('Враг идёт в атаку'); sfx('warn', { gap: 800 }); } break;
      case 'adapt': if (!this.shown.ad || s.t - this.shown.ad > 60) { this.shown.ad = s.t; this.note('Враг готовит ' + ({ archer: 'лучников', shield: 'щитоносцев', bomber: 'подрывников', sword: 'мечников', berserk: 'берсерков' }[e.k] || 'ответ') + ': смешай войско'); sfx('warn', { gap: 800 }); } break;
      case 'reserve': this.note('У врага подкрепление'); break; case 'dry': this.say('Чернила сохнут', 'Больше флажков: статуя врага крошится'); break;
      case 'wave': if (!this.mode) { this.say('Волна ' + e.n); sfx('warn'); } break; case 'round': this.say('Поединок ' + e.n, e.last ? 'Последний' : ''); sfx('warn'); break;
      case 'wx': if (e.k !== 'ember') { this.say(e.k === 'dust' ? 'Пыль' : 'Метель', e.k === 'dust' ? 'Стрелки видят вдвое хуже' : 'Ветер сносит стрелы'); sfx('whoosh', { pitch: .5 }); } else if (Math.abs(e.x - v.cam) < half) { fx.text(e.x, Y(150, 60), 'Займётся', '#ff9a3a', 20); sfx('fire'); } break;
      case 'chiefdraw': break; case 'redunit': if (vis) { fx.ring(e.x, Y(e.y, 30), 40, '#ff4058', .3, 6); sfx('pop', { pitch: .6 }); } break;
      case 'raise': fx.ring(e.x, Y(e.y), 44, '#fff6a0', .5, 7); fx.burst(e.x, Y(e.y, 20), 12, { kind: 'glow', color: '#ffe98a', speed: 70, gravity: -200, life: .7, size: 4 }); sfx('magic'); break;
      case 'mark': if (Math.abs((e.z.x ?? 0) - v.cam) < half + 200 && !e.z.silent) sfx('tick', { pitch: 2, gap: 160 }); break; case 'markhit': { const z = e.z; if (z.sh === 'disc') { const y = Y(z.y); fx.ring(z.x, y, z.r * 1.1, '#ff6a7a', .35, 10); fx.burst(z.x, y, z.r > 80 ? 26 : 10, { color: z.look === 'splat' ? RED.concat(INK) : ['#fff', '#ff8a8a'], speed: 380, gravity: 700, size: 6, life: .6 }); sfx(z.r > 80 ? 'boom' : 'slash', { pitch: z.r > 80 ? .8 : .7 }); a.shake(z.r > 80 ? 12 : 4); } else { sfx('slash', { pitch: .6 }); a.shake(8); } break; }
      case 'pinned': fx.text(e.x, Y(e.y, 80), 'Прибит', '#ffffff', 16); break;
      case 'bosswake': this.say(BOSSES[e.k]?.n || 'Проснулся', 'Бей, когда открыт'); a.shake(16); sfx('power', { pitch: .5 }); a.music('boss'); break; case 'phase': this.say('Второе дыхание', ''); a.shake(18); a.slow(.35, 700); a.flash('#ff5a5a', .3); sfx('power', { pitch: .45 }); break;
      case 'bossland': fx.ring(e.x, Y(e.y), 170, '#fff', .45, 14); fx.burst(e.x, Y(e.y), 36, { color: RED.concat(INK), speed: 480, gravity: 800, size: 8, life: .8 }); a.shake(17); a.hitstop(50); sfx('boom', { pitch: .6 }); break; case 'bossdash': sfx('whoosh', { pitch: .6 }); a.shake(6); break;
      case 'cutwarn': sfx('warn', { gap: 300 }); break; case 'cut': fx.burst(e.x, Y(150), 30, { color: '#fff8ea', kind: 'shard', speed: 380, gravity: 500, size: 6, life: .8 }); sfx('slash', { pitch: .5 }); a.shake(12); break; case 'cutend': sfx('build', { pitch: .7 }); break;
      case 'staple': fx.add({ x: e.x, y: Y(e.y, e.z), vx: (e.x2 - e.x) * 1.3, vy: (Y(e.y2) - Y(e.y, e.z)) * 1.3 - 160, g: 420, r: px(48) * 1.4, r2: px(48) * 1.4, life: .75, k: 'spr', at: art.world, n: 'staple', vr: 14 }); sfx('clang', { pitch: 1.2 }); break;
      case 'split': fx.burst(e.x, Y(e.y, 40), 40, { color: INK, speed: 420, gravity: 800, size: 8, life: .8 }); this.say('Разделилась', ''); sfx('break', { pitch: .6 }); break; case 'merge': this.say('Слилась', ''); fx.ring(e.x, Y(e.y, 40), 120, '#5f7bff', .5, 12); sfx('magic', { pitch: .6 }); break;
      case 'over': this.onOver(e); break; } }
    s.ev.length = 0;
  }
  onCast(d) {
    const fx = this.fx, R = this.R, a = this.api, Y = (y, z) => R.Y(y, z); if (d.tm) { a.sfx('build', { pitch: .5 }); return; } a.haptic('medium'); const x = d.x ?? d.v?.[0][0] ?? d.b?.[0], y = d.y ?? d.v?.[0][1] ?? d.b?.[1] ?? 150; if (!this.S.learned['f_' + d.k]) fx.text(x, Y(y, 86), FIGS[d.k].n, '#ffffff', 20, { life: .9 });
    if (d.k === 'wall') { a.sfx('build', { pitch: .6 }); a.sfx('break', { pitch: .6 }); a.shake(6); for (const q of R.spikes(d)) fx.burst(q.x, Y(q.y), 2, { color: INK, speed: 200, dir: -Math.PI / 2, spread: 1.3, gravity: 640, size: 4, life: .5 }); } else if (d.k === 'ring') { a.sfx('fire'); a.shake(5); for (let i = 0; i < 18; i++) { const q = i / 18 * TAU; fx.burst(d.x + Math.cos(q) * d.rx, Y(d.y + Math.sin(q) * d.ry), 2, { color: ['#ffd23d', '#ff7a1f'], speed: 130, dir: -Math.PI / 2, spread: 1, size: 5, life: .5 }); } }
    else if (d.k === 'charge') { a.sfx('power', { pitch: 1.4 }); a.shake(5); if (d.n) fx.text(d.b[0], Y(d.b[1], 60), 'В прорыв: ' + d.n, '#ffb03a', 20, { life: 1 }); else this.note('Начни черту на своих бойцах'); } else if (d.k === 'banner') { a.sfx('level'); fx.ring(d.x, Y(d.y), d.r, '#8fd0ff', .5, 10); } else if (d.k === 'vortex') { a.sfx('whoosh', { pitch: .5 }); a.sfx('magic', { pitch: .6 }); fx.ring(d.x, Y(d.y), d.r, '#a98aff', .5, 12); } else if (d.k === 'trap') a.sfx('build', { pitch: 1.2 }); else a.sfx('zap', { pitch: .8 });
  }
  statueDie(u) { const a = this.api, fx = this.fx, y = this.R.Y(u.y); this.cam = this.clampCam(u.x); this.focusX = u.x; this.auto = true; for (let i = 0; i < 4; i++) fx.burst(u.x + (i - 1.5) * 26, y - 60 - i * 34, 40, { color: u.tm ? ['#ff3048', '#7d0f24', '#ffb0b8'] : ['#3f7bff', '#12307a', '#cfe0ff'], speed: 620, gravity: 760, size: 9, life: 1.2 }); fx.debris(this.G.art.world, 'scrap', u.x, y - 90, 30, { speed: 520, scale: px(48) * 1.6, life: 1.5 }); fx.ring(u.x, y - 80, 320, '#fff', .8, 20); a.shake(26); a.hitstop(180); a.slow(.25, 1300); a.flash('#ffffff', .6); a.sfx('boom', { pitch: .5, gap: 0 }); a.sfx('break', { pitch: .5 }); }
  bossDie(u) { const a = this.api, fx = this.fx, y = this.R.Y(u.y); if (u.mini) { fx.burst(u.x, y - 40, 40, { color: INK, speed: 420, gravity: 800, size: 8, life: .9 }); a.shake(10); a.sfx('boom'); return; } this.focusX = u.x; for (let i = 0; i < 5; i++) fx.burst(u.x + (Math.random() - .5) * 80, y - 30 - i * 30, 34, { color: ['#10142a', '#ff3048', '#ffd84a'], speed: 640, gravity: 700, size: 10, life: 1.3 }); fx.ring(u.x, y - 60, 340, '#ffd84a', .9, 22); a.shake(26); a.hitstop(200); a.slow(.22, 1500); a.flash('#fff', .7); a.sfx('boom', { pitch: .45, gap: 0 }); }
  onOver(e) { const a = this.api; this.joy = this.aim = null; this.penOff(); this.tipOff(); this.S.run = null; a.put(); this.el.lead.style.display = 'none'; const m = this.mode?.overText?.(e); setTimeout(() => this.el.root.isConnected && this.say(m || (e.win ? 'Победа' : 'Поражение'), e.win ? '' : { statue: 'Статую сломали', gold: 'Враг намыл первым', time: 'Время вышло', army: 'Бойцов не осталось', hero: 'Боец пал', cart: 'Обоз потерян' }[e.why] || ''), 700); a.sfx(e.win ? 'win' : 'lose'); a.haptic(e.win ? 'success' : 'error'); a.intensity(.2); if (e.win) for (let i = 0; i < 5; i++) setTimeout(() => this.el.root.isConnected && this.fx.burst(this.cam + (Math.random() - .5) * 300, -160 - Math.random() * 100, 30, { color: ['#ffd84a', '#ff5a6e', '#5fa0ff', '#7de08a', '#fff'], kind: 'shard', speed: 300, gravity: 260, size: 5, life: 1.8 }), 300 + i * 260); }
  learn(k) { if (!this.S.learned[k]) { this.S.learned[k] = 1; this.api.put(); } }

  /* ---------- обучение делом ---------- */
  guide() {
    const s = this.s, L = this.S.learned, E = this.el, T = s.T[0]; if (this.bot && this.tipId) this.tipOff(); if (s.over || this.bot || this.o.kind === 'erase' || this.t0 < 2.1) return; const mine = s.units.filter(u => !u.tm && !u.b.fix), foeNear = s.units.some(u => u.tm && !u.b.fix && !u.sleep && Math.abs(u.x - this.cam) < 230), i = this.cfg.i;
    if (!this.tipId && this.el.root.querySelector('.war-big')) return; if (this.tipId === 'cross' && !s.red.length) this.tipOff(); if (this.pen) { if (this.tipId && this.tipId !== 'cross') this.tipOff(); return; }
    if (this.cfg.kind === 'camp' && i === 0) {
      const n = k => mine.filter(u => u.k === k).length + T.q.filter(q => q === k).length; if (!L.t1) { if (n('miner') >= 3) { L.t1 = 1; this.tipOff(); } else return this.tip('t1', 'u_miner', 'Найми шахтёра', E.cards.miner?.el); } if (!L.t2) { if (n('sword') >= 3) { L.t2 = 1; this.tipOff(); } else return this.tip('t2', 'u_sword', 'Теперь мечника', E.cards.sword?.el); }
      if (!L.lead && s.t > 14) return this.tip('t3', 'tap', 'Тапни мечника и веди сам'); if (this.hero && !L.combo) return this.tip('t4', 'atk', foeNear ? 'Бей снова, когда кольцо сожмётся' : 'Иди к врагу: джойстик слева'); if (this.tipId === 't3' || this.tipId === 't4') this.tipOff();
      if (!L.f_wall && foeNear && T.ink > 16) return this.tip('t5', 'pen', 'Перо: проведи черту перед врагом', E.pen); if (this.tipId === 't5') this.tipOff(); if (!L.att && L.f_wall && mine.filter(u => u.k !== 'miner').length >= 5) { if (T.order === 'att') { L.att = 1; this.tipOff(); } else return this.tip('t6', 'att', 'Хватит сил: в атаку', E.ord.att); }
      return;
    }
    const need = T.figs.find(k => !L['f_' + k] && k !== 'wall'); if (need && foeNear && T.ink > 24 && !this.hero && s.t > 6 && !['boss'].includes(s.cfg.type)) return this.tip('f' + need, 'f_' + need, FIGS[need].n + ': ' + FIGS[need].how.toLowerCase(), E.pen); if (this.tipId === 'f' + need) this.tipOff();
    if (this.hero && !L.parry && foeNear && L.combo && s.sta.lead > 1) return this.tip('pr', 'block', 'Блок в миг удара отражает', E.blk); if (this.tipId === 'pr') this.tipOff();
    if (this.cfg.type === 'boss' && s.boss && s.boss.tt > 0 && s.boss.calm > 0 && !this.shown.bw) return this.tip('bw', 'gold', 'Копи войско, пока спит'); if (this.tipId === 'bw' && !(s.boss?.calm > 0)) { this.shown.bw = 1; this.tipOff(); }
  }

  /* ---------- рисование ---------- */
  draw(g, w, hh, dt) {
    const s = this.s, R = this.R, v = R.v, a = this.api; R.draw(g, s, this.fx, this.api.timeScale < 1 ? dt * .25 : dt); const u = this.hero;
    if (u && !s.over) this.drawLead(g, u); if (this.pen) this.drawPen(g, dt); this.drawMini(g); if (s.boss && !s.boss.dead && !(s.boss.calm > 0)) this.drawBoss(g);
  }
  drawLead(g, u) {
    const R = this.R, v = R.v, A = u.act, x = R.sx(u.x), y = R.sy(u.y, u.b.h * .5); if (A?.k === 'atk' && !u.b.proj) { const w = A.t < A.w ? A.t / A.w : 1 - (A.t - A.w) / RHYTHM, ok = A.t >= A.w && A.t <= A.w + RHYTHM, r = 28 + (ok ? 0 : (1 - w) * 44); if (w > 0) { g.strokeStyle = ok ? '#ffe45a' : 'rgba(255,255,255,.75)'; g.lineWidth = ok ? 6 : 3.5; g.beginPath(); g.arc(x, y, r * v.k, 0, TAU); g.stroke(); } this.el.atk.style.boxShadow = ok ? '0 0 0 7px #fff3a0' : ''; } else if (this.el.atk.style.boxShadow) this.el.atk.style.boxShadow = '';
    if (this.joy) { const j = this.joy; g.globalAlpha = .3; g.fillStyle = '#1d1016'; g.beginPath(); g.arc(j.x, j.y, 54, 0, TAU); g.fill(); g.globalAlpha = .9; g.fillStyle = '#ffc83d'; g.beginPath(); g.arc(j.x + j.dx * 40, j.y + j.dy * 40, 23, 0, TAU); g.fill(); g.globalAlpha = 1; } else if (!v.land || true) { const jx = v.land ? a0(this) : 92, jy = v.land ? v.h - 78 : v.h - 128 - this.api.safe.bottom; g.globalAlpha = .34; g.fillStyle = '#1d1016'; g.beginPath(); g.arc(jx, jy, 48, 0, TAU); g.fill(); g.globalAlpha = .62; g.strokeStyle = '#fff3dc'; g.lineWidth = 4; g.beginPath(); g.arc(jx, jy, 46, 0, TAU); g.stroke(); g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(jx, jy, 20, 0, TAU); g.fill(); g.globalAlpha = 1; }
    const m = this.aim; if (m && m.pw > .1 && u.b.proj) { const p = aimShot(this.s, u, m.x || .01, m.y, m.pw), T = p.hit ? p.hit.t : 1.5, per = m.t > .55 && m.t < .85; g.fillStyle = per ? '#ffe45a' : '#ffffff'; g.strokeStyle = '#1d1016'; g.lineWidth = 1.5; for (let i = 1; i <= 16; i++) { const t = T * i / 16, z = p.z + p.vz * t - .5 * p.g * t * t; if (z < 0) break; const X = R.sx(p.x + p.vx * t), Yy = R.sy(p.y + p.vy * t, z); g.globalAlpha = 1 - i / 26; g.beginPath(); g.arc(X, Yy, 4.6 - i * .15, 0, TAU); g.fill(); g.stroke(); } g.globalAlpha = 1; if (p.hit) { const e = p.hit.e, X = R.sx(e.x), Yy = R.sy(e.y, p.hit.z); g.strokeStyle = p.hit.head ? '#ffd84a' : '#ff5a6e'; g.lineWidth = 3.5; g.beginPath(); g.arc(X, Yy, 13, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(X - 19, Yy); g.lineTo(X - 8, Yy); g.moveTo(X + 8, Yy); g.lineTo(X + 19, Yy); g.stroke(); } g.strokeStyle = per ? '#ffe45a' : '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 36 * v.k, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(m.t / .55)); g.stroke(); }
  }
  inkLine(g, P, W, col, edge = true) {                                         // жирная линия живой толщины
    g.lineCap = g.lineJoin = 'round'; const n = P.length; if (n < 2) { g.fillStyle = col; g.beginPath(); g.arc(P[0][0], P[0][1], 5, 0, TAU); g.fill(); return; } for (let pass = edge ? 0 : 1; pass < 3; pass++) { g.strokeStyle = pass === 0 ? 'rgba(255,248,234,.9)' : pass === 1 ? col : 'rgba(150,180,255,.55)'; for (let i = 1; i < n; i++) { const w = W ? W[i] ?? 7 : 7, tp = Math.min(1, i / 4, (n - i) / 3 + .4); g.lineWidth = pass === 0 ? w * 2 + 5 : pass === 1 ? Math.max(3, w * 2 * tp) : w * .42; const o = pass === 2 ? -w * .34 : 0; g.beginPath(); g.moveTo(P[i - 1][0] + o, P[i - 1][1] + o); g.lineTo(P[i][0] + o, P[i][1] + o); g.stroke(); } }
  }
  drawPen(g, dt) {
    const q = this.pen, v = this.R.v, R = this.R, a = Math.min(1, q.t * 7), T = this.s.T[0]; g.globalAlpha = .34 * a; g.fillStyle = '#fff8ea'; g.fillRect(0, 0, v.w, v.h); g.globalAlpha = 1; g.globalAlpha = a; g.fillStyle = '#1d1016'; g.fillRect(0, v.gy + D * v.ky * v.k + 6, v.w, 3); g.globalAlpha = 1; const bw = Math.min(260, v.w * .6), by = v.gy + D * v.ky * v.k + 18; g.fillStyle = 'rgba(29,16,22,.7)'; g.fillRect((v.w - bw) / 2, by, bw, 7); g.fillStyle = '#ffc83d'; g.fillRect((v.w - bw) / 2, by, bw * clamp(this.focus / 5), 7);
    for (const p of [q.pend, q.keep]) if (p?.pts) this.inkLine(g, p.pts, p.w, '#0c0f22'); const c = q.cur, r = q.res; if (r?.k) this.preview(g, r); if (c) { const dry = r?.k && r.cost > T.ink; this.inkLine(g, c.pts, c.w, dry ? '#8a8494' : '#0c0f22'); const e = c.pts[c.pts.length - 1]; this.G.art.icons.draw(g, 'i_pen', 0, e[0] + 21, e[1] - 25, 1.05); if (this.el.figs) for (const d of this.el.figs.children) { const on = r?.k === d.dataset.k; if (d._on !== on) { d._on = on; d.style.transform = on ? 'scale(1.28)' : ''; d.style.background = on ? '#ffc83d' : ''; } }
      if (r?.k) { const lx = clamp(e[0], 90, v.w - 90), ly = Math.max(this.api.safe.top + 60, e[1] - 84), t = dry ? 'Мало чернил' : FIGS[r.k].n, sub = Math.ceil(r.cost) + ' чернил'; g.font = '900 17px "Golos Text",sans-serif'; const tw = Math.max(g.measureText(t).width, 70) + 26; g.fillStyle = dry ? '#5a2430' : '#1d1016'; g.beginPath(); g.roundRect(lx - tw / 2, ly - 22, tw, 42, 12); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, lx, ly - 8); g.font = '800 12px "Golos Text",sans-serif'; g.fillStyle = dry ? '#ff9a9a' : '#9fc0ff'; g.fillText(sub, lx, ly + 10); } }
    else if (!q.pend && !q.keep) { const k = T.figs.find(f => !this.S.learned['f_' + f]) || (this.S.learned.f_wall > 6 ? null : 'wall'); if (k && !this.s.red.length) this.demo(g, k, q.t); }
  }
  demo(g, k, t) { const v = this.R.v, X = v.w * .56, Yy = v.gy + D * v.ky * v.k * .5, S = Math.min(150, D * v.ky * v.k * .72), all = DEMO[k].flat().length, p = (t * .8) % 1.35; let n = Math.min(all, p * all | 0); g.globalAlpha = .55; let e = null; for (const st of DEMO[k]) { const m = Math.min(st.length, n); n -= m; if (m < 1) break; const P = st.slice(0, m).map(([x, y]) => [X + x * S, Yy + y * S]); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#1b2250'; g.lineWidth = 9; g.setLineDash([3, 13]); g.beginPath(); for (const [x, y] of P) g.lineTo(x, y); g.stroke(); g.setLineDash([]); e = P[m - 1]; } g.globalAlpha = 1; if (e) this.G.art.icons.draw(g, 'i_tap', 0, e[0] + 7, e[1] + 24, 1); }
  preview(g, r) {                                                                // во что превратится: силуэт прямо на поле
    const R = this.R, v = R.v, G = r.g, t = performance.now() / 1000, W = this.G.art.world; g.save(); g.translate(v.w / 2 - v.cam * v.k, v.gy); g.scale(v.k, v.k); g.globalAlpha = .5 + .12 * Math.sin(t * 9); const c = FIGS[r.k].c;
    if (r.k === 'wall') { const o = { id: 1, pts: G.pts }, sp = R.spikes(o); for (const q of sp) W.draw(g, 'spike_k', q.f, q.x, R.Y(q.y), px(56) * q.s, px(56) * q.s); } else if (r.k === 'ring') { g.strokeStyle = '#ff7a1f'; g.lineWidth = 8; g.beginPath(); g.ellipse(G.x, R.Y(G.y), Math.max(22, G.rx), Math.max(22, G.ry) * v.ky, 0, 0, TAU); g.stroke(); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; W.draw(g, 'flame', t * 12 + i, G.x + Math.cos(q) * G.rx, R.Y(G.y + Math.sin(q) * G.ry), px(56) * .8); } } else if (r.k === 'bolt') { for (const [x, y] of G.v) { g.strokeStyle = '#ffd23d'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, R.Y(y), 34, 34 * v.ky, 0, 0, TAU); g.stroke(); g.fillStyle = '#ffd23d'; g.beginPath(); const Yy = R.Y(y); g.moveTo(x + 6, Yy - 60); g.lineTo(x - 10, Yy - 24); g.lineTo(x + 1, Yy - 24); g.lineTo(x - 5, Yy); g.lineTo(x + 13, Yy - 34); g.lineTo(x + 2, Yy - 34); g.fill(); } }
    else if (r.k === 'charge') { const [ax, ay] = G.a, [bx, by] = G.b; g.strokeStyle = '#ff9a24'; g.lineWidth = 92 * v.ky * 1.6; g.globalAlpha *= .35; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, R.Y(ay)); g.lineTo(bx, R.Y(by)); g.stroke(); } else { const rr = r.k === 'banner' ? clamp(G.r * 1.5 + 45, 95, 175) : r.k === 'vortex' ? clamp(G.r * 1.7 + 50, 90, 210) : 52 + clamp(G.r, 18, 90) * .5; g.fillStyle = c; g.beginPath(); g.ellipse(G.x, R.Y(G.y), rr, rr * v.ky, 0, 0, TAU); g.fill(); g.globalAlpha = .9; g.strokeStyle = '#1b1238'; g.lineWidth = 3; g.setLineDash([9, 8]); g.stroke(); g.setLineDash([]); if (r.k === 'banner') W.draw(g, 'ibanner', t * 9, G.x, R.Y(G.y), px(44)); if (r.k === 'trap') W.draw(g, 'trap', 0, G.x, R.Y(G.y), px(44)); }
    g.restore(); g.globalAlpha = 1;
  }
  drawMini(g) {
    const s = this.s, a = this.api, v = this.R.v, land = v.land, x = a.safe.left + (land ? 176 : 10), w = land ? Math.min(560, v.w - 176 - 70 - a.safe.left - a.safe.right) : v.w - 20 - a.safe.left - a.safe.right, y = a.safe.top + (land ? 46 : 56), hh = 20; this.mini = { x, y, w, h: hh }; if (s.cfg.type === 'puzzle' || s.cfg.type === 'duel') { this.mini = null; return; } const X = q => x + clamp(q / s.L) * w; g.globalAlpha = this.pen ? .3 : 1;
    g.fillStyle = 'rgba(29,12,20,.78)'; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, hh + 6, 9); g.fill(); const m = s.mom / 100; if (s.st0) { g.fillStyle = m > 0 ? '#3f7bff' : '#e8283c'; g.globalAlpha *= .75; const c = x + w / 2; g.fillRect(m > 0 ? c : c + m * w / 2, y + hh - 4, Math.abs(m) * w / 2, 4); g.globalAlpha = this.pen ? .3 : 1; }
    const half = v.w / v.k / 2; g.fillStyle = 'rgba(255,255,255,.17)'; g.fillRect(X(v.cam - half), y, X(v.cam + half) - X(v.cam - half), hh); for (const f of s.flags) { g.fillStyle = f.own === 0 ? '#5fa0ff' : f.own === 1 ? '#ff5a6e' : '#cfc4c8'; const q = X(f.x); g.fillRect(q - 1, y + 2, 2.4, 14); g.beginPath(); g.moveTo(q + 1, y + 2); g.lineTo(q + 9, y + 5); g.lineTo(q + 1, y + 9); g.fill(); }
    for (const u of s.units) { if (u.b.fix && u.k !== 'cart' || u.hid) continue; g.fillStyle = u.boss ? '#ffb03a' : u.id === s.hero ? '#ffe45a' : u.tm ? '#ff3f55' : u.k === 'miner' || u.k === 'scribe' ? '#7f9fd0' : '#6fb0ff'; const r = u.boss ? 5 : u.id === s.hero || u.k === 'cart' ? 3.6 : UNITS[u.k]?.pop > 2 ? 3 : 2; g.fillRect(X(u.x) - r, y + 4 + u.y / D * 10 - r / 2, r * 2, r * 2); }
    for (const [st, q] of [[s.st0, x], [s.st1, x + w]]) if (st) { const p = clamp(st.hp / st.mhp); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(q - (st.tm ? 11 : 0), y, 11, hh); g.fillStyle = st.tm ? '#ff4a5e' : '#4f9dff'; g.fillRect(q - (st.tm ? 11 : 0), y + hh * (1 - p), 11, hh * p); } g.globalAlpha = 1;
  }
  drawBoss(g) { const s = this.s, v = this.R.v, a = this.api, b = s.units.filter(u => u.boss), hp = b.reduce((q, u) => q + u.hp, 0), mx = this.bossMax = Math.max(this.bossMax || 0, s.boss.mhp), w = Math.min(420, v.w - 60), x = (v.w - w) / 2, y = a.safe.top + (v.land ? 78 : 96); this.bossHp = damp(this.bossHp ?? hp, hp, 5, 1 / 60); g.fillStyle = 'rgba(29,12,20,.82)'; g.beginPath(); g.roundRect(x - 4, y - 4, w + 8, 22, 9); g.fill(); g.fillStyle = '#ffd9a0'; g.fillRect(x, y, w * clamp(this.bossHp / mx), 14); g.fillStyle = '#ff3f55'; g.fillRect(x, y, w * clamp(hp / mx), 14); g.fillStyle = '#1d0c14'; g.fillRect(x + w * .5 - 1, y, 2, 14); g.font = '900 13px "Golos Text",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(BOSSES[s.cfg.boss || s.boss.boss]?.n || '', v.w / 2, y + 7.5); }
  destroy() { this.api.timeScale = 1; this.el.root.remove(); this.fx.clear(); }
}
const avg = l => l.reduce((a, u) => a + u.x, 0) / l.length, a0 = f => f.api.safe.left + 110;
