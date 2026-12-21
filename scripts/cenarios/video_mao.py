#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: A LUVA DOS LIMITES (vídeo 44, metacarpos e falanges, 10/12/2026).

Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_escada_gmfcs.py e
video_pediatria.py (que importam de video_reabilitacao.py a classe Camada, os pincéis, os materiais e a montagem):
pintada em pixel art 640 x 360, camada por camada (sementes fixas, rampas de 5 a 9 tons com pontilhado ordenado), e
montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, a sombra da luva no feltro, o feixe
da janela com poeira, a lamparina e a arandela com queda em degraus, bloom, mapeamento de tom, correção de cor,
vinheta e grão.

A cena: a oficina de um luveiro. No centro-direita, sobre a bancada de nogueira, um quadro-expositor de feltro
verde-garrafa em moldura de nogueira com cantoneiras de latão; diante dele, num pedestal torneado com colarinho de
latão, uma LUVA DE COURO CARAMELO grande, de mão esquerda, com a PALMA PARA O ESPECTADOR e os dedos abertos em leque
(o polegar à esquerda, o mínimo à direita, na ordem da leitura). A luva tem volume calculado (mapa de altura com
normais), grão do couro, pátina, pregas de flexão nas juntas (MCF, IFP e IFD; MCF e IF no polegar), as pregas da
palma (distal, proximal e tenar), costura dourada pespontada em volta de cada dedo, a costura do polegar e a do punho,
e o punho de manopla em couro bordô com bordado geométrico em ouro e a borda recortada. No feltro, abaixo do polegar,
os moldes de papel da luva presos com alfinetes (a mão, o polegar e as fourchettes); à direita, abaixo do mínimo, o
mostruário de retalhos de couro. A janela estreita de vitral à direita, a lamparina de latão na bancada, a almofada
de alfinetes, o carretel de linha de ouro, os alargadores de luva de madeira, a tesoura e a fita métrica (só traços).
À esquerda (40% calmos e escuros, o vídeo escreve ali): o lambri de nogueira, as prateleiras com couros enrolados e as
formas de mão de madeira, o gaveteiro de moldes com puxadores de latão e porta-etiquetas vazios, e a arandela de vela.
Sem pessoas, sem texto, sem símbolos.

Uso pelo motor (cena "mao", um dedo aceso e um rótulo perto de cada um). Pontos em pixels de 1920 x 1080:
  região      ponta (centro da polpa)   centro do rótulo (feltro calmo)
  polegar     (1077, 567)               (1005, 501)
  indicador   (1173, 246)               (1149, 174)
  médio       (1320, 192)               (1317, 114)
  anular      (1473, 246)               (1491, 171)
  mínimo      (1590, 345)               (1623, 279)
  palma       centro (1356, 642)        (1356, 642) (o miolo da palma)
Cada rótulo cabe numa caixa de 174 x 54 px no feltro liso, a 15 px ou mais da luva, sem encostar nos outros. Em pixels da arte
(640 x 360) é dividir por 3 (PONTAS, ROTULOS e PALMA, abaixo; MAO_DEDO já em 1920 x 1080). Os 40% da esquerda ficam escuros para o título.

Máscaras: public/pixel/videos/mao-mascara-{polegar,indicador,medio,anular,minimo,palma}.png, escala de cinza
1920 x 1080 (255 dentro da região, borda suave de ~4 px), para o motor acender só aquela parte da luva.

Horas: manha (sol claro pela janela, lamparina baixinha), tarde (sol baixo laranja, feixe comprido, lamparina e
arandela acesas), noite (luar azul pela janela, lamparina e arandela como luzes principais).
Saída: public/pixel/videos/mao-{manha,tarde,noite}.webp (1920 x 1080), mao-{hora}-960.webp e as máscaras.
Uso: ~/.venv-aula/bin/python scripts/cenarios/video_mao.py [manha] [tarde] [noite] [mascaras]
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from video_reabilitacao import (  # noqa: E402  (pincéis, materiais e montagem do salão de reabilitação)
    CARVALHO, CERA, COURO, ESC, FERRO, FOLHA, H, LATAO, LINHO, MADEIRA, PEDRA, W, X, XA, XS, Y, YA, YS, Camada,
    ampliar, clip, desfocar, desfocar_f, desfocar_rgba, elip, esfera, fbm, hash2, hexa, luz_de_chama, luz_pontual,
    poly, rampa, rebite, rect, ruido, sobre, sombra_projetada, traco, tubo,
)

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "manha"

# ── Pontos de referência (pixels da arte, 640 x 360).
MESA_Y, MESA_F = 300, 334                       # fundo e beira da frente do tampo da bancada
PAINEL = (262, 12, 586, 300)                    # quadro de feltro com a moldura (x0, y0, x1, y1)
MOLD = 9                                        # largura da moldura
JAN = (598, 26, 636, 214)                       # vão da janela estreita
LAMPARINA = (566, 274)                          # chama da lamparina da bancada
ARANDELA = (238, 118)                           # chama da vela da arandela (lado calmo)

# Eixo de cada dedo (da base, dentro da palma, até o centro da polpa), raio na base e na ponta.
DEDOS = {
    "polegar": ([(426, 252), (395, 223), (359, 189)], 15.5, 10.4),
    "indicador": ([(419, 168), (391, 82)], 11.6, 9.6),
    "medio": ([(445, 163), (440, 64)], 12.2, 10.0),
    "anular": ([(471, 167), (491, 82)], 11.6, 9.6),
    "minimo": ([(495, 182), (530, 115)], 10.4, 8.6),
}
NOMES = ("polegar", "indicador", "medio", "anular", "minimo")
# Pregas de flexão (fração do comprimento do eixo, da base para a ponta).
PREGAS = {"polegar": (0.46, 0.75), "indicador": (0.16, 0.52, 0.77), "medio": (0.15, 0.51, 0.77),
          "anular": (0.16, 0.52, 0.77), "minimo": (0.18, 0.53, 0.78)}
PALMA = (452, 214)                              # miolo liso da palma (rótulo da palma)
PONTAS = {n: DEDOS[n][0][-1] for n in NOMES}
ROTULOS = {"polegar": (335, 167), "indicador": (383, 58), "medio": (439, 38), "anular": (497, 57),
           "minimo": (541, 93)}           # centro de uma caixa de 58 x 18 (174 x 54 na tela) que não toca a luva
# O mesmo em pixels de 1920 x 1080, para o motor (tela.MAO_DEDO): ponta e rótulo de cada região; 0 = palma.
MAO_DEDO = {i: {"nome": n, "ponta": (PONTAS[n][0] * ESC, PONTAS[n][1] * ESC),
                "rotulo": (ROTULOS[n][0] * ESC, ROTULOS[n][1] * ESC)} for i, n in enumerate(NOMES, 1)}
MAO_DEDO[0] = {"nome": "palma", "ponta": (PALMA[0] * ESC, PALMA[1] * ESC), "rotulo": (PALMA[0] * ESC, PALMA[1] * ESC)}

# Couros (albedo; a luz vem na montagem).
CARAMELO = rampa(["#170a05", "#2a150a", "#40210f", "#573016", "#6f401e", "#875228", "#9e6534", "#b47b44",
                  "#c89458", "#dcb078"])
BORDO = rampa(["#140404", "#260808", "#3c0e0c", "#541612", "#6c2018", "#842c20", "#9c3c2a", "#b45238"])
FELTRO = rampa(["#040c08", "#07140d", "#0b1d13", "#10271a", "#163222", "#1d3e2a", "#264c34", "#315b3f"])
NOGUEIRA = rampa(["#0e0805", "#1a0f09", "#28170d", "#382012", "#4a2b18", "#5e381f", "#744828", "#8c5a33", "#a46e41"])
PAPEL = rampa(["#3a3226", "#5a4e3c", "#7a6c54", "#9a8a6c", "#b8a886", "#d2c4a0", "#e6dabc", "#f4ecd4"])
KRAFT = rampa(["#2a1c10", "#3e2a18", "#543a22", "#6c4c2e", "#84603c", "#9c764c", "#b48c5e", "#c8a272"])   # papel pardo
VELUDO = rampa(["#1a0406", "#2e080c", "#460e12", "#601618", "#7c2020", "#982e2a", "#b44234"])
OURO = rampa(["#3a2406", "#6a4410", "#9c6c1c", "#c8962e", "#e6bc52", "#f8dc88", "#fff4c8"])
VIDRO = rampa(["#0e1416", "#1a2428", "#2a383c", "#3e5054", "#586c6e", "#7a8e8c", "#a4b4ac"])


# ─────────────────────────────── Geometria da luva ───────────────────────────────
def _eixo(pts, r0: float, r1: float) -> dict:
    """Distância de cada pixel ao eixo de um dedo (polilinha), a fração s ao longo dele, o raio ali, o lado (lat) e o
    comprimento total. A cápsula arredonda a ponta como a polpa da luva."""
    px, py = X + 0.5, Y + 0.5
    comp = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
    tot = sum(comp)
    melhor = np.full((H, W), 1e9, np.float32)
    s_ = np.zeros((H, W), np.float32)
    lat = np.zeros((H, W), np.float32)
    ao = np.zeros((H, W), np.float32)
    acum = 0.0
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        vx, vy = bx - ax, by - ay
        L2 = vx * vx + vy * vy
        t_raw = ((px - ax) * vx + (py - ay) * vy) / L2
        t = np.clip(t_raw, 0, 1)
        qx, qy = ax + vx * t, ay + vy * t
        d = np.hypot(px - qx, py - qy)
        upd = d < melhor
        melhor = np.where(upd, d, melhor)
        s_ = np.where(upd, (acum + t * comp[i]) / tot, s_)
        L = math.sqrt(L2)
        lat = np.where(upd, (vx * (py - ay) - vy * (px - ax)) / L, lat)
        ao = np.where(upd, (t_raw - 1) * L, ao)              # quanto passou da ponta (só vale no último segmento)
        acum += comp[i]
    r = r0 + (r1 - r0) * s_
    # A luva estreita um pouco nas juntas e bojuda nas falanges.
    return dict(d=melhor, s=s_, r=r, lat=lat, alem=ao, L=tot)


