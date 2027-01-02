// Оболочка: меню игр, цикл кадров, ввод, Telegram. Игра — модуль с default {id, music, load(api), start(api)}
import * as C from './core.js';
const { TG, h, clamp, Fx, Atlas, save, audio, haptic } = C;
const $ = s => document.querySelector(s), cv = $('#cv'), ui = $('#ui'), menu = $('#menu'), boot = $('#boot'), Q = new URLSearchParams(location.search);
const GAMES = [
  { id: 'stick', title: 'Стикария', sub: 'Веди армию, вселяйся в любого и рубись сам', c1: '#8a2f1d', c2: '#3a0f12f2' },
  { id: 'rico', title: 'Рикошет', sub: 'Длинные уровни, боссы и усиления', c1: '#3d1d9c', c2: '#170a4ff2' },
  { id: 'swarm', title: 'Бунт на складе', sub: 'Один робот против взбесившихся железок', c1: '#0d6b6b', c2: '#062b33f2' },
  { id: 'deep', title: 'Глубина', sub: 'Копай, продавай, копай глубже', c1: '#7a3f12', c2: '#2a1108f2' },
];
let cur = null, api = null, raf = 0, prev = 0, meta;

/* Большой монитор. Игры свёрстаны под окно около 1600x960; на экране крупнее весь интерфейс увеличивается в Z раз, а холст остаётся в точках экрана.
   Игры видят «логические» размеры: innerWidth, clientX и getBoundingClientRect здесь поделены на Z, поэтому внутри игр ничего знать о масштабе не нужно */
const PC = !!globalThis.matchMedia?.('(pointer:fine)').matches && !['ios', 'android', 'android_x'].includes(TG?.platform), own = (o, k) => { let p = o; while (p && !Object.getOwnPropertyDescriptor(p, k)) p = Object.getPrototypeOf(p); return Object.getOwnPropertyDescriptor(p, k); };
let Z = 1, RK = 1; const rawW = own(window, 'innerWidth'), rawH = own(window, 'innerHeight'), realW = () => rawW.get.call(window), realH = () => rawH.get.call(window);
if (PC) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => realW() / Z }); Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => realH() / Z });
  for (const k of ['clientX', 'clientY', 'x', 'y']) { const d = own(MouseEvent.prototype, k); Object.defineProperty(MouseEvent.prototype, k, { configurable: true, get() { return d.get.call(this) / Z; } }); }
  const R = Element.prototype.getBoundingClientRect, F = Document.prototype.elementFromPoint; Element.prototype.getBoundingClientRect = function () { const r = R.call(this); return Z === 1 ? r : new DOMRect(r.x / RK, r.y / RK, r.width / RK, r.height / RK); };
  Document.prototype.elementFromPoint = function (x, y) { return F.call(this, x * Z, y * Z); }; globalThis.__rect = R;
}
function zoom() {
  if (!PC) return; const w = realW(), H = realH(); Z = clamp(Math.min(w / 1600, H / 960), 1, 3); if (Z < 1.06) Z = 1; for (const e of [ui, menu, $('#toasts')]) e.style.zoom = Z === 1 ? '' : Z;
  RK = Z; if (Z > 1) { const q = __rect.call(ui).width; RK = q > w * .5 + w / Z * .5 ? Z : 1; }   // старые движки отдают размеры уже без учёта zoom
}
function insets() { const a = TG?.safeAreaInset || {}, b = TG?.contentSafeAreaInset || {}, s = document.documentElement.style; const v = { t: (a.top || 0) + (b.top || 0), b: (a.bottom || 0) + (b.bottom || 0), l: (a.left || 0) + (b.left || 0), r: (a.right || 0) + (b.right || 0) }; for (const k in v) { v[k] /= Z; s.setProperty('--s' + k, v[k] + 'px'); } s.setProperty('--z', Z); return { top: v.t, bottom: v.b, left: v.l, right: v.r }; }

