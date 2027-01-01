// Qué se le pide a Venice para que lo que llegue sirva para pinchar: el tempo clavado, el tono que haga falta y una duración razonable.
// A cada modelo se le pide solo lo que admite (js/models.js): Venice rechaza la petición si sobra un campo.
import { toEnglish } from './translate.js';
import { suggestIcon, isIcon, ICONS } from './icons.js';
import { lineName } from './venice.js';
import { modelsFor, chooseModel, secondsFor, estimate } from './models.js';
import { delivery, isEnglish, readHow, tells, voiceIn } from './voices.js';

const NOTES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], TONGUES = { es: 'Spanish', en: 'English' };
const LIMIT = 450, LYRICS = 1500, KINDS = ['cancion', 'sonido', 'frase'], TRIES = 3; // veces que se pide la lista de modelos si llega incompleta

const IDEAS = {
  cancion: ['House alegre de playa', 'Hip hop reggae con vientos', 'Techno oscuro', 'Reguetón de verano', 'Hip hop de los noventa', 'Trap con piano', 'Disco funk de los setenta', 'Drill con violines', 'Drum and bass espacial', 'Phonk de carreras', 'Electro de videojuego', 'Hip hop lo-fi para la lluvia'],
  sonido: ['Bocina de discoteca', 'Cohete que despega', 'Público enloquecido', 'Rayo láser', 'Golpe de cine', 'Disco que frena', 'Moneda de videojuego', 'Trueno'],
  frase: { es: ['¡Manos arriba!', 'DJ Nico en la cabina', '¿Estáis listos?', '¡Que no pare la fiesta!', 'Tres, dos, uno…', 'Una más y nos vamos', '¡Subid el volumen!'], en: ["Let's go!", 'Put your hands up', 'Make some noise!', 'Are you ready?', 'Turn it up', 'Three, two, one, go', 'Drop the beat'] },
};
/** Con qué empezar si no se te ocurre nada. */
export const ideasFor = (kind, language = 'es') => IDEAS[kind][language] ?? IDEAS[kind];

const TEMPOS = [[/dembow|perreo|reg+a?e?ton|regueton/, 95], [/techno|tecno/, 132], [/drum ?(and|n|&) ?bass|\bdnb\b|jungle/, 174], [/old ?school|vieja escuela|break ?dance/, 112], [/phonk/, 130], [/drill/, 142], [/g ?-?funk|costa oeste|west coast/, 95], [/lo ?-?fi/, 82], [/hip ?-?hop|\brap\b|boom ?bap/, 92], [/trap|dubstep/, 140], [/trance/, 138], [/reg+ae|\bdub\b|\bska\b/, 76], [/funk/, 112], [/salsa|cumbia|rumba/, 100], [/rock|electro/, 128], [/\bpop\b/, 118]];
/** El tempo de siempre de cada estilo, por si nadie lo dice. */
export function tempoOf(text) { const plain = String(text).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); return TEMPOS.find(([what]) => what.test(plain))?.[1] ?? 124; }

const string = { type: 'string' }, shape = (properties) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const NAME = '"name": a label in natural Spanish, 1 to 3 words, at most 20 characters, only the first letter uppercase, such as "Luna alta" or "Bocinazo".';
const JOBS = {
  cancion: ({ write, language }) => ({ tokens: write ? 900 : 400, system: `You turn a short request, usually in Spanish, into settings for a music generator. The track is for a young DJ, ten years old or older, who will mix it with others. Reply with one JSON object and nothing else:
- "prompt": in English, 12 to 40 words: genre, mood, drums, bass, main instruments and production style. Never mention tempo, key, length or vocals. Never name artists, brands or existing songs: describe the style instead.
- "bpm": the tempo they ask for or, if they do not say, the usual one for that genre, as a whole number.
- ${NAME}${write ? `
- "lyrics": original lyrics in ${TONGUES[language]}, fun, danceable and suitable for a ten-year-old, never copied from an existing song. Exactly this shape: a line "[Verse]", four short lines, a line "[Chorus]", four short catchy lines, a line "[Verse]", four short lines, a line "[Chorus]" and the same four lines.` : ''}`, schema: shape({ prompt: string, bpm: { type: 'number' }, name: string, ...(write && { lyrics: string }) }) }),
  sonido: () => ({ tokens: 400, system: `You turn a short request, usually in Spanish, into settings for a sound-effect generator. A young DJ will fire the sound from a button while music plays. Reply with one JSON object and nothing else:
- "prompt": in English, 6 to 30 words: what makes the sound, how it evolves and the recording style. It must start immediately. If they want someone to say words, quote them in their original language.
- ${NAME}
- "icon": the one from this list that best shows it: ${ICONS.map((i) => i.id).join(', ')}.
- "seconds": natural length, a whole number from 1 to 8. A hit is 1 or 2.`, schema: shape({ prompt: string, name: string, icon: string, seconds: { type: 'number' } }) }),
};

