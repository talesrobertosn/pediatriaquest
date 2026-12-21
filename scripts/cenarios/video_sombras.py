#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: o TEATRO DE SOMBRAS (10/12/2026).

Fundo de abertura dos capítulos de imagem (vídeo 40, fratura da escápula) e de qualquer "a radiografia engana":
a radiografia é a sombra; a peça de verdade está atrás.
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_pediatria.py e
scripts/cenarios/video_reabilitacao.py (de onde vêm a classe Camada, os pincéis, os materiais e as funções de
montagem): pintada em pixel art 640 x 360, camada por camada, com sementes fixas e rampas de 5 a 8 tons com pontilhado
ordenado, e montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, a luz da lanterna que
atravessa o linho (translucidez quente com a trama), a sombra da escápula no pano com densidades de radiografia
(espinha, glenoide e bordas mais escuras, a fossa fina mais clara), o cone de luz da lanterna com a sombra do osso
no ar e a poeira, o feixe da seteira, velas e lamparinas com queda em degraus, bloom, mapeamento de tom, correção de
cor, vinheta e grão.

A sala: teto de vigas escuras, sanefa de veludo vinho com franja dourada, parede de cantaria (pedra por pedra, com
junta, lasca, mancha de umidade e fuligem), seteira alta em arco com grade de ferro, piso de lajes em perspectiva.
À esquerda (calma e escura, o vídeo escreve ali): a cortina de veludo com a abraçadeira, a prateleira de carvalho em
mãos-francesas com os ossos de anatomia de marfim (úmero, clavícula, duas vértebras), duas velas, a lamparina de vidro
e a lamparina de parede; embaixo, o rolo de corda e o balde.
Do centro para a direita: o pano de linho esticado no caixilho de madeira (em perspectiva, fugindo para a direita),
amarrado por cordas em ziguezague nos ilhoses, com grampos de ferro nas quinas, pés de cavalete com saco de areia e
as cordas que sobem às roldanas da viga e descem até as malaguetas do poste. Atrás do pano, a escápula de marfim
pendurada pelo gancho de um suporte de madeira, e a lanterna de latão (corpo cilíndrico rebitado, chaminé com furos,
tubo da lente, janelinha de vidro âmbar) sobre a mesinha com a almotolia e a caixa de lâminas. O candelabro de ferro
de três velas ao pé do caixilho, a cortina da direita. Na frente, duas fileiras de bancos de plateia vazios.
Sem pessoas, sem texto, sem símbolos religiosos.

Horas: manha (luz fria da seteira, lamparinas e velas apagadas, só a lanterna), tarde (sol laranja pela seteira,
lamparinas acesas), noite (luar fraco, só a lanterna e as velas).
Saída: public/pixel/videos/sombras-{manha,tarde,noite}.webp (1920 x 1080) e sombras-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_sombras.py [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    CARVALHO, CERA, CORDA, ESC, FERRO, H, LATAO, LINHO, LONA, MADEIRA, PEDRA, W, X, XA, XS, Y, YA, YS, Camada,
    ampliar, clip, desfocar, desfocar_f, desfocar_rgba, elip, esfera, fbm, hash2, hexa, luz_de_chama, luz_pontual,
    poly, rampa, rebite, rect, ruido, sobre, sombra_projetada, traco, tubo,
)

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "manha"

# Pontos de referência (pixels da arte).
CHAO_Y = 236                      # parede encontra o piso
TETO_Y = 14                       # fim das vigas do teto
FUGA = (400.0, 128.0)             # ponto de fuga (altura dos olhos)
# O pano: borda de perto (esquerda) e de longe (direita); topo e base de cada borda.
XL, XR = 252, 462
TL, BL = 46, 236
TR, BR = 66, 220
PE_L, PE_R = 292, 266             # pés dos postes do caixilho no piso
OSSO = (503.0, 138.0, 78.0, 0.82)  # centro, altura e aperto horizontal (vista oblíqua) da escápula pendurada
POSTE_X = 541                     # poste do suporte do osso
LENTE = (555.0, 150.0)            # boca da lente da lanterna
LANTERNA = (580, 152)             # centro do corpo da lanterna
JANELA = (70, 40, 100, 96)        # seteira alta (x0, y0, x1, y1)
LAMP_PRAT = (186, 139)            # chama da lamparina da prateleira
LAMP_PAR = (222, 90)              # chama da lamparina de parede
VELAS_PRAT = ((44, 150), (57, 150))
CANDELABRO = (229, 288)           # pé do candelabro de chão

MARFIM = rampa(["#2e2416", "#4a3c28", "#6a583c", "#8c7854", "#ae9a72", "#ccb890", "#e4d4ae", "#f6ecd0"])
VELUDO = rampa(["#0e0308", "#1c060c", "#2e0a14", "#44101e", "#5c1628", "#761e32", "#922a40"])
OURO = rampa(["#2a1a06", "#5a3c10", "#8a6420", "#b88c34", "#dcb250", "#f2d47c"])
LAJE = rampa(["#16141a", "#221f24", "#302b2e", "#3e3838", "#4e4644", "#5e5650", "#70665c"])


def esc_chao(yb: float) -> float:
    """Escala de um objeto apoiado no piso na linha yb (1 na linha 300)."""
    return (yb - FUGA[1]) / (300 - FUGA[1])


# ─────────────────────────────── A escápula (contorno em coordenadas de 0 a 1) ───────────────────────────────
# Escápula direita vista por trás: a borda medial à esquerda, a glenoide à direita, o acrômio por cima dela e o
# coracoide em gancho entre os dois.
CORPO = [
    (0.12, 0.04), (0.22, 0.10), (0.33, 0.15), (0.42, 0.18), (0.45, 0.21), (0.48, 0.21), (0.50, 0.18),
    (0.51, 0.13), (0.53, 0.07), (0.57, 0.04), (0.62, 0.04), (0.645, 0.065), (0.61, 0.085), (0.58, 0.10),
    (0.57, 0.14), (0.58, 0.19),
    (0.61, 0.23), (0.66, 0.235), (0.71, 0.23), (0.75, 0.26), (0.765, 0.31), (0.75, 0.37), (0.71, 0.41),
    (0.66, 0.41), (0.63, 0.42), (0.61, 0.46),
    (0.57, 0.56), (0.50, 0.68), (0.42, 0.80), (0.33, 0.93), (0.29, 0.99), (0.26, 1.0), (0.24, 0.97),
    (0.17, 0.75), (0.11, 0.50), (0.07, 0.32), (0.06, 0.27), (0.08, 0.15),
]
ACROMIO = [
    (0.55, 0.27), (0.60, 0.20), (0.66, 0.14), (0.73, 0.11), (0.82, 0.10), (0.88, 0.115), (0.895, 0.16),
    (0.85, 0.19), (0.77, 0.195), (0.70, 0.21), (0.64, 0.28),
]
ESPINHA = [(0.06, 0.29), (0.25, 0.26), (0.45, 0.235), (0.60, 0.20), (0.72, 0.155), (0.86, 0.135)]
GLENOIDE = [(0.71, 0.235), (0.75, 0.265), (0.765, 0.31), (0.75, 0.37), (0.71, 0.40), (0.70, 0.32)]


def chaikin(pts, n: int = 2, fechado: bool = True):
    for _ in range(n):
        novo = []
        m = len(pts) if fechado else len(pts) - 1
        for i in range(m):
            a, b = pts[i], pts[(i + 1) % len(pts)]
            novo += [(0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]),
                     (0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1])]
        if not fechado:
            novo = [pts[0]] + novo + [pts[-1]]
        pts = novo
    return pts


def erodir(m: np.ndarray, k: int = 1) -> np.ndarray:
    for _ in range(k):
        m = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)
    return m


