#!/usr/bin/env python3
"""Salão de Prova: cenário HD-2D dos vídeos do Orto Questões (09/12/2026).

Usado na abertura das paradas de prova (questões do TEOT e do TARO) e no simulado relâmpago do fim de cada vídeo.
Arte original feita por código (numpy + PIL): nada baixado, nada de IA de imagem, nenhum personagem de terceiros.

Um salão de exame medieval de pedra e madeira, visto do fundo da sala, sem ninguém (o mascote entra por cima depois):
- fileiras de carteiras em perspectiva, cada uma com a folha de prova (linhas de texto e as bolinhas A a D), tinteiro,
  pena e uma vela; bancos, gavetas abertas com livros, marcas de uso na madeira;
- na parede do fundo o quadro-negro com um fêmur desenhado a giz (traço de fratura no colo) e as alternativas A B C D;
  em cima dele o grande relógio de parede (os ponteiros marcam a hora de cada versão);
- o estrado do examinador com a mesa entalhada, a cadeira alta, pilhas de provas amarradas, sineta, selo de cera e
  uma ampulheta gigante de pé (a areia baixa ao longo do dia);
- duas janelas altas em arco com vitral de losangos; a luz entra em feixes volumétricos com poeira e desenha no chão e
  nas carteiras a mancha com a sombra dos caixilhos e das próprias carteiras (traçado de raio de verdade, em 3D);
- estandartes, arandelas, lustres de ferro, o arquivo de provas à esquerda, o teto de vigas, a passadeira vermelha.

A técnica é a das outras cenas (scripts/gerar_cena_biblioteca.py, gerar_cena_arena.py): pintura em pixel art pequena
(640 x 360), ampliação 3x e luz calculada por pixel. Aqui cada pixel pintado guarda também a profundidade e a normal
da superfície (as carteiras e o chão são planos 3D projetados), então a luz das velas, dos lustres, do sol e do luar é
calculada em 3D (distância, ângulo, sombra projetada), com profundidade de campo, bloom, mapeamento de tom, correção
de cor, vinheta e grão. Os 45% da esquerda ficam calmos e escuros (o vídeo escreve ali); os focos (relógio, quadro,
ampulheta, feixes) vão do centro para a direita.

Saída: public/pixel/videos/prova-{manha,tarde,noite}.webp (1920 x 1080) e prova-{hora}-960.webp (960 x 540).
Uso:   python3 scripts/cenarios/video_prova.py [manha|tarde|noite] [--debug --saida=PASTA]  (debug: salva o albedo 1x)
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
PASTA = RAIZ / "public" / "pixel" / "videos"
W, H, ESC = 640, 360, 3
F32 = np.float32
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "noite"

# Câmera: olho no fundo da sala, a 1,7 m do chão, olhando para a parede do quadro (perspectiva de um ponto).
FOC, CX, HY, OLHO, ZW = 300.0, 395.0, 150.0, 1.7, 8.5
Y_TETO = OLHO + (HY - 18) * ZW / FOC          # a parede do fundo sobe até y = 18
BASE_PAREDE = HY + FOC * OLHO / ZW            # y = 210: onde a parede encontra o chão
E = np.array([0.0, OLHO, 0.0], F32)

NF = np.array([0, 0, -1], F32)                # de frente para a câmera
NU = np.array([0, 1, 0], F32)                 # para cima
ND = np.array([0, -1, 0], F32)
NL = np.array([-1, 0, 0], F32)
NR = np.array([1, 0, 0], F32)
NS = np.array([0, 0.45, -0.89], F32)          # objetos pequenos (meio de frente, meio para cima)


# ─────────────────────────────── Utilidades ───────────────────────────────
def hexa(c: str) -> np.ndarray:
    c = c.lstrip("#")
    return np.array([int(c[i:i + 2], 16) for i in (0, 2, 4)], F32) / 255


def rampa(cores) -> np.ndarray:
    return np.array([hexa(c) for c in cores], F32)


def cor_de(c) -> np.ndarray:
    return hexa(c) if isinstance(c, str) else np.asarray(c, F32)


def projetar(X: float, Y: float, Z: float) -> tuple[float, float]:
    return CX + FOC * X / Z, HY - FOC * (Y - OLHO) / Z


def escala(Z: float) -> float:
    """Pixels por metro na profundidade Z."""
    return FOC / Z


def hv(*arrs) -> np.ndarray:
    """Hash inteiro -> 0..1 (determinístico, vetorizado)."""
    v = np.zeros(np.broadcast(*[np.asarray(a) for a in arrs]).shape, np.int64)
    for i, a in enumerate(arrs):
        v = (v * 1000003 + np.asarray(a, np.int64) * (7919 + i * 104729)) & 0xFFFFFFFF
    v = (v ^ (v >> 13)) * 1274126177 & 0xFFFFFFFF
    return (((v ^ (v >> 16)) & 0xFFFF) / 65535.0).astype(F32)


def vruido(x, y, s: int = 0) -> np.ndarray:
    """Ruído de valor suave em coordenadas contínuas."""
    x = np.asarray(x, F32)
    y = np.asarray(y, F32)
    xi, yi = np.floor(x), np.floor(y)
    fx, fy = x - xi, y - yi
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    xi = xi.astype(np.int64)
    yi = yi.astype(np.int64)
    a, b = hv(xi, yi, s), hv(xi + 1, yi, s)
    c, d = hv(xi, yi + 1, s), hv(xi + 1, yi + 1, s)
    return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy


def fbm(x, y, s: int = 0, oit: int = 3) -> np.ndarray:
    tot, amp, norm = 0.0, 1.0, 0.0
    for o in range(oit):
        tot = tot + vruido(np.asarray(x) * 2 ** o, np.asarray(y) * 2 ** o, s + o * 17) * amp
        norm += amp
        amp *= 0.5
    return tot / norm


BAYER4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], F32) / 16
BAYER = np.tile(BAYER4, (H // 4 + 1, W // 4 + 1))[:H, :W]


def pal(v, P: np.ndarray, yy, xx, pont: float = 0.7) -> np.ndarray:
    """Valor contínuo 0..1 -> tom de uma paleta, com pontilhado ordenado (pixel art)."""
    n = len(P)
    idx = np.floor(np.clip(v, 0, 0.9999) * n + (BAYER[yy % H, xx % W] - 0.5) * pont)
    return P[np.clip(idx, 0, n - 1).astype(np.int64)]


# ─────────────────────────────── Paletas ───────────────────────────────
PEDRA = rampa(["#1e1a17", "#2a2520", "#36302a", "#433b33", "#51483d", "#615648", "#736654", "#877862"])
PEDRA_CL = rampa(["#3a332c", "#4c443a", "#5e5446", "#716553", "#857762", "#9a8b73", "#b1a186"])
LAJE = rampa(["#1c1b1c", "#272527", "#333032", "#3f3b3c", "#4c4747", "#5a5453", "#6a6361", "#7c7470"])
MADEIRA = rampa(["#1e120a", "#2e1c10", "#422816", "#58361e", "#6e4628", "#865834", "#a06c40", "#ba8550"])
NOGUEIRA = rampa(["#140c08", "#20140c", "#2e1d12", "#3e2818", "#4f3420", "#62422a", "#785336"])
TAPETE = rampa(["#1e070b", "#300b12", "#46111b", "#5e1824", "#76202d", "#8e2a36", "#a63840"])
OURO = rampa(["#2e1c06", "#55360c", "#7e5414", "#a8741e", "#cf9a30", "#ecc256", "#f8de90", "#fff4cc"])
FERRO = rampa(["#08080b", "#111116", "#1a1a21", "#24242d", "#30303b", "#3e3e4b", "#50505e"])
ARDOSIA = rampa(["#0b110e", "#101814", "#141f1a", "#192620", "#1e2e26", "#24372d", "#2b4034"])
PAPEL = rampa(["#6e6450", "#8c8168", "#a99d80", "#c4b898", "#d8cdae", "#e8dfc4", "#f4eedb"])
CERA = rampa(["#7a6e58", "#a09478", "#c4b898", "#dcd2b4", "#efe8d2", "#fbf6e8"])
VINHO = rampa(["#1a050a", "#2c0912", "#420e1a", "#5a1424", "#721c2e", "#8a2638", "#a33444"])
MARINHO = rampa(["#060a18", "#0b1226", "#111b36", "#182548", "#20305a", "#2a3e6e", "#364e84"])
VERDE = rampa(["#06120c", "#0b1c13", "#10281b", "#163424", "#1d422e", "#26523a"])
GIZ = hexa("#dfe3d6")
AREIA = rampa(["#5a3818", "#7e5226", "#a06c34", "#bc8648", "#d2a062", "#e4bc82"])


# ─────────────────────────────── A tela (buffers com profundidade e normal) ───────────────────────────────
YY, XX = np.mgrid[0:H, 0:W]


class Cena:
    """Pintura em pixel art que guarda, por pixel: cor (albedo), profundidade Z (m), normal, emissão e tipo
    (0 vazio, 1 parede, 2 chão, 3 objeto, 4 vidro, 5 chama)."""

    def __init__(self) -> None:
        self.alb = np.zeros((H, W, 3), F32)
        self.z = np.full((H, W), 1e9, F32)
        self.n = np.zeros((H, W, 3), F32)
        self.n[:] = NF
        self.emis = np.zeros((H, W, 3), F32)
        self.tipo = np.zeros((H, W), np.int16)
        self.trans = np.zeros((H, W), F32)
        self.luzes: list[tuple] = []          # (X, Y, Z, cor, k, raio, grupo)
        self.chamas: list[tuple] = []         # (x, y, tamanho, grupo) em pixels da arte, para os halos
        self.sombra: list[tuple] = []         # caixas que fazem sombra ao sol (xmin, xmax, ymin, ymax, zmin, zmax)

    # ---- núcleo
    def put(self, sl, m, cor, z, n, tipo: int = 3, bias: float = 0.0, a=1.0, zteste: bool = True) -> None:
        zl = self.z[sl]
        zz = np.broadcast_to(np.asarray(z, F32), m.shape)
        ok = m & ((zz - bias) < zl) if zteste else m.copy()
        if not ok.any():
            return
        cor = np.broadcast_to(np.asarray(cor, F32), m.shape + (3,))
        aa = np.broadcast_to(np.asarray(a, F32), m.shape)
        alb = self.alb[sl]
        if np.all(aa[ok] >= 1):
            alb[ok] = cor[ok]
            forte = ok
        else:
            k = aa[ok][:, None]
            alb[ok] = alb[ok] * (1 - k) + cor[ok] * k
            forte = ok & (aa > 0.5)
        self.z[sl][forte] = zz[forte]
        nn = np.broadcast_to(np.asarray(n, F32), m.shape + (3,))
        self.n[sl][forte] = nn[forte]
        self.tipo[sl][forte] = tipo

    @staticmethod
    def _bbox(x0, y0, x1, y1):
        xa, xb = max(0, int(math.floor(x0))), min(W, int(math.ceil(x1)) + 1)
        ya, yb = max(0, int(math.floor(y0))), min(H, int(math.ceil(y1)) + 1)
        return xa, ya, xb, yb

    def mascara(self, m, cor, z, n=NF, tipo=3, bias=0.0, a=1.0) -> None:
        """Máscara do quadro inteiro; `cor` pode ser (3,) ou (H, W, 3)."""
        ys, xs = np.nonzero(m)
        if len(ys) == 0:
            return
        sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        c = np.asarray(cor, F32)
        c = c[sl] if c.ndim == 3 else c
        zz = np.asarray(z, F32)
        zz = zz[sl] if zz.ndim == 2 else zz
        nn = np.asarray(n, F32)
        nn = nn[sl] if nn.ndim == 3 else nn
        aa = np.asarray(a, F32)
        aa = aa[sl] if aa.ndim == 2 else aa
        self.put(sl, m[sl], c, zz, nn, tipo, bias, aa)

    def p(self, x, y, cor, z, n=NS, tipo=3, a=1.0, bias=0.0) -> None:
        x, y = int(round(x - 0.5)), int(round(y - 0.5))
        if 0 <= x < W and 0 <= y < H:
            self.put((slice(y, y + 1), slice(x, x + 1)), np.ones((1, 1), bool), cor_de(cor), z, n, tipo, bias, a)

    def ret(self, x0, y0, w, h, cor, z, n=NF, tipo=3, a=1.0, bias=0.0) -> None:
        xa, xb = max(0, int(x0)), min(W, int(x0) + int(w))
        ya, yb = max(0, int(y0)), min(H, int(y0) + int(h))
        if xa >= xb or ya >= yb:
            return
        self.put((slice(ya, yb), slice(xa, xb)), np.ones((yb - ya, xb - xa), bool), cor_de(cor), z, n, tipo, bias, a)

    def linha(self, x0, y0, x1, y1, cor, z, n=NS, tipo=3, a=1.0, bias=0.0) -> None:
        k = int(max(abs(x1 - x0), abs(y1 - y0))) + 1
        for i in range(k + 1):
            t = i / max(k, 1)
            self.p(x0 + (x1 - x0) * t + 0.5, y0 + (y1 - y0) * t + 0.5, cor, z, n, tipo, a, bias)

    def poligono(self, pts, cor, z, n=NF, tipo=3, a=1.0, bias=0.0, tex=None) -> np.ndarray | None:
        xs_ = [q[0] for q in pts]
        ys_ = [q[1] for q in pts]
        xa, ya, xb, yb = self._bbox(min(xs_), min(ys_), max(xs_), max(ys_))
        if xa >= xb or ya >= yb:
            return None
        im = Image.new("L", (xb - xa, yb - ya), 0)
        ImageDraw.Draw(im).polygon([(px - xa, py - ya) for px, py in pts], fill=255)
        m = np.asarray(im) > 127
        if not m.any():
            return None
        sl = (slice(ya, yb), slice(xa, xb))
        c = tex(YY[sl], XX[sl], m) if tex is not None else cor_de(cor)
        self.put(sl, m, c, z, n, tipo, bias, a)
        return m

    def elipse(self, cx, cy, rx, ry, cor, z, n=NS, tipo=3, a=1.0, bias=0.0, tex=None) -> None:
        xa, ya, xb, yb = self._bbox(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1)
        if xa >= xb or ya >= yb:
            return
        sl = (slice(ya, yb), slice(xa, xb))
        yy, xx = YY[sl], XX[sl]
        d = ((xx + 0.5 - cx) / max(rx, 0.3)) ** 2 + ((yy + 0.5 - cy) / max(ry, 0.3)) ** 2
        m = d <= 1
        if not m.any():
            return
        c = tex(yy, xx, d) if tex is not None else cor_de(cor)
        self.put(sl, m, c, z, n, tipo, bias, a)

    # ---- planos 3D
    def plano(self, pts, tex, tipo=3, bias=0.0, borda: float = 0.12, n=None) -> None:
        """Quadrilátero 3D (cantos em metros): projeta, preenche e chama tex(PX, PY, PZ, n, yy, xx) para a cor."""
        P = np.array(pts, F32)
        if n is None:
            n = np.cross(P[1] - P[0], P[2] - P[0])
            n = n / max(np.linalg.norm(n), 1e-9)
        n = np.asarray(n, F32)
        if np.dot(n, E - P[0]) < 0:
            n = -n
        if np.dot(n, E - P[0]) < 1e-4:
            return
        xy = [projetar(*p) for p in P]
        xs_ = [q[0] for q in xy]
        ys_ = [q[1] for q in xy]
        xa, ya, xb, yb = self._bbox(min(xs_), min(ys_), max(xs_), max(ys_))
        if xa >= xb or ya >= yb:
            return
        im = Image.new("L", (xb - xa, yb - ya), 0)
        ImageDraw.Draw(im).polygon([(px - xa, py - ya) for px, py in xy], fill=255)
        m = np.asarray(im) > 127
        if not m.any():
            return
        sl = (slice(ya, yb), slice(xa, xb))
        yy, xx = YY[sl], XX[sl]
        dx = (xx + 0.5 - CX) / FOC
        dy = -(yy + 0.5 - HY) / FOC
        den = n[0] * dx + n[1] * dy + n[2]
        den = np.where(np.abs(den) < 1e-6, 1e-6, den)
        t = np.dot(n, P[0] - E) / den
        t = np.clip(t, 0.2, 60).astype(F32)
        PX, PY, PZ = dx * t, OLHO + dy * t, t
        cor = np.array(tex(PX, PY, PZ, n, yy, xx), F32)
        if cor.ndim == 1:
            cor = np.broadcast_to(cor, m.shape + (3,)).copy()
        if borda:
            cima = np.zeros_like(m)
            cima[1:] = m[:-1]
            baixo = np.zeros_like(m)
            baixo[:-1] = m[1:]
            esq = np.zeros_like(m)
            esq[:, 1:] = m[:, :-1]
            dir_ = np.zeros_like(m)
            dir_[:, :-1] = m[:, 1:]
            luz = m & (~cima | ~esq)
            som = m & (~baixo | ~dir_) & ~luz
            cor[luz] *= 1 + borda
            cor[som] *= 1 - borda * 0.9
        self.put(sl, m, cor, PZ, n, tipo, bias)

    def caixa(self, X0, X1, Y0, Y1, Z0, Z1, tex, borda=0.12, sombra: bool = True, tipo=3, so=None) -> None:
        """Caixa 3D alinhada aos eixos; pinta só as faces que a câmera vê."""
        faces = []
        faces.append(("frente", [(X0, Y0, Z0), (X1, Y0, Z0), (X1, Y1, Z0), (X0, Y1, Z0)], NF))
        if Y1 < OLHO:
            faces.append(("topo", [(X0, Y1, Z0), (X1, Y1, Z0), (X1, Y1, Z1), (X0, Y1, Z1)], NU))
        if Y0 > OLHO:
            faces.append(("base", [(X0, Y0, Z0), (X1, Y0, Z0), (X1, Y0, Z1), (X0, Y0, Z1)], ND))
        if X1 < 0:
            faces.append(("dir", [(X1, Y0, Z0), (X1, Y0, Z1), (X1, Y1, Z1), (X1, Y1, Z0)], NR))
        if X0 > 0:
            faces.append(("esq", [(X0, Y0, Z0), (X0, Y0, Z1), (X0, Y1, Z1), (X0, Y1, Z0)], NL))
        for nome, pts, n in faces:
            if so is not None and nome not in so:
                continue
            self.plano(pts, lambda PX, PY, PZ, n_, yy, xx, nome=nome: tex(PX, PY, PZ, nome, yy, xx),
                       tipo=tipo, borda=borda, n=n)
        if sombra:
            self.sombra.append((X0, X1, Y0, Y1, Z0, Z1))

    def chama(self, x, y, tam: float, z, grupo: str, X=None, Y=None, Z=None, cor="#ffb050", k=0.6, raio=0.7) -> None:
        """Chama de vela (pixel art + emissão); acesa conforme o grupo e a hora. Registra a luz 3D e o halo."""
        acesa = aceso(grupo)
        if not acesa:
            self.p(x, y, "#1a120c", z, tipo=3)
            self.p(x, y - 1, "#3a2a20", z, tipo=3, a=0.6)
            return
        forma = [(0, 0, "#ff9a2a", 1.0), (0, -1, "#ffe7a0", 1.0)]
        if tam >= 1.5:
            forma += [(-1, 0, "#e8601a", 0.8), (1, 0, "#e8601a", 0.8), (0, -2, "#fff6d0", 1.0), (0, -3, "#ffb040", 0.8),
                      (-1, -1, "#ff9a2a", 0.8), (1, -1, "#ff8a20", 0.6)]
        if tam >= 2.5:
            forma += [(0, -4, "#ff8020", 0.6), (-1, -2, "#ffd860", 0.8), (1, -3, "#ff9a2a", 0.5)]
        for dx, dy, c, a in forma:
            self.p(x + dx, y + dy, c, z - 0.01, tipo=5, a=a)
            xi, yi = int(round(x + dx - 0.5)), int(round(y + dy - 0.5))
            if 0 <= xi < W and 0 <= yi < H:
                self.emis[yi, xi] += hexa(c) * 1.6 * a
        self.chamas.append((x, y - 1 - tam * 0.4, tam, grupo))
        if X is not None:
            self.luzes.append((X, Y, Z, cor, k, raio, grupo))


def aceso(grupo: str) -> bool:
    """Quais luzes estão acesas em cada hora: de noite tudo; à tarde as arandelas e o castiçal do examinador."""
    if PERIODO == "noite":
        return True
    if PERIODO == "tarde":
        return grupo in ("arandela", "examinador")
    return False


# ─────────────────────────────── Teto ───────────────────────────────
def teto(c: Cena) -> None:
    """Forro de tábuas com vigas que fogem para o fundo e a grande viga-mestra junto da parede."""
    sl = (slice(0, 18), slice(0, W))
    yy, xx = YY[sl], XX[sl]
    dy = -(yy + 0.5 - HY) / FOC
    t = (Y_TETO - OLHO) / dy
    X = (xx + 0.5 - CX) / FOC * t
    Z = t
    viga = (np.abs(((X + 0.2) / 1.6) % 1 - 0.5) < 0.09)
    quina = (np.abs(((X + 0.2) / 1.6) % 1 - 0.5) < 0.09) & (np.abs(((X + 0.2) / 1.6) % 1 - 0.5) > 0.06)
    tabua = np.abs(((X * 6.25) % 1) - 0.5) > 0.44
    v = 0.34 + 0.12 * fbm(X * 2, Z * 9, 3) + 0.08 * hv(np.floor(X * 6.25), 5) - 0.14 * tabua
    v = np.where(viga, 0.44 + 0.1 * fbm(X * 9, Z * 3, 4) - 0.12 * quina * (X < 0) + 0.06 * quina * (X > 0), v)
    v -= 0.22 * np.clip((Z - 7.4) / 1.1, 0, 1) * 0          # (a viga-mestra vem abaixo)
    cor = pal(v, NOGUEIRA, yy, xx)
    c.put(sl, np.ones(yy.shape, bool), cor, Z, ND, tipo=1)
    # viga-mestra junto da parede (y 11..18), com cachorros entalhados
    for y in range(10, 18):
        k = (y - 10) / 8
        for x in range(W):
            vv = 0.62 - 0.35 * k + 0.08 * float(vruido(x / 7, y / 2, 31)) - (0.12 if y == 17 else 0)
            if y == 10:
                vv = 0.78
            c.p(x + 0.5, y + 0.5, pal(np.array(vv), MADEIRA, np.array(y), np.array(x)), 7.95, NF, tipo=1)
    for x0 in range(-6, W, 46):
        for j in range(7):
            larg = 5 - j * 0.5
            for dx in range(int(-larg), int(larg) + 1):
                k = 0.7 if dx < -larg + 1.5 else 0.42 if dx > larg - 1.5 else 0.55
                c.p(x0 + dx + 0.5, 17 + j + 0.5, pal(np.array(k - j * 0.03), MADEIRA, np.array(17 + j), np.array(x0 + dx)),
                    7.95, NF, tipo=1)
        c.p(x0 + 0.5, 24.5, MADEIRA[1], 7.95, NF, tipo=1)
        # ferragem
        c.p(x0 - 2 + 0.5, 12.5, FERRO[4], 7.9)
        c.p(x0 + 2 + 0.5, 12.5, FERRO[3], 7.9)


# ─────────────────────────────── Parede do fundo ───────────────────────────────
def parede(c: Cena) -> None:
    """Pedra de cantaria (bloco a bloco, com lascas, manchas e fuligem), friso entalhado e lambri de madeira."""
    sl = (slice(18, int(BASE_PAREDE)), slice(0, W))
    yy, xx = YY[sl], XX[sl]
    fila = (yy - 18) // 9
    desl = (fila % 2) * 9 + (hv(fila, 3) * 6).astype(np.int64)
    bx = (xx + desl) // 19
    junta_h = ((yy - 18) % 9) == 0
    junta_v = ((xx + desl) % 19) == 0
    u = ((xx + desl) % 19) / 19.0
    w = ((yy - 18) % 9) / 9.0
    bloco = hv(bx, fila, 11)
    v = 0.40 + 0.16 * (bloco - 0.5) + 0.12 * (fbm(xx / 6, yy / 6, 12, 3) - 0.5)
    v += 0.06 * (w < 0.2) - 0.06 * (u > 0.88) - 0.04 * (w > 0.85)              # quina de luz em cima, sombra à direita
    lasca = (vruido(xx / 3, yy / 3, 14) > 0.82) & (bloco > 0.6)
    v -= 0.12 * lasca
    mancha = np.clip(fbm(xx / 40, yy / 22, 15, 3) - 0.55, 0, 1) * 1.2           # umidade escorrida
    v -= mancha * 0.35 * np.clip((yy - 40) / 120, 0, 1)
    v = np.where(junta_h | junta_v, 0.12 + 0.05 * hv(xx, yy, 2), v)
    cor = pal(v, PEDRA, yy, xx)
    c.put(sl, np.ones(yy.shape, bool), cor, ZW, NF, tipo=1)
    # friso entalhado logo abaixo da viga (y 25..31): moldura, dentículos e sombra
    for x in range(W):
        c.p(x + 0.5, 25.5, PEDRA_CL[5], ZW - 0.12, NF, tipo=1)
        c.p(x + 0.5, 26.5, PEDRA_CL[3], ZW - 0.12, NF, tipo=1)
        den = (x % 6) < 3
        c.p(x + 0.5, 27.5, PEDRA_CL[4] if den else PEDRA[2], ZW - 0.1, NF, tipo=1)
        c.p(x + 0.5, 28.5, PEDRA_CL[3] if den else PEDRA[1], ZW - 0.1, NF, tipo=1)
        c.p(x + 0.5, 29.5, PEDRA_CL[2] if den else PEDRA[1], ZW - 0.1, NF, tipo=1)
        c.p(x + 0.5, 30.5, PEDRA[1], ZW - 0.05, NF, tipo=1)
    # lambri: almofadas de madeira com moldura, rodapé e friso de cima
    y0, y1 = 182, int(BASE_PAREDE)
    sl = (slice(y0, y1), slice(0, W))
    yy, xx = YY[sl], XX[sl]
    painel = xx // 34
    px = xx % 34
    py = yy - y0
    v = 0.42 + 0.12 * (fbm(xx / 2, yy / 14, 21, 3) - 0.5) + 0.05 * (hv(painel, 4) - 0.5)
    almofada = (px > 4) & (px < 30) & (py > 5) & (py < 22)
    chanfro_l = almofada & ((px == 5) | (py == 6))
    chanfro_s = almofada & ((px == 29) | (py == 21))
    v = np.where(almofada, v + 0.08, v)
    v = np.where(chanfro_l, 0.72, v)
    v = np.where(chanfro_s, 0.2, v)
    v = np.where((px == 0), 0.18, v)
    v = np.where(py < 2, 0.7 - py * 0.25, v)
    v = np.where(py >= 24, 0.3 + 0.1 * (py == 24), v)
    v = np.where(py >= 26, 0.16 + 0.04 * hv(xx, 1), v)
    risco = (vruido(xx / 1.5, yy * 3, 22) > 0.9) & almofada
    v -= 0.12 * risco
    c.put(sl, np.ones(yy.shape, bool), pal(v, MADEIRA, yy, xx), ZW - 0.04, NF, tipo=1)
    # sombra de contato entre o lambri e a pedra
    for x in range(W):
        c.p(x + 0.5, y0 - 0.5, PEDRA[0], ZW - 0.02, NF, tipo=1)


def pilastra(c: Cena, x0: int, larg: int, y_top: int = 31) -> None:
    """Pilastra de pedra: capitel com volutas simples, fuste de blocos com junta, base moldurada e a face lateral."""
    Xc = (x0 + larg / 2 - CX) * ZW / FOC
    lado = 2 if Xc < -0.3 else -2 if Xc > 0.3 else 0          # a face lateral aparece do lado do ponto de fuga
    zf = ZW - 0.25
    yb = 182
    for y in range(y_top, yb):
        for x in range(x0, x0 + larg):
            u = (x - x0) / (larg - 1)
            bloco = (y - y_top) // 11
            junta = (y - y_top) % 11 == 0
            v = 0.5 + 0.12 * float(hv(bloco, x0, 7) - 0.5) + 0.1 * float(vruido(x / 3, y / 3, 8) - 0.5) + 0.07 * float(hv(x, y, 9) - 0.5)
            v += 0.12 if u < 0.15 else -0.1 if u > 0.85 else 0
            if junta:
                v = 0.2
            c.p(x + 0.5, y + 0.5, pal(np.array(v), PEDRA_CL, np.array(y), np.array(x)), zf, NF, tipo=1)
        if lado:
            for k in range(abs(lado)):
                xs = x0 + larg + k if lado > 0 else x0 - 1 - k
                v = 0.3 - 0.06 * k + (0.0 if (y - y_top) % 11 else -0.12)
                c.p(xs + 0.5, y + 0.5, pal(np.array(v), PEDRA_CL, np.array(y), np.array(xs)), zf + 0.1,
                    NR if lado > 0 else NL, tipo=1)
    # capitel: três molduras que se alargam
    for j, (ext, v) in enumerate(((3, 0.8), (2, 0.6), (1, 0.42), (2, 0.7), (1, 0.5))):
        y = y_top + j
        for x in range(x0 - ext, x0 + larg + ext):
            vv = v + (0.08 if x < x0 + 2 else -0.08 if x > x0 + larg - 3 else 0)
            c.p(x + 0.5, y + 0.5, pal(np.array(vv), PEDRA_CL, np.array(y), np.array(x)), zf - 0.05, NF, tipo=1)
    # base moldurada
    for j, (ext, v) in enumerate(((1, 0.65), (2, 0.5), (2, 0.4), (3, 0.62), (3, 0.36))):
        y = yb - 5 + j
        for x in range(x0 - ext, x0 + larg + ext):
            c.p(x + 0.5, y + 0.5, pal(np.array(v), PEDRA_CL, np.array(y), np.array(x)), zf - 0.05, NF, tipo=1)


def arandela(c: Cena, x: int, y: int) -> None:
    """Arandela de ferro com prato, vela e a fuligem na pedra acima dela."""
    zf = ZW - 0.45
    # fuligem
    for j in range(26):
        for dx in range(-4, 5):
            a = (1 - j / 26) * math.exp(-(dx / (1.5 + j * 0.12)) ** 2) * 0.55
            if a > 0.05:
                c.p(x + dx + 0.5, y - 6 - j + 0.5, "#0c0908", ZW - 0.26, NF, tipo=1, a=a)
    # placa e braço
    for j in range(7):
        c.p(x + 0.5, y + 4 + j + 0.5, FERRO[3] if j % 3 else FERRO[5], zf)
    c.p(x - 1 + 0.5, y + 6.5, FERRO[2], zf)
    c.p(x + 1 + 0.5, y + 6.5, FERRO[4], zf)
    c.linha(x, y + 6, x + 3, y + 3, FERRO[4], zf)
    c.linha(x, y + 6, x - 3, y + 3, FERRO[2], zf)
    # prato
    for dx in range(-4, 5):
        c.p(x + dx + 0.5, y + 1.5, OURO[4] if dx < 0 else OURO[2], zf - 0.05)
        if abs(dx) < 4:
            c.p(x + dx + 0.5, y + 2.5, OURO[1], zf - 0.05)
    c.p(x - 4 + 0.5, y + 0.5, OURO[5], zf - 0.05)
    c.p(x + 4 + 0.5, y + 0.5, OURO[3], zf - 0.05)
    # vela com escorrido
    for j in range(5):
        c.p(x - 1 + 0.5, y - j + 0.5, CERA[4], zf - 0.06)
        c.p(x + 0.5, y - j + 0.5, CERA[3], zf - 0.06)
        c.p(x + 1 + 0.5, y - j + 0.5, CERA[1], zf - 0.06)
    c.p(x - 1 + 0.5, y + 0.5 + 0, CERA[5], zf - 0.07)
    c.p(x + 1 + 0.5, y - 2 + 0.5, CERA[2], zf - 0.07)
    X = (x - CX) * zf / FOC
    Y = OLHO - (y - 6 - HY) * zf / FOC
    c.chama(x + 0.5, y - 5 + 0.5, 2, zf - 0.07, "arandela", X, Y, zf - 0.3, "#ffa850", 0.9, 1.6)


# ─────────────────────────────── Janelas ───────────────────────────────
def ceu(yy, xx, x0, x1, yt, yb) -> tuple[np.ndarray, np.ndarray]:
    """Cor do céu visto pelo vitral (sem a luz da sala) e intensidade da emissão."""
    t = (yy - yt) / (yb - yt)
    nuvem = fbm(xx / 14 + x0, yy / 6, 41, 4)
    if PERIODO == "manha":
        base = hexa("#7fb2e8") * (1 - t[..., None]) + hexa("#e2eef6") * t[..., None]
        nb = np.clip((nuvem - 0.52) * 3.2, 0, 1)[..., None]
        base = base * (1 - nb * 0.85) + hexa("#ffffff") * nb * 0.85
        k = 1.3
    elif PERIODO == "tarde":
        base = hexa("#8a5a9a") * (1 - t[..., None]) + hexa("#ffb468") * t[..., None]
        base = np.where(t[..., None] > 0.75, base * 0.6 + hexa("#ffd890") * 0.4, base)
        nb = np.clip((nuvem - 0.55) * 3, 0, 1)[..., None]
        base = base * (1 - nb * 0.6) + hexa("#ff8a5a") * nb * 0.6
        if x0 > 560:   # o sol baixo dentro da segunda janela
            ds = np.hypot(xx + 0.5 - (x0 + 0.6 * (x1 - x0)), (yy + 0.5 - (yb - 20)) * 1.1)
            base = base + hexa("#ffe0a0")[None, None] * np.clip(1 - ds / 26, 0, 1)[..., None] ** 1.5 * 1.2
            base = np.where((ds < 6)[..., None], hexa("#fffbe8"), base)
        k = 1.75
    else:
        base = hexa("#0e1838") * (1 - t[..., None]) + hexa("#2a4680") * t[..., None]
        nb = np.clip((nuvem - 0.6) * 2.5, 0, 1)[..., None]
        base = base * (1 - nb * 0.5) + hexa("#4a5e8a") * nb * 0.5
        estrela = (hv(xx, yy, 77) > 0.985)[..., None]
        base = np.where(estrela, hexa("#dfe6ff"), base)
        if x0 > 560:   # a lua
            lx, ly = x0 + 0.62 * (x1 - x0), yt + 20
            d = np.hypot(xx + 0.5 - lx, yy + 0.5 - ly)
            halo = np.clip(1 - d / 20, 0, 1)[..., None] ** 2
            base = base + hexa("#6a86d0") * halo * 0.8
            lua = (d < 6.5)[..., None]
            cratera = (vruido(xx / 2, yy / 2, 9) > 0.62)[..., None]
            sombra = (np.hypot(xx + 0.5 - lx - 2.2, yy + 0.5 - ly + 1.5) < 6)[..., None]
            cl = np.where(cratera, hexa("#c8d0ea"), hexa("#f4f6ff"))
            cl = np.where(sombra, cl, cl * 0.82)
            base = np.where(lua, cl, base)
        k = 1.25
    return base, k


def janela(c: Cena, x0: int, x1: int, yt: int, yb: int) -> None:
    """Janela alta em arco pleno: aduelas e fecho de pedra, ombreira funda (a lateral direita aparece), vitral de
    losangos de chumbo com vidros de tons desiguais, montante e travessa de pedra, rosácea no arco e peitoril."""
    r = (x1 - x0) / 2
    xc = (x0 + x1) / 2
    ys = yt + r
    # moldura de aduelas (fora do vão)
    sl = (slice(yt - 7, yb + 6), slice(x0 - 7, x1 + 7))
    yy, xx = YY[sl], XX[sl]
    dxv = xx + 0.5 - xc
    d_arco = np.where(yy + 0.5 < ys, np.hypot(dxv, yy + 0.5 - ys), np.abs(dxv))
    vao = (d_arco <= r) & (yy < yb)
    moldura = (d_arco <= r + 6) & ~vao & (yy < yb + 1)
    ang = np.arctan2(yy + 0.5 - ys, dxv)
    aduela = np.where(yy + 0.5 < ys, np.floor((ang + math.pi) / (math.pi / 9)), np.floor((yy - ys) / 8) + 40)
    v = 0.48 + 0.16 * (hv(aduela, x0, 3) - 0.5) + 0.1 * (fbm(xx / 3, yy / 3, 5) - 0.5)
    junta = np.where(yy + 0.5 < ys, np.abs(((ang + math.pi) / (math.pi / 9)) % 1 - 0.5) > 0.44, ((yy - ys) % 8) < 1)
    v = np.where(junta, 0.18, v)
    v += 0.1 * (d_arco > r + 4.5) - 0.12 * (d_arco < r + 1.2)
    fecho = (np.abs(dxv) < 3.5) & (yy + 0.5 < yt + 2) & (yy + 0.5 > yt - 7)
    v = np.where(fecho, 0.72 - 0.1 * (dxv > 1.5), v)
    c.put(sl, moldura | fecho, pal(v, PEDRA_CL, yy, xx), ZW - 0.12, NF, tipo=1)
    # o vão: ombreira direita e intradorso do arco (a espessura da parede), depois o vidro
    fundo = 0.45
    esc = ZW / (ZW + fundo)
    gx0, gx1 = CX + (x0 - CX) * esc, CX + (x1 - CX) * esc
    gyt, gyb = HY + (yt - HY) * esc, HY + (yb - HY) * esc
    gr = (gx1 - gx0) / 2
    gxc = (gx0 + gx1) / 2
    gys = gyt + gr
    dg = np.where(yy + 0.5 < gys, np.hypot(xx + 0.5 - gxc, yy + 0.5 - gys), np.abs(xx + 0.5 - gxc))
    vidro = vao & (dg <= gr) & (yy + 0.5 < gyb)
    revel = vao & ~vidro
    vr = 0.5 + 0.12 * (fbm(xx / 2, yy / 5, 6) - 0.5) - 0.18 * (yy + 0.5 < ys)
    c.put(sl, revel, pal(vr, PEDRA_CL, yy, xx), ZW + 0.2, NL, tipo=1, zteste=False)
    # o vitral
    base, k = ceu(yy, xx, x0, x1, yt, yb)
    lx, ly = xx - gxc, yy
    los_a = ((lx + ly) % 6) < 1
    los_b = ((lx - ly) % 6) < 1
    pane = hv(np.floor((lx + ly) / 6), np.floor((lx - ly) / 6), x0)
    tinta = 0.82 + 0.18 * pane
    trav = np.abs(yy + 0.5 - (gys + (gyb - gys) * 0.45)) < 1.0
    dro = np.hypot(xx + 0.5 - gxc, yy + 0.5 - (gys - gr * 0.12))
    aro_ro = np.abs(dro - gr * 0.5) < 0.85
    ang_ro = np.arctan2(yy + 0.5 - (gys - gr * 0.12), xx + 0.5 - gxc)
    lobulos = (np.abs(dro - gr * 0.5 * (0.55 + 0.18 * np.cos(ang_ro * 4))) < 0.7) & (dro < gr * 0.5)
    roseta = aro_ro | lobulos
    montante = (np.abs(xx + 0.5 - gxc) < 1.2) & ((dro > gr * 0.5) | (yy + 0.5 > gys - gr * 0.12))
    pedra = montante | trav | roseta
    chumbo = (los_a | los_b) & ~pedra
    tr = np.where(pedra, 0.0, np.where(chumbo, 0.05, tinta))
    cor = np.where(pedra[..., None], pal(0.55 + 0.2 * (xx + 0.5 < gxc), PEDRA_CL, yy, xx),
                   np.where(chumbo[..., None], hexa("#141014"), base * tinta[..., None]))
    c.put(sl, vidro, cor, ZW + fundo, NF, tipo=4, zteste=False)
    vid = vidro & ~pedra & ~chumbo
    em = c.emis[sl]
    em[vid] += base[vid] * tinta[vid][:, None] * k
    c.trans[sl][vidro] = tr[vidro]
    tipos = c.tipo[sl]
    tipos[vidro & pedra] = 1
    tipos[vidro & chumbo] = 1
    # peitoril em balanço
    for x in range(x0 - 6, x1 + 7):
        c.p(x + 0.5, yb + 0.5, PEDRA_CL[6] if x < x1 + 3 else PEDRA_CL[4], ZW - 0.2, NU, tipo=1)
        c.p(x + 0.5, yb + 1.5, PEDRA_CL[3], ZW - 0.2, NF, tipo=1)
        c.p(x + 0.5, yb + 2.5, PEDRA[1], ZW - 0.2, NF, tipo=1)


# ─────────────────────────────── Estandartes ───────────────────────────────
def emblema(nome: str) -> list[str]:
    return {
        "osso": ["..##.......##..", ".####.....####.", ".##############", "..#############",
                 ".##############", ".####.....####.", "..##.......##.."],
        "livro": ["##.......##", "####...####", "#####.#####", "#####.#####", "#####.#####", "#####.#####",
                  ".####.####.", "...##.##..."],
        "pena": ["......##", ".....###", "....###.", "...###..", "..###...", ".###....", ".##.....", "#......."],
        "ampulheta": ["#######", ".#####.", "..###..", "...#...", "..#.#..", ".#...#.", "#######"],
    }[nome]


def estandarte(c: Cena, x0: int, y0: int, w: int, h: int, P: np.ndarray, emb: str, fase: float = 0.0) -> None:
    """Estandarte de tecido pesado: vara com ponteiras, galão dourado, dobras, emblema bordado, cauda e franja."""
    zf = ZW - 0.15
    corte = w // 2
    ouro = OURO
    for j in range(h):
        vy = j / h
        for i in range(w):
            if j > h - corte and abs(i - (w - 1) / 2) < (j - (h - corte)) * 1.0:
                continue
            dob = math.sin(i / w * math.pi * 2.0 + fase) * 0.5 + math.sin(i / w * math.pi * 5.1 + fase * 2) * 0.12
            v = 0.55 + dob * 0.3 - 0.18 * vy + 0.06 * float(hv(i, j, x0) - 0.5)
            v += 0.08 * (((i + j) % 2) == 0) * 0.5            # trama do tecido
            cor = pal(np.array(v), P, np.array(y0 + j), np.array(x0 + i))
            if (i in (1, w - 2)) and 3 <= j < h - corte:
                cor = ouro[5] if dob > 0.2 else ouro[4] if dob > -0.3 else ouro[3]
            if j in (3, 4) and 1 <= i <= w - 2:
                cor = ouro[5] if j == 3 else ouro[3]
            if j == h - corte - 2 and 1 <= i <= w - 2:
                cor = ouro[4]
            c.p(x0 + i + 0.5, y0 + j + 0.5, cor, zf, NF)
    # sombra do pano na pedra (deslocada para a direita/baixo)
    for j in range(2, h - corte):
        c.p(x0 + w + 0.5, y0 + j + 1.5, "#0a0806", ZW - 0.05, NF, tipo=1, a=0.55)
    # franja nas pontas da cauda
    for i in range(w):
        jj = h - corte + int(abs(i - (w - 1) / 2) * 1.0)
        if i % 2 == 0 and jj < h + 1:
            c.p(x0 + i + 0.5, y0 + jj + 0.5, ouro[5], zf - 0.01)
            c.p(x0 + i + 0.5, y0 + jj + 1.5, ouro[3], zf - 0.01)
    # emblema bordado (sombra + claro)
    em = emblema(emb)
    ew, eh = len(em[0]), len(em)
    ex, ey = x0 + (w - ew) // 2, y0 + int(h * 0.34)
    for r_, linha in enumerate(em):
        for q, ch in enumerate(linha):
            if ch == "#":
                c.p(ex + q + 1.5, ey + r_ + 1.5, P[0], zf - 0.005)
    for r_, linha in enumerate(em):
        for q, ch in enumerate(linha):
            if ch == "#":
                k = 6 if r_ < eh / 2 and q < ew / 2 else 5 if r_ < eh * 0.7 else 4
                c.p(ex + q + 0.5, ey + r_ + 0.5, ouro[k], zf - 0.01)
    # vara de madeira, ponteiras douradas e cordão
    for x in range(x0 - 3, x0 + w + 3):
        c.p(x + 0.5, y0 - 0.5, MADEIRA[5], zf - 0.02)
        c.p(x + 0.5, y0 + 0.5, MADEIRA[2], zf - 0.02)
    for ex_ in (x0 - 4, x0 + w + 3):
        c.p(ex_ + 0.5, y0 - 0.5, ouro[6], zf - 0.03)
        c.p(ex_ + 0.5, y0 + 0.5, ouro[3], zf - 0.03)
    c.linha(x0 - 2, y0 - 1, x0 + w / 2, y0 - 6, ouro[4], zf - 0.02, NF)
    c.linha(x0 + w + 1, y0 - 1, x0 + w / 2, y0 - 6, ouro[3], zf - 0.02, NF)
    c.p(x0 + w / 2 + 0.5, y0 - 6.5, FERRO[5], zf - 0.02)


# ─────────────────────────────── Quadro-negro ───────────────────────────────
FONTE = {
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "B": ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    "C": [".####", "#....", "#....", "#....", "#....", "#....", ".####"],
    "D": ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
    ")": ["#.", ".#", ".#", ".#", ".#", ".#", "#."],
    "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
    "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
    "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
    "Q": [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
    ".": [".", ".", ".", ".", ".", ".", "#"],
}


def giz(c: Cena, x, y, k: float = 1.0, z=ZW - 0.085) -> None:
    """Um ponto de giz: claro, com falhas e um pó levemente mais escuro em volta."""
    xi, yi = int(x), int(y)
    if not (0 <= xi < W and 0 <= yi < H):
        return
    falha = float(hv(xi, yi, 501))
    if falha < 0.1:
        return
    a = (0.55 + 0.45 * falha) * k
    c.p(xi + 0.5, yi + 0.5, GIZ, z, NF, tipo=3, a=min(1, a))


def texto_giz(c: Cena, x, y, txt: str, k=1.0) -> int:
    for ch in txt:
        if ch == " ":
            x += 4
            continue
        g = FONTE[ch]
        for r_, linha in enumerate(g):
            for q, cc in enumerate(linha):
                if cc == "#":
                    giz(c, x + q, y + r_, k)
        x += len(g[0]) + 1
    return x


def rabisco(c: Cena, x0, x1, y, seed, k=0.85) -> None:
    """Linha de texto a giz: "palavras" de alturas variadas, com laçadas."""
    g = np.random.default_rng(seed)
    x = x0
    while x < x1:
        n = int(g.integers(3, 9))
        for i in range(n):
            if x + i >= x1:
                break
            alt = int(g.integers(1, 4))
            topo = y + 3 - alt
            for yy in range(topo, y + 3):
                if g.random() < 0.8:
                    giz(c, x + i, yy, k * (0.75 + 0.25 * g.random()))
            if g.random() < 0.15:
                giz(c, x + i, y + 4, k * 0.7)            # perna de g, p
        x += n + 2


def quadro(c: Cena) -> None:
    """Quadro-negro de ardósia em moldura de carvalho: fêmur a giz com o traço de fratura no colo e a seta, o enunciado
    e as alternativas A) B) C) D); restos de giz apagado; canaleta com gizes e apagador."""
    x0, x1, y0, y1 = 338, 452, 86, 150
    zq = ZW - 0.08
    # moldura (5 px) com chanfro, pinos e veio
    for y in range(y0 - 5, y1 + 3):
        for x in range(x0 - 5, x1 + 5):
            dentro = x0 <= x < x1 and y0 <= y < y1
            if dentro:
                continue
            d = min(x - (x0 - 5), (x1 + 4) - x, y - (y0 - 5), (y1 + 2) - y)
            v = 0.5 + 0.1 * float(vruido(x / 1.5, y / 9, 61) - 0.5)
            if y < y0 - 1 or (x < x0 and y < y1):
                v += 0.12 if d < 2 else 0.04
            else:
                v -= 0.1 if d < 2 else 0.04
            if d == 0:
                v -= 0.22
            c.p(x + 0.5, y + 0.5, pal(np.array(v), MADEIRA, np.array(y), np.array(x)), zq - 0.03, NF)
    for (px_, py_) in ((x0 - 3, y0 - 3), (x1 + 2, y0 - 3), (x0 - 3, y1 + 1), (x1 + 2, y1 + 1)):
        c.p(px_ + 0.5, py_ + 0.5, OURO[5], zq - 0.04)
    # ardósia: manchas de giz apagado, veio da pedra
    sl = (slice(y0, y1), slice(x0, x1))
    yy, xx = YY[sl], XX[sl]
    apagado = np.clip(fbm(xx / 9, yy / 3.5, 62, 3) - 0.5, 0, 1) * 1.6
    arco = np.clip(1 - np.abs(np.hypot(xx - 420, (yy - 150) * 1.3) - 52) / 10, 0, 1) * 0.5   # passada de apagador
    v = 0.42 + 0.1 * (fbm(xx / 4, yy / 4, 63) - 0.5) + 0.06 * (yy < y0 + 3)
    cor = pal(v, ARDOSIA, yy, xx)
    pó = np.clip(apagado + arco * (vruido(xx / 2, yy * 2, 64) > 0.4), 0, 0.6)[..., None]
    cor = cor * (1 - pó * 0.45) + hexa("#6a7a70") * pó * 0.45
    c.put(sl, np.ones(yy.shape, bool), cor, zq, NF)
    # restos de escrita antiga, bem apagados
    rabisco(c, 398, 446, 140, 7, 0.22)
    rabisco(c, 345, 380, 144, 8, 0.18)
    # o fêmur (vista anterior), à esquerda do quadro
    def tracar(pts, k=0.95, passo=0.35):
        for (ax, ay), (bx, by) in zip(pts, pts[1:]):
            n = int(max(abs(bx - ax), abs(by - ay)) / passo) + 1
            for i in range(n + 1):
                t = i / n
                giz(c, ax + (bx - ax) * t, ay + (by - ay) * t, k)
    # cabeça
    hx, hy, hr = 352.5, 97.8, 4.8
    for a in np.linspace(0.75, 2 * math.pi - 0.35, 60):
        giz(c, hx + math.cos(a) * hr, hy + math.sin(a) * hr)
    giz(c, hx - 1, hy - 1, 0.5)
    # colo e trocânteres
    tracar([(356.0, 100.5), (360, 103), (362, 106)])                    # borda inferior do colo
    tracar([(356.5, 94.5), (361, 95), (364.5, 93.5), (367.5, 94), (369, 97), (368.5, 101), (367.5, 105)])  # sup. + troc. maior
    tracar([(362, 106), (360.5, 108.5), (362.5, 110)])                  # trocânter menor
    # diáfise (leve curvatura)
    esq = [(362.5, 110), (363.2, 118), (363.8, 126), (363.6, 133), (362.4, 138)]
    dir_ = [(367.5, 105), (368, 113), (368.6, 121), (369, 129), (369.6, 135), (371.5, 139)]
    tracar(esq)
    tracar(dir_)
    # côndilos
    tracar([(362.4, 138), (360, 140.5), (359.5, 143.5), (361.5, 145.5), (364.5, 145), (365.5, 143.2), (367, 144.6),
            (370, 145.4), (372.8, 143.8), (373, 141), (371.5, 139)])
    tracar([(365.5, 143.2), (365.8, 141.2)], 0.6)
    # linha de fratura no colo (zigue-zague) e a seta com "?"
    tracar([(358.2, 96), (359.4, 98.2), (358.6, 99.6), (359.8, 102)], 1.0, 0.3)
    tracar([(372, 98.5), (378, 96.5), (383, 96)], 0.9)
    tracar([(372, 98.5), (374.4, 96.8)], 0.9)
    tracar([(372, 98.5), (374.2, 100.3)], 0.9)
    texto_giz(c, 385, 92, "?", 0.95)
    # enunciado e alternativas
    texto_giz(c, 393, 90, "Q10.", 0.95)
    rabisco(c, 418, 449, 90, 11, 0.85)
    rabisco(c, 393, 446, 97, 12, 0.85)
    for i, letra in enumerate("ABCD"):
        y = 105 + i * 9
        xf = texto_giz(c, 393, y, letra + ")", 0.95)
        rabisco(c, xf + 2, 446 - 9 * ((i * 7) % 3), y + 3, 20 + i, 0.8)
    # canaleta, gizes e apagador
    for x in range(x0 - 6, x1 + 6):
        c.p(x + 0.5, y1 + 2.5, MADEIRA[6] if x < x1 else MADEIRA[4], zq - 0.12, NU)
        c.p(x + 0.5, y1 + 3.5, MADEIRA[3], zq - 0.12, NF)
        c.p(x + 0.5, y1 + 4.5, MADEIRA[1], zq - 0.12, NF)
    for gx, gl in ((350, 4), (356, 2), (431, 3)):
        for i in range(gl):
            c.p(gx + i + 0.5, y1 + 1.5, "#f2f2ea" if i else "#ffffff", zq - 0.14, NS)
    for i in range(9):
        c.p(408 + i + 0.5, y1 + 0.5, "#6a5038" if i < 8 else "#4a3424", zq - 0.14, NS)
        c.p(408 + i + 0.5, y1 + 1.5, "#d8d4c8" if i % 3 else "#c0bcb0", zq - 0.14, NS)
    for i in range(16):   # pó de giz na canaleta
        gx = 404 + int(hv(i, 3) * 30)
        c.p(gx + 0.5, y1 + 2.5, "#c8ccc0", zq - 0.13, NU, a=0.6)


# ─────────────────────────────── Relógio ───────────────────────────────
HORA = {"manha": (9, 5), "tarde": (16, 40), "noite": (21, 20)}
ROMANOS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"]
GLIFO = {"I": ["#", "#", "#"], "V": ["#.#", "#.#", ".#."], "X": ["#.#", ".#.", "#.#"]}


def relogio(c: Cena) -> None:
    """Grande relógio de parede: medalhão de pedra, aro de nogueira entalhado, bisel dourado, mostrador de esmalte com
    algarismos romanos, ponteiros de ferro rendados, coroa de volutas no alto e o reflexo do vidro."""
    cx, cy = 395.5, 52.5
    zr = ZW - 0.2
    sl = (slice(14, 90), slice(355, 437))
    yy, xx = YY[sl], XX[sl]
    d = np.hypot(xx + 0.5 - cx, yy + 0.5 - cy)
    ang = np.arctan2(yy + 0.5 - cy, xx + 0.5 - cx)
    # medalhão de pedra com raios entalhados
    med = (d < 34) & (d >= 29)
    v = 0.5 + 0.18 * np.cos(ang + 2.3) + 0.1 * (np.abs(((ang / (2 * math.pi) * 24) % 1) - 0.5) < 0.12)
    v -= 0.25 * (d > 33)
    c.put(sl, med, pal(v, PEDRA_CL, yy, xx), ZW - 0.1, NF)
    # aro de nogueira com contas entalhadas
    aro = (d < 29) & (d >= 24)
    cont = np.abs(((ang / (2 * math.pi) * 36) % 1) - 0.5) < 0.22
    v = 0.45 + 0.22 * np.cos(ang + 2.3) * np.clip(1 - np.abs(d - 26.5) / 2.5, 0, 1) + 0.12 * cont * (np.abs(d - 26.5) < 1.2)
    v -= 0.2 * (d > 28.3)
    c.put(sl, aro, pal(v, MADEIRA, yy, xx), zr, NF)
    # bisel dourado
    bis = (d < 24) & (d >= 21.6)
    v = 0.5 + 0.35 * np.cos(ang + 2.3) - 0.15 * (d < 22.3)
    c.put(sl, bis, pal(v, OURO, yy, xx), zr - 0.01, NF)
    # mostrador
    mostr = d < 21.6
    v = 0.78 - 0.18 * (d / 21.6) ** 2 + 0.05 * (fbm(xx / 3, yy / 3, 71) - 0.5) - 0.12 * (np.abs(d - 19.8) < 0.5)
    craquelado = (vruido(xx / 1.2, yy / 1.2, 72) > 0.86) & (d > 8)
    v -= 0.08 * craquelado
    c.put(sl, mostr, pal(v, PAPEL, yy, xx), zr - 0.005, NF)
    # minutos
    for i in range(60):
        a = i / 60 * 2 * math.pi - math.pi / 2
        r0 = 19.6 if i % 5 else 18.4
        for rr in np.arange(r0, 20.6, 0.5):
            c.p(cx + math.cos(a) * rr, cy + math.sin(a) * rr, "#2a2018", zr - 0.01, NF)
    # algarismos romanos
    for h_, txt in enumerate(ROMANOS):
        a = h_ / 12 * 2 * math.pi - math.pi / 2
        larg = sum(len(GLIFO[ch][0]) for ch in txt) + len(txt) - 1
        bx = cx + math.cos(a) * 14.4 - larg / 2
        by = cy + math.sin(a) * 14.4 - 1.5
        x = bx
        for ch in txt:
            gl = GLIFO[ch]
            for r_, lin in enumerate(gl):
                for q, cc in enumerate(lin):
                    if cc == "#":
                        c.p(x + q + 0.5, by + r_ + 0.5, "#1a120c", zr - 0.012, NF)
            x += len(gl[0]) + 1
    # roseta central
    hh, mm = HORA[PERIODO]
    a_m = mm / 60 * 2 * math.pi - math.pi / 2
    a_h = ((hh % 12) + mm / 60) / 12 * 2 * math.pi - math.pi / 2

    def ponteiro(a, comp, larg, cor, cor2, ponta_losango):
        for s in np.arange(-3, comp, 0.3):
            w_ = larg * (1 - s / comp * 0.5) if s > 0 else larg * 0.8
            for o in np.arange(-w_, w_ + 0.01, 0.4):
                x = cx + math.cos(a) * s - math.sin(a) * o
                y = cy + math.sin(a) * s + math.cos(a) * o
                c.p(x, y, cor if o <= 0 else cor2, zr - 0.02, NF)
        if ponta_losango:
            px_, py_ = cx + math.cos(a) * comp * 0.72, cy + math.sin(a) * comp * 0.72
            for o in np.arange(-2.2, 2.3, 0.4):
                for s in np.arange(-2.2, 2.3, 0.4):
                    if abs(o) + abs(s) < 2.2 and not (abs(o) + abs(s) < 1.0):
                        c.p(px_ + math.cos(a) * s - math.sin(a) * o, py_ + math.sin(a) * s + math.cos(a) * o, cor,
                            zr - 0.021, NF)

    # sombra dos ponteiros no mostrador
    for a, comp in ((a_h, 10.5), (a_m, 16.5)):
        for s in np.arange(0, comp, 0.4):
            c.p(cx + math.cos(a) * s + 1.2, cy + math.sin(a) * s + 1.4, "#5a4c38", zr - 0.008, NF, a=0.5)
    ponteiro(a_h, 10.5, 1.0, "#14100e", "#3a302a", True)
    ponteiro(a_m, 16.5, 0.6, "#14100e", "#3a302a", False)
    c.elipse(cx, cy, 1.8, 1.8, OURO[5], zr - 0.03, NF)
    c.p(cx - 0.5, cy - 0.5, OURO[7], zr - 0.031, NF)
    # reflexo do vidro (arco claro no alto à esquerda)
    for a in np.linspace(math.pi * 1.05, math.pi * 1.45, 18):
        for rr in (17.0, 17.6):
            c.p(cx + math.cos(a) * rr, cy + math.sin(a) * rr, "#ffffff", zr - 0.04, NF, a=0.35)
    # coroa de volutas no alto e pingente embaixo
    for lado in (-1, 1):
        for i in range(14):
            t = i / 13
            x = cx + lado * (3 + t * 12)
            y = cy - 30 - math.sin(t * math.pi) * 5 + t * 6
            c.p(x, y, MADEIRA[6] if lado < 0 else MADEIRA[4], zr - 0.02, NF)
            c.p(x, y + 1, MADEIRA[2], zr - 0.02, NF)
        c.elipse(cx + lado * 15.5, cy - 23.5, 1.6, 1.6, OURO[4], zr - 0.025, NF)
    for j in range(6):
        w_ = 3 - j * 0.45
        for o in np.arange(-w_, w_ + 0.1, 1):
            c.p(cx + o, cy - 31 - j, OURO[6] if o < 0 else OURO[3], zr - 0.03, NF)
    c.elipse(cx, cy - 38, 1.5, 1.5, OURO[6], zr - 0.03, NF)
    for j in range(5):
        w_ = 2.5 - j * 0.5
        for o in np.arange(-w_, w_ + 0.1, 1):
            c.p(cx + o, cy + 30 + j, OURO[5] if o < 0 else OURO[2], zr - 0.03, NF)


# ─────────────────────────────── Arquivo de provas (à esquerda, calmo) ───────────────────────────────
def armario(c: Cena) -> None:
    """Arquivo alto de nogueira: cornija entalhada, nichos com rolos de pergaminho e maços de provas amarrados com fita,
    portas almofadadas com dobradiças de ferro e a lateral à mostra."""
    X0, X1, Z0, Z1, Y1 = -7.7, -4.5, 8.0, 8.48, 4.0

    def tex(PX, PY, PZ, face, yy, xx):
        if face == "dir":
            v = 0.3 + 0.1 * (fbm(PZ * 30, PY * 3, 81) - 0.5) - 0.08 * (np.abs(((PY * 1.2) % 1) - 0.5) > 0.47)
            return pal(v, NOGUEIRA, yy, xx)
        u = (PX - X0) / (X1 - X0)
        h = PY / Y1
        v = 0.5 + 0.1 * (fbm(PX * 2, PY * 14, 82) - 0.5)
        moldura = (u < 0.035) | (u > 0.965) | (h > 0.93) | (h < 0.03)
        v = np.where(moldura, 0.62 + 0.15 * (h > 0.965) - 0.2 * (h < 0.015), v)
        # parte de baixo: duas portas com almofadas
        baixo = h < 0.36
        pu = (u * 2) % 1
        porta_al = baixo & (pu > 0.12) & (pu < 0.88) & (h > 0.06) & (h < 0.31)
        v = np.where(baixo & ~porta_al & ~moldura, 0.42, v)
        v = np.where(porta_al, 0.55 + 0.12 * ((pu < 0.15) | (h > 0.29)) - 0.15 * ((pu > 0.85) | (h < 0.08)), v)
        v = np.where(baixo & (np.abs(u - 0.5) < 0.012), 0.12, v)
        cornija = (h > 0.36) & (h < 0.4)
        v = np.where(cornija, 0.7 - 0.3 * (h < 0.37), v)
        # nichos: 3 fileiras x 5 colunas, fundo escuro
        cima = (h >= 0.4) & (h < 0.93)
        nu = ((u - 0.035) / 0.93 * 5) % 1
        nh = ((h - 0.4) / 0.53 * 3) % 1
        nicho = cima & (nu > 0.08) & (nu < 0.92) & (nh > 0.1) & (nh < 0.95)
        v = np.where(cima & ~nicho & ~moldura, 0.46 + 0.1 * (nh < 0.1), v)
        cor = pal(v, NOGUEIRA, yy, xx)
        cor = np.where(nicho[..., None], pal(0.1 + 0.06 * nh, NOGUEIRA, yy, xx), cor)
        # conteúdo dos nichos (medidas em metros dentro do nicho): rolos empilhados, maços amarrados ou livros-razão
        col = np.floor((u - 0.035) / 0.93 * 5)
        lin = np.floor((h - 0.4) / 0.53 * 3)
        tipo = hv(col, lin, 83)
        lu = (nu - 0.08) / 0.84 * 0.55
        lh = (nh - 0.1) / 0.85 * 0.62
        # rolos de pergaminho vistos pela ponta, em pirâmide
        r_ = 0.075
        rolos = np.zeros(u.shape, bool)
        d_min = np.full(u.shape, 9.0, F32)
        cx_min = np.zeros(u.shape, F32)
        cy_min = np.zeros(u.shape, F32)
        for (pcx, pcy) in ((0.1, 0.08), (0.255, 0.08), (0.41, 0.08), (0.18, 0.215), (0.335, 0.215), (0.255, 0.35)):
            dd = np.hypot(lu - pcx, lh - pcy)
            perto = dd < d_min
            d_min = np.where(perto, dd, d_min)
            cx_min = np.where(perto, lu - pcx, cx_min)
            cy_min = np.where(perto, lh - pcy, cy_min)
        rolos = nicho & (tipo < 0.4) & (d_min < r_)
        vr = 0.62 + 0.25 * (cy_min - cx_min) / r_ * 0.5 - 0.2 * (d_min > r_ * 0.82)
        espiral = np.abs(((d_min / r_ * 3.2 + np.arctan2(cy_min, cx_min) / (2 * np.pi)) % 1) - 0.5) < 0.12
        vr = np.where(espiral & (d_min < r_ * 0.8), vr - 0.25, vr)
        cor = np.where(rolos[..., None], pal(vr, PAPEL, yy, xx), cor)
        # maços de provas deitados, amarrados com fita vinho
        maco = nicho & (tipo >= 0.4) & (tipo < 0.72) & (lh < 0.36 + 0.12 * hv(col, lin, 84)) & (lu > 0.03) & (lu < 0.5)
        camada = np.floor(lh / 0.085)
        desl = (hv(camada, col, lin) - 0.5) * 0.05
        maco &= (lu > 0.03 + desl) & (lu < 0.5 + desl)
        folhas = ((lh * 160) % 1) < 0.5
        vm = 0.5 + 0.2 * folhas + 0.15 * (((lh / 0.085) % 1) > 0.85) - 0.2 * (((lh / 0.085) % 1) < 0.1)
        cor = np.where(maco[..., None], pal(vm, PAPEL, yy, xx), cor)
        fita = maco & (np.abs(lu - 0.27 - desl) < 0.018)
        cor = np.where(fita[..., None], pal(0.55 + 0.2 * (lu < 0.27 + desl), VINHO, yy, xx), cor)
        # livros-razão em pé: lombadas de couro com faixas douradas
        livros = nicho & (tipo >= 0.72) & (lu > 0.02) & (lu < 0.52)
        li = np.floor(lu / 0.07)
        alt_l = 0.4 + 0.18 * hv(li, col, lin)
        livros &= lh < alt_l
        lp = (lu / 0.07) % 1
        cores_l = np.stack([VINHO[3], MARINHO[4], VERDE[4], NOGUEIRA[5], VINHO[5]])
        cl = cores_l[(hv(li, lin, col, 85) * 5).astype(np.int64) % 5]
        kl = (1.25 - 0.55 * lp)[..., None]
        faixa = (np.abs(lh - alt_l * 0.15) < 0.012) | (np.abs(lh - alt_l * 0.85) < 0.012)
        cl = np.where(faixa[..., None], OURO[5], cl * kl)
        cor = np.where(livros[..., None], cl, cor)
        # dobradiças e fechadura
        ferro = baixo & (((np.abs(pu - 0.1) < 0.03) & ((np.abs(h - 0.1) < 0.02) | (np.abs(h - 0.27) < 0.02))))
        cor = np.where(ferro[..., None], FERRO[4], cor)
        fech = baixo & (np.abs(u - 0.5) < 0.03) & (np.abs(h - 0.2) < 0.02)
        cor = np.where(fech[..., None], OURO[4], cor)
        return cor

    c.caixa(X0, X1, 0, Y1, Z0, Z1, tex, borda=0.08, sombra=False)
    # coroamento entalhado acima (frontão baixo)
    def tex2(PX, PY, PZ, face, yy, xx):
        u = (PX - X0) / (X1 - X0)
        v = 0.55 + 0.2 * (PY > Y1 + 0.22) - 0.25 * (PY < Y1 + 0.05) + 0.1 * (np.abs(((u * 18) % 1) - 0.5) < 0.18)
        return pal(v, NOGUEIRA, yy, xx)
    c.caixa(X0 - 0.12, X1 + 0.12, Y1, Y1 + 0.3, Z0 - 0.08, Z1, tex2, borda=0.1, sombra=False)


# ─────────────────────────────── Chão e passadeira ───────────────────────────────
CORREDOR = (0.45, 1.55)          # passadeira (X)
FILAS = (2.1, 3.4, 4.7, 6.0)     # frente (Z) de cada carteira
COLUNAS = (-7.25, -5.55, -3.85, -2.15, -0.45, 2.45, 4.15, 5.85)
LARG_C, PROF_C = 0.95, 0.55


def chao(c: Cena) -> None:
    """Lajes de pedra em perspectiva (fiadas desencontradas, bisel, rachaduras, manchas, marcas de arrastar banco),
    a passadeira vinho com galão dourado e motivos, gasta no meio, e a sombra de contato das carteiras e da parede."""
    y0 = int(BASE_PAREDE)
    sl = (slice(y0 - 1, H), slice(0, W))
    yy, xx = YY[sl], XX[sl]
    Z = FOC * OLHO / (yy + 0.5 - HY)
    X = (xx + 0.5 - CX) * Z / FOC
    m = Z <= ZW + 1e-3
    fiada = np.floor(Z / 0.62)
    off = hv(fiada, 91) * 0.8
    pz = (Z / 0.62) % 1
    lx = (X + off) / 0.78
    laje = np.floor(lx)
    px = lx % 1
    id_ = hv(laje, fiada, 92)
    tamanho_px = FOC / Z                                         # pixels por metro aqui
    junta_w = 0.022 * tamanho_px
    dj_z = np.minimum(pz, 1 - pz) * 0.62 * tamanho_px
    dj_x = np.minimum(px, 1 - px) * 0.78 * tamanho_px
    junta = (dj_z < np.maximum(junta_w, 0.5)) | (dj_x < np.maximum(junta_w * 1.2, 0.45))
    v = 0.42 + 0.18 * (id_ - 0.5) + 0.14 * (fbm(X * 3, Z * 3, 93, 3) - 0.5)
    v += 0.06 * (fbm(X * 14, Z * 14, 94, 2) - 0.5)
    v += 0.07 * ((pz > 0.86) & ~junta) - 0.05 * ((px > 0.92) & ~junta)       # bisel (luz do fundo)
    racha = (np.abs(fbm(X * 5 + id_ * 9, Z * 5, 95, 3) - 0.5) < 0.012 * (1 + tamanho_px / 80)) & (id_ > 0.7)
    v -= 0.2 * racha
    mancha = np.clip(fbm(X * 0.8, Z * 0.8, 96, 3) - 0.58, 0, 1) * 1.4
    v -= mancha * 0.3
    arrasto = (np.abs(((X * 9) % 1) - 0.5) < 0.04) & (vruido(X * 2, Z * 6, 97) > 0.72)
    v += 0.06 * arrasto
    v = np.where(junta, 0.1 + 0.05 * fbm(X * 9, Z * 9, 98), v)
    cor = pal(v, LAJE, yy, xx)
    # passadeira
    a, b = CORREDOR
    tap = (X >= a) & (X <= b) & (Z < 6.95) & (Z > 0.5)
    u = (X - a) / (b - a)
    borda = (u < 0.07) | (u > 0.93)
    filete = ((u > 0.09) & (u < 0.11)) | ((u > 0.89) & (u < 0.91))
    zz = (Z * 1.6) % 1
    los = (np.abs(u - 0.5) * 2.2 + np.abs(zz - 0.5) * 2) < 0.62
    los_in = (np.abs(u - 0.5) * 2.2 + np.abs(zz - 0.5) * 2) < 0.38
    gasto = np.exp(-((u - 0.5) / 0.22) ** 2) * 0.12 * np.clip((6.5 - Z) / 4, 0, 1)
    vt = 0.48 + 0.08 * (fbm(X * 30, Z * 30, 99, 2) - 0.5) + 0.06 * (((xx + yy) % 2) == 0) + gasto
    ct = pal(vt, TAPETE, yy, xx)
    ct = np.where(los[..., None] & ~los_in[..., None], pal(0.28 + gasto, TAPETE, yy, xx), ct)
    ct = np.where(los_in[..., None], pal(0.55 + gasto, OURO, yy, xx) * 0.75, ct)
    ct = np.where(borda[..., None], pal(0.52 + 0.1 * ((np.floor(Z * 8) % 2) == 0), OURO, yy, xx) * 0.82, ct)
    ct = np.where(filete[..., None], TAPETE[1], ct)
    franja = (X >= a) & (X <= b) & (Z >= 6.95) & (Z < 7.02) & (((xx) % 2) == 0)
    cor = np.where(tap[..., None], ct, cor)
    cor = np.where(franja[..., None], OURO[5], cor)
    # sombra de contato: parede, estrado e carteiras (escurece o albedo, a luz vem depois)
    ao = 1 - 0.45 * np.clip(1 - (ZW - Z) / 0.35, 0, 1)
    for Xc in COLUNAS:
        for Z0 in FILAS:
            for (xa, xb, za, zb, k) in ((Xc - 0.45, Xc + 0.45, Z0, Z0 + PROF_C, 0.55),
                                        (Xc - 0.42, Xc + 0.42, Z0 - 0.55, Z0 - 0.27, 0.4)):
                dxr = np.maximum(np.maximum(xa - X, X - xb), 0)
                dzr = np.maximum(np.maximum(za - Z, Z - zb), 0)
                d = np.hypot(dxr, dzr)
                ao *= 1 - k * np.exp(-(d / 0.14) ** 2)
    dxr = np.maximum(np.maximum(-0.3 - X, X - 3.5), 0)
    dzr = np.maximum(6.95 - Z, 0)
    ao *= 1 - 0.45 * np.exp(-(np.hypot(dxr, dzr) / 0.12) ** 2)
    cor = cor * ao[..., None]
    c.put(sl, m, cor, Z, NU, tipo=2)
    # bolinha de papel amassada e uma pena caída no chão
    bola(c, -1.15, 3.0)
    bola(c, 3.25, 5.55)


def bola(c: Cena, X: float, Z: float) -> None:
    x, y = projetar(X, 0.04, Z)
    s = escala(Z) * 0.05
    def tex(yy, xx, d):
        v = 0.75 - 0.3 * np.sqrt(d) + 0.25 * (hv(xx, yy, 7) - 0.5) - 0.2 * ((xx + 0.5 - x) > 0)
        return pal(v, PAPEL, yy, xx)
    c.elipse(x, y - s * 0.4, s * 1.1, s, None, Z, NS, tex=tex)


# ─────────────────────────────── Carteiras ───────────────────────────────
def tex_madeira(eixo: str, base=0.5, P=MADEIRA, semente=0, desgaste=True):
    """Madeira com veio ao longo do eixo dado, nós, riscos e quinas gastas."""
    def tex(PX, PY, PZ, face, yy, xx):
        if eixo == "x":
            a, b = PX, PZ if face in ("topo", "base") else PY
        elif eixo == "y":
            a, b = PY, PX if face in ("frente",) else PZ
        else:
            a, b = PZ, PX if face in ("topo", "base") else PY
        veio = np.sin(b * 90 + fbm(a * 3, b * 25, 101 + semente, 3) * 7)
        v = base + 0.07 * veio + 0.08 * (fbm(a * 1.5, b * 6, 102 + semente) - 0.5)
        no_ = np.hypot((a * 4 + semente) % 1 - 0.5, ((b * 12) % 1 - 0.5) * 0.6) < 0.06
        v -= 0.12 * no_ * (hv(np.floor(a * 4 + semente), np.floor(b * 12), 103) > 0.7)
        if desgaste:
            risco = np.abs(((a * 7 + b * 31 + semente) % 1) - 0.5) < 0.015
            v += 0.06 * risco * (vruido(a * 5, b * 5, 104) > 0.6)
        v += {"topo": 0.1, "frente": -0.02, "dir": -0.08, "esq": -0.08, "base": -0.25}[face]
        return pal(v, P, yy, xx)
    return tex


def folha(c: Cena, Xc: float, Z0: float, g: np.random.Generator, tinteiro_x: float) -> None:
    """Folha de prova deitada no tampo inclinado: cabeçalho, enunciado em linhas, as bolinhas A a D (uma marcada),
    nome rasurado, dobra do canto e uma mancha de tinta."""
    ang = (g.random() - 0.5) * 0.3
    du = (g.random() - 0.5) * 0.1
    lw, lh = 0.29, 0.38
    marcada = int(g.integers(0, 4))
    leitura = g.random()

    def P(u, v):   # u ao longo do X, v ao longo do tampo (de quem senta)
        uu = du + u * math.cos(ang) - v * math.sin(ang)
        vv = 0.03 + lh / 2 + u * math.sin(ang) + v * math.cos(ang)
        return (Xc + uu, 0.742 + 0.05 * vv / 0.4, Z0 + vv)

    pts = [P(-lw / 2, -lh / 2), P(lw / 2, -lh / 2), P(lw / 2, lh / 2), P(-lw / 2, lh / 2)]

    def tex(PX, PY, PZ, n, yy, xx):
        uu = PX - Xc - du
        vv = PZ - Z0 - 0.03 - lh / 2
        u = uu * math.cos(ang) + vv * math.sin(ang)
        v = -uu * math.sin(ang) + vv * math.cos(ang)
        s = (u + lw / 2) / lw                 # 0 esquerda .. 1 direita
        t = (lh / 2 - v) / lh                 # 0 topo (longe) .. 1 pé (perto)
        val = 0.72 + 0.06 * (fbm(PX * 40, PZ * 40, 111) - 0.5) - 0.12 * (t > 0.97)
        cor = pal(val, PAPEL, yy, xx)
        tinta = np.zeros(s.shape, bool)
        # cabeçalho: título e linha do nome
        tinta |= (t > 0.05) & (t < 0.085) & (s > 0.25) & (s < 0.75) & (vruido(s * 40, t * 9, 112) > 0.3)
        tinta |= (np.abs(t - 0.14) < 0.008) & (s > 0.08) & (s < 0.92)
        tinta |= (t > 0.105) & (t < 0.135) & (s > 0.1) & (s < 0.1 + 0.35 * leitura + 0.1) & (vruido(s * 60, t * 12, 113) > 0.4)
        # enunciado: linhas de texto com palavras
        for k in range(5):
            tl = 0.2 + k * 0.055
            fim = 0.92 if k < 4 else 0.55
            tinta |= (np.abs(t - tl) < 0.012) & (s > 0.08) & (s < fim) & (vruido(s * 34 + k * 7, 1.0 + k, 114) > 0.32)
        # alternativas A-D: bolinha + linha
        for k in range(4):
            tl = 0.52 + k * 0.09
            dc = np.hypot((s - 0.12) * lw, (t - tl) * lh)
            anel = (dc < 0.011) & (dc > 0.006)
            tinta |= anel
            if k == marcada:
                tinta |= dc < 0.011
            tinta |= (np.abs(t - tl) < 0.011) & (s > 0.2) & (s < 0.55 + 0.3 * hv(k, int(Xc * 10), int(Z0 * 10))) & \
                (vruido(s * 30 + k * 3, k, 115) > 0.3)
        cor = np.where(tinta[..., None], hexa("#22203a") * 1.0, cor)
        # mancha de tinta e dobra do canto
        borrao = np.hypot(s - 0.85, (t - 0.9) * 0.8) < 0.05
        cor = np.where((borrao & (leitura > 0.6))[..., None], hexa("#1a1830"), cor)
        dobra = (s + (1 - t)) < 0.1
        cor = np.where(dobra[..., None], PAPEL[2], cor)
        return cor

    c.plano(pts, tex, bias=0.03, borda=0.06)
    # uma segunda folha por baixo, às vezes
    if g.random() < 0.35:
        ang2 = ang + 0.12

        def P2(u, v):
            uu = du + 0.03 + u * math.cos(ang2) - v * math.sin(ang2)
            vv = 0.04 + lh / 2 + u * math.sin(ang2) + v * math.cos(ang2)
            return (Xc + uu, 0.741 + 0.05 * vv / 0.4, Z0 + vv)
        c.plano([P2(-lw / 2, -lh / 2), P2(lw / 2, -lh / 2), P2(lw / 2, lh / 2), P2(-lw / 2, lh / 2)],
                lambda PX, PY, PZ, n, yy, xx: pal(0.58 + 0.04 * hv(xx, yy, 3), PAPEL, yy, xx), bias=0.025, borda=0.05)


def tinteiro(c: Cena, X: float, Y: float, Z: float) -> tuple[float, float]:
    """Tinteiro de vidro escuro com gargalo, tinta brilhando na boca e o reflexo; devolve o topo (x, y)."""
    s = escala(Z)
    x, y = projetar(X, Y, Z)
    r = max(1.2, 0.032 * s)
    hgt = max(2.2, 0.055 * s)
    zz = Z - 0.02
    for j in range(int(math.ceil(hgt))):
        yy_ = y - j - 0.5
        rr = r * (1.0 if j < hgt * 0.7 else 0.65)
        for o in np.arange(-rr, rr + 0.01, 1.0):
            k = (o + rr) / (2 * rr + 1e-6)
            cor = "#3a4a5a" if k < 0.25 else "#1c2430" if k < 0.7 else "#0c1016"
            c.p(x + o, yy_, cor, zz, NS)
    # boca e tinta
    c.p(x, y - hgt - 0.2, "#0a0a12", zz - 0.001)
    c.p(x - r * 0.5, y - hgt * 0.65, "#b8d0e8", zz - 0.002, a=0.9)   # brilho do vidro
    c.p(x - r * 0.5, y - hgt * 0.3, "#6a8aa8", zz - 0.002, a=0.7)
    # sombra de contato
    for o in np.arange(-r - 1, r + 1.5, 1.0):
        c.p(x + o + 0.8, y + 0.5, "#0a0806", Z, NU, a=0.45, bias=0.02)
    return x, y - hgt


def pena(c: Cena, xa, ya, xb, yb, z, k_luz=1.0) -> None:
    """Pena de escrever: haste escura, vexilo creme mais largo no alto, barbas desenhadas e ponta suja de tinta."""
    comp = math.hypot(xb - xa, yb - ya)
    if comp < 1:
        return
    ux, uy = (xb - xa) / comp, (yb - ya) / comp
    nx, ny = -uy, ux
    for s in np.arange(0, comp, 0.35):
        t = s / comp
        x, y = xa + ux * s, ya + uy * s
        if t < 0.12:
            c.p(x, y, "#121018", z, NS)
            continue
        larg = max(0.0, math.sin(min(1, (t - 0.12) / 0.88) * math.pi) ** 0.7) * max(1.0, comp * 0.11)
        for o in np.arange(-larg, larg + 0.01, 0.5):
            lado = o / (larg + 1e-6)
            barba = (int((s * 2.2 + abs(o) * 1.3)) % 3) == 0
            if lado < -0.1:
                cor = "#e8e2d2" if not barba else "#c8c0ac"
            else:
                cor = "#bab29e" if not barba else "#9a927e"
            if abs(o) > larg - 0.6 and (int(s * 3) % 4 == 0):
                continue                                   # barbas separadas na borda
            c.p(x + nx * o, y + ny * o, cor, z, NS)
        c.p(x, y, "#8a7a60", z - 0.001, NS)


def vela(c: Cena, X: float, Y: float, Z: float, grupo: str = "carteira") -> None:
    """Vela no castiçalzinho de latão (prato com alça); acesa à noite, com escorrido de cera."""
    s = escala(Z)
    x, y = projetar(X, Y, Z)
    zz = Z - 0.02
    rp = max(1.5, 0.045 * s)
    for o in np.arange(-rp, rp + 0.01, 1.0):
        k = (o + rp) / (2 * rp)
        c.p(x + o, y, OURO[5] if k < 0.3 else OURO[3] if k < 0.75 else OURO[1], zz)
    c.p(x + rp + 1, y - 1, OURO[2], zz)
    c.p(x + rp + 1, y, OURO[3], zz)
    hc = max(2.0, 0.085 * s)
    rc = max(0.6, 0.014 * s)
    for j in range(1, int(math.ceil(hc)) + 1):
        for o in np.arange(-rc, rc + 0.01, 1.0):
            k = (o + rc) / (2 * rc + 1e-6)
            c.p(x + o, y - j, CERA[4] if k < 0.4 else CERA[2], zz - 0.001)
    c.p(x + rc, y - hc * 0.4, CERA[5], zz - 0.002)
    topo = y - hc - 1
    c.p(x, topo, "#2a2018", zz - 0.002)
    tam = 1 if s < 60 else 2 if s < 110 else 3
    Yc = Y + 0.085 + 0.03
    c.chama(x, topo - 0.2, tam, zz - 0.003, grupo, X, Yc, Z, "#ffae50", 0.55, 0.55)


def carteira(c: Cena, Xc: float, Z0: float, g: np.random.Generator, so_objetos=False) -> None:
    """Carteira de exame vista de trás: tampo inclinado de carvalho com a faixa reta do tinteiro, gaveta aberta com
    livro, pés torneados com travessa, banco de tábua grossa; folha, tinteiro, pena e vela em cima."""
    hw = LARG_C / 2
    semente = int(g.integers(0, 50))
    base = 0.5 + (g.random() - 0.5) * 0.12
    tex_t = tex_madeira("x", base + 0.04, MADEIRA, semente)
    tex_p = tex_madeira("y", base - 0.06, MADEIRA, semente)
    tex_g = tex_madeira("x", base - 0.04, MADEIRA, semente)
    # pés
    for (px_, pz_) in ((-hw + 0.05, Z0 + 0.05), (hw - 0.05, Z0 + 0.05), (-hw + 0.05, Z0 + PROF_C - 0.06),
                       (hw - 0.05, Z0 + PROF_C - 0.06)):
        c.caixa(Xc + px_ - 0.028, Xc + px_ + 0.028, 0, 0.52, pz_ - 0.028, pz_ + 0.028, tex_p, borda=0.15, sombra=False)
    # travessas laterais e a de trás, perto do chão
    for lado in (-1, 1):
        xs_ = Xc + lado * (hw - 0.05)
        c.caixa(xs_ - 0.018, xs_ + 0.018, 0.1, 0.14, Z0 + 0.05, Z0 + PROF_C - 0.06, tex_p, borda=0.15, sombra=False)
    c.caixa(Xc - hw + 0.05, Xc + hw - 0.05, 0.1, 0.13, Z0 + PROF_C - 0.08, Z0 + PROF_C - 0.04, tex_p, borda=0.15,
            sombra=False)
    # caixa da gaveta (aberta para o aluno): laterais, fundo, livro dentro
    def tex_cx(PX, PY, PZ, face, yy, xx):
        cor = tex_g(PX, PY, PZ, face, yy, xx)
        if face == "frente":
            u = (PX - (Xc - hw + 0.02)) / (LARG_C - 0.04)
            h = (PY - 0.52) / 0.2
            borda_ = (u < 0.04) | (u > 0.96) | (h < 0.12) | (h > 0.85)
            dentro = ~borda_
            cor = np.where(dentro[..., None], pal(0.1 + 0.05 * h, NOGUEIRA, yy, xx), cor)
            livro = dentro & (u > 0.12) & (u < 0.55) & (h < 0.45)
            cl = VINHO if semente % 2 else MARINHO
            cor = np.where(livro[..., None], pal(0.35 + 0.25 * (h > 0.38), cl, yy, xx), cor)
            folhas_ = dentro & (u >= 0.55) & (u < 0.6) & (h < 0.4)
            cor = np.where(folhas_[..., None], PAPEL[3], cor)
        return cor
    c.caixa(Xc - hw + 0.02, Xc + hw - 0.02, 0.52, 0.72, Z0 + 0.03, Z0 + PROF_C - 0.02, tex_cx, borda=0.1, sombra=False)
    # tampo inclinado (aluno escreve virado para o quadro: a borda perto de nós é a mais baixa)
    zt = Z0 + 0.42
    c.plano([(Xc - hw, 0.742, Z0), (Xc + hw, 0.742, Z0), (Xc + hw, 0.792, zt), (Xc - hw, 0.792, zt)],
            lambda PX, PY, PZ, n, yy, xx: tex_t(PX, PY, PZ, "topo", yy, xx), borda=0.14)
    c.plano([(Xc - hw, 0.705, Z0), (Xc + hw, 0.705, Z0), (Xc + hw, 0.742, Z0), (Xc - hw, 0.742, Z0)],
            lambda PX, PY, PZ, n, yy, xx: tex_t(PX, PY, PZ, "frente", yy, xx) * 0.9, borda=0.1, n=NF)
    lado_vis = (Xc + hw < 0, Xc - hw > 0)
    if lado_vis[0]:
        c.plano([(Xc + hw, 0.705, Z0), (Xc + hw, 0.742, Z0), (Xc + hw, 0.792, zt), (Xc + hw, 0.79, Z0 + PROF_C),
                 (Xc + hw, 0.72, Z0 + PROF_C)], lambda PX, PY, PZ, n, yy, xx: tex_t(PX, PY, PZ, "dir", yy, xx), n=NR)
    if lado_vis[1]:
        c.plano([(Xc - hw, 0.705, Z0), (Xc - hw, 0.742, Z0), (Xc - hw, 0.792, zt), (Xc - hw, 0.79, Z0 + PROF_C),
                 (Xc - hw, 0.72, Z0 + PROF_C)], lambda PX, PY, PZ, n, yy, xx: tex_t(PX, PY, PZ, "esq", yy, xx), n=NL)
    # faixa reta do tinteiro com o sulco da pena
    def tex_faixa(PX, PY, PZ, n, yy, xx):
        cor = tex_t(PX, PY, PZ, "topo", yy, xx)
        sulco = (np.abs(PZ - (zt + 0.03)) < 0.008) & (np.abs(PX - Xc) < 0.22)
        cor = np.where(sulco[..., None], cor * 0.55, cor)
        return cor * 1.04
    c.plano([(Xc - hw, 0.8, zt), (Xc + hw, 0.8, zt), (Xc + hw, 0.8, Z0 + PROF_C), (Xc - hw, 0.8, Z0 + PROF_C)],
            tex_faixa, borda=0.12, n=NU)
    c.plano([(Xc - hw, 0.792, zt), (Xc + hw, 0.792, zt), (Xc + hw, 0.8, zt), (Xc - hw, 0.8, zt)],
            lambda PX, PY, PZ, n, yy, xx: tex_t(PX, PY, PZ, "frente", yy, xx) * 1.1, borda=0, n=NF)
    c.sombra.append((Xc - hw, Xc + hw, 0.52, 0.8, Z0, Z0 + PROF_C))
    # banco
    bz0, bz1 = Z0 - 0.55, Z0 - 0.27
    tex_b = tex_madeira("x", base - 0.02, MADEIRA, semente + 7)
    for lado in (-1, 1):
        xb = Xc + lado * 0.36
        c.caixa(xb - 0.025, xb + 0.025, 0, 0.42, bz0 + 0.03, bz1 - 0.03, tex_madeira("y", base - 0.1, MADEIRA, semente),
                borda=0.15, sombra=False)
    c.caixa(Xc - 0.36, Xc + 0.36, 0.14, 0.17, (bz0 + bz1) / 2 - 0.02, (bz0 + bz1) / 2 + 0.02, tex_b, borda=0.12,
            sombra=False)
    c.caixa(Xc - 0.43, Xc + 0.43, 0.42, 0.465, bz0, bz1, tex_b, borda=0.15, sombra=False)
    c.sombra.append((Xc - 0.43, Xc + 0.43, 0.42, 0.465, bz0, bz1))
    # objetos em cima
    folha(c, Xc, Z0, g, Xc + 0.3)
    tx = Xc + 0.3 + (g.random() - 0.5) * 0.04
    topo = tinteiro(c, tx, 0.8, zt + 0.07)
    zc = zt + 0.07
    s = escala(zc)
    if g.random() < 0.78:     # pena no tinteiro, inclinada para trás e para a direita
        xb_, yb_ = projetar(tx + 0.07 + g.random() * 0.04, 1.05, zc + 0.05)
        pena(c, topo[0], topo[1] + 0.3, xb_, yb_, zc - 0.03)
    else:                     # pena deitada sobre a folha
        xa_, ya_ = projetar(Xc - 0.05, 0.775, Z0 + 0.2)
        xb_, yb_ = projetar(Xc + 0.17, 0.775, Z0 + 0.34)
        pena(c, xa_, ya_, xb_, yb_, Z0 + 0.19)
    vela(c, Xc - 0.33, 0.8, zt + 0.07)
    # areeiro (polvilhador de areia de secar tinta) às vezes
    if g.random() < 0.35:
        x, y = projetar(Xc - 0.2, 0.8, zt + 0.07)
        r = max(1, 0.02 * s)
        hgt = max(2, 0.05 * s)
        for j in range(int(math.ceil(hgt))):
            for o in np.arange(-r, r + 0.01, 1.0):
                c.p(x + o, y - j - 0.5, OURO[4] if o < 0 else OURO[2], zc - 0.02)
        c.p(x, y - hgt - 0.5, OURO[6], zc - 0.021)


# ─────────────────────────────── Estrado do examinador ───────────────────────────────
def tex_pedra_bloco(PX, PY, PZ, face, yy, xx):
    a = PX if face in ("frente", "topo") else PZ
    b = PY if face != "topo" else PZ
    fila = np.floor(b / 0.14)
    bl = np.floor((a + 0.2 * (fila % 2)) / 0.45)
    junta = (np.abs(((b / 0.14) % 1) - 0.5) > 0.44) | (np.abs((((a + 0.2 * (fila % 2)) / 0.45) % 1) - 0.5) > 0.47)
    v = 0.5 + 0.14 * (hv(bl, fila, 121) - 0.5) + 0.1 * (fbm(a * 6, b * 6, 122) - 0.5)
    v += {"topo": 0.12, "frente": -0.02, "dir": -0.1, "esq": -0.1, "base": -0.3}[face]
    v = np.where(junta, 0.2, v)
    return pal(v, PEDRA_CL, yy, xx)


def estrado(c: Cena) -> None:
    """Estrado de pedra com degrau, a mesa do examinador de frente (almofadas entalhadas, pés de garra, friso dourado),
    a cadeira alta de espaldar entalhado, pilhas de provas amarradas, sineta, selo e lacre, castiçal de três velas e
    a ampulheta gigante de pé."""
    c.caixa(-0.3, 3.5, 0, 0.14, 6.95, 7.2, tex_pedra_bloco, borda=0.15, sombra=False)
    c.caixa(-0.3, 3.5, 0, 0.28, 7.2, 8.44, tex_pedra_bloco, borda=0.15, sombra=False)
    yd = 0.28
    # cadeira alta (atrás da mesa)
    def tex_cad(PX, PY, PZ, face, yy, xx):
        u = (PX - 1.75) / 0.65
        h = (PY - yd) / 1.95
        v = 0.42 + 0.08 * (fbm(PX * 6, PY * 20, 131) - 0.5)
        moldura = (u < 0.1) | (u > 0.9) | (h > 0.93)
        v = np.where(moldura, 0.55, v)
        almof = (u > 0.2) & (u < 0.8) & (h > 0.62) & (h < 0.86)
        v = np.where(almof, 0.48 + 0.12 * ((u < 0.25) | (h > 0.82)) - 0.12 * ((u > 0.75) | (h < 0.66)), v)
        crista = h > 0.96
        v = np.where(crista, 0.62 + 0.1 * np.cos(u * 18), v)
        cor = pal(v, NOGUEIRA, yy, xx)
        estofo = (u > 0.2) & (u < 0.8) & (h > 0.45) & (h < 0.6)
        cor = np.where(estofo[..., None], pal(0.45 + 0.2 * (h > 0.57), VINHO, yy, xx), cor)
        return cor
    c.caixa(1.75, 2.4, yd, yd + 2.0, 8.22, 8.3, tex_cad, borda=0.1, sombra=False)
    for px_ in (1.75, 2.4):
        c.elipse(*projetar(px_, yd + 2.05, 8.22), 1.6, 1.6, OURO[5], 8.2, NF)
    # mesa
    X0, X1, Z0, Z1, YT = 0.8, 2.65, 7.6, 8.12, yd + 0.78

    def tex_mesa(PX, PY, PZ, face, yy, xx):
        if face != "frente":
            return tex_madeira("x", 0.48, NOGUEIRA, 3)(PX, PY, PZ, face, yy, xx)
        u = (PX - X0) / (X1 - X0)
        h = (PY - yd) / (YT - yd)
        v = 0.48 + 0.08 * (fbm(PX * 3, PY * 25, 132) - 0.5)
        pu = (u * 3) % 1
        almof = (pu > 0.1) & (pu < 0.9) & (h > 0.18) & (h < 0.78)
        v = np.where(almof, 0.52 + 0.14 * ((pu < 0.14) | (h > 0.74)) - 0.16 * ((pu > 0.86) | (h < 0.22)), v)
        # losango entalhado no meio de cada almofada
        los = almof & ((np.abs(pu - 0.5) * 2.4 + np.abs(h - 0.48) * 3.4) < 0.42)
        v = np.where(los, 0.66 - 0.25 * ((pu > 0.5) & (h < 0.48)), v)
        rod = h < 0.1
        v = np.where(rod, 0.38 - 0.12 * (h < 0.04), v)
        friso = (h > 0.84) & (h < 0.9)
        cor = pal(v, NOGUEIRA, yy, xx)
        cor = np.where(friso[..., None], pal(0.5 + 0.3 * (((xx) % 3) == 0), OURO, yy, xx), cor)
        return cor
    c.caixa(X0, X1, yd, YT - 0.05, Z0, Z1, tex_mesa, borda=0.1)
    c.caixa(X0 - 0.06, X1 + 0.06, YT - 0.05, YT, Z0 - 0.06, Z1 + 0.04, tex_madeira("x", 0.55, NOGUEIRA, 5), borda=0.15)
    # pés de garra dourados nos cantos da frente
    for px_ in (X0 + 0.03, X1 - 0.03):
        x, y = projetar(px_, yd, Z0 - 0.01)
        for o in (-2, -1, 0, 1, 2):
            c.p(x + o, y - 0.5, OURO[5] if o < 0 else OURO[3], Z0 - 0.02)
        c.p(x, y - 1.5, OURO[4], Z0 - 0.02)
    # pilhas de provas amarradas com fita vinho
    for (px_, pz_, alt, rot) in ((0.95, 7.75, 0.14, 0.0), (1.3, 7.8, 0.09, 0.1)):
        def tex_pilha(PX, PY, PZ, face, yy, xx, base=YT):
            folhas_ = ((PY - base) * 300) % 1 < 0.45
            v = np.where(face == "topo", 0.82, 0.55 + 0.25 * folhas_)
            cor = pal(np.asarray(v, F32) + 0.05 * hv(np.floor((PY - base) * 300), 3), PAPEL, yy, xx)
            fita = np.abs(PX - (px_ + 0.13)) < 0.015
            cor = np.where(fita[..., None], VINHO[4], cor)
            return cor
        c.caixa(px_, px_ + 0.26, YT, YT + alt, pz_, pz_ + 0.3, tex_pilha, borda=0.1)
    # sineta de latão
    xs_, ys_ = projetar(1.85, YT, 7.78)
    s = escala(7.78)
    for j in range(int(0.1 * s)):
        larg = 0.05 * s * (0.5 + 0.5 * (j / (0.1 * s)) ** 0.5)
        for o in np.arange(-larg, larg + 0.01, 1):
            k = (o + larg) / (2 * larg)
            c.p(xs_ + o, ys_ - 0.1 * s + j, OURO[6] if k < 0.25 else OURO[4] if k < 0.6 else OURO[2], 7.76)
    for j in range(int(0.06 * s)):
        c.p(xs_, ys_ - 0.1 * s - j - 1, NOGUEIRA[5], 7.76)
    c.p(xs_, ys_ - 0.16 * s - 1.5, NOGUEIRA[6], 7.76)
    # selo e bastão de lacre
    xl, yl = projetar(2.15, YT, 7.72)
    c.ret(xl - 3, yl - 1, 7, 1, VINHO[5], 7.7)
    c.ret(xl - 3, yl, 7, 1, VINHO[3], 7.7)
    c.p(xl + 4.5, yl - 0.5, "#1a1a1a", 7.7)
    c.elipse(xl - 6, yl - 1.5, 1.5, 1.5, OURO[4], 7.7)
    for j in range(3):
        c.p(xl - 6, yl - 3 - j, NOGUEIRA[4], 7.7)
    # castiçal de três velas do examinador
    xk, yk = projetar(2.47, YT, 7.85)
    s = escala(7.85)
    c.ret(xk - 2, yk - 1, 5, 1, OURO[5], 7.84)
    c.ret(xk - 1, yk - 2, 3, 1, OURO[3], 7.84)
    for j in range(2, 9):
        c.p(xk, yk - j, OURO[4] if j % 3 else OURO[6], 7.84)
    for lado in (-1, 1):
        for i in range(5):
            c.p(xk + lado * (1 + i * 0.8), yk - 8 - math.sin(i / 4 * math.pi / 2) * 2.5, OURO[5] if lado < 0 else OURO[3],
                7.84)
    for dx, alt in ((-4, 4), (0, 6), (4, 4)):
        yv = yk - 10.5 - (2 if dx == 0 else 0)
        for j in range(alt):
            c.p(xk + dx, yv - j, CERA[4], 7.83)
            c.p(xk + dx + 1, yv - j, CERA[2], 7.83)
        X_, Y_ = 2.47 + dx / s, OLHO - (yv - alt - 2 - HY) * 7.85 / FOC
        c.chama(xk + dx + 0.5, yv - alt - 0.3, 1, 7.82, "examinador", X_, Y_, 7.7, "#ffb050", 0.4, 0.8)
    ampulheta(c, 0.42, yd, 7.75)


def ampulheta(c: Cena, X: float, Y0: float, Z: float) -> None:
    """Ampulheta gigante de pé: base e tampo de nogueira torneados com friso de latão e cantoneiras, três colunas
    torneadas, dois bulbos de vidro grosso (reflexos, aro claro) e a areia: cheia de manhã, pela metade à tarde,
    quase no fim à noite, com o fio caindo e o montinho embaixo."""
    s = escala(Z)
    xc, yb = projetar(X, Y0, Z)
    hT = 1.62 * s
    larg = 0.34 * s
    zz = Z
    topo = yb - hT
    esp = 0.11 * s
    # base e tampo (discos com moldura)
    for (y0_, alt, de_baixo) in ((yb - esp, esp, True), (topo, esp, False)):
        n_ = int(round(alt))
        for j in range(n_):
            ext = larg + 2 + (1 if (j == 0 and de_baixo) or (j == n_ - 1 and not de_baixo) else 0)
            for o in np.arange(-ext, ext + 0.01, 1):
                k = (o + ext) / (2 * ext)
                v = 0.72 - 0.5 * k + (0.14 if j == 0 else 0) - (0.18 if j == n_ - 1 else 0)
                c.p(xc + o, y0_ + j + 0.5, pal(np.array(v), NOGUEIRA, np.array(int(y0_ + j)), np.array(int(xc + o))), zz)
        jf = int(alt * 0.45)
        for o in np.arange(-larg - 2, larg + 2.01, 1):
            k = (o + larg) / (2 * larg)
            c.p(xc + o, y0_ + jf + 0.5, OURO[6] if k < 0.2 else OURO[5] if k < 0.5 else OURO[3] if k < 0.8 else OURO[2],
                zz - 0.01)
    # remate do tampo e pés de bola
    for j in range(4):
        w_ = 3 - j * 0.7
        for o in np.arange(-w_, w_ + 0.01, 1):
            c.p(xc + o, topo - j - 0.5, OURO[5] if o < 0 else OURO[3], zz - 0.01)
    c.p(xc, topo - 4.5, OURO[7], zz - 0.01)
    for o in (-larg * 0.85, larg * 0.85):
        for dx in (-1.5, -0.5, 0.5, 1.5):
            for dy in (0, 1):
                c.p(xc + o + dx, yb + dy + 0.5, NOGUEIRA[5] if dx < 0 else NOGUEIRA[2], zz - 0.02)
    # bulbos de vidro com areia
    yg0, yg1 = topo + esp, yb - esp
    meio = (yg0 + yg1) / 2
    altg = (yg1 - yg0) / 2
    cheio = {"manha": 0.9, "tarde": 0.52, "noite": 0.16}[PERIODO]
    for y in range(int(yg0), int(math.ceil(yg1))):
        yc_ = y + 0.5
        t = abs(yc_ - meio) / altg
        if t > 1:
            continue
        perfil = math.sin(min(1.0, t * 1.04) * math.pi * 0.5) ** 0.6
        w_ = larg * 0.78 * perfil + 0.8
        if t > 0.9:
            w_ *= max(0.55, 1 - (t - 0.9) * 4)
        em_cima = yc_ < meio
        for o in np.arange(-w_, w_ + 0.01, 1):
            k = (o + w_) / (2 * w_ + 1e-6)
            if em_cima:
                areia = 0.03 < t < cheio * 0.96
                # superfície côncava (afunda no meio)
                areia = areia and not (t > cheio * 0.96 - 0.08 * (1 - abs(o) / (w_ + 1)))
            else:
                monte = (1 - cheio) * 0.9
                areia = (1 - t) < monte * (1 - (abs(o) / (w_ + 1)) ** 1.5 * 0.7) or t > 0.97
            if areia:
                vv = 0.6 - 0.45 * k + 0.12 * float(hv(int(xc + o), y, 141) - 0.5)
                cor = pal(np.array(vv), AREIA, np.array(y), np.array(int(xc + o)))
                c.p(xc + o, yc_, cor, zz - 0.03)
            else:
                c.p(xc + o, yc_, "#22323c" if k > 0.3 else "#4a6270", zz - 0.03, a=0.55)
        # contorno do vidro e reflexos
        c.p(xc - w_, yc_, "#d8eaf4", zz - 0.031, a=0.75)
        c.p(xc + w_, yc_, "#7a96a8", zz - 0.031, a=0.6)
        if 0.15 < t < 0.85:
            c.p(xc - w_ * 0.5, yc_, "#ffffff", zz - 0.032, a=0.55)
            if t < 0.6:
                c.p(xc - w_ * 0.5 + 1, yc_, "#ffffff", zz - 0.032, a=0.25)
    # gargalo de latão
    for o in (-2, -1, 0, 1, 2):
        c.p(xc + o, meio + 0.5, OURO[5] if o < 0 else OURO[3], zz - 0.033)
    # fio de areia caindo
    if cheio > 0.05:
        for y in range(int(meio) + 1, int(yg1 - (1 - cheio) * altg * 0.9)):
            c.p(xc, y + 0.5, OURO[6] if y % 3 else OURO[5], zz - 0.034)
    # colunas torneadas (duas da frente; a de trás aparece entre elas)
    for o, kk in ((-larg - 0.5, 0), (larg + 0.5, 1), (larg * 0.2, 2)):
        for y in range(int(yg0), int(math.ceil(yg1))):
            t = (y - yg0) / (yg1 - yg0)
            fase = (t * 7) % 1
            bul = 1.0 + 1.1 * math.exp(-((fase - 0.5) / 0.18) ** 2)
            if t < 0.06 or t > 0.94:
                bul = 2.0
            for dx in np.arange(-bul, bul + 0.01, 1):
                v = 0.72 - 0.5 * (dx + bul) / (2 * bul)
                if kk == 2:
                    v -= 0.28
                c.p(xc + o + dx, y + 0.5, pal(np.array(v), NOGUEIRA, np.array(y), np.array(int(xc + o + dx))),
                    zz - (0.05 if kk < 2 else 0.02))
    c.sombra.append((X - 0.34, X + 0.34, Y0, Y0 + 1.62, Z - 0.1, Z + 0.1))


# ─────────────────────────────── Lustre ───────────────────────────────
def lustre(c: Cena, X: float, Y: float, Z: float, raio: float = 0.55) -> None:
    """Lustre de ferro: corrente até o teto, aro (visto de baixo), braços em S, pratos com velas, pingentes e a pinha."""
    s = escala(Z)
    xc, yc = projetar(X, Y, Z)
    zz = Z
    rx = raio * s
    ry = rx * abs(Y + 0.15 - OLHO) / Z * 0.9 + 1.5
    # corrente
    for y in range(0, int(yc - ry - 6)):
        c.p(xc + (0.5 if (y // 2) % 2 else -0.5), y + 0.5, FERRO[5] if y % 2 else FERRO[3], zz)
    # aro: elipse (metade de trás antes, as velas, depois a frente)
    pontos = []
    for i in range(8):
        a = i / 8 * 2 * math.pi + 0.2
        pontos.append((xc + math.cos(a) * rx, yc + math.sin(a) * ry, math.sin(a)))
    for a in np.linspace(0, 2 * math.pi, int(rx * 7)):
        x, y = xc + math.cos(a) * rx, yc + math.sin(a) * ry
        frente = math.sin(a) > 0
        c.p(x, y, FERRO[5] if frente and math.cos(a) < 0 else FERRO[3] if frente else FERRO[2],
            zz - (0.3 if frente else -0.3))
        c.p(x, y + 1, FERRO[1], zz - (0.3 if frente else -0.3))
    # braços em S até a pinha
    for (x, y, fr) in pontos:
        for t in np.linspace(0, 1, 14):
            bx = xc + (x - xc) * t
            by = yc + 6 + (y - yc - 6) * t - math.sin(t * math.pi) * 3
            c.p(bx, by, FERRO[4], zz - fr * 0.3)
    for j in range(9):
        w_ = 2.5 - abs(j - 3) * 0.5
        for o in np.arange(-w_, w_ + 0.01, 1):
            c.p(xc + o, yc - 2 + j + 0.5, FERRO[5] if o < 0 else FERRO[2], zz - 0.31)
    c.p(xc, yc + 7.5, OURO[4], zz - 0.32)
    c.p(xc, yc + 8.5, OURO[2], zz - 0.32)
    # velas nos pratos
    for (x, y, fr) in sorted(pontos, key=lambda p: p[2]):
        zv = zz - fr * 0.3
        for o in (-1.5, -0.5, 0.5, 1.5):
            c.p(x + o, y - 0.5, OURO[4] if o < 0 else OURO[2], zv - 0.01)
        for j in range(1, 5):
            c.p(x - 0.5, y - j - 0.5, CERA[4], zv - 0.02)
            c.p(x + 0.5, y - j - 0.5, CERA[2], zv - 0.02)
        c.p(x + 1, y + 1, "#c8e0ff", zv - 0.02, a=0.8)
        Xv = (x - CX) * zv / FOC
        Yv = OLHO - (y - 6 - HY) * zv / FOC
        c.chama(x, y - 5.2, 1, zv - 0.03, "lustre", Xv, Yv, zv, "#ffb860", 0.45, 1.6)


# ─────────────────────────────── Primeiro plano ───────────────────────────────
def coluna_frente(c: Cena) -> None:
    """Coluna de pedra bem perto da câmera, à esquerda (fica desfocada): fuste de blocos e a base."""
    def tex(PX, PY, PZ, face, yy, xx):
        a = PX if face == "frente" else PZ
        fila = np.floor(PY / 0.32)
        junta = (np.abs(((PY / 0.32) % 1) - 0.5) > 0.46)
        v = 0.42 + 0.12 * (hv(fila, 5) - 0.5) + 0.1 * (fbm(a * 8, PY * 8, 151) - 0.5)
        v += -0.1 if face != "frente" else 0.04
        v = np.where(junta, 0.18, v)
        v = np.where(PY < 0.35, 0.5 - 0.15 * (PY < 0.12), v)
        return pal(v, PEDRA_CL, yy, xx)
    c.caixa(-2.25, -1.92, 0, 7, 1.55, 1.9, tex, borda=0.1, sombra=False)


# ─────────────────────────────── Pintura ───────────────────────────────
def pintar() -> Cena:
    c = Cena()
    teto(c)
    parede(c)
    for (x0, larg) in ((28, 14), (276, 14), (488, 15), (565, 12)):
        pilastra(c, x0, larg)
    janela(c, 512, 556, 46, 146)
    janela(c, 584, 628, 46, 146)
    estandarte(c, 64, 34, 22, 92, VINHO, "livro", 0.5)
    estandarte(c, 309, 36, 22, 96, VINHO, "osso", 1.3)
    estandarte(c, 459, 36, 22, 96, MARINHO, "ampulheta", 2.1)
    armario(c)
    quadro(c)
    relogio(c)
    for x in (35, 283, 495, 571):
        arandela(c, x, 112)
    chao(c)
    estrado(c)
    g = np.random.default_rng(2026)
    for Z0 in reversed(FILAS):
        for Xc in COLUNAS:
            carteira(c, Xc, Z0, g)
    lustre(c, -4.6, 3.55, 5.6, 0.6)
    lustre(c, 4.05, 3.6, 5.2, 0.6)
    # o que sobrar sem pintura vira parede escura
    vazio = c.tipo == 0
    c.alb[vazio] = PEDRA[1]
    c.z[vazio] = ZW
    return c


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def ampliar(a: np.ndarray) -> np.ndarray:
    return a.repeat(ESC, 0).repeat(ESC, 1)


def _caixa_media(arr: np.ndarray, r: int, eixo: int) -> np.ndarray:
    pad = [(0, 0)] * arr.ndim
    pad[eixo] = (r + 1, r)
    a = np.pad(arr, pad, mode="edge")
    s = np.cumsum(a, axis=eixo, dtype=np.float64)
    n = arr.shape[eixo]
    alto = np.take(s, np.arange(2 * r + 1, 2 * r + 1 + n), axis=eixo)
    baixo = np.take(s, np.arange(0, n), axis=eixo)
    return ((alto - baixo) / (2 * r + 1)).astype(F32)


def desfocar(arr: np.ndarray, raio: float) -> np.ndarray:
    """Desfoque gaussiano aproximado (três passadas de caixa), em float: preserva luzes acima de 1."""
    if raio <= 0:
        return arr.astype(F32)
    r = max(1, int(round(raio * 0.85)))
    out = arr.astype(F32)
    for _ in range(3):
        out = _caixa_media(out, r, 0)
        out = _caixa_media(out, r, 1)
    return out


SOL = {   # direção em que a luz anda (da janela para dentro da sala), cor, força
    "manha": (np.array([-0.9, -1.0, -0.75]), "#fff0d0", 2.4),
    "tarde": (np.array([-0.75, -0.62, -1.0]), "#ffa858", 2.9),
    "noite": (np.array([-0.3, -1.0, -0.68]), "#9fb8ff", 1.05),
}


def amostra_janela(PX, PY, PZ, d, trans3, dens3=None):
    """Segue o raio de luz de volta até a parede: devolve quanto passa pelo vitral (e a densidade de poeira lá)."""
    t = (ZW - PZ) / (-d[2])
    Xw = PX - d[0] * t
    Yw = PY - d[1] * t
    xw = ((CX + FOC * Xw / ZW) * ESC).astype(np.int32)
    yw = ((HY - FOC * (Yw - OLHO) / ZW) * ESC).astype(np.int32)
    ok = (xw >= 0) & (xw < W * ESC) & (yw >= 0) & (yw < H * ESC) & (t >= -1e-3)
    xw = np.clip(xw, 0, W * ESC - 1)
    yw = np.clip(yw, 0, H * ESC - 1)
    v = np.where(ok, trans3[yw, xw], 0)
    if dens3 is not None:
        return v, np.where(ok, dens3[yw, xw], 0)
    return v


def sombra_caixas(PX, PY, PZ, s, caixas) -> np.ndarray:
    """1 onde o raio do ponto em direção à luz (s) bate numa das caixas antes de chegar à parede."""
    hit = np.zeros(PX.shape, bool)
    inv = 1.0 / np.where(np.abs(s) < 1e-6, 1e-6, s)
    tw = (ZW - PZ) / s[2]
    for (x0, x1, y0, y1, z0, z1) in caixas:
        tx1, tx2 = (x0 - PX) * inv[0], (x1 - PX) * inv[0]
        ty1, ty2 = (y0 - PY) * inv[1], (y1 - PY) * inv[1]
        tz1, tz2 = (z0 - PZ) * inv[2], (z1 - PZ) * inv[2]
        tmin = np.maximum(np.maximum(np.minimum(tx1, tx2), np.minimum(ty1, ty2)), np.minimum(tz1, tz2))
        tmax = np.minimum(np.minimum(np.maximum(tx1, tx2), np.maximum(ty1, ty2)), np.maximum(tz1, tz2))
        hit |= (tmax >= np.maximum(tmin, 0.012)) & (tmin < tw)
    return hit


def montar(c: Cena, debug: bool = False) -> Image.Image:
    P = PERIODO
    hh, ww = H * ESC, W * ESC
    alb3 = ampliar(c.alb)
    z3 = ampliar(c.z[..., None])[..., 0]
    n3 = ampliar(c.n)
    tipo3 = ampliar(c.tipo[..., None])[..., 0]
    emis3 = ampliar(c.emis)
    trans3 = desfocar(ampliar(c.trans[..., None]), 0.8)[..., 0]
    gy, gx = np.mgrid[0:hh, 0:ww].astype(F32)
    xs, ys = (gx + 0.5) / ESC, (gy + 0.5) / ESC
    dx, dy = (xs - CX) / FOC, -(ys - HY) / FOC
    PX, PY, PZ = dx * z3, OLHO + dy * z3, z3

    d, cor_sol, k_sol = SOL[P]
    d = (d / np.linalg.norm(d)).astype(F32)
    s_luz = -d

    # ---- luz ambiente (hemisfério) e a claridade que entra pelas janelas
    ceu_c, chao_c, k_amb = {"manha": ("#a4b2d4", "#7a6a58", 0.95), "tarde": ("#8e6c94", "#6e4c3a", 0.66),
                            "noite": ("#30406e", "#2a2230", 0.3)}[P]
    ny = n3[..., 1:2]
    luz = (hexa(ceu_c) * (0.55 + 0.45 * ny) + hexa(chao_c) * (0.45 - 0.45 * ny)) * k_amb
    # a esquerda da sala é mais funda e escura (longe das janelas)
    queda = {"manha": 0.3, "tarde": 0.4, "noite": 0.45}[P]
    luz *= (1 - queda + queda * np.clip((xs - 60) / 380, 0, 1))[..., None]

    def ponto(L, cor, k, r, wrap=0.35):
        lx, ly, lz = L[0] - PX, L[1] - PY, L[2] - PZ
        d2 = lx * lx + ly * ly + lz * lz
        dd = np.sqrt(d2) + 1e-6
        ndl = (n3[..., 0] * lx + n3[..., 1] * ly + n3[..., 2] * lz) / dd
        lam = np.clip(ndl * (1 - wrap) + wrap, 0, 1)
        att = k / (1 + d2 / (r * r)) * np.exp(-d2 / (r * r * 30))
        return (att * lam)[..., None] * hexa(cor)

    cor_jan = {"manha": "#dfe9ff", "tarde": "#ffb878", "noite": "#7088cc"}[P]
    k_jan = {"manha": 1.5, "tarde": 1.0, "noite": 0.45}[P]
    for Xj in (4.3, 6.2):
        luz += ponto((Xj, 3.3, 8.1), cor_jan, k_jan, 3.2, 0.5)
    # ---- sol / luar direto, com a sombra dos caixilhos e das carteiras
    lit = amostra_janela(PX, PY, PZ, d, trans3)
    ndl = np.clip((n3 * s_luz).sum(-1), 0, 1)
    cand = (lit > 0.01) & (ndl > 0) & (tipo3 != 4) & (PZ < ZW - 0.02)
    idx = np.nonzero(cand)
    somb = np.zeros(lit.shape, F32)
    if len(idx[0]):
        h_ = sombra_caixas(PX[idx], PY[idx], PZ[idx], s_luz, c.sombra)
        somb[idx] = h_
    sol = lit * ndl * (1 - somb)
    sol = desfocar(sol[..., None], 1.3)[..., 0]
    luz += sol[..., None] * hexa(cor_sol) * k_sol
    # luz rebatida da mancha de sol no chão (aquece a sala por baixo)
    chao_lit = sol * (tipo3 == 2)
    if chao_lit.sum() > 0:
        wsum = chao_lit.sum()
        cxm, cym, czm = (PX * chao_lit).sum() / wsum, 0.3, (PZ * chao_lit).sum() / wsum
        luz += ponto((cxm, cym, czm), cor_sol, {"manha": 0.55, "tarde": 0.5, "noite": 0.18}[P], 3.2, 0.6)
    # ---- velas, lustres, arandelas
    for (X, Y, Z, cor, k, r, grupo) in c.luzes:
        if aceso(grupo):
            kk = k * (0.75 if (P == "tarde") else 1.0)
            luz += ponto((X, Y, Z), cor, kk, r)

    img = alb3 * luz
    vidro = (tipo3 == 4)[..., None]
    img = np.where(vidro, emis3, img + emis3)

    # ---- feixes volumétricos (marcha de raio em meia resolução)
    hr, wr = H * 3 // 2, W * 3 // 2
    gyr, gxr = np.mgrid[0:hr, 0:wr].astype(F32)
    xr, yr = (gxr + 0.5) / 1.5, (gyr + 0.5) / 1.5
    dxr, dyr = (xr - CX) / FOC, -(yr - HY) / FOC
    zfim = np.minimum(c.z[np.clip(yr.astype(int), 0, H - 1), np.clip(xr.astype(int), 0, W - 1)], ZW)
    g = np.random.default_rng(7)
    dens = np.zeros((hh, ww), F32)
    dn = ampliar(vruido(np.arange(W)[None, :] / 5.0 + np.zeros((H, 1)), np.arange(H)[:, None] / 40.0 + np.zeros((1, W)), 301)[..., None])[..., 0]
    dn2 = ampliar(vruido(np.arange(W)[None, :] / 2.2 + np.zeros((H, 1)), np.arange(H)[:, None] / 60.0 + np.zeros((1, W)), 302)[..., None])[..., 0]
    dens = 0.06 + 2.2 * (dn * 0.6 + dn2 * 0.4) ** 3
    feixe = np.zeros((hr, wr), F32)
    passos = 72
    z0 = 1.0
    for i in range(passos):
        zz = z0 + (ZW - z0) * (i + g.random() * 0.0 + 0.5) / passos
        dz = (ZW - z0) / passos
        vivo = zz < zfim
        if not vivo.any():
            continue
        px_, py_ = dxr * zz, OLHO + dyr * zz
        dentro = vivo & (py_ > 0) & (py_ < Y_TETO)
        tr, de = amostra_janela(px_, py_, np.full_like(px_, zz), d, trans3, dens)
        dist = (ZW - zz) / (-d[2])
        feixe += np.where(dentro, tr * de * np.exp(-dist * 0.1) * np.clip((dist - 0.3) / 1.6, 0, 1), 0) * dz
    feixe = desfocar(feixe[..., None], 1.0)[..., 0]
    feixe = np.asarray(Image.fromarray(feixe).resize((ww, hh), Image.BILINEAR), F32)
    ref = max(np.percentile(feixe, 99.6), 1e-6)
    feixe = feixe / ref
    # fachos em espaço de tela: o vitral "escorre" para longe do sol (como nos jogos HD-2D), em listras
    sx_ = CX + FOC * (-d[0]) / (-d[2])
    sy_ = HY - FOC * (-d[1]) / (-d[2])
    mvid = c.trans * (c.tipo == 4) * c.emis.mean(-1)
    mvid = mvid * 1.0
    m15 = np.asarray(Image.fromarray(mvid.astype(F32)).resize((wr, hr), Image.BILINEAR), F32)
    acum = np.zeros((hr, wr), F32)
    peso, alcance, n2 = 1.0, {"manha": 0.42, "tarde": 0.5, "noite": 0.4}[P], 90
    for i in range(n2):
        t = i / n2 * alcance
        px2 = np.clip(((xr + (sx_ - xr) * t) * 1.5).astype(np.int32), 0, wr - 1)
        py2 = np.clip(((yr + (sy_ - yr) * t) * 1.5).astype(np.int32), 0, hr - 1)
        acum += m15[py2, px2] * peso
        peso *= 0.975
    acum = desfocar(acum[..., None], 1.2)[..., 0]
    acum = np.asarray(Image.fromarray(acum).resize((ww, hh), Image.BILINEAR), F32)
    acum = acum / max(np.percentile(acum, 99.7), 1e-6)
    ang = np.arctan2(ys - sy_, xs - sx_)
    raia = 0.6 * vruido(ang * 260, 0.5, 304) + 0.4 * vruido(ang * 610, 1.5, 305)
    acum *= 0.08 + 1.9 * raia ** 2.4
    # não acende o próprio vidro, e some aos poucos perto do chão
    acum *= (1 - (tipo3 == 4)) * np.clip((BASE_PAREDE + 110 - ys) / 120, 0.35, 1)
    feixe = np.clip(feixe * 0.45 + acum * 0.8, 0, 1.6)
    cor_f = {"manha": "#fff2d8", "tarde": "#ffae68", "noite": "#8aa6ff"}[P]
    k_f = {"manha": 0.6, "tarde": 0.62, "noite": 0.5}[P]
    img += feixe[..., None] * hexa(cor_f) * k_f
    # poeira dançando dentro dos feixes
    gp = np.random.default_rng(11)
    for _ in range(5200):
        x, y = int(gp.random() * (ww - 4)), int(gp.random() * (hh - 4))
        f_ = feixe[y, x]
        if f_ > 0.2 and gp.random() < f_:
            tam = 2 if gp.random() < 0.75 else 3
            img[y:y + tam, x:x + tam] += hexa(cor_f) * (0.25 + gp.random() * 0.6) * min(1.0, f_) * k_f * 1.6

    # ---- halos das chamas
    for (x, y, tam, grupo) in c.chamas:
        if not aceso(grupo):
            continue
        xi, yi = int(x), int(y + 1 + tam * 0.4)
        viz = c.tipo[max(0, yi - 2):yi + 2, max(0, xi - 1):xi + 2]
        if not (viz == 5).any():
            continue
        X0, Y0 = x * ESC, y * ESC
        r1 = (2.0 + tam * 1.6) * ESC
        r2 = (7 + tam * 5) * ESC
        xa, xb = int(max(0, X0 - r2 * 2)), int(min(ww, X0 + r2 * 2))
        ya, yb = int(max(0, Y0 - r2 * 2)), int(min(hh, Y0 + r2 * 2))
        if xa >= xb or ya >= yb:
            continue
        d2 = (gx[ya:yb, xa:xb] - X0) ** 2 + ((gy[ya:yb, xa:xb] - Y0) * 0.85) ** 2
        hal = np.exp(-d2 / (r1 * r1)) * 0.55 + np.exp(-d2 / (r2 * r2)) * 0.12
        img[ya:yb, xa:xb] += hal[..., None] * hexa("#ffb45a")

    # ---- profundidade de campo: foco no fundo (quadro, estrado), o perto desfoca
    zf = 7.6
    raio = np.clip(np.abs(1 / np.maximum(z3, 0.3) - 1 / zf) * 9.0 - 0.5, 0, 9)
    raio = desfocar(raio[..., None], 3)[..., 0]
    niveis = [0, 1.5, 3, 5, 8]
    borr = [img] + [desfocar(img, r_) for r_ in niveis[1:]]
    out = np.zeros_like(img)
    for i in range(len(niveis) - 1):
        a, b = niveis[i], niveis[i + 1]
        t = np.clip((raio - a) / (b - a), 0, 1)[..., None]
        sel = ((raio >= a) & (raio < b))[..., None] if i < len(niveis) - 2 else (raio >= a)[..., None]
        out = np.where(sel, borr[i] * (1 - t) + borr[i + 1] * t, out)
    img = out

    # ---- bloom
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * np.clip((lum - 0.8) * 4, 0, 1), 0, 2)
    img = img + desfocar(claro, 12) * 0.38 + desfocar(claro, 36) * 0.24 + desfocar(claro, 4) * 0.2

    # ---- mapeamento de tom
    lum = img.mean(2, keepdims=True)
    comp = np.where(lum > 0.62, 0.62 + (lum - 0.62) / (1 + (lum - 0.62) * 1.5), lum) / np.maximum(lum, 1e-4)
    img = img * comp
    lum2 = img.mean(2, keepdims=True)
    img = img + (lum2 - img) * np.clip((lum2 - 0.75) * 0.8, 0, 0.3)

    # ---- correção de cor (luz quente, sombra fria) e contraste
    quente, fria = {"manha": ("#fff2dc", "#2a3a6e"), "tarde": ("#ffd29a", "#33204e"), "noite": ("#ffd7a0", "#141c44")}[P]
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * hexa(quente) + (1 - lum) * (hexa(fria) * 0.6 + 0.4)))
    img = np.clip((img - 0.42) * 1.1 + 0.42, 0, 1.4)

    # ---- lado esquerdo calmo (o vídeo escreve ali): menos contraste, mais escuro, ainda com detalhe
    xn = gx / ww
    calma = np.clip((0.47 - xn) / 0.2, 0, 1)[..., None]
    media = img.mean(2, keepdims=True)
    suave = (media + (img - media) * 0.72) * 0.8 + hexa("#0a0e1c") * 0.03
    img = img * (1 - calma) + suave * calma

    # ---- vinheta e grão
    v = (xn - 0.6) ** 2 * 1.1 + (gy / hh - 0.5) ** 2 * 1.5
    img *= (1 - np.clip(v - 0.07, 0, 1) * 1.05)[..., None]
    gg = np.random.default_rng(99)
    img += (gg.random(img.shape[:2]).astype(F32)[..., None] - 0.5) * 0.02
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    args = sys.argv[1:]
    debug = "--debug" in args
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in args if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        c = pintar()
        if debug:
            dbg = Path(next((a.split("=", 1)[1] for a in args if a.startswith("--saida=")), str(PASTA)))
            Image.fromarray(np.clip(c.alb * 255, 0, 255).astype(np.uint8)).save(dbg / f"prova-alb-{p}.png")
        img = montar(c, debug)
        nome = f"prova-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=85, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