function makeApi(id) {
  const g = cv.getContext('2d', { alpha: false }), a = {
    id, g, canvas: cv, ui, w: 0, h: 0, dpr: 1, safe: insets(), time: 0, quality: 1, level: 0, timeScale: 1, paused: false, C, sfx: C.sfx, haptic,
    test: Q.has('test'), params: Q,
    atlas: n => Atlas.load(`${id}/${n}`), fx: max => { const f = new Fx(max); fxs.push(f); f.q = a.quality; return f; },
    music: n => C.playMusic(n), intensity: k => C.musicIntensity(k),
    async load(def) { return a.data = await save.load(id, def); }, put: () => save.put(id),
    shakeV: 0, shake(v) { a.shakeV = Math.min(26, Math.max(a.shakeV, v)); }, stop: 0, hitstop(ms) { a.stop = Math.max(a.stop, ms / 1000); }, slowT: 0, slowK: 1, slow(k, ms) { a.slowK = k; a.slowT = ms / 1000; },
    flashA: 0, flashC: '#fff', flash(c = '#fff', v = .5) { a.flashC = c; a.flashA = v; },
    toast(s) { const t = h('div.toast', s); $('#toasts').append(t); setTimeout(() => t.remove(), 2500); },
    modal(...kids) { const m = h('div.modal', h('div.panel.scroll', ...kids)); ui.append(m); m.close = () => m.remove(); return m; },
    pause(v = true) { if (a.paused === v) return; a.paused = v; cur?.inst?.onpause?.(v); }, exit: () => openMenu(), open: id => openGame(id),
    // спросить да/нет
    confirm: (text, yes = 'Да', no = 'Нет') => new Promise(ok => { const m = a.modal(h('p.h3', { style: 'text-align:center;margin:4px 0 16px' }, text), h('div.grid2', h('button.btn', { onclick() { m.close(); ok(false); } }, no), h('button.btn.main', { onclick() { m.close(); ok(true); } }, yes))); }),
    settings() { const m = a.modal(h('div.col', h('h2.h2.center', 'Пауза'), ...soundButtons(), h('button.btn.wide', { onclick: () => openMenu() }, 'Ко всем играм'), h('button.btn.main.wide.big', { 'data-esc': 1, onclick() { m.close(); a.pause(false); } }, 'Играть'))); a.pause(true); return m; },
  }; const fxs = a.fxs = []; return a;
}
export function soundButtons() { const mk = (k, t) => { const b = h('button.btn.wide', { onclick() { audio[k] = !audio[k]; meta[k] = audio[k]; save.put('meta'); paint(); C.sfx('click'); } }), paint = () => { b.textContent = `${t}: ${audio[k] ? 'вкл' : 'выкл'}`; b.style.opacity = audio[k] ? 1 : .6; }; paint(); return b; }; return [mk('sfx', 'Звуки'), mk('music', 'Музыка')]; }

