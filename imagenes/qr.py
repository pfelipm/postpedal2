# Genera el QR de «Compartir», con el icono de la app en el centro. Lleva siempre a la web oficial.
#   python3 imagenes/qr.py     (necesita qrencode; si cambia el icono, pasar antes icono.py)
import pathlib, re, subprocess
APP = pathlib.Path(__file__).resolve().parent.parent / 'app'
WEB = 'https://postpedal2.pablofelip.online'
MARGEN, HUECO = 4, 9     # en cuadros: el borde blanco que pide la norma y el sitio del icono

# Nivel H: se lee aunque falte hasta un 30 % del dibujo. El icono tapa alrededor de un 6 %.
texto = subprocess.run(['qrencode', '-l', 'H', '-m', '0', '-t', 'ASCII', '-o', '-', WEB], check=True, capture_output=True, text=True).stdout
filas = texto.splitlines()
n = len(filas)
negro = lambda x, y: filas[y].ljust(2 * n)[2 * x] == '#'
esquina = lambda x, y: (x < 7 or x >= n - 7) and y < 7 or x < 7 and y >= n - 7
a = (n - HUECO) // 2
centro = lambda x, y: a <= x < a + HUECO and a <= y < a + HUECO

puntos = ''.join(f'M{x + .04:g} {y + .5:g}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0' for y in range(n) for x in range(n) if negro(x, y) and not esquina(x, y) and not centro(x, y))
ojos = ''.join(f'<g transform="translate({x} {y})"><rect x=".5" y=".5" width="6" height="6" rx="1.6" fill="none" stroke="#020617"/><rect x="2" y="2" width="3" height="3" rx=".9" fill="#020617"/></g>' for x, y in ((0, 0), (n - 7, 0), (0, n - 7)))
icono = re.sub(r'<!--.*?-->\n?', '', (APP / 'icono.svg').read_text()).strip()
icono = icono.replace('<svg ', f'<svg x="{a + .5}" y="{a + .5}" width="{HUECO - 1}" height="{HUECO - 1}" ', 1)
lado = n + 2 * MARGEN
(APP / 'qr.svg').write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-MARGEN} {-MARGEN} {lado} {lado}">
<!-- PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0. Generado por imagenes/qr.py -->
<defs><linearGradient id="q" gradientUnits="userSpaceOnUse" x2="{n}" y2="{n}"><stop stop-color="#1d4ed8"/><stop offset=".5" stop-color="#7e22ce"/><stop offset="1" stop-color="#be185d"/></linearGradient></defs>
<rect x="{-MARGEN}" y="{-MARGEN}" width="{lado}" height="{lado}" fill="#fff"/>
<path d="{puntos}" fill="url(#q)"/>
{ojos}
{icono}
</svg>
''')
print(f'qr.svg: {n} × {n} cuadros, {WEB}')
