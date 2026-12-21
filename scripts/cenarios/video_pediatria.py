#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: a ALA PEDIÁTRICA (09/12/2026).

Fundo de abertura dos capítulos de ortopedia pediátrica (paralisia cerebral, deformidades, fraturas na criança).
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_reabilitacao.py (de onde vêm a
classe Camada, os pincéis, os materiais e as funções de montagem): pintada em pixel art 640 x 360, camada por camada,
com sementes fixas e rampas de 5 a 7 tons com pontilhado ordenado, e montada em 3x (1920 x 1080) com a luz calculada
por pixel: desfoque por camada, a mancha de sol no assoalho com a sombra do caixilho de losangos, feixes volumétricos
com poeira, o fogo da lareira com queda em degraus, lamparinas, bloom, mapeamento de tom, correção de cor, vinheta e
grão.

A sala (ambulatório e brinquedoteca infantil num casarão de pedra): teto de tábuas com caibros e a viga mestra, faixa
pintada de dentes de serra coloridos, reboco caiado com uma árvore pintada a têmpera e bandeirolas de pano em festão,
lambri de tábuas estreitas pintado de verde-sálvia com a tinta gasta, assoalho de tábuas.
À esquerda (calma e escura, o vídeo escreve ali): a estante de nichos com brinquedos (argolas de empilhar, copos,
tambor, livros sem letras, bola de lã, piões), a lamparina em cima dela, o baú de brinquedos com o cavalinho de pau
encostado, a árvore pintada e a régua de altura de madeira pintada em faixas, só com traços e o cursor.
Do centro para a direita: o janelão em arco de três luzes com vidraça de losangos de chumbo, cortinas de pano com
pregas presas por cordão, o varão de latão e o peitoril com o patinho de puxar e o vaso; lá fora o prado com o
carvalho e o balanço de corda. Diante dele, o móbile de madeira pendurado da viga (luas, peixes, passarinhos, nuvens).
As barras baixas de treino de marcha sobre a passarela com pezinhos pintados, o andador infantil de madeira com
rodinhas, a bola de gomos, o tapete de brincar de lã com losangos, quadrados e dentes de serra (em perspectiva) e
a franja, a torre de blocos e os blocos espalhados (só figuras geométricas nas faces), o cavalinho de balanço
tordilho com sela e crina de lã, a escadinha de treino de três degraus com patamar e corrimão dos dois lados, a
prateleira com as órteses pequenas (AFO tornozelo-pé de couro com fivelas), botinhas e rolos de atadura, a arandela
de latão com a lamparina, a lareira de pedra com o fogo, os cães de ferro, a lenha e a grade de proteção de latão,
o console com castiçais e o passarinho entalhado, e a cadeira de rodas pequena de madeira e vime. Sem pessoas.

Horas: manha (sol claro entrando pelo janelão, mancha de sol no tapete, fogo baixo), tarde (sol baixo laranja,
mancha comprida, fogo e lamparinas acesos fracos), noite (luar azul pelo janelão, lareira, arandela, castiçais e
lamparina como luzes principais, vaga-lumes no prado).
Saída: public/pixel/videos/pediatria-{manha,tarde,noite}.webp (1920 x 1080) e pediatria-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_pediatria.py [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    CAL, CARVALHO, CERA, COURO, COURO_C, ESC, FERRO, FOLHA, FREIXO, H, LATAO, LINHO, MADEIRA, PEDRA,
    TIJOLO, VIME, W, X, XA, XS, Y, YA, YS, Camada, ampliar, clip, desfocar, desfocar_f, desfocar_rgba, elip, esfera,
    fbm, hash2, hexa, luz_de_chama, luz_pontual, poly, rampa, rebite, rect, ruido, sobre, sombra_projetada, traco, tubo,
)

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "manha"

# Pontos de referência (pixels da arte).
CHAO_Y = 220                      # parede encontra o assoalho
TETO_Y = 28                       # fim do teto / viga mestra
LAMBRI_Y = 168                    # começo do lambri
FUGA = (400.0, 118.0)             # ponto de fuga (altura dos olhos)
JANELA = (306, 48, 430, 196)      # x0, y0, x1, y1 do vão do janelão
JANELAS = [JANELA]
TRAVESSA_Y = 142                  # travessa do caixilho
MAINEIS = (347, 389)
LAREIRA = (577, 204)              # centro do fogo
ARANDELA = (491, 72)              # chama da lamparina de parede
CASTICAIS = ((534, 124), (624, 124))
LAMPARINA = (98, 118)             # lamparina sobre a estante (lado calmo)
MOBILE = (370, TETO_Y)            # gancho do móbile
TAPETE_A = (-0.12, 1.08)          # extensão lateral do tapete (coordenada de chão a = (x - fx) / (y - fy))
TAPETE_D = (5.25, 8.3)            # extensão em profundidade (d = 1000 / (y - fy))

# Tintas de brinquedo (têmpera e laca gastas, nada de cor de plástico).
VERMELHO = rampa(["#240a08", "#401410", "#601e18", "#842a20", "#a43a2a", "#c0523c", "#d87458"])
AZUL = rampa(["#0c1626", "#142238", "#1e3450", "#2a4868", "#3a5e80", "#52789a", "#7096b2"])
AMARELO = rampa(["#3a2808", "#5c420e", "#846018", "#a88024", "#c89e36", "#e0bc52", "#f0d47c"])
SALVIA_P = rampa(["#1a261e", "#26362a", "#344838", "#465c48", "#5a725a", "#728c70", "#90a88a"])
CREME = rampa(["#3c362c", "#5a5244", "#7a705e", "#9a8e78", "#b8ac92", "#d2c6aa", "#e8dec4"])
CORTINA = rampa(["#260c0a", "#3e1612", "#5a2018", "#782c20", "#94402c", "#ae5a40", "#c87a5a", "#dc9a78"])
ROSA = rampa(["#341418", "#542228", "#743438", "#94484a", "#b0625e", "#c88078", "#dca094"])
TORDILHO = rampa(["#2a2a2c", "#46464a", "#64625e", "#848078", "#a49e92", "#c2bcae", "#dcd6c8", "#eeeadc"])


def esc_chao(yb: float) -> float:
    """Escala de um objeto apoiado no assoalho na linha yb (1 na linha 300)."""
    return (yb - FUGA[1]) / (300 - FUGA[1])


