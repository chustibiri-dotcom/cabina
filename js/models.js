// Qué modelos de Venice sirven para cada cosa, qué admite cada uno y cuánto cuesta. Las voces van aparte, en voices.js.
// Todo sale de la lista que Venice ofrece en ese momento: aquí solo se dice cuál va delante y para qué viene bien.
import { speaksIn } from './voices.js';

const SONG = 120, LONGEST = 210; // segundos: lo que dura una canción si no se dice nada y lo más que se pide

/** Lo que se sabe de cada familia, en el orden en que se enseñan. El primero que haya es el recomendado. */
const KNOWN = [
  [/^ace-step/, { cancion: 'Barato, y canta. Tarda de 3 a 5 minutos' }],
  [/^lyria/, { cancion: 'De Google. Llega pronto y decide él la duración' }],
  [/^minimax-music/, { cancion: 'Canta muy bien; decide él la duración' }],
  [/^elevenlabs-sound-effects/, { sonido: 'Efectos, golpes y ambientes de todo tipo' }],
  [/^sonilo.*effects/, { sonido: 'Efectos con licencia de uso comercial' }],
  [/^mmaudio/, { sonido: 'Sencillo y barato' }],
  [/^stable-audio/, { cancion: 'Electrónica y ambientes, sin voz', sonido: 'Ambientes y texturas; mínimo 5 segundos' }],
  [/^sonilo.*music/, { cancion: 'Música con licencia de uso comercial' }],
  [/^elevenlabs-music/, { cancion: 'Música muy cuidada, pero cara' }],
  [/gemini.*tts|tts.*gemini/, { frase: 'Hace caso a lo que le digas, y también canta' }],
  [/^elevenlabs-tts-v[\d-]+-turbo/, { frase: 'Muy natural: grita, susurra y se ríe' }],
  [/^elevenlabs-tts-v/, { frase: 'Como Turbo, con más calidad' }],
  [/minimax-speech/, { frase: 'Voces con mucho carácter' }],
  [/-xai-/, { frase: 'Muchas voces, de tono tranquilo' }],
  [/gradium/, { frase: 'Muy rápido, con pocas voces' }],
  [/elevenlabs-turbo/, { frase: 'Lectura clara. En español, acento latino' }],
  [/^elevenlabs-tts-multilingual/, { frase: 'Lectura tranquila, en 29 idiomas' }],
  [/kokoro/, { frase: 'Casi gratis y sencillo' }],
  [/qwen3/, { frase: 'Solo inglés. Hace caso a lo que le digas' }],
  [/inworld/, { frase: 'Solo inglés, con voces de personaje' }],
  [/chatterbox/, { frase: 'Solo inglés. Tarda unos 20 segundos' }],
];
const OLDER = 'Versión anterior', NEVER = /orpheus|qwen3-0-6b/; // uno no contesta casi nunca; el otro es el pequeño de dos iguales

/** Los de siempre, por si la lista de Venice no llega. */
const USUAL = {
  sonido: { id: 'elevenlabs-sound-effects-v2', name: 'ElevenLabs Sound Effects', min_duration: 1, max_duration: 22, prompt_character_limit: 450, min_prompt_length: 1 },
  frase: {
    id: 'tts-gemini-3-8-flash', name: 'Gemini 3.8 Flash TTS', now: true, pricing: { input: { usd: 56.25 } },
    voices: 'Achernar Achird Algenib Algieba Alnilam Aoede Autonoe Callirrhoe Charon Despina Enceladus Erinome Fenrir Gacrux Iapetus Kore Laomedeia Leda Orus Puck Pulcherrima Rasalgethi Sadachbia Sadaltager Schedar Sulafat Umbriel Vindemiatrix Zephyr Zubenelgenubi'.split(' '),
  },
  cancion: { id: 'ace-step-15', name: 'ACE-Step 1.5', supports_lyrics: true, lyrics_character_limit: 4096, duration_options: [60, 90, 120, 150, 180, 210], min_duration: 60, max_duration: 210, prompt_character_limit: 512, min_prompt_length: 10 },
};

