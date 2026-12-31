// Escuchar una sesión guardada. Uno cada vez, y con un solo reproductor: el iPhone lo despierta en el primer toque y ya le deja seguir.
import { encodeWav } from './pcm.js';

export function createPreview({ Element = () => new Audio(), link = ({ bytes, mime }) => URL.createObjectURL(new Blob([bytes], { type: mime })), unlink = (url) => URL.revokeObjectURL(url), onError = () => {} } = {}) {
  let el = null, id = null, tell = () => {}, url = null, mute = null;
  const drop = () => { if (url) unlink(url); url = null; }, end = () => { if (id === null) return; const said = tell; id = null; tell = () => {}; drop(); said(false); };
  function stop() { if (id === null) return; el.pause(); end(); }
  /** Hay que llamarla dentro de un toque. `get()`: el audio, que puede tardar. `onstate(suena)`. */
  function toggle(which, get, onstate) {
    if (id === which) { stop(); return; } stop(); el ??= Element(); mute ??= link({ bytes: encodeWav([new Float32Array(240)], 24000), mime: 'audio/wav' }); el.onended = null; el.onerror = null; el.src = mute; Promise.resolve(el.play()).catch(() => {}); id = which; tell = onstate; onstate(true);
    const mine = Symbol(which); toggle.now = mine; const still = () => toggle.now === mine && id === which, fail = (error) => { if (!still()) return; stop(); onError(error); };
    new Promise((resolve) => resolve(get())).then((audio) => { if (!still()) return; if (!audio) throw new Error('Esta grabación ya no está en el dispositivo.'); url = link(audio); el.onended = () => { if (still()) end(); }; el.onerror = () => fail(new Error('No se ha podido escuchar.')); el.src = url; return el.play(); }).catch((error) => { if (error.name !== 'AbortError') fail(error); });
  }
  return { toggle, stop };
}
