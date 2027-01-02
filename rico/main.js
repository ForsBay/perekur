// «Рикошет», новая игра: sim.js логика, view.js 3D, ui.js экраны. Поле во весь экран, уровни длинные, в каждом два-три босса
import * as C from '../lib/core.js';
import { Sim, botAngle, botPick } from './sim.js';
import { View } from './view.js';
import { makeUi, css } from './ui.js';
import { LEVELS, WORLDS, KINDS, BOSSES, ABILS, SHOP, waves } from './data.js';
const DEF = () => ({ v: 0, coins: 0, lv: {}, perm: {}, fail: {}, runs: {}, eruns: {}, best: 0, told: {}, menuStat: '' });
class Game {
  constructor(api, d) { this.api = api; this.d = d; const cv = this.cv = C.h('canvas', { id: 'gl4', style: 'position:absolute;inset:0;width:100%;height:100%;display:block' }); api.canvas.before(cv); api.canvas.style.opacity = 0; this.st = C.h('style', css); document.head.append(this.st); this.pc = matchMedia('(pointer:fine)').matches; this.t = 0; this.acc = 0; this.hit = 0; }
  init() { this.V = new View(this.cv, this.api); this.V.fit(); this.ui = makeUi(this); this.resize(); this.ui.home(); return this; }
  /* ---------- уровни ---------- */
  next() { let i = 0; while (i < LEVELS.length - 1 && this.d.lv[i]) i++; return i; }
  open(i) { return i < 2 || !!this.d.lv[i] || !!this.d.lv[i - 1] || !!this.d.lv[i - 2]; }   // застрял: можно идти на следующий
  slot() { const a = this.api; return a.w > a.h * .8 ? 'w' : 'p'; } size() { const a = this.api; return View.plan(a.w, a.h, a.safe, a.w > a.h * .8); }
  enter(S, demo) { this.S = S; this.isDemo = !!demo; this.ang = null; this.aimAb = null; this.ptr = null; this.wait = 0; this.ended = 0; this.queue = []; const w = S.endless ? Math.floor(S.wave / 15) % 8 : Math.floor(S.i / 5); this.V.setWorld(w); this.V.bind(S); this.demoW = w; this.barH = this.V.barH = (this.V.pc ? 1.02 : 1.3) * this.V.cell; this.ui.layout(); this.ui.accent(w); }
  demo() { if (this.isDemo && this.S) return; const i = Math.min(LEVELS.length - 1, this.next()), S = new Sim({ i, ...this.size(), seed: Math.random() * 1e9 | 0, bot: 1, perm: { ball: 9 } }); S.n = Math.round(26 * S.K); this.enter(S, 1); this.api.music('ball'); this.api.intensity(.3); }
  play(i, run) { const d = this.d; let S = null; if (run) try { S = Sim.load(run); } catch (e) { console.error(e); } S ||= new Sim({ i, ...this.size(), seed: Math.random() * 1e9 | 0, perm: { ...d.perm }, ease: d.fail[i] || 0, ab: this.next() + 1 }); this.begin(S); if (!run) this.say(this.V.face(LEVELS[i].boss, 1), LEVELS[i].n, `Рядов: ${waves(i)}. В конце ${BOSSES[LEVELS[i].boss].n}`); if (i === 0 && !run) this.say(null, this.pc ? 'Веди мышкой и жми' : 'Веди пальцем и отпусти', 'Не дай блокам дойти до линии внизу'); }
  endless(run) { let S = null; if (run) try { S = Sim.load(run); } catch (e) { console.error(e); } this.begin(S || new Sim({ endless: 1, i: 0, ...this.size(), seed: Math.random() * 1e9 | 0, perm: { ...this.d.perm }, ab: 99 })); }
  begin(S) { const u = this.ui; u.clear(); u.name = ''; this.api.pause(false); this.enter(S); u.hudOn(); this.api.music(S.boss.length ? 'boss' : 'ball'); this.api.intensity(.6); if (S.phase === 'pick') this.wait = .5; this.news(); }
  again() { const S = this.S, d = this.d; if (S.endless) { delete d.eruns[this.slot()]; this.endless(); } else { delete d.runs[this.slot()]; this.play(S.i); } }
  leave() { this.keep(); this.isDemo = false; this.S = null; this.ui.home(); }
  keep() { const S = this.S, d = this.d; if (!S || this.isDemo || S.phase === 'over') return; (S.endless ? d.eruns : d.runs)[this.slot()] = S.phase === 'fly' ? this.snap || S.save() : S.save(); this.api.put(); }
  revive() { this.S.revive(); this.ended = 0; this.d.coins -= this.paid || 0; this.paid = 0; this.ui.clear(); this.ui.name = ''; this.ui.hudOn(); this.keep(); }
  stars(S) { return S.revived ? 1 : S.leaks === 0 ? 3 : S.leaks < 2 ? 2 : 1; }
  finish() { const S = this.S, d = this.d, s = this.slot(); this.paid = S.coins; d.coins += S.coins; if (S.endless) { d.best = Math.max(d.best, S.wave); delete d.eruns[s]; } else { delete d.runs[s]; if (S.res.win) { d.lv[S.i] = Math.max(d.lv[S.i] || 0, this.stars(S)); delete d.fail[S.i]; } else if (!S.revived) d.fail[S.i] = Math.min(5, (d.fail[S.i] || 0) + 1); } const n = Object.keys(d.lv).length; d.menuStat = n ? `${n} из ${LEVELS.length}` : ''; this.api.put(); this.ui.result(); }
  /* ---------- подсказки: новое показываем один раз ---------- */
  say(pic, t, s, bad) { this.queue.push([pic, t, s, 3600, bad]); }
  news() { if (this.isDemo) return; const d = this.d; for (const b of this.S.b) { const k = b.k; if (!KINDS[k]?.d || d.told[k] || b.boss) continue; d.told[k] = 1; this.say(this.V.face(k), KINDS[k].n, KINDS[k].d); break; } for (const k in ABILS) if (!d.told['a' + k] && this.S.can(k)) { d.told['a' + k] = 1; this.say(this.V.icon(ABILS[k].ic), ABILS[k].n + ' готов' + (k === 'meteor' || k === 'push' || k === 'focus' || k === 'again' ? '' : 'а'), ABILS[k].d); break; } }
  /* ---------- ввод ---------- */
  ability(k) { const S = this.S; if (this.aimAb === k) { this.aimAb = null; this.ui.hud(); return; } if (!S.can(k)) { this.api.toast(S.en < ABILS[k].cost ? 'Бей блоки, и умение зарядится' : ABILS[k].when === 'fly' ? 'Жми, когда шарики летят' : 'Жми перед выстрелом'); return; } if (ABILS[k].aim) { this.aimAb = k; this.tgt = this.pc && this.mouse ? this.V.world2(this.mouse.x, this.mouse.y) : [S.C / 2, S.N * .35]; this.ui.hud(); } else this.cast(k); }
  cast(k, x, y) { if (this.S.use(k, x, y)) { this.api.sfx(k === 'meteor' ? 'boom' : 'power'); this.api.haptic('medium'); } this.aimAb = null; this.ui.hud(); }
  fast() { const S = this.S; if (S.phase === 'fly') { S.fast = !S.fast; this.ui.hud(); } }
  point(p) { const S = this.S, [x, y] = this.V.world2(p.x, p.y); if (this.aimAb) { this.tgt = [x, this.pc ? y : y - 1.6]; return; } const dx = x - S.lx, dy = y - S.ly; if (Math.hypot(dx, dy) < .7) { this.ang = null; return; } this.ang = dy > .25 ? Math.atan2(-dy, -dx) : Math.atan2(Math.min(dy, -.01), dx); this.ang = Math.max(-Math.PI + .14, Math.min(-.14, this.ang)); }
  get live() { return this.S && !this.isDemo && this.S.phase !== 'over' && !this.ui.page; }
  down(p) { if (!this.live) return; this.ptr = p.id; this.point(p); this.ui.tipOff(); }
  move(p) { if (this.live && p.id === this.ptr) this.point(p); }
  hover(p) { this.mouse = p; if (this.live && this.pc) this.point(p); }
  up(p, cancel) { if (p.id !== this.ptr) return; this.ptr = null; if (!this.live || cancel) { if (!this.pc) this.ang = null; return; } if (this.aimAb) { this.point(p); this.cast(this.aimAb, ...this.tgt); return; } if (this.ang !== null && this.S.phase === 'aim' && !this.wait) { this.snap = this.S.save(); this.S.fast = 0; this.S.fire(this.ang); if (!this.pc) this.ang = null; } }
  key(c, d) { if (!d) return; if (this.ui.name === 'cards' && /^Digit[123]$/.test(c)) { const i = +c[5] - 1; if (this.S.cards?.[i]) this.pick(i); return; } if (!this.live) return; if (c === 'Space') this.fast(); if (c === 'KeyS') this.S.recall(); const k = Object.keys(ABILS)[+c.replace('Digit', '') - 1]; if (/^Digit/.test(c) && k) this.ability(k); if (c === 'KeyP') this.ui.pause(); }
  pick(i) { const S = this.S; S.pick(i); this.api.sfx('level'); this.api.haptic('medium'); if (S.phase === 'pick') this.ui.cards(); else { this.ui.clear(); this.ui.name = ''; } this.keep(); this.ui.hud(1); }
  /* ---------- кадр ---------- */
  sounds(e, S) {
    const q = this.api.sfx, g = [1, 1.125, 1.25, 1.5, 1.667]; if (e.t === 'hit') { if (e.why === 'burn') return; this.hit++; const n = Math.min(14, this.hit / 9 | 0); q(e.b.boss ? 'hit' : 'tick', { pitch: (e.b.boss ? 1.1 : .8) * g[n % 5] * 2 ** Math.floor(n / 5), vary: 0, gap: 38 }); }
    else if (e.t === 'kill') { q(e.b.boss ? 'boom' : 'pop', { pitch: .8 + Math.min(1, S.vk / 60), gap: 34 }); if (performance.now() - (this.hp || 0) > 90) { this.hp = performance.now(); this.api.haptic(e.b.boss ? 'heavy' : 'light'); } } else if (e.t === 'boom') q('boom', { gap: 120 }); else if (e.t === 'beam') q('laser', { gap: 90 }); else if (e.t === 'bolt') q('zap', { gap: 90 }); else if (e.t === 'plus' || e.t === 'coin') q('coin', { pitch: e.t === 'plus' ? 1.3 : 1 }); else if (e.t === 'heart') q('gem'); else if (e.t === 'lvl') q('power', { pitch: 1.4 }); else if (e.t === 'clink') q('clang', { pitch: 1.5, gap: 80 }); else if (e.t === 'bump') q('pop', { pitch: 1.9, gap: 50 }); else if (e.t === 'warp') q('magic', { gap: 90 }); else if (e.t === 'split') q('pop', { pitch: 1.5, gap: 70 }); else if (e.t === 'shot') q('shoot', { pitch: 1.6, gap: 60 }); else if (e.t === 'leak') { q('hurt'); this.api.haptic('error'); } else if (e.t === 'bossin') q('warn'); else if (e.t === 'win') q('win'); else if (e.t === 'lose') q('lose'); else if (e.t === 'chest') q('gem', { pitch: 1.2 });
  }
  update(dt, r) {
    const S = this.S; if (!S) return; this.t += r; if (this.isDemo) { if (S.phase === 'pick') S.pick(botPick(S, 1)); else if (S.phase === 'over') { this.S = null; this.isDemo = false; this.demo(); return; } else if (S.phase === 'aim') { this.wait += r; if (this.wait > .9) { this.wait = 0; this.ang = botAngle(S, 6); S.fire(this.ang); } } else if (S.t > 9) S.recall(); S.step(dt); }
    else { if (!this.ui.page || this.ui.name === 'result') S.step(dt); if (this.wait > 0) { this.wait -= r; if (this.wait <= 0) { this.wait = 0; if (S.phase === 'pick') this.ui.cards(); } } }
    const quiet = this.isDemo; for (const e of S.ev) { this.V.event(e, S); if (quiet) continue; this.sounds(e, S); if (e.t === 'end') { this.hit = 0; S.fast = 0; } else if (e.t === 'ready') { if (S.phase === 'pick') this.wait = .55; this.keep(); this.news(); if (S.endless) { const w = Math.floor(S.wave / 15) % 8; if (w !== this.demoW) { this.demoW = w; this.V.setWorld(w); this.ui.accent(w); } } } else if (e.t === 'bossin') { this.api.music('boss'); this.say(this.V.face(e.k, 1), BOSSES[e.k].n, BOSSES[e.k].d, 1); } else if (e.t === 'bossdead') { this.api.music('ball'); this.api.slow(.25, 700); } else if (e.t === 'held') this.say(this.V.icon('again'), 'Дубль', 'Ряды остались на месте'); else if (e.t === 'chest') this.say(this.V.face('chest'), 'Сундук', 'После залпа выберешь усиление'); } S.ev.length = 0;
    if (!quiet) { this.acc += r; if (this.acc > .12) { this.acc = 0; this.ui.hud(); } if (this.queue.length && !this.ui.tp && !this.ui.page && S.phase !== 'over' && S.phase !== 'pick') this.ui.tip(...this.queue.shift()); if (S.phase === 'over') { this.ended += r; if (this.ended > 1.5 && !this.done) { this.done = 1; this.finish(); } } else this.done = 0; }
  }
  draw(g, w, h, dt) { const S = this.S; if (!S) return; const o = { ang: S.phase === 'fly' ? undefined : this.ang ?? undefined }; if (S.phase === 'aim' && this.ang !== null && !this.ui.page && !this.aimAb && (this.pc || this.ptr !== null) && !this.isDemo) o.path = S.aim(this.ang, 60); if (this.aimAb && this.tgt) o.target = this.tgt; this.V.draw(dt, o); }
  resize() { if (!this.V) return; this.api.canvas.width = this.api.canvas.height = 2; if (this.isDemo) { const p = this.size(); if (this.S && (p.C !== this.S.C || p.N !== this.S.N)) { this.S = null; this.isDemo = false; this.demo(); } } this.V.fit(); this.barH = (this.V.pc ? 1.02 : 1.3) * this.V.cell; this.ui?.layout(); }
  back() { if (this.ui.back()) return true; if (this.S && !this.isDemo && this.S.phase !== 'over') { this.ui.pause(); return true; } return false; }
  autopause() { this.ui.pause(); }
  async sound(k, v) { const m = await C.save.load('meta', {}); m[k] = v; C.save.put('meta'); if (k === 'music' && v) this.api.music(this.S?.boss.length ? 'boss' : 'ball'); }
  stop() { this.keep(); this.V.destroy(); this.cv.remove(); this.st.remove(); this.api.canvas.style.opacity = ''; }
  get debug() { const G = this; return { G, Sim, play: i => G.play(i), endless: () => G.endless(), home: () => G.ui.home(), give: l => { for (const k of l) G.S.pk[k] = (G.S.pk[k] || 0) + 1; }, upto: n => { for (let i = 0; i < n; i++) G.d.lv[i] = 3; }, all: k => { G.S.ev.length = 0; } }; }
}
export default {
  css: { '--bg': '#070a22', '--panel': '#141b46', '--panel2': '#1f2a63', '--a': '#ffc62e', '--a2': '#ffc62e' }, music: 'ball',
  async load(api) { const d = this.d = await api.load(DEF()); for (const k of ['lv', 'perm', 'fail', 'runs', 'eruns', 'told']) if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = {}; for (const k in d.perm) d.perm[k] = SHOP[k] ? Math.min(SHOP[k].max, Math.max(0, d.perm[k] | 0)) : 0;
    // первый вход: за старые уровни монеты в новую мастерскую
    if (!d.v) { d.v = 1; const o = await api.C.save.load('ball', {}), n = Object.values(o.stars || {}).reduce((a, b) => a + (+b || 0), 0); this.gift = Math.min(900, n * 8); d.coins += this.gift; api.put(); } },
  async start(api) { const G = new Game(api, this.d); try { G.init(); } catch (e) { G.cv.remove(); G.st.remove(); api.canvas.style.opacity = ''; throw e; } if (this.gift) setTimeout(() => api.toast(`За старые уровни: ${this.gift} монет в мастерскую`), 900); return G; },
};