# ─────────────────────────────── Teto, parede e lambri ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(611, 40), ruido(612, 3)
    fx, fy = FUGA
    # Teto de tábuas com os caibros correndo para o ponto de fuga.
    teto = Y < 18
    dy = np.maximum(fy - (Y + 0.5), 1)
    u = (X + 0.5 - fx) / dy * 7.0
    tab = np.floor(u)
    fr = u - tab
    larg = dy / 7.0
    veio_t = ruido(613, 10, 1)
    c.r(teto, clip(0.34 + 0.16 * hash2(tab, 1, 613) + 0.12 * (veio_t - 0.5) - 0.2 * (1 - Y / 18)), CARVALHO)
    c.m(teto & (fr < 1.0 / larg), "#0c0704", 0.85)
    c.m(teto & (fr > 1 - 1.2 / larg) & (fr < 1 - 0.2 / larg), "#cca068", 0.12)
    cai = teto & ((tab % 4) == 0)
    c.r(cai, clip(0.3 + 0.32 * (fr < 0.35) - 0.06 * (1 - Y / 18) + 0.1 * (veio_t - 0.5)), MADEIRA)
    c.m(cai & (np.abs(fr - 0.35) < 0.6 / larg), "#0a0604", 0.7)
    # Viga mestra com cintas de ferro, rachas do veio e o gancho do móbile.
    veio = ruido(614, 18, 1)
    viga = rect(0, 16, W, TETO_Y)
    c.r(viga, clip(0.5 + 0.25 * (veio - 0.5) + 0.22 * (Y < 18) - 0.25 * (Y > TETO_Y - 3) + 0.05 * n_f), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.45), "#0c0604", 0.55)
    c.m(viga & (np.abs(veio - 0.3) < 0.01), "#8e5c35", 0.5)
    for xc in range(52, W, 104):
        cinta = rect(xc, 16, xc + 5, TETO_Y)
        c.r(cinta, clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.12 * (Y < 18)), FERRO)
        for yy in (19, 25):
            rebite(c, xc + 2, yy, FERRO)
    c.m(rect(0, TETO_Y, W, TETO_Y + 1), "#000000", 0.6)
    # Faixa pintada (y 29..41): dentes de serra alternando vermelho, ocre, azul e sálvia sobre o creme, com filetes.
    bar = rect(0, TETO_Y + 1, W, 42)
    c.r(bar, clip(0.66 + 0.1 * (n_l - 0.5) + 0.05 * (n_f - 0.5)), CREME)
    xm = X % 12
    dente = bar & (Y > 31) & (Y < 40) & (np.abs(xm - 6) < (Y - 31) * 0.66)
    idx = np.floor(X / 12) % 4
    for k, cores in enumerate((VERMELHO, AMARELO, AZUL, SALVIA_P)):
        mk = dente & (idx == k)
        c.r(mk, clip(0.5 + 0.18 * (xm < 6) - 0.1 * (Y > 37) + 0.08 * (n_f - 0.5)), cores)
    bolinha = bar & (np.abs(Y - 33.5) < 1) & (np.abs(((X + 6) % 12) - 6) < 1)
    c.m(bolinha, "#6e221a", 0.8)
    c.m(bar & (fbm(615, 9) > 0.66), "#d2c6aa", 0.4)                         # tinta descascada
    for yl, cor in ((TETO_Y + 1, "#2a1c0c"), (TETO_Y + 2, "#a88024"), (41, "#a88024"), (42, "#2a1c0c")):
        c.m(rect(0, yl, W, yl + 1), cor, 0.8)
    # Reboco caiado (y 43..168): manchas, escorridos, falhas com tijolo e rachaduras.
    reb = rect(0, 43, W, LAMBRI_Y)
    escorre = ruido(616, 6, 40)
    tr = 0.58 + 0.2 * (n_l - 0.5) + 0.1 * (n_f - 0.5) - 0.13 * (escorre > 0.72) * (1 - (Y - 43) / 100)
    tr -= 0.16 * np.clip((51 - Y) / 8, 0, 1)
    tr += 0.04 * ((ruido(617, 1.4) > 0.6) & (ruido(618, 7) > 0.5))
    c.r(reb, clip(tr), CAL)
    falha = reb & (fbm(619, 24) > 0.77) & ~((X > 130) & (X < 250)) & ~((X > 300) & (X < 460)) & ~(X > 510)
    fy2 = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy2 % 2) * 5) % 10) < 1)
    c.r(falha, clip(0.5 + 0.22 * (hash2(np.floor((X + (fy2 % 2) * 5) / 10), fy2, 620) - 0.5) + 0.1 * (n_f - 0.5)), TIJOLO)
    c.m(falha & jj, "#3a3024")
    borda_f = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(borda_f, "#d4c29e", 0.7)
    c.m(np.roll(borda_f, 1, 0) & falha, "#1a120a", 0.5)
    g = np.random.default_rng(621)
    for _ in range(7):
        x, y = g.uniform(10, W - 10), g.uniform(48, 100)
        pts = [(x, y)]
        for _k in range(int(g.integers(4, 9))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#3a3022", 0.55)
    umi = reb & (Y > LAMBRI_Y - 20 + 10 * fbm(622, 14))
    c.m(umi, "#4e4030", 0.28)
    c.m(umi & ~np.roll(umi, -1, 0), "#3e3428", 0.45)
    # A árvore pintada a têmpera no reboco da esquerda (tinta desbotada, falhando com o reboco).
    gasto = 0.55 + 0.35 * (fbm(623, 5) > 0.4)
    tronco = poly([(186, LAMBRI_Y), (200, LAMBRI_Y), (197, 128), (201, 112), (196, 110), (192, 122), (186, 108),
                   (181, 111), (188, 128)])
    c.r(tronco, clip(0.4 + 0.25 * (X < 191) + 0.06 * (n_f - 0.5)), rampa(["#3a2818", "#4e3620", "#664828", "#7e5a34"]), a=0.7)
    c.m(tronco & (((Y + X * 0.3) % 6) < 1), "#2e2014", 0.35)
    g = np.random.default_rng(624)
    for _ in range(16):
        bx, by = 193 + g.normal(0, 20), 92 + g.normal(0, 11)
        r_ = 8 + g.random() * 6
        m_ = elip(bx, by, r_, r_ * 0.8)
        c.r(m_, clip(0.32 + 0.4 * (Y < by - 2) * (X < bx + 2) + 0.12 * g.random()), SALVIA_P, a=float(0.55 * gasto.mean()))
    copa = elip(193, 92, 42, 28)
    for _ in range(26):                                                         # frutinhas e florzinhas
        bx, by = 193 + g.normal(0, 22), 92 + g.normal(0, 12)
        if ((bx - 193) / 40) ** 2 + ((by - 92) / 26) ** 2 < 0.8:
            c.m(elip(bx, by, 1.4, 1.2), "#a43a2a" if g.random() < 0.6 else "#c89e36", 0.7)
    for (bx, by, s) in ((160, 70, 1), (226, 64, -1), (214, 120, 1)):          # passarinhos pintados
        c.m(elip(bx, by, 3.2, 2.0), "#3a5e80", 0.7)
        c.m(elip(bx - 3 * s, by - 1.6, 1.6, 1.4), "#3a5e80", 0.7)
        c.m(poly([(bx + 2 * s, by - 1), (bx + 6 * s, by - 3), (bx + 3 * s, by + 1)]), "#2a4868", 0.7)
        c.p(bx - 4.6 * s, by - 1.4, "#c89e36", 0.8)
    del copa
    for k in range(9):                                                          # capim e flores no pé do lambri
        bx = 140 + k * 13 + (k % 3) * 2
        c.m(traco([(bx, LAMBRI_Y), (bx - 1, LAMBRI_Y - 6)]) & reb, "#465c48", 0.6)
        c.m(traco([(bx + 2, LAMBRI_Y), (bx + 3, LAMBRI_Y - 4)]) & reb, "#465c48", 0.6)
        c.m(elip(bx - 1, LAMBRI_Y - 7, 1.3, 1.1), ("#a43a2a", "#c89e36", "#e8dec4")[k % 3], 0.65)
    # Lambri de tábuas estreitas (macho e fêmea) pintado de verde-sálvia, gasto até a madeira nas quinas.
    lam = rect(0, LAMBRI_Y, W, CHAO_Y)
    veio_l = ruido(625, 1.2, 14)
    tabua = np.floor(X / 7)
    tl = 0.5 + 0.1 * (hash2(tabua, 1, 626) - 0.5) + 0.08 * (veio_l - 0.5) - 0.2 * ((X % 7) == 6) + 0.12 * ((X % 7) == 0)
    c.r(lam, clip(tl), SALVIA_P)
    c.m(lam & ((X % 7) == 6), "#141c16", 0.75)
    lasca = lam & (fbm(627, 6) > 0.67)
    c.r(lasca, clip(0.45 + 0.15 * (veio_l - 0.5)), CARVALHO)
    c.m(lasca & ~np.roll(lasca, 1, 0), "#90a88a", 0.5)
    chute = lam & (Y > CHAO_Y - 14) & (ruido(628, 3, 1) > 0.62)                 # batidas de pé e de roda
    c.r(chute, clip(0.35 + 0.1 * (veio_l - 0.5)), CARVALHO, a=0.7)
    topo = rect(0, LAMBRI_Y - 2, W, LAMBRI_Y + 4)
    c.r(topo, clip(0.6 + 0.3 * (Y == LAMBRI_Y - 2) + 0.12 * (Y == LAMBRI_Y - 1) - 0.32 * (Y == LAMBRI_Y + 3)), CARVALHO)
    c.m(rect(0, LAMBRI_Y - 3, W, LAMBRI_Y - 2), "#000000", 0.45)
    rod = rect(0, CHAO_Y - 7, W, CHAO_Y)
    c.r(rod, clip(0.36 + 0.3 * (Y == CHAO_Y - 7) - 0.03 * (Y - CHAO_Y + 7) + 0.08 * (veio_l - 0.5)), MADEIRA)
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030201", 0.8)
    return c


# ─────────────────────────────── O prado lá fora ───────────────────────────────
def vista() -> tuple[np.ndarray, np.ndarray]:
    """O prado visto pelo janelão: céu da hora, morros, bosque, a cerca de varas, flores e o carvalho com o balanço
    de corda. Devolve (rgb, brilho extra: sol, lua, vaga-lumes)."""
    P = PERIODO
    x0, y0, x1, y1 = JANELA
    ceu = {"manha": ("#5c9ade", "#9ccaf0", "#e8f4f0"), "tarde": ("#4a3c82", "#d27c86", "#ffd08a"),
           "noite": ("#050b22", "#0c1a42", "#20305e")}[P]
    a, b, c_ = (hexa(k) for k in ceu)
    t = np.clip((Y - y0) / 96, 0, 1)
    tq = (np.floor(t * 18 + (ruido(701, 3) - 0.5) * 1.3) / 18)[:, :, None]
    rgb = np.where(tq < 0.55, a + (b - a) * (tq / 0.55), b + (c_ - b) * np.clip((tq - 0.55) / 0.45, 0, 1))
    extra = np.zeros((H, W, 3), np.float32)
    if P == "manha":
        nuv = ruido(702, 22, 7) * 0.6 + ruido(703, 8, 3) * 0.4
        forma = np.clip((nuv - 0.5) * 5, 0, 1) * np.clip(1 - np.abs(Y - 92) / 26, 0, 1)
        rgb = rgb + (hexa("#ffffff") - rgb) * (np.floor(forma * 4) / 4 * 0.75)[:, :, None]
        rgb = rgb - (np.clip((ruido(702, 22, 7) - 0.6) * 6, 0, 1) * forma * 0.12)[:, :, None]
        d = np.hypot(X - 328, Y - 70)
        rgb = rgb + hexa("#fff6d8") * (np.clip(1 - d / 30, 0, 1) ** 2 * 0.8)[:, :, None]
        extra += (d < 5)[:, :, None] * hexa("#fff8e0") * 1.2
        for (bx, by) in ((392, 76), (400, 80), (384, 84)):
            for k in (-2, -1, 1, 2):
                rgb[int(by - (abs(k) == 2)), int(bx + k)] = hexa("#3a4a60")
    elif P == "tarde":
        nuv = ruido(704, 14, 2.5)
        faixa = np.clip((nuv - 0.55) * 4, 0, 1) * np.clip(1 - np.abs(Y - 100) / 30, 0, 1)
        rgb = rgb + (hexa("#ff9a7a") - rgb) * (np.floor(faixa * 3) / 3 * 0.55)[:, :, None]
        d = np.hypot(X - 340, (Y - 134) * 1.15)
        rgb = rgb + hexa("#ffc870") * (np.clip(1 - d / 44, 0, 1) ** 2 * 0.9)[:, :, None]
        disco = d < 7
        rgb[disco] = hexa("#fff4c8")
        extra[disco] = hexa("#fff0c0") * 1.4
    else:
        g = np.random.default_rng(705)
        for _ in range(120):
            x, y = int(x0 + g.random() * (x1 - x0)), int(y0 + g.random() ** 1.3 * 80)
            rgb[y, x] += hexa("#dfe6ff") * (0.35 + g.random() * 0.7)
        mx, my = 340, 80
        lua = np.hypot(X - mx, Y - my)
        rgb += (np.exp(-lua / 14) * 0.45)[:, :, None] * hexa("#8aa6e0")
        disco = (lua < 6) & ~(np.hypot(X - mx - 2.8, Y - my + 1.6) < 5)
        rgb[disco] = hexa("#f4f2e0")
        extra[disco] = hexa("#e8ecff") * 0.6
    # Morros ao longe e o bosque.
    crista = 140 - 10 * (0.6 * ruido(706, 30)[0] + 0.4 * ruido(707, 9)[0])
    serra = Y >= crista[None, :]
    cs = {"manha": ("#8aa0c0", "#a8bcd6"), "tarde": ("#9a6a8a", "#c08a92"), "noite": ("#121c3e", "#1a284e")}[P]
    rgb = np.where(serra[:, :, None], hexa(cs[0]) + (hexa(cs[1]) - hexa(cs[0])) * ruido(708, 3, 9)[:, :, None], rgb)
    cv = {"manha": ("#2e5a32", "#4e7e40", "#8ab060"), "tarde": ("#3a3a26", "#6a5a30", "#c8904a"),
          "noite": ("#08141a", "#0e2024", "#1c3236")}[P]
    lado = -1 if P == "manha" else -0.4
    g = np.random.default_rng(709)
    copas = np.zeros((H, W), bool)
    tom = np.zeros((H, W), np.float32)
    for _ in range(36):
        x, y = x0 + g.random() * (x1 - x0), 142 + g.random() * 6
        r = 4 + g.random() * 6
        m = elip(x, y, r, r * 0.9)
        tom = np.where(m, np.clip(0.5 + 0.45 * lado * (X - x) / r - 0.35 * (Y - y) / r, 0, 1), tom)
        copas |= m
    tom = tom * 0.8 + 0.2 * ruido(710, 1.6)
    cop = np.where((tom < 0.35)[:, :, None], hexa(cv[0]), np.where((tom < 0.68)[:, :, None], hexa(cv[1]), hexa(cv[2])))
    rgb = np.where(copas[:, :, None], cop, rgb)
    # Prado em ondas, trilha e flores.
    cg = {"manha": ("#4a7a34", "#78a852"), "tarde": ("#5a6a2c", "#a8984a"), "noite": ("#0e1e1a", "#16282a")}[P]
    prado = Y >= 150 + 2 * np.sin(X * 0.07)
    tg = 0.45 + 0.25 * (ruido(711, 6, 2) - 0.5) + 0.25 * (Y - 150) / 46 + 0.15 * (ruido(712, 1.5) - 0.5)
    rgb = np.where(prado[:, :, None], hexa(cg[0]) + (hexa(cg[1]) - hexa(cg[0])) * np.clip(tg, 0, 1)[:, :, None], rgb)
    trilha = prado & (np.abs(X - (360 + (Y - 150) * 0.9)) < 1 + (Y - 150) * 0.22)
    ca = {"manha": "#d8c8a4", "tarde": "#e0b088", "noite": "#2a2e40"}[P]
    rgb = np.where(trilha[:, :, None], hexa(ca) * (0.85 + 0.2 * ruido(713, 1.2))[:, :, None], rgb)
    flores = ["#d84a4a", "#f0c84a", "#f4f0e8", "#c870c0", "#ff8a5a"] if P != "noite" else ["#22161e", "#22221a"]
    g = np.random.default_rng(714)
    for _ in range(200 if P != "noite" else 60):
        x, y = x0 + g.random() * (x1 - x0), 154 + g.random() ** 0.7 * 40
        rgb[int(y), int(x)] = hexa(flores[int(g.integers(0, len(flores)))])
    # Cerca de varas.
    cm = {"manha": "#7a5a3a", "tarde": "#8a5a3a", "noite": "#16141c"}[P]
    cerca = ((np.abs(Y - 158 - 0.04 * (X - x0)) < 0.6) | (np.abs(Y - 162 - 0.04 * (X - x0)) < 0.6)) & (X < 388)
    cerca |= (((X - x0) % 14) < 1.2) & (Y > 155 + 0.04 * (X - x0)) & (Y < 166 + 0.04 * (X - x0)) & (X < 388)
    rgb = np.where(cerca[:, :, None], hexa(cm), rgb)
    # O carvalho à direita com o balanço de corda num galho.
    ct = {"manha": ("#4a3422", "#7a5a3a"), "tarde": ("#3a2418", "#8a5a34"), "noite": ("#0e0c12", "#1a1820")}[P]
    tronco = poly([(408, 196), (424, 196), (420, 150), (428, 128), (422, 126), (416, 140), (412, 120), (406, 122),
                   (412, 150)])
    galho = traco([(416, 126), (392, 110), (378, 108)], 3) | traco([(420, 130), (434, 112)], 3)
    rgb = np.where((tronco | galho)[:, :, None], hexa(ct[0]) + (hexa(ct[1]) - hexa(ct[0])) * ((X < 415) * 0.7 + 0.2 * ruido(715, 1.5))[:, :, None], rgb)
    g = np.random.default_rng(716)
    copa = np.zeros((H, W), bool)
    tc = np.zeros((H, W), np.float32)
    for _ in range(34):
        x, y = 412 + g.normal(0, 18), 96 + g.normal(0, 12)
        r = 6 + g.random() * 8
        m = elip(x, y, r, r * 0.85)
        tc = np.where(m, np.clip(0.55 + 0.45 * (lado if P == "manha" else -0.6) * (X - x) / r - 0.4 * (Y - y) / r, 0, 1), tc)
        copa |= m
    tc = tc * 0.75 + 0.25 * ruido(717, 1.3)
    cc = np.where((tc < 0.35)[:, :, None], hexa(cv[0]) * 0.8, np.where((tc < 0.66)[:, :, None], hexa(cv[1]), hexa(cv[2])))
    rgb = np.where(copa[:, :, None], cc, rgb)
    cor_corda = {"manha": "#c8b48a", "tarde": "#d0a070", "noite": "#2a2a34"}[P]
    for xc in (384, 398):
        rgb = np.where((traco([(xc, 110), (xc + 1, 170)]))[:, :, None], hexa(cor_corda), rgb)
    rgb = np.where(rect(382, 170, 402, 172)[:, :, None], hexa(ct[1]), rgb)
    sombra_arv = elip(416, 197, 30, 3) & prado
    rgb = np.where(sombra_arv[:, :, None], rgb * 0.7, rgb)
    if P == "noite":
        g = np.random.default_rng(719)
        for _ in range(13):
            x, y = int(x0 + 4 + g.random() * (x1 - x0 - 8)), int(146 + g.random() * 48)
            extra[y, x] = hexa("#d8ff7a") * (0.8 + g.random() * 0.8)
            rgb[y, x] = hexa("#e8ff9a")
        rgb *= 0.9
    return rgb.astype(np.float32), extra


def janelao() -> tuple[Camada, Camada, np.ndarray]:
    """O janelão em arco de três luzes: aduelas de pedra com fecho, vão recuado, caixilho de carvalho com dois
    mainéis e travessa, vidraça de losangos de chumbo (alguns vidros esverdeados ou com bolha), o peitoril com o
    patinho de puxar e o vaso de gerânio. Devolve (albedo, emissivo, transmissão 0..1 para a luz no assoalho)."""
    c, e = Camada(), Camada()
    trans = np.zeros((H, W), np.float32)
    rgb, extra = vista()
    nf = ruido(731, 2)
    x0, y0, x1, y1 = JANELA
    cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
    cyA = y0 + rr

    def dentro(f=0.0):
        arco = (Y < cyA) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) <= rr - f)
        reto = (Y >= cyA) & (X >= x0 + f) & (X < x1 - f) & (Y < y1 - max(f, 0))
        return arco | reto

    vao = dentro(0)
    fora = dentro(-8) & ~vao & (Y < y1)
    ang = np.arctan2(Y - cyA, X - cx)
    bloco = np.where(Y < cyA, np.floor((ang + math.pi) / (math.pi / 11)), 20 + np.floor((Y - cyA) / 9))
    hb = hash2(bloco, X > cx, 732)
    junta = np.where(Y < cyA, np.abs(((ang + math.pi) % (math.pi / 11))) < 0.03, ((Y - cyA) % 9) < 1)
    c.r(fora, clip(0.5 + 0.2 * hb + 0.12 * (X < cx) + 0.06 * (nf - 0.5) - 0.3 * junta), PEDRA)
    c.m(fora & ~np.roll(fora, 1, 0), "#a89a80", 0.6)
    c.m(fora & (ruido(733, 2) > 0.8), "#2a3a22", 0.35)                         # líquen nas juntas
    fecho = rect(cx - 6, y0 - 10, cx + 6, y0 + 3) & ~vao
    c.r(fecho, clip(0.66 + 0.15 * (X < cx - 3) - 0.2 * (X > cx + 3) + 0.06 * (nf - 0.5)), PEDRA)
    c.m(elip(cx, y0 - 4, 2.6, 2.6) & ~elip(cx, y0 - 4, 1.2, 1.2), "#3c3630")    # florão entalhado
    revel = vao & ~dentro(4)
    c.r(revel, np.where(X > cx, 0.2, 0.44) + 0.06 * nf, CAL)
    vid = dentro(4)
    quadro = vid & ~dentro(6)
    mainel = vid & ((np.abs(X + 0.5 - MAINEIS[0]) < 1.6) | (np.abs(X + 0.5 - MAINEIS[1]) < 1.6))
    trav = vid & (np.abs(Y + 0.5 - TRAVESSA_Y) < 1.6)
    mad = quadro | mainel | trav
    c.r(mad, clip(0.45 + 0.25 * (~np.roll(mad, 1, 0)) - 0.2 * (~np.roll(mad, -1, 1)) + 0.06 * (nf - 0.5)), CARVALHO)
    # Vidraça de losangos: as calhas de chumbo em diagonal.
    du, dv = (X - x0) + (Y - y0) * 0.75, (X - x0) - (Y - y0) * 0.75
    chumbo = vid & ~mad & (((du % 9) < 0.9) | ((dv % 9) < 0.9))
    vidro = vid & ~mad & ~chumbo
    c.m(chumbo, "#18181c")
    cel = hash2(np.floor(du / 9), np.floor(dv / 9), 734)
    transp = 0.64 + 0.3 * cel
    tint = np.where((cel > 0.86)[:, :, None], hexa("#d8f0c8"), np.where((cel < 0.1)[:, :, None], hexa("#f0e4c4"), 1.0))
    reflexo = 0.09 * (((du % 9) > 1) & ((du % 9) < 2.2) & ((dv % 9) > 5))
    e.c[vidro, :3] = (rgb * transp[:, :, None] * tint + reflexo[:, :, None])[vidro]
    e.c[vidro, 3] = 1.0
    e.c[vidro, :3] += extra[vidro]
    c.m(vidro, "#000000")
    trans += vidro * transp + chumbo * 0.1
    # Tranquetas e dobradiças de ferro.
    for yy in (100, 170):
        for xm_ in MAINEIS:
            c.r(rect(xm_ - 3, yy, xm_ + 3, yy + 2), 0.5, FERRO)
    c.r(rect(cx - 2, 156, cx + 2, 160), 0.6, LATAO)
    # Peitoril fundo de pedra e o que está nele.
    c.r(rect(x0 - 10, y1, x1 + 10, y1 + 5), clip(0.66 - 0.1 * (Y - y1) + 0.06 * (nf - 0.5)), PEDRA)
    c.m(rect(x0 - 10, y1, x1 + 10, y1 + 1), "#b0a088", 0.6)
    c.m(rect(x0 - 8, y1 + 5, x1 + 8, y1 + 7), "#000000", 0.55)
    # Vaso de gerânio (direita).
    vx = x1 - 16
    c.r(poly([(vx - 7, y1 - 9), (vx + 7, y1 - 9), (vx + 5, y1), (vx - 5, y1)]), clip(0.62 - 0.5 * (X - vx + 7) / 14 + 0.1 * (Y < y1 - 7)),
        rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36", "#d27a4e"]))
    c.r(rect(vx - 8, y1 - 11, vx + 8, y1 - 8), clip(0.7 - 0.4 * (X - vx + 8) / 16 + 0.2 * (Y == y1 - 11)),
        rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36", "#d27a4e"]))
    g = np.random.default_rng(735)
    for _ in range(24):
        lx, ly = vx + g.normal(0, 4.5), y1 - 13 - abs(g.normal(0, 4))
        c.r(elip(lx, ly, 2.2, 1.6), clip(0.45 + 0.3 * g.random() + 0.2 * (Y < ly)), FOLHA)
    for _ in range(8):
        fx_, fy_ = vx + g.normal(0, 4), y1 - 17 - abs(g.normal(0, 3))
        c.m(elip(fx_, fy_, 1.4, 1.2), "#b02a2a")
        c.p(fx_ - 0.5, fy_ - 0.5, "#f05a4a")
    # Patinho de puxar (esquerda): corpo de madeira pintada, bico, asa entalhada, rodinhas e o cordão caindo.
    px_, py_ = x0 + 18, y1 - 4
    corpo = elip(px_, py_ - 5, 7, 4) | elip(px_ + 5, py_ - 7, 3.5, 3)
    c.r(corpo, clip(0.55 + 0.25 * (Y < py_ - 6) - 0.25 * (X > px_ + 4) * (Y > py_ - 5)), AMARELO)
    cab = elip(px_ - 5, py_ - 11, 3.2, 3)
    c.r(cab, clip(0.6 + 0.25 * (Y < py_ - 12) - 0.2 * (X > px_ - 4)), AMARELO)
    c.r(poly([(px_ - 8, py_ - 11), (px_ - 12, py_ - 10), (px_ - 8, py_ - 9)]), 0.6, VERMELHO)
    c.p(px_ - 6, py_ - 12, "#140c06")
    c.m(traco([(px_ - 2, py_ - 5), (px_ + 3, py_ - 6), (px_ + 5, py_ - 4)]), "#846018", 0.8)
    for wx in (px_ - 4, px_ + 4):
        esfera(c, wx, py_ - 1, 2.2, VERMELHO)
        c.p(wx, py_ - 1, "#e0bc52")
    c.m(traco([(px_ - 8, py_ - 2), (px_ - 13, py_), (px_ - 16, y1 + 3), (px_ - 15, y1 + 10)]), "#d2c6aa", 0.8)
    c.contornar("#0a0604", 0.35)
    return c, e, trans


def cortinas() -> Camada:
    """Cortinas de pano grosso cor de tijolo, com pregas (dobras sombreadas como cilindros), barra amarela bordada
    embaixo, presas a meia altura por cordão com borla e afastadas do vidro; o varão de latão com argolas e remates."""
    c = Camada()
    x0, y0, x1, y1 = JANELA
    yv = y0 - 8                             # altura do varão
    yt = 128                                # altura do cordão
    yc = CHAO_Y - 3                         # barra da cortina
    nf = ruido(741, 1.5, 6)
    rug = ruido(742, 3, 1.2)
    for lado in (-1, 1):
        borda = x0 if lado < 0 else x1
        # Borda de fora (na parede) e borda de dentro (cobre um pouco o vão no alto, é puxada no cordão e abre no chão).
        s_alto = np.clip((Y - yv) / (yt - yv), 0, 1)
        s_baixo = np.clip((Y - yt) / (yc - yt), 0, 1)
        dentro_d = np.where(Y < yt, 8 - 26 * s_alto ** 1.4, -18 + 16 * s_baixo ** 0.7)   # >0 = sobre o vão
        fora_d = np.where(Y < yt, -24 + 0 * s_alto, -24 - 4 * s_baixo ** 1.5)
        xi = borda - lado * dentro_d
        xo = borda - lado * fora_d
        lo, hi = np.minimum(xi, xo), np.maximum(xi, xo)
        m = (Y >= yv) & (Y < yc) & (X + 0.5 >= lo) & (X + 0.5 < hi)
        tt = (X + 0.5 - lo) / np.maximum(hi - lo, 1)
        n_preg = 5.0
        ondula = 0.03 * np.sin(Y * 0.18 + lado)
        prega = np.sin((tt + ondula) * math.pi * 2 * n_preg)
        v = 0.48 + 0.2 * prega + 0.06 * (nf - 0.5) + 0.05 * (rug - 0.5)
        v -= 0.22 * np.clip(1 - np.abs(Y - yt) / 5, 0, 1)                         # aperto do cordão
        v += 0.08 * ((tt < 0.5) if lado > 0 else (tt > 0.5)) * 0                  # (luz vem do vão: ver a montagem)
        c.r(m, clip(v), CORTINA)
        c.m(m & (prega < -0.8), "#1a0806", 0.5)
        c.m(m & (prega > 0.9) & (np.abs(Y - yt) > 6), "#dc9a78", 0.25)
        # Pequenos losangos bordados espalhados no pano.
        c.m(m & (np.abs(((X + Y * 0.5) % 10) - 5) + np.abs((Y % 12) - 6) < 1.2) & (prega > -0.4), "#c89e36", 0.45)
        # Barra amarela bordada perto do chão.
        barra = m & (Y > yc - 14) & (Y < yc - 5)
        c.r(barra, clip(0.52 + 0.2 * prega), AMARELO)
        c.m(barra & (np.abs(Y - (yc - 9.5)) < 0.6), "#5a2018", 0.8)
        c.m(barra & (np.abs(((X + Y) % 6) - 3) < 0.7) & (np.abs(Y - (yc - 9.5)) < 3), "#2a4868", 0.6)
        c.m(m & (Y >= yc - 3), "#1a0806", 0.3)
        c.m(m & ~np.roll(m, -1, 0) & (Y > yc - 4), "#0a0402", 0.6)               # a bainha ondulada no chão
        # Cordão trançado e borla.
        xa_c = float(borda - lado * (-18))
        xb_c = float(borda - lado * (-26))
        c.m(traco([(xa_c, yt - 2), (xa_c - lado * 3, yt + 1), (xb_c, yt)], 1), "#c89e36")
        c.m(traco([(xa_c, yt), (xa_c - lado * 3, yt + 2.5), (xb_c, yt + 1)], 1), "#846018")
        tubo(c, [(xa_c - lado * 3, yt + 2), (xa_c - lado * 3, yt + 13)], 1.2, AMARELO, r1=2.3)
        c.r(rect(xa_c - lado * 3 - 2, yt + 5, xa_c - lado * 3 + 3, yt + 6), 0.85, AMARELO)
        for k in range(-2, 3):
            c.p(xa_c - lado * 3 + k, yt + 14, "#846018")
        esfera(c, xb_c, yt, 1.6, LATAO)
    # Varão, argolas e remates.
    tubo(c, [(x0 - 30, yv - 2), (x1 + 30, yv - 2)], 1.4, LATAO)
    for xa in (x0 - 32, x1 + 32):
        esfera(c, xa, yv - 2, 2.8, LATAO)
        c.p(xa - 1, yv - 4, "#fff0b8")
    for xa in list(range(x0 - 26, x0 + 8, 4)) + list(range(x1 - 8, x1 + 27, 4)):
        c.m(elip(xa, yv - 1, 1.6, 2) & ~elip(xa, yv - 1, 0.6, 1), "#a07226")
    for xs in (x0 - 28, x1 + 28):
        c.r(rect(xs - 1, yv - 2, xs + 2, yv + 4), 0.5, FERRO)
    c.contornar("#0a0604", 0.5)
    return c


def bandeirolas() -> Camada:
    """Bandeirolas de pano em festão pregadas na parede: o barbante em catenária entre os pregos, as flâmulas
    triangulares de tecido (lisas, listradas e de bolinhas) balançando um pouco, com a sombra da dobra."""
    c = Camada()
    trechos = [((6, 52), (96, 52)), ((96, 52), (190, 54)), ((190, 54), (276, 52))]
    cores = (VERMELHO, AMARELO, AZUL, SALVIA_P, ROSA, CREME)
    k = 0
    g = np.random.default_rng(751)
    for (a, b) in trechos:
        (xa, ya), (xb, yb) = a, b
        flecha = 9 * (xb - xa) / 94
        pts = [(xa + (xb - xa) * s, ya + (yb - ya) * s + flecha * 4 * s * (1 - s)) for s in np.linspace(0, 1, 30)]
        c.m(traco(pts), "#ccbc94", 0.9)
        n = max(2, int((xb - xa) / 13))
        for i in range(n):
            s = (i + 0.5) / n
            px_ = xa + (xb - xa) * s
            py_ = ya + (yb - ya) * s + flecha * 4 * s * (1 - s)
            incl = (1 - 2 * s) * 0.4 + g.normal(0, 0.12)
            ponta = (px_ + incl * 3, py_ + 12)
            tri = poly([(px_ - 4.5, py_ + 0.5), (px_ + 4.5, py_ + 0.5 + (1 - 2 * s) * 0.5), ponta])
            cr = cores[k % len(cores)]
            v = 0.55 + 0.2 * (X < px_ - 1) - 0.18 * (X > px_ + 2) - 0.012 * (Y - py_)
            c.r(tri, clip(v), cr)
            if k % 3 == 1:
                c.m(tri & ((np.floor(Y - py_) % 3) == 0), "#e8dec4", 0.55)
            elif k % 3 == 2:
                c.m(tri & ((((X - px_) % 3) < 1) & (((Y - py_) % 3) < 1)), "#e8dec4", 0.6)
            c.m(tri & (np.abs(Y - py_ - 1) < 0.6), "#1a0e08", 0.35)                    # bainha dobrada
            k += 1
        for (xp, yp) in (a, b):
            c.p(xp, yp - 1, "#60606c")
            c.p(xp, yp, "#2a2a32")
    c.contornar("#0a0604", 0.35)
    return c


# ─────────────────────────────── Lado esquerdo (calmo) ───────────────────────────────
def estante() -> tuple[Camada, Camada]:
    """Estante de nichos de carvalho (3 x 3) com brinquedos de madeira e pano: argolas de empilhar, copinhos de
    encaixar, tambor de couro, livros sem letra, bola de lã com agulhas, piões, um carrinho, a cesta de vime com
    retalhos; a lamparina de barro em cima. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    x0, x1, y0, y1 = 26, 124, 128, CHAO_Y + 2
    veio = ruido(761, 1, 10)
    nf = ruido(762, 2)
    cw, ch = (x1 - x0 - 4) / 3, (y1 - y0 - 6) / 3
    c.r(rect(x0, y0, x1, y1), clip(0.42 + 0.1 * (veio - 0.5)), CARVALHO)
    for i in range(3):
        for j in range(3):
            nx0, ny0 = x0 + 3 + i * cw, y0 + 3 + j * ch
            nicho = rect(nx0, ny0, nx0 + cw - 3, ny0 + ch - 3)
            c.r(nicho, clip(0.14 + 0.08 * (X < nx0 + 2) + 0.1 * (Y > ny0 + ch - 6) + 0.04 * (nf - 0.5)), CARVALHO)
            c.m(nicho & (Y < ny0 + 2), "#0a0604", 0.6)
    c.m(rect(x0, y0, x1, y0 + 1), "#cca068", 0.6)
    c.r(rect(x0 - 3, y0 - 4, x1 + 3, y0), clip(0.55 + 0.25 * (Y == y0 - 4) - 0.2 * (Y == y0 - 1)), CARVALHO)
    c.m(rect(x0, y0, x0 + 1, y1), "#cca068", 0.35)
    # Brinquedos nos nichos.
    def nic(i, j):
        return x0 + 3 + i * cw, y0 + 3 + j * ch, x0 + 3 + i * cw + cw - 3, y0 + 3 + j * ch + ch - 3

    a0, b0, a1, b1 = nic(0, 0)                    # argolas de empilhar
    cx = (a0 + a1) / 2
    for k, cr in enumerate((VERMELHO, AMARELO, AZUL, SALVIA_P)):
        rw = 9 - k * 2
        yy = b1 - 2 - k * 4
        c.r(elip(cx, yy, rw, 2.4), clip(0.5 + 0.3 * (Y < yy) - 0.2 * (X > cx + rw - 3)), cr)
    tubo(c, [(cx, b1 - 18), (cx, b1 - 22)], 1.0, FREIXO)
    esfera(c, cx, b1 - 23, 2, VERMELHO)
    a0, b0, a1, b1 = nic(1, 0)                    # livros sem letra (lombadas lisas com filetes)
    xx = a0 + 2
    for k, cr in enumerate((AZUL, VERMELHO, SALVIA_P, AMARELO, VERMELHO)):
        lw = 3 + (k % 2)
        hh = 18 - (k * 3) % 6
        lomb = rect(xx, b1 - hh, xx + lw, b1)
        c.r(lomb, clip(0.45 + 0.25 * (X == xx) - 0.2 * (X == xx + lw - 1)), cr)
        c.m(lomb & ((Y == b1 - hh + 3) | (Y == b1 - 4)), "#c89e36", 0.7)
        xx += lw + 0.5
    c.r(poly([(xx + 1, b1), (xx + 4, b1), (xx + 14, b1 - 14), (xx + 11, b1 - 15)]), 0.5, COURO)
    a0, b0, a1, b1 = nic(2, 0)                    # tambor de couro com baquetas
    tcx = (a0 + a1) / 2
    c.r(rect(tcx - 9, b1 - 13, tcx + 9, b1 - 2), clip(0.5 + 0.3 * (X < tcx - 5) - 0.3 * (X > tcx + 5)), VERMELHO)
    c.m(rect(tcx - 9, b1 - 13, tcx + 9, b1 - 2) & (np.abs(((X - tcx) + (Y - b1) * 0.9) % 6) < 0.8), "#e8dec4", 0.7)
    c.r(elip(tcx, b1 - 13, 9, 2.4), clip(0.62 + 0.2 * (Y < b1 - 13)), COURO_C)
    c.r(elip(tcx, b1 - 2, 9, 1.8), 0.3, VERMELHO)
    tubo(c, [(tcx - 4, b1 - 16), (tcx + 6, b1 - 20)], 0.7, FREIXO)
    a0, b0, a1, b1 = nic(0, 1)                    # copinhos de encaixar em pirâmide
    for k, (dx, dy, cr) in enumerate(((-6, 0, AZUL), (0, 0, AMARELO), (6, 0, VERMELHO), (-3, -7, SALVIA_P), (3, -7, AZUL), (0, -14, VERMELHO))):
        ccx, cby = (a0 + a1) / 2 + dx, b1 + dy
        cp = poly([(ccx - 3, cby - 7), (ccx + 3, cby - 7), (ccx + 2.4, cby), (ccx - 2.4, cby)])
        c.r(cp, clip(0.5 + 0.28 * (X < ccx - 1) - 0.25 * (X > ccx + 1.5)), cr)
        c.m(cp & (Y < cby - 6), "#e8dec4", 0.35)
    a0, b0, a1, b1 = nic(1, 1)                    # bola de lã com agulhas e a cesta de retalhos
    m_ = esfera(c, a0 + 8, b1 - 5, 5, ROSA)
    c.m(m_ & (np.abs(np.sin((X - a0) * 1.4 + (Y - b1) * 0.6)) < 0.25), "#743438", 0.5)
    tubo(c, [(a0 + 4, b1 - 12), (a0 + 13, b1 - 3)], 0.5, FREIXO)
    cesta = poly([(a0 + 14, b1 - 9), (a1 - 2, b1 - 9), (a1 - 3, b1), (a0 + 15, b1)])
    c.r(cesta, clip(0.5 + 0.2 * ((((X + Y) % 3) < 1)) - 0.2 * (((X - Y) % 3) < 1)), VIME)
    c.r(elip((a0 + a1) / 2 + 5, b1 - 10, 6, 2), 0.6, CORTINA)
    c.r(elip((a0 + a1) / 2 + 7, b1 - 11, 3, 1.5), 0.6, AZUL)
    a0, b0, a1, b1 = nic(2, 1)                    # piões e um carrinho de madeira
    for (dx, cr) in ((5, AMARELO), (13, AZUL)):
        pcx = a0 + dx
        c.r(poly([(pcx - 4, b1 - 7), (pcx + 4, b1 - 7), (pcx, b1)]), clip(0.5 + 0.3 * (X < pcx - 1) - 0.25 * (X > pcx + 1)), cr)
        c.r(elip(pcx, b1 - 7, 4, 1.5), clip(0.65 + 0.2 * (Y < b1 - 7)), cr)
        tubo(c, [(pcx, b1 - 8), (pcx, b1 - 11)], 0.6, FREIXO)
        c.m(rect(pcx - 3, b1 - 6, pcx + 3, b1 - 5), "#e8dec4", 0.5)
    car = rect(a1 - 12, b1 - 8, a1 - 1, b1 - 3)
    c.r(car, clip(0.5 + 0.25 * (Y < b1 - 7)), VERMELHO)
    c.r(rect(a1 - 9, b1 - 11, a1 - 4, b1 - 8), 0.45, VERMELHO)
    for wx in (a1 - 10, a1 - 3):
        esfera(c, wx, b1 - 2, 2, FERRO)
    a0, b0, a1, b1 = nic(0, 2)                    # cubos de pano empilhados
    for (dx, dy, cr) in ((2, 0, CREME), (11, 0, AZUL), (6, -8, AMARELO)):
        cb = rect(a0 + dx, b1 - 8 + dy, a0 + dx + 8, b1 + dy)
        c.r(cb, clip(0.5 + 0.25 * (Y == b1 - 8 + dy) - 0.2 * (X == a0 + dx + 7)), cr)
        c.m(cb & ((X == a0 + dx + 4) | (Y == b1 - 4 + dy)), "#2a1c0c", 0.35)
    a0, b0, a1, b1 = nic(1, 2)                    # caixa de música com manivela
    c.r(rect(a0 + 3, b1 - 11, a1 - 3, b1), clip(0.5 + 0.2 * (Y < b1 - 9) - 0.2 * (X > a1 - 6) + 0.1 * (veio - 0.5)), FREIXO)
    c.m(rect(a0 + 5, b1 - 8, a1 - 5, b1 - 3) & (((X + Y) % 4) == 0), "#543c20", 0.6)
    tubo(c, [(a1 - 3, b1 - 6), (a1, b1 - 6), (a1, b1 - 9)], 0.6, LATAO)
    a0, b0, a1, b1 = nic(2, 2)                    # bola de pano de gomos
    m_ = esfera(c, (a0 + a1) / 2, b1 - 7, 7, CREME)
    for k in range(-2, 3):
        gm = m_ & (np.abs((X - (a0 + a1) / 2) - k * 3 * np.sqrt(np.clip(1 - ((Y - b1 + 7) / 7) ** 2, 0, 1))) < 1.2)
        c.r(gm, 0.55, (VERMELHO, AZUL, AMARELO, SALVIA_P, VERMELHO)[k + 2])
    # Lamparina de barro em cima da estante, com o pratinho.
    lx, ly = LAMPARINA
    c.r(elip(lx, ly + 6, 6, 1.6), 0.5, rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628"]))
    c.r(elip(lx, ly + 4, 4.5, 2.4) | poly([(lx - 2, ly + 3), (lx - 7, ly + 2), (lx - 2, ly + 5)]),
        clip(0.55 + 0.3 * (Y < ly + 3) - 0.3 * (X > lx + 2)), rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36", "#d27a4e"]))
    tubo(c, [(lx + 4, ly + 4), (lx + 7, ly + 2), (lx + 7, ly + 5)], 0.5, rampa(["#3a160c", "#7c341c", "#ba5c36"]))
    if PERIODO != "manha":
        e.m(elip(lx - 6.5, ly - 0.5, 1.1, 2.4), "#ff9a3a")
        e.m(elip(lx - 6.5, ly, 0.6, 1.4), "#ffe27a")
    c.contornar("#0a0604", 0.5)
    return c, e


def regua() -> Camada:
    """Régua de altura de pinho pintada em faixas de cor (sem números: só os traços, longos a cada palmo), pregada
    no reboco com dois cravos, o cursor de madeira deslizante e um passarinho pintado no alto."""
    c = Camada()
    x0, x1, y0, y1 = 252, 263, 62, LAMBRI_Y + 2
    veio = ruido(771, 1, 10)
    tab = rect(x0, y0, x1, y1)
    faixas = (VERMELHO, AMARELO, SALVIA_P, AZUL, ROSA, AMARELO, VERMELHO)
    faixa = np.clip(np.floor((y1 - Y) / ((y1 - y0) / len(faixas))), 0, len(faixas) - 1)
    for k, cr in enumerate(faixas):
        c.r(tab & (faixa == k), clip(0.5 + 0.22 * (X == x0) - 0.24 * (X == x1 - 1) + 0.08 * (veio - 0.5)), cr)
    c.m(tab & (fbm(772, 4) > 0.68), "#c29e5e", 0.5)                               # tinta gasta até o pinho
    for yy in range(y0 + 3, y1, 3):
        longo = ((y1 - yy) % 12) == 0
        c.m(rect(x0, yy, x0 + (7 if longo else 3), yy + 1), "#1a1008", 0.8 if longo else 0.6)
    c.m(rect(x1 - 1, y0, x1, y1), "#000000", 0.5)
    for yy in (y0 + 4, y1 - 6):
        rebite(c, x0 + 8, yy, FERRO)
    # Remate em arco e o passarinho.
    c.r(elip((x0 + x1) / 2, y0, (x1 - x0) / 2, 4) & (Y < y0), clip(0.5 + 0.2 * (X < x0 + 4)), FREIXO)
    c.r(elip(258, y0 - 9, 3.5, 2.6), clip(0.55 + 0.25 * (Y < y0 - 10)), AZUL)
    c.r(elip(255, y0 - 11, 2, 1.8), 0.6, AZUL)
    c.p(253, y0 - 11, "#c89e36")
    c.p(255, y0 - 12, "#0a0604")
    c.m(traco([(261, y0 - 8), (264, y0 - 6)]), "#2a4868")
    # Cursor deslizante de freixo com o esquadro saindo para a direita.
    yc = 112
    c.r(rect(x0 - 2, yc - 3, x1 + 9, yc + 1), clip(0.55 + 0.3 * (Y == yc - 3) - 0.3 * (Y == yc) + 0.08 * (veio - 0.5)), FREIXO)
    c.r(rect(x1 + 6, yc - 7, x1 + 9, yc + 1), clip(0.5 + 0.2 * (X == x1 + 6)), FREIXO)
    rebite(c, x0, yc - 1, LATAO)
    c.contornar("#0a0604", 0.5)
    return c


def bau() -> Camada:
    """Baú de brinquedos de carvalho pintado com listras, cintas e cantoneiras de ferro, a tampa entreaberta com um
    urso de pano espiando, e o cavalinho de pau encostado (cabeça de pano com crina de lã e rédea)."""
    c = Camada()
    x0, x1, yb = 136, 206, 240
    yt = yb - 24
    veio = ruido(781, 12, 1)
    corpo = rect(x0, yt, x1, yb)
    c.r(corpo, clip(0.45 + 0.12 * (veio - 0.5) - 0.12 * (Y > yb - 4)), CARVALHO)
    for (ya_, cr) in ((yt + 6, VERMELHO), (yt + 14, AZUL)):
        c.r(corpo & (np.abs(Y - ya_) < 2.5), clip(0.5 + 0.15 * (Y < ya_)), cr, a=0.8)
    for xc in (x0 + 2, x1 - 6):
        c.r(rect(xc, yt, xc + 4, yb), clip(0.45 + 0.25 * (X == xc)), FERRO)
        for yy in (yt + 4, yb - 5):
            rebite(c, xc + 1, yy, FERRO)
    c.m(corpo & (ruido(782, 2) > 0.82), "#140c06", 0.35)
    # Tampa abaulada entreaberta: tábuas em arco, as cintas de ferro passando por cima e o ferrolho.
    tampa = elip((x0 + x1) / 2, yt - 1, (x1 - x0) / 2 + 2, 9) & (Y < yt - 1)
    tt = 0.5 + 0.12 * (veio - 0.5) + 0.25 * (Y < yt - 7) - 0.1 * (X > x1 - 12)
    c.r(tampa, clip(tt), CARVALHO)
    c.m(tampa & (((Y - yt) % 3) < 0.7), "#22160c", 0.45)
    for xc in (x0 + 2, x1 - 6):
        c.r(tampa & (X >= xc) & (X < xc + 4), clip(0.5 + 0.25 * (Y < yt - 6)), FERRO)
    c.r(rect((x0 + x1) / 2 - 2, yt - 3, (x0 + x1) / 2 + 2, yt + 5), 0.55, FERRO)
    c.p((x0 + x1) / 2, yt + 3, "#0a0604")
    c.m(rect(x0, yt - 1, x1, yt + 1), "#050302")
    # Urso de pano espiando pela fresta: orelhas e o alto da cabeça.
    ux = x0 + 18
    c.r(elip(ux, yt - 12, 6, 5), clip(0.5 + 0.25 * (Y < yt - 14) - 0.2 * (X > ux + 3)), COURO_C)
    for dx in (-5, 5):
        c.r(elip(ux + dx, yt - 17, 2.4, 2.4), 0.55, COURO_C)
        c.p(ux + dx, yt - 17, "#56361c")
    c.r(elip(ux, yt - 10, 2.6, 1.8), 0.7, COURO_C)
    c.p(ux, yt - 11, "#1e0c06")
    c.p(ux - 2.5, yt - 13.5, "#0a0604")
    c.p(ux + 2.5, yt - 13.5, "#0a0604")
    # Cavalinho de pau encostado no baú (cabo de freixo, cabeça de pano).
    tubo(c, [(x1 + 4, yb + 6), (x1 - 8, yt - 34)], 1.0, FREIXO)
    hx, hy = x1 - 10, yt - 38
    cab = poly([(hx - 3, hy + 8), (hx - 6, hy), (hx - 2, hy - 6), (hx + 8, hy - 2), (hx + 12, hy + 3), (hx + 9, hy + 6), (hx + 2, hy + 3)])
    c.r(cab, clip(0.5 + 0.3 * (Y < hy - 2) - 0.25 * (X > hx + 6)), LINHO)
    c.m(cab & (((X - hx) * 0.8 + (Y - hy) * 0.5) % 5 < 0.6), "#767266", 0.4)
    for k in range(7):
        tubo(c, [(hx - 3 + k * 1.2, hy - 5 + k * 0.5), (hx - 7 + k * 0.9, hy + 2 + k)], 0.6, VERMELHO)
    c.p(hx + 4, hy - 1, "#0a0604")
    c.m(traco([(hx + 4, hy + 3), (hx + 11, hy + 4), (hx + 2, hy + 9)]), "#4e2412")
    c.m(elip(hx - 1, hy - 7, 1.2, 2), "#aeaa96")
    c.contornar("#0a0604", 0.5)
    return c


# ─────────────────────────────── Centro e direita ───────────────────────────────
def prateleira_orteses() -> Camada:
    """Prateleira de duas tábuas com mãos-francesas recortadas: três pares de órteses pequenas (AFO tornozelo-pé de
    couro moldado, de perfil: a goteira da panturrilha aberta na frente com o forro de lã, o calcanhar arredondado,
    a palmilha até os dedos, a tira da panturrilha e a tira do tornozelo em X, com fivelas de latão), um par de
    botinhas de amarrar, rolos de atadura de linho (um desenrolando) e o pote de unguento."""
    c = Camada()
    x0, x1 = 462, 520
    veio = ruido(791, 12, 1)
    for ys in (124, 160):
        tb = rect(x0, ys, x1, ys + 3)
        c.r(tb, clip(0.55 + 0.3 * (Y == ys) - 0.3 * (Y == ys + 2) + 0.1 * (veio - 0.5)), CARVALHO)
        c.m(rect(x0, ys + 3, x1, ys + 4), "#000000", 0.45)
        for xm in (x0 + 5, x1 - 8):
            mf = poly([(xm, ys + 3), (xm + 3, ys + 3), (xm + 3, ys + 13), (xm, ys + 6)])
            c.r(mf, clip(0.45 + 0.2 * (X == xm)), CARVALHO)

    def afo(xb, yb, cr, tom=0.0):
        """AFO de perfil, calcanhar em xb, apoiada na linha yb, dedos para a direita: a parede da goteira cobre só a
        metade de trás da perna (a frente é aberta, cruzada pelas tiras em alça) e a palmilha baixa vai até os dedos."""
        conc = poly([(xb + 1, yb - 23), (xb - 0.5, yb - 15), (xb - 1, yb - 6), (xb, yb - 2), (xb + 3, yb), (xb + 13, yb),
                     (xb + 13.5, yb - 1.5), (xb + 11, yb - 2.5), (xb + 6, yb - 3), (xb + 4.5, yb - 6), (xb + 3.5, yb - 12),
                     (xb + 4.5, yb - 23)])
        nxp = (X - xb) / 4.5
        c.r(conc, clip(0.52 + 0.25 * (nxp < 0.3) - 0.18 * (nxp > 0.8) * (Y < yb - 5) + 0.04 * (ruido(792, 1.3) - 0.5) + tom), cr)
        c.m(conc & (Y < yb - 22), "#e8e2cc", 0.8)                                     # forro de lã na boca
        c.m(conc & (X > xb + 3) & (Y < yb - 6) & (Y > yb - 22), "#e0dac4", 0.45)        # a borda do recorte
        c.m(conc & (Y > yb - 1), "#2a1a0e", 0.7)                                       # sola
        c.m(conc & (Y > yb - 3) & (Y < yb - 1.5) & (X > xb + 4), "#e0dac4", 0.35)      # beira da palmilha
        # Tiras em alça (saem da borda, contornam a frente vazia) com a fivela de latão.
        for (yy, alca) in ((yb - 19, 5.5), (yb - 11, 5.0)):
            pts = [(xb + 4, yy), (xb + 4 + alca * 0.7, yy - 1), (xb + 4 + alca, yy + 1), (xb + 4 + alca * 0.6, yy + 3), (xb + 4, yy + 2.5)]
            c.m(traco(pts), "#3a1a0c")
            c.m(rect(xb + 4 + alca - 1, yy - 0.5, xb + 4 + alca + 1, yy + 2), "#e6c066", 0.95)
            c.p(xb + 4 + alca, yy + 0.5, "#4e320e")
        c.m(traco([(xb + 4, yb - 6), (xb + 9, yb - 8), (xb + 10, yb - 4)]), "#3a1a0c")      # tira do peito do pé
        c.p(xb + 9.5, yb - 7.5, "#e6c066")
        for yy in range(int(yb - 21), int(yb - 2), 3):
            c.p(xb + 0.5, yy, "#2a1a0e", 0.6)                                           # costura

    for k, (xb, cr) in enumerate(((x0 + 1, COURO_C), (x0 + 15, LINHO), (x0 + 29, COURO_C), (x0 + 43, LINHO))):
        afo(xb, 124, cr, -0.06 * (k % 2))
    # Botinhas de amarrar, de perfil, com biqueira, salto e cadarço.
    for dx in (0, 9):
        bx = x0 + 3 + dx
        bot = poly([(bx, 160), (bx, 146), (bx + 6, 145), (bx + 7, 152), (bx + 12, 154), (bx + 13, 157), (bx + 13, 160)])
        c.r(bot, clip(0.45 + 0.3 * (X < bx + 2) - 0.15 * (X > bx + 9) + 0.1 * (Y < 147)), COURO)
        c.r(elip(bx + 11, 157, 2.5, 2.4) & bot, 0.65, COURO)                               # biqueira
        for yy in (147, 149, 151):
            c.m(traco([(bx + 5, yy), (bx + 8, yy + 1.5)]), "#e0dac4", 0.8)
        c.m(rect(bx, 159, bx + 13, 160), "#140c06", 0.9)
        c.m(rect(bx, 145, bx + 6, 146), "#c8965e", 0.6)
    # Rolos de atadura de linho, um desenrolando pela borda.
    for (rx_, ry_) in ((x0 + 31, 155), (x0 + 39, 155), (x0 + 35, 148)):
        m_ = elip(rx_, ry_, 4, 4.4)
        c.r(m_, clip(0.6 + 0.25 * (Y < ry_ - 1) - 0.2 * (X > rx_ + 2)), LINHO)
        c.m(m_ & ~elip(rx_, ry_, 3, 3.3), "#aeaa96", 0.5)
        c.m(elip(rx_, ry_, 1, 1.1), "#5a584c")
    tira = poly([(x0 + 41, 158), (x0 + 44, 158), (x0 + 44, 172), (x0 + 42, 174), (x0 + 41, 168)])
    c.r(tira, clip(0.62 + 0.15 * (X < x0 + 42)), LINHO)
    # Pote de unguento com tampa de pano amarrada.
    px_ = x1 - 6
    c.r(rect(px_ - 3.5, 150, px_ + 3.5, 160), clip(0.5 + 0.25 * (X < px_ - 1) - 0.25 * (X > px_ + 2)),
        rampa(["#1a2a2e", "#26404a", "#365a66", "#4c7a84", "#6a9aa0"]))
    c.r(elip(px_, 149, 4.5, 2), 0.6, CREME)
    c.m(rect(px_ - 4, 151, px_ + 4, 152), "#8a2a20")
    c.contornar("#0a0604", 0.5)
    return c


def arandela() -> tuple[Camada, Camada]:
    """Arandela de parede: espelho de latão repuxado (reflete a chama), o braço em voluta, o reservatório de vidro
    da lamparina, a manga de vidro e a chama. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    fx, fy = ARANDELA
    esp = elip(fx, fy - 2, 7, 11)
    c.r(esp, clip(0.45 + 0.35 * np.exp(-((X - fx + 2) ** 2 + (Y - fy + 4) ** 2) / 20) - 0.2 * (np.hypot((X - fx) / 7, (Y - fy + 2) / 11) > 0.8)), LATAO)
    for k in range(12):
        a = k * math.pi / 6
        c.p(fx + math.cos(a) * 6, fy - 2 + math.sin(a) * 10, "#4e320e")
    tubo(c, [(fx, fy + 10), (fx + 2, fy + 14), (fx + 1, fy + 17), (fx - 2, fy + 16)], 0.7, LATAO)
    c.r(elip(fx, fy + 9, 4, 1.4), 0.55, LATAO)
    res = elip(fx, fy + 6, 3.5, 3)
    c.r(res, clip(0.4 + 0.3 * (X < fx - 1)), rampa(["#2a3a30", "#3e5244", "#5a7060", "#86a090"]), a=0.85)
    c.m(res & (Y > fy + 6), "#a08c50", 0.6)                                        # óleo
    c.r(rect(fx - 2, fy + 2, fx + 3, fy + 4), 0.6, LATAO)
    c.m(rect(fx - 2, fy - 8, fx + 3, fy + 2), "#e0f0f0", 0.25)                     # manga de vidro
    c.m(rect(fx - 2, fy - 8, fx - 1, fy + 2), "#ffffff", 0.3)
    if PERIODO != "manha":
        e.m(elip(fx + 0.5, fy - 1, 1.3, 3), "#ff9a3a")
        e.m(elip(fx + 0.5, fy - 0.4, 0.8, 1.7), "#ffe27a")
        e.p(fx + 0.5, fy, "#ffffff")
    else:
        c.p(fx + 0.5, fy + 1, "#1a1008")
    c.contornar("#060404", 0.45)
    return c, e


def lareira() -> tuple[Camada, Camada, Camada]:
    """Lareira de pedra no canto direito: peito da chaminé em silhares, arco de aduelas, interior de tijolo com
    fuligem, cães de ferro, a lenha com casca, o fogo, o console de carvalho com castiçais, o passarinho entalhado e
    o vaso de flores secas, a lareira de laje e a grade de proteção de latão em meia-lua (aqui é ala de crianças).
    Devolve (albedo, emissivo, grade)."""
    c, e, grade = Camada(), Camada(), Camada()
    P = PERIODO
    nf = ruido(801, 2)
    x0, x1 = 524, W
    cx = 577
    # Peito da chaminé em pedra aparelhada irregular: fiadas de alturas diferentes, blocos de larguras diferentes,
    # arenito quente misturado com a pedra cinza, quina de luz em cima e à esquerda, junta funda e líquen.
    peito = rect(x0, TETO_Y + 1, x1, CHAO_Y)
    bid = np.zeros((H, W), np.float32)
    lx = np.zeros((H, W), np.float32)
    ly = np.zeros((H, W), np.float32)
    bw = np.ones((H, W), np.float32)
    bh = np.ones((H, W), np.float32)
    g = np.random.default_rng(814)
    ya = TETO_Y + 1
    fila = 0
    while ya < CHAO_Y:
        hh = int(g.integers(7, 12))
        cortes = [x0 - int(g.integers(0, 16))]
        while cortes[-1] < W:
            cortes.append(cortes[-1] + int(g.integers(11, 25)))
        cortes = np.array(cortes, np.float32)
        sl = slice(ya, min(CHAO_Y, ya + hh))
        xr_ = X[sl]
        k = np.clip(np.searchsorted(cortes, xr_, side="right") - 1, 0, len(cortes) - 2)
        bid[sl] = fila * 100 + k
        lx[sl] = xr_ - cortes[k]
        bw[sl] = cortes[k + 1] - cortes[k]
        ly[sl] = Y[sl] - ya
        bh[sl] = hh
        ya += hh
        fila += 1
    ARENITO = rampa(["#2a2016", "#3e3022", "#56442e", "#6e583c", "#88704c", "#a48a60", "#bea476"])
    canto = np.minimum.reduce([lx, ly, bw - lx - 1, bh - ly - 1])
    junta = (lx < 1) | (ly < 1) | ((np.minimum(lx, bw - lx - 1) < 2) & (np.minimum(ly, bh - ly - 1) < 2) & (canto < 1.2))
    bisel = 0.16 * ((ly < 2) | (lx < 2)) - 0.18 * ((ly > bh - 2.5) | (lx > bw - 2.5))
    tp = 0.42 + 0.22 * (hash2(bid, 1, 815) - 0.5) + bisel + 0.07 * (nf - 0.5) + 0.06 * (ruido(816, 1.2) - 0.5)
    quente = hash2(bid, 2, 817) > 0.55
    c.r(peito & ~junta & ~quente, clip(tp), PEDRA)
    c.r(peito & ~junta & quente, clip(tp), ARENITO)
    c.m(peito & junta, "#100c0a")
    c.m(peito & ~junta & (ruido(803, 1.3) > 0.84), "#1a1612", 0.5)                 # furos e lascas
    c.m(peito & junta & (ruido(804, 2) > 0.62), "#3a4c2e", 0.45)                  # líquen na junta
    c.m(peito & (X < x0 + 1), "#000000", 0.5)
    c.m(peito & (Y < CHAO_Y - 1) & (Y > 140) & (np.abs(X - cx) < 40) & (ruido(818, 4, 10) > 0.6) & (Y < 168), "#0a0806", 0.3)  # fuligem
    # Abertura em arco.
    ax0, ax1, ay0 = 548, 606, 168
    r_a = (ax1 - ax0) / 2
    abert = ((Y >= ay0) & (X >= ax0) & (X < ax1) & (Y < CHAO_Y)) | (elip(cx, ay0, r_a, 12) & (Y < ay0))
    aduela = elip(cx, ay0, r_a + 7, 19) & (Y < ay0 + 1) & ~abert
    ang = np.arctan2(Y - ay0, X - cx)
    adu_i = np.floor((ang + math.pi) / (math.pi / 9))
    c.r(aduela, clip(0.55 + 0.2 * hash2(adu_i, 1, 805) - 0.3 * (np.abs((ang + math.pi) % (math.pi / 9)) < 0.05)), PEDRA)
    for xo in (ax0 - 7, ax1):
        c.r(rect(xo, ay0, xo + 7, CHAO_Y), clip(0.5 + 0.2 * hash2(np.floor((Y - ay0) / 10), xo, 806) - 0.3 * (((Y - ay0) % 10) < 1) + 0.12 * (X == xo)), PEDRA)
    # Interior: tijolo enegrecido, fuligem subindo.
    fy_ = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy_ % 2) * 5) % 10) < 1)
    tb = 0.3 + 0.2 * (hash2(np.floor((X + (fy_ % 2) * 5) / 10), fy_, 807) - 0.5)
    c.r(abert, clip(tb), TIJOLO)
    c.m(abert & jj, "#100806")
    fuligem = np.clip(1 - (Y - ay0 + 12) / 50, 0, 1) * 0.7 + 0.15
    c.escurecer(abert * fuligem, 1.0, "#050302")
    c.m(abert & (X < ax0 + 6), "#000000", 0.4)
    c.m(abert & (X > ax1 - 6), "#000000", 0.5)
    # Cães de ferro e a lenha.
    for xa in (cx - 18, cx + 18):
        tubo(c, [(xa, CHAO_Y - 12), (xa, CHAO_Y)], 1.2, FERRO)
        esfera(c, xa, CHAO_Y - 13, 2.2, LATAO)
        tubo(c, [(xa - 4, CHAO_Y), (xa + 4, CHAO_Y)], 0.8, FERRO)
    tubo(c, [(cx - 20, CHAO_Y - 7), (cx + 20, CHAO_Y - 7)], 0.8, FERRO)
    casca = rampa(["#140a06", "#24140a", "#3a2412", "#4e341c", "#6a4a2a"])
    for (a, b, r) in (((cx - 22, CHAO_Y - 6), (cx + 16, CHAO_Y - 9), 3.2), ((cx - 12, CHAO_Y - 11), (cx + 22, CHAO_Y - 6), 2.8),
                      ((cx - 8, CHAO_Y - 14), (cx + 10, CHAO_Y - 13), 2.4)):
        m_ = tubo(c, [a, b], r, casca)
        c.m(m_ & (ruido(808, 1.5) > 0.6), "#0a0604", 0.6)
        c.r(elip(b[0], b[1], r * 0.6, r * 0.95), clip(0.6 + 0.3 * (X < b[0])), rampa(["#4e341c", "#8c6a3a", "#c29e5e", "#dab878"]))  # topo cortado
        c.m(elip(b[0], b[1], r * 0.25, r * 0.4), "#70522c", 0.8)
    k_fogo = {"manha": 0.45, "tarde": 0.75, "noite": 1.0}[P]
    g = np.random.default_rng(809)
    brasa = abert & (Y > CHAO_Y - 6) & (np.abs(X - cx) < 22)
    e.c[brasa, :3] = np.where((ruido(810, 1.3) > 0.5)[:, :, None], hexa("#ff7a2a"), hexa("#b8320e"))[brasa]
    e.c[brasa, 3] = 0.9
    for _ in range(int(18 * k_fogo) + 4):                                         # línguas de fogo
        bx = cx + g.normal(0, 8)
        alt = (9 + g.random() * 20) * (0.55 + 0.45 * k_fogo)
        wd = 2 + g.random() * 3
        lin = poly([(bx - wd, CHAO_Y - 10), (bx + wd, CHAO_Y - 10), (bx + g.normal(0, 2), CHAO_Y - 10 - alt)])
        e.m(lin, "#e8561a", 0.9)
        lin2 = poly([(bx - wd * 0.5, CHAO_Y - 10), (bx + wd * 0.5, CHAO_Y - 10), (bx + g.normal(0, 1), CHAO_Y - 10 - alt * 0.6)])
        e.m(lin2, "#ffb43a", 0.95)
        lin3 = poly([(bx - wd * 0.25, CHAO_Y - 10), (bx + wd * 0.25, CHAO_Y - 10), (bx, CHAO_Y - 10 - alt * 0.3)])
        e.m(lin3, "#fff0a8", 1.0)
    for _ in range(int(14 * k_fogo)):                                             # fagulhas
        e.p(cx + g.normal(0, 10), CHAO_Y - 30 - g.random() * 30, "#ffc060", 0.8)
    # Console de carvalho sobre mísulas.
    cons = rect(x0 - 6, 130, x1, 137)
    c.r(cons, clip(0.55 + 0.3 * (Y == 130) + 0.12 * (Y == 131) - 0.3 * (Y == 136) + 0.1 * (ruido(811, 12, 1) - 0.5)), CARVALHO)
    c.m(rect(x0 - 6, 137, x1, 138), "#000000", 0.6)
    for xm in (x0 + 2, x1 - 12):
        mis = poly([(xm, 137), (xm + 10, 137), (xm + 8, 146), (xm + 2, 146)])
        c.r(mis, clip(0.5 + 0.2 * (X < xm + 3) - 0.04 * (Y - 137)), CARVALHO)
        c.m(mis & (np.abs(Y - 141) < 0.6), "#22160c", 0.6)
    # Castiçais de latão com velas.
    for (vx, vy) in CASTICAIS:
        c.r(elip(vx, 129, 4, 1.4), 0.55, LATAO)
        tubo(c, [(vx, 128), (vx, 122)], 1.0, LATAO)
        esfera(c, vx, 125, 1.6, LATAO)
        c.r(elip(vx, 121.5, 2.6, 0.9), 0.6, LATAO)
        c.r(rect(vx - 1, 113, vx + 1.6, 121), clip(0.62 + 0.3 * (X < vx) - 0.3 * (X > vx + 0.6)), CERA)
        c.p(vx + 1, 117, "#ece4c8")
        c.p(vx, 112, "#1a1008")
        if P != "manha":
            e.m(elip(vx + 0.3, vy - 13.5, 0.9, 1.9), "#ff9a3a")
            e.m(elip(vx + 0.3, vy - 13.0, 0.5, 1.1), "#ffe27a")
            e.p(vx + 0.3, vy - 12.6, "#ffffff")
    # Passarinho entalhado e o vaso de flores secas.
    bx, by = 560, 125
    c.r(elip(bx, by, 5, 3.4), clip(0.5 + 0.3 * (Y < by - 1) - 0.2 * (X > bx + 2)), FREIXO)
    c.r(elip(bx - 4, by - 3, 2.4, 2.2), clip(0.6 + 0.2 * (Y < by - 4)), FREIXO)
    c.r(poly([(bx + 3, by - 1), (bx + 9, by - 4), (bx + 5, by + 1)]), 0.5, FREIXO)
    c.p(bx - 7, by - 3, "#86641c")
    c.p(bx - 5, by - 4, "#0a0604")
    c.r(rect(bx - 4, by + 3, bx + 4, 130), 0.4, FREIXO)
    vx_ = 596
    c.r(poly([(vx_ - 4, 130), (vx_ + 4, 130), (vx_ + 5, 123), (vx_ + 2, 119), (vx_ - 2, 119), (vx_ - 5, 123)]),
        clip(0.5 + 0.3 * (X < vx_ - 1) - 0.25 * (X > vx_ + 2)), AZUL)
    g = np.random.default_rng(812)
    for _ in range(9):
        a = -math.pi / 2 + g.normal(0, 0.45)
        L = 10 + g.random() * 8
        ex, ey = vx_ + math.cos(a) * L, 119 + math.sin(a) * L
        c.m(traco([(vx_, 119), (ex, ey)]), "#6a5420")
        c.m(elip(ex, ey, 1.5, 1.2), ("#c89e36", "#a43a2a", "#e8dec4")[_ % 3])
    # Lareira de laje na frente.
    laje = poly([(x0 - 4, CHAO_Y), (x1, CHAO_Y), (x1, CHAO_Y + 14), (x0 - 14, CHAO_Y + 14)])
    ul = np.floor((X - x0 + (Y - CHAO_Y)) / 20)
    c.r(laje, clip(0.5 + 0.15 * hash2(ul, 1, 813) + 0.25 * (Y < CHAO_Y + 2) - 0.02 * (Y - CHAO_Y) + 0.06 * (nf - 0.5)), PEDRA)
    c.m(laje & (((X - x0 + (Y - CHAO_Y)) % 20) < 1), "#1a1816", 0.7)
    c.m(rect(x0 - 14, CHAO_Y + 14, x1, CHAO_Y + 15), "#000000", 0.6)
    # Grade de proteção de latão em meia-lua (fica em camada própria, na frente do fogo).
    gx0, gx1, gy = 540, 614, CHAO_Y + 9
    gr = (gx1 - gx0) / 2
    gcx = (gx0 + gx1) / 2
    top = gy - 28
    tela = rect(gx0, top, gx1, gy) & ~(elip(gcx, top, gr, 6) & (Y < top))
    rede = tela & ((((X - gx0) % 3) < 0.8) | (((Y - top) % 3) < 0.8))
    grade.m(rede, "#8a6a2a", 0.55)
    grade.m(tela & ~rede, "#1a1008", 0.12)
    for xv in np.linspace(gx0, gx1, 7):
        tubo(grade, [(xv, gy), (xv, top)], 0.6, LATAO)
    tubo(grade, [(gx0 - 1, top), (gx1 + 1, top)], 1.2, LATAO)
    tubo(grade, [(gx0 - 1, gy), (gx1 + 1, gy)], 0.9, LATAO)
    for xv in (gx0, gx1):
        esfera(grade, xv, top - 1.5, 2, LATAO)
        tubo(grade, [(xv - 3, gy + 1), (xv + 3, gy + 1)], 0.8, FERRO)
    c.contornar("#060404", 0.4)
    return c, e, grade