/** Lo que se le pregunta al modelo de texto antes de decir una frase: la traducción, cómo decirla, o las dos cosas de una vez. */
const SAY = '- "say": the line, translated into the short, natural English a native would shout, sing or say on a stage. Same meaning, similar length, same energy and punctuation. If it is already in English, copy it exactly.';
const HOW = `- "how": 6 to 30 words in English, telling the actor how to say it, from the "how" they give you, usually in Spanish: kind of voice, emotion, pace and volume. Say only what they ask for and what clearly goes with it. Never quote the line. If they want an accent, write "The speaker was born and raised in <place> and talks exactly like the locals". If they want it sung or rapped, add "Never spoken".
- "tag": the same in 1 to 5 plain English words, such as "drunk pirate, slurred".
- "accent": true if they ask for an accent, a nationality or a place of origin.`;
const actor = ({ translate, direct }) => ({ system: `You prepare a line for a voice actor. Reply with one JSON object and nothing else:\n${[translate && SAY, direct && HOW].filter(Boolean).join('\n')}`, schema: shape({ ...(translate && { say: string }), ...(direct && { how: string, tag: string, accent: { type: 'boolean' } }) }) });
const written = (x) => (typeof x === 'string' && x.trim() ? x.trim() : null);

const tidy = (name, fallback) => { const words = String(name || fallback).replace(/["«»“”¡!¿?.,;:]+/g, ' ').trim().split(/\s+/); let out = ''; for (const w of words) { const next = out ? `${out} ${w}` : w; if (next.length > 24) break; out = next; } out ||= words[0].slice(0, 24) || 'Sonido'; return out.charAt(0).toUpperCase() + out.slice(1); };

/** La letra, con su primera etiqueta: así el modelo sabe que hay que cantarla. */
const tagged = (lyrics) => (/^\s*\[/.test(lyrics) ? lyrics.trim() : `[Verse]\n${lyrics.trim()}`);
/** La descripción de una canción. Lo que no puede faltar va al final; si no cabe todo, se recorta lo demás. */
function songPrompt(m, { prompt, bpm, match, sung, language, lyrics }) {
  const key = match?.key === null || match?.key === undefined ? '' : `, key of ${NOTES[match.key]} ${match.minor ? 'minor' : 'major'}`, told = sung && !m.supports_lyrics, end = `, ${bpm} BPM${key}, steady beat made for DJ mixing, drums-only intro and outro, ${sung ? `vocals in ${TONGUES[language]}` : 'instrumental, no vocals'}`, words = told ? `. Lyrics:\n${lyrics}` : '';
  return prompt.replace(/[.\s]+$/, '').slice(0, Math.min(told ? 2600 : 512, m.prompt_character_limit ?? 512) - end.length - words.length) + end + words;
}

export function createAi({ venice, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  let list;
  /** La lista de Venice. Alguna vez llega a medias: se pregunta otra vez, y solo se recuerda si está completa. */
  function load() {
    const ask = async () => { for (let attempt = 1; ; attempt++) { const all = await venice.models() ?? []; if (KINDS.every((kind) => modelsFor(kind, all).length)) return all; if (attempt === TRIES) throw new Error('Venice no ha dado su lista de modelos. Prueba otra vez.'); await wait(800); } };
    list ??= ask().catch((error) => { list = undefined; throw error; }); return list;
  }
  /** El modelo que se va a usar. Sin lista vale el de siempre, salvo que se haya elegido otro: entonces se dice, y no se gasta en uno que no se ha pedido. */
  async function find(kind, id, options) {
    try { return chooseModel(kind, await load(), id, options); } catch (error) { const usual = chooseModel(kind, null); if (id && id !== usual.id) throw error; return usual; }
  }

  /** Pide ayuda para redactar; si no llega, se usa lo que ha escrito la persona. Sin clave o sin saldo no se sigue. */
  async function plan(kind, text, options = {}) {
    const local = { prompt: `${toEnglish(text).text}. ${text}`, name: tidy(text), icon: suggestIcon(text), seconds: 3, bpm: tempoOf(text), lyrics: null }, { system, schema, tokens } = JOBS[kind](options);
    try {
      const found = await venice.ask(system, schema, text, { tokens });
      return { ...local, ...found, prompt: typeof found?.prompt === 'string' && found.prompt.trim().length > 2 ? found.prompt.trim() : local.prompt, name: tidy(found?.name, text), icon: isIcon(found?.icon) ? found.icon : local.icon, bpm: found?.bpm >= 60 && found.bpm <= 190 ? Math.round(found.bpm) : local.bpm, lyrics: written(found?.lyrics) };
    } catch (error) { if (error.kind === 'key' || error.kind === 'balance') throw error; return local; }
  }

  /** Lo que hay que saber antes de decir una frase: { say, told }. Solo se pregunta si hace falta traducir o si se ha escrito una manera propia. */
  async function rehearse(m, { text, language, how }) {
    const { own } = readHow(how), translate = language === 'en' && !isEnglish(text), direct = Boolean(own && tells(m)); if (!translate && !direct) return { say: text, told: null };
    const cannot = () => new Error('No he podido traducirla. Prueba otra vez, o escríbela en inglés.'); let found = null;
    try { const { system, schema } = actor({ translate, direct }); found = await venice.ask(system, schema, JSON.stringify({ line: text, ...(direct && { how }) })); } catch (error) { if (error.kind === 'key' || error.kind === 'balance') throw error; }
    if (translate && !written(found?.say)) throw cannot(); // ni se cobra ni se dice en el idioma que no es
    const told = !direct ? null : written(found?.how) ? { how: written(found.how), tag: written(found.tag), accent: found.accent === true } : { how: tells(m) === 'prompt' ? how : '', tag: toEnglish(own).text, accent: /acento|accent/i.test(own) };
    return { say: translate ? written(found.say) : text, told };
  }

  const timed = (length) => length !== null && { duration_seconds: length };
  /** Venice no admite descripciones muy cortas en algunos modelos, ni demasiado largas en otros. */
  const fitted = (text, m) => (text.length < (m.min_prompt_length ?? 1) ? `${text}, clean isolated sound` : text).slice(0, m.prompt_character_limit ?? LIMIT);

  /** Precio en dólares: el oficial o, si no llega, el de la lista. Null si no se sabe. */
  async function price({ kind, text = '', seconds: asked, how, language, accent, sung, model }) {
    const m = await find(kind, model, { language, sung }), length = secondsFor(kind, m, { asked }), { way } = readHow(how), characters = kind !== 'frase' ? null : Math.max(1, m.now ? text.trim().length : delivery(m, { say: text.trim(), language, way, accent }).prompt.length);
    if (m.now) return estimate(m, { characters });
    return await venice.quote({ model: m.id, ...(characters && { character_count: characters }), ...timed(length) }) ?? estimate(m, { seconds: length, characters });
  }

  /**
   * Una frase. Lo que contesta al momento se devuelve sin pedir, en `speech`; lo demás se encarga aquí.
   * `said`: lo que va a decir, que puede ser una traducción. `made`: con qué se ha hecho, para poder pedir otra.
   */
  async function phrase({ text: typed, language = 'es', how = '', accent = null, voice: wanted, model }) {
    const m = await find('frase', model, { language }), text = typed.trim(), voice = voiceIn(m, language, wanted), { way } = readHow(how), { say, told } = await rehearse(m, { text, language, how });
    const body = { model: m.id, ...(voice && { voice }), ...delivery(m, { say, language, way, accent, told }) }, sound = { name: lineName(say), icon: 'speaking-head', color: 'p', voice: true, made: { kind: 'frase', text, language, how, accent, voice } };
    return { ...(m.now ? { speech: body } : { job: await venice.queue(body) }), said: say, sound };
  }

  /** Una canción. `match`: { bpm, key, minor } de la que tiene que combinar. `sung`: con voz; si no se da la letra, la escribe la IA. */
  async function song({ text, seconds: asked, match, sung = false, lyrics = '', language = 'es', model }) {
    const m = await find('cancion', model, { sung }), own = lyrics.trim().length >= 10 ? lyrics : null, idea = await plan('cancion', text, { write: sung && !own, language });
    if (sung && !own && !idea.lyrics) throw new Error('No he podido escribir la letra. Prueba otra vez, o escríbela tú.'); // ni se encarga ni se cobra
    const words = sung ? tagged(own ?? idea.lyrics).slice(0, Math.min(LYRICS, m.lyrics_character_limit ?? LYRICS)) : null, bpm = match?.bpm ? Math.round(match.bpm) : idea.bpm, length = secondsFor('cancion', m, { asked });
    const job = await venice.queue({ model: m.id, prompt: songPrompt(m, { prompt: idea.prompt, bpm, match, sung, language, lyrics: words }), ...timed(length), ...(sung && m.supports_lyrics && { lyrics_prompt: words }), ...(!sung && m.supports_force_instrumental && { force_instrumental: true }) });
    return { job, song: { name: idea.name, asked: bpm, made: { text, model: m.name } } };
  }

  /** Encarga algo (aquí se cobra) y dice qué será cuando llegue: { job, song }, { job, sound } o, si contesta al momento, { speech, sound }. */
  async function order({ kind, text, seconds: asked, model, ...rest }) {
    if (kind === 'frase') return phrase({ text, model, ...rest }); if (kind === 'cancion') return song({ text, seconds: asked, model, ...rest });
    const m = await find('sonido', model), idea = await plan('sonido', text), job = await venice.queue({ model: m.id, prompt: fitted(idea.prompt, m), ...timed(secondsFor('sonido', m, { asked: asked ?? idea.seconds })) });
    return { job, sound: { name: idea.name, icon: idea.icon, made: { kind, text, ...(asked && { seconds: asked }) } } };
  }

  /** Los modelos que sirven para algo, con el recomendado el primero. Falla si Venice no contesta. */
  const models = async (kind, options) => modelsFor(kind, await load(), options);

  return { models, price, order };
}
