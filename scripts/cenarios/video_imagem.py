#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: a SALA DE IMAGEM (09/12/2026).

Usada nos capítulos de radiografia, tomografia e ressonância de qualquer área.
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_cirurgia.py: pintada em pixel art
640 x 360, camada por camada (classe Camada, sementes fixas, rampas de 5 a 7 tons com pontilhado ordenado), e montada
em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, poças de luz, feixe com poeira, bloom,
mapeamento de tom, correção de cor, vinheta e grão.

A sala: abóbada de pedra com viga, parede de cantaria e a barra de baixo forrada de chumbo rebitado, piso de tábuas em
perspectiva com um selo de latão embutido; à esquerda, a câmara escura (arco de pedra, cortina, a lanterna de vidro
rubi, as chapas penduradas secando no varal, as cubas de revelação e os frascos) e o biombo de chumbo de três folhas
com o avental pendurado e as luvas; no centro, o "tubo de ressonância": um anel enorme de latão com a bobina de cobre
enrolada, o canal de runas acesas em azul frio e o túnel brilhando por dentro, num pedestal de pedra, com a maca de
couro capitonê entrando nele; à direita, a parede de negatoscópios com quatro radiografias acesas (coluna lombar,
quadril com prótese, mão e joelho de perfil), o aparelho de raio X com a ampola de vidro no braço articulado de latão
sobre a mesa de exame com o bucky (a gaveta da chapa puxada), o gerador com as garrafas de Leyden e a centelha.
Sem pessoas. Os 45% da esquerda ficam calmos e escuros (o vídeo escreve ali); os focos vão do centro para a direita.

