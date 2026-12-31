// Canciones de mentira para probar los platos, medidas de sonido y la lista de modelos de Venice.
import { readFileSync } from 'node:fs';
import { createVenice } from '../js/venice.js';
import { estimate } from '../js/models.js';

export const SR = 48000;
const whole = (n, f) => Int16Array.from({ length: n }, (_, i) => Math.round(f(i)));

/** Una canción que dice por dónde va: el canal izquierdo es la muestra dentro de su bloque y el derecho, el bloque. */
export const RULER = 16384;
export const ruler = (seconds, { sr = SR, bpm = 120, from = 0 } = {}) => ({ left: whole(seconds * sr, (i) => i % RULER), right: whole(seconds * sr, (i) => Math.floor(i / RULER)), sr, bpm, from });
/** De lo que sale por los altavoces a la muestra que se estaba leyendo. */
export const placeOf = (l, r) => Math.round(r * 32768) * RULER + l * 32768;

export const tone = (seconds, { sr = SR, hz = 220, level = 0.5, bpm = 120, from = 0 } = {}) => { const x = whole(seconds * sr, (i) => Math.sin(2 * Math.PI * hz * i / sr) * level * 32767); return { left: x, right: x, sr, bpm, from }; };
/** Un golpe seco en cada tiempo. */
export const clicks = (seconds, { sr = SR, bpm = 120, from = 0 } = {}) => { const x = new Int16Array(seconds * sr); for (let b = 0; from + b * 60 / bpm < seconds; b++) { const at = Math.round((from + b * 60 / bpm) * sr); for (let i = 0; i < 400 && at + i < x.length; i++) x[at + i] = 26000 * Math.exp(-i / 60) * Math.cos(i / 6); } return { left: x, right: x, sr, bpm, from }; };

/** Toca un plato (o lo que tenga `render`) en trozos de 128, como el navegador. `each(segundos)`: lo que se hace entre trozo y trozo. */
export function play(unit, seconds, each) {
  const n = Math.round(seconds * SR), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i += 128) { each?.(i / SR, i); const size = Math.min(128, n - i); unit.render(L.subarray(i, i + size), R.subarray(i, i + size), size); }
  return [L, R];
}
export const rms = (x, from = 0, to = x.length) => { let s = 0; for (let i = from; i < to; i++) s += x[i] ** 2; return Math.sqrt(s / Math.max(1, to - from)); };
export const peak = (x, from = 0, to = x.length) => { let p = 0; for (let i = from; i < to; i++) p = Math.max(p, Math.abs(x[i])); return p; };
/** El mayor salto entre dos muestras seguidas: un chasquido se nota aquí. */
export const jump = (x, from = 1, to = x.length) => { let p = 0; for (let i = Math.max(1, from); i < to; i++) p = Math.max(p, Math.abs(x[i] - x[i - 1])); return p; };
export const db = (x) => 20 * Math.log10(x || 1e-9);
export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
/** Fuerza de una frecuencia en un trozo (Goertzel, con ventana). */
export function strength(x, freq, sr = SR, from = 0, to = x.length) {
  const n = to - from; let re = 0, im = 0;
  for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), a = 2 * Math.PI * freq * i / sr; re += w * x[from + i] * Math.cos(a); im += w * x[from + i] * Math.sin(a); }
  return 2 * Math.hypot(re, im) / n * 2;
}
/** Frecuencia fundamental por autocorrelación, para sonidos de una sola nota. */
export function pitch(x, sr = SR, low = 25, high = 1600) {
  const n = Math.min(x.length, 8192), max = Math.min(n >> 1, Math.floor(sr / low)), min = Math.floor(sr / high), r = new Float64Array(max + 2);
  for (let lag = 0; lag <= max + 1; lag++) { let s = 0, a = 0, b = 0; for (let i = 0; i + lag < n; i++) { s += x[i] * x[i + lag]; a += x[i] ** 2; b += x[i + lag] ** 2; } r[lag] = s / Math.sqrt(a * b || 1); }
  let top = 0; for (let lag = min; lag <= max; lag++) if (r[lag] > top && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) top = r[lag];
  for (let lag = min; lag <= max; lag++) if (r[lag] > top * 0.95 && r[lag] > r[lag - 1] && r[lag] >= r[lag + 1]) { const d = 0.5 * (r[lag - 1] - r[lag + 1]) / (r[lag - 1] - 2 * r[lag] + r[lag + 1]); return sr / (lag + d); }
  return 0;
}
export const cents = (a, b) => 1200 * Math.log2(a / b);