# ─────────────────────────────── Teto, parede e seteira ───────────────────────────────
def parede() -> Camada:
    """Vigas do teto, parede de cantaria pedra por pedra e o rodapé de pedra."""
    c = Camada()
    n_f, n_l = ruido(1012, 2.5), fbm(1013, 30)
    # Vigas escuras do teto com o forro entre elas.
    teto = Y < TETO_Y
    veio = ruido(1014, 14, 1)
    c.r(teto, clip(0.22 + 0.18 * (veio - 0.5) + 0.06 * n_f), MADEIRA)
    for xv in range(-10, W, 58):
        viga = teto & (X >= xv) & (X < xv + 16)
        c.r(viga, clip(0.38 + 0.25 * (X < xv + 3) - 0.22 * (X > xv + 13) + 0.15 * (veio - 0.5) - 0.2 * (Y > TETO_Y - 3)),
            MADEIRA)
        c.m(viga & (Y == TETO_Y - 1), "#060302", 0.8)
        rebite(c, xv + 7, 4, FERRO)
    c.m(rect(0, TETO_Y, W, TETO_Y + 1), "#000000", 0.7)
    # Cantaria: fiadas de 12 px, pedras de largura sorteada, junta de argamassa recuada.
    par = rect(0, TETO_Y + 1, W, CHAO_Y)
    alt_f = 15
    fia = np.floor((Y - TETO_Y - 1) / alt_f)
    fy = (Y - TETO_Y - 1) - fia * alt_f
    larg = 28 + 24 * hash2(fia, 3, 1015)
    desl = hash2(fia, 9, 1016) * 30
    col = np.floor((X + desl) / larg)
    fx = (X + desl) - col * larg
    junta_h = fy < 1
    junta_v = fx < 1
    tom = 0.36 + 0.22 * hash2(fia, col, 1017) + 0.1 * (n_l - 0.5) + 0.06 * (n_f - 0.5)
    tom += 0.12 * (fy < 3) * (fx > 2) - 0.12 * (fy > alt_f - 3) + 0.06 * (fx < 4) - 0.08 * (fx > larg - 3)  # quinas
    canto = np.minimum(np.minimum(fx, larg - fx), np.minimum(fy, alt_f - fy))
    tom -= 0.1 * (canto < 1.6) * (hash2(fia, col, 1022) > 0.4)                                    # cantos gastos
    tom += 0.08 * (ruido(1023, 1.3) - 0.5)                                                         # picado do cinzel
    tom -= 0.14 * np.clip((Y - (CHAO_Y - 40)) / 40, 0, 1) * (ruido(1018, 9, 4) > 0.45)           # umidade embaixo
    lasca = (fbm(1019, 5) > 0.7) & (fy > 2)
    c.r(par & ~junta_h & ~junta_v, clip(tom - 0.1 * lasca), PEDRA)
    c.m(par & (junta_h | junta_v), "#100e0e", 0.9)
    c.m(par & (junta_h | junta_v) & (ruido(1020, 3) > 0.6), "#3a332c", 0.5)                       # argamassa saindo
    c.m(par & lasca & (fy > 2) & (np.roll(~lasca, 1, 0)), "#86786a", 0.35)                        # borda da lasca
    for s in range(14):                                                                            # rachaduras
        g = np.random.default_rng(1021 + s)
        x, y = g.uniform(0, W), g.uniform(TETO_Y + 4, CHAO_Y - 10)
        pts = [(x, y)]
        for _ in range(int(g.integers(3, 7))):
            x += g.uniform(-3, 3)
            y += g.uniform(1, 4)
            pts.append((x, y))
        c.m(traco(pts) & par, "#0c0a0a", 0.6)
    # Fuligem acima das lamparinas e da lanterna.
    for (fx0, fy0, r) in ((LAMP_PAR[0], LAMP_PAR[1] - 22, 10), (LAMP_PRAT[0], LAMP_PRAT[1] - 28, 9),
                          (LANTERNA[0] + 4, 60, 26)):
        fu = np.clip(1 - np.hypot((X - fx0) / (r * 0.8), (Y - fy0) / (r * 1.6)), 0, 1) * (fbm(1024, 4) * 0.6 + 0.4)
        c.escurecer(par * fu, 0.45, "#0a0806")
    # Rodapé de pedra mais saliente.
    rod = rect(0, CHAO_Y - 8, W, CHAO_Y)
    c.r(rod, clip(0.42 + 0.2 * (Y < CHAO_Y - 6) - 0.15 * (Y > CHAO_Y - 3) + 0.1 * (n_l - 0.5)), PEDRA)
    c.m(rect(0, CHAO_Y - 8, W, CHAO_Y - 7), "#8a7c6c", 0.4)
    c.m(rod & (np.floor(X / 34) != np.floor((X + 1) / 34)), "#0c0a0a", 0.8)
    return c