Gera public/pixel/videos/imagem-{manha,tarde,noite}.webp (1920 x 1080) e imagem-{hora}-960.webp (960 x 540).
Uso: python3 scripts/cenarios/video_imagem.py [manha] [tarde] [noite]
"""
from __future__ import annotations

import math
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

PASTA = Path(__file__).resolve().parents[2] / "public" / "pixel" / "videos"
W, H, ESC = 640, 360, 3
PERIODOS = ("manha", "tarde", "noite")
PERIODO = "noite"

# Pontos de referência (pixels da arte).
TETO_Y = 28                       # fim da abóbada / viga
CHUMBO_Y = 152                    # começo da barra de chumbo
CHAO_Y = 214                      # parede encontra o piso
VP = (330.0, -140.0)              # ponto de fuga do piso
OCULO = (214, 60, 15)             # janela redonda (centro e raio)
ARCO_CE = (30, 138, 72)           # câmara escura: x0, x1 do vão e topo do arco
LUZ_RUBI = (84, 98)               # lanterna de segurança
ANEL = (350.0, 134.0)             # centro da face da frente do anel
ANEL_R = (78.0, 84.0)             # raios externos
ANEL_RI = 0.57                    # raio interno (fração)
ANEL_OFF = (16.0, -2.0)           # deslocamento da face de trás (o anel está um pouco virado)
NEGA_X = (470, 512, 554, 596)     # negatoscópios (x da moldura)
NEGA_Y = (42, 116)
AMPOLA = (510.0, 182.0)
LAMPIAO = (452, 50)
GERADOR_X = 604
CENTELHA = (619, 147)

X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
_B4 = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]], np.float32) / 16 + 1 / 32
BAYER = np.tile(_B4, (H // 4 + 1, W // 4 + 1))[:H, :W]


@lru_cache(maxsize=None)
def _hexa(c: str) -> tuple:
    c = c.lstrip("#")
    return tuple(int(c[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexa(c) -> np.ndarray:
    if isinstance(c, str):
        return np.array(_hexa(c), dtype=np.float32)
    return np.asarray(c, dtype=np.float32)


def rampa(cores) -> np.ndarray:
    return np.stack([hexa(c) for c in cores])


# ─────────────────────────────── Materiais (albedo; a luz vem na montagem) ───────────────────────────────
PEDRA = rampa(["#0e0d12", "#17151b", "#211e24", "#2c272d", "#383136", "#463d40", "#564a4a"])
CANTARIA = rampa(["#1a1816", "#26231f", "#332f29", "#423c34", "#524a3f", "#635a4c", "#776c5a"])
REBOCO = rampa(["#25221e", "#332f29", "#423d34", "#524b3f", "#635a4b", "#766b58", "#8a7e66"])
CHUMBO = rampa(["#131416", "#1d1f22", "#292b2f", "#35383c", "#43464a", "#55585c", "#6c6f72"])
MADEIRA = rampa(["#140b06", "#22130a", "#331d10", "#472a17", "#5c381f", "#744829", "#8e5c35"])
NOGUEIRA = rampa(["#120a06", "#1e120a", "#2c1a0e", "#3c2414", "#4e301a", "#623e22", "#7a4e2c"])
CARVALHO = rampa(["#1e140c", "#2e2014", "#42301e", "#584028", "#705234", "#8a6842", "#a68252"])
TABUA = rampa(["#160e08", "#22160c", "#2e1f12", "#3c2918", "#4c3520", "#5e4229", "#725234"])
LATAO = rampa(["#2a1a06", "#4e320e", "#775018", "#a07226", "#c8983c", "#e6c066", "#fff0b8"])
COBRE = rampa(["#260c06", "#47190b", "#6e2c13", "#98441e", "#c0622e", "#e08c52", "#ffc08c"])
FERRO = rampa(["#09090c", "#131318", "#1d1d24", "#292932", "#383842", "#4a4a56", "#60606c"])
INOX = rampa(["#14161c", "#262a32", "#3e444e", "#5c646f", "#848d99", "#b2bac4", "#e8eef4"])
COURO = rampa(["#1a0806", "#2e0e0a", "#46160e", "#5e2014", "#782c1c", "#923c26", "#aa5034"])
LINHO = rampa(["#3a3a30", "#56564a", "#727062", "#8e8a7a", "#aaa694", "#c6c0ac"])
AVENTAL = rampa(["#0c1416", "#142024", "#1e2e32", "#2a3e42", "#385054", "#4a6466"])
VELUDO = rampa(["#0e0608", "#1a0a0e", "#280f16", "#38161e", "#4a1e28", "#5e2832"])
VIDRO = rampa(["#0c1a1c", "#183032", "#26484a", "#386466", "#568486", "#86b0b0"])
AMBAR = rampa(["#1e0e04", "#3a1c06", "#5a2e0a", "#7c4410", "#9e5e1a", "#c07e2e"])
LONA = rampa(["#2a241a", "#3c3424", "#504630", "#655a3e", "#7a6e4e", "#908462"])
CORDA = rampa(["#3a3226", "#5e5440", "#8a7c5e", "#b0a07a"])
CABO = rampa(["#08080a", "#121216", "#1e1e24", "#2c2c34", "#3c3c46"])


class Camada:
    """Uma camada de pixel art RGBA (float 0..1) com pincéis vetorizados (máscaras) e pontuais."""

    def __init__(self) -> None:
        self.c = np.zeros((H, W, 4), dtype=np.float32)

    def _mix(self, a: np.ndarray, rgb: np.ndarray) -> None:
        a = np.clip(a.astype(np.float32), 0, 1)
        sel = a > 0
        if not sel.any():
            return
        base = self.c
        aa = a[sel][:, None]
        ba = base[sel][:, 3:4]
        na = aa + ba * (1 - aa)
        cor = rgb[sel] if rgb.ndim == 3 else np.broadcast_to(rgb, (int(sel.sum()), 3))
        base[sel, :3] = (cor * aa + base[sel][:, :3] * ba * (1 - aa)) / np.maximum(na, 1e-6)
        base[sel, 3] = na[:, 0]

    def m(self, mask, cor, a: float = 1.0) -> None:
        """Pinta a máscara (bool ou alfa 0..1) com uma cor."""
        self._mix(np.asarray(mask, np.float32) * a, hexa(cor))

    def r(self, mask, v, cores: np.ndarray, a: float = 1.0, pont: float = 1.0) -> None:
        """Pinta a máscara com a rampa `cores` no tom v (0..1), quantizado com pontilhado ordenado."""
        n = len(cores)
        v = np.broadcast_to(np.asarray(v, np.float32), (H, W))
        idx = np.clip(np.floor(v * n + (BAYER - 0.5) * pont), 0, n - 1).astype(np.int64)
        self._mix(np.asarray(mask, np.float32) * a, cores[idx])

    def escurecer(self, mask, k: float, cor="#000000") -> None:
        sel = np.asarray(mask, np.float32) * k
        self.c[:, :, :3] = self.c[:, :, :3] * (1 - sel[:, :, None]) + hexa(cor) * sel[:, :, None]

    def p(self, x, y, cor, a: float = 1.0) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H and a > 0:
            rgb = hexa(cor)
            base = self.c[y, x]
            na = a + base[3] * (1 - a)
            if na > 0:
                base[:3] = (rgb * a + base[:3] * base[3] * (1 - a)) / na
            base[3] = na

    def contornar(self, cor: str, a: float = 1.0, limiar: float = 0.5) -> None:
        alfa = self.c[:, :, 3] > limiar
        viz = np.zeros_like(alfa)
        viz[1:] |= alfa[:-1]
        viz[:-1] |= alfa[1:]
        viz[:, 1:] |= alfa[:, :-1]
        viz[:, :-1] |= alfa[:, 1:]
        borda = viz & ~alfa
        self.c[borda, :3] = hexa(cor)
        self.c[borda, 3] = a


# ─────────────────────────────── Máscaras e ruído ───────────────────────────────
def rect(x0, y0, x1, y1) -> np.ndarray:
    return (X >= x0) & (X < x1) & (Y >= y0) & (Y < y1)


def elip(cx, cy, rx, ry) -> np.ndarray:
    return ((X + 0.5 - cx) / max(rx, 0.3)) ** 2 + ((Y + 0.5 - cy) / max(ry, 0.3)) ** 2 <= 1.0


def poly(pts) -> np.ndarray:
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).polygon([(float(a), float(b)) for a, b in pts], fill=255)
    return np.asarray(im) > 127


def traco(pts, largura: int = 1) -> np.ndarray:
    im = Image.new("L", (W, H), 0)
    ImageDraw.Draw(im).line([(float(a), float(b)) for a, b in pts], fill=255, width=largura)
    return np.asarray(im) > 127


def ruido(seed: int, ex: float, ey: float | None = None) -> np.ndarray:
    """Ruído suave 0..1; ex e ey são as escalas (ey diferente estica, como veio de madeira)."""
    ey = ex if ey is None else ey
    g = np.random.default_rng(seed)
    pw, ph = int(W / ex) + 3, int(H / ey) + 3
    pequeno = g.random((ph, pw)).astype(np.float32)
    img = Image.fromarray((pequeno * 255).astype(np.uint8)).resize((int(pw * ex), int(ph * ey)), Image.BICUBIC)
    return np.asarray(img, dtype=np.float32)[:H, :W] / 255


def fbm(seed: int, ex: float, oit: int = 3) -> np.ndarray:
    acc, amp, tot = np.zeros((H, W), np.float32), 1.0, 0.0
    for k in range(oit):
        acc += ruido(seed + k * 101, max(1.0, ex / 2 ** k)) * amp
        tot += amp
        amp *= 0.5
    return acc / tot


def hash2(a, b, s: int = 0):
    a = np.asarray(a, np.int64)
    b = np.asarray(b, np.int64)
    h = (a * 73856093) ^ (b * 19349663) ^ (s * 83492791)
    return ((h & 0xFFFF) / 65535.0).astype(np.float32)


def tubo(c: Camada, pts, r0: float, cores: np.ndarray, r1: float | None = None, luz=(-0.55, -0.83), pont=0.8,
         a: float = 1.0, base: float = 0.0, mascara=None) -> np.ndarray:
    """Tubo (cápsula encadeada) com sombreamento cilíndrico: o lado virado para a luz claro, a borda escura.
    Devolve a máscara pintada."""
    r1 = r0 if r1 is None else r1
    pts = [tuple(map(float, q)) for q in pts]
    comp = [math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1)]
    tot = sum(comp) or 1.0
    xs = [q[0] for q in pts]
    ys = [q[1] for q in pts]
    rm = max(r0, r1) + 1
    x0, x1 = int(max(0, min(xs) - rm)), int(min(W, max(xs) + rm + 1))
    y0, y1 = int(max(0, min(ys) - rm)), int(min(H, max(ys) + rm + 1))
    if x1 <= x0 or y1 <= y0:
        return np.zeros((H, W), bool)
    px, py = X[y0:y1, x0:x1] + 0.5, Y[y0:y1, x0:x1] + 0.5
    melhor = np.full(px.shape, 1e9, np.float32)
    v = np.zeros(px.shape, np.float32)
    acum = 0.0
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        vx, vy = bx - ax, by - ay
        L2 = vx * vx + vy * vy or 1e-6
        t = np.clip(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1)
        qx, qy = ax + vx * t, ay + vy * t
        d = np.hypot(px - qx, py - qy)
        s = (acum + t * comp[i]) / tot
        r = r0 + (r1 - r0) * s
        dentro = (d <= r + 0.15) & (d < melhor)
        nx = np.where(d > 1e-3, (px - qx) / np.maximum(d, 1e-3), 0)
        ny = np.where(d > 1e-3, (py - qy) / np.maximum(d, 1e-3), 0)
        k = (nx * luz[0] + ny * luz[1]) * np.minimum(1, d / np.maximum(r, 0.4))
        vv = 0.5 + 0.42 * k - 0.18 * (d / np.maximum(r, 0.4)) ** 4 + base
        v = np.where(dentro, vv, v)
        melhor = np.where(dentro, d, melhor)
        acum += comp[i]
    m = np.zeros((H, W), bool)
    m[y0:y1, x0:x1] = melhor < 1e8
    if mascara is not None:
        m &= mascara
    vf = np.zeros((H, W), np.float32)
    vf[y0:y1, x0:x1] = v
    c.r(m, np.clip(vf, 0, 0.999), cores, a=a, pont=pont)
    return m


def rebite(c: Camada, x, y, cores=LATAO) -> None:
    c.p(x, y, cores[-2])
    c.p(x + 1, y + 1, cores[1])
    c.p(x + 1, y, cores[3])


def projetar_piso(x_mundo: float, y_tela: float) -> float:
    """x na tela de um ponto do piso que, no rodapé da imagem, estaria em x_mundo (fuga em VP)."""
    vx, vy = VP
    return vx + (x_mundo - vx) * (y_tela - vy) / (H - vy)


def fuga(x, y, y_novo) -> float:
    """Desliza o ponto (x, y) até a altura y_novo na reta que vai ao ponto de fuga."""
    vx, vy = VP
    return vx + (x - vx) * (y_novo - vy) / (y - vy)


# ─────────────────────────────── Radiografias (densidade 0..1; osso claro) ───────────────────────────────
def _seg(px, py, ax, ay, bx, by):
    vx, vy = bx - ax, by - ay
    L2 = vx * vx + vy * vy or 1e-6
    t = np.clip(((px - ax) * vx + (py - ay) * vy) / L2, 0, 1)
    return np.hypot(px - (ax + vx * t), py - (ay + vy * t))


def _osso(d, r, grao, cort: float = 0.9, med: float = 0.52, esp: float = 0.9):
    """Valor de um osso a partir da distância ao eixo: cortical clara na borda, medular com trabéculas."""
    dentro = d <= r
    val = np.where(r - d < esp, cort, med + 0.12 * (grao - 0.5))
    return np.where(dentro, val, 0.0)


def _elv(px, py, cx, cy, rx, ry):
    """Distância normalizada à elipse (1 na borda)."""
    return np.hypot((px - cx) / rx, (py - cy) / ry)


def _marcador(px, py, x0, y0, d):
    """Letra D de chumbo (marcador de lado), em coordenadas do desenho."""
    linhas = ["110", "101", "101", "101", "110"]
    for j, ln in enumerate(linhas):
        for i, ch in enumerate(ln):
            if ch == "1":
                d = np.where((px >= x0 + i * 1.1) & (px < x0 + i * 1.1 + 1.1) & (py >= y0 + j * 1.1) & (py < y0 + j * 1.1 + 1.1), 1.0, d)
    return d


def rx_coluna(px, py, gr):
    """Coluna lombar de frente: cinco corpos com platôs, pedículos ("olhos"), processos transversos e espinhosos,
    as costelas 12, o sacro e as cristas ilíacas."""
    d = 0.07 + 0.06 * np.exp(-((px - 16) / 10) ** 2)
    d += 0.04 * (np.abs(px - 16) < 5 + py * 0.14)                              # psoas
    for k in range(5):
        yc = 6.2 + k * 9.1
        hw, hh = 5.4 + 0.3 * k, 3.1 + 0.1 * k
        dx, dy = np.abs(px - 16), np.abs(py - yc)
        corpo = (dx <= hw) & (dy <= hh) & ~((dx > hw - 1) & (dy > hh - 1))
        borda = corpo & ((hw - dx < 0.9) | (hh - dy < 0.8))
        d = np.where(corpo, np.where(borda, 0.88, 0.5 + 0.1 * (gr - 0.5)), d)
        for s in (-1, 1):
            e = _elv(px, py, 16 + s * (hw - 2.1), yc - 0.7, 1.7, 2.3)
            d = np.where(e <= 1, np.where(e > 0.5, 1.0, 0.7), d)
            tr = (np.abs(py - (yc - 0.6)) < 0.85 - 0.1 * np.abs(dx - hw) / 3) & (dx > hw - 0.5) & (dx < hw + 3.2 + 1.6 * (k == 2) - 1.2 * (k == 4))
            d = np.where(tr & (s * (px - 16) > 0), np.maximum(d, 0.62), d)
        esp_ = _elv(px, py, 16, yc + 1.6, 1.4, 2.5)
        d = np.where(esp_ <= 1, np.maximum(d, 0.84), d)
    for s in (-1, 1):                                                         # costelas 12
        c = _seg(px, py, 16 + s * 8.5, 1.0, 16 + s * 15.5, 6.0)
        d = np.where(c < 0.65, np.maximum(d, 0.42), d)
    sac = (py > 50.5) & (np.abs(px - 16) < 9 - (py - 50.5) * 1.6)
    d = np.where(sac, np.maximum(d, 0.56 + 0.1 * (gr - 0.5)), d)
    for s in (-1, 1):
        cr = np.abs(np.hypot(px - (16 + s * 15), py - 63) - 12.5)
        d = np.where((cr < 0.8) & (py > 49), 0.86, d)
        d = np.where((np.hypot(px - (16 + s * 15), py - 63) < 12) & (py > 50), np.maximum(d, 0.46), d)
    return _marcador(px, py, 2.0, 1.6, d)


def _pol(px, pts) -> np.ndarray:
    """Polígono (em coordenadas do desenho 32 x 54) rasterizado na grade da radiografia."""
    hh, ww = px.shape
    im = Image.new("L", (ww, hh), 0)
    ImageDraw.Draw(im).polygon([(x / 32 * ww, y / 54 * hh) for x, y in pts], fill=255)
    return np.asarray(im) > 127


def rx_quadril(px, py, gr):
    """Quadril de frente com prótese total cimentada: o ilíaco descendo até o acetábulo, a taça e a cabeça de metal,
    o colo e a haste dentro do canal com o manto de cimento, os trocânteres, a cortical do fêmur, o ísquio e o púbis
    em volta do forame obturado."""
    d = 0.08 + 0.07 * (px > 1.5)
    il = _pol(px, [(2, 0), (31, 0), (31, 6), (26, 14), (21.5, 20.5), (9, 21), (5, 16), (2.5, 8)])
    borda = np.clip(((px - 4) ** 2 / 60 + (py - 8) ** 2 / 200), 0, 1)
    d = np.where(il, 0.34 + 0.18 * borda + 0.06 * (gr - 0.5), d)
    d = np.where(il & (np.abs(_seg(px, py, 6.5, 0, 9.5, 19)) < 0.55), 0.7, d)          # linha iliopectínea
    isq = _pol(px, [(0, 25), (9.5, 25.5), (11, 31), (10, 38), (7.5, 42), (2, 42), (0, 40)])
    d = np.where(isq, 0.56 + 0.08 * (gr - 0.5), d)
    ob = _elv(px, py, 4.8, 33.5, 3.0, 4.2)
    d = np.where((ob <= 1) & isq, 0.12, np.where((ob <= 1.3) & isq, 0.74, d))
    hx, hy = 14.5, 24.5
    # fêmur: trocânter maior, menor e a diáfise com a cortical
    tm = _elv(px, py, 24.0, 30.0, 3.6, 4.8)
    d = np.where(tm <= 1, np.where(tm > 0.82, 0.86, 0.56 + 0.08 * (gr - 0.5)), d)
    colo = _seg(px, py, hx + 1, hy + 1, 21.5, 31.5)
    d = np.where(colo < 3.2, np.maximum(d, 0.55), d)
    d = np.where(_elv(px, py, 15.4, 37.0, 1.6, 2.0) <= 1, np.maximum(d, 0.7), d)
    dia = _seg(px, py, 21.0, 32, 18.6, 58)
    d = np.where(dia < 5.2, np.where(dia > 3.6, 0.94, 0.46 + 0.06 * (gr - 0.5)), d)
    # prótese: manto de cimento, haste, colo, cabeça e a taça com o cimento no acetábulo
    cim = _seg(px, py, 20.6, 31.5, 18.4, 50)
    d = np.where(cim < 2.6 - 0.04 * (py - 31), 0.8, d)
    d = np.where(cim < 1.6 - 0.035 * (py - 31), 1.0, d)
    d = np.where(_seg(px, py, hx, hy, 20.6, 31.6) < 1.3, 1.0, d)
    dc = np.hypot(px - hx, py - hy)
    ang = np.arctan2(py - hy, px - hx)
    taca = (dc < 6.2) & (dc > 4.6) & (np.sin(ang + 0.65) < 0.15)
    d = np.where((dc < 7.2) & (dc >= 6.2) & (np.sin(ang + 0.65) < 0.1) & il, 0.78, d)
    d = np.where(taca, 1.0, d)
    d = np.where((dc < 4.6) & (dc > 4.0) & (np.sin(ang + 0.65) < 0.15), 0.3, d)          # o polietileno
    d = np.where(dc < 4.0, 1.0, d)
    return _marcador(px, py, 25.5, 44.0, d)


def rx_mao(px, py, gr):
    """Mão de frente (PA): rádio e ulna, os oito ossos do carpo, os metacarpos e as falanges, polegar aberto."""
    d = 0.06 + 0.0 * px
    partes = np.zeros_like(px)
    ossos = np.zeros_like(px)
    rad = np.minimum(_seg(px, py, 12.2, 58, 12.6, 44.5), 99)
    ossos = np.maximum(ossos, _osso(rad, 3.3 + 1.2 * np.clip((47 - py) / 3, 0, 1), gr))
    ul = _seg(px, py, 20.6, 58, 20.0, 44.8)
    ossos = np.maximum(ossos, _osso(ul, 2.0, gr))
    partes = np.maximum(partes, (_seg(px, py, 16.3, 58, 16.3, 40) < 8.8).astype(np.float32))
    for (cx, cy, rx, ry) in ((11.4, 40.0, 2.5, 1.7), (15.3, 40.4, 1.9, 1.6), (18.6, 39.8, 1.7, 1.6), (9.9, 36.6, 1.9, 1.6),
                             (12.6, 36.2, 1.5, 1.5), (15.2, 36.3, 1.8, 2.2), (18.3, 36.4, 1.8, 2.0)):
        e = _elv(px, py, cx, cy, rx, ry)
        ossos = np.where(e <= 1, np.maximum(ossos, np.where(e > 0.62, 0.86, 0.6 + 0.08 * (gr - 0.5))), ossos)
    ossos = np.where(_elv(px, py, 19.6, 38.6, 1.0, 1.0) <= 1, np.minimum(ossos + 0.15, 0.95), ossos)  # pisiforme
    dedos = (((12.6, 33.6), (10.8, 21.6), (8.8, 5.4, 3.9)), ((15.2, 33.6), (14.6, 20.6), (9.8, 6.2, 4.3)),
             ((17.8, 33.8), (18.6, 21.4), (9.2, 5.8, 4.1)), ((20.2, 34.2), (22.4, 24.2), (7.4, 4.6, 3.5)))
    for (b, hd, comps) in dedos:
        ux, uy = hd[0] - b[0], hd[1] - b[1]
        n = math.hypot(ux, uy)
        ux, uy = ux / n, uy / n
        mc = _seg(px, py, *b, *hd)
        ossos = np.maximum(ossos, _osso(mc, 1.25 + 0.5 * np.exp(-((py - hd[1]) / 1.4) ** 2), gr))
        partes = np.maximum(partes, (mc < 3.4).astype(np.float32))
        x, y = hd[0] + ux * 1.1, hd[1] + uy * 1.1
        for k, L in enumerate(comps):
            r = (1.05, 0.9, 0.78)[k]
            fx, fy = x + ux * L, y + uy * L
            fa = _seg(px, py, x, y, fx, fy)
            ossos = np.maximum(ossos, _osso(fa, r + 0.35 * np.exp(-(((px - x) * ux + (py - y) * uy) / 1.0) ** 2), gr, esp=0.7))
            partes = np.maximum(partes, (fa < r + 1.6).astype(np.float32))
            x, y = fx + ux * 0.8, fy + uy * 0.8
    pol = ((9.8, 35.6), (6.0, 29.4), (5.4, 28.4), (3.2, 22.8), (3.0, 21.9), (2.2, 18.2))
    for i in range(0, 6, 2):
        s_ = _seg(px, py, *pol[i], *pol[i + 1])
        ossos = np.maximum(ossos, _osso(s_, (1.35, 1.1, 0.9)[i // 2], gr, esp=0.7))
        partes = np.maximum(partes, (s_ < 2.9).astype(np.float32))
    ossos = np.where(_elv(px, py, 6.8, 29.0, 0.7, 0.7) <= 1, 0.9, ossos)     # sesamoide
    d = d + 0.12 * partes
    d = np.maximum(d, ossos)
    return _marcador(px, py, 25.5, 1.6, d)


def rx_joelho(px, py, gr):
    """Joelho de frente: a diáfise e a metáfise do fêmur abrindo nos côndilos com o entalhe intercondilar, a patela
    por cima (sombra), o espaço articular, o platô tibial com as espinhas, a fíbula do lado de fora."""
    d = 0.06 + 0.1 * (np.abs(px - 16) < 12.5 - 0.02 * np.abs(py - 30))
    t = np.clip((py - 12) / 15, 0, 1)
    hw = 4.0 + 5.8 * t * t * (3 - 2 * t)
    fundo = 30.4 - 1.8 * np.exp(-((px - 16) / 1.5) ** 2) - 2.4 * (np.abs(px - 16) / np.maximum(hw, 1)) ** 6
    fem = (np.abs(px - 16) <= hw) & (py <= fundo)
    bd = np.minimum(hw - np.abs(px - 16), fundo - py)
    canal = (t < 0.3) & (np.abs(px - 16) < hw - 1.3)
    d = np.where(fem, np.where(bd < 0.9, 0.93, np.where(canal, 0.42, 0.55 + 0.1 * (gr - 0.5))), d)
    pat = _elv(px, py, 16.3, 24.5, 3.6, 4.4)
    d = np.where(pat <= 1, d + np.where(pat > 0.8, 0.16, 0.1), d)
    ht = np.where(py < 44, 9.4 - (py - 33) * 0.46, 4.4)
    ht = np.maximum(ht, 4.4)
    topo = 32.8 + 0.5 * (np.abs(px - 16.4) / 9) ** 2 - 1.3 * np.exp(-((px - 15.6) / 0.7) ** 2) - 1.3 * np.exp(-((px - 17.4) / 0.7) ** 2)
    tib = (np.abs(px - 16.4) <= ht) & (py >= topo)
    bt = np.minimum(ht - np.abs(px - 16.4), py - topo)
    canal_t = (py > 44) & (np.abs(px - 16.4) < ht - 1.2)
    d = np.where(tib, np.where(bt < 0.9, 0.93, np.where(canal_t, 0.44, 0.54 + 0.1 * (gr - 0.5))), d)
    fh = _elv(px, py, 25.4, 37.2, 2.0, 2.3)
    d = np.where(fh <= 1, np.minimum(np.maximum(d, 0.62) + 0.14 * tib, 0.96), d)
    fs = _seg(px, py, 25.4, 38.5, 24.4, 58)
    d = np.where(fs < 1.15, np.minimum(np.maximum(d, 0.66) + 0.1 * tib, 0.95), d)
    return _marcador(px, py, 2.0, 1.6, d)


def filme(fn, w: int, h: int, seed: int, ss: int = 3) -> np.ndarray:
    """Renderiza a radiografia `fn` (desenhada num espaço de 32 x 54) em w x h pixels, com superamostragem."""
    vv, uu = np.mgrid[0:h * ss, 0:w * ss].astype(np.float32)
    px = (uu + 0.5) / (w * ss) * 32
    py = (vv + 0.5) / (h * ss) * 54
    g = np.random.default_rng(seed)
    gr = np.asarray(Image.fromarray((g.random((h, w)) * 255).astype(np.uint8)).resize((w * ss, h * ss), Image.BICUBIC),
                    np.float32) / 255
    d = fn(px, py, gr)
    d = d.reshape(h, ss, w, ss).mean((1, 3))
    return np.clip(d, 0, 1)


# ─────────────────────────────── Teto e parede ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(11, 40), ruido(12, 3)
    # Abóbada de pedra (y < 28).
    fy = np.floor(Y / 6)
    off = (fy % 2) * 7 + hash2(fy, 3, 1) * 4
    bx = np.floor((X + off) / 15)
    junta = ((Y % 6) < 1) | (((X + off) % 15) < 1)
    tom = 0.32 + 0.18 * hash2(bx, fy, 2) + 0.12 * n_f - 0.22 * junta - 0.18 * (1 - Y / TETO_Y)
    c.r(Y < TETO_Y + 2, np.clip(tom, 0, 0.99), PEDRA)
    # Viga com cintas de ferro.
    veio = ruido(13, 18, 1)
    viga = rect(0, 7, W, 22)
    tv = 0.48 + 0.25 * (veio - 0.5) + 0.2 * (Y < 9) - 0.25 * (Y > 19) + 0.05 * n_f
    c.r(viga, np.clip(tv, 0, 0.99), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.4), "#0c0604", 0.55)
    c.m(rect(0, 22, W, 23), "#050304", 0.8)
    for xc in range(40, W, 80):
        cinta = rect(xc, 7, xc + 5, 22)
        c.r(cinta, np.clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.1 * (Y < 9), 0, 0.99), FERRO)
        for yy in (10, 18):
            rebite(c, xc + 2, yy, FERRO)
    c.r(rect(0, 23, W, 29), np.clip(0.55 - 0.08 * (Y - 23) + 0.06 * n_f, 0, 0.99), PEDRA)
    c.m(rect(0, 28, W, 29), "#000000", 0.6)
    # Cantaria (y 29..148): blocos grandes desencontrados, cada um com tom, bisel claro em cima e sombra embaixo.
    can = rect(0, 29, W, CHUMBO_Y - 4)
    fy = np.floor((Y - 29) / 10)
    off = (fy % 2) * 11 + hash2(fy, 7, 3) * 6
    bx = np.floor((X + off) / 22)
    ux, uy = (X + off) % 22, (Y - 29) % 10
    hb = hash2(bx, fy, 4)
    tc = 0.42 + 0.2 * (hb - 0.5) + 0.1 * (n_f - 0.5) + 0.06 * (n_l - 0.5)
    tc += 0.12 * (uy < 1.5) - 0.14 * (uy > 8.5) + 0.06 * (ux < 1.5) - 0.08 * (ux > 20.5)
    tc -= 0.1 * np.clip((44 - Y) / 14, 0, 1)
    c.r(can, np.clip(tc, 0, 0.99), CANTARIA)
    c.m(can & ((uy < 0.8) | (ux < 0.8)), "#120f0c", 0.85)                    # argamassa
    c.m(can & (uy >= 0.8) & (uy < 1.6) & (ux > 1), "#8a7c66", 0.25)          # bisel
    lasca = can & (hash2(bx, fy, 5) > 0.8) & (ux + uy < 4) & (ux > 0.8) & (uy > 0.8)
    c.m(lasca, "#0e0c0a", 0.6)
    # Manchas de umidade escorrendo e restos de reboco.
    esc = ruido(14, 5, 40)
    c.m(can & (esc > 0.72) & (Y > 60) & (fbm(15, 50) > 0.55), "#0a0806", 0.35)
    reb = can & (fbm(16, 10) > 0.72) & (ruido(18, 30) > 0.45)
    c.r(reb, np.clip(0.36 + 0.12 * (n_f - 0.5) + 0.1 * (n_l - 0.5), 0, 0.99), REBOCO)
    borda = reb & ~(np.roll(reb, 1, 0) & np.roll(reb, -1, 0) & np.roll(reb, 1, 1) & np.roll(reb, -1, 1))
    c.m(borda, "#6a604e", 0.45)
    c.m(np.roll(borda, 1, 0) & ~reb & can, "#080604", 0.5)
    g = np.random.default_rng(17)
    for _ in range(7):
        x, y = g.uniform(10, W - 10), g.uniform(34, 70)
        pts = [(x, y)]
        for _k in range(int(g.integers(5, 10))):
            x += g.uniform(-3, 3)
            y += g.uniform(2, 5)
            pts.append((x, y))
        c.m(traco(pts) & can, "#0c0a08", 0.7)
    # Moldura de madeira (rodameio) e a barra de chumbo rebitada (y 152..206).
    c.r(rect(0, CHUMBO_Y - 4, W, CHUMBO_Y), np.clip(0.55 + 0.3 * (Y == CHUMBO_Y - 4) - 0.25 * (Y == CHUMBO_Y - 1) + 0.12 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    c.m(rect(0, CHUMBO_Y, W, CHUMBO_Y + 1), "#000000", 0.6)
    ch = rect(0, CHUMBO_Y, W, CHAO_Y - 8)
    px_ = X % 26
    folha = np.floor(X / 26)
    hf = hash2(folha, 1, 41)
    amassa = ruido(42, 4)
    tch = 0.44 + 0.1 * (hf - 0.5) + 0.08 * (amassa - 0.5) + 0.05 * (n_l - 0.5) - 0.14 * ((Y - CHUMBO_Y) / 54) + 0.06 * np.sin(px_ * 0.24)
    c.r(ch, np.clip(tch, 0, 0.99), CHUMBO)
    c.r(ch & (px_ < 2), np.where(px_ < 1, 0.75, 0.15), CHUMBO)               # junta dobrada em pé
    for yr in (CHUMBO_Y + 3, CHAO_Y - 12):
        rr = ch & (np.abs(Y - yr) < 0.6) & ((X % 6) == 3)
        c.m(rr, "#8a929a")
        c.m(np.roll(rr, 1, 0) & ch, "#0c0e10", 0.7)
    oxi = ch & (fbm(43, 6) > 0.72) & (ruido(44, 1.4) > 0.55)                 # flor branca do óxido
    c.m(oxi, "#a0a49c", 0.16)
    c.m(ch & (amassa > 0.86) & (n_f > 0.55), "#0a0c0e", 0.25)                # mossas
    c.r(rect(0, CHAO_Y - 8, W, CHAO_Y), np.clip(0.35 + 0.3 * (Y == CHAO_Y - 8) - 0.04 * (Y - CHAO_Y + 8) + 0.1 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030202", 0.8)
    # Conduítes de cobre correndo na parede, do anel até o gerador, com braçadeiras.
    for yy, rr in ((138, 1.6), (143, 1.2)):
        tubo(c, [(430, yy), (W + 2, yy)], rr, COBRE)
    for xs in range(452, W, 30):
        c.r(rect(xs, 135, xs + 3, 146), np.clip(0.4 + 0.3 * (X == xs), 0, 0.99), FERRO)
    return c


def oculo() -> tuple[Camada, Camada]:
    """Janela redonda alta: aduelas de pedra em leque, vidro em losangos de chumbo com a cruz de ferro e o peitoril."""
    c, e = Camada(), Camada()
    cx, cy, r = OCULO
    d = np.hypot(X + 0.5 - cx, Y + 0.5 - cy)
    ang = np.arctan2(Y + 0.5 - cy, X + 0.5 - cx)
    moldura = (d < r + 6) & (d >= r)
    bloco = np.floor((ang + math.pi) / (math.pi / 7))
    tm = 0.45 + 0.2 * hash2(bloco, 1, 31) - 0.25 * np.sin(ang + 0.6) * 0.6 + 0.08 * ruido(32, 2)
    junta = np.abs(((ang + math.pi) % (math.pi / 7))) < 0.05
    c.r(moldura, np.clip(tm - 0.3 * junta, 0, 0.99), PEDRA)
    c.m((np.abs(d - (r + 6)) < 0.7), "#060508", 0.6)
    c.r((d < r) & (d >= r - 2.5), np.clip(0.3 - 0.15 * np.sin(ang + 0.6), 0, 0.99), PEDRA)  # espessura da parede
    vid = d < r - 2.5
    u, v = (X - cx) + (Y - cy), (X - cx) - (Y - cy)
    chumbo = ((u % 6) < 1) | ((v % 6) < 1)
    cel = hash2(np.floor(u / 6), np.floor(v / 6), 33)
    cruz = (np.abs(X + 0.5 - cx) < 1.1) | (np.abs(Y + 0.5 - cy) < 1.1)
    c.m(vid & chumbo, "#121014")
    c.m(vid & cruz, "#1c1a20")
    ceu = {"manha": ("#6aa4e0", "#dceef8"), "tarde": ("#6a3e78", "#ffb46a"), "noite": ("#081430", "#1c3462")}[PERIODO]
    t = np.clip((Y - (cy - r)) / (2 * r), 0, 1)[:, :, None]
    sky = hexa(ceu[0]) * (1 - t) + hexa(ceu[1]) * t
    if PERIODO == "manha":
        nuv = fbm(34, 6)
        sky = sky * (1 - (nuv > 0.55)[:, :, None] * 0.5) + hexa("#ffffff") * (nuv > 0.55)[:, :, None] * 0.5
    elif PERIODO == "tarde":
        dd = np.hypot(X - (cx + 6), Y - (cy + 8))
        sky = sky + hexa("#ffd070") * np.clip(1 - dd / 12, 0, 1)[:, :, None] ** 2
    else:
        lua = (np.hypot(X - (cx - 5), Y - (cy - 5)) < 3.4) & ~(np.hypot(X - (cx - 3.6), Y - (cy - 6)) < 3.0)
        sky = np.where(lua[:, :, None], hexa("#f4f2e0"), sky)
        g = np.random.default_rng(36)
        for _ in range(9):
            sky[int(g.uniform(cy - r, cy + 4)), int(g.uniform(cx - r, cx + r))] += hexa("#a0b0e0")
    em = vid & ~chumbo & ~cruz
    tint = np.where((cel > 0.8)[:, :, None], hexa("#d8e8b0"), np.where((cel < 0.15)[:, :, None], hexa("#b0c8f0"), 1.0))
    e.c[em, :3] = (sky * (0.62 + 0.3 * cel)[:, :, None] * tint)[em]
    e.c[em, 3] = 1.0
    c.m(em, "#000000")
    c.r(rect(cx - r - 5, cy + r + 4, cx + r + 6, cy + r + 7), np.clip(0.6 - 0.15 * (Y - cy - r - 4), 0, 0.99), PEDRA)
    c.m(rect(cx - r - 4, cy + r + 7, cx + r + 5, cy + r + 8), "#000000", 0.6)
    return c, e


# ─────────────────────────────── Câmara escura ───────────────────────────────
def camara_escura() -> tuple[Camada, Camada]:
    """Câmara escura atrás de um arco de pedra: cortina de veludo, lanterna de vidro rubi, varal com as chapas
    secando (pingando), bancada com as três cubas, frascos âmbar, proveta, pinças e a ampulheta do tempo de revelação;
    em cima do arco, a lâmpada vermelha de "em uso"."""
    c, e = Camada(), Camada()
    x0, x1, yt = ARCO_CE
    cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
    cyA = yt + rr
    nf = ruido(51, 2)

    def vao(folga=0.0):
        arco = (Y < cyA) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) <= rr - folga)
        reto = (Y >= cyA) & (X >= x0 + folga) & (X < x1 - folga) & (Y < CHAO_Y)
        return arco | reto

    dentro = vao(0)
    # Aduelas e ombreiras.
    fora = vao(-8) & ~dentro
    ang = np.arctan2(Y - cyA, X - cx)
    bloco = np.where(Y < cyA, np.floor((ang + math.pi) / (math.pi / 11)), 30 + np.floor((Y - cyA) / 9))
    hb = hash2(bloco, X > cx, 52)
    ta = 0.42 + 0.2 * hb + 0.12 * (X < cx) + 0.06 * (nf - 0.5)
    junta = np.where(Y < cyA, np.abs((ang + math.pi) % (math.pi / 11)) < 0.03, ((Y - cyA) % 9) < 1)
    c.r(fora, np.clip(ta - 0.3 * junta, 0, 0.99), CANTARIA)
    c.m(fora & (np.hypot(X - cx, Y - cyA) > rr + 7.2) & (Y < cyA), "#060508", 0.5)
    # Lá dentro: parede do fundo, piso e a espessura do arco.
    fundo = dentro & ~vao(4)
    c.r(fundo, np.where(X < cx, 0.22, 0.1), CANTARIA)
    inn = vao(4)
    tf = 0.28 + 0.1 * (fbm(53, 12) - 0.5) + 0.06 * (nf - 0.5)
    c.r(inn & (Y < 196), np.clip(tf, 0, 0.99), REBOCO)
    c.r(inn & (Y >= 196), np.clip(0.3 + 0.12 * (((X - 30) % 9) < 1) * -1 + 0.03 * (Y - 196), 0, 0.99), TABUA)
    # Prateleira do fundo com frascos e caixas de filme.
    c.r(rect(40, 142, 132, 145), np.clip(0.5 + 0.3 * (Y == 142), 0, 0.99), CARVALHO)
    c.m(rect(40, 145, 132, 147), "#000000", 0.45)
    g = np.random.default_rng(54)
    x = 42
    while x < 128:
        if g.random() < 0.55:
            h = int(g.integers(6, 11))
            tubo(c, [(x + 2, 141), (x + 2, 142 - h)], 2.2, AMBAR if g.random() < 0.7 else VIDRO, base=0.05)
            tubo(c, [(x + 2, 142 - h), (x + 2, 140 - h)], 0.9, AMBAR)
            c.p(x + 2, 139 - h, "#2a1a10")
            x += 6
        else:
            w = int(g.integers(8, 14))
            h = int(g.integers(4, 8))
            c.r(rect(x, 142 - h, x + w, 142), np.clip(0.45 + 0.25 * (Y == 142 - h) - 0.2 * (X == x + w - 1), 0, 0.99), LONA)
            c.m(rect(x + 2, 142 - h + 2, x + w - 2, 142 - h + 3), "#8a2a1a", 0.7)
            x += w + 1
    # Varal com as chapas secando.
    pts = [(34 + t * 100, 110 + 4 * math.sin(math.pi * t)) for t in np.linspace(0, 1, 30)]
    c.m(traco(pts), "#6a5a44")
    tubo(c, [(33, 108), (33, 113)], 1.2, FERRO)
    tubo(c, [(135, 108), (135, 113)], 1.2, FERRO)
    fns = (rx_mao, rx_joelho, rx_coluna, rx_quadril, rx_mao)
    for k, xf in enumerate((40, 58, 92, 110, 124)):
        t = (xf + 6 - 34) / 100
        yv = 110 + 4 * math.sin(math.pi * t)
        w, h = 12 if k < 4 else 9, 18 if k < 4 else 15
        img = filme(fns[k], w, h, 60 + k, ss=2)
        y0 = int(yv + 2)
        reg = (slice(y0, y0 + h), slice(xf, xf + w))
        base = hexa("#1c2420")[None, None] + (hexa("#7a8a80") - hexa("#1c2420"))[None, None] * img[:, :, None] ** 1.2
        c.c[reg[0], reg[1], :3] = base
        c.c[reg[0], reg[1], 3] = 1.0
        c.m(rect(xf, y0, xf + w, y0 + 1), "#9aa8a0", 0.5)
        c.m(rect(xf + w - 1, y0, xf + w, y0 + h), "#000000", 0.4)
        for px_ in (xf + 2, xf + w - 3):                                     # prendedores
            c.m(rect(px_, y0 - 3, px_ + 2, y0 + 2), "#a08060")
            c.p(px_, y0 - 3, "#d0b890")
        if k in (0, 2, 3):                                                   # gota pingando
            c.p(xf + w // 2, y0 + h + 1, "#a0b8b0", 0.7)
            c.p(xf + w // 2, y0 + h + 4, "#a0b8b0", 0.5)
    # Lanterna de segurança (vidro rubi) presa na parede.
    lx, ly = LUZ_RUBI
    c.r(rect(lx - 6, ly - 9, lx + 7, ly - 6), np.clip(0.55 + 0.3 * (Y == ly - 9), 0, 0.99), FERRO)   # chapéu
    c.r(rect(lx - 5, ly - 6, lx + 6, ly + 6), 0.35, FERRO)
    c.m(rect(lx - 3, ly - 4, lx + 4, ly + 4), "#000000")
    e.m(rect(lx - 3, ly - 4, lx + 4, ly + 4), "#ff3a20")
    e.m(rect(lx - 1, ly - 2, lx + 2, ly + 2), "#ff8a5a")
    e.m(rect(lx - 3, ly - 4, lx - 2, ly + 4), "#ff6a4a", 0.6)
    for (qx, qy) in ((lx - 5, ly - 6), (lx + 5, ly - 6), (lx - 5, ly + 5), (lx + 5, ly + 5)):
        rebite(c, qx, qy, FERRO)
    tubo(c, [(lx, ly + 6), (lx, ly + 10)], 0.8, FERRO)
    c.r(elip(lx, ly - 11, 2, 1.4), 0.6, FERRO)
    # Bancada: tampo, portas com almofadas, puxadores, e o que está em cima.
    c.r(rect(36, 166, 134, 170), np.clip(0.55 + 0.3 * (Y == 166) - 0.2 * (Y == 169), 0, 0.99), CARVALHO)
    fr = rect(38, 170, 132, 198)
    vb = ruido(55, 8, 1)
    c.r(fr, np.clip(0.36 + 0.12 * (vb - 0.5) - 0.18 * (((X - 38) % 31) < 1), 0, 0.99), NOGUEIRA)
    for xp in (41, 72, 103):
        al = rect(xp, 173, xp + 25, 195)
        c.r(al & ~rect(xp + 1, 174, xp + 24, 194), 0.6, NOGUEIRA)
        c.r(rect(xp + 2, 175, xp + 23, 193), np.clip(0.3 + 0.1 * (vb - 0.5), 0, 0.99), NOGUEIRA)
        c.r(elip(xp + 21, 184, 1.2, 1.2), 0.7, LATAO)
    for k, (xt, cor) in enumerate(((44, "#2a1a10"), (70, "#1a1e16"), (96, "#1a1a1e"))):   # cubas
        c.r(rect(xt, 162, xt + 22, 166), np.clip(0.5 + 0.3 * (Y == 162), 0, 0.99), LINHO if k != 1 else INOX)
        c.m(rect(xt + 1, 162, xt + 21, 164), cor)
        c.m(rect(xt + 2, 162, xt + 20, 163), "#5a6a60", 0.35)                 # o líquido reflete
    tubo(c, [(52, 161), (60, 156)], 0.7, INOX)                               # pinça
    tubo(c, [(120, 165), (120, 154)], 2.6, AMBAR)                            # frasco âmbar
    tubo(c, [(120, 154), (120, 151)], 1.2, AMBAR)
    c.r(rect(117, 157, 124, 160), 0.7, LINHO)                                # rótulo
    tubo(c, [(127, 165), (127, 152)], 1.4, VIDRO, base=0.1)                  # proveta
    for yy in range(154, 165, 2):
        c.p(126, yy, "#c0d8d0", 0.6)
    # ampulheta
    c.r(rect(36, 150, 44, 152), 0.6, CARVALHO)
    c.r(rect(36, 164, 44, 166), 0.6, CARVALHO)
    amp = poly([(37, 152), (43, 152), (40.5, 158), (43, 164), (37, 164), (39.5, 158)])
    c.m(amp, "#4a6a66", 0.6)
    c.m(poly([(37.5, 160.5), (42.5, 160.5), (43, 164), (37, 164)]), "#b89a5a")
    tubo(c, [(36.5, 152), (36.5, 164)], 0.5, CARVALHO)
    tubo(c, [(43.5, 152), (43.5, 164)], 0.5, CARVALHO)
    # Cortina de veludo puxada para a esquerda, com a abraçadeira de corda.
    cort = rect(x0 - 2, yt - 2, x0 + 20, CHAO_Y) & (dentro | vao(-2)) & (X < x0 + 20 - 6 * np.clip((Y - 140) / 14, 0, 1) * np.clip((176 - Y) / 14, 0, 1))
    dob = np.sin((X - x0) * 1.3 + 0.6 * np.sin(Y * 0.05))
    c.r(cort, np.clip(0.42 + 0.28 * dob - 0.002 * (Y - yt) + 0.04 * (nf - 0.5), 0, 0.99), VELUDO)
    tubo(c, [(x0 - 2, 150), (x0 + 14, 152), (x0 + 16, 156)], 1.1, CORDA)
    c.r(elip(x0 + 16, 158, 1.6, 2.4), 0.6, CORDA)
    tubo(c, [(x0 - 6, yt - 1), (x1 + 6, yt - 1)], 1.0, FERRO)                # varão
    # Lâmpada de "em uso" acima do arco.
    tubo(c, [(cx, yt - 12), (cx, yt - 16)], 1.2, LATAO)
    c.r(rect(cx - 4, yt - 13, cx + 5, yt - 11), 0.6, LATAO)
    c.m(elip(cx + 0.5, yt - 15, 3, 2.4) & (Y < yt - 13), "#000000")
    e.m(elip(cx + 0.5, yt - 15, 3, 2.4) & (Y < yt - 13), "#ff4a2a")
    e.m(elip(cx - 0.5, yt - 16, 1, 0.8), "#ffb090")
    return c, e


# ─────────────────────────────── Biombo de chumbo ───────────────────────────────
def biombo() -> Camada:
    """Biombo de três folhas: moldura de carvalho com cantoneiras de ferro, chapa de chumbo martelada e rebitada,
    visor de vidro plumbífero na folha do meio, pés de latão; o avental de chumbo jogado por cima e as luvas no gancho."""
    c = Camada()
    nf = ruido(61, 2)
    folhas = [((168, 132), (196, 127), (196, 244), (168, 240), 0.62),
              ((196, 127), (232, 129), (232, 243), (196, 244), 0.45),
              ((232, 129), (258, 134), (258, 238), (232, 243), 0.3)]
    for k, (a, b, cc, d, luz) in enumerate(folhas):
        tudo = poly([a, b, cc, d])
        miolo = poly([(a[0] + 3, a[1] + 4), (b[0] - 3, b[1] + 4), (cc[0] - 3, cc[1] - 5), (d[0] + 3, d[1] - 5)])
        mold = tudo & ~miolo
        vv = ruido(62 + k, 1, 9)
        c.r(mold, np.clip(luz + 0.15 * (vv - 0.5) + 0.12 * (Y < min(a[1], b[1]) + 2), 0, 0.99), CARVALHO)
        dim = ruido(65 + k, 2.2)
        hx = np.floor((X - a[0]) / 5)
        hy = np.floor((Y - 128) / 5)
        brilho_ = np.exp(-((X - (a[0] + b[0]) / 2 + 4) / 9) ** 2)
        tch = luz - 0.08 + 0.07 * (dim - 0.5) + 0.04 * (hash2(hx, hy, 66 + k) - 0.5) - 0.0022 * (Y - 130) + 0.12 * brilho_
        c.r(miolo, np.clip(tch, 0, 0.99), CHUMBO, pont=0.6)
        c.m(miolo & (dim > 0.84), "#7a828a", 0.25)                           # mossas que pegam luz
        c.m(miolo & (dim < 0.14), "#0c0e10", 0.3)
        c.m(miolo & (fbm(67 + k, 5) > 0.74), "#9a9e96", 0.14)                 # óxido
        # costura horizontal rebitada no meio
        ym = (a[1] + d[1]) / 2 + 6
        c.m(miolo & (np.abs(Y - (ym + (X - a[0]) * (b[1] - a[1]) / (b[0] - a[0]))) < 0.6), "#0c0e10", 0.8)
        for xr in range(int(a[0]) + 5, int(b[0]) - 3, 4):
            yr = ym + (xr - a[0]) * (b[1] - a[1]) / (b[0] - a[0])
            rebite(c, xr, yr - 2, CHUMBO)
            rebite(c, xr, a[1] + (xr - a[0]) * (b[1] - a[1]) / (b[0] - a[0]) + 5, CHUMBO)
        for (qx, qy) in (a, b, cc, d):                                       # cantoneiras
            c.r(rect(qx - 2, qy - 2, qx + 2, qy + 2) & tudo, 0.5, FERRO)
        for (px_, py_) in (d, cc):                                           # pés
            c.r(elip(px_ + (2 if px_ == d[0] else -2), py_ + 2, 2.4, 1.6), 0.6, LATAO)
    # Dobradiças entre as folhas.
    for xh in (196, 232):
        for yh in (140, 184, 228):
            c.r(rect(xh - 1, yh, xh + 2, yh + 6), np.clip(0.6 - 0.3 * (X - xh), 0, 0.99), LATAO)
    # Visor de vidro plumbífero na folha do meio.
    vis = rect(204, 146, 224, 160)
    c.r(rect(202, 144, 226, 162) & ~vis, 0.4, FERRO)
    c.r(vis, np.clip(0.3 + 0.25 * ((X - 204) + (160 - Y)) / 34, 0, 0.99), AMBAR)
    c.m(vis & (np.abs((X - 206) - (Y - 146)) < 0.6), "#e8c890", 0.6)
    c.m(vis & (np.abs((X - 212) - (Y - 146)) < 0.5), "#e8c890", 0.3)
    for (qx, qy) in ((203, 145), (224, 145), (203, 160), (224, 160)):
        rebite(c, qx, qy, FERRO)
    # Avental de chumbo pendurado por cima da folha da direita: ombros dobrados sobre a borda, decote, a frente
    # acolchoada caindo com o viés claro, a correia com fivela e a etiqueta costurada.
    av = poly([(237, 131), (240, 127), (244, 128), (246, 132), (249, 132), (251, 129), (255, 131), (256, 136),
               (254, 162), (256, 190), (247, 194), (239, 191), (240, 162), (238, 137)])
    qu = (np.abs(((X - 234) + (Y - 120)) % 6 - 3) < 0.5) | (np.abs(((X - 234) - (Y - 120)) % 6 - 3) < 0.5)
    tv = 0.46 + 0.16 * np.sin((X - 238) * 0.5) - 0.0025 * (Y - 128) + 0.04 * (nf - 0.5)
    c.r(av, np.clip(tv, 0, 0.99), AVENTAL)
    c.m(av & qu & (Y > 137), "#0a1214", 0.5)
    c.r(av & (Y < 136), np.clip(0.72 - 0.05 * (Y - 128), 0, 0.99), AVENTAL)   # ombros dobrados
    c.m(av & (np.abs(Y - 136) < 0.6), "#06100e", 0.8)
    viés = av & ~poly([(238.5, 132), (240.5, 128.5), (243.5, 129.5), (245.5, 133.5), (249.5, 133.5), (251.5, 130.5),
                       (254.5, 132), (253, 162), (254.8, 189), (247, 192.5), (240.5, 189.5), (241.2, 162), (239.4, 137)])
    c.r(viés, 0.82, AVENTAL)
    c.m(elip(247.5, 131, 2.4, 2.2), "#0a1012", 0.85)                       # decote (o vão escuro)
    tubo(c, [(241, 140), (243, 158), (241, 172)], 1.1, COURO)                # correia
    c.r(rect(239, 156, 246, 161) & ~rect(241, 158, 244, 159), 0.65, LATAO)   # fivela
    c.r(rect(244, 178, 252, 183), np.clip(0.5 + 0.2 * (Y == 178), 0, 0.99), LINHO)  # etiqueta costurada
    for xx in range(245, 252, 2):
        c.p(xx, 180, "#3a3a30")
    # Luvas de chumbo penduradas num gancho na folha da esquerda.
    tubo(c, [(176, 150), (176, 146), (179, 145)], 0.8, LATAO)
    for k, (gx, inc) in enumerate(((174, -0.15), (180, 0.15))):
        lv = poly([(gx - 3, 152), (gx + 3, 152), (gx + 4 + inc * 10, 166), (gx + 2 + inc * 16, 175), (gx - 3 + inc * 16, 175), (gx - 4 + inc * 10, 164)])
        c.r(lv, np.clip(0.42 + 0.2 * np.sin((X - gx) * 0.9) - 0.004 * (Y - 152) - 0.12 * k, 0, 0.99), CHUMBO)
        c.r(rect(gx - 3, 152, gx + 4, 155), 0.55, COURO)
        c.r(elip(gx - 4 + inc * 12, 166, 1.6, 3), 0.35, CHUMBO)               # o dedão
    c.contornar("#050506", 0.6)
    return c


# ─────────────────────────────── Negatoscópios ───────────────────────────────
def negatoscopios() -> tuple[Camada, Camada]:
    """Quatro caixas de luz de nogueira com cornija comum, vidro leitoso e as radiografias presas por clipes: coluna
    lombar, quadril com prótese, mão e joelho de perfil; embaixo, a prateleira com as letras de chumbo, a lupa, um
    chassi de filme e as chaves de latão."""
    c, e = Camada(), Camada()
    y0, y1 = NEGA_Y
    veio = ruido(71, 9, 1)
    x_ini, x_fim = NEGA_X[0] - 4, NEGA_X[-1] + 42
    # Cornija comum com dentículos e o friso de latão.
    c.r(rect(x_ini - 2, y0 - 8, x_fim + 2, y0 - 4), np.clip(0.6 + 0.3 * (Y == y0 - 8) - 0.2 * (Y == y0 - 5) + 0.1 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    c.r(rect(x_ini, y0 - 4, x_fim, y0), np.clip(0.4 + 0.1 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    c.m(rect(x_ini, y0 - 3, x_fim, y0 - 1) & ((X % 4) < 2), "#120a06", 0.7)
    c.r(rect(x_ini, y0 - 1, x_fim, y0), 0.7, LATAO)
    fns = (rx_coluna, rx_quadril, rx_mao, rx_joelho)
    for k, xa in enumerate(NEGA_X):
        caixa = rect(xa, y0, xa + 40, y1)
        c.r(caixa, np.clip(0.44 + 0.14 * (veio - 0.5) + 0.25 * (X == xa) - 0.25 * (X == xa + 39) + 0.2 * (Y == y0), 0, 0.99), NOGUEIRA)
        c.r(rect(xa + 2, y0 + 2, xa + 38, y1 - 6) & ~rect(xa + 4, y0 + 4, xa + 36, y1 - 8), np.clip(0.62 - 0.35 * (Y > y1 - 9) - 0.3 * (X > xa + 35) + 0.2 * (Y < y0 + 3), 0, 0.99), LATAO)
        for (qx, qy) in ((xa + 1, y0 + 1), (xa + 37, y0 + 1), (xa + 1, y1 - 3), (xa + 37, y1 - 3)):
            rebite(c, qx, qy, LATAO)
        gx0, gy0, gx1, gy1 = xa + 4, y0 + 4, xa + 36, y1 - 8                # vidro leitoso (32 x 62)
        c.m(rect(gx0, gy0, gx1, gy1), "#000000")
        e.m(rect(gx0, gy0, gx1, gy1), "#eef6ff")
        e.m(rect(gx0, gy0, gx1, gy1) & (((X - gx0) % 8) == 0), "#d4e4f4", 0.35)  # os tubos de luz atrás
        fw, fh = 28, 56
        fx, fy = gx0 + 2, gy0 + 3
        img = filme(fns[k], fw, fh, 80 + k)
        escuro, claro = hexa("#08101c"), hexa("#d8ecff")
        cor = escuro + (claro - escuro) * img[:, :, None] ** 1.15
        g = np.random.default_rng(90 + k)
        cor *= (1 + (g.random((fh, fw)) - 0.5) * 0.06)[:, :, None]
        cor[0, :] = cor[0, :] * 0.5 + hexa("#9ab0c8") * 0.5                 # borda do filme
        e.c[fy:fy + fh, fx:fx + fw, :3] = cor
        e.c[fy:fy + fh, fx:fx + fw, 3] = 1
        mx = fx + fw // 2
        for dx in (-8, 7):                                                  # clipes
            c.r(rect(mx + dx - 1, fy - 2, mx + dx + 2, fy + 2), np.where(Y == fy - 2, 0.9, 0.55), INOX)
            e.c[fy - 2:fy + 2, mx + dx - 1:mx + dx + 2, 3] = 0
        # régua de baixo: chave de latão e a janelinha da lâmpada
        c.r(rect(xa + 4, y1 - 6, xa + 36, y1 - 1), np.clip(0.3 + 0.2 * (Y == y1 - 6), 0, 0.99), NOGUEIRA)
        c.r(elip(xa + 31, y1 - 3.5, 1.8, 1.8), np.clip(0.7 - 0.2 * (X - xa - 31), 0, 0.99), LATAO)
        c.m(traco([(xa + 31, y1 - 3.5), (xa + 32.5, y1 - 5.5)]), "#2a1a06")
        c.m(rect(xa + 7, y1 - 4, xa + 15, y1 - 3), "#000000")
        e.m(rect(xa + 7, y1 - 4, xa + 15, y1 - 3), "#7ad0ff", 0.7)
        c.m(rect(xa, y1, xa + 40, y1 + 2), "#000000", 0.5)
    # Prateleira de baixo e o que está nela.
    c.r(rect(x_ini, y1 + 2, x_fim, y1 + 5), np.clip(0.55 + 0.3 * (Y == y1 + 2) + 0.1 * (veio - 0.5), 0, 0.99), CARVALHO)
    c.m(rect(x_ini + 2, y1 + 5, x_fim - 2, y1 + 7), "#000000", 0.45)
    for xm in (x_ini + 8, x_fim - 10):
        tubo(c, [(xm, y1 + 5), (xm, y1 + 11), (xm + 4, y1 + 5)], 0.8, FERRO)
    for k, xl in enumerate((476, 481, 486)):                                 # letras de chumbo
        c.r(rect(xl, y1 - 3, xl + 4, y1 + 2), np.clip(0.55 + 0.25 * (Y == y1 - 3), 0, 0.99), CHUMBO)
        c.m(rect(xl + 1, y1 - 2, xl + 2, y1 + 1), "#0c0e10")
        if k != 1:
            c.m(rect(xl + 2, y1 - 2, xl + 3, y1 - 1), "#0c0e10")
    tubo(c, [(534, y1 + 1), (542, y1 - 1)], 0.9, CARVALHO)                  # lupa
    c.r(elip(546, y1 - 2, 3.6, 2.4) & ~elip(546, y1 - 2, 2.4, 1.4), 0.65, LATAO)
    c.m(elip(546, y1 - 2, 2.4, 1.4), "#8ab0c0", 0.5)
    c.r(rect(588, y1 - 4, 612, y1 + 2), np.clip(0.4 + 0.3 * (Y == y1 - 4) - 0.2 * (X > 609), 0, 0.99), CHUMBO)  # chassi
    c.r(rect(588, y1 - 4, 612, y1 - 3), 0.8, LATAO)
    c.contornar("#060404", 0.55)
    return c, e


# ─────────────────────────────── O anel de ressonância ───────────────────────────────
def anel() -> tuple[Camada, Camada, Camada]:
    """O "tubo de ressonância": um anel de latão enorme, um pouco virado (vê-se a lateral com os aros e os parafusos),
    a bobina de cobre enrolada por dentro, o canal de runas acesas, a borda rebitada com quatro grampos de ferro, a
    placa do fabricante no alto, os cabos subindo para o teto e o túnel aceso por dentro.
    Devolve (albedo, emissivo, máscara do túnel)."""
    c, e = Camada(), Camada()
    cx, cy = ANEL
    rx, ry = ANEL_R
    ox, oy = ANEL_OFF
    nf = ruido(81, 1.6)
    nm = fbm(82, 8)

    def rho(t: float) -> np.ndarray:
        return np.hypot((X + 0.5 - (cx + ox * t)) / rx, (Y + 0.5 - (cy + oy * t)) / ry)

    r0 = rho(0)
    teff = np.full((H, W), -1.0, np.float32)
    for t in np.linspace(0, 1, 33):
        teff = np.where(rho(t) <= 1, t, teff)
    frente = r0 <= 1
    lado = (teff >= 0) & ~frente
    # Cabos trançados subindo do alto do anel até a viga (atrás do anel).
    for k, dx in enumerate((-10, -4, 22)):
        pts = [(cx + dx, cy - ry + 6), (cx + dx + 2, cy - ry - 8), (cx + dx + 1 + 3 * k, TETO_Y - 4)]
        tubo(c, pts, 1.6 if k < 2 else 2.0, CABO)
        for yy in range(int(TETO_Y), int(cy - ry), 3):
            c.p(cx + dx + 1, yy, "#3a3a44", 0.5)
    # Lateral (cilindro externo), em sombra, com aros e parafusos.
    ccx = cx + ox * teff
    ccy = cy + oy * teff
    ux = (X + 0.5 - ccx) / rx
    uy = (Y + 0.5 - ccy) / ry
    lam = np.clip(-0.5 * ux - 0.7 * uy, 0, 1)
    tl = 0.16 + 0.42 * lam + 0.05 * (nf - 0.5) + 0.1 * (teff < 0.1)
    c.r(lado, np.clip(tl, 0, 0.99), LATAO)
    for tk in (0.32, 0.68):
        aro = lado & (np.abs(rho(tk) - 1) < 0.018)
        c.r(aro, np.clip(tl + 0.25, 0, 0.99), LATAO)
        c.m(lado & (np.abs(rho(tk + 0.04) - 1) < 0.012), "#1a1004", 0.7)
    g = np.random.default_rng(83)
    for a in np.linspace(-1.4, 1.4, 11):
        for tk in (0.32, 0.68):
            bx_, by_ = cx + ox * tk + math.cos(a) * rx * 1.0, cy + oy * tk + math.sin(a) * ry * 1.0
            if lado[int(min(H - 1, max(0, by_))), int(min(W - 1, max(0, bx_)))]:
                rebite(c, bx_ - 1, by_, LATAO)
    c.m(lado & (nm > 0.62) & (nf > 0.55), "#2e6a58", 0.4)                   # azinhavre
    # Face da frente: um toro achatado, iluminado de cima à esquerda.
    ri = ANEL_RI
    ann = frente & (r0 >= ri)
    s = np.clip((r0 - ri) / (1 - ri), 0, 1)
    dxn = (X + 0.5 - cx) / rx
    dyn = (Y + 0.5 - cy) / ry
    uxn, uyn = dxn / np.maximum(r0, 1e-3), dyn / np.maximum(r0, 1e-3)
    nr, nz = -np.cos(math.pi * s), np.sin(math.pi * s)
    L = np.array([-0.45, -0.6, 0.66])
    L = L / np.linalg.norm(L)
    lamb = np.clip(nr * uxn * L[0] + nr * uyn * L[1] + nz * L[2], 0, 1)
    ang = np.arctan2(dyn, dxn)
    tf = 0.1 + 0.8 * lamb ** 1.15 + 0.06 * (nf - 0.5)
    c.r(ann, np.clip(tf, 0, 0.99), LATAO)
    c.m(ann & (nm > 0.66) & (s > 0.72), "#3a7a64", 0.35)                    # azinhavre nas reentrâncias
    c.m(ann & (np.abs(s - 0.975) < 0.018) & (lamb > 0.55), "#fff0b8", 0.75)   # fio de brilho na borda de fora
    c.m(ann & (np.abs(s - 0.715) < 0.012) & (lamb > 0.5), "#fff0b8", 0.5)
    # Bobina de cobre (s 0.04..0.3): espiras uma a uma, cada uma com sombreamento cilíndrico.
    bob = ann & (s > 0.04) & (s < 0.3)
    w_ = ((ang + math.pi) / (2 * math.pi) * 150) % 1
    tcb = (0.12 + 0.75 * lamb) * (0.5 + 0.5 * np.sin(math.pi * w_)) + 0.05
    c.r(bob, np.clip(tcb, 0, 0.99), COBRE)
    c.m(bob & (w_ < 0.12), "#1a0804", 0.7)
    for k in range(12):                                                     # cintas de latão sobre a bobina
        a0 = -math.pi + k * math.pi / 6 + 0.13
        cinta = ann & (s > 0.02) & (s < 0.33) & (np.abs(((ang - a0 + math.pi) % (2 * math.pi)) - math.pi) < 0.045)
        c.r(cinta, np.clip(tf + 0.08, 0, 0.99), LATAO)
    c.m(ann & (np.abs(s - 0.31) < 0.012), "#1a1004", 0.8)
    c.m(ann & (np.abs(s - 0.035) < 0.012), "#1a1004", 0.6)
    # Frisos gravados.
    for sl in (0.37, 0.41, 0.8, 0.84):
        c.m(ann & (np.abs(s - sl) < 0.008), "#2a1a06", 0.65)
    # Canal das runas (s 0.47..0.68): rebaixado, escuro, com a borda de cima pegando luz.
    canal = ann & (s > 0.47) & (s < 0.68)
    c.r(canal, np.clip(0.1 + 0.2 * lamb, 0, 0.99), FERRO)
    c.r(ann & (s >= 0.68) & (s < 0.71), np.clip(0.3 + 0.6 * lamb, 0, 0.99), LATAO)
    c.m(ann & (s > 0.45) & (s <= 0.47), "#120a02", 0.9)
    N = 52
    cel = np.floor((ang + math.pi) / (2 * math.pi) * N)
    uu = ((ang + math.pi) / (2 * math.pi) * N) % 1
    vv = (s - 0.49) / 0.17
    col = np.floor((uu - 0.2) / 0.6 * 3)
    lin = np.floor(vv * 5)
    bits = (hash2(cel, col * 7 + lin, 84) > 0.5)
    haste = (col == 1)                                                       # toda runa tem uma haste no meio
    glifo = canal & (uu > 0.2) & (uu < 0.8) & (vv >= 0) & (vv < 1) & (bits | haste) & ~((lin == 2) & (col != 1) & bits)
    glifo &= hash2(cel, 0, 85) > 0.08
    c.m(glifo, "#7ab8d0")
    e.m(glifo, "#4ac0ff", 0.75)
    # Borda externa rebitada, quatro grampos de ferro e a placa do fabricante.
    for k in range(48):
        a = k * 2 * math.pi / 48
        rr_ = 0.935
        rebite(c, cx + math.cos(a) * rx * rr_, cy + math.sin(a) * ry * rr_, LATAO)
    for a0 in (math.pi / 4, 3 * math.pi / 4, -3 * math.pi / 4):
        gr_ = ann & (s > 0.72) & (np.abs(((ang - a0 + math.pi) % (2 * math.pi)) - math.pi) < 0.09)
        c.r(gr_, np.clip(0.2 + 0.4 * lamb + 0.1 * (nf - 0.5), 0, 0.99), FERRO)
        for sr in (0.8, 0.93):
            rebite(c, cx + math.cos(a0) * rx * (ri + sr * (1 - ri)) - 1, cy + math.sin(a0) * ry * (ri + sr * (1 - ri)), FERRO)
    pl = ann & (s > 0.73) & (np.abs(ang + math.pi / 2) < 0.16)
    c.r(pl, np.clip(0.45 + 0.4 * (1 - s) + 0.1 * (nf - 0.5), 0, 0.99), LATAO)
    c.m(pl & (np.abs(s - 0.86) < 0.03) & ((X % 2) == 0), "#3a2408", 0.8)
    c.m(pl & elip(cx, cy - ry * 0.865, 2.6, 2.2) & ~elip(cx, cy - ry * 0.865, 1.2, 1.0), "#3a2408", 0.9)
    e.m(elip(cx, cy - ry * 0.865, 1.1, 0.9), "#8ad8ff")                      # o olho de cristal da placa
    # Túnel: a parede de dentro (lâminas de madeira com aros de latão) e a boca do fundo acesa.
    inF = r0 < ri
    r1 = rho(1.0)
    inB = r1 < ri * 0.97
    parede_t = inF & ~inB
    ang_t = np.arctan2((Y + 0.5 - (cy + oy * 0.5)) / ry, (X + 0.5 - (cx + ox * 0.5)) / rx)
    ripa = ((ang_t + math.pi) / (2 * math.pi) * 64) % 1
    tt = 0.3 + 0.25 * (ripa > 0.15) * np.clip(-np.cos(ang_t), 0, 1) + 0.1 * (nf - 0.5)
    c.r(parede_t, np.clip(tt, 0, 0.99), NOGUEIRA)
    for tk in (0.3, 0.6):
        c.r(parede_t & (np.abs(rho(tk) - ri) < 0.012), 0.6, LATAO)
    c.m(inB, "#000000")
    d_b = np.hypot((X + 0.5 - (cx + ox)) / (rx * ri), (Y + 0.5 - (cy + oy)) / (ry * ri))
    brilho = np.clip(1 - d_b, 0, 1)
    b3 = brilho[:, :, None]
    bcor = (hexa("#06142a")[None, None] * (1 - b3) + hexa("#1e64b0")[None, None] * b3) * (1 - b3 ** 3) \
        + hexa("#b8ecff")[None, None] * b3 ** 3
    # o fundo do túnel: a boca de trás com o aro de latão contra a luz e as bobinas em silhueta
    aro_f = inB & (d_b > 0.86)
    bcor = np.where(aro_f[:, :, None], hexa("#0a1a30")[None, None], bcor)
    raios = inB & (d_b > 0.55) & (d_b < 0.86) & ((((np.arctan2(Y + 0.5 - (cy + oy), X + 0.5 - (cx + ox)) + math.pi) / (2 * math.pi) * 24) % 1) < 0.18)
    bcor = np.where(raios[:, :, None], bcor * 0.55, bcor)
    e.c[inB, :3] = bcor[inB]
    e.c[inB, 3] = 1.0
    e.m(parede_t, "#2a6aa0", 0.22)                                           # a parede do túnel reflete o fundo
    e.m(ann & (s < 0.035), "#6ab8ff", 0.45)                                  # a boca de latão reflete a luz do túnel
    # Anéis de runas dentro do túnel (fileira de pontos acesos).
    for tk in (0.45, 0.8):
        anel_t = parede_t & (np.abs(rho(tk) - ri * 0.995) < 0.01) & (((ang_t * 20) % 1) < 0.5)
        e.m(anel_t, "#8ad8ff", 0.8)
    return c, e, (inF | ann | lado)


def pedestal() -> Camada:
    """Pedestal de pedra em dois degraus com friso, os dois braços de latão que abraçam o anel e o selo do chão."""
    c = Camada()
    cx, cy = ANEL
    rx, ry = ANEL_R
    nf = ruido(91, 2)
    vv = fbm(92, 10)
    # Degrau de baixo (frente e tampo) e o de cima.
    for (x0, x1, yt, yb, k) in ((280, 432, 224, 246, 0), (296, 416, 212, 226, 1)):
        topo = poly([(x0 + 4, yt), (x1 - 2, yt), (x1, yt + 3), (x0 + 2, yt + 3)])
        c.r(topo, np.clip(0.62 + 0.1 * (vv - 0.5) + 0.08 * (nf - 0.5) + 0.15 * (Y == yt), 0, 0.99), CANTARIA)
        fr = rect(x0 + 2, yt + 3, x1, yb)
        bl = np.floor((X - x0 - (Y > yt + 10) * 9) / 18)
        tf = 0.4 + 0.12 * (hash2(bl, k, 93) - 0.5) + 0.08 * (nf - 0.5) - 0.006 * (Y - yt)
        c.r(fr, np.clip(tf, 0, 0.99), CANTARIA)
        c.m(fr & ((((X - x0 - (Y > yt + 10) * 9) % 18) < 1) | (np.abs(Y - yt - 10) < 0.6)), "#100e0c", 0.8)
        c.m(fr & (X > x1 - 6), "#000000", 0.25)
        c.m(rect(x0 + 2, yt + 3, x1, yt + 4), "#0a0806", 0.5)
    # Friso de runas gravadas no degrau de baixo.
    fz = rect(284, 234, 430, 238)
    c.m(fz, "#1a1612", 0.6)
    c.m(fz & (hash2(np.floor(X / 3), 0, 94) > 0.4) & ((X % 3) < 2) & (hash2(X, Y, 95) > 0.3), "#6a5e4c", 0.6)
    # Braços de latão que abraçam o anel.
    for s in (-1, 1):
        pts = []
        for a in np.linspace(math.pi / 2 + s * 0.42, math.pi / 2 + s * 0.85, 8):
            pts.append((cx + ANEL_OFF[0] * 0.15 + math.cos(a) * (rx + 1.5), cy + math.sin(a) * (ry + 1.5)))
        tubo(c, pts, 3.6, LATAO, r1=2.6)
        bx_, by_ = pts[0]
        c.r(rect(bx_ - 6, by_ - 2, bx_ + 7, 214), np.clip(0.55 - 0.25 * s * (X - bx_) / 6 + 0.25 * (Y < by_), 0, 0.99), LATAO)
        for yy in (by_ + 1, 210):
            rebite(c, bx_ - 4, yy, LATAO)
            rebite(c, bx_ + 4, yy, LATAO)
        px_, py_ = pts[-1]
        c.r(elip(px_, py_, 3.2, 3.2), np.clip(0.55 - (X - px_) * 0.1 - (Y - py_) * 0.1, 0, 0.99), LATAO)
    c.contornar("#060504", 0.5)
    return c


def maca() -> Camada:
    """A maca que sai do túnel em diagonal (o anel está um pouco virado): colchão de couro capitonê com botões,
    frisos de latão, o travesseiro de linho lá dentro, a correia com fivela; a ponta de fora sobre a coluna de
    nogueira com cintas de latão, a base de ferro e a manivela que empurra a maca."""
    c = Camada()
    nf = ruido(101, 2)
    yF, yN = 171.0, 221.0
    FL, FR, NL, NR = 341.0, 374.0, 297.0, 339.0
    alt = 5.0

    def xl(y):
        return FL + (NL - FL) * (y - yF) / (yN - yF)

    def xr(y):
        return FR + (NR - FR) * (y - yF) / (yN - yF)

    # Coluna de apoio sob a ponta de fora (com a lateral em sombra) e a base de ferro com a manivela.
    cx0, cx1, cy0, cy1 = 306.0, 326.0, yN + alt, 286.0
    vb = ruido(102, 1, 8)
    col = rect(cx0, cy0, cx1, cy1)
    tcol = (X - (cx0 + cx1) / 2) / 10
    c.r(col, np.clip(0.48 - 0.3 * tcol - 0.1 * tcol ** 4 + 0.1 * (vb - 0.5), 0, 0.99), NOGUEIRA)
    for yc in (cy0 + 4, 252, 272):
        c.r(rect(cx0 - 1, yc, cx1 + 1, yc + 3), np.clip(0.62 - 0.4 * tcol + 0.2 * (Y == yc), 0, 0.99), LATAO)
    c.r(poly([(cx0 - 8, cy1), (cx1 + 8, cy1), (cx1 + 11, cy1 + 6), (cx0 - 11, cy1 + 6)]), np.clip(0.45 + 0.25 * (Y < cy1 + 2), 0, 0.99), FERRO)
    for xr_ in (cx0 - 7, cx1 + 6):
        rebite(c, xr_, cy1 + 2, FERRO)
    tubo(c, [(cx1, 262), (cx1 + 7, 262)], 0.9, FERRO)
    c.r(elip(cx1 + 9, 262, 3.4, 3.4) & ~elip(cx1 + 9, 262, 2, 2), np.clip(0.6 - 0.1 * (X - cx1 - 9), 0, 0.99), LATAO)
    tubo(c, [(cx1 + 9, 262), (cx1 + 11, 268)], 0.7, LATAO)
    c.r(elip(cx1 + 11.5, 269, 1.5, 1.5), 0.7, CARVALHO)
    # Viga de ferro sob o colchão, da coluna até o anel.
    viga = poly([(xl(yN) + 10, yN + alt), (xr(yN) - 8, yN + alt), (xr(yF + 14) - 8, yF + 14 + alt), (xl(yF + 14) + 10, yF + 14 + alt)])
    c.r(viga & (Y > yN - 6), 0.25, FERRO)
    # Lateral direita do colchão (de frente para a câmera) e a cabeceira de fora.
    lado = poly([(FR, yF), (NR, yN), (NR, yN + alt), (FR, yF + alt)])
    c.r(lado, np.clip(0.36 + 0.1 * np.sin((X + Y * 0.8) * 0.9) + 0.06 * (nf - 0.5), 0, 0.99), COURO)
    c.m(lado & (np.abs(Y - (yF + (X - FR) * (yN - yF) / (NR - FR)) - alt + 1.2) < 0.6), "#1a0806", 0.6)
    for t in np.linspace(0.08, 0.92, 9):                                     # pesponto da lateral
        c.p(FR + (NR - FR) * t, yF + (yN - yF) * t + 2.5, "#c8a060", 0.8)
    frente = rect(NL - 0.5, yN, NR + 0.5, yN + alt)
    c.r(frente, np.clip(0.3 + 0.12 * (Y == yN) - 0.1 * (Y > yN + alt - 2) + 0.06 * np.sin((X - NL) * 0.9), 0, 0.99), COURO)
    c.r(rect(NL, yN + alt, NR + 1, yN + alt + 2), 0.55, LATAO)
    # Tampo capitonê (losangos com botões).
    topo = poly([(FL, yF), (FR, yF), (NR, yN), (NL, yN)])
    w = np.clip((Y - yF) / (yN - yF), 0, 1)
    u = (X + 0.5 - xl(Y)) / np.maximum(xr(Y) - xl(Y), 1)
    a_, b_ = u * 4 + w * 6, u * 4 - w * 6
    fa, fb = (a_ % 1) - 0.5, (b_ % 1) - 0.5
    almof = 1 - 2 * np.maximum(np.abs(fa), np.abs(fb))
    tt = 0.3 + 0.38 * np.clip(almof, 0, 1) ** 0.7 + 0.1 * (fb < 0) - 0.05 * (fa > 0) + 0.04 * (nf - 0.5) + 0.06 * w
    c.r(topo, np.clip(tt, 0, 0.99), COURO)
    c.m(topo & ((np.abs(fa) > 0.45) | (np.abs(fb) > 0.45)), "#140604", 0.5)
    for i in range(0, 9):
        for j in range(-12, 13):
            ub, wb = (i / 2 + j / 2) / 4, (i / 2 - j / 2) / 6
            if 0.08 < ub < 0.92 and 0.05 < wb < 0.97:
                yb = yF + wb * (yN - yF)
                xb = xl(yb) + ub * (xr(yb) - xl(yb))
                c.p(xb, yb, "#d0a868")
                c.p(xb + 1, yb, "#2a1006")
    tubo(c, [(FL, yF), (NL, yN)], 0.8, LATAO)
    tubo(c, [(FR, yF), (NR, yN)], 0.8, LATAO)
    tubo(c, [(NL, yN), (NR, yN)], 0.8, LATAO)
    # Travesseiro lá dentro e a borda do fundo contra a luz; a correia atravessada com a fivela.
    trav = elip((FL + FR) / 2 - 1, yF + 4, 12, 2.6)
    c.r(trav, np.clip(0.75 - 0.1 * (Y - yF - 2) + 0.06 * np.sin(X * 0.9), 0, 0.99), LINHO)
    c.m(topo & (Y < yF + 1.5), "#e0c090", 0.7)
    yc = 201
    xa_, xb_ = xl(yc), xr(yc)
    c.r(poly([(xa_ - 1, yc), (xb_ + 1, yc), (xb_ + 0.5, yc + 3), (xa_ - 1.5, yc + 3)]), np.clip(0.5 + 0.25 * (Y == yc) + 0.06 * np.sin(X * 1.7), 0, 0.99), MADEIRA)
    mid = (xa_ + xb_) / 2
    c.r(rect(mid - 3, yc - 1, mid + 4, yc + 4) & ~rect(mid - 1, yc + 1, mid + 2, yc + 2), 0.65, LATAO)
    c.r(poly([(xb_ + 0.5, yc + 3), (xb_ + 2.5, yc + 3), (xb_ + 1.5, yc + 15), (xb_ - 0.5, yc + 15)]), 0.4, MADEIRA)  # a ponta caída
    c.contornar("#060302", 0.6)
    return c


# ─────────────────────────────── Aparelho de raio X ───────────────────────────────
def raio_x() -> tuple[Camada, Camada]:
    """Coluna de madeira com cremalheira de latão, carro, braço articulado com mola e cotovelo, a ampola de vidro
    (catodo, anodo com aletas de cobre) num berço de latão, o colimador com as lâminas e os cabos de alta tensão.
    Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    nf = ruido(111, 2)
    veio = ruido(112, 10, 1)
    # Cabos de alta tensão: do catodo e do anodo até o gerador (atrás).
    ax, ay = AMPOLA
    for k, (sx, sy) in enumerate(((ax - 37, ay), (ax + 43, ay))):
        pts = []
        for t in np.linspace(0, 1, 18):
            x = sx + (GERADOR_X + 6 - sx) * t
            y = sy + (204 - sy) * t + (34 if k == 0 else 18) * math.sin(math.pi * t)
            pts.append((x, y))
        tubo(c, pts, 1.6, CABO)
        for (px_, py_) in pts[2:-2:2]:
            c.p(px_, py_ - 1, "#4a4a56", 0.6)
    # Coluna.
    x0, x1 = 586, 600
    col = rect(x0, 128, x1, 292)
    cx = (X - (x0 + x1) / 2) / 7
    c.r(col, np.clip(0.48 - 0.38 * cx - 0.12 * cx ** 4 + 0.15 * (veio - 0.5), 0, 0.99), CARVALHO)
    c.r(rect(x0 - 2, 128, x0, 288), np.clip(0.55 + 0.3 * ((Y % 3) == 0), 0, 0.99), LATAO)  # cremalheira
    for yc in (134, 200, 250, 284):
        c.r(rect(x0 - 2, yc, x1 + 2, yc + 3), np.clip(0.62 - 0.4 * (X - (x0 + x1) / 2) / 9 + 0.2 * (Y == yc), 0, 0.99), LATAO)
    c.r(elip((x0 + x1) / 2, 126, 9, 3), np.clip(0.6 - (Y - 126) * 0.1, 0, 0.99), LATAO)            # capitel
    c.r(elip((x0 + x1) / 2, 121, 3, 3), np.clip(0.6 - (X - 593) * 0.1 - (Y - 121) * 0.1, 0, 0.99), LATAO)
    tubo(c, [(601, 126), (601, 170)], 0.6, CORDA)                                                   # cabo do contrapeso
    c.r(rect(599, 170, 604, 182), np.clip(0.5 - 0.1 * (X - 601), 0, 0.99), FERRO)
    c.r(poly([(574, 292), (612, 292), (616, 298), (570, 298)]), np.clip(0.45 + 0.2 * (Y < 294), 0, 0.99), FERRO)  # pé
    # Carro e braço articulado.
    c.r(rect(x0 - 4, 150, x1 + 4, 170), np.clip(0.45 - 0.3 * (X - 593) / 11 + 0.2 * (Y == 150), 0, 0.99), FERRO)
    for (qx, qy) in ((x0 - 2, 152), (x1 + 1, 152), (x0 - 2, 167), (x1 + 1, 167)):
        rebite(c, qx, qy, FERRO)
    tubo(c, [(x1 + 4, 160), (x1 + 9, 160)], 1.0, LATAO)
    c.r(elip(x1 + 10, 160, 1.8, 1.8), 0.7, CARVALHO)
    tubo(c, [(x0 - 2, 158), (552, 150)], 2.6, LATAO)
    tubo(c, [(x0 - 4, 154), (560, 145), (556, 147)], 0.7, FERRO)                                    # tirante
    for k in range(8):
        c.p(562 + k * 3, 146 + k * 1.0, "#6a6a76")
    c.r(elip(551, 150, 4.6, 4.6), np.clip(0.55 - (X - 551) * 0.1 - (Y - 150) * 0.1, 0, 0.99), LATAO)  # cotovelo
    c.r(elip(551, 150, 2.0, 2.0), 0.25, LATAO)
    rebite(c, 550, 149, LATAO)
    tubo(c, [(551, 150), (526, 164)], 2.2, LATAO)
    # Forquilha: barra de latão em cima da ampola e as duas presilhas que seguram os pescoços.
    tubo(c, [(ax - 25, ay - 15), (ax + 26, ay - 15)], 1.5, LATAO)
    for xg in (ax - 24, ax + 25):
        tubo(c, [(xg, ay - 15), (xg, ay - 3)], 1.0, LATAO)
        c.r(rect(xg - 2, ay - 4, xg + 3, ay + 4), np.clip(0.62 - 0.3 * (Y - ay) / 4 + 0.2 * (Y == ay - 4), 0, 0.99), LATAO)
        rebite(c, xg, ay - 1, LATAO)
    c.r(elip(ax + 13, ay - 15, 3.6, 3.6), np.clip(0.6 - (X - ax - 13) * 0.12 - (Y - ay + 15) * 0.12, 0, 0.99), FERRO)  # junta
    c.r(elip(ax + 13, ay - 15, 1.4, 1.4), 0.8, LATAO)
    # Pescoços de vidro, a tampa do catodo com o fio em espiral e as aletas de cobre do anodo.
    tubo(c, [(ax - 15, ay), (ax - 30, ay)], 2.5, VIDRO, a=0.85)
    tubo(c, [(ax + 15, ay), (ax + 30, ay)], 3.0, VIDRO, a=0.85)
    c.r(rect(ax - 35, ay - 3.5, ax - 30, ay + 3.5), np.clip(0.55 - 0.3 * (Y - ay) / 3.5, 0, 0.99), LATAO)
    for k in range(4):
        c.p(ax - 37 - k, ay - 2 + (k % 2) * 4, "#a07226")
    for k in range(5):
        xa_ = ax + 31 + k * 2.4
        c.r(rect(xa_, ay - 6, xa_ + 1.4, ay + 7), np.clip(0.6 - 0.35 * (Y - ay) / 6, 0, 0.99), COBRE)
    tubo(c, [(ax + 30, ay), (ax + 43, ay)], 1.2, COBRE)
    # Bulbo: vidro fino (transparente no meio, mais denso na borda), com os reflexos.
    rxb, ryb = 18.0, 11.0
    bulbo = elip(ax, ay, rxb, ryb)
    dd = np.hypot((X + 0.5 - ax) / rxb, (Y + 0.5 - ay) / ryb)
    c.r(bulbo, np.clip(0.25 + 0.3 * dd ** 4, 0, 0.99), VIDRO, a=0.35)
    c.r(bulbo & (dd > 0.84), np.clip(0.18 + 0.35 * (dd - 0.84) / 0.16 + 0.3 * ((X < ax) & (Y < ay)), 0, 0.99), VIDRO, a=0.85)
    # Dentro: a haste e a taça do catodo (à esquerda) e a haste grossa de cobre com o alvo inclinado (à direita).
    tubo(c, [(ax - 29, ay), (ax - 10, ay)], 0.7, FERRO)
    c.r(poly([(ax - 12, ay - 2.5), (ax - 8, ay - 3.5), (ax - 8, ay + 3.5), (ax - 12, ay + 2.5)]), np.clip(0.42 - 0.25 * (Y - ay) / 3, 0, 0.99), FERRO)
    tubo(c, [(ax + 29, ay + 1), (ax + 8, ay + 1)], 1.8, COBRE)
    alvo = poly([(ax + 2, ay - 4), (ax + 7, ay - 6), (ax + 9, ay + 6), (ax + 4, ay + 6)])
    c.r(alvo, np.clip(0.8 - 0.06 * (Y - ay + 5) - 0.12 * (X > ax + 6), 0, 0.99), INOX)
    c.m(traco([(ax - 9, ay - 7.6), (ax - 3, ay - 9.6), (ax + 5, ay - 10)]), "#ffffff", 0.7)       # reflexo da janela
    c.m(traco([(ax - 13, ay - 4), (ax - 11, ay - 7)]), "#ffffff", 0.45)
    c.m(elip(ax + 11, ay + 7, 1.8, 0.8), "#ffffff", 0.25)
    # Fluorescência de Crookes (emissivo): o vidro de baixo e da esquerda, para onde o alvo olha.
    gl = np.clip(((ax - X) * 0.5 + (Y - ay) * 0.85 + 4) / 14, 0, 1) * np.clip(dd, 0, 1) ** 2
    e.m(bulbo * (0.04 + 0.42 * gl * (dd > 0.45)), "#5ae8a0")
    e.m(bulbo & (dd > 0.88) & (gl > 0.45), "#b0ffd8", 0.45)
    e.m(elip(ax + 5.2, ay + 1.0, 0.9, 1.6), "#fff4d8", 0.8)                                      # o ponto quente no alvo
    e.p(ax - 8, ay, "#ffb060", 0.7)                                                                 # filamento
    # Colimador: caixa de latão, funil e a janelinha da luz.
    c.r(rect(ax - 9, ay + 10, ax + 10, ay + 17), np.clip(0.6 - 0.3 * (X - ax) / 10 + 0.25 * (Y == ay + 10), 0, 0.99), LATAO)
    for (qx, qy) in ((ax - 8, ay + 11), (ax + 8, ay + 11)):
        rebite(c, qx, qy, LATAO)
    c.r(elip(ax + 12, ay + 13.5, 1.8, 1.8), 0.7, CARVALHO)                                         # botão das lâminas
    fun = poly([(ax - 8, ay + 17), (ax + 9, ay + 17), (ax + 6, ay + 25), (ax - 5, ay + 25)])
    c.r(fun, np.clip(0.5 - 0.35 * (X - ax) / 9 - 0.01 * (Y - ay - 17), 0, 0.99), LATAO)
    c.m(fun & ((((X - ax) * 2 + (Y - ay)) % 5) < 1), "#4e320e", 0.4)
    c.m(rect(ax - 4, ay + 24, ax + 6, ay + 26), "#000000")
    e.m(rect(ax - 4, ay + 24, ax + 6, ay + 26), "#fff2c8", 0.8)
    c.contornar("#060504", 0.5)
    return c, e


