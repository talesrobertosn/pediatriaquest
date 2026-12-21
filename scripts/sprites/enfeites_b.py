"""Enfeites animados, segunda leva (09/12/2026): seis objetos em pixel art HD-2D para entrar nas cenas dos vídeos do
Orto Questões (ao lado da coruja, quadros de 44 x 32) e, depois, em outras partes do site.

Cada enfeite é uma folha de 16 quadros de 48 x 48 numa linha só (768 x 48), fundo transparente, laço sem emenda, 8 fps.
Pintados por código, pixel a pixel, no padrão de riqueza da skill arte-hd2d: estrutura (o que é, de que é feito, como
se prende), 5 a 7 tons por material, contorno escuro de 1 px como o da coruja, quina de luz em cima e à esquerda,
sombra embaixo e à direita, textura do material (veio da madeira, metal com reflexo, fibra do pergaminho) e desgaste
(lasca, risco, mancha, pátina). A luz vem de cima e da esquerda.

  balanca          balança de dois pratos de latão sobre pé de madeira; o travessão oscila devagar e para no
                   equilíbrio (comparação entre duas coisas)
  lupa             lupa de latão e cabo de madeira passando sobre um pergaminho com um fêmur desenhado; dentro da
                   lente o desenho aparece ampliado
  carimbo-certo    carimbo de madeira que desce, bate e levanta deixando um ✓ verde no papel
  carimbo-errado   o mesmo carimbo, com tinta vermelha e um ✗
  trofeu           taça de ouro com alças e gemas sobre base de madeira com plaquinha; brilho que corre e faíscas
  pergaminho       pergaminho pendurado, aberto, com o selo de cera vermelho com um osso, tremulando de leve
  pergaminho-abrir o pergaminho se desenrolando (entrada de uma vez, sem laço; termina no quadro 0 de "pergaminho")
  regua            régua de madeira com marcas e números; o cursor de latão corre sobre ela, para no 3 e volta

Saída: public/pixel/enfeites/<nome>.png e o manifesto public/pixel/enfeites/enfeites-b.json.
Prévia ampliada 5x (creme e escuro): python3 scripts/sprites/enfeites_b.py --previa PASTA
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
Q = 48          # lado do quadro
NQ = 16         # quadros por animação
FPS = 8
YY, XX = np.mgrid[0:Q, 0:Q].astype(float)

# ------------------------------------------------------------------------------------------------ paletas (escuro → claro)

CONTORNO = np.array([22, 15, 17], np.uint8)


def rampa(*cores):
    return np.array(cores, np.uint8)


LATAO = rampa((48, 30, 18), (86, 54, 24), (128, 86, 34), (170, 122, 46), (206, 162, 66), (236, 202, 108),
              (255, 238, 180))
OURO = rampa((62, 30, 14), (112, 58, 18), (166, 94, 22), (210, 136, 30), (238, 180, 50), (252, 218, 100),
             (255, 248, 206))
MADEIRA = rampa((38, 21, 16), (64, 36, 23), (92, 55, 32), (122, 76, 42), (152, 100, 56), (180, 128, 74),
                (204, 158, 100))
MADEIRA_ESC = rampa((30, 16, 14), (50, 28, 20), (74, 42, 27), (100, 60, 36), (128, 80, 46), (156, 104, 60),
                    (182, 132, 82))
BUXO = rampa((74, 46, 24), (114, 76, 38), (154, 110, 56), (190, 146, 78), (216, 178, 104), (234, 204, 136),
             (246, 226, 172))
PERGAMINHO = rampa((90, 62, 40), (134, 98, 62), (174, 138, 92), (204, 172, 120), (226, 200, 150), (240, 222, 180),
                   (250, 240, 210))
PAPEL = rampa((92, 88, 98), (138, 132, 138), (180, 174, 172), (210, 204, 196), (230, 226, 216), (244, 241, 233),
              (254, 253, 248))
CERA = rampa((50, 8, 14), (88, 16, 20), (128, 26, 26), (166, 40, 32), (200, 64, 46), (228, 104, 74),
             (248, 156, 124))
TINTA_VERDE = rampa((18, 58, 30), (30, 96, 44), (46, 136, 60), (78, 174, 82), (138, 212, 118))
TINTA_VERM = rampa((78, 12, 18), (128, 22, 28), (178, 38, 38), (212, 68, 56), (240, 118, 98))
RUBI = rampa((58, 6, 22), (116, 14, 34), (180, 28, 46), (230, 70, 78), (255, 172, 168))
SAFIRA = rampa((12, 20, 66), (26, 46, 126), (46, 88, 186), (104, 156, 238), (212, 232, 255))
ESMERALDA = rampa((8, 44, 30), (16, 88, 54), (34, 138, 80), (92, 198, 128), (200, 255, 212))
TINTA_NANQUIM = rampa((44, 26, 20), (70, 44, 30), (104, 70, 46))
BORRACHA = rampa((24, 20, 22), (40, 34, 36), (62, 54, 54), (88, 78, 76))
PATINA = np.array([96, 118, 82], np.uint8)
FAISCA = rampa((214, 140, 30), (252, 214, 96), (255, 248, 214), (255, 255, 255))

LUZ = np.array([-0.52, -0.68, 0.52])
LUZ = LUZ / np.linalg.norm(LUZ)


# ------------------------------------------------------------------------------------------------ utilidades


def viz(m: np.ndarray, dy: int, dx: int) -> np.ndarray:
    """r[y, x] = m[y + dy, x + dx] (falso fora do quadro)."""
    r = np.zeros_like(m)
    h, w = m.shape[:2]
    y0, y1 = max(0, -dy), min(h, h - dy)
    x0, x1 = max(0, -dx), min(w, w - dx)
    r[y0:y1, x0:x1] = m[y0 + dy:y1 + dy, x0 + dx:x1 + dx]
    return r


def suave(a, b, t):
    t = np.clip((t - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def lambert(nx, ny, nz):
    return np.clip(nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2], 0, 1)


def brilho_spec(nx, ny, nz, p=10):
    d = nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]
    rz = 2 * d * nz - LUZ[2]
    return np.clip(rz, 0, 1) ** p


def metal(nx, ny, nz):
    """Metal polido: pouco difuso, reflexo forte e uma faixa escura do horizonte refletido."""
    lam = lambert(nx, ny, nz)
    sp = brilho_spec(nx, ny, nz, 8)
    faixa = np.exp(-((lam - 0.42) / 0.12) ** 2) * 0.18
    return np.clip(0.18 + 0.74 * lam + 0.5 * sp - faixa, 0, 1)


def perfil_metal(u):
    """Metal polido de um cilindro em pé, da esquerda (-1) para a direita (+1): meio-tom na borda, brilho forte,
    faixa escura do horizonte, sombra e um reflexo de volta perto da borda direita."""
    us = [-1.0, -0.82, -0.6, -0.38, -0.12, 0.2, 0.5, 0.72, 0.88, 1.0]
    ss = [0.55, 0.86, 1.0, 0.8, 0.62, 0.5, 0.3, 0.2, 0.36, 0.14]
    return np.interp(u, us, ss)


def metal_cil(xc, r):
    return perfil_metal(np.clip((XX - xc) / r, -1, 1))


def fosco(nx, ny, nz, amb=0.22):
    return np.clip(amb + (1 - amb) * lambert(nx, ny, nz), 0, 1)


def normal_cil_v(xc, r):
    """Cilindro em pé (eixo vertical) de raio r centrado em xc."""
    u = np.clip((XX - xc) / r, -1, 1)
    return u, np.zeros_like(u), np.sqrt(1 - u * u)


def normal_cil_h(yc, r):
    v = np.clip((YY - yc) / r, -1, 1)
    return np.zeros_like(v), v, np.sqrt(1 - v * v)


def normal_esfera(xc, yc, rx, ry=None):
    ry = ry or rx
    u = (XX - xc) / rx
    v = (YY - yc) / ry
    q = np.clip(1 - u * u - v * v, 0, 1)
    return u, v, np.sqrt(q)


def normal_plano(nx, ny, nz):
    n = np.array([nx, ny, nz], float)
    n /= np.linalg.norm(n)
    return np.full((Q, Q), n[0]), np.full((Q, Q), n[1]), np.full((Q, Q), n[2])


def elipse(xc, yc, rx, ry):
    return ((XX - xc) / rx) ** 2 + ((YY - yc) / ry) ** 2 <= 1.0


def retang(x0, y0, x1, y1):
    return (XX >= x0) & (XX <= x1) & (YY >= y0) & (YY <= y1)


def segmento(x0, y0, x1, y1, r):
    """Pixels a até r do segmento (x0,y0)-(x1,y1); devolve também a coordenada ao longo (0..1) e a de través (-1..1)."""
    dx, dy = x1 - x0, y1 - y0
    L2 = dx * dx + dy * dy
    t = np.clip(((XX - x0) * dx + (YY - y0) * dy) / L2, 0, 1)
    px, py = x0 + t * dx, y0 + t * dy
    L = math.sqrt(L2)
    trav = ((XX - x0) * (-dy) + (YY - y0) * dx) / L
    d = np.hypot(XX - px, YY - py)
    return d <= r, t, np.clip(trav / r, -1, 1)


def linha_px(x0, y0, x1, y1):
    """Bresenham: lista de (y, x)."""
    x0, y0, x1, y1 = int(round(x0)), int(round(y0)), int(round(x1)), int(round(y1))
    pts = []
    dx, dy = abs(x1 - x0), -abs(y1 - y0)
    sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
    err = dx + dy
    while True:
        pts.append((y0, x0))
        if x0 == x1 and y0 == y1:
            break
        e2 = 2 * err
        if e2 >= dy:
            err += dy
            x0 += sx
        if e2 <= dx:
            err += dx
            y0 += sy
    return pts


def ruido(seed, escala=1.0):
    """Ruído suave e determinístico do tamanho do quadro (soma de senos com fases sorteadas)."""
    rng = np.random.default_rng(seed)
    r = np.zeros((Q, Q))
    for _ in range(6):
        fx, fy = rng.uniform(0.15, 0.9, 2) * escala
        ph = rng.uniform(0, 2 * math.pi)
        r += np.sin(XX * fx + YY * fy + ph + 1.3 * np.sin(YY * fx * 0.7 - XX * fy * 0.5 + ph))
    return r / 6


def desenho(arte: str):
    linhas = [l for l in arte.strip("\n").split("\n")]
    return linhas


# ------------------------------------------------------------------------------------------------ a tela de um quadro


class Tela:
    def __init__(self):
        self.c = np.zeros((Q, Q, 4), np.uint8)

    @property
    def ocupado(self):
        return self.c[..., 3] > 0

    def parte(self, mask, ramp, s, ajuste=None, quina=1, fundo=1, separa=0, onde=None):
        """Pinta uma peça: tom pela luz (s em 0..1), quina de luz em cima/esquerda onde encosta no vazio, quina escura
        embaixo/direita, e uma linha escura (tom `separa`) onde a peça encosta em outra já pintada (contorno interno)."""
        mask = np.asarray(mask, bool).copy()
        if onde is not None:
            mask &= onde
        if not mask.any():
            return None
        n = len(ramp)
        s = np.broadcast_to(np.asarray(s, float), mask.shape)
        idx = np.round(np.clip(s, 0, 1) * (n - 1)).astype(int)
        if ajuste is not None:
            idx = idx + ajuste
        ocup = self.ocupado
        for dy, dx, delta in ((-1, 0, quina), (0, -1, quina), (1, 0, -fundo), (0, 1, -fundo)):
            fora = mask & ~viz(mask, dy, dx)
            idx[fora & ~viz(ocup, dy, dx)] += delta
        if separa is not None:
            outro = np.zeros_like(mask)
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                outro |= mask & ~viz(mask, dy, dx) & viz(ocup, dy, dx)
            idx[outro] = np.minimum(idx[outro], separa)
        idx = np.clip(idx, 0, n - 1)
        self.c[mask, :3] = ramp[idx[mask]]
        self.c[mask, 3] = 255
        return idx

    def px(self, y, x, cor, alfa=255):
        y, x = int(y), int(x)
        if 0 <= y < Q and 0 <= x < Q:
            cor = np.asarray(cor, np.uint8)
            if alfa >= 255 or self.c[y, x, 3] == 0:
                self.c[y, x, :3] = cor
                self.c[y, x, 3] = alfa if self.c[y, x, 3] == 0 else 255
            else:
                a = alfa / 255
                self.c[y, x, :3] = np.round(self.c[y, x, :3] * (1 - a) + cor * a).astype(np.uint8)

    def carimba(self, y0, x0, arte, cores: dict, so_sobre=False):
        for dy, linha in enumerate(desenho(arte)):
            for dx, ch in enumerate(linha):
                if ch in " .":
                    continue
                y, x = y0 + dy, x0 + dx
                if not (0 <= y < Q and 0 <= x < Q):
                    continue
                if so_sobre and self.c[y, x, 3] == 0:
                    continue
                cor = cores[ch]
                if len(cor) == 4:
                    self.px(y, x, cor[:3], cor[3])
                else:
                    self.px(y, x, cor)

    def escurece(self, mask, ramp, passos=1):
        """Desce `passos` tons da rampa nos pixels da máscara que já são dessa rampa (sombra projetada)."""
        m = mask & self.ocupado
        if not m.any():
            return
        cores = self.c[m, :3].astype(int)
        d = ((cores[:, None, :] - ramp[None, :, :].astype(int)) ** 2).sum(-1)
        i = d.argmin(1)
        ok = d.min(1) < 30
        novo = ramp[np.clip(i - passos, 0, len(ramp) - 1)]
        sel = np.where(m)
        ys, xs = sel[0][ok], sel[1][ok]
        self.c[ys, xs, :3] = novo[ok]

    def sobre(self, outra: "Tela"):
        """Cola outra camada (já contornada) por cima desta."""
        m = outra.c[..., 3] > 0
        self.c[m] = outra.c[m]

    def contorno(self, diagonal=False):
        a = self.ocupado
        v = viz(a, -1, 0) | viz(a, 1, 0) | viz(a, 0, -1) | viz(a, 0, 1)
        if diagonal:
            v |= viz(a, -1, -1) | viz(a, 1, 1) | viz(a, -1, 1) | viz(a, 1, -1)
        borda = ~a & v
        self.c[borda, :3] = CONTORNO
        self.c[borda, 3] = 255

    def sombra_chao(self, xc, y, rx, alfa=70):
        """Sombra de contato no chão (semitransparente, só onde não há nada pintado)."""
        for dy, f in ((0, 1.0), (1, 0.75)):
            for x in range(Q):
                d = abs(x - xc) / (rx * f)
                if d <= 1 and 0 <= y + dy < Q and self.c[y + dy, x, 3] == 0:
                    a = int(alfa * (1 - d ** 3) * (1 if dy == 0 else 0.6))
                    if a > 8:
                        self.c[y + dy, x] = (*CONTORNO, a)


def faisca(t: Tela, y, x, tam):
    """Estrela de quatro pontas (tam 0..3); sem contorno, lê no claro (miolo dourado) e no escuro (branco)."""
    if tam <= 0:
        return
    if tam == 1:
        t.px(y, x, FAISCA[2])
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            t.px(y + dy, x + dx, FAISCA[0], 200)
    elif tam == 2:
        t.px(y, x, FAISCA[3])
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            t.px(y + dy, x + dx, FAISCA[1])
        for dy, dx in ((-2, 0), (2, 0), (0, -2), (0, 2)):
            t.px(y + dy, x + dx, FAISCA[0], 230)
    else:
        t.px(y, x, FAISCA[3])
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            t.px(y + dy, x + dx, FAISCA[2])
        for dy, dx in ((-2, 0), (2, 0), (0, -2), (0, 2)):
            t.px(y + dy, x + dx, FAISCA[1])
        for dy, dx in ((-3, 0), (3, 0), (0, -3), (0, 3)):
            t.px(y + dy, x + dx, FAISCA[0], 220)
        for dy, dx in ((-1, -1), (1, 1), (-1, 1), (1, -1)):
            t.px(y + dy, x + dx, FAISCA[0], 150)


def veio_madeira(seed, horizontal=True, freq=1.0):
    """Ajuste de tom do veio: -1 nas linhas do veio, +1 em alguns brilhos de fibra, nós escuros."""
    rng = np.random.default_rng(seed)
    n = ruido(seed + 1, 0.6)
    a, b = (YY, XX) if horizontal else (XX, YY)
    onda = np.sin(a * 1.9 * freq + 2.2 * n + 0.9 * np.sin(b * 0.21 + rng.uniform(0, 6)))
    aj = np.zeros((Q, Q), int)
    aj[onda > 0.72] -= 1
    aj[(onda < -0.86) & (rng.random((Q, Q)) < 0.5)] += 1
    return aj


# ------------------------------------------------------------------------------------------------ 1. balança


def balanca(f: int) -> np.ndarray:
    t = Tela()
    ph = f / NQ
    s = math.sin(2 * math.pi * ph)
    d = 2.6 * math.copysign(abs(s) ** 1.5, s)        # desnível das pontas (px): demora no equilíbrio
    cx, cy, meio = 23.5, 13.0, 15.0
    slope = d / meio
    rng = np.random.default_rng(11)

    # Pé de madeira: dois degraus com moldura, veio e uma lasca no canto.
    veio = veio_madeira(3)
    base1 = retang(10, 42, 37, 46)
    nx, ny, nz = normal_plano(0, 0.15, 1)
    sb = fosco(nx, ny, nz) * np.ones((Q, Q))
    sb[YY == 42] += 0.32                                      # tampo do degrau, pega a luz de cima
    sb[YY == 44] -= 0.16                                      # sulco da moldura
    sb[YY == 46] -= 0.12
    sb -= np.clip((XX - 30) / 30, 0, 1) * 0.18                # a direita vai para a sombra
    base1 &= ~((XX == 10) & (YY == 42)) & ~((XX == 37) & (YY == 46))
    t.parte(base1 & ~((XX <= 11) & (YY == 42)), MADEIRA, sb * 0.92, ajuste=veio)
    base2 = retang(14, 38, 33, 41)
    sb2 = fosco(nx, ny, nz) * np.ones((Q, Q))
    sb2[YY == 38] += 0.35
    sb2[YY == 41] -= 0.2
    sb2 -= np.clip((XX - 26) / 24, 0, 1) * 0.2
    t.parte(base2, MADEIRA, sb2 * 0.95, ajuste=veio)
    # Pregos de latão nos cantos do degrau de cima.
    for x in (16, 31):
        t.px(40, x, LATAO[5])
        t.px(40, x + 1, LATAO[2])
    # Riscos de uso no tampo de baixo.
    for x in (13, 14, 33):
        t.px(43, x, MADEIRA[2])

    # Colar de latão no pé da coluna (cilindro) e anel de assento.
    m = retang(19, 35, 28, 37)
    sc = metal_cil(23.5, 4.8)
    sc = np.where(YY == 35, sc + 0.25, sc)
    t.parte(m, LATAO, sc)
    m = retang(20, 33, 27, 34)
    t.parte(m, LATAO, metal_cil(23.5, 4.2) - 0.08)

    # Coluna de latão com dois anéis.
    col = retang(22, 14, 25, 32)
    sc = metal_cil(23.5, 2.2)
    aj = np.zeros((Q, Q), int)
    aj[(rng.random((Q, Q)) < 0.06)] -= 1                      # picadinhas do latão velho
    t.parte(col, LATAO, sc, ajuste=aj)
    for yr in (22, 29):
        m = retang(21, yr, 26, yr + 1)
        sr = metal_cil(23.5, 3.2)
        sr = np.where(YY == yr, sr + 0.2, sr - 0.05)
        t.parte(m, LATAO, sr)
    # Pátina verde no pé do anel de baixo (onde a mão não limpa).
    t.px(31, 25, PATINA)
    t.px(32, 22, (80, 96, 66))

    # Remate em cima (bola e espigão) acima do travessão.
    t.parte(elipse(23.5, 8.5, 2.6, 2.6), LATAO, metal(*normal_esfera(23.5, 8.5, 2.8)))
    t.parte(retang(23, 4, 24, 5), LATAO, np.where(XX == 23, 0.85, 0.45))
    t.parte(retang(22, 11, 25, 12), LATAO, metal(*normal_cil_v(23.5, 2.4)))

    # Travessão (mais grosso no meio), girando no pino do centro.
    # Desenhado coluna a coluna (degraus limpos): 2 px nas pontas, 3 no meio; o de cima pega a luz.
    trav = np.zeros((Q, Q), bool)
    st = np.zeros((Q, Q))
    for x in range(int(cx - meio), int(cx + meio) + 2):
        yt = int(math.floor(cy + (x - cx) * slope - 0.5))
        esp = 3 if abs(x - cx) <= 4.5 else 2
        for k in range(esp):
            trav[yt + k, x] = True
            st[yt + k, x] = (0.95, 0.5, 0.28)[k] if esp == 3 else (0.85, 0.35)[k]
    t.parte(trav, LATAO, st, quina=0)
    # Pontas: bolinhas.
    pontas = []
    for sgn in (-1, 1):
        ex = cx + sgn * meio
        ey = cy + sgn * meio * slope
        pontas.append((ex, ey))
        t.parte(elipse(ex + sgn * 0.6, ey, 1.6, 1.6), LATAO, metal(*normal_esfera(ex + sgn * 0.6, ey, 1.8)))
    # Cubo do pino: disco com o pino escuro no meio.
    t.parte(elipse(cx, cy, 2.4, 2.4), LATAO, metal(*normal_esfera(cx, cy, 2.6)), separa=1)
    t.px(round(cy), int(cx), LATAO[0])
    t.px(round(cy), int(cx) + 1, LATAO[1])

    # Correntes e pratos.
    for i, (ex, ey) in enumerate(pontas):
        ex_i = int(round(ex))
        gancho_y = int(round(ey)) + 2
        py = gancho_y + 12
        # gancho
        t.px(gancho_y - 1, ex_i, LATAO[3])
        t.px(gancho_y, ex_i, LATAO[4])
        for lado in (-5, 5):
            pts = linha_px(ex_i, gancho_y + 1, ex_i + lado, py - 1)
            for k, (yy, xx) in enumerate(pts):
                t.px(yy, xx, LATAO[5] if k % 2 == 0 else LATAO[2])
        # bacia (meia elipse) + aro visto de cima
        w = 6.6 * np.sqrt(np.clip(1 - ((YY - py) / 4.6) ** 2, 0, 1))
        bacia = (np.abs(XX - ex_i) <= w) & (YY >= py) & (YY <= py + 4)
        sbac = metal_cil(ex_i, 7.0) - 0.12 * (YY - py) / 4
        t.parte(bacia, LATAO, sbac)
        aro = elipse(ex_i, py, 6.9, 1.7)
        t.parte(aro, LATAO, np.full((Q, Q), 0.78), quina=1, separa=None)
        dentro = elipse(ex_i, py - 0.2, 5.4, 0.9)
        sd = 0.25 + 0.25 * np.clip((XX - ex_i) / 6, -1, 1)       # dentro do prato: a borda esquerda faz sombra
        t.parte(dentro, LATAO, sd, quina=0, fundo=0, separa=None)
        # pé do prato
        t.parte(retang(ex_i - 1, py + 5, ex_i + 1, py + 5), LATAO, np.full((Q, Q), 0.35))

    t.contorno()
    # Equilíbrio: um brilho no pino quando os pratos passam nivelados.
    if abs(d) < 0.5:
        faisca(t, 11, 27, 1 if f % 8 == 0 else 2)
    return t.c


# ------------------------------------------------------------------------------------------------ 2. lupa

def pergaminho_folha(seed=21):
    """A folha de pergaminho com o fêmur desenhado a nanquim (camada sem a lupa)."""
    t = Tela()
    rng = np.random.default_rng(seed)
    borda = ruido(seed, 1.4)
    m = retang(4, 15, 43, 43)
    # bordas roídas
    m &= ~((XX <= 5) & (borda > 0.35)) & ~((XX >= 42) & (borda < -0.35))
    m &= ~((YY <= 16) & (borda > 0.3)) & ~((YY >= 42) & (borda < -0.3))
    # canto dobrado embaixo à esquerda
    m &= ~((XX - 4) + (43 - YY) < 4)
    # canto de cima à direita enrolado
    m &= ~((43 - XX) + (YY - 15) < 5)
    n = ruido(seed + 3, 0.8)
    s = 0.72 + 0.10 * n
    # envelhecido nas beiradas
    dist = np.minimum.reduce([XX - 4, 43 - XX, YY - 15, 43 - YY])
    s -= np.clip((3.5 - dist) / 3.5, 0, 1) * 0.22
    aj = np.zeros((Q, Q), int)
    manchas = ruido(seed + 9, 1.1)
    aj[manchas > 0.55] -= 1
    aj[(rng.random((Q, Q)) < 0.05)] -= 1                         # fibra
    t.parte(m, PERGAMINHO, s, ajuste=aj)
    # canto enrolado: um canudinho
    rolo = segmento(38, 15, 43, 20, 1.6)[0] & ~m
    t.parte(rolo, PERGAMINHO, np.full((Q, Q), 0.55), separa=2)
    for k, (yy, xx) in enumerate(linha_px(38, 16, 42, 20)):
        t.px(yy, xx, PERGAMINHO[2])
    # dobra embaixo à esquerda (o verso aparece)
    for yy, xx in ((40, 4), (41, 5), (42, 6), (41, 4), (42, 5), (42, 4)):
        pass
    for yy, xx in ((39, 5), (40, 6), (41, 7), (40, 5), (41, 6), (41, 5)):
        t.px(yy, xx, PERGAMINHO[3])
    for yy, xx in ((39, 4), (40, 4), (41, 4), (42, 5), (42, 6), (42, 7)):
        pass

    # Linhas de texto a nanquim (rabiscos curtos) em cima e embaixo.
    tinta = TINTA_NANQUIM
    for y, x0, x1 in ((18, 8, 22), (20, 8, 30), (38, 21, 37), (40, 9, 26)):
        for x in range(x0, x1 + 1):
            if (x * 7 + y * 3) % 9 not in (0, 4) and t.c[y, x, 3]:
                t.px(y, x, tinta[2] if (x + y) % 3 else tinta[1], 200)
    # Letra capitular vermelha
    t.carimba(17, 6, "##\n#.\n##", {"#": CERA[3]}, so_sobre=True)

    # O fêmur: cabeça à esquerda (bola), colo, diáfise, côndilos à direita; contorno a nanquim e hachura.
    osso = (segmento(16, 29.6, 33, 29.4, 1.75)[0]
            | elipse(10.8, 27.0, 2.9, 2.7)
            | segmento(12, 28, 16, 30, 1.6)[0]
            | elipse(16.2, 28.3, 1.8, 1.6)
            | elipse(35.0, 27.4, 2.5, 2.2) | elipse(35.2, 31.6, 2.5, 2.2) | retang(33, 27, 36, 32))
    borda_o = osso & ~(viz(osso, -1, 0) & viz(osso, 1, 0) & viz(osso, 0, -1) & viz(osso, 0, 1))
    miolo = osso & ~borda_o
    cor_osso = np.array([252, 246, 228], np.uint8)
    sombra_osso = np.array([208, 186, 150], np.uint8)
    ys, xs = np.where(miolo)
    for y, x in zip(ys, xs):
        sombra = (y >= 31 and x < 33) or (x >= 36) or (y >= 32) or (y >= 28 and x <= 11)
        hach = sombra and (x + y) % 2 == 0
        t.px(y, x, sombra_osso if hach else cor_osso)
    ys, xs = np.where(borda_o)
    for y, x in zip(ys, xs):
        t.px(y, x, tinta[0])
    # fossa intercondilar e linha áspera
    t.px(29, 36, tinta[1])
    t.px(29, 37, tinta[1])
    t.px(30, 37, tinta[1])
    for x in range(20, 29, 3):          # linha áspera
        t.px(31, x, tinta[2])
    t.px(26, 10, (255, 250, 236))       # brilho da cabeça
    # setinha de anotação apontando o côndilo, com a legenda rabiscada
    for (yy, xx) in linha_px(37, 25, 39, 22):
        t.px(yy, xx, tinta[1])
    for x in range(36, 42):
        if x % 3:
            t.px(21, x, tinta[2], 210)
    for (yy, xx) in linha_px(8, 33, 8, 36) + linha_px(9, 34, 9, 37):
        if t.c[yy, xx, 3]:
            t.px(yy, xx, tinta[2], 150)
    return t


def lupa(f: int) -> np.ndarray:
    base = pergaminho_folha()
    ph = f / NQ
    cx = round(19.5 + 7.0 * math.sin(2 * math.pi * ph))
    cy = round(28 + 1.2 * math.sin(4 * math.pi * ph))
    R_ext, R_int = 9.2, 7.1
    M = 1.6
    t = Tela()
    t.c[:] = base.c
    t.contorno()
    a0 = 1 / math.sqrt(2)
    # Sombra da lupa no pergaminho (deslocada para baixo e à direita).
    sombra = elipse(cx + 3, cy + 3, R_ext, R_ext) & ~elipse(cx + 3, cy + 3, R_int - 0.6, R_int - 0.6)
    sombra |= segmento(cx + 3 + a0 * R_ext, cy + 3 + a0 * R_ext, cx + 3 + a0 * (R_ext + 11.5),
                       cy + 3 + a0 * (R_ext + 11.5), 1.8)[0]
    t.escurece(sombra, PERGAMINHO, 1)

    L = Tela()
    # Cabo de madeira (diagonal para baixo e à direita), virola de latão e ponteira.
    p0 = (cx + a0 * (R_ext - 0.5), cy + a0 * (R_ext - 0.5))
    p1 = (cx + a0 * (R_ext + 2.4), cy + a0 * (R_ext + 2.4))
    p2 = (cx + a0 * (R_ext + 10.8), cy + a0 * (R_ext + 10.8))
    m, tt, tr = segmento(*p1, *p2, 1.9)
    nzc = np.sqrt(np.clip(1 - tr * tr, 0, 1))
    nx, ny = -tr * a0, tr * a0            # o cabo é um cilindro na diagonal
    sm = fosco(nx, ny, nzc, 0.25) + 0.35 * brilho_spec(nx, ny, nzc, 12)
    aj = np.zeros((Q, Q), int)
    aj[(np.sin(tt * 34 + tr * 2.5) > 0.82)] -= 1
    L.parte(m, MADEIRA_ESC, sm * 1.05, ajuste=aj)
    # anel no meio do cabo
    m2, _, tr2 = segmento(*(cx + a0 * (R_ext + 7.0), cy + a0 * (R_ext + 7.0)),
                          *(cx + a0 * (R_ext + 7.8), cy + a0 * (R_ext + 7.8)), 2.0)
    L.parte(m2, LATAO, metal(-tr2 * a0, tr2 * a0, np.sqrt(np.clip(1 - tr2 * tr2, 0, 1))), separa=None)
    m, tt, tr = segmento(*p0, *p1, 2.2)
    L.parte(m, LATAO, metal(-tr * a0, tr * a0, np.sqrt(np.clip(1 - tr * tr, 0, 1))))
    pe = (cx + a0 * (R_ext + 11.4), cy + a0 * (R_ext + 11.4))
    L.parte(elipse(pe[0], pe[1], 1.7, 1.7), LATAO, metal(*normal_esfera(pe[0], pe[1], 1.9)))

    # Vidro: o pergaminho ampliado, com um leve tom frio e reflexos.
    dentro = elipse(cx, cy, R_int, R_int)
    for y, x in zip(*np.where(dentro)):
        sx = int(math.floor(cx + (x - cx) / M + 0.5))
        sy = int(math.floor(cy + (y - cy) / M + 0.5))
        if 0 <= sx < Q and 0 <= sy < Q and base.c[sy, sx, 3]:
            c = base.c[sy, sx, :3].astype(float)
        else:
            c = np.array([110, 118, 128.0])
        c = c * 0.9 + np.array([206, 226, 244]) * 0.1 + 8
        L.c[y, x, :3] = np.clip(c, 0, 255).astype(np.uint8)
        L.c[y, x, 3] = 255
    ang = np.arctan2(YY - cy, XX - cx)
    rr = np.hypot(XX - cx, YY - cy)
    # borda do vidro um pouco mais escura (espessura da lente) e reflexos
    beira = dentro & (rr > R_int - 1.0) & (ang > -0.4) & (ang < 2.6)
    L.c[beira, :3] = (L.c[beira, :3].astype(int) * 0.86).astype(np.uint8)
    arco = dentro & (rr >= R_int - 2.4) & (rr <= R_int - 1.3) & (ang > -2.55) & (ang < -1.85)
    L.c[arco, :3] = np.array([252, 253, 255])
    L.px(int(cy) - 2, int(cx) - 4, (244, 248, 255), 220)
    L.px(int(cy) + 4, int(cx) + 3, (236, 244, 255), 150)
    L.px(int(cy) + 3, int(cx) + 4, (236, 244, 255), 150)
    # Aro de latão (toro): luz por fora em cima à esquerda, por dentro embaixo à direita.
    aro = elipse(cx, cy, R_ext, R_ext) & ~dentro
    mid = (R_ext + R_int) / 2
    q = np.clip((rr - mid) / ((R_ext - R_int) / 2 + 0.3), -1, 1)
    L.parte(aro, LATAO, metal(q * np.cos(ang), q * np.sin(ang), np.sqrt(np.clip(1 - q * q, 0, 1))), separa=None)
    # risquinhos do latão e o rebite da virola
    L.px(round(cy - R_ext + 0.6), round(cx + 3), LATAO[3])
    L.px(round(cy + a0 * (R_ext - 1)), round(cx + a0 * (R_ext - 1)), LATAO[6])
    L.contorno()
    t.sobre(L)
    return t.c


# ------------------------------------------------------------------------------------------------ 3. carimbo

MARCA_CERTO = """
...........aa
..........aaa
.........aaa.
aa......aaa..
aaa....aaa...
.aaa..aaa....
..aaaaaa.....
...aaaa......
....aa.......
"""
MARCA_ERRADO = """
aa.......aa
aaa.....aaa
.aaa...aaa.
..aaa.aaa..
...aaaaa...
..aaa.aaa..
.aaa...aaa.
aaa.....aaa
aa.......aa
"""
ICONE_CERTO = """
....a
...a.
a.a..
.a...
"""
ICONE_ERRADO = """
a..a
.aa.
.aa.
a..a
"""


def carimbo(f: int, certo: bool) -> np.ndarray:
    tinta = TINTA_VERDE if certo else TINTA_VERM
    rng = np.random.default_rng(31)
    t = Tela()
    # Folha de papel em perspectiva (vista de cima e da frente): trapézio fino, com a folha de baixo aparecendo.
    yb, yf = 31, 44
    k = (YY - yb) / (yf - yb)
    xl = np.round(8 - k * 2)
    xr = np.round(39 + k * 2)
    baixo = (YY >= yb + 1) & (YY <= yf + 1) & (XX >= xl + 1) & (XX <= xr + 2)
    t.parte(baixo, PAPEL, np.full((Q, Q), 0.55) - (YY - yb) / 60, separa=None)
    papel = (YY >= yb) & (YY <= yf) & (XX >= xl) & (XX <= xr)
    sp = 0.86 + 0.05 * ruido(33, 0.7) - (YY - yb) / 70 - np.clip((XX - 30) / 80, 0, 0.1)
    fibra = np.where(rng.random((Q, Q)) < 0.04, -1, 0)
    t.parte(papel, PAPEL, sp, ajuste=fibra, separa=None)
    t.parte(retang(6, 45, 41, 45) & (XX >= 6), PAPEL, np.full((Q, Q), 0.3), separa=None)   # espessura da frente
    # linhas de texto em cima e a linha da assinatura embaixo
    for y, x0, x1, c in ((32, 11, 22, 2), (33, 11, 30, 3)):
        for x in range(x0, x1 + 1):
            if (x * 5 + y) % 7 != 0:
                t.px(y, x, PAPEL[c])
    for x in range(28, 39):
        t.px(43, x, PAPEL[2])
    # canto da frente direita dobrado
    t.px(44, 41, PAPEL[3]); t.px(43, 41, PAPEL[4]); t.px(44, 40, PAPEL[5])

    # Linha do tempo: base da borracha em y (43 = encostado no papel).
    alturas = [27, 26, 25, 33, 43, 43, 41, 35, 30, 28, 27, 27, 27, 27, 27, 27]
    yb_c = alturas[f]
    batendo = f == 4
    alfa_marca = {13: 0.75, 14: 0.45, 15: 0.2}.get(f, 1.0 if f >= 5 else 0.0)

    # Sombra do carimbo no papel: um tom abaixo, menor e mais fraca quando está no alto.
    longe = (43 - yb_c) / 18
    sombra = elipse(24.5, 38.5, 9.5 - 3.0 * longe, 4.6 - 1.6 * longe)
    if yb_c < 43:
        t.escurece(sombra, PAPEL, 1)

    # Marca carimbada (aro + sinal), com falhas da tinta.
    if alfa_marca > 0:
        a = int(255 * alfa_marca)
        falha = rng.random((Q, Q))
        aro = elipse(24.5, 38.5, 9.4, 5.4) & ~elipse(24.5, 38.5, 8.1, 4.3)
        for y, x in zip(*np.where(aro)):
            if falha[y, x] < 0.1:
                continue
            t.px(y, x, tinta[2] if falha[y, x] > 0.35 else tinta[3], a)
        arte = MARCA_CERTO if certo else MARCA_ERRADO
        y0, x0 = (34, 18) if certo else (34, 19)
        for dy, linha in enumerate(desenho(arte)):
            for dx, ch in enumerate(linha):
                if ch == "a":
                    fr = falha[(y0 + dy) * 3 % Q, (x0 + dx) * 7 % Q]
                    if fr < 0.06:
                        continue
                    t.px(y0 + dy, x0 + dx, tinta[1] if fr > 0.45 else tinta[2], a)

    # O carimbo, de baixo para cima, numa camada própria (ganha contorno também sobre o papel).
    t.contorno()
    papel_t, t = t, Tela()
    y = yb_c
    sq = 1 if batendo else 0
    alarga = 1 if batendo else 0
    pad = retang(15 - alarga, y - 1, 32 + alarga, y)
    t.parte(pad, BORRACHA, np.where(YY == y - 1, 0.75, 0.4) - (XX - 15) / 60, separa=None)
    for x in range(15 - alarga, 33 + alarga):
        if (x * 3) % 7:
            t.px(y, x, tinta[1] if x % 3 else tinta[2])
    yf0, yf1 = y - 6 + sq, y - 2               # frente do bloco
    frente = retang(14, yf0, 33, yf1)
    sb = 0.64 - (XX - 14) / 55 + np.where(YY == yf0, 0.2, 0) - np.where(YY == yf1, 0.12, 0)
    t.parte(frente, MADEIRA, sb, ajuste=veio_madeira(37, freq=1.3), separa=None)
    # faixa de latão no meio da frente, com rebites
    faixa = retang(14, yf1 - 1, 33, yf1 - 1)
    t.parte(faixa, LATAO, 0.72 - (XX - 14) / 40, separa=None, quina=0)
    for x in (16, 31):
        t.px(yf1 - 1, x, LATAO[6])
    # ícone do carimbo entalhado na frente (diz qual carimbo é)
    t.carimba(yf0 + 0, 22, ICONE_CERTO if certo else ICONE_ERRADO, {"a": tinta[2]})
    # tampo do bloco (visto de cima)
    tampo = retang(15, yf0 - 2, 32, yf0 - 1)
    st = np.where(YY == yf0 - 2, 0.98, 0.86) - (XX - 15) / 70
    t.parte(tampo, MADEIRA, st, ajuste=veio_madeira(38, horizontal=True, freq=2.0), separa=1)
    # lasca na quina da frente
    t.px(yf0, 33, MADEIRA[1]); t.px(yf0 + 1, 33, MADEIRA[2])
    # anel de latão (cilindro baixo, visto um pouco de cima)
    ya = yf0 - 3
    t.parte(retang(20, ya - 1, 27, ya), LATAO, metal_cil(23.5, 4.2) + np.where(YY == ya - 1, 0.2, 0), separa=1)
    # pescoço de madeira escura (cintura fina)
    yp1 = ya - 2
    pesc = retang(21, yp1 - 2, 26, yp1) & ~((YY == yp1 - 1) & ((XX == 21) | (XX == 26)))
    t.parte(pesc, MADEIRA_ESC, fosco(*normal_cil_v(23.5, 3.0)) * 1.05, separa=1)
    # pega: bola de madeira envernizada
    pyc = yp1 - 6.0
    n = normal_esfera(23.5, pyc, 5.0, 4.4)
    sp = fosco(*n, 0.16) + 0.55 * brilho_spec(*n, 16)
    veio_pega = np.where(np.sin((YY - pyc) * 2.2 + (XX - 23.5) * 0.5) > 0.82, -1, 0)
    t.parte(elipse(23.5, pyc, 4.8, 4.2), MADEIRA_ESC, sp, ajuste=veio_pega)

    t.contorno()
    papel_t.sobre(t)
    t = papel_t
    if batendo:   # risquinhos de impacto e respingos de tinta
        for (yy, xx) in ((y - 2, 11), (y - 3, 10), (y - 4, 9), (y, 10), (y, 9),
                         (y - 2, 36), (y - 3, 37), (y - 4, 38), (y, 37), (y, 38)):
            t.px(yy, xx, tinta[2])
        t.px(y - 6, 12, tinta[3]); t.px(y - 6, 35, tinta[3])
    if f == 3:    # rastro da descida
        for xx in (12, 35):
            for yy in range(y - 18, y - 9):
                if (yy + xx) % 3:
                    t.px(yy, xx, PAPEL[6], 150)
    if f in (8, 9, 10):
        if certo:     # faíscas douradas no acerto
            tam = {8: 3, 9: 2, 10: 1}[f]
            faisca(t, 35, 36, tam)
            faisca(t, 42, 12, max(0, tam - 1))
        else:         # no erro, risquinhos de tremor vermelhos dos dois lados da marca
            d = {8: 0, 9: 1, 10: 1}[f]
            a = 255 if f < 10 else 150
            for k in range(3):
                t.px(35 + k, 12 - d - k // 2, tinta[2], a)
                t.px(35 + k, 36 + d + k // 2, tinta[2], a)
                if f == 9:
                    t.px(36 + k, 10 - d - k // 2, tinta[3], 180)
                    t.px(36 + k, 38 + d + k // 2, tinta[3], 180)
    return t.c


# ------------------------------------------------------------------------------------------------ 4. troféu


def trofeu(f: int) -> np.ndarray:
    t = Tela()
    rng = np.random.default_rng(41)
    cx = 23.5

    # Base de madeira escura em dois degraus, plaquinha de latão.
    veio = veio_madeira(43)
    b1 = retang(11, 41, 36, 46)
    sb = 0.55 - (XX - 11) / 70 + np.where(YY == 41, 0.35, 0) - np.where(YY == 46, 0.12, 0)
    sb = sb + np.where(YY == 42, 0.12, 0)
    t.parte(b1, MADEIRA_ESC, sb, ajuste=veio)
    b2 = retang(14, 37, 33, 40)
    sb2 = 0.58 - (XX - 14) / 60 + np.where(YY == 37, 0.35, 0) - np.where(YY == 40, 0.15, 0)
    t.parte(b2, MADEIRA_ESC, sb2, ajuste=veio)
    placa = retang(17, 42, 30, 45)
    sp = metal(*normal_plano(-0.3, -0.1, 1)) + np.where(YY == 42, 0.15, 0) - (XX - 17) / 50
    t.parte(placa, LATAO, sp, separa=1)
    for x in range(19, 29):
        if x % 3:
            t.px(43, x, LATAO[2])
    for x in range(20, 28):
        if x % 4 != 1:
            t.px(44, x, LATAO[3])
    t.px(42, 17, LATAO[6]); t.px(45, 30, LATAO[1])
    # lasca no degrau de baixo
    t.c[41, 36] = 0; t.px(42, 36, MADEIRA_ESC[1])

    # Pé de ouro (disco em degraus).
    nb = normal_cil_v(cx, 7.5)
    pe = retang(17, 34, 30, 36)
    t.parte(pe, OURO, metal_cil(cx, 7.2) + np.where(YY == 34, 0.18, 0) - np.where(YY == 36, 0.12, 0), separa=1)
    pe2 = retang(19, 32, 28, 33)
    t.parte(pe2, OURO, metal_cil(cx, 5.2) + np.where(YY == 32, 0.15, 0))
    # Haste e nó.
    t.parte(retang(22, 27, 25, 31), OURO, metal_cil(cx, 2.3))
    t.parte(elipse(cx, 29.2, 3.3, 1.7), OURO, metal(*normal_esfera(cx, 29.2, 3.5, 2.0)))

    # Alças (anéis) dos dois lados, atrás do corpo.
    for sgn in (-1, 1):
        hx = cx + sgn * 12.2
        hy = 17.0
        rr = np.hypot((XX - hx) / 4.6, (YY - hy) / 5.4)
        anel = (rr <= 1.0) & (rr >= 0.55) & ((XX - cx) * sgn > 8)
        ang = np.arctan2(YY - hy, XX - hx)
        q = np.clip((rr - 0.78) / 0.25, -1, 1)
        nx, ny, nz = q * np.cos(ang), q * np.sin(ang), np.sqrt(np.clip(1 - q * q, 0, 1))
        t.parte(anel, OURO, metal(nx, ny, nz))
        # a voltinha de cima
        t.parte(elipse(hx + sgn * 1.0, hy - 5.0, 1.4, 1.2), OURO, metal(*normal_esfera(hx + sgn * 1, hy - 5, 1.6)))

    # Corpo da taça (tigela redonda).
    top, fundo_y = 10, 27
    hw = 12.0 * np.clip(1 - np.clip((YY - top) / 17.5, 0, 1) ** 2.6, 0, 1) ** 0.62
    hw = np.maximum(hw, np.where(YY >= 24, 2.2, 0))
    corpo = (np.abs(XX - cx) <= hw) & (YY >= top) & (YY <= fundo_y)
    u = np.clip((XX - cx) / np.maximum(hw, 0.5), -1, 1)
    vy = np.clip((YY - top) / 18.5, 0, 1)
    sc = perfil_metal(u) - 0.22 * vy ** 2 + 0.06
    # gomos: frisos verticais na metade de baixo
    gomo = (YY >= 21) & (np.abs(np.sin((u * 2.6) * math.pi)) < 0.22)
    aj = np.where(gomo, -1, 0)
    t.parte(corpo, OURO, sc, ajuste=aj)
    # Boca: aro largo e o fundo escuro visto de cima.
    boca = elipse(cx, top + 0.5, 12.6, 2.5)
    t.parte(boca, OURO, np.full((Q, Q), 0.88) - np.clip((XX - cx) / 30, 0, 0.3), separa=None)
    interior = elipse(cx, top + 0.6, 10.8, 1.5)
    si = 0.08 + 0.35 * np.clip((XX - cx + 4) / 16, 0, 1)        # a parede do fundo (direita) pega luz
    t.parte(interior, OURO, si, quina=0, fundo=0, separa=None)
    # Friso abaixo do aro.
    friso = corpo & ((YY == top + 4))
    t.parte(friso, OURO, np.full((Q, Q), 0.32) + 0.25 * (u < -0.2))
    friso2 = corpo & (YY == top + 3)
    t.parte(friso2, OURO, np.full((Q, Q), 0.95) - 0.4 * (u > 0.4))

    # Gemas: rubi no meio, safiras dos lados.
    RUBI_ARTE = """
