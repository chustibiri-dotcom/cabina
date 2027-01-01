// Monta una canción entera a partir de su partitura (partes, pistas y lo que pasa en cada una) y la deja lista para pinchar.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { Echo, Room } from '../../js/fx.js';
import { MORE, moving, riser, impact, bell, widen } from './sintes.mjs';

const COMPAS = pathToFileURL(resolve(process.env.COMPAS ?? new URL('../../../compas', import.meta.url).pathname) + '/');
const load = (file) => import(new URL(file, COMPAS));
const [{ renderLoop, barFrames, loopBars }, { LOOPS, ROWS }, { SYNTHS }, { SOUNDS }, { MOODS }, { readDrums }, { random, seedOf, loudness, peakOf, gainLoop }, { openBank }] = await Promise.all(['js/render.js', 'js/loops/index.js', 'js/synths.js', 'js/sounds.js', 'js/theory.js', 'js/patterns.js', 'js/dsp.js', 'herramientas/banco.mjs'].map(load));

export const SR = 48000, LEAD = 0.1; // segundos de silencio antes del primer golpe: así se encuentra igual en cualquier navegador
Object.assign(SYNTHS, MORE); for (const id of Object.keys(MORE)) SOUNDS[id] = { name: id, use: [] };
const MINOR = [0, 2, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11];
Object.assign(MOODS, {
  fijo: { name: 'Fijo', minor: true, scale: MINOR, chords: [[0, 'm'], [0, 'm'], [0, 'm'], [0, 'm']] },
  himno: { name: 'Himno', minor: true, scale: MINOR, chords: [[8, 'M'], [10, 'D'], [0, 'm'], [3, 'M']] },
  trampa: { name: 'Trampa', minor: true, scale: MINOR, chords: [[0, 'm'], [0, 'm'], [8, 'M'], [7, 'H', HARMONIC]] },
  viaje: { name: 'Viaje', minor: true, scale: MINOR, chords: [[0, 'm'], [3, 'M'], [10, 'D'], [8, 'M']] },
  raiz: { name: 'Raíz', minor: true, scale: MINOR, chords: [[0, 'm'], [10, 'D'], [8, 'M'], [10, 'D']] },
  frigio: { name: 'Frigio', minor: true, scale: [0, 1, 3, 5, 7, 8, 10], chords: [[0, 'm'], [0, 'm'], [0, 'm'], [0, 'm']] },
  cielo: { name: 'Cielo', minor: true, scale: MINOR, chords: [[8, 'M'], [10, 'D'], [0, 'm'], [0, 'm']] },
});

export const bank = await openBank();
const voices = new Map();
async function voice(id) {
  if (!voices.has(id)) { const file = [COMPAS, new URL('../../', import.meta.url)].flatMap((home) => ['flac', 'mp3'].map((type) => new URL(`sonidos/${id}.${type}`, home).pathname)).find(existsSync), raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 }), x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), n = x.length / 2; voices.set(id, [0, 1].map((c) => Float32Array.from({ length: n }, (_, i) => x[i * 2 + c]))); }
  return voices.get(id);
}

const stereo = (n) => [new Float32Array(n), new Float32Array(n)];
const busOf = (row) => ({ bateria: 'drums', percusion: 'perc', bajo: 'bass' })[row] ?? 'music';
/** Una pista: el nombre de un loop de Compás o una partitura propia, con lo que se le quiera cambiar. */
function trackOf(name, what) { const raw = typeof what === 'string' ? { use: what } : what, base = raw.use ? LOOPS[raw.use] : {}; if (raw.use && !base) throw new Error(`No existe el loop ${raw.use}`); const loop = { ...base, ...raw, gain: (raw.gain ?? base.gain ?? 0) + (raw.plus ?? 0), id: raw.id ?? raw.use ?? name }; if (!ROWS.includes(loop.row)) throw new Error(`Falta la fila de ${name}`); return loop; }

/** Una batería tocada, no copiada: ocho compases seguidos en los que ningún golpe cae exactamente igual que el anterior. */
const alive = (loop, song) => (song.vivo && loop.kind === 'drums' && 8 % loopBars(loop) === 0 && loopBars(loop) > 1 ? { ...loop, bars: 8, loose: loop.loose ?? song.vivo / 1000 } : song.vivo && loop.kind === 'drums' ? { ...loop, loose: loop.loose ?? song.vivo / 1000 } : loop);

