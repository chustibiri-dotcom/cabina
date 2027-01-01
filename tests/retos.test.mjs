import test from 'node:test';
import assert from 'node:assert/strict';
import { CHALLENGES, createChallenges } from '../js/retos.js';

/** Una mesa de mentira: se cambia `w` y se deja correr el tiempo. */
function table(patch = {}, options) {
  const w = { t: 0, decks: [0, 1].map(() => ({ on: false, beat: 0, loop: null, low: 0, loud: 0 })), gap: { state: 'solo', beats: 0 }, x: 0, recording: null, ...patch }, kept = [], c = createChallenges({ save: (ids) => kept.push(ids), ...options });
  return { w, c, kept, /** Pasan unos segundos. */ run(seconds = 0, each = () => {}) { let view = c.look(w); for (let n = Math.round(seconds * 20); n > 0; n--) { w.t += 0.05; each(w); view = c.look(w); } return view; } };
}
const together = () => ({ decks: [0, 1].map(() => ({ on: true, beat: 0, loop: null, low: 0, loud: 0.3 })), gap: { state: 'clavado', beats: 0 } });

test('son nueve, cada uno con lo que se aprende y sus pasos, y ningún texto es largo', () => {
  assert.equal(CHALLENGES.length, 9); assert.equal(new Set(CHALLENGES.map((x) => x.id)).size, 9);
  for (const { name, learn, steps } of CHALLENGES) { assert.ok(name.length <= 22, name); assert.ok(learn.length <= 60, learn); assert.ok(steps.length); for (const s of steps) { assert.ok(s.text.length <= 96, s.text); assert.ok(s.at.length); } }
});

test('sin reto en marcha no dice nada, y el siguiente es el primero que falte', () => {
  const { c, run } = table({}, { saved: ['arranca', 'tempo', 'uno-que-ya-no-existe'] }); assert.equal(run(1), null); assert.deepEqual(c.done, ['arranca', 'tempo']); assert.equal(c.next(), 'raya');
});

test('arranca: play y luego un punto', () => {
  const { w, c, run, kept } = table(); c.start('arranca'); let v = run(); assert.match(v.text, /play del plato naranja/); assert.deepEqual([v.step, v.of, v.at], [1, 2, ['a.play']]);
  w.decks[0].on = true; v = run(0.1); assert.match(v.text, /puntos de colores/); c.did('point', 1, 0); assert.equal(run(0.1).done, undefined, 'el del otro plato no vale'); c.did('point', 0, 2); v = run(0.1); assert.equal(v.done, true); assert.deepEqual(kept.at(-1), ['arranca']);
  c.stop(); assert.equal(run(1), null); assert.equal(c.next(), 'raya');
});

test('si se para el plato que hace falta, lo primero es volver a ponerlo en marcha', () => {
  const { w, c, run } = table(); c.start('arranca'); w.decks[0].on = true; run(0.1); w.decks[0].on = false; const v = run(0.1); assert.match(v.text, /play del plato naranja/); assert.deepEqual(v.at, ['a.play']); assert.equal(v.step, 2);
});

test('raya: cuentan los cambios de sentido, no el temblor del dedo', () => { // el detalle de «scratch» son los segundos de canción movidos desde que se apoyó el dedo
  const { w, c, run } = table(); w.decks[0].on = true; c.start('raya'); run(0.1); c.did('grab', 0); for (let i = 0; i < 40; i++) c.did('scratch', 0, i % 2 ? 0.004 : -0.004); assert.equal(run(0.1).part, 0);
  let at = 0; for (let turn = 0; turn < 3; turn++) for (let i = 0; i < 4; i++) { at += turn % 2 ? -0.03 : 0.03; c.did('scratch', 0, at); run(0.05); } assert.equal(run(0.05).part, 0.5); c.did('drop', 0); c.did('grab', 0); at = 0; run(0.05); // levantar el dedo no estropea lo hecho
  for (let turn = 0; turn < 4; turn++) for (let i = 0; i < 4; i++) { at += turn % 2 ? -0.03 : 0.03; c.did('scratch', 0, at); run(0.05); } let v = run(0.05); assert.equal(v.step, 2); assert.match(v.text, /quieto/);
  c.did('drop', 0); v = run(0.1); assert.equal(v.done, undefined); assert.match(v.note, /más/); c.did('grab', 0); c.did('scratch', 0, 0.3); run(0.8); c.did('scratch', 0, 0.305); c.did('drop', 0); assert.equal(run(0.1).done, true);
});

