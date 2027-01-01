// Prueba la app entera en un navegador, con pantalla de iPhone y de iPad: npm run e2e
// Para probar solo una parte: npm run e2e -- voz      Para repartirlas entre varios: npm run e2e -- --parte=1/3
// Venice está simulado: no gasta saldo.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { serve } from '../herramientas/servir.mjs';
import { encodeWav } from '../js/pcm.js';
import { CHALLENGES } from '../js/retos.js';
import { complaints, official, veniceList, voiceList } from './helpers.mjs';

const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith('--')).join(' ').toLowerCase(), [part, parts] = (args.find((a) => a.startsWith('--parte='))?.slice(8) ?? '1/1').split('/').map(Number);
const server = await serve(0), HOME = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const IPHONE = { viewport: { width: 390, height: 763 }, hasTouch: true, isMobile: true }, IPAD = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true };
const SR = 48000;
/** Una canción de mentira: bombo en cada golpe, caja en el 2 y el 4 y un bajo. */
const song = (seconds, bpm = 120) => Buffer.from(encodeWav([Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => { const t = i / SR, b = t * bpm / 60, f = (b % 1) * 60 / bpm, s = ((b + 1) % 2) * 60 / bpm; return 0.7 * Math.exp(-f * 14) * Math.sin(2 * Math.PI * (50 * f + 9 * (1 - Math.exp(-f * 40)))) + (s < 0.12 ? 0.25 * Math.exp(-s * 30) * (((i * 7919) % 2001) / 1000 - 1) : 0) + 0.12 * Math.sin(2 * Math.PI * [55, 55, 65.4, 49][Math.floor(b / 4) % 4] * t); })], SR));

const tests = [], test = (name, options, run, extra = {}) => tests.push({ name, options, run, extra });
const ready = (page, decks = true) => page.waitForFunction((d) => window.cabina && (!d || cabina.desk.decks.every((x) => x.song && !x.loading)), decks, { timeout: 15000 });
const deck = (page, d) => page.evaluate((x) => { const r = cabina.engine.report.decks[x], s = cabina.desk.decks[x]; return { ...r, song: s.song?.id ?? null, now: cabina.engine.seconds(x), on: cabina.desk.playing(x), bpm: cabina.desk.bpm(x), low: s.low, volume: s.volume, points: s.points.map((p) => p && [p.name, p.at]) }; }, d);
const loudest = async (page, ms = 400) => { let top = 0; for (const end = Date.now() + ms; Date.now() < end;) { top = Math.max(top, await page.evaluate(() => cabina.engine.level())); await page.waitForTimeout(12); } return top; };
const loud = (page, ms = 6000) => page.waitForFunction(() => cabina.engine.level() > 0.03, null, { timeout: ms, polling: 20 });
const quiet = async (page) => { await page.waitForTimeout(350); const top = await loudest(page, 300); assert.ok(top < 0.004, `tendría que estar en silencio: ${top}`); };
const said = (page, pattern, ms) => page.waitForFunction((p) => new RegExp(p).test(document.querySelector('#toasts').textContent), pattern.source, { timeout: ms });
const text = (page, selector) => page.textContent(selector), closed = (page) => page.waitForFunction(() => !document.querySelector('dialog'));
const near = (a, b, by, what = '') => assert.ok(Math.abs(a - b) <= by, `${what} ${a} debería estar a menos de ${by} de ${b}`);
/** Espera a que se cumpla algo que hay que preguntar. */
async function until(ask, ms = 8000, what = ask) { for (const end = Date.now() + ms; Date.now() < end;) { if (await ask()) return; await new Promise((r) => setTimeout(r, 60)); } throw new Error(`No ha llegado a cumplirse: ${what}`); }
/** La canción, por donde entra el ritmo y sonando. */
const start = async (page, d = 0) => { await page.tap(`.deck.${'ab'[d]} .play`); await until(async () => (await deck(page, d)).playing); const at = await page.evaluate((x) => { const p = cabina.desk.decks[x].points[1]; cabina.desk.jump(x, p.at); return p.at; }, d); await until(async () => (await deck(page, d)).now >= at - 0.1); };

/** Dedos de verdad: cada uno con su número. */
async function hands(page) {
  const cdp = await page.context().newCDPSession(page), down = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...down.values()] });
  const at = async (selector, dx = 0.5, dy = 0.5) => { const box = await page.locator(selector).first().boundingBox(); return { x: box.x + box.width * dx, y: box.y + box.height * dy }; };
  const me = {
    async press(id, selector, dx, dy) { down.set(id, { ...(typeof selector === 'string' ? await at(selector, dx, dy) : selector), id }); await send('touchStart'); },
    async to(id, x, y) { down.set(id, { x, y, id }); await send('touchMove'); }, async slide(id, x, y) { const p = down.get(id); await me.to(id, p.x + x, p.y + y); },
    async lift(id) { down.delete(id); await send('touchEnd'); }, at,
    /** Gira alrededor de un centro, en vueltas. */
    async turn(id, hub, radius, from, by, ms = 400, steps = 24) { for (let i = 1; i <= steps; i++) { const a = (from + by * i / steps) * 2 * Math.PI; await me.to(id, hub.x + Math.cos(a) * radius, hub.y + Math.sin(a) * radius); await page.waitForTimeout(ms / steps); } },
  }; return me;
}
const hold = async (page, selector, ms = 650) => { const h = await hands(page); await h.press(1, selector); await page.waitForTimeout(ms); await h.lift(1); };
const drag = async (page, selector, x, y, { dx, dy, steps = 6 } = {}) => { const h = await hands(page); await h.press(1, selector, dx, dy); for (let i = 0; i < steps; i++) await h.slide(1, x / steps, y / steps); await h.lift(1); };

async function services(page, { venice = {}, log = [] } = {}) {
  let asked = 0; const orders = new Map(), json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(body) }), audio = (route, body) => route.fulfill({ contentType: 'audio/mpeg', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  await page.route(/^https:/, (r) => { log.push(`fuera ${r.request().url()}`); return r.abort(); });
  await page.route('https://api.venice.ai/**', async (r) => {
    const url = new URL(r.request().url()), path = url.pathname.replace('/api/v1', ''), body = r.request().postDataJSON?.() ?? null, key = r.request().headers().authorization;
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } });
    log.push(`${path}${body?.queue_id ? ` ${body.queue_id}` : ''}`); if (venice[path]) return venice[path](r, json, audio, body);
    if (path === '/models') return json(r, url.search.includes('music') ? veniceList : url.search.includes('tts') ? voiceList : { data: [{ id: 'deepseek-flash', created: 1, model_spec: { capabilities: { supportsResponseSchema: true }, pricing: { input: { usd: 0.1 }, output: { usd: 0.1 } } } }] });
    const bad = /queue|quote|speech/.test(path) ? complaints(path.endsWith('quote') ? { prompt: '', ...body } : body, { quote: path.endsWith('quote') }) : []; if (bad.length) { log.push(`mal pedido a ${body.model}: ${bad}`); return json(r, { error: 'Invalid request parameters' }, 400); }
    if (path === '/audio/quote') return json(r, { quote: official(body) }); if (key !== 'Bearer buena') return json(r, { error: 'Authentication failed' }, 401);
    if (path === '/api_keys/rate_limits') return json(r, { data: { balances: { USD: 12.5, DIEM: 0 } } });
    if (path === '/chat/completions') { const wants = Object.keys(body.response_format.json_schema.schema.properties), all = { say: "Don't let the party stop!", how: 'Excited hype voice.', tag: 'excited', accent: false, prompt: 'Bright summer dance track with a big drop', name: 'Verano', icon: 'loudspeaker', seconds: 2, lyrics: '[Verse]\nBaila conmigo hasta que salga el sol\n[Chorus]\nVerano, verano' }; log.push(`pregunta ${body.messages.at(-1).content}`); return json(r, { choices: [{ message: { content: JSON.stringify(Object.fromEntries(wants.map((x) => [x, all[x]]))) } }] }); }
    if (path === '/audio/speech') { log.push(`voz ${JSON.stringify(body)}`); return audio(r, song(1.5)); }
    if (path === '/audio/queue') { const id = `cola-${++asked}`; orders.set(id, body); log.push(`encargo ${JSON.stringify(body)}`); return json(r, { queue_id: id, status: 'QUEUED' }); }
    if (path === '/audio/retrieve') { const { duration_seconds: long = 0 } = orders.get(body.queue_id) ?? {}; return venice.wait?.() ? json(r, { status: 'PROCESSING', average_execution_time: 5000, execution_duration: 1000 }) : audio(r, song(long > 30 ? 24 : 2, 126)); }
    if (path === '/audio/complete') return json(r, { success: true }); return json(r, {}, 404);
  });
  return log;
}
const keep = (page, values) => page.addInitScript((k) => { for (const [name, value] of Object.entries(k)) if (localStorage.getItem(`cabina.${name}`) === null) localStorage.setItem(`cabina.${name}`, JSON.stringify(value)); }, values);
const openCrate = async (page) => { await page.tap('.top button[aria-label=Maleta]'); await page.waitForSelector('dialog .record'); };
const pin = async (page, code) => { for (const n of code) await page.locator('dialog:last-of-type .digits button', { hasText: n }).tap(); };

