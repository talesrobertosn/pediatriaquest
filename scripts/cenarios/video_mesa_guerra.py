#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: a MESA DE GUERRA (10/12/2026; BRAINSTORM.md do vídeo 05, seção 7).

Uma sala de pedra vista do alto, em três quartos: a parede do fundo com a janela em arco ogival (a luz de cada hora
entra por ela e cai na mesa), o estandarte verde da marca, os archotes de parede e a estante de mapas enrolados; em
cima da mesa de carvalho (tábuas uma a uma, veio, nós, riscos, anel de copo, pingos de cera), um PERGAMINHO GRANDE
aberto, com as pontas enroladas e preso por quatro pesos de latão, VAZIO, para o motor desenhar em cima; em volta,
o candelabro de três velas, a vela de prato, o compasso de latão aberto, a régua com ponteiras de latão, o tinteiro
com a pena, a lupa, a almofada de alfinetes com as bandeirinhas, as peças de madeira (torrinhas pintadas), um mapa
enrolado com fita e o lacre com o sinete. Arte original feita por código (numpy + PIL), com as ferramentas de pintura
de video_fortaleza.py (Camada, cantaria, rampas com pontilhado ordenado): pintada em 640 x 360 e montada em 3x
(1920 x 1080) com a luz calculada por pixel (luz ambiente da hora, o feixe da janela com poeira, as poças das velas
e dos archotes com queda em degraus, sombras projetadas dos objetos, profundidade de campo, bloom, curva de tom,
correção de cor, vinheta e grão). Os 45% da esquerda ficam calmos; as luzes fortes ficam do centro para a direita.

A PLANTA. O mesmo script pinta, em tinta sépia de pixel art sobre fundo transparente, a planta da fortaleza com a
forma do cotovelo esquerdo visto de frente (o lado de fora, lateral, à direita, como na arte da fortaleza): a torre
de menagem é o úmero distal (a muralha que desce do norte é a diáfise; os dois baluartes pequenos dos lados, os
epicôndilos), o baluarte em bico fica onde está o coronoide, a torre redonda com a cinta onde está a cabeça do rádio
no ligamento anular, as correntes onde estão os colaterais, a muralha de trás (tracejada, porque fica atrás) no
olécrano, a cerca pontilhada em volta da articulação é a cápsula, e a ponte desce entre a ulna e o rádio (a membrana
interóssea, com as fibras oblíquas) até o forte do punho (a radioulnar distal). Moldura dupla, rosa dos ventos e
escala. O motor (tela.Tela.mesa_guerra) põe a planta no pergaminho em perspectiva, desenha a tinta aos poucos, acende o
lugar falado (as mesmas chaves da fortaleza) e escreve os nomes anatômicos ao lado, se a cena pedir.

Saída:
  public/pixel/videos/mesa-guerra-{manha,tarde,noite}[-960].webp       o cenário (1920 x 1080 e 960 x 540)
  public/pixel/videos/planta-cotovelo.png                               a planta (900 x 672, RGBA, tinta)
  public/pixel/videos/planta-cotovelo-mascara-<lugar>.png               uma máscara por lugar (900 x 672, cinza)
Os cantos do pergaminho na tela (tela.MESA_PERGAMINHO) e os pontos de cada lugar na planta (tela.PLANTAS) são os de
PERG e PONTOS abaixo; se mudar aqui, mude lá.

Uso: python scripts/cenarios/video_mesa_guerra.py [manha] [tarde] [noite] [planta]   (sem nada: tudo; "planta" gera
as plantas do cotovelo e do ombro: planta-ombro.png, do vídeo 06, com os lugares do circo, tela.CIRCO_POSTOS)
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import video_fortaleza as vf  # noqa: E402
from video_fortaleza import (BAYER, CARVALHO, ESC, FERRO, FERRO_C, GRAMA, H, LATAO, MADEIRA, MURO, OURO, VERDE,  # noqa: E402
                             W, X, Y, Camada, alvenaria, ampliar, desfocar, desfocar_f, desfocar_rgba, elip, fbm,
                             hash2, hexa, luz_de_chama, poly, rampa, rect, ruido, sobre, traco, tubo)

PASTA = vf.PASTA
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "tarde"

PAPEL = rampa(["#3a2814", "#5a4024", "#7a5a36", "#9a784c", "#b89a68", "#cfb684", "#e2cea0", "#f0e2bc", "#faf0d4"])
CERA = rampa(["#4a3e2e", "#7a6a52", "#a89678", "#cec0a0", "#e8dec4", "#f8f2e2"])
VELUDO = rampa(["#1a0406", "#2e080c", "#460e12", "#601618", "#7c2020", "#982e2a", "#b44234"])
LACRE = rampa(["#2a0604", "#4a0c08", "#6e140e", "#921e14", "#b42c1c", "#d0462c"])
VIDRO = rampa(["#0a1014", "#16222a", "#24363e", "#3a5058", "#587078", "#86a0a6", "#c4d6d8"])
PENA = rampa(["#3a3630", "#5e5850", "#868076", "#aaa498", "#cec8bc", "#ece8de"])
NOGUEIRA = rampa(["#120a06", "#1e120a", "#2c1a0e", "#3c2414", "#4e301a", "#623e22", "#784c2c"])

# O pergaminho: cantos da área lisa (sem os rolos), na arte 1x: cima-esquerda, cima-direita, baixo-direita, baixo-esq.
PERG = [(300, 94), (598, 88), (624, 320), (278, 328)]
VELAS = [(600, 40), (612, 36), (624, 40), (262, 300)]       # chamas: o candelabro do fundo e a vela de prato
ARCHOTES = [(236, 24), (470, 22)]
JANELA = (522, 552, 6, 54)                                     # vão da janela: x0, x1, topo, base
MESA_Y = 58                                                    # borda do fundo da mesa


def homografia(src, dst) -> np.ndarray:
    """Matriz 3x3 que leva os 4 pontos src aos 4 pontos dst."""
    A, b = [], []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        b += [u, v]
    h = np.linalg.solve(np.array(A, np.float64), np.array(b, np.float64))
    return np.append(h, 1).reshape(3, 3)


def uv_do_pergaminho():
    """(u, v) de cada pixel da arte dentro do quadrilátero do pergaminho (0..1 dentro)."""
    Hm = homografia(PERG, [(0, 0), (1, 0), (1, 1), (0, 1)])
    den = Hm[2, 0] * X + Hm[2, 1] * Y + Hm[2, 2]
    u = (Hm[0, 0] * X + Hm[0, 1] * Y + Hm[0, 2]) / den
    v = (Hm[1, 0] * X + Hm[1, 1] * Y + Hm[1, 2]) / den
    return u.astype(np.float32), v.astype(np.float32)


