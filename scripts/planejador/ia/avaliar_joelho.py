"""Gera segmentações fora do git para o teste de referências em joelhoAP.test.ts."""
import hashlib
import json
import sys
from pathlib import Path
from urllib.request import urlopen
from io import BytesIO

import numpy as np
import onnxruntime as ort
from PIL import Image

raiz = Path(__file__).resolve().parents[3]
pasta = Path(sys.argv[2])
pasta.mkdir(parents=True, exist_ok=True)
opcoes = ort.SessionOptions()
opcoes.intra_op_num_threads = opcoes.inter_op_num_threads = 1
modelo = ort.InferenceSession(sys.argv[1], opcoes)
manifesto = json.loads((raiz / 'docs/planejador/referencias/joelho-ap.json').read_text())
for i, registro in enumerate(manifesto['registros']):
    info = registro['imagem']
    origem = pasta / info['arquivo']
    dados = origem.read_bytes() if origem.exists() else urlopen(info['fonte'], timeout=60).read()
    if hashlib.sha256(dados).hexdigest() != info['sha256']:
        raise ValueError('Radiografia diferente da anotada: ' + origem.name)
    imagem = np.array(Image.open(BytesIO(dados)).convert('L'), dtype=np.float32) / 255
    if imagem.shape != (1024, 128):
        raise ValueError('Dimensões inesperadas: ' + origem.name)
    for recorte in ['', 'c']:
        # Mesma janela fixa de janelaAP, independente dos centros anotados.
        if recorte:
            imagem[:456] = imagem[648:] = 0
        mapas = modelo.run(['mapas'], {'imagem': imagem[None, None]})[0][0]
        t, f, fundo = mapas
        mascara = np.where((t > f) & (t > fundo), 0, np.where((f > t) & (f > fundo), 1, 2))
        mascara.astype(np.uint8).tofile(pasta / f'{i}{recorte}.bin')
