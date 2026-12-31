"""Elige la mejor toma de cada frase y prepara app/voz-femenina.mp3, app/voz-masculina.mp3 y app/voces.js. Usa ffmpeg, numpy, soundfile y pyworld.
  python voces/montar.py <carpeta de tomas> <oidos.json>
oidos.json trae lo que ha entendido un reconocedor de voz en cada toma, { archivo: [acierto de 0 a 1, texto] }: solo valen las que dicen lo que deben.
De ellas gana la que más mueve la entonación sin alargarse. --a-medias rellena lo que aún no esté grabado, para ir probando.
"""
import glob, hashlib, json, pathlib, subprocess, sys, warnings; warnings.filterwarnings('ignore')
import numpy as np, pyworld as pw, soundfile as sf
from frases import FRASES

APP, SR, HUECO = pathlib.Path(__file__).resolve().parent.parent / 'app', 24000, 0.25
tomas, oidos = sys.argv[1], json.load(open(sys.argv[2]))
EFECTOS = 'highpass=f=110,acompressor=threshold=0.1:ratio=4:attack=3:release=80:makeup=2,equalizer=f=3000:t=q:w=1:g=4,equalizer=f=300:t=q:w=1:g=-2,treble=g=2:f=7000'

def pulir(f):
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', EFECTOS, '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype(float)
    return recorta(x)
def fuerza(x, n=240): return np.sqrt(np.convolve(x * x, np.ones(n) / n, 'same'))
def recorta(x):
    k = np.where(fuerza(x) > .035 * fuerza(x).max())[0]; x = x[max(0, k[0] - 200):k[-1] + 700].copy()
    x[:60] *= np.linspace(0, 1, 60); x[-300:] *= np.linspace(1, 0, 300); return x
def nivela(x):
    e = fuerza(x, 1200) ** 2; x = x * .2 / np.sqrt(e[e > .1 * e.max()].mean()); p = .92
    # Las crestas sueltas se redondean; bajar toda la frase por ellas la dejaría floja.
    a = abs(x); return np.where(a > .6 * p, np.sign(x) * p * (.6 + .4 * np.tanh((a / p - .6) / .4)), x)
def palabras(x, n=4):
    on = fuerza(x, 200) > .06 * fuerza(x, 200).max(); d = np.flatnonzero(np.diff(np.r_[0, on.astype(int), 0])); t = [[i, j] for i, j in zip(d[::2], d[1::2])]
    while len(t) > n: i = int(np.argmin([t[i + 1][0] - t[i][1] for i in range(len(t) - 1)])); t[i][1] = t[i + 1][1]; del t[i + 1]
    return t
def entonacion(x):
    f0, _ = pw.harvest(x, SR, f0_floor=70, f0_ceil=600); s = 12 * np.log2(f0[f0 > 0]) if (f0 > 0).sum() > 8 else np.zeros(2); return float(np.percentile(s, 95) - np.percentile(s, 5))

voces, faltan = {}, []
for voz in ('femenina', 'masculina'):
    trozos, sitio, t = [np.zeros(int(HUECO * SR))], {}, HUECO
    ultimo = .2 * np.sin(np.arange(SR) * .1)      # solo para --a-medias
    def pon(k, x):
        global t
        x = nivela(x); sitio[k] = [round(t, 3), round(len(x) / SR, 3)]; trozos.extend((x, np.zeros(int(HUECO * SR)))); t += len(x) / SR + int(HUECO * SR) / SR
    for k, (texto, _) in FRASES.items():
        c = []
        for f in sorted(glob.glob(f'{tomas}/{voz}-{k}-*.wav')):
            ok, dicho = oidos.get(pathlib.Path(f).name, [0, '?']); x = pulir(f); d = len(x) / SR; tr = palabras(x) if k.startswith('cuenta') else None
            if ok < .93 or d > .95 + len(texto) * .066 or tr and (len(tr) != 4 or max(b - a for a, b in tr) > .7 * SR): continue
            c.append((ok * 40 + min(entonacion(x), 20) - 4 * max(0, d - .4 - len(texto) * .05), f, x, tr))
        if not c:
            faltan.append(f'{voz}-{k}')
            if '--a-medias' not in sys.argv: continue
            for q in ([p + k[-1] for p in ('tres', 'dos', 'uno', 'arriba')] if k.startswith('cuenta') else [k]): pon(q, ultimo[:SR // 2] if k.startswith('cuenta') else ultimo)
            continue
        _, f, x, tr = max(c, key=lambda z: z[0]); ultimo = x
        print(voz, k, pathlib.Path(f).name, f'{len(x) / SR:.2f} s, {len(c)} buenas')
        if tr:
            for (a, b), p in zip(tr, ('tres', 'dos', 'uno', 'arriba')): pon(p + k[-1], recorta(x[max(0, a - 150):b + 500]))
        else: pon(k, x)
    y = np.concatenate(trozos); sf.write(f'{tomas}/{voz}-todo.wav', y, SR)
    mp3 = APP / f'voz-{voz}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'{tomas}/{voz}-todo.wav', '-b:a', '48k', '-map_metadata', '-1', '-fflags', '+bitexact', str(mp3)], check=True)
    voces[voz] = dict(archivo=mp3.name, huella=hashlib.sha256(mp3.read_bytes()).hexdigest()[:10], frases=sitio)
    print(f'{mp3.name}: {t:.0f} s, {mp3.stat().st_size / 1000:.0f} KB\n')
if faltan: print('SIN TOMA BUENA:', ', '.join(faltan))
(APP / 'voces.js').write_text(f"""// PostPedal 2. Copyright (C) 2026 Pablo Felip Monferrer. Licencia AGPL-3.0, con crédito visible (véase README.md).

// Lo genera voces/montar.py: dónde está cada frase en el audio de su voz, [inicio, duración] en segundos.
const VOCES = {{
""" + ',\n'.join(f"    {v}: {{\n        archivo: '{d['archivo']}', huella: '{d['huella']}', frases: {{\n" + ',\n'.join('            ' + ', '.join(f'{k}: [{a}, {b}]' for k, (a, b) in list(d['frases'].items())[i:i + 6]) for i in range(0, len(d['frases']), 6)) + '\n        }\n    }' for v, d in voces.items()) + """
};

if (typeof module !== 'undefined') module.exports = { VOCES };
""")
