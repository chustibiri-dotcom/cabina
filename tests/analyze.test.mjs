import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, firstHit, readTitle, waveOf, gainFor, loudnessOf, WAVE } from '../js/analyze.js';
import { wheel } from '../js/keys.js';
import { SR } from './helpers.mjs';

const near = (a, b, d, text = '') => assert.ok(Math.abs(a - b) <= d, `${text} ${a} ≠ ${b} (±${d})`);
let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741824 - 1; };
/** Una canción de mentira: bombo, caja, platos y un acorde por compás; `plan` dice qué suena en cada trozo de ocho compases. */
function song({ bpm = 127.3, from = 0.437, plan = ['b', 'bc', 'bcam', 'am', 'bcam', 'b'], sr = 24000 } = {}) {
  const beat = 60 / bpm, bars = plan.length * 8, n = Math.ceil((from + bars * 4 * beat + 0.5) * sr), x = new Float32Array(n);
  const put = (at, seconds, fn) => { const s = Math.round(at * sr); for (let i = 0; i < seconds * sr && s + i < n; i++) x[s + i] += fn(i / sr); }, chords = [0, 8, 3, 10];
  for (let b = 0; b < bars * 4; b++) {
    const at = from + b * beat, what = plan[Math.floor(b / 32)], bar = Math.floor(b / 4);
    if (what.includes('b')) put(at, 0.22, (t) => 0.7 * Math.sin(2 * Math.PI * (50 * t + 5 * (1 - Math.exp(-t / 0.02)))) * Math.exp(-t / 0.07));
    if (what.includes('c') && b % 2) put(at, 0.15, (t) => 0.35 * noise() * Math.exp(-t / 0.04));
    if (what.includes('c')) put(at + beat / 2, 0.06, (t) => 0.2 * noise() * Math.exp(-t / 0.015));
    if (what.includes('a') && b % 4 === 0) for (const up of [0, 3, 7]) { const f = 220 * 2 ** ((chords[bar % 4] + (bar % 4 ? [0, 4, 7][[0, 3, 7].indexOf(up)] : up)) / 12); put(at, beat * 4, (t) => 0.07 * Math.sin(2 * Math.PI * f * t) * Math.min(1, t * 200) * Math.min(1, (beat * 4 - t) * 60)); }
    if (what.includes('m')) put(at, beat * 0.9, (t) => 0.12 * Math.sin(2 * Math.PI * 55 * 2 ** (chords[bar % 4] / 12) * t) * Math.min(1, t * 100));
  }
  return { left: x, right: x, sr };
}
const barsOff = (found, real, bpm) => { const bar = 240 / bpm, d = (found - real) / bar; return Math.abs(d - Math.round(d)) * bar; };

test('encuentra el tempo exacto, el golpe y el uno de una canción', () => {
  for (const [bpm, from] of [[127.3, 0.437], [94, 0.1], [101.7, 1.9], [140, 0.02]]) {
    const got = analyze(song({ bpm, from })); near(got.bpm, bpm, 0.03, `tempo de ${bpm}`); assert.ok(barsOff(got.from, from, bpm) < 0.008, `el uno de ${bpm}: ${got.from} en vez de ${from}`); assert.ok(got.sure > 0.5, `seguro: ${got.sure}`); assert.ok(got.from >= 0 && got.from < 240 / bpm);
  }
});

