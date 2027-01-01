// Los retos: nueve pasos cortos para aprender a mezclar. Aquí se dice qué hay que hacer en cada uno y cuándo está hecho; lo que se ve está en ui/retos.js.
const FULL = 0.85, REST = 0.15; // mando bajado del todo y mando en su sitio, con algo de margen
const TURN = 0.05;              // segundos de canción que hay que rayar hacia un lado para que cuente
const SLOW = 3.5, TOGETHER = 3.5; // segundos: lo menos que dura un cruce con calma, y lo más que se tarda en cambiar los graves
const LATE = 1.5;              // segundos que se le dan a la mesa para cuadrarse cuando se pulsa el botón
const MINUTE = 60, HEARD = 8;   // lo que dura la primera sesión y lo que tiene que sonar cada disco
const COLORS = ['naranja', 'azul'], clamp = (v) => Math.min(1, Math.max(0, v));

/** Ha usado el botón «Cuadrar»: lo que cuadre a partir de ahora no es cosa suya. */
const helped = (mem, events, t) => { if (events.some((e) => e.what === 'match')) Object.assign(mem, { help: true, asked: t, met: false }); };

/** Lo que tiene que estar pasando para poder seguir. Si falta, se pide antes. */
const LACKS = {
  a: ({ decks }) => (decks[0].on ? null : { text: 'Dale al play del plato naranja.', at: ['a.play'] }),
  ab: ({ decks }) => { const off = [0, 1].filter((d) => !decks[d].on); return off.length ? { text: 'Pon en marcha los dos platos.', at: off.map((d) => `${'ab'[d]}.play`) } : null; },
  tempo: (w) => LACKS.ab(w) ?? (w.gap.state === 'tempo' ? { text: 'Antes, iguala el tempo del azul.', at: ['b.tempo'] } : null),
  juntos: (w) => LACKS.ab(w) ?? (w.gap.state === 'tempo' || w.gap.state === 'lejos' ? { text: 'Pulsa «Cuadrar» en el azul para que vayan juntos.', at: ['b.sync'] } : null),
};

/**
 * `ready`: cómo se prepara la mesa al empezar. `at`: qué se señala. `show`: qué mandos se enseñan. `needs`: lo que no puede faltar.
 * `until(c)`: true si está hecho; si no, { part, note } o { back, note } para volver a un paso anterior.
 */
