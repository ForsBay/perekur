// «Бунт на складе»: связывает симуляцию, отрисовку, ввод и экраны
import * as C from '../lib/core.js';
import { DEF, BOSSES, FOES, BOSS0, SCRAP, EVENTS, HEROES, MAPS, WEAPONS, NODES, W, RUN } from './content.js';
import { newRun, step, snap, resume, offers, choose, banCard, deal, throwBall, take } from './logic.js';
import { mkBot, think, pick as botPick } from './bot.js';
import { addPiece, spawn, comOf } from './sim.js';
import { spawnBoss } from './bosses.js';
import { View } from './render.js';
import { UI } from './ui.js';
import { Flick } from './gesture.js';
import * as M from './meta.js';
const { clamp, TAU } = C;

export default {
  id: 'swarm', music: 'swarm', css: { '--a': '#ffd22e', '--a2': '#ff8a1f', '--bg': '#07262b', '--panel': '#0f3b42', '--panel2': '#17525b', '--dim': '#9cc7cb' },
  async start(api) {
    const names = ['hero', 'foes', 'foes2', 'boss', 'stuff', 'ui', 'big'], [D, ...as] = await Promise.all([api.load(DEF), ...names.map(n => api.atlas(n))]), at = Object.fromEntries(names.map((n, i) => [n, as[i]])); const V = new View(api, at); await V.floor(D.map);
    let S = null, mode = 'home', acc = 0, base = {}, bot = null, wait = null, saveT = 0, endT = 0, demo = null, demoB = null, spd = 1, th = null, hintT = 0, quiet = false, calm = 0, meetT = -9; const keys = new Set(), stick = { on: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, mx: 0, my: 0 }, flick = new Flick();
    const ui = new UI(api, at, D, { start: o => start(o), resume: () => cont(), throw: () => doThrow(), pause: () => pause(), quit: () => quit() });
    const home = () => { mode = 'home'; S = null; ui.home(); api.music('swarm'); api.intensity(.25); newDemo(); };
    const newDemo = () => { demo = newRun({ seed: 1 + Math.random() * 9999 | 0, hero: D.hero, map: D.map, tree: { hp: 5, start: 3 }, weapons: ['nail'] }); demo.bare = true; demo.w.length = 0; demoB = mkBot(1, { throws: false }); demo.p.x += 1; V.reset(demo); quiet = true; };
    function go(run) { S = run; mode = 'run'; acc = 0; calm = 0; meetT = -9; base = {}; wait = null; endT = 0; saveT = 0; th = null; quiet = false; stick.on = false; V.reset(S); V.floor(S.map.id); ui.mountHud(S); api.music('swarm'); api.intensity(.4); }
    function start(o = {}) { D.run = null; const first = D.c.runs === 0; go(newRun({ seed: (Date.now() ^ Math.random() * 1e9) >>> 0, hero: D.hero, map: D.map, threat: o.day ? Math.min(D.threat, 3) : D.threat, tree: D.tree, star: M.starOf(D.hs[D.hero] || 0), weapons: D.weapons, day: o.day, first, ...o })); S.wantMove = first && !bot; api.put(); }
    function cont() { try { go(resume(D.run, { tree: D.tree, star: M.starOf(D.hs[D.run.hero] || 0), weapons: D.weapons })); const st = S.st; base = { kills: st.kills, throws: st.throws, bosses: st.bosses.length, jobs: st.jobs, hose: st.hose, thief: st.thief, gold: st.gold, shelves: st.ballSh || 0, wins: S.win ? 1 : 0, switches: st.switches, weak: st.weak, time: Math.round(S.t) }; ui.banner('Продолжаем', '', 1200); } catch (e) { console.error(e); D.run = null; start(); } }
    const store = () => { if (S && !S.over && mode === 'run') { D.run = snap(S); api.put(); } };
    function quit() { store(); api.pause(false); home(); }
    function pause() { if (mode !== 'run' || wait || S.over) return; wait = 'pause'; store(); ui.pause(S, () => { wait = null; }); }
    function over() { mode = 'over'; const R = M.finish(D, S, base), q = [...(S.qs || []), ...M.checkQuests(D)]; api.put(); api.intensity(.2); ui.hud?.remove(); ui.hud = null; ui.result(S, R, q); }
    const doThrow = (x, y) => { if (mode !== 'run' || wait) return; if (x == null) { const p = S.p; let a = p.a; if (stick.mx || stick.my) a = Math.atan2(stick.my, stick.mx); else { let b = null, bv = 0; for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; let v = 0; for (let j = 0; j < S.E.n; j++) { const e = S.E.act[j], dx = S.E.x[e] - p.x, dy = S.E.y[e] - p.y, d = Math.hypot(dx, dy); if (d < 340 && Math.abs(C.angDiff(q, Math.atan2(dy, dx))) < .25) v += S.E.big[e] ? 9 : 1; } if (v > bv) { bv = v; b = q; } } if (b != null) a = b; } x = Math.cos(a); y = Math.sin(a); } th = { x, y }; };
    /* карточки, ящик, чемодан, эволюция: игра стоит, пока экран открыт */
    function screens() {
      if (wait || S.over || S.balls.some(b => !b.dead && !b.free) || S.t < calm) return; if (V.q?.length) { const e = V.q.shift(); if (e.t === 'evo') { wait = 'evo'; ui.evo(e.id, () => { ui.close(); wait = null; }); return; } wait = 'case'; ui.case(S, e.got.filter(c => c.k !== 'evo').length ? e.got : e.got, () => { ui.close(); wait = null; }); return; }
      if (S.deals) { wait = 'deal'; ui.deals(S, id => { deal(S, id); ui.close(); wait = null; }); return; }
      if (S.pend > 0) { wait = 'cards'; let l = offers(S); if (!l.length) { S.pend = 0; wait = null; return; } ui.cards(S, l, { list: () => l, reroll: () => { if (S.reroll > 0) { S.reroll--; l = offers(S); } }, ban: c => { if (!banCard(S, c)) return false; l = offers(S); return true; }, pick: c => { S.ev.length = 0; choose(S, c); ui.close(); wait = null; const e = S.ev.find(e => e.t === 'evo'); if (e) (V.q ||= []).push(e); C.sfx('build', { pitch: 1.3 }); V.ringPulse(S, '#bff8ff', 120); V.setFace('happy', 1); } }); }
    }
    function hints(e) {
      const H = D.hint, once = (k, s, ms) => { if (!H[k]) { H[k] = 1; ui.tip(s, ms); api.put(); } }; if (e.t === 'stick' && S.ring.n === 5) once('stick', 'Лом липнет и защищает тебя'); if (S.ring.n >= 26 && S.first !== false) once('throw', api.w > 900 ? 'Пробел бросает ком' : 'Резко махни пальцем: бросок', 5200); if (e.t === 'burst' && !e.free) once('burst', 'Собирай осколки, кидай снова'); if (e.t === 'loose') once('loose', 'Старый ком хуже держит удар', 4600); if (e.t === 'bossdie') once('plan', 'Чертёж эволюций теперь у тебя', 4600); if (e.t === 'job') once('job' + e.k, e.k === 'haul' ? 'Отвези поддон к воротам' : e.k === 'collect' ? 'Собери нужный лом' : 'Свали стеллажи комом'); if (e.t === 'horn') once('fork', 'Уйди с полосы погрузчика'); if (e.t === 'boxdrop') once('box', 'Чёрный ящик: сделка с риском'); if (e.t === 'hunter') once('hunter', 'Охотник идёт на большой ком'); if (e.t === 'latch' && S.latch) once('latch', 'Бросок стряхнёт клещи');
    }
    function react() {
      for (const e of S.ev) { hints(e); if (e.t === 'burst' && !e.free) calm = S.t + .28 + Math.min(.3, e.n * .004); if (e.t === 'boss') { const b = BOSSES[e.n]; ui.noteOff(); ui.banner(b.name, b.say, 3000); api.music('boss'); api.slow(.45, 900); } else if (e.t === 'bossdie') { if (!S.bo.length) api.music('swarm'); } else if (e.t === 'burst' && !e.free && e.k >= 8) ui.combo(e.k, e.com); else if (e.t === 'case') (V.q ||= []).push(e); else if (e.t === 'win') { ui.banner('Смена выстояна', 'Дальше только рекорд', 3200); C.sfx('win'); M.flush(D, S, base); } else if (e.t === 'new' && e.k < BOSS0 && e.k !== 0 && FOES[e.k].id !== 'gold' && !FOES[e.k].sub && !D.hint['m' + e.k] && !S.bo.length && S.t - meetT > 5) { meetT = S.t; D.hint['m' + e.k] = 1; ui.meet(e.k); } else if (e.t === 'siren') { ui.note(at.ui.url('siren'), 'Тревога', 'Идут с одной стороны'); C.sfx('warn'); } else if (e.t === 'gold') ui.note(ui.foeUrl(FOES.findIndex(f => f.id === 'gold')), 'Золотой вор', 'Догони, пока не удрал', 1); else if (e.t === 'jobok') ui.note(at.ui.url('clip'), 'Накладная закрыта', 'Чемодан твой', 1); else if (e.t === 'jobno') ui.tip('Накладная сгорела', 1800); else if (e.t === 'dead') endT = 1.7; }
      if (S.tick % 90 === 0) { M.flush(D, S, base); const q = M.checkQuests(D); if (q.length) { (S.qs ||= []).push(...q); for (const x of q) { ui.quest(x); C.sfx('coin'); } api.put(); } }
    }
    const stamp = () => globalThis.event?.timeStamp || performance.now();                      // время самого касания: просадка кадра не съест взмах
    const DT = 1 / 60, MOVE = api.w > 900 ? 'Веди мышью или WASD' : 'Веди пальцем'; let slowSim = 0;
    const inst = {
      update(dt, real) {
        if (mode === 'home') { if (demo) { acc = Math.min(.05, acc + dt); while (acc >= DT) { acc -= DT; if (demo.pend) { demo.pend = 0; } demo.p.hp = demo.m.hp; demo.deals = null; step(demo, DT, think(demo, demoB, DT)); const s = C.audio.sfx; C.audio.sfx = false; V.events(demo); C.audio.sfx = s; api.shakeV = 0; api.stop = 0; api.slowT = 0; api.flashA = 0; } V.update(demo, dt); if (demo.t > 200) newDemo(); } return; }
        if (!S) return; if (mode === 'over') { V.update(S, dt); return; }
        if (!wait) screens(); if (wait) { if (bot) botWait(); return; }
        acc = Math.min(.1, acc + dt * spd); const view = V.view(); while (acc >= DT) {
          acc -= DT; let I; if (bot) { I = think(S, bot, DT); I.view = view; } else { let mx = stick.mx, my = stick.my; const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0); if (kx || ky) { const l = Math.hypot(kx, ky); mx = kx / l; my = ky / l; stick.kx = mx; stick.ky = my; } I = { mx, my, th, view }; th = null; }
          const t0 = performance.now(); step(S, DT, I); const q = performance.now() - t0; inst.simMs = Math.max(inst.simMs * .995, q); inst.simAvg = inst.simAvg * .99 + q * .01; V.events(S); react(); if (S.over || api.stop > 0) break;
        }
        V.update(S, dt); ui.tick(S); if (S.wantMove) { if (stick.mx || stick.my || keys.size || S.lvl > 1 || S.t > 12) { S.wantMove = false; if (ui.tipK === MOVE) ui.tip(''); } else if (S.t > .5 && !ui.tipK) ui.tip(MOVE, 9000); } api.intensity(clamp(.35 + S.E.n / 260 + (S.bo.length ? .3 : 0))); if ((saveT += dt) > 10) { saveT = 0; store(); } if (S.over && (endT -= dt) <= 0) over();
      },
      draw(g, w, h) { const s = S || demo; if (!s) return; if (w !== V.w || h !== V.h) V.resize(w, h); V.Z = V.Z || V.base; V.draw(g, s); if (stick.on && !wait) { g.globalAlpha = .34; g.strokeStyle = '#d8faff'; g.lineWidth = 3; g.beginPath(); g.arc(stick.ox, stick.oy, 52, 0, TAU); g.stroke(); g.globalAlpha = .55; g.fillStyle = '#d8faff'; g.beginPath(); g.arc(stick.ox + stick.mx * 46, stick.oy + stick.my * 46, 21, 0, TAU); g.fill(); g.globalAlpha = 1; } },
      resize(w, h) { V.resize(w, h); },
      down(p) { if (mode !== 'run' || wait) return; if (stick.on && p.id !== stick.id) { doThrow(); return; } stick.on = true; stick.id = p.id; stick.ox = p.x; stick.oy = p.y; stick.mx = stick.my = 0; flick.down(p.x, p.y, stamp()); if (p.type === 'mouse') stick.mouse = 1; },
      move(p) { if (p.id !== stick.id || !stick.on) return; flick.move(p.x, p.y, stamp()); let dx = p.x - stick.ox, dy = p.y - stick.oy, d = Math.hypot(dx, dy); const R = 52; if (d > R) { stick.ox += dx / d * (d - R); stick.oy += dy / d * (d - R); dx = p.x - stick.ox; dy = p.y - stick.oy; d = R; } if (d < 7) { stick.mx = stick.my = 0; return; } const k = Math.min(1, (d - 7) / 26); stick.mx = dx / d * k; stick.my = dy / d * k; },
      up(p, c) { if (p.id !== stick.id) return; stick.on = false; stick.id = -1; const q = c ? null : flick.up(p.x, p.y, stamp()); stick.mx = stick.my = 0; if (q) doThrow(q[0], q[1] / .788); },
      key(code, dn) { if (dn) keys.add(code); else keys.delete(code); if (!dn) return; if (wait && ui.over) { const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(code); if (i >= 0) ui.keys?.(i); else if (code === 'Enter' || code === 'Space') { if (wait === 'evo' || wait === 'case') ui.keys?.(0); } return; } if (code === 'Space' && mode === 'run') { const l = [...keys].some(k => /Key[WASD]|Arrow/.test(k)); if (l) doThrow(stick.kx || 1, stick.ky || 0); else doThrow(); } if (code === 'KeyP') pause(); },
      back() { if (mode === 'run') { if (wait === 'pause') { ui.close(); wait = null; } else if (!wait) pause(); return true; } if (mode === 'over') { ui.close(); home(); return true; } if (mode === 'home' && ui.back && api.ui.querySelector('.swarm-scr')) { ui.home(); return true; } return false; },
      autopause() { store(); if (mode === 'run' && !wait) pause(); }, onpause(v) { if (v) store(); }, stop() { store(); ui.stop(); },
      simMs: 0, simAvg: 0, get S() { return S || demo; }, get D() { return D; }, V, ui,
      debug: { start, home, over: () => over(), bot(sk = 1, o = {}) { bot = sk == null ? null : mkBot(sk, o); }, coins(n) { D.coin += n; }, unlock() { D.heroes = HEROES.map(h => h.id); D.maps = MAPS.map(m => m.id); D.weapons = WEAPONS.map(w => w.id); D.tmax = 10; }, max() { for (const n of NODES) D.tree[n.id] = n.n; }, time(m) { S.t = m * 60; S.showI = 99; S.evI = 99; while (S.bossN < 3 && RUN.bossAt[S.bossN] <= m) S.bossN++; }, boss(n) { S.k.boss = RUN.bossHp[Math.min(2, S.bossN)] || 3; spawnBoss(S, n); }, ring(n, ty) { for (let i = 0; i < n; i++) addPiece(S, ty ?? (Math.random() * 9 | 0), 1.5, S.p.x + (Math.random() - .5) * 120, S.p.y + (Math.random() - .5) * 120); }, foes(id, n, r = 200) { const k = FOES.findIndex(f => f.id === id); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = r * (.6 + Math.random() * .8); spawn(S, k, S.p.x + Math.cos(a) * d, S.p.y + Math.sin(a) * d); } }, take: c => { take(S, c); S.ev.length = 0; }, throw: (x, y) => doThrow(x, y), god() { S.m.hp = 1e6; S.p.hp = 1e6; }, get wait() { return wait; }, skip() { ui.close(); wait = null; S.pend = 0; } },
    };
    function botWait() { if (wait === 'cards') { const l = offers(S); if (l.length) { S.ev.length = 0; choose(S, botPick ? botPick(S, bot, l) || l[0] : l[0]); } else S.pend = 0; } else if (wait === 'deal') deal(S, ''); else if (wait === 'pause') return; ui.close(); wait = null; if (V.q) V.q.length = 0; }
    home(); return inst;
  },
};