def escadinha() -> Camada:
    """Escadinha de treino de três degraus com patamar (altura de criança), vista de frente e subindo para a parede:
    espelhos pintados de vermelho, amarelo e azul com a tinta gasta e um losango claro no meio, pisos de freixo com
    bocel claro e tira de couro antiderrapante, a face lateral de carvalho em dente de serra com cavilhas, o patamar
    de tábuas e os corrimãos baixos dos dois lados, em postes torneados com pomos de latão."""
    c = Camada()
    veio = ruido(821, 12, 1)
    nf = ruido(822, 2)
    fx, fy = FUGA
    base, xL, xR = 252, 452, 510
    alt, dep, dep_p = 10, 3, 9
    yfs = [base - dep * k for k in range(3)] + [base - 2 * dep - dep_p]      # chão de cada espelho e o fundo

    def esc_(y):
        return (y - fy) / (base - fy)

    def xl(y):
        return fx + (xL - fx) * esc_(y)

    def xr(y):
        return fx + (xR - fx) * esc_(y)

    def topo(k, y):
        """Altura na tela do piso do degrau k (0..2) visto na linha de chão y."""
        return y - (k + 1) * alt * esc_(y)

    cores = (VERMELHO, AMARELO, AZUL)
    # Face lateral esquerda em dente de serra (a escada fica à direita do ponto de fuga, então ela aparece).
    pts = [(xl(yfs[0]), yfs[0])]
    for k in range(3):
        y_a, y_b = yfs[k], yfs[k + 1]
        pts += [(xl(y_a), topo(k, y_a)), (xl(y_b), topo(k, y_b))]
    pts += [(xl(yfs[3]), yfs[3])]
    lado = poly(pts)
    c.r(lado, clip(0.36 + 0.12 * (veio - 0.5) + 0.05 * (nf - 0.5)), CARVALHO)
    c.m(lado & ~np.roll(lado, 1, 0), "#cca068", 0.55)
    # Corrimão do lado direito (atrás dos degraus na tela só os pés).
    def corrimao(borda, dxp, k_esc):
        topos = []
        for k in range(3):
            y_f = yfs[k] - (dep if k < 2 else dep_p) * 0.5
            yp = topo(k, y_f)
            px_ = borda(y_f) + dxp
            sk = esc_(y_f)
            tubo(c, [(px_, yp), (px_, yp - 20 * sk)], 1.05 * k_esc, FREIXO)
            c.r(rect(px_ - 1.8, yp - 8 * sk, px_ + 1.8, yp - 6.5 * sk), clip(0.72 - 0.3 * (X > px_ + 0.5)), FREIXO)
            topos.append((px_, yp - 20 * sk))
        tubo(c, topos, 1.25 * k_esc, FREIXO)
        esfera(c, topos[0][0], topos[0][1], 1.9 * k_esc, LATAO)
        esfera(c, topos[-1][0], topos[-1][1], 1.6 * k_esc, LATAO)

    corrimao(xr, -2, 0.9)
    # Pisos e espelhos, do fundo para a frente.
    for k in (2, 1, 0):
        y_f = yfs[k]
        y_b = yfs[k + 1]
        y_top, y_bot = topo(k, y_f), topo(k - 1, y_f) if k > 0 else y_f
        piso = poly([(xl(y_f), y_top), (xr(y_f), y_top), (xr(y_b), topo(k, y_b)), (xl(y_b), topo(k, y_b))])
        gasto = np.exp(-((X - (xL + xR) / 2) / 9) ** 2) * 0.12
        c.r(piso, clip(0.62 + 0.1 * (veio - 0.5) + gasto - 0.05 * (Y < y_top - 2)), FREIXO)
        if k == 2:
            c.m(piso & (((X - fx) / np.maximum(Y - fy, 1) * 34 % 1) < 0.14), "#70522c", 0.5)   # tábuas do patamar
        else:
            c.m(piso & (np.abs(Y - (y_top - 1.5)) < 0.6), "#4e2412", 0.75)                 # tira de couro
        esp = rect(xl(y_f), y_top, xr(y_f), y_bot)
        sx = (X - xl(y_f)) / max(xr(y_f) - xl(y_f), 1)
        c.r(esp, clip(0.5 + 0.08 * (nf - 0.5) - 0.2 * (Y > y_bot - 2) + 0.12 * (sx < 0.08) + 0.06 * (veio - 0.5)), cores[k])
        c.m(esp & (fbm(823 + k, 4) > 0.64), "#986e42", 0.6)                                   # tinta gasta
        ccx, ccy = (xl(y_f) + xr(y_f)) / 2, (y_top + y_bot) / 2 + 0.5
        c.m(poly([(ccx, ccy - 3), (ccx + 3.5, ccy), (ccx, ccy + 3), (ccx - 3.5, ccy)]) & esp, "#e8dec4", 0.65)
        c.m(rect(xl(y_f), y_top, xr(y_f), y_top + 1), "#ecd09a", 0.9)                           # bocel
        c.m(rect(xl(y_f), y_top + 1, xr(y_f), y_top + 2), "#22160c", 0.45)
        rebite(c, xl(y_f) - 1, y_top + 4, FERRO)
    corrimao(xl, 2, 1.0)
    c.contornar("#0a0604", 0.5)
    return c


