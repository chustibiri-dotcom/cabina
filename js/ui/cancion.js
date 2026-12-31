// La ficha de una canción: ponerla, cambiarle el nombre, corregirle el ritmo y borrarla.
import { SIDES } from '../desk.js';
import { beatAt, timeOf } from '../grid.js';
import { pullGrid, tapGrid } from '../tapgrid.js';
import { decimal, glyph, h, loading, pick, write } from './dom.js';
import { about } from './maleta.js';
import { openSheet } from './sheet.js';
import { onDrag, onTap } from './touch.js';

const VIEW = 4, TAPS = 8, REST = 1600; // segundos de canción que se ven, toques que hacen falta y ms sin tocar para darlos por acabados
const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

export function openSong(app, id, { ondone = () => {}, onput = () => {} } = {}) {
  const { crate, desk } = app, song = () => crate.song(id); if (!song()) return; const mine = song().source !== 'casa', title = song().name, sheet = openSheet({ title, done: 'Listo', onclose: () => { alive = false; ondone(); } }); let alive = true;
  const line = h('small'), info = () => { write(line, about(song())); sheet.title(song().name); }, { credit, made } = song();
  const name = mine ? h('input', { type: 'text', id: 'song-name', 'aria-label': 'Nombre de la canción', maxlength: 60, autocomplete: 'off', enterkeyhint: 'done', value: song().name, onchange: () => { crate.rename(id, name.value); name.value = song().name; desk.refresh(id); info(); }, onkeydown: (e) => { if (e.key === 'Enter') name.blur(); } }) : h('b', null, song().name);
  const from = credit ? h('small', null, `«${credit.title}», de ${credit.author}, `, credit.page ? link(credit.page, 'ver el original') : '', credit.license && ` (${credit.license})`) : made ? h('small', null, `Creada con IA: «${made.text}»${made.model ? ` · ${made.model}` : ''}`) : mine ? null : h('small', null, song().style);
  const card = h('div', { class: 'song-card' }, h('span', { class: 'art' }, h('img', { src: app.cover(song()), alt: '' })), h('div', null, name, line, from)), put = (d) => h('button', { type: 'button', class: `key side-${d ? 'b' : 'a'}`, onclick: () => { sheet.close(); onput(); app.put(d, id); } }, `Al plato ${SIDES[d]}`);

  // —— El ritmo ——
  const beats = h('div', { class: 'field' }), fix = h('details', { ontoggle: () => { if (fix.open && !beats.children.length) rhythm(); } }, h('summary', null, 'Corregir el ritmo'), beats);
  const grid = () => { const { bpm, from: at } = song(); return bpm ? { bpm, from: at } : null; }, apply = (next) => { crate.regrid(id, next); desk.regrid(id, next ?? grid() ?? { bpm: null, from: 0 }); info(); };

  async function rhythm() {
    const on = [0, 1].find((d) => desk.decks[d].song?.id === id); let wave = on === undefined ? null : desk.decks[on].wave; if (!wave) { beats.replaceChildren(loading()); try { ({ wave } = await crate.open(id)); } catch (error) { beats.replaceChildren(h('p', { class: 'error' }, error.message)); return; } if (!alive) return; }
    let place = 'principio', now = grid(), taps = [], timer = 0, still = null; // `still`: mientras se arrastra, la onda no se mueve de sitio
    const canvas = h('canvas'), strip = h('div', { class: 'grid-strip', role: 'img', 'aria-label': 'La onda de la canción con las rayas del ritmo' }, canvas), tempo = h('b', { class: 'big' }), hint = h('p', { class: 'hint' }), said = h('p', { class: 'hint', role: 'status', hidden: true });
    const start = () => { if (still !== null) return still; const { seconds } = song(), first = now ? Math.max(0, now.from) : 0; return place === 'principio' ? Math.max(0, first - 0.5) : Math.max(0, (place === 'mitad' ? seconds * 0.5 : seconds * 0.85) - VIEW / 2); };
    function draw() {
      const box = canvas.getBoundingClientRect(), dpr = globalThis.devicePixelRatio || 1; if (!box.width) return; const W = canvas.width = Math.round(box.width * dpr), H = canvas.height = Math.round(box.height * dpr), g = canvas.getContext('2d'), at = start(), pps = W / VIEW, mid = H / 2; g.fillStyle = '#8E7F9B';
      for (let x = 0; x < W; x += 2) { const i = Math.floor((at + x / pps) * wave.rate); if (i < 0 || i >= wave.low.length) continue; const y = Math.max(1, (Math.max(wave.low[i], wave.mid[i] * 0.8, wave.high[i] * 0.55) / 255) ** 1.3 * mid * 0.94); g.fillRect(x, mid - y, 1.6, y * 2); }
      if (now) for (let b = Math.ceil(beatAt(now, at) - 1e-6); timeOf(now, b) < at + VIEW; b++) { const one = b % 4 === 0, x = Math.round((timeOf(now, b) - at) * pps); g.fillStyle = one ? '#FFD23F' : '#FBF3E7'; g.fillRect(x - (one ? 1.5 : 1) * dpr, 0, (one ? 3 : 2) * dpr, H); if (one) { g.font = `800 ${15 * dpr}px Sofia, sans-serif`; g.fillText('1', x + 6 * dpr, 16 * dpr); } }
    }
    function paint() { write(tempo, now ? decimal(now.bpm) : '—'); write(hint, !now ? 'No le he encontrado el ritmo. Márcalo con el dedo mientras suena.' : place === 'principio' ? 'Arrastra las rayas hasta que caigan justo en los golpes. La amarilla es el 1, donde empieza a contarse.' : 'Si aquí ya no coinciden, arrástralas: se estiran, y el principio se queda donde está.'); for (const b of [half, slow, fast, double, next]) b.disabled = !now; undo.hidden = !song().fixed; draw(); }
    const set = (next) => { if (next && !(next.bpm >= 40 && next.bpm <= 220)) return; apply(next); now = grid(); paint(); }, times = (k) => () => set({ ...now, bpm: now.bpm * k }), step = (v) => () => set({ ...now, bpm: Math.round((now.bpm + v) * 10) / 10 }), key = (text, label, act) => h('button', { type: 'button', class: 'key', 'aria-label': label, onclick: act }, text);
    const half = key('÷2', 'La mitad de tempo', () => times(0.5)()), slow = key('–', 'Una décima menos', () => step(-0.1)()), fast = key('+', 'Una décima más', () => step(0.1)()), double = key('×2', 'El doble de tempo', () => times(2)()), next = key('Mover el 1', 'El 1 cae un golpe después', () => set({ ...now, from: now.from + 60 / now.bpm })), undo = h('button', { type: 'button', class: 'key', onclick: () => { set(null); } }, glyph('undo'), 'Como estaba');
    onDrag(strip, (e) => { if (!now) return null; const box = strip.getBoundingClientRect(), pps = box.width / VIEW, was = now; still = start(); const at = still + (e.clientX - box.left) / pps; return { move(m) { now = pullGrid(was, at, (m.clientX - e.clientX) / pps); draw(); }, end() { still = null; set(now); } }; });

    async function finish() {
      const found = tapGrid(taps), many = taps.length; taps = []; said.hidden = false; if (many < TAPS || !found) { said.textContent = many < TAPS ? `Con ${many} toques no basta: haz por lo menos ${TAPS}.` : 'No me ha salido. Toca a la vez que el bombo, sin parar.'; return; }
      said.textContent = 'Ajustando…'; try { const s = await crate.study(id, found); if (!alive) return; desk.regrid(id, { bpm: s.bpm, from: s.from }); now = grid(); said.textContent = `Hecho: ${decimal(s.bpm)}.`; info(); paint(); } catch (error) { said.textContent = error.message; }
    }
    const tap = onTap(h('button', { type: 'button', class: 'key cream' }, 'Marcar con el dedo'), () => { const d = [0, 1].find((x) => desk.decks[x].song?.id === id && desk.playing(x)); said.hidden = false; if (d === undefined) { said.textContent = 'Ponla en un plato y en marcha. Luego vuelve aquí y toca este botón al ritmo del bombo.'; return; } taps.push(app.engine.seconds(d)); said.textContent = taps.length < TAPS ? `${taps.length}… sigue al ritmo` : `${taps.length}… cuando pares, lo calculo`; clearTimeout(timer); timer = setTimeout(finish, REST); });
    beats.replaceChildren(pick([['principio', 'Principio'], ['mitad', 'Mitad'], ['final', 'Final']], place, (v) => { place = v; paint(); }, { 'aria-label': 'Qué parte se ve' }), strip, hint, h('div', { class: 'tempo-row' }, half, slow, tempo, fast, double), h('div', { class: 'wrap keys' }, next, tap, undo), said); paint(); requestAnimationFrame(draw);
  }

  const points = mine || !app.state.get('points', {})[id] ? null : h('button', { type: 'button', class: 'key', onclick: () => { crate.resetPoints(id); desk.refresh(id); points.remove(); app.say('Los puntos vuelven a ser los de serie.'); } }, glyph('undo'), 'Volver a los puntos de serie');
  const gone = mine && h('button', { type: 'button', class: 'danger', onclick: () => app.lock.pass('Borrar una canción', async () => { const undo = await crate.remove(id); sheet.close(); app.crateChanged(); app.say(`«${title}» borrada`, { action: 'Deshacer', onaction: async () => { await undo(); app.crateChanged(); } }); }) }, glyph('trash'), 'Borrar la canción');
  sheet.body.append(...[card, h('div', { class: 'pair' }, put(0), put(1)), fix, points, gone].filter(Boolean)); info(); if (!song().bpm) fix.open = true;
}
