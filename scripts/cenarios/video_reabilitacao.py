#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: o SALÃO DE REABILITAÇÃO (09/12/2026).

Usado nos capítulos de tratamento conservador, fisioterapia e pós-operatório de qualquer área.
Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_cirurgia.py: pintada em pixel art
640 x 360, camada por camada (classe Camada, sementes fixas, rampas de 5 a 7 tons com pontilhado ordenado), e montada
em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, manchas de sol no assoalho com a sombra dos
caixilhos, feixes volumétricos com poeira, chamas com queda em degraus, vapor, bloom, mapeamento de tom, correção de
cor, vinheta e grão.

O salão: teto de tábuas com caibros em perspectiva e a viga mestra, reboco caiado quente com a barra pintada de
ramos, lambri de painéis de carvalho, assoalho de tábuas. Dois janelões em arco abrem para o jardim (céu, bosque,
sebe, canteiros, o caramanchão de rosas e o chafariz); um deles com a folha de baixo aberta para dentro.
À esquerda (calma e escura, o vídeo escreve ali): o espaldar de madeira na parede, o cabideiro com muletas e
bengalas, os colchonetes de palha e lona empilhados, o colchonete enrolado, a cesta de bolas, a régua de cabides com
as órteses e talas (tala de Thomas, joelheira articulada, tala de punho, colar cervical, a bota com estribo, rolos de
atadura), a roda de ombro e a estante de halteres de ferro com os discos.
Do centro para a direita: as barras paralelas sobre o estrado com as pegadas pintadas, a torre de polias com cordas,
contrapesos e estribo, o lustre de argola com velas, a bola grande de couro, a palmeira no vaso, a escada de canto
com corrimão (treino de marcha) e a lanterna, e a banheira de hidroterapia de cobre fumegando sobre o fogareiro, com
a toalha, o balde, a concha e o banquinho. Sem pessoas.

Horas: manha (sol claro e fresco, manchas de sol no assoalho, velas apagadas), tarde (sol baixo laranja, manchas
compridas, velas e fogareiro fracos), noite (luar azul pelos janelões, lustre, lanterna e brasas como luzes
principais, vaga-lumes no jardim).
Saída: public/pixel/videos/reabilitacao-{manha,tarde,noite}.webp (1920 x 1080) e reabilitacao-{hora}-960.webp.
Uso: python3 scripts/cenarios/video_reabilitacao.py [manha] [tarde] [noite]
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
PERIODO = "manha"

# Pontos de referência (pixels da arte).
CHAO_Y = 214                      # parede encontra o assoalho
TETO_Y = 30                       # fim do teto / viga mestra
LAMBRI_Y = 160                    # começo do lambri
FUGA = (400.0, 112.0)             # ponto de fuga (altura dos olhos)
JANELAS = [(298, 38, 356, 184), (444, 38, 502, 184)]   # x0, y0, x1, y1 dos vãos
TRAVESSA_Y = 122                  # travessa dos caixilhos
LUSTRE = (400, 64)                # centro da argola do lustre
LUSTRE_R = (30, 5.5)
LANTERNA = (622, 122)             # chama da lanterna sobre o patamar da escada
FOGAREIRO = (552, 330)            # brasas debaixo da banheira
BANHO = (552, 284, 62, 12)        # centro, raios da borda da banheira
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


def misturar(a, b, t: float) -> np.ndarray:
    return hexa(a) * (1 - t) + hexa(b) * t


def rampa(cores) -> np.ndarray:
    return np.stack([hexa(c) for c in cores])


# ─────────────────────────────── Materiais (albedo; a luz vem na montagem) ───────────────────────────────
PEDRA = rampa(["#1a1816", "#2a2622", "#3c3630", "#4e463e", "#62584c", "#786c5c", "#90826e"])
CAL = rampa(["#3e3428", "#56483a", "#6e5e4a", "#88765c", "#a08c6e", "#b8a482", "#ccba98"])        # reboco caiado
TIJOLO = rampa(["#2e160e", "#442016", "#5c2c1c", "#743a24", "#8c4a2e", "#a25c3a"])
OCRE = rampa(["#4a3014", "#6a4a1e", "#8c6428", "#ac8036", "#c89c4a", "#e0ba68"])
SALVIA = rampa(["#1c2618", "#2a3822", "#3a4c2e", "#4c623a", "#627a48", "#7c9458"])
MADEIRA = rampa(["#140b06", "#22130a", "#331d10", "#472a17", "#5c381f", "#744829", "#8e5c35"])
CARVALHO = rampa(["#22160c", "#342214", "#4a321e", "#624428", "#7c5834", "#986e42", "#b48652", "#cca068"])
FREIXO = rampa(["#3a2816", "#543c20", "#70522c", "#8c6a3a", "#a8844a", "#c29e5e", "#dab878", "#ecd09a"])  # madeira clara
LATAO = rampa(["#2a1a06", "#4e320e", "#775018", "#a07226", "#c8983c", "#e6c066", "#fff0b8"])
COBRE = rampa(["#240a04", "#421609", "#6a2a12", "#94401c", "#ba5c2a", "#d8804a", "#f4aa74", "#ffd2a8"])
PATINA = rampa(["#1a3a32", "#2a5a4a", "#3e7a64", "#5a9a80"])
FERRO = rampa(["#09090c", "#131318", "#1d1d24", "#292932", "#383842", "#4a4a56", "#60606c"])
COURO = rampa(["#1e0c06", "#34160a", "#4e2412", "#6a341c", "#864628", "#a05e38", "#b8764a"])
COURO_C = rampa(["#3a2412", "#56361c", "#744a28", "#906036", "#ac7a48", "#c8965e"])                 # couro claro
LONA = rampa(["#3a3428", "#544c3c", "#706652", "#8c806a", "#a89a80", "#c2b496", "#d8ccae"])
LISTRA = rampa(["#16202e", "#1e2e42", "#2a405a", "#385474", "#4a6a8c"])                            # listra azul
PALHA = rampa(["#4a3a16", "#6a5420", "#8c702e", "#ac8c40", "#c8a856", "#e0c474"])
LINHO = rampa(["#3e3c34", "#5a584c", "#767266", "#928e7e", "#aeaa96", "#cac4ae", "#e0dac4"])
TERRA = rampa(["#3a160c", "#5a2414", "#7c341c", "#9c4628", "#ba5c36", "#d27a4e"])                  # terracota
FOLHA = rampa(["#0c1a0e", "#142a14", "#1e3c1a", "#2a5022", "#38662a", "#4c7e34", "#669842", "#84b056"])
VIME = rampa(["#3a2a12", "#56401c", "#745a28", "#927436", "#ae8e48", "#c8a85e"])
CORDA = rampa(["#3a3226", "#5e5440", "#8a7c5e", "#b0a07a", "#ccbc94"])
CERA = rampa(["#8a7a5a", "#b0a07c", "#d4c8a4", "#ece4c8"])
AGUA = rampa(["#06161a", "#0c2428", "#143438", "#1e4a4c", "#2c6462", "#44807a", "#68a09a"])


class Camada:
    """Uma camada de pixel art RGBA (float 0..1) com pincéis vetorizados (máscaras) e pontuais."""

    def __init__(self) -> None:
        self.c = np.zeros((H, W, 4), dtype=np.float32)

    # ---- pincéis por máscara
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

    # ---- pincéis pontuais
    def p(self, x, y, cor, a: float = 1.0) -> None:
        x, y = int(round(x)), int(round(y))
        if 0 <= x < W and 0 <= y < H and a > 0:
            rgb = hexa(cor)
            base = self.c[y, x]
            na = a + base[3] * (1 - a)
            if na > 0:
                base[:3] = (rgb * a + base[:3] * base[3] * (1 - a)) / na
            base[3] = na

    def ret(self, x0, y0, w, h, cor, a: float = 1.0) -> None:
        self.m(rect(x0, y0, x0 + w, y0 + h), cor, a)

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
    return ((X - cx) / max(rx, 0.3)) ** 2 + ((Y - cy) / max(ry, 0.3)) ** 2 <= 1.0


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



def clip(v) -> np.ndarray:
    return np.clip(v, 0, 0.999)


def esfera(c: Camada, cx, cy, r, cores, luz=(-0.5, -0.6), a: float = 1.0, ry=None) -> np.ndarray:
    """Bola com sombreamento esférico (luz de cima e da esquerda) e a borda escura."""
    ry = r if ry is None else ry
    nx, ny = (X + 0.5 - cx) / r, (Y + 0.5 - cy) / ry
    d2 = nx ** 2 + ny ** 2
    m = d2 <= 1
    nz = np.sqrt(np.clip(1 - d2, 0, 1))
    lamb = np.clip(luz[0] * nx + luz[1] * ny + 0.62 * nz, 0, 1)
    c.r(m, clip(0.08 + 0.85 * lamb ** 1.1 - 0.12 * d2 ** 3), cores, a=a)
    return m


