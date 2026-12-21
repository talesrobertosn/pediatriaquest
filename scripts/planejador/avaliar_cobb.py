"""Comparar o HRNet no navegador com a referência geométrica de RouterNet (AASCE 2019)."""
import argparse
import csv
import io
import json
import subprocess
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from zipfile import ZipFile

import cv2
import numpy as np
import onnxruntime as ort

parser = argparse.ArgumentParser()
parser.add_argument("quantidade", type=int, nargs="?", default=30)
parser.add_argument("--inicio", type=int, default=1, help="Primeira posição do manifesto, a partir de 1")
parser.add_argument("--esticar", action="store_true", help="Repetir o redimensionamento direto do servidor do autor")
parser.add_argument("--fp32", action="store_true", help="Também executar o ONNX antes da quantização")
op = parser.parse_args()
if not 1 <= op.inicio <= 98 or not 1 <= op.quantidade <= 99 - op.inicio:
    parser.error("A série precisa caber nos 98 exames do manifesto.")

# Função original de RouterNet, 30f66d1. O arquivo conferido fica fora do repositório.
fonte = Path("cal_cobb.py").resolve()
if sha256(fonte.read_bytes()).hexdigest() != "79fac9bf9a8efb0aa9d2cff0e9c91e50e95a7026bfca1c754cd355e50d46c065":
    raise ValueError("A função de referência difere da versão avaliada.")
spec = spec_from_file_location("router", fonte)
router = module_from_spec(spec)
spec.loader.exec_module(router)

cv2.setNumThreads(1)
config = ort.SessionOptions()
config.intra_op_num_threads = config.inter_op_num_threads = 1
modelos = [ort.InferenceSession(arq, config, providers=["CPUExecutionProvider"])
           for arq in (["cobb-hrnet-v1.int8.onnx"] + (["cobb.onnx"] if op.fp32 else []))]

preparar = (Path(__file__).resolve().parents[2] / "src/planejador/nucleo/motor/cobbHrnet.ts").as_uri()
funcao = "prepararCobb" if op.esticar else "prepararAPCobb"
programa = f"""
import {{ {funcao} }} from '{preparar}'
import {{ readFileSync }} from 'node:fs'
const a = {funcao}(readFileSync(0), Number(process.argv[1]), Number(process.argv[2]))
process.stdout.write(new Uint8Array(a.buffer))
"""

def referencias(pontos, altura):
    # O upstream usa a altura para distinguir os dois tipos de S. A largura só serve ao desenho.
    angulos = np.asarray(router.cobb_angle_calc(pontos, np.zeros((altura, 1), np.uint8)))
    p = pontos.reshape(17, 4, 2)
    vetores = (p[:, 1] + p[:, 3] - p[:, 0] - p[:, 2]) / 2
    vetores /= np.linalg.norm(vetores, axis=1, keepdims=True)
    cossenos = vetores @ vetores.T
    matriz = np.degrees(np.arccos(np.clip(cossenos, 0, 1)))
    assert abs(matriz.max() - angulos[0]) < 0.001
    # Sensibilidade à inversão de esquerda e direita na anotação, sem excluir o exame.
    sem_sentido = np.degrees(np.arccos(np.clip(abs(cossenos), 0, 1))).max()
    # Ordenar geometricamente de cima a baixo. Os três trechos não garantem níveis anatômicos específicos.
    i, j = sorted(np.unravel_index(matriz.argmax(), matriz.shape))
    meios = (pontos[::2] + pontos[1::2]) / 2
    inferior = router.is_S(meios) and meios[2*i, 1] + meios[2*j, 1] >= altura
    ordem = angulos[[2, 1, 0] if inferior else [1, 0, 2]]
    return [matriz.max(), sem_sentido, *ordem]

def avaliar(amostra):
    nome = amostra["name"]
    dados = rx.read(nome)
    assert sha256(dados).hexdigest() == amostra["raw_sha256"]
    imagem = cv2.imdecode(np.frombuffer(dados, np.uint8), cv2.IMREAD_GRAYSCALE)
    h, w = imagem.shape
    assert (w, h) == (amostra["width"], amostra["height"])
    arquivo = raiz + "dataset/MICCAI_98_Annotations/" + Path(nome).stem + "_corner.pts"
    pontos = np.loadtxt(io.BytesIO(ref.read(arquivo)))
    tensor = subprocess.run(["node", "--input-type=module", "-e", programa, str(w), str(h)],
                            input=imagem.tobytes(), stdout=subprocess.PIPE, check=True)
    x = np.frombuffer(tensor.stdout, np.float32).reshape(1, 3, 512, 512)
    saidas = np.concatenate([modelo.run(["angulos"], {"imagem": x})[0][0] for modelo in modelos])
    return [nome, *referencias(pontos, h), *saidas]

def resumo(a):
    def exibir(nome, erros):
        print(nome, "MAE, mediana e pior erro", erros.mean(), np.median(erros), erros.max())
    pred = a[:, 5:8]
    exibir("Maior curva int8", abs(pred.max(axis=1) - a[:, 0]))
    exibir("Sensibilidade a marcos invertidos", abs(pred.max(axis=1) - a[:, 1]))
    print("MAE por ordem vertical", abs(pred - a[:, 2:5]).mean(axis=0))
    if op.fp32:
        exibir("Maior curva FP32", abs(a[:, 8:].max(axis=1) - a[:, 0]))
        exibir("Variação pela quantização", abs(pred - a[:, 8:]))

modo = "direto" if op.esticar else "proporcional"
with ZipFile("rx.zip") as rx, ZipFile("ref.zip") as ref, open(f"avaliacao-{modo}-{op.inicio}.csv", "w", newline="") as saida:
    raiz = ref.namelist()[0]
    amostras = json.loads(ref.read(raiz + "manifest.json"))["samples"]
    escritor = csv.writer(saida)
    escritor.writerow(["arquivo", "referencia", "sem_sentido", "superior", "intermediaria", "inferior",
                       "prox8", "principal8", "lombar8"] + (["prox", "principal", "lombar"] if op.fp32 else []))
    resultados = []
    for amostra in amostras[op.inicio - 1:op.inicio - 1 + op.quantidade]:
        linha = avaliar(amostra)
        escritor.writerow(linha)
        saida.flush()
        resultados.append(linha[1:])
    resumo(np.array(resultados))
