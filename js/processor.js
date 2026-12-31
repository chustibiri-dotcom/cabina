// La mesa, en el hilo de sonido. «npm run preparar» la junta con lo que usa en js/worklet.js: hay navegadores que ahí no entienden los import.
import { Booth } from './booth.js';

const EVERY = 1024; // muestras entre informe e informe
class Cabina extends AudioWorkletProcessor {
  constructor() { super(); this.booth = new Booth(sampleRate); this.next = 0; this.port.onmessage = ({ data }) => { for (const order of data) this.booth.handle(order); }; }
  process(_, [main, ears]) {
    const n = main[0].length; this.booth.render(main[0], main[1] ?? main[0], n, ears?.[0], ears?.[1] ?? ears?.[0]);
    if (currentFrame >= this.next) { this.next = currentFrame + EVERY; this.port.postMessage({ at: (currentFrame + n) / sampleRate, ...this.booth.report() }); } return true;
  }
}
registerProcessor('cabina', Cabina);
