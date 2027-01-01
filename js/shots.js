// Los botones de sonidos: dieciséis huecos en dos tandas, con sonidos de la casa o propios (la voz, un archivo o uno creado).
import { ICONS } from './icons.js';
import { findBounds, loudness, normalGain, sliceChannels } from './pcm.js';

export const PADS = 16, BANK = 8, COLORS = ['r', 'n', 'y', 'v', 'z', 'l', 'p', 'c'];
export const GROUPS = [['mios', 'Míos'], ['dj', 'De DJ'], ['hiphop', 'Hip hop'], ['voces', 'Voces'], ['gente', 'Gente'], ['vinilo', 'Vinilo'], ['otros', 'Otros']];
const FIRST = ['bocina', 'sirena', 'laser', 'vamos', 'impacto', 'subida', 'rebobinar', null, 'aplauso', 'publico', 'redoble', 'silbato', 'handsup', 'dropit', 'rayado', 'explosion'];
const known = new Set(ICONS.map((i) => i.id)), words = (v, max) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null), num = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback), LONGEST = 60;

/** Deja un sonido propio con datos de fiar. */
export function cleanSound(raw) {
  if (!words(raw?.id, 60) || !words(raw?.audio, 60)) return null;
  const sound = { id: raw.id, name: words(raw.name, 16) ?? 'Mi sonido', icon: known.has(raw.icon) ? raw.icon : 'musical-note', color: COLORS.includes(raw.color) ? raw.color : 'c', group: raw.group === 'voces' ? 'voces' : 'mios', audio: raw.audio, from: num(raw.from, 0, 600, 0), seconds: num(raw.seconds, 0.01, LONGEST, 1), gain: num(raw.gain, 0, 16, 1), mine: true, created: num(raw.created, 0, 1e15, 0) };
  if (words(raw.made?.text, 400)) sound.made = Object.fromEntries(Object.entries(raw.made).filter(([, v]) => typeof v === 'string' || Number.isFinite(v)).map(([k, v]) => [k, typeof v === 'string' ? v.slice(0, 400) : v])); return sound;
}

export function createShots({ store, state, catalog, open, download, makeBuffer, play, clock = () => Date.now(), onError = () => {} }) {
  const house = new Map(catalog.sounds.map((s) => [s.id, s])), own = new Map(store.saved.sounds.map(cleanSound).filter(Boolean).map((s) => [s.id, s])), ready = new Map(), attempt = (promise) => Promise.resolve(promise).catch(onError);
  const sound = (id) => own.get(id) ?? house.get(id) ?? null, slots = () => { const saved = state.get('pads'); return Array.from({ length: PADS }, (_, i) => (Array.isArray(saved) ? saved[i] ?? null : FIRST[i])); }, pads = () => slots().map(sound);

  function get(id) {
    if (!ready.has(id)) {
      const opening = (async () => {
        const s = sound(id); if (!s) throw new Error('Ese sonido ya no está.'); let bytes; if (s.file) bytes = await download(s.file); else { const audio = await store.getAudio(s.audio); if (!audio) throw new Error(`«${s.name}» ya no está en este dispositivo.`); bytes = audio.bytes.slice(0); }
        const { channels, sr } = await open(bytes); return { buffer: makeBuffer(s.mine ? sliceChannels(channels, sr, s.from, s.from + s.seconds) : channels, sr) };
      })(); ready.set(id, opening); opening.catch(() => ready.delete(id));
    } return ready.get(id);
  }
  const launch = async (key, s) => { const { buffer } = await get(s.id); return play(key, buffer, { gain: s.gain ?? 1, over: s.voice ?? s.group === 'voces' }); };
  function set(i, id) { const before = slots(), next = [...before]; next[i] = id; state.set('pads', next); if (id) get(id).catch(() => {}); return () => state.set('pads', before); }

  return {
    sound, pads, set, get, own: () => [...own.values()].sort((a, b) => b.created - a.created), house: () => [...house.values()], uses: () => [...own.values()].map((s) => s.audio),
    /** Lanza lo que hay en un botón. @returns true si suena, false si se ha parado, null si está vacío */
    async hit(i) { const s = pads()[i]; return s ? launch(`boton-${i}`, s) : null; },
    /** Para oírlo antes de elegirlo. */ listen: (id) => launch('prueba', sound(id)),
    warm: () => Promise.allSettled([...new Set(slots().filter((id) => sound(id)))].map(get)),
    async add({ bytes, mime = 'audio/wav', name, icon, color, voice = false, made }) {
      let raw; try { raw = await open(bytes.slice(0)); } catch { throw new Error('El dispositivo no puede abrir este archivo de sonido.'); } const { channels, sr } = raw; if (!(loudness(channels, sr) > -65)) throw new Error('En este sonido no se oye nada.');
      const { start, end } = findBounds(channels, sr); if (end - start > LONGEST) throw new Error('Para un botón, un minuto como mucho. Las canciones van en la maleta.');
      const stamp = `${clock().toString(36)}${Math.random().toString(36).slice(2, 6)}`, s = cleanSound({ id: `mio-${stamp}`, name, icon, color, group: voice ? 'voces' : 'mios', audio: `s-${stamp}`, from: start, seconds: end - start, gain: normalGain(channels, sr, { target: -13, max: 14 }), made, created: clock() });
      await store.putAudio(s.audio, { bytes, mime }); await store.put('sounds', s); own.set(s.id, s); return s;
    },
    edit(id, patch) { const next = cleanSound({ ...own.get(id), ...patch }); own.set(id, next); attempt(store.put('sounds', next)); return next; },
    async remove(id) { const s = own.get(id), before = slots(); if (!s) return null; own.delete(id); state.set('pads', before.map((x) => (x === id ? null : x))); await attempt(store.remove('sounds', id)); return async () => { own.set(id, s); state.set('pads', before); await attempt(store.put('sounds', s)); }; },
  };
}
