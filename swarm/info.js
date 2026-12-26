// Что показать словами: прибавки числом «было → станет» и путь эволюции. Числа берутся из тех же функций, что и бой
import { WEAPONS, ITEMS, WMAX, IMAX, RUN } from './content.js';
import { stat } from './weapons.js';
import { plan } from './logic.js';
const num = v => { const q = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v); return String(q).replace('.', ','); }, pct = v => Math.round(v * 100) + '%';
export const WT = id => WEAPONS.find(w => w.id === id), IT = id => ITEMS.find(i => i.id === id);
const CNT = { nail: 'Гвоздей в очереди', grinder: 'Дисков', weld: 'Врагов в цепочке', hammer: 'Волн', drill: 'Свёрл', mag: 'Рук', torch: 'Струй', turret: 'Турелей', chain: 'Гирь', tape: 'Ударов лентой', foam: 'Луж пены', glue: 'Мин за раз', press: 'Плит', drone: 'Бомб в ряд' }, LONG = { torch: 2.3, turret: 8.5, foam: 3.5 };
const st = (S, id, lv, evo) => stat(S, { i: WEAPONS.findIndex(w => w.id === id), id, lv, evo });
/* [подпись, было, станет]; было пусто у нового */
export function gainW(S, id, a, b) {
  const x = a ? st(S, id, a, false) : null, y = st(S, id, b, false), o = [], add = (n, k, f = num) => { const v = f(y[k]); if (!x) o.push([n, '', v]); else if (f(x[k]) !== v || Math.abs(x[k] - y[k]) > 1e-6) o.push([n, f(x[k]), v]); }, dm = v => num(v * S.m.dmg);
  add('Урон', 'd', dm); if (x ? x.n !== y.n : y.n > 1) add(CNT[id], 'n'); if (x && x.cd !== y.cd) add('Перезарядка, с', 'cd', v => String(Math.round(v * 100) / 100).replace('.', ',')); if (x && x.a !== y.a) add('Размер', 'a', pct); if (LONG[id] && x && x.u !== y.u) add('Работает, с', 'u', v => num(v * LONG[id])); if (x && x.p !== y.p) add('Пробивает врагов', 'p'); return o;
}
const IL = { dmg: ['Урон оружия', 1], cd: ['Оружие чаще', 1], area: ['Размер ударов', 1], dur: ['Огонь, пена, турели дольше', 1], spd: ['Скорость робота', 1], hp: ['Прочность', 0], arm: ['Удар слабее на', 0, 1], reg: ['Починка в секунду', 0], rhp: ['Крепость лома', 1], rdmg: ['Урон лома', 1], cap: ['Место в коме', 0], slow: ['Торможение', 1], twin: ['Сила второго кома', 1, 1], back: ['Лома вернётся', 1], pick: ['Лом липнет дальше', 1] };
export function gainI(id, a, b) { const T = IT(id), o = [], sum = l => (T.amt || []).slice(0, l).reduce((q, v) => q + v, 0); for (const k in T.v) { const [n, p, bare] = IL[k], f = l => (T.v[k] < 0 ? '−' : bare ? '' : '+') + (p ? pct(Math.abs(T.v[k] * l)) : num2(Math.abs(T.v[k] * l))); o.push([n, a ? f(a) : '', f(b)]); } if (T.amt && sum(a) !== sum(b)) o.push(['Снарядов', a ? '+' + sum(a) : '', '+' + sum(b)]); return o; }
const num2 = v => String(Math.round(v * 100) / 100).replace('.', ',');
export const pairs = id => WEAPONS.filter(w => w.need === id);
/* три условия эволюции: [готово, текст] */
export function path(S, w) { const T = WT(w.id), I = IT(T.need), l = S.it[T.need] || 0, m = Math.floor(RUN.evoT / 60) + ':' + String(RUN.evoT % 60).padStart(2, '0'); return [[w.lv >= WMAX, `${T.name}: уровень ${w.lv} из ${WMAX}`], [l >= RUN.evoI, l ? `${I.name}: уровень ${l}, нужен ${RUN.evoI}` : `Предмет «${I.name}» уровня ${RUN.evoI}. Его пока нет`], [plan(S), plan(S) ? 'Чертёж эволюций у тебя' : `Чертёж: победи босса или продержись до ${m}`]]; }