# ─────────────────────────────── A parede do fundo ───────────────────────────────
def parede() -> tuple[Camada, Camada]:
    c, e = Camada(), Camada()
    m = Y < MESA_Y + 2
    alvenaria(c, m, X, Y, 9, 5, 0.32 + 0.1 * np.clip((X - 200) / 400, 0, 1), 3101, MURO, escorrido=0.5)
    # O rodapé de pedra onde a parede encontra a mesa (sombra).
    c.m(rect(0, MESA_Y - 3, W, MESA_Y + 2), MURO[1], 0.8)
    # A janela em arco ogival: o vão fundo (o derrame), os vidros em losango com o chumbo e o peitoril.
    x0, x1, y0, y1 = JANELA
    cx = (x0 + x1) / 2
    meia = (x1 - x0) / 2
    ogiva = (Y >= y0) & (Y < y1) & (np.abs(X - cx) <= meia) & \
        ((Y > y0 + meia) | (np.hypot(np.abs(X - cx) + meia * 0.55, Y - (y0 + meia)) <= meia * 1.55))
    derrame = (Y >= y0 - 3) & (Y < y1 + 2) & (np.abs(X - cx) <= meia + 4) & \
        ((Y > y0 + meia) | (np.hypot(np.abs(X - cx) + meia * 0.55, Y - (y0 + meia)) <= meia * 1.55 + 4)) & ~ogiva
    c.r(derrame, np.clip(0.42 + 0.2 * (X > cx) + 0.1 * hash2(np.floor(X / 3), np.floor(Y / 3), 3102), 0, 0.999), MURO)
    c.m(derrame & ~np.roll(derrame, 1, 0), MURO[6], 0.7)
    vid = {"manha": "#c8d8e6", "tarde": "#f0a868", "noite": "#2e4678"}[PERIODO]
    c.m(ogiva, "#08080c")
    e.m(ogiva, vid, 0.95)
    chumbo = ogiva & ((np.abs(((X - cx) + (Y - y0)) % 6 - 3) < 0.5) | (np.abs(((X - cx) - (Y - y0)) % 6 - 3) < 0.5))
    e.m(chumbo, "#000000", 0.75)
    c.m(chumbo, "#1a1a20")
    e.m(ogiva & (np.abs(X - cx) < 0.6), "#000000", 0.9)                 # o montante do meio
    c.m(rect(x0 - 5, y1, x1 + 5, y1 + 3), MURO[6])
    c.m(rect(x0 - 5, y1 + 2, x1 + 5, y1 + 3), MURO[2])
    # O estandarte da marca (verde com o ladrilho das alternativas em ouro), pendurado numa vara.
    vf.estandarte(c, 352, 2, 30, 46, 3103)
    # A estante de mapas enrolados, à esquerda (lado calmo): nichos de madeira escura com os rolos de frente.
    for col in range(5):
        for lin in range(2):
            nx0, ny0 = 14 + col * 34, 6 + lin * 24
            nicho = rect(nx0, ny0, nx0 + 32, ny0 + 22)
            c.r(nicho, 0.25 + 0.0 * X, NOGUEIRA)
            c.m(rect(nx0 + 2, ny0 + 2, nx0 + 30, ny0 + 20), "#0a0604")
            g = np.random.default_rng(3110 + col * 7 + lin)
            pilha = [(nx0 + 8, ny0 + 16), (nx0 + 16, ny0 + 16), (nx0 + 24, ny0 + 16), (nx0 + 12, ny0 + 9),
                     (nx0 + 20, ny0 + 9)]
            for k, (rx, ry) in enumerate(pilha[:int(3 + g.random() * 3)]):
                r = 3.6 + g.random() * 0.4
                rolo = elip(rx, ry, r, r)
                c.r(rolo, np.clip(0.5 + 0.3 * np.clip((rx - X) / r + (ry - Y) / r, -1, 1) * 0.5 + 0.1 * g.random(), 0, 0.999), PAPEL)
                c.m(elip(rx, ry, r, r) & ~elip(rx, ry, r - 0.8, r - 0.8), PAPEL[1], 0.8)
                c.m(elip(rx, ry, r * 0.5, r * 0.5) & ~elip(rx, ry, r * 0.25, r * 0.25), PAPEL[2], 0.9)
                c.m(elip(rx, ry, 0.7, 0.7), PAPEL[0])
                if g.random() < 0.45:
                    c.m(rect(rx - 0.5, ry - r, rx + 1, ry + r) & rolo, ["#7a1c14", "#1e5a50", "#8a6a20"][int(g.random() * 3)], 0.9)
        tabua = rect(12, 4 + 0, 14 + 5 * 34, 6)
        c.r(tabua, 0.5 + 0.0 * X, NOGUEIRA)
    for lin in range(3):
        c.r(rect(12, 4 + lin * 24, 186, 6 + lin * 24), 0.55 + 0.0 * X, NOGUEIRA)
    for col in range(6):
        c.r(rect(12 + col * 34, 4, 14 + col * 34, 54), 0.45 + 0.0 * X, NOGUEIRA)
    # Archotes de parede: suporte de ferro, cabo e a chama (acesa à tarde e à noite).
    for (ax, ay) in ARCHOTES:
        c.m(rect(ax - 3, ay + 6, ax + 4, ay + 8), FERRO[4])
        c.m(rect(ax - 1, ay + 2, ax + 2, ay + 14), MADEIRA[4])
        c.m(rect(ax - 2, ay + 1, ax + 3, ay + 3), FERRO[3])
        c.m(rect(ax - 3, ay + 13, ax + 4, ay + 15), FERRO[2])
        k = 0.0 if PERIODO == "manha" else 1.0
        if k:
            e.m(elip(ax + 0.5, ay - 3, 2.6, 4.6), "#ff7a2a", k)
            e.m(elip(ax + 0.5, ay - 2, 1.7, 3.2), "#ffc050", k)
            e.m(elip(ax + 0.5, ay - 1, 0.8, 1.5), "#fff4c8", k)
        else:
            c.m(elip(ax + 0.5, ay, 2, 1.2), "#1a1410")                    # o archote apagado, com a ponta queimada
    return c, e


# ─────────────────────────────── A mesa ───────────────────────────────
def mesa() -> Camada:
    """O tampo de carvalho em tábuas que engrossam para perto (perspectiva), com veio, nós, riscos, o anel de um copo,
    a mancha de tinta, a cera derretida perto das velas, e a borda da frente com a moldura entalhada."""
    c = Camada()
    topo = Y >= MESA_Y
    # Tábuas: costuras em y que se afastam para perto.
    t = np.clip((Y - MESA_Y) / (H - MESA_Y), 0, 1)
    tab = np.floor(np.sqrt(t) * 9)
    frac = np.sqrt(t) * 9 - tab
    veio = ruido(3201, 26, 1.2) * 0.6 + ruido(3202, 9, 0.8) * 0.3 + ruido(3203, 60, 2) * 0.3
    anel_n = np.sin((X + 7 * ruido(3204, 20, 3) * (1 + t * 3)) / (4 + 2 * t) + hash2(tab, 1, 3205) * 6)
    v = 0.36 + 0.18 * (veio - 0.5) + 0.06 * (anel_n > 0.75) + 0.12 * (hash2(tab, 2, 3206) - 0.5) + 0.12 * t
    v = np.where(frac < 0.04 + 0.02 * (1 - t), v - 0.3, v)            # a junta entre as tábuas
    v = np.where((frac > 0.04) & (frac < 0.08), v + 0.08, v)            # a quina de luz da tábua
    # Topos de tábua (emendas) desencontrados.
    emenda = (np.abs(((X + hash2(tab, 4, 3207) * 300) % 260) - 130) < 0.6 + t)
    v = np.where(emenda, v - 0.25, v)
    c.r(topo, np.clip(v, 0, 0.999), CARVALHO, pont=0.9)
    # Nós da madeira.
    g = np.random.default_rng(3208)
    for _ in range(14):
        nx, ny = g.random() * W, MESA_Y + 8 + g.random() * 280
        r = 1.5 + g.random() * 2.5 * (1 + (ny - MESA_Y) / 200)
        c.m(elip(nx, ny, r * 1.6, r * 0.7), CARVALHO[1], 0.85)
        c.m(elip(nx, ny, r * 0.8, r * 0.35), CARVALHO[0])
        c.m(elip(nx, ny, r * 2.6, r * 1.2) & ~elip(nx, ny, r * 1.9, r * 0.9), CARVALHO[2], 0.5)
    # Riscos de faca e marcas de uso.
    for _ in range(80):
        x, y = g.random() * W, MESA_Y + 6 + g.random() * 290
        cmp, ang = 3 + g.random() * 14, g.random() * 0.6 - 0.3
        c.m(traco([(x, y), (x + cmp * math.cos(ang), y + cmp * math.sin(ang))]), CARVALHO[6], 0.35)
    # O anel de um copo e a mancha de tinta antiga.
    c.m(elip(206, 232, 13, 5.5) & ~elip(206, 232, 11.5, 4.6), CARVALHO[1], 0.55)
    tinta = elip(118, 152, 9, 3.4) | elip(126, 156, 4, 2) | elip(110, 150, 3, 1.4)
    c.m(tinta & (fbm(3209, 2) > 0.35), "#0c0a12", 0.7)
    # A borda da frente: a face do tampo e a moldura entalhada.
    face = Y >= 346
    c.r(face, np.clip(0.3 + 0.15 * ruido(3210, 20, 1) + 0.1 * (Y < 348), 0, 0.999), CARVALHO)
    c.m(rect(0, 345, W, 346), CARVALHO[6], 0.9)
    c.m(rect(0, 351, W, 352), CARVALHO[1])
    for x in range(4, W, 10):                                           # os dentículos da moldura
        c.m(rect(x, 353, x + 5, 357), CARVALHO[4])
        c.m(rect(x, 356, x + 5, 357), CARVALHO[1])
    vf.marcar_sol(topo, 0.5)
    return c


