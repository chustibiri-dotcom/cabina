import { hear } from './hear.js';

self.onmessage = ({ data: { id, song, want } }) => {
  try { const out = hear(song, want), { wave } = out; self.postMessage({ id, out }, [...new Set([out.left.buffer, out.right.buffer, wave.low.buffer, wave.mid.buffer, wave.high.buffer])]); } catch (error) { self.postMessage({ id, error: String(error?.message ?? error) }); }
};
