#!/usr/bin/env python3
"""Cenário "HD-2D" dos vídeos: o Consultório da Vila (09/12/2026).

Usado nas cenas em que o vídeo apresenta o paciente do exemplo (o caso, a anamnese, o exame físico). Sem pessoas: o
paciente é dito na fala e o mascote pode entrar por cima. Arte original feita por código (numpy + PIL): nada baixado,
nada de IA de imagem; cada pixel sai das funções abaixo, com a técnica de scripts/gerar_cena_biblioteca.py e
scripts/cenarios/inicio_praca.py (camadas com profundidade, sementes fixas, ampliação 3x com luz por pixel).

A cena (pixel art de 640 x 360, montada em 3x = 1920 x 1080, a tela do vídeo):
- o teto de tábuas com as vigas em perspectiva, a viga mestra com mãos-francesas, esteios de madeira, o reboco caiado
  com rachaduras, manchas de umidade e pedaços em que a pedra aparece, o lambri de painéis e o rodapé;
- à esquerda (a área calma, onde o vídeo escreve): a estante com livros um a um, frascos, rolos, ampulheta e um pé
  anatômico; a prancha de pergaminho com a coluna e a mão; o baú de ferragens com a maleta do médico; as muletas;
- no centro: o negatoscópio de nogueira com a pedra de luz no frontão e duas radiografias acesas (joelho de frente e
  coluna lombar de perfil), a escrivaninha com o prontuário aberto, a pena no tinteiro, o martelinho de reflexo, o
  goniômetro, a pilha de livros, a vela e a lamparina de latão; a cadeira de espaldar e o tapete;
- à direita: o esqueleto anatômico no suporte de rodinhas, a janela em arco com vidraça de chumbo, cortina e
  postigo, e a vila lá fora (serra, colinas, telhados, a torre do relógio); a maca de carvalho com estofado de couro,
  lençol, travesseiro, manta, a tala com correias e a atadura, a bacia e as toalhas na prateleira de baixo, o banquinho.
- Montagem: luz ambiente da hora, claridade da janela, feixes volumétricos com poeira que pousam no lençol e no chão
  (com a sombra do chumbo), luz fria do negatoscópio, lamparina e velas com queda em degraus, sombra do esqueleto na
  parede (lamparina), contraluz, oclusão de contato, primeiro plano desfocado, brilho, curva de tom, correção de cor,
  área calma à esquerda, vinheta e grão.

Horas: manha (sol branco pela janela, lamparina apagada), tarde (poente laranja comprido, lamparina e velas fracas),
noite (lamparina e negatoscópio como luzes principais, luar pela janela).
Saída: public/pixel/videos/consultorio-{manha,tarde,noite}.webp (1920 x 1080) e consultorio-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_consultorio.py [manha|tarde|noite]
"""
from __future__ import annotations

import math
import sys
import time
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "public" / "pixel" / "videos"
W, H, ESC = 640, 360, 3
CHAO = 254                       # onde a parede encontra o assoalho
FUGA = (420.0, 120.0)            # ponto de fuga (altura dos olhos)
JX0, JX1, JCX, JCY, JR, JBASE = 486, 584, 535, 100, 49, 180     # vão da janela (arco + retângulo)
LAMP = (418, 175)                # chama da lamparina
VELA_MESA = (299, 179)
VELA_JAN = (577, 166)
ESQX = 450                       # eixo do esqueleto
LANT = (166, 118)                # lanterna de ferro presa no esteio da esquerda

PERIODOS = {
    "manha": dict(amb="#8c9ac2", amb_k=0.9, sol="#fff0d2", sol_k=1.1, feixe="#fff2da", feixe_k=0.5,
                  jan_k=1.3, lamp=0.0, vela=0.0, neg=0.7, vista_k=1.3, alcance=(60, 150), cai=(272, 340),
                  quente="#fff0d8", fria="#24366a"),
    "tarde": dict(amb="#7a5a80", amb_k=0.68, sol="#ffa25a", sol_k=1.2, feixe="#ffae68", feixe_k=0.42,
                  jan_k=1.0, lamp=0.5, vela=0.65, neg=0.8, vista_k=1.15, alcance=(150, 290), cai=(268, 352),
                  quente="#ffcf98", fria="#2e1a48"),
    "noite": dict(amb="#2e3c74", amb_k=0.72, sol="#a4bcff", sol_k=0.42, feixe="#8aa6ff", feixe_k=0.7,
                  jan_k=0.4, lamp=1.0, vela=1.0, neg=1.0, vista_k=0.9, alcance=(60, 120), cai=(276, 340),
                  quente="#ffd9a0", fria="#16204a"),
}


# ─────────────────────────────── Pincéis básicos ───────────────────────────────
@lru_cache(maxsize=4096)
def _hexa(c: str) -> tuple[float, float, float]:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexa(c: str) -> np.ndarray:
    return np.array(_hexa(c), dtype=np.float32)


def cor_de(cor) -> np.ndarray:
    return hexa(cor) if isinstance(cor, str) else np.asarray(cor, dtype=np.float32)


def pal(*cores: str) -> np.ndarray:
    return np.array([_hexa(c) for c in cores], dtype=np.float32)


def tom(cor, k: float) -> np.ndarray:
    return np.clip(cor_de(cor) * k, 0, 1)


def mistura(a, b, t: float) -> np.ndarray:
    return cor_de(a) * (1 - t) + cor_de(b) * t


