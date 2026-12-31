import test from 'node:test';
import assert from 'node:assert/strict';
import { modelsFor, chooseModel, secondsFor, estimate, sings } from '../js/models.js';
import { voicesFor, waysFor } from '../js/voices.js';
import { realModels as real } from './helpers.mjs';

const ids = (kind, list = real, options) => modelsFor(kind, list, options).map((m) => m.id), named = (id) => real.find((m) => m.id === id);

test('de lo que Venice ofrece salen los que sirven para cada cosa, con el recomendado el primero', () => {
  assert.deepEqual(ids('cancion'), ['ace-step-15', 'lyria-3-pro', 'minimax-music-v26', 'stable-audio-25', 'sonilo-v1-1-music', 'elevenlabs-music-v2-5', 'minimax-music-v25', 'elevenlabs-music-v2', 'elevenlabs-music']);
  assert.deepEqual(ids('sonido'), ['elevenlabs-sound-effects-v2', 'sonilo-v1-1-sound-effects', 'mmaudio-v2-text-to-audio', 'stable-audio-25']);
  assert.equal(ids('frase')[0], 'tts-gemini-3-8-flash'); assert.ok(ids('frase', real, { language: 'en' }).includes('tts-inworld-1-5-max') && !ids('frase').includes('tts-inworld-1-5-max'));
});

test('para una canción cantada solo salen los que cantan', () => {
  const list = ids('cancion', real, { sung: true }); assert.deepEqual(list, ['ace-step-15', 'lyria-3-pro', 'minimax-music-v26', 'elevenlabs-music-v2-5', 'minimax-music-v25', 'minimax-music-v2', 'elevenlabs-music-v2']);
  assert.ok(sings(named('ace-step-15')) && sings(named('lyria-3-pro')) && !sings(named('stable-audio-25')) && !sings(named('elevenlabs-music'))); assert.ok(!ids('cancion').includes('minimax-music-v2'), 'sin letra no trabaja');
});

test('no sale nada que no sirva, y ninguno sin explicar', () => {
  const all = ['cancion', 'sonido', 'frase'].flatMap((kind) => modelsFor(kind, real)); for (const id of ['elevenlabs-voice-changer', 'seed-audio-1-0']) assert.ok(!all.some((m) => m.id === id), id); for (const m of [...all, ...modelsFor('cancion', real, { sung: true })]) assert.ok(m.note.length > 5 && m.note.length <= 52, `${m.id}: «${m.note}»`);
  assert.deepEqual(modelsFor('cancion', real).map((m) => m.best), modelsFor('cancion', real).map((_, i) => i === 0));
});

test('un modelo nuevo sale solo donde encaja, aunque la app no lo conozca', () => {
  const fresh = [{ id: 'nuevo-1', created: 9e9, name: 'Nuevo', description: 'Next generation music and songs.', pricing: { per_second: { usd: 0.001 } }, min_duration: 5, max_duration: 240 }, { id: 'corto-1', created: 9e9, name: 'Corto', description: 'Short music clips.', pricing: { per_second: { usd: 0.001 } }, min_duration: 5, max_duration: 60 }, { id: 'ruido-1', created: 9e9, name: 'Ruido', description: 'Sound effects from text.', pricing: { generation: { usd: 0.02 } }, min_duration: 1, max_duration: 10 }], list = [...real, ...fresh];
  assert.ok(ids('cancion', list).includes('nuevo-1')); assert.ok(!ids('cancion', list).includes('corto-1'), 'un minuto no da para mezclar'); assert.ok(ids('sonido', list).includes('ruido-1') && !ids('cancion', list).includes('ruido-1')); assert.equal(ids('cancion', list)[0], 'ace-step-15');
});

test('se usa el elegido; si Venice lo retira, el recomendado; y sin lista, el de siempre', () => {
  assert.equal(chooseModel('cancion', real, 'lyria-3-pro').id, 'lyria-3-pro'); assert.equal(chooseModel('cancion', real, 'ya-no-existe').id, 'ace-step-15'); assert.equal(chooseModel('cancion', real, 'stable-audio-25', { sung: true }).id, 'ace-step-15', 'no canta'); assert.equal(chooseModel('frase', real, 'tts-minimax-speech-02-hd-studio').id, 'tts-minimax-speech-02-hd'); assert.equal(chooseModel('frase', real, 'tts-inworld-1-5-max', { language: 'es' }).id, 'tts-gemini-3-8-flash');
  for (const [kind, id] of [['cancion', 'ace-step-15'], ['sonido', 'elevenlabs-sound-effects-v2'], ['frase', 'tts-gemini-3-8-flash']]) {
    const usual = chooseModel(kind, null), now = chooseModel(kind, real); assert.equal(usual.id, id); assert.equal(now.id, id); for (const key of ['supports_lyrics', 'lyrics_character_limit', 'min_duration', 'max_duration', 'duration_options', 'prompt_character_limit', 'min_prompt_length', 'now']) if (now[key] !== undefined && kind !== 'frase') assert.deepEqual(usual[key] ?? false, now[key], `${id}: ${key}`); assert.deepEqual(voicesFor(usual), voicesFor(now)); assert.deepEqual(waysFor(usual), waysFor(now));
  }
});

test('cuánto se pide a cada uno', () => {
  assert.equal(secondsFor('cancion', named('ace-step-15'), {}), 120); assert.equal(secondsFor('cancion', named('ace-step-15'), { asked: 180 }), 180); assert.equal(secondsFor('cancion', named('stable-audio-25'), { asked: 200 }), 190); assert.equal(secondsFor('cancion', named('lyria-3-pro'), { asked: 120 }), null, 'decide él');
  assert.equal(secondsFor('sonido', named('elevenlabs-sound-effects-v2'), {}), 3); assert.equal(secondsFor('sonido', named('elevenlabs-sound-effects-v2'), { asked: 40 }), 8); assert.equal(secondsFor('sonido', named('stable-audio-25'), { asked: 1 }), 5); assert.equal(secondsFor('frase', named('elevenlabs-tts-v4'), { asked: 3 }), null);
});

test('el precio sale de la lista y se redondea al céntimo, como hace Venice', () => {
  const cost = (id, size) => estimate(named(id), size); assert.equal(cost('ace-step-15', { seconds: 120 }), 0.05); assert.equal(cost('ace-step-15', { seconds: 180 }), 0.07); assert.equal(cost('lyria-3-pro', { seconds: null }), 0.1); assert.equal(cost('elevenlabs-music-v2-5', { seconds: 120 }), 1.38); assert.equal(cost('elevenlabs-sound-effects-v2', { seconds: 3 }), 0.01); assert.equal(cost('elevenlabs-tts-v4-turbo', { characters: 40 }), 0.01); assert.equal(estimate({ id: 'x' }, { seconds: 3 }), null);
  assert.ok(Math.abs(cost('tts-gemini-3-8-flash', { characters: 93 }) - 0.00523125) < 1e-9);
});
