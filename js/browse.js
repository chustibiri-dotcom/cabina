// Qué canciones van bien con la que está en el otro plato.
import { matchTempo } from './grid.js';
import { blend } from './keys.js';

const REACH = 0.08; // lo que da de sí el tempo sin que se note demasiado

/** «todo»: tempo y tono; «ritmo»: solo el tempo; null: mejor otra. */
export function fitsWith(playing, song) {
  if (!playing?.bpm || !song?.bpm) return null; const pace = matchTempo(song.bpm, playing.bpm); if (Math.abs(pace - 1) > REACH) return null; const tone = blend(playing, song, pace); return tone === 'igual' || tone === 'cerca' ? 'todo' : 'ritmo';
}
export function filterSongs(songs, which, playing = null) {
  if (which === 'mias') return songs.filter((s) => s.source !== 'casa'); if (which === 'hiphop') return songs.filter((s) => s.family === 'hiphop'); if (which !== 'combinan') return songs;
  const good = songs.filter((s) => s.id !== playing?.id).map((s) => [s, fitsWith(playing, s)]).filter(([, f]) => f); return [...good.filter(([, f]) => f === 'todo'), ...good.filter(([, f]) => f === 'ritmo')].map(([s]) => s);
}
