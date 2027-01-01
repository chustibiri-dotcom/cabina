// La maleta: los discos de la casa y los propios. Se tocan para ponerlos, o se arrastran hasta el plato.
import { filterSongs, fitsWith } from '../browse.js';
import { SIDES } from '../desk.js';
import { keyName } from '../keys.js';
import { readTags } from '../tags.js';
import { clock, glyph, h, minutes, pick, write } from './dom.js';
import { openSheet } from './sheet.js';
import { onCarry } from './touch.js';

const FITS = { todo: 'Combina muy bien', ritmo: 'Mismo ritmo' }, NOTHING = { mias: 'Aquí irán tus canciones: las que añadas desde un archivo y las que crees con inteligencia artificial.', combinan: 'Ninguna combina con la que está sonando. Prueba a poner otra en el otro plato.' };
export const about = (s) => [s.bpm && Math.round(s.bpm), keyName(s.key, s.minor), minutes(s.seconds)].filter(Boolean).join(' · ');
const AUDIO = 'audio/*,.mp3,.m4a,.aac,.wav,.aif,.aiff,.flac,.caf';
let last = 'todas', busy = []; // lo que se está añadiendo sigue aunque se cierre la maleta

/** `deck`: el plato para el que se busca. */
export function openCrate(app, { deck, tab = 'discos' } = {}) {
  const { crate, desk, takes } = app; let held = false, late = false, into = deck ?? [0, 1].find((d) => !desk.decks[d].song) ?? [0, 1].find((d) => !desk.playing(d)) ?? 0, show = tab;
  const sheet = openSheet({ title: 'Maleta', tall: true, onclose: () => { unhear(); app.preview.stop(); } }); sheet.dialog.classList.add('wide-card');
  const records = h('div', { class: 'records' }), empty = h('p', { class: 'empty-note' }), arriving = h('div', { class: 'list' }), sessions = h('div', { class: 'list' });
  const which = pick([['todas', 'Todas'], ['hiphop', 'Hip hop'], ['mias', 'Mías'], ['combinan', 'Combinan']], last, (id) => { last = id; draw(); }, { 'aria-label': 'Qué discos se ven' }), where = pick([['0', 'Naranja'], ['1', 'Azul']], String(into), (id) => { into = Number(id); draw(); }, { class: 'sides', 'aria-label': 'En qué plato se pone' });
  const tabs = pick([['discos', 'Discos'], ['sesiones', 'Mis sesiones']], show, (id) => { show = id; draw(); }, { 'aria-label': 'Qué se ve' });

  const put = (d, id) => app.put(d, id, { started: () => { if (sheet.dialog.open) sheet.close(); app.wake(); } });
  /** El disco en la mano: la hoja se aparta para ver los platos. */
  function carry(song) {
    let hand = null, aim = null; const decks = app.deckEls(), over = (x, y) => decks.findIndex((els) => els.some((el) => { const b = el.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; }));
    const point = (x, y) => { hand.style.transform = `translate(${x}px,${y}px) rotate(-4deg)`; const d = over(x, y); if (d === aim) return; aim = d; app.aim(d); }, leave = () => { hand?.remove(); hand = null; aim = null; app.aim(-1); sheet.dialog.classList.remove('carrying'); held = false; if (late) { late = false; draw(); } };
    return { lift(x, y) { held = true; hand = h('div', { class: 'carried' }, h('img', { src: app.cover(song), alt: '' })); sheet.dialog.append(hand); sheet.dialog.classList.add('carrying'); point(x, y); }, move: point, drop(x, y) { const d = over(x, y); leave(); if (d >= 0) put(d, song.id); }, cancel: leave };
  }
  function record(song) {
    const other = desk.decks[1 - into].song, fit = song.id === other?.id ? null : fitsWith(other && { ...other, bpm: desk.bpm(1 - into) ?? other.bpm }, song), on = [0, 1].filter((d) => desk.decks[d].song?.id === song.id);
    const key = h('button', { type: 'button', class: 'record', 'data-song': song.id, 'aria-label': `Poner ${song.name} en el plato ${SIDES[into]}` }, h('span', { class: 'sleeve' }, h('img', { src: app.cover(song), alt: '', loading: 'lazy' }), on.map((d) => h('span', { class: `on-deck ${d ? 'b' : ''}` }, d ? 'Azul' : 'Naranja')), fit && h('span', { class: `fit ${fit}` }, FITS[fit])), h('span', null, h('b', null, song.name), h('small', null, song.artist ?? song.style ?? (song.source === 'ia' ? 'Creada con IA' : 'Mía')), h('small', null, about(song))));
    onCarry(key, () => put(into, song.id), carry(song)); return h('div', { class: 'record-box' }, key, h('button', { type: 'button', class: 'dots', 'aria-label': `Más sobre ${song.name}`, onclick: () => app.openSong(song.id, { ondone: () => { if (sheet.dialog.open) draw(); }, onput: () => sheet.close() }) }, glyph('more')));
  }

  function take(t) {
    const play = h('button', { type: 'button', class: 'try', 'aria-label': `Escuchar ${t.name}`, onclick: () => app.preview.toggle(t.id, async () => (await app.store.getAudio(t.audio)) ?? null, (on) => { play.classList.toggle('on', on); play.replaceChildren(glyph(on ? 'stop' : 'play')); }) }, glyph('play'));
    const name = h('button', { type: 'button', 'aria-label': `Cambiar el nombre de ${t.name}`, style: 'text-align:left;min-width:0', onclick: () => { const input = h('input', { type: 'text', value: t.name, maxlength: 40, 'aria-label': 'Nombre', enterkeyhint: 'done', onchange: () => { takes.rename(t.id, input.value); draw(); }, onblur: () => draw(), onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } }); name.replaceWith(input); input.focus(); input.select(); } }, h('strong', null, t.name), h('small', null, `${clock(t.seconds)} · ${new Date(t.created).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}`));
    return h('div', { class: 'item' }, play, name, h('div', { class: 'ends' }, h('button', { type: 'button', class: 'square', 'aria-label': `Compartir ${t.name}`, onclick: () => app.shareTake(t) }, glyph('share')), h('button', { type: 'button', class: 'square', 'aria-label': `Borrar ${t.name}`, onclick: () => app.lock.pass('Borrar una sesión', () => { app.preview.stop(); const undo = takes.remove(t.id); draw(); app.say(`«${t.name}» borrada`, { action: 'Deshacer', onaction: () => { undo(); if (sheet.dialog.open) draw(); } }); }) }, glyph('trash'))));
  }

  // —— Añadir desde un archivo ——
  const input = h('input', { type: 'file', id: 'song-files', accept: AUDIO, multiple: true, hidden: true, onchange: () => { const files = [...input.files]; input.value = ''; add(app, files); } });
  const unhear = app.onCrate((what) => (what === 'avance' ? arrivals() : draw()));
  function arrivals() {
    const jobs = app.maker?.songs() ?? []; arriving.hidden = !busy.length && !jobs.length;
    arriving.replaceChildren(...busy.map((b) => h('div', { class: 'item' }, h('span', { class: 'try' }, glyph('folder')), h('div', null, h('strong', null, b.name), h('small', null, `${b.step}…`)), h('span'))), ...jobs.map(({ name, part }) => h('div', { class: 'item' }, h('span', { class: 'try' }, glyph('spark')), h('div', null, h('strong', null, name), h('div', { class: 'progress' }, h('i', { style: `transform:scaleX(${part ?? 0})` }))), h('span'))));
  }
  function draw() {
    if (held) { late = true; return; } // con un disco en la mano no se cambia la lista
    const top = sheet.body.scrollTop, disks = show === 'discos', other = desk.decks[1 - into].song; arrivals(); which.hidden = bar.hidden = records.hidden = !disks; sessions.hidden = disks; empty.hidden = true;
    if (disks) { const list = filterSongs(crate.songs(), last, other && { ...other, bpm: desk.bpm(1 - into) ?? other.bpm }); records.replaceChildren(...list.map(record)); if (!list.length) { empty.hidden = false; write(empty, last === 'combinan' && !other ? 'Pon un disco en el otro plato y aquí saldrán los que combinan con él.' : NOTHING[last] ?? ''); } }
    else { const list = takes.all(); sessions.replaceChildren(...list.map(take)); if (!list.length) { empty.hidden = false; write(empty, 'Cuando grabes con el botón rojo, tus sesiones se guardarán aquí. Podrás escucharlas y compartirlas.'); } }
    sheet.foot.replaceChildren(...(disks ? [h('label', { class: 'key', for: 'song-files', role: 'button', tabindex: 0 }, glyph('folder'), 'Añadir archivos'), h('button', { type: 'button', class: 'key', onclick: () => app.openMake() }, glyph('spark'), 'Crear con IA')] : [])); sheet.body.scrollTop = top;
  }
  const bar = h('div', { class: 'crate-top' }, which, h('div', { class: 'into' }, h('span', null, 'Al plato'), where));
  sheet.body.append(tabs, bar, input, arriving, records, sessions, empty); draw(); return sheet;
}

/** Mete archivos de música, uno detrás de otro. */
async function add(app, files) {
  const jobs = files.map((file) => ({ file, name: file.name, step: 'En la cola' })); busy.push(...jobs); app.crateChanged('avance');
  for (const job of jobs) {
    try {
      job.step = 'Leyendo'; app.crateChanged('avance'); const bytes = await job.file.arrayBuffer(); let tags = {}; try { tags = readTags(bytes); } catch { /* sin etiquetas también vale */ }
      const song = await app.crate.add({ bytes, mime: job.file.type || 'audio/mpeg', file: job.file.name, tags }, (step) => { job.step = step; app.crateChanged('avance'); });
      last = last === 'mias' ? last : 'todas'; app.saved(); app.say(song.bpm ? `«${song.name}» está en la maleta, a ${Math.round(song.bpm)} de tempo.` : `«${song.name}» está en la maleta. No le he encontrado el ritmo: puedes marcarlo tú en los tres puntos.`);
    } catch (error) { app.say(`${job.file.name}: ${error.message}`, { ms: 7000 }); } finally { busy = busy.filter((b) => b !== job); app.crateChanged(); }
  }
}
