// Encargos a Venice. Encargar cuesta dinero, así que el recibo se guarda antes de esperar:
// si se cierra la app, al volver se recoge lo que ya está pagado. Las frases que se dicen al momento no dejan recibo: llegan en segundos o se piden otra vez.
const LOST = ['content', 'server', 'expired', 'forbidden', 'request']; // ya no va a llegar

export function createMaker({ ai, venice, state, crate, shots, onDone, onProblem = () => {}, onChange = () => {}, newId = () => `ia-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}` }) {
  const progress = new Map(); // encargos en marcha → avance de 0 a 1
  const jobs = () => (Array.isArray(state.get('jobs')) ? state.get('jobs') : []).filter((j) => typeof j?.id === 'string' && j.venice?.queue_id && (j.song || j.sound)), keep = async (list) => { state.set('jobs', list); await state.flush(); }, drop = (job) => keep(jobs().filter((j) => j.id !== job.id));

  /** `take(lo que llega)` y `fail(error)`: quien lo encargó, si aún está delante y se hace cargo (contestando que sí). */
  async function follow(job, { take = () => false, fail = () => false } = {}, speech) {
    progress.set(job.id, 0); onChange();
    try {
      const { bytes, mime } = speech ? await venice.speak(speech) : await venice.collect(job.venice, { onProgress: (p) => { progress.set(job.id, p); onChange(); } }); let made;
      try { made = job.song ? { song: await crate.add({ bytes, mime, name: job.song.name, asked: job.song.asked, source: 'ia', made: job.song.made }) } : { sound: await shots.add({ bytes, mime, ...job.sound }) }; } catch (error) { if (!speech) await drop(job); throw error; }
      if (!speech) { await drop(job); venice.finish(job.venice); } progress.delete(job.id); const what = { ...made, target: job.target, said: job.said }; if (!take(what)) onDone(what);
    } catch (error) { if (!speech && LOST.includes(error.kind)) await drop(job); progress.delete(job.id); if (!fail(error)) onProblem(error, job); } finally { onChange(); }
  }

  return {
    /** Encarga (aquí se paga) y vuelve enseguida; el resultado llega por `onDone`. */
    async create(order, target, handlers) {
      const { job: receipt, speech, said, song, sound } = await ai.order(order), job = { id: newId(), kind: order.kind, created: Date.now(), ...(target && { target }), ...(receipt && { venice: receipt }), ...(said && { said }), ...(song && { song }), ...(sound && { sound }) };
      if (receipt) await keep([...jobs(), job]); follow(job, handlers, speech); return job;
    },
    resume() { for (const job of jobs()) if (!progress.has(job.id)) follow(job); }, pending: jobs,
    /** Las canciones que vienen de camino: { id, name, part }. */ songs: () => jobs().filter((j) => j.song).map(({ id, song }) => ({ id, name: song.name, part: progress.get(id) ?? 0 })),
  };
}
