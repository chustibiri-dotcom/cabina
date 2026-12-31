import test from 'node:test';
import assert from 'node:assert/strict';
import { createLock } from '../js/lock.js';

function setup(saved = {}) { const values = { pin: '', venice: '', ...saved }, settings = { get: (k) => values[k], set: (k, v) => { values[k] = v; } }, asked = [], log = []; let t = 0; const lock = createLock({ settings, clock: () => t, ask: (reason, done) => asked.push({ reason, done }) }); return { lock, values, asked, log, pass: (s) => { t += s * 1000; } }; }

test('sin código no estorba', () => { const { lock, asked, log } = setup(); assert.equal(lock.on, false); lock.pass('Borrar', () => log.push('hecho')); assert.deepEqual(log, ['hecho']); assert.equal(asked.length, 0); });

test('con código, pregunta; si se acierta, deja seguir y no vuelve a preguntar en un rato', () => {
  const s = setup({ pin: '1234' }); assert.equal(s.lock.on, true); s.lock.pass('Crear con IA', () => s.log.push('uno')); assert.equal(s.asked[0].reason, 'Crear con IA'); assert.deepEqual(s.log, []); assert.equal(s.lock.check('9999'), false); assert.equal(s.lock.check('1234'), true); s.asked[0].done(); assert.deepEqual(s.log, ['uno']);
  s.pass(240); s.lock.pass('Borrar', () => s.log.push('dos')); assert.deepEqual(s.log, ['uno', 'dos']); assert.equal(s.asked.length, 1); s.pass(301); s.lock.pass('Borrar', () => s.log.push('tres')); assert.equal(s.asked.length, 2, 'pasados cinco minutos sin usarlo se cierra solo');
});

test('se puede cerrar antes, y al apagar la pantalla también', () => { const s = setup({ pin: '1234' }); s.lock.check('1234'); assert.equal(s.lock.open, true); s.lock.close(); assert.equal(s.lock.open, false); });

test('probando a lo loco hay que esperar', () => { const s = setup({ pin: '1234' }); for (let i = 0; i < 5; i++) assert.equal(s.lock.check('0000'), false); assert.ok(s.lock.wait > 0); assert.equal(s.lock.check('1234'), false, 'ni el bueno vale mientras se espera'); s.pass(31); assert.equal(s.lock.wait, 0); assert.equal(s.lock.check('1234'), true); });

test('el código son cuatro cifras; quien lo olvida lo quita, pero pierde la clave de Venice', () => {
  const s = setup({ venice: 'clave' }); assert.equal(s.lock.set('12a4'), false); assert.equal(s.lock.set('123'), false); assert.equal(s.lock.set('0420'), true); assert.equal(s.values.pin, '0420'); assert.equal(s.lock.open, true, 'quien lo pone no tiene que repetirlo'); s.lock.forget(); assert.equal(s.lock.on, false); assert.equal(s.values.venice, '', 'así olvidarlo no es un truco para gastar'); s.lock.set('1111'); s.lock.clear(); assert.equal(s.lock.on, false);
});