# ─────────────────────────────── O pergaminho ───────────────────────────────
def pergaminho() -> tuple[Camada, np.ndarray]:
    """O pergaminho: a pele envelhecida, mais escura e manchada nas bordas, as dobras antigas, os pontos de
    ferrugem, as bordas roídas; e os dois rolos (em cima e embaixo). O meio fica claro e liso, para a planta."""
    c = Camada()
    u, v = uv_do_pergaminho()
    dentro = (u >= 0) & (u <= 1) & (v >= 0) & (v <= 1)
    borda_d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    roido = (borda_d < 0.012) & (fbm(3301, 3) > 0.6)
    pele = dentro & ~roido
    tom = 0.78 + 0.06 * (fbm(3302, 30, 4) - 0.5) - 0.42 * np.clip(0.09 - borda_d, 0, 1) / 0.09
    tom = tom - 0.12 * np.clip(fbm(3303, 14, 3) - 0.62, 0, 1) * 4 * (borda_d < 0.25)     # manchas de umidade
    dobra = (np.abs(u - 0.5) < 0.003) | (np.abs(v - 0.5) < 0.004)
    tom = np.where(dobra, tom - 0.07, tom)
    tom = np.where((np.abs(u - 0.5 - 0.004) < 0.003) | (np.abs(v - 0.5 - 0.005) < 0.003), tom + 0.04, tom)
    c.r(pele, np.clip(tom, 0, 0.999), PAPEL, pont=0.7)
    g = np.random.default_rng(3304)
    for _ in range(60):                                                 # pontinhos de ferrugem (foxing)
        uu, vv = g.random(), g.random()
        if 0.12 < uu < 0.88 and 0.12 < vv < 0.88 and g.random() < 0.7:
            continue
        sel = pele & (np.hypot((u - uu) * 300, (v - vv) * 230) < 0.6 + g.random() * 1.6)
        c.m(sel, PAPEL[3], 0.5)
    c.m(pele & (borda_d < 0.006), PAPEL[2], 0.9)
    # Os rolos: cilindros de pergaminho enrolado ao longo da borda de cima e da de baixo, com a espiral na ponta.
    (ax, ay), (bx, by) = PERG[0], PERG[1]
    tubo(c, [(ax - 6, ay - 4), (bx + 6, by - 4)], 4.6, PAPEL, luz=(-0.3, -0.95))
    (dx, dy), (ex, ey) = PERG[3], PERG[2]
    tubo(c, [(dx - 7, dy + 5), (ex + 7, ey + 5)], 5.4, PAPEL, luz=(-0.3, -0.95))
    for (px, py, r) in ((ax - 6, ay - 4, 4.6), (bx + 6, by - 4, 4.6), (dx - 7, dy + 5, 5.4), (ex + 7, ey + 5, 5.4)):
        c.m(elip(px, py, r * 0.5, r), PAPEL[3])
        for k in range(3):                                              # a espiral das voltas
            c.m(elip(px, py, r * 0.5 * (0.85 - k * 0.25), r * (0.85 - k * 0.25)) &
                ~elip(px, py, r * 0.5 * (0.7 - k * 0.25), r * (0.7 - k * 0.25)), PAPEL[1], 0.9)
    return c, pele


def pesos() -> Camada:
    """Os quatro pesos de latão (cilindros baixos com o botão torneado), um em cada canto, em cima dos rolos."""
    c = Camada()
    (ax, ay), (bx, by) = PERG[0], PERG[1]
    (dx, dy), (ex, ey) = PERG[3], PERG[2]
    for (x, y, r) in ((ax + 4, ay - 6, 6.5), (bx - 4, by - 6, 6.5), (dx + 6, dy + 3, 7.5), (ex - 6, ey + 3, 7.5)):
        corpo = rect(x - r, y - r * 0.5, x + r, y + r * 0.6) | elip(x, y + r * 0.6, r, r * 0.38)
        lado = np.clip((X - x) / r, -1, 1)
        c.r(corpo, np.clip(0.42 + 0.3 * (-lado) * 0.5 + 0.25 * np.exp(-((lado + 0.4) / 0.25) ** 2), 0, 0.999), LATAO)
        tampa = elip(x, y - r * 0.5, r, r * 0.38)
        c.r(tampa, np.clip(0.6 + 0.25 * np.clip((x - X) / r, -1, 1) * 0.5, 0, 0.999), LATAO)
        c.m(tampa & ~elip(x, y - r * 0.5, r - 1, r * 0.38 - 0.8), LATAO[2], 0.8)
        for k, rr in enumerate((r * 0.5, r * 0.3)):                     # o botão torneado
            c.r(elip(x, y - r * 0.5 - 1.5 - k * 1.8, rr, rr * 0.55), 0.55 + 0.15 * k + 0.0 * X, LATAO)
        c.p(x - r * 0.35, y - r * 0.6, LATAO[6])
        c.m(rect(x - r, y + r * 0.1, x + r, y + r * 0.1 + 0.9) & corpo, LATAO[1], 0.6)    # o friso
    return c


# ─────────────────────────────── Os objetos da mesa ───────────────────────────────
def vela(c: Camada, e: Camada, x, y, alt: float, r: float, acesa: bool = True) -> None:
    """Uma vela de cera com o pavio, os pingos escorridos e a chama (emissivo)."""
    corpo = rect(x - r, y - alt, x + r + 0.5, y) | elip(x + 0.25, y - alt, r + 0.25, r * 0.45)
    c.r(corpo, np.clip(0.55 + 0.35 * np.clip((x - X) / r, -1, 1) * 0.5 + 0.1 * (Y < y - alt + 2), 0, 0.999), CERA)
    for dx_ in (-r * 0.6, r * 0.4):                                     # pingos
        c.m(rect(x + dx_, y - alt, x + dx_ + 0.8, y - alt + 2 + abs(dx_) * 2), CERA[5], 0.8)
    c.m(rect(x, y - alt - 2, x + 1, y - alt), "#1a1208")
    if acesa:
        e.m(elip(x + 0.5, y - alt - 4.5, 1.8, 3.6), "#ff8a30", 1.0)
        e.m(elip(x + 0.5, y - alt - 4, 1.2, 2.6), "#ffd060", 1.0)
        e.m(elip(x + 0.5, y - alt - 3.4, 0.6, 1.2), "#fff8e0", 1.0)
        e.m(elip(x + 0.5, y - alt - 1.5, 0.6, 0.6), "#5a8aff", 0.6)      # o azul da base da chama


def livro(c: Camada, x, y, w, h, esp, cor, seed) -> None:
    """Um livro fechado deitado, visto de cima em três quartos: capa de couro com cantoneiras de latão, o miolo de
    folhas (riscadinho) na lateral e a lombada com os nervos."""
    capa = rect(x, y, x + w, y + h)
    c.r(capa, np.clip(0.45 + 0.2 * (fbm(seed, 4) - 0.5) + 0.12 * ((Y - y) < 1.5), 0, 0.999), cor)
    c.m(rect(x + 2, y + 2, x + w - 2, y + h - 2) & ~rect(x + 3, y + 3, x + w - 3, y + h - 3), cor[-1], 0.5)
    folhas = rect(x + 1, y + h, x + w - 1, y + h + esp)
    c.r(folhas, np.clip(0.6 + 0.15 * ((Y - y) % 2 < 1), 0, 0.999), PAPEL)
    lomb = rect(x - 3, y, x, y + h + esp)
    c.r(lomb, 0.3 + 0.0 * X, cor)
    for k in range(1, 4):
        c.m(rect(x - 3, y + k * h / 4, x, y + k * h / 4 + 1), LATAO[4], 0.8)
    for (qx, qy) in ((x + w - 4, y), (x + w - 4, y + h - 4)):
        c.r(rect(qx, qy, qx + 4, qy + 4), 0.65 + 0.0 * X, LATAO)


