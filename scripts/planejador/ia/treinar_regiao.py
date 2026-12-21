"""N17. Ajusta uma cabeça linear para seis regiões, com o ConvNeXt int8 congelado."""
import argparse
import hashlib
import io
import json
import zipfile
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import onnxruntime as ort
from onnx import helper as h, numpy_helper as nh
from PIL import Image

GRUPOS = ('quadril', 'joelho', 'tornozelo-pe', 'punho-mao', 'ombro', 'cotovelo')
BASE = '9171ba8880e6983475337bf0c09a7adb127ecc48d2425b5c89d56550148b3cc6'
CAMADA = '/0/head/flatten/Flatten_output_0'
RAIZ = Path(__file__).resolve().parents[3]


def entrada(dados, graz):
    with Image.open(io.BytesIO(dados)) as im:
        if graz:
            a = np.array(im)
            baixo, alto = np.percentile(a, [0.5, 99.5])
            im = Image.fromarray(np.clip((a - baixo) / max(1, alto - baixo) * 255, 0, 255).astype('uint8'))
        w, h = [max(1, round(x * 224 / max(im.size))) for x in im.size]
        quadrado = Image.new('RGB', (224, 224))
        quadrado.paste(im.convert('RGB').resize((w, h), Image.Resampling.LANCZOS), ((224-w)//2, (224-h)//2))
        x = (np.asarray(quadrado) / 255 - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        return x.transpose(2, 0, 1)[None].astype('float32')


def extrair(modelo, registros, fontes):
    modelo.graph.output.append(h.make_tensor_value_info(CAMADA, onnx.TensorProto.FLOAT, [1, 768]))
    op = ort.SessionOptions()
    op.intra_op_num_threads = op.inter_op_num_threads = 1
    sessao = ort.InferenceSession(modelo.SerializeToString(), op, providers=['CPUExecutionProvider'])
    del modelo.graph.output[-1]
    vetores, grupos = [], []
    for i, r in enumerate(registros):
        if r['origem'] in fontes:
            dados = fontes[r['origem']].read(r['arquivo'])
        else:
            fonte = r['url']
            if not fonte.startswith(('https://china.scidb.cn/download?fileId=', 'https://huggingface.co/datasets/amirmmahdavikia/pelviset/resolve/')):
                raise ValueError('Origem desconhecida no manifesto.')
            with urllib.request.urlopen(fonte, timeout=60) as resposta:
                dados = resposta.read()
        if hashlib.sha256(dados).hexdigest() != r['sha256']:
            raise ValueError(f"Imagem divergente no treino, posição {i}.")
        x = entrada(dados, r['origem'] == 'GRAZPEDWRI-DX')
        vetor, = sessao.run([CAMADA], {'images': x})
        vetores.append(vetor[0])
        grupos.append(GRUPOS.index(r['grupo']))
        if i % 50 == 0:
            print(i, 'de', len(registros), flush=True)
    return np.array(vetores, dtype=np.float64), np.array(grupos)
def ajustar(x, y, l2):
    # Mínimos quadrados regularizados, mesma contribuição total por classe.
    alvo = np.eye(len(GRUPOS))[y]
    amostra = len(x) / (len(GRUPOS) * np.bincount(y)[y])
    centro = np.average(x, 0, weights=amostra)
    z = x - centro
    escala = np.average(np.sum(z*z, axis=1), weights=amostra)
    zt = z.T * amostra
    peso = np.linalg.solve(zt @ z + l2 * escala * np.eye(x.shape[1]), zt @ alvo)
    return peso, -centro @ peso


def treinar(x, y, registros):
    # Cinco blocos. Agrupar números adjacentes do FracAtlas mantém séries próximas juntas.
    def bloco(r):
        if r['origem'] == 'FracAtlas':
            return int(Path(r['arquivo']).stem[3:]) // 25
        if r['origem'] == 'GRAZPEDWRI-DX':
            return int(r['arquivo'].split('_')[0])
        return int(r['sha256'][:8], 16)

    blocos = np.array([bloco(r) % 5 for r in registros])
    opcoes = []
    for l2 in (0.1, 0.3, 1., 3., 10.):
        pred = np.zeros((len(y), len(GRUPOS)))
        for bloco in range(5):
            treino = blocos != bloco
            w, b = ajustar(x[treino], y[treino], l2)
            pred[~treino] = x[~treino] @ w + b
        for escala in range(3, 41):
            p = np.exp((pred - pred.max(1, keepdims=True))*escala)
            p /= p.sum(1, keepdims=True)
            perda = -np.log(p[np.arange(len(y)), y]).mean()
            opcoes.append((float(perda), l2, escala, float((pred.argmax(1) == y).mean())))
    perda, l2, escala, acerto = min(opcoes)
    print(f'Validação cruzada interna {acerto:.2%}, perda {perda:.4f}, L2 {l2}, escala {escala}')
    w, b = ajustar(x, y, l2)
    return (w * escala).astype('float32'), (b * escala).astype('float32')


def exportar(modelo, peso, vies, destino):
    grafo = modelo.graph
    grafo.initializer.extend([nh.from_array(peso, 'peso_regioes'), nh.from_array(vies, 'vies_regioes')])
    grafo.node.extend([
        h.make_node('Gemm', [CAMADA, 'peso_regioes', 'vies_regioes'], ['logits_regioes']),
        h.make_node('Softmax', ['logits_regioes'], ['regioes'], axis=1),
    ])
    grafo.output.append(h.make_tensor_value_info('regioes', onnx.TensorProto.FLOAT, [1, len(GRUPOS)]))
    onnx.checker.check_model(modelo)
    onnx.save(modelo, destino)
    print('SHA-256', hashlib.sha256(destino.read_bytes()).hexdigest())


def conferir(registros, referencias):
    vistos = set()
    reservados = set()
    punhos = set()
    for manifesto in referencias.glob('*.json'):
        for registro in json.loads(manifesto.read_text())['registros']:
            im = registro['imagem']
            reservados.update((im.get('sha256'), im.get('sha256Salva'), im['arquivo'].removeprefix('fracatlas-')))
            if im['arquivo'].startswith('graz-'):
                punhos.update(im['arquivo'][5:].split('_')[:2])
    for r in registros:
        nome = Path(r['arquivo']).name
        if (r['sha256'] in vistos or r['sha256'] in reservados or nome in reservados
                or nome.replace('_image.jpg', '.jpg') in reservados):
            raise ValueError(f'Imagem repetida ou já reservada para teste ({nome}).')
        vistos.add(r['sha256'])
        if r['origem'] == 'GRAZPEDWRI-DX':
            chaves = nome.split('_')[:2]
            if punhos.intersection(chaves):
                raise ValueError(f'Identificador do GRAZ repetido ou reservado ({nome}).')
            punhos.update(chaves)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('modelo', type=Path, help='ONNX v1, sem alteração')
    p.add_argument('fracatlas', type=Path, help='FracAtlas.zip')
    p.add_argument('graz', type=Path, help='images_part1.zip')
    p.add_argument('destino', type=Path, help='Destino do ONNX v2, fora do git')
    args = p.parse_args()
    if args.destino.exists() or args.destino.resolve().is_relative_to(RAIZ):
        p.error('Escolha um arquivo novo fora do repositório.')
    if hashlib.sha256(args.modelo.read_bytes()).hexdigest() != BASE:
        p.error('O SHA-256 do modelo de origem diverge da v1.')
    docs = RAIZ / 'docs/planejador'
    registros = json.loads((docs / 'regiao-treino.json').read_text())
    conferir(registros, docs / 'referencias')
    modelo = onnx.load(args.modelo)
    with zipfile.ZipFile(args.fracatlas) as frac, zipfile.ZipFile(args.graz) as graz:
        x, y = extrair(modelo, registros, {'FracAtlas': frac, 'GRAZPEDWRI-DX': graz})
    peso, vies = treinar(x, y, registros)
    exportar(modelo, peso, vies, args.destino)


if __name__ == '__main__':
    main()