/** «bajo», «bajo@8» (entra en el compás 8 de la parte), «bajo@0-8» (solo del 0 al 8) o «bajo@-4» (los cuatro últimos). */
function readPlay(text, bars) { return text.trim().split(/\s+/).filter(Boolean).map((token) => { const [name, when = '0'] = token.split('@'), [a, b] = when.startsWith('-') ? [bars + Number(when), bars] : when.split('-').map(Number); return { name, from: a, to: b ?? bars }; }); }

/** Una batería con más pegada: debajo de cada bombo, un golpe corto y redondo afinado con la canción; encima, lo que hace que se oiga también en el altavoz de una tableta; y todo un poco más apretado. */
export function pegar(drums, song) {
  const n = drums[0].length, low = new Float32Array(n), knock = new Float32Array(n), round = new Float32Array(n), ms = (t) => 1 - Math.exp(-1000 / (t * SR)), a = ms(3), b = ms(45), root = 440 * 2 ** ((song.key - 9) / 12), deep = [root / 8, root / 4, root * 1.5 / 8, root * 1.5 / 4, root * 1.5 / 16].find((f) => f >= 46 && f < 63) ?? 52;
  for (let i = 0; i < n; i++) low[i] = (drums[0][i] + drums[1][i]) / 2; moving(low, SR, () => 130, {});
  let fast = 0, slow = 0, since = SR, force = 0, phase = 0;
  for (let i = 0; i < n; i++) { const v = Math.abs(low[i]); fast += (v - fast) * a; slow += (v - slow) * b; since++;
    if (since > 0.09 * SR && fast > 0.03 && fast > 1.5 * slow) { since = 0; phase = 0; force = 0; for (let k = i; k < Math.min(n, i + 0.02 * SR); k++) force = Math.max(force, Math.abs(low[k])); }
    const t = since / SR; if (t > 0.5) continue; phase += 2 * Math.PI * deep * (1 + 2.4 * Math.exp(-t / 0.014)) / SR; round[i] = Math.sin(phase) * force * Math.min(1, t / 0.003) * Math.exp(-t / 0.085); knock[i] = Math.tanh(low[i] * 9) * Math.min(1, t / 0.001) * Math.exp(-t / 0.06); }
  moving(knock, SR, () => 170, { kind: 'high' }); moving(knock, SR, () => 2600, {});
  const [sub, hit] = song.pegada; for (const x of drums) { const tight = x.map((v) => Math.tanh(v * 4.5)); moving(tight, SR, () => 70, { kind: 'high' }); moving(tight, SR, () => 9000, {}); for (let i = 0; i < n; i++) x[i] += round[i] * sub + knock[i] * 0.22 * hit + tight[i] * 0.13; bell(x, SR, 205, 2.5, 1); bell(x, SR, 5200, 2, 0.7); }
}

/** Un sonido rebotando a tresillos con el tempo, con su cola. */
function rebote(x, most, bar) { const unit = new Echo(SR), size = Math.min(most, x[0].length + 6 * SR), dry = x.map((y) => { const z = new Float32Array(size); z.set(y.subarray(0, size)); return z; }), wet = stereo(size); unit.start(3 * bar / 16 / SR); for (let i = 0; i < size; i += 128) { const e = Math.min(size, i + 128); unit.process(dry[0].subarray(i, e), dry[1].subarray(i, e), wet[0].subarray(i, e), wet[1].subarray(i, e), e - i); } return wet; }

