#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: o TRIBUNAL DAS CONTROVÉRSIAS (10/12/2026).

Usado em todo vídeo para julgar uma controvérsia (o livro contra a banca); a coruja-juíza pousa na bancada.
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_pediatria.py (de onde vem o
jeito de montar) e de scripts/cenarios/video_reabilitacao.py (de onde vêm a classe Camada, os pincéis, os materiais e
as funções de montagem): pintada em pixel art 640 x 360, camada por camada, com sementes fixas e rampas de 5 a 8 tons
com pontilhado ordenado, e montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, manchas de
sol no assoalho com a sombra dos caixilhos, feixes volumétricos com poeira, velas com queda em degraus, o brilho frio
do negatoscópio, bloom, mapeamento de tom, correção de cor, vinheta e grão.

A sala (audiência antiga e aconchegante): teto de caixotões de madeira escura, cornija de dentículos, parede alta
forrada de veludo vinho adamascado entre pilastras caneladas, lambri de almofadas entalhadas, assoalho de tábuas com a
passadeira vinho no corredor.
À esquerda (calma e escura, o vídeo escreve ali): a estante alta de livros de capa de couro (lombadas sem letra), o
armário de escaninhos com rolos de pergaminho, a arandela de latão apagada de dia, o lustre de argola com velas
pendurado do teto e duas fileiras de bancos vazios da galeria.
Do centro para a direita: a bancada do juiz alta sobre o estrado de dois degraus (frente de almofadas em arco,
pilastras, sanefa de veludo com franja dourada e borlas), o tampo com o martelo e o cepo, o tinteiro com a pena, a
pilha de autos e dois castiçais de três braços; atrás dela a cadeira de espaldar alto de veludo com tachas e o
espaldar entalhado da parede com o grande relógio de mostrador de marfim (só traços, sem números) e, ao lado, a
balança de latão de dois pratos num consolo (um prato mais baixo); as duas janelas altas em arco com caixilho de
chumbo, cortinas de veludo presas com cordão e a vista da cidade (telhados, chaminés, árvores, céu da hora).
No poço do tribunal: a mesa da acusação (esquerda) e a da defesa (direita), com toalha de veludo e franja, pilhas de
livros grossos, rolos de pergaminho com lacre, papéis, a lamparina de latão de cúpula verde e, na mesa da direita, o
negatoscópio antigo de madeira com duas radiografias acesas (ombro e escápula); a balaustrada torneada de madeira com
o portãozinho aberto e os postes de latão com o cordão de veludo; na frente, desfocados, os encostos dos bancos da
galeria. Sem pessoas, sem texto legível, sem símbolo religioso (nenhuma cruz, nenhum brasão).

PONTO DE POUSO DA CORUJA (sprite 44 x 32 ampliado 5x = 220 x 160 em 1920 x 1080): os pés no meio do tampo da
bancada, em (1395, 417) na tela de 1920 x 1080 (arte 640 x 360: (465, 139)). A caixa livre para o sprite, com os pés
nessa linha, é x 1285..1505 e y 257..417 (arte: x 428..502, y 86..139): ali o tampo fica vazio (o martelo, o tinteiro,
os autos e os castiçais ficam de fora, em x < 425 e x > 505 da arte) e atrás só há o veludo do espaldar e a cadeira.
Em porcentagem da tela: pés em 72,7% da largura e 38,6% da altura.

Horas: manha (sol claro pelas janelas, feixes com poeira, manchas de sol no assoalho, velas apagadas), tarde (sol
baixo laranja, manchas compridas, velas acesas fracas), noite (luar azul pelas janelas, castiçais, lustre, lamparina
e negatoscópio como luzes principais).
Saída: public/pixel/videos/tribunal-{manha,tarde,noite}.webp (1920 x 1080) e tribunal-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_tribunal.py [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    CERA, COURO, ESC, FERRO, FREIXO, H, LATAO, PEDRA, W, X, XA, XS, Y, YA, YS, Camada, ampliar,
    clip, desfocar, desfocar_f, desfocar_rgba, elip, esfera, fbm, hash2, hexa, luz_de_chama, luz_pontual, poly, rampa,
    rect, ruido, sobre, sombra_projetada, traco, tubo,
)

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "manha"

# Pontos de referência (pixels da arte).
CHAO_Y = 214                      # parede encontra o assoalho
TETO_Y = 14                       # fim do teto de caixotões
CORNIJA_Y = 26                    # fim da cornija
LAMBRI_Y = 152                    # começo do lambri de almofadas
FUGA = (450.0, 108.0)             # ponto de fuga (altura dos olhos)
JANELAS = [(294, 40, 338, 182), (582, 40, 626, 182)]   # x0, y0, x1, y1 dos vãos das janelas altas
TRAVESSA_Y = 128
BANCADA = (372, 558)              # frente da bancada (x)
TAMPO_Y = 139                     # linha do tampo onde a coruja pousa
POUSO = (465, 139)                # pés da coruja (arte); em 1920 x 1080: (1395, 417)
RELOGIO = (465, 55, 19)           # centro e raio do mostrador
BALANCA = (541, 58)               # topo da coluna da balança
CASTICAIS = ((392, 112), (538, 112))   # chama do meio de cada castiçal de três braços
LUSTRE = (236, 70)                # centro da argola do lustre
LUSTRE_R = (22, 4.0)
ARANDELA = (156, 96)              # arandela da parede esquerda
LAMPARINA = (262, 200)            # lamparina de cúpula verde na mesa da acusação
NEGATO = (548, 170, 616, 214)     # x0, y0, x1, y1 do negatoscópio na mesa da defesa
MESA_E = (226, 336, 222, 262)     # x0, x1, y do tampo (frente), y do pé
MESA_D = (520, 636, 222, 262)
GRADE_Y = (290, 318)              # balaustrada: topo do corrimão e base

# Materiais próprios do tribunal.
VELUDO = rampa(["#16040a", "#260810", "#3a0c18", "#521222", "#6c1a2c", "#882636", "#a23644", "#bc525a"])
MOGNO = rampa(["#0c0503", "#170a06", "#24110a", "#33180e", "#442114", "#572c1a", "#6e3a22", "#884a2c"])
NOGUEIRA = rampa(["#140c06", "#21140a", "#301e10", "#422a17", "#56381f", "#6c4828", "#865a33", "#a06e40"])
MARFIM = rampa(["#4a4232", "#6c624c", "#908468", "#b0a486", "#ccc0a2", "#e2d8bc", "#f2ead4"])
PERGAMINHO = rampa(["#3e3020", "#5e4a30", "#806644", "#a2845a", "#c0a274", "#d8be92", "#ecd8b0"])
VERDE_L = rampa(["#06140e", "#0c2218", "#143426", "#1e4a36", "#2c6448", "#3e7e5c", "#5a9a74"])     # couro verde
AZUL_L = rampa(["#080e1c", "#10182c", "#18243e", "#223452", "#2e4668", "#405c80"])                 # couro azul
VINHO_L = rampa(["#1a0606", "#2c0c0a", "#421410", "#5c1e18", "#782a20", "#94382a"])                # couro vinho
OCRE_L = rampa(["#2a1a08", "#44300e", "#624616", "#805e20", "#9e782e", "#ba9442"])                 # couro ocre
CAPAS = (VINHO_L, VERDE_L, AZUL_L, OCRE_L, COURO, MOGNO)
LACRE = rampa(["#2a0404", "#4a0a08", "#701410", "#962018", "#b8362a"])


def esc_chao(yb: float) -> float:
    """Escala de um objeto apoiado no assoalho na linha yb (1 na parede do fundo)."""
    return (yb - FUGA[1]) / (CHAO_Y - FUGA[1])


def fuga_x(x: float, y_de: float, y_para: float) -> float:
    """Leva um ponto do chão (x, y_de) para a linha y_para seguindo a reta até o ponto de fuga."""
    return FUGA[0] + (x - FUGA[0]) * (y_para - FUGA[1]) / (y_de - FUGA[1])


def borda(m: np.ndarray, dy: int = 1, dx: int = 0) -> np.ndarray:
    """Pixels da máscara cujo vizinho (dy, dx) está fora dela."""
    return m & ~np.roll(np.roll(m, dy, 0), dx, 1)


# ─────────────────────────────── Teto, cornija, parede de veludo e lambri ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    nf = ruido(1011, 3)
    n_l = fbm(1012, 30)
    fx, fy = FUGA
    # Teto de caixotões: vigas longitudinais correndo para o ponto de fuga e travessas, com o fundo dos caixotões
    # rebaixado e uma moldura de luz embaixo de cada viga.
    teto = Y < TETO_Y
    dy = np.maximum(fy - (Y + 0.5), 1)
    u = (X + 0.5 - fx) / dy * 3.2
    k = np.floor(u)
    fr = u - k
    larg = dy / 3.2
    prof = 1000.0 / dy
    tv = (prof * 0.9) % 1.0
    viga_l = fr < 0.22
    viga_t = tv < 0.2
    veio = ruido(1013, 12, 1)
    c.r(teto, clip(0.18 + 0.08 * (veio - 0.5) + 0.05 * hash2(k, np.floor(prof * 0.9), 1014)), MOGNO)
    c.r(teto & (viga_l | viga_t), clip(0.42 + 0.1 * (veio - 0.5) + 0.2 * (fr < 0.08) - 0.1 * (tv > 0.15)), MOGNO)
    c.m(teto & ~viga_l & ~viga_t & (fr < 0.22 + 1.2 / larg), "#050202", 0.6)       # sombra da viga no caixotão
    c.m(teto & ~viga_l & ~viga_t & (np.abs(fr - 0.61) < 0.06) & (np.abs(tv - 0.6) < 0.08), "#a07226", 0.7)  # florão
    c.m(teto & (Y < 3), "#000000", 0.4)
    # Cornija: friso de dentículos, gola de folhas e o filete dourado.
    cor = rect(0, TETO_Y, W, CORNIJA_Y)
    c.r(cor, clip(0.5 + 0.2 * (Y == TETO_Y) - 0.25 * (Y == TETO_Y + 1) + 0.06 * (nf - 0.5)), NOGUEIRA)
    dent = rect(0, TETO_Y + 3, W, TETO_Y + 7)
    c.r(dent & ((X % 5) < 3), clip(0.6 + 0.2 * ((X % 5) == 0) - 0.2 * (Y == TETO_Y + 6)), NOGUEIRA)
    c.m(dent & ((X % 5) >= 3), "#0a0503", 0.85)
    gola = rect(0, TETO_Y + 8, W, TETO_Y + 11)
    folha = np.abs(((X + 0.5) % 6) - 3) + np.abs(Y - TETO_Y - 9.5) * 1.6 < 2.6
    c.r(gola, clip(0.32 + 0.35 * folha + 0.15 * (Y == TETO_Y + 8)), NOGUEIRA)
    c.r(rect(0, CORNIJA_Y - 2, W, CORNIJA_Y - 1), 0.5 + 0.3 * (((X % 7) < 4)), LATAO, a=0.85)
    c.m(rect(0, CORNIJA_Y - 1, W, CORNIJA_Y), "#000000", 0.6)
    # Parede de veludo vinho adamascado (y 26..152), em painéis entre pilastras.
    vel = rect(0, CORNIJA_Y, W, LAMBRI_Y)
    xm, ym = (X + 6) % 26, (Y - CORNIJA_Y) % 34
    lin = np.floor((Y - CORNIJA_Y) / 34)
    xm = np.where(lin % 2 == 1, (X + 19) % 26, xm)
    dxm, dym = (xm - 13) / 9.5, (ym - 17) / 14
    ogiva = np.abs(np.abs(dxm) + dym ** 2 * 0.9 - 0.7) < 0.12
    miolo = (np.abs(dxm) * 1.4 + np.abs(dym)) < 0.42
    folhas = (np.abs(np.abs(dxm) - 0.35) < 0.12) & (np.abs(dym - 0.3) < 0.18)
    desenho = ogiva | miolo | folhas
    pelo = ruido(1015, 1.2, 4)
    tv_ = 0.42 + 0.12 * (n_l - 0.5) + 0.08 * (pelo - 0.5) + 0.12 * desenho - 0.05 * ((ym < 1) & False)
    tv_ -= 0.18 * np.clip((CORNIJA_Y + 8 - Y) / 8, 0, 1)
    c.r(vel, clip(tv_), VELUDO)
    c.m(vel & desenho & (pelo > 0.6), "#c25a62", 0.12)
    gasto = vel & (fbm(1016, 10) > 0.7)
    c.m(gasto, "#2a0810", 0.35)                                                        # veludo puído
    # Pilastras caneladas de nogueira entre os painéis (capitel de folhas e base).
    for xp in (6, 82, 158, 268, 360, 570, 636):
        pil = rect(xp - 5, CORNIJA_Y, xp + 6, LAMBRI_Y)
        cana = (np.abs(((X - xp + 5) % 3.6) - 1.8) < 0.7) & (Y > CORNIJA_Y + 10) & (Y < LAMBRI_Y - 8)
        c.r(pil, clip(0.5 + 0.25 * (X == xp - 5) - 0.3 * (X == xp + 5) - 0.18 * cana + 0.05 * (nf - 0.5)), NOGUEIRA)
        cap = rect(xp - 7, CORNIJA_Y, xp + 8, CORNIJA_Y + 9)
        c.r(cap, clip(0.55 + 0.25 * (Y == CORNIJA_Y + 1) - 0.25 * (Y == CORNIJA_Y + 8)
                      + 0.25 * (np.abs(((X - xp) % 4) - 2) + np.abs(Y - CORNIJA_Y - 4) < 1.6)), NOGUEIRA)
        c.m(rect(xp - 7, CORNIJA_Y + 5, xp + 8, CORNIJA_Y + 6), "#a07226", 0.55)
        base_ = rect(xp - 7, LAMBRI_Y - 8, xp + 8, LAMBRI_Y)
        c.r(base_, clip(0.5 + 0.25 * (Y == LAMBRI_Y - 8) - 0.2 * (Y > LAMBRI_Y - 3)), NOGUEIRA)
        c.m(rect(xp - 8, CORNIJA_Y, xp - 7, LAMBRI_Y), "#000000", 0.4)
        c.m(rect(xp + 8, CORNIJA_Y, xp + 10, LAMBRI_Y), "#000000", 0.3)
    # Galão dourado em volta de cada painel de veludo.
    for (a, b) in ((14, 74), (90, 150), (166, 260), (276, 352), (368, 562), (578, 628)):
        gal = (rect(a, CORNIJA_Y + 4, b, LAMBRI_Y - 4) & ~rect(a + 2, CORNIJA_Y + 6, b - 2, LAMBRI_Y - 6))
        c.r(gal, clip(0.45 + 0.3 * ((X + Y) % 3 == 0)), LATAO, a=0.7)
    # Lambri de almofadas entalhadas (y 152..214): travessas, montantes e almofadas com bisel.
    lam = rect(0, LAMBRI_Y, W, CHAO_Y)
    veio_l = ruido(1017, 1.2, 12)
    c.r(lam, clip(0.4 + 0.1 * (veio_l - 0.5) + 0.04 * (nf - 0.5)), MOGNO)
    for xa in range(2, W, 36):
        a0, a1 = xa + 4, xa + 32
        for (b0, b1) in ((LAMBRI_Y + 6, LAMBRI_Y + 34), (LAMBRI_Y + 38, CHAO_Y - 10)):
            alm = rect(a0, b0, a1, b1)
            bis = alm & ~rect(a0 + 3, b0 + 3, a1 - 3, b1 - 3)
            topo_b = bis & ((Y - b0) < (X - a0)) & ((Y - b0) < (a1 - X))
            esq_b = bis & ((X - a0) <= (Y - b0)) & ((X - a0) < (b1 - Y))
            c.r(alm, clip(0.36 + 0.1 * (veio_l - 0.5)), MOGNO)
            c.r(topo_b | esq_b, 0.62, MOGNO)
            c.r(bis & ~topo_b & ~esq_b, 0.16, MOGNO)
            c.m(rect(a0 - 1, b0 - 1, a1 + 1, b0), "#000000", 0.5)
            c.m(rect(a0 - 1, b1, a1 + 1, b1 + 1), "#a06e40", 0.25)
            if b1 - b0 > 20:                                                    # losango entalhado no meio
                lz = (np.abs(X - (a0 + a1) / 2) / 7 + np.abs(Y - (b0 + b1) / 2) / 9) < 1
                lz2 = (np.abs(X - (a0 + a1) / 2) / 4 + np.abs(Y - (b0 + b1) / 2) / 6) < 1
                c.r(lz & ~lz2, clip(0.55 - 0.3 * (X > (a0 + a1) / 2)), MOGNO)
                c.r(lz2, 0.3, MOGNO)
    topo = rect(0, LAMBRI_Y - 3, W, LAMBRI_Y + 3)
    c.r(topo, clip(0.55 + 0.35 * (Y == LAMBRI_Y - 3) + 0.1 * (Y == LAMBRI_Y - 2) - 0.3 * (Y == LAMBRI_Y + 2)), NOGUEIRA)
    c.m(rect(0, LAMBRI_Y - 4, W, LAMBRI_Y - 3), "#000000", 0.5)
    rod = rect(0, CHAO_Y - 8, W, CHAO_Y)
    c.r(rod, clip(0.36 + 0.3 * (Y == CHAO_Y - 8) - 0.03 * (Y - CHAO_Y + 8) + 0.06 * (veio_l - 0.5)), NOGUEIRA)
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030201", 0.8)
    return c


