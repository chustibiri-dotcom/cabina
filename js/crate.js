// La maleta: las canciones de la casa y las propias, con su tempo, su tono, sus puntos y su audio.
import { readTitle } from './analyze.js';

const LONGEST = 12 * 60, SHORTEST = 8, PADS = 8; // segundos, segundos y puntos por canción
const HEAVY = 60000; // bytes por segundo: por encima es audio sin comprimir
const num = (v, min, max, fallback = null) => (Number.isFinite(v) && v >= min && v <= max ? v : fallback), words = (v, max = 60) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const cleanMarks = (raw) => (Array.isArray(raw) ? raw.filter((m) => Array.isArray(m) && words(m[0]) && num(m[1], 0, 1e4) !== null).slice(0, PADS).map(([n, s]) => [n.slice(0, 16), s]) : []);
const cleanPoint = (p) => (p && num(p.at, 0, 1e4) !== null ? { name: words(p.name, 16) ?? 'Punto', at: p.at } : null), cleanGrid = (g) => (g && num(g.bpm, 30, 260) && num(g.from, -60, 1e4) !== null ? { bpm: g.bpm, from: g.from } : null);
const page = (v) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : null);

/** Deja una canción propia con datos de fiar. Sin audio no es una canción. */
export function cleanSong(raw) {
  if (!words(raw?.id) || !words(raw?.audio)) return null; const key = num(raw.key, 0, 11), song = { id: raw.id, name: words(raw.name) ?? 'Mi canción', artist: words(raw.artist) ?? undefined, bpm: num(raw.bpm, 30, 260), from: num(raw.from, -60, 1e4, 0), key, minor: key === null ? null : raw.minor === true, seconds: num(raw.seconds, 1, 1e4, 1), hit: num(raw.hit, 0, 5), marks: cleanMarks(raw.marks), audio: raw.audio, cover: words(raw.cover) ?? undefined, source: raw.source === 'ia' ? 'ia' : 'archivo', created: num(raw.created, 0, 1e15, 0) };
  if (raw.made && words(raw.made.text, 600)) song.made = { text: words(raw.made.text, 600), model: words(raw.made.model, 80) ?? undefined }; if (raw.credit) song.credit = { title: words(raw.credit.title, 120) ?? '', author: words(raw.credit.author, 120) ?? '', page: page(raw.credit.page), license: words(raw.credit.license, 40) ?? '' }; return song;
}

/** «mi_cancion-final.mp3» → «Mi cancion final» */
const neat = (text) => { const t = text.replace(/\s+/g, ' ').trim(); return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 60); };
export function nameFromFile(file) { return neat(String(file ?? '').replace(/\.[^.]*$/, '').replace(/[_\-.]+/g, ' ').replace(/^\s*\d{1,2}\s+(?=\S)/, '')) || 'Mi canción'; }
/** «Quién - Cómo se llama (Official Video).mp3»: lo que sirve de un nombre de archivo. */
export function songFromFile(file) {
  const text = String(file ?? '').replace(/\.[^.]*$/, '').replace(/_/g, ' ').replace(/[([][^)\]]*\b(official|oficial|video|audio|lyrics?|letra|kbps|hd|hq|4k|visuali[sz]er)\b[^)\]]*[)\]]/gi, ' ').replace(/\s+[-–—]\s+remaster.*$/i, '').replace(/^\s*\d{1,3}\s*[-–—.)]\s+/, '');
  const [who, ...rest] = text.split(/\s+[-–—]\s+/).map((x) => x.trim()).filter(Boolean); return rest.length ? { name: neat(rest.join(' - ')), artist: neat(who) } : { name: nameFromFile(`${text}.`), artist: undefined };
}