test('el mismo tempo: a mano sí, con el botón no', () => {
  const { w, c, run } = table({ ...together(), gap: { state: 'tempo', beats: 0, up: 1 } }); c.start('tempo'); let v = run(1); assert.match(v.text, /tempo del azul/); assert.deepEqual(v.at, ['b.tempo']);
  c.did('match', 1); w.gap = { state: 'clavado', beats: 0 }; v = run(3); assert.equal(v.done, undefined); assert.match(v.note, /botón/); w.gap = { state: 'tempo', beats: 0, up: 1 }; c.did('tempo', 1); assert.equal(run(0.2).note, '');
  c.did('tempo', 1); w.gap = { state: 'lejos', beats: 0.4 }; assert.equal(run(0.4).done, undefined, 'hay que dejarlo ahí un momento'); assert.equal(run(1).done, true);
});

test('que caigan juntos: cuatro segundos seguidos, y empujando a mano', () => {
  const { w, c, run } = table({ ...together(), gap: { state: 'lejos', beats: 0.3 } }); c.start('golpes'); assert.equal(run(2).part, 0); w.gap = { state: 'clavado', beats: 0.01 }; let v = run(2); assert.ok(Math.abs(v.part - 0.5) < 0.05, v.part); w.gap = { state: 'casi', beats: 0.1 }; assert.equal(run(0.1).part, 0);
  c.did('match', 1); w.gap = { state: 'clavado', beats: 0 }; v = run(5); assert.equal(v.done, undefined); assert.match(v.note, /botón/); w.gap = { state: 'lejos', beats: 0.3 }; run(0.1); w.gap = { state: 'clavado', beats: 0 }; assert.equal(run(3.8).done, undefined); assert.equal(run(0.4).done, true);
  const other = table({ ...together(), gap: { state: 'tempo', beats: 0, up: 1 } }); other.c.start('golpes'); assert.match(other.run().text, /tempo/); assert.deepEqual(other.run().at, ['b.tempo']);
});

test('que caigan juntos: el botón no vale, aunque la mesa tarde un momento en cuadrarse', () => {
  const { w, c, run } = table({ ...together(), gap: { state: 'lejos', beats: 0.3 } }); c.start('golpes'); run(1); c.did('match', 1); run(0.15); w.gap = { state: 'casi', beats: 0.1 }; run(0.05); w.gap = { state: 'clavado', beats: 0 }; let v = run(6); assert.equal(v.done, undefined); assert.match(v.note, /botón/);
  w.gap = { state: 'lejos', beats: 0.3 }; assert.equal(run(0.2).note, '', 'al descolocarlo, ya es cosa suya'); w.gap = { state: 'clavado', beats: 0 }; assert.equal(run(4.2).done, true);
  const other = table({ ...together(), gap: { state: 'tempo', beats: 0, up: 1 } }); other.c.start('golpes'); other.run(0.5); other.c.did('match', 1); other.run(0.1); other.w.gap = { state: 'clavado', beats: 0 }; v = other.run(6); assert.equal(v.done, undefined); assert.match(v.note, /botón/, 'ni igualando el tempo a la vez');
  const deaf = table({ ...together(), gap: { state: 'lejos', beats: 0.3 } }); deaf.c.start('golpes'); deaf.run(1); deaf.c.did('match', 1); assert.equal(deaf.run(2).note, '', 'si el botón no ha hecho nada, no se le culpa');
});

test('de un disco al otro: despacio, y si no, otra vez', () => {
  const { w, c, run } = table(together()); c.start('pasa'); assert.match(run().text, /al naranja/); w.x = -1; let v = run(0.1); assert.match(v.text, /al azul/); v = run(1, (o) => { o.x = Math.min(1, o.x + 0.1); }); assert.equal(v.step, 1); assert.match(v.note, /deprisa/);
  w.x = -1; assert.equal(run(3).step, 2); v = run(6, (o) => { o.x = Math.min(1, o.x + 0.02); }); assert.equal(v.done, true);
});

