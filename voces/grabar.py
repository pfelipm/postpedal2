"""Graba varias tomas de cada frase con Chatterbox (licencia MIT). Va en un entorno aparte: uv pip install chatterbox-tts 'setuptools<81'
  python voces/grabar.py <carpeta de tomas> <femenina|masculina> <referencia.wav> 0,1 [frase,frase]
La referencia es una locución de unos 8 s con garra; la de la app salió de la voz «sharvard» de Piper, con el tono más alto y más movido.
Después, montar.py elige las mejores tomas y prepara los audios de la app. Tarda unos 12 s por toma en un portátil sin tarjeta gráfica.
"""
import os, sys, warnings; warnings.filterwarnings('ignore')
import soundfile as sf, torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
from frases import FRASES

destino, voz, ref, tomas = sys.argv[1:5]
solo = sys.argv[5].split(',') if len(sys.argv) > 5 else FRASES
M = ChatterboxMultilingualTTS.from_pretrained(device='cpu')
M.prepare_conditionals(ref, exaggeration=.8)
for n in map(int, tomas.split(',')):
    for j, k in enumerate(FRASES):
        f = f'{destino}/{voz}-{k}-{n}.wav'
        if k not in solo or os.path.exists(f): continue
        texto, ex = FRASES[k]
        torch.manual_seed(1000 * n + j)
        x = M.generate(texto, language_id='es', exaggeration=ex + (.15 if n % 2 else 0), cfg_weight=.45 if n % 2 else .4, temperature=.8 if n < 2 else .7)
        sf.write(f, x.squeeze().numpy(), M.sr)
