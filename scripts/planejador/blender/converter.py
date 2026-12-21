"""
Converte os PNGs do Blender em WebP para o planejador e grava o manifesto usado pelo app.
  metal: RGBA como veio (fundo transparente)
  rx:    branco puro com alfa = absorção (1 − intensidade transmitida), como o metal no RX
Uso: python -I converter.py pasta_do_lote planejador/public/implantes src/planejador/ui/implantes-manifesto.json
"""
import json, os, sys
from PIL import Image

lote, destino, manifesto_saida = sys.argv[1:4]
os.makedirs(destino, exist_ok=True)
man = json.load(open(os.path.join(lote, 'manifesto.json'), encoding='utf8'))
saida = {}
total = 0
for chave, it in sorted(man.items()):
    novo = dict(it)
    for modo in ('metal', 'rx'):
        png = Image.open(os.path.join(lote, it[modo]))
        if modo == 'metal':
            img = png.convert('RGBA')
            qualidade = 88
        else:
            cinza = png.convert('L')
            alfa = cinza.point(lambda v: 255 - v)
            branco = Image.new('L', cinza.size, 255)
            img = Image.merge('RGBA', (branco, branco, branco, alfa))
            qualidade = 80
        nome = it[modo].replace('.png', '.webp')
        caminho = os.path.join(destino, nome)
        img.save(caminho, 'WEBP', quality=qualidade, alpha_quality=90, method=6)
        total += os.path.getsize(caminho)
        novo[modo] = nome
    saida[chave] = {k: (round(v, 3) if isinstance(v, float) else v) for k, v in novo.items() if k != 'pxPorMm'}
json.dump(saida, open(manifesto_saida, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
print(len(saida), 'peças;', round(total / 1024 / 1024, 2), 'MB')
