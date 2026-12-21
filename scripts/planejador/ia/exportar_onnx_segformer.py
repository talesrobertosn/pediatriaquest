"""
Exporta um SegFormer do Hugging Face (ex.: amirmmahdavikia/pelvitect-seg) para ONNX, em fp32 e int8, para o
provedor "Rede no aparelho" do Medir sozinho (onnxruntime-web) e para o avaliar_ia.py.

Os pesos ficam FORA do repositório (padrão /Users/talesroberto/oq-ia/modelos). Nenhum peso vai para o git.

Uso (no Mac, com o venv de /Users/talesroberto/oq-ia; no PC, qualquer Python com torch + transformers):
  nice -n 10 python -I scripts/planejador/ia/exportar_onnx_segformer.py \
      --pasta /Users/talesroberto/oq-ia/modelos/pelvitect-seg --saida /Users/talesroberto/oq-ia/modelos/pelvitect-seg.onnx

Gera <saida> (fp32) e <saida sem .onnx>.int8.onnx (pesos em int8, quantização dinâmica), com entrada
`pixel_values` [1, 3, 512, 512] (RGB normalizado pela média e desvio do ImageNet) e saída `logits` [1, C, 128, 128].
"""
import argparse
import os

import torch
from transformers import SegformerForSemanticSegmentation


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument('--pasta', required=True, help='pasta do modelo baixado (snapshot do Hugging Face)')
    ap.add_argument('--saida', required=True)
    ap.add_argument('--lado', type=int, default=512)
    a = ap.parse_args()

    torch.set_num_threads(2)  # o Mac tem 8 GB: sem disputar a máquina
    m = SegformerForSemanticSegmentation.from_pretrained(a.pasta).eval()

    class SoLogits(torch.nn.Module):
        def __init__(self, base):
            super().__init__()
            self.base = base

        def forward(self, pixel_values):
            return self.base(pixel_values=pixel_values).logits

    x = torch.zeros(1, 3, a.lado, a.lado)
    torch.onnx.export(SoLogits(m), (x,), a.saida, input_names=['pixel_values'], output_names=['logits'], opset_version=17,
                      do_constant_folding=True, dynamo=False)
    print('fp32:', a.saida, round(os.path.getsize(a.saida) / 1e6, 1), 'MB')

    from onnxruntime.quantization import QuantType, quantize_dynamic
    q = a.saida[:-5] + '.int8.onnx'
    # só MatMul/Gemm: a quantização de Conv quebra no onnxruntime 1.19 e pesa pouco no SegFormer
    quantize_dynamic(a.saida, q, weight_type=QuantType.QUInt8, op_types_to_quantize=['MatMul', 'Gemm'])
    print('int8:', q, round(os.path.getsize(q) / 1e6, 1), 'MB')


if __name__ == '__main__':
    main()