export async function build(song) {
  const bar = barFrames(song.bpm, SR), beat = bar / 4, tracks = Object.fromEntries(Object.entries(song.tracks).map(([name, what]) => [name, alive(trackOf(`${song.id}-${name}`, what), song)])), rnd = random(seedOf(song.id));
  let at = 0; const parts = song.form.map(([name, bars, play, fx = {}]) => { const part = { name, bars, fx, at, play: readPlay(play, bars) }; at += bars; return part; });
  const bars = at, n = bars * bar + 3 * SR, bus = { drums: stereo(n), perc: stereo(n), bass: stereo(n), music: stereo(n), top: stereo(n) }, cooked = {}, kicks = [];
  const audio = (name) => (cooked[name] ??= renderLoop(tracks[name], { ...song, mood: tracks[name].mood ?? song.mood }, bank, SR).channels);

  for (const [k, part] of parts.entries()) {
    const cut = Math.round((part.fx.corte ?? 0) * beat);
    for (const { name, from, to } of part.play) {
      const loop = tracks[name]; if (!loop) throw new Error(`${song.id}: falta la pista ${name}`); const x = audio(name), size = x[0].length, group = busOf(loop.row), out = bus[loop.dry ? 'top' : group], start = (part.at + from) * bar, end = (part.at + to) * bar - (to === part.bars ? cut : 0);
      const goes = (other, edge) => other?.play.some((p) => p.name === name && (edge === 'end' ? p.to === other.bars && !(other.fx.corte > 0) : p.from === 0)), soft = group === 'music' ? 0.09 * SR : 0.006 * SR, joined = from === 0 && goes(parts[k - 1], 'end'), follows = to === part.bars && !cut && goes(parts[k + 1], 'start'), more = follows ? 0 : soft;
      const lazy = loop.dry || (group !== 'music' && group !== 'bass') ? 0 : (song.relajo ?? 0) / 1000 * SR * (group === 'bass' ? 0.5 : 1), turn = random(seedOf(name))() * 6.28;
      for (let c = 0; c < 2; c++) for (let i = start; i < Math.min(n, end + more); i++) { let g = joined ? 1 : Math.min(1, (i - start) / (0.002 * SR) + 0.02), v = x[c][i % size]; if (i >= end) g *= 1 - (i - end) / more; if (lazy) { const late = i - lazy * (0.5 + 0.32 * Math.sin(i / SR * 1.31 + turn) + 0.16 * Math.sin(i / SR * 3.43 + 2 * turn)), j = Math.floor(late), f = late - j, at = (k) => x[c][((k % size) + size) % size]; v = late < start && !joined ? 0 : at(j) + (at(j + 1) - at(j)) * f; } out[c][i] += v * g; }
      if (loop.parts?.bombo && !loop.quiet) for (const e of readDrums({ bombo: loop.parts.bombo }, loopBars(loop))) for (let b = part.at + from; b < part.at + to; b++) if (b % loopBars(loop) === Math.floor(e.step / 16)) { const t = b * bar + (e.step % 16) * bar / 16; if (t < end) kicks.push([t, e.level]); }
    }
  }
  if (song.pegada) pegar(bus.drums, song);
  for (const part of parts) {
    const cut = Math.round((part.fx.corte ?? 0) * beat);
    const put = (x, start, gain, out = bus.top) => { for (let c = 0; c < 2; c++) for (let i = 0; i < x[c].length && start + i < n; i++) if (start + i >= 0) out[c][start + i] += x[c][i] * gain; }, end = (part.at + part.bars) * bar;
    if (part.fx.golpe) put(impact(Math.round(3 * SR), SR, rnd), part.at * bar, 0.42 * (part.fx.golpe === true ? 1 : part.fx.golpe));
    if (part.fx.riser) { const len = part.fx.riser * bar - cut; put(riser(len, SR, rnd, { note: 220 * 2 ** (((song.key + 3) % 12) / 12) / 2 }), end - cut - len, 0.55); }
    if (part.fx.cae) { const len = 2 * bar, x = riser(len, SR, rnd, { from: 500, to: 7000 }); for (const y of x) y.reverse(); put(x, part.at * bar, 0.35); }
    if (part.fx.redoble) { // la caja se va juntando hasta el golpe
      const len = part.fx.redoble, kit = bank.kit(song.kit ?? 'club'), hit = kit.pieces.caja, rate = kit.sr / SR, first = part.at + part.bars - len; let step = 0; const total = len * 16 - (part.fx.corte ?? 0) * 4;
      while (step < total) { const p = step / total, gap = p < 0.5 ? 4 : p < 0.75 ? 2 : p < 0.92 ? 1 : 0.5, g = (0.1 + 0.34 * p * p) * (gap < 1 ? 0.8 : 1), s = Math.round((first * 16 + step) * bar / 16); for (let i = 0; i * rate < hit.length - 1 && s + i < n; i++) { const pos = i * rate, j = Math.floor(pos), v = (hit[j] + (hit[j + 1] - hit[j]) * (pos - j)) * g; bus.top[0][s + i] += v; bus.top[1][s + i] += v; } step += gap; }
    }
    if (part.fx.eco) { const len = part.fx.eco * beat, s = end - cut - len, wet = rebote(bus.music.map((x) => Float32Array.from({ length: len }, (_, i) => x[s + i] * Math.min(1, i / 480, (len - i) / 480))), n - s, bar); put(wet, s, 0.7); } // lo último que suena se queda rebotando
    if (part.fx.frena) { const len = part.fx.frena * beat, s = end - len; for (const x of [bus.drums, bus.perc, bus.bass, bus.music].flat()) { const was = x.slice(s, end); for (let i = 0; i < len; i++) { const pos = i - i * i / (2 * len), j = Math.floor(pos), f = pos - j; x[s + i] = (was[j] + ((was[j + 1] ?? 0) - was[j]) * f) * Math.min(1, (len - i) / (0.25 * len)); } } } // como cuando se para el plato con la mano
    const region = (x, fn) => { const s = part.at * bar, y = x.subarray(s, end); fn(y); }, time = part.bars * bar / SR;
    if (part.fx.abre) { const [a, b] = part.fx.abre; for (const x of [...bus.music, ...(part.fx.grave ? bus.bass : [])]) region(x, (y) => moving(y, SR, (t) => a * (b / a) ** (t / time), { q: 0.95 })); }
    if (part.fx.lejos) { const [a, b] = part.fx.lejos; for (const x of [...bus.drums, ...bus.perc]) region(x, (y) => moving(y, SR, (t) => a * (b / a) ** ((t / time) ** 2), { q: 0.8 })); } // la batería, como si sonara en la habitación de al lado
    for (const [inBar, step, steps, who = 'drums perc'] of part.fx.calla ?? []) { const s = Math.round((part.at + inBar) * bar + step * bar / 16), e = Math.round(s + steps * bar / 16), soft = 0.004 * SR; for (const name of who.split(' ')) for (const x of bus[name]) for (let i = s - soft; i < e; i++) if (i >= 0 && i < n) x[i] *= Math.max(0, (s - i) / soft, i > e - soft ? 1 - (e - i) / soft : 0); } // un silencio de un golpe también es ritmo
    if (part.fx.sube) { const [a, b] = part.fx.sube; for (const x of [...bus.drums, ...bus.perc, ...bus.bass, ...bus.music]) region(x, (y) => moving(y, SR, (t) => a * (b / a) ** ((t / time) ** 1.6), { kind: 'high', q: 0.8 })); }
    if (part.fx.nivel) for (const [name, db] of Object.entries(part.fx.nivel)) for (const x of bus[name]) region(x, (y) => { const g = 10 ** (db / 20); for (let i = 0; i < y.length; i++) y[i] *= g; });
  }
  // Cada familia, en su sitio: lo agudo se abre, lo que raspa se suaviza y los graves se quedan en el centro.
  for (const x of bus.music) { moving(x, SR, () => 120, { kind: 'high' }); bell(x, SR, 260, -2.5, 0.8); bell(x, SR, 3300, -2.5, 0.9); } for (const x of bus.bass) bell(x, SR, 240, -3, 0.9); for (const x of bus.perc) bell(x, SR, 7500, -3, 0.6);
  widen(bus.music, SR, song.ancho ?? 0.55, 260); widen(bus.perc, SR, 0.6, 500); widen(bus.drums, SR, 0.38, 2500); for (const name of ['perc', 'bass']) for (const x of bus[name]) { const g = 10 ** ((name === 'bass' ? 1.5 + (song.graves ?? 0) : -1.5) / 20); for (let i = 0; i < n; i++) x[i] *= g; }
  // El bombo se hace sitio: lo demás baja un instante con cada golpe.
  if (song.bombea) { const duck = new Float32Array(n).fill(1), len = Math.round(beat * 0.8); for (const [t, level] of kicks) { const s = Math.round(t); for (let i = -96; i < len; i++) { const j = s + i; if (j < 0 || j >= n) continue; const g = i < 0 ? 1 - song.bombea * level * (1 + i / 96) : 1 - song.bombea * level * (1 - i / len) ** 1.8; if (g < duck[j]) duck[j] = g; } } for (const x of [...bus.bass, ...bus.music]) for (let i = 0; i < n; i++) x[i] *= duck[i]; }
  for (const [id, part, inBar, step, { gain = 1, echo = 0 } = {}] of song.voices ?? []) {
    const x = await voice(id), s = Math.round((parts[part].at + inBar) * bar + step * bar / 16); for (let c = 0; c < 2; c++) for (let i = 0; i < x[c].length && s + i < n; i++) bus.top[c][s + i] += x[c][i] * 0.62 * gain;
    if (echo) { const wet = rebote(x, n - s, bar); for (let c = 0; c < 2; c++) for (let i = 0; i < wet[c].length; i++) bus.top[c][s + i] += wet[c][i] * 0.5 * gain * echo; }
  }
  // Un fondo de la calle (lluvia, por ejemplo) que da vueltas sin que se note dónde empieza, y que entra y se va poco a poco.
  for (const [id, from, to, gain] of song.fondo ?? []) { const x = await voice(id), fade = SR, turn = x[0].length - fade, s = parts[from].at * bar, end = Math.min(n, (parts[to].at + parts[to].bars) * bar); for (let c = 0; c < 2; c++) for (let i = s; i < end; i++) { const p = (i - s) % turn, back = i - s >= turn && p < fade ? x[c][turn + p] * (1 - p / fade) : 0; bus.top[c][i] += (x[c][p] * (i - s >= turn && p < fade ? p / fade : 1) + back) * gain * Math.min(1, (i - s) / (1.5 * SR), (end - i) / (3 * SR)); } }
  // Una sala común para que las colas no se corten en seco.
  const room = new Room(SR), send = stereo(n), wet = stereo(n); room.on = true; for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) send[c][i] = bus.music[c][i] * (song.sala ?? 0.16) + bus.top[c][i] * 0.22 + bus.drums[c][i] * 0.015;
  if (song.pegada) for (let c = 0; c < 2; c++) { const air = Float32Array.from(bus.drums[c]); moving(air, SR, () => 280, { kind: 'high' }); for (let i = 0; i < n; i++) send[c][i] += air[i] * 0.09; }
  for (let i = 0; i < n; i += 128) { const e = Math.min(n, i + 128); room.process(send[0].subarray(i, e), send[1].subarray(i, e), wet[0].subarray(i, e), wet[1].subarray(i, e), e - i); }
  const lead = Math.round(LEAD * SR), mix = stereo(n + lead); for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) mix[c][i + lead] = bus.drums[c][i] + bus.perc[c][i] + bus.bass[c][i] + bus.music[c][i] + bus.top[c][i] + wet[c][i];
  if (song.cinta) { gainLoop(mix, song.cinta / peakOf(mix)); for (const x of mix) { for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]); moving(x, SR, () => 12500, {}); } } // una cinta grabada demasiado fuerte
  master(mix, song.fuerza ?? -11);
  const seen = {}, shown = parts.filter((p) => p.fx.punto !== false), marks = shown.map((p) => { seen[p.name] = (seen[p.name] ?? 0) + 1; return [shown.filter((q) => q.name === p.name).length > 1 ? `${p.name} ${seen[p.name]}` : p.name, LEAD + p.at * bar / SR]; });
  return { channels: mix, sr: SR, bpm: 240 * SR / bar, from: LEAD, seconds: mix[0].length / SR, bars, marks };
}