def objetos() -> tuple[Camada, Camada]:
    c, e = Camada(), Camada()
    # O candelabro de três braços (fundo, à direita do pergaminho).
    cx, cy = 612, 66
    c.r(elip(cx, cy, 10, 3.6), 0.5 + 0.0 * X, LATAO)
    c.m(elip(cx, cy - 1, 8, 2.5), LATAO[5])
    c.m(elip(cx, cy - 1, 8, 2.5) & ~elip(cx, cy - 1, 7, 2), LATAO[2], 0.7)
    tubo(c, [(cx, cy - 1), (cx, cy - 16)], 1.5, LATAO)
    for yy in (cy - 6, cy - 11):
        c.r(elip(cx, yy, 2.6, 1.2), 0.7 + 0.0 * X, LATAO)
    tubo(c, [(cx - 12, cy - 22), (cx - 11, cy - 17), (cx - 5, cy - 15), (cx, cy - 15), (cx + 5, cy - 15),
             (cx + 11, cy - 17), (cx + 12, cy - 22)], 1.1, LATAO)
    for k, (vx, vy) in enumerate(VELAS[:3]):
        c.r(elip(vx + 0.5, vy + 14, 2.8, 1.2), 0.6 + 0.0 * X, LATAO)
        vela(c, e, vx, vy + 14, 12 if k == 1 else 10, 1.7)
    # Dois livros de couro empilhados, no fundo à esquerda do pergaminho.
    livro(c, 222, 72, 46, 22, 4, rampa(["#1a0806", "#2e100a", "#46180e", "#622416", "#7e3420", "#9a462c"]), 3501)
    livro(c, 228, 62, 38, 18, 3, rampa(["#061412", "#0a221e", "#10342e", "#18483f", "#245e52", "#347466"]), 3502)
    # A vela de prato no canto de baixo à esquerda do pergaminho.
    px, py = VELAS[3]
    c.r(elip(px + 0.5, py + 16, 10, 3.6), 0.5 + 0.0 * X, LATAO)
    c.m(elip(px + 0.5, py + 15, 8.5, 2.8) & ~elip(px + 0.5, py + 15, 7.5, 2.2), LATAO[5], 0.8)
    c.m(elip(px + 0.5, py + 15, 7, 2.1), CERA[3], 0.9)                  # a cera derretida no prato
    c.m(traco([(px + 10, py + 16), (px + 14, py + 13), (px + 13, py + 9)], 2), LATAO[4])     # a alça
    vela(c, e, px, py + 15, 8, 2.4)
    # O mapa enrolado com a fita vermelha, no fundo à esquerda.
    tubo(c, [(10, 96), (176, 74)], 6.5, PAPEL, luz=(-0.3, -0.95))
    c.m(elip(176, 74, 3.4, 6.5), PAPEL[5])
    for k in range(3):
        c.m(elip(176, 74, 3.4 * (0.8 - k * 0.22), 6.5 * (0.8 - k * 0.22)) &
            ~elip(176, 74, 3.4 * (0.66 - k * 0.22), 6.5 * (0.66 - k * 0.22)), PAPEL[2], 0.9)
    c.r(poly([(90, 80), (96, 79), (98, 92), (92, 93)]), 0.5 + 0.0 * X, LACRE)
    tubo(c, [(95, 92), (90, 104), (96, 112)], 1.1, LACRE)
    tubo(c, [(95, 92), (102, 103), (100, 113)], 1.1, LACRE)
    # O tinteiro de estanho com a pena de ganso.
    ix, iy = 196, 120
    base = rect(ix - 12, iy - 6, ix + 13, iy + 8) | elip(ix + 0.5, iy + 8, 12.5, 3.6)
    c.r(base, np.clip(0.42 + 0.32 * np.clip((ix - X) / 12, -1, 1) * 0.5 + 0.12 * np.exp(-((X - ix + 6) / 2.5) ** 2), 0, 0.999), FERRO_C)
    c.r(elip(ix + 0.5, iy - 6, 12.5, 3.8), 0.72 + 0.0 * X, FERRO_C)
    c.m(elip(ix + 0.5, iy - 6, 12.5, 3.8) & ~elip(ix + 0.5, iy - 6, 11.5, 3.2), FERRO_C[3], 0.8)
    c.r(elip(ix + 0.5, iy - 7, 5, 2.2), 0.55 + 0.0 * X, FERRO_C)
    c.m(elip(ix + 0.5, iy - 7, 3.6, 1.5), "#030306")
    c.p(ix - 1, iy - 8, "#5a6a9a", 0.8)                                  # o brilho da tinta
    c.m(rect(ix - 12, iy + 2, ix + 13, iy + 3) & base, FERRO_C[2], 0.7)
    # A pena: a haste fina e as duas metades da pluma, com as barbas e a ponta escura de tinta.
    cab = [(ix + 2, iy - 8), (ix - 10, iy - 30), (ix - 24, iy - 58)]
    tubo(c, cab, 0.6, PENA)
    for k in range(34):
        s_ = 0.25 + k / 46
        x, y = ix + 2 - 26 * s_, iy - 8 - 50 * s_
        larg = 6.5 * math.sin(math.pi * (s_ - 0.2) / 0.82)
        for lado, ton in ((1, 0.75), (-1, 0.45)):
            ponta = (x + lado * larg * 0.9 - 2.5, y + lado * larg * 0.45 + 2.0)
            c.m(traco([(x, y), ponta], 1), PENA[int(1 + ton * 5) - (k % 3 == 0)], 0.95)
    c.m(traco([(ix + 2, iy - 8), (ix, iy - 12)], 1), "#0a0a10")
    # O compasso de latão aberto, deitado.
    hx, hy = 120, 150
    for tx, ty in ((86, 232), (162, 228)):
        tubo(c, [(hx, hy), (tx, ty)], 2.2, LATAO, r1=1.2)
        tubo(c, [(hx + (tx - hx) * 0.84, hy + (ty - hy) * 0.84), (tx, ty)], 1.0, FERRO_C, r1=0.4)
    tubo(c, [(hx - 13, hy + 30), (hx + 2, hy + 26), (hx + 15, hy + 31)], 0.8, LATAO)     # o arco de regular
    c.r(elip(hx, hy, 4.5, 4.5), 0.65 + 0.0 * X, LATAO)
    c.m(elip(hx, hy, 1.6, 1.6), LATAO[2])
    c.p(hx - 2, hy - 2, LATAO[6])
    tubo(c, [(hx, hy - 3), (hx - 1, hy - 12)], 1.4, LATAO)                                # o cabo
    # A régua de madeira com as ponteiras de latão e as marcas.
    r0, r1 = (150, 338), (272, 302)
    dx_, dy_ = r1[0] - r0[0], r1[1] - r0[1]
    nlen = math.hypot(dx_, dy_)
    nx_, ny_ = -dy_ / nlen * 5.5, dx_ / nlen * 5.5
    regua = poly([r0, r1, (r1[0] + nx_, r1[1] + ny_), (r0[0] + nx_, r0[1] + ny_)])
    c.r(regua, np.clip(0.55 + 0.15 * ruido(3401, 6, 1), 0, 0.999), CARVALHO)
    c.m(traco([r0, r1], 1), CARVALHO[6], 0.9)
    for k in range(1, 50):
        t_ = k / 50
        x, y = r0[0] + dx_ * t_, r0[1] + dy_ * t_
        lg = 2.6 if k % 5 == 0 else 1.4
        c.m(traco([(x, y), (x + nx_ / 5.5 * lg, y + ny_ / 5.5 * lg)], 1), CARVALHO[1], 0.95)
    for t0, t1 in ((0, 0.05), (0.95, 1)):
        pon = poly([(r0[0] + dx_ * t0, r0[1] + dy_ * t0), (r0[0] + dx_ * t1, r0[1] + dy_ * t1),
                    (r0[0] + dx_ * t1 + nx_, r0[1] + dy_ * t1 + ny_), (r0[0] + dx_ * t0 + nx_, r0[1] + dy_ * t0 + ny_)])
        c.r(pon, 0.62 + 0.0 * X, LATAO)
    # A lupa de latão com a lente de vidro e o cabo de nogueira.
    lx, ly = 214, 196
    c.r(elip(lx, ly, 16, 10.5) & ~elip(lx, ly, 13.5, 8.6), np.clip(0.55 + 0.25 * np.clip((lx - X) / 16, -1, 1), 0, 0.999), LATAO)
    c.r(elip(lx, ly, 13.5, 8.6), np.clip(0.3 + 0.3 * np.clip((lx - X) / 13 + (ly - Y) / 8, -1, 1) * 0.5, 0, 0.999), VIDRO, a=0.7)
    c.m(traco([(lx - 8, ly - 3), (lx - 3, ly - 6)], 2), "#ffffff", 0.55)
    c.m(traco([(lx - 9, ly + 1), (lx - 7, ly - 1)], 1), "#ffffff", 0.35)
    tubo(c, [(lx + 14, ly + 5), (lx + 36, ly + 16)], 2.4, NOGUEIRA, r1=2.0)
    c.r(elip(lx + 14.5, ly + 5.2, 2.6, 2.6), 0.6 + 0.0 * X, LATAO)
    # A almofada de alfinetes de veludo com as bandeirinhas.
    ax_, ay_ = 54, 190
    c.r(elip(ax_, ay_ + 5, 22, 7.5), 0.4 + 0.0 * X, NOGUEIRA)
    c.m(elip(ax_, ay_ + 5, 22, 7.5) & ~elip(ax_, ay_ + 5, 20.5, 6.5), LATAO[4], 0.7)
    almof = elip(ax_, ay_, 19, 9.5)
    gomo = (np.sin(np.arctan2(Y - ay_, (X - ax_) * 0.5) * 4) > 0.85)
    c.r(almof, np.clip(0.4 + 0.35 * np.clip((ax_ - X) / 19 + (ay_ - Y) / 9, -1, 1) * 0.5 - 0.1 * gomo, 0, 0.999), VELUDO)
    for k, (fx, fy, cor) in enumerate(((42, 184, VERDE), (52, 180, LACRE), (63, 184, OURO), (47, 192, VERDE),
                                        (58, 194, LACRE), (68, 190, VERDE))):
        c.m(traco([(fx, fy), (fx, fy - 18)], 1), FERRO_C[5])
        c.m(elip(fx + 0.5, fy - 18, 1.2, 1.2), LATAO[6])
        band = poly([(fx + 1, fy - 18), (fx + 10, fy - 15), (fx + 1, fy - 12)])
        c.r(band, np.clip(0.4 + 0.35 * np.clip((fx + 5 - X) / 4, -1, 1), 0, 0.999), cor)
        c.m(band & (np.abs(X - fx - 1.5) < 0.6), cor[-1], 0.6)
    # Bandeirinhas soltas na mesa, perto do pergaminho.
    for (fx, fy, cor) in ((268, 132, LACRE), (266, 226, VERDE), (632, 196, OURO)):
        c.m(traco([(fx, fy), (fx - 4, fy - 14)], 1), FERRO_C[5])
        c.r(poly([(fx - 4, fy - 14), (fx + 4, fy - 12), (fx - 3, fy - 8)]), 0.6 + 0.0 * X, cor)
    # As peças de madeira: torrinhas pintadas dos dois lados (verde e vermelho), em pé e uma deitada.
    for (tx, ty, cor) in ((36, 268, VERDE), (66, 290, LACRE), (100, 262, VERDE), (30, 314, LACRE),
                          (122, 306, VERDE), (86, 326, LACRE)):
        # Torrinha torneada: o corpo cilíndrico (luz da esquerda), a cornija, as ameias recortadas em cima e a porta.
        corpo = rect(tx - 6, ty - 13, tx + 7, ty) | elip(tx + 0.5, ty, 6.5, 2.4)
        nxx = np.clip((X - tx - 0.5) / 6.5, -1, 1)
        c.r(corpo, np.clip(0.5 - 0.32 * nxx + 0.12 * np.exp(-((nxx + 0.45) / 0.2) ** 2), 0, 0.999), cor, pont=0.5)
        c.m(rect(tx - 7, ty - 14, tx + 8, ty - 12), cor[-1], 0.9)                       # a cornija
        c.m(rect(tx - 7, ty - 12, tx + 8, ty - 11), cor[0], 0.7)
        topo_ = elip(tx + 0.5, ty - 15, 7.5, 2.6)
        c.r(topo_, 0.62 + 0.0 * X, cor)
        c.m(elip(tx + 0.5, ty - 15, 5, 1.6), cor[1], 0.9)                               # o miolo da plataforma
        for k in (-6, -1, 4):                                           # as ameias, na borda de trás e dos lados
            c.r(rect(tx + k, ty - 20, tx + k + 3, ty - 15), 0.7 + 0.0 * X, cor, pont=0.3)
            c.m(rect(tx + k, ty - 20, tx + k + 3, ty - 19), cor[-1], 0.8)
        for k in (-4, 2):
            c.r(rect(tx + k, ty - 16, tx + k + 3, ty - 12), 0.55 + 0.0 * X, cor, pont=0.3)   # as da frente
        c.m(rect(tx - 1, ty - 8, tx + 2, ty - 2) | elip(tx + 0.5, ty - 8, 1.5, 1.2), "#0a0604", 0.85)   # a porta
    tubo(c, [(150, 254), (166, 258)], 5.5, rampa(["#0c1a14", "#122a20", "#1a3e2e", "#26543e", "#346a50", "#468262"]))
    # O lacre (bastão) e o sinete de latão.
    tubo(c, [(188, 344), (222, 336)], 2.4, LACRE)
    c.r(elip(240, 336, 6, 3.2), 0.55 + 0.0 * X, LATAO)
    tubo(c, [(240, 335), (240, 320)], 2.2, NOGUEIRA)
    c.r(elip(240, 319, 3.4, 2.2), 0.6 + 0.0 * X, NOGUEIRA)
    c.m(elip(206, 326, 6, 2.4), LACRE[2], 0.9)                         # um pingo de lacre na mesa
    # Pingos de cera em volta das velas, na mesa.
    for (wx, wy) in ((598, 72), (626, 74), (278, 320), (250, 322)):
        c.m(elip(wx, wy, 2.6, 1.0), CERA[2], 0.9)
        c.m(elip(wx - 0.5, wy - 0.3, 1.2, 0.5), CERA[3], 0.9)
    return c, e


