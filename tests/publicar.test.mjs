import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { shellFiles, version } from '../herramientas/preparar.mjs';
import { CHALLENGES } from '../js/retos.js';

const root = new URL('../', import.meta.url), read = (file) => readFile(new URL(file, root), 'utf8'), sw = await read('sw.js'), { songs } = JSON.parse(await read('canciones/indice.json')), { sounds } = JSON.parse(await read('sonidos/indice.json'));
const ours = async () => (await shellFiles()).filter((x) => x !== './' && !x.startsWith('vendor/') && /\.(js|css|json|html|webmanifest)$/.test(x)).concat('index.html', 'sw.js', 'README.md', 'docs/diseno.md');

test('sw.js está al día: si falla, ejecuta «npm run preparar» antes de publicar', async () => { assert.equal(/const VERSION = '([^']*)'/.exec(sw)?.[1], await version()); assert.deepEqual(JSON.parse(/const SHELL = (\[[\s\S]*?\]);/.exec(sw)[1]), await shellFiles()); });

test('la app guarda todo lo que necesita para arrancar sin conexión', async () => {
  const files = await shellFiles(); for (const needed of ['./', 'css/app.css', 'js/app.js', 'js/again.js', 'js/worklet.js', 'js/booth.js', 'js/ear-worker.js', 'js/press-worker.js', 'js/tap.js', 'js/ui/plato.js', 'js/ui/retos.js', 'canciones/indice.json', 'sonidos/indice.json', 'iconos/sprite.svg', 'iconos/app-180.png', 'vendor/lamejs.js', 'fuentes/sofia-700.woff2', 'fuentes/alta-800.woff2', 'manifest.webmanifest']) assert.ok(files.includes(needed), needed);
  assert.ok(!files.some((f) => /\.(mp3|flac)$|tests\/|herramientas|docs/.test(f)));
});

test('la política de seguridad solo deja conectar con Venice', async () => {
  const html = await read('index.html'), connect = /connect-src ([^;"]*)/.exec(html)[1]; assert.equal(connect, "'self' blob: https://api.venice.ai"); assert.ok(!/unsafe-(inline|eval)/.test(html)); assert.doesNotMatch(html, / style=| on\w+=/);
  const code = (await Promise.all((await shellFiles()).filter((f) => f.startsWith('js/')).map(read))).join('\n'); assert.ok(code.includes('https://api.venice.ai')); assert.doesNotMatch(code, /\beval\(|new Function/); assert.deepEqual(code.match(/.*innerHTML.*/g), ["$('#icons').innerHTML = sprite; // archivo propio de la app"], 'solo los iconos, que son de la app');
});

test('ninguna clave ni dato personal en lo que se publica', async () => { for (const f of await ours()) assert.ok(!/VENICE_API_KEY|Bearer [A-Za-z0-9_-]{20,}|[\w.]+@(gmail|hotmail|outlook)\./.test(await read(f)), f); });

test('cada canción y cada sonido del índice existe, y no sobra ninguno', async () => {
  const there = (await Promise.all(['sonidos', 'canciones'].map(async (folder) => (await readdir(new URL(`${folder}/`, root))).filter((f) => f !== 'indice.json' && !f.startsWith('LICENSE')).map((f) => `${folder}/${f}`)))).flat();
  assert.deepEqual([...sounds, ...songs].map((s) => s.file).sort(), there.sort()); for (const s of songs) assert.equal((await stat(new URL(s.file, root))).size, s.bytes, s.id);
});

test('GitHub Pages sirve los archivos tal cual, sin pasarlos por su generador de páginas', async () => { assert.equal((await stat(new URL('.nojekyll', root))).size, 0); });

test('cabe en GitHub Pages con holgura', async () => { let all = 0; for (const f of [...sounds, ...songs]) all += (await stat(new URL(f.file, root))).size; assert.ok(all < 85e6, `${(all / 1e6).toFixed(0)} MB`); const said = Number(/Son unos (\d+) MB/.exec(await read('js/ui/ajustes.js'))[1]); assert.ok(Math.abs(said - all / 1e6) < 6, `dice ${said} MB y son ${(all / 1e6).toFixed(0)}`); });

test('los créditos nombran a todos los que lo piden', async () => {
  const credits = await read('js/ui/ajustes.js'), readme = await read('README.md');
  for (const text of [credits, readme]) for (const needed of ['jRhodes3d', 'Jeffrey Learman', 'Karoryfer', 'Versilian Community Sample Library', 'VSCO 2', 'Virtuosity Drums', 'Big Rusty Drums', 'Sonic Pi', 'Fluid R3', 'Frank Wen', 'Kokoro', 'Fluent Emoji', 'Sofia Sans', 'lamejs']) assert.ok(text.includes(needed), needed);
  const asked = sounds.filter((s) => /BY/.test(s.credit?.[1])); assert.ok(asked.length >= 2); for (const { id, credit: [who, , page] } of asked) assert.ok(who && /^https:/.test(page), id); assert.ok(readme.includes('"Oculus Audio Pack 01" by Oculus VR, LLC (https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/), licensed under CC BY 4.0'));
  for (const f of ['iconos/LICENSE-fluentui-emoji.txt', 'vendor/LICENSE-lamejs.txt', 'fuentes/OFL.txt', 'canciones/LICENSE-fluid-r3.txt']) { assert.ok((await stat(new URL(f, root))).size > 500, f); assert.ok(readme.includes(f), f); }
});

test('las instrucciones dicen lo que hay', async () => {
  const readme = await read('README.md'); assert.match(readme, /veintidós canciones/i); assert.equal(songs.length, 22); for (const s of songs.filter((x) => x.family === 'hiphop')) assert.ok(readme.includes(s.name), `${s.name} no sale en las instrucciones`); assert.match(readme, new RegExp(`\\b${['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'][CHALLENGES.length]} retos`, 'i'));
  for (const [, page] of readme.matchAll(/\]\(((?!https?:)[^)#]+)\)/g)) await stat(new URL(page, root));
});
