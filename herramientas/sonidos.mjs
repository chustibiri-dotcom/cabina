// Trae los sonidos de los botones desde Compás y la Botonera, añade los que se hicieron para Cabina (ya están en sonidos/) y escribe su índice. Uso: node herramientas/sonidos.mjs [carpeta de compas] [carpeta de la botonera]
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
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
rewind|Rewind!|p|hiphop|last-track-button
pullup|Pull it up!|r|hiphop|raising-hands
easynow|Easy now!|l|hiphop|palm-tree
sirenadub|Sirena dub|n|hiphop|megaphone
rayadolargo|Scratch|y|hiphop|optical-disk
fresco|Fre-fresh!|z|hiphop|snowflake
miccheck|Mic check|v|hiphop
yesyes|Yes, yes!|y|hiphop|check-mark
yeah|Yeah!|n|hiphop|high-voltage
rockit|Rock it|z|hiphop
breakit|Break it!|r|hiphop
funky|Funky!|p|hiphop|woman-dancing
dontstop|Don't stop|l|hiphop|repeat-button
ey|¡Ey!|v|hiphop|speaking-head
ho|¡Jo!|c|hiphop|busts-in-silhouette
letsride|Let's ride|n|hiphop
midnight|Midnight|v|hiphop
ole|¡Olé!|r|hiphop|guitar
motor|Motor|z|hiphop
bombazo|Bombazo|y|hiphop
`.trim().split('\n').map((l) => l.split('|'));
const KOKORO = ['voz sintética Kokoro', 'Apache 2.0', 'https://github.com/hexgrad/kokoro'], OWN = { rewind: [2.03, KOKORO], pullup: [2.03, KOKORO], easynow: [2.04, KOKORO], sirenadub: [5.8] };
const sounds = LIST.map(([id, name, color, group, icon]) => {
  if (OWN[id]) { const [seconds, credit] = OWN[id], file = ['flac', 'mp3'].map((type) => `sonidos/${id}.${type}`).find((f) => existsSync(here(f))); return { id, name, icon, color, group, file, seconds, ...(credit && { voice: true, credit }) }; }
  const a = A.find((s) => s.id === id), b = a ? null : B.find((s) => s.id === id), from = a ?? b; if (!from) throw new Error(`No está «${id}»`); const type = from.file.split('.').pop(), file = `sonidos/${id}.${type}`; copyFileSync(`${a ? compas : botonera}/${from.file}`, here(file));
  const credit = a ? a.credit : b.credit.author === 'Botonera' ? undefined : [`${b.credit.title} · ${b.credit.author}`, b.credit.license.label, b.credit.page]; return { id, name, icon: icon ?? from.icon, color, group, file, seconds: from.seconds ?? from.duration, ...(group === 'hiphop' && /^voz/i.test(credit?.[0]) && { voice: true }), ...(credit && { credit }) };
});
writeFileSync(here('sonidos/indice.json'), `${JSON.stringify({ v: 1, sounds }, null, 1)}\n`); console.log(`${sounds.length} sonidos`);
