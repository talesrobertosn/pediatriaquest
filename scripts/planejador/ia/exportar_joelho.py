"""Exporta a U-Net do projeto Bone-Segmentation-and-Knee-Alignment-Analysis. Sem baixar código."""
import hashlib, sys
from pathlib import Path
import torch
from torch import nn

class DoubleConv(nn.Module):
    def forward(self, x):
        return self.conv(x)

class UNet(nn.Module):
    def forward(self, x):
        saltos = []
        for camada in self.downs:
            x = camada(x)
            saltos.append(x)
            x = self.pool(x)
        x = self.bottleneck(x)
        for i in range(0, len(self.ups), 2):
            x = self.ups[i](x)
            x = self.ups[i + 1](torch.cat((saltos.pop(), x), dim=1))
        return self.final_conv(x)

if __name__ == '__main__':
    torch.set_num_threads(1)
    peso = Path(sys.argv[1])
    if hashlib.sha256(peso.read_bytes()).hexdigest() != 'b52fa3b001c4bb9a189b521a57475b5f879db258dfc6db34b5f04804af9becb4':
        raise ValueError('Arquivo de pesos inesperado.')
    with torch.serialization.safe_globals([(UNet, 'model.UNet'), (DoubleConv, 'model.DoubleConv'), set, nn.ModuleList, nn.MaxPool2d, nn.Sequential, nn.Conv2d, nn.BatchNorm2d, nn.ReLU, nn.ConvTranspose2d]):
        modelo = torch.load(peso, map_location='cpu', weights_only=True).eval()
    torch.onnx.export(modelo, torch.zeros(1, 1, 1024, 128), sys.argv[2], opset_version=17, input_names=['imagem'], output_names=['mapas'])
    import numpy as np
    import onnxruntime as ort

    opcoes = ort.SessionOptions()
    opcoes.intra_op_num_threads = 1
    opcoes.inter_op_num_threads = 1
    sessao = ort.InferenceSession(sys.argv[2], opcoes)
    imagem = torch.linspace(0, 1, 1024 * 128).reshape(1, 1, 1024, 128)
    with torch.no_grad():
        esperado = modelo(imagem).numpy()
    obtido = sessao.run(None, {'imagem': imagem.numpy()})[0]
    np.testing.assert_allclose(obtido, esperado, rtol=1e-4, atol=1e-4)
    print('Conversão conferida. Maior diferença absoluta:', np.abs(esperado - obtido).max())