# ─────────────────────────────── A cidade lá fora ───────────────────────────────
def vista() -> tuple[np.ndarray, np.ndarray]:
    """A cidade vista pelas janelas altas: céu da hora, nuvens, telhados de telha e ardósia com chaminés, uma torre
    de relógio cívica ao longe (sem cruz), copas de árvores. Devolve (rgb, brilho extra: sol, lua, janelas acesas)."""
    P = PERIODO
    ceu = {"manha": ("#5a96da", "#98c6ee", "#e4f2f2"), "tarde": ("#46387e", "#d07a84", "#ffcc86"),
           "noite": ("#040a20", "#0b183e", "#1c2c58")}[P]
    a, b, c_ = (hexa(k) for k in ceu)
    t = np.clip((Y - 40) / 120, 0, 1)
    tq = (np.floor(t * 20 + (ruido(1101, 3) - 0.5) * 1.3) / 20)[:, :, None]
    rgb = np.where(tq < 0.55, a + (b - a) * (tq / 0.55), b + (c_ - b) * np.clip((tq - 0.55) / 0.45, 0, 1))
    extra = np.zeros((H, W, 3), np.float32)
    if P == "manha":
        nuv = ruido(1102, 20, 6) * 0.6 + ruido(1103, 7, 3) * 0.4
        forma = np.clip((nuv - 0.5) * 5, 0, 1) * np.clip(1 - np.abs(Y - 82) / 30, 0, 1)
        rgb = rgb + (hexa("#ffffff") - rgb) * (np.floor(forma * 4) / 4 * 0.75)[:, :, None]
        for (sx, sy) in ((322, 66),):
            d = np.hypot(X - sx, Y - sy)
            rgb = rgb + hexa("#fff6d8") * (np.clip(1 - d / 34, 0, 1) ** 2 * 0.8)[:, :, None]
            extra += (d < 5)[:, :, None] * hexa("#fff8e0") * 1.2
    elif P == "tarde":
        nuv = ruido(1104, 14, 2.5)
        faixa = np.clip((nuv - 0.55) * 4, 0, 1) * np.clip(1 - np.abs(Y - 104) / 34, 0, 1)
        rgb = rgb + (hexa("#ff9a7a") - rgb) * (np.floor(faixa * 3) / 3 * 0.55)[:, :, None]
        d = np.hypot(X - 316, (Y - 126) * 1.15)
        rgb = rgb + hexa("#ffc870") * (np.clip(1 - d / 46, 0, 1) ** 2 * 0.9)[:, :, None]
        disco = d < 7
        rgb[disco] = hexa("#fff4c8")
        extra[disco] = hexa("#fff0c0") * 1.4
    else:
        g = np.random.default_rng(1105)
        for _ in range(260):
            x, y = int(g.random() * W), int(40 + g.random() ** 1.3 * 90)
            rgb[y, x] += hexa("#dfe6ff") * (0.35 + g.random() * 0.7)
        mx, my = 606, 70
        lua = np.hypot(X - mx, Y - my)
        rgb += (np.exp(-lua / 16) * 0.5)[:, :, None] * hexa("#8aa6e0")
        disco = (lua < 6.5) & ~(np.hypot(X - mx - 3, Y - my + 1.8) < 5.4)
        rgb[disco] = hexa("#f4f2e0")
        extra[disco] = hexa("#e8ecff") * 0.6
    # Morros azulados e a torre cívica ao longe (relógio redondo, cúpula, sem cruz).
    crista = 150 - 8 * (0.6 * ruido(1106, 30)[0] + 0.4 * ruido(1107, 9)[0])
    serra = Y >= crista[None, :]
    cs = {"manha": ("#8aa0c0", "#a8bcd6"), "tarde": ("#9a6a8a", "#c08a92"), "noite": ("#101a3a", "#18264a")}[P]
    rgb = np.where(serra[:, :, None], hexa(cs[0]) + (hexa(cs[1]) - hexa(cs[0])) * ruido(1108, 3, 9)[:, :, None], rgb)
    ct = {"manha": ("#6a6e80", "#9aa0b0"), "tarde": ("#5a3e54", "#a0707a"), "noite": ("#0c1228", "#18203a")}[P]
    for (tx, larg_, topo_) in ((316, 6, 100), (606, 7, 108)):
        torre = rect(tx - larg_ / 2, topo_, tx + larg_ / 2, 160) | elip(tx, topo_, larg_ / 2 + 0.5, 4) & (Y < topo_)
        torre |= traco([(tx, topo_ - 4), (tx, topo_ - 8)])
        rgb = np.where(torre[:, :, None], hexa(ct[0]) + (hexa(ct[1]) - hexa(ct[0])) * (X < tx)[:, :, None] * 0.8, rgb)
        mostr = elip(tx, topo_ + 8, 1.6, 1.6)
        rgb = np.where(mostr[:, :, None], hexa("#e8dcc0") if P != "noite" else hexa("#ffd890"), rgb)
        if P == "noite":
            extra[mostr] = hexa("#ffc870") * 0.5
    # Telhados da cidade: fileiras de casas com telhado de duas águas, chaminés e janelinhas.
    g = np.random.default_rng(1109)
    cores_tel = {"manha": (("#8a4a34", "#b0644a"), ("#4a5260", "#6a7484"), ("#9a5a3a", "#c07a52")),
                 "tarde": (("#6a2e2a", "#c0644a"), ("#3a3448", "#7a6070"), ("#7a3a2a", "#d08a5a")),
                 "noite": (("#140e18", "#20182a"), ("#0e1020", "#181c30"), ("#16101a", "#221a28"))}[P]
    paredes = {"manha": ("#c8b496", "#e0d0b0"), "tarde": ("#a07868", "#e0a880"), "noite": ("#1a1a2a", "#262636")}[P]
    for fila, (yb, alt) in enumerate(((168, 10), (178, 13), (190, 16))):
        x = 280.0 - g.random() * 10
        while x < 640:
            lw = 14 + g.random() * 14 + fila * 3
            h_ = alt + g.random() * 5
            topo = yb - h_
            cume = topo - 5 - g.random() * 4 - fila
            tel = cores_tel[int(g.integers(0, 3))]
            casa = rect(x, topo, x + lw, yb + 8)
            rgb = np.where(casa[:, :, None], hexa(paredes[0]) + (hexa(paredes[1]) - hexa(paredes[0])) * (0.5 + 0.4 * ruido(1110 + fila, 1.5))[:, :, None] * (X < x + lw * 0.6)[:, :, None], rgb)
            jan = casa & (((X - x) % 6) < 2) & (((Y - topo) % 7) > 2) & (((Y - topo) % 7) < 5) & (Y > topo + 1)
            if P == "noite":
                acesa = jan & (hash2(np.floor((X - x) / 6), np.floor((Y - topo) / 7) + fila * 13 + int(x), 1111) > 0.72)
                rgb = np.where(acesa[:, :, None], hexa("#ffc070"), np.where(jan[:, :, None], hexa("#0a0a14"), rgb))
                extra[acesa] += hexa("#ffb060") * 0.5
            else:
                rgb = np.where(jan[:, :, None], hexa("#2a3040"), rgb)
            telh = poly([(x - 1.5, topo + 0.5), (x + lw / 2, cume), (x + lw + 1.5, topo + 0.5)])
            listra = ((Y - cume) % 2) < 1
            rgb = np.where(telh[:, :, None], np.where((X < x + lw / 2)[:, :, None], hexa(tel[1]), hexa(tel[0])) * np.where(listra, 0.88, 1.0)[:, :, None], rgb)
            if g.random() < 0.6:
                chx = x + lw * (0.25 + 0.5 * g.random())
                ch = rect(chx - 1.5, cume - 3, chx + 1.5, topo + 2)
                rgb = np.where(ch[:, :, None], hexa(tel[0]) * 0.8, rgb)
                if P != "manha" or g.random() < 0.5:                             # fumaça da chaminé
                    fum = elip(chx + 3, cume - 7, 3, 2) | elip(chx + 7, cume - 10, 3.5, 2)
                    cf = hexa({"manha": "#d8dce4", "tarde": "#c8a0a0", "noite": "#20243a"}[P])
                    rgb = np.where(fum[:, :, None], rgb * 0.5 + cf * 0.5, rgb)
            x += lw + 1 + g.random() * 3
    # Copas de árvores na frente dos telhados.
    cv = {"manha": ("#2e5a32", "#4e7e40", "#8ab060"), "tarde": ("#3a3a26", "#6a5a30", "#c8904a"),
          "noite": ("#06120e", "#0c1c1c", "#16282a")}[P]
    copas = np.zeros((H, W), bool)
    tom = np.zeros((H, W), np.float32)
    for _ in range(46):
        x, y = 280 + g.random() * 360, 182 + g.random() * 10
        r = 4 + g.random() * 6
        m = elip(x, y, r, r * 0.9)
        tom = np.where(m, np.clip(0.5 - 0.45 * (X - x) / r - 0.35 * (Y - y) / r, 0, 1), tom)
        copas |= m
    tom = tom * 0.8 + 0.2 * ruido(1112, 1.6)
    cop = np.where((tom < 0.35)[:, :, None], hexa(cv[0]), np.where((tom < 0.68)[:, :, None], hexa(cv[1]), hexa(cv[2])))
    rgb = np.where(copas[:, :, None], cop, rgb)
    if P == "noite":
        rgb *= 0.9
    return rgb.astype(np.float32), extra


def janelas() -> tuple[Camada, Camada, np.ndarray]:
    """As duas janelas altas em arco pleno: aro de nogueira moldurado com o fecho entalhado, vão fundo, caixilho de
    carvalho com mainel e travessas, vidraça em retângulos de chumbo (alguns vidros esverdeados ou com bolha), o
    peitoril e a tranqueta de latão. Devolve (albedo, emissivo, transmissão 0..1)."""
    c, e = Camada(), Camada()
    trans = np.zeros((H, W), np.float32)
    rgb, extra = vista()
    nf = ruido(1121, 2)
    for (x0, y0, x1, y1) in JANELAS:
        cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
        cyA = y0 + rr

        def dentro(f=0.0):
            arco = (Y < cyA) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) <= rr - f)
            reto = (Y >= cyA) & (X >= x0 + f) & (X < x1 - f) & (Y < y1 - max(f, 0))
            return arco | reto

        vao = dentro(0)
        aro = dentro(-7) & ~vao & (Y < y1)
        d_ = np.where(Y < cyA, np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) - rr, np.maximum(x0 - X - 0.5, X + 0.5 - x1))
        c.r(aro, clip(0.4 + 0.3 * (np.abs(d_ - 2) < 1) - 0.25 * (np.abs(d_ - 4.5) < 0.8) + 0.1 * (X < cx) + 0.05 * (nf - 0.5)), NOGUEIRA)
        c.m(aro & (np.abs(d_ - 6) < 0.8), "#a07226", 0.55)
        fecho = rect(cx - 5, y0 - 9, cx + 5, y0 + 2) & ~vao
        c.r(fecho, clip(0.62 + 0.2 * (X < cx - 2) - 0.25 * (X > cx + 2) - 0.2 * (Y > y0)), NOGUEIRA)
        c.m(elip(cx, y0 - 4, 2.2, 2.6) & ~elip(cx, y0 - 4, 1, 1.2), "#a07226", 0.8)
        revel = vao & ~dentro(4)
        c.r(revel, np.where(X > cx, 0.16, 0.34) + 0.05 * nf, MOGNO)
        vid = dentro(4)
        quadro = vid & ~dentro(5.5)
        mainel = vid & (np.abs(X + 0.5 - cx) < 1.4)
        trav = vid & ((np.abs(Y + 0.5 - TRAVESSA_Y) < 1.4) | (np.abs(Y + 0.5 - (cyA + 4)) < 1.2))
        mad = quadro | mainel | trav
        c.r(mad, clip(0.45 + 0.25 * (~np.roll(mad, 1, 0)) - 0.2 * (~np.roll(mad, -1, 1)) + 0.06 * (nf - 0.5)), NOGUEIRA)
        # Vidraça de retângulos de chumbo (mais altos que largos), com o arco em leque no alto.
        ang = np.arctan2(Y + 0.5 - cyA, X + 0.5 - cx)
        leque = (Y < cyA) & ((np.abs(((ang + math.pi) % (math.pi / 6))) < 0.07) | (np.abs(np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) - rr * 0.5) < 0.6))
        grade = (Y >= cyA) & ((((X - x0) % 6.5) < 0.8) | (((Y - y0) % 9) < 0.8))
        chumbo = vid & ~mad & (leque | grade)
        vidro = vid & ~mad & ~chumbo
        c.m(chumbo, "#16161a")
        cel = hash2(np.floor((X - x0) / 6.5), np.floor((Y - y0) / 9) + 31 * (X > cx), 1122)
        transp = 0.62 + 0.32 * cel
        tint = np.where((cel > 0.86)[:, :, None], hexa("#d8f0c8"), np.where((cel < 0.1)[:, :, None], hexa("#f0e4c4"), 1.0))
        reflexo = 0.08 * ((((X - x0) % 6.5) > 1) & (((X - x0) % 6.5) < 2.2) & (((Y - y0) % 9) > 5))
        e.c[vidro, :3] = (rgb * transp[:, :, None] * tint + reflexo[:, :, None])[vidro]
        e.c[vidro, 3] = 1.0
        e.c[vidro, :3] += extra[vidro]
        c.m(vidro, "#000000")
        trans += vidro * transp + chumbo * 0.1
        c.r(rect(cx - 2, TRAVESSA_Y - 4, cx + 2, TRAVESSA_Y - 1), 0.6, LATAO)
        for yy in (70, 150):
            c.r(rect(x0 + 4, yy, x0 + 7, yy + 3), 0.45, FERRO)
            c.r(rect(x1 - 7, yy, x1 - 4, yy + 3), 0.45, FERRO)
        # Peitoril moldurado.
        c.r(rect(x0 - 9, y1, x1 + 9, y1 + 4), clip(0.62 + 0.25 * (Y == y1) - 0.12 * (Y - y1) + 0.05 * (nf - 0.5)), NOGUEIRA)
        c.m(rect(x0 - 7, y1 + 4, x1 + 7, y1 + 6), "#000000", 0.55)
    c.contornar("#060302", 0.35)
    return c, e, trans