function resize() {
  zoom(); const w = innerWidth, H = innerHeight; if (api) api.safe = insets(); else insets();
  // потолок точек холста: телефон 4 миллиона, компьютер 8,5 (это полный 4K)
  const dpr = Math.min(devicePixelRatio || 1, !api || SHARP.has(api.id) ? 3 : 2, Math.max(1, Math.sqrt((PC ? 8.5e6 : 4.2e6) / (w * H * Z * Z)))) * Z * (api ? RES[api.level] : 1); cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr); C.setRes(dpr);
  if (api) { api.w = w; api.h = H; api.dpr = dpr; cur?.inst?.resize?.(w, H); }
}
/* Подстройка под устройство. Не успеваем — на ступень ниже: сначала чёткость и мелочь, потом второстепенные эффекты. Долго успеваем — на ступень выше */
const SHARP = new Set(['rico', 'ball', 'swarm', 'deep', 'war', 'stick']);   // полная чёткость телефона (x3); остальные игры включать, когда их кнопки в бою станут неподвижны
const QL = [1, .8, .6, .45, .35], RES = [1, .87, .75, .67, .6];
let win = [], bad = 0, good = 0, top = 0, need = 12, upAt = -1e9, cap30 = false;
function setLevel(l) { l = clamp(l, 0, QL.length - 1); if (!api || l === api.level) return; api.level = l; api.quality = QL[l]; for (const f of api.fxs) f.q = QL[l]; resize(); win = []; bad = good = 0; }
// ступень, на которой только что не успели, второй раз не пробуем; каждое снижение вдвое удлиняет ожидание перед подъёмом
function lower(n, now) { if (now - upAt < 15000) top = api.level + 1; need = Math.min(300, need * 2); setLevel(api.level + n); remember(); }
function pace(real, now) {
  if (api.test && !Q.has('perf')) return; if (real > .25) { win = []; return; } win.push(real * 1000); if (win.length < 40) return;
  const l = win.slice().sort((a, b) => a - b), avg = l.reduce((a, b) => a + b) / l.length, fast = l[4], late = l.filter(x => x > 24).length / l.length; win = [];
  if (cap30) { if (fast < 24) cap30 = false; else if (avg < 40) return; }
  // ровные 33 мс даже на последней ступени: это энергосбережение телефона, а не нагрузка. Возвращаем полную красоту
  if (fast > 28 && !cap30) { if (api.level === QL.length - 1) { if (avg < 40) { cap30 = true; top = 0; setLevel(0); remember(); } } else lower(2, now); return; }
  if (avg > 20.5 || late > .28) { good = 0; if (++bad >= 2 || avg > 27) lower(avg > 30 ? 2 : 1, now); }
  else { bad = 0; if (avg < 17.6 && late < .05) { if (++good >= need && api.level > top) { upAt = now; setLevel(api.level - 1); } } else good = 0; }
}
function remember() { (meta.perf2 ||= {})[api.id] = api.level; save.put('meta'); }
function step(dt) {                                   // один шаг логики с учётом замедлений
  const a = api; if (a.stop > 0) { a.stop -= dt; return; } let k = a.timeScale; if (a.slowT > 0) { a.slowT -= dt; k *= a.slowK; }
  a.time += dt * k; cur.inst.update?.(dt * k, dt); for (const f of a.fxs) if (!f.manual) f.update(dt * k);
}
function frame(now) {
  raf = requestAnimationFrame(frame); if (!cur?.inst) return; const real = (now - prev) / 1000; prev = now; const dt = Math.max(0, Math.min(real, 1 / 25)), a = api;
  if (!a.paused) step(dt);
  if (!cur?.inst) return; const g = a.g; g.setTransform(a.dpr, 0, 0, a.dpr, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  if (a.shakeV > .3) { g.translate((Math.random() - .5) * a.shakeV, (Math.random() - .5) * a.shakeV); if (!a.paused) a.shakeV *= Math.exp(-9 * dt); }
  g.save(); cur.inst.draw(g, a.w, a.h, a.paused ? 0 : dt); g.restore();
  if (a.flashA > .01) { g.globalAlpha = a.flashA; g.fillStyle = a.flashC; g.fillRect(-30, -30, a.w + 60, a.h + 60); g.globalAlpha = 1; a.flashA *= Math.exp(-8 * dt); }
  if (!a.paused) pace(real, now);
}

/* ввод: down/move/up(p) где p {id,x,y,sx,sy,t0}; key(e.code, нажата) */
const ptrs = new Map();
const hook = (n, f) => cv.addEventListener(n, e => { e.preventDefault(); C.unlockAudio(); f(e); }, { passive: false });
hook('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch { } const p = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), type: e.pointerType }; ptrs.set(e.pointerId, p); if (!api?.paused) cur?.inst?.down?.(p); });
hook('pointermove', e => { const p = ptrs.get(e.pointerId); if (p) { p.dx = e.clientX - p.x; p.dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (!api?.paused) cur?.inst?.move?.(p); } else if (!api?.paused) cur?.inst?.hover?.({ x: e.clientX, y: e.clientY }); });
for (const n of ['pointerup', 'pointercancel']) hook(n, e => { const p = ptrs.get(e.pointerId); ptrs.delete(e.pointerId); if (p) cur?.inst?.up?.(p, n === 'pointercancel'); });
cv.addEventListener('wheel', e => { e.preventDefault(); cur?.inst?.wheel?.(e.deltaY, e.deltaX); }, { passive: false });
for (const [n, d] of [['keydown', true], ['keyup', false]]) addEventListener(n, e => { if (e.repeat) return; C.unlockAudio(); if (d && PC && e.code === 'F11' && TG?.initData) { e.preventDefault(); full(); return; } const m = ui.querySelector('.modal'); if (d && e.code === 'Escape' && api && !m) api.settings(); else if (d && e.code === 'Escape' && m) { const l = [...ui.querySelectorAll('.modal')].pop(); (l.querySelector('[data-esc],[aria-label="Закрыть"]') || [...l.querySelectorAll('button')].find(b => /^продолжить/i.test(b.textContent.trim())))?.click(); } else cur?.inst?.key?.(e.code, d); });
addEventListener('pointerdown', () => C.unlockAudio(), true);
// иначе пробел и Enter снова нажимают последнюю кнопку
addEventListener('click', e => { if (e.detail && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); }, true);
document.addEventListener('click', e => { if (e.target.closest?.('button')) { C.sfx('click'); haptic('light'); } }, true);
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { save.flush(); C.suspendAudio(); if (cur?.inst && !api.paused && !api.test) { if (cur.inst.autopause) cur.inst.autopause(); else if (!ui.querySelector('.modal')) api.settings(); } } else C.resumeAudio(); });
addEventListener('resize', resize); addEventListener('pagehide', () => save.flush());

