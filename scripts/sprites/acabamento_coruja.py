"""Rodar depois dos recortes normais e natalinos da coruja, antes de luz_bichos.py.
Mantém intactas a grade do PixelLab e a transparência de cada pose.
"""
from pathlib import Path
from PIL import Image

PASTA = Path(__file__).resolve().parents[2] / "public/pixel/mascote"
# Capuz petróleo, penas em ardósia, rosto marfim e bordado âmbar.
CORES = {
    "060303":"120f1d", "262729":"142538", "494a52":"185151", "55555b":"226965",
    "2e3d4c":"163345", "6f6566":"427b79", "463d43":"314356", "38343a":"203045",
    "7d7883":"628799", "8e8687":"82a6ac", "99979f":"a2bbbf", "b6b5bb":"c5d4d2",
    "d5d4d7":"e7ded1", "ebe9ea":"fff2d8", "4a2311":"562335", "341a10":"35152a",
    "785f4f":"a05c31", "957963":"c2843e", "a77f57":"e9a442", "dbb78f":"ffe694",
    "bb9571":"ffc857", "c68b42":"ffb633", "e8d47f":"ffbe2e", "e0ac5f":"ffae27",
}
PALETA = {tuple(bytes.fromhex(a)):tuple(bytes.fromhex(b)) for a,b in CORES.items()}


def acabamento(img):
    base = img.convert("RGBA")
    out = base.copy()
    for y in range(base.height):
        for x in range(base.width):
            r,g,b,a = base.getpixel((x,y))
            if not a:
                continue
            cor = PALETA.get((r,g,b),(r,g,b))
            # Luz nas penas voltadas para cima, sombra na aba sobre o rosto.
            if y % 32 and (r,g,b) in ((73,74,82),(85,85,91),(125,120,131)):
                acima = base.getpixel((x,y-1))[:3]
                if acima in ((6,3,3),(38,39,41),(30,23,28)):
                    cor = (62,153,146) if r < 100 else (155,191,205)
            if (r,g,b) == (235,233,234) and y % 32 < 31:
                if base.getpixel((x,y+1))[:3] in ((38,39,41),(74,35,17),(52,26,16),(6,3,3)):
                    cor = (230,186,133)
            out.putpixel((x,y), (*cor,a))
    # As duas cores da íris servem de âncora mesmo durante o voo.
    for y in range(1,base.height-1):
        for x in range(1,base.width-1):
            if base.getpixel((x,y))[:3] not in ((232,212,127),(224,172,95)):
                continue
            if base.getpixel((x,y+1))[:3] != (235,233,234):
                continue
            if base.getpixel((x,y-1))[:3] in ((38,39,41),(235,233,234)):
                out.putpixel((x,y-1),(31,19,31,255))
                out.putpixel((x,y+1),(153,81,30,255))
    # O bico ocupa três pixels entre as bochechas marfim.
    for y in range(1,base.height-1):
        for x in range(2,base.width-2):
            if base.getpixel((x,y))[:3] != (73,74,82):
                continue
            if all(base.getpixel((x+i,y+1))[:3] == (235,233,234) for i in (-1,1)):
                if base.getpixel((x,y+1))[:3] == (56,52,58):
                    out.putpixel((x,y),(255,177,49,255))
                    out.putpixel((x,y+1),(146,63,22,255))
    # Filete de ouro no capuz e broche de turquesa. Ancorados na trama,
    # acompanham a cabeça e deixam livres as poses com objetos na frente.
    for y in range(2, base.height - 1):
        for x in range(1, base.width - 2):
            if x % 44 > 41 or not 2 <= y % 32 <= 28:
                continue
            trio = [base.getpixel((x+i, y))[:3] for i in range(3)]
            if trio == [(73,74,82), (73,74,82), (187,149,113)]:
                out.putpixel((x+1,y),(76,182,162,255))
                out.putpixel((x+2,y),(255,227,127,255))
            if trio == [(165,108,51), (224,172,95), (198,139,66)]:
                out.putpixel((x+1,y),(89,238,207,255))
                out.putpixel((x+2,y),(24,129,128,255))
    return out


if __name__ == "__main__":
    for nome in ("coruja-nova","coruja-poses"):
        for sufixo in ("","-natal"):
            caminho = PASTA / f"{nome}{sufixo}.png"
            acabamento(Image.open(caminho)).save(caminho, optimize=True)