/** Pegamento, volumen común y un tope que no deja pasar ningún pico. */
export function master(mix, target) {
  const n = mix[0].length; for (const x of mix) moving(x, SR, () => 26, { kind: 'high' });
  gainLoop(mix, 0.5 / peakOf(mix)); let env = 0; const up = 1 - Math.exp(-1 / (0.012 * SR)), down = 1 - Math.exp(-1 / (0.16 * SR));
  for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i])); env += (v - env) * (v > env ? up : down); const over = env / 0.16, g = over > 1 ? over ** -0.42 : 1; mix[0][i] *= g; mix[1][i] *= g; }
  for (let round = 0; round < 3; round++) { gainLoop(mix, 10 ** ((target - loudness(mix, SR)) / 20)); limit(mix, 0.86); }
}
function limit(mix, top, ahead = 144) {
  const n = mix[0].length, need = new Float32Array(n); for (let i = 0; i < n; i++) { const v = Math.max(Math.abs(mix[0][i]), Math.abs(mix[1][i])); need[i] = v > top ? top / v : 1; }
  const low = new Float32Array(n), queue = new Int32Array(n); let head = 0, tail = 0; // el mínimo de lo que viene
  for (let i = 0; i < n + ahead; i++) { if (i < n) { while (tail > head && need[queue[tail - 1]] >= need[i]) tail--; queue[tail++] = i; } const j = i - ahead; if (j >= 0) { while (queue[head] < j) head++; low[j] = need[queue[head]]; } }
  let g = 1, sum = ahead; const free = 1 - Math.exp(-1 / (0.09 * SR)), held = new Float32Array(n); for (let i = 0; i < n; i++) { g = low[i] < g ? low[i] : g + (low[i] - g) * free; held[i] = g; }
  for (let i = 0; i < n; i++) { sum += held[i] - (i >= ahead ? held[i - ahead] : 1); const v = Math.min(held[i], sum / ahead); mix[0][i] = Math.max(-top, Math.min(top, mix[0][i] * v)); mix[1][i] = Math.max(-top, Math.min(top, mix[1][i] * v)); }
}

export { loudness, peakOf };
export const isMinor = (mood) => MOODS[mood].minor;