def gerador() -> tuple[Camada, Camada]:
    """Armário do gerador (cortado pela borda): madeira com frisos de latão, o mostrador de ponteiro, a chave-faca, os
    botões e as grades; em cima, duas garrafas de Leyden com a centelha entre as esferas."""
    c, e = Camada(), Camada()
    x0 = GERADOR_X
    veio = ruido(121, 10, 1)
    cab = rect(x0, 172, W, 296)
    c.r(cab, np.clip(0.42 + 0.14 * (veio - 0.5) + 0.25 * (X == x0) + 0.2 * (Y < 175), 0, 0.99), NOGUEIRA)
    c.r(rect(x0 - 2, 168, W, 173), np.clip(0.6 + 0.3 * (Y == 168), 0, 0.99), NOGUEIRA)
    for yy in (230, 262):
        c.r(rect(x0 + 2, yy, W, yy + 2), 0.65, LATAO)
    # Mostrador.
    mx, my = 624, 192
    c.r(elip(mx, my, 10, 10), np.clip(0.6 - (X - mx) * 0.04 - (Y - my) * 0.04, 0, 0.99), LATAO)
    c.m(elip(mx, my, 8, 8), "#000000")
    e.m(elip(mx, my, 8, 8) & (Y < my + 3), "#e8dcb0", 0.85)
    for k in range(9):
        a = math.pi * (1.1 + k * 0.1)
        e.m(traco([(mx + math.cos(a) * 6, my + math.sin(a) * 6), (mx + math.cos(a) * 7.5, my + math.sin(a) * 7.5)]), "#3a2a10")
    e.m(traco([(mx, my + 1), (mx + 5, my - 4)]), "#a01a10")
    c.m(elip(mx - 3, my - 4, 2, 1), "#ffffff", 0.4)
    # Chave-faca e botões.
    c.r(rect(610, 212, 636, 216), 0.3, FERRO)
    for xs in (614, 626):
        tubo(c, [(xs, 214), (xs + 6, 203)], 0.9, COBRE)
    tubo(c, [(613, 203), (634, 203)], 0.8, CARVALHO)
    c.r(elip(623.5, 203, 2.4, 1.6), 0.6, CARVALHO)
    for k, xb in enumerate((612, 621, 630)):
        c.r(elip(xb, 244, 2.6, 2.6), np.clip(0.55 - (X - xb) * 0.12 - (Y - 244) * 0.12, 0, 0.99), LATAO if k != 1 else CARVALHO)
        c.m(traco([(xb, 244), (xb + 1.5, 242.5)]), "#2a1a06")
    for yy in range(268, 290, 3):
        c.m(rect(610, yy, 636, yy + 1), "#0a0604")
    # Garrafas de Leyden.
    for (lx, fl) in ((610, 1), (628, -1)):
        jar = rect(lx - 5, 152, lx + 6, 170)
        cxx = (X - lx) / 6
        c.r(jar, np.clip(0.35 - 0.3 * cxx + 0.25 * (np.abs(cxx + 0.5) < 0.12), 0, 0.99), VIDRO, a=0.85)
        c.r(rect(lx - 5, 160, lx + 6, 170), np.clip(0.55 - 0.4 * cxx, 0, 0.99), INOX)              # folha de estanho
        c.r(rect(lx - 6, 150, lx + 7, 153), 0.55, NOGUEIRA)                                         # rolha
        tubo(c, [(lx, 150), (lx, 145), (lx + fl * 5, 145)], 0.7, LATAO)
        c.r(elip(lx + fl * 6.5, 145, 2.0, 2.0), np.clip(0.8 - (X - lx - fl * 6.5) * 0.15 - (Y - 145) * 0.15, 0, 0.99), LATAO)
    sx, sy = CENTELHA
    raio = [(sx - 2.5, sy), (sx - 1, sy - 1.5), (sx, sy + 1), (sx + 1.2, sy - 1), (sx + 2.5, sy)]
    e.m(traco(raio), "#e0c8ff")
    e.p(sx, sy, "#ffffff")
    c.contornar("#060404", 0.5)
    return c, e