export function createCrate({ store, state, catalog, decode, ear, download, shrink, clock = () => Date.now(), onError = () => {} }) {
  const house = new Map(catalog.songs.map((s) => [s.id, { ...s, source: 'casa' }])), own = new Map(store.saved.songs.map(cleanSong).filter(Boolean).map((s) => [s.id, s])), attempt = (promise) => Promise.resolve(promise).catch(onError);
  const table = (key) => { const t = state.get(key); return t && typeof t === 'object' ? t : {}; }, patch = (key, id, value) => { const { [id]: _, ...rest } = table(key); state.set(key, value === null ? rest : { ...rest, [id]: value }); }, base = (id) => own.get(id) ?? house.get(id) ?? null;

  function song(id) { const s = base(id); if (!s) return null; const grid = cleanGrid(table('grids')[id]); return grid ? { ...s, ...grid, fixed: true } : s; }
  const songs = () => [...[...own.values()].sort((a, b) => b.created - a.created), ...house.values()].map((s) => song(s.id));
  const born = (s) => (s.marks.length ? s.marks : [['Entrada', s.bpm ? s.from : 0]]).map(([name, at]) => ({ name, at }));
  function points(id) { const saved = table('points')[id]; return Array.isArray(saved) ? saved.slice(0, PADS).map(cleanPoint) : born(base(id)); }

  async function decoded(bytes, mime) {
    let raw; try { raw = await decode(bytes, mime); } catch (error) { if (error?.told) throw error; throw new Error('El dispositivo no puede abrir este archivo de música.'); }
    const seconds = raw.left.length / raw.sr; if (seconds > LONGEST) throw new Error('Esta canción dura demasiado: el máximo son 12 minutos.'); return { raw, seconds };
  }

  return {
    songs, song, points, own: () => [...own.values()],
    setPoints: (id, list) => patch('points', id, list.map(cleanPoint)), resetPoints: (id) => patch('points', id, null),
    /** Corrige el tempo y dónde cae el uno. Con null, vuelve a lo que se había encontrado. */
    regrid(id, grid) { patch('grids', id, grid ? cleanGrid(grid) : null); return song(id); },
    rename(id, name) { const s = own.get(id), clean = words(name); if (!s || !clean) return; const next = { ...s, name: clean }; own.set(id, next); attempt(store.put('songs', next)); },

    /** Deja una canción lista para el plato. `step(texto)` va diciendo por dónde va. */
    async open(id, step = () => {}) {
      const s = song(id); if (!s) throw new Error('Esa canción ya no está en la maleta.'); step('Abriendo'); let bytes, mime = 'audio/mpeg';
      if (s.file) bytes = await download(s.file); else { const audio = await store.getAudio(s.audio); if (!audio) throw new Error(`«${s.name}» ya no está en este dispositivo.`); bytes = audio.bytes.slice(0); mime = audio.mime; }
      const { raw } = await decoded(bytes, mime); step('Preparando'); const { left, right, sr, gain, wave } = await ear(raw, { hit: s.hit ?? null }); return { track: { left, right, sr, bpm: s.bpm, from: s.from, gain }, wave };
    },

    /** Vuelve a buscarle el ritmo sabiendo más o menos cuál es. */
    async study(id, { bpm, from }) {
      const s = base(id), bytes = s.file ? await download(s.file) : (await store.getAudio(s.audio))?.bytes.slice(0); if (!bytes) throw new Error(`«${s.name}» ya no está en este dispositivo.`); const { raw } = await decoded(bytes), { found } = await ear(raw, { find: true, asked: bpm });
      const near = found.bpm && Math.abs(found.bpm / bpm - 1) < 0.04, beat = 60 / (near ? found.bpm : bpm), shift = near ? Math.round((from - found.from) / beat) * beat : 0; patch('grids', id, near ? { bpm: found.bpm, from: found.from + shift % (4 * beat) } : { bpm, from }); return song(id);
    },

    /** Mete una canción nueva: la escucha entera, le saca el ritmo y la guarda. */
    async add({ bytes, mime = 'audio/mpeg', file, name, tags = {}, source = 'archivo', made, credit, asked = null }, step = () => {}) {
      step('Abriendo'); const { raw, seconds } = await decoded(bytes.slice(0), mime); if (seconds < SHORTEST) throw new Error('Es muy corta para pincharla: hacen falta 8 segundos. Para sonidos cortos están los botones de colores.');
      step('Buscando el ritmo'); const said = readTitle(file ?? name), { found, left, right, sr } = await ear(raw, { find: true, asked: asked ?? tags.bpm ?? said.bpm ?? null }), stamp = `${clock().toString(36)}${Math.random().toString(36).slice(2, 6)}`, audio = `a-${stamp}`; step('Guardando');
      if (shrink && bytes.byteLength / seconds > HEAVY) try { ({ bytes, mime } = await shrink({ left, right, sr })); } catch { /* se guarda como vino */ }
      const cover = tags.cover ? `c-${stamp}` : undefined, key = found.key ?? tags.key ?? said.key ?? null, minor = found.key !== null ? found.minor : tags.key !== undefined ? tags.minor : said.minor;
      const guess = songFromFile(file), s = cleanSong({ id: `mia-${stamp}`, name: name ?? tags.title ?? guess.name, artist: tags.artist ?? (tags.title || name ? undefined : guess.artist), bpm: found.bpm, from: found.from, key, minor, seconds, hit: found.hit, marks: found.marks, audio, cover, source, made, credit, created: clock() });
      await store.putAudio(audio, { bytes, mime }); if (cover) await store.putAudio(cover, { bytes: tags.cover.bytes, mime: tags.cover.mime }); await store.put('songs', s); own.set(s.id, s); return s;
    },
    /** Quita una canción propia. Devuelve cómo deshacerlo; el audio se borra la próxima vez que se abra la app. */
    async remove(id) { const s = own.get(id); if (!s) return null; own.delete(id); await attempt(store.remove('songs', id)); return async () => { own.set(id, s); await attempt(store.put('songs', s)); }; },
    /** El audio que sigue haciendo falta. */
    uses: () => [...own.values()].flatMap((s) => [s.audio, s.cover]).filter(Boolean),
  };
}