const about = (m, what) => what.test(`${m.id} ${m.name ?? ''} ${m.description ?? ''}`), speaks = (m) => Boolean(m.now || m.pricing?.per_thousand_characters), plays = (m) => !speaks(m) && about(m, /\bmusic|\bsong/i);
/** Si se le puede decir cuánto tiene que durar. */
const timed = (m) => Boolean(m.duration_options?.length || m.max_duration);
/** Si sabe cantar: con la letra aparte o contándosela en la descripción. */
export const sings = (m) => Boolean(m.supports_lyrics) || /\bvocals?\b/i.test(m.description ?? '');
const SERVES = {
  cancion: (m, sung) => plays(m) && (!timed(m) || m.max_duration >= SONG) && (sung ? sings(m) : !m.lyrics_required),
  sonido: (m) => !speaks(m) && timed(m) && about(m, /sound.?effects/i),
  frase: speaks,
};
/** «elevenlabs-music-v2-5» y «elevenlabs-music» son el mismo modelo en dos versiones. La nueva es la última en llegar; si llegaron a la vez, la de número más alto. */
const VERSION = /-v?\d+(-\d+)*(?=-|$)/, family = (id) => id.replace(VERSION, '');
const age = (a, b) => b.created - a.created || (VERSION.exec(b.id)?.[0] ?? '').localeCompare(VERSION.exec(a.id)?.[0] ?? '', 'en', { numeric: true });

/** Los que sirven para algo, cada uno con su nota: primero el recomendado y al final las versiones viejas. `language`: el de la frase. `sung`: si la canción lleva voz. */
export function modelsFor(kind, list, { language = 'es', sung = false } = {}) {
  const useful = list.filter((m) => !NEVER.test(m.id) && SERVES[kind](m, sung) && (kind !== 'frase' || speaksIn(m, language))), old = (m) => useful.some((n) => family(n.id) === family(m.id) && age(n, m) < 0);
  const found = useful.map((m) => { const at = KNOWN.findIndex(([id, notes]) => id.test(m.id) && notes[kind]); return { ...m, old: old(m), rank: at < 0 ? KNOWN.length : at, note: old(m) ? OLDER : KNOWN[at]?.[1][kind] ?? '' }; });
  return found.sort((a, b) => a.old - b.old || a.rank - b.rank || age(a, b)).map(({ old: _, rank, ...m }, i) => ({ ...m, best: i === 0 }));
}

/** El elegido, si Venice lo sigue ofreciendo; si no, el recomendado. Los de voz «-studio» son los mismos por encargo. */
export function chooseModel(kind, list, id, options) {
  const all = list ? modelsFor(kind, list, options) : [], same = id?.replace(/-studio$/, '');
  return all.find((m) => m.id === id) ?? all.find((m) => m.id === same) ?? all[0] ?? { ...USUAL[kind], note: '', best: true };
}

/** Segundos que se le piden, o null si no se le puede decir. */
export function secondsFor(kind, m, { asked } = {}) {
  if (kind === 'frase' || !timed(m)) return null; const want = kind === 'cancion' ? asked ?? SONG : Math.min(8, Math.max(1, Math.round(asked ?? 3)));
  return m.duration_options?.length ? m.duration_options.map(Number).filter((o) => o <= LONGEST).reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)) : Math.min(m.max_duration, Math.max(m.min_duration ?? 1, want));
}

/** Dólares, redondeados al céntimo de arriba como hace Venice, o null si no se sabe. Lo que se dice al momento va por letra y sin redondear. */
export function estimate({ pricing: p }, { seconds, characters }) {
  if (p?.input) return characters ? p.input.usd * characters / 1e6 : null;
  const tier = Object.values(p?.durations ?? {}).find((d) => seconds >= d.min_seconds && seconds <= d.max_seconds);
  const dollars = p?.generation?.usd ?? tier?.usd ?? (characters ? p?.per_thousand_characters?.usd * characters / 1000 : p?.per_second?.usd * seconds);
  return dollars > 0 ? Math.max(1, Math.ceil(dollars * 100 - 1e-6)) / 100 : null;
}
