// Ajustes: sonido, platos, auriculares, lo de mayores, pantalla y ayuda.
import { countSaved, saveForOffline } from '../offline.js';
import { choosePin } from './candado.js';
import { veniceForm } from './clave.js';
import { glyph, h, pick, slider, toggle } from './dom.js';
import { openSheet } from './sheet.js';

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text), group = (title, ...content) => h('section', { class: 'group' }, h('h3', null, title), ...content), hint = (...content) => h('p', { class: 'hint' }, content);
const CC_BY = 'https://creativecommons.org/licenses/by/4.0/', site = (path) => `https://github.com/${path}`;

export function openSettings(app, focus) {
  const { settings, engine } = app, sheet = openSheet({ title: 'Ajustes', tall: true, done: 'Listo' }), set = (key) => (value) => { settings.set(key, value); app.apply(key); };
  sheet.body.append(
    group('Sonido', h('div', { class: 'field' }, h('span', null, 'Volumen general'), slider({ min: 0, max: 1, step: 0.01, value: settings.get('volume'), label: 'Volumen general', oninput: set('volume') })), toggle('Mezclar con otras apps', settings.get('mix'), set('mix'), 'Deja sonar tu música de fondo. A cambio, el iPhone en silencio también calla esta app.')),
    group('Los platos', toggle('Rayar sin perder el sitio', settings.get('slip'), set('slip'), 'Al soltar el disco, la canción sigue por donde iría. Sin esto, sigue desde donde lo sueltas, como en un vinilo.'), toggle('Puntos y bucles a ritmo', settings.get('snap'), set('snap'), 'Caen siempre en un golpe, aunque los pulses un poco antes o después.'),
      h('div', { class: 'field' }, h('span', null, 'La palanca'), pick([['mezcla', 'Suave, para mezclar'], ['corte', 'Rápida, para rayar']], settings.get('curve'), set('curve'), { 'aria-label': 'Cómo corta la palanca' }))),
    group('Auriculares', toggle('Partir el sonido en dos', settings.get('split'), set('split'), 'Para escuchar una canción antes de que la oigan los demás. Hace falta un cable divisor: por el lado izquierdo sale la mezcla y por el derecho lo que marques con el dibujo de los auriculares.')),
    h('div', { id: 'grownups' }, grownups(app)),
    group('Pantalla', toggle('No apagar la pantalla', settings.get('awake'), set('awake'), 'Mientras la app esté a la vista.')), group('Sin conexión', offline(app)),
    h('div', null, h('details', { id: 'help' }, h('summary', null, '¿No se oye?'), h('ol', null, h('li', null, 'Sube el volumen con los botones laterales mientras suena algo.'), h('li', null, 'Mira si el sonido está saliendo por unos auriculares o un altavoz Bluetooth.'), h('li', null, 'Mira dónde está la palanca: si está en la punta del otro plato, este no suena.'), h('li', null, 'Reinicia el sonido con el botón de abajo. Con iOS 26.0 y 26.1 hay fallos conocidos: conviene actualizar.')),
      h('button', { type: 'button', class: 'key full', onclick: () => { engine.reset(); engine.unlock(); app.hit(0); } }, 'Reiniciar el sonido y probar')),
    h('details', null, h('summary', null, 'Trucos'), h('ul', null, h('li', null, 'Si una canción va retrasada, empújala con las flechas o toca el borde del disco en el sentido en el que gira.'), h('li', null, 'Baja los graves de la que entra antes de mezclar, y cámbialos de golpe cuando entre el bombo.'), h('li', null, 'Toca la tira de arriba o de abajo de las ondas para ir a otra parte de la canción sin perder el ritmo.'), h('li', null, 'Dos toques en un mando lo devuelven a su sitio.'), h('li', null, 'Mantén pulsado un punto para ponerle nombre, y un botón de color para cambiar su sonido.'))), credits(app)));
  if (focus) requestAnimationFrame(() => document.getElementById(focus)?.scrollIntoView({ block: 'start' }));
}

/** El candado y la clave. Con el candado puesto no se ve nada hasta abrirlo. */
function grownups(app) {
  const { lock } = app, box = h('section', { class: 'group' });
  function draw() {
    const shut = lock.on && !lock.open; let form = null;
    if (shut) { box.replaceChildren(h('h3', null, 'Para mayores'), hint('El candado está puesto: aquí están el código y la clave de Venice.'), h('button', { type: 'button', class: 'key', onclick: () => lock.pass('Entrar en los ajustes de mayores', draw) }, glyph('lock'), 'Abrir')); return; }
    const guard = lock.on ? h('div', { class: 'pair' }, h('button', { type: 'button', class: 'key', onclick: () => choosePin(app, draw) }, 'Cambiar código'), h('button', { type: 'button', class: 'key', onclick: () => { lock.clear(); draw(); app.say('Candado quitado.'); } }, 'Quitar candado')) : h('button', { type: 'button', class: 'key', onclick: () => choosePin(app, draw) }, glyph('lock'), 'Poner un candado');
    const inside = app.external ? (form = veniceForm(app, { onsaved: (key) => { if (key) app.offerLock(); } }), [hint('Con una clave de Venice se pueden inventar canciones, sonidos y frases. Cada cosa cuesta unos céntimos, y el precio se ve antes.'), form.el, form.help]) : [hint('En esta vista previa no se puede conectar con Venice.')];
    box.replaceChildren(h('h3', null, 'Para mayores'), hint(lock.on ? 'El candado está puesto. Pide el código para crear con IA, para cambiar la clave y para borrar.' : 'Un código de cuatro cifras para que nadie gaste ni borre sin querer.'), guard, ...inside); form?.verify();
  }
  draw(); return box;
}

