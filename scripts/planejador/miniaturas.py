"""Converte as capturas PNG do planejador em WebP leves (miniaturas e apresentação).
Uso: python scripts/planejador/miniaturas.py <pasta-png> [saida=planejador/public/capturas]"""
import sys, pathlib
from PIL import Image

MAPA = {'quadril': 'quadril', 'joelho': 'panoramica', 'joelho-curto': 'joelho-curto', 'trauma': 'fratura', 'placa': 'placa',
        'hto': 'hto', 'alinhamento': 'atj', 'hexapode': 'hexapode', 'atlas-3d': 'ossos-3d', 'implantes': 'estudio',
        'aprender': 'aprender', 'inicio': 'inicio'}
origem = pathlib.Path(sys.argv[1]); saida = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else 'planejador/public/capturas')
saida.mkdir(parents=True, exist_ok=True)
for png in sorted(origem.glob('*.png')):
    nome = MAPA.get(png.stem, png.stem)
    im = Image.open(png).convert('RGB')
    grande = im.copy(); grande.thumbnail((1440, 900)); grande.save(saida / f'{nome}-grande.webp', 'WEBP', quality=80, method=6)
    im.thumbnail((960, 600)); im.save(saida / f'{nome}.webp', 'WEBP', quality=78, method=6)
    print(nome, (saida / f'{nome}.webp').stat().st_size // 1024, 'KB')