def seteira() -> tuple[Camada, Camada, np.ndarray]:
    """Seteira alta em arco: o vão fundo na cantaria (o derrame das ombreiras), o peitoril em rampa, a grade de ferro
    e o céu da hora. Devolve (albedo, emissivo, transmissão)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = JANELA
    cx = (x0 + x1) / 2
    r = (x1 - x0) / 2
    aro = (rect(x0 - 6, y0 + r, x1 + 6, y1 + 6) | elip(cx, y0 + r, r + 6, r + 6)) & (Y < y1 + 6)
    vao = (rect(x0, y0 + r, x1, y1) | elip(cx, y0 + r, r, r)) & (Y < y1)
    # Aduelas do arco e ombreiras de pedra maior.
    ang = np.arctan2(Y - (y0 + r), X - cx)
    adu = np.floor((ang + math.pi) / (math.pi / 7))
    c.r(aro & ~vao, clip(0.5 + 0.2 * hash2(adu, 1, 1031) + 0.12 * (X < cx) - 0.1 * (Y > y1)), PEDRA)
    c.m(aro & ~vao & (Y < y0 + r) & (np.abs(((ang + math.pi) / (math.pi / 7)) % 1) < 0.12), "#0e0c0c", 0.8)
    c.m(aro & ~vao & (Y >= y0 + r) & (np.abs(Y - (y0 + r + 16)) < 0.6), "#0e0c0c", 0.8)
    # Derrame: o vão se estreita para dentro da parede grossa (abertura de verdade = 60% do vão).
    ab = (rect(cx - r * 0.5, y0 + r, cx + r * 0.5, y1 - 6) | elip(cx, y0 + r, r * 0.5, r * 0.6)) & (Y < y1 - 6)
    c.r(vao & ~ab, clip(0.28 + 0.2 * (X > cx) + 0.1 * ruido(1032, 3)), PEDRA)
    c.r(vao & (Y >= y1 - 6) & ~ab, clip(0.55 - 0.05 * (Y - y1)), PEDRA)                       # peitoril em rampa
    ceu = {"manha": ("#c8dcef", "#8fb2d8"), "tarde": ("#ffc890", "#f08a50"), "noite": ("#30406c", "#18223e")}[PERIODO]
    t = clip((Y - y0) / (y1 - y0))
    cor = hexa(ceu[0])[None, None] * (1 - t[:, :, None]) + hexa(ceu[1])[None, None] * t[:, :, None]
    e._mix(ab.astype(np.float32), cor)
    if PERIODO == "noite":
        e.m(elip(cx + 2, y0 + 14, 2.2, 2.2), "#f4f0d8")
    else:
        e.m(ab & (Y > y1 - 16) & (ruido(1033, 4, 2) > 0.55), "#6a7e58" if PERIODO == "manha" else "#8a5a3a", 0.8)
    grade = ab & ((np.abs(X - cx) < 0.6) | (np.abs(X - (cx - 4)) < 0.5) | (np.abs(X - (cx + 4)) < 0.5)
                  | (np.abs(Y - (y0 + r + 8)) < 0.6))
    c.m(grade, "#121216")
    e.m(grade, "#000000", 0.0)
    trans = np.zeros((H, W), np.float32)
    trans[ab & ~grade] = 1.0
    c.contornar("#060404", 0.4)
    return c, e, trans


def sanefa_cortinas() -> Camada:
    """Sanefa de veludo vinho em festões com franja dourada, e as duas cortinas laterais com pregas, a da esquerda
    presa por abraçadeira de cordão com borla."""
    c = Camada()
    nf = ruido(1041, 1.2, 8)
    for lado in (-1, 1):
        if lado < 0:
            x_in = 30 + 6 * np.clip((Y - 150) / 60, 0, 1) - 10 * np.clip((Y - 210) / 100, 0, 1)
            m = (X < x_in) & (Y > 10)
            tt = X / np.maximum(x_in, 1)
        else:
            x_in = 616 - 4 * np.clip((Y - 120) / 100, 0, 1)
            m = (X >= x_in) & (Y > 10)
            tt = (X - x_in) / np.maximum(W - x_in, 1)
        prega = np.sin((tt * 4.5 + 0.02 * np.sin(Y * 0.1)) * math.pi * 2)
        v = 0.42 + 0.22 * prega + 0.06 * (nf - 0.5) - 0.12 * (lado < 0)
        c.r(m, clip(v), VELUDO)
        c.m(m & (prega > 0.92), "#b04a5a", 0.25)                                   # brilho do pelo do veludo
        c.m(m & (prega < -0.85), "#060104", 0.5)
        c.m(m & (Y > 350), "#060104", 0.4)
    # Abraçadeira da cortina da esquerda.
    c.m(traco([(0, 176), (14, 180), (36, 178)], 2), "#b88c34")
    c.m(traco([(0, 177), (14, 181), (36, 179)], 1), "#5a3c10")
    tubo(c, [(35, 180), (35, 196)], 1.4, OURO, r1=3.0)
    c.r(rect(31, 186, 40, 187), 0.8, OURO)
    for k in range(-3, 4):
        c.p(35 + k, 197, "#8a6420")
    # Sanefa em festões.
    fest = (Y < 14 + 9 * np.abs(np.sin((X + 10) * math.pi / 80)) + 6) & (Y >= 0)
    vf = 0.5 + 0.18 * np.cos((X + 10) * math.pi / 40) - 0.2 * (Y < 4) + 0.06 * (nf - 0.5)
    c.r(fest, clip(vf), VELUDO)
    borda = fest & ~np.roll(fest, -1, 0)
    franja = np.zeros((H, W), bool)
    for dy in range(1, 5):
        franja |= np.roll(borda, dy, 0)
    franja &= ~fest
    c.r(franja, clip(0.45 + 0.3 * ((X % 2) == 0) - 0.1 * np.roll(borda, 3, 0)), OURO)
    c.m(np.roll(borda, -1, 0) & fest, "#dcb250", 0.8)
    for xb in range(30, W, 80):                                                          # borlas dos festões
        c.m(traco([(xb, 28), (xb, 31)]), "#8a6420")
        esfera(c, xb + 0.5, 32, 1.4, OURO)
        c.r(poly([(xb - 1, 33), (xb + 2, 33), (xb + 3, 39), (xb - 2, 39)]), clip(0.4 + 0.3 * ((X % 2) == 0)), OURO)
    c.contornar("#050103", 0.4)
    return c


# ─────────────────────────────── Prateleira dos ossos (lado calmo) ───────────────────────────────
def _vela(c: Camada, e: Camada, vx, vy, alt: int = 8, acesa: bool = True) -> None:
    c.r(elip(vx, vy, 3, 1), 0.6, LATAO)
    c.r(rect(vx - 1, vy - 3, vx + 2, vy), 0.5, LATAO)
    vela = rect(vx - 1, vy - 3 - alt, vx + 2, vy - 3)
    c.r(vela, clip(0.62 + 0.3 * (X < vx) - 0.3 * (X > vx)), CERA)
    c.m(rect(vx + 1, vy - alt, vx + 2, vy - alt + 3), "#ece4c8")                  # escorrido
    c.p(vx, vy - 4 - alt, "#1a1008")
    if acesa:
        e.m(elip(vx + 0.3, vy - 6.5 - alt, 0.9, 2.0), "#ff9a3a")
        e.m(elip(vx + 0.3, vy - 6.0 - alt, 0.5, 1.1), "#ffe27a")
        e.p(vx + 0.3, vy - 5.6 - alt, "#ffffff")


def _lamparina(c: Camada, e: Camada, fx, fy, acesa: bool) -> None:
    """Lamparina de vidro: pé de latão, reservatório de vidro com óleo, colar, manga de vidro e a chama."""
    c.r(elip(fx, fy + 11, 5, 1.2), 0.5, LATAO)
    c.r(rect(fx - 1, fy + 7, fx + 2, fy + 11), clip(0.6 + 0.3 * (X < fx)), LATAO)
    res = elip(fx + 0.5, fy + 5, 4.5, 3)
    c.r(res, clip(0.4 + 0.3 * (X < fx - 1)), rampa(["#2a3a30", "#3e5244", "#5a7060", "#86a090"]), a=0.85)
    c.m(res & (Y > fy + 5), "#a08c50", 0.6)
    c.p(fx - 2, fy + 4, "#e8f4ec")
    c.r(rect(fx - 2, fy + 1, fx + 3, fy + 3), 0.6, LATAO)
    c.m(elip(fx + 0.5, fy - 3, 2.6, 4.5), "#e0f0f0", 0.22)
    c.m(rect(fx - 2, fy - 7, fx - 1, fy + 1), "#ffffff", 0.3)
    if acesa:
        e.m(elip(fx + 0.5, fy - 1.5, 1.2, 2.8), "#ff9a3a")
        e.m(elip(fx + 0.5, fy - 1, 0.7, 1.6), "#ffe27a")
        e.p(fx + 0.5, fy - 0.5, "#ffffff")
    else:
        c.p(fx + 0.5, fy + 0.5, "#1a1008")


def umero(c: Camada, x0, y0, x1, y1, esp: float = 2.2) -> None:
    """Úmero de marfim deitado: cabeça redonda, tubérculo maior, diáfise com a tuberosidade deltoide e o côndilo
    alargado com a tróclea."""
    tubo(c, [(x0 + 4, y0), (x0 + 20, y0 + 0.5), (x1 - 8, y1)], esp, MARFIM, r1=esp * 0.85)
    esfera(c, x0, y0 - 0.5, 4.2, MARFIM, ry=3.8)
    esfera(c, x0 + 5, y0 - 2, 2.2, MARFIM)
    c.m(traco([(x0 + 3, y0 - 3.5), (x0 + 5, y0 + 3)]), "#4a3c28", 0.6)            # colo anatômico
    c.m(traco([(x0 + 18, y0 - 1.5), (x0 + 24, y0 - 1.2)]), "#ccb890", 0.7)          # tuberosidade deltoide
    c.r(poly([(x1 - 10, y1 - 2), (x1 - 1, y1 - 4), (x1 + 2, y1), (x1 - 1, y1 + 3), (x1 - 10, y1 + 2.5)]),
        clip(0.55 + 0.2 * (Y < y1)), MARFIM)
    c.m(elip(x1 - 3, y1, 1.6, 1.2), "#4a3c28", 0.7)                                # fossa do olécrano
    c.contornar("#140e08", 0.5)


def clavicula(c: Camada, x0, y0, comp: float) -> None:
    """Clavícula em S itálico: a ponta esternal grossa, as duas curvas e a ponta acromial achatada."""
    pts = [(x0 + comp * t, y0 + 2.2 * math.sin(t * math.pi * 2 + 0.3) - 1.0 * t) for t in np.linspace(0, 1, 9)]
    tubo(c, pts, 2.0, MARFIM, r1=1.5)
    esfera(c, x0, y0 + 0.6, 2.6, MARFIM, ry=2.2)
    c.r(elip(x0 + comp, y0 - 1.4, 3.0, 1.4), 0.62, MARFIM)


def vertebra(c: Camada, cx, cy) -> None:
    """Vértebra de lado: corpo cilíndrico, pedículo, processo espinhoso para trás e o forame."""
    c.r(rect(cx - 4, cy - 4, cx + 2, cy + 1), clip(0.5 + 0.25 * (Y < cy - 2) - 0.15 * (X > cx)), MARFIM)
    c.m(rect(cx - 4, cy - 4, cx + 2, cy - 3), "#e4d4ae", 0.6)
    tubo(c, [(cx + 2, cy - 2), (cx + 6, cy - 3), (cx + 9, cy)], 1.1, MARFIM)
    c.m(elip(cx + 4, cy - 1, 1, 0.8), "#2e2416")
    tubo(c, [(cx + 3, cy - 4), (cx + 5, cy - 6)], 0.8, MARFIM)


def prateleira() -> tuple[Camada, Camada]:
    """Prateleira de carvalho em mãos-francesas de ferro com os ossos de anatomia, as velas e a lamparina; a lamparina
    de parede; o rolo de corda e o balde no chão. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    yp, xa, xb = 150, 34, 204
    veio = ruido(1051, 10, 1)
    c.r(rect(xa, yp, xb, yp + 4), clip(0.5 + 0.25 * (Y == yp) - 0.2 * (Y == yp + 3) + 0.15 * (veio - 0.5)), CARVALHO)
    c.r(rect(xa + 2, yp - 2, xb - 2, yp), clip(0.62 + 0.1 * (veio - 0.5)), CARVALHO)                   # tampo visto de cima
    c.m(rect(xa, yp + 4, xb, yp + 5), "#0a0604", 0.8)
    for xm in (xa + 18, xb - 22):                                                                       # mãos-francesas
        tubo(c, [(xm, yp + 4), (xm, yp + 20)], 0.9, FERRO)
        tubo(c, [(xm, yp + 18), (xm + 12, yp + 5)], 0.8, FERRO)
        c.m(elip(xm + 4, yp + 12, 2.2, 2.2) & ~elip(xm + 4, yp + 12, 1, 1), "#2a2a32")
        rebite(c, xm, yp + 8, FERRO)
        rebite(c, xm, yp + 16, FERRO)
    # Ossos: úmero deitado, clavícula, duas vértebras; um pano de feltro sob o úmero.
    c.r(rect(70, yp - 4, 136, yp - 1), clip(0.4 + 0.1 * ruido(1052, 2)), VELUDO)
    umero(c, 76, yp - 6, 132, yp - 5)
    clavicula(c, 142, yp - 4, 24)
    vertebra(c, 174, yp - 3)
    vertebra(c, 64, yp - 3)
    acesa_v = PERIODO != "manha"
    acesa_l = PERIODO == "tarde"
    for (vx, vy) in VELAS_PRAT:
        _vela(c, e, vx, vy - 2, alt=7 + (vx % 3), acesa=acesa_v)
    lx, ly = LAMP_PRAT
    _lamparina(c, e, lx, ly, acesa_l)
    # Lamparina de parede no braço de ferro com o espelho de latão.
    px, py = LAMP_PAR
    esp = elip(px + 1, py - 2, 6, 10)
    c.r(esp, clip(0.4 + 0.35 * np.exp(-((X - px) ** 2 + (Y - py + 4) ** 2) / 18) - 0.2 * (np.hypot((X - px - 1) / 6, (Y - py + 2) / 10) > 0.8)), LATAO)
    tubo(c, [(px + 1, py + 8), (px + 1, py + 13), (px + 5, py + 14)], 0.7, FERRO)
    _lamparina(c, e, px, py, acesa_l)
    # No chão, embaixo: o rolo de corda e o balde de madeira com aros.
    for k in range(5):
        c.m(elip(70, 228 - k * 1.6, 15 - k * 0.6, 4.2 - k * 0.2) & ~elip(70, 228 - k * 1.6, 11 - k * 0.6, 2.6),
            "#8a7c5e" if k % 2 else "#5e5440")
        c.m(elip(70, 227 - k * 1.6, 13 - k * 0.6, 3.4) & ~elip(70, 227 - k * 1.6, 12 - k * 0.6, 3.0), "#b0a07a", 0.5)
    c.m(elip(70, 221, 7, 1.6), "#1a160e")
    bal = poly([(118, 212), (136, 212), (134, 232), (120, 232)])
    c.r(bal, clip(0.4 + 0.3 * (X < 124) - 0.2 * (X > 131) + 0.08 * ((X % 3) == 0)), CARVALHO)
    for ya in (215, 228):
        c.r(rect(118, ya, 136, ya + 2), 0.5, FERRO)
    c.r(elip(127, 212, 9, 2), 0.25, MADEIRA)
    tubo(c, [(118, 212), (127, 202), (136, 212)], 0.5, FERRO)
    c.contornar("#060404", 0.45)
    return c, e