# ─────────────────────────────── A planta (tinta sobre transparente) ───────────────────────────────
PW, PH = 300, 224                                    # a planta na arte 1x (sai em 3x: 900 x 672)
TINTA_E, TINTA_M, AGUADA, TINTA_V = "#24120a", "#4a2a14", "#8a5a2c", "#7a1e0e"
LUGARES = ("baluarte", "corrente-fora", "corrente-dentro", "portao", "torre", "cinta", "menagem", "muralha-tras",
           "ponte")
# Pontos de cada lugar na planta (1x), para o fio das placas e dos nomes; cópia em tela.PLANTAS["cotovelo"].
PONTOS = {"menagem": (150, 64), "muralha-tras": (129, 96), "baluarte": (133, 123), "torre": (172, 124),
          "cinta": (185, 130), "corrente-dentro": (92, 116), "corrente-fora": (206, 112), "portao": (150, 138),
          "ponte": (158, 172)}


class Tinta:
    """Camada de tinta da planta: RGBA float em PW x PH, com pincéis de traço, contorno, hachura e aguada."""

    def __init__(self):
        self.c = np.zeros((PH, PW, 4), np.float32)
        self.yy, self.xx = np.mgrid[0:PH, 0:PW].astype(np.float32)

    def m(self, mask, cor, a=1.0):
        mask = np.asarray(mask, np.float32) * a
        rgb = hexa(cor)
        base = self.c
        na = mask + base[..., 3] * (1 - mask)
        base[..., :3] = (rgb * mask[..., None] + base[..., :3] * (base[..., 3] * (1 - mask))[..., None]) / \
            np.maximum(na, 1e-6)[..., None]
        base[..., 3] = na

    def poly(self, pts):
        im = Image.new("L", (PW, PH), 0)
        ImageDraw.Draw(im).polygon([(float(a), float(b)) for a, b in pts], fill=255)
        return np.asarray(im) > 127

    def linha(self, pts, larg=1):
        im = Image.new("L", (PW, PH), 0)
        ImageDraw.Draw(im).line([(float(a), float(b)) for a, b in pts], fill=255, width=larg)
        return np.asarray(im) > 127

    def elip(self, cx, cy, rx, ry):
        return ((self.xx - cx) / rx) ** 2 + ((self.yy - cy) / ry) ** 2 <= 1

    def contorno(self, mask, larg=1):
        """Os pixels até `larg` de distância por fora da máscara (larg 0: nenhum)."""
        viz = np.zeros_like(mask)
        for dx in range(-larg, larg + 1):
            for dy in range(-larg, larg + 1):
                if dx or dy:
                    viz |= np.roll(np.roll(mask, dy, 0), dx, 1)
        return viz & ~mask

    def hachura(self, mask, passo=3, ang=1, cor=TINTA_M, a=0.55):
        h = ((self.xx * ang + self.yy) % passo) < 1
        self.m(mask & h, cor, a)


def ameias_planta(t: Tinta, mask, regiao=None, cor=TINTA_E):
    """As ameias desenhadas em planta: dentes para fora da muralha, um sim, um não (só na região pedida)."""
    borda = t.contorno(mask, 2) & ~t.contorno(mask, 1)
    pente = ((np.floor(t.xx / 2) + np.floor(t.yy / 2)) % 2 == 0)
    sel = borda & pente
    if regiao is not None:
        sel &= regiao
    t.m(sel, cor, 0.85)


