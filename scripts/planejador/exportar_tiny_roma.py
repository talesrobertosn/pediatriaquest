"""Exporta a inferência densa do Tiny RoMa v1 Outdoor. Execute fora do repositório."""
import hashlib
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

# O diretório de trabalho contém só os módulos originais necessários à inferência.
sys.path.insert(0, str(Path.cwd()))
from model import XFeatModel
from tiny import TinyRoMa


class Exportar(torch.nn.Module):
    def __init__(self):
        super().__init__()
        self.modelo = TinyRoMa(xfeat=XFeatModel(), exact_softmax=True)
        self.modelo.xfeat = torch.nn.ModuleList(self.modelo.xfeat)
        pesos = Path("tiny.pth")
        if hashlib.sha256(pesos.read_bytes()).hexdigest() != "3e2ac3481f754243eb3f5c8ea0358667561f1ce139c3edd03d7d21927ffba30c":
            raise ValueError("Pesos inesperados")
        self.modelo.load_state_dict(torch.load(pesos, map_location="cpu", weights_only=True))

    def forward(self, a, b):
        campo, certeza = self.modelo.match(a, b)
        return torch.cat([campo[:, :, :, 2:], certeza.unsqueeze(-1)], dim=-1)


if __name__ == "__main__":
    torch.set_num_threads(2)
    torch.manual_seed(42)
    modelo = Exportar().eval()
    a = torch.rand(1, 1, 320, 192)
    b = a.roll(10, 3)
    arquivo = "tiny-roma-v1.onnx"
    with torch.no_grad():
        torch.onnx.export(modelo, (a, b), arquivo, opset_version=17,
                          input_names=["origem", "destino"], output_names=["campo"])
        sessao = ort.InferenceSession(arquivo)
        convertido = sessao.run(None, {"origem": a.numpy(), "destino": b.numpy()})[0]
        np.testing.assert_allclose(convertido, modelo(a, b).numpy(), atol=0.001)
        print(hashlib.sha256(Path(arquivo).read_bytes()).hexdigest())
