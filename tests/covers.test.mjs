import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { coverOf, DRAWN } from '../js/covers.js';

const { songs } = JSON.parse(await readFile(new URL('../canciones/indice.json', import.meta.url), 'utf8'));
const sound = (svg) => { assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 100 100">/); assert.match(svg, /<\/svg>$/); assert.doesNotMatch(svg, /NaN|undefined|Infinity/); assert.equal((svg.match(/<g/g) ?? []).length, (svg.match(/<\/g>/g) ?? []).length); };

test('cada canción de la casa tiene su portada, y no hay dos iguales', () => { const all = songs.map((s) => coverOf(s)); all.forEach(sound); assert.equal(new Set(all).size, songs.length); });
test('las portadas de la casa están dibujadas a mano, una para cada canción', () => { assert.deepEqual(songs.map((s) => s.id).filter((id) => !DRAWN.includes(id)), []); });
test('una canción propia siempre tiene la misma portada, y casi nunca la de otra', () => { const all = Array.from({ length: 60 }, (_, i) => coverOf({ id: `mia-${i * 7919}` })); all.forEach(sound); assert.equal(coverOf({ id: 'mia-0' }), all[0]); assert.ok(new Set(all).size > 50, `${new Set(all).size} distintas de 60`); });
test('una portada pesa poco', () => { for (const s of songs) assert.ok(coverOf(s).length < 4000, `${s.id}: ${coverOf(s).length}`); });
