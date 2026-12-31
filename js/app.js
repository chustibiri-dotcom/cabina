// Une las piezas y enciende la cabina.
import { createAi } from './ai.js';
import { createCrate } from './crate.js';
import { coverUrl } from './covers.js';
import { decodeSong, decodeSound, download, makeBuffer } from './decode.js';
import { createDesk } from './desk.js';
import { createEar } from './ear.js';
import { createEngine } from './engine.js';
import { createLock } from './lock.js';
import { createMaker } from './maker.js';
import { createNeedle } from './needle.js';
import { registerWorker, saveForOffline } from './offline.js';
import { createPreview } from './preview.js';
import { createShots } from './shots.js';
import { shrink } from './shrink.js';
import { createState } from './state.js';
import { openSettings as readSettings, openStore } from './store.js';
import { createTakes } from './takes.js';
import { openSettings } from './ui/ajustes.js';
import { createPads } from './ui/botones.js';
import { openSong } from './ui/cancion.js';
import { askPin, choosePin } from './ui/candado.js';
import { createTape } from './ui/cinta.js';
import { openMake } from './ui/crear.js';
import { $, glyph, h, pick } from './ui/dom.js';
import { openCrate } from './ui/maleta.js';
import { createMixer } from './ui/mezcla.js';
import { createWaves } from './ui/ondas.js';
import { createDeckView, MODES } from './ui/plato.js';
import { openPoint } from './ui/punto.js';
import { createCoach } from './ui/retos.js';
import { openShot } from './ui/sonido.js';
import { toast } from './ui/toast.js';
import { createVenice } from './venice.js';

const settings = readSettings({ volume: 0.9, mix: false, slip: true, snap: true, curve: 'mezcla', split: false, awake: true, venice: '', pin: '', offered: false, models: {}, language: 'es', voices: {}, accents: {} });
const json = async (file) => { const r = await fetch(file); if (!r.ok) throw new Error(file); return r.json(); };
const [songs, sounds, store, sprite] = await Promise.all([json('canciones/indice.json'), json('sonidos/indice.json'), openStore(), fetch('iconos/sprite.svg').then((r) => r.text())]);
$('#icons').innerHTML = sprite; // archivo propio de la app

const lost = () => toast('No he podido guardar el último cambio. Puede que falte espacio en el dispositivo.'), state = createState({ store, onError: lost });
const engine = createEngine({ onStuck: () => { toast('El sonido se había dormido. Toca otra vez.'); wake(); }, onLost: (was) => desk.restore(was), onReport: () => desk.heard() });
const crate = createCrate({ store, state, catalog: songs, decode: decodeSong, ear: createEar(), download, shrink, onError: lost });
const shots = createShots({ store, state, catalog: sounds, open: decodeSound, download, makeBuffer, play: engine.shot, onError: lost });
const desk = createDesk({ engine, crate, say: toast, onChange: () => { stale = true; wake(); } });
const needles = [0, 1].map((d) => createNeedle({ heard: (t) => engine.seconds(d, t) }));

const venice = createVenice({ getKey: () => settings.get('venice') }), ai = createAi({ venice }), takes = createTakes({ store, state }), preview = createPreview({ onError: (error) => toast(error.message) });
const lock = createLock({ settings, ask: (reason, act) => askPin(app, reason, act) });
const covers = new Map(), watchers = new Set(), screen = $('#screen'); let stale = true, until = 0, running = false;
/** Con la app abierta desde un archivo de la conversación no hay ni micrófono ni Venice. */ const external = !globalThis.cabinaVistaPrevia;

const app = {
  screen, settings, engine, crate, shots, desk, needles, store, state, venice, ai, takes, preview, lock, external, makeBuffer, say: toast, wake: () => wake(), repaint() { stale = true; wake(); },
  offlineFiles: [...songs.songs, ...sounds.sounds].map((s) => s.file),
  cover(song) { if (!song) return null; if (!covers.has(song.id)) covers.set(song.id, coverUrl(song)); return covers.get(song.id); },
  grab(d) { needles[d].grab(); desk.grab(d); app.did('grab', d); wake(); }, drag(d, by) { needles[d].move(by); desk.drag(d, by); app.did('scratch', d, by); }, drop(d) { needles[d].drop(); desk.drop(d); app.did('drop', d); wake(); },
  async hit(i) { if (!shots.pads()[i]) { app.openShot(i); return; } try { await shots.hit(i); app.did('shot', null, i); wake(); } catch (error) { toast(error.message); } },
  put: (d, id, options) => desk.load(d, id, options).then((ok) => { if (ok) state.set('decks', desk.decks.map((deck) => deck.song?.id ?? null)); return ok; }),
  /** Hay algo nuevo del usuario: se pide al navegador que no lo borre si anda justo de sitio. */ saved() { navigator.storage?.persist?.().catch(() => {}); if (!store.persistent) toast('Este navegador no deja guardar: al cerrar se perderá lo tuyo.'); },
  /** Ha pasado algo en la mesa: por si hay un reto en marcha. */ did(what, d, detail) { coach.did(what, d, detail); wake(); }, reveal: (id) => showTab(id), recording: () => tape.on, shareTake: (take) => tape.share(take),
  /** La maleta abierta se entera de lo que cambia. */ onCrate(fn) { watchers.add(fn); return () => watchers.delete(fn); }, crateChanged(what = 'discos') { for (const fn of watchers) fn(what); if (what === 'discos') app.repaint(); },
  /** Dónde está cada plato en la pantalla y cuál se ilumina al traerle un disco. */ deckEls: () => views.map((v) => [v.el.querySelector('.back'), v.el.querySelector('.disc'), v.el.querySelector('.head')]), aim(d) { views.forEach((v, i) => v.el.classList.toggle('aim', i === d)); },
  openCrate(deck, tab) { return openCrate(app, { deck, tab }); }, openPoint(d, i) { openPoint(app, d, i); }, openShot(i, options) { openShot(app, i, options); }, openSong(id, options) { openSong(app, id, options); }, openMake() { openMake(app); }, openSettings(focus) { openSettings(app, focus); },
  /** Al poner la clave, se propone el candado una sola vez. */ offerLock() { if (lock.on || settings.get('offered')) return; settings.set('offered', true); toast('¿Quieres un código para que nadie gaste sin permiso?', { action: 'Poner candado', onaction: () => choosePin(app), ms: 12000 }); },
  apply(key) { const v = settings.get(key); if (key === 'volume') engine.volume = v; else if (key === 'mix') engine.mix = v; else if (key === 'split') engine.split = v; else if (key === 'slip') engine.send('slip', null, v); else if (key === 'curve') engine.send('curve', null, v); else if (key === 'snap') desk.snap = v; else if (key === 'awake') stayAwake(); },
};
app.maker = createMaker({
  ai, venice, state, crate, shots, onChange: () => app.crateChanged('avance'), onProblem: (error, job) => toast(`${job?.song ? `«${job.song.name}»: ` : ''}${error.message}`, { ms: 7000 }),
  onDone({ song, sound }) { app.saved(); if (song) { const d = [0, 1].find((x) => !desk.playing(x)); toast(`«${song.name}» ya está en la maleta.`, d === undefined ? {} : { action: 'Ponerla', onaction: () => app.put(d, song.id), ms: 9000 }); } else toast(`«${sound.name}» ya está con tus sonidos.`); app.crateChanged(); },
});

