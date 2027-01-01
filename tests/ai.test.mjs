import test from 'node:test';
import assert from 'node:assert/strict';
import { createAi, ideasFor, tempoOf } from '../js/ai.js';
import { modelsFor } from '../js/models.js';
import { isEnglish } from '../js/voices.js';
import { realModels, complaints } from './helpers.mjs';

/** Venice de mentira, con su lista de modelos de verdad: apunta lo que se pide. */
function fake(plan, { fail, models = async () => realModels } = {}) {
  const orders = [], quotes = [], questions = [], asked = [], systems = [], venice = {
    ask: async (system, schema, text) => { systems.push(system); questions.push(text); asked.push(schema.properties); if (fail) throw Object.assign(new Error('x'), { kind: fail }); return plan; },
    quote: async (body) => { quotes.push(body); return body.character_count ? 0.01 : body.duration_seconds ? body.duration_seconds * 0.0023 : 0.1; }, models, queue: async (body) => { orders.push(body); return { model: body.model, queue_id: `q${orders.length}` }; },
  };
  return { ai: createAi({ venice, wait: async () => {} }), orders, quotes, questions, asked, systems };
}
const LYRICS = '[Verse]\nBailando bajo la luna\nla noche es nuestra otra vez\n[Chorus]\nSube, sube, sube\nque no pare de crecer', idea = { prompt: 'deep house with warm bass and airy pads', name: 'Luna alta', bpm: 122, lyrics: LYRICS };

test('una canción se pide con su tempo, para mezclarla y sin voz', async () => {
  const { ai, orders, questions } = fake(idea), { job, song } = await ai.order({ kind: 'cancion', text: 'algo tranquilo para bailar' }); assert.equal(questions.length, 1); assert.deepEqual(job, { model: 'ace-step-15', queue_id: 'q1' }); const [order] = orders;
  assert.equal(order.model, 'ace-step-15'); assert.equal(order.duration_seconds, 120); assert.match(order.prompt, /deep house/); assert.match(order.prompt, /122 BPM/); assert.match(order.prompt, /no vocals/); assert.match(order.prompt, /steady/i); assert.ok(order.prompt.length <= 512); assert.deepEqual(complaints(order), []);
  assert.deepEqual(song, { name: 'Luna alta', asked: 122, made: { text: 'algo tranquilo para bailar', model: 'ACE-Step 1.5' } });
});

test('para que combine con un plato manda su tempo y su tono', async () => {
  const { ai, orders } = fake({ ...idea, bpm: 90 }), { song } = await ai.order({ kind: 'cancion', text: 'techno', match: { bpm: 126.4, key: 9, minor: true } }); assert.match(orders[0].prompt, /126 BPM/); assert.match(orders[0].prompt, /key of A minor/); assert.equal(song.asked, 126);
});

test('cantada: con la letra que se escriba o, si no hay, con la que escribe la IA', async () => {
  const own = fake(idea); await own.ai.order({ kind: 'cancion', text: 'reguetón', sung: true, lyrics: 'Mi perro se llama Rayo\ny corre más que un tren' }); assert.match(own.orders[0].lyrics_prompt, /Mi perro se llama Rayo/); assert.ok(!('lyrics' in own.asked[0]), 'no se pide otra letra'); assert.doesNotMatch(own.orders[0].prompt, /no vocals/); assert.match(own.orders[0].prompt, /Spanish/); assert.deepEqual(complaints(own.orders[0]), []);
  const ia = fake(idea); await ia.ai.order({ kind: 'cancion', text: 'reguetón', sung: true }); assert.equal(ia.orders[0].lyrics_prompt, LYRICS); assert.ok('lyrics' in ia.asked[0]); assert.match(ia.systems[0], /ten|10/); assert.deepEqual(complaints(ia.orders[0]), []);
  const english = fake({ ...idea, lyrics: '[Chorus]\nUp, up, up all night' }); await english.ai.order({ kind: 'cancion', text: 'house', sung: true, language: 'en' }); assert.match(english.systems[0], /English/); assert.match(english.orders[0].prompt, /in English/);
});

test('si no se ha podido escribir la letra, se dice y no se cobra', async () => {
  for (const [plan, options] of [[{ ...idea, lyrics: '' }], [null, { fail: 'busy' }]]) { const s = fake(plan, options); await assert.rejects(s.ai.order({ kind: 'cancion', text: 'rap', sung: true }), /letra/); assert.equal(s.orders.length, 0); }
  const own = fake(null, { fail: 'busy' }); await own.ai.order({ kind: 'cancion', text: 'rap', sung: true, lyrics: 'Una rima corta que rima' }); assert.equal(own.orders.length, 1, 'con la suya sí');
});

