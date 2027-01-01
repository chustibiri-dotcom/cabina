# Cabina: qué es y cómo está hecha

Una mesa de DJ para iPad y iPhone, pensada para alguien de diez años o más. Dos platos que se tocan con el dedo, una mezcla de verdad y veintidós canciones para empezar. Es una web que se instala en la pantalla de inicio y funciona sin conexión. No tiene servidor: las canciones propias, las sesiones y las claves se quedan en el dispositivo.

## Para quién y para qué

Para aprender a pinchar de verdad sin aparatos: poner un disco, rayarlo, igualar los tempos de oído y de vista, mezclar una canción con la siguiente y grabar la sesión. No simplifica la mesa; la explica. Lo que un DJ hace a mano se hace a mano, y hay un botón que lo cuadra solo para cuando se atasca.

## Qué hace

- **Dos platos.** El disco se para, se empuja y se raya con el dedo. CUE, marcha, tempo con recorrido de ±8 o ±16 % que se clava al llegar al del otro disco (con el dedo, en un iPhone, un píxel es un cuarto de punto), y botones para frenar o empujar un poco.
- **Mezcla.** Graves, medios y agudos (hasta el silencio), filtro, volumen por canal y palanca entre los dos. El lado que suena se ilumina.
- **Las dos ondas en pantalla**, una frente a la otra: si los golpes coinciden, la mezcla está cuadrada. Un medidor dice cuánto falta. «Cuadrar» lo hace solo.
- **Puntos, bucles y efectos** en ocho botones por plato, como en una controladora. Los puntos y los bucles caen a ritmo.
- **Sonidos** para soltar encima: bocina, sirena, impactos, gritos y la propia voz grabada.
- **Maleta** con veintidós canciones de serie (doce de ellas, un hip hop distinto cada una, con su propio filtro), las que se traigan de un archivo y las que se inventen con IA.
- **Retos** que enseñan a mezclar paso a paso y se comprueban solos.
- **Grabar** la sesión y compartirla como audio.
- **Candado** para mayores: ajustes, clave de Venice, todo lo que cuesta dinero y borrar.

## Caminos que se pensaron

1. **Los platos con piezas del navegador** (`AudioBufferSourceNode`). Es lo más corto, pero no va hacia atrás en Safari y cambia de velocidad a saltos: no se puede rayar.
2. **Un núcleo propio que calcula muestra a muestra** (el elegido). Platos, ecualizador, filtro y efectos son números en JavaScript: corren en el hilo de sonido (`AudioWorklet`), igual en todos los navegadores, y se prueban sin navegador oyendo lo que sale. Si el hilo de sonido no está disponible, el mismo núcleo corre en la página.
3. **Pasarlo a WebAssembly.** Más rápido, pero no hace falta: dos platos gastan menos de una décima parte de lo que hay, y añadiría un compilador al proyecto.

## Decisiones

- **El disco va como un disco.** Una vuelta son 1,8 segundos de canción. La mano manda sobre la posición, no sobre la velocidad: donde dejas el dedo, ahí está la canción. Al frenar baja el volumen y el tono, como una aguja.
- **Rayar no estropea la mezcla.** Por debajo, la canción sigue corriendo; al soltar, vuelve a donde iría. Se puede quitar en *Ajustes* para tener un plato de los de verdad.
- **Al cambiar el tempo cambia el tono**, como en un vinilo. Así se oye lo que se hace.
- **Los saltos caen a ritmo.** Un punto pulsado un poco tarde suena un poco más adelante: la mano se nota, el ritmo no se rompe.
- **Las canciones de serie son partituras** tocadas con los instrumentos de Compás y guardadas como audio. Se sabe su tempo, su tono y dónde está cada parte porque se han escrito así, y se pueden repartir. No hay canciones de Spotify ni de Apple Music: no dejan usarlas en otra app.
- **Lo que se crea con Venice es de quien lo crea** y no se reparte con la app. Encargar cuesta dinero: el precio se ve antes, el recibo se guarda antes de esperar y un encargo nunca se repite solo.
- **El candado protege de un descuido, no de un experto.** Son cuatro cifras guardadas en el dispositivo. Si se olvidan, se quitan borrando también la clave de Venice.
- **Si algo no se descarga al abrir, se vuelve a pedir solo.**

