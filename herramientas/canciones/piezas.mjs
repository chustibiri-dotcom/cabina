// Las piezas con las que se escriben las canciones: una función por cada clase de pista. Las partituras se leen como en Compás.
export const D = 'bateria', P = 'percusion', B = 'bajo', A = 'acordes', M = 'melodia', V = 'voz';
export const drums = (kit, parts, gain = 0, more = {}) => ({ row: D, kind: 'drums', kit, parts, gain, ...more });
export const perc = (parts, gain = 0, more = {}) => ({ row: P, kind: 'drums', kit: 'percu', parts, gain, ...more });
export const bass = (sound, line, gain = 0, more = {}) => ({ row: B, kind: 'bass', sound, line, gain, ...more });
export const chords = (sound, line, gain = 0, more = {}) => ({ row: A, kind: 'chords', sound, line, gain, color: 0, voices: 4, center: 62, ...more });
export const tune = (sound, line, gain = 0, more = {}) => ({ row: M, kind: 'melody', sound, line, gain, center: 72, ...more });
export const ECHO = { steps: 3, feedback: 0.42, mix: 0.32 };
export const negras = 'X...X...X...X...';
/** Un loop de Compás tal cual, `plus` decibelios más alto. */
export const loop = (use, plus = 0, more = {}) => ({ use, plus, ...more });
