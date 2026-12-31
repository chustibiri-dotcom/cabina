// Une las piezas y enciende la cabina.
import { createCrate } from './crate.js';
import { coverUrl } from './covers.js';
import { decodeSong, decodeSound, download, makeBuffer } from './decode.js';
import { createDesk } from './desk.js';
import { createEar } from './ear.js';
import { createEngine } from './engine.js';
import { createNeedle } from './needle.js';
import { createShots } from './shots.js';
import { createState } from './state.js';
import { openSettings, openStore } from './store.js';
import { createPads } from './ui/botones.js';
import { $, glyph, h, pick } from './ui/dom.js';
import { createMixer } from './ui/mezcla.js';
import { createWaves } from './ui/ondas.js';
import { createDeckView, MODES } from './ui/plato.js';
import { toast } from './ui/toast.js';

const settings = openSettings({ volume: 0.9, mix: false, slip: true, snap: true, curve: 'mezcla', split: false, awake: true, venice: '', pin: '', models: {} });
const json = async (file) => { const r = await fetch(file); if (!r.ok) throw new Error(file); return r.json(); };
const [songs, sounds, store, sprite] = await Promise.all([json('canciones/indice.json'), json('sonidos/indice.json'), openStore(), fetch('iconos/sprite.svg').then((r) => r.text())]);
$('#icons').innerHTML = sprite; // archivo propio de la app

const lost = () => toast('No he podido guardar el último cambio. Puede que falte espacio en el dispositivo.'), state = createState({ store, onError: lost });
const engine = createEngine({ onStuck: () => { toast('El sonido se había dormido. Toca otra vez.'); wake(); }, onLost: (was) => desk.restore(was), onReport: () => desk.heard() });
const crate = createCrate({ store, state, catalog: songs, decode: decodeSong, ear: createEar(), download, onError: lost });
const shots = createShots({ store, state, catalog: sounds, open: decodeSound, download, makeBuffer, play: engine.shot, onError: lost });
const desk = createDesk({ engine, crate, say: toast, onChange: () => { stale = true; wake(); } });
const needles = [0, 1].map((d) => createNeedle({ heard: (t) => engine.seconds(d, t) }));

const covers = new Map(), screen = $('#screen'); let stale = true, until = 0, running = false;
const app = {
  settings, engine, crate, shots, desk, needles, store, state, say: toast, wake: () => wake(),
  cover(song) { if (!song) return null; if (!covers.has(song.id)) covers.set(song.id, coverUrl(song)); return covers.get(song.id); },
  grab(d) { needles[d].grab(); desk.grab(d); wake(); }, drag(d, by) { needles[d].move(by); desk.drag(d, by); }, drop(d) { needles[d].drop(); desk.drop(d); app.did('scratch', d); wake(); },
  async hit(i) { if (!shots.pads()[i]) { app.openShot(i); return; } try { await shots.hit(i); app.did('shot', null, i); wake(); } catch (error) { toast(error.message); } },
  did() {}, openCrate() {}, openPoint() {}, openShot() {},
};

const views = [0, 1].map((d) => createDeckView({ d, app })), mixer = createMixer({ app }), pads = createPads({ app }), waves = createWaves({ app });
const top = h('header', { class: 'top' }, h('h1', null, 'Cabina'), h('button', { type: 'button', class: 'key' }, glyph('star'), h('span', null, 'Retos')), h('button', { type: 'button', class: 'key rec' }, glyph('record'), h('span', null, 'Grabar')), h('button', { type: 'button', class: 'key', 'aria-label': 'Maleta' }, glyph('crate'), h('span', null, 'Maleta')), h('button', { type: 'button', class: 'key', 'aria-label': 'Ajustes' }, glyph('gear'), h('span', null, 'Ajustes')));
const tabs = pick([['mezcla', 'Mezcla'], ...MODES, ['sonidos', 'Sonidos']], 'mezcla', (id) => showTab(id), { class: 'tabs', 'aria-label': 'Qué mandos se ven' });
/** En el iPhone los mandos de los dos platos comparten sitio. */
function showTab(id) { screen.dataset.tab = id; tabs.set(id); if (MODES.some(([m]) => m === id)) for (const v of views) v.setMode(id); }
screen.replaceChildren(top, waves.el, views[0].el, h('section', { class: 'mix', 'aria-label': 'Mezclador' }, mixer.meet, mixer.eq, mixer.cross, pads.el), views[1].el, tabs);

const alive = () => [0, 1].some((d) => { const r = engine.report.decks[d]; return desk.playing(d) || r.playing || r.hand || needles[d].held || Math.abs(r.speed) > 0.001 || r.loud > 0.01 || desk.decks[d].loading; }) || shots.pads().some((_, i) => engine.isShot(`boton-${i}`));
function frame() {
  const now = performance.now() / 1000, t = engine.now(); for (const needle of needles) needle.at(now, t);
  if (stale) { stale = false; for (const v of views) v.paint(); mixer.paint(); pads.paint(); } for (const v of views) v.frame(); mixer.frame(); pads.frame(); waves.frame();
  if (alive()) until = now + 0.7; if (now < until) requestAnimationFrame(frame); else running = false;
}
function wake() { until = performance.now() / 1000 + 0.7; if (!running) { running = true; requestAnimationFrame(frame); } }

for (const type of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => engine.unlock(), { capture: true, passive: true });
addEventListener('resize', () => { waves.resize(); stale = true; wake(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) state.flush(); else { engine.returned(); wake(); } }); addEventListener('pagehide', () => state.flush()); document.addEventListener('gesturestart', (e) => e.preventDefault());

engine.volume = settings.get('volume'); engine.mix = settings.get('mix'); engine.split = settings.get('split'); engine.send('slip', null, settings.get('slip')); desk.snap = settings.get('snap'); engine.send('curve', null, settings.get('curve')); engine.open(); shots.warm();
const start = state.get('decks', ['neon', 'satelite']); start.forEach((id, d) => { if (id && crate.song(id)) desk.load(d, id); }); wake(); window.cabinaAbierta?.();
if (new URLSearchParams(location.search).has('prueba')) window.cabina = app;