# ─────────────────────────────── O caixilho e o pano ───────────────────────────────
def quad(u, v):
    """Ponto (u, v) do pano (0..1 de perto para longe, de cima para baixo) em pixels da arte."""
    x = XL + u * (XR - XL)
    yt = TL + u * (TR - TL)
    yb = BL + u * (BR - BL)
    return x, yt + v * (yb - yt)


def uv_do_pano():
    u = (X + 0.5 - XL) / (XR - XL)
    yt = TL + u * (TR - TL)
    yb = BL + u * (BR - BL)
    v = (Y + 0.5 - yt) / (yb - yt)
    dentro = (u >= 0) & (u < 1) & (v >= 0) & (v < 1)
    return u, v, dentro


def sombra_no_pano() -> np.ndarray:
    """Densidade da sombra da escápula no pano (0..1), como numa radiografia: o corpo fino deixa passar mais luz,
    a espinha, a glenoide, o acrômio, o coracoide e as bordas grossas barram mais. Maior que o osso e levemente
    distorcida (o pano não é paralelo ao osso, a luz vem de perto)."""
    def mapa(pts):
        out = []
        for (a, b) in pts:
            # Centro (0.56, 0.5); altura de 0.8 do pano; aspecto do pano (o pano é mais alto que largo em pixels);
            # perspectiva: a parte de cima abre um pouco (luz de baixo) e a de baixo puxa para o lado de perto.
            px, py = a - 0.47, b - 0.48
            ang = -0.08
            rx = px * math.cos(ang) - py * math.sin(ang)
            ry = px * math.sin(ang) + py * math.cos(ang)
            rx *= 1.0 + 0.16 * (-ry)
            u = 0.56 + rx * 0.74 + 0.05 * ry * ry
            v = 0.50 + ry * 0.80
            out.append(quad(u, v))
        return out
    corpo = poly(mapa(chaikin(CORPO))) | poly(mapa(chaikin(ACROMIO)))
    glen = poly(mapa(chaikin(GLENOIDE)))
    esp_l = traco(mapa(chaikin(ESPINHA, 2, False)), 7)
    esp_f = traco(mapa(chaikin(ESPINHA, 2, False)), 3)
    acr = poly(mapa(chaikin(ACROMIO)))
    cor = poly(mapa([(0.51, 0.13), (0.53, 0.07), (0.57, 0.04), (0.62, 0.04), (0.645, 0.065), (0.61, 0.085),
                     (0.58, 0.10), (0.57, 0.14)]))
    borda = corpo & ~erodir(corpo, 3)
    fossa = fbm(1061, 9)
    d = 0.64 + 0.12 * (fossa - 0.5) + 0.12 * np.clip((Y - 150) / 60, 0, 1)
    d = np.where(borda, 0.9, d)
    d = np.where(esp_l, 0.92, d)
    d = np.where(esp_f, 0.99, d)
    d = np.where(acr, np.maximum(d, 0.9), d)
    d = np.where(cor, 0.9, d)
    d = np.where(glen, 0.97, d)
    lat = traco(mapa(chaikin([(0.66, 0.42), (0.58, 0.54), (0.46, 0.74), (0.33, 0.94)], 2, False)), 3)
    d = np.where(lat & corpo, 0.93, d)                                     # o pilar da borda lateral, grosso
    d = d * corpo
    return desfocar(d[:, :, None].astype(np.float32), 1.0)[:, :, 0]


def pano() -> tuple[Camada, np.ndarray, np.ndarray]:
    """O linho esticado (albedo visto pela frente, com a trama, a costura do meio, a bainha e os ilhoses).
    Devolve (albedo, máscara do pano, trama 0..1 para a luz que atravessa)."""
    c = Camada()
    u, v, dentro = uv_do_pano()
    tr_h = (np.floor(v * 190) % 2)
    tr_v = (np.floor(u * 150) % 2)
    trama = 0.84 + 0.05 * (tr_h == tr_v) + 0.08 * (ruido(1071, 1.2, 6) - 0.5) + 0.06 * (ruido(1072, 30, 1.5) - 0.5)
    rug = np.sin(u * 22 + 4 * ruido(1073, 30) + v * 3) * np.clip(1 - np.abs(v - 0.5) * 2.2, 0, 1)   # ruga da tensão
    vv = 0.55 + 0.06 * rug + 0.05 * (trama - 0.85)
    c.r(dentro, clip(vv), LINHO)
    cost = dentro & (np.abs(u - 0.47) < 0.4 / (XR - XL) * 2)
    c.m(cost, "#5a584c", 0.6)
    c.m(dentro & (np.abs(u - 0.47 - 0.006) < 0.003) & ((np.floor(Y) % 3) == 0), "#e0dac4", 0.5)
    bainha = dentro & ((v < 0.035) | (v > 0.965) | (u < 0.022) | (u > 0.978))
    c.r(bainha, clip(0.45 + 0.1 * (trama - 0.8)), LINHO)
    # Remendo costurado (pano dobrado, passa menos luz) e manchas d'água antigas com a borda mais escura.
    rem = dentro & (np.abs(u - 0.2 + 0.08 * (v - 0.74)) < 0.04) & (np.abs(v - 0.74 + 0.1 * (u - 0.2)) < 0.05)
    pesp = rem & ~erodir(rem, 1)
    c.r(rem, clip(0.5 + 0.05 * (trama - 0.85)), LINHO)
    c.m(pesp & ((np.floor(X + Y) % 2) == 0), "#5a584c", 0.7)
    agua = fbm(1074, 14)
    mancha = dentro & (np.hypot((u - 0.13) / 0.1, (v - 0.22) / 0.14) + 0.4 * (agua - 0.5) < 1)
    anel = mancha & ~erodir(mancha, 1)
    mancha2 = dentro & (np.hypot((u - 0.86) / 0.06, (v - 0.86) / 0.08) + 0.5 * (agua - 0.5) < 1)
    anel2 = mancha2 & ~erodir(mancha2, 1)
    c.m(anel | anel2, "#767266", 0.18)
    trama_luz = trama * (1 - 0.55 * bainha) * (1 - 0.6 * cost) * (1 - 0.22 * rem) * (1 - 0.06 * mancha - 0.1 * anel)
    trama_luz *= 1 - 0.06 * mancha2 - 0.1 * anel2
    return c, dentro, trama_luz.astype(np.float32)