def mesa() -> tuple[Camada, np.ndarray]:
    """Mesa de exame com o bucky: tampo de carvalho com o lençol e a cunha de posicionar, a frente com a gaveta da
    chapa puxada (a grade de chumbo à mostra) e o puxador, as pernas torneadas e a prateleira com os sacos de areia.
    Devolve (camada, máscara do campo de luz do colimador)."""
    c = Camada()
    nf = ruido(131, 2)
    veio = ruido(132, 14, 1)
    yt, yfr = 230.0, 244.0
    xl0, xr0 = 452.0, 594.0
    xl1, xr1 = fuga(xl0, yt, yfr), fuga(xr0, yt, yfr)
    # Pernas de trás, prateleira e sacos de areia.
    for xp in (xl0 + 6, xr0 - 6):
        tubo(c, [(xp, yfr), (xp, 290)], 2.2, CARVALHO, base=-0.15)
    prat = poly([(xl0 + 4, 282), (xr0 - 4, 282), (xr1 - 2, 290), (xl1 + 2, 290)])
    c.r(prat, np.clip(0.4 + 0.1 * (veio - 0.5) + 0.15 * (Y < 284), 0, 0.99), CARVALHO)
    c.r(rect(xl1 + 2, 290, xr1 - 2, 293), 0.3, CARVALHO)
    for (sx, sw) in ((476, 22), (500, 18), (552, 26)):
        saco = elip(sx + sw / 2, 280, sw / 2, 5) & (Y < 285)
        c.r(saco, np.clip(0.55 - 0.08 * (Y - 276) + 0.1 * np.sin((X - sx) * 0.7) + 0.06 * (nf - 0.5), 0, 0.99), LONA)
        c.m(saco & (np.abs(X - (sx + sw / 2)) < 0.5), "#2a241a", 0.6)
        c.p(sx + 2, 277, "#2a241a")
    # Lençóis dobrados na prateleira.
    for k in range(3):
        c.r(rect(522 + k, 276 - k * 2.5, 546 + k, 279 - k * 2.5), np.clip(0.6 + 0.25 * (Y == 276 - k * 2.5), 0, 0.99), LINHO)
    # Tampo.
    topo = poly([(xl0, yt), (xr0, yt), (xr1, yfr), (xl1, yfr)])
    tt = 0.55 + 0.15 * (veio - 0.5) + 0.08 * (Y > yt + 6) - 0.06 * (Y < yt + 2)
    c.r(topo, np.clip(tt, 0, 0.99), CARVALHO)
    c.m(topo & (((X - 452) % 30) < 1), "#2e2014", 0.4)
    # Lençol de linho sobre o tampo (a metade direita) e a cunha de madeira.
    len_ = poly([(512, yt + 1), (590, yt + 1), (xr1 - 4, yfr - 1), (fuga(512, yt, yfr - 1), yfr - 1)])
    c.r(len_, np.clip(0.62 + 0.12 * np.sin((X - 512) * 0.35 + Y * 0.2) + 0.04 * (nf - 0.5), 0, 0.99), LINHO)
    c.m(len_ & (np.abs(X - 552) < 0.6), "#56564a", 0.5)
    cunha = poly([(560, yt + 2), (582, yt + 2), (584, yt - 6), (562, yt - 6)])
    c.r(cunha & (Y < yt - 3), np.clip(0.7 + 0.1 * (veio - 0.5), 0, 0.99), CARVALHO)
    c.r(cunha & (Y >= yt - 3), np.clip(0.45, 0, 0.99), CARVALHO)
    c.r(poly([(582, yt + 2), (584, yt - 6), (587, yt - 6), (586, yt + 2)]), 0.3, CARVALHO)
    # Letras de chumbo D e E no tampo.
    for k, xl in enumerate((470, 477)):
        c.r(rect(xl, yt + 4, xl + 5, yt + 9), np.clip(0.55 + 0.25 * (Y == yt + 4), 0, 0.99), CHUMBO)
        c.m(rect(xl + 1, yt + 5, xl + 2, yt + 8), "#0c0e10")
        c.m(rect(xl + 2, yt + 5 + (k == 1) * 1, xl + 4, yt + 6 + (k == 1) * 1), "#0c0e10")
    # Frente (avental) com frisos e a gaveta do bucky puxada.
    ap = rect(xl1, yfr, xr1, yfr + 16)
    c.r(ap, np.clip(0.4 + 0.12 * (veio - 0.5) + 0.25 * (Y == yfr) - 0.15 * (Y > yfr + 13), 0, 0.99), CARVALHO)
    c.m(rect(xl1 + 3, yfr + 3, xr1 - 3, yfr + 4), "#1e140c", 0.6)
    c.m(rect(xl1 + 3, yfr + 12, xr1 - 3, yfr + 13), "#a68252", 0.35)
    gx0, gx1 = 498, 560
    c.r(rect(gx0 - 2, yfr + 3, gx1 + 2, yfr + 13), 0.55, LATAO)
    c.m(rect(gx0, yfr + 5, gx1, yfr + 11), "#050302")
    # A gaveta puxada: a bandeja com a grade (linhas de chumbo) e a frente com puxador.
    bandeja = poly([(gx0, yfr + 6), (gx1, yfr + 6), (gx1 + 1, yfr + 14), (gx0 - 1, yfr + 14)])
    c.r(bandeja, np.clip(0.42 + 0.2 * (Y < yfr + 8), 0, 0.99), CHUMBO)
    c.m(bandeja & ((X % 2) == 0), "#0e1014", 0.55)
    c.r(rect(gx0 - 2, yfr + 14, gx1 + 3, yfr + 20), np.clip(0.55 + 0.3 * (Y == yfr + 14) - 0.2 * (Y > yfr + 18), 0, 0.99), LATAO)
    c.r(rect(gx0 + 24, yfr + 16, gx0 + 40, yfr + 18), 0.8, INOX)
    for (qx, qy) in ((gx0, yfr + 16), (gx1, yfr + 16)):
        rebite(c, qx, qy, LATAO)
    # Pernas da frente, torneadas, com rodízio.
    for xp in (xl1 + 5, xr1 - 5):
        tubo(c, [(xp, yfr + 16), (xp, 302)], 2.8, CARVALHO)
        for ya in (yfr + 24, 284, 296):
            c.r(elip(xp, ya, 4, 1.5), np.clip(0.55 - 0.1 * (X - xp), 0, 0.99), CARVALHO)
        c.r(elip(xp, 304, 3.4, 2), 0.6, LATAO)
    c.contornar("#050302", 0.6)
    # Campo de luz do colimador sobre o lençol (retângulo com a cruz).
    ax, ay = AMPOLA
    campo = poly([(ax - 12, yt + 2), (ax + 14, yt + 2), (fuga(ax + 14, yt, yfr - 2), yfr - 2), (fuga(ax - 12, yt, yfr - 2), yfr - 2)])
    cruz = campo & ((np.abs(X - (ax + 1)) < 0.6) | (np.abs(Y - (yt + 8)) < 0.6))
    return c, campo.astype(np.float32) * 0.6 + cruz.astype(np.float32) * 0.5


