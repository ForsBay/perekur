// Числа и тексты «Стикарии 3D»
import { vec } from './gl.js';
export const F = 13, WALL = 9, STAT = 2.2, MINES = [[-9.5, 18], [9.5, 18]], GATE = 2.7, TOW = 7;
/* ---------- бойцы: hp здоровье, d урон, cd секунд на удар, r дальность, v скорость, rad толщина ---------- */
export const U = {
  miner: { n: 'Копатель', t: 'Носит золото. В защите дерётся', c: 50, tm: 3, pop: 1, hp: 70, d: 9, cd: 1.1, r: 1.5, v: 3.4, rad: .42, w: 'pick', rank: 9 },
  sword: { n: 'Мечник', t: 'Дешёвый и быстрый', c: 60, tm: 2.2, pop: 1, hp: 110, d: 17, cd: .85, r: 1.6, v: 4.1, rad: .42, w: 'sword', rank: 1, sk: 'Вихрь' },
  archer: { n: 'Лучник', t: 'Бьёт издалека, вблизи слабый', c: 95, tm: 3, pop: 1, hp: 62, d: 17, cd: 1.7, r: 23, v: 3.8, rad: .4, w: 'bow', rank: 4, sk: 'Три стрелы' },
  spear: { n: 'Копейщик', t: 'Щит держит стрелы, копьё валит конницу', c: 120, tm: 4, pop: 2, hp: 230, d: 21, cd: 1.15, r: 2.3, v: 3.1, rad: .48, w: 'spear', sh: 1, rank: 0, sk: 'Таран' },
  bomber: { n: 'Подрывник', t: 'Взрывается в толпе и сносит ворота', c: 85, tm: 3.5, pop: 1, hp: 60, d: 95, cd: .7, r: 1.7, v: 5.2, rad: .42, w: 'bomb', rank: 3, sk: 'Бросок бочки' },
  rider: { n: 'Всадник', t: 'С разгона сбивает строй', c: 190, tm: 6, pop: 3, hp: 260, d: 34, cd: 1.15, r: 2.7, v: 7.4, rad: .72, w: 'lance', ride: 1, rank: 2, sk: 'Галоп' },
  mage: { n: 'Маг', t: 'Огненный шар накрывает толпу', c: 230, tm: 7, pop: 3, hp: 105, d: 46, cd: 2.4, r: 18, v: 3, rad: .45, w: 'staff', rank: 5, sk: 'Кольцо огня' },
  giant: { n: 'Великан', t: 'Раскидывает толпу дубиной', c: 420, tm: 12, pop: 6, hp: 1250, d: 74, cd: 2.1, r: 3.6, v: 2.5, rad: 1.15, w: 'club', s: 2.5, rank: 1.5, sk: 'Удар оземь' },
};
export const KINDS = Object.keys(U), RANK = Object.fromEntries(KINDS.map(k => [k, U[k].rank]));
/* ---------- удары с неба ---------- */
export const POW = {
  rain: { n: 'Ливень стрел', t: 'Сорок стрел в круг', cd: 32, r: 5.5, d: 34, c: '#9fd0ff' },
  meteor: { n: 'Метеор', t: 'Сносит всех в круге и ломает ворота', cd: 55, r: 5, d: 230, c: '#ff8a3a' },
  bolt: { n: 'Молния', t: 'Прыгает по девяти врагам', cd: 38, r: 6, d: 120, c: '#c9a2ff' },
  aegis: { n: 'Щит богов', t: 'Свои в круге неуязвимы 6 секунд', cd: 45, r: 7, d: 0, c: '#ffe08a' },
};
/* ---------- колоссы ---------- */
export const TITANS = {
  oak: { n: 'Дубыня', t: 'Гнев старого леса', hp: 9000, d: 120, v: 1.5, s: 5.4, rad: 2.6, r: 7.5, w: 'club', look: 'man' },
  scorp: { n: 'Жало', t: 'Хозяин песков', hp: 11000, d: 110, v: 2.3, s: 1, rad: 3, r: 7, look: 'scorp' },
  frost: { n: 'Мороз', t: 'Ледяной великан', hp: 14000, d: 140, v: 1.4, s: 5.8, rad: 2.8, r: 8, w: 'club', look: 'man' },
  spider: { n: 'Топь', t: 'Паучиха болот', hp: 15000, d: 120, v: 2.6, s: 1, rad: 3, r: 7, look: 'spider' },
  dragon: { n: 'Пепел', t: 'Последний дракон', hp: 19000, d: 125, v: 1.7, s: 1, rad: 3.2, r: 10, look: 'dragon' },
};
/* ---------- края: свет, небо, земля ---------- */
const v = vec, m = (c, k) => v(c).map(x => x * k);
export const THEMES = {
  meadow: { n: 'Луга', sun: [.55, .62, -.45], sunC: m('#ffdca8', 1.75), amb: m('#8fb4e6', .62), gnd: m('#6b7a45', .42), fog: m('#bcd6ea', .82), fogD: .0072, rim: m('#ffe6c0', .5), top: v('#3f86d8'), hor: v('#d6e6ee'), disc: m('#fff0c8', 1), m0: v('#7f9fbe'), m1: v('#5f8a6a'), a: v('#6fa046'), b: v('#8cba52'), d: v('#b08a58'), g0: v('#4f8434'), g1: v('#b9dc62'), grass: 1, gh: 1, hill: 6, wind: [.5, .25, 1.7, 0], cloud: .55, pre: 'leaf' },
  desert: { n: 'Пески', sun: [-.7, .5, -.3], sunC: m('#ffd9a8', 1.7), amb: m('#a4b4e0', .6), gnd: m('#b07a48', .5), fog: m('#f0cfa0', .88), fogD: .0082, rim: m('#ffd9a0', .55), top: v('#4a8fd0'), hor: v('#fbdcae'), disc: m('#fff0c0', 1.1), m0: v('#c99a72'), m1: v('#b9793f'), a: v('#cfa671'), b: v('#dcbb8a'), d: v('#b48a5c'), g0: v('#8a7a3a'), g1: v('#d8c070'), grass: .12, gh: .9, hill: 9, wind: [.8, .2, 2.4, 0], cloud: .25, pre: 'sand' },
  snow: { n: 'Снега', sun: [.6, .34, .5], sunC: m('#ffd0b8', 1.35), amb: m('#8fa8e8', .8), gnd: m('#a8b8e0', .55), fog: m('#cfdcf2', .82), fogD: .0105, rim: m('#d8e6ff', .6), top: v('#5f7fc0'), hor: v('#f4d9d8'), disc: m('#ffe0c8', 1), m0: v('#93a6cc'), m1: v('#6f86b2'), a: v('#e2ebfa'), b: v('#f6faff'), d: v('#b7c3da'), g0: v('#5a6c86'), g1: v('#cfdcef'), grass: .1, gh: .8, hill: 10, wind: [.7, .5, 2, 0], cloud: .6, pre: 'snow' },
  swamp: { n: 'Топи', sun: [-.4, .5, .6], sunC: m('#c8ff9a', .95), amb: m('#5f8f8a', .62), gnd: m('#2f4030', .6), fog: m('#7fa88a', .5), fogD: .0165, rim: m('#b8ffb0', .55), top: v('#22444a'), hor: v('#9cc08a'), disc: m('#e8ffb0', .7), m0: v('#4a6f66'), m1: v('#2c4a40'), a: v('#4a5f34'), b: v('#5f7a3c'), d: v('#574a32'), g0: v('#2f4a2a'), g1: v('#93b84c'), grass: 1.1, gh: 1.5, hill: 5, wind: [.25, .2, .9, 0], cloud: .7, pre: 'fire' },
  ash: { n: 'Пепелище', sun: [.5, .3, .7], sunC: m('#ffb184', 2), amb: m('#8d86b4', .86), gnd: m('#b0401f', .6), fog: m('#6a3230', .6), fogD: .0072, rim: m('#ff9a50', .95), top: v('#1c1020'), hor: v('#d8552a'), disc: m('#ffb060', 1.2), m0: v('#4a1f26'), m1: v('#23121a'), a: v('#3b3034'), b: v('#4c3d40'), d: v('#281e22'), g0: v('#5a2a20'), g1: v('#d86a30'), grass: .18, gh: .7, hill: 11, wind: [.6, .4, 2, 0], cloud: .75, star: .8, pre: 'ember' },
};
/* ---------- поход: 5 краёв по 6 боёв ---------- */
export const REG = [
  { id: 'meadow', n: 'Луга', boss: 'oak' }, { id: 'desert', n: 'Пески', boss: 'scorp' }, { id: 'snow', n: 'Снега', boss: 'frost' }, { id: 'swamp', n: 'Топи', boss: 'spider' }, { id: 'ash', n: 'Пепелище', boss: 'dragon' }];