def planta_cotovelo() -> tuple[np.ndarray, dict]:
    """Desenha a planta (1x) e devolve a tinta RGBA e as máscaras de cada lugar."""
    t = Tinta()
    M = {}
    # Moldura dupla, cantos com o losango do ladrilho, rosa dos ventos e escala.
    fora = (t.xx >= 4) & (t.xx < PW - 4) & (t.yy >= 4) & (t.yy < PH - 4)
    t.m(t.contorno(~fora, 0) | (fora & ~((t.xx >= 5) & (t.xx < PW - 5) & (t.yy >= 5) & (t.yy < PH - 5))), TINTA_E, 0.9)
    dentro = (t.xx >= 7) & (t.xx < PW - 7) & (t.yy >= 7) & (t.yy < PH - 7)
    t.m(dentro & ~((t.xx >= 8) & (t.xx < PW - 8) & (t.yy >= 8) & (t.yy < PH - 8)), TINTA_M, 0.7)
    for (qx, qy) in ((6, 6), (PW - 7, 6), (6, PH - 7), (PW - 7, PH - 7)):
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2)):
            t.m((np.abs(t.xx - qx - dx) + np.abs(t.yy - qy - dy)) <= 1.2, AGUADA, 0.9)
    rx, ry = 262, 36
    for k in range(8):
        a = k * math.pi / 4
        comp = 15 if k % 2 == 0 else 8
        ponta = (rx + comp * math.sin(a), ry - comp * math.cos(a))
        b1 = (rx + 2.4 * math.sin(a + math.pi / 2), ry - 2.4 * math.cos(a + math.pi / 2))
        b2 = (rx + 2.4 * math.sin(a - math.pi / 2), ry - 2.4 * math.cos(a - math.pi / 2))
        t.m(t.poly([ponta, b1, (rx, ry)]), TINTA_E if k % 2 == 0 else TINTA_M, 0.9)
        t.m(t.poly([ponta, b2, (rx, ry)]), AGUADA, 0.6)
    t.m(t.elip(rx, ry, 10, 10) & ~t.elip(rx, ry, 9, 9), TINTA_M, 0.7)
    t.m(t.linha([(rx - 2, ry - 21), (rx - 2, ry - 27)]) | t.linha([(rx + 2, ry - 21), (rx + 2, ry - 27)]) |
        t.linha([(rx - 2, ry - 27), (rx + 2, ry - 21)]), TINTA_E, 0.95)                                   # o N
    for k in range(5):                                                  # a escala
        seg = (t.xx >= 232 + k * 10) & (t.xx < 242 + k * 10) & (t.yy >= 208) & (t.yy < 211)
        t.m(seg, TINTA_E if k % 2 == 0 else AGUADA, 0.85)
        t.m(t.linha([(232 + k * 10, 206), (232 + k * 10, 212)]), TINTA_E, 0.8)
    t.m(t.linha([(282, 206), (282, 212)]), TINTA_E, 0.8)

    # A cápsula: a cerca pontilhada em volta da articulação (desenhada antes, por baixo).
    anel = t.elip(150, 108, 60, 30) & ~t.elip(150, 108, 58.6, 28.8)
    pont = ((np.arctan2(t.yy - 108, (t.xx - 150) * 0.5) * 30) % 3) < 1.4
    t.m(anel & pont, AGUADA, 0.95)
    M["portao"] = anel

    # A menagem (o úmero distal): a muralha que desce do norte (a diáfise) e o corpo que alarga nos epicôndilos.
    diafise = t.poly([(140, 8), (160, 8), (161, 54), (139, 54)])
    corpo = t.poly([(139, 52), (134, 62), (124, 72), (110, 80), (97, 85), (88, 91), (93, 98), (104, 102),
                    (112, 108), (117, 114), (130, 116), (136, 112), (143, 116), (150, 111), (157, 115), (168, 118),
                    (180, 116), (186, 110), (195, 101), (204, 94), (200, 88), (188, 80), (176, 70), (166, 60),
                    (161, 52)])
    men = diafise | corpo
    t.m(men, AGUADA, 0.28)
    t.hachura(corpo, 4, 1, TINTA_M, 0.35)
    t.m(t.contorno(men, 1), TINTA_E, 0.95)
    ameias_planta(t, men, t.yy < 50)
    # A torre quadrada de dentro (a quilha da menagem) com as paredes grossas e a escadinha.
    q = t.poly([(134, 68), (166, 68), (166, 92), (134, 92)])
    qi = t.poly([(138, 72), (162, 72), (162, 88), (138, 88)])
    t.m(q & ~qi, TINTA_M, 0.8)
    t.m(qi, AGUADA, 0.2)
    t.m(t.elip(150, 80, 3, 3) & ~t.elip(150, 80, 2, 2), TINTA_M, 0.7)                  # o poço do pátio
    # A tróclea (o carretel) e o capítulo (o redondo), na borda de baixo.
    t.m(t.linha([(118, 108), (130, 110), (136, 106), (143, 110)], 1), TINTA_M, 0.8)         # o carretel da tróclea
    t.m(t.elip(168, 110, 11, 5) & ~t.elip(168, 110, 10, 4) & (t.yy < 110), TINTA_M, 0.8)    # o capítulo
    M["menagem"] = men | t.contorno(men, 1)

    # A muralha de trás (o olécrano): tracejada em vermelho, porque fica atrás da menagem.
    arco = []
    for k in range(25):
        a = math.pi * k / 24
        arco.append((141 - 13 * math.cos(a), 104 - 24 * math.sin(a)))
    linha_tras = t.linha(arco + [(154, 112), (150, 128)], 2) | t.linha([(128, 104), (130, 128)], 2)
    traco_t = ((t.yy + t.xx * 0.3) % 5) < 3
    t.m(linha_tras & traco_t, TINTA_V, 0.95)
    M["muralha-tras"] = linha_tras | t.poly([(129, 104)] + arco[1:-1] + [(153, 104)])

    # O baluarte em bico (o coronoide), com a ponta para a tróclea.
    bal = t.poly([(133, 112), (146, 120), (144, 130), (122, 130), (120, 120)])
    t.m(bal, AGUADA, 0.5)
    t.hachura(bal, 2, -1, TINTA_M, 0.6)
    t.m(t.contorno(bal, 1), TINTA_E, 1.0)
    ameias_planta(t, bal, t.yy < 126)
    M["baluarte"] = bal | t.contorno(bal, 1)

    # A ulna: a muralha de dentro, do baluarte até o punho (afina para baixo).
    ulna = t.poly([(122, 130), (144, 130), (142, 150), (137, 196), (126, 198), (120, 190), (119, 150)])
    t.m(ulna, AGUADA, 0.22)
    t.m(t.contorno(ulna, 1), TINTA_E, 0.85)
    ameias_planta(t, ulna, t.xx < 126)

    # A torre redonda (a cabeça do rádio): a escada em caracol no meio e a cinta (o ligamento anular) em volta.
    tor = t.elip(172, 124, 11, 10)
    t.m(tor, AGUADA, 0.35)
    for k in range(10):
        a = k * math.pi / 5
        t.m(t.linha([(172 + 3 * math.cos(a), 124 + 3 * math.sin(a)), (172 + 9 * math.cos(a + 0.4), 124 + 9 * math.sin(a + 0.4))]), TINTA_M, 0.6)
    t.m(t.elip(172, 124, 3, 3) & ~t.elip(172, 124, 2, 2), TINTA_E, 0.9)
    t.m(t.contorno(tor, 1), TINTA_E, 1.0)
    cinta = t.elip(172, 124, 15, 14) & ~t.elip(172, 124, 12, 11)
    t.c[cinta] = 0
    t.m(cinta, AGUADA, 0.75)
    t.m(t.contorno(t.elip(172, 124, 15, 14), 0) & ~t.elip(172, 124, 15, 14), TINTA_E, 0.9)
    for k in range(12):
        a = k * math.pi / 6
        t.m(t.elip(172 + 13.6 * math.cos(a), 124 + 12.8 * math.sin(a), 0.9, 0.9), "#3a2008", 1.0)
    M["torre"] = t.elip(172, 124, 16, 15)
    M["cinta"] = t.elip(172, 124, 16, 15) & ~t.elip(172, 124, 12, 11)

    # O rádio: a muralha de fora, do colo estreito até o punho (alarga para baixo).
    radio = t.poly([(166, 138), (178, 138), (181, 152), (195, 196), (176, 198), (166, 152)])
    t.m(radio, AGUADA, 0.22)
    t.m(t.contorno(radio, 1), TINTA_E, 0.85)
    ameias_planta(t, radio, t.xx > 178)

    # A ponte (a membrana interóssea): entre a ulna e o rádio, as fibras oblíquas descendo do rádio para a ulna,
    # com os arcos pequenos marcando o tabuleiro.
    vao = t.poly([(143, 142), (167, 142), (180, 193), (137, 193)]) & ~ulna & ~radio
    fibras = ((t.xx - t.yy * 0.55) % 4) < 1.2
    t.m(vao & fibras, TINTA_M, 0.6)
    for yb in range(148, 196, 8):
        t.m(t.elip(157 + (yb - 148) * 0.12, yb, 5, 2) & ~t.elip(157 + (yb - 148) * 0.12, yb, 4, 1.2) & (t.yy < yb), TINTA_E, 0.5)
    # O forte do punho (a radioulnar distal): forte estrelado com os quatro baluartes e o portão.
    fq = t.poly([(130, 194), (190, 194), (190, 208), (130, 208)])
    estr = fq.copy()
    for (bx, by) in ((130, 194), (190, 194), (130, 208), (190, 208)):
        estr |= (np.abs(t.xx - bx) + np.abs(t.yy - by)) <= 5.5
    t.m(estr, AGUADA, 0.4)
    t.hachura(estr, 3, 1, TINTA_M, 0.4)
    t.m(t.contorno(estr, 1), TINTA_E, 1.0)
    t.m(t.linha([(155, 195), (165, 195)], 2), TINTA_E, 0.9)                            # o portão do forte
    M["ponte"] = vao | estr | t.contorno(estr, 1)

    # As correntes (os colaterais): elos de tinta, do epicôndilo de cada lado até a ulna (dentro) e até a cinta (fora).
    def corrente(pts, nome):
        mk = np.zeros((PH, PW), bool)
        i = 0
        for (ax_, ay_), (bx_, by_) in zip(pts[:-1], pts[1:]):
            n = max(1, int(math.hypot(bx_ - ax_, by_ - ay_) / 3.2))
            ang = math.atan2(by_ - ay_, bx_ - ax_)
            ca, sa = math.cos(ang), math.sin(ang)
            for k in range(n):
                s_ = k / n
                x, y = ax_ + (bx_ - ax_) * s_, ay_ + (by_ - ay_) * s_
                du = (t.xx - x) * ca + (t.yy - y) * sa                   # ao longo da corrente
                dv = -(t.xx - x) * sa + (t.yy - y) * ca                  # de través
                if i % 2 == 0:
                    elo = ((du / 2.4) ** 2 + (dv / 1.7) ** 2 <= 1) & ~((du / 1.2) ** 2 + (dv / 0.6) ** 2 <= 1)
                else:
                    elo = (du / 2.2) ** 2 + (dv / 0.7) ** 2 <= 1
                mk |= elo
                i += 1
        t.c[t.contorno(mk, 1)] = 0                                    # abre um respiro no papel em volta
        t.m(mk, TINTA_E, 1.0)
        M[nome] = mk | t.contorno(mk, 1)

    corrente([(86, 95), (92, 116), (110, 130), (120, 136)], "corrente-dentro")
    corrente([(206, 97), (206, 114), (192, 130), (187, 134)], "corrente-fora")
    return t.c, M


