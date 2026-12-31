import test from 'node:test';
import assert from 'node:assert/strict';
import { Deck, TURN } from '../js/deck.js';
import { SR, ruler, placeOf, tone, clicks, play, rms, peak, jump } from './helpers.mjs';

const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} debería estar a menos de ${by} de ${b}`);
const deckWith = (track, options = {}) => { const deck = new Deck(SR); Object.assign(deck, options); deck.load(track); return deck; };
/** Mueve el dedo como lo hace una pantalla: avisos cada `every` segundos, con su pequeño desorden. `path(t)`: segundos de canción desde donde se agarró. */
function finger(deck, path, { every = 1 / 60, jitter = 0 } = {}) {
  let next = 0, k = 0;
  return (t) => { if (t < next) return; deck.drag(path(t)); k++; next += every * (1 + jitter * Math.sin(k * 7.3)); };
}

test('sin disco no suena nada', () => { const [L] = play(new Deck(SR), 0.1); assert.equal(peak(L), 0); });

test('a velocidad normal sale la canción tal cual', () => {
  const deck = deckWith(ruler(2)); deck.play(); const [L, R] = play(deck, 0.5);
  for (const i of [500, 5000, 20000, 23999]) assert.equal(Math.round(placeOf(L[i], R[i])), i);
  near(deck.seconds, 0.5, 0.0001); assert.equal(deck.playing, true);
});
test('el tempo cambia la velocidad', () => {
  const deck = deckWith(ruler(4)); deck.tempo = 1.08; deck.play(); play(deck, 1); near(deck.seconds, 1.08, 0.002); near(deck.bpm, 129.6, 0.001);
});
test('una canción guardada a otra frecuencia suena a su velocidad', () => {
  const deck = deckWith(tone(2, { sr: 44100, hz: 441 })); deck.play(); const [L] = play(deck, 1); near(deck.seconds, 1, 0.0001);
  let turns = 0; for (let i = 4801; i < 43200; i++) if (L[i - 1] < 0 && L[i] >= 0) turns++; near(turns, 441 * 0.8, 1);
});
test('al parar frena enseguida, sin chasquido, y se queda quieto', () => {
  const deck = deckWith(tone(4)); deck.play(); play(deck, 0.5); deck.pause(); const [L] = play(deck, 0.5);
  assert.ok(jump(L) < 0.5 * 2 * Math.PI * 220 / SR * 1.1); assert.equal(peak(L, 20000), 0); const at = deck.seconds; assert.ok(at > 0.5 && at < 0.62); play(deck, 0.2); assert.equal(deck.seconds, at); assert.equal(deck.playing, false);
});
test('al final de la canción se para', () => { const deck = deckWith(ruler(1)); deck.play(); play(deck, 1.3); assert.equal(deck.playing, false); assert.equal(deck.ended, true); near(deck.seconds, 1, 0.001); });

test('el dedo para el disco; como un tocadiscos, al soltar sigue donde lo dejó', () => {
  const deck = deckWith(ruler(8), { slip: false }); deck.play(); play(deck, 1); deck.grab(); play(deck, 0.06); const held = deck.seconds;
  assert.ok(held > 1 && held < 1.02, `se ha parado en ${held}`); const [L] = play(deck, 1); assert.ok(peak(L) < 0.02); near(deck.seconds, held, 0.0005); deck.drop(); play(deck, 1); near(deck.seconds, held + 1, 0.04);
});
test('agarrar el disco no lo echa para atrás', () => { const deck = deckWith(ruler(8)); deck.play(); play(deck, 1); deck.grab(); let last = deck.seconds; play(deck, 0.2, () => { assert.ok(deck.seconds >= last - 1e-7); last = deck.seconds; }); });
test('con ayuda, al soltar vuelve a donde iría la canción', () => {
  const deck = deckWith(ruler(10), { slip: true }); deck.play(); play(deck, 1); deck.grab(); play(deck, 1.5, finger(deck, (t) => 0.3 * Math.sin(t * 9))); deck.drop(); play(deck, 0.5); near(deck.seconds, 3, 0.002);
});
test('media vuelta de disco es media vuelta de canción', () => {
  const deck = deckWith(ruler(10), { slip: false }); deck.seek(5); deck.grab(); play(deck, 0.5, finger(deck, (t) => Math.min(1, t / 0.4) * TURN / 2)); near(deck.seconds, 5 + TURN / 2, 0.002);
  play(deck, 0.6, finger(deck, (t) => TURN / 2 - Math.min(1, t / 0.4) * TURN)); near(deck.seconds, 5 - TURN / 2, 0.002);
});
test('con el dedo a velocidad fija, el disco no tiembla', () => {
  for (const [every, jitter, most] of [[1 / 60, 0, 0.03], [1 / 120, 0, 0.02], [1 / 60, 0.12, 0.09]]) {
    const deck = deckWith(ruler(10), { slip: false }); deck.seek(1); deck.grab(); const speeds = []; const move = finger(deck, (t) => t * 0.9, { every, jitter }); play(deck, 1.2, (t) => { move(t); if (t > 0.4) speeds.push(deck.speed); });
    const low = Math.min(...speeds), high = Math.max(...speeds); assert.ok(high - low < 2 * most, `entre ${low} y ${high} con un aviso cada ${Math.round(every * 1000)} ms`); near((low + high) / 2, 0.9, 0.03);
  }
});
test('el disco va pegado al dedo: menos de tres centésimas por detrás', () => {
  const deck = deckWith(ruler(10), { slip: false }); deck.seek(3); deck.grab(); let worst = 0; const move = finger(deck, (t) => 0.9 * t); play(deck, 1, (t) => { move(t); if (t > 0.3) worst = Math.max(worst, Math.abs(3 + 0.9 * t - deck.seconds) / 0.9); }); assert.ok(worst < 0.03, `va ${worst} s por detrás`);
});
test('rayar no mete chasquidos', () => {
  const deck = deckWith(tone(10, { hz: 200, level: 0.5 }), { slip: false }); deck.seek(4); deck.grab(); const [L] = play(deck, 2, finger(deck, (t) => 0.12 * Math.sin(t * 2 * Math.PI * 3))); // hasta 2,3 veces la velocidad
  assert.ok(rms(L) > 0.1); assert.ok(jump(L) < 0.5 * 2 * Math.PI * 200 * 2.6 / SR, `salto de ${jump(L)}`);
});
test('casi parado, casi no suena', () => { const deck = deckWith(tone(10), { slip: false }); deck.seek(4); deck.grab(); const [L] = play(deck, 1, finger(deck, (t) => 0.01 * t)); assert.ok(peak(L, 24000) < 0.05); });
test('lanzado hacia atrás, el disco sigue un rato y luego vuelve a su marcha', () => {
  const deck = deckWith(ruler(20), { slip: false }); deck.seek(10); deck.play(); play(deck, 0.2); deck.grab(); play(deck, 0.15, finger(deck, (t) => -8 * t)); deck.drop(); const from = deck.seconds; play(deck, 0.12); assert.ok(deck.seconds < from - 0.4, 'no ha seguido hacia atrás'); play(deck, 2); near(deck.speed, 1, 0.01);
});
test('lanzado hacia atrás y con ayuda, al acabar la vuelta entra otra vez a tiempo', () => {
  const deck = deckWith(ruler(20), { slip: true }); deck.seek(10); deck.play(); play(deck, 0.2); deck.grab(); play(deck, 0.15, finger(deck, (t) => -8 * t)); deck.drop(); play(deck, 0.1); assert.ok(deck.speed < 0); play(deck, 1.75); near(deck.seconds, 12.2, 0.003);
});
test('parado, moverlo busca el sitio y se queda donde se deja', () => { const deck = deckWith(ruler(20)); deck.seek(5); deck.grab(); play(deck, 0.5, finger(deck, (t) => Math.min(0.3, t))); deck.drop(); play(deck, 0.5); near(deck.seconds, 5.3, 0.01); assert.equal(deck.playing, false); });
test('antes del principio no hay nada y no se rompe', () => { const deck = deckWith(tone(4)); deck.grab(); const [L] = play(deck, 0.6, finger(deck, (t) => -5 * t)); assert.equal(peak(L, 4000), 0); assert.ok(deck.seconds >= -TURN - 0.01); });

test('un bucle de dos tiempos se repite sin perder ni una muestra', () => {
  const deck = deckWith(ruler(20, { bpm: 120, from: 0.5 })); deck.seek(2.6); deck.play(); play(deck, 0.1); deck.loopFor(2); assert.deepEqual([deck.loop.from, deck.loop.to].map((x) => x / SR), [2.5, 3.5]);
  play(deck, 10.8 - 0.3); near(deck.seconds, 2.6 + ((10.8 - 0.3 + 0.1) % 1), 0.0001); deck.unloop(); play(deck, 1.5); assert.ok(deck.seconds > 3.6);
});
test('un bucle corto empieza en su trozo de tiempo', () => { const deck = deckWith(ruler(20)); deck.seek(1.63); deck.play(); deck.loopFor(0.25); near(deck.loop.from / SR, 1.625, 1e-6); near(deck.loop.to / SR, 1.75, 1e-6); });
test('pulsado un pelín antes del golpe, el bucle empieza en ese golpe', () => { const deck = deckWith(ruler(20)); deck.seek(1.96); deck.play(); deck.loopFor(4); near(deck.loop.from / SR, 2, 1e-6); });
test('al cambiar de tamaño, el bucle no pierde el ritmo', () => {
  const deck = deckWith(ruler(40)); deck.seek(4); deck.play(); deck.loopFor(4); play(deck, 1.6); const beat = deck.beat % 1; deck.loopFor(1); assert.ok(deck.seconds < 4.5); near(deck.beat % 1, beat, 1e-6); assert.equal(deck.loop.beats, 1); deck.loopFor(8); near(deck.loop.from / SR, 4, 1e-6); near(deck.loop.to / SR, 8, 1e-6);
});
test('el mismo tamaño otra vez lo quita', () => { const deck = deckWith(ruler(40)); deck.play(); deck.loopFor(4); deck.loopFor(4); assert.equal(deck.loop, null); });
test('la costura de un bucle no chasquea', () => { const deck = deckWith(tone(20, { hz: 333.3 })); deck.seek(1); deck.play(); play(deck, 0.2); deck.loopFor(0.5); const [L] = play(deck, 3); assert.ok(jump(L) < 0.06, `salto de ${jump(L)}`); });

test('un punto cae a ritmo: se nota la mano pero no se pierde el compás', () => {
  const deck = deckWith(ruler(60), { snap: true }); deck.play(); play(deck, 2.08); const late = deck.beat % 1; deck.point(20); near(deck.seconds, 20.08, 0.003); near(deck.beat % 1, late, 1e-6);
  play(deck, 0.34); deck.point(30); assert.ok(deck.seconds < 30 && deck.seconds > 29.9, 'adelantado, entra un poco antes del punto');
});
test('sin ayuda, un punto va justo a su sitio', () => { const deck = deckWith(ruler(60), { snap: false }); deck.play(); play(deck, 2.08); deck.point(20); near(deck.seconds, 20, 1e-6); });
test('un punto con el plato parado lo pone en marcha', () => { const deck = deckWith(ruler(60)); deck.point(20); assert.equal(deck.playing, true); near(deck.seconds, 20, 1e-6); });
test('saltar no chasquea', () => { const deck = deckWith(tone(60, { hz: 300 }), { snap: false }); deck.play(); play(deck, 1.001); deck.point(20.0007); const [L] = play(deck, 0.2); assert.ok(jump(L) < 0.06, `salto de ${jump(L)}`); });
test('saltar fuera del bucle lo quita; dentro, sigue', () => { const deck = deckWith(ruler(60)); deck.seek(4); deck.play(); deck.loopFor(8); deck.point(5); assert.ok(deck.loop); deck.point(30); assert.equal(deck.loop, null); });

test('CUE con la canción en marcha: vuelve a la entrada y espera', () => { const deck = deckWith(ruler(60, { from: 0.5 })); deck.seek(0.5); deck.setCue(); deck.play(); play(deck, 3); deck.cueDown(); play(deck, 0.4); near(deck.seconds, 0.5, 1e-6); assert.equal(deck.playing, false); deck.cueUp(); play(deck, 0.2); near(deck.seconds, 0.5, 1e-6); });
test('CUE en la entrada: suena mientras se aprieta', () => { const deck = deckWith(ruler(60)); deck.cueDown(); play(deck, 0.7); near(deck.seconds, 0.7, 0.001); deck.cueUp(); play(deck, 0.3); near(deck.seconds, 0, 1e-6); assert.equal(deck.playing, false); });
test('CUE y marcha a la vez: se queda sonando', () => { const deck = deckWith(ruler(60)); deck.cueDown(); play(deck, 0.7); deck.play(); deck.cueUp(); play(deck, 0.3); near(deck.seconds, 1, 0.002); assert.equal(deck.playing, true); });
test('CUE parado en otro sitio: la entrada pasa a ser el golpe más cercano', () => { const deck = deckWith(ruler(60)); deck.seek(8.07); deck.cueDown(); deck.cueUp(); near(deck.cue / SR, 8, 1e-6); near(deck.seconds, 8, 1e-6); });

test('empujar y frenar se notan más cuanto más se aprieta', () => {
  const deck = deckWith(ruler(60)); deck.play(); play(deck, 1); deck.bend(1); play(deck, 0.15); near(deck.speed, 1.035, 0.012); play(deck, 1.2); assert.ok(deck.speed > 1.07 && deck.speed < 1.1); deck.bend(0); play(deck, 0.2); near(deck.speed, 1, 0.001); deck.bend(-1); play(deck, 0.15); assert.ok(deck.speed < 0.98); deck.bend(0);
});

for (const [name, sounds] of [['repetir', (d) => d.speed === 1], ['freno', (d) => d.speed < 0.7], ['atras', (d) => d.speed < 0]]) test(`«${name}» dura mientras se aprieta y la canción no pierde el sitio`, () => {
  const deck = deckWith(ruler(60)); deck.seek(10); deck.play(); play(deck, 1.03); deck.hold(name, true); play(deck, 0.6); assert.ok(sounds(deck), `velocidad ${deck.speed}`); assert.ok(Math.abs(deck.seconds - 11.63) > 0.1, 'no ha cambiado nada'); deck.hold(name, false); play(deck, 0.37); near(deck.seconds, 12, 0.003); near(deck.speed, 1, 0.001);
});
test('dos efectos a la vez: al soltar el último vuelve a su sitio', () => { const deck = deckWith(ruler(60)); deck.play(); play(deck, 4); deck.hold('repetir', true); play(deck, 0.5); deck.hold('atras', true); play(deck, 0.5); deck.hold('repetir', false); play(deck, 0.5); assert.ok(deck.speed < 0); deck.hold('atras', false); play(deck, 0.5); near(deck.seconds, 6, 0.004); });
test('«repetir» repite medio tiempo', () => { const deck = deckWith(clicks(20)); deck.seek(4); deck.play(); play(deck, 0.01); deck.hold('repetir', true); const [L] = play(deck, 2); let hits = 0; for (let i = 0; i < L.length; i += 480) if (peak(L, i, i + 480) > 0.4) hits++; near(hits, 8, 1); });
test('dentro de un bucle, los efectos vuelven dentro del bucle', () => { const deck = deckWith(ruler(60)); deck.seek(4); deck.play(); deck.loopFor(4); play(deck, 1); deck.hold('atras', true); play(deck, 2.5); deck.hold('atras', false); play(deck, 0.02); near(deck.seconds, 4 + (3.52 % 2), 0.004); });

test('cambiar de disco en marcha no chasquea y deja el plato quieto al principio', () => { const deck = deckWith(tone(20)); deck.play(); play(deck, 1); deck.loopFor(4); deck.load(tone(20, { hz: 500 })); const [L] = play(deck, 0.3); assert.ok(jump(L) < 0.06); assert.equal(deck.playing, false); assert.equal(deck.loop, null); assert.equal(deck.seconds, 0); });
test('se puede cargar ya colocado en su entrada', () => { const deck = new Deck(SR); deck.load(ruler(20), { at: 3 }); near(deck.seconds, 3, 1e-9); near(deck.cue / SR, 3, 1e-9); });
test('un poco de velocidad de más no cuesta: medio minuto se calcula en un momento', () => { const deck = deckWith(tone(40)); deck.tempo = 1.03; deck.play(); const t = performance.now(); play(deck, 30); const spent = performance.now() - t; assert.ok(spent < 900, `${spent} ms`); });