// ————— Los platos —————

test('se pone en marcha con un toque, suena y se para', IPHONE, async (page) => {
  assert.equal(await page.$$eval('.deck .play', (all) => all.map((b) => b.getAttribute('aria-label')).join(' · ')), 'Poner en marcha el plato naranja · Poner en marcha el plato azul'); await start(page); await loud(page); const was = (await deck(page, 0)).now; await page.waitForTimeout(500); near((await deck(page, 0)).now - was, 0.5, 0.25);
  await page.tap('.deck.a .play'); await until(async () => !(await deck(page, 0)).playing); await quiet(page); assert.match(await page.getAttribute('.deck.a .play', 'aria-label'), /Poner en marcha/);
});

test('el disco se raya con el dedo y al soltarlo la canción sigue por donde iría', IPAD, async (page) => {
  await start(page); await loud(page); const h = await hands(page), box = await page.locator('.deck.a .disc').boundingBox(), hub = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, r = box.width * 0.36, before = await deck(page, 0), t0 = Date.now();
  await h.press(1, { x: hub.x + r, y: hub.y }); await page.waitForTimeout(250); const still = await deck(page, 0); assert.equal(still.hand, true); near(still.speed, 0, 0.03, 'con el dedo quieto el disco se para:');
  await h.turn(1, hub, r, 0, -0.5, 300); const back = await deck(page, 0); near(back.now, still.now - 0.9, 0.12, 'media vuelta atrás son 0,9 segundos:'); await h.turn(1, hub, r, -0.5, 0.75, 300); near((await deck(page, 0)).now, still.now + 0.45, 0.12); assert.ok(await loudest(page, 60) >= 0);
  await h.lift(1); await page.waitForTimeout(400); const after = await deck(page, 0); near(after.now - before.now, (Date.now() - t0) / 1000, 0.25, 'sigue por donde iría:'); near(after.speed, 1, 0.02);
});

test('sin «rayar sin perder el sitio», sigue desde donde se suelta', IPAD, async (page) => {
  await page.evaluate(() => { cabina.settings.set('slip', false); cabina.apply('slip'); }); await start(page); await page.waitForTimeout(500); const h = await hands(page), box = await page.locator('.deck.a .disc').boundingBox(), hub = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, r = box.width * 0.36;
  await h.press(1, { x: hub.x + r, y: hub.y }); await page.waitForTimeout(600); const still = (await deck(page, 0)).now; await h.lift(1); await page.waitForTimeout(300); near((await deck(page, 0)).now, still + 0.3, 0.2);
});

test('«Cuadrar» iguala el tempo y junta los golpes; con las flechas se descuadra', IPAD, async (page) => {
  await start(page, 0); await start(page, 1); await page.waitForFunction(() => /más lento/.test(document.querySelector('.meet').textContent)); await page.tap('.deck.b .sync'); await page.waitForFunction(() => document.querySelector('.meet').dataset.state === 'clavado'); assert.match(await text(page, '.meet'), /¡Cuadrado!/); near((await deck(page, 1)).bpm, 126, 0.01); assert.match(await text(page, '.deck.b .bpm'), /126,0.*\+1,6/s);
  await page.waitForTimeout(1500); assert.equal(await page.getAttribute('.meet', 'data-state'), 'clavado'); const h = await hands(page); await h.press(1, '.deck.b .nudge.push'); await page.waitForFunction(() => document.querySelector('.meet').dataset.state === 'lejos'); assert.match(await text(page, '.meet'), /adelantado/); await h.lift(1);
});

test('la palanca y los volúmenes con el dedo: suena el lado que toca', IPAD, async (page) => {
  await start(page, 0); await start(page, 1); await loud(page); const h = await hands(page), rail = await page.locator('.cross .rail').boundingBox(); await h.press(1, '.cross .cap'); for (let i = 1; i <= 10; i++) await h.slide(1, -rail.width * 0.052, 0); await h.lift(1);
  assert.equal(await page.evaluate(() => cabina.desk.x), -1); await until(async () => (await deck(page, 1)).loud < 0.01 && (await deck(page, 0)).loud > 0.05); await drag(page, '.vol.a .cap', 0, 600); assert.equal((await deck(page, 0)).volume, 0); await quiet(page);
  await page.tap('.cross', { position: { x: rail.width + 30, y: 30 } }); near(await page.evaluate(() => cabina.desk.x), 1, 0.08); await loud(page); const tap = await h.at('.vol.a .way', 0.5, 0.4); await page.touchscreen.tap(tap.x, tap.y); await page.touchscreen.tap(tap.x, tap.y); assert.equal((await deck(page, 0)).volume, 1, 'dos toques lo devuelven a su sitio');
});

test('las perillas: los graves se quitan arrastrando y vuelven con dos toques', IPAD, async (page) => {
  await start(page); await page.waitForTimeout(600); const low = async () => { let top = 0; for (let i = 0; i < 60; i++) { top = Math.max(top, await page.evaluate(() => { const a = cabina.engine.output.context.createAnalyser(); window.an ??= (() => { a.fftSize = 2048; a.smoothingTimeConstant = 0; cabina.engine.output.connect(a); return a; })(); const x = new Uint8Array(1024); window.an.getByteFrequencyData(x); return Math.max(...x.slice(2, 5)); })); await page.waitForTimeout(12); } return top; };
  const knob = '.row:nth-child(3) .knob.a', full = await low(); await drag(page, knob, 0, 260); assert.equal((await deck(page, 0)).low, -1); await page.waitForTimeout(200); const cut = await low(); assert.ok(cut < full * 0.7, `${cut} de ${full}`); await page.tap(knob); await page.tap(knob); assert.equal((await deck(page, 0)).low, 0);
});

test('dos manos a la vez: una raya y la otra mueve la palanca', IPAD, async (page) => {
  await start(page); const h = await hands(page), box = await page.locator('.deck.a .disc').boundingBox(), hub = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, r = box.width * 0.36; await h.press(1, { x: hub.x + r, y: hub.y }); await h.press(2, '.cross .cap'); for (let i = 0; i < 6; i++) { await h.slide(2, 14, 0); await h.turn(1, hub, r, 0, i % 2 ? 0.04 : -0.04, 40, 3); }
  const { hand } = await deck(page, 0), x = await page.evaluate(() => cabina.desk.x); assert.equal(hand, true); assert.ok(x > 0.4, String(x)); await h.lift(2); assert.equal((await deck(page, 0)).hand, true, 'levantar una mano no suelta la otra'); await h.lift(1); await until(async () => !(await deck(page, 0)).hand);
});

