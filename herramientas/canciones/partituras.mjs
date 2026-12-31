// Las doce canciones de serie. Cada una: tempo, tono, aire, pistas (partituras de 16 casillas por compás) y forma.
// Las partituras se leen como en Compás. En la forma: [parte, compases, «pistas», { lo que pasa }].
const D = 'bateria', P = 'percusion', B = 'bajo', A = 'acordes', M = 'melodia', V = 'voz';
const drums = (kit, parts, gain = 0, more = {}) => ({ row: D, kind: 'drums', kit, parts, gain, ...more });
const perc = (parts, gain = 0, more = {}) => ({ row: P, kind: 'drums', kit: 'percu', parts, gain, ...more });
const bass = (sound, line, gain = 0, more = {}) => ({ row: B, kind: 'bass', sound, line, gain, ...more });
const chords = (sound, line, gain = 0, more = {}) => ({ row: A, kind: 'chords', sound, line, gain, color: 0, voices: 4, center: 62, ...more });
const tune = (sound, line, gain = 0, more = {}) => ({ row: M, kind: 'melody', sound, line, gain, center: 72, ...more });
const ECHO = { steps: 3, feedback: 0.42, mix: 0.32 };
const negras = 'X...X...X...X...';

export const SONGS = [
  { id: 'neon', name: 'Neón', style: 'House', bpm: 126, key: 9, mood: 'melancolico', swing: 0, bombea: 0.66,
    tracks: {
      bombo: drums('club', { bombo: negras }, 1), palmas: drums('club', { palmas: '....X.......X...', caja: '....o.......o...' }, -2.5, { fx: { low: 220, room: 0.15 } }),
      platos: drums('club', { abierto: '..x...x...x...x.', charles: 'o..oo..oo..oo..o' }, -7.5), rodar: perc({ shaker: 'xoxoxoxoxoxoxoxo', pandereta: '....x.......x...' }, 1), toms: drums('club', { tomalto: '......x..x......', tombajo: '..........x..x..' }, -9, { fx: { room: 0.3 } }),
      bajo: bass('bajosinte', '..1-..1-..1-..1- ..1-..1-..5-..7-', -1), grave: bass('reese', '1-.11-.11-.11-.1 1-.11-.11-.15-7-', 0, { gate: 0.86 }),
      punteo: tune('punta', '0.3.5.3.7.5.3.5. 0.3.5.3.8.7.5.3.', 3, { fx: { echo: ECHO, room: 0.2 } }), nube: chords('colchon', 'x---------------', 2, { color: 1, center: 60, fx: { chorus: true, room: 0.4 } }),
      sierras: chords('super', 'X--X--X-..X-X-X- X--X--X-..X-X---', 8, { voices: 5, center: 67, gate: 0.82, fx: { room: 0.25 } }), canto: tune('super', '7--7--5-7---8-7- 5--5--4-5------- 7--7--5-7---8-A- 8--7--5-7-------', 6.5, { center: 78, fx: { high: 9000, echo: ECHO, room: 0.3 } }),
      piano: chords('piano', '1...2...3...2... 1...3...4...3...', 4, { pedal: true, center: 62, fx: { low: 140, room: 0.45 } }), voz: { row: V, kind: 'melody', sound: 'coroa', center: 70, gate: 0.8, line: '5.5..7.5..4.3... 5.5..7.8..7.5...', gain: -2, fx: { echo: ECHO, room: 0.3 } },
    },
    form: [
      ['Entrada', 16, 'bombo platos@4 rodar@8 palmas@8 toms@8', { golpe: 0.6, corte: 1 }],
      ['Ritmo', 16, 'bombo palmas platos rodar bajo punteo@8', { golpe: 0.6, corte: 1 }],
      ['Subida', 8, 'nube punteo voz@4', { abre: [500, 14000], riser: 6, redoble: 4, sube: [30, 260], corte: 1 }],
      ['Drop', 16, 'bombo palmas platos rodar grave sierras canto@8', { golpe: true, cae: true }],
      ['Pausa', 12, 'nube piano voz@4 punteo@8', { golpe: 0.5 }],
      ['Subida', 4, 'nube piano voz punteo', { punto: false, abre: [2000, 16000], riser: 4, redoble: 4, sube: [30, 320], corte: 1 }],
      ['Drop', 16, 'bombo palmas platos rodar toms grave sierras canto voz@8', { golpe: true, cae: true }],
      ['Final', 16, 'bombo platos@0-12 rodar@0-8 palmas@0-8 bajo@0-8', { golpe: 0.6 }],
    ], voices: [['handsup', 2, 6, 0, { gain: 0.8, echo: 0.6 }], ['letsgo', 5, 3, 0, { gain: 0.9, echo: 0.7 }]] },

  { id: 'satelite', name: 'Satélite', style: 'House', bpm: 124, key: 4, mood: 'himno', swing: 0.04, bombea: 0.6, sala: 0.24,
    tracks: {
      bombo: drums('club', { bombo: negras }, 1), palmas: drums('club', { palmas: '....x.......x...' }, -4, { fx: { low: 300, room: 0.35 } }), platos: drums('club', { abierto: '..x...x...x...x.', charles: 'xoxoxoxoxoxoxoxo' }, -8.5), campanilla: drums('club', { ride: 'x...x...x...x...', charles: '..x...x...x...x.' }, -10),
      rodar: perc({ shaker: 'xooxxooxxooxxoox', cabasa: '..x...x...x...x.' }, 0), madera: perc({ cajachina: '..x..x....x.....', conga: '......x..x....x.' }, -1, { fx: { room: 0.35 } }),
      bajo: bass('bajosinte', '.11..11..11..11. .11..11..11..57.', 0, { gate: 0.7 }), grave: bass('sub', '1-----1---1-----', -2),
      arpegio: tune('punta', '0.3.5.7.8.7.5.3. 0.3.5.7.A.8.7.5.', 3.5, { fx: { echo: { steps: 3, feedback: 0.5, mix: 0.4 }, room: 0.3 } }), campanas: tune('campana', '7-----5---4----- 5-----4---3----- 7-----8---7----- 5-----------....', 4, { center: 79, fx: { echo: { steps: 6, feedback: 0.45, mix: 0.35 }, room: 0.4 } }),
      nube: chords('colchon', 'x---------------', 3, { color: 1, center: 62, fx: { chorus: true, room: 0.5 } }), cuerdas: chords('cuerdas', 'x---------------', 3.5, { color: 0, center: 66, fx: { room: 0.4 } }), rafaga: chords('super', 'X--X--X-..X--X-- X--X--X-..X-X-X-', 6, { color: 1, voices: 4, center: 66, gate: 0.7, fx: { low: 180, echo: ECHO, room: 0.25 } }),
      canto: tune('punta', '5.5.7.5.8..7..5. 7.7.5.4.5..4..3. 5.5.7.5.8..7..5. A.8.7.8.7..5....', 7.5, { center: 78, harmony: [-5], fx: { echo: ECHO, room: 0.35 } }), coro: { row: V, kind: 'chords', sound: 'coroo', color: 0, voices: 3, center: 66, line: 'x---------------', gain: 0, fx: { room: 0.5 } },
    },
    form: [
      ['Entrada', 16, 'bombo rodar@4 platos@8 madera@8', { golpe: 0.5 }],
      ['Ritmo', 16, 'bombo palmas platos rodar madera bajo arpegio', { golpe: 0.6, abre: [420, 9000], corte: 1 }],
      ['Pausa', 12, 'nube cuerdas@4 campanas arpegio@8', { golpe: 0.6 }],
      ['Subida', 4, 'nube cuerdas campanas arpegio', { riser: 4, redoble: 4, sube: [30, 280], corte: 1 }],
      ['Drop', 16, 'bombo palmas platos campanilla rodar bajo grave rafaga arpegio canto@8', { golpe: true, cae: true }],
      ['Vuelo', 8, 'bombo rodar nube coro campanas', { golpe: 0.4, abre: [900, 14000], riser: 4, corte: 1 }],
      ['Drop', 16, 'bombo palmas platos campanilla rodar madera bajo grave rafaga canto coro', { golpe: true, cae: true }],
      ['Final', 16, 'bombo rodar platos@0-12 madera@0-8 bajo@0-8', { golpe: 0.5 }],
    ] },

  { id: 'palmeras', name: 'Palmeras', style: 'House', bpm: 120, key: 5, mood: 'suave', swing: 0.12, bombea: 0.4,
    tracks: {
      bombo: drums('club', { bombo: negras }, 0.5), palmas: drums('club', { palmas: '....X.......X...', caja: '....x.......x.o.' }, -2, { fx: { low: 200, room: 0.2 } }), platos: drums('club', { abierto: '..X...X...X...X.', charles: 'x.xoo.xoo.xoo.xo' }, -7),
      congas: 'house-percusion-2', pandereta: perc({ pandereta: 'o.x.o.x.o.x.o.xo', palmada: '....x.......x..x' }, 1), redoble: drums('club', { tomalto: '................ ................ ................ ........x.x.....', tombajo: '................ ................ ................ ............x.xx' }, -6, { bars: 4, fx: { room: 0.2 } }),
      bajo: bass('organohouse', '1-.1-.1-..1-.5-. 1-.1-.1-..7-.8-.', 1, { gate: 0.85 }), piano: chords('piano', 'X-.X-.X-..X-X-.. X-.X-.X-..X-.X-.', 6.5, { color: 1, voices: 5, center: 67, gate: 0.9, fx: { low: 160, room: 0.2 } }), suave: chords('rhodes', 'x---------x-----', 3, { color: 2, center: 62, fx: { chorus: true, room: 0.3 } }),
      saxo: tune('saxo', '..5-7-8---7-5-7- 5-------..3-4-5- ..5-7-8---A-8-7- 5---4---5-------', 6, { center: 68, fx: { echo: ECHO, room: 0.35 } }), cuerdas: tune('cuerdas', '........8.A.8.7. ........5.7.8.7. ........8.A.C.A. 8---7---5---....', 5, { center: 74, harmony: [2], gate: 0.8, fx: { room: 0.3 } }), brillo: tune('vibrafono', '5...7...8...7... 5...4...3...4...', 2, { center: 77, ring: 0.5, fx: { echo: ECHO, room: 0.3 } }),
      coro: { row: V, kind: 'chords', sound: 'coroa', color: 0, voices: 3, center: 67, gate: 0.8, line: '..x-......x-.... ..x-......x-x-..', gain: 0, fx: { echo: ECHO, room: 0.3 } },
    },
    form: [
      ['Entrada', 16, 'bombo platos@4 congas@4 pandereta@8 palmas@8 redoble@12', { golpe: 0.5 }],
      ['Ritmo', 16, 'bombo palmas platos congas pandereta bajo piano@8 redoble@12', { golpe: 0.5 }],
      ['Estribillo', 16, 'bombo palmas platos pandereta bajo piano saxo coro@8', { golpe: 0.8 }],
      ['Pausa', 12, 'suave brillo@4 congas@4 piano@8', { golpe: 0.4 }],
      ['Subida', 4, 'piano suave cuerdas', { riser: 4, redoble: 4, sube: [30, 240], corte: 1 }],
      ['Estribillo', 16, 'bombo palmas platos congas pandereta bajo piano cuerdas saxo@8 coro', { golpe: true }],
      ['Final', 16, 'bombo platos congas pandereta@0-8 palmas@0-12 bajo@0-8', { golpe: 0.5 }],
    ], voices: [['comeon', 1, 7, 8, { gain: 0.8, echo: 0.4 }], ['ohyeah', 2, 7, 0, { gain: 0.7, echo: 0.4 }], ['onemoretime', 4, 2, 8, { gain: 0.9, echo: 0.6 }]] },

  { id: 'vertigo', name: 'Vértigo', style: 'Techno', bpm: 128, key: 2, mood: 'fijo', swing: 0, bombea: 0.72, sala: 0.2,
    tracks: {
      bombo: drums('club', { bombo: negras }, 3, { fx: { drive: 1.5 } }), palmas: drums('club', { palmas: '....X.......X...' }, -3, { fx: { low: 300, room: 0.35 } }), platos: drums('club', { abierto: '..X...X...X...X.', charles: 'xoxxxoxxxoxxxoxx' }, -7.5), campanilla: drums('club', { ride: 'x.x.x.x.x.x.x.x.' }, -11),
      fondo: bass('sub', '.111.111.111.111', -3, { gate: 0.6 }), acido: bass('acido', '1.18.1.1.31.8.5. 1.18.1.1.51.7.8. 1.18.1.1.31.8.5. 8.71.5.1.31.1.7.', 7.5, { octave: 1, gate: 0.75, fx: { low: 120, echo: { steps: 3, feedback: 0.35, mix: 0.2 } } }), acido2: bass('acido', '11.1813.11.17.58 11.1813.11.187.5', 7.5, { octave: 1, gate: 0.6, fx: { low: 130, drive: 1.3 } }),
      rafaga: chords('stab', 'x.....x......... ................ x.....x....x.... ................', 5, { color: 1, voices: 4, center: 64, gate: 0.7, fx: { low: 200, echo: { steps: 3, feedback: 0.55, mix: 0.55 }, room: 0.4 } }), nube: chords('colchon', 'x---------------', 2, { color: 1, center: 57, fx: { chorus: true, room: 0.5 } }), golpes: chords('stab', 'X..X..X...X..X.. X..X..X...X.X.X. X..X..X...X..X.. X..X..X..X..XXXX', 6, { color: 1, voices: 4, center: 62, gate: 0.7, fx: { low: 180, high: 6500, echo: { steps: 3, feedback: 0.3, mix: 0.2 }, room: 0.25 } }), sirena: tune('solista', '5-------------7- 8--------------- 7-------------5- 4---------------', 3, { center: 74, fx: { high: 3800, echo: ECHO, room: 0.5 } }),
      metal: perc({ agogo: '...x..x....x....', triangulo: '..x.......x.....' }, -1, { fx: { room: 0.4, echo: { steps: 3, feedback: 0.3, mix: 0.25 } } }), rodar: perc({ shaker: 'xoxoxoxoxoxoxoxo' }, 0),
    },
    form: [
      ['Entrada', 16, 'bombo platos@8 rodar@4 metal@8 fondo@8', { golpe: 0.6 }],
      ['Ritmo', 16, 'bombo palmas platos rodar metal fondo acido', { golpe: 0.6 , corte: 1 }],
      ['Subida', 8, 'nube rafaga acido@4 sirena@4', { riser: 7, redoble: 4, sube: [30, 300], corte: 2 }],
      ['Drop', 16, 'bombo palmas platos rodar fondo golpes acido2@8', { golpe: true, cae: true }],
      ['Pausa', 12, 'nube rafaga sirena metal@4', { golpe: 0.6 }],
      ['Subida', 4, 'nube sirena acido2', { punto: false, riser: 4, redoble: 4, sube: [30, 340], corte: 2 }],
      ['Drop', 16, 'bombo palmas platos campanilla@8 rodar metal fondo golpes acido2', { golpe: true, cae: true }],
      ['Final', 16, 'bombo platos@0-12 rodar metal@0-8 fondo@0-8', { golpe: 0.6 }],
    ], voices: [['dropit', 2, 7, 0, { gain: 1, echo: 0.3 }], ['noise', 5, 3, 0, { gain: 1, echo: 0.3 }]] },

  { id: 'arcade', name: 'Arcade', style: 'Electro', bpm: 128, key: 0, mood: 'alegre', swing: 0, bombea: 0.5, sala: 0.12,
    tracks: {
      bombo: drums('club', { bombo: negras }, 1), caja: drums('trap', { caja: '....X.......X...', palmas: '....X.......X.x.' }, -2.5, { fx: { room: 0.15 } }), platos: drums('club', { abierto: '..x...x...x...x.', charles: 'xoxoxoxoxoxoxoxo' }, -8), rodar: perc({ palmada: '...x..x....x..x.', cencerro: 'o...o...o...o...' }, 0),
      bajo: bass('bajopulso', '1.1.8.1.1.1.8.1. 1.1.8.1.5.5.7.8.', 1, { gate: 0.7 }), escalera: chords('pulso', '1234321412343214 1234543212345432', 3.5, { voices: 4, center: 72, gate: 0.6, fx: { low: 250, echo: ECHO } }),
      canto: tune('pulso', '5.5.4.5.7...5... 4.4.3.4.5...3... 5.5.4.5.7.8.7... 5.4.3.4.5.......', 6.5, { center: 78, gate: 0.85, fx: { echo: ECHO, room: 0.15 } }), canto2: tune('pulso', 'A-8-7-5-7---5--- 8-7-5-4-5---3--- A-8-7-5-7---8--- A-A-8-A-C---....', 6.5, { center: 78, gate: 0.9, harmony: [-2], fx: { echo: ECHO, room: 0.15 } }),
      sierras: chords('super', 'X-X-..X-X-..X-X- X-X-..X-X-X-..X-', 7, { voices: 4, center: 67, gate: 0.75, fx: { room: 0.2 } }), nube: chords('colchon', 'x---------------', 2, { color: 1, center: 62, fx: { chorus: true, room: 0.4 } }), monedas: tune('pulso', '..............CE ................ ..............EC ................', 0, { center: 84, gate: 0.9, fx: { echo: { steps: 2, feedback: 0.4, mix: 0.3 } } }),
    },
    form: [
      ['Entrada', 8, 'bombo platos@4 rodar@4', { golpe: 0.5 }],
      ['Menú', 8, 'bombo caja platos rodar bajo monedas', { punto: false, golpe: 0.5 }],
      ['Nivel 1', 16, 'bombo caja platos bajo escalera canto', { golpe: 0.7, corte: 1 }],
      ['Subida', 8, 'nube escalera canto@4', { abre: [700, 14000], riser: 6, redoble: 4, sube: [30, 240], corte: 1 }],
      ['Drop', 16, 'bombo caja platos rodar bajo sierras canto2', { golpe: true, cae: true }],
      ['Pausa', 8, 'nube canto monedas', { golpe: 0.4 }],
      ['Nivel 2', 12, 'bombo caja platos bajo escalera canto@4', { punto: false, golpe: 0.6 }],
      ['Subida', 4, 'escalera nube canto', { punto: false, riser: 4, redoble: 4, sube: [30, 300], corte: 1 }],
      ['Drop', 16, 'bombo caja platos rodar bajo sierras escalera canto2', { golpe: true, cae: true }],
      ['Final', 16, 'bombo platos@0-12 rodar caja@0-8 bajo@0-8', { golpe: 0.5 }],
    ], voices: [['letsgo', 3, 7, 0, { gain: 1, echo: 0.4 }]] },

  { id: 'espejos', name: 'Espejos', style: 'Disco', bpm: 118, key: 2, mood: 'melancolico', swing: 0.06, bombea: 0.3, graves: 2,
    tracks: {
      bateria: drums('funk', { bombo: negras, caja: '....X.......X...', abierto: '..x...x...x...x.', charles: 'x.o.x.o.x.o.x.o.' }, 0.5, { fx: { room: 0.08 } }), palmas: drums('club', { palmas: '....X.......X...' }, -5, { fx: { low: 250, room: 0.2 } }), relleno: drums('funk', { tomalto: '................ ................ ................ ........xxx.....', tombajo: '................ ................ ................ ...........xx.x.', plato: 'x............... ................ ................ ................' }, -5, { bars: 4 }),
      pandereta: perc({ pandereta: 'ooxoooxoooxoooxo' }, -2.5), congas: 'funk-percusion-2', silbato: perc({ cencerro: 'x...x.x.x...x.x.' }, -6),
      bajo: bass('bajo', '1.8.1.8.1.8.1.8. 1.8.1.8.5.8.7.8. 1.8.1.8.1.8.1.8. 1.3.5.6.8.6.5.a.', 3, { gate: 0.75 }), guitarra: chords('guitarra', 'xkk.xkkxk.x.kkxk xkk.xkkxk.xkx.k.', 5, { color: 2, center: 66, gate: 0.6, strum: 0.004, fx: { low: 300, room: 0.1 } }), teclas: chords('rhodes', 'x-..x-....x-..x- x-..x-..x---....', 4, { color: 2, center: 62, fx: { chorus: true, room: 0.2 } }),
      cuerdas: tune('cuerdas', '..7-7-8-7---5--- ..7-7-8-A------- ..8-8-A-8---7--- 5-7-8---7-------', 7, { center: 74, harmony: [-5], fx: { room: 0.3 } }), punta: tune('punta', '........5.7.8.7. ........8.A.8.7. ........5.7.8.A. 8.7.5.7.5.......', 3, { center: 78, fx: { echo: ECHO, room: 0.25 } }), metales: chords('metales', 'x...........x.x. ................ x...........x.x. ....x.x.x.......', 2.5, { color: 2, center: 66, gate: 0.8, fx: { room: 0.25 } }), saxo: 'funk-melodia-2',
      coro: { row: V, kind: 'chords', sound: 'coroo', color: 1, voices: 3, center: 66, line: 'x-------....x-x- x-------........', gain: 1, fx: { room: 0.35 } }, nube: chords('colchon', 'x---------------', 1, { color: 2, center: 62, fx: { chorus: true, room: 0.4 } }),
    },
    form: [
      ['Entrada', 8, 'bateria pandereta@4 congas@4 palmas@4', { golpe: 0.4 }],
      ['Ritmo', 16, 'bateria pandereta congas palmas bajo guitarra@4 teclas@8 relleno@12', { golpe: 0.4 }],
      ['Estribillo', 16, 'bateria pandereta palmas bajo guitarra teclas cuerdas punta@8 relleno@12', { golpe: 0.6 }],
      ['Pausa', 8, 'teclas nube coro bajo congas saxo', { golpe: 0.3, riser: 2 }],
      ['Solo', 8, 'bateria pandereta bajo guitarra teclas saxo relleno@4', { golpe: 0.4 }],
      ['Estribillo', 16, 'bateria pandereta palmas congas bajo guitarra teclas cuerdas punta metales@8 coro relleno@12', { golpe: 0.7 }],
      ['Final', 16, 'bateria pandereta congas silbato@0-8 palmas@0-12 bajo@0-8 guitarra@0-4', { golpe: 0.4 }],
    ], voices: [['bailar', 1, 15, 0, { gain: 0.8, echo: 0.4 }], ['ohyeah', 4, 7, 0, { gain: 0.7, echo: 0.4 }]] },

  { id: 'terraza', name: 'Terraza', style: 'Reguetón', bpm: 94, key: 9, mood: 'melancolico', swing: 0, kit: 'dembow',
    tracks: {
      dembow: { use: 'regueton-bateria-1', gain: 0.5 }, lleno: { use: 'regueton-bateria-2', gain: 0.5 }, corte: { use: 'regueton-bateria-3', gain: 0.5 }, timbales: { use: 'regueton-percusion-1', gain: 1 }, palmas: { use: 'regueton-percusion-2', gain: 0.5 }, bongo: 'regueton-percusion-3',
      grave: bass('sub', '1--1--1-1--1--5-', 1), bajo808: bass('bajo808', '1-----..1-..1-.. 1-----..1-..5-8-', 1), pulsado: { use: 'regueton-acordes-1', gain: 4 }, espanola: { use: 'regueton-acordes-2', gain: 4 }, nube: { use: 'regueton-acordes-4', gain: 2 },
      marimba: tune('marimba', '0..3..5.4..3..1. 0..3..5.7..5..4. 0..3..5.8..7..5. 7..5..4.3.......', 5, { ring: 0.3, fx: { room: 0.25 } }), silbido: tune('silbido', '5--4--3-4------- 3--4--5-7------- 8--7--5-4---5--- 3---------------', 5.5, { center: 76, fx: { echo: { steps: 6, feedback: 0.35, mix: 0.25 }, room: 0.3 } }), eh: { use: 'regueton-voz-1', gain: 0 }, coro: { use: 'regueton-voz-3', gain: 0 },
    },
    form: [
      ['Entrada', 8, 'dembow timbales@4', { golpe: 0.4 }],
      ['Guitarra', 8, 'espanola nube marimba@4', { riser: 2, corte: 1 }],
      ['Ritmo', 16, 'dembow palmas grave pulsado marimba@8 timbales@8', { golpe: 0.6, corte: 1 }],
      ['Estribillo', 16, 'lleno palmas bajo808 pulsado silbido eh@8 nube', { golpe: 0.8 }],
      ['Pausa', 8, 'espanola coro nube silbido@4', { golpe: 0.3, riser: 3, redoble: 2, corte: 1 }],
      ['Estribillo', 16, 'lleno palmas timbales bajo808 pulsado marimba silbido@8 eh coro', { golpe: 0.8 }],
      ['Final', 8, 'dembow palmas@0-4 bongo grave@0-4', { golpe: 0.5 }],
    ], voices: [['dale', 1, 7, 0, { gain: 0.9, echo: 0.5 }], ['vamos', 4, 7, 0, { gain: 0.9, echo: 0.5 }]] },

  { id: 'costa', name: 'Costa', style: 'Reguetón', bpm: 98, key: 5, mood: 'alegre', swing: 0, kit: 'dembow', graves: 1.5,
    tracks: {
      corte: { use: 'regueton-bateria-3', gain: 0.5 }, dembow: { use: 'regueton-bateria-1', gain: 0.5 }, fuerte: drums('dembow', { bombo: negras, caja: '...X..X....X..X.', palmas: '...x..x....x..x.', charles: 'xoxoxoxoxoxoxoxo', abierto: '..............x.' }, 0.5), guira: { use: 'regueton-percusion-4', gain: -5 }, bongo: { use: 'regueton-percusion-3', gain: 1 }, timbales: { use: 'regueton-percusion-1', gain: 1 },
      bajo: bass('bajosinte', '1-.1-.8-1-.5-.7- 1-.1-.8-7-.5-.1-', 1, { gate: 0.9 }), grave: bass('sub', '1--1--1-1--1--5-', 1), rasgueo: chords('nylon', 'x..x..x.x..x..x. x..x..x.x.xx..x.', 5, { center: 62, voices: 4, gate: 0.8, fx: { low: 210, room: 0.25 } }), pulsado: chords('punta', 'x..x..x.x..x..x.', 5, { voices: 3, center: 67, gate: 0.6, fx: { low: 220, room: 0.35 } }), nube: chords('colchon', 'x---------------', 2, { color: 1, center: 62, fx: { chorus: true, room: 0.4 } }),
      kalimba: tune('kalimba', '5.4.3.5...4.3... 5.4.3.5...7.5... 5.4.3.5...4.3... 1.3.4.3.........', 5, { center: 74, ring: 0.5, fx: { echo: ECHO, room: 0.3 } }), flauta: tune('punta', '5..5..7.8..7..5. 4..4..5.7..5..4. 5..5..7.8..A..8. 7..5..4.5.......', 6.5, { center: 76, fx: { echo: ECHO, room: 0.3 } }), eh: { row: V, kind: 'melody', sound: 'coroa', center: 67, gate: 0.75, harmony: [2], line: '......5.......5. ......5...4.3...', gain: 1, fx: { room: 0.3, echo: ECHO } }, coro: { row: V, kind: 'chords', sound: 'coroo', color: 0, voices: 3, center: 66, line: 'x---------------', gain: 0, fx: { room: 0.5 } },
    },
    form: [
      ['Entrada', 8, 'dembow guira@4 bongo', { golpe: 0.4 }],
      ['Playa', 8, 'rasgueo kalimba nube@4', { riser: 2, corte: 1 }],
      ['Ritmo', 16, 'dembow guira bongo grave rasgueo kalimba@8', { golpe: 0.6, corte: 1 }],
      ['Estribillo', 16, 'fuerte guira timbales bajo pulsado flauta eh@8', { golpe: 0.8 }],
      ['Pausa', 8, 'nube coro kalimba flauta@4', { golpe: 0.3, riser: 3, redoble: 2, corte: 1 }],
      ['Estribillo', 16, 'fuerte guira timbales bongo bajo pulsado rasgueo flauta eh coro', { golpe: 0.8 }],
      ['Final', 8, 'dembow guira bongo grave@0-4', { golpe: 0.5 }],
    ], voices: [['arriba', 1, 6, 8, { gain: 0.9, echo: 0.5 }], ['bailar', 4, 7, 0, { gain: 0.9, echo: 0.5 }]] },

  { id: 'tiza', name: 'Tiza', style: 'Hip hop', bpm: 90, key: 4, mood: 'oscuro', swing: 0.16, kit: 'calle', fuerza: -11.5, graves: 1,
    tracks: {
      clasica: { use: 'hiphop-bateria-1', gain: 1 }, seca: { use: 'hiphop-bateria-2', gain: 1 }, pandereta: 'hiphop-percusion-1', rayado: { use: 'hiphop-percusion-2', gain: 3 }, vinilo: { use: 'hiphop-percusion-4', dry: true }, contrabajo: bass('contrabajo', '1---..1-5-..7-.. 1---..1-5-..3-a-', 2.5), grave: bass('sub', '1--1..1-..5-..1- 1--1..1-........', 0),
      piano: chords('rhodes', 'X-..x-..X-x-..x- X-..x-..x---x-.. X-..x-..X-x-..x- x-x-..x-X-------', 5, { color: 2, voices: 4, center: 64, gate: 0.85, fx: { crush: { rate: 24000, bits: 12 }, low: 160, high: 5200, wobble: 6, room: 0.25 } }), trozos: { row: V, kind: 'melody', sound: 'coroa', center: 72, gate: 0.7, line: '5-5...7-5-..4-3- ....3-4-5------- 5-5...7-8-..7-5- 4-3-..4-5-------', gain: 1.5, fx: { crush: { rate: 24000, bits: 12 }, low: 250, echo: ECHO, room: 0.3 } }, cuerdas: { use: 'hiphop-acordes-2', gain: 4 }, muestra: { use: 'hiphop-acordes-3', gain: 4 }, trompeta: tune('sordina', '....3-4-5------- ........4-3-1--- ....0-1-3------- 4---3-1-0-------', 4.5, { center: 68, fx: { room: 0.45, echo: ECHO } }), flauta: { use: 'hiphop-melodia-1', gain: 4 }, agudo: { use: 'hiphop-melodia-4', gain: 3 }, coro: { use: 'hiphop-voz-1', gain: -1 }, uh: { use: 'hiphop-voz-2', gain: 0 },
    },
    form: [
      ['Entrada', 8, 'vinilo clasica pandereta@4', {}],
      ['Piano', 8, 'vinilo piano contrabajo@4 rayado@4', {}],
      ['Estrofa', 16, 'vinilo clasica pandereta contrabajo piano rayado@8 trozos@8', { golpe: 0.4 }],
      ['Estribillo', 16, 'vinilo seca pandereta grave contrabajo cuerdas piano trozos trompeta@8', { golpe: 0.6 }],
      ['Pausa', 8, 'vinilo piano coro trozos@4', { golpe: 0.3, corte: 1 }],
      ['Estribillo', 16, 'vinilo seca pandereta grave contrabajo cuerdas piano trozos trompeta rayado@8', { golpe: 0.6 }],
      ['Final', 8, 'vinilo clasica pandereta contrabajo@0-4', {}],
    ], voices: [['checkitout', 1, 7, 0, { gain: 0.9, echo: 0.4 }], ['ritmo', 4, 6, 0, { gain: 0.8, echo: 0.3 }]] },

  { id: 'zapatillas', name: 'Zapatillas', style: 'Funk', bpm: 102, key: 9, mood: 'fiesta', swing: 0.1, kit: 'funk', graves: 1.5,
    tracks: {
      gorda: { use: 'funk-bateria-1', gain: 1 }, fantasma: { use: 'funk-bateria-2', gain: 1 }, rompe: { use: 'funk-bateria-4', gain: 1 }, pandereta: { use: 'funk-percusion-1', gain: 1 }, congas: { use: 'funk-percusion-2', gain: 1 }, palmadas: { use: 'funk-percusion-4', gain: 1 },
      bajo: { use: 'funk-bajo-1', gain: 2 }, andarin: { use: 'funk-bajo-3', gain: 2 }, rascada: { use: 'funk-acordes-1', gain: 5 }, clavi: { use: 'funk-acordes-2', gain: 4 }, organo: { use: 'funk-acordes-3', gain: 3 }, metales: { use: 'funk-acordes-4', gain: 4 }, vientos: { use: 'funk-melodia-1', gain: 5 }, saxo: { use: 'funk-melodia-2', gain: 6 }, solista: { use: 'funk-melodia-3', gain: 4 }, uh: { use: 'funk-voz-1', gain: 1 }, respuesta: { use: 'funk-voz-3', gain: 1 },
    },
    form: [
      ['Entrada', 8, 'gorda pandereta@4', { golpe: 0.3 }],
      ['Bajo', 8, 'gorda pandereta bajo clavi@4', {}],
      ['Ritmo', 16, 'gorda@0-14 rompe@14-16 pandereta congas bajo clavi rascada vientos@8', { golpe: 0.4 }],
      ['Estribillo', 16, 'fantasma@0-14 rompe@14-16 pandereta palmadas andarin rascada organo metales uh@8', { golpe: 0.5 }],
      ['Ruptura', 8, 'gorda congas respuesta@4', {}],
      ['Solo', 16, 'gorda@0-14 rompe@14-16 pandereta bajo clavi organo saxo', { golpe: 0.4 }],
      ['Estribillo', 16, 'fantasma@0-14 rompe@14-16 pandereta palmadas andarin rascada organo metales vientos respuesta uh', { golpe: 0.5 }],
      ['Final', 8, 'gorda pandereta congas bajo@0-4', { golpe: 0.4 }],
    ], voices: [['ohyeah', 1, 6, 8, { gain: 0.8, echo: 0.3 }], ['cuenta', 4, 7, 0, { gain: 0.9, echo: 0.2 }]] },

  { id: 'trueno', name: 'Trueno', style: 'Trap', bpm: 140, key: 4, mood: 'trampa', swing: 0, kit: 'trap', sala: 0.2, fuerza: -11,
    tracks: {
      bateria: drums('trap', { bombo: 'X.........x..... X.....x...x..... X.........x..... X..x..x.....x...', palmas: '........X.......', caja: '........x.......', charles: 'x.x.x.x.x.x.r.x. x.x.r.x.x.x.x.R.' }, 1.5), llena: drums('trap', { bombo: 'X.....x...x..... X..x......x...x. X.....x...x..... X..x..x..x..x.x.', palmas: '........X.......', caja: '........X.....o.', charles: 'x.x.x.r.x.x.xRx. x.x.x.x.r.x.R.xR', abierto: '................ ..............x.' }, 1.5), solo: drums('trap', { charles: 'x.x.x.x.x.x.r.x. x.x.r.x.x.x.x.R.', palmas: '........x.......' }, -7),
      bajo808: bass('bajo808', '1---------1----- 1-----1---5----- 1---------1----- 1--1--1---7-5---', 3), campanas: tune('campana', '5...4...3.4.1... 5...4...3...0... 5...4...3.4.5... 7...5...4.3.1...', 5, { center: 79, fx: { echo: ECHO, room: 0.4 } }), piano: chords('piano', '1..2..3.1..2..3. 1..2..3.4..3..2.', 4, { pedal: true, center: 60, fx: { low: 120, room: 0.4 } }), cuerdas: chords('cuerdas', 'x.x.x.x.x.x.x.x.', 5, { center: 67, gate: 0.6, voices: 3, fx: { room: 0.35 } }), coro: { row: V, kind: 'chords', sound: 'coroa', color: 0, voices: 4, center: 60, line: 'x---------------', gain: 0, fx: { room: 0.5 } },
      rafaga: chords('super', 'X-----..X-....X- ................ X-----..X-....X- ........X-X-X---', 5.5, { voices: 4, center: 62, gate: 0.85, fx: { room: 0.3 } }), canto: tune('punta', '5-5-4-5-..7-5--- 4-4-3-4-..5-3--- 5-5-4-5-..7-8--- 7---5---4---5---', 4.5, { center: 74, fx: { echo: ECHO, room: 0.25 } }), rodar: perc({ shaker: 'o.x.o.x.o.x.o.x.', cajachina: '......x.....x...' }, -1, { fx: { room: 0.3 } }),
    },
    form: [
      ['Entrada', 8, 'bateria rodar@4', { golpe: 0.5 }],
      ['Piano', 8, 'piano coro@4 solo@4', { golpe: 0.4, riser: 3, corte: 2 }],
      ['Estrofa', 16, 'bateria rodar bajo808 campanas piano@8', { golpe: 0.8, corte: 2 }],
      ['Subida', 8, 'cuerdas coro campanas solo', { abre: [800, 14000], riser: 6, redoble: 4, corte: 2 }],
      ['Drop', 16, 'llena rodar bajo808 rafaga canto', { golpe: true }],
      ['Pausa', 8, 'piano coro campanas', { golpe: 0.5 }],
      ['Subida', 8, 'cuerdas coro canto solo', { punto: false, abre: [1200, 15000], riser: 6, redoble: 4, corte: 2 }],
      ['Drop', 16, 'llena rodar bajo808 rafaga canto cuerdas', { golpe: true }],
      ['Final', 16, 'bateria rodar bajo808@0-8 campanas@0-8', { golpe: 0.5 }],
    ], voices: [['noise', 3, 7, 0, { gain: 1, echo: 0.3 }], ['letsgo', 6, 7, 0, { gain: 1, echo: 0.3 }]] },

  { id: 'cohete', name: 'Cohete', style: 'Drum and bass', bpm: 174, key: 11, mood: 'melancolico', swing: 0, kit: 'funk', sala: 0.22, bombea: 0.35, graves: 1,
    tracks: {
      dos: drums('calle', { bombo: 'X.........X.....', caja: '....X.......X...', charles: 'x.x.x.x.x.x.x.x.' }, 1.5), rota: drums('funk', { bombo: 'X.x.......x..... X.........xx....', caja: '....X..o.o..X..o ....X..o.o..X.oo', charles: 'x.x.x.x.x.x.x.x.' }, -2, { fx: { low: 90 } }), rodar: perc({ shaker: 'xoxoxoxoxoxoxoxo' }, 0.5), campanilla: drums('funk', { ride: 'x.x.x.x.x.x.x.x.' }, -9), solo: drums('calle', { charles: 'x.x.x.x.x.x.x.x.', bombo: 'X...............' }, -5),
      reese: bass('reese', '1-----------5--- 1-------7---5--- 1-----------5--- 1---3---5---7---', 1.5), saltos: bass('reese', '1--1--1---1-5-7- 1--1--8---7-5-1-', 1.5, { gate: 0.85 }), grave: bass('sub', '1---------------', -2),
      nube: chords('colchon', 'x---------------', 3, { color: 1, center: 62, fx: { chorus: true, room: 0.5 } }), piano: chords('piano', '1...2...3...4... 3...2...3...2...', 5, { pedal: true, center: 64, fx: { low: 150, room: 0.45 } }), arpegio: tune('punta', '0.3.5.7.5.3.5.7. 8.7.5.3.5.7.5.3.', 4, { fx: { echo: ECHO, room: 0.3 } }), canto: tune('super', '7-------5---4--- 5-----------.... 7-------8---A--- 8-------7-------', 6.5, { center: 76, fx: { high: 9000, echo: ECHO, room: 0.35 } }), rafaga: chords('stab', 'X.....X...X..... ..X...X...X.X...', 5, { color: 1, center: 66, gate: 0.7, fx: { low: 200, echo: ECHO, room: 0.25 } }), coro: { row: V, kind: 'chords', sound: 'coroo', color: 0, voices: 3, center: 68, line: 'x---------------', gain: 1, fx: { room: 0.5 } },
    },
    form: [
      ['Entrada', 16, 'dos rodar@8 rota@8', { golpe: 0.5 }],
      ['Nubes', 16, 'solo rodar nube arpegio piano@8', { golpe: 0.4, abre: [600, 14000] }],
      ['Subida', 8, 'nube arpegio piano coro@4', { riser: 8, redoble: 8, sube: [30, 260], corte: 2 }],
      ['Drop', 32, 'dos rota rodar campanilla@16 grave@16 reese@0-16 saltos@16 rafaga@8 canto@16', { golpe: true, cae: true }],
      ['Pausa', 16, 'nube piano coro@8 canto@8', { golpe: 0.5 }],
      ['Subida', 8, 'nube piano arpegio coro', { punto: false, riser: 8, redoble: 8, sube: [30, 300], corte: 2 }],
      ['Drop', 32, 'dos rota rodar campanilla saltos rafaga canto arpegio@16', { golpe: true, cae: true }],
      ['Final', 16, 'dos rodar rota@0-8 reese@0-8', { golpe: 0.5 }],
    ], voices: [['dropit', 2, 6, 8, { gain: 1, echo: 0.3 }], ['onemoretime', 5, 6, 0, { gain: 1, echo: 0.3 }]] },
];
