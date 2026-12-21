"""Imagens da página de entrada do ultrassom (#/ultrassom, 04/12/2026): recorta os prints do simulador e grava em
public/ultrassom/hub/*.webp.

Os prints saem de scripts/capturar_telas.mjs com o roteiro scripts/ultrassom/prints_hub.mjs (PASTA_HUB=<pasta>):
  node scripts/capturar_telas.mjs /ultrassom/ombro hub --roteiro scripts/ultrassom/prints_hub.mjs --pasta <pasta>
e, para patologia, Doppler e manobra, das capturas do celular (2x, mais nítidas) da etapa G:
  g-calcificacao-tela-cel.png, g-doppler-doppler-cel.png, g-gaveta-manobra-cel.png.

Uso: python3 scripts/ultrassom/hub_imagens.py <prints do hub> <prints da etapa G> <prints da etapa D>
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "public" / "ultrassom" / "hub"
REGIOES = ["ombro", "cotovelo", "punho", "mao", "quadril", "coxa", "joelho", "perna", "tornozelo", "pe",
           "quadril-bebe", "pescoco", "abdome", "pelve", "efast", "obstetricia"]


def gravar(im: Image.Image, nome: str, largura: int | None = None, qualidade: int = 80) -> None:
    im = im.convert("RGB")
    if largura and im.width > largura:
        im = im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS)
    destino = SAIDA / f"{nome}.webp"
    im.save(destino, "WEBP", quality=qualidade, method=6)
    print(f"{destino.relative_to(RAIZ)}  {im.width}x{im.height}  {destino.stat().st_size / 1024:.0f} KB")


def main() -> None:
    hub, etapa_g = Path(sys.argv[1]), Path(sys.argv[2])
    SAIDA.mkdir(parents=True, exist_ok=True)
    # O simulador inteiro (sem a sombra do pop-up em volta) e uma versão menor para o celular.
    tela = Image.open(hub / "tela-ombro-ultrassom.png").crop((24, 20, 1416, 880))
    gravar(tela, "tela", qualidade=82)
    gravar(tela, "tela-960", largura=960, qualidade=80)
    # Prévia para as redes e para a página pública (Open Graph pede 1200x630 em JPEG).
    previa = tela.resize((1200, round(tela.height * 1200 / tela.width)), Image.LANCZOS)
    topo = (previa.height - 630) // 2
    previa.crop((0, topo, 1200, topo + 630)).convert("RGB").save(SAIDA / "previa.jpg", "JPEG", quality=84, optimize=True, progressive=True)
    # O transdutor no ombro em 3D (o miolo da tela, entre os painéis).
    gravar(Image.open(hub / "tela-ombro.png").crop((372, 130, 840, 600)), "transdutor")
    gravar(Image.open(hub / "modo-ultrassom.png"), "monitor-ultrassom")
    gravar(Image.open(hub / "modo-juntos.png"), "monitor-juntos")
    gravar(Image.open(hub / "modo-ilustracao.png"), "monitor-ilustracao")
    # A agulha na bolsa subacromial: o monitor do print da etapa D (ag-ombro-injetar-pc.png), pasta no 3º argumento.
    if len(sys.argv) > 3:
        gravar(Image.open(Path(sys.argv[3]) / "ag-ombro-injetar-pc.png").crop((846, 360, 1388, 790)), "agulha")
    for r in REGIOES:
        gravar(Image.open(hub / f"regiao-{r}.png"), f"regiao-{r}", largura=480, qualidade=78)
    # Patologia: o derrame do joelho (recesso suprapatelar com líquido anecoico), da etapa E (prints-E, pasta irmã da G).
    gravar(Image.open(etapa_g.parent / "prints-E" / "pat-joelho-tela-pc.png").crop((843, 216, 1389, 760)), "patologia", largura=760)
    gravar(Image.open(etapa_g / "g-doppler-doppler-cel.png").crop((48, 228, 734, 914)), "doppler", largura=760)
    gravar(Image.open(etapa_g / "g-gaveta-manobra-pc.png").crop((843, 219, 1389, 656)), "manobra", largura=760)


if __name__ == "__main__":
    main()