def lampiao() -> tuple[Camada, Camada]:
    """Lampião de ferro pendurado por corrente da viga, com o vidro e a chama (apagada de manhã)."""
    c, e = Camada(), Camada()
    lx, ly = LAMPIAO
    for yy in range(22, ly - 8, 3):
        c.m(elip(lx, yy + 1, 1, 1.5) & ~elip(lx, yy + 1, 0.3, 0.6), "#4a4a56")
    c.r(poly([(lx - 6, ly - 6), (lx + 6, ly - 6), (lx + 3, ly - 10), (lx - 3, ly - 10)]), np.clip(0.55 - 0.1 * (X - lx), 0, 0.99), FERRO)
    c.r(elip(lx, ly - 11, 1.6, 1.6), 0.6, FERRO)
    vid = rect(lx - 4, ly - 6, lx + 5, ly + 4)
    c.m(vid, "#2a3a38", 0.4)
    for xb in (lx - 4, lx, lx + 4):
        c.r(rect(xb, ly - 6, xb + 1, ly + 4), 0.4, FERRO)
    c.r(rect(lx - 5, ly + 4, lx + 6, ly + 7), np.clip(0.6 - 0.1 * (Y - ly - 4), 0, 0.99), LATAO)
    c.r(elip(lx + 0.5, ly + 8, 2, 1.2), 0.5, LATAO)
    if PERIODO != "manha":
        e.m(elip(lx + 0.5, ly + 0.5, 1.3, 2.6), "#ff9a3a")
        e.m(elip(lx + 0.5, ly + 1.2, 0.8, 1.5), "#ffe27a")
        e.p(lx + 0.5, ly + 2, "#ffffff")
    else:
        c.p(lx + 0.5, ly + 2, "#1a1008")
    return c, e