/* Во весь экран на компьютере: кнопка и F11. В Telegram через его собственный полный экран, в браузере обычный */
const isFull = () => !!(TG?.isFullscreen || document.fullscreenElement);
function full() {
  const web = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  try { if (TG?.initData && TG.isVersionAtLeast?.('8.0')) { if (TG.isFullscreen) TG.exitFullscreen(); else TG.requestFullscreen(); } else web()?.catch?.(() => { }); } catch { web()?.catch?.(() => { }); }
}
const fsb = h('button', { id: 'fs', title: 'Во весь экран (F11)', 'aria-label': 'Во весь экран', onclick: full }); if (PC) document.body.append(fsb);
const fsPaint = () => { fsb.classList.toggle('on', isFull()); fsb.setAttribute('aria-label', isFull() ? 'Свернуть в окно' : 'Во весь экран'); fsb.title = fsb.getAttribute('aria-label') + ' (F11)'; };
document.addEventListener('fullscreenchange', () => { fsPaint(); resize(); }); TG?.onEvent?.('fullscreenChanged', fsPaint); TG?.onEvent?.('fullscreenFailed', () => { if (PC && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => { }); });

async function openGame(id) {
  if (id === 'stick' && !gl2()) { id = 'war'; setTimeout(() => api?.toast('Этот телефон не тянет 3D, открыта старая версия'), 1500); }
  if (id === 'rico' && !gl2()) { id = 'ball'; setTimeout(() => api?.toast('Этот телефон не тянет 3D, открыта старая версия'), 1500); }
  boot.classList.remove('off'); closeGame(); menu.classList.remove('on');
  try {
    const m = (await import(`../${id}/main.js`)).default; api = makeApi(id); cur = { id, m }; document.body.dataset.g = id; win = []; bad = good = top = 0; need = 12; upAt = -1e9; cap30 = false; api.level = clamp(Q.has('q') ? +Q.get('q') : Math.max(0, (meta?.perf2?.[id] || 0) - 1), 0, 4); api.quality = QL[api.level]; resize();
    for (const [k, v] of Object.entries(m.css || {})) document.documentElement.style.setProperty(k, v);
    await document.fonts?.ready; await m.load?.(api); cur.inst = await m.start(api); cur.inst.resize?.(api.w, api.h); api.music(m.music || id); TG?.BackButton?.show(); TG?.enableClosingConfirmation?.();
    meta.last = id; save.put('meta'); prev = performance.now(); globalThis.__t = tester();
  } catch (e) { console.error(e); closeGame(); openMenu(); $('#toasts').append(h('div.toast', 'Не загрузилось. Проверь интернет и открой ещё раз.')); setTimeout(() => $('#toasts').replaceChildren(), 4000); }
  boot.classList.add('off');
}
function closeGame() { if (cur) { try { cur.inst?.stop?.(); } catch (e) { console.error(e); } save.put(cur.id); save.flush(); } cur = null; api = null; ui.replaceChildren(); delete document.body.dataset.g; document.documentElement.removeAttribute('style'); insets(); }
let has3d; const gl2 = () => { if (has3d === undefined) { const g = document.createElement('canvas').getContext('webgl2'); has3d = !!g; g?.getExtension('WEBGL_lose_context')?.loseContext(); } return has3d; };
async function openMenu() {
  closeGame(); C.playMusic('menu'); C.musicIntensity(.3); TG?.BackButton?.hide(); TG?.disableClosingConfirmation?.();
  const cards = await Promise.all(GAMES.map(async g => { const d = await save.load(g.id, {}); return h(g.soon ? 'button.g.soon' : 'button.g', { style: { '--c1': g.c1, '--c2': g.c2 }, onclick: () => { if (!g.soon) openGame(g.id); } }, h('img', { src: `${g.id}/cover.webp`, alt: '', onerror() { this.remove(); } }), h('div.in', h('div', h('b', g.title), h('span', g.sub)), h('div.best', d.menuStat || ''))); }));
  const top = h('div.top', h('h1.h1', 'Перекур'), h('div.sp'), h('button.btn.ic', { 'aria-label': 'Звук', onclick() { audio.music = audio.sfx = !audio.music; meta.sfx = meta.music = audio.music; save.put('meta'); this.style.opacity = audio.music ? 1 : .45; if (audio.music) C.playMusic('menu'); }, style: { opacity: audio.music ? 1 : .45 } }, '♪'));
  menu.replaceChildren(h('div.list.scroll', top, ...cards)); menu.classList.add('on'); boot.classList.add('off');
}

