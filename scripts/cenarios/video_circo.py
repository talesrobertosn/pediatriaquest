#!/usr/bin/env python3
"""Cenário HD-2D do vídeo 06 do Orto Questões: o CIRCO DO OMBRO, "o número do equilíbrio" (13/12/2026).

O vídeo 06 (lesões do manguito rotador, partes 1 e 2) conta o ombro como um número de circo (BRAINSTORM.md da pasta
do vídeo): a BOLA grande é a cabeça do úmero, equilibrada num PRATO raso (a glenoide) que o FORTE do circo (o deltoide)
levanta sobre a cabeça; quatro acrobatas seguram a bola, cada um no seu posto e sempre com a mesma cor de malha:
  frente      azul      o subescapular (de pé na plataforma, do lado da frente)
  cima        vermelho  o supraespinal (de ponta-cabeça, as mãos no alto da bola; os pés quase tocam a lona)
  tras-alto   verde     o infraespinal (em pé nos ombros do companheiro, do lado de trás)
  tras-baixo  roxo      o redondo menor (na plataforma, do lado de trás, segurando o de cima)
Sobre o número, o ARCO DA LONA: o mastro da frente (o coracoide), o mastro de trás com a prancha que avança por cima
da bola (o acrômio) e a faixa de lona esticada entre eles (o ligamento coracoacromial); a VIGA que chega ao mastro de
trás (a clavícula, e a junta de ferro é a acromioclavicular); a CORDA que desce no vão entre o acrobata de cima e o da
frente e passa pela frente da bola (a cabeça longa do bíceps na bainha); e o VÃO (o intervalo rotador).

Arte original feita por código (numpy + PIL), na técnica e com os pincéis de scripts/cenarios/video_fortaleza.py
(classe Camada, rampas com pontilhado ordenado, tubos com sombreamento cilíndrico), pintada em 640 x 360 e montada em
3x (1920 x 1080) com a luz calculada por pixel: a lona da tenda translúcida de dia, os dois canhões de luz que caem no
número (cones com poeira), as poças de luz no picadeiro, o contraluz nas bordas, as gambiarras de lâmpadas acesas, a
plateia no escuro, bloom, curva de tom, cor, vinheta e grão. Os 45% da esquerda (onde o vídeo escreve) ficam calmos:
a tenda e a arquibancada, sem luz forte.

Duas versões, cada uma nas três horas (manhã, tarde, noite: a matinê, a sessão da tarde e a da noite):
- `circo`: o número de pé (parte 1 do vídeo: a anatomia, o exame e o impacto);
- `circo-desfalcado`: a trupe que cai (parte 2: a rotura, a artropatia e a reversa): o acrobata de cima caído na
  serragem, a bola que subiu, escapou das mãos e bate na prancha e na lona, a face de baixo da prancha gasta
  (o acrômio côncavo da HAMADA) e a lona rasgada do lado da frente (a fuga anterossuperior), com um canhão de luz só.

Gera public/pixel/videos/circo[-desfalcado]-{manha,tarde,noite}.webp (1920 x 1080) e as versões -960, e as máscaras
public/pixel/videos/circo[-desfalcado]-mascara-<posto>.png para o motor acender o posto falado (tela.CIRCO_POSTOS),
no mesmo mecanismo da fortaleza do vídeo 05. Postos: bola, prato, frente, cima, tras-alto, tras-baixo, forte, lona,
mastro-coracoide, mastro-acromio, viga, corda, vao.

Uso: python scripts/cenarios/video_circo.py [manha] [tarde] [noite] [inteiro|desfalcado] [mascaras]
(só "mascaras": gera as máscaras sem repintar as imagens)
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_fortaleza import (BAYER, CARVALHO, ESC, FERRO, H, LATAO, MADEIRA, OURO, PASTA, PERIODOS, W, X, Y,  # noqa: E402
                             Camada, ampliar, borda_para, desfocar, desfocar_f, desfocar_rgba, elip, fbm, hash2, hexa,
                             luz_pontual, poly, rampa, rect, ruido, sobre, traco, tubo)

PERIODO = "tarde"
DESF = False

POSTOS = ("bola", "prato", "frente", "cima", "tras-alto", "tras-baixo", "forte", "lona", "mastro-coracoide",
          "mastro-acromio", "viga", "corda", "vao")
QUEM = np.full((H, W), -1, np.int16)

# ─────────────────────────────── Materiais ───────────────────────────────
LONA_V = rampa(["#1c0508", "#330a0e", "#4e1014", "#6c171a", "#8c2120", "#ad2f27", "#c9452f", "#e06a44"])
LONA_C = rampa(["#2a2118", "#43362a", "#5e4d3c", "#7c6750", "#9a8467", "#b8a280", "#d4c09c", "#ecdcb8"])
SERRAGEM = rampa(["#2a1a0c", "#3e2812", "#56391a", "#714d24", "#8d6330", "#a87b3e", "#c2944f", "#d9ad66"])
TABUA = rampa(["#1a110c", "#271a12", "#36251a", "#463022", "#583d2b", "#6c4c35", "#825c40"])
VELUDO = rampa(["#12030a", "#200610", "#330a18", "#4a1022", "#62172c", "#7c2036"])
PLATEIA = rampa(["#07060a", "#0d0b12", "#15121b", "#1e1a25", "#29232f", "#352d3a"])
PELE = rampa(["#3a1e14", "#5c3020", "#7e452c", "#9e5c3a", "#bb764c", "#d39262", "#e8b080"])
BOLA_T = rampa(["#3a3128", "#5a4c3c", "#7c6a54", "#9e8a6e", "#bea98a", "#d8c6a6", "#eee0c4", "#fff6e2"])
BOLA_V = rampa(["#3a0a0c", "#5a1214", "#7c1c1c", "#a02a24", "#c23c2c", "#e05a3a", "#f88458"])
MALHA = {
    "frente": rampa(["#0a1230", "#122050", "#1c3274", "#284896", "#3a62b6", "#5682d0", "#7aa4e6"]),
    "cima": rampa(["#300a0c", "#501216", "#741c1e", "#982828", "#ba3a32", "#d8563e", "#f07c56"]),
    "tras-alto": rampa(["#06201a", "#0c3228", "#14483a", "#1e604c", "#2c7c5e", "#409872", "#5cb48a"]),
    "tras-baixo": rampa(["#1c0c2c", "#2c1446", "#401e62", "#562a80", "#6e3a9c", "#8a52b8", "#a874d0"]),
}
CALCA = rampa(["#0c0a10", "#16121c", "#221c2a", "#2e2638", "#3c3248", "#4c405a"])
OURO_L = OURO
TINTA_V = rampa(["#2a0606", "#480c0c", "#6a1414", "#8e1e1a", "#b22c22", "#d44430"])
CREME = rampa(["#3e3428", "#5e5040", "#80705a", "#a29078", "#c2b096", "#ded0b4", "#f4e8d0"])

# ─────────────────────────────── Geometria do número ───────────────────────────────
BOLA0 = (485.0, 186.0)
R = 27.0
PRATO = (485.0, 216.0)          # centro do prato (a glenoide): raio 20 x 4, menor que a bola
PLAT = (485.0, 247.0)           # a plataforma nas mãos do forte
CORACOIDE = 432                 # x do mastro da frente
ACROMIO = 554                   # x do mastro de trás
PRANCHA = (482, 562, 100, 108)  # o acrômio: x0, x1, topo, base (a base desce um pouco para a ponta)
LONA_A = (433.0, 110.0)         # topo do mastro da frente
LONA_B = (484.0, 106.0)         # ponta da prancha
CHAO = (470.0, 318.0, 250.0, 46.0)  # o picadeiro: centro e raios
LAMPADAS = {"esq": (372.0, 16.0), "dir": (612.0, 22.0)}


def bola_c() -> tuple[float, float]:
    """A bola desce no prato no número de pé; na trupe desfalcada, subiu até bater na prancha e na lona."""
    return (489.0, 136.0) if DESF else BOLA0


def no_circulo(ang: float, folga: float = 0.0) -> tuple[float, float]:
    """Ponto da borda da bola no ângulo (graus; 0 = à direita, 90 = para baixo)."""
    cx, cy = bola_c()
    a = math.radians(ang)
    return (cx + (R + folga) * math.cos(a), cy + (R + folga) * math.sin(a))


def curva(a, b, ctrl, n: int = 40) -> list[tuple[float, float]]:
    return [((1 - t) ** 2 * a[0] + 2 * (1 - t) * t * ctrl[0] + t * t * b[0],
             (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * ctrl[1] + t * t * b[1]) for t in np.linspace(0, 1, n)]


# ─────────────────────────────── Fundo: a tenda ───────────────────────────────
def tenda() -> tuple[Camada, Camada]:
    """A lona da tenda por dentro: gomos listrados de vermelho e creme que sobem para o pico, as costuras e os cabos,
    o mastro central lá atrás, o trapézio parado no alto e as gambiarras de lâmpadas (emissivo)."""
    c, e = Camada(), Camada()
    ax, ay = 300.0, -170.0                                   # o pico da tenda, fora da tela
    ang = np.arctan2(X - ax, Y - ay)
    gomo = np.floor(ang / 0.072).astype(np.int64)
    frac = ang / 0.072 - np.floor(ang / 0.072)
    alto = np.clip(Y / 210, 0, 1)
    curvat = 0.5 + 0.5 * np.cos((frac - 0.5) * math.pi * 1.6)  # cada gomo estufa entre duas costuras
    dobra = fbm(611, 22, 3) * 0.18
    v = np.clip(0.18 + 0.55 * alto * curvat + dobra - 0.1 * (1 - alto), 0, 0.98)
    parede = Y < 214
    c.r(parede & (gomo % 2 == 0), v, LONA_V, pont=0.9)
    c.r(parede & (gomo % 2 == 1), v * 0.92, LONA_C, pont=0.9)
    costura = parede & ((frac < 0.035) | (frac > 0.965))
    c.m(costura, "#140806", 0.7)
    # Cabos que descem em leque (os tirantes da lona) e a faixa franjada da barra.
    for k in range(-6, 9):
        x0 = 300 + k * 52
        c.m(traco([(ax + (x0 - ax) * 0.25, 0), (x0, 214)], 1), "#1a0c08", 0.35)
    barra = rect(0, 196, W, 206)
    c.r(barra, 0.35 + 0.3 * ((X // 6) % 2), LONA_V, pont=0.6)
    for x in range(0, W, 6):
        c.m(poly([(x, 206), (x + 6, 206), (x + 3, 211)]), "#c9452f" if (x // 6) % 2 else "#ecdcb8", 0.95)
        c.p(x + 3, 211, "#e6c066")
    c.m(rect(0, 195, W, 196), "#e6c066", 0.8)
    c.m(rect(0, 206, W, 207), "#6a4c12", 0.8)
    # O mastro central (longe, à esquerda do número) com anéis de latão.
    tubo(c, [(300, -2), (300, 200)], 3.2, rampa(["#140808", "#2a1010", "#461a14", "#62261c", "#7e3424", "#9a4630"]),
         luz=(0.7, -0.3))
    for y in range(18, 196, 26):
        tubo(c, [(296.5, y), (303.5, y)], 1.3, LATAO, luz=(0.6, -0.8))
    # O trapézio parado no alto, longe (decoração calma).
    for xs in (224, 252):
        c.m(traco([(xs, 0), (xs, 64)], 1), "#2a1a10", 0.8)
    tubo(c, [(222, 65), (254, 65)], 1.2, LATAO, luz=(0.4, -0.9))
    # Gambiarras: fios em catenária com lâmpadas de 9 em 9 px (as lâmpadas são emissivas).
    for (a, b, flecha, seed) in (((-10, 34), (300, 6), 22, 1), ((300, 6), (650, 44), 26, 2),
                                 ((-10, 92), (300, 58), 18, 3), ((300, 58), (650, 96), 20, 4)):
        pts = []
        for t in np.linspace(0, 1, 140):
            pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + flecha * 4 * t * (1 - t)))
        c.m(traco(pts, 1), "#120a06", 0.9)
        g = np.random.default_rng(seed)
        for i in range(0, len(pts), 4):
            x, y = pts[i]
            cor = ("#ffd27a", "#ff9a5a", "#ffe8b0", "#9ad8ff")[int(g.random() * 4)]
            c.p(x, y + 1, "#2a1a10")
            e.p(x, y + 2, cor)
            e.p(x + 1, y + 2, cor, 0.5)
    return c, e


def arquibancada() -> Camada:
    """A arquibancada em anel atrás do picadeiro, em quatro degraus de madeira, com a plateia sentada (cabeças e ombros
    de silhueta, a borda virada para o número pegando a luz, um ou outro chapéu, rostos e mãos claros), e a entrada
    dos artistas, à esquerda: a cortina de veludo com a bambinela dourada, que corta a arquibancada (calma)."""
    c = Camada()
    for i in range(4):
        y0 = 211 + i * 10
        faixa = rect(0, y0, W, y0 + 10)
        c.r(faixa, 0.3 + 0.1 * (i % 2) + 0.18 * ruido(90 + i, 7, 2), TABUA, pont=0.7)
        c.m(faixa & (Y < y0 + 2), "#8a6442", 0.7)                    # a quina do degrau
        c.m(faixa & (Y >= y0 + 9), "#0c0806", 0.8)
        g = np.random.default_rng(300 + i)
        x = -2.0 + i * 3
        while x < W:
            x += 6 + g.random() * 4
            if g.random() < 0.1:
                continue
            yb = y0 + 8
            hc = 5 + g.integers(0, 2)
            tom = ("#1e1822", "#261c22", "#1a1a26", "#2a2020")[int(g.random() * 4)]
            c.m(elip(x, yb, 3.6, 3.2) & (Y < y0 + 10), tom)
            c.m(elip(x, yb - hc, 2.1, 2.3), "#140f14")
            lado = 1 if x < 470 else -1                                  # a borda que encara o número
            c.p(x + lado * 2, yb - hc, "#c88a5a", 0.8)
            c.p(x + lado * 3, yb - 1, "#a86a44", 0.6)
            if g.random() < 0.35:
                c.p(x + lado, yb - hc + 1, "#d39262", 0.55)              # o rosto virado para o picadeiro
            if g.random() < 0.12:
                c.m(rect(x - 3, yb - hc - 2, x + 4, yb - hc - 1), "#100c10")
                c.m(rect(x - 2, yb - hc - 4, x + 3, yb - hc - 1), "#100c10")
            if g.random() < 0.08:
                c.p(x + lado * 2, yb - hc - 3, "#e8b080")                # uma mão erguida
                c.p(x + lado * 2, yb - hc - 2, "#e8b080")
    # A entrada dos artistas: cortina de veludo com as pregas e a bambinela dourada.
    cort = rect(150, 128, 236, 252)
    preg = 0.5 + 0.42 * np.sin((X - 150) / 4.2) + (fbm(77, 10, 2) - 0.5) * 0.3
    c.r(cort, np.clip(0.25 + preg * 0.7, 0, 0.98), VELUDO, pont=0.8)
    c.m(cort & (np.abs(X - 193) < 2) & (Y > 200), "#040102", 0.9)       # a abertura, com a fresta escura
    c.m(rect(146, 122, 240, 130), "#7a5418")
    c.m(rect(146, 122, 240, 123), "#e6c066")
    for x in range(148, 240, 5):
        c.m(poly([(x, 130), (x + 5, 130), (x + 2.5, 136)]), "#c8983c", 0.95)
    for x in (152, 234):                                                # os cordões com borla
        c.m(traco([(x, 136), (x, 190)], 1), "#c8983c", 0.9)
        c.m(elip(x, 192, 1.4, 2.4), "#e6c066")
    return c


def picadeiro() -> Camada:
    """O chão: a serragem do picadeiro (marcas de passos e o círculo varrido), o meio-fio redondo pintado de vermelho
    com estrelas e o filete de latão, e o assoalho escuro fora do círculo."""
    c = Camada()
    cx, cy, rx, ry = CHAO
    fora = (Y >= 251) & ~elip(cx, cy, rx + 8, ry + 6)
    # O assoalho em perspectiva: as tábuas correm de lado, mais largas perto da gente; emendas desencontradas.
    prof = (Y - 251) / 109
    fila = np.floor(np.sqrt(np.clip(prof, 0, 1)) * 14).astype(np.int64)
    emenda = ((X + fila * 37) % (60 + fila * 8)) < 1
    c.r(fora, 0.25 + 0.15 * hash2(fila, 0, 5) + 0.2 * ruido(41, 14, 3) + 0.2 * prof, TABUA, pont=0.8)
    junta = np.diff(fila, axis=0, prepend=fila[:1]) != 0
    c.m(fora & (junta | emenda), "#07050a", 0.6)
    dentro = elip(cx, cy, rx, ry)
    d = np.sqrt(((X - cx) / rx) ** 2 + ((Y - cy) / ry) ** 2)
    v = 0.42 + 0.3 * (fbm(42, 4, 3) - 0.5) + 0.12 * np.sin(d * 26) * (d > 0.55) - 0.15 * d ** 3
    c.r(dentro, np.clip(v, 0, 0.98), SERRAGEM, pont=1.0)
    g = np.random.default_rng(43)
    for _ in range(70):                                                     # pegadas e lascas
        x, y = cx + (g.random() - 0.5) * rx * 1.7, cy + (g.random() - 0.5) * ry * 1.6
        if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 0.85:
            c.m(elip(x, y, 1.6, 0.7), "#3e2812", 0.5)
    anel = elip(cx, cy, rx + 8, ry + 6) & ~dentro
    ang = np.arctan2((Y - cy) / ry, (X - cx) / rx)
    estrela = (np.abs(np.sin(ang * 18)) > 0.93) & (np.abs(d - 1.06) < 0.03)
    frente_meio = (Y > cy)
    vv = np.where(frente_meio, 0.55, 0.3) + 0.15 * ruido(44, 5)
    c.r(anel, np.clip(vv, 0, 0.98), TINTA_V, pont=0.7)
    c.m(anel & estrela, "#e6c066", 0.9)
    borda = elip(cx, cy, rx + 1, ry + 1) & ~dentro
    c.m(borda, "#fff0b8", 0.85)
    c.m(elip(cx, cy, rx + 8, ry + 6) & ~elip(cx, cy, rx + 7, ry + 5), "#6a4c12", 0.9)
    return c


# ─────────────────────────────── O número ───────────────────────────────
def mastro(c: Camada, x: float, topo: float, raio: float, listras=True) -> None:
    """Mastro pintado em espiral de vermelho e creme, com anéis de latão, o pé num calço e o remate de latão."""
    m = tubo(c, [(x, 300), (x, topo)], raio, CREME, luz=(-0.6, -0.5))
    if listras:
        esp = ((Y + (X - x) * 1.4) // 7) % 2 == 0
        vv = np.clip(0.5 - 0.45 * (X - x) / raio, 0, 0.98)
        c.r(m & esp, vv, TINTA_V, pont=0.5)
    for y in np.arange(topo + 14, 296, 46):
        tubo(c, [(x - raio - 0.5, y), (x + raio + 0.5, y)], 1.2, LATAO, luz=(-0.5, -0.8))
    c.r(rect(x - raio - 3, 296, x + raio + 4, 303), 0.4 + 0.3 * (Y < 299), CARVALHO, pont=0.5)
    tubo(c, [(x, topo - 1), (x, topo - 1)], raio + 1.4, LATAO, luz=(-0.6, -0.7))


def viga(c: Camada) -> np.ndarray:
    """A viga de madeira que vem da esquerda e chega ao topo do mastro de trás (a clavícula), presa por uma junta de
    ferro com dois parafusos e uma placa de latão (a acromioclavicular)."""
    pts = [(338, 91), (ACROMIO - 2, 96)]
    m = tubo(c, pts, 3.4, CARVALHO, luz=(-0.2, -0.95), pont=0.6)
    veio = (ruido(501, 9, 1.5) > 0.62) & m
    c.m(veio, "#2e2014", 0.4)
    # A junta (AC): a cinta de ferro e os parafusos, logo antes do mastro.
    junta = rect(ACROMIO - 12, 91, ACROMIO - 3, 101)
    c.r(junta, 0.45 + 0.35 * (Y < 94), FERRO, pont=0.6)
    for (x, y) in ((ACROMIO - 10, 93), (ACROMIO - 6, 98)):
        c.p(x, y, "#fff0b8")
        c.p(x + 1, y + 1, "#3a2a08")
    # Presa ao teto por dois cabos.
    for x in (360, 470):
        c.m(traco([(x, 0), (x, 91)], 1), "#1a0c08", 0.6)
    return m


def prancha(c: Camada) -> None:
    """A prancha que sai do mastro de trás e avança por cima da bola (o acrômio): tábua grossa com mão-francesa de
    ferro e rebites; na trupe desfalcada, a face de baixo gasta e côncava, lascada onde a bola bate."""
    x0, x1, t0, b0 = PRANCHA
    pr = poly([(x0, t0 + 2), (x1, t0), (x1, b0), (x0 + 3, b0 + 2)])
    if DESF:
        cx, cy = bola_c()
        pr &= ~elip(cx, cy, R + 1.5, R + 1.5)                  # a bola cavou a face de baixo
    v = 0.4 + 0.3 * (Y < t0 + 3) + 0.15 * ruido(502, 10, 2) - 0.2 * (Y > b0 - 1)
    c.r(pr, np.clip(v, 0, 0.98), CARVALHO, pont=0.6)
    c.m(pr & (Y < t0 + 1.5), "#d6b07a", 0.6)
    # Mão-francesa de ferro e os rebites.
    c.m(traco([(ACROMIO, b0 + 16), (ACROMIO - 14, b0 + 1)], 2), "#2a2a32", 0.95)
    for x in range(x0 + 6, x1 - 2, 10):
        c.p(x, t0 + 4, "#e6c066")
    if DESF:
        cx, cy = bola_c()
        lasca = elip(cx, cy, R + 3, R + 3) & ~elip(cx, cy, R + 1.5, R + 1.5) & rect(x0, t0, x1, b0 + 3)
        c.m(lasca, "#e8c896", 0.9)                               # a madeira clara arranhada
        g = np.random.default_rng(503)
        for _ in range(14):
            a = math.radians(200 + g.random() * 140)
            x, y = cx + (R + 3 + g.random() * 3) * math.cos(a), cy + (R + 3 + g.random() * 3) * math.sin(a)
            if t0 < y < b0 + 6 and x0 < x < x1:
                c.p(x, y, "#f4dcae")


def lona(c: Camada) -> np.ndarray:
    """A faixa de lona listrada esticada do mastro da frente até a ponta da prancha (o ligamento coracoacromial),
    com a borda de baixo recortada em franja e borlas de latão; na trupe desfalcada, rasgada do lado da frente e
    puída onde a bola raspa."""
    pts = curva(LONA_A, LONA_B, (458, 121), 60)
    m = np.zeros((H, W), bool)
    for (x, y) in pts:
        m |= elip(x, y + 2.5, 2.2, 3.4)
    t = np.clip((X - LONA_A[0]) / (LONA_B[0] - LONA_A[0]), 0, 1)
    listra = ((X - LONA_A[0]) // 5) % 2 == 0
    yc = np.interp(X, [p[0] for p in pts], [p[1] for p in pts])
    vv = np.clip(0.55 - (Y - yc) * 0.07 + 0.1 * ruido(510, 4), 0, 0.98)
    rasgo = np.zeros((H, W), bool)
    if DESF:
        rasgo = poly([(441, 108), (449, 110), (452, 117), (447, 121), (443, 118), (439, 114)])
    c.r(m & listra & ~rasgo, vv, LONA_V, pont=0.7)
    c.r(m & ~listra & ~rasgo, vv, LONA_C, pont=0.7)
    c.m(m & (Y < yc - 0.2) & ~rasgo, "#fff0c8", 0.35)
    for (x, y) in pts[::5]:
        c.p(x, y + 6.4, "#c8983c")
        c.p(x, y + 7.4, "#fff0b8", 0.8)
    if DESF:
        # As pontas rasgadas penduradas e os fiapos.
        for (a, b) in (((441, 108), (438, 123)), ((452, 117), (455, 129)), ((447, 121), (446, 131))):
            c.m(traco([a, b], 2), "#ad2f27", 0.95)
            c.m(traco([(b[0], b[1]), (b[0] + 1, b[1] + 2)], 1), "#ecdcb8", 0.8)
        cx, cy = bola_c()
        puida = m & elip(cx, cy - R + 2, 12, 6)
        c.m(puida, "#3a1810", 0.55)
        c.m(puida & (hash2(X, Y, 7) > 0.7), "#d4c09c", 0.7)
    return m & ~rasgo


def corda(c: Camada) -> np.ndarray:
    """A corda grossa que desce da viga, passa por baixo da lona, entra no vão entre o acrobata de cima e o da frente,
    contorna a frente da bola e vai ao prato (a cabeça longa do bíceps na bainha)."""
    cx, cy = bola_c()
    pts = [(466, 94), (466, 112)]
    for ang in np.linspace(236, 168, 9):
        pts.append(no_circulo(float(ang), 1.6))
    if DESF:
        pts += [(cx - R - 2, cy + 18), (PRATO[0] - 22, PRATO[1] - 2)]
    else:
        pts += [(PRATO[0] - 22, PRATO[1] - 2)]
    m = tubo(c, pts, 1.5, rampa(["#2a1a0a", "#4a3014", "#6e4a20", "#94682e", "#b88a44", "#d8b06a"]),
             luz=(-0.7, -0.5), pont=0.5)
    tor = m & (((X + Y * 0.8) // 2) % 2 == 0)                    # a torção do cabo
    c.m(tor, "#2a1a0a", 0.35)
    return m


def forte(c: Camada) -> None:
    """O forte do circo (o deltoide): de bigode, regata listrada, cinto largo de latão, calça escura e botas; os dois
    braços erguidos segurando a plataforma por baixo."""
    px = PLAT[0]
    pele, calca = PELE, CALCA
    # Pernas afastadas e botas.
    for lado in (-1, 1):
        tubo(c, [(px + lado * 6, 290), (px + lado * 9, 305), (px + lado * 10, 314)], 3.6, calca, r1=3.0,
             luz=(-0.6, -0.6))
        c.r(elip(px + lado * 11, 316, 5.2, 2.6), 0.35 + 0.3 * (Y < 315), FERRO, pont=0.5)
    # Tronco largo com a regata listrada.
    tr = tubo(c, [(px, 291), (px, 274)], 8.6, CREME, r1=9.6, luz=(-0.6, -0.6))
    lis = tr & (((Y - 270) // 3) % 2 == 0)
    vv = np.clip(0.5 - 0.4 * (X - px) / 9, 0, 0.98)
    c.r(lis, vv, TINTA_V, pont=0.6)
    c.r(rect(px - 9, 288, px + 10, 293), 0.5 + 0.35 * (Y < 290), LATAO, pont=0.6)       # cinto
    c.r(rect(px - 2, 288, px + 3, 293), 0.85, LATAO)
    # Braços erguidos (ombros fortes) até a borda da plataforma.
    for lado in (-1, 1):
        tubo(c, [(px + lado * 8, 270), (px + lado * 13, 262), (px + lado * 15, 251)], 3.4, pele, r1=2.6,
             luz=(-0.6, -0.6))
        tubo(c, [(px + lado * 8.5, 269.5), (px + lado * 8.5, 269.5)], 4.4, pele, luz=(-0.6, -0.7))   # o ombro
    # Cabeça, cabelo, bigode.
    tubo(c, [(px, 266), (px, 266)], 4.8, pele, luz=(-0.6, -0.6))
    c.m(elip(px, 262.5, 4.8, 2.4) & (Y < 263.5), "#1a0e08")
    c.m(rect(px - 3, 268, px + 4, 269), "#1a0e08")
    c.p(px - 4, 269, "#1a0e08")
    c.p(px + 4, 269, "#1a0e08")
    c.p(px - 2, 265, "#1a0e08")
    c.p(px + 2, 265, "#1a0e08")


def plataforma(c: Camada) -> None:
    """A plataforma redonda de madeira com o friso de latão e a haste que sobe até o prato."""
    px, py = PLAT
    tubo(c, [(px, py - 1), (PRATO[0], PRATO[1] + 3)], 2.0, LATAO, luz=(-0.6, -0.6))
    c.r(rect(px - 48, py, px + 49, py + 5) & elip(px, py + 1, 48.5, 7), 0.3 + 0.12 * ruido(520, 6), CARVALHO,
        pont=0.6)
    tampo = elip(px, py, 48, 5)
    c.r(tampo, np.clip(0.55 + 0.25 * (X - px) / -48 + 0.1 * ruido(521, 8, 2), 0, 0.98), CARVALHO, pont=0.7)
    c.m(elip(px, py, 48, 5) & ~elip(px, py, 47, 4), "#e6c066", 0.9)
    c.m(rect(px - 48, py + 3, px + 49, py + 4) & elip(px, py + 1, 48.5, 7), "#c8983c", 0.8)


def prato(c: Camada) -> None:
    """O prato raso de latão (a glenoide): pequeno perto da bola, com a borda clara e o fundo em sombra."""
    px, py = PRATO
    c.r(elip(px, py + 2, 18, 3.2) & (Y > py), 0.3, LATAO, pont=0.5)
    c.r(elip(px, py, 20, 4), np.clip(0.75 - 0.3 * (X - px) / 20, 0, 0.98), LATAO, pont=0.6)
    c.r(elip(px, py + 0.5, 16, 2.6), 0.3, LATAO, pont=0.6)
    c.m(elip(px, py, 20, 4) & ~elip(px, py, 19, 3.2) & (Y < py), "#fff0b8", 0.9)


def bola(c: Camada) -> np.ndarray:
    """A bola grande de circo (a cabeça do úmero): marfim com uma faixa vermelha e uma estrela de latão, sombreada
    como esfera, com o brilho do canhão de luz."""
    cx, cy = bola_c()
    nx, ny = (X - cx) / R, (Y - cy) / R
    r2 = nx * nx + ny * ny
    m = r2 <= 1.0
    nz = np.sqrt(np.clip(1 - r2, 0, 1))
    lx, ly, lz = -0.5, -0.62, 0.6
    k = np.clip(nx * lx + ny * ly + nz * lz, -1, 1)
    v = np.clip(0.22 + 0.62 * k + 0.12 * nz, 0, 0.99)
    faixa = m & (np.abs(ny * 0.94 + nx * 0.34 - 0.18) < 0.16)
    c.r(m & ~faixa, v, BOLA_T, pont=0.9)
    c.r(faixa, v, BOLA_V, pont=0.9)
    c.m(faixa & (np.abs(np.abs(ny * 0.94 + nx * 0.34 - 0.18) - 0.15) < 0.02), "#e6c066", 0.9)
    # A estrela.
    sx, sy = cx - 9, cy - 9
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = 5.5 if i % 2 == 0 else 2.4
        pts.append((sx + rr * math.cos(a), sy + rr * math.sin(a)))
    c.r(poly(pts), 0.8, OURO, pont=0.4)
    c.m(elip(cx - 12, cy - 14, 3.2, 2.2), "#ffffff", 0.75)
    c.m(elip(cx - 13, cy - 15, 1.4, 1.0), "#ffffff", 0.95)
    c.m(m & (r2 > 0.9) & (nx + ny > 0.3), "#1a120c", 0.35)
    return m


def pessoa(c: Camada, malha: np.ndarray, cab, pesc, quad, bracos, pernas, cabelo="#2a160c", fundo_pele=False):
    """Um acrobata de malha inteira: pernas e tronco de malha com cinto de latão, braços de pele, sapatilhas, cabeça
    com cabelo e um olho. bracos e pernas são listas de pontos (ombro, cotovelo, mão / quadril, joelho, pé)."""
    luz = (-0.6, -0.6)
    for p in pernas:
        tubo(c, p, 1.8, malha, r1=1.4, luz=luz)
        c.m(elip(p[-1][0], p[-1][1], 1.6, 1.1), "#f0e0c8", 0.95)        # a sapatilha
    tubo(c, [quad, pesc], 2.8, malha, r1=3.3, luz=luz)
    mx, my = quad[0] + (pesc[0] - quad[0]) * 0.18, quad[1] + (pesc[1] - quad[1]) * 0.18
    c.m(elip(mx, my, 3.0, 1.0), "#e6c066", 0.9)
    for b in bracos:
        tubo(c, b, 1.3, PELE if not fundo_pele else malha, r1=1.1, luz=luz)
        c.m(elip(b[-1][0], b[-1][1], 1.3, 1.3), "#e8b080")
    tubo(c, [cab, cab], 3.1, PELE, luz=luz)
    dx, dy = cab[0] - pesc[0], cab[1] - pesc[1]
    n = math.hypot(dx, dy) or 1
    ux, uy = dx / n, dy / n
    c.m(elip(cab[0] + ux * 1.4, cab[1] + uy * 1.4, 3.0, 3.0) & elip(cab[0] + ux * 2.4, cab[1] + uy * 2.4, 3.4, 3.4)
        & ~elip(cab[0] - ux * 1.2, cab[1] - uy * 1.2, 2.6, 2.6), cabelo)


def acrobatas(c: Camada, etapa) -> None:
    """A trupe, cada um no seu posto (as cores nunca mudam no vídeo)."""
    cx, cy = bola_c()
    # O da frente (subescapular), de pé na plataforma, as duas mãos no lado da frente da bola.
    if DESF:
        maos = [(458, 203), (449, 202)]                         # a bola subiu: as mãos agarram o ar
    else:
        maos = [no_circulo(168, 0.6), no_circulo(150, 0.6)]
    etapa("frente", lambda: pessoa(c, MALHA["frente"], (448, 208), (451, 214), (450, 231),
                                   [[(453, 217), (456, 210), maos[0]], [(451, 217), (452, 209), maos[1]]],
                                   [[(450, 232), (448, 238), (447, 245)], [(451, 232), (454, 238), (454, 245)]]))
    # O de trás de baixo (redondo menor), na plataforma: uma mão na bola, a outra no tornozelo do companheiro.
    mao_bola = no_circulo(28, 0.6) if not DESF else (517, 205)
    etapa("tras-baixo", lambda: pessoa(c, MALHA["tras-baixo"], (529, 206), (527, 213), (528, 230),
                                       [[(525, 216), (518, 211), mao_bola], [(530, 215), (533, 209), (532, 203)]],
                                       [[(527, 231), (525, 238), (524, 245)], [(529, 231), (532, 238), (532, 245)]],
                                       cabelo="#120806"))
    # O de trás de cima (infraespinal), em pé nos ombros do companheiro, as mãos no lado de trás alto da bola.
    if DESF:
        maos2 = [(519, 170), (523, 167)]
    else:
        maos2 = [no_circulo(-14, 0.6), no_circulo(-34, 0.6)]
    etapa("tras-alto", lambda: pessoa(c, MALHA["tras-alto"], (529, 173), (527, 180), (528, 196),
                                      [[(524, 183), (518, 182), maos2[0]], [(526, 181), (522, 176), maos2[1]]],
                                      [[(527, 197), (522, 204), (522, 212)], [(529, 197), (533, 204), (533, 212)]],
                                      cabelo="#3a1c0c"))
    # O de cima (supraespinal): parada de mão no alto da bola, os pés quase na lona; na trupe desfalcada, caído na
    # serragem, à frente da plataforma.
    if DESF:
        etapa("cima", lambda: pessoa(c, MALHA["cima"], (401, 309), (406, 311), (420, 312),
                                     [[(406, 310), (403, 315), (398, 316)], [(407, 310), (412, 307), (414, 303)]],
                                     [[(420, 312), (428, 309), (436, 312)], [(420, 312), (427, 315), (435, 316)]]))
    else:
        topo = cy - R
        etapa("cima", lambda: pessoa(c, MALHA["cima"], (cx, topo - 5), (cx, topo - 9.5), (cx + 0.5, topo - 23),
                                     [[(cx - 2, topo - 9), (cx - 4.5, topo - 4.5), no_circulo(256, 0.2)],
                                      [(cx + 2, topo - 9), (cx + 4.5, topo - 4.5), no_circulo(284, 0.2)]],
                                     [[(cx, topo - 23), (cx - 4, topo - 30), (cx - 6, topo - 36)],
                                      [(cx + 1, topo - 23), (cx + 5, topo - 30), (cx + 7, topo - 35)]]))


def poeira_da_queda(c: Camada) -> None:
    """Só na trupe desfalcada: a nuvenzinha de serragem levantada onde o acrobata de cima caiu."""
    g = np.random.default_rng(530)
    for _ in range(40):
        x, y = 418 + (g.random() - 0.5) * 40, 312 - g.random() ** 1.6 * 14
        c.p(x, y, "#d9ad66", 0.25 + g.random() * 0.35)


def frente_desfocada() -> Camada:
    """Primeiro plano (desfocado na montagem): a borda escura da arquibancada do lado de cá e duas cabeças da plateia
    em silhueta nos cantos de baixo."""
    c = Camada()
    c.m(poly([(0, 330), (120, 340), (90, 360), (0, 360)]), "#050407")
    c.m(elip(40, 338, 16, 13), "#060509")
    c.m(elip(612, 340, 18, 14), "#060509")
    c.m(poly([(560, 352), (640, 344), (640, 360), (560, 360)]), "#050407")
    return c


# ─────────────────────────────── Pintura, máscaras e montagem ───────────────────────────────
def pintar() -> dict:
    """Pinta todas as camadas e preenche QUEM (qual posto está à vista em cada pixel)."""
    global QUEM
    L = {}
    L["tenda"], L["e_tenda"] = tenda()
    L["arq"] = arquibancada()
    L["chao"] = picadeiro()
    n = Camada()
    q = np.full((H, W), -1, np.int16)

    def etapa(nome, f):
        antes = n.c.copy()
        f()
        mud = (np.abs(n.c - antes).max(2) > 1e-5) & (n.c[:, :, 3] > 0.35)
        q[mud] = POSTOS.index(nome) if nome else -1
        return mud

    etapa("viga", lambda: viga(n))
    etapa("mastro-coracoide", lambda: mastro(n, CORACOIDE, LONA_A[1] + 1, 2.3))
    etapa("mastro-acromio", lambda: mastro(n, ACROMIO, PRANCHA[2] + 2, 2.8))
    if not DESF:
        etapa("mastro-acromio", lambda: prancha(n))
    etapa("forte", lambda: forte(n))
    etapa(None, lambda: plataforma(n))
    etapa("prato", lambda: prato(n))
    etapa("tras-baixo", lambda: None)
    mud_bola = etapa("bola", lambda: bola(n))
    if DESF:                                    # a bola subiu e bate por baixo da prancha: a prancha fica por cima
        etapa("mastro-acromio", lambda: prancha(n))
    acrobatas(n, etapa)
    etapa("corda", lambda: corda(n))
    etapa("lona", lambda: lona(n))
    if DESF:
        etapa(None, lambda: poeira_da_queda(n))
    # O vão (intervalo rotador): o pedaço da bola e da corda entre o acrobata de cima e o da frente.
    cx, cy = bola_c()
    vao = elip(cx - 17, cy - 16, 8, 9) & (q >= 0) & np.isin(q, [POSTOS.index("bola"), POSTOS.index("corda")])
    q[vao] = POSTOS.index("vao")
    L["n"] = n
    L["frente"] = frente_desfocada()
    vis = n.c[:, :, 3] > 0.5
    QUEM = np.where(vis, q, -1).astype(np.int16)
    QUEM[L["frente"].c[:, :, 3] > 0.5] = -1
    return L


def mascaras() -> None:
    """Uma máscara em escala de cinza 1920 x 1080 por posto (borda suave). A bola inclui o vão."""
    from scipy import ndimage
    base = "circo-desfalcado" if DESF else "circo"
    pintar()
    for i, nome in enumerate(POSTOS):
        m = (QUEM == i)
        if nome == "bola":
            m = m | (QUEM == POSTOS.index("vao"))
        m = m.astype(np.float32)
        borda = ndimage.binary_dilation(m > 0) & (QUEM < 0)
        m = np.maximum(m, borda.astype(np.float32))
        big = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W * ESC, H * ESC), Image.BILINEAR),
                         np.float32)
        big = ndimage.gaussian_filter(big, 1.6)
        arq = PASTA / f"{base}-mascara-{nome}.png"
        Image.fromarray(np.clip(big, 0, 255).astype(np.uint8), "L").save(arq, optimize=True)
        ys, xs = np.nonzero(QUEM == i)
        caixa = (int(xs.min() * ESC), int(ys.min() * ESC), int(xs.max() * ESC), int(ys.max() * ESC)) if len(xs) else None
        print(arq.name, arq.stat().st_size // 1024, "KB", caixa)


YS, XS = np.mgrid[0:H * ESC, 0:W * ESC].astype(np.float32)
YA, XA = YS / ESC, XS / ESC


def cone(lx, ly, alvo, larg0, larg1) -> np.ndarray:
    """O cone de luz de um canhão (na tela grande, 0..1), da lâmpada ao alvo, com a borda macia."""
    ax, ay = alvo
    vx, vy = ax - lx, ay - ly
    L = math.hypot(vx, vy)
    ux, uy = vx / L, vy / L
    px, py = XA - lx, YA - ly
    t = px * ux + py * uy
    d = np.abs(px * -uy + py * ux)
    larg = larg0 + (larg1 - larg0) * np.clip(t / L, 0, 1.3)
    k = np.clip(1 - d / larg, 0, 1) ** 1.6 * (t > 0) * np.clip(1.25 - t / (L * 1.15), 0, 1)
    return k.astype(np.float32)


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#c8b8a8", k_amb=0.7, trans=0.55, k_spot=0.55, k_cone=0.1, bulbo=0.35, cor_spot="#fff4e0",
                      quente="#fff0dc", fria="#24304a", plateia=0.85),
        "tarde": dict(amb="#a07068", k_amb=0.5, trans=0.42, k_spot=0.85, k_cone=0.18, bulbo=0.7, cor_spot="#ffe0b0",
                      quente="#ffcf90", fria="#2a1630", plateia=0.8),
        "noite": dict(amb="#3a3a6a", k_amb=0.42, trans=0.06, k_spot=1.25, k_cone=0.3, bulbo=1.0, cor_spot="#fff0d0",
                      quente="#ffd8a0", fria="#0a1030", plateia=0.75),
    }[P]
    L = pintar()
    c_tenda, e_tenda, c_arq, c_chao, n, c_frente = L["tenda"], L["e_tenda"], L["arq"], L["chao"], L["n"], L["frente"]

    # ── Albedo com profundidade de campo: a tenda e a arquibancada um pouco desfocadas, o número nítido.
    alb = np.zeros((H * ESC, W * ESC, 3), np.float32)
    alfa = np.zeros((H * ESC, W * ESC), np.float32)
    for cam, r in ((c_tenda, 1.2), (c_arq, 0.9), (c_chao, 0.2), (n, 0.0)):
        a = desfocar_rgba(ampliar(cam.c), r)
        alb = sobre(alb, a)
        alfa = np.maximum(alfa, a[:, :, 3])
    parede = desfocar_rgba(ampliar(c_tenda.c), 1.2)[:, :, 3] * (1 - desfocar_rgba(ampliar(c_arq.c), 0.9)[:, :, 3])
    parede *= (YA < 214)

    # ── Sombra do número no chão (o canhão vem de cima: sombra curta, um pouco para a frente).
    num_a = n.c[:, :, 3] > 0.5
    som = np.zeros((H, W), np.float32)
    for k in range(1, 26):
        som = np.maximum(som, np.roll(np.roll(num_a.astype(np.float32), k // 6, 0), -k // 8, 1) * (1 - k / 30))
    som *= elip(CHAO[0], CHAO[1], CHAO[2], CHAO[3]) & ~num_a
    som3 = desfocar(ampliar(som[:, :, None]), 2.5)[:, :, 0]
    pe = desfocar(ampliar((elip(PLAT[0], 318, 30, 4) & ~num_a).astype(np.float32)[:, :, None]), 3)[:, :, 0]

    # ── Luz: ambiente + a lona translúcida (dia) + as poças dos canhões + o calor das gambiarras.
    luz = np.zeros_like(alb) + hexa(cfg["amb"]) * cfg["k_amb"]
    luz *= (1 - (np.clip((330 - XA) / 160, 0, 1) * 0.3 * (P == "noite"))[:, :, None])
    luz += (parede * cfg["trans"])[:, :, None] * hexa("#ffd8b0")
    cs = hexa(cfg["cor_spot"])
    cx, cy = bola_c()
    alvos = {"esq": (cx - 6, cy + 30), "dir": (cx + 8, cy + 34)}
    lamps = ("esq",) if DESF else ("esq", "dir")
    poca = np.zeros((H * ESC, W * ESC), np.float32)
    for nome in lamps:
        lx, ly = LAMPADAS[nome]
        k_c = cone(lx, ly, alvos[nome], 6, 58)
        poca = np.maximum(poca, k_c * 0.9)
    poca = np.maximum(poca, luz_pontual(cx, cy + 20, 70, 1.4) * 0.45)
    poca = np.maximum(poca, luz_pontual(PLAT[0] - 6, 316, 120, 0.28) * (0.8 if not DESF else 0.6))
    luz += (poca * cfg["k_spot"] * 1.6)[:, :, None] * cs
    bola_m = desfocar(ampliar(elip(cx, cy, R + 1, R + 1).astype(np.float32)[:, :, None]), 1)[:, :, 0]
    luz *= (1 - 0.3 * bola_m)[:, :, None]                    # a bola marfim já é clara: não estourar
    # A arquibancada e a cortina iluminadas de leve pelas gambiarras e por uma arandela sobre a entrada.
    luz += (luz_pontual(193, 118, 70, 1.3) * 1.2 * (0.4 + 0.6 * cfg["bulbo"]))[:, :, None] * hexa("#ffb070")
    for (x, y) in ((70, 222), (610, 226)):
        luz += (luz_pontual(x, y, 110, 0.5) * 0.5 * (0.5 + 0.5 * cfg["bulbo"]))[:, :, None] * hexa("#ff9a60")
    luz += (luz_pontual(330, 300, 200, 0.35) * 0.35)[:, :, None] * hexa(cfg["amb"])
    for (x, y) in ((150, 40), (450, 30), (150, 92), (450, 86)):
        luz += (luz_pontual(x, y, 160, 0.5) * 0.25 * cfg["bulbo"])[:, :, None] * hexa("#ffb060")
    luz *= (1 - 0.75 * som3 - 0.5 * pe)[:, :, None]
    img = alb * luz

    # ── Contraluz no número, das lâmpadas.
    for nome in lamps:
        lx, ly = LAMPADAS[nome]
        rim = borda_para(n.c[:, :, 3], lx, ly)
        rim3 = desfocar(ampliar(rim[:, :, None]), 0.5)[:, :, 0]
        img += (rim3 * 0.32 * min(cfg["k_spot"], 0.85))[:, :, None] * cs

    # ── Os cones de luz com a poeira no ar (aditivo), mais fortes à noite.
    poeira = np.asarray(Image.fromarray((fbm(540, 14, 3) * 255).astype(np.uint8)).resize((W * ESC, H * ESC),
                                                                                           Image.BILINEAR),
                        np.float32) / 255
    g = np.random.default_rng(541)
    grao = np.zeros((H, W), np.float32)
    for _ in range(260):
        grao[int(g.random() * (H - 1)), int(g.random() * (W - 1))] = 0.4 + g.random() * 0.6
    grao3 = desfocar(ampliar(grao[:, :, None]), 0.6)[:, :, 0]
    for nome in lamps:
        lx, ly = LAMPADAS[nome]
        k_c = cone(lx, ly, alvos[nome], 6, 58) * (1 - alfa * 0.6)
        img += (k_c * (0.55 + 0.6 * poeira) * cfg["k_cone"])[:, :, None] * cs
        img += (k_c * grao3 * cfg["k_cone"] * 2.2)[:, :, None] * cs
        # A lâmpada do canhão: a carcaça e o vidro aceso.
        img = img * (1 - luz_pontual(lx, ly, 6, 1)[:, :, None] * 0.0)
        img += (luz_pontual(lx, ly, 7, 1) * 2.6)[:, :, None] * cs
        img += (luz_pontual(lx, ly, 26, 1) * 0.5)[:, :, None] * cs

    # ── A plateia fica no escuro.
    pl = desfocar_rgba(ampliar(c_arq.c), 0.9)[:, :, 3] * (YA > 205) * ~((XA > 140) & (XA < 246)) * 0.5
    img *= (1 - pl * (1 - cfg["plateia"]))[:, :, None]

    # ── Emissivos: as lâmpadas das gambiarras, com halo.
    em = desfocar_rgba(ampliar(e_tenda.c), 0.3)
    ganho = 0.6 + 0.9 * cfg["bulbo"]
    img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
    halo = em[:, :, :3] * em[:, :, 3:4]
    img += (desfocar(halo, 4) * 0.9 + desfocar(halo, 16) * 0.6) * ganho * cfg["bulbo"]

    # ── Primeiro plano desfocado.
    fr = desfocar_rgba(ampliar(c_frente.c), 7)
    img = sobre(img, fr * np.array([0.6, 0.6, 0.65, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.72), 0, 3)
    img += desfocar_f(claro, 10) * 0.28 + desfocar_f(claro, 34) * 0.24
    joelho = 0.74
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.8 + 0.2 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.06 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.46 - xn) / 0.16, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 18)
    img = media + (img - media) * (1 - 0.4 * calma)
    img *= 1 - 0.12 * calma
    v = (xn - 0.66) ** 2 * 1.0 + (YS / (H * ESC) - 0.48) ** 2 * 1.3
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO, DESF
    PASTA.mkdir(parents=True, exist_ok=True)
    args = sys.argv[1:]
    horas = [a for a in args if a in PERIODOS] or list(PERIODOS)
    versoes = [v for v in args if v in ("inteiro", "desfalcado")] or ["inteiro", "desfalcado"]
    so_mascaras = bool(args) and all(a in ("mascaras", "inteiro", "desfalcado") for a in args)
    for versao in versoes:
        DESF = versao == "desfalcado"
        if "mascaras" in args or not args:
            mascaras()
        if so_mascaras:
            continue
        for p in horas:
            PERIODO = p
            img = montar()
            nome = f"circo{'-desfalcado' if DESF else ''}-{p}"
            img.save(PASTA / f"{nome}.webp", quality=85, method=6)
            img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
            print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
                  (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
