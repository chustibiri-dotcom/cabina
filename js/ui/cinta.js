// El botón rojo: graba lo que se pincha y lo guarda en un MP3 para escucharlo o compartirlo.
import { startSession } from '../session.js';
import { clock, glyph, h, press } from './dom.js';

const SHORT = 2; // segundos: por debajo ha sido un toque sin querer

export function createTape(app) {
  const label = h('span'), mark = h('span', { class: 'mark' }), button = h('button', { type: 'button', class: 'key rec', onclick: () => (session ? end() : begin()) }, mark, label); let session = null, busy = false, shown = '';
  const draw = (text) => { label.textContent = shown = text; mark.replaceChildren(glyph(session ? 'stop' : 'record')); press(button, session); button.setAttribute('aria-label', session ? 'Terminar la grabación' : 'Grabar la sesión'); };
  async function begin() { if (busy || session) return; busy = true; try { await app.engine.unlock(); session = await startSession(app.engine); draw('0:00'); app.wake(); app.did('record'); } catch { session = null; app.say('No he podido empezar a grabar. Prueba otra vez.'); } finally { busy = false; } }
  async function end() {
    if (busy || !session) return; busy = true; const mine = session; session = null; draw('Un momento…');
    try { const { bytes, mime, seconds } = await mine.stop(); if (seconds < SHORT) { app.say('No ha sonado nada, así que no hay grabación.'); return; } const take = await app.takes.add({ bytes, mime, seconds }); app.store.persistent?.(); app.did('session', null, seconds); app.crateChanged(); app.say(`«${take.name}» guardada (${clock(seconds)}). Está en la maleta, en «Mis sesiones».`, { action: 'Compartir', onaction: () => share(take), ms: 9000 }); } catch (error) { app.say(error.message); } finally { busy = false; draw('Grabar'); }
  }
  async function share(take) {
    if (!app.external) { app.say('En esta vista previa no se puede compartir. En la app se abre el menú de compartir del iPhone.'); return; } const audio = await app.store.getAudio(take.audio); if (!audio) { app.say('Esta grabación ya no está en el dispositivo.'); return; }
    const file = new File([audio.bytes], `${take.name.replace(/[/\\:]/g, '-')}.mp3`, { type: audio.mime });
    try { if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: take.name }); else { const url = URL.createObjectURL(file); h('a', { href: url, download: file.name }).click(); setTimeout(() => URL.revokeObjectURL(url), 60000); } } catch (error) { if (error.name !== 'AbortError') app.say('No he podido compartirla. Prueba otra vez.'); }
  }
  draw('Grabar'); return { button, share, get on() { return Boolean(session); }, /** Segundos grabados. */ get seconds() { return session?.seconds ?? 0; }, frame() { if (!session) return; const s = Math.floor(session.seconds), text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (text !== shown) label.textContent = shown = text; }, /** Se ha cortado el audio: se guarda lo que haya. */ cut: end };
}