// Для проверки: __t.run(секунд) прокручивает игру быстро, без отрисовки
function tester() { return { api, get inst() { return cur?.inst; }, run(sec, dt = 1 / 60) { for (let i = 0; i < sec / dt && cur?.inst && !api.paused; i++) step(dt); return this.state?.(); }, open: openGame, menu: openMenu, level: setLevel }; }

(async () => {
  try { TG?.ready(); TG?.expand(); TG?.disableVerticalSwipes?.(); TG?.setHeaderColor?.('#14121f'); TG?.setBackgroundColor?.('#14121f'); if (TG?.isVersionAtLeast?.('8.0') && ['ios', 'android', 'android_x'].includes(TG.platform)) TG.requestFullscreen?.(); for (const e of ['safeAreaChanged', 'contentSafeAreaChanged', 'viewportChanged', 'fullscreenChanged']) TG?.onEvent?.(e, resize); TG?.BackButton?.onClick(() => { if (cur?.inst?.back?.()) return; openMenu(); }); } catch (e) { console.warn(e); }
  meta = await save.load('meta', { sfx: true, music: true, last: '' }); audio.sfx = meta.sfx; audio.music = meta.music; resize(); raf = requestAnimationFrame(frame); globalThis.__open = openGame;
  if (Q.has('bench')) { await openMenu(); (await import('./bench.js')).default(); return; }
  const g = Q.get('g'); if (g) await openGame(g); else await openMenu();
})();
