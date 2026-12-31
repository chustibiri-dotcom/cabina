// Lo que un archivo de música dice de sí mismo: título, artista, tempo, tono y portada. Lee ID3, M4A y FLAC. Nunca falla: si algo no se entiende, se salta.
import { readTitle } from './analyze.js';

const text = (bytes, code = 'utf-8') => new TextDecoder(code).decode(bytes), ascii = (bytes, at, n) => String.fromCharCode(...bytes.subarray(at, at + n)), tidy = (s) => s.replace(/\0[\s\S]*$/, '').trim().slice(0, 80);
const CODES = ['windows-1252', 'utf-16', 'utf-16be', 'utf-8'], number = (b, at, n = 4) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + (b[at + i] ?? 0); return v; }, safe = (b, at) => ((b[at] & 127) << 21) | ((b[at + 1] & 127) << 14) | ((b[at + 2] & 127) << 7) | (b[at + 3] & 127);

/** Algunos FLAC llevan delante una etiqueta ID3, como los que manda Venice. Hay aparatos que entonces no los reconocen: se les quita. */
export function bareFlac(buffer) { const b = new Uint8Array(buffer); if (b.length < 14 || ascii(b, 0, 3) !== 'ID3') return buffer; const at = 10 + safe(b, 6) + (b[5] & 16 ? 10 : 0); return ascii(b, at, 4) === 'fLaC' ? buffer.slice(at) : buffer; }

/** Deja solo lo que sirve. */
function finish({ title, artist, bpm, key, cover }) {
  const out = {}, pace = Number(String(bpm ?? '').replace(',', '.')), tone = key ? readTitle(` ${/m$/i.test(key) || /min/i.test(key) ? key : `${key} major`}`) : null;
  if (title && tidy(title)) out.title = tidy(title); if (artist && tidy(artist)) out.artist = tidy(artist); if (pace >= 50 && pace <= 220) out.bpm = pace; if (tone && tone.key !== null) { out.key = tone.key; out.minor = tone.minor; }
  if (cover?.bytes.length && /^image\/(jpeg|png|webp|gif)$/.test(cover.mime)) out.cover = { bytes: cover.bytes.slice(), mime: cover.mime }; return out;
}

function id3(b) {
  const version = b[3], short = version === 2, head = short ? 6 : 10, end = Math.min(b.length, 10 + safe(b, 6)), got = {}; let at = 10; if (version > 2 && b[5] & 64) at += version === 4 ? safe(b, 10) : number(b, 10) + 4;
  while (at + head < end) {
    const id = ascii(b, at, short ? 3 : 4); if (!/^[A-Z0-9]{3,4}$/.test(id)) break; const size = short ? number(b, at + 3, 3) : version === 4 ? safe(b, at + 4) : number(b, at + 4), data = b.subarray(at + head, Math.min(end, at + head + size)); at += head + size; if (!data.length) continue;
    const name = { TT2: 'title', TIT2: 'title', TP1: 'artist', TPE1: 'artist', TBP: 'bpm', TBPM: 'bpm', TKE: 'key', TKEY: 'key' }[id];
    if (name) got[name] ??= text(data.subarray(1), CODES[data[0]] ?? 'utf-8'); else if ((id === 'APIC' || id === 'PIC') && (!got.cover || data[got.cover.kindAt] === 3)) got.cover ??= picture(data, short);
  }
  return got;
}
function picture(data, short) {
  let at = 1, mime; if (short) { mime = { JPG: 'image/jpeg', PNG: 'image/png' }[ascii(data, 1, 3)] ?? ''; at = 4; } else { const stop = data.indexOf(0, 1); mime = ascii(data, 1, Math.max(0, stop - 1)).toLowerCase().replace('image/jpg', 'image/jpeg'); at = stop + 1; }
  at++; const wide = data[0] === 1 || data[0] === 2; while (at < data.length && (data[at] !== 0 || (wide && data[at + 1] !== 0))) at += wide ? 2 : 1; return { mime, bytes: data.subarray(at + (wide ? 2 : 1)) };
}

function mp4(b) {
  const got = {}, names = { '\xa9nam': 'title', '\xa9ART': 'artist', tmpo: 'bpm', covr: 'cover' };
  const walk = (at, end, visit) => { while (at + 8 <= end) { let size = number(b, at), head = 8; if (size === 1) { size = number(b, at + 8, 8); head = 16; } if (size === 0) size = end - at; if (size < head) return; visit(ascii(b, at + 4, 4), at + head, Math.min(end, at + size)); at += size; } };
  const item = (type) => (at, end) => walk(at, end, (box, from, to) => { if (box !== 'data' || from + 8 > to) return; const kind = number(b, from), data = b.subarray(from + 8, to), name = names[type]; got[name] ??= name === 'cover' ? { mime: { 13: 'image/jpeg', 14: 'image/png' }[kind] ?? (data[0] === 0x89 ? 'image/png' : 'image/jpeg'), bytes: data } : name === 'bpm' ? number(data, 0, data.length) : text(data); });
  const step = (at, end) => walk(at, end, (box, from, to) => { if (['moov', 'udta', 'ilst'].includes(box)) step(from, to); else if (box === 'meta') step(from + 4, to); else if (names[box]) item(box)(from, to); }); step(0, b.length); return got;
}

function flac(b) {
  const got = {}, little = (at) => b[at] + b[at + 1] * 256 + b[at + 2] * 65536 + b[at + 3] * 16777216;
  for (let at = 4, last = false; !last && at + 4 < b.length;) {
    last = Boolean(b[at] & 128); const kind = b[at] & 127, size = number(b, at + 1, 3), from = at + 4, end = Math.min(b.length, from + size); at = from + size;
    if (kind === 4) { let p = from + 4 + little(from), count = little(p); p += 4; while (count-- > 0 && p + 4 < end) { const n = little(p), [, key, value] = /^([^=]+)=([\s\S]*)$/.exec(text(b.subarray(p + 4, Math.min(end, p + 4 + n)))) ?? []; p += 4 + n; const name = { TITLE: 'title', ARTIST: 'artist', BPM: 'bpm', INITIALKEY: 'key' }[key?.toUpperCase()]; if (name) got[name] ??= value; } }
    if (kind === 6 && !got.cover) { let p = from + 4; const mime = ascii(b, p + 4, Math.min(40, number(b, p))); p += 4 + number(b, p); p += 4 + number(b, p) + 16; got.cover = { mime, bytes: b.subarray(p + 4, Math.min(end, p + 4 + number(b, p))) }; }
  }
  return got;
}

/** @returns {{ title?: string, artist?: string, bpm?: number, key?: number, minor?: boolean, cover?: { bytes: Uint8Array, mime: string } }} */
export function readTags(buffer) {
  const b = new Uint8Array(buffer);
  try {
    if (b.length < 12) return {}; if (ascii(b, 0, 3) === 'ID3') return finish(id3(b)); if (ascii(b, 4, 4) === 'ftyp') return finish(mp4(b)); if (ascii(b, 0, 4) === 'fLaC') return finish(flac(b));
    const end = b.length - 128; if (end > 0 && ascii(b, end, 3) === 'TAG') return finish({ title: text(b.subarray(end + 3, end + 33), CODES[0]), artist: text(b.subarray(end + 33, end + 63), CODES[0]) });
  } catch { /* se queda sin datos */ } return {};
}