/** Una canción con el ritmo que se le escriba, a dieciséis casillas por compás, con un acorde nuevo en cada uno, un golpe de remate y `tail` segundos de silencio. */
function played({ bpm, from = 0.3, bars = 24, kick, snare, hats = 'x.x.x.x.x.x.x.x.', tail = 0.5, sr = 24000 }) {
  const step = 15 / bpm, n = Math.ceil((from + bars * 16 * step + tail) * sr), x = new Float32Array(n), put = (at, seconds, fn) => { const s = Math.round(at * sr); for (let i = 0; i < seconds * sr && s + i < n; i++) x[s + i] += fn(i / sr); }, roots = [0, 8, 3, 10], on = (line, i) => line[i % line.length] === 'x' || line[i % line.length] === 'X';
  for (let i = 0; i < bars * 16; i++) { const at = from + i * step, bar = Math.floor(i / 16), root = 110 * 2 ** (roots[bar % 4] / 12);
    if (on(kick, i)) { put(at, 0.22, (t) => 0.7 * Math.sin(2 * Math.PI * (50 * t + 5 * (1 - Math.exp(-t / 0.02)))) * Math.exp(-t / 0.07)); put(at, step * 2, (t) => 0.2 * Math.sin(2 * Math.PI * root / 2 * t) * Math.min(1, t * 200) * Math.min(1, (step * 2 - t) * 60)); }
    if (on(snare, i)) put(at, 0.18, (t) => (0.5 * noise() + 0.4 * Math.sin(2 * Math.PI * 190 * t)) * Math.exp(-t / 0.06)); if (on(hats, i)) put(at, 0.05, (t) => 0.13 * noise() * Math.exp(-t / 0.012));
    if (i % 16 === 0) for (const up of [0, bar % 4 ? 4 : 3, 7]) put(at, step * 16, (t) => 0.05 * Math.sin(2 * Math.PI * root * 2 * 2 ** (up / 12) * t) * Math.min(1, t * 200) * Math.min(1, (step * 16 - t) * 60)); }
  const end = from + bars * 16 * step; for (const up of [0, 3, 7, 12]) put(end, step * 4, (t) => 0.16 * Math.sin(2 * Math.PI * 110 * 2 ** (up / 12) * t) * Math.min(1, t * 200) * Math.min(1, (step * 4 - t) * 60)); put(end, 0.2, (t) => 0.4 * noise() * Math.exp(-t / 0.06));
  return { left: x, right: x, sr };
}
const RHYTHMS = [
  ['hip hop clásico, con casi todos los bombos a contratiempo', { bpm: 88, kick: 'X.....X...X...X.', snare: '....X.......X...' }], ['hip hop con el bombo adelantado', { bpm: 96, kick: 'X..X..X...X.....', snare: '....X.......X...' }], ['reguetón', { bpm: 92, kick: 'X...X...X...X...', snare: '...X..X....X..X.', hats: '................' }],
  ['trap', { bpm: 144, kick: 'X.....X...X.....', snare: '........X.......' }], ['house', { bpm: 124, kick: 'X...X...X...X...', snare: '....X.......X...', hats: '..X...X...X...X.' }]];
for (const [name, beat] of RHYTHMS) test(`encuentra el uno en cualquier ritmo: ${name}`, () => { const got = analyze(played(beat)), times = [1, 0.5, 2].find((k) => Math.abs(got.bpm / beat.bpm - k) < 0.002); assert.ok(times, `tempo ${got.bpm} en vez de ${beat.bpm}`); assert.ok(barsOff(got.from, 0.3, beat.bpm) < 0.015, `el uno: ${got.from} en vez de 0.3`); });
test('el golpe de remate y el silencio del final no cambian de sitio el uno', () => { for (const tail of [1, 3, 9]) for (const bars of [16, 24]) { const got = analyze(played({ bpm: 120, bars, kick: 'X...X...X...X...', snare: '....X.......X...', tail })); assert.ok(barsOff(got.from, 0.3, 120) < 0.015, `${bars} compases y ${tail} s de silencio: ${got.from}`); } });

test('marca dónde cambia la canción: entrada, fuerte, pausa y final', () => {
  const bpm = 127.3, from = 0.437, got = analyze(song({ bpm, from })), bar = 240 / bpm, bars = got.marks.map(([, s]) => (s - from) / bar);
  for (const b of bars) near(b, Math.round(b), 0.02, 'cae en un compás'); assert.ok(got.marks.length >= 4 && got.marks.length <= 6, `${got.marks.length} marcas`); assert.deepEqual([...bars].sort((a, b) => a - b), bars);
  const at = (name) => Math.round(bars[got.marks.findIndex(([n]) => n === name)]); assert.equal(at('Entrada'), 0); assert.equal(at('Fuerte 1') === 16 || at('Fuerte') === 16, true, JSON.stringify(got.marks)); assert.equal(at('Pausa'), 24); assert.equal(at('Final'), 40);
});

test('dice el tono (La menor y Do mayor son las mismas notas: para mezclar da igual)', () => { const got = analyze(song()); assert.equal(wheel(got.key, got.minor), wheel(9, true)); });
test('una batería sola no tiene tono', () => { const got = analyze(song({ plan: ['bc', 'bc', 'bc'] })); assert.equal(got.key, null); assert.ok(got.bpm); });

