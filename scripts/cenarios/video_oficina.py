#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: a OFICINA DO MARIONETISTA (10/12/2026).

Fundo de abertura dos capítulos de forças deformantes (vídeo 44, fraturas dos metacarpos e falanges) e de qualquer
vídeo de biomecânica ou de "como consertar": a mão é uma marionete de madeira, os tendões são os fios, e cada peça
obedece ao fio que está preso nela.
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_sombras.py e
scripts/cenarios/video_pediatria.py (que importam a classe Camada, os pincéis, os materiais e as funções de montagem
de scripts/cenarios/video_reabilitacao.py): pintada em pixel art 640 x 360, camada por camada, com sementes fixas e
rampas de 5 a 8 tons com pontilhado ordenado, e montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque
por camada (profundidade de campo), a luz da janela com o feixe volumétrico e a poeira, a lamparina com queda em
degraus, a sombra da mão de marionete projetada na parede (pela janela e pela lamparina), contraluz nas bordas da
mão, os fios de linho acendendo na luz, bloom, mapeamento de tom, correção de cor, vinheta e grão.

A sala: teto de barrotes, parede de reboco com enxaimel de nogueira em cima e tábuas verticais embaixo, assoalho
de tábuas com aparas de madeira.
À esquerda (calma e escura, o vídeo escreve ali): o gaveteiro de miudezas com puxadores de latão e plaquinhas sem
nada escrito, potes de vidro com pinos e pincéis em cima, a régua de cabides com uma marionete parada e as meadas de
linho.
No meio: a janela de caixilho com vidraças (telhados e chaminés lá fora), o peitoril com um vaso; a luva de couro
caramelo num prego, a prateleira com os potes e o molde de mão, e o quadro de ferramentas (formões, goiva, arco de
serra, compasso, macete, alicate, verruma).
Do centro para a direita (o foco): a bancada de nogueira com torno, furos de cão e gavetas; sobre ela a FORCA de
madeira (poste, braço e mão-francesa) com o gancho de onde pende a CRUZETA, e dela, pelos fios, a grande MÃO de
marionete articulada: antebraço torneado com virola de latão, carpo em oito blocos com a cinta de couro, metacarpos
e falanges como peças torneadas (garfo na base, cabeça redonda, sulcos do torno) e pinos de latão em cada
articulação; por dentro, os fios dos "tendões" correndo pelos ilhoses até o antebraço. Na bancada: carretéis de
linho, o pote de cola com pincel, o banho-maria de latão, peças soltas de dedo (uma serrada ao meio, presa no
grampo com a cola escorrendo), formões, serrote de costas, a lata de pinos, aparas, e a lamparina de latão. Na
parede da direita, duas marionetes penduradas e um varal com peças de dedo secando.
Sem pessoas, sem texto, sem símbolos religiosos.

Horas: manha (luz fria pela janela, lamparina apagada), tarde (sol dourado pela janela e lamparina acesa), noite
(luar fraco pela janela, lamparina acesa e uma vela no peitoril).
Saída: public/pixel/videos/oficina-{manha,tarde,noite}.webp (1920 x 1080) e oficina-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_oficina.py [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    CARVALHO, CERA, COURO_C, ESC, FERRO, FREIXO, H, LATAO, TERRA, W, X, XA,
    XS, Y, YA, YS, Camada, ampliar, clip, desfocar, desfocar_f, desfocar_rgba, elip, esfera, fbm, hash2, hexa,
    luz_de_chama, luz_pontual, poly, rampa, rebite, rect, ruido, sobre, sombra_projetada, traco, tubo,
)

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "manha"

# Pontos de referência (pixels da arte).
TETO_Y = 14                       # fim dos barrotes do teto
TRAVESSA_Y = 116                  # viga do enxaimel (reboco em cima, tábuas embaixo)
CHAO_Y = 246                      # parede encontra o assoalho
FUGA = (430.0, 120.0)             # ponto de fuga (altura dos olhos)
JANELA = (270, 32, 336, 104)      # vão da janela (x0, y0, x1, y1)
MONTANTES = (138, 258, 350, 606)  # postes do enxaimel
BANC_X0 = 296                     # ponta esquerda da bancada
BANC_TRAS, BANC_FRENTE = 222, 236  # bordas do tampo (de trás e da frente)
BANC_PE = 338                     # pés da frente no assoalho
MAO = (476.0, 197.0, 1.3)         # origem (punho) e escala da mão de marionete
CRUZ = (470.0, 25.0)              # centro da cruzeta
POSTE_X = 618                     # poste da forca
LAMP = (597, 205)                 # chama da lamparina da bancada
VELA_JAN = (318, 112)             # vela do peitoril (acesa só à noite)

NOGUEIRA = rampa(["#120a06", "#1e120a", "#2c1a0e", "#3c2414", "#4e301a", "#623e22", "#784e2c", "#8e603a"])
REBOCO = rampa(["#241c16", "#30261c", "#3e3226", "#4c3e30", "#5c4c3a", "#6c5a46", "#7c6a54"])
BUXO = rampa(["#4a3014", "#664420", "#86602e", "#a47c40", "#c09856", "#d8b470", "#ecce90", "#f8e4b4"])  # buxo das peças
LINHO_F = rampa(["#5a4a2a", "#8a7444", "#b89c5e", "#dcc07e", "#f4dca0"])                              # fio de linho
VIDRO = rampa(["#1a2a2a", "#2a403e", "#3e5a56", "#5a7a74", "#86a49c", "#b8d0c8"])
VERDE = rampa(["#10200e", "#1c3418", "#2a4a22", "#3c6230", "#527c40"])                                # esmalte do pote
ACO = rampa(["#16130f", "#24201b", "#34302a", "#48433b", "#5e5850", "#78726a", "#9a948a"])  # aço
TECIDO = rampa(["#1a0a0a", "#2e1210", "#461c16", "#60281e", "#7a3628", "#944836"])                    # colete vermelho


def P(x: float, y: float) -> tuple[float, float]:
    """Coordenada do molde da mão (punho na origem, y negativo para cima) para pixels da arte."""
    hx, hy, s = MAO
    return hx + x * s, hy + y * s


