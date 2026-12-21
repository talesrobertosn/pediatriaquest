"""Enfeites animados HD-2D, lote A (09/12/2026): seis objetos pequenos para entrar dentro das cenas dos vídeos e, depois,
em outras partes do site, ao lado da coruja (quadros de 44 x 32 ampliados 5x).

Cada enfeite tem 16 quadros de 48 x 48 (laço de 2 s a 8 qps), fundo transparente, contorno escuro de 1 px (como a
coruja), luz de cima e da esquerda e 5 a 7 tons por material. Tudo é pintado por função: cada pixel sabe de que
material é, para onde a superfície aponta (normal) e quanta luz recebe; a cor sai da rampa do material, com um
pontilhado leve (Bayer 4x4) entre os tons. A borda entre uma peça e outra que passa na frente dela escurece no tom mais
escuro da peça de trás, e a silhueta toda ganha a tinta escura por fora, para ler sobre creme e sobre cenário escuro.

  relogio      relógio de parede de nogueira entalhada, mostrador de marfim com algarismos romanos, ponteiro grande
               dando a volta e o pêndulo de latão balançando atrás do vidro
  ampulheta    ampulheta de madeira torneada (três colunas) e vidro; a areia cai num fio, o monte de baixo cresce e
               no fim dos 16 quadros ela volta ao início
  sino         sineta de alarme vermelha com faixas de latão num suporte de ferro batido; balança, o badalo bate, as
               ondas de som saem do lado da batida e o brilho vermelho pulsa (e tinge o ferro)
  cronometro   relógio de bolso de ouro aberto (tampa com gravação), corrente de elos, o ponteiro de segundos corre
               e um reflexo atravessa o vidro
  calendario   bloco de calendário de parede pendurado num prego, com argolas; a folha de 30 de novembro enrola de
               baixo para cima (começa pelo canto), passa pelas argolas e some atrás, revelando 1.º de dezembro; na
               volta do laço o bloco recomeça em 30 de novembro (como a ampulheta)
  vela         vela num castiçal de latão com alça; chama viva, cera escorrendo (uma gota nova a cada volta) e o halo
               quente que oscila e ilumina a cera e o latão

Saída: public/pixel/enfeites/<nome>.png (16 quadros numa linha, 768 x 48) e public/pixel/enfeites/enfeites-a.json.
Prévia ampliada 5x sobre creme e sobre escuro: python3 scripts/sprites/enfeites_a.py --previa PASTA
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "public/pixel/enfeites"
Q, NQ, FPS = 48, 16, 8
Y, X = np.mgrid[0:Q, 0:Q].astype(float) + 0.5
TINTA = np.array([27, 18, 8], float)        # a tinta do mundo HD-2D (DESIGN.md), a mesma do contorno da coruja
TINTA_FERRO = np.array([14, 14, 20], float)
LUZ = np.array([-0.5, -0.72, 0.78])
LUZ = LUZ / np.linalg.norm(LUZ)
MEIO = (LUZ + np.array([0, 0, 1.0]))
MEIO = MEIO / np.linalg.norm(MEIO)
BAYER = (np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) + 0.5) / 16


def rampa(*cores):
    return np.array(cores, float)


# Rampas, do mais escuro ao mais claro, com o matiz girando (sombra fria e roxa, luz quente)
NOGUEIRA = rampa((34, 18, 16), (58, 30, 20), (86, 46, 26), (116, 66, 34), (148, 90, 46), (180, 120, 64), (210, 156, 96))
CARVALHO = rampa((46, 26, 18), (78, 46, 24), (112, 70, 34), (148, 100, 50), (182, 134, 72), (214, 172, 108), (236, 206, 148))
LATAO = rampa((52, 30, 16), (98, 60, 20), (150, 102, 30), (198, 148, 50), (232, 194, 92), (250, 230, 156), (255, 250, 222))
OURO = rampa((60, 30, 14), (112, 66, 18), (170, 116, 30), (218, 166, 50), (244, 206, 96), (255, 238, 166), (255, 255, 232))
MARFIM = rampa((112, 92, 78), (156, 136, 112), (196, 178, 146), (224, 210, 178), (242, 232, 206), (252, 248, 232))
FERRO = rampa((22, 22, 30), (38, 40, 52), (58, 62, 76), (84, 90, 104), (118, 126, 140), (164, 172, 184), (206, 212, 220))
AZULADO = rampa((14, 16, 30), (28, 34, 62), (48, 60, 100), (80, 98, 146))   # aço azulado dos ponteiros
VERMELHO = rampa((54, 10, 18), (96, 18, 24), (142, 30, 30), (188, 46, 38), (222, 80, 56), (246, 136, 104), (255, 206, 184))
AREIA = rampa((104, 62, 34), (150, 98, 50), (196, 142, 76), (226, 184, 112), (244, 218, 158), (254, 242, 206))
PAPEL = rampa((118, 108, 104), (168, 158, 148), (206, 198, 184), (230, 224, 210), (244, 240, 228), (254, 252, 244))
CERA = rampa((128, 90, 74), (178, 132, 104), (216, 176, 138), (238, 212, 174), (250, 234, 206), (255, 248, 230))
ESMALTE = rampa((120, 120, 132), (168, 168, 176), (206, 206, 210), (230, 228, 226), (246, 244, 238), (255, 255, 252))
VERDETE = rampa((10, 36, 34), (14, 62, 58), (20, 101, 94), (40, 136, 124), (86, 176, 156), (150, 214, 190))


def ruido(semente: int, passo: int = 6) -> np.ndarray:
    """Ruído liso 48 x 48 (grade aleatória ampliada com interpolação), entre -1 e 1."""
    rng = np.random.default_rng(semente)
    g = rng.uniform(-1, 1, (Q // passo + 2, Q // passo + 2))
    gy, gx = (Y - 0.5) / passo, (X - 0.5) / passo
    i, j = gy.astype(int), gx.astype(int)
    fy, fx = gy - i, gx - j
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (g[i, j] * (1 - fx) * (1 - fy) + g[i, j + 1] * fx * (1 - fy) + g[i + 1, j] * (1 - fx) * fy
            + g[i + 1, j + 1] * fx * fy)


GRAO_A, GRAO_B, MANCHA = ruido(11, 5), ruido(23, 3), ruido(37, 4)
SAL = np.random.default_rng(51).uniform(0, 1, (Q, Q))   # pintinhas fixas (desgaste, poeira)


def norm(nx, ny, nz):
    m = np.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9
    return nx / m, ny / m, nz / m


def ilumina(n, amb=0.2, esp=0.0, dureza=24, difusa=1.0):
    nx, ny, nz = n
    d = np.clip(nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2], 0, 1)
    v = amb + (1 - amb) * d * difusa
    if esp:
        h = np.clip(nx * MEIO[0] + ny * MEIO[1] + nz * MEIO[2], 0, 1)
        v = v + esp * h ** dureza
    return v


def tom(r: np.ndarray, v, pontilhado=0.45) -> np.ndarray:
    n = len(r)
    v = np.broadcast_to(np.asarray(v, float), (Q, Q))
    t = np.clip(v, 0, 1) * (n - 1) + (BAYER[(Y - 0.5).astype(int) % 4, (X - 0.5).astype(int) % 4] - 0.5) * pontilhado
    return r[np.clip(np.round(t), 0, n - 1).astype(int)]


# --------------------------------------------------------------------------------------------- formas com normal

def plano():
    return np.zeros((Q, Q)), np.zeros((Q, Q)), np.ones((Q, Q))


def elipse(cx, cy, rx, ry, xs=None, ys=None):
    """Elipsoide visto de frente: máscara e normal de domo."""
    xs = X if xs is None else xs
    ys = Y if ys is None else ys
    u, w = (xs - cx) / rx, (ys - cy) / ry
    d = u * u + w * w
    nz = np.sqrt(np.clip(1 - d, 0, 1))
    return d <= 1, norm(u, w, nz + 0.15)


def anel(cx, cy, r0, r1, sx=1.0, sy=1.0, xs=None, ys=None):
    """Toro visto de frente (aro, argola, elo)."""
    xs = X if xs is None else xs
    ys = Y if ys is None else ys
    u, w = (xs - cx) / sx, (ys - cy) / sy
    rho = np.hypot(u, w) + 1e-9
    rc, hw = (r0 + r1) / 2, (r1 - r0) / 2
    t = (rho - rc) / hw
    m = np.abs(t) <= 1
    return m, norm(u / rho * t, w / rho * t, np.sqrt(np.clip(1 - t * t, 0, 1)) + 0.05)


def torno(cx, y0, y1, raio, xs=None, ys=None):
    """Peça torneada vertical: raio(y) dá o perfil. Normal de cilindro com a inclinação do perfil."""
    xs = X if xs is None else xs
    ys = Y if ys is None else ys
    r = np.maximum(raio(ys), 1e-3)
    dr = (raio(ys + 0.5) - raio(ys - 0.5))
    u = (xs - cx) / r
    m = (ys >= y0) & (ys < y1) & (np.abs(u) <= 1)
    nz = np.sqrt(np.clip(1 - u * u, 0, 1))
    return m, norm(u, -dr * nz * 0.9, nz + 0.05)


def caixa(x0, y0, x1, y1, chanfro=1, xs=None, ys=None):
    """Retângulo com chanfro: as bordas viram para fora (pegam ou perdem luz)."""
    xs = X if xs is None else xs
    ys = Y if ys is None else ys
    m = (xs >= x0) & (xs < x1 + 1) & (ys >= y0) & (ys < y1 + 1)
    nx, ny, nz = np.zeros((Q, Q)), np.zeros((Q, Q)), np.ones((Q, Q))
    nx = np.where(xs < x0 + chanfro, -0.7, nx)
    nx = np.where(xs >= x1 + 1 - chanfro, 0.7, nx)
    ny = np.where(ys < y0 + chanfro, -0.7, ny)
    ny = np.where(ys >= y1 + 1 - chanfro, 0.7, ny)
    return m, norm(nx, ny, nz)


def segmento(x0, y0, x1, y1, larg=0.55, xs=None, ys=None):
    xs = X if xs is None else xs
    ys = Y if ys is None else ys
    dx, dy = x1 - x0, y1 - y0
    L2 = dx * dx + dy * dy + 1e-9
    t = np.clip(((xs - x0) * dx + (ys - y0) * dy) / L2, 0, 1)
    d = np.hypot(xs - (x0 + t * dx), ys - (y0 + t * dy))
    return d <= larg, t


def gira(px, py, ang):
    """Coordenadas locais de uma peça girada de `ang` (radianos, horário) em volta de (px, py)."""
    c, s = math.cos(ang), math.sin(ang)
    dx, dy = X - px, Y - py
    return px + c * dx + s * dy, py - s * dx + c * dy


def gira_n(n, ang):
    c, s = math.cos(ang), math.sin(ang)
    return n[0] * c - n[1] * s, n[0] * s + n[1] * c, n[2]


# --------------------------------------------------------------------------------------------- o quadro

class Quadro:
    def __init__(self):
        self.rgb = np.zeros((Q, Q, 3))
        self.a = np.zeros((Q, Q))
        self.parte = np.full((Q, Q), -1)
        self.esc = np.zeros((Q, Q, 3))
        self.tinta = np.zeros((Q, Q, 3))
        self.contorna = np.zeros((Q, Q), bool)
        self.borda = np.zeros((Q, Q), bool)
        self.fechado = np.zeros((Q, Q), bool)
        self.partes: dict[str, int] = {}

    def pinta(self, nome, m, cor, escuro=None, tinta=TINTA, contorna=True, borda=True):
        if nome not in self.partes:
            self.partes[nome] = len(self.partes)
        m = np.asarray(m, bool)
        cor = np.broadcast_to(np.asarray(cor, float), (Q, Q, 3))
        self.rgb[m] = cor[m]
        self.a[m] = 1
        self.parte[m] = self.partes[nome]
        if escuro is None:
            self.esc[m] = cor[m] * 0.55
        else:
            self.esc[m] = np.broadcast_to(np.asarray(escuro, float), (Q, Q, 3))[m]
        self.tinta[m] = tinta
        self.contorna[m] = contorna
        self.borda[m] = borda
        self.fechado[m] = False

    def veu(self, m, cor, alfa, fechado=False):
        """Camada translúcida (vidro, brilho, halo) por cima do que já está pintado."""
        m = np.asarray(m, bool)
        al = np.where(m, np.broadcast_to(np.asarray(alfa, float), (Q, Q)), 0)
        cor = np.broadcast_to(np.asarray(cor, float), (Q, Q, 3))
        sai = al + self.a * (1 - al)
        mix = (cor * al[..., None] + self.rgb * (self.a * (1 - al))[..., None]) / np.maximum(sai, 1e-6)[..., None]
        self.rgb = np.where(m[..., None], mix, self.rgb)
        self.a = np.where(m, sai, self.a)
        self.fechado |= m & fechado

    def mistura(self, m, cor, k):
        """Tinge pixels já pintados (luz colorida que bate na peça)."""
        k = np.where(np.asarray(m, bool), np.broadcast_to(np.asarray(k, float), (Q, Q)), 0)[..., None]
        self.rgb = self.rgb * (1 - k) + np.asarray(cor, float) * k

    def fecha(self) -> np.ndarray:
        sol = self.a >= 0.999
        rgb = self.rgb.copy()
        # 1) a peça de trás escurece onde encosta numa peça da frente
        pp = np.pad(self.parte, 1, constant_values=-1)
        ps = np.pad(sol, 1)
        pb = np.pad(self.borda, 1)
        escurece = np.zeros((Q, Q), bool)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            viz = pp[1 + dy:Q + 1 + dy, 1 + dx:Q + 1 + dx]
            escurece |= sol & ps[1 + dy:Q + 1 + dy, 1 + dx:Q + 1 + dx] & pb[1 + dy:Q + 1 + dy, 1 + dx:Q + 1 + dx] \
                & (viz > self.parte)
        rgb[escurece] = self.esc[escurece]
        # 2) o contorno de fora, na tinta da peça vizinha
        a = self.a.copy()
        fora = ~sol & ~self.fechado
        pc = np.pad(sol & self.contorna, 1)
        pt = np.pad(self.tinta, ((1, 1), (1, 1), (0, 0)))
        for dy, dx in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            viz = pc[1 + dy:Q + 1 + dy, 1 + dx:Q + 1 + dx] & fora
            rgb[viz] = pt[1 + dy:Q + 1 + dy, 1 + dx:Q + 1 + dx][viz]
            a[viz] = 1
            fora &= ~viz
        out = np.zeros((Q, Q, 4), np.uint8)
        out[..., :3] = np.clip(np.round(rgb), 0, 255)
        out[..., 3] = np.clip(np.round(a * 255), 0, 255)
        out[out[..., 3] == 0] = 0
        return out


def desenho(qd: Quadro, nome, y0, x0, arte: str, cores: dict, **kw):
    """Carimba letras ('.' transparente) como uma parte sólida: usado para algarismos e letreiros."""
    linhas = arte.strip("\n").split("\n")
    for ch, cor in cores.items():
        m = np.zeros((Q, Q), bool)
        for dy, ln in enumerate(linhas):
            for dx, c in enumerate(ln):
                if c == ch and 0 <= y0 + dy < Q and 0 <= x0 + dx < Q:
                    m[y0 + dy, x0 + dx] = True
        if m.any():
            qd.pinta(nome, m, cor, **kw)


def halo(qd: Quadro, cx, cy, raio, cor, forca, degraus=4, sy=1.0):
    """Halo de luz em degraus (anéis de alfa fixo, com pontilhado na passagem), como a luz das cenas."""
    d = np.hypot(X - cx, (Y - cy) / sy) / raio
    borda = np.clip(np.minimum.reduce([X, Q - X, Y, Q - Y]) / 5.0, 0, 1)      # nunca corta na borda do quadro
    v = np.clip(1 - d, 0, 1) ** 1.1 * borda * degraus
    v = np.floor(v + (BAYER[(Y - 0.5).astype(int) % 4, (X - 0.5).astype(int) % 4] - 0.5) * 0.9) / degraus
    v = np.clip(v, 0, 1) * forca
    qd.veu(v > 0.003, cor, v)


def ciclo(f, k=1.0, fase=0.0):
    return math.sin(2 * math.pi * (f / NQ) * k + fase)


# ============================================================================================ 1. relógio de parede

ROMANOS = {
    "XII": "x.x.x.x\n.x..x.x\nx.x.x.x",
    "III": "x.x.x\nx.x.x\nx.x.x",
    "VI": "x.x.x\nx.x.x\n.x..x",
    "IX": "x.x.x\nx..x.\nx.x.x",
}


def relogio(f: int) -> np.ndarray:
    qd = Quadro()
    cx, cy = 24.0, 17.5
    grao = 0.06 * np.sin(X * 1.9 + 3.2 * GRAO_A) + 0.04 * GRAO_B
    grao_h = 0.06 * np.sin(Y * 1.7 + 3.0 * GRAO_A) + 0.04 * GRAO_B

    # --- caixa de baixo (a do pêndulo), com a janela de vidro
    m, n = caixa(15, 29, 32, 41, chanfro=1)
    qd.pinta("tronco", m, tom(NOGUEIRA, ilumina(n, 0.28) - 0.04 + grao), NOGUEIRA[0])
    janela = (X >= 18) & (X < 30) & (Y >= 31) & (Y < 40)
    topo_j = np.hypot((X - 24) / 6.0, (Y - 33.5) / 2.6) <= 1
    janela &= (Y >= 33.5) | topo_j                         # janela em arco
    qd.pinta("fundo", janela, tom(NOGUEIRA, 0.08 + 0.12 * (Y - 31) / 9 + 0.05 * GRAO_A), NOGUEIRA[0], borda=False)
    # pêndulo de latão: haste e disco, balançando em volta do pivô escondido atrás do mostrador
    ang = math.radians(11) * math.sin(2 * math.pi * f / NQ)
    px, py = 24.0, 23.0
    xs, ys = gira(px, py, ang)
    bob_y = 37.2
    # sombra do pêndulo no fundo da caixa (deslocada para baixo e para a direita)
    xs2, ys2 = gira(px, py - 1, ang)
    som = ((np.abs(xs2 - px - 1) < 0.6) & (ys2 < bob_y)) | (np.hypot(xs2 - px - 1, ys2 - bob_y - 1) < 2.8)
    qd.pinta("fundo", som & janela, NOGUEIRA[0], NOGUEIRA[0], borda=False)
    haste = (np.abs(xs - px) < 0.55) & (ys > 29) & (ys < bob_y - 2) & janela
    qd.pinta("pendulo", haste, np.where((X < 24 + 11 * ang)[..., None], LATAO[4], LATAO[3]), LATAO[0], borda=False)
    m, nn = elipse(px, bob_y, 2.6, 2.6, xs, ys)
    nn = gira_n(nn, ang)
    qd.pinta("pendulo", m & janela, tom(LATAO, ilumina(nn, 0.18, esp=0.9, dureza=10)), LATAO[0])
    anel_b = anel(px, bob_y, 0.9, 1.9, xs=xs, ys=ys)[0]
    qd.pinta("pendulo", anel_b & janela & (ys > bob_y + 0.4), tom(LATAO, 0.35), LATAO[0])     # o friso do disco
    # vidro com reflexo em diagonal
    qd.veu(janela, (190, 220, 230), 0.1, fechado=True)
    s = X + Y * 0.7
    qd.veu(janela & (((s > 41) & (s < 42.6)) | ((s > 44) & (s < 44.9))), (240, 250, 255), 0.5, fechado=True)
    # moldura da janela entalhada
    aro = ((X >= 17) & (X < 31) & (Y >= 30) & (Y < 41)) & ~janela
    aro &= (np.hypot((X - 24) / 7.0, (Y - 33.5) / 3.6) <= 1) | (Y >= 33.5)
    va = np.where((X < 22) & (Y < 36), 0.82, np.where((X > 26) | (Y > 38), 0.32, 0.58))
    qd.pinta("aro", aro, tom(NOGUEIRA, va + grao_h * 0.5), NOGUEIRA[0])
    # pilastras com caneluras dos dois lados
    for xf, luz in ((16, 0.62), (31, 0.36)):
        m = (X >= xf) & (X < xf + 1) & (Y >= 31) & (Y < 40)
        qd.pinta("pilastra", m, tom(NOGUEIRA, luz - 0.12 * ((Y.astype(int)) % 3 == 0)), NOGUEIRA[0])
    # pé em dois degraus de moldura e a gota torneada embaixo
    m, n = caixa(13, 41, 34, 42, chanfro=1)
    qd.pinta("pe", m, tom(NOGUEIRA, ilumina(n, 0.3) + 0.1 + grao * 0.6), NOGUEIRA[0])
    m, n = caixa(16, 43, 31, 43, chanfro=0)
    qd.pinta("pe2", m, tom(NOGUEIRA, np.where(X < 20, 0.55, 0.3)), NOGUEIRA[0])
    m, n = torno(24, 44, 46.6, lambda y: 2.3 - 0.75 * (y - 44))
    qd.pinta("gota", m, tom(LATAO, ilumina(n, 0.2, esp=0.8, dureza=8)), LATAO[0])

    # --- a cabeça (caixa do mostrador)
    m, n = caixa(8, 6, 39, 30, chanfro=2)
    qd.pinta("cabeca", m, tom(NOGUEIRA, ilumina(n, 0.26) + grao + 0.05 * MANCHA - 0.08 * (SAL > 0.96)), NOGUEIRA[0])
    friso = caixa(10, 8, 37, 28, chanfro=0)[0] & ~caixa(11, 9, 36, 27, chanfro=0)[0]
    luz_friso = np.where((X < 11) | (Y < 9), 0.14, 0.7)
    qd.pinta("cabeca", friso, tom(NOGUEIRA, luz_friso), NOGUEIRA[0])
    # cantos do quadro com florzinhas de latão
    for (rx, ry) in ((12.5, 10.5), (35.5, 10.5), (12.5, 25.5), (35.5, 25.5)):
        m, nn = elipse(rx, ry, 1.35, 1.35)
        qd.pinta("rebite", m, tom(LATAO, ilumina(nn, 0.2, esp=1.0, dureza=6)), LATAO[0])
    # frontão: arco entalhado com sulco, volutas nas pontas, florão e pinha de latão
    arco = (((X - 24) / 15.0) ** 2 + ((Y - 7.0) / 6.0) ** 2 <= 1) & (Y < 7)
    u = (X - 24) / 15.0
    nfr = norm(u * 0.7, -np.sqrt(np.clip(1 - u * u, 0, 1)) * 0.5 - 0.2, np.ones((Q, Q)))
    qd.pinta("frontao", arco, tom(NOGUEIRA, ilumina(nfr, 0.3) + grao), NOGUEIRA[0])
    sulco = arco & ((((X - 24) / 12.4) ** 2 + ((Y - 7.0) / 3.9) ** 2) > 1) & \
        ((((X - 24) / 13.5) ** 2 + ((Y - 7.0) / 4.8) ** 2) <= 1)
    qd.pinta("frontao", sulco, tom(NOGUEIRA, np.where(X < 24, 0.1, 0.3)), NOGUEIRA[0])
    for vx in (9.6, 38.4):
        m, nn = elipse(vx, 5.6, 2.3, 2.3)
        qd.pinta("voluta", m, tom(NOGUEIRA, ilumina(nn, 0.25) + 0.08), NOGUEIRA[0])
        m, _ = anel(vx, 5.6, 0.3, 1.2)
        qd.pinta("voluta", m & (Y > 5.2), tom(NOGUEIRA, 0.15), NOGUEIRA[0])
    m, nn = elipse(24, 3.4, 2.4, 2.0)
    qd.pinta("florao", m, tom(LATAO, ilumina(nn, 0.2, esp=1.0, dureza=6)), LATAO[0])
    qd.pinta("florao", (np.abs(X - 24) < 0.5) & (np.abs(Y - 3.5) < 0.5), LATAO[1], LATAO[0])
    qd.pinta("florao", (np.abs(X - 24) < 0.5) & (np.abs(Y - 1.5) < 0.5), LATAO[5], LATAO[0])

    # --- aro de latão, mostrador de marfim, algarismos e ponteiros
    m, nn = anel(cx, cy, 8.7, 11.3)
    serr = (np.floor(np.arctan2(Y - cy, X - cx) * 9) % 2 == 0) & (np.hypot(X - cx, Y - cy) > 10.6)
    qd.pinta("aro_latao", m, tom(LATAO, ilumina(nn, 0.16, esp=0.9, dureza=12) + 0.04 * GRAO_B - 0.12 * serr),
             LATAO[0])
    rr = np.hypot(X - cx, Y - cy)
    face = rr < 8.9
    vf = 0.93 - 0.55 * np.clip((rr - 6.8) / 2.0, 0, 1) * np.clip(((cx - X) + (cy - Y)) / 9 + 0.6, 0, 1) \
        - 0.08 * (MANCHA > 0.55) - 0.1 * (SAL > 0.97)
    qd.pinta("face", face, tom(MARFIM, vf), MARFIM[0])
    for k in range(12):
        if k % 3 == 0:
            continue
        a = 2 * math.pi * k / 12
        mx, my = cx + 6.6 * math.sin(a), cy - 6.6 * math.cos(a)
        qd.pinta("marcas", (np.abs(X - mx) < 0.5) & (np.abs(Y - my) < 0.5), (88, 58, 44), MARFIM[0], borda=False)
    tinta_num = (52, 30, 26)
    desenho(qd, "marcas", 10, 21, ROMANOS["XII"], {"x": tinta_num}, borda=False)
    desenho(qd, "marcas", 16, 28, ROMANOS["III"], {"x": tinta_num}, borda=False)
    desenho(qd, "marcas", 23, 22, ROMANOS["VI"], {"x": tinta_num}, borda=False)
    desenho(qd, "marcas", 16, 16, ROMANOS["IX"], {"x": tinta_num}, borda=False)
    # ponteiro das horas (parado perto das dez) e o grande, que dá a volta inteira no laço
    ah = math.radians(-58)
    m, _ = segmento(cx, cy, cx + 3.8 * math.sin(ah), cy - 3.8 * math.cos(ah), 0.85)
    qd.pinta("ph", m, (36, 26, 34), TINTA)
    am = 2 * math.pi * f / NQ
    ex, ey = cx + 7.3 * math.sin(am), cy - 7.3 * math.cos(am)
    m, t = segmento(cx - 1.5 * math.sin(am), cy + 1.5 * math.cos(am), ex, ey, 0.55)
    qd.pinta("pm", m, np.where((t > 0.82)[..., None], np.array([150, 40, 32.0]), np.array([30, 22, 30.0])), TINTA)
    m, nn = elipse(cx, cy, 1.25, 1.25)
    qd.pinta("eixo", m, tom(LATAO, ilumina(nn, 0.3, esp=1.0, dureza=4)), LATAO[0])
    # o vidro abaulado: um brilho curto em arco no alto à esquerda
    arco_v = (np.abs(rr - 7.4) < 0.5) & (X - cx < -2) & (Y - cy < -2)
    qd.veu(arco_v & face, (255, 255, 250), 0.6, fechado=True)
    return qd.fecha()


# ============================================================================================ 2. ampulheta

def ampulheta(f: int) -> np.ndarray:
    qd = Quadro()
    cx = 24.0
    grao = 0.05 * np.sin(Y * 2.3 + 2.5 * GRAO_A) + 0.04 * GRAO_B

    def vidro_meio(y):
        ys = np.array([9.0, 10.5, 13.0, 16.5, 20.0, 22.4, 23.6, 24.0])
        gs = np.array([9.0, 10.6, 11.0, 9.6, 5.6, 2.4, 1.2, 1.0])
        yy = np.where(y <= 24, y, 48 - y)
        return np.interp(yy, ys, gs)

    # coluna de trás (vista através do vidro, mais apagada)
    perfil = lambda y: 1.25 + 0.75 * (np.exp(-((y - 12.5) / 1.2) ** 2) + np.exp(-((y - 24) / 1.5) ** 2)
                                     + np.exp(-((y - 35.5) / 1.2) ** 2))

    # vidro: miolo translúcido, borda sólida
    g = vidro_meio(Y)
    dentro = (np.abs(X - cx) <= g) & (Y >= 9) & (Y < 39)
    borda_v = dentro & ~((np.abs(X - cx) <= g - 1.0) & (Y >= 9) & (Y < 39))
    miolo = dentro & ~borda_v
    fres = np.clip((np.abs(X - cx) - (g - 3.5)) / 2.5, 0, 1)
    qd.veu(miolo, (196, 226, 236), 0.2 + 0.3 * fres, fechado=True)

    # areia de cima: nível cai, superfície afunda em funil no centro
    t = f / NQ
    nivel = 12.6 + 9.4 * t
    funil = nivel + 1.6 * np.clip(1 - np.abs(X - cx) / 4.5, 0, 1) * (0.3 + t)
    dentro_i = (np.abs(X - cx) <= g - 1.0)
    topo = dentro_i & (Y >= funil) & (Y < 24) & (Y >= 9)
    vt = 0.62 + 0.25 * np.clip((cx - X) / 10, -1, 1) - 0.35 * np.clip((Y - funil) < 1, 0, 1) * 0 \
        - 0.18 * (np.abs(X - cx) > g - 2.2) + 0.06 * (SAL > 0.8) - 0.06 * (SAL < 0.12)
    vt = np.where(Y - funil < 1.0, vt + 0.22, vt)      # a superfície pega luz
    qd.pinta("areia", topo, tom(AREIA, vt), AREIA[0], contorna=False)
    # monte de baixo: camada plana que sobe + cone
    base = 37.6 - 5.6 * t
    pico = 3.2 + 1.2 * t
    cone = base - pico * np.clip(1 - np.abs(X - cx) / (6.5 + 4 * t), 0, 1)
    baixo = dentro_i & (Y >= cone) & (Y >= 24.5) & (Y < 39)
    inclin = np.sign(X - cx)
    vb = 0.6 + 0.28 * (inclin < 0) * (Y - cone < 2.0) - 0.12 * (inclin > 0) * (Y - cone < 2.0) \
        - 0.16 * (np.abs(X - cx) > g - 2.2) + 0.06 * (SAL > 0.8) - 0.06 * (SAL < 0.12) - 0.12 * (Y > 37)
    qd.pinta("areia", baixo, tom(AREIA, vb), AREIA[0], contorna=False)
    # o fio de areia, com grãos que descem quadro a quadro
    topo_monte = base - pico
    fio = (np.abs(X - 23.5) < 0.5) & (Y >= 23) & (Y < topo_monte + 0.6)
    brilho = ((Y.astype(int) + f) % 3 == 0)
    qd.pinta("areia", fio, np.where(brilho[..., None], AREIA[3], AREIA[1]), AREIA[0], contorna=False)
    # respingo: dois grãos pulando no pico
    for k, (dx, dy) in enumerate(((-1, -1), (1, -1))):
        if (f + k) % 2 == 0:
            qd.pinta("areia", (np.abs(X - (23.5 + dx * 1.0)) < 0.5) & (np.abs(Y - (topo_monte + dy + 0.5)) < 0.5),
                     AREIA[4], AREIA[0], contorna=False)
    # vidro por cima da areia: reflexos verticais e a borda
    refl = miolo & (np.abs(X - (cx - g + 2.3)) < 0.5) & (np.abs(Y - 24) > 2.5)
    qd.veu(refl, (255, 255, 255), 0.75, fechado=True)
    refl2 = miolo & (np.abs(X - (cx + g - 2.2)) < 0.5) & ((Y > 12) & (Y < 18) | (Y > 30) & (Y < 35))
    qd.veu(refl2, (230, 245, 255), 0.4, fechado=True)
    vb_ = np.where(X < cx, 0.85, 0.45)
    qd.pinta("vidro", borda_v, tom(rampa((70, 100, 118), (120, 160, 178), (176, 210, 222), (226, 244, 250)), vb_),
             (40, 60, 74))

    # colunas da frente (esquerda e direita), torneadas com contas
    for px in (8.5, 39.5):
        m, n = torno(px, 9, 39, perfil)
        qd.pinta(f"coluna{px}", m, tom(CARVALHO, ilumina(n, 0.22) + grao), CARVALHO[0])
    # golas que seguram o vidro
    for y0 in (8, 38):
        m, n = caixa(14, y0, 33, y0 + 1, chanfro=1)
        qd.pinta(f"gola{y0}", m, tom(CARVALHO, ilumina(n, 0.25) + grao * 0.6), CARVALHO[0])
    # tampos de cima e de baixo, com a face de cima em elipse e a borda boleada
    for (y0, y1) in ((3, 7), (40, 44)):
        m, n = caixa(5, y0, 42, y1, chanfro=1)
        bole = np.where((Y >= y0 + 1) & (Y < y0 + 2), 0.18, 0.0)
        qd.pinta(f"tampo{y0}", m, tom(CARVALHO, ilumina(n, 0.28) + grao + bole - 0.05 * (Y > y1 - 1)), CARVALHO[0])
        frisa = (Y >= y0 + 2) & (Y < y0 + 3) & (X >= 6) & (X < 42)
        qd.pinta(f"tampo{y0}", frisa, tom(CARVALHO, np.where(X < 20, 0.25, 0.15)), CARVALHO[0])
    # pés em bola
    for px in (8.5, 39.5):
        m, nn = elipse(px, 45.6, 2.4, 1.6)
        qd.pinta("pes", m, tom(CARVALHO, ilumina(nn, 0.22) + 0.05), CARVALHO[0])
    # botões de latão no tampo
    for px in (8.5, 39.5):
        m, nn = elipse(px, 1.8, 1.4, 1.2)
        qd.pinta("botao", m, tom(LATAO, ilumina(nn, 0.2, esp=1.0, dureza=6)), LATAO[0])
    return qd.fecha()


# ============================================================================================ 3. sineta de alarme

def sino(f: int) -> np.ndarray:
    qd = Quadro()
    fase = 2 * math.pi * f / NQ
    ang = math.radians(15) * math.sin(fase)
    pulso = (0.5 - 0.5 * math.cos(2 * fase)) ** 1.5      # máximo nas duas batidas (quadros 4 e 12)
    bx, by = 24.0, 7.0                            # pivô
    # brilho vermelho atrás de tudo
    halo(qd, 24 + 5 * math.sin(ang), 24, 16 + 2.5 * pulso, (255, 120, 84), 0.3 + 0.5 * pulso, degraus=3)

    # suporte de ferro: base, colunas, arco e o enfeite em voluta
    m, n = caixa(6, 42, 41, 44, chanfro=1)
    qd.pinta("base", m, tom(FERRO, ilumina(n, 0.3) + 0.05 * GRAO_B), FERRO[0], tinta=TINTA_FERRO)
    for px in (9.0, 38.0):
        m, nn = elipse(px, 45.6, 2.6, 1.6)
        qd.pinta("base", m, tom(FERRO, ilumina(nn, 0.25)), FERRO[0], tinta=TINTA_FERRO)
    perfil = lambda y: 1.2 + 0.6 * np.exp(-((y - 38) / 1.3) ** 2) + 0.4 * np.exp(-((y - 24) / 1.0) ** 2)
    for px in (7.5, 40.5):
        m, n = torno(px, 9, 42, perfil)
        qd.pinta(f"col{px}", m, tom(FERRO, ilumina(n, 0.22, esp=0.5, dureza=10)), FERRO[0], tinta=TINTA_FERRO)
    curva = 9.5 - 5.2 * (1 - ((X - 24) / 16.5) ** 2)
    m = (np.abs(Y - curva) < 1.15) & (np.abs(X - 24) < 17.4)
    vy = (Y - curva)
    qd.pinta("arco", m, tom(FERRO, 0.62 - 0.35 * vy + 0.12 * (X < 24)), FERRO[0], tinta=TINTA_FERRO)
    m, _ = anel(24, 2.6, 0.4, 1.4)
    qd.pinta("voluta", m, tom(FERRO, np.where(X < 24, 0.75, 0.4)), FERRO[0], tinta=TINTA_FERRO)
    for lado in (-1, 1):
        m, _ = anel(24 + lado * 3.1, 3.6, 0.4, 1.3)
        qd.pinta("voluta", m & (Y < 4.0), tom(FERRO, np.where(X < 24, 0.7, 0.42)), FERRO[0], tinta=TINTA_FERRO)

    # a sineta (gira em volta do pivô)
    xs, ys = gira(bx, by, ang)
    # badalo: haste e bola, atrasado em relação ao corpo
    angc = math.radians(9) * math.sin(fase - 1.0)
    xc, yc = gira(bx, by, angc)
    m, _ = segmento(bx, 12, bx, 33.4, 0.5, xc, yc)
    qd.pinta("haste", m, FERRO[3], FERRO[0], tinta=TINTA_FERRO)
    m, nn = elipse(bx, 34.4, 2.2, 2.2, xc, yc)
    qd.pinta("badalo", m, tom(LATAO, ilumina(gira_n(nn, angc), 0.2, esp=1.0, dureza=6)), LATAO[0])
    # interior escuro da boca
    m, _ = elipse(bx, 31.6, 11.6, 2.4, xs, ys)
    qd.pinta("boca", m & (ys > 31.6), VERMELHO[0], VERMELHO[0])
    # corpo vermelho torneado
    def perfil_sino(y):
        s = np.clip((y - 13) / 19.0, 0, 1)
        return 5.8 + 3.0 * s + 3.2 * s ** 5
    m, nn = torno(bx, 13.6, 32, perfil_sino, xs, ys)
    nn = gira_n(nn, ang)
    vcorpo = ilumina(nn, 0.12, esp=1.1, dureza=20) * 0.86 + 0.04 * MANCHA
    qd.pinta("corpo", m, tom(VERMELHO, vcorpo), VERMELHO[0])
    m, nn = elipse(bx, 14.2, 5.8, 2.6, xs, ys)
    nn = gira_n(nn, ang)
    qd.pinta("corpo", m & (ys < 14.4), tom(VERMELHO, ilumina(nn, 0.2, esp=1.0, dureza=12)), VERMELHO[0])
    # faixa de latão no meio e a de baixo (boca)
    for (y0, y1, rr) in ((21.6, 22.8, 0), (30.6, 33.0, 1)):
        m, nn = torno(bx, y0, y1, lambda y: perfil_sino(np.minimum(y, 31.9)) + 0.5 + 0.5 * rr, xs, ys)
        nn = gira_n(nn, ang)
        qd.pinta(f"faixa{y0}", m, tom(LATAO, ilumina(nn, 0.2, esp=1.0, dureza=10)), LATAO[0], borda=bool(rr))
    # rebites na faixa do meio
    for dx in (-5.4, -1.8, 1.8, 5.4):
        m = (np.abs(xs - bx - dx) < 0.5) & (np.abs(ys - 22.2) < 0.5)
        qd.pinta("faixa21.6", m, LATAO[5] if dx < 0 else LATAO[3], LATAO[0], borda=False)
    # coroa e argola de latão no pivô
    m, nn = torno(bx, 10.6, 13.6, lambda y: 1.6 + 0.7 * (y - 10.6), xs, ys)
    qd.pinta("coroa", m, tom(LATAO, ilumina(gira_n(nn, ang), 0.2, esp=1.0, dureza=8)), LATAO[0])
    m, nn = anel(bx, 8.4, 1.0, 2.2, xs=xs, ys=ys)
    qd.pinta("argola", m, tom(LATAO, ilumina(gira_n(nn, ang), 0.2, esp=1.0, dureza=8)), LATAO[0])
    # a sineta acende no pulso (o vermelho esquenta) e o brilho tinge o ferro perto dela
    corpo = np.isin(qd.parte, [qd.partes["corpo"]])
    qd.mistura(corpo, (255, 150, 120), 0.2 * pulso * np.clip(1 - np.hypot(X - 20, Y - 18) / 14, 0, 1))
    # o brilho vermelho tinge o ferro perto da sineta
    perto = np.clip(1 - np.hypot(X - 24, Y - 24) / 22, 0, 1) * (0.15 + 0.25 * pulso)
    ferro = np.isin(qd.parte, [qd.partes[k] for k in qd.partes if k.startswith(("col", "arco", "base"))])
    qd.mistura(ferro, (255, 70, 50), perto)

    # ondas de som: duas batidas por volta (quadros 4 e 12), arcos que se afastam do lado da batida
    for f0, lado in ((4, 1), (12, -1)):
        idade = (f - f0) % NQ
        if idade > 4:
            continue
        for k, extra in enumerate((0.0, 3.0)):
            r = 14.0 + 1.6 * idade + extra
            if r > 21.5:
                continue
            a = np.arctan2(Y - 26, (X - 24) * lado)
            faixa = (np.abs(a) < math.radians(42 - 3 * idade)) & ((X - 24) * lado > 0)
            ext = faixa & (np.abs(np.hypot(X - 24, Y - 26) - r) < 0.5)
            inn = faixa & (np.abs(np.hypot(X - 24, Y - 26) - (r - 1)) < 0.5)
            if idade >= 3:        # a onda velha se desfaz em tracinhos
                corte = (np.floor((a + 1) * 9) % 2 == 0)
                ext &= corte
                inn &= corte
            qd.pinta("onda", ext & (qd.a < 0.999), VERMELHO[2], VERMELHO[0], contorna=False, borda=False)
            qd.pinta("onda", inn & (qd.a < 0.999), LATAO[5] if idade < 3 else LATAO[4], LATAO[0], contorna=False,
                     borda=False)
    return qd.fecha()


# ============================================================================================ 4. relógio de bolso

def cronometro(f: int) -> np.ndarray:
    qd = Quadro()
    cx, cy, R = 26.0, 28.5, 13.0
    # corrente: elos ao longo de uma curva que sai da argola e desce pela direita
    p0, p1, p2, p3 = np.array([28.5, 3.5]), np.array([44.0, 1.0]), np.array([47.5, 22.0]), np.array([43.0, 46.0])
    ts = np.linspace(0, 1, 400)
    pts = ((1 - ts) ** 3)[:, None] * p0 + (3 * (1 - ts) ** 2 * ts)[:, None] * p1 + \
        (3 * (1 - ts) * ts ** 2)[:, None] * p2 + (ts ** 3)[:, None] * p3
    seg = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    brilho_s = (f / NQ) * seg[-1] * 1.4 - 4
    s = 0.0
    k = 0
    while s < seg[-1] - 1:
        i = np.searchsorted(seg, s)
        x, y = pts[i]
        j = min(i + 8, len(pts) - 1)
        tx, ty = pts[j] - pts[max(i - 8, 0)]
        ang = math.atan2(ty, tx)
        perto = abs(s - brilho_s) < 2.5
        if k % 2 == 0:      # elo de frente (argolinha)
            c, sn = math.cos(ang), math.sin(ang)
            u = (X - x) * c + (Y - y) * sn
            w = -(X - x) * sn + (Y - y) * c
            m = ((u / 2.0) ** 2 + (w / 1.35) ** 2 <= 1)
            buraco = ((u / 0.9) ** 2 + (w / 0.5) ** 2 <= 1)
            v = 0.62 + 0.25 * np.clip(-(w * 0.8 + u * 0.3), -1, 1) + (0.35 if perto else 0)
            qd.pinta(f"elo{k}", m & ~buraco, tom(OURO, v), OURO[0])
        else:               # elo de lado (barrinha)
            m, _ = segmento(x - 1.4 * math.cos(ang), y - 1.4 * math.sin(ang), x + 1.4 * math.cos(ang),
                            y + 1.4 * math.sin(ang), 0.5)
            qd.pinta(f"elo{k}", m, OURO[5] if perto else OURO[3], OURO[0])
        s += 2.7
        k += 1
    # pingente (barra em T) no fim da corrente
    m, nn = caixa(40, 45, 46, 46, chanfro=1)
    qd.pinta("tbar", m, tom(OURO, ilumina(nn, 0.25, esp=0.8, dureza=6)), OURO[0])

    # tampa aberta à esquerda (vista por dentro: ouro mais fosco com a gravação em círculos)
    tx, sx = 7.2, 0.42
    m, nn = elipse(tx, cy, 12.4 * sx, 12.4)
    conc = (-nn[0] * 0.6, -nn[1], nn[2])               # por dentro a tampa é côncava
    ang_t = np.arctan2((Y - cy), (X - tx) / sx)
    raio_t = np.hypot((X - tx) / sx, Y - cy)
    raios = (np.floor(ang_t * 5.1) % 2 == 0) & (raio_t > 3.2) & (raio_t < 9.6)    # gravação em raios de sol
    vt = ilumina(conc, 0.22) * 0.85 + 0.12 * raios - 0.1
    qd.pinta("tampa", m, tom(OURO, vt), OURO[0])
    m, _ = elipse(tx, cy, 2.8 * sx * 1.4, 2.8)
    qd.pinta("tampa", m, tom(OURO, 0.78 - 0.3 * (Y > cy)), OURO[0])           # medalhão liso no meio
    m, nn = anel(tx, cy, 10.3, 12.4, sx=sx)
    qd.pinta("tampa_aro", m, tom(OURO, ilumina(nn, 0.2, esp=1.0, dureza=10) + 0.08), OURO[0])
    # dobradiça
    m, nn = torno(12.8, cy - 3, cy + 3, lambda y: np.full_like(y, 1.4))
    qd.pinta("dobradica", m, tom(OURO, ilumina(nn, 0.2, esp=1.0, dureza=6)), OURO[0])

    # argola (bow), coroa serrilhada e haste
    m, nn = anel(cx, 6.8, 2.4, 4.4, sx=1.0, sy=0.85)
    qd.pinta("argola", m, tom(OURO, ilumina(nn, 0.2, esp=1.0, dureza=8)), OURO[0])
    m, nn = torno(cx, 10.2, 13.4, lambda y: np.full_like(y, 2.6))
    serr = ((X - 0.5).astype(int) % 2 == 0)
    qd.pinta("coroa", m, tom(OURO, ilumina(nn, 0.2, esp=0.8, dureza=6) - 0.25 * serr), OURO[0])
    m, nn = torno(cx, 13.4, 16.2, lambda y: np.full_like(y, 1.4))
    qd.pinta("haste", m, tom(OURO, ilumina(nn, 0.2, esp=0.8, dureza=6)), OURO[0])

    # caixa: aro de ouro grosso com serrilha fina e filete interno
    m, nn = anel(cx, cy, R - 2.6, R)
    rr = np.hypot(X - cx, Y - cy)
    qd.pinta("caixa", m, tom(OURO, ilumina(nn, 0.16, esp=1.0, dureza=14) + 0.03 * GRAO_B), OURO[0])
    filete = (np.abs(rr - (R - 2.6)) < 0.5)
    qd.pinta("caixa", filete, tom(OURO, np.where(X + Y < cx + cy, 0.2, 0.7)), OURO[0])
    # mostrador de esmalte
    face = rr < R - 2.8
    sombra = np.clip((rr - (R - 5.2)) / 2.4, 0, 1) * np.clip(((cx - X) + (cy - Y)) / 10 + 0.5, 0, 1)
    qd.pinta("face", face, tom(ESMALTE, 0.66 - 0.45 * sombra + 0.04 * MANCHA), ESMALTE[0])
    # marcas: 12 traços (os de 12, 3, 6 e 9 maiores) e o subdial dos segundos
    for k in range(12):
        a = 2 * math.pi * k / 12
        r0, r1 = (6.6, 9.0) if k % 3 == 0 else (8.0, 9.0)
        m, _ = segmento(cx + r0 * math.sin(a), cy - r0 * math.cos(a), cx + r1 * math.sin(a), cy - r1 * math.cos(a),
                        0.5)
        qd.pinta("marcas", m & face, (40, 34, 40) if k % 3 == 0 else (110, 108, 118), ESMALTE[0], borda=False)
    sub = np.abs(np.hypot(X - cx, Y - (cy + 4.6)) - 2.4) < 0.5
    qd.pinta("marcas", sub, ESMALTE[1], ESMALTE[0], borda=False)
    # ponteiros: horas e minutos parados (10 e 10), segundos de corrida em vermelho dando a volta
    for ang_, comp, larg in ((128, 5.0, 0.8), (-38, 8.2, 0.55)):
        a = math.radians(ang_)
        m, _ = segmento(cx, cy, cx + comp * math.sin(a), cy - comp * math.cos(a), larg)
        qd.pinta(f"p{ang_}", m, AZULADO[1], AZULADO[0])
    a = 2 * math.pi * f / NQ
    m, t = segmento(cx - 2.5 * math.sin(a), cy + 2.5 * math.cos(a), cx + 9.0 * math.sin(a), cy - 9.0 * math.cos(a),
                    0.5)
    qd.pinta("ps", m, VERMELHO[3], VERMELHO[0])
    m, nn = elipse(cx, cy, 1.3, 1.3)
    qd.pinta("eixo", m, tom(OURO, ilumina(nn, 0.25, esp=1.0, dureza=4)), OURO[0])
    # vidro: brilho fixo em arco e o reflexo que atravessa (quadros 3 a 11)
    arco_v = (np.abs(rr - 8.8) < 0.5) & (X - cx < -2) & (Y - cy < -2)
    qd.veu(arco_v & face, (255, 255, 255), 0.75, fechado=True)
    if 3 <= f <= 11:
        pos = -16 + (f - 3) * 4.0
        d = (X - cx) + (Y - cy) - pos
        qd.veu(face & (np.abs(d) < 1.3), (255, 255, 255), 0.7, fechado=True)
        qd.veu(face & (np.abs(d) >= 1.3) & (np.abs(d) < 2.4), (236, 246, 255), 0.35, fechado=True)
        qd.veu(face & (np.abs(d - 3.8) < 0.5), (255, 255, 255), 0.5, fechado=True)
        qd.mistura(np.isin(qd.parte, [qd.partes["caixa"]]) & (np.abs(d) < 2.0), (255, 255, 236), 0.5)
    return qd.fecha()


# ============================================================================================ 5. calendário

PEQ = {
    "N": "x..x\nxx.x\nx.xx\nx..x\nx..x", "O": ".x.\nx.x\nx.x\nx.x\n.x.", "V": "x.x\nx.x\nx.x\nx.x\n.x.",
    "D": "xx.\nx.x\nx.x\nx.x\nxx.", "E": "xxx\nx..\nxx.\nx..\nxxx", "Z": "xxx\n..x\n.x.\nx..\nxxx",
    "S": ".xx\nx..\n.x.\n..x\nxx.", "G": ".xx\nx..\nx.x\nx.x\n.xx", "T": "xxx\n.x.\n.x.\n.x.\n.x.",
    "R": "xx.\nx.x\nxx.\nx.x\nx.x",
}
GRANDE = {
    "3": ".####.\n##..##\n....##\n..###.\n....##\n....##\n##..##\n.####.",
    "0": ".####.\n##..##\n##..##\n##.###\n###.##\n##..##\n##..##\n.####.",
    "1": "..##..\n.###..\n####..\n..##..\n..##..\n..##..\n..##..\n######",
}
PAG_X0, PAG_X1, PAG_Y0, PAG_Y1 = 10, 37, 15, 41      # a folha (colunas e linhas inclusivas)


def _texto(img, y0, x0, txt, fonte, cor, esp=1):
    x = x0
    for ch in txt:
        g = fonte[ch].split("\n")
        for dy, ln in enumerate(g):
            for dx, c in enumerate(ln):
                if c in "x#":
                    img[y0 + dy, x + dx] = cor
        x += len(g[0]) + esp
    return x


def _largura(txt, fonte, esp=1):
    return sum(len(fonte[c].split("\n")[0]) for c in txt) + esp * (len(txt) - 1)


def folha(mes, dia, semana):
    """A folha impressa (só a área da folha) em RGB; -1 é papel, -2 o filete, -3 as linhas de anotação."""
    w, h = PAG_X1 - PAG_X0 + 1, PAG_Y1 - PAG_Y0 + 1
    img = np.full((h, w, 3), -1.0)
    tm = _largura(mes, PEQ)
    _texto(img, 2, (w - tm) // 2, mes, PEQ, VERMELHO[3])
    img[8, 3:w - 3] = -2
    td = _largura(dia, GRANDE, 2)
    _texto(img, 10, (w - td) // 2, dia, GRANDE, (40, 32, 38), 2)
    ts = _largura(semana, PEQ)
    _texto(img, 20, (w - ts) // 2, semana, PEQ, (96, 92, 100))
    return img


FOLHA_A = folha("NOV", "30", "SEG")
FOLHA_B = folha("DEZ", "01", "TER")


def calendario(f: int) -> np.ndarray:
    """A folha de cima enrola de baixo para cima (começa pelo canto direito), passa pelas argolas e some atrás;
    embaixo aparece a do dia seguinte."""
    qd = Quadro()
    pw, ph = PAG_X1 - PAG_X0 + 1, PAG_Y1 - PAG_Y0 + 1
    pcx = (PAG_X0 + PAG_X1 + 1) / 2
    # andamento: 0-1 parada, 2 o canto descola, 3-11 enrola até as argolas, 12 passa por trás, 13-15 a folha nova
    if f <= 1:
        p = 0.0
    elif f == 2:
        p = 0.05
    elif f <= 11:
        s = (f - 2) / 9
        p = 0.05 + 0.95 * (s * s * (3 - 2 * s) * 0.6 + s * 0.4)
    else:
        p = None

    def pinta_folha(nome, img, m, luz):
        u = np.clip((X - PAG_X0).astype(int), 0, pw - 1)
        v = np.clip((Y - PAG_Y0).astype(int), 0, ph - 1)
        t = img[v, u]
        cor = tom(PAPEL, luz + 0.03 * MANCHA - 0.05 * (SAL > 0.95))
        cor = np.where((t[..., 0] >= 0)[..., None], t * np.clip(luz / 0.82, 0.55, 1.1)[..., None], cor)
        cor = np.where((t[..., 0] == -2)[..., None], tom(PAPEL, luz - 0.4), cor)
        qd.pinta(nome, m, cor, PAPEL[1])

    # cordão e prego
    for lado in (-1, 1):
        m, _ = segmento(24, 2.2, 24 + lado * 11, 9.6, 0.5)
        qd.pinta("cordao", m, tom(CARVALHO, 0.6 if lado < 0 else 0.4), CARVALHO[0])
    m, nn = elipse(24, 2.0, 1.6, 1.4)
    qd.pinta("prego", m, tom(FERRO, ilumina(nn, 0.25, esp=1.0, dureza=6)), FERRO[0], tinta=TINTA_FERRO)
    # o rolo passando por trás do cabeçalho (só a parte de cima aparece)
    if f == 12:
        m = (np.abs(Y - 9.2) <= 1.6) & (X >= PAG_X0 + 1) & (X < PAG_X1)
        ny = (Y - 9.2) / 1.8
        qd.pinta("rolo_tras", m, tom(PAPEL, ilumina(norm(0 * ny, ny, np.sqrt(np.clip(1 - ny * ny, 0, 1))), 0.3) * 0.9),
                 PAPEL[0])

    # prancha de madeira com o fundo forrado de verdete
    m, n = caixa(7, 10, 40, 45, chanfro=1)
    qd.pinta("prancha", m, tom(NOGUEIRA, ilumina(n, 0.28) + 0.06 * np.sin(X * 1.9 + 3 * GRAO_A)), NOGUEIRA[0])
    m, n = caixa(8, 11, 39, 44, chanfro=0)
    qd.pinta("forro", m, tom(VERDETE, 0.42 + 0.08 * GRAO_B - 0.14 * (Y > 42) + 0.1 * (X < 10)), VERDETE[0])
    # espessura do bloco (bordas das folhas embaixo)
    for k, yy in enumerate((42, 43)):
        mm = (Y >= yy) & (Y < yy + 1) & (X >= PAG_X0 + k) & (X < PAG_X1 + 1 - k)
        qd.pinta("bloco", mm, tom(PAPEL, 0.55 - 0.2 * k + 0.12 * ((X.astype(int) + k) % 3 == 0)), PAPEL[0])

    pag = (X >= PAG_X0) & (X < PAG_X1 + 1) & (Y >= PAG_Y0) & (Y < PAG_Y1 + 1)
    if p is None or p > 0:
        # folha de baixo (a do dia seguinte), com a sombra do rolo
        luz_b = np.full((Q, Q), 0.84) - 0.06 * (Y > 39)
        if p is not None:
            rho = 1.0 + 2.0 * p
            tilt = 0.32 * (1 - p) ** 2
            yc = (PAG_Y1 + 1 - p * (ph + 0.5)) + tilt * (pcx - X) * 1.0 - tilt * pw * 0.25
            luz_b = luz_b - 0.34 * ((Y > yc + rho - 0.5) & (Y < yc + rho + 1.5))
        pinta_folha("folha_b", FOLHA_B, pag, luz_b)
    if p is not None:
        # folha de cima: a parte ainda lisa
        luz_a = np.full((Q, Q), 0.88) - 0.06 * (Y > 39)
        if p == 0:
            pinta_folha("folha_a", FOLHA_A, pag, luz_a)
        else:
            pinta_folha("folha_a", FOLHA_A, pag & (Y < yc), luz_a - 0.1 * (Y > yc - rho - 1))
            # o rolo: cilindro de papel deitado, mostrando o verso (com a impressão transparecendo)
            ny = np.clip((Y - yc) / rho, -1, 1)
            larga = (X >= PAG_X0 - (1 if p > 0.3 else 0)) & (X < PAG_X1 + 1 + (1 if p > 0.3 else 0))
            rolo = (np.abs(Y - yc) <= rho) & larga & (Y >= PAG_Y0 - 3)
            nr = norm(np.where(X < PAG_X0 + 1, -0.6, np.where(X >= PAG_X1, 0.6, 0.0)), ny,
                      np.sqrt(np.clip(1 - ny * ny, 0, 1)))
            vr = ilumina(nr, 0.32) * 0.95 - 0.08 * (np.floor((X + Y * 0.3) * 0.5) % 3 == 0) * (np.abs(ny) < 0.5)
            qd.pinta("rolo", rolo, tom(PAPEL, vr), PAPEL[0])
            espiral = rolo & ((X < PAG_X0 + 1) | (X >= PAG_X1)) & (np.abs(ny) < 0.45) & (p > 0.3)
            qd.pinta("rolo", espiral, PAPEL[1], PAPEL[0])
    else:
        pinta_folha("folha_b", FOLHA_B, pag, np.full((Q, Q), 0.86) - 0.06 * (Y > 39))

    # cabeçalho vermelho (a tira que prende o bloco) com as argolas
    m, n = caixa(9, 11, 38, 15, chanfro=1)
    qd.pinta("cabecalho", m, tom(VERMELHO, ilumina(n, 0.35, esp=0.5, dureza=4) - 0.06 * (Y > 14)), VERMELHO[0])
    qd.pinta("cabecalho", (Y >= 12) & (Y < 13) & (X >= 10) & (X < 38), VERMELHO[5], VERMELHO[0])
    for ax in (16.0, 32.0):
        qd.pinta("furo", (np.abs(X - ax) < 1.0) & (Y >= 14) & (Y < 15), VERMELHO[0], VERMELHO[0], borda=False)
        m, nn = anel(ax, 12.0, 1.2, 2.5, sx=0.75, sy=1.0)
        qd.pinta(f"argola{ax}", m & (Y < 14.5), tom(FERRO, ilumina(nn, 0.25, esp=1.0, dureza=6)), FERRO[0],
                 tinta=TINTA_FERRO)
    # o rolo chegando às argolas (último passo antes de sumir) fica por cima do cabeçalho
    if p is not None and p > 0.92:
        ny = np.clip((Y - yc) / rho, -1, 1)
        rolo = (np.abs(Y - yc) <= rho) & (X >= PAG_X0 - 1) & (X < PAG_X1 + 2)
        nr = norm(np.where(X < PAG_X0 + 1, -0.6, np.where(X >= PAG_X1, 0.6, 0.0)), ny,
                  np.sqrt(np.clip(1 - ny * ny, 0, 1)))
        qd.pinta("rolo2", rolo, tom(PAPEL, ilumina(nr, 0.32) * 0.95), PAPEL[0])
    return qd.fecha()


# ============================================================================================ 6. vela

def vela(f: int) -> np.ndarray:
    qd = Quadro()
    fase = 2 * math.pi * f / NQ
    tremor = 0.55 * math.sin(fase * 2) + 0.35 * math.sin(fase * 3 + 1.3)
    altura = 11.0 + 0.9 * math.sin(fase * 2 + 0.4) + 0.5 * math.sin(fase * 5 + 2.0)
    fx, fb = 24.0, 15.6                           # pé da chama
    luz_chama = 0.9 + 0.1 * math.sin(fase * 2 + 0.4)
    halo(qd, fx, fb - 5, 14.5 + 1.5 * math.sin(fase * 2 + 0.4), (255, 196, 96), 0.36 * luz_chama, degraus=4, sy=1.15)

    def luz_quente(n, px, py, k=1.0):
        """Luz da chama (ponto) somada à luz geral fraca."""
        lx, ly, lz = fx - X, (fb - 5) - Y, np.full((Q, Q), 4.0)
        d = np.sqrt(lx * lx + ly * ly + lz * lz)
        cosang = np.clip((n[0] * lx + n[1] * ly + n[2] * lz) / d, 0, 1)
        return 0.55 * ilumina(n, 0.18) + k * luz_chama * cosang * np.clip(1.4 - d / 30, 0, 1) * 0.75

    # alça em argola à direita
    m, nn = anel(41.0, 39.0, 2.0, 4.0, sx=1.0, sy=1.15)
    qd.pinta("alca", m & ~((X < 38.5) & (Y > 37)), tom(LATAO, luz_quente(nn, 0, 0) + 0.05), LATAO[0])
    m, nn = elipse(41.5, 34.6, 2.2, 1.0)
    qd.pinta("alca", m, tom(LATAO, luz_quente(nn, 0, 0) + 0.15), LATAO[0])
    # prato: lateral, borda e o fundo côncavo
    m, nn = elipse(24, 42.0, 17.0, 4.6)
    qd.pinta("prato", m & (Y > 42.0), tom(LATAO, luz_quente(nn, 0, 0) * 0.85), LATAO[0])
    m, nn = elipse(24, 41.0, 17.0, 4.2)
    qd.pinta("prato", m, tom(LATAO, luz_quente(nn, 0, 0) + 0.1), LATAO[0])
    m2, nn2 = elipse(24, 40.6, 14.6, 3.3)
    conc = (-nn2[0], -nn2[1], nn2[2])
    qd.pinta("prato_fundo", m2, tom(LATAO, luz_quente(conc, 0, 0) * 0.85 + 0.05 * GRAO_B), LATAO[0])
    # pé do prato (sombra embaixo)
    m, nn = elipse(24, 45.6, 12.5, 1.6)
    qd.pinta("pe", m & (Y > 45), tom(LATAO, 0.25), LATAO[0])
    # poça de cera no prato
    m, nn = elipse(17.5, 40.0, 3.6, 1.2)
    qd.pinta("poca", m, tom(CERA, luz_quente(nn, 0, 0) + 0.1), CERA[0])
    # bocal (copinho que segura a vela) com aba
    m, nn = torno(24, 33.5, 40.2, lambda y: 5.4 - 0.25 * (y - 33.5) + 0.8 * np.exp(-((y - 39.5) / 0.8) ** 2))
    qd.pinta("bocal", m, tom(LATAO, luz_quente(nn, 0, 0) * 1.0 + 0.04), LATAO[0])
    m, nn = elipse(24, 33.6, 7.4, 1.8)
    qd.pinta("aba", m, tom(LATAO, luz_quente(nn, 0, 0) + 0.25), LATAO[0])
    # vela: cilindro de cera, topo derretido, escorridos
    m, nn = torno(24, 16.0, 33.4, lambda y: np.full_like(y, 5.0))
    perto_topo = np.clip(1 - (Y - 16) / 8, 0, 1)
    vc = luz_quente(nn, 0, 0) * 0.85 + 0.28 * perto_topo + 0.03 * MANCHA
    qd.pinta("vela", m, tom(CERA, vc), CERA[0])
    # boca da vela: elipse com a borda irregular e a poça de cera líquida
    m, nn = elipse(24, 16.2, 5.0, 1.7)
    qd.pinta("vela", m, tom(CERA, 0.95), CERA[0])
    poca = elipse(24.3, 16.3, 3.4, 1.0)[0]
    qd.pinta("vela_poca", poca, tom(CERA, 0.62 + 0.1 * (X < 24)), CERA[1], borda=False)
    for (x0, y1, larg) in ((19.6, 24.0, 0.9), (21.8, 20.0, 0.7), (28.3, 27.5, 0.85)):
        mm = (np.abs(X - x0) < larg) & (Y >= 16) & (Y < y1)
        bola, nb = elipse(x0, y1, larg + 0.45, 1.0)
        vv = 0.78 + 0.22 * perto_topo - 0.25 * (X > 26)
        qd.pinta("escorrido", (mm | bola), tom(CERA, vv + 0.1 * (X < x0)), CERA[1])
    # trilha fixa da gota animada e a própria gota
    trilha = (np.abs(X - 26.4) < 0.5) & (Y >= 17) & (Y < 33)
    qd.pinta("escorrido", trilha, tom(CERA, 0.72 - 0.25 * (Y > 26)), CERA[1])
    if f < 6:
        gy, gr = 17.3, 0.6 + 0.12 * f
    else:
        s = (f - 6) / 9.0
        gy, gr = 17.3 + 15.6 * s * s, 1.25
    m, nb = elipse(26.4, gy, gr, gr * 1.2)
    qd.pinta("gota", m, tom(CERA, ilumina(nb, 0.5, esp=1.0, dureza=6) + 0.1), CERA[1])
    # cera da aba, escorrendo por cima do bocal
    m, nn = elipse(21.0, 33.4, 3.0, 1.1)
    qd.pinta("escorrido_b", m, tom(CERA, 0.62), CERA[1])
    # pavio
    torto = int(round(0.4 * tremor))
    qd.pinta("pavio", (np.abs(X - 23.5) < 0.5) & (Y >= 13.5) & (Y < 16), (34, 22, 20), (20, 12, 10))
    qd.pinta("pavio", (np.abs(X - (23.5 + (1 if torto > 0 else -1) * 0)) < 0.5) & (Y >= 12.5) & (Y < 13.5),
             (230, 80, 30), (120, 30, 10))

    # chama: lágrima com quatro camadas que tremem
    t = (fb - Y) / altura                          # 0 no pé, 1 na ponta
    desvio = tremor * np.clip(t, 0, 1) ** 1.6 * 1.6
    xc = X - (fx + desvio)
    larg = 3.5 * np.sqrt(np.clip(t * 3.2, 0, 1)) * np.clip(1 - t, 0, 1) ** 0.85
    camada = np.abs(xc) / np.maximum(larg, 1e-3)
    dentro = (t >= -0.08) & (t < 1) & (camada <= 1)
    cores_chama = [(196, 58, 20), (246, 128, 36), (255, 196, 70), (255, 236, 150), (255, 252, 226)]
    nivel = np.select([camada > 0.78, camada > 0.55, camada > 0.3, t > 0.42],
                      [0, 1, 2, 3], 4)
    nivel = np.where((t > 0.78) & (nivel > 1), 1, nivel)
    nivel = np.where((t > 0.62) & (nivel > 2), 2, nivel)
    azul = dentro & (t < 0.12) & (camada <= 1)
    cor = np.array(cores_chama, float)[nivel]
    cor = np.where(azul[..., None], np.array([92, 120, 220], float), cor)
    qd.pinta("chama", dentro, cor, cor, contorna=False, borda=False)
    # faíscas que sobem da ponta (uma a cada meia volta)
    for k in range(2):
        idade = (f + k * 8) % NQ
        if idade < 6:
            sx = fx + 0.6 * math.sin(idade + k * 2) + tremor
            sy = max(1.5, fb - altura - 1 - idade * 1.1)
            qd.pinta("faisca", (np.abs(X - sx) < 0.5) & (np.abs(Y - sy) < 0.5),
                     (255, 236, 150) if idade < 3 else (246, 128, 36), (120, 40, 10), contorna=False, borda=False)
    return qd.fecha()


# ============================================================================================ saída

ENFEITES = {
    "relogio": (relogio, "centro", "Relógio de parede de nogueira entalhada, mostrador de marfim com algarismos romanos; "
                "o ponteiro grande dá a volta e o pêndulo de latão balança atrás do vidro."),
    "ampulheta": (ampulheta, "base", "Ampulheta de madeira torneada e vidro; a areia cai num fio, o monte de baixo "
                  "cresce e no fim dos 16 quadros volta ao início."),
    "sino": (sino, "base", "Sineta de alarme vermelha com faixas de latão num suporte de ferro; balança, o badalo bate "
             "(quadros 4 e 12), as ondas de som saem do lado da batida e o brilho vermelho pulsa."),
    "cronometro": (cronometro, "centro", "Relógio de bolso de ouro aberto, com tampa gravada e corrente; o ponteiro "
                   "de segundos corre e um reflexo atravessa o vidro."),
    "calendario": (calendario, "centro", "Bloco de calendário de parede pendurado num prego, com argolas; a folha de "
                   "30 de novembro enrola para cima, some atrás das argolas e revela 1.º de dezembro "
                   "(o laço recomeça na folha de 30)."),
    "vela": (vela, "base", "Vela num castiçal de latão com alça; chama viva, cera escorrendo e o halo quente que "
             "oscila."),
}


def folha_de(nome: str) -> np.ndarray:
    fn = ENFEITES[nome][0]
    return np.concatenate([fn(k) for k in range(NQ)], axis=1)


def previa(pasta: Path, folhas: dict[str, np.ndarray]) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    esc = 5
    fundos = [(246, 238, 219), (14, 22, 26)]
    nomes = list(folhas)
    larg = len(nomes) * (Q + 8) * esc + 8 * esc
    alt = len(fundos) * (Q + 8) * esc + 8 * esc
    quadros = []
    for k in range(NQ):
        tela = Image.new("RGBA", (larg, alt), (0, 0, 0, 255))
        for j, fundo in enumerate(fundos):
            faixa = Image.new("RGBA", (larg, (Q + 8) * esc + (8 * esc if j == len(fundos) - 1 else 0)), (*fundo, 255))
            tela.paste(faixa, (0, j * (Q + 8) * esc + (0 if j == 0 else 8 * esc) * 0))
            for i, n in enumerate(nomes):
                q = Image.fromarray(folhas[n][:, k * Q:(k + 1) * Q]).resize((Q * esc, Q * esc), Image.NEAREST)
                tela.alpha_composite(q, (8 * esc + i * (Q + 8) * esc, 4 * esc + j * (Q + 8) * esc))
        quadros.append(tela.convert("RGB"))
    quadros[0].save(pasta / "enfeites-a-previa.gif", save_all=True, append_images=quadros[1:], duration=1000 // FPS,
                    loop=0)
    quadros[0].save(pasta / "enfeites-a-previa.png")
    # folha de contato: os 16 quadros de cada enfeite, 4x, creme e escuro
    e2 = 4
    cont = Image.new("RGB", (NQ * Q * e2, len(nomes) * 2 * Q * e2), (0, 0, 0))
    for i, n in enumerate(nomes):
        for j, fundo in enumerate(fundos):
            base = Image.new("RGBA", (NQ * Q, Q), (*fundo, 255))
            base.alpha_composite(Image.fromarray(folhas[n]))
            cont.paste(base.convert("RGB").resize((NQ * Q * e2, Q * e2), Image.NEAREST), (0, (2 * i + j) * Q * e2))
    cont.save(pasta / "enfeites-a-quadros.png")


def main() -> None:
    SAIDA.mkdir(parents=True, exist_ok=True)
    so = [a for a in sys.argv[1:] if not a.startswith("--") and a in ENFEITES]
    folhas = {}
    manifesto = {}
    for nome, (fn, ancora, desc) in ENFEITES.items():
        folhas[nome] = folha_de(nome)
        if not so or nome in so:
            Image.fromarray(folhas[nome]).save(SAIDA / f"{nome}.png", optimize=True)
        manifesto[nome] = {"arquivo": f"/pixel/enfeites/{nome}.png", "quadro": [Q, Q], "quadros": NQ, "fps": FPS,
                           "ancora": ancora, "descricao": desc}
    (SAIDA / "enfeites-a.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n", "utf-8")
    if "--previa" in sys.argv:
        previa(Path(sys.argv[sys.argv.index("--previa") + 1]), folhas)
    print("ok:", ", ".join(manifesto))


if __name__ == "__main__":
    main()
