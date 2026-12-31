// Crear con la clave de Venice: canciones para la maleta, y sonidos o frases para los botones. El precio se ve antes, y el modelo se puede elegir.
import { ideasFor } from '../ai.js';
import { SIDES } from '../desk.js';
import { keyName } from '../keys.js';
import { estimate, secondsFor } from '../models.js';
import { LANGUAGES } from '../voices.js';
import { veniceForm } from './clave.js';
import { glyph, h, pick } from './dom.js';
import { phraseFields } from './frase.js';
import { cents, chosenModel, modelList } from './modelos.js';
import { openSheet } from './sheet.js';
import { createVersions } from './versiones.js';

const ASK = { cancion: '¿Cómo es la canción?', sonido: '¿Qué sonido quieres?', frase: '¿Qué tiene que decir?' }, LENGTHS = { sonido: [1, 2, 4, 8], cancion: [120, 180] }, IN_WORDS = { 120: '2 minutos', 180: '3 minutos', 210: '3 min y medio', 190: '3 minutos' };
const WAIT = 'Suena en cuanto llegue, en unos segundos.', drafts = { cancion: '', sonido: '', frase: '', letra: '' }; // lo que se estaba escribiendo, por si se cierra sin crear
const wanted = { sung: false, language: 'es', tempo: '' };