def barras() -> tuple[Camada, Camada]:
    """Barras paralelas baixas (altura de criança) sobre a passarela de tábuas com pezinhos pintados alternados, a
    faixa gasta no meio; postes de freixo com anel de latão e pino de altura, sapatas de ferro, empunhaduras de couro
    e pomos. Devolve (passarela e barra de trás, barra da frente)."""
    tras, frente = Camada(), Camada()
    veio = ruido(831, 14, 1)
    nf = ruido(832, 2)
    yb, yf = 242, 270
    fx, fy = FUGA
    kb = (yb - fy) / (yf - fy)
    xl_f, xr_f = 254, 376
    xl_b, xr_b = fx + (xl_f - fx) * kb, fx + (xr_f - fx) * kb
    t = (Y + 0.5 - yb) / (yf - yb)
    xl, xr = xl_b + (xl_f - xl_b) * t, xr_b + (xr_f - xr_b) * t
    est = (Y >= yb) & (Y < yf) & (X >= xl) & (X < xr)
    dy = np.maximum(Y + 0.5 - fy, 1)
    u = (X + 0.5 - fx) / dy * 16.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 16.0
    s = (X + 0.5 - xl) / np.maximum(xr - xl, 1)
    gasto = 0.16 * np.exp(-((t - 0.5) / 0.26) ** 2) * (np.abs(s - 0.5) < 0.46)
    tras.r(est, clip(0.5 + 0.16 * (hash2(tab, 3, 833) - 0.5) + 0.12 * (veio - 0.5) + gasto + 0.05 * (nf - 0.5)), FREIXO)
    tras.m(est & (fr < 0.9 / larg_px), "#3a2816", 0.6)
    # Pezinhos pintados (cinco dedinhos), alternados, andando para a direita.
    for k in range(9):
        ss = 0.08 + k * 0.105
        tt = 0.33 if k % 2 == 0 else 0.67
        py_ = yb + tt * (yf - yb)
        px_ = (xl_b + (xl_f - xl_b) * tt) + ss * ((xr_b + (xr_f - xr_b) * tt) - (xl_b + (xl_f - xl_b) * tt))
        e_ = 0.75 + 0.3 * tt
        cr = ("#7a2a18", "#2a4868", "#846018")[k % 3]
        sola = elip(px_ + 0.6 * e_, py_, 2.2 * e_, 1.1 * e_) | elip(px_ - 1.8 * e_, py_ + 0.1, 1.2 * e_, 0.9 * e_)
        tras.m(sola & est, cr, 0.75)
        for d in range(5):
            tras.p(px_ + 3.4 * e_, py_ - 1.2 * e_ + d * 0.6 * e_, cr, 0.7)
    tras.m(est & (np.abs(Y - (yb + 0.5 * (yf - yb))) < 0.5) & ((X.astype(int) % 6) < 3), "#7a2a18", 0.3)
    fe = rect(xl_f - 1, yf, xr_f + 1, yf + 4)
    tras.r(fe, clip(0.38 + 0.32 * (Y == yf) - 0.05 * (Y - yf) + 0.1 * (veio - 0.5)), CARVALHO)
    tras.m(rect(xl_f, yf + 4, xr_f, yf + 5), "#000000", 0.6)
    tras.m(est & (X < xl + 1), "#ecd09a", 0.45)
    tras.m(est & (Y == yb), "#3a2816", 0.6)
    # Barra de trás.
    hb = 15
    for xp in (xl_b + 6, (xl_b + xr_b) / 2, xr_b - 6):
        tubo(tras, [(xp, yb + 1), (xp, yb - hb)], 1.2, FREIXO)
        tras.r(rect(xp - 2, yb - 6, xp + 2, yb - 4), clip(0.62 - 0.4 * (X > xp + 0.5)), LATAO)
        tras.r(rect(xp - 2.5, yb - 1, xp + 3, yb + 1.5), 0.45, FERRO)
    tubo(tras, [(xl_b + 3, yb - hb), (xr_b - 3, yb - hb)], 1.3, FREIXO)
    esfera(tras, xl_b + 3, yb - hb, 1.6, LATAO)
    esfera(tras, xr_b - 3, yb - hb, 1.6, LATAO)
    tras.contornar("#0a0604", 0.5)
    # Barra da frente.
    hf = 19
    for xp in (xl_f + 6, (xl_f + xr_f) / 2, xr_f - 6):
        tubo(frente, [(xp, yf + 1), (xp, yf - hf)], 1.6, FREIXO)
        frente.r(rect(xp - 2.5, yf - 8, xp + 2.5, yf - 5), clip(0.62 + 0.25 * (Y == yf - 8) - 0.4 * (X > xp + 1)), LATAO)
        frente.p(xp, yf - 12, "#22160c")
        frente.r(rect(xp - 3.5, yf - 1, xp + 4.5, yf + 2.5), clip(0.45 + 0.25 * (Y == yf - 1)), FERRO)
        rebite(frente, xp - 3, yf, FERRO)
        rebite(frente, xp + 3, yf, FERRO)
    m_ = tubo(frente, [(xl_f + 2, yf - hf), (xr_f - 2, yf - hf)], 1.7, FREIXO)
    for (ea, eb) in ((xl_f + 22, xl_f + 44), (xr_f - 44, xr_f - 22)):
        emp = m_ & (X > ea) & (X < eb)
        frente.r(emp, clip(0.45 + 0.3 * (Y < yf - hf - 0.5) - 0.2 * (Y > yf - hf + 1)), COURO)
        frente.m(emp & (((X + Y * 1.5) % 3) < 1), "#1e0c06", 0.6)
    esfera(frente, xl_f + 1, yf - hf, 2.1, LATAO)
    esfera(frente, xr_f - 1, yf - hf, 2.1, LATAO)
    frente.contornar("#0a0604", 0.55)
    return tras, frente