export const CHALLENGES = [
  { id: 'arranca', name: 'Arranca', learn: 'Poner una canción y saltar por ella.', ready: { on: [false, false], x: 0 }, steps: [
    { text: 'Dale al play del plato naranja.', at: ['a.play'], until: ({ w }) => w.decks[0].on },
    { text: 'Toca uno de los puntos de colores: la canción salta a esa parte.', at: ['a.pads'], show: 'puntos', needs: 'a', until: ({ saw }) => saw('point', 0) } ] },
  { id: 'raya', name: 'Raya el disco', learn: 'Frenar y rascar el disco con el dedo.', ready: { on: [true, false], x: 0 }, steps: [
    { text: 'Pon un dedo en el disco naranja y muévelo adelante y atrás, deprisa.', at: ['a.disc'], needs: 'a', until({ events, mem }) { mem.turns ??= -1; mem.top ??= 0; mem.way ??= 0; for (const { what, d, detail: at } of events) { if (d !== 0) continue; if (what === 'grab') { mem.top = 0; mem.way = 0; mem.turns = Math.max(-1, mem.turns - 1); } if (what !== 'scratch') continue; if (mem.way * (at - mem.top) > 0) mem.top = at; else if (Math.abs(at - mem.top) > TURN) { mem.way = Math.sign(at - mem.top); mem.top = at; mem.turns++; } } return mem.turns >= 4 || { part: Math.max(0, mem.turns) / 4 }; } },
    { text: 'Ahora páralo con el dedo quieto… y suéltalo.', at: ['a.disc'], needs: 'a', until({ events, mem, from }) { mem.from ??= from; mem.off ??= 0; let note; for (const e of events) { if (e.what === 'grab') { mem.from = e.t; mem.off = 0; } if (e.what === 'scratch' && Math.abs(e.detail - mem.off) > 0.02) { mem.off = e.detail; mem.from = e.t; } if (e.what === 'drop') { if (e.t - mem.from >= 0.5) return true; note = 'Aguántalo quieto un poco más antes de soltarlo.'; } } return { note }; } } ] },
  { id: 'tempo', name: 'El mismo tempo', learn: 'Igualar la velocidad de los dos discos a mano.', ready: { on: [true, true], apart: 'tempo', x: 0 }, steps: [
    { text: 'Mueve el tempo del azul hasta tapar la raya naranja.', at: ['b.tempo'], needs: 'ab', until({ w, events, mem, held }) { helped(mem, events, w.t); if (events.some((e) => e.what === 'tempo' && e.d === 1)) mem.help = false; if (mem.help) { held(false); return { note: 'Eso lo ha hecho el botón. Muévelo y prueba tú.' }; } return held(w.gap.state !== 'tempo' && w.gap.state !== 'solo', 1) >= 1 || { note: '' }; } } ] },
  { id: 'golpes', name: 'Que caigan juntos', learn: 'Empujar y frenar hasta que los golpes coincidan.', ready: { on: [true, true], apart: 'golpes', x: 0 }, steps: [
    { text: 'Los golpes no caen a la vez. Empuja o frena el azul con las flechas.', at: ['b.nudge'], needs: 'tempo', until({ w, events, mem, held }) { helped(mem, events, w.t); const { state } = w.gap; if (state !== 'lejos') mem.met = true; else if (mem.met || w.t - mem.asked > LATE) mem.help = false; if (mem.help) { held(false); return { part: 0, note: 'Eso lo ha hecho el botón. Descolócalo y prueba tú.' }; } const part = held(state === 'clavado', 4); return part >= 1 || { part, note: part ? 'Déjalo así…' : '' }; } } ] },
  { id: 'pasa', name: 'De un disco al otro', learn: 'Cruzar la palanca sin que se note.', ready: { on: [true, true], apart: 'nada' }, steps: [
    { text: 'Lleva la palanca del todo al naranja.', at: ['cross'], needs: 'juntos', until: ({ w }) => w.x <= -0.9 },
    { text: 'Ahora pásala al azul despacio, contando hasta ocho.', at: ['cross'], needs: 'juntos', until({ w, mem }) { if (w.x > -FULL) mem.left ??= w.t; else mem.left = undefined; if (w.x < 0.9) return { part: clamp((w.x + 0.9) / 1.8) }; return w.t - mem.left >= SLOW || { back: 0, note: 'Muy deprisa. Vuelve al naranja y cuenta hasta ocho.' }; } } ] },
  { id: 'graves', name: 'Cambio de graves', learn: 'Que solo suene un bajo cada vez.', ready: { on: [true, true], apart: 'nada', x: -1 }, steps: [
    { text: 'Baja del todo los graves del azul. Los del naranja, en su sitio.', at: ['b.low'], show: 'mezcla', needs: 'juntos', until: ({ w }) => w.decks[1].low <= -FULL && w.decks[0].low >= -REST },
    { text: 'Pon la palanca en medio. Suenan los dos, pero con un solo bajo.', at: ['cross'], show: 'mezcla', needs: 'juntos', until: ({ w }) => Math.abs(w.x) <= 0.35 },
    { text: 'Baja los graves del naranja y sube los del azul, casi a la vez.', at: ['a.low', 'b.low'], show: 'mezcla', needs: 'juntos', until({ w, mem }) { const [a, b] = w.decks; if (a.low < -0.25 || b.low > -0.75) mem.from ??= w.t; else mem.from = undefined; return a.low <= -FULL && b.low >= -REST && (w.t - mem.from <= TOGETHER || { back: 0, note: 'Más a la vez: usa los dos pulgares.' }); } } ] },
  { id: 'bucle', name: 'Salida con bucle', learn: 'Repetir un trozo para mezclar con calma.', ready: { on: [true, true], apart: 'nada', x: -1 }, steps: [
    { text: 'Toca «4» en los bucles del naranja: repite cuatro golpes.', at: ['a.loop4'], show: 'bucles', needs: 'juntos', until: ({ w }) => w.decks[0].loop === 4 },
    { text: 'Mientras se repite, pasa la palanca al azul.', at: ['cross'], needs: 'juntos', until: ({ w }) => (w.decks[0].loop === null ? { back: 0, note: 'Se ha soltado el bucle. Ponlo otra vez.' } : w.x >= 0.9 || { part: clamp((w.x + 0.9) / 1.8) }) },
    { text: 'Para el plato naranja. Ya suena solo el azul, y nadie lo ha notado.', at: ['a.play'], until: ({ w }) => !w.decks[0].on } ] },
  { id: 'uno', name: 'A la de uno', learn: 'Contar hasta cuatro y saltar justo en el 1.', ready: { on: [true, false], x: -1 }, steps: [
    { text: 'Toca un punto del naranja justo en el 1, dos veces.', at: ['a.pads'], show: 'puntos', needs: 'a', count: 0, until({ events, mem }) {
      mem.good ??= 0; let note; for (const e of events) if (e.what === 'point' && e.d === 0) { const at = ((e.beats[0] % 4) + 4) % 4; if (at < 0.4 || at > 3.6) { mem.good++; note = '¡En el 1! Otra vez.'; } else note = at < 1 ? 'Casi: un poquito tarde.' : `Eso era el ${Math.floor(at) + 1}. Espera al 1.`; } return mem.good >= 2 || { part: mem.good / 2, note };
    } } ] },
  { id: 'sesion', name: 'Tu primera sesión', learn: 'Grabar una mezcla para compartirla.', ready: {}, steps: [
    { text: 'Pulsa «Grabar», arriba.', at: ['rec'], until: ({ w }) => w.recording !== null },
    { text: 'Mezcla un minuto por lo menos, y pasa de un disco al otro.', at: ['cross'], until({ w, dt, mem }) {
      if (w.recording === null) return { back: 0, note: 'Ha sido corta. Graba por lo menos un minuto.' }; mem.heard ??= [0, 0]; w.decks.forEach((deck, d) => { if (deck.loud > 0.05) mem.heard[d] += dt; }); const time = clamp(w.recording / MINUTE), both = clamp(Math.min(...mem.heard) / HEARD), quiet = mem.heard.findIndex((s) => s < HEARD);
      return (time >= 1 && both >= 1) || { part: time * 0.8 + both * 0.2, note: time >= 1 ? `Falta que suene el ${COLORS[quiet]}.` : '' };
    } },
    { text: 'Ya está. Cuando quieras, pulsa otra vez para terminar.', at: ['rec'], until: ({ saw }) => saw('session') } ] },
];