test('de un disco al otro: si dejan de ir juntos, antes hay que cuadrarlos', () => { const { w, c, run } = table(together()); c.start('pasa'); w.x = -1; run(0.1); w.gap = { state: 'lejos', beats: 0.4 }; const v = run(0.1); assert.match(v.text, /Cuadrar/); assert.deepEqual(v.at, ['b.sync']); });

test('cambio de graves: los dos mandos, casi a la vez', () => {
  const { w, c, run } = table(together()); w.x = -1; c.start('graves'); assert.match(run().text, /graves del azul/); w.decks[1].low = -1; assert.match(run(0.1).text, /palanca en medio/); w.x = 0; assert.match(run(0.1).text, /sube los del azul/);
  w.decks[0].low = -1; run(6); w.decks[1].low = 0; let v = run(0.1); assert.equal(v.step, 1); assert.match(v.note, /a la vez/); w.decks[0].low = 0; w.decks[1].low = -1; run(0.2); assert.equal(run(0.1).step, 3); w.decks[0].low = -0.9; run(1.5); w.decks[1].low = 0; assert.equal(run(0.1).done, true);
});

test('salida con bucle: poner el bucle, pasar la palanca y parar el que se va', () => {
  const { w, c, run } = table(together()); w.x = -1; c.start('bucle'); assert.match(run().text, /«4»/); w.decks[0].loop = 4; assert.match(run(0.1).text, /palanca al azul/); w.decks[0].loop = null; let v = run(0.1); assert.equal(v.step, 1); assert.match(v.note, /bucle/);
  w.decks[0].loop = 4; run(0.1); w.x = 1; v = run(0.1); assert.match(v.text, /Para el plato naranja/); w.decks[0].on = false; w.gap = { state: 'solo', beats: 0 }; assert.equal(run(0.1).done, true);
});

test('a la de uno: dice en qué golpe se ha tocado, y hacen falta dos aciertos', () => {
  const { w, c, run } = table(together()); c.start('uno'); w.decks[0].beat = 6.1; let v = run(); assert.equal(v.count, 2); c.did('point', 0, 1); v = run(0.1); assert.match(v.note, /era el 3/); assert.equal(v.part, 0); w.decks[0].beat = 7.8; run(); c.did('point', 0, 1); v = run(0.1); assert.equal(v.part, 0.5); w.decks[0].beat = 12.2; run(); c.did('point', 0, 1); assert.equal(run(0.1).done, true);
});

test('la primera sesión: un minuto, con los dos discos, y guardarla', () => {
  const { w, c, run } = table({ ...together(), gap: { state: 'clavado', beats: 0 } }); w.decks[1].loud = 0; c.start('sesion'); let v = run(1); assert.deepEqual(v.at, ['rec']); w.recording = 0; v = run(65, (o) => { o.recording += 0.05; }); assert.equal(v.step, 2, 'solo ha sonado uno'); assert.ok(v.part < 1); assert.match(v.note, /azul/);
  w.decks[1].loud = 0.3; v = run(9, (o) => { o.recording += 0.05; }); assert.equal(v.step, 3); w.recording = null; c.did('session', null, 74); assert.equal(run(0.1).done, true);
});
test('la primera sesión: si se para antes, se vuelve a empezar', () => { const { w, c, run } = table(together()); c.start('sesion'); w.recording = 0; run(5, (o) => { o.recording += 0.05; }); w.recording = null; c.did('session', null, 5); const v = run(0.1); assert.equal(v.step, 1); assert.match(v.note, /minuto/); });

test('repetir un reto ya hecho no lo cuenta dos veces', () => { const { w, c, run, kept } = table({}, { saved: ['arranca'] }); c.start('arranca'); w.decks[0].on = true; run(0.1); c.did('point', 0, 0); assert.equal(run(0.1).done, true); assert.deepEqual(c.done, ['arranca']); assert.equal(kept.length, 0); });