def roda(c: Camada, cx, cy, r, raios: int = 8, aro=CARVALHO, ry=None, fase=0.0, cubo=LATAO) -> None:
    """Roda de madeira: aro com a calota de ferro, raios torneados e o cubo de latão (ry < r achata em perspectiva)."""
    ry = r if ry is None else ry
    d = np.hypot((X + 0.5 - cx) / r, (Y + 0.5 - cy) / ry)
    pneu = (d <= 1) & (d > 1 - 1.4 / r)
    aro_m = (d <= 1 - 1.4 / r) & (d > 1 - 3.0 / r)
    c.r(pneu, clip(0.35 + 0.3 * ((Y - cy) < -ry * 0.5) - 0.15 * ((X - cx) > r * 0.5)), FERRO)
    c.r(aro_m, clip(0.5 + 0.25 * ((Y - cy) < 0) - 0.2 * ((X - cx) > 0)), aro)
    for k in range(raios):
        a = fase + k * 2 * math.pi / raios
        tubo(c, [(cx, cy), (cx + math.cos(a) * r * 0.82, cy + math.sin(a) * ry * 0.82)], max(0.45, r * 0.045), aro)
    esfera(c, cx, cy, max(1.2, r * 0.16), cubo, ry=max(1.2, ry * 0.16))


