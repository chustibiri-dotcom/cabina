// Trae los sonidos de los botones desde Compás y la Botonera y escribe su índice. Uso: node herramientas/sonidos.mjs [carpeta de compas] [carpeta de la botonera]
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
const [compas = '../compas', botonera = '../soundboard-ios'] = process.argv.slice(2), here = (f) => new URL(`../${f}`, import.meta.url);
const A = JSON.parse(readFileSync(`${compas}/sonidos/indice.json`, 'utf8')).sounds, raw = JSON.parse(readFileSync(`${botonera}/catalogo.json`, 'utf8')), B = Object.values(raw).filter(Array.isArray).flat();
// id | nombre | color | grupo | (dibujo, si cambia)
const LIST = `
bocina|Bocina|r|dj|postal-horn
sirena|Sirena|n|dj
laser|Láser|y|dj|flying-saucer
impacto|Impacto|z|dj
subida|Subida|l|dj
bajada|Bajada|v|dj
barrido|Barrido|v|dj
corte|Corte|r|dj
caida|Caída|z|dj
reverso|Reverso|l|dj
barridocorto|Soplido|z|dj
rayado|Rayado|y|vinilo
retroceso|Giro|n|vinilo
rebobinar|Atrás|p|vinilo
vamos|¡Vamos!|v|voces|megaphone
dale|¡Dale!|r|voces
arriba|¡Arriba!|y|voces
otravez|¡Otra vez!|v|voces
bailar|¡A bailar!|p|voces
cuenta|1, 2, 3|z|voces
ritmo|Ritmo|l|voces
letsgo|Let's go!|r|voces
handsup|Hands up!|p|voces
noise|Noise!|n|voces
onemoretime|One more!|v|voces
dropit|Drop it!|r|voces
comeon|Come on!|y|voces
ohyeah|Oh yeah!|y|voces
checkitout|Check it!|z|voces
coro|Coro|l|voces
aplauso|Aplausos|y|gente
publico|Público|n|gente|stadium
silbato|Silbato|v|gente
risa|Risa|p|gente
redoble|Redoble|z|gente
fanfarria|Fanfarria|n|gente|trumpet
robot|Robot|z|otros
fallo|Fallo|l|otros
muelle|Muelle|v|otros
pop|Pop|p|otros
explosion|Explosión|r|otros|fire
fuegos|Fuegos|p|otros
trueno|Trueno|z|otros
helicoptero|Helicóptero|v|otros
claxon|Claxon|r|otros
campana|Campana|n|otros
gong|Gong|y|otros
brillo|Brillo|y|otros
orquesta|Orquesta|r|otros
`.trim().split('\n').map((l) => l.split('|'));
const sounds = LIST.map(([id, name, color, group, icon]) => {
  const a = A.find((s) => s.id === id), b = a ? null : B.find((s) => s.id === id), from = a ?? b; if (!from) throw new Error(`No está «${id}»`); const type = from.file.split('.').pop(), file = `sonidos/${id}.${type}`; copyFileSync(`${a ? compas : botonera}/${from.file}`, here(file));
  const credit = a ? a.credit : b.credit.author === 'Botonera' ? undefined : [`${b.credit.title} · ${b.credit.author}`, b.credit.license.label, b.credit.page]; return { id, name, icon: icon ?? from.icon, color, group, file, seconds: from.seconds ?? from.duration, ...(credit && { credit }) };
});
writeFileSync(here('sonidos/indice.json'), `${JSON.stringify({ v: 1, sounds }, null, 1)}\n`); console.log(`${sounds.length} sonidos`);