# ─────────────────────────────── Teto e parede ───────────────────────────────
def parede() -> Camada:
    """Barrotes do teto, reboco gasto entre os postes do enxaimel, a viga, as tábuas verticais e o rodapé."""
    c = Camada()
    n_l, n_f = fbm(2011, 36), ruido(2012, 3)
    veio = ruido(2013, 16, 1)
    veio_v = ruido(2014, 1, 14)
    # Teto: forro escuro com as cabeças dos barrotes e a sombra embaixo.
    teto = Y < TETO_Y
    c.r(teto, clip(0.2 + 0.14 * (veio - 0.5) + 0.05 * n_f), NOGUEIRA)
    for xb in range(-6, W, 44):
        b = rect(xb, 0, xb + 14, TETO_Y + 2)
        c.r(b, clip(0.42 + 0.22 * (X < xb + 3) - 0.24 * (X > xb + 11) + 0.12 * (veio - 0.5) - 0.18 * (Y > TETO_Y - 1)),
            NOGUEIRA)
        c.m(b & (Y == TETO_Y + 1), "#080402", 0.8)
        rebite(c, xb + 7, TETO_Y - 4, FERRO)
    c.m(rect(0, TETO_Y + 2, W, TETO_Y + 3), "#050302", 0.6)
    # Reboco (TETO..TRAVESSA): manchas, cal descascando com o tijolo por baixo, escorridos e rachaduras.
    reb = rect(0, TETO_Y + 2, W, TRAVESSA_Y)
    escorre = ruido(2015, 5, 36)
    tr = 0.5 + 0.18 * (n_l - 0.5) + 0.08 * (n_f - 0.5) - 0.12 * (escorre > 0.72)
    tr -= 0.14 * np.clip((TETO_Y + 14 - Y) / 12, 0, 1)
    tr += 0.04 * ((ruido(2016, 1.3) > 0.6) & (ruido(2017, 6) > 0.5))
    c.r(reb, clip(tr), REBOCO)
    falha = reb & (fbm(2018, 20) > 0.77)
    fy2 = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy2 % 2) * 5) % 10) < 1)
    tij = rampa(["#22100a", "#341a10", "#4a2616", "#5e321e"])
    c.r(falha, clip(0.4 + 0.3 * (hash2(np.floor((X + (fy2 % 2) * 5) / 10), fy2, 2019) - 0.5)), tij)
    c.m(falha & jj, "#1a120c")
    bf = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(bf, "#8a7860", 0.5)
    g = np.random.default_rng(2020)
    for _ in range(9):
        x, y = g.uniform(10, W - 10), g.uniform(TETO_Y + 6, 70)
        pts = [(x, y)]
        for _k in range(int(g.integers(4, 9))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#1c140e", 0.6)
    # Tábuas verticais embaixo (TRAVESSA..CHAO): larguras sorteadas, macho e fêmea, pregos, nós e riscos.
    tab = rect(0, TRAVESSA_Y, W, CHAO_Y)
    larg = 11
    col = np.floor(X / larg)
    fx = X - col * larg
    tt = 0.36 + 0.16 * hash2(col, 1, 2021) + 0.12 * (veio_v - 0.5) + 0.05 * (n_f - 0.5)
    tt += 0.1 * (fx < 1.5) - 0.12 * (fx > larg - 2)
    no = np.exp(-(((fx - 5) / 2.2) ** 2 + ((Y - (150 + 70 * hash2(col, 2, 2022))) / 3.5) ** 2)) * (hash2(col, 3, 2023) > 0.6)
    tt -= 0.2 * no
    c.r(tab, clip(tt), NOGUEIRA)
    c.m(tab & (fx < 1), "#0a0603", 0.9)
    c.m(tab & (np.abs(fx - 1.5) < 0.5), "#8e603a", 0.18)
    for yp in (TRAVESSA_Y + 12, CHAO_Y - 18):
        c.m(tab & (np.abs(Y - yp) < 0.6) & (np.abs(fx - 5.5) < 0.6), "#2a2a32")
        c.m(tab & (np.abs(Y - yp + 1) < 0.6) & (np.abs(fx - 4.5) < 0.6), "#6a6a76", 0.5)
    c.m(tab & (ruido(2024, 2, 1) > 0.88) & (Y > CHAO_Y - 34), "#0a0603", 0.4)            # batidas perto do chão
    # Enxaimel: a viga (travessa) e os montantes com cavilhas e rachas do veio.
    for xm in MONTANTES:
        m = rect(xm - 5, TETO_Y + 2, xm + 5, TRAVESSA_Y)
        c.r(m, clip(0.46 + 0.2 * (X < xm - 3) - 0.24 * (X > xm + 3) + 0.14 * (veio_v - 0.5)), NOGUEIRA)
        c.m(m & (np.abs(X - xm - 1) < 0.5) & (veio_v > 0.62), "#0e0804", 0.7)
        for yc in (TETO_Y + 8, TRAVESSA_Y - 8):
            c.m(elip(xm, yc, 1.3, 1.3), "#24160c")
            c.p(xm - 1, yc - 1, "#9a6c40", 0.7)
    tv = rect(0, TRAVESSA_Y - 4, W, TRAVESSA_Y + 4)
    c.r(tv, clip(0.48 + 0.26 * (Y < TRAVESSA_Y - 2) - 0.28 * (Y > TRAVESSA_Y + 2) + 0.14 * (veio - 0.5)), NOGUEIRA)
    c.m(tv & (veio > 0.76), "#0e0804", 0.6)
    c.m(rect(0, TRAVESSA_Y + 4, W, TRAVESSA_Y + 6), "#050302", 0.55)
    # Rodapé.
    rod = rect(0, CHAO_Y - 6, W, CHAO_Y)
    c.r(rod, clip(0.36 + 0.3 * (Y == CHAO_Y - 6) - 0.04 * (Y - CHAO_Y + 6) + 0.08 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030201", 0.8)
    # Fuligem acima da lamparina e da vela.
    for (fx0, fy0, r) in ((LAMP[0], LAMP[1] - 40, 16), (VELA_JAN[0], VELA_JAN[1] - 22, 7)):
        fu = np.clip(1 - np.hypot((X - fx0) / (r * 0.8), (Y - fy0) / (r * 1.8)), 0, 1) * (fbm(2025, 4) * 0.6 + 0.4)
        c.escurecer(fu * (Y < CHAO_Y), 0.4, "#0a0604")
    return c


def janela() -> tuple[Camada, Camada, np.ndarray]:
    """Janela de caixilho: derrame do vão, aduela de nogueira, seis vidraças com vidro antigo (bolha e ondas), lá
    fora os telhados com chaminés e o céu da hora, o peitoril com o vaso de alecrim, um carretel e a vela.
    Devolve (albedo, emissivo, transmissão)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = JANELA
    veio = ruido(2031, 12, 1)
    # Derrame do vão no reboco (o vão é mais largo por dentro) e a verga.
    der = rect(x0 - 7, y0 - 6, x1 + 7, y1 + 4)
    c.r(der, clip(0.34 + 0.22 * (X > x1) - 0.1 * (X < x0) + 0.08 * ruido(2032, 3)), REBOCO)
    c.r(rect(x0 - 9, y0 - 10, x1 + 9, y0 - 5), clip(0.5 + 0.2 * (Y == y0 - 10) - 0.25 * (Y == y0 - 6) + 0.1 * (veio - 0.5)),
        NOGUEIRA)
    for xr in (x0 - 6, x1 + 4):
        c.p(xr, y0 - 8, "#5a5a66")
    vao = rect(x0, y0, x1, y1)
    # Céu e lá fora (pintado no emissivo).
    ceu = {"manha": ("#bcd4ee", "#e8eef2"), "tarde": ("#f0a060", "#ffd896"), "noite": ("#141e3a", "#2a3a62")}[PERIODO]
    t = clip((Y - y0) / (y1 - y0))
    cor = hexa(ceu[0])[None, None] * (1 - t[:, :, None]) + hexa(ceu[1])[None, None] * t[:, :, None]
    e._mix(vao.astype(np.float32), cor)
    if PERIODO == "noite":
        e.m(elip(x0 + 16, y0 + 12, 4, 4), "#f2eed8")
        e.m(elip(x0 + 17.5, y0 + 11, 3.2, 3.6), "#1c2846", 0.9)                       # lua crescente
        g = np.random.default_rng(2033)
        for _ in range(9):
            e.p(g.uniform(x0, x1), g.uniform(y0, y0 + 34), "#d8e0ff", 0.8)
    elif PERIODO == "tarde":
        e.m(elip(x0 + 48, y0 + 52, 6, 6), "#fff0c0", 0.9)
    # Telhados e chaminés (silhueta com telhas e uma janelinha acesa à noite).
    tel = vao & (Y > y0 + 46 + 6 * np.abs(np.sin((X - x0) * 0.09)) - 8 * ((X > x0 + 24) & (X < x0 + 44)))
    cor_tel = {"manha": "#5a6a80", "tarde": "#6a3a3a", "noite": "#0c1020"}[PERIODO]
    e.m(tel, cor_tel)
    e.m(tel & ((Y % 3) == 0), "#000000", 0.18)
    for (cx, cy) in ((x0 + 12, y0 + 40), (x0 + 50, y0 + 34)):
        e.m(rect(cx, cy, cx + 4, y1) & vao, cor_tel)
        e.m(rect(cx - 1, cy, cx + 5, cy + 2) & vao, "#000000", 0.25)
    if PERIODO == "noite":
        e.m(rect(x0 + 30, y0 + 56, x0 + 33, y0 + 59), "#ffb050")
    elif PERIODO == "manha":
        for k in range(5):                                                         # fumaça da chaminé
            e.m(elip(x0 + 52 + k * 2.5, y0 + 30 - k * 4, 2 + k * 0.6, 1.6 + k * 0.3), "#f4f6f8", 0.35 - k * 0.05)
    # Vidro antigo: ondas e a bolha, levemente esverdeado.
    onda = 0.08 * np.sin(Y * 0.9 + X * 0.2) + 0.06 * (ruido(2034, 2) - 0.5)
    e.escurecer(vao, 0.12, "#3a5a50")
    e.c[:, :, :3] = np.clip(e.c[:, :, :3] * (1 + onda[:, :, None] * vao[:, :, None]), 0, 1)
    # Caixilho: aro, montante do meio, duas travessas, baguetes.
    cols = (x0, (x0 + x1) // 2, x1)
    rows = (y0, y0 + 24, y0 + 48, y1)
    barra = np.zeros((H, W), bool)
    for xc in cols:
        barra |= rect(xc - 2, y0, xc + 2, y1)
    for yr in rows:
        barra |= rect(x0, yr - 2, x1, yr + 2)
    barra &= rect(x0 - 2, y0 - 2, x1 + 2, y1 + 2)
    lt = 0.5 + 0.2 * ((np.isin(np.round(X), [c_ - 2 for c_ in cols])) | np.isin(np.round(Y), [r_ - 2 for r_ in rows]))
    c.r(barra, clip(lt - 0.22 * np.isin(np.round(X), [c_ + 1 for c_ in cols]) + 0.1 * (veio - 0.5)), NOGUEIRA)
    for xc in cols[1:2]:
        for yr in rows[1:3]:
            c.p(xc, yr, "#c8983c")
    # Fecho de ferro e dobradiças.
    c.r(rect(cols[1] + 2, y0 + 34, cols[1] + 6, y0 + 37), 0.6, FERRO)
    for yr in (y0 + 6, y1 - 8):
        c.r(rect(x0 - 3, yr, x0 + 1, yr + 4), 0.5, FERRO)
    # Bolhas e reflexo no vidro.
    for (bx, by) in ((x0 + 8, y0 + 14), (x1 - 10, y0 + 38), (x0 + 22, y0 + 64)):
        e.m(elip(bx, by, 1.6, 1.2), "#ffffff", 0.25)
    refl = vao & (np.abs((X - x0) - (Y - y0) * 0.6 - 6) < 1.2)
    e.m(refl, "#ffffff", 0.12)
    e.c[barra] = 0
    trans = np.zeros((H, W), np.float32)
    trans[vao & ~barra] = 1.0
    # Peitoril: tábua grossa saliente, com o vaso de alecrim, o carretel e a vela.
    ps = rect(x0 - 10, y1 + 2, x1 + 10, y1 + 7)
    c.r(ps, clip(0.5 + 0.3 * (Y == y1 + 2) - 0.25 * (Y > y1 + 5) + 0.12 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(x0 - 10, y1 + 7, x1 + 10, y1 + 9), "#050302", 0.6)
    vx, vy = x0 + 10, y1 + 2
    c.r(poly([(vx - 5, vy - 9), (vx + 5, vy - 9), (vx + 4, vy), (vx - 4, vy)]),
        clip(0.4 + 0.35 * (X < vx - 1) - 0.15 * (X > vx + 2)), TERRA)
    c.r(rect(vx - 6, vy - 11, vx + 6, vy - 8), clip(0.55 + 0.2 * (Y == vy - 11)), TERRA)
    g = np.random.default_rng(2035)
    folha = rampa(["#142410", "#1e3418", "#2c4a22", "#3e622e", "#56803e"])
    for k in range(9):
        a = -math.pi / 2 + (k - 4) * 0.2
        l = 9 + g.uniform(0, 7)
        pts = [(vx + math.cos(a) * d * 0.7 + (k - 4) * 0.4, vy - 11 + math.sin(a) * d) for d in np.linspace(0, l, 6)]
        tubo(c, pts, 0.9, folha, r1=0.5)
        for d in np.linspace(3, l, 4):
            px, py = vx + math.cos(a) * d * 0.7 + (k - 4) * 0.4, vy - 11 + math.sin(a) * d
            c.p(px - 1, py, "#3e622e")
            c.p(px + 1, py - 0.5, "#56803e")
    carretel(c, x1 - 22, y1 + 2, 3.2, 7, LINHO_F)
    _vela(c, e, VELA_JAN[0], y1 + 2, 9, PERIODO == "noite")
    c.contornar("#060403", 0.4)
    return c, e, trans


# ─────────────────────────────── Peças pequenas reaproveitadas ───────────────────────────────
def _vela(c: Camada, e: Camada, vx, vy, alt: int, acesa: bool) -> None:
    """Vela de sebo no pires de latão, com o escorrido e o pavio."""
    c.r(elip(vx, vy - 0.5, 4, 1.2), 0.6, LATAO)
    c.m(elip(vx, vy - 1, 3, 0.7), "#2a1a06", 0.5)
    vela = rect(vx - 1.5, vy - 1 - alt, vx + 1.5, vy - 1)
    c.r(vela, clip(0.6 + 0.3 * (X < vx - 0.5) - 0.3 * (X > vx + 0.5)), CERA)
    c.m(rect(vx + 0.5, vy - alt, vx + 1.5, vy - alt + 4), "#ece4c8")
    c.p(vx, vy - 2 - alt, "#1a1008")
    if acesa:
        e.m(elip(vx + 0.2, vy - 4.5 - alt, 1.0, 2.2), "#ff9a3a")
        e.m(elip(vx + 0.2, vy - 4.0 - alt, 0.55, 1.2), "#ffe27a")
        e.p(vx + 0.2, vy - 3.6 - alt, "#ffffff")


def carretel(c: Camada, cx, yb, r, alt, fio) -> None:
    """Carretel de madeira em pé: flange de baixo e de cima (elipses com aresta), o fio enrolado em espiras com o
    sombreamento cilíndrico, e a ponta solta do fio."""
    c.r(elip(cx, yb - 1, r + 1.6, 1.4), clip(0.45 + 0.2 * (Y > yb - 1)), CARVALHO)
    cil = rect(cx - r, yb - alt, cx + r, yb - 1)
    t = (X + 0.5 - (cx - r)) / (2 * r)
    v = 0.25 + 0.6 * np.cos((t - 0.36) * math.pi) + 0.12 * ((Y.astype(np.int32) % 2) == 0)
    c.r(cil, clip(v), fio)
    c.r(elip(cx, yb - alt, r + 1.6, 1.4), clip(0.6 + 0.3 * (Y < yb - alt) - 0.15 * (X > cx + 1)), CARVALHO)
    c.m(elip(cx, yb - alt, 0.8, 0.5), "#140a04")
    c.m(traco([(cx + r, yb - alt * 0.5), (cx + r + 2, yb - alt * 0.2), (cx + r + 3, yb)]), "#b89c5e", 0.8)


# ─────────────────────────────── Lado calmo: gaveteiro e marionete parada ───────────────────────────────
def gaveteiro() -> Camada:
    """Gaveteiro de miudezas (4 colunas x 7 fileiras de gavetinhas com puxador de latão e plaquinha sem nada escrito),
    os potes em cima, a régua de cabides com as meadas de linho e a marionete parada pendurada."""
    c = Camada()
    x0, x1, y0, y1 = 20, 132, 120, CHAO_Y + 2
    veio = ruido(2041, 12, 1)
    corpo = rect(x0, y0, x1, y1)
    c.r(corpo, clip(0.3 + 0.1 * (veio - 0.5)), NOGUEIRA)
    c.r(rect(x0 - 3, y0 - 5, x1 + 3, y0), clip(0.5 + 0.25 * (Y == y0 - 5) - 0.25 * (Y == y0 - 1) + 0.12 * (veio - 0.5)),
        NOGUEIRA)
    c.r(rect(x0 - 2, y1 - 6, x1 + 2, y1), clip(0.34 + 0.2 * (Y == y1 - 6)), NOGUEIRA)
    gw, gh = (x1 - x0 - 6) / 4, (y1 - y0 - 12) / 7
    for i in range(4):
        for j in range(7):
            gx, gy = x0 + 3 + i * gw, y0 + 3 + j * gh
            gav = rect(gx + 1, gy + 1, gx + gw - 1, gy + gh - 1)
            tom = 0.4 + 0.12 * hash2(i, j, 2042) + 0.1 * (veio - 0.5)
            c.r(gav, clip(tom + 0.14 * (Y < gy + 2) + 0.08 * (X < gx + 2) - 0.14 * (Y > gy + gh - 3)), NOGUEIRA)
            c.m(rect(gx, gy, gx + gw, gy + 1) | rect(gx, gy, gx + 1, gy + gh), "#080402", 0.8)
            c.r(rect(gx + gw / 2 - 4, gy + 3, gx + gw / 2 + 4, gy + 6), 0.42, LATAO, a=0.85)   # plaquinha vazia
            c.m(rect(gx + gw / 2 - 3, gy + 4, gx + gw / 2 + 3, gy + 5), "#a89a80", 0.5)
            c.r(elip(gx + gw / 2, gy + gh * 0.66, 1.6, 1.1), 0.55, LATAO)
            c.p(gx + gw / 2 - 0.5, gy + gh * 0.66 - 0.5, "#e6c066", 0.8)
    # Uma gaveta entreaberta com pinos.
    gx, gy = x0 + 3 + 2 * gw, y0 + 3 + 4 * gh
    c.r(rect(gx, gy - 1, gx + gw, gy + 3), 0.6, NOGUEIRA)
    c.m(rect(gx + 2, gy - 1, gx + gw - 2, gy), "#c8983c", 0.6)
    # Em cima: pote de vidro com pinos, pote com pincéis, pilha de tarugos.
    yt = y0 - 5
    for (px, pw, ph) in ((34, 8, 12), (50, 6, 9)):
        pote = rect(px - pw / 2, yt - ph, px + pw / 2, yt)
        c.r(pote, clip(0.35 + 0.35 * (X < px - pw / 4)), VIDRO, a=0.8)
        c.m(pote & (Y > yt - ph * 0.5) & ((X + Y) % 3 == 0), "#c8983c", 0.7)
        c.r(rect(px - pw / 2 - 0.5, yt - ph - 2, px + pw / 2 + 0.5, yt - ph), 0.5, LATAO)
    c.r(rect(66, yt - 10, 74, yt), clip(0.4 + 0.3 * (X < 69)), TERRA)
    for k, ang in enumerate((-0.35, -0.12, 0.1, 0.3)):
        tubo(c, [(70 + k - 1.5, yt - 9), (70 + k * 1.6 - 2 + math.sin(ang) * 14, yt - 22)], 0.6, CARVALHO)
        c.p(70 + k * 1.6 - 2 + math.sin(ang) * 14, yt - 23, "#1a1008")
    for k in range(4):
        tubo(c, [(86, yt - 1.5 - k * 3), (124, yt - 1.5 - k * 3)], 1.4, FREIXO, luz=(0, -1))
        c.m(elip(86, yt - 1.5 - k * 3, 1.3, 1.3), "#c09856")
    # Régua de cabides (TRAVESSA-20) com as meadas de linho e a marionete.
    yr = 54
    c.r(rect(150, yr, 250, yr + 5), clip(0.48 + 0.25 * (Y == yr) - 0.25 * (Y == yr + 4) + 0.1 * (veio - 0.5)), NOGUEIRA)
    for xp in (166, 200, 234):
        tubo(c, [(xp, yr + 2), (xp + 1, yr + 7)], 1.4, CARVALHO, luz=(0, -1))
    for (mx, my) in ((166, yr + 8), (234, yr + 8)):                              # meadas de linho
        for k in range(10):
            a = -0.6 + k * 0.13
            pts = [(mx, my)] + [(mx + math.sin(a) * d * 0.4, my + d) for d in (8, 16, 22)]
            c.m(traco(pts), "#8a7444" if k % 2 else "#b89c5e", 0.9)
        c.m(rect(mx - 4, my + 16, mx + 5, my + 19), "#5a4a2a")
    marionete(c, 200, yr + 6, 0.92, TECIDO, 2043)
    c.contornar("#050302", 0.45)
    return c


def marionete(c: Camada, px, py, s, roupa, seed) -> None:
    """Marionete de madeira sem rosto, pendurada e parada: cruzeta pequena no cabide, os fios, cabeça de ovo lisa,
    pescoço, tronco de barril com colete de pano, quadril, braços e pernas em duas peças com pinos, mãos e pés."""
    g = np.random.default_rng(seed)
    cx = px
    # Cruzeta pequena.
    tubo(c, [(cx - 9 * s, py + 2), (cx + 9 * s, py + 2)], 1.0 * s, NOGUEIRA, luz=(0, -1))
    tubo(c, [(cx, py - 1), (cx, py + 6 * s)], 1.0 * s, NOGUEIRA)
    yh = py + 22 * s
    cab = (cx, yh)
    omb_e, omb_d = (cx - 5.5 * s, yh + 10 * s), (cx + 5.5 * s, yh + 10 * s)
    mao_e = (cx - 7 * s + g.uniform(-1, 1), yh + 34 * s)
    mao_d = (cx + 7.5 * s + g.uniform(-1, 1), yh + 33 * s)
    joe_e, joe_d = (cx - 3 * s, yh + 44 * s), (cx + 3.5 * s, yh + 43 * s)
    for (a, b) in (((cx - 9 * s, py + 2), mao_e), ((cx + 9 * s, py + 2), mao_d), ((cx, py + 6 * s), (cx, yh - 5 * s))):
        c.m(traco([a, b]), "#8a7c5e", 0.3)
    # Pernas (atrás do tronco): coxa, canela, pé.
    for (q, lado) in ((joe_e, -1), (joe_d, 1)):
        quad = (cx + lado * 2.5 * s, yh + 30 * s)
        pe = (q[0] + lado * 0.5 * s, q[1] + 11 * s)
        tubo(c, [quad, q], 1.8 * s, FREIXO)
        tubo(c, [q, pe], 1.6 * s, FREIXO)
        c.r(elip(pe[0] + 1.5 * s, pe[1] + 1, 3 * s, 1.4 * s), 0.4, FREIXO)
        c.p(q[0], q[1], "#3a2816")
    # Tronco, colete e quadril.
    c.r(elip(cx, yh + 28 * s, 5 * s, 3.4 * s), clip(0.5 + 0.25 * (X < cx - 1)), FREIXO)
    tr = elip(cx, yh + 16 * s, 6 * s, 9 * s)
    c.r(tr, clip(0.45 + 0.3 * np.clip((cx - X) / (6 * s), -1, 1)), FREIXO)
    ves = tr & (Y > yh + 9 * s) & (Y < yh + 23 * s)
    c.r(ves, clip(0.4 + 0.3 * np.clip((cx - X) / (6 * s), -1, 1) + 0.08 * ((X.astype(int) % 2) == 0)), roupa)
    c.m(ves & (np.abs(X - cx) < 0.5), "#0a0404", 0.6)
    for yb in (yh + 13 * s, yh + 17 * s):
        c.p(cx + 1, yb, "#c8983c")
    # Pescoço e cabeça lisa.
    tubo(c, [(cx, yh + 3 * s), (cx, yh + 8 * s)], 1.3 * s, FREIXO)
    esfera(c, cx, yh, 4.2 * s, FREIXO, ry=5.2 * s)
    # Braços: braço, antebraço, mão de pá.
    for (o, m_, lado) in ((omb_e, mao_e, -1), (omb_d, mao_d, 1)):
        cot = (o[0] + lado * 1.5 * s, o[1] + 12 * s)
        tubo(c, [o, cot], 1.5 * s, FREIXO)
        tubo(c, [cot, m_], 1.3 * s, FREIXO)
        esfera(c, m_[0], m_[1] + 2 * s, 1.8 * s, FREIXO, ry=2.6 * s)
        c.p(cot[0], cot[1], "#3a2816")
        c.p(o[0], o[1], "#3a2816")


# ─────────────────────────────── Meio: luva, prateleira, quadro de ferramentas ───────────────────────────────
def luva(c: Camada, cx, cy, s) -> None:
    """Luva de couro caramelo pendurada num prego pelo laço do punho: dedos para baixo, costuras douradas e o pesponto
    do dorso."""
    c.r(elip(cx, cy - 2, 1.4, 1.4), 0.6, FERRO)
    c.m(traco([(cx - 3, cy + 6), (cx, cy - 1), (cx + 3, cy + 6)]), "#4e2412")
    punho = poly([(cx - 9 * s, cy + 5), (cx + 9 * s, cy + 5), (cx + 8 * s, cy + 16 * s), (cx - 8 * s, cy + 16 * s)])
    pal = elip(cx, cy + 24 * s, 9.5 * s, 10 * s)
    dedos = np.zeros((H, W), bool)
    for k, (dx, l) in enumerate(((-6.6, 13), (-2.2, 16), (2.2, 15), (6.4, 11))):
        dedos |= tubo(c, [(cx + dx * s, cy + 28 * s), (cx + dx * s * 1.1, cy + (28 + l) * s)], 2.1 * s, COURO_C)
    pol = tubo(c, [(cx + 8 * s, cy + 20 * s), (cx + 13 * s, cy + 30 * s)], 2.2 * s, COURO_C)
    c.r(pal, clip(0.45 + 0.3 * np.clip((cx - X) / (9 * s), -1, 1) - 0.15 * ((Y - cy) / (30 * s))), COURO_C)
    c.r(punho, clip(0.5 + 0.25 * np.clip((cx - X) / (9 * s), -1, 1) + 0.06 * ((Y.astype(int) % 3) == 0)), COURO_C)
    c.m(punho & (np.abs(Y - (cy + 15 * s)) < 0.6), "#3a2412", 0.8)
    ponto = ((X.astype(int) + Y.astype(int)) % 3 == 0)
    c.m(punho & (np.abs(Y - (cy + 13 * s)) < 0.5) & ponto, "#e0b050", 0.9)
    c.m(pal & ~elip(cx, cy + 24 * s, 8 * s, 8.6 * s) & ponto & (Y > cy + 18 * s), "#e0b050", 0.8)
    for k in (-1, 0, 1):
        c.m(traco([(cx + k * 2.6 * s, cy + 20 * s), (cx + k * 3.4 * s, cy + 30 * s)]) & ponto, "#e0b050", 0.7)
    c.m((dedos | pol) & (fbm(2051, 3) > 0.66), "#3a2412", 0.3)                   # vincos do couro gasto


def prateleira_ferramentas() -> Camada:
    """A luva no prego, a prateleira em mãos-francesas com potes e o molde de mão, e o quadro de ferramentas
    (tábua de pinho com cavilhas) com formões, goiva, arco de serra, compasso, macete, alicate e verruma."""
    c = Camada()
    veio = ruido(2061, 10, 1)
    luva(c, 378, 66, 1.0)
    # Prateleira alta (y 80) entre o montante e a mão.
    yp, xa, xb = 84, 394, 438
    c.r(rect(xa, yp, xb, yp + 4), clip(0.5 + 0.25 * (Y == yp) - 0.22 * (Y == yp + 3) + 0.12 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(xa, yp + 4, xb, yp + 5), "#050302", 0.7)
    for xm in (xa + 5, xb - 6):
        tubo(c, [(xm, yp + 4), (xm, yp + 14)], 0.8, ACO)
        tubo(c, [(xm, yp + 13), (xm + (5 if xm < 420 else -5), yp + 5)], 0.6, ACO)
    # Molde de mão (chapa de madeira recortada) encostado, potes de vidro com pinos e uma lata.
    mold = np.zeros((H, W), bool)
    mx, my = 404, yp
    mold |= rect(mx - 5, my - 14, mx + 5, my)
    for k, l in enumerate((9, 11, 10, 8)):
        mold |= rect(mx - 5 + k * 2.6, my - 14 - l, mx - 3.4 + k * 2.6, my - 13)
    mold |= poly([(mx + 5, my - 8), (mx + 9, my - 15), (mx + 10.5, my - 14), (mx + 6, my - 4)])
    c.r(mold, clip(0.5 + 0.2 * (veio - 0.5) + 0.15 * (X < mx - 2)), FREIXO)
    c.m(mold & ~np.roll(mold, 1, 1), "#ecce90", 0.5)
    for (px, pw, ph) in ((420, 6, 9), (430, 5, 7)):
        pote = rect(px - pw / 2, yp - ph, px + pw / 2, yp)
        c.r(pote, clip(0.35 + 0.4 * (X < px - 1)), VIDRO, a=0.8)
        c.m(pote & (Y > yp - ph * 0.55) & ((X + Y) % 2 == 0), "#c8983c", 0.75)
        c.r(rect(px - pw / 2, yp - ph - 1.5, px + pw / 2, yp - ph), 0.5, LATAO)
    # Quadro de ferramentas (pinho mais claro) na parede de tábuas.
    qx0, qx1, qy0, qy1 = 342, 414, 126, 206
    q = rect(qx0, qy0, qx1, qy1)
    pinho = rampa(["#2a1c10", "#3e2a18", "#543a22", "#6a4a2c", "#805c38", "#967044"])
    c.r(q, clip(0.44 + 0.16 * (veio - 0.5) + 0.06 * ((X - qx0) % 18 < 1) * -2), pinho)
    c.r(rect(qx0 - 2, qy0 - 2, qx1 + 2, qy0 + 1), 0.6, pinho)
    c.r(rect(qx0 - 2, qy1 - 1, qx1 + 2, qy1 + 2), 0.35, pinho)
    for (xp, yp_) in ((qx0 + 2, qy0 + 3), (qx1 - 3, qy0 + 3), (qx0 + 2, qy1 - 4), (qx1 - 3, qy1 - 4)):
        rebite(c, xp, yp_, ACO)
    # Formões em fileira presos numa ripa com furos.
    c.r(rect(qx0 + 3, qy0 + 8, qx0 + 40, qy0 + 12), clip(0.55 + 0.2 * (Y == qy0 + 8)), pinho)
    for k in range(6):
        fx = qx0 + 6 + k * 6
        larg = 0.6 + k * 0.25
        tubo(c, [(fx, qy0 + 1), (fx, qy0 + 10)], 1.6, CARVALHO, r1=1.3)
        c.r(rect(fx - 1.2, qy0 + 11, fx + 1.4, qy0 + 13), 0.6, LATAO)
        lam = poly([(fx - larg, qy0 + 13), (fx + larg + 0.6, qy0 + 13), (fx + larg + 0.6, qy0 + 24 + k % 2 * 2),
                    (fx - larg, qy0 + 25 + k % 2 * 2)])
        c.r(lam, clip(0.45 + 0.35 * (X < fx)), ACO)
        c.m(lam & (Y > qy0 + 22 + k % 2 * 2), "#b8bcc8", 0.6)
    # Arco de serra pendurado.
    ax, ay = qx0 + 54, qy0 + 6
    c.m(traco([(ax - 12, ay + 4), (ax - 12, ay + 26), (ax + 10, ay + 26), (ax + 10, ay + 4), (ax - 12, ay + 4)], 2) &
        ~rect(ax - 10, ay + 6, ax + 9, ay + 25), "#38383c")
    c.m(traco([(ax - 11, ay + 4), (ax - 11, ay + 26)]), "#8c8c90", 0.7)
    c.m(traco([(ax - 10, ay + 24), (ax + 9, ay + 24)]), "#a8a8ac")
    tubo(c, [(ax - 1, ay + 26), (ax - 1, ay + 36)], 1.8, CARVALHO)
    c.r(elip(ax - 1, ay + 2, 1.5, 1.5), 0.6, ACO)
    # Compasso de pontas e macete.
    kx, ky = qx0 + 14, qy0 + 34
    c.m(traco([(kx, ky), (kx - 5, ky + 26)]), "#8c8c90")
    c.m(traco([(kx + 1, ky), (kx + 6, ky + 26)]), "#4a4a56")
    c.r(elip(kx + 0.5, ky, 2.2, 2.2), 0.6, LATAO)
    c.m(traco([(kx - 3, ky + 14), (kx + 4, ky + 14)]), "#a07226")
    mx, my = qx0 + 32, qy0 + 36
    tubo(c, [(mx, my + 4), (mx, my + 30)], 1.1, FREIXO)
    c.r(rect(mx - 7, my - 4, mx + 7, my + 5), clip(0.35 + 0.3 * (Y < my - 1) - 0.2 * (X > mx + 4) + 0.1 * (veio - 0.5)),
        CARVALHO)
    c.m(elip(mx - 7, my, 0.8, 4), "#2a1a0c", 0.7)
    c.r(elip(mx, my - 6, 1.4, 1.4), 0.6, ACO)
    # Alicate e verruma.
    lx, ly = qx0 + 54, qy0 + 46
    c.m(traco([(lx - 1, ly), (lx - 3, ly + 10), (lx - 5, ly + 24)], 2), "#38383c")
    c.m(traco([(lx + 1, ly), (lx + 3, ly + 10), (lx + 4, ly + 24)], 2), "#2a2a2e")
    c.m(traco([(lx - 1, ly + 1), (lx - 3, ly + 10)]), "#8c8c90", 0.7)
    c.r(elip(lx, ly + 8, 1.4, 1.4), 0.6, ACO)
    vx, vy = qx0 + 66, qy0 + 30
    tubo(c, [(vx - 4, vy), (vx + 4, vy)], 1.6, CARVALHO, luz=(0, -1))
    c.m(traco([(vx, vy + 1), (vx, vy + 24)]), "#6c6c70")
    c.m(traco([(vx + 1, vy + 14), (vx + 1, vy + 24)]) & ((Y.astype(int) % 2) == 0), "#2a2a2e")
    c.contornar("#050302", 0.45)
    return c


# ─────────────────────────────── Direita: marionetes e varal de peças ───────────────────────────────
def parede_direita() -> Camada:
    """Régua de cabides com duas marionetes penduradas (uma de colete, uma de madeira crua) e o varal de barbante com
    peças de dedo secando presas por pregadorzinhos."""
    c = Camada()
    veio = ruido(2071, 10, 1)
    yr = 50
    c.r(rect(532, yr, 604, yr + 5), clip(0.48 + 0.25 * (Y == yr) - 0.25 * (Y == yr + 4) + 0.1 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(532, yr + 5, 604, yr + 6), "#050302", 0.6)
    for xp in (546, 584):
        tubo(c, [(xp, yr + 2), (xp + 1, yr + 7)], 1.4, CARVALHO, luz=(0, -1))
    marionete(c, 546, yr + 6, 1.0, rampa(["#0c1418", "#14222a", "#1e323e", "#2a4654", "#385a6a", "#4a7084"]), 2072)
    marionete(c, 584, yr + 6, 0.95, rampa(["#1a1206", "#2c200c", "#443214", "#5c461e", "#76602c"]), 2073)
    # Varal de barbante (catenária) com peças torneadas secando.
    xa, xb, ya = 532, 604, 168
    pts = [(xa + (xb - xa) * t, ya + 8 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 18)]
    c.m(traco(pts), "#8a7c5e", 0.9)
    for xp in (xa, xb):
        c.r(elip(xp, ya, 1.4, 1.4), 0.6, FERRO)
    g = np.random.default_rng(2074)
    for k, t in enumerate(np.linspace(0.12, 0.88, 7)):
        px = xa + (xb - xa) * t
        py = ya + 8 * math.sin(math.pi * t)
        l = 7 + g.uniform(0, 5)
        c.r(rect(px - 1, py - 1, px + 1.5, py + 2), 0.5, FREIXO)                    # pregador
        tubo(c, [(px + 0.3, py + 2.5), (px + 0.3 + g.uniform(-0.6, 0.6), py + 2.5 + l)], 1.3, BUXO, r1=1.0)
        esfera(c, px + 0.3, py + 3 + l, 1.5, BUXO)
        c.p(px + 0.3, py + 2.5 + l * 0.5, "#4a3014")
    c.contornar("#050302", 0.45)
    return c


# ─────────────────────────────── A bancada ───────────────────────────────
def bancada() -> Camada:
    """Bancada de nogueira: tampo grosso de tábuas coladas (com furos de cão, marcas de faca, manchas de cola e um
    risco de esquadro), a ponta esquerda com o torno de face (mordente, fuso de madeira e manípulo), a saia com duas
    gavetas, pés com travessas e a prateleira de baixo com tarugos, blocos e um caixote."""
    c = Camada()
    veio = ruido(2081, 22, 1)
    n_f = ruido(2082, 2)
    xa = BANC_X0
    yt, yf = BANC_TRAS, BANC_FRENTE
    # Pés de trás e a prateleira de baixo (mais escuros, atrás).
    for xp in (xa + 18, 606):
        c.r(rect(xp, yf + 12, xp + 8, 300), clip(0.24 + 0.1 * (X < xp + 2)), NOGUEIRA)
    ysh = 292
    sh = poly([(xa + 16, ysh - 8), (W, ysh - 8), (W, ysh + 2), (xa + 12, ysh + 2)])
    c.r(sh, clip(0.3 + 0.08 * (veio - 0.5) + 0.06 * (Y > ysh - 2)), NOGUEIRA)
    c.r(rect(xa + 12, ysh + 2, W, ysh + 6), clip(0.4 + 0.2 * (Y == ysh + 2)), NOGUEIRA)
    # Na prateleira: feixe de tarugos, blocos e o caixote com peças.
    for k in range(6):
        tubo(c, [(xa + 40, ysh - 3 - (k % 3) * 2.6 - (k // 3) * 1.3), (xa + 110, ysh - 3 - (k % 3) * 2.6 - (k // 3) * 1.3)],
             1.4, FREIXO, luz=(0, -1))
        c.m(elip(xa + 40, ysh - 3 - (k % 3) * 2.6 - (k // 3) * 1.3, 1.3, 1.3), "#c09856")
    c.m(rect(xa + 60, ysh - 10, xa + 62, ysh - 1), "#3a2412")
    for (bx, bw, bh) in ((xa + 130, 16, 10), (xa + 148, 12, 7), (xa + 131, 12, 6)):
        by = ysh - 2 - (10 if bx == xa + 131 else 0)
        c.r(rect(bx, by - bh, bx + bw, by), clip(0.45 + 0.22 * (Y < by - bh + 2) - 0.15 * (X > bx + bw - 2)), CARVALHO)
        c.m(rect(bx, by - bh, bx + 1, by), "#cca068", 0.4)
    cx0 = xa + 200
    cai = rect(cx0, ysh - 22, cx0 + 44, ysh - 1)
    c.r(cai, clip(0.4 + 0.12 * (((Y - (ysh - 22)) % 7) < 1) * -2 + 0.1 * (veio - 0.5)), CARVALHO)
    for xc in (cx0, cx0 + 43):
        c.r(rect(xc, ysh - 22, xc + 2, ysh - 1), 0.62, CARVALHO)
    for k in range(5):
        esfera(c, cx0 + 6 + k * 8, ysh - 23, 2.2, BUXO)
        tubo(c, [(cx0 + 6 + k * 8, ysh - 23), (cx0 + 8 + k * 8, ysh - 30)], 1.3, BUXO)
    # Tampo: superfície em perspectiva (vista de cima) com tábuas coladas.
    top = poly([(xa + 6, yt), (W + 2, yt), (W + 2, yf), (xa, yf)])
    faixa = np.floor((Y - yt) / 3.5)
    tt = 0.52 + 0.1 * hash2(faixa, 1, 2083) + 0.16 * (veio - 0.5) + 0.04 * (n_f - 0.5) + 0.08 * (Y - yt) / (yf - yt)
    c.r(top, clip(tt), NOGUEIRA)
    c.m(top & (((Y - yt) % 3.5) < 0.6), "#1e120a", 0.5)
    c.m(top & (fbm(2084, 6) > 0.7), "#8e603a", 0.22)                                 # gasto do uso
    c.m(top & (fbm(2085, 3) > 0.74) & (ruido(2086, 1.2) > 0.5), "#e8d8a8", 0.14)    # manchas de cola seca
    g = np.random.default_rng(2087)
    for _ in range(18):                                                              # marcas de faca
        x, y = g.uniform(xa + 10, W), g.uniform(yt + 1, yf - 1)
        l = g.uniform(3, 10)
        c.m(traco([(x, y), (x + l, y + g.uniform(-0.6, 0.6))]) & top, "#1e120a", 0.5)
    for xd in range(xa + 30, W, 34):                                                 # furos de cão
        c.m(rect(xd, yf - 3, xd + 3, yf - 1), "#0a0603")
        c.m(rect(xd, yf - 3, xd + 3, yf - 2.5), "#000000", 0.6)
    # Borda da frente do tampo (grossa) e a saia com gavetas.
    c.r(rect(xa, yf, W, yf + 5), clip(0.46 + 0.3 * (Y == yf) + 0.14 * (veio - 0.5) - 0.1 * (Y > yf + 3)), NOGUEIRA)
    c.m(rect(xa, yf, W, yf + 1), "#a07040", 0.5)
    saia = rect(xa + 8, yf + 5, W, yf + 16)
    c.r(saia, clip(0.32 + 0.1 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(xa + 8, yf + 5, W, yf + 6), "#050302", 0.7)
    for (g0, g1) in ((392, 456), (500, 566)):
        gv = rect(g0, yf + 7, g1, yf + 15)
        c.r(gv, clip(0.42 + 0.12 * (Y == yf + 7) - 0.12 * (Y == yf + 14) + 0.1 * (veio - 0.5)), NOGUEIRA)
        c.m(rect(g0 - 1, yf + 6, g1 + 1, yf + 7) | rect(g0 - 1, yf + 6, g0, yf + 16), "#050302", 0.7)
        c.r(elip((g0 + g1) / 2, yf + 11, 2.4, 1.6), 0.55, LATAO)
        c.p((g0 + g1) / 2 - 1, yf + 10, "#fff0b8", 0.8)
    # Pés da frente com a travessa e o espigão encavilhado.
    for xp in (xa + 22, 600):
        pe = rect(xp, yf + 16, xp + 12, BANC_PE)
        c.r(pe, clip(0.42 + 0.24 * (X < xp + 3) - 0.22 * (X > xp + 9) + 0.12 * (ruido(2088, 1, 12) - 0.5)), NOGUEIRA)
        c.m(rect(xp, BANC_PE - 2, xp + 12, BANC_PE), "#0a0603")
        for yc in (yf + 20, 304):
            c.m(elip(xp + 6, yc, 1.2, 1.2), "#1e120a")
            c.p(xp + 5, yc - 1, "#8e603a", 0.7)
    trav = rect(xa + 34, 300, 600, 308)
    c.r(trav, clip(0.36 + 0.22 * (Y == 300) - 0.2 * (Y == 307) + 0.12 * (veio - 0.5)), NOGUEIRA)
    # Torno de face na ponta esquerda: mordente, guias, fuso e o manípulo.
    mx0 = xa - 6
    mord = rect(mx0, yt + 2, mx0 + 14, yf + 26)
    c.r(mord, clip(0.48 + 0.22 * (X < mx0 + 3) - 0.22 * (X > mx0 + 11) + 0.12 * (veio - 0.5)), CARVALHO)
    c.m(rect(mx0, yt + 2, mx0 + 14, yt + 3), "#cca068", 0.5)
    fx, fy = mx0 + 7, yf + 12
    tubo(c, [(fx - 2, fy), (fx + 2, fy)], 4.2, CARVALHO, luz=(-0.6, -0.8))
    for k in range(-3, 4):
        c.m(traco([(fx + k * 1.2 - 1, fy - 4), (fx + k * 1.2 + 1, fy + 4)]) & elip(fx, fy, 4.2, 4.2), "#22160c", 0.5)
    tubo(c, [(fx - 1, fy - 13), (fx + 1, fy + 15)], 1.3, CARVALHO)
    esfera(c, fx - 1, fy - 14, 2.0, CARVALHO)
    esfera(c, fx + 1, fy + 16, 2.0, CARVALHO)
    c.r(rect(mx0 + 1, fy + 8, mx0 + 13, fy + 11), 0.5, FERRO)
    c.contornar("#050302", 0.5)
    return c


# ─────────────────────────────── A forca, a cruzeta e a mão ───────────────────────────────
def forca() -> Camada:
    """Forca de madeira presa na bancada: sapata com cunhas, poste, mão-francesa, braço com espiga e cavilha, o gancho
    de ferro, o cordão e a cruzeta de comando (barra comprida com botões e a barra de través com os ilhéus)."""
    c = Camada()
    veio = ruido(2091, 1, 14)
    veio_h = ruido(2092, 14, 1)
    px = POSTE_X
    ya = 11
    # Sapata e poste.
    c.r(poly([(px - 10, BANC_TRAS + 6), (px + 18, BANC_TRAS + 6), (px + 16, BANC_TRAS), (px - 8, BANC_TRAS)]),
        clip(0.5 + 0.2 * (Y < BANC_TRAS + 2)), NOGUEIRA)
    for xc in (px - 7, px + 13):
        c.r(poly([(xc, BANC_TRAS), (xc + 3, BANC_TRAS), (xc + 2, BANC_TRAS - 3)]), 0.7, CARVALHO)
    poste = rect(px, ya, px + 9, BANC_TRAS + 1)
    c.r(poste, clip(0.44 + 0.26 * (X < px + 2) - 0.26 * (X > px + 6) + 0.14 * (veio - 0.5)), NOGUEIRA)
    c.m(poste & (np.abs(X - px - 4) < 0.5) & (veio > 0.66), "#0e0804", 0.7)
    # Braço.
    braco = rect(450, ya, px + 12, ya + 6)
    c.r(braco, clip(0.46 + 0.3 * (Y == ya) - 0.28 * (Y > ya + 4) + 0.14 * (veio_h - 0.5)), NOGUEIRA)
    c.r(rect(px + 9, ya - 1, px + 13, ya + 7), 0.6, CARVALHO)                       # ponta da espiga
    c.m(elip(px + 4, ya + 3, 1.2, 1.2), "#1e120a")
    c.p(px + 3, ya + 2, "#8e603a", 0.8)
    c.r(elip(452, ya + 3, 2.2, 3.4), clip(0.55 + 0.2 * (X < 452)), NOGUEIRA)       # topo do braço (veio de topo)
    c.m(elip(452, ya + 3, 1, 1.8) & ~elip(452, ya + 3, 0.5, 1), "#2c1a0e", 0.6)
    # Mão-francesa.
    tubo(c, [(px - 30, ya + 6), (px + 1, ya + 38)], 2.6, NOGUEIRA, luz=(-0.4, -0.9))
    c.m(elip(px - 27, ya + 9, 0.8, 0.8) | elip(px - 1, ya + 34, 0.8, 0.8), "#1e120a")
    # Gancho e cordão.
    hx = CRUZ[0]
    c.r(rect(hx - 1, ya + 5, hx + 2, ya + 8), 0.5, FERRO)
    c.m(traco([(hx + 0.5, ya + 8), (hx + 0.5, ya + 11), (hx + 2.5, ya + 12.5), (hx + 2.5, ya + 10)]), "#3a3a46")
    c.m(traco([(hx + 1.5, ya + 11.5), CRUZ]), "#b89c5e")
    # Cruzeta: barra comprida (de um lado a outro da mão) e a de través, com os botões torneados.
    cx, cy = CRUZ
    tubo(c, [(cx - 40, cy + 2), (cx + 40, cy - 1)], 2.0, CARVALHO, luz=(0, -1))
    esfera(c, cx - 41, cy + 2, 2.8, CARVALHO)
    esfera(c, cx + 41, cy - 1, 2.8, CARVALHO)
    tubo(c, [(cx - 8, cy - 8), (cx + 9, cy + 9)], 1.7, CARVALHO)
    esfera(c, cx - 9, cy - 9, 2.2, CARVALHO)
    esfera(c, cx + 10, cy + 10, 2.2, CARVALHO)
    c.m(traco([(cx - 30, cy + 1), (cx + 30, cy - 1)]) & ((X.astype(int) % 5) == 0), "#22160c", 0.5)   # sulcos do torno
    c.r(elip(cx, cy + 0.5, 2.4, 2.4), 0.6, LATAO)
    rebite(c, cx, cy, LATAO)
    for (ex, ey) in OLHOS_CRUZ.values():
        c.m(elip(ex, ey + 2, 1.1, 1.1) & ~elip(ex, ey + 2, 0.4, 0.4), "#c8983c")
    c.contornar("#050302", 0.5)
    return c


# Onde cada fio sai da cruzeta (ilhéus) e onde chega na mão (molde da mão).
OLHOS_CRUZ = {
    "polegar": (CRUZ[0] - 37, CRUZ[1] + 2), "indicador": (CRUZ[0] - 20, CRUZ[1] + 1.4),
    "medio": (CRUZ[0] + 2, CRUZ[1] + 0.5), "anular": (CRUZ[0] + 22, CRUZ[1] - 0.2),
    "minimo": (CRUZ[0] + 37, CRUZ[1] - 0.8), "punho_e": (CRUZ[0] - 8, CRUZ[1] - 8),
    "punho_d": (CRUZ[0] + 9, CRUZ[1] + 9),
}

# Os raios dos dedos: (base do metacarpo, cabeça do metacarpo, fim da falange proximal, média, distal), espessura e
# flexão por peça (as peças flexionadas ficam um pouco mais escuras: viram a face para longe da luz).
DEDOS = {
    "indicador": ([(-9, -23), (-13.5, -61), (-15.5, -88), (-16.5, -103), (-17, -114)], 1.0, (0, 0, 0)),
    "medio": ([(-1.5, -24), (-3.5, -64), (-4, -92), (-4, -109), (-4, -121)], 1.05, (0, 0, 0)),
    "anular": ([(5, -24), (6.5, -61), (9, -87), (10.5, -100), (11.5, -109)], 0.98, (0, -0.05, -0.09)),
    "minimo": ([(11.5, -22), (15.5, -55), (19, -74), (21, -84), (22, -91)], 0.88, (-0.03, -0.08, -0.12)),
    "polegar": ([(-13, -14), (-26, -32), (-33, -46), (-36, -58)], 1.04, (0, 0, -0.03)),
}


def peca(c: Camada, a, b, rb, rm, rh, cores=BUXO, base: float = 0.0, ponta: bool = False) -> np.ndarray:
    """Uma peça torneada da marionete (metacarpo ou falange) de a (base) até b (cabeça): base alargada com a fenda do
    garfo, corpo com cintura, cabeça alargada (o côndilo), dois sulcos do torno com o filete de luz e o veio da
    madeira correndo ao longo da peça. Devolve a máscara."""
    ax, ay = a
    bx, by = b
    vx, vy = bx - ax, by - ay
    L = math.hypot(vx, vy) or 1.0
    ux, uy = vx / L, vy / L

    def em(t):
        return ax + vx * t, ay + vy * t

    m = tubo(c, [a, em(0.2)], rb, cores, r1=rm * 0.8, base=base)
    m |= tubo(c, [em(0.2), em(0.5)], rm * 0.8, cores, r1=rm * 0.74, base=base)
    m |= tubo(c, [em(0.5), em(0.8)], rm * 0.74, cores, r1=rm * 0.82, base=base)
    m |= tubo(c, [em(0.8), b], rm * 0.82, cores, r1=rh, base=base)
    t = ((X + 0.5 - ax) * ux + (Y + 0.5 - ay) * uy) / L
    dp = (X + 0.5 - ax) * (-uy) + (Y + 0.5 - ay) * ux
    # Veio ao longo da peça.
    vei = np.sin(dp * 2.3 + 1.7 * ruido(2101, 3)) > 0.84
    c.m(m & vei & (t > 0.12) & (t < 0.9), "#6a4a20", 0.28)
    # Sulcos do torno (perto das duas pontas) com o filete claro logo depois.
    if L > 9:
        for t0 in (0.2, 0.8):
            c.m(m & (np.abs(t - t0) * L < 0.55), "#3a2410", 0.55)
            c.m(m & (np.abs(t - t0 - 1.1 / L) * L < 0.5) & (dp < rm * 0.2), "#f8e4b4", 0.4)
    if ponta:
        # Ilhó de latão na ponta (o fio do dedo prende aqui).
        ox, oy = bx + ux * (rh + 1.4), by + uy * (rh + 1.4)
        c.m(elip(ox, oy, 1.4, 1.4) & ~elip(ox, oy, 0.6, 0.6), "#c8983c")
        c.p(ox - 0.6, oy - 0.8, "#fff0b8", 0.8)
    return m


def junta(c: Camada, x, y, ux, uy, r) -> None:
    """Uma articulação vista de frente: a emenda escura entre as duas peças (com o filete claro da quina) e as duas
    cabeças do pino de latão saindo pelos lados (o eixo da dobradiça corre de um lado ao outro do dedo)."""
    nx, ny = -uy, ux
    c.m(traco([(x - nx * r * 0.95, y - ny * r * 0.95), (x + nx * r * 0.95, y + ny * r * 0.95)]), "#2a1808", 0.6)
    c.m(traco([(x - nx * r * 0.8 - ux, y - ny * r * 0.8 - uy), (x + nx * r * 0.8 - ux, y + ny * r * 0.8 - uy)]),
        "#f8e4b4", 0.3)
    for sg in (-1, 1):
        px, py = x + sg * nx * (r + 0.4), y + sg * ny * (r + 0.4)
        c.m(elip(px, py, 1.1, 1.1), "#5a3c10")
        c.p(px - 0.3, py - 0.4, "#f2d47c")


def mao() -> tuple[Camada, dict]:
    """A grande mão de marionete (direita, palma para a frente, polegar à esquerda): antebraço torneado com a virola de
    latão e os ilhéus dos fios do punho, a cinta de couro rebitada, o carpo entalhado num bloco só (os oito ossinhos
    riscados a goiva), e os raios dos cinco dedos como peças torneadas com pinos de latão.
    Devolve (albedo, pontos de amarração dos fios)."""
    c = Camada()
    s = MAO[2]
    # Antebraço torneado (atrás de tudo): estreita para baixo, dois sulcos e a ponta arredondada.
    tubo(c, [P(1, 2), P(1, 21)], 6.6 * s, BUXO, r1=5.6 * s, luz=(-0.75, -0.25))
    for yy in (9, 16):
        q = P(1, yy)
        lar = (6.6 - 1.0 * yy / 21) * s
        c.m(rect(q[0] - lar, q[1], q[0] + lar, q[1] + 1), "#4a3014", 0.7)
        c.m(rect(q[0] - lar + 1, q[1] + 1, q[0] + 2, q[1] + 2), "#f8e4b4", 0.35)
    vei = (np.sin((X - P(1, 0)[0]) * 1.3 + 2 * ruido(2102, 2, 6)) > 0.8) & (Y > P(1, 4)[1])
    c.m(vei & elip(P(1, 12)[0], P(1, 12)[1], 5.8 * s, 10 * s), "#6a4a20", 0.25)
    # Virola de latão no punho, com rebites, e os ilhéus laterais.
    tubo(c, [P(1, 0), P(1, 5)], 7.4 * s, LATAO, luz=(-0.75, -0.25))
    c.m(rect(P(-6, 0)[0], P(1, 0)[1], P(8, 0)[0], P(1, 0)[1] + 1), "#fff0b8", 0.35)
    for k in range(-2, 3):
        rebite(c, P(1 + k * 2.6, 2.5)[0], P(1, 2.5)[1], LATAO)
    olhos = {"punho_e": P(-7.8, 3), "punho_d": P(9.8, 3)}
    for (ox, oy) in olhos.values():
        c.m(elip(ox, oy, 1.5, 1.5) & ~elip(ox, oy, 0.6, 0.6), "#c8983c")
    # Carpo: um bloco entalhado (elipsoide achatado) com os oito ossinhos riscados.
    cq = P(1, -12.5)
    rx, ry = 14.5 * s, 10.5 * s
    nx, ny = (X + 0.5 - cq[0]) / rx, (Y + 0.5 - cq[1]) / ry
    d2 = nx ** 2 + (ny * (1 + 0.15 * nx)) ** 2
    blo = (d2 <= 1) & (Y < P(0, -1)[1])
    nz = np.sqrt(np.clip(1 - d2, 0, 1))
    lamb = np.clip(-0.55 * nx - 0.5 * ny + 0.68 * nz, 0, 1)
    c.r(blo, clip(0.1 + 0.85 * lamb ** 1.05 - 0.1 * d2 ** 3 + 0.05 * (ruido(2103, 2) - 0.5)), BUXO)
    sulco = np.zeros((H, W), bool)
    yrow = cq[1] + 0.5 * s
    sulco |= np.abs(Y - (yrow + 1.5 * nx * s)) < 0.55
    for xs_ in (-9, -2, 5, 11):                                                      # fileira distal
        sulco |= (np.abs(X - P(xs_, 0)[0] - (Y - yrow) * 0.2) < 0.55) & (Y < yrow)
    for xs_ in (-7, 0, 7):                                                           # fileira proximal
        sulco |= (np.abs(X - P(xs_, 0)[0] + (Y - yrow) * 0.15) < 0.55) & (Y > yrow)
    sulco &= blo & (d2 < 0.86)
    c.m(sulco, "#3a2410", 0.75)
    c.m(np.roll(sulco, 1, 1) & blo & ~sulco & (lamb > 0.4), "#f8e4b4", 0.35)
    c.m(elip(P(12, -7)[0], P(12, -7)[1], 3 * s, 2.6 * s) & blo, "#ecce90", 0.25)   # o pisiforme saltado
    # Cinta de couro rebitada entre o carpo e a virola.
    a, b = P(-9.5, -2), P(12, -2)
    cinta = rect(a[0], a[1] - 2.2, b[0], a[1] + 2.2)
    cour = rampa(["#1e0c06", "#34160a", "#4e2412", "#6a341c", "#864628", "#a05e38"])
    c.r(cinta, clip(0.45 + 0.3 * (Y < a[1] - 1) - 0.22 * (Y > a[1] + 1.2) + 0.05 * ((X.astype(int) % 2) == 0)), cour)
    ponto = (X.astype(int) % 3) == 0
    for yl in (a[1] - 1.4, a[1] + 1.2):
        c.m(cinta & (np.abs(Y - yl) < 0.5) & ponto, "#e0b050", 0.7)
    for xr in (a[0] + 3, b[0] - 4, (a[0] + b[0]) / 2):
        rebite(c, xr, a[1] - 0.5, LATAO)
    # Palma de couro (atrás dos ossinhos): pele costurada no carpo, presa nos colos dos metacarpos e na membrana do
    # polegar, com o pesponto dourado na borda e os vincos do couro.
    contorno = [(-13, -18), (-20, -24), (-26, -33), (-22, -40), (-16, -52), (-13.5, -57), (-8.5, -59.5), (-3.5, -61),
                (1.5, -59.5), (6.5, -58), (11, -55.5), (15.5, -51), (17.5, -40), (16.5, -27), (14, -18)]
    pal = poly([P(*q) for q in contorno])
    cq = P(0, -38)
    nx, ny = (X + 0.5 - cq[0]) / (20 * s), (Y + 0.5 - cq[1]) / (24 * s)
    lamb = np.clip(-0.5 * nx - 0.45 * ny + 0.7 * np.sqrt(np.clip(1 - nx ** 2 - ny ** 2, 0, 1)), 0, 1)
    cour_p = rampa(["#180a04", "#2a1208", "#3e1c0e", "#542a16", "#6c3a20", "#86502e", "#9c6640"])
    c.r(pal, clip(0.12 + 0.8 * lamb + 0.06 * (ruido(2104, 2) - 0.5)), cour_p)
    borda = pal & ~(np.roll(pal, 2, 0) & np.roll(pal, -2, 0) & np.roll(pal, 2, 1) & np.roll(pal, -2, 1))
    c.m(borda & ((X.astype(int) + Y.astype(int)) % 3 == 0), "#e0b050", 0.75)
    for (a_, b_) in (((-20, -30), (2, -46)), ((-12, -24), (14, -40)), ((-6, -30), (-2, -50))):
        c.m(traco([P(*a_), P((a_[0] + b_[0]) / 2 + 2, (a_[1] + b_[1]) / 2 + 2), P(*b_)]) & pal, "#180a04", 0.45)
    c.m(pal & (fbm(2105, 3) > 0.7), "#9c6640", 0.18)
    # Dedos: da ponta para a base, para a cabeça de cada peça ficar por cima da base da seguinte.
    fios = dict(olhos)
    juntas = []
    for nome, (pts, k, flex) in DEDOS.items():
        n = len(pts)
        q = [P(*p) for p in pts]
        perfis = []
        for i in range(n - 1):
            rm = (3.0 if i == 0 else 2.9 - 0.5 * (i - 1)) * k * s
            rb = rm * (1.1 if i == 0 else 1.18)
            rh = rm * (1.1 if i < n - 2 else 1.02)
            perfis.append((rb, rm, rh))
        for i in range(n - 2, -1, -1):
            rb, rm, rh = perfis[i]
            fl = flex[i - 1] if i >= 1 else 0.0
            peca(c, q[i], q[i + 1], rb, rm, rh, base=fl, ponta=(i == n - 2))
            if i >= 1:
                dx_, dy_ = q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]
                L_ = math.hypot(dx_, dy_) or 1.0
                juntas.append((q[i], dx_ / L_, dy_ / L_, perfis[i - 1][2]))
        dx, dy = q[-1][0] - q[-2][0], q[-1][1] - q[-2][1]
        L = math.hypot(dx, dy)
        rh = perfis[-1][2]
        fios[nome] = (q[-1][0] + dx / L * (rh + 1.4), q[-1][1] + dy / L * (rh + 1.4))
    for (q, ux, uy, r) in juntas:
        junta(c, q[0], q[1], ux, uy, r)
    c.contornar("#1a0e04", 0.75)
    return c, fios


def fios(amarra: dict) -> tuple[Camada, Camada]:
    """Os fios de linho: da cruzeta às pontas dos dedos e aos ilhéus do punho (com a barriga leve do peso), e por
    dentro os fios dos "tendões", que correm pela palma de cada dedo passando por ilhoses até o antebraço.
    Devolve (fios de cima, tendões)."""
    c, t = Camada(), Camada()
    for nome, (ex, ey) in OLHOS_CRUZ.items():
        ex, ey = ex, ey + 2
        bx, by = amarra[nome]
        pts = []
        for u in np.linspace(0, 1, 24):
            pts.append((ex + (bx - ex) * u + 0.6 * math.sin(math.pi * u), ey + (by - ey) * u))
        c.m(traco(pts), "#dcc07e", 0.65)
        c.m(traco([(p[0] + 1, p[1]) for p in pts]), "#5a4a2a", 0.25)
    # Tendões: do ilhó perto da ponta de cada dedo, pela palma, até o antebraço (convergem no punho).
    for nome, (pts, k, _f) in DEDOS.items():
        q = [P(*p) for p in pts]
        lado = 1.4 * MAO[2]
        trilha = []
        for i in range(len(q) - 1, 0, -1):
            mx, my = (q[i][0] + q[i - 1][0]) / 2, (q[i][1] + q[i - 1][1]) / 2
            trilha.append((mx + lado * 0.5, my))
        trilha.append(P(1 + (pts[0][0] - 1) * 0.3, -6))
        trilha.append(P(1 + (pts[0][0] - 1) * 0.1, 19))
        t.m(traco(trilha), "#c8a860", 0.45)
        for (ix, iy) in trilha[-3:-2]:
            t.m(elip(ix, iy, 1.0, 1.0) & ~elip(ix, iy, 0.35, 0.35), "#a07226")
    return c, t


# ─────────────────────────────── Objetos da bancada e a lamparina ───────────────────────────────
def aparas(c: Camada, seed: int, area, n: int, s: float = 1.0) -> None:
    """Aparas de plaina: caracóis claros de madeira (espiral aberta com a borda escura)."""
    g = np.random.default_rng(seed)
    x0, y0, x1, y1 = area
    for _ in range(n):
        cx, cy = g.uniform(x0, x1), g.uniform(y0, y1)
        r0 = g.uniform(1.2, 2.4) * s
        a0 = g.uniform(0, 6.28)
        dx = g.uniform(2.5, 5) * s * (1 if g.random() < 0.5 else -1)
        pts = [(cx + dx * a / 7 + math.cos(a0 + a) * r0 * (0.5 + a / 14), cy + math.sin(a0 + a) * r0 * 0.5)
               for a in np.linspace(0, 7, 16)]
        c.m(traco(pts), "#c8a060", 0.8)
        c.m(traco([(p[0], p[1] - 0.6) for p in pts[::3]]), "#f0d8a0", 0.5)


def objetos_bancada() -> tuple[Camada, Camada]:
    """Tudo o que está no tampo: carretéis de linho, o pote de cola com pincel e o banho-maria de latão, a lata de
    pinos, as peças soltas de dedo (uma serrada ao meio e colada no grampo, com a cola escorrendo), formões, o serrote
    de costas, a verruma, aparas, e a lamparina de latão com manga de vidro. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    yt, yf = BANC_TRAS, BANC_FRENTE
    # Carretéis de linho (três, de tamanhos diferentes) e um fio solto atravessando a bancada.
    carretel(c, 330, 230, 4.2, 11, LINHO_F)
    carretel(c, 342, 226, 3.4, 9, rampa(["#3a1a10", "#5a2a18", "#7c3c22", "#9c5434", "#b86a44"]))
    carretel(c, 354, 233, 3.0, 8, LINHO_F)
    c.m(traco([(357, 230), (372, 233), (392, 232), (402, 234)]), "#b89c5e", 0.7)
    # Pote de cola (barro esmaltado de verde) com o pincel, e o banho-maria de latão.
    px, pb = 384, 230
    pote = poly([(px - 6, pb - 11), (px + 6, pb - 11), (px + 7, pb - 3), (px + 5, pb), (px - 5, pb), (px - 7, pb - 3)])
    c.r(pote, clip(0.35 + 0.45 * np.clip((px - 1 - X) / 6, -1, 1) * 0.6 + 0.15 * (Y < pb - 8)), VERDE)
    c.m(pote & (np.abs(X - px + 3) < 0.6) & (Y < pb - 4), "#a8c090", 0.45)
    c.r(elip(px, pb - 11, 6, 1.6), 0.25, VERDE)
    c.m(elip(px, pb - 11, 4.8, 1.1), "#c8a868", 0.9)                                 # a cola âmbar
    c.m(pote & (Y < pb - 7) & ((X == px + 4) | (X == px - 2)) & (Y > pb - 11), "#d8b470", 0.6)  # escorridos
    tubo(c, [(px + 1, pb - 11), (px + 6, pb - 26)], 0.9, CARVALHO)
    c.r(rect(px + 0.5, pb - 14, px + 3, pb - 11), 0.5, LATAO)
    bx, bb = 402, 229
    c.r(rect(bx - 7, bb - 9, bx + 7, bb), clip(0.25 + 0.6 * np.cos(((X - bx + 7) / 14 - 0.35) * math.pi)), LATAO)
    c.r(elip(bx, bb - 9, 7, 1.6), 0.4, LATAO)
    c.r(rect(bx - 5, bb - 13, bx + 5, bb - 9), clip(0.3 + 0.5 * np.cos(((X - bx + 5) / 10 - 0.35) * math.pi)), ACO)
    c.m(elip(bx, bb - 13, 4, 1), "#c8a868")
    tubo(c, [(bx + 7, bb - 6), (bx + 13, bb - 8)], 0.8, ACO)
    # Lata de pinos.
    lx, lb = 420, 234
    c.r(rect(lx - 5, lb - 4, lx + 5, lb), clip(0.3 + 0.55 * np.cos(((X - lx + 5) / 10 - 0.35) * math.pi)), ACO)
    c.r(elip(lx, lb - 4, 5, 1.4), 0.3, ACO)
    for k in range(9):
        c.p(lx - 3 + (k * 7) % 7, lb - 4.4 + (k % 2) * 0.6, "#e6c066")
    for k in range(4):
        c.p(lx + 7 + k * 2, lb - 0.5 - (k % 2), "#e6c066")
    # Peças soltas de dedo: três falanges e um metacarpo deitados na frente da mão.
    peca(c, (436, 232), (452, 233.5), 2.4, 1.8, 2.3)
    peca(c, (458, 230), (468, 229), 2.0, 1.5, 1.9)
    peca(c, (437, 227), (446, 226.5), 1.8, 1.4, 1.7)
    # O metacarpo serrado ao meio, colado e preso no grampo (sargento) de ferro, com a cola escorrendo.
    gx, gy = 508, 230
    peca(c, (gx - 14, gy), (gx - 1, gy - 0.5), 2.6, 2.0, 2.0)
    peca(c, (gx + 0.5, gy - 0.5), (gx + 14, gy - 1), 2.2, 2.0, 2.6)
    c.m(rect(gx - 1, gy - 3, gx + 0.6, gy + 2.5), "#2a1808")
    c.m(elip(gx, gy + 2.5, 1.2, 0.8) | rect(gx - 0.4, gy + 1, gx + 0.6, gy + 3.5), "#f0dca0", 0.85)
    cl = rect(gx - 3, gy - 9, gx + 3, gy - 6) | rect(gx - 3, gy - 9, gx - 1, gy + 5) | rect(gx - 3, gy + 3, gx + 3, gy + 5)
    c.r(cl, clip(0.45 + 0.3 * (Y < gy - 7) + 0.15 * (X < gx - 2)), ACO)
    tubo(c, [(gx + 2, gy - 6), (gx + 2, gy - 3)], 0.8, ACO)
    tubo(c, [(gx - 2, gy - 11), (gx + 6, gy - 11)], 0.7, ACO, luz=(0, -1))
    # Formões deitados com o cabo para fora da borda.
    for (fx, fy, l) in ((446, yf - 1, 24), (466, yf + 0.5, 20)):
        tubo(c, [(fx, fy), (fx + l * 0.55, fy - 1)], 1.7, CARVALHO, r1=1.4, luz=(-0.3, -0.95))
        c.r(rect(fx + l * 0.55, fy - 2.6, fx + l * 0.55 + 2, fy + 0.6), 0.6, LATAO)
        lam = poly([(fx + l * 0.55 + 2, fy - 2), (fx + l, fy - 2.4), (fx + l + 1, fy - 1), (fx + l * 0.55 + 2, fy)])
        c.r(lam, clip(0.4 + 0.4 * (Y < fy - 1.4)), ACO)
        c.m(lam & (X > fx + l - 3), "#d4d4d8", 0.6)
    # Serrote de painel deitado (lâmina que afina para a ponta, com os dentes travados, o brilho do aço e um ponto de
    # ferrugem; cabo fechado de faia com o furo da mão e os dois parafusos de latão).
    tx, ty, hx, hy = 520, 228.5, 570, 231.5
    lam = poly([(tx, ty - 1.6), (hx, hy - 4.5), (hx, hy + 2.5), (tx, ty + 1.4)])
    t_ = np.clip((X - tx) / (hx - tx), 0, 1)
    borda_sup = ty - 1.6 + (hy - 4.5 - ty + 1.6) * t_
    c.r(lam, clip(0.42 + 0.35 * (Y < borda_sup + 1.5) + 0.08 * ruido(2111, 3) + 0.1 * np.sin(X * 0.25)), ACO)
    c.m(lam & (fbm(2112, 4) > 0.72), "#5a3a20", 0.35)
    borda_inf = ty + 1.4 + (hy + 2.5 - ty - 1.4) * t_
    dentes = (np.abs(Y - borda_inf - 0.6) < 0.6) & (X >= tx) & (X < hx) & ((X.astype(int) % 2) == 0)
    c.m(dentes, "#8c8a84")
    cabo = poly([(hx - 1, hy - 6), (hx + 9, hy - 8), (hx + 14, hy - 2), (hx + 10, hy + 4), (hx - 1, hy + 3.5)])
    furo = elip(hx + 7, hy - 1.5, 2.2, 2.6)
    c.r(cabo & ~furo, clip(0.45 + 0.25 * (Y < hy - 3) - 0.2 * (X > hx + 11) + 0.1 * ruido(2113, 2)), CARVALHO)
    c.m(furo, "#0e0804", 0.9)
    for (rx, ry) in ((hx + 1, hy - 3), (hx + 1, hy + 1)):
        rebite(c, rx, ry, LATAO)
    # Verruma e a régua de dobrar meio aberta, na frente dos carretéis.
    tubo(c, [(470, 226), (478, 225)], 1.2, CARVALHO, luz=(0, -1))
    c.m(traco([(474, 226), (474, 222)]), "#6c6c70")
    reg = poly([(336, 234), (366, 233.2), (366, 235.4), (336, 236.2)])
    c.r(reg, 0.62, BUXO)
    c.m(reg & ((X.astype(int) % 3) == 0), "#4a3014", 0.6)
    c.r(elip(351, 234.6, 1.0, 1.0), 0.6, LATAO)
    aparas(c, 2114, (360, yt + 2, 590, yf - 1), 22, 0.9)
    # A lamparina de latão: pé, haste, reservatório de vidro com óleo, colar com o botão do pavio, manga e chama.
    fx, fy = LAMP
    yb = 233
    c.r(elip(fx, yb, 8, 2), clip(0.35 + 0.3 * (Y < yb)), LATAO)
    c.r(rect(fx - 6, yb - 3, fx + 7, yb), clip(0.25 + 0.6 * np.cos(((X - fx + 6) / 13 - 0.35) * math.pi)), LATAO)
    c.r(rect(fx - 1.5, yb - 9, fx + 2.5, yb - 3), clip(0.3 + 0.5 * (X < fx)), LATAO)
    esfera(c, fx + 0.5, yb - 6, 2.4, LATAO)
    res = elip(fx + 0.5, yb - 14, 7, 5.2)
    c.r(res, clip(0.35 + 0.35 * (X < fx - 2)), VIDRO, a=0.8)
    c.m(res & (Y > yb - 13), "#a08440", 0.55)                                       # o óleo
    c.p(fx - 3, yb - 16, "#e8f4ec")
    c.p(fx - 3, yb - 15, "#e8f4ec", 0.6)
    c.r(rect(fx - 4, yb - 21, fx + 5, yb - 18), clip(0.4 + 0.4 * (Y == yb - 21)), LATAO)
    for xg in range(fx - 3, fx + 5, 2):
        c.p(xg, yb - 19, "#4e320e")
    tubo(c, [(fx + 5, yb - 19.5), (fx + 8, yb - 19.5)], 1.0, LATAO, luz=(0, -1))      # botão do pavio
    manga = elip(fx + 0.5, yb - 28, 3.6, 6.4) | rect(fx - 1.2, yb - 40, fx + 2.2, yb - 30)
    c.m(manga, "#d8ecf0", 0.18)
    c.m(manga & (np.abs(X - fx + 1.6) < 0.6), "#ffffff", 0.35)
    c.m(rect(fx - 1.2, yb - 41, fx + 2.2, yb - 40), "#e8f4f4", 0.35)
    acesa = PERIODO != "manha"
    if acesa:
        e.m(elip(fx + 0.5, LAMP[1] + 0.5, 1.6, 3.6), "#ff8a2a")
        e.m(elip(fx + 0.5, LAMP[1] + 1.2, 1.0, 2.2), "#ffd26a")
        e.m(elip(fx + 0.5, LAMP[1] + 1.8, 0.5, 1.0), "#ffffff")
        e.m(manga, "#ffb060", 0.12)
    else:
        c.m(rect(fx, yb - 24, fx + 1.5, yb - 22), "#1a1008")
    c.contornar("#050302", 0.45)
    return c, e


# ─────────────────────────────── Assoalho e primeiro plano ───────────────────────────────
def chao() -> Camada:
    """Assoalho de tábuas que fogem para o fundo (junta, emenda de topo, pregos, veio, nó), aparas espalhadas e um
    carretel caído com o fio desenrolando."""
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
    sd = hash2(tab, 7, 2121) * 3
    seg = np.floor(prof / 5 + sd)
    fs = (prof / 5 + sd) - seg
    passo = 2600.0 / dy ** 2 / 5
    emenda = fs < passo * 1.2
    prego = (fs >= passo * 1.2) & (fs < passo * 2.6) & ((np.abs(fr - 0.22) < 0.9 / larg_px) | (np.abs(fr - 0.78) < 0.9 / larg_px))
    base = 0.4 + 0.18 * hash2(tab, seg, 2122)
    veio = 0.07 * np.sin((fr * 5 + hash2(tab, seg, 2123) * 6) * math.pi * 2 + 3 * ruido(2124, 6))
    no = np.exp(-(((fr - hash2(tab, seg, 2125)) * larg_px / 1.6) ** 2 + ((fs - 0.5) / (passo * 2.5)) ** 2)) * (hash2(tab, seg, 2126) > 0.7)
    v = base + veio - 0.25 * no - 0.16 * np.clip((CHAO_Y + 8 - Y) / 8, 0, 1) + 0.1 * (fr < 2.0 / larg_px)
    c.r(m & ~junta & ~emenda, clip(v - 0.06), CARVALHO)
    c.m(m & junta, "#140c06")
    c.m(m & emenda & ~junta, "#22140a", 0.85)
    c.m(m & prego & ~junta, "#131318")
    c.m(m & (fbm(2127, 10) > 0.68), "#0a0604", 0.25)                                 # sujeira e óleo
    aparas(c, 2128, (300, 300, 640, 352), 22, 1.4)
    aparas(c, 2129, (170, 270, 300, 300), 6, 1.1)
    # Carretel caído e o fio desenrolando no chão.
    cx, cy = 262, 318
    tubo(c, [(cx - 6, cy), (cx + 6, cy + 1)], 3.4, LINHO_F, luz=(-0.2, -1))
    c.r(elip(cx - 6, cy, 1.6, 4.6), 0.5, CARVALHO)
    c.r(elip(cx + 6, cy + 1, 1.6, 4.6), 0.65, CARVALHO)
    c.m(elip(cx + 6, cy + 1, 0.6, 1.4), "#140a04")
    c.m(traco([(cx + 6, cy + 4), (cx + 16, cy + 8), (cx + 30, cy + 7), (cx + 44, cy + 12), (cx + 60, cy + 11)]),
        "#b89c5e", 0.7)
    c.contornar("#050302", 0.4)
    return c


def cavalete() -> Camada:
    """O cavalete de pernas abertas no assoalho com a tábua em cima, a plaina de madeira (corpo, punho, ferro e cunha)
    deitada nela, a tábua presa por um grampo e as aparas caindo; ao lado, o rolo de corda."""
    c = Camada()
    veio = ruido(2161, 14, 1)
    x0, x1, yt = 150, 252, 286
    # Pernas de trás (mais escuras), viga e pernas da frente.
    for xp in (x0 + 8, x1 - 8):
        tubo(c, [(xp, yt + 2), (xp + 7, yt + 30)], 2.0, NOGUEIRA, base=-0.2)
    c.r(rect(x0, yt, x1, yt + 6), clip(0.42 + 0.25 * (Y < yt + 2) - 0.2 * (Y > yt + 4) + 0.12 * (veio - 0.5)), NOGUEIRA)
    for xp in (x0 + 8, x1 - 8):
        tubo(c, [(xp, yt + 3), (xp - 7, yt + 36)], 2.4, NOGUEIRA)
        c.m(elip(xp, yt + 3, 1, 1), "#120a06")
    c.r(rect(x0 + 2, yt + 22, x0 + 14, yt + 25), 0.35, NOGUEIRA)
    c.r(rect(x1 - 14, yt + 22, x1 - 2, yt + 25), 0.35, NOGUEIRA)
    # A tábua em cima (vista um pouco de cima) com o topo de veio.
    tab = poly([(x0 - 14, yt - 7), (x1 + 12, yt - 6), (x1 + 12, yt - 1), (x0 - 14, yt - 2)])
    c.r(tab, clip(0.5 + 0.12 * (veio - 0.5) + 0.12 * (Y < yt - 5)), FREIXO)
    c.r(rect(x0 - 14, yt - 2, x1 + 12, yt + 0.5), 0.3, FREIXO)
    c.r(elip(x0 - 14, yt - 3, 1.2, 2.6), 0.6, FREIXO)
    # A plaina: corpo de faia, punho de trás, botão da frente, ferro e cunha.
    px, py = 198, yt - 7
    corpo = rect(px - 14, py - 5, px + 14, py)
    c.r(corpo, clip(0.4 + 0.25 * (Y < py - 3) - 0.15 * (X > px + 11) + 0.1 * (veio - 0.5)), CARVALHO)
    c.m(rect(px - 14, py - 5, px + 14, py - 4), "#cca068", 0.5)
    tubo(c, [(px + 6, py - 5), (px + 11, py - 13), (px + 13, py - 12)], 1.6, CARVALHO)
    esfera(c, px - 10, py - 7, 2.4, CARVALHO)
    c.r(poly([(px - 2, py - 5), (px + 1, py - 13), (px + 3, py - 13), (px + 1, py - 5)]), clip(0.5 + 0.3 * (X < px + 1)), ACO)
    c.r(poly([(px + 1, py - 5), (px + 3, py - 11), (px + 5, py - 11), (px + 4, py - 5)]), 0.45, CARVALHO)
    pts = [(px - 3 - k * 1.4, py - 6 - math.sin(k * 0.8) * 2.5) for k in range(7)]
    c.m(traco(pts), "#e0c080", 0.9)
    aparas(c, 2162, (x0 - 6, yt - 8, x1, yt - 2), 5, 1.0)
    # Grampo de ferro segurando a tábua na viga.
    gx = x1 - 22
    c.r(rect(gx, yt - 9, gx + 3, yt + 9), clip(0.4 + 0.3 * (X == gx)), ACO)
    c.r(rect(gx - 4, yt - 9, gx + 3, yt - 7), 0.5, ACO)
    c.r(rect(gx - 4, yt + 7, gx + 3, yt + 9), 0.5, ACO)
    tubo(c, [(gx - 3, yt + 9), (gx - 3, yt + 15)], 0.8, ACO)
    # Rolo de corda no chão.
    for k in range(5):
        c.m(elip(110, 300 - k * 1.6, 15 - k * 0.6, 4.2 - k * 0.2) & ~elip(110, 300 - k * 1.6, 11 - k * 0.6, 2.6),
            "#8a7c5e" if k % 2 else "#5e5440")
        c.m(elip(110, 299 - k * 1.6, 13 - k * 0.6, 3.4) & ~elip(110, 299 - k * 1.6, 12 - k * 0.6, 3.0), "#b0a07a", 0.5)
    c.m(elip(110, 293, 7, 1.6), "#1a160e")
    c.contornar("#050302", 0.45)
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocados): o tampo redondo de um banquinho embaixo à esquerda e a borda de um caixote de
    peças embaixo à direita, com um carretel."""
    c = Camada()
    c.r(elip(70, 356, 70, 16), clip(0.42 + 0.2 * (Y < 346) + 0.1 * ruido(2141, 8, 1)), NOGUEIRA)
    c.r(rect(30, 360, 44, 372), 0.3, NOGUEIRA)
    c.r(poly([(560, 334), (660, 328), (660, 372), (556, 372)]), clip(0.36 + 0.2 * (Y < 337) + 0.08 * ruido(2142, 8, 1)),
        CARVALHO)
    c.r(rect(556, 334, 660, 337), 0.7, CARVALHO)
    for k in range(4):
        esfera(c, 578 + k * 14, 330, 4, BUXO)
    carretel(c, 630, 330, 5, 12, LINHO_F)
    return c


# ─────────────────────────────── Luz ───────────────────────────────
def feixe_janela(trans: np.ndarray, desl: float, L: float) -> np.ndarray:
    """Feixe volumétrico da janela: as vidraças arrastadas na direção do sol até o tampo da bancada (com a sombra do
    caixilho dentro do feixe)."""
    acc = np.zeros((H, W), np.float32)
    x0, y0, x1, y1 = JANELA
    so = np.zeros((H, W), np.float32)
    so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
    passos = 48
    dyt = (BANC_TRAS + L) - (y0 + y1) / 2
    for k in range(1, passos + 1):
        q = k / passos
        sx, sy = int(round(desl * q)), int(round(dyt * q))
        acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 3) * (1 - q) ** 1.1 / passos * 4.0
    acc[:TETO_Y + 2] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 8)[:, :, 0]


def mancha_janela(trans: np.ndarray, desl: float, L: float) -> np.ndarray:
    """O recorte de luz das vidraças que cai no tampo e no chão (o caixilho vira sombra em cruz de ripas)."""
    x0, y0, x1, y1 = JANELA
    out = np.zeros((H, W), np.float32)
    so = np.zeros((H, W), np.float32)
    so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
    # Achatado (o tampo é quase horizontal): esmaga a altura do vão.
    sx = int(round(desl))
    alvo = BANC_TRAS + L - 6
    peq = Image.fromarray((so[y0:y1, x0:x1] * 255).astype(np.uint8)).resize((int((x1 - x0) * 1.5), 14), Image.BILINEAR)
    pa = np.asarray(peq, np.float32) / 255
    ys, xs = int(alvo), int(x0 + sx - (x1 - x0) * 0.25)
    h, w = pa.shape
    ya0, xa0 = max(0, ys), max(0, xs)
    ya1, xa1 = min(H, ys + h), min(W, xs + w)
    out[ya0:ya1, xa0:xa1] = pa[ya0 - ys:ya1 - ys, xa0 - xs:xa1 - xs]
    return desfocar(ampliar(out[:, :, None]), 2.5)[:, :, 0]


def montar() -> Image.Image:
    P_ = PERIODO
    cfg = {
        "manha": dict(amb="#8a9ab8", k_amb=0.6, sol="#dfeaff", k_sol=1.0, k_feixe=0.55, desl=150, L=8,
                      k_lamp=0.0, quente="#fff0dc", fria="#1a2a48"),
        "tarde": dict(amb="#8a6656", k_amb=0.5, sol="#ffac5c", k_sol=1.15, k_feixe=0.7, desl=175, L=12,
                      k_lamp=0.9, quente="#ffcf90", fria="#2a1a3a"),
        "noite": dict(amb="#34446e", k_amb=0.5, sol="#8aa8f0", k_sol=0.55, k_feixe=0.3, desl=120, L=6,
                      k_lamp=1.35, quente="#ffd8a0", fria="#0a1428"),
    }[P_]

    c_par = parede()
    c_jan, e_jan, trans = janela()
    c_gav = gaveteiro()
    c_mei = prateleira_ferramentas()
    c_dir = parede_direita()
    c_banc = bancada()
    c_for = forca()
    c_mao, amarra = mao()
    c_fio, c_ten = fios(amarra)
    c_obj, e_obj = objetos_bancada()
    c_chao = chao()
    c_cav = cavalete()
    c_frente = primeiro_plano()

    # ── Albedo, de trás para a frente (o fundo um pouco desfocado: o foco é a mão).
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    img = sobre(img, desfocar_rgba(ampliar(c_par.c), 1.1))
    img = sobre(img, desfocar_rgba(ampliar(c_jan.c), 0.9))
    parede_m = (YA < CHAO_Y)[:, :, None]
    for cam, r in ((c_gav, 1.2), (c_mei, 0.8), (c_dir, 0.9)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = img * (1 - 0.45 * sombra_projetada(a[:, :, 3], 2, 3, 5)[:, :, None] * parede_m)
        img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.6))
    a_cav = desfocar_rgba(ampliar(c_cav.c), 0.9)
    # Sombras de contato no assoalho e no tampo.
    ao = Camada()
    for (cx, cy, rx, ry, k) in ((76, CHAO_Y + 2, 64, 4, 0.7), (262, 322, 12, 2, 0.5),
                                (470, 312, 190, 16, 0.75), (BANC_X0 + 28, BANC_PE, 12, 2.5, 0.7), (606, BANC_PE, 12, 2.5, 0.7)):
        ao.m(elip(cx, cy, rx, ry), "#000000", k)
    ao.m(elip(200, 322, 56, 4), "#000000", 0.6)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 7)[:, :, 3:4])
    img = sobre(img, a_cav)

    # A sombra da mão, dos fios e da forca projetada na parede (pela janela e pela lamparina).
    cast = np.clip(c_mao.c[:, :, 3] + c_fio.c[:, :, 3] * 0.6 + c_for.c[:, :, 3], 0, 1)
    cast_g = ampliar(cast[:, :, None])[:, :, 0]
    s_jan = sombra_projetada(cast_g, 44, 10, 5)
    s_lamp = sombra_projetada(cast_g, -58, -22, 6)

    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_banc, 0.35), (c_obj, 0.3), (c_for, 0.3)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    # Sombra da mão no tampo, embaixo dela.
    ao2 = Camada()
    ao2.m(elip(P(1, 21)[0] + 8, BANC_TRAS + 8, 26, 3), "#000000", 0.55)
    ao2.m(elip(P(1, 21)[0] + 2, BANC_TRAS + 9, 12, 2), "#000000", 0.5)
    img = img * (1 - desfocar_rgba(ampliar(ao2.c), 5)[:, :, 3:4])
    a_ten = desfocar_rgba(ampliar(c_ten.c), 0.2)
    a_mao = desfocar_rgba(ampliar(c_mao.c), 0.15)
    img = sobre(img, a_mao)
    img = sobre(img, a_ten)
    a_fio = desfocar_rgba(ampliar(c_fio.c), 0.25)
    img = sobre(img, a_fio)
    mao_a = np.maximum(a_mao[:, :, 3], a_ten[:, :, 3])
    frente_alfa = np.maximum(frente_alfa, mao_a)
    na_parede = (1 - frente_alfa) * (YA < CHAO_Y)

    # ── Luz: ambiente (multiplica) + janela, mancha no tampo, lamparina, vela.
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    ks = cfg["k_sol"]
    x0, y0, x1, y1 = JANELA
    cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
    l_jan = luz_pontual(cxw + 30, cyw + 40, 120, 1.0) * 0.55 + luz_pontual(cxw + 150, 170, 130, 0.9) * 0.5
    l_jan = l_jan * (1 - 0.75 * s_jan * na_parede)
    luz += l_jan[:, :, None] * sol * ks
    tampo = ampliar(poly([(BANC_X0 + 6, BANC_TRAS), (W, BANC_TRAS), (W, BANC_FRENTE + 1), (BANC_X0, BANC_FRENTE + 1)])
                    [:, :, None].astype(np.float32))[:, :, 0]
    manc = mancha_janela(trans, cfg["desl"], cfg["L"]) * tampo * (1 - mao_a)
    luz += (manc * 1.1)[:, :, None] * sol * ks
    luz += (luz_pontual(cxw + cfg["desl"], BANC_TRAS + 4, 60, 0.3) * 0.35 * tampo * (1 - mao_a))[:, :, None] * sol * ks
    luz += (luz_pontual(150, 170, 220, 0.8) * 0.22)[:, :, None] * sol * ks           # rebatido no lado calmo
    kl = cfg["k_lamp"]
    lx, ly = LAMP
    l_lamp = (luz_de_chama(lx, ly, 230, 0.8, 7) * 0.9 + luz_de_chama(lx - 40, ly - 30, 120, 1.0, 6) * 0.55
              + luz_de_chama(lx, ly + 20, 70, 0.6, 8) * 0.5)
    l_lamp = l_lamp + luz_pontual(430, 110, 170, 1.0) * 0.75 * na_parede               # a parede atrás da mão
    l_lamp = l_lamp * (1 - 0.85 * s_lamp * na_parede)
    luz += l_lamp[:, :, None] * hexa("#ff9440") * kl
    if P_ == "noite":
        luz += (luz_de_chama(VELA_JAN[0], VELA_JAN[1] - 12, 110, 1.0, 9) * 0.7)[:, :, None] * hexa("#ff9440")
        luz += (luz_pontual(140, 190, 200, 0.9) * 0.12)[:, :, None] * hexa("#ff9440")   # o lado calmo, bem de leve
    img = img * luz

    # ── Contraluz nas bordas da mão e dos fios: do lado da lamparina (quente) e do lado da janela (cor do céu).
    k3 = 3
    borda_dir = np.clip(mao_a - np.roll(mao_a, -k3, 1), 0, 1)
    borda_esq = np.clip(mao_a - np.roll(np.roll(mao_a, k3, 1), k3, 0), 0, 1)
    img += (borda_dir * l_lamp * 0.55)[:, :, None] * hexa("#ffb060") * kl
    img += (borda_esq * (0.5 * ks))[:, :, None] * sol * 0.45 * np.clip(luz_pontual(cxw + 150, 150, 160, 1.0), 0.3, 1)[:, :, None]
    fio_a = a_fio[:, :, 3]
    img += (fio_a * (0.35 * ks * np.clip(luz_pontual(cxw + 150, 120, 140, 1.2), 0.2, 1) + 0.5 * kl * l_lamp))[:, :, None] * hexa("#ffd890")

    # ── Feixe da janela, poeira e emissivos.
    fe = feixe_janela(trans, cfg["desl"], cfg["L"])
    fe = fe * (1 - 0.6 * frente_alfa) * (1 - 0.8 * mao_a)
    img += fe[:, :, None] * sol * cfg["k_feixe"]
    g = np.random.default_rng(2151)
    calor = np.clip(fe * 2.4 + (luz_pontual(lx, ly - 30, 70, 1.2) * 0.5 * kl), 0, 1)
    poeira = np.zeros(img.shape[:2], np.float32)
    for _ in range(16000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.04 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    cor_po = sol * 0.8 + hexa("#ffd090") * 0.2 if P_ != "noite" else hexa("#ffd090")
    img += poeira * cor_po * 0.45
    for ecam, r, ganho, kh in ((e_jan, 0.8, ks * 1.05, 0.45), (e_obj, 0.3, 1.0, 0.95)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 22) * 0.8) * ganho * kh

    # ── Primeiro plano desfocado e escuro (contra a luz).
    fr = desfocar_rgba(ampliar(c_frente.c), 6)
    img = sobre(img, fr * np.array([0.5, 0.36, 0.26, 1], np.float32) * np.concatenate(
        [luz * 0.9 + 0.16, np.ones_like(luz[:, :, :1])], 2))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.72), 0, 3)
    img += desfocar_f(claro, 10) * 0.3 + desfocar_f(claro, 40) * 0.24
    joelho = 0.7
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.76 + 0.24 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.08 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.44 - xn) / 0.14, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 20)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - 0.12 * calma
    v = (xn - 0.64) ** 2 * 1.1 + (YS / (H * ESC) - 0.46) ** 2 * 1.5
    img *= (1 - np.clip(v - 0.06, 0, 1) * 0.85)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"oficina-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=85, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