/** `saved`: los que ya se han hecho. `save(ids)`: hay uno más. */
export function createChallenges({ saved = [], save = () => {} } = {}) {
  const known = CHALLENGES.map((x) => x.id), done = saved.filter((id) => known.includes(id)); let now = null, step = 0, mem = {}, note = '', from = 0, last = null, events = [], won = false, since = null, seen = [0, 0];
  const go = (n, said = '') => { step = n; mem = {}; note = said; from = last ?? 0; events = []; since = null; }, number = () => known.indexOf(now.id) + 1;
  /** Cuánto lleva cumpliéndose algo, de 0 a 1. */ const held = (ok, seconds = 1) => { if (!ok) { since = null; return 0; } since ??= last; return (last - since) / seconds + 1e-6; };
  return {
    get done() { return [...done]; }, get id() { return now?.id ?? null; },
    /** El siguiente que falta, empezando por el de después del que se está haciendo. */
    next() { const at = now ? known.indexOf(now.id) + 1 : 0; return [...known.slice(at), ...known.slice(0, at)].find((id) => !done.includes(id)) ?? null; },
    start(id) { now = CHALLENGES.find((x) => x.id === id) ?? null; won = false; go(0); return now; }, stop() { now = null; },
    /** Ha pasado algo: qué, en qué plato y el detalle (al rayar, los segundos de canción movidos desde que se apoyó el dedo). */
    did(what, d = null, detail) { if (now && !won) events.push({ what, d, detail, t: last ?? 0, beats: seen }); },
    /** Cómo va, con la mesa tal como está: { t, decks: [{ on, beat, loop, low, loud }], gap, x, recording }. */
    look(w) {
      if (!now) { last = w.t; return null; } const dt = last === null ? 0 : w.t - last; last = w.t; seen = w.decks.map((x) => x.beat); if (step === 0 && from === 0) from = w.t;
      while (!won) {
        const s = now.steps[step], short = s.needs && LACKS[s.needs](w), base = { id: now.id, name: now.name, number: number(), step: step + 1, of: now.steps.length, show: s.show, part: 0 }; if (short) { helped(mem, events, w.t); events = []; since = null; return { ...base, ...short, note: '' }; }
        const batch = events; events = []; const got = s.until({ w, dt, from, mem, held, events: batch, saw: (what, d = null) => batch.some((e) => e.what === what && e.d === d) });
        if (got === true) { if (step + 1 < now.steps.length) { go(step + 1); return this.look(w); } won = true; if (!done.includes(now.id)) { done.push(now.id); save([...done]); } break; }
        if (got?.back !== undefined) { go(got.back, got.note); return { ...base, step: step + 1, text: now.steps[step].text, at: now.steps[step].at, show: now.steps[step].show, note }; }
        if (got?.note !== undefined) note = got.note; return { ...base, text: s.text, at: s.at, note, part: got?.part ?? 0, ...(s.count !== undefined && { count: Math.floor(((w.decks[s.count].beat % 4) + 4) % 4) }) };
      }
      return { id: now.id, name: now.name, number: number(), done: true, all: done.length === known.length };
    },
  };
}
