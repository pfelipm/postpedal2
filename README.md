# PostPedal 2 🚴‍♂️

**Sesiones de ciclo indoor que nacen de la música.** Funciona en el navegador, sin servidor, sin cuentas y sin subir nada a internet.

> Estado: en desarrollo. El modo «Tu música» ya funciona; «Música generada» está en construcción.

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
| **Estado** | Funciona | En construcción |

## Decisiones de diseño

- **Todo ocurre en el navegador.** Las canciones se analizan y se guardan en el dispositivo. No hay costes ni servidores que mantener.
- **Sin IA generativa en la app.** Servicios como Lyria o Suno tienen coste y espera. La música generada sale de reglas, melodías escritas y síntesis: fórmulas, sin grabaciones.
- **Las canciones apenas se tocan.** El tempo se retoca un 6 % como máximo. Lo que hace el trabajo es elegir bien las canciones y su orden.
- **Fundir a compás solo cuando va a sonar bien.** Si los tempos se alejan más de un 8 % o el pulso es irregular, el fundido es simple.
- **La dureza son tres controles:** intensidad, recuperación entre esfuerzos y terreno.
- **Sin fricción de formatos.** Admite FLAC, MP3, M4A, OGG y WAV. Incluye un lector propio de ALAC (M4A sin pérdidas), que Chrome no sabe abrir.
- **La música generada se calcula antes de empezar,** para que nada pueda fallar a mitad de sesión.
- **Sin dependencias ni compilación.** JavaScript a secas.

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
| `app/mezclador.js` | Reproductor de dos platos: ajusta el tempo y funde a compás |
| `app/compositor.js` | Compone y sintetiza música para un guion de esfuerzo |
| `app/almacen.js` | Guarda la biblioteca en el navegador |
| `app/ejemplo.js` | Pistas sintéticas para probar la app sin música |

## Probarlo

```bash
python3 -m http.server 8123 --directory app
```

Después, abre <http://localhost:8123>. Las pruebas se ejecutan con Node:

```bash
node app/pruebas.js && node app/pruebas-sesion.js
```

## Autoría

Idea y dirección de [Pablo Felip](https://github.com/pfelipm). Código escrito con Claude.
