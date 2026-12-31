// Tonos: cómo se llaman y cuáles se llevan bien al mezclarlos.
const NAMES = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
export const keyName = (key, minor) => (key === null || key === undefined ? '' : `${NAMES[key]}${minor ? ' m' : ''}`);
/** Su sitio en la rueda de los DJ, de 1 a 12: los vecinos comparten todas las notas menos una. */
export const wheel = (key, minor) => ((minor ? key + 3 : key) * 7 + 7) % 12 + 1;
/** Cómo queda `b` encima de `a`. `pace`: lo que se acelera `b`, que también le sube el tono. */
export function blend(a, b, pace = 1) {
  if ([a?.key, b?.key].some((k) => k === null || k === undefined)) return null;
  const up = Math.round(12 * Math.log2(pace)), far = Math.abs(wheel(a.key, a.minor) - wheel((b.key + up + 120) % 12, b.minor)), d = Math.min(far, 12 - far); return d === 0 ? 'igual' : d === 1 ? 'cerca' : 'lejos';
}
