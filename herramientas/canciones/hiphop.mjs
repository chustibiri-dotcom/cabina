// El hip hop de la maleta: una canción de cada tipo. Las lentas van de dos en dos, de 86 a 102 por minuto, y las rápidas, de 128 a 144: siempre hay otra que entra bien detrás.
import { ECHO, bass, chords, drums, loop, perc, tune } from './piezas.mjs';

const vinilo = (estilo) => loop(estilo, 0, { dry: true }), LEJOS = { steps: 3, feedback: 0.62, mix: 0.6 }, libre = { bars: 8, scale: 7, exact: true };
const plato = (kit, gain = -6) => drums(kit, { plato: `X...............${' ................'.repeat(7)}` }, gain, { bars: 8, fx: { room: 0.35 } });
/** La batería de una parte: el ritmo, y un redoble cada ocho compases. */
const con = (ritmo, redoble, bars = 16) => Array.from({ length: bars / 8 }, (_, i) => `${ritmo}@${8 * i}-${8 * i + 7} ${redoble}@${8 * i + 7}-${8 * i + 8}`).join(' ');

/** El tema de «Gato», para el vibráfono. */
const GATO = '..c-0---e-0-2--- ..3-2---0-2-3--- ..3-1---0-1-3--- 4---3-1-e---c--- ..c-0---e-0-4--- 5---4-3-2---0--- 1---3---2-1-0-1- e-------c---....';
/** El de «Mango»: pregunta y respuesta de los vientos. */
const MANGO = '....4-4-5-4-2-.. 3---1-..e-..1-.. ....2-2-3-2-0-.. 1---e-......1-2- ....4-4-5-4-2-.. 6---3-..1-..3-.. 5-..4-..2-..0-.. 1-1-1-..e-......';
/** El de «Abanico»: baja por los cuatro acordes de siempre. */
const ABANICO = '4---5-4-2-4----- 3---4-3-1-3----- 2---3-2-0-2----- 1---2-1-e------- 4-4-5-4-7---6--- 6-6-5-4-3------- 5-5-4-3-2---3--- 1-2-1-0-e-------';
/** El de «Lluvia», para el piano viejo. */
const LLUVIA = '..5-..6-7-----5- 6-..5-4-......4- ..4-..5-6-----9- 8---7-5-........ ..5-..6-7---8-9- 8-..6-4-......6- 7-..6-5-4---2--- 2---4---5-------';
/** El de «Casete». */
const CASETE = '5-5.8-..9-8-6-5- 6---5---........ 5-5.8-..A-9-8-6- 9---8-6-8------- 5-5.8-..9-8-6-5- 6---5---....5-6- 8-8.9-..A-9-8-6- 5-------........';
/** El de «Hielo». */
const HIELO = '2-..1-..0-..c--- 2-..1-..2-..4--- 3-..2-..1-..b--- 0-------..c-d-0- 2-..1-..0-..4--- 4-..3-..2-..1--- 1-..3-..1-..b--- 0---------------';
/** El de «Ajedrez»: pocas notas, graves y a medio tono unas de otras. */
const AJEDREZ = '4.....4.5...4... 2.....1.0....... 5.....5.4...3... 4.....3.1...e... 4.....4.5...4... 7.....5.4....... 8.....7.5...3... 4...3...1...e...';
/** El de «Derrape»: el cencerro del phonk, grave, a saltos y con el segundo grado rebajado, que es lo que lo hace oscuro. */
const DERRAPE = '0..0.3..1...0... ..0...e.0...1... 0..0.3..5...4... 5...4...2...0... 0..0.3..1...0... ..0...e.0...3... 5..5.4..3...1... 1...e...0.......';
const vaca = { bars: 8, scale: 7, exact: true, mood: 'frigio', dry: true };