# A planta do ombro (vídeo 06, o circo do ombro): o ombro direito visto de lado, a frente à esquerda e as costas à
# direita, como no circo (scripts/cenarios/video_circo.py) e no desenho clássico da glenoide com o manguito.
# Lugares iguais aos postos do circo (tela.CIRCO_POSTOS).
LUGARES_OMBRO = ("bola", "prato", "frente", "cima", "tras-alto", "tras-baixo", "forte", "lona", "mastro-coracoide",
                 "mastro-acromio", "viga", "corda", "vao")
OC = (150, 122)                                       # o centro da glenoide e da cabeça
RC = 38                                               # o raio da cabeça (tracejada) e a borda de dentro dos tendões
PONTOS_OMBRO = {"bola": (166, 146), "prato": (150, 132), "frente": (108, 137), "cima": (150, 77),
                "tras-alto": (186, 97), "tras-baixo": (192, 138), "forte": (194, 159), "lona": (122, 58),
                "mastro-coracoide": (104, 66), "mastro-acromio": (190, 50), "viga": (210, 28),
                "corda": (98, 104), "vao": (124, 86)}


def planta_ombro() -> tuple[np.ndarray, dict]:
    """Desenha a planta do ombro (1x) e devolve a tinta RGBA e as máscaras de cada lugar."""
    t = Tinta()
    M = {}
    cx, cy = OC
    # Moldura, cantos e rosa dos ventos (o N aponta para cima; a frente fica à esquerda).
    fora = (t.xx >= 4) & (t.xx < PW - 4) & (t.yy >= 4) & (t.yy < PH - 4)
    t.m(fora & ~((t.xx >= 5) & (t.xx < PW - 5) & (t.yy >= 5) & (t.yy < PH - 5)), TINTA_E, 0.9)
    dentro = (t.xx >= 7) & (t.xx < PW - 7) & (t.yy >= 7) & (t.yy < PH - 7)
    t.m(dentro & ~((t.xx >= 8) & (t.xx < PW - 8) & (t.yy >= 8) & (t.yy < PH - 8)), TINTA_M, 0.7)
    for (qx, qy) in ((6, 6), (PW - 7, 6), (6, PH - 7), (PW - 7, PH - 7)):
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2)):
            t.m((np.abs(t.xx - qx - dx) + np.abs(t.yy - qy - dy)) <= 1.2, AGUADA, 0.9)
    rx, ry = 30, 196
    for k in range(8):
        a = k * math.pi / 4
        comp = 13 if k % 2 == 0 else 7
        ponta = (rx + comp * math.sin(a), ry - comp * math.cos(a))
        b1 = (rx + 2.2 * math.sin(a + math.pi / 2), ry - 2.2 * math.cos(a + math.pi / 2))
        b2 = (rx + 2.2 * math.sin(a - math.pi / 2), ry - 2.2 * math.cos(a - math.pi / 2))
        t.m(t.poly([ponta, b1, (rx, ry)]), TINTA_E if k % 2 == 0 else TINTA_M, 0.9)
        t.m(t.poly([ponta, b2, (rx, ry)]), AGUADA, 0.6)
    t.m(t.elip(rx, ry, 9, 9) & ~t.elip(rx, ry, 8, 8), TINTA_M, 0.7)
    ang = (np.degrees(np.arctan2(t.yy - cy, t.xx - cx)) + 360) % 360      # 0 = trás (direita), 90 = embaixo
    r = np.hypot(t.xx - cx, t.yy - cy)

    def setor(a0, a1, r0, r1):
        sel = (ang >= a0) & (ang < a1) if a0 < a1 else (ang >= a0) | (ang < a1)
        return sel & (r >= r0) & (r < r1)

    # O forte (o deltoide): o manto de fibras por fora de tudo, aberto embaixo, onde o braço continua.
    delt = setor(118, 62, RC + 15, RC + 24)
    fib = ((ang * 1.4) % 4) < 1.3
    t.m(delt, AGUADA, 0.3)
    t.m(delt & fib, TINTA_M, 0.55)
    t.m(t.contorno(delt, 1) & (r > RC + 20), TINTA_E, 0.8)
    M["forte"] = delt | t.contorno(delt, 1)
    # A cabeça (a bola): o círculo tracejado por baixo dos tendões, com a faixa do colo anatômico.
    cab = (np.abs(r - RC) < 0.8) & ((ang % 8) < 5)
    t.m(cab, TINTA_E, 0.85)
    t.m(t.elip(cx, cy, RC, RC), AGUADA, 0.12)
    M["bola"] = t.elip(cx, cy, RC + 1, RC + 1)
    # O prato (a glenoide): a pera, mais estreita em cima, com o lábio em volta e a cartilagem hachurada.
    gl = t.poly([(cx - 3, cy - 26), (cx + 4, cy - 26), (cx + 10, cy - 14), (cx + 15, cy + 4), (cx + 14, cy + 20),
                 (cx + 6, cy + 28), (cx - 6, cy + 28), (cx - 14, cy + 20), (cx - 15, cy + 4), (cx - 9, cy - 14)])
    t.c[gl] = 0
    t.m(gl, AGUADA, 0.45)
    t.hachura(gl, 3, 1, TINTA_M, 0.45)
    t.m(t.contorno(gl, 1), TINTA_E, 1.0)
    t.m(t.contorno(gl, 2) & ~t.contorno(gl, 1), AGUADA, 0.8)          # o lábio
    M["prato"] = gl | t.contorno(gl, 2)
    # Os quatro tendões do manguito, cada um no seu setor (frente, cima, trás-alto, trás-baixo), com as fibras.
    tend = {"frente": (148, 222), "cima": (246, 294), "tras-alto": (298, 346), "tras-baixo": (350, 34)}
    for nome, (a0, a1) in tend.items():
        m = setor(a0, a1, RC + 2, RC + 12)
        t.m(m, AGUADA, 0.42)
        t.m(m & ((r % 3) < 1), TINTA_M, 0.6)
        t.m(t.contorno(m, 1), TINTA_E, 0.95)
        M[nome] = m | t.contorno(m, 1)
    # O vão (o intervalo rotador): o espaço entre o da frente e o de cima, pontilhado.
    vao = setor(224, 244, RC + 2, RC + 12)
    t.m(vao & (((t.xx + t.yy) % 3) < 1), AGUADA, 0.9)
    M["vao"] = vao
    # A corda (a cabeça longa do bíceps): sai do alto da glenoide, passa pelo vão e desce pela frente.
    pts = [(cx, cy - 27), (cx - 14, cy - 34), (cx - 30, cy - 40), (cx - 44, cy - 34), (cx - 52, cy - 18),
           (cx - 56, cy + 2)]
    cor = t.linha(pts, 2)
    t.c[t.contorno(cor, 1)] = 0
    t.m(cor, TINTA_V, 1.0)
    M["corda"] = cor | t.contorno(cor, 1)
    # O mastro da frente (o coracoide): o gancho que sai para a frente e para cima.
    cor_m = t.poly([(cx - 22, cy - 30), (cx - 30, cy - 50), (cx - 46, cy - 60), (cx - 54, cy - 58), (cx - 52, cy - 52),
                    (cx - 40, cy - 48), (cx - 28, cy - 34)])
    t.c[cor_m] = 0
    t.m(cor_m, AGUADA, 0.55)
    t.hachura(cor_m, 2, -1, TINTA_M, 0.6)
    t.m(t.contorno(cor_m, 1), TINTA_E, 1.0)
    M["mastro-coracoide"] = cor_m | t.contorno(cor_m, 1)
    # O mastro de trás e a prancha (o acrômio): a espinha que sobe por trás e a prancha que avança por cima da cabeça.
    acr = t.poly([(cx + 50, cy - 8), (cx + 46, cy - 40), (cx + 38, cy - 70), (cx + 20, cy - 74), (cx - 4, cy - 70),
                  (cx - 4, cy - 63), (cx + 18, cy - 64), (cx + 33, cy - 60), (cx + 40, cy - 38), (cx + 43, cy - 8)])
    t.c[acr] = 0
    t.m(acr, AGUADA, 0.55)
    t.hachura(acr, 2, 1, TINTA_M, 0.6)
    t.m(t.contorno(acr, 1), TINTA_E, 1.0)
    M["mastro-acromio"] = acr | t.contorno(acr, 1)
    # A lona (o ligamento coracoacromial): a faixa entre a ponta do coracoide e a frente da prancha.
    lona = t.linha([(cx - 46, cy - 58), (cx - 28, cy - 64), (cx - 6, cy - 67)], 3)
    t.c[lona] = 0
    t.m(lona & ((t.xx % 3) < 2), TINTA_M, 0.9)
    t.m(t.contorno(lona, 1), TINTA_E, 0.6)
    M["lona"] = lona | t.contorno(lona, 1)
    # A viga (a clavícula): vem de cima, da frente, até a prancha; a junta (a acromioclavicular) é o vão marcado.
    vig = t.linha([(cx + 2, 12), (cx + 30, 22), (cx + 56, 30), (cx + 64, cy - 78)], 6)
    t.c[vig] = 0
    t.m(vig, AGUADA, 0.4)
    t.hachura(vig, 3, 1, TINTA_M, 0.5)
    t.m(t.contorno(vig, 1), TINTA_E, 0.9)
    t.m(t.linha([(cx + 36, cy - 80), (cx + 42, cy - 72)], 1), TINTA_E, 0.9)     # a junta
    M["viga"] = vig | t.contorno(vig, 1)
    return t.c, M