test('a cada modelo se le pide solo lo que admite, y lo mismo al preguntar el precio', async () => {
  for (const sung of [false, true]) for (const { id } of modelsFor('cancion', realModels, { sung })) for (const plan of [idea, { ...idea, prompt: 'x '.repeat(500), lyrics: 'la la la '.repeat(900) }]) for (const seconds of [120, 180]) for (const match of [undefined, { bpm: 95, key: 3, minor: false }]) {
    const { ai, orders, quotes } = fake(plan), order = { kind: 'cancion', text: 'una canción', model: id, sung, seconds, match }, what = `${id} · ${sung} · ${seconds}`; await ai.order(order); await ai.price(order); assert.equal(orders[0].model, id, what); assert.deepEqual(complaints(orders[0]), [], what); assert.deepEqual(complaints(quotes[0], { quote: true }), [], `precio: ${what}`); assert.equal(quotes[0].duration_seconds, orders[0].duration_seconds); assert.match(orders[0].prompt, /\d+ BPM/, what);
    if (!sung) assert.ok(orders[0].force_instrumental || /no vocals/.test(orders[0].prompt), what); if (sung && !orders[0].lyrics_prompt) assert.match(orders[0].prompt, /lyrics/i, `${what}: la letra va en la descripción`);
  }
  for (const { id } of modelsFor('sonido', realModels)) for (const prompt of ['gong', 'x'.repeat(900)]) { const { ai, orders, quotes } = fake({ prompt, name: 'Gong', icon: 'bell', seconds: 2 }); await ai.order({ kind: 'sonido', text: 'un gong', model: id }); await ai.price({ kind: 'sonido', text: 'un gong', model: id }); assert.deepEqual(complaints(orders[0]), [], id); assert.deepEqual(complaints(quotes[0], { quote: true }), [], id); }
});

test('sin ayuda para redactar, la canción se pide igual con el tempo de su estilo; sin clave o sin saldo, no', async () => {
  const { ai, orders } = fake(null, { fail: 'busy' }), { song } = await ai.order({ kind: 'cancion', text: 'reguetón de verano' }); assert.match(orders[0].prompt, /reggaeton/i); assert.equal(song.asked, 95); assert.equal(song.name, 'Reguetón de verano');
  for (const kind of ['key', 'balance']) { const bad = fake(null, { fail: kind }); await assert.rejects(bad.ai.order({ kind: 'cancion', text: 'house' }), { kind }); assert.equal(bad.orders.length, 0); } assert.deepEqual(['drum and bass', 'Tecno duro', 'hip hop', 'house', 'no sé'].map(tempoOf), [174, 132, 92, 124, 124]);
  assert.deepEqual(['hip hop reggae', 'hip hop de la vieja escuela', 'breakdance', 'phonk', 'G-funk de la costa oeste', 'hip hop lo-fi', 'drill', 'rap flamenco', 'reggae'].map(tempoOf), [92, 112, 112, 130, 95, 82, 142, 92, 76], 'cada hip hop, a su paso');
  const odd = fake({ ...idea, bpm: 900 }); assert.equal((await odd.ai.order({ kind: 'cancion', text: 'trap' })).song.asked, 140, 'un tempo imposible no vale');
});

test('un sonido dura lo que toca y llega con nombre y dibujo', async () => {
  const { ai, orders } = fake({ prompt: 'airhorn blast', name: 'Bocinazo', icon: 'megaphone', seconds: 40 }), { sound, job } = await ai.order({ kind: 'sonido', text: 'bocina' }); assert.ok(orders[0].duration_seconds <= 8); assert.equal(job.queue_id, 'q1'); assert.equal(sound.name, 'Bocinazo'); assert.equal(sound.icon, 'megaphone'); assert.deepEqual(sound.made, { kind: 'sonido', text: 'bocina' });
});

const say = async (order, plan = idea, options) => { const { ai, ...seen } = fake(plan, options), made = await ai.order({ kind: 'frase', text: '¡DJ Nico en la cabina!', ...order }); return { ...made, ...seen }; };
test('una frase se dice al momento, a la manera elegida y sin tocar el texto', async () => {
  const { speech, sound, orders, questions, said } = await say({ how: 'Gritando' }); assert.equal(orders.length, 0); assert.equal(questions.length, 0); assert.equal(speech.input, '¡DJ Nico en la cabina!'); assert.match(speech.prompt, /shouting/); assert.equal(said, '¡DJ Nico en la cabina!'); assert.equal(sound.voice, true); assert.equal(sound.name, 'DJ Nico en la cabina'); assert.equal(sound.icon, 'speaking-head');
  const en = await say({ language: 'en' }, { say: 'DJ Nico in the booth!' }); assert.equal(en.speech.input, 'DJ Nico in the booth!'); assert.equal(en.said, 'DJ Nico in the booth!'); await assert.rejects(say({ language: 'en' }, {}), /traducir/);
  const own = await say({ how: 'como un pirata' }, { how: 'Rowdy pirate.', tag: 'pirate', accent: false }); assert.match(own.speech.prompt, /rowdy pirate/); const eleven = await say({ model: 'elevenlabs-tts-v4-turbo', how: 'Gritando' }); assert.match(eleven.orders[0].prompt, /^\[shouting\]/); assert.equal(eleven.job.queue_id, 'q1');
});

test('si la lista llega a medias se pide otra vez; si no llega, el de siempre, salvo que se haya elegido otro', async () => {
  let n = 0; const half = fake(idea, { models: async () => (++n === 1 ? realModels.filter((m) => m.now) : realModels) }); assert.ok((await half.ai.models('cancion')).length > 3); assert.equal(n, 2);
  const none = fake(idea, { models: async () => { throw new Error('x'); } }); await none.ai.order({ kind: 'cancion', text: 'house' }); assert.equal(none.orders[0].model, 'ace-step-15'); await assert.rejects(none.ai.order({ kind: 'cancion', text: 'house', model: 'lyria-3-pro' }));
});

test('hay ideas para cada cosa, en su idioma', () => { for (const kind of ['cancion', 'sonido']) assert.ok(ideasFor(kind).length >= 6); assert.ok(ideasFor('cancion').filter((x) => /hip hop|trap|drill|phonk/i.test(x)).length >= 5, 'hip hop de varios tipos'); assert.ok(ideasFor('frase', 'en').every(isEnglish)); assert.ok(ideasFor('frase', 'es').length >= 6); });