def _palma_mascara() -> np.ndarray:
    pts = [(403, 170), (418, 160), (444, 155), (472, 159), (494, 168), (504, 184), (502, 212), (497, 240),
           (490, 260), (486, 276), (414, 276), (408, 258), (402, 236), (400, 204)]
    m = poly(pts).astype(np.float32)
    return ndimage.gaussian_filter(m, 2.0) > 0.5


GEOM: dict = {}


def geometria() -> dict:
    """Mapa de altura da luva (palma + cinco dedos), a região de cada parte (para as máscaras) e as normais."""
    if GEOM:
        return GEOM
    palma = _palma_mascara()
    eixos = {}
    hs = []
    for n in NOMES:
        pts, r0, r1 = DEDOS[n]
        e = _eixo(pts, r0, r1)
        # Juntas: a luva estreita 5% nas pregas e incha entre elas.
        e["r"] = e["r"] * (1 - 0.05 * sum(np.exp(-((e["s"] - p) * e["L"] / 2.5) ** 2) for p in PREGAS[n]))
        eixos[n] = e
        h = np.sqrt(np.clip(e["r"] ** 2 - e["d"] ** 2, 0, None)) * 0.85 + 6.0
        hs.append(np.where(e["d"] <= e["r"], h, 0))
    dedos_m = np.stack(hs).max(0) > 0
    # A palma arredonda pela silhueta inteira (palma + dedos): onde o dedo nasce não há borda, só a prega.
    uniao = palma | dedos_m
    dist = ndimage.distance_transform_edt(uniao).astype(np.float32)
    R = 13.0
    q = np.clip(dist / R, 0, 1)
    hp = R * np.sqrt(1 - (1 - q) ** 2) * 0.9
    gx, gy = PALMA
    hp += 5 * np.clip(1 - ((X - gx) / 60) ** 2 - ((Y - gy) / 70) ** 2, 0, 1)                       # abaulado
    hp += 6.0 * np.exp(-(((X - 420) / 15) ** 2 + ((Y - 240) / 22) ** 2))                             # eminência tenar
    hp += 4.0 * np.exp(-(((X - 490) / 10) ** 2 + ((Y - 226) / 30) ** 2))                             # hipotenar
    hp += 2.0 * np.exp(-(((X - 452) / 44) ** 2 + ((Y - 178) / 7) ** 2))                              # coxins das MCF
    hp -= 4.0 * np.exp(-(((X - 456) / 20) ** 2 + ((Y - 214) / 20) ** 2))                             # o côncavo
    hp = np.where(palma, hp, 0)
    # Máximo suave: o dedo continua a palma (k pequeno = emenda macia; o polegar sai da eminência tenar).
    quem = np.where(palma, 0, -1)
    Hh = hp.copy()
    for i, (n, h) in enumerate(zip(NOMES, hs)):
        k = 3.0 if n == "polegar" else 1.6
        both = (h > 0) & (Hh > 0)
        sm = k * np.log(np.exp(np.minimum(Hh, 60) / k) + np.exp(np.minimum(h, 60) / k))
        ganha = h > Hh
        quem = np.where(ganha & (h > 0), i + 1, quem)
        Hh = np.where(both, np.maximum(sm - k * math.log(2) * 0.6, np.maximum(Hh, h)), np.maximum(Hh, h))
    sil = Hh > 0
    Hs = ndimage.gaussian_filter(Hh, 0.8)
    dy, dx = np.gradient(Hs)
    k = 0.9
    nx, ny, nz = -dx * k, -dy * k, np.ones_like(dx)
    nn = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    GEOM.update(palma=palma, eixos=eixos, quem=np.where(sil, quem, -1), H=Hh, sil=sil,
                n=(nx / nn, ny / nn, nz / nn))
    return GEOM


# ─────────────────────────────── Parede de nogueira e teto ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    nb = fbm(31, 30)
    veio = ruido(32, 1.2, 16)
    tab = np.floor(X / 20)
    # Tábuas verticais do lambri alto, juntas macho-e-fêmea, veio comprido e nós.
    tt = 0.36 + 0.1 * (hash2(tab, 1, 33) - 0.5) + 0.12 * (veio - 0.5) + 0.06 * (nb - 0.5)
    tt -= 0.06 * np.clip((Y - 230) / 70, 0, 1)
    c.r(Y >= 0, clip(tt), NOGUEIRA)
    junta = (X % 20) < 1
    c.m(junta, "#070403", 0.75)
    c.m((X % 20 >= 1) & (X % 20 < 2), "#8c5a33", 0.22)
    g = np.random.default_rng(34)
    for _ in range(26):
        x, y = g.uniform(0, W), g.uniform(20, 290)
        c.m(elip(x, y, 1.6, 2.6) & ~elip(x, y, 0.6, 1.2), "#1a0f09", 0.7)
        c.m(elip(x, y, 0.6, 1.2), "#0e0805", 0.8)
    # Teto: a viga mestra escura com cintas de ferro (y < 10).
    viga = Y < 10
    vt = ruido(35, 20, 1)
    c.r(viga, clip(0.26 + 0.2 * (vt - 0.5) + 0.2 * (Y > 6) * (Y < 8)), MADEIRA)
    c.m(rect(0, 9, W, 10), "#000000", 0.7)
    c.m(rect(0, 10, W, 13), "#000000", 0.35)
    for xc in range(30, W, 120):
        c.r(rect(xc, 0, xc + 4, 9), clip(0.45 + 0.3 * (X == xc) - 0.25 * (X == xc + 3)), FERRO)
        rebite(c, xc + 1, 3, FERRO)
        rebite(c, xc + 1, 6, FERRO)
    # Moldura horizontal (cimalha) do lambri a y 40 e o rodapé atrás da bancada.
    for y0, alt in ((40, 5),):
        cim = rect(0, y0, W, y0 + alt)
        c.r(cim, clip(0.5 + 0.3 * (Y == y0) - 0.3 * (Y == y0 + alt - 1) + 0.08 * (veio - 0.5)), NOGUEIRA)
        c.m(rect(0, y0 + alt, W, y0 + alt + 2), "#000000", 0.4)
    # Almofadas do lambri à esquerda (só onde não há móvel) e à direita da janela.
    for (x0, x1) in ((232, 262), (586, 598), (636, 640)):
        m = rect(x0 + 2, 52, x1 - 2, 296)
        c.m(m & ((X == x0 + 2) | (Y == 52)), "#000000", 0.35)
        c.m(m & ((X == x1 - 3) | (Y == 295)), "#8c5a33", 0.2)
    # Fuligem da vela da arandela subindo.
    fx, fy = ARANDELA
    fu = np.exp(-((X - fx) / (2.5 + np.clip(fy - Y, 0, None) * 0.14)) ** 2) * np.clip(1 - (fy - 8 - Y) / 50, 0, 1) * (Y < fy - 8)
    c.escurecer(fu * 0.4, 1.0, "#050302")
    return c


