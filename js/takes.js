// Las sesiones grabadas.
export function createTakes({ store, state, clock = () => Date.now() }) {
  const all = () => { const list = state.get('takes'); return (Array.isArray(list) ? list : []).filter((t) => typeof t?.id === 'string' && typeof t.audio === 'string' && typeof t.name === 'string' && Number.isFinite(t.seconds)); }, save = (list) => state.set('takes', list);
  return {
    all, uses: () => all().map((t) => t.audio),
    async add({ bytes, mime, seconds }) { const names = new Set(all().map((t) => t.name)); let n = 1; while (names.has(`Sesión ${n}`)) n++; const id = `t-${clock().toString(36)}${Math.random().toString(36).slice(2, 5)}`, take = { id, name: `Sesión ${n}`, audio: id, seconds, created: clock() }; await store.putAudio(id, { bytes, mime }); save([take, ...all()]); return take; },
    rename(id, name) { const clean = name.trim().slice(0, 40); if (clean) save(all().map((t) => (t.id === id ? { ...t, name: clean } : t))); },
    remove(id) { const before = all(); save(before.filter((t) => t.id !== id)); return () => save(before); },
  };
}