def caixilho() -> Camada:
    """Caixilho de madeira: travessas e postes com veio e quinas, encaixes com grampos de ferro, pés de cavalete com
    mão-francesa e saco de areia, as cordas em ziguezague dos ilhoses até a madeira, e as cordas que sobem às roldanas
    da viga e descem até as malaguetas."""
    c = Camada()
    veio = ruido(1081, 1, 9)
    veio_h = ruido(1082, 9, 1)
    t = 6

    def poste(xp, ytop, ypé, larg):
        m = rect(xp - larg / 2, ytop, xp + larg / 2, ypé)
        xn = (X - (xp - larg / 2)) / larg
        c.r(m, clip(0.45 + 0.28 * (xn < 0.3) - 0.25 * (xn > 0.75) + 0.16 * (veio - 0.5)), CARVALHO)
        c.m(m & (np.abs(veio - 0.62) < 0.012), "#22160c", 0.7)
        return m

    def travessa(y0l, y0r, esp):
        top = Y >= y0l + (X - XL) / (XR - XL) * (y0r - y0l)
        bot = Y < y0l + esp + (X - XL) / (XR - XL) * (y0r - y0l - 1)
        m = top & bot & (X >= XL - t) & (X < XR + t)
        yy = Y - (y0l + (X - XL) / (XR - XL) * (y0r - y0l))
        c.r(m, clip(0.48 + 0.3 * (yy < 1.5) - 0.26 * (yy > esp - 2) + 0.15 * (veio_h - 0.5)), CARVALHO)
        c.m(m & (np.abs(veio_h - 0.4) < 0.01), "#22160c", 0.6)
        return m

    # Postes (o de perto maior), pés de cavalete.
    poste(XL - 3, TL - 12, PE_L, 7)
    poste(XR + 3, TR - 10, PE_R, 6)
    travessa(TL - 7, TR - 6, 6)
    travessa(BL + 1, BR + 1, 6)
    for (xp, yp, s) in ((XL - 3, PE_L, 1.0), (XR + 3, PE_R, 0.82)):
        c.r(rect(xp - 16 * s, yp - 4 * s, xp + 16 * s, yp), clip(0.5 + 0.25 * (Y < yp - 3 * s)), CARVALHO)
        c.m(traco([(xp - 12 * s, yp - 4 * s), (xp - 2, yp - 22 * s)], 2), "#4a321e")
        c.m(traco([(xp + 12 * s, yp - 4 * s), (xp + 2, yp - 22 * s)], 2), "#4a321e")
        c.m(traco([(xp - 12 * s, yp - 5 * s), (xp - 2, yp - 23 * s)], 1), "#986e42")
        c.m(rect(xp - 16 * s, yp - 1, xp + 16 * s, yp), "#0a0604", 0.7)
    # Saco de areia de lona sobre o pé de perto.
    sx, sy = XL - 14, PE_L - 6
    saco = elip(sx, sy, 9, 4.5)
    c.r(saco, clip(0.35 + 0.35 * np.clip(-(Y - sy) / 4.5, 0, 1) + 0.1 * ruido(1083, 2)), LONA)
    c.m(saco & (np.abs(X - sx - 3) < 0.6), "#3a3428", 0.7)
    tubo(c, [(sx + 7, sy - 3), (sx + 11, sy - 6), (sx + 10, sy - 2)], 0.6, CORDA)
    # Grampos de ferro nas quinas (em C com o parafuso e a borboleta).
    for (gx, gy, s) in ((XL - 3, TL - 4, 1.0), (XR + 3, TR - 3, 0.8), (XL - 3, BL + 4, 1.0), (XR + 3, BR + 4, 0.8)):
        g = (rect(gx - 5 * s, gy - 4 * s, gx + 5 * s, gy - 2.5 * s) | rect(gx - 5 * s, gy + 2.5 * s, gx + 5 * s, gy + 4 * s)
             | rect(gx + 3.5 * s, gy - 4 * s, gx + 5 * s, gy + 4 * s))
        c.r(g, clip(0.5 + 0.3 * (Y < gy)), FERRO)
        c.r(rect(gx - 6 * s, gy - 0.6, gx - 4 * s, gy + 1.2), 0.7, FERRO)
        rebite(c, gx + 4 * s, gy, FERRO)
    # Cordas em ziguezague: do ilhós (no pano) à madeira.
    for k in range(13):
        uu = (k + 0.5) / 13
        for (vv, dy) in ((0.012, -6), (0.988, 4)):
            x, y = quad(uu, vv)
            c.m(elip(x, y, 1, 1) & ~elip(x, y, 0.3, 0.3), "#c8983c")
            x2, _ = quad(uu + 0.035, vv)
            c.m(traco([(x, y), (x2, y + dy)]), "#b0a07a")
            c.m(traco([(x + 0.5, y + 0.5), (x2 + 0.5, y + dy + 0.5)]), "#5e5440", 0.6)
    for k in range(12):
        vv = (k + 0.5) / 12
        for (uu, dx) in ((0.01, -5), (0.99, 4)):
            x, y = quad(uu, vv)
            c.m(elip(x, y, 1, 1) & ~elip(x, y, 0.3, 0.3), "#c8983c")
            _, y2 = quad(uu, vv + 0.04)
            c.m(traco([(x, y), (x + dx, y2)]), "#b0a07a")
    # Roldanas na viga e as cordas de içar até as malaguetas dos postes.
    for (rx_, ry_, xc, yc, xm, ym) in ((XL + 6, 22, XL - 2, TL - 11, XL - 6, 196), (XR - 2, 22, XR + 3, TR - 9, XR + 6, 186)):
        c.r(rect(rx_ - 1, TETO_Y - 2, rx_ + 2, ry_ - 3), 0.5, FERRO)
        c.r(elip(rx_, ry_, 4.5, 4.5), clip(0.4 + 0.3 * (X < rx_) - 0.2 * (Y > ry_ + 2)), CARVALHO)
        c.m(elip(rx_, ry_, 4.5, 4.5) & ~elip(rx_, ry_, 3.6, 3.6), "#1a1008")
        c.r(rect(rx_ - 1.5, ry_ - 5, rx_ + 1.5, ry_ + 5), 0.45, FERRO)
        rebite(c, rx_, ry_, FERRO)
        tubo(c, [(rx_ - 4, ry_), (xc, yc)], 0.7, CORDA)
        tubo(c, [(rx_ + 4, ry_), (xm + 3, ym - 4)], 0.7, CORDA)
        c.r(rect(xm - 1, ym - 2, xm + 7, ym), 0.6, FERRO)                       # malagueta
        tubo(c, [(xm + 3, ym - 4), (xm, ym + 2), (xm + 5, ym + 5), (xm + 1, ym + 14)], 0.7, CORDA)
    c.contornar("#060404", 0.5)
    return c


# ─────────────────────────────── A escápula de marfim no suporte ───────────────────────────────
def mapa_osso(pts):
    cx, cy, alt, sx = OSSO
    return [(cx + (a - 0.47) * alt * sx, cy + (b - 0.48) * alt) for (a, b) in pts]


def suporte_osso() -> tuple[Camada, Camada, np.ndarray]:
    """O suporte de anatomia (poste de madeira com base em cruz, braço com mão-francesa e o gancho de ferro) e a
    escápula de marfim pendurada por um arame na borda superior. Devolve (albedo, contraluz da lanterna, máscara do
    osso)."""
    c, e = Camada(), Camada()
    cx, cy, alt, sx = OSSO
    veio = ruido(1091, 1, 8)
    yb = 262
    # Base em cruz, poste, braço e mão-francesa.
    c.r(rect(POSTE_X - 14, yb - 3, POSTE_X + 16, yb), clip(0.5 + 0.25 * (Y < yb - 2)), MADEIRA)
    c.r(poly([(POSTE_X - 4, yb - 3), (POSTE_X + 6, yb - 3), (POSTE_X + 4, yb - 7), (POSTE_X - 2, yb - 7)]), 0.55, MADEIRA)
    pm = rect(POSTE_X - 1, 74, POSTE_X + 3, yb - 3)
    c.r(pm, clip(0.45 - 0.25 * (X > POSTE_X + 1) + 0.25 * (X == POSTE_X - 1) + 0.12 * (veio - 0.5)), MADEIRA)
    c.r(rect(cx - 6, 72, POSTE_X + 4, 76), clip(0.5 + 0.25 * (Y == 72) - 0.2 * (Y == 75)), MADEIRA)
    c.m(traco([(POSTE_X, 92), (POSTE_X - 12, 77)], 2), "#472a17")
    esfera(c, POSTE_X + 1, 72, 2.4, MADEIRA)
    hx = cx - 3
    tubo(c, [(hx, 76), (hx, 84), (hx - 1.5, 87), (hx - 3, 85)], 0.6, FERRO)
    # Arame do gancho ao furo do ângulo superior.
    sup = mapa_osso([(0.30, 0.11)])[0]
    c.m(traco([(hx - 1, 86), sup]), "#6a6a76")
    # O osso: corpo fino com as bordas arredondadas (mais grossas), a fossa supraespinal em cima e a infraespinal
    # embaixo, côncavas; a crista da espinha saliente com a sombra que ela joga na fossa de baixo; o pilar grosso da
    # borda lateral; o acrômio espesso e chato; o coracoide como um dedo cilíndrico; a cavidade da glenoide.
    corpo_pts = mapa_osso(chaikin(CORPO))
    acr_pts = mapa_osso(chaikin(ACROMIO))
    corpo = poly(corpo_pts) | poly(acr_pts)
    xn = (X + 0.5 - (cx - alt * sx * 0.47)) / (alt * sx)
    yn = (Y + 0.5 - (cy - alt * 0.48)) / alt
    mancha = fbm(1092, 6)
    k1, k2, k3 = erodir(corpo, 1), erodir(corpo, 2), erodir(corpo, 4)
    v = 0.34 + 0.3 * np.clip(xn, 0, 1) + 0.08 * (mancha - 0.5)
    v += 0.1 * k1 * ~k2 + 0.06 * k2 * ~k3                       # a borda arredondada (lábio grosso)
    v -= 0.08 * k3 * np.clip(1 - np.abs(yn - 0.6) * 3, 0, 1)   # o fundo côncavo da fossa infraespinal
    v -= 0.12 * (corpo & ~k1) * (xn < 0.5)                      # a borda do lado escuro
    lat = traco(mapa_osso(chaikin([(0.62, 0.45), (0.56, 0.58), (0.47, 0.72), (0.36, 0.88), (0.29, 0.97)], 2, False)), 3)
    v += 0.16 * (lat & corpo)
    c.r(corpo, clip(v), MARFIM, pont=0.35)
    c.m(lat & corpo & ~np.roll(lat, 1, 1), "#4a3c28", 0.5)     # o sulco ao lado do pilar
    linha = mapa_osso(chaikin(ESPINHA, 2, False))
    c.m(traco([(x, y + 2) for (x, y) in linha], 3) & corpo, "#2e2416", 0.55)            # sombra da crista
    tubo(c, linha, 1.6, MARFIM, r1=1.1, luz=(0.4, -0.9), pont=0.3, mascara=corpo)
    c.m(traco([(x, y - 1.2) for (x, y) in linha]) & corpo, "#f6ecd0", 0.7)
    # Acrômio espesso: face de cima clara, beira de baixo escura.
    acr = poly(acr_pts)
    ya = mapa_osso([(0.0, 0.16)])[0][1]
    c.r(acr, clip(0.58 + 0.2 * (Y < ya) + 0.12 * (xn > 0.8) + 0.05 * (mancha - 0.5)), MARFIM, pont=0.3)
    c.m(acr & ~np.roll(acr, -1, 0), "#2e2416", 0.8)
    c.m(acr & ~np.roll(acr, 1, 0), "#f6ecd0", 0.7)
    # Coracoide: dedo cilíndrico que sobe e curva para fora.
    tubo(c, mapa_osso([(0.545, 0.17), (0.54, 0.10), (0.565, 0.055), (0.61, 0.05), (0.635, 0.065)]), 2.2, MARFIM,
         r1=1.6, luz=(0.5, -0.8), pont=0.3)
    # Glenoide: cavidade rasa de perfil, com o lábio claro e o fundo em sombra.
    glen = poly(mapa_osso(chaikin(GLENOIDE)))
    c.r(glen, clip(0.62 + 0.25 * (xn > 0.74) - 0.3 * erodir(glen, 1)), MARFIM, pont=0.3)
    c.m(glen & ~erodir(glen, 1) & (xn > 0.72), "#f6ecd0", 0.8)
    colo = traco(mapa_osso([(0.66, 0.24), (0.645, 0.32), (0.66, 0.40)]), 1)
    c.m(colo & corpo, "#4a3c28", 0.7)
    c.m(corpo & (mancha > 0.68), "#8c7854", 0.3)                                         # amarelado da idade
    for (fx_, fy_) in ((0.33, 0.50), (0.27, 0.62), (0.40, 0.38)):                       # forames nutrícios
        (px, py), = mapa_osso([(fx_, fy_)])
        c.p(px, py, "#2e2416")
    (px, py), = mapa_osso([(0.30, 0.11)])
    c.m(elip(px, py, 1, 1), "#140e08")
    esp_l = traco([(x, y - 1.2) for (x, y) in linha])
    c.contornar("#140c06", 0.55)
    # Contraluz: a lanterna fica atrás e à direita; a borda do lado dela acende.
    dir_luz = corpo & ~np.roll(corpo, -1, 1)
    topo = corpo & ~np.roll(corpo, 1, 0) & (X > cx - 4)
    e.m(dir_luz, "#ffc878", 0.7)
    e.m(topo & ~dir_luz, "#ffc878", 0.35)
    e.m(esp_l & corpo & (X > cx + 4), "#ffe0a0", 0.25)
    return c, e, corpo