## Cómo suena

`js/processor.js` corre en el hilo de sonido y no hace más que llamar a la mesa (`js/booth.js`), que tiene dos platos (`js/deck.js`), dos canales (`js/strip.js`) y los efectos que dejan cola (`js/fx.js`). La página le manda órdenes cortas (`['play', 0]`) y recibe un informe unas veinte veces por segundo; entre informe e informe, `js/smooth.js` calcula por dónde va cada disco para que el dibujo no dé saltos.

En ese hilo hay navegadores que no entienden `import`, así que `npm run preparar` junta esas piezas en `js/worklet.js`. Una prueba falla si se cambia una y no se vuelve a juntar.

El **tempo de una canción** se busca una vez, al añadirla, y se guarda con una precisión de milésimas: una décima de error son dos golpes al cabo de una canción. `js/analyze.js` mide dónde entran el bombo y la caja, prueba tempos hasta que todos los golpes caen en la rejilla y decide cuál es el «uno» comparando lo que suena en cada corchea (bombo, caja, platillos y cambio de acorde) con lo habitual en un compás. Ese «habitual» sale de ciento ochenta ritmos de prueba de catorce estilos, también con el bombo a contratiempo; aprendiendo con una mitad, acierta más del 90 % de la otra. Falla sobre todo en el reggae lento, que no tiene bombo en el uno, y en lo muy rápido, que puede oír a la mitad: para eso está corregirlo con el dedo.

## Piezas

| Archivo | Se ocupa de |
| --- | --- |
| `js/grid.js`, `js/deck.js`, `js/strip.js`, `js/fx.js`, `js/booth.js`, `js/processor.js` | la mesa, muestra a muestra: platos, canales, efectos y palanca |
| `js/worklet.js` | todo lo anterior en un archivo; no se toca a mano |
| `js/engine.js`, `js/smooth.js`, `js/needle.js` | despertar el audio, mandar órdenes y saber por dónde va cada disco |
| `js/desk.js`, `js/stage.js` | qué hay puesto en cada plato y qué se puede hacer; preparar la mesa para un reto |
| `js/analyze.js`, `js/hear.js`, `js/ear.js`, `js/ear-worker.js`, `js/tapgrid.js` | encontrar tempo, golpes, tono, partes y onda en otro hilo; corregir el ritmo con el dedo |
| `js/crate.js`, `js/tags.js`, `js/browse.js`, `js/keys.js`, `js/covers.js`, `js/shrink.js` | la maleta: añadir canciones, leer lo que dicen de sí mismas, cuáles combinan, portadas y ocupar menos |
| `js/shots.js`, `js/voice.js`, `js/mic.js` | botones de sonidos y la voz grabada |
| `js/session.js`, `js/takes.js`, `js/listen.js`, `js/tap.js`, `js/mp3.js`, `js/press-worker.js`, `js/preview.js` | grabar la sesión en MP3 y volver a oírla |
| `js/retos.js`, `js/ui/retos.js` | qué se pide en cada reto y cuándo está hecho; el profesor en pantalla |
| `js/venice.js`, `js/ai.js`, `js/models.js`, `js/voices.js`, `js/maker.js`, `js/translate.js` | encargos a Venice: qué modelos hay, qué se pide, cuánto cuesta y recogerlo |
| `js/lock.js` | el candado |
| `js/store.js`, `js/state.js` | lo que se guarda en el dispositivo |
| `js/offline.js`, `sw.js`, `js/again.js` | funcionar sin conexión y volver a intentarlo si algo falla al abrir |
| `js/pcm.js`, `js/decode.js`, `js/icons.js`, `js/gesture.js` | cálculos sobre audio, abrir archivos, elegir el dibujo de un sonido y cuentas de los gestos |
| `js/app.js` | unir las piezas y arrancar |
| `js/ui/` | pantallas. `touch.js` reparte los dedos: en una mesa todo responde al apoyar, no al levantar |
| `herramientas/` | servidor para probar, hacer las canciones de serie, traer los sonidos y preparar la versión sin conexión |