test('una canción floja se sube y una fuerte se baja, con tope', () => {
  const x = song(), soft = { ...x, left: x.left.map((v) => v * 0.5) }; soft.right = soft.left; const a = gainFor(x), b = gainFor(soft); near(b / a, 2, 0.05, 'la floja sube lo que le falta'); const faint = x.left.map((v) => v * 0.01); assert.equal(gainFor({ ...x, left: faint, right: faint }), 4, 'pero no más de cuatro veces');
  const loud = { sr: SR, left: Float32Array.from({ length: SR * 4 }, () => noise() * 0.95) }; loud.right = loud.left; assert.ok(gainFor(loud) < 0.6); assert.equal(gainFor({ sr: SR, left: new Float32Array(SR), right: new Float32Array(SR) }), 1);
  const same = loudnessOf(x), quiet = loudnessOf({ ...x, left: Float32Array.from([...x.left, ...new Float32Array(x.sr * 60)]), right: Float32Array.from([...x.right, ...new Float32Array(x.sr * 60)]) }); near(same, quiet, 0.3, 'un minuto de silencio al final no cuenta');
});

test('la onda separa graves, medios y agudos', () => {
  const x = song({ plan: ['b', 'c'] }), w = waveOf(x, 1), at = (s) => Math.round(s * WAVE), beat = 60 / 127.3, top = (band, s) => Math.max(...band.slice(at(s) - 1, at(s) + 9));
  assert.equal(w.rate, WAVE); assert.equal(w.low.length, Math.ceil(x.left.length / x.sr * WAVE)); assert.ok(w.low instanceof Uint8Array);
  assert.ok(top(w.low, 0.437 + beat) > 100, 'el bombo se ve en graves'); const hat = 0.437 + 33.5 * beat; assert.ok(top(w.high, hat) > 3 * top(w.low, hat), 'el plato se ve en agudos');
});

test('también con muestras de 16 bits, que es como se guardan', () => {
  const x = song(), int = Int16Array.from(x.left, (v) => Math.max(-32768, Math.min(32767, Math.round(v * 32767)))), a = analyze(x), b = analyze({ sr: x.sr, left: int, right: int }); near(a.bpm, b.bpm, 0.005); near(a.gain, b.gain, 0.02); near(a.from, b.from, 0.004);
});

test('con silencio, ruido o un archivo cortísimo no se cae ni se inventa nada', () => {
  for (const left of [new Float32Array(SR * 5), Float32Array.from({ length: SR * 6 }, () => noise() * 0.3), new Float32Array(200), Float32Array.from({ length: 4000 }, noise)]) {
    const got = analyze({ sr: SR, left, right: left }); assert.ok(got.sure < 0.35, `seguro ${got.sure}`); for (const v of [got.from, got.gain, got.sure]) assert.ok(Number.isFinite(v)); assert.ok(got.bpm === null || (got.bpm > 60 && got.bpm < 200)); assert.ok(got.marks.every(([n, s]) => n && s >= 0));
  }
});

test('el primer golpe se encuentra aunque delante haya un silencio de cualquier largo', () => {
  for (const lead of [0, 0.03, 0.1, 0.126]) { const x = new Float32Array(SR); for (let i = Math.round(lead * SR); i < SR; i++) { const t = i / SR - lead; x[i] = 0.8 * Math.sin(2 * Math.PI * 60 * t) * Math.exp(-t / 0.1); } near(firstHit(x, SR), lead, 0.004); }
  assert.equal(firstHit(new Float32Array(100), SR), 0);
});

test('el título del archivo también cuenta', () => { assert.deepEqual(readTitle('Funky loop 104 bpm Em'), { bpm: 104, key: 4, minor: true }); assert.deepEqual(readTitle('Verano'), { bpm: null, key: null, minor: null }); });

test('analizar cinco minutos no se eterniza', () => {
  const x = song({ plan: Array(20).fill('bcam') }), t = performance.now(); assert.ok(x.left.length / x.sr > 290); analyze(x); const ms = performance.now() - t; assert.ok(ms < 4500, `${Math.round(ms)} ms`);
});