/** Lo que contesta Venice de verdad cuando se le piden sus modelos de sonido y los que hablan al momento, y esa lista tal como la recibe la app. */
const read = (file) => JSON.parse(readFileSync(new URL(file, import.meta.url)));
export const veniceList = read('./modelos-venice.json'), voiceList = read('./voces-venice.json');
export const realModels = await createVenice({ getKey: () => '', fetch: async (url) => Response.json(url.includes('tts') ? voiceList : veniceList) }).models();
/** Lo que Venice rechazaría de una petición, según lo que cada modelo dice de sí mismo. */
export function complaints({ model, prompt, ...rest }, { quote = false } = {}) {
  const m = realModels.find((x) => x.id === model), out = []; if (m.now) return spoken(m, { prompt, ...rest }); const says = { loop: m.supports_loop, force_instrumental: m.supports_force_instrumental, lyrics_prompt: m.supports_lyrics && typeof rest.lyrics_prompt === 'string' && rest.lyrics_prompt.trim().length >= 10 && rest.lyrics_prompt.length <= m.lyrics_character_limit, voice: m.voices?.includes(rest.voice), language_code: m.supports_language_code && /^[a-z]{2}$/.test(rest.language_code), character_count: quote && Boolean(m.pricing.per_thousand_characters),
    duration_seconds: m.duration_options ? m.duration_options.includes(rest.duration_seconds) : Number.isInteger(rest.duration_seconds) && rest.duration_seconds >= m.min_duration && rest.duration_seconds <= m.max_duration };
  if (!quote && (prompt.trim().length < m.min_prompt_length || prompt.length > m.prompt_character_limit)) out.push(`texto de ${prompt.length}`);
  for (const [key, value] of Object.entries(rest)) if (!says[key]) out.push(`${key}: ${value}`);
  if (quote && m.pricing.per_thousand_characters && !rest.character_count) out.push('faltan las letras'); if (!quote && m.lyrics_required && !rest.lyrics_prompt) out.push('falta la letra'); return out;
}
/** Lo mismo, de /audio/speech. Medido con peticiones de verdad: solo estos entienden una indicación, y cada uno llama al idioma a su manera. */
function spoken(m, { prompt, input, voice, language, ...rest }) {
  const out = Object.keys(rest), names = /gemini/.test(m.id) ? /^(Spanish \((Spain|Mexico)\)|English \((US|UK)\))$/ : /xai|turbo/.test(m.id) ? /^(es|en)$/ : /minimax|qwen/.test(m.id) ? /^(Spanish|English)$/ : /^$/;
  if (!input?.trim() || input.length > 4096) out.push(`texto de ${input?.length}`); if (!m.voices.includes(voice)) out.push(`voz ${voice}`);
  if (prompt !== undefined && (!/gemini|qwen3/.test(m.id) || prompt.length > 500 || !prompt)) out.push(`indicación de ${prompt.length}`); if (language !== undefined && !names.test(language)) out.push(`idioma ${language}`); return out;
}
/** Lo que Venice cobra: lo de su lista, más un céntimo en las voces que lo redondean por su cuenta (medido con sus precios oficiales). */
export const official = ({ model, duration_seconds: seconds, character_count: characters }) => estimate(realModels.find((m) => m.id === model), { seconds, characters }) + (/tts-(v3|multi|minimax)/.test(model) ? 0.01 : 0);