# ─────────────────────────────── A lanterna de latão ───────────────────────────────
def lanterna() -> tuple[Camada, Camada, Camada]:
    """Lanterna de projeção de latão sobre a mesinha: corpo cilíndrico rebitado com cintas, tampa cônica, chaminé com
    furos e chapéu, tubo da lente com anéis, janelinha de vidro âmbar, alça; na mesa a almotolia, a caixa de lâminas
    de vidro e um pano. Devolve (albedo, emissivo, furos da chaminé)."""
    c, e, furos = Camada(), Camada(), Camada()
    lx, ly = LANTERNA
    veio = ruido(1101, 10, 1)
    # Mesinha.
    yt = 180
    c.r(rect(552, yt, 626, yt + 5), clip(0.5 + 0.3 * (Y == yt) - 0.2 * (Y > yt + 3) + 0.15 * (veio - 0.5)), CARVALHO)
    c.r(rect(554, yt + 5, 624, yt + 10), clip(0.32 + 0.1 * (veio - 0.5)), CARVALHO)
    for xp in (557, 619):
        c.r(rect(xp, yt + 10, xp + 4, 256), clip(0.45 + 0.25 * (X == xp) - 0.25 * (X == xp + 3)), CARVALHO)
    c.r(rect(557, 236, 623, 239), 0.4, CARVALHO)
    # Corpo cilíndrico.
    x0, x1, y0, y1 = lx - 14, lx + 15, ly - 22, ly + 24
    corpo = rect(x0, y0, x1, y1)
    t = (X + 0.5 - x0) / (x1 - x0)
    cil = np.cos((t - 0.38) * math.pi)
    c.r(corpo, clip(0.18 + 0.62 * cil + 0.06 * (veio - 0.5)), LATAO)
    for yc in (y0 + 2, y0 + 16, y1 - 4):
        cinta = corpo & (Y >= yc) & (Y < yc + 3)
        c.r(cinta, clip(0.22 + 0.7 * cil + 0.1 * (Y == yc)), LATAO)
        for xr in range(x0 + 3, x1 - 1, 5):
            rebite(c, xr, yc + 1, LATAO)
    c.m(corpo & (np.abs(t - 0.3) < 0.02), "#fff0b8", 0.7)                                 # risco de brilho
    c.m(corpo & (fbm(1102, 4) > 0.68), "#3e5a3a", 0.25)                                   # zinabre
    # Base com pés.
    c.r(rect(x0 - 3, y1, x1 + 3, y1 + 3), clip(0.3 + 0.6 * np.cos(((X - x0 + 3) / (x1 - x0 + 6) - 0.38) * math.pi)), LATAO)
    for xp in (x0 - 1, x1 - 2):
        c.r(rect(xp, y1 + 3, xp + 3, yt), 0.4, LATAO)
    # Tampa cônica, chaminé com furos e chapéu.
    c.r(poly([(x0 - 2, y0), (x1 + 2, y0), (lx + 7, y0 - 9), (lx - 6, y0 - 9)]),
        clip(0.2 + 0.6 * np.cos(((X - x0) / (x1 - x0) - 0.38) * math.pi) + 0.1 * (Y < y0 - 5)), LATAO)
    ch = rect(lx - 6, y0 - 34, lx + 7, y0 - 9)
    tc = (X + 0.5 - (lx - 6)) / 13
    c.r(ch, clip(0.2 + 0.6 * np.cos((tc - 0.38) * math.pi)), LATAO)
    for k in range(4):
        for j in range(3):
            fx_, fy_ = lx - 3 + j * 3.5, y0 - 30 + k * 5
            c.m(elip(fx_, fy_, 0.9, 0.9), "#140a02")
            furos.m(elip(fx_, fy_, 0.8, 0.8), "#ffc060")
    c.r(poly([(lx - 11, y0 - 34), (lx + 12, y0 - 34), (lx + 4, y0 - 41), (lx - 3, y0 - 41)]),
        clip(0.25 + 0.55 * (Y < y0 - 37) + 0.2 * (X < lx)), LATAO)
    esfera(c, lx + 0.5, y0 - 42, 2, LATAO)
    # Alça de arame no topo de trás.
    c.m(traco([(x1 - 2, y0 - 4), (x1 + 6, y0 - 14), (x1 + 4, y0 + 6)]), "#4e320e")
    c.m(traco([(x1 - 1, y0 - 4), (x1 + 7, y0 - 14)]), "#c8983c", 0.6)
    # Tubo da lente (aponta para a esquerda, para o pano) com anéis e a rosca de foco.
    lx0, ly0 = LENTE
    tubo(c, [(x0 + 1, ly0), (lx0 + 3, ly0)], 7.5, LATAO, luz=(0, -1))
    tubo(c, [(x0 - 2, ly0), (x0 + 1, ly0)], 9, LATAO, luz=(0, -1))
    for xa in range(int(lx0) + 6, x0 - 2, 3):
        c.m(rect(xa, ly0 - 7, xa + 1, ly0 + 8), "#4e320e", 0.5)
    tubo(c, [(lx0 - 1, ly0), (lx0 + 3, ly0)], 8.6, LATAO, luz=(0, -1))
    lente = elip(lx0 - 1, ly0, 2.2, 7.2)
    e.m(lente, "#fff0c8")
    e.m(elip(lx0 - 1.5, ly0 - 1, 1.2, 4.5), "#ffffff")
    # Janelinha redonda de vidro âmbar na porta lateral (com aro e trinco).
    jx, jy = lx + 2, ly + 4
    c.r(elip(jx, jy, 6, 6), clip(0.6 - 0.3 * (X > jx)), LATAO)
    e.m(elip(jx, jy, 4.2, 4.2), "#ff8a2a")
    e.m(elip(jx - 1, jy - 1, 2.4, 2.4), "#ffc060")
    e.m(rect(jx - 4, jy - 0.5, jx + 4, jy + 0.5) & elip(jx, jy, 4.2, 4.2), "#7a3a10")
    c.r(rect(jx + 6, jy - 1, jx + 9, jy + 2), 0.6, FERRO)
    # Almotolia de latão, caixa de lâminas de vidro e o pano dobrado.
    c.r(poly([(601, yt), (613, yt), (611, yt - 8), (603, yt - 8)]), clip(0.3 + 0.5 * (X < 606)), LATAO)
    tubo(c, [(608, yt - 8), (612, yt - 18), (618, yt - 20)], 0.7, LATAO, r1=0.4)
    cx_ = rect(562, yt - 7, 578, yt)
    c.r(cx_, clip(0.4 + 0.25 * (Y == yt - 7) + 0.1 * ruido(1103, 2)), MADEIRA)
    for k in range(5):
        c.m(rect(564 + k * 3, yt - 11, 565 + k * 3, yt - 7), "#b0c8c8", 0.6)
    c.r(poly([(592, yt), (602, yt), (603, yt - 3), (594, yt - 4)]), 0.55, LINHO)
    c.contornar("#060402", 0.55)
    return c, e, furos


def candelabro() -> tuple[Camada, Camada]:
    """Candelabro de chão de ferro forjado: tripé com voluta, haste torcida, três braços e as velas."""
    c, e = Camada(), Camada()
    cx, yb = CANDELABRO
    for dx in (-8, 8, 0):
        tubo(c, [(cx, yb - 12), (cx + dx, yb - 2), (cx + dx * 1.2, yb)], 0.8, FERRO)
    for yy in range(int(yb - 90), int(yb - 12)):
        c.m(rect(cx - 1, yy, cx + 2, yy + 1), "#383842" if (yy % 4) < 2 else "#1d1d24")
    esfera(c, cx + 0.5, yb - 52, 2, FERRO)
    tubo(c, [(cx - 12, yb - 94), (cx - 12, yb - 90), (cx - 6, yb - 86), (cx, yb - 88), (cx + 6, yb - 86),
             (cx + 12, yb - 90), (cx + 12, yb - 94)], 0.8, FERRO)
    acesa = PERIODO != "manha"
    for (vx, vy, a) in ((cx - 12, yb - 94, 9), (cx + 0.5, yb - 97, 12), (cx + 12, yb - 94, 8)):
        _vela(c, e, vx, vy, alt=a, acesa=acesa)
    c.contornar("#060404", 0.4)
    return c, e