def andador() -> Camada:
    """Andador infantil de freixo: duas armações laterais em trapézio com travessas, a barra de empurrar com
    empunhadura de couro, a travessa baixa da frente, o assento de lona de segurança e as quatro rodinhas de raios."""
    c = Camada()
    yb = 330
    xa, xb = 292, 334                 # pés da armação da frente (perto da câmera)
    dx, dy = 9, -7                    # deslocamento da armação de trás
    for (ox, oy, k) in ((dx, dy, 0.8), (0, 0, 1.0)):
        if ox == 0:
            # Assento de lona entre as duas armações (desenhado antes da armação da frente).
            sl = poly([(xa + 8, yb - 22), (xb - 6, yb - 22), (xb - 6 + dx, yb - 22 + dy), (xa + 8 + dx, yb - 22 + dy)])
            c.r(sl, clip(0.5 + 0.12 * np.sin((X - xa) * 0.9)), LONA_C)
            c.m(sl & (((X - xa) % 6) < 1), "#544c3c", 0.4)
            tubo(c, [(xa + 6 + dx, yb - 40 + dy), (xb - 4 + dx, yb - 40 + dy)], 1.1, FREIXO)            # barra de empurrar
        pts_e = [(xa + ox, yb + oy - 2), (xa + 6 + ox, yb - 40 + oy)]
        pts_d = [(xb + ox, yb + oy - 2), (xb - 4 + ox, yb - 40 + oy)]
        tubo(c, pts_e, 1.3 * k, FREIXO)
        tubo(c, pts_d, 1.3 * k, FREIXO)
        tubo(c, [(xa + 3 + ox, yb - 20 + oy), (xb - 2 + ox, yb - 20 + oy)], 1.0 * k, FREIXO)
        tubo(c, [(xa + 5 + ox, yb - 38 + oy), (xb - 3 + ox, yb - 38 + oy)], 1.2 * k, FREIXO)
        emp = tubo(c, [(xa + 10 + ox, yb - 38 + oy), (xb - 8 + ox, yb - 38 + oy)], 1.5 * k, COURO)
        c.m(emp & (((X + Y * 1.4) % 3) < 1), "#1e0c06", 0.5)
        for (px_, py_) in ((xa + 6 + ox, yb - 40 + oy), (xb - 4 + ox, yb - 40 + oy)):
            esfera(c, px_, py_, 1.6, VERMELHO)
        for (px_, py_) in ((xa + 3 + ox, yb - 20 + oy), (xb - 2 + ox, yb - 20 + oy)):
            rebite(c, px_, py_, LATAO)
        for wx in (xa + ox, xb + ox):
            roda(c, wx, yb + oy, 3.6 * k, raios=6, aro=AMARELO if ox == 0 else CARVALHO)
        if ox != 0:
            tubo(c, [(xa + dx * 0.0 + 1, yb - 6), (xa + dx + 1, yb - 6 + dy)], 0.9, FREIXO)
            tubo(c, [(xb, yb - 6), (xb + dx, yb - 6 + dy)], 0.9, FREIXO)
    c.contornar("#0a0604", 0.5)
    return c


LONA_C = rampa(["#3a3428", "#544c3c", "#706652", "#8c806a", "#a89a80", "#c2b496", "#d8ccae"])


def bola() -> Camada:
    """Bola grande de pano em gomos coloridos com costura aparente."""
    c = Camada()
    cx, cy, r = 392, 304, 9
    m = esfera(c, cx, cy, r, CREME)
    nx = (X + 0.5 - cx) / r
    ny = (Y + 0.5 - cy) / r
    lon = np.arctan2(nx, np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1))) + 0.4
    gomo = np.floor((lon + math.pi) / (math.pi / 3)).astype(int) % 3
    luz = np.clip(-0.5 * nx - 0.6 * ny + 0.62 * np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1)), 0, 1)
    for k, cr in enumerate((VERMELHO, AMARELO, AZUL)):
        c.r(m & (gomo == k), clip(0.1 + 0.85 * luz ** 1.1), cr)
    cost = m & (np.abs(((lon + math.pi) % (math.pi / 3))) < 0.08)
    c.m(cost, "#e8dec4", 0.6)
    c.contornar("#0a0604", 0.5)
    return c


def tapete() -> Camada:
    """Tapete de brincar de lã em perspectiva (o desenho é feito no plano do chão): barra externa vermelha com
    dentes de serra, filete creme, barra ocre com losangos, e o campo de quadrados azuis e sálvia alternados com um
    losango no meio de cada um e bolinhas nos cruzamentos; o trançado da lã, a franja nas pontas e o gasto do meio."""
    c = Camada()
    fx, fy = FUGA
    dy = np.maximum(Y + 0.5 - fy, 1)
    a = (X + 0.5 - fx) / dy
    d = 1000.0 / dy
    a0, a1 = TAPETE_A
    d0, d1 = TAPETE_D
    m = (a >= a0) & (a < a1) & (d >= d0) & (d < d1) & (Y >= CHAO_Y)
    u = (a - a0) / (a1 - a0) * 12.0                     # unidades do tapete: 12 de largura
    v = (d1 - d) / (d1 - d0) * 6.6                      # 6.6 de fundo (v cresce para a frente)
    bu = np.minimum(u, 12 - u)
    bv = np.minimum(v, 6.6 - v)
    borda = np.minimum(bu, bv)
    trama = ruido(841, 1.2) * 0.5 + 0.5 * ((((X + Y) % 2) == 0) * 0.5)
    gasto = np.exp(-((u - 6.5) / 3) ** 2 - ((v - 3.6) / 1.8) ** 2) * 0.12
    nf = fbm(842, 6)
    base_t = 0.08 * (trama - 0.5) + 0.06 * (nf - 0.5) + gasto
    # Barra externa (0..0.7) com dentes de serra creme.
    ext = m & (borda < 0.7)
    c.r(ext, clip(0.48 + base_t), VERMELHO)
    pos = np.where(bu < bv, v, u)
    dente = ext & (borda > 0.12) & (borda < 0.58) & (np.abs((pos * 3) % 1 - 0.5) < (borda - 0.12) * 1.1)
    c.r(dente, clip(0.62 + base_t), CREME)
    c.m(m & (np.abs(borda - 0.7) < 0.04), "#2a1c0c", 0.8)
    # Barra ocre (0.74..1.4) com losangos azuis.
    oc = m & (borda >= 0.74) & (borda < 1.4)
    c.r(oc, clip(0.5 + base_t), AMARELO)
    los = oc & ((np.abs((pos * 1.5) % 1 - 0.5) + np.abs(borda - 1.07) * 1.4) < 0.36)
    c.r(los, clip(0.45 + base_t), AZUL)
    c.m(los & ((np.abs((pos * 1.5) % 1 - 0.5) + np.abs(borda - 1.07) * 1.4) < 0.1), "#e8dec4", 0.9)
    c.m(m & (np.abs(borda - 1.42) < 0.04), "#2a1c0c", 0.8)
    # Campo: quadrados alternados e losangos.
    campo = m & (borda >= 1.46)
    qi, qj = np.floor((u - 1.46) / 1.513), np.floor((v - 1.46) / 1.23)
    fu, fv = ((u - 1.46) / 1.513) % 1, ((v - 1.46) / 1.23) % 1
    par = ((qi + qj) % 2) == 0
    c.r(campo & par, clip(0.5 + base_t), AZUL)
    c.r(campo & ~par, clip(0.5 + base_t), SALVIA_P)
    dl = np.abs(fu - 0.5) + np.abs(fv - 0.5)
    c.r(campo & (dl < 0.32), clip(0.58 + base_t), CREME)
    c.r(campo & (dl < 0.18) & par, clip(0.5 + base_t), VERMELHO)
    c.r(campo & (dl < 0.18) & ~par, clip(0.5 + base_t), AMARELO)
    cruz = campo & (np.minimum(fu, 1 - fu) * 1.513 < 0.09) & (np.minimum(fv, 1 - fv) * 1.23 < 0.09)
    c.m(cruz, "#e8dec4", 0.8)
    c.m(campo & ((np.minimum(fu, 1 - fu) * 1.513 < 0.025) | (np.minimum(fv, 1 - fv) * 1.23 < 0.025)), "#1a140c", 0.45)
    c.m(m & (trama > 0.82), "#000000", 0.12)
    # Franja nas pontas da frente e de trás.
    for (dd, comp) in ((d0, 4), (d1, 1)):
        yy = fy + 1000.0 / dd
        xa_, xb_ = fx + a0 * (yy - fy), fx + a1 * (yy - fy)
        for xf in np.arange(xa_ + 1, xb_ - 1, 1.6):
            c.m(traco([(xf, yy), (xf + 0.3, yy + comp)]), "#d2c6aa", 0.85)
    c.m(m & ~np.roll(m, -1, 0), "#0a0604", 0.5)
    # Lã tingida com planta: puxa um pouco para o cinza quente e escurece, sem perder o desenho.
    lum = c.c[:, :, :3].mean(2, keepdims=True)
    c.c[:, :, :3] = (c.c[:, :, :3] * 0.72 + lum * hexa("#c8b49a") * 0.28) * 0.86
    return c


def blocos() -> Camada:
    """Blocos de madeira pintados (só figuras geométricas nas faces: círculo, triângulo, quadrado, losango): uma
    torre de quatro, um arco de ponte com dois pilares e blocos soltos no tapete; um pião deitado."""
    c = Camada()
    cores = (VERMELHO, AMARELO, AZUL, SALVIA_P, CREME)
    figs = ("circ", "tri", "quad", "los")

    def cubo(x, y, s, k, fig_k, gira=0.0):
        """Cubo de lado s com a base da frente em (x, y): face da frente, topo (para trás e à direita) e lado."""
        cr = cores[k % len(cores)]
        p = s * 0.45
        frente = poly([(x, y), (x + s, y), (x + s, y - s), (x, y - s)])
        topo = poly([(x, y - s), (x + s, y - s), (x + s + p * 0.6, y - s - p * 0.7), (x + p * 0.6, y - s - p * 0.7)])
        lado = poly([(x + s, y), (x + s + p * 0.6, y - p * 0.7), (x + s + p * 0.6, y - s - p * 0.7), (x + s, y - s)])
        c.r(lado, clip(0.32 + 0.04 * (ruido(851, 1) - 0.5)), cr)
        c.r(topo, clip(0.72), cr)
        c.r(frente, clip(0.52 + 0.06 * (Y < y - s + 2)), cr)
        c.m(frente & (np.abs(X - x) < 0.6), "#ffffff", 0.18)
        # Figura pintada na face da frente.
        fcx, fcy = x + s / 2, y - s / 2
        fig = figs[fig_k % 4]
        cf = "#e8dec4" if cr is not CREME else "#842a20"
        if fig == "circ":
            c.m(elip(fcx, fcy, s * 0.26, s * 0.26), cf, 0.9)
        elif fig == "tri":
            c.m(poly([(fcx - s * 0.28, fcy + s * 0.22), (fcx + s * 0.28, fcy + s * 0.22), (fcx, fcy - s * 0.28)]), cf, 0.9)
        elif fig == "quad":
            c.m(rect(fcx - s * 0.22, fcy - s * 0.22, fcx + s * 0.22, fcy + s * 0.22), cf, 0.9)
        else:
            c.m(poly([(fcx, fcy - s * 0.3), (fcx + s * 0.3, fcy), (fcx, fcy + s * 0.3), (fcx - s * 0.3, fcy)]), cf, 0.9)
        c.m(frente & ~np.roll(frente, 1, 0), "#ffffff", 0.2)

    # Torre de quatro (um pouco torta).
    tx, ty = 538, 290
    for k, dxk in enumerate((0, 1, -0.5, 1.5)):
        cubo(tx + dxk, ty - k * 9, 9, k, k + 1)
    # Ponte: dois pilares e a viga em cima.
    bx, by = 408, 330
    cubo(bx, by, 7, 2, 0)
    cubo(bx + 18, by, 7, 0, 2)
    c.r(poly([(bx, by - 14), (bx + 28, by - 14), (bx + 30, by - 16), (bx + 2, by - 16)]), 0.72, AMARELO)
    c.r(rect(bx, by - 14, bx + 28, by - 11), 0.5, AMARELO)
    c.m(elip(bx + 14, by - 11, 3, 1.5), "#1a1008", 0.5)
    # Soltos.
    cubo(446, 336, 8, 4, 1)
    cubo(530, 298, 7, 1, 2)
    cubo(362, 280, 6, 2, 3)
    # Pião deitado.
    tubo(c, [(510, 316), (520, 312)], 3, rampa(["#140c06", "#3e1612", "#782c20", "#ae5a40", "#dc9a78"]), r1=0.6)
    c.r(elip(510, 316, 1.6, 3), 0.7, AMARELO)
    c.contornar("#0a0604", 0.5)
    return c