PLANTAS_DESENHO = {"cotovelo": (planta_cotovelo, LUGARES), "ombro": (planta_ombro, LUGARES_OMBRO)}


def salvar_planta(nome: str = "cotovelo") -> None:
    from scipy import ndimage
    desenhar, lugares = PLANTAS_DESENHO[nome]
    tinta, M = desenhar()
    big = Image.fromarray(np.clip(tinta * 255, 0, 255).astype(np.uint8), "RGBA").resize((PW * 3, PH * 3),
                                                                                         Image.NEAREST)
    big.save(PASTA / f"planta-{nome}.png", optimize=True)
    print(f"planta-{nome}.png", (PASTA / f"planta-{nome}.png").stat().st_size // 1024, "KB")
    for lugar in lugares:
        m = ndimage.binary_dilation(M[lugar], iterations=2).astype(np.float32)
        g = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((PW * 3, PH * 3), Image.BILINEAR),
                       np.float32)
        g = ndimage.gaussian_filter(g, 2.0)
        arq = PASTA / f"planta-{nome}-mascara-{lugar}.png"
        Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), "L").save(arq, optimize=True)
    print(f"máscaras da planta {nome}:", ", ".join(lugares))
    print("MESA_PERGAMINHO =", [(x * ESC, y * ESC) for x, y in PERG])


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def sombra_de(alfa: np.ndarray, dx: float, dy: float, raio: float) -> np.ndarray:
    """Sombra projetada de uma camada na mesa (3x): o alfa deslocado e desfocado."""
    a3 = ampliar(alfa[:, :, None])[:, :, 0]
    a3 = np.roll(np.roll(a3, int(dy * ESC), 0), int(dx * ESC), 1)
    return desfocar(a3[:, :, None], raio)[:, :, 0]


YS, XS = vf.YS, vf.XS
YA, XA = vf.YA, vf.XA


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#a8b2c4", k_amb=0.95, jan="#fff4e0", k_jan=1.0, velas=0.55, archotes=0.0,
                      quente="#fff2dc", fria="#1e3050", poeira=0.5),
        "tarde": dict(amb="#9a7a6e", k_amb=0.78, jan="#ffb060", k_jan=1.05, velas=0.9, archotes=0.7,
                      quente="#ffd8a0", fria="#2a1a30", poeira=0.65),
        "noite": dict(amb="#4a5884", k_amb=0.5, jan="#8aa8e8", k_jan=0.42, velas=1.25, archotes=1.0,
                      quente="#ffd8a0", fria="#0a1430", poeira=0.25),
    }[P]
    c_par, e_par = parede()
    c_mesa = mesa()
    c_perg, pele = pergaminho()
    c_pesos = pesos()
    c_obj, e_obj = objetos()

    # ── Albedo por plano, com a profundidade de campo (a parede do fundo e a borda da frente desfocadas).
    img = np.zeros((H * ESC, W * ESC, 3), np.float32)
    for cam, r in ((c_par, 1.3), (c_mesa, 0.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    frente = np.clip((YA - 300) / 60, 0, 1)[:, :, None]                       # a borda de perto desfoca
    img = img * (1 - frente) + desfocar(img, 2.4) * frente
    # Sombras dos objetos, do pergaminho e dos pesos na mesa (a luz principal vem da janela, à direita e no alto).
    som = np.zeros(img.shape[:2], np.float32)
    for cam, (dx, dy), r, k in ((c_perg, (-1.5, 2.5), 3, 0.45), (c_pesos, (-3, 3), 3, 0.6), (c_obj, (-3, 3.5), 3.5, 0.55)):
        som = np.maximum(som, sombra_de(cam.c[:, :, 3], dx, dy, r) * k)
    som *= np.asarray(ampliar((Y >= MESA_Y).astype(np.float32)[:, :, None])[:, :, 0])
    img *= (1 - som)[:, :, None]
    for cam, r in ((c_perg, 0.0), (c_pesos, 0.0), (c_obj, 0.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    # Sombra de contato do pergaminho nos pesos e das peças nas bases.
    alb = img

    # ── Luz: ambiente + o feixe da janela + as poças das velas e dos archotes.
    luz = np.zeros_like(alb) + hexa(cfg["amb"]) * cfg["k_amb"]
    x0, x1, y0, y1 = JANELA
    # O feixe: da janela para baixo e para a esquerda, um trapézio que abre na mesa (com a borda macia).
    jx = (x0 + x1) / 2
    meio_y = np.clip((YA - y1) / (H - y1), 0, 1)
    centro = jx - 120 * meio_y
    meia = 16 + 70 * meio_y
    feixe = np.clip(1 - np.abs(XA - centro) / meia, 0, 1) ** 0.8 * (YA > y1 - 2) * np.clip((YA - y1) / 30, 0, 1)
    feixe = desfocar(feixe[:, :, None].astype(np.float32), 8)[:, :, 0]
    na_mesa = (YA >= MESA_Y).astype(np.float32)
    pele3 = desfocar(ampliar(pele.astype(np.float32)[:, :, None]), 1.5)[:, :, 0]
    luz += (feixe * na_mesa * 0.75 * (1 - 0.55 * pele3))[:, :, None] * hexa(cfg["jan"]) * cfg["k_jan"]
    calor = np.zeros(alb.shape[:2], np.float32)
    for i, (vx, vy) in enumerate(VELAS):
        k = cfg["velas"] * (1.0 if i < 3 else 0.9)
        poca = luz_de_chama(vx + 0.5, vy + 6, 150 if i < 3 else 120, 0.7, 61 + i) * k * 0.55
        luz += (poca * 1.35)[:, :, None] * hexa("#ffa858")
        luz += (vf.luz_pontual(vx, vy + 6, 330, 0.8) * k * 0.22)[:, :, None] * hexa("#ffb070")   # o calor que enche a sala
        calor = np.maximum(calor, poca)
    for i, (ax, ay) in enumerate(ARCHOTES):
        poca = luz_de_chama(ax + 0.5, ay, 135, 0.9, 71 + i) * cfg["archotes"] * 0.7
        luz += (poca * 1.3)[:, :, None] * hexa("#ff9440")
    luz = luz * (1 - 0.3 * pele3)[:, :, None]          # a pele do pergaminho não estoura: a planta precisa ler
    img = alb * luz
    # O pergaminho brilha um pouco por dentro (a pele translúcida devolve a luz quente).
    img += (pele3 * calor * 0.05)[:, :, None] * hexa("#ffd8a0")

    # ── Emissivos (janela, chamas) com halo.
    for ecam, ganho, kh in ((e_par, 1.15, 0.8), (e_obj, 1.25, 1.0)):
        em = desfocar_rgba(ampliar(ecam.c), 0.4)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        halo = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(halo, 6) * 0.9 + desfocar(halo, 26) * 0.75) * ganho * kh
    if P == "manha":     # os archotes apagados soltam um fio de fumaça
        for (ax, ay) in ARCHOTES:
            fum = np.exp(-(((XA - ax - 1 - 3 * np.sin((ay - YA) / 6)) / (1.2 + (ay - YA) * 0.08)) ** 2)) * (YA < ay) * np.clip((YA - ay + 30) / 30, 0, 1)
            img = img * (1 - fum[:, :, None] * 0.25) + hexa("#b8b8c0") * fum[:, :, None] * 0.25

    # ── Poeira no feixe da janela.
    g = np.random.default_rng(97)
    po = np.zeros(img.shape[:2], np.float32)
    for _ in range(420):
        x = int(g.random() * W * ESC)
        y = int((y1 + g.random() * (H - y1)) * ESC)
        if 0 <= x < W * ESC - 2 and 0 <= y < H * ESC - 2:
            po[y:y + 2, x:x + 2] += 0.4 + g.random() * 0.6
    img += desfocar(np.clip(po, 0, 1)[:, :, None], 0.7) * (feixe * cfg["poeira"])[:, :, None] * hexa(cfg["jan"]) * 0.5
    img += (feixe * 0.06 * cfg["k_jan"])[:, :, None] * hexa(cfg["jan"])     # o ar iluminado do feixe

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 3)
    img += desfocar_f(claro, 10) * 0.3 + desfocar_f(claro, 40) * 0.25
    joelho = 0.76
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.8 + 0.2 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.05 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.44 - xn) / 0.18, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 16)
    img = media + (img - media) * (1 - 0.35 * calma)
    img *= 1 - 0.18 * calma
    v = (xn - 0.6) ** 2 * 1.1 + (YS / (H * ESC) - 0.5) ** 2 * 1.3
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    args = sys.argv[1:]
    if "planta" in args or not args:
        for nome in PLANTAS_DESENHO:
            salvar_planta(nome)
    for p in [a for a in args if a in PERIODOS] or ([] if args == ["planta"] else list(PERIODOS)):
        PERIODO = p
        img = montar()
        nome = f"mesa-guerra-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
