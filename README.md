<img src="imagenes/banner.svg" alt="PostPedal 2: un ciclista sube una cuesta hecha de barras de sonido" width="100%">

# PostPedal 2 🚴‍♂️

**Sesiones de ciclo indoor que nacen de la música.** Funciona en el navegador, sin servidor, sin cuentas y sin subir nada a internet.

**Úsalo en [postpedal2.pablofelip.online](https://postpedal2.pablofelip.online)**

> Estado: en desarrollo. Los dos modos funcionan; falta rodarlos en móviles y en clase.

<table>
  <tr><th width="33%">Prepara</th><th width="33%">Pedalea</th><th width="33%">Repasa</th></tr>
  <tr>
    <td><img src="imagenes/claves.webp" alt="Canciones clave: con cuál abrir, cuál es el gran final y con cuál cerrar, sobre el perfil de la sesión"></td>
    <td><img src="imagenes/pedaleo.webp" alt="Pantalla de pedaleo: 92 RPM en zona 5"></td>
    <td><img src="imagenes/resumen.webp" alt="Resumen al terminar: tiempo, esfuerzo medio, zonas y pedaladas"></td>
  </tr>
  <tr>
    <td><img src="imagenes/sesion.webp" alt="Lista de piezas generadas, con una de ellas sonando"></td>
    <td><img src="imagenes/tunel.webp" alt="Viaje 3D: túnel rojo durante un ataque"></td>
    <td><img src="imagenes/sonado.webp" alt="Lista de canciones que han sonado, con sus carátulas"></td>
  </tr>
</table>

## La chispa

El 26 de diciembre de 2026, justo antes de empezar mi clase de ciclo, se rompió la etapa de potencia del gimnasio. Nada de música. Muchos nos quedamos pedaleando en silencio, salvo por algún entusiasta que se arrancó con villancicos.

Lo primero que pensé fue abrir [PostPedal](https://github.com/pfelipm/postpedal) en el móvil. Lo segundo, que la música que generaba no motivaba nada. PostPedal 2 empezó esa misma tarde.

## De dónde viene

[PostPedal](https://github.com/pfelipm/postpedal) (2026) es mi «manifiesto anti-reggaeton hecho código»: a medio camino entre experimento y broma, sintetiza música en directo según las RPM y el esfuerzo. De él se conservan las zonas, la heurística de resistencia y el espíritu. El motor musical es nuevo, porque el original solo conocía el instante presente y no podía preparar un *crescendo*.

## Dos fuentes de música

| | Tu música | Música generada |
|---|---|---|
| **Quién manda** | La música decide el entrenamiento | El entrenamiento decide la música |
| **Cadencia** | Sale del tempo de cada canción | Se elige y se compone a medida |
| **Esfuerzo** | Sigue las subidas y bajadas de la canción | La música sube y rompe donde toca |
| **Preparación** | Analiza las canciones una sola vez | Compone la sesión antes de empezar |

## Decisiones de diseño

- **Todo ocurre en el navegador.** Las canciones se analizan y se guardan en el dispositivo. No hay costes ni servidores que mantener.
- **Sin IA generativa en la app.** Servicios como Lyria o Suno tienen coste y espera. La música generada sale de reglas, melodías escritas y síntesis: fórmulas, sin grabaciones. La única excepción son las voces, grabadas una sola vez con un sintetizador que sí usa IA; la app solo las reproduce.
- **Las canciones apenas se tocan.** El tempo se retoca un 6 % como máximo. Lo que hace el trabajo es elegir bien las canciones y su orden.
- **Un golpe de música por pierna.** La cadencia es la mitad del tempo desde 100 BPM; por debajo, una vuelta entera por golpe. Si una canción se queda por debajo de 60 RPM incluso con el retoque, la app avisa y solo la usa si faltan otras. En «Revisar» se puede cambiar al doble o a la mitad.
- **De pie, solo con resistencia.** La app propone levantarse en subida (50-80 RPM y al menos un 75 % de esfuerzo, de 20 a 60 s) o al esprintar (81-85 RPM y al menos un 88 %, de 20 a 30 s). Por encima de 85 RPM, siempre sentado. Nunca al calentar ni al final, con un minuto sentado entre ratos y, como mucho, uno cada cuatro minutos. Avisa 15 s antes de levantarse, empezando por «Sube la carga» para no pedalear en el vacío, y 5 s antes de sentarse. Los límites son orientativos, están juntos en `app/postura.js` y se pueden apagar con «Nunca».
- **Una serie de pie y sentado, distinta en cada mezcla.** Se pide con «Con serie», en sesiones de 30 minutos o más y desde intensidad media; en las largas y duras, además, la app la sugiere. Va a mitad de camino entre las dos metas: de 3 a 6 veces, con ratos de 15 a 30 s de pie y otros tantos sentado, sin tocar la carga. La recuperación elegida decide si se descansa menos o más de lo que se trabaja. En la música generada es una pieza propia, que ataca cuando toca levantarse y se contiene al sentarse. Con canciones propias hace falta un esfuerzo largo a 85 RPM o menos; si no lo hay, no se fuerza.
- **Una voz que habla poco.** Es opcional y viene apagada. El guion se calcula entero antes de empezar, con los mismos ratos de pie y metas que salen en pantalla (`app/voz.js`): «Lo justo» son menos de una frase por minuto y la cuenta atrás cae a golpe de pedal. Son frases grabadas, no la síntesis del navegador, que no se puede mezclar con la música ni garantiza qué voz sale en cada móvil. Se descargan al activarlas y quedan guardadas. La música baja más o menos según lo fuerte que suene. El robot se fabrica en el dispositivo con la voz masculina y las notas del acorde de cada momento.
- **Metas volantes en las cimas.** Son hitos en lo alto de un esfuerzo, justo antes de recuperar: una en sesiones de menos de 40 minutos y dos en las más largas, hacia el primer y el segundo tercio. No cambian la música ni el esfuerzo. Con canciones propias, si no hay una cima clara con descanso detrás, no se inventa (`app/metas.js`).
- **Tres canciones clave, el resto lo coloca la app.** Se puede fijar con cuál abrir, cuál es el gran final y con cuál cerrar. El gran final es el momento más duro y detrás solo queda soltar piernas. No hay orden libre: en los ensayos, con las canciones barajadas la música fuerte dejaba de coincidir con el esfuerzo. Si una elección tiene pegas, la app avisa, pero no la impide.
- **Fundir a compás solo cuando va a sonar bien.** Si los tempos se alejan más de un 8 % o el pulso es irregular, el fundido es simple.
- **La dureza son tres controles:** intensidad, recuperación entre esfuerzos y terreno.
- **La música guardada se puede borrar.** Con «Quitar» se elimina una canción, con opción de deshacer, o todas a la vez, previa confirmación. Solo se borra la copia del navegador, nunca los archivos originales.
- **Cargar música nunca parece un cuelgue.** Un panel sale en cuanto se abre el selector, porque si las canciones están en la nube el sistema las descarga antes de entregarlas y la página no se entera. Después cuenta cuál va, qué está haciendo y cuánto queda.
- **Sin fricción de formatos.** Admite FLAC, MP3, M4A, OGG y WAV. Incluye un lector propio de ALAC (M4A sin pérdidas), que Chrome no sabe abrir.
- **La música generada se calcula antes de empezar,** para que nada pueda fallar a mitad de sesión.
- **Cada sesión generada es distinta y repetible.** Una semilla elige melodía, acordes, tonalidad, arpegio, bajo y batería de cada pieza. «Otra mezcla» cambia la semilla; con la misma sale la misma música.
- **Las sesiones se guardan resueltas.** El archivo lleva el resultado, no solo los ajustes, para que salga igual aunque cambien la biblioteca o el generador.
- **Un resumen sin inventar nada.** Al terminar se ven el tiempo, el esfuerzo, las zonas y las canciones, contando solo lo que ha sonado. Son los datos de la sesión propuesta: sin sensores no hay vatios ni calorías.
- **Las carátulas salen de los propios archivos.** No se buscan en internet, para no enviar a nadie qué escuchas. Si una canción no la lleva dentro, la app crea una genérica con los colores de sus zonas de esfuerzo.
- **Instalable y sin conexión.** Tras la primera visita funciona sin internet, y se puede instalar como una app más. Si hay una versión nueva, avisa en la pantalla de inicio, cuenta qué cambia y se actualiza al pulsar el botón o al volver a abrirla. Nunca a mitad de una sesión.
- **Se comparte enseñando el móvil.** «Compartir» muestra un código QR en grande que abre la web, también sin conexión, y permite enviar el enlace. El QR va dentro de la app: no se pide a ningún servicio.
- **Sin dependencias ni compilación.** JavaScript a secas.

## Cómo se compone la música

1. **El guion.** Duración, intensidad, recuperación y terreno se convierten en una lista de piezas con un papel: calentamiento, ritmo sostenido, ataques con respiro, tandas cortas, *crescendo* con ataque final y vuelta a la calma.
2. **La receta.** Cada pieza se divide en partes (arranque, subida, ataque, respiro, remonte…) con sus compases, su tempo y su esfuerzo. En llano hay un golpe por pedalada; en subida, dos.
3. **La partitura.** Seis motivos escritos a mano, con sus acordes y su melodía, se combinan con variantes de arpegio, bajo, batería y entrada. Unas reglas añaden segundas voces y adornos sin notas que choquen.
4. **El sonido.** Todo se sintetiza con fórmulas, incluida la guitarra, y se guarda comprimido en el dispositivo. Solo se conserva la última sesión.
5. **La preescucha.** Cada pieza se puede oír en cuanto está compuesta. Empieza poco antes de su momento más intenso y una barra permite moverse por ella.

Los títulos no los inventa la app: son 500, escritos de antemano por Claude al estilo del postrock. Hay grupos distintos para empezar, trabajar, el gran final y la vuelta a la calma, y «Otra mezcla» no repite ninguno en más de 20 sesiones seguidas.

El estilo es electrónica con *crescendo* de postrock.

## Guardar y compartir sesiones

**Guardar sesión** descarga un archivo JSON de pocos KB y **Abrir sesión** la recupera tal cual. El archivo nunca lleva música dentro.

| | Qué guarda | Qué hace falta para abrirla |
|---|---|---|
| **Música generada** | Los ajustes y la receta de cada pieza | Solo el archivo: la app vuelve a componer la música |
| **Tu música** | Nombre, tamaño y duración de cada canción, puntos de entrada y salida, tempo, cadencia, esfuerzos, canciones clave y pulsos corregidos | El archivo y las canciones |

Con tu música, la app busca primero las canciones en la biblioteca del navegador. Si falta alguna, dice cuál y permite añadirla, elegir una carpeta entera en el ordenador (solo coge las que necesita) o pedalear sin ella. También se pueden elegir a la vez el archivo de la sesión y sus canciones. Reconoce una canción aunque hayas cambiado su nombre o la tengas en otro formato, siempre que dure lo mismo.

Las sesiones con las pistas de ejemplo no se pueden guardar, porque esas pistas no se conservan.

## El viaje 3D

<img src="imagenes/valle-ancho.webp" alt="Valle de recuperación con un cometa, una estrella fugaz y un meteorito sobre el horizonte" width="100%">

El botón **3D** de la pantalla de pedaleo convierte la sesión en un camino, heredero del túnel de PostPedal:

- Cada aro que cruzas es una pedalada, al ritmo exacto de la música.
- El color de cada aro es la zona que toca en ese punto, así que ves llegar los cambios.
- Con esfuerzo es un túnel; al recuperar, se abre a un valle con estrellas.
- Las paredes se encienden y se deforman con lo que suena.
- Un arco de luz avisa de que toca ponerse de pie: lo cruzas justo al levantarte, y otro más fino al sentarte. De pie, la vista sube y se balancea un poco más.
- Cada meta volante es un pórtico que ves llegar desde lejos y cruzas al acabar el esfuerzo.
- Cada sesión tiene su propio trazado, siempre el mismo para la misma sesión: curvas amplias al rodar, horquillas en las subidas y rectas en los ataques. El camino sube cuando aprietas y baja cuando recuperas.
- En el gran final, el túnel gira en espiral y se endereza justo antes de salir.
- En el valle caen estrellas fugaces, meteoritos y algún cometa. Cada uno espera un tiempo al azar; las estrellas y los meteoritos salen, además, con un golpe de la música.

<img src="imagenes/tunel-ancho.webp" alt="Túnel rojo durante un ataque en zona 5" width="100%">

<img src="imagenes/pie-ancho.webp" alt="Aviso «De pie en 2» y arco de luz blanco acercándose por el túnel, justo antes de levantarse en una subida" width="100%">

Está hecho con WebGL2, sin bibliotecas. Si el dispositivo va justo, baja la resolución antes que la fluidez.

## Por qué no Spotify ni YouTube

Eran la primera idea. Se descartaron tras leer sus condiciones, en diciembre de 2026.

**Spotify**
- El [acceso personal](https://developer.spotify.com) se limita al dueño, con Premium, y cinco personas más. La idea es compartir la app con el gimnasio.
- Abrirla a más gente exige una empresa registrada y verificada.
- Sus normas prohíben mezclar o solapar canciones y analizar su contenido, que es justo lo que hace PostPedal 2.
- Ya no ofrece a las apps nuevas los datos de tempo y energía de cada canción.

**YouTube**
- El reproductor oficial no da acceso al audio: no se puede detectar el pulso, afinar el tempo ni fundir a compás. Además, el vídeo debe estar siempre visible.
- Extraer el audio, como hacen algunas apps, incumple sus condiciones, se salta los anuncios y se rompe cada vez que YouTube cambia algo.

Por eso la música la aporta cada cual, o la compone la app.

## Cómo está hecho

| Archivo | Qué hace |
|---|---|
| `app/index.html`, `app/app.js` | Interfaz, biblioteca y pantalla de pedaleo |
| `app/analisis.js` | Detecta el pulso, el tempo y la curva de energía de una canción |
| `app/alac.js` | Lee M4A sin pérdidas |
| `app/sesion.js` | Elige y ordena canciones, y saca de ellas el entrenamiento |
| `app/mezclador.js` | Reproductor de dos platos: ajusta el tempo, funde a compás y reintenta si una canción no arranca |
| `app/guion.js` | Convierte los ajustes en una sesión de piezas por componer |
| `app/titulos.js` | Los 500 títulos de las piezas generadas |
| `app/compositor.js` | Escribe la partitura de cada pieza y la sintetiza |
| `app/postura.js` | Decide cuándo ponerse de pie y cómo es la serie |
| `app/metas.js` | Elige las cimas que son metas volantes |
| `app/voz.js` | Decide qué dice la voz y cuándo, lo dice a tiempo y fabrica el robot |
| `app/voces.js`, `app/voz-*.mp3` | Las frases grabadas y dónde está cada una. Salen de `voces/`: los textos, la grabación y el montaje |
| `app/viaje.js` | Dibuja el viaje 3D |
| `app/icono.svg`, `app/manifest.json` | Icono e instalación en la pantalla de inicio. El icono lo genera `imagenes/icono.py` |
| `app/qr.svg` | Código QR de «Compartir». Lo genera `imagenes/qr.py` con la dirección de la web; si publicas tu propia versión, cámbiala ahí y en `app/app.js` |
| `app/taller.js` | Compone varias piezas a la vez en segundo plano y las comprime |
| `app/archivo.js` | Convierte sesiones en archivos JSON, los revisa al abrirlos y empareja sus canciones con la biblioteca |
| `app/almacen.js` | Guarda la biblioteca y la última sesión compuesta en el navegador |
| `app/resumen.js` | Apunta lo que va sonando y calcula el resumen final |
| `app/caratula.js` | Lee título, artista y carátula de MP3, FLAC y M4A, y dibuja la que falte |
| `app/instalar.js` | Botón de instalar y aviso de versión nueva |
| `app/novedades.json` | Notas de cada versión |
| `app/sw.js` | Guarda la app en el dispositivo para usarla sin conexión |
| `app/ejemplo.js` | Pistas sintéticas para probar la app sin música |

## Probarlo

```bash
python3 -m http.server 8123 --directory app
```

Después, abre <http://localhost:8123>. Las pruebas se ejecutan con Node:

```bash
node app/pruebas-version.js && node app/pruebas.js && node app/pruebas-mezclador.js && node app/pruebas-sesion.js && node app/pruebas-puestos.js && node app/pruebas-postura.js && node app/pruebas-metas.js && node app/pruebas-voz.js && node app/pruebas-guion.js && node app/pruebas-archivo.js && node app/pruebas-resumen.js
```

Cada versión publicada lleva su nota en `app/novedades.json`: número, fecha, título y cambios (`nuevo`, `mejora` o `arreglo`), contados para quien usa la app. Se leen antes de actualizar y en «Acerca de». Si la app cambia y falta la nota, GitHub no la publica.

Cada subida a `main` apunta la versión en `app/sw.js`, pasa las pruebas y publica la carpeta `app/` en GitHub Pages. Con esa versión, las apps ya instaladas saben que hay algo nuevo.

En local, el modo sin conexión está apagado para no servir archivos viejos. Para probarlo, ejecuta `node app/pruebas-version.js --sellar`, abre <http://localhost:8123/?pwa> y, al acabar, deja `app/sw.js` como estaba.

## Autoría

Idea y dirección de [Pablo Felip](https://github.com/pfelipm). Código escrito con Claude.

## Licencia

PostPedal 2 es software libre con licencia [GNU AGPL-3.0](LICENSE), la misma que PostPedal. En resumen:

- **Puedes usarlo libremente,** también en un gimnasio o en cualquier otra actividad comercial.
- **Mantén el crédito.** Como condición adicional, según la sección 7(b) de la licencia, el texto «Creado por Pablo Felip», con su enlace a este repositorio, debe seguir visible en la interfaz, también en versiones modificadas.
- **Comparte tus cambios.** Si distribuyes una versión modificada, o la ofreces por internet, publica su código con esta misma licencia.

La foto y el retrato de Pablo Felip no forman parte de esta licencia: solo acompañan al crédito.

Las voces son sintéticas. Se crearon con [Chatterbox](https://github.com/resemble-ai/chatterbox) (Resemble AI, licencia MIT), que deja en ellas una marca inaudible, a partir de una locución de la voz `es_ES-sharvard` de [Piper](https://github.com/OHF-Voice/piper1-gpl). Esa voz se entrenó con el [corpus Sharvard en español](https://datashare.ed.ac.uk/handle/10283/574), de Vincent Aubanel, María Luisa García Lecumberri y Martin Cooke ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), sobre un modelo basado en [Hi-Fi TTS](https://www.openslr.org/109/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

La música que genera la app puedes usarla como quieras, también en clase. Las canciones que cargues tú conservan sus propios derechos: ponerlas en público depende de los permisos que tenga cada local.
