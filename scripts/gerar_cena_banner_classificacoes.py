"""Cenário "HD-2D" do banner das Classificações na página inicial: o gabinete do ortopedista à luz de vela, no fim de
tarde (09/12/2026).

Arte original feita por código: nada baixado, nada gerado por IA, nenhum personagem de terceiros. Cada pixel sai das
funções abaixo. A cena é pintada em pixel art (400 x 160), camada por camada, e depois montada em 3x com a luz
calculada por pixel, na mesma técnica do gabinete de anatomia (scripts/gerar_cena_atlas.py):
- o negatoscópio antigo (caixa de luz de latão) aceso na parede, com duas radiografias presas por clipes (um fêmur
  proximal com o traço de uma fratura do colo e um tornozelo com o traço oblíquo da fíbula); é a fonte de luz fria,
  azul-esbranquiçada, que banha a parede, as lombadas e o tampo da mesa;
- uma lamparina de latão (à esquerda da mesa) e uma vela em cima da pilha de livros (à direita): luz quente, com a
  borda em faixas, que se mistura com a fria no centro;
- a janela em arco com o céu do fim de tarde e o feixe de sol baixo, com poeira, entrando pela esquerda;
- profundidade de campo (a estante e a janela da esquerda desfocadas), bloom, mapeamento de tom, correção de cor,
  vinheta e grão.

Composição para a interface (o banner tem um véu de pergaminho nos ~48% da esquerda, onde fica o texto, e três cartões
em leque pousados na mesa entre ~58% e ~95% da largura, da metade da altura para baixo):
- a esquerda (x < 192) é calma, clara-média e de pouco contraste: parede de pedra quente, lambri, estante desfocada;
- o tampo da mesa entre x 232 e 384, y 88 a 146, é um mata-borrão de feltro verde liso e legível, sem objeto em cima;
  os objetos (lamparina, atlas aberto, tinteiro, úmero, goniômetro, livros e vela) ficam nas bordas desse espaço;
- o negatoscópio fica na parede entre x 254 e 346 (63–87% da largura), y 6 a 68 (4–43% da altura), inteiro acima
  dos cartões;
- nada essencial nos 8% de baixo (y > 147).
Gera em public/pixel/inicio/: banner-classificacoes.webp (1200 x 480) e banner-classificacoes-600.webp (600 x 240).
Uso: python3 scripts/gerar_cena_banner_classificacoes.py
"""
from __future__ import annotations

import math
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

PASTA = Path(__file__).resolve().parents[1] / "public" / "pixel" / "inicio"
W, H, ESC = 400, 160, 3

# Pontos de referência da cena (em pixels da arte).
NEGA = (254, 6, 346, 68)  # caixa inteira do negatoscópio (x0, y0, x1, y1)
PAINEL = (259, 12, 341, 61)  # área luminosa (as duas telas)
FILMES = ((261, 15, 38, 44), (303, 15, 37, 44))  # x, y, largura, altura de cada radiografia
LAMPARINA = (201.0, 80.0)  # chama da lamparina
VELA = (389.5, 83.0)  # chama da vela sobre os livros
JANELA = (138, 10, 180, 66)
PAREDE_CHAO = 112  # onde a parede encontra o assoalho (só aparece à esquerda da mesa)
MESA_FUNDO, MESA_FRENTE = 86, 146  # borda de trás e da frente do tampo
FELTRO = ((240, 92, 374), (233, 141, 383))  # (x esq, y, x dir) da borda de trás e da frente do mata-borrão


@lru_cache(maxsize=None)
def _hexa(c: str) -> tuple:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexa(c: str) -> np.ndarray:
    return np.array(_hexa(c), dtype=np.float32)


def misturar(a: str, b: str, t: float) -> np.ndarray:
    return hexa(a) * (1 - t) + hexa(b) * t


def hash01(x: int, y: int, s: int = 0) -> float:
    return (((int(x) * 73856093) ^ (int(y) * 19349663) ^ (s * 83492791)) & 0xFFFF) / 65535


class Camada:
    """Uma camada de pixel art RGBA (float 0..1) com pincéis simples."""

    def __init__(self) -> None:
        self.c = np.zeros((H, W, 4), dtype=np.float32)

    def p(self, x, y, cor, a: float = 1.0) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H and a > 0:
            rgb = hexa(cor) if isinstance(cor, str) else np.asarray(cor, dtype=np.float32)
            base = self.c[y, x]
            na = a + base[3] * (1 - a)
            if na > 0:
                base[:3] = (rgb * a + base[:3] * base[3] * (1 - a)) / na
            base[3] = na

    def ret(self, x0, y0, w, h, cor, a: float = 1.0) -> None:
        for y in range(int(y0), int(y0 + h)):
            for x in range(int(x0), int(x0 + w)):
                self.p(x, y, cor, a)

    def mapa(self, mascara: np.ndarray, rgb: np.ndarray, a: float = 1.0) -> None:
        """Pinta de uma vez os pixels da máscara com as cores (H x W x 3) do mapa."""
        m = mascara.astype(bool)
        al = self.c[:, :, 3]
        na = a + al * (1 - a)
        cor = np.broadcast_to(rgb, (H, W, 3))
        novo = (cor * a + self.c[:, :, :3] * al[:, :, None] * (1 - a)) / np.maximum(na, 1e-6)[:, :, None]
        self.c[m, :3] = novo[m]
        self.c[m, 3] = na[m]

    def elipse(self, cx, cy, rx, ry, cores, luz=(-0.6, -0.8), granulado: float = 0.0, a: float = 1.0) -> None:
        lx, ly = luz
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx, dy = (x - cx) / max(rx, 0.5), (y - cy) / max(ry, 0.5)
                if dx * dx + dy * dy <= 1.0:
                    k = dx * lx + dy * ly + (hash01(x, y, 3) - 0.5) * granulado
                    if isinstance(cores, str):
                        cor = cores
                    elif len(cores) >= 5:
                        cor = cores[0] if k > 0.6 else cores[1] if k > 0.2 else cores[2] if k > -0.2 else cores[3] if k > -0.6 else cores[4]
                    else:
                        cor = cores[0] if k > 0.38 else cores[1] if k > -0.2 else cores[2]
                    self.p(x, y, cor, a)

    def disco(self, cx, cy, r, cores, luz=(-0.6, -0.8), granulado: float = 0.4) -> None:
        self.elipse(cx, cy, r, r, cores, luz, granulado)

    def linha(self, x0, y0, x1, y1, cor, a: float = 1.0) -> None:
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        vistos = set()
        for i in range(n + 1):
            t = i / max(n, 1)
            x, y = int(round(x0 + (x1 - x0) * t)), int(round(y0 + (y1 - y0) * t))
            if (x, y) not in vistos:
                vistos.add((x, y))
                self.p(x, y, cor, a)

    def poligono(self, pts, cor, a: float = 1.0) -> None:
        ys = [p[1] for p in pts]
        n = len(pts)
        for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
            inter = []
            for i in range(n):
                x0, y0 = pts[i]
                x1, y1 = pts[(i + 1) % n]
                if (y0 <= y < y1) or (y1 <= y < y0):
                    inter.append(x0 + (y - y0) * (x1 - x0) / (y1 - y0))
            inter.sort()
            for k in range(0, len(inter) - 1, 2):
                for x in range(int(math.ceil(inter[k] - 0.01)), int(math.floor(inter[k + 1] + 0.01)) + 1):
                    self.p(x, y, cor, a)

    def osso(self, x0, y0, x1, y1, r0, r1=None, cores=None, luz=(-0.8, -0.5)) -> None:
        """Cápsula afilada sombreada (ossos longos, tubos de latão, velas): 3 a 5 tons."""
        r1 = r0 if r1 is None else r1
        cores = cores or OSSO
        vx, vy = x1 - x0, y1 - y0
        comp2 = vx * vx + vy * vy or 1e-6
        rm = max(r0, r1)
        for y in range(int(min(y0, y1) - rm) - 1, int(max(y0, y1) + rm) + 2):
            for x in range(int(min(x0, x1) - rm) - 1, int(max(x0, x1) + rm) + 2):
                t = max(0.0, min(1.0, ((x - x0) * vx + (y - y0) * vy) / comp2))
                px, py = x0 + vx * t, y0 + vy * t
                r = r0 + (r1 - r0) * t
                d = math.hypot(x - px, y - py)
                if d <= r + 0.3:
                    nx, ny = ((x - px) / d, (y - py) / d) if d > 1e-3 else (0.0, 0.0)
                    k = (nx * luz[0] + ny * luz[1]) * min(1.0, d / max(r, 0.5))
                    if len(cores) >= 5:
                        cor = cores[0] if k > 0.55 else cores[1] if k > 0.15 else cores[2] if k > -0.25 else cores[3] if k > -0.6 else cores[4]
                    else:
                        cor = cores[0] if k > 0.3 else cores[1] if k > -0.35 else cores[2]
                    self.p(x, y, cor)

    def contornar(self, cor: str, a: float = 1.0) -> None:
        alfa = self.c[:, :, 3] > 0.5
        viz = np.zeros_like(alfa)
        viz[1:] |= alfa[:-1]
        viz[:-1] |= alfa[1:]
        viz[:, 1:] |= alfa[:, :-1]
        viz[:, :-1] |= alfa[:, 1:]
        borda = viz & ~alfa
        self.c[borda, :3] = hexa(cor)
        self.c[borda, 3] = a