export const HIPHOP = [
  { id: 'gato', name: 'Gato', style: 'Hip hop jazz', bpm: 90, key: 9, mood: 'nocturno', swing: 0.24, kit: 'soul', fuerza: -11.5, graves: 1, vivo: 11, pegada: [1.9, 1.8], relajo: 9, bombea: 0.3,
    tracks: {
      calma: drums('soul', { bombo: 'X..x......x..... X..x..x...x.....', caja: '....X..o....X... ....X..o.o..X..o', charles: 'x.xox.x.x.xox.x. x.x.x.xox.x.x.xo' }, 2, { late: { caja: 7 } }), seca: loop('jazz-bateria-2', 2.5, { kit: 'soul' }), redoble: drums('soul', { bombo: 'X..x......x.....', caja: '....X.oox.xxx.xx', tomalto: '............xx..', tombajo: '..............xx' }, 1.5, { bars: 1, late: { caja: 7 } }), plato: plato('jazz'),
      dedos: loop('jazz-percusion-1', 1.5), congas: loop('jazz-percusion-2', 1), pandereta: loop('jazz-percusion-4', 1), vinilo: vinilo('jazz-percusion-3'),
      camina: loop('jazz-bajo-1', 3), firme: loop('jazz-bajo-2', 3), lento: loop('jazz-bajo-3', 3), piano: loop('jazz-acordes-1', 5), electrico: loop('jazz-acordes-2', 4.5, { color: 1 }), nube: loop('jazz-acordes-3', 3.5, { color: 1 }),
      tema: tune('vibrafono', GATO, 5.5, { ...libre, center: 74, ring: 0.5, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.12 }, room: 0.3 } }),
      vibrafono: loop('jazz-melodia-4', 4), suave: drums('soul', { bombo: 'X.....x...x.....', aro: '....X.......X..o', charles: 'x.x.x.x.x.x.x.x.' }, 0.5, { late: { aro: 6 }, fx: { room: 0.12 } }), teclas: loop('jazz-melodia-1', 5.5, { sound: 'rhodes', center: 74, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.14 }, room: 0.25 } }),
    },
    form: [
      ['Entrada', 8, 'calma plato dedos@4', {}],
      ['Piano', 8, 'vinilo calma piano lento@4', { lejos: [520, 3600], corte: 1 }],
      ['Estribillo', 8, `vinilo ${con('seca', 'redoble', 8)} plato pandereta firme electrico tema`, { golpe: 0.3 }],
      ['Estrofa', 16, `vinilo ${con('calma', 'redoble')} plato dedos camina piano congas@4 teclas@8`, { calla: [[3, 12, 4], [11, 12, 4]], eco: 1 }],
      ['Pausa', 8, 'vinilo suave lento nube dedos@4 vibrafono@4', { corte: 1 }],
      ['Estribillo', 16, `vinilo ${con('seca', 'redoble')} plato pandereta congas@8 firme@0-8 camina@8 electrico piano@8 tema`, { golpe: 0.4, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'calma plato dedos camina@0-4', {}],
    ], voices: [['yesyes', 1, 7, 8, { gain: 0.9, echo: 0.3 }], ['checkitout', 4, 7, 6, { gain: 0.85, echo: 0.3 }]] },

  { id: 'girasol', name: 'Girasol', style: 'Hip hop soul', bpm: 88, key: 7, mood: 'calido', swing: 0.2, kit: 'soul', fuerza: -11.5, graves: 1, vivo: 11, pegada: [2.3, 2.1], relajo: 9, bombea: 0.3,
    tracks: {
      sala: loop('soul-bateria-1', 1.5), ruptura: loop('soul-bateria-2', 2), medio: loop('soul-bateria-4', 1.5), redoble: drums('soul', { bombo: 'X..x..x...x.....', caja: '....X..o.oxxX.xx', tomalto: '..........x.....', tombajo: '..............x.' }, 1.5, { bars: 1 }), plato: plato('soul'),
      pandereta: loop('soul-percusion-1', 1.5), congas: loop('soul-percusion-2', 1), palmadas: loop('soul-percusion-3', 1), vinilo: vinilo('soul-percusion-4'),
      bajo: loop('soul-bajo-1', 3), saltarin: loop('soul-bajo-2', 3), largo: loop('soul-bajo-3', 2.5), piano: loop('soul-acordes-1', 5, { color: 2 }), organo: loop('soul-acordes-2', 3.5, { color: 2 }), cuerdas: loop('soul-acordes-3', 3.5), muestra: loop('soul-acordes-4', 5),
      canto: tune('coroviejo', '4-4.3-4-----3-2- 3-3.2-3---...... ..1-2-3-4---3-1- 2-----1-3---.... 4-4.3-4-----5-6- 7---6-5-3---.... 4---3-1-..1-3-4- 2-------........', 6, { bars: 8, center: 69, gate: 0.92, fx: { high: 5600, wobble: 6, room: 0.3 } }),
      metales: loop('soul-melodia-2', 4), flauta: loop('soul-melodia-4', 5.5), coro: loop('soul-voz-1', 2, { color: 2 }),
    },
    form: [
      ['Entrada', 8, 'sala plato pandereta@4', {}],
      ['Muestra', 8, 'vinilo medio muestra cuerdas canto', { lejos: [520, 3600], abre: [900, 5000], corte: 1 }],
      ['Estrofa', 16, `vinilo ${con('sala', 'redoble')} plato pandereta bajo piano congas@4 flauta@8`, { golpe: 0.3, calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 8, `vinilo ${con('ruptura', 'redoble', 8)} plato palmadas bajo organo cuerdas canto`, { golpe: 0.4, eco: 1 }],
      ['Pausa', 8, 'vinilo medio muestra largo organo flauta@4', { corte: 1 }],
      ['Estribillo', 16, `vinilo ${con('ruptura', 'redoble')} plato palmadas congas@8 saltarin organo piano cuerdas@8 canto metales@8 coro@8`, { golpe: 0.5, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'sala plato pandereta congas bajo@0-4', {}],
    ], voices: [['funky', 1, 7, 8, { gain: 0.85, echo: 0.3 }], ['yeah', 4, 7, 8, { gain: 0.8, echo: 0.3 }]] },

  { id: 'mango', name: 'Mango', style: 'Hip hop reggae', bpm: 92, key: 9, mood: 'raiz', swing: 0.16, kit: 'calle', fuerza: -11.5, graves: 2, sala: 0.18, vivo: 9, pegada: [1.1, 1.8], relajo: 7, bombea: 0.3,
    tracks: {
      ritmo: drums('calle', { bombo: 'X..x.....xx..... X..x..x..xx.....', caja: '....X..o....X... ....X..o.o..X..o', charles: 'x.xox.x.x.xox.x. x.x.x.xox.x.x.x.' }, 1.5, { late: { caja: 8 } }), gota: drums('raiz', { bombo: '....X.......X...', aro: '....X.......X... ....X.......X.o.', charles: 'x.xox.x.x.xox.x. x.x.x.xox.x.x.x.' }, 1, { fx: { room: 0.15 } }),
      pesado: drums('calle', { bombo: 'X.x....x..x..... X.x....x..x..x..', caja: '....X.......X..o ....X..o.o..X...', charles: 'x.xox.x.x.xox.x.', abierto: '................ ..............x.' }, 1.5, { late: { caja: 8 } }), toms: drums('raiz', { bombo: 'X..x............', caja: '....X.........x.', tomalto: '........xx.xx...', tombajo: '.............x.x' }, 0.5, { bars: 1, fx: { room: 0.25, echo: { steps: 3, feedback: 0.3, mix: 0.18 } } }), plato: plato('raiz'),
      aro: drums('raiz', { aro: '............X... ................ ....X.......X..x ................' }, -4, { bars: 4, dry: true, fx: { low: 300, echo: LEJOS, room: 0.35 } }), tambores: loop('reggae-percusion-1', 1), sacudidor: loop('reggae-percusion-2', 0.5), vinilo: vinilo('hiphop-percusion-4'),
      bajo: bass('bajo', '1--1..3-5-..5-3- 1--1..3-5-...... 1--1..3-5-..5-3- 1--1..1-3-5-8-5-', 3.5, { fx: { high: 800 } }), hondo: bass('sub', '1--1..3-5-..5-3- 1--1..3-5-...... 1--1..3-5-..5-3- 1--1..1-3-5-8-5-', -1.5),
      rasgueo: chords('guitarra', '..X...x...X...x. ..X...x...X..xx.', 5, { voices: 3, center: 67, gate: 0.42, strum: 0.005, fx: { low: 320, high: 4200, room: 0.14 } }), burbuja: chords('organo', '.oxo.oxo.oxo.oxo', 3, { voices: 3, center: 62, gate: 0.6, fx: { low: 180, high: 3000 } }), viejo: chords('pianoviejo', '..x...x...x...x.', 4, { center: 62, gate: 0.5, fx: { low: 200, high: 4200, room: 0.15 } }),
      golpes: chords('guitarra', '..X............. ................ ..........X..... ................', 6, { voices: 3, center: 67, gate: 0.42, strum: 0.005, fx: { low: 320, echo: LEJOS, room: 0.3 } }),
      tema: tune('saxo', MANGO, 6, { ...libre, harmony: [-2], center: 64, gate: 0.85, fx: { high: 6000, room: 0.28, echo: { steps: 3, feedback: 0.3, mix: 0.12 } } }), teclas: tune('rhodes', '..0-2-4---2-0-.. ..1-3-e---1-.... ..0-2-5---4-2-.. ..3-1-e-1-3-....', 5.5, { scale: 7, exact: true, center: 74, fx: { echo: { steps: 3, feedback: 0.35, mix: 0.22 }, room: 0.2 } }),
      flauta: tune('flauta', '....0-2-4------- 3---1---e------- ....0---2---3--- 1---------------', 4.5, { scale: 7, exact: true, center: 76, fx: { high: 5200, echo: LEJOS, room: 0.45 } }), responde: tune('flauta', '............4-5- 7-------6---4--- ............2-4- 5-------4---3--- ............4-5- 7---8---6---4--- 5-------4-2----- 3---------------', 4, { ...libre, center: 76, fx: { high: 6000, echo: ECHO, room: 0.4 } }), coro: loop('reggae-voz-1', 3.5),
    },
    form: [
      ['Entrada', 8, 'ritmo plato tambores@4', {}],
      ['Bajo', 8, 'vinilo ritmo sacudidor aro bajo hondo rasgueo@4', { lejos: [520, 3600], corte: 1 }],
      ['Estrofa', 16, `vinilo ${con('ritmo', 'toms')} plato sacudidor bajo hondo rasgueo burbuja@4 viejo@8 teclas@8`, { golpe: 0.3, calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 8, `vinilo ${con('pesado', 'toms', 8)} plato sacudidor bajo hondo rasgueo burbuja tema`, { golpe: 0.4, eco: 1 }],
      ['Dub', 8, 'vinilo gota tambores@4 aro bajo hondo golpes flauta', { eco: 2, corte: 1 }],
      ['Estribillo', 16, `vinilo ${con('pesado', 'toms')} plato sacudidor tambores@8 bajo hondo rasgueo burbuja viejo@8 tema responde@8 coro@8`, { golpe: 0.5, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'ritmo plato tambores sacudidor bajo@0-4 hondo@0-4', {}],
    ], voices: [['easynow', 1, 7, 8, { gain: 0.95, echo: 0.6 }], ['sirenadub', 4, 0, 0, { gain: 0.5 }], ['rewind', 4, 3, 8, { gain: 0.9, echo: 0.8 }], ['pullup', 4, 7, 4, { gain: 0.95, echo: 0.6 }]] },

  { id: 'bulevar', name: 'Bulevar', style: 'Hip hop Costa Oeste', bpm: 96, key: 2, mood: 'fiesta', swing: 0.14, kit: 'costa', fuerza: -11.5, graves: 1.5, vivo: 8, pegada: [1.1, 1.9], relajo: 5, bombea: 0.3,
    tracks: {
      rueda: loop('costa-bateria-1', 2), brilla: loop('costa-bateria-2', 2), fiesta: loop('costa-bateria-3', 2), redoble: drums('costa', { bombo: 'X..x..x...x.....', caja: '....X.....xxX.xx', palmas: '....X.......X...' }, 2, { bars: 1 }), plato: plato('costa'), caja: drums('calle', { caja: '....X.......X...' }, 0),
      pandereta: loop('costa-percusion-1', 1), congas: loop('costa-percusion-2', 1), cabasa: loop('costa-percusion-3', 1), triangulo: loop('costa-percusion-4', 1),
      resbala: loop('costa-bajo-1', 2.5), lento: loop('costa-bajo-4', 2.5), sube: bass('bajogordo', '1-.1..5//8--7-5- 1-.1..5//8---7a- 1-.1..5//8--7-5- 1-.1..5-3-1---a-', 2.5, { mood: 'cielo' }),
      clavi: loop('costa-acordes-1', 4), guitarra: loop('costa-acordes-2', 4.5), nube: loop('costa-acordes-3', 4), electrico: loop('costa-acordes-4', 4.5, { center: 67 }), cielo: chords('colchon', 'x---------------', 4.5, { mood: 'cielo', color: 1, fx: { chorus: true, high: 4200, room: 0.3 } }), teclas: chords('rhodes', 'x-----x---x-.... x-----x-..x---x-', 4.5, { mood: 'cielo', color: 1, fx: { chorus: true, room: 0.2 } }),
      gusano: tune('gusano', '8-----7-8---A--- 9---8-7-5---7--- 8---------7-6-5- 6---7---5------- 8-----7-8---A--- 9---8-7-9---B--- A-------9-8-7-5- 5-----------....', 6, { mood: 'cielo', bars: 8, center: 67, fx: { echo: { steps: 3, feedback: 0.25, mix: 0.16 }, room: 0.22 } }),
      pianito: loop('costa-melodia-2', 5, { mood: 'cielo' }), solo: loop('costa-melodia-4', 6, { sound: 'rhodes', center: 74, fx: { chorus: true, echo: { steps: 3, feedback: 0.25, mix: 0.16 }, room: 0.25 } }), maquina: loop('costa-voz-2', 2.5, { mood: 'cielo', color: 1, center: 62 }),
    },
    form: [
      ['Entrada', 8, 'rueda caja plato pandereta@4', {}],
      ['Bajo', 8, 'rueda caja triangulo resbala clavi@4', { lejos: [520, 3600], corte: 1 }],
      ['Estrofa', 16, `${con('rueda', 'redoble')} caja plato pandereta resbala clavi guitarra@4 nube@8 congas@8`, { golpe: 0.3, calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 8, `${con('brilla', 'redoble', 8)} caja plato cabasa sube cielo teclas gusano`, { golpe: 0.4, eco: 1 }],
      ['Pausa', 8, 'rueda triangulo caja lento nube electrico solo', { corte: 1 }],
      ['Estribillo', 16, `${con('fiesta', 'redoble')} caja plato cabasa congas@8 sube cielo teclas gusano pianito@8 maquina@8`, { golpe: 0.5, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'rueda caja plato pandereta congas resbala@0-4', {}],
    ], voices: [['letsride', 1, 6, 8, { gain: 0.9, echo: 0.3 }]] },

  { id: 'abanico', name: 'Abanico', style: 'Hip hop flamenco', bpm: 100, key: 9, mood: 'andaluz', swing: 0.14, kit: 'calle', fuerza: -11.5, graves: 1.5, vivo: 9, pegada: [1.2, 1.8], relajo: 7, bombea: 0.3,
    tracks: {
      calle: drums('calle', { bombo: 'X..x......x..x.. X..x..x...x.....', caja: '....X.......X... ....X.......X..o', charles: 'x.x.x.xox.x.x.x. x.x.x.xox.x.x.xo' }, 1.5, { late: { caja: 6 } }), pesado: drums('calle', { bombo: 'X.x....x..x..... X.x....x..x..x..', caja: '....X..o....X..o ....X..o.o..X...', charles: 'x.xox.xox.xox.xo', abierto: '................ ..............x.' }, 1.5, { late: { caja: 6 } }),
      redoble: drums('flamenco', { bombo: 'X..x..x.........', caja: '....X...x.xxxxXX', tacon: '........x.x.xxxx', palmas: '....X.......X.X.' }, 1, { bars: 1, fx: { room: 0.12 } }), zapateado: loop('flamenco-bateria-4', 1.5), plato: plato('calle'),
      cajon: perc({ cajon: 'x..o..x...x..o.. x..o..x...x.x...', cajonagudo: '....o..x..o.x.oo ....o..x..o.x.xo' }, -0.5, { fx: { room: 0.12 } }), palmas: loop('flamenco-percusion-1', 1), castanuelas: loop('flamenco-percusion-2', 0), contra: loop('flamenco-percusion-3', 1), vinilo: vinilo('hiphop-percusion-4'),
      bajo: bass('contrabajo', '1--1..1---5-..a- 1--1..1---3-..a-', 3), hondo: bass('sub', '1--1..1---5-..a- 1--1..1---3-..a-', -2), rasgueo: loop('flamenco-acordes-1', 5), arpegio: loop('flamenco-acordes-2', 5.5), rumba: loop('flamenco-acordes-3', 5), cuerdas: loop('flamenco-acordes-4', 3, { center: 54 }),
      falseta: loop('flamenco-melodia-1', 5.5), tema: tune('flauta', ABANICO, 3.5, { ...libre, center: 76, fx: { high: 4600, echo: { steps: 3, feedback: 0.25, mix: 0.12 }, room: 0.32 } }), cuerda: tune('espanola', ABANICO, 7, { ...libre, center: 62, ring: 0.3, fx: { room: 0.25 } }), picado: loop('flamenco-melodia-3', 6.5, { harmony: [2] }),
    },
    form: [
      ['Entrada', 8, 'calle plato palmas@4', {}],
      ['Guitarra', 8, 'vinilo calle cajon arpegio palmas@4 falseta@4', { lejos: [520, 3600], corte: 1 }],
      ['Estrofa', 16, `vinilo ${con('calle', 'redoble')} plato palmas bajo hondo rasgueo cajon@4 falseta@8`, { golpe: 0.3, calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 8, `vinilo ${con('pesado', 'redoble', 8)} plato contra bajo hondo cuerdas rumba tema cuerda`, { golpe: 0.4, eco: 1 }],
      ['Tablao', 8, 'zapateado contra@4 cajon arpegio@4', { corte: 1 }],
      ['Estribillo', 16, `vinilo ${con('pesado', 'redoble')} plato palmas contra@8 castanuelas@8 bajo hondo cuerdas rumba tema@0-8 cuerda@0-8 picado@8`, { golpe: 0.5, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'calle plato palmas bajo@0-4 hondo@0-4', {}],
    ], voices: [['vamosalla', 1, 7, 6, { gain: 0.85, echo: 0.3 }], ['ole', 4, 7, 4, { gain: 0.95, echo: 0.3 }]] },

  { id: 'lluvia', name: 'Lluvia', style: 'Hip hop lo-fi', bpm: 86, key: 2, mood: 'suave', swing: 0.22, kit: 'polvo', fuerza: -12, graves: 1, sala: 0.2, vivo: 13, pegada: [1.6, 1.7], relajo: 14, bombea: 0.32,
    tracks: {
      suelta: loop('lofi-bateria-1', 1), suave: drums('polvo', { bombo: 'X.....x...x.....', aro: '....X.......X..o', charles: 'o.x.o.x.o.x.o.x.' }, 0, { late: { aro: 10 }, fx: { room: 0.15 } }), rota: loop('lofi-bateria-4', 1), redoble: drums('polvo', { bombo: 'X..x......x.....', caja: '....X..o.ox.X.ox', charles: 'x.x.x.x.........', abierto: '..............x.' }, 1, { bars: 1, late: { caja: 12 } }), sacudidor: loop('lofi-percusion-1', 1.5), dedos: loop('lofi-percusion-2', 1), vinilo: vinilo('lofi-percusion-4'),
      redondo: loop('lofi-bajo-1', 3), saltarin: loop('lofi-bajo-2', 2.5), electrico: loop('lofi-acordes-1', 5, { color: 1, center: 61 }), viejo: loop('lofi-acordes-2', 5, { center: 61 }), nube: loop('lofi-acordes-4', 3, { color: 1, center: 61 }),
      tema: tune('pianoviejo', LLUVIA, 6, { ...libre, center: 66, ring: 0.4, fx: { crush: { rate: 24000, bits: 12 }, high: 5200, wobble: 7, room: 0.3 } }), brillo: tune('vibrafono', LLUVIA, 3, { ...libre, center: 78, ring: 0.5, fx: { wobble: 5, room: 0.4 } }),
      flauta: tune('flauta', '5-------4-3----- 6-------4------- 4-----5-6---5--- 4---2---........', 4.5, { scale: 7, exact: true, fx: { high: 6000, room: 0.5 } }), contesta: tune('flauta', '............4-5- ..........9-7-6- ............8-6- ....5-4-2------- ............4-5- ..........9-7-6- ............4-5- 7---------------', 4.5, { ...libre, fx: { high: 6000, room: 0.5 } }),
      kalimba: tune('kalimba', '1.3.5.3.7.5.3.5. 1.4.6.4.8.6.4.6. 2.4.6.4.8.6.4.6. 2.4.5.4.7.5.4.2.', 4, { scale: 7, exact: true, center: 66, ring: 0.4, fx: { wobble: 6, room: 0.35 } }),
      ah: loop('lofi-voz-1', 3, { center: 61 }), tarareo: tune('corou', '........5-4-3--- ........4-3-1--- ........4-5-4--- 5-----4-2-------', 4, { scale: 7, exact: true, center: 66, fx: { wobble: 5, room: 0.5 } }),
    },
    form: [
      ['Entrada', 8, 'vinilo suelta dedos@4', {}],
      ['Ventana', 8, 'vinilo suelta electrico kalimba@4 redondo@4', { lejos: [520, 3600], corte: 1 }],
      ['Estrofa', 16, `vinilo ${con('suelta', 'redoble')} sacudidor redondo electrico dedos@4 flauta@8 nube@8`, { calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 8, `vinilo ${con('rota', 'redoble', 8)} sacudidor dedos saltarin viejo nube tema`, { golpe: 0.25, eco: 1 }],
      ['Pausa', 8, 'vinilo suave dedos@4 redondo electrico kalimba tarareo@4', { corte: 1 }],
      ['Estribillo', 16, `vinilo ${con('rota', 'redoble')} sacudidor dedos saltarin viejo nube tema brillo@8 contesta@8 ah@8`, { golpe: 0.3, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 8, 'vinilo suelta sacudidor redondo@0-4', {}],
    ], fondo: [['lluvia', 0, 1, 0.5], ['lluvia', 4, 4, 0.45], ['lluvia', 6, 6, 0.45]] },

  { id: 'casete', name: 'Casete', style: 'Hip hop vieja escuela', bpm: 112, key: 8, mood: 'futuro', swing: 0, kit: 'ocho', fuerza: -11, graves: 1.5, vivo: 4, pegada: [1.2, 2.2], bombea: 0.35,
    tracks: {
      robot: loop('electro-bateria-1', 2.5), calle: loop('electro-bateria-2', 2.5), toms: loop('electro-bateria-3', 2.5), molinillo: loop('electro-bateria-4', 2.5), redoble: drums('ocho', { bombo: 'x.....x.x...x...', palmas: '....x.......x.xx', caja: '....x...x.x.xxxx', tomalto: '........xx......', tombajo: '..........xx....' }, 2.5, { bars: 1 }), plato: plato('ocho'),
      cencerro: loop('electro-percusion-1', -2), rayado: loop('electro-percusion-2', 3), palmas: loop('electro-percusion-3', 1), cabasa: loop('electro-percusion-4', 1),
      octavas: loop('electro-bajo-1', 2), ocho: loop('electro-bajo-2', 2), gordo: loop('electro-bajo-3', 2), cuerdas: loop('electro-acordes-1', 4), rafaga: loop('electro-acordes-2', 4.5), arpegio: loop('electro-acordes-4', 4, { center: 67 }),
      orquesta: loop('electro-melodia-1', 5), cencerros: loop('electro-melodia-2', 4), juego: loop('electro-melodia-4', 4.5), voz: loop('electro-voz-1', 4), coro: loop('electro-voz-2', 3),
      tema: tune('solista', CASETE, 5.5, { bars: 8, center: 58, gate: 0.9, fx: { chorus: true, echo: ECHO, room: 0.15 } }), doble: tune('pluck', CASETE, 2.5, { bars: 8, center: 70, gate: 0.7, fx: { high: 6000, echo: ECHO, room: 0.2 } }),
    },
    form: [
      ['Entrada', 8, 'robot plato palmas@4', {}],
      ['Robots', 8, 'toms ocho voz rafaga@4', { corte: 1 }],
      ['Estrofa', 16, `${con('calle', 'redoble')} plato cabasa octavas cuerdas palmas@4 juego@8`, { golpe: 0.4, calla: [[3, 12, 4], [11, 12, 4]] }],
      ['Estribillo', 16, `${con('robot', 'redoble')} plato palmas gordo cuerdas rafaga tema orquesta@8`, { golpe: 0.5, eco: 1 }],
      ['Baile', 8, 'molinillo palmas rayado@0-4 cencerro@4 cencerros@4 ocho@4', { corte: 1 }],
      ['Estribillo', 16, `${con('calle', 'redoble')} plato palmas cencerro@8 octavas cuerdas rafaga arpegio tema doble@8 coro@8 orquesta@8`, { golpe: 0.6, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 16, 'robot plato palmas@0-12 ocho@0-8 arpegio@0-4 cabasa@4-12', { golpe: 0.3 }],
    ], voices: [['rockit', 1, 7, 6, { gain: 0.9, echo: 0.3 }], ['breakit', 3, 15, 8, { gain: 0.9, echo: 0.3 }], ['fresco', 4, 3, 4, { gain: 0.9 }], ['rockit', 4, 7, 6, { gain: 0.9, echo: 0.3 }]] },

  { id: 'hielo', name: 'Hielo', style: 'Trap melódico', bpm: 144, key: 4, mood: 'viaje', swing: 0, kit: 'trap', fuerza: -11, sala: 0.22, vivo: 5, pegada: [1.1, 2.2], bombea: 0.35,
    tracks: {
      flota: loop('trap-bateria-1', 2), rapida: loop('trap-bateria-2', 2), tresillos: loop('trap-bateria-3', 2), vacia: loop('trap-bateria-4', 0), redoble: drums('trap', { bombo: 'X.....x...x.....', palmas: '........X.......', caja: '........x...xxXX', charles: 'x.x.x.R.x.x.r.t.' }, 2, { bars: 1 }), dedos: loop('trap-percusion-1', 1), tictac: loop('trap-percusion-2', 1), gran: loop('trap-percusion-4', 1),
      largo: loop('trap-bajo-1', 4), rebote: loop('trap-bajo-2', 5), resbala: loop('trap-bajo-3', 5), arpa: loop('trap-acordes-1', 5, { center: 63 }), nube: loop('trap-acordes-2', 4, { color: 0 }), nylon: chords('nylon', '1..2..3.4..3..2.', 5, { pedal: true, center: 62, fx: { low: 120, room: 0.35 } }), coro: loop('trap-voz-1', 3, { center: 57 }),
      tema: tune('vibrafono', HIELO, 6, { ...libre, center: 76, ring: 0.6, fx: { echo: ECHO, room: 0.4 } }), piano: tune('piano', HIELO, 4, { ...libre, center: 76, ring: 0.4, fx: { high: 5200, room: 0.35 } }),
      trozos: loop('trap-voz-2', 4), flauta: loop('trap-melodia-2', 5), ancho: chords('super', 'x---------------', 2.5, { fx: { high: 3800, chorus: true, room: 0.4 } }),
    },
    form: [
      ['Entrada', 16, 'flota dedos@8 gran@8', { golpe: 0.4 }],
      ['Arpa', 8, 'arpa nube vacia@4', { riser: 3, corte: 2 }],
      ['Estrofa', 16, `${con('flota', 'redoble')} tictac largo arpa nylon@4 flauta@8`, { golpe: 0.6, calla: [[11, 12, 4]], corte: 2 }],
      ['Estribillo', 16, `${con('rapida', 'redoble')} dedos gran resbala nube nylon tema piano@8 trozos@8`, { golpe: 0.8, calla: [[11, 12, 4]], eco: 2 }],
      ['Pausa', 8, 'nylon nube coro tema', { golpe: 0.4, abre: [1400, 9000], riser: 4, corte: 2 }],
      ['Estribillo', 16, 'tresillos@0-7 redoble@7-8 rapida@8-15 redoble@15 tictac gran rebote nylon ancho tema piano@8 trozos@8 coro', { golpe: 0.9, calla: [[11, 12, 4]], eco: 2 }],
      ['Final', 16, 'flota dedos tictac@0-8 largo@0-8 arpa@0-4', { golpe: 0.4 }],
    ], voices: [['ey', 1, 7, 4, { gain: 0.9, echo: 0.5 }], ['letsgo', 4, 7, 2, { gain: 0.95, echo: 0.4 }]] },

  { id: 'ajedrez', name: 'Ajedrez', style: 'Drill', bpm: 142, key: 11, mood: 'peligro', swing: 0, kit: 'drill', fuerza: -11, sala: 0.2, vivo: 8, pegada: [0.6, 1.8], bombea: 0.3, cinta: 1.3,
    tracks: {
      ritmo: drums('drill', { bombo: 'X.....x...x..... X..x......x.....', caja: '........X....... ............X...', charles: 'x..x..x.t..x..x. x..x..x.x..R..r.', abierto: '................ ......x.........' }, 2.5), chasquido: drums('calle', { caja: '........X....... ............X..o' }, 2.5, { fx: { room: 0.1 } }), acecho: loop('drill-bateria-4', 1), redoble: drums('drill', { bombo: 'X..x......x.....', caja: '........X..x.xXX', charles: 'x..x..x.R..x....', tomalto: '..........xx....' }, 2, { bars: 1 }),
      madera: loop('drill-percusion-1', 1), sacudidor: loop('drill-percusion-2', 1), reloj: loop('drill-percusion-3', 2), gran: loop('drill-percusion-4', 1),
      desliza: bass('bajolargo', '1--1------5/8//- 8--5/1---3--/1-- 1--1------5/8//- 5--/8---3--/1---', 6.5, { fx: { drive: 2.2, high: 3400 } }), hondo: loop('drill-bajo-4', 4),
      piano: loop('drill-acordes-1', 5), violines: loop('drill-acordes-2', 3.5, { center: 60 }), nube: loop('drill-acordes-3', 3.5, { center: 57 }), arpa: loop('drill-acordes-4', 4.5),
      tema: tune('piano', AJEDREZ, 6.5, { ...libre, center: 66, ring: 0.5, fx: { high: 5600, room: 0.45 } }), cuerda: tune('cuerdas', '4-------5------- 4-------2------- 5-------8------- 7-------6------- 4-------5------- 7-------4------- 8-------5------- 4-------6-------', 2.5, { ...libre, center: 74, fx: { high: 4600, room: 0.45 } }), jo: loop('drill-voz-3', 3),
    },
    form: [
      ['Entrada', 16, 'ritmo chasquido sacudidor@8 madera@8', { golpe: 0.4 }],
      ['Piano', 8, 'piano reloj nube@4', { riser: 3, corte: 2 }],
      ['Estrofa', 16, `${con('ritmo', 'redoble')} chasquido gran sacudidor desliza piano jo@8`, { golpe: 0.6, calla: [[11, 12, 4]], corte: 2 }],
      ['Estribillo', 16, `${con('ritmo', 'redoble')} chasquido gran madera sacudidor desliza violines tema jo@0-8 cuerda@8`, { golpe: 0.8, calla: [[11, 12, 4]], eco: 2 }],
      ['Pausa', 8, 'acecho@4 reloj arpa nube hondo@4', { golpe: 0.4, riser: 3, corte: 2 }],
      ['Estribillo', 16, `${con('ritmo', 'redoble')} chasquido gran madera sacudidor desliza violines tema piano@8 cuerda@8 jo`, { golpe: 0.9, calla: [[11, 12, 4]], eco: 2 }],
      ['Final', 16, 'ritmo chasquido sacudidor madera@0-8 desliza@0-8', { golpe: 0.4 }],
    ], voices: [['ho', 1, 7, 2, { gain: 0.9, echo: 0.5 }], ['ey', 4, 7, 2, { gain: 0.9, echo: 0.5 }]] },

  { id: 'derrape', name: 'Derrape', style: 'Phonk', bpm: 130, key: 2, mood: 'hipnotico', swing: 0, kit: 'phonk', fuerza: -10.8, bombea: 0.4, sala: 0.14, vivo: 6, pegada: [1.3, 2.1], cinta: 1.9,
    tracks: {
      cinta: loop('phonk-bateria-1', 1.5), rueda: drums('phonk', { bombo: 'X..x..x...x..x.. X..x..x...x.x.x.', caja: '........X.......', palmas: '........X....... ........X......x', charles: 'x.x.r.x.x.t.x.R. x.xxx.t.x.x.r.t.', abierto: '..............x. ......x.........' }, 2, { fx: { drive: 5, crush: { rate: 22000, bits: 12 } } }), redoble: drums('phonk', { bombo: 'X..x......x.....', caja: '........X.x.xXXX', palmas: '........X.......', charles: 'x.x.x.R.x.x.r.t.' }, 1.5, { bars: 1 }),
      ruido: vinilo('phonk-percusion-1'), pandereta: loop('phonk-percusion-2', 1), cencerro: loop('phonk-percusion-3', 0), sacudidor: loop('phonk-percusion-4', 1), roto: loop('phonk-bajo-1', 3.5), contra: loop('phonk-bajo-2', 4.5), galope: loop('phonk-bajo-4', 4.5), niebla: loop('phonk-acordes-3', 3),
      tema: tune('cencerrazo', DERRAPE, 3.5, { ...vaca, center: 62, fx: { drive: 4, high: 4600, room: 0.2 } }), alto: tune('cencerrazo', DERRAPE, -2, { ...vaca, center: 74, fx: { drive: 3, high: 5200, room: 0.3 } }), lejano: tune('cencerrazo', DERRAPE, 1, { ...vaca, center: 62, fx: { high: 3600, echo: ECHO, room: 0.4 } }), grito: loop('phonk-voz-1', 6), tiembla: loop('phonk-voz-3', 5),
    },
    form: [
      ['Entrada', 16, 'ruido cinta sacudidor@8 cencerro@8', { golpe: 0.4 }],
      ['Niebla', 8, 'ruido niebla lejano grito', { riser: 3, corte: 2 }],
      ['Estrofa', 16, `ruido ${con('cinta', 'redoble')} pandereta roto lejano niebla@8`, { golpe: 0.6, calla: [[11, 12, 4]], corte: 2 }],
      ['Drop', 16, `ruido ${con('rueda', 'redoble')} sacudidor contra tema grito`, { golpe: 1, calla: [[11, 12, 4]], eco: 1 }],
      ['Pausa', 8, 'ruido niebla lejano roto@4', { golpe: 0.5, riser: 4, redoble: 2, corte: 2 }],
      ['Drop', 16, `ruido ${con('rueda', 'redoble')} pandereta sacudidor contra@0-8 galope@8 tema tiembla@0-8 grito@8 alto@8`, { golpe: 1, calla: [[11, 12, 4]], eco: 1 }],
      ['Final', 16, 'ruido cinta sacudidor cencerro@0-8 roto@0-8', { golpe: 0.5 }],
    ], voices: [['midnight', 1, 2, 0, { gain: 0.9, echo: 0.3 }], ['motor', 1, 6, 8, { gain: 0.9 }], ['motor', 4, 6, 0, { gain: 0.9 }]] },
].map((song) => ({ family: 'hiphop', ...song }));
