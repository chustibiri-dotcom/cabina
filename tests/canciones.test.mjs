import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { analyze, firstHit, loudnessOf } from '../js/analyze.js';
import { wheel } from '../js/keys.js';
import { fitsWith } from '../js/browse.js';

const root = new URL('../', import.meta.url), { songs } = JSON.parse(readFileSync(new URL('canciones/indice.json', root))), bar = (s) => 240 / s.bpm;
const hasFfmpeg = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();
const open = (s) => { const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', new URL(s.file, root).pathname, '-f', 's16le', '-ac', '2', '-ar', '24000', '-'], { maxBuffer: 1 << 28 }), x = new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), n = x.length / 2, left = new Int16Array(n), right = new Int16Array(n); for (let i = 0; i < n; i++) { left[i] = x[2 * i]; right[i] = x[2 * i + 1]; } return { left, right, sr: 24000 }; };

test('hay veintidós canciones, cada una con su archivo y sin repetirse', () => {
  assert.equal(songs.length, 22); assert.equal(new Set(songs.map((s) => s.id)).size, 22); assert.equal(new Set(songs.map((s) => s.name)).size, 22);
  for (const s of songs) { const file = new URL(s.file, root); assert.ok(existsSync(file), s.file); assert.equal(statSync(file).size, s.bytes); assert.ok(s.seconds > 150 && s.seconds < 260, `${s.name}: ${s.seconds}`); assert.ok(s.style && s.key >= 0 && s.key < 12); }
});

test('sus puntos caen en compases, en orden y caben en los ocho botones', () => {
  for (const s of songs) { assert.ok(s.marks.length >= 6 && s.marks.length <= 8, `${s.name}: ${s.marks.length}`); assert.equal(s.marks[0][0], 'Entrada'); assert.equal(s.marks.at(-1)[0], 'Final'); s.marks.forEach(([name, at], i) => { const b = (at - s.from) / bar(s); assert.ok(Math.abs(b - Math.round(b)) < 0.002, `${s.name} ${name} ${b}`); assert.equal(Math.round(b) % 4, 0); if (i) assert.ok(at > s.marks[i - 1][1]); }); }
});

test('el hip hop viene en doce estilos distintos, y uno es el hip hop reggae', () => {
  const hiphop = songs.filter((s) => s.family === 'hiphop'), styles = hiphop.map((s) => s.style); assert.equal(hiphop.length, 12, String(styles)); assert.equal(new Set(styles).size, 12, String(styles)); assert.ok(styles.includes('Hip hop reggae'));
  for (const s of songs) assert.equal(/hip hop|trap|drill|phonk/i.test(s.style), s.family === 'hiphop', `${s.name}: ${s.style}`);
});

test('toda canción de la casa tiene otra que combina muy bien con ella', () => { for (const s of songs) assert.ok(songs.some((t) => t !== s && fitsWith(s, t) === 'todo'), `${s.name}, a ${s.bpm}, no tiene pareja`); });

test('hay ritmos para mezclar entre sí', () => { const by = (a, b) => songs.filter((s) => s.bpm >= a && s.bpm <= b).length; assert.ok(by(117, 129) >= 5, 'casa y disco'); assert.ok(by(89, 103) >= 4, 'reguetón, funk y hip hop'); });

const tones = []; // a cuántos pasos queda el tono que se oye del que dice la partitura
for (const s of songs) test(`${s.name}: el oído encuentra el tempo y el uno que dice la partitura`, { skip: !hasFfmpeg && 'hace falta ffmpeg' }, () => {
  const x = open(s), got = analyze(x), times = [1, 0.5, 2, 2 / 3, 4 / 3].find((k) => Math.abs(got.bpm / s.bpm - k) < 0.0006); assert.ok(times === 1 || times === 0.5, `${s.name}: ${got.bpm} en vez de ${s.bpm}`);
  const beat = 60 / s.bpm, off = (got.from - s.from) / beat, whole = Math.round(off); assert.ok(Math.abs(off - whole) * beat < 0.012, `${s.name}: el golpe, a ${((off - whole) * beat * 1000).toFixed(1)} ms`); assert.equal(((whole % 4) + 4) % 4, 0, `${s.name}: el uno, ${whole} tiempos fuera`);
  assert.ok(Math.abs(firstHit(x.left, x.sr) - s.hit) < 0.004); const level = loudnessOf(x); assert.ok(level > -13 && level < -10, `${s.name}: ${level} LUFS`);
  if (got.key !== null) { const far = Math.abs(wheel(got.key, got.minor) - wheel(s.key, s.minor)), steps = Math.min(far, 12 - far); tones.push(steps); assert.ok(steps <= 1, `${s.name}: el tono, a ${steps} pasos en la rueda`); }
});
test('el tono que oye es casi siempre el exacto', { skip: !hasFfmpeg && 'hace falta ffmpeg' }, () => { assert.ok(tones.filter((steps) => !steps).length >= tones.length * 0.85, tones.join(' ')); });