def ruido(seed: int, escala: int, w: int = W, h: int = H) -> np.ndarray:
    """Ruído suave 0..1 (valores aleatórios ampliados com interpolação)."""
    g = np.random.default_rng(seed)
    pequeno = g.random((h // escala + 2, w // escala + 2)).astype(np.float32)
    img = Image.fromarray((pequeno * 255).astype(np.uint8)).resize((w + escala * 2, h + escala * 2), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32)[:h, :w] / 255


def ruido_veio(seed: int, ex: int, ey: int) -> np.ndarray:
    """Ruído esticado (veio da madeira): ex e ey são as escalas em x e em y."""
    g = np.random.default_rng(seed)
    pequeno = g.random((H // ey + 2, W // ex + 2)).astype(np.float32)
    img = Image.fromarray((pequeno * 255).astype(np.uint8)).resize((W + ex * 2, H + ey * 2), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32)[:H, :W] / 255


GY, GX = np.mgrid[0:H, 0:W].astype(np.float32)  # grade da pixel art

# ─────────────────────────────── Materiais (albedo; a luz vem na montagem) ───────────────────────────────
OSSO = ("#f6eed6", "#e2d4b0", "#c4b08a", "#9a8462", "#6e5a40")
LATAO = ("#fff0b0", "#f2cf7a", "#c8963a", "#8a5c22", "#5a3a14")
MOGNO = ("#9a5634", "#7a4026", "#5e2e1a", "#44200f", "#2c1408")
CARVALHO = ("#b4824e", "#9a6a40", "#74482a", "#5a3820", "#3e2614")
PERGAMINHO = ("#fbf3df", "#ead9b2", "#d4bf90", "#a88c60")
CERA = ("#fbf3e4", "#ece0c4", "#d2bf9a", "#8e7656")
LIVROS = [("#8a2e30", "#5a1c20"), ("#2e5a40", "#1e3a26"), ("#2c3a5e", "#1c2642"), ("#7a4c2a", "#4a2e18"),
          ("#9a7430", "#64481c"), ("#4a3030", "#2a1a1a"), ("#5e3e62", "#3c2440"), ("#14655e", "#0b3a35"),
          ("#8a5a3a", "#563820")]
OURO = "#e0b85a"
VERDETE = "#14655e"


def livro_em_pe(c: Camada, x: int, base: int, larg: int, alt: int, cores, seed: int) -> None:
    """Livro de pé: lombada arredondada (3 tons), nervos dourados, rótulo e a borda escura da sombra."""
    claro, escuro = cores
    meio = misturar(claro, escuro, 0.45)
    for k in range(larg):
        tom = misturar(claro, "#ffffff", 0.14) if k == 0 and larg > 2 else claro if k < larg * 0.5 else meio if k < larg - 1 else escuro
        c.ret(x + k, base - alt, 1, alt, tom)
    for fy in (base - alt + 2, base - 3):
        c.ret(x, fy, larg, 1, OURO, 0.85)
    if hash01(x, base, seed) > 0.45 and alt > 12:
        c.ret(x, base - alt + 5, larg, 1, OURO, 0.55)
        c.ret(x, base - alt + 7, larg, 1, OURO, 0.55)
    if alt > 10 and larg > 2:
        c.ret(x + 1, base - alt // 2 - 1, max(1, larg - 2), 3, "#1a1210" if hash01(x, seed) > 0.5 else "#d8bf88", 0.7)
    c.ret(x, base - alt, larg, 1, misturar(claro, "#ffffff", 0.25))
    if hash01(x, alt, seed + 4) > 0.7:  # lombada gasta: couro esfolado na quina
        c.p(x + larg - 1, base - alt + 1, "#c8a878", 0.6)


def livro_deitado(c: Camada, x: int, base: int, larg: int, alt: int, cores, folhas_dir: bool = True) -> None:
    """Livro deitado (pilha): a lombada voltada para a frente, nervos e as folhas claras na ponta."""
    claro, escuro = cores
    for j in range(alt):
        tom = misturar(claro, "#ffffff", 0.2) if j == 0 else claro if j < alt - 1 else escuro
        c.ret(x, base - alt + j, larg, 1, tom)
    for k in range(3, larg - 3, 5):
        c.ret(x + k, base - alt, 1, alt, OURO, 0.55)
    if alt >= 4:
        c.ret(x + larg // 2 - 3, base - alt + 1, 6, alt - 2, "#d8bf88", 0.55)
    fx = x + larg - 2 if folhas_dir else x
    for j in range(alt):
        c.ret(fx, base - alt + j, 2, 1, "#efe2c0" if j % 2 == 0 else "#cbb68a")


# ─────────────────────────────── Parede, janela e estante (o fundo) ───────────────────────────────
def parede() -> Camada:
    """Parede de pedra quente (cantaria) em cima e lambri de madeira com almofadas embaixo; viga do teto."""
    c = Camada()
    n = ruido(11, 9)
    n2 = ruido(12, 3)
    # Pedras em fiadas alternadas, cada uma com o seu tom, quina de luz em cima e sombra embaixo.
    alt_fiada = 9
    rgb = np.zeros((H, W, 3), dtype=np.float32)
    tons = [hexa(t) for t in ("#b89670", "#a88660", "#c0a078", "#9c7c58", "#b08e68")]
    junta = hexa("#6e5238")
    for y in range(0, 64):
        f = y // alt_fiada
        yy = y % alt_fiada
        for x in range(W):
            larg = 15 + (f % 3) * 2
            xx = (x + (f % 2) * 8 + f * 3) % larg
            bloco = (x + (f % 2) * 8 + f * 3) // larg
            if yy == 0 or xx == 0:
                cor = junta
            else:
                cor = tons[int(hash01(bloco, f, 7) * len(tons))].copy()
                if yy == 1 or xx == 1:
                    cor = cor * 1.1
                elif yy == alt_fiada - 1 or xx == larg - 1:
                    cor = cor * 0.84
                cor = cor * (0.9 + 0.2 * n[y, x]) * (0.95 + 0.1 * n2[y, x])
                if hash01(x, y, 9) > 0.985:  # poros e lascas
                    cor = cor * 0.75
            rgb[y, x] = cor
    c.mapa(GY < 64, rgb)
    # Rachaduras finas e manchas de umidade.
    for (x0, y0, comp, s) in ((60, 8, 14, 1), (226, 20, 10, 2), (352, 4, 8, 3), (110, 40, 9, 4)):
        x, y = x0, y0
        for k in range(comp):
            c.p(x, y, "#5a4430", 0.7)
            x += 1 if hash01(k, s, 1) > 0.4 else 0
            y += 1
    # Viga do teto.
    veio = ruido_veio(12, 16, 1)
    for y in range(0, 5):
        for x in range(W):
            c.p(x, y, MOGNO[3] if veio[y, x] < 0.5 else MOGNO[2])
    c.ret(0, 4, W, 1, MOGNO[1])
    c.ret(0, 5, W, 1, "#1a0c08", 0.6)
    # Moldura (cimalha) do lambri.
    c.ret(0, 62, W, 3, CARVALHO[1])
    c.ret(0, 62, W, 1, CARVALHO[0])
    c.ret(0, 64, W, 1, CARVALHO[3])
    c.ret(0, 65, W, 1, "#1e0e08", 0.7)
    # Lambri: tábuas verticais com veio e almofadas em relevo.
    veio2 = ruido_veio(13, 2, 18)
    for y in range(66, PAREDE_CHAO):
        for x in range(W):
            v = veio2[y, x]
            c.p(x, y, CARVALHO[2] if v > 0.6 else CARVALHO[3] if v > 0.3 else "#4e3018")
    for x0 in range(3, W, 28):
        c.ret(x0, 70, 23, 34, CARVALHO[3])
        c.ret(x0, 70, 23, 1, CARVALHO[4])
        c.ret(x0, 70, 1, 34, CARVALHO[4])
        c.ret(x0 + 1, 103, 23, 1, CARVALHO[1])
        c.ret(x0 + 23, 71, 1, 33, CARVALHO[1])
        for y in range(73, 101):
            for x in range(x0 + 3, min(W, x0 + 20)):
                c.p(x, y, CARVALHO[2] if veio2[y, x] > 0.45 else CARVALHO[3])
        c.ret(x0 + 3, 73, 17, 1, CARVALHO[1])
        c.ret(x0 + 3, 100, 17, 1, CARVALHO[4])
    c.ret(0, 106, W, 6, CARVALHO[3])
    c.ret(0, 106, W, 1, CARVALHO[1])
    return c


def janela() -> tuple[Camada, Camada]:
    """Janela em arco com o céu do fim de tarde, o sol baixo e telhados; cortina presa. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = JANELA
    cx = (x0 + x1) / 2
    raio = (x1 - x0) / 2

    def dentro(x, y, folga=0.0):
        if y < y0 + raio:
            return math.hypot(x - cx, y - (y0 + raio)) <= raio - folga
        return x0 + folga <= x <= x1 - folga and y <= y1 - folga

    nv = ruido(9, 5)
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            if dentro(x, y, 2):
                t = (y - y0) / (y1 - y0)
                cor = misturar("#7a6aa8", "#f0a878", min(1, t * 1.4)) if t < 0.7 else misturar("#f0a878", "#ffd89a", (t - 0.7) / 0.3)
                e.p(x, y, cor)
                # Nuvens compridas, iluminadas por baixo.
                if nv[y, x] - 0.5 - abs(t - 0.45) * 0.6 > 0:
                    e.p(x, y, "#ffc8a0" if nv[y, x] > 0.68 else "#d890a0", 0.7)
    sx, sy = x0 + 27, y1 - 12
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            d = math.hypot(x - sx, y - sy)
            if dentro(x, y, 2) and d < 16:
                e.p(x, y, "#ffe0a0", (1 - d / 16) ** 2 * 0.85)
            if dentro(x, y, 2) and d < 3.2:
                e.p(x, y, "#fff8e0")
    # Telhados e uma torre ao longe.
    for x in range(x0, x1 + 1):
        alt = y1 - 7 + int(2 * math.sin(x * 0.7)) + (-7 if 147 < x < 151 else 0) + (-3 if 166 < x < 172 else 0)
        for y in range(alt, y1 + 1):
            if dentro(x, y, 2):
                e.p(x, y, "#7a4a58" if y == alt else "#5a3446")
    e.p(149, y1 - 15, "#5a3446")
    # Moldura, caixilhos e peitoril.
    for y in range(y0 - 2, y1 + 3):
        for x in range(x0 - 2, x1 + 3):
            if dentro(x, y, -2) and not dentro(x, y, 2):
                c.p(x, y, CARVALHO[2] if (y > y0 + raio or x > cx) else CARVALHO[1])
    c.ret(int(cx), y0 + 2, 1, y1 - y0 - 2, CARVALHO[2])
    for yy in (y0 + 24, y0 + 42):
        c.ret(x0 + 2, yy, x1 - x0 - 3, 1, CARVALHO[2])
    c.ret(x0 - 4, y1 + 2, x1 - x0 + 9, 2, CARVALHO[0])
    c.ret(x0 - 3, y1 + 4, x1 - x0 + 7, 1, "#1a0e08", 0.6)
    # Cortina de linho cru presa à esquerda (pregas em 4 tons).
    for y in range(y0 - 4, y1 + 16):
        aperto = max(0, 1 - abs(y - (y0 + 34)) / 26) * 4
        for x in range(x0 - 8, x0 + 4):
            if x - (x0 - 8) > 11 - aperto:
                continue
            prega = math.sin(x * 1.4 + (y * 0.08 if y > y0 + 34 else 0))
            c.p(x, y, "#e6d2a8" if prega > 0.5 else "#cdb488" if prega > 0 else "#a88e66" if prega > -0.5 else "#86704e")
        if abs(y - (y0 + 34)) < 2:
            c.ret(x0 - 8, y, 9, 1, "#9a6a3a")
    c.ret(x0 - 10, y0 - 6, x1 - x0 + 18, 1, LATAO[2])
    c.disco(x0 - 10, y0 - 6, 1.3, (LATAO[1], LATAO[2], LATAO[3]))
    c.disco(x1 + 8, y0 - 6, 1.3, (LATAO[1], LATAO[2], LATAO[3]))
    return c, e


def estante_esquerda() -> Camada:
    """Estante alta da esquerda (fica desfocada e calma): livros, caixas, um globo pequeno e rolos de papel."""
    c = Camada()
    x0, x1, topo = 12, 124, 8
    c.ret(x0, topo, x1 - x0, PAREDE_CHAO - topo, "#3a2414")
    for (lx, w) in ((x0, 4), (x1 - 4, 4), (x0 + 56, 3)):
        c.ret(lx, topo, w, PAREDE_CHAO - topo, CARVALHO[1])
        c.ret(lx, topo, 1, PAREDE_CHAO - topo, CARVALHO[0])
        c.ret(lx + w - 1, topo, 1, PAREDE_CHAO - topo, CARVALHO[3])
    c.ret(x0 - 3, topo - 3, x1 - x0 + 6, 4, CARVALHO[1])
    c.ret(x0 - 3, topo - 3, x1 - x0 + 6, 1, CARVALHO[0])
    g = np.random.default_rng(23)
    for i, py in enumerate((32, 56, 80, 104)):
        for (a, b) in ((x0 + 4, x0 + 56), (x0 + 59, x1 - 4)):
            x = a + 1
            while x < b - 2:
                r = g.random()
                livre = b - 1 - x
                if r < 0.12 and livre > 12:
                    for k in range(3):
                        livro_deitado(c, x, py - k * 3, 11 - k, 3, LIVROS[int(g.random() * len(LIVROS))])
                    x += 12
                elif r < 0.18 and livre > 8:
                    x += 3 + int(g.random() * 3)
                elif r < 0.22 and livre > 10:
                    c.ret(x, py - 7, 9, 7, "#6a4a30")
                    c.ret(x, py - 7, 9, 1, "#8a6a48")
                    c.ret(x + 3, py - 4, 3, 2, LATAO[2])
                    x += 10
                else:
                    larg = min(2 + int(g.random() * 3), livre)
                    if larg < 2:
                        break
                    livro_em_pe(c, x, py, larg, 12 + int(g.random() * 8), LIVROS[int(g.random() * len(LIVROS))], i)
                    x += larg
        c.ret(x0 + 2, py, x1 - x0 - 4, 3, CARVALHO[1])
        c.ret(x0 + 2, py, x1 - x0 - 4, 1, CARVALHO[0])
        c.ret(x0 + 2, py + 3, x1 - x0 - 4, 1, "#1a0e08", 0.5)
    # Em cima: um globo e rolos de papel num pote.
    c.disco(x0 + 20, topo - 9, 5, ("#7ab0a0", "#4a8478", "#2a5a52"), granulado=0.3)
    c.linha(x0 + 15, topo - 9, x0 + 25, topo - 9, "#c8a050", 0.6)
    c.ret(x0 + 18, topo - 4, 5, 2, LATAO[2])
    for k, (dx, alt) in enumerate(((0, 9), (3, 12), (6, 8))):
        c.ret(x0 + 80 + dx, topo - 3 - alt, 3, alt, PERGAMINHO[1])
        c.ret(x0 + 80 + dx, topo - 3 - alt, 1, alt, PERGAMINHO[0])
    c.ret(x0 + 78, topo - 7, 12, 4, "#7a5a3a")
    return c


def chao() -> Camada:
    """Assoalho de tábuas em perspectiva (aparece à esquerda da mesa), com um tapete gasto."""
    c = Camada()
    veio = ruido_veio(31, 18, 1)
    for y in range(PAREDE_CHAO, H):
        t = (y - PAREDE_CHAO) / (H - PAREDE_CHAO)
        for x in range(W):
            u = (x - 170) / (1 + t * 1.6)  # tábuas convergindo para o fundo
            tab = int(math.floor(u / 9))
            borda = (u / 9 - tab) < 0.08
            base = ["#8a5a36", "#7a4e2e", "#946440", "#80522f"][tab % 4]
            cor = misturar(base, "#3a2012", 0.15 + 0.25 * veio[y, x])
            if borda:
                cor = hexa("#2e1a0e")
            c.p(x, y, cor)
    # Tapete com barra e franja (bem dentro da área calma).
    for y in range(126, H):
        t = (y - 126) / 34
        a, b = 20 - t * 14, 150 + t * 10
        for x in range(int(a), int(b)):
            u, v = (x - a) / (b - a), t
            barra = u < 0.06 or u > 0.94 or v < 0.08
            motivo = (int(u * 18) + int(v * 6)) % 3 == 0
            cor = "#a85a3a" if barra else ("#7a3a2e" if motivo else "#8e4632")
            if barra and (x + y) % 3 == 0:
                cor = "#d8a860"
            c.p(x, y, cor)
    return c


def estante_direita() -> Camada:
    """Estante de tratados à direita do negatoscópio (cortada pela borda), lombadas uma a uma."""
    c = Camada()
    x0, x1, topo = 352, 404, 0
    c.ret(x0, topo, x1 - x0, MESA_FUNDO - topo, "#2a180c")
    c.ret(x0, topo, 4, MESA_FUNDO, CARVALHO[1])
    c.ret(x0, topo, 1, MESA_FUNDO, CARVALHO[0])
    c.ret(x0 + 3, topo, 1, MESA_FUNDO, CARVALHO[3])
    g = np.random.default_rng(41)
    for i, py in enumerate((22, 46, 70)):
        x = x0 + 5
        while x < x1:
            r = g.random()
            if r < 0.1:
                for k in range(3):
                    livro_deitado(c, x, py - k * 3, 12 - k, 3, LIVROS[int(g.random() * len(LIVROS))], folhas_dir=False)
                x += 13
                continue
            larg = 3 + int(g.random() * 3)
            alt = 14 + int(g.random() * 6)
            if g.random() < 0.1:
                for j in range(alt - 1):  # livro inclinado
                    c.ret(x + j // 5, py - 1 - j, larg, 1, LIVROS[i * 2 % len(LIVROS)][0])
                    c.p(x + j // 5 + larg - 1, py - 1 - j, LIVROS[i * 2 % len(LIVROS)][1])
                x += larg + alt // 5 + 1
            else:
                livro_em_pe(c, x, py, larg, alt, LIVROS[int(g.random() * len(LIVROS))], i + 7)
                x += larg
        c.ret(x0 + 3, py, x1 - x0, 3, CARVALHO[1])
        c.ret(x0 + 3, py, x1 - x0, 1, CARVALHO[0])
        c.ret(x0 + 3, py + 3, x1 - x0, 1, "#0a0604", 0.6)
    return c


def quadro_mao() -> Camada:
    """Quadrinho com a prancha de uma mão (ossos do carpo e falanges a nanquim) entre a janela e o negatoscópio."""
    c = Camada()
    x0, y0, w, h = 206, 16, 30, 38
    c.ret(x0, y0, w, h, CARVALHO[2])
    c.ret(x0, y0, w, 1, CARVALHO[0])
    c.ret(x0, y0, 1, h, CARVALHO[1])
    c.ret(x0 + w - 1, y0, 1, h, CARVALHO[4])
    c.ret(x0, y0 + h - 1, w, 1, CARVALHO[4])
    c.ret(x0 + 2, y0 + 2, w - 4, h - 4, LATAO[2])
    c.ret(x0 + 3, y0 + 3, w - 6, h - 6, PERGAMINHO[1])
    for y in range(y0 + 3, y0 + h - 3):  # papel amarelado nas bordas
        for x in range(x0 + 3, x0 + w - 3):
            borda = min(x - x0 - 3, x0 + w - 4 - x, y - y0 - 3, y0 + h - 4 - y)
            if borda < 2 or hash01(x, y, 2) > 0.93:
                c.p(x, y, PERGAMINHO[2], 0.6)
    tinta = "#5a3a22"
    cx, base = x0 + w // 2 + 1, y0 + h - 8
    # Rádio e ulna entrando por baixo, o carpo em pedrinhas, metacarpos e falanges com as juntas marcadas.
    c.linha(cx - 2, base + 4, cx - 2, base + 1, tinta)
    c.linha(cx + 2, base + 4, cx + 2, base + 1, tinta)
    for (dx, dy) in ((-2, 0), (0, 0), (2, 0), (-1, -1), (1, -1), (-3, -1), (3, -1)):
        c.p(cx + dx, base + dy, "#7a5232")
    dedos = ((-3.6, -0.36, 6, (4, 3, 0)), (-1.6, -0.12, 7, (5, 3, 2)), (0.2, 0.0, 7, (5, 4, 2)), (1.9, 0.12, 7, (5, 3, 2)),
             (3.4, 0.26, 6, (4, 3, 2)))
    for i, (dx, ang, meta, falanges) in enumerate(dedos):
        if i == 0:  # polegar: sai de lado, mais curto
            xa, ya, ang = cx - 3, base - 1, -0.85
        else:
            xa, ya = cx + dx * 0.7, base - 2
        for seg, comp in enumerate((meta,) + falanges if i else (4, 3, 3)):
            if comp == 0:
                continue
            xb, yb = xa + math.sin(ang) * comp, ya - math.cos(ang) * comp
            c.linha(xa, ya, xb, yb, tinta)
            c.p(xb, yb, "#8a5a32")
            xa, ya = xb + math.sin(ang) * 0.9, yb - math.cos(ang) * 0.9
    c.ret(x0 + 5, y0 + h - 5, w - 10, 1, "#7a6a5a", 0.5)  # legenda (traço sem letras)
    # Prego e fio.
    c.linha(x0 + 4, y0, cx, y0 - 6, "#3a2a1a", 0.8)
    c.linha(x0 + w - 5, y0, cx, y0 - 6, "#3a2a1a", 0.8)
    c.p(cx, y0 - 6, LATAO[1])
    return c


# ─────────────────────────────── O negatoscópio e as radiografias ───────────────────────────────
def _sdf_capsula(u, v, x0, y0, x1, y1, r0, r1):
    vx, vy = x1 - x0, y1 - y0
    t = np.clip(((u - x0) * vx + (v - y0) * vy) / (vx * vx + vy * vy), 0, 1)
    return np.hypot(u - (x0 + vx * t), v - (y0 + vy * t)) - (r0 + (r1 - r0) * t)


def _sdf_elipse(u, v, cx, cy, rx, ry):
    return (np.hypot((u - cx) / rx, (v - cy) / ry) - 1) * min(rx, ry)


def _osso_rx(sdf, trab, cortical=1.3):
    """Densidade de um osso na radiografia: cortical clara na borda, esponjosa com trabéculas no miolo."""
    dentro = np.clip(0.5 - sdf, 0, 1)
    borda = np.exp(-((sdf + cortical * 0.6) / cortical) ** 2)
    return dentro * (0.5 + 0.18 * trab) + borda * dentro * 0.45


def filme_femur(w: int, h: int) -> np.ndarray:
    """Radiografia do quadril (AP): ilíaco, acetábulo, cabeça e colo do fêmur (com o traço de fratura subcapital),
    trocânteres e a diáfise com o canal medular. Devolve a densidade 0..1 (osso claro)."""
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    trab = ruido(71, 2, w, h)
    mole = np.clip(1 - np.abs(u - 22) / 22, 0, 1) ** 0.6 * 0.22 + 0.05  # partes moles da coxa
    mole += np.clip(0.5 - _sdf_elipse(u, v, 6, 4, 18, 12) / 6, 0, 1) * 0.06
    # Ilíaco e acetábulo (a asa sai do topo à esquerda), ramo púbico e forame obturado.
    ilio = np.minimum(_sdf_elipse(u, v, 5, 2, 15, 9.5), _sdf_capsula(u, v, 2, 20, 12, 24, 4, 3))
    ilio = np.minimum(ilio, _sdf_capsula(u, v, 0, 30, 8, 26, 2.6, 2.2))
    forame = _sdf_elipse(u, v, 4, 26, 3.5, 3.0)
    ilio = np.maximum(ilio, -forame)
    ilio = np.maximum(ilio, -(np.hypot(u - 15, v - 15.5) - 7.0))  # o encaixe do acetábulo (espaço articular)
    d_ilio = _osso_rx(ilio, trab, 1.0) * 0.62
    # Cabeça, colo, trocânteres e diáfise.
    cabeca = _sdf_elipse(u, v, 15, 15.5, 6.2, 6.0)
    colo = _sdf_capsula(u, v, 16, 17, 25, 24, 3.6, 4.2)
    troc_maior = _sdf_elipse(u, v, 28.5, 22, 4.6, 5.5)
    troc_menor = _sdf_elipse(u, v, 20.5, 31.5, 2.2, 2.0)
    diafise = _sdf_capsula(u, v, 25.5, 26, 23.5, h + 4, 5.6, 4.8)
    femur = np.minimum.reduce([cabeca, colo, troc_maior, troc_menor, diafise])
    d_fem = _osso_rx(femur, trab)
    canal = _sdf_capsula(u, v, 25, 34, 23.5, h + 4, 2.2, 2.0)
    d_fem -= np.clip(0.5 - canal, 0, 1) * 0.22
    # Linha de Shenton (o arco do colo com o ramo) já sai da forma; o teto do acetábulo fica mais denso.
    teto = np.abs(np.hypot(u - 15, v - 15.5) - 7.4) < 0.8
    d_ilio += (teto & (v < 15) & (u < 22)) * 0.3
    # Fratura do colo (subcapital): uma fresta escura, levemente angulada.
    linha = np.abs((u - 19.5) * 0.85 + (v - 17.5) * 0.55) < 0.55
    d_fem = np.where(linha & (colo < 0.5), d_fem * 0.35, d_fem)
    dens = np.maximum(mole, np.maximum(d_ilio, d_fem) + mole * 0.5)
    return np.clip(dens, 0, 1)


def filme_tornozelo(w: int, h: int) -> np.ndarray:
    """Radiografia do tornozelo (AP): tíbia com o plafond e o maléolo medial, fíbula com o traço oblíquo acima da
    sindesmose, tálus encaixado na pinça e os ossos do tarso embaixo. Devolve a densidade 0..1."""
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    trab = ruido(72, 2, w, h)
    mole = np.clip(1 - np.abs(u - 19) / 17, 0, 1) ** 0.7 * 0.2 + 0.05
    alarga = np.clip((v - 13) / 18, 0, 1)
    meia = 4.8 + 4.6 * alarga * alarga * (3 - 2 * alarga)  # a diáfise abre em sino até a metáfise
    tibia = np.abs(u - 18.4 - alarga * 0.6) - meia
    malm = _sdf_capsula(u, v, 9.5, 28, 9.0, 35.5, 2.6, 1.8)
    tibia = np.minimum(tibia, malm)
    tibia = np.maximum(tibia, v - 32.2)  # corta no plafond (a linha da articulação)
    tibia = np.minimum(tibia, np.maximum(malm, -(u - 7.5)))
    d_tib = _osso_rx(tibia, trab)
    d_tib -= np.clip(0.5 - _sdf_capsula(u, v, 17.5, -8, 18.1, 16, 2.0, 2.6), 0, 1) * 0.2
    fibula = np.minimum(_sdf_capsula(u, v, 29.5, -6, 30.5, 30, 2.2, 2.6), _sdf_elipse(u, v, 30.6, 34.5, 3.0, 5.0))
    d_fib = _osso_rx(fibula, trab, 0.9)
    traco = np.abs((u - 30) * 0.7 - (v - 24) * 0.7) < 0.5  # oblíquo, de baixo-medial para cima-lateral
    d_fib = np.where(traco & (fibula < 0.5), d_fib * 0.3, d_fib)
    talus = np.minimum(_sdf_elipse(u, v, 19.5, 38.2, 8.6, 5.0), _sdf_capsula(u, v, 15, 40, 24, 41, 3.4, 3.4))
    talus = np.maximum(talus, -(v - 33.6) * 1.0 + 0.0 * u)  # domo logo abaixo do plafond (espaço articular)
    d_tal = _osso_rx(talus, trab)
    tarso = np.minimum(_sdf_elipse(u, v, 13, 45.5, 6, 3.2), _sdf_elipse(u, v, 25, 46, 6.5, 3.5))
    d_tar = _osso_rx(tarso, trab) * 0.8
    sobrepos = np.clip(d_tib + d_fib * 0.6, 0, 1.1)  # tíbia e fíbula se sobrepõem na sindesmose
    dens = np.maximum.reduce([sobrepos, d_fib, d_tal, d_tar]) + mole * 0.5
    return np.clip(np.maximum(dens, mole), 0, 1)


def negatoscopio() -> tuple[Camada, Camada]:
    """O negatoscópio de parede: caixa esmaltada verde-escura, moldura de latão com parafusos, duas telas de vidro
    leitoso (a luz fluorescente com faixas), as radiografias presas por clipes, o interruptor, a luz-piloto, o fio
    e as mãos-francesas. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = NEGA
    px0, py0, px1, py1 = PAINEL
    # Mãos-francesas de ferro na parede, por baixo.
    for bx in (x0 + 10, x1 - 12):
        c.ret(bx, y1, 2, 8, "#2a2622")
        c.linha(bx, y1 + 7, bx - 5, y1 + 1, "#2a2622")
        c.p(bx, y1 + 1, "#5a5650")
    # Caixa esmaltada (vista de leve por cima: um friso de topo) e a sombra dela na parede.
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            k = hash01(x, y, 5)
            cor = "#2e5a52" if y < y0 + 2 else "#24473f" if k > 0.25 else "#1e3c36"
            c.p(x, y, cor)
    c.ret(x0, y0, x1 - x0 + 1, 1, "#4a8478")
    c.ret(x0, y0, 1, y1 - y0, "#3a6e64")
    c.ret(x1, y0, 1, y1 - y0 + 1, "#122a26")
    # Esmalte lascado nas quinas (o ferro escuro aparece).
    for (lx, ly) in ((x0 + 1, y0 + 3), (x1 - 2, y0 + 1), (x0 + 2, y1 - 2), (x1 - 1, y1 - 4), (x0 + 40, y0 + 1)):
        c.p(lx, ly, "#3a2e26")
        c.p(lx + 1, ly, "#4a3a2e", 0.7)
    # Moldura de latão em volta das telas, com bisel de 4 tons e parafusos.
    for y in range(py0 - 3, py1 + 4):
        for x in range(px0 - 3, px1 + 4):
            if px0 - 1 <= x <= px1 + 1 and py0 - 1 <= y <= py1 + 1:
                continue
            dx = min(x - (px0 - 3), (px1 + 3) - x)
            dy = min(y - (py0 - 3), (py1 + 3) - y)
            topo_esq = (y - (py0 - 3)) < 1 or (x - (px0 - 3)) < 1
            baixo_dir = ((py1 + 3) - y) < 1 or ((px1 + 3) - x) < 1
            cor = LATAO[1] if topo_esq else LATAO[3] if baixo_dir else LATAO[2]
            if min(dx, dy) == 1:
                cor = LATAO[3] if topo_esq or (y < py0 or x < px0) else LATAO[1]
            if hash01(x, y, 6) > 0.9:
                cor = misturar(cor if isinstance(cor, str) else "#c8963a", "#6a8a5a", 0.35)  # azinhavre
            c.p(x, y, cor)
    # Divisória central entre as duas telas.
    meio = (px0 + px1) // 2
    c.ret(meio - 1, py0 - 1, 3, py1 - py0 + 3, LATAO[2])
    c.ret(meio - 1, py0 - 1, 1, py1 - py0 + 3, LATAO[1])
    c.ret(meio + 1, py0 - 1, 1, py1 - py0 + 3, LATAO[3])
    for (sx, sy) in ((px0 - 2, py0 - 2), (px1 + 2, py0 - 2), (px0 - 2, py1 + 2), (px1 + 2, py1 + 2), (meio, py0 - 2), (meio, py1 + 2)):
        c.p(sx, sy, LATAO[0])
        c.p(sx + 1, sy + 1 if sy < py1 else sy, LATAO[4])
    # Placa do fabricante no friso de cima (latão liso, sem letras) e a grade de ventilação.
    c.ret(meio - 9, y0 + 1, 18, 3, LATAO[2])
    c.ret(meio - 9, y0 + 1, 18, 1, LATAO[1])
    c.ret(meio - 8, y0 + 2, 16, 1, LATAO[3], 0.6)
    for k in range(6):
        c.ret(x0 + 5 + k * 3, y0 + 2, 2, 1, "#0e1e1a")
        c.ret(x1 - 22 + k * 3, y0 + 2, 2, 1, "#0e1e1a")
    # Prateleirinha de baixo com o interruptor de alavanca e a luz-piloto.
    c.ret(x0 + 2, y1 - 3, x1 - x0 - 3, 1, "#3a6e64")
    c.ret(x1 - 14, y1 - 3, 6, 3, LATAO[3])
    c.ret(x1 - 14, y1 - 3, 6, 1, LATAO[1])
    c.linha(x1 - 11, y1 - 3, x1 - 10, y1 - 6, "#d8d0c0")
    c.p(x1 - 10, y1 - 6, "#ffffff")
    c.disco(x1 - 5, y1 - 2, 1.2, ("#ff8a6a", "#d83a2a", "#7a1a10"), granulado=0)
    e.p(x1 - 5, y1 - 2, "#ff7a50", 0.9)
    # Fio de pano trançado descendo até atrás da mesa.
    xf, yf = x1 - 3, y1 + 1
    for k in range(22):
        xx = xf + 3 * math.sin(k / 22 * math.pi) + k * 0.15
        c.p(xx, yf + k, "#3a2a22")
        if k % 2 == 0:
            c.p(xx, yf + k, "#6a5040")
    # Telas leitosas (emissivas) e as radiografias.
    tubos = ruido(81, 4)
    for y in range(py0, py1 + 1):
        for x in range(px0, px1 + 1):
            if meio - 1 <= x <= meio + 1:
                continue
            t = (y - py0) / (py1 - py0)
            faixa = 0.93 + 0.07 * math.cos((y - py0) / (py1 - py0) * math.pi * 6)  # os tubos atrás do vidro
            br = (0.86 + 0.14 * math.sin(t * math.pi)) * faixa * (0.96 + 0.06 * tubos[y, x])
            e.p(x, y, hexa("#e4f0ff") * br)
    for i, (fx, fy, fw, fh) in enumerate(FILMES):
        dens = filme_femur(fw, fh) if i == 0 else filme_tornozelo(fw, fh)
        curva = ruido(90 + i, 6, fw, fh)
        for j in range(fh):
            for k in range(fw):
                x, y = fx + k, fy + j
                if not (px0 <= x <= px1 and py0 <= y <= py1) or meio - 1 <= x <= meio + 1:
                    continue
                d = float(dens[j, k])
                # Película: base azulada quase preta; o osso deixa passar a luz (fica claro).
                transm = 0.03 + 0.78 * d ** 1.35
                cor = misturar("#060c16", "#c4d8ec", min(1.0, transm)) * (0.92 + 0.12 * curva[j, k])
                # Borda da película (o corte e o canto meio levantado, mais escuro).
                if k == 0 or k == fw - 1 or j == fh - 1:
                    cor = cor * 0.6 + hexa("#26384a") * 0.4
                if (fw - 1 - k) + j < 4 and i == 0:
                    cor = cor * 0.55
                e.p(x, y, cor)
        # Clipes de mola presos na moldura de cima.
        for cxk in (fx + 6, fx + fw - 8):
            c.ret(cxk, py0 - 3, 4, 5, "#1a1a1e")
            c.ret(cxk, py0 - 3, 4, 1, "#6a6a72")
            c.ret(cxk + 1, py0 - 5, 2, 2, "#9a9aa2")
            c.p(cxk + 1, py0 - 5, "#e0e0e8")
            c.ret(cxk, py0 + 1, 4, 1, "#0a0a0e")
    return c, e


# ─────────────────────────────── A mesa e o que está nela ───────────────────────────────
def borda_esq(y: float) -> float:
    """Borda esquerda do tampo (a mesa é vista de cima, em perspectiva)."""
    return 166 - (y - MESA_FUNDO) * 0.32


def feltro_lim(y: float) -> tuple[float, float]:
    (a0, yb, b0), (a1, yf, b1) = FELTRO
    t = (y - yb) / (yf - yb)
    return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t


def mesa() -> Camada:
    """A escrivaninha de nogueira escura: tampo com veio, filete de marchetaria, mata-borrão de feltro verde com
    cantoneiras de couro gravadas a ouro, marcas de uso, a quina da frente e as gavetas com puxadores de latão."""
    c = Camada()
    veio = ruido_veio(51, 34, 1)
    veio2 = ruido_veio(52, 9, 1)
    n = ruido(53, 6)
    for y in range(MESA_FUNDO, MESA_FRENTE):
        t = (y - MESA_FUNDO) / (MESA_FRENTE - MESA_FUNDO)
        a = borda_esq(y)
        for x in range(int(a), W):
            v = veio[y, x] * 0.6 + veio2[y, int(x * 0.5)] * 0.4
            ondas = math.sin(x * 0.06 + v * 9 + y * 0.35)  # nó e veio ondulado
            cor = MOGNO[1] if ondas > 0.55 else MOGNO[2] if ondas > -0.2 else "#52281a" if ondas > -0.7 else MOGNO[3]
            cor = misturar(cor, "#000000", 0.12 * (1 - t)) if isinstance(cor, str) else cor
            c.p(x, y, cor)
            if hash01(x, y, 11) > 0.992:  # riscos e furinhos de uso
                c.p(x, y, "#a86a40", 0.6)
        # Junta das tábuas do tampo.
        if y in (101, 124):
            for x in range(int(a) + 1, W):
                c.p(x, y, "#2a1208", 0.55)
    # Filete de marchetaria claro a 3 px da borda.
    for y in range(MESA_FUNDO + 3, MESA_FRENTE - 2):
        c.p(borda_esq(y) + 4, y, "#c89058", 0.75)
    c.ret(int(borda_esq(MESA_FUNDO + 3)) + 4, MESA_FUNDO + 3, W, 1, "#c89058", 0.6)
    c.ret(int(borda_esq(MESA_FRENTE - 3)) + 4, MESA_FRENTE - 3, W, 1, "#c89058", 0.75)
    # Marcas de copo e uma mancha velha de tinta perto do tinteiro.
    for (cx, cy, r) in ((180, 99, 4), (217, 140, 3)):
        for ang in range(0, 360, 6):
            if hash01(ang, cx, 1) > 0.35:
                c.p(cx + r * 1.4 * math.cos(math.radians(ang)), cy + r * 0.55 * math.sin(math.radians(ang)), "#2a1208", 0.45)
    c.elipse(236, 95.5, 3, 1.1, "#1a1020", a=0.55)
    # Mata-borrão de feltro verde (o lugar dos cartões).
    (a0, yb, b0), (a1, yf, b1) = FELTRO
    fel_n = ruido(61, 2)
    fel_m = ruido(62, 14)
    for y in range(yb - 2, yf + 3):
        a, b = feltro_lim(y)
        for x in range(int(a) - 2, int(b) + 3):
            dentro = a <= x <= b and yb <= y <= yf
            if not dentro:  # moldura de couro escuro
                c.p(x, y, "#3a1c10" if (y < yb or x < a) else "#24100a")
                continue
            k = fel_n[y, x] * 0.55 + fel_m[y, x] * 0.45
            cor = "#1e5a4a" if k > 0.62 else "#195244" if k > 0.45 else "#16493c" if k > 0.3 else "#133f34"
            c.p(x, y, cor)
            if hash01(x, y, 21) > 0.994:  # fiapos e poeira no feltro
                c.p(x, y, "#3a7a6a", 0.4)
    # Desgaste: a área mais usada do feltro um pouco mais clara e lisa (onde se escreve).
    for y in range(yb + 14, yf - 8):
        a, b = feltro_lim(y)
        for x in range(int(a) + 30, int(b) - 30):
            d = ((x - (a + b) / 2) / ((b - a) / 2 - 30)) ** 2 + ((y - (yb + yf) / 2) / 16) ** 2
            if d < 1:
                c.p(x, y, "#3a7a6a", 0.12 * (1 - d))
    # Cantoneiras de couro com friso de ouro.
    for (cx, cy, sx, sy) in ((a0, yb, 1, 1), (b0, yb, -1, 1), (a1, yf, 1, -1), (b1, yf, -1, -1)):
        for j in range(0, 10):
            for k in range(0, 10 - j):
                x, y = cx + sx * k, cy + sy * j
                cor = "#6a2e1a" if (j + k) < 8 else "#4a1e10"
                if j + k == 8:
                    cor = OURO
                c.p(x, y, cor)
        c.p(cx + sx * 2, cy + sy * 2, "#8a4a2a")
    # Quina da frente (moldura boleada) e gavetas.
    for y in range(MESA_FRENTE, MESA_FRENTE + 4):
        j = y - MESA_FRENTE
        a = borda_esq(MESA_FRENTE) - 1
        for x in range(int(a), W):
            tom = ("#b06a3e", MOGNO[0], MOGNO[2], MOGNO[3])[j]
            c.p(x, y, tom)
            if j == 1 and hash01(x, y, 12) > 0.9:
                c.p(x, y, "#c88a5a")  # verniz gasto na quina
    ya = MESA_FRENTE + 4
    a = int(borda_esq(MESA_FRENTE))
    c.ret(a, ya, W - a, H - ya, MOGNO[2])
    for (gx, gw) in ((a + 6, 64), (a + 76, 84), (a + 166, 90)):
        c.ret(gx, ya + 2, gw, H - ya - 2, "#5a2c18")
        c.ret(gx, ya + 2, gw, 1, MOGNO[4])
        c.ret(gx, ya + 2, 1, H - ya - 2, MOGNO[4])
        c.ret(gx + gw, ya + 2, 1, H - ya - 2, MOGNO[0])
        for y in range(ya + 3, H):
            for x in range(gx + 1, min(W, gx + gw)):
                if veio[y, x] > 0.6:
                    c.p(x, y, MOGNO[3], 0.6)
        hx = gx + gw // 2 - 4
        c.ret(hx, ya + 4, 8, 1, LATAO[2])
        c.ret(hx, ya + 5, 1, 2, LATAO[2])
        c.ret(hx + 7, ya + 5, 1, 2, LATAO[3])
        c.ret(hx + 1, ya + 7, 6, 1, LATAO[1])
        c.p(hx + 3, ya + 3, LATAO[0])
    # Lateral esquerda do tampo (a espessura vista de lado) e um pé torneado.
    for y in range(MESA_FUNDO, MESA_FRENTE + 4):
        a = borda_esq(y)
        c.p(a - 1, y, MOGNO[3])
        c.p(a - 2, y, MOGNO[4], 0.7)
    for y in range(MESA_FRENTE + 4, H):
        t = (y - MESA_FRENTE - 4) / (H - MESA_FRENTE - 4)
        larg = 5 if t < 0.2 else 4 if t < 0.6 else 5
        for k in range(larg):
            c.p(a - 2 + k, y, MOGNO[1] if k == 0 else MOGNO[4] if k == larg - 1 else MOGNO[2])
    return c


def vela(c: Camada, e: Camada, x: int, base: int, alt: int, larg: int, seed: int) -> None:
    """Vela de cera com escorridos, pavio e a chama (a chama vai na camada emissiva `e`)."""
    g = np.random.default_rng(seed)
    topo = base - alt
    for y in range(topo, base):
        for k in range(larg):
            c.p(x + k, y, CERA[0] if k == 0 else CERA[3] if k == larg - 1 else CERA[1] if k < larg / 2 else CERA[2])
    c.ret(x, topo, larg, 1, "#fffaf0")
    for _ in range(4):
        lado = x - 1 if g.random() < 0.5 else x + larg
        y0 = topo + 1 + int(g.random() * 3)
        comp = 2 + int(g.random() * (alt * 0.6))
        for j in range(comp):
            c.p(lado, y0 + j, CERA[1] if lado < x else CERA[2])
        c.p(lado, y0 + comp, CERA[0])
    c.p(x + larg // 2, topo - 1, "#1a1008")
    cx = x + (larg - 1) / 2
    for y in range(topo - 9, topo - 1):
        t = (y - (topo - 9)) / 8
        meia = 0.4 + 1.6 * math.sin(t * math.pi * 0.85) ** 1.2
        for xx in range(int(cx - 2), int(cx + 3)):
            d = abs(xx - cx)
            if d <= meia:
                cor = "#ffffff" if d < meia * 0.35 and 0.4 < t < 0.85 else "#ffe27a" if d < meia * 0.75 else "#ff8a2a"
                if t > 0.9:
                    cor = "#5a7aff"
                e.p(xx, y, cor, 0.95)
    e.p(cx, topo - 10, "#ff9a3a", 0.5)


def _dist_seg(x, y, x0, y0, x1, y1) -> float:
    vx, vy = x1 - x0, y1 - y0
    t = max(0.0, min(1.0, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy)))
    return math.hypot(x - x0 - vx * t, y - y0 - vy * t)


def atlas_aberto(c: Camada) -> None:
    """O tratado de classificações aberto: capa de couro, páginas curvas, a prancha de um fêmur proximal com as zonas
    pintadas (cabeça verde-água, colo dourado, região trocantérica vermelha), legendas em traço e a fita marcadora."""
    capa = ("#6a2a20", "#4a1a14")
    # Capa (vista por baixo das folhas) e o volume das folhas na borda.
    c.poligono([(186, 104), (210, 101), (234, 104), (236, 131), (210, 129), (183, 132)], capa[0])
    c.linha(183, 132, 210, 129, capa[1])
    c.linha(210, 129, 236, 131, capa[1])
    for j in range(2):
        c.linha(185, 130 - j, 209, 127.5 - j, "#efe2c0" if j == 0 else "#c8b48a")
        c.linha(211, 127.5 - j, 234, 129.5 - j, "#efe2c0" if j == 0 else "#c8b48a")
    esq = [(188, 104), (209, 102), (209, 127), (186, 129)]
    dir_ = [(211, 102), (232, 104), (234, 128), (211, 127)]
    for pts in (esq, dir_):
        c.poligono(pts, PERGAMINHO[0])
    # Curvatura das folhas: sombra perto da lombada, luz na borda.
    for y in range(101, 129):
        for k in range(5):
            c.p(209 - k, y, PERGAMINHO[3], 0.4 - k * 0.07)
            c.p(211 + k, y, PERGAMINHO[3], 0.34 - k * 0.06)
    c.ret(210, 101, 1, 27, "#7a6040")
    for y in range(104, 128):
        c.p(187 + (y - 104) * -0.08, y, PERGAMINHO[2], 0.6)
        c.p(233 + (y - 104) * 0.08, y, PERGAMINHO[2], 0.6)
    tinta = "#4a3424"
    # Página esquerda: título em traço, um quadro de tipos (grade) e linhas de texto.
    c.ret(192, 106, 12, 1, tinta, 0.85)
    c.ret(192, 107, 8, 1, tinta, 0.5)
    for gy in range(110, 120, 3):
        c.ret(192, gy, 15, 1, "#8a7a62", 0.7)
    for gx in (192, 197, 202, 207):
        c.ret(gx, 110, 1, 10, "#8a7a62", 0.7)
    for (cx, cy, cor) in ((194, 111, "#3aa890"), (199, 111, "#d8a840"), (204, 111, "#b84a3a"),
                          (194, 114, "#3aa890"), (199, 117, "#b84a3a")):
        c.ret(cx, cy, 2, 2, cor, 0.85)
    for (ty, ini, fim) in ((122, 191, 207), (124, 191, 205), (126, 190, 206)):
        for xx in range(ini, fim):
            if hash01(xx, ty, 1) > 0.3:
                c.p(xx, ty, "#5a4a3a", 0.7)
    # Página direita: a prancha do fêmur proximal com as zonas (cabeça, colo, região trocantérica, diáfise).
    f = Camada()
    for y in range(102, 129):
        for x in range(212, 234):
            cab = math.hypot(x - 216.2, y - 107.2) <= 3.9
            colo_d = _dist_seg(x, y, 217.5, 109, 223.5, 113.5) <= 2.2 and x <= 222.6
            troc = (math.hypot((x - 226.4) / 2.2, (y - 112.4) / 3.0) <= 1 or _dist_seg(x, y, 223.6, 114, 224.4, 118.6) <= 2.6
                    or math.hypot(x - 221.4, y - 118.8) <= 1.2)
            diaf = _dist_seg(x, y, 224.4, 118, 223.8, 128.5) <= 2.6
            if cab:
                f.p(x, y, "#46b49a" if (x - 216.2) + (y - 107.2) < 0 else "#2e8a76")
            elif colo_d:
                f.p(x, y, "#f0c050" if y < 112 else "#c89a36")
            elif troc:
                f.p(x, y, "#d0584a" if x < 225 else "#a83e30")
            elif diaf:
                f.p(x, y, "#f4e8c8" if x < 223 else "#d8c69c")
    f2 = Camada()
    f2.c = f.c.copy()
    f2.contornar(tinta)
    c.c = np.where(f2.c[:, :, 3:4] > 0, f2.c, c.c)
    c.linha(220.0, 105.8, 218.4, 110.8, tinta, 0.9)  # linha subcapital (cabeça | colo)
    c.linha(223.6, 110.6, 222.0, 115.6, tinta, 0.9)  # linha basocervical (colo | trocânteres)
    c.linha(221.4, 121.0, 227, 121.0, tinta, 0.8)  # limite subtrocantérico
    # Hachura de sombra nas zonas e linhas de chamada com os traços das legendas.
    for (x0, y0, x1, y1) in ((214, 111, 213, 115), (229, 109, 231, 105)):
        c.linha(x0, y0, x1, y1, tinta, 0.5)
    for (lx, ly) in ((212, 116), (229, 104)):
        c.ret(lx, ly, 3, 1, "#5a4a3a", 0.6)
    for (ty, ini, fim) in ((124, 213, 220), (126, 213, 219), (124, 228, 232)):
        for xx in range(ini, fim):
            if hash01(xx, ty, 2) > 0.3:
                c.p(xx, ty, "#5a4a3a", 0.7)
    # Fita marcadora vermelha saindo da lombada.
    c.ret(210, 128, 1, 6, "#a01e2a")
    c.p(211, 133, "#a01e2a")
    c.p(209, 134, "#700e18")


def objetos_mesa() -> tuple[Camada, Camada, Camada]:
    """Lamparina, atlas aberto, papéis, úmero de estudo, goniômetro, tinteiro com pena, livros e vela.

    Devolve (objetos, luzes, chamas): a lamparina e a vela ficam separadas para não receberem a luz da própria chama.
    """
    c, v, e = Camada(), Camada(), Camada()
    # Sombras de contato no tampo.
    for (x, y, w) in ((184, 131, 52), (190, 98, 20), (236, 93, 14), (372, 132, 30), (324, 86, 26)):
        c.ret(x, y, w, 2, "#120806", 0.45)
    # Papéis soltos com rabiscos (debaixo do atlas e saindo pela esquerda).
    for (pts, linhas, cor) in (([(168, 110), (190, 107), (194, 126), (171, 129)], [(171, 113, 14), (172, 116, 12), (172, 119, 15), (173, 122, 10)], "#ece0c2"),
                               ([(176, 124), (198, 126), (194, 141), (172, 139)], [(178, 128, 14), (177, 131, 12), (177, 134, 15)], "#e2d4b0")):
        c.poligono(pts, cor)
        c.linha(*pts[0], *pts[1], "#fffaf0")
        c.linha(*pts[2], *pts[3], "#b8a47a")
        for (lx, ly, lc) in linhas:
            for k in range(lc):
                if hash01(lx + k, ly, 5) > 0.3:
                    c.p(lx + k, ly + math.sin(k * 0.9) * 0.6, "#4a3a3a", 0.65)
    c.elipse(186, 136, 3, 2, "#5a3a22", a=0.5)  # um esboço de osso a lápis
    c.linha(183, 136, 189, 136, "#5a3a22", 0.6)
    atlas_aberto(c)
    # Úmero de estudo deitado na frente (cabeça à esquerda, côndilos à direita), 5 tons.
    luz = (-0.4, -0.9)
    OSSO_V = ("#efe0bc", "#d6c296", "#b49c72", "#8a7252", "#5e4a32")
    OSSO = OSSO_V  # noqa: N806 (osso de estudo, envelhecido)
    c.osso(190, 142.5, 224, 138.5, 2.0, 1.6, OSSO, luz)
    c.elipse(188, 142, 3.6, 3.0, OSSO, luz, granulado=0.3)  # cabeça
    c.elipse(192, 140.2, 1.8, 1.4, OSSO, luz)  # tubérculo maior
    c.p(191, 143, OSSO[3])
    c.elipse(226, 138.5, 2.4, 2.8, OSSO, luz)  # epicôndilos e tróclea
    c.p(228, 139.5, OSSO[4])
    c.p(225, 141, OSSO[4])
    c.linha(198, 140.8, 216, 139.2, OSSO[0])  # brilho no fuste
    c.p(206, 141.6, OSSO[3])  # forame nutrício
    for x in range(186, 229):
        c.p(x, 144.2 - (x - 186) * 0.08, "#120806", 0.4)
    # Goniômetro de latão: dois braços chatos com a escala gravada e o transferidor na articulação.
    gx, gy = 392, 141
    for (ang, comp) in ((3.0, 15), (-2.45, 12)):
        ca, sa = math.cos(ang), math.sin(ang)
        for k in range(2, comp):
            x, y = gx + ca * k, gy + sa * k
            c.p(x, y - 0.6, LATAO[1])
            c.p(x, y + 0.5, LATAO[2])
            c.p(x, y + 1.4, LATAO[4], 0.8)
            if k % 2 == 0:
                c.p(x, y - 0.6, LATAO[3], 0.8)
        c.p(gx + ca * comp, gy + sa * comp, LATAO[3])
    c.disco(gx, gy, 3.2, (LATAO[0], LATAO[1], LATAO[2], LATAO[3], LATAO[4]), granulado=0.15)
    for ang in range(0, 360, 45):
        c.p(gx + 2.6 * math.cos(math.radians(ang)), gy + 2.6 * math.sin(math.radians(ang)), LATAO[4], 0.8)
    c.p(gx, gy, LATAO[4])
    c.p(gx - 1, gy - 1, LATAO[0])
    # Tinteiro de vidro escuro com tampa de latão e a pena (atrás, à esquerda do feltro).
    c.ret(238, 87, 8, 6, "#1a1a2a")
    c.ret(239, 87, 1, 5, "#6a7a9a")
    c.ret(244, 88, 1, 4, "#2a2a40")
    c.ret(238, 92, 8, 1, "#0a0a10")
    c.ret(239, 85, 6, 2, LATAO[2])
    c.ret(239, 85, 6, 1, LATAO[1])
    c.ret(240, 84, 4, 1, "#0a0a14")
    for k in range(18):
        t = k / 17
        px, py = 242 + t * 9, 84 - t * 17 + 3 * t * t
        c.p(px, py, "#e8e0d0" if k > 2 else "#3a2a1a")
        if k > 3:
            larg = 2.2 * math.sin((t - 0.18) / 0.82 * math.pi)
            for j in range(1, int(larg) + 1):
                c.p(px - j, py - j * 0.5, "#f4efe4" if j == 1 else "#c8c0b0")
                c.p(px + j, py + j * 0.3, "#d8d0c0" if j == 1 else "#a8a090")
    # Fileira de tratados em pé no fundo da mesa, sob o negatoscópio, com um aparador de latão.
    x = 322
    for (larg, alt, cor) in ((4, 15, 0), (3, 13, 7), (5, 16, 2), (3, 12, 4), (4, 14, 1), (4, 15, 8)):
        livro_em_pe(c, x, 88, larg, alt, LIVROS[cor], 3)
        x += larg
    for j in range(13):  # um livro tombado encostado
        c.ret(x + j // 4, 87 - j, 3, 1, LIVROS[5][0])
        c.p(x + j // 4 + 2, 87 - j, LIVROS[5][1])
    c.ret(318, 78, 3, 10, LATAO[2])
    c.ret(318, 78, 1, 10, LATAO[1])
    c.ret(316, 86, 6, 2, LATAO[3])
    # Pilha de livros à direita, com a vela no castiçal em cima.
    pilha = [(378, 134, 26, 6, 0), (380, 128, 24, 6, 2), (377, 122, 27, 6, 7), (381, 116, 23, 5, 4), (379, 111, 25, 5, 6)]
    for (bx, base, larg, alt, cor) in pilha:
        livro_deitado(c, bx, base, larg, alt, LIVROS[cor], folhas_dir=False)
    c.ret(377, 134, 27, 1, "#120806", 0.5)
    # Folha solta saindo debaixo da pilha.
    c.poligono([(372, 130), (380, 128), (382, 135), (373, 137)], "#e4d6b4")
    for k in range(5):
        c.p(374 + k, 132 + k * 0.1, "#4a3a3a", 0.5)
    # Castiçal de latão (pires, haste e copinho).
    c.elipse(390, 104.5, 6.5, 1.8, (LATAO[0], LATAO[1], LATAO[2], LATAO[3], LATAO[4]), luz=(0.2, -1))
    c.ret(388, 101, 4, 3, LATAO[2])
    c.ret(388, 101, 1, 3, LATAO[1])
    c.ret(391, 101, 1, 3, LATAO[3])
    c.ret(387, 99, 6, 2, LATAO[2])
    c.ret(387, 99, 6, 1, LATAO[0])
    c.disco(396, 104, 1.4, (LATAO[1], LATAO[2], LATAO[3]), granulado=0)  # alça
    vela(v, e, 388, 99, 14, 4, 2)
    v.ret(387, 99, 2, 1, CERA[1])
    # Lamparina de latão com chaminé de vidro (atrás do atlas, à esquerda).
    lx = 201
    c.elipse(lx, 99, 6.5, 1.8, LATAO, luz=(-0.4, -1))  # base
    c.ret(lx - 1, 94, 3, 5, LATAO[2])
    c.ret(lx - 1, 94, 1, 5, LATAO[1])
    c.elipse(lx, 92, 5, 3.2, LATAO, luz=(-0.6, -0.8), granulado=0.2)  # reservatório
    c.ret(lx - 3, 88, 7, 2, LATAO[3])  # colar e galeria
    c.ret(lx - 3, 88, 7, 1, LATAO[1])
    c.p(lx + 4, 89, LATAO[2])
    c.p(lx + 5, 89, LATAO[3])  # botão do pavio
    for y in range(72, 88):  # chaminé de vidro: bojo embaixo, gargalo em cima; bordas escuras, miolo aceso
        t = (y - 72) / 16
        meia = 1.5 + 1.8 * math.sin(min(1, (t - 0.35) / 0.65) * math.pi) if t > 0.35 else 1.5
        xe, xd = int(round(lx - meia)), int(round(lx + meia))
        c.p(xe, y, "#8a7a68", 0.85)
        c.p(xd, y, "#5a4a3a", 0.85)
        for xx in range(xe + 1, xd):
            e.p(xx, y, "#ffcf80", 0.18 + 0.2 * (1 - abs(xx - lx) / max(meia, 1)))
        if 0.45 < t < 0.9:
            e.p(xe + 1, y, "#fff4e0", 0.35)
    c.ret(lx - 2, 72, 5, 1, "#8a7a68")
    c.ret(lx - 2, 71, 5, 1, "#3a2a22", 0.6)
    e_chama = [(lx, 79, "#ffffff"), (lx, 80, "#ffffff"), (lx, 81, "#ffe27a"), (lx - 1, 80, "#ffb040"), (lx + 1, 80, "#ffb040"),
               (lx, 78, "#ffe27a"), (lx, 77, "#ff9a3a"), (lx, 82, "#ff8a2a"), (lx - 1, 81, "#ff8a2a"), (lx + 1, 81, "#ff8a2a")]
    for (x, y, cor) in e_chama:
        e.p(x, y, cor, 0.95)
    return c, v, e


def primeiro_plano() -> Camada:
    """Cadeira de espaldar no canto de baixo à esquerda (fica bem desfocada e escura), dá profundidade."""
    c = Camada()
    for y in range(118, H):
        for x in range(0, 30):
            if x < 26 - (y - 118) * 0.1 and (x > 4 or y > 130):
                c.p(x, y, "#2a160c" if (x // 5) % 2 else "#3a2010")
    c.ret(0, 116, 32, 4, "#4a2a16")
    return c


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def ampliar(arr: np.ndarray) -> np.ndarray:
    return arr.repeat(ESC, 0).repeat(ESC, 1)


def desfocar(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    canais = []
    for i in range(arr.shape[2]):
        im = Image.fromarray(np.clip(arr[:, :, i] * 255, 0, 255).astype(np.uint8))
        canais.append(np.asarray(im.filter(ImageFilter.GaussianBlur(raio)), dtype=np.float32) / 255)
    return np.stack(canais, 2)


def desfocar_f(arr: np.ndarray, raio: float) -> np.ndarray:
    """Desfoque em ponto flutuante (para mapas de luz acima de 1)."""
    if raio <= 0:
        return arr
    escala = max(1e-6, float(arr.max()))
    return desfocar(arr / escala, raio) * escala


def desfocar_rgba(arr: np.ndarray, raio: float) -> np.ndarray:
    """Desfoque com alfa pré-multiplicado (sem halo escuro nas bordas)."""
    if raio <= 0:
        return arr
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    d = desfocar(pm, raio)
    a = np.maximum(d[:, :, 3:4], 1e-4)
    d[:, :, :3] = d[:, :, :3] / a
    return d


def sobre(base: np.ndarray, camada: np.ndarray) -> np.ndarray:
    a = camada[:, :, 3:4]
    return base * (1 - a) + camada[:, :, :3] * a


YS, XS = np.mgrid[0:H * ESC, 0:W * ESC].astype(np.float32)


def luz_pontual(cx: float, cy: float, raio: float, achatar: float = 1.0) -> np.ndarray:
    d2 = ((XS - cx * ESC) / (raio * ESC)) ** 2 + ((YS - cy * ESC) / (raio * ESC * achatar)) ** 2
    return np.exp(-d2 * 2.2)


def luz_de_vela(cx: float, cy: float, raio: float, achatar: float, seed: int) -> np.ndarray:
    """Poça de luz de vela: borda irregular (parece tremular) e leves anéis de pixel art na queda da luz."""
    ang = np.arctan2(YS - cy * ESC, XS - cx * ESC)
    g = np.random.default_rng(seed)
    f = [g.random() * 6.28 for _ in range(3)]
    mod = 1 + 0.09 * np.sin(5 * ang + f[0]) + 0.06 * np.sin(9 * ang + f[1]) + 0.04 * np.sin(14 * ang + f[2])
    d2 = ((XS - cx * ESC) / (raio * ESC * mod)) ** 2 + ((YS - cy * ESC) / (raio * ESC * achatar * mod)) ** 2
    i = np.exp(-d2 * 2.2)
    aneis = np.floor(i * 7) / 7
    return i * 0.78 + aneis * 0.22


def luz_retangular(x0, y0, x1, y1, alcance: float) -> np.ndarray:
    """Luz de uma área (o painel do negatoscópio): cai com a distância até o retângulo."""
    dx = np.maximum(np.maximum(x0 * ESC - XS, XS - x1 * ESC), 0) / (alcance * ESC)
    dy = np.maximum(np.maximum(y0 * ESC - YS, YS - y1 * ESC), 0) / (alcance * ESC)
    return 1 / (1 + (dx * dx + dy * dy) * 2.5)


def sombra_projetada(mascara: np.ndarray, luz: tuple[float, float], f: float) -> np.ndarray:
    """Sombra na parede: amostra a máscara do objeto no caminho até a luz (f = distância objeto-parede / luz-parede)."""
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    qx = np.clip((xs + (luz[0] - xs) * f).round().astype(int), 0, W - 1)
    qy = np.clip((ys + (luz[1] - ys) * f).round().astype(int), 0, H - 1)
    return mascara[qy, qx].astype(np.float32)


def montar() -> Image.Image:
    c_parede = parede()
    c_janela, e_janela = janela()
    c_est_e = estante_esquerda()
    c_est_d = estante_direita()
    c_quadro = quadro_mao()
    c_nega, e_nega = negatoscopio()
    c_chao = chao()
    c_mesa = mesa()
    c_obj, c_luzes, e_chamas = objetos_mesa()
    c_frente = primeiro_plano()

    # Sombras na parede: a lamparina projeta os objetos do fundo da mesa, a vela projeta a pilha e os tratados.
    obj = c_obj.c[:, :, 3] > 0.5
    sombra_l = desfocar(ampliar(sombra_projetada(obj, LAMPARINA, 0.5)[:, :, None]), 4)[:, :, 0]
    sombra_v = desfocar(ampliar(sombra_projetada(obj, VELA, 0.4)[:, :, None]), 4)[:, :, 0]
    nega_m = (c_nega.c[:, :, 3] > 0.5) | (e_nega.c[:, :, 3] > 0.5)
    sombra_n = desfocar(ampliar(sombra_projetada(nega_m, LAMPARINA, 0.08)[:, :, None]), 5)[:, :, 0]

    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.2), (c_janela, 1.6), (c_est_e, 2.2), (c_chao, 1.4), (c_quadro, 0.5), (c_est_d, 0.6)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    frente_alfa = np.zeros(img.shape[:2], dtype=np.float32)
    for cam, r in ((c_nega, 0), (c_mesa, 0), (c_obj, 0), (c_luzes, 0)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_parede = 1 - np.clip(np.maximum(frente_alfa, ampliar(c_est_d.c)[:, :, 3] * 0), 0, 1)

    # Oclusão: o fundo do tampo encostado na parede, embaixo do negatoscópio, embaixo das prateleiras.
    ao = Camada()
    for x in range(int(borda_esq(MESA_FUNDO)), W):
        for k in range(4):
            ao.p(x, MESA_FUNDO + k, "#000000", 0.35 * (1 - k / 4))
    for x in range(NEGA[0] + 2, NEGA[2] + 3):
        for k in range(5):
            ao.p(x, NEGA[3] + 1 + k, "#000000", 0.4 * (1 - k / 5))
    for y in range(NEGA[1] + 2, NEGA[3] + 2):
        ao.p(NEGA[2] + 1, y, "#000000", 0.4)
        ao.p(NEGA[2] + 2, y, "#000000", 0.2)
    sombra_ao = desfocar_rgba(ampliar(ao.c), 3)
    img = img * (1 - sombra_ao[:, :, 3:4])

    # ── Luz: ambiente quente do fim de tarde + sol da janela + negatoscópio frio + lamparina e vela quentes.
    xn = XS / (W * ESC)
    yn = YS / (H * ESC)
    amb = (hexa("#b49a86") * (0.52 + 0.22 * np.clip(1 - xn * 1.6, 0, 1))[:, :, None]
           * (0.88 + 0.12 * yn)[:, :, None]) * (1 - 0.4 * np.clip((xn - 0.5) / 0.3, 0, 1)[:, :, None])
    luz = amb.copy()
    jx0, jy0, jx1, jy1 = JANELA
    luz += luz_pontual((jx0 + jx1) / 2, 40, 70, 1.0)[:, :, None] * hexa("#ffb070") * 0.42
    # Mancha de sol no assoalho e na estante (o sol baixo entra quase de frente, um pouco da direita).
    mancha = Camada()
    for y in range(PAREDE_CHAO + 2, H):
        t = (y - PAREDE_CHAO - 2) / (H - PAREDE_CHAO - 2)
        a = 128 - t * 70
        for x in range(int(a), int(a + 36 + t * 30)):
            u = (x - a) / (36 + t * 30)
            if not (abs(u - 0.5) < 0.04 or abs(t - 0.4) < 0.05):
                mancha.p(x, y, "#ffffff", 0.9)
    mancha_l = desfocar_rgba(ampliar(mancha.c), 2.5)[:, :, 3]
    luz += mancha_l[:, :, None] * hexa("#ffb878") * 0.55
    # O negatoscópio: luz de área, fria, que banha a parede, as lombadas e o fundo da mesa.
    px0, py0, px1, py1 = PAINEL
    fria = hexa("#a8ccff")
    perto = luz_retangular(px0 - 2, py0 - 2, px1 + 2, py1 + 2, 30)[:, :, None]
    luz *= 1 - 0.4 * perto  # perto da caixa a luz fria vence a quente
    luz += luz_retangular(px0, py0, px1, py1, 30)[:, :, None] * fria * 1.45
    luz += luz_retangular(px0, py0, px1, py1, 80)[:, :, None] * hexa("#8ab4f0") * 0.45
    tampo = ((YS >= MESA_FUNDO * ESC) & (YS < MESA_FRENTE * ESC)).astype(np.float32)[:, :, None]
    luz += luz_pontual(300, MESA_FUNDO + 8, 75, 0.45)[:, :, None] * fria * 0.62 * tampo
    luz += luz_pontual(300, 40, 120, 0.7)[:, :, None] * hexa("#7aa4e0") * 0.18  # o azul que enche o canto direito
    # Lamparina e vela.
    for (lx, ly, k, sombra, semente) in ((*LAMPARINA, 1.05, sombra_l, 1), (*VELA, 0.85, sombra_v, 2)):
        poca = luz_de_vela(lx, ly, 95, 0.8, semente)[:, :, None] * hexa("#ff9440") * 1.2 * k
        miolo = luz_pontual(lx, ly, 26, 0.9)[:, :, None] * hexa("#ffd890") * 0.9 * k
        bloqueio = (1 - sombra * eh_parede * 0.75)[:, :, None]
        luz += (poca + miolo) * bloqueio
    luz *= (1 - sombra_n * eh_parede * 0.25)[:, :, None]
    # Lamparina e vela não recebem toda a luz da própria chama (senão viram um bloco branco).
    luzes_a = ampliar(c_luzes.c)[:, :, 3:4]
    luz = luz * (1 - 0.45 * luzes_a) + amb * 0.45 * luzes_a
    img = img * luz

    # Emissivos: céu da janela, telas do negatoscópio (com o vidro leitoso que difunde) e as chamas.
    jan = desfocar_rgba(ampliar(e_janela.c), 1.4)
    img = sobre(img, jan * np.array([1.05, 0.98, 0.95, 1], dtype=np.float32))
    neg = ampliar(e_nega.c)
    img = sobre(img, neg * np.array([0.98, 1.0, 1.04, 1], dtype=np.float32))
    brilho_tela = desfocar(neg[:, :, :3] * neg[:, :, 3:4], 12)
    img += brilho_tela * hexa("#b8d8ff") * 0.22 * (1 - 0.7 * ampliar(e_nega.c)[:, :, 3:4])
    cham = ampliar(e_chamas.c)
    img = sobre(img, cham)
    halo = desfocar(cham[:, :, :3] * cham[:, :, 3:4], 5) * 1.6 + desfocar(cham[:, :, :3] * cham[:, :, 3:4], 18) * 1.4
    img += halo * hexa("#ffb060")
    for (lx, ly, k) in ((*LAMPARINA, 1.0), (*VELA, 0.8)):
        img += luz_pontual(lx, ly - 4, 4, 2.6)[:, :, None] * hexa("#ffc880") * 0.22 * k

    # Reflexos no verniz do tampo: as chamas e a faixa fria do negatoscópio.
    refl = luz_pontual(LAMPARINA[0] + 2, 100, 5, 2.0) + luz_pontual(VELA[0] - 4, 108, 4, 2.0) * 0.7
    madeira = ampliar(((c_mesa.c[:, :, 3] > 0.5) & ~(c_obj.c[:, :, 3] > 0.5))[:, :, None].astype(np.float32))
    img += desfocar((refl[:, :, None] * madeira), 2) * hexa("#ffb870") * 0.3
    faixa = np.exp(-((XS - 300 * ESC) / (34 * ESC)) ** 2) * np.exp(-((YS - (MESA_FUNDO + 2) * ESC) / (5 * ESC)) ** 2)
    img += faixa[:, :, None] * hexa("#c8e0ff") * 0.18 * madeira

    # Feixe de sol volumétrico saindo da janela para a frente e para baixo, com poeira dourada.
    t = np.clip((YS / ESC - 30) / 120, 0, 1)
    centro = (159 - t * 50) * ESC
    feixe = np.exp(-((XS - centro) / ((14 + t * 18) * ESC)) ** 2 * 2) * (YS > 30 * ESC) * (1 - t * 0.4)
    img += desfocar(feixe[:, :, None], 6) * hexa("#ffc890") * 0.14
    g = np.random.default_rng(77)
    poeira = np.zeros(img.shape[:2], dtype=np.float32)
    calor = feixe * 0.7 + luz_pontual(*LAMPARINA, 40, 0.9) * 0.6 + luz_retangular(px0, py0, px1, py1, 20) * 0.35
    for _ in range(1500):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.08 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.5 + g.random() * 0.5
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.7)
    img += poeira * hexa("#ffe0b0") * 0.45

    # Primeiro plano desfocado e escurecido.
    frente = desfocar_rgba(ampliar(c_frente.c), 7)
    img = sobre(img, frente * np.array([0.5, 0.42, 0.38, 0.85], dtype=np.float32))

    # Brilho (bloom) das luzes fortes.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 2)
    img += desfocar_f(claro, 12) * 0.4

    # Curva de tom suave (o negatoscópio, as chamas e as páginas não estouram no branco).
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))

    # Correção de cor: altas luzes quentes, sombras frias; contraste.
    quente, fria_c = hexa("#ffd8a0"), hexa("#1a2438")
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.8 + 0.2 * (lum * quente + (1 - lum) * (fria_c * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.05 + 0.5, 0, 1.3)

    # A esquerda (onde fica o texto, sob o véu de pergaminho) calma: pouco contraste, clara-média e quente.
    calma = np.clip((0.52 - xn) / 0.12, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 14)
    img = media + (img - media) * (1 - 0.55 * calma)
    alvo = hexa("#b89a78")
    img = img + (alvo - img) * 0.22 * calma

    # Vinheta (leve, puxada para o lado da mesa) e grão.
    v = ((xn - 0.62) ** 2 * 0.9 + (yn - 0.45) ** 2 * 1.2)
    img *= (1 - np.clip(v - 0.08, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    img = montar()
    img.save(PASTA / "banner-classificacoes.webp", quality=84, method=6)
    img.resize((600, 240), Image.LANCZOS).save(PASTA / "banner-classificacoes-600.webp", quality=84, method=6)
    for nome in ("banner-classificacoes.webp", "banner-classificacoes-600.webp"):
        print(nome, (PASTA / nome).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
