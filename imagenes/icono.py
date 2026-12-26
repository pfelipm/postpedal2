# Genera el icono de la app: una rueda cuyos radios son un ecualizador que sube por las zonas de esfuerzo.
#   python3 imagenes/icono.py     (necesita rsvg-convert para los PNG)
import math, pathlib, subprocess
APP = pathlib.Path(__file__).resolve().parent.parent / 'app'
ZONAS = [(0, (59, 130, 246)), (.25, (34, 197, 94)), (.5, (234, 179, 8)), (.75, (249, 115, 22)), (1, (239, 68, 68))]

def color(t):
    for (a, ca), (b, cb) in zip(ZONAS, ZONAS[1:]):
        if t <= b:
            k = (t - a) / (b - a)
            return '#%02x%02x%02x' % tuple(round(x + (y - x) * k) for x, y in zip(ca, cb))

def icono(redondo, escala):
    n, r0, r1 = 15, 78, 178
    radios = ''
    for i in range(n):
        t = i / (n - 1)
        largo = (r1 - r0) * (.24 + .76 * t ** .9 * (1 if i % 2 == 0 or i == n - 1 else .74))
        radios += f'<path d="M0-{r0}V-{r0 + largo:.1f}" stroke="{color(t)}" transform="rotate({i * 360 / n:.2f})"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<!-- PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0. Generado por imagenes/icono.py -->
<defs><radialGradient id="f" cy=".45"><stop stop-color="#1b2550"/><stop offset="1" stop-color="#020617"/></radialGradient>
<linearGradient id="a" x2="1" y2="1"><stop stop-color="#a5b4fc"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs>
<rect width="512" height="512" rx="{redondo}" fill="url(#f)"/>
<g transform="translate(256 256) scale({escala})" fill="none">
<circle r="212" stroke="url(#a)" stroke-width="18"/>
<g stroke-width="26" stroke-linecap="round">{radios}</g>
<path d="M-20-31 34 0-20 31Z" fill="#fff" stroke="#fff" stroke-width="14" stroke-linejoin="round"/>
</g></svg>
'''

(APP / 'icono.svg').write_text(icono(112, 1))
# Los de pantalla de inicio llevan fondo completo: cada sistema recorta la forma a su gusto.
lleno = APP / 'lleno.svg'
lleno.write_text(icono(0, .9))
for lado in (180, 512):
    subprocess.run(['rsvg-convert', '-w', str(lado), '-h', str(lado), str(lleno), '-o', str(APP / f'icono-{lado}.png')], check=True)
lleno.unlink()
