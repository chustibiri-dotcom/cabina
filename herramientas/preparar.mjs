// Junta la mesa en un solo archivo para el hilo de sonido y apunta en sw.js qué archivos forman la app y su versión. Antes de publicar: npm run preparar
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const FOLDERS = ['css', 'js', 'fuentes', 'iconos', 'vendor'], BENCH = ['grid', 'deck', 'strip', 'fx', 'booth', 'processor'];

/** El hilo de sonido, sin import ni export: cada módulo va en su cajón para que no choquen los nombres. */
export async function worklet() {
  const parts = await Promise.all(BENCH.map(async (name) => {
    let code = await readFile(new URL(`js/${name}.js`, ROOT), 'utf8'); const gives = [...code.matchAll(/^export (?:const|let|function|class|async function) (\w+)/gm)].map((m) => m[1]);
    code = code.replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';$/gm, (_, names, from) => `const {${names}} = ${from}Js;`).replace(/^export (?=const|let|function|class|async)/gm, ''); if (/^\s*(import|export)\b/m.test(code)) throw new Error(`${name}.js usa un import o un export que no sé juntar`);
    return `const ${name}Js = (() => {\n${code.trim()}\nreturn { ${gives.join(', ')} };\n})();`;
  }));
  return `// No se toca a mano: lo escribe «npm run preparar» juntando ${BENCH.map((n) => `${n}.js`).join(', ')}.\n${parts.join('\n\n')}\n`;
}

/** Todo lo que hace falta para arrancar. Las canciones y los sonidos se guardan aparte, poco a poco. */
export async function shellFiles() {
  const inside = await Promise.all(FOLDERS.map(async (folder) => (await readdir(new URL(`${folder}/`, ROOT), { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && !f.name.endsWith('.txt')).map((f) => `${f.parentPath ?? f.path}/${f.name}`.slice(fileURLToPath(ROOT).length).replace(/\/+/g, '/'))));
  return ['./', 'manifest.webmanifest', 'canciones/indice.json', 'sonidos/indice.json', ...inside.flat().sort()];
}

export async function version() {
  const hash = createHash('sha256');
  for (const file of await shellFiles()) hash.update(file).update(await readFile(new URL(file === './' ? 'index.html' : file, ROOT)));
  for (const folder of ['sonidos', 'canciones']) for (const file of (await readdir(new URL(`${folder}/`, ROOT))).sort()) hash.update(file).update(await readFile(new URL(`${folder}/${file}`, ROOT)));
  return hash.digest('hex').slice(0, 12);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await writeFile(new URL('js/worklet.js', ROOT), await worklet());
  const path = new URL('sw.js', ROOT), code = await readFile(path, 'utf8').catch(() => null); if (!code) { console.log('js/worklet.js al día; todavía no hay sw.js'); process.exit(0); }
  const files = await shellFiles(), v = await version();
  await writeFile(path, code.replace(/const VERSION = '[^']*'/, `const VERSION = '${v}'`).replace(/const SHELL = \[[\s\S]*?\];/, `const SHELL = ${JSON.stringify(files, null, 1)};`));
  console.log(`Versión ${v}: ${files.length} archivos`);
}