/** `kind`: «cancion», o «sonido» y «frase» para el botón `slot`. `again`: con qué se hizo algo, para pedir otra versión. */
export function createView(app, { kind: first, slot, sheet, again: made }) {
  const { settings, ai, maker, desk } = app, pad = slot !== undefined; let kind = made?.kind ?? first, seconds = { [made?.kind]: made?.seconds }, cost = null, asking = 0, alive = true, creating = false, versions = null, phrase = null; const draft = made ? { ...drafts, [kind]: made.text } : drafts;
  const el = h('div', { class: 'field', style: 'gap:18px' }), button = h('button', { type: 'button', class: 'key gold', onclick: () => app.lock.pass('Crear con inteligencia artificial', make) }), done = h('button', { type: 'button', class: 'key cream', onclick: () => sheet.close() }, 'Listo');

  function askKey() {
    const form = veniceForm(app, { onsaved: (key) => { if (key) { app.say('Venice está conectado.'); app.offerLock(); compose(); } } }); sheet.foot.replaceChildren();
    el.replaceChildren(h('p', null, 'Con una clave de Venice puedes inventar canciones, sonidos y frases: se describen y llegan hechos. Cada uno cuesta unos céntimos, así que esto lo tiene que preparar una persona mayor. La clave solo se pone una vez.'), form.el, form.help);
  }

  // —— Abajo: el botón, con lo que cuesta, y las versiones que han ido llegando ——
  function paint() { const again = Boolean(versions?.any), price = cost && cents(cost); button.disabled = creating || draft[kind].trim().length < 2; button.classList.toggle('two', again && !creating); button.replaceChildren(...(creating ? ['Creando…'] : again ? ['Otra versión', ...(price ? [h('small', null, price)] : [])] : [app.lock.open ? glyph('spark') : glyph('lock'), price ? `Crear · ${price}` : 'Crear'])); }
  function foot(error) { const again = Boolean(versions?.any), lines = [error ? h('p', { class: 'error', role: 'alert' }, error) : creating && pad ? h('p', { class: 'hint', role: 'status' }, WAIT) : again && versions.note, again && versions.strip].filter(Boolean); paint(); sheet.foot.replaceChildren(lines.length ? h('div', { class: 'stack' }, lines, h('div', { class: 'pair' }, button, again && done)) : button); }
  /** Lo que se haga ahora es otra cosa: lo anterior se queda como esté. */ function settle() { versions?.leave(); versions = null; creating = false; }

  /** Con quién tiene que combinar: { bpm, key, minor } o nada. */
  const match = () => { const d = wanted.tempo === '' ? -1 : Number(wanted.tempo), { song } = desk.decks[d] ?? {}; return song && desk.bpm(d) ? { bpm: desk.bpm(d), key: song.key, minor: song.minor } : undefined; };
  const order = () => ({ kind, text: draft[kind].trim(), seconds: seconds[kind], model: chosenModel(app, kind), ...phrase?.order(), ...(kind === 'cancion' && { sung: wanted.sung, language: wanted.language, lyrics: wanted.sung ? draft.letra : '', match: match() }) });

  function compose() {
    const options = () => (kind === 'cancion' ? { sung: wanted.sung } : { language: phrase?.language }), characters = () => (kind === 'frase' ? area.value.trim().length || 1 : null), ideas = h('div', { class: 'scroll', role: 'group', 'aria-label': 'Ideas' }), hint = h('p', { class: 'hint' }, 'Escríbela en español o en inglés: la dirá en inglés.');
    phrase = kind === 'frase' ? phraseFields(app, { made: made?.kind === 'frase' ? made : null, onlanguage: () => { speak(); list.reload().then(quote); }, onchange: () => { quote(); } }) : null;
    const area = h('textarea', { id: 'prompt', rows: 2, maxlength: kind === 'frase' ? 280 : 400, enterkeyhint: 'done', value: draft[kind], oninput: () => write(area.value) }), wipe = h('button', { type: 'button', class: 'wipe', 'aria-label': 'Borrar lo escrito', hidden: !draft[kind], onclick: () => { write(''); area.focus(); } }, glyph('close'));
    function write(text) { draft[kind] = text; if (area.value !== text) area.value = text; wipe.hidden = !text; paint(); if (phrase) { phrase.listen(text); quote(); } }
    function speak() { const all = ideasFor(kind, phrase?.language); area.placeholder = all[0]; hint.hidden = phrase?.language !== 'en'; ideas.replaceChildren(...all.map((idea) => h('button', { type: 'button', class: 'chip', onclick: () => write(idea) }, idea))); ideas.scrollLeft = 0; }
    const price = (model) => ai.price({ ...order(), model }).catch(() => null);
    async function quote() { const mine = ++asking, found = await price(chosenModel(app, kind)); if (mine === asking && alive) { cost = found; paint(); } }

    /** Lo que cambia con el modelo: la duración, o las voces y cómo lo dice. */
    const own = h('div', { style: 'display:contents' });
    function fit(m) {
      if (phrase) { phrase.fit(m); return; } const length = secondsFor(kind, m, { asked: seconds[kind] }); if (length === null) { own.replaceChildren(h('p', { class: 'hint' }, 'Este modelo decide cuánto dura.')); return; }
      const able = [...new Set(LENGTHS[kind].map((s) => secondsFor(kind, m, { asked: s })))], names = able.map((s) => [String(s), IN_WORDS[s] ?? `${s} s`]), auto = kind === 'sonido'; own.replaceChildren(h('div', { class: 'field' }, h('span', null, 'Duración'), pick(auto ? [['', 'Auto'], ...names] : names, auto && !seconds.sonido ? '' : String(length), (v) => { seconds[kind] = v ? Number(v) : undefined; quote(); list.costs(); }, { 'aria-label': 'Duración' })));
    }
    const list = modelList(app, kind, { options, price, guess: (m) => estimate(m, { seconds: secondsFor(kind, m, { asked: seconds[kind] }), characters: characters() }), onready: (m) => { fit(m); quote(); }, onpick: (m) => { fit(m); quote(); } });

    const parts = pad ? [pick([['sonido', 'Un efecto'], ['frase', 'Una frase']], kind, (v) => { settle(); kind = v; compose(); }, { 'aria-label': 'Qué crear' })] : [];
    parts.push(h('div', { class: 'field' }, h('div', { class: 'line' }, h('label', { class: 'grow', for: 'prompt' }, ASK[kind]), phrase?.languages), h('div', { class: 'typing' }, area, wipe), hint, ideas));
    if (kind === 'cancion') parts.push(...songFields(() => { list.reload().then(quote); })); parts.push(own); if (phrase) parts.push(phrase.el); speak(); el.replaceChildren(...parts, list.el); cost = null; foot(); quote();
  }

  /** Si se canta y qué, y con qué plato tiene que combinar. */
  function songFields(onsung) {
    const letra = h('textarea', { id: 'letra', rows: 4, maxlength: 1200, placeholder: 'Escribe aquí la letra. Si lo dejas vacío, la inventa la IA.', value: draft.letra, oninput: () => { draft.letra = letra.value; } }), voice = h('div', { class: 'field' }, h('div', { class: 'line' }, h('label', { class: 'grow', for: 'letra' }, 'Letra'), pick(LANGUAGES, wanted.language, (v) => { wanted.language = v; }, { 'aria-label': 'Idioma en el que se canta' })), letra), show = () => { voice.hidden = !wanted.sung; }; show();
    const near = [0, 1].filter((d) => desk.decks[d].song && desk.bpm(d)), name = (d) => { const { song } = desk.decks[d]; return `${Math.round(desk.bpm(d))} · ${keyName(song.key, song.minor)}`; }; if (!near.includes(Number(wanted.tempo)) || wanted.tempo === '') wanted.tempo = '';
    return [h('div', { class: 'field' }, h('span', null, '¿Lleva voz?'), pick([['no', 'Sin voz'], ['si', 'Cantada']], wanted.sung ? 'si' : 'no', (v) => { wanted.sung = v === 'si'; show(); onsung(); }, { 'aria-label': 'Si lleva voz' })), voice,
      near.length ? h('div', { class: 'field' }, h('span', null, '¿Con cuál tiene que combinar?'), pick([['', 'Con ninguna'], ...near.map((d) => [String(d), h('span', null, SIDES[d].replace(/^./, (c) => c.toUpperCase()), h('small', null, name(d)))])], wanted.tempo, (v) => { wanted.tempo = v; }, { 'aria-label': 'Con qué plato tiene que combinar' })) : null].filter(Boolean);
  }

  async function make() {
    const asked = order(); app.engine.unlock(); creating = true; foot();
    try {
      if (pad) {
        const mine = versions ??= createVersions(app, slot, { onchoose: () => foot() }), still = () => alive && versions === mine;
        await maker.create(asked, { slot }, { take: (what) => { if (!still()) return false; creating = false; mine.add(what); return true; }, fail: (error) => { if (!still()) return false; stop(error); return true; } }); return;
      }
      const job = await maker.create(asked); draft.cancion = ''; draft.letra = ''; app.say(`Creando «${job.song.name}». Tarda unos minutos: sigue pinchando, que te aviso.`, { ms: 6000 }); if (alive) sheet.close();
    } catch (error) { if (alive) stop(error); else app.say(error.message); }
  }
  function stop(error) { creating = false; if (error.kind === 'key') { askKey(); app.say(error.message); } else foot(error.message); }

  if (!app.external) { sheet.foot.replaceChildren(); el.replaceChildren(h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede conectar con Venice. En la app describes una canción, un sonido o una frase, y llega hecho.'))); } else if (settings.get('venice')) compose(); else askKey();
  return { el, leave: () => { alive = false; if (versions?.any) draft[kind] = ''; versions?.leave(); } };
}

/** La hoja para inventar una canción. */
export function openMake(app) { let view = null; const sheet = openSheet({ title: 'Crear una canción', tall: true, onclose: () => view?.leave() }); view = createView(app, { kind: 'cancion', sheet }); sheet.body.append(view.el); }