# ─────────────────────────────── Piso ───────────────────────────────
def chao() -> tuple[Camada, Camada]:
    """Piso de tábuas largas em perspectiva: cada tábua com tom, veio que foge para o ponto de fuga, emendas
    desencontradas com os cravos, nós, desgaste no caminho e o selo circular de latão embutido em volta do anel
    (runas gravadas, acesas de leve). Devolve (albedo, emissivo)."""
    c, e = Camada(), Camada()
    vx, vy = VP
    piso = Y >= CHAO_Y
    dy = np.maximum(Y + 0.5 - vy, 1)
    u = vx + (X + 0.5 - vx) * (H - vy) / dy
    z = 1.0 / dy
    z0, z1 = 1 / (CHAO_Y - vy), 1 / (H - vy)
    fila = (z0 - z) / (z0 - z1) * 9
    lu = 24.0
    col = np.floor(u / lu)
    du = (u / lu) % 1
    desl = hash2(col, 3, 141) * 3
    lin = np.floor(fila / 3 + desl / 3 * 0 + hash2(col, 5, 142))
    dv = (fila / 3 + hash2(col, 5, 142)) % 1
    hz = hash2(col, lin, 143)
    g = np.random.default_rng(144)
    tab = g.random(4096).astype(np.float32)
    ui = np.clip((u * 0.9 + 2048).astype(np.int64), 0, 4094)
    fr = (u * 0.9 + 2048) % 1
    n1 = tab[ui] * (1 - fr) + tab[ui + 1] * fr
    veio = 0.5 + 0.5 * np.sin(u * 1.3 + 7 * n1 + fila * 0.4 * (hz - 0.5))
    gasto = np.exp(-((X - 470) / 150) ** 2 - ((Y - 320) / 50) ** 2) + 0.7 * np.exp(-((X - 352) / 60) ** 2 - ((Y - 300) / 40) ** 2)
    ta = 0.42 + 0.18 * (hz - 0.5) + 0.1 * (veio - 0.5) + 0.1 * gasto - 0.1 * np.clip((CHAO_Y + 24 - Y) / 24, 0, 1)
    c.r(piso, np.clip(ta, 0, 0.99), TABUA)
    esc = (Y - vy) / (H - vy)
    junta = du < 1.0 / (lu * esc)
    c.m(piso & junta, "#070403")
    c.m(piso & ~junta & (du < 2.2 / (lu * esc)), "#8a6a44", 0.12)
    emenda = (dv < 0.025 + 0.02 * (1 - esc))
    c.m(piso & emenda & ~junta, "#0a0604", 0.9)
    crav = piso & (dv > 0.03) & (dv < 0.06 + 0.02 * (1 - esc)) & ((np.abs(du - 0.25) < 0.05) | (np.abs(du - 0.75) < 0.05))
    c.m(crav, "#9a8a70", 0.7)
    no_ = piso & (hash2(col, np.floor(fila * 1.5), 145) > 0.93) & (np.abs(du - 0.5) < 0.18) & ((fila * 1.5 % 1) < 0.3)
    c.m(no_, "#140c06", 0.6)
    c.m(piso & (ruido(146, 1.3) > 0.84), "#000000", 0.15)
    for _ in range(10):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 6, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 6))):
            x += g.uniform(-4, 4)
            y += g.uniform(-1, 1)
            pts.append((x, y))
        c.m(traco(pts) & piso, "#0a0604", 0.5)
    c.r(rect(0, CHAO_Y, W, CHAO_Y + 2), 0.2, TABUA)
    # Selo de latão no piso (círculo no plano do chão).
    f = 1000.0
    dy0 = 300 - vy
    wx = (X + 0.5 - ANEL[0]) / dy
    wz = f * (1 / dy - 1 / dy0)
    rr = np.hypot(wx, wz)
    nl = ruido(147, 2)
    for (r_, lg) in ((0.215, 0.008), (0.195, 0.004)):
        aro = piso & (np.abs(rr - r_) < lg * (1.4 - esc * 0.5))
        c.r(aro, np.clip(0.3 + 0.18 * (wz < 0) + 0.1 * (nl - 0.5), 0, 0.99), LATAO, a=0.7)
    ang = np.arctan2(wz, wx)
    tick = piso & (rr > 0.198) & (rr < 0.212) & ((((ang + math.pi) / (2 * math.pi) * 36) % 1) < 0.2)
    c.m(tick, "#8a6a30", 0.45)
    e.m(tick, "#5ab8ff", 0.12)
    return c, e