def suave(a: float, b: float, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def hv(x, y, s: int = 0):
    """Hash 0..1 vetorizado (textura fixa, sem sorteio)."""
    x = np.asarray(x).astype(np.int64)
    y = np.asarray(y).astype(np.int64)
    with np.errstate(over="ignore"):
        n = (x * 73856093) ^ (y * 19349663) ^ (np.int64(s) * 83492791)
        n = (n ^ (n >> 13)) * np.int64(1274126177)
        n = n & 0xFFFFFFFF
        return ((n ^ (n >> 16)) & 0xFFFF).astype(np.float32) / 65535.0


def h01(x, y=0, s: int = 0) -> float:
    return float(hv(int(math.floor(x)), int(math.floor(y)), s))


def tp(paleta: np.ndarray, v: float) -> np.ndarray:
    return paleta[int(np.clip(v, 0, 0.999) * len(paleta))]


YA, XA = np.mgrid[0:H, 0:W].astype(np.float32)
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], dtype=np.float32) / 16 - 0.47)
BAYER_HW = np.tile(BAYER, (H // 4 + 1, W // 4 + 1))[:H, :W]


def pontilhar(v: np.ndarray, n: int, forca: float = 0.9) -> np.ndarray:
    return np.clip(np.floor(v * n + BAYER_HW * forca), 0, n - 1).astype(int)


def ruido(seed: int, escala: float, w: int = W, h: int = H) -> np.ndarray:
    g = np.random.default_rng(abs(int(seed)))
    pw, ph = int(w / escala) + 3, int(h / escala) + 3
    pequeno = g.random((ph, pw)).astype(np.float32)
    img = Image.fromarray(pequeno, mode="F").resize((int(pw * escala), int(ph * escala)), Image.BICUBIC)
    return np.clip(np.asarray(img, dtype=np.float32)[:h, :w], 0, 1)


def ruido_ret(seed: int, ex: float, ey: float) -> np.ndarray:
    g = np.random.default_rng(abs(int(seed)))
    pw, ph = int(W / ex) + 3, int(H / ey) + 3
    pequeno = g.random((ph, pw)).astype(np.float32)
    img = Image.fromarray(pequeno, mode="F").resize((int(pw * ex), int(ph * ey)), Image.BICUBIC)
    return np.clip(np.asarray(img, dtype=np.float32)[:H, :W], 0, 1)


def fbm(seed: int, escalas=(28, 10, 3.5), pesos=(0.55, 0.3, 0.15)) -> np.ndarray:
    return sum(ruido(seed + i, e) * p for i, (e, p) in enumerate(zip(escalas, pesos)))


def poli(pts) -> np.ndarray:
    m = Image.new("L", (W, H), 0)
    ImageDraw.Draw(m).polygon([(float(x), float(y)) for x, y in pts], fill=255)
    return np.asarray(m) > 127


def elipse(cx, cy, rx, ry) -> np.ndarray:
    return ((XA + 0.5 - cx) / rx) ** 2 + ((YA + 0.5 - cy) / ry) ** 2 <= 1


def caixa(x0, y0, x1, y1) -> np.ndarray:
    return (XA >= x0) & (XA < x1) & (YA >= y0) & (YA < y1)


class Camada:
    """Camada de pixel art RGBA (float 0..1) com profundidade por pixel (z: 0 = parede do fundo, 1 = frente)."""

    def __init__(self, z: float = 0.0) -> None:
        self.c = np.zeros((H, W, 4), dtype=np.float32)
        self.z = np.full((H, W), z, dtype=np.float32)
        self.z_atual = z

    def p(self, x, y, cor, a: float = 1.0) -> None:
        x, y = int(math.floor(x)), int(math.floor(y))
        if 0 <= x < W and 0 <= y < H and a > 0:
            rgb = cor_de(cor)
            base = self.c[y, x]
            if a >= 1:
                base[:3] = rgb
                base[3] = 1
            else:
                na = a + base[3] * (1 - a)
                base[:3] = (rgb * a + base[:3] * base[3] * (1 - a)) / max(na, 1e-6)
                base[3] = na
            self.z[y, x] = self.z_atual

    def ret(self, x0, y0, w, h, cor, a: float = 1.0) -> None:
        x0, y0, w, h = int(math.floor(x0)), int(math.floor(y0)), int(w), int(h)
        xa, xb, ya, yb = max(0, x0), min(W, x0 + w), max(0, y0), min(H, y0 + h)
        if xa >= xb or ya >= yb:
            return
        if a >= 1:
            self.c[ya:yb, xa:xb, :3] = cor_de(cor)
            self.c[ya:yb, xa:xb, 3] = 1
            self.z[ya:yb, xa:xb] = self.z_atual
        else:
            m = np.zeros((H, W), bool)
            m[ya:yb, xa:xb] = True
            self.mascara(m, cor, a)

    def mascara(self, m, cor, a: float = 1.0) -> None:
        mf = np.asarray(m).astype(np.float32) * a
        sel = mf > 0
        if not sel.any():
            return
        cor = cor_de(cor)
        rgb = cor[sel] if cor.ndim == 3 else np.broadcast_to(cor, (int(sel.sum()), 3))
        k = mf[sel][:, None]
        base = self.c[sel]
        na = k + base[:, 3:4] * (1 - k)
        base[:, :3] = (rgb * k + base[:, :3] * base[:, 3:4] * (1 - k)) / np.maximum(na, 1e-6)
        base[:, 3:4] = na
        self.c[sel] = base
        self.z[mf > 0.5] = self.z_atual

    def linha(self, x0, y0, x1, y1, cor, a: float = 1.0) -> None:
        n = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(n + 1):
            t = i / n
            self.p(round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t), cor, a)

    def contornar(self, cor, a: float = 1.0) -> None:
        m = self.c[:, :, 3] > 0.5
        viz = np.zeros_like(m)
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            viz |= np.roll(np.roll(m, dy, 0), dx, 1)
        self.mascara(viz & ~m, cor, a)

    def juntar(self, outra: "Camada") -> None:
        a = outra.c[:, :, 3:4]
        na = a + self.c[:, :, 3:4] * (1 - a)
        self.c[:, :, :3] = (outra.c[:, :, :3] * a + self.c[:, :, :3] * self.c[:, :, 3:4] * (1 - a)) / np.maximum(na, 1e-6)
        self.c[:, :, 3:4] = na
        sel = outra.c[:, :, 3] > 0.5
        self.z[sel] = outra.z[sel]


def tinta(c: Camada, m: np.ndarray, paleta: np.ndarray, v, forca: float = 0.9, a: float = 1.0) -> None:
    """Pinta a máscara com a paleta (tom por v, 0..1) e pontilhado ordenado."""
    v = np.broadcast_to(np.asarray(v, dtype=np.float32), (H, W))
    c.mascara(m, paleta[pontilhar(np.clip(v, 0, 0.999), len(paleta), forca)], a)


# ─────────────────────────────── Paletas (escuro → claro) ───────────────────────────────
OSSO = pal("#2a2219", "#463b2c", "#6a5d45", "#8e7f62", "#ae9f7e", "#c6b996", "#dcd2b4", "#ece6d0")
NOGUEIRA = pal("#120a06", "#1e1209", "#2c1a0e", "#3e2614", "#52341b", "#684424", "#80562e", "#9a6a3a")
MOGNO = pal("#180906", "#2a1009", "#3e1a0d", "#542512", "#6c3318", "#874320", "#a0552a", "#b86a38")
CARVALHO = pal("#24180c", "#3a2814", "#54391c", "#6e4c26", "#8a6232", "#a67a40", "#c29452", "#d8ae6a")
REBOCO = pal("#2c2724", "#3f3833", "#544b43", "#6b6054", "#837666", "#9b8d7a", "#b2a48e", "#c8bba2")
PEDRA = pal("#1c1a1e", "#2b282d", "#3d383c", "#514a4c", "#665d5c", "#7d726d", "#958980", "#ab9e92")
LATAO = pal("#2e1c06", "#4e320c", "#76501a", "#a0742a", "#c89a40", "#e8c060", "#fae49a", "#fff6d0")
FERRO = pal("#0c0c10", "#17171d", "#24242c", "#34343e", "#484852", "#60606c", "#80808e")
LINHO = pal("#4c4a52", "#66646c", "#807d84", "#9b979a", "#b6b0ae", "#cdc6bc", "#e1dbcf", "#f1ece2")
COURO = pal("#1a0b07", "#2b130b", "#3f1c10", "#552716", "#6e341d", "#884425", "#a0562f")
TAPETE = pal("#22080a", "#3a0c10", "#541216", "#6e1a1c", "#882624", "#a2362c", "#b84a36")
AZUL = pal("#0a1220", "#111d34", "#1a2a4a", "#243c62", "#32507a", "#466894")
OURO = pal("#4a300c", "#7a5418", "#a87a2a", "#cc9c40", "#e8bc5a", "#f8dc88")
PERG = pal("#4a3a26", "#6a5436", "#8a704a", "#a88c60", "#c2a678", "#d8c090", "#e8d4a8", "#f4e6c4")
VERDE = pal("#0b170e", "#122416", "#1a341c", "#244822", "#305c2a", "#407234", "#548840", "#6c9e4c")
CORTINA = pal("#0c1a20", "#132a32", "#1c3c44", "#265058", "#32666c", "#447e80", "#5c9894")
LIVROS = ["#8e2a2a", "#a8402e", "#6e1e24", "#2f5e3a", "#3e6e4a", "#24483a", "#2a4470", "#34587e", "#1e3050",
          "#7a4a2a", "#8a5a34", "#5a3820", "#b88a3a", "#c8b48a", "#5a2e4e", "#2a6a6a", "#b0602a", "#7e2e48",
          "#4a5a2a", "#3a3a5a", "#6a1a1a"]


# ─────────────────────────────── Teto, parede, esteios e lambri ───────────────────────────────
def pintar_parede(c: Camada) -> None:
    """Reboco caiado com nuvens de tom, manchas de umidade, rachaduras e pedra à mostra; teto de tábuas com vigotas
    em perspectiva, viga mestra, esteios com mãos-francesas, lambri de painéis e rodapé."""
    # reboco
    m = YA < CHAO
    v = 0.6 + 0.18 * (fbm(11) - 0.5) + 0.06 * (ruido(14, 2.2) - 0.5)
    v -= 0.26 * np.clip((70 - YA) / 40, 0, 1)                              # escurece junto do teto
    umid = np.clip((ruido(13, 34) - 0.58) * 4, 0, 1) * np.clip((YA - 110) / 90, 0, 1)
    v -= 0.14 * umid
    v -= 0.06 * (np.abs(np.sin(XA * 0.9 + YA * 0.13)) > 0.97)             # marcas da desempenadeira
    v = v + 0.035 * (ruido(20, 6) - 0.5)
    tinta(c, m, REBOCO, v + 0.02 * (hv(XA, YA, 19) - 0.5), 0.15)
    c.mascara(m & (hv(XA, YA, 21) > 0.996), REBOCO[2], 0.35)
    # borda das manchas de umidade (o anel mais escuro onde a água secou)

    # pedra à mostra onde o reboco caiu (com a borda do reboco fazendo sombra em cima)
    for (cx, cy, rx, ry, s) in ((262, 66, 20, 12, 1), (624, 150, 12, 20, 2), (430, 52, 15, 8, 3)):
        forma = ((XA - cx) / rx) ** 2 + ((YA - cy) / ry) ** 2 < 1 - 0.45 * ruido(300 + s, 4)
        fila = np.floor(YA / 5)
        desl = hv(fila, 0, 40 + s) * 9
        comp = 7 + np.floor(hv(fila, 1, 41 + s) * 6)
        bloco = np.floor((XA + desl) / comp)
        junta = ((YA % 5) < 1) | (((XA + desl) % comp) < 1)
        vv = 0.45 + 0.35 * hv(bloco, fila, s) + 0.14 * ((YA % 5) < 2) - 0.1 * (((XA + desl) % 10) > 8)
        tinta(c, forma & ~junta, PEDRA, vv, 0.5)
        c.mascara(forma & ~junta, REBOCO[4], 0.3)                          # pó de cal nas pedras
        c.mascara(forma & junta, REBOCO[2])
        borda_alta = forma & ~np.roll(forma, 1, 0)
        c.mascara(borda_alta | (forma & ~np.roll(forma, 1, 1)), REBOCO[1], 0.55)
        c.mascara(np.roll(forma, -1, 0) & ~forma, REBOCO[6], 0.7)          # quina clara do reboco embaixo

    # rachaduras
    g = np.random.default_rng(23)
    for (x, y, n) in ((214, 52, 30), (300, 168, 22), (612, 70, 26), (120, 44, 14), (402, 60, 26), (250, 180, 18)):
        for _ in range(n):
            c.p(x, y, REBOCO[0], 0.85)
            c.p(x + 1, y, REBOCO[6], 0.35)
            if g.random() < 0.18:                                           # galhinho da rachadura
                c.p(x - 1, y + 1, REBOCO[1], 0.6)
            x += int(g.integers(-1, 2))
            y += 1

    # teto de tábuas (visto de baixo) e as vigotas que fogem para o fundo
    teto = YA < 26
    vt = 0.3 + 0.1 * hv(np.floor(YA / 4), np.floor(XA / 40), 5) + 0.06 * (ruido_ret(15, 9, 1) - 0.5) - 0.14 * ((YA % 4) < 1) - 0.1 * (YA < 8)
    tinta(c, teto, NOGUEIRA, vt)
    for xb in range(-40, W + 80, 64):
        x_lonje = xb
        x_perto = FUGA[0] + (xb - FUGA[0]) * 1.35
        for y in range(0, 26):
            t = (26 - y) / 26
            xc = x_lonje + (x_perto - x_lonje) * t
            meia = 4 + 3.5 * t
            for x in range(int(xc - meia), int(xc + meia) + 1):
                u = (x - (xc - meia)) / (2 * meia)
                vv = 0.55 - 0.34 * u + 0.05 * math.sin(y * 0.8 + x) + (h01(x, y // 3, 6) - 0.5) * 0.08
                c.p(x, y, tp(NOGUEIRA, vv))
            c.p(xc - meia, y, NOGUEIRA[5])
            c.p(xc + meia, y, NOGUEIRA[0])

    # viga mestra (frente iluminada, face de baixo escura, fendas e cavilhas)
    for y in range(24, 40):
        for x in range(W):
            if y >= 37:
                vv = 0.08 + 0.04 * h01(x, y, 7)
            else:
                k = (y - 24) / 13
                vv = 0.5 - 0.28 * k + 0.07 * math.sin(x * 0.09 + 3 * math.sin(y * 0.7 + x * 0.013)) + (h01(x // 3, y, 8) - 0.5) * 0.1
                if y == 24:
                    vv = 0.72
            c.p(x, y, tp(NOGUEIRA, vv))
    for (x0, n) in ((40, 70), (210, 40), (380, 90), (540, 60)):            # fendas da madeira
        for i in range(n):
            yy = 30 + round(math.sin(i * 0.13) * 1.5)
            c.p(x0 + i, yy, NOGUEIRA[0])
            c.p(x0 + i, yy + 1, NOGUEIRA[5], 0.4)

    # esteios com mãos-francesas
    for (x0, w) in ((150, 9), (608, 9)):
        for y in range(40, CHAO):
            for x in range(x0, x0 + w):
                u = (x - x0) / (w - 1)
                vv = 0.55 - 0.32 * u + 0.07 * math.sin((y + 9 * math.sin(x * 0.8 + x0)) * 0.3) + (h01(x, y // 3, x0) - 0.5) * 0.12
                if x == x0:
                    vv = 0.78
                elif x == x0 + w - 1:
                    vv = 0.06
                c.p(x, y, tp(NOGUEIRA, vv))
        for y in range(70, 200, 37):                                        # fenda vertical
            for k in range(14):
                c.p(x0 + 4 + (k // 6) % 2, y + k, NOGUEIRA[0])
        for lado in (-1, 1):                                                # mão-francesa
            for i in range(22):
                bx = x0 + (w if lado > 0 else 0) + lado * i
                by = 62 - i
                for j in range(4):
                    c.p(bx, by + j, tp(NOGUEIRA, 0.5 - 0.1 * j + (0.2 if j == 0 else 0)))
        for (cy_) in (44, 98, 160):                                         # cavilhas
            c.p(x0 + 3, cy_, NOGUEIRA[0])
            c.p(x0 + 4, cy_, NOGUEIRA[6])

    # lambri: painéis almofadados, roda-meio e rodapé
    lam = (YA >= 206) & (YA < CHAO)
    vl = 0.42 + 0.06 * (ruido_ret(16, 1.2, 8) - 0.5)
    tinta(c, lam, NOGUEIRA, vl)
    c.ret(0, 204, W, 2, NOGUEIRA[6])
    c.ret(0, 206, W, 1, NOGUEIRA[2])
    c.ret(0, 202, W, 2, NOGUEIRA[4])
    for x0 in range(4, W, 38):
        px0, px1, py0, py1 = x0 + 4, x0 + 34, 212, 244
        c.ret(px0, py0, px1 - px0, 1, NOGUEIRA[1])                          # sulco de cima (sombra)
        c.ret(px0, py0, 1, py1 - py0, NOGUEIRA[1])
        c.ret(px0, py1, px1 - px0 + 1, 1, NOGUEIRA[6])                      # quina de luz embaixo
        c.ret(px1, py0, 1, py1 - py0, NOGUEIRA[5])
        m2 = caixa(px0 + 3, py0 + 3, px1 - 2, py1 - 2)
        vv = 0.55 + 0.06 * np.sin((XA - px0) * 0.7 + 4 * ruido_ret(17, 1.5, 6)) + 0.05 * (ruido(18, 3) - 0.5)
        tinta(c, m2, NOGUEIRA, vv)
        c.ret(px0 + 3, py0 + 2, px1 - px0 - 5, 1, NOGUEIRA[6])
        c.ret(px0 + 2, py0 + 3, 1, py1 - py0 - 5, NOGUEIRA[5])
        c.ret(px0 + 3, py1 - 2, px1 - px0 - 5, 1, NOGUEIRA[2])
    c.ret(0, CHAO - 6, W, 6, NOGUEIRA[2])
    c.ret(0, CHAO - 6, W, 1, NOGUEIRA[5])
    c.ret(0, CHAO - 1, W, 1, NOGUEIRA[0])


def ervas(c: Camada, x: int, y0: int, comp: int, seed: int) -> None:
    """Maço de ervas secas pendurado na viga: barbante, amarração e talos com folhas murchas."""
    g = np.random.default_rng(seed)
    for y in range(y0, y0 + 8):
        c.p(x, y, "#8a7650" if y % 2 else "#6a5838")
    c.ret(x - 2, y0 + 8, 5, 2, "#a08858")
    c.ret(x - 2, y0 + 8, 5, 1, "#c8b07a")
    for i in range(16):
        ang = (i / 15 - 0.5) * 0.9
        L = comp * (0.7 + 0.3 * g.random())
        for k in range(int(L)):
            xx = x + math.sin(ang) * k * 0.6 + (g.random() - 0.5) * 0.6
            yy = y0 + 10 + k
            cor = ("#4e5a2a", "#5e6a30", "#6e6a34", "#7a6a3a", "#3e4822")[(i + k // 3) % 5]
            c.p(xx, yy, cor)
            if k % 3 == 1 and g.random() < 0.6:
                c.p(xx + (1 if ang > 0 else -1), yy, "#8a8a48" if g.random() < 0.5 else "#6a7a38")


def lanterna(c: Camada, emis: np.ndarray, per: dict) -> None:
    """Lanterna de ferro com vidros, presa por um braço em voluta no esteio; acesa à tarde e à noite."""
    x, y = LANT
    for i in range(9):                                                       # braço em voluta
        c.p(159 + i, y - 12 - round(math.sin(i / 8 * math.pi) * 2), FERRO[4])
        c.p(159 + i, y - 11 - round(math.sin(i / 8 * math.pi) * 2), FERRO[1])
    c.ret(x - 1, y - 12, 2, 3, FERRO[3])
    c.ret(x - 4, y - 9, 9, 2, FERRO[4])                                       # chapéu
    c.ret(x - 3, y - 10, 7, 1, FERRO[5])
    c.p(x, y - 11, FERRO[5])
    k = per["vela"]
    for yy in range(y - 7, y + 3):
        for xx in range(x - 3, x + 4):
            if xx in (x - 3, x + 3) or yy == y - 7:
                c.p(xx, yy, FERRO[3] if xx == x - 3 else FERRO[1])
            elif xx == x:
                c.p(xx, yy, FERRO[2])
            else:
                d = abs(yy - (y - 2)) + abs(xx - x) * 0.6
                if k > 0:
                    cor = mistura("#fff0b8", "#d88a3a", min(1, d / 5))
                    c.p(xx, yy, cor)
                    emis[yy, xx] += cor * 1.4 * k
                else:
                    c.p(xx, yy, mistura("#6a7880", "#2a3238", min(1, d / 5)))
    c.ret(x - 4, y + 3, 9, 2, FERRO[4])
    c.ret(x - 4, y + 3, 9, 1, FERRO[5])
    c.p(x, y + 5, FERRO[2])


# ─────────────────────────────── Estante (área calma) ───────────────────────────────
def lombada(c: Camada, x: int, w: int, yt: int, yb: int, g) -> None:
    cor = cor_de(LIVROS[int(g.random() * len(LIVROS))]) * (0.8 + g.random() * 0.3)
    for j in range(w):
        k = 1.3 if j == 0 and w > 1 else 0.55 if j == w - 1 and w > 1 else 1.1 if j == 1 and w > 3 else 1.0
        for y in range(yt, yb + 1):
            c.p(x + j, y, np.clip(cor * k * (0.93 + 0.14 * h01(x + j, y // 2, 9)), 0, 1))
    c.ret(x, yt, w, 1, np.clip(cor * 0.7, 0, 1))
    ouro = tp(OURO, 0.55 + g.random() * 0.4)
    h = yb - yt
    if g.random() < 0.75 and h > 6:
        for by in ((yt + 2, yb - 2) if g.random() < 0.5 else (yt + 2, yt + 4, yb - 2)):
            c.ret(x + (1 if w > 2 else 0), by, max(1, w - (2 if w > 2 else 0)), 1, ouro)
    if w >= 3 and h > 10 and g.random() < 0.5:
        ly = yt + 5 + int(g.random() * max(1, h // 3))
        c.ret(x + 1, ly, w - 2, 3, tom("#1a1410", 1.0) if g.random() < 0.5 else tom("#d8c8a0", 0.8))
        c.p(x + w // 2, ly + 1, ouro)
    if g.random() < 0.3:
        c.p(x + int(g.random() * w), yb, np.clip(cor * 1.4, 0, 1))        # pé gasto


def frasco(c: Camada, x: int, yb: int, w: int, h: int, liquido: str, g) -> None:
    """Frasco de vidro com líquido, rolha, rótulo de papel, reflexo e borda do vidro."""
    lq = cor_de(liquido)
    nivel = yb - int(h * (0.35 + g.random() * 0.45))
    for yy in range(yb - h, yb + 1):
        for xx in range(w):
            borda = xx in (0, w - 1)
            if yy >= nivel:
                k = 0.6 + 0.6 * (1 - abs(xx - w * 0.35) / w)
                cor = np.clip(lq * k, 0, 1)
            else:
                cor = hexa("#2a3a40") * (0.8 + 0.3 * (1 - xx / w))
            if borda:
                cor = cor * 0.55 + hexa("#9ab0b0") * 0.2
            c.p(x + xx, yy, cor)
    c.ret(x, nivel, w, 1, np.clip(lq * 1.5, 0, 1))                         # menisco
    c.ret(x + 1, yb - h + 1, 1, h - 2, "#d8f0f0", 0.55)                    # reflexo
    gx = x + w // 2 - 1
    c.ret(gx, yb - h - 2, 3 if w > 4 else 2, 2, "#4a5a5c")                  # gargalo
    c.ret(gx, yb - h - 4, 3 if w > 4 else 2, 2, "#8a6236")                  # rolha
    c.p(gx, yb - h - 4, "#b08050")
    if w >= 5 and h >= 8:
        ry = yb - h // 2 - 1
        c.ret(x + 1, ry, w - 2, 3, "#d8c8a0")
        c.ret(x + 1, ry + 2, w - 2, 1, "#a89878")
        c.p(x + 2, ry + 1, "#5a3a2a")


def estante(c: Camada) -> None:
    x0, x1, ytop, yb = 18, 148, 50, CHAO
    g = np.random.default_rng(17)
    # costas de tábuas
    m = caixa(x0 + 6, ytop + 8, x1 - 6, yb - 12)
    v = 0.16 + 0.08 * (ruido_ret(171, 1.5, 9) - 0.5) - 0.08 * (((XA - x0 - 6) % 16) < 1)
    tinta(c, m, NOGUEIRA, v)
    # montantes
    for xa in (x0, x1 - 6):
        m = caixa(xa, ytop + 6, xa + 6, yb)
        u = (XA - xa) / 5
        v = 0.55 - 0.32 * u + 0.07 * np.sin(YA * 0.31 + XA * 1.7) + 0.06 * (ruido_ret(172 + xa, 1, 6) - 0.5)
        v = np.where(XA == xa, 0.8, np.where(XA == xa + 5, 0.08, v))
        tinta(c, m, NOGUEIRA, v)
    # cornija em molduras
    for (yy, hh, dx, vv) in ((ytop - 4, 2, 7, 0.7), (ytop - 2, 3, 5, 0.42), (ytop + 1, 2, 4, 0.82), (ytop + 3, 3, 2, 0.3), (ytop + 6, 2, 1, 0.55)):
        for y in range(yy, yy + hh):
            for x in range(x0 - dx, x1 + dx):
                c.p(x, y, tp(NOGUEIRA, vv + (0.12 if y == yy else 0) + (h01(x // 2, y, 31) - 0.5) * 0.08))
    for x in range(x0 - 3, x1 + 3, 4):                                       # dentículos
        c.ret(x, ytop + 1, 2, 2, NOGUEIRA[2])
    # rodapé
    c.ret(x0 - 2, yb - 12, x1 - x0 + 4, 12, NOGUEIRA[3])
    c.ret(x0 - 2, yb - 12, x1 - x0 + 4, 1, NOGUEIRA[6])
    c.ret(x0 - 2, yb - 9, x1 - x0 + 4, 1, NOGUEIRA[1])
    c.ret(x0 - 2, yb - 1, x1 - x0 + 4, 1, NOGUEIRA[0])
    vaos = [(ytop + 8, 94), (98, 132), (136, 170), (174, 208), (212, yb - 12)]
    for k, (yt, ybv) in enumerate(vaos):
        # sombra no alto do vão
        c.ret(x0 + 6, yt, x1 - x0 - 12, 3, "#000000", 0.45)
        x = x0 + 7
        while x < x1 - 9:
            r = g.random()
            alt_max = ybv - yt - 2
            if r < 0.58:                                                     # livros em pé
                n = 2 + int(g.random() * 6)
                for _ in range(n):
                    w = 2 + int(g.random() * 4)
                    if x + w > x1 - 7:
                        break
                    hh = int(alt_max * (0.55 + g.random() * 0.4))
                    lombada(c, x, w, ybv - hh, ybv - 1, g)
                    x += w
                x += 1
            elif r < 0.72 and x + 7 < x1 - 7:                               # frasco
                w = 5 + int(g.random() * 3)
                hh = int(min(alt_max - 6, 10 + g.random() * 10))
                frasco(c, x, ybv - 1, w, hh, ("#3aa880", "#b83a5a", "#d8a030", "#4a78c8", "#8a4ac0", "#6ab048")[int(g.random() * 6)], g)
                x += w + 2
            elif r < 0.8 and x + 16 < x1 - 7:                               # livros deitados
                y = ybv - 1
                for _ in range(2 + int(g.random() * 3)):
                    esp = 2 + int(g.random() * 2)
                    lw = 12 + int(g.random() * 4)
                    cor = cor_de(LIVROS[int(g.random() * len(LIVROS))]) * (0.85 + g.random() * 0.2)
                    c.ret(x, y - esp + 1, lw, esp, cor)
                    c.ret(x, y - esp + 1, lw, 1, np.clip(cor * 1.3, 0, 1))
                    c.ret(x, y, lw, 1, np.clip(cor * 0.6, 0, 1))
                    c.p(x + lw - 1, y - esp + 1, "#e8dcb8")
                    c.p(x + 2, y - 1, tp(OURO, 0.7))
                    y -= esp
                x += 17
            elif r < 0.87 and x + 12 < x1 - 7:                              # rolos de pergaminho
                for i in range(3):
                    yy = ybv - 3 - i * 3 if i < 2 else ybv - 5
                    xx = x + (i % 2) * 3 if i < 2 else x + 2
                    for j in range(11):
                        c.p(xx + j, yy, tp(PERG, 0.6 + 0.2 * (j % 3 == 0)))
                        c.p(xx + j, yy + 1, tp(PERG, 0.4))
                        c.p(xx + j, yy - 1, tp(PERG, 0.8))
                    c.p(xx, yy, PERG[2])
                    c.p(xx + 11, yy, "#3a2a1a")
                    c.p(xx + 5, yy, "#8a1e1e")
                x += 14
            elif r < 0.93 and x + 8 < x1 - 7 and alt_max > 14:              # ampulheta
                for yy in range(12):
                    meia = 3 - min(yy, 11 - yy) * 0.45
                    for xx in range(-3, 4):
                        if abs(xx) <= meia:
                            areia = (yy > 7 and abs(xx) <= meia) or (yy < 4 and yy > 1)
                            c.p(x + 4 + xx, ybv - 2 - yy, "#d8b070" if areia else "#4a5a60")
                c.ret(x, ybv - 2, 9, 1, NOGUEIRA[5])
                c.ret(x, ybv - 15, 9, 2, NOGUEIRA[5])
                c.ret(x, ybv - 15, 9, 1, NOGUEIRA[7])
                c.ret(x, ybv - 14, 1, 12, NOGUEIRA[4])
                c.ret(x + 8, ybv - 14, 1, 12, NOGUEIRA[2])
                c.p(x + 3, ybv - 11, "#e8f0f0")
                x += 11
            else:
                x += 2 + int(g.random() * 3)
        # a tábua da prateleira
        c.ret(x0 + 6, ybv, x1 - x0 - 12, 4, NOGUEIRA[4])
        c.ret(x0 + 6, ybv, x1 - x0 - 12, 1, NOGUEIRA[7])
        c.ret(x0 + 6, ybv + 3, x1 - x0 - 12, 1, NOGUEIRA[1])
        for xx in range(x0 + 8, x1 - 8, 7):
            c.p(xx, ybv + 1, NOGUEIRA[3])
    # pé anatômico de osso no vão do meio (o toque ortopédico)
    px, py = 108, 169
    c.ret(px - 1, py - 1, 22, 1, NOGUEIRA[2])
    ossos = ((0, -3, 3, 3), (3, -4, 3, 4), (6, -4, 2, 3), (8, -4, 3, 3))
    for (dx, dy, w, h) in ossos:                                              # calcâneo, tálus, navicular, cuneiformes
        for yy in range(h):
            for xx in range(w):
                c.p(px + dx + xx, py + dy + yy, tp(OSSO, 0.75 - 0.15 * yy - 0.1 * (xx == w - 1)))
    for i in range(5):                                                       # metatarsos e dedos
        for k in range(8 + (i == 0) * 2):
            c.p(px + 11 + k, py - 4 + i * 0.6 + k * 0.08, tp(OSSO, 0.8 - 0.25 * (k in (5, 8))))
    c.ret(px + 2, py - 1, 16, 1, NOGUEIRA[0])


def prancha(c: Camada) -> None:
    """Prancha de anatomia em pergaminho pregada na parede: coluna de perfil e esqueleto da mão, em sépia."""
    x0, y0, x1, y1 = 166, 66, 238, 170
    m = caixa(x0, y0, x1, y1)
    dist = np.minimum.reduce([XA - x0, x1 - 1 - XA, YA - y0, y1 - 1 - YA])
    v = 0.66 + 0.16 * (fbm(41) - 0.5) - 0.3 * np.clip(1 - dist / 6, 0, 1) - 0.1 * np.clip((ruido(42, 9) - 0.6) * 3, 0, 1)
    canto = (XA - (x1 - 14)) + (YA - (y1 - 14)) > 14                       # canto de baixo enrolado
    tinta(c, m & ~canto, PERG, v)
    dobra = m & canto & ((XA - (x1 - 14)) + (YA - (y1 - 14)) < 20)
    vv = 0.3 + 0.3 * ((XA - (x1 - 14)) + (YA - (y1 - 14)) - 14) / 6
    tinta(c, dobra & ((XA - x1 + 14) > (YA - y1 + 14) - 2), PERG, vv)
    c.ret(x0 + 2, y1, x1 - x0, 2, "#000000", 0.35)                         # sombra na parede
    c.ret(x1, y0 + 2, 2, y1 - y0 - 14, "#000000", 0.35)
    for (nx, ny) in ((x0 + 3, y0 + 3), (x1 - 4, y0 + 3), (x0 + 3, y1 - 4)):
        c.p(nx, ny, "#1a1410")
        c.p(nx - 1, ny - 1, "#8a8070")
    sep, sep2, ver = "#4a2e16", "#7a5430", "#8a1e18"
    for (yy, a, b) in ((y0 + 6, x0 + 10, x1 - 10), (y0 + 9, x0 + 18, x1 - 18)):  # título
        x = a
        while x < b:
            n = 1 + int(h01(x, yy, 3) * 4)
            c.ret(x, yy, min(n, b - x), 1, ver, 0.9)
            x += n + 1
    # coluna de perfil (cervical, torácica, lombar, sacro) com processos espinhosos
    for i in range(24):
        t = i / 23
        cy = y0 + 16 + i * 3.4
        cx = x0 + 20 + 3.2 * math.sin(t * math.pi * 2.0 - 0.4)
        larg = 3 + int(t * 4)
        c.ret(cx - larg / 2, cy, larg, 2, sep2, 0.95)
        c.ret(cx - larg / 2, cy, larg, 1, sep, 0.8)
        c.linha(cx + larg / 2, cy + 1, cx + larg / 2 + 3 + t * 2, cy + 2.5, sep, 0.8)
    for k in range(8):                                                       # sacro
        c.ret(x0 + 18 + k * 0.6, y0 + 97 + k, 6 - k * 0.6, 1, sep2, 0.9)
    for (yy) in (y0 + 30, y0 + 60, y0 + 88):                                 # legendas
        c.linha(x0 + 27, yy, x0 + 34, yy, sep, 0.6)
        c.ret(x0 + 35, yy - 1, 6, 1, sep, 0.6)
    # mão: rádio e ulna, carpo em bloco, cinco metacarpos e as falanges com as articulações marcadas
    hx, hy = x0 + 52, y0 + 92
    c.ret(hx - 6, hy + 3, 3, 8, sep2, 0.95)
    c.ret(hx + 2, hy + 3, 3, 8, sep2, 0.95)
    for (dx, dy) in ((-5, 0), (-2, 0), (1, 0), (4, 0), (-4, -2), (-1, -2), (2, -2)):
        c.ret(hx + dx, hy + dy, 2, 2, sep2, 0.95)
        c.p(hx + dx, hy + dy, sep, 0.9)
    for i, (dx0, ang, comp) in enumerate(((-6, -0.55, (5, 4, 3)), (-3, -0.12, (7, 5, 3, 2)), (0, 0.0, (7, 5, 4, 2)),
                                          (3, 0.12, (7, 5, 3, 2)), (5, 0.26, (6, 4, 3, 2)))):
        x, y = hx + dx0, hy - 3
        for k, L in enumerate(comp):
            for j in range(L):
                c.p(x + math.sin(ang) * j, y - math.cos(ang) * j, sep2 if j else sep, 0.95)
            x += math.sin(ang) * (L + 1)
            y -= math.cos(ang) * (L + 1)
    c.linha(x0 + 44, y0 + 18, x1 - 8, y0 + 18, sep, 0.4)


def bau_e_muletas(c: Camada) -> None:
    """Baú com cintas de ferro e a maleta de couro do médico em cima; duas muletas encostadas na parede."""
    x0, x1, yt, yb = 158, 232, 224, 257
    # tampa abaulada
    for y in range(yt - 4, yt + 4):
        for x in range(x0 - 1, x1 + 1):
            k = (y - yt + 4) / 8
            vv = 0.62 - 0.32 * k + 0.06 * math.sin(x * 0.4 + 2 * math.sin(y)) + (h01(x // 2, y, 51) - 0.5) * 0.1
            if y == yt - 4:
                vv = 0.75
            c.p(x, y, tp(CARVALHO, vv - 0.18))
    c.ret(x0 - 1, yt + 3, x1 - x0 + 2, 1, CARVALHO[0])
    for y in range(yt + 4, yb):
        for x in range(x0, x1):
            tab = (y - yt - 4) // 7
            vv = 0.42 + 0.1 * h01(tab, 3, 52) + 0.05 * math.sin(x * 0.35 + tab * 2) - 0.2 * ((y - yt - 4) % 7 == 6)
            c.p(x, y, tp(CARVALHO, vv - 0.12))
    for bx in (x0 + 8, x1 - 12):                                             # cintas de ferro com rebites
        for y in range(yt - 4, yb):
            c.p(bx, y, FERRO[4])
            c.p(bx + 1, y, FERRO[3])
            c.p(bx + 2, y, FERRO[1])
            c.p(bx + 3, y, FERRO[2])
            if (y - yt) % 6 == 0:
                c.p(bx + 1, y, FERRO[6])
    mx = (x0 + x1) // 2
    c.ret(mx - 4, yt + 2, 8, 9, FERRO[3])
    c.ret(mx - 4, yt + 2, 8, 1, FERRO[5])
    c.ret(mx - 1, yt + 5, 2, 3, "#060608")
    c.ret(mx - 4, yt + 10, 8, 1, FERRO[1])
    c.ret(x0, yb - 1, x1 - x0, 1, CARVALHO[0])
    # maleta do médico (couro com fecho de latão e alça)
    bx0, bx1, byt, byb = 172, 212, 206, yt - 4
    for y in range(byt, byb):
        for x in range(bx0, bx1):
            k = (x - bx0) / (bx1 - bx0)
            vv = 0.6 - 0.4 * k + 0.12 * (y < byt + 3) + (h01(x, y, 53) - 0.5) * 0.12
            c.p(x, y, tp(COURO, vv))
    c.ret(bx0 + 1, byt + 4, bx1 - bx0 - 2, 1, COURO[1])                        # vinco da boca
    for x in range(bx0 + 2, bx1 - 2, 3):
        c.p(x, byt + 6, COURO[5])                                            # costura
    c.ret(bx0 + 17, byt + 3, 8, 3, LATAO[4])
    c.ret(bx0 + 17, byt + 3, 8, 1, LATAO[6])
    c.p(bx0 + 20, byt + 5, LATAO[1])
    for i in range(14):                                                      # alça
        a = i / 13 * math.pi
        c.p(bx0 + 14 + i, byt - 1 - round(math.sin(a) * 6), COURO[3])
        c.p(bx0 + 14 + i, byt - round(math.sin(a) * 6), COURO[1])
    # muletas
    for (xb, xt, s) in ((238, 243, 1), (249, 255, 2)):
        for lado in (-2, 2):                                                 # as duas hastes que se abrem
            c.linha(xb, 255, xt + lado, 160, CARVALHO[5 if lado < 0 else 3])
            c.linha(xb + 1, 255, xt + lado + 1, 160, CARVALHO[2])
        c.linha(xb, 255, xb + (xt - xb) * 0.35, 222, CARVALHO[4])
        c.ret(xb - 1, 254, 3, 3, FERRO[2])                                    # ponteira
        c.ret(xt - 4, 156, 10, 4, COURO[4])                                    # almofada da axila
        c.ret(xt - 4, 156, 10, 1, COURO[6])
        c.ret(xt - 4, 159, 10, 1, COURO[1])
        hy = 200
        hx = xb + (xt - xb) * (255 - hy) / 95
        c.ret(hx - 2, hy, 6, 2, CARVALHO[6])                                   # empunhadura
        c.ret(hx - 2, hy + 1, 6, 1, CARVALHO[2])


# ─────────────────────────────── Negatoscópio e radiografias ───────────────────────────────
def rx_joelho(w: int, h: int) -> np.ndarray:
    """Radiografia do joelho de frente: fêmur distal, patela por cima, platô tibial, fíbula; cortical mais branca."""
    vv, uu = np.mgrid[0:h, 0:w].astype(np.float32)
    x = uu + 0.5 - w / 2
    y = vv + 0.5
    s = h / 60
    d = 0.05 + 0.05 * hv(uu, vv, 3)
    pm = (13.5 - 1.2 * np.abs(y - 30 * s) / (30 * s)) * w / 34                  # partes moles
    d = d + np.where(np.abs(x) < pm, 0.1 + 0.05 * (1 - np.abs(x) / pm), 0)
    # fêmur
    t = suave(14 * s, 29 * s, y)
    hw = (4.4 + 7.6 * t) * w / 34
    fundo = 31.5 * s - 2.8 * s * np.exp(-(x / 2.2) ** 2) - 3.0 * s * (np.abs(x) / np.maximum(hw, 1)) ** 4
    fem = (np.abs(x) <= hw) & (y <= fundo)
    dist = np.minimum(hw - np.abs(x), fundo - y)
    canal = (t < 0.25) & (np.abs(x) < hw - 1.6)
    df = np.where(dist < 1.3, 0.92, np.where(canal, 0.42, 0.56 + 0.12 * hv(uu // 2, vv // 2, 5)))
    # tíbia (com as espinhas)
    t2 = suave(36 * s, 47 * s, y)
    hwt = (11.2 - 6.8 * t2) * w / 34
    topo = 35.2 * s + 0.8 * (np.abs(x + 0.5) / np.maximum(hwt, 1)) ** 2 - 1.8 * np.exp(-((x + 0.5) / 1.6) ** 2)
    tib = (np.abs(x + 0.5) <= hwt) & (y >= topo)
    distt = np.minimum(hwt - np.abs(x + 0.5), y - topo)
    canal_t = (t2 > 0.8) & (np.abs(x + 0.5) < hwt - 1.6)
    dt = np.where(distt < 1.3, 0.92, np.where(canal_t, 0.44, 0.56 + 0.12 * hv(uu // 2, vv // 2, 6)))
    # fíbula
    fib = (((x - 10.3 * w / 34) / 2.8) ** 2 + ((y - 39.5 * s) / (3.2 * s)) ** 2 <= 1) | \
          ((y >= 42 * s) & (np.abs(x - (10.0 * w / 34 - (y - 42 * s) * 0.04)) <= 1.2))
    pat = ((x + 0.3) / 5.2) ** 2 + ((y - 25 * s) / (6.4 * s)) ** 2 <= 1
    osso = np.where(fem, df, 0) + np.where(tib, dt, 0)
    osso = np.maximum(osso, np.where(fib, 0.7, 0))
    osso = osso + np.where(pat, 0.16, 0) + np.where(pat & ~fem, 0.4, 0)
    d = np.maximum(d, osso * 0.95)
    # marcador de lado ("D")
    for (a, b) in ((2, 2), (2, 3), (2, 4), (2, 5), (2, 6), (3, 2), (4, 3), (4, 4), (4, 5), (3, 6)):
        d[b, a] = 1.0
    return np.clip(d, 0, 1)


def rx_coluna(w: int, h: int) -> np.ndarray:
    """Radiografia da coluna lombar de perfil: cinco corpos vertebrais com discos, pedículos, espinhosos e o sacro."""
    vv, uu = np.mgrid[0:h, 0:w].astype(np.float32)
    x, y = uu + 0.5, vv + 0.5
    d = 0.05 + 0.05 * hv(uu, vv, 7) + 0.08 * np.exp(-((x - w * 0.5) / (w * 0.4)) ** 2)
    for k in range(5):
        yc = 6.5 + k * 9.4
        cx = 12.5 - 2.6 * math.sin(math.pi * (k + 0.6) / 5.4)
        mh = 3.4 + 0.15 * k
        cunha = (x - cx) * (0.05 * k) / 6
        corpo = (np.abs(x - cx) <= 6) & (np.abs(y - yc - cunha) <= mh)
        dist = np.minimum(6 - np.abs(x - cx), mh - np.abs(y - yc - cunha))
        d = np.maximum(d, np.where(corpo, np.where(dist < 1.1, 0.95, 0.6 + 0.1 * hv(uu // 2, vv // 2, 8 + k)), 0))
        ped = (x > cx + 6) & (x < cx + 10) & (y > yc - mh) & (y < yc - 0.5)
        d = np.maximum(d, np.where(ped, 0.5, 0))
        esp = (x > cx + 9) & (x < cx + 17) & (np.abs(y - (yc + 0.5 + (x - cx - 9) * 0.3)) < 1.3 - (x - cx - 9) * 0.05)
        d = np.maximum(d, np.where(esp, 0.46, 0))
        fac = ((x - cx - 9.5) / 1.6) ** 2 + ((y - yc - mh - 0.6) / 1.6) ** 2 <= 1
        d = np.maximum(d, np.where(fac, 0.62, 0))
    sac = (y > 51) & (x > 9 + (y - 51) * 0.9) & (x < 22 + (y - 51) * 0.9)
    d = np.maximum(d, np.where(sac, 0.62 + 0.1 * hv(uu, vv, 13), 0))
    for (a, b) in ((w - 6, 2), (w - 6, 3), (w - 6, 4), (w - 6, 5), (w - 6, 6), (w - 5, 2), (w - 4, 3), (w - 4, 4), (w - 4, 5), (w - 5, 6)):
        d[b, a] = 1.0
    return np.clip(d, 0, 1)


def negatoscopio(c: Camada, emis: np.ndarray, per: dict) -> np.ndarray:
    """Caixa de nogueira com frontão, a pedra de luz que o acende, duas telas e as radiografias presas por clipes.
    Devolve a máscara (0..1) das telas acesas; o emissivo vai para `emis`."""
    x0, y0, x1, y1 = 298, 72, 394, 152
    # frontão em arco com a pedra de luz
    for y in range(58, y0 + 1):
        for x in range(x0 + 4, x1 - 4):
            topo = y0 - 12 * math.sqrt(max(0.0, 1 - ((x - (x0 + x1) / 2) / ((x1 - x0) / 2 - 4)) ** 2))
            if y >= topo + 2:
                vv = 0.5 - 0.25 * (y - topo) / 14 + 0.06 * math.sin(x * 0.5) + (h01(x, y, 61) - 0.5) * 0.08
                c.p(x, y, tp(NOGUEIRA, vv))
            elif y >= topo:
                c.p(x, y, NOGUEIRA[7])
    for k in range(-12, 13, 4):                                              # entalhe em folhas
        c.p((x0 + x1) / 2 + k * 2.6, y0 - 4 + abs(k) * 0.3, NOGUEIRA[1])
        c.p((x0 + x1) / 2 + k * 2.6 + 1, y0 - 5 + abs(k) * 0.3, NOGUEIRA[6])
    pcx, pcy = (x0 + x1) // 2, 63
    c.ret(pcx - 5, pcy + 1, 11, 3, LATAO[3])
    c.ret(pcx - 5, pcy + 1, 11, 1, LATAO[6])
    cristal = [(0, -4), (-1, -3), (0, -3), (1, -3), (-2, -2), (-1, -2), (0, -2), (1, -2), (2, -2), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, -1), (-1, 0), (0, 0), (1, 0), (0, 1)]
    for (dx, dy) in cristal:
        cor = "#e8fbff" if dx <= -1 and dy <= -2 else "#9ae8ff" if dx <= 0 else "#4ab0e0"
        c.p(pcx + dx, pcy + dy, cor)
        emis[pcy + dy, pcx + dx] += hexa(cor) * 1.4 * per["neg"]
    # caixa: moldura em degraus com cantoneiras de latão
    m = caixa(x0, y0, x1, y1)
    dist = np.minimum.reduce([XA - x0, x1 - 1 - XA, YA - y0, y1 - 1 - YA])
    v = 0.45 + 0.06 * np.sin(XA * 0.6 + 3 * ruido_ret(62, 1.4, 7)) + np.where(dist < 1, 0.3, 0) - np.where((dist >= 5) & (dist < 6), 0.25, 0)
    v = v - 0.12 * ((XA - x0) > (x1 - x0) * 0.5)
    tinta(c, m, NOGUEIRA, v)
    for (cx, cy, sx, sy) in ((x0, y0, 1, 1), (x1 - 1, y0, -1, 1), (x0, y1 - 1, 1, -1), (x1 - 1, y1 - 1, -1, -1)):
        for i in range(5):
            c.p(cx + sx * i, cy, LATAO[5 - (i > 2)])
            c.p(cx, cy + sy * i, LATAO[4 - (i > 2)])
        c.p(cx + sx, cy + sy, LATAO[6])
        c.p(cx + sx * 2, cy + sy * 2, LATAO[2])
    # telas
    telas = np.zeros((H, W), np.float32)
    paineis = ((305, 344, rx_joelho), (348, 387, rx_coluna))
    ty0, ty1 = 78, 142
    for (a, b, fn) in paineis:
        telas[ty0:ty1, a:b] = 1
        fw, fh = b - a - 6, ty1 - ty0 - 6
        img = fn(fw, fh)
        cor = hexa("#eaf6ff")[None, None, :] * np.ones((ty1 - ty0, b - a, 1), np.float32)
        escuro, claro = hexa("#0a121e"), hexa("#d4ebff")
        filme = escuro + (claro - escuro) * img[:, :, None] ** 1.15
        cor[3:3 + fh, 3:3 + fw] = filme
        cor[2, 3:3 + fw] *= 0.8                                             # borda do filme
        emis[ty0:ty1, a:b] = cor * per["neg"] * 1.25
        c.ret(a, ty0, b - a, ty1 - ty0, "#cfe0ee")
        mx = (a + b) // 2
        for dx in (-9, 8):                                                   # clipes
            c.ret(mx + dx - 1, ty0 - 1, 3, 4, FERRO[5])
            c.p(mx + dx, ty0 - 1, FERRO[6])
            emis[ty0 - 1:ty0 + 3, mx + dx - 1:mx + dx + 2] = 0
            telas[ty0 - 1:ty0 + 3, mx + dx - 1:mx + dx + 2] = 0
    c.ret(344, ty0, 4, ty1 - ty0, NOGUEIRA[3])
    c.ret(344, ty0, 1, ty1 - ty0, NOGUEIRA[6])
    c.ret(347, ty0, 1, ty1 - ty0, NOGUEIRA[1])
    # régua de baixo com o botão de latão e dois mostradores
    c.ret(x0 + 6, 144, x1 - x0 - 12, 6, NOGUEIRA[2])
    c.ret(x0 + 6, 144, x1 - x0 - 12, 1, NOGUEIRA[5])
    for (bx, cor) in ((x1 - 16, LATAO[5]), (x1 - 24, LATAO[4])):
        c.ret(bx, 145, 4, 4, LATAO[2])
        c.ret(bx, 145, 3, 3, cor)
        c.p(bx, 145, LATAO[7])
    c.ret(x0 + 10, 146, 10, 2, "#1a2a30")
    emis[146:148, x0 + 10:x0 + 20] = hexa("#4ad0ff") * 0.5 * per["neg"]
    c.ret(x0 + 2, y1, x1 - x0, 2, "#000000", 0.45)
    return telas


# ─────────────────────────────── Janela e a vila lá fora ───────────────────────────────
def no_vao(x, y) -> np.ndarray:
    return ((y >= JCY) & (x >= JX0) & (x < JX1) & (y < JBASE)) | ((y < JCY) & (np.hypot(x + 0.5 - JCX, y + 0.5 - JCY) <= JR))


VIDRO_K = 0.95                  # o plano do vidro, recuado na parede (encolhe para o ponto de fuga)


def vista(nome: str, per: dict) -> tuple[np.ndarray, np.ndarray]:
    """A vila vista da janela: céu da hora, serra, colinas, telhados, torre do relógio e árvores. Devolve (rgb, emissivo)."""
    rgb = np.zeros((H, W, 3), np.float32)
    em = np.zeros((H, W, 3), np.float32)
    ceu = {"manha": ("#3a78c8", "#8cc0ec", "#eaf0f0"), "tarde": ("#3a2e70", "#c86e86", "#ffc080"),
           "noite": ("#040a1e", "#0c1a40", "#1e2c5e")}[nome]
    a, b, c_ = (hexa(x) for x in ceu)
    t = np.clip((YA - 50) / 95, 0, 1)[:, :, None]
    faixa = np.floor(t * 16 + (ruido(401, 3) - 0.5)[:, :, None] * 1.2) / 16
    rgb[:] = np.where(faixa < 0.55, a + (b - a) * (faixa / 0.55), b + (c_ - b) * ((faixa - 0.55) / 0.45))
    nuv = ruido_ret(402, 26, 6) * 0.6 + ruido_ret(403, 10, 3) * 0.4
    forma = np.clip((nuv - 0.55) * 5, 0, 1) * np.clip(1 - np.abs(YA - 82) / 30, 0, 1)
    cn = {"manha": "#ffffff", "tarde": "#ffb0a0", "noite": "#2c3c70"}[nome]
    rgb += (hexa(cn) - rgb) * (np.floor(forma * 4) / 4 * 0.6)[:, :, None]
    if nome == "noite":
        g = np.random.default_rng(404)
        for _ in range(90):
            x, y = int(480 + g.random() * 106), int(52 + g.random() ** 1.4 * 80)
            rgb[y, x] += hexa("#e8eeff") * (0.4 + g.random() * 0.7)
        mx, my = 511, 74
        lua = np.hypot(XA - mx, YA - my)
        rgb += (np.exp(-lua / 14) * 0.4)[:, :, None] * hexa("#8aa6e0")
        disco = lua < 5.5
        crat = (ruido(405, 2) > 0.58) & disco
        rgb[disco] = hexa("#f0f2ff")
        rgb[crat] = hexa("#c4cae0")
        em[disco] = hexa("#f0f2ff") * 0.5
    elif nome == "tarde":
        sx, sy = 566, 136
        d = np.hypot(XA - sx, (YA - sy) * 1.2)
        rgb += (np.exp(-d / 18) * 0.9)[:, :, None] * hexa("#ffb060")
        disco = d < 7
        rgb[disco] = hexa("#fff2c0")
        em[disco] = hexa("#fff0c0") * 1.2
    # serra ao longe
    crista = 128 - 16 * (0.55 * ruido(406, 30)[0] + 0.3 * ruido(407, 11)[0] + 0.15 * ruido(408, 4)[0])
    serra = YA >= crista[None, :]
    cs = {"manha": ("#7a90b8", "#a4b6d4"), "tarde": ("#8a5a84", "#b07a8c"), "noite": ("#141e40", "#1e2a52")}[nome]
    neve = YA < crista[None, :] + 3 + 3 * ruido(409, 5)
    sc = np.where(neve[:, :, None] & (nome != "noite"), hexa("#e8eef8") * (0.95 if nome == "manha" else 0.85), hexa(cs[0]) + (hexa(cs[1]) - hexa(cs[0])) * ruido_ret(410, 3, 10)[:, :, None])
    rgb = np.where(serra[:, :, None], sc, rgb)
    # névoa do vale
    nev = {"manha": "#d8e4f0", "tarde": "#f0a890", "noite": "#26346a"}[nome]
    banda = np.exp(-((YA - 140) / 6) ** 2)[:, :, None] * 0.6
    rgb = rgb + (hexa(nev) - rgb) * banda
    # colinas com bosques
    col = 146 - 6 * ruido(411, 22)[0] - 3 * np.sin(np.arange(W) / 9.0)
    colina = YA >= col[None, :]
    cv = {"manha": ("#4a7a3a", "#6a9a48"), "tarde": ("#6a5a3a", "#9a7a48"), "noite": ("#0e1e1e", "#16282a")}[nome]
    tc = hexa(cv[0]) + (hexa(cv[1]) - hexa(cv[0])) * (0.5 + 0.5 * (ruido(412, 3) - 0.5) * 2)[:, :, None] * (1 - np.clip((YA - col[None, :]) / 20, 0, 1))[:, :, None]
    rgb = np.where(colina[:, :, None], tc, rgb)
    g = np.random.default_rng(413)
    for _ in range(40):                                                      # bosquezinhos
        x, y = 482 + g.random() * 104, 144 + g.random() * 10
        r = 1.5 + g.random() * 2
        mm = elipse(x, y, r, r * 1.2)
        rgb[mm] = hexa(cv[0]) * (0.6 + 0.3 * g.random())
    # casas da vila
    casas = ((484, 160, 14, 9), (497, 156, 12, 10), (510, 163, 16, 8), (524, 158, 11, 9), (560, 160, 13, 9), (572, 156, 14, 11), (536, 166, 15, 8), (585, 162, 10, 8))
    parede_c = {"manha": "#e8dcc0", "tarde": "#e8b890", "noite": "#3a3a52"}[nome]
    telha_c = {"manha": "#b4503a", "tarde": "#a8442e", "noite": "#2e1e28"}[nome]
    for i, (x, yb, w, hh) in enumerate(casas):
        y0 = yb - hh
        mp = caixa(x, y0, x + w, yb + 6)
        rgb[mp] = hexa(parede_c) * (0.85 + 0.15 * (i % 2))
        rgb[caixa(x, y0, x + 1, yb + 6)] *= 1.08
        rgb[caixa(x + w - 1, y0, x + w, yb + 6)] *= 0.7
        rgb[mp] *= (0.9 + 0.12 * ruido(420 + i, 2)[mp])[:, None]
        madeira_c = hexa("#5a3a24") * (0.5 if nome == "noite" else 1)
        rgb[caixa(x, y0 + 3, x + w, y0 + 4)] = madeira_c                     # viga do enxaimel
        for vx_ in range(x, x + w, 5):
            rgb[caixa(vx_, y0, vx_ + 1, yb + 6)] = madeira_c * 1.1
        rgb[caixa(x + w // 2 - 1, yb + 1, x + w // 2 + 1, yb + 6)] = hexa("#3a2414")
        alt = w * 0.5 + 1
        for yy in range(int(y0 - alt), y0 + 1):
            k = (yy - (y0 - alt)) / alt
            meia = (w / 2 + 1) * k
            for xx in range(int(x + w / 2 - meia), int(x + w / 2 + meia) + 1):
                if 0 <= xx < W:
                    fiada = (yy - int(y0 - alt)) % 2
                    rgb[yy, xx] = hexa(telha_c) * (0.75 + 0.3 * (xx < x + w / 2) - 0.15 * fiada)
        for jx in range(x + 2, x + w - 2, 4):                                 # janelas
            acesa = nome != "manha" and h01(jx, yb, 7) < (0.8 if nome == "noite" else 0.3)
            cor = hexa("#ffcf70") if acesa else hexa("#2a3040")
            rgb[y0 + 5:y0 + 7, jx:jx + 2] = cor
            if acesa:
                em[y0 + 5:y0 + 7, jx:jx + 2] = hexa("#ffc060") * (1.6 if nome == "noite" else 0.6)
        if i % 3 == 0:                                                        # chaminé e fumaça
            cx_ = x + w - 4
            rgb[int(y0 - alt * 0.6) - 3:int(y0 - alt * 0.6) + 1, cx_:cx_ + 2] = hexa("#6a5a50") * (0.5 if nome == "noite" else 1)
            for k in range(14):
                fx, fy = cx_ + 1 + k * 0.6 + math.sin(k * 0.8) * 0.8, y0 - alt * 0.6 - 4 - k * 1.3
                mm = elipse(fx, fy, 1 + k * 0.12, 1 + k * 0.1)
                fum = {"manha": "#f0f4f8", "tarde": "#f4d0c0", "noite": "#4a5478"}[nome]
                a_f = 0.5 * (1 - k / 14)
                rgb[mm] = rgb[mm] * (1 - a_f) + hexa(fum) * a_f
    # torre do relógio da vila (mostrador claro com ponteiros)
    tx = 548
    rgb[caixa(tx, 116, tx + 9, 170)] = hexa(parede_c) * 0.92
    rgb[caixa(tx, 116, tx + 2, 170)] *= 1.1
    rgb[caixa(tx + 7, 116, tx + 9, 170)] *= 0.72
    rgb[caixa(tx + 2, 120, tx + 7, 127)] = hexa("#f0e6cc")
    rgb[caixa(tx + 4, 121, tx + 5, 124)] = hexa("#1a1418")
    rgb[caixa(tx + 5, 123, tx + 6, 124)] = hexa("#1a1418")
    if nome != "manha":
        rgb[caixa(tx + 3, 138, tx + 6, 141)] = hexa("#ffcf70")
        em[caixa(tx + 3, 138, tx + 6, 141)] = hexa("#ffc060") * (1.4 if nome == "noite" else 0.5)
    for yy in range(100, 117):
        k = (yy - 100) / 16
        meia = 5.5 * k
        for xx in range(int(tx + 4.5 - meia), int(tx + 4.5 + meia) + 1):
            rgb[yy, xx] = hexa(telha_c) * (0.7 + 0.35 * (xx < tx + 4.5))
    rgb[97:100, tx + 4] = hexa("#6a5a50")                                    # haste do cata-vento (sem cruz:
    rgb[96, tx + 3:tx + 7] = hexa("#c89a40")                                  # nada religioso na arte)
    # árvores da frente (escuras) no pé da janela
    copa = YA > 170 - 5 * ruido(414, 4)
    rgb = np.where(copa[:, :, None], hexa(cv[0]) * (0.45 + 0.25 * ruido(415, 2)[:, :, None]), rgb)
    if nome == "noite":
        rgb *= 0.85
    return rgb, em


def janela(c: Camada, emis: np.ndarray, per: dict, nome: str) -> np.ndarray:
    """Arco de pedra com aduelas e fecho, vão recuado (ombreira, intradorso, peitoril), caixilho com mainel e travessa,
    vidraça de losangos de chumbo, cortina amarrada à esquerda e postigo aberto à direita, e o que está no peitoril.
    Devolve a transmissão do vidro (0..1)."""
    vao = no_vao(XA, YA)
    # moldura de pedra (aduelas)
    fora = no_vao((XA - JCX) / 1.16 + JCX, (YA - JCY) / 1.1 + JCY) & ~vao & (YA < JBASE + 1)
    ang = np.arctan2(YA - JCY, XA - JCX)
    adu = np.where(YA < JCY, np.floor((ang + math.pi) / (math.pi / 11)), np.floor(YA / 9) + 50)
    junta = np.where(YA < JCY, np.abs(((ang + math.pi) / (math.pi / 11)) % 1) < 0.08, (YA % 9) < 1)
    v = 0.45 + 0.3 * hv(adu, 1, 71) + 0.08 * (ruido(72, 2) - 0.5)
    tinta(c, fora & ~junta, PEDRA, v + 0.1)
    c.mascara(fora & junta, PEDRA[0])
    c.mascara(fora & ~np.roll(fora, 1, 0), PEDRA[7], 0.8)
    fecho = caixa(JCX - 5, JCY - JR - 9, JCX + 5, JCY - JR + 3) & ~vao
    tinta(c, fecho, PEDRA, 0.65 + 0.1 * (ruido(73, 2) - 0.5))
    c.ret(JCX - 5, JCY - JR - 9, 10, 1, PEDRA[7])
    c.ret(JCX + 4, JCY - JR - 9, 1, 11, PEDRA[1])
    # vão recuado: o vidro encolhe para o ponto de fuga
    vidro_plano = no_vao((XA - FUGA[0]) / VIDRO_K + FUGA[0], (YA - FUGA[1]) / VIDRO_K + FUGA[1]) & vao
    revel = vao & ~vidro_plano
    peitoril = revel & (YA >= JBASE - 6)
    ombreira = revel & (XA > JCX + 20) & ~peitoril
    intradorso = revel & ~peitoril & ~ombreira
    tinta(c, ombreira, REBOCO, 0.55 + 0.1 * (ruido(74, 2) - 0.5) - 0.2 * ((XA - JX1) > -2))
    tinta(c, intradorso, REBOCO, 0.3 + 0.08 * (ruido(75, 2) - 0.5))
    tinta(c, peitoril, PEDRA, 0.72 + 0.08 * (ruido(76, 2) - 0.5))
    c.ret(JX0 - 6, JBASE, JX1 - JX0 + 12, 5, PEDRA[5])                      # frente do peitoril
    c.ret(JX0 - 6, JBASE, JX1 - JX0 + 12, 1, PEDRA[7])
    c.ret(JX0 - 6, JBASE + 4, JX1 - JX0 + 12, 1, PEDRA[1])
    c.ret(JX0 - 4, JBASE + 5, JX1 - JX0 + 8, 2, "#000000", 0.4)
    # caixilho, mainel, travessa e chumbo em losangos
    vx = (XA - FUGA[0]) / VIDRO_K + FUGA[0]
    vy = (YA - FUGA[1]) / VIDRO_K + FUGA[1]
    borda = vidro_plano & ~no_vao((XA - JCX + 5) / 0.955 + JCX - 5, (YA - JCY - 2) / 0.955 + JCY + 2)
    mainel = vidro_plano & (np.abs(vx - JCX) < 1.6)
    trav = vidro_plano & (np.abs(vy - 118) < 1.6)
    madeira = borda | mainel | trav
    chumbo = vidro_plano & ~madeira & ((((XA + YA) % 14) < 1) | (((XA - YA) % 14) < 1))
    vidro = vidro_plano & ~madeira & ~chumbo
    tinta(c, madeira, NOGUEIRA, 0.4 + 0.2 * (np.roll(madeira, 1, 1) == 0) - 0.15 * (np.roll(madeira, -1, 1) == 0))
    c.mascara(chumbo, "#1a1c22")
    c.mascara(vidro, "#8090a0")
    trans = vidro.astype(np.float32) * (0.82 + 0.18 * hv(np.floor((XA + YA) / 14), np.floor((XA - YA) / 14), 77))
    trans = trans + chumbo.astype(np.float32) * 0.3
    # cortina amarrada (esquerda) e varão
    c.ret(462, 44, 150, 2, FERRO[3])
    c.ret(462, 44, 150, 1, FERRO[5])
    for (px_) in (460, 611):
        c.ret(px_ - 1, 42, 4, 5, LATAO[4])
        c.p(px_, 42, LATAO[7])
    for y in range(46, 214):
        if y < 132:
            xa, xb = 464, 492 - (y - 46) * 0.04
        elif y < 142:
            xa, xb = 466 + (y - 132) * 0.25, 485 - (y - 132) * 0.15
        else:
            k = (y - 142) / 72
            xa, xb = 468 - k * 6, 484 + k * 4
        for x in range(int(xa), int(xb) + 1):
            u = (x - xa) / max(1, xb - xa)
            dobra = math.sin(u * math.pi * (5 if y < 132 else 4) + (y - 46) * 0.01)
            vv = 0.48 + 0.26 * dobra - 0.15 * (u > 0.85) + (h01(x, y // 2, 78) - 0.5) * 0.06
            if y > 207:
                vv -= 0.15
            c.p(x, y, tp(CORTINA, vv))
        if y < 132:
            for x in range(int(xb), int(xb) + 2):
                c.p(x, y, "#000000", 0.35)
    for x in range(464, 488):                                                # cordão
        c.p(x, 137 + round(math.sin((x - 464) / 24 * math.pi) * 2), "#c8a050")
        c.p(x, 138 + round(math.sin((x - 464) / 24 * math.pi) * 2), "#7a5a28")
    for k in range(6):
        c.p(466 + (k % 2), 140 + k, "#c8a050")                                # borla
    for x in range(468, 485, 2):                                             # barra da cortina
        c.p(x, 213, CORTINA[6])
    # postigo aberto à direita (tábuas, travessas em Z, ferragens)
    for y in range(56, 186):
        for x in range(590, 607):
            tab = (x - 590) // 6
            vv = 0.42 + 0.12 * h01(tab, 2, 79) - 0.25 * ((x - 590) % 6 == 5) + 0.05 * math.sin(y * 0.4 + tab * 3) + (0.15 if (x - 590) % 6 == 0 else 0)
            c.p(x, y, tp(CARVALHO, vv - 0.2))
    for (yy) in (66, 172):
        c.ret(590, yy, 17, 4, CARVALHO[3])
        c.ret(590, yy, 17, 1, CARVALHO[5])
    c.linha(591, 168, 605, 72, CARVALHO[4])
    c.linha(592, 168, 606, 72, CARVALHO[2])
    for (yy) in (67, 173):
        c.ret(584, yy + 1, 12, 2, FERRO[2])
        c.p(595, yy + 1, FERRO[5])
    c.ret(607, 56, 2, 130, "#000000", 0.45)
    # no peitoril: vaso de alecrim, almofariz e a vela
    vx0 = 494
    for y in range(168, JBASE):
        meia = 5 - (y - 168) * 0.12
        for x in range(int(vx0 + 6 - meia), int(vx0 + 6 + meia) + 1):
            u = (x - (vx0 + 6 - meia)) / (2 * meia)
            c.p(x, y, tp(pal("#3a1a10", "#5a2a18", "#7e3e22", "#a0542e", "#c06a3a", "#d8865a"), 0.75 - 0.55 * u + 0.1 * (y == 168)))
    c.ret(vx0, 167, 13, 2, "#c06a3a")
    c.ret(vx0, 167, 13, 1, "#d8865a")
    g = np.random.default_rng(80)
    for i in range(26):                                                       # alecrim
        x, y = vx0 + 2 + g.random() * 9, 167
        ang = (g.random() - 0.5) * 0.9
        for k in range(int(6 + g.random() * 10)):
            c.p(x + math.sin(ang) * k, y - k, tp(VERDE, 0.4 + 0.4 * g.random()))
    mx0 = 553                                                                # almofariz de pedra
    for y in range(172, JBASE):
        meia = 5 - (y - 172) * 0.35
        for x in range(int(mx0 - meia), int(mx0 + meia) + 1):
            c.p(x, y, tp(PEDRA, 0.7 - 0.4 * (x - mx0 + meia) / (2 * meia + 0.1)))
    c.ret(mx0 - 5, 171, 11, 1, PEDRA[7])
    c.linha(mx0 + 1, 171, mx0 + 6, 163, PEDRA[6])
    c.linha(mx0 + 2, 171, mx0 + 7, 163, PEDRA[3])
    vela(c, emis, VELA_JAN[0], JBASE, 12, per["vela"])
    return trans


def vela(c: Camada, emis: np.ndarray, x: int, yb: int, alt: int, k: float) -> None:
    """Vela de cera num castiçal de latão: prato, cera com escorridos, pavio e, se acesa, a chama em três tons."""
    for dx in range(-5, 6):
        c.p(x + dx, yb - 1, LATAO[5 - (abs(dx) > 3) * 2] if dx < 2 else LATAO[2])
    c.ret(x - 4, yb - 2, 9, 1, LATAO[6])
    c.ret(x - 1, yb - 4, 3, 2, LATAO[4])
    c.p(x - 1, yb - 4, LATAO[7])
    c.ret(x + 5, yb - 4, 2, 2, LATAO[3])                                      # asinha
    for y in range(yb - 4 - alt, yb - 4):
        for dx in range(-1, 2):
            c.p(x + dx, y, ("#fff4e0", "#e8dcc4", "#b8a890")[dx + 1])
    c.p(x - 2, yb - 4 - alt + 3, "#f0e6d0")                                    # escorridos
    c.p(x - 2, yb - 4 - alt + 4, "#d8ccb4")
    c.p(x + 2, yb - 4 - alt + 6, "#d8ccb4")
    c.ret(x - 1, yb - 4 - alt, 3, 1, "#fffaf0")
    c.p(x, yb - 5 - alt, "#1a1410")
    if k > 0:
        chama = ((0, -2, "#fff8d8"), (0, -3, "#ffe8a0"), (0, -4, "#ffc860"), (0, -5, "#ff9a30"), (-1, -3, "#ffb050"), (1, -3, "#ff9a30"), (0, -6, "#ff7a20"))
        for (dx, dy, cor) in chama:
            yy = yb - 4 - alt + dy
            c.p(x + dx, yy, cor)
            emis[yy, x + dx] += hexa(cor) * 2.2 * k


# ─────────────────────────────── Escrivaninha e o que está nela ───────────────────────────────
def mesa(c: Camada, emis: np.ndarray, per: dict) -> None:
    c.z_atual = 0.45
    xa, xb, yt, yf = 288, 436, 189, 199                  # tampo: de trás (yt) até a quina da frente (yf)
    # pés de trás
    for x in (296, 424):
        for y in range(204, 258):
            c.ret(x, y, 4, 1, MOGNO[1])
            c.p(x, y, MOGNO[2])
    # tampo em perspectiva
    tampo = poli([(xa + 5, yt), (xb - 5, yt), (xb, yf), (xa, yf)])
    v = 0.48 + 0.08 * np.sin(XA * 0.08 + 5 * ruido_ret(81, 12, 1.2)) + 0.07 * (ruido(82, 3) - 0.5) + 0.12 * (YA - yt) / 10
    gasto = np.exp(-((XA - 360) / 30) ** 2 - ((YA - 197) / 3) ** 2)
    tinta(c, tampo, MOGNO, v + 0.1 * gasto)
    for (mx_, my_) in ((330, 196), (388, 193)):                               # manchas de tinta e de copo
        c.mascara(elipse(mx_, my_, 3, 1.2), "#100808", 0.5)
    c.mascara(np.abs(np.hypot((XA - 402) / 4.5, (YA - 197.5) / 1.4) - 1) < 0.18, MOGNO[1], 0.6)
    c.ret(xa, yf, xb - xa, 1, MOGNO[7])
    c.ret(xa, yf + 1, xb - xa, 3, MOGNO[4])
    c.ret(xa, yf + 4, xb - xa, 1, MOGNO[1])
    # saia com três gavetas e puxadores de latão
    for y in range(yf + 5, yf + 18):
        for x in range(xa + 2, xb - 2):
            vv = 0.4 + 0.05 * math.sin(x * 0.12 + 3 * math.sin(y * 0.5)) + (h01(x // 2, y, 83) - 0.5) * 0.06
            c.p(x, y, tp(MOGNO, vv))
    for (gx, gw) in ((xa + 8, 40), (xa + 54, 40), (xa + 100, 40)):
        c.ret(gx, yf + 7, gw, 9, MOGNO[2])
        c.ret(gx, yf + 7, gw, 1, MOGNO[0])
        c.ret(gx, yf + 15, gw, 1, MOGNO[5])
        c.ret(gx + gw - 1, yf + 7, 1, 9, MOGNO[5])
        for x in range(gx + 1, gx + gw - 1):
            for y in range(yf + 8, yf + 15):
                c.p(x, y, tp(MOGNO, 0.42 + 0.05 * math.sin(x * 0.2 + y) + (h01(x, y, 84) - 0.5) * 0.06))
        px_ = gx + gw // 2
        c.ret(px_ - 3, yf + 10, 7, 2, LATAO[3])
        c.ret(px_ - 3, yf + 10, 7, 1, LATAO[5])
        c.p(px_ - 2, yf + 10, LATAO[7])
        c.ret(px_ - 1, yf + 9, 3, 1, LATAO[2])
    c.ret(xa + 2, yf + 18, xb - xa - 4, 1, MOGNO[0])
    # pés da frente torneados e a travessa
    perfil = [6, 5, 4, 4, 5, 6, 5, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 5, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 5, 6]
    for x in (xa + 4, xb - 9):
        for j, lw in enumerate(perfil):
            xx = x + 3 - lw // 2
            for i in range(lw):
                c.p(xx + i, yf + 19 + j, tp(MOGNO, 0.7 - 0.5 * i / max(lw - 1, 1)))
    c.ret(xa + 8, 248, xb - xa - 16, 3, MOGNO[3])
    c.ret(xa + 8, 248, xb - xa - 16, 1, MOGNO[5])
    c.ret(xa + 8, 250, xb - xa - 16, 1, MOGNO[1])

    # vela (à esquerda) no castiçal
    vela(c, emis, VELA_MESA[0], 197, 12, per["vela"])
    # pilha de livros
    y = 197
    for (cor, larg, esp, dx) in (("#2a4470", 26, 4, 0), ("#8e2a2a", 24, 3, 2), ("#2f5e3a", 22, 4, -1), ("#c8b48a", 20, 3, 3)):
        x0 = 306 + dx
        base = hexa(cor)
        c.ret(x0, y - esp + 1, larg, esp, base)
        c.ret(x0, y - esp + 1, larg, 1, np.clip(base * 1.35, 0, 1))
        c.ret(x0, y, larg, 1, np.clip(base * 0.55, 0, 1))
        c.ret(x0 + larg, y - esp + 1, 2, esp, "#e8dcb8")
        c.ret(x0 + larg + 1, y - esp + 1, 1, esp, "#b8a888")
        for gx in (x0 + 2, x0 + larg - 3):
            c.ret(gx, y - esp + 1, 1, esp, tp(OURO, 0.75))
        y -= esp
    # prontuário aberto: capa, bloco de folhas, páginas curvas, anotações e o desenho da perna com a marca no joelho
    esq, dirx, gx_, top_, bot_ = 338, 386, 362, 183, 196
    c.mascara(poli([(esq - 2, bot_ + 2), (dirx + 2, bot_ + 2), (dirx + 1, top_ + 2), (esq - 1, top_ + 2)]), "#4a2414")
    c.ret(esq - 2, bot_ + 2, dirx - esq + 5, 1, "#2a1008")
    c.ret(esq - 1, bot_ + 1, dirx - esq + 3, 1, "#c8b890")
    for x in range(esq, dirx + 1):
        dist = abs(x + 0.5 - gx_)
        meia = (gx_ - esq) if x < gx_ else (dirx - gx_)
        t = min(1, dist / meia)
        ytop = top_ + 3.0 - 2.8 * math.sin(t * math.pi * 0.75) + 1.0 * t * t
        ybot = bot_ - 0.6 * math.sin(t * math.pi)
        for y in range(int(round(ytop)), int(round(ybot)) + 1):
            sombra = 0.64 + 0.36 * min(1, dist / 5)
            c.p(x, y, np.clip(hexa("#f0e6c8") * sombra * (0.94 if x < gx_ else 1), 0, 1))
        c.p(x, int(round(ytop)), np.clip(hexa("#fff8e4") * (0.7 + 0.3 * min(1, dist / 5)), 0, 1))
    c.ret(gx_, top_ + 3, 1, bot_ - top_ - 2, "#7a6a4a")
    c.ret(341, 186, 10, 1, "#7a1e18")                                        # nome do paciente
    for y in range(188, 195, 2):                                              # anamnese
        x = 341
        while x < gx_ - 2:
            n = 1 + int(h01(x, y, 85) * 4)
            for i in range(n):
                if x + i < gx_ - 2:
                    c.p(x + i, y, "#3a2e2a", 0.85)
            x += n + 1
    lx = 372                                                                  # a perna desenhada
    for (y, w_) in ((185, 2), (186, 2), (187, 2), (188, 2), (189, 2), (190, 2), (191, 2), (192, 2), (193, 2)):
        c.ret(lx, y, w_, 1, "#4a3a2a", 0.85)
    c.ret(lx - 1, 185, 1, 3, "#4a3a2a", 0.7)
    c.ret(lx, 194, 3, 1, "#4a3a2a", 0.85)
    c.mascara(np.abs(np.hypot(XA + 0.5 - 373, YA + 0.5 - 189.5) - 2.2) < 0.6, "#b81e1e", 0.95)
    for y in (186, 190, 192):
        c.ret(377, y, 6, 1, "#3a2e2a", 0.7)
    for y in range(bot_ + 2, bot_ + 8):                                       # fitinha marcadora
        c.p(363, y, "#a81e1e" if y % 3 else "#701010")
    # tinteiro e pena
    c.ret(388, 190, 7, 6, "#141a26")
    c.ret(388, 190, 7, 1, "#3a4a66")
    c.ret(389, 189, 5, 1, "#2a3448")
    c.p(389, 191, "#7a8ab0")
    c.ret(388, 196, 7, 1, "#0a0c12")
    pena = [(392, 189), (393, 187), (394, 185), (395, 183), (396, 181), (397, 179), (398, 177), (399, 175), (400, 173), (401, 171), (402, 169), (403, 167)]
    for i, (px_, py_) in enumerate(pena):
        c.p(px_, py_, "#e8e4dc")
        if i > 2:
            c.p(px_ + 1, py_, "#f8f4ec")
            c.p(px_ - 1, py_ + 1, "#c8c0b4")
            if i % 2:
                c.p(px_ + 2, py_ - 1, "#d8d2c8")
    # martelinho de reflexo (cabo de metal e a cabeça triangular de borracha)
    for x in range(344, 372):
        c.p(x, 199 - (x - 344) // 14, FERRO[5])
        c.p(x, 200 - (x - 344) // 14, FERRO[3])
    c.p(371, 197, FERRO[6])
    cab = [(0, 0, 0), (1, -1, 0), (1, 0, 0), (1, 1, 1), (2, -2, 0), (2, -1, 0), (2, 0, 1), (2, 1, 1), (2, 2, 2), (3, -3, 0), (3, -2, 1), (3, -1, 1), (3, 0, 1), (3, 1, 2), (3, 2, 2), (3, 3, 2)]
    for (dx, dy, k) in cab:
        c.p(340 + dx, 199 + dy - 1, ("#e05a3a", "#b83a24", "#7a2214")[k])
    c.ret(343, 197, 1, 3, FERRO[4])
    # goniômetro de latão (disco com marcas e os dois braços abertos)
    gcx, gcy = 405, 196
    c.mascara(elipse(gcx, gcy, 5, 2.2), LATAO[4])
    c.mascara(elipse(gcx, gcy, 5, 2.2) & (YA < gcy - 0.5), LATAO[6])
    for a in range(0, 360, 30):
        c.p(gcx + math.cos(math.radians(a)) * 4, gcy + math.sin(math.radians(a)) * 1.7, LATAO[1])
    c.p(gcx, gcy, LATAO[7])
    c.linha(gcx - 1, gcy, gcx - 13, gcy + 2, LATAO[5])
    c.linha(gcx - 1, gcy + 1, gcx - 13, gcy + 3, LATAO[2])
    c.linha(gcx + 1, gcy, gcx + 12, gcy - 4, LATAO[5])
    c.linha(gcx + 1, gcy + 1, gcx + 12, gcy - 3, LATAO[2])
    # lamparina de latão: base, reservatório, chaminé de vidro, chama (se acesa) e a alça
    lx, lb = LAMP[0], 198
    c.mascara(elipse(lx, lb - 1, 8, 2), LATAO[2])
    c.mascara(elipse(lx, lb - 2, 7, 1.6), LATAO[5])
    c.ret(lx - 2, lb - 5, 5, 3, LATAO[3])
    for y in range(lb - 14, lb - 4):
        k = (y - (lb - 14)) / 10
        meia = 5 * math.sin(k * math.pi) + 1.5
        for x in range(int(lx - meia), int(lx + meia) + 1):
            u = (x - lx) / (meia + 0.5)
            c.p(x, y, tp(LATAO, 0.62 - 0.45 * u + 0.25 * (abs(u + 0.4) < 0.18) - 0.1 * k))
    c.ret(lx - 3, lb - 16, 7, 2, LATAO[4])
    c.ret(lx - 3, lb - 16, 7, 1, LATAO[6])
    for i in range(9):                                                        # alça
        c.p(lx + 7 + round(math.sin(i / 8 * math.pi) * 3), lb - 13 + i, LATAO[3])
    acesa = per["lamp"] > 0
    for y in range(lb - 34, lb - 16):
        k = (y - (lb - 34)) / 18
        meia = 2.2 + 2.6 * math.sin(min(1, k * 1.2) * math.pi * 0.9)
        for x in range(int(lx - meia), int(lx + meia) + 1):
            u = (x - lx) / (meia + 0.5)
            borda = abs(u) > 0.7
            if acesa:
                cor = mistura("#ffe0a0", "#c08040", abs(u)) if not borda else hexa("#a07040")
            else:
                cor = mistura("#9aa8b0", "#5a6670", abs(u)) if not borda else hexa("#7a8890")
            c.p(x, y, cor, 0.85)
        if acesa:
            for x in range(int(lx - meia), int(lx + meia) + 1):
                emis[y, x] += hexa("#ffb050") * 0.12 * per["lamp"] * (1 - abs(x - lx) / (meia + 1))
    c.ret(lx - 1, lb - 32, 1, 12, "#ffffff", 0.55)                            # reflexo no vidro
    c.ret(lx - 2, lb - 35, 5, 1, LATAO[3])
    c.ret(lx - 1, lb - 17, 3, 1, "#3a2a1a")                                   # pavio
    if acesa:
        for (dx, dy, cor) in ((0, -18, "#fff8e0"), (0, -19, "#fff0c0"), (0, -20, "#ffd880"), (0, -21, "#ffb850"), (-1, -19, "#ffc060"), (1, -19, "#ffa040"), (0, -22, "#ff8a30")):
            c.p(lx + dx, lb + dy, cor)
            emis[lb + dy, lx + dx] += hexa(cor) * 2.2 * per["lamp"]


def cadeira(c: Camada) -> None:
    """Cadeira de espaldar de travessas com assento de palha trançada."""
    c.z_atual = 0.4
    x0, x1 = 262, 288
    for (x, alto) in ((x0, 168), (x1 - 4, 168)):                              # pés de trás / montantes
        for y in range(alto, 262):
            for i in range(4):
                c.p(x + i, y, tp(CARVALHO, 0.6 - 0.15 * i + 0.05 * math.sin(y * 0.4)))
        c.ret(x, alto - 3, 4, 3, CARVALHO[5])
        c.ret(x + 1, alto - 4, 2, 1, CARVALHO[6])
    for k, y in enumerate((174, 186, 198)):                                    # travessas curvas do espaldar
        for x in range(x0 + 4, x1 - 4):
            yy = y + round(math.sin((x - x0) / (x1 - x0) * math.pi) * 2)
            for j in range(4):
                c.p(x, yy + j, tp(CARVALHO, 0.62 - 0.14 * j))
    for y in range(214, 222):                                                 # assento de palha
        for x in range(x0 - 3, x1 + 3):
            tr = ((x + y) % 4 < 2) ^ ((x - y) % 4 < 2)
            c.p(x, y, tp(pal("#4a3a1e", "#6a5428", "#8a7034", "#a88a44", "#c4a458"), 0.45 + 0.3 * tr + 0.12 * (y == 214) - 0.2 * (y == 221)))
    c.ret(x0 - 3, 222, x1 - x0 + 6, 2, CARVALHO[2])
    for (x) in (x0 - 2, x1 - 1):                                              # pés da frente
        for y in range(224, 266):
            for i in range(4):
                c.p(x + i, y, tp(CARVALHO, 0.66 - 0.16 * i))
    c.ret(x0 - 1, 248, x1 - x0 + 2, 2, CARVALHO[3])
    c.ret(x0 - 1, 248, x1 - x0 + 2, 1, CARVALHO[5])


# ─────────────────────────────── Esqueleto anatômico ───────────────────────────────
def osso(c: Camada, x0, y0, x1, y1, r0, r1=None, dv=0.0) -> None:
    """Osso longo como cápsula sombreada: luz do alto à esquerda, borda mais escura, textura leve."""
    r1 = r0 if r1 is None else r1
    bx0, bx1 = int(min(x0, x1) - max(r0, r1) - 2), int(max(x0, x1) + max(r0, r1) + 3)
    by0, by1 = int(min(y0, y1) - max(r0, r1) - 2), int(max(y0, y1) + max(r0, r1) + 3)
    yy, xx = np.mgrid[by0:by1, bx0:bx1].astype(np.float32)
    px, py = xx + 0.5, yy + 0.5
    dx, dy = x1 - x0, y1 - y0
    L2 = max(dx * dx + dy * dy, 1e-6)
    t = np.clip(((px - x0) * dx + (py - y0) * dy) / L2, 0, 1)
    qx, qy = x0 + t * dx, y0 + t * dy
    dist = np.hypot(px - qx, py - qy)
    r = r0 + (r1 - r0) * t
    dentro = dist <= r
    L = math.sqrt(L2)
    nx, ny = dy / L, -dx / L                        # normal "para a direita" do eixo
    if nx < 0:
        nx, ny = -nx, -ny
    lado = ((px - qx) * nx + (py - qy) * ny) / np.maximum(r, 0.5)
    v = 0.66 - 0.32 * lado - 0.18 * (dist / np.maximum(r, 0.5)) ** 2 + dv + 0.06 * (hv(xx, yy, 91) - 0.5)
    m = np.zeros((H, W), bool)
    vv = np.zeros((H, W), np.float32)
    ya, yb_, xa_, xb_ = max(by0, 0), min(by1, H), max(bx0, 0), min(bx1, W)
    m[ya:yb_, xa_:xb_] = dentro[ya - by0:yb_ - by0, xa_ - bx0:xb_ - bx0]
    vv[ya:yb_, xa_:xb_] = v[ya - by0:yb_ - by0, xa_ - bx0:xb_ - bx0]
    tinta(c, m, OSSO, vv, 0.6)


def bola(c: Camada, cx, cy, rx, ry, dv=0.0) -> None:
    m = elipse(cx, cy, rx, ry)
    v = 0.7 - 0.3 * (XA + 0.5 - cx) / rx - 0.25 * (YA + 0.5 - cy) / ry + dv
    tinta(c, m, OSSO, v, 0.6)


def esqueleto() -> Camada:
    """Esqueleto de estudo no suporte de rodinhas: crânio, coluna, costelas uma a uma (com o vão aberto), pelve, braços,
    mãos, pernas com patela e pés. Contornado como sprite."""
    c = Camada(0.5)
    X = ESQX
    # suporte: base em cruz com rodinhas, haste e gancho
    for x in range(X - 18, X + 19):
        c.p(x, 264, FERRO[4] if abs(x - X) > 2 else FERRO[5])
        c.p(x, 265, FERRO[2])
    for (dx) in (-18, 18, -9, 9):
        c.ret(X + dx - 1, 265, 3, 3, FERRO[1])
        c.p(X + dx, 266, FERRO[5])
    c.ret(X - 2, 260, 5, 4, FERRO[3])
    c.ret(X - 2, 260, 5, 1, FERRO[5])
    for y in range(138, 260):
        c.p(X, y, FERRO[5])
        c.p(X + 1, y, FERRO[2])
    c.ret(X - 3, 228, 7, 2, FERRO[3])                                         # presilha do quadril
    # crânio
    for y in range(122, 137):
        k = (y - 122) / 14
        meia = 6.8 * math.sqrt(max(0.0, 1 - ((y - 130) / 8.5) ** 2)) if y < 131 else 6.8 - (y - 131) * 0.4
        for x in range(int(X - meia), int(X + meia) + 1):
            u = (x + 0.5 - X) / max(meia, 1)
            v = 0.72 - 0.3 * u - 0.12 * k + (0.1 if y < 126 and u < 0 else 0) + (h01(x, y, 92) - 0.5) * 0.05
            c.p(x, y, tp(OSSO, v))
    for (ox) in (-3, 3):                                                      # órbitas fundas com aro e arcada
        for (dx, dy) in ((-1, 0), (0, 0), (1, 0), (-1, 1), (0, 1), (1, 1), (0, 2)):
            c.p(X + ox + dx, 129 + dy, "#120e0a")
        c.p(X + ox + (1 if ox < 0 else -1), 131, "#3a2e22")
        for dx in (-1, 0, 1):
            c.p(X + ox + dx, 128, OSSO[7] if ox < 0 else OSSO[5])
        c.p(X + ox - 2, 130, OSSO[5] if ox < 0 else OSSO[3])
    c.p(X, 133, "#1e1610")                                                    # abertura nasal
    c.p(X - 1, 134, "#1e1610")
    c.p(X, 134, "#2a2018")
    c.p(X - 6, 132, OSSO[2])                                                  # zigomas e fossa temporal
    c.p(X + 6, 132, OSSO[1])
    c.p(X - 6, 128, OSSO[4])
    for x in range(X - 3, X + 4):                                             # dentes
        c.p(x, 136, OSSO[7] if x % 2 else OSSO[4])
        c.p(x, 137, OSSO[2])
    for y in range(138, 142):                                                 # mandíbula
        meia = 4.5 - (y - 138) * 0.6
        for x in range(int(X - meia), int(X + meia) + 1):
            c.p(x, y, tp(OSSO, 0.62 - 0.3 * (x - X) / 5 - 0.08 * (y - 138)))
    for x in range(X - 3, X + 4):
        c.p(x, 138, OSSO[6] if x % 2 else OSSO[3])
    # coluna cervical e torácica (atrás das costelas)
    for y in range(142, 186):
        bloco = (y - 142) % 3 != 2
        c.p(X - 1, y, OSSO[5] if bloco else OSSO[1])
        c.p(X, y, OSSO[4] if bloco else OSSO[1])
        c.p(X + 1, y, OSSO[2] if bloco else OSSO[0])
        if bloco and y > 174:
            c.p(X - 2, y, OSSO[4])
            c.p(X + 2, y, OSSO[2])
    # clavículas
    for i in range(12):
        c.p(X - 1 - i, 148 - round(math.sin(i / 11 * math.pi) * 0.8), OSSO[6])
        c.p(X + 1 + i, 148 - round(math.sin(i / 11 * math.pi) * 0.8), OSSO[4])
    # costelas: arco de trás (mais escuro) e arco da frente com a cartilagem até o esterno
    for i in range(10):
        yi = 150.5 + i * 2.45
        wr = 6.5 + 5.6 * math.sin(math.pi * (i + 2.2) / 14)
        for lado in (-1, 1):
            for k in range(16):
                t = k / 15
                x = X + lado * (1.5 + (wr - 1.5) * t)
                y = yi - 1 - 1.4 * math.sin(t * math.pi * 0.5)
                c.p(x, y, OSSO[2] if lado > 0 else OSSO[3])
            mediana = (X + lado * 1.5, min(yi + 5 + i * 0.3, 165)) if i >= 6 else (X + lado * 1.5, yi + 3.2)
            for k in range(22):
                t = k / 21
                x = X + lado * wr + (mediana[0] - X - lado * wr) * t
                y = yi + (mediana[1] - yi) * t + math.sin(t * math.pi) * 1.6
                cart = t > (0.72 if i < 6 else 0.5)
                tomo = (0.85 if lado < 0 else 0.55) - 0.25 * t + (0.08 if not cart else -0.05)
                c.p(x, y, tp(OSSO, tomo) if not cart else mistura(tp(OSSO, 0.55), "#b8b0a0", 0.4))
    for y in range(149, 166):                                                 # esterno
        meia = 1.6 if y < 153 else 1.0
        for x in range(int(X - meia), int(X + meia) + 1):
            c.p(x, y, tp(OSSO, 0.8 - 0.3 * (x - X)))
    c.p(X, 166, OSSO[3])
    # pelve: asas do ilíaco, sacro com forames, púbis e forames obturados
    for lado in (-1, 1):
        asa = [(X + lado * 2.5, 188), (X + lado * 5, 185), (X + lado * 9, 184.5), (X + lado * 11, 186.5), (X + lado * 10, 190),
               (X + lado * 7.5, 193), (X + lado * 6, 196)]
        m = poli(asa)
        fossa = elipse(X + lado * 7, 189, 2.6, 2.2)
        v = 0.62 - 0.22 * lado - 0.3 * fossa + 0.1 * (YA < 186.5)
        tinta(c, m, OSSO, v, 0.6)
        for i in range(8):                                                    # crista ilíaca clara
            c.p(X + lado * (4 + i), 185 + (i - 3.5) ** 2 * 0.12, OSSO[7] if lado < 0 else OSSO[5])
        aro = [(X + lado * 6, 195), (X + lado * 7, 197), (X + lado * 6.5, 199.5), (X + lado * 4, 201), (X + lado * 1.5, 201),
               (X + lado * 1, 199), (X + lado * 3, 196.5)]
        for (a_, b_), (c_, d_) in zip(aro, aro[1:] + aro[:1]):               # púbis e ísquio em volta do forame
            c.linha(a_, b_, c_, d_, OSSO[5] if lado < 0 else OSSO[3])
    for y in range(186, 197):
        meia = 2.5 - (y - 186) * 0.2
        for x in range(int(X - meia), int(X + meia) + 1):
            c.p(x, y, tp(OSSO, 0.55 - 0.25 * (x - X) / 3))
    for y in (188, 191, 194):
        c.p(X - 1, y, OSSO[1])
        c.p(X + 1, y, OSSO[1])
    # braços e mãos
    for lado, (ox, ex, wx) in ((-1, (X - 12, X - 15, X - 17)), (1, (X + 12, X + 15, X + 17))):
        bola(c, ox, 150, 2.2, 2.2, 0.05)
        osso(c, ox, 151, ex, 171, 1.6, 1.3)
        osso(c, ex - 1.5, 171, ex + 1.5, 171, 1.2)                           # epicôndilos
        osso(c, ex - 1, 172, wx - 1, 189, 0.8, 0.7)                          # rádio e ulna, com o vão
        osso(c, ex + 1, 172, wx + 1, 189, 0.8, 0.7, -0.08)
        for (dx, dy) in ((-1, 189), (0, 189), (1, 189), (-1, 190), (0, 190), (1, 190)):
            c.p(wx + dx, dy, OSSO[5] if dx < 1 else OSSO[3])
        for f, (fx, L) in enumerate(((-1, 8), (0.6, 9), (2, 7))):           # dedos separados, falanges marcadas
            for k in range(L):
                xx = wx + fx + (0.5 if k > 5 else 0) * (1 if fx > 0 else -1) * 0
                c.p(xx, 191 + k, (OSSO[6] if f == 0 else OSSO[4]) if k not in (3, 6) else OSSO[1])
        for k in range(4):                                                    # polegar, para a frente
            c.p(wx - 2.2 * (1 if lado < 0 else -1) * 0 + (-2 if lado < 0 else 3) - k * 0.3 * lado * -1, 191 + k, OSSO[5] if k < 3 else OSSO[2])
    # pernas com patela e pés
    for lado in (-1, 1):
        hx = X + lado * 6
        bola(c, hx, 197, 2.2, 2.2)
        osso(c, hx + lado * 1, 198, hx + lado * 3.5, 199, 1.3)               # colo e trocânter
        osso(c, hx + lado * 2.5, 200, X + lado * 5, 226, 2.0, 1.7)
        bola(c, X + lado * 5, 227.5, 3.4, 2.2, -0.05)                         # côndilos
        bola(c, X + lado * 5, 226.5, 1.7, 2.0, 0.15)                          # patela
        osso(c, X + lado * 5, 230, X + lado * 5, 252, 1.8, 1.3)
        osso(c, X + lado * 8, 232, X + lado * 7.5, 251, 0.6)                 # fíbula
        bola(c, X + lado * 5, 230.5, 3.4, 1.4, -0.08)                         # platô tibial
        for (dx, dy) in ((-1, 253), (0, 253), (1, 253), (-2, 254), (-1, 254), (0, 254), (1, 254), (2, 254)):
            c.p(X + lado * 5 + dx, dy, OSSO[5] if dx <= 0 else OSSO[3])
        for k in range(5):                                                    # dedos do pé para a frente
            c.p(X + lado * 5 - 2 + k, 255, OSSO[4] if k < 3 else OSSO[3])
            c.p(X + lado * 5 - 2 + k, 256, OSSO[6] if k % 2 == 0 else OSSO[2])
    c.contornar("#1a140e", 0.75)
    return c


# ─────────────────────────────── Maca ───────────────────────────────
def maca(c: Camada) -> None:
    """Maca de carvalho: pés torneados, prateleira com bacia e toalhas, estofado de couro capitonê, cabeceira inclinada
    com travesseiro, lençol com dobras caindo na frente, manta listrada, a tala com correias e o rolo de atadura."""
    c.z_atual = 0.72
    xa, xb = 466, 632
    # pés de trás
    for x in (476, 618):
        for y in range(248, 290):
            for i in range(4):
                c.p(x + i, y, tp(CARVALHO, 0.4 - 0.1 * i))
    # prateleira de baixo com a bacia e as toalhas
    c.ret(xa + 6, 280, xb - xa - 12, 4, CARVALHO[4])
    c.ret(xa + 6, 280, xb - xa - 12, 1, CARVALHO[6])
    c.ret(xa + 6, 283, xb - xa - 12, 1, CARVALHO[1])
    for y in range(271, 280):                                                 # bacia de louça
        k = (y - 271) / 9
        meia = 14 - k * 5
        for x in range(int(524 - meia), int(524 + meia) + 1):
            u = (x - 524) / meia
            c.p(x, y, mistura("#f0ece4", "#8a8a96", np.clip(0.2 + 0.6 * u * u + 0.3 * k, 0, 1)))
    c.ret(510, 270, 29, 1, "#2a4a8a")
    c.ret(510, 271, 29, 1, "#f8f6f0")
    for (y, cor) in ((276, "#e8e0d0"), (272, "#c8d8e0"), (268, "#e8e0d0")):  # toalhas dobradas
        c.ret(560, y, 30, 4, cor)
        c.ret(560, y, 30, 1, "#fffaf0")
        c.ret(560, y + 3, 30, 1, tom(cor, 0.7))
        c.ret(588, y, 2, 4, tom(cor, 0.75))
        c.ret(564, y + 1, 22, 1, "#8a2a2a" if y == 272 else "#2a4a8a", 0.5)
    # travessa da frente (sob o estofado)
    for y in range(242, 252):
        for x in range(xa, xb - 2):
            vv = 0.55 - 0.03 * (y - 242) + 0.06 * math.sin(x * 0.07 + 2 * math.sin(y * 0.9)) + (h01(x // 3, y, 101) - 0.5) * 0.1
            if y == 242:
                vv = 0.82
            if y == 251:
                vv = 0.12
            c.p(x, y, tp(CARVALHO, vv))
    for x in range(xa + 30, xb - 20, 36):                                     # entalhe de losango
        for k in range(-3, 4):
            c.p(x + k, 246 - (3 - abs(k)) // 2, CARVALHO[2])
            c.p(x + k, 247 + (3 - abs(k)) // 2, CARVALHO[6])
    # pés da frente torneados
    perfil = [7, 6, 5, 5, 6, 7, 6, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 5, 6, 7, 6, 6, 5]
    for x in (xa + 1, xb - 9):
        for j, lw in enumerate(perfil):
            xx = x + 3 - lw // 2
            for i in range(lw):
                c.p(xx + i, 252 + j, tp(CARVALHO, 0.76 - 0.6 * i / max(lw - 1, 1)))
        c.ret(x + 1, 297, 5, 2, FERRO[2])
    # cabeceira: montante de carvalho com pinha no alto
    for y in range(194, 252):
        for i in range(5):
            c.p(xb - 5 + i, y, tp(CARVALHO, 0.72 - 0.15 * i + 0.04 * math.sin(y * 0.5)))
    c.mascara(elipse(xb - 2.5, 191.5, 3.2, 3.5), CARVALHO[5])
    c.mascara(elipse(xb - 3.2, 190.5, 1.4, 1.5), CARVALHO[7])
    c.ret(xb - 6, 194, 7, 2, CARVALHO[3])
    # estofado de couro capitonê: tampo plano (de trás em yt até a frente em yf) e a frente
    yt, yf, yb = 222, 232, 242
    xc = 588                                                                 # onde o tampo começa a subir
    tampo = poli([(xa + 5, yt), (xc + 2, yt), (xc, yf), (xa + 2, yf)])
    vt = 0.52 + 0.12 * (YA - yt) / 10 + 0.06 * (ruido(102, 2) - 0.5)
    frente_m = caixa(xa + 2, yf, xc, yb)
    vf = 0.4 - 0.025 * (YA - yf) + 0.06 * (ruido(103, 2) - 0.5)
    # cabeceira inclinada: tampo em rampa e a face da frente
    rampa = poli([(xc, yf), (xb - 6, 206), (xb - 4, 196), (xc + 2, yt)])
    vr = 0.62 - 0.1 * (XA - xc) / 40 + 0.05 * (ruido(104, 2) - 0.5)
    face = poli([(xc, yf), (xb - 6, 206), (xb - 5, 206), (xb - 5, yb), (xc, yb)])
    vface = 0.34 - 0.03 * (YA - 206) / 10 + 0.05 * (ruido(105, 2) - 0.5)
    # capitonê: afundado em losango entre os botões (o couro estufa entre eles)
    def capitone(u, v, passo_u, passo_v):
        cu = (u / passo_u) % 1 - 0.5
        cv = (v / passo_v + 0.5 * (np.floor(u / passo_u) % 2)) % 1 - 0.5
        return np.abs(cu) + np.abs(cv)
    ct = capitone(XA - xa, (YA - yt) * 2.2, 12, 11)
    tinta(c, tampo, COURO, vt + 0.12 * (ct - 0.25))
    cf = capitone(XA - xa, YA - yf, 12, 10)
    tinta(c, frente_m, COURO, vf + 0.12 * (cf - 0.25))
    tinta(c, rampa, COURO, vr)
    tinta(c, face, COURO, vface)
    c.mascara(tampo & (ct < 0.07), COURO[0])                                  # botões
    c.mascara(frente_m & (cf < 0.07), COURO[0])
    c.mascara(tampo & (np.abs(ct - 0.5) < 0.04), COURO[2], 0.6)               # vincos
    c.ret(xa + 2, yf, xc - xa - 2, 1, COURO[6])                               # quina da frente (luz)
    c.ret(xa + 2, yb - 1, xc - xa - 2, 1, COURO[0])
    c.linha(xc, yf, xb - 6, 206, COURO[6])
    c.linha(xc + 2, yt, xb - 4, 196, COURO[5])
    for x in range(xa + 3, xc, 3):                                             # pesponto do vivo
        c.p(x, yf + 1, "#c8a070", 0.6)
    # travesseiro de linho na rampa
    ang = math.atan2(206 - yf, (xb - 6) - xc)
    pcx, pcy = 610, 205
    u = (XA + 0.5 - pcx) * math.cos(ang) + (YA + 0.5 - pcy) * math.sin(ang)
    v = -(XA + 0.5 - pcx) * math.sin(ang) + (YA + 0.5 - pcy) * math.cos(ang)
    trav = (np.abs(u) / 14) ** 2.6 + (np.abs(v) / 6.5) ** 2.2 < 1
    vv = 0.82 - 0.28 * (v / 6.5) - 0.12 * (u / 14) ** 2 + 0.06 * (ruido(106, 2) - 0.5)
    tinta(c, trav, LINHO, vv, 0.6)
    c.mascara(trav & (np.abs(v + 0.5) < 0.6) & (np.abs(u) < 9), LINHO[4], 0.7)  # vinco no meio
    c.mascara(trav & ~np.roll(trav, -1, 0), LINHO[2])
    # lençol dobrado sobre o meio do estofado, caindo um palmo na frente
    lx0, lx1 = 502, 584
    topo_l = poli([(lx0 + 3, yt), (lx1 - 1, yt), (lx1, yf), (lx0, yf)])
    v = 0.8 + 0.05 * np.sin(XA * 0.5 + YA * 1.3) * (np.sin(XA * 0.11) > 0.3) + 0.04 * (ruido(107, 3) - 0.5) - 0.12 * ((YA - yt) < 1)
    tinta(c, topo_l, LINHO, v)
    for (a_, b_, cc) in ((510, 225, 526), (546, 224, 560), (566, 227, 580)):    # rugas
        c.linha(a_, b_, cc, b_ + 2, LINHO[4])
        c.linha(a_, b_ + 1, cc, b_ + 3, LINHO[7])
    barra = 250 + 1.2 * np.sin(XA * 0.21) + 0.8 * np.sin(XA * 0.09 + 1)
    caida = (XA >= lx0) & (XA < lx1) & (YA >= yf) & (YA < barra)
    dobra = np.sin((XA - lx0) * 0.45 + 0.6 * np.sin(YA * 0.1)) * np.clip((YA - yf) / 8, 0, 1)
    v = 0.68 + 0.16 * dobra - 0.12 * (YA - yf) / 18 + 0.04 * (ruido(108, 2) - 0.5)
    tinta(c, caida, LINHO, v, 0.5)
    c.mascara(caida & (YA >= barra - 1), LINHO[2])
    c.mascara(caida & (YA >= barra - 3) & (YA < barra - 2), LINHO[3], 0.6)    # bainha costurada
    c.mascara(caida & ((XA == lx0) | (XA == lx1 - 1)), LINHO[3])
    c.ret(lx0, yf, lx1 - lx0, 1, LINHO[7])
    # manta de lã dobrada em camadas nos pés (lã castanho-avermelhada, faixa creme na borda)
    mx0, mx1 = 471, 499
    LA = pal("#2a120c", "#421c12", "#5e2a1a", "#7a3a24", "#94502e", "#ac6a3e")
    for y in range(212, yf + 1):
        for x in range(mx0, mx1):
            if y < 215:                                                       # face de cima da pilha
                if x < mx0 + (215 - y) * 0.6 or x > mx1 - 1 - (215 - y) * 0.4:
                    continue
                vv = 0.75 + 0.06 * math.sin(x * 1.3)
                faixa = (x - mx0) in (3, 4, mx1 - mx0 - 5, mx1 - mx0 - 4)
            else:                                                             # as dobras de frente, arredondadas
                dentro_c = (y - 215) % 5
                vv = (0.72, 0.6, 0.5, 0.38, 0.18)[dentro_c] - 0.06 * ((y - 215) // 5) - 0.3 * (x >= mx1 - 2)
                faixa = dentro_c == 1 and ((y - 215) // 5) % 2 == 0
            cor = mistura(tp(LA, vv + (h01(x, y, 109) - 0.5) * 0.1), "#d8c8a0", 0.75) if faixa else tp(LA, vv + (h01(x, y, 109) - 0.5) * 0.1)
            c.p(x, y, cor)
    for x in range(mx0 + 1, mx1 - 1, 2):                                       # franja
        c.p(x, yf + 1, "#d8c8a0")
        c.p(x, yf + 2, "#a89878")
    # tala de madeira acolchoada com duas correias e fivelas; o rolo de atadura
    for x in range(512, 556):
        c.p(x, 223, CARVALHO[7])
        c.p(x, 224, CARVALHO[5])
        c.p(x, 225, CARVALHO[3])
        c.p(x, 226, CARVALHO[1])
        if x % 9 == 0:
            c.p(x, 224, CARVALHO[2])
    c.ret(512, 222, 44, 1, "#e8dcc0")
    c.ret(513, 227, 43, 1, "#000000", 0.35)
    for bx in (521, 544):
        c.ret(bx, 222, 4, 6, COURO[3])
        c.ret(bx, 222, 4, 1, COURO[6])
        c.ret(bx + 1, 224, 2, 2, LATAO[5])
        c.p(bx + 1, 224, LATAO[7])
    for x in range(506, 512):                                                 # ponta da correia solta
        c.p(x, 225 + (x - 506) // 2, COURO[4])
    rx_, ry_ = 567, 226
    for y in range(ry_ - 3, ry_ + 4):
        for x in range(rx_ - 4, rx_ + 4):
            u_ = (y - ry_) / 3.5
            if abs(u_) <= 1:
                c.p(x, y, tp(LINHO, 0.85 - 0.4 * u_ * u_ - 0.2 * (x > rx_ + 1)))
    c.mascara(elipse(rx_ + 3.5, ry_ + 0.5, 1.6, 3.4), LINHO[6])
    c.p(rx_ + 3, ry_, LINHO[3])
    for x in range(rx_ - 12, rx_ - 4):                                        # ponta da atadura desenrolada
        c.p(x, ry_ + 3 + (x - rx_ + 12) // 4, LINHO[6])
        c.p(x, ry_ + 4 + (x - rx_ + 12) // 4, LINHO[4])


def banquinho(c: Camada) -> None:
    """Banquinho de dois degraus para subir na maca."""
    c.z_atual = 0.85
    x0, x1 = 512, 552
    for (x) in (x0 + 2, x1 - 6):
        for y in range(296, 318):
            for i in range(4):
                c.p(x + i, y, tp(CARVALHO, 0.6 - 0.14 * i))
    for (y, xa, xb) in ((290, x0, x1), (304, x0 - 3, x1 + 3)):
        for yy in range(y, y + 5):
            for x in range(xa, xb):
                vv = 0.72 - 0.12 * (yy - y) + 0.05 * math.sin(x * 0.3 + yy) + (h01(x, yy, 111) - 0.5) * 0.1
                if yy == y:
                    vv = 0.88
                if yy == y + 4:
                    vv = 0.18
                c.p(x, yy, tp(CARVALHO, vv))
        for x in range(xa + 4, xb - 3, 9):
            c.p(x, y + 2, CARVALHO[1])


# ─────────────────────────────── Chão e tapete ───────────────────────────────
def pintar_chao() -> Camada:
    """Assoalho de tábuas que fogem para o fundo: junta, emenda de topo com pregos, veio, nó, desgaste no caminho;
    o tapete vermelho com barra azul, filete de ouro, medalhão e franja."""
    c = Camada(0.0)
    m = YA >= CHAO
    fx, fy = FUGA
    dy = np.maximum(YA + 0.5 - fy, 1)
    u = (XA + 0.5 - fx) / dy * 7.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 7.0
    junta = (fr < 1.0 / larg_px) | (fr > 1 - 0.4 / larg_px)
    prof = 2300.0 / dy
    seg_desl = hv(tab, 7, 121) * 3
    seg = np.floor(prof / 3 + seg_desl)
    fs = (prof / 3 + seg_desl) - seg
    passo = 2300.0 / dy ** 2 / 3
    emenda = fs < passo * 1.2
    prego = (fs >= passo * 1.2) & (fs < passo * 2.6) & ((np.abs(fr - 0.22) < 0.9 / larg_px) | (np.abs(fr - 0.78) < 0.9 / larg_px))
    base = 0.4 + 0.2 * hv(tab, seg, 122)
    veio = 0.06 * np.sin((fr * 5 + hv(tab, seg, 123) * 6) * math.pi * 2 + 3 * ruido(124, 6) * (1 + 0 * prof))
    no = np.exp(-(((fr - hv(tab, seg, 125)) * larg_px / 1.6) ** 2 + ((fs - 0.5) / (passo * 2.5)) ** 2)) * (hv(tab, seg, 126) > 0.7)
    caminho = np.exp(-((XA - 380 - (YA - 300) * 0.4) / 70) ** 2) * 0.08
    v = base + veio - 0.25 * no + caminho - 0.16 * np.clip((CHAO + 8 - YA) / 8, 0, 1)
    v = v + 0.1 * (fr < 2.0 / larg_px)                                       # quina de luz da tábua
    tinta(c, m & ~junta & ~emenda, CARVALHO, v - 0.08)
    c.mascara(m & (junta | emenda), "#140c06")
    c.mascara(m & prego & ~junta, FERRO[1])
    # tapete: campo de guls em octógono, medalhão central, barra azul com rosetas, filetes, trama e desgaste
    ty0, ty1 = 268, 340
    xl0, xr0, xl1, xr1 = 262, 470, 230, 504
    t = (YA + 0.5 - ty0) / (ty1 - ty0)
    xl, xr = xl0 + (xl1 - xl0) * t, xr0 + (xr1 - xr0) * t
    dentro = (YA >= ty0) & (YA < ty1) & (XA >= xl) & (XA < xr)
    s = (XA + 0.5 - xl) / np.maximum(xr - xl, 1)
    S, T = s * 3.6, t * 1.0                                                   # coordenadas em proporção real (3,6 x 1)
    b = np.minimum(np.minimum(S, 3.6 - S), np.minimum(T, 1 - T))              # distância à borda
    gasto = 0.08 * (ruido(127, 4) - 0.5) - 0.14 * np.exp(-((s - 0.55) / 0.18) ** 2 - ((t - 0.62) / 0.28) ** 2)
    trama = 0.05 * ((YA % 2) == 0)
    # campo
    campo = dentro & (b >= 0.2)
    cu = ((S - 0.2) / 0.4) % 1 - 0.5
    cv = ((T - 0.2) / 0.3) % 1 - 0.5
    col = np.floor((S - 0.2) / 0.4)
    octo = np.maximum.reduce([np.abs(cu), np.abs(cv), (np.abs(cu) + np.abs(cv)) * 0.72])
    gul_aro = np.abs(octo - 0.3) < 0.07
    gul_miolo = octo < 0.12
    gul_cruz = ((np.abs(cu) < 0.03) | (np.abs(cv) < 0.04)) & (octo < 0.24)
    tinta(c, campo, TAPETE, 0.52 + gasto + trama)
    c.mascara(campo & (octo < 0.3) & ~gul_miolo, TAPETE[2], 0.7)
    c.mascara(campo & gul_aro, np.where((col % 2 == 0)[:, :, None], AZUL[3], OURO[2]))
    c.mascara(campo & gul_cruz, OURO[3], 0.8)
    c.mascara(campo & gul_miolo, AZUL[4])
    c.mascara(campo & ((np.abs(cu) > 0.46) & (np.abs(cv) < 0.08)), OURO[1], 0.7)   # ganchinhos entre os guls
    # medalhão central em octógono
    mu, mv = (S - 1.8) / 0.62, (T - 0.5) / 0.3
    mo = np.maximum.reduce([np.abs(mu), np.abs(mv), (np.abs(mu) + np.abs(mv)) * 0.72])
    med = dentro & (mo < 1)
    tinta(c, med, AZUL, 0.45 + gasto + trama)
    c.mascara(med & (np.abs(mo - 0.92) < 0.06), OURO[4])
    c.mascara(med & (np.abs(mo - 0.78) < 0.05), TAPETE[4])
    estrela = (np.minimum(np.abs(mu), np.abs(mv)) < 0.08) | (np.abs(np.abs(mu) - np.abs(mv)) < 0.07)
    c.mascara(med & (mo < 0.6) & estrela, OURO[3])
    c.mascara(med & (mo < 0.22), TAPETE[5])
    c.mascara(med & (mo < 0.1), OURO[5])
    # barra: azul com rosetas, guarda vermelha em zigue-zague, filetes de ouro
    barra = dentro & (b < 0.2) & (b >= 0.045)
    tinta(c, barra, AZUL, 0.45 + gasto + trama)
    ao_longo = np.where(np.minimum(S, 3.6 - S) < np.minimum(T, 1 - T), T, S)
    ros_u = (ao_longo / 0.16) % 1 - 0.5
    ros_v = (b - 0.122) / 0.05
    roseta = (np.abs(ros_u) * 1.6 + np.abs(ros_v) < 0.75)
    c.mascara(barra & roseta, TAPETE[4])
    c.mascara(barra & roseta & (np.abs(ros_u) * 1.6 + np.abs(ros_v) < 0.3), OURO[4])
    zig = np.abs(((ao_longo / 0.05) % 1) - 0.5) * 2
    guarda = dentro & (b < 0.045)
    tinta(c, guarda, TAPETE, 0.4 + gasto)
    c.mascara(guarda & (np.abs(b / 0.045 - zig) < 0.28), OURO[3], 0.8)
    c.mascara(dentro & ((np.abs(b - 0.2) < 0.012) | (np.abs(b - 0.045) < 0.01)), OURO[4])
    # fios gastos (a trama crua aparecendo) e a borda de trás
    puido = dentro & (ruido(128, 2) > 0.82) & (gasto < -0.06)
    c.mascara(puido, "#b8a888", 0.55)
    c.mascara(dentro & (np.roll(dentro, 1, 0) == 0), TAPETE[1])
    # franja na frente
    for x in range(xl1, xr1, 2):
        for k in range(4):
            c.p(x + (k == 3), ty1 + k, "#d8ccb0" if k < 3 else "#a89c80")
    z = np.clip((YA - CHAO) / (H - CHAO), 0, 1)
    c.z = np.where(YA >= CHAO, z, 0).astype(np.float32)
    return c


def sombras_de_contato() -> Camada:
    c = Camada(0.0)
    for (cx, cy, rx, ry, a) in ((362, 262, 82, 7, 0.65), (549, 296, 92, 9, 0.6), (452, 266, 24, 3, 0.6), (275, 266, 20, 3, 0.55),
                                (195, 258, 42, 3, 0.6), (82, 255, 70, 3, 0.6), (532, 318, 26, 3, 0.55), (247, 256, 12, 2, 0.4)):
        m = elipse(cx, cy, rx, ry)
        d = ((XA + 0.5 - cx) / rx) ** 2 + ((YA + 0.5 - cy) / ry) ** 2
        c.mascara(m, "#000000", 1.0)
        c.c[m, 3] = np.clip((1 - d[m]) ** 0.7 * a, 0, 1)
    # embaixo da mesa e da maca, a sombra funda que o tampo faz
    for (x0, x1, y0, y1, a) in ((292, 432, 254, 262, 0.55), (472, 626, 256, 284, 0.4)):
        m = caixa(x0, y0, x1, y1)
        c.c[m, :3] = 0
        c.c[m, 3] = np.maximum(c.c[m, 3], a)
    c.ret(0, CHAO, W, 2, "#000000", 0.5)                                     # junta parede-chão
    return c


def primeiro_plano() -> Camada:
    """Primeiro plano (fica desfocado e escuro): a borda de uma cortina pesada à esquerda e folhas de samambaia no
    canto de baixo; à direita, a ponta de um cesto com ataduras."""
    c = Camada(1.0)
    for y in range(H):
        larg = 18 + 4 * math.sin(y * 0.03) + (y > 300) * (y - 300) * 0.15
        for x in range(int(larg)):
            dobra = math.sin(x * 0.7 + y * 0.01)
            c.p(x, y, tp(pal("#0c0606", "#160a0a", "#221010", "#301616", "#3e1c1a"), 0.4 + 0.35 * dobra - 0.2 * (x > larg - 3)))
    g = np.random.default_rng(131)
    for f in range(9):                                                        # samambaia
        bx, by = 20 + f * 9, H + 4
        ang = -1.1 + f * 0.25
        L = 60 + g.random() * 30
        for k in range(int(L)):
            t = k / L
            x = bx + math.sin(ang) * k + math.sin(t * 3) * 4
            y = by - math.cos(ang) * k * 0.8
            c.p(x, y, VERDE[2])
            fol = int((1 - t) * 9)
            for j in range(1, fol):
                c.p(x - j * 0.8, y + j * 0.4, VERDE[1 + (j + k) % 3])
                c.p(x + j * 0.8, y + j * 0.5, VERDE[(j + k) % 3])
    return c


# ─────────────────────────────── Montagem e luz ───────────────────────────────
def ampliar(arr: np.ndarray) -> np.ndarray:
    return arr.repeat(ESC, 0).repeat(ESC, 1)


def _caixa(arr: np.ndarray, r: int, eixo: int) -> np.ndarray:
    pad = [(0, 0)] * arr.ndim
    pad[eixo] = (r + 1, r)
    a = np.pad(arr, pad, mode="edge")
    s = np.cumsum(a, axis=eixo, dtype=np.float64)
    n = arr.shape[eixo]
    alto = np.take(s, np.arange(2 * r + 1, 2 * r + 1 + n), axis=eixo)
    baixo = np.take(s, np.arange(0, n), axis=eixo)
    return ((alto - baixo) / (2 * r + 1)).astype(np.float32)


def desfocar(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    r = max(1, int(round(raio * 0.85)))
    out = arr.astype(np.float32)
    for _ in range(3):
        out = _caixa(out, r, 0)
        out = _caixa(out, r, 1)
    return out


def desfocar_rgba(arr: np.ndarray, raio: float) -> np.ndarray:
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    d = desfocar(pm, raio)
    a = np.maximum(d[:, :, 3:4], 1e-4)
    d[:, :, :3] = d[:, :, :3] / a
    d[:, :, 3:4] = np.clip(d[:, :, 3:4], 0, 1)
    return d


GY, GX = np.mgrid[0:H * ESC, 0:W * ESC].astype(np.float32)
YS, XS = (GY + 0.5) / ESC, (GX + 0.5) / ESC


def luz3d(cx, cy, cz, raio, z, prof=80.0, achatar=1.0) -> np.ndarray:
    d2 = ((XS - cx) ** 2 + ((YS - cy) / achatar) ** 2 + ((z - cz) * prof) ** 2) / raio ** 2
    return np.exp(-d2 * 2.2) * 0.7 + 0.3 / (1 + d2 * 6)


def degraus(i: np.ndarray, n: int = 7) -> np.ndarray:
    """Queda da luz em anéis de pixel art."""
    return i * 0.7 + np.floor(np.clip(i, 0, 1) * n) / n * 0.3


def contraluz(alfa: np.ndarray, dx: int, dy: int) -> np.ndarray:
    viz = np.roll(np.roll(alfa, -dy, 0), -dx, 1)
    return ((alfa > 0.5) & (viz < 0.5)).astype(np.float32)


def feixes(trans: np.ndarray, receptor: np.ndarray, zmapa: np.ndarray, peso_obj: np.ndarray, per: dict) -> tuple[np.ndarray, np.ndarray]:
    """Cada pedacinho de vidro manda um raio para baixo e para a esquerda; o raio para no primeiro objeto (o lençol, o
    esqueleto, a mesa) ou chega ao chão. O caminho vira o feixe volumétrico; o fim vira a mancha de luz, com a sombra
    do chumbo e do mainel."""
    hh, ww = H * ESC, W * ESC
    feixe = np.zeros((hh, ww), np.float32)
    mancha = np.zeros((hh, ww), np.float32)
    ys, xs = np.nonzero(trans > 0)
    sub = 3
    px_l, py_l, pw_l = [], [], []
    for sy in range(sub):
        for sx in range(sub):
            px_l.append(xs + (sx + 0.5) / sub)
            py_l.append(ys + (sy + 0.5) / sub)
            pw_l.append(trans[ys, xs])
    wx, wy, pw = np.concatenate(px_l), np.concatenate(py_l), np.concatenate(pw_l)
    th = np.clip((wy - (JCY - JR)) / (JBASE - (JCY - JR)), 0, 1)            # 0 no alto do arco, 1 no peitoril
    y_perto, y_longe = per["cai"]
    destino_y = y_longe - th * (y_longe - y_perto)
    a0, a1 = per["alcance"]
    destino_x = wx - (a0 + (a1 - a0) * (1 - th)) - (wx - JCX) * 0.15
    g = np.random.default_rng(141)
    faixas = np.convolve(np.repeat(g.random(80), 4), np.ones(3) / 3, mode="same")
    idx = np.clip(((wx - JX0) * 1.4 + (wy - 50) * 0.3).astype(int), 0, len(faixas) - 1)
    raio_peso = pw * (0.15 + 1.6 * faixas[idx] ** 2)
    vivo = np.ones(len(wx), bool)
    z_fim = np.clip((destino_y - CHAO) / (H - CHAO), 0, 1)
    passos = 110
    for i in range(passos + 1):
        t = i / passos
        px = ((wx + (destino_x - wx) * t) * ESC).astype(np.int32)
        py = ((wy + (destino_y - wy) * t) * ESC).astype(np.int32)
        ok = (px >= 0) & (px < ww) & (py >= 0) & (py < hh) & vivo
        if i == passos:
            ok[ok] = zmapa[py[ok], px[ok]] < z_fim[ok] + 0.08                 # chão escondido atrás de um objeto
            np.add.at(mancha, (py[ok], px[ok]), pw[ok])
            break
        bate = np.zeros_like(ok)
        bate[ok] = receptor[py[ok], px[ok]] & (t > 0.08) & (np.abs(zmapa[py[ok], px[ok]] - z_fim[ok] * t) < 0.1)
        if bate.any():
            np.add.at(mancha, (py[bate], px[bate]), pw[bate] * peso_obj[py[bate], px[bate]])
            vivo &= ~bate
            ok &= ~bate
        perto = min(1.0, max(0.0, (t - 0.06) / 0.35))
        np.add.at(feixe, (py[ok], px[ok]), raio_peso[ok] * perto * perto * (1 - 0.5 * t ** 3))
    feixe = desfocar(feixe[:, :, None], 2.5)[:, :, 0]
    # fachos riscados ao longo da direção do raio (não em nuvens)
    a_med = (a0 + a1) / 2
    inclin = a_med / max(1.0, (y_perto + y_longe) / 2 - (JCY + JBASE) / 2)
    xr = XS + (YS - 120) * inclin
    risco = np.interp(xr, np.arange(-400, 1200, 1.0), np.random.default_rng(143).random(1600).astype(np.float32))
    risco = desfocar(risco[:, :, None], 3)[:, :, 0]
    feixe *= 0.35 + 1.3 * risco ** 1.5
    mancha = desfocar(mancha[:, :, None], 1.4)[:, :, 0]
    mancha = mancha / max(np.percentile(mancha[mancha > 0], 88), 1e-6)
    return feixe / max(np.percentile(feixe, 99.7), 1e-6), np.clip(mancha, 0, 1.3)


def montar(nome: str) -> Image.Image:
    per = PERIODOS[nome]
    emis = np.zeros((H, W, 3), np.float32)
    parede = Camada(0.0)
    pintar_parede(parede)
    for (x, y0, comp, s) in ((214, 40, 16, 1), (230, 40, 13, 2), (566, 40, 15, 3), (624, 40, 12, 4)):
        ervas(parede, x, y0, comp, s)
    estante(parede)
    prancha(parede)
    lanterna(parede, emis, per)
    telas = negatoscopio(parede, emis, per)
    trans = janela(parede, emis, per, nome)
    fundo_obj = Camada(0.12)
    bau_e_muletas(fundo_obj)
    chao = pintar_chao()
    sombras = sombras_de_contato()
    meio = Camada(0.45)
    cadeira(meio)
    mesa(meio, emis, per)
    esq = esqueleto()
    meio.juntar(esq)
    frente = Camada(0.72)
    maca(frente)
    banquinho(frente)
    fg = primeiro_plano()
    vis_rgb, vis_em = vista(nome, per)

    # albedo e profundidade (1x)
    alb = np.zeros((H, W, 3), np.float32)
    z = np.zeros((H, W), np.float32)
    for cam in (parede, chao, fundo_obj, sombras, meio, frente):
        a = cam.c[:, :, 3:4]
        alb = alb * (1 - a) + cam.c[:, :, :3] * a
        if cam is not sombras:
            sel = cam.c[:, :, 3] > 0.5
            z[sel] = cam.z[sel]
    vidro = (trans > 0).astype(np.float32)
    opaco_meio = np.maximum(meio.c[:, :, 3], frente.c[:, :, 3])

    # sombra que a lamparina faz na parede (esqueleto, pena, livros): projeção a partir da chama
    lx, ly = LAMP
    s = 1.32
    mx = np.clip(np.round(lx + (XA - lx) / s).astype(int), 0, W - 1)
    my = np.clip(np.round(ly + (YA - ly) / s).astype(int), 0, H - 1)
    proj = esq.c[:, :, 3][my, mx] * (z < 0.05) * (YA < CHAO)
    s2 = 1.12
    mx2 = np.clip(np.round(lx + (XA - lx) / s2).astype(int), 0, W - 1)
    my2 = np.clip(np.round(ly + (YA - ly) / s2).astype(int), 0, H - 1)
    obj_mesa = meio.c[:, :, 3] * (YA < 192) * (np.abs(XA - lx) > 6)
    proj = np.maximum(proj, obj_mesa[my2, mx2] * (z < 0.05) * (YA < CHAO))
    sombra_lamp = desfocar(ampliar(proj[:, :, None]), 2.5)[:, :, 0]

    # contraluz em 1x: da janela (bordas da direita e de cima) e da lamparina (bordas voltadas para ela)
    rim_jan = np.zeros((H, W), np.float32)
    rim_lamp = np.zeros((H, W), np.float32)
    for cam in (meio, frente, fundo_obj):
        al = cam.c[:, :, 3]
        rim_jan = np.maximum(rim_jan, np.maximum(contraluz(al, 1, 0), contraluz(al, 0, -1) * 0.6))
        ys1, xs1 = np.mgrid[0:H, 0:W]
        ddx = np.sign(lx - xs1).astype(int)
        ddy = np.sign(ly - ys1).astype(int)
        for sx in (-1, 0, 1):
            for sy in (-1, 0, 1):
                if sx or sy:
                    rim_lamp = np.maximum(rim_lamp, contraluz(al, sx, sy) * ((ddx == sx) & (ddy == sy)))

    alb3 = ampliar(alb)
    z3 = desfocar(ampliar(z[:, :, None]), 1.0)[:, :, 0]
    emis3 = ampliar(emis)
    vidro3 = ampliar(vidro[:, :, None])[:, :, 0]
    trans3 = ampliar(trans[:, :, None])[:, :, 0]
    telas3 = ampliar(telas[:, :, None])[:, :, 0]
    chao3 = ampliar((YA >= CHAO).astype(np.float32)[:, :, None])[:, :, 0]

    # ── luz
    amb = hexa(per["amb"]) * per["amb_k"]
    luz = np.zeros_like(alb3) + amb * (0.8 + 0.4 * suave(0.15, 0.85, XS / W))[:, :, None]
    sol = hexa(per["sol"])
    kj = per["jan_k"]
    luz += luz3d(JCX, 118, -0.05, 150, z3, prof=90, achatar=1.2)[:, :, None] * sol * 0.55 * kj
    luz += luz3d(510, 300, 0.6, 210, z3, prof=60, achatar=0.6)[:, :, None] * sol * 0.28 * kj
    # negatoscópio: luz fria de área (vários pontos nas telas)
    kn = per["neg"]
    for (px, py) in ((318, 92), (332, 126), (360, 92), (374, 126), (346, 110)):
        luz += luz3d(px, py, 0.0, 70, z3, prof=110, achatar=1.1)[:, :, None] * hexa("#9cc8ff") * 0.16 * kn
    luz += luz3d(346, 150, 0.0, 110, z3, prof=50, achatar=0.7)[:, :, None] * hexa("#8ab8ff") * 0.18 * kn
    # lamparina
    kl = per["lamp"]
    if kl > 0:
        lamp = degraus(luz3d(lx, ly, 0.45, 165, z3, prof=110, achatar=0.85)) + luz3d(lx, ly, 0.45, 40, z3, prof=60) * 0.4
        corpo = ((XS >= lx - 7) & (XS < lx + 8) & (YS >= 182) & (YS < 198)).astype(np.float32)
        sob_mesa = desfocar((((XS > 290) & (XS < 434) & (YS > 203) & (YS < 270)).astype(np.float32))[:, :, None], 5)[:, :, 0]
        lamp = lamp * (1 - 0.82 * np.clip(sombra_lamp, 0, 1)) * (1 - 0.5 * corpo) * (1 - 0.75 * sob_mesa)
        luz += lamp[:, :, None] * hexa("#ffae5c") * 1.45 * kl
        luz += luz3d(lx, ly, 0.5, 420, z3, prof=40, achatar=0.8)[:, :, None] * hexa("#c87a40") * 0.32 * kl
    kv = per["vela"]
    if kv > 0:
        for (vx, vy, r, zz) in ((VELA_MESA[0], VELA_MESA[1], 80, 0.45), (VELA_JAN[0], VELA_JAN[1], 95, 0.1)):
            luz += degraus(luz3d(vx, vy, zz, r, z3, prof=45))[:, :, None] * hexa("#ffb460") * 0.6 * kv
        luz += degraus(luz3d(LANT[0], LANT[1], 0.05, 120, z3, prof=60))[:, :, None] * hexa("#ffa850") * 0.75 * kv
    # feixes e manchas de luz da janela
    receptor = ampliar((opaco_meio > 0.5)[:, :, None])[:, :, 0]
    peso_obj = ampliar(np.where(esq.c[:, :, 3] > 0.5, 0.16, 0.45).astype(np.float32)[:, :, None])[:, :, 0]
    feixe, mancha = feixes(trans, receptor, z3, peso_obj, per)
    luz += mancha[:, :, None] * sol * per["sol_k"] * (1.75 if nome != "noite" else 1.2)
    rebate = desfocar(mancha[::4, ::4, None], 22)
    rebate = np.asarray(Image.fromarray(rebate[:, :, 0]).resize((W * ESC, H * ESC), Image.BILINEAR))
    rebate = rebate / max(rebate.max(), 1e-6)
    luz += rebate[:, :, None] * sol * per["sol_k"] * {"manha": 0.55, "tarde": 0.5, "noite": 0.15}[nome]

    img = alb3 * luz
    # contraluz suave
    rj = desfocar(ampliar(rim_jan[:, :, None]), 0.6)[:, :, 0] * np.clip(luz3d(JCX, 130, 0.0, 190, np.zeros_like(z3)) * 1.5, 0, 1)
    img += (rj * 0.28 * kj * per["sol_k"])[:, :, None] * sol * alb3.mean(2, keepdims=True).clip(0.3, 1)
    if kl > 0:
        rk = desfocar(ampliar(rim_lamp[:, :, None]), 0.6)[:, :, 0] * np.clip(luz3d(lx, ly, 0, 120, np.zeros_like(z3)) * 1.6, 0, 1)
        img += (rk * 0.25 * kl)[:, :, None] * hexa("#ffc880")
    # vidro: a vila lá fora (desfocada de leve, mais clara que o quarto)
    vis3 = desfocar(ampliar(vis_rgb), 1.6) * per["vista_k"] + desfocar(ampliar(vis_em), 2.0)
    vidro_cor = vis3 * (0.78 + 0.22 * trans3[:, :, None]) * np.array([0.97, 1.0, 1.02], np.float32)
    img = img * (1 - vidro3[:, :, None]) + vidro_cor * vidro3[:, :, None]
    # telas do negatoscópio e os emissivos (chamas, pedra de luz)
    img = img * (1 - telas3[:, :, None]) + emis3 * telas3[:, :, None]
    img += emis3 * (1 - telas3[:, :, None])
    # feixes volumétricos com poeira
    img += feixe[:, :, None] * hexa(per["feixe"]) * per["feixe_k"]
    g = np.random.default_rng(151)
    poeira = np.zeros(feixe.shape, np.float32)
    for _ in range(4200):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        if feixe[y, x] > 0.12 and g.random() < feixe[y, x]:
            poeira[y, x] = 0.4 + g.random() * 0.8
            if g.random() < 0.35 and x + 1 < W * ESC:
                poeira[y, x + 1] = poeira[y, x] * 0.5
    img += poeira[:, :, None] * hexa(per["feixe"]) * 0.6 * per["feixe_k"]
    if kl > 0:
        for _ in range(160):                                                   # poeira dourada perto da lamparina
            ang, r = g.random() * math.tau, g.random() ** 0.6 * 46
            x, y = int((lx + math.cos(ang) * r) * ESC), int((ly - 8 + math.sin(ang) * r * 0.7) * ESC)
            if 0 <= x < W * ESC and 0 <= y < H * ESC:
                img[y, x] += hexa("#ffd890") * (0.3 + g.random() * 0.5) * kl
    # halos: chama, telas, pedra de luz
    halo = np.zeros(z3.shape, np.float32)
    if kl > 0:
        halo += (luz3d(lx, ly - 2, 0, 30, np.zeros_like(z3)) * 0.16 + luz3d(lx, ly, 0, 5, np.zeros_like(z3)) * 0.45) * kl
    img += halo[:, :, None] * hexa("#ffb860")
    img += (luz3d(346, 110, 0, 70, np.zeros_like(z3), achatar=0.9) * 0.12 * kn)[:, :, None] * hexa("#a8d4ff")

    # primeiro plano desfocado e escuro
    fg3 = desfocar_rgba(ampliar(fg.c), 7)
    fgc = fg3[:, :, :3] * (amb * 0.7 + (luz3d(lx, ly, 1.0, 260, np.ones_like(z3))[:, :, None] * hexa("#ffa850") * 0.25 * kl))
    img = img * (1 - fg3[:, :, 3:4]) + fgc * fg3[:, :, 3:4]

    # brilho (bloom)
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * np.clip((lum - 0.7) * 3, 0, 1), 0, 2.5)
    img += desfocar(claro, 16) * 0.45 + desfocar(claro, 5) * 0.32
    # curva de tom
    lum = img.mean(2, keepdims=True)
    comp = np.where(lum > 0.62, 0.62 + (lum - 0.62) / (1 + (lum - 0.62) * 1.5), lum) / np.maximum(lum, 1e-4)
    img = img * comp
    lum2 = img.mean(2, keepdims=True)
    img = img + (lum2 - img) * np.clip((lum2 - 0.72) * 0.8, 0, 0.3)
    # correção de cor: altas luzes quentes, sombras frias; contraste
    q, fr_ = hexa(per["quente"]), hexa(per["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * q + (1 - lum) * (fr_ * 0.6 + 0.4)))
    img = np.clip((img - 0.45) * 1.1 + 0.45, 0, 1.4)
    # os 45% da esquerda calmos e escuros (o vídeo escreve ali): menos contraste, um pouco desfocado e mais escuro
    calma = np.clip((0.47 - XS / W) / 0.2, 0, 1)[:, :, None]
    media_c = img.mean(2, keepdims=True)
    borrado = desfocar(img, 2.2)
    calmo = (media_c + (borrado - media_c) * 0.75) * 0.8 + hexa("#0a0e1c") * 0.04
    img = img * (1 - calma) + calmo * calma
    # vinheta e grão
    v = (XS / W - 0.6) ** 2 * 1.1 + (YS / H - 0.52) ** 2 * 1.5
    img *= (1 - np.clip(v - 0.1, 0, 1) * 0.75)[:, :, None]
    gg = np.random.default_rng(99)
    img += (gg.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.012
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    PASTA.mkdir(parents=True, exist_ok=True)
    nomes = [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS)
    for nome in nomes:
        t0 = time.time()
        img = montar(nome)
        cheio = PASTA / f"consultorio-{nome}.webp"
        menor = PASTA / f"consultorio-{nome}-960.webp"
        img.save(cheio, quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(menor, quality=84, method=6)
        print(nome, cheio.stat().st_size // 1024, "KB,", menor.stat().st_size // 1024, "KB (960)", f"{time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