# ─────────────────────────────── Piso, bancos e primeiro plano ───────────────────────────────
def chao() -> Camada:
    """Piso de lajes de pedra em perspectiva: juntas, cantos gastos, tom por laje, manchas de cera embaixo das velas."""
    c = Camada()
    m = Y >= CHAO_Y
    fx, fy = FUGA
    dy = np.maximum(Y + 0.5 - fy, 1)
    prof = 2400.0 / dy
    fila = np.floor(prof / 2.4)
    fs = prof / 2.4 - fila
    u = (X + 0.5 - fx) / dy * 5.0 + hash2(fila, 3, 1111) * 0.9
    col = np.floor(u)
    fr = u - col
    larg_px = dy / 5.0
    passo = 2400.0 / dy ** 2 / 2.4
    junta = (fr < 1.0 / larg_px) | (fs < passo * 1.1)
    tom = 0.36 + 0.22 * hash2(fila, col, 1112) + 0.08 * (fbm(1113, 12) - 0.5)
    tom += 0.1 * (fs > 1 - passo * 2) - 0.1 * (fr > 1 - 1.5 / larg_px)
    tom -= 0.12 * np.clip((CHAO_Y + 10 - Y) / 10, 0, 1)
    c.r(m & ~junta, clip(tom), LAJE)
    c.m(m & junta, "#0a090c")
    c.m(m & ~junta & (fbm(1114, 4) > 0.7), "#6a6058", 0.25)
    for (wx, wy) in ((CANDELABRO[0] - 3, CANDELABRO[1] + 1), (CANDELABRO[0] + 6, CANDELABRO[1] - 2)):
        c.m(elip(wx, wy, 2, 0.8), "#d4c8a4", 0.7)
    return c


def banco(c: Camada, x0, x1, ys, s: float, seed: int) -> None:
    """Banco comprido de plateia (visto de trás, um pouco de cima): tampo de duas tábuas, borda da frente, pés de
    tábua recortada com o rasgo, a travessa e as cavilhas."""
    veio = ruido(seed, 12 * s, 1)
    esp_t, esp_b = 5 * s, 4 * s
    topo = rect(x0, ys, x1, ys + esp_t)
    c.r(topo, clip(0.55 + 0.12 * (veio - 0.5) + 0.12 * (Y < ys + 1.2 * s) - 0.05 * (Y > ys + 3 * s)), CARVALHO)
    c.m(topo & (np.abs(Y - (ys + esp_t * 0.5)) < 0.5), "#22160c", 0.8)                     # junta das tábuas
    c.m(topo & (fbm(seed + 1, 5) > 0.72), "#cca068", 0.25)                                   # gasto do uso
    frente = rect(x0, ys + esp_t, x1, ys + esp_t + esp_b)
    c.r(frente, clip(0.3 + 0.1 * (veio - 0.5) + 0.1 * (Y < ys + esp_t + 1)), CARVALHO)
    pe_alt = 22 * s
    for xp in (x0 + 10 * s, x1 - 18 * s, (x0 + x1) / 2):
        pe = rect(xp, ys + esp_t + esp_b, xp + 8 * s, ys + esp_t + esp_b + pe_alt)
        pe &= ~(elip(xp + 4 * s, ys + esp_t + esp_b + pe_alt, 2.5 * s, 5 * s))
        c.r(pe, clip(0.35 + 0.2 * (X < xp + 2 * s) - 0.15 * (X > xp + 6 * s)), CARVALHO)
        c.m(elip(xp + 4 * s, ys + esp_t + esp_b + 4 * s, 1.0 * s, 2 * s), "#0a0604")
        for k in (1.5, 6.5):
            c.p(xp + k * s, ys + 1.5 * s, "#1a1008")
    c.r(rect(x0 + 10 * s, ys + esp_t + esp_b + pe_alt * 0.55, x1 - 10 * s, ys + esp_t + esp_b + pe_alt * 0.55 + 2.5 * s),
        0.32, CARVALHO)


