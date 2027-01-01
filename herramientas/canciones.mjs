// Fabrica las canciones de serie:  node herramientas/canciones.mjs [neon satelite …] [--wav carpeta]
// Hacen falta ffmpeg y una copia de Compás al lado (o en COMPAS=…), de donde salen los instrumentos. Con --wav solo las deja en esa carpeta para oírlas.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync, unlinkSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2), take = (flag) => (args.includes(flag) ? args.splice(args.indexOf(flag), 2)[1] : null), wavs = take('--wav'), one = take('--una');
const folder = new URL('../canciones/', import.meta.url), index = new URL('indice.json', folder);
mkdirSync(folder, { recursive: true });
if (one) { const entry = await make(one); console.log(JSON.stringify(entry)); process.exit(0); }

const { SONGS } = await import('./canciones/partituras.mjs'), queue = SONGS.map((s) => s.id).filter((id) => !args.length || args.includes(id)), done = new Map();
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const id = queue.shift(), entry = await child(id); done.set(id, entry.song); console.log(entry.says); } })); // cuatro a la vez, cada una en su proceso
if (!wavs) { // de las que no se han vuelto a hacer solo se ponen al día el nombre y el estilo
  const old = existsSync(index) ? JSON.parse(readFileSync(index)).songs : [], kept = (s) => { const e = old.find((o) => o.id === s.id); if (!e) return null; const { id, name, style, family, ...rest } = e; return { id, name: s.name, style: s.style, ...(s.family && { family: s.family }), ...rest }; };
  writeFileSync(index, `${JSON.stringify({ v: 1, songs: SONGS.map((s) => done.get(s.id) ?? kept(s)).filter(Boolean) }, null, 1)}\n`);
}

function child(id) { return new Promise((ok, fail) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--una', id, ...(wavs ? ['--wav', wavs] : [])], { stdio: ['ignore', 'pipe', 'inherit'] }); let text = ''; p.stdout.on('data', (d) => { text += d; }); p.on('close', (code) => (code ? fail(new Error(`${id} no ha salido`)) : ok(JSON.parse(text.trim().split('\n').at(-1))))); }); }

async function make(id) {
  const [{ build, SR, loudness, peakOf, isMinor }, { SONGS: all }] = await Promise.all([import('./canciones/fabrica.mjs'), import('./canciones/partituras.mjs')]), song = all.find((s) => s.id === id), t = Date.now(), made = await build(song), name = wavs ? `${wavs}/${id}` : fileURLToPath(new URL(id, folder));
  writeFileSync(`${name}.wav`, wav(made.channels, SR)); const says = `${song.name}: ${made.bars} compases, ${Math.round(made.seconds)} s, ${made.bpm.toFixed(3)} por minuto, ${loudness(made.channels, SR).toFixed(1)} LUFS, pico ${peakOf(made.channels).toFixed(2)} (${((Date.now() - t) / 1000).toFixed(0)} s)`; if (wavs) return { says };
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${name}.wav`, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '128k', '-compression_level', '0', '-metadata', `title=${song.name}`, '-metadata', 'artist=Cabina', `${name}.mp3`]); unlinkSync(`${name}.wav`);
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${name}.mp3`, '-t', '1', '-f', 'f32le', '-ac', '1', '-ar', String(SR), '-']), { firstHit } = await import('../js/analyze.js');
  return { says, song: { id, name: song.name, style: song.style, ...(song.family && { family: song.family }), bpm: Number(made.bpm.toFixed(5)), from: made.from, key: song.key, minor: isMinor(song.mood), seconds: Number(made.seconds.toFixed(3)), hit: Number(firstHit(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), SR).toFixed(5)), marks: made.marks.map(([n, s]) => [n, Number(s.toFixed(4))]), file: `canciones/${id}.mp3`, bytes: statSync(`${name}.mp3`).size } };
}
function wav([l, r], sr) {
  const data = Buffer.alloc(44 + l.length * 4); data.write('RIFF', 0); data.writeUInt32LE(36 + l.length * 4, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(sr, 24); data.writeUInt32LE(sr * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; i++) { data.writeInt16LE(Math.round(l[i] * 32767), 44 + i * 4); data.writeInt16LE(Math.round(r[i] * 32767), 46 + i * 4); } return data;
}
