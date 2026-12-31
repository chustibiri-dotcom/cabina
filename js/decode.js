// Abre archivos de audio sin despertar el altavoz.
import { bareFlac } from './tags.js';

const RATE = 48000, LIGHT = 32000, LONG = 390, TOP = 12 * 60; // a partir de seis minutos y medio se abre a menos frecuencia, para no llenar la memoria
const breathe = () => new Promise((r) => setTimeout(r, 0));

/** Cuánto dura, sin abrirlo entero. Si el navegador no lo dice pronto, null. */
export function measure(bytes, mime = 'audio/mpeg', patience = 2500) {
  if (!globalThis.Audio || !globalThis.URL?.createObjectURL) return Promise.resolve(null);
  return new Promise((resolve) => { const url = URL.createObjectURL(new Blob([bytes], { type: mime })), el = new Audio(), end = (v) => { clearTimeout(timer); el.removeAttribute('src'); URL.revokeObjectURL(url); resolve(Number.isFinite(v) && v > 0 ? v : null); }, timer = setTimeout(end, patience, null); el.preload = 'metadata'; el.onloadedmetadata = () => end(el.duration); el.onerror = () => end(null); el.src = url; el.load?.(); });
}
async function openAt(bytes, rate) { const Offline = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext; let ctx; try { ctx = new Offline(1, 1, rate); } catch { ctx = new Offline(1, 1, RATE); } return ctx.decodeAudioData(bytes); } // hay navegadores que no bajan de 44100

/** A enteros de 16 bits: la mitad de memoria. De poco en poco, para que la pantalla no se pare. */
async function small(x) { const out = new Int16Array(x.length), step = 1 << 20; for (let from = 0; from < x.length; from += step) { const end = Math.min(x.length, from + step); for (let i = from; i < end; i++) { const v = x[i]; out[i] = v > 1 ? 32767 : v < -1 ? -32767 : v * 32767; } if (end < x.length) await breathe(); } return out; }

/** Una canción, lista para el plato: { left, right, sr } en enteros. */
export async function decodeSong(file, mime) {
  const bytes = bareFlac(file), seconds = bytes.byteLength > 6e6 ? await measure(bytes, mime) : null; if (seconds > TOP) throw Object.assign(new Error('Esta canción dura demasiado: el máximo son 12 minutos.'), { told: true });
  const buffer = await openAt(bytes, seconds > LONG ? LIGHT : RATE), left = await small(buffer.getChannelData(0)), right = buffer.numberOfChannels > 1 ? await small(buffer.getChannelData(1)) : left; return { left, right, sr: buffer.sampleRate };
}
/** Un sonido corto: { channels, sr }. */
export async function decodeSound(bytes) { const buffer = await openAt(bareFlac(bytes), RATE); return { channels: Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) => buffer.getChannelData(c).slice()), sr: buffer.sampleRate }; }
export function makeBuffer(channels, sr) { const buffer = new AudioBuffer({ numberOfChannels: channels.length, length: channels[0].length, sampleRate: sr }); channels.forEach((x, c) => buffer.copyToChannel(x, c)); return buffer; }

export async function download(path) { let response; try { response = await fetch(path); } catch { throw new Error('No se ha podido descargar. Revisa la conexión.'); } if (!response.ok) throw new Error('No se ha podido descargar. Revisa la conexión.'); return response.arrayBuffer(); }