test('el tempo se mueve con el dedo, se ve lo que cambia y se puede ampliar el recorrido', IPHONE, async (page) => {
  const box = await page.locator('.deck.a .rail').boundingBox(); await drag(page, '.deck.a .tempo .cap', 0, -box.height / 4); const { bpm } = await deck(page, 0); near(bpm, 126 * 1.04, 0.6); await page.tap('.deck.a .tempo .cap'); await page.tap('.deck.a .tempo .cap'); near((await deck(page, 0)).bpm, 126, 0.01); await page.tap('.deck.a .wide'); await page.waitForFunction(() => document.querySelector('.deck.a .wide').textContent === '±16');
});

test('los puntos saltan, se guardan, se les pone nombre y siguen ahí al volver', IPHONE, async (page) => {
  await page.tap('.tabs [data-value=puntos]'); assert.deepEqual(await page.$$eval('.deck.a .pad', (all) => all.map((b) => b.textContent)), ['Entrada', 'Ritmo', 'Subida', 'Drop 1', 'Pausa', 'Drop 2', 'Final', '+']); await start(page); await page.tap('.deck.a .pad >> nth=3'); await page.waitForTimeout(250); const { now, points } = await deck(page, 0); near(now, points[3][1] + 0.2, 0.4);
  await page.tap('.deck.a .pad >> nth=7'); await said(page, /Punto guardado/); const made = (await deck(page, 0)).points[7]; assert.equal(made[0], 'Punto 8'); near(made[1], now, 1.2); const { beat } = await page.evaluate(() => ({ beat: (cabina.desk.decks[0].points[7].at - cabina.desk.decks[0].grid.from) * 126 / 60 })); near(beat, Math.round(beat), 0.001, 'cae en un golpe:');
  await hold(page, '.deck.a .pad >> nth=7'); await page.waitForSelector('dialog'); await page.locator('dialog .chip', { hasText: 'Estribillo' }).tap(); await page.tap('dialog .close'); await closed(page); assert.equal(await text(page, '.deck.a .pad >> nth=7'), 'Estribillo'); await page.evaluate(() => cabina.state.flush());
  await page.reload(); await ready(page); await page.tap('.tabs [data-value=puntos]'); assert.equal(await text(page, '.deck.a .pad >> nth=7'), 'Estribillo'); await hold(page, '.deck.a .pad >> nth=7'); await page.locator('dialog button', { hasText: 'Quitar este punto' }).tap(); await said(page, /quitado/); assert.equal((await deck(page, 0)).points[7], null); await page.locator('.toast button', { hasText: 'Deshacer' }).tap(); assert.equal((await deck(page, 0)).points[7][0], 'Estribillo');
});

test('un bucle repite sus golpes y se suelta al tocarlo otra vez', IPAD, async (page) => {
  await page.locator('.deck.a [data-mode=bucles]').tap(); await start(page); await page.waitForTimeout(300); await page.tap('.deck.a .pad >> nth=4'); await until(async () => (await deck(page, 0)).loop?.beats === 4); const { loop } = await deck(page, 0); assert.equal(await page.getAttribute('.deck.a .pad >> nth=4', 'aria-pressed'), 'true');
  for (let i = 0; i < 25; i++) { const { now } = await deck(page, 0); assert.ok(now >= loop.from - 0.3 && now <= loop.to + 0.3, `${now} fuera de ${loop.from}–${loop.to}`); await page.waitForTimeout(110); } await page.tap('.deck.a .pad >> nth=4'); await until(async () => !(await deck(page, 0)).loop);
});

test('un efecto dura mientras se aprieta', IPAD, async (page) => {
  await page.locator('.deck.a [data-mode=efectos]').tap(); await start(page); await page.waitForTimeout(400); const h = await hands(page); await h.press(1, '.deck.a .pad:has-text("Freno")'); await until(async () => Math.abs((await deck(page, 0)).speed) < 0.05, 3000); await h.lift(1); await until(async () => (await deck(page, 0)).speed > 0.95, 3000); assert.equal(await page.locator('.deck.a .pad.on').count(), 0);
  await h.press(1, '.deck.a .pad:has-text("Bajo el agua")'); await page.waitForTimeout(300); assert.equal(await page.locator('.deck.a .pad.on').count(), 1); await h.lift(1); await page.waitForTimeout(100); assert.equal(await page.locator('.deck.a .pad.on').count(), 0);
});

test('tocar la canción entera, arriba o abajo de las ondas, lleva a esa parte', IPAD, async (page) => {
  await start(page); const box = await page.locator('.waves').boundingBox(); await page.touchscreen.tap(box.x + box.width * 0.6, box.y + 6); await page.waitForTimeout(200); const { now, seconds, loaded } = await deck(page, 0); assert.ok(loaded); near(now, 201 * 0.6, 4, `(${seconds})`);
});

test('en el iPhone, las pestañas enseñan los mandos de los dos platos', IPHONE, async (page) => {
  for (const [tab, shown, hidden] of [['bucles', '.deck.b .pads', '.eq'], ['efectos', '.deck.a .pads', '.shots'], ['sonidos', '.shots', '.deck.a .pads'], ['mezcla', '.eq', '.shots']]) { await page.tap(`.tabs [data-value=${tab}]`); assert.equal(await page.isVisible(shown), true, `${tab}: ${shown}`); assert.equal(await page.isVisible(hidden), false, `${tab}: ${hidden}`); }
});

// ————— La maleta —————

test('tocar un disco en la maleta lo pone en el plato elegido', IPHONE, async (page) => {
  await openCrate(page); assert.equal(await page.locator('.record').count(), 22); await page.tap('dialog .sides [data-value="1"]'); await page.tap('[data-song=palmeras]'); await closed(page); await until(async () => (await deck(page, 1)).song === 'palmeras'); assert.match(await text(page, '.deck.b .head'), /Palmeras/); assert.equal((await deck(page, 0)).song, 'neon');
  await page.evaluate(() => cabina.state.flush()); await page.reload(); await ready(page); assert.equal((await deck(page, 1)).song, 'palmeras', 'al volver están los mismos discos');
});

for (const [name, size] of [['iPad', IPAD], ['iPhone', IPHONE]]) test(`un disco se arrastra desde la maleta hasta el plato (${name})`, size, async (page) => {
  await openCrate(page); const h = await hands(page), to = await page.locator('.deck.b .back').first().boundingBox(); await h.press(1, '[data-song=vertigo]'); await page.waitForTimeout(350); await page.waitForSelector('.carried'); for (let i = 1; i <= 8; i++) { const p = await h.at('[data-song=vertigo]'); await h.to(1, p.x + (to.x + to.width / 2 - p.x) * i / 8, p.y + (to.y + to.height / 2 - p.y) * i / 8); await page.waitForTimeout(16); }
  await page.waitForSelector('.deck.b.aim'); await h.lift(1); await closed(page); await until(async () => (await deck(page, 1)).song === 'vertigo'); assert.equal(await page.locator('.aim').count(), 0);
});

test('deslizar la lista de discos con el dedo no levanta ninguno', IPHONE, async (page) => {
  await openCrate(page); const h = await hands(page); await h.press(1, '[data-song=vertigo]'); for (let i = 0; i < 8; i++) { await h.slide(1, 0, -30); await page.waitForTimeout(16); } await h.lift(1); await page.waitForTimeout(300); assert.equal(await page.locator('.carried').count(), 0); assert.ok(await page.$eval('dialog .body', (el) => el.scrollTop) > 100); assert.equal(await page.locator('dialog').count(), 1);
});