def cavalinho() -> Camada:
    """Cavalinho de balanço tordilho: dois arcos de balanço de carvalho com as travessas, quatro pernas abertas,
    corpo roliço pintado de cinza com manchas claras, pescoço e cabeça entalhados, orelhas, olho, narina, a crina e
    o rabo de lã de verdade, a sela de couro vermelho com rebites e estribo, a manta listrada, a rédea e o pino de
    segurar atravessando a cabeça."""
    c = Camada()
    cx, yb = 474, 302
    e_ = 1.0
    veio = ruido(861, 12, 1)
    # Arcos de balanço (de trás e da frente).
    for (ox, oy, tom) in ((6, -5, 0.35), (0, 0, 0.55)):
        pts = [(cx - 40 + ox + 80 * s, yb + oy - 12 * (2 * s - 1) ** 2 + 1) for s in np.linspace(0, 1, 24)]
        m_ = tubo(c, pts, 2.2, CARVALHO, base=tom - 0.5)
        c.m(m_ & (veio > 0.75), "#22160c", 0.4)
        for s_ in (0.0, 1.0):
            esfera(c, pts[0 if s_ == 0 else -1][0], pts[0 if s_ == 0 else -1][1] - 0.5, 2.3, CARVALHO)
    for xt in (cx - 22, cx + 22):
        tubo(c, [(xt, yb - 2 - 12 * ((xt - cx) / 40) ** 2 * 4 + 0), (xt + 6, yb - 7 - 12 * ((xt - cx) / 40) ** 2 * 4)], 1.2, CARVALHO)
    # Pernas (de trás primeiro, mais escuras).
    pernas = [((cx - 12, yb - 26), (cx - 20, yb - 6), 0.3), ((cx + 14, yb - 26), (cx + 22, yb - 6), 0.3),
              ((cx - 14, yb - 24), (cx - 24, yb - 3), 0.55), ((cx + 12, yb - 24), (cx + 18, yb - 3), 0.55)]
    for (a, b, t) in pernas:
        tubo(c, [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1), b], 2.2, TORDILHO, r1=1.6, base=t - 0.5)
        c.r(elip(b[0], b[1], 2.2, 1.4), 0.25, MADEIRA)                                # casco
    # Corpo.
    corpo = elip(cx, yb - 30, 20 * e_, 8.5)
    nx = (X - cx) / 20
    ny = (Y - (yb - 30)) / 8.5
    tc = 0.5 - 0.35 * ny - 0.12 * nx - 0.15 * (nx ** 2 + ny ** 2) ** 2
    c.r(corpo, clip(tc), TORDILHO)
    mancha = corpo & (ruido(862, 2.5) > 0.6) & (ny < 0.5)
    c.r(mancha, clip(tc + 0.25), TORDILHO)
    c.m(corpo & (ruido(863, 1.1) > 0.86), "#46464a", 0.5)
    # Pescoço (largo no peito, afinando na nuca) e cabeça entalhada, pendendo um pouco para a frente.
    pesc = poly([(cx - 8, yb - 39), (cx - 20, yb - 56), (cx - 26, yb - 60), (cx - 32, yb - 52), (cx - 27, yb - 42),
                 (cx - 21, yb - 30), (cx - 14, yb - 27)])
    dn = np.abs((X - (cx - 8)) * 0.83 + (Y - (yb - 39)) * -0.55)                 # distância da linha do dorso
    c.r(pesc, clip(0.68 - 0.04 * dn + 0.1 * (ruido(862, 2.5) > 0.6) + 0.05 * (ruido(866, 1.2) - 0.5)), TORDILHO)
    cab = poly([(cx - 23, yb - 59), (cx - 29, yb - 62), (cx - 36, yb - 56), (cx - 41, yb - 49), (cx - 42, yb - 45),
                (cx - 38, yb - 42), (cx - 32, yb - 45), (cx - 26, yb - 50)])
    tcab = 0.7 + 0.15 * (Y < yb - 56) - 0.02 * np.clip(Y - (yb - 52), 0, 20) + 0.05 * (ruido(864, 2) - 0.5)
    c.r(cab, clip(tcab), TORDILHO)
    c.r(elip(cx - 29, yb - 50, 3.4, 3) & cab, clip(0.55 + 0.25 * (Y < yb - 51)), TORDILHO)          # bochecha
    c.m(traco([(cx - 33, yb - 46), (cx - 30, yb - 47), (cx - 27, yb - 51)]) & cab, "#64625e", 0.7)    # ganacha
    c.r(elip(cx - 40, yb - 45.5, 2.6, 2.6) & cab, 0.32, TORDILHO)                                    # focinho escuro
    c.p(cx - 40, yb - 47, "#140c06")
    c.m(traco([(cx - 41, yb - 43.5), (cx - 37, yb - 43)]), "#2a2a2c", 0.8)
    c.m(elip(cx - 32, yb - 55.5, 1.4, 1.1), "#0a0604")
    c.p(cx - 32.5, yb - 56, "#eeeadc")
    c.m(traco([(cx - 34, yb - 57), (cx - 30, yb - 57.5)]), "#46464a", 0.7)                         # pálpebra
    for (ox, t) in ((3, 0.38), (0, 0.66)):                                                          # orelhas
        orelha = poly([(cx - 27 + ox, yb - 60), (cx - 26 + ox, yb - 67), (cx - 23 + ox, yb - 60)])
        c.r(orelha, clip(t + 0.15 * (X < cx - 25.5 + ox)), TORDILHO)
        c.m(orelha & (X > cx - 26 + ox) & (Y > yb - 64), "#46464a", 0.5)
    # Crina e rabo de lã.
    g = np.random.default_rng(865)
    LA = rampa(["#140c06", "#2a1a0e", "#46301a", "#62462a", "#806040"])
    for k in range(14):
        sx = cx - 25 + k * 1.15
        sy = yb - 60 + k * 1.55
        tubo(c, [(sx, sy), (sx + 3 + g.random() * 2, sy + 4 + g.random() * 3), (sx + 2 + g.random() * 3, sy + 8)], 0.8, LA)
    for k in range(5):
        tubo(c, [(cx - 27 + k, yb - 61), (cx - 33 + k * 1.2, yb - 56)], 0.7, LA)                   # topete
    for k in range(9):
        tubo(c, [(cx + 19, yb - 34 + k * 0.4), (cx + 26 + k * 0.6, yb - 30 + k), (cx + 25 + k * 0.9, yb - 14 + k * 1.2)], 0.9, LA)
    # Manta listrada e sela.
    manta = poly([(cx - 8, yb - 39), (cx + 9, yb - 39), (cx + 11, yb - 28), (cx - 10, yb - 28)])
    c.r(manta, clip(0.5 + 0.2 * (Y < yb - 36)), AZUL)
    c.m(manta & (np.abs(Y - (yb - 30)) < 0.8), "#c89e36", 0.9)
    c.m(manta & (np.abs(Y - (yb - 32)) < 0.5), "#e8dec4", 0.7)
    sela = poly([(cx - 8, yb - 40), (cx - 10, yb - 44), (cx - 6, yb - 41), (cx + 5, yb - 41), (cx + 9, yb - 45), (cx + 8, yb - 39),
                 (cx + 4, yb - 36), (cx - 5, yb - 36)])
    c.r(sela, clip(0.52 + 0.3 * (Y < yb - 40) - 0.2 * (X > cx + 5)), VERMELHO)
    for xr in (cx - 5, cx, cx + 4):
        c.p(xr, yb - 38, "#e6c066")
    c.m(traco([(cx, yb - 36), (cx + 1, yb - 26)]), "#2a1008")
    c.m(elip(cx + 1, yb - 25, 2, 1.4) & ~elip(cx + 1, yb - 25, 1, 0.5), "#a07226")      # estribo
    # Cabeçada, rédea e o pino de segurar.
    c.m(traco([(cx - 38, yb - 49), (cx - 36, yb - 43)]), "#6a221a")                               # focinheira
    c.m(traco([(cx - 27, yb - 59), (cx - 37, yb - 47)]), "#6a221a")                               # face
    c.p(cx - 36, yb - 46, "#e6c066")
    c.m(traco([(cx - 36, yb - 45), (cx - 30, yb - 40), (cx - 20, yb - 36), (cx - 10, yb - 40)]), "#4e2412")
    tubo(c, [(cx - 34, yb - 55), (cx - 22, yb - 56)], 1.0, CARVALHO)
    esfera(c, cx - 34, yb - 55, 1.7, CARVALHO)
    esfera(c, cx - 22, yb - 56, 1.5, CARVALHO, luz=(-0.5, -0.6))
    c.contornar("#0a0604", 0.55)
    return c


def cadeira_rodas() -> Camada:
    """Cadeira de rodas pequena de madeira e vime, de perfil a três-quartos (frente para a esquerda): as duas rodas
    grandes de raios com aro de empurrar, a rodinha da frente, o assento e o encosto de vime trançado com a moldura
    de carvalho, os braços, a tábua dos pés, as manoplas de empurrar e uma mantinha xadrez dobrada no assento."""
    c = Camada()
    yb = 338
    # Roda grande de trás (a do lado de lá) e a armação.
    roda(c, 620, yb - 22, 18, raios=10, ry=19, fase=0.2)
    tubo(c, [(572, yb - 2), (580, yb - 26)], 1.2, CARVALHO)                                # perna dianteira (lado de lá)
    # Assento de vime (paralelogramo visto de cima).
    sa = poly([(566, yb - 30), (604, yb - 30), (614, yb - 38), (578, yb - 38)])
    trama = ((((X + Y) % 4) < 2) ^ (((X - Y) % 4) < 2))
    c.r(sa, clip(0.55 + 0.15 * trama + 0.06 * (ruido(871, 1.2) - 0.5)), VIME)
    c.r(rect(566, yb - 30, 604, yb - 26), clip(0.45 + 0.15 * (Y == yb - 30)), CARVALHO)
    # Mantinha xadrez dobrada.
    mt = poly([(574, yb - 34), (594, yb - 34), (598, yb - 38), (579, yb - 38)]) | rect(574, yb - 34, 594, yb - 31)
    xadrez = ((np.floor((X - 574) / 3) + np.floor((Y - yb) / 2)) % 2) == 0
    c.r(mt, clip(0.5 + 0.15 * xadrez + 0.15 * (Y < yb - 34)), CORTINA)
    c.m(mt & (((X - 574) % 6) < 1), "#c89e36", 0.6)
    # Encosto de vime (inclinado para trás) com a moldura.
    enc = poly([(600, yb - 38), (614, yb - 38), (618, yb - 72), (606, yb - 72)])
    c.r(enc, clip(0.5 + 0.18 * trama - 0.12 * (X > 612) + 0.06 * (ruido(872, 1.2) - 0.5)), VIME)
    c.m(enc & ((((Y - yb) % 5) < 1)), "#56401c", 0.45)
    for (a, b) in (((600, yb - 38), (606, yb - 72)), ((614, yb - 38), (618, yb - 72))):
        tubo(c, [a, b], 1.2, CARVALHO)
    tubo(c, [(606, yb - 72), (618, yb - 72)], 1.2, CARVALHO)
    for (hx, hy) in ((606, yb - 72), (618, yb - 72)):
        emp = tubo(c, [(hx, hy), (hx + 5, hy - 2)], 1.4, COURO)
        c.m(emp & (((X + Y) % 2) == 0), "#1e0c06", 0.4)
    # Braços.
    tubo(c, [(570, yb - 44), (600, yb - 46), (604, yb - 46)], 1.2, CARVALHO)
    tubo(c, [(572, yb - 31), (572, yb - 44)], 1.0, CARVALHO)
    esfera(c, 570, yb - 44, 1.5, CARVALHO)
    # Perna da frente, tábua dos pés e a rodinha.
    tubo(c, [(568, yb - 28), (562, yb - 12)], 1.3, CARVALHO)
    pe = poly([(552, yb - 13), (566, yb - 13), (570, yb - 16), (556, yb - 16)])
    c.r(pe, clip(0.55 + 0.2 * (Y < yb - 15)), CARVALHO)
    c.r(rect(552, yb - 13, 566, yb - 11), 0.35, CARVALHO)
    tubo(c, [(562, yb - 11), (562, yb - 6)], 0.8, FERRO)
    roda(c, 562, yb - 4, 4, raios=5, ry=4.2)
    # Roda grande da frente com o aro de empurrar.
    cx_r, cy_r, r = 606, yb - 19, 19
    roda(c, cx_r, cy_r, r, raios=12, ry=20, fase=0.1)
    d = np.hypot((X + 0.5 - cx_r) / (r - 4), (Y + 0.5 - cy_r) / (r - 3))
    c.r((np.abs(d - 1) < 0.06), clip(0.55 + 0.3 * (Y < cy_r)), LATAO)
    c.contornar("#0a0604", 0.55)
    c.c = np.roll(c.c, -16, 1)                         # desenhada com folga; fica mais para dentro do quadro
    return c


def cachorrinho() -> Camada:
    """Cachorrinho de puxar de madeira: corpo em gomos articulados (três blocos ligados por couro), cabeça com
    orelhas de couro caídas, rabinho de mola, quatro rodas de raio e o cordão com a bolinha de puxar."""
    c = Camada()
    cx, yb = 368, 344
    for k, (dx, cr) in enumerate(((-10, AMARELO), (0, VERMELHO), (10, AMARELO))):
        bl = rect(cx + dx - 4.5, yb - 14, cx + dx + 4.5, yb - 5)
        c.r(bl, clip(0.5 + 0.25 * (Y < yb - 12) - 0.2 * (X > cx + dx + 2.5) + 0.05 * (ruido(891, 1.2) - 0.5)), cr)
        c.m(bl & (np.abs(X - (cx + dx)) < 0.6), "#ffffff", 0.12)
        if k < 2:
            c.r(rect(cx + dx + 4.5, yb - 12, cx + dx + 5.5, yb - 7), 0.35, COURO)
    cab = elip(cx - 19, yb - 16, 5, 4.4)
    c.r(cab, clip(0.55 + 0.25 * (Y < yb - 17) - 0.2 * (X > cx - 16)), AMARELO)
    c.r(elip(cx - 24, yb - 14, 2.6, 2), 0.45, AMARELO)                                  # focinho
    c.p(cx - 26, yb - 15, "#0a0604")
    c.p(cx - 20, yb - 18, "#0a0604")
    c.r(poly([(cx - 18, yb - 20), (cx - 14, yb - 19), (cx - 15, yb - 10), (cx - 17, yb - 11)]), 0.4, COURO)
    for k in range(5):                                                                  # rabinho de mola
        c.m(elip(cx + 16 + k * 0.6, yb - 15 - k * 1.6, 1.4, 0.7) & ~elip(cx + 16 + k * 0.6, yb - 15 - k * 1.6, 0.6, 0.2), "#60606c")
    esfera(c, cx + 19, yb - 23, 1.6, VERMELHO)
    for wx in (cx - 12, cx + 12):
        roda(c, wx, yb - 3, 3.4, raios=5, aro=AZUL)
    c.m(traco([(cx - 25, yb - 12), (cx - 34, yb - 4), (cx - 46, yb + 1), (cx - 58, yb - 1)]), "#d2c6aa", 0.85)
    esfera(c, cx - 59, yb - 1.5, 2.2, VERMELHO)
    c.contornar("#0a0604", 0.5)
    return c


