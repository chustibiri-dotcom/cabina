// El motor: despierta el audio, pone la mesa en el hilo de sonido, le pasa las órdenes y sabe por dónde va cada plato.
import { createSmooth } from './smooth.js';

/** Todo se prepara a esta frecuencia; así vale aunque iOS cambie de altavoz a auriculares. */
export const OUTPUT_RATE = 48000;
const CHECK = 1200;    // ms para que el reloj de audio demuestre que avanza
const BLIND = 0.25;    // segundos que se sigue calculando dónde va un plato si la mesa no dice nada
const LONG = 3;        // un sonido más largo que esto se puede parar con otro toque
const KEEPS = ['tempo', 'knob', 'cross', 'curve', 'slip', 'snap', 'ear']; // órdenes que hay que repetir si hay que empezar de nuevo
const nothing = () => {}, EMPTY = { loaded: false, seconds: 0, speed: 0, playing: false, preview: false, ended: false, hand: false, sliding: false, tempo: 1, bpm: null, beat: 0, cue: 0, loop: null, armed: false, level: 0, loud: 0 };

export function createEngine({
  Context = globalThis.AudioContext ?? globalThis.webkitAudioContext, Node = globalThis.AudioWorkletNode, session = globalThis.navigator?.audioSession, url = new URL('./worklet.js', import.meta.url),
  later = (fn, ms) => setTimeout(fn, ms), wall = () => performance.now() / 1000, onStuck = nothing, onLost = nothing, onReport = nothing,
} = {}) {
  let ctx, graph, post = null, stale = false, proved = false, mix = false, capturing = false, hushed = false, volume = 1, split = false, smooth = createSmooth(), report = { at: 0, decks: [EMPTY, EMPTY] }, opening = null;
  const kept = new Map(), shots = new Map(); let outbox = [];

  function setSession() { const type = capturing ? 'play-and-record' : mix ? 'ambient' : 'playback'; if (session && session.type !== type) try { session.type = type; } catch { /* iOS antiguo */ } }
  function create() { try { return new Context({ latencyHint: 'interactive', sampleRate: OUTPUT_RATE }); } catch { return new Context({ latencyHint: 'interactive' }); } }

  const loud = () => (hushed ? 0 : volume ** 2);

  /** Abre el audio (se puede hacer antes del primer toque: se queda esperando). @returns {Promise<'hilo'|'página'>} */
  function open() {
    const was = ctx && report.decks.some((d) => d.loaded) ? report.decks : null; if (ctx && ctx.state !== 'closed') ctx.close().catch(nothing);
    setSession(); ctx = create(); post = null; stale = false; proved = false; shots.clear(); smooth = createSmooth(); report = { at: 0, decks: [EMPTY, EMPTY] };
    if (was) outbox = [...kept.values()].map((order) => [order]);
    const gain = (value = 1) => { const n = ctx.createGain(); n.gain.value = value; return n; }, mono = (value) => { const n = gain(value); n.channelCount = 1; n.channelCountMode = 'explicit'; return n; };
    const music = gain(), pads = gain(), master = gain(loud()), limiter = ctx.createDynamicsCompressor(), output = gain(0.82), analyser = ctx.createAnalyser(), plain = gain(split ? 0 : 1), left = mono(split ? 1 : 0), right = mono(split ? 0.9 : 0), sides = ctx.createChannelMerger(2);
    limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.15; // y `output` le quita la subida que hace por su cuenta
    music.connect(master); pads.connect(master); master.connect(limiter); limiter.connect(output); output.connect(analyser); output.connect(plain); plain.connect(ctx.destination);
    output.connect(left); left.connect(sides, 0, 0); right.connect(sides, 0, 1); sides.connect(ctx.destination); analyser.fftSize = 1024; // con el cable partido: a un lado la mezcla, al otro la escucha
    graph = { music, pads, master, limiter, output, analyser, plain, left, right, samples: new Float32Array(1024) };
    const mine = ctx; opening = install(mine).then((where) => { if (mine === ctx && was) onLost(was); return where; }); return opening;
  }

  async function install(mine) {
    const { music, right } = graph, ready = (send) => { post = send; const waiting = outbox; outbox = []; for (const [order, transfer] of waiting) send(order, transfer); };
    if (mine.audioWorklet && Node) try {
      await mine.audioWorklet.addModule(url); if (mine !== ctx) return 'hilo';
      const node = new Node(mine, 'cabina', { numberOfInputs: 0, numberOfOutputs: 2, outputChannelCount: [2, 2] }); node.connect(music, 0); node.connect(right, 1);
      node.port.onmessage = ({ data }) => { if (mine === ctx) hear(data); }; node.onprocessorerror = () => { if (mine === ctx) stale = true; }; ready((order, transfer = []) => node.port.postMessage([order], transfer)); return 'hilo';
    } catch { /* se hace de la otra manera */ }
    const { Booth } = await import('./booth.js'); if (mine !== ctx) return 'página';
    const booth = new Booth(mine.sampleRate), old = mine.createScriptProcessor(1024, 0, 4), apart = mine.createChannelSplitter(4), main = mine.createChannelMerger(2), ears = mine.createChannelMerger(2);
    old.onaudioprocess = ({ outputBuffer: out, playbackTime }) => { const n = out.length; booth.render(out.getChannelData(0), out.getChannelData(1), n, out.getChannelData(2), out.getChannelData(3)); hear({ at: (playbackTime ?? mine.currentTime) + n / mine.sampleRate, ...booth.report() }); };
    old.connect(apart); for (const c of [0, 1]) { apart.connect(main, c, c); apart.connect(ears, c + 2, c); } main.connect(music); ears.connect(right); graph.keep = old; ready((order) => booth.handle(order)); return 'página';
  }
  function hear(data) { report = data; onReport(data); }

  /** Hay que llamarla dentro de un toque: es la única ocasión en que iOS deja despertar el audio. */
  function unlock() {
    setSession(); if (!ctx || stale || ctx.state === 'closed') open();
    const waking = ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(nothing); if (!proved) watch(); return waking;
  }
  /** iOS puede decir que el audio está en marcha y tenerlo congelado. El reloj no miente. */
  function watch() { const mine = ctx, from = ctx.currentTime; proved = true; later(() => { if (mine !== ctx || stale || ctx.currentTime - from > 0.05) return; stale = true; onStuck(); }, CHECK); }
  /** Al volver a la app iOS puede haber dormido el audio aunque diga lo contrario. */
  function returned() { if (!ctx || stale) return; if (ctx.state !== 'running') { ctx.resume().catch(nothing); return; } const mine = ctx, before = ctx.currentTime; later(() => { if (mine === ctx && !stale && ctx.currentTime - before < 0.05) { stale = true; onStuck(); } }, 400); }

  function send(what, d, ...rest) { const order = [what, d, ...rest]; if (KEEPS.includes(what)) kept.set(`${what} ${d} ${what === 'knob' ? rest[0] : ''}`, order); if (post) post(order); else outbox.push([order]); }
  /** Pone una canción en un plato. Las muestras se van con ella: aquí ya no se pueden usar. */
  function load(d, track, options) { const order = ['load', d, track, options], transfer = track ? [...new Set([track.left.buffer, track.right.buffer])] : []; if (post) post(order, transfer); else outbox.push([order, transfer]); }

  const late = () => ctx?.outputLatency || ctx?.baseLatency || 0, now = () => (ctx ? smooth(ctx.currentTime, wall()) - late() : 0);
  /** Por qué segundo de la canción va un plato, tal como se está oyendo. */
  function seconds(d, t = now()) {
    const deck = report.decks[d]; if (!deck.loaded) return 0; const at = deck.seconds + deck.speed * Math.min(BLIND, Math.max(-BLIND, t - report.at)), { loop } = deck;
    return loop && deck.speed > 0 && deck.seconds < loop.to && at >= loop.to ? at - (loop.to - loop.from) : at;
  }

  const glide = (param, value, time, at = ctx.currentTime) => { const { value: from } = param; param.cancelScheduledValues(ctx.currentTime); param.setValueAtTime(from, ctx.currentTime); param.setTargetAtTime(value, at, time / 4); };
  function endShot(id) { const s = shots.get(id); if (!s) return; shots.delete(id); const t = ctx.currentTime, g = s.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(s.level, t); g.linearRampToValueAtTime(0, t + 0.02); try { s.source.stop(t + 0.03); } catch { /* ya había acabado */ } if (s.over) glide(graph.music.gain, 1, 0.3); }
  /** Suelta un sonido encima. Si es largo y ya estaba sonando, lo para. `over`: la música baja un poco mientras dura. */
  function shot(id, buffer, { gain: level = 1, over = false } = {}) {
    if (!ctx) open(); const old = shots.get(id), sounding = old && ctx.currentTime < old.at + old.length; endShot(id); if (sounding && buffer.duration > LONG) return false;
    const source = ctx.createBufferSource(), gain = ctx.createGain(), at = ctx.currentTime, entry = { source, gain, at, level, length: buffer.duration, over }; source.buffer = buffer; gain.gain.value = level; source.connect(gain); gain.connect(graph.pads);
    source.onended = () => { if (shots.get(id) === entry) shots.delete(id); }; source.start(at); shots.set(id, entry);
    if (over) { const g = graph.music.gain; glide(g, 0.4, 0.12); g.setTargetAtTime(1, at + buffer.duration, 0.12); } return true;
  }

  /** Pico de lo que sale ahora mismo, de 0 a 1. */
  function level() { if (!graph) return 0; graph.analyser.getFloatTimeDomainData(graph.samples); let max = 0; for (const v of graph.samples) { const a = v < 0 ? -v : v; if (a > max) max = a; } return Math.min(1, max); }

  return {
    open, unlock, returned, send, load, seconds, now, shot, endShot, level,
    get ready() { return opening ?? open(); }, get report() { return report; }, deck: (d) => report.decks[d],
    isShot: (id) => { const s = shots.get(id); return Boolean(s) && ctx.currentTime < s.at + s.length; }, shotPart: (id) => { const s = shots.get(id); return s ? Math.min(1, Math.max(0, (ctx.currentTime - s.at) / s.length)) : null; },
    /** Empezar de cero en el próximo toque. */
    reset() { stale = Boolean(ctx); },
    meters: () => ({ volume: graph.master.gain.value, music: graph.music.gain.value, split: graph.left.gain.value, plain: graph.plain.gain.value }),
    get ctx() { return ctx; }, get output() { return graph?.output; }, get rate() { return ctx?.sampleRate ?? OUTPUT_RATE; },
    /** ¿Puede sonar algo ya, al apoyar el dedo, sin despertar nada? */
    get instant() { return ctx?.state === 'running' && !stale; }, get stale() { return stale; },
    get mix() { return mix; }, set mix(value) { mix = value; setSession(); }, get capturing() { return capturing; }, set capturing(value) { capturing = value; setSession(); },
    get volume() { return volume; }, set volume(value) { volume = Math.min(1, Math.max(0, value)); if (graph) glide(graph.master.gain, loud(), 0.05); },
    /** Callar todo mientras se graba la voz, sin parar los discos. */ hush(on) { hushed = on; if (graph) glide(graph.master.gain, loud(), 0.05); },
    get split() { return split; }, set split(on) { split = on; if (graph) { glide(graph.plain.gain, on ? 0 : 1, 0.05); glide(graph.left.gain, on ? 1 : 0, 0.05); glide(graph.right.gain, on ? 0.9 : 0, 0.05); } },
  };
}
