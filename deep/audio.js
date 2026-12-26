// Свой звук «Глубины»: бур, лебёдка, сердце, стерео-эхо. Отдельный контекст, чтобы звук ехал по сторонам
import { audio, clamp } from '../lib/core.js';
let ac, out, nz, dr = {}, last = {}, dead = false, rec = false;
export function wake() { if (dead) return; if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); build(); } catch { dead = true; } } if (ac?.state === 'suspended' && !document.hidden) ac.resume(); }
export function hush(v) { if (!ac) return; v ? ac.suspend() : ac.resume(); }
export function quit() { ac?.close(); ac = null; dr = {}; pans = []; BUF.clear(); }
function build() {
  out = ac.createDynamicsCompressor(); const m = ac.createGain(); m.gain.value = .72; out.connect(m); m.connect(ac.destination);
  nz = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nz.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = b * .94 + w * .06; d[i] = w * .55 + b * 2.2; }
  pans = [-1, -.5, 0, .5, 1].map(x => { const p = ac.createStereoPanner(); p.pan.value = x; p.connect(out); return p; });
  const loop = (type, f, q) => { const s = ac.createBufferSource(), k = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = nz; s.loop = true; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k); k.connect(g); g.connect(out); s.start(); return { s, k, g }; }, tone = (type, f, lp) => { const o = ac.createOscillator(), k = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o.frequency.value = f; k.type = 'lowpass'; k.frequency.value = lp; g.gain.value = 0; o.connect(k); k.connect(g); g.connect(out); o.start(); return { o, k, g }; };
  dr = { grit: loop('bandpass', 700, .9), low: loop('lowpass', 180, .5), wind: loop('bandpass', 900, .6), mot: tone('sawtooth', 62, 420), win: tone('sawtooth', 90, 900), hum: tone('triangle', 55, 300) };
}
let tk = 0; const set = (p, v, t = .06) => { if (!Number.isFinite(v) || Math.abs(v - (p.lv ?? 1e9)) <= Math.abs(v) * .02) return; p.lv = v; p.setTargetAtTime(v, ac.currentTime, t); };
// раз в кадр: звук двигателя, породы, рывка
export function tick(R, dt, on) {
  if (!ac || ac.state !== 'running' || (tk += dt) < .066) return; tk = 0; const k = on && audio.sfx ? 1 : 0, J = R?.mode === 'jerk' ? R.J : null, dig = R && !J && R.mode === 'dig' ? R.dig : 0, v = R ? Math.hypot(R.vx, R.vy) : 0, b = R?.boost ? 1 : 0;
  set(dr.grit.g.gain, k * dig * (.10 + b * .05)); set(dr.grit.k.frequency, 480 + v * 170 + b * 320 + Math.random() * 160); set(dr.low.g.gain, k * dig * .34); set(dr.mot.g.gain, k * (R && !J && R.mode === 'dig' ? .028 + dig * .035 + b * .03 : 0)); set(dr.mot.o.frequency, 48 + v * 5 + dig * 16 + b * 34); set(dr.mot.k.frequency, 300 + b * 500 + dig * 200);
  set(dr.win.g.gain, k * (J ? J.ph === 'tense' ? .05 + J.pull * .05 : .035 + clamp(J.v / 27) * .035 : 0)); set(dr.win.o.frequency, J ? J.ph === 'tense' ? 60 + J.pull * 150 : 80 + J.v * 11 : 60, .08); set(dr.win.k.frequency, J ? 500 + J.v * 70 : 400); set(dr.wind.g.gain, k * (J && J.ph === 'fly' ? clamp(J.v / 27) ** 1.5 * .30 : 0)); set(dr.wind.k.frequency, 500 + (J ? J.v * 60 : 0));
}
const pan = x => { if (rec) return out; const p = ac.createStereoPanner(); p.pan.value = clamp(x, -1, 1); p.connect(out); return p; };
const hz = n => 196 * 2 ** (n / 12);
// щипок ноты: эхо и руда звучат одинаково, поэтому руду можно узнавать на слух
export function note(n, { x = 0, t = 0, g = .16, len = .9, far = 0, type = 'triangle' } = {}) {
  if (!rec && (!ac || !audio.sfx || ac.state !== 'running')) return; const T = ac.currentTime + t, o = ac.createOscillator(), o2 = ac.createOscillator(), e = ac.createGain(), f = ac.createBiquadFilter(); o.type = type; o2.type = 'sine'; o.frequency.value = hz(n); o2.frequency.value = hz(n) * 2.005; f.type = 'lowpass'; f.frequency.value = 4200 * (1 - far * .8); e.gain.setValueAtTime(.0001, T); e.gain.exponentialRampToValueAtTime(g, T + .008); e.gain.exponentialRampToValueAtTime(.0001, T + len); const h = ac.createGain(); h.gain.value = .35; o.connect(e); o2.connect(h); h.connect(e); e.connect(f); f.connect(pan(x)); o.start(T); o2.start(T); o.stop(T + len + .05); o2.stop(T + len + .05);
}
function thud(f0, f1, len, g, x = 0, t = 0) { const T = ac.currentTime + t, o = ac.createOscillator(), e = ac.createGain(); o.frequency.setValueAtTime(f0, T); o.frequency.exponentialRampToValueAtTime(f1, T + len); e.gain.setValueAtTime(g, T); e.gain.exponentialRampToValueAtTime(.0001, T + len); o.connect(e); e.connect(pan(x)); o.start(T); o.stop(T + len + .02); }
function rip(f, q, len, g, x = 0, t = 0, f1 = f) { const T = ac.currentTime + t, s = ac.createBufferSource(), k = ac.createBiquadFilter(), e = ac.createGain(); s.buffer = nz; k.type = 'bandpass'; k.frequency.setValueAtTime(f, T); k.frequency.exponentialRampToValueAtTime(f1, T + len); k.Q.value = q; e.gain.setValueAtTime(g, T); e.gain.exponentialRampToValueAtTime(.0001, T + len); s.connect(k); k.connect(e); e.connect(pan(x)); s.start(T, Math.random()); s.stop(T + len + .02); }
// Каждый звук собирается из 6–12 узлов. Частые звуки записываем один раз в буфер, потом играем двумя узлами. На боевом экране было под 400 новых узлов в секунду
const BUF = new Map(), BAKE = { crunch: .12, stone: .26, near: .2, rivet: .09, harp: .26, sawgo: .34, saw: .13, rico: .18, arc: .15, gong: 1.45, flame: .24, fwoosh: .44, squish: .14, creak: .2, coin: .2, bag: .5, fly: .38, whip: .24 };
let pans = [], starts = 0, tm = 0;
function bake(key, n, o, len) {
  BUF.set(key, null); const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!O) return; let c; try { c = new O(1, Math.ceil(ac.sampleRate * len), ac.sampleRate); } catch { return; }
  const a0 = ac, o0 = out; ac = c; out = c.destination; rec = true; try { synth(n, o, 1); } finally { ac = a0; out = o0; rec = false; }
  const done = b => BUF.set(key, b), r = c.startRendering(); r?.then ? r.then(done, () => {}) : c.oncomplete = e => done(e.renderedBuffer);
}
export function play(n, o = {}) {
  if (!ac || !audio.sfx || ac.state !== 'running') return; const w = performance.now(); if (w - (last[n] || 0) < (o.gap ?? 40)) return; last[n] = w; const x = clamp(o.x || 0, -1, 1), len = BAKE[n]; let p = (o.p || 1) * (1 + (Math.random() - .5) * .14); if (!len) return synth(n, o, p);
  if (w - tm > 100) { tm = w; starts = 0; } if (starts++ > 4 && o.gap !== 0) return;         // в общей свалке больше пяти звуков за 0,1 с на слух не различить
  let key = n, q = { g: 1 }, g = o.g || 1; if (n === 'fly') { key += q.n = o.n > 20 ? 21 : Math.min(20, o.n & ~1); p = 1; } else if (n === 'bag') { key += q.n = (o.n || 0) % 3; q.flat = 1; p = 2 ** (Math.min(12, (o.n || 0) * 1.5) / 12); } else if (n === 'gong') { if (p < .85) { key += 'l'; q.low = 1; } p = 1; } else if (n === 'coin') p = 2 ** (Math.random() / 6); else if (n === 'rico') p = 2 ** (Math.random() * 7 / 12);
  if (!BUF.has(key)) bake(key, n, q, len); const b = BUF.get(key); if (!b) return synth(n, o, p);
  const s = ac.createBufferSource(); s.buffer = b; s.playbackRate.value = p; const bus = pans[Math.round(x * 2) + 2]; if (g === 1) s.connect(bus); else { const e = ac.createGain(); e.gain.value = g; s.connect(e); e.connect(bus); } s.start();
}
function synth(n, o, p) {
  const x = o.x || 0;
  switch (n) {
    case 'crunch': rip(1500 * p, .8, .09, .34, x, 0, 500); thud(150 * p, 60, .09, .30, x); break;
    case 'stone': rip(700 * p, .7, .22, .5, x, 0, 200); thud(110, 40, .2, .5, x); break;
    case 'heart': thud(62, 34, .28, .9 * (o.g || 1)); thud(54, 30, .30, .6 * (o.g || 1), 0, .22); break;
    case 'tick': thud(74, 46, .12, .34 * (o.g || 1)); break;
    case 'ping': note(o.n || 24, { g: .10, len: 1.6, type: 'sine' }); rip(3000, 6, .5, .05); break;
    case 'twang': for (let i = 0; i < 3; i++) note((o.n ?? -5) + i * 12, { g: .12 / (i + 1), len: .7, type: 'sawtooth', x }); break;
    case 'whip': rip(600, 1.2, .20, .5, x, 0, 3600); break;
    case 'go': thud(180, 40, .4, .8); rip(400, .7, .6, .5, 0, 0, 2600); break;
    case 'rumble': rip(120, .6, 1.1, .8, x, 0, 60); break;
    case 'fly': note([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, o.n >> 1)] + 12 + (o.n > 20 ? 5 : 0), { g: .085, len: .34, type: 'sine', x }); break;
    case 'near': rip(2200, 2, .16, .22, x, 0, 700); break;
    // «Охота»
    case 'rivet': { const g = o.g || 1; rip(2600 * p, 1.1, .05, .26 * g, x, 0, 900); thud(240 * p, 90, .05, .20 * g, x); break; }
    case 'harp': thud(210, 50, .16, .5, x); rip(900, 1, .22, .4, x, 0, 3200); break;
    case 'sawgo': rip(3200, 5, .3, .16, x, 0, 4600); break; case 'saw': rip(4200 * p, 4, .09, .30, x, 0, 2600); break;
    case 'rico': note(26 + (rec ? 0 : Math.random() * 7), { g: .03, len: .14, type: 'sine', x }); break;
    case 'arc': rip(5200 * p, 1.5, .11, .34, x, 0, 1700); note(30 * p, { g: .03, len: .1, type: 'square', x }); break;
    case 'gong': for (const [n, g] of [[-9, .13], [-2, .06], [5.3, .04]]) note(n + (o.low || p < .85 ? -7 : 0), { g, len: o.low || p < .85 ? 1.4 : .5, type: 'sine', x }); thud(120, 50, .16, .3, x); break;
    case 'flame': rip(420 * p, .6, .2, .22, x, 0, 260); break; case 'fwoosh': rip(260 * p, .5, .4, .7, x, 0, 1300); thud(90, 40, .3, .5, x); break;
    case 'squish': rip(520 * p, 2.4, .10, .5, x, 0, 1500); thud(230 * p, 80, .10, .30, x); break;
    case 'creak': { const g = o.g || 1; for (let i = 0; i < 3; i++) note(-14 + i * 1.7 + p * 6, { g: .05 * g, len: .07, t: i * .045, type: 'sawtooth', x }); rip(1100 * p, 7, .12, .30 * g, x, 0, 700); break; }
    case 'coin': note(31 + (rec ? 0 : Math.random() * 2), { g: .035, len: .16, type: 'sine', x }); break;
    case 'bag': for (let i = 0; i < 3; i++) note([12, 16, 19, 24, 28][Math.min(4, i + (o.n || 0) % 3)] + (o.flat ? 0 : Math.min(12, (o.n || 0) * 1.5)), { g: .075, len: .35, t: i * .05, type: 'triangle', x }); break;
  }
}
