// Qué suena en un botón: elegir uno de la casa, grabar la voz, traer un archivo o crearlo con IA.
import { nameFromFile } from '../crate.js';
import { openMic } from '../mic.js';
import { encodeWav, peaks } from '../pcm.js';
import { BANK, COLORS, GROUPS } from '../shots.js';
import { dress, VOICE_EFFECTS } from '../voice.js';
import { createView } from './crear.js';
import { clock, glyph, h, icon, pick, press, write } from './dom.js';
import { openSheet } from './sheet.js';

const LONGEST = 15, COLOR_NAMES = { r: 'Rojo', n: 'Naranja', y: 'Amarillo', v: 'Verde', z: 'Azul', l: 'Morado', p: 'Rosa', c: 'Crema' }, AUDIO = 'audio/*,.mp3,.m4a,.aac,.wav,.aif,.aiff,.flac,.caf';
let lastEffect = 'normal';

export function openShot(app, i, { tab } = {}) {
  const { shots } = app, now = () => shots.pads()[i], title = () => now()?.name ?? `Botón ${i + 1}`; let show = tab ?? (!now() && i === BANK - 1 ? 'voz' : 'sonidos'), view = null;
  const sheet = openSheet({ title: title(), tall: true, done: 'Listo', onclose: () => { view?.leave?.(); app.engine.endShot('prueba'); app.repaint(); } }), body = h('div', { class: 'field', style: 'gap:18px' });
  const go = (id) => { view?.leave?.(); view = null; show = id; sheet.foot.replaceChildren(); view = { sonidos: choose, voz: speak, ia: () => createView(app, { kind: 'sonido', slot: i, sheet }) }[id](); body.replaceChildren(view.el); }, tabs = pick([['sonidos', 'Sonidos'], ['voz', 'Mi voz'], ['ia', 'Con IA']], show, go, { 'aria-label': 'De dónde sale el sonido' });
  const place = (id) => { shots.set(i, id); sheet.title(title()); app.repaint(); };

  // —— Elegir ——
  function choose() {
    const el = h('div', { class: 'field', style: 'gap:18px' }), input = h('input', { type: 'file', id: 'sound-file', accept: AUDIO, hidden: true, onchange: () => { const [file] = input.files; input.value = ''; if (file) bring(file); } });
    async function bring(file) { try { const s = await shots.add({ bytes: await file.arrayBuffer(), mime: file.type || 'audio/mpeg', name: nameFromFile(file.name) }); place(s.id); draw(); shots.listen(s.id).catch(() => {}); } catch (error) { app.say(`${file.name}: ${error.message}`, { ms: 7000 }); } }
    const tile = (s) => h('button', { type: 'button', class: 'tile', 'data-c': s.color, 'aria-pressed': String(now()?.id === s.id), onclick: () => { place(s.id); shots.listen(s.id).catch((error) => app.say(error.message)); draw(); } }, icon(s.icon), h('span', null, s.name));
    function edit(s) {
      const name = h('input', { type: 'text', id: 'sound-name', maxlength: 16, autocomplete: 'off', enterkeyhint: 'done', value: s.name, onchange: () => { shots.edit(s.id, { name: name.value }); sheet.title(title()); draw(); }, onkeydown: (e) => { if (e.key === 'Enter') name.blur(); } }), colors = COLORS.map((c) => h('button', { type: 'button', 'data-c': c, 'aria-label': COLOR_NAMES[c], 'aria-pressed': String(s.color === c), onclick: () => { shots.edit(s.id, { color: c }); app.repaint(); draw(); } }));
      return h('div', { class: 'field' }, h('label', { for: 'sound-name' }, 'Nombre y color'), name, h('div', { class: 'swatches', role: 'group', 'aria-label': 'Color' }, colors), h('button', { type: 'button', class: 'danger', onclick: () => app.lock.pass('Borrar un sonido', async () => { const undo = await shots.remove(s.id); sheet.title(title()); app.repaint(); draw(); app.say(`«${s.name}» borrado`, { action: 'Deshacer', onaction: async () => { await undo(); app.repaint(); if (sheet.dialog.open) { sheet.title(title()); draw(); } } }); }) }, glyph('trash'), 'Borrar este sonido'));
    }
    function draw() {
      const top = sheet.body.scrollTop, own = shots.own(), current = now(), groups = GROUPS.map(([id, name]) => [name, id === 'mios' ? own : shots.house().filter((s) => s.group === id)]).filter(([, list]) => list.length);
      el.replaceChildren(input, ...(current?.mine ? [edit(current)] : []), ...groups.map(([name, list]) => h('section', { class: 'group' }, h('h3', null, name), h('div', { class: 'tiles' }, list.map(tile))))); sheet.body.scrollTop = top;
      sheet.foot.replaceChildren(h('label', { class: 'key', for: 'sound-file', role: 'button', tabindex: 0 }, glyph('folder'), 'Desde un archivo'), ...(current ? [h('button', { type: 'button', class: 'key', onclick: () => { place(null); draw(); } }, 'Dejarlo vacío')] : []));
    }
    draw(); return { el };
  }

  // —— La voz ——
  function speak() {
    let state = 'idle', mic = null, take = null, made = null, effect = lastEffect, timer = 0, levels = [], alive = true;
    const canvas = h('canvas', { 'aria-hidden': 'true' }), say = h('div', { class: 'say', role: 'status' }), wave = h('div', { class: 'wave' }, canvas, say), button = h('button', { type: 'button', class: 'key', onclick: () => (state === 'on' ? finish() : record()) }), keep = h('button', { type: 'button', class: 'key cream', onclick: save }, 'Ponerlo en el botón');
    const chips = VOICE_EFFECTS.map(([id, name]) => h('button', { type: 'button', class: 'chip', onclick: () => { effect = lastEffect = id; paint(); apply(); } }, name)), effects = h('div', { class: 'field' }, h('span', null, 'Cómo suena'), h('div', { class: 'wrap', role: 'group', 'aria-label': 'Efecto de voz' }, chips)), name = h('input', { type: 'text', id: 'voice-name', maxlength: 16, autocomplete: 'off', enterkeyhint: 'done', placeholder: 'Mi voz', onkeydown: (e) => { if (e.key === 'Enter') name.blur(); } }), naming = h('div', { class: 'field' }, h('label', { for: 'voice-name' }, 'Nombre'), name);
    function bars(values, color = '#FF8DC6') { const b = canvas.getBoundingClientRect(), dpr = globalThis.devicePixelRatio || 1, g = canvas.getContext('2d'); canvas.width = Math.round(b.width * dpr); canvas.height = Math.round(b.height * dpr); g.fillStyle = color; if (!values.length) return; const step = canvas.width / 58, top = Math.max(0.12, ...values); values.slice(0, 58).forEach((v, k) => { const size = Math.max(2 * dpr, v / top * canvas.height * 0.84); g.fillRect(k * step + step * 0.19, (canvas.height - size) / 2, step * 0.62, size); }); }
    function paint(note) { chips.forEach((c, k) => press(c, VOICE_EFFECTS[k][0] === effect)); effects.hidden = naming.hidden = state !== 'done'; button.className = `key ${state === 'done' ? '' : 'red'}`; button.disabled = state === 'opening' || state === 'saving'; button.replaceChildren(glyph(state === 'on' ? 'stop' : 'record'), { idle: 'Grabar', opening: 'Abriendo el micrófono…', on: 'Parar', done: 'Grabar otra', saving: 'Guardando…' }[state]); write(say, note ?? (state === 'idle' ? 'Di algo: tu nombre, «¡manos arriba!»… La música se calla mientras grabas.' : '')); say.hidden = !say.textContent; sheet.foot.replaceChildren(...(state === 'done' || state === 'saving' ? [button, keep] : [button])); keep.disabled = state === 'saving'; }
    async function record() {
      state = 'opening'; app.engine.endShot('prueba'); levels = []; bars([]); paint();
      try { mic = await openMic(app.engine, { onLevel: (v) => levels.push(v) }); if (!alive) { await mic.close(); return; } state = 'on'; paint(); tick(); } catch (error) { state = take ? 'done' : 'idle'; paint(error.message); }
    }
    function tick() { if (state !== 'on') return; const { seconds } = mic, many = Math.max(1, Math.round(seconds / LONGEST * 58)); bars(Array.from({ length: many }, (_, k) => Math.max(0, ...levels.slice(Math.floor(k / many * levels.length), Math.floor((k + 1) / many * levels.length)))), '#FF5A47'); say.hidden = false; say.classList.add('time'); write(say, clock(seconds)); if (seconds >= LONGEST) { finish(); return; } timer = requestAnimationFrame(tick); }
    async function finish() { cancelAnimationFrame(timer); say.classList.remove('time'); const open = mic; mic = null; state = 'opening'; paint(); const got = await open.stop(); if (!alive) return; try { made = dress(got.data, got.sr, effect); take = got; state = 'done'; hear(); } catch (error) { state = take ? 'done' : 'idle'; paint(error.message); return; } paint(); }
    function apply() { if (take) { made = dress(take.data, take.sr, effect); hear(); } }
    function hear() { bars([...peaks(made.channels, 58)]); app.engine.endShot('prueba'); app.engine.shot('prueba', app.makeBuffer(made.channels, made.sr), { gain: 1.6 }); }
    async function save() { state = 'saving'; paint(); try { const s = await shots.add({ bytes: encodeWav(made.channels, made.sr), mime: 'audio/wav', name: name.value.trim() || 'Mi voz', icon: 'microphone', color: 'c', voice: true }); place(s.id); app.store.persistent?.(); app.say(`«${s.name}» está en el botón ${i + 1}.`); sheet.close(); } catch (error) { state = 'done'; paint(); app.say(error.message); } }
    if (!app.external) { sheet.foot.replaceChildren(); return { el: h('div', { class: 'notice' }, h('p', null, 'En esta vista previa no se puede usar el micrófono. En la app te grabas, eliges cómo suena tu voz y la lanzas desde este botón.')) }; }
    paint(); requestAnimationFrame(() => bars([])); return { el: h('div', { class: 'field', style: 'gap:18px' }, wave, effects, naming), leave() { alive = false; cancelAnimationFrame(timer); mic?.close(); } };
  }

  sheet.body.append(tabs, body); go(show); return sheet;
}
