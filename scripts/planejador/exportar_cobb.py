"""HRNet-W32 de smonizzzz, pesos int8 por canal e cálculo em ponto flutuante."""
from pathlib import Path
from hashlib import sha256
import sys

import numpy as np
import onnx
from onnx import helper, numpy_helper
import torch

for nome, soma in {
    "hrnet.py": "1abb4dbe55df9d032b432dee156723eda9ea44eed97ffbdb12bfd540cd9890a2",
    "best.pth": "96dd773c00167e8043487f9229485bcf9047d41c498329350aaf3f55d92781b5",
}.items():
    if sha256(Path(nome).read_bytes()).hexdigest() != soma:
        raise ValueError(f"Arquivo diferente do original aprovado: {nome}")

sys.path.insert(0, str(Path.cwd()))
from hrnet import build_model

torch.set_num_threads(1)
modelo = build_model().eval()
with torch.serialization.safe_globals([np._core.multiarray.scalar, np.dtype, np.dtypes.Float64DType, np.dtypes.Float32DType]):
    modelo.load_state_dict(torch.load("best.pth", map_location="cpu", weights_only=True)["model"])

with torch.no_grad():
    torch.onnx.export(modelo, torch.zeros(1, 3, 512, 512), "cobb.onnx", opset_version=17,
                      input_names=["imagem"], output_names=["angulos"], dynamo=False)

grafo = onnx.load("cobb.onnx")
nos = []
for peso in list(grafo.graph.initializer):
    a = numpy_helper.to_array(peso)
    if a.ndim not in (2, 4) or a.dtype != np.float32:
        continue
    escala = np.max(np.abs(a), axis=tuple(range(1, a.ndim))) / 127
    escala[escala == 0] = 1
    inteiro = np.rint(a / escala.reshape((-1,) + (1,) * (a.ndim - 1))).clip(-127, 127).astype(np.int8)
    origem = peso.name
    grafo.graph.initializer.remove(peso)
    nomes = []
    for sufixo, matriz in [("_int8", inteiro), ("_escala", escala), ("_zero", np.zeros_like(escala, dtype=np.int8))]:
        nomes.append(origem + sufixo)
        grafo.graph.initializer.append(numpy_helper.from_array(matriz, name=nomes[-1]))
    nos.append(helper.make_node("DequantizeLinear", nomes, [origem], axis=0))

for no in reversed(nos):
    grafo.graph.node.insert(0, no)
onnx.checker.check_model(grafo)
destino = Path("cobb-hrnet-v1.int8.onnx")
onnx.save(grafo, destino)
print(destino, destino.stat().st_size, sha256(destino.read_bytes()).hexdigest())