def cortinas() -> Camada:
    """Cortinas de veludo vinho de cada lado das janelas, pregas como cilindros, presas a meia altura por cordão
    dourado com borla, galão dourado na beira e bainha no chão; a sanefa franzida no alto e o varão de latão."""
    c = Camada()
    nf = ruido(1131, 1.5, 6)
    for (x0, y0, x1, y1) in JANELAS:
        yv = y0 - 12
        yt = 120
        yc = CHAO_Y - 2
        for lado in (-1, 1):
            bx = x0 if lado < 0 else x1
            s_alto = np.clip((Y - yv) / (yt - yv), 0, 1)
            s_baixo = np.clip((Y - yt) / (yc - yt), 0, 1)
            dentro_d = np.where(Y < yt, 6 - 16 * s_alto ** 1.3, -10 + 8 * s_baixo ** 0.7)
            fora_d = np.where(Y < yt, -14 + 0 * s_alto, -14 - 4 * s_baixo ** 1.5)
            xi = bx - lado * dentro_d
            xo = bx - lado * fora_d
            if lado > 0 and x1 > 600:
                xo = np.minimum(xo, W + 4)
            lo, hi = np.minimum(xi, xo), np.maximum(xi, xo)
            m = (Y >= yv) & (Y < yc) & (X + 0.5 >= lo) & (X + 0.5 < hi)
            tt = (X + 0.5 - lo) / np.maximum(hi - lo, 1)
            prega = np.sin((tt + 0.03 * np.sin(Y * 0.18 + lado)) * math.pi * 2 * 3.5)
            v = 0.46 + 0.22 * prega + 0.06 * (nf - 0.5) - 0.22 * np.clip(1 - np.abs(Y - yt) / 5, 0, 1)
            c.r(m, clip(v), VELUDO)
            c.m(m & (prega < -0.8), "#0a0204", 0.55)
            c.m(m & (prega > 0.92) & (np.abs(Y - yt) > 6), "#d07078", 0.22)
            # Galão dourado na borda de dentro.
            beira = m & (np.abs(X + 0.5 - xi) < 1.3)
            c.r(beira, clip(0.5 + 0.3 * ((Y % 3) == 0)), LATAO)
            c.m(m & (Y >= yc - 3), "#0a0204", 0.3)
            xa_c = float(bx - lado * (-10))
            c.m(traco([(xa_c - lado * 3, yt - 2), (xa_c + lado * 2, yt + 1), (xa_c + lado * 7, yt)], 1), "#e6c066")
            c.m(traco([(xa_c - lado * 3, yt), (xa_c + lado * 2, yt + 2.5), (xa_c + lado * 7, yt + 1)], 1), "#775018")
            tubo(c, [(xa_c + lado * 2, yt + 2), (xa_c + lado * 2, yt + 12)], 1.1, LATAO, r1=2.2)
            for k in range(-2, 3):
                c.p(xa_c + lado * 2 + k, yt + 13, "#775018")
        # Sanefa franzida com franja.
        san = rect(x0 - 16, yv - 2, x1 + 16, yv + 9 + 3 * np.cos((X - x0) / (x1 - x0 + 32) * math.pi * 6) ** 2)
        if x1 > 600:
            san &= X < W
        c.r(san, clip(0.5 + 0.2 * np.sin((X - x0) * 0.9) - 0.15 * (Y > yv + 7) + 0.05 * (nf - 0.5)), VELUDO)
        fr_ = borda(san, -1) | np.roll(borda(san, -1), 1, 0)
        c.r(np.roll(fr_, 1, 0) & ((X % 2) == 0), 0.6, LATAO)
        tubo(c, [(x0 - 20, yv - 3), (x1 + 20, yv - 3)], 1.3, LATAO)
        for xa in (x0 - 21, x1 + 21):
            esfera(c, xa, yv - 3, 2.6, LATAO)
    c.contornar("#060203", 0.5)
    return c


# ─────────────────────────────── Atrás da bancada: espaldar, relógio, balança e cadeira ───────────────────────────────
ARANDELA_B = (388, 76)            # arandela de latão à esquerda do espaldar
HORAS = {"manha": (9, 10), "tarde": (16, 40), "noite": (22, 5)}


def relogio(c: Camada) -> None:
    """O grande relógio de parede: caixa redonda de nogueira com molduras em anel, aro de latão, mostrador de
    marfim com traços de hora e de minuto (sem números), anel interno, ponteiros de ferro azulado com a hora do
    período, o eixo de latão e o reflexo do vidro."""
    cx, cy, r = RELOGIO
    d = np.hypot(X + 0.5 - cx, Y + 0.5 - cy)
    ang = np.arctan2(Y + 0.5 - cy, X + 0.5 - cx)
    caixa = d <= r + 6
    luzc = -np.cos(ang + 2.3)                                       # luz vinda de cima à esquerda
    c.r(caixa, clip(0.5 + 0.22 * luzc * (d > r + 3) + 0.25 * (np.abs(d - r - 4.5) < 0.7) - 0.2 * (np.abs(d - r - 2.6) < 0.6)), NOGUEIRA)
    for k in range(16):                                              # contas entalhadas no anel de fora
        a = k * math.pi / 8
        c.r(elip(cx + math.cos(a) * (r + 4.6), cy + math.sin(a) * (r + 4.6), 1.0, 1.0), 0.8 - 0.35 * (math.sin(a) > 0), LATAO)
    aro = (d <= r + 2.2) & (d > r)
    c.r(aro, clip(0.5 + 0.35 * luzc + 0.1 * (d > r + 1.2)), LATAO)
    mostr = d <= r
    c.r(mostr, clip(0.72 + 0.12 * luzc * (d / r) - 0.25 * (d > r - 1.2) + 0.04 * (ruido(1201, 2) - 0.5)), MARFIM)
    c.m(mostr & (np.abs(d - (r - 2.5)) < 0.45), "#3a3024", 0.7)          # anel dos minutos
    c.m(mostr & (np.abs(d - (r - 7)) < 0.45), "#3a3024", 0.55)            # anel interno
    for k in range(60):
        a = k * math.pi / 30 - math.pi / 2
        if k % 5:
            c.p(cx + math.cos(a) * (r - 3.4), cy + math.sin(a) * (r - 3.4), "#4a4030", 0.8)
        else:
            larg = 1.6 if k % 15 == 0 else 0.9
            c.m(traco([(cx + math.cos(a) * (r - 3), cy + math.sin(a) * (r - 3)),
                       (cx + math.cos(a) * (r - 6.5), cy + math.sin(a) * (r - 6.5))], 2 if larg > 1 else 1), "#1e1a16")
    c.m(mostr & (d < 4.5) & (np.abs(((ang + math.pi) % (math.pi / 4)) - math.pi / 8) < 0.25), "#b0a486", 0.6)  # rosácea guilhochê
    hh, mm = HORAS[PERIODO]
    am = mm / 60 * 2 * math.pi - math.pi / 2
    ah = ((hh % 12) + mm / 60) / 12 * 2 * math.pi - math.pi / 2
    for (a, comp, larg) in ((ah, r * 0.5, 2), (am, r * 0.78, 1)):
        c.m(traco([(cx - math.cos(a) * 3, cy - math.sin(a) * 3), (cx + math.cos(a) * comp, cy + math.sin(a) * comp)], larg), "#141a2a")
        px_, py_ = cx + math.cos(a) * comp * 0.72, cy + math.sin(a) * comp * 0.72
        c.m(elip(px_, py_, 1.2, 1.2), "#141a2a")
    esfera(c, cx, cy, 1.8, LATAO)
    c.m(mostr & (np.abs(d - r * 0.7) < 1.2) & (ang > -2.6) & (ang < -1.7), "#ffffff", 0.35)   # reflexo do vidro
    c.m(mostr & (np.abs(d - r * 0.55) < 0.6) & (ang > -2.4) & (ang < -2.0), "#ffffff", 0.3)