def mobile() -> Camada:
    """Móbile de madeira pendurado da viga: o fio do gancho, duas varetas em balanço e as peças nos fios (lua
    crescente, peixe, passarinho, nuvem, estrela de cinco pontas lisa e uma bolinha), pintadas e um pouco giradas."""
    c = Camada()
    gx, gy = MOBILE
    c.m(traco([(gx, gy), (gx, gy + 18)]), "#ccbc94", 0.8)
    rebite(c, gx, gy + 1, FERRO)
    tubo(c, [(gx - 30, gy + 19), (gx + 26, gy + 18)], 0.8, FREIXO)
    c.m(traco([(gx + 14, gy + 18), (gx + 14, gy + 34)]), "#ccbc94", 0.7)
    tubo(c, [(gx - 2, gy + 35), (gx + 30, gy + 34)], 0.7, FREIXO)
    pecas = [(gx - 28, gy + 19, 14, "lua", AMARELO), (gx - 12, gy + 19, 24, "peixe", AZUL),
             (gx + 4, gy + 18, 13, "nuvem", CREME), (gx + 24, gy + 18, 10, "bola", VERMELHO),
             (gx, gy + 35, 12, "passaro", VERMELHO), (gx + 16, gy + 35, 20, "estrela", AMARELO),
             (gx + 29, gy + 34, 14, "bola", SALVIA_P)]
    for (px_, py_, L, tipo, cr) in pecas:
        c.m(traco([(px_, py_), (px_, py_ + L)]), "#ccbc94", 0.7)
        y = py_ + L + 3
        if tipo == "lua":
            m_ = elip(px_, y, 4, 4) & ~elip(px_ + 2.2, y - 1, 3.4, 3.4)
        elif tipo == "peixe":
            m_ = elip(px_, y, 5, 2.6) | poly([(px_ + 4, y), (px_ + 8, y - 3), (px_ + 8, y + 3)])
        elif tipo == "nuvem":
            m_ = elip(px_ - 2, y + 1, 3, 2.2) | elip(px_ + 2, y, 3.4, 2.8) | elip(px_ + 5, y + 1.4, 2.2, 1.8)
        elif tipo == "passaro":
            m_ = elip(px_, y, 4, 2.4) | elip(px_ - 3.6, y - 1.6, 1.8, 1.6) | poly([(px_ + 3, y - 1), (px_ + 7, y - 3), (px_ + 4, y + 1)])
        elif tipo == "estrela":
            pts = []
            for k in range(10):
                a = -math.pi / 2 + k * math.pi / 5
                rr = 4.5 if k % 2 == 0 else 2
                pts.append((px_ + math.cos(a) * rr, y + math.sin(a) * rr))
            m_ = poly(pts)
        else:
            m_ = elip(px_, y, 2.4, 2.4)
        c.r(m_, clip(0.5 + 0.28 * (X < px_) * (Y < y) - 0.2 * (X > px_ + 1) * (Y > y)), cr)
        if tipo == "peixe":
            c.p(px_ - 3, y - 0.5, "#0a0604")
            c.m(m_ & (np.abs(X - px_ - 1) < 0.5), "#e8dec4", 0.6)
        if tipo == "passaro":
            c.p(px_ - 4, y - 2, "#0a0604")
            c.p(px_ - 5.5, y - 1.4, "#c89e36")
            c.m(poly([(px_ - 1, y - 1), (px_ + 2, y - 5), (px_ + 3, y - 1)]), "#a43a2a")
    c.contornar("#0a0604", 0.4)
    return c


def chao() -> Camada:
    """Assoalho de tábuas largas que fogem para o fundo: junta, emenda de topo com pregos, veio, nó, rachaduras, e as
    trilhas gastas das rodinhas (andador e cadeira) indo e vindo."""
    c = Camada()
    m = Y >= CHAO_Y
    fx, fy = FUGA
    dy = np.maximum(Y + 0.5 - fy, 1)
    u = (X + 0.5 - fx) / dy * 10.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 10.0
    junta = (fr < 1.0 / larg_px) | (fr > 1 - 0.4 / larg_px)
    prof = 2600.0 / dy
    seg_desl = hash2(tab, 7, 881) * 3
    seg = np.floor(prof / 5 + seg_desl)
    fs = (prof / 5 + seg_desl) - seg
    passo = 2600.0 / dy ** 2 / 5
    emenda = fs < passo * 1.2
    prego = (fs >= passo * 1.2) & (fs < passo * 2.6) & ((np.abs(fr - 0.22) < 0.9 / larg_px) | (np.abs(fr - 0.78) < 0.9 / larg_px))
    base = 0.42 + 0.2 * hash2(tab, seg, 882)
    veio = 0.07 * np.sin((fr * 5 + hash2(tab, seg, 883) * 6) * math.pi * 2 + 3 * ruido(884, 6))
    no = np.exp(-(((fr - hash2(tab, seg, 885)) * larg_px / 1.6) ** 2 + ((fs - 0.5) / (passo * 2.5)) ** 2)) * (hash2(tab, seg, 886) > 0.7)
    trilha = (np.abs(np.sin((X - 300) * 0.012 + (Y - 300) * 0.02)) < 0.05) * (X > 260) * 0.06
    v = base + veio - 0.25 * no + trilha - 0.16 * np.clip((CHAO_Y + 8 - Y) / 8, 0, 1) + 0.1 * (fr < 2.0 / larg_px)
    c.r(m & ~junta & ~emenda, clip(v - 0.06), CARVALHO)
    c.m(m & junta, "#140c06")
    c.m(m & emenda & ~junta, "#22140a", 0.85)
    c.m(m & prego & ~junta, "#131318")
    g = np.random.default_rng(887)
    for _ in range(10):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 6, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 6))):
            x += (x - fx) / (y - fy) * 4
            y += 4
            pts.append((x + g.uniform(-0.6, 0.6), y))
        c.m(traco(pts) & m, "#140c06", 0.5)
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocados): a almofada redonda de chão embaixo à esquerda e dois blocos grandes no canto
    de baixo à direita."""
    c = Camada()
    c.r(elip(30, 372, 70, 26), clip(0.45 + 0.2 * (Y < 352)), CORTINA)
    c.m(elip(30, 372, 70, 26) & (np.abs(Y - 356 - 0.002 * (X - 30) ** 2) < 1), "#c89e36", 0.7)
    c.r(rect(612, 330, 652, 362), clip(0.45 + 0.2 * (Y < 334)), AZUL)
    c.r(poly([(612, 330), (652, 330), (660, 322), (620, 322)]), 0.7, AZUL)
    return c


# ─────────────────────────────── Luz que entra pelo janelão ───────────────────────────────
def mancha_de_sol(trans: np.ndarray, L: float, desl: float, abre: float) -> np.ndarray:
    """Recorte de luz que o janelão joga no assoalho: cada ponto do chão olha de volta para o vidro (a linha de
    baixo do vão cai junto da parede, a de cima mais longe), então o chumbo, os mainéis e a travessa viram sombra."""
    t = (YA - CHAO_Y - 1) / L
    ok = (t >= 0) & (t <= 1)
    tot = np.zeros(YA.shape, np.float32)
    for (x0, y0, x1, y1) in JANELAS:
        cxw = (x0 + x1) / 2
        ys = y1 - 4 - t * (y1 - y0 - 6)
        xs = cxw + (XA - (cxw + desl * t)) / (1 + abre * t)
        dentro = ok & (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1)
        xi = np.clip(xs.astype(np.int32), 0, W - 1)
        yi = np.clip(ys.astype(np.int32), 0, H - 1)
        tot = np.maximum(tot, np.where(dentro, trans[yi, xi], 0) * (1 - 0.35 * t))
    return desfocar(tot[:, :, None], 2.0)[:, :, 0]


def feixes(trans: np.ndarray, L: float, desl: float) -> np.ndarray:
    """Feixe volumétrico: o vidro do janelão arrastado na direção do sol até o chão (com as listras do chumbo)."""
    acc = np.zeros((H, W), np.float32)
    passos = 40
    for (x0, y0, x1, y1) in JANELAS:
        so = np.zeros((H, W), np.float32)
        so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
        dxt, dyt = desl * 0.55, (CHAO_Y + L * 0.55) - (y0 + y1) / 2
        for k in range(1, passos + 1):
            q = k / passos
            sx, sy = int(round(dxt * q)), int(round(dyt * q))
            acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 2.5) * (1 - q) ** 1.2 / passos * 3.6
    acc[:30] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 10)[:, :, 0]


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#d4ccc0", k_amb=0.6, sol="#fff0d6", k_sol=1.0, k_mancha=1.2, L=96, desl=70, abre=0.4,
                      k_vela=0.0, k_fogo=0.45, k_feixe=0.4, quente="#fff2dc", fria="#203452", fill=0.42),
        "tarde": dict(amb="#a47c76", k_amb=0.5, sol="#ffa25a", k_sol=1.0, k_mancha=1.4, L=132, desl=150, abre=0.7,
                      k_vela=0.55, k_fogo=0.75, k_feixe=0.55, quente="#ffcf90", fria="#2a1a3a", fill=0.26),
        "noite": dict(amb="#3e5080", k_amb=0.55, sol="#88a8f0", k_sol=0.8, k_mancha=1.1, L=104, desl=40, abre=0.4,
                      k_vela=1.0, k_fogo=1.0, k_feixe=0.22, quente="#ffd8a0", fria="#0a1630", fill=0.08),
    }[P]

    c_parede = parede()
    c_jan, e_jan, trans = janelao()
    c_cort = cortinas()
    c_band = bandeirolas()
    c_est, e_est = estante()
    c_reg = regua()
    c_bau = bau()
    c_ort = prateleira_orteses()
    c_ara, e_ara = arandela()
    c_lar, e_lar, c_grade = lareira()
    c_esc = escadinha()
    c_bar_t, c_bar_f = barras()
    c_and = andador()
    c_bola = bola()
    c_tap = tapete()
    c_blo = blocos()
    c_cav = cavalinho()
    c_cad = cadeira_rodas()
    c_mob = mobile()
    c_cao = cachorrinho()
    c_chao = chao()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente. Os objetos da parede jogam sombra nela (luz de cima e da esquerda).
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.0), (c_jan, 1.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    parede_m = (YA < CHAO_Y)[:, :, None]
    for cam, r, dx in ((c_band, 0.9, 2), (c_reg, 0.9, 2), (c_ort, 0.8, 2), (c_ara, 0.7, 2), (c_lar, 0.7, 1),
                       (c_cort, 0.8, 3), (c_est, 0.9, 3)):
        a = desfocar_rgba(ampliar(cam.c), r)
        sh = sombra_projetada(a[:, :, 3], dx, dx, 5)
        img = img * (1 - 0.45 * sh[:, :, None] * parede_m)
        img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    img = sobre(img, desfocar_rgba(ampliar(c_tap.c), 0.3))
    # Sombras de contato no assoalho.
    ao = Camada()
    for (cx, cy, rx, ry, a) in ((75, 224, 54, 4, 0.7), (171, 241, 40, 4, 0.65), (482, 251, 34, 3, 0.65),
                                (316, 272, 66, 4, 0.55), (316, 245, 52, 3, 0.4), (318, 331, 30, 4, 0.6),
                                (392, 313, 10, 2.5, 0.7), (360, 344, 26, 2.5, 0.6), (543, 291, 9, 2, 0.6), (426, 331, 20, 2, 0.5), (452, 337, 7, 1.5, 0.5),
                                (476, 302, 44, 4, 0.6), (578, 339, 44, 5, 0.75), (577, 236, 50, 3, 0.4)):
        ao.m(elip(cx, cy, rx, ry), "#000000", a)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 8)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_bau, 0.5), (c_esc, 0.3), (c_bar_t, 0.1), (c_cav, 0), (c_blo, 0), (c_bola, 0.1), (c_bar_f, 0),
                   (c_and, 0.2), (c_cao, 0.2), (c_grade, 0.2), (c_cad, 0.3), (c_mob, 0.4)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    # ── Luz: ambiente (multiplica) + janelão, mancha de sol, fogo e lamparinas (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    for (x0, y0, x1, y1) in JANELAS:
        cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
        luz += (luz_pontual(cxw, cyw + 10, 96, 1.3) * 0.55)[:, :, None] * sol * cfg["k_sol"]
        luz += (luz_pontual(cxw + cfg["desl"] * 0.3, CHAO_Y + 26, 90, 0.4) * 0.3)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(450, 220, 330, 0.65) * cfg["fill"])[:, :, None] * sol
    mancha = mancha_de_sol(trans, cfg["L"], cfg["desl"], cfg["abre"])
    luz += mancha[:, :, None] * sol * cfg["k_mancha"]
    kv, kf = cfg["k_vela"], cfg["k_fogo"]
    fx, fy = LAREIRA
    luz += (luz_de_chama(fx, fy + 8, 175, 0.75, 7) * 1.05)[:, :, None] * hexa("#ff7a2e") * kf
    luz += (luz_pontual(fx, fy, 40, 0.8) * 0.6)[:, :, None] * hexa("#ffb060") * kf
    ax, ay = ARANDELA
    luz += (luz_de_chama(ax, ay + 10, 100 + 30 * (P == "noite"), 1.0, 5) * 0.85)[:, :, None] * hexa("#ff9440") * kv
    luz += (luz_pontual(ax, ay, 14, 1.0) * 0.7)[:, :, None] * hexa("#ffd890") * kv
    for (vx, vy) in CASTICAIS:
        luz += (luz_de_chama(vx, vy - 12, 56, 1.0, 11) * 0.5)[:, :, None] * hexa("#ff9440") * kv
    lx, ly = LAMPARINA
    luz += (luz_de_chama(lx - 6, ly, 70, 0.9, 13) * 0.55)[:, :, None] * hexa("#ff9040") * kv
    img = img * luz

    # ── Emissivos: vidro do janelão, chamas e brasas, com halo.
    img = sobre(img, desfocar_rgba(ampliar(e_jan.c), 1.0) * np.array([1, 1, 1, 0.96], np.float32))
    jan_h = desfocar_rgba(ampliar(e_jan.c), 1.0)
    halo = jan_h[:, :, :3] * jan_h[:, :, 3:4]
    img += desfocar(np.clip(halo, 0, 1), 14) * 0.25 * cfg["k_sol"]
    # As cortinas e o móbile ficam na frente do vidro (contra a luz).
    for cam in (c_cort, c_mob):
        a = desfocar_rgba(ampliar(cam.c), 0.6)
        jan_atras = np.clip(jan_h[:, :, 3:4], 0, 1)
        cor = a[:, :, :3] * luz * (1 - 0.25 * jan_atras)
        img = img * (1 - a[:, :, 3:4] * jan_atras) + cor * a[:, :, 3:4] * jan_atras
    for ecam, r, ganho, kh in ((e_lar, 0.4, 0.55 + 0.5 * kf, 1.0), (e_ara, 0.3, 1.0, 1.0), (e_est, 0.3, 1.0, 0.7)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 18) * 0.8) * ganho * kh
    # A grade de latão na frente do fogo: recorte contra a luz, com o brilho do fogo nos varões.
    gr = desfocar_rgba(ampliar(c_grade.c), 0.3)
    brilho_g = luz_pontual(fx, fy, 60, 0.8)[:, :, None] * hexa("#ffb060") * (0.6 + 0.8 * kf)
    img = img * (1 - gr[:, :, 3:4] * 0.85) + gr[:, :, :3] * gr[:, :, 3:4] * 0.85 * (luz * 0.6 + brilho_g)

    # Reflexos no assoalho encerado: o janelão e o fogo.
    piso_m = ((YA > CHAO_Y + 2) * eh_fundo)[:, :, None]
    for (x0, y0, x1, y1) in JANELAS:
        cxw = (x0 + x1) / 2
        st = np.exp(-((XA - cxw) / 30) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 30, 0, 1) * (YA > CHAO_Y + 2)
        img += desfocar(st[:, :, None], 3) * sol * 0.1 * cfg["k_sol"] * piso_m
    st = np.exp(-((XA - fx) / 14) ** 2) * np.clip(1 - (YA - CHAO_Y - 14) / 40, 0, 1) * (YA > CHAO_Y + 15)
    img += desfocar(st[:, :, None], 4) * hexa("#ff9050") * 0.22 * kf * piso_m

    # ── Feixes volumétricos com poeira.
    fe = feixes(trans, cfg["L"], cfg["desl"]) * (1 - 0.75 * jan_h[:, :, 3])
    img += fe[:, :, None] * sol * cfg["k_feixe"]
    g = np.random.default_rng(897)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = np.clip(fe * 1.4 + mancha * 0.3, 0, 1)
    for _ in range(9000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.05 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6) * (1 - 0.95 * np.clip(jan_h[:, :, 3:4], 0, 1))
    img += poeira * sol * 0.45 * (0.4 if P == "noite" else 1)
    # Fumacinha leve e fagulhas subindo da lareira para a chaminé.
    for _ in range(int(40 * kf)):
        x = int((fx + g.normal(0, 8)) * ESC)
        y = int((fy - 20 - g.random() * 40) * ESC)
        if 0 <= x < W * ESC - 2 and 0 <= y < H * ESC - 2:
            img[y:y + 2, x:x + 2] += hexa("#ffb050") * (0.6 + g.random())

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 9)
    img = sobre(img, fr * np.array([0.1, 0.09, 0.09, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 3)
    img += desfocar_f(claro, 10) * 0.32 + desfocar_f(claro, 36) * 0.28
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.07 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.46 - xn) / 0.14, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 20)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - 0.16 * calma
    v = (xn - 0.6) ** 2 * 1.1 + (YS / (H * ESC) - 0.5) ** 2 * 1.4
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"pediatria-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
