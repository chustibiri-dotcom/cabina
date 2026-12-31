// Las dos ondas, una frente a la otra: si los golpes coinciden, la mezcla está cuadrada. Arriba y abajo, cada canción entera para ir a otro sitio.
import { beatAt, timeOf } from '../grid.js';
import { h } from './dom.js';
import { hue, POINT_COLORS } from './plato.js';
import { onDrag } from './touch.js';

const TILE = 512, POINT = 2, KEEP = 14; // puntos por trozo, píxeles por punto y trozos guardados
const BANDS = [['low', 1, 1.25], ['mid', 0.92, 1.9], ['high', 0.62, 1.8]]; // hasta dónde llega cada franja y cuánto se marcan los golpes
const LOOK = [{ low: '#FF8A1F', mid: '#FFB067', high: '#FFE3C4' }, { low: '#3E86FF', mid: '#7DB0FF', high: '#D3E5FF' }];

export function createWaves({ app }) {
  const { desk, engine, needles } = app, canvas = h('canvas', { 'aria-hidden': 'true' }), el = h('section', { class: 'waves', 'aria-label': 'Las ondas de las dos canciones' }, canvas), g = canvas.getContext('2d'); let W = 0, H = 0, dpr = 1, strip = 14, pps = 140, tiles = [new Map(), new Map()], whole = [null, null], of = [null, null];
  function measure() { const b = el.getBoundingClientRect(); dpr = Math.min(2, globalThis.devicePixelRatio || 1); const w = Math.round(b.width * dpr), y = Math.round(b.height * dpr); if (!w || !y || (w === W && y === H)) return; W = canvas.width = w; H = canvas.height = y; strip = Math.round((b.height > 100 ? 15 : 11) * dpr); pps = Math.max(90, Math.min(150, b.width / 7)) * dpr; tiles = [new Map(), new Map()]; whole = [null, null]; }
  const half = () => (H - 2 * strip) / 2 - 3 * dpr;

  /** Un trozo de onda ya dibujado: en cada fotograma solo hay que colocarlo. */
  function tile(d, n) {
    const known = tiles[d], { wave } = desk.decks[d]; if (known.has(n)) { const t = known.get(n); known.delete(n); known.set(n, t); return t; } const c = document.createElement('canvas'), top = Math.ceil(half()); c.width = TILE * POINT; c.height = top; const p = c.getContext('2d'), from = n * TILE;
    for (const [k, most, bite] of BANDS) { const w = wave[k], wide = k === 'low' ? 1 : 0; p.fillStyle = LOOK[d][k]; for (let i = 0, j = from; i < TILE && j < w.length; i++, j++) { const y = Math.max(1, (Math.max(w[j], w[j - wide] ?? 0, w[j + wide] ?? 0) / 255) ** bite * most * top); p.fillRect(i * POINT, d ? 0 : top - y, POINT, y); } }
    known.set(n, c); if (known.size > KEEP) known.delete(known.keys().next().value); return c;
  }
  /** La canción entera en una tira. */
  function overview(d) {
    if (whole[d]) return whole[d]; const c = document.createElement('canvas'), { wave } = desk.decks[d], n = wave.low.length; c.width = W; c.height = strip; const p = c.getContext('2d');
    for (let x = 0; x < W; x += 2) { const from = Math.floor(x / W * n), to = Math.max(from + 1, Math.floor((x + 2) / W * n)); let low = 0, high = 0; for (let i = from; i < to; i += 3) { low += Math.max(wave.low[i], wave.mid[i]); high = Math.max(high, wave.high[i]); } const y = Math.max(1, Math.min(1, low / Math.ceil((to - from) / 3) / 255 * 1.7) * (strip - 2 * dpr)); p.fillStyle = high > 120 ? LOOK[d].mid : LOOK[d].low; p.fillRect(x, d ? strip - y : 0, 1.4, y); }
    whole[d] = c; return c;
  }

  function lane(d) {
    const deck = desk.decks[d], { wave, song, grid } = deck; if (of[d] !== wave) { of[d] = wave; tiles[d].clear(); whole[d] = null; } if (!wave || !song) return; const at = needles[d].shown, rate = deck.tempo, top = half(), mid = H / 2, y0 = d ? mid + 3 * dpr : mid - 3 * dpr - top, cx = W / 2, x = (t) => cx + (t - at) / rate * pps, from = at - cx / pps * rate, to = at + cx / pps * rate, scale = pps / (wave.rate * rate);
    const { loop } = engine.report.decks[d]; if (loop) { g.fillStyle = 'rgba(85,204,136,.24)'; g.fillRect(x(loop.from), y0, x(loop.to) - x(loop.from), top); }
    for (let n = Math.max(0, Math.floor(from * wave.rate / TILE)); n * TILE < Math.min(wave.low.length, to * wave.rate); n++) g.drawImage(tile(d, n), x(n * TILE / wave.rate), y0, TILE * scale, top);
    if (grid?.bpm && 60 / grid.bpm / rate * pps > 5 * dpr) for (let b = Math.ceil(beatAt(grid, Math.max(0, from))); timeOf(grid, b) < Math.min(to, song.seconds); b++) { const one = b % 4 === 0, tall = b % 16 === 0 ? top : one ? top * 0.42 : top * 0.2, wide = one ? 3 * dpr : 2 * dpr; g.fillStyle = b % 16 === 0 ? 'rgba(251,243,231,.8)' : '#FBF3E7'; g.fillRect(Math.round(x(timeOf(grid, b)) - wide / 2), d ? y0 : y0 + top - tall, wide, tall); }
    deck.points.forEach((p, i) => { if (!p || p.at < from - 1 || p.at > to) return; const px = Math.round(x(p.at)); g.fillStyle = hue(POINT_COLORS[i]); g.fillRect(px - dpr, y0, 2 * dpr, top); g.fillRect(px - dpr, d ? y0 + top - 9 * dpr : y0, 11 * dpr, 9 * dpr); });
    if (loop) { g.fillStyle = '#55CC88'; for (const t of [loop.from, loop.to]) g.fillRect(x(t) - dpr, y0, 2 * dpr, top); }
  }
  function bar(d) {
    const { wave, song, points } = desk.decks[d], y = d ? H - strip : 0; g.fillStyle = '#1B1522'; g.fillRect(0, y, W, strip); if (!wave || !song) return; g.drawImage(overview(d), 0, y); const x = needles[d].shown / song.seconds * W; g.fillStyle = 'rgba(16,12,20,.66)'; g.fillRect(0, y, x, strip);
    const { loop } = engine.report.decks[d]; if (loop) { g.fillStyle = 'rgba(85,204,136,.6)'; g.fillRect(loop.from / song.seconds * W, y, Math.max(2 * dpr, (loop.to - loop.from) / song.seconds * W), strip); } points.forEach((p, i) => { if (p) { g.fillStyle = hue(POINT_COLORS[i]); g.fillRect(p.at / song.seconds * W - dpr, y, 3 * dpr, strip); } }); g.fillStyle = '#FBF3E7'; g.fillRect(x - 1.5 * dpr, y, 3 * dpr, strip);
  }

  function frame() {
    measure(); if (!W) return; g.fillStyle = '#0C0910'; g.fillRect(0, 0, W, H); lane(0); lane(1); const mid = H / 2, cx = W / 2, a = strip, b = H - strip, w = 7 * dpr; g.fillStyle = desk.gap().state === 'clavado' ? '#55CC88' : '#2C2433'; g.fillRect(0, mid - dpr, W, 2 * dpr);
    g.fillStyle = '#FBF3E7'; g.fillRect(cx - dpr, a, 2 * dpr, b - a); g.beginPath(); g.moveTo(cx - w, a); g.lineTo(cx + w, a); g.lineTo(cx, a + w * 1.2); g.moveTo(cx - w, b); g.lineTo(cx + w, b); g.lineTo(cx, b - w * 1.2); g.fill(); bar(0); bar(1);
  }

  onDrag(el, (e) => {
    const b = el.getBoundingClientRect(), y = e.clientY - b.top, d = y < b.height / 2 ? 0 : 1, { song } = desk.decks[d]; if (!song) { app.openCrate(d); return null; } const edge = Math.max(24, b.height * 0.2);
    if (y < edge || y > b.height - edge) { const go = (m) => desk.jump(d, Math.min(0.995, Math.max(0, (m.clientX - b.left) / b.width)) * song.seconds); let moved = false; go(e); app.wake(); return { move: (m) => { moved ||= Math.abs(m.clientX - e.clientX) > 6; }, end: (m) => { if (moved && m.type === 'pointerup') go(m); } }; }
    app.grab(d); return { move: (m) => app.drag(d, (e.clientX - m.clientX) * dpr / pps * desk.decks[d].tempo), end: () => app.drop(d) };
  });
  return { el, frame, resize() { W = 0; } };
}
