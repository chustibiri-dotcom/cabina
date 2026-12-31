// El candado para mayores: un código de cuatro cifras delante de lo que cuesta dinero o borra cosas. Es para que un niño no gaste sin querer, no una caja fuerte.
const OPEN = 5 * 60000, TRIES = 5, REST = 30000; // milésimas que se queda abierto, fallos seguidos que se dejan y milésimas de espera

/** `ask(motivo, seguir)`: enseña el teclado de cifras y llama a `seguir` cuando se acierta. */
export function createLock({ settings, ask, clock = () => Date.now() }) {
  let until = 0, misses = 0, rest = 0;
  const on = () => /^\d{4}$/.test(settings.get('pin')), open = () => !on() || clock() < until, renew = () => { until = clock() + OPEN; };
  return {
    get on() { return on(); }, get open() { return open(); }, /** Segundos que faltan para poder probar otra vez. */ get wait() { return Math.max(0, Math.ceil((rest - clock()) / 1000)); },
    /** Hace algo que hay que proteger: ahora mismo si está abierto o, si no, cuando se ponga el código. */
    pass(reason, act) { if (open()) { if (on()) renew(); act(); } else ask(reason, act); },
    check(pin) { if (rest > clock()) return false; if (pin === settings.get('pin')) { misses = 0; renew(); return true; } if (++misses >= TRIES) { misses = 0; rest = clock() + REST; } return false; },
    set(pin) { if (!/^\d{4}$/.test(pin)) return false; settings.set('pin', pin); renew(); return true; }, clear() { settings.set('pin', ''); }, close() { until = 0; },
    forget() { settings.set('pin', ''); settings.set('venice', ''); },
  };
}