# ─────────────────────────────── Janela estreita de vitral ───────────────────────────────
def janela() -> tuple[Camada, Camada, np.ndarray]:
    """Vão em arco com aduelas de pedra, caixilho de ferro, vidro de losangos de chumbo e o que se vê lá fora."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = JAN
    cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
    cy = y0 + rr

    def vao(f=0.0):
        arco = (Y < cy) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cy) <= rr - f)
        reto = (Y >= cy) & (X >= x0 + f) & (X < x1 - f) & (Y < y1)
        return arco | reto

    pedra = vao(-6) & ~vao(0) & (Y < y1 + 1)
    ang = np.arctan2(Y - cy, X - cx)
    bl = np.where(Y < cy, np.floor((ang + math.pi) / (math.pi / 6)), 10 + np.floor((Y - cy) / 12))
    jt = np.where(Y < cy, np.abs((ang + math.pi) % (math.pi / 6)) < 0.05, ((Y - cy) % 12) < 1)
    c.r(pedra, clip(0.5 + 0.12 * hash2(bl, X > cx, 41) + 0.08 * (fbm(42, 4) - 0.5) - 0.25 * jt), PEDRA)
    c.r(rect(x0 - 8, y1, x1 + 6, y1 + 5), clip(0.62 - 0.08 * (Y - y1) + 0.05 * (ruido(43, 2) - 0.5)), PEDRA)
    c.m(rect(x0 - 8, y1, x1 + 6, y1 + 1), "#a89a80", 0.6)
    c.m(rect(x0 - 7, y1 + 5, x1 + 5, y1 + 7), "#000000", 0.5)
    # Lá fora.
    vidro = vao(2)
    P = PERIODO
    ceu = {"manha": ("#bcd4e4", "#f2ead0"), "tarde": ("#d88a54", "#ffd29a"), "noite": ("#0a1430", "#22325a")}[P]
    t = np.clip((Y - y0) / (y1 - y0), 0, 1)[:, :, None]
    cor = hexa(ceu[0]) * (1 - t) + hexa(ceu[1]) * t
    tel = Camada()
    tel.c[:, :, :3] = cor
    tel.c[:, :, 3] = vidro
    # Telhados e a copa de uma árvore.
    copa = (fbm(44, 6) * 18 + 120 > Y) & (Y > 96) & (X > cx - 4)
    telhado = (Y > 150 + 4 * np.abs((X - 612) / 6 % 2 - 1)) & vidro
    escuro = {"manha": ("#6a7a6a", "#7a5a4a"), "tarde": ("#5a3a30", "#6a3424"), "noite": ("#0c1220", "#121624")}[P]
    tel.m(copa & vidro, escuro[0], 0.85)
    tel.m(telhado, escuro[1], 0.9)
    tel.m(telhado & ((Y % 4) < 1), "#000000", 0.25)
    if P == "noite":
        tel.m(elip(609, 64, 6, 6) & vidro, "#e8ecff")
        tel.m(elip(611, 62, 5, 5) & vidro, "#0a1430")
        g = np.random.default_rng(45)
        for _ in range(10):
            tel.p(g.uniform(x0, x1), g.uniform(y0, 100), "#c8d4ff", 0.8)
    # Chumbo em losangos, caixilho de ferro com travessa e mainel.
    u, v = (X + 0.5 - cx) / 9, (Y + 0.5 - y0) / 12
    chumbo = vidro & ((np.abs((u + v) % 1 - 0.5) > 0.455) | (np.abs((u - v) % 1 - 0.5) > 0.455))
    caix = vao(0) & ~vao(2) | (vao(0) & ((np.abs(Y - 120) < 1.5) | (np.abs(X + 0.5 - cx) < 1)))
    e.c = tel.c.copy()
    e.m(chumbo, "#0a0a0c", 0.85)
    trans = np.where(vidro & ~chumbo & ~caix, 1.0, 0.0).astype(np.float32)
    e.c[:, :, 3] = np.where(vidro & ~caix, e.c[:, :, 3], 0)
    c.r(caix, clip(0.4 + 0.3 * (X < cx) * 0), FERRO)
    c.m(caix & ((X == x0) | (Y == 120)), "#4a4a56", 0.6)
    # Peitoril: o vasinho de barro com uma muda.
    vx = 610
    c.r(poly([(vx - 6, y1 - 1), (vx + 6, y1 - 1), (vx + 4, y1 - 10), (vx - 4, y1 - 10)]),
        clip(0.5 - 0.3 * (X - vx + 6) / 12 + 0 * Y), rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36"]))
    c.m(rect(vx - 5, y1 - 11, vx + 5, y1 - 9), "#ba5c36")
    for k in range(7):
        a = -math.pi / 2 + (k - 3) * 0.35
        tubo(c, [(vx, y1 - 11), (vx + math.cos(a) * 9, y1 - 11 + math.sin(a) * 11)], 1.2, FOLHA, r1=0.6)
    return c, e, trans


# ─────────────────────────────── Prateleiras e gaveteiro (lado calmo) ───────────────────────────────
def estante() -> Camada:
    """Prateleiras de nogueira com couros enrolados e formas de mão; gaveteiro de moldes embaixo."""
    c = Camada()
    veio = ruido(51, 18, 1.2)
    xa, xb = 14, 226
    # Laterais e prateleiras.
    for xl in (xa, xb - 7):
        lado = rect(xl, 56, xl + 7, 300)
        c.r(lado, clip(0.4 + 0.25 * (X == xl) - 0.25 * (X == xl + 6) + 0.1 * (ruido(52, 1, 12) - 0.5)), NOGUEIRA)
    for yp in (100, 168):
        tab = rect(xa, yp, xb, yp + 5)
        c.r(tab, clip(0.5 + 0.3 * (Y == yp) - 0.28 * (Y == yp + 4) + 0.1 * (veio - 0.5)), NOGUEIRA)
        c.m(rect(xa + 7, yp + 5, xb - 7, yp + 9), "#000000", 0.45)
        for xm in (40, 120, 200):
            c.r(poly([(xm, yp + 5), (xm + 6, yp + 5), (xm + 3, yp + 12)]), 0.35 + 0 * X, FERRO)
    fundo = rect(xa + 7, 56, xb - 7, 168) & ~rect(xa + 7, 100, xb - 7, 105)
    c.r(fundo, clip(0.16 + 0.05 * (ruido(53, 1, 14) - 0.5) + 0.04 * (Y % 34 < 1)), NOGUEIRA)
    c.r(rect(xa - 2, 50, xb + 2, 57), clip(0.55 + 0.3 * (Y == 50) - 0.3 * (Y == 56)), NOGUEIRA)
    # Prateleira de cima: couros enrolados vistos de ponta (espiral), deitados em pirâmide.
    cores = [CARAMELO, BORDO, rampa(["#14100a", "#221c14", "#30281c", "#403626", "#524632", "#665840"]),
             rampa(["#1c1a0c", "#2c2a14", "#3e3c1e", "#524e2a", "#686236", "#7e7642"]), CARAMELO]
    rolos = [(36, 92, 8), (54, 92, 8), (72, 92, 8), (45, 78, 8), (63, 78, 8), (98, 93, 7), (114, 93, 7), (106, 80, 7),
             (140, 92, 8), (158, 92, 8), (149, 78, 8)]
    for i, (x, y, r) in enumerate(rolos):
        cc = cores[i % len(cores)]
        disco = elip(x, y, r, r)
        ang = np.arctan2(Y - y, X - x)
        rad = np.hypot(X + 0.5 - x, Y + 0.5 - y)
        esp = ((rad - ang / (2 * math.pi) * 1.8) % 1.8) < 0.7
        c.r(disco, clip(0.55 - 0.2 * (rad / r) + 0.15 * ((X - x) > 0) * 0 - 0.18 * esp), cc)
        c.m(disco & ~elip(x, y, r - 1, r - 1), "#0a0604", 0.6)
        c.m(elip(x, y, 1.2, 1.2), "#050302", 0.9)
    # Barbante amarrando o monte do meio.
    c.m(traco([(92, 86), (120, 86)]), "#8a7c5e", 0.8)
    # Couro dobrado pendurado na ponta da prateleira, a franja da borda.
    dob = poly([(178, 60), (214, 60), (216, 96), (206, 99), (196, 95), (186, 99), (176, 96)])
    c.r(dob, clip(0.4 + 0.25 * np.sin((X - 176) / 6) - 0.1 * (Y > 90) + 0.05 * (fbm(54, 3) - 0.5)), CARAMELO, pont=0.6)
    c.m(dob & (Y < 63), "#e0aa62", 0.3)
    # Prateleira do meio: formas de mão de madeira (mão chata em pé num bloco), luvas dobradas em pares.
    for k, x in enumerate((34, 58, 82)):
        base = rect(x - 7, 160, x + 7, 168)
        c.r(base, clip(0.45 + 0.25 * (Y == 160) - 0.2 * (X > x + 4)), NOGUEIRA)
        forma = poly([(x - 5, 160), (x + 5, 160), (x + 6, 140), (x + 6, 126), (x + 3, 118), (x - 3, 118), (x - 6, 126),
                      (x - 6, 140)])
        for j, dxd in enumerate((-4, -1.5, 1.5, 4)):
            forma |= elip(x + dxd, 118 - (3 if j in (1, 2) else 0), 1.2, 8)
        forma |= elip(x - 7, 136, 1.4, 6)
        c.r(forma, clip(0.62 - 0.3 * (X - x + 6) / 12 + 0.1 * (ruido(55 + k, 1, 6) - 0.5) + 0 * Y), CARVALHO)
        c.m(forma & ((X == x - 1) & (Y > 126)), "#342214", 0.4)
    for k, x in enumerate((112, 146, 180)):
        cc = (BORDO, CARAMELO, rampa(["#100c08", "#1c1610", "#2a2218", "#3a3022", "#4c3e2e"]))[k]
        for j in range(2):
            pil = poly([(x - 14, 168 - 6 * j), (x + 14, 168 - 6 * j), (x + 13, 162 - 6 * j), (x - 13, 162 - 6 * j)])
            c.r(pil, clip(0.4 + 0.3 * (Y == 162 - 6 * j) + 0.1 * j + 0.05 * (X > x)), cc)
            for f in range(4):
                c.m(rect(x + 14 - 1, 163 - 6 * j + f * 1.3, x + 18 - f, 164 - 6 * j + f * 1.3), "#000000", 0.0)
        c.m(rect(x - 14, 156, x + 14, 157), "#e0aa62", 0.25)
    # Gaveteiro de moldes: 3 x 4 gavetas com puxador de concha de latão e porta-etiqueta vazio.
    gx0, gx1, gy0, gy1 = xa + 7, xb - 7, 176, 300
    c.r(rect(gx0, gy0 - 4, gx1, gy1), clip(0.3 + 0.08 * (veio - 0.5)), NOGUEIRA)
    lw, lh = (gx1 - gx0) / 4, (gy1 - gy0) / 3
    for i in range(4):
        for j in range(3):
            a0, b0 = gx0 + i * lw + 2, gy0 + j * lh + 2
            a1, b1 = a0 + lw - 4, b0 + lh - 4
            fr = rect(a0, b0, a1, b1)
            c.r(fr, clip(0.42 + 0.06 * hash2(i, j, 56) + 0.1 * (ruido(57, 14, 1) - 0.5) + 0.2 * (Y < b0 + 1)
                         - 0.22 * (Y >= b1 - 1) - 0.12 * (X >= a1 - 1)), NOGUEIRA)
            mx = (a0 + a1) / 2
            et = rect(mx - 6, b0 + 6, mx + 6, b0 + 12)
            c.r(et & ~rect(mx - 5, b0 + 7, mx + 5, b0 + 11), clip(0.45 + 0.3 * (Y == b0 + 6)), LATAO)
            c.r(rect(mx - 5, b0 + 7, mx + 5, b0 + 11), clip(0.5 + 0.1 * (Y == b0 + 7)), PAPEL)
            pux = elip(mx, b0 + 20, 5, 3) & (Y >= b0 + 19)
            c.r(pux, clip(0.35 + 0.4 * (Y < b0 + 21) - 0.2 * (X > mx + 2)), LATAO)
            c.m(rect(mx - 5, b0 + 18, mx + 5, b0 + 19), "#4e320e", 0.9)
            rebite(c, mx - 6, b0 + 18)
            rebite(c, mx + 5, b0 + 18)
    c.m(traco([(gx0 + 2, gy1 - 3), (gx1 - 2, gy1 - 3)]), "#000000", 0.4)
    return c


def arandela() -> tuple[Camada, Camada]:
    """Arandela de latão com braço em S, prato de pingos, vela de cera escorrida e a chama."""
    c, e = Camada(), Camada()
    fx, fy = ARANDELA
    c.r(elip(fx, fy + 38, 5, 8), clip(0.4 + 0.35 * (X < fx) * (Y < fy + 36)), LATAO)
    c.m(elip(fx, fy + 38, 2, 3), "#2a1a06")
    tubo(c, [(fx, fy + 34), (fx + 4, fy + 28), (fx + 2, fy + 22), (fx - 3, fy + 20), (fx, fy + 15)], 1.3, LATAO)
    c.r(elip(fx, fy + 14, 7, 1.8), clip(0.5 + 0.3 * (Y < fy + 14)), LATAO)
    vela = rect(fx - 2, fy + 3, fx + 2, fy + 13)
    c.r(vela, clip(0.7 - 0.4 * (X - fx + 2) / 4 + 0 * Y), CERA)
    c.m(rect(fx + 1, fy + 5, fx + 2, fy + 11), "#8a7a5a", 0.4)
    c.m(elip(fx - 2, fy + 9, 0.8, 3), "#ece4c8")
    c.p(fx, fy + 2, "#1a1206")
    e.m(elip(fx, fy - 1, 1.6, 3.4), "#ffb050", 0.9)
    e.m(elip(fx, fy, 0.9, 2.0), "#fff2c8")
    return c, e


# ─────────────────────────────── Quadro de feltro (expositor) ───────────────────────────────
def painel() -> Camada:
    c = Camada()
    x0, y0, x1, y1 = PAINEL
    fx0, fy0, fx1, fy1 = x0 + MOLD, y0 + MOLD, x1 - MOLD, y1 - MOLD
    feltro = rect(fx0, fy0, fx1, fy1)
    fino = hash2(X, Y, 61)
    fibra = ruido(62, 1, 3)
    tf = 0.46 + 0.07 * (fbm(63, 26) - 0.5) + 0.05 * (fino - 0.5) + 0.03 * (fibra - 0.5)
    tf += 0.05 * np.clip(1 - (Y - fy0) / 60, 0, 1) * (ruido(64, 8) > 0.5)            # pó no alto
    c.r(feltro, clip(tf), FELTRO, pont=0.7)
    # Sombra interna da moldura (luz do alto à direita: sombra embaixo da barra de cima e à esquerda da direita).
    c.escurecer(feltro * np.clip(1 - (Y - fy0) / 7, 0, 1) * 0.55, 1.0)
    c.escurecer(feltro * np.clip(1 - (fx1 - X) / 6, 0, 1) * 0.45, 1.0)
    c.escurecer(feltro * np.clip(1 - (X - fx0) / 3, 0, 1) * 0.2, 1.0)
    # Marcas antigas no feltro: furinhos de alfinete e o retângulo mais escuro de um quadro que esteve ali.
    g = np.random.default_rng(65)
    for _ in range(60):
        x, y = g.uniform(fx0 + 4, fx1 - 4), g.uniform(fy0 + 4, fy1 - 4)
        c.p(x, y, "#040a06", 0.6)
    # Tachas de latão ao longo da borda do feltro.
    for x in range(fx0 + 6, fx1 - 3, 16):
        for y in (fy0 + 3, fy1 - 4):
            c.p(x, y, "#c8983c")
            c.p(x + 1, y + 1, "#2a1a06", 0.8)
    for y in range(fy0 + 14, fy1 - 3, 16):
        for x in (fx0 + 3, fx1 - 4):
            c.p(x, y, "#c8983c")
            c.p(x + 1, y + 1, "#2a1a06", 0.8)
    # Moldura de nogueira moldada: filete claro, gola escura, chato, filete interno; meia-esquadria nos cantos.
    fora = rect(x0, y0, x1, y1) & ~feltro
    dl, dr, dt, db = X - x0, x1 - 1 - X, Y - y0, y1 - 1 - Y
    prof = np.minimum(np.minimum(dl, dr), np.minimum(dt, db))
    lado = np.select([prof == dt, prof == dr, prof == db], [0, 1, 2], 3)     # 0 topo, 1 direita, 2 base, 3 esquerda
    perfil = np.select([prof < 1, prof < 2, prof < 4, prof < 7, prof < 8], [0.55, 0.78, 0.36, 0.55, 0.82], 0.3)
    luzl = np.select([lado == 0, lado == 1, lado == 2], [0.12, 0.1, -0.16], -0.1)
    vm = np.where((lado == 0) | (lado == 2), ruido(66, 14, 1), ruido(67, 1, 14))
    c.r(fora, clip(perfil + luzl + 0.1 * (vm - 0.5)), NOGUEIRA)
    diag = fora & ((np.abs(dl - dt) < 0.6) | (np.abs(dr - dt) < 0.6) | (np.abs(dl - db) < 0.6) | (np.abs(dr - db) < 0.6))
    c.m(diag, "#0e0805", 0.7)
    c.m(rect(x0 - 1, y0 - 1, x1 + 1, y1 + 1) & ~rect(x0, y0, x1, y1), "#000000", 0.6)
    # Cantoneiras de latão em L com três rebites e a borda gravada.
    for (cx, cy, sx, sy) in ((x0, y0, 1, 1), (x1 - 1, y0, -1, 1), (x0, y1 - 1, 1, -1), (x1 - 1, y1 - 1, -1, -1)):
        a = rect(min(cx, cx + sx * 14), min(cy, cy + sy * 4), max(cx, cx + sx * 14) + 1, max(cy, cy + sy * 4) + 1)
        b = rect(min(cx, cx + sx * 4), min(cy, cy + sy * 14), max(cx, cx + sx * 4) + 1, max(cy, cy + sy * 14) + 1)
        m = a | b
        c.r(m, clip(0.5 + 0.12 * (ruido(68, 2) - 0.5) + 0.2 * ((X + Y) % 7 == 0)), LATAO)
        c.m(m & ~np.roll(m, 1, 0), "#fff0b8", 0.5)
        c.m(m & ~np.roll(m, -1, 0), "#4e320e", 0.6)
        for (px, py) in ((cx + sx * 2, cy + sy * 2), (cx + sx * 11, cy + sy * 2), (cx + sx * 2, cy + sy * 11)):
            rebite(c, px, py)
    moldes(c)
    retalhos(c)
    return c


def moldes(c: Camada) -> None:
    """Os moldes de papel da luva presos no feltro com alfinetes, abaixo do polegar: a mão (com os cortes dos dedos),
    o polegar e as fourchettes, com o tracejado de corte, a sombra das pontas levantadas e um lápis pendurado."""
    def peca(pts, seed, tom=0.0):
        m = poly(pts)
        n = fbm(seed, 5)
        c.r(m, clip(0.5 + tom + 0.08 * (n - 0.5) + 0.04 * (hash2(X, Y, seed) - 0.5) - 0.06 * (Y - pts[0][1]) / 60), KRAFT)
        borda = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
        c.m(borda, "#2a1c10", 0.6)
        return m

    # A mão (o "trank"): retângulo com os quatro cortes dos dedos e a fenda do polegar.
    pts = [(286, 214), (346, 208), (352, 286), (290, 290)]
    m = peca(pts, 71)
    for k in range(3):
        xs = 302 + k * 13
        c.m(traco([(xs, 211 - k * 0.4), (xs + 1, 238)]), "#1a1008", 0.8)
    furo = elip(318, 262, 6, 9)                       # o furo do polegar recortado: aparece o feltro
    c.r(furo, clip(0.36 + 0.05 * (hash2(X, Y, 70) - 0.5) + 0 * X), FELTRO)
    c.m(furo & ~np.roll(furo, 1, 0), "#000000", 0.6)
    c.m(furo & ~np.roll(furo, -1, 1), "#000000", 0.4)
    c.m(elip(318, 262, 7, 10) & ~furo, "#2a1c10", 0.5)
    tr = m & (np.abs((X - 286) * 0.06 + 288 - Y) < 0.5) & ((X.astype(int) % 3) < 2)
    c.m(tr, "#2a1c10", 0.55)
    c.m(m & (np.abs(X - 290 - (Y - 214) * 0.05) < 0.5) & ((Y.astype(int) % 3) < 2), "#2a1c10", 0.55)
    # Ponta levantada (orelha) com sombra.
    c.m(poly([(346, 208), (352, 222), (338, 210)]), "#0a1a10", 0.45)
    c.r(poly([(346, 208), (340, 220), (338, 210)]), 0.82 + 0 * X, KRAFT)
    # O polegar (oval com a aba) e duas fourchettes (tiras com ponta arredondada).
    m2 = peca([(356, 238), (370, 232), (382, 240), (384, 262), (374, 276), (360, 272), (354, 256)], 72, -0.04)
    c.m(m2 & (np.abs(np.hypot(X - 369, Y - 254) - 10) < 0.5) & ((X.astype(int) + Y.astype(int)) % 3 < 2), "#2a1c10", 0.55)
    for k, (xa, ya) in enumerate(((364, 280), (376, 282))):
        peca([(xa, ya), (xa + 7, ya - 1), (xa + 8, ya + 8), (xa + 1, ya + 9)], 73 + k, -0.08)
    # Alfinetes de cabeça de vidro (vermelho, âmbar, verde) com a haste em diagonal e a sombra.
    for (x, y, cor) in ((296, 218, "#c0503a"), (340, 214, "#e0b040"), (344, 280, "#c0503a"), (370, 236, "#7a9a58"),
                        (292, 282, "#e0b040")):
        c.m(traco([(x + 1, y + 2), (x + 4, y + 5)]), "#000000", 0.4)
        c.m(traco([(x, y), (x + 3, y + 3)]), "#a0a0a8")
        c.m(elip(x, y, 1.4, 1.4), cor)
        c.p(x - 0.5, y - 0.5, "#fff4dc", 0.9)
    # Lápis de carpinteiro pendurado num barbante.
    c.m(traco([(276, 196), (277, 222)]), "#8a7c5e", 0.7)
    lap = poly([(275, 222), (279, 222), (279, 246), (277, 250), (275, 246)])
    c.r(lap, clip(0.55 - 0.3 * (X - 275) / 4 + 0 * Y), rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36"]))
    c.m(rect(275, 244, 280, 247), "#d2c4a0", 0.8)
    c.p(277, 249, "#1a1a1a")
    c.p(276, 196, "#c8983c")


def retalhos(c: Camada) -> None:
    """Mostruário de retalhos de couro (duas colunas de quatro) com as bordas picotadas, presos por um alfinete de
    latão no alto, abaixo do mínimo e à direita da palma."""
    cores = [CARAMELO, BORDO, rampa(["#0c0a08", "#18140e", "#241e16", "#322a1e", "#423828", "#544834"]),
             rampa(["#1a1c0e", "#2a2c16", "#3c3e20", "#50522c", "#646838", "#7a7e46"]),
             rampa(["#3a2a1c", "#54402c", "#70583e", "#8c7252", "#a88c68", "#c2a880", "#d8c29c"]),
             rampa(["#1c1a1e", "#2c2a30", "#3e3c44", "#52505a", "#686670", "#807e88"]),
             rampa(["#2a0e14", "#42161e", "#5c2028", "#782c34", "#943a42"]), CARAMELO]
    k = 0
    for j in range(4):
        for i in range(2):
            x0, y0 = 528 + i * 24, 196 + j * 23
            x1, y1 = x0 + 20, y0 + 18
            pic = ((X - x0) % 2 < 1) & ((Y == y1 - 1) | (X == x1 - 1))
            m = rect(x0, y0, x1, y1) & ~pic
            ang = 0.04 * ((i + j) % 2 * 2 - 1)
            n = ruido(80 + k, 2.5)
            grao = hash2(X, Y, 81 + k)
            camurca = k in (4, 5)
            v = 0.48 + 0.14 * (n - 0.5) + (0.03 if camurca else 0.06) * (grao - 0.5) + 0.14 * (Y < y0 + 3) \
                - 0.12 * (X > x1 - 3) + ang * (X - x0)
            c.m(rect(x0 - 1, y0 + 1, x1 - 1, y1 + 2), "#000000", 0.4)
            c.r(m, clip(v), cores[k], pont=0.8)
            if k % 3 == 0:                          # pesponto de amostra
                c.m(m & (Y == y1 - 4) & ((X % 2) == 0) & (X > x0 + 2) & (X < x1 - 2), "#e6bc52", 0.8)
            c.p(x0 + 10, y0 + 1, "#fff0b8")
            c.p(x0 + 10, y0 + 2, "#775018")
            k += 1


# ─────────────────────────────── A luva ───────────────────────────────
def luva() -> Camada:
    """A luva de couro caramelo (palma e dedos) com volume, grão, pátina, pregas, costuras e o pesponto dourado."""
    G = geometria()
    c = Camada()
    nx, ny, nz = G["n"]
    sil = G["sil"]
    Hh = G["H"]
    L = np.array([0.52, -0.6, 0.6])
    L = L / np.linalg.norm(L)
    lamb = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1)
    Hv = L + np.array([0, 0, 1.0])
    Hv /= np.linalg.norm(Hv)
    spec = np.clip(nx * Hv[0] + ny * Hv[1] + nz * Hv[2], 0, 1) ** 22
    rebote = np.clip(-nx * 0.6 + ny * 0.5, 0, 1) * 0.12                       # rebote quente da bancada, embaixo à esquerda
    ao = np.clip((ndimage.gaussian_filter(Hh, 3.0) - Hh) / 5, 0, 1)
    grao = hash2(X, Y, 91)
    seixo = ruido(92, 1.6)
    patina = fbm(93, 14)
    v = 0.1 + 0.66 * lamb + 0.26 * spec + rebote - 0.36 * ao
    v += 0.05 * (grao - 0.5) + 0.05 * (seixo - 0.5) + 0.08 * (patina - 0.5)
    v -= 0.14 * np.clip(1 - Hh / 5, 0, 1)
    gx_, gy_ = PALMA
    v -= 0.06 * np.exp(-(((X - gx_) / 26) ** 2 + ((Y - gy_) / 26) ** 2))                       # palma gasta
    quem = G["quem"]
    for i, n in enumerate(NOMES):
        e = G["eixos"][n]
        meu = quem == i + 1
        v += np.where(meu, 0.07 * np.clip((e["s"] - 0.86) / 0.14, 0, 1) * (0.5 + lamb), 0)       # polpa brunida
    c.r(sil, clip(v), CARAMELO, pont=0.65)

    # Pregas de flexão: o couro franze na junta. Sulco escuro que some para as bordas, a dobra clara logo abaixo e
    # rugas curtas em leque; dupla na IFP. Nada de faixa inteira (o dedo não pode virar gomos).
    quebra_d = ruido(96, 1.6)
    for i, n in enumerate(NOMES):
        e = G["eixos"][n]
        meu = (quem == i + 1) & (e["d"] < e["r"] - 1.0)
        Lf = e["L"]
        u = e["lat"] / e["r"]
        sc = e["s"] * Lf + 1.8 * u ** 2
        peso = np.clip(1 - np.abs(u) ** 2 * 1.3, 0, 1) * (0.6 + 0.4 * quebra_d)
        g = np.random.default_rng(97 + i)
        for j, p in enumerate(PREGAS[n]):
            p0 = p * Lf
            dupla = (j == 1) or n == "polegar"
            forca = 0.55 if j == 0 and n != "polegar" else 0.8
            for dd in ((0.0, 2.0) if dupla else (0.0,)):
                sul = meu & (np.abs(sc - p0 - dd) < 0.55)
                c.m(sul, "#1e0d05", 0.7 * forca * peso)
                c.m(meu & (np.abs(sc - p0 - dd + 1.1) < 0.5), "#d8a868", 0.32 * forca * peso)
            # Rugas em leque saindo da prega (curtas, tortas, do lado da sombra mais marcadas).
            for _ in range(4 if j else 2):
                lu = g.uniform(-0.7, 0.7)
                a0 = p0 + g.uniform(-3.5, -1.5)
                rug = meu & (np.abs(u - lu - (sc - a0) * 0.06 * np.sign(lu)) < 0.1) & (sc > a0 - 2.2) & (sc < a0)
                c.m(rug, "#2e1608", 0.45 * forca)
        # A prega digital palmar (onde o dedo nasce da palma): o sulco da junção.
        borda = (quem == i + 1) & ((np.roll(quem, 1, 0) == 0) | (np.roll(quem, -1, 0) == 0) |
                                   (np.roll(quem, 1, 1) == 0) | (np.roll(quem, -1, 1) == 0))
        c.m(borda, "#1a0b04", 0.3 if n == "polegar" else 0.5)
        c.m(np.roll(borda, 1, 0) & (quem == 0), "#c89458", 0.2)

    # Pregas da palma (distal, proximal e tenar), em traço partido.
    pregas_palma = [
        [(500, 192), (488, 190), (474, 190), (460, 186), (446, 182), (438, 178)],
        [(404, 202), (416, 204), (430, 206), (446, 210), (462, 214), (478, 220)],
        [(410, 196), (416, 212), (424, 228), (430, 244), (436, 260), (440, 270)],
    ]
    quebra = ruido(94, 3) > 0.32
    for pts in pregas_palma:
        sul = traco(pts) & (quem == 0) & quebra
        c.m(sul, "#2a1408", 0.6)
        c.m(np.roll(sul, 1, 0) & (quem == 0) & ~sul, "#d99a52", 0.28)
    for pts in ([(450, 232), (458, 246), (462, 262)], [(470, 200), (480, 214)]):
        c.m(traco(pts) & (quem == 0) & quebra, "#3a1a0a", 0.35)

    # Costura de cada dedo: pesponto dourado a 2 px da borda, com o furo escuro entre os pontos; e a ponta (quirk).
    for i, n in enumerate(NOMES):
        e = G["eixos"][n]
        meu = quem == i + 1
        anel = meu & (np.abs(e["d"] - (e["r"] - 2.2)) < 0.6) & (e["s"] > 0.06)
        ang = np.arcsin(np.clip(e["lat"] / np.maximum(e["d"], 0.5), -1, 1))
        p = e["s"] * e["L"] + np.where(e["alem"] > 0, np.abs(ang) * e["r"], 0)
        ponto = (np.floor(p / 1.6) % 2) == 0
        c.m(anel & ponto, "#e8bc64", 0.9)
        c.m(anel & ~ponto, "#2a1206", 0.35)
        c.m(meu & (np.abs(e["d"] - (e["r"] - 3.1)) < 0.5) & (e["s"] > 0.06), "#3a1a0a", 0.28)   # vinco da costura
        # A fourchette: a tira lateral do dedo, entre a costura e a borda, um tom mais fechada.
        c.escurecer(meu & (e["d"] > e["r"] - 1.7) & (e["s"] > 0.06), 0.18)
    # Costura do polegar (Bolton): o arco na palma, da prega do polegar descendo até o punho.
    t = np.hypot((X - 420) / 17, (Y - 246) / 23)
    bol = (np.abs(t - 1) < 0.055) & (quem == 0) & (X > 410) & (Y > 226)
    pp = (np.floor(np.arctan2(Y - 246, X - 420) * 21 / 1.6) % 2) == 0
    c.m(bol & pp, "#e8bc64", 0.85)
    c.m(bol & ~pp, "#2a1206", 0.35)
    c.m(np.roll(bol, 1, 1) & (quem == 0) & ~bol, "#2e1608", 0.3)
    # Costura do punho (palma com a manopla), com a dobra.
    pun = sil & (np.abs(Y - 273) < 0.6)
    c.m(pun & ((X % 2) == 0), "#f0c870", 0.9)
    c.m(sil & (Y >= 275), "#1a0b04", 0.4)

    # Riscos e esfolados do uso (claros finos) e manchas de óleo (escuras).
    g = np.random.default_rng(95)
    for _ in range(26):
        x, y = g.uniform(400, 520), g.uniform(80, 268)
        if not sil[int(y), int(x)]:
            continue
        a = g.uniform(0, math.pi)
        l = g.uniform(1.5, 4)
        c.m(traco([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l)]) & sil, "#e8b878", 0.3)
    for _ in range(5):
        x, y = g.uniform(420, 490), g.uniform(180, 260)
        c.escurecer(elip(x, y, g.uniform(3, 6), g.uniform(2, 4)) & sil & (quem == 0), 0.12)
    c.contornar("#120703")
    return c


def punho() -> Camada:
    """Manopla de couro bordô: tronco de cone com a luz cilíndrica, a tira do pulso com fivela de latão e o passador,
    o bordado geométrico em ouro (filetes, ziguezague e pontos), vincos de funil e a borda de baixo com o vivo claro."""
    c = Camada()
    yt, yb = 268, 310
    xc = 452
    larg = np.maximum(34 + (Y - yt) / (yb - yt) * 13, 1)
    m = (Y >= yt) & (Y < yb) & (np.abs(X + 0.5 - xc) <= larg)
    u = (X + 0.5 - xc) / larg                         # -1..1 ao longo da largura
    cil = np.sqrt(np.clip(1 - u ** 2, 0, 1))
    lamb = np.clip(0.5 * u + 0.6 * cil + 0.05, 0, 1)
    grao = hash2(X, Y, 101)
    v = 0.1 + 0.66 * lamb + 0.05 * (grao - 0.5) + 0.07 * (fbm(102, 6) - 0.5) - 0.14 * (Y > yb - 3)
    c.r(m, clip(v), BORDO, pont=0.65)
    # Vincos do couro (a manopla abre como funil): sombra de um lado, luz do outro.
    for xx in (-30, -17, -3, 12, 26, 38):
        dob = m & (np.abs(X - xc - xx * (1 + (Y - yt) / 120)) < 0.6) & (Y > yt + 18)
        c.m(dob, "#140404", 0.4)
        c.m(np.roll(dob, 1, 1) & m, "#b45238", 0.22)
    # Tira do pulso (couro mais escuro, pesponto) com fivela e passador de latão.
    ts, te = 277, 284
    tira = m & (Y >= ts) & (Y < te)
    c.r(tira, clip(0.12 + 0.5 * lamb + 0.18 * (Y == ts) - 0.2 * (Y == te - 1)), BORDO)
    c.m(tira & ((Y == ts + 1) | (Y == te - 2)) & ((X % 2) == 0), "#e6bc52", 0.75)
    c.m(m & (Y == te), "#000000", 0.4)
    fx = xc + 12
    fv = rect(fx, ts - 2, fx + 10, te + 2) & ~rect(fx + 2, ts, fx + 8, te)
    c.r(fv, clip(0.42 + 0.35 * (Y < ts) + 0.2 * (X < fx + 2) - 0.2 * (Y > te)), LATAO)
    c.r(rect(fx + 4, ts, fx + 6, te), clip(0.75 - 0.2 * (Y > ts + 3) + 0 * X), LATAO)
    c.r(rect(fx + 13, ts - 1, fx + 16, te + 1), clip(0.5 + 0.3 * (X == fx + 13)), LATAO)          # passador
    c.m(rect(fx + 10, ts + 2, fx + 22, te - 2), "#2a0808", 0.75)                                  # ponta da tira
    for k in range(2):
        c.m(elip(fx + 19 + 3 * k, (ts + te) / 2 - 0.5, 0.7, 0.7), "#050101", 0.9)
    # Bordado: filetes, ziguezague e pontos (só geometria).
    for yy in (289, 304):
        c.m(m & (np.abs(Y - yy) < 0.5), "#e6bc52", 0.9)
        c.m(m & (np.abs(Y - yy - 1) < 0.5), "#2a0808", 0.5)
    zig = m & (np.abs(Y - (296.5 + 4.2 * (np.abs(((X - xc) / 4.5) % 2 - 1) - 0.5) * 1.6)) < 0.6)
    c.m(zig, "#f0cc6a", 0.9)
    c.m(m & ((X - xc) % 9 == 0) & (Y == 292), "#fff0b8")
    c.m(m & ((X - xc + 4) % 9 == 0) & (Y == 301), "#fff0b8")
    c.escurecer(m * np.clip(1 - lamb * 1.6, 0, 1) * ((Y > 288) & (Y < 306)), 0.35)            # o bordado na sombra
    # Borda de baixo: vivo claro.
    bd = m & (Y == yb - 1)
    c.m(bd, "#d2c4a0", 0.7)
    c.m(m & (Y == yb - 2), "#3c0e0c", 0.6)
    c.contornar("#0e0302")
    return c


def suporte() -> Camada:
    """Pedestal: colarinho de latão sob a manopla, haste de nogueira torneada com anel de latão e o pé em degraus."""
    c = Camada()
    xc = 452
    for (y0, y1, hw, cores, base) in ((310, 314, 20, LATAO, 0.5), (314, 322, 6, NOGUEIRA, 0.55),
                                       (317, 319, 8, LATAO, 0.55)):
        m = rect(xc - hw, y0, xc + hw, y1)
        u = (X + 0.5 - xc) / hw
        c.r(m, clip(base + 0.35 * u + 0.3 * np.sqrt(np.clip(1 - u ** 2, 0, 1)) - 0.25 * (Y == y1 - 1)
                    + 0.2 * (Y == y0)), cores)
    # Pé torneado em degraus elípticos: cada degrau com tampo claro e flanco com a luz cilíndrica.
    for (cy, rx, ry, alt, cores, base) in ((330, 30, 5, 3, NOGUEIRA, 0.45), (326, 24, 4, 3, NOGUEIRA, 0.5),
                                            (322.5, 14, 2.6, 2, LATAO, 0.5)):
        u = (X + 0.5 - xc) / rx
        flanco = (np.abs(u) <= 1) & (Y >= cy - np.sqrt(np.clip(1 - u ** 2, 0, 1)) * ry) & \
            (Y <= cy + alt + np.sqrt(np.clip(1 - u ** 2, 0, 1)) * ry)
        c.r(flanco, clip(base - 0.1 + 0.4 * u * 0.7 + 0.25 * np.sqrt(np.clip(1 - u ** 2, 0, 1))
                         + 0.04 * (ruido(111, 6, 1) - 0.5)), cores)
        tampo = elip(xc, cy, rx, ry)
        c.r(tampo, clip(base + 0.18 + 0.2 * u + 0.12 * (Y < cy)), cores)
        c.m(tampo & ~elip(xc, cy + 0.6, rx - 1, ry - 0.8) & (Y < cy), "#fff0b8" if cores is LATAO else "#b48652", 0.45)
    c.contornar("#050302", 0.8)
    return c


# ─────────────────────────────── Bancada e o que está nela ───────────────────────────────
def bancada() -> Camada:
    c = Camada()
    veio = ruido(121, 22, 1.4)
    tampo = rect(0, MESA_Y, W, MESA_F)
    tab = np.floor((Y - MESA_Y) / 11.5)
    tt = 0.42 + 0.14 * (veio - 0.5) + 0.06 * (hash2(tab, 0, 122) - 0.5) + 0.1 * (Y - MESA_Y) / 34
    c.r(tampo, clip(tt), NOGUEIRA)
    c.m(tampo & (((Y - MESA_Y) % 11.5) < 0.7), "#0e0805", 0.7)
    c.m(rect(0, MESA_Y, W, MESA_Y + 2), "#000000", 0.55)
    # Cortes de faca, marcas de compasso e manchas de cola.
    g = np.random.default_rng(123)
    for _ in range(70):
        x, y = g.uniform(0, W), g.uniform(MESA_Y + 3, MESA_F - 2)
        a = g.normal(0, 0.25)
        l = g.uniform(2, 9)
        c.m(traco([(x, y), (x + math.cos(a) * l, y + math.sin(a) * l * 0.4)]), "#1a0f09", 0.45)
        c.m(traco([(x, y + 1), (x + math.cos(a) * l, y + 1 + math.sin(a) * l * 0.4)]), "#8c5a33", 0.2)
    for _ in range(6):
        x, y = g.uniform(260, 620), g.uniform(MESA_Y + 6, MESA_F - 6)
        c.escurecer(elip(x, y, g.uniform(4, 9), g.uniform(1.5, 3)), 0.2)
    # Beira arredondada e a frente (avental) com a gaveta.
    c.r(rect(0, MESA_F, W, MESA_F + 3), clip(0.75 - 0.18 * (Y - MESA_F) + 0.08 * (veio - 0.5)), NOGUEIRA)
    av = rect(0, MESA_F + 3, W, H)
    c.r(av, clip(0.22 + 0.08 * (ruido(124, 18, 1) - 0.5) - 0.06 * (Y - MESA_F) / 26), NOGUEIRA)
    c.m(rect(0, MESA_F + 3, W, MESA_F + 5), "#000000", 0.5)
    gav = rect(300, MESA_F + 8, 520, H + 4)
    c.m(gav & ~rect(301, MESA_F + 9, 519, H + 4), "#050302", 0.8)
    c.r(rect(301, MESA_F + 9, 519, H), clip(0.3 + 0.08 * (ruido(125, 16, 1) - 0.5) + 0.12 * (Y == MESA_F + 9)), NOGUEIRA)
    pux = elip(410, MESA_F + 17, 6, 3) & (Y >= MESA_F + 16)
    c.r(pux, clip(0.35 + 0.45 * (Y < MESA_F + 18)), LATAO)
    return c


def objetos() -> Camada:
    """Na bancada: couros dobrados, tesoura, alargadores de luva, fita métrica, almofada de alfinetes, dedal,
    o carretel de linha de ouro e os retalhos cortados."""
    c = Camada()
    # Pilha de couros dobrados (lado calmo), com o couro de cima com a borda natural.
    for k, (y0, cc, dx) in enumerate(((326, BORDO, 0), (319, CARAMELO, 4), (312, COURO, -2), (306, CARAMELO, 6))):
        m = poly([(30 + dx, y0), (150 + dx, y0 - 1), (154 + dx, y0 + 6), (28 + dx, y0 + 7)])
        c.r(m, clip(0.38 + 0.3 * (Y < y0 + 1.5) - 0.2 * (Y > y0 + 5) + 0.06 * (ruido(130 + k, 3, 1) - 0.5)), cc)
        c.m(m & (X > 150 + dx), "#000000", 0.3)
    c.m(traco([(34, 305), (60, 303), (90, 304), (120, 302), (152, 304)]), "#e0aa62", 0.35)
    # Barbante amarrando a pilha.
    c.m(traco([(96, 304), (97, 333)], 1), "#b0a07a", 0.9)
    c.m(traco([(110, 304), (111, 333)], 1), "#b0a07a", 0.9)
    # Tesoura de luveiro (lâminas de ferro, eixo de latão, argolas).
    tubo(c, [(186, 326), (236, 318)], 1.4, FERRO, r1=0.8)
    tubo(c, [(186, 322), (236, 320)], 1.2, FERRO, r1=0.6)
    c.p(210, 321, "#e6c066")
    for (ax, ay) in ((178, 328), (176, 320)):
        c.m(elip(ax, ay, 5, 3) & ~elip(ax, ay, 3, 1.6), "#383842")
        c.m(elip(ax, ay - 1, 5, 3) & ~elip(ax, ay, 4, 2.2) & (Y < ay), "#60606c", 0.8)
    # Alargadores de luva: duas varas de madeira dobradas, cruzadas num eixo, com as pontas finas.
    for (a, b) in (((252, 316), (330, 330)), ((252, 328), (330, 316))):
        tubo(c, [a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 1.2), b], 1.8, CARVALHO, r1=0.8)
    c.p(291, 322, "#e6c066")
    c.p(292, 323, "#775018")
    # Uma luva pronta deitada na bancada, de dorso para cima, vista do alto em leve perspectiva: dedos separados com
    # contorno, os três pespontos do dorso em ouro, o punho aberto com o forro e a sombra de contato.
    for (ox, oy, cc, inv, sd) in ((356, 321, COURO, 1, 134), (392, 327, CARAMELO, -1, 135)):
        def P(u, v):
            return (ox + u * inv, oy + v * 0.55)
        t = Camada()
        palma_d = poly([P(-12, -9), P(6, -11), P(10, -6), P(10, 7), P(4, 11), P(-12, 10)])
        t.r(palma_d, clip(0.5 + 0.25 * (Y < oy - 2) - 0.2 * (Y > oy + 3) + 0.05 * (hash2(X, Y, sd) - 0.5)), cc)
        for k, (dv, comp) in enumerate(((-7.5, 15), (-2.5, 17), (2.5, 16), (7, 12))):
            f = Camada()
            tubo(f, [P(8, dv), P(8 + comp, dv + (k - 1.5) * 1.8)], 2.1, cc, r1=1.8, luz=(0.0, -1.0))
            f.contornar("#0a0402", 0.9)
            t._mix(f.c[:, :, 3], f.c[:, :, :3])
        f = Camada()
        tubo(f, [P(-4, -10), P(4, -17), P(10, -20)], 2.4, cc, r1=2.0, luz=(0.0, -1.0))          # o polegar
        f.contornar("#0a0402", 0.9)
        t._mix(f.c[:, :, 3], f.c[:, :, :3])
        t.r(palma_d, clip(0.5 + 0.25 * (Y < oy - 2) - 0.2 * (Y > oy + 3) + 0.05 * (hash2(X, Y, sd) - 0.5)), cc)
        for k in (-4, 0, 4):
            t.m(traco([P(-6, k), P(7, k * 1.4)]) & palma_d & ((X.astype(int) % 2) == 0), "#e6bc52", 0.8)
        aba = poly([P(-12, -9), P(-17, -10), P(-17, 11), P(-12, 10)])
        t.r(aba, clip(0.3 + 0.2 * (Y < oy) + 0 * X), cc)
        t.m(poly([P(-17, -7), P(-15, -7), P(-15, 8), P(-17, 8)]), "#d2c4a0", 0.6)
        t.contornar("#0a0402", 0.85)
        c._mix(t.c[:, :, 3], t.c[:, :, :3])
    # Almofada de alfinetes (veludo vermelho em gomos, cinta de latão e base de madeira) com alfinetes espetados.
    ax, ay = 512, 316
    c.r(elip(ax, ay + 7, 13, 4), clip(0.4 + 0.2 * (Y < ay + 6) + 0 * X), NOGUEIRA)
    cup = elip(ax, ay, 12, 8) & (Y < ay + 6)
    gomo = np.abs(np.sin(np.arctan2(Y - ay - 4, X - ax) * 4)) < 0.18
    c.r(cup, clip(0.5 - 0.3 * (X - ax + 12) / 24 * -1 * 0 + 0.3 * np.clip((ay - Y) / 8, -1, 1) - 0.2 * (X < ax - 6)
                  + 0.18 * (X > ax + 2) * (Y < ay - 2) - 0.18 * gomo), VELUDO)
    c.r(rect(ax - 12, ay + 4, ax + 12, ay + 7), clip(0.45 + 0.35 * (Y == ay + 4) + 0.2 * (X > ax)), LATAO)
    g = np.random.default_rng(131)
    for _ in range(9):
        a = g.uniform(-2.6, -0.5)
        x0, y0 = ax + math.cos(a) * g.uniform(2, 9), ay + math.sin(a) * g.uniform(1, 6) + 1
        x1, y1 = x0 + math.cos(a) * 4, y0 + math.sin(a) * 4
        c.m(traco([(x0, y0), (x1, y1)]), "#b8b8c0")
        c.m(elip(x1, y1, 1.1, 1.1), ["#e0b040", "#f4f0e4", "#3a5e80", "#c0503a"][int(g.integers(4))])
        c.p(x1 - 0.4, y1 - 0.4, "#ffffff", 0.7)
    # Dedal de latão com os furinhos.
    dx_, dy_ = 488, 326
    ded = poly([(dx_ - 3, dy_), (dx_ + 3, dy_), (dx_ + 2.5, dy_ - 6), (dx_ - 2.5, dy_ - 6)]) | elip(dx_, dy_ - 6, 2.5, 1.2)
    c.r(ded, clip(0.6 - 0.3 * (X - dx_ + 3) / 6 + 0.15 * (Y > dy_ - 2)), LATAO)
    c.m(ded & ((X + Y) % 2 == 0) & (Y < dy_ - 2), "#4e320e", 0.5)
    # Carretel de linha de ouro e o fio solto até a luva.
    sx, sy = 606, 318
    c.r(rect(sx - 5, sy - 12, sx + 5, sy), clip(0.4 + 0.5 * np.sqrt(np.clip(1 - ((X + 0.5 - sx) / 5) ** 2, 0, 1)) +
                                                0.08 * ((Y % 2) == 0)), OURO)
    for yy in (sy - 13, sy):
        c.r(elip(sx, yy, 7, 2), clip(0.5 + 0.3 * (Y < yy)), CARVALHO)
    c.m(traco([(sx - 4, sy - 6), (588, 330), (560, 332), (540, 329)]), "#e6bc52", 0.7)
    # Retalhos e aparas de couro espalhados (curvas de corte).
    for (x, y, cc) in ((350, 312, CARAMELO), (366, 306, BORDO), (540, 330, CARAMELO), (164, 330, CARAMELO)):
        m = elip(x, y, 7, 1.8) & ~elip(x + 2, y - 1, 6, 1.6)
        c.r(m, clip(0.55 + 0.2 * (Y < y)), cc)
    c.contornar("#0a0604", 0.6)
    return c


def lamparina() -> tuple[Camada, Camada]:
    """Lamparina de latão: pé redondo, haste com anel, reservatório de vidro com o óleo âmbar, o queimador com a
    galeria vazada e a chave do pavio, a manga de vidro bojuda (reflexo, fuligem no alto) e a chama."""
    c, e = Camada(), Camada()
    fx, fy = LAMPARINA
    # Pé e haste.
    c.r(elip(fx, 322, 11, 3), clip(0.45 + 0.3 * (Y < 321) + 0.2 * (X < fx - 4) - 0.2 * (X > fx + 6)), LATAO)
    c.r(elip(fx, 320.5, 8, 2), clip(0.7 - 0.25 * (X > fx + 3) + 0 * Y), LATAO)
    c.r(rect(fx - 2, 310, fx + 2, 320), clip(0.45 + 0.4 * (X < fx) - 0.1 * (X > fx) + 0 * Y), LATAO)
    c.r(elip(fx, 312, 4, 1.4), clip(0.65 + 0.2 * (Y < 312)), LATAO)
    # Reservatório de vidro com o óleo (nível com menisco claro).
    res = elip(fx, 303, 10, 7.5)
    oleo = res & (Y > 301)
    c.r(res & ~oleo, clip(0.3 + 0.3 * (X < fx - 4) + 0 * Y), VIDRO, a=0.5)
    c.r(oleo, clip(0.45 + 0.35 * np.clip((fx + 6 - X) / 14, 0, 1) - 0.2 * (Y > 307)),
        rampa(["#3a1c04", "#5c2e06", "#84460c", "#a86214", "#c8821e", "#e4a432"]))
    c.m(res & (Y == 301), "#f0d088", 0.7)
    c.m(elip(fx - 5, 300, 1.2, 2.4), "#fff6e0", 0.8)
    c.m(res & ~elip(fx, 303, 9, 6.5), "#3a2a10", 0.6)
    # Colarinho e queimador com a galeria vazada e a chave do pavio.
    c.r(rect(fx - 6, 294, fx + 6, 297), clip(0.5 + 0.35 * (Y == 294) - 0.2 * (X > fx + 3)), LATAO)
    gal = rect(fx - 7, 289, fx + 7, 294)
    c.r(gal, clip(0.45 + 0.3 * (X < fx - 2) - 0.15 * (X > fx + 4) + 0.2 * (Y == 289)), LATAO)
    c.m(gal & (Y > 290) & (Y < 293) & ((X % 2) == 0), "#2a1a06", 0.8)
    c.r(rect(fx + 7, 291, fx + 11, 293), 0.5 + 0 * X, LATAO)
    c.r(elip(fx + 12, 292, 1.8, 2.2), clip(0.6 + 0.3 * (Y < 292)), LATAO)
    # Manga de vidro: bojo em volta da chama, gargalo estreito; reflexos e fuligem.
    perf = 3.2 + 3.4 * np.exp(-((Y - 280) / 6.5) ** 2)
    manga = (np.abs(X + 0.5 - fx) <= perf) & (Y >= 252) & (Y < 289)
    c.r(manga, clip(0.4 + 0.3 * (X < fx - 2) + 0 * Y), VIDRO, a=0.3)
    borda = manga & ~(np.roll(manga, 1, 1) & np.roll(manga, -1, 1))
    c.m(borda, "#c4d4cc", 0.45)
    c.m(manga & (np.abs(X + 0.5 - (fx - perf + 1.5)) < 0.6) & (Y > 274) & (Y < 286), "#f4fffa", 0.75)
    c.m(manga & (X == fx + 2) & (Y > 255) & (Y < 268), "#e8f4f0", 0.35)
    c.m(manga & (Y < 258), "#1a1410", 0.5)
    c.m(rect(fx - 4, 252, fx + 4, 253), "#c8983c", 0.8)
    e.m(elip(fx, fy + 3, 2.4, 6.5), "#ff9a40", 0.9)
    e.m(elip(fx, fy + 4.5, 1.3, 4.2), "#fff0c0")
    e.m(elip(fx, fy + 9.5, 1.6, 1), "#6aa0ff", 0.5)
    return c, e


def primeiro_plano() -> Camada:
    """Rolo de couro e a quina da bancada no canto de baixo à direita (bem desfocados)."""
    c = Camada()
    m = elip(620, 352, 40, 14)
    c.r(m, clip(0.4 + 0.2 * (Y < 344)), CARAMELO)
    c.m(elip(586, 350, 8, 12), "#000000", 0.6)
    m2 = elip(10, 356, 30, 10)
    c.r(m2, 0.3 + 0 * X, BORDO)
    return c


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def feixe(trans: np.ndarray, vx: float, vy: float) -> np.ndarray:
    """Feixe volumétrico: o vidro da janela arrastado na direção do raio (com as listras do chumbo)."""
    x0, y0, x1, y1 = JAN
    so = np.zeros((H, W), np.float32)
    so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
    so *= np.clip((Y - 90) / 40, 0, 1)                       # a parte de cima do vitral não chega aos rótulos
    acc = np.zeros((H, W), np.float32)
    passos = 44
    for k in range(1, passos + 1):
        q = k / passos
        sx, sy = int(round(vx * q)), int(round(vy * q))
        acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 4) * (1 - q) ** 1.2 / passos * 6.0
    return desfocar_f(ampliar(acc[:, :, None]), 9)[:, :, 0]


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#cfc6ba", k_amb=0.52, sol="#fff0d6", k_sol=1.0, k_lamp=0.45, k_vela=0.35, k_feixe=0.7,
                      fill=0.34, quente="#fff2dc", fria="#203452", vx=-150, vy=110, r_lamp=170),
        "tarde": dict(amb="#a07a70", k_amb=0.5, sol="#ffa25a", k_sol=1.05, k_lamp=0.85, k_vela=0.75, k_feixe=0.9,
                      fill=0.3, quente="#ffcf90", fria="#2a1a3a", vx=-190, vy=80, r_lamp=190),
        "noite": dict(amb="#3e5080", k_amb=0.5, sol="#88a8f0", k_sol=0.75, k_lamp=1.25, k_vela=1.05, k_feixe=0.3,
                      fill=0.08, quente="#ffd8a0", fria="#0a1630", vx=-140, vy=120, r_lamp=250),
    }[P]
    c_par = parede()
    c_jan, e_jan, trans = janela()
    c_est = estante()
    c_ara, e_ara = arandela()
    c_pai = painel()
    c_luva, c_pun, c_sup = luva(), punho(), suporte()
    c_ban, c_obj = bancada(), objetos()
    c_lam, e_lam = lamparina()
    c_frente = primeiro_plano()

    img = np.zeros((H * ESC, W * ESC, 3), np.float32)
    img = sobre(img, desfocar_rgba(ampliar(c_par.c), 1.0))
    img = sobre(img, desfocar_rgba(ampliar(c_jan.c), 0.9))
    img = sobre(img, desfocar_rgba(ampliar(c_est.c), 1.1))
    for cam, r, (dx, dy, rb, k) in ((c_ara, 0.7, (-2, 3, 4, 0.5)), (c_pai, 0.5, (-4, 4, 8, 0.6))):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = img * (1 - k * sombra_projetada(a[:, :, 3], dx, dy, rb))[:, :, None]
        img = sobre(img, a)
    # A luva e o pedestal jogam sombra no feltro (luz do alto à direita).
    luva_a = desfocar_rgba(ampliar(c_luva.c), 0.25)
    pun_a = desfocar_rgba(ampliar(c_pun.c), 0.3)
    sup_a = desfocar_rgba(ampliar(c_sup.c), 0.3)
    alfa_l = np.maximum(np.maximum(luva_a[:, :, 3], pun_a[:, :, 3]), sup_a[:, :, 3])
    img = img * (1 - 0.62 * sombra_projetada(alfa_l, -9, 7, 9))[:, :, None]
    img = img * (1 - 0.3 * sombra_projetada(alfa_l, -16, 12, 20))[:, :, None]
    img = sobre(img, desfocar_rgba(ampliar(c_ban.c), 0.5))
    # Sombras de contato na bancada.
    ao = Camada()
    for (cx, cy, rx, ry, a) in ((452, 334, 34, 3.5, 0.75), (566, 321, 14, 2.5, 0.6), (512, 324, 15, 3, 0.6),
                                (92, 334, 66, 3, 0.6), (606, 319, 8, 2, 0.6), (374, 327, 30, 3, 0.55),
                                (488, 327, 4, 1.4, 0.5), (500, 301, 120, 4, 0.5)):
        ao.m(elip(cx, cy, rx, ry), "#000000", a)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 5)[:, :, 3:4])
    img = sobre(img, desfocar_rgba(ampliar(c_obj.c), 0.35))
    img = sobre(img, sup_a)
    img = sobre(img, pun_a)
    img = sobre(img, luva_a)
    img = sobre(img, desfocar_rgba(ampliar(c_lam.c), 0.3))

    # ── Luz: ambiente (multiplica) + janela, chave na luva, lamparina e vela (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    x0, y0, x1, y1 = JAN
    cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
    luz += (luz_pontual(cxw, cyw, 90, 1.6) * 0.75)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(480, 190, 150, 1.0) * 0.55)[:, :, None] * sol * cfg["k_sol"]            # chave na luva
    luz += (luz_pontual(420, 230, 320, 0.7) * cfg["fill"])[:, :, None] * sol
    esq = np.clip((0.42 - XA / W) / 0.42, 0, 1)
    luz *= (1 - (0.3 if P == "noite" else 0.45) * esq)[:, :, None]                                                         # o lado do título
    kl = cfg["k_lamp"]
    lx, ly = LAMPARINA
    luz += (luz_de_chama(lx, ly + 10, cfg["r_lamp"], 0.85, 7) * 1.0)[:, :, None] * hexa("#ff9440") * kl
    luz += (luz_pontual(470, 200, 130, 1.2) * 0.45 * max(0.0, kl - 0.6))[:, :, None] * hexa("#ffb060")   # a lamparina na luva
    luz += (luz_pontual(lx, ly + 6, 22, 1.4) * 0.8)[:, :, None] * hexa("#ffd890") * kl
    kv = cfg["k_vela"]
    ax_, ay_ = ARANDELA
    luz += (luz_de_chama(ax_, ay_ + 6, 70, 1.0, 9) * 0.85)[:, :, None] * hexa("#ff9440") * kv
    luz += (luz_pontual(ax_, ay_, 12, 1.2) * 0.7)[:, :, None] * hexa("#ffd890") * kv
    img = img * luz

    # ── Emissivos: vidro da janela, chamas, com halo.
    jan_e = desfocar_rgba(ampliar(e_jan.c), 0.9)
    img = sobre(img, jan_e * np.array([1, 1, 1, 0.95], np.float32))
    halo = jan_e[:, :, :3] * jan_e[:, :, 3:4]
    img += desfocar(np.clip(halo, 0, 1), 14) * 0.22 * cfg["k_sol"]
    for em_c, kk in ((e_lam, kl), (e_ara, kv)):
        em = desfocar_rgba(ampliar(em_c.c), 0.3)
        ganho = 0.75 + 0.35 * kk
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 18) * 0.6) * ganho * (0.4 + 0.6 * kk)

    # ── Feixe volumétrico da janela com poeira.
    fe = feixe(trans, cfg["vx"], cfg["vy"]) * (1 - 0.8 * jan_e[:, :, 3])
    img += fe[:, :, None] * sol * cfg["k_feixe"]
    g = np.random.default_rng(141)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = np.clip(fe * 1.6, 0, 1)
    for _ in range(9000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.05 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    img += poeira * sol * 0.4 * (0.4 if P == "noite" else 1)

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 8)
    img = sobre(img, fr * np.array([0.1, 0.1, 0.11, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 3)
    img += desfocar_f(claro, 10) * 0.3 + desfocar_f(claro, 36) * 0.26
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.07 + 0.5, 0, 1.3)
    xn, yn = XS / (W * ESC), YS / (H * ESC)
    calma = np.clip((0.42 - xn) / 0.14, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 16)
    img = media + (img - media) * (1 - 0.35 * calma)
    img *= 1 - 0.18 * calma
    v = (xn - 0.6) ** 2 * 1.0 + (yn - 0.5) ** 2 * 1.4
    img *= (1 - np.clip(v - 0.08, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def mascaras() -> None:
    """Uma máscara em escala de cinza 1920 x 1080 por dedo e para a palma (borda suave), para o motor acender."""
    G = geometria()
    quem = G["quem"]
    # A base do polegar que entra na palma (a eminência tenar) fica com a palma nas máscaras.
    pol = G["eixos"]["polegar"]
    quem = np.where((quem == 1) & G["palma"] & (pol["s"] < 0.3), 0, quem)
    for i, nome in enumerate(("palma",) + NOMES):
        m = (quem == i).astype(np.float32)
        # Engorda 1 px para cobrir o contorno da arte, sem invadir a região vizinha.
        borda = ndimage.binary_dilation(m > 0) & (quem < 0)
        m = np.maximum(m, borda.astype(np.float32))
        big = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W * ESC, H * ESC), Image.BILINEAR),
                         np.float32)
        big = ndimage.gaussian_filter(big, 1.6)
        Image.fromarray(np.clip(big, 0, 255).astype(np.uint8), "L").save(PASTA / f"mao-mascara-{nome}.png",
                                                                         optimize=True)
        print("mao-mascara-" + nome, (PASTA / f"mao-mascara-{nome}.png").stat().st_size // 1024, "KB")


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    args = sys.argv[1:]
    if "mascaras" in args or not args:
        mascaras()
    for p in [a for a in args if a in PERIODOS] or ([] if args == ["mascaras"] else list(PERIODOS)):
        PERIODO = p
        img = montar()
        nome = f"mao-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=85, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
