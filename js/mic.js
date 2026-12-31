// El micrófono. Se abre solo para grabar: mientras está abierto, el iPhone baja y empeora lo que suena. La música se calla para que no se cuele.
import { listen as attach } from './listen.js';

export async function openMic(engine, { onLevel = () => {}, media = globalThis.navigator?.mediaDevices, listen = attach } = {}) {
  if (!media?.getUserMedia) throw new Error('Este navegador no deja usar el micrófono.'); engine.capturing = true; let stream;
  try { stream = await media.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (error) { engine.capturing = false; throw new Error(error.name === 'NotAllowedError' ? 'No hay permiso para usar el micrófono. Actívalo en los ajustes del dispositivo y vuelve a probar.' : 'No encuentro ningún micrófono.'); }
  engine.hush(true); const parts = []; let open = true, source = null, ear = null, frames = 0;
  async function close() { if (!open) return; open = false; await ear?.stop(); source?.disconnect(); stream.getTracks().forEach((track) => track.stop()); engine.capturing = false; engine.hush(false); }
  try {
    await engine.unlock(); const { ctx } = engine; source = ctx.createMediaStreamSource(stream);
    ear = await listen(ctx, source, { channels: 1, onData({ data: [data] }) { parts.push(data); frames += data.length; let top = 0; for (const v of data) { const a = v < 0 ? -v : v; if (a > top) top = a; } onLevel(top); } });
  } catch (error) { await close(); throw error; }
  const sr = engine.ctx.sampleRate;
  return { get seconds() { return frames / sr; }, close, /** Cierra y da lo grabado. */ async stop() { await close(); const data = new Float32Array(frames); let at = 0; for (const part of parts) { data.set(part, at); at += part.length; } return { data, sr }; } };
}
