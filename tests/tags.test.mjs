import test from 'node:test';
import assert from 'node:assert/strict';
import { readTags } from '../js/tags.js';

const bytes = (...parts) => { const list = parts.flatMap((p) => (typeof p === 'string' ? [...new TextEncoder().encode(p)] : typeof p === 'number' ? [p] : [...p])); return Uint8Array.from(list); };
const be = (n, size = 4) => Array.from({ length: size }, (_, i) => (n / 256 ** (size - 1 - i)) & 255), le = (n) => be(n).reverse(), safe = (n) => [21, 14, 7, 0].map((s) => (n >> s) & 127), utf16 = (s) => [0xff, 0xfe, ...[...s].flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])];
const JPG = [0xff, 0xd8, 0xff, 1, 2, 3], tag3 = (version, frames) => { const body = bytes(...frames.map(([id, data]) => bytes(id, version === 4 ? safe(data.length) : version === 2 ? be(data.length, 3) : be(data.length), version === 2 ? [] : [0, 0], data))); return bytes('ID3', version, 0, 0, safe(body.length + 10), body, Array(10).fill(0), [0xff, 0xfb, 0x90, 0], Array(64).fill(0)); };

test('título, artista, tempo y portada de un MP3 (ID3v2.3 y 2.4)', () => {
  for (const version of [3, 4]) { const t = readTags(tag3(version, [['TIT2', bytes(1, utf16('Canción del año'))], ['TPE1', bytes(version === 4 ? 3 : 0, version === 4 ? 'Björk' : [0x42, 0x6a, 0xf6, 0x72, 0x6b])], ['TBPM', bytes(0, '128')], ['TKEY', bytes(0, 'Am')], ['APIC', bytes(0, 'image/jpeg', 0, 3, 'tapa', 0, JPG)]]).buffer); assert.equal(t.title, 'Canción del año'); assert.equal(t.artist, 'Björk'); assert.equal(t.bpm, 128); assert.deepEqual([t.key, t.minor], [9, true]); assert.equal(t.cover.mime, 'image/jpeg'); assert.deepEqual([...t.cover.bytes], JPG); }
});
test('también el ID3v2.2 de iTunes antiguo y el ID3v1 del final', () => {
  const t = readTags(tag3(2, [['TT2', bytes(0, 'Vieja')], ['TP1', bytes(0, 'Alguien\0')], ['PIC', bytes(0, 'JPG', 3, 0, JPG)]]).buffer); assert.equal(t.title, 'Vieja'); assert.equal(t.artist, 'Alguien'); assert.deepEqual([...t.cover.bytes], JPG);
  const old = readTags(bytes(Array(300).fill(1), 'TAG', 'Una canción'.padEnd(30, '\0').slice(0, 29), 'Autor'.padEnd(30, '\0'), Array(65).fill(0)).buffer); assert.match(old.title, /^Una canci/);
});
test('de un M4A', () => {
  const box = (type, ...data) => { const body = bytes(...data); return bytes(be(body.length + 8), typeof type === 'string' ? type : type, body); }, item = (type, kind, data) => box(type, box('data', be(kind), be(0), data)), ilst = box('ilst', item([0xa9, ...bytes('nam')], 1, 'Mi tema'), item([0xa9, ...bytes('ART')], 1, 'Yo'), item('tmpo', 21, be(101, 2)), item('covr', 13, JPG));
  const t = readTags(bytes(box('ftyp', 'M4A ', be(0)), box('free', Array(40).fill(0)), box('moov', box('mvhd', Array(20).fill(0)), box('udta', box('meta', be(0), box('hdlr', Array(12).fill(0)), ilst))), box('mdat', Array(30).fill(7))).buffer); assert.equal(t.title, 'Mi tema'); assert.equal(t.artist, 'Yo'); assert.equal(t.bpm, 101); assert.deepEqual([...t.cover.bytes], JPG);
});
test('de un FLAC', () => {
  const text = (s) => bytes(le(new TextEncoder().encode(s).length), s), comments = bytes(text('x'), le(3), text('TITLE=Sin pérdidas'), text('artist=Nadie'), text('BPM=95')), pic = bytes(be(3), be(9), 'image/png', be(0), be(1), be(1), be(24), be(0), be(JPG.length), JPG);
  const t = readTags(bytes('fLaC', 0, be(34, 3), Array(34).fill(0), 4, be(comments.length, 3), comments, 0x86, be(pic.length, 3), pic).buffer); assert.equal(t.title, 'Sin pérdidas'); assert.equal(t.artist, 'Nadie'); assert.equal(t.bpm, 95); assert.equal(t.cover.mime, 'image/png'); assert.deepEqual([...t.cover.bytes], JPG);
});
test('un archivo raro, cortado o con mentiras no rompe nada', () => {
  assert.deepEqual(readTags(new ArrayBuffer(0)), {}); assert.deepEqual(readTags(bytes('RIFF', Array(60).fill(0)).buffer), {}); const good = tag3(3, [['TIT2', bytes(0, 'Hola')], ['APIC', bytes(0, 'image/jpeg', 0, 3, 0, JPG)]]);
  for (let cut = 0; cut < good.length; cut += 3) assert.doesNotThrow(() => readTags(good.slice(0, cut).buffer)); const liar = good.slice(); liar.set([127, 127, 127, 127], 6); liar.set([255, 255, 255, 255], 14); assert.doesNotThrow(() => readTags(liar.buffer)); assert.equal(readTags(tag3(3, [['TBPM', bytes(0, '9000')]]).buffer).bpm, undefined);
  assert.equal(readTags(tag3(3, [['APIC', bytes(0, 'text/html', 0, 3, 0, '<script>')]]).buffer).cover, undefined, 'solo imágenes');
});
