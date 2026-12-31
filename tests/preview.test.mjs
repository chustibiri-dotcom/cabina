import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreview } from '../js/preview.js';

function setup() {
  const log = [], urls = []; class Element { set src(v) { this.url = v; log.push(`pone ${v}`); } get src() { return this.url; } play() { log.push(`toca ${this.url}`); return Promise.resolve(); } pause() { log.push('para'); } removeAttribute() { this.url = ''; } load() {} }
  const made = [], preview = createPreview({ Element: () => { const e = new Element(); made.push(e); return e; }, link: (audio) => { urls.push(audio); return `url${urls.length}`; }, unlink: (url) => log.push(`suelta ${url}`), onError: (e) => log.push(`error ${e.message}`) }); return { log, made, preview };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

test('el reproductor se despierta dentro del toque y luego suena lo que tardaba en llegar', async () => {
  const s = setup(), states = []; let bring; s.preview.toggle('a', () => new Promise((r) => { bring = r; }), (on) => states.push(on)); assert.match(s.log.at(-1), /^toca url1/, 'algo mudo, en el mismo toque'); assert.deepEqual(states, [true]); bring({ bytes: new ArrayBuffer(4), mime: 'audio/mpeg' }); await tick(); assert.equal(s.log.at(-1), 'toca url2'); s.made[0].onended(); assert.deepEqual(states, [true, false]);
});

test('otro toque lo para, y tocar otro cambia; siempre con el mismo reproductor', async () => {
  const s = setup(), a = [], b = [], audio = async () => ({ bytes: new ArrayBuffer(4), mime: 'audio/mpeg' }); s.preview.toggle('a', audio, (on) => a.push(on)); await tick(); s.preview.toggle('b', audio, (on) => b.push(on)); await tick(); assert.deepEqual(a, [true, false]); assert.deepEqual(b, [true]); s.preview.toggle('b', audio, () => {}); assert.deepEqual(b, [true, false]); assert.equal(s.made.length, 1); s.preview.stop();
});

test('si ya no está o se para antes de llegar, no suena nada', async () => { const s = setup(), states = []; s.preview.toggle('a', async () => null, (on) => states.push(on)); await tick(); assert.deepEqual(states, [true, false]); assert.ok(s.log.some((l) => /error .*ya no está/.test(l))); let bring; s.preview.toggle('b', () => new Promise((r) => { bring = r; }), () => {}); s.preview.stop(); const before = s.log.length; bring({ bytes: new ArrayBuffer(4) }); await tick(); assert.equal(s.log.length, before); });