export const TYPES = { war: { n: 'Битва', t: 'Разбей чужую статую' }, hold: { n: 'Оборона', t: 'Удержи крепость до конца волн' }, siege: { n: 'Штурм', t: 'Копателей нет. Возьми крепость тем, что дали' }, hero: { n: 'Герой', t: 'Веди бойца сам. Погибнешь, бой проигран' }, titan: { n: 'Колосс', t: 'Свали великана, пока он не дошёл до статуи' } };
const N = [['Первая кровь', 'Набег', 'Две шахты', 'Ночной дозор', 'Каменный мост', 'Дубыня'], ['Соль и пыль', 'Песчаная буря', 'Конница хана', 'Один в поле', 'Стена купцов', 'Жало'], ['Белая тишина', 'Стая', 'Ледяной брод', 'Крепость на скале', 'Последний костёр', 'Мороз'], ['Гнилой гать', 'Из тумана', 'Колдуны топи', 'Охотник', 'Чёрная вода', 'Топь'], ['Пепел и сталь', 'Огненный прилив', 'Чёрная гвардия', 'Врата', 'Трон', 'Пепел']];
const T = [['war', 'hold', 'war', 'hero', 'war', 'titan'], ['war', 'hold', 'war', 'hero', 'siege', 'titan'], ['war', 'hold', 'war', 'siege', 'war', 'titan'], ['war', 'hold', 'war', 'hero', 'siege', 'titan'], ['war', 'hold', 'war', 'siege', 'war', 'titan']];
const COMP = [{ sword: 1 }, { sword: 3, archer: 1 }, { sword: 2, archer: 2 }, { sword: 3, archer: 1 }, { sword: 2, archer: 2, spear: 1 }, { sword: 3, archer: 1 }, { sword: 2, archer: 2, spear: 1 }, { sword: 5, bomber: 1, archer: 1 }, { rider: 3, sword: 2 }, { sword: 2, spear: 2 }, { archer: 3, spear: 2, bomber: 1 }, { sword: 2, bomber: 1 }, { spear: 2, archer: 2, rider: 1 }, { rider: 2, sword: 3 }, { mage: 1, spear: 2, archer: 2 }, { archer: 3, spear: 2, mage: 1 }, { giant: 1, sword: 3, archer: 2 }, { sword: 2, spear: 1 }, { mage: 2, sword: 3 }, { bomber: 3, sword: 3, rider: 1 }, { mage: 3, spear: 3 }, { sword: 2, archer: 2, rider: 1 }, { giant: 1, archer: 2, spear: 2, mage: 1 }, { bomber: 1, archer: 1, sword: 1 }, { spear: 2, rider: 2, archer: 2 }, { giant: .4, rider: 1.5, bomber: 1, sword: 4 }, { giant: 1, mage: 2, spear: 2, rider: 1 }, { spear: 2, mage: 1, archer: 3, giant: 1 }, { giant: 2, mage: 2, rider: 2, spear: 2, archer: 2 }, { rider: 1, mage: 1, giant: 1 }];
export const OPEN = { miner: 0, sword: 0, archer: 0, spear: 2, bomber: 4, rider: 6, mage: 9, giant: 12 }, POPEN = { rain: 1, meteor: 5, bolt: 8, aegis: 11 };
export const CAMP = []; for (let r = 0; r < 5; r++) for (let b = 0; b < 6; b++) { const i = r * 6 + b; CAMP.push({ i, r, b, type: T[r][b], n: N[r][b], theme: REG[r].id, comp: COMP[i], lv: Math.max(0, (i - 2) * .27), inc: 1.4 + i * .13, start: Math.floor(4 + i * .6), titan: b === 5 ? REG[r].boss : null, waves: 6 + r }); }
/* ---------- прокачка ---------- */
export const ULV = 8, upCost = (k, l) => Math.round((60 + U[k].c * .35) * (1 + l * .75 + l * l * .22) / 5) * 5, PLV = 5, powCost = l => [150, 260, 420, 640, 900][l];
export const FORT = { gate: { n: 'Ворота', t: '+25% прочности', max: 6, c: 90 }, tower: { n: 'Башни', t: '+30% урона стрел', max: 6, c: 110 }, purse: { n: 'Казна', t: '+40 золота в начале боя', max: 6, c: 80 }, camp: { n: 'Лагерь', t: '+6 мест в армии', max: 6, c: 130 }, pick: { n: 'Кирки', t: '+12% золота за ходку', max: 6, c: 120 } }, fortCost = (k, l) => Math.round(FORT[k].c * (1 + l * .8 + l * l * .25) / 5) * 5;
