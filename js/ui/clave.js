// La clave de Venice. Se guarda solo en el dispositivo y se comprueba antes de darla por buena.
import { h } from './dom.js';

const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text), money = (n) => n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** `onsaved(clave)`: se ha conectado o, si viene vacía, se ha quitado. */
export function veniceForm({ settings, venice }, { onsaved = () => {} } = {}) {
  const saved = settings.get('venice'), input = h('input', { type: 'password', id: 'venice-key', name: 'venice-key', placeholder: 'Pega aquí la clave', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', value: saved }), state = h('p', { class: 'hint', role: 'status', hidden: true }), button = h('button', { type: 'submit', class: 'key' }, 'Conectar');
  const say = (text, cls) => { state.hidden = !text; state.className = cls; state.textContent = text; };
  async function check(key) {
    const before = settings.get('venice'); settings.set('venice', key);
    try { const { usd, diem, allowed } = await venice.balance(), left = `${money(usd)} $${diem ? ` y ${money(diem)} DIEM` : ''}`; return allowed ? `Conectado. Saldo: ${left}` : `Conectado, pero la clave no puede gastar ahora mismo. Saldo: ${left}. Revisa también su límite de gasto.`; } catch (error) { if (error.kind !== 'network') settings.set('venice', before === key ? '' : before); throw error; }
  }
  const el = h('form', { class: 'field', onsubmit: async (e) => {
    e.preventDefault(); input.blur(); const key = input.value.trim(); if (!key) { settings.set('venice', ''); say('Clave quitada de este dispositivo.', 'hint'); onsaved(''); return; }
    button.disabled = true; say('Comprobando…', 'hint'); try { say(await check(key), 'ok'); settings.set('venice', key); onsaved(key); } catch (error) { say(error.message, 'error'); } finally { button.disabled = false; }
  } }, h('label', { for: 'venice-key' }, 'Clave de Venice'), h('div', { class: 'line' }, h('div', { class: 'grow' }, input), button), state);
  const help = h('details', null, h('summary', null, 'Cómo conseguirla'), h('ol', null, h('li', null, 'Entra en ', link('https://venice.ai/settings/api', 'venice.ai, Ajustes, API'), ' con tu cuenta.'), h('li', null, 'Crea una clave nueva de tipo «Inference Only» y ponle un límite de gasto («Epoch Consumption Limits»): así nunca se irá de las manos.'), h('li', null, 'Cópiala y pégala aquí. Se guarda solo en este dispositivo y solo se envía a Venice.')));
  return { el, help, verify: () => { if (saved) check(saved).then((text) => say(text, 'ok'), (error) => say(error.message, 'error')); } };
}