test('un disco que está sonando no se quita sin avisar', IPHONE, async (page) => {
  await start(page); await until(async () => (await deck(page, 0)).loud > 0.05); await openCrate(page); await page.tap('dialog .sides [data-value="0"]'); await page.tap('[data-song=tiza]'); await said(page, /naranja está sonando/); assert.equal((await deck(page, 0)).song, 'neon'); await page.locator('.toast button', { hasText: 'Cambiar ya' }).tap(); await closed(page); await until(async () => (await deck(page, 0)).song === 'tiza');
});

test('con la conexión lenta, el play se queda apuntado y la canción arranca al llegar', IPHONE, async (page) => {
  let free; const wait = new Promise((r) => { free = r; }); await page.route('**/canciones/neon.mp3', async (r) => { await wait; await r.continue(); }); await page.reload(); await ready(page, false); await page.waitForFunction(() => cabina.desk.decks[0].loading); await page.evaluate(() => cabina.coach.leave());
  await page.tap('.deck.a .play'); await page.waitForTimeout(250); assert.equal(await page.locator('dialog').count(), 0, 'no abre la maleta'); assert.match(await text(page, '.deck.a .note'), /en cuanto esté/); free(); await until(async () => (await deck(page, 0)).playing); await loud(page);
});

test('«Combinan» enseña solo las que van con lo que hay en el otro plato', IPAD, async (page) => { await openCrate(page); await page.tap('dialog [data-value=combinan]'); const list = await page.$$eval('.record', (all) => all.map((x) => x.dataset.song)); assert.ok(list.length >= 3 && list.length < 12, String(list)); assert.ok(!list.includes('trueno') && !list.includes('tiza'), String(list)); });

test('en el iPhone más estrecho, la maleta enseña dos discos por fila y ningún botón se sale de su sitio', { ...IPHONE, viewport: { width: 320, height: 568 } }, async (page) => {
  await openCrate(page); const seen = await page.evaluate(() => { const tops = [...document.querySelectorAll('.record')].map((x) => Math.round(x.getBoundingClientRect().top)), out = []; for (const el of document.querySelectorAll('dialog .pick button, dialog .foot .key')) { const box = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(el); for (const r of range.getClientRects()) if (r.width && (r.left < box.left + 3 || r.right > box.right - 3)) { out.push(`${el.textContent}: ${Math.round(r.left - box.left)} y ${Math.round(box.right - r.right)}`); break; } } return { row: tops.filter((t) => t === tops[0]).length, out }; });
  assert.deepEqual(seen, { row: 2, out: [] });
});

for (const [name, size] of [['iPad', IPAD], ['iPhone', IPHONE]]) test(`«Hip hop» enseña las doce canciones de hip hop, cada una con su estilo entero a la vista (${name})`, size, async (page) => {
  await openCrate(page); await page.tap('dialog [data-value=hiphop]'); const list = await page.$$eval('.record', (all) => all.map((x) => ({ id: x.dataset.song, style: x.querySelector('small').textContent, cut: [...x.querySelectorAll('b, small')].filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3).map((el) => el.textContent) }))); assert.equal(list.length, 12); assert.deepEqual(list.flatMap((r) => r.cut), [], 'ningún rótulo cortado'); assert.ok(list.some((r) => r.id === 'mango' && r.style === 'Hip hop reggae'));
  assert.deepEqual(await page.$$eval('dialog .crate-top .pick button', (all) => all.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)), [], 'los filtros caben'); await page.tap('dialog .sides [data-value="1"]'); await page.tap('[data-song=mango]'); await closed(page); await until(async () => (await deck(page, 1)).song === 'mango');
});

test('una canción desde un archivo: la estudia, se puede pinchar, y sigue ahí al volver', IPHONE, async (page) => {
  await openCrate(page); await page.setInputFiles('#song-files', [{ name: '03 - Mi grupo - La nuestra.wav', mimeType: 'audio/wav', buffer: song(24, 128) }]); await said(page, /está en la maleta, a 128/, 20000); await page.tap('dialog [data-value=mias]'); const mine = page.locator('.record'); assert.equal(await mine.count(), 1); assert.match(await mine.textContent(), /La nuestra.*Mi grupo/); assert.match(await mine.textContent(), /128/);
  await mine.tap(); await closed(page); await until(async () => /128/.test(String((await deck(page, 1)).bpm)) || /128/.test(String((await deck(page, 0)).bpm))); await ready(page); await page.evaluate(() => cabina.state.flush()); await page.reload(); await ready(page); const back = [await deck(page, 0), await deck(page, 1)].find((d) => d.song.startsWith('mia-')); assert.ok(back, 'vuelve a estar puesta'); near(back.bpm, 128, 0.02);
  await openCrate(page); await page.locator('.dots >> nth=0').tap(); await page.locator('dialog button', { hasText: 'Borrar la canción' }).tap(); await said(page, /borrada/); assert.equal(await page.evaluate(() => cabina.crate.songs().length), 22); await page.locator('.toast button', { hasText: 'Deshacer' }).tap(); await until(() => page.evaluate(() => cabina.crate.songs().length === 23));
});

