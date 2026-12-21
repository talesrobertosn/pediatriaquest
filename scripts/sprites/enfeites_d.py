"""Enfeites animados HD-2D, lote D (10/12/2026): três objetos para o vídeo 40 (fratura da escápula) que servem a
qualquer vídeo de ângulo (Cobb, Baumann, glenopolar), de número para guardar e de veredito.

O mesmo formato dos lotes A, B e C: 16 quadros de 48 x 48 numa linha (768 x 48), 8 qps, fundo transparente, contorno
escuro de 1 px, luz de cima e da esquerda, 5 a 7 tons por material. As ferramentas de pintura (rampas, normais, o
Quadro com o contorno e a borda escura entre peças, halo em degraus) vêm de enfeites_a.py, para os lotes saírem da
mesma mão.

  transferidor  transferidor de latão em meia-lua (a régua reta embaixo com dois rebites, a janela vazada no meio, as
                marcas gravadas de 10 em 10 graus, sem número, o filete interno), com o braço de medir de aço polido
                preso num rebite de latão. O braço sai do zero, varre devagar até 64 graus, passa um pouco, assenta e
                para: o arco medido acende (a fatia do latão esquenta, o filete vira um fio de luz, o arquinho do
                ângulo brilha na janela e a ponta solta uma faísca); no fim o braço volta ao zero e a luz apaga.
  cofre         cofre pequeno de ferro pintado de verde-garrafa com filete de ouro (cornija, rodapé, pés de bola de
                latão, rebites, dobradiças), a plaquinha de latão sem letra, o segredo redondo de aço com as marcas e o
                índice de latão, e a maçaneta de três raios. O segredo gira para a direita, para a esquerda, para a
                direita de novo (volta ao zero: laço sem emenda), a maçaneta gira, o estalo solta uma faísca de luz e
                a porta destrava, abrindo uma fresta com a luz dourada de dentro; depois fecha.
  martelo       o martelo de juiz de nogueira (cabeça torneada com duas cintas de latão, cabo torneado com o botão na
                ponta) batendo no bloco redondo de nogueira com o aro de latão. Duas batidas por volta: sobe devagar,
                desce num golpe com rastro, bate (o bloco afunda 1 px), solta o pulso de luz dourada e a poeira que
                corre pelos lados, quica e sobe de novo.

Saída: public/pixel/enfeites/<nome>.png e public/pixel/enfeites/enfeites-d.json.
Prévia ampliada 5x sobre creme e sobre escuro: python3 scripts/sprites/enfeites_d.py --previa PASTA
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from enfeites_a import (FERRO, FPS, LATAO, MANCHA, NOGUEIRA, NQ, OURO, GRAO_A, GRAO_B, Q, SAL,  # noqa: E402
                        SAIDA, TINTA_FERRO, X, Y, Quadro, anel, caixa, elipse, gira, gira_n, halo, ilumina, norm,
                        rampa, segmento, tom, torno)

LUZ_QUENTE = (255, 196, 96)
BRANCO_QUENTE = (255, 248, 222)
# O ferro do cofre, pintado de verde-garrafa (sombra quase preta e fria, luz verde-musgo)
VERDE = rampa((10, 18, 20), (16, 32, 30), (24, 50, 42), (36, 70, 56), (54, 94, 70), (82, 124, 90), (124, 160, 118))
# Aço polido do braço do transferidor (mais claro e frio que o ferro)
ACO = rampa((30, 34, 46), (56, 62, 78), (92, 100, 116), (134, 142, 156), (178, 186, 196), (220, 226, 232),
            (250, 252, 255))


def suave(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def brilho(qd: Quadro, cx: float, cy: float, raio: float, cor, forca: float, degraus: int = 3, sy: float = 1.0) -> None:
    """O halo em degraus de enfeites_a, mas sem contorno: a luz solta não ganha a tinta escura em volta (sobre fundo
    escuro ela viraria uma auréola preta)."""
    antes = qd.a.copy()
    halo(qd, cx, cy, raio, cor, forca, degraus=degraus, sy=sy)
    qd.fechado |= (qd.a > antes + 1e-6) & (antes < 0.999)


def faisca(qd: Quadro, cx: float, cy: float, r: float, forca: float, nome: str = "faisca") -> None:
    """Estrela de quatro pontas (cruz fina com o miolo branco), sem contorno: o estalo de luz."""
    if forca <= 0.05 or r < 0.6:
        return
    dx, dy = np.abs(X - cx), np.abs(Y - cy)
    cruz = ((dx < 0.5) & (dy < r)) | ((dy < 0.5) & (dx < r))
    diag = (np.abs(dx - dy) < 0.5) & (dx < r * 0.45) & (dx > 0.4)
    miolo = (dx < 1.0) & (dy < 1.0) & ((dx + dy) < 1.5)
    qd.veu(cruz & ~miolo, LUZ_QUENTE, min(1.0, 0.9 * forca), fechado=True)
    qd.veu(diag, LUZ_QUENTE, 0.55 * forca, fechado=True)
    qd.veu(miolo, BRANCO_QUENTE, min(1.0, forca), fechado=True)


# ============================================================================================ 1. transferidor

TX, TY = 24.0, 35.0            # o centro do transferidor (o rebite do braço)
R_FORA, R_JANELA = 20.6, 8.6
ANG_ALVO = 64.0


def transferidor_quadro(ang: float, luz: float, fa: float) -> np.ndarray:
    qd = Quadro()
    rr = np.hypot(X - TX, Y - TY)
    th = np.degrees(np.arctan2(TY - Y, X - TX))           # 0 = para a direita, 90 = para cima
    cima = Y < TY

    # --- a meia-lua de latão: chanfro de 2 px na borda curva, escovado em arcos, a janela vazada no meio
    meia = (rr <= R_FORA) & cima & (rr > R_JANELA)
    d_fora = R_FORA - rr
    d_dentro = rr - R_JANELA
    nx = np.where(d_fora < 1.8, (X - TX) / np.maximum(rr, 1e-6) * 0.75,
                  np.where(d_dentro < 1.2, -(X - TX) / np.maximum(rr, 1e-6) * 0.7, 0))
    ny = np.where(d_fora < 1.8, (Y - TY) / np.maximum(rr, 1e-6) * 0.75,
                  np.where(d_dentro < 1.2, -(Y - TY) / np.maximum(rr, 1e-6) * 0.7, 0))
    n = norm(nx, ny, np.ones((Q, Q)))
    escovado = 0.035 * np.sin(rr * 2.7 + GRAO_A * 1.6) + 0.02 * GRAO_B
    v = ilumina(n, 0.16, esp=0.5, dureza=12) * 0.78 - 0.13 + escovado - 0.06 * (SAL > 0.985) + 0.03 * MANCHA
    # a fatia que está sendo medida esquenta (o latão pega a luz do arco)
    medida = meia & (th >= -0.5) & (th <= ang + 0.5)
    v = v + 0.26 * luz * medida
    qd.pinta("meia", meia, tom(LATAO, v, pontilhado=0.3), LATAO[0])
    if luz > 0.02:
        qd.mistura(medida & (rr > R_JANELA + 1) & (rr < R_FORA - 1.5), LUZ_QUENTE, 0.42 * luz)

    # --- a régua reta de baixo, com o filete gravado, a marca do zero e dois rebites
    m, nb = caixa(3, int(TY), 44, int(TY) + 4, chanfro=1)
    vb = ilumina(nb, 0.2, esp=0.5, dureza=8) * 0.78 - 0.14 + 0.06 * np.sin(Y * 3.1 + GRAO_A * 2.2) + 0.03 * GRAO_B
    qd.pinta("regua", m, tom(LATAO, vb), LATAO[0])
    fil = (np.abs(Y - (TY + 2.5)) < 0.5) & (X > 6) & (X < 42)
    qd.pinta("regua", fil, LATAO[1], LATAO[0], borda=False)
    qd.pinta("regua", (np.abs(Y - (TY + 3.5)) < 0.5) & (X > 6) & (X < 42), LATAO[4], LATAO[0], borda=False)
    # tracinhos na régua (de 2 em 2 px, os de 10 maiores), como a escala milimétrica
    for xi in range(8, 41, 2):
        alto = 2 if (xi - 24) % 8 == 0 else 1
        qd.pinta("regua", (np.abs(X - (xi + 0.5)) < 0.5) & (Y > TY + 0.4) & (Y < TY + 0.5 + alto), LATAO[1], LATAO[0],
                 borda=False)
    for rx in (6.0, 42.0):
        m, nn = elipse(rx, TY + 2.0, 1.4, 1.4)
        qd.pinta("rebite", m, tom(LATAO, ilumina(nn, 0.15, esp=1.0, dureza=5) + 0.05), LATAO[0])

    # --- as marcas gravadas: de 10 em 10 graus, as de 30 mais longas e as de 90 até o filete
    for a in range(0, 181, 10):
        r1 = R_FORA - 1.8
        r0 = r1 - (5.0 if a == 90 else 3.4 if a % 30 == 0 else 1.9)
        ar = math.radians(a)
        m, _ = segmento(TX + r0 * math.cos(ar), TY - r0 * math.sin(ar), TX + r1 * math.cos(ar),
                        TY - r1 * math.sin(ar), 0.5)
        dentro = -0.5 <= a <= ang + 0.5
        cor = LATAO[0] if not (dentro and luz > 0.2) else OURO[2]
        qd.pinta("marcas", m & meia, cor, LATAO[0], borda=False)
    # o filete interno (um arco gravado com a quina clara embaixo) e os pontinhos de 5 em 5 graus
    arco = (np.abs(rr - 13.2) < 0.5) & meia
    qd.pinta("marcas", arco, LATAO[1], LATAO[0], borda=False)
    qd.pinta("marcas", (np.abs(rr - 12.3) < 0.45) & meia & (th > 95), LATAO[4], LATAO[0], borda=False)
    for a in range(5, 180, 10):
        ar = math.radians(a)
        px, py = math.floor(TX + 15.6 * math.cos(ar)) + 0.5, math.floor(TY - 15.6 * math.sin(ar)) + 0.5
        qd.pinta("marcas", (np.abs(X - px) < 0.5) & (np.abs(Y - py) < 0.5) & meia, LATAO[1], LATAO[0], borda=False)
    # o arco medido: o filete vira um fio de luz do zero até o braço
    if luz > 0.02:
        fio = (np.abs(rr - 13.2) < 0.55) & meia & (th >= 0) & (th <= ang)
        qd.veu(fio, BRANCO_QUENTE, min(1.0, 0.95 * luz), fechado=True)
        qd.veu((np.abs(rr - 14.2) < 0.5) & meia & (th >= 0) & (th <= ang), LUZ_QUENTE, 0.45 * luz, fechado=True)
        # o arquinho do ângulo, na janela (luz solta, sem contorno)
        arq = (np.abs(rr - 6.2) < 0.75) & cima & (th >= 0) & (th <= ang)
        qd.veu(arq, LUZ_QUENTE, min(1.0, 1.1 * luz), fechado=True)
        qd.veu((np.abs(rr - 6.2) < 0.3) & cima & (th >= 2) & (th <= ang - 2), BRANCO_QUENTE, luz, fechado=True)

    # --- o braço de medir: régua de aço com a ponta em flecha, o rasgo de leitura e o rabicho do outro lado
    a = math.radians(ang)
    ux, uy = math.cos(a), -math.sin(a)                     # ao longo do braço
    wx, wy = math.sin(a), math.cos(a)                      # de lado (para baixo quando o braço está deitado)
    u = (X - TX) * ux + (Y - TY) * uy
    w = (X - TX) * wx + (Y - TY) * wy
    # sombra do braço no latão (para baixo e à direita)
    us = (X - TX - 1.0) * ux + (Y - TY - 1.2) * uy
    ws = (X - TX - 1.0) * wx + (Y - TY - 1.2) * wy
    sombra = (us > -2) & (us < 20.5) & (np.abs(ws) < 1.3)
    qd.mistura(sombra & (meia | ((Y >= TY) & (Y < TY + 5) & (X > 3) & (X < 45))), (60, 34, 14), 0.42)
    corpo = (u > -2.6) & (u < 19.0) & (np.abs(w) < 1.35)
    ponta = (u >= 19.0) & (u < 23.2) & (np.abs(w) < 1.35 * (23.2 - u) / 4.2)
    disco = np.hypot(X - TX, Y - TY) < 3.0
    braco = corpo | ponta | disco
    # a luz: a quina de cima do braço clara, a de baixo escura; brilho que corre ao longo quando ele se move
    vw = np.where(w < 0.0, 0.78, 0.45)
    vw = np.where(disco, ilumina(elipse(TX, TY, 3.0, 3.0)[1], 0.2, esp=0.6, dureza=8) * 0.85, vw)
    qd.pinta("braco", braco, tom(ACO, vw, pontilhado=0), ACO[0], tinta=TINTA_FERRO)
    # o fio da ponta (a linha de leitura) em latão
    qd.pinta("braco", ponta & (np.abs(w) < 0.45) & (u > 19.5), OURO[4] if luz > 0.3 else ACO[6], ACO[0], borda=False,
             tinta=TINTA_FERRO)
    # o rebite: domo de latão com o pino
    m, nn = elipse(TX, TY, 1.7, 1.7)
    qd.pinta("eixo", m, tom(LATAO, ilumina(nn, 0.15, esp=1.0, dureza=5)), LATAO[0])
    qd.pinta("eixo", (np.abs(X - TX - 0.5) < 0.5) & (np.abs(Y - TY - 0.5) < 0.5), LATAO[2], LATAO[0], borda=False)

    # --- o brilho: halo na ponta e na fatia medida, faísca quando assenta
    if luz > 0.02:
        mid = math.radians(ang / 2)
        brilho(qd, TX + 13.5 * math.cos(mid), TY - 13.5 * math.sin(mid), 10 + 2 * luz, LUZ_QUENTE, 0.22 * luz, degraus=3)
        brilho(qd, TX + 21.5 * ux, TY + 21.5 * uy, 5.5, LUZ_QUENTE, 0.5 * luz, degraus=3)
    faisca(qd, TX + 22.6 * ux, TY + 22.6 * uy, 4.2 * fa, fa)
    return qd.fecha()


# Do zero (quadros 0-1) ao alvo, com um suave de saída; passa (8), assenta (9) e fica (9-13); volta ao zero (14-15).
ANG_T = [0.0, 0.0, 3.0, 11.0, 23.0, 37.0, 50.0, 60.0, 68.0, 63.0, 64.0, 64.0, 64.0, 64.0, 36.0, 8.0]
LUZ_T = [0.0, 0.0, 0.1, 0.2, 0.3, 0.38, 0.46, 0.55, 0.7, 1.0, 0.92, 0.84, 0.9, 0.78, 0.28, 0.0]
FAISCA_T = [0, 0, 0, 0, 0, 0, 0, 0, 0.5, 1.0, 0.6, 0.25, 0, 0, 0, 0]


def transferidor(f: int) -> np.ndarray:
    return transferidor_quadro(ANG_T[f], LUZ_T[f], FAISCA_T[f])


# ============================================================================================ 2. cofre

DX, DY, DR = 21.5, 23.0, 6.6       # o segredo
MX, MY = 31.5, 30.5                # a maçaneta de três raios
# Direita meia volta, esquerda uma volta curta, direita de novo até o zero (laço sem emenda); 12 estala.
DIAL = [0, 50, 105, 155, 180, 150, 95, 30, -30, -60, -30, 0, 0, 0, 0, 0]
MACANETA = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 40, 60, 60, 25]
ABRE = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.45, 0.75, 0.25]
ESTALO = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.15, 1.0, 0.55, 0.25, 0.05]


def cofre(f: int) -> np.ndarray:
    qd = Quadro()
    abre, estalo = ABRE[f], ESTALO[f]
    risco = 0.05 * np.sin(X * 2.3 + Y * 0.7 + GRAO_A * 2.0) + 0.04 * GRAO_B

    # --- pés de bola de latão
    for px in (9.5, 38.5):
        m, nn = elipse(px, 44.6, 2.4, 2.0)
        qd.pinta("pes", m, tom(LATAO, ilumina(nn, 0.15, esp=0.9, dureza=6) - 0.05), LATAO[0])
    # --- o corpo: rodapé, caixa e cornija (o ferro pintado, com desgaste nas quinas)
    m, n = caixa(6, 40, 41, 43, chanfro=1)
    qd.pinta("rodape", m, tom(VERDE, ilumina(n, 0.25) * 0.8 - 0.08 + risco), VERDE[0], tinta=TINTA_FERRO)
    qd.pinta("rodape", (np.abs(Y - 41.5) < 0.5) & (X > 7) & (X < 41), OURO[2], VERDE[0], borda=False,
             tinta=TINTA_FERRO)
    m, n = caixa(7, 8, 40, 40, chanfro=2)
    desgaste = (SAL > 0.975) & ((X < 9) | (X > 38) | (Y < 10))
    vc = ilumina(n, 0.25) * 0.82 - 0.06 + risco + 0.05 * MANCHA - 0.08 * (Y - 8) / 32
    qd.pinta("corpo", m, tom(VERDE, vc), VERDE[0], tinta=TINTA_FERRO)
    qd.pinta("corpo", m & desgaste, FERRO[3], VERDE[0], borda=False, tinta=TINTA_FERRO)
    m, n = caixa(5, 4, 42, 7, chanfro=1)
    qd.pinta("cornija", m, tom(VERDE, ilumina(n, 0.3) * 0.85 + risco), VERDE[0], tinta=TINTA_FERRO)
    qd.pinta("cornija", (np.abs(Y - 6.5) < 0.5) & (X > 6) & (X < 42), OURO[3], VERDE[0], borda=False,
             tinta=TINTA_FERRO)
    m, n = caixa(9, 2, 38, 3, chanfro=1)
    qd.pinta("tampo", m, tom(VERDE, ilumina(n, 0.3) * 0.9 + risco - 0.05), VERDE[0], tinta=TINTA_FERRO)
    # rebites na moldura (em volta da porta), cada um com a luz em cima à esquerda
    for rx in list(np.arange(10.5, 38, 4.5)):
        for ry in (10.0, 39.0):
            m, nn = elipse(rx, ry, 0.9, 0.9)
            qd.pinta("rebites", m, tom(VERDE, ilumina(nn, 0.25, esp=0.8, dureza=4) + 0.15), VERDE[0], borda=False,
                     tinta=TINTA_FERRO)
    for ry in np.arange(14.5, 37, 4.5):
        m, nn = elipse(38.8, ry, 0.9, 0.9)
        qd.pinta("rebites", m, tom(VERDE, ilumina(nn, 0.25, esp=0.8, dureza=4) + 0.15), VERDE[0], borda=False,
                 tinta=TINTA_FERRO)

    # --- o vão da porta (escuro) e o miolo dourado que aparece quando ela abre
    vao = (X >= 11) & (X < 37) & (Y >= 12) & (Y < 37)
    qd.pinta("vao", vao, VERDE[0], VERDE[0], borda=False, tinta=TINTA_FERRO)
    if abre > 0:
        dentro = vao & (X > 12)
        prof = np.clip((36.5 - X) / 6.0, 0, 1)
        qd.pinta("vao", dentro, tom(OURO, 0.35 + 0.55 * abre - 0.25 * prof + 0.15 * np.sin(Y * 1.3)), VERDE[0],
                 borda=False, tinta=TINTA_FERRO)

    # --- a porta: gira na dobradiça da esquerda (encolhe na horizontal quando abre)
    s = 1.0 - 0.32 * abre
    xs = 11.0 + (X - 11.0) / s
    porta = (xs >= 11) & (xs < 36.0) & (Y >= 12) & (Y < 36.0)
    pn = norm(np.where(xs < 12, -0.6, np.where(xs >= 35, 0.6, 0)), np.where(Y < 13, -0.6, np.where(Y >= 35, 0.6, 0)),
              np.ones((Q, Q)))
    vp = ilumina(pn, 0.28) * 0.9 - 0.02 + risco + 0.05 * MANCHA - 0.1 * abre * (xs - 11) / 25 - 0.06 * (Y - 12) / 24
    qd.pinta("porta", porta, tom(VERDE, vp), VERDE[0], tinta=TINTA_FERRO)
    # o filete de ouro em retângulo, 2 px para dentro, com os cantos recortados em quarto de círculo
    fr = (xs >= 13) & (xs < 34) & (Y >= 14) & (Y < 34)
    fr_in = (xs >= 14) & (xs < 33) & (Y >= 15) & (Y < 33)
    filete = fr & ~fr_in
    for (cx, cy) in ((13, 14), (34, 14), (13, 34), (34, 34)):
        filete &= np.hypot(xs - cx, Y - cy) > 1.6
        filete |= (np.abs(np.hypot(xs - cx, Y - cy) - 2.0) < 0.5) & fr
    qd.pinta("filete", filete & porta, tom(OURO, np.where((xs < 20) | (Y < 20), 0.75, 0.45)), VERDE[0], borda=False,
             tinta=TINTA_FERRO)
    # a plaquinha de latão sem letra (com dois parafusinhos)
    m, nn = caixa(15, 31, 24, 33, chanfro=1, xs=xs)
    qd.pinta("placa", m & porta, tom(LATAO, ilumina(nn, 0.2, esp=0.6, dureza=6) * 0.85), LATAO[0])
    qd.pinta("placa", ((np.abs(xs - 16.5) < 0.5 / s) | (np.abs(xs - 23.5) < 0.5 / s)) & (np.abs(Y - 32.5) < 0.5) & m,
             LATAO[1], LATAO[0], borda=False)
    qd.pinta("placa", (xs > 17.5) & (xs < 22.5) & (np.abs(Y - 32.5) < 0.5) & m, LATAO[2], LATAO[0], borda=False)
    # dobradiças de latão do lado esquerdo (dois cilindros com o pino)
    for (y0, y1) in ((14, 19), (29, 34)):
        m, nn = torno(10.6, y0, y1, lambda y: np.full_like(y, 1.5))
        qd.pinta("dobradica", m, tom(LATAO, ilumina(nn, 0.15, esp=0.5, dureza=6) * 0.8 - 0.05), LATAO[0])
        qd.pinta("dobradica", m & (np.abs(Y - (y0 + y1) / 2) < 0.5), LATAO[1], LATAO[0], borda=False)

    # --- o segredo: aro de aço serrilhado, o disco com as marcas girando, o botão no meio e o índice fixo em cima
    dxs = DX if abre == 0 else 11.0 + (DX - 11.0) * s
    ang = math.radians(DIAL[f])
    m, nn = anel(dxs, DY, DR - 1.6, DR, sx=s if abre else 1.0)
    th = np.arctan2(Y - DY, (X - dxs) / (s if abre else 1.0))
    serr = (np.floor((th - ang) * 18 / math.pi) % 2 == 0)
    qd.pinta("aro", m, tom(FERRO, ilumina(nn, 0.2, esp=0.8, dureza=8) + 0.12 - 0.18 * serr), FERRO[0],
             tinta=TINTA_FERRO)
    m, nn = elipse(dxs, DY, (DR - 1.5) * (s if abre else 1.0), DR - 1.5)
    cone = norm((X - dxs) * 0.25, (Y - DY) * 0.25, np.ones((Q, Q)))
    qd.pinta("disco", m, tom(FERRO, ilumina(cone, 0.3, esp=0.3, dureza=6) * 0.55 + 0.02), FERRO[0],
             tinta=TINTA_FERRO)
    # as marcas do disco (de 30 em 30 graus, giram com ele) e a marca de latão do zero
    for k in range(12):
        a = ang + k * math.pi / 6
        r0, r1 = (2.9, 4.4) if k % 3 == 0 else (3.6, 4.4)
        cx0, cy0 = dxs + r0 * math.sin(a) * (s if abre else 1), DY - r0 * math.cos(a)
        cx1, cy1 = dxs + r1 * math.sin(a) * (s if abre else 1), DY - r1 * math.cos(a)
        mm, _ = segmento(cx0, cy0, cx1, cy1, 0.48)
        qd.pinta("marcas_d", mm & m, OURO[5] if k == 0 else (FERRO[6] if k % 3 == 0 else FERRO[4]), FERRO[0],
                 borda=False, tinta=TINTA_FERRO)
    # o botão de pegar, com os sulcos girando
    m2, nn = elipse(dxs, DY, 2.3 * (s if abre else 1.0), 2.3)
    sulco = (np.floor((th - ang) * 8 / math.pi) % 2 == 0) & (np.hypot(X - dxs, Y - DY) > 1.3)
    qd.pinta("botao", m2, tom(FERRO, ilumina(nn, 0.25, esp=1.0, dureza=6) + 0.12 - 0.15 * sulco), FERRO[0],
             tinta=TINTA_FERRO)
    # o índice de latão em cima do segredo (triângulo apontando para baixo)
    ix = dxs
    tri = (Y >= DY - DR - 2.6) & (Y < DY - DR - 0.4) & (np.abs(X - ix) <= (DY - DR - 0.4 - Y) * 0.8 + 0.3)
    qd.pinta("indice", tri & porta, tom(LATAO, np.where(X < ix, 0.85, 0.55)), LATAO[0])

    # --- a maçaneta: cubo de latão e três raios com bola na ponta (gira no estalo)
    mxs = MX if abre == 0 else 11.0 + (MX - 11.0) * s
    am = math.radians(MACANETA[f])
    for k in range(3):
        a = am + k * 2 * math.pi / 3 + math.pi / 2
        ex, ey = mxs + 3.6 * math.cos(a) * (s if abre else 1), MY + 3.6 * math.sin(a)
        mm, _ = segmento(mxs, MY, ex, ey, 0.5)
        qd.pinta("raios", mm, LATAO[2], LATAO[0])
        mb, nb2 = elipse(ex, ey, 1.05, 1.05)
        qd.pinta("bolas", mb, tom(LATAO, ilumina(nb2, 0.2, esp=1.0, dureza=5)), LATAO[0])
    mh, nh = elipse(mxs, MY, 1.7, 1.7)
    qd.pinta("cubo", mh, tom(LATAO, ilumina(nh, 0.2, esp=1.0, dureza=5) - 0.05), LATAO[0])

    # --- a luz: o vão aceso esquenta a moldura do lado direito; o estalo solta a faísca no segredo
    if abre > 0:
        borda_x = 11.0 + 25.0 * s
        perto = np.clip(1 - np.abs(X - (borda_x + 2.5)) / 9, 0, 1) * (Y > 9) * (Y < 41)
        qd.mistura(X > borda_x, LUZ_QUENTE, 0.18 * abre * perto)
        brilho(qd, borda_x + 3, 24, 10 + 4 * abre, LUZ_QUENTE, 0.35 * abre, degraus=3, sy=1.6)
        # os raios que escapam pela fresta (riscos finos, sem contorno)
        for k, (dy_, comp) in enumerate(((-7, 4), (0, 6), (7, 4))):
            raio = (np.abs((Y - 24 - dy_) - (X - borda_x - 3) * (dy_ / 12)) < 0.5) & (X > borda_x + 3) & \
                (X < borda_x + 3 + comp * abre * 1.6) & (qd.a < 0.999)
            qd.veu(raio, LUZ_QUENTE, 0.75, fechado=True)
    if estalo > 0.05:
        brilho(qd, dxs, DY, 8 + 3 * estalo, LUZ_QUENTE, 0.35 * estalo, degraus=3)
        faisca(qd, dxs + 6.0, DY - 6.5, 4.5 * estalo, estalo)
        if f == 12:     # o "clique": dois risquinhos de luz saindo do segredo
            for sx_, sy_ in ((-1, -1), (1, -1)):
                rr2 = segmento(dxs + sx_ * 7.4, DY + sy_ * 6.4, dxs + sx_ * 9.4, DY + sy_ * 8.4, 0.5)[0]
                qd.veu(rr2 & (qd.a < 0.999), LUZ_QUENTE, 0.9, fechado=True)
    return qd.fecha()


# ============================================================================================ 3. martelo de juiz

PIVO = (41.0, 28.0)            # onde a mão (fora do quadro) segura o cabo
L_CABO = 19.0                  # do pivô ao centro da cabeça
BX, BY = 22.0, 36.0            # o centro do tampo do bloco
A_BATE = 90.0                  # cabo deitado, cabeça de pé: a face de baixo bate chapada no tampo
# O ângulo do cabo (graus, horário a partir de pendurado para baixo): 90 bate no bloco, 124 é o alto.
ANG_M = [114, 122, 124, 122, 116, 100, 90, 95, 106, 118, 124, 120, 112, 99, 90, 96]
GOLPE = [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0]       # quadro do golpe (rastro)
BATE = [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0]        # quadro do impacto
# a idade do pulso de cada batida (o pulso dura 3 quadros: 6-8 e 14-15-0)
IDADE = [2, None, None, None, None, None, 0, 1, 2, None, None, None, None, None, 0, 1]


def bloco(qd: Quadro, afunda: int, luz: float) -> None:
    """O bloco redondo de nogueira (visto um pouco de cima): o lado torneado com dois sulcos, o aro de latão e o
    tampo com o veio em anéis."""
    by = BY + afunda
    # o lado: um cilindro de y = by até by + 6
    rx, ry = 12.0, 3.6
    u = (X - BX) / rx
    lado = (np.abs(u) <= 1) & (Y >= by) & (Y <= by + 6 + ry * np.sqrt(np.clip(1 - u * u, 0, 1)))
    nl = norm(u, np.zeros((Q, Q)), np.sqrt(np.clip(1 - u * u, 0, 1)) + 0.05)
    veio = 0.05 * np.sin(X * 1.7 + GRAO_A * 3.0) + 0.04 * GRAO_B
    vl = ilumina(nl, 0.22) * 0.85 - 0.04 + veio
    sulco = (np.abs(Y - (by + 2.3 + 1.2 * np.sqrt(np.clip(1 - u * u, 0, 1)))) < 0.5) | \
        (np.abs(Y - (by + 5.0 + 2.6 * np.sqrt(np.clip(1 - u * u, 0, 1)))) < 0.5)
    qd.pinta("bloco_lado", lado, tom(NOGUEIRA, vl + 0.05 - 0.25 * sulco, pontilhado=0.3), NOGUEIRA[0])
    # o aro de latão logo abaixo do tampo
    aro = lado & (Y >= by) & (Y < by + 1.2 + ry * np.sqrt(np.clip(1 - u * u, 0, 1)))
    qd.pinta("bloco_aro", aro, tom(LATAO, 0.5 - 0.3 * u + 0.15 * luz, pontilhado=0.2), LATAO[0])
    # o tampo: elipse com os anéis do veio e o gasto clarinho no meio (onde o martelo bate)
    m, _ = elipse(BX, by, rx, ry)
    rr = np.hypot((X - BX) / rx, (Y - by) / ry)
    aneis = 0.06 * np.sin(rr * 13 + GRAO_A * 0.8)
    vt = 0.62 + aneis - 0.18 * np.clip((X - BX) / rx + (Y - by) / ry, -1, 1) * 0.6 + 0.12 * (rr < 0.38)
    qd.pinta("bloco_tampo", m, tom(NOGUEIRA, vt + 0.12 + 0.18 * luz * (rr < 0.7), pontilhado=0.3), NOGUEIRA[0])
    qd.pinta("bloco_tampo", m & (rr > 0.84) & (Y < by), NOGUEIRA[6], NOGUEIRA[0], borda=False)


def martelo(f: int) -> np.ndarray:
    qd = Quadro()
    idade = IDADE[f]
    pulso = 0.0 if idade is None else [1.0, 0.6, 0.25][idade]
    afunda = 1 if BATE[f] else 0
    bloco(qd, afunda, pulso)

    # --- o martelo: desenhado pendurado do pivô (cabo para baixo, cabeça deitada), depois girado
    px, py = PIVO
    ang = math.radians(ANG_M[f])
    hx, hy = px, py + L_CABO          # o centro da cabeça no desenho local
    # o rastro do golpe: duas cópias claras da cabeça, um pouco antes, sem contorno
    if GOLPE[f]:
        # riscos de velocidade: arcos em volta do pivô, atrás da cabeça (no sentido de onde ela veio)
        dp = np.hypot(X - px, Y - py)
        ap = np.degrees(np.arctan2(-(X - px), (Y - py)))        # o mesmo ângulo do cabo (horário a partir de baixo)
        ap = np.where(ap < 0, ap + 360, ap)
        for r_, (a0, a1), al in ((L_CABO - 5.5, (4, 16), 0.5), (L_CABO, (4, 24), 0.7), (L_CABO + 5.5, (4, 18), 0.5)):
            risco = (np.abs(dp - r_) < 0.5) & (ap > ANG_M[f] + a0) & (ap < ANG_M[f] + a1)
            qd.veu(risco, BRANCO_QUENTE, al, fechado=True)
    xs, ys = gira(px, py, ang)
    # sombra da cabeça no tampo do bloco quando está perto
    perto = max(0.0, 1 - (ANG_M[f] - A_BATE) / 22)
    if perto > 0:
        cx_s = px - L_CABO * math.sin(ang) + 1.5
        ms, _ = elipse(cx_s, BY + afunda + 0.5, 6.5, 1.6)
        tampo = np.isin(qd.parte, [qd.partes["bloco_tampo"]])
        qd.mistura(ms & tampo, (40, 22, 14), 0.4 * perto)
    # o cabo torneado (do colar junto da cabeça até o botão da ponta)
    def perfil_cabo(yy):
        t = (yy - py) / (L_CABO - 3.0)                 # 0 no pivô, 1 junto da cabeça
        return 1.05 + 0.25 * t + 0.55 * np.exp(-((yy - (hy - 4.6)) / 0.8) ** 2) \
            + 0.9 * np.exp(-((yy - (py - 1.8)) / 1.2) ** 2) + 0.35 * np.exp(-((yy - (py + 3.0)) / 0.7) ** 2)
    m, nn = torno(px, py - 3.6, hy - 2.8, perfil_cabo, xs, ys)
    nn = gira_n(nn, ang)
    veio = 0.05 * np.sin(ys * 1.5 + GRAO_A * 2.5)
    qd.pinta("cabo", m, tom(NOGUEIRA, ilumina(nn, 0.2, esp=0.5, dureza=10) * 0.95 + 0.06 + veio), NOGUEIRA[0])
    # a cabeça: um cilindro deitado, com as pontas arredondadas, duas cintas de latão e o tampo de bater
    def perfil_cab(t):
        return 3.1 - 0.25 * (np.abs(t) > 5.6) - 0.6 * (np.abs(t) > 6.4)
    lx = xs - hx
    ry_ = perfil_cab(lx)
    w = (ys - hy) / ry_
    cab = (np.abs(lx) <= 7.0) & (np.abs(w) <= 1)
    ncab = gira_n(norm(np.zeros((Q, Q)) + 0.25 * np.sign(lx) * (np.abs(lx) > 5.6), w,
                       np.sqrt(np.clip(1 - w * w, 0, 1)) + 0.05), ang)
    veio_c = 0.06 * np.sin(lx * 1.4 + GRAO_A * 2.0) + 0.03 * GRAO_B
    cinta = (np.abs(np.abs(lx) - 3.9) < 0.75)
    qd.pinta("cabeca", cab, tom(NOGUEIRA, ilumina(ncab, 0.2, esp=0.6, dureza=10) * 0.95 + 0.04 + veio_c), NOGUEIRA[0])
    qd.pinta("cinta", cab & cinta, tom(LATAO, ilumina(ncab, 0.18, esp=0.5, dureza=10) * 0.85 + 0.15 * pulso), LATAO[0])
    # a face de bater (a ponta de baixo, que encosta no bloco): um friso mais escuro
    qd.pinta("cabeca", cab & (np.abs(lx) > 6.4), tom(NOGUEIRA, ilumina(ncab, 0.2) * 0.7), NOGUEIRA[0], borda=False)
    # o colar de latão onde o cabo entra na cabeça
    m, nn = torno(px, hy - 4.0, hy - 2.6, lambda yy: np.full_like(yy, 1.7), xs, ys)
    qd.pinta("colar", m, tom(LATAO, ilumina(gira_n(nn, ang), 0.2, esp=1.0, dureza=6)), LATAO[0])
    # o botão da ponta do cabo (fica perto do pivô, fora da mão)
    m, nn = elipse(px, py - 3.4, 1.6, 1.4, xs, ys)
    qd.pinta("botao", m, tom(NOGUEIRA, ilumina(gira_n(nn, ang), 0.25, esp=0.6, dureza=6) + 0.1), NOGUEIRA[0])

    # --- o pulso da batida: halo dourado em volta do ponto, anel de luz que abre no tampo e a poeira dos lados
    if idade is not None:
        cx = px - L_CABO * math.sin(math.radians(A_BATE))
        cy = BY + 0.5
        brilho(qd, cx, cy - 1, 10 + 4 * idade, LUZ_QUENTE, 0.75 * pulso, degraus=3, sy=0.7)
        r = 7.0 + 3.5 * idade
        ring = (np.abs(np.hypot((X - cx) / 1.0, (Y - cy) / 0.33) - r) < 0.75) & (qd.a < 0.999)
        if idade == 2:
            ring &= (np.floor(X / 2) % 2 == 0)
        qd.veu(ring, BRANCO_QUENTE if idade == 0 else LUZ_QUENTE, 0.85 * pulso + 0.1, fechado=True)
        # a poeira: grãos que correm para fora e sobem um pouco
        rng = np.random.default_rng(7)
        for k in range(8):
            lado = -1 if k % 2 == 0 else 1
            vx = lado * (3.0 + rng.uniform(0, 3.0))
            vy = -rng.uniform(1.0, 3.0)
            gx = cx + lado * 8 + vx * (idade + 0.6)
            gy = cy - 0.5 + vy * (idade + 0.6) + 0.8 * (idade + 0.6) ** 2
            grao = (np.abs(X - (math.floor(gx) + 0.5)) < 0.5) & (np.abs(Y - (math.floor(gy) + 0.5)) < 0.5)
            cor = (236, 212, 166) if k % 3 else LUZ_QUENTE
            qd.veu(grao & (qd.a < 0.999), cor, 1.0 - 0.3 * idade, fechado=False)
        if idade == 0:
            # risquinhos de impacto em cima do ponto
            for dxr, dyr in ((-6, -4), (0, -6), (6, -4)):
                rr2 = segmento(cx + dxr * 0.75, cy - 5 + dyr * 0.35, cx + dxr, cy - 5 + dyr * 0.75, 0.5)[0]
                qd.veu(rr2 & (qd.a < 0.999), LUZ_QUENTE, 0.9, fechado=True)
    return qd.fecha()


ENFEITES = {
    "transferidor": (transferidor, "centro",
                     "Transferidor de latão em meia-lua (marcas gravadas sem número, janela vazada, régua com dois "
                     "rebites) com o braço de aço: varre do zero até um ângulo, passa um pouco, assenta e para; o arco "
                     "medido acende (fio de luz, arquinho do ângulo e faísca na ponta) e o braço volta ao zero."),
    "cofre": (cofre, "centro",
              "Cofre pequeno de ferro verde-garrafa com filete de ouro, pés de latão e plaquinha sem letra: o segredo "
              "redondo gira para a direita, para a esquerda e volta, a maçaneta de três raios gira, o estalo solta uma "
              "faísca e a porta destrava, abrindo uma fresta de luz dourada; depois fecha."),
    "martelo": (martelo, "centro",
                "Martelo de juiz de nogueira com cintas de latão batendo no bloco redondo de nogueira: duas batidas "
                "por volta, cada uma com o rastro do golpe, o bloco afundando 1 px, o pulso de luz dourada e a poeira "
                "correndo pelos lados."),
}


def folha_de(nome: str) -> np.ndarray:
    fn = ENFEITES[nome][0]
    return np.concatenate([fn(k) for k in range(NQ)], axis=1)


def previa(pasta: Path, folhas: dict[str, np.ndarray]) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    fundos = [(246, 238, 219), (14, 22, 26)]
    nomes = list(folhas)
    e2 = 5
    cont = Image.new("RGB", (NQ * Q * e2, len(nomes) * 2 * Q * e2), (0, 0, 0))
    for i, n in enumerate(nomes):
        for j, fundo in enumerate(fundos):
            base = Image.new("RGBA", (NQ * Q, Q), (*fundo, 255))
            base.alpha_composite(Image.fromarray(folhas[n]))
            cont.paste(base.convert("RGB").resize((NQ * Q * e2, Q * e2), Image.NEAREST), (0, (2 * i + j) * Q * e2))
    cont.save(pasta / "enfeites-d-quadros.png")
    quadros = []
    for k in range(NQ):
        tela = Image.new("RGBA", (len(nomes) * (Q + 4) * e2, 2 * (Q + 4) * e2), (0, 0, 0, 255))
        for j, fundo in enumerate(fundos):
            tela.paste(Image.new("RGBA", (tela.width, (Q + 4) * e2), (*fundo, 255)), (0, j * (Q + 4) * e2))
            for i, n in enumerate(nomes):
                q = Image.fromarray(folhas[n][:, k * Q:(k + 1) * Q]).resize((Q * e2, Q * e2), Image.NEAREST)
                tela.alpha_composite(q, (2 * e2 + i * (Q + 4) * e2, 2 * e2 + j * (Q + 4) * e2))
        quadros.append(tela.convert("RGB"))
    quadros[0].save(pasta / "enfeites-d-previa.gif", save_all=True, append_images=quadros[1:], duration=1000 // FPS,
                    loop=0)


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    folhas = {}
    manifesto = {}
    for nome, (fn, ancora, desc) in ENFEITES.items():
        folhas[nome] = folha_de(nome)
        Image.fromarray(folhas[nome]).save(SAIDA / f"{nome}.png", optimize=True)
        manifesto[nome] = {"arquivo": f"/pixel/enfeites/{nome}.png", "quadro": [Q, Q], "quadros": NQ, "fps": FPS,
                           "ancora": ancora, "descricao": desc}
    (SAIDA / "enfeites-d.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", "utf-8")
    if "--previa" in sys.argv:
        previa(Path(sys.argv[sys.argv.index("--previa") + 1]), folhas)
    print("ok:", ", ".join(manifesto))


if __name__ == "__main__":
    main()
