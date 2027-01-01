import test from 'node:test';
import assert from 'node:assert/strict';
import { fitsWith, filterSongs } from '../js/browse.js';

const S = (id, bpm, key, minor, more = {}) => ({ id, name: id, bpm, key, minor, source: 'casa', ...more }), neon = S('neon', 126, 9, true), sat = S('sat', 124, 4, true), costa = S('costa', 98, 5, false), cohete = S('cohete', 174, 11, true), half = S('half', 87, 11, true), raro = S('raro', null, null, null);
test('combinan las que tienen un tempo parecido y un tono que se lleva bien', () => {
  assert.equal(fitsWith(neon, sat), 'todo'); assert.equal(fitsWith(neon, costa), null, 'demasiado lentas'); assert.equal(fitsWith(cohete, half), 'todo', 'la mitad de tempo también vale'); assert.equal(fitsWith(neon, S('x', 126, 3, true)), 'ritmo', 'el tempo sí, el tono no'); assert.equal(fitsWith(neon, S('y', 126, null, null)), 'ritmo', 'sin tono, solo el tempo'); assert.equal(fitsWith(neon, raro), null); assert.equal(fitsWith(null, sat), null);
});
test('el tono cuenta con lo que cambia al igualar los tempos', () => { const up = S('up', 119, 8, true); assert.equal(fitsWith(neon, up), 'todo', 'al subirla de 119 a 126 pasa de La♭ m a La m'); });
test('los filtros de la maleta', () => {
  const rap = S('rap', 90, 4, true, { family: 'hiphop' }), mia = { ...S('mia', 100, 0, false), source: 'archivo' }, all = [mia, neon, sat, costa]; assert.deepEqual(filterSongs([...all, rap], 'hiphop').map((s) => s.id), ['rap'], 'solo el hip hop'); assert.deepEqual(filterSongs(all, 'todas').map((s) => s.id), ['mia', 'neon', 'sat', 'costa']); assert.deepEqual(filterSongs(all, 'mias').map((s) => s.id), ['mia']); assert.deepEqual(filterSongs(all, 'combinan', neon).map((s) => s.id), ['sat'], 'sin contarse a sí misma'); assert.deepEqual(filterSongs([S('r', 126, 3, true), sat], 'combinan', neon).map((s) => s.id), ['sat', 'r'], 'primero las que combinan del todo');
});