..a..
.bdc.
adecb
.bcb.
..a..
"""
    SAF_ARTE = """
.a.
bdb
.a.
"""
    t.carimba(17, 22, RUBI_ARTE, {"a": RUBI[0], "b": RUBI[1], "c": RUBI[2], "d": RUBI[3], "e": RUBI[4]})
    for x0 in (14, 30):
        t.carimba(17, x0, SAF_ARTE, {"a": SAFIRA[0], "b": SAFIRA[1], "d": SAFIRA[3]})
    # engastes (bolinhas de ouro em volta do rubi)
    for (y, x) in ((16, 24), (22, 24), (19, 21), (19, 26)):
        pass
    # louro gravado na faixa de baixo
    for x in range(int(cx) - 6, int(cx) + 8, 3):
        t.px(23, x, OURO[2])
        t.px(24, x + 1, OURO[2])

    # Brilho que corre: faixa diagonal sobre o ouro (quadros 0 a 7).
    if f < 8:
        pos = -6 + f * 6.2
        faixa = np.abs((XX - 11) + (YY - 8) * 0.8 - pos) <= 1.2
        ouro_mask = np.zeros((Q, Q), bool)
        cores = t.c[..., :3].astype(int)
        for c in OURO[2:]:
            ouro_mask |= (np.abs(cores - c.astype(int)).sum(-1) < 6)
        alvo = faixa & ouro_mask & t.ocupado & (YY < 37)
        t.c[alvo, :3] = OURO[6]
        alvo2 = (np.abs((XX - 11) + (YY - 8) * 0.8 - pos + 2.2) <= 0.6) & ouro_mask & (YY < 37)
        t.c[alvo2, :3] = OURO[5]

    t.contorno()
    # Faíscas nos quadros 8 a 15 (e uma pequena no começo).
    agenda = {8: [(9, 13, 2)], 9: [(9, 13, 3)], 10: [(9, 13, 1), (25, 36, 1)], 11: [(25, 36, 2)],
              12: [(25, 36, 1), (4, 30, 2)], 13: [(4, 30, 3)], 14: [(4, 30, 1)], 15: [(31, 12, 1)],
              0: [(31, 12, 2)], 1: [(31, 12, 1)]}
    for (y, x, tam) in agenda.get(f, []):
        faisca(t, y, x, tam)
    return t.c


# ------------------------------------------------------------------------------------------------ 5. pergaminho


def selo_de_cera(sx, sy) -> Tela:
    """Selo de cera vermelha sobre duas fitas azuis: borda irregular com uma gota escorrida, um sulco em anel prensado
    pelo sinete (a parede de baixo à direita pega a luz) e um osso em relevo no meio, com sombra embaixo."""
    t = Tela()
    # Fitas (atrás do selo), abertas em V, com a ponta recortada.
    for sgn in (-1, 1):
        a = (sx + sgn * 2.0, sy + 5.0)
        b = (sx + sgn * 7.0, sy + 10.0)
        m, tt, tr = segmento(*a, *b, 1.5)
        sf = np.where(tr * sgn < 0, 0.75, 0.5) - tt * 0.15
        sf = sf + np.where((tt > 0.45) & (tt < 0.6), -0.25, 0)       # a dobra da fita
        ponta = (np.abs((XX - b[0]) - sgn * (YY - b[1])) < 0.9) & (tt > 0.85)
        t.parte(m & ~ponta, SAFIRA, sf, separa=None, quina=0)
    t.contorno()
    cx, cy = int(round(sx)), int(round(sy))
    ang = np.arctan2(YY - cy, XX - cx)
    rr = np.hypot(XX - cx, YY - cy)
    raio = 7.3 + 0.4 * np.sin(ang * 5 + 0.7) + 0.2 * np.sin(ang * 3 - 1.1)
    raio = raio + 1.2 * np.exp(-((ang - 2.2) / 0.2) ** 2)         # gota escorrida embaixo à esquerda
    selo = rr <= raio
    luz = np.cos(ang - (-2.3))                                    # 1 virado para cima/esquerda, -1 para baixo/direita
    corpo = rr >= 5.6
    tom = np.where(corpo, 3 + np.round(1.4 * luz), 3)
    tom = np.where(corpo & (rr >= 6.5) & (luz > 0.3), tom - 1, tom)  # a beirada arredonda para fora
    parede = (rr >= 4.6) & (rr < 5.6)                             # a borda do campo prensado pelo sinete
    tom = np.where(parede, np.where(luz > 0.25, 1, np.where(luz < -0.35, 5, 2)), tom)
    campo = rr < 4.6
    tom = np.where(campo, 3, tom)
    t.parte(selo, CERA, tom / 6, quina=1, fundo=1, separa=None)
    borda = selo & ~(viz(selo, -1, 0) & viz(selo, 1, 0) & viz(selo, 0, -1) & viz(selo, 0, 1))
    t.c[borda & (luz < 0.3), :3] = CERA[0]
    t.c[borda & (luz >= 0.3), :3] = CERA[2]
    # osso em relevo
    OSSO = ["##...##", ".#####.", "##...##"]
    pts = {(cy - 1 + dy, cx - 3 + dx) for dy, l in enumerate(OSSO) for dx, ch in enumerate(l) if ch == "#"}
    for (y, x) in pts:
        if (y + 1, x) not in pts:
            t.px(y + 1, x, CERA[1])
    for (y, x) in pts:
        topo_l = (y - 1, x) not in pts or (y, x - 1) not in pts
        t.px(y, x, CERA[6] if topo_l else CERA[5])
    # brilho especular da cera
    t.px(cy - 5, cx - 3, CERA[6])
    t.px(cy - 6, cx - 1, CERA[5])
    t.px(cy - 4, cx - 4, CERA[5])
    return t


def pergaminho(f: int, abrir: bool = False) -> np.ndarray:
    t = Tela()
    ph = f / NQ
    topo = 6.0
    if abrir:
        p = min(1.0, f / 11)
        p = 1 - (1 - p) ** 2.2
        y_rolo = 10.5 + (41.0 - 10.5) * p
        if f >= 12:
            y_rolo = 41.0 + [0.8, 0.0, -0.4, 0.0][f - 12]
        r_rolo = 2.4 + 1.6 * (1 - p)
        onda_amp = 0.35
        desloc_rolo = 0
    else:
        y_rolo = 41.0 + 0.6 * math.sin(2 * math.pi * ph)
        r_rolo = 2.4
        onda_amp = 1.0
        desloc_rolo = round(0.9 * math.sin(2 * math.pi * ph - 0.6))
    # Deslocamento horizontal de cada linha do papel (a onda que desce).
    def dx_linha(y):
        if y <= topo + 2:
            return 0
        k = (y - topo) / (y_rolo - topo + 1e-6)
        return int(round(onda_amp * k * math.sin(2 * math.pi * (ph - (y - topo) / 22))))

    # Conteúdo do papel em coordenadas próprias (sem a onda), depois cisalhado linha a linha.
    folha = Tela()
    pap = retang(11, int(topo) + 1, 36, 46)
    n = ruido(51, 0.9)
    s = 0.74 + 0.09 * n
    s = s - np.clip((XX - 30) / 20, 0, 0.12) + np.clip((16 - XX) / 20, 0, 0.08)
    aj = np.zeros((Q, Q), int)
    rng = np.random.default_rng(52)
    aj[(ruido(58, 1.2) > 0.55)] -= 1
    aj[rng.random((Q, Q)) < 0.05] -= 1
    folha.parte(pap, PERGAMINHO, s, ajuste=aj, quina=0, fundo=0, separa=None)
    # beiradas mais escuras (envelhecido) e pequenas mordidas
    for y in range(Q):
        for x in (11, 36):
            if folha.c[y, x, 3]:
                folha.c[y, x, :3] = PERGAMINHO[2] if x == 36 else PERGAMINHO[3]
    # Título (duas linhas de tinta) e texto
    tinta = TINTA_NANQUIM
    for y, x0, x1, forte in ((11, 16, 31, True), (14, 14, 33, False), (16, 14, 30, False), (18, 14, 32, False),
                             (20, 14, 26, False)):
        for x in range(x0, x1 + 1):
            if forte:
                folha.px(y, x, tinta[0] if x % 5 else tinta[1])
                if x % 3 == 0:
                    folha.px(y - 1, x, tinta[1], 180)
            elif (x * 7 + y * 5) % 8 not in (0, 3):
                folha.px(y, x, tinta[1] if (x + y) % 4 else tinta[2], 210)
    # fio dourado decorativo sob o título
    for x in range(16, 32):
        folha.px(12, x, OURO[3] if x % 2 else OURO[4], 230)
    # Recorta a folha até o rolo de baixo e aplica a onda.
    y_fim = int(round(y_rolo))
    for y in range(int(topo) + 1, min(Q, y_fim + 1)):
        dx = dx_linha(y)
        linha = folha.c[y].copy()
        if dx:
            linha = np.roll(linha, dx, axis=0)
        # luz da onda: faixas mais claras/escuras descendo
        fase = math.sin(2 * math.pi * (ph - (y - topo) / 22) + 1.2) * onda_amp
        ok = linha[:, 3] > 0
        if fase > 0.75:
            linha[ok, :3] = np.clip(linha[ok, :3].astype(int) + 10, 0, 255).astype(np.uint8)
        elif fase < -0.75:
            linha[ok, :3] = np.clip(linha[ok, :3].astype(int) - 12, 0, 255).astype(np.uint8)
        t.c[y] = np.where(ok[:, None], linha, t.c[y])
    # sombra do papel curvando para dentro dos rolos
    for y in (int(topo) + 1, y_fim - 1):
        if 0 <= y < Q:
            ok = t.c[y, :, 3] > 0
            t.c[y, ok, :3] = (t.c[y, ok, :3].astype(int) * 0.82).astype(np.uint8)

    # Selo e fitas: peça rígida, vai junto com a onda pela linha do meio do selo (sem rasgar o desenho).
    sx, sy = 24, 29
    selo_t = selo_de_cera(sx + dx_linha(int(sy)), sy)
    corte = YY < y_fim - 1
    m = (selo_t.c[..., 3] > 0) & corte
    t.c[m] = selo_t.c[m]

    # Rolos de madeira com ponteiras de latão.
    def rolo(yc, r, dxr, xa=9, xb=38):
        m = retang(xa + dxr, yc - r, xb + dxr, yc + r - 0.01)
        n = normal_cil_h(yc, r + 0.3)
        sr = fosco(*n, 0.2) + 0.35 * brilho_spec(*n, 10)
        t.parte(m, MADEIRA, sr, ajuste=veio_madeira(55, freq=0.4) * 0, separa=1)
        for lado, xp in ((-1, xa - 3 + dxr), (1, xb + 1 + dxr)):
            mm = retang(xp, yc - r - 0.6, xp + 2, yc + r + 0.4)
            nn = normal_cil_h(yc, r + 0.9)
            t.parte(mm, LATAO, metal(*nn) + (0.1 if lado < 0 else -0.05), separa=1)
            # bolinha da ponta
            bx = xp - 1 if lado < 0 else xp + 3
            t.parte(elipse(bx, yc, 1.3, 1.3), LATAO, metal(*normal_esfera(bx, yc, 1.5)))
    rolo(topo, 2.4, 0)
    # cordão de pendurar
    for (y, x) in linha_px(13, 4, 23, 1) + linha_px(24, 1, 34, 4):
        if t.c[y, x, 3] == 0:
            t.px(y, x, CERA[3] if (x % 2) else CERA[1])
    rolo(y_rolo, r_rolo, desloc_rolo)
    t.contorno()
    if not abrir and f in (5, 6, 7):
        faisca(t, 25, 21 + dx_linha(29), {5: 1, 6: 2, 7: 1}[f])
    if abrir and f in (12, 13, 14):
        faisca(t, 25, 21, {12: 1, 13: 3, 14: 1}[f])
    return t.c


# ------------------------------------------------------------------------------------------------ 6. régua

DIGITOS = {
    "0": ["###", "#.#", "#.#", "#.#", "###"],
    "1": [".#.", "##.", ".#.", ".#.", "###"],
    "2": ["###", "..#", "###", "#..", "###"],
    "3": ["###", "..#", ".##", "..#", "###"],
    "4": ["#.#", "#.#", "###", "..#", "..#"],
    "5": ["###", "#..", "###", "..#", "###"],
}


def regua_corpo() -> Tela:
    t = Tela()
    x0, x1 = 3, 44
    face = retang(x0, 17, x1, 29)
    n = ruido(61, 0.5)
    s = 0.76 + 0.05 * n - (YY - 17) / 70 - (XX - x0) / 260
    veio = veio_madeira(62, horizontal=True, freq=0.8)
    t.parte(face, BUXO, s, ajuste=veio, quina=1)
    # espessura (borda da frente)
    t.parte(retang(x0, 30, x1, 31), BUXO, np.where(YY == 30, 0.42, 0.28) - (XX - x0) / 200)
    # chanfro da quina de cima
    t.parte(retang(x0, 17, x1, 17), BUXO, np.full((Q, Q), 0.97), separa=None)
    # ponteiras de latão nas duas pontas
    for xa, xb in ((x0, x0 + 1), (x1 - 1, x1)):
        m = retang(xa, 17, xb, 31)
        sp = metal(*normal_plano(-0.4 if xa == x0 else 0.4, -0.1, 1)) + np.where(YY == 17, 0.2, 0) - np.where(
            YY >= 30, 0.2, 0)
        t.parte(m, LATAO, sp, separa=1)
        t.px(23, xa, LATAO[6] if xa == x0 else LATAO[4])
        t.px(23, xb, LATAO[1])
    # marcas: a cada 2 px (curta), 4 (média), 8 (comprida com número)
    tinta = TINTA_NANQUIM
    for k, x in enumerate(range(6, 43, 2)):
        if (x - 6) % 8 == 0:
            comp = 5
        elif (x - 6) % 4 == 0:
            comp = 3
        else:
            comp = 2
        for y in range(18, 18 + comp):
            t.px(y, x, tinta[0])
        t.px(18 + comp, x, tinta[2], 140)
    for i, x in enumerate(range(6, 39, 8)):
        dig = DIGITOS[str(i)]
        for dy, l in enumerate(dig):
            for dx, ch in enumerate(l):
                if ch == "#":
                    t.px(24 + dy, x - 1 + dx, tinta[0])
    # desgaste: mancha de tinta, lasca na borda, riscos
    t.px(28, 33, tinta[2], 120); t.px(28, 34, tinta[2], 90); t.px(27, 34, tinta[2], 70)
    t.c[31, 27] = 0; t.c[31, 28] = 0; t.px(30, 27, BUXO[1])
    for (y, x) in ((26, 11), (27, 12), (21, 41)):
        t.px(y, x, BUXO[3])
    return t


def regua(f: int) -> np.ndarray:
    base = regua_corpo()
    t = Tela()
    t.c[:] = base.c
    pos = [6, 6, 8, 13, 20, 26, 30, 32, 31, 30, 30, 30, 28, 22, 14, 8][f]
    x = pos
    # Cursor de latão: moldura que abraça a régua, janela de vidro com o fio vermelho, seta em cima.
    xa, xb = x - 4, x + 4
    moldura = retang(xa, 15, xb, 33)
    janela = retang(xa + 2, 18, xb - 2, 29)
    nm = normal_cil_v(x, 5.2)
    sm = metal(*nm)
    sm = np.where(YY <= 16, sm + 0.15, sm)
    sm = np.where(YY >= 32, sm - 0.2, sm)
    t.parte(moldura & ~janela, LATAO, sm)
    # vidro: a régua por trás, fria e clara
    ys, xs = np.where(janela)
    for y, xx in zip(ys, xs):
        c = base.c[y, xx, :3].astype(float) * 0.88 + np.array([196, 222, 240]) * 0.12 + 8
        t.c[y, xx, :3] = np.clip(c, 0, 255).astype(np.uint8)
        t.c[y, xx, 3] = 255
    # reflexo diagonal no vidro
    for k in range(3):
        t.px(19 + k, xa + 2 + k, (250, 252, 255), 170)
    # fio vermelho
    for y in list(range(18, 23)) + [28, 29]:      # o fio vermelho para em cima e embaixo do número (deixa ler)
        t.px(y, x, (196, 36, 40) if y != 18 else (240, 96, 90))
    # parafusos da moldura
    for y in (16, 32):
        t.px(y, x, LATAO[0])
        t.px(y, x - 1, LATAO[6] if y == 16 else LATAO[4])
    # seta em cima
    seta = (YY >= 11) & (YY <= 14) & (np.abs(XX - x) <= (14 - YY) * 0.75 + 0.6)
    t.parte(seta, LATAO, np.where(XX < x, 0.85, 0.5) - (YY - 11) / 20, separa=None)
    # lingueta do polegar embaixo
    t.parte(retang(x - 2, 34, x + 2, 35), LATAO, np.where(XX < x, 0.6, 0.35))
    t.contorno()
    if f in (9, 10, 11):
        faisca(t, 16, xa + 1, {9: 1, 10: 3, 11: 1}[f])
    if f in (6, 7):
        # rastro de velocidade
        for k, yy in enumerate((21, 25)):
            for d in range(2, 5):
                t.px(yy, xa - d - 1, BUXO[6], 220 - d * 40)
    return t.c


# ------------------------------------------------------------------------------------------------ saída

ENFEITES = {
    "balanca": (balanca, "base", "Balança de dois pratos de latão sobre pé de madeira; o travessão oscila devagar e "
                                 "para nivelado (comparação entre duas coisas)."),
    "lupa": (lupa, "centro", "Lupa de latão e cabo de madeira passando sobre um pergaminho com um fêmur a nanquim; na "
                             "lente o desenho aparece ampliado."),
    "carimbo-certo": (lambda f: carimbo(f, True), "base", "Carimbo de madeira que desce, bate e levanta deixando um ✓ "
                                                          "verde no papel."),
    "carimbo-errado": (lambda f: carimbo(f, False), "base", "Carimbo de madeira que desce, bate e levanta deixando um ✗ "
                                                            "vermelho no papel."),
    "trofeu": (trofeu, "base", "Taça de ouro com alças, rubi e safiras sobre base de madeira com plaquinha; brilho que "
                               "corre e faíscas (ranking, o que mais cai)."),
    "pergaminho": (pergaminho, "centro", "Pergaminho pendurado e aberto, com o selo de cera vermelho com um osso, "
                                         "tremulando de leve (o \"na prova\", a regra de ouro)."),
    "pergaminho-abrir": (lambda f: pergaminho(f, True), "centro", "Entrada do pergaminho: desenrola de uma vez e mostra "
                                                                  "o selo; sem laço, termina no quadro 0 de "
                                                                  "\"pergaminho\"."),
    "regua": (regua, "centro", "Régua de madeira com marcas e números de 0 a 4; o cursor de latão corre, para no 3 "
                               "e volta (a régua de números do vídeo)."),
}


def gerar():
    SAIDA.mkdir(parents=True, exist_ok=True)
    manifesto = {}
    folhas = {}
    for nome, (fn, ancora, desc) in ENFEITES.items():
        folha = np.zeros((Q, Q * NQ, 4), np.uint8)
        for k in range(NQ):
            folha[:, k * Q:(k + 1) * Q] = fn(k)
        Image.fromarray(folha).save(SAIDA / f"{nome}.png", optimize=True)
        folhas[nome] = folha
        item = {"arquivo": f"/pixel/enfeites/{nome}.png", "quadro": [Q, Q], "quadros": NQ, "fps": FPS,
                "ancora": ancora, "descricao": desc}
        if nome == "pergaminho-abrir":
            item["laco"] = False
        manifesto[nome] = item
    (SAIDA / "enfeites-b.json").write_text(json.dumps(manifesto, ensure_ascii=False, indent=2) + "\n")
    return folhas


def previa(folhas, pasta: Path, escala=5, quadros=None):
    pasta.mkdir(parents=True, exist_ok=True)
    fundos = [(245, 238, 222, 255), (34, 30, 40, 255)]
    quadros = quadros or list(range(NQ))
    nomes = list(folhas)
    larg = len(quadros) * Q * escala
    alt = len(nomes) * Q * escala
    img = Image.new("RGBA", (larg, alt * 2))
    for b, fundo in enumerate(fundos):
        for i, nome in enumerate(nomes):
            for j, k in enumerate(quadros):
                q = Image.fromarray(folhas[nome][:, k * Q:(k + 1) * Q]).resize((Q * escala, Q * escala), Image.NEAREST)
                bg = Image.new("RGBA", q.size, fundo)
                bg.alpha_composite(q)
                img.paste(bg, (j * Q * escala, b * alt + i * Q * escala))
    img.save(pasta / "enfeites-b-previa.png")
    return pasta / "enfeites-b-previa.png"


if __name__ == "__main__":
    folhas = gerar()
    if "--previa" in sys.argv:
        pasta = Path(sys.argv[sys.argv.index("--previa") + 1])
        print(previa(folhas, pasta))
    print("ok:", ", ".join(folhas))
