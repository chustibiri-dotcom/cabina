import test from 'node:test';
import assert from 'node:assert/strict';
import { shrink } from '../js/shrink.js';
import { tone, SR } from './helpers.mjs';

const isMp3 = (bytes) => { const b = new Uint8Array(bytes); return b[0] === 0xff && (b[1] & 0xe0) === 0xe0; };
test('sin otro hilo se comprime en la página, y ocupa mucho menos', async () => { const song = tone(4), { bytes, mime } = await shrink(song, { Worker: class { constructor() { throw new Error('no hay'); } } }); assert.equal(mime, 'audio/mpeg'); assert.ok(isMp3(bytes)); assert.ok(bytes.byteLength < 4 * SR * 4 / 6, String(bytes.byteLength)); assert.equal(song.left.length, 4 * SR, 'la canción se queda entera'); });
test('con otro hilo se le manda a trozos', async () => {
  const seen = []; class Fake { postMessage(m) { seen.push(m); if (m.sr) queueMicrotask(() => this.onmessage({ data: { ready: true } })); if (m.end) queueMicrotask(() => this.onmessage({ data: { bytes: new ArrayBuffer(7) } })); } terminate() { seen.push('fin'); } } const { bytes } = await shrink(tone(4), { Worker: Fake }); assert.equal(bytes.byteLength, 7); assert.equal(seen.filter((m) => m.data).reduce((n, m) => n + m.data[0].length, 0), 4 * SR); assert.equal(seen.at(-1), 'fin');
});