def balanca(c: Camada) -> None:
    """Balança de latão de dois pratos num consolo entalhado: base redonda em degraus, coluna torneada com nós, o
    fiel em cima, o travessão com as pontas em gota inclinado, as correntes em triângulo e os pratos fundos, um mais
    baixo que o outro (a controvérsia pesa)."""
    bx, by = BALANCA
    # Prateleira de nogueira moldurada sobre duas mãos-francesas em voluta, presa no veludo.
    veio = ruido(1205, 1, 6)
    tabua = rect(bx - 19, 98, bx + 20, 102)
    c.r(tabua, clip(0.5 + 0.38 * (Y == 98) + 0.1 * (Y == 99) - 0.28 * (Y == 101) + 0.06 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(bx - 19, 100, bx + 20, 101) & ((X % 4) < 2), "#a07226", 0.35)
    for xm_ in (bx - 13, bx + 13):
        mao = poly([(xm_ - 2, 102), (xm_ + 2, 102), (xm_ + 2, 104), (xm_ + 0.5, 112), (xm_ - 1, 114), (xm_ - 2, 112)])
        c.r(mao, clip(0.42 + 0.3 * (X < xm_) - 0.2 * (Y > 110)), NOGUEIRA)
        c.r(elip(xm_ + 0.5, 105, 2.2, 2.2) & ~elip(xm_ + 0.5, 105, 1, 1), clip(0.62 - 0.3 * (X > xm_ + 1)), NOGUEIRA)
        c.m(rect(xm_ - 3, 114, xm_ + 3, 115), "#000000", 0.35)
    c.m(rect(bx - 18, 102, bx + 19, 103), "#000000", 0.55)
    # Base em degraus e coluna torneada.
    c.r(elip(bx, 97, 9, 1.8) | rect(bx - 9, 95, bx + 9, 97), clip(0.45 + 0.4 * (Y < 96) - 0.3 * (X > bx + 5)), LATAO)
    c.r(elip(bx, 94, 6, 1.4) | rect(bx - 6, 92, bx + 6, 94), clip(0.5 + 0.35 * (Y < 93) - 0.3 * (X > bx + 3)), LATAO)
    tubo(c, [(bx, 92), (bx, 62)], 1.2, LATAO)
    for (yk, rk) in ((86, 2.4), (76, 2.0), (66, 1.8)):
        esfera(c, bx, yk, rk, LATAO, ry=rk * 0.7)
    # Fiel e travessão (inclinado: o prato da direita pesa mais).
    tubo(c, [(bx, 62), (bx, 54)], 0.6, LATAO)
    esfera(c, bx, 53, 1.4, LATAO)
    incl = 0.09
    xa, xb = bx - 19, bx + 19
    ya, yb = 59.5 - 19 * incl, 59.5 + 19 * incl
    tubo(c, [(xa, ya), (bx, 59.5), (xb, yb)], 0.9, LATAO)
    c.m(poly([(bx - 2, 59), (bx + 2, 59), (bx, 64)]), "#4e320e")
    for (px_, py_) in ((xa, ya), (xb, yb)):
        esfera(c, px_, py_, 1.5, LATAO)
    # Correntes em triângulo e os pratos.
    for (px_, py_, queda) in ((xa, ya, 22), (xb, yb, 28)):
        yp = py_ + queda
        for dx in (-6.5, 0, 6.5):
            for t in np.linspace(0, 1, int(queda / 1.6)):
                qx, qy = px_ + dx * t, py_ + 2 + (yp - py_ - 2) * t
                c.p(qx, qy, "#e6c066" if int(t * 20) % 2 else "#775018", 0.95)
        prato = elip(px_, yp + 1, 8, 3.2) & (Y >= yp)
        c.r(prato, clip(0.35 + 0.5 * np.exp(-((X - px_ + 3) ** 2) / 8) - 0.25 * (Y > yp + 2.5)), LATAO)
        c.r(elip(px_, yp, 8, 1.4), clip(0.72 - 0.35 * (X > px_ + 3)), LATAO)
        c.m(elip(px_, yp, 6.5, 0.8), "#4e320e", 0.7)
        c.p(px_ - 4, yp + 2, "#fff0b8")
    # O que pesa em cada prato: uma pena (leve) e um livrinho com lacre (a banca).
    pxa, ypa = xa, ya + 22
    c.m(traco([(pxa - 4, ypa - 1), (pxa + 4, ypa - 4)]), "#e2d8bc")
    c.m(traco([(pxa - 2, ypa - 2), (pxa + 3, ypa - 4)]), "#b0a486", 0.8)
    pxb, ypb = xb, yb + 28
    c.r(rect(pxb - 4, ypb - 4, pxb + 4, ypb - 1), clip(0.5 + 0.3 * (Y == ypb - 4)), VINHO_L)
    c.m(rect(pxb - 4, ypb - 2, pxb + 3, ypb - 1), "#d8be92", 0.8)
    c.m(elip(pxb + 2, ypb - 3, 1.1, 1.1), "#b8362a")


def espaldar() -> tuple[Camada, Camada]:
    """O espaldar entalhado na parede atrás da bancada (no lugar de qualquer brasão): colunas torneadas, frontão
    partido com volutas e o relógio no meio, friso com a janelinha do pêndulo, o pano de veludo com galão dourado
    atrás da cadeira; ao lado, a balança no consolo e a arandela de latão. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    nf = ruido(1211, 2)
    veio = ruido(1212, 1, 9)
    x0, x1 = 406, 524
    cx = RELOGIO[0]
    # Pano de veludo atrás da cadeira (com franzido vertical e galão dourado).
    pano = rect(x0 + 10, 84, x1 - 10, TAMPO_Y + 2)
    c.r(pano, clip(0.38 + 0.14 * np.sin((X - x0) * 0.7) + 0.06 * (nf - 0.5) - 0.18 * (Y < 88)), VELUDO)
    c.r(pano & ~rect(x0 + 13, 87, x1 - 13, TAMPO_Y + 4), clip(0.5 + 0.3 * ((X + Y) % 3 == 0)), LATAO)
    # Colunas torneadas.
    for xc in (x0 + 5, x1 - 5):
        col = rect(xc - 4, 34, xc + 5, TAMPO_Y + 2)
        perfil = 0.5 + 0.35 * np.cos((X + 0.5 - xc) / 4.5 * math.pi / 2 + 0.6)
        anel = np.abs(((Y - 34) % 14) - 7) < 1
        c.r(col, clip(perfil - 0.25 * anel + 0.15 * (((Y - 34) % 14) == 6) + 0.05 * (veio - 0.5)), NOGUEIRA)
        c.m(col & (np.abs(X + 0.5 - xc - 0.5) < 0.6) & ~anel, "#a06e40", 0.25)
        cap = rect(xc - 6, 30, xc + 7, 35)
        c.r(cap, clip(0.55 + 0.3 * (Y == 30) - 0.3 * (Y == 34)), NOGUEIRA)
        c.m(rect(xc - 6, 32, xc + 7, 33), "#a07226", 0.6)
    # Frontão partido em volutas sobre o relógio e o fundo de nogueira em volta dele.
    fundo = rect(x0 + 9, 28, x1 - 9, 84)
    c.r(fundo, clip(0.3 + 0.08 * (veio - 0.5) + 0.05 * (nf - 0.5)), NOGUEIRA)
    ddx = np.abs(X + 0.5 - cx)
    t_ = np.clip((x1 - 4 - cx - ddx) / (x1 - 4 - cx - 10), 0, 1)
    ytop = 33 - 15 * np.sin(t_ * math.pi / 2) ** 1.4
    front = (ddx < x1 - cx + 2) & (ddx > 9) & (Y >= ytop) & (Y < 34)
    prof_ = Y - ytop
    c.r(front, clip(0.36 + 0.45 * (prof_ < 1.2) + 0.15 * ((prof_ >= 1.2) & (prof_ < 2.2)) - 0.25 * ((prof_ >= 3) & (prof_ < 4))
                    + 0.05 * (veio - 0.5)), NOGUEIRA)
    c.m(front & (prof_ >= 4.5) & (prof_ < 5.5) & ((X % 3) == 0), "#a07226", 0.6)          # dentículos dourados
    for lado in (-1, 1):
        vx = cx + lado * 11
        c.r(elip(vx, 19.5, 3.4, 3.4), clip(0.5 + 0.3 * (Y < 19) - 0.25 * (X * lado > vx * lado + 1)), NOGUEIRA)
        c.m(elip(vx, 19.5, 3.4, 3.4) & (np.abs(np.hypot(X + 0.5 - vx, Y + 0.5 - 19.5) - 2) < 0.5), "#1a0e08", 0.7)
        c.m(elip(vx, 19.5, 1.0, 1.0), "#c8983c", 0.9)
    # Pinha (remate) entre as volutas, acima do relógio.
    c.r(rect(cx - 4, 27, cx + 5, 34), clip(0.45 + 0.3 * (X < cx - 2) - 0.25 * (X > cx + 3)), NOGUEIRA)   # pedestal
    tubo(c, [(cx, 27), (cx, 20)], 1.6, LATAO, r1=1.0)
    esfera(c, cx, 18, 2.6, LATAO, ry=3.2)
    c.p(cx, 14, "#e6c066")
    # Moldura quadrada do relógio com os cantos (cantoneiras) entalhados em leque e dourados.
    cy0 = RELOGIO[1]
    q0, q1, p0, p1 = cx - 28, cx + 28, cy0 - 26, cy0 + 24
    moldq = rect(q0, p0, q1, p1) & ~rect(q0 + 3, p0 + 3, q1 - 3, p1 - 3)
    c.r(moldq, clip(0.5 + 0.3 * ((Y < p0 + 1) | (X < q0 + 1)) - 0.25 * ((Y > p1 - 2) | (X > q1 - 2)) + 0.05 * (veio - 0.5)), NOGUEIRA)
    c.m(moldq & ((np.abs(Y - p0 - 1.5) < 0.5) | (np.abs(Y - p1 + 1.5) < 0.5)) & ((X % 3) == 0), "#a07226", 0.6)
    dq = np.hypot(X + 0.5 - cx, Y + 0.5 - cy0)
    canto = rect(q0 + 3, p0 + 3, q1 - 3, p1 - 3) & (dq > RELOGIO[2] + 6.5)
    for (sx, sy) in ((q0 + 3, p0 + 3), (q1 - 3, p0 + 3), (q0 + 3, p1 - 3), (q1 - 3, p1 - 3)):
        an = np.arctan2(Y + 0.5 - sy, X + 0.5 - sx)
        raio = (np.abs((an * 7) % 1.0 - 0.5) < 0.22)
        perto = np.hypot(X + 0.5 - sx, Y + 0.5 - sy) < 13
        c.r(canto & perto, clip(0.3 + 0.35 * raio - 0.1 * (Y > cy0)), LATAO, a=0.85)
        c.r(elip(sx + (2 if sx < cx else -2), sy + (2 if sy < cy0 else -2), 1.6, 1.6), 0.75, LATAO)
    c.r(canto & ~rect(q0 + 3, p0 + 3, q1 - 3, p1 - 3), 0.3, NOGUEIRA)
    relogio(c)
    # Friso de baixo com a janelinha oval do pêndulo.
    friso = rect(x0 + 9, 78, x1 - 9, 85)
    c.r(friso, clip(0.5 + 0.3 * (Y == 78) - 0.3 * (Y == 84) + 0.05 * (veio - 0.5)), NOGUEIRA)
    c.m(friso & (Y == 81) & ((X % 4) < 2), "#a07226", 0.55)
    for lado in (-1, 1):                                                       # rosetas do friso
        c.r(elip(cx + lado * 30, 81.5, 2, 2), clip(0.65 - 0.3 * (X > cx + lado * 30)), NOGUEIRA)
        c.m(elip(cx + lado * 30, 81.5, 0.8, 0.8), "#c8983c", 0.9)
    # Arandela de latão à esquerda (espelho repuxado, braço em voluta, manga de vidro).
    ax, ay = ARANDELA_B
    esp = elip(ax, ay - 2, 6, 10)
    c.r(esp, clip(0.45 + 0.35 * np.exp(-((X - ax + 2) ** 2 + (Y - ay + 4) ** 2) / 18) - 0.2 * (np.hypot((X - ax) / 6, (Y - ay + 2) / 10) > 0.8)), LATAO)
    tubo(c, [(ax, ay + 8), (ax + 2, ay + 12), (ax, ay + 15)], 0.7, LATAO)
    c.r(elip(ax, ay + 7, 3.5, 1.3), 0.55, LATAO)
    c.r(elip(ax, ay + 4.5, 3, 2.6), clip(0.4 + 0.3 * (X < ax - 1)), rampa(["#2a3a30", "#3e5244", "#5a7060", "#86a090"]), a=0.85)
    c.m(rect(ax - 2, ay - 7, ax + 3, ay + 2), "#e0f0f0", 0.22)
    c.m(rect(ax - 2, ay - 7, ax - 1, ay + 2), "#ffffff", 0.3)
    if PERIODO != "manha":
        e.m(elip(ax + 0.5, ay - 1, 1.2, 2.8), "#ff9a3a")
        e.m(elip(ax + 0.5, ay - 0.5, 0.7, 1.6), "#ffe27a")
    balanca(c)
    c.contornar("#060302", 0.45)
    return c, e


def cadeira() -> Camada:
    """A cadeira do juiz atrás do tampo: espaldar alto de nogueira com crista entalhada e pinhas, estofado de veludo
    capitonê com botões e a fileira de tachas de latão na borda."""
    c = Camada()
    x0, x1, y0 = 436, 494, 92
    cx = (x0 + x1) / 2
    quadro = rect(x0, y0, x1, TAMPO_Y + 1)
    c.r(quadro, clip(0.45 + 0.25 * (X < x0 + 2) - 0.25 * (X > x1 - 3) + 0.05 * (ruido(1221, 1, 6) - 0.5)), NOGUEIRA)
    crista = poly([(x0 - 2, y0 + 2), (x0 + 6, y0 - 3), (cx - 8, y0 - 4), (cx, y0 - 9), (cx + 8, y0 - 4), (x1 - 6, y0 - 3), (x1 + 2, y0 + 2)])
    c.r(crista, clip(0.5 + 0.3 * (Y < y0 - 3) - 0.2 * (X > cx + 6) + 0.15 * (np.abs(X - cx) < 3)), NOGUEIRA)
    c.m(crista & (np.abs(Y - (y0 - 1) + 0.15 * np.abs(X - cx)) < 0.5), "#a07226", 0.5)
    for px_ in (x0 - 1, x1):
        esfera(c, px_ + 0.5, y0 - 4, 2.4, NOGUEIRA)
    est = rect(x0 + 4, y0 + 3, x1 - 4, TAMPO_Y + 1)
    bx_, by_ = (X - x0 - 4) % 9, (Y - y0 - 3) % 9
    botao = (np.abs(bx_ - 4.5) < 1) & (np.abs(by_ - 4.5) < 1)
    almof = np.cos((bx_ - 4.5) / 9 * math.pi) * np.cos((by_ - 4.5) / 9 * math.pi)
    c.r(est, clip(0.3 + 0.35 * almof - 0.12 * (X > cx + 10)), VELUDO)
    c.m(est & botao, "#1a0408", 0.8)
    tach = (borda(est, 1) | borda(est, 0, 1) | borda(est, 0, -1)) & (((X + Y) % 3) == 0)
    c.r(tach, 0.8, LATAO)
    c.contornar("#060302", 0.5)
    return c


# ─────────────────────────────── A bancada do juiz ───────────────────────────────
def almofada_arco(c: Camada, a0, b0, a1, b1, cores, veio, medalhao: bool = True) -> None:
    """Almofada entalhada de topo em arco: moldura, bisel (claro em cima e à esquerda), campo com veio e um
    medalhão oval com rosácea no meio."""
    cxp = (a0 + a1) / 2
    rr = (a1 - a0) / 2
    arco = (Y < b0 + rr) & (np.hypot(X + 0.5 - cxp, Y + 0.5 - (b0 + rr)) > rr)
    alm = rect(a0, b0, a1, b1) & ~arco
    arco2 = (Y < b0 + rr) & (np.hypot(X + 0.5 - cxp, Y + 0.5 - (b0 + rr)) > rr - 3)
    campo = rect(a0 + 3, b0 + 3, a1 - 3, b1 - 3) & ~arco2
    bis = alm & ~campo
    claro = bis & ((Y + 0.5 < b0 + rr) & (X + 0.5 < cxp) | (X < a0 + 3) & (Y < b1 - 3))
    escuro = bis & ~claro & ((X > a1 - 4) | (Y > b1 - 4))
    c.r(campo, clip(0.36 + 0.1 * (veio - 0.5) + 0.06 * (Y < b0 + rr + 4)), cores)
    c.r(bis, 0.45, cores)
    c.r(claro, 0.66, cores)
    c.r(escuro, 0.14, cores)
    c.m(alm & ~np.roll(alm, 1, 0), "#000000", 0.55)
    if medalhao:
        my = (b0 + rr + b1) / 2
        md = ((X + 0.5 - cxp) / (rr * 0.5)) ** 2 + ((Y + 0.5 - my) / (rr * 0.7)) ** 2
        c.r((md < 1) & (md > 0.62), clip(0.6 - 0.35 * (X > cxp) - 0.2 * (Y > my + 2)), cores)
        ros = (md < 0.4)
        ang = np.arctan2(Y + 0.5 - my, X + 0.5 - cxp)
        c.r(ros, clip(0.32 + 0.3 * (np.cos(ang * 6) > 0.3) - 0.2 * (X > cxp + 1)), cores)
        c.r(elip(cxp, my, 1.2, 1.2), 0.7, LATAO)


def bancada() -> tuple[Camada, Camada]:
    """A bancada do juiz sobre o estrado de dois degraus: frente de três vãos com almofadas em arco e a balança em
    relevo no medalhão do meio, pilastras caneladas com capitel, o tampo moldurado em balanço, a sanefa de veludo
    com franja e borlas, o rodapé; as duas alas mais baixas do escrivão; no tampo, o martelo no cepo, o tinteiro com
    a pena, a pilha de autos com fita e os dois castiçais de três braços. O meio do tampo (x 428..502) fica livre
    para a coruja. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    nf = ruido(1301, 2)
    veio = ruido(1302, 1, 10)
    fx, fy = FUGA
    b0, b1 = BANCADA
    # Estrado de dois degraus (tábuas com a passadeira de veludo no meio) que avança da parede.
    for (yf, yt, xl, xr, alt) in ((246, 240, 318, 614, 6), (238, 232, 340, 594, 6)):
        topo_ = poly([(fuga_x(xl, yt, CHAO_Y), CHAO_Y), (fuga_x(xr, yt, CHAO_Y), CHAO_Y), (xr, yt), (xl, yt)])
        c.r(topo_, clip(0.4 + 0.1 * (veio - 0.5) + 0.1 * (Y > yt - 2) - 0.08 * ((X % 9) < 1)), NOGUEIRA)
        frente = rect(xl, yt, xr, yf)
        c.r(frente, clip(0.42 + 0.3 * (Y == yt) - 0.04 * (Y - yt) + 0.06 * (veio - 0.5)), NOGUEIRA)
        c.m(frente & (Y == yt + 2), "#a07226", 0.35)
        c.m(rect(xl, yf - 1, xr, yf), "#000000", 0.6)
        for xs in (xl, xr - 1):                                                         # quina lateral
            c.m(rect(xs, yt, xs + 1, yf), "#000000", 0.4)
        # Passadeira de veludo descendo o degrau no corredor.
        pa = (X > fuga_x(422, 246, Y) ) & (X < fuga_x(508, 246, Y))
        c.r((topo_ | frente) & pa, clip(0.42 + 0.1 * (nf - 0.5) - 0.18 * (frente & (Y > yt + 3))), VELUDO)
        c.r((topo_ | frente) & pa & (np.abs(X - fuga_x(426, 246, Y)) < 1.2) | (topo_ | frente) & pa & (np.abs(X - fuga_x(504, 246, Y)) < 1.2), 0.55, LATAO)
    # As alas baixas do escrivão (mesmo entalhe, tampo mais baixo).
    for (a0, a1) in ((334, b0 + 2), (b1 - 2, 596)):
        ala = rect(a0, 176, a1, 233)
        c.r(ala, clip(0.36 + 0.08 * (veio - 0.5)), MOGNO)
        almofada_arco(c, a0 + 5, 186, a1 - 5, 224, MOGNO, veio, medalhao=False)
        c.r(rect(a0 - 3, 172, a1 + 3, 177), clip(0.55 + 0.35 * (Y == 172) - 0.3 * (Y == 176)), NOGUEIRA)
        c.r(rect(a0 - 1, 168, a1 + 1, 172), clip(0.3 + 0.12 * (veio - 0.5)), NOGUEIRA)           # tampo visto de cima
        c.r(rect(a0, 226, a1, 233), clip(0.4 + 0.3 * (Y == 226)), NOGUEIRA)
    # Papéis e a sineta de latão na ala da esquerda; a ampulheta na da direita.
    c.r(poly([(340, 170), (356, 169), (358, 171), (342, 172)]), 0.7, PERGAMINHO)
    c.r(poly([(343, 168), (357, 167), (358, 169), (344, 170)]), 0.82, PERGAMINHO)
    c.r(poly([(352, 170), (352, 164), (356, 161), (360, 164), (360, 170)]), clip(0.45 + 0.4 * (X < 355)), LATAO)
    tubo(c, [(356, 161), (356, 158)], 0.6, LATAO)
    ax_ = 580
    c.r(rect(ax_ - 5, 151, ax_ + 5, 153) | rect(ax_ - 5, 168, ax_ + 5, 170), clip(0.5 + 0.3 * (X < ax_)), NOGUEIRA)
    for xs in (ax_ - 4, ax_ + 3):
        tubo(c, [(xs, 153), (xs, 168)], 0.6, NOGUEIRA)
    vid = (np.abs(X + 0.5 - ax_) < 3.2 * np.abs((Y - 160.5) / 7.5) + 0.6) & (Y > 153) & (Y < 168)
    c.m(vid, "#c8d8d8", 0.35)
    c.r(vid & (Y > 163) & (np.abs(X + 0.5 - ax_) < 3.2 * np.abs((Y - 160.5) / 7.5) - 0.2), 0.6, PERGAMINHO)
    c.r(vid & (Y > 155) & (Y < 158) & (np.abs(X + 0.5 - ax_) < 3.2 * np.abs((Y - 160.5) / 7.5) - 0.2), 0.6, PERGAMINHO)
    c.m(traco([(ax_, 158), (ax_, 165)]), "#d8be92", 0.7)
    # Corpo da bancada: fundo de mogno, três vãos com almofadas em arco, pilastras caneladas.
    corpo = rect(b0, 142, b1, 232)
    c.r(corpo, clip(0.34 + 0.08 * (veio - 0.5) + 0.04 * (nf - 0.5)), MOGNO)
    vaos = ((b0 + 10, 424), (436, 494), (506, b1 - 10))
    for (a0, a1) in vaos:
        almofada_arco(c, a0 + 2, 160, a1 - 2, 220, MOGNO, veio, medalhao=(a0 != 436))
    # Medalhão do meio: a balança em relevo (latão envelhecido) dentro de uma coroa de folhas de louro.
    mx, my = 465, 196
    for k in range(18):
        a = math.pi * 0.15 + k / 17 * math.pi * 1.7
        lx, ly = mx + math.cos(a + math.pi / 2) * 15, my + math.sin(a + math.pi / 2) * 15
        c.r(elip(lx, ly, 2.2, 1.3), clip(0.5 + 0.25 * (Y < ly) - 0.2 * (X > lx + 1)), LATAO, a=0.85)
    c.r(traco([(mx, 182), (mx, 204)], 1), 0.6, LATAO)
    c.r(traco([(mx - 10, 187), (mx + 10, 187)], 1), 0.7, LATAO)
    for (px_, d_) in ((mx - 10, 0), (mx + 10, 0)):
        c.m(traco([(px_, 187), (px_ - 3, 196)]) | traco([(px_, 187), (px_ + 3, 196)]), "#a07226", 0.8)
        c.r(elip(px_, 197, 4.5, 1.6), clip(0.55 - 0.3 * (X > px_ + 1)), LATAO)
    c.r(rect(mx - 4, 204, mx + 5, 207), 0.6, LATAO)
    esfera(c, mx, 181, 1.5, LATAO)
    for xp in (b0, 428, 500, b1 - 8):
        pil = rect(xp, 150, xp + 8, 226)
        cana = (np.abs(((X - xp) % 2.7) - 1.35) < 0.5) & (Y > 162) & (Y < 216)
        c.r(pil, clip(0.5 + 0.28 * (X == xp) - 0.3 * (X == xp + 7) - 0.2 * cana + 0.04 * (veio - 0.5)), NOGUEIRA)
        c.r(rect(xp - 1, 154, xp + 9, 160), clip(0.6 + 0.25 * (Y == 154) - 0.3 * (Y == 159)
                                                   + 0.2 * (np.abs(((X - xp) % 3) - 1.5) + np.abs(Y - 157) < 1.4)), NOGUEIRA)
        c.r(rect(xp - 1, 216, xp + 9, 222), clip(0.5 + 0.25 * (Y == 216) - 0.2 * (Y > 220)), NOGUEIRA)
    c.r(rect(b0 - 2, 222, b1 + 2, 233), clip(0.42 + 0.35 * (Y == 222) + 0.12 * (Y == 223) - 0.03 * (Y - 222) + 0.05 * (veio - 0.5)), NOGUEIRA)
    c.m(rect(b0 - 2, 226, b1 + 2, 227), "#a07226", 0.3)
    # Tampo em balanço: superfície vista de cima (trapézio), a moldura da beira e o friso de óvalos.
    sup = poly([(b0 - 6, TAMPO_Y), (b1 + 6, TAMPO_Y), (fuga_x(b1 + 6, TAMPO_Y + 70, TAMPO_Y + 64), TAMPO_Y - 4),
                (fuga_x(b0 - 6, TAMPO_Y + 70, TAMPO_Y + 64), TAMPO_Y - 4)])
    c.r(sup, clip(0.46 + 0.1 * (veio - 0.5) + 0.1 * (Y > TAMPO_Y - 2)), NOGUEIRA)
    c.m(sup & (Y == TAMPO_Y - 4), "#000000", 0.35)
    beira = rect(b0 - 6, TAMPO_Y, b1 + 6, TAMPO_Y + 5)
    c.r(beira, clip(0.5 + 0.38 * (Y == TAMPO_Y) + 0.15 * (Y == TAMPO_Y + 1) - 0.25 * (Y >= TAMPO_Y + 3) + 0.04 * (veio - 0.5)), NOGUEIRA)
    ovalo = beira & (Y == TAMPO_Y + 3) & ((X % 4) < 2)
    c.r(ovalo, 0.6, NOGUEIRA)
    c.m(rect(b0 - 6, TAMPO_Y + 5, b1 + 6, TAMPO_Y + 6), "#000000", 0.6)
    # Sanefa de veludo franzida com franja dourada e borlas nas pilastras.
    yb_s = TAMPO_Y + 13 + 3 * np.cos((X - b0) / 16 * math.pi) ** 2
    san = (X >= b0 - 4) & (X < b1 + 4) & (Y >= TAMPO_Y + 5) & (Y < yb_s)
    c.r(san, clip(0.46 + 0.22 * np.sin((X - b0) * 0.75) - 0.12 * (Y > TAMPO_Y + 11) + 0.05 * (nf - 0.5)), VELUDO)
    c.r(san & (Y == TAMPO_Y + 7), 0.6, LATAO)
    fr_ = (X >= b0 - 4) & (X < b1 + 4) & (Y >= yb_s) & (Y < yb_s + 3) & ((X % 2) == 0)
    c.r(fr_, clip(0.55 + 0.25 * (Y < yb_s + 1)), LATAO)
    for xb_ in (b0 + 4, 432, 504, b1 - 4):
        tubo(c, [(xb_, TAMPO_Y + 8), (xb_, TAMPO_Y + 22)], 1.0, LATAO, r1=2.4)
        c.r(rect(xb_ - 2, TAMPO_Y + 14, xb_ + 3, TAMPO_Y + 15), 0.85, LATAO)
        for k in range(-2, 3):
            c.p(xb_ + k, TAMPO_Y + 23, "#775018")
    # No tampo: martelo e cepo (esquerda), tinteiro com pena e os autos (direita).
    gx, gy = 412, TAMPO_Y - 1
    c.r(elip(gx, gy, 8, 2.2) | rect(gx - 8, gy - 3, gx + 8, gy), clip(0.3 + 0.2 * (X < gx - 3) - 0.1 * (X > gx + 4)), NOGUEIRA)   # cepo
    c.r(elip(gx, gy - 3, 8, 2), clip(0.62 + 0.25 * (X < gx - 2) - 0.2 * (Y > gy - 3)), FREIXO)
    c.m(elip(gx, gy - 3, 5, 1.2) & ~elip(gx, gy - 3, 4, 0.7), "#70522c", 0.6)
    tubo(c, [(gx - 6, gy - 7.5), (gx + 4, gy - 7.5)], 2.6, NOGUEIRA, luz=(-0.25, -0.97))      # cabeça do martelo
    for bxx in (gx - 4.5, gx + 2.5):
        c.r(rect(bxx, gy - 10, bxx + 1.2, gy - 5), 0.7, LATAO)
    c.r(elip(gx - 6.5, gy - 7.5, 1.2, 2.6), clip(0.6 - 0.3 * (Y > gy - 7)), NOGUEIRA)
    tubo(c, [(gx + 1, gy - 6.5), (gx + 9, gy - 3.5), (gx + 13, gy - 2.2)], 0.8, FREIXO)            # cabo
    esfera(c, gx + 13.5, gy - 2, 1.1, FREIXO)
    c.r(rect(509, TAMPO_Y - 7, 517, TAMPO_Y - 1) | elip(513, TAMPO_Y - 1, 5, 1.4), clip(0.4 + 0.45 * (X < 511) - 0.2 * (X > 515)), rampa(["#0e1418", "#1e2a30", "#3a4c54", "#6a8490"]))
    c.r(elip(513, TAMPO_Y - 7, 3, 1.1), 0.7, LATAO)
    c.m(traco([(514, TAMPO_Y - 8), (520, TAMPO_Y - 20), (522, TAMPO_Y - 24)]), "#e2d8bc")
    c.m(traco([(516, TAMPO_Y - 11), (521, TAMPO_Y - 21)]), "#b0a486", 0.8)
    c.m(traco([(518, TAMPO_Y - 10), (523, TAMPO_Y - 19)]), "#ccc0a2", 0.6)
    for k, (dx, cor) in enumerate(((0, 0.78), (1, 0.65), (-1, 0.82), (0, 0.7))):
        yy = TAMPO_Y - 2 - k * 2
        c.r(rect(520 + dx, yy, 532 + dx, yy + 2), clip(cor + 0.12 * (Y == yy)), PERGAMINHO)
        c.m(rect(520 + dx, yy + 1, 532 + dx, yy + 2), "#5e4a30", 0.4)
    c.m(rect(525, TAMPO_Y - 9, 527, TAMPO_Y), "#882636", 0.85)                       # fita
    c.m(elip(526, TAMPO_Y - 2, 1.4, 1.2), "#b8362a")
    # Castiçais de três braços.
    for (vx, vy) in CASTICAIS:
        base_y = TAMPO_Y - 1
        c.r(elip(vx, base_y, 5, 1.5) | rect(vx - 5, base_y - 2, vx + 5, base_y), clip(0.45 + 0.4 * (Y < base_y - 1) - 0.3 * (X > vx + 2)), LATAO)
        tubo(c, [(vx, base_y - 2), (vx, vy + 8)], 0.9, LATAO)
        for (yk, rk) in ((base_y - 5, 1.8), (vy + 14, 1.5)):
            esfera(c, vx, yk, rk, LATAO, ry=rk * 0.8)
        for lado in (-1, 1):
            tubo(c, [(vx, vy + 11), (vx + lado * 4, vy + 12), (vx + lado * 7, vy + 9), (vx + lado * 7, vy + 7)], 0.6, LATAO)
        for (dx, top) in ((-7, vy + 3), (0, vy + 1), (7, vy + 3)):
            c.r(elip(vx + dx, top + (6 if dx else 7), 2.2, 0.8), 0.6, LATAO)
            tubo(c, [(vx + dx, top + (6 if dx else 7)), (vx + dx, top + 1)], 0.9, CERA, pont=0.4)
            c.m(rect(vx + dx + 1, top + 2, vx + dx + 2, top + 4), "#ece4c8", 0.6)      # pingo de cera
            if PERIODO != "manha":
                e.m(elip(vx + dx + 0.5, top - 1.5, 1.0, 2.4), "#ff9a3a")
                e.m(elip(vx + dx + 0.5, top - 1.0, 0.6, 1.4), "#ffe27a")
                e.p(vx + dx + 0.5, top - 0.5, "#ffffff")
            else:
                c.p(vx + dx + 0.5, top, "#1a1008")
    c.contornar("#060302", 0.45)
    return c, e


# ─────────────────────────────── Livros, pergaminhos e papéis ───────────────────────────────
def fila_livros(c: Camada, x0, x1, yb, hmax, seed) -> None:
    """Livros em pé numa prateleira: lombadas de couro de cores e alturas diferentes, nervuras e filetes dourados
    (sem letra), um ou outro tombado encostado, folgas escuras."""
    g = np.random.default_rng(seed)
    x = float(x0)
    while x < x1 - 2:
        lw = int(g.integers(3, 7))
        if x + lw > x1:
            break
        hh = int(hmax - g.integers(0, 6))
        if g.random() < 0.08 and x + hh < x1:                       # deitado
            m = rect(x, yb - lw, x + hh, yb)
            c.r(m, clip(0.45 + 0.3 * (Y == yb - lw) - 0.2 * (Y == yb - 1)), CAPAS[int(g.integers(0, len(CAPAS)))])
            c.m(m & (X == x + hh - 1), "#d8be92", 0.6)
            x += hh + 1
            continue
        cores = CAPAS[int(g.integers(0, len(CAPAS)))]
        m = rect(x, yb - hh, x + lw, yb)
        lomb = 0.5 + 0.3 * (X == x) + 0.12 * (X == x + 1) - 0.28 * (X == x + lw - 1) + 0.1 * (g.random() - 0.5)
        c.r(m, clip(lomb), cores)
        for yy in (yb - hh + 2, yb - hh + 5, yb - 5, yb - 3):
            c.m(m & (Y == yy), "#c8983c", 0.55)
        if lw >= 4:
            c.m(m & (Y > yb - hh + 7) & (Y < yb - hh + 10) & (X > x) & (X < x + lw - 1), "#1a0e08", 0.45)   # rótulo escuro
        c.m(m & (Y == yb - hh), "#000000", 0.3)
        x += lw + (1 if g.random() < 0.15 else 0)
        if g.random() < 0.06:
            c.r(poly([(x, yb), (x + 4, yb), (x + 4 + hh * 0.3, yb - hh), (x + hh * 0.3, yb - hh)]), 0.45, cores)
            x += 4 + hh * 0.3 + 1


def pilha(c: Camada, x, yb, larguras, seed, desloc=1.5) -> float:
    """Pilha de livros grossos deitados: capa de couro com quina clara, o bloco das folhas cor de marfim com as
    linhas das páginas, cantoneiras de latão e fita marcadora pendurada. Devolve o y do topo."""
    g = np.random.default_rng(seed)
    y = float(yb)
    for lw in larguras:
        hh = int(g.integers(4, 7))
        dx = g.normal(0, desloc)
        a0, a1 = x + dx, x + dx + lw
        cores = CAPAS[int(g.integers(0, len(CAPAS)))]
        livro = rect(a0, y - hh, a1, y)
        c.r(livro, clip(0.5 + 0.25 * (Y == y - hh) - 0.25 * (Y == y - 1)), cores)
        folhas = rect(a0 + 2, y - hh + 1, a1 - 1, y - 1)
        c.r(folhas, clip(0.62 + 0.2 * ((Y - y) % 2 == 0) - 0.15 * (X > a1 - 4)), MARFIM)
        lomb = rect(a0, y - hh, a0 + 2, y)
        c.r(lomb, clip(0.55 + 0.2 * (X == a0)), cores)
        c.m(lomb & ((Y == y - hh + 1) | (Y == y - 2)), "#c8983c", 0.7)
        for (qx, qy) in ((a1 - 2, y - hh), (a1 - 2, y - 2)):
            c.r(rect(qx, qy, qx + 2, qy + 2), 0.7, LATAO)
        if g.random() < 0.5:
            fx_ = a0 + lw * (0.4 + 0.3 * g.random())
            c.m(traco([(fx_, y - 1), (fx_ + 0.5, y + 3)]), "#a23644", 0.9)
        y -= hh
    return y


def rolo(c: Camada, x0, y0, x1, y1, r, lacre: bool = True) -> None:
    """Rolo de pergaminho: cilindro com a espiral na ponta, a fita vinho e o selo de lacre."""
    tubo(c, [(x0, y0), (x1, y1)], r, PERGAMINHO, luz=(-0.4, -0.9))
    c.r(elip(x1, y1, r * 0.55, r), 0.35, PERGAMINHO)
    c.m(elip(x1, y1, r * 0.25, r * 0.45), "#5e4a30", 0.8)
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    c.m(traco([(mx, my - r), (mx, my + r)], 2), "#882636", 0.9)
    if lacre:
        esfera(c, mx + 0.5, my + r + 1.2, 1.6, LACRE)


# ─────────────────────────────── Lado esquerdo (calmo) ───────────────────────────────
def estante() -> Camada:
    """Estante alta de nogueira com cornija e pés de garra: seis prateleiras de livros de couro, um vão com rolos
    de pergaminho empilhados, caixas de autos com argola de latão e a escadinha de biblioteca encostada."""
    c = Camada()
    x0, x1, y0, y1 = 14, 142, 44, CHAO_Y + 1
    veio = ruido(1401, 1, 10)
    c.r(rect(x0, y0, x1, y1), clip(0.22 + 0.06 * (veio - 0.5)), MOGNO)
    c.r(rect(x0 - 4, y0 - 7, x1 + 4, y0), clip(0.5 + 0.35 * (Y == y0 - 7) + 0.1 * (Y == y0 - 6) - 0.3 * (Y == y0 - 1)
                                                + 0.2 * ((Y == y0 - 4) & ((X % 4) < 2))), NOGUEIRA)
    for xs in (x0, (x0 + x1) // 2 - 2, x1 - 5):
        c.r(rect(xs, y0, xs + 5, y1), clip(0.45 + 0.25 * (X == xs) - 0.25 * (X == xs + 4) + 0.05 * (veio - 0.5)), NOGUEIRA)
    prats = [y0 + 4 + k * 26 for k in range(7)]
    for k, yp in enumerate(prats[1:]):
        c.r(rect(x0, yp, x1, yp + 3), clip(0.5 + 0.3 * (Y == yp) - 0.25 * (Y == yp + 2)), NOGUEIRA)
        for (a, b) in ((x0 + 6, (x0 + x1) // 2 - 3), ((x0 + x1) // 2 + 4, x1 - 6)):
            if k == 2 and a > 70:                                                  # o vão dos rolos
                for j in range(4):
                    for i in range(5 - j % 2):
                        rolo(c, a + 4 + i * 11 + (j % 2) * 5, yp - 4 - j * 5, a + 12 + i * 11 + (j % 2) * 5, yp - 4 - j * 5, 2.2, lacre=(i + j) % 3 == 0)
                continue
            if k == 4 and a < 70:                                                  # caixas de autos
                for i in range(4):
                    bx = a + 1 + i * 13
                    cx_ = rect(bx, yp - 20, bx + 12, yp)
                    c.r(cx_, clip(0.4 + 0.25 * (X == bx) - 0.2 * (X > bx + 10) + 0.05 * (veio - 0.5)), COURO)
                    c.m(rect(bx + 2, yp - 16, bx + 10, yp - 12), "#d8be92", 0.5)
                    c.m(elip(bx + 6, yp - 7, 2, 2) & ~elip(bx + 6, yp - 7, 1, 1), "#c8983c")
                continue
            fila_livros(c, a, b, yp, 21 if k % 2 else 19, 1410 + k * 7 + a)
        c.m(rect(x0 + 5, yp - 23, x1 - 5, yp - 21), "#000000", 0.25)
    c.r(rect(x0 - 2, y1 - 9, x1 + 2, y1), clip(0.4 + 0.3 * (Y == y1 - 9) - 0.02 * (Y - y1 + 9)), NOGUEIRA)
    # Escadinha de biblioteca encostada na estante.
    for (xa, xb) in ((112, 128), (120, 136)):
        tubo(c, [(xa, 120), (xb, CHAO_Y + 2)], 1.0, FREIXO)
    for k in range(5):
        t = (k + 0.5) / 5
        ya = 120 + t * (CHAO_Y + 2 - 120)
        c.r(rect(112 + 16 * t, ya, 121 + 16 * t, ya + 2), 0.55, FREIXO)
    c.contornar("#040202", 0.5)
    return c


def armario() -> Camada:
    """Armário baixo de escaninhos (gaveteiro de processos) com tampo de mármore: os escaninhos com maços de papel
    amarrados e rolos, as gavetas de baixo com puxadores de latão e, em cima, a caixa de documentos e o globo de
    vidro da lamparina apagada."""
    c = Camada()
    x0, x1, y0, y1 = 172, 254, 120, CHAO_Y + 1
    veio = ruido(1421, 1, 9)
    c.r(rect(x0, y0, x1, y1), clip(0.3 + 0.06 * (veio - 0.5)), MOGNO)
    c.r(rect(x0 - 3, y0 - 4, x1 + 3, y0), clip(0.55 + 0.3 * (Y == y0 - 4) - 0.25 * (Y == y0 - 1) + 0.1 * (ruido(1422, 4, 1) - 0.5)), PEDRA)
    cw, ch = (x1 - x0 - 4) / 6, 12
    g = np.random.default_rng(1423)
    for i in range(6):
        for j in range(3):
            nx0, ny0 = x0 + 2 + i * cw, y0 + 3 + j * ch
            nic = rect(nx0 + 1, ny0 + 1, nx0 + cw - 1, ny0 + ch - 1)
            c.m(nic, "#080403")
            r_ = g.random()
            if r_ < 0.5:
                papel = rect(nx0 + 2, ny0 + 4, nx0 + cw - 2, ny0 + ch - 1)
                c.r(papel, clip(0.5 + 0.25 * (Y == ny0 + 4) + 0.1 * (((Y - ny0) % 2) == 0)), PERGAMINHO)
                c.m(papel & (np.abs(X - nx0 - cw / 2) < 0.8), "#882636", 0.8)
            elif r_ < 0.8:
                rolo(c, nx0 + 2, ny0 + ch - 3, nx0 + cw - 2, ny0 + ch - 3, 1.6, lacre=False)
                rolo(c, nx0 + 3, ny0 + ch - 6, nx0 + cw - 3, ny0 + ch - 6, 1.4, lacre=False)
    for j in range(3):
        gy = y0 + 42 + j * 16
        gav = rect(x0 + 3, gy, x1 - 3, gy + 14)
        c.r(gav, clip(0.4 + 0.25 * (Y == gy) - 0.25 * (Y == gy + 13) + 0.06 * (veio - 0.5)), MOGNO)
        for px_ in ((x0 + x1) / 2 - 14, (x0 + x1) / 2 + 14):
            c.r(elip(px_, gy + 7, 3, 1.2) & ~elip(px_, gy + 6.6, 2, 0.6), 0.7, LATAO)
            c.r(rect(px_ - 1, gy + 4, px_ + 1, gy + 6), 0.6, LATAO)
    c.r(rect(x0 - 1, y1 - 6, x1 + 1, y1), clip(0.4 + 0.3 * (Y == y1 - 6)), NOGUEIRA)
    # Caixa de documentos de couro com fecho, em cima.
    c.r(rect(182, 104, 214, 116), clip(0.45 + 0.25 * (Y == 104) - 0.2 * (X > 210)), COURO)
    c.r(rect(181, 102, 215, 105), clip(0.55 + 0.3 * (Y == 102)), COURO)
    c.r(rect(197, 104, 200, 109), 0.65, LATAO)
    pilha(c, 226, 116, (22, 18), 1424, 0.8)
    c.contornar("#040202", 0.5)
    return c


def arandela_e() -> tuple[Camada, Camada]:
    """Arandela da parede esquerda: espelho de latão, braço e lamparina de manga de vidro. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    ax, ay = ARANDELA
    esp = elip(ax, ay - 2, 6, 10)
    c.r(esp, clip(0.42 + 0.35 * np.exp(-((X - ax + 2) ** 2 + (Y - ay + 4) ** 2) / 18) - 0.2 * (np.hypot((X - ax) / 6, (Y - ay + 2) / 10) > 0.8)), LATAO)
    tubo(c, [(ax, ay + 8), (ax + 2, ay + 12), (ax, ay + 15)], 0.7, LATAO)
    c.r(elip(ax, ay + 7, 3.5, 1.3), 0.55, LATAO)
    c.r(elip(ax, ay + 4.5, 3, 2.6), clip(0.4 + 0.3 * (X < ax - 1)), rampa(["#2a3a30", "#3e5244", "#5a7060", "#86a090"]), a=0.85)
    c.m(rect(ax - 2, ay - 7, ax + 3, ay + 2), "#e0f0f0", 0.22)
    if PERIODO == "noite":
        e.m(elip(ax + 0.5, ay - 1, 1.1, 2.6), "#ff9a3a")
        e.m(elip(ax + 0.5, ay - 0.5, 0.6, 1.4), "#ffe27a")
    c.contornar("#060302", 0.45)
    return c, e


def lustre() -> tuple[Camada, Camada]:
    """Lustre de argola de latão pendurado do teto por corrente: florão de teto, a corrente de elos, quatro
    tirantes, a argola com oito velas em arandelas de prato e as gotas de cristal. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    lx, ly = LUSTRE
    rx, ry = LUSTRE_R
    for yy in range(0, int(ly - 18)):
        if yy % 3 == 0:
            c.m(elip(lx, yy + 1, 1.2, 1.6) & ~elip(lx, yy + 1, 0.4, 0.8), "#a07226")
        else:
            c.p(lx, yy, "#775018")
    esfera(c, lx, ly - 17, 2.6, LATAO)
    for k in range(4):
        a = k * math.pi / 2 + 0.4
        c.m(traco([(lx, ly - 16), (lx + math.cos(a) * rx, ly + math.sin(a) * ry)]), "#a07226", 0.9)
    tubo(c, [(lx, ly - 15), (lx, ly + 6)], 1.0, LATAO)
    esfera(c, lx, ly + 8, 2.2, LATAO)
    ang = np.arctan2((Y + 0.5 - ly) / ry, (X + 0.5 - lx) / rx)
    d = np.hypot((X + 0.5 - lx) / rx, (Y + 0.5 - ly) / ry)
    argola = (np.abs(d - 1) < 0.12) | ((np.abs(d - 1) < 0.3) & (Y > ly))
    c.r(argola, clip(0.5 + 0.35 * (Y < ly) - 0.25 * np.cos(ang + 0.8)), LATAO)
    for k in range(8):
        a = k * math.pi / 4 + 0.2
        vx, vy = lx + math.cos(a) * rx, ly + math.sin(a) * ry
        atras = math.sin(a) < 0
        c.r(elip(vx, vy, 2.4, 0.8), 0.6, LATAO, a=0.7 if atras else 1)
        tubo(c, [(vx, vy - 0.5), (vx, vy - 5)], 0.8, CERA, pont=0.3, a=0.8 if atras else 1)
        if PERIODO != "manha":
            e.m(elip(vx + 0.3, vy - 7, 0.9, 2.0), "#ff9a3a", 0.8 if atras else 1)
            e.m(elip(vx + 0.3, vy - 6.5, 0.5, 1.1), "#ffe27a")
        c.m(traco([(vx, vy + 0.5), (vx, vy + 3)]), "#e0f0f0", 0.5)                # gota de cristal
        c.p(vx, vy + 3.5, "#ffffff", 0.7)
    c.contornar("#060302", 0.35)
    return c, e


# ─────────────────────────────── As mesas da acusação e da defesa ───────────────────────────────
def mesa(c: Camada, x0, x1, ytop, ypé, veio, seed) -> None:
    """Mesa de nogueira com tampo visto de cima, toalha de veludo vinho caindo na frente com galão e franja
    dourada, pernas torneadas com pés de bola e a travessa de baixo."""
    yb = ytop - 7
    sup = poly([(x0, ytop), (x1, ytop), (fuga_x(x1, ypé, ypé - 34), yb), (fuga_x(x0, ypé, ypé - 34), yb)])
    c.r(sup, clip(0.42 + 0.1 * (veio - 0.5) + 0.08 * (Y > ytop - 2)), NOGUEIRA)
    # Toalha (passadeira de veludo) no meio do tampo, caindo na frente.
    t0, t1 = x0 + (x1 - x0) * 0.18, x1 - (x1 - x0) * 0.18
    toalha = poly([(t0, ytop), (t1, ytop), (fuga_x(t1, ypé, ypé - 34), yb), (fuga_x(t0, ypé, ypé - 34), yb)])
    c.r(toalha, clip(0.45 + 0.08 * (ruido(seed, 2) - 0.5)), VELUDO)
    queda = rect(t0, ytop, t1, ytop + 16) & (Y < ytop + 13 + 3 * np.cos((X - t0) / 9 * math.pi) ** 2)
    c.r(queda, clip(0.42 + 0.2 * np.sin((X - t0) * 0.7) - 0.15 * (Y > ytop + 10)), VELUDO)
    c.r(queda & (Y == ytop + 2), 0.6, LATAO)
    fr_ = rect(t0, ytop + 13, t1, ytop + 19) & ~queda & np.roll(queda, 3, 0) & ((X % 2) == 0)
    c.r(fr_, 0.6, LATAO)
    # Saia do tampo (frente) e a moldura.
    saia = rect(x0, ytop, x1, ytop + 8) & ~queda
    c.r(saia, clip(0.45 + 0.35 * (Y == ytop) - 0.2 * (Y > ytop + 5) + 0.05 * (veio - 0.5)), NOGUEIRA)
    c.m(saia & (Y == ytop + 4) & ((X % 5) < 3), "#a07226", 0.4)
    # Pernas torneadas e a travessa.
    for xl in (x0 + 4, x1 - 5, fuga_x(x0 + 6, ypé, ypé - 20) , fuga_x(x1 - 7, ypé, ypé - 20)):
        tras = xl not in (x0 + 4, x1 - 5)
        yf = ypé - (16 if tras else 0)
        perfil = [(xl, ytop + 8), (xl, yf - 3)]
        tubo(c, perfil, 1.6 if not tras else 1.2, NOGUEIRA, base=-0.1 if tras else 0)
        for yk in np.linspace(ytop + 12, yf - 8, 3):
            esfera(c, xl, yk, 2.3 if not tras else 1.7, NOGUEIRA, ry=1.3)
        esfera(c, xl, yf - 2, 2.2 if not tras else 1.6, NOGUEIRA)
    c.r(rect(x0 + 5, ypé - 12, x1 - 5, ypé - 10), clip(0.5 + 0.3 * (Y == ypé - 12)), NOGUEIRA)


def lamparina(c: Camada, e: Camada) -> None:
    """Lamparina de mesa de latão com cúpula de vidro verde (a de escritório antigo): base redonda, coluna, a
    cúpula meia-lua com a borda clara, o puxador de corrente; a luz cai para baixo."""
    lx, ly = LAMPARINA
    c.r(elip(lx, ly + 20, 6, 1.6) | rect(lx - 6, ly + 18, lx + 6, ly + 20), clip(0.45 + 0.4 * (Y < ly + 19) - 0.3 * (X > lx + 3)), LATAO)
    tubo(c, [(lx, ly + 18), (lx, ly + 4)], 0.9, LATAO)
    esfera(c, lx, ly + 11, 1.6, LATAO, ry=1.2)
    cup = elip(lx, ly + 4, 10, 6) & (Y < ly + 4)
    c.r(cup, clip(0.3 + 0.45 * np.exp(-((X - lx + 4) ** 2) / 10 - ((Y - ly) ** 2) / 6) + 0.1 * (Y < ly + 1)), VERDE_L)
    c.r(rect(lx - 10, ly + 3, lx + 11, ly + 5), 0.7, LATAO)
    c.m(traco([(lx + 5, ly + 5), (lx + 5, ly + 10)]), "#a07226")
    esfera(c, lx + 5, ly + 11, 0.9, LATAO)
    if PERIODO != "manha":
        e.m(elip(lx, ly + 5, 9, 1.2), "#ffd890")
        e.m(cup & (Y > ly + 1), "#5aa070", 0.35)


def mesas() -> tuple[Camada, Camada]:
    """A mesa da acusação (esquerda) e a da defesa (direita) no poço do tribunal, com as pilhas de livros grossos,
    rolos de pergaminho com lacre, papéis soltos, a pena no tinteiro, a lamparina de cúpula verde e o negatoscópio
    (pintado em `negatoscopio`). Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    veio = ruido(1501, 1, 8)
    for (x0, x1, yt, yp), s in ((MESA_E, 1502), (MESA_D, 1503)):
        mesa(c, x0, x1, yt, yp, veio, s)
    x0, x1, yt, _ = MESA_E
    topo = pilha(c, 282, yt - 2, (30, 26, 28, 22, 18), 1504)
    pilha(c, 306, yt - 2, (24, 20), 1505)
    rolo(c, 240, yt - 4, 256, yt - 6, 2.2)
    rolo(c, 243, yt - 8, 258, yt - 9, 2.0, lacre=False)
    c.r(poly([(296, yt - 1), (318, yt - 2), (320, yt), (298, yt + 1)]), 0.8, PERGAMINHO)
    c.m(poly([(296, yt - 1), (318, yt - 2), (320, yt), (298, yt + 1)]) & ((X % 3) == 0), "#5e4a30", 0.25)
    lamparina(c, e)
    del topo
    x0, x1, yt, _ = MESA_D
    pilha(c, 522, yt - 2, (26, 22, 24, 18), 1506)
    rolo(c, 618, yt - 4, 632, yt - 5, 2.1)
    c.r(poly([(546, yt), (566, yt - 1), (567, yt + 1), (547, yt + 2)]), 0.78, PERGAMINHO)
    c.contornar("#060302", 0.45)
    return c, e


def negatoscopio() -> tuple[Camada, Camada]:
    """O negatoscópio antigo de madeira: caixa de nogueira com cornija e pés, duas telas de vidro leitoso com as
    radiografias presas por grampos de latão (o ombro de frente, com a escápula, a glenoide, o úmero e a clavícula,
    e a escápula em perfil, em Y), o interruptor de alavanca e o fio. Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = NEGATO
    veio = ruido(1511, 1, 6)
    caixa = rect(x0, y0, x1, y1)
    c.r(caixa, clip(0.4 + 0.25 * (X < x0 + 2) - 0.25 * (X > x1 - 3) + 0.06 * (veio - 0.5)), NOGUEIRA)
    c.r(rect(x0 - 3, y0 - 5, x1 + 3, y0), clip(0.55 + 0.35 * (Y == y0 - 5) - 0.3 * (Y == y0 - 1) + 0.2 * ((Y == y0 - 3) & ((X % 4) < 2))), NOGUEIRA)
    c.r(rect(x0 - 1, y1 - 4, x1 + 1, y1), clip(0.45 + 0.3 * (Y == y1 - 4)), NOGUEIRA)
    for px_ in (x0 + 2, x1 - 3):
        c.r(rect(px_ - 1, y1, px_ + 2, y1 + 2), 0.4, NOGUEIRA)
    meio = (x0 + x1) // 2
    telas = ((x0 + 4, y0 + 4, meio - 1, y1 - 6), (meio + 2, y0 + 4, x1 - 4, y1 - 6))
    c.r(rect(meio - 1, y0 + 2, meio + 2, y1 - 4), 0.5, NOGUEIRA)
    for k, (a0, b0, a1, b1) in enumerate(telas):
        tela = rect(a0, b0, a1, b1)
        # Fundo leitoso (borda sem filme) e o filme escuro com os ossos.
        cor = np.zeros((H, W, 3), np.float32) + hexa("#e8f0ff")
        filme = rect(a0 + 1, b0 + 2, a1 - 1, b1 - 1)
        base = hexa("#0e1622") + (hexa("#24344a") - hexa("#0e1622")) * (0.5 + 0.5 * ruido(1512 + k, 3))[:, :, None]
        cor = np.where(filme[:, :, None], base, cor)
        osso = np.zeros((H, W), np.float32)
        cx_, cy_ = (a0 + a1) / 2, (b0 + b1) / 2
        if k == 0:                                     # ombro de frente
            for j in range(4):                                                  # costelas (arcos ao fundo)
                yc_ = b0 + 12 + j * 6
                osso += 0.3 * (np.abs(np.hypot((X + 0.5 - (a0 - 6)) / 1.6, Y + 0.5 - (yc_ - 14)) - 14) < 0.8) * (X < cx_)
            esc = poly([(cx_ - 3, cy_ - 7), (a0 + 3, cy_ - 5), (cx_ - 5, b1 - 3), (cx_ - 2, cy_ + 1)])
            osso = np.maximum(osso, 0.5 * esc)                                 # corpo da escápula
            osso += 0.35 * (traco([(cx_ - 2, cy_ + 1), (cx_ - 5, b1 - 3)], 1))  # borda lateral mais densa
            osso = np.maximum(osso, 0.9 * elip(cx_ - 3, cy_ - 4, 1.6, 4.2))   # glenoide
            osso = np.maximum(osso, 0.85 * elip(cx_ + 3.5, cy_ - 4, 5.2, 5.6) * (X > cx_ - 2))  # cabeça do úmero
            dia = (np.abs(X + 0.5 - (cx_ + 4)) < 2.6 - 0.03 * (Y - cy_)) & (Y > cy_ + 1)
            osso = np.maximum(osso, 0.75 * dia)                                # colo e diáfise
            osso += 0.25 * (dia & (np.abs(X + 0.5 - (cx_ + 4)) > 1.5 - 0.03 * (Y - cy_)))   # cortical
            osso = np.maximum(osso, 0.85 * traco([(cx_ - 1, b0 + 8), (cx_ + 5, b0 + 7), (a1 - 2, b0 + 7)], 2))  # acrômio
            osso = np.maximum(osso, 0.9 * traco([(a0 + 1, b0 + 4), (a0 + 7, b0 + 6), (cx_ - 2, b0 + 4), (cx_ + 4, b0 + 5)], 2))  # clavícula
            osso = np.maximum(osso, 0.7 * traco([(cx_ - 3, cy_ - 7), (cx_ - 1, cy_ - 10), (cx_ + 1, cy_ - 9)], 1))  # coracoide
            frat = traco([(a0 + 5, cy_ + 1), (cx_ - 6, cy_ + 3), (cx_ - 3, cy_ + 6)], 1)   # o traço da fratura no corpo
            osso = np.where(frat & (osso > 0.3), 0.1, osso)
        else:                                          # escápula em perfil (Y)
            osso = np.maximum(osso, 0.5 * poly([(cx_ - 2, cy_), (cx_ + 2, cy_), (cx_ + 1, b1 - 2), (cx_ - 2, b1 - 2)]))
            osso = np.maximum(osso, 0.8 * traco([(cx_, cy_ - 1), (a0 + 3, b0 + 5), (a0 + 4, b0 + 3)], 2))   # coracoide
            osso = np.maximum(osso, 0.8 * traco([(cx_, cy_ - 1), (a1 - 3, b0 + 5), (a1 - 2, b0 + 3)], 2))   # espinha e acrômio
            osso += 0.3 * traco([(cx_, cy_), (cx_ - 1, b1 - 2)], 1)
            osso = np.maximum(osso, 0.85 * elip(cx_, cy_ - 1, 4.6, 4.6))       # cabeça do úmero sobre o Y
            osso = np.maximum(osso, 0.7 * ((np.abs(X + 0.5 - cx_) < 2.8) & (Y > cy_) & (Y < cy_ + 7)))
            for j in range(3):
                yc_ = b0 + 16 + j * 6
                osso += 0.22 * (np.abs(np.hypot((X + 0.5 - (a1 + 8)) / 1.6, Y + 0.5 - (yc_ - 14)) - 14) < 0.8) * (X > cx_ + 3)
        osso = np.clip(osso, 0, 1) * filme
        cor = cor + (hexa("#c8dcf0") - cor) * (osso * 0.85)[:, :, None]
        e.c[tela, :3] = cor[tela]
        e.c[tela, 3] = 1.0
        grampo = rect(a0 + 2, b0, a0 + 5, b0 + 2) | rect(a1 - 5, b0, a1 - 2, b0 + 2)
        c.r(grampo, 0.7, LATAO)
        e.c[grampo, 3] = 0
    # Interruptor de alavanca e o fio caindo pela mesa.
    c.r(rect(x1 - 8, y1 - 4, x1 - 4, y1 - 1), 0.4, FERRO)
    c.m(traco([(x1 - 6, y1 - 3), (x1 - 4, y1 - 6)]), "#c8983c")
    c.m(traco([(x1, y1 - 2), (x1 + 6, y1 + 2), (x1 + 8, y1 + 10), (x1 + 10, y1 + 30)]), "#140c08", 0.9)
    c.contornar("#060302", 0.45)
    return c, e


# ─────────────────────────────── A balaustrada, os postes e os bancos da galeria ───────────────────────────────
def balaustrada() -> Camada:
    """A balaustrada que separa a galeria do poço: corrimão moldurado, balaústres torneados em vaso, o rodapé, os
    pilares de canto com remate de bola, o portãozinho aberto no corredor e os dois postes de latão com o cordão
    de veludo no fim da passadeira."""
    c = Camada()
    yt, yb = GRADE_Y
    veio = ruido(1601, 1, 6)
    trechos = ((238, 404), (470, W + 2))
    for (a0, a1) in trechos:
        c.r(rect(a0, yt, a1, yt + 6), clip(0.5 + 0.38 * (Y == yt) + 0.12 * (Y == yt + 1) - 0.3 * (Y >= yt + 4) + 0.05 * (veio - 0.5)), NOGUEIRA)
        c.r(rect(a0, yb - 6, a1, yb), clip(0.42 + 0.3 * (Y == yb - 6) - 0.04 * (Y - yb + 6) + 0.05 * (veio - 0.5)), NOGUEIRA)
        for xb in np.arange(a0 + 6, a1 - 4, 8):
            t = (Y + 0.5 - (yt + 6)) / (yb - 6 - yt - 6)
            larg = 1.2 + 1.8 * np.exp(-((t - 0.62) / 0.2) ** 2) + 0.9 * (np.abs(t - 0.22) < 0.06) + 1.0 * (t > 0.92)
            bal = (np.abs(X + 0.5 - xb) < larg) & (t >= 0) & (t <= 1)
            c.r(bal, clip(0.5 + 0.38 * (X + 0.5 - xb) / np.maximum(larg, 0.5) * -1 - 0.1 * (np.abs(t - 0.22) < 0.06)), NOGUEIRA)
    for xp in (238, 400, 470, W - 6):
        pil = rect(xp - 3, yt - 4, xp + 5, yb)
        c.r(pil, clip(0.5 + 0.3 * (X == xp - 3) - 0.3 * (X == xp + 4) + 0.04 * (veio - 0.5)), NOGUEIRA)
        c.r(rect(xp - 4, yt - 6, xp + 6, yt - 3), clip(0.6 + 0.3 * (Y == yt - 6)), NOGUEIRA)
        c.r(rect(xp - 1, yt + 6, xp + 3, yb - 8), 0.25, NOGUEIRA)
        esfera(c, xp + 1, yt - 9, 3.2, NOGUEIRA)
        c.p(xp, yt - 11, "#a06e40")
    # O portãozinho aberto para dentro (painel em perspectiva preso no pilar da direita).
    porta = poly([(470, yt + 1), (fuga_x(452, yb + 30, yb), yt - 1 + 6), (fuga_x(452, yb + 30, yb), yb - 8), (470, yb - 1)])
    c.r(porta, clip(0.36 + 0.06 * (veio - 0.5)), NOGUEIRA)
    c.m(porta & (np.abs(X - 466) < 0.6), "#a06e40", 0.4)
    c.r(porta & (((X - 460) % 4) < 1) & (Y > yt + 5) & (Y < yb - 10), 0.15, NOGUEIRA)
    for yy in (yt + 4, yb - 12):
        c.r(rect(468, yy, 472, yy + 2), 0.7, LATAO)
    # Postes de latão com o cordão de veludo caído, no fim da passadeira, perto do estrado.
    for (px_, pb) in ((418, 268), (512, 268)):
        c.r(elip(px_, pb, 4, 1.3) | rect(px_ - 4, pb - 2, px_ + 4, pb), clip(0.45 + 0.4 * (Y < pb - 1) - 0.3 * (X > px_ + 2)), LATAO)
        tubo(c, [(px_, pb - 2), (px_, pb - 20)], 0.9, LATAO)
        esfera(c, px_, pb - 21, 1.8, LATAO)
    pts = [(418 + 94 * s, 249 + 9 * 4 * s * (1 - s)) for s in np.linspace(0, 1, 30)]
    tubo(c, pts, 1.2, VELUDO)
    c.contornar("#060302", 0.45)
    return c


def banco(c: Camada, x0, x1, yb, veio, seed: int) -> None:
    """Banco da galeria visto de trás: encosto de três travessas com frestas (vê-se o que está além), corrimão de
    cima moldurado e gasto no meio, as cabeceiras com voluta e remate, o assento por baixo do encosto, os pés com a
    travessa e a sombra do vão."""
    s = esc_chao(yb)
    h_enc = 22 * s
    h_ass = 13 * s
    yt = yb - h_ass - h_enc
    ya = yb - h_ass
    g = np.random.default_rng(seed)
    # Assento (a beira de trás aparece embaixo do encosto) e os pés com a travessa.
    c.r(rect(x0 + 2, ya - 1, x1 - 2, ya + 2.5 * s), clip(0.2 + 0.3 * (Y < ya + 1)), NOGUEIRA)
    for xl in np.linspace(x0 + 6, x1 - 9, max(2, int((x1 - x0) / 55) + 2)):
        c.r(rect(xl, ya + 2, xl + 2.5 * s, yb), clip(0.35 + 0.3 * (X < xl + 1)), NOGUEIRA)
    c.r(rect(x0 + 6, yb - 5 * s, x1 - 6, yb - 3.5 * s), 0.3, NOGUEIRA)
    # Encosto: corrimão e duas travessas, com frestas abertas.
    for (f0, f1, k) in ((0, 0.24, 0.6), (0.4, 0.6, 0.44), (0.76, 0.94, 0.4)):
        ya0, ya1 = yt + f0 * h_enc, yt + f1 * h_enc
        tr = rect(x0, ya0, x1, ya1)
        gasto = np.exp(-((X - (x0 + x1) / 2 - g.normal(0, 20)) / 40) ** 2) * 0.12 * (f0 == 0)
        v = k + 0.3 * (Y < ya0 + 1) + 0.12 * (Y < ya0 + 2) - 0.28 * (Y > ya1 - 1.5) + 0.07 * (veio - 0.5) + gasto
        c.r(tr, clip(v), NOGUEIRA)
        c.m(tr & (np.abs(Y - (ya0 + ya1) / 2) < 0.5) & (f0 == 0) & ((X % 6) < 4), "#1a0e08", 0.35)   # moldura
    c.m(rect(x0, yt + 0.24 * h_enc, x1, yt + 0.24 * h_enc + 1), "#000000", 0.4)
    # Montantes do encosto.
    for xm_ in np.linspace(x0 + 30 * s, x1 - 30 * s, max(1, int((x1 - x0) / (45 * s)))):
        c.r(rect(xm_, yt + 0.2 * h_enc, xm_ + 2 * s, ya), clip(0.36 + 0.25 * (X < xm_ + 1)), NOGUEIRA)
    # Cabeceiras com voluta e remate.
    for xc in (x0, x1):
        cab = rect(xc - 2.5 * s, yt - 1 * s, xc + 2.5 * s, yb)
        c.r(cab, clip(0.42 + 0.3 * (X < xc - 1) - 0.25 * (X > xc + 1) + 0.05 * (veio - 0.5)), NOGUEIRA)
        esfera(c, xc, yt - 2 * s, 3.0 * s, NOGUEIRA)
        c.m(elip(xc, yt - 2 * s, 1.4 * s, 1.4 * s) & ~elip(xc, yt - 2 * s, 0.6 * s, 0.6 * s), "#140a06", 0.6)
    c.m(rect(x0 - 3 * s, yb - 1, x1 + 3 * s, yb), "#000000", 0.5)


def bancos() -> Camada:
    """Três fileiras de bancos vazios da galeria à esquerda do corredor (o lado calmo)."""
    c = Camada()
    veio = ruido(1611, 1, 5)
    for (x0, x1, yb, sd) in ((12, 200, 240, 1612), (2, 214, 268, 1613), (-8, 228, 304, 1614)):
        banco(c, x0, x1, yb, veio, sd)
    c.contornar("#040202", 0.4)
    return c


def chao() -> Camada:
    """Assoalho de tábuas correndo para o fundo (junta, emenda de topo com pregos, veio, nó) e a passadeira de
    veludo vinho no corredor, com a barra de losangos dourados e o galão."""
    c = Camada()
    m = Y >= CHAO_Y
    fx, fy = FUGA
    dy = np.maximum(Y + 0.5 - fy, 1)
    u = (X + 0.5 - fx) / dy * 9.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 9.0
    junta = (fr < 1.0 / larg_px)
    prof = 2600.0 / dy
    seg_desl = hash2(tab, 7, 1621) * 3
    seg = np.floor(prof / 5 + seg_desl)
    fs = (prof / 5 + seg_desl) - seg
    passo = 2600.0 / dy ** 2 / 5
    emenda = fs < passo * 1.2
    prego = (fs >= passo * 1.2) & (fs < passo * 2.6) & ((np.abs(fr - 0.22) < 0.9 / larg_px) | (np.abs(fr - 0.78) < 0.9 / larg_px))
    base = 0.36 + 0.18 * hash2(tab, seg, 1622)
    veio = 0.07 * np.sin((fr * 5 + hash2(tab, seg, 1623) * 6) * math.pi * 2 + 3 * ruido(1624, 6))
    no = np.exp(-(((fr - hash2(tab, seg, 1625)) * larg_px / 1.6) ** 2 + ((fs - 0.5) / (passo * 2.5)) ** 2)) * (hash2(tab, seg, 1626) > 0.7)
    v = base + veio - 0.25 * no - 0.16 * np.clip((CHAO_Y + 8 - Y) / 8, 0, 1) + 0.1 * (fr < 2.0 / larg_px)
    c.r(m & ~junta & ~emenda, clip(v), NOGUEIRA)
    c.m(m & junta, "#0c0704")
    c.m(m & emenda & ~junta, "#1a0f08", 0.85)
    c.m(m & prego & ~junta, "#131318")
    # Passadeira: do estrado (y 246) até a frente, entre duas retas que vão para o ponto de fuga.
    xa, xb = fuga_x(424, 246, Y + 0.5), fuga_x(506, 246, Y + 0.5)
    pa = (Y >= 246) & (X + 0.5 >= xa) & (X + 0.5 < xb)
    a = (X + 0.5 - xa) / np.maximum(xb - xa, 1)
    d = 1000.0 / dy
    c.r(pa, clip(0.44 + 0.08 * (ruido(1627, 2) - 0.5) + 0.06 * np.sin(d * 9)), VELUDO)
    faixa = pa & (((a > 0.06) & (a < 0.1)) | ((a > 0.9) & (a < 0.94)))
    c.r(faixa, 0.55, LATAO)
    loz = pa & (np.abs(a - 0.5) * 3.0 + np.abs(((d * 1.6) % 1.0) - 0.5) * 2 < 0.62) & (np.abs(a - 0.5) * 3.0 + np.abs(((d * 1.6) % 1.0) - 0.5) * 2 > 0.42)
    c.r(loz, 0.5, LATAO, a=0.8)
    c.m(pa & ((a < 0.03) | (a > 0.97)), "#1a0408", 0.8)
    c.m(pa & (np.abs(((d * 1.6) % 1.0) - 0.5) * 2 + np.abs(a - 0.5) * 3 < 0.18), "#a23644", 0.6)
    g = np.random.default_rng(1628)
    for _ in range(10):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 6, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 6))):
            x += (x - fx) / (y - fy) * 4
            y += 4
            pts.append((x + g.uniform(-0.6, 0.6), y))
        c.m(traco(pts) & m & ~pa, "#0c0704", 0.5)
    return c


def papeis_chao() -> Camada:
    """Folhas soltas caídas no assoalho perto das mesas (deitadas em perspectiva, com a dobra e as linhas apagadas)."""
    c = Camada()
    for (x, y, w, h, ang, sd) in ((338, 274, 12, 4, 0.12, 1641), (352, 279, 10, 3.5, -0.2, 1642), (560, 284, 12, 4, -0.08, 1643)):
        ca, sa = math.cos(ang), math.sin(ang)
        pts = [(x + dx * ca - dy * sa * 3, y + dx * sa * 0.3 + dy) for (dx, dy) in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
        f = poly(pts)
        c.r(f, clip(0.7 + 0.15 * (X < x) + 0.04 * (ruido(sd, 2) - 0.5)), PERGAMINHO)
        c.m(f & ((np.floor(Y * 2) % 3) == 0) & (np.abs(X - x) < w / 2 - 2), "#5e4a30", 0.3)
        c.m(f & (np.abs(X - x - 1) < 0.5), "#806644", 0.5)
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocados): o encosto do banco da frente embaixo à direita e a cabeceira de um banco
    embaixo à esquerda."""
    c = Camada()
    veio = ruido(1631, 1, 4)
    c.r(rect(520, 330, 660, 362), clip(0.45 + 0.3 * (Y < 334) + 0.06 * (veio - 0.5)), NOGUEIRA)
    c.r(rect(520, 340, 660, 346), 0.25, MOGNO)
    esfera(c, 524, 330, 9, NOGUEIRA)
    c.r(rect(-4, 336, 150, 362), clip(0.4 + 0.3 * (Y < 340)), NOGUEIRA)
    return c


# ─────────────────────────────── Luz que entra pelas janelas ───────────────────────────────
def mancha_de_sol(trans: np.ndarray, L: float, desl: float, abre: float) -> np.ndarray:
    """Recorte de luz que cada janela joga no assoalho: cada ponto do chão olha de volta para o vidro (a linha de
    baixo do vão cai junto da parede, a de cima mais longe), então o chumbo, o mainel e as travessas viram sombra."""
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
    """Feixe volumétrico: o vidro de cada janela arrastado na direção do sol até o chão (com as listras do chumbo)."""
    acc = np.zeros((H, W), np.float32)
    passos = 44
    for (x0, y0, x1, y1) in JANELAS:
        so = np.zeros((H, W), np.float32)
        so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
        dxt, dyt = desl * 0.55, (CHAO_Y + L * 0.55) - (y0 + y1) / 2
        for k in range(1, passos + 1):
            q = k / passos
            sx, sy = int(round(dxt * q)), int(round(dyt * q))
            acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 2.5) * (1 - q) ** 1.2 / passos * 3.6
    acc[:CORNIJA_Y] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 10)[:, :, 0]


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#cfc4bc", k_amb=0.62, sol="#fff0d6", k_sol=1.0, k_mancha=1.25, L=110, desl=-60, abre=0.45,
                      k_vela=0.0, k_neg=0.55, k_feixe=0.5, quente="#fff2dc", fria="#203452", fill=0.42),
        "tarde": dict(amb="#a07870", k_amb=0.5, sol="#ffa25a", k_sol=1.0, k_mancha=1.45, L=150, desl=-130, abre=0.7,
                      k_vela=0.6, k_neg=0.75, k_feixe=0.62, quente="#ffcf90", fria="#2a1a3a", fill=0.26),
        "noite": dict(amb="#4a5a8e", k_amb=0.72, sol="#88a8f0", k_sol=0.75, k_mancha=1.0, L=116, desl=30, abre=0.4,
                      k_vela=1.0, k_neg=1.0, k_feixe=0.24, quente="#ffd8a0", fria="#0a1630", fill=0.07),
    }[P]

    c_parede = parede()
    c_jan, e_jan, trans = janelas()
    c_cort = cortinas()
    c_esp, e_esp = espaldar()
    c_cad = cadeira()
    c_ban, e_ban = bancada()
    c_est = estante()
    c_arm = armario()
    c_are, e_are = arandela_e()
    c_lus, e_lus = lustre()
    c_mes, e_mes = mesas()
    c_neg, e_neg = negatoscopio()
    c_bal = balaustrada()
    c_bco = bancos()
    c_chao = chao()
    c_pap = papeis_chao()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente. Os objetos da parede jogam sombra nela (luz de cima).
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.0), (c_jan, 1.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    parede_m = (YA < CHAO_Y)[:, :, None]
    for cam, r, dx in ((c_esp, 0.6, 2), (c_cort, 0.7, 3), (c_are, 0.9, 2), (c_est, 1.1, 3), (c_arm, 1.0, 3)):
        a = desfocar_rgba(ampliar(cam.c), r)
        sh = sombra_projetada(a[:, :, 3], dx, dx, 5)
        img = img * (1 - 0.45 * sh[:, :, None] * parede_m)
        img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    img = sobre(img, desfocar_rgba(ampliar(c_pap.c), 0.3))
    # Sombras de contato no assoalho.
    ao = Camada()
    for (cx, cy, rx, ry, a) in ((78, 216, 70, 4, 0.7), (213, 216, 46, 3, 0.6), (467, 247, 150, 4, 0.6),
                                (281, 263, 60, 4, 0.65), (578, 263, 62, 4, 0.65), (330, 319, 100, 4, 0.5),
                                (560, 319, 90, 4, 0.5), (106, 241, 100, 3, 0.6), (108, 269, 112, 4, 0.6), (110, 305, 124, 4, 0.6),
                                (418, 268, 5, 1.5, 0.6), (512, 268, 5, 1.5, 0.6)):
        ao.m(elip(cx, cy, rx, ry), "#000000", a)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 8)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_cad, 0.4), (c_ban, 0.2), (c_lus, 0.8), (c_mes, 0.25), (c_neg, 0.2), (c_bco, 0.8), (c_bal, 0.35)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    # ── Luz: ambiente (multiplica) + janelas, manchas de sol, velas, lamparinas e negatoscópio (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    for (x0, y0, x1, y1) in JANELAS:
        cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
        luz += (luz_pontual(cxw, cyw + 10, 70, 1.5) * 0.5)[:, :, None] * sol * cfg["k_sol"]
        luz += (luz_pontual(cxw + cfg["desl"] * 0.3, CHAO_Y + 30, 80, 0.45) * 0.3)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(470, 200, 300, 0.7) * cfg["fill"])[:, :, None] * sol
    mancha = mancha_de_sol(trans, cfg["L"], cfg["desl"], cfg["abre"])
    luz += mancha[:, :, None] * sol * cfg["k_mancha"]
    kv = cfg["k_vela"]
    for (vx, vy) in CASTICAIS:
        luz += (luz_de_chama(vx, vy + 6, 92 + 20 * (P == "noite"), 0.9, 21 + vx) * 0.85)[:, :, None] * hexa("#ff9440") * kv
        luz += (luz_pontual(vx, vy, 16, 1.0) * 0.6)[:, :, None] * hexa("#ffd890") * kv
    # A coruja pousa entre os castiçais: um foco quente e macio no meio do tampo (de dia vem do rebote do sol).
    px_, py_ = POUSO
    luz += (luz_pontual(px_, py_ - 22, 46, 1.1) * (0.35 + 0.25 * kv))[:, :, None] * hexa("#ffd8a8")
    # Rebote quente das velas na frente da bancada e no estrado (a sanefa e as almofadas de baixo).
    luz += (luz_pontual(465, 196, 110, 0.55) * 0.42)[:, :, None] * hexa("#ffb070") * kv
    ax, ay = ARANDELA_B
    luz += (luz_de_chama(ax, ay + 6, 60, 1.0, 31) * 0.6)[:, :, None] * hexa("#ff9440") * kv
    lx, ly = LUSTRE
    luz += (luz_de_chama(lx, ly + 20, 150, 0.85, 33) * 0.75)[:, :, None] * hexa("#ff9440") * kv
    ex, ey = ARANDELA
    luz += (luz_de_chama(ex, ey + 6, 50, 1.0, 35) * 0.5)[:, :, None] * hexa("#ff9440") * kv * (P == "noite")
    mx_, my_ = LAMPARINA
    luz += (luz_de_chama(mx_, my_ + 18, 46, 0.45, 37) * 0.9)[:, :, None] * hexa("#ffcf80") * kv
    n0, n1, n2, n3 = NEGATO
    ncx, ncy = (n0 + n2) / 2, (n1 + n3) / 2
    luz += (luz_pontual(ncx, ncy + 14, 64, 0.7) * 0.75)[:, :, None] * hexa("#cfe0ff") * cfg["k_neg"]
    img = img * luz

    # ── Emissivos: vidro das janelas, chamas, telas do negatoscópio, com halo.
    jan_h = desfocar_rgba(ampliar(e_jan.c), 1.0)
    img = sobre(img, jan_h * np.array([1, 1, 1, 0.96], np.float32))
    halo = jan_h[:, :, :3] * jan_h[:, :, 3:4]
    img += desfocar(np.clip(halo, 0, 1), 14) * 0.25 * cfg["k_sol"]
    # As cortinas ficam na frente do vidro (contra a luz).
    a = desfocar_rgba(ampliar(c_cort.c), 0.6)
    jan_atras = np.clip(jan_h[:, :, 3:4], 0, 1)
    img = img * (1 - a[:, :, 3:4] * jan_atras) + a[:, :, :3] * luz * (1 - 0.25 * jan_atras) * a[:, :, 3:4] * jan_atras
    for ecam, r, ganho, kh in ((e_ban, 0.3, 1.0, 1.0), (e_esp, 0.3, 1.0, 1.0), (e_lus, 0.4, 0.9, 0.8),
                               (e_are, 0.3, 1.0, 0.7), (e_mes, 0.3, 1.0, 0.8)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 18) * 0.8) * ganho * kh
    en = desfocar_rgba(ampliar(e_neg.c), 0.4)
    kn = 0.75 + 0.35 * cfg["k_neg"]
    img = img * (1 - en[:, :, 3:4]) + en[:, :, :3] * en[:, :, 3:4] * kn
    hh = en[:, :, :3] * en[:, :, 3:4]
    img += (desfocar(hh, 6) * 0.35 + desfocar(hh, 24) * 0.45) * cfg["k_neg"]

    # Reflexos no assoalho encerado: as janelas e o negatoscópio.
    piso_m = ((YA > CHAO_Y + 2) * eh_fundo)[:, :, None]
    for (x0, y0, x1, y1) in JANELAS:
        cxw = (x0 + x1) / 2
        st = np.exp(-((XA - cxw) / 26) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 30, 0, 1) * (YA > CHAO_Y + 2)
        img += desfocar(st[:, :, None], 3) * sol * 0.1 * cfg["k_sol"] * piso_m

    # ── Feixes volumétricos com poeira.
    fe = feixes(trans, cfg["L"], cfg["desl"]) * (1 - 0.75 * jan_h[:, :, 3])
    img += fe[:, :, None] * sol * cfg["k_feixe"]
    g = np.random.default_rng(1697)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = np.clip(fe * 1.4 + mancha * 0.3, 0, 1)
    for _ in range(11000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.05 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6) * (1 - 0.95 * np.clip(jan_h[:, :, 3:4], 0, 1))
    img += poeira * sol * 0.45 * (0.4 if P == "noite" else 1)

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 9)
    img = sobre(img, fr * np.array([0.1, 0.08, 0.07, 1], np.float32))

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
    img *= 1 - 0.18 * calma
    v = (xn - 0.62) ** 2 * 1.1 + (YS / (H * ESC) - 0.5) ** 2 * 1.4
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"tribunal-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=85, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