function offline(app) {
  const files = app.offlineFiles, line = hint('Mirando lo que hay guardado…'), button = h('button', { type: 'button', class: 'key', hidden: true, onclick: async () => { button.disabled = true; try { await saveForOffline(files, tell); } catch { line.textContent = 'No se ha podido guardar. Puede que falte espacio en el dispositivo.'; } button.disabled = false; } }, 'Guardar todo'), tell = (n) => { const all = n >= files.length; line.textContent = all ? 'Todo está guardado: la app funciona sin conexión.' : `Guardados ${n} de ${files.length} archivos. Son unos 75 MB, así que mejor con wifi.`; button.hidden = all; };
  if (app.external) countSaved(files).then(tell, () => { line.textContent = 'Este navegador no deja guardar la app.'; }); else line.textContent = 'La app instalada funciona sin conexión.'; return h('div', { class: 'field' }, line, button);
}

function credits({ shots }) {
  const list = h('ul'), fill = () => list.replaceChildren(...shots.house().filter((s) => s.credit).map(({ name, credit: [who, license, page] }) => h('li', null, `${name}: `, page ? link(page, who) : who, ` (${license})`)));
  return h('details', { ontoggle: (e) => { if (e.target.open && !list.children.length) fill(); } }, h('summary', null, 'Créditos y licencias'), hint('Las veintidós canciones están escritas para esta app y son libres. Las tocan instrumentos grabados por otras personas:'),
    h('ul', null, h('li', null, 'Piano eléctrico: «samples are from (or based on) ', link(site('sfzinstruments/jlearman.jRhodes3d'), 'jRhodes3d'), '», de Jeffrey Learman (', link(CC_BY, 'CC BY 4.0'), '), recortado e igualado.'), h('li', null, 'Bajo, contrabajo, guitarras y varias percusiones: ', link('https://www.karoryfer.com/karoryfer-samples', 'Karoryfer Samples'), ' (CC0).'), h('li', null, 'Pianos, saxo, armónica, kalimba, vibráfono, marimba y percusión: ', link(site('sgossner/VCSL'), 'Versilian Community Sample Library'), ' (CC0).'), h('li', null, 'Cuerdas, metales, trompeta con sordina y flauta: ', link(site('sgossner/VSCO-2-CE'), 'VSCO 2 Community Edition'), ' (CC0).'),
      h('li', null, 'Baterías: ', link(site('sfzinstruments/virtuosity_drums'), 'Virtuosity Drums'), ', ', link(site('sfzinstruments/karoryfer.big-rusty-drums'), 'Big Rusty Drums'), ' y samples de ', link(site('sonic-pi-net/sonic-pi'), 'Sonic Pi'), ' (CC0); el resto, sintetizadas para esta app.'), h('li', null, 'Coros, golpe de orquesta, castañuelas y rayados: ', link('https://packages.ubuntu.com/source/noble/fluid-soundfont', 'Fluid R3'), ', de Frank Wen (', link('canciones/LICENSE-fluid-r3.txt', 'MIT'), ').'), h('li', null, 'La lluvia de «Lluvia»: «', link('https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/', 'Oculus Audio Pack 01'), '», de Oculus VR, LLC (', link(CC_BY, 'CC BY 4.0'), '), recortada y a menos volumen.'), h('li', null, 'Voces de las canciones y de los botones: ', link(site('hexgrad/kokoro'), 'Kokoro'), ' (Apache 2.0), hechas con inteligencia artificial.')),
    hint('Lo que creas con Venice es para tu uso, y cada modelo tiene sus condiciones: los sonidos de ElevenLabs, por ejemplo, no se pueden repartir sueltos ni en colecciones.'), hint('Dibujos: Fluent Emoji High Contrast © Microsoft (MIT). Letra: Sofia Sans y Sofia Sans Extra Condensed (OFL). Los MP3 se hacen con ', link(site('shijinyu/lamejs'), 'lamejs'), ', basado en LAME (LGPL).'), h('h3', null, 'Sonidos sueltos'), hint('Están recortados e igualados de volumen. Los que no salen aquí se han hecho para la app.'), list);
}