def carrinho() -> Camada:
    """Carrinho de chassis na frente: armação de nogueira com rodízios de latão, a alça de ferro, os chassis de
    chumbo em pé no escaninho (cantoneiras e etiquetas), uma caixa de filmes virgens e o avental dobrado em baixo."""
    c = Camada()
    veio = ruido(151, 9, 1)
    nf = ruido(152, 2)
    x0, x1, yt, yb = 404, 470, 300, 340
    # Rodízios e pés.
    for xr_ in (x0 + 4, x1 - 4):
        tubo(c, [(xr_, yb), (xr_, yb + 4)], 1.2, FERRO)
        c.r(elip(xr_, yb + 6.5, 3.2, 3.2), np.clip(0.5 - (X - xr_) * 0.1 - (Y - yb - 6.5) * 0.1, 0, 0.99), LATAO)
        c.m(elip(xr_, yb + 6.5, 1, 1), "#2a1a06")
    # Prateleira de baixo com o avental dobrado.
    c.r(rect(x0, yb - 6, x1, yb), np.clip(0.42 + 0.25 * (Y == yb - 6) + 0.12 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    av = rect(x0 + 6, yb - 12, x1 - 18, yb - 6)
    c.r(av, np.clip(0.5 + 0.2 * (Y == yb - 12) - 0.1 * (Y > yb - 8) + 0.05 * np.sin(X * 0.8), 0, 0.99), AVENTAL)
    c.m(av & (np.abs(Y - (yb - 9)) < 0.5), "#0a1214", 0.7)
    c.r(rect(x1 - 16, yb - 14, x1 - 3, yb - 6), np.clip(0.48 + 0.25 * (Y == yb - 14) - 0.2 * (X > x1 - 5), 0, 0.99), LONA)  # caixa de filmes
    c.m(rect(x1 - 14, yb - 11, x1 - 5, yb - 9), "#8a2a1a", 0.8)
    c.m(rect(x1 - 12, yb - 10, x1 - 7, yb - 9.5), "#e0c890", 0.6)
    # Montantes e o escaninho de cima.
    for xm in (x0, x1 - 3):
        c.r(rect(xm, yt, xm + 3, yb), np.clip(0.5 + 0.25 * (X == xm) - 0.2 * (X == xm + 2) + 0.1 * (veio - 0.5), 0, 0.99), NOGUEIRA)
    c.r(rect(x0, yt + 16, x1, yt + 20), np.clip(0.45 + 0.25 * (Y == yt + 16), 0, 0.99), NOGUEIRA)
    # Chassis em pé, um pouco inclinados, cada um com cantoneira e etiqueta.
    g = np.random.default_rng(153)
    x = x0 + 4
    for k in range(6):
        w = 7
        inc = g.uniform(-1.5, 2.5)
        h = int(g.integers(18, 23))
        ch = poly([(x, yt + 17), (x + w, yt + 17), (x + w + inc, yt + 17 - h), (x + inc, yt + 17 - h)])
        c.r(ch, np.clip(0.42 + 0.22 * (X < x + 2 + inc * 0.5) - 0.12 * (X > x + w - 2) + 0.06 * (nf - 0.5), 0, 0.99), CHUMBO)
        c.r(ch & (Y < yt + 17 - h + 3), 0.75, LATAO)
        lab = ch & (Y > yt + 17 - h + 6) & (Y < yt + 17 - h + 10) & (X > x + 1 + inc * 0.7) & (X < x + w - 1 + inc * 0.7)
        c.r(lab, 0.7, LINHO)
        x += w + 2
    # Alça de ferro na lateral.
    tubo(c, [(x0, yt + 4), (x0 - 6, yt + 2), (x0 - 6, yt + 12), (x0, yt + 12)], 0.9, FERRO)
    c.r(rect(x0 - 8, yt + 4, x0 - 4, yt + 10), 0.55, CARVALHO)
    c.contornar("#050302", 0.6)
    return c


# ─────────────────────────────── Primeiro plano ───────────────────────────────
def primeiro_plano() -> Camada:
    """Coisas perto da câmera (desfocadas): o carrinho de chassis à esquerda e um rolo de cabo no canto direito."""
    c = Camada()
    c.r(poly([(0, 316), (62, 312), (70, 360), (0, 360)]), np.clip(0.4 + 0.2 * (Y < 316), 0, 0.99), MADEIRA)
    for k in range(4):
        c.r(rect(6 + k * 13, 296, 14 + k * 13, 318), np.clip(0.4 + 0.2 * (X == 6 + k * 13), 0, 0.99), CHUMBO)
    c.r(elip(626, 356, 40, 12) & ~elip(626, 356, 22, 6), 0.4, CABO)
    return c


# ─────────────────────────────── Montagem com luz ───────────────────────────────
def ampliar(arr: np.ndarray) -> np.ndarray:
    return arr.repeat(ESC, 0).repeat(ESC, 1)


def desfocar(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    canais = []
    for i in range(arr.shape[2]):
        im = Image.fromarray(np.clip(arr[:, :, i] * 255, 0, 255).astype(np.uint8))
        canais.append(np.asarray(im.filter(ImageFilter.GaussianBlur(raio)), dtype=np.float32) / 255)
    return np.stack(canais, 2)


def desfocar_f(arr: np.ndarray, raio: float) -> np.ndarray:
    """Desfoque de mapas acima de 1 (em ponto flutuante, por escala)."""
    if raio <= 0:
        return arr
    esc = max(1e-6, float(arr.max()))
    return desfocar(arr / esc, raio) * esc


def desfocar_rgba(arr: np.ndarray, raio: float) -> np.ndarray:
    if raio <= 0:
        return arr
    pm = arr.copy()
    pm[:, :, :3] *= pm[:, :, 3:4]
    d = desfocar(pm, raio)
    a = np.maximum(d[:, :, 3:4], 1e-4)
    d[:, :, :3] = d[:, :, :3] / a
    return d


def sobre(base: np.ndarray, camada: np.ndarray) -> np.ndarray:
    a = camada[:, :, 3:4]
    return base * (1 - a) + camada[:, :, :3] * a


YS, XS = np.mgrid[0:H * ESC, 0:W * ESC].astype(np.float32)
YA, XA = YS / ESC, XS / ESC  # coordenadas da arte na tela grande


def luz_pontual(cx, cy, raio, achatar: float = 1.0) -> np.ndarray:
    d2 = ((XA - cx) / raio) ** 2 + ((YA - cy) / (raio * achatar)) ** 2
    return np.exp(-d2 * 2.2)


def luz_de_chama(cx, cy, raio, achatar, seed) -> np.ndarray:
    """Poça de luz de chama: borda irregular e anéis de pixel art na queda."""
    ang = np.arctan2(YA - cy, XA - cx)
    g = np.random.default_rng(seed)
    f = [g.random() * 6.28 for _ in range(3)]
    mod = 1 + 0.09 * np.sin(5 * ang + f[0]) + 0.06 * np.sin(9 * ang + f[1]) + 0.04 * np.sin(14 * ang + f[2])
    d2 = ((XA - cx) / (raio * mod)) ** 2 + ((YA - cy) / (raio * achatar * mod)) ** 2
    i = np.exp(-d2 * 2.2)
    return i * 0.78 + np.floor(i * 7) / 7 * 0.22


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#a8b4c8", k_amb=0.6, sol="#fff0d8", k_sol=1.0, k_anel=0.85, k_neg=0.9, k_lamp=0.0,
                      k_rubi=0.75, quente="#fff2dc", fria="#1e3256", estica=0.8),
        "tarde": dict(amb="#94707a", k_amb=0.44, sol="#ffa05a", k_sol=1.0, k_anel=1.0, k_neg=0.95, k_lamp=0.6,
                      k_rubi=0.85, quente="#ffcf90", fria="#2a1a3a", estica=1.6),
        "noite": dict(amb="#34446e", k_amb=0.38, sol="#7a9ae8", k_sol=0.7, k_anel=1.2, k_neg=1.05, k_lamp=1.0,
                      k_rubi=1.0, quente="#ffd8a0", fria="#0a1630", estica=1.1),
    }[P]

    c_parede = parede()
    c_oc, e_oc = oculo()
    c_ce, e_ce = camara_escura()
    c_bio = biombo()
    c_neg, e_neg = negatoscopios()
    c_lamp, e_lamp = lampiao()
    c_chao, e_chao = chao()
    c_anel, e_anel, _m_anel = anel()
    c_ped = pedestal()
    c_maca = maca()
    c_rx, e_rx = raio_x()
    c_ger, e_ger = gerador()
    c_mesa, campo = mesa()
    c_car = carrinho()
    c_frente = primeiro_plano()

    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.2), (c_oc, 1.2), (c_ce, 1.3), (c_neg, 0.7), (c_lamp, 0.7)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    ao = Camada()
    ao.m(elip(356, 248, 92, 10), "#000000", 0.8)          # pedestal
    ao.m(elip(316, 290, 26, 5), "#000000", 0.75)          # coluna da maca
    ao.m(elip(524, 304, 86, 7), "#000000", 0.75)          # mesa
    ao.m(elip(594, 298, 26, 4), "#000000", 0.7)           # coluna
    ao.m(elip(437, 346, 40, 5), "#000000", 0.7)           # carrinho
    ao.m(elip(622, 296, 30, 5), "#000000", 0.7)           # gerador
    ao.m(elip(212, 244, 52, 5), "#000000", 0.6)           # biombo
    ao.m(elip(84, 216, 60, 4), "#000000", 0.5)            # câmara escura
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 9)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    alfas = {}
    for nome, cam, r in (("bio", c_bio, 0.6), ("anel", c_anel, 0.15), ("ped", c_ped, 0.2), ("ger", c_ger, 0.3),
                         ("rx", c_rx, 0), ("maca", c_maca, 0), ("mesa", c_mesa, 0), ("car", c_car, 0.5)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        alfas[nome] = a[:, :, 3]
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    def oclusao(*nomes) -> np.ndarray:
        o = np.zeros(img.shape[:2], np.float32)
        for n in nomes:
            o = np.maximum(o, alfas[n])
        return 1 - np.clip(o, 0, 1)

    # ── Luz: ambiente (multiplica) + anel, negatoscópios, ampola, rubi, lampião e janela (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    ka = cfg["k_anel"]
    azul = hexa("#6ab8ff")
    acx, acy = ANEL[0] + ANEL_OFF[0] * 0.6, ANEL[1]
    kn = cfg["k_neg"]
    branco = branco_neg = hexa("#e4f0ff")
    luz += (luz_pontual(acx, acy, 170, 0.9) * 0.55)[:, :, None] * azul * ka
    luz += (luz_pontual(acx, acy, 70, 1.0) * 0.5)[:, :, None] * hexa("#9ad8ff") * ka
    luz += (luz_pontual(345, 186, 44, 0.9) * 0.6)[:, :, None] * hexa("#9ad8ff") * ka       # a maca sai do túnel
    luz += (luz_pontual(352, 262, 170, 0.32) * 0.5)[:, :, None] * azul * ka               # piso em volta
    luz += (luz_pontual(262, 176, 46, 1.6) * 0.3)[:, :, None] * azul * ka                 # o lado do biombo
    luz += (luz_pontual(440, 318, 70, 0.7) * 0.55)[:, :, None] * hexa("#8ac8ff") * ka      # o carrinho na frente
    luz += (luz_pontual(470, 300, 60, 0.6) * 0.3)[:, :, None] * branco_neg * kn

    for xa in NEGA_X:
        luz += (luz_pontual(xa + 20, 80, 38, 1.4) * 0.5)[:, :, None] * branco * kn
    luz += (luz_pontual(552, 120, 120, 0.8) * 0.5)[:, :, None] * branco * kn
    luz += (luz_pontual(524, 238, 110, 0.35) * 0.45)[:, :, None] * branco * kn            # tampo da mesa
    ax, ay = AMPOLA
    luz += (luz_pontual(ax + 3, ay, 30, 0.9) * 0.5)[:, :, None] * hexa("#7affb8")
    luz += (luz_pontual(ax, 238, 30, 0.35) * 0.55)[:, :, None] * hexa("#fff2c8")
    lx, ly = LUZ_RUBI
    kr = cfg["k_rubi"]
    luz += (luz_de_chama(lx, ly + 34, 78, 1.0, 5) * 1.5)[:, :, None] * hexa("#ff3018") * kr
    luz += (luz_pontual(lx, ly, 14, 1.0) * 0.8)[:, :, None] * hexa("#ff6040") * kr
    luz += (luz_pontual(lx + 10, 232, 80, 0.3) * 0.5)[:, :, None] * hexa("#ff2a14") * kr * eh_fundo[:, :, None]
    pl_x, pl_y = LAMPIAO
    luz += (luz_de_chama(pl_x, pl_y, 70, 1.0, 7) * 0.8)[:, :, None] * hexa("#ff9440") * cfg["k_lamp"]
    luz += (luz_pontual(CENTELHA[0], CENTELHA[1], 18, 1.0) * 0.5)[:, :, None] * hexa("#c0a0ff")
    luz += (luz_pontual(624, 192, 20, 1.0) * 0.25)[:, :, None] * hexa("#ffe8b0")
    # Janela: claridade em volta, feixe e a mancha no piso.
    ocx, ocy, ocr = OCULO
    sol = hexa(cfg["sol"])
    luz += (luz_pontual(ocx, ocy + 6, 40, 1.2) * 0.4)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(ocx + 6, 150, 60, 1.3) * 0.35)[:, :, None] * sol * cfg["k_sol"]       # o biombo embaixo
    if P != "noite":
        luz += (luz_pontual(250, 200, 220, 0.7) * (0.25 if P == "manha" else 0.15))[:, :, None] * sol
    est = cfg["estica"]
    mancha = Camada()
    mx = ocx + 40 + 50 * est
    mancha.m(elip(mx, 262, 20 + 6 * est, 7) & ~(np.abs(X - mx) < 1.2) & ~(np.abs(Y - 262) < 0.8), "#ffffff", 0.85)
    mancha_l = desfocar_rgba(ampliar(mancha.c), 2.5)[:, :, 3] * eh_fundo
    luz += mancha_l[:, :, None] * sol * {"manha": 1.0, "tarde": 1.2, "noite": 0.5}[P]
    img = img * luz

    # ── Emissivos.
    oc_e = desfocar_rgba(ampliar(e_oc.c), 1.2)
    img = sobre(img, oc_e * np.array([1, 1, 1, 0.95], np.float32))
    ocl = {id(e_anel): oclusao("ped", "maca", "mesa", "rx"), id(e_chao): eh_fundo, id(e_neg): oclusao("rx"),
           id(e_ce): oclusao("bio")}
    for ecam, r, ganho, kh in ((e_anel, 0.3, 0.85 * ka, 0.45), (e_neg, 0.35, 1.0 * kn, 0.35), (e_rx, 0.2, 1.0, 0.8),
                               (e_ce, 0.6, 1.1 * kr, 1.0), (e_lamp, 0.4, 1.0, 1.0), (e_ger, 0.2, 1.0, 0.9),
                               (e_chao, 0.5, 1.0 * ka, 0.6)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        if id(ecam) in ocl:
            em[:, :, 3] *= ocl[id(ecam)]
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        halo = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(halo, 5) * 0.8 + desfocar(halo, 22) * 0.8) * ganho * kh
    img += (luz_pontual(pl_x, pl_y - 3, 4, 2.4) * 0.25)[:, :, None] * hexa("#ffc880") * cfg["k_lamp"]
    # Campo de luz do colimador e o reflexo do túnel no piso encerado.
    cl = desfocar(ampliar(campo[:, :, None]), 1.0)
    img += cl * hexa("#fff0c0") * 0.22
    piso_m = ((YA > CHAO_Y + 2) * eh_fundo)[:, :, None]
    st = np.exp(-((XA - 360) / 26) ** 2) * np.clip(1 - (YA - 246) / 60, 0, 1) * (YA > 246)
    img += desfocar(st[:, :, None], 4) * hexa("#5ab0ff") * 0.18 * ka
    for xa in NEGA_X:
        st = np.exp(-((XA - xa - 20) / 8) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 40, 0, 1) * (YA > CHAO_Y + 2)
        img += desfocar(st[:, :, None], 3) * hexa("#c8dcff") * 0.06 * kn * piso_m
    st = np.exp(-((XA - lx) / 5) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 30, 0, 1) * (YA > CHAO_Y + 2)
    img += desfocar(st[:, :, None], 3) * hexa("#ff4020") * 0.16 * kr * piso_m

    # ── Feixe da janela com poeira, e a névoa azul que sai do túnel.
    t = np.clip((YA - (ocy + ocr)) / (262 - ocy - ocr), 0, 1)
    centro = ocx + t * (mx - ocx)
    feixe = np.exp(-((XA - centro) / (9 + t * 16)) ** 2 * 2) * (YA > ocy - ocr) * (1 - t * 0.5) * (YA < 270)
    img += desfocar(feixe[:, :, None], 8) * sol * {"manha": 0.3, "tarde": 0.32, "noite": 0.1}[P]
    nev = luz_pontual(acx, acy + 6, 52, 1.1)
    img += desfocar(nev[:, :, None], 10) * hexa("#3a8ad8") * 0.16 * ka
    g = np.random.default_rng(197)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = feixe * 0.9 + nev * 0.9
    for _ in range(4800):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.06 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    img += poeira * hexa("#e0f0ff") * 0.45

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 9)
    img = sobre(img, fr * np.array([0.12, 0.12, 0.14, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.78), 0, 3)
    img += desfocar_f(claro, 10) * 0.35 + desfocar_f(claro, 36) * 0.3
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.07 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.47 - xn) / 0.14, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 20)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - 0.12 * calma
    v = (xn - 0.6) ** 2 * 1.1 + (YS / (H * ESC) - 0.5) ** 2 * 1.4
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"imagem-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
