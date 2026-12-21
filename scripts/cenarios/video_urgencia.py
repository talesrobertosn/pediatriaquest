#!/usr/bin/env python3
"""Cenário HD-2D dos vídeos do Orto Questões: o PRONTO-SOCORRO (09/12/2026).

Usado nos capítulos de urgência, trauma agudo e sinais de alarme (síndrome compartimental, cauda equina, fratura
exposta) de qualquer área. Arte original feita por código (numpy + PIL), na técnica de scripts/cenarios/video_cirurgia.py:
pintada em pixel art 640 x 360, camada por camada (classe Camada, sementes fixas, rampas de 5 a 7 tons com pontilhado
ordenado), e montada em 3x (1920 x 1080) com a luz calculada por pixel: desfoque por camada, poças de luz com queda em
degraus, a sombra das grades da lanterna de alarme na parede, feixe volumétrico com poeira pela fresta da porta,
contraluz vermelho, bloom, mapeamento de tom, correção de cor, vinheta e grão.

A sala: teto de tábuas com a viga mestra e as cabeças dos barrotes, frechal e esteios de madeira com mãos-francesas,
reboco caiado com manchas e falhas, a meia-parede de cantaria (blocos um a um) com a régua de madeira; à esquerda
(a área calma, onde o vídeo escreve) o armário do gesso aberto (rolos de atadura, rolos de gesso, potes de pó, panos,
tesoura), o balde de gesso com respingos e a pá, a maca de lona enrolada encostada e o banco de espera com a manta;
no centro, a lamparina de parede e o quadro de plantão com as fichas penduradas (fitas de triagem vermelha, amarela e
verde, lacres), a prateleirinha com a ampulheta e o tinteiro; à direita, a porta dupla de tábuas em arco de pedra
(folha esquerda aberta para dentro, com a travessa e a diagonal, dobradiças de ferradura e cravos), a bandeira de
grade em leque, a rua lá fora com o calçamento, a casa da frente e a carroça-ambulância com a lanterna, a lanterna de
alarme de vidro vermelho com a sineta e o cordão (a cor de alerta da cena), a tala de tração de Thomas e o feixe de
talas de madeira encostados, o suporte de soro de ferro com o frasco de vidro e o equipo; na frente, a maca de rodas
com a prancha rígida de madeira, as cintas de couro com fivelas, os coxins de cabeça, o colar cervical de couro e a
manta dobrada; a bolsa de emergência aberta no chão (ataduras, garrote, frascos nas alças, tesoura, lata) e a atadura
desenrolada. Sem pessoas e sem sangue. Os 45% da esquerda ficam calmos e escuros; os focos (a luz vermelha de alarme,
a maca, a porta) vão do centro para a direita.

Horas: manha (sol branco entrando pela fresta, lanterna de alarme acesa, lamparina apagada), tarde (poente laranja
comprido pela fresta, lamparina fraca), noite (luar azul lá fora, a lanterna da carroça, a lamparina e o alarme
vermelho dominando).
Gera public/pixel/videos/urgencia-{manha,tarde,noite}.webp (1920 x 1080) e urgencia-{hora}-960.webp (960 x 540).
Uso: python3 scripts/cenarios/video_urgencia.py [manha] [tarde] [noite]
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
CHAO_Y = 212                      # parede encontra o piso
TETO_Y = 28                       # fim da viga / frechal
RODA_Y = 118                      # régua de madeira entre o reboco e a cantaria
PORTA = (458, 118, 554, 212)      # vão da porta (x0, y0, x1, y1); acima dele, a bandeira em arco abatido
ARCO_TOPO = 96                    # topo do vão da bandeira
FRESTA_X = 508                    # beira livre da folha direita (quase fechada)
FOLHA_E = 436                     # beira livre da folha esquerda (aberta para dentro)
ALARME = (506, 66)                # centro do vidro vermelho da lanterna de alarme
LAMP = (304, 98)                  # chama da lamparina de parede
LANT_RUA = (474, 152)             # lanterna da carroça lá fora
MACA = (298, 492)                 # pontas dos varais da maca
MACA_DY = 16                      # a maca inteira desce 16 px (mais perto da câmera)
SORO = (522, 146)                 # gancho do suporte de soro
VELA = (175, 76)                  # lanterna de vela pendurada no esteio da esquerda (luz fraca do lado calmo)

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
PEDRA = rampa(["#0e0d12", "#17151b", "#211e24", "#2c272d", "#383136", "#463d40", "#564a4a"])
MADEIRA = rampa(["#140b06", "#22130a", "#331d10", "#472a17", "#5c381f", "#744829", "#8e5c35"])
CARVALHO = rampa(["#1e140c", "#2e2014", "#42301e", "#584028", "#705234", "#8a6842", "#a68252"])
LATAO = rampa(["#2a1a06", "#4e320e", "#775018", "#a07226", "#c8983c", "#e6c066", "#fff0b8"])
COBRE = rampa(["#260c06", "#47190b", "#6e2c13", "#98441e", "#c0622e", "#e08c52", "#ffc08c"])
INOX = rampa(["#14161c", "#262a32", "#3e444e", "#5c646f", "#848d99", "#b2bac4", "#e8eef4"])
FERRO = rampa(["#09090c", "#131318", "#1d1d24", "#292932", "#383842", "#4a4a56", "#60606c"])
COURO = rampa(["#1e0c06", "#34160a", "#4e2412", "#6a341c", "#864628", "#a05e38"])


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



# ─────────────────────────────── Materiais próprios da sala ───────────────────────────────
CAL = rampa(["#25221e", "#35312b", "#47423a", "#5b554a", "#716a5c", "#898070", "#a39986"])       # reboco caiado
CANTARIA = rampa(["#121014", "#1c191c", "#272226", "#332c2f", "#40383a", "#504545", "#625452"])
COURO_V = rampa(["#200706", "#380c09", "#52130e", "#701c14", "#8e2a1e", "#ae3e2c"])            # couro tingido
LONA = rampa(["#2a261e", "#3c372b", "#524b3c", "#6a6350", "#847b64", "#9e967c"])
LA = rampa(["#16181f", "#20242e", "#2c323e", "#3a4150", "#4a5264", "#5e6678"])
PERGAMINHO = rampa(["#3a3020", "#544833", "#716246", "#8e7e5c", "#ac9a74", "#c8b68e"])
ATADURA = rampa(["#3e3e3a", "#5a5a54", "#77766e", "#94928a", "#b0aea4", "#ccc8bc"])
GESSO = rampa(["#433d2e", "#5f5843", "#7c735a", "#999072", "#b5ab8b", "#cfc5a2"])
PALHA = rampa(["#3a2c10", "#5a4618", "#7a6224", "#9a7e34", "#b89a48"])
LOUCA = rampa(["#2a2420", "#3e352e", "#564a40", "#706154", "#8a7a6a", "#a4927e"])            # pote de barro vidrado
ARDOSIA = rampa(["#0e1012", "#15181b", "#1d2125", "#262b30", "#30363c"])


def chama(e: Camada, x, y, k: float = 1.0) -> None:
    """Chama pequena em três tons (só no emissivo)."""
    e.m(elip(x + 0.5, y + 0.5, 1.2, 2.6), "#ff9a3a", k)
    e.m(elip(x + 0.5, y + 1.2, 0.8, 1.5), "#ffe27a", k)
    e.p(x + 0.5, y + 2, "#ffffff", k)
    e.p(x + 0.5, y + 3, "#5a7aff", 0.7 * k)


# ─────────────────────────────── Teto, parede e esteios ───────────────────────────────
def parede() -> Camada:
    c = Camada()
    n_l, n_f = fbm(11, 40), ruido(12, 3)
    veio = ruido(13, 18, 1)
    # Forro de tábuas (y 0..7) com as cabeças dos barrotes pousados na viga (anéis do topo da madeira).
    c.r(Y < 8, np.clip(0.2 + 0.12 * (veio - 0.5) - 0.12 * ((X % 23) < 1), 0, 0.99), MADEIRA)
    for xb in range(8, W, 34):
        cb = rect(xb, 0, xb + 11, 8)
        d = np.hypot(X - xb - 5.5, Y - 3)
        c.r(cb, np.clip(0.42 + 0.1 * np.sin(d * 2.2) - 0.25 * (X >= xb + 10) - 0.2 * (Y > 6), 0, 0.99), CARVALHO)
        c.m(cb & (np.abs(X - xb - 5.5 - (Y - 3) * 0.4) < 0.5) & (Y < 6), "#140b06", 0.6)   # racha radial
    # Viga mestra com cintas de ferro e rebites (y 8..22).
    viga = rect(0, 8, W, 22)
    tv = 0.48 + 0.25 * (veio - 0.5) + 0.2 * (Y < 10) - 0.25 * (Y > 19) + 0.05 * n_f
    c.r(viga, np.clip(tv, 0, 0.99), MADEIRA)
    c.m(viga & (veio > 0.74) & (n_f > 0.4), "#0c0604", 0.55)
    c.m(viga & (ruido(14, 30, 2) > 0.78) & (Y > 12), "#2e1a0c", 0.4)                      # marcas de enxó
    for xc in range(40, W, 96):
        cinta = rect(xc, 8, xc + 5, 22)
        c.r(cinta, np.clip(0.45 + 0.3 * (X == xc) - 0.3 * (X == xc + 4) + 0.1 * (Y < 10), 0, 0.99), FERRO)
        for yy in (11, 18):
            rebite(c, xc + 2, yy, FERRO)
    c.m(rect(0, 22, W, 23), "#050304", 0.8)
    # Frechal (y 23..28) com cavilhas.
    c.r(rect(0, 23, W, 28), np.clip(0.42 + 0.2 * (Y == 23) - 0.1 * (Y - 23) * 0.5 + 0.12 * (veio - 0.5), 0, 0.99), CARVALHO)
    for xc in range(14, W, 28):
        c.m(elip(xc, 25.5, 1.1, 1.1), "#1e140c")
        c.p(xc - 1, 25, "#8a6842", 0.6)
    c.m(rect(0, 28, W, 29), "#000000", 0.55)
    # Reboco caiado (y 29..116): nuvens de tom, escorridos, falhas com a pedra, rachaduras e fuligem.
    reb = rect(0, 29, W, RODA_Y)
    escorre = ruido(15, 6, 40)
    tr = 0.52 + 0.2 * (n_l - 0.5) + 0.1 * (n_f - 0.5) - 0.16 * (escorre > 0.72) * (1 - (Y - 29) / 90)
    tr -= 0.16 * np.clip((40 - Y) / 12, 0, 1)
    tr -= 0.25 * np.exp(-((X - LAMP[0]) / 9) ** 2 - ((Y - (LAMP[1] - 22)) / 18) ** 2)    # fuligem da lamparina
    tr -= 0.22 * np.exp(-((X - ALARME[0]) / 12) ** 2 - ((Y - (ALARME[1] - 24)) / 14) ** 2)
    c.r(reb, np.clip(tr, 0, 0.99), CAL)
    falha = reb & (fbm(16, 24) > 0.705) & ~((X > 440) & (X < 572))
    fy2 = np.floor(Y / 5)
    jj = ((Y % 5) < 1) | (((X + (fy2 % 2) * 6) % 12) < 1)
    tb = 0.6 + 0.22 * (hash2(np.floor((X + (fy2 % 2) * 6) / 12), fy2, 7) - 0.5) + 0.1 * (n_f - 0.5) + 0.12 * ((Y % 5) == 1)
    c.r(falha, np.clip(tb, 0, 0.99), CANTARIA)
    c.m(falha & jj, "#0c0a0a")
    borda_f = falha & ~(np.roll(falha, 1, 0) & np.roll(falha, -1, 0) & np.roll(falha, 1, 1) & np.roll(falha, -1, 1))
    c.m(borda_f, "#9a907a", 0.65)
    c.m(np.roll(borda_f, 1, 0) & falha, "#120e0a", 0.5)
    g = np.random.default_rng(17)
    for _ in range(10):
        x, y = g.uniform(10, W - 10), g.uniform(32, 70)
        pts = [(x, y)]
        for _k in range(int(g.integers(5, 12))):
            x += g.uniform(-3, 3)
            y += g.uniform(1.5, 4)
            pts.append((x, y))
        c.m(traco(pts) & reb, "#18140f", 0.7)
    for _ in range(26):  # furos de prego antigos e manchas de mão
        x, y = g.uniform(4, W - 4), g.uniform(34, 112)
        c.p(x, y, "#1a1612", 0.8)
        c.p(x + 1, y + 1, "#8a8070", 0.4)
    # Régua de madeira (y 116..121) com quina de luz.
    c.r(rect(0, RODA_Y - 2, W, RODA_Y + 3), np.clip(0.55 + 0.3 * (Y == RODA_Y - 2) - 0.25 * (Y >= RODA_Y + 2) + 0.12 * (veio - 0.5), 0, 0.99), CARVALHO)
    c.m(rect(0, RODA_Y + 3, W, RODA_Y + 4), "#050304", 0.7)
    # Cantaria (y 122..206): fiadas de 9, blocos de largura variada, bisel claro em cima e à esquerda.
    can = rect(0, RODA_Y + 4, W, CHAO_Y - 6)
    fy = np.floor((Y - RODA_Y - 4) / 9)
    uy = (Y - RODA_Y - 4) % 9
    larg = 15 + np.floor(hash2(fy, 5, 41) * 9)
    off = hash2(fy, 6, 42) * 20
    bx = np.floor((X + off) / larg)
    ux = (X + off) % larg
    hb = hash2(bx, fy, 43)
    tc = 0.44 + 0.2 * (hb - 0.5) + 0.12 * (n_f - 0.5) + 0.06 * (ruido(44, 1.5) - 0.5)
    tc += 0.16 * (uy == 1) + 0.08 * (ux < 2) - 0.14 * (uy == 8) - 0.1 * (ux > larg - 2)
    tc -= 0.14 * np.clip((Y - 180) / 26, 0, 1)                                            # umidade de baixo
    c.r(can, np.clip(tc, 0, 0.99), CANTARIA)
    junta = can & ((uy < 1) | (ux < 1))
    c.m(junta, "#080708")
    c.m(junta & (n_f > 0.6), "#3a3a2c", 0.5)                                              # argamassa saliente
    lasca = can & (hash2(bx, fy, 45) > 0.8) & (ux + uy < 4) & ~junta
    c.m(lasca, "#7a6a62", 0.55)
    c.m(can & (hash2(bx, fy, 46) > 0.86) & (np.abs(ux - uy * 1.6 - 4) < 0.6), "#0a0808", 0.6)  # trinca
    musgo = can & (Y > 186) & (fbm(47, 9) > 0.58)
    c.r(musgo, np.clip(0.3 + 0.4 * ruido(48, 1.4), 0, 0.99), rampa(["#101810", "#1a2616", "#26361e", "#344828"]), a=0.75)
    sal = can & (ruido(49, 1.1) > 0.9) & (Y > 170)
    c.m(sal, "#8a8478", 0.35)                                                              # salitre
    # Rodapé de pedra maior (y 206..212).
    rod = rect(0, CHAO_Y - 6, W, CHAO_Y)
    c.r(rod, np.clip(0.3 + 0.2 * (Y == CHAO_Y - 6) + 0.12 * hash2(np.floor(X / 26), 1, 50) - 0.05 * (Y - CHAO_Y + 6), 0, 0.99), CANTARIA)
    c.m(rod & ((X % 26) < 1), "#060506")
    c.m(rect(0, CHAO_Y - 1, W, CHAO_Y), "#020202", 0.8)
    # Esteios de madeira com mãos-francesas e cavilhas.
    for (x0, x1, lado) in ((160, 169, 1), (618, 627, -1)):
        est = rect(x0, 22, x1, CHAO_Y)
        vv = ruido(51 + x0, 1, 14)
        c.r(est, np.clip(0.42 + 0.32 * (X == x0) + 0.15 * (X == x0 + 1) - 0.3 * (X >= x1 - 2) + 0.16 * (vv - 0.5), 0, 0.99), CARVALHO)
        c.m(est & (vv > 0.8) & ((X - x0) % 3 == 1), "#1e140c", 0.6)
        c.r(rect(x0 - 2, CHAO_Y - 8, x1 + 2, CHAO_Y), np.clip(0.4 + 0.25 * (Y == CHAO_Y - 8), 0, 0.99), CANTARIA)  # sapata
        xa = x1 if lado > 0 else x0
        mao = traco([(xa, 56), (xa + lado * 26, 28)], 5)
        tvm = 0.4 + 0.15 * (veio - 0.5) + 0.15 * (lado * (X - xa) < 13)
        c.r(mao, np.clip(tvm, 0, 0.99), CARVALHO)
        c.m(traco([(xa, 54), (xa + lado * 24, 28)]) & mao, "#8a6842", 0.5)
        for (px, py) in ((x0 + 4, 40), (x0 + 4, 60), (xa + lado * 22, 26)):
            c.m(elip(px, py, 1.1, 1.1), "#140c06")
            c.p(px - 1, py - 1, "#a68252", 0.5)
    return c


# ─────────────────────────────── A rua lá fora ───────────────────────────────
def rua() -> np.ndarray:
    """O que se vê pela fresta da porta e pela bandeira: céu, a casa da frente em enxaimel com a janela, o calçamento
    e a carroça-ambulância (rodas de raios, caixa de tábuas, toldo de lona com a faixa vermelha e a lanterna no
    mastro). Devolve a cor (H, W, 3) já iluminada pela hora (é vista como emissivo)."""
    P = PERIODO
    cor = np.zeros((H, W, 3), np.float32)
    ceu = {"manha": ("#7aaee6", "#dcecf4"), "tarde": ("#4a3070", "#ffa860"), "noite": ("#060c24", "#16244a")}[P]
    t = np.clip((Y - 80) / 30, 0, 1)[:, :, None]
    cor[:] = hexa(ceu[0]) * (1 - t) + hexa(ceu[1]) * t
    if P == "noite":
        g = np.random.default_rng(61)
        for _ in range(18):
            x, y = int(g.uniform(458, 554)), int(g.uniform(96, 104))
            cor[y, x] = hexa("#c8d4ff") * g.uniform(0.5, 1)
        d = np.hypot(X - 538, Y - 100)
        lua = (d < 3.4) & ~(np.hypot(X - 539.5, Y - 99) < 3.0)
        cor[lua] = hexa("#f4f2e0")
        cor += hexa("#6a80c0")[None, None] * np.clip(1 - d / 14, 0, 1)[:, :, None] ** 2 * 0.35
    # Casa da frente: beiral de telhas (y 101..106), parede de enxaimel (106..168), soco de pedra.
    k = {"manha": 1.0, "tarde": 0.62, "noite": 0.2}[P]
    tom_c = {"manha": "#d8c8a8", "tarde": "#c08868", "noite": "#2a3458"}[P]
    tom_m = {"manha": "#5a3c24", "tarde": "#3e2218", "noite": "#0e1222"}[P]
    beiral = (Y >= 101) & (Y < 106)
    cor[beiral] = hexa({"manha": "#7a4030", "tarde": "#5a2420", "noite": "#140c18"}[P])
    cor[beiral & ((X % 4) == 0)] *= 0.6
    cor[(Y == 101)] = cor[(Y == 101)] * 0.5 + hexa(ceu[1]) * 0.3
    sombra_beiral = np.clip(1 - (Y - 106) / 8, 0, 1) * 0.5
    casa = (Y >= 106) & (Y < 166)
    rb = 0.92 + 0.1 * (ruido(62, 4) - 0.5)
    cor[casa] = (hexa(tom_c) * rb[:, :, None] * (1 - sombra_beiral[:, :, None]))[casa]
    enx = casa & (((X - 452) % 30 < 2) | (np.abs(Y - 126) < 1.2) | (np.abs(Y - 150) < 1.2) |
                  ((np.abs((X - 452) % 30 - (Y - 126) * 1.2) < 1.2) & (Y > 126) & (Y < 150)))
    cor[enx] = hexa(tom_m)
    jan = rect(476, 130, 490, 146)
    luz_j = {"manha": "#3a4048", "tarde": "#ffb060", "noite": "#ffb85a"}[P]
    cor[jan] = hexa(luz_j)
    cor[jan & ((np.abs(X - 483) < 0.6) | (np.abs(Y - 138) < 0.6))] = hexa(tom_m)
    cor[rect(474, 146, 492, 148)] = hexa(tom_m) * 1.4
    soco = (Y >= 160) & (Y < 168)
    cor[soco] = hexa({"manha": "#8a8278", "tarde": "#5e4a48", "noite": "#161a2a"}[P]) * (0.85 + 0.25 * hash2(np.floor(X / 7), np.floor(Y / 4), 63))[soco][:, None]
    # Calçamento (y 168..212) em perspectiva, pedras ficando menores ao longe.
    ch = Y >= 168
    prof = (Y - 166) / 46
    lin = np.floor(np.sqrt(np.maximum(prof, 0)) * 9)
    alt = np.sqrt(np.maximum(prof, 0)) * 9 % 1
    col = np.floor((X + hash2(lin, 1, 64) * 9) / (3 + prof * 7))
    hp = hash2(col, lin, 65)
    base = {"manha": "#8a8070", "tarde": "#6a4a3e", "noite": "#121626"}[P]
    v = 0.8 + 0.25 * hp + 0.2 * (alt < 0.35)
    cor[ch] = (hexa(base) * v[:, :, None])[ch]
    jun = ch & ((alt > 0.82) | (((X + hash2(lin, 1, 64) * 9) % (3 + prof * 7)) < 0.9))
    cor[jun] *= 0.45
    # Sombra da casa e da carroça no chão (manhã e tarde).
    if P != "noite":
        som = ch & (Y < 178 + (X - 458) * 0.1)
        cor[som] *= 0.7
    # A carroça: caixa, toldo e rodas.
    caixa = rect(462, 160, 530, 174)
    tb = 0.45 + 0.25 * (Y == 160) - 0.2 * (((Y - 160) % 5) == 0) + 0.1 * (ruido(66, 8, 1) - 0.5)
    madeira = misturar("#3a2412", "#a07048", 0.5) * k
    cor[caixa] = (madeira[None, None] * (0.6 + tb[:, :, None]))[caixa]
    lona = (Y >= 128) & (Y < 160) & (X >= 464) & (X < 530) & (Y > 160 - 32 * np.sqrt(np.clip(1 - ((X - 497) / 40) ** 2, 0, 1)))
    arcos = lona & (((X - 464) % 14) < 1.2)
    vl = 0.85 + 0.15 * np.sin((X - 464) * 0.45) - 0.003 * (Y - 128)
    cor_lona = hexa({"manha": "#e8e0cc", "tarde": "#e0a880", "noite": "#3a4260"}[P])
    cor[lona] = (cor_lona * vl[:, :, None])[lona]
    cor[arcos] *= 0.7
    faixa = lona & (np.abs(Y - 150) < 2.2)
    cor[faixa] = hexa({"manha": "#b02a20", "tarde": "#a02418", "noite": "#3a1020"}[P])
    # Mastro e lanterna da carroça.
    lx, ly = LANT_RUA
    cor[rect(462, 138, 464, 174)] = hexa("#20140c") * (0.5 + k)
    cor[rect(462, 140, lx + 1, 142)] = hexa("#20140c") * (0.5 + k)
    lant = rect(lx - 3, ly - 4, lx + 4, ly + 5)
    acesa = P != "manha"
    cor[lant] = hexa("#ffd27a" if acesa else "#4a4a40") * (1.0 if acesa else k)
    cor[rect(lx - 4, ly - 6, lx + 5, ly - 4)] = hexa("#181010")
    cor[rect(lx - 3, ly + 5, lx + 4, ly + 6)] = hexa("#181010")
    cor[lant & (X == lx)] *= 0.6
    if acesa:
        kk = 1.0 if P == "noite" else 0.4
        d = np.hypot(X - lx, (Y - ly) * 0.9)
        brilho = np.clip(1 - d / 34, 0, 1) ** 2 * kk
        cor += hexa("#ff9a40")[None, None] * brilho[:, :, None] * 0.9
    # Rodas (por cima da caixa).
    for (rx_, ry_, rr) in ((500, 186, 17), (470, 190, 13)):
        d = np.hypot(X - rx_, Y - ry_)
        ang = np.arctan2(Y - ry_, X - rx_)
        aro = (d < rr) & (d > rr - 2.2)
        raio = (d < rr - 2) & (np.abs(((ang + 0.15) % (math.pi / 5)) - 0.15) * d < 0.8)
        cubo = d < 2.6
        escura = hexa("#2a1a0e") * (0.4 + k)
        cor[aro | raio | cubo] = escura
        cor[aro & (Y < ry_)] = escura * 1.5
    # Luz da hora: a manhã clara e quente, a tarde em contraluz, a noite azul.
    if P == "manha":
        cor *= 1.05
    return cor


# ─────────────────────────────── Porta, bandeira e lanterna de alarme ───────────────────────────────
def porta() -> tuple[Camada, Camada, np.ndarray]:
    """Arco de pedra com aduelas e fecho, ombreiras de cantaria, soleira gasta, bandeira com grade de ferro em leque,
    verga de madeira e as duas folhas de tábuas (a esquerda aberta para dentro, a direita entreaberta), com as
    travessas, a diagonal, cravos, ferrolho e argola. Devolve (albedo, emissivo, máscara do que é vão aberto)."""
    c, e = Camada(), Camada()
    x0, y0, x1, y1 = PORTA
    cx = (x0 + x1) / 2
    yc = 159.4
    R = yc - ARCO_TOPO
    d = np.hypot(X + 0.5 - cx, Y + 0.5 - yc)
    nf = ruido(71, 2)
    # Aduelas do arco (anel de 9) e fecho saliente.
    anel = (d >= R) & (d < R + 9) & (Y < y0 + 2)
    ang = np.arctan2(Y + 0.5 - yc, X + 0.5 - cx)
    blk = np.floor((ang + math.pi) / 0.11)
    hb = hash2(blk, 1, 72)
    ta = 0.5 + 0.2 * (hb - 0.5) + 0.15 * (X < cx) - 0.18 * (d > R + 7.5) + 0.12 * (d < R + 1.2) + 0.08 * (nf - 0.5)
    c.r(anel, np.clip(ta, 0, 0.99), CANTARIA)
    c.m(anel & (np.abs(((ang + math.pi) % 0.11)) < 0.012), "#070607")
    c.m((d >= R + 9) & (d < R + 10) & (Y < y0 + 2), "#050405", 0.6)
    fecho = poly([(cx - 6, ARCO_TOPO - 11), (cx + 6, ARCO_TOPO - 11), (cx + 5, ARCO_TOPO + 1), (cx - 5, ARCO_TOPO + 1)])
    c.r(fecho, np.clip(0.62 + 0.2 * (Y < ARCO_TOPO - 9) - 0.2 * (X > cx + 3) + 0.06 * (nf - 0.5), 0, 0.99), CANTARIA)
    c.m(fecho & (np.abs(Y - (ARCO_TOPO - 5)) < 0.5) & (np.abs(X - cx) < 3), "#2a2224")   # o ano gravado
    # Ombreiras de cantaria alternadas (quoins).
    for (a, b) in ((x0 - 10, x0), (x1, x1 + 10)):
        omb = rect(a, y0 - 4, b, y1)
        fi = np.floor((Y - y0 + 4) / 12)
        curto = (fi % 2) == 1
        dentro_omb = np.where(curto, (X >= (a + 3 if a < x0 else a)) & (X < (b if a < x0 else b - 3)), True)
        q = omb & dentro_omb
        tq = 0.5 + 0.2 * (hash2(fi, a, 73) - 0.5) + 0.18 * (((Y - y0 + 4) % 12) == 1) - 0.16 * (((Y - y0 + 4) % 12) == 11)
        tq += 0.1 * (X == a + (3 if curto.any() and a < x0 else 0)) - 0.12 * (X >= b - 1) + 0.08 * (nf - 0.5)
        c.r(q, np.clip(tq, 0, 0.99), CANTARIA)
        c.m(q & (((Y - y0 + 4) % 12) < 1), "#070607")
        c.m(q & (hash2(fi, a, 74) > 0.7) & (((Y - y0 + 4) % 12) > 8) & ((X % 3) == 0), "#5a4c4a", 0.5)
    # Soleira de pedra gasta no meio.
    sol = rect(x0 - 12, y1 - 2, x1 + 12, y1 + 4)
    gasto = np.exp(-((X - 484) / 22) ** 2)
    c.r(sol, np.clip(0.48 + 0.25 * (Y == y1 - 2) - 0.12 * (Y > y1 + 1) + 0.12 * gasto + 0.06 * (nf - 0.5), 0, 0.99), CANTARIA)
    c.m(sol & (Y == y1 - 1) & (gasto > 0.4), "#7a6a64", 0.5)
    c.m(rect(x0 - 12, y1 + 4, x1 + 12, y1 + 5), "#030303", 0.7)
    # Vão: profundidade da parede (espessura) e o que se vê lá fora.
    vao_ret = rect(x0, y0, x1, y1 - 2)
    bandeira = (d < R) & (Y < y0) & (Y >= ARCO_TOPO)
    fora = rua()
    # Grade em leque da bandeira e a verga de madeira.
    angb = np.arctan2(Y + 0.5 - (y0 + 2), X + 0.5 - cx)
    raios = (np.abs(((angb + math.pi) % (math.pi / 9)) - math.pi / 18) < 0.06) | (np.hypot(X - cx, Y - y0 - 2) < 9.5)
    aro_b = bandeira & (d > R - 1.6)
    grade = bandeira & (raios | aro_b)
    vidro_b = bandeira & ~grade
    c.r(grade, np.clip(0.4 + 0.25 * (Y < y0 - 8), 0, 0.99), FERRO)
    c.m(bandeira & (np.hypot(X - cx, Y - y0 - 2) < 7.5) & (np.hypot(X - cx, Y - y0 - 2) > 5), "#3a3a42")
    verga = rect(x0 - 2, y0 - 3, x1 + 2, y0 + 2)
    c.r(verga, np.clip(0.5 + 0.28 * (Y == y0 - 3) - 0.22 * (Y >= y0 + 1) + 0.12 * (ruido(75, 12, 1) - 0.5), 0, 0.99), CARVALHO)
    for xr in range(x0 + 4, x1, 12):
        rebite(c, xr, y0 - 1, FERRO)
    # Folha direita, quase fechada (vista por dentro): tábuas, travessas, diagonal, cravos, ferrolho.
    def folha(pts, s_de, nome_semente) -> np.ndarray:
        m = poly(pts)
        (ax, ay0), (bx, by0), (bx2, by1), (ax2, ay1) = pts  # dobradiça (a) e beira livre (b)
        s = np.clip((X + 0.5 - ax) / (bx - ax), 0, 1)
        ytop = ay0 + (by0 - ay0) * s
        ybot = ay1 + (by1 - ay1) * s
        t = (Y + 0.5 - ytop) / np.maximum(ybot - ytop, 1)
        vv = ruido(nome_semente, 1, 12)
        tab = np.floor(s * 4)
        ts = s * 4 % 1
        tf = 0.4 + 0.12 * (vv - 0.5) + 0.1 * (hash2(tab, 1, nome_semente) - 0.5) + s_de * (s - 0.5)
        tf -= 0.18 * (ts < 0.08)
        c.r(m, np.clip(tf, 0, 0.99), CARVALHO)
        c.m(m & (ts < 0.06), "#0c0704")
        trav = m & ((np.abs(t - 0.14) < 0.045) | (np.abs(t - 0.55) < 0.045) | (np.abs(t - 0.9) < 0.045))
        c.r(trav, np.clip(0.55 + 0.2 * (np.abs(t - 0.14) < 0.045) * 0 + 0.15 * (vv - 0.5) + 0.1 * ((t * 60) % 3 < 1), 0, 0.99), CARVALHO)
        c.m(m & ((np.abs(t - 0.14 - 0.045) < 0.008) | (np.abs(t - 0.55 - 0.045) < 0.008) | (np.abs(t - 0.9 - 0.045) < 0.008)), "#0a0604", 0.8)
        diag = m & (np.abs((t - 0.19) - (1 - s) * 0.31) < 0.03) & (t > 0.19) & (t < 0.5)
        diag |= m & (np.abs((t - 0.6) - (1 - s) * 0.26) < 0.03) & (t > 0.6) & (t < 0.85)
        c.r(diag, np.clip(0.5 + 0.12 * (vv - 0.5), 0, 0.99), CARVALHO)
        cravos = m & (np.abs(t - 0.14) < 0.03) | m & (np.abs(t - 0.55) < 0.03) | m & (np.abs(t - 0.9) < 0.03)
        cravos &= (np.abs(ts - 0.5) < 0.12)
        c.m(cravos, "#2a2a30")
        return m

    m_dir = folha([(x1, y0), (FRESTA_X, y0 - 1), (FRESTA_X, y1 + 1), (x1, y1)], -0.1, 76)
    # Espessura da beira livre da folha direita (pega luz de fora).
    c.r(rect(FRESTA_X, y0 - 1, FRESTA_X + 2, y1 + 1), np.clip(0.62 + 0.1 * ruido(77, 2), 0, 0.99), CARVALHO)
    # Ferrolho e argola na folha direita; suportes vazios da tranca.
    c.r(rect(FRESTA_X + 4, 160, FRESTA_X + 16, 163), np.clip(0.5 + 0.25 * (Y == 160), 0, 0.99), FERRO)
    tubo(c, [(FRESTA_X + 6, 158), (FRESTA_X + 6, 165)], 1.2, FERRO)
    c.m(elip(FRESTA_X + 10, 172, 3.6, 3.6) & ~elip(FRESTA_X + 10, 172, 2.2, 2.2), "#4a4a56")
    c.m(elip(FRESTA_X + 10, 172, 3.6, 3.6) & ~elip(FRESTA_X + 10, 172, 2.2, 2.2) & (Y < 171), "#8a8a98")
    for yy in (142, 186):
        c.r(rect(x1 - 6, yy, x1 - 1, yy + 6) & ~rect(x1 - 5, yy + 2, x1 - 1, yy + 4), 0.45, FERRO)
    # Folha esquerda, aberta para dentro: maior e mais baixa na beira livre (está mais perto).
    m_esq = folha([(x0, y0), (FOLHA_E, y0 - 7), (FOLHA_E, y1 + 11), (x0, y1)], 0.12, 78)
    esp = poly([(FOLHA_E - 3, y0 - 7), (FOLHA_E, y0 - 7), (FOLHA_E, y1 + 11), (FOLHA_E - 3, y1 + 11)])
    c.r(esp, np.clip(0.3 + 0.2 * (X == FOLHA_E - 3) + 0.1 * ruido(79, 2), 0, 0.99), CARVALHO)
    c.m(poly([(FOLHA_E - 3, y0 - 8), (FOLHA_E, y0 - 8), (FOLHA_E, y0 - 7), (FOLHA_E - 3, y0 - 7)]), "#a68252")
    tubo(c, [(FOLHA_E + 4, 168), (FOLHA_E + 4, 176)], 1.1, FERRO)                       # puxador
    c.m(elip(FOLHA_E + 6, 160, 1.4, 1.4), "#1a1a20")
    # Pinos das dobradiças (ferro) nas ombreiras.
    for yy in (y0 + 12, y1 - 16):
        c.r(rect(x0 - 1, yy, x0 + 2, yy + 7), np.clip(0.5 + 0.3 * (X == x0 - 1), 0, 0.99), FERRO)
        c.r(rect(x1 - 2, yy, x1 + 1, yy + 7), np.clip(0.4 + 0.2 * (X == x1 - 2), 0, 0.99), FERRO)
    c.contornar("#050304", 0.5)
    # O vão aberto: fresta entre as folhas (e o chão de fora) e os vidros da bandeira.
    aberto = (vao_ret & ~m_dir & ~m_esq & (X >= x0) & (X < FRESTA_X)) | vidro_b
    e.c[aberto, :3] = fora[aberto]
    e.c[aberto, 3] = 1.0
    c.m(aberto, "#000000")
    return c, e, aberto


def alarme() -> tuple[Camada, Camada]:
    """Lanterna de alarme: placa e braço de ferro em voluta, argola, chapéu de quatro águas, gaiola com vidros
    vermelhos, a chama lá dentro, bacia de pingos; a sineta de latão com o badalo e o cordão com a borla que desce
    pela parede até a mão de quem chega."""
    c, e = Camada(), Camada()
    ax, ay = ALARME
    # Placa na parede e o braço.
    c.r(elip(ax, 34, 4, 2.6), np.clip(0.5 - (Y - 34) * 0.12, 0, 0.99), FERRO)
    tubo(c, [(ax, 36), (ax, 44)], 1.2, FERRO)
    tubo(c, [(ax - 1, 40), (ax - 7, 38), (ax - 9, 42), (ax - 6, 44)], 0.7, FERRO)     # voluta
    tubo(c, [(ax + 1, 38), (ax + 58, 38), (ax + 62, 41)], 0.9, FERRO)                  # braço da sineta
    tubo(c, [(ax + 6, 38), (ax + 12, 34), (ax + 20, 34), (ax + 26, 38)], 0.6, FERRO)     # voluta do braço
    c.r(elip(ax + 58, 34, 3, 2), 0.45, FERRO)
    c.m(elip(ax, 46, 2.2, 2.2) & ~elip(ax, 46, 1.0, 1.0), "#5a5a66")                    # argola
    # Chapéu de quatro águas com borda e respiro.
    chap = poly([(ax - 2, 48), (ax + 3, 48), (ax + 11, 56), (ax - 10, 56)])
    c.r(chap, np.clip(0.45 - (X - ax) * 0.04 + 0.12 * (Y < 50) + 0.06 * ruido(81, 1.3), 0, 0.99), FERRO)
    c.r(rect(ax - 11, 56, ax + 12, 58), np.clip(0.55 + 0.25 * (Y == 56) - (X - ax) * 0.02, 0, 0.99), FERRO)
    for k in range(-8, 10, 3):
        rebite(c, ax + k, 57, FERRO)
    # Gaiola: três montantes, a cinta do meio e os vidros vermelhos (emissivos).
    gx0, gx1, gy0, gy1 = ax - 8, ax + 9, 58, 76
    vid = rect(gx0, gy0, gx1, gy1)
    mont = vid & ((np.abs(X - gx0) < 1.5) | (np.abs(X - (gx1 - 1)) < 1.5) | (np.abs(X - ax) < 1) | (np.abs(Y - 67) < 1))
    c.r(mont, np.clip(0.45 - (X - ax) * 0.03 + 0.2 * (np.abs(X - gx0) < 1), 0, 0.99), FERRO)
    vidros = vid & ~mont
    c.m(vidros, "#000000")
    u = (X - ax) / 8
    vcor = np.stack([0.95 - 0.15 * np.abs(u), 0.12 + 0.12 * (1 - np.abs(u)) ** 2, 0.08 + 0.02 * (1 - np.abs(u))], 2)
    # a chama lá dentro clareia o meio dos vidros (amarelo-alaranjado atrás do vermelho)
    nucleo = np.exp(-((X - ax) / 3.2) ** 2 - ((Y - 70) / 4.5) ** 2)
    vcor = vcor + np.stack([0.05 + 0 * u, 0.55 * nucleo, 0.18 * nucleo], 2)
    vcor = vcor * (0.82 + 0.18 * hash2(np.floor(X / 2), np.floor(Y / 3), 82))[:, :, None]  # bolhas do vidro soprado
    e.c[vidros, :3] = vcor[vidros]
    e.c[vidros, 3] = 1.0
    e.m(vidros & (np.abs(X - (gx0 + 2)) < 0.6) & (Y < 66), "#ffd0c0", 0.7)               # reflexo no vidro
    # Base com bacia de pingos e o pingente.
    c.r(rect(gx0 - 2, gy1, gx1 + 2, gy1 + 2), np.clip(0.55 + 0.25 * (Y == gy1) - (X - ax) * 0.02, 0, 0.99), FERRO)
    c.r(poly([(gx0, gy1 + 2), (gx1, gy1 + 2), (ax + 4, gy1 + 6), (ax - 3, gy1 + 6)]), np.clip(0.4 - (X - ax) * 0.04, 0, 0.99), FERRO)
    tubo(c, [(ax + 0.5, gy1 + 6), (ax + 0.5, gy1 + 9)], 0.8, LATAO)
    c.r(elip(ax + 0.5, gy1 + 10, 1.6, 1.6), 0.7, LATAO)
    # Sineta de latão pendurada na ponta do braço, com o badalo, e o cordão até a borla.
    sx, sy = ax + 62, 42
    tubo(c, [(sx, 41), (sx, 44)], 0.6, FERRO)
    perfil = np.where(Y < 46, 2.2 + (Y - 44) * 0.5, 3.2 + (Y - 46) * 0.25 + np.clip(Y - 51, 0, 2) * 1.0)
    sino = (np.abs(X + 0.5 - sx - 0.5) < perfil) & (Y >= 44) & (Y < 54)
    c.r(sino, np.clip(0.72 - 0.2 * (X - sx) / 4 + 0.08 * (Y < 47) - 0.15 * (Y > 52), 0, 0.99), LATAO)
    c.m(sino & (np.abs(Y - 51) < 0.5), "#4e320e", 0.6)                                  # o friso da boca
    c.m(sino & (np.abs(X - sx + 1.5) < 0.5) & (Y < 51), "#fff0b8", 0.6)
    c.m(elip(sx + 0.5, 54.5, 1.1, 1.1), "#4e320e")                                        # badalo
    corda = rampa(["#2a1810", "#4a2a1a", "#6e3e26", "#94583a"])
    pts = [(sx + 0.5, 55)]
    for t in np.linspace(0, 1, 12)[1:]:
        pts.append((sx + 0.5 + 1.5 * math.sin(t * 2.4), 55 + 52 * t))
    tubo(c, pts, 0.7, corda)
    for k in range(6):
        c.p(pts[2 * k][0], pts[2 * k][1], "#2a1810", 0.6)
    bx, by = pts[-1]
    c.r(poly([(bx - 1, by), (bx + 2, by), (bx + 3, by + 7), (bx - 2, by + 7)]), np.clip(0.5 - 0.1 * (X - bx), 0, 0.99), COURO_V)
    for k in range(-2, 4):
        c.p(bx + k * 0.8, by + 8, "#701c14")
    c.contornar("#060404", 0.5)
    if True:  # a chama aparece pelos vidros
        e.m(elip(ax + 0.5, 71, 1.4, 3.0), "#ffd27a")
        e.m(elip(ax + 0.5, 72, 0.8, 1.6), "#fff4d0")
    return c, e


def lamparina() -> tuple[Camada, Camada]:
    """Lamparina de parede: placa e braço de ferro com voluta, reservatório de latão, chaminé de vidro e a chama."""
    c, e = Camada(), Camada()
    fx, fy = LAMP
    c.r(elip(fx - 11, fy + 6, 2.5, 5), np.clip(0.5 - (Y - fy - 6) * 0.06, 0, 0.99), FERRO)
    tubo(c, [(fx - 10, fy + 4), (fx - 4, fy + 3), (fx, fy - 6)], 0.8, FERRO)
    tubo(c, [(fx - 9, fy + 8), (fx - 7, fy + 11), (fx - 4, fy + 10), (fx - 5, fy + 8)], 0.6, FERRO)
    tubo(c, [(fx, fy - 6), (fx, fy - 9)], 0.6, FERRO)
    c.r(poly([(fx - 4, fy - 5), (fx + 5, fy - 5), (fx + 3, fy - 7), (fx - 2, fy - 7)]), 0.5, LATAO)
    cham = rect(fx - 2, fy - 4, fx + 3, fy + 4)
    c.m(cham, "#2a3a38", 0.35)
    c.m(cham & (X == fx - 2), "#d8f0e8", 0.55)
    c.m(cham & (X == fx + 2), "#ffffff", 0.18)
    c.r(elip(fx + 0.5, fy + 6, 4.5, 2.6), np.clip(0.55 - (X - fx) * 0.08 - (Y - fy - 6) * 0.1, 0, 0.99), LATAO)
    c.r(rect(fx - 3, fy + 4, fx + 4, fy + 5), 0.75, LATAO)
    c.r(rect(fx - 1, fy + 8, fx + 2, fy + 10), 0.35, LATAO)
    if PERIODO != "manha":
        chama(e, fx, fy)
    else:
        c.p(fx + 0.5, fy + 2, "#1a1008")
    # Lanterna de vela de ferro furado, pendurada num prego do esteio esquerdo.
    vx, vy = VELA
    tubo(c, [(vx - 6, vy - 14), (vx, vy - 10)], 0.6, FERRO)
    c.m(elip(vx - 6, vy - 14, 1.2, 1.2), "#4a4a56")
    c.m(elip(vx, vy - 9, 1.6, 1.6) & ~elip(vx, vy - 9, 0.7, 0.7), "#5a5a66")
    c.r(poly([(vx - 1, vy - 8), (vx + 2, vy - 8), (vx + 5, vy - 4), (vx - 4, vy - 4)]), np.clip(0.5 - (X - vx) * 0.06, 0, 0.99), FERRO)
    gaiola = rect(vx - 4, vy - 4, vx + 5, vy + 7)
    furos = gaiola & (((X + (Y % 2)) % 2) == 0) & ((Y % 2) == 0) & (X > vx - 3) & (X < vx + 4)
    c.r(gaiola, np.clip(0.42 - (X - vx) * 0.05 + 0.1 * (Y < vy - 2), 0, 0.99), FERRO)
    c.m(furos, "#000000")
    c.r(rect(vx - 5, vy + 7, vx + 6, vy + 9), 0.5, FERRO)
    if PERIODO != "manha":
        e.m(furos, "#ffb050", 0.9)
        e.m(furos & (np.abs(X - vx) < 2) & (np.abs(Y - vy - 2) < 3), "#ffe8a0")
    return c, e


# ─────────────────────────────── Quadro de plantão ───────────────────────────────
def quadro() -> Camada:
    """Quadro de plantão: moldura de carvalho com cantoneiras, placa de latão, fundo de ardósia com marcas de giz,
    três fileiras de ganchos com as fichas de pergaminho (rabiscos, fita de triagem vermelha, amarela ou verde, lacre),
    e a prateleirinha com a ampulheta, o tinteiro com a pena e o maço de fichas em branco."""
    c = Camada()
    x0, y0, x1, y1 = 330, 36, 430, 100
    veio = ruido(91, 10, 1)
    c.r(rect(x0, y0, x1, y1), np.clip(0.48 + 0.2 * (X < x0 + 2) + 0.2 * (Y < y0 + 2) - 0.25 * (X > x1 - 3) - 0.25 * (Y > y1 - 3) + 0.15 * (veio - 0.5), 0, 0.99), CARVALHO)
    fundo = rect(x0 + 4, y0 + 4, x1 - 4, y1 - 4)
    c.r(fundo, np.clip(0.45 + 0.15 * (ruido(92, 6) - 0.5) - 0.2 * (Y < y0 + 6), 0, 0.99), ARDOSIA)
    giz = fundo & (ruido(93, 9, 2) > 0.7) & (ruido(94, 2) > 0.5)
    c.m(giz, "#6a7078", 0.25)
    for (qx, qy) in ((x0, y0), (x1 - 5, y0), (x0, y1 - 5), (x1 - 5, y1 - 5)):
        c.r(rect(qx, qy, qx + 5, qy + 5) & ~rect(qx + 1, qy + 1, qx + 4, qy + 4), 0.5, FERRO)
        rebite(c, qx + 2, qy + 2, FERRO)
    # Placa de latão no alto (com a palavra gravada em riscos).
    pl = rect(366, y0 - 3, 396, y0 + 5)
    c.r(pl, np.clip(0.62 + 0.25 * (Y == y0 - 3) - 0.25 * (Y == y0 + 4) - 0.004 * (X - 366), 0, 0.99), LATAO)
    for k in range(369, 394, 3):
        c.m(rect(k, y0, k + 2, y0 + 2), "#4e320e", 0.85)
    # Fichas.
    g = np.random.default_rng(95)
    fitas = ["#c0281c", "#c0281c", "#d8a020", "#3a8a3a", "#d8a020", "#3a8a3a", "#c0281c"]
    for i, yh in enumerate((46, 62, 78)):
        c.m(rect(x0 + 5, yh - 2, x1 - 5, yh - 1), "#3a2412", 0.6)  # régua dos ganchos
        for j in range(7):
            hx = x0 + 9 + j * 12.5
            c.p(hx + 4, yh - 1, "#8a8a98")
            c.p(hx + 4, yh, "#4a4a56")
            if g.random() < 0.14:
                continue
            w, h = 9, 13
            inc = int(g.integers(-1, 2))
            ficha = poly([(hx, yh + 1), (hx + w, yh + 1), (hx + w + inc, yh + 1 + h), (hx + inc, yh + 1 + h)])
            c.r(ficha, np.clip(0.62 + 0.15 * (Y == yh + 1) - 0.25 * (X >= hx + w - 1 + inc * (Y - yh) / h) + 0.08 * (ruido(96 + i * 7 + j, 2) - 0.5), 0, 0.99), PERGAMINHO)
            for ln in range(4):
                yl = yh + 4 + ln * 2.4
                comp_ = int(g.integers(3, 7))
                for k in range(comp_):
                    if g.random() < 0.8:
                        c.p(hx + 1.5 + k + inc * (yl - yh) / h, yl, "#3a2a18", 0.75)
            cor = fitas[int(g.integers(0, len(fitas)))]
            c.m(rect(hx + w - 3, yh + 1, hx + w, yh + 5), cor)                     # a fita da triagem
            c.m(rect(hx + w - 3, yh + 1, hx + w, yh + 2), "#ffffff", 0.25)
            if g.random() < 0.3:
                c.m(elip(hx + 3 + inc, yh + h - 1, 1.6, 1.4), "#8a1a14")           # lacre
                c.p(hx + 2.5 + inc, yh + h - 1.5, "#d84a3a")
            c.p(hx + 4, yh + 1, "#14100a")                                           # o furo no gancho
    # Na régua de baixo, como prateleira: ampulheta, tinteiro com a pena e o maço de fichas em branco.
    ys = RODA_Y - 2
    ax_ = 344
    c.r(rect(ax_ - 4, ys - 2, ax_ + 5, ys), 0.55, MADEIRA)
    c.r(rect(ax_ - 4, ys - 16, ax_ + 5, ys - 14), 0.6, MADEIRA)
    for xx in (ax_ - 3, ax_ + 3):
        c.r(rect(xx, ys - 14, xx + 1, ys - 2), 0.5, MADEIRA)
    amp = (np.abs(X - ax_ - 0.5) < 0.5 + 2.6 * np.abs(Y - (ys - 8)) / 6) & (Y >= ys - 14) & (Y < ys - 2)
    c.m(amp, "#9ab0b0", 0.4)
    c.m(amp & (Y > ys - 6), "#c8a868")
    c.m(amp & (Y < ys - 11), "#c8a868")
    tubo(c, [(360, ys - 1), (360, ys - 4)], 3.2, rampa(["#060608", "#101018", "#1a1a26", "#2a2a3a"]))
    c.m(rect(357, ys - 6, 364, ys - 4), "#1a1a26")
    tubo(c, [(361, ys - 5), (366, ys - 15)], 0.6, ATADURA)
    for k in range(5):
        c.p(363 + k * 0.7, ys - 9 - k * 1.3, "#ccc8bc")
        c.p(364.5 + k * 0.7, ys - 9.5 - k * 1.3, "#94928a")
    for k in range(5):
        c.r(rect(404 + (k % 2), ys - 1 - k, 418 + (k % 2), ys - k), np.where(k == 4, 0.7, 0.45), PERGAMINHO)
    c.contornar("#060404", 0.5)
    return c


# ─────────────────────────────── Lado calmo: armário do gesso, balde, banco ───────────────────────────────
def armario() -> Camada:
    """Armário do gesso: cornija em degraus, porta esquerda fechada com almofadas, fechadura e dobradiças, porta direita
    aberta para a frente; dentro, potes de pó de gesso amarrados com pano, pirâmide de rolos de atadura, rolos de
    gesso em pé, panos dobrados, a lata com a tesoura e a bacia."""
    c = Camada()
    x0, x1, y0, y1 = 20, 146, 56, CHAO_Y
    veio = ruido(101, 10, 1)
    vv = ruido(102, 1, 10)
    corpo = rect(x0, y0, x1, y1)
    c.r(corpo, np.clip(0.42 + 0.15 * (vv - 0.5), 0, 0.99), MADEIRA)
    # Cornija em três degraus e o rodapé.
    for k, (dx, yy, hh) in enumerate(((4, y0 - 8, 3), (2, y0 - 5, 3), (0, y0 - 2, 3))):
        cr = rect(x0 - dx, yy, x1 + dx, yy + hh)
        c.r(cr, np.clip(0.55 + 0.25 * (Y == yy) - 0.2 * (Y == yy + hh - 1) + 0.1 * (veio - 0.5) - 0.05 * k, 0, 0.99), MADEIRA)
    c.r(rect(x0 - 2, y1 - 8, x1 + 2, y1), np.clip(0.45 + 0.25 * (Y == y1 - 8) + 0.1 * (veio - 0.5), 0, 0.99), MADEIRA)
    # Porta esquerda (fechada): almofadas em relevo, dobradiças e espelho da fechadura.
    px0, px1 = x0 + 5, 83
    for (ay, by) in ((y0 + 8, 116), (124, y1 - 14)):
        alm = rect(px0 + 5, ay, px1 - 5, by)
        c.r(alm, np.clip(0.5 + 0.22 * ((X == px0 + 5) | (Y == ay)) - 0.22 * ((X == px1 - 6) | (Y == by - 1)) + 0.12 * (vv - 0.5), 0, 0.99), MADEIRA)
        c.r(rect(px0 + 8, ay + 3, px1 - 8, by - 3), np.clip(0.4 + 0.12 * (vv - 0.5), 0, 0.99), MADEIRA)
    c.m(rect(px1, y0, px1 + 1, y1 - 8), "#080402")
    for yy in (y0 + 10, y1 - 24):
        c.r(rect(px0 - 4, yy, px0 + 6, yy + 3), np.clip(0.45 + 0.2 * (Y == yy), 0, 0.99), FERRO)
    c.r(rect(px1 - 8, 120, px1 - 3, 130), np.clip(0.55 + 0.2 * (X == px1 - 8), 0, 0.99), LATAO)
    c.m(rect(px1 - 6, 123, px1 - 5, 127), "#120a04")
    # Interior (porta direita aberta): fundo escuro, prateleiras com quina de luz.
    ix0, ix1 = 85, x1 - 5
    interior = rect(ix0, y0 + 2, ix1, y1 - 8)
    c.r(interior, np.clip(0.12 + 0.08 * (vv - 0.5) + 0.06 * ((X - ix0) % 9 < 1), 0, 0.99), MADEIRA)
    prats = (84, 116, 148, 180)
    for yp in prats:
        c.r(rect(ix0, yp, ix1, yp + 3), np.clip(0.55 + 0.3 * (Y == yp) - 0.2 * (Y == yp + 2) + 0.1 * (veio - 0.5), 0, 0.99), MADEIRA)
        c.m(rect(ix0, yp + 3, ix1, yp + 5), "#000000", 0.5)
    g = np.random.default_rng(103)
    # Prateleira 1: três potes de barro vidrado com pano amarrado na boca e rótulo.
    for k, xp in enumerate((92, 108, 124)):
        hh = 18 + (k % 2) * 3
        pot = elip(xp + 6, 84 - hh / 2, 6.5, hh / 2) & (Y < 84) & (Y > 84 - hh)
        c.r(pot, np.clip(0.5 - 0.35 * (X - xp - 6) / 6.5 + 0.1 * (Y < 84 - hh + 4), 0, 0.99), LOUCA)
        c.m(pot & (np.abs(X - xp - 3) < 0.6), "#c4b49a", 0.5)
        c.r(rect(xp + 1, 84 - hh - 2, xp + 12, 84 - hh + 2), np.clip(0.6 + 0.2 * (Y == 84 - hh - 2), 0, 0.99), LONA)
        c.m(rect(xp + 1, 84 - hh + 2, xp + 12, 84 - hh + 3), "#5a2a18")
        c.r(rect(xp + 3, 84 - hh / 2 - 2, xp + 10, 84 - hh / 2 + 3), 0.6, PERGAMINHO)
        c.p(xp + 5, 84 - hh / 2, "#3a2a18")
        c.p(xp + 7, 84 - hh / 2, "#3a2a18")
    # Prateleira 2: pirâmide de rolos de atadura vistos de topo (espiral) e dois em pé.
    for (lin, n) in ((0, 4), (1, 3), (2, 2)):
        for j in range(n):
            rx_ = ix0 + 6 + lin * 4 + j * 9
            ry_ = 116 - 4.6 - lin * 8.4
            d = np.hypot(X - rx_, Y - ry_)
            rolo = d < 4.5
            c.r(rolo, np.clip(0.62 - 0.08 * (X - rx_) - 0.08 * (Y - ry_) + 0.12 * (np.sin(d * 2.6 + np.arctan2(Y - ry_, X - rx_)) > 0.4), 0, 0.99), ATADURA)
            c.m(d < 1.1, "#2a2a26")
    for xr in (124, 132):
        rol = rect(xr, 96, xr + 7, 116)
        c.r(rol, np.clip(0.55 - 0.3 * (X - xr - 3.5) / 3.5 + 0.08 * ((Y + X) % 3 == 0), 0, 0.99), GESSO)
        c.r(elip(xr + 3.5, 96, 3.5, 1.4), 0.75, GESSO)
    # Prateleira 3: rolos de gesso em pé (trama de gaze) e uma pilha de panos.
    for k in range(4):
        xr = ix0 + 2 + k * 8
        hh = 22 - (k % 2) * 3
        rol = rect(xr, 148 - hh, xr + 7, 148)
        c.r(rol, np.clip(0.55 - 0.3 * (X - xr - 3.5) / 3.5 + 0.1 * (((X - xr) + (Y % 2)) % 2 == 0) - 0.05 * (k % 2), 0, 0.99), GESSO)
        c.r(elip(xr + 3.5, 148 - hh, 3.5, 1.4), 0.78, GESSO)
        c.m(elip(xr + 3.5, 148 - hh, 1.0, 0.5), "#433d2e")
    for k in range(5):
        yy = 148 - 3 - k * 3
        c.r(rect(119 + (k % 2), yy, 139 - (k % 2), yy + 3), np.clip(0.4 + 0.3 * (Y == yy) + 0.08 * k, 0, 0.99), LONA if k % 2 else ATADURA)
    # Prateleira 4: panos dobrados, lata com tesoura e rolo grande.
    for k in range(4):
        yy = 180 - 4 - k * 4
        c.r(rect(ix0 + 2, yy, ix0 + 24, yy + 4), np.clip(0.45 + 0.3 * (Y == yy) - 0.15 * (Y == yy + 3) + 0.05 * k, 0, 0.99), LA if k % 2 else LONA)
        c.m(rect(ix0 + 23, yy + 1, ix0 + 24, yy + 3), "#000000", 0.5)
    lata = rect(117, 166, 127, 180)
    c.r(lata, np.clip(0.5 - 0.35 * (X - 122) / 5 + 0.1 * (np.abs(Y - 172) < 1), 0, 0.99), FERRO)
    c.r(elip(122, 166, 5, 1.5), 0.3, FERRO)
    tubo(c, [(121, 166), (119, 156)], 0.6, INOX)
    tubo(c, [(123, 166), (126, 157)], 0.6, INOX)
    c.m(elip(118.5, 155, 1.6, 1.6) & ~elip(118.5, 155, 0.7, 0.7), "#848d99")
    c.m(elip(126.5, 156, 1.6, 1.6) & ~elip(126.5, 156, 0.7, 0.7), "#848d99")
    tubo(c, [(130, 174), (140, 174)], 5.5, ATADURA)
    c.m(elip(140, 174, 1.6, 5.5), "#b0aea4")
    # Fundo: bacia esmaltada.
    c.r(elip(112, 198, 16, 3.5) & (Y < 199), np.clip(0.55 - (X - 112) * 0.02, 0, 0.99), ATADURA)
    c.r(poly([(96, 198), (128, 198), (124, 204), (100, 204)]), np.clip(0.5 - 0.3 * (Y > 201), 0, 0.99), ATADURA)
    c.m(rect(96, 199, 128, 200), "#1a2a4a", 0.6)                                          # o friso azul do esmalte
    # Porta direita aberta, girando para a frente (beira livre maior e mais baixa).
    po = poly([(x1, y0), (x1 + 18, y0 - 5), (x1 + 18, y1 + 3), (x1, y1 - 8)])
    s = np.clip((X - x1) / 18, 0, 1)
    c.r(po, np.clip(0.36 + 0.18 * s + 0.12 * (vv - 0.5), 0, 0.99), MADEIRA)
    ytop = y0 - 5 * s
    ybot = y1 - 8 + 11 * s
    t = (Y - ytop) / np.maximum(ybot - ytop, 1)
    for (a, b) in ((0.06, 0.44), (0.52, 0.94)):
        mold = po & (t > a) & (t < b) & (s > 0.18) & (s < 0.82)
        c.r(mold, np.clip(0.3 + 0.18 * s + 0.15 * ((np.abs(t - a) < 0.012) | (s < 0.24)), 0, 0.99), MADEIRA)
    # Tesoura pendurada num prego por dentro da porta.
    tubo(c, [(x1 + 9, 124), (x1 + 9, 138)], 0.6, INOX)
    c.m(elip(x1 + 8, 122, 1.6, 1.6) & ~elip(x1 + 8, 122, 0.6, 0.6), "#848d99")
    c.m(elip(x1 + 11, 122.5, 1.6, 1.6) & ~elip(x1 + 11, 122.5, 0.6, 0.6), "#848d99")
    c.contornar("#040202", 0.55)
    return c


def balde_e_banco() -> Camada:
    """Balde de gesso (aduelas, aros, respingos brancos, a pá), a maca de lona enrolada encostada no esteio e o banco de
    espera com a manta dobrada e a caneca."""
    c = Camada()
    vv = ruido(111, 1, 8)
    # Maca de lona enrolada (dois varais e a lona amarrada) encostada à direita do esteio.
    for xv in (172, 180):
        tubo(c, [(xv, 112), (xv + 3, CHAO_Y + 1)], 1.3, CARVALHO)
        c.r(elip(xv, 112, 1.6, 1.2), 0.75, CARVALHO)
    rolo = poly([(168, 138), (185, 138), (188, 190), (171, 190)])
    xr_ = (X - 169 - (Y - 138) * 0.06) / 17
    c.r(rolo, np.clip(0.42 + 0.28 * np.sin(xr_ * math.pi) - 0.15 * xr_ + 0.06 * (((Y - 138) % 7) < 1) - 0.1 * (((Y - 138) % 7) == 6), 0, 0.99), LONA)
    for yy in (148, 178):
        c.r(rect(168 + (yy - 138) * 0.06, yy, 188 + (yy - 138) * 0.06, yy + 3), np.clip(0.5 + 0.25 * (Y == yy), 0, 0.99), COURO)
        c.r(rect(176, yy, 180, yy + 3) & ~rect(177, yy + 1, 179, yy + 2), 0.65, LATAO)
    # Banco de espera.
    bx0, bx1 = 196, 292
    c.r(rect(bx0, 180, bx1, 183), np.clip(0.55 + 0.3 * (Y == 180) + 0.12 * (vv - 0.5), 0, 0.99), CARVALHO)
    c.r(rect(bx0 - 1, 183, bx1 + 1, 186), np.clip(0.42 - 0.12 * (Y - 183) + 0.12 * (vv - 0.5), 0, 0.99), CARVALHO)
    for xl in (bx0 + 3, bx1 - 8):
        c.r(rect(xl, 186, xl + 5, CHAO_Y + 2), np.clip(0.45 + 0.2 * (X == xl) - 0.2 * (X == xl + 4), 0, 0.99), CARVALHO)
    c.r(rect(bx0 + 8, 202, bx1 - 8, 205), 0.3, CARVALHO)
    c.m(rect(bx0, 186, bx1, 188), "#000000", 0.5)
    # Manta dobrada com as listras vermelhas.
    for k in range(3):
        yy = 180 - 3 - k * 3
        m = rect(236 + k, yy, 266 - k, yy + 3)
        c.r(m, np.clip(0.45 + 0.3 * (Y == yy) - 0.15 * (Y == yy + 2) + 0.06 * k, 0, 0.99), LA)
        c.m(m & (((X - 236) % 9) < 1.5), "#6a2018", 0.8)
    c.m(rect(236, 170, 239, 180), "#000000", 0.3)
    # Caneca de lata.
    c.r(rect(210, 173, 216, 180), np.clip(0.5 - 0.3 * (X - 213) / 3, 0, 0.99), FERRO)
    c.r(elip(213, 173, 3, 1), 0.2, FERRO)
    c.m(elip(217.5, 176, 1.8, 2) & ~elip(217.5, 176, 0.8, 1), "#3a3a42")
    # Balde de gesso em frente ao armário.
    bal = poly([(96, 198), (122, 198), (119, 222), (99, 222)])
    aduela = ((X - 96) % 4) < 1
    c.r(bal, np.clip(0.48 + 0.22 * (X < 100) - 0.22 * (X > 116) - 0.18 * aduela + 0.1 * (vv - 0.5), 0, 0.99), CARVALHO)
    for ya in (202, 216):
        c.r(bal & (np.abs(Y - ya) < 1.1), np.clip(0.45 + 0.3 * (Y < ya), 0, 0.99), FERRO)
    pingos = bal & (ruido(112, 1.6, 6) > 0.72) & (Y < 214)
    c.m(pingos, "#b8b09a", 0.8)
    c.r(elip(109, 198, 13, 2.4), 0.2, CARVALHO)
    c.r(elip(109, 198.4, 11, 1.6), np.clip(0.55 + 0.2 * ruido(113, 1.5), 0, 0.99), GESSO)
    tubo(c, [(112, 197), (126, 176)], 1.1, CARVALHO)                                        # a pá
    c.r(poly([(124, 179), (129, 172), (132, 174), (127, 181)]), 0.6, CARVALHO)
    c.m(poly([(124, 179), (129, 172), (130, 174), (126, 180)]), "#c4ba98", 0.6)
    c.contornar("#040302", 0.55)
    return c


# ─────────────────────────────── Talas e tala de tração ───────────────────────────────
def talas() -> Camada:
    """Tala de tração de Thomas encostada (anel de couro acolchoado, duas hastes de ferro, as tipoias de lona e o pau
    de torção na ponta) e o feixe de talas de madeira amarrado com corda, uma delas enrolada em pano."""
    c = Camada()
    # Feixe de talas (atrás).
    for k in range(6):
        xa, xb = 592 + k * 2.6, 598 + k * 2.4
        m = tubo(c, [(xa, 132 + (k % 3) * 3), (xb, CHAO_Y + 1)], 1.2, CARVALHO, base=-0.04 * (k % 2))
        c.m(m & ((Y + k * 3) % 11 == 0), "#2e2014", 0.6)
    tubo(c, [(604, 132), (608, 176)], 1.6, ATADURA, base=0.05)                            # a acolchoada
    for yy in (150, 196):
        c.r(rect(590 + (yy - 132) * 0.09, yy, 609 + (yy - 132) * 0.09, yy + 2), 0.55, rampa(["#3a3226", "#5e5440", "#8a7c5e", "#b0a07a"]))
    # Tala de Thomas: anel acolchoado de couro claro com a correia e a fivela, hastes de ferro que se encontram
    # na ponta com o entalhe, a tipoia do calcanhar e o pau de torção amarrado.
    rx_, ry_ = 574, 130
    d = np.hypot((X - rx_) / 10, (Y - ry_) / 6.5)
    anel = (d < 1) & (d > 0.55)
    ang_a = np.arctan2(Y - ry_, X - rx_)
    ta_ = 0.7 - 0.3 * (X - rx_) / 10 - 0.28 * (Y - ry_) / 6.5 - 0.25 * np.abs(d - 0.78) / 0.22
    c.r(anel, np.clip(ta_ + 0.06 * ((np.floor(ang_a * 5)) % 2), 0, 0.99), COURO)
    c.m(anel & (np.abs(d - 0.78) < 0.05) & ((X + Y) % 2 == 0), "#e0b080", 0.55)          # o pesponto
    c.m(elip(rx_, ry_, 5.5, 3.6), "#000000", 0.0)
    c.r(rect(rx_ + 7, ry_ - 2, rx_ + 12, ry_ + 3) & ~rect(rx_ + 8, ry_ - 1, rx_ + 11, ry_ + 2), 0.7, LATAO)
    tubo(c, [(rx_ + 11, ry_ + 2), (rx_ + 13, ry_ + 9)], 1.0, COURO)                        # ponta da correia
    for (xa, xb) in ((566, 581), (582, 586)):
        tubo(c, [(xa, 135), (xb, 207)], 0.9, FERRO)
    for (xa_, ya_) in ((566, 135), (582, 135)):
        c.r(elip(xa_, ya_, 1.7, 1.7), 0.7, LATAO)
        c.p(xa_ - 0.5, ya_ - 0.5, "#fff0b8")
    c.r(poly([(579, 205), (588, 205), (586, 211), (581, 211)]), np.clip(0.45 + 0.2 * (Y == 205), 0, 0.99), FERRO)
    c.m(rect(583, 207, 585, 211), "#0a0a0c")                                                # o entalhe
    t = (192 - 135) / 72
    xl, xr = 566 + 15 * t, 582 + 4 * t
    c.r(poly([(xl, 190), (xr + 1, 190), (xr + 1.5, 196), (xl + 0.5, 197)]), np.clip(0.6 + 0.2 * (Y == 190) - 0.15 * (Y > 195), 0, 0.99), LONA)
    tubo(c, [(577, 201), (593, 198)], 0.9, CARVALHO)                                       # pau de torção
    tubo(c, [(583, 205), (585, 199)], 0.5, rampa(["#3a3226", "#5e5440", "#8a7c5e"]))
    c.contornar("#050403", 0.55)
    return c


# ─────────────────────────────── Piso ───────────────────────────────
def chao() -> Camada:
    """Lajes de pedra irregulares em perspectiva (fiadas com juntas desencontradas), argamassa com musgo, desgaste e
    sulcos das rodas da porta até a maca, palha e folhas que entraram com o vento, rachaduras e manchas."""
    c = Camada()
    vx, vy = 500.0, -110.0
    piso = Y >= CHAO_Y
    dy = np.maximum(Y + 0.5 - vy, 1)
    u = vx + (X + 0.5 - vx) * (H - vy) / dy
    z = 1.0 / dy
    z0, z1 = 1 / (CHAO_Y - vy), 1 / (H - vy)
    fila = (z0 - z) / (z0 - z1) * 6.4
    lin = np.floor(fila)
    lu = 30 + 14 * hash2(lin, 3, 121)
    off = hash2(lin, 4, 122) * lu
    col = np.floor((u + off) / lu)
    du, dv = ((u + off) / lu) % 1, fila % 1
    hz = hash2(col, lin, 123)
    n = ruido(124, 3)
    esc = (Y - vy) / (H - vy)
    ta = 0.42 + 0.2 * (hz - 0.5) + 0.12 * (n - 0.5) + 0.06 * (1 - dv) - 0.07 * (fbm(125, 14) - 0.5)
    ta -= 0.1 * np.clip((CHAO_Y + 18 - Y) / 18, 0, 1)
    tons = rampa(["#18171a", "#242123", "#302b2c", "#3d3637", "#4b4242", "#5c504e", "#70615c"])
    c.r(piso, np.clip(ta, 0, 0.99), tons)
    rj = (du < 0.9 / (lu * esc)) | (dv < 0.05 + 0.06 * (1 - esc))
    c.m(piso & rj, "#0a0909")
    c.m(piso & rj & (ruido(126, 2) > 0.62), "#1e2818", 0.7)                                # musgo na junta
    quina = (~rj) & ((du < 2.4 / (lu * esc)) | (dv < 0.12 + 0.06 * (1 - esc)))
    c.m(piso & quina, "#9a8e86", 0.13)
    c.m(piso & (ruido(127, 1.3) > 0.83), "#000000", 0.2)
    c.m(piso & (ruido(128, 1.6) < 0.1), "#c8b8b0", 0.08)
    # Sulcos das rodas: da fresta da porta até as rodas da maca (polidos e com sujeira na borda).
    for (xa, xb) in ((474, 472), (498, 488)):
        t = np.clip((Y - CHAO_Y) / (300 - CHAO_Y), 0, 1)
        xc = xa + (xb - xa) * t
        lar = 1.2 + 2.2 * t
        trilho = piso & (np.abs(X - xc) < lar) & (Y < 304)
        c.m(trilho, "#6a605a", 0.22)
        c.m(piso & (np.abs(np.abs(X - xc) - lar - 0.6) < 0.6) & (Y < 304), "#0c0a08", 0.35)
    g = np.random.default_rng(129)
    for _ in range(16):
        x, y = g.uniform(0, W), g.uniform(CHAO_Y + 4, H)
        pts = [(x, y)]
        for _k in range(int(g.integers(3, 8))):
            x += g.uniform(-5, 5)
            y += g.uniform(-2, 2)
            pts.append((x, y))
        c.m(traco(pts) & piso, "#090808", 0.55)
    # Palha e folhas secas que entraram pela porta.
    for _ in range(70):
        x = g.normal(470, 34)
        y = CHAO_Y + 3 + abs(g.normal(0, 22))
        a = g.uniform(0, math.pi)
        L = g.uniform(2, 5)
        cor = PALHA[int(g.integers(1, 5))]
        c.m(traco([(x, y), (x + math.cos(a) * L, y + math.sin(a) * L * 0.4)]) & piso, "#%02x%02x%02x" % tuple(int(v * 255) for v in cor), 0.85)
    for _ in range(9):
        x, y = g.normal(440, 40), CHAO_Y + 6 + abs(g.normal(0, 30))
        c.m(elip(x, y, 1.6, 0.9), ["#5a3014", "#7a4a1a", "#4a2a10"][int(g.integers(0, 3))])
        c.p(x + 1, y, "#2a1408")
    # Lajes afundadas mais escuras, poças rasas (claras na borda) e uma ficha caída.
    afund = piso & (hz > 0.86) & ~rj
    c.m(afund, "#000000", 0.18)
    for (pcx, pcy, prx, pry) in ((128, 234, 22, 4), (232, 300, 30, 5), (560, 252, 18, 3)):
        poca = elip(pcx, pcy, prx, pry) & piso & (ruido(130 + pcx, 4) > 0.35)
        c.m(poca, "#0e1216", 0.55)
        c.m(poca & ~np.roll(poca, 1, 0), "#8a96a0", 0.35)
    c.r(poly([(250, 262), (261, 260), (263, 265), (252, 267)]), 0.55, PERGAMINHO)
    c.m(rect(256, 262, 260, 264), "#c0281c")
    # Faixa de pedra junto à parede.
    c.r(rect(0, CHAO_Y, W, CHAO_Y + 2), np.clip(0.28 + 0.12 * (Y == CHAO_Y + 1), 0, 0.99), CANTARIA)
    return c


# ─────────────────────────────── A maca de rodas com a prancha ───────────────────────────────
def maca() -> tuple[Camada, np.ndarray]:
    """Maca de rodas: varais de freixo com punhos torneados, leito de lona com pesponto, chassi de madeira com
    cantoneiras, pernas, prateleira de baixo com lençol e bacia, tirantes de ferro em X e rodas de raios com aro de
    ferro; em cima, a prancha rígida de madeira (furos de pega, cintas de couro vermelho com fivelas de latão), os
    coxins de cabeça com a tira da testa, o colar cervical de couro acolchoado e a manta dobrada nos pés.
    Devolve (camada, máscara de brilho especular)."""
    c = Camada()
    brilho = np.zeros((H, W), np.float32)
    xa, xb = MACA
    nf = ruido(131, 2)
    veio = ruido(132, 12, 1)
    # Rodas de trás (atrás das pernas, mais escuras).
    def roda(cx, cy, r, k=1.0):
        d = np.hypot(X - cx, Y - cy)
        ang = np.arctan2(Y - cy, X - cx)
        aro = (d < r) & (d > r - 1.8)
        c.r(aro, np.clip((0.5 - 0.3 * (X - cx) / r - 0.25 * (Y - cy) / r) * k, 0, 0.99), FERRO)
        raio = (d < r - 1.6) & (d > 1.8) & (np.abs(((ang + 0.3) % (math.pi / 3)) - 0.3) * d < 0.75)
        c.r(raio, np.clip((0.55 - 0.2 * (Y - cy) / r) * k, 0, 0.99), CARVALHO)
        c.r(d < 2.2, np.clip((0.7 - 0.15 * (X - cx)) * k, 0, 0.99), LATAO)
        c.m(d < 0.8, "#2a1a06")
        return aro
    for (cx, cy) in ((327, 292), (463, 292)):
        roda(cx, cy, 6, 0.6)
        c.r(rect(cx - 1, 282, cx + 1, cy), 0.25, FERRO)
    # Pernas de trás.
    for xl in (324, 461):
        c.r(rect(xl, 262, xl + 4, 285), np.clip(0.25 + 0.15 * (X == xl), 0, 0.99), CARVALHO)
    # Prateleira de baixo: tábuas, lençol dobrado e bacia de latão.
    prat = poly([(320, 280), (468, 280), (474, 287), (314, 287)])
    c.r(prat, np.clip(0.45 + 0.2 * (Y == 280) + 0.12 * (veio - 0.5) - 0.15 * (((X - 314) % 25) < 1), 0, 0.99), CARVALHO)
    c.r(rect(314, 287, 474, 289), 0.3, CARVALHO)
    for k in range(3):
        yy = 277 - k * 2
        c.r(rect(336 + k, yy, 372 - k, yy + 3), np.clip(0.5 + 0.3 * (Y == yy) + 0.05 * k, 0, 0.99), ATADURA)
    c.r(elip(428, 278, 18, 3.2) & (Y < 279), np.clip(0.5 - (X - 428) * 0.02 + 0.2 * (Y < 276), 0, 0.99), LATAO)
    c.r(poly([(410, 278), (446, 278), (440, 284), (416, 284)]), np.clip(0.55 - 0.012 * (X - 410) - 0.2 * (Y > 282), 0, 0.99), LATAO)
    c.m(elip(428, 277.5, 15, 2), "#3a2a10")
    brilho += (rect(412, 279, 418, 280)).astype(np.float32) * 0.6
    # Tirantes de ferro em X entre as pernas da frente.
    tubo(c, [(318, 289), (470, 297)], 0.6, FERRO)
    tubo(c, [(318, 297), (470, 289)], 0.6, FERRO)
    c.r(elip(394, 293, 2, 2), 0.6, LATAO)
    # Pernas da frente (torneadas) e rodas da frente.
    for xl in (314, 470):
        pe = rect(xl, 268, xl + 5, 297)
        anel_t = (np.abs(Y - 274) < 1.5) | (np.abs(Y - 290) < 1.5)
        c.r(pe | (rect(xl - 1, 268, xl + 6, 297) & anel_t), np.clip(0.55 - 0.4 * (X - xl - 2) / 3 + 0.15 * anel_t, 0, 0.99), CARVALHO)
        c.r(rect(xl - 1, 296, xl + 6, 299), 0.5, FERRO)
        tubo(c, [(xl + 2.5, 298), (xl + 2.5, 302)], 1.4, FERRO)
        a = roda(xl + 2.5, 303, 8)
        brilho += (a & (Y < 298)).astype(np.float32) * 0.5
    # Chassi (avental) de madeira com cantoneiras.
    av = rect(304, 264, 486, 270)
    c.r(av, np.clip(0.45 + 0.22 * (Y == 264) - 0.2 * (Y == 269) + 0.12 * (veio - 0.5), 0, 0.99), CARVALHO)
    for qx in (304, 482):
        c.r(rect(qx, 264, qx + 4, 270), 0.55, FERRO)
        rebite(c, qx + 1, 266, FERRO)
    # Lona do leito (entre os varais), vista de cima em perspectiva, e o varal de trás com os punhos.
    tubo(c, [(306, 236), (484, 236)], 1.7, CARVALHO, base=-0.08)
    for (p0, p1) in ((296, 307), (483, 494)):
        tubo(c, [(p0, 236), (p1, 236)], 1.4, CARVALHO, base=-0.1)
    lona = poly([(306, 237), (484, 237), (490, 262), (300, 262)])
    tl = 0.42 + 0.1 * (nf - 0.5) + 0.006 * (Y - 237) - 0.1 * np.exp(-((Y - 250) / 6) ** 2) * 0.5
    c.r(lona, np.clip(tl, 0, 0.99), LONA)
    c.m(lona & ((Y == 239) | (Y == 260)) & ((X % 3) == 0), "#a29a80", 0.7)              # pesponto da lona
    # Varal da frente com punhos torneados nas pontas.
    tubo(c, [(xa + 10, 263), (xb - 10, 263)], 2.4, CARVALHO)
    for (p0, p1) in ((xa, xa + 11), (xb - 11, xb)):
        tubo(c, [(p0, 263), (p1, 263)], 1.9, CARVALHO, base=0.05)
        for k in range(p0 + 2, p1 - 1, 3):
            c.m(rect(k, 261, k + 1, 266), "#2e2014", 0.7)
    # A prancha rígida: tampo de tábuas coladas com cantos arredondados, furos de pega nas duas bordas.
    px0, px1, pt, pf = 316, 472, 239, 255
    s_ = (Y - pt) / (pf - pt)
    xl, xr = px0 + 4 - 4 * s_, px1 - 4 + 4 * s_
    topo = (Y >= pt) & (Y < pf) & (X >= xl) & (X < xr)
    canto = ((np.hypot(X - xl - 4, (Y - pt - 2.5) * 1.6) > 4.2) & (X < xl + 4) & (Y < pt + 3)) | \
            ((np.hypot(X - xr + 4, (Y - pt - 2.5) * 1.6) > 4.2) & (X > xr - 4) & (Y < pt + 3))
    topo &= ~canto
    tt = 0.66 + 0.12 * (veio - 0.5) + 0.06 * (ruido(133, 20, 1) - 0.5) - 0.1 * (Y < pt + 2) + 0.05 * s_
    c.r(topo, np.clip(tt, 0, 0.99), CARVALHO)
    for yy in (pt + 5, pt + 10):                                                            # juntas das tábuas
        c.m(topo & (np.abs(Y - yy) < 0.5), "#42301e", 0.55)
        c.m(topo & (np.abs(Y - yy - 1) < 0.5), "#a68252", 0.25)
    c.m(topo & (Y == pt), "#a68252", 0.5)
    frente = rect(px0, pf, px1, pf + 4)
    c.r(frente, np.clip(0.48 + 0.25 * (Y == pf) - 0.15 * (Y == pf + 3) + 0.1 * (veio - 0.5), 0, 0.99), CARVALHO)
    for xs in range(px0 + 10, px1 - 8, 20):
        c.m(elip(xs + 3, pf - 2.5, 3.4, 1.1), "#0e0804")                                    # furo da frente
        c.m(elip(xs + 3, pf - 1.8, 2.8, 0.5), "#584028", 0.7)
        c.m(rect(xs, pf + 1, xs + 6, pf + 3), "#0e0804")
        c.m(elip(xs + 3 + (xs - 394) * 0.02, pt + 2.2, 2.6, 0.7), "#1e140c")               # furo de trás
    c.m(rect(px0, pf - 1, px1, pf), "#a68252", 0.6)                                         # a quina gasta
    c.m(topo & (ruido(135, 2.5) > 0.8), "#2e2014", 0.35)                                   # arranhões e manchas
    # Manta dobrada nos pés.
    for k in range(3):
        yy = 238 - k * 3
        m = poly([(320 + k, yy), (350 - k, yy), (352 - k, yy + 6), (318 + k, yy + 6)])
        c.r(m, np.clip(0.5 + 0.3 * (Y == yy) - 0.2 * (Y >= yy + 5) + 0.05 * k + 0.05 * ((X + Y) % 2), 0, 0.99), LA)
        c.m(m & (((X - 318) % 10) < 1.4), "#7a2a20", 0.85)
        c.m(m & (X >= 351 - k - 1), "#0a0c10", 0.6)
    c.m(rect(318, 244, 352, 245), "#000000", 0.35)
    # Cintas de couro vermelho atravessando a prancha (de trás para a frente), fivela na borda e a ponta solta.
    for k, xc in enumerate((358, 388, 416)):
        sobe = poly([(xc + 2, pt), (xc + 6, pt), (xc + 5, pf), (xc + 1, pf)])
        c.r(sobe, np.clip(0.55 + 0.25 * (X < xc + 2.5) - 0.2 * (X > xc + 4.5) + 0.006 * (Y - pt) * 3 + 0.06 * (nf - 0.5), 0, 0.99), COURO_V)
        c.m(sobe & ((Y % 3) == 0) & (np.abs(X - xc - 3.5 + (Y - pt) * 0.06) < 0.5), "#200706", 0.55)
        desce = rect(xc + 1, pf, xc + 5, pf + 8)
        c.r(desce, np.clip(0.5 + 0.2 * (X < xc + 2) - 0.25 * (X > xc + 3.5) - 0.01 * (Y - pf), 0, 0.99), COURO_V)
        fv = rect(xc - 0.5, pf + 3, xc + 6.5, pf + 8) & ~rect(xc + 1, pf + 4, xc + 5, pf + 7)
        c.r(fv, np.clip(0.68 - 0.06 * (X - xc) + 0.2 * (Y == pf + 3), 0, 0.99), LATAO)
        c.m(rect(xc + 3, pf + 4, xc + 4, pf + 7), "#c8983c")
        ponta = tubo(c, [(xc + 3, pf + 8), (xc + 3.5 + k * 0.5, pf + 10 + k % 2)], 1.4, COURO_V)
        c.m(ponta & (Y >= pf + 10 + k % 2), "#200706", 0.5)
        brilho += (fv & (Y == pf + 3)).astype(np.float32) * 0.9
    # Coxins de cabeça (blocos de couro acolchoado, com tampo e frente) e a tira da testa com fivela.
    for xh in (449, 464):
        tampo_b = poly([(xh + 1, 236), (xh + 7, 236), (xh + 7.5, 239), (xh + 0.5, 239)])
        c.r(tampo_b, np.clip(0.78 + 0.1 * (X < xh + 3), 0, 0.99), COURO_V)
        blk = rect(xh, 239, xh + 8, 250)
        c.r(blk, np.clip(0.5 + 0.2 * (X < xh + 2) - 0.25 * (X > xh + 7) - 0.01 * (Y - 239) + 0.06 * nf, 0, 0.99), COURO_V)
        c.m(blk & (np.abs(Y - 244) < 0.5) & ((X % 2) == 0), "#d0806a", 0.5)                # pesponto
        c.m(blk & ((X == xh + 1) | (X == xh + 7)) & (Y > 240) & (Y < 249), "#2a0a06", 0.4)  # costura do capitonê
    c.r(rect(457, 241, 464, 244), np.clip(0.5 + 0.2 * (Y == 241), 0, 0.99), COURO)
    c.r(rect(459, 240, 463, 245) & ~rect(460, 241, 462, 244), 0.65, LATAO)
    brilho += rect(459, 240, 463, 241).astype(np.float32) * 0.7
    # Colar cervical de couro em pé ao lado dos coxins: anel de couro com o acolchoado claro na borda de cima,
    # o recorte do queixo na frente, as fivelas e a tira de fechar.
    ccx, ccy, crx, cry, alt = 435.5, 246, 10.5, 3.6, 11
    xn = (X + 0.5 - ccx) / crx
    semi = np.sqrt(np.clip(1 - xn ** 2, 0, 1))
    dentro_x = np.abs(xn) < 1
    queixo = 4.0 * np.clip(1 - np.abs(xn) * 1.9, 0, 1) ** 0.7                                     # recorte do queixo
    y_top_f = ccy + cry * semi - alt + queixo                                              # beira de cima, na frente
    y_bot_f = ccy + cry * semi                                                             # beira de baixo, na frente
    y_top_t = ccy - cry * semi - alt                                                       # beira de cima, atrás
    costas = dentro_x & (Y >= y_top_t) & (Y < y_top_t + alt * 0.7)
    c.r(costas, np.clip(0.35 + 0.15 * (Y < y_top_t + 1.5), 0, 0.99), COURO)
    dentro = dentro_x & (Y >= y_top_t + 1.5) & (Y < y_top_f) & (np.abs(xn) < 0.9)
    c.r(dentro, np.clip(0.3 + 0.12 * (xn < 0), 0, 0.99), LONA)                              # o forro de dentro
    banda = dentro_x & (Y >= y_top_f) & (Y < y_bot_f)
    c.r(banda, np.clip(0.74 - 0.32 * xn - 0.2 * xn ** 4 - 0.03 * (Y - y_top_f), 0, 0.99), COURO)
    acolch = dentro_x & (((Y >= y_top_f - 1) & (Y < y_top_f + 1.2)) | ((Y >= y_top_t - 0.6) & (Y < y_top_t + 1.2)))
    c.r(acolch, np.clip(0.82 - 0.3 * xn, 0, 0.99), LONA)
    c.m(banda & (np.abs(Y - (y_bot_f - 1.5)) < 0.5) & ((X % 2) == 0), "#c09060", 0.55)  # pesponto
    for k in (-6.0, 6.0):
        fy_ = ccy + cry * math.sqrt(max(0.0, 1 - (k / crx) ** 2)) - 4
        c.r(rect(ccx + k - 1, fy_, ccx + k + 2, fy_ + 3) & ~rect(ccx + k, fy_ + 1, ccx + k + 1, fy_ + 2), 0.7, LATAO)
        brilho[int(fy_), int(ccx + k)] = 0.8
    c.r(rect(ccx + 9, ccy - 4, ccx + 12, ccy - 1), 0.5, COURO)                                 # a tira de fechar
    c.m(banda & (np.abs(xn + 0.35) < 0.06), "#1e0c06", 0.5)
    brilho += (acolch & (xn < -0.2) & (Y < y_top_f + 0.5)).astype(np.float32) * 0.4
    c.contornar("#060302", 0.6)
    c.c = np.roll(c.c, MACA_DY, 0)
    return c, np.roll(brilho, MACA_DY, 0)


# ─────────────────────────────── Suporte de soro ───────────────────────────────
def soro() -> tuple[Camada, np.ndarray]:
    """Suporte de ferro com tripé de pés virados, haste com anéis, travessa com ganchos em caracol; o frasco de vidro
    pendurado de boca para baixo pela alça de arame, com o soro, a bolha de ar, as marcas de medida e o rótulo; a
    rolha de borracha, a câmara de gotas e o equipo de borracha descendo em curva até a cabeceira da maca."""
    c = Camada()
    brilho = np.zeros((H, W), np.float32)
    sx, sy = SORO
    # Tripé.
    for (fx, fy) in ((510, 320), (536, 321), (526, 312)):
        tubo(c, [(sx, 310), (fx, fy)], 1.0, FERRO)
        c.r(elip(fx, fy + 0.5, 1.8, 1.0), 0.55, FERRO)
    c.r(elip(sx, 310, 2.6, 2.2), 0.6, LATAO)
    # Haste com anéis.
    tubo(c, [(sx, 310), (sx, sy)], 1.0, FERRO)
    for yy in (222, 262):
        c.r(rect(sx - 2, yy, sx + 3, yy + 2), np.clip(0.6 + 0.2 * (Y == yy), 0, 0.99), LATAO)
    # Travessa e ganchos em caracol.
    tubo(c, [(sx - 10, sy), (sx + 10, sy)], 0.8, FERRO)
    c.r(elip(sx, sy - 1, 1.8, 1.8), 0.7, LATAO)
    for lado in (-1, 1):
        tubo(c, [(sx + lado * 10, sy), (sx + lado * 11, sy + 3), (sx + lado * 9, sy + 4)], 0.6, FERRO)
    # Frasco (de cabeça para baixo) pendurado no gancho da esquerda.
    hx = sx - 10
    fy0, fy1 = sy + 8, sy + 32
    tubo(c, [(hx, sy + 3), (hx - 5, fy0 + 1)], 0.5, FERRO)
    tubo(c, [(hx, sy + 3), (hx + 5, fy0 + 1)], 0.5, FERRO)
    c.r(rect(hx - 6, fy0 - 1, hx + 7, fy0 + 1), 0.5, FERRO)                             # a cinta da alça
    corpo = rect(hx - 6, fy0, hx + 7, fy1) | (elip(hx + 0.5, fy1, 6.5, 4) & (Y >= fy1))
    vidro = rampa(["#16262a", "#22383c", "#325058", "#4a6c74", "#6a9098", "#9cc0c4"])
    xn = (X + 0.5 - hx - 0.5) / 6.5
    c.r(corpo, np.clip(0.38 - 0.25 * xn + 0.08 * (Y < fy0 + 2), 0, 0.99), vidro, a=0.8)
    liquido = corpo & (Y > fy0 + 9)
    c.r(liquido, np.clip(0.62 - 0.3 * xn + 0.1 * (Y > fy1 - 4), 0, 0.99), rampa(["#3a3820", "#5a5634", "#7e784a", "#a49c62", "#ccc488", "#ece4b0"]), a=0.85)
    brilho += (liquido & (np.abs(xn) < 0.6)).astype(np.float32) * 0.12                    # a luz atravessa o soro
    c.m(corpo & (np.abs(X - hx + 5) < 0.6) & (Y > fy0 + 1) & (Y < fy1 + 2), "#e8f4f4", 0.5)  # borda do vidro
    c.m(corpo & (Y == fy0) , "#c0d8dc", 0.6)
    c.m(corpo & (Y == fy0 + 9), "#d8d8b0", 0.7)                                           # menisco
    c.m(corpo & (np.abs(X - hx - 4) < 0.6) & (Y > fy0 + 2) & (Y < fy1 + 1), "#c0d8dc", 0.55)  # reflexo
    for yy in range(fy0 + 4, fy1, 3):
        c.m(rect(hx - 5, yy, hx - 3 + (yy % 2) * 1, yy + 1), "#d0e0e0", 0.45)         # marcas de medida
    rot = rect(hx - 2, fy0 + 12, hx + 4, fy0 + 20)
    c.r(rot, np.clip(0.6 + 0.15 * (Y == fy0 + 12), 0, 0.99), PERGAMINHO)
    for yy in (fy0 + 14, fy0 + 17):
        c.m(rect(hx - 1, yy, hx + 3, yy + 1), "#3a2a18", 0.7)
    brilho += ((np.abs(X - hx - 4) < 0.6) & (Y > fy0 + 3) & (Y < fy1)).astype(np.float32) * 1.1
    brilho += ((np.abs(X - hx + 5) < 0.6) & (Y > fy0 + 2) & (Y < fy0 + 14)).astype(np.float32) * 0.5
    # Gargalo, rolha e câmara de gotas.
    c.r(rect(hx - 2, fy1 + 3, hx + 3, fy1 + 7), np.clip(0.4 - 0.2 * xn, 0, 0.99), vidro)
    c.r(rect(hx - 2, fy1 + 7, hx + 3, fy1 + 10), np.clip(0.5 + 0.2 * (Y == fy1 + 7), 0, 0.99), COURO)
    cam = rect(hx - 1, fy1 + 11, hx + 2, fy1 + 18)
    c.r(cam, 0.45, vidro, a=0.8)
    c.m(rect(hx, fy1 + 15, hx + 1, fy1 + 18), "#a8a070", 0.8)
    c.p(hx + 0.5, fy1 + 13, "#e8f0f0")
    # Equipo de borracha até a cabeceira da maca.
    borr = rampa(["#1a100a", "#2e1c12", "#4a3020", "#6a4a32"])
    pts = []
    for t in np.linspace(0, 1, 24):
        x = hx + 0.5 + (462 - hx) * t - 22 * math.sin(t * math.pi) * 0.4
        y = fy1 + 18 + (252 - fy1 - 18) * t + 26 * math.sin(t * math.pi)
        pts.append((x, y))
    tubo(c, pts, 0.6, borr)
    c.r(rect(452, 246, 458, 249), 0.6, LATAO)                                              # pinça de rolete
    c.contornar("#040506", 0.45)
    return c, brilho


# ─────────────────────────────── Bolsa de emergência e atadura ───────────────────────────────
def bolsa() -> tuple[Camada, np.ndarray]:
    """Bolsa de emergência de couro aberta no chão: boca com armação de latão e rebites, alças, a aba de dentro
    virada para a frente com o forro de lã e as alças de couro segurando frascos (âmbar, verde, azul), a tesoura de
    atadura, o garrote de couro vermelho pendurado na borda, rolos de atadura e a lata de pomada; e a atadura que
    se desenrolou pelo chão."""
    c = Camada()
    brilho = np.zeros((H, W), np.float32)
    nf = ruido(141, 2)
    # Atadura desenrolada (por baixo de tudo): fita chata deitada no piso, serpenteando da bolsa até perto da maca,
    # com as torções que mostram a beira, a trama e o rolo que sobrou na ponta.
    for i in range(110):
        t = i / 109
        x = 532 - 92 * t
        y = 338 + 8 * math.sin(t * 5.5) + 4 * t
        torce = abs(math.cos(t * 9.0))
        larg = 1 + 2.2 * torce
        for k in range(int(round(larg)) + 1):
            tom_ = 0.72 - 0.18 * k / max(larg, 1) - 0.25 * (torce < 0.3) + 0.06 * ((i + k) % 2)
            c.p(x, y - larg / 2 + k, ATADURA[int(np.clip(tom_ * 6, 0, 5))])
        c.p(x, y + larg / 2 + 1, "#0a0a08", 0.45)                                           # sombra curta
    ex, ey = 532 - 92, 338 + 8 * math.sin(5.5) + 4
    tubo(c, [(ex - 3, ey - 4), (ex - 3, ey + 2)], 3.4, ATADURA)
    c.m(elip(ex - 3, ey - 1, 1.4, 3.4), "#ccc8bc")
    c.m(elip(ex - 3, ey - 1, 0.6, 1.1), "#5a5a54")
    # Corpo da bolsa.
    x0, x1, yb = 536, 612, 340
    corpo = poly([(x0, 316), (x1, 316), (x1 + 5, yb), (x0 - 5, yb)])
    xn = (X - (x0 + x1) / 2) / ((x1 - x0) / 2)
    c.r(corpo, np.clip(0.5 - 0.25 * xn - 0.01 * (Y - 316) + 0.08 * (nf - 0.5) + 0.06 * (ruido(142, 1.2) > 0.7), 0, 0.99), COURO)
    c.m(corpo & ((np.abs(X - x0 - 4 + (Y - 316) * 0.2) < 0.6) | (np.abs(X - x1 + 4 - (Y - 316) * 0.2) < 0.6)) & ((Y % 2) == 0), "#c09060", 0.5)
    c.m(corpo & (ruido(143, 3) > 0.78), "#1e0c06", 0.35)                                   # couro gasto
    c.r(rect(x0 - 5, yb, x1 + 6, yb + 2), 0.25, COURO)
    # Boca aberta: o fundo escuro, o forro de lã vermelho na parede de trás, o conteúdo e, por cima, a armação de
    # latão da frente (a de trás aparece atrás do conteúdo).
    bcx = (x0 + x1) / 2
    boca = elip(bcx, 314, 40, 8)
    c.r(boca, np.clip(0.06 + 0.06 * (Y > 314), 0, 0.99), COURO)
    forro = boca & (Y < 313) & ~elip(bcx, 316, 37, 6.5)
    c.r(forro | (boca & (Y < 311)), np.clip(0.35 + 0.15 * (Y < 309) - 0.1 * np.abs(xn), 0, 0.99), rampa(["#1e0808", "#2e0e0c", "#421612", "#58201a", "#6e2c22"]))
    arm_t = boca & ~elip(bcx, 314.6, 38, 7) & (Y < 314)
    c.r(arm_t, np.clip(0.55 - 0.3 * xn, 0, 0.99), LATAO)
    # Alças caídas para os lados.
    tubo(c, [(548, 310), (540, 299), (530, 301), (528, 313)], 1.5, COURO)
    tubo(c, [(600, 310), (610, 297), (622, 299), (624, 313)], 1.5, COURO)
    # Conteúdo: rolos de atadura (de topo, com a espiral), a lata de pomada, dois frascos em pé e a gaze dobrada.
    for (rx_, ry_, rr) in ((558, 312, 5.2), (569, 310, 5.6), (580, 313, 5.0)):
        d = np.hypot(X - rx_, (Y - ry_) * 1.25)
        ang_r = np.arctan2(Y - ry_, X - rx_)
        esp = np.sin(d * 2.4 - ang_r) > 0.45
        c.r(d < rr, np.clip(0.7 - 0.07 * (X - rx_) - 0.09 * (Y - ry_) + 0.08 * esp - 0.12 * (d > rr - 1), 0, 0.99), ATADURA)
        c.m(d < 1.1, "#3e3e3a")
    c.r(rect(587, 302, 598, 313), np.clip(0.62 - 0.35 * (X - 592) / 5 + 0.1 * (np.abs(Y - 307) < 1), 0, 0.99), INOX)
    c.r(elip(592.5, 302, 5.5, 1.6), np.clip(0.8 - (X - 592) * 0.05, 0, 0.99), LATAO)
    brilho += rect(588, 303, 589, 311).astype(np.float32) * 0.6
    c.r(poly([(598, 309), (612, 307), (613, 312), (599, 314)]), np.clip(0.6 + 0.2 * (Y < 309), 0, 0.99), ATADURA)
    for (fx, cor) in ((546, rampa(["#2a1406", "#4a2408", "#7a3e10", "#a8601c", "#d08a34"])), (604, rampa(["#0c2a14", "#164422", "#246634", "#3a8a4a", "#5aaa66"]))):
        f = rect(fx, 299, fx + 5, 313) | elip(fx + 2.5, 299, 2.5, 1.5)
        c.r(f, np.clip(0.58 - 0.3 * (X - fx - 2.5) / 2.5, 0, 0.99), cor, a=0.92)
        c.r(rect(fx + 1, 294, fx + 4, 298), 0.5, COURO)
        c.m(rect(fx + 1, 301, fx + 2, 310), "#ffffff", 0.45)
        c.r(rect(fx, 304, fx + 5, 308), 0.55, PERGAMINHO)
        brilho += (rect(fx + 1, 301, fx + 2, 304)).astype(np.float32) * 0.6
    # Armação de latão da frente, com os rebites e o fecho.
    arm = boca & ~elip(bcx, 313.4, 38, 6.6) & (Y >= 314)
    c.r(arm, np.clip(0.62 - 0.3 * xn + 0.2 * (Y < 318), 0, 0.99), LATAO)
    for k in range(-34, 36, 8):
        rebite(c, bcx + k, 314 + 7.4 * math.sqrt(max(0, 1 - (k / 39) ** 2)), LATAO)
    c.r(rect(bcx - 3, 320, bcx + 4, 325) & ~rect(bcx - 1, 321.5, bcx + 2, 323.5), 0.7, LATAO)
    brilho += (arm & (Y < 319) & (xn < 0)).astype(np.float32) * 0.7
    # Garrote de couro vermelho pendurado na borda, com a fivela.
    tubo(c, [(566, 321), (568, 328), (564, 335), (569, 341)], 1.6, COURO_V)
    c.r(rect(565, 329, 572, 334) & ~rect(567, 330.5, 570, 332.5), 0.68, LATAO)
    # Aba de dentro virada para a frente: forro de lã vermelho escuro, alças com frascos e a tesoura.
    aba = poly([(x0 - 4, yb + 1), (x1 + 5, yb + 1), (x1 + 9, 356), (x0 - 9, 356)])
    c.r(aba, np.clip(0.4 + 0.12 * (ruido(144, 1.2) - 0.5) - 0.006 * (Y - yb), 0, 0.99), rampa(["#1e0808", "#2e0e0c", "#421612", "#58201a", "#6e2c22"]))
    c.r(rect(x0 - 9, 355, x1 + 9, 358), 0.5, COURO)
    for k in range(5):
        fx = 546 + k * 11
        cor = [("#7a3e10", "#d08a34"), ("#246634", "#5aaa66"), ("#1e3a7a", "#5a7ad0"), ("#7a3e10", "#d08a34"), ("#4a4a40", "#9a9a88")][k]
        c.m(rect(fx, 343, fx + 4, 352), cor[0])
        c.m(rect(fx, 343, fx + 1, 352), cor[1], 0.8)
        c.m(rect(fx, 341, fx + 4, 343), "#5a3a20")
        c.r(rect(fx - 1, 346, fx + 5, 349), np.clip(0.5 + 0.2 * (Y == 346), 0, 0.99), COURO)
        brilho[344, fx] = 0.8
    # Tesoura de atadura (ponta romba, cabo curvo) em cima da aba.
    tubo(c, [(560, 352), (582, 348)], 0.8, INOX)
    tubo(c, [(562, 354), (582, 349)], 0.7, INOX)
    c.m(elip(586, 348, 2.4, 1.8) & ~elip(586, 348, 1.2, 0.8), "#848d99")
    c.m(elip(587, 352, 2.4, 1.8) & ~elip(587, 352, 1.2, 0.8), "#848d99")
    brilho += (traco([(562, 351), (578, 348)])).astype(np.float32) * 0.8
    c.contornar("#060302", 0.55)
    return c, brilho


# ─────────────────────────────── Primeiro plano ───────────────────────────────
def primeiro_plano() -> Camada:
    """Perto da câmera (desfocado e escuro): um esteio na beira esquerda com um rolo de corda pendurado e a corrente
    de uma roldana descendo no alto à direita."""
    c = Camada()
    tubo(c, [(7, 0), (9, H)], 7, CARVALHO)                                                  # esteio bem perto
    corda = rampa(["#3a3226", "#5e5440", "#8a7c5e", "#b0a07a"])
    for k in range(5):                                                                     # rolo de corda pendurado
        c.r(elip(14 + k * 0.6, 150 + k * 2, 10 - k * 0.4, 16 - k) & ~elip(14 + k * 0.6, 150 + k * 2, 7 - k * 0.4, 13 - k), 0.5 + 0.08 * k, corda)
    for k in range(5):
        y = k * 10
        c.r(elip(634, y + 4, 2.5, 4) & ~elip(634, y + 4, 1, 2.4), 0.5, FERRO)
    return c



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



def contraluz(alfa: np.ndarray, dx, dy) -> np.ndarray:
    """Borda do objeto voltada para (dx, dy): o pixel é opaco e o vizinho naquela direção não."""
    viz = np.roll(np.roll(alfa, -dy, 0), -dx, 1)
    return ((alfa > 0.5) & (viz < 0.5)).astype(np.float32)


def borda_para(alfa: np.ndarray, px: float, py: float) -> np.ndarray:
    """Borda do objeto voltada para o ponto (px, py), na arte 1x."""
    ddx = np.sign(px - X).astype(int)
    ddy = np.sign(py - Y).astype(int)
    out = np.zeros((H, W), np.float32)
    for sx in (-1, 0, 1):
        for sy in (-1, 0, 1):
            if sx or sy:
                out = np.maximum(out, contraluz(alfa, sx, sy) * ((ddx == sx) & (ddy == sy)))
    return out


def raios_da_porta(aberto: np.ndarray, peso: np.ndarray, direcao) -> tuple[np.ndarray, np.ndarray]:
    """Cada pixel aberto (fresta e bandeira) manda um raio para dentro da sala: desce até o chão na altura que tem
    acima dele e anda para o lado conforme a hora. O caminho vira o feixe volumétrico; o fim vira a mancha no piso."""
    hh, ww = H * ESC, W * ESC
    feixe = np.zeros((hh, ww), np.float32)
    mancha = np.zeros((hh, ww), np.float32)
    ys, xs = np.nonzero(aberto)
    sub = 2
    wx = np.concatenate([xs + (sx + 0.5) / sub for sx in range(sub) for sy in range(sub)])
    wy = np.concatenate([ys + (sy + 0.5) / sub for sx in range(sub) for sy in range(sub)])
    pw = np.concatenate([peso[ys, xs] for sx in range(sub) for sy in range(sub)])
    dxs, dys = direcao
    alt = np.clip(CHAO_Y + 1 - wy, 0, None)
    fx, fy = wx + dxs * alt, CHAO_Y + 1 + dys * alt
    passos = 70
    for i in range(passos + 1):
        t = i / passos
        px = ((wx + (fx - wx) * t) * ESC).astype(np.int32)
        py = ((wy + (fy - wy) * t) * ESC).astype(np.int32)
        ok = (px >= 0) & (px < ww) & (py >= 0) & (py < hh)
        if i == passos:
            np.add.at(mancha, (py[ok], px[ok]), pw[ok])
            break
        perto = min(1.0, max(0.0, (t - 0.03) / 0.25))
        np.add.at(feixe, (py[ok], px[ok]), pw[ok] * perto * (1 - 0.6 * t ** 2))
    feixe = desfocar(feixe[:, :, None], 3)[:, :, 0]
    xr = XA - YA * dxs / max(dys, 0.2)
    risco = np.interp(xr, np.arange(-800, 1400, 1.0), np.random.default_rng(151).random(2200).astype(np.float32))
    risco = desfocar(risco[:, :, None], 2.5)[:, :, 0]
    feixe *= 0.4 + 1.2 * risco ** 1.4
    mancha = desfocar(mancha[:, :, None], 1.6)[:, :, 0]
    mancha = mancha / max(np.percentile(mancha[mancha > 0], 85), 1e-6)
    return feixe / max(np.percentile(feixe, 99.7), 1e-6), np.clip(mancha, 0, 1.3)


def montar() -> Image.Image:
    P = PERIODO
    cfg = {
        "manha": dict(amb="#a2acbe", k_amb=0.98, fora="#fff0d4", k_fora=1.0, k_alarme=0.8, k_lamp=0.0, k_rua=0.0,
                      direcao=(0.22, 0.82), quente="#fff2dc", fria="#1e3256"),
        "tarde": dict(amb="#8a6a76", k_amb=0.74, fora="#ffa058", k_fora=1.05, k_alarme=0.95, k_lamp=0.55, k_rua=0.35,
                      direcao=(-0.6, 1.25), quente="#ffcf90", fria="#2a1a3a"),
        "noite": dict(amb="#33426e", k_amb=0.6, fora="#8aa4ec", k_fora=0.42, k_alarme=1.25, k_lamp=1.0, k_rua=1.0,
                      direcao=(0.12, 0.7), quente="#ffd8a0", fria="#0a1630"),
    }[P]

    c_parede = parede()
    c_arm = armario()
    c_bb = balde_e_banco()
    c_quadro = quadro()
    c_lamp, e_lamp = lamparina()
    c_porta, e_porta, aberto = porta()
    c_talas = talas()
    c_alarme, e_alarme = alarme()
    c_chao = chao()
    c_maca, brilho_maca = maca()
    c_soro, brilho_soro = soro()
    c_bolsa, brilho_bolsa = bolsa()
    c_frente = primeiro_plano()

    # Albedo, de trás para a frente, com a profundidade de campo de cada plano.
    img = np.zeros((H * ESC, W * ESC, 3), dtype=np.float32)
    for cam, r in ((c_parede, 1.1), (c_arm, 1.0), (c_bb, 0.9), (c_quadro, 0.7), (c_lamp, 0.7), (c_porta, 0.6),
                   (c_talas, 0.5), (c_alarme, 0.5)):
        img = sobre(img, desfocar_rgba(ampliar(cam.c), r))
    img = sobre(img, desfocar_rgba(ampliar(c_chao.c), 0.4))
    ao = Camada()
    ao.m(elip(396, 316, 100, 9), "#000000", 0.75)
    ao.m(elip(396, 284, 96, 7), "#000000", 0.45)
    ao.m(elip(574, 345, 52, 7), "#000000", 0.65)
    ao.m(elip(524, 319, 16, 3), "#000000", 0.6)
    ao.m(elip(110, 222, 16, 3), "#000000", 0.6)
    ao.m(elip(84, 213, 70, 4), "#000000", 0.55)
    ao.m(elip(244, 213, 56, 3), "#000000", 0.5)
    ao.m(elip(598, 213, 26, 3), "#000000", 0.55)
    ao.m(elip(FOLHA_E + 10, 222, 16, 3), "#000000", 0.4)
    img = img * (1 - desfocar_rgba(ampliar(ao.c), 8)[:, :, 3:4])
    frente_alfa = np.zeros(img.shape[:2], np.float32)
    for cam, r in ((c_soro, 0.2), (c_maca, 0), (c_bolsa, 0)):
        a = desfocar_rgba(ampliar(cam.c), r)
        img = sobre(img, a)
        frente_alfa = np.maximum(frente_alfa, a[:, :, 3])
    eh_fundo = 1 - np.clip(frente_alfa, 0, 1)
    parede3 = (YA < CHAO_Y).astype(np.float32)

    # ── Luz: ambiente (multiplica) + alarme, lamparina, porta (somam).
    amb = hexa(cfg["amb"]) * cfg["k_amb"]
    luz = np.zeros_like(img) + amb * (0.9 + 0.2 * np.clip(XA / W, 0, 1))[:, :, None]
    ax, ay = ALARME[0], ALARME[1] + 5
    ka = cfg["k_alarme"]
    vermelho = hexa("#ff3222")
    # A lanterna de alarme: chapéu e bacia cortam a luz em cima e embaixo (leque na parede), as barras da gaiola
    # fazem faixas de sombra, e a queda é em degraus de pixel art.
    dx, dy = XA - ax, YA - ay
    leque = 1 - 0.5 * np.clip((-dy - 1.25 * np.abs(dx)) / 10, 0, 1) * np.exp(-(dy / 60) ** 2)
    leque *= 1 - 0.55 * np.clip((dy - 2.2 * np.abs(dx) - 6) / 14, 0, 1)
    barras = 1 - 0.38 * (np.exp(-((dx - 21) / 2.2) ** 2) + np.exp(-((dx + 21) / 2.2) ** 2)) * np.clip(np.abs(dy) / 30, 0, 1)
    sombra_leq = np.where(parede3 > 0, leque * barras, 1.0)
    vel = luz_de_chama(ax, ay, 175, 0.9, 7) * sombra_leq
    luz += (vel * 1.5)[:, :, None] * vermelho * ka
    luz += (luz_pontual(ax, ay, 30, 1.0) * 1.2)[:, :, None] * hexa("#ff5a3a") * ka
    luz += (luz_pontual(440, 282, 180, 0.42) * 0.8)[:, :, None] * vermelho * ka            # a maca e o piso
    # Lamparina.
    kl = cfg["k_lamp"]
    luz += (luz_de_chama(LAMP[0], LAMP[1], 96, 0.95, 3) * 1.1)[:, :, None] * hexa("#ff9440") * kl
    luz += (luz_pontual(LAMP[0], LAMP[1], 16, 1.0) * 0.8)[:, :, None] * hexa("#ffd890") * kl
    # A lanterna de vela do lado calmo: poça pequena e quente no armário e no banco (só o bastante para ler).
    furinhos = 0.85 + 0.15 * (np.sin(np.arctan2(YA - VELA[1], XA - VELA[0]) * 14) > 0.3)
    luz += (luz_de_chama(VELA[0], VELA[1] + 20, 150, 0.95, 5) * furinhos * 0.75)[:, :, None] * hexa("#ff9a48") * kl
    luz += (luz_pontual(VELA[0], VELA[1] + 2, 22, 1.0) * 0.6)[:, :, None] * hexa("#ffc070") * kl
    # A porta: claridade em volta da fresta, a mancha no piso e o rebote.
    fora_c = rua()
    fora_l = fora_c.mean(2)
    peso = np.where(aberto, np.clip(fora_l * 1.6, 0, 1.5), 0).astype(np.float32)
    if P == "noite":   # a lanterna da carroça manda a luz laranja pela fresta
        peso = peso * 0.6 + aberto * 0.35 * np.exp(-((X - LANT_RUA[0]) / 30) ** 2)
    feixe, mancha = raios_da_porta(aberto, peso, cfg["direcao"])
    fora = hexa(cfg["fora"]) * cfg["k_fora"]
    luz += (luz_pontual(484, 186, 70, 0.9) * 0.55)[:, :, None] * fora
    luz += (desfocar(mancha[:, :, None], 2)[:, :, 0] * eh_fundo * (YA > CHAO_Y))[:, :, None] * fora * 1.25
    rebate = desfocar(mancha[::4, ::4, None], 18)[:, :, 0]
    rebate = np.asarray(Image.fromarray(rebate).resize((W * ESC, H * ESC), Image.BILINEAR))
    rebate = rebate / max(rebate.max(), 1e-6)
    luz += rebate[:, :, None] * fora * 0.35
    luz += (luz_pontual(572, 334, 70, 0.6) * 0.45)[:, :, None] * (vermelho * 0.5 * ka + fora * 0.35 + hexa("#ffb070") * 0.25)
    if cfg["k_rua"] > 0:
        luz += (luz_pontual(470, 214, 60, 0.5) * 0.5 * cfg["k_rua"])[:, :, None] * hexa("#ff9a48") * eh_fundo[:, :, None]
    img = img * luz

    # ── Contraluz: o vermelho do alarme nas bordas voltadas para ele; a claridade da porta no alto das coisas.
    rim_v = np.zeros((H, W), np.float32)
    rim_p = np.zeros((H, W), np.float32)
    for cam in (c_maca, c_soro, c_talas, c_porta, c_bolsa):
        al = cam.c[:, :, 3]
        rim_v = np.maximum(rim_v, borda_para(al, ALARME[0], ALARME[1]))
        rim_p = np.maximum(rim_p, contraluz(al, 0, -1) * np.exp(-((X - 484) / 70) ** 2))
    perto_v = np.clip(luz_de_chama(ax, ay, 200, 0.9, 7) * 1.6, 0, 1)
    img += (desfocar(ampliar(rim_v[:, :, None]), 0.6)[:, :, 0] * perto_v * 0.55 * ka)[:, :, None] * hexa("#ff4a32")
    img += (desfocar(ampliar(rim_p[:, :, None]), 0.6)[:, :, 0] * 0.3 * cfg["k_fora"])[:, :, None] * fora

    # ── Emissivos: a rua pela fresta e pela bandeira, o alarme, a lamparina.
    rua_e = desfocar_rgba(ampliar(e_porta.c), 0.9)
    k_rua_v = {"manha": 0.82, "tarde": 0.95, "noite": 1.0}[P]
    img = img * (1 - rua_e[:, :, 3:4]) + rua_e[:, :, :3] * rua_e[:, :, 3:4] * k_rua_v
    for ecam, r, ganho, kh in ((e_alarme, 0.3, 1.25, 1.2), (e_lamp, 0.4, 1.0, 0.8 * kl)):
        em = desfocar_rgba(ampliar(ecam.c), r)
        img = img * (1 - em[:, :, 3:4]) + em[:, :, :3] * em[:, :, 3:4] * ganho
        halo = em[:, :, :3] * em[:, :, 3:4]
        img += (desfocar(halo, 6) * 0.9 + desfocar(halo, 24) * 0.9) * ganho * kh
    img += (luz_pontual(ax, ay - 2, 9, 1.3) * 0.35)[:, :, None] * hexa("#ff7a4a") * ka
    # Reflexos no piso de pedra: o vermelho do alarme e a chama da lamparina.
    piso_m = ((YA > CHAO_Y + 3) * eh_fundo)[:, :, None]
    st = np.exp(-((XA - ax) / 5) ** 2) * np.clip(1 - (YA - CHAO_Y - 4) / 34, 0, 1) * (YA > CHAO_Y + 4)
    img += desfocar(st[:, :, None], 3) * vermelho * 0.3 * ka * piso_m
    st = np.exp(-((XA - LAMP[0]) / 3) ** 2) * np.clip(1 - (YA - CHAO_Y - 2) / 22, 0, 1) * (YA > CHAO_Y + 2)
    img += desfocar(st[:, :, None], 3) * hexa("#ffb060") * 0.18 * kl * piso_m
    # Brilhos especulares (latão, vidro, inox): pegam o vermelho e a claridade da porta.
    br = brilho_maca + brilho_soro + brilho_bolsa
    br3 = desfocar(ampliar(br[:, :, None]), 0.8)
    cor_br = hexa("#ff8a70") * ka * 0.6 + fora * 0.5 + hexa("#ffd8a0") * kl * 0.2
    img += br3 * cor_br * 0.6

    # ── Feixe volumétrico pela porta com poeira.
    cor_f = fora * {"manha": 0.26, "tarde": 0.34, "noite": 0.6}[P]
    if P == "noite":
        cor_f = cor_f * 0.6 + hexa("#ff9a48") * 0.12
    aberto3 = desfocar(ampliar(aberto.astype(np.float32)[:, :, None]), 1.5)[:, :, 0]
    feixe = feixe * (1 - 0.85 * aberto3)
    img += feixe[:, :, None] * cor_f
    g = np.random.default_rng(97)
    poeira = np.zeros(img.shape[:2], np.float32)
    calor = feixe * 1.2 + vel * 0.3
    for _ in range(6000):
        x, y = int(g.random() * W * ESC), int(g.random() * H * ESC)
        k = calor[y, x]
        if k > 0.08 and g.random() < k:
            tam = 1 if g.random() < 0.7 else 2
            poeira[y:y + tam, x:x + tam] += 0.4 + g.random() * 0.6
    poeira = desfocar(np.clip(poeira, 0, 1)[:, :, None], 0.6)
    mistura_p = np.clip(vel / (vel + feixe + 1e-3), 0, 1)[:, :, None]
    img += poeira * (cor_f * 1.3 * (1 - mistura_p) + hexa("#ff6a4a") * 0.5 * ka * mistura_p) * 0.6

    # ── Primeiro plano desfocado e escurecido.
    fr = desfocar_rgba(ampliar(c_frente.c), 9)
    img = sobre(img, fr * np.array([0.1, 0.09, 0.1, 1], np.float32))

    # ── Bloom, curva de tom, cor, calma à esquerda, vinheta e grão.
    lum = img.mean(2, keepdims=True)
    claro = np.clip(img * (lum > 0.72), 0, 3)
    img += desfocar_f(claro, 10) * 0.35 + desfocar_f(claro, 36) * 0.3
    joelho = 0.72
    img = np.where(img < joelho, img, joelho + (1 - joelho) * (1 - np.exp(-(img - joelho) / (1 - joelho))))
    quente, fria = hexa(cfg["quente"]), hexa(cfg["fria"])
    lum = np.clip(img.mean(2, keepdims=True), 0, 1)
    img = img * (0.78 + 0.22 * (lum * quente + (1 - lum) * (fria * 0.5 + 0.5)))
    img = np.clip((img - 0.5) * 1.07 + 0.5, 0, 1.3)
    xn = XS / (W * ESC)
    calma = np.clip((0.47 - xn) / 0.16, 0, 1)[:, :, None]
    media = desfocar_f(np.clip(img, 0, 1.3), 20)
    img = media + (img - media) * (1 - 0.45 * calma)
    img *= 1 - 0.08 * calma
    v = (xn - 0.6) ** 2 * 1.0 + (YS / (H * ESC) - 0.48) ** 2 * 1.2
    img *= (1 - np.clip(v - 0.07, 0, 1) * 0.8)[:, :, None]
    img += (g.random(img.shape[:2]).astype(np.float32)[:, :, None] - 0.5) * 0.022
    return Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))


def main() -> None:
    global PERIODO
    PASTA.mkdir(parents=True, exist_ok=True)
    for p in [a for a in sys.argv[1:] if a in PERIODOS] or list(PERIODOS):
        PERIODO = p
        img = montar()
        nome = f"urgencia-{p}"
        img.save(PASTA / f"{nome}.webp", quality=85, method=6)
        img.resize((960, 540), Image.LANCZOS).save(PASTA / f"{nome}-960.webp", quality=84, method=6)
        print(nome, (PASTA / f"{nome}.webp").stat().st_size // 1024, "KB,",
              (PASTA / f"{nome}-960.webp").stat().st_size // 1024, "KB (960)")


if __name__ == "__main__":
    main()