def bancos() -> Camada:
    """A fileira de bancos de trás (nítida): dois bancos com o corredor no meio."""
    c = Camada()
    banco(c, -6, 150, 290, 1.0, 1121)
    banco(c, 172, 318, 288, 0.96, 1122)
    c.contornar("#060402", 0.5)
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocado): a fileira da frente de bancos e a ponta da cortina."""
    c = Camada()
    banco(c, -30, 176, 330, 1.6, 1131)
    banco(c, 206, 420, 334, 1.6, 1132)
    return c


# ─────────────────────────────── Luz que atravessa ───────────────────────────────
def brilho_do_pano(trama: np.ndarray, dentro: np.ndarray, dens: np.ndarray) -> np.ndarray:
    """Luz da lanterna atravessando o linho (RGB em float, arte 640 x 360): ponto quente perto da lente, queda para
    as bordas, a trama, o miolo âmbar e a sombra azul-ardósia com densidade de radiografia."""
    u, v, _ = uv_do_pano()
    du, dv = (u - 0.74) / 0.55, (v - 0.46) / 0.62
    quente = np.exp(-(du ** 2 + dv ** 2) * 1.4)
    i = (0.30 + 0.5 * quente) * trama
    i = i * 0.85 + np.floor(i * 6) / 6 * 0.15                                     # anéis de pixel art na queda
    ambar = hexa("#e0782c")[None, None] * (1 - quente[:, :, None]) + hexa("#ffd08a")[None, None] * quente[:, :, None]
    luz = ambar * i[:, :, None]
    ardosia = hexa("#34445e")[None, None] * (0.16 + 0.14 * quente[:, :, None]) * trama[:, :, None]
    d = np.clip(dens, 0, 1)[:, :, None] ** 0.8
    out = luz * (1 - d) + ardosia * d
    return out * dentro[:, :, None]


def cone_da_lanterna(osso: np.ndarray, bloqueio: np.ndarray) -> np.ndarray:
    """Cone de luz da lente até as costas do pano (só o pedaço que aparece à direita do pano), com a sombra do osso
    cortando o ar: cada ponto olha de volta para a lente e vê se o osso está no caminho."""
    lx, ly = LENTE
    dx, dy = X + 0.5 - lx, Y + 0.5 - ly
    cx = OSSO[0] + OSSO[2] * OSSO[3] * 0.25
    ok = dx < -1
    ang = np.arctan2(dy, -dx)
    cone = np.clip(1 - (np.abs(ang + 0.02) / 0.78) ** 3, 0, 1) * ok
    dist = np.hypot(dx, dy)
    i = cone * np.exp(-dist / 140) * np.clip(-dx / 6, 0, 1)
    # Sombra: projetar o ponto no plano do osso (x = cx) e olhar a máscara.
    s = np.where(ok, (cx - lx) / np.where(ok, dx, -1), 0)
    qx = np.clip(lx + s * dx, 0, W - 1).astype(np.int32)
    qy = np.clip(ly + s * dy, 0, H - 1).astype(np.int32)
    passa = (X < cx - 6) & ok
    somb = osso[qy, qx] & passa
    i = i * (1 - 0.88 * somb)
    i *= 1 - bloqueio
    return i.astype(np.float32)


def feixe_seteira(trans: np.ndarray, desl: float, L: float) -> np.ndarray:
    """Feixe volumétrico da seteira: o vão arrastado na direção do sol até o chão (com as barras)."""
    acc = np.zeros((H, W), np.float32)
    x0, y0, x1, y1 = JANELA
    so = np.zeros((H, W), np.float32)
    so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
    passos = 44
    dxt, dyt = desl, (CHAO_Y + L) - (y0 + y1) / 2
    for k in range(1, passos + 1):
        q = k / passos
        sx, sy = int(round(dxt * q)), int(round(dyt * q))
        acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 3) * (1 - q) ** 1.1 / passos * 4.0
    acc[:TETO_Y + 2] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 8)[:, :, 0]


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#a8b4c8", k_amb=0.5, sol="#e8f0ff", k_sol=0.95, k_feixe=0.6, desl=120, L=44,
                      k_vela=0.0, k_lamp=0.0, k_lant=1.0, quente="#ffe8c8", fria="#1c2c48"),
        "tarde": dict(amb="#8a6a6a", k_amb=0.36, sol="#ffa45a", k_sol=1.0, k_feixe=0.6, desl=160, L=50,
                      k_vela=0.55, k_lamp=0.8, k_lant=1.0, quente="#ffcf90", fria="#2a1a3a"),
        "noite": dict(amb="#34446e", k_amb=0.4, sol="#88a8f0", k_sol=0.45, k_feixe=0.16, desl=50, L=40,
                      k_vela=1.0, k_lamp=0.0, k_lant=1.15, quente="#ffd8a0", fria="#0a1428"),
    }[P]

    c_par = parede()
    c_set, e_set, trans = seteira()
    c_cort = sanefa_cortinas()
    c_prat, e_prat = prateleira()
    c_pano, pano_m, trama = pano()
    dens = sombra_no_pano()
    c_cx = caixilho()
    c_osso, e_osso, osso_m = suporte_osso()
    c_lan, e_lan, furos = lanterna()
    c_cand, e_cand = candelabro()
    c_chao = chao()
    c_banc = bancos()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente.
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    img = sobre(img, desfocar_rgba(ampliar(c_par.c), 1.0))
    img = sobre(img, desfocar_rgba(ampliar(c_set.c), 1.0))
    parede_m = (YA < CHAO_Y)[:, :, None]
    a = desfocar_rgba(ampliar(c_prat.c), 0.9)
    img = img * (1 - 0.5 * sombra_projetada(a[:, :, 3], 2, 3, 5)[:, :, None] * parede_m)
    img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.5))
    # Sombras de contato no piso.
    ao = Camada()
    for (cx, cy, rx, ry, k) in ((XL - 3, PE_L, 22, 3, 0.7), (XR + 3, PE_R, 16, 2.5, 0.6), (POSTE_X + 1, 262, 18, 2.5, 0.6),
                                (589, 256, 40, 3, 0.6), (CANDELABRO[0], CANDELABRO[1], 12, 2, 0.6), (75, 232, 60, 4, 0.5),
                                (80, 312, 90, 4, 0.7), (245, 310, 80, 4, 0.7), (360, 246, 110, 6, 0.35)):
        ao.m(elip(cx, cy, rx, ry), "#000000", k)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 7)[:, :, 3:4])
    # Atrás do pano: a lanterna e o suporte com o osso (a mesa e o osso jogam sombra na parede com a luz da lente).
    a_lan = desfocar_rgba(ampliar(c_lan.c), 0.4)
    img = sobre(img, a_lan)
    a_osso = desfocar_rgba(ampliar(c_osso.c), 0.2)
    img = sobre(img, a_osso)
    a_pano = desfocar_rgba(ampliar(c_pano.c), 0.3)
    img = sobre(img, a_pano)
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_cx, 0.2), (c_cand, 0.3), (c_cort, 0.7), (c_banc, 0.5)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])

    # ── Luz: ambiente (multiplica) + seteira, pano aceso, lanterna, velas e lamparinas (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    x0, y0, x1, y1 = JANELA
    cxw = (x0 + x1) / 2
    luz += (luz_pontual(cxw, (y0 + y1) / 2, 60, 1.4) * 0.5)[:, :, None] * sol * cfg["k_sol"]
    mancha = luz_pontual(cxw + cfg["desl"] + 10, CHAO_Y + cfg["L"] + 6, 34, 0.35) * (1 - 0.7 * frente_alfa)
    luz += (mancha * 0.9)[:, :, None] * sol * cfg["k_sol"]
    kl = cfg["k_lant"]
    # O pano aceso é uma fonte grande: banha o piso na frente, os bancos e, de leve, a sala.
    pcx, pcy = (XL + XR) / 2 + 20, (TL + BL) / 2
    luz += (luz_pontual(pcx, pcy + 30, 230, 0.75) * 0.55)[:, :, None] * hexa("#ffa850") * kl
    luz += (luz_pontual(pcx - 10, CHAO_Y + 40, 140, 0.4) * 0.6)[:, :, None] * hexa("#ffb060") * kl
    luz += (luz_pontual(pcx - 140, 250, 330, 0.55) * 0.3)[:, :, None] * hexa("#ff9a48") * kl     # chega à plateia
    # A lanterna: vazamento quente em volta, e a lente forte no osso e no suporte (por trás).
    lx, ly = LANTERNA
    luz += (luz_de_chama(lx, ly, 70, 1.1, 3) * 0.9)[:, :, None] * hexa("#ff9a40") * kl
    luz += (luz_pontual(OSSO[0] + 6, OSSO[1], 34, 1.5) * 0.55)[:, :, None] * hexa("#ffc070") * kl
    # Os furos da chaminé jogam pintinhas de luz na parede e nas vigas.
    fu = np.zeros((H, W), np.float32)
    g = np.random.default_rng(1141)
    for _ in range(26):
        ang = g.uniform(-2.6, -0.5)
        rr = g.uniform(18, 70)
        fx_, fy_ = lx + 0.5 + math.cos(ang) * rr * 1.2, ly - 50 + math.sin(ang) * rr * 0.6
        fu += elip(fx_, fy_, 1.2 + rr / 50, 1.0 + rr / 60).astype(np.float32) * (1 - rr / 90)
    luz += desfocar_f(ampliar(fu[:, :, None]), 2) * hexa("#ffb050") * 0.7 * kl
    kv, kp = cfg["k_vela"], cfg["k_lamp"]
    cx_, cb = CANDELABRO
    luz += (luz_de_chama(cx_, cb - 100, 80, 1.0, 9) * 0.7)[:, :, None] * hexa("#ff9440") * kv
    for (vx, vy) in VELAS_PRAT:
        luz += (luz_de_chama(vx, vy - 14, 58, 1.0, 11) * 0.6)[:, :, None] * hexa("#ff9440") * kv
    for (px, py) in (LAMP_PRAT, LAMP_PAR):
        luz += (luz_de_chama(px, py, 64, 0.9, 13) * 0.6)[:, :, None] * hexa("#ff9040") * kp
    img = img * luz

    # ── O pano aceso por trás (emissivo): a luz atravessa o linho e a escápula vira sombra.
    br = brilho_do_pano(trama, pano_m, dens)
    br_g = desfocar_f(ampliar(br), 0.8)
    pano_a = desfocar(ampliar(pano_m[:, :, None].astype(np.float32)), 0.6)
    img = img + br_g * 1.0 * kl * pano_a
    img += desfocar_f(br_g, 22) * 0.35 * kl + desfocar_f(br_g, 60) * 0.25 * kl          # o pano clareia o ar em volta
    # A sombra do caixilho fica escura sobre o próprio brilho (a madeira é opaca).
    a_cx = desfocar_rgba(ampliar(c_cx.c), 0.2)
    cor_cx = a_cx[:, :, :3] * luz
    img = img * (1 - a_cx[:, :, 3:4]) + cor_cx * a_cx[:, :, 3:4]

    # ── Cone de luz da lanterna com a sombra do osso no ar, e poeira.
    bloq = np.clip(pano_m.astype(np.float32) + (X < XR + 7) * (Y > TR - 14) * (Y < BR + 8), 0, 1)
    bloq = np.maximum(bloq, (c_cx.c[:, :, 3] > 0.5).astype(np.float32))
    cone = cone_da_lanterna(osso_m, bloq)
    cone_g = desfocar_f(ampliar(cone[:, :, None]), 4)[:, :, 0]
    img += cone_g[:, :, None] * hexa("#ffc070") * 0.55 * kl
    g = np.random.default_rng(1142)
    poeira = np.zeros(img.shape[:2], np.float32)
    fe = feixe_seteira(trans, cfg["desl"], cfg["L"])
    calor = np.clip(cone_g * 2.2 + fe * 1.2, 0, 1)
    for _ in range(14000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.04 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    cor_po = hexa("#ffd090") * (cone_g[:, :, None] > fe[:, :, None] * 0.5) + sol * (cone_g[:, :, None] <= fe[:, :, None] * 0.5)
    img += poeira * cor_po * 0.5
    img += fe[:, :, None] * sol * cfg["k_feixe"]

    # ── Emissivos: seteira, lente e janelinha, contraluz do osso, velas e lamparinas, com halo.
    for ecam, r, ganho, kh in ((e_set, 0.8, cfg["k_sol"] * 1.1, 0.5), (e_lan, 0.3, 1.25 * kl, 1.2),
                               (e_osso, 0.4, 0.8 * kl, 0.35), (furos, 0.2, 0.9 * kl, 0.4),
                               (e_prat, 0.3, 1.0, 0.8), (e_cand, 0.3, 1.0, 0.9)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        if ecam is e_osso:
            img = img + em[:, :, :3] * em[:, :, 3:4] * ganho
        else:
            img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 20) * 0.8) * ganho * kh
    # Brilho forte da lente (a fonte).
    img += (luz_pontual(LENTE[0] - 1, LENTE[1], 9, 1.0) * 1.2)[:, :, None] * hexa("#fff0c8") * kl

    # Reflexo do pano no piso de pedra polido pelo uso.
    st = np.exp(-((XA - pcx) / 70) ** 2) * np.clip(1 - (YA - BL - 8) / 50, 0, 1) * (YA > BL + 8) * (1 - frente_alfa)
    img += desfocar(st[:, :, None], 4) * hexa("#ffa850") * 0.12 * kl

    # ── Primeiro plano desfocado e escurecido (a fileira da frente contra a luz do pano).
    fr = desfocar_rgba(ampliar(c_frente.c), 6)
    img = sobre(img, fr * np.array([0.5, 0.33, 0.24, 1], np.float32) * np.concatenate([luz * 0.9 + 0.1, np.ones_like(luz[:, :, :1])], 2))
    borda_fr = np.clip(fr[:, :, 3] - np.roll(fr[:, :, 3], 6, 0), 0, 1)[:, :, None]
    img += borda_fr * hexa("#ff9a50") * 0.3 * kl

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.75), 0, 3)
    img += desfocar_f(claro, 10) * 0.3 + desfocar_f(claro, 40) * 0.26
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
    img *= 1 - 0.2 * calma
    v = (xn - 0.62) ** 2 * 1.1 + (YS / (H * ESC) - 0.48) ** 2 * 1.5
    img *= (1 - np.clip(v - 0.06, 0, 1) * 0.85)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"sombras-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