# ─────────────────────────────── Teto, parede e lambri ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(11, 40), ruido(12, 3)
    fx, fy = FUGA
    # Teto de tábuas com os caibros correndo para o ponto de fuga (y < 20).
    teto = Y < 20
    dy = np.maximum(fy - (Y + 0.5), 1)
    u = (X + 0.5 - fx) / dy * 7.0
    tab = np.floor(u)
    fr = u - tab
    larg = dy / 7.0
    veio_t = ruido(13, 10, 1)
    tt = 0.34 + 0.16 * hash2(tab, 1, 3) + 0.12 * (veio_t - 0.5) - 0.2 * (1 - Y / 20)
    c.r(teto, clip(tt), CARVALHO)
    c.m(teto & (fr < 1.0 / larg), "#0c0704", 0.85)
    c.m(teto & (fr > 1 - 1.2 / larg) & (fr < 1 - 0.2 / larg), "#cca068", 0.12)
    cai = teto & ((tab % 4) == 0)
    c.r(cai, clip(0.3 + 0.32 * (fr < 0.35) - 0.06 * (1 - Y / 20) + 0.1 * (veio_t - 0.5)), MADEIRA)
    c.m(cai & (np.abs(fr - 0.35) < 0.6 / larg), "#0a0604", 0.7)
    # Viga mestra (y 18..30) com cintas de ferro e rebites, rachas do veio e a sombra embaixo.
    veio = ruido(14, 18, 1)
    viga = rect(0, 18, W, TETO_Y)
    tv = 0.5 + 0.25 * (veio - 0.5) + 0.22 * (Y < 20) - 0.25 * (Y > TETO_Y - 3) + 0.05 * n_f
    c.r(viga, clip(tv), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.45), "#0c0604", 0.55)
    c.m(viga & (np.abs(veio - 0.3) < 0.01), "#8e5c35", 0.5)
    for xc in range(40, W, 96):
        cinta = rect(xc, 18, xc + 5, TETO_Y)
        c.r(cinta, clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.12 * (Y < 20)), FERRO)
        for yy in (21, 27):
            rebite(c, xc + 2, yy, FERRO)
    # Mísulas de pedra sob a viga.
    for xm in (14, 196, 580):
        mis = poly([(xm, TETO_Y), (xm + 14, TETO_Y), (xm + 12, TETO_Y + 6), (xm + 9, TETO_Y + 9), (xm + 5, TETO_Y + 9),
                    (xm + 2, TETO_Y + 6)])
        c.r(mis, clip(0.6 - 0.05 * (Y - TETO_Y) + 0.15 * (X < xm + 4) - 0.2 * (X > xm + 10) + 0.06 * (n_f - 0.5)), PEDRA)
        c.m(mis & (np.abs(Y - TETO_Y - 5) < 0.5), "#1a1816", 0.6)
    c.m(rect(0, TETO_Y, W, TETO_Y + 1), "#000000", 0.6)
    # Barra pintada a estêncil (y 31..42): fundo ocre, ramo de sálvia ondulando, folhas e florzinhas vermelhas.
    bar = rect(0, TETO_Y + 1, W, 43)
    c.r(bar, clip(0.42 + 0.1 * (n_l - 0.5) + 0.06 * (n_f - 0.5)), OCRE)
    onda = 37 + 3 * np.sin(X * 2 * math.pi / 32)
    ramo = bar & (np.abs(Y - onda) < 0.7)
    c.m(ramo, "#3a4c2e")
    for x0 in range(0, W + 16, 16):
        up = ((x0 // 16) % 2) == 0
        yb = 37 + 3 * math.sin(x0 * 2 * math.pi / 32)
        fy_ = yb - 3 if up else yb + 3
        c.r(elip(x0 + 4, fy_, 2.6, 1.3) & bar, clip(0.55 + 0.3 * (Y < fy_)), SALVIA)
        c.p(x0 + 11, yb + (2 if up else -2), "#9a3226")
        c.p(x0 + 12, yb + (2 if up else -2), "#c0503a")
        c.p(x0 + 11, yb + (1 if up else -1), "#7a2418")
    gasto = bar & (fbm(15, 9) > 0.66)
    c.m(gasto, "#b8a482", 0.35)                                             # tinta descascada
    for yl, cor in ((TETO_Y + 1, "#2a1c0c"), (TETO_Y + 2, "#c89c4a"), (42, "#c89c4a"), (43, "#2a1c0c")):
        c.m(rect(0, yl, W, yl + 1), cor, 0.8)
    # Reboco caiado (y 44..160): manchas, escorridos de umidade, falhas que mostram o tijolo e rachaduras.
    reb = rect(0, 44, W, LAMBRI_Y)
    escorre = ruido(16, 6, 40)
    tr = 0.56 + 0.2 * (n_l - 0.5) + 0.1 * (n_f - 0.5) - 0.14 * (escorre > 0.72) * (1 - (Y - 44) / 90)
    tr -= 0.16 * np.clip((52 - Y) / 8, 0, 1)
    tr += 0.04 * ((ruido(17, 1.4) > 0.6) & (ruido(18, 7) > 0.5))                # cal mais grossa
    c.r(reb, clip(tr), CAL)
    falha = reb & (fbm(19, 24) > 0.765) & ~((X > 280) & (X < 520))
    fy2 = np.floor(Y / 4)
    jj = ((Y % 4) < 1) | (((X + (fy2 % 2) * 5) % 10) < 1)
    tb = 0.5 + 0.22 * (hash2(np.floor((X + (fy2 % 2) * 5) / 10), fy2, 7) - 0.5) + 0.1 * (n_f - 0.5)
    c.r(falha, clip(tb), TIJOLO)
    c.m(falha & jj, "#3a3024")
    borda_f = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(borda_f, "#d4c29e", 0.7)
    c.m(np.roll(borda_f, 1, 0) & falha, "#1a120a", 0.5)
    g = np.random.default_rng(20)
    for _ in range(8):
        x, y = g.uniform(10, W - 10), g.uniform(48, 100)
        pts = [(x, y)]
        for _k in range(int(g.integers(4, 10))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#3a3022", 0.6)
    # Umidade subindo do lambri (mancha de sal com a franja mais escura).
    umi = reb & (Y > LAMBRI_Y - 22 + 10 * fbm(21, 14))
    c.m(umi, "#4e4030", 0.3)
    c.m(umi & ~np.roll(umi, -1, 0), "#3e3428", 0.5)
    # Lambri de carvalho (y 160..214): moldura de topo, montantes, painéis almofadados e o rodapé.
    lam = rect(0, LAMBRI_Y, W, CHAO_Y)
    veio_l = ruido(22, 14, 1.2)
    c.r(lam, clip(0.4 + 0.14 * (veio_l - 0.5)), CARVALHO)
    topo = rect(0, LAMBRI_Y, W, LAMBRI_Y + 5)
    c.r(topo, clip(0.62 + 0.3 * (Y == LAMBRI_Y) + 0.12 * (Y == LAMBRI_Y + 1) - 0.32 * (Y == LAMBRI_Y + 4)), CARVALHO)
    c.m(rect(0, LAMBRI_Y - 1, W, LAMBRI_Y), "#000000", 0.45)
    px = (X - 6) % 46
    painel = rect(0, LAMBRI_Y + 10, W, CHAO_Y - 12) & (px > 6) & (px < 44)
    alm = painel & ((px > 9) & (px < 41) & (Y > LAMBRI_Y + 13) & (Y < CHAO_Y - 15))
    c.r(painel & ~alm, clip(0.5 + 0.2 * ((px < 9) | (Y < LAMBRI_Y + 13)) - 0.25 * ((px > 40) | (Y > CHAO_Y - 16))), CARVALHO)
    c.r(alm, clip(0.46 + 0.16 * (veio_l - 0.5) + 0.04 * np.sin(px * 0.8)), CARVALHO)
    c.m(alm & ((px == 10) | (Y == LAMBRI_Y + 14)), "#cca068", 0.25)
    c.m(lam & ((px == 6) | (px == 44)), "#140c06", 0.6)
    c.m((lam & (veio_l > 0.78) & (n_f > 0.55)), "#1a1008", 0.4)
    rod = rect(0, CHAO_Y - 7, W, CHAO_Y)
    c.r(rod, clip(0.36 + 0.3 * (Y == CHAO_Y - 7) - 0.03 * (Y - CHAO_Y + 7) + 0.08 * (veio_l - 0.5)), MADEIRA)
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#030201", 0.8)
    c.m(lam & (ruido(23, 2) > 0.86) & (Y > CHAO_Y - 20), "#0a0604", 0.35)     # batidas e riscos
    return c


# ─────────────────────────────── Jardim (o que se vê pelos janelões) ───────────────────────────────
def vista() -> tuple[np.ndarray, np.ndarray]:
    """O jardim visto pelos janelões: céu da hora, serra, bosque, muro com sebe, canteiros, o caramanchão de rosas e
    o chafariz. Devolve (rgb, brilho extra: sol, lua, vaga-lumes)."""
    P = PERIODO
    ceu = {"manha": ("#5c9ade", "#9ccaf0", "#e6f2f2"), "tarde": ("#4a3c82", "#d27c86", "#ffd08a"),
           "noite": ("#050b22", "#0c1a42", "#1e2e60")}[P]
    a, b, c_ = (hexa(x) for x in ceu)
    t = np.clip((Y - 38) / 82, 0, 1)
    tq = (np.floor(t * 18 + (ruido(401, 3) - 0.5) * 1.3) / 18)[:, :, None]
    rgb = np.where(tq < 0.55, a + (b - a) * (tq / 0.55), b + (c_ - b) * np.clip((tq - 0.55) / 0.45, 0, 1))
    extra = np.zeros((H, W, 3), np.float32)
    if P == "manha":
        nuv = ruido(402, 22, 7) * 0.6 + ruido(403, 8, 3) * 0.4
        forma = np.clip((nuv - 0.52) * 5, 0, 1) * np.clip(1 - np.abs(Y - 70) / 26, 0, 1)
        sombra_n = np.clip((ruido(402, 22, 7) - 0.62) * 6, 0, 1)
        rgb = rgb + (hexa("#ffffff") - rgb) * (np.floor(forma * 4) / 4 * 0.75)[:, :, None]
        rgb = rgb - (sombra_n * forma * 0.12)[:, :, None]
        d = np.hypot(X - 318, Y - 58)
        rgb = rgb + hexa("#fff6d8") * (np.clip(1 - d / 26, 0, 1) ** 2 * 0.8)[:, :, None]
        extra += (np.clip(1 - d / 5, 0, 1) > 0)[:, :, None] * hexa("#fff8e0") * 1.2
        for (bx, by) in ((468, 60), (476, 64), (338, 74)):      # passarinhos
            for k in (-2, -1, 1, 2):
                rgb[int(by - (abs(k) == 2)), int(bx + k)] = hexa("#3a4a60")
    elif P == "tarde":
        nuv = ruido(404, 14, 2.5)
        faixa = np.clip((nuv - 0.55) * 4, 0, 1) * np.clip(1 - np.abs(Y - 80) / 30, 0, 1)
        rgb = rgb + (hexa("#ff9a7a") - rgb) * (np.floor(faixa * 3) / 3 * 0.55)[:, :, None]
        d = np.hypot(X - 486, (Y - 106) * 1.15)
        rgb = rgb + hexa("#ffc870") * (np.clip(1 - d / 40, 0, 1) ** 2 * 0.9)[:, :, None]
        disco = d < 6.5
        rgb[disco] = hexa("#fff4c8")
        extra[disco] = hexa("#fff0c0") * 1.4
    else:
        g = np.random.default_rng(405)
        for _ in range(110):
            x, y = int(296 + g.random() * 210), int(40 + g.random() ** 1.3 * 70)
            rgb[y, x] += hexa("#dfe6ff") * (0.35 + g.random() * 0.7)
        mx, my = 474, 62
        lua = np.hypot(X - mx, Y - my)
        rgb += (np.exp(-lua / 13) * 0.45)[:, :, None] * hexa("#8aa6e0")
        disco = (lua < 5.5) & ~(np.hypot(X - mx - 2.5, Y - my + 1.5) < 4.6)
        rgb[disco] = hexa("#f4f2e0")
        extra[disco] = hexa("#e8ecff") * 0.6
    # Serra azulada ao longe e o bosque (copas redondas iluminadas do lado do sol).
    crista = 116 - 9 * (0.6 * ruido(406, 26)[0] + 0.4 * ruido(407, 8)[0])
    serra = Y >= crista[None, :]
    cs = {"manha": ("#8aa0c0", "#a8bcd6"), "tarde": ("#9a6a8a", "#c08a92"), "noite": ("#121c3e", "#1a284e")}[P]
    rgb = np.where(serra[:, :, None], hexa(cs[0]) + (hexa(cs[1]) - hexa(cs[0])) * ruido(408, 3, 9)[:, :, None], rgb)
    cv = {"manha": ("#2e5a32", "#4e7e40", "#8ab060"), "tarde": ("#3a3a26", "#6a5a30", "#c8904a"),
          "noite": ("#08141a", "#0e2024", "#1c3236")}[P]
    lado = -1 if P == "manha" else 1
    g = np.random.default_rng(409)
    copas = np.zeros((H, W), bool)
    tom = np.zeros((H, W), np.float32)
    for _ in range(46):
        x, y = 292 + g.random() * 216, 118 + g.random() * 9
        r = 5 + g.random() * 7
        m = elip(x, y, r, r * 0.9)
        k = np.clip(0.5 + 0.45 * lado * (X - x) / r - 0.35 * (Y - y) / r, 0, 1)
        tom = np.where(m, k, tom)
        copas |= m
    folh = ruido(410, 1.6)
    tom = tom * 0.8 + 0.2 * folh
    cop = np.where((tom < 0.35)[:, :, None], hexa(cv[0]), np.where((tom < 0.68)[:, :, None], hexa(cv[1]), hexa(cv[2])))
    rgb = np.where(copas[:, :, None], cop, rgb)
    # Muro baixo de pedra e a sebe aparada.
    muro = rect(290, 126, 510, 133)
    cm = {"manha": "#a89c86", "tarde": "#b08470", "noite": "#2a2c3a"}[P]
    tm = hexa(cm) * (0.82 + 0.25 * hash2(np.floor(X / 6) + (np.floor(Y / 3) % 2) * 3, np.floor(Y / 3), 411))[:, :, None]
    rgb = np.where(muro[:, :, None], tm, rgb)
    rgb = np.where(rect(290, 125, 510, 126)[:, :, None], hexa(cm) * 1.15, rgb)
    sebe = (Y >= 130 + 1.5 * np.sin(X * 0.5)) & (Y < 140) & (X > 290)
    ch = {"manha": ("#2a5028", "#477a3a"), "tarde": ("#3a3a22", "#7a6a34"), "noite": ("#0a161a", "#122226")}[P]
    ts = np.clip(0.5 + 0.3 * (ruido(412, 1.5) - 0.5) + 0.3 * (Y < 133), 0, 1)
    rgb = np.where(sebe[:, :, None], hexa(ch[0]) + (hexa(ch[1]) - hexa(ch[0])) * ts[:, :, None], rgb)
    # Gramado listrado, a alameda de saibro e os canteiros com flores.
    gram = Y >= 140
    cg = {"manha": ("#4a7a34", "#68984a"), "tarde": ("#5a6a2c", "#9a8a44"), "noite": ("#0e1e1a", "#16282a")}[P]
    lista = ((np.floor((X - 400) / np.maximum(Y - 110, 1) * 6) % 2) == 0)
    tg = 0.45 + 0.25 * lista + 0.2 * (ruido(413, 2) - 0.5) + 0.2 * (Y - 140) / 44
    rgb = np.where(gram[:, :, None], hexa(cg[0]) + (hexa(cg[1]) - hexa(cg[0])) * np.clip(tg, 0, 1)[:, :, None], rgb)
    alameda = gram & (np.abs(X - 400) < 6 + (Y - 140) * 1.3)
    ca = {"manha": "#d8c8a4", "tarde": "#e0b088", "noite": "#2a2e40"}[P]
    rgb = np.where(alameda[:, :, None], hexa(ca) * (0.85 + 0.2 * ruido(414, 1.2))[:, :, None], rgb)
    flores = ["#d84a4a", "#f0c84a", "#f4f0e8", "#c870c0", "#ff8a5a"] if P != "noite" else ["#4a2a3a", "#4a4630", "#5a5a6a", "#3a2a4a", "#4a3028"]
    g = np.random.default_rng(415)
    for yb in (145, 152, 160, 170):
        for _ in range(70):
            x = 292 + g.random() * 216
            if abs(x - 400) < 8 + (yb - 140) * 1.4:
                continue
            y = yb + g.random() * 3
            cor = hexa(flores[int(g.integers(0, len(flores)))])
            rgb[int(y), int(x)] = cor
            if g.random() < 0.4 and int(x) + 1 < W:
                rgb[int(y), int(x) + 1] = cor * 0.8
    # Caramanchão de rosas (visto pelo janelão da esquerda): arco de madeira coberto de folhas e rosas.
    arc = (np.abs(np.hypot(X - 327, (Y - 128) * 1.1) - 16) < 2.2) & (Y < 128)
    pern = ((np.abs(X - 311) < 1.5) | (np.abs(X - 343) < 1.5)) & (Y >= 128) & (Y < 160)
    cmad = {"manha": "#6a4a2a", "tarde": "#7a4a2a", "noite": "#14121a"}[P]
    rgb = np.where((arc | pern)[:, :, None], hexa(cmad), rgb)
    vin = (np.abs(np.hypot(X - 327, (Y - 128) * 1.1) - 16) < 4.2) & (Y < 132) & (ruido(416, 1.6) > 0.42)
    rgb = np.where(vin[:, :, None], hexa(ch[1]) * (0.7 + 0.4 * ruido(417, 1.2))[:, :, None], rgb)
    rosas = vin & (ruido(418, 1.1) > 0.72)
    rgb = np.where(rosas[:, :, None], hexa("#e05a6a" if P != "noite" else "#4a2030"), rgb)
    # Chafariz (pelo janelão da direita): bacia de pedra, coluna e o jato.
    cb = {"manha": "#b8ae98", "tarde": "#c09078", "noite": "#30323e"}[P]
    bacia = elip(474, 158, 14, 3.4) | rect(460, 158, 489, 164)
    rgb = np.where(bacia[:, :, None], hexa(cb) * np.where(Y < 159, 1.1, 0.8)[:, :, None], rgb)
    rgb = np.where(elip(474, 158, 12, 2.2)[:, :, None], hexa("#6a9ab8" if P == "manha" else "#c88a7a" if P == "tarde" else "#1a2a4a"), rgb)
    rgb = np.where((rect(472, 144, 476, 158))[:, :, None], hexa(cb) * 0.95, rgb)
    rgb = np.where(elip(474, 144, 5, 1.6)[:, :, None], hexa(cb) * 1.1, rgb)
    jato = (np.abs(X - 474 - 0.12 * (Y - 136) ** 2 * np.sign(X - 474)) < 0.8) & (Y > 136) & (Y < 156) & (np.abs(X - 474) < 7)
    rgb = np.where((jato | (rect(473, 132, 475, 144)))[:, :, None], hexa("#e8f4ff" if P != "noite" else "#5a6a9a"), rgb)
    if P == "noite":
        g = np.random.default_rng(419)
        for _ in range(26):
            x, y = int(300 + g.random() * 200), int(128 + g.random() * 50)
            extra[y, x] = hexa("#d8ff7a") * (0.8 + g.random() * 0.8)
            rgb[y, x] = hexa("#e8ff9a")
        rgb *= 0.9
    return rgb.astype(np.float32), extra


def janelas() -> tuple[Camada, Camada, np.ndarray]:
    """Os dois janelões em arco: aduelas de pedra com fecho, vão recuado, caixilho de madeira com mainel e travessa,
    vidraça de retângulos de chumbo, a folha de baixo do primeiro aberta para dentro, peitoris com vasos e a hera.
    Devolve (albedo, emissivo, transmissão 0..1 para a luz no assoalho)."""
    c, e = Camada(), Camada()
    trans = np.zeros((H, W), np.float32)
    rgb, extra = vista()
    nf = ruido(31, 2)
    for i, (x0, y0, x1, y1) in enumerate(JANELAS):
        cx, rr = (x0 + x1) / 2, (x1 - x0) / 2
        cyA = y0 + rr

        def dentro(f=0.0):
            arco = (Y < cyA) & (np.hypot(X + 0.5 - cx, Y + 0.5 - cyA) <= rr - f)
            reto = (Y >= cyA) & (X >= x0 + f) & (X < x1 - f) & (Y < y1 - max(f, 0))
            return arco | reto

        vao = dentro(0)
        fora = dentro(-7) & ~vao & (Y < y1)
        ang = np.arctan2(Y - cyA, X - cx)
        bloco = np.where(Y < cyA, np.floor((ang + math.pi) / (math.pi / 9)), 20 + np.floor((Y - cyA) / 8))
        hb = hash2(bloco, X > cx, 32 + i)
        ta = 0.5 + 0.2 * hb + 0.12 * (X < cx) + 0.06 * (nf - 0.5)
        junta = np.where(Y < cyA, np.abs(((ang + math.pi) % (math.pi / 9))) < 0.035, ((Y - cyA) % 8) < 1)
        c.r(fora, clip(ta - 0.3 * junta), PEDRA)
        c.m(fora & ~np.roll(fora, 1, 0), "#a89a80", 0.6)
        c.m(fora & ~np.roll(fora, 1, 1), "#90826e", 0.5)
        fecho = rect(cx - 5, y0 - 9, cx + 5, y0 + 3) & ~vao
        c.r(fecho, clip(0.66 + 0.15 * (X < cx - 3) - 0.2 * (X > cx + 3) + 0.06 * (nf - 0.5)), PEDRA)
        c.m(rect(cx - 2, y0 - 6, cx + 2, y0 - 2) & ~vao, "#4e463e")          # rosácea entalhada no fecho
        c.p(cx, y0 - 4, "#90826e")
        # Vão recuado: intradorso (a espessura da parede), o lado direito em sombra.
        revel = vao & ~dentro(4)
        c.r(revel, np.where(X > cx, 0.18, 0.42) + 0.06 * nf, CAL)
        # Caixilho de madeira, mainel e travessa.
        vid = dentro(4)
        quadro = vid & ~dentro(6)
        mainel = vid & (np.abs(X + 0.5 - cx) < 1.6)
        trav = vid & (np.abs(Y + 0.5 - TRAVESSA_Y) < 1.6)
        mad = quadro | mainel | trav
        c.r(mad, clip(0.45 + 0.25 * (~np.roll(mad, 1, 0)) - 0.2 * (~np.roll(mad, -1, 1)) + 0.06 * (nf - 0.5)), CARVALHO)
        aberta = (i == 0) & vid & ~mad & (X > cx + 1) & (Y > TRAVESSA_Y + 1)
        chumbo = vid & ~mad & ~aberta & ((((X - x0 - 2) % 9) < 1) | (((Y - y0) % 12) < 1))
        vidro = vid & ~mad & ~chumbo & ~aberta
        c.m(chumbo, "#18181c")
        cel = hash2(np.floor((X - x0 - 2) / 9), np.floor((Y - y0) / 12), 33 + i)
        transp = 0.66 + 0.28 * cel
        tint = np.where((cel > 0.86)[:, :, None], hexa("#d8f0c8"), np.where((cel < 0.1)[:, :, None], hexa("#c8dcf0"), 1.0))
        reflexo = 0.08 * ((((X - x0 - 2) % 9) == 1) & (((Y - y0) % 12) < 4))           # canto do vidro soprado
        e.c[vidro, :3] = (rgb * transp[:, :, None] * tint + reflexo[:, :, None])[vidro]
        e.c[vidro, 3] = 1.0
        e.c[aberta, :3] = rgb[aberta] * 1.04
        e.c[aberta, 3] = 1.0
        ext = (vidro | aberta)
        e.c[ext, :3] += extra[ext]
        c.m(ext, "#000000")
        trans += vidro * transp + aberta * 1.0 + chumbo * 0.12
        # Folha aberta para dentro (janelão 1): caixilho, chumbo apertado em perspectiva e o vidro refletindo a sala.
        if i == 0:
            fol = poly([(x1 - 4, TRAVESSA_Y + 2), (x1 + 9, TRAVESSA_Y - 2), (x1 + 9, y1 + 3), (x1 - 4, y1 - 4)])
            fol_in = poly([(x1 - 2, TRAVESSA_Y + 4), (x1 + 7, TRAVESSA_Y + 1), (x1 + 7, y1 + 1), (x1 - 2, y1 - 6)])
            c.r(fol & ~fol_in, clip(0.5 + 0.25 * (X > x1 + 6) + 0.05 * (nf - 0.5)), CARVALHO)
            c.r(fol_in, clip(0.32 + 0.06 * (Y - TRAVESSA_Y) / 60 + 0.18 * (X > x1 + 4) + 0.1 * cel), rampa(["#2a3440", "#3e4c5a", "#566a7a", "#7a90a0", "#a8bcc8"]))
            c.m(fol_in & ((((X - x1) * 2.5) % 7) < 1.2), "#18181c")
            c.m(fol_in & (((Y - y0 + (X - x1) * 0.3) % 10) < 1), "#18181c")
            c.r(rect(x1 + 6, 156, x1 + 9, 160), 0.6, LATAO)                      # tranqueta
        # Peitoril de pedra com a pingadeira.
        c.r(rect(x0 - 8, y1, x1 + 8, y1 + 4), clip(0.66 - 0.12 * (Y - y1) + 0.06 * (nf - 0.5)), PEDRA)
        c.m(rect(x0 - 8, y1, x1 + 8, y1 + 1), "#b0a088", 0.6)
        c.m(rect(x0 - 6, y1 + 4, x1 + 6, y1 + 6), "#000000", 0.55)
    # Vaso de gerânios no peitoril do primeiro e de alecrim com um frasco no do segundo.
    x0, y1 = JANELAS[0][0], JANELAS[0][3]
    vaso = poly([(x0 + 3, y1 - 9), (x0 + 17, y1 - 9), (x0 + 15, y1), (x0 + 5, y1)])
    c.r(vaso, clip(0.62 - 0.5 * (X - x0 - 3) / 14 + 0.1 * (Y < y1 - 7)), TERRA)
    c.r(rect(x0 + 2, y1 - 11, x0 + 18, y1 - 8), clip(0.7 - 0.4 * (X - x0 - 2) / 16 + 0.2 * (Y == y1 - 11)), TERRA)
    g = np.random.default_rng(34)
    for _ in range(26):
        lx, ly = x0 + 10 + g.normal(0, 4.5), y1 - 13 - abs(g.normal(0, 4))
        c.r(elip(lx, ly, 2.2, 1.6), clip(0.45 + 0.3 * g.random() + 0.2 * (Y < ly)), FOLHA)
    for _ in range(9):
        fx_, fy_ = x0 + 10 + g.normal(0, 4), y1 - 17 - abs(g.normal(0, 3))
        c.m(elip(fx_, fy_, 1.4, 1.2), "#b02a2a")
        c.p(fx_ - 0.5, fy_ - 0.5, "#f05a4a")
    x0b, x1b, y1b = JANELAS[1][0], JANELAS[1][2], JANELAS[1][3]
    tubo(c, [(x0b + 10, y1b - 1), (x0b + 10, y1b - 7)], 3.4, TERRA, r1=2.8)
    for k in range(9):
        a = -math.pi / 2 + (k - 4) * 0.3
        c.m(traco([(x0b + 10, y1b - 8), (x0b + 10 + math.cos(a) * 9, y1b - 8 + math.sin(a) * 9)]), "#2e4a28")
        c.p(x0b + 10 + math.cos(a) * 9, y1b - 8 + math.sin(a) * 9, "#6a8a4a")
    tubo(c, [(x1b - 12, y1b - 1), (x1b - 12, y1b - 8)], 2.6, rampa(["#0c1a14", "#183026", "#26483a", "#386450", "#56846c"]), base=0.05)
    tubo(c, [(x1b - 12, y1b - 9), (x1b - 12, y1b - 12)], 1.0, rampa(["#0c1a14", "#183026", "#26483a", "#386450", "#56846c"]))
    c.p(x1b - 12, y1b - 13, "#7a5a30")
    # Hera subindo pela pedra do segundo janelão.
    g = np.random.default_rng(35)
    for ramo in range(4):
        x, y = x1b + 6 + ramo % 2 * 2, y1b - 2 - ramo * 6
        ang = -math.pi / 2 - 0.1
        for k in range(70 - ramo * 10):
            ang += g.normal(0, 0.22) - 0.012 * (x - (x1b + 4))
            nx_, ny_ = x + math.cos(ang) * 1.2, y + math.sin(ang) * 1.2
            c.m(traco([(x, y), (nx_, ny_)]), "#2a3a1e")
            x, y = nx_, ny_
            if k % 3 == 0:
                lado = 1 if (k // 3) % 2 else -1
                c.r(elip(x + lado * 2, y, 1.8, 1.3), clip(0.4 + 0.35 * g.random()), FOLHA)
    return c, e, trans


# ─────────────────────────────── Lado esquerdo (calmo) ───────────────────────────────
def espaldar() -> Camada:
    """Espaldar de freixo: dois montantes com remate torneado, catorze degraus redondos gastos no meio, cantoneiras de
    ferro na parede e uma toalha jogada num degrau."""
    c = Camada()
    x0, x1 = 22, 98
    veio = ruido(41, 1, 12)
    for xp in (x0, x1 - 6):
        mt = rect(xp, 58, xp + 6, CHAO_Y + 2)
        c.r(mt, clip(0.5 + 0.28 * (X == xp + 1) + 0.12 * (X == xp + 2) - 0.3 * (X == xp + 5) + 0.12 * (veio - 0.5)), FREIXO)
        c.m(mt & (X == xp), "#22160c", 0.6)
        esfera(c, xp + 3, 54, 3.4, FREIXO)
        c.r(rect(xp - 1, 57, xp + 7, 59), 0.55, FREIXO)
        for yb in (84, 186):
            c.r(rect(xp - 2, yb, xp + 8, yb + 4), clip(0.45 + 0.25 * (Y == yb)), FERRO)
            rebite(c, xp - 1, yb + 1, FERRO)
            rebite(c, xp + 6, yb + 1, FERRO)
        c.r(rect(xp - 1, CHAO_Y - 1, xp + 7, CHAO_Y + 3), 0.3, FERRO)
    for k, y in enumerate(range(66, 208, 10)):
        m_ = tubo(c, [(x0 + 6, y), (x1 - 6, y)], 1.7, FREIXO)
        gasto = m_ & (np.abs(X - (x0 + x1) / 2) < 16 + 4 * math.sin(k)) & (Y < y)
        c.m(gasto, "#ecd09a", 0.35)
        c.m(rect(x0 + 6, y + 2, x1 - 6, y + 3), "#1a1008", 0.35)
    # Toalha de linho jogada sobre o sétimo degrau: a aba de trás curta, a da frente comprida, listras e franja.
    yt = 126
    for (xa_, xb_, comp, k0) in ((46, 64, 13, 0.35), (44, 62, 24, 0.6)):
        bx = [xa_ + 0.4 * math.sin(yy * 0.3) for yy in range(yt, yt + comp)]
        tw = rect(xa_, yt - 2, xb_, yt + comp) & (X >= xa_ + 0.6 * np.sin(Y * 0.35)) & (X < xb_ + 0.6 * np.sin(Y * 0.3 + 1))
        dobra = np.sin((X - xa_) / (xb_ - xa_) * math.pi * 3 + 0.4)
        c.r(tw, clip(k0 + 0.16 * dobra - 0.006 * (Y - yt) + 0.15 * (Y < yt)), LINHO)
        if comp > 20:
            for yl in (yt + comp - 8, yt + comp - 5):
                c.m(tw & (np.abs(Y - yl) < 0.8), "#8a2a20", 0.85)
            for xf in range(xa_, xb_, 2):
                c.m(traco([(xf, yt + comp), (xf, yt + comp + 2)]), "#c6c0ac", 0.8)
        del bx
    c.m(rect(44, yt - 2, 63, yt), "#e0dac4", 0.5)
    c.contornar("#0a0604", 0.55)
    return c


def muleta(c: Camada, xt, yt, xb, yb, cores=FREIXO) -> None:
    """Muleta axilar: almofada de couro estofada no alto, duas hastes de madeira curvada que se juntam num pé só, a
    manopla torneada com os parafusos de latão, a virola e a ponteira de couro."""
    jx, jy = xt + (xb - xt) * 0.62, yt + (yb - yt) * 0.62
    for s in (-1, 1):
        pts = [(xt + s * 6 + (jx - xt) * q + s * 2.2 * math.sin(q * math.pi) * (1 - q) - s * 6 * q, yt + 3 + (jy - yt - 3) * q)
               for q in np.linspace(0, 1, 9)]
        tubo(c, pts, 1.05, cores)
    tubo(c, [(jx, jy - 1), (xb, yb - 4)], 1.35, cores)
    c.r(rect(jx - 2, jy - 2, jx + 2.5, jy + 1), clip(0.7 + 0.2 * (X < jx)), LATAO)
    for yy in np.arange(jy + 6, yb - 8, 7):                                     # furos de regulagem
        c.p(jx + (xb - jx) * (yy - jy) / (yb - jy), yy, "#1a1008")
    c.r(rect(xb - 1.8, yb - 7, xb + 2.2, yb - 4), clip(0.65 + 0.2 * (X < xb)), LATAO)
    tubo(c, [(xb, yb - 4), (xb, yb)], 2.0, COURO)
    hy = yt + (jy - yt) * 0.55
    hx = xt + (jx - xt) * 0.55
    w = 6 * (1 - 0.55) + 1.2
    tubo(c, [(hx - w, hy), (hx + w, hy)], 1.4, CARVALHO)
    for s in (-1, 1):
        c.p(hx + s * (w + 0.8), hy, "#e6c066")
    pad = [(xt - 7, yt + 1.5), (xt - 3, yt), (xt + 3, yt), (xt + 7, yt + 1.5)]
    tubo(c, pad, 2.4, COURO_C)
    for k in range(-5, 6, 2):
        c.p(xt + k, yt + 2.5, "#3a2412", 0.8)
    c.p(xt - 2, yt - 1, "#e0b080", 0.7)


def bengala(c: Camada, x, yt, yb, cores, castao=False) -> None:
    """Bengala: cabo em gancho (ou castão de latão), fuste e ponteira com virola."""
    if castao:
        tubo(c, [(x, yt + 3), (x, yb - 3)], 1.0, cores)
        esfera(c, x, yt + 1.5, 2.4, LATAO)
        c.r(rect(x - 1.6, yt + 3, x + 1.6, yt + 5), 0.7, LATAO)
    else:
        pts = [(x + 4 - 4 * math.cos(a), yt + 4 - 4 * math.sin(a)) for a in np.linspace(0, math.pi, 9)]
        tubo(c, pts + [(x + 8, yt + 7)], 1.15, cores)
        tubo(c, [(x, yt + 4), (x, yb - 3)], 1.05, cores)
    c.r(rect(x - 1.4, yb - 3, x + 1.6, yb), clip(0.6 + 0.2 * (X < x)), LATAO)


def cabideiro() -> Camada:
    """Suporte de carvalho no chão para muletas e bengalas: calha das ponteiras com divisórias, dois montantes com
    remate, travessa com recortes onde as muletas encostam; três muletas e três bengalas (uma com castão)."""
    c = Camada()
    xa, xb = 110, 172
    veio = ruido(42, 1, 10)
    for xp in (xa, xb):
        mt = rect(xp - 2, 150, xp + 2, 238)
        c.r(mt, clip(0.48 + 0.28 * (X == xp - 1) - 0.25 * (X == xp + 1) + 0.12 * (veio - 0.5)), CARVALHO)
        esfera(c, xp, 148, 2.8, CARVALHO)
        c.r(poly([(xp - 7, 235), (xp + 7, 235), (xp + 8, 240), (xp - 8, 240)]), clip(0.5 + 0.3 * (Y < 236)), CARVALHO)
    trav = rect(xa - 2, 156, xb + 2, 161)
    c.r(trav, clip(0.55 + 0.3 * (Y == 156) - 0.25 * (Y == 160) + 0.1 * (veio - 0.5)), CARVALHO)
    calha = rect(xa - 2, 226, xb + 2, 235)
    c.r(calha, clip(0.42 + 0.25 * (Y == 226) - 0.02 * (Y - 226) + 0.08 * (veio - 0.5)), CARVALHO)
    c.m(rect(xa + 1, 227, xb - 1, 229), "#140c06", 0.75)
    for xd in range(xa + 8, xb - 4, 10):
        c.m(rect(xd, 229, xd + 1, 235), "#22160c", 0.6)
    # Bengalas (atrás das muletas).
    bengala(c, 121, 126, 229, MADEIRA)
    bengala(c, 150, 120, 229, rampa(["#1a0a08", "#2e120c", "#461c12", "#5e2a1a", "#783a24", "#90502e"]))
    bengala(c, 165, 132, 229, CARVALHO, castao=True)
    # Muletas.
    muleta(c, 128, 102, 131, 229)
    muleta(c, 143, 96, 142, 229, CARVALHO)
    muleta(c, 158, 104, 155, 229)
    # Travessa da frente (prende as muletas) por cima.
    c.r(rect(xa - 2, 188, xb + 2, 191), clip(0.5 + 0.3 * (Y == 188) - 0.2 * (Y == 190) + 0.08 * (veio - 0.5)), CARVALHO)
    for xe in (xa, xb):
        rebite(c, xe - 1, 189, LATAO)
    c.contornar("#0a0604", 0.5)
    return c


def colchonetes() -> Camada:
    """Três colchonetes de palha forrados de lona listrada empilhados (botões do capitonê, vivo de cordão, palha
    escapando das costuras) e um quarto enrolado por cima, amarrado com corda; a cesta de vime com as bolas."""
    c = Camada()
    nf = ruido(43, 2)
    x0, x1 = 6, 104
    for k in range(3):
        yt = 238 + k * 8
        off = (k % 2) * 3 - 1
        fr = poly([(x0 + off, yt), (x1 + off, yt), (x1 + off + 1, yt + 8), (x0 + off - 1, yt + 8)])
        lista = (((X - x0) // 4) % 3) == 0
        tf = 0.48 + 0.18 * np.sin((Y - yt) / 8 * math.pi) - 0.15 * (Y > yt + 6) + 0.05 * (nf - 0.5)
        c.r(fr, clip(tf), LONA)
        c.r(fr & lista, clip(tf - 0.05), LISTRA, a=0.55)
        c.m(fr & (np.abs(X - x0 - off - 1) < 1.2), "#22201a", 0.5)                 # a ponta arredondada em sombra
        c.m(fr & (np.abs(X - x1 - off + 1) < 1.2), "#22201a", 0.6)
        for bx in range(x0 + off + 8, x1 + off - 4, 12):
            c.p(bx, yt + 4, "#22201a")
            c.p(bx + 1, yt + 3, "#c2b496", 0.6)
        c.m(fr & (Y == yt), "#d8ccae", 0.5)
        c.m(fr & (Y == yt + 7), "#1a1810", 0.6)
        g = np.random.default_rng(44 + k)
        for _ in range(9):
            px_ = x0 + off + g.random() * (x1 - x0)
            py_ = yt + 7.5
            c.m(traco([(px_, py_), (px_ + g.uniform(-3, 3), py_ + g.uniform(0.5, 2.5))]), "#c8a856")
    # O de cima mostra a face superior (em perspectiva) com os botões.
    topo = poly([(x0 + 3, 232), (x1 - 3, 232), (x1 - 1, 238), (x0 + 1, 238)])
    c.r(topo, clip(0.62 + 0.08 * (nf - 0.5) - 0.04 * (Y - 232)), LONA)
    c.r(topo & ((((X - x0) // 4) % 3) == 0), 0.6, LISTRA, a=0.55)
    for bx in range(x0 + 10, x1 - 6, 12):
        c.p(bx, 235, "#3a3428")
    # Rolo de colchonete amarrado.
    tubo(c, [(16, 226), (78, 226)], 6.2, LONA)
    c.r(elip(79, 226, 3, 6.2), clip(0.45 + 0.1 * np.sin(np.hypot(X - 79, (Y - 226) / 2) * 3)), PALHA)
    c.m(elip(79, 226, 3, 6.2) & (np.abs(np.hypot((X - 79) * 2, Y - 226) - 3.5) < 0.6), "#5a4a2e")
    c.m(elip(79, 226, 0.8, 1.6), "#3a2a16")
    for xc in (30, 62):
        tubo(c, [(xc, 219.5), (xc + 1, 232.5)], 0.8, CORDA)
    for k in range(18, 78, 5):
        c.p(k, 223, "#2a405a", 0.7)
    # Cesta de vime com três bolas de couro.
    cx, yb = 196, 252
    for k, (bx, by, r) in enumerate(((189, 236, 5.5), (200, 234, 6), (195, 230, 5))):
        esfera(c, bx, by, r, COURO)
        c.m(elip(bx, by, r, r) & (np.abs(X - bx + (Y - by) * 0.4) < 0.5), "#1e0c06", 0.7)
    cesta = poly([(cx - 15, 236), (cx + 15, 236), (cx + 12, yb), (cx - 12, yb)])
    tr = (((X + (np.floor(Y / 2) % 2) * 2) % 4) < 2)
    c.r(cesta, clip(0.45 + 0.2 * tr - 0.25 * (X > cx + 8) + 0.1 * (X < cx - 9) - 0.008 * (Y - 236)), VIME)
    c.m(cesta & ((Y % 2) == 0), "#3a2a12", 0.3)
    tubo(c, [(cx - 15.5, 236), (cx + 15.5, 236)], 1.4, VIME)
    c.contornar("#0a0604", 0.5)
    return c


def orteses() -> Camada:
    """Régua de cabides de carvalho com as órteses e talas: tala de Thomas (anel de couro e duas hastes de ferro com
    as faixas), joelheira articulada, tala de punho com correias, colar cervical; e a prateleira de baixo com rolos de
    atadura, pote de unguento e a bota com estribo."""
    c = Camada()
    nf = ruido(45, 2)
    x0, x1 = 176, 252
    regua = rect(x0, 68, x1, 73)
    c.r(regua, clip(0.55 + 0.3 * (Y == 68) - 0.3 * (Y == 72) + 0.1 * (nf - 0.5)), CARVALHO)
    for xc in range(x0 + 8, x1, 18):
        tubo(c, [(xc, 71), (xc + 1, 75)], 1.0, CARVALHO)
        c.p(xc, 70, "#cca068")
    for xs in (x0 + 2, x1 - 4):
        rebite(c, xs, 70, FERRO)
    # Tala de Thomas.
    tx = 186
    anel = elip(tx, 84, 8, 5.5) & ~elip(tx, 84.5, 5.4, 3.4)
    c.r(anel, clip(0.5 - 0.3 * (Y - 84) / 5.5 - 0.2 * (X - tx) / 8 + 0.05 * (nf - 0.5)), COURO)
    c.m(anel & (((np.arctan2(Y - 84, X - tx) * 6) % 1) < 0.18), "#1e0c06", 0.6)
    for s in (-1, 1):
        tubo(c, [(tx + s * 6.5, 87), (tx + s * 3.2, 154)], 0.8, FERRO)
    tubo(c, [(tx - 3.2, 154), (tx, 158), (tx + 3.2, 154)], 0.8, FERRO)
    for yy in range(98, 148, 11):
        w = 6.2 - (yy - 87) * 0.05
        fa = rect(tx - w, yy, tx + w, yy + 5)
        c.r(fa, clip(0.55 + 0.15 * (Y == yy) - 0.2 * (Y == yy + 4) + 0.08 * np.sin(X)), LINHO)
        c.m(fa & (X == int(tx + w - 1)), "#c8983c", 0.8)
    tubo(c, [(tx, 158), (tx + 1, 164)], 0.9, COURO)
    # Joelheira articulada: braçadeiras de couro, hastes de ferro, dobradiça de latão e correias com fivela.
    jx = 212
    for s in (-1, 1):
        tubo(c, [(jx + s * 8, 80), (jx + s * 8, 121)], 0.9, FERRO)
    for (yc, w, alt) in ((84, 9, 7), (113, 8, 6)):
        arco = [(jx + w * math.cos(a), yc + 2.6 * math.sin(a)) for a in np.linspace(math.pi, 0, 11)]
        br = tubo(c, [(x_, y_ + alt / 2) for (x_, y_) in arco], alt / 2, COURO_C, luz=(-0.6, -0.8))
        c.m(br & (np.abs(Y - yc - alt / 2 - 2.6 * np.sin(np.arccos(np.clip((X - jx) / w, -1, 1)))) < 0.5) & ((X % 2) == 0), "#3a2412", 0.8)
        tubo(c, [(jx - w + 1, yc + alt + 2), (jx + w + 3, yc + alt + 1)], 0.8, COURO)        # correia
        c.r(rect(jx + w, yc + alt - 0.5, jx + w + 3, yc + alt + 3), 0.75, LATAO)          # fivela
        c.m(rect(jx + w + 1, yc + alt + 0.5, jx + w + 2, yc + alt + 2), "#2a1a06")
    for s in (-1, 1):
        esfera(c, jx + s * 8, 101, 2.6, LATAO)
        c.p(jx + s * 8, 101, "#4e320e")
        c.p(jx + s * 8 - 1, 100, "#fff0b8")
    tubo(c, [(jx - 8, 80), (jx - 6, 74), (jx, 74)], 0.6, CORDA)
    # Tala de punho: tábua acolchoada pendurada por um cordão, duas correias.
    wx = 232
    tubo(c, [(wx, 75), (wx - 3, 80)], 0.5, CORDA)
    tubo(c, [(wx, 75), (wx + 3, 80)], 0.5, CORDA)
    tb = poly([(wx - 4, 80), (wx + 4, 80), (wx + 5, 106), (wx + 3, 110), (wx - 3, 110), (wx - 5, 106)])
    c.r(tb, clip(0.55 + 0.2 * (X < wx - 2) - 0.2 * (X > wx + 3)), FREIXO)
    c.r(tb & (X > wx - 3) & (X < wx + 3) & (Y > 82) & (Y < 108), clip(0.62 + 0.06 * np.sin(Y)), LINHO)
    for yy in (88, 100):
        c.r(rect(wx - 5, yy, wx + 6, yy + 3), clip(0.5 + 0.2 * (Y == yy)), COURO)
        c.r(rect(wx + 4, yy, wx + 6, yy + 3), 0.75, LATAO)
    # Colar cervical de couro com cadarço.
    cc = 246
    col = elip(cc, 84, 6, 8) & ~elip(cc, 84, 3.5, 5.5)
    c.r(col, clip(0.5 - 0.3 * (X - cc) / 6 - 0.15 * (Y - 84) / 8), COURO_C)
    for yy in range(78, 92, 3):
        c.p(cc + 5, yy, "#e0dac4")
    tubo(c, [(cc, 75), (cc, 77)], 0.6, CORDA)
    # Prateleira de baixo.
    ps = rect(x0, 140, x1, 143)
    c.r(ps, clip(0.55 + 0.3 * (Y == 140) - 0.3 * (Y == 142)), CARVALHO)
    c.m(rect(x0 + 2, 143, x1 - 2, 145), "#000000", 0.45)
    for xm in (x0 + 4, x1 - 6):
        tubo(c, [(xm, 143), (xm, 150), (xm + 4, 143)], 0.7, FERRO)
    for k, xr in enumerate((198, 205, 212)):                                   # rolos de atadura
        yr = 135 - (k == 1) * 0
        tubo(c, [(xr, 139), (xr, 131)], 3.0, LINHO)
        c.r(elip(xr, 131, 3, 1.1), 0.9, LINHO)
        c.p(xr, 131, "#767266")
    tubo(c, [(205, 128), (205, 124)], 3.0, LINHO)                              # um em cima dos outros
    c.r(elip(205, 124, 3, 1.1), 0.92, LINHO)
    tubo(c, [(221, 139), (221, 132)], 3.2, rampa(["#0c1a14", "#183026", "#26483a", "#386450", "#56846c"]))
    c.r(rect(218, 129, 225, 132), clip(0.6 + 0.2 * (Y == 129)), LATAO)
    # Bota com estribo e as hastes até a panturrilha.
    bx = 240
    bota = poly([(bx - 4, 126), (bx + 4, 126), (bx + 5, 134), (bx + 11, 135), (bx + 12, 139), (bx - 5, 139)])
    c.r(bota, clip(0.45 + 0.2 * (Y < 130) - 0.15 * (X > bx + 6) + 0.05 * (nf - 0.5)), COURO)
    c.m(bota & (Y == 138), "#0e0604")
    for s in (-1, 1):
        tubo(c, [(bx + s * 4.5, 136), (bx + s * 4.5, 112)], 0.7, FERRO)
    c.r(rect(bx - 6, 110, bx + 6, 115), clip(0.55 + 0.2 * (Y == 110)), COURO_C)
    for yy in (128, 131):
        c.p(bx + 1, yy, "#e0dac4")
    c.contornar("#0a0604", 0.5)
    return c


def roda_ombro() -> Camada:
    """Roda de ombro na parede: tábua de fundo, escala de graus pintada, roda de madeira com seis raios, aro de ferro,
    cubo de latão e a manopla."""
    c = Camada()
    cx, cy, r = 271, 98, 14
    c.r(rect(cx - 18, cy - 18, cx + 18, cy + 18), clip(0.4 + 0.12 * (ruido(46, 8, 1) - 0.5) + 0.2 * (Y == cy - 18) - 0.2 * (X == cx + 17)), CARVALHO)
    for k in range(0, 360, 15):
        a = math.radians(k)
        l = 3 if k % 45 == 0 else 1.6
        c.m(traco([(cx + math.cos(a) * 15.5, cy + math.sin(a) * 15.5), (cx + math.cos(a) * (15.5 + l), cy + math.sin(a) * (15.5 + l))]), "#e0c474", 0.8)
    aro = elip(cx, cy, r, r) & ~elip(cx, cy, r - 2.2, r - 2.2)
    c.r(aro, clip(0.5 - 0.35 * (X - cx) / r - 0.25 * (Y - cy) / r), FERRO)
    c.m(elip(cx, cy, r - 2.2, r - 2.2) & ~elip(cx, cy, r - 3.4, r - 3.4), "#744829")
    for k in range(6):
        a = k * math.pi / 3 + 0.3
        tubo(c, [(cx, cy), (cx + math.cos(a) * (r - 2.5), cy + math.sin(a) * (r - 2.5))], 1.0, FREIXO)
    esfera(c, cx, cy, 3.2, LATAO)
    a = 0.3 - math.pi / 3
    hx, hy = cx + math.cos(a) * (r - 1), cy + math.sin(a) * (r - 1)
    tubo(c, [(hx, hy), (hx + 3, hy - 3)], 1.6, CARVALHO)
    esfera(c, hx + 3.5, hy - 3.5, 1.8, CARVALHO)
    c.contornar("#0a0604", 0.5)
    return c


def halteres(c: Camada | None = None) -> Camada:
    """Estante de halteres de ferro: dois cavaletes de carvalho, duas tábuas com encaixes, halteres de bolas (três
    pequenos, dois grandes), discos encostados e um par de maças de ginástica no chão."""
    c = Camada() if c is None else c
    nf = ruido(47, 2)
    for xp in (238, 288):
        perna = poly([(xp - 3, 198), (xp + 1, 198), (xp + 3, 236), (xp - 5, 236)])
        c.r(perna, clip(0.45 + 0.25 * (X < xp - 2) - 0.2 * (X > xp) + 0.08 * (nf - 0.5)), CARVALHO)
    for (yt, dx) in ((204, 0), (220, 0)):
        tab = rect(234, yt, 294, yt + 3)
        c.r(tab, clip(0.55 + 0.3 * (Y == yt) - 0.3 * (Y == yt + 2)), CARVALHO)
        c.m(rect(236, yt + 3, 292, yt + 5), "#000000", 0.45)
    for k, xh in enumerate((242, 258, 274)):
        tubo(c, [(xh, 202), (xh + 12, 202)], 0.9, FERRO)
        esfera(c, xh, 201.5, 2.7, FERRO)
        esfera(c, xh + 12, 201.5, 2.7, FERRO)
    for k, xh in enumerate((240, 266)):
        tubo(c, [(xh, 217), (xh + 20, 217)], 1.1, FERRO)
        esfera(c, xh + 1, 216, 4.2, FERRO)
        esfera(c, xh + 19, 216, 4.2, FERRO)
        c.m(rect(xh + 8, 216, xh + 12, 218), "#5c381f", 0.8)                    # empunhadura de couro
    # Discos de ferro encostados no cavalete (de lado, quase de perfil).
    for k, (dx_, dy_, rx_, ry_) in enumerate(((228, 225, 3.6, 10), (224, 228, 3.0, 7.5))):
        dm = elip(dx_, dy_, rx_, ry_)
        c.r(dm, clip(0.45 - 0.3 * (X - dx_) / rx_ - 0.15 * (Y - dy_) / ry_), FERRO)
        c.m(elip(dx_ - 0.6, dy_, rx_ * 0.4, ry_ * 0.25), "#09090c")
        c.m(dm & ~elip(dx_, dy_, rx_ - 1, ry_ - 1) & (X < dx_), "#60606c", 0.6)
    # Maças de ginástica no chão (deitadas).
    for k, (mx, my) in enumerate(((244, 246), (262, 249))):
        tubo(c, [(mx, my), (mx + 10, my - 1.5)], 1.0, FREIXO)
        tubo(c, [(mx + 10, my - 1.5), (mx + 20, my - 3)], 2.8, FREIXO, r1=3.4)
        esfera(c, mx, my, 1.4, FREIXO)
        c.m(rect(mx + 9, my - 4, mx + 11, my + 2) & (np.abs(Y - (my - 1.5)) < 2), "#7a2418", 0.7)
    c.contornar("#060404", 0.5)
    return c


# ─────────────────────────────── Centro e direita ───────────────────────────────
def polias() -> Camada:
    """Torre de polias entre os janelões: montantes de carvalho chanfrados com esquadros de ferro, viga de cima,
    duas roldanas de latão; a coluna de contrapesos com guias, a corda até o estribo, o peso de sino e a tornozeleira."""
    c = Camada()
    veio = ruido(48, 1, 14)
    for xp in (366, 428):
        mt = rect(xp, 84, xp + 6, CHAO_Y + 3)
        c.r(mt, clip(0.5 + 0.28 * (X == xp + 1) - 0.3 * (X == xp + 5) + 0.12 * (veio - 0.5)), CARVALHO)
        c.m(mt & (X == xp), "#22160c", 0.6)
        for yb in (100, 190):
            c.r(rect(xp - 2, yb, xp + 8, yb + 3), clip(0.45 + 0.25 * (Y == yb)), FERRO)
        c.r(rect(xp - 2, CHAO_Y - 2, xp + 8, CHAO_Y + 3), clip(0.5 + 0.25 * (Y == CHAO_Y - 2)), CARVALHO)
    vg = rect(360, 78, 440, 86)
    c.r(vg, clip(0.52 + 0.3 * (Y == 78) + 0.1 * (Y == 79) - 0.3 * (Y == 85) + 0.12 * (veio - 0.5)), CARVALHO)
    for xe in (360, 438):
        c.r(rect(xe, 76, xe + 2, 88), 0.62, CARVALHO)
    for k in range(364, 438, 6):
        c.p(k, 82, "#4a321e")
    for (px_, lado) in ((384, -1), (416, 1)):
        tubo(c, [(px_, 86), (px_, 90)], 0.8, FERRO)
        c.r(rect(px_ - 5, 89, px_ + 5, 92), 0.45, FERRO)
        esfera(c, px_, 96, 5.2, LATAO)
        c.m(elip(px_, 96, 5.2, 5.2) & (np.abs(np.hypot(X + 0.5 - px_, Y + 0.5 - 96) - 3.6) < 0.5), "#4e320e", 0.8)
        c.p(px_, 96, "#2a1a06")
    # Contrapesos na guia (esquerda).
    for xg in (373, 393):
        tubo(c, [(xg, 150), (xg, 210)], 0.6, FERRO)
    for k in range(8):
        yp = 180 + k * 4
        pl = rect(374, yp, 393, yp + 3.6)
        c.r(pl, clip(0.45 + 0.3 * (Y == yp) - 0.25 * (Y >= yp + 3) - 0.15 * (X > 390)), FERRO)
        c.p(390, yp + 1.5, "#cca068")
    c.r(rect(380, 176, 387, 180), 0.55, FERRO)
    tubo(c, [(384, 191), (395, 191)], 0.5, LATAO)                                 # pino seletor
    tubo(c, [(379, 96), (379, 176)], 0.6, CORDA)
    tubo(c, [(389, 96), (389, 138)], 0.6, CORDA)
    # Estribo de madeira (pegador).
    tubo(c, [(389, 138), (385, 142), (393, 142), (389, 138)], 0.5, CORDA)
    tubo(c, [(383, 143), (395, 143)], 1.4, FREIXO)
    # Roldana da direita: peso de sino e a tornozeleira.
    tubo(c, [(411, 96), (411, 158)], 0.6, CORDA)
    sino = poly([(408, 158), (414, 158), (417, 170), (405, 170)])
    c.r(sino, clip(0.55 - 0.35 * (X - 411) / 6 + 0.12 * (Y < 160)), FERRO)
    c.r(rect(404, 169, 418, 172), clip(0.4 + 0.25 * (Y == 169)), FERRO)
    tubo(c, [(421, 96), (421, 186)], 0.6, CORDA)
    tz = rect(416, 186, 426, 194)
    c.r(tz, clip(0.48 + 0.2 * (Y == 186) - 0.2 * (Y == 193) + 0.06 * np.sin(X * 2)), COURO_C)
    c.r(rect(424, 188, 427, 192), 0.75, LATAO)
    c.m(tz & (np.abs(Y - 190) < 0.5) & (X % 2 == 0), "#3a2412")
    c.contornar("#0a0604", 0.5)
    return c


def palmeira() -> Camada:
    """Palmeira num vaso de terracota com friso e manchas de água; as palmas com folíolos."""
    c = Camada()
    cx, yb = 518, 228
    vaso = poly([(cx - 11, yb - 18), (cx + 11, yb - 18), (cx + 8, yb), (cx - 8, yb)])
    c.r(vaso, clip(0.66 - 0.55 * (X - cx + 11) / 22 + 0.06 * (ruido(49, 2) - 0.5)), TERRA)
    c.r(rect(cx - 13, yb - 22, cx + 13, yb - 17), clip(0.72 - 0.5 * (X - cx + 13) / 26 + 0.2 * (Y == yb - 22)), TERRA)
    c.m(vaso & (np.abs(Y - (yb - 10)) < 1), "#3a160c", 0.6)
    c.m(vaso & (ruido(50, 3, 1) > 0.72) & (Y > yb - 8), "#e0d0b0", 0.25)
    c.r(elip(cx, yb - 21, 11, 1.6), 0.2, rampa(["#1a120a", "#2a1e12", "#3a2a1a"]))
    g = np.random.default_rng(51)
    for k in range(8):
        ang = -math.pi / 2 + (k - 3.5) * 0.36 + g.normal(0, 0.06)
        comp = 30 + g.random() * 14
        pts = []
        x, y = cx, yb - 22
        for s in np.linspace(0, 1, 14):
            a = ang + s * 0.9 * (1 if math.cos(ang) > 0 else -1) * s
            x = cx + math.cos(ang) * comp * s + math.cos(ang) * s * s * 4
            y = yb - 22 + math.sin(ang) * comp * s + 18 * s * s
            pts.append((x, y))
        tubo(c, pts, 0.6, FOLHA, base=0.1)
        for j in range(2, len(pts) - 1):
            px_, py_ = pts[j]
            dx, dy = pts[j + 1][0] - px_, pts[j + 1][1] - py_
            n = math.hypot(dx, dy) or 1
            nx, ny = -dy / n, dx / n
            l = 5 * (1 - j / len(pts)) + 2
            for s in (-1, 1):
                c.r(traco([(px_, py_), (px_ + s * nx * l + dx * 0.6, py_ + s * ny * l + dy * 0.6 + 1.2)]),
                    clip(0.4 + 0.35 * (s * nx < 0) + 0.12 * g.random() - 0.1 * (k % 2)), FOLHA)
    c.contornar("#04100a", 0.5)
    return c


def escada() -> tuple[Camada, Camada]:
    """Escada de canto para o treino de marcha: banzo de carvalho em dente de serra com parafusos, degraus de freixo
    com ranhuras antiderrapantes e o bocel gasto, o patamar, corrimão da frente em postes torneados e o da parede em
    mãos de ferro. Devolve (corrimão da parede, escada)."""
    tras, c = Camada(), Camada()
    nf = ruido(52, 2)
    veio = ruido(53, 12, 1)
    base, x0, passo, alt, n = 232, 524, 13, 9, 4
    plat = x0 + passo * n
    topo_p = base - alt * n
    # Corrimão da parede (atrás).
    pts = [(x0 - 2, base - alt - 34 - 6), (plat - 2, topo_p - 34 - 6), (W + 2, topo_p - 34 - 6)]
    tubo(tras, pts, 1.1, FREIXO)
    for xm in (x0 + 8, x0 + 34, plat + 10, plat + 40):
        yy = topo_p - 40 + max(0, plat - xm) * alt / passo
        tubo(tras, [(xm, yy + 1), (xm, yy + 6), (xm + 3, yy + 7)], 0.6, FERRO)
    # Pisos (vistos de cima, recuando para a parede) e espelhos (vistos de lado, pela esquerda).
    for k in range(n + 1):
        xa = x0 + passo * k
        xb = plat if k < n else W + 2
        if k == n:
            xa = plat
        yt = base - alt * (k + 1) if k < n else topo_p
        if k < n:
            xb = xa + passo
        piso = poly([(xa, yt), (xb, yt), (xb - 3, yt - 6), (xa - 3, yt - 6)])
        gasto = np.exp(-((X - (xa + xb) / 2) / 5) ** 2) * 0.15
        c.r(piso, clip(0.62 + 0.1 * (veio - 0.5) + gasto - 0.03 * (yt - Y)), FREIXO)
        c.m(piso & (((Y - yt) % 2) == 0) & (Y < yt - 1), "#543c20", 0.35)
        c.m(piso & (Y == yt), "#ecd09a", 0.7)
        c.m(piso & (np.abs(Y - (yt - 3)) < 1) & (X > xa) & (X < xb - 4), "#4e2412", 0.55)   # tira de couro
        c.m(rect(xa - 3, yt, xb, yt + 1), "#22160c", 0.6)                                 # sombra do bocel
        if k < n:
            esp = poly([(xa, yt), (xa - 3, yt - 6), (xa - 3, yt - 6 + alt), (xa, yt + alt)])
            c.r(esp, clip(0.36 + 0.06 * (nf - 0.5)), CARVALHO)
    # Banzo da frente: dente de serra até o chão.
    perf = [(x0, base)]
    for k in range(n):
        perf += [(x0 + passo * k, base - alt * (k + 1)), (x0 + passo * (k + 1), base - alt * (k + 1))]
    perf += [(W + 2, topo_p), (W + 2, base)]
    banzo = poly(perf)
    tb = 0.42 + 0.14 * (veio - 0.5) + 0.05 * (nf - 0.5) - 0.12 * (Y > base - 3)
    c.r(banzo, clip(tb), CARVALHO)
    borda = banzo & ~np.roll(banzo, 1, 0)
    c.m(borda, "#cca068", 0.55)
    c.m(banzo & np.roll(borda, 1, 0), "#b48652", 0.3)
    for k in range(n):
        for dx in (3, 9):
            rebite(c, x0 + passo * k + dx, base - alt * (k + 1) + 4, FERRO)
    for xr in range(plat + 8, W, 14):
        rebite(c, xr, topo_p + 4, FERRO)
    c.m(rect(plat + 6, topo_p + 10, W, topo_p + 12), "#22160c", 0.5)              # travessa do banzo
    c.m(rect(plat + 6, topo_p + 12, W, base - 2) & (((X - plat) % 16) < 1), "#22160c", 0.4)
    # Corrimão da frente: postes torneados e o corrimão com as pontas de latão.
    postes = [(x0 + 3, base - alt), (x0 + 3 + passo * 2, base - alt * 3), (plat + 4, topo_p), (plat + 30, topo_p), (W - 4, topo_p)]
    for (px_, py_) in postes:
        tubo(c, [(px_, py_), (px_, py_ - 34)], 1.3, FREIXO)
        for yy in (py_ - 10, py_ - 22):
            c.r(rect(px_ - 2, yy, px_ + 2, yy + 2), clip(0.7 + 0.2 * (Y == yy) - 0.3 * (X > px_ + 0.5)), FREIXO)
        esfera(c, px_, py_ - 35, 1.8, LATAO)
    rail = [(x0 - 1, base - alt - 33), (plat + 4, topo_p - 33), (W + 2, topo_p - 33)]
    tubo(c, rail, 1.5, FREIXO)
    esfera(c, x0 - 2, base - alt - 33, 2.1, LATAO)
    c.contornar("#0a0604", 0.5)
    return tras, c


def quadro_exercicios() -> Camada:
    """Pergaminho pregado na parede com o roteiro de exercícios desenhado a tinta: quatro quadros de bonequinhos
    (braços para cima, agachamento, elevação da perna deitado e a marcha com bengala), setas de movimento e margens."""
    c = Camada()
    x0, y0, x1, y1 = 546, 54, 598, 104
    PERG = rampa(["#5a4630", "#7a6244", "#9a805a", "#b89c72", "#d0b68a", "#e2cca2"])
    papel = rect(x0, y0, x1, y1) & ~(elip(x1, y1, 4, 4) & (X > x1 - 4) & (Y > y1 - 4))
    tp = 0.62 + 0.12 * (fbm(140, 8) - 0.5) - 0.25 * np.clip(1 - np.minimum.reduce([X - x0, x1 - X, Y - y0, y1 - Y]) / 3, 0, 1)
    c.r(papel, clip(tp), PERG)
    c.r(poly([(x1 - 5, y1), (x1, y1 - 5), (x1 - 4, y1 - 4)]), 0.85, PERG)          # canto dobrado
    c.m(papel & (ruido(141, 3) > 0.78), "#7a6244", 0.35)                            # manchas
    tinta = "#3a2410"
    for (xa, ya) in ((x0 + 2, y0 + 2), (x1 - 3, y0 + 2)):
        c.p(xa, ya, "#2a2a32")
        c.p(xa + 1, ya, "#80808e")
    c.m(rect(x0 + 3, y0 + 5, x1 - 3, y0 + 6) & ((X % 3) != 0), tinta, 0.55)        # o cabeçalho rabiscado
    c.m(rect((x0 + x1) // 2, y0 + 8, (x0 + x1) // 2 + 1, y1 - 3), tinta, 0.35)
    c.m(rect(x0 + 3, (y0 + y1) // 2 + 3, x1 - 3, (y0 + y1) // 2 + 4), tinta, 0.35)

    def boneco(cx, cy, pose):
        if pose != 2:
            c.m(elip(cx, cy - 7, 1.4, 1.4) & ~elip(cx, cy - 7, 0.5, 0.5), tinta)
        L = []
        if pose == 0:      # braços para cima
            L = [[(cx, cy - 5), (cx, cy + 2)], [(cx, cy - 4), (cx - 3, cy - 9)], [(cx, cy - 4), (cx + 3, cy - 9)],
                 [(cx, cy + 2), (cx - 2, cy + 7)], [(cx, cy + 2), (cx + 2, cy + 7)]]
            c.m(traco([(cx - 7, cy - 2), (cx - 7, cy - 6), (cx - 5, cy - 9)]), tinta, 0.6)
            c.m(traco([(cx + 7, cy - 2), (cx + 7, cy - 6), (cx + 5, cy - 9)]), tinta, 0.6)
        elif pose == 1:    # agachamento
            L = [[(cx, cy - 5), (cx - 1, cy + 1)], [(cx, cy - 4), (cx + 4, cy - 3)], [(cx - 1, cy + 1), (cx + 3, cy + 2)],
                 [(cx + 3, cy + 2), (cx + 2, cy + 7)], [(cx - 1, cy + 1), (cx - 2, cy + 7)]]
            c.m(traco([(cx + 6, cy - 6), (cx + 6, cy + 1), (cx + 5, cy)]), tinta, 0.7)
        elif pose == 2:    # deitado, perna para cima
            c.m(elip(cx - 8, cy + 3, 1.4, 1.4) & ~elip(cx - 8, cy + 3, 0.5, 0.5), tinta)
            L = [[(cx - 6, cy + 3), (cx + 1, cy + 3)], [(cx + 1, cy + 3), (cx + 7, cy + 3)], [(cx + 1, cy + 3), (cx + 5, cy - 3)],
                 [(cx - 5, cy + 3), (cx - 2, cy + 5)]]
            c.m(traco([(cx + 8, cy - 1), (cx + 7, cy - 5), (cx + 5, cy - 6)]), tinta, 0.7)
            c.m(traco([(cx - 10, cy + 6), (cx + 9, cy + 6)]), tinta, 0.5)
        else:              # marcha com bengala
            L = [[(cx, cy - 5), (cx, cy + 2)], [(cx, cy - 4), (cx + 3, cy)], [(cx + 3, cy), (cx + 4, cy + 7)],
                 [(cx, cy + 2), (cx - 2, cy + 7)], [(cx, cy + 2), (cx + 2, cy + 7)], [(cx, cy - 4), (cx - 2, cy)]]
            c.m(traco([(cx - 6, cy + 8), (cx + 7, cy + 8)]), tinta, 0.5)
        for seg in L:
            c.m(traco(seg), tinta, 0.9)

    boneco(559, 76, 0)
    boneco(584, 76, 1)
    boneco(562, 94, 2)
    boneco(584, 94, 3)
    # Pregado sobre uma tabuinha: a sombra do papel solto.
    c.contornar("#2a1c0c", 0.45)
    return c


def lanterna() -> tuple[Camada, Camada]:
    """Lanterna de ferro na parede sobre o patamar: mão-francesa com voluta, chapéu, vidros com caixilho e a vela."""
    c, e = Camada(), Camada()
    fx, fy = LANTERNA
    tubo(c, [(fx + 12, fy - 18), (fx + 2, fy - 18), (fx, fy - 15)], 0.8, FERRO)
    tubo(c, [(fx + 12, fy - 12), (fx + 7, fy - 17)], 0.6, FERRO)
    c.r(rect(fx + 11, fy - 22, fx + 14, fy - 8), 0.4, FERRO)
    c.r(poly([(fx - 6, fy - 9), (fx + 6, fy - 9), (fx + 2, fy - 14), (fx - 2, fy - 14)]), clip(0.5 + 0.2 * (X < fx)), FERRO)
    esfera(c, fx, fy - 15, 1.5, FERRO)
    vid = rect(fx - 5, fy - 8, fx + 6, fy + 6)
    c.m(vid, "#2a3030", 0.45)
    for xv in (fx - 5, fx, fx + 5):
        c.m(rect(xv, fy - 8, xv + 1, fy + 6), "#1d1d24")
    c.m(rect(fx - 4, fy - 7, fx - 3, fy + 5), "#e0f0f0", 0.35)
    c.r(rect(fx - 6, fy + 6, fx + 7, fy + 9), clip(0.5 + 0.2 * (Y == fy + 6)), FERRO)
    tubo(c, [(fx, fy + 9), (fx, fy + 12)], 0.6, FERRO)
    c.r(rect(fx - 1, fy + 1, fx + 2, fy + 6), 0.8, CERA)
    if PERIODO != "manha":
        e.m(elip(fx + 0.5, fy - 1, 1.3, 2.6), "#ff9a3a")
        e.m(elip(fx + 0.5, fy - 0.4, 0.8, 1.5), "#ffe27a")
        e.p(fx + 0.5, fy, "#ffffff")
    else:
        c.p(fx + 0.5, fy, "#1a1008")
    c.contornar("#060404", 0.45)
    return c, e


def lustre() -> tuple[Camada, Camada]:
    """Lustre de argola de ferro forjado: corrente da viga, cubo, quatro correntes, argola com volutas, seis velas de
    cera com escorridos nos pratinhos e as chamas."""
    c, e = Camada(), Camada()
    cx, cy = LUSTRE
    rx, ry = LUSTRE_R
    for yy in range(TETO_Y, cy - 14, 3):
        c.m(elip(cx, yy + 1, 0.9, 1.4) & ~elip(cx, yy + 1, 0.2, 0.6), "#3a3a44")
    esfera(c, cx, cy - 14, 2.2, FERRO)
    for a in (0.3, 2.0, 3.6, 5.2):
        ex, ey = cx + math.cos(a) * rx, cy + math.sin(a) * ry
        c.m(traco([(cx, cy - 13), (ex, ey)]), "#2a2a32", 0.9)
    velas = [(cx + math.cos(a) * rx, cy + math.sin(a) * ry, math.sin(a)) for a in np.linspace(0, 2 * math.pi, 7)[:-1] + 0.25]
    for (vx, vy, s) in sorted(velas, key=lambda t: t[2]):
        if s < 0:
            _vela(c, e, vx, vy, 0.7)
    aro = elip(cx, cy, rx, ry) & ~elip(cx, cy, rx - 1.6, ry - 1.2)
    c.r(aro, clip(0.45 + 0.3 * (Y > cy) - 0.25 * (X - cx) / rx), FERRO)
    for k in range(10):
        a = k * math.pi / 5 + 0.1
        vx_, vy_ = cx + math.cos(a) * rx, cy + math.sin(a) * ry
        if math.sin(a) > 0:
            c.m(elip(vx_, vy_ + 2.5, 1.4, 1.4) & ~elip(vx_, vy_ + 2.5, 0.6, 0.6), "#2a2a32")
    esfera(c, cx, cy + 5, 1.6, FERRO)
    c.m(traco([(cx, cy + 6), (cx, cy + 9)]), "#2a2a32")
    for (vx, vy, s) in sorted(velas, key=lambda t: t[2]):
        if s >= 0:
            _vela(c, e, vx, vy, 1.0)
    return c, e


def _vela(c: Camada, e: Camada, vx, vy, k) -> None:
    c.r(elip(vx, vy, 2.6, 0.9), clip(0.5 + 0.0 * k), FERRO)
    vela = rect(vx - 1, vy - 7, vx + 1.6, vy)
    c.r(vela, clip(0.62 + 0.3 * (X < vx) - 0.3 * (X > vx + 0.6)), CERA)
    c.p(vx + 1, vy - 3, "#ece4c8")
    c.p(vx + 1, vy - 2, "#d4c8a4")
    c.p(vx, vy - 8, "#1a1008")
    if PERIODO != "manha":
        e.m(elip(vx + 0.3, vy - 9.5, 0.9, 1.9), "#ff9a3a")
        e.m(elip(vx + 0.3, vy - 9.0, 0.5, 1.1), "#ffe27a")
        e.p(vx + 0.3, vy - 8.6, "#ffffff")


def paralelas() -> tuple[Camada, Camada, Camada]:
    """Barras paralelas: o estrado de tábuas com as pegadas pintadas e a faixa do meio gasta, a barra de trás e a da
    frente em freixo envernizado, postes com anel de latão e pino de altura, sapatas de ferro e a empunhadura de couro.
    Devolve (estrado e barra de trás, barra da frente, sombra no estrado)."""
    tras, frente = Camada(), Camada()
    nf = ruido(54, 2)
    veio = ruido(55, 14, 1)
    yb, yf = 248, 288
    fx, fy = FUGA
    kb = (yb - fy) / (yf - fy)                                                   # encolhimento da frente para o fundo
    xl_f, xr_f = 296, 466
    xl_b, xr_b = fx + (xl_f - fx) * kb, fx + (xr_f - fx) * kb
    t = (Y + 0.5 - yb) / (yf - yb)
    xl, xr = xl_b + (xl_f - xl_b) * t, xr_b + (xr_f - xr_b) * t
    est = (Y >= yb) & (Y < yf) & (X >= xl) & (X < xr)
    # Tábuas estreitas correndo para o fundo (como o assoalho, mas de freixo claro), com pregos nas pontas.
    dy = np.maximum(Y + 0.5 - fy, 1)
    u = (X + 0.5 - fx) / dy * 18.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 18.0
    junta = fr < 0.9 / larg_px
    s = (X + 0.5 - xl) / np.maximum(xr - xl, 1)
    gasto = 0.16 * np.exp(-((t - 0.5) / 0.26) ** 2) * (np.abs(s - 0.5) < 0.46)
    te = 0.5 + 0.16 * (hash2(tab, 3, 56) - 0.5) + 0.12 * (veio - 0.5) + gasto + 0.05 * (nf - 0.5) + 0.08 * (fr < 1.8 / larg_px)
    tras.r(est, clip(te), FREIXO)
    tras.m(est & junta, "#3a2816", 0.65)
    tras.m(est & (np.abs(t - 0.1) < 0.03) & ((fr > 0.3) & (fr < 0.3 + 1 / larg_px)), "#22160c", 0.9)
    tras.m(est & (np.abs(t - 0.9) < 0.03) & ((fr > 0.3) & (fr < 0.3 + 1 / larg_px)), "#22160c", 0.9)
    tras.m(est & (np.abs(t - 0.5) < 0.02) & (hash2(tab, 9, 57) > 0.6), "#3a2816", 0.7)    # emenda de topo
    # Pegadas de cal alternadas (pé esquerdo atrás, direito na frente), andando para a direita.
    for k in range(8):
        ss = 0.1 + k * 0.115
        tt = 0.33 if k % 2 == 0 else 0.67
        py_ = yb + tt * (yf - yb)
        px_ = (xl_b + (xl_f - xl_b) * tt) + ss * ((xr_b + (xr_f - xr_b) * tt) - (xl_b + (xl_f - xl_b) * tt))
        esc = 0.85 + 0.3 * tt
        a_ = 0.5 + 0.2 * (k % 3 == 0) - 0.15 * (k == 5)
        sola = elip(px_ + 1.2 * esc, py_, 2.6 * esc, 1.25 * esc) | elip(px_ - 2.4 * esc, py_ + 0.1, 1.5 * esc, 1.0 * esc)
        tras.m(sola & est, "#7a2a18", a_ + 0.2)
        tras.m(sola & est & ~np.roll(sola, -1, 0), "#a8452a", 0.5)
        for d in range(4):
            tras.p(px_ + 4.6 * esc, py_ - 1.0 * esc + d * 0.7 * esc, "#7a2a18", a_ + 0.1)
    tras.m(est & (np.abs(Y - (yb + 0.5 * (yf - yb))) < 0.5) & ((X.astype(int) % 6) < 3), "#7a2a18", 0.35)  # linha guia
    frente_est = rect(xl_f - 1, yf, xr_f + 1, yf + 6)
    tras.r(frente_est, clip(0.38 + 0.32 * (Y == yf) - 0.04 * (Y - yf) + 0.1 * (ruido(58, 10, 1) - 0.5)), CARVALHO)
    tras.m(frente_est & (Y == yf + 3) & ((X % 2) == 0), "#22160c", 0.35)
    for xq in (xl_f - 1, xr_f - 3):
        tras.r(rect(xq, yf, xq + 4, yf + 6), clip(0.5 + 0.25 * (Y == yf)), FERRO)
        rebite(tras, xq + 1, yf + 2, FERRO)
    tras.m(rect(xl_f, yf + 6, xr_f, yf + 7), "#000000", 0.6)
    tras.m(est & (X < xl + 1), "#ecd09a", 0.5)
    tras.m(est & (X > xr - 1), "#3a2816", 0.6)
    tras.m(est & (Y == yb), "#3a2816", 0.6)
    # Barra de trás.
    for xp in (324, 385, 446):
        tubo(tras, [(xp, yb + 1), (xp, 218)], 1.6, FREIXO)
        tras.r(rect(xp - 2.5, 232, xp + 2.5, 235), clip(0.62 + 0.25 * (Y == 232) - 0.4 * (X > xp + 1)), LATAO)
        tras.p(xp, 228, "#22160c")
        tras.r(rect(xp - 3, yb - 1, xp + 4, yb + 2), clip(0.45 + 0.25 * (Y == yb - 1)), FERRO)
    tubo(tras, [(320, 217), (451, 217)], 1.7, FREIXO)
    esfera(tras, 319, 217, 1.9, LATAO)
    esfera(tras, 452, 217, 1.9, LATAO)
    tras.contornar("#0a0604", 0.5)
    # Barra da frente.
    for xp in (302, 381, 460):
        tubo(frente, [(xp, yf + 1), (xp, 248)], 2.0, FREIXO)
        frente.r(rect(xp - 3, 266, xp + 3, 270), clip(0.62 + 0.25 * (Y == 266) - 0.4 * (X > xp + 1)), LATAO)
        frente.p(xp, 260, "#22160c")
        frente.p(xp, 276, "#22160c")
        frente.r(rect(xp - 4, yf - 1, xp + 5, yf + 3), clip(0.45 + 0.25 * (Y == yf - 1)), FERRO)
        rebite(frente, xp - 3, yf, FERRO)
        rebite(frente, xp + 3, yf, FERRO)
    m_ = tubo(frente, [(297, 247), (465, 247)], 2.2, FREIXO)
    emp = m_ & (X > 322) & (X < 352)
    frente.r(emp, clip(0.45 + 0.3 * (Y < 246.5) - 0.2 * (Y > 248)), COURO)
    frente.m(emp & (((X + Y * 1.5) % 3) < 1), "#1e0c06", 0.6)
    emp2 = m_ & (X > 412) & (X < 440)
    frente.r(emp2, clip(0.45 + 0.3 * (Y < 246.5) - 0.2 * (Y > 248)), COURO)
    frente.m(emp2 & (((X + Y * 1.5) % 3) < 1), "#1e0c06", 0.6)
    esfera(frente, 296, 247, 2.5, LATAO)
    esfera(frente, 466, 247, 2.5, LATAO)
    frente.contornar("#0a0604", 0.55)
    return tras, frente, est


def bola_grande() -> Camada:
    """Bola medicinal de couro costurada em gomos, no chão entre o lado calmo e as barras."""
    c = Camada()
    cx, cy, r = 284, 272, 11
    m = esfera(c, cx, cy, r, COURO, ry=r * 0.95)
    for k in range(-2, 3):
        gomo = m & (np.abs((X - cx) - k * 4.6 * np.sqrt(np.clip(1 - ((Y - cy) / r) ** 2, 0, 1))) < 0.5)
        c.m(gomo, "#1e0c06", 0.7)
    c.m(m & (np.abs(Y - cy) < 0.5), "#1e0c06", 0.6)
    c.m(m & elip(cx - 4, cy - 5, 2.4, 1.4), "#d89a70", 0.45)
    c.contornar("#0a0604", 0.5)
    return c


def banheira() -> tuple[Camada, Camada, np.ndarray]:
    """Banheira de hidroterapia de cobre martelado: borda enrolada, costuras rebitadas, cinta de latão, azinhavre no
    pé, água quente com reflexos, quatro pés de garra de ferro, o fogareiro de ferro com as brasas, a toalha listrada,
    o balde com a concha e o banquinho. Devolve (albedo, emissivo das brasas, máscara da água)."""
    c, e = Camada(), Camada()
    cx, cy, rx, ry = BANHO
    nf = ruido(57, 2)
    # Lajes de pedra debaixo da banheira (o chão molhado é de pedra).
    laje = poly([(478, 300), (W, 300), (W, H), (458, H)])
    u = X - 470 - (Y - 300) * -0.35
    lj = (np.floor(u / 22) + np.floor((Y - 300) / 14) * 0.5)
    tl = 0.4 + 0.18 * hash2(np.floor(u / 22 + (np.floor((Y - 300) / 14) % 2) * 0.5), np.floor((Y - 300) / 14), 58) + 0.06 * (nf - 0.5)
    c.r(laje, clip(tl), PEDRA)
    c.m(laje & (((u + (np.floor((Y - 300) / 14) % 2) * 11) % 22) < 1), "#14120e", 0.8)
    c.m(laje & (((Y - 300) % 14) < 1), "#14120e", 0.8)
    c.m(laje & (ruido(59, 6, 3) > 0.6), "#0a1418", 0.35)                         # molhado
    del lj
    # Fogareiro debaixo da banheira (atrás dos pés).
    fx, fy = FOGAREIRO
    caixa = rect(fx - 20, fy - 10, fx + 20, fy + 8)
    c.r(caixa, clip(0.4 + 0.2 * (Y == fy - 10) - 0.15 * (X > fx + 16) + 0.05 * (nf - 0.5)), FERRO)
    grade = rect(fx - 13, fy - 6, fx + 13, fy + 3)
    c.m(grade, "#050304")
    brasas = grade & (((X - fx) % 3) > 0.9)
    e.c[brasas, :3] = np.where((ruido(60, 1.5) > 0.5)[:, :, None], hexa("#ff7a2a"), hexa("#c83a12"))[brasas]
    e.c[brasas, 3] = 1.0
    e.m(brasas & (ruido(61, 1.2) > 0.72), "#ffd070")
    c.m(grade & ~brasas, "#1d1d24")
    for xb in range(int(fx - 13), int(fx + 14), 3):
        c.m(rect(xb, fy - 6, xb + 1, fy + 3), "#292932")
    c.r(rect(fx - 22, fy + 8, fx + 22, fy + 11), clip(0.5 + 0.2 * (Y == fy + 8)), FERRO)
    # Corpo: cilindro achatado que afina embaixo.
    fundo_y = cy + 34
    hw = rx * (1 - 0.12 * ((Y - cy) / 34) ** 2)
    corpo = (Y >= cy) & (np.abs(X + 0.5 - cx) <= hw) & (Y <= fundo_y)
    corpo |= elip(cx, fundo_y, rx * 0.88, 6) & (Y > fundo_y)
    nx = (X + 0.5 - cx) / np.maximum(hw, 1)
    tcp = 0.52 - 0.42 * nx - 0.18 * nx ** 4 - 0.006 * (Y - cy) + 0.05 * (nf - 0.5)
    # Martelado: covinhas com luz em cima à esquerda.
    cel_x, cel_y = np.floor(X / 4), np.floor((Y + (np.floor(X / 4) % 2) * 2) / 4)
    ux, uy = X % 4 - 1.5, (Y + (np.floor(X / 4) % 2) * 2) % 4 - 1.5
    covinha = -0.06 * (ux + uy) / 2.5 * (hash2(cel_x, cel_y, 62) > 0.3)
    c.r(corpo, clip(tcp + covinha), COBRE)
    # Costuras rebitadas e a cinta de latão.
    for k in (-0.62, 0.0, 0.62):
        xs = cx + k * rx
        c.m(corpo & (np.abs(X - xs - k * 0.12 * (Y - cy)) < 0.5), "#421609", 0.8)
        for yy in range(cy + 6, fundo_y, 5):
            c.p(xs + k * 0.12 * (yy - cy) + 1, yy, "#ffd2a8", 0.8)
    cinta = corpo & (np.abs(Y - (cy + 14)) < 1.6)
    c.r(cinta, clip(0.6 - 0.45 * nx + 0.2 * (Y < cy + 13.5)), LATAO)
    # Azinhavre perto do fundo e escorrendo da borda.
    pat = corpo & (ruido(63, 3) > 0.66) & (Y > fundo_y - 8 + 4 * ruido(64, 2))
    c.r(pat, clip(0.45 + 0.25 * (ruido(65, 1.2) - 0.5)), PATINA, a=0.7)
    c.m(corpo & (ruido(68, 1.2, 5) > 0.88) & (Y < cy + 9), "#3e7a64", 0.45)          # escorrido de azinhavre
    # Interior visível (parede de trás por dentro) e a água.
    dentro = elip(cx, cy, rx - 2, ry - 1.5)
    c.r(dentro, clip(0.28 + 0.3 * (Y < cy - 4) - 0.2 * (X - cx) / rx), COBRE)
    agua = elip(cx, cy + 1.6, rx - 5, ry - 4.2)
    ond = ruido(66, 5, 1)
    ta = 0.4 + 0.16 * (ond - 0.5) + 0.2 * np.clip((cy - Y) / 6, 0, 1) - 0.1 * (Y > cy + 4) - 0.1 * ((X - cx) / rx)
    c.r(agua, clip(ta), AGUA)
    c.m(agua & (ruido(67, 3, 0.7) > 0.74) & (Y < cy + 3), "#8ec4bc", 0.6)       # marolas
    c.m(agua & elip(cx - 22, cy - 1, 10, 0.9), "#d8f4ee", 0.8)                # reflexo do janelão
    c.m(agua & elip(cx - 8, cy - 1.5, 4, 0.6), "#d8f4ee", 0.6)
    c.m(agua & ~elip(cx, cy + 1.6, rx - 6, ry - 5), "#04100e", 0.45)          # a sombra da borda na água
    # Borda enrolada.
    borda = elip(cx, cy, rx + 2.2, ry + 2.2) & ~elip(cx, cy, rx - 2, ry - 1.5)
    tb = 0.5 - 0.35 * (X - cx) / rx + 0.3 * (Y > cy + ry - 1) - 0.25 * (Y < cy - ry + 1)
    c.r(borda, clip(tb + 0.05 * (nf - 0.5)), COBRE)
    c.m(borda & (np.abs(Y - (cy + ry + 1.2)) < 0.6) & (X < cx + 30), "#ffd2a8", 0.75)
    # Pés de garra.
    for (px_, lado) in ((cx - 46, -1), (cx + 46, 1)):
        py_ = fundo_y + 12
        perna = [(px_, fundo_y - 4), (px_ + lado * 1.5, fundo_y + 2), (px_ + lado * 3, fundo_y + 7), (px_ + lado * 3.5, py_ - 3)]
        tubo(c, perna, 2.6, FERRO, r1=1.6)
        c.r(elip(px_, fundo_y - 4, 5, 2.4), clip(0.55 - 0.3 * (X - px_) / 5 + 0.2 * (Y < fundo_y - 5)), FERRO)   # a orelha
        bx_ = px_ + lado * 3.5
        esfera(c, bx_, py_, 3.4, LATAO, ry=2.8)
        for d in (-2.6, 0, 2.6):
            tubo(c, [(bx_ + d * 0.5, py_ - 2.4), (bx_ + d * 1.1, py_ + 1), (bx_ + d * 1.3, py_ + 3)], 0.85, FERRO)
            c.p(bx_ + d * 1.3, py_ + 3.5, "#60606c")
    # Toalha listrada jogada na borda (direita).
    tw = poly([(596, cy - 6), (608, cy - 2), (611, cy + 26), (606, cy + 29), (601, cy + 26), (597, cy + 30), (594, cy + 4)])
    c.r(tw, clip(0.62 + 0.16 * np.sin((X - 594) * 1.2) - 0.006 * (Y - cy)), LINHO)
    c.m(tw & (np.abs(Y - cy - 20) < 1), "#9a3226", 0.8)
    c.m(tw & (np.abs(Y - cy - 23) < 0.5), "#9a3226", 0.7)
    # Balde de aduelas com a concha.
    bal = poly([(470, 318), (490, 318), (488, 340), (472, 340)])
    aduela = ((X - 470) % 4) < 1
    c.r(bal, clip(0.5 + 0.22 * (X < 474) - 0.22 * (X > 485) - 0.2 * aduela), CARVALHO)
    for ya in (321, 335):
        c.r(bal & (np.abs(Y - ya) < 1.1), clip(0.45 + 0.2 * (X < 476)), FERRO)
    c.r(elip(480, 318, 10, 2.1), 0.15, CARVALHO)
    c.r(elip(480, 318.4, 8.4, 1.3), 0.4, AGUA)
    tubo(c, [(483, 318), (494, 302)], 0.9, CARVALHO)
    esfera(c, 481, 319, 2.2, COBRE)
    # Banquinho de três pés à direita.
    for (a, b) in (((606, 336), (602, 352)), ((628, 336), (632, 352)), ((617, 338), (617, 350))):
        tubo(c, [a, b], 1.4, CARVALHO)
    c.r(elip(617, 335, 15, 3.4), clip(0.6 + 0.3 * (Y < 334) - 0.2 * (X - 617) / 15), CARVALHO)
    c.r(rect(602, 335, 633, 339), clip(0.38 - 0.2 * (X - 617) / 15), CARVALHO)
    c.contornar("#060302", 0.55)
    return c, e, agua


# ─────────────────────────────── Piso ───────────────────────────────
def chao() -> Camada:
    """Assoalho de tábuas que fogem para o fundo: junta, emenda de topo com pregos, veio, nó, desgaste no caminho das
    barras, rachaduras e a mancha de água perto da banheira."""
    c = Camada()
    m = Y >= CHAO_Y
    fx, fy = FUGA
    dy = np.maximum(Y + 0.5 - fy, 1)
    u = (X + 0.5 - fx) / dy * 11.0
    tab = np.floor(u)
    fr = u - tab
    larg_px = dy / 11.0
    junta = (fr < 1.0 / larg_px) | (fr > 1 - 0.4 / larg_px)
    prof = 2600.0 / dy
    seg_desl = hash2(tab, 7, 121) * 3
    seg = np.floor(prof / 5 + seg_desl)
    fs = (prof / 5 + seg_desl) - seg
    passo = 2600.0 / dy ** 2 / 5
    emenda = fs < passo * 1.2
    prego = (fs >= passo * 1.2) & (fs < passo * 2.6) & ((np.abs(fr - 0.22) < 0.9 / larg_px) | (np.abs(fr - 0.78) < 0.9 / larg_px))
    base = 0.42 + 0.2 * hash2(tab, seg, 122)
    veio = 0.07 * np.sin((fr * 5 + hash2(tab, seg, 123) * 6) * math.pi * 2 + 3 * ruido(124, 6))
    no = np.exp(-(((fr - hash2(tab, seg, 125)) * larg_px / 1.6) ** 2 + ((fs - 0.5) / (passo * 2.5)) ** 2)) * (hash2(tab, seg, 126) > 0.7)
    caminho = np.exp(-((X - 380) / 90) ** 2 - ((Y - 300) / 40) ** 2) * 0.1
    v = base + veio - 0.25 * no + caminho - 0.16 * np.clip((CHAO_Y + 8 - Y) / 8, 0, 1)
    v = v + 0.1 * (fr < 2.0 / larg_px)
    c.r(m & ~junta & ~emenda, clip(v - 0.06), CARVALHO)
    c.m(m & junta, "#140c06")
    c.m(m & emenda & ~junta, "#22140a", 0.85)
    c.m(m & prego & ~junta, "#131318")
    g = np.random.default_rng(127)
    for _ in range(10):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 6, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 6))):
            x += (x - fx) / (y - fy) * 4
            y += 4
            pts.append((x + g.uniform(-0.6, 0.6), y))
        c.m(traco(pts) & m, "#140c06", 0.5)
    c.m(m & elip(474, 300, 30, 6) & (ruido(128, 4) > 0.45), "#0a0806", 0.35)      # respingo perto da banheira
    return c


def primeiro_plano() -> Camada:
    """Bem perto da câmera (desfocados): a ponta de um banco de carvalho embaixo à esquerda e folhas de samambaia no
    canto de baixo à direita."""
    c = Camada()
    c.r(poly([(0, 334), (84, 330), (90, 360), (0, 360)]), clip(0.4 + 0.2 * (Y < 333)), CARVALHO)
    c.r(rect(60, 340, 70, 360), 0.3, CARVALHO)
    g = np.random.default_rng(129)
    for k in range(6):
        a = -math.pi / 2 - 0.5 - k * 0.18
        x0, y0 = 650, 372
        pts = [(x0 + math.cos(a) * l, y0 + math.sin(a) * l + (l / 30) ** 2 * 4) for l in np.linspace(0, 52 + g.random() * 14, 10)]
        tubo(c, pts, 2.6, FOLHA, r1=0.8)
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



def sombra_projetada(a: np.ndarray, dx: int, dy: int, raio: float) -> np.ndarray:
    """Alfa da camada deslocado (em pixels da arte) e desfocado: a sombra que ela joga na parede."""
    s = np.roll(np.roll(a, dy * ESC, 0), dx * ESC, 1)
    return desfocar(s[:, :, None], raio)[:, :, 0]


def mancha_de_sol(trans: np.ndarray, L: float, desl: float, abre: float) -> np.ndarray:
    """Recorte de luz que cada janelão joga no assoalho: cada ponto do chão olha de volta para o vidro (a linha de
    baixo do vão cai junto da parede, a de cima mais longe), então o chumbo, o mainel e a travessa viram sombra."""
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
    """Feixe volumétrico: o vidro de cada janelão arrastado na direção do sol até o chão (com as listras do chumbo)."""
    acc = np.zeros((H, W), np.float32)
    passos = 36
    for (x0, y0, x1, y1) in JANELAS:
        so = np.zeros((H, W), np.float32)
        so[y0:y1, x0:x1] = trans[y0:y1, x0:x1]
        dxt, dyt = desl * 0.55, (CHAO_Y + L * 0.55) - (y0 + y1) / 2
        for k in range(1, passos + 1):
            q = k / passos
            sx, sy = int(round(dxt * q)), int(round(dyt * q))
            acc += np.roll(np.roll(so, sy, 0), sx, 1) * min(1.0, q * 2.5) * (1 - q) ** 1.2 / passos * 3.6
    acc[:30] = 0
    return desfocar_f(ampliar(acc[:, :, None]), 10)[:, :, 0]


def vapor(seed: int) -> np.ndarray:
    """Vapor subindo da água da banheira: baforadas que nascem finas junto da água, sobem ondulando, engrossam, se
    inclinam com o ar que entra pelo janelão e somem (tela grande, 0..1)."""
    cx, cy, rx, ry = BANHO
    im = Image.new("L", (W * ESC, H * ESC), 0)
    g = np.random.default_rng(seed)
    for _ in range(13):
        x0 = cx + g.uniform(-rx * 0.7, rx * 0.7)
        y0 = cy + g.uniform(-1, 3)
        alt = g.uniform(50, 110)
        fase, amp, freq = g.uniform(0, 6.28), g.uniform(5, 12), g.uniform(3, 6)
        for s in np.linspace(0, 1, 70):
            x = x0 + math.sin(fase + s * freq) * amp * s ** 0.8 - 30 * s * s
            y = y0 - alt * s
            r = (1.5 + 14 * s ** 1.1) * ESC
            v = int(255 * min(1, s * 5) * (1 - s) ** 1.4 * 0.2)
            box = [int(x * ESC - r), int(y * ESC - r * 0.8), int(x * ESC + r), int(y * ESC + r * 0.8)]
            reg = im.crop(box)
            m = Image.new("L", reg.size, 0)
            ImageDraw.Draw(m).ellipse([0, 0, reg.size[0] - 1, reg.size[1] - 1], fill=v)
            im.paste(Image.fromarray(np.minimum(255, np.asarray(reg, np.int32) + np.asarray(m, np.int32)).astype(np.uint8)), box[:2])
    a = im.filter(ImageFilter.GaussianBlur(9))
    arr = np.asarray(a, np.float32) / 255
    fios = fbm(132, 6)                                       # rasgos finos dentro das baforadas
    return arr * (0.7 + 0.6 * ampliar(fios[:, :, None])[:, :, 0])


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#d4ccc0", k_amb=0.64, sol="#fff0d6", k_sol=1.0, k_mancha=1.15, L=96, desl=46, abre=0.35,
                      k_vela=0.0, k_brasa=0.35, k_feixe=0.36, quente="#fff2dc", fria="#203452", fill=0.5),
        "tarde": dict(amb="#a47c76", k_amb=0.52, sol="#ffa25a", k_sol=1.0, k_mancha=1.35, L=140, desl=120, abre=0.6,
                      k_vela=0.55, k_brasa=0.7, k_feixe=0.5, quente="#ffcf90", fria="#2a1a3a", fill=0.3),
        "noite": dict(amb="#3e5080", k_amb=0.62, sol="#88a8f0", k_sol=0.85, k_mancha=1.15, L=110, desl=34, abre=0.4,
                      k_vela=1.0, k_brasa=1.0, k_feixe=0.22, quente="#ffd8a0", fria="#0a1630", fill=0.1),
    }[P]

    c_parede = parede()
    c_jan, e_jan, trans = janelas()
    c_esp, c_ort, c_roda, c_pol = espaldar(), orteses(), roda_ombro(), polias()
    c_cab, c_col, c_hal, c_palm = cabideiro(), colchonetes(), halteres(), palmeira()
    c_esc_t, c_esc = escada()
    c_lant, e_lant = lanterna()
    c_quadro = quadro_exercicios()
    c_chao = chao()
    c_par_t, c_par_f, est = paralelas()
    c_bola = bola_grande()
    c_ban, e_ban, agua = banheira()
    c_lus, e_lus = lustre()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente. Os objetos da parede jogam sombra nela (luz de cima e da esquerda).
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.0), (c_jan, 1.0)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    parede_m = (YA < CHAO_Y)[:, :, None]
    for cam, r in ((c_esp, 0.9), (c_ort, 0.9), (c_roda, 0.9), (c_pol, 0.8), (c_esc_t, 0.8), (c_lant, 0.7), (c_quadro, 0.9)):
        a = desfocar_rgba(ampliar(cam.c), r)
        sh = sombra_projetada(a[:, :, 3], 3, 3, 5)
        img = img * (1 - 0.5 * sh[:, :, None] * parede_m)
        img = sobre(img, a)
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    # Sombras de contato no assoalho.
    ao = Camada()
    for (cx, cy, rx, ry, a) in ((55, 262, 56, 5, 0.7), (140, 240, 36, 4, 0.6), (196, 252, 16, 3, 0.6), (264, 238, 34, 4, 0.6),
                                (284, 283, 12, 3, 0.75), (381, 292, 92, 6, 0.65), (381, 250, 80, 4, 0.4), (518, 229, 12, 2.5, 0.6),
                                (582, 233, 62, 4, 0.6), (552, 342, 64, 7, 0.75), (480, 341, 12, 3, 0.6), (617, 353, 18, 3, 0.6),
                                (400, 217, 40, 2, 0.4)):
        ao.m(elip(cx, cy, rx, ry), "#000000", a)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 8)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_col, 0.5), (c_cab, 0.5), (c_hal, 0.4), (c_palm, 0.5), (c_esc, 0.3), (c_par_t, 0), (c_bola, 0.2),
                   (c_par_f, 0), (c_ban, 0), (c_lus, 0.3)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)

    # ── Luz: ambiente (multiplica) + janelões, manchas de sol, velas, lanterna e brasas (somam).
    luz = np.zeros_like(img) + hexa(cfg["amb"]) * cfg["k_amb"]
    sol = hexa(cfg["sol"])
    for (x0, y0, x1, y1) in JANELAS:
        cxw, cyw = (x0 + x1) / 2, (y0 + y1) / 2
        luz += (luz_pontual(cxw, cyw + 10, 74, 1.4) * 0.55)[:, :, None] * sol * cfg["k_sol"]
        # Rebote no assoalho encerado logo abaixo do janelão.
        luz += (luz_pontual(cxw + cfg["desl"] * 0.3, CHAO_Y + 24, 70, 0.4) * 0.3)[:, :, None] * sol * cfg["k_sol"]
    luz += (luz_pontual(430, 210, 330, 0.65) * cfg["fill"])[:, :, None] * sol                      # o salão claro
    mancha = mancha_de_sol(trans, cfg["L"], cfg["desl"], cfg["abre"])
    luz += mancha[:, :, None] * sol * cfg["k_mancha"]
    kv = cfg["k_vela"]
    cx, cy = LUSTRE
    luz += (luz_de_chama(cx, cy + 20, 170, 0.8, 3) * 0.85)[:, :, None] * hexa("#ff9440") * kv
    luz += (luz_pontual(cx, cy, 34, 0.6) * 0.6)[:, :, None] * hexa("#ffd890") * kv
    lx, ly = LANTERNA
    luz += (luz_de_chama(lx, ly, 110, 1.0, 5) * 0.95)[:, :, None] * hexa("#ff9440") * kv
    luz += (luz_pontual(lx, ly, 16, 1.0) * 0.7)[:, :, None] * hexa("#ffd890") * kv
    fx, fy = FOGAREIRO
    kb = cfg["k_brasa"]
    luz += (luz_de_chama(fx, fy + 4, 90, 0.55, 7) * 1.0)[:, :, None] * hexa("#ff6a24") * kb
    luz += (luz_pontual(fx, fy - 20, 56, 0.5) * 0.35)[:, :, None] * hexa("#ff8a40") * kb               # o fundo do cobre
    img = img * luz

    # ── Emissivos: vidro dos janelões, chamas e brasas, com halo.
    img = sobre(img, desfocar_rgba(ampliar(e_jan.c), 1.0) * np.array([1, 1, 1, 0.96], np.float32))
    jan_h = desfocar_rgba(ampliar(e_jan.c), 1.0)
    halo = jan_h[:, :, :3] * jan_h[:, :, 3:4]
    img += desfocar(np.clip(halo, 0, 1), 14) * 0.25 * cfg["k_sol"]
    for ecam, r, ganho, kh in ((e_lus, 0.3, 1.0, 1.0), (e_lant, 0.3, 1.0, 1.0), (e_ban, 0.3, 0.6 + 0.6 * kb, 0.8)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        hh = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(hh, 5) * 0.8 + desfocar(hh, 18) * 0.8) * ganho * kh

    # Reflexos no assoalho encerado: os janelões e as chamas.
    piso_m = ((YA > CHAO_Y + 2) * eh_fundo)[:, :, None]
    for (x0, y0, x1, y1) in JANELAS:
        cxw = (x0 + x1) / 2
        st = np.exp(-((XA - cxw) / 16) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 34, 0, 1) * (YA > CHAO_Y + 2)
        img += desfocar(st[:, :, None], 3) * sol * 0.12 * cfg["k_sol"] * piso_m
    st = np.exp(-((XA - LUSTRE[0]) / 4) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 30, 0, 1) * (YA > CHAO_Y + 2)
    img += desfocar(st[:, :, None], 3) * hexa("#ffb060") * 0.18 * kv * piso_m
    # A água da banheira brilha com o reflexo do céu.
    ag = desfocar(ampliar(agua.astype(np.float32)[:, :, None]), 1)
    img += ag * sol * 0.1 * cfg["k_sol"]

    # ── Feixes volumétricos com poeira, e o vapor da banheira.
    fe = feixes(trans, cfg["L"], cfg["desl"]) * (1 - 0.75 * jan_h[:, :, 3])
    img += fe[:, :, None] * sol * cfg["k_feixe"]
    g = np.random.default_rng(97)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = np.clip(fe * 1.4 + mancha * 0.3, 0, 1)
    for _ in range(9000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.05 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    img += poeira * sol * 0.45 * (0.4 if P == "noite" else 1)
    vp = np.clip(vapor(131) * 1.6, 0, 1)[:, :, None]
    cor_v = {"manha": "#e8eef2", "tarde": "#f0c8a0", "noite": "#9aa4c8"}[P]
    luz_v = (0.1 if P == "noite" else 0.22) + 0.5 * np.clip(luz.mean(2, keepdims=True), 0, 1.4)
    img = img * (1 - vp * 0.25) + vp * hexa(cor_v) * luz_v * 0.62
    if P != "manha":
        img += vp * desfocar_f(np.clip(luz_de_chama(fx, fy, 90, 0.9, 9), 0, 1)[:, :, None], 4) * hexa("#ff9a50") * 0.25 * kb

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 9)
    img = sobre(img, fr * np.array([0.1, 0.1, 0.11, 1], np.float32))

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
    calma = np.clip((0.47 - xn) / 0.14, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 20)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - 0.14 * calma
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
        nome = f"reabilitacao-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