const views = [0, 1].map((d) => createDeckView({ d, app })), mixer = createMixer({ app }), pads = createPads({ app }), waves = createWaves({ app });
const tape = app.tape = createTape(app), coach = app.coach = createCoach(app), button = (text, mark, act) => h('button', { type: 'button', class: 'key', 'aria-label': text, onclick: act }, glyph(mark), h('span', null, text));
const top = h('header', { class: 'top' }, h('h1', null, 'Cabina'), coach.el, coach.button, tape.button, button('Maleta', 'crate', () => app.openCrate()), button('Ajustes', 'gear', () => app.openSettings()));
const tabs = pick([['mezcla', 'Mezcla'], ...MODES, ['sonidos', 'Sonidos']], 'mezcla', (id) => showTab(id), { class: 'tabs', 'aria-label': 'Qué mandos se ven' });
/** En el iPhone los mandos de los dos platos comparten sitio. */
function showTab(id) { screen.dataset.tab = id; tabs.set(id); if (MODES.some(([m]) => m === id)) for (const v of views) v.setMode(id); }
screen.replaceChildren(top, waves.el, views[0].el, h('section', { class: 'mix', 'aria-label': 'Mezclador' }, mixer.meet, mixer.eq, mixer.cross, pads.el), views[1].el, tabs);

const alive = () => [0, 1].some((d) => { const r = engine.report.decks[d]; return desk.playing(d) || r.playing || r.hand || needles[d].held || Math.abs(r.speed) > 0.001 || r.loud > 0.01 || desk.decks[d].loading; }) || tape.on || shots.pads().some((_, i) => engine.isShot(`boton-${i}`));
function frame() {
  const now = performance.now() / 1000, t = engine.now(); for (const needle of needles) needle.at(now, t);
  if (stale) { stale = false; for (const v of views) v.paint(); mixer.paint(); pads.paint(); } for (const v of views) v.frame(); mixer.frame(); pads.frame(); waves.frame(); tape.frame(); coach.frame();
  if (alive()) until = now + 0.7; if (now < until) requestAnimationFrame(frame); else running = false;
}
function wake() { until = performance.now() / 1000 + 0.7; if (!running) { running = true; requestAnimationFrame(frame); } }

for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => engine.unlock(), { capture: true, passive: true });
addEventListener('resize', () => { waves.resize(); stale = true; wake(); }); addEventListener('pagehide', () => state.flush()); document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { state.flush(); lock.close(); } else { engine.returned(); stayAwake(); wake(); } });
/** Que la pantalla no se apague a mitad de una mezcla. */
let awake = null; async function stayAwake() { if (!settings.get('awake')) { awake?.release().catch(() => {}); awake = null; return; } if (document.hidden || (awake && !awake.released)) return; try { awake = await navigator.wakeLock?.request('screen') ?? null; } catch { /* sin permiso o con poca batería */ } }
addEventListener('pointerup', () => stayAwake(), { passive: true });

for (const key of ['volume', 'mix', 'split', 'slip', 'snap', 'curve']) app.apply(key); engine.open(); shots.warm(); if (store.lost) toast('No he podido abrir lo que tenías guardado. Cierra la app y vuelve a abrirla.', { ms: 9000 });
store.sweep([...crate.uses(), ...shots.uses(), ...takes.uses()]).catch(() => {}); app.maker.resume();
const start = state.get('decks', ['neon', 'satelite']); start.forEach((id, d) => { if (id && crate.song(id)) desk.load(d, id); }); wake(); coach.welcome(); window.cabinaAbierta?.();
if (external) registerWorker().then((on) => { if (on && (navigator.standalone || matchMedia('(display-mode: standalone)').matches)) saveForOffline(app.offlineFiles).catch(() => {}); });
if (new URLSearchParams(location.search).has('prueba')) window.cabina = app;