test('un archivo que no es música lo dice y no estorba a los demás', IPHONE, async (page) => { await openCrate(page); await page.setInputFiles('#song-files', [{ name: 'notas.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from('esto no es música') }, { name: 'buena.wav', mimeType: 'audio/wav', buffer: song(24, 100) }]); await said(page, /notas\.mp3/, 15000); await said(page, /Buena.* está en la maleta/, 20000); });

test('el ritmo de una canción se corrige a mano', IPAD, async (page) => {
  await openCrate(page); await page.setInputFiles('#song-files', [{ name: 'prueba.wav', mimeType: 'audio/wav', buffer: song(24, 120) }]); await said(page, /a 120/, 20000); await page.tap('dialog [data-value=mias]'); await page.tap('.dots'); await page.locator('dialog summary', { hasText: 'Corregir el ritmo' }).tap(); await page.waitForSelector('.grid-strip'); assert.equal(await text(page, '.big'), '120,0');
  await page.locator('.tempo-row .key', { hasText: '÷2' }).tap(); assert.equal(await text(page, '.big'), '60,0'); await page.locator('.tempo-row .key', { hasText: '×2' }).tap(); await page.locator('.tempo-row .key', { hasText: '+' }).tap(); assert.equal(await text(page, '.big'), '120,1'); const id = await page.evaluate(() => cabina.crate.songs().find((s) => s.source !== 'casa').id), from = () => page.evaluate((x) => cabina.crate.song(x).from, id), was = await from();
  const box = await page.locator('.grid-strip').boundingBox(); await drag(page, '.grid-strip', box.width / 40, 0); near(await from() - was, 0.1, 0.03, 'la raya se mueve con el dedo:'); await page.locator('dialog button', { hasText: 'Como estaba' }).tap(); assert.equal(await text(page, '.big'), '120,0');
});

// ————— Los botones de sonidos —————

test('los botones suenan, tienen dos tandas y se les cambia el sonido', IPAD, async (page) => {
  await page.locator('.shot', { hasText: 'Bocina' }).tap(); await loud(page); await page.tap('.bank'); assert.ok(!(await page.$$eval('.shot', (all) => all.map((b) => b.textContent))).includes('Bocina')); await page.tap('.bank'); await hold(page, '.shot >> nth=0'); await page.waitForSelector('dialog .tile'); await page.locator('.tile', { hasText: /^Sirena$/ }).tap(); await loud(page); await page.tap('dialog .close'); await closed(page); assert.equal(await text(page, '.shot >> nth=0'), 'Sirena');
  await hold(page, '.shot >> nth=0'); await page.locator('dialog button', { hasText: 'Dejarlo vacío' }).tap(); await page.tap('dialog .close'); await closed(page); assert.equal(await page.locator('.shot >> nth=0').getAttribute('aria-label'), 'Poner un sonido en el botón 1'); await page.tap('.shot >> nth=0'); await page.waitForSelector('dialog .tile');
});

test('la voz se graba, se le pone un efecto y se lanza desde su botón', IPHONE, async (page) => {
  await page.tap('.tabs [data-value=sonidos]'); await page.locator('.shot', { hasText: 'Mi voz' }).tap(); await page.waitForSelector('dialog .wave'); await start(page).catch(() => {}); await page.locator('dialog .foot .key', { hasText: 'Grabar' }).tap(); await page.waitForSelector('.say.time'); await page.waitForTimeout(300); assert.ok(await loudest(page, 200) < 0.01, 'la música se calla mientras se graba'); await page.waitForTimeout(1300); await page.locator('dialog .foot .key', { hasText: 'Parar' }).tap(); await page.waitForSelector('dialog .chip >> visible=true'); await loud(page);
  await page.locator('dialog .chip', { hasText: 'Estadio' }).tap(); await page.fill('#voice-name', 'Soy yo'); await page.locator('dialog .key', { hasText: 'Ponerlo en el botón' }).tap(); await closed(page); await said(page, /Soy yo.*botón 8/); await page.waitForTimeout(400); await page.locator('.shot', { hasText: 'Soy yo' }).tap(); await loud(page);
  await page.evaluate(() => cabina.state.flush()); await page.reload(); await ready(page); await page.tap('.tabs [data-value=sonidos]'); await page.locator('.shot', { hasText: 'Soy yo' }).tap(); await loud(page);
});

test('un sonido desde un archivo va al botón, y se le cambia el nombre y el color', IPHONE, async (page) => {
  await page.evaluate(() => cabina.openShot(2)); await page.setInputFiles('#sound-file', [{ name: 'grito.wav', mimeType: 'audio/wav', buffer: song(1.2) }]); await page.waitForSelector('#sound-name'); await page.fill('#sound-name', 'Grito'); await page.press('#sound-name', 'Enter'); await page.tap('dialog [aria-label=Verde]'); await page.tap('dialog .close'); await closed(page); await page.tap('.tabs [data-value=sonidos]'); assert.equal(await text(page, '.shot >> nth=2'), 'Grito'); assert.equal(await page.getAttribute('.shot >> nth=2', 'data-c'), 'v');
});

// ————— Con Venice —————

test('sin clave explica qué hace falta; al ponerla se conecta y propone el candado', IPHONE, async (page, { log }) => {
  await openCrate(page); await page.locator('dialog button', { hasText: 'Crear con IA' }).tap(); await page.waitForSelector('#venice-key'); await page.fill('#venice-key', 'mala'); await page.locator('dialog button', { hasText: 'Conectar' }).tap(); await page.waitForSelector('dialog .error'); assert.equal(await page.evaluate(() => cabina.settings.get('venice')), '');
  await page.fill('#venice-key', 'buena'); await page.locator('dialog button', { hasText: 'Conectar' }).tap(); await page.waitForSelector('#prompt'); await said(page, /código/); await page.locator('.toast button', { hasText: 'Poner candado' }).tap(); await pin(page, '1234'); await page.waitForTimeout(250); await pin(page, '1235'); await page.waitForSelector('dialog .error'); await page.waitForTimeout(250); await pin(page, '1234'); await page.waitForTimeout(250); await pin(page, '1234'); await said(page, /Candado puesto/); assert.equal(await page.evaluate(() => cabina.lock.on), true); assert.equal(log.filter((l) => l.startsWith('/audio/queue')).length, 0);
});

test('crear una canción: combina con el plato, se ve el precio, y llega a la maleta', IPHONE, async (page, { log, state }) => {
  await page.evaluate(() => cabina.openMake()); await page.waitForSelector('#prompt'); await page.waitForFunction(() => /Crear · unos? \d/.test(document.querySelector('dialog .foot').textContent)); assert.equal(await page.locator('dialog .foot .key').isDisabled(), true, 'sin escribir nada no se puede crear'); await page.fill('#prompt', 'reguetón de verano para saltar'); await page.locator('dialog .pick button', { hasText: 'Naranja' }).tap(); await page.locator('dialog .foot .key').tap(); await closed(page); await said(page, /Creando «/);
  const order = JSON.parse(log.find((l) => l.startsWith('encargo')).slice(8)); assert.match(order.prompt, /126 BPM/); assert.match(order.prompt, /A minor/i); assert.ok(order.duration_seconds >= 60); await openCrate(page); await page.waitForSelector('dialog .progress'); state.wait = false; await said(page, /ya está en la maleta/, 20000); assert.equal(await page.evaluate(() => cabina.crate.songs().length), 23); await page.locator('.toast button', { hasText: 'Ponerla' }).tap(); await until(async () => /^ia|^c-|^m-/.test((await deck(page, 0)).song) || (await deck(page, 0)).song.length > 9);
}, { keys: { venice: 'buena' }, waiting: true });

test('crear una canción cantada: la letra puede ser la propia o la inventa la IA', IPAD, async (page, { log }) => {
  await page.evaluate(() => cabina.openMake()); await page.waitForSelector('#prompt'); assert.equal(await page.isVisible('#letra'), false); await page.locator('dialog .pick button', { hasText: 'Cantada' }).tap(); await page.fill('#prompt', 'pop alegre'); await page.fill('#letra', 'Hoy pincho yo, esta es mi canción, y suena en toda la habitación'); await page.waitForTimeout(300); await page.locator('dialog .foot .key').tap(); await closed(page); const order = JSON.parse(log.find((l) => l.startsWith('encargo')).slice(8)); assert.match(order.lyrics_prompt, /Hoy pincho yo/);
}, { keys: { venice: 'buena' } });

test('si se cierra la app mientras se crea, la canción llega al volver, y se paga una vez', IPHONE, async (page, { log, state }) => {
  await page.evaluate(() => cabina.openMake()); await page.waitForSelector('#prompt'); await page.fill('#prompt', 'techno para correr'); await page.waitForTimeout(200); await page.locator('dialog .foot .key').tap(); await closed(page); await until(() => log.some((l) => l.startsWith('/audio/retrieve'))); await page.reload(); await ready(page); state.wait = false; await said(page, /ya está en la maleta/, 20000); assert.equal(log.filter((l) => l.startsWith('encargo')).length, 1);
}, { keys: { venice: 'buena' }, waiting: true });

test('un sonido con IA suena al llegar, se pide otra versión y se queda la elegida', IPHONE, async (page, { log }) => {
  await page.evaluate(() => cabina.openShot(1)); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'una bocina de barco'); await page.waitForTimeout(200); await page.locator('dialog .foot .key.gold').tap(); await page.waitForSelector('dialog .chip:has-text("Versión 1")'); await loud(page); await page.locator('dialog .key', { hasText: 'Otra versión' }).tap(); await page.waitForSelector('dialog .chip:has-text("Versión 2")'); await page.locator('dialog .chip', { hasText: 'Versión 1' }).tap(); await page.locator('dialog .foot .key', { hasText: 'Listo' }).tap(); await closed(page);
  await until(() => page.evaluate(() => cabina.shots.own().length === 1), 3000, 'la otra no se guarda'); assert.ok(log.filter((l) => l.startsWith('encargo')).length === 2); await page.evaluate(() => cabina.openShot(1)); await page.tap('dialog [data-value=ia]'); await page.fill('#prompt', 'un gong'); await page.waitForTimeout(200); await page.locator('dialog .foot .key.gold').tap(); await page.waitForSelector('dialog .chip:has-text("Versión 1")'); await page.locator('dialog .chip', { hasText: 'Lo de antes' }).tap(); await page.tap('dialog header .close'); await until(() => page.evaluate(() => cabina.shots.own().length === 1), 3000, 'si se vuelve a lo de antes, la nueva no se guarda');
}, { keys: { venice: 'buena' } });

test('una frase en inglés escrita en español la dice traducida', IPHONE, async (page, { log }) => {
  await page.evaluate(() => cabina.openShot(3, { tab: 'ia' })); await page.locator('dialog .pick button', { hasText: 'Una frase' }).tap(); await page.locator('dialog .pick button', { hasText: 'Inglés' }).tap(); await page.fill('#prompt', '¡Que no pare la fiesta!'); await page.waitForTimeout(300); await page.locator('dialog .foot .key.gold').tap(); await page.waitForSelector('dialog .chip:has-text("Versión 1")'); assert.match(await text(page, 'dialog .foot'), /Don't let the party stop/); assert.ok(log.some((l) => /^(voz|encargo).*Don't let the party stop/.test(l)), log.join('\n'));
}, { keys: { venice: 'buena' } });

test('si Venice no puede, lo dice claro y no se pierde lo escrito', IPHONE, async (page) => { await page.evaluate(() => cabina.openMake()); await page.waitForSelector('#prompt'); await page.fill('#prompt', 'una canción de piratas'); await page.waitForTimeout(200); await page.locator('dialog .foot .key').tap(); await page.waitForSelector('dialog .error'); assert.match(await text(page, 'dialog .error'), /saldo/i); assert.equal(await page.inputValue('#prompt'), 'una canción de piratas'); }, { keys: { venice: 'buena' }, venice: { '/audio/queue': (r, json) => json(r, { error: 'Insufficient balance' }, 402) } });

// ————— El candado —————

test('con el candado puesto: crear, borrar y ver la clave piden el código', IPHONE, async (page, { log }) => {
  await page.evaluate(() => cabina.openMake()); await page.waitForSelector('#prompt'); await page.fill('#prompt', 'una de rock'); await page.waitForTimeout(200); await page.locator('dialog .foot .key').tap(); await page.waitForSelector('.digits'); await pin(page, '9999'); await page.waitForTimeout(250); assert.match(await text(page, 'dialog:last-of-type'), /Ese no es/); assert.equal(log.filter((l) => l.startsWith('encargo')).length, 0); await page.locator('dialog:last-of-type .close').tap(); await until(async () => await page.locator('dialog').count() === 1);
  await page.locator('dialog .foot .key').tap(); await pin(page, '4321'); await said(page, /Creando/); assert.equal(log.filter((l) => l.startsWith('encargo')).length, 1); await page.evaluate(() => cabina.lock.close()); await page.tap('.top button[aria-label=Ajustes]'); assert.equal(await page.locator('#venice-key').count(), 0); await page.locator('#grownups button', { hasText: 'Abrir' }).tap(); await pin(page, '4321'); await page.waitForSelector('#venice-key'); assert.equal(await page.getAttribute('#venice-key', 'type'), 'password');
}, { keys: { venice: 'buena', pin: '4321' } });

test('olvidar el código lo quita, y con él la clave', IPHONE, async (page) => { await page.evaluate(() => cabina.lock.pass('Borrar', () => { window.pasó = true; })); await page.locator('dialog summary').tap(); await page.locator('dialog button', { hasText: 'Quitar el código y la clave' }).tap(); assert.deepEqual(await page.evaluate(() => [cabina.lock.on, cabina.settings.get('venice'), window.pasó]), [false, '', undefined]); }, { keys: { venice: 'buena', pin: '4321' } });

// ————— Grabar la sesión —————

test('la sesión se graba, se escucha, se comparte, se renombra y se borra', IPAD, async (page) => {
  await page.tap('.top .rec'); await start(page); await page.waitForFunction(() => /0:0[3-9]/.test(document.querySelector('.rec').textContent), null, { timeout: 9000 }); await page.tap('.top .rec'); await said(page, /Sesión 1.*guardada/, 10000); const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.toast button', { hasText: 'Compartir' }).tap()]); assert.equal(file.suggestedFilename(), 'Sesión 1.mp3'); const bytes = await readFile(await file.path()); assert.ok(bytes.length > 30000 && bytes[0] === 0xff, `${bytes.length} bytes`);
  await page.tap('.deck.a .play'); await openCrate(page); await page.tap('dialog [data-value=sesiones]'); await page.locator('dialog .item .try').tap(); await page.waitForSelector('dialog .try.on'); await page.locator('dialog .item .try').tap(); await page.locator('dialog .item [aria-label^="Cambiar el nombre"]').tap(); await page.fill('dialog .item input', 'La primera'); await page.press('dialog .item input', 'Enter'); await page.waitForFunction(() => /La primera/.test(document.querySelector('dialog .item').textContent)); await page.locator('dialog .item [aria-label^=Borrar]').tap(); await said(page, /borrada/); assert.match(await text(page, 'dialog .empty-note'), /botón rojo/); await page.locator('.toast button', { hasText: 'Deshacer' }).tap(); await page.waitForSelector('dialog .item');
});

// ————— Retos —————

test('la primera vez se ofrecen los retos, y el primero se hace tocando lo que señala', IPHONE, async (page) => {
  assert.match(await text(page, '.coach'), /Primera vez/); await page.tap('.coach .gold'); await page.waitForFunction(() => /play del plato naranja/.test(document.querySelector('.coach').textContent)); await page.waitForSelector('.deck.a .play.here'); await page.tap('.deck.a .play'); await page.waitForFunction(() => /puntos de colores/.test(document.querySelector('.coach').textContent)); assert.equal(await page.isVisible('.deck.a .pads'), true, 'enseña los puntos solo'); await page.tap('.deck.a .pad >> nth=3');
  await page.waitForSelector('.coach.won'); assert.match(await text(page, '.coach'), /Conseguido/); await page.evaluate(() => cabina.state.flush()); await page.tap('.coach .gold'); await page.waitForFunction(() => /Pon un dedo en el disco/.test(document.querySelector('.coach').textContent)); await page.tap('.coach .x'); assert.equal(await page.isVisible('.coach'), false); await page.reload(); await ready(page); assert.equal(await page.isVisible('.coach'), false, 'no se vuelve a ofrecer'); await page.tap('.top button[aria-label=Retos]'); assert.equal(await page.locator('.step.ok').count(), 1);
}, { keys: {} });

for (const [where, size] of [['iPad', IPAD], ['iPhone', { ...IPHONE, viewport: { width: 390, height: 664 } }]]) test(`reto de rayar: se consigue con el dedo en un ${where}`, size, async (page) => {
  await page.evaluate(() => cabina.coach.begin('raya')); await page.waitForFunction(() => /adelante y atrás/.test(document.querySelector('.coach').textContent)); const h = await hands(page), box = await page.locator('.deck.a .disc').boundingBox(), hub = { x: box.x + box.width / 2, y: box.y + box.height / 2 }, r = box.width * 0.36; await h.press(1, { x: hub.x + r, y: hub.y }); for (let i = 0; i < 6; i++) await h.turn(1, hub, r, i % 2 ? 0.12 : 0, i % 2 ? -0.12 : 0.12, 120, 6); await page.waitForFunction(() => /quieto/.test(document.querySelector('.coach').textContent)); await page.waitForTimeout(700); await h.lift(1); await page.waitForSelector('.coach.won');
});

test('reto de cuadrar: el botón no vale; con las flechas, sí', IPAD, async (page) => {
  await page.evaluate(() => cabina.coach.begin('golpes')); await page.waitForFunction(() => /no caen a la vez/.test(document.querySelector('.coach').textContent)); await page.waitForSelector('.deck.b .nudge.here'); const h = await hands(page), gap = () => page.evaluate(() => cabina.desk.gap()); await until(async () => (await gap()).state === 'lejos'); await page.tap('.deck.b .sync'); await page.waitForFunction(() => /botón/.test(document.querySelector('.coach small').textContent)); await until(async () => (await gap()).state === 'clavado');
  await h.press(1, '.deck.b .nudge.push'); await until(async () => (await gap()).state === 'lejos', 9000); await page.waitForTimeout(250); await h.lift(1); assert.equal(await text(page, '.coach small'), '', 'al descolocarlo deja de decirlo');
  const { beats } = await gap(); await h.press(1, `.deck.b .nudge.${beats > 0 ? 'back' : 'push'}`); await until(async () => Math.abs((await gap()).beats) < 0.03, 9000); await h.lift(1); await page.waitForSelector('.coach.won', { timeout: 9000 });
});

const SAFARI = { ...IPHONE, viewport: { width: 390, height: 664 } }; // el iPhone corriente, con la barra de Safari puesta
const says = (page, pattern) => page.waitForFunction((p) => new RegExp(p).test(document.querySelector('.coach').textContent), pattern.source), lesson = async (page, id, pattern) => { await page.evaluate((x) => cabina.coach.begin(x), id); await says(page, pattern); };
const middle = (page, selector) => page.locator(selector).first().evaluate((el) => { const b = el.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });

test('reto del tempo: tapar la raya del otro disco con el dedo, aunque no se acierte al milímetro', SAFARI, async (page) => {
  await lesson(page, 'tempo', /tapar la raya/); await page.waitForSelector('.deck.b .tempo.here'); const mark = await middle(page, '.deck.b .twin'), cap = await middle(page, '.deck.b .tempo .cap'), far = mark.y - cap.y; assert.ok(Math.abs(far) > 8, 'hay algo que mover'); assert.equal(await page.locator('.deck.b .rail.same').count(), 0);
  await drag(page, '.deck.b .tempo .cap', 3, far + 2, { steps: 9 }); await page.waitForSelector('.deck.b .rail.same'); await page.waitForSelector('.coach.won'); assert.equal((await deck(page, 1)).bpm, (await deck(page, 0)).bpm);
});

test('reto de los graves: los dos mandos a la vez, con dos dedos', SAFARI, async (page) => {
  const low = (d) => `.row:nth-child(3) .knob.${'ab'[d]}`; await lesson(page, 'graves', /graves del azul/); await page.waitForSelector(`${low(1)}.here`); await drag(page, low(1), 0, 95); await says(page, /Pon la palanca en medio/);
  const rail = await page.locator('.cross .rail').evaluate((el) => el.clientWidth); await drag(page, '.cross .cap', rail / 2, 0); await says(page, /sube los del azul/); const h = await hands(page); await h.press(1, low(0)); await h.press(2, low(1)); for (let i = 0; i < 10; i++) { await h.slide(1, 0, 9.5); await h.slide(2, 0, -8.3); } await h.lift(1); await h.lift(2);
  await page.waitForSelector('.coach.won'); assert.deepEqual([(await deck(page, 0)).low, (await deck(page, 1)).low], [-1, 0]);
});

test('reto del bucle: repetir, pasar la palanca y parar el que se va', SAFARI, async (page) => {
  await lesson(page, 'bucle', /Toca «4»/); await page.waitForSelector('.deck.a .pad.here'); await page.tap('.deck.a .pad.here'); await says(page, /pasa la palanca al azul/); const rail = await page.locator('.cross .rail').evaluate((el) => el.clientWidth); await drag(page, '.cross .cap', rail, 0, { steps: 12 }); await says(page, /Para el plato naranja/); await page.tap('.deck.a .play'); await page.waitForSelector('.coach.won'); assert.equal((await deck(page, 1)).playing, true);
});

test('reto del 1: dice en qué golpe se ha tocado, y con dos aciertos está', SAFARI, async (page) => {
  await lesson(page, 'uno', /justo en el 1/); const at = (n) => page.waitForFunction((k) => document.querySelector(`.beats i:nth-child(${k})`).classList.contains('on'), n, { polling: 'raf' }); await page.waitForTimeout(600); await at(2); await at(3); await page.tap('.deck.a .pads .pad:nth-child(2)'); await says(page, /Eso era el 3/);
  for (const pad of [3, 2]) { await page.waitForTimeout(500); await at(4); await at(1); await page.tap(`.deck.a .pads .pad:nth-child(${pad})`); } await page.waitForSelector('.coach.won');
});

test('reto de la sesión: grabar, que suenen los dos discos y guardarla', SAFARI, async (page) => {
  await lesson(page, 'sesion', /Pulsa «Grabar»/); await page.tap('.rec.here'); await says(page, /Mezcla un minuto/); assert.equal(await page.isVisible('.rec'), true, 'el botón sigue a mano'); await page.evaluate(() => Object.defineProperty(cabina.tape, 'seconds', { get: () => 61 })); await start(page, 0); await until(async () => /Falta que suene el azul|Falta que suene el naranja/.test(await text(page, '.coach')));
  await start(page, 1); await page.waitForFunction(() => /Cuando quieras, pulsa otra vez/.test(document.querySelector('.coach').textContent), null, { timeout: 14000 }); await page.tap('.rec'); await page.waitForSelector('.coach.won', { state: 'attached', timeout: 14000 });
});

test('reto de pasar de un disco al otro: deprisa no vale, despacio sí', IPHONE, async (page) => {
  await page.evaluate(() => cabina.coach.begin('pasa')); await page.waitForFunction(() => /del todo al naranja/.test(document.querySelector('.coach').textContent)); const cross = (v) => page.evaluate((x) => { cabina.desk.cross(x); cabina.did('cross'); }, v); await cross(-1); await page.waitForFunction(() => /despacio/.test(document.querySelector('.coach').textContent)); await cross(0); await page.waitForTimeout(100); await cross(1); await page.waitForFunction(() => /Muy deprisa/.test(document.querySelector('.coach').textContent)); await cross(-1); await page.waitForFunction(() => /despacio/.test(document.querySelector('.coach').textContent)); for (let i = 0; i <= 20; i++) { await cross(-1 + i / 10); await page.waitForTimeout(200); } await page.waitForSelector('.coach.won');
});

// ————— Lo demás —————

const SIZES = [[320, 454], [320, 568], [375, 553], [375, 667], [390, 664], [390, 763], [393, 660], [393, 760], [402, 690], [430, 740], [667, 331], [750, 342], [932, 380], [744, 1040], [820, 1110], [1024, 700], [1133, 700], [1180, 760], [1366, 950]];
test('lo que dice el profesor se lee entero en cualquier iPhone y iPad, y no mueve ningún mando', IPHONE, async (page) => {
  const asked = [...(await readFile(new URL('../js/retos.js', import.meta.url), 'utf8')).matchAll(/[?:] \{ text: '([^']+)'/g)].map((m) => m[1]); assert.ok(asked.length >= 4, 'las peticiones');
  const lines = CHALLENGES.flatMap(({ steps }) => { const notes = [...steps.map((s) => String(s.until)).join().matchAll(/['`]([A-ZÁÉÍÓÚ¡¿][^'`]{9,})['`]/g)].map((m) => m[1].replace(/\$\{COLORS[^}]+\}/, 'naranja').replace(/\$\{[^}]+\}/, '3')); return [[`¡Conseguido! Llevas ${CHALLENGES.length} de ${CHALLENGES.length}.`, '', 'Siguiente'], ...steps.flatMap(({ text, count }) => ['', ...notes].map((note) => [text, note, '', count !== undefined]))]; }); assert.ok(lines.filter(([, note]) => note).length >= 12, 'las correcciones');
  lines.push(['¡Los nueve! Ya sabes mezclar.', 'Ahora, a tu aire.'], ...asked.map((text) => [text])); const hello = await page.evaluate(() => { cabina.state.set('saludo', false); return document.querySelector('.coach .what').textContent; }); if (hello) lines.push([hello, '', 'Empezar']);
  const all = []; for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(50);
    const wrong = await page.evaluate((all) => {
      const $ = (q) => document.querySelector(q), el = $('.coach'), what = $('.coach .what'), small = $('.coach small'), go = $('.coach .gold'), found = [], controls = [...document.querySelectorAll('.disc,.play,.cue,.sync,.tempo,.cross')].map((x) => x.getBoundingClientRect().top), waves = $('.waves').getBoundingClientRect();
      el.hidden = false; $('.screen').classList.add('coaching'); for (const [text, note, button, count] of all) {
        what.textContent = text; small.textContent = note ?? ''; small.hidden = !note; el.classList.toggle('noted', Boolean(note)); go.hidden = !button; el.classList.toggle('hello', button === 'Empezar'); if (button) go.firstChild.textContent = button; $('.coach .beats').hidden = !count;
        const box = el.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents($('.coach p')); const rects = [...range.getClientRects()].filter((r) => r.width > 1), top = Math.min(...rects.map((r) => r.top)), bottom = Math.max(...rects.map((r) => r.bottom)), name = `«${text}»${note ? ` «${note}»` : ''}`;
        if (top < box.top || bottom > box.bottom || what.scrollHeight > what.clientHeight + 1) found.push(`${name} no cabe`); if (box.bottom > waves.top + waves.height * (innerWidth < 360 ? 0.6 : 0.5) && waves.left < box.right) found.push(`${name} tapa las ondas: ${Math.round(box.bottom - waves.top)} de ${Math.round(waves.height)}`);
      }
      if ([...document.querySelectorAll('.disc,.play,.cue,.sync,.tempo,.cross')].some((x, i) => Math.abs(x.getBoundingClientRect().top - controls[i]) > 0.5)) found.push('se mueven los mandos'); $('.screen').classList.remove('coaching'); el.hidden = true; return found;
    }, lines); all.push(...wrong.map((x) => `${width}×${height}: ${x}`));
  }
  assert.deepEqual(all, []);
});

test('los ajustes hacen lo que dicen y se recuerdan', IPHONE, async (page) => {
  await page.tap('.top button[aria-label=Ajustes]'); await page.locator('dialog .pick button', { hasText: 'Rápida' }).tap(); await page.locator('dialog .switch', { hasText: 'Partir el sonido' }).tap(); await page.locator('dialog .switch', { hasText: 'Mezclar con otras' }).tap(); await page.tap('dialog .close'); await closed(page); await page.reload(); await ready(page); await start(page); await page.evaluate(() => cabina.desk.cross(0.8)); await until(async () => (await deck(page, 0)).loud > 0.1, 4000, 'con la palanca de rayar, a 0,8 aún suena entero'); await page.waitForTimeout(200); const m = await page.evaluate(() => cabina.engine.meters()); near(m.split, 1, 0.05); near(m.plain, 0, 0.05); assert.equal(await page.evaluate(() => cabina.engine.mix), true);
});

test('funciona sin conexión: arranca, suena y deja cambiar de disco', { ...IPHONE, serviceWorkers: 'allow' }, async (page, { context }) => {
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await page.tap('.top button[aria-label=Ajustes]'); await page.locator('dialog button', { hasText: 'Guardar todo' }).tap(); await page.waitForFunction(() => /funciona sin conexión/.test(document.querySelector('dialog').textContent), null, { timeout: 30000 }); await context.setOffline(true); await page.reload(); await ready(page); await start(page); await loud(page); await openCrate(page); await page.tap('dialog .sides [data-value="1"]'); await page.tap('[data-song=cohete]'); await until(async () => (await deck(page, 1)).song === 'cohete'); await page.tap('.tabs [data-value=sonidos]'); await page.locator('.shot', { hasText: 'Láser' }).tap();
}, { services: false });

for (const [name, viewport] of [['iPhone SE', { width: 375, height: 553 }], ['iPhone grande', { width: 440, height: 850 }], ['iPhone tumbado', { width: 750, height: 342 }], ['iPad mini de pie', { width: 744, height: 1070 }], ['iPad de pie', { width: 820, height: 1110 }], ['iPad tumbado', { width: 1080, height: 750 }], ['iPad grande', { width: 1366, height: 960 }]]) test(`todo cabe y se puede tocar: ${name}`, { viewport, hasTouch: true, isMobile: true }, async (page) => {
  for (const tab of ['mezcla', 'puntos', 'efectos', 'sonidos']) {
    await page.evaluate((id) => cabina.reveal(id), tab); await page.waitForTimeout(60);
    const bad = await page.evaluate(() => { const out = [], W = innerWidth, H = innerHeight; for (const el of document.querySelectorAll('.screen button, .screen [role=slider], .disc, .waves')) { const b = el.getBoundingClientRect(); if (!b.width) continue; const who = el.getAttribute('aria-label') || el.textContent || el.className; if (b.left < -1 || b.top < -1 || b.right > W + 1 || b.bottom > H + 1) out.push(`se sale: ${who}`); if (el.matches('button:not(.wide,.x)') && (b.width < 26 || b.height < 25)) out.push(`muy pequeño: ${who} ${Math.round(b.width)}×${Math.round(b.height)}`); if (el.scrollWidth > el.clientWidth + 2 && el.matches('.pad,.key,.tabs button')) out.push(`texto cortado: ${who}`); } return out; }); assert.deepEqual(bad, [], tab);
  }
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});

let failed = 0;
const queue = tests.filter((t, i) => t.name.toLowerCase().includes(only) && i % parts === part - 1), total = queue.length, started = Date.now();
async function runOne({ name, options, run, extra }) {
  const context = await browser.newContext({ serviceWorkers: 'block', permissions: ['microphone'], ...options }), page = await context.newPage(), problems = [], state = { wait: Boolean(extra.waiting) }, from = Date.now();
  await context.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf(() => raf(() => raf(f))); }); // un dibujo de cada tres: aquí pinta el procesador, y si se satura no llega a tiempo con la música
  page.setDefaultTimeout(9000); page.on('pageerror', (e) => problems.push(e.stack)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|CORS policy/.test(m.text())) problems.push(m.text()); });
  const log = extra.services === false ? [] : await services(page, { venice: { ...extra.venice, wait: () => state.wait } }); await keep(page, extra.keys ?? {});
  try {
    await page.goto(`${HOME}?prueba`); await ready(page); if (extra.keys === undefined || Object.keys(extra.keys).length) await page.evaluate(() => cabina.coach.leave()); await run(page, { context, log, state }); assert.deepEqual(problems, [], 'errores en la consola'); assert.deepEqual(log.filter((l) => l.startsWith('mal pedido')), []); console.log(`✓ ${name} (${((Date.now() - from) / 1000).toFixed(1)} s)`);
  } catch (error) {
    failed++; console.log(`✗ ${name}\n    ${String(error.stack).split('\n').slice(0, Number(process.env.LINEAS ?? 7)).join('\n    ')}${problems.length ? `\n    consola: ${problems.join('\n')}` : ''}`); if (process.env.FOTOS) await page.screenshot({ path: `${process.env.FOTOS}/fallo-${part}-${failed}.png` }).catch(() => {});
  }
  await context.close();
}
await Promise.all(Array.from({ length: Number(process.env.A_LA_VEZ ?? 3) }, async () => { while (queue.length) await runOne(queue.shift()); }));
console.log(`${failed ? `${failed} fallos` : 'Todo bien'}: ${total - failed} de ${total} en ${((Date.now() - started) / 1000).toFixed(0)} s`);
await browser.close(); server.close(); process.exit(failed ? 1 : 0);
